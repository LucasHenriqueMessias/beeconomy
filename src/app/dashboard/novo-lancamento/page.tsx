'use client';

import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import NovoLancamentoForm from '@/components/NovoLancamentoForm';

export default function NovoLancamento() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.push('/');
    }
  }, [user, loading, router]);

  if (loading || !user) {
    return (
      <div className="min-h-screen bg-navy-900 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500"></div>
      </div>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-white">Novo Lançamento</h1>
          <p className="text-navy-300">Adicione uma nova entrada ou saída ao seu fluxo de caixa</p>
        </div>
        
        <div className="bg-navy-800 shadow rounded-lg">
          <NovoLancamentoForm />
        </div>
      </div>
    </DashboardLayout>
  );
}