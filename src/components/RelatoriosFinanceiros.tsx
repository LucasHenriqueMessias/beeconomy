'use client';

import { useState, useEffect } from 'react';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { useAuth } from '@/contexts/AuthContext';
import { collection, query, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import {
  Lancamento,
  PeriodoConsolidado,
  ConsolidacaoPorCategoria,
  consolidarPorMes,
  consolidarPorTrimestre,
  consolidarPorAno,
  consolidarPorCategoria,
  calcularSaldoPeriodo,
  calcularSaldoAcumulado,
  formatarMoeda,
  formatarPeriodo,
  gerarDadosCSV,
  formatarDataFirebase
} from '@/lib/financeiro';
import { 
  Calendar,
  TrendingUp,
  TrendingDown,
  DollarSign,
  Download,
  Filter,
  BarChart3,
  PieChart,
  FileText,
  Calculator
} from 'lucide-react';

interface Categoria {
  id: string;
  nome: string;
  tipo: 'entrada' | 'saida';
  classificacao: string;
  sigla?: string;
  ativa: boolean;
}

export default function RelatoriosFinanceiros() {
  const { user } = useAuth();
  const { activeWorkspace } = useWorkspace();
  const [lancamentos, setLancamentos] = useState<Lancamento[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Filtros
  const [anoSelecionado, setAnoSelecionado] = useState(new Date().getFullYear());
  const [regimeSelecionado, setRegimeSelecionado] = useState<'competencia' | 'caixa'>('competencia');
  const [periodoSelecionado, setPeriodoSelecionado] = useState<'mensal' | 'trimestral' | 'anual'>('mensal');
  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim] = useState('');
  
  // Dados calculados
  const [consolidacaoMensal, setConsolidacaoMensal] = useState<PeriodoConsolidado[]>([]);
  const [consolidacaoTrimestral, setConsolidacaoTrimestral] = useState<PeriodoConsolidado[]>([]);
  const [consolidacaoAnual, setConsolidacaoAnual] = useState<PeriodoConsolidado | null>(null);
  const [consolidacaoCategorias, setConsolidacaoCategorias] = useState<ConsolidacaoPorCategoria[]>([]);

  useEffect(() => {
    if (!user) return;

    // Buscar lançamentos
    const lancamentosRef = collection(db, 'workspaces', activeWorkspace?.id || 'null', 'lancamentos');
    const lancamentosQuery = query(lancamentosRef);
    
    const unsubscribeLancamentos = onSnapshot(lancamentosQuery, (snapshot) => {
      const lancamentosData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Lancamento[];
      setLancamentos(lancamentosData);
    });

    // Buscar categorias
    const categoriasRef = collection(db, 'workspaces', activeWorkspace?.id || 'null', 'categorias');
    const categoriasQuery = query(categoriasRef);
    
    const unsubscribeCategorias = onSnapshot(categoriasQuery, (snapshot) => {
      const categoriasData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Categoria[];
      setCategorias(categoriasData);
      setLoading(false);
    });

    return () => {
      unsubscribeLancamentos();
      unsubscribeCategorias();
    };
  }, [user, activeWorkspace]);

  useEffect(() => {
    if (lancamentos.length > 0) {
      // Calcular consolidações
      const mensal = consolidarPorMes(lancamentos, anoSelecionado);
      const trimestral = consolidarPorTrimestre(lancamentos, anoSelecionado);
      const anual = consolidarPorAno(lancamentos, anoSelecionado);
      
      setConsolidacaoMensal(mensal);
      setConsolidacaoTrimestral(trimestral);
      setConsolidacaoAnual(anual);

      // Consolidação por categorias para o período selecionado
      if (dataInicio && dataFim) {
        const categoriasPeriodo = consolidarPorCategoria(
          lancamentos, 
          dataInicio, 
          dataFim, 
          categorias
        );
        setConsolidacaoCategorias(categoriasPeriodo);
      }
    }
  }, [lancamentos, anoSelecionado, dataInicio, dataFim, categorias]);

  // Definir período padrão
  useEffect(() => {
    const hoje = new Date();
    const primeiroDiaMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
    const ultimoDiaMes = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0);
    
    setDataInicio(primeiroDiaMes.toISOString().split('T')[0]);
    setDataFim(ultimoDiaMes.toISOString().split('T')[0]);
  }, []);

  const exportarCSV = (dados: PeriodoConsolidado[], nomeArquivo: string) => {
    const csv = gerarDadosCSV(dados);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `${nomeArquivo}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const saldoPeriodo = dataInicio && dataFim 
    ? calcularSaldoPeriodo(lancamentos, dataInicio, dataFim, regimeSelecionado)
    : { entradas: 0, saidas: 0, saldo: 0 };

  const saldoAcumulado = dataFim 
    ? calcularSaldoAcumulado(lancamentos, dataFim, regimeSelecionado)
    : 0;

  if (loading) {
    return (
      <div className="bg-navy-800 rounded-lg p-6">
        <div className="flex items-center justify-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500"></div>
          <span className="ml-2 text-navy-300">Carregando relatórios...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Filtros */}
      <div className="bg-navy-800 rounded-lg p-6">
        <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
          <BarChart3 className="h-5 w-5" />
          Relatórios Financeiros
        </h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium text-navy-200 mb-2">Ano</label>
            <select
              value={anoSelecionado}
              onChange={(e) => setAnoSelecionado(parseInt(e.target.value))}
              className="w-full px-3 py-2 bg-navy-700 border border-navy-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
              style={{ backgroundColor: '#1e293b', color: '#ffffff', borderColor: '#475569' }}
            >
              {Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i).map(ano => (
                <option key={ano} value={ano} style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>{ano}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-navy-200 mb-2">Regime</label>
            <select
              value={regimeSelecionado}
              onChange={(e) => setRegimeSelecionado(e.target.value as 'competencia' | 'caixa')}
              className="w-full px-3 py-2 bg-navy-700 border border-navy-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
              style={{ backgroundColor: '#1e293b', color: '#ffffff', borderColor: '#475569' }}
            >
              <option value="competencia" style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>Competência</option>
              <option value="caixa" style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>Caixa</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-navy-200 mb-2">Data Início</label>
            <input
              type="date"
              value={dataInicio}
              onChange={(e) => setDataInicio(e.target.value)}
              className="w-full px-3 py-2 bg-navy-700 border border-navy-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-navy-200 mb-2">Data Fim</label>
            <input
              type="date"
              value={dataFim}
              onChange={(e) => setDataFim(e.target.value)}
              className="w-full px-3 py-2 bg-navy-700 border border-navy-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>
        </div>
      </div>

      {/* Cards de Resumo */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-navy-800 rounded-lg p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-navy-300 text-sm">Entradas ({regimeSelecionado})</p>
              <p className="text-green-400 text-2xl font-bold">{formatarMoeda(saldoPeriodo.entradas)}</p>
            </div>
            <TrendingUp className="h-8 w-8 text-green-400" />
          </div>
        </div>

        <div className="bg-navy-800 rounded-lg p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-navy-300 text-sm">Saídas ({regimeSelecionado})</p>
              <p className="text-red-400 text-2xl font-bold">{formatarMoeda(saldoPeriodo.saidas)}</p>
            </div>
            <TrendingDown className="h-8 w-8 text-red-400" />
          </div>
        </div>

        <div className="bg-navy-800 rounded-lg p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-navy-300 text-sm">Saldo Período</p>
              <p className={`text-2xl font-bold ${saldoPeriodo.saldo >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                {formatarMoeda(saldoPeriodo.saldo)}
              </p>
            </div>
            <Calculator className="h-8 w-8 text-primary-400" />
          </div>
        </div>

        <div className="bg-navy-800 rounded-lg p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-navy-300 text-sm">Saldo Acumulado</p>
              <p className={`text-2xl font-bold ${saldoAcumulado >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                {formatarMoeda(saldoAcumulado)}
              </p>
            </div>
            <DollarSign className="h-8 w-8 text-primary-400" />
          </div>
        </div>
      </div>

      {/* Seletor de Período */}
      <div className="bg-navy-800 rounded-lg p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-white">Consolidação por Período</h3>
          <div className="flex gap-2">
            <select
              value={periodoSelecionado}
              onChange={(e) => setPeriodoSelecionado(e.target.value as 'mensal' | 'trimestral' | 'anual')}
              className="px-3 py-2 bg-navy-700 border border-navy-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
              style={{ backgroundColor: '#1e293b', color: '#ffffff', borderColor: '#475569' }}
            >
              <option value="mensal" style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>Mensal</option>
              <option value="trimestral" style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>Trimestral</option>
              <option value="anual" style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>Anual</option>
            </select>
            
            <button
              onClick={() => {
                const dados = periodoSelecionado === 'mensal' ? consolidacaoMensal :
                             periodoSelecionado === 'trimestral' ? consolidacaoTrimestral :
                             consolidacaoAnual ? [consolidacaoAnual] : [];
                exportarCSV(dados, `relatorio-${periodoSelecionado}-${anoSelecionado}`);
              }}
              className="px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 transition-colors flex items-center gap-2"
            >
              <Download className="h-4 w-4" />
              Exportar CSV
            </button>
          </div>
        </div>

        {/* Tabela de Consolidação */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-navy-700">
                <th className="text-left py-3 text-navy-300">Período</th>
                <th className="text-right py-3 text-navy-300">Competência - Entradas</th>
                <th className="text-right py-3 text-navy-300">Competência - Saídas</th>
                <th className="text-right py-3 text-navy-300">Competência - Saldo</th>
                <th className="text-right py-3 text-navy-300">Caixa - Entradas</th>
                <th className="text-right py-3 text-navy-300">Caixa - Saídas</th>
                <th className="text-right py-3 text-navy-300">Caixa - Saldo</th>
              </tr>
            </thead>
            <tbody>
              {(periodoSelecionado === 'mensal' ? consolidacaoMensal :
                periodoSelecionado === 'trimestral' ? consolidacaoTrimestral :
                consolidacaoAnual ? [consolidacaoAnual] : []
              ).map((item, index) => (
                <tr key={index} className="border-b border-navy-800 hover:bg-navy-700/50">
                  <td className="py-3 text-white font-medium">
                    {formatarPeriodo(item.periodo, item.tipo)}
                  </td>
                  <td className="py-3 text-right text-green-400">
                    {formatarMoeda(item.competencia.entradas)}
                  </td>
                  <td className="py-3 text-right text-red-400">
                    {formatarMoeda(item.competencia.saidas)}
                  </td>
                  <td className={`py-3 text-right font-semibold ${
                    item.competencia.saldo >= 0 ? 'text-green-400' : 'text-red-400'
                  }`}>
                    {formatarMoeda(item.competencia.saldo)}
                  </td>
                  <td className="py-3 text-right text-green-400">
                    {formatarMoeda(item.caixa.entradas)}
                  </td>
                  <td className="py-3 text-right text-red-400">
                    {formatarMoeda(item.caixa.saidas)}
                  </td>
                  <td className={`py-3 text-right font-semibold ${
                    item.caixa.saldo >= 0 ? 'text-green-400' : 'text-red-400'
                  }`}>
                    {formatarMoeda(item.caixa.saldo)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Consolidação por Categorias */}
      <div className="bg-navy-800 rounded-lg p-6">
        <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
          <PieChart className="h-5 w-5" />
          Consolidação por Categorias
        </h3>
        
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-navy-700">
                <th className="text-left py-3 text-navy-300">Categoria</th>
                <th className="text-right py-3 text-navy-300">Competência</th>
                <th className="text-right py-3 text-navy-300">Caixa</th>
                <th className="text-right py-3 text-navy-300">Diferença</th>
              </tr>
            </thead>
            <tbody>
              {consolidacaoCategorias
                .filter(item => item.competencia.entradas > 0 || item.competencia.saidas > 0 || 
                              item.caixa.entradas > 0 || item.caixa.saidas > 0)
                .map((item, index) => (
                <tr key={index} className="border-b border-navy-800 hover:bg-navy-700/50">
                  <td className="py-3 text-white font-medium">{item.categoria}</td>
                  <td className={`py-3 text-right ${
                    item.competencia.saldo >= 0 ? 'text-green-400' : 'text-red-400'
                  }`}>
                    {formatarMoeda(item.competencia.saldo)}
                  </td>
                  <td className={`py-3 text-right ${
                    item.caixa.saldo >= 0 ? 'text-green-400' : 'text-red-400'
                  }`}>
                    {formatarMoeda(item.caixa.saldo)}
                  </td>
                  <td className={`py-3 text-right font-semibold ${
                    (item.competencia.saldo - item.caixa.saldo) >= 0 ? 'text-green-400' : 'text-red-400'
                  }`}>
                    {formatarMoeda(item.competencia.saldo - item.caixa.saldo)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}