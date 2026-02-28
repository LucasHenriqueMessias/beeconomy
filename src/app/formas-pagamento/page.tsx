import { Metadata } from 'next';
import FormasPagamentoManager from '@/components/FormasPagamentoManager';

export const metadata: Metadata = {
  title: 'Formas de Pagamento | Fluxo de Caixa',
  description: 'Gerencie suas formas de pagamento personalizadas',
};

export default function FormasPagamentoPage() {
  return (
    <div className="container mx-auto px-4 py-8">
      <FormasPagamentoManager />
    </div>
  );
}