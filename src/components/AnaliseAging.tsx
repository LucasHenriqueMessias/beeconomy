'use client';

import { useState, useEffect } from 'react';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { useAuth } from '@/contexts/AuthContext';
import { collection, query, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { formatarMoeda, formatarDataFirebase, Lancamento } from '@/lib/financeiro';
import { 
  Clock, 
  AlertTriangle, 
  DollarSign, 
  TrendingDown,
  Calendar,
  Users,
  Target,
  Activity
} from 'lucide-react';

interface AgingData {
  tipo: 'receber' | 'pagar';
  faixas: {
    vencer: { total: number; quantidade: number; itens: Lancamento[] };
    ate30: { total: number; quantidade: number; itens: Lancamento[] };
    de31a60: { total: number; quantidade: number; itens: Lancamento[] };
    de61a90: { total: number; quantidade: number; itens: Lancamento[] };
    acima90: { total: number; quantidade: number; itens: Lancamento[] };
  };
  totalGeral: number;
  risco: {
    baixo: number;
    medio: number;
    alto: number;
    critico: number;
  };
}

export default function AnaliseAging() {
  const { user } = useAuth();
  const { activeWorkspace } = useWorkspace();
  const [agingReceber, setAgingReceber] = useState<AgingData | null>(null);
  const [agingPagar, setAgingPagar] = useState<AgingData | null>(null);
  const [lancamentos, setLancamentos] = useState<Lancamento[]>([]);
  const [loading, setLoading] = useState(true);
  const [tipoVisualizacao, setTipoVisualizacao] = useState<'receber' | 'pagar' | 'ambos'>('ambos');
  const [expandidoReceber, setExpandidoReceber] = useState<string | null>(null);
  const [expandidoPagar, setExpandidoPagar] = useState<string | null>(null);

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
      calcularAging();
    }
  }, [lancamentos]);

  const calcularDiasVencimento = (dataVencimento: any): number => {
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    
    const vencimento = new Date(formatarDataFirebase(dataVencimento));
    vencimento.setHours(0, 0, 0, 0);
    
    return Math.floor((hoje.getTime() - vencimento.getTime()) / (1000 * 60 * 60 * 24));
  };

  const classificarRisco = (dias: number): 'baixo' | 'medio' | 'alto' | 'critico' => {
    if (dias <= 0) return 'baixo';
    if (dias <= 30) return 'medio';
    if (dias <= 90) return 'alto';
    return 'critico';
  };

  const calcularAging = () => {
    const hoje = new Date();
    
    // Filtrar apenas lançamentos com data de vencimento e não quitados
    const contasReceber = lancamentos.filter(l => 
      l.tipo === 'entrada' && 
      l.dataVencimento && 
      l.status !== 'quitado'
    );
    
    const contasPagar = lancamentos.filter(l => 
      l.tipo === 'saida' && 
      l.dataVencimento && 
      l.status !== 'quitado'
    );

    // Calcular aging para contas a receber
    const agingReceberData: AgingData = {
      tipo: 'receber',
      faixas: {
        vencer: { total: 0, quantidade: 0, itens: [] },
        ate30: { total: 0, quantidade: 0, itens: [] },
        de31a60: { total: 0, quantidade: 0, itens: [] },
        de61a90: { total: 0, quantidade: 0, itens: [] },
        acima90: { total: 0, quantidade: 0, itens: [] }
      },
      totalGeral: 0,
      risco: { baixo: 0, medio: 0, alto: 0, critico: 0 }
    };

    contasReceber.forEach(conta => {
      const diasVencimento = calcularDiasVencimento(conta.dataVencimento);
      const risco = classificarRisco(diasVencimento);
      
      agingReceberData.risco[risco] += conta.valor;
      agingReceberData.totalGeral += conta.valor;

      if (diasVencimento <= 0) {
        agingReceberData.faixas.vencer.total += conta.valor;
        agingReceberData.faixas.vencer.quantidade++;
        agingReceberData.faixas.vencer.itens.push(conta);
      } else if (diasVencimento <= 30) {
        agingReceberData.faixas.ate30.total += conta.valor;
        agingReceberData.faixas.ate30.quantidade++;
        agingReceberData.faixas.ate30.itens.push(conta);
      } else if (diasVencimento <= 60) {
        agingReceberData.faixas.de31a60.total += conta.valor;
        agingReceberData.faixas.de31a60.quantidade++;
        agingReceberData.faixas.de31a60.itens.push(conta);
      } else if (diasVencimento <= 90) {
        agingReceberData.faixas.de61a90.total += conta.valor;
        agingReceberData.faixas.de61a90.quantidade++;
        agingReceberData.faixas.de61a90.itens.push(conta);
      } else {
        agingReceberData.faixas.acima90.total += conta.valor;
        agingReceberData.faixas.acima90.quantidade++;
        agingReceberData.faixas.acima90.itens.push(conta);
      }
    });

    // Calcular aging para contas a pagar
    const agingPagarData: AgingData = {
      tipo: 'pagar',
      faixas: {
        vencer: { total: 0, quantidade: 0, itens: [] },
        ate30: { total: 0, quantidade: 0, itens: [] },
        de31a60: { total: 0, quantidade: 0, itens: [] },
        de61a90: { total: 0, quantidade: 0, itens: [] },
        acima90: { total: 0, quantidade: 0, itens: [] }
      },
      totalGeral: 0,
      risco: { baixo: 0, medio: 0, alto: 0, critico: 0 }
    };

    contasPagar.forEach(conta => {
      const diasVencimento = calcularDiasVencimento(conta.dataVencimento);
      const risco = classificarRisco(diasVencimento);
      
      agingPagarData.risco[risco] += conta.valor;
      agingPagarData.totalGeral += conta.valor;

      if (diasVencimento <= 0) {
        agingPagarData.faixas.vencer.total += conta.valor;
        agingPagarData.faixas.vencer.quantidade++;
        agingPagarData.faixas.vencer.itens.push(conta);
      } else if (diasVencimento <= 30) {
        agingPagarData.faixas.ate30.total += conta.valor;
        agingPagarData.faixas.ate30.quantidade++;
        agingPagarData.faixas.ate30.itens.push(conta);
      } else if (diasVencimento <= 60) {
        agingPagarData.faixas.de31a60.total += conta.valor;
        agingPagarData.faixas.de31a60.quantidade++;
        agingPagarData.faixas.de31a60.itens.push(conta);
      } else if (diasVencimento <= 90) {
        agingPagarData.faixas.de61a90.total += conta.valor;
        agingPagarData.faixas.de61a90.quantidade++;
        agingPagarData.faixas.de61a90.itens.push(conta);
      } else {
        agingPagarData.faixas.acima90.total += conta.valor;
        agingPagarData.faixas.acima90.quantidade++;
        agingPagarData.faixas.acima90.itens.push(conta);
      }
    });

    setAgingReceber(agingReceberData);
    setAgingPagar(agingPagarData);
  };

  const renderFaixaAging = (
    faixa: string,
    dados: { total: number; quantidade: number; itens: Lancamento[] },
    cor: string,
    tipo: 'receber' | 'pagar'
  ) => {
    const expandido = tipo === 'receber' ? expandidoReceber : expandidoPagar;
    const setExpandido = tipo === 'receber' ? setExpandidoReceber : setExpandidoPagar;
    const isExpandido = expandido === faixa;
    
    return (
      <div key={faixa} className="bg-navy-800 rounded-lg border border-navy-600">
        <div 
          className="p-4 cursor-pointer hover:bg-navy-700 transition-colors"
          onClick={() => setExpandido(isExpandido ? null : faixa)}
        >
          <div className="flex justify-between items-center">
            <div className="flex items-center space-x-3">
              <div className={`w-3 h-3 rounded-full ${cor}`}></div>
              <div>
                <h4 className="text-white font-medium">{faixa}</h4>
                <p className="text-navy-300 text-sm">{dados.quantidade} lançamentos</p>
              </div>
            </div>
            <div className="text-right">
              <p className={`text-lg font-bold ${tipo === 'receber' ? 'text-green-400' : 'text-red-400'}`}>
                {formatarMoeda(dados.total)}
              </p>
              <p className="text-navy-300 text-sm">
                {dados.total > 0 ? 
                  ((dados.total / (tipo === 'receber' ? agingReceber?.totalGeral || 1 : agingPagar?.totalGeral || 1)) * 100).toFixed(1) : '0'}%
              </p>
            </div>
          </div>
        </div>
        
        {isExpandido && dados.itens.length > 0 && (
          <div className="border-t border-navy-600">
            <div className="max-h-64 overflow-y-auto">
              {dados.itens.map(item => {
                const diasVencimento = calcularDiasVencimento(item.dataVencimento);
                return (
                  <div key={item.id} className="px-4 py-3 border-b border-navy-700 last:border-b-0">
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <p className="text-white font-medium">{item.descricao}</p>
                        <p className="text-navy-300 text-sm">
                          Venc: {new Date(formatarDataFirebase(item.dataVencimento!)).toLocaleDateString('pt-BR')}
                        </p>
                        {item.fornecedor && (
                          <p className="text-navy-400 text-sm">
                            {tipo === 'receber' ? 'Cliente' : 'Fornecedor'}: {item.fornecedor}
                          </p>
                        )}
                      </div>
                      <div className="text-right">
                        <p className={`font-bold ${tipo === 'receber' ? 'text-green-400' : 'text-red-400'}`}>
                          {formatarMoeda(item.valor)}
                        </p>
                        <p className={`text-sm ${
                          diasVencimento <= 0 ? 'text-blue-400' :
                          diasVencimento <= 30 ? 'text-yellow-400' :
                          diasVencimento <= 90 ? 'text-orange-400' : 'text-red-400'
                        }`}>
                          {diasVencimento <= 0 ? 
                            `${Math.abs(diasVencimento)} dias` : 
                            `${diasVencimento} dias em atraso`
                          }
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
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
          <h2 className="text-2xl font-bold text-white">Análise de Aging</h2>
          <p className="text-navy-300">Contas a receber e pagar por faixas de vencimento</p>
        </div>
        <select
          value={tipoVisualizacao}
          onChange={(e) => setTipoVisualizacao(e.target.value as any)}
          className="px-3 py-2 bg-navy-700 border border-navy-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
        >
          <option value="ambos">Ambos</option>
          <option value="receber">Contas a Receber</option>
          <option value="pagar">Contas a Pagar</option>
        </select>
      </div>

      {/* Cards de Resumo */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {agingReceber && (
          <>
            <div className="bg-navy-800 rounded-lg p-4 border border-navy-600">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-navy-300 text-sm">Total a Receber</p>
                  <p className="text-green-400 text-xl font-bold">
                    {formatarMoeda(agingReceber.totalGeral)}
                  </p>
                </div>
                <DollarSign className="h-8 w-8 text-green-400" />
              </div>
            </div>

            <div className="bg-navy-800 rounded-lg p-4 border border-navy-600">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-navy-300 text-sm">Em Atraso (Receber)</p>
                  <p className="text-red-400 text-xl font-bold">
                    {formatarMoeda(agingReceber.risco.medio + agingReceber.risco.alto + agingReceber.risco.critico)}
                  </p>
                </div>
                <AlertTriangle className="h-8 w-8 text-red-400" />
              </div>
            </div>
          </>
        )}

        {agingPagar && (
          <>
            <div className="bg-navy-800 rounded-lg p-4 border border-navy-600">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-navy-300 text-sm">Total a Pagar</p>
                  <p className="text-red-400 text-xl font-bold">
                    {formatarMoeda(agingPagar.totalGeral)}
                  </p>
                </div>
                <TrendingDown className="h-8 w-8 text-red-400" />
              </div>
            </div>

            <div className="bg-navy-800 rounded-lg p-4 border border-navy-600">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-navy-300 text-sm">Em Atraso (Pagar)</p>
                  <p className="text-orange-400 text-xl font-bold">
                    {formatarMoeda(agingPagar.risco.medio + agingPagar.risco.alto + agingPagar.risco.critico)}
                  </p>
                </div>
                <Clock className="h-8 w-8 text-orange-400" />
              </div>
            </div>
          </>
        )}
      </div>

      {/* Contas a Receber */}
      {agingReceber && (tipoVisualizacao === 'ambos' || tipoVisualizacao === 'receber') && (
        <div className="bg-navy-800 rounded-lg overflow-hidden">
          <div className="px-6 py-3 bg-green-900 bg-opacity-20 border-b border-navy-600">
            <h3 className="text-lg font-semibold text-green-400 flex items-center">
              <Users className="h-5 w-5 mr-2" />
              Contas a Receber - {formatarMoeda(agingReceber.totalGeral)}
            </h3>
          </div>
          <div className="p-6 space-y-4">
            {renderFaixaAging(
              'A Vencer',
              agingReceber.faixas.vencer,
              'bg-blue-500',
              'receber'
            )}
            {renderFaixaAging(
              'Até 30 dias',
              agingReceber.faixas.ate30,
              'bg-yellow-500',
              'receber'
            )}
            {renderFaixaAging(
              '31 a 60 dias',
              agingReceber.faixas.de31a60,
              'bg-orange-500',
              'receber'
            )}
            {renderFaixaAging(
              '61 a 90 dias',
              agingReceber.faixas.de61a90,
              'bg-red-500',
              'receber'
            )}
            {renderFaixaAging(
              'Acima de 90 dias',
              agingReceber.faixas.acima90,
              'bg-red-800',
              'receber'
            )}
          </div>
        </div>
      )}

      {/* Contas a Pagar */}
      {agingPagar && (tipoVisualizacao === 'ambos' || tipoVisualizacao === 'pagar') && (
        <div className="bg-navy-800 rounded-lg overflow-hidden">
          <div className="px-6 py-3 bg-red-900 bg-opacity-20 border-b border-navy-600">
            <h3 className="text-lg font-semibold text-red-400 flex items-center">
              <Calendar className="h-5 w-5 mr-2" />
              Contas a Pagar - {formatarMoeda(agingPagar.totalGeral)}
            </h3>
          </div>
          <div className="p-6 space-y-4">
            {renderFaixaAging(
              'A Vencer',
              agingPagar.faixas.vencer,
              'bg-blue-500',
              'pagar'
            )}
            {renderFaixaAging(
              'Até 30 dias',
              agingPagar.faixas.ate30,
              'bg-yellow-500',
              'pagar'
            )}
            {renderFaixaAging(
              '31 a 60 dias',
              agingPagar.faixas.de31a60,
              'bg-orange-500',
              'pagar'
            )}
            {renderFaixaAging(
              '61 a 90 dias',
              agingPagar.faixas.de61a90,
              'bg-red-500',
              'pagar'
            )}
            {renderFaixaAging(
              'Acima de 90 dias',
              agingPagar.faixas.acima90,
              'bg-red-800',
              'pagar'
            )}
          </div>
        </div>
      )}

      {/* Análise de Risco */}
      {(agingReceber || agingPagar) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {agingReceber && (
            <div className="bg-navy-800 rounded-lg p-6 border border-navy-600">
              <h3 className="text-lg font-semibold text-white mb-4 flex items-center">
                <Target className="h-5 w-5 mr-2" />
                Risco - Contas a Receber
              </h3>
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-blue-400">Baixo Risco (a vencer)</span>
                  <span className="text-blue-400 font-bold">{formatarMoeda(agingReceber.risco.baixo)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-yellow-400">Médio Risco (até 30d)</span>
                  <span className="text-yellow-400 font-bold">{formatarMoeda(agingReceber.risco.medio)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-orange-400">Alto Risco (31-90d)</span>
                  <span className="text-orange-400 font-bold">{formatarMoeda(agingReceber.risco.alto)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-red-400">Crítico (+90d)</span>
                  <span className="text-red-400 font-bold">{formatarMoeda(agingReceber.risco.critico)}</span>
                </div>
              </div>
            </div>
          )}

          {agingPagar && (
            <div className="bg-navy-800 rounded-lg p-6 border border-navy-600">
              <h3 className="text-lg font-semibold text-white mb-4 flex items-center">
                <Activity className="h-5 w-5 mr-2" />
                Risco - Contas a Pagar
              </h3>
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-blue-400">Baixo Risco (a vencer)</span>
                  <span className="text-blue-400 font-bold">{formatarMoeda(agingPagar.risco.baixo)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-yellow-400">Médio Risco (até 30d)</span>
                  <span className="text-yellow-400 font-bold">{formatarMoeda(agingPagar.risco.medio)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-orange-400">Alto Risco (31-90d)</span>
                  <span className="text-orange-400 font-bold">{formatarMoeda(agingPagar.risco.alto)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-red-400">Crítico (+90d)</span>
                  <span className="text-red-400 font-bold">{formatarMoeda(agingPagar.risco.critico)}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {(!agingReceber || agingReceber.totalGeral === 0) && (!agingPagar || agingPagar.totalGeral === 0) && (
        <div className="text-center py-12">
          <Clock className="h-12 w-12 text-navy-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-white mb-2">Nenhuma conta pendente</h3>
          <p className="text-navy-300">
            Não há contas a receber ou pagar em aberto para análise
          </p>
        </div>
      )}
    </div>
  );
}