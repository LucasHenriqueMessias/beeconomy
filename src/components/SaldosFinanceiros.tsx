'use client';

import { useState, useEffect } from 'react';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { useAuth } from '@/contexts/AuthContext';
import { collection, query, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import {
  Lancamento,
  calcularSaldoPeriodo,
  calcularSaldoAcumulado,
  formatarMoeda,
  formatarDataFirebase
} from '@/lib/financeiro';
import { 
  TrendingUp,
  TrendingDown,
  DollarSign,
  Calendar,
  Calculator,
  PiggyBank
} from 'lucide-react';

export default function SaldosFinanceiros() {
  const { user } = useAuth();
  const { activeWorkspace } = useWorkspace();
  const [lancamentos, setLancamentos] = useState<Lancamento[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;

    const lancamentosRef = collection(db, 'workspaces', activeWorkspace?.id || 'null', 'lancamentos');
    const q = query(lancamentosRef);
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const lancamentosData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Lancamento[];
      setLancamentos(lancamentosData);
      setLoading(false);
    }, (error) => {
      console.error('Erro ao buscar lançamentos:', error);
      setLoading(false);
    });

    return unsubscribe;
  }, [user, activeWorkspace]);

  // Calcular períodos
  const hoje = new Date();
  const primeiroDiaMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
  const ultimoDiaMes = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0);
  const primeiroDiaAno = new Date(hoje.getFullYear(), 0, 1);
  const ultimoDiaAno = new Date(hoje.getFullYear(), 11, 31);
  
  const dataInicioMes = primeiroDiaMes.toISOString().split('T')[0];
  const dataFimMes = ultimoDiaMes.toISOString().split('T')[0];
  const dataInicioAno = primeiroDiaAno.toISOString().split('T')[0];
  const dataFimAno = ultimoDiaAno.toISOString().split('T')[0];
  const dataHoje = hoje.toISOString().split('T')[0];

  // Saldos Mensais
  const saldoMensalCompetencia = calcularSaldoPeriodo(
    lancamentos, dataInicioMes, dataFimMes, 'competencia'
  );
  const saldoMensalCaixa = calcularSaldoPeriodo(
    lancamentos, dataInicioMes, dataFimMes, 'caixa'
  );

  // Saldos Anuais
  const saldoAnualCompetencia = calcularSaldoPeriodo(
    lancamentos, dataInicioAno, dataFimAno, 'competencia'
  );
  const saldoAnualCaixa = calcularSaldoPeriodo(
    lancamentos, dataInicioAno, dataFimAno, 'caixa'
  );

  // Saldos Acumulados
  const saldoAcumuladoCompetencia = calcularSaldoAcumulado(
    lancamentos, dataHoje, 'competencia'
  );
  const saldoAcumuladoCaixa = calcularSaldoAcumulado(
    lancamentos, dataHoje, 'caixa'
  );

  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="bg-navy-800 rounded-lg p-6 animate-pulse">
            <div className="h-4 bg-navy-700 rounded mb-2"></div>
            <div className="h-8 bg-navy-700 rounded"></div>
          </div>
        ))}
      </div>
    );
  }

  const CardSaldo = ({ 
    titulo, 
    valor, 
    icone: Icone, 
    descricao, 
    regime,
    periodo 
  }: {
    titulo: string;
    valor: number;
    icone: any;
    descricao: string;
    regime: 'competencia' | 'caixa';
    periodo: 'mensal' | 'anual' | 'acumulado';
  }) => {
    const isPositivo = valor >= 0;
    const corValor = isPositivo ? 'text-green-400' : 'text-red-400';
    const corIcone = regime === 'competencia' ? 'text-blue-400' : 'text-purple-400';
    
    return (
      <div className="bg-navy-800 rounded-lg p-6 border-l-4 border-opacity-50" 
           style={{ 
             borderLeftColor: regime === 'competencia' ? '#60a5fa' : '#a855f7' 
           }}>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Icone className={`h-5 w-5 ${corIcone}`} />
            <span className="text-xs font-medium text-navy-300 uppercase tracking-wide">
              {regime === 'competencia' ? 'Competência' : 'Caixa'}
            </span>
          </div>
          <span className="text-xs text-navy-400 bg-navy-700 px-2 py-1 rounded-full">
            {periodo === 'mensal' ? 'Mês atual' : 
             periodo === 'anual' ? 'Ano atual' : 'Acumulado'}
          </span>
        </div>
        
        <div className="mb-2">
          <h3 className="text-sm font-medium text-navy-200 mb-1">{titulo}</h3>
          <p className={`text-2xl font-bold ${corValor}`}>
            {formatarMoeda(valor)}
          </p>
        </div>
        
        <p className="text-xs text-navy-400">{descricao}</p>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Resumo Principal */}
      <div className="bg-gradient-to-r from-navy-800 to-navy-700 rounded-lg p-6">
        <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
          <PiggyBank className="h-6 w-6 text-primary-400" />
          Resumo Financeiro
        </h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="text-center">
            <p className="text-navy-300 text-sm mb-1">Saldo Acumulado - Competência</p>
            <p className={`text-3xl font-bold ${
              saldoAcumuladoCompetencia >= 0 ? 'text-green-400' : 'text-red-400'
            }`}>
              {formatarMoeda(saldoAcumuladoCompetencia)}
            </p>
          </div>
          
          <div className="text-center">
            <p className="text-navy-300 text-sm mb-1">Saldo Disponível - Caixa</p>
            <p className={`text-3xl font-bold ${
              saldoAcumuladoCaixa >= 0 ? 'text-green-400' : 'text-red-400'
            }`}>
              {formatarMoeda(saldoAcumuladoCaixa)}
            </p>
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-navy-600">
          <div className="flex justify-between items-center text-sm">
            <span className="text-navy-300">Diferença (Competência vs Caixa):</span>
            <span className={`font-semibold ${
              (saldoAcumuladoCompetencia - saldoAcumuladoCaixa) >= 0 
                ? 'text-blue-400' 
                : 'text-orange-400'
            }`}>
              {formatarMoeda(saldoAcumuladoCompetencia - saldoAcumuladoCaixa)}
            </span>
          </div>
        </div>
      </div>

      {/* Cards Detalhados */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* Saldos Mensais */}
        <CardSaldo
          titulo="Saldo Mensal"
          valor={saldoMensalCompetencia.saldo}
          icone={Calendar}
          descricao={`Entradas: ${formatarMoeda(saldoMensalCompetencia.entradas)} | Saídas: ${formatarMoeda(saldoMensalCompetencia.saidas)}`}
          regime="competencia"
          periodo="mensal"
        />
        
        <CardSaldo
          titulo="Saldo Mensal"
          valor={saldoMensalCaixa.saldo}
          icone={Calendar}
          descricao={`Entradas: ${formatarMoeda(saldoMensalCaixa.entradas)} | Saídas: ${formatarMoeda(saldoMensalCaixa.saidas)}`}
          regime="caixa"
          periodo="mensal"
        />

        {/* Saldos Anuais */}
        <CardSaldo
          titulo="Saldo Anual"
          valor={saldoAnualCompetencia.saldo}
          icone={TrendingUp}
          descricao={`Entradas: ${formatarMoeda(saldoAnualCompetencia.entradas)} | Saídas: ${formatarMoeda(saldoAnualCompetencia.saidas)}`}
          regime="competencia"
          periodo="anual"
        />
        
        <CardSaldo
          titulo="Saldo Anual"
          valor={saldoAnualCaixa.saldo}
          icone={TrendingUp}
          descricao={`Entradas: ${formatarMoeda(saldoAnualCaixa.entradas)} | Saídas: ${formatarMoeda(saldoAnualCaixa.saidas)}`}
          regime="caixa"
          periodo="anual"
        />

        {/* Saldos Acumulados */}
        <CardSaldo
          titulo="Saldo Total"
          valor={saldoAcumuladoCompetencia}
          icone={Calculator}
          descricao="Todas as receitas e despesas registradas"
          regime="competencia"
          periodo="acumulado"
        />
        
        <CardSaldo
          titulo="Saldo Disponível"
          valor={saldoAcumuladoCaixa}
          icone={DollarSign}
          descricao="Apenas valores efetivamente pagos/recebidos"
          regime="caixa"
          periodo="acumulado"
        />
      </div>

      {/* Indicadores */}
      <div className="bg-navy-800 rounded-lg p-6">
        <h3 className="text-lg font-semibold text-white mb-4">Indicadores</h3>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="text-center p-4 bg-navy-700 rounded-lg">
            <p className="text-navy-300 text-sm mb-1">Taxa de Realização Mensal</p>
            <p className="text-xl font-bold text-primary-400">
              {saldoMensalCompetencia.saldo !== 0 
                ? `${((saldoMensalCaixa.saldo / saldoMensalCompetencia.saldo) * 100).toFixed(1)}%`
                : '0%'}
            </p>
          </div>
          
          <div className="text-center p-4 bg-navy-700 rounded-lg">
            <p className="text-navy-300 text-sm mb-1">Taxa de Realização Anual</p>
            <p className="text-xl font-bold text-primary-400">
              {saldoAnualCompetencia.saldo !== 0 
                ? `${((saldoAnualCaixa.saldo / saldoAnualCompetencia.saldo) * 100).toFixed(1)}%`
                : '0%'}
            </p>
          </div>
          
          <div className="text-center p-4 bg-navy-700 rounded-lg">
            <p className="text-navy-300 text-sm mb-1">A Receber/Pagar</p>
            <p className={`text-xl font-bold ${
              (saldoAcumuladoCompetencia - saldoAcumuladoCaixa) >= 0 
                ? 'text-green-400' 
                : 'text-red-400'
            }`}>
              {formatarMoeda(Math.abs(saldoAcumuladoCompetencia - saldoAcumuladoCaixa))}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}