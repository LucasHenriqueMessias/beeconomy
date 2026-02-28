'use client';

import React, { createContext, useContext, useEffect, useState, useMemo } from 'react';
import { useAuth } from './AuthContext';
import {
    collection,
    query,
    where,
    getDocs,
    doc,
    getDoc,
    setDoc
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Workspace, WorkspaceUser, UsuarioSistema, PapelWorkspace } from '@/types';

interface WorkspaceContextType {
    workspaces: Workspace[];
    activeWorkspace: Workspace | null;
    activeRole: PapelWorkspace | null;
    usuarioSistema: UsuarioSistema | null;
    setActiveWorkspaceId: (id: string) => void;
    loadingWorkspaces: boolean;
}

const WorkspaceContext = createContext<WorkspaceContextType>({} as WorkspaceContextType);

export const useWorkspace = () => {
    const context = useContext(WorkspaceContext);
    if (!context) {
        throw new Error('useWorkspace must be used within a WorkspaceProvider');
    }
    return context;
};

export const WorkspaceProvider = ({ children }: { children: React.ReactNode }) => {
    const { user } = useAuth();

    const [usuarioSistema, setUsuarioSistema] = useState<UsuarioSistema | null>(null);
    const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
    const [activeWorkspace, setActiveWorkspace] = useState<Workspace | null>(null);
    const [activeRole, setActiveRole] = useState<PapelWorkspace | null>(null);
    const [workspaceUsers, setWorkspaceUsers] = useState<WorkspaceUser[]>([]);

    const [loadingWorkspaces, setLoadingWorkspaces] = useState(true);

    // 1. Fetch UsuarioSistema global
    useEffect(() => {
        const fetchUsuarioSistema = async () => {
            if (!user) {
                setUsuarioSistema(null);
                return;
            }
            try {
                const docRef = doc(db, 'users', user.uid);
                const docSnap = await getDoc(docRef);
                if (docSnap.exists()) {
                    setUsuarioSistema({ id: docSnap.id, ...docSnap.data() } as UsuarioSistema);
                } else {
                    // Fallback se não existir no banco ainda (Criação retroativa/self-healing)
                    const newUserDoc = {
                        id: user.uid,
                        email: user.email || '',
                        nome: user.displayName || 'Usuário',
                        papelSistema: 'CLIENTE',
                        criadoEm: new Date(),
                        status: 'ativo'
                    };

                    try {
                        await setDoc(docRef, {
                            email: newUserDoc.email,
                            nome: newUserDoc.nome,
                            papelSistema: newUserDoc.papelSistema,
                            criadoEm: newUserDoc.criadoEm,
                            status: newUserDoc.status
                        });
                    } catch (e) {
                        console.error("Erro ao tentar fazer self-healing do user", e);
                    }

                    setUsuarioSistema(newUserDoc as UsuarioSistema);
                }
            } catch (error) {
                console.error("Erro ao buscar usuário do sistema", error);
            }
        };
        fetchUsuarioSistema();
    }, [user]);

    // 2. Fetch Workspaces permitidos para o Usuario
    useEffect(() => {
        const fetchWorkspaces = async () => {
            if (!user) {
                setWorkspaces([]);
                setActiveWorkspace(null);
                setActiveRole(null);
                setLoadingWorkspaces(false);
                return;
            }

            setLoadingWorkspaces(true);
            try {
                // Obter os links do usuário com as empresas
                const wuQuery = query(collection(db, 'workspace_users'), where('userId', '==', user.uid));
                const wuSnapshot = await getDocs(wuQuery);

                const wuList = wuSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as WorkspaceUser));
                setWorkspaceUsers(wuList);

                if (wuList.length > 0) {
                    // Buscar as empresas associadas
                    const workspaceIds = wuList.map(wu => wu.workspaceId);
                    // Firestore 'in' query has a limit of 10. For production with >10, chunking is needed.
                    // Assumindo que 1 user tem <= 10 workspaces por padrão. Para consultores com mais, 
                    // a query precisa ser refatorada para batches ou buscar todos em que o consultorResponsavelId == user.uid

                    let fetchedWorkspaces: Workspace[] = [];

                    const MAX_IN_CLAUSE = 10;
                    for (let i = 0; i < workspaceIds.length; i += MAX_IN_CLAUSE) {
                        const chunk = workspaceIds.slice(i, i + MAX_IN_CLAUSE);
                        const wQuery = query(collection(db, 'workspaces'), where('__name__', 'in', chunk));
                        const wSnapshot = await getDocs(wQuery);
                        const chunkWorkspaces = wSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Workspace));
                        fetchedWorkspaces = [...fetchedWorkspaces, ...chunkWorkspaces];
                    }

                    setWorkspaces(fetchedWorkspaces);

                    // Auto-selecionar o primeiro
                    if (fetchedWorkspaces.length > 0) {
                        const firstW = fetchedWorkspaces[0];
                        setActiveWorkspace(firstW);
                        const role = wuList.find(w => w.workspaceId === firstW.id)?.roleWorkspace || 'VIEWER';
                        setActiveRole(role);
                    }
                } else {
                    // O usuário não tem nenhum workspace (talvez seja o primeiro login)
                    setWorkspaces([]);
                }
            } catch (error) {
                console.error("Erro ao buscar workspaces", error);
            } finally {
                setLoadingWorkspaces(false);
            }
        };

        fetchWorkspaces();
    }, [user]);

    const setActiveWorkspaceId = (id: string) => {
        const found = workspaces.find(w => w.id === id);
        if (found) {
            setActiveWorkspace(found);
            const role = workspaceUsers.find(wu => wu.workspaceId === id)?.roleWorkspace || 'VIEWER';
            setActiveRole(role);
        }
    };

    const value = useMemo(() => ({
        workspaces,
        activeWorkspace,
        activeRole,
        usuarioSistema,
        setActiveWorkspaceId,
        loadingWorkspaces
    }), [workspaces, activeWorkspace, activeRole, usuarioSistema, loadingWorkspaces]);

    return (
        <WorkspaceContext.Provider value={value}>
            {children}
        </WorkspaceContext.Provider>
    );
};
