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
  Calendar, 
  Target,
  AlertTriangle,
  CheckCircle,
  XCircle,
  BarChart3
} from 'lucide-react';

interface ProjecaoMensal {
  mes: string;
  mesNumero: number;
  ano: number;
  saldoInicial: number;
  entradasPrevistas: {
    pessimista: number;
    realista: number;
    otimista: number;
  };
  saidasPrevistas: {
    pessimista: number;
    realista: number;
    otimista: number;
  };
  saldoFinal: {
    pessimista: number;
    realista: number;
    otimista: number;
  };
  probabilidadeRealizacao: number;
  risco: 'baixo' | 'medio' | 'alto';
}

export default function FluxoCaixaProjetado() {
  const { user } = useAuth();
  const { activeWorkspace } = useWorkspace();
  const [projecoes, setProjecoes] = useState<ProjecaoMensal[]>([]);
  const [lancamentos, setLancamentos] = useState<Lancamento[]>([]);
  const [loading, setLoading] = useState(true);
  const [cenarioSelecionado, setCenarioSelecionado] = useState<'pessimista' | 'realista' | 'otimista'>('realista');
  const [periodosProjecao, setPeriodosProjecao] = useState(12);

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
      calcularProjecoes();
    }
  }, [lancamentos, periodosProjecao]);

  const calcularMediaHistorica = (meses: number = 6) => {
    const agora = new Date();
    const dataLimite = new Date(agora.getFullYear(), agora.getMonth() - meses, 1);

    const lancamentosHistoricos = lancamentos.filter(l => {
      const dataString = formatarDataFirebase(l.dataCompetencia);
      const dataLancamento = new Date(dataString);
      return dataLancamento >= dataLimite;
    });

    const entradaMedia = lancamentosHistoricos
      .filter(l => l.tipo === 'entrada')
      .reduce((sum, l) => sum + l.valor, 0) / meses;

    const saidaMedia = lancamentosHistoricos
      .filter(l => l.tipo === 'saida')
      .reduce((sum, l) => sum + l.valor, 0) / meses;

    return { entradaMedia, saidaMedia };
  };

  const calcularSaldoAtual = () => {
    const agora = new Date();
    const inicioMes = new Date(agora.getFullYear(), agora.getMonth(), 1);

    const lancamentosAteMes = lancamentos.filter(l => {
      const dataString = formatarDataFirebase(l.dataCompetencia);
      const dataLancamento = new Date(dataString);
      return dataLancamento < inicioMes;
    });

    const entradas = lancamentosAteMes
      .filter(l => l.tipo === 'entrada')
      .reduce((sum, l) => sum + l.valor, 0);

    const saidas = lancamentosAteMes
      .filter(l => l.tipo === 'saida')
      .reduce((sum, l) => sum + l.valor, 0);

    return entradas - saidas;
  };

  const calcularProjecoes = () => {
    const { entradaMedia, saidaMedia } = calcularMediaHistorica();
    const saldoAtual = calcularSaldoAtual();
    
    const agora = new Date();
    const projecoesData: ProjecaoMensal[] = [];
    let saldoAcumulado = saldoAtual;

    const meses = [
      'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
      'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
    ];

    for (let i = 0; i < periodosProjecao; i++) {
      const dataProjecao = new Date(agora.getFullYear(), agora.getMonth() + i + 1, 1);
      const mesIndex = dataProjecao.getMonth();
      const ano = dataProjecao.getFullYear();

      // Variações sazonais (simuladas)
      const fatorSazonal = 1 + (Math.sin((mesIndex * Math.PI) / 6) * 0.1);
      
      // Cenários baseados na média histórica
      const entradasPrevistas = {
        pessimista: entradaMedia * 0.7 * fatorSazonal,
        realista: entradaMedia * fatorSazonal,
        otimista: entradaMedia * 1.3 * fatorSazonal
      };

      const saidasPrevistas = {
        pessimista: saidaMedia * 1.2 * fatorSazonal,
        realista: saidaMedia * fatorSazonal,
        otimista: saidaMedia * 0.8 * fatorSazonal
      };

      const saldoFinal = {
        pessimista: saldoAcumulado + entradasPrevistas.pessimista - saidasPrevistas.pessimista,
        realista: saldoAcumulado + entradasPrevistas.realista - saidasPrevistas.realista,
        otimista: saldoAcumulado + entradasPrevistas.otimista - saidasPrevistas.otimista
      };

      // Calcular probabilidade e risco
      const volatilidade = Math.abs(saldoFinal.otimista - saldoFinal.pessimista) / saldoFinal.realista;
      const probabilidadeRealizacao = Math.max(30, Math.min(95, 80 - (volatilidade * 20)));
      
      let risco: 'baixo' | 'medio' | 'alto' = 'baixo';
      if (saldoFinal.realista < 0) risco = 'alto';
      else if (volatilidade > 0.5) risco = 'medio';

      projecoesData.push({
        mes: meses[mesIndex],
        mesNumero: mesIndex + 1,
        ano,
        saldoInicial: saldoAcumulado,
        entradasPrevistas,
        saidasPrevistas,
        saldoFinal,
        probabilidadeRealizacao,
        risco
      });

      saldoAcumulado = saldoFinal.realista;
    }

    setProjecoes(projecoesData);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-400"></div>
      </div>
    );
  }

  const getSaldoFinalPorCenario = (projecao: ProjecaoMensal) => {
    return projecao.saldoFinal[cenarioSelecionado];
  };

  const getRiscoIcon = (risco: string) => {
    switch (risco) {
      case 'baixo': return <CheckCircle className="h-4 w-4 text-green-400" />;
      case 'medio': return <AlertTriangle className="h-4 w-4 text-yellow-400" />;
      case 'alto': return <XCircle className="h-4 w-4 text-red-400" />;
      default: return <CheckCircle className="h-4 w-4 text-green-400" />;
    }
  };

  const getRiscoColor = (risco: string) => {
    switch (risco) {
      case 'baixo': return 'text-green-400';
      case 'medio': return 'text-yellow-400';
      case 'alto': return 'text-red-400';
      default: return 'text-green-400';
    }
  };

  const saldoFinalProjecao = projecoes.length > 0 ? getSaldoFinalPorCenario(projecoes[projecoes.length - 1]) : 0;
  const saldoInicialProjecao = projecoes.length > 0 ? projecoes[0].saldoInicial : 0;
  const variacaoTotal = saldoFinalProjecao - saldoInicialProjecao;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-white">Fluxo de Caixa Projetado</h2>
          <p className="text-navy-300">Projeções futuras com cenários pessimista, realista e otimista</p>
        </div>
        <div className="flex gap-3">
          <select
            value={cenarioSelecionado}
            onChange={(e) => setCenarioSelecionado(e.target.value as any)}
            className="px-3 py-2 bg-navy-700 border border-navy-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option value="pessimista">Cenário Pessimista</option>
            <option value="realista">Cenário Realista</option>
            <option value="otimista">Cenário Otimista</option>
          </select>
          <select
            value={periodosProjecao}
            onChange={(e) => setPeriodosProjecao(Number(e.target.value))}
            className="px-3 py-2 bg-navy-700 border border-navy-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option value={6}>6 meses</option>
            <option value={12}>12 meses</option>
            <option value={18}>18 meses</option>
            <option value={24}>24 meses</option>
          </select>
        </div>
      </div>

      {/* Cards de Resumo */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-navy-800 rounded-lg p-4 border border-navy-600">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-navy-300 text-sm">Saldo Atual</p>
              <p className={`text-xl font-bold ${saldoInicialProjecao >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                {formatarMoeda(saldoInicialProjecao)}
              </p>
            </div>
            <BarChart3 className="h-8 w-8 text-primary-400" />
          </div>
        </div>

        <div className="bg-navy-800 rounded-lg p-4 border border-navy-600">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-navy-300 text-sm">Projeção Final</p>
              <p className={`text-xl font-bold ${saldoFinalProjecao >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                {formatarMoeda(saldoFinalProjecao)}
              </p>
            </div>
            <Target className="h-8 w-8 text-primary-400" />
          </div>
        </div>

        <div className="bg-navy-800 rounded-lg p-4 border border-navy-600">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-navy-300 text-sm">Variação</p>
              <p className={`text-xl font-bold ${variacaoTotal >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                {formatarMoeda(variacaoTotal)}
              </p>
            </div>
            {variacaoTotal >= 0 ? 
              <TrendingUp className="h-8 w-8 text-green-400" /> :
              <TrendingDown className="h-8 w-8 text-red-400" />
            }
          </div>
        </div>

        <div className="bg-navy-800 rounded-lg p-4 border border-navy-600">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-navy-300 text-sm">Período</p>
              <p className="text-primary-400 text-xl font-bold">{periodosProjecao} meses</p>
            </div>
            <Calendar className="h-8 w-8 text-primary-400" />
          </div>
        </div>
      </div>

      {/* Tabela de Projeções */}
      <div className="bg-navy-800 rounded-lg overflow-hidden">
        <div className="px-6 py-3 bg-navy-700 border-b border-navy-600">
          <h3 className="text-lg font-semibold text-white">
            Projeções Mensais - Cenário {cenarioSelecionado.charAt(0).toUpperCase() + cenarioSelecionado.slice(1)}
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-navy-700">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-navy-300 uppercase tracking-wider">
                  Período
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-navy-300 uppercase tracking-wider">
                  Saldo Inicial
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-navy-300 uppercase tracking-wider">
                  Entradas Previstas
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-navy-300 uppercase tracking-wider">
                  Saídas Previstas
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-navy-300 uppercase tracking-wider">
                  Saldo Final
                </th>
                <th className="px-6 py-3 text-center text-xs font-medium text-navy-300 uppercase tracking-wider">
                  Probabilidade
                </th>
                <th className="px-6 py-3 text-center text-xs font-medium text-navy-300 uppercase tracking-wider">
                  Risco
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-navy-600">
              {projecoes.map((projecao, index) => (
                <tr key={index} className="hover:bg-navy-700">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm font-medium text-white">
                      {projecao.mes} {projecao.ano}
                    </div>
                  </td>
                  <td className={`px-6 py-4 whitespace-nowrap text-right text-sm ${
                    projecao.saldoInicial >= 0 ? 'text-green-400' : 'text-red-400'
                  }`}>
                    {formatarMoeda(projecao.saldoInicial)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm text-green-400">
                    {formatarMoeda(projecao.entradasPrevistas[cenarioSelecionado])}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm text-red-400">
                    {formatarMoeda(projecao.saidasPrevistas[cenarioSelecionado])}
                  </td>
                  <td className={`px-6 py-4 whitespace-nowrap text-right text-sm font-medium ${
                    getSaldoFinalPorCenario(projecao) >= 0 ? 'text-green-400' : 'text-red-400'
                  }`}>
                    {formatarMoeda(getSaldoFinalPorCenario(projecao))}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-center text-sm text-navy-300">
                    {projecao.probabilidadeRealizacao.toFixed(0)}%
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-center">
                    <div className="flex items-center justify-center gap-1">
                      {getRiscoIcon(projecao.risco)}
                      <span className={`text-sm ${getRiscoColor(projecao.risco)}`}>
                        {projecao.risco.charAt(0).toUpperCase() + projecao.risco.slice(1)}
                      </span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Comparação de Cenários */}
      <div className="bg-navy-800 rounded-lg p-6">
        <h3 className="text-lg font-semibold text-white mb-4">Comparação de Cenários (Últimos 3 Meses)</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {['pessimista', 'realista', 'otimista'].map((cenario) => {
            const ultimasProjecoes = projecoes.slice(-3);
            const saldoFinalCenario = ultimasProjecoes.length > 0 ? 
              ultimasProjecoes[ultimasProjecoes.length - 1].saldoFinal[cenario as keyof typeof ultimasProjecoes[0]['saldoFinal']] : 0;
            
            return (
              <div key={cenario} className="bg-navy-700 rounded-lg p-4">
                <h4 className="text-sm font-medium text-navy-300 mb-2">
                  Cenário {cenario.charAt(0).toUpperCase() + cenario.slice(1)}
                </h4>
                <p className={`text-lg font-bold ${saldoFinalCenario >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                  {formatarMoeda(saldoFinalCenario)}
                </p>
                <p className="text-sm text-navy-400 mt-1">
                  Variação: {formatarMoeda(saldoFinalCenario - saldoInicialProjecao)}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {projecoes.length === 0 && (
        <div className="text-center py-12">
          <Target className="h-12 w-12 text-navy-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-white mb-2">Dados insuficientes para projeção</h3>
          <p className="text-navy-300">
            Adicione mais lançamentos históricos para gerar projeções precisas
          </p>
        </div>
      )}
    </div>
  );
}