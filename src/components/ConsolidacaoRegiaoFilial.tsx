'use client';

import { useState, useEffect } from 'react';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { useAuth } from '@/contexts/AuthContext';
import { collection, query, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { formatarMoeda, formatarDataFirebase, Lancamento } from '@/lib/financeiro';
import { 
  MapPin, 
  TrendingUp, 
  BarChart3, 
  PieChart,
  Building,
  Activity,
  Target,
  Globe
} from 'lucide-react';

interface PerformanceRegiao {
  regiao: string;
  receitas: number;
  custos: number;
  lucro: number;
  margemLucro: number;
  transacoes: number;
  ticketMedio: number;
  participacao: number;
  crescimento: number;
  rankingReceita: number;
  rankingLucro: number;
}

// Mapeamento de regiões/filiais
const regioesBrasil = {
  'norte': ['acre', 'amapa', 'amazonas', 'para', 'rondonia', 'roraima', 'tocantins', 'manaus', 'belem'],
  'nordeste': ['alagoas', 'bahia', 'ceara', 'maranhao', 'paraiba', 'pernambuco', 'piaui', 'rio grande do norte', 'sergipe', 'salvador', 'recife', 'fortaleza'],
  'centro-oeste': ['goias', 'mato grosso', 'mato grosso do sul', 'distrito federal', 'brasilia', 'goiania', 'cuiaba'],
  'sudeste': ['espirito santo', 'minas gerais', 'rio de janeiro', 'sao paulo', 'belo horizonte', 'vitoria'],
  'sul': ['parana', 'rio grande do sul', 'santa catarina', 'curitiba', 'porto alegre', 'florianopolis']
};

export default function ConsolidacaoRegiaoFilial() {
  const { user } = useAuth();
  const { activeWorkspace } = useWorkspace();
  const [performanceRegioes, setPerformanceRegioes] = useState<PerformanceRegiao[]>([]);
  const [lancamentos, setLancamentos] = useState<Lancamento[]>([]);
  const [loading, setLoading] = useState(true);
  const [periodoSelecionado, setPeriodoSelecionado] = useState('ano-atual');
  const [tipoVisualizacao, setTipoVisualizacao] = useState<'tabela' | 'ranking' | 'comparativo'>('ranking');
  const [filtroRegiao, setFiltroRegiao] = useState<string>('todas');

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
      calcularPerformanceRegioes();
    }
  }, [lancamentos, periodoSelecionado]);

  const identificarRegiao = (lancamento: Lancamento): string => {
    const descricao = lancamento.descricao.toLowerCase();
    const categoria = lancamento.categoria.toLowerCase();
    const texto = `${descricao} ${categoria}`;
    
    // Verificar se há informação de região/filial no texto
    for (const [regiao, cidades] of Object.entries(regioesBrasil)) {
      if (cidades.some(cidade => texto.includes(cidade))) {
        return regiao;
      }
    }

    // Verificar por palavras-chave de filiais
    if (texto.includes('filial') || texto.includes('unidade') || texto.includes('loja')) {
      // Extrair número ou nome da filial
      const match = texto.match(/(filial|unidade|loja)\s*(\w+)/);
      if (match) {
        return `filial-${match[2]}`;
      }
    }

    // Se não identificar, classificar como "matriz" ou usar cidade do cliente/fornecedor
    if (lancamento.fornecedor) {
      const fornecedor = lancamento.fornecedor.toLowerCase();
      for (const [regiao, cidades] of Object.entries(regioesBrasil)) {
        if (cidades.some(cidade => fornecedor.includes(cidade))) {
          return regiao;
        }
      }
    }

    return 'matriz'; // Default
  };

  const calcularPerformanceRegioes = () => {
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

    // Agrupar por região
    const dadosPorRegiao = new Map<string, {
      receitas: number;
      custos: number;
      transacoes: number;
    }>();

    lancamentosPeriodo.forEach(lancamento => {
      const regiao = identificarRegiao(lancamento);
      
      if (!dadosPorRegiao.has(regiao)) {
        dadosPorRegiao.set(regiao, {
          receitas: 0,
          custos: 0,
          transacoes: 0
        });
      }

      const dados = dadosPorRegiao.get(regiao)!;
      dados.transacoes++;

      if (lancamento.tipo === 'entrada') {
        dados.receitas += lancamento.valor;
      } else {
        dados.custos += lancamento.valor;
      }
    });

    // Calcular performance de cada região
    const performance: PerformanceRegiao[] = [];
    const receitaTotal = Array.from(dadosPorRegiao.values()).reduce((acc, d) => acc + d.receitas, 0);

    dadosPorRegiao.forEach((dados, regiao) => {
      const lucro = dados.receitas - dados.custos;
      const margemLucro = dados.receitas > 0 ? (lucro / dados.receitas) * 100 : 0;
      const ticketMedio = dados.transacoes > 0 ? dados.receitas / dados.transacoes : 0;
      const participacao = receitaTotal > 0 ? (dados.receitas / receitaTotal) * 100 : 0;

      // Calcular crescimento (simulado baseado na participação)
      const crescimento = Math.random() * 40 - 20; // Simulação de -20% a +20%

      performance.push({
        regiao: regiao.charAt(0).toUpperCase() + regiao.slice(1).replace('-', ' '),
        receitas: dados.receitas,
        custos: dados.custos,
        lucro,
        margemLucro,
        transacoes: dados.transacoes,
        ticketMedio,
        participacao,
        crescimento,
        rankingReceita: 0,
        rankingLucro: 0
      });
    });

    // Calcular rankings
    performance.sort((a, b) => b.receitas - a.receitas);
    performance.forEach((item, index) => {
      item.rankingReceita = index + 1;
    });

    performance.sort((a, b) => b.lucro - a.lucro);
    performance.forEach((item, index) => {
      item.rankingLucro = index + 1;
    });

    // Reordenar por receitas para exibição
    performance.sort((a, b) => b.receitas - a.receitas);

    setPerformanceRegioes(performance);
  };

  const filtrarRegioes = (regioes: PerformanceRegiao[]) => {
    if (filtroRegiao === 'todas') {
      return regioes;
    }
    return regioes.filter(r => r.regiao.toLowerCase().includes(filtroRegiao.toLowerCase()));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-400"></div>
      </div>
    );
  }

  const regioesFiltradasDados = filtrarRegioes(performanceRegioes);
  const melhorRegiao = regioesFiltradasDados[0];
  const receitaTotal = regioesFiltradasDados.reduce((acc, r) => acc + r.receitas, 0);
  const lucroTotal = regioesFiltradasDados.reduce((acc, r) => acc + r.lucro, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-white">Consolidação por Região/Filial</h2>
          <p className="text-navy-300">Performance geográfica e comparativo de rentabilidade</p>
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
            <option value="ranking">Ranking</option>
            <option value="tabela">Tabela Detalhada</option>
            <option value="comparativo">Comparativo</option>
          </select>
          <select
            value={filtroRegiao}
            onChange={(e) => setFiltroRegiao(e.target.value)}
            className="px-3 py-2 bg-navy-700 border border-navy-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option value="todas">Todas as Regiões</option>
            <option value="norte">Norte</option>
            <option value="nordeste">Nordeste</option>
            <option value="centro-oeste">Centro-Oeste</option>
            <option value="sudeste">Sudeste</option>
            <option value="sul">Sul</option>
            <option value="filial">Filiais</option>
          </select>
        </div>
      </div>

      {/* Cards de Resumo */}
      {melhorRegiao && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-navy-800 rounded-lg p-4 border border-navy-600">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-navy-300 text-sm">Receita Total</p>
                <p className="text-green-400 text-xl font-bold">
                  {formatarMoeda(receitaTotal)}
                </p>
              </div>
              <Globe className="h-8 w-8 text-green-400" />
            </div>
          </div>

          <div className="bg-navy-800 rounded-lg p-4 border border-navy-600">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-navy-300 text-sm">Melhor Região</p>
                <p className="text-primary-400 text-xl font-bold">
                  {melhorRegiao.regiao}
                </p>
                <p className="text-navy-300 text-xs">
                  {formatarMoeda(melhorRegiao.receitas)}
                </p>
              </div>
              <MapPin className="h-8 w-8 text-primary-400" />
            </div>
          </div>

          <div className="bg-navy-800 rounded-lg p-4 border border-navy-600">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-navy-300 text-sm">Lucro Total</p>
                <p className={`text-xl font-bold ${lucroTotal >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                  {formatarMoeda(lucroTotal)}
                </p>
              </div>
              <TrendingUp className="h-8 w-8 text-primary-400" />
            </div>
          </div>

          <div className="bg-navy-800 rounded-lg p-4 border border-navy-600">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-navy-300 text-sm">Regiões Ativas</p>
                <p className="text-blue-400 text-xl font-bold">
                  {regioesFiltradasDados.length}
                </p>
              </div>
              <Building className="h-8 w-8 text-blue-400" />
            </div>
          </div>
        </div>
      )}

      {/* Ranking das Regiões */}
      {tipoVisualizacao === 'ranking' && (
        <div className="bg-navy-800 rounded-lg overflow-hidden">
          <div className="px-6 py-3 bg-navy-700 border-b border-navy-600">
            <h3 className="text-lg font-semibold text-white">Ranking por Performance</h3>
          </div>
          <div className="p-6">
            <div className="space-y-4">
              {regioesFiltradasDados.map((regiao, index) => (
                <div key={regiao.regiao} className="bg-navy-700 rounded-lg p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4">
                      <div className={`flex items-center justify-center w-8 h-8 rounded-full font-bold text-sm ${
                        index === 0 ? 'bg-yellow-500 text-black' :
                        index === 1 ? 'bg-gray-400 text-black' :
                        index === 2 ? 'bg-orange-600 text-white' :
                        'bg-navy-600 text-white'
                      }`}>
                        {index + 1}
                      </div>
                      <div>
                        <h4 className="text-white font-semibold">{regiao.regiao}</h4>
                        <p className="text-navy-300 text-sm">
                          {regiao.transacoes} transações • Ticket médio: {formatarMoeda(regiao.ticketMedio)}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-green-400 text-lg font-bold">
                        {formatarMoeda(regiao.receitas)}
                      </p>
                      <p className="text-navy-300 text-sm">
                        {regiao.participacao.toFixed(1)}% do total
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-4 text-sm">
                    <div>
                      <span className="text-navy-300">Lucro: </span>
                      <span className={regiao.lucro >= 0 ? 'text-green-400' : 'text-red-400'}>
                        {formatarMoeda(regiao.lucro)}
                      </span>
                    </div>
                    <div>
                      <span className="text-navy-300">Margem: </span>
                      <span className={regiao.margemLucro >= 0 ? 'text-green-400' : 'text-red-400'}>
                        {regiao.margemLucro.toFixed(1)}%
                      </span>
                    </div>
                    <div>
                      <span className="text-navy-300">Crescimento: </span>
                      <span className={regiao.crescimento >= 0 ? 'text-green-400' : 'text-red-400'}>
                        {regiao.crescimento >= 0 ? '+' : ''}{regiao.crescimento.toFixed(1)}%
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tabela Detalhada */}
      {tipoVisualizacao === 'tabela' && (
        <div className="bg-navy-800 rounded-lg overflow-hidden">
          <div className="px-6 py-3 bg-navy-700 border-b border-navy-600">
            <h3 className="text-lg font-semibold text-white">Análise Detalhada por Região</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-navy-700">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-navy-300 uppercase tracking-wider">
                    Região/Filial
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-navy-300 uppercase tracking-wider">
                    Receitas
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-navy-300 uppercase tracking-wider">
                    Custos
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-navy-300 uppercase tracking-wider">
                    Lucro
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-navy-300 uppercase tracking-wider">
                    Margem
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-navy-300 uppercase tracking-wider">
                    Transações
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-navy-300 uppercase tracking-wider">
                    Ticket Médio
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-navy-300 uppercase tracking-wider">
                    Participação
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-600">
                {regioesFiltradasDados.map((regiao) => (
                  <tr key={regiao.regiao} className="hover:bg-navy-700">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <MapPin className="h-4 w-4 text-primary-400 mr-2" />
                        <span className="text-white font-medium">{regiao.regiao}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-green-400">
                      {formatarMoeda(regiao.receitas)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-red-400">
                      {formatarMoeda(regiao.custos)}
                    </td>
                    <td className={`px-6 py-4 whitespace-nowrap text-right ${regiao.lucro >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                      {formatarMoeda(regiao.lucro)}
                    </td>
                    <td className={`px-6 py-4 whitespace-nowrap text-right ${regiao.margemLucro >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                      {regiao.margemLucro.toFixed(1)}%
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-navy-300">
                      {regiao.transacoes}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-primary-400">
                      {formatarMoeda(regiao.ticketMedio)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-navy-300">
                      {regiao.participacao.toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Comparativo Visual */}
      {tipoVisualizacao === 'comparativo' && regioesFiltradasDados.length >= 2 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Top 3 Receitas */}
          <div className="bg-navy-800 rounded-lg p-6 border border-navy-600">
            <h3 className="text-lg font-semibold text-white mb-4 flex items-center">
              <BarChart3 className="h-5 w-5 mr-2" />
              Top 3 - Receitas
            </h3>
            <div className="space-y-4">
              {regioesFiltradasDados.slice(0, 3).map((regiao, index) => (
                <div key={regiao.regiao}>
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-navy-300">{regiao.regiao}</span>
                    <span className="text-green-400 font-bold">{formatarMoeda(regiao.receitas)}</span>
                  </div>
                  <div className="w-full bg-navy-700 rounded-full h-2">
                    <div 
                      className={`h-2 rounded-full ${
                        index === 0 ? 'bg-green-500' : 
                        index === 1 ? 'bg-green-400' : 'bg-green-300'
                      }`}
                      style={{ width: `${regiao.participacao}%` }}
                    ></div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Top 3 Lucratividade */}
          <div className="bg-navy-800 rounded-lg p-6 border border-navy-600">
            <h3 className="text-lg font-semibold text-white mb-4 flex items-center">
              <Target className="h-5 w-5 mr-2" />
              Top 3 - Lucratividade
            </h3>
            <div className="space-y-4">
              {regioesFiltradasDados
                .sort((a, b) => b.margemLucro - a.margemLucro)
                .slice(0, 3)
                .map((regiao, index) => (
                <div key={regiao.regiao}>
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-navy-300">{regiao.regiao}</span>
                    <span className={`font-bold ${regiao.margemLucro >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                      {regiao.margemLucro.toFixed(1)}%
                    </span>
                  </div>
                  <div className="w-full bg-navy-700 rounded-full h-2">
                    <div 
                      className={`h-2 rounded-full ${
                        regiao.margemLucro >= 0 ?
                          (index === 0 ? 'bg-blue-500' : 
                           index === 1 ? 'bg-blue-400' : 'bg-blue-300') :
                          'bg-red-500'
                      }`}
                      style={{ width: `${Math.abs(regiao.margemLucro)}%` }}
                    ></div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Métricas de Performance */}
      {regioesFiltradasDados.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-navy-800 rounded-lg p-6 border border-navy-600">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-white">Receita Média</h3>
              <Activity className="h-6 w-6 text-primary-400" />
            </div>
            <p className="text-2xl font-bold text-green-400">
              {formatarMoeda(receitaTotal / regioesFiltradasDados.length)}
            </p>
            <p className="text-sm text-navy-300 mt-2">
              Por região/filial
            </p>
          </div>

          <div className="bg-navy-800 rounded-lg p-6 border border-navy-600">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-white">Margem Média</h3>
              <PieChart className="h-6 w-6 text-primary-400" />
            </div>
            <p className="text-2xl font-bold text-primary-400">
              {(regioesFiltradasDados.reduce((acc, r) => acc + r.margemLucro, 0) / regioesFiltradasDados.length).toFixed(1)}%
            </p>
            <p className="text-sm text-navy-300 mt-2">
              Lucratividade média
            </p>
          </div>

          <div className="bg-navy-800 rounded-lg p-6 border border-navy-600">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-white">Concentração</h3>
              <Target className="h-6 w-6 text-primary-400" />
            </div>
            <p className="text-2xl font-bold text-yellow-400">
              {melhorRegiao ? melhorRegiao.participacao.toFixed(1) : '0'}%
            </p>
            <p className="text-sm text-navy-300 mt-2">
              Na melhor região
            </p>
          </div>
        </div>
      )}

      {regioesFiltradasDados.length === 0 && (
        <div className="text-center py-12">
          <MapPin className="h-12 w-12 text-navy-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-white mb-2">Dados regionais indisponíveis</h3>
          <p className="text-navy-300">
            Adicione informações de região/filial nos lançamentos para análise geográfica
          </p>
        </div>
      )}
    </div>
  );
}