import { collection, addDoc, Timestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';

export const categoriasIniciais = [
  // ENTRADAS / CRÉDITO
  {
    nome: 'Atendimento / Serviços Avulso',
    tipo: 'entrada' as const,
    classificacao: 'Receita Operacional',
    sigla: 'REC',
    descricao: 'Receitas de serviços prestados avulsos',
    ativa: true
  },
  {
    nome: 'Vendas',
    tipo: 'entrada' as const,
    classificacao: 'Receita Operacional',
    sigla: 'VEND',
    descricao: 'Receitas de vendas de produtos/serviços',
    ativa: true
  },
  {
    nome: 'Receita Financeira',
    tipo: 'entrada' as const,
    classificacao: 'Receita Financeira',
    sigla: 'RFIN',
    descricao: 'Juros, rendimentos e aplicações',
    ativa: true
  },
  {
    nome: 'Empréstimos Recebidos',
    tipo: 'entrada' as const,
    classificacao: 'Empréstimos Entrada',
    sigla: 'EMP',
    descricao: 'Empréstimos e financiamentos recebidos',
    ativa: true
  },

  // SAÍDAS / DÉBITO
  {
    nome: 'Energia Elétrica',
    tipo: 'saida' as const,
    classificacao: 'Despesa ADM',
    sigla: 'ADM',
    descricao: 'Conta de energia elétrica',
    ativa: true
  },
  {
    nome: 'Internet',
    tipo: 'saida' as const,
    classificacao: 'Despesa ADM',
    sigla: 'ADM',
    descricao: 'Conta de internet e telecomunicações',
    ativa: true
  },
  {
    nome: 'Aluguel',
    tipo: 'saida' as const,
    classificacao: 'Despesa ADM',
    sigla: 'ADM',
    descricao: 'Aluguel do estabelecimento',
    ativa: true
  },
  {
    nome: 'Salários',
    tipo: 'saida' as const,
    classificacao: 'Despesa RH',
    sigla: 'RH',
    descricao: 'Pagamento de salários e encargos',
    ativa: true
  },
  {
    nome: 'Marketing Digital',
    tipo: 'saida' as const,
    classificacao: 'Despesa Marketing',
    sigla: 'MKT',
    descricao: 'Investimentos em marketing e publicidade',
    ativa: true
  },
  {
    nome: 'Combustível',
    tipo: 'saida' as const,
    classificacao: 'Despesa Operacional',
    sigla: 'OP',
    descricao: 'Combustível para veículos',
    ativa: true
  },
  {
    nome: 'Juros Bancários',
    tipo: 'saida' as const,
    classificacao: 'Despesa Financeira',
    sigla: 'FIN',
    descricao: 'Juros e taxas bancárias',
    ativa: true
  },
  {
    nome: 'IRPJ',
    tipo: 'saida' as const,
    classificacao: 'Impostos',
    sigla: 'IMP',
    descricao: 'Imposto de Renda Pessoa Jurídica',
    ativa: true
  },
  {
    nome: 'Manutenção Equipamentos',
    tipo: 'saida' as const,
    classificacao: 'Despesa Manutenção',
    sigla: 'MAN',
    descricao: 'Manutenção e reparos de equipamentos',
    ativa: true
  },
  {
    nome: 'Retirada Pró-Labore',
    tipo: 'saida' as const,
    classificacao: 'Retirada Sócios',
    sigla: 'PL',
    descricao: 'Retirada mensal dos sócios',
    ativa: true
  }
];

export async function criarCategoriasIniciais(userId: string) {
  try {
    const promises = categoriasIniciais.map(categoria => 
      addDoc(collection(db, 'users', userId, 'categorias'), {
        ...categoria,
        dataCriacao: Timestamp.now(),
        dataAtualizacao: Timestamp.now()
      })
    );
    
    await Promise.all(promises);
    console.log('Categorias iniciais criadas com sucesso!');
  } catch (error) {
    console.error('Erro ao criar categorias iniciais:', error);
    throw error;
  }
}