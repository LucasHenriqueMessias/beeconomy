'use client';

import { useState, useEffect } from 'react';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { useAuth } from '@/contexts/AuthContext';
import { 
  collection, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  query, 
  onSnapshot, 
  orderBy,
  Timestamp 
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { toast } from 'react-hot-toast';
import { Plus, Edit2, Trash2, Building2, User, DollarSign } from 'lucide-react';
import { CentroCusto } from '@/types';

export default function CentrosCustoManager() {
  const { user } = useAuth();
  const { activeWorkspace } = useWorkspace();
  const [centrosCusto, setCentrosCusto] = useState<CentroCusto[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingCentro, setEditingCentro] = useState<CentroCusto | null>(null);
  const [formData, setFormData] = useState({
    nome: '',
    descricao: '',
    responsavel: '',
    orcamento: '',
    ativo: true
  });

  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, `workspaces/${activeWorkspace?.id || 'null'}/centrosCusto`),
      orderBy('nome')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const centrosData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as CentroCusto[];

      setCentrosCusto(centrosData);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user, activeWorkspace]);

  const resetForm = () => {
    setFormData({
      nome: '',
      descricao: '',
      responsavel: '',
      orcamento: '',
      ativo: true
    });
    setEditingCentro(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    try {
      const data = {
        nome: formData.nome,
        descricao: formData.descricao,
        responsavel: formData.responsavel,
        orcamento: formData.orcamento ? parseFloat(formData.orcamento) : 0,
        ativo: formData.ativo,
        workspaceId: activeWorkspace?.id || '',
        updatedAt: Timestamp.now()
      };

      if (editingCentro) {
        await updateDoc(doc(db, `users/${user.uid}/centrosCusto`, editingCentro.id), data);
        toast.success('Centro de custo atualizado com sucesso!');
      } else {
        await addDoc(collection(db, `workspaces/${activeWorkspace?.id || 'null'}/centrosCusto`), {
          ...data,
          createdAt: Timestamp.now()
        });
        toast.success('Centro de custo criado com sucesso!');
      }

      setShowModal(false);
      resetForm();
    } catch (error) {
      console.error('Erro ao salvar centro de custo:', error);
      toast.error('Erro ao salvar centro de custo');
    }
  };

  const handleEdit = (centro: CentroCusto) => {
    setEditingCentro(centro);
    setFormData({
      nome: centro.nome,
      descricao: centro.descricao || '',
      responsavel: centro.responsavel || '',
      orcamento: centro.orcamento?.toString() || '',
      ativo: centro.ativo
    });
    setShowModal(true);
  };

  const handleDelete = async (id: string) => {
    if (!user) return;
    if (!window.confirm('Tem certeza que deseja excluir este centro de custo?')) return;

    try {
      await deleteDoc(doc(db, `users/${user.uid}/centrosCusto`, id));
      toast.success('Centro de custo excluído com sucesso!');
    } catch (error) {
      console.error('Erro ao excluir centro de custo:', error);
      toast.error('Erro ao excluir centro de custo');
    }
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
          <h2 className="text-2xl font-bold text-white">Centros de Custo</h2>
          <p className="text-navy-300">Gerencie departamentos, projetos e centros de custo</p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 transition-colors"
        >
          <Plus className="h-4 w-4" />
          Novo Centro de Custo
        </button>
      </div>

      {/* Lista de Centros de Custo */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {centrosCusto.map((centro) => (
          <div key={centro.id} className="bg-navy-800 rounded-lg p-6 border border-navy-600">
            <div className="flex justify-between items-start mb-4">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-primary-600 rounded-lg">
                  <Building2 className="h-5 w-5 text-white" />
                </div>
                <div>
                  <h3 className="font-semibold text-white">{centro.nome}</h3>
                  <span className={`inline-block px-2 py-1 text-xs rounded-full ${
                    centro.ativo 
                      ? 'bg-green-100 text-green-800' 
                      : 'bg-red-100 text-red-800'
                  }`}>
                    {centro.ativo ? 'Ativo' : 'Inativo'}
                  </span>
                </div>
              </div>
              <div className="flex gap-1">
                <button
                  onClick={() => handleEdit(centro)}
                  className="p-1 text-navy-400 hover:text-primary-400 transition-colors"
                >
                  <Edit2 className="h-4 w-4" />
                </button>
                <button
                  onClick={() => handleDelete(centro.id)}
                  className="p-1 text-navy-400 hover:text-red-400 transition-colors"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {centro.descricao && (
                <p className="text-sm text-navy-300">{centro.descricao}</p>
              )}
              
              {centro.responsavel && (
                <div className="flex items-center gap-2 text-sm text-navy-300">
                  <User className="h-4 w-4" />
                  <span>{centro.responsavel}</span>
                </div>
              )}

              {centro.orcamento && centro.orcamento > 0 && (
                <div className="flex items-center gap-2 text-sm text-navy-300">
                  <DollarSign className="h-4 w-4" />
                  <span>Orçamento: R$ {centro.orcamento.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                </div>
              )}
            </div>
          </div>
        ))}

        {centrosCusto.length === 0 && (
          <div className="col-span-full text-center py-12">
            <Building2 className="h-12 w-12 text-navy-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-white mb-2">Nenhum centro de custo encontrado</h3>
            <p className="text-navy-300 mb-4">Crie seu primeiro centro de custo para organizar seus gastos</p>
            <button
              onClick={() => setShowModal(true)}
              className="px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 transition-colors"
            >
              Criar Centro de Custo
            </button>
          </div>
        )}
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-navy-800 rounded-lg p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold text-white mb-4">
              {editingCentro ? 'Editar Centro de Custo' : 'Novo Centro de Custo'}
            </h3>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-navy-300 mb-2">
                  Nome *
                </label>
                <input
                  type="text"
                  value={formData.nome}
                  onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                  className="w-full px-3 py-2 bg-navy-700 border border-navy-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
                  placeholder="Ex: Marketing, TI, Projeto X"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-navy-300 mb-2">
                  Descrição
                </label>
                <textarea
                  value={formData.descricao}
                  onChange={(e) => setFormData({ ...formData, descricao: e.target.value })}
                  className="w-full px-3 py-2 bg-navy-700 border border-navy-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
                  placeholder="Descrição do centro de custo"
                  rows={2}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-navy-300 mb-2">
                  Responsável
                </label>
                <input
                  type="text"
                  value={formData.responsavel}
                  onChange={(e) => setFormData({ ...formData, responsavel: e.target.value })}
                  className="w-full px-3 py-2 bg-navy-700 border border-navy-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
                  placeholder="Nome do responsável"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-navy-300 mb-2">
                  Orçamento (R$)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={formData.orcamento}
                  onChange={(e) => setFormData({ ...formData, orcamento: e.target.value })}
                  className="w-full px-3 py-2 bg-navy-700 border border-navy-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
                  placeholder="0.00"
                />
              </div>

              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="ativo"
                  checked={formData.ativo}
                  onChange={(e) => setFormData({ ...formData, ativo: e.target.checked })}
                  className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-navy-600 rounded"
                />
                <label htmlFor="ativo" className="ml-2 block text-sm text-navy-300">
                  Centro de custo ativo
                </label>
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowModal(false);
                    resetForm();
                  }}
                  className="flex-1 px-4 py-2 text-navy-300 border border-navy-600 rounded-md hover:bg-navy-700 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 transition-colors"
                >
                  {editingCentro ? 'Atualizar' : 'Criar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}