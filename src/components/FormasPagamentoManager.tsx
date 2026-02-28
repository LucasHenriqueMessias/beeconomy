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
import { Plus, Edit2, Trash2, CreditCard, X } from 'lucide-react';

interface FormaPagamento {
  id: string;
  nome: string;
  tipo: 'dinheiro' | 'pix' | 'cartao_debito' | 'cartao_credito' | 'boleto' | 'transferencia' | 'outro';
  instituicao?: string; // Ex: Nubank, PagBank, Banco do Brasil
  detalhes?: string;
  ativo: boolean;
  userId: string;
  createdAt: Date;
  updatedAt: Date;
}

const tiposFormaPagamento = [
  { value: 'dinheiro', label: 'Dinheiro' },
  { value: 'pix', label: 'PIX' },
  { value: 'cartao_debito', label: 'Cartão de Débito' },
  { value: 'cartao_credito', label: 'Cartão de Crédito' },
  { value: 'boleto', label: 'Boleto' },
  { value: 'transferencia', label: 'Transferência' },
  { value: 'outro', label: 'Outro' }
];

export default function FormasPagamentoManager() {
  const { user } = useAuth();
  const { activeWorkspace } = useWorkspace();
  const [formasPagamento, setFormasPagamento] = useState<FormaPagamento[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingForma, setEditingForma] = useState<FormaPagamento | null>(null);
  const [formData, setFormData] = useState({
    nome: '',
    tipo: 'cartao_debito' as const,
    instituicao: '',
    detalhes: '',
    ativo: true
  });

  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, `workspaces/${activeWorkspace?.id || 'null'}/formasPagamento`),
      orderBy('nome')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const formasData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as FormaPagamento[];

      setFormasPagamento(formasData);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user, activeWorkspace]);

  const resetForm = () => {
    setFormData({
      nome: '',
      tipo: 'cartao_debito',
      instituicao: '',
      detalhes: '',
      ativo: true
    });
    setEditingForma(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    try {
      const data = {
        nome: formData.nome,
        tipo: formData.tipo,
        instituicao: formData.instituicao || null,
        detalhes: formData.detalhes || null,
        ativo: formData.ativo,
        workspaceId: activeWorkspace?.id || '',
        updatedAt: Timestamp.now()
      };

      if (editingForma) {
        await updateDoc(doc(db, `users/${user.uid}/formasPagamento`, editingForma.id), data);
        toast.success('Forma de pagamento atualizada com sucesso!');
      } else {
        await addDoc(collection(db, `workspaces/${activeWorkspace?.id || 'null'}/formasPagamento`), {
          ...data,
          createdAt: Timestamp.now()
        });
        toast.success('Forma de pagamento criada com sucesso!');
      }

      setShowModal(false);
      resetForm();
    } catch (error) {
      console.error('Erro ao salvar forma de pagamento:', error);
      toast.error('Erro ao salvar forma de pagamento');
    }
  };

  const handleEdit = (forma: FormaPagamento) => {
    setEditingForma(forma);
    setFormData({
      nome: forma.nome,
      tipo: forma.tipo,
      instituicao: forma.instituicao || '',
      detalhes: forma.detalhes || '',
      ativo: forma.ativo
    });
    setShowModal(true);
  };

  const handleDelete = async (id: string) => {
    if (!user || !confirm('Tem certeza que deseja excluir esta forma de pagamento?')) return;

    try {
      await deleteDoc(doc(db, `users/${user.uid}/formasPagamento`, id));
      toast.success('Forma de pagamento excluída com sucesso!');
    } catch (error) {
      console.error('Erro ao excluir forma de pagamento:', error);
      toast.error('Erro ao excluir forma de pagamento');
    }
  };

  const getIconByTipo = (tipo: string) => {
    switch (tipo) {
      case 'dinheiro': return '💵';
      case 'pix': return '📱';
      case 'cartao_debito': return '💳';
      case 'cartao_credito': return '💳';
      case 'boleto': return '🧾';
      case 'transferencia': return '🏦';
      default: return '💰';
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
          <h2 className="text-2xl font-bold text-white">Formas de Pagamento</h2>
          <p className="text-navy-300">Gerencie suas formas de pagamento personalizadas</p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 transition-colors"
        >
          <Plus className="h-4 w-4 mr-2" />
          Nova Forma
        </button>
      </div>

      {/* Lista de Formas de Pagamento */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {formasPagamento.map((forma) => (
          <div key={forma.id} className="bg-navy-800 rounded-lg p-4 border border-navy-600">
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center">
                <span className="text-2xl mr-3">{getIconByTipo(forma.tipo)}</span>
                <div>
                  <h3 className="text-white font-medium">{forma.nome}</h3>
                  {forma.instituicao && (
                    <p className="text-navy-300 text-sm">{forma.instituicao}</p>
                  )}
                </div>
              </div>
              <div className="flex space-x-2">
                <button
                  onClick={() => handleEdit(forma)}
                  className="p-1 text-navy-400 hover:text-white transition-colors"
                >
                  <Edit2 className="h-4 w-4" />
                </button>
                <button
                  onClick={() => handleDelete(forma.id)}
                  className="p-1 text-navy-400 hover:text-red-400 transition-colors"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
            
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-navy-300">Tipo:</span>
                <span className="text-white">
                  {tiposFormaPagamento.find(t => t.value === forma.tipo)?.label}
                </span>
              </div>
              {forma.detalhes && (
                <div className="text-sm">
                  <span className="text-navy-300">Detalhes:</span>
                  <p className="text-white mt-1">{forma.detalhes}</p>
                </div>
              )}
              <div className="flex justify-between text-sm">
                <span className="text-navy-300">Status:</span>
                <span className={`px-2 py-1 rounded-full text-xs ${
                  forma.ativo ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                }`}>
                  {forma.ativo ? 'Ativo' : 'Inativo'}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {formasPagamento.length === 0 && (
        <div className="text-center py-12">
          <CreditCard className="h-12 w-12 text-navy-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-white mb-2">Nenhuma forma de pagamento</h3>
          <p className="text-navy-300 mb-4">
            Crie formas de pagamento personalizadas para seus lançamentos
          </p>
          <button
            onClick={() => setShowModal(true)}
            className="inline-flex items-center px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700"
          >
            <Plus className="h-4 w-4 mr-2" />
            Criar Primeira Forma
          </button>
        </div>
      )}

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-navy-900 bg-opacity-30 flex items-center justify-center z-50">
          <div className="bg-navy-800 rounded-lg p-6 w-full max-w-md mx-4 border border-navy-600 shadow-2xl backdrop-blur-sm">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-medium text-white">
                {editingForma ? 'Editar' : 'Nova'} Forma de Pagamento
              </h3>
              <button
                onClick={() => {
                  setShowModal(false);
                  resetForm();
                }}
                className="text-navy-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-navy-200 mb-2">
                  Nome *
                </label>
                <input
                  type="text"
                  value={formData.nome}
                  onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                  className="w-full px-3 py-2 bg-navy-700 border border-navy-600 rounded-md text-white placeholder-navy-400 focus:outline-none focus:ring-2 focus:ring-primary-500"
                  placeholder="Ex: Débito Nubank, Crédito PagBank"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-navy-200 mb-2">
                  Tipo *
                </label>
                <select
                  value={formData.tipo}
                  onChange={(e) => setFormData({ ...formData, tipo: e.target.value as any })}
                  className="w-full px-3 py-2 bg-navy-700 border border-navy-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
                  style={{
                    backgroundColor: '#1e293b',
                    color: '#ffffff',
                    borderColor: '#475569'
                  }}
                  required
                >
                  {tiposFormaPagamento.map(tipo => (
                    <option 
                      key={tipo.value} 
                      value={tipo.value}
                      className="bg-navy-700 text-white"
                      style={{ backgroundColor: '#1e293b', color: '#ffffff' }}
                    >
                      {tipo.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-navy-200 mb-2">
                  Instituição
                </label>
                <input
                  type="text"
                  value={formData.instituicao}
                  onChange={(e) => setFormData({ ...formData, instituicao: e.target.value })}
                  className="w-full px-3 py-2 bg-navy-700 border border-navy-600 rounded-md text-white placeholder-navy-400 focus:outline-none focus:ring-2 focus:ring-primary-500"
                  placeholder="Ex: Nubank, PagBank, Itaú"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-navy-200 mb-2">
                  Detalhes
                </label>
                <textarea
                  value={formData.detalhes}
                  onChange={(e) => setFormData({ ...formData, detalhes: e.target.value })}
                  className="w-full px-3 py-2 bg-navy-700 border border-navy-600 rounded-md text-white placeholder-navy-400 focus:outline-none focus:ring-2 focus:ring-primary-500"
                  rows={3}
                  placeholder="Informações adicionais sobre esta forma de pagamento"
                />
              </div>

              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="ativo"
                  checked={formData.ativo}
                  onChange={(e) => setFormData({ ...formData, ativo: e.target.checked })}
                  className="mr-2"
                />
                <label htmlFor="ativo" className="text-sm text-navy-200">
                  Forma de pagamento ativa
                </label>
              </div>

              <div className="flex justify-end space-x-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowModal(false);
                    resetForm();
                  }}
                  className="px-4 py-2 border border-navy-600 rounded-md text-navy-300 hover:bg-navy-700 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 transition-colors"
                >
                  {editingForma ? 'Atualizar' : 'Criar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}