'use client';

import { useState, useRef, useEffect } from 'react';
import { MoreVertical, Eye, Edit2, Trash2 } from 'lucide-react';

interface ActionDropdownProps {
  onView: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

export default function ActionDropdown({ onView, onEdit, onDelete }: ActionDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const handleAction = (action: () => void) => {
    action();
    setIsOpen(false);
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="p-1 text-navy-400 hover:text-white transition-colors"
        title="Mais ações"
      >
        <MoreVertical className="h-4 w-4" />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-1 w-32 bg-navy-700 border border-navy-600 rounded-md shadow-lg z-10">
          <div className="py-1">
            <button
              onClick={() => handleAction(onView)}
              className="flex items-center w-full px-3 py-2 text-sm text-navy-200 hover:bg-navy-600 hover:text-white transition-colors"
            >
              <Eye className="h-4 w-4 mr-2" />
              Visualizar
            </button>
            <button
              onClick={() => handleAction(onEdit)}
              className="flex items-center w-full px-3 py-2 text-sm text-navy-200 hover:bg-navy-600 hover:text-white transition-colors"
            >
              <Edit2 className="h-4 w-4 mr-2" />
              Editar
            </button>
            <button
              onClick={() => handleAction(onDelete)}
              className="flex items-center w-full px-3 py-2 text-sm text-red-400 hover:bg-red-900/20 hover:text-red-300 transition-colors"
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Excluir
            </button>
          </div>
        </div>
      )}
    </div>
  );
}