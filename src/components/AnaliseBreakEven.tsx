'use client';

import { useState, useEffect } from 'react';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { useAuth } from '@/contexts/AuthContext';
import { collection, query, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { formatarMoeda, formatarDataFirebase, Lancamento } from '@/lib/financeiro';
import { 
  Target, 
  TrendingUp, 
  BarChart3, 
  PieChart,
  Calculator,
  Activity,
  Zap,
  DollarSign
} from 'lucide-react';

interface BreakEvenData {
  receitas: {
    total: number;
    precoMedioUnitario: number;
    quantidadeVendida: number;
  };
  custos: {
    fixos: {
      pessoal: number;
      aluguel: number;
      servicos: number;
      outros: number;
      total: number;
    };
    variaveis: {
      materiais: number;
      comissoes: number;
      impostos: number;
      outros: number;
      total: number;
    };
    total: number;
  };
  margemContribuicao: {
    unitaria: number;
    percentual: number;
    total: number;
  };
  pontoEquilibrio: {
    unidades: number;
    receita: number;
    atingido: boolean;
    percentualAtingido: number;
  };
  margemSeguranca: {
    unidades: number;
    receita: number;
    percentual: number;
  };
  alavancagemOperacional: number;
}

// Classificação de custos
const classificacaoCustos = {
  fixos: {
    pessoal: ['salario', 'pessoal', 'funcionario', 'folha'],
    aluguel: ['aluguel', 'locacao', 'imovel', 'predial'],
    servicos: ['telefone', 'internet', 'contabilidade', 'juridico', 'consultoria'],
    outros: ['seguro', 'manutencao', 'depreciacoes']
  },
  variaveis: {
    materiais: ['material', 'materia', 'insumo', 'produto'],
    comissoes: ['comissao', 'vendas', 'marketing'],
    impostos: ['imposto', 'taxa', 'tributo'],
    outros: ['frete', 'embalagem', 'variavel']
  }
};

export default function AnaliseBreakEven() {
  const { user } = useAuth();
  const { activeWorkspace } = useWorkspace();
  const [breakEvenData, setBreakEvenData] = useState<BreakEvenData | null>(null);
  const [lancamentos, setLancamentos] = useState<Lancamento[]>([]);
  const [loading, setLoading] = useState(true);
  const [periodoSelecionado, setPeriodoSelecionado] = useState('ano-atual');
  const [precoUnitario, setPrecoUnitario] = useState<number>(100); // Preço médio estimado
  const [metaVendas, setMetaVendas] = useState<number>(0);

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
      calcularBreakEven();
    }
  }, [lancamentos, periodoSelecionado, precoUnitario]);

  const classificarCusto = (lancamento: Lancamento): { tipo: 'fixo' | 'variavel'; categoria: string } => {
    const descricao = lancamento.descricao.toLowerCase();
    const categoria = lancamento.categoria.toLowerCase();
    const texto = `${descricao} ${categoria}`;

    // Verificar custos fixos
    for (const [cat, palavrasChave] of Object.entries(classificacaoCustos.fixos)) {
      if (palavrasChave.some(palavra => texto.includes(palavra))) {
        return { tipo: 'fixo', categoria: cat };
      }
    }

    // Verificar custos variáveis
    for (const [cat, palavrasChave] of Object.entries(classificacaoCustos.variaveis)) {
      if (palavrasChave.some(palavra => texto.includes(palavra))) {
        return { tipo: 'variavel', categoria: cat };
      }
    }

    // Default: custo fixo administrativo
    return { tipo: 'fixo', categoria: 'outros' };
  };

  const calcularBreakEven = () => {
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

    // Separar receitas e custos
    const receitas = lancamentosPeriodo.filter(l => l.tipo === 'entrada');
    const custos = lancamentosPeriodo.filter(l => l.tipo === 'saida');

    // Calcular dados de receita
    const receitaTotal = receitas.reduce((acc, r) => acc + r.valor, 0);
    const quantidadeVendida = Math.max(1, Math.floor(receitaTotal / precoUnitario));

    // Inicializar estrutura
    const breakEven: BreakEvenData = {
      receitas: {
        total: receitaTotal,
        precoMedioUnitario: precoUnitario,
        quantidadeVendida: quantidadeVendida
      },
      custos: {
        fixos: {
          pessoal: 0,
          aluguel: 0,
          servicos: 0,
          outros: 0,
          total: 0
        },
        variaveis: {
          materiais: 0,
          comissoes: 0,
          impostos: 0,
          outros: 0,
          total: 0
        },
        total: 0
      },
      margemContribuicao: {
        unitaria: 0,
        percentual: 0,
        total: 0
      },
      pontoEquilibrio: {
        unidades: 0,
        receita: 0,
        atingido: false,
        percentualAtingido: 0
      },
      margemSeguranca: {
        unidades: 0,
        receita: 0,
        percentual: 0
      },
      alavancagemOperacional: 0
    };

    // Classificar e somar custos
    custos.forEach(custo => {
      const { tipo, categoria } = classificarCusto(custo);
      
      if (tipo === 'fixo') {
        switch (categoria) {
          case 'pessoal':
            breakEven.custos.fixos.pessoal += custo.valor;
            break;
          case 'aluguel':
            breakEven.custos.fixos.aluguel += custo.valor;
            break;
          case 'servicos':
            breakEven.custos.fixos.servicos += custo.valor;
            break;
          default:
            breakEven.custos.fixos.outros += custo.valor;
        }
      } else {
        switch (categoria) {
          case 'materiais':
            breakEven.custos.variaveis.materiais += custo.valor;
            break;
          case 'comissoes':
            breakEven.custos.variaveis.comissoes += custo.valor;
            break;
          case 'impostos':
            breakEven.custos.variaveis.impostos += custo.valor;
            break;
          default:
            breakEven.custos.variaveis.outros += custo.valor;
        }
      }
    });

    // Calcular totais de custos
    breakEven.custos.fixos.total = 
      breakEven.custos.fixos.pessoal +
      breakEven.custos.fixos.aluguel +
      breakEven.custos.fixos.servicos +
      breakEven.custos.fixos.outros;

    breakEven.custos.variaveis.total = 
      breakEven.custos.variaveis.materiais +
      breakEven.custos.variaveis.comissoes +
      breakEven.custos.variaveis.impostos +
      breakEven.custos.variaveis.outros;

    breakEven.custos.total = breakEven.custos.fixos.total + breakEven.custos.variaveis.total;

    // Calcular margem de contribuição
    const custoVariavelUnitario = quantidadeVendida > 0 ? breakEven.custos.variaveis.total / quantidadeVendida : 0;
    breakEven.margemContribuicao.unitaria = precoUnitario - custoVariavelUnitario;
    breakEven.margemContribuicao.percentual = precoUnitario > 0 ? (breakEven.margemContribuicao.unitaria / precoUnitario) * 100 : 0;
    breakEven.margemContribuicao.total = receitaTotal - breakEven.custos.variaveis.total;

    // Calcular ponto de equilíbrio
    if (breakEven.margemContribuicao.unitaria > 0) {
      breakEven.pontoEquilibrio.unidades = Math.ceil(breakEven.custos.fixos.total / breakEven.margemContribuicao.unitaria);
      breakEven.pontoEquilibrio.receita = breakEven.pontoEquilibrio.unidades * precoUnitario;
      
      breakEven.pontoEquilibrio.atingido = quantidadeVendida >= breakEven.pontoEquilibrio.unidades;
      breakEven.pontoEquilibrio.percentualAtingido = breakEven.pontoEquilibrio.unidades > 0 ? 
        (quantidadeVendida / breakEven.pontoEquilibrio.unidades) * 100 : 0;
    }

    // Calcular margem de segurança
    if (breakEven.pontoEquilibrio.atingido) {
      breakEven.margemSeguranca.unidades = quantidadeVendida - breakEven.pontoEquilibrio.unidades;
      breakEven.margemSeguranca.receita = breakEven.margemSeguranca.unidades * precoUnitario;
      breakEven.margemSeguranca.percentual = quantidadeVendida > 0 ? 
        (breakEven.margemSeguranca.unidades / quantidadeVendida) * 100 : 0;
    }

    // Calcular alavancagem operacional
    const lucroOperacional = breakEven.margemContribuicao.total - breakEven.custos.fixos.total;
    if (lucroOperacional > 0 && breakEven.margemContribuicao.total > 0) {
      breakEven.alavancagemOperacional = breakEven.margemContribuicao.total / lucroOperacional;
    }

    setBreakEvenData(breakEven);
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
          <h2 className="text-2xl font-bold text-white">Análise de Break-even</h2>
          <p className="text-navy-300">Ponto de equilíbrio e margem de contribuição</p>
        </div>
        <div className="flex gap-3">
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
        </div>
      </div>

      {/* Configurações */}
      <div className="bg-navy-800 rounded-lg p-6 border border-navy-600">
        <h3 className="text-lg font-semibold text-white mb-4">Configurações de Análise</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-navy-300 mb-2">
              Preço Médio Unitário
            </label>
            <input
              type="number"
              value={precoUnitario}
              onChange={(e) => setPrecoUnitario(Number(e.target.value) || 100)}
              className="w-full px-3 py-2 bg-navy-700 border border-navy-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
              min="0.01"
              step="0.01"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-navy-300 mb-2">
              Meta de Vendas (unidades)
            </label>
            <input
              type="number"
              value={metaVendas}
              onChange={(e) => setMetaVendas(Number(e.target.value) || 0)}
              className="w-full px-3 py-2 bg-navy-700 border border-navy-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
              min="0"
            />
          </div>
        </div>
      </div>

      {/* Cards de Resumo */}
      {breakEvenData && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-navy-800 rounded-lg p-4 border border-navy-600">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-navy-300 text-sm">Ponto de Equilíbrio</p>
                <p className="text-primary-400 text-xl font-bold">
                  {breakEvenData.pontoEquilibrio.unidades.toLocaleString()} un
                </p>
                <p className="text-navy-300 text-xs">
                  {formatarMoeda(breakEvenData.pontoEquilibrio.receita)}
                </p>
              </div>
              <Target className="h-8 w-8 text-primary-400" />
            </div>
          </div>

          <div className="bg-navy-800 rounded-lg p-4 border border-navy-600">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-navy-300 text-sm">Margem Contribuição</p>
                <p className="text-green-400 text-xl font-bold">
                  {breakEvenData.margemContribuicao.percentual.toFixed(1)}%
                </p>
                <p className="text-navy-300 text-xs">
                  {formatarMoeda(breakEvenData.margemContribuicao.unitaria)} por unidade
                </p>
              </div>
              <BarChart3 className="h-8 w-8 text-green-400" />
            </div>
          </div>

          <div className="bg-navy-800 rounded-lg p-4 border border-navy-600">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-navy-300 text-sm">Status Atual</p>
                <p className={`text-xl font-bold ${breakEvenData.pontoEquilibrio.atingido ? 'text-green-400' : 'text-red-400'}`}>
                  {breakEvenData.pontoEquilibrio.percentualAtingido.toFixed(0)}%
                </p>
                <p className="text-navy-300 text-xs">
                  {breakEvenData.pontoEquilibrio.atingido ? 'Acima do PE' : 'Abaixo do PE'}
                </p>
              </div>
              <Activity className={`h-8 w-8 ${breakEvenData.pontoEquilibrio.atingido ? 'text-green-400' : 'text-red-400'}`} />
            </div>
          </div>

          <div className="bg-navy-800 rounded-lg p-4 border border-navy-600">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-navy-300 text-sm">Margem Segurança</p>
                <p className="text-blue-400 text-xl font-bold">
                  {breakEvenData.margemSeguranca.percentual.toFixed(1)}%
                </p>
                <p className="text-navy-300 text-xs">
                  {breakEvenData.margemSeguranca.unidades.toLocaleString()} unidades
                </p>
              </div>
              <Zap className="h-8 w-8 text-blue-400" />
            </div>
          </div>
        </div>
      )}

      {/* Análise Detalhada */}
      {breakEvenData && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Estrutura de Custos */}
          <div className="bg-navy-800 rounded-lg overflow-hidden">
            <div className="px-6 py-3 bg-red-900 bg-opacity-20 border-b border-navy-600">
              <h3 className="text-lg font-semibold text-red-400 flex items-center">
                <PieChart className="h-5 w-5 mr-2" />
                Estrutura de Custos
              </h3>
            </div>
            <div className="p-6">
              <div className="mb-6">
                <h4 className="text-red-300 font-semibold mb-3">
                  CUSTOS FIXOS - {formatarMoeda(breakEvenData.custos.fixos.total)}
                </h4>
                <div className="space-y-2 ml-4">
                  <div className="flex justify-between">
                    <span className="text-navy-300">Pessoal</span>
                    <span className="text-red-400">{formatarMoeda(breakEvenData.custos.fixos.pessoal)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-navy-300">Aluguel</span>
                    <span className="text-red-400">{formatarMoeda(breakEvenData.custos.fixos.aluguel)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-navy-300">Serviços</span>
                    <span className="text-red-400">{formatarMoeda(breakEvenData.custos.fixos.servicos)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-navy-300">Outros</span>
                    <span className="text-red-400">{formatarMoeda(breakEvenData.custos.fixos.outros)}</span>
                  </div>
                </div>
              </div>

              <div>
                <h4 className="text-orange-300 font-semibold mb-3">
                  CUSTOS VARIÁVEIS - {formatarMoeda(breakEvenData.custos.variaveis.total)}
                </h4>
                <div className="space-y-2 ml-4">
                  <div className="flex justify-between">
                    <span className="text-navy-300">Materiais</span>
                    <span className="text-orange-400">{formatarMoeda(breakEvenData.custos.variaveis.materiais)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-navy-300">Comissões</span>
                    <span className="text-orange-400">{formatarMoeda(breakEvenData.custos.variaveis.comissoes)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-navy-300">Impostos</span>
                    <span className="text-orange-400">{formatarMoeda(breakEvenData.custos.variaveis.impostos)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-navy-300">Outros</span>
                    <span className="text-orange-400">{formatarMoeda(breakEvenData.custos.variaveis.outros)}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Análise de Performance */}
          <div className="bg-navy-800 rounded-lg overflow-hidden">
            <div className="px-6 py-3 bg-green-900 bg-opacity-20 border-b border-navy-600">
              <h3 className="text-lg font-semibold text-green-400 flex items-center">
                <TrendingUp className="h-5 w-5 mr-2" />
                Análise de Performance
              </h3>
            </div>
            <div className="p-6 space-y-6">
              <div>
                <h4 className="text-white font-semibold mb-3">Receitas</h4>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-navy-300">Total do Período</span>
                    <span className="text-green-400">{formatarMoeda(breakEvenData.receitas.total)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-navy-300">Quantidade Vendida</span>
                    <span className="text-green-400">{breakEvenData.receitas.quantidadeVendida.toLocaleString()} un</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-navy-300">Preço Médio</span>
                    <span className="text-green-400">{formatarMoeda(breakEvenData.receitas.precoMedioUnitario)}</span>
                  </div>
                </div>
              </div>

              <div>
                <h4 className="text-white font-semibold mb-3">Margem de Contribuição</h4>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-navy-300">Por Unidade</span>
                    <span className="text-primary-400">{formatarMoeda(breakEvenData.margemContribuicao.unitaria)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-navy-300">Percentual</span>
                    <span className="text-primary-400">{breakEvenData.margemContribuicao.percentual.toFixed(2)}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-navy-300">Total</span>
                    <span className="text-primary-400">{formatarMoeda(breakEvenData.margemContribuicao.total)}</span>
                  </div>
                </div>
              </div>

              <div>
                <h4 className="text-white font-semibold mb-3">Indicadores</h4>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-navy-300">Alavancagem Operacional</span>
                    <span className="text-yellow-400">{breakEvenData.alavancagemOperacional.toFixed(2)}x</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-navy-300">Unidades para Meta</span>
                    <span className="text-blue-400">
                      {metaVendas > breakEvenData.receitas.quantidadeVendida ? 
                        `+${(metaVendas - breakEvenData.receitas.quantidadeVendida).toLocaleString()}` : 
                        'Meta atingida'
                      }
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Simulador de Cenários */}
      {breakEvenData && (
        <div className="bg-navy-800 rounded-lg p-6 border border-navy-600">
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center">
            <Calculator className="h-5 w-5 mr-2" />
            Simulador de Cenários
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Cenário Pessimista */}
            <div className="bg-red-900 bg-opacity-20 rounded-lg p-4">
              <h4 className="text-red-400 font-semibold mb-3">Cenário Pessimista (-20%)</h4>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-navy-300">Receita</span>
                  <span className="text-red-400">{formatarMoeda(breakEvenData.receitas.total * 0.8)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-navy-300">Ponto Equilíbrio</span>
                  <span className="text-red-400">{Math.ceil(breakEvenData.pontoEquilibrio.unidades * 1.25).toLocaleString()} un</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-navy-300">Status</span>
                  <span className="text-red-400">
                    {breakEvenData.receitas.total * 0.8 >= breakEvenData.pontoEquilibrio.receita ? 'Viável' : 'Inviável'}
                  </span>
                </div>
              </div>
            </div>

            {/* Cenário Realista */}
            <div className="bg-blue-900 bg-opacity-20 rounded-lg p-4">
              <h4 className="text-blue-400 font-semibold mb-3">Cenário Atual</h4>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-navy-300">Receita</span>
                  <span className="text-blue-400">{formatarMoeda(breakEvenData.receitas.total)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-navy-300">Ponto Equilíbrio</span>
                  <span className="text-blue-400">{breakEvenData.pontoEquilibrio.unidades.toLocaleString()} un</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-navy-300">Status</span>
                  <span className={breakEvenData.pontoEquilibrio.atingido ? 'text-green-400' : 'text-red-400'}>
                    {breakEvenData.pontoEquilibrio.atingido ? 'Atingido' : 'Não Atingido'}
                  </span>
                </div>
              </div>
            </div>

            {/* Cenário Otimista */}
            <div className="bg-green-900 bg-opacity-20 rounded-lg p-4">
              <h4 className="text-green-400 font-semibold mb-3">Cenário Otimista (+20%)</h4>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-navy-300">Receita</span>
                  <span className="text-green-400">{formatarMoeda(breakEvenData.receitas.total * 1.2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-navy-300">Margem Segurança</span>
                  <span className="text-green-400">
                    {((breakEvenData.receitas.quantidadeVendida * 1.2 - breakEvenData.pontoEquilibrio.unidades) / (breakEvenData.receitas.quantidadeVendida * 1.2) * 100).toFixed(1)}%
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-navy-300">Lucro Adicional</span>
                  <span className="text-green-400">
                    {formatarMoeda((breakEvenData.receitas.total * 0.2) * (breakEvenData.margemContribuicao.percentual / 100))}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {!breakEvenData && (
        <div className="text-center py-12">
          <Target className="h-12 w-12 text-navy-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-white mb-2">Dados insuficientes</h3>
          <p className="text-navy-300">
            Adicione lançamentos de receitas e custos para calcular o break-even
          </p>
        </div>
      )}
    </div>
  );
}