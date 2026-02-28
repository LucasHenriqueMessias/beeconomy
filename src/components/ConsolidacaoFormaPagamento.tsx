'use client';

import { useState, useEffect } from 'react';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { useAuth } from '@/contexts/AuthContext';
import { collection, query, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { formatarMoeda, formatarDataFirebase, Lancamento } from '@/lib/financeiro';
import { 
  CreditCard, 
  Smartphone, 
  Banknote, 
  Receipt, 
  ArrowRightLeft,
  PieChart,
  TrendingUp,
  TrendingDown
} from 'lucide-react';

interface ConsolidacaoFormaPagamento {
  formaPagamento: string;
  label: string;
  icone: React.ReactNode;
  cor: string;
  totalEntradas: number;
  totalSaidas: number;
  volume: number;
  numeroTransacoes: number;
  percentualVolume: number;
  percentualTransacoes: number;
  ticketMedio: number;
}

const formasPagamento = {
  pix: {
    label: 'PIX',
    icone: <Smartphone className="h-5 w-5" />,
    cor: 'bg-green-600'
  },
  cartao_credito: {
    label: 'Cartão de Crédito',
    icone: <CreditCard className="h-5 w-5" />,
    cor: 'bg-blue-600'
  },
  cartao_debito: {
    label: 'Cartão de Débito',
    icone: <CreditCard className="h-5 w-5" />,
    cor: 'bg-purple-600'
  },
  dinheiro: {
    label: 'Dinheiro',
    icone: <Banknote className="h-5 w-5" />,
    cor: 'bg-yellow-600'
  },
  boleto: {
    label: 'Boleto',
    icone: <Receipt className="h-5 w-5" />,
    cor: 'bg-orange-600'
  },
  transferencia: {
    label: 'Transferência',
    icone: <ArrowRightLeft className="h-5 w-5" />,
    cor: 'bg-indigo-600'
  }
};

export default function ConsolidacaoFormaPagamento() {
  const { user } = useAuth();
  const { activeWorkspace } = useWorkspace();
  const [consolidacao, setConsolidacao] = useState<ConsolidacaoFormaPagamento[]>([]);
  const [lancamentos, setLancamentos] = useState<Lancamento[]>([]);
  const [formasPagamentoPersonalizadas, setFormasPagamentoPersonalizadas] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [periodoSelecionado, setPeriodoSelecionado] = useState('mes-atual');
  const [tipoTransacao, setTipoTransacao] = useState<'todas' | 'entrada' | 'saida'>('todas');

  useEffect(() => {
    if (!user) return;

    // Buscar lançamentos
    const lancamentosQuery = query(collection(db, `workspaces/${activeWorkspace?.id || 'null'}/lancamentos`));
    const unsubscribeLancamentos = onSnapshot(lancamentosQuery, (snapshot) => {
      const lancamentosData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Lancamento[];
      
      setLancamentos(lancamentosData);
      setLoading(false);
    });

    // Buscar formas de pagamento personalizadas
    const formasQuery = query(collection(db, `workspaces/${activeWorkspace?.id || 'null'}/formasPagamento`));
    const unsubscribeFormas = onSnapshot(formasQuery, (snapshot) => {
      const formasData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      
      setFormasPagamentoPersonalizadas(formasData.filter((forma: any) => forma.ativo));
    });

    return () => {
      unsubscribeLancamentos();
      unsubscribeFormas();
    };
  }, [user, activeWorkspace]);

  useEffect(() => {
    if (lancamentos.length > 0 || formasPagamentoPersonalizadas.length > 0) {
      calcularConsolidacao();
    }
  }, [lancamentos, formasPagamentoPersonalizadas, periodoSelecionado, tipoTransacao]);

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

    // Filtrar lançamentos por período e tipo
    const lancamentosFiltrados = lancamentos.filter(l => {
      const dataString = formatarDataFirebase(l.dataCompetencia);
      const dataLancamento = new Date(dataString);
      const dentroPeríodo = dataLancamento >= dataInicio && dataLancamento <= dataFim;
      
      if (!dentroPeríodo) return false;
      if (tipoTransacao === 'entrada' && l.tipo !== 'entrada') return false;
      if (tipoTransacao === 'saida' && l.tipo !== 'saida') return false;
      
      return true;
    });

    // Calcular totais para percentuais
    const volumeTotal = lancamentosFiltrados.reduce((sum, l) => sum + l.valor, 0);
    const transacoesTotais = lancamentosFiltrados.length;

    // Agrupar por forma de pagamento
    const agrupamento = new Map<string, Lancamento[]>();

    lancamentosFiltrados.forEach(lancamento => {
      const forma = lancamento.formaPagamento || 'sem_informacao';
      if (!agrupamento.has(forma)) {
        agrupamento.set(forma, []);
      }
      agrupamento.get(forma)!.push(lancamento);
    });

    // Incluir formas padrão sem transações
    Object.keys(formasPagamento).forEach(forma => {
      if (!agrupamento.has(forma)) {
        agrupamento.set(forma, []);
      }
    });

    // Incluir formas personalizadas sem transações
    formasPagamentoPersonalizadas.forEach((forma: any) => {
      if (!agrupamento.has(forma.id)) {
        agrupamento.set(forma.id, []);
      }
    });

    // Calcular consolidação
    const consolidacaoData: ConsolidacaoFormaPagamento[] = [];

    agrupamento.forEach((transacoes, forma) => {
      // Verificar se é forma personalizada
      const formaPersonalizada = formasPagamentoPersonalizadas.find((f: any) => f.id === forma);
      
      let config;
      if (formaPersonalizada) {
        config = {
          label: formaPersonalizada.nome + (formaPersonalizada.instituicao ? ` (${formaPersonalizada.instituicao})` : ''),
          icone: <CreditCard className="h-5 w-5" />,
          cor: 'bg-primary-600'
        };
      } else {
        config = formasPagamento[forma as keyof typeof formasPagamento] || {
          label: forma === 'sem_informacao' ? 'Sem Informação' : forma,
          icone: <PieChart className="h-5 w-5" />,
          cor: 'bg-gray-600'
        };
      }

      const totalEntradas = transacoes
        .filter(t => t.tipo === 'entrada')
        .reduce((sum, t) => sum + t.valor, 0);

      const totalSaidas = transacoes
        .filter(t => t.tipo === 'saida')
        .reduce((sum, t) => sum + t.valor, 0);

      const volume = totalEntradas + totalSaidas;
      const numeroTransacoes = transacoes.length;
      const percentualVolume = volumeTotal > 0 ? (volume / volumeTotal) * 100 : 0;
      const percentualTransacoes = transacoesTotais > 0 ? (numeroTransacoes / transacoesTotais) * 100 : 0;
      const ticketMedio = numeroTransacoes > 0 ? volume / numeroTransacoes : 0;

      consolidacaoData.push({
        formaPagamento: forma,
        label: config.label,
        icone: config.icone,
        cor: config.cor,
        totalEntradas,
        totalSaidas,
        volume,
        numeroTransacoes,
        percentualVolume,
        percentualTransacoes,
        ticketMedio
      });
    });

    // Ordenar por volume
    consolidacaoData.sort((a, b) => b.volume - a.volume);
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
    volume: acc.volume + item.volume,
    transacoes: acc.transacoes + item.numeroTransacoes
  }), { entradas: 0, saidas: 0, volume: 0, transacoes: 0 });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-white">Consolidação por Forma de Pagamento</h2>
          <p className="text-navy-300">Distribuição de transações por meio de pagamento</p>
        </div>
        <div className="flex gap-3">
          <select
            value={tipoTransacao}
            onChange={(e) => setTipoTransacao(e.target.value as any)}
            className="px-3 py-2 bg-navy-700 border border-navy-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option value="todas">Todas</option>
            <option value="entrada">Entradas</option>
            <option value="saida">Saídas</option>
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
              <p className="text-navy-300 text-sm">Volume Total</p>
              <p className="text-primary-400 text-xl font-bold">{formatarMoeda(totais.volume)}</p>
            </div>
            <PieChart className="h-8 w-8 text-primary-400" />
          </div>
        </div>

        <div className="bg-navy-800 rounded-lg p-4 border border-navy-600">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-navy-300 text-sm">Transações</p>
              <p className="text-navy-100 text-xl font-bold">{totais.transacoes}</p>
            </div>
            <Receipt className="h-8 w-8 text-navy-400" />
          </div>
        </div>
      </div>

      {/* Grid de Formas de Pagamento */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {consolidacao.filter(item => item.volume > 0 || item.numeroTransacoes > 0).map((item) => (
          <div key={item.formaPagamento} className="bg-navy-800 rounded-lg p-6 border border-navy-600">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className={`p-2 rounded-lg ${item.cor}`}>
                  {item.icone}
                </div>
                <div>
                  <h3 className="font-semibold text-white">{item.label}</h3>
                  <p className="text-sm text-navy-300">{item.numeroTransacoes} transações</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-lg font-bold text-white">{item.percentualVolume.toFixed(1)}%</p>
                <p className="text-sm text-navy-300">do volume</p>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-sm text-navy-300">Volume Total</span>
                <span className="text-sm font-medium text-white">{formatarMoeda(item.volume)}</span>
              </div>

              {item.totalEntradas > 0 && (
                <div className="flex justify-between items-center">
                  <span className="text-sm text-green-400">Entradas</span>
                  <span className="text-sm font-medium text-green-400">{formatarMoeda(item.totalEntradas)}</span>
                </div>
              )}

              {item.totalSaidas > 0 && (
                <div className="flex justify-between items-center">
                  <span className="text-sm text-red-400">Saídas</span>
                  <span className="text-sm font-medium text-red-400">{formatarMoeda(item.totalSaidas)}</span>
                </div>
              )}

              <div className="flex justify-between items-center">
                <span className="text-sm text-navy-300">Ticket Médio</span>
                <span className="text-sm font-medium text-white">{formatarMoeda(item.ticketMedio)}</span>
              </div>

              {/* Barra de progresso */}
              <div className="w-full bg-navy-700 rounded-full h-2 mt-3">
                <div 
                  className={`h-2 rounded-full ${item.cor.replace('bg-', 'bg-opacity-75 bg-')}`}
                  style={{ width: `${item.percentualVolume}%` }}
                ></div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Tabela Detalhada */}
      <div className="bg-navy-800 rounded-lg overflow-hidden">
        <div className="px-6 py-3 bg-navy-700 border-b border-navy-600">
          <h3 className="text-lg font-semibold text-white">Detalhamento por Forma de Pagamento</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-navy-700">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-navy-300 uppercase tracking-wider">
                  Forma de Pagamento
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
                  % Volume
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
              {consolidacao.map((item) => (
                <tr key={item.formaPagamento} className="hover:bg-navy-700">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <div className={`p-2 rounded-lg mr-3 ${item.cor}`}>
                        {item.icone}
                      </div>
                      <div className="text-sm font-medium text-white">
                        {item.label}
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm text-green-400">
                    {formatarMoeda(item.totalEntradas)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm text-red-400">
                    {formatarMoeda(item.totalSaidas)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium text-white">
                    {formatarMoeda(item.volume)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-center">
                    <div className="flex items-center justify-center">
                      <div className="w-16 bg-navy-700 rounded-full h-2 mr-2">
                        <div 
                          className={`h-2 rounded-full ${item.cor.replace('bg-', 'bg-opacity-75 bg-')}`}
                          style={{ width: `${Math.min(item.percentualVolume, 100)}%` }}
                        ></div>
                      </div>
                      <span className="text-sm text-navy-300">{item.percentualVolume.toFixed(1)}%</span>
                    </div>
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

      {consolidacao.filter(item => item.volume > 0).length === 0 && (
        <div className="text-center py-12">
          <PieChart className="h-12 w-12 text-navy-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-white mb-2">Nenhum dado encontrado</h3>
          <p className="text-navy-300">
            Adicione informações de forma de pagamento nos lançamentos para ver a consolidação
          </p>
        </div>
      )}
    </div>
  );
}