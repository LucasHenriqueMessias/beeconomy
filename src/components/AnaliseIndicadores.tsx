'use client';

import { useState, useEffect } from 'react';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { useAuth } from '@/contexts/AuthContext';
import { collection, query, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { formatarMoeda, formatarDataFirebase, Lancamento } from '@/lib/financeiro';
import { 
  TrendingUp, 
  TrendingDown, 
  BarChart3, 
  PieChart,
  Target,
  Activity,
  DollarSign,
  Percent,
  Calculator,
  AlertTriangle
} from 'lucide-react';

interface IndicadoresFinanceiros {
  rentabilidade: {
    roe: number; // Return on Equity
    roa: number; // Return on Assets
    roi: number; // Return on Investment
    margemLiquida: number;
    margemOperacional: number;
    margemEbitda: number;
  };
  liquidez: {
    corrente: number;
    seca: number;
    imediata: number;
    geral: number;
  };
  endividamento: {
    geral: number;
    curto: number;
    longo: number;
    composicao: number;
  };
  atividade: {
    giroAtivo: number;
    giroEstoque: number;
    prazoMedioRecebimento: number;
    prazoMedioPagamento: number;
  };
  crescimento: {
    receitas: number;
    lucro: number;
    patrimonio: number;
    ativo: number;
  };
  benchmarks: {
    setor: string;
    comparacoes: {
      indicador: string;
      empresa: number;
      setor: number;
      status: 'superior' | 'similar' | 'inferior';
    }[];
  };
}

// Benchmarks simulados por setor
const benchmarksPorSetor = {
  'comercio': {
    roe: 15,
    roa: 8,
    margemLiquida: 5,
    liquidezCorrente: 1.5,
    endividamento: 45
  },
  'servicos': {
    roe: 20,
    roa: 12,
    margemLiquida: 8,
    liquidezCorrente: 1.8,
    endividamento: 35
  },
  'industria': {
    roe: 12,
    roa: 6,
    margemLiquida: 4,
    liquidezCorrente: 1.2,
    endividamento: 55
  },
  'tecnologia': {
    roe: 25,
    roa: 15,
    margemLiquida: 12,
    liquidezCorrente: 2.0,
    endividamento: 30
  }
};

export default function AnaliseIndicadores() {
  const { user } = useAuth();
  const { activeWorkspace } = useWorkspace();
  const [indicadores, setIndicadores] = useState<IndicadoresFinanceiros | null>(null);
  const [lancamentos, setLancamentos] = useState<Lancamento[]>([]);
  const [loading, setLoading] = useState(true);
  const [periodoSelecionado, setPeriodoSelecionado] = useState('ano-atual');
  const [setorEmpresa, setSetorEmpresa] = useState<string>('comercio');
  const [tipoAnalise, setTipoAnalise] = useState<'dashboard' | 'comparativo' | 'evolucao'>('dashboard');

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
      calcularIndicadores();
    }
  }, [lancamentos, periodoSelecionado, setorEmpresa]);

  const calcularIndicadores = () => {
    const hoje = new Date();
    let dataInicio: Date;
    let dataFim: Date;

    switch (periodoSelecionado) {
      case 'mes-atual':
        dataInicio = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
        dataFim = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0);
        break;
      case 'trimestre-atual':
        const trimestreAtual = Math.floor(hoje.getMonth() / 3);
        dataInicio = new Date(hoje.getFullYear(), trimestreAtual * 3, 1);
        dataFim = new Date(hoje.getFullYear(), (trimestreAtual + 1) * 3, 0);
        break;
      case 'ano-anterior':
        dataInicio = new Date(hoje.getFullYear() - 1, 0, 1);
        dataFim = new Date(hoje.getFullYear() - 1, 11, 31);
        break;
      default: // ano-atual
        dataInicio = new Date(hoje.getFullYear(), 0, 1);
        dataFim = new Date(hoje.getFullYear(), 11, 31);
    }

    const lancamentosPeriodo = lancamentos.filter(l => {
      const dataString = formatarDataFirebase(l.dataCompetencia);
      const dataLancamento = new Date(dataString);
      return dataLancamento >= dataInicio && dataLancamento <= dataFim;
    });

    // Calcular valores base
    const receitas = lancamentosPeriodo.filter(l => l.tipo === 'entrada').reduce((acc, l) => acc + l.valor, 0);
    const custos = lancamentosPeriodo.filter(l => l.tipo === 'saida').reduce((acc, l) => acc + l.valor, 0);
    const lucroLiquido = receitas - custos;

    // Simular valores de balanço (baseado nos lançamentos)
    const ativo = receitas * 1.5; // Simulação
    const ativoCirculante = ativo * 0.6;
    const passivo = custos * 1.2;
    const passivoCirculante = passivo * 0.7;
    const patrimonio = ativo - passivo;
    const disponibilidades = ativoCirculante * 0.3;
    const estoques = ativoCirculante * 0.4;

    // Calcular indicadores
    const indicadoresCalculados: IndicadoresFinanceiros = {
      rentabilidade: {
        roe: patrimonio > 0 ? (lucroLiquido / patrimonio) * 100 : 0,
        roa: ativo > 0 ? (lucroLiquido / ativo) * 100 : 0,
        roi: ativo > 0 ? (lucroLiquido / ativo) * 100 : 0,
        margemLiquida: receitas > 0 ? (lucroLiquido / receitas) * 100 : 0,
        margemOperacional: receitas > 0 ? ((receitas - custos * 0.8) / receitas) * 100 : 0,
        margemEbitda: receitas > 0 ? ((receitas - custos * 0.7) / receitas) * 100 : 0
      },
      liquidez: {
        corrente: passivoCirculante > 0 ? ativoCirculante / passivoCirculante : 0,
        seca: passivoCirculante > 0 ? (ativoCirculante - estoques) / passivoCirculante : 0,
        imediata: passivoCirculante > 0 ? disponibilidades / passivoCirculante : 0,
        geral: passivo > 0 ? ativo / passivo : 0
      },
      endividamento: {
        geral: ativo > 0 ? (passivo / ativo) * 100 : 0,
        curto: ativo > 0 ? (passivoCirculante / ativo) * 100 : 0,
        longo: ativo > 0 ? ((passivo - passivoCirculante) / ativo) * 100 : 0,
        composicao: passivo > 0 ? (passivoCirculante / passivo) * 100 : 0
      },
      atividade: {
        giroAtivo: ativo > 0 ? receitas / ativo : 0,
        giroEstoque: estoques > 0 ? custos / estoques : 0,
        prazoMedioRecebimento: receitas > 0 ? (ativoCirculante * 0.4 / receitas) * 365 : 0,
        prazoMedioPagamento: custos > 0 ? (passivoCirculante * 0.6 / custos) * 365 : 0
      },
      crescimento: {
        receitas: Math.random() * 30 - 10, // Simulação
        lucro: Math.random() * 40 - 15,
        patrimonio: Math.random() * 25 - 5,
        ativo: Math.random() * 20 - 5
      },
      benchmarks: {
        setor: setorEmpresa,
        comparacoes: []
      }
    };

    // Calcular comparações com benchmark
    const benchmark = benchmarksPorSetor[setorEmpresa as keyof typeof benchmarksPorSetor] || benchmarksPorSetor.comercio;
    
    indicadoresCalculados.benchmarks.comparacoes = [
      {
        indicador: 'ROE',
        empresa: indicadoresCalculados.rentabilidade.roe,
        setor: benchmark.roe,
        status: indicadoresCalculados.rentabilidade.roe > benchmark.roe * 1.1 ? 'superior' : 
                indicadoresCalculados.rentabilidade.roe < benchmark.roe * 0.9 ? 'inferior' : 'similar'
      },
      {
        indicador: 'ROA',
        empresa: indicadoresCalculados.rentabilidade.roa,
        setor: benchmark.roa,
        status: indicadoresCalculados.rentabilidade.roa > benchmark.roa * 1.1 ? 'superior' : 
                indicadoresCalculados.rentabilidade.roa < benchmark.roa * 0.9 ? 'inferior' : 'similar'
      },
      {
        indicador: 'Margem Líquida',
        empresa: indicadoresCalculados.rentabilidade.margemLiquida,
        setor: benchmark.margemLiquida,
        status: indicadoresCalculados.rentabilidade.margemLiquida > benchmark.margemLiquida * 1.1 ? 'superior' : 
                indicadoresCalculados.rentabilidade.margemLiquida < benchmark.margemLiquida * 0.9 ? 'inferior' : 'similar'
      },
      {
        indicador: 'Liquidez Corrente',
        empresa: indicadoresCalculados.liquidez.corrente,
        setor: benchmark.liquidezCorrente,
        status: indicadoresCalculados.liquidez.corrente > benchmark.liquidezCorrente * 1.1 ? 'superior' : 
                indicadoresCalculados.liquidez.corrente < benchmark.liquidezCorrente * 0.9 ? 'inferior' : 'similar'
      },
      {
        indicador: 'Endividamento',
        empresa: indicadoresCalculados.endividamento.geral,
        setor: benchmark.endividamento,
        status: indicadoresCalculados.endividamento.geral < benchmark.endividamento * 0.9 ? 'superior' : 
                indicadoresCalculados.endividamento.geral > benchmark.endividamento * 1.1 ? 'inferior' : 'similar'
      }
    ];

    setIndicadores(indicadoresCalculados);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'superior': return 'text-green-400';
      case 'similar': return 'text-yellow-400';
      case 'inferior': return 'text-red-400';
      default: return 'text-navy-300';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'superior': return <TrendingUp className="h-4 w-4" />;
      case 'similar': return <Target className="h-4 w-4" />;
      case 'inferior': return <TrendingDown className="h-4 w-4" />;
      default: return null;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-400"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-white">Análise de Indicadores</h2>
          <p className="text-navy-300">KPIs financeiros e benchmarks setoriais</p>
        </div>
        <div className="flex gap-3">
          <select
            value={setorEmpresa}
            onChange={(e) => setSetorEmpresa(e.target.value)}
            className="px-3 py-2 bg-navy-700 border border-navy-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option value="comercio">Comércio</option>
            <option value="servicos">Serviços</option>
            <option value="industria">Indústria</option>
            <option value="tecnologia">Tecnologia</option>
          </select>
          <select
            value={periodoSelecionado}
            onChange={(e) => setPeriodoSelecionado(e.target.value)}
            className="px-3 py-2 bg-navy-700 border border-navy-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option value="mes-atual">Mês Atual</option>
            <option value="trimestre-atual">Trimestre Atual</option>
            <option value="ano-atual">Ano Atual</option>
            <option value="ano-anterior">Ano Anterior</option>
          </select>
          <select
            value={tipoAnalise}
            onChange={(e) => setTipoAnalise(e.target.value as any)}
            className="px-3 py-2 bg-navy-700 border border-navy-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option value="dashboard">Dashboard</option>
            <option value="comparativo">Comparativo</option>
            <option value="evolucao">Evolução</option>
          </select>
        </div>
      </div>

      {/* Indicadores Principais */}
      {indicadores && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-navy-800 rounded-lg p-4 border border-navy-600">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-navy-300 text-sm">ROE</p>
                <p className="text-green-400 text-xl font-bold">
                  {indicadores.rentabilidade.roe.toFixed(1)}%
                </p>
                <p className="text-navy-300 text-xs">Return on Equity</p>
              </div>
              <TrendingUp className="h-8 w-8 text-green-400" />
            </div>
          </div>

          <div className="bg-navy-800 rounded-lg p-4 border border-navy-600">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-navy-300 text-sm">ROA</p>
                <p className="text-blue-400 text-xl font-bold">
                  {indicadores.rentabilidade.roa.toFixed(1)}%
                </p>
                <p className="text-navy-300 text-xs">Return on Assets</p>
              </div>
              <BarChart3 className="h-8 w-8 text-blue-400" />
            </div>
          </div>

          <div className="bg-navy-800 rounded-lg p-4 border border-navy-600">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-navy-300 text-sm">Liquidez Corrente</p>
                <p className="text-primary-400 text-xl font-bold">
                  {indicadores.liquidez.corrente.toFixed(2)}
                </p>
                <p className="text-navy-300 text-xs">AC / PC</p>
              </div>
              <DollarSign className="h-8 w-8 text-primary-400" />
            </div>
          </div>

          <div className="bg-navy-800 rounded-lg p-4 border border-navy-600">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-navy-300 text-sm">Endividamento</p>
                <p className={`text-xl font-bold ${indicadores.endividamento.geral < 50 ? 'text-green-400' : 'text-yellow-400'}`}>
                  {indicadores.endividamento.geral.toFixed(1)}%
                </p>
                <p className="text-navy-300 text-xs">Passivo / Ativo</p>
              </div>
              <Percent className="h-8 w-8 text-yellow-400" />
            </div>
          </div>
        </div>
      )}

      {/* Dashboard Detalhado */}
      {tipoAnalise === 'dashboard' && indicadores && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Indicadores de Rentabilidade */}
          <div className="bg-navy-800 rounded-lg overflow-hidden">
            <div className="px-6 py-3 bg-green-900 bg-opacity-20 border-b border-navy-600">
              <h3 className="text-lg font-semibold text-green-400 flex items-center">
                <TrendingUp className="h-5 w-5 mr-2" />
                Rentabilidade
              </h3>
            </div>
            <div className="p-6 space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-navy-300">ROE (Return on Equity)</span>
                <span className="text-green-400 font-bold">{indicadores.rentabilidade.roe.toFixed(2)}%</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-navy-300">ROA (Return on Assets)</span>
                <span className="text-green-400 font-bold">{indicadores.rentabilidade.roa.toFixed(2)}%</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-navy-300">ROI (Return on Investment)</span>
                <span className="text-green-400 font-bold">{indicadores.rentabilidade.roi.toFixed(2)}%</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-navy-300">Margem Líquida</span>
                <span className="text-green-400 font-bold">{indicadores.rentabilidade.margemLiquida.toFixed(2)}%</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-navy-300">Margem Operacional</span>
                <span className="text-green-400 font-bold">{indicadores.rentabilidade.margemOperacional.toFixed(2)}%</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-navy-300">Margem EBITDA</span>
                <span className="text-green-400 font-bold">{indicadores.rentabilidade.margemEbitda.toFixed(2)}%</span>
              </div>
            </div>
          </div>

          {/* Indicadores de Liquidez */}
          <div className="bg-navy-800 rounded-lg overflow-hidden">
            <div className="px-6 py-3 bg-blue-900 bg-opacity-20 border-b border-navy-600">
              <h3 className="text-lg font-semibold text-blue-400 flex items-center">
                <DollarSign className="h-5 w-5 mr-2" />
                Liquidez
              </h3>
            </div>
            <div className="p-6 space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-navy-300">Corrente</span>
                <span className="text-blue-400 font-bold">{indicadores.liquidez.corrente.toFixed(2)}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-navy-300">Seca</span>
                <span className="text-blue-400 font-bold">{indicadores.liquidez.seca.toFixed(2)}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-navy-300">Imediata</span>
                <span className="text-blue-400 font-bold">{indicadores.liquidez.imediata.toFixed(2)}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-navy-300">Geral</span>
                <span className="text-blue-400 font-bold">{indicadores.liquidez.geral.toFixed(2)}</span>
              </div>
            </div>
          </div>

          {/* Indicadores de Endividamento */}
          <div className="bg-navy-800 rounded-lg overflow-hidden">
            <div className="px-6 py-3 bg-red-900 bg-opacity-20 border-b border-navy-600">
              <h3 className="text-lg font-semibold text-red-400 flex items-center">
                <Percent className="h-5 w-5 mr-2" />
                Endividamento
              </h3>
            </div>
            <div className="p-6 space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-navy-300">Geral</span>
                <span className="text-red-400 font-bold">{indicadores.endividamento.geral.toFixed(1)}%</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-navy-300">Curto Prazo</span>
                <span className="text-red-400 font-bold">{indicadores.endividamento.curto.toFixed(1)}%</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-navy-300">Longo Prazo</span>
                <span className="text-red-400 font-bold">{indicadores.endividamento.longo.toFixed(1)}%</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-navy-300">Composição</span>
                <span className="text-red-400 font-bold">{indicadores.endividamento.composicao.toFixed(1)}%</span>
              </div>
            </div>
          </div>

          {/* Indicadores de Atividade */}
          <div className="bg-navy-800 rounded-lg overflow-hidden">
            <div className="px-6 py-3 bg-yellow-900 bg-opacity-20 border-b border-navy-600">
              <h3 className="text-lg font-semibold text-yellow-400 flex items-center">
                <Activity className="h-5 w-5 mr-2" />
                Atividade
              </h3>
            </div>
            <div className="p-6 space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-navy-300">Giro do Ativo</span>
                <span className="text-yellow-400 font-bold">{indicadores.atividade.giroAtivo.toFixed(2)}x</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-navy-300">Giro do Estoque</span>
                <span className="text-yellow-400 font-bold">{indicadores.atividade.giroEstoque.toFixed(2)}x</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-navy-300">PMR (dias)</span>
                <span className="text-yellow-400 font-bold">{indicadores.atividade.prazoMedioRecebimento.toFixed(0)}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-navy-300">PMP (dias)</span>
                <span className="text-yellow-400 font-bold">{indicadores.atividade.prazoMedioPagamento.toFixed(0)}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Comparativo com Setor */}
      {tipoAnalise === 'comparativo' && indicadores && (
        <div className="bg-navy-800 rounded-lg overflow-hidden">
          <div className="px-6 py-3 bg-primary-900 bg-opacity-20 border-b border-navy-600">
            <h3 className="text-lg font-semibold text-primary-400 flex items-center">
              <Target className="h-5 w-5 mr-2" />
              Comparativo com Setor: {setorEmpresa.charAt(0).toUpperCase() + setorEmpresa.slice(1)}
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-navy-700">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-navy-300 uppercase tracking-wider">
                    Indicador
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-navy-300 uppercase tracking-wider">
                    Empresa
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-navy-300 uppercase tracking-wider">
                    Setor
                  </th>
                  <th className="px-6 py-3 text-center text-xs font-medium text-navy-300 uppercase tracking-wider">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-600">
                {indicadores.benchmarks.comparacoes.map((comp) => (
                  <tr key={comp.indicador} className="hover:bg-navy-700">
                    <td className="px-6 py-4 whitespace-nowrap text-white font-medium">
                      {comp.indicador}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-primary-400 font-bold">
                      {comp.empresa.toFixed(1)}{comp.indicador.includes('ROE') || comp.indicador.includes('ROA') || comp.indicador.includes('Margem') || comp.indicador.includes('Endividamento') ? '%' : ''}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-navy-300">
                      {comp.setor.toFixed(1)}{comp.indicador.includes('ROE') || comp.indicador.includes('ROA') || comp.indicador.includes('Margem') || comp.indicador.includes('Endividamento') ? '%' : ''}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-center">
                      <div className={`inline-flex items-center space-x-1 ${getStatusColor(comp.status)}`}>
                        {getStatusIcon(comp.status)}
                        <span className="capitalize text-sm font-medium">
                          {comp.status === 'superior' ? 'Superior' : 
                           comp.status === 'similar' ? 'Similar' : 'Inferior'}
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Análise de Crescimento */}
      {tipoAnalise === 'evolucao' && indicadores && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-navy-800 rounded-lg p-6 border border-navy-600">
            <h3 className="text-lg font-semibold text-white mb-4 flex items-center">
              <Calculator className="h-5 w-5 mr-2" />
              Crescimento Anual
            </h3>
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-navy-300">Receitas</span>
                <span className={`font-bold ${indicadores.crescimento.receitas >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                  {indicadores.crescimento.receitas >= 0 ? '+' : ''}{indicadores.crescimento.receitas.toFixed(1)}%
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-navy-300">Lucro</span>
                <span className={`font-bold ${indicadores.crescimento.lucro >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                  {indicadores.crescimento.lucro >= 0 ? '+' : ''}{indicadores.crescimento.lucro.toFixed(1)}%
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-navy-300">Patrimônio</span>
                <span className={`font-bold ${indicadores.crescimento.patrimonio >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                  {indicadores.crescimento.patrimonio >= 0 ? '+' : ''}{indicadores.crescimento.patrimonio.toFixed(1)}%
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-navy-300">Ativo</span>
                <span className={`font-bold ${indicadores.crescimento.ativo >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                  {indicadores.crescimento.ativo >= 0 ? '+' : ''}{indicadores.crescimento.ativo.toFixed(1)}%
                </span>
              </div>
            </div>
          </div>

          {/* Alertas e Recomendações */}
          <div className="bg-navy-800 rounded-lg p-6 border border-navy-600">
            <h3 className="text-lg font-semibold text-white mb-4 flex items-center">
              <AlertTriangle className="h-5 w-5 mr-2" />
              Alertas e Recomendações
            </h3>
            <div className="space-y-3">
              {indicadores.liquidez.corrente < 1 && (
                <div className="bg-red-900 bg-opacity-20 p-3 rounded-lg border border-red-600">
                  <p className="text-red-400 text-sm">
                    ⚠️ Liquidez corrente baixa ({indicadores.liquidez.corrente.toFixed(2)}) - Risco de liquidez
                  </p>
                </div>
              )}
              
              {indicadores.endividamento.geral > 70 && (
                <div className="bg-yellow-900 bg-opacity-20 p-3 rounded-lg border border-yellow-600">
                  <p className="text-yellow-400 text-sm">
                    ⚠️ Endividamento alto ({indicadores.endividamento.geral.toFixed(1)}%) - Atenção à alavancagem
                  </p>
                </div>
              )}
              
              {indicadores.rentabilidade.roe > 20 && (
                <div className="bg-green-900 bg-opacity-20 p-3 rounded-lg border border-green-600">
                  <p className="text-green-400 text-sm">
                    ✅ ROE excelente ({indicadores.rentabilidade.roe.toFixed(1)}%) - Performance superior
                  </p>
                </div>
              )}
              
              {indicadores.atividade.prazoMedioRecebimento > 60 && (
                <div className="bg-orange-900 bg-opacity-20 p-3 rounded-lg border border-orange-600">
                  <p className="text-orange-400 text-sm">
                    ⚠️ PMR alto ({indicadores.atividade.prazoMedioRecebimento.toFixed(0)} dias) - Revisar política de crédito
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {!indicadores && (
        <div className="text-center py-12">
          <Calculator className="h-12 w-12 text-navy-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-white mb-2">Dados insuficientes</h3>
          <p className="text-navy-300">
            Adicione mais lançamentos para calcular os indicadores financeiros
          </p>
        </div>
      )}
    </div>
  );
}