'use client';

import { useState, useEffect } from 'react';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { useForm } from 'react-hook-form';
import { useAuth } from '@/contexts/AuthContext';
import { doc, updateDoc, Timestamp, collection, query, onSnapshot, orderBy } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { toast } from 'react-hot-toast';
import { X, DollarSign, Tag, CalendarDays, FileText } from 'lucide-react';
import { getStatusOptions } from '@/lib/financeiro';

interface Lancamento {
  id: string;
  tipo: 'entrada' | 'saida';
  valor: number;
  categoria: string;
  categoriaId?: string;
  centroCusto?: string;
  fornecedor?: string;
  cliente?: string;
  formaPagamento?: string;
  regiao?: string;
  filial?: string;
  descricao: string;
  observacoes?: string;
  dataCompetencia: string;
  dataVencimento: string;
  dataPagamento?: string;
  status?: 'pendente' | 'pago' | 'recebido' | 'vencido' | 'cancelado' | 'quitado';
}

interface EditLancamentoModalProps {
  lancamento: Lancamento;
  isOpen: boolean;
  onClose: () => void;
  onSave: () => void;
}

interface LancamentoFormData {
  tipo: 'entrada' | 'saida';
  valor: string;
  categoriaId: string;
  centroCusto?: string;
  fornecedor?: string;
  cliente?: string;
  formaPagamento?: string;
  regiao?: string;
  filial?: string;
  descricao: string;
  observacoes?: string;
  dataCompetencia: string;
  dataVencimento: string;
  dataPagamento?: string;
  status: 'pendente' | 'pago' | 'recebido' | 'vencido' | 'cancelado' | 'quitado';
}

interface Categoria {
  id: string;
  nome: string;
  tipo: 'entrada' | 'saida';
  classificacao: string;
  sigla?: string;
  ativa: boolean;
}

interface FormaPagamento {
  id: string;
  nome: string;
  tipo: 'dinheiro' | 'pix' | 'cartao_debito' | 'cartao_credito' | 'boleto' | 'transferencia' | 'outro';
  instituicao?: string;
  ativo: boolean;
}

const categorias = [
  // Esta lista será substituída pelas categorias dinâmicas do Firebase
];

export default function EditLancamentoModal({ lancamento, isOpen, onClose, onSave }: EditLancamentoModalProps) {
  const { user } = useAuth();
  const { activeWorkspace } = useWorkspace();
  const [loading, setLoading] = useState(false);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [formasPagamento, setFormasPagamento] = useState<FormaPagamento[]>([]);
  
  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors }
  } = useForm<LancamentoFormData>();

  const tipoSelecionado = watch('tipo');
  const statusSelecionado = watch('status');

  // Buscar categorias do Firebase
  useEffect(() => {
    if (!user) return;

    const categoriasRef = collection(db, 'workspaces', activeWorkspace?.id || 'null', 'categorias');
    // Removendo orderBy composto para evitar necessidade de índice
    const q = query(categoriasRef);
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const categoriasData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Categoria[];
      
      // Ordenação no cliente
      const categoriasOrdenadas = categoriasData.sort((a, b) => {
        if (a.tipo !== b.tipo) {
          return a.tipo === 'entrada' ? -1 : 1;
        }
        return a.nome.localeCompare(b.nome);
      });
      
      setCategorias(categoriasOrdenadas);
    });

    return unsubscribe;
  }, [user, activeWorkspace]);

  // Buscar formas de pagamento do Firebase
  useEffect(() => {
    if (!user) return;

    const formasRef = collection(db, 'workspaces', activeWorkspace?.id || 'null', 'formasPagamento');
    const q = query(formasRef, orderBy('nome'));
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const formasData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as FormaPagamento[];
      
      setFormasPagamento(formasData.filter(forma => forma.ativo));
    });

    return unsubscribe;
  }, [user, activeWorkspace]);

  useEffect(() => {
    if (isOpen && lancamento) {
      reset({
        tipo: lancamento.tipo,
        valor: lancamento.valor.toString(),
        categoriaId: lancamento.categoriaId || '',
        centroCusto: lancamento.centroCusto || '',
        fornecedor: lancamento.fornecedor || '',
        cliente: lancamento.cliente || '',
        formaPagamento: lancamento.formaPagamento || '',
        regiao: lancamento.regiao || '',
        filial: lancamento.filial || '',
        descricao: lancamento.descricao,
        observacoes: lancamento.observacoes || '',
        dataCompetencia: lancamento.dataCompetencia,
        dataVencimento: lancamento.dataVencimento,
        dataPagamento: lancamento.dataPagamento || '',
        status: lancamento.status || 'pendente'
      });
    }
  }, [isOpen, lancamento, reset]);

  const categoriasFiltradas = categorias.filter(
    cat => cat.tipo === tipoSelecionado
  );

  const onSubmit = async (data: LancamentoFormData) => {
    if (!user || !lancamento) return;

    setLoading(true);
    try {
      // Encontrar a categoria selecionada para obter o nome
      const categoriaSelecionada = categorias.find(cat => cat.id === data.categoriaId);
      
      const lancamentoData = {
        tipo: data.tipo,
        valor: Number(data.valor),
        categoria: categoriaSelecionada?.nome || 'Categoria não encontrada',
        categoriaId: data.categoriaId,
        centroCusto: data.centroCusto || null,
        fornecedor: data.fornecedor || null,
        cliente: data.cliente || null,
        formaPagamento: data.formaPagamento || null,
        regiao: data.regiao || null,
        filial: data.filial || null,
        descricao: data.descricao,
        observacoes: data.observacoes || '',
        dataCompetencia: Timestamp.fromDate(new Date(data.dataCompetencia)),
        dataVencimento: Timestamp.fromDate(new Date(data.dataVencimento)),
        dataPagamento: data.dataPagamento ? Timestamp.fromDate(new Date(data.dataPagamento)) : null,
        status: data.status,
        updatedAt: Timestamp.now()
      };

      const docRef = doc(db, 'users', user.uid, 'lancamentos', lancamento.id);
      await updateDoc(docRef, lancamentoData);

      toast.success('Lançamento atualizado com sucesso!');
      onSave();
      onClose();
    } catch (error) {
      console.error('Erro ao atualizar lançamento:', error);
      toast.error('Erro ao atualizar lançamento. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 flex items-center justify-center p-4 z-50"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.5)' }}
    >
      <div 
        className="rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto"
        style={{ backgroundColor: '#1e293b' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-navy-700">
          <h2 className="text-xl font-semibold text-white">Editar Lançamento</h2>
          <button
            onClick={onClose}
            className="p-2 text-navy-400 hover:text-white transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            {/* Tipo de Lançamento */}
            <div>
              <label className="block text-sm font-medium text-navy-200 mb-3">
                Tipo de Lançamento
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="relative">
                  <input
                    type="radio"
                    value="entrada"
                    {...register('tipo', { required: 'Tipo é obrigatório' })}
                    className="sr-only"
                  />
                  <div className={`p-4 border-2 rounded-lg cursor-pointer transition-colors ${
                    tipoSelecionado === 'entrada'
                      ? 'border-green-500 bg-green-900/30'
                      : 'border-navy-600 hover:border-navy-500'
                  }`}>
                    <div className="flex items-center">
                      <div className={`p-2 rounded-full ${
                        tipoSelecionado === 'entrada' ? 'bg-green-900/50' : 'bg-navy-700'
                      }`}>
                        <DollarSign className={`h-5 w-5 ${
                          tipoSelecionado === 'entrada' ? 'text-green-400' : 'text-navy-400'
                        }`} />
                      </div>
                      <div className="ml-3">
                        <p className="text-sm font-medium text-white">Entrada</p>
                        <p className="text-xs text-navy-400">Receita/Crédito</p>
                      </div>
                    </div>
                  </div>
                </label>

                <label className="relative">
                  <input
                    type="radio"
                    value="saida"
                    {...register('tipo', { required: 'Tipo é obrigatório' })}
                    className="sr-only"
                  />
                  <div className={`p-4 border-2 rounded-lg cursor-pointer transition-colors ${
                    tipoSelecionado === 'saida'
                      ? 'border-red-500 bg-red-900/30'
                      : 'border-navy-600 hover:border-navy-500'
                  }`}>
                    <div className="flex items-center">
                      <div className={`p-2 rounded-full ${
                        tipoSelecionado === 'saida' ? 'bg-red-900/50' : 'bg-navy-700'
                      }`}>
                        <DollarSign className={`h-5 w-5 ${
                          tipoSelecionado === 'saida' ? 'text-red-400' : 'text-navy-400'
                        }`} />
                      </div>
                      <div className="ml-3">
                        <p className="text-sm font-medium text-white">Saída</p>
                        <p className="text-xs text-navy-400">Despesa/Débito</p>
                      </div>
                    </div>
                  </div>
                </label>
              </div>
              {errors.tipo && (
                <p className="mt-1 text-sm text-red-400">{errors.tipo.message}</p>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Valor */}
              <div>
                <label htmlFor="valor" className="block text-sm font-medium text-navy-200 mb-2">
                  Valor
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <span className="text-navy-400 sm:text-sm">R$</span>
                  </div>
                  <input
                    type="number"
                    step="0.01"
                    id="valor"
                    {...register('valor', {
                      required: 'Valor é obrigatório',
                      min: { value: 0.01, message: 'Valor deve ser maior que zero' }
                    })}
                    className="block w-full pl-12 pr-3 py-2 bg-navy-700 border border-navy-600 rounded-md shadow-sm text-white placeholder-navy-400 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                    placeholder="0,00"
                  />
                </div>
                {errors.valor && (
                  <p className="mt-1 text-sm text-red-400">{errors.valor.message}</p>
                )}
              </div>

              {/* Categoria */}
              <div>
                <label htmlFor="categoria" className="block text-sm font-medium text-navy-200 mb-2">
                  Categoria
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Tag className="h-5 w-5 text-navy-400" />
                  </div>
                  <select
                    id="categoria"
                    {...register('categoriaId', { required: 'Categoria é obrigatória' })}
                    className="block w-full pl-10 pr-3 py-2 bg-navy-700 border border-navy-600 rounded-md shadow-sm text-white focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                    style={{
                      backgroundColor: '#1e293b',
                      color: '#ffffff',
                      borderColor: '#475569'
                    }}
                  >
                    <option value="" style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>Selecione uma categoria</option>
                    {categoriasFiltradas.map((categoria) => (
                      <option key={categoria.id} value={categoria.id} style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>
                        {categoria.nome} {categoria.sigla && `(${categoria.sigla})`}
                      </option>
                    ))}
                  </select>
                </div>
                {errors.categoriaId && (
                  <p className="mt-1 text-sm text-red-400">{errors.categoriaId.message}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Data de Competência */}
              <div>
                <label htmlFor="dataCompetencia" className="block text-sm font-medium text-navy-200 mb-2">
                  Data de Competência
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <CalendarDays className="h-5 w-5 text-navy-400" />
                  </div>
                  <input
                    type="date"
                    id="dataCompetencia"
                    {...register('dataCompetencia', { required: 'Data de competência é obrigatória' })}
                    className="block w-full pl-10 pr-3 py-2 bg-navy-700 border border-navy-600 rounded-md shadow-sm text-white focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                  />
                </div>
                {errors.dataCompetencia && (
                  <p className="mt-1 text-sm text-red-400">{errors.dataCompetencia.message}</p>
                )}
              </div>

              {/* Data de Vencimento */}
              <div>
                <label htmlFor="dataVencimento" className="block text-sm font-medium text-navy-200 mb-2">
                  Data de Vencimento
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <CalendarDays className="h-5 w-5 text-navy-400" />
                  </div>
                  <input
                    type="date"
                    id="dataVencimento"
                    {...register('dataVencimento', { required: 'Data de vencimento é obrigatória' })}
                    className="block w-full pl-10 pr-3 py-2 bg-navy-700 border border-navy-600 rounded-md shadow-sm text-white focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                  />
                </div>
                {errors.dataVencimento && (
                  <p className="mt-1 text-sm text-red-400">{errors.dataVencimento.message}</p>
                )}
              </div>
            </div>

            {/* Status e Data de Pagamento */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Status */}
              <div>
                <label htmlFor="status" className="block text-sm font-medium text-navy-200 mb-2">
                  Status
                </label>
                <select
                  id="status"
                  {...register('status', { required: 'Status é obrigatório' })}
                  className="w-full px-3 py-2 bg-navy-700 border border-navy-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                  style={{
                    backgroundColor: '#1e293b',
                    color: '#ffffff',
                    borderColor: '#475569'
                  }}
                >
                  {getStatusOptions(tipoSelecionado).map((status) => (
                    <option 
                      key={status.value} 
                      value={status.value} 
                      style={{ backgroundColor: '#1e293b', color: '#ffffff' }}
                    >
                      {status.label}
                    </option>
                  ))}
                </select>
                {errors.status && (
                  <p className="mt-1 text-sm text-red-400">{errors.status.message}</p>
                )}
              </div>

              {/* Data de Pagamento (condicional) */}
              {(statusSelecionado === 'pago' || statusSelecionado === 'recebido') && (
                <div>
                  <label htmlFor="dataPagamento" className="block text-sm font-medium text-navy-200 mb-2">
                    Data de Pagamento/Recebimento
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <CalendarDays className="h-5 w-5 text-navy-400" />
                    </div>
                    <input
                      type="date"
                      id="dataPagamento"
                      {...register('dataPagamento', { 
                        required: statusSelecionado === 'pago' || statusSelecionado === 'recebido' 
                          ? 'Data de pagamento é obrigatória quando status é pago/recebido' 
                          : false 
                      })}
                      className="block w-full pl-10 pr-3 py-2 bg-navy-700 border border-navy-600 rounded-md shadow-sm text-white focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                    />
                  </div>
                  {errors.dataPagamento && (
                    <p className="mt-1 text-sm text-red-400">{errors.dataPagamento.message}</p>
                  )}
                </div>
              )}
            </div>

            {/* Campos de Consolidação */}
            <div className="space-y-6 border-t border-navy-600 pt-6">
              <h4 className="text-lg font-medium text-white mb-4">Informações de Consolidação</h4>
              
              {/* Centro de Custo */}
              <div>
                <label htmlFor="centroCusto" className="block text-sm font-medium text-navy-200 mb-2">
                  Centro de Custo (opcional)
                </label>
                <input
                  type="text"
                  id="centroCusto"
                  {...register('centroCusto')}
                  className="w-full px-3 py-2 bg-navy-700 border border-navy-600 rounded-md text-white placeholder-navy-400 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                  placeholder="Ex: Vendas, Marketing, TI"
                />
              </div>

              {/* Fornecedor e Cliente */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label htmlFor="fornecedor" className="block text-sm font-medium text-navy-200 mb-2">
                    Fornecedor (opcional)
                  </label>
                  <input
                    type="text"
                    id="fornecedor"
                    {...register('fornecedor')}
                    className="w-full px-3 py-2 bg-navy-700 border border-navy-600 rounded-md text-white placeholder-navy-400 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                    placeholder="Nome do fornecedor"
                  />
                </div>
                <div>
                  <label htmlFor="cliente" className="block text-sm font-medium text-navy-200 mb-2">
                    Cliente (opcional)
                  </label>
                  <input
                    type="text"
                    id="cliente"
                    {...register('cliente')}
                    className="w-full px-3 py-2 bg-navy-700 border border-navy-600 rounded-md text-white placeholder-navy-400 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                    placeholder="Nome do cliente"
                  />
                </div>
              </div>

              {/* Forma de Pagamento */}
              <div>
                <label htmlFor="formaPagamento" className="block text-sm font-medium text-navy-200 mb-2">
                  Forma de Pagamento (opcional)
                </label>
                <select
                  id="formaPagamento"
                  {...register('formaPagamento')}
                  className="w-full px-3 py-2 bg-navy-700 border border-navy-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                  style={{
                    backgroundColor: '#1e293b',
                    color: '#ffffff',
                    borderColor: '#475569'
                  }}
                >
                  <option value="" className="bg-navy-700 text-white" style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>Selecione a forma de pagamento</option>
                  
                  {/* Formas de pagamento personalizadas */}
                  {formasPagamento.length > 0 && (
                    <optgroup label="Pagamento Personalizado" style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>
                      {formasPagamento.map(forma => (
                        <option 
                          key={forma.id} 
                          value={forma.id}
                          className="bg-navy-700 text-white" 
                          style={{ backgroundColor: '#1e293b', color: '#ffffff' }}
                        >
                          {forma.nome} {forma.instituicao && `(${forma.instituicao})`}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  
                  {/* Formas de pagamento padrão */}
                  <optgroup label="Pagamento Padrão" style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>
                    <option value="dinheiro" className="bg-navy-700 text-white" style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>Dinheiro</option>
                    <option value="cartao_debito" className="bg-navy-700 text-white" style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>Cartão de Débito</option>
                    <option value="cartao_credito" className="bg-navy-700 text-white" style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>Cartão de Crédito</option>
                    <option value="pix" className="bg-navy-700 text-white" style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>PIX</option>
                    <option value="ted" className="bg-navy-700 text-white" style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>TED</option>
                    <option value="doc" className="bg-navy-700 text-white" style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>DOC</option>
                    <option value="boleto" className="bg-navy-700 text-white" style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>Boleto</option>
                    <option value="cheque" className="bg-navy-700 text-white" style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>Cheque</option>
                    <option value="deposito" className="bg-navy-700 text-white" style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>Depósito</option>
                    <option value="outro" className="bg-navy-700 text-white" style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>Outro</option>
                  </optgroup>
                </select>
              </div>

              {/* Região e Filial */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label htmlFor="regiao" className="block text-sm font-medium text-navy-200 mb-2">
                    Região (opcional)
                  </label>
                  <select
                    id="regiao"
                    {...register('regiao')}
                    className="w-full px-3 py-2 bg-navy-700 border border-navy-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                    style={{
                      backgroundColor: '#1e293b',
                      color: '#ffffff',
                      borderColor: '#475569'
                    }}
                  >
                    <option value="" className="bg-navy-700 text-white" style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>Selecione a região</option>
                    <option value="Norte" className="bg-navy-700 text-white" style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>Norte</option>
                    <option value="Nordeste" className="bg-navy-700 text-white" style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>Nordeste</option>
                    <option value="Centro-Oeste" className="bg-navy-700 text-white" style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>Centro-Oeste</option>
                    <option value="Sudeste" className="bg-navy-700 text-white" style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>Sudeste</option>
                    <option value="Sul" className="bg-navy-700 text-white" style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>Sul</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="filial" className="block text-sm font-medium text-navy-200 mb-2">
                    Filial (opcional)
                  </label>
                  <select
                    id="filial"
                    {...register('filial')}
                    className="w-full px-3 py-2 bg-navy-700 border border-navy-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                    style={{
                      backgroundColor: '#1e293b',
                      color: '#ffffff',
                      borderColor: '#475569'
                    }}
                  >
                    <option value="" className="bg-navy-700 text-white" style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>Selecione a filial</option>
                    <option value="Matriz" className="bg-navy-700 text-white" style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>Matriz</option>
                    <option value="Filial SP" className="bg-navy-700 text-white" style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>Filial São Paulo</option>
                    <option value="Filial RJ" className="bg-navy-700 text-white" style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>Filial Rio de Janeiro</option>
                    <option value="Filial BH" className="bg-navy-700 text-white" style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>Filial Belo Horizonte</option>
                    <option value="Filial RS" className="bg-navy-700 text-white" style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>Filial Rio Grande do Sul</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Descrição */}
            <div>
              <label htmlFor="descricao" className="block text-sm font-medium text-navy-200 mb-2">
                Descrição
              </label>
              <div className="relative">
                <div className="absolute top-3 left-3 pointer-events-none">
                  <FileText className="h-5 w-5 text-navy-400" />
                </div>
                <input
                  type="text"
                  id="descricao"
                  {...register('descricao', { required: 'Descrição é obrigatória' })}
                  className="block w-full pl-10 pr-3 py-2 bg-navy-700 border border-navy-600 rounded-md shadow-sm text-white placeholder-navy-400 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                  placeholder="Descrição do lançamento"
                />
              </div>
              {errors.descricao && (
                <p className="mt-1 text-sm text-red-400">{errors.descricao.message}</p>
              )}
            </div>

            {/* Observações */}
            <div>
              <label htmlFor="observacoes" className="block text-sm font-medium text-navy-200 mb-2">
                Observações (opcional)
              </label>
              <textarea
                id="observacoes"
                rows={3}
                {...register('observacoes')}
                className="block w-full px-3 py-2 bg-navy-700 border border-navy-600 rounded-md shadow-sm text-white placeholder-navy-400 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                placeholder="Informações adicionais sobre o lançamento"
              />
            </div>

            {/* Botões */}
            <div className="flex justify-end space-x-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 border border-navy-600 rounded-md shadow-sm text-sm font-medium text-navy-300 bg-navy-700 hover:bg-navy-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={loading}
                className="px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {loading ? (
                  <div className="flex items-center">
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                    Salvando...
                  </div>
                ) : (
                  'Salvar Alterações'
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}