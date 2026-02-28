'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { collection, query, where, getDocs, addDoc, serverTimestamp, doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { toast } from 'react-hot-toast';
import { Users, Plus, Building, UserPlus, Shield } from 'lucide-react';
import DashboardLayout from './DashboardLayout';

interface MembroEquipe {
    id: string; // wuId
    userId: string;
    email: string;
    nome: string;
    role: string;
}

export default function WorkspacesManager() {
    const { user } = useAuth();
    const { activeWorkspace, activeRole, workspaces, usuarioSistema } = useWorkspace();

    const [membros, setMembros] = useState<MembroEquipe[]>([]);
    const [loading, setLoading] = useState(false);

    const [isNovoWorkspaceModalOpen, setIsNovoWorkspaceModalOpen] = useState(false);
    const [novoWorkspaceNome, setNovoWorkspaceNome] = useState('');
    const [novoWorkspaceCnpj, setNovoWorkspaceCnpj] = useState('');

    const [isConvidarModalOpen, setIsConvidarModalOpen] = useState(false);
    const [conviteEmail, setConviteEmail] = useState('');
    const [conviteRole, setConviteRole] = useState('OPERADOR');

    useEffect(() => {
        if (activeWorkspace) {
            carregarMembros();
        }
    }, [activeWorkspace]);

    const carregarMembros = async () => {
        if (!activeWorkspace) return;
        setLoading(true);
        try {
            const q = query(collection(db, 'workspace_users'), where('workspaceId', '==', activeWorkspace.id));
            const snapshot = await getDocs(q);

            const membrosArr: MembroEquipe[] = [];

            for (const wuDoc of snapshot.docs) {
                const wuData = wuDoc.data();

                // Buscar info do usuario
                const userRef = doc(db, 'users', wuData.userId);
                const userSnap = await getDoc(userRef);

                membrosArr.push({
                    id: wuDoc.id,
                    userId: wuData.userId,
                    email: userSnap.exists() ? userSnap.data().email : 'Usuário Pendente',
                    nome: userSnap.exists() ? userSnap.data().nome : 'Pendente',
                    role: wuData.roleWorkspace
                });
            }
            setMembros(membrosArr);
        } catch (error) {
            console.error("Erro ao carregar membros:", error);
            toast.error('Erro ao carregar equipe.');
        } finally {
            setLoading(false);
        }
    };

    const handleCriarWorkspace = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!user || !usuarioSistema) return;

        // Apenas Super Admin ou Diretor podem criar novas empresas do zero.
        // Consultores podem se o Diretor permitir, mas assumiremos que Consultor não cria, só gere.
        if (usuarioSistema.papelSistema !== 'SUPER_ADMIN' && usuarioSistema.papelSistema !== 'DIRETOR') {
            toast.error('Você não tem permissão para criar novas empresas.');
            return;
        }

        try {
            const docRef = await addDoc(collection(db, 'workspaces'), {
                nome: novoWorkspaceNome,
                cnpj: novoWorkspaceCnpj,
                consultorResponsavelId: user.uid,
                criadoEm: serverTimestamp(),
                ativo: true
            });

            // Vincular o criador como OWNER
            await addDoc(collection(db, 'workspace_users'), {
                workspaceId: docRef.id,
                userId: user.uid,
                roleWorkspace: 'OWNER',
                adicionadoEm: serverTimestamp()
            });

            toast.success('Empresa criada com sucesso! Recarregue a página (F5) para selecioná-la.');

            // Se for o primeiro acesso, forçar o usuario atual para DIRETOR no Firestore para que ele continue gerindo tudo.
            if (workspaces.length === 0) {
                await updateDoc(doc(db, 'users', user.uid), {
                    papelSistema: 'DIRETOR'
                });
            }

            setIsNovoWorkspaceModalOpen(false);
            setNovoWorkspaceNome('');
            setNovoWorkspaceCnpj('');
        } catch (error) {
            console.error(error);
            toast.error('Erro ao criar empresa.');
        }
    };

    const handleConvidarUsuario = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!activeWorkspace || !user) return;

        if (activeRole !== 'OWNER' && activeRole !== 'ADMIN') {
            toast.error('Você não tem permissão para adicionar usuários.');
            return;
        }

        try {
            // PROCESSO:
            // 1. Procurar o usuário pelo email na collection de usuários globais
            // 2. Se não existir, erro avisando que ele precisa criar conta (Em um cenário real, mandaria email de invite)
            // 3. Se existir, adiciona à workspace_users
            const userQ = query(collection(db, 'users'), where('email', '==', conviteEmail));
            const userSnap = await getDocs(userQ);

            if (userSnap.empty) {
                toast.error('Usuário não encontrado. Peça para ele criar uma conta gratuita primeiro.');
                return;
            }

            const usuarioConvidado = userSnap.docs[0];

            // Checar se ja esta
            const duploQ = query(collection(db, 'workspace_users'),
                where('workspaceId', '==', activeWorkspace.id),
                where('userId', '==', usuarioConvidado.id));
            const duploSnap = await getDocs(duploQ);
            if (!duploSnap.empty) {
                toast.error('Este usuário já faz parte desta empresa.');
                return;
            }

            await addDoc(collection(db, 'workspace_users'), {
                workspaceId: activeWorkspace.id,
                userId: usuarioConvidado.id,
                roleWorkspace: conviteRole,
                adicionadoEm: serverTimestamp()
            });

            toast.success('Usuário vinculado com sucesso!');
            carregarMembros();
            setIsConvidarModalOpen(false);
            setConviteEmail('');
        } catch (error) {
            console.error(error);
            toast.error('Erro ao vincular usuário.');
        }
    };

    const isPrimeiroAcessoOuAdmin = usuarioSistema?.papelSistema === 'SUPER_ADMIN' || usuarioSistema?.papelSistema === 'DIRETOR' || workspaces.length === 0;
    const podeCriarEmpresa = isPrimeiroAcessoOuAdmin;
    const podeGerenciarEquipe = activeRole === 'OWNER' || activeRole === 'ADMIN';

    return (
        <div className="space-y-6">
            {/* Header Geral de Gestão */}
            <div className="bg-navy-800 rounded-lg p-6 shadow-md border border-navy-700">
                <div className="flex justify-between items-center mb-4">
                    <div>
                        <h2 className="text-xl font-bold text-white flex items-center">
                            <Building className="w-6 h-6 mr-2 text-primary-400" />
                            Gestão da Assessoria B2B
                        </h2>
                        <p className="text-navy-300 text-sm">Controle as empresas clientes e o acesso da sua equipe.</p>
                    </div>
                    {podeCriarEmpresa && (
                        <button
                            onClick={() => setIsNovoWorkspaceModalOpen(true)}
                            className="flex items-center px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 font-medium"
                        >
                            <Plus className="w-5 h-5 mr-1" />
                            Nova Empresa Cliente
                        </button>
                    )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
                    <div className="bg-navy-900 border border-navy-700 p-4 rounded-lg">
                        <h4 className="text-navy-400 text-sm">Seu Papel Global</h4>
                        <p className="text-lg font-bold text-white mt-1 capitalize"><Shield className="inline w-4 h-4 mr-1 text-green-400" /> {usuarioSistema?.papelSistema || 'Carregando...'}</p>
                    </div>
                    <div className="bg-navy-900 border border-navy-700 p-4 rounded-lg">
                        <h4 className="text-navy-400 text-sm">Empresas Atendidas</h4>
                        <p className="text-lg font-bold text-white mt-1">{workspaces.length} clientes</p>
                    </div>
                </div>
            </div>

            {/* Tabela de Equipe da Empresa Ativa */}
            {activeWorkspace ? (
                <div className="bg-navy-800 rounded-lg shadow-md border border-navy-700">
                    <div className="p-6 border-b border-navy-700 flex justify-between items-center">
                        <div>
                            <h3 className="text-lg font-semibold text-white flex items-center">
                                <Users className="w-5 h-5 mr-2 text-blue-400" />
                                Acessos de: {activeWorkspace.nome}
                            </h3>
                            <p className="text-sm text-navy-300">Meu nível neste cliente: {activeRole}</p>
                        </div>

                        {podeGerenciarEquipe && (
                            <button
                                onClick={() => setIsConvidarModalOpen(true)}
                                className="flex items-center px-4 py-2 border border-primary-500 text-primary-400 rounded-md hover:bg-navy-700 transition"
                            >
                                <UserPlus className="w-4 h-4 mr-2" />
                                Vincular Usuário
                            </button>
                        )}
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-navy-900/50 text-navy-400 text-sm border-b border-navy-700">
                                    <th className="p-4 font-medium">Nome</th>
                                    <th className="p-4 font-medium">E-mail</th>
                                    <th className="p-4 font-medium">Permissão</th>
                                    <th className="p-4 font-medium text-right">Ações</th>
                                </tr>
                            </thead>
                            <tbody>
                                {loading ? (
                                    <tr>
                                        <td colSpan={4} className="p-8 text-center text-navy-400">
                                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-400 mx-auto"></div>
                                        </td>
                                    </tr>
                                ) : membros.length === 0 ? (
                                    <tr>
                                        <td colSpan={4} className="p-8 text-center text-navy-400">Nenhum usuário encontrado.</td>
                                    </tr>
                                ) : (
                                    membros.map(m => (
                                        <tr key={m.id} className="border-b border-navy-700 hover:bg-navy-750">
                                            <td className="p-4 text-white font-medium">{m.nome}</td>
                                            <td className="p-4 text-navy-300">{m.email}</td>
                                            <td className="p-4">
                                                <span className={`px-2 py-1 flex w-max items-center rounded-full text-xs font-semibold
                          ${m.role === 'OWNER' ? 'bg-primary-900/50 text-primary-300 border border-primary-800' : ''}
                          ${m.role === 'ADMIN' ? 'bg-blue-900/50 text-blue-300 border border-blue-800' : ''}
                          ${m.role === 'OPERADOR' ? 'bg-emerald-900/50 text-emerald-300 border border-emerald-800' : ''}
                          ${m.role === 'VIEWER' ? 'bg-gray-800 text-gray-400 border border-gray-700' : ''}
                        `}>
                                                    {m.role}
                                                </span>
                                            </td>
                                            <td className="p-4 text-right">
                                                {podeGerenciarEquipe && m.userId !== user?.uid && (
                                                    <button className="text-red-400 hover:text-red-300 text-sm font-medium transition">Remover</button>
                                                )}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            ) : (
                <div className="bg-navy-800 rounded-lg p-12 text-center border border-navy-700">
                    <Building className="w-12 h-12 text-navy-600 mx-auto mb-4" />
                    <h3 className="text-xl font-medium text-white mb-2">Nenhuma Empresa Selecionada</h3>
                    <p className="text-navy-400 max-w-md mx-auto">
                        Você ainda não selecionou um cliente ou não faz parte de nenhuma empresa.
                        {podeCriarEmpresa && " Utilize o botão acima para cadastrar seu primeiro cliente B2B."}
                    </p>
                </div>
            )}

            {/* Modal Criar Workspace */}
            {isNovoWorkspaceModalOpen && (
                <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
                    <div className="bg-navy-800 w-full max-w-md rounded-xl p-6 border border-navy-600 shadow-2xl">
                        <h3 className="text-xl font-bold text-white mb-4">Nova Empresa Cliente</h3>
                        <form onSubmit={handleCriarWorkspace} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-navy-300 mb-1">Nome da Empresa</label>
                                <input
                                    required
                                    type="text"
                                    value={novoWorkspaceNome}
                                    onChange={e => setNovoWorkspaceNome(e.target.value)}
                                    className="w-full bg-navy-900 border border-navy-600 rounded-lg px-4 py-2 text-white placeholder-navy-500 focus:outline-none focus:ring-2 focus:ring-primary-500"
                                    placeholder="Ex: Padaria do João Ltda"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-navy-300 mb-1">CNPJ (Opcional)</label>
                                <input
                                    type="text"
                                    value={novoWorkspaceCnpj}
                                    onChange={e => setNovoWorkspaceCnpj(e.target.value)}
                                    className="w-full bg-navy-900 border border-navy-600 rounded-lg px-4 py-2 text-white placeholder-navy-500 focus:outline-none focus:ring-2 focus:ring-primary-500"
                                    placeholder="00.000.000/0001-00"
                                />
                            </div>
                            <div className="flex justify-end space-x-3 mt-6">
                                <button
                                    type="button"
                                    onClick={() => setIsNovoWorkspaceModalOpen(false)}
                                    className="px-4 py-2 text-navy-300 hover:text-white font-medium"
                                >Cancelar</button>
                                <button
                                    type="submit"
                                    className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 font-medium"
                                >Criar Empresa</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal Convidar Usuário */}
            {isConvidarModalOpen && (
                <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
                    <div className="bg-navy-800 w-full max-w-md rounded-xl p-6 border border-navy-600 shadow-2xl">
                        <h3 className="text-xl font-bold text-white mb-4">Vincular Usuário à Empresa</h3>
                        <p className="text-sm text-navy-400 mb-4">O usuário precisa já ter criado uma conta para ser encontrado pelo email.</p>
                        <form onSubmit={handleConvidarUsuario} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-navy-300 mb-1">Email do Usuário</label>
                                <input
                                    required
                                    type="email"
                                    value={conviteEmail}
                                    onChange={e => setConviteEmail(e.target.value)}
                                    className="w-full bg-navy-900 border border-navy-600 rounded-lg px-4 py-2 text-white placeholder-navy-500 focus:outline-none focus:ring-2 focus:ring-primary-500"
                                    placeholder="usuario@email.com"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-navy-300 mb-1">Nível de Acesso no Cliente</label>
                                <select
                                    value={conviteRole}
                                    onChange={e => setConviteRole(e.target.value)}
                                    className="w-full bg-navy-900 border border-navy-600 rounded-lg px-4 py-2 text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
                                >
                                    <option value="VIEWER" className="bg-navy-800">Visualizador (Somente Leitura)</option>
                                    <option value="OPERADOR" className="bg-navy-800">Operador (Ex: Funcionario do Caixa, insere Dados)</option>
                                    <option value="ADMIN" className="bg-navy-800">Administrador (Pode editar regras)</option>
                                    <option value="OWNER" className="bg-navy-800">Dono do Workspace</option>
                                </select>
                            </div>
                            <div className="flex justify-end space-x-3 mt-6">
                                <button
                                    type="button"
                                    onClick={() => setIsConvidarModalOpen(false)}
                                    className="px-4 py-2 text-navy-300 hover:text-white font-medium"
                                >Cancelar</button>
                                <button
                                    type="submit"
                                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium disabled:opacity-50"
                                >Conceder Acesso</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
