'use client';

import { Metadata } from 'next';
import DashboardLayout from '@/components/DashboardLayout';
import FormasPagamentoManager from '@/components/FormasPagamentoManager';

export default function FormasPagamentoPage() {
  return (
    <DashboardLayout>
      <FormasPagamentoManager />
    </DashboardLayout>
  );
}