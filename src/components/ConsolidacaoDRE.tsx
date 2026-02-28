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
  DollarSign, 
  PieChart,
  BarChart3,
  Target,
  Activity,
  Calculator
} from 'lucide-react';

interface DREData {
  periodo: string;
  receitaOperacional: {
    vendas: number;
    servicos: number;
    outros: number;
    total: number;
  };
  custoProdutoVendido: {
    materiais: number;
    maoObra: number;
    outros: number;
    total: number;
  };
  lucroLiquido: number;
  despesasOperacionais: {
    vendas: number;
    administrativas: number;
    financeiras: number;
    total: number;
  };
  ebitda: number;
  lucroAntesImposto: number;
  impostos: number;
  margens: {
    margemLiquida: number;
    margemOperacional: number;
    margemEbitda: number;
  };
}

// Mapeamento de categorias para classificação DRE
const classificacaoDRE = {
  receitas: ['vendas', 'servicos', 'receita', 'faturamento', 'venda'],
  custos: ['custo', 'material', 'produto', 'mercadoria', 'estoque'],
  despesasVendas: ['marketing', 'vendas', 'comissao', 'publicidade'],
  despesasAdm: ['administrativa', 'escritorio', 'pessoal', 'salario', 'aluguel'],
  despesasFinanceiras: ['juros', 'financeiro', 'emprestimo', 'financiamento'],
  impostos: ['imposto', 'taxa', 'tributo', 'pis', 'cofins', 'ir', 'csll']
};

export default function ConsolidacaoDRE() {
  const { user } = useAuth();
  const { activeWorkspace } = useWorkspace();
  const [dreData, setDreData] = useState<DREData[]>([]);
  const [lancamentos, setLancamentos] = useState<Lancamento[]>([]);
  const [loading, setLoading] = useState(true);
  const [periodoSelecionado, setPeriodoSelecionado] = useState('ano-atual');
  const [tipoComparacao, setTipoComparacao] = useState<'mensal' | 'trimestral' | 'anual'>('mensal');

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
      calcularDRE();
    }
  }, [lancamentos, periodoSelecionado, tipoComparacao]);

  const classificarLancamento = (lancamento: Lancamento) => {
    const descricao = lancamento.descricao.toLowerCase();
    const categoria = lancamento.categoria.toLowerCase();
    const texto = `${descricao} ${categoria}`;

    if (lancamento.tipo === 'entrada') {
      return 'receitas';
    }

    // Classificar saídas
    for (const [tipo, palavrasChave] of Object.entries(classificacaoDRE)) {
      if (palavrasChave.some(palavra => texto.includes(palavra))) {
        return tipo;
      }
    }

    return 'despesasAdm'; // Default para despesas administrativas
  };

  const calcularDRE = () => {
    const agora = new Date();
    const dreDataArray: DREData[] = [];

    let periodos: { inicio: Date; fim: Date; label: string }[] = [];

    if (tipoComparacao === 'mensal') {
      // Últimos 12 meses
      for (let i = 11; i >= 0; i--) {
        const data = new Date(agora.getFullYear(), agora.getMonth() - i, 1);
        const inicio = new Date(data.getFullYear(), data.getMonth(), 1);
        const fim = new Date(data.getFullYear(), data.getMonth() + 1, 0);
        const label = data.toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' });
        periodos.push({ inicio, fim, label });
      }
    } else if (tipoComparacao === 'trimestral') {
      // Últimos 4 trimestres
      for (let i = 3; i >= 0; i--) {
        const trimestreAtual = Math.floor(agora.getMonth() / 3);
        const trimestre = trimestreAtual - i;
        let ano = agora.getFullYear();
        let trimestreAjustado = trimestre;
        
        if (trimestre < 0) {
          trimestreAjustado = trimestre + 4;
          ano--;
        }
        
        const inicio = new Date(ano, trimestreAjustado * 3, 1);
        const fim = new Date(ano, (trimestreAjustado + 1) * 3, 0);
        const label = `T${trimestreAjustado + 1}/${ano}`;
        periodos.push({ inicio, fim, label });
      }
    } else {
      // Últimos 3 anos
      for (let i = 2; i >= 0; i--) {
        const ano = agora.getFullYear() - i;
        const inicio = new Date(ano, 0, 1);
        const fim = new Date(ano, 11, 31);
        const label = ano.toString();
        periodos.push({ inicio, fim, label });
      }
    }

    periodos.forEach(periodo => {
      const lancamentosPeriodo = lancamentos.filter(l => {
        const dataString = formatarDataFirebase(l.dataCompetencia);
        const dataLancamento = new Date(dataString);
        return dataLancamento >= periodo.inicio && dataLancamento <= periodo.fim;
      });

      // Inicializar estrutura DRE
      const dre: DREData = {
        periodo: periodo.label,
        receitaOperacional: {
          vendas: 0,
          servicos: 0,
          outros: 0,
          total: 0
        },
        custoProdutoVendido: {
          materiais: 0,
          maoObra: 0,
          outros: 0,
          total: 0
        },
        despesasOperacionais: {
          vendas: 0,
          administrativas: 0,
          financeiras: 0,
          total: 0
        },
        lucroLiquido: 0,
        ebitda: 0,
        lucroAntesImposto: 0,
        impostos: 0,
        margens: {
          margemLiquida: 0,
          margemOperacional: 0,
          margemEbitda: 0
        }
      };

      // Classificar e somar lançamentos
      lancamentosPeriodo.forEach(lancamento => {
        const classificacao = classificarLancamento(lancamento);
        const valor = lancamento.valor;

        switch (classificacao) {
          case 'receitas':
            if (lancamento.categoria.toLowerCase().includes('venda')) {
              dre.receitaOperacional.vendas += valor;
            } else if (lancamento.categoria.toLowerCase().includes('servico')) {
              dre.receitaOperacional.servicos += valor;
            } else {
              dre.receitaOperacional.outros += valor;
            }
            break;
          
          case 'custos':
            if (lancamento.descricao.toLowerCase().includes('material')) {
              dre.custoProdutoVendido.materiais += valor;
            } else if (lancamento.descricao.toLowerCase().includes('mao') || 
                      lancamento.descricao.toLowerCase().includes('pessoal')) {
              dre.custoProdutoVendido.maoObra += valor;
            } else {
              dre.custoProdutoVendido.outros += valor;
            }
            break;
          
          case 'despesasVendas':
            dre.despesasOperacionais.vendas += valor;
            break;
          
          case 'despesasAdm':
            dre.despesasOperacionais.administrativas += valor;
            break;
          
          case 'despesasFinanceiras':
            dre.despesasOperacionais.financeiras += valor;
            break;
          
          case 'impostos':
            dre.impostos += valor;
            break;
        }
      });

      // Calcular totais
      dre.receitaOperacional.total = 
        dre.receitaOperacional.vendas + 
        dre.receitaOperacional.servicos + 
        dre.receitaOperacional.outros;

      dre.custoProdutoVendido.total = 
        dre.custoProdutoVendido.materiais + 
        dre.custoProdutoVendido.maoObra + 
        dre.custoProdutoVendido.outros;

      dre.despesasOperacionais.total = 
        dre.despesasOperacionais.vendas + 
        dre.despesasOperacionais.administrativas + 
        dre.despesasOperacionais.financeiras;

      // Calcular indicadores
      const lucroLiquido = dre.receitaOperacional.total - dre.custoProdutoVendido.total;
      const lucroOperacional = lucroLiquido - dre.despesasOperacionais.total;
      dre.ebitda = lucroOperacional + dre.despesasOperacionais.financeiras; // Simplificado
      dre.lucroAntesImposto = lucroOperacional;
      dre.lucroLiquido = dre.lucroAntesImposto - dre.impostos;

      // Calcular margens
      if (dre.receitaOperacional.total > 0) {
        dre.margens.margemLiquida = (dre.lucroLiquido / dre.receitaOperacional.total) * 100;
        dre.margens.margemOperacional = (lucroOperacional / dre.receitaOperacional.total) * 100;
        dre.margens.margemEbitda = (dre.ebitda / dre.receitaOperacional.total) * 100;
      }

      dreDataArray.push(dre);
    });

    setDreData(dreDataArray);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-400"></div>
      </div>
    );
  }

  const ultimaDRE = dreData[dreData.length - 1];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-white">DRE - Demonstração do Resultado</h2>
          <p className="text-navy-300">Análise de receitas, custos e margens operacionais</p>
        </div>
        <div className="flex gap-3">
          <select
            value={tipoComparacao}
            onChange={(e) => setTipoComparacao(e.target.value as any)}
            className="px-3 py-2 bg-navy-700 border border-navy-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option value="mensal">Mensal</option>
            <option value="trimestral">Trimestral</option>
            <option value="anual">Anual</option>
          </select>
        </div>
      </div>

      {/* Cards de Resumo */}
      {ultimaDRE && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-navy-800 rounded-lg p-4 border border-navy-600">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-navy-300 text-sm">Receita Total</p>
                <p className="text-green-400 text-xl font-bold">
                  {formatarMoeda(ultimaDRE.receitaOperacional.total)}
                </p>
              </div>
              <TrendingUp className="h-8 w-8 text-green-400" />
            </div>
          </div>

          <div className="bg-navy-800 rounded-lg p-4 border border-navy-600">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-navy-300 text-sm">Lucro Líquido</p>
                <p className={`text-xl font-bold ${ultimaDRE.lucroLiquido >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                  {formatarMoeda(ultimaDRE.lucroLiquido)}
                </p>
              </div>
              <DollarSign className="h-8 w-8 text-primary-400" />
            </div>
          </div>

          <div className="bg-navy-800 rounded-lg p-4 border border-navy-600">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-navy-300 text-sm">EBITDA</p>
                <p className={`text-xl font-bold ${ultimaDRE.ebitda >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                  {formatarMoeda(ultimaDRE.ebitda)}
                </p>
              </div>
              <BarChart3 className="h-8 w-8 text-primary-400" />
            </div>
          </div>

          <div className="bg-navy-800 rounded-lg p-4 border border-navy-600">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-navy-300 text-sm">Margem Líquida</p>
                <p className={`text-xl font-bold ${ultimaDRE.margens.margemLiquida >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                  {ultimaDRE.margens.margemLiquida.toFixed(1)}%
                </p>
              </div>
              <Target className="h-8 w-8 text-primary-400" />
            </div>
          </div>
        </div>
      )}

      {/* DRE Detalhada */}
      <div className="bg-navy-800 rounded-lg overflow-hidden">
        <div className="px-6 py-3 bg-navy-700 border-b border-navy-600">
          <h3 className="text-lg font-semibold text-white">Demonstração do Resultado Detalhada</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-navy-700">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-navy-300 uppercase tracking-wider">
                  Conta
                </th>
                {dreData.map((dre) => (
                  <th key={dre.periodo} className="px-6 py-3 text-right text-xs font-medium text-navy-300 uppercase tracking-wider">
                    {dre.periodo}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-navy-600">
              {/* Receitas */}
              <tr className="bg-green-900 bg-opacity-20">
                <td className="px-6 py-3 text-sm font-bold text-green-400">RECEITA OPERACIONAL</td>
                {dreData.map((dre) => (
                  <td key={dre.periodo} className="px-6 py-3 text-right text-sm font-bold text-green-400">
                    {formatarMoeda(dre.receitaOperacional.total)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-6 py-3 text-sm text-navy-300 pl-12">Vendas</td>
                {dreData.map((dre) => (
                  <td key={dre.periodo} className="px-6 py-3 text-right text-sm text-green-400">
                    {formatarMoeda(dre.receitaOperacional.vendas)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-6 py-3 text-sm text-navy-300 pl-12">Serviços</td>
                {dreData.map((dre) => (
                  <td key={dre.periodo} className="px-6 py-3 text-right text-sm text-green-400">
                    {formatarMoeda(dre.receitaOperacional.servicos)}
                  </td>
                ))}
              </tr>

              {/* Custos */}
              <tr className="bg-red-900 bg-opacity-20">
                <td className="px-6 py-3 text-sm font-bold text-red-400">(-) CUSTO DOS PRODUTOS/SERVIÇOS</td>
                {dreData.map((dre) => (
                  <td key={dre.periodo} className="px-6 py-3 text-right text-sm font-bold text-red-400">
                    ({formatarMoeda(dre.custoProdutoVendido.total)})
                  </td>
                ))}
              </tr>

              {/* Lucro Bruto */}
              <tr className="bg-primary-900 bg-opacity-20">
                <td className="px-6 py-3 text-sm font-bold text-primary-400">LUCRO BRUTO</td>
                {dreData.map((dre) => (
                  <td key={dre.periodo} className={`px-6 py-3 text-right text-sm font-bold ${
                    (dre.receitaOperacional.total - dre.custoProdutoVendido.total) >= 0 ? 'text-green-400' : 'text-red-400'
                  }`}>
                    {formatarMoeda(dre.receitaOperacional.total - dre.custoProdutoVendido.total)}
                  </td>
                ))}
              </tr>

              {/* Despesas */}
              <tr className="bg-red-900 bg-opacity-20">
                <td className="px-6 py-3 text-sm font-bold text-red-400">(-) DESPESAS OPERACIONAIS</td>
                {dreData.map((dre) => (
                  <td key={dre.periodo} className="px-6 py-3 text-right text-sm font-bold text-red-400">
                    ({formatarMoeda(dre.despesasOperacionais.total)})
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-6 py-3 text-sm text-navy-300 pl-12">Vendas e Marketing</td>
                {dreData.map((dre) => (
                  <td key={dre.periodo} className="px-6 py-3 text-right text-sm text-red-400">
                    ({formatarMoeda(dre.despesasOperacionais.vendas)})
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-6 py-3 text-sm text-navy-300 pl-12">Administrativas</td>
                {dreData.map((dre) => (
                  <td key={dre.periodo} className="px-6 py-3 text-right text-sm text-red-400">
                    ({formatarMoeda(dre.despesasOperacionais.administrativas)})
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-6 py-3 text-sm text-navy-300 pl-12">Financeiras</td>
                {dreData.map((dre) => (
                  <td key={dre.periodo} className="px-6 py-3 text-right text-sm text-red-400">
                    ({formatarMoeda(dre.despesasOperacionais.financeiras)})
                  </td>
                ))}
              </tr>

              {/* EBITDA */}
              <tr className="bg-yellow-900 bg-opacity-20">
                <td className="px-6 py-3 text-sm font-bold text-yellow-400">EBITDA</td>
                {dreData.map((dre) => (
                  <td key={dre.periodo} className={`px-6 py-3 text-right text-sm font-bold ${
                    dre.ebitda >= 0 ? 'text-green-400' : 'text-red-400'
                  }`}>
                    {formatarMoeda(dre.ebitda)}
                  </td>
                ))}
              </tr>

              {/* Impostos */}
              <tr>
                <td className="px-6 py-3 text-sm text-red-400">(-) Impostos</td>
                {dreData.map((dre) => (
                  <td key={dre.periodo} className="px-6 py-3 text-right text-sm text-red-400">
                    ({formatarMoeda(dre.impostos)})
                  </td>
                ))}
              </tr>

              {/* Lucro Líquido */}
              <tr className="bg-primary-600">
                <td className="px-6 py-3 text-sm font-bold text-white">LUCRO LÍQUIDO</td>
                {dreData.map((dre) => (
                  <td key={dre.periodo} className={`px-6 py-3 text-right text-sm font-bold ${
                    dre.lucroLiquido >= 0 ? 'text-green-400' : 'text-red-400'
                  }`}>
                    {formatarMoeda(dre.lucroLiquido)}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Análise de Margens */}
      {ultimaDRE && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-navy-800 rounded-lg p-6 border border-navy-600">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-white">Margem Líquida</h3>
              <Calculator className="h-6 w-6 text-primary-400" />
            </div>
            <p className={`text-2xl font-bold ${ultimaDRE.margens.margemLiquida >= 0 ? 'text-green-400' : 'text-red-400'}`}>
              {ultimaDRE.margens.margemLiquida.toFixed(2)}%
            </p>
            <p className="text-sm text-navy-300 mt-2">
              Lucro líquido sobre receita total
            </p>
          </div>

          <div className="bg-navy-800 rounded-lg p-6 border border-navy-600">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-white">Margem Operacional</h3>
              <Activity className="h-6 w-6 text-primary-400" />
            </div>
            <p className={`text-2xl font-bold ${ultimaDRE.margens.margemOperacional >= 0 ? 'text-green-400' : 'text-red-400'}`}>
              {ultimaDRE.margens.margemOperacional.toFixed(2)}%
            </p>
            <p className="text-sm text-navy-300 mt-2">
              Eficiência operacional
            </p>
          </div>

          <div className="bg-navy-800 rounded-lg p-6 border border-navy-600">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-white">Margem EBITDA</h3>
              <PieChart className="h-6 w-6 text-primary-400" />
            </div>
            <p className={`text-2xl font-bold ${ultimaDRE.margens.margemEbitda >= 0 ? 'text-green-400' : 'text-red-400'}`}>
              {ultimaDRE.margens.margemEbitda.toFixed(2)}%
            </p>
            <p className="text-sm text-navy-300 mt-2">
              Geração de caixa operacional
            </p>
          </div>
        </div>
      )}

      {dreData.length === 0 && (
        <div className="text-center py-12">
          <Calculator className="h-12 w-12 text-navy-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-white mb-2">Dados insuficientes para DRE</h3>
          <p className="text-navy-300">
            Adicione lançamentos categorizados para gerar a demonstração de resultado
          </p>
        </div>
      )}
    </div>
  );
}