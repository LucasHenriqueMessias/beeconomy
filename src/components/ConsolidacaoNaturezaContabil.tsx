'use client';

import { useState, useEffect } from 'react';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { useAuth } from '@/contexts/AuthContext';
import { collection, query, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { formatarMoeda, formatarDataFirebase, Lancamento } from '@/lib/financeiro';
import { 
  Building2, 
  CreditCard, 
  TrendingUp, 
  PieChart,
  BarChart3,
  Layers,
  Target,
  Activity
} from 'lucide-react';

interface NaturezaContabil {
  ativo: {
    circulante: {
      disponibilidades: number;
      contasReceber: number;
      estoques: number;
      outros: number;
      total: number;
    };
    naoCirculante: {
      imobilizado: number;
      intangivel: number;
      investimentos: number;
      outros: number;
      total: number;
    };
    total: number;
  };
  passivo: {
    circulante: {
      contasPagar: number;
      emprestimos: number;
      tributos: number;
      outros: number;
      total: number;
    };
    naoCirculante: {
      financiamentos: number;
      provisoes: number;
      outros: number;
      total: number;
    };
    total: number;
  };
  patrimonio: {
    capital: number;
    reservas: number;
    lucrosAcumulados: number;
    total: number;
  };
  balanco: boolean;
}

// Mapeamento de categorias para natureza contábil
const classificacaoNatureza = {
  ativoCirculante: {
    disponibilidades: ['caixa', 'banco', 'disponivel', 'dinheiro'],
    contasReceber: ['receber', 'cliente', 'duplicata', 'credito'],
    estoques: ['estoque', 'mercadoria', 'produto', 'material'],
    outros: ['ativo', 'circulante']
  },
  ativoNaoCirculante: {
    imobilizado: ['equipamento', 'veiculo', 'imovel', 'maquina', 'mobilia'],
    intangivel: ['software', 'marca', 'patente', 'licenca'],
    investimentos: ['investimento', 'aplicacao', 'acao', 'titulo']
  },
  passivoCirculante: {
    contasPagar: ['fornecedor', 'pagar', 'duplicata', 'credito'],
    emprestimos: ['emprestimo', 'financiamento', 'cartao'],
    tributos: ['imposto', 'taxa', 'tributo', 'pis', 'cofins', 'ir'],
    outros: ['passivo', 'circulante']
  },
  passivoNaoCirculante: {
    financiamentos: ['financiamento', 'longo prazo', 'parcelamento'],
    provisoes: ['provisao', 'contingencia', 'reserva']
  },
  patrimonio: {
    capital: ['capital', 'social', 'integralizacao'],
    reservas: ['reserva', 'lucro', 'retido'],
    lucros: ['lucro', 'resultado', 'acumulado']
  }
};

export default function ConsolidacaoNaturezaContabil() {
  const { user } = useAuth();
  const { activeWorkspace } = useWorkspace();
  const [naturezaData, setNaturezaData] = useState<NaturezaContabil | null>(null);
  const [lancamentos, setLancamentos] = useState<Lancamento[]>([]);
  const [loading, setLoading] = useState(true);
  const [periodoSelecionado, setPeriodoSelecionado] = useState('ano-atual');
  const [tipoVisualizacao, setTipoVisualizacao] = useState<'balanco' | 'evolucao' | 'detalhado'>('balanco');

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
      calcularNaturezaContabil();
    }
  }, [lancamentos, periodoSelecionado]);

  const classificarLancamento = (lancamento: Lancamento): { natureza: string; subgrupo: string } => {
    const descricao = lancamento.descricao.toLowerCase();
    const categoria = lancamento.categoria.toLowerCase();
    const texto = `${descricao} ${categoria}`;

    // Verificar Ativo Circulante
    for (const [subgrupo, palavrasChave] of Object.entries(classificacaoNatureza.ativoCirculante)) {
      if (palavrasChave.some(palavra => texto.includes(palavra))) {
        return { natureza: 'ativoCirculante', subgrupo };
      }
    }

    // Verificar Ativo Não Circulante
    for (const [subgrupo, palavrasChave] of Object.entries(classificacaoNatureza.ativoNaoCirculante)) {
      if (palavrasChave.some(palavra => texto.includes(palavra))) {
        return { natureza: 'ativoNaoCirculante', subgrupo };
      }
    }

    // Verificar Passivo Circulante
    for (const [subgrupo, palavrasChave] of Object.entries(classificacaoNatureza.passivoCirculante)) {
      if (palavrasChave.some(palavra => texto.includes(palavra))) {
        return { natureza: 'passivoCirculante', subgrupo };
      }
    }

    // Verificar Passivo Não Circulante
    for (const [subgrupo, palavrasChave] of Object.entries(classificacaoNatureza.passivoNaoCirculante)) {
      if (palavrasChave.some(palavra => texto.includes(palavra))) {
        return { natureza: 'passivoNaoCirculante', subgrupo };
      }
    }

    // Verificar Patrimônio
    for (const [subgrupo, palavrasChave] of Object.entries(classificacaoNatureza.patrimonio)) {
      if (palavrasChave.some(palavra => texto.includes(palavra))) {
        return { natureza: 'patrimonio', subgrupo };
      }
    }

    // Classificação por tipo de lançamento
    if (lancamento.tipo === 'entrada') {
      return { natureza: 'ativoCirculante', subgrupo: 'disponibilidades' };
    } else {
      return { natureza: 'passivoCirculante', subgrupo: 'contasPagar' };
    }
  };

  const calcularNaturezaContabil = () => {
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

    // Inicializar estrutura do balanço
    const natureza: NaturezaContabil = {
      ativo: {
        circulante: {
          disponibilidades: 0,
          contasReceber: 0,
          estoques: 0,
          outros: 0,
          total: 0
        },
        naoCirculante: {
          imobilizado: 0,
          intangivel: 0,
          investimentos: 0,
          outros: 0,
          total: 0
        },
        total: 0
      },
      passivo: {
        circulante: {
          contasPagar: 0,
          emprestimos: 0,
          tributos: 0,
          outros: 0,
          total: 0
        },
        naoCirculante: {
          financiamentos: 0,
          provisoes: 0,
          outros: 0,
          total: 0
        },
        total: 0
      },
      patrimonio: {
        capital: 0,
        reservas: 0,
        lucrosAcumulados: 0,
        total: 0
      },
      balanco: false
    };

    // Processar lançamentos
    lancamentosPeriodo.forEach(lancamento => {
      const { natureza: nat, subgrupo } = classificarLancamento(lancamento);
      const valor = lancamento.valor;

      switch (nat) {
        case 'ativoCirculante':
          switch (subgrupo) {
            case 'disponibilidades':
              natureza.ativo.circulante.disponibilidades += valor;
              break;
            case 'contasReceber':
              natureza.ativo.circulante.contasReceber += valor;
              break;
            case 'estoques':
              natureza.ativo.circulante.estoques += valor;
              break;
            default:
              natureza.ativo.circulante.outros += valor;
          }
          break;

        case 'ativoNaoCirculante':
          switch (subgrupo) {
            case 'imobilizado':
              natureza.ativo.naoCirculante.imobilizado += valor;
              break;
            case 'intangivel':
              natureza.ativo.naoCirculante.intangivel += valor;
              break;
            case 'investimentos':
              natureza.ativo.naoCirculante.investimentos += valor;
              break;
            default:
              natureza.ativo.naoCirculante.outros += valor;
          }
          break;

        case 'passivoCirculante':
          switch (subgrupo) {
            case 'contasPagar':
              natureza.passivo.circulante.contasPagar += valor;
              break;
            case 'emprestimos':
              natureza.passivo.circulante.emprestimos += valor;
              break;
            case 'tributos':
              natureza.passivo.circulante.tributos += valor;
              break;
            default:
              natureza.passivo.circulante.outros += valor;
          }
          break;

        case 'passivoNaoCirculante':
          switch (subgrupo) {
            case 'financiamentos':
              natureza.passivo.naoCirculante.financiamentos += valor;
              break;
            case 'provisoes':
              natureza.passivo.naoCirculante.provisoes += valor;
              break;
            default:
              natureza.passivo.naoCirculante.outros += valor;
          }
          break;

        case 'patrimonio':
          switch (subgrupo) {
            case 'capital':
              natureza.patrimonio.capital += valor;
              break;
            case 'reservas':
              natureza.patrimonio.reservas += valor;
              break;
            default:
              natureza.patrimonio.lucrosAcumulados += valor;
          }
          break;
      }
    });

    // Calcular totais
    natureza.ativo.circulante.total = 
      natureza.ativo.circulante.disponibilidades +
      natureza.ativo.circulante.contasReceber +
      natureza.ativo.circulante.estoques +
      natureza.ativo.circulante.outros;

    natureza.ativo.naoCirculante.total = 
      natureza.ativo.naoCirculante.imobilizado +
      natureza.ativo.naoCirculante.intangivel +
      natureza.ativo.naoCirculante.investimentos +
      natureza.ativo.naoCirculante.outros;

    natureza.ativo.total = natureza.ativo.circulante.total + natureza.ativo.naoCirculante.total;

    natureza.passivo.circulante.total = 
      natureza.passivo.circulante.contasPagar +
      natureza.passivo.circulante.emprestimos +
      natureza.passivo.circulante.tributos +
      natureza.passivo.circulante.outros;

    natureza.passivo.naoCirculante.total = 
      natureza.passivo.naoCirculante.financiamentos +
      natureza.passivo.naoCirculante.provisoes +
      natureza.passivo.naoCirculante.outros;

    natureza.passivo.total = natureza.passivo.circulante.total + natureza.passivo.naoCirculante.total;

    natureza.patrimonio.total = 
      natureza.patrimonio.capital +
      natureza.patrimonio.reservas +
      natureza.patrimonio.lucrosAcumulados;

    // Verificar se o balanço está fechado
    const totalPassivoPatrimonio = natureza.passivo.total + natureza.patrimonio.total;
    natureza.balanco = Math.abs(natureza.ativo.total - totalPassivoPatrimonio) < 0.01;

    setNaturezaData(natureza);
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
          <h2 className="text-2xl font-bold text-white">Natureza Contábil</h2>
          <p className="text-navy-300">Classificação patrimonial - Balanço Patrimonial</p>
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
          <select
            value={tipoVisualizacao}
            onChange={(e) => setTipoVisualizacao(e.target.value as any)}
            className="px-3 py-2 bg-navy-700 border border-navy-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option value="balanco">Balanço Patrimonial</option>
            <option value="detalhado">Detalhado</option>
          </select>
        </div>
      </div>

      {/* Status do Balanço */}
      {naturezaData && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-navy-800 rounded-lg p-4 border border-navy-600">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-navy-300 text-sm">Total do Ativo</p>
                <p className="text-blue-400 text-xl font-bold">
                  {formatarMoeda(naturezaData.ativo.total)}
                </p>
              </div>
              <Building2 className="h-8 w-8 text-blue-400" />
            </div>
          </div>

          <div className="bg-navy-800 rounded-lg p-4 border border-navy-600">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-navy-300 text-sm">Total do Passivo</p>
                <p className="text-red-400 text-xl font-bold">
                  {formatarMoeda(naturezaData.passivo.total)}
                </p>
              </div>
              <CreditCard className="h-8 w-8 text-red-400" />
            </div>
          </div>

          <div className="bg-navy-800 rounded-lg p-4 border border-navy-600">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-navy-300 text-sm">Patrimônio Líquido</p>
                <p className="text-green-400 text-xl font-bold">
                  {formatarMoeda(naturezaData.patrimonio.total)}
                </p>
              </div>
              <TrendingUp className="h-8 w-8 text-green-400" />
            </div>
          </div>

          <div className="bg-navy-800 rounded-lg p-4 border border-navy-600">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-navy-300 text-sm">Status Balanço</p>
                <p className={`text-sm font-bold ${naturezaData.balanco ? 'text-green-400' : 'text-yellow-400'}`}>
                  {naturezaData.balanco ? 'Fechado' : 'Divergente'}
                </p>
              </div>
              <Target className={`h-8 w-8 ${naturezaData.balanco ? 'text-green-400' : 'text-yellow-400'}`} />
            </div>
          </div>
        </div>
      )}

      {/* Balanço Patrimonial */}
      {naturezaData && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* ATIVO */}
          <div className="bg-navy-800 rounded-lg overflow-hidden">
            <div className="px-6 py-3 bg-blue-900 bg-opacity-20 border-b border-navy-600">
              <h3 className="text-lg font-semibold text-blue-400 flex items-center">
                <Layers className="h-5 w-5 mr-2" />
                ATIVO - {formatarMoeda(naturezaData.ativo.total)}
              </h3>
            </div>
            <div className="p-6">
              {/* Ativo Circulante */}
              <div className="mb-6">
                <h4 className="text-blue-300 font-semibold mb-3">
                  CIRCULANTE - {formatarMoeda(naturezaData.ativo.circulante.total)}
                </h4>
                <div className="space-y-2 ml-4">
                  <div className="flex justify-between">
                    <span className="text-navy-300">Disponibilidades</span>
                    <span className="text-blue-400">{formatarMoeda(naturezaData.ativo.circulante.disponibilidades)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-navy-300">Contas a Receber</span>
                    <span className="text-blue-400">{formatarMoeda(naturezaData.ativo.circulante.contasReceber)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-navy-300">Estoques</span>
                    <span className="text-blue-400">{formatarMoeda(naturezaData.ativo.circulante.estoques)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-navy-300">Outros</span>
                    <span className="text-blue-400">{formatarMoeda(naturezaData.ativo.circulante.outros)}</span>
                  </div>
                </div>
              </div>

              {/* Ativo Não Circulante */}
              <div>
                <h4 className="text-blue-300 font-semibold mb-3">
                  NÃO CIRCULANTE - {formatarMoeda(naturezaData.ativo.naoCirculante.total)}
                </h4>
                <div className="space-y-2 ml-4">
                  <div className="flex justify-between">
                    <span className="text-navy-300">Imobilizado</span>
                    <span className="text-blue-400">{formatarMoeda(naturezaData.ativo.naoCirculante.imobilizado)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-navy-300">Intangível</span>
                    <span className="text-blue-400">{formatarMoeda(naturezaData.ativo.naoCirculante.intangivel)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-navy-300">Investimentos</span>
                    <span className="text-blue-400">{formatarMoeda(naturezaData.ativo.naoCirculante.investimentos)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-navy-300">Outros</span>
                    <span className="text-blue-400">{formatarMoeda(naturezaData.ativo.naoCirculante.outros)}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* PASSIVO + PATRIMÔNIO */}
          <div className="bg-navy-800 rounded-lg overflow-hidden">
            <div className="px-6 py-3 bg-red-900 bg-opacity-20 border-b border-navy-600">
              <h3 className="text-lg font-semibold text-red-400 flex items-center">
                <BarChart3 className="h-5 w-5 mr-2" />
                PASSIVO + PATRIMÔNIO - {formatarMoeda(naturezaData.passivo.total + naturezaData.patrimonio.total)}
              </h3>
            </div>
            <div className="p-6">
              {/* Passivo Circulante */}
              <div className="mb-6">
                <h4 className="text-red-300 font-semibold mb-3">
                  PASSIVO CIRCULANTE - {formatarMoeda(naturezaData.passivo.circulante.total)}
                </h4>
                <div className="space-y-2 ml-4">
                  <div className="flex justify-between">
                    <span className="text-navy-300">Contas a Pagar</span>
                    <span className="text-red-400">{formatarMoeda(naturezaData.passivo.circulante.contasPagar)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-navy-300">Empréstimos</span>
                    <span className="text-red-400">{formatarMoeda(naturezaData.passivo.circulante.emprestimos)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-navy-300">Tributos</span>
                    <span className="text-red-400">{formatarMoeda(naturezaData.passivo.circulante.tributos)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-navy-300">Outros</span>
                    <span className="text-red-400">{formatarMoeda(naturezaData.passivo.circulante.outros)}</span>
                  </div>
                </div>
              </div>

              {/* Passivo Não Circulante */}
              <div className="mb-6">
                <h4 className="text-red-300 font-semibold mb-3">
                  PASSIVO NÃO CIRCULANTE - {formatarMoeda(naturezaData.passivo.naoCirculante.total)}
                </h4>
                <div className="space-y-2 ml-4">
                  <div className="flex justify-between">
                    <span className="text-navy-300">Financiamentos</span>
                    <span className="text-red-400">{formatarMoeda(naturezaData.passivo.naoCirculante.financiamentos)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-navy-300">Provisões</span>
                    <span className="text-red-400">{formatarMoeda(naturezaData.passivo.naoCirculante.provisoes)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-navy-300">Outros</span>
                    <span className="text-red-400">{formatarMoeda(naturezaData.passivo.naoCirculante.outros)}</span>
                  </div>
                </div>
              </div>

              {/* Patrimônio Líquido */}
              <div>
                <h4 className="text-green-300 font-semibold mb-3">
                  PATRIMÔNIO LÍQUIDO - {formatarMoeda(naturezaData.patrimonio.total)}
                </h4>
                <div className="space-y-2 ml-4">
                  <div className="flex justify-between">
                    <span className="text-navy-300">Capital Social</span>
                    <span className="text-green-400">{formatarMoeda(naturezaData.patrimonio.capital)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-navy-300">Reservas</span>
                    <span className="text-green-400">{formatarMoeda(naturezaData.patrimonio.reservas)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-navy-300">Lucros Acumulados</span>
                    <span className="text-green-400">{formatarMoeda(naturezaData.patrimonio.lucrosAcumulados)}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Indicadores de Liquidez */}
      {naturezaData && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-navy-800 rounded-lg p-6 border border-navy-600">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-white">Liquidez Corrente</h3>
              <Activity className="h-6 w-6 text-primary-400" />
            </div>
            <p className="text-2xl font-bold text-primary-400">
              {naturezaData.passivo.circulante.total > 0 ? 
                (naturezaData.ativo.circulante.total / naturezaData.passivo.circulante.total).toFixed(2) : 
                '∞'
              }
            </p>
            <p className="text-sm text-navy-300 mt-2">
              Ativo Circulante / Passivo Circulante
            </p>
          </div>

          <div className="bg-navy-800 rounded-lg p-6 border border-navy-600">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-white">Endividamento</h3>
              <PieChart className="h-6 w-6 text-primary-400" />
            </div>
            <p className="text-2xl font-bold text-primary-400">
              {naturezaData.ativo.total > 0 ? 
                ((naturezaData.passivo.total / naturezaData.ativo.total) * 100).toFixed(1) : 
                '0'
              }%
            </p>
            <p className="text-sm text-navy-300 mt-2">
              Passivo Total / Ativo Total
            </p>
          </div>

          <div className="bg-navy-800 rounded-lg p-6 border border-navy-600">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-white">Participação PL</h3>
              <Target className="h-6 w-6 text-primary-400" />
            </div>
            <p className="text-2xl font-bold text-green-400">
              {naturezaData.ativo.total > 0 ? 
                ((naturezaData.patrimonio.total / naturezaData.ativo.total) * 100).toFixed(1) : 
                '0'
              }%
            </p>
            <p className="text-sm text-navy-300 mt-2">
              Patrimônio Líquido / Ativo Total
            </p>
          </div>
        </div>
      )}

      {!naturezaData && (
        <div className="text-center py-12">
          <Building2 className="h-12 w-12 text-navy-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-white mb-2">Dados insuficientes</h3>
          <p className="text-navy-300">
            Adicione lançamentos categorizados para gerar o balanço patrimonial
          </p>
        </div>
      )}
    </div>
  );
}