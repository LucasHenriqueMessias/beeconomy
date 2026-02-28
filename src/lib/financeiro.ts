import { Timestamp } from 'firebase/firestore';

export interface Lancamento {
  id: string;
  tipo: 'entrada' | 'saida';
  valor: number;
  categoria: string;
  categoriaId?: string;
  centroCusto?: string;
  fornecedor?: string;
  cliente?: string;
  formaPagamento?: 'dinheiro' | 'pix' | 'cartao_credito' | 'cartao_debito' | 'boleto' | 'transferencia';
  banco?: string;
  regiao?: string; // Para consolidação geográfica
  filial?: string; // Para consolidação por filial
  naturezaContabil?: 'ativo' | 'passivo' | 'patrimonio' | 'receita' | 'custo' | 'despesa';
  descricao: string;
  observacoes?: string;
  dataCompetencia: string | Timestamp;
  dataVencimento: string | Timestamp;
  dataPagamento?: string | Timestamp;
  dataCriacao?: Timestamp;
  createdAt?: Timestamp;
  status?: 'pendente' | 'pago' | 'recebido' | 'vencido' | 'quitado' | 'cancelado';
  userId?: string;
  regimeTipo?: 'competencia' | 'caixa';
}

// Função para obter status válidos por tipo de lançamento
export function getStatusOptions(tipo: 'entrada' | 'saida') {
  if (tipo === 'entrada') {
    return [
      { value: 'pendente', label: 'A Receber' },
      { value: 'recebido', label: 'Recebido' },
      { value: 'vencido', label: 'Vencido' },
      { value: 'cancelado', label: 'Cancelado' }
    ];
  } else {
    return [
      { value: 'pendente', label: 'A Pagar' },
      { value: 'pago', label: 'Pago' },
      { value: 'vencido', label: 'Vencido' },
      { value: 'cancelado', label: 'Cancelado' }
    ];
  }
}

// Função para obter label do status baseado no tipo
export function getStatusLabel(status: string, tipo: 'entrada' | 'saida'): string {
  const options = getStatusOptions(tipo);
  const statusOption = options.find(option => option.value === status);
  return statusOption ? statusOption.label : status;
}

export interface SaldoCalculado {
  entradas: number;
  saidas: number;
  saldo: number;
  saldoAnterior?: number;
  saldoFinal?: number;
}

export interface PeriodoConsolidado {
  periodo: string;
  tipo: 'mensal' | 'trimestral' | 'anual';
  competencia: SaldoCalculado;
  caixa: SaldoCalculado;
  lancamentos: Lancamento[];
}

export interface ConsolidacaoPorCategoria {
  categoriaId: string;
  categoria: string;
  competencia: SaldoCalculado;
  caixa: SaldoCalculado;
}

// Converte timestamp do Firebase para string de data
export function formatarDataFirebase(timestamp: any): string {
  if (!timestamp) return new Date().toISOString().split('T')[0];
  
  if (timestamp.toDate) {
    return timestamp.toDate().toISOString().split('T')[0];
  }
  
  if (timestamp.seconds) {
    return new Date(timestamp.seconds * 1000).toISOString().split('T')[0];
  }
  
  return timestamp;
}

// Verifica se um lançamento está dentro de um período
export function lancamentoNoPeriodo(
  lancamento: Lancamento, 
  dataInicio: string, 
  dataFim: string,
  regime: 'competencia' | 'caixa'
): boolean {
  let dataReferencia: string;
  
  if (regime === 'competencia') {
    dataReferencia = formatarDataFirebase(lancamento.dataCompetencia);
  } else {
    // Para regime de caixa, usa dataPagamento se existir e status indicar efetivação
    if (lancamento.dataPagamento && 
        (lancamento.status === 'pago' || lancamento.status === 'recebido')) {
      dataReferencia = formatarDataFirebase(lancamento.dataPagamento);
    } else {
      return false; // Não considera lançamentos não efetivados no regime de caixa
    }
  }
  
  return dataReferencia >= dataInicio && dataReferencia <= dataFim;
}

// Calcula saldo para um período específico
export function calcularSaldoPeriodo(
  lancamentos: Lancamento[],
  dataInicio: string,
  dataFim: string,
  regime: 'competencia' | 'caixa'
): SaldoCalculado {
  const lancamentosFiltrados = lancamentos.filter(lancamento => 
    lancamentoNoPeriodo(lancamento, dataInicio, dataFim, regime)
  );
  
  const entradas = lancamentosFiltrados
    .filter(l => l.tipo === 'entrada')
    .reduce((sum, l) => sum + l.valor, 0);
    
  const saidas = lancamentosFiltrados
    .filter(l => l.tipo === 'saida')
    .reduce((sum, l) => sum + l.valor, 0);
    
  return {
    entradas,
    saidas,
    saldo: entradas - saidas
  };
}

// Calcula saldo acumulado até uma data
export function calcularSaldoAcumulado(
  lancamentos: Lancamento[],
  dataLimite: string,
  regime: 'competencia' | 'caixa'
): number {
  const lancamentosAteData = lancamentos.filter(lancamento => {
    let dataReferencia: string;
    
    if (regime === 'competencia') {
      dataReferencia = formatarDataFirebase(lancamento.dataCompetencia);
    } else {
      if (lancamento.dataPagamento && 
          (lancamento.status === 'pago' || lancamento.status === 'recebido')) {
        dataReferencia = formatarDataFirebase(lancamento.dataPagamento);
      } else {
        return false;
      }
    }
    
    return dataReferencia <= dataLimite;
  });
  
  const entradas = lancamentosAteData
    .filter(l => l.tipo === 'entrada')
    .reduce((sum, l) => sum + l.valor, 0);
    
  const saidas = lancamentosAteData
    .filter(l => l.tipo === 'saida')
    .reduce((sum, l) => sum + l.valor, 0);
    
  return entradas - saidas;
}

// Gera consolidação mensal
export function consolidarPorMes(
  lancamentos: Lancamento[],
  ano: number
): PeriodoConsolidado[] {
  const consolidacao: PeriodoConsolidado[] = [];
  
  for (let mes = 1; mes <= 12; mes++) {
    const dataInicio = `${ano}-${mes.toString().padStart(2, '0')}-01`;
    const ultimoDia = new Date(ano, mes, 0).getDate();
    const dataFim = `${ano}-${mes.toString().padStart(2, '0')}-${ultimoDia.toString().padStart(2, '0')}`;
    
    const periodo = `${ano}-${mes.toString().padStart(2, '0')}`;
    const lancamentosMes = lancamentos.filter(l => 
      lancamentoNoPeriodo(l, dataInicio, dataFim, 'competencia') ||
      lancamentoNoPeriodo(l, dataInicio, dataFim, 'caixa')
    );
    
    if (lancamentosMes.length > 0) {
      consolidacao.push({
        periodo,
        tipo: 'mensal',
        competencia: calcularSaldoPeriodo(lancamentos, dataInicio, dataFim, 'competencia'),
        caixa: calcularSaldoPeriodo(lancamentos, dataInicio, dataFim, 'caixa'),
        lancamentos: lancamentosMes
      });
    }
  }
  
  return consolidacao;
}

// Gera consolidação trimestral
export function consolidarPorTrimestre(
  lancamentos: Lancamento[],
  ano: number
): PeriodoConsolidado[] {
  const consolidacao: PeriodoConsolidado[] = [];
  
  const trimestres = [
    { inicio: `${ano}-01-01`, fim: `${ano}-03-31`, periodo: `${ano}-T1` },
    { inicio: `${ano}-04-01`, fim: `${ano}-06-30`, periodo: `${ano}-T2` },
    { inicio: `${ano}-07-01`, fim: `${ano}-09-30`, periodo: `${ano}-T3` },
    { inicio: `${ano}-10-01`, fim: `${ano}-12-31`, periodo: `${ano}-T4` }
  ];
  
  trimestres.forEach(({ inicio, fim, periodo }) => {
    const lancamentosTrimestre = lancamentos.filter(l => 
      lancamentoNoPeriodo(l, inicio, fim, 'competencia') ||
      lancamentoNoPeriodo(l, inicio, fim, 'caixa')
    );
    
    if (lancamentosTrimestre.length > 0) {
      consolidacao.push({
        periodo,
        tipo: 'trimestral',
        competencia: calcularSaldoPeriodo(lancamentos, inicio, fim, 'competencia'),
        caixa: calcularSaldoPeriodo(lancamentos, inicio, fim, 'caixa'),
        lancamentos: lancamentosTrimestre
      });
    }
  });
  
  return consolidacao;
}

// Gera consolidação anual
export function consolidarPorAno(
  lancamentos: Lancamento[],
  ano: number
): PeriodoConsolidado {
  const dataInicio = `${ano}-01-01`;
  const dataFim = `${ano}-12-31`;
  
  const lancamentosAno = lancamentos.filter(l => 
    lancamentoNoPeriodo(l, dataInicio, dataFim, 'competencia') ||
    lancamentoNoPeriodo(l, dataInicio, dataFim, 'caixa')
  );
  
  return {
    periodo: ano.toString(),
    tipo: 'anual',
    competencia: calcularSaldoPeriodo(lancamentos, dataInicio, dataFim, 'competencia'),
    caixa: calcularSaldoPeriodo(lancamentos, dataInicio, dataFim, 'caixa'),
    lancamentos: lancamentosAno
  };
}

// Consolidação por categoria
export function consolidarPorCategoria(
  lancamentos: Lancamento[],
  dataInicio: string,
  dataFim: string,
  categorias: { id: string; nome: string }[]
): ConsolidacaoPorCategoria[] {
  return categorias.map(categoria => {
    const lancamentosCategoria = lancamentos.filter(l => l.categoriaId === categoria.id);
    
    return {
      categoriaId: categoria.id,
      categoria: categoria.nome,
      competencia: calcularSaldoPeriodo(lancamentosCategoria, dataInicio, dataFim, 'competencia'),
      caixa: calcularSaldoPeriodo(lancamentosCategoria, dataInicio, dataFim, 'caixa')
    };
  });
}

// Gera dados para exportação CSV
export function gerarDadosCSV(consolidacao: PeriodoConsolidado[]): string {
  const headers = [
    'Período',
    'Tipo',
    'Competência - Entradas',
    'Competência - Saídas', 
    'Competência - Saldo',
    'Caixa - Entradas',
    'Caixa - Saídas',
    'Caixa - Saldo'
  ];
  
  const rows = consolidacao.map(item => [
    item.periodo,
    item.tipo,
    item.competencia.entradas.toFixed(2),
    item.competencia.saidas.toFixed(2),
    item.competencia.saldo.toFixed(2),
    item.caixa.entradas.toFixed(2),
    item.caixa.saidas.toFixed(2),
    item.caixa.saldo.toFixed(2)
  ]);
  
  return [headers, ...rows]
    .map(row => row.join(','))
    .join('\n');
}

// Formata valor monetário
export function formatarMoeda(valor: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  }).format(valor);
}

// Formata período para exibição
export function formatarPeriodo(periodo: string, tipo: 'mensal' | 'trimestral' | 'anual'): string {
  if (tipo === 'anual') {
    return periodo;
  }
  
  if (tipo === 'trimestral') {
    const [ano, trimestre] = periodo.split('-T');
    const nomes = ['1º Trimestre', '2º Trimestre', '3º Trimestre', '4º Trimestre'];
    return `${nomes[parseInt(trimestre) - 1]} ${ano}`;
  }
  
  if (tipo === 'mensal') {
    const [ano, mes] = periodo.split('-');
    const nomes = [
      'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
      'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
    ];
    return `${nomes[parseInt(mes) - 1]} ${ano}`;
  }
  
  return periodo;
}