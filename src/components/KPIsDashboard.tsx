'use client';

import { useState, useMemo } from 'react';
import { 
  DollarSign, 
  TrendingUp, 
  TrendingDown, 
  Calendar,
  AlertTriangle,
  PieChart,
  BarChart3,
  Calculator,
  CreditCard,
  Building2,
  Tags,
  Target,
  Clock,
  Percent
} from 'lucide-react';

interface Lancamento {
  id: string;
  tipo: 'entrada' | 'saida';
  valor: number;
  categoria: string;
  categoriaId?: string;
  descricao: string;
  dataCompetencia: any;
  dataVencimento: any;
  dataPagamento?: any;
  status?: string;
  formaPagamento?: string;
  centroCusto?: string;
  createdAt?: any;
}

interface Categoria {
  id: string;
  nome: string;
  tipo: 'entrada' | 'saida';
  ativa: boolean;
}

interface FormaPagamento {
  id: string;
  nome: string;
  ativa: boolean;
}

interface CentroCusto {
  id: string;
  nome: string;
  ativo: boolean;
}

interface KPIsDashboardProps {
  lancamentos: Lancamento[];
  categorias: Categoria[];
  formasPagamento: FormaPagamento[];
  centrosCusto: CentroCusto[];
}

export default function KPIsDashboard({ 
  lancamentos, 
  categorias, 
  formasPagamento, 
  centrosCusto 
}: KPIsDashboardProps) {
  const [periodoSelecionado, setPeriodoSelecionado] = useState<'mes' | 'trimestre' | 'ano'>('mes');

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    }).format(value);
  };

  const formatPercent = (value: number) => {
    return `${value.toFixed(1)}%`;
  };

  // Filtrar dados por período
  const getDaysAgo = (days: number) => {
    const date = new Date();
    date.setDate(date.getDate() - days);
    return date;
  };

  const filtrarPorPeriodo = (lancamentos: Lancamento[]) => {
    const agora = new Date();
    let dataInicio: Date;

    switch (periodoSelecionado) {
      case 'mes':
        dataInicio = new Date(agora.getFullYear(), agora.getMonth(), 1);
        break;
      case 'trimestre':
        const mesAtual = agora.getMonth();
        const inicioTrimestre = Math.floor(mesAtual / 3) * 3;
        dataInicio = new Date(agora.getFullYear(), inicioTrimestre, 1);
        break;
      case 'ano':
        dataInicio = new Date(agora.getFullYear(), 0, 1);
        break;
      default:
        dataInicio = new Date(agora.getFullYear(), agora.getMonth(), 1);
    }

    console.log(`Filtrando por período: ${periodoSelecionado}`, { 
      dataInicio, 
      totalLancamentos: lancamentos.length 
    });

    return lancamentos.filter(lancamento => {
      let dataLancamento: Date;
      
      try {
        if (lancamento.dataCompetencia?.toDate) {
          dataLancamento = lancamento.dataCompetencia.toDate();
        } else if (lancamento.dataCompetencia?.seconds) {
          dataLancamento = new Date(lancamento.dataCompetencia.seconds * 1000);
        } else if (typeof lancamento.dataCompetencia === 'string') {
          dataLancamento = new Date(lancamento.dataCompetencia);
        } else {
          console.warn('Data inválida para lançamento:', lancamento.id);
          return false;
        }
        
        const incluir = dataLancamento >= dataInicio;
        return incluir;
      } catch (error) {
        console.error('Erro ao processar data do lançamento:', lancamento.id, error);
        return false;
      }
    });
  };

  // KPIs calculados
  const kpis = useMemo(() => {
    const lancamentosFiltrados = filtrarPorPeriodo(lancamentos);
    
    // Valores básicos
    const totalEntradas = lancamentosFiltrados
      .filter(l => l.tipo === 'entrada')
      .reduce((acc, l) => acc + l.valor, 0);
    
    const totalSaidas = lancamentosFiltrados
      .filter(l => l.tipo === 'saida')
      .reduce((acc, l) => acc + l.valor, 0);
    
    const saldoLiquido = totalEntradas - totalSaidas;
    
    // Lançamentos vencidos
    const hoje = new Date();
    const lancamentosVencidos = lancamentos.filter(lancamento => {
      let dataVencimento: Date;
      if (lancamento.dataVencimento?.toDate) {
        dataVencimento = lancamento.dataVencimento.toDate();
      } else if (lancamento.dataVencimento?.seconds) {
        dataVencimento = new Date(lancamento.dataVencimento.seconds * 1000);
      } else {
        dataVencimento = new Date(lancamento.dataVencimento);
      }
      return dataVencimento < hoje && !lancamento.dataPagamento;
    });

    // Lançamentos a vencer (próximos 7 dias)
    const proximaSemana = new Date();
    proximaSemana.setDate(hoje.getDate() + 7);
    const lancamentosAVencer = lancamentos.filter(lancamento => {
      let dataVencimento: Date;
      if (lancamento.dataVencimento?.toDate) {
        dataVencimento = lancamento.dataVencimento.toDate();
      } else if (lancamento.dataVencimento?.seconds) {
        dataVencimento = new Date(lancamento.dataVencimento.seconds * 1000);
      } else {
        dataVencimento = new Date(lancamento.dataVencimento);
      }
      return dataVencimento >= hoje && dataVencimento <= proximaSemana && !lancamento.dataPagamento;
    });

    // Ticket médio
    const ticketMedioEntradas = totalEntradas > 0 ? 
      totalEntradas / lancamentosFiltrados.filter(l => l.tipo === 'entrada').length : 0;
    
    const ticketMedioSaidas = totalSaidas > 0 ? 
      totalSaidas / lancamentosFiltrados.filter(l => l.tipo === 'saida').length : 0;

    // Margem líquida
    const margemLiquida = totalEntradas > 0 ? ((saldoLiquido / totalEntradas) * 100) : 0;

    // Categoria com maior valor
    const categoriaValores = new Map<string, number>();
    lancamentosFiltrados.forEach(lancamento => {
      const categoria = lancamento.categoria || 'Sem categoria';
      categoriaValores.set(categoria, (categoriaValores.get(categoria) || 0) + lancamento.valor);
    });
    
    const categoriaMaiorValor = Array.from(categoriaValores.entries())
      .sort((a, b) => b[1] - a[1])[0];

    // Forma de pagamento mais usada
    const formasPagamentoCount = new Map<string, number>();
    lancamentosFiltrados.forEach(lancamento => {
      const forma = lancamento.formaPagamento || 'Não informado';
      formasPagamentoCount.set(forma, (formasPagamentoCount.get(forma) || 0) + 1);
    });
    
    const formaPagamentoMaisUsada = Array.from(formasPagamentoCount.entries())
      .sort((a, b) => b[1] - a[1])[0];

    return {
      totalEntradas,
      totalSaidas,
      saldoLiquido,
      lancamentosVencidos: lancamentosVencidos.length,
      valorVencido: lancamentosVencidos.reduce((acc, l) => acc + l.valor, 0),
      lancamentosAVencer: lancamentosAVencer.length,
      valorAVencer: lancamentosAVencer.reduce((acc, l) => acc + l.valor, 0),
      ticketMedioEntradas,
      ticketMedioSaidas,
      margemLiquida,
      totalLancamentos: lancamentosFiltrados.length,
      categoriaMaiorValor: categoriaMaiorValor ? categoriaMaiorValor[0] : 'N/A',
      valorCategoriaMaior: categoriaMaiorValor ? categoriaMaiorValor[1] : 0,
      formaPagamentoMaisUsada: formaPagamentoMaisUsada ? formaPagamentoMaisUsada[0] : 'N/A',
      totalCategorias: categorias.filter(c => c.ativa).length,
      totalFormasPagamento: formasPagamento.length,
      totalCentrosCusto: centrosCusto.length
    };
  }, [lancamentos, categorias, formasPagamento, centrosCusto, periodoSelecionado]);

  const kpiCards = [
    {
      title: 'Saldo Líquido',
      value: formatCurrency(kpis.saldoLiquido),
      icon: DollarSign,
      color: kpis.saldoLiquido >= 0 ? 'text-green-400' : 'text-red-400',
      bgColor: kpis.saldoLiquido >= 0 ? 'bg-green-900/30 border-green-700/50' : 'bg-red-900/30 border-red-700/50',
      description: 'Diferença entre entradas e saídas'
    },
    {
      title: 'Total de Entradas',
      value: formatCurrency(kpis.totalEntradas),
      icon: TrendingUp,
      color: 'text-green-400',
      bgColor: 'bg-green-900/30 border-green-700/50',
      description: `${lancamentos.filter(l => l.tipo === 'entrada').length} lançamentos`
    },
    {
      title: 'Total de Saídas',
      value: formatCurrency(kpis.totalSaidas),
      icon: TrendingDown,
      color: 'text-red-400',
      bgColor: 'bg-red-900/30 border-red-700/50',
      description: `${lancamentos.filter(l => l.tipo === 'saida').length} lançamentos`
    },
    {
      title: 'Margem Líquida',
      value: formatPercent(kpis.margemLiquida),
      icon: Percent,
      color: kpis.margemLiquida >= 0 ? 'text-green-400' : 'text-red-400',
      bgColor: kpis.margemLiquida >= 0 ? 'bg-blue-900/30 border-blue-700/50' : 'bg-red-900/30 border-red-700/50',
      description: 'Rentabilidade das operações'
    },
    {
      title: 'Lançamentos Vencidos',
      value: kpis.lancamentosVencidos.toString(),
      icon: AlertTriangle,
      color: 'text-orange-400',
      bgColor: 'bg-orange-900/30 border-orange-700/50',
      description: formatCurrency(kpis.valorVencido)
    },
    {
      title: 'A Vencer (7 dias)',
      value: kpis.lancamentosAVencer.toString(),
      icon: Clock,
      color: 'text-yellow-400',
      bgColor: 'bg-yellow-900/30 border-yellow-700/50',
      description: formatCurrency(kpis.valorAVencer)
    },
    {
      title: 'Ticket Médio Entradas',
      value: formatCurrency(kpis.ticketMedioEntradas),
      icon: Target,
      color: 'text-blue-400',
      bgColor: 'bg-blue-900/30 border-blue-700/50',
      description: 'Valor médio por entrada'
    },
    {
      title: 'Ticket Médio Saídas',
      value: formatCurrency(kpis.ticketMedioSaidas),
      icon: Calculator,
      color: 'text-purple-400',
      bgColor: 'bg-purple-900/30 border-purple-700/50',
      description: 'Valor médio por saída'
    }
  ];

  const managementCards = [
    {
      title: 'Categorias Ativas',
      value: kpis.totalCategorias.toString(),
      icon: Tags,
      color: 'text-indigo-400',
      bgColor: 'bg-indigo-900/30 border-indigo-700/50',
      description: 'Total de categorias cadastradas'
    },
    {
      title: 'Formas de Pagamento',
      value: kpis.totalFormasPagamento.toString(),
      icon: CreditCard,
      color: 'text-cyan-400',
      bgColor: 'bg-cyan-900/30 border-cyan-700/50',
      description: 'Métodos de pagamento ativos'
    },
    {
      title: 'Centros de Custo',
      value: kpis.totalCentrosCusto.toString(),
      icon: Building2,
      color: 'text-teal-400',
      bgColor: 'bg-teal-900/30 border-teal-700/50',
      description: 'Centros de custo ativos'
    },
    {
      title: 'Total de Lançamentos',
      value: kpis.totalLancamentos.toString(),
      icon: BarChart3,
      color: 'text-gray-400',
      bgColor: 'bg-gray-900/30 border-gray-700/50',
      description: `No período selecionado`
    }
  ];

  return (
    <div className="space-y-6">
      {/* Seletor de Período */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center space-y-4 sm:space-y-0">
        <div>
          <h2 className="text-xl font-semibold text-white">KPIs Financeiros</h2>
          <p className="text-navy-300">
            Principais indicadores do seu negócio - 
            <span className="font-medium text-primary-400 ml-1">
              {periodoSelecionado === 'mes' ? 'Mês atual' : 
               periodoSelecionado === 'trimestre' ? 'Trimestre atual' : 'Ano atual'}
            </span>
          </p>
          <p className="text-xs text-navy-400 mt-1">
            {kpis.totalLancamentos} lançamentos no período selecionado
          </p>
        </div>
        <div className="flex space-x-2">
          {(['mes', 'trimestre', 'ano'] as const).map((periodo) => (
            <button
              key={periodo}
              onClick={() => {
                console.log(`Mudando período para: ${periodo}`);
                setPeriodoSelecionado(periodo);
              }}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-all duration-200 ${
                periodoSelecionado === periodo
                  ? 'bg-primary-600 text-white shadow-lg scale-105'
                  : 'bg-navy-700 text-navy-300 hover:bg-navy-600 hover:text-white'
              }`}
            >
              {periodo === 'mes' ? 'Mês' : periodo === 'trimestre' ? 'Trimestre' : 'Ano'}
            </button>
          ))}
        </div>
      </div>

      {/* KPIs Financeiros Principais */}
      <div>
        <h3 className="text-lg font-medium text-white mb-4">Indicadores Financeiros</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {kpiCards.map((kpi, index) => (
            <div key={index} className={`${kpi.bgColor} border rounded-lg p-4`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <div className={`p-2 rounded-full bg-navy-800/50`}>
                    <kpi.icon className={`h-5 w-5 ${kpi.color}`} />
                  </div>
                  <div className="ml-3">
                    <p className="text-sm font-medium text-navy-200">{kpi.title}</p>
                    <p className={`text-lg font-bold ${kpi.color}`}>{kpi.value}</p>
                  </div>
                </div>
              </div>
              <p className="text-xs text-navy-400 mt-2">{kpi.description}</p>
            </div>
          ))}
        </div>
      </div>

      {/* KPIs de Gestão */}
      <div>
        <h3 className="text-lg font-medium text-white mb-4">Indicadores de Gestão</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {managementCards.map((kpi, index) => (
            <div key={index} className={`${kpi.bgColor} border rounded-lg p-4`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <div className={`p-2 rounded-full bg-navy-800/50`}>
                    <kpi.icon className={`h-5 w-5 ${kpi.color}`} />
                  </div>
                  <div className="ml-3">
                    <p className="text-sm font-medium text-navy-200">{kpi.title}</p>
                    <p className={`text-lg font-bold ${kpi.color}`}>{kpi.value}</p>
                  </div>
                </div>
              </div>
              <p className="text-xs text-navy-400 mt-2">{kpi.description}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Insights Rápidos */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-navy-800 border border-navy-600 rounded-lg p-6">
          <h3 className="text-lg font-medium text-white mb-4 flex items-center">
            <PieChart className="h-5 w-5 text-primary-400 mr-2" />
            Principais Insights
          </h3>
          <div className="space-y-4">
            <div className="flex items-center justify-between py-2 border-b border-navy-700">
              <span className="text-sm text-navy-300">Categoria com maior valor:</span>
              <div className="text-right">
                <span className="text-sm font-medium text-white">{kpis.categoriaMaiorValor}</span>
                <br />
                <span className="text-xs text-navy-400">{formatCurrency(kpis.valorCategoriaMaior)}</span>
              </div>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-navy-700">
              <span className="text-sm text-navy-300">Forma de pagamento mais usada:</span>
              <span className="text-sm font-medium text-white">{kpis.formaPagamentoMaisUsada}</span>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="text-sm text-navy-300">Status do fluxo:</span>
              <span className={`text-sm font-medium ${
                kpis.saldoLiquido >= 0 ? 'text-green-400' : 'text-red-400'
              }`}>
                {kpis.saldoLiquido >= 0 ? 'Positivo' : 'Negativo'}
              </span>
            </div>
          </div>
        </div>

        <div className="bg-navy-800 border border-navy-600 rounded-lg p-6">
          <h3 className="text-lg font-medium text-white mb-4 flex items-center">
            <Calendar className="h-5 w-5 text-primary-400 mr-2" />
            Alertas e Lembretes
          </h3>
          <div className="space-y-3">
            {kpis.lancamentosVencidos > 0 && (
              <div className="p-3 bg-red-900/30 border border-red-700/50 rounded-lg">
                <div className="flex items-center">
                  <AlertTriangle className="h-4 w-4 text-red-400 mr-2" />
                  <span className="text-sm text-red-300">
                    {kpis.lancamentosVencidos} lançamento(s) vencido(s)
                  </span>
                </div>
                <p className="text-xs text-red-400 mt-1">
                  Total: {formatCurrency(kpis.valorVencido)}
                </p>
              </div>
            )}
            
            {kpis.lancamentosAVencer > 0 && (
              <div className="p-3 bg-yellow-900/30 border border-yellow-700/50 rounded-lg">
                <div className="flex items-center">
                  <Clock className="h-4 w-4 text-yellow-400 mr-2" />
                  <span className="text-sm text-yellow-300">
                    {kpis.lancamentosAVencer} lançamento(s) vencem em 7 dias
                  </span>
                </div>
                <p className="text-xs text-yellow-400 mt-1">
                  Total: {formatCurrency(kpis.valorAVencer)}
                </p>
              </div>
            )}

            {kpis.lancamentosVencidos === 0 && kpis.lancamentosAVencer === 0 && (
              <div className="p-3 bg-green-900/30 border border-green-700/50 rounded-lg">
                <div className="flex items-center">
                  <Target className="h-4 w-4 text-green-400 mr-2" />
                  <span className="text-sm text-green-300">
                    Todos os lançamentos estão em dia!
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}