'use client';

import { useAuth } from '@/contexts/AuthContext';
import { collection, addDoc, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useEffect } from 'react';
import { useWorkspace } from '@/contexts/WorkspaceContext';

const categoriasDefault = [
  { nome: 'Vendas', tipo: 'entrada' },
  { nome: 'Serviços', tipo: 'entrada' },
  { nome: 'Investimentos', tipo: 'entrada' },
  { nome: 'Outros Recebimentos', tipo: 'entrada' },
  { nome: 'Fornecedores', tipo: 'saida' },
  { nome: 'Salários', tipo: 'saida' },
  { nome: 'Aluguel', tipo: 'saida' },
  { nome: 'Energia', tipo: 'saida' },
  { nome: 'Telefone/Internet', tipo: 'saida' },
  { nome: 'Marketing', tipo: 'saida' },
  { nome: 'Combustível', tipo: 'saida' },
  { nome: 'Manutenção', tipo: 'saida' },
  { nome: 'Impostos', tipo: 'saida' },
  { nome: 'Outros Gastos', tipo: 'saida' }
];

export default function InicializarCategorias() {
  const { user } = useAuth();
  const { activeWorkspace } = useWorkspace();

  useEffect(() => {
    const criarCategoriasDefault = async () => {
      if (!user) return;

      try {
        const categoriasRef = collection(db, 'workspaces', activeWorkspace?.id || 'null', 'categorias');
        const snapshot = await getDocs(categoriasRef);
        
        // Se já existem categorias, não criar as padrão
        if (snapshot.docs.length > 0) return;

        // Criar categorias padrão
        for (const categoria of categoriasDefault) {
          await addDoc(categoriasRef, {
            ...categoria,
            dataCriacao: new Date()
          });
        }
        
        console.log('Categorias padrão criadas com sucesso');
      } catch (error) {
        console.error('Erro ao criar categorias padrão:', error);
      }
    };

    criarCategoriasDefault();
  }, [user, activeWorkspace]);

  return null; // Este componente não renderiza nada
}