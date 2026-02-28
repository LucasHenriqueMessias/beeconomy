'use client';

import { useState } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import ConsolidacaoAnual from '@/components/ConsolidacaoAnual';
import ConsolidacaoCentroCusto from '@/components/ConsolidacaoCentroCusto';
import ConsolidacaoFornecedorCliente from '@/components/ConsolidacaoFornecedorCliente';
import ConsolidacaoFormaPagamento from '@/components/ConsolidacaoFormaPagamento';
import ConsolidacaoRegiaoFilial from '@/components/ConsolidacaoRegiaoFilial';
import ConsolidacaoNaturezaContabil from '@/components/ConsolidacaoNaturezaContabil';
import ConsolidacaoDRE from '@/components/ConsolidacaoDRE';
import { BarChart3, Building, Users, CreditCard, MapPin, FileText, TrendingUp } from 'lucide-react';

const consolidacoes = [
  {
    id: 'anual',
    name: 'Consolidação Anual',
    description: 'Visão consolidada anual por período e categoria',
    icon: BarChart3,
    component: ConsolidacaoAnual
  },
  {
    id: 'centro-custo',
    name: 'Por Centro de Custo',
    description: 'Análise de gastos por centro de custo',
    icon: Building,
    component: ConsolidacaoCentroCusto
  },
  {
    id: 'fornecedor-cliente',
    name: 'Fornecedores & Clientes',
    description: 'Consolidação por fornecedores e clientes',
    icon: Users,
    component: ConsolidacaoFornecedorCliente
  },
  {
    id: 'forma-pagamento',
    name: 'Por Forma de Pagamento',
    description: 'Análise por meios de pagamento',
    icon: CreditCard,
    component: ConsolidacaoFormaPagamento
  },
  {
    id: 'regiao-filial',
    name: 'Região & Filial',
    description: 'Consolidação geográfica e por filiais',
    icon: MapPin,
    component: ConsolidacaoRegiaoFilial
  },
  {
    id: 'natureza-contabil',
    name: 'Natureza Contábil',
    description: 'Classificação por natureza contábil',
    icon: FileText,
    component: ConsolidacaoNaturezaContabil
  },
  {
    id: 'dre',
    name: 'DRE Simplificada',
    description: 'Demonstrativo de Resultado do Exercício',
    icon: TrendingUp,
    component: ConsolidacaoDRE
  }
];

export default function ConsolidacaoPage() {
  const [consolidacaoAtiva, setConsolidacaoAtiva] = useState('anual');

  const consolidacaoSelecionada = consolidacoes.find(c => c.id === consolidacaoAtiva);
  const ComponenteAtivo = consolidacaoSelecionada?.component || ConsolidacaoAnual;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-white">Consolidações Financeiras</h1>
          <p className="text-navy-300">Análises avançadas e consolidações dos dados financeiros</p>
        </div>

        {/* Menu de consolidações */}
        <div className="bg-navy-800 rounded-lg p-6 border border-navy-700">
          <h2 className="text-lg font-semibold text-white mb-4">Selecionar Tipo de Consolidação</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
            {consolidacoes.map((consolidacao) => {
              const Icon = consolidacao.icon;
              return (
                <button
                  key={consolidacao.id}
                  onClick={() => setConsolidacaoAtiva(consolidacao.id)}
                  className={`p-3 rounded-lg border transition-all text-left ${
                    consolidacaoAtiva === consolidacao.id
                      ? 'bg-primary-600 border-primary-500 text-white'
                      : 'bg-navy-700 border-navy-600 text-navy-300 hover:bg-navy-600 hover:border-navy-500'
                  }`}
                >
                  <Icon className="h-5 w-5 mb-2" />
                  <div className="text-sm font-medium">{consolidacao.name}</div>
                  <div className="text-xs opacity-75 mt-1">{consolidacao.description}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Componente da consolidação ativa */}
        <div className="bg-navy-800 rounded-lg border border-navy-700">
          <div className="p-6 border-b border-navy-700">
            <h2 className="text-xl font-semibold text-white">{consolidacaoSelecionada?.name}</h2>
            <p className="text-navy-300">{consolidacaoSelecionada?.description}</p>
          </div>
          <div className="p-6">
            <ComponenteAtivo />
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}