'use client';

import { useState, useEffect } from 'react';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { useAuth } from '@/contexts/AuthContext';
import { collection, query, orderBy, onSnapshot, deleteDoc, doc, where, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { toast } from 'react-hot-toast';
import EditLancamentoModal from './EditLancamentoModal';
import ViewLancamentoModal from './ViewLancamentoModal';
import ActionDropdown from './ActionDropdown';
import { 
  Search, 
  Filter, 
  Edit2, 
  Trash2, 
  Calendar,
  DollarSign,
  Tag,
  ArrowUpDown,
  Eye,
  MoreVertical
} from 'lucide-react';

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
  dataCompetencia: string | any;
  dataVencimento: string | any;
  dataPagamento?: string | any; // Nova: data efetiva do pagamento/recebimento
  dataCriacao?: any;
  createdAt?: any;
  status?: 'pendente' | 'pago' | 'recebido' | 'vencido' | 'cancelado' | 'quitado'; // Atualizado com mais opções
  userId?: string;
  regimeTipo?: 'competencia' | 'caixa'; // Novo: identifica o regime contábil
}

interface Categoria {
  id: string;
  nome: string;
  tipo: 'entrada' | 'saida';
  classificacao: string;
  sigla?: string;
  ativa: boolean;
}

export default function LancamentosList() {
  const { user } = useAuth();
  const { activeWorkspace } = useWorkspace();
  const [lancamentos, setLancamentos] = useState<Lancamento[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filtroTipo, setFiltroTipo] = useState<'todos' | 'entrada' | 'saida'>('todos');
  const [filtroCategoria, setFiltroCategoria] = useState('');
  const [filtroDataInicio, setFiltroDataInicio] = useState('');
  const [filtroDataFim, setFiltroDataFim] = useState('');
  const [ordenacao, setOrdenacao] = useState<'data' | 'valor' | 'descricao'>('data');
  const [ordemCrescente, setOrdemCrescente] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [selectedLancamento, setSelectedLancamento] = useState<string | null>(null);
  const [editingLancamento, setEditingLancamento] = useState<Lancamento | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [viewingLancamento, setViewingLancamento] = useState<Lancamento | null>(null);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);

  useEffect(() => {
    if (!user) return;

    let categoriasCache: Categoria[] = [];

    // Buscar categorias
    const categoriasRef = collection(db, 'workspaces', activeWorkspace?.id || 'null', 'categorias');
    // Removendo orderBy composto para evitar necessidade de índice
    const categoriasQuery = query(categoriasRef);
    const unsubscribeCategorias = onSnapshot(categoriasQuery, (snapshot) => {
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
      
      categoriasCache = categoriasOrdenadas;
      setCategorias(categoriasOrdenadas);
    });

    // Buscar lançamentos
    const lancamentosRef = collection(db, 'workspaces', activeWorkspace?.id || 'null', 'lancamentos');
    const q = query(lancamentosRef, orderBy('createdAt', 'desc'));
    
    const unsubscribeLancamentos = onSnapshot(q, (snapshot) => {
      console.log('Snapshot docs:', snapshot.docs.length);
      const lancamentosData = snapshot.docs.map(doc => {
        const data = doc.data();
        console.log('Documento raw:', data);
        
        // Buscar categoria por nome ou ID
        let categoriaNome = data.categoria || 'Categoria não encontrada';
        if (data.categoriaId) {
          const categoria = categoriasCache.find((cat: any) => cat.id === data.categoriaId);
          categoriaNome = categoria?.nome || categoriaNome;
        }
        
        // Converter timestamps do Firebase para strings de data
        const formatarDataFirebase = (timestamp: any) => {
          if (!timestamp) return new Date().toISOString().split('T')[0];
          
          if (timestamp.toDate) {
            return timestamp.toDate().toISOString().split('T')[0];
          }
          
          if (timestamp.seconds) {
            return new Date(timestamp.seconds * 1000).toISOString().split('T')[0];
          }
          
          return timestamp;
        };

        return {
          id: doc.id,
          tipo: data.tipo,
          valor: data.valor,
          categoria: categoriaNome,
          categoriaId: data.categoriaId || data.categoria,
          descricao: data.descricao,
          observacoes: data.observacoes,
          dataCompetencia: formatarDataFirebase(data.dataCompetencia),
          dataVencimento: formatarDataFirebase(data.dataVencimento),
          dataCriacao: data.dataCriacao || data.createdAt,
          status: data.status,
          userId: data.userId
        };
      }) as Lancamento[];
      
      console.log('Lançamentos processados:', lancamentosData);
      setLancamentos(lancamentosData);
      setLoading(false);
    }, (error) => {
      console.error('Erro ao buscar lançamentos:', error);
      setLoading(false);
    });

    return () => {
      unsubscribeCategorias();
      unsubscribeLancamentos();
    };
  }, [user, activeWorkspace]);

  const handleView = (lancamento: Lancamento) => {
    setViewingLancamento(lancamento);
    setIsViewModalOpen(true);
  };

  const handleCloseViewModal = () => {
    setIsViewModalOpen(false);
    setViewingLancamento(null);
  };

  const handleEdit = (lancamento: Lancamento) => {
    setEditingLancamento(lancamento);
    setIsEditModalOpen(true);
  };

  const handleCloseEditModal = () => {
    setIsEditModalOpen(false);
    setEditingLancamento(null);
  };

  const handleSaveEdit = () => {
    // O modal já atualiza os dados via Firebase
    // Apenas fechamos o modal aqui
    handleCloseEditModal();
  };

  const handleDelete = async (id: string) => {
    if (!user) return;
    
    const confirmDelete = window.confirm('Tem certeza que deseja excluir este lançamento?');
    if (!confirmDelete) return;

    try {
      await deleteDoc(doc(db, 'users', user.uid, 'lancamentos', id));
      toast.success('Lançamento excluído com sucesso!');
    } catch (error) {
      console.error('Erro ao excluir lançamento:', error);
      toast.error('Erro ao excluir lançamento');
    }
  };

  const formatarValor = (valor: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    }).format(valor);
  };

  const formatarData = (data: string) => {
    return new Date(data).toLocaleDateString('pt-BR');
  };

  const filtrarLancamentos = () => {
    let lancamentosFiltrados = [...lancamentos];

    // Filtro por busca
    if (searchTerm) {
      lancamentosFiltrados = lancamentosFiltrados.filter(lancamento =>
        lancamento.descricao.toLowerCase().includes(searchTerm.toLowerCase()) ||
        lancamento.categoria.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (lancamento.observacoes && lancamento.observacoes.toLowerCase().includes(searchTerm.toLowerCase()))
      );
    }

    // Filtro por tipo
    if (filtroTipo !== 'todos') {
      lancamentosFiltrados = lancamentosFiltrados.filter(lancamento =>
        lancamento.tipo === filtroTipo
      );
    }

    // Filtro por categoria
    if (filtroCategoria) {
      lancamentosFiltrados = lancamentosFiltrados.filter(lancamento =>
        lancamento.categoriaId === filtroCategoria
      );
    }

    // Filtro por data
    if (filtroDataInicio) {
      lancamentosFiltrados = lancamentosFiltrados.filter(lancamento =>
        lancamento.dataCompetencia >= filtroDataInicio
      );
    }

    if (filtroDataFim) {
      lancamentosFiltrados = lancamentosFiltrados.filter(lancamento =>
        lancamento.dataCompetencia <= filtroDataFim
      );
    }

    // Ordenação
    lancamentosFiltrados.sort((a, b) => {
      let aValue, bValue;

      switch (ordenacao) {
        case 'valor':
          aValue = a.valor;
          bValue = b.valor;
          break;
        case 'descricao':
          aValue = a.descricao.toLowerCase();
          bValue = b.descricao.toLowerCase();
          break;
        case 'data':
        default:
          aValue = new Date(a.dataCompetencia);
          bValue = new Date(b.dataCompetencia);
          break;
      }

      if (aValue < bValue) return ordemCrescente ? -1 : 1;
      if (aValue > bValue) return ordemCrescente ? 1 : -1;
      return 0;
    });

    return lancamentosFiltrados;
  };

  const limparFiltros = () => {
    setSearchTerm('');
    setFiltroTipo('todos');
    setFiltroCategoria('');
    setFiltroDataInicio('');
    setFiltroDataFim('');
  };

  const lancamentosFiltrados = filtrarLancamentos();
  const totalEntradas = lancamentosFiltrados
    .filter(l => l.tipo === 'entrada')
    .reduce((acc, l) => acc + l.valor, 0);
  const totalSaidas = lancamentosFiltrados
    .filter(l => l.tipo === 'saida')
    .reduce((acc, l) => acc + l.valor, 0);
  const saldo = totalEntradas - totalSaidas;

  if (loading) {
    return (
      <div className="bg-navy-800 rounded-lg p-6">
        <div className="flex items-center justify-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500"></div>
          <span className="ml-2 text-navy-300">Carregando lançamentos...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Resumo */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-green-900/30 border border-green-700/50 rounded-lg p-4">
          <div className="flex items-center">
            <div className="p-2 bg-green-900/50 rounded-full">
              <DollarSign className="h-5 w-5 text-green-400" />
            </div>
            <div className="ml-3">
              <p className="text-sm text-green-300">Total Entradas</p>
              <p className="text-lg font-semibold text-green-400">{formatarValor(totalEntradas)}</p>
            </div>
          </div>
        </div>

        <div className="bg-red-900/30 border border-red-700/50 rounded-lg p-4">
          <div className="flex items-center">
            <div className="p-2 bg-red-900/50 rounded-full">
              <DollarSign className="h-5 w-5 text-red-400" />
            </div>
            <div className="ml-3">
              <p className="text-sm text-red-300">Total Saídas</p>
              <p className="text-lg font-semibold text-red-400">{formatarValor(totalSaidas)}</p>
            </div>
          </div>
        </div>

        <div className={`border rounded-lg p-4 ${
          saldo >= 0 
            ? 'bg-blue-900/30 border-blue-700/50' 
            : 'bg-red-900/30 border-red-700/50'
        }`}>
          <div className="flex items-center">
            <div className={`p-2 rounded-full ${
              saldo >= 0 ? 'bg-blue-900/50' : 'bg-red-900/50'
            }`}>
              <DollarSign className={`h-5 w-5 ${
                saldo >= 0 ? 'text-blue-400' : 'text-red-400'
              }`} />
            </div>
            <div className="ml-3">
              <p className={`text-sm ${
                saldo >= 0 ? 'text-blue-300' : 'text-red-300'
              }`}>Saldo</p>
              <p className={`text-lg font-semibold ${
                saldo >= 0 ? 'text-blue-400' : 'text-red-400'
              }`}>{formatarValor(saldo)}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Filtros e Busca */}
      <div className="bg-navy-800 rounded-lg p-4 space-y-4">
        <div className="flex flex-col md:flex-row gap-4">
          {/* Busca */}
          <div className="flex-1">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-navy-400" />
              <input
                type="text"
                placeholder="Buscar por descrição, categoria ou observações..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-3 py-2 bg-navy-700 border border-navy-600 rounded-md text-white placeholder-navy-400 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
              />
            </div>
          </div>

          {/* Botões de ação */}
          <div className="flex gap-2">
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={`px-3 py-2 rounded-md border transition-colors ${
                showFilters
                  ? 'bg-primary-600 border-primary-600 text-white'
                  : 'bg-navy-700 border-navy-600 text-navy-300 hover:bg-navy-600'
              }`}
            >
              <Filter className="h-4 w-4" />
            </button>
            
            <button
              onClick={() => {
                setOrdemCrescente(!ordemCrescente);
              }}
              className="px-3 py-2 bg-navy-700 border border-navy-600 text-navy-300 rounded-md hover:bg-navy-600 transition-colors"
            >
              <ArrowUpDown className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Filtros Avançados */}
        {showFilters && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-navy-700">
            <div>
              <label className="block text-sm font-medium text-navy-300 mb-1">Tipo</label>
              <select
                value={filtroTipo}
                onChange={(e) => setFiltroTipo(e.target.value as any)}
                className="w-full px-3 py-2 bg-navy-700 border border-navy-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
                style={{
                  backgroundColor: '#1e293b',
                  color: '#ffffff',
                  borderColor: '#475569'
                }}
              >
                <option value="todos" style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>Todos</option>
                <option value="entrada" style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>Entradas</option>
                <option value="saida" style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>Saídas</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-navy-300 mb-1">Categoria</label>
              <select
                value={filtroCategoria}
                onChange={(e) => setFiltroCategoria(e.target.value)}
                className="w-full px-3 py-2 bg-navy-700 border border-navy-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
                style={{
                  backgroundColor: '#1e293b',
                  color: '#ffffff',
                  borderColor: '#475569'
                }}
              >
                <option value="" style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>Todas</option>
                {categorias.map((categoria) => (
                  <option key={categoria.id} value={categoria.id} style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>
                    {categoria.nome}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-navy-300 mb-1">Data Início</label>
              <input
                type="date"
                value={filtroDataInicio}
                onChange={(e) => setFiltroDataInicio(e.target.value)}
                className="w-full px-3 py-2 bg-navy-700 border border-navy-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-navy-300 mb-1">Data Fim</label>
              <input
                type="date"
                value={filtroDataFim}
                onChange={(e) => setFiltroDataFim(e.target.value)}
                className="w-full px-3 py-2 bg-navy-700 border border-navy-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>

            <div className="md:col-span-2 lg:col-span-4">
              <div className="flex gap-2">
                <button
                  onClick={limparFiltros}
                  className="px-4 py-2 bg-navy-700 border border-navy-600 text-navy-300 rounded-md hover:bg-navy-600 transition-colors"
                >
                  Limpar Filtros
                </button>

                <select
                  value={ordenacao}
                  onChange={(e) => setOrdenacao(e.target.value as any)}
                  className="px-3 py-2 bg-navy-700 border border-navy-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
                  style={{
                    backgroundColor: '#1e293b',
                    color: '#ffffff',
                    borderColor: '#475569'
                  }}
                >
                  <option value="data" style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>Ordenar por Data</option>
                  <option value="valor" style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>Ordenar por Valor</option>
                  <option value="descricao" style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>Ordenar por Descrição</option>
                </select>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Lista de Lançamentos */}
      <div className="bg-navy-800 rounded-lg overflow-hidden">
        {lancamentosFiltrados.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-navy-400">Nenhum lançamento encontrado.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-navy-700">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-navy-300 uppercase tracking-wider">
                    Data
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-navy-300 uppercase tracking-wider">
                    Descrição
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-navy-300 uppercase tracking-wider">
                    Categoria
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-navy-300 uppercase tracking-wider">
                    Tipo
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-navy-300 uppercase tracking-wider">
                    Valor
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-navy-300 uppercase tracking-wider">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-700">
                {lancamentosFiltrados.map((lancamento) => (
                  <tr key={lancamento.id} className="hover:bg-navy-700/50 transition-colors">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <Calendar className="h-4 w-4 text-navy-400 mr-2" />
                        <div>
                          <div className="text-sm text-white">{formatarData(lancamento.dataCompetencia)}</div>
                          <div className="text-xs text-navy-400">Venc: {formatarData(lancamento.dataVencimento)}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div>
                        <div className="text-sm font-medium text-white">{lancamento.descricao}</div>
                        {lancamento.observacoes && (
                          <div className="text-xs text-navy-400 mt-1">{lancamento.observacoes}</div>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <Tag className="h-4 w-4 text-navy-400 mr-2" />
                        <span className="text-sm text-navy-200">{lancamento.categoria}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        lancamento.tipo === 'entrada'
                          ? 'bg-green-900/50 text-green-300 border border-green-700/50'
                          : 'bg-red-900/50 text-red-300 border border-red-700/50'
                      }`}>
                        {lancamento.tipo === 'entrada' ? 'Entrada' : 'Saída'}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`text-sm font-medium ${
                        lancamento.tipo === 'entrada' ? 'text-green-400' : 'text-red-400'
                      }`}>
                        {lancamento.tipo === 'entrada' ? '+' : '-'} {formatarValor(lancamento.valor)}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right">
                      {/* Ações em desktop */}
                      <div className="hidden md:flex items-center justify-end space-x-2">
                        <button
                          onClick={() => handleView(lancamento)}
                          className="p-1 text-navy-400 hover:text-blue-400 transition-colors"
                          title="Visualizar"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleEdit(lancamento)}
                          className="p-1 text-navy-400 hover:text-primary-400 transition-colors"
                          title="Editar"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(lancamento.id)}
                          className="p-1 text-navy-400 hover:text-red-400 transition-colors"
                          title="Excluir"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      
                      {/* Dropdown em mobile */}
                      <div className="md:hidden flex justify-end">
                        <ActionDropdown
                          onView={() => handleView(lancamento)}
                          onEdit={() => handleEdit(lancamento)}
                          onDelete={() => handleDelete(lancamento.id)}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Informações da listagem */}
      <div className="flex justify-between items-center text-sm text-navy-400">
        <span>
          Mostrando {lancamentosFiltrados.length} de {lancamentos.length} lançamentos
        </span>
        <span>
          {lancamentosFiltrados.length > 0 && (
            `Período: ${formatarData(lancamentosFiltrados[lancamentosFiltrados.length - 1]?.dataCompetencia)} a ${formatarData(lancamentosFiltrados[0]?.dataCompetencia)}`
          )}
        </span>
      </div>

      {/* Modal de Visualização */}
      {viewingLancamento && (
        <ViewLancamentoModal
          lancamento={viewingLancamento}
          isOpen={isViewModalOpen}
          onClose={handleCloseViewModal}
          onEdit={handleEdit}
          onDelete={handleDelete}
        />
      )}

      {/* Modal de Edição */}
      {editingLancamento && (
        <EditLancamentoModal
          lancamento={editingLancamento}
          isOpen={isEditModalOpen}
          onClose={handleCloseEditModal}
          onSave={handleSaveEdit}
        />
      )}
    </div>
  );
}