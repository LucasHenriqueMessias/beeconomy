'use client';

import { useState, useEffect } from 'react';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { useAuth } from '@/contexts/AuthContext';
import { collection, query, orderBy, onSnapshot, addDoc, deleteDoc, doc, updateDoc, Timestamp, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { toast } from 'react-hot-toast';
import { useForm } from 'react-hook-form';
import { criarCategoriasIniciais } from '@/lib/categorias-iniciais';
import { 
  Plus, 
  Edit2, 
  Trash2, 
  Save, 
  X,
  Tag,
  Search,
  Filter
} from 'lucide-react';

interface Categoria {
  id: string;
  nome: string;
  tipo: 'entrada' | 'saida';
  classificacao: string;
  sigla?: string;
  descricao?: string;
  ativa: boolean;
  dataCriacao: any;
}

interface CategoriaFormData {
  nome: string;
  tipo: 'entrada' | 'saida';
  classificacao: string;
  sigla?: string;
  descricao?: string;
}

const classificacoesEntrada = [
  'Receita Operacional',
  'Receita Financeira', 
  'Empréstimos Entrada',
  'Acertos',
  'Outras Receitas'
];

const classificacoesSaida = [
  'Despesa ADM',
  'Despesa Operacional',
  'Despesa Financeira',
  'Despesa RH',
  'Despesa Marketing',
  'Despesa Manutenção',
  'Despesa Venda',
  'CSP - Custo Serviço Prestado',
  'CMV - Custo Merc. Vendida',
  'Dedução Rec. Bruta',
  'Impostos',
  'Investimentos',
  'Empréstimo Saída',
  'Retirada Sócios',
  'Acertos'
];

export default function CategoriasManager() {
  const { user } = useAuth();
  const { activeWorkspace } = useWorkspace();
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filtroTipo, setFiltroTipo] = useState<'todos' | 'entrada' | 'saida'>('todos');

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors }
  } = useForm<CategoriaFormData>();

  const tipoSelecionado = watch('tipo');

  useEffect(() => {
    if (!user) return;

    const categoriasRef = collection(db, 'workspaces', activeWorkspace?.id || 'null', 'categorias');
    // Removendo orderBy composto para evitar necessidade de índice
    const q = query(categoriasRef);
    
    const unsubscribe = onSnapshot(q, async (snapshot) => {
      const categoriasData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Categoria[];
      
      // Ordenação no cliente para evitar índices complexos
      const categoriasOrdenadas = categoriasData.sort((a, b) => {
        // Primeiro por tipo
        if (a.tipo !== b.tipo) {
          return a.tipo === 'entrada' ? -1 : 1;
        }
        // Depois por nome
        return a.nome.localeCompare(b.nome);
      });
      
      // Se não houver categorias, criar as iniciais
      if (categoriasData.length === 0) {
        try {
          await criarCategoriasIniciais(user.uid);
          toast.success('Categorias iniciais criadas automaticamente!', {
            duration: 3000,
            icon: '✨'
          });
        } catch (error) {
          console.error('Erro ao criar categorias iniciais:', error);
        }
      } else {
        setCategorias(categoriasOrdenadas);
        setLoading(false);
      }
    }, (error) => {
      console.error('Erro ao buscar categorias:', error);
      setLoading(false);
    });

    return unsubscribe;
  }, [user, activeWorkspace]);

  const onSubmit = async (data: CategoriaFormData) => {
    if (!user) return;

    try {
      if (editingId) {
        // Editar categoria existente
        const docRef = doc(db, 'users', user.uid, 'categorias', editingId);
        await updateDoc(docRef, {
          ...data,
          dataAtualizacao: Timestamp.now()
        });
        toast.success('Categoria atualizada com sucesso!');
        setEditingId(null);
      } else {
        // Criar nova categoria
        await addDoc(collection(db, 'workspaces', activeWorkspace?.id || 'null', 'categorias'), {
          ...data,
          ativa: true,
          dataCriacao: Timestamp.now(),
          dataAtualizacao: Timestamp.now()
        });
        toast.success('Categoria criada com sucesso!');
      }
      
      reset();
      setShowForm(false);
    } catch (error) {
      console.error('Erro ao salvar categoria:', error);
      toast.error('Erro ao salvar categoria. Tente novamente.');
    }
  };

  const handleEdit = (categoria: Categoria) => {
    reset({
      nome: categoria.nome,
      tipo: categoria.tipo,
      classificacao: categoria.classificacao,
      sigla: categoria.sigla || '',
      descricao: categoria.descricao || ''
    });
    setEditingId(categoria.id);
    setShowForm(true);
  };

  const handleDelete = async (id: string) => {
    if (!user) return;
    
    const confirmDelete = window.confirm('Tem certeza que deseja excluir esta categoria?');
    if (!confirmDelete) return;

    try {
      await deleteDoc(doc(db, 'users', user.uid, 'categorias', id));
      toast.success('Categoria excluída com sucesso!');
    } catch (error) {
      console.error('Erro ao excluir categoria:', error);
      toast.error('Erro ao excluir categoria');
    }
  };

  const handleCancel = () => {
    reset();
    setEditingId(null);
    setShowForm(false);
  };

  const filtrarCategorias = () => {
    let categoriasFiltradas = [...categorias];

    if (searchTerm) {
      categoriasFiltradas = categoriasFiltradas.filter(categoria =>
        categoria.nome.toLowerCase().includes(searchTerm.toLowerCase()) ||
        categoria.classificacao.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (categoria.sigla && categoria.sigla.toLowerCase().includes(searchTerm.toLowerCase()))
      );
    }

    if (filtroTipo !== 'todos') {
      categoriasFiltradas = categoriasFiltradas.filter(categoria =>
        categoria.tipo === filtroTipo
      );
    }

    return categoriasFiltradas;
  };

  const categoriasFiltradas = filtrarCategorias();
  const categoriasEntrada = categoriasFiltradas.filter(cat => cat.tipo === 'entrada');
  const categoriasSaida = categoriasFiltradas.filter(cat => cat.tipo === 'saida');

  if (loading) {
    return (
      <div className="bg-navy-800 rounded-lg p-6">
        <div className="flex items-center justify-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500"></div>
          <span className="ml-2 text-navy-300">Carregando categorias...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Controles */}
      <div className="bg-navy-800 rounded-lg p-4 space-y-4">
        <div className="flex flex-col md:flex-row gap-4 justify-between">
          {/* Busca */}
          <div className="flex-1">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-navy-400" />
              <input
                type="text"
                placeholder="Buscar por nome, classificação ou sigla..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-3 py-2 bg-navy-700 border border-navy-600 rounded-md text-white placeholder-navy-400 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
              />
            </div>
          </div>

          {/* Filtros e Ações */}
          <div className="flex gap-2">
            <select
              value={filtroTipo}
              onChange={(e) => setFiltroTipo(e.target.value as any)}
              className="px-3 py-2 bg-navy-700 border border-navy-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
              style={{
                backgroundColor: '#1e293b',
                color: '#ffffff',
                borderColor: '#475569'
              }}
            >
              <option value="todos" style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>Todos os Tipos</option>
              <option value="entrada" style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>Entradas</option>
              <option value="saida" style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>Saídas</option>
            </select>

            <button
              onClick={() => setShowForm(true)}
              className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors flex items-center gap-2"
            >
              <Plus className="h-4 w-4" />
              Nova Categoria
            </button>
          </div>
        </div>
      </div>

      {/* Formulário */}
      {showForm && (
        <div className="bg-navy-800 rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-medium text-white">
              {editingId ? 'Editar Categoria' : 'Nova Categoria'}
            </h3>
            <button
              onClick={handleCancel}
              className="p-2 text-navy-400 hover:text-white transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Nome */}
              <div>
                <label className="block text-sm font-medium text-navy-200 mb-2">
                  Nome da Categoria *
                </label>
                <input
                  type="text"
                  {...register('nome', { required: 'Nome é obrigatório' })}
                  className="w-full px-3 py-2 bg-navy-700 border border-navy-600 rounded-md text-white placeholder-navy-400 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                  placeholder="Ex: Energia Elétrica"
                />
                {errors.nome && (
                  <p className="mt-1 text-sm text-red-400">{errors.nome.message}</p>
                )}
              </div>

              {/* Tipo */}
              <div>
                <label className="block text-sm font-medium text-navy-200 mb-2">
                  Tipo *
                </label>
                <select
                  {...register('tipo', { required: 'Tipo é obrigatório' })}
                  className="w-full px-3 py-2 bg-navy-700 border border-navy-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                  style={{
                    backgroundColor: '#1e293b',
                    color: '#ffffff',
                    borderColor: '#475569'
                  }}
                >
                  <option value="" style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>Selecione o tipo</option>
                  <option value="entrada" style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>Entrada / Crédito</option>
                  <option value="saida" style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>Saída / Débito</option>
                </select>
                {errors.tipo && (
                  <p className="mt-1 text-sm text-red-400">{errors.tipo.message}</p>
                )}
              </div>

              {/* Classificação */}
              <div>
                <label className="block text-sm font-medium text-navy-200 mb-2">
                  Classificação *
                </label>
                <select
                  {...register('classificacao', { required: 'Classificação é obrigatória' })}
                  className="w-full px-3 py-2 bg-navy-700 border border-navy-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                  style={{
                    backgroundColor: '#1e293b',
                    color: '#ffffff',
                    borderColor: '#475569'
                  }}
                >
                  <option value="" style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>Selecione a classificação</option>
                  {tipoSelecionado === 'entrada' && 
                    classificacoesEntrada.map(classificacao => (
                      <option key={classificacao} value={classificacao} style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>{classificacao}</option>
                    ))
                  }
                  {tipoSelecionado === 'saida' && 
                    classificacoesSaida.map(classificacao => (
                      <option key={classificacao} value={classificacao} style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>{classificacao}</option>
                    ))
                  }
                </select>
                {errors.classificacao && (
                  <p className="mt-1 text-sm text-red-400">{errors.classificacao.message}</p>
                )}
              </div>

              {/* Sigla */}
              <div>
                <label className="block text-sm font-medium text-navy-200 mb-2">
                  Sigla (opcional)
                </label>
                <input
                  type="text"
                  {...register('sigla')}
                  className="w-full px-3 py-2 bg-navy-700 border border-navy-600 rounded-md text-white placeholder-navy-400 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                  placeholder="Ex: REC, ADM, FIN"
                  maxLength={5}
                />
              </div>
            </div>

            {/* Descrição */}
            <div>
              <label className="block text-sm font-medium text-navy-200 mb-2">
                Descrição (opcional)
              </label>
              <textarea
                {...register('descricao')}
                rows={2}
                className="w-full px-3 py-2 bg-navy-700 border border-navy-600 rounded-md text-white placeholder-navy-400 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                placeholder="Descrição adicional da categoria"
              />
            </div>

            {/* Botões */}
            <div className="flex justify-end space-x-3">
              <button
                type="button"
                onClick={handleCancel}
                className="px-4 py-2 border border-navy-600 rounded-md text-navy-300 hover:bg-navy-700 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 transition-colors flex items-center gap-2"
              >
                <Save className="h-4 w-4" />
                {editingId ? 'Atualizar' : 'Criar'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Lista de Categorias */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Entradas */}
        <div className="bg-navy-800 rounded-lg">
          <div className="bg-green-900/30 border border-green-700/50 rounded-t-lg px-6 py-4">
            <h3 className="text-lg font-semibold text-green-300 flex items-center gap-2">
              <Tag className="h-5 w-5" />
              ENTRADAS / CRÉDITO ({categoriasEntrada.length})
            </h3>
          </div>
          
          <div className="p-6">
            {categoriasEntrada.length === 0 ? (
              <p className="text-navy-400 text-center py-4">Nenhuma categoria de entrada encontrada.</p>
            ) : (
              <div className="space-y-3">
                {categoriasEntrada.map((categoria, index) => (
                  <div key={categoria.id} className="flex items-center justify-between p-3 bg-navy-700 rounded-lg hover:bg-navy-600 transition-colors">
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-navy-400 text-sm font-mono w-6">{index + 1}</span>
                        <span className="text-white font-medium">{categoria.nome}</span>
                        {categoria.sigla && (
                          <span className="px-2 py-1 bg-green-900/50 text-green-300 text-xs rounded-full border border-green-700/50">
                            {categoria.sigla}
                          </span>
                        )}
                      </div>
                      <p className="text-navy-300 text-sm ml-8">{categoria.classificacao}</p>
                    </div>
                    <div className="flex items-center space-x-2">
                      <button
                        onClick={() => handleEdit(categoria)}
                        className="p-1 text-navy-400 hover:text-primary-400 transition-colors"
                        title="Editar"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(categoria.id)}
                        className="p-1 text-navy-400 hover:text-red-400 transition-colors"
                        title="Excluir"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Saídas */}
        <div className="bg-navy-800 rounded-lg">
          <div className="bg-red-900/30 border border-red-700/50 rounded-t-lg px-6 py-4">
            <h3 className="text-lg font-semibold text-red-300 flex items-center gap-2">
              <Tag className="h-5 w-5" />
              SAÍDAS / DÉBITO ({categoriasSaida.length})
            </h3>
          </div>
          
          <div className="p-6">
            {categoriasSaida.length === 0 ? (
              <p className="text-navy-400 text-center py-4">Nenhuma categoria de saída encontrada.</p>
            ) : (
              <div className="space-y-3">
                {categoriasSaida.map((categoria, index) => (
                  <div key={categoria.id} className="flex items-center justify-between p-3 bg-navy-700 rounded-lg hover:bg-navy-600 transition-colors">
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-navy-400 text-sm font-mono w-6">{index + 1}</span>
                        <span className="text-white font-medium">{categoria.nome}</span>
                        {categoria.sigla && (
                          <span className="px-2 py-1 bg-red-900/50 text-red-300 text-xs rounded-full border border-red-700/50">
                            {categoria.sigla}
                          </span>
                        )}
                      </div>
                      <p className="text-navy-300 text-sm ml-8">{categoria.classificacao}</p>
                    </div>
                    <div className="flex items-center space-x-2">
                      <button
                        onClick={() => handleEdit(categoria)}
                        className="p-1 text-navy-400 hover:text-primary-400 transition-colors"
                        title="Editar"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(categoria.id)}
                        className="p-1 text-navy-400 hover:text-red-400 transition-colors"
                        title="Excluir"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Resumo */}
      <div className="bg-navy-800 rounded-lg p-4">
        <div className="flex justify-between items-center text-sm text-navy-400">
          <span>
            Total: {categorias.length} categorias ({categoriasEntrada.length} entradas, {categoriasSaida.length} saídas)
          </span>
          {searchTerm && (
            <span>
              Filtrando: {categoriasFiltradas.length} resultados
            </span>
          )}
        </div>
      </div>
    </div>
  );
}