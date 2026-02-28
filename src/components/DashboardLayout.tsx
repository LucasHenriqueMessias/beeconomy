'use client';

import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { useRouter, usePathname } from 'next/navigation';
import InicializarCategorias from './InicializarCategorias';
import {
  LayoutDashboard,
  PlusCircle,
  List,
  Tags,
  FileText,
  User,
  LogOut,
  Menu,
  X,
  BarChart3,
  Building2,
  CreditCard,
  Settings,
  ChevronDown,
  ChevronRight,
  Users
} from 'lucide-react';

interface DashboardLayoutProps {
  children: React.ReactNode;
}

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [configDropdownOpen, setConfigDropdownOpen] = useState(false);
  const { user, logout } = useAuth();
  const { workspaces, activeWorkspace, setActiveWorkspaceId, loadingWorkspaces } = useWorkspace();
  const router = useRouter();
  const pathname = usePathname();

  const navigation = [
    { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
    { name: 'Novo Lançamento', href: '/dashboard/novo-lancamento', icon: PlusCircle },
    { name: 'Lançamentos', href: '/dashboard/lancamentos', icon: List },
    { name: 'Relatórios', href: '/dashboard/relatorios', icon: FileText },
    { name: 'Consolidação', href: '/dashboard/consolidacao', icon: BarChart3 },
  ];

  const configurationItems = [
    { name: 'Equipe e Clientes', href: '/dashboard/configuracoes/equipe', icon: Users },
    { name: 'Categorias', href: '/dashboard/categorias', icon: Tags },
    { name: 'Centros de Custo', href: '/dashboard/centros-custo', icon: Building2 },
    { name: 'Formas de Pagamento', href: '/dashboard/formas-pagamento', icon: CreditCard },
    { name: 'Perfil', href: '/dashboard/perfil', icon: User },
  ];

  const isConfigurationActive = configurationItems.some(item => pathname === item.href);

  const handleLogout = async () => {
    try {
      await logout();
      router.push('/');
    } catch (error) {
      console.error('Error logging out:', error);
    }
  };

  return (
    <div className="h-screen flex bg-navy-900">
      {/* Mobile sidebar */}
      <div className={`fixed inset-0 flex z-40 md:hidden ${sidebarOpen ? '' : 'hidden'}`}>
        <div className="fixed inset-0 bg-navy-900 bg-opacity-75" onClick={() => setSidebarOpen(false)} />
        <div className="relative flex-1 flex flex-col max-w-xs w-full bg-navy-800 border-r border-navy-600">
          <div className="absolute top-0 right-0 -mr-12 pt-2">
            <button
              className="ml-1 flex items-center justify-center h-10 w-10 rounded-full focus:outline-none focus:ring-2 focus:ring-inset focus:ring-primary-500"
              onClick={() => setSidebarOpen(false)}
            >
              <X className="h-6 w-6 text-white" />
            </button>
          </div>
          <div className="flex-1 h-0 pt-5 pb-4 overflow-y-auto">
            <div className="flex-shrink-0 flex items-center px-4 mb-2">
              <img
                src="/beenancial.png"
                alt="BeEconomy"
                className="h-10 w-10 mr-3 filter brightness-0 invert"
              />
              <h1 className="text-xl font-bold text-white">BeEconomy</h1>
            </div>

            {/* Workspace Selector (Mobile) */}
            <div className="px-4 mb-4">
              {!loadingWorkspaces && workspaces.length > 0 && (
                <div className="relative">
                  <select
                    value={activeWorkspace?.id || ''}
                    onChange={(e) => setActiveWorkspaceId(e.target.value)}
                    className="block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm rounded-md bg-navy-700 text-white"
                  >
                    {workspaces.map((w) => (
                      <option key={w.id} value={w.id} className="bg-navy-800 text-white">
                        {w.nome}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <nav className="mt-5 px-2 space-y-1">
              {navigation.map((item) => {
                const isActive = pathname === item.href;
                return (
                  <button
                    key={item.name}
                    onClick={() => router.push(item.href)}
                    className={`${isActive
                      ? 'bg-primary-600 text-white'
                      : 'text-navy-300 hover:bg-navy-700 hover:text-white'
                      } group flex items-center px-2 py-2 text-base font-medium rounded-md w-full transition-colors`}
                  >
                    <item.icon className="mr-4 h-6 w-6" />
                    {item.name}
                  </button>
                );
              })}

              {/* Dropdown Configurações */}
              <div>
                <button
                  onClick={() => setConfigDropdownOpen(!configDropdownOpen)}
                  className={`${isConfigurationActive
                    ? 'bg-primary-600 text-white'
                    : 'text-navy-300 hover:bg-navy-700 hover:text-white'
                    } group flex items-center justify-between px-2 py-2 text-base font-medium rounded-md w-full transition-colors`}
                >
                  <div className="flex items-center">
                    <Settings className="mr-4 h-6 w-6" />
                    Configurações
                  </div>
                  {configDropdownOpen ? (
                    <ChevronDown className="h-4 w-4" />
                  ) : (
                    <ChevronRight className="h-4 w-4" />
                  )}
                </button>

                {configDropdownOpen && (
                  <div className="mt-1 ml-6 space-y-1">
                    {configurationItems.map((item) => {
                      const isActive = pathname === item.href;
                      return (
                        <button
                          key={item.name}
                          onClick={() => router.push(item.href)}
                          className={`${isActive
                            ? 'bg-primary-600 text-white'
                            : 'text-navy-400 hover:bg-navy-700 hover:text-white'
                            } group flex items-center px-2 py-2 text-sm font-medium rounded-md w-full transition-colors`}
                        >
                          <item.icon className="mr-3 h-4 w-4" />
                          {item.name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </nav>
          </div>
          <div className="flex-shrink-0 flex border-t border-navy-600 p-4">
            <div className="flex items-center">
              <div className="ml-3">
                <p className="text-sm font-medium text-white">{user?.displayName || user?.email}</p>
                <button
                  onClick={handleLogout}
                  className="group flex items-center text-sm text-navy-400 hover:text-red-400 transition-all duration-300 hover:bg-red-900/20 hover:scale-105 px-2 py-1 rounded-md"
                >
                  <LogOut className="mr-1 h-4 w-4 group-hover:animate-pulse" />
                  <span className="group-hover:font-medium">Sair</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Desktop sidebar */}
      <div className="hidden md:flex md:flex-shrink-0">
        <div className="flex flex-col w-64">
          <div className="flex flex-col h-0 flex-1 border-r border-navy-600 bg-navy-800">
            <div className="flex-1 flex flex-col pt-5 pb-4 overflow-y-auto">
              <div className="flex items-center flex-shrink-0 px-4 mb-2">
                <img
                  src="/beenancial.png"
                  alt="BeEconomy"
                  className="h-10 w-10 mr-3 filter brightness-0 invert"
                />
                <h1 className="text-xl font-bold text-white">BeEconomy</h1>
              </div>

              {/* Workspace Selector (Desktop) */}
              <div className="px-4 mb-2">
                {!loadingWorkspaces && workspaces.length > 0 ? (
                  <div className="relative">
                    <select
                      value={activeWorkspace?.id || ''}
                      onChange={(e) => setActiveWorkspaceId(e.target.value)}
                      className="block w-full pl-3 pr-10 py-2 text-sm border-navy-600 focus:outline-none focus:ring-primary-500 focus:border-primary-500 rounded-md bg-navy-700 text-white"
                    >
                      {workspaces.map((w) => (
                        <option key={w.id} value={w.id} className="bg-navy-800 text-white">
                          {w.nome}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : !loadingWorkspaces && workspaces.length === 0 ? (
                  <div className="text-xs text-navy-300 italic px-1">Nenhuma empresa associada.</div>
                ) : null}
              </div>

              <nav className="mt-5 flex-1 px-2 bg-navy-800 space-y-1">
                {navigation.map((item) => {
                  const isActive = pathname === item.href;
                  return (
                    <button
                      key={item.name}
                      onClick={() => router.push(item.href)}
                      className={`${isActive
                        ? 'bg-primary-600 text-white'
                        : 'text-navy-300 hover:bg-navy-700 hover:text-white'
                        } group flex items-center px-2 py-2 text-sm font-medium rounded-md w-full transition-colors`}
                    >
                      <item.icon className="mr-3 h-5 w-5" />
                      {item.name}
                    </button>
                  );
                })}

                {/* Dropdown Configurações */}
                <div>
                  <button
                    onClick={() => setConfigDropdownOpen(!configDropdownOpen)}
                    className={`${isConfigurationActive
                      ? 'bg-primary-600 text-white'
                      : 'text-navy-300 hover:bg-navy-700 hover:text-white'
                      } group flex items-center justify-between px-2 py-2 text-sm font-medium rounded-md w-full transition-colors`}
                  >
                    <div className="flex items-center">
                      <Settings className="mr-3 h-5 w-5" />
                      Configurações
                    </div>
                    {configDropdownOpen ? (
                      <ChevronDown className="h-4 w-4" />
                    ) : (
                      <ChevronRight className="h-4 w-4" />
                    )}
                  </button>

                  {configDropdownOpen && (
                    <div className="mt-1 ml-6 space-y-1">
                      {configurationItems.map((item) => {
                        const isActive = pathname === item.href;
                        return (
                          <button
                            key={item.name}
                            onClick={() => router.push(item.href)}
                            className={`${isActive
                              ? 'bg-primary-600 text-white'
                              : 'text-navy-400 hover:bg-navy-700 hover:text-white'
                              } group flex items-center px-2 py-1.5 text-xs font-medium rounded-md w-full transition-colors`}
                          >
                            <item.icon className="mr-2 h-4 w-4" />
                            {item.name}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </nav>
            </div>
            <div className="flex-shrink-0 flex border-t border-navy-600 p-4">
              <div className="flex items-center w-full">
                <div className="flex-1">
                  <p className="text-sm font-medium text-white">{user?.displayName || user?.email}</p>
                  <button
                    onClick={handleLogout}
                    className="group flex items-center text-sm text-navy-400 hover:text-red-400 mt-1 transition-all duration-300 hover:bg-red-900/20 hover:scale-105 px-2 py-1 rounded-md"
                  >
                    <LogOut className="mr-1 h-4 w-4 group-hover:animate-pulse" />
                    <span className="group-hover:font-medium">Sair</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main content */}
      <div className="flex flex-col w-0 flex-1 overflow-hidden">
        <div className="md:hidden pl-1 pt-1 sm:pl-3 sm:pt-3 bg-navy-900">
          <button
            className="-ml-0.5 -mt-0.5 h-12 w-12 inline-flex items-center justify-center rounded-md text-navy-300 hover:text-white focus:outline-none focus:ring-2 focus:ring-inset focus:ring-primary-500"
            onClick={() => setSidebarOpen(true)}
          >
            <Menu className="h-6 w-6" />
          </button>
        </div>
        <main className="flex-1 relative z-0 overflow-y-auto focus:outline-none bg-navy-900">
          <div className="py-6">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-8">
              <InicializarCategorias />
              {children}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}