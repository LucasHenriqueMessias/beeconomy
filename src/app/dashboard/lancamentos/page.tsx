'use client';

import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import LancamentosList from '@/components/LancamentosList';
import AddLancamentoModal from '@/components/AddLancamentoModal';
import ImportadorExtratos from '@/components/ImportadorExtratos';
import { Plus, UploadCloud } from 'lucide-react';

export default function Lancamentos() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isImporting, setIsImporting] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      router.push('/');
    }
  }, [user, loading, router]);

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-navy-900">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-400"></div>
      </div>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold text-white">Lançamentos</h1>
            <p className="text-navy-300">Gerencie todas as suas entradas e saídas</p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <button
              onClick={() => setIsImporting(!isImporting)}
              className="px-4 py-2 border border-green-500 text-green-400 rounded-lg hover:bg-green-900/30 transition-colors flex items-center justify-center gap-2"
            >
              <UploadCloud className="h-4 w-4" />
              {isImporting ? 'Voltar para Lançamentos' : 'Importar Extrato (CSV)'}
            </button>
            {!isImporting && (
              <button
                onClick={() => setIsAddModalOpen(true)}
                className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors flex items-center justify-center gap-2"
              >
                <Plus className="h-4 w-4" />
                Novo Lançamento
              </button>
            )}
          </div>
        </div>

        {isImporting ? (
          <ImportadorExtratos />
        ) : (
          <LancamentosList />
        )}


        <AddLancamentoModal
          isOpen={isAddModalOpen}
          onClose={() => setIsAddModalOpen(false)}
          onSave={() => {
            // Lista será atualizada automaticamente via Firebase onSnapshot
          }}
        />
      </div>
    </DashboardLayout>
  );
}