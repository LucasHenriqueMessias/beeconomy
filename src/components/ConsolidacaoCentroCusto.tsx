'use client';

import { useState, useEffect } from 'react';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { useAuth } from '@/contexts/AuthContext';
import { collection, query, onSnapshot, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { formatarMoeda, formatarDataFirebase, Lancamento } from '@/lib/financeiro';
import { CentroCusto } from '@/types';
import { Building2, TrendingUp, TrendingDown, DollarSign, Target } from 'lucide-react';

interface ConsolidacaoCentroCusto {
  centroCusto: CentroCusto;
  entradas: number;
  saidas: number;
  saldo: number;
  orcamento: number;
  utilizacaoOrcamento: number;
  numeroTransacoes: number;
  ticketMedio: number;
}

export default function ConsolidacaoCentroCusto() {
  const { user } = useAuth();
  const { activeWorkspace } = useWorkspace();
  const [consolidacao, setConsolidacao] = useState<ConsolidacaoCentroCusto[]>([]);
  const [centrosCusto, setCentrosCusto] = useState<CentroCusto[]>([]);
  const [lancamentos, setLancamentos] = useState<Lancamento[]>([]);
  const [loading, setLoading] = useState(true);
  const [periodoSelecionado, setPeriodoSelecionado] = useState('mes-atual');

  useEffect(() => {
    if (!user) return;

    // Carregar centros de custo
    const qCentros = query(collection(db, `workspaces/${activeWorkspace?.id || 'null'}/centrosCusto`));
    const unsubscribeCentros = onSnapshot(qCentros, (snapshot) => {
      const centrosData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as CentroCusto[];
      setCentrosCusto(centrosData);
    });

    // Carregar lançamentos
    const qLancamentos = query(collection(db, `workspaces/${activeWorkspace?.id || 'null'}/lancamentos`));
    const unsubscribeLancamentos = onSnapshot(qLancamentos, (snapshot) => {
      const lancamentosData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Lancamento[];
      setLancamentos(lancamentosData);
      setLoading(false);
    });

    return () => {
      unsubscribeCentros();
      unsubscribeLancamentos();
    };
  }, [user, activeWorkspace]);

  useEffect(() => {
    if (centrosCusto.length > 0 && lancamentos.length > 0) {
      calcularConsolidacao();
    }
  }, [centrosCusto, lancamentos, periodoSelecionado]);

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
        dataInicio = new Date(agora.getFullYear(), agora.getMonth(), 1);
        dataFim = new Date(agora.getFullYear(), agora.getMonth() + 1, 0);
    }

    const consolidacaoData: ConsolidacaoCentroCusto[] = [];

    // Incluir centros de custo sem lançamentos
    centrosCusto.forEach(centro => {
      const lancamentosCentro = lancamentos.filter(l => {
        const dataString = formatarDataFirebase(l.dataCompetencia);
        const dataLancamento = new Date(dataString);
        // Verificar tanto por ID quanto por nome do centro de custo
        return (l.centroCusto === centro.id || l.centroCusto === centro.nome) && 
               dataLancamento >= dataInicio && 
               dataLancamento <= dataFim;
      });

      const entradas = lancamentosCentro
        .filter(l => l.tipo === 'entrada')
        .reduce((sum, l) => sum + l.valor, 0);

      const saidas = lancamentosCentro
        .filter(l => l.tipo === 'saida')
        .reduce((sum, l) => sum + l.valor, 0);

      const saldo = entradas - saidas;
      const orcamento = centro.orcamento || 0;
      const utilizacaoOrcamento = orcamento > 0 ? (saidas / orcamento) * 100 : 0;
      const numeroTransacoes = lancamentosCentro.length;
      const ticketMedio = numeroTransacoes > 0 ? (entradas + saidas) / numeroTransacoes : 0;

      consolidacaoData.push({
        centroCusto: centro,
        entradas,
        saidas,
        saldo,
        orcamento,
        utilizacaoOrcamento,
        numeroTransacoes,
        ticketMedio
      });
    });

    // Lançamentos sem centro de custo ou com centro não cadastrado
    const lancamentosSemCentro = lancamentos.filter(l => {
      const dataString = formatarDataFirebase(l.dataCompetencia);
      const dataLancamento = new Date(dataString);
      
      if (!l.centroCusto) return dataLancamento >= dataInicio && dataLancamento <= dataFim;
      
      // Verificar se o centro de custo existe nos centros cadastrados
      const centroExiste = centrosCusto.some(centro => 
        centro.id === l.centroCusto || centro.nome === l.centroCusto
      );
      
      return !centroExiste && dataLancamento >= dataInicio && dataLancamento <= dataFim;
    });

    if (lancamentosSemCentro.length > 0) {
      const entradas = lancamentosSemCentro
        .filter(l => l.tipo === 'entrada')
        .reduce((sum, l) => sum + l.valor, 0);

      const saidas = lancamentosSemCentro
        .filter(l => l.tipo === 'saida')
        .reduce((sum, l) => sum + l.valor, 0);

      consolidacaoData.push({
        centroCusto: {
          id: 'sem-centro',
          nome: 'Sem Centro de Custo',
          descricao: 'Lançamentos não associados a nenhum centro de custo',
          ativo: true,
          workspaceId: activeWorkspace?.id || ''?.uid || '',
          createdAt: new Date(),
          updatedAt: new Date()
        },
        entradas,
        saidas,
        saldo: entradas - saidas,
        orcamento: 0,
        utilizacaoOrcamento: 0,
        numeroTransacoes: lancamentosSemCentro.length,
        ticketMedio: lancamentosSemCentro.length > 0 ? (entradas + saidas) / lancamentosSemCentro.length : 0
      });
    }

    // Criar entrada para centros de custo mencionados nos lançamentos mas não cadastrados
    const centrosNaoOficiais = new Set<string>();
    lancamentos.forEach(l => {
      const dataString = formatarDataFirebase(l.dataCompetencia);
      const dataLancamento = new Date(dataString);
      
      if (l.centroCusto && 
          dataLancamento >= dataInicio && 
          dataLancamento <= dataFim &&
          !centrosCusto.some(centro => centro.id === l.centroCusto || centro.nome === l.centroCusto)) {
        centrosNaoOficiais.add(l.centroCusto);
      }
    });

    centrosNaoOficiais.forEach(nomeCentro => {
      const lancamentosCentro = lancamentos.filter(l => {
        const dataString = formatarDataFirebase(l.dataCompetencia);
        const dataLancamento = new Date(dataString);
        return l.centroCusto === nomeCentro && 
               dataLancamento >= dataInicio && 
               dataLancamento <= dataFim;
      });

      const entradas = lancamentosCentro
        .filter(l => l.tipo === 'entrada')
        .reduce((sum, l) => sum + l.valor, 0);

      const saidas = lancamentosCentro
        .filter(l => l.tipo === 'saida')
        .reduce((sum, l) => sum + l.valor, 0);

      consolidacaoData.push({
        centroCusto: {
          id: `nao-oficial-${nomeCentro}`,
          nome: `${nomeCentro} (Não cadastrado)`,
          descricao: 'Centro de custo mencionado nos lançamentos mas não cadastrado oficialmente',
          ativo: false,
          workspaceId: activeWorkspace?.id || ''?.uid || '',
          createdAt: new Date(),
          updatedAt: new Date()
        },
        entradas,
        saidas,
        saldo: entradas - saidas,
        orcamento: 0,
        utilizacaoOrcamento: 0,
        numeroTransacoes: lancamentosCentro.length,
        ticketMedio: lancamentosCentro.length > 0 ? (entradas + saidas) / lancamentosCentro.length : 0
      });
    });

    // Ordenar por maior valor (saídas + entradas)
    consolidacaoData.sort((a, b) => (b.entradas + b.saidas) - (a.entradas + a.saidas));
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
    entradas: acc.entradas + item.entradas,
    saidas: acc.saidas + item.saidas,
    saldo: acc.saldo + item.saldo,
    orcamento: acc.orcamento + item.orcamento,
    transacoes: acc.transacoes + item.numeroTransacoes
  }), { entradas: 0, saidas: 0, saldo: 0, orcamento: 0, transacoes: 0 });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-white">Consolidação por Centro de Custo</h2>
          <p className="text-navy-300">Análise financeira por departamento e projeto</p>
        </div>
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

      {/* Cards de Resumo */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-navy-800 rounded-lg p-4 border border-navy-600">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-navy-300 text-sm">Total Entradas</p>
              <p className="text-green-400 text-xl font-bold">{formatarMoeda(totais.entradas)}</p>
            </div>
            <TrendingUp className="h-8 w-8 text-green-400" />
          </div>
        </div>

        <div className="bg-navy-800 rounded-lg p-4 border border-navy-600">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-navy-300 text-sm">Total Saídas</p>
              <p className="text-red-400 text-xl font-bold">{formatarMoeda(totais.saidas)}</p>
            </div>
            <TrendingDown className="h-8 w-8 text-red-400" />
          </div>
        </div>

        <div className="bg-navy-800 rounded-lg p-4 border border-navy-600">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-navy-300 text-sm">Saldo Total</p>
              <p className={`text-xl font-bold ${totais.saldo >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                {formatarMoeda(totais.saldo)}
              </p>
            </div>
            <DollarSign className="h-8 w-8 text-navy-400" />
          </div>
        </div>

        <div className="bg-navy-800 rounded-lg p-4 border border-navy-600">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-navy-300 text-sm">Orçamento Total</p>
              <p className="text-primary-400 text-xl font-bold">{formatarMoeda(totais.orcamento)}</p>
            </div>
            <Target className="h-8 w-8 text-primary-400" />
          </div>
        </div>
      </div>

      {/* Tabela de Consolidação */}
      <div className="bg-navy-800 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-navy-700">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-navy-300 uppercase tracking-wider">
                  Centro de Custo
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-navy-300 uppercase tracking-wider">
                  Entradas
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-navy-300 uppercase tracking-wider">
                  Saídas
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-navy-300 uppercase tracking-wider">
                  Saldo
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-navy-300 uppercase tracking-wider">
                  Orçamento
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-navy-300 uppercase tracking-wider">
                  Utilização
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-navy-300 uppercase tracking-wider">
                  Transações
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-navy-600">
              {consolidacao.map((item, index) => (
                <tr key={item.centroCusto.id} className="hover:bg-navy-700">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <div className="p-2 bg-primary-600 rounded-lg mr-3">
                        <Building2 className="h-4 w-4 text-white" />
                      </div>
                      <div>
                        <div className="text-sm font-medium text-white">
                          {item.centroCusto.nome}
                        </div>
                        {item.centroCusto.responsavel && (
                          <div className="text-sm text-navy-300">
                            {item.centroCusto.responsavel}
                          </div>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm text-green-400">
                    {formatarMoeda(item.entradas)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm text-red-400">
                    {formatarMoeda(item.saidas)}
                  </td>
                  <td className={`px-6 py-4 whitespace-nowrap text-right text-sm font-medium ${
                    item.saldo >= 0 ? 'text-green-400' : 'text-red-400'
                  }`}>
                    {formatarMoeda(item.saldo)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm text-navy-300">
                    {formatarMoeda(item.orcamento)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm">
                    <div className="flex items-center justify-end">
                      <div className={`px-2 py-1 rounded-full text-xs ${
                        item.utilizacaoOrcamento > 100 ? 'bg-red-100 text-red-800' :
                        item.utilizacaoOrcamento > 80 ? 'bg-yellow-100 text-yellow-800' :
                        'bg-green-100 text-green-800'
                      }`}>
                        {item.utilizacaoOrcamento.toFixed(1)}%
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm text-navy-300">
                    {item.numeroTransacoes}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {consolidacao.length === 0 && (
        <div className="text-center py-12">
          <Building2 className="h-12 w-12 text-navy-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-white mb-2">Nenhum dado encontrado</h3>
          <p className="text-navy-300">
            Crie centros de custo e associe lançamentos para ver a consolidação
          </p>
        </div>
      )}
    </div>
  );
}