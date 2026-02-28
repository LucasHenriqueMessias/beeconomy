'use client';

import { useState, useEffect } from 'react';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { useAuth } from '@/contexts/AuthContext';
import { collection, query, onSnapshot, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { 
  consolidarPorMes, 
  formatarMoeda, 
  Lancamento 
} from '@/lib/financeiro';

interface ConsolidacaoMensal {
  mes: string;
  saldoInicial: number;
  entradas: number;
  saidas: number;
  saldoFinal: number;
  detalhesEntradas: { [categoria: string]: number };
  detalhesSaidas: { [categoria: string]: number };
}

export default function ConsolidacaoAnual() {
  const { user } = useAuth();
  const { activeWorkspace } = useWorkspace();
  const [lancamentos, setLancamentos] = useState<Lancamento[]>([]);
  const [consolidacao, setConsolidacao] = useState<ConsolidacaoMensal[]>([]);
  const [anoSelecionado, setAnoSelecionado] = useState(2025);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, `workspaces/${activeWorkspace?.id || 'null'}/lancamentos`),
      where('dataCompetencia', '>=', new Date(`${anoSelecionado}-01-01`)),
      where('dataCompetencia', '<=', new Date(`${anoSelecionado}-12-31`))
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const lancamentosData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Lancamento[];

      setLancamentos(lancamentosData);
      calcularConsolidacao(lancamentosData);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user, anoSelecionado]);

  const calcularConsolidacao = (lancamentos: Lancamento[]) => {
    const meses = [
      'JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN',
      'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'
    ];

    let saldoAcumulado = 0;
    const consolidacaoMensal: ConsolidacaoMensal[] = [];

    meses.forEach((mes, index) => {
      const numeroMes = (index + 1).toString().padStart(2, '0');
      const dataInicio = `${anoSelecionado}-${numeroMes}-01`;
      const dataFim = `${anoSelecionado}-${numeroMes}-31`;

      const lancamentosMes = lancamentos.filter(l => {
        let dataLancamento: Date;
        
        if (typeof l.dataCompetencia === 'string') {
          dataLancamento = new Date(l.dataCompetencia);
        } else if (l.dataCompetencia?.seconds) {
          dataLancamento = new Date(l.dataCompetencia.seconds * 1000);
        } else if (l.dataCompetencia?.toDate) {
          dataLancamento = l.dataCompetencia.toDate();
        } else {
          return false;
        }
        
        const mesLancamento = dataLancamento.getMonth() + 1;
        return mesLancamento === index + 1;
      });

      const entradas = lancamentosMes
        .filter(l => l.tipo === 'entrada')
        .reduce((sum, l) => sum + l.valor, 0);

      const saidas = lancamentosMes
        .filter(l => l.tipo === 'saida')
        .reduce((sum, l) => sum + l.valor, 0);

      // Detalhamento por categoria
      const detalhesEntradas: { [categoria: string]: number } = {};
      const detalhesSaidas: { [categoria: string]: number } = {};

      lancamentosMes.forEach(l => {
        const categoria = l.descricao || 'Sem categoria';
        if (l.tipo === 'entrada') {
          detalhesEntradas[categoria] = (detalhesEntradas[categoria] || 0) + l.valor;
        } else {
          detalhesSaidas[categoria] = (detalhesSaidas[categoria] || 0) + l.valor;
        }
      });

      const saldoFinal = saldoAcumulado + entradas - saidas;

      consolidacaoMensal.push({
        mes,
        saldoInicial: saldoAcumulado,
        entradas,
        saidas,
        saldoFinal,
        detalhesEntradas,
        detalhesSaidas
      });

      saldoAcumulado = saldoFinal;
    });

    setConsolidacao(consolidacaoMensal);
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
        <h2 className="text-2xl font-bold text-white">Consolidação Anual</h2>
        <select
          value={anoSelecionado}
          onChange={(e) => setAnoSelecionado(Number(e.target.value))}
          className="px-3 py-2 bg-navy-700 border border-navy-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
        >
          <option value={2024}>2024</option>
          <option value={2025}>2025</option>
          <option value={2026}>2026</option>
        </select>
      </div>

      {/* Tabela de Consolidação */}
      <div className="bg-navy-800 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            {/* Cabeçalho */}
            <thead className="bg-primary-600">
              <tr>
                <th className="px-4 py-3 text-left text-white font-semibold">{anoSelecionado}</th>
                {consolidacao.map(item => (
                  <th key={item.mes} className="px-4 py-3 text-center text-white font-semibold min-w-[120px]">
                    {item.mes}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="bg-navy-700">
              {/* Saldo Inicial */}
              <tr className="border-b border-navy-600">
                <td className="px-4 py-3 text-white font-medium bg-navy-800">SALDO TOTAL INÍCIO DO DIA</td>
                {consolidacao.map(item => (
                  <td key={item.mes} className="px-4 py-3 text-center text-navy-300">
                    {item.saldoInicial === 0 ? '-' : formatarMoeda(item.saldoInicial)}
                  </td>
                ))}
              </tr>

              {/* Entradas */}
              <tr className="border-b border-navy-600">
                <td className="px-4 py-3 text-green-400 font-medium bg-navy-800">ENTRADAS</td>
                {consolidacao.map(item => (
                  <td key={item.mes} className="px-4 py-3 text-center text-green-400 font-semibold">
                    {formatarMoeda(item.entradas)}
                  </td>
                ))}
              </tr>

              {/* Saídas */}
              <tr className="border-b border-navy-600">
                <td className="px-4 py-3 text-red-400 font-medium bg-navy-800">SAÍDAS</td>
                {consolidacao.map(item => (
                  <td key={item.mes} className="px-4 py-3 text-center text-red-400 font-semibold">
                    ({formatarMoeda(item.saidas)})
                  </td>
                ))}
              </tr>

              {/* Saldo Final */}
              <tr className="bg-primary-700">
                <td className="px-4 py-3 text-white font-bold bg-primary-800">SALDO TOTAL FINAL DO DIA</td>
                {consolidacao.map(item => (
                  <td key={item.mes} className={`px-4 py-3 text-center font-bold ${
                    item.saldoFinal >= 0 ? 'text-green-400' : 'text-red-400'
                  }`}>
                    {formatarMoeda(item.saldoFinal)}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Detalhamento de Entradas */}
      <div className="bg-navy-800 rounded-lg overflow-hidden">
        <div className="bg-green-600 px-4 py-3">
          <h3 className="text-white font-semibold">DETALHAMENTO - ENTRADAS</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-green-700">
              <tr>
                <th className="px-4 py-3 text-left text-white font-semibold">CATEGORIA</th>
                {consolidacao.map(item => (
                  <th key={item.mes} className="px-4 py-3 text-center text-white font-semibold min-w-[120px]">
                    {item.mes}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="bg-navy-700">
              {/* Total de Entradas */}
              <tr className="border-b border-navy-600 bg-green-800">
                <td className="px-4 py-3 text-white font-bold">TOTAL ENTRADAS</td>
                {consolidacao.map(item => (
                  <td key={item.mes} className="px-4 py-3 text-center text-green-400 font-bold">
                    {formatarMoeda(item.entradas)}
                  </td>
                ))}
              </tr>

              {/* Categorias de Entrada */}
              {Array.from(new Set(
                consolidacao.flatMap(item => Object.keys(item.detalhesEntradas))
              )).map(categoria => (
                <tr key={categoria} className="border-b border-navy-600">
                  <td className="px-4 py-3 text-navy-300">{categoria}</td>
                  {consolidacao.map(item => (
                    <td key={item.mes} className="px-4 py-3 text-center text-navy-300">
                      {item.detalhesEntradas[categoria] 
                        ? formatarMoeda(item.detalhesEntradas[categoria])
                        : '-'
                      }
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Botão de Exportar */}
      <div className="flex justify-end">
        <button
          onClick={() => {
            // Função de exportar CSV
            const csvData = consolidacao.map(item => ({
              Mes: item.mes,
              'Saldo Inicial': item.saldoInicial,
              Entradas: item.entradas,
              Saidas: item.saidas,
              'Saldo Final': item.saldoFinal
            }));
            
            const csv = [
              Object.keys(csvData[0]).join(','),
              ...csvData.map(row => Object.values(row).join(','))
            ].join('\n');
            
            const blob = new Blob([csv], { type: 'text/csv' });
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `consolidacao-${anoSelecionado}.csv`;
            link.click();
          }}
          className="px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 transition-colors"
        >
          Exportar CSV
        </button>
      </div>
    </div>
  );
}