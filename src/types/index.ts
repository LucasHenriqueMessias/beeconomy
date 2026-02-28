// Types for the cash flow system

export interface User {
  uid: string;
  email: string;
  displayName?: string;
  photoURL?: string;
}

export type PapelSistema = 'SUPER_ADMIN' | 'DIRETOR' | 'CONSULTOR' | 'CLIENTE';
export type PapelWorkspace = 'OWNER' | 'ADMIN' | 'OPERADOR' | 'VIEWER';

export interface UsuarioSistema {
  id: string; // auth uid
  email: string;
  nome: string;
  papelSistema: PapelSistema;
  criadoEm: Date;
  status: 'ativo' | 'inativo';
}

export interface Workspace {
  id: string;
  nome: string;
  cnpj?: string;
  consultorResponsavelId?: string; // ID do usuário CONSULTOR
  criadoEm: Date;
  ativo: boolean;
}

export interface WorkspaceUser {
  id: string; // auto-gerado ou composto (workspaceId_userId)
  workspaceId: string;
  userId: string;
  roleWorkspace: PapelWorkspace;
  adicionadoEm: Date;
}

export interface Categoria {
  id: string;
  nome: string;
  cor: string;
  icone?: string;
  tipo: 'entrada' | 'saida' | 'ambos';
  workspaceId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface CentroCusto {
  id: string;
  nome: string;
  descricao?: string;
  responsavel?: string;
  orcamento?: number;
  ativo: boolean;
  workspaceId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface FormaPagamento {
  id: string;
  nome: string;
  tipo: 'dinheiro' | 'pix' | 'cartao_debito' | 'cartao_credito' | 'boleto' | 'transferencia' | 'outro';
  instituicao?: string;
  detalhes?: string;
  ativo: boolean;
  workspaceId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Lancamento {
  id: string;
  tipo: 'entrada' | 'saida';
  valor: number;
  categoria: string; // categoria ID
  categoriaInfo?: Categoria; // populated category data
  centroCusto?: string; // centro de custo ID
  centroCustoInfo?: CentroCusto; // populated centro custo data
  fornecedor?: string;
  cliente?: string;
  formaPagamento?: string; // forma de pagamento ID ou string
  banco?: string;
  dataCompetencia: Date;
  dataVencimento: Date;
  dataPagamento?: Date; // data efetiva do pagamento/recebimento
  descricao: string;
  observacoes?: string;
  status: 'pendente' | 'pago' | 'recebido' | 'vencido' | 'cancelado';
  workspaceId: string;
  createdBy: string; // ID de quem criou
  createdAt: Date;
  updatedAt: Date;
  identificadorExtrato?: string; // ID único que vem do extrato (ex: Nubank)
}

export interface ExtratoLancamento {
  id: string; // id local para controle no frontend React
  dataStr: string; // 'DD/MM/YYYY' do csv
  valor: number;
  identificador: string;
  descricaoOriginal: string;
  // Campos a preencher pelo usuário:
  categoriaId?: string;
  centroCustoId?: string;
  tipo: 'entrada' | 'saida';
  status: 'pendente' | 'pago' | 'ignorado';
  // Controle de interface
  jaImportado: boolean;
  valido: boolean;
  sugestaoAplicada?: boolean;
}

export interface ResumoFinanceiro {
  totalEntradas: number;
  totalSaidas: number;
  saldoAtual: number;
  entradaPendente: number;
  saidaPendente: number;
  lancamentosVencidos: number;
}

export interface FiltrosLancamento {
  dataInicio?: Date;
  dataFim?: Date;
  categoria?: string;
  tipo?: 'entrada' | 'saida';
  status?: 'pendente' | 'pago' | 'recebido' | 'vencido' | 'cancelado';
  searchTerm?: string;
}

export interface ChartData {
  labels: string[];
  datasets: {
    label: string;
    data: number[];
    backgroundColor: string[];
    borderColor: string[];
    borderWidth: number;
  }[];
}

export interface DashboardData {
  resumo: ResumoFinanceiro;
  graficoMensal: ChartData;
  ultimosLancamentos: Lancamento[];
  lancamentosVencendo: Lancamento[];
}