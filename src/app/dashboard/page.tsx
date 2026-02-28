'use client';

import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import DashboardLayout from '@/components/DashboardLayout';
import KPIsDashboard from '@/components/KPIsDashboard';
import { collection, query, onSnapshot, where, Timestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';

interface Lancamento {
  id: string;
  tipo: 'entrada' | 'saida';
  valor: number;
  categoria: string;
  categoriaId?: string;
  descricao: string;
  dataCompetencia: any;
  dataVencimento: any;
  dataPagamento?: any;
  status?: string;
  formaPagamento?: string;
  centroCusto?: string;
  createdAt?: any;
}

interface Categoria {
  id: string;
  nome: string;
  tipo: 'entrada' | 'saida';
  ativa: boolean;
}

interface FormaPagamento {
  id: string;
  nome: string;
  ativa: boolean;
}

interface CentroCusto {
  id: string;
  nome: string;
  ativo: boolean;
}

export default function Dashboard() {
  const { user, loading } = useAuth();
  const { activeWorkspace } = useWorkspace();
  const router = useRouter();
  const [lancamentos, setLancamentos] = useState<Lancamento[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [formasPagamento, setFormasPagamento] = useState<FormaPagamento[]>([]);
  const [centrosCusto, setCentrosCusto] = useState<CentroCusto[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  useEffect(() => {
    if (!loading && !user) {
      router.push('/');
    }
  }, [user, loading, router]);

  useEffect(() => {
    if (!user) return;

    const unsubscribes: (() => void)[] = [];

    // Buscar lançamentos
    const lancamentosRef = collection(db, 'workspaces', activeWorkspace?.id || 'null', 'lancamentos');
    const lancamentosQuery = query(lancamentosRef);
    const unsubscribeLancamentos = onSnapshot(lancamentosQuery, (snapshot) => {
      const lancamentosData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Lancamento[];
      setLancamentos(lancamentosData);
    });
    unsubscribes.push(unsubscribeLancamentos);

    // Buscar categorias
    const categoriasRef = collection(db, 'workspaces', activeWorkspace?.id || 'null', 'categorias');
    const categoriasQuery = query(categoriasRef);
    const unsubscribeCategorias = onSnapshot(categoriasQuery, (snapshot) => {
      const categoriasData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Categoria[];
      setCategorias(categoriasData);
    });
    unsubscribes.push(unsubscribeCategorias);

    // Buscar formas de pagamento
    const formasPagamentoRef = collection(db, 'workspaces', activeWorkspace?.id || 'null', 'formasPagamento');
    const formasPagamentoQuery = query(formasPagamentoRef, where('ativa', '==', true));
    const unsubscribeFormasPagamento = onSnapshot(formasPagamentoQuery, (snapshot) => {
      const formasPagamentoData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as FormaPagamento[];
      setFormasPagamento(formasPagamentoData);
    });
    unsubscribes.push(unsubscribeFormasPagamento);

    // Buscar centros de custo
    const centrosCustoRef = collection(db, 'workspaces', activeWorkspace?.id || 'null', 'centrosCusto');
    const centrosCustoQuery = query(centrosCustoRef, where('ativo', '==', true));
    const unsubscribeCentrosCusto = onSnapshot(centrosCustoQuery, (snapshot) => {
      const centrosCustoData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as CentroCusto[];
      setCentrosCusto(centrosCustoData);
    });
    unsubscribes.push(unsubscribeCentrosCusto);

    setLoadingData(false);

    return () => {
      unsubscribes.forEach(unsubscribe => unsubscribe());
    };
  }, [user, activeWorkspace]);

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
        <div>
          <h1 className="text-2xl font-bold text-white">Dashboard</h1>
          <p className="text-navy-300">Visão geral do seu fluxo de caixa com KPIs principais</p>
        </div>
        
        {loadingData ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-400"></div>
          </div>
        ) : (
          <KPIsDashboard 
            lancamentos={lancamentos}
            categorias={categorias}
            formasPagamento={formasPagamento}
            centrosCusto={centrosCusto}
          />
        )}
      </div>
    </DashboardLayout>
  );
}