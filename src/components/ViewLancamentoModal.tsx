'use client';

import { useState } from 'react';
import { X, DollarSign, Tag, Calendar, FileText, Edit2, Trash2 } from 'lucide-react';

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
  dataCompetencia: string;
  dataVencimento: string;
  status?: 'pendente' | 'pago' | 'recebido' | 'vencido' | 'cancelado' | 'quitado';
}

interface ViewLancamentoModalProps {
  lancamento: Lancamento;
  isOpen: boolean;
  onClose: () => void;
  onEdit: (lancamento: Lancamento) => void;
  onDelete: (id: string) => void;
}

export default function ViewLancamentoModal({ 
  lancamento, 
  isOpen, 
  onClose, 
  onEdit, 
  onDelete 
}: ViewLancamentoModalProps) {
  
  const formatarValor = (valor: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    }).format(valor);
  };

  const formatarData = (data: string) => {
    return new Date(data).toLocaleDateString('pt-BR');
  };

  const handleDelete = () => {
    if (window.confirm('Tem certeza que deseja excluir este lançamento?')) {
      onDelete(lancamento.id);
      onClose();
    }
  };

  const handleEdit = () => {
    onEdit(lancamento);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 flex items-center justify-center p-4 z-50"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.5)' }}
    >
      <div 
        className="rounded-lg shadow-xl w-full max-w-lg"
        style={{ backgroundColor: '#1e293b' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-navy-700">
          <h2 className="text-xl font-semibold text-white">Detalhes do Lançamento</h2>
          <button
            onClick={onClose}
            className="p-2 text-navy-400 hover:text-white transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {/* Tipo e Status */}
          <div className="flex items-center justify-between">
            <span className={`inline-flex px-3 py-1 text-sm font-semibold rounded-full ${
              lancamento.tipo === 'entrada'
                ? 'bg-green-900/50 text-green-300 border border-green-700/50'
                : 'bg-red-900/50 text-red-300 border border-red-700/50'
            }`}>
              {lancamento.tipo === 'entrada' ? 'Entrada' : 'Saída'}
            </span>
            {lancamento.status && (
              <span className="inline-flex px-3 py-1 text-xs font-medium rounded-full bg-navy-700 text-navy-300 border border-navy-600">
                {lancamento.status}
              </span>
            )}
          </div>

          {/* Valor */}
          <div className="flex items-center space-x-3">
            <div className={`p-2 rounded-full ${
              lancamento.tipo === 'entrada' ? 'bg-green-900/50' : 'bg-red-900/50'
            }`}>
              <DollarSign className={`h-5 w-5 ${
                lancamento.tipo === 'entrada' ? 'text-green-400' : 'text-red-400'
              }`} />
            </div>
            <div>
              <p className="text-sm text-navy-300">Valor</p>
              <p className={`text-xl font-bold ${
                lancamento.tipo === 'entrada' ? 'text-green-400' : 'text-red-400'
              }`}>
                {lancamento.tipo === 'entrada' ? '+' : '-'} {formatarValor(lancamento.valor)}
              </p>
            </div>
          </div>

          {/* Descrição */}
          <div className="flex items-start space-x-3">
            <div className="p-2 bg-navy-700 rounded-full">
              <FileText className="h-5 w-5 text-navy-400" />
            </div>
            <div className="flex-1">
              <p className="text-sm text-navy-300">Descrição</p>
              <p className="text-white font-medium">{lancamento.descricao}</p>
            </div>
          </div>

          {/* Categoria */}
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-navy-700 rounded-full">
              <Tag className="h-5 w-5 text-navy-400" />
            </div>
            <div>
              <p className="text-sm text-navy-300">Categoria</p>
              <p className="text-white font-medium">{lancamento.categoria}</p>
            </div>
          </div>

          {/* Datas */}
          <div className="grid grid-cols-2 gap-4">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-navy-700 rounded-full">
                <Calendar className="h-5 w-5 text-navy-400" />
              </div>
              <div>
                <p className="text-sm text-navy-300">Competência</p>
                <p className="text-white font-medium">{formatarData(lancamento.dataCompetencia)}</p>
              </div>
            </div>

            <div className="flex items-center space-x-3">
              <div className="p-2 bg-navy-700 rounded-full">
                <Calendar className="h-5 w-5 text-navy-400" />
              </div>
              <div>
                <p className="text-sm text-navy-300">Vencimento</p>
                <p className="text-white font-medium">{formatarData(lancamento.dataVencimento)}</p>
              </div>
            </div>
          </div>

          {/* Observações */}
          {lancamento.observacoes && (
            <div>
              <p className="text-sm text-navy-300 mb-2">Observações</p>
              <div className="bg-navy-700 rounded-lg p-3">
                <p className="text-navy-200 text-sm">{lancamento.observacoes}</p>
              </div>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex justify-end space-x-3 p-6 border-t border-navy-700">
          <button
            onClick={handleDelete}
            className="px-4 py-2 text-sm font-medium text-red-400 border border-red-700/50 rounded-md hover:bg-red-900/20 transition-colors"
          >
            <Trash2 className="h-4 w-4 inline mr-2" />
            Excluir
          </button>
          <button
            onClick={handleEdit}
            className="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-md hover:bg-primary-700 transition-colors"
          >
            <Edit2 className="h-4 w-4 inline mr-2" />
            Editar
          </button>
        </div>
      </div>
    </div>
  );
}