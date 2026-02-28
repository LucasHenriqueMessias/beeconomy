'use client';

import { useState, useEffect } from 'react';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { useAuth } from '@/contexts/AuthContext';
import { collection, query, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { formatarMoeda, formatarDataFirebase, Lancamento } from '@/lib/financeiro';
import { Users, Building, TrendingUp, TrendingDown, Hash, BarChart3 } from 'lucide-react';

interface ConsolidacaoFornecedor {
  nome: string;
  tipo: 'fornecedor' | 'cliente';
  totalEntradas: number;
  totalSaidas: number;
  saldo: number;
  numeroTransacoes: number;
  ticketMedio: number;
  primeiraTransacao: Date;
  ultimaTransacao: Date;
  categorias: string[];
}

export default function ConsolidacaoFornecedorCliente() {
  const { user } = useAuth();
  const { activeWorkspace } = useWorkspace();
  const [consolidacao, setConsolidacao] = useState<ConsolidacaoFornecedor[]>([]);
  const [lancamentos, setLancamentos] = useState<Lancamento[]>([]);
  const [loading, setLoading] = useState(true);
  const [tipoFiltro, setTipoFiltro] = useState<'todos' | 'fornecedores' | 'clientes'>('todos');
  const [periodoSelecionado, setPeriodoSelecionado] = useState('ano-atual');

  useEffect(() => {
    if (!user) return;

    const q = query(collection(db, `workspaces/${activeWorkspace?.id || 'null'}/lancamentos`));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const lancamentosData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Lancamento[];
      
      setLancamentos(lancamentosData);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user, activeWorkspace]);

  useEffect(() => {
    if (lancamentos.length > 0) {
      calcularConsolidacao();
    }
  }, [lancamentos, periodoSelecionado, tipoFiltro]);

  const calcularConsolidacao = () => {
    const agora = new Date();
    let dataInicio: Date;
    let dataFim: Date;

    switch (periodoSelecionado) {
      case 'mes-atual':
        dataInicio = new Date(agora.getFullYear(), agora.getMonth(), 1);
        dataFim = new Date(agora.getFullYear(), agora.getMonth() + 1, 0);
        break;
      case 'trimestre-atual':
        const trimestre = Math.floor(agora.getMonth() / 3);
        dataInicio = new Date(agora.getFullYear(), trimestre * 3, 1);
        dataFim = new Date(agora.getFullYear(), (trimestre + 1) * 3, 0);
        break;
      case 'ano-atual':
        dataInicio = new Date(agora.getFullYear(), 0, 1);
        dataFim = new Date(agora.getFullYear(), 11, 31);
        break;
      default:
        dataInicio = new Date(agora.getFullYear(), 0, 1);
        dataFim = new Date(agora.getFullYear(), 11, 31);
    }

    // Filtrar lançamentos por período
    const lancamentosFiltrados = lancamentos.filter(l => {
      const dataString = formatarDataFirebase(l.dataCompetencia);
      const dataLancamento = new Date(dataString);
      return dataLancamento >= dataInicio && dataLancamento <= dataFim;
    });

    // Agrupar por fornecedor/cliente
    const agrupamento = new Map<string, {
      tipo: 'fornecedor' | 'cliente';
      transacoes: Lancamento[];
    }>();

    lancamentosFiltrados.forEach(lancamento => {
      if (lancamento.fornecedor) {
        const key = lancamento.fornecedor;
        if (!agrupamento.has(key)) {
          agrupamento.set(key, { tipo: 'fornecedor', transacoes: [] });
        }
        agrupamento.get(key)!.transacoes.push(lancamento);
      }
      
      if (lancamento.cliente) {
        const key = lancamento.cliente;
        if (!agrupamento.has(key)) {
          agrupamento.set(key, { tipo: 'cliente', transacoes: [] });
        }
        agrupamento.get(key)!.transacoes.push(lancamento);
      }
    });

    // Calcular consolidação
    const consolidacaoData: ConsolidacaoFornecedor[] = [];

    agrupamento.forEach((dados, nome) => {
      const { tipo, transacoes } = dados;

      // Aplicar filtro de tipo
      if (tipoFiltro === 'fornecedores' && tipo !== 'fornecedor') return;
      if (tipoFiltro === 'clientes' && tipo !== 'cliente') return;

      const totalEntradas = transacoes
        .filter(t => t.tipo === 'entrada')
        .reduce((sum, t) => sum + t.valor, 0);

      const totalSaidas = transacoes
        .filter(t => t.tipo === 'saida')
        .reduce((sum, t) => sum + t.valor, 0);

      const saldo = totalEntradas - totalSaidas;
      const numeroTransacoes = transacoes.length;
      const ticketMedio = (totalEntradas + totalSaidas) / numeroTransacoes;

      // Datas das transações
      const datasTransacoes = transacoes.map(t => {
        const dataString = formatarDataFirebase(t.dataCompetencia);
        return new Date(dataString);
      }).sort((a, b) => a.getTime() - b.getTime());

      const primeiraTransacao = datasTransacoes[0];
      const ultimaTransacao = datasTransacoes[datasTransacoes.length - 1];

      // Categorias únicas
      const categorias = Array.from(new Set(transacoes.map(t => t.categoria)));

      consolidacaoData.push({
        nome,
        tipo,
        totalEntradas,
        totalSaidas,
        saldo,
        numeroTransacoes,
        ticketMedio,
        primeiraTransacao,
        ultimaTransacao,
        categorias
      });
    });

    // Ordenar por maior volume total
    consolidacaoData.sort((a, b) => 
      (b.totalEntradas + b.totalSaidas) - (a.totalEntradas + a.totalSaidas)
    );

    setConsolidacao(consolidacaoData);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-400"></div>
      </div>
    );
  }

  const totais = consolidacao.reduce((acc, item) => ({
    entradas: acc.entradas + item.totalEntradas,
    saidas: acc.saidas + item.totalSaidas,
    transacoes: acc.transacoes + item.numeroTransacoes
  }), { entradas: 0, saidas: 0, transacoes: 0 });

  const fornecedores = consolidacao.filter(item => item.tipo === 'fornecedor');
  const clientes = consolidacao.filter(item => item.tipo === 'cliente');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-white">Consolidação por Fornecedor/Cliente</h2>
          <p className="text-navy-300">Análise de relacionamento comercial por volume</p>
        </div>
        <div className="flex gap-3">
          <select
            value={tipoFiltro}
            onChange={(e) => setTipoFiltro(e.target.value as any)}
            className="px-3 py-2 bg-navy-700 border border-navy-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option value="todos">Todos</option>
            <option value="fornecedores">Fornecedores</option>
            <option value="clientes">Clientes</option>
          </select>
          <select
            value={periodoSelecionado}
            onChange={(e) => setPeriodoSelecionado(e.target.value)}
            className="px-3 py-2 bg-navy-700 border border-navy-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option value="mes-atual">Mês Atual</option>
            <option value="trimestre-atual">Trimestre Atual</option>
            <option value="ano-atual">Ano Atual</option>
          </select>
        </div>
      </div>

      {/* Cards de Resumo */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-navy-800 rounded-lg p-4 border border-navy-600">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-navy-300 text-sm">Total Fornecedores</p>
              <p className="text-blue-400 text-xl font-bold">{fornecedores.length}</p>
            </div>
            <Building className="h-8 w-8 text-blue-400" />
          </div>
        </div>

        <div className="bg-navy-800 rounded-lg p-4 border border-navy-600">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-navy-300 text-sm">Total Clientes</p>
              <p className="text-green-400 text-xl font-bold">{clientes.length}</p>
            </div>
            <Users className="h-8 w-8 text-green-400" />
          </div>
        </div>

        <div className="bg-navy-800 rounded-lg p-4 border border-navy-600">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-navy-300 text-sm">Volume Total</p>
              <p className="text-primary-400 text-xl font-bold">
                {formatarMoeda(totais.entradas + totais.saidas)}
              </p>
            </div>
            <BarChart3 className="h-8 w-8 text-primary-400" />
          </div>
        </div>

        <div className="bg-navy-800 rounded-lg p-4 border border-navy-600">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-navy-300 text-sm">Transações</p>
              <p className="text-navy-100 text-xl font-bold">{totais.transacoes}</p>
            </div>
            <Hash className="h-8 w-8 text-navy-400" />
          </div>
        </div>
      </div>

      {/* Tabela de Top Fornecedores/Clientes */}
      <div className="bg-navy-800 rounded-lg overflow-hidden">
        <div className="px-6 py-3 bg-navy-700 border-b border-navy-600">
          <h3 className="text-lg font-semibold text-white">
            Top {tipoFiltro === 'todos' ? 'Parceiros' : 
                 tipoFiltro === 'fornecedores' ? 'Fornecedores' : 'Clientes'} por Volume
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-navy-700">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-navy-300 uppercase tracking-wider">
                  Nome
                </th>
                <th className="px-6 py-3 text-center text-xs font-medium text-navy-300 uppercase tracking-wider">
                  Tipo
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-navy-300 uppercase tracking-wider">
                  Entradas
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-navy-300 uppercase tracking-wider">
                  Saídas
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-navy-300 uppercase tracking-wider">
                  Volume Total
                </th>
                <th className="px-6 py-3 text-center text-xs font-medium text-navy-300 uppercase tracking-wider">
                  Transações
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-navy-300 uppercase tracking-wider">
                  Ticket Médio
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-navy-600">
              {consolidacao.slice(0, 20).map((item, index) => (
                <tr key={item.nome} className="hover:bg-navy-700">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <div className={`p-2 rounded-lg mr-3 ${
                        item.tipo === 'fornecedor' ? 'bg-blue-600' : 'bg-green-600'
                      }`}>
                        {item.tipo === 'fornecedor' ? 
                          <Building className="h-4 w-4 text-white" /> :
                          <Users className="h-4 w-4 text-white" />
                        }
                      </div>
                      <div>
                        <div className="text-sm font-medium text-white">
                          {item.nome}
                        </div>
                        <div className="text-sm text-navy-300">
                          {item.categorias.length} categoria(s)
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-center">
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                      item.tipo === 'fornecedor' 
                        ? 'bg-blue-100 text-blue-800' 
                        : 'bg-green-100 text-green-800'
                    }`}>
                      {item.tipo === 'fornecedor' ? 'Fornecedor' : 'Cliente'}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm text-green-400">
                    {formatarMoeda(item.totalEntradas)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm text-red-400">
                    {formatarMoeda(item.totalSaidas)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium text-white">
                    {formatarMoeda(item.totalEntradas + item.totalSaidas)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-center text-sm text-navy-300">
                    {item.numeroTransacoes}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm text-navy-300">
                    {formatarMoeda(item.ticketMedio)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {consolidacao.length === 0 && (
        <div className="text-center py-12">
          <Users className="h-12 w-12 text-navy-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-white mb-2">Nenhum dado encontrado</h3>
          <p className="text-navy-300">
            Adicione fornecedores/clientes nos lançamentos para ver a consolidação
          </p>
        </div>
      )}
    </div>
  );
}