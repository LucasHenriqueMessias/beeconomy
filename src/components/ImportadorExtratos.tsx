'use client';

import React, { useState, useEffect } from 'react';
import Papa from 'papaparse';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { useAuth } from '@/contexts/AuthContext';
import { collection, query, getDocs, writeBatch, doc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Upload, CheckCircle, AlertCircle, FileSpreadsheet, Bot } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { ExtratoLancamento, Categoria, CentroCusto, Lancamento } from '@/types';

type CsvRow = Record<string, string | undefined>;

const normalizeHeader = (value: string) =>
    value
        .replace(/^\uFEFF/, '')
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');

const getCsvField = (row: CsvRow, aliases: string[]) => {
    const aliasSet = new Set(aliases.map(normalizeHeader));

    for (const [key, rawValue] of Object.entries(row)) {
        if (aliasSet.has(normalizeHeader(key))) {
            return (rawValue || '').trim();
        }
    }

    return '';
};

const getCsvFieldByIndex = (row: CsvRow, index: number) => {
    const entries = Object.entries(row).filter(([key]) => key !== '__parsed_extra');
    const value = entries[index]?.[1];
    return (value || '').trim();
};

const parseValor = (value: string) => {
    if (!value) return NaN;

    // Aceita formatos: 1234.56, 1.234,56, -31,95, R$ 1.234,56 e variantes com espaços.
    const raw = value
        .replace(/\s/g, '')
        .replace(/[R$r$]/g, '')
        .replace(/[^0-9,.-]/g, '');

    const hasComma = raw.includes(',');
    const hasDot = raw.includes('.');

    let normalized = raw;
    if (hasComma && hasDot) {
        // O último separador costuma ser o decimal.
        if (raw.lastIndexOf(',') > raw.lastIndexOf('.')) {
            normalized = raw.replace(/\./g, '').replace(',', '.');
        } else {
            normalized = raw.replace(/,/g, '');
        }
    } else if (hasComma) {
        normalized = raw.replace(',', '.');
    }

    return Number(normalized);
};

export default function ImportadorExtratos() {
    const { user } = useAuth();
    const { activeWorkspace, activeRole } = useWorkspace();

    const [arquivo, setArquivo] = useState<File | null>(null);
    const [linhasExtraidas, setLinhasExtraidas] = useState<ExtratoLancamento[]>([]);

    const [categorias, setCategorias] = useState<Categoria[]>([]);
    const [centrosCusto, setCentrosCusto] = useState<CentroCusto[]>([]);

    const [loading, setLoading] = useState(false);
    const [loadingBatch, setLoadingBatch] = useState(false);
    const [historicoLancamentos, setHistoricoLancamentos] = useState<Lancamento[]>([]);

    // Carregar listas de categorias e centrosDeCusto, e também Histórico para o 'Machine Learning' simples
    useEffect(() => {
        if (!activeWorkspace) return;

        const fetchDependencies = async () => {
            try {
                // Categorias
                const qCat = query(collection(db, 'workspaces', activeWorkspace.id, 'categorias'));
                const sCat = await getDocs(qCat);
                setCategorias(sCat.docs.map(d => ({ id: d.id, ...d.data() } as Categoria)));

                // Centro Custos
                const qCC = query(collection(db, 'workspaces', activeWorkspace.id, 'centrosCusto'));
                const sCC = await getDocs(qCC);
                setCentrosCusto(sCC.docs.map(d => ({ id: d.id, ...d.data() } as CentroCusto)));

                // Histórico (Para ML de autocompletar) Limitado aos ultimos ~1000 p n pesar, mas suficiente pra match
                // Em cenário real, poderia buscar sob demanda ou usar server.
                const qHist = query(collection(db, 'workspaces', activeWorkspace.id, 'lancamentos'));
                const sHist = await getDocs(qHist);
                setHistoricoLancamentos(sHist.docs.map(d => ({ id: d.id, ...d.data() } as Lancamento)));

            } catch (err) {
                console.error("Erro ao carregar selects", err);
            }
        };

        fetchDependencies();
    }, [activeWorkspace]);

    const processarArquivo = () => {
        if (!arquivo) return;
        setLoading(true);

        Papa.parse<CsvRow>(arquivo, {
            header: true,
            skipEmptyLines: true,
            transformHeader: (header) => header.replace(/^\uFEFF/, '').trim(),
            complete: async (results) => {
                const rows = results.data;
                const processedRows: ExtratoLancamento[] = [];

                for (const row of rows) {
                    const data =
                        getCsvField(row, ['Data', 'Data da transação', 'Data transação', 'Data transacao']) ||
                        getCsvFieldByIndex(row, 0);
                    const valorRaw =
                        getCsvField(row, ['Valor', 'Valor (R$)', 'Valor R$', 'Montante']) ||
                        getCsvFieldByIndex(row, 1);
                    const identificador =
                        getCsvField(row, ['Identificador', 'ID', 'Id transacao', 'Id transação', 'Codigo', 'Código']) ||
                        getCsvFieldByIndex(row, 2);
                    const descricaoOriginal =
                        getCsvField(row, ['Descrição', 'Descricao', 'Histórico', 'Historico', 'Detalhe', 'Narrativa']) ||
                        getCsvFieldByIndex(row, 3);

                    if (!data || !valorRaw) continue; // Pular se quebrou CSV ou layout não suportado

                    const valorFloat = parseValor(valorRaw);
                    if (Number.isNaN(valorFloat)) continue;

                    const tipo = valorFloat >= 0 ? 'entrada' : 'saida';
                    const identificadorLinha = identificador || `${data}-${valorFloat}-${descricaoOriginal}`;

                    // 1. Verificar Duplicata no Histórico (Ja Importado)
                    const jaFoiImportado = historicoLancamentos.some(l => l.identificadorExtrato === identificadorLinha);

                    // 2. Machine Learning de Bolso (Auto-Fill)
                    let catSugerida = '';
                    let ccSugerida = '';
                    let teveSugestao = false;

                    if (!jaFoiImportado) {
                        // Acha algum lançamento antigo com descrição semelhante (Match Exato Primeiro ou Substring forte)
                        // Regra simples de match: A string do passado tem que conter mt coisa da atual ou vice e versa.
                        const matchHistorico = historicoLancamentos.find(
                            antigo =>
                                antigo.descricao.toLowerCase() === descricaoOriginal.toLowerCase() ||
                                (descricaoOriginal.length > 10 && antigo.descricao.toLowerCase().includes(descricaoOriginal.toLowerCase().substring(0, 15)))
                        );

                        if (matchHistorico) {
                            catSugerida = matchHistorico.categoria || '';
                            ccSugerida = matchHistorico.centroCusto || '';
                            teveSugestao = !!catSugerida;
                        }
                    }

                    processedRows.push({
                        id: `${identificadorLinha}-${Math.random()}`,
                        dataStr: data,
                        valor: Math.abs(valorFloat), // Guardar sempre modulo pq o Tipo define a cor
                        identificador: identificadorLinha,
                        descricaoOriginal: descricaoOriginal,
                        tipo: tipo,
                        status: 'pago', // Do Extrato sempre vem Pago
                        categoriaId: catSugerida,
                        centroCustoId: ccSugerida,
                        jaImportado: jaFoiImportado,
                        sugestaoAplicada: teveSugestao,
                        valido: (Boolean(catSugerida) && Boolean(ccSugerida)) || jaFoiImportado
                    });
                }

                if (processedRows.length === 0) {
                    const sampleHeaders = rows[0] ? Object.keys(rows[0]).filter(k => k !== '__parsed_extra').slice(0, 6).join(', ') : 'sem cabeçalhos detectados';
                    toast.error(`Nenhuma linha válida foi encontrada no CSV. Cabeçalhos detectados: ${sampleHeaders}`);
                }

                setLinhasExtraidas(processedRows);
                setLoading(false);
            },
            error: (error) => {
                toast.error("Falha ao ler o arquivo CSV");
                console.error(error);
                setLoading(false);
            }
        });
    };

    const handleUpdateLine = (id: string, field: keyof ExtratoLancamento, value: any) => {
        setLinhasExtraidas(prev => prev.map(linha => {
            if (linha.id === id) {
                const updated = { ...linha, [field]: value };
                if (field === 'categoriaId' || field === 'centroCustoId') {
                    updated.valido = updated.jaImportado || (Boolean(updated.categoriaId) && Boolean(updated.centroCustoId));
                }
                return updated;
            }
            return linha;
        }));
    };

    const parseDataBRParaDateLocal = (dataStr: string) => {
        const [dia, mes, ano] = dataStr.split('/');
        // Retorna uma data as 12:00 pra fugir do Timezone Bug
        return new Date(parseInt(ano), parseInt(mes) - 1, parseInt(dia), 12, 0, 0);
    };

    const salvarLote = async () => {
        if (!activeWorkspace || !user) return;

        const linhasParaSalvar = linhasExtraidas.filter(l => !l.jaImportado && l.valido);

        if (linhasParaSalvar.length === 0) {
            toast('Nenhuma linha nova para importar.', { icon: '👏' });
            return;
        }

        setLoadingBatch(true);
        try {
            const batch = writeBatch(db);

            linhasParaSalvar.forEach(linha => {
                const novoDocRef = doc(collection(db, 'workspaces', activeWorkspace.id, 'lancamentos'));

                // Dados brutos
                const lancamentoFirestore = {
                    tipo: linha.tipo,
                    valor: linha.valor,
                    categoria: linha.categoriaId,
                    centroCusto: linha.centroCustoId || null,
                    dataCompetencia: parseDataBRParaDateLocal(linha.dataStr),
                    dataVencimento: parseDataBRParaDateLocal(linha.dataStr),
                    dataPagamento: parseDataBRParaDateLocal(linha.dataStr),
                    descricao: linha.descricaoOriginal,
                    status: 'pago',
                    workspaceId: activeWorkspace.id,
                    createdBy: user.uid,
                    createdAt: new Date(),
                    updatedAt: new Date(),
                    identificadorExtrato: linha.identificador,
                    formaPagamento: null // Não sabemos via CSV generico se foi debito credit etc. 
                };

                batch.set(novoDocRef, lancamentoFirestore);
            });

            await batch.commit();
            toast.success(`${linhasParaSalvar.length} lançamentos importados com sucesso!`);

            // Limpar tela para novo
            setLinhasExtraidas([]);
            setArquivo(null);
            // Em um app de prod, precisaria rodar fetchHistorical dps do lote tbm.

        } catch (error) {
            console.error("Erro no Batch", error);
            toast.error('Erro ao salvar no banco de dados.');
        } finally {
            setLoadingBatch(false);
        }

    };

    const linhasNovas = linhasExtraidas.filter(l => !l.jaImportado);
    const podeGerarBatch = !loadingBatch && linhasNovas.length > 0 && linhasNovas.every(l => l.valido);


    if (activeRole !== 'OWNER' && activeRole !== 'ADMIN' && activeRole !== 'OPERADOR') {
        return <div className="p-8 text-center text-red-400">Você não tem permissão para importar extratos.</div>;
    }

    return (
        <div className="space-y-6">
            <div className="bg-navy-800 rounded-lg p-6 border border-navy-700">
                <h2 className="text-xl font-bold flex items-center text-white mb-2">
                    <FileSpreadsheet className="w-6 h-6 mr-2 text-green-400" />
                    Importador Inteligente de Extrato (.CSV)
                </h2>
                <p className="text-navy-300 text-sm mb-6 max-w-2xl">
                    Arraste ou selecione o arquivo CSV exportado do seu banco (Padrão Nubank PJ esperado). O sistema irá varrer duplicatas e auto-completar categorias que ele reconheça pelo histórico de lançamentos.
                </p>

                {linhasExtraidas.length === 0 && (
                    <div className="flex flex-col items-center justify-center p-8 border-2 border-dashed border-navy-600 rounded-lg bg-navy-900/50">
                        <Upload className="w-12 h-12 text-navy-400 mb-4" />
                        <input
                            type="file"
                            accept=".csv"
                            id="file-upload"
                            className="hidden"
                            onChange={(e) => setArquivo(e.target.files?.[0] || null)}
                        />
                        <label htmlFor="file-upload" className="cursor-pointer bg-primary-600 hover:bg-primary-700 text-white px-6 py-2 rounded-lg font-medium transition cursor-pointer">
                            {arquivo ? arquivo.name : 'Selecionar Arquivo CSV'}
                        </label>
                        {arquivo && (
                            <button
                                onClick={processarArquivo}
                                disabled={loading}
                                className="mt-4 border border-green-500 text-green-400 hover:bg-green-900/50 px-6 py-2 rounded-lg font-medium transition"
                            >
                                {loading ? 'Processando (Lendo Inteligência)...' : 'Analisar Linhas'}
                            </button>
                        )}
                    </div>
                )}
            </div>

            {linhasExtraidas.length > 0 && (
                <div className="bg-navy-800 rounded-lg shadow border border-navy-700 overflow-hidden">

                    {/* Header Ações Lote */}
                    <div className="p-4 bg-navy-900 border-b border-navy-700 flex justify-between items-center">
                        <div className="flex space-x-6 text-sm">
                            <div className="text-navy-300"><span className="text-white font-bold">{linhasExtraidas.filter(l => l.jaImportado).length}</span> Duplicados Encontrados</div>
                            <div className="text-green-400"><Bot className="inline w-4 h-4 mr-1" /> <span className="font-bold">{linhasExtraidas.filter(l => l.sugestaoAplicada).length}</span> Auto-Preenchidos (IA)</div>
                            <div className="text-red-400"><span className="font-bold">{linhasExtraidas.filter(l => !l.jaImportado && !l.valido).length}</span> Pendentes (Categoria + Centro de Custo)</div>
                        </div>

                        <div className="flex space-x-3">
                            <button
                                onClick={() => { setLinhasExtraidas([]); setArquivo(null); }}
                                className="px-4 py-2 text-sm text-navy-300 hover:text-white"
                            >
                                Cancelar
                            </button>
                            <button
                                onClick={salvarLote}
                                disabled={!podeGerarBatch}
                                className="px-4 py-2 text-sm bg-green-600 disabled:bg-gray-600 text-white rounded-md font-medium hover:bg-green-700 transition"
                            >
                                {loadingBatch ? 'Salvando no Servidor...' : 'Importar Lote (Batch)'}
                            </button>
                        </div>
                    </div>

                    {/* Tabela Interativa Responsiva Txt */}
                    <div className="overflow-x-auto" style={{ maxHeight: '600px' }}>
                        <table className="w-full text-left border-collapse text-sm">
                            <thead className="bg-navy-900 sticky top-0 z-10 shadow">
                                <tr>
                                    <th className="p-3 text-navy-400 font-medium">Situação</th>
                                    <th className="p-3 text-navy-400 font-medium">Data</th>
                                    <th className="p-3 text-navy-400 font-medium whitespace-nowrap">Valor (R$)</th>
                                    <th className="p-3 text-navy-400 font-medium w-1/3">Descrição (Extrato Original)</th>
                                    <th className="p-3 text-navy-400 font-medium w-48">Categoria (Requerido)</th>
                                    <th className="p-3 text-navy-400 font-medium w-48">Centro Custo (Requerido)</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-navy-700">
                                {linhasExtraidas.map(linha => (
                                    <tr key={linha.id} className={`${linha.jaImportado ? 'bg-navy-900/40 opacity-50' : 'hover:bg-navy-750'}`}>
                                        <td className="p-3 text-center" title={linha.jaImportado ? "Já Importado Anteriormente" : linha.valido ? "Validado (Pronto)" : "Falta Categoria e Centro de Custo"}>
                                            {linha.jaImportado ? <CheckCircle className="w-5 h-5 mx-auto text-navy-500" /> :
                                                linha.valido ? <CheckCircle className="w-5 h-5 mx-auto text-green-500" /> :
                                                    <AlertCircle className="w-5 h-5 mx-auto text-yellow-500 animate-pulse" />
                                            }
                                        </td>
                                        <td className="p-3 text-navy-200">{linha.dataStr}</td>
                                        <td className={`p-3 font-semibold ${linha.tipo === 'entrada' ? 'text-green-400' : 'text-red-400'}`}>
                                            {linha.tipo === 'entrada' ? '+' : '-'} {linha.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                        </td>
                                        <td className="p-3 text-navy-100">
                                            <div className="truncate w-full max-w-sm flex items-center" title={linha.descricaoOriginal}>
                                                {linha.sugestaoAplicada && !linha.jaImportado && <span title="Match Histórico Feito"><Bot className="w-4 h-4 mr-1 text-primary-400 inline" /></span>}
                                                {linha.descricaoOriginal}
                                            </div>
                                        </td>
                                        <td className="p-3">
                                            <select
                                                value={linha.categoriaId || ''}
                                                onChange={e => handleUpdateLine(linha.id, 'categoriaId', e.target.value)}
                                                disabled={linha.jaImportado}
                                                className={`w-full bg-navy-900/70 border ${!linha.jaImportado && linha.valido ? 'border-green-500 ring-1 ring-green-500' : !linha.jaImportado ? 'border-red-500 ring-1 ring-red-500' : linha.sugestaoAplicada ? 'border-primary-500' : 'border-navy-600'} rounded p-1.5 text-white`}
                                            >
                                                <option value="" className="bg-navy-800 text-white">Selecione...</option>
                                                {categorias.filter(c => c.tipo === linha.tipo || c.tipo === 'ambos').map(c => (
                                                    <option key={c.id} value={c.id} className="bg-navy-800 text-white">{c.nome}</option>
                                                ))}
                                            </select>
                                        </td>
                                        <td className="p-3">
                                            <select
                                                value={linha.centroCustoId || ''}
                                                onChange={e => handleUpdateLine(linha.id, 'centroCustoId', e.target.value)}
                                                disabled={linha.jaImportado}
                                                className={`w-full bg-navy-900/70 border ${!linha.jaImportado && linha.valido ? 'border-green-500 ring-1 ring-green-500' : !linha.jaImportado ? 'border-red-500 ring-1 ring-red-500' : 'border-navy-600'} rounded p-1.5 text-white`}
                                            >
                                                <option value="" className="bg-navy-800 text-white">Selecione...</option>
                                                {centrosCusto.map(c => (
                                                    <option key={c.id} value={c.id} className="bg-navy-800 text-white">{c.nome}</option>
                                                ))}
                                            </select>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
}
