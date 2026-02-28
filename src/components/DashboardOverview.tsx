'use client';

import { DashboardData } from '@/types';
import { TrendingUp, TrendingDown, DollarSign, AlertCircle } from 'lucide-react';
import { Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend
);

interface DashboardOverviewProps {
  data: DashboardData;
}

export default function DashboardOverview({ data }: DashboardOverviewProps) {
  const { resumo, graficoMensal } = data;

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    }).format(value);
  };

  const chartOptions = {
    responsive: true,
    plugins: {
      legend: {
        position: 'top' as const,
      },
      title: {
        display: true,
        text: 'Entradas vs Saídas - Últimos 6 meses',
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        ticks: {
          callback: function(value: string | number) {
            return formatCurrency(Number(value));
          }
        }
      }
    }
  };

  const stats = [
    {
      name: 'Saldo Atual',
      value: formatCurrency(resumo.saldoAtual),
      icon: DollarSign,
      color: resumo.saldoAtual >= 0 ? 'text-green-400' : 'text-red-400',
      bgColor: resumo.saldoAtual >= 0 ? 'bg-green-900/50' : 'bg-red-900/50'
    },
    {
      name: 'Total de Entradas',
      value: formatCurrency(resumo.totalEntradas),
      icon: TrendingUp,
      color: 'text-green-400',
      bgColor: 'bg-green-900/50'
    },
    {
      name: 'Total de Saídas',
      value: formatCurrency(resumo.totalSaidas),
      icon: TrendingDown,
      color: 'text-red-400',
      bgColor: 'bg-red-900/50'
    },
    {
      name: 'Lançamentos Vencidos',
      value: resumo.lancamentosVencidos.toString(),
      icon: AlertCircle,
      color: 'text-orange-400',
      bgColor: 'bg-orange-900/50'
    }
  ];

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((item) => (
          <div key={item.name} className="bg-navy-800 border border-navy-600 overflow-hidden shadow-lg rounded-lg">
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <div className={`${item.bgColor} p-3 rounded-md border border-navy-600`}>
                    <item.icon className={`h-6 w-6 ${item.color}`} />
                  </div>
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-navy-400 truncate">
                      {item.name}
                    </dt>
                    <dd className="text-lg font-medium text-white">
                      {item.value}
                    </dd>
                  </dl>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Chart */}
      <div className="bg-navy-800 border border-navy-600 shadow-lg rounded-lg p-6">
        <div className="h-96">
          <Bar data={graficoMensal} options={chartOptions} />
        </div>
      </div>

      {/* Pending Items */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="bg-navy-800 border border-navy-600 shadow-lg rounded-lg p-6">
          <h3 className="text-lg font-medium text-white mb-4">Valores Pendentes</h3>
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-sm text-navy-300">Entradas Pendentes</span>
              <span className="text-sm font-medium text-green-400">
                {formatCurrency(resumo.entradaPendente)}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-navy-300">Saídas Pendentes</span>
              <span className="text-sm font-medium text-red-400">
                {formatCurrency(resumo.saidaPendente)}
              </span>
            </div>
            <div className="border-t border-navy-600 pt-3">
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium text-white">Saldo Projetado</span>
                <span className={`text-sm font-medium ${
                  (resumo.saldoAtual + resumo.entradaPendente - resumo.saidaPendente) >= 0 
                    ? 'text-green-400' 
                    : 'text-red-400'
                }`}>
                  {formatCurrency(resumo.saldoAtual + resumo.entradaPendente - resumo.saidaPendente)}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-navy-800 border border-navy-600 shadow-lg rounded-lg p-6">
          <h3 className="text-lg font-medium text-white mb-4">Ações Rápidas</h3>
          <div className="space-y-3">
            <button className="w-full text-left px-4 py-3 bg-green-900/50 border border-green-700 rounded-lg hover:bg-green-900/70 transition-colors">
              <div className="flex items-center">
                <TrendingUp className="h-5 w-5 text-green-400 mr-3" />
                <div>
                  <p className="text-sm font-medium text-green-300">Nova Entrada</p>
                  <p className="text-xs text-green-400">Adicionar receita</p>
                </div>
              </div>
            </button>
            <button className="w-full text-left px-4 py-3 bg-red-900/50 border border-red-700 rounded-lg hover:bg-red-900/70 transition-colors">
              <div className="flex items-center">
                <TrendingDown className="h-5 w-5 text-red-400 mr-3" />
                <div>
                  <p className="text-sm font-medium text-red-300">Nova Saída</p>
                  <p className="text-xs text-red-400">Adicionar despesa</p>
                </div>
              </div>
            </button>
            <button className="w-full text-left px-4 py-3 bg-navy-700 border border-navy-600 rounded-lg hover:bg-navy-600 transition-colors">
              <div className="flex items-center">
                <AlertCircle className="h-5 w-5 text-navy-300 mr-3" />
                <div>
                  <p className="text-sm font-medium text-white">Ver Vencidos</p>
                  <p className="text-xs text-navy-400">{resumo.lancamentosVencidos} lançamentos</p>
                </div>
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}