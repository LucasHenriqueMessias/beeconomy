# Sistema de Fluxo de Caixa - Instruções para Copilot

Este é um sistema completo de fluxo de caixa desenvolvido com Next.js, Firebase e Tailwind CSS.

## Estrutura do Projeto
- Framework: Next.js com TypeScript
- Backend: Firebase (Firestore + Auth)
- Estilização: Tailwind CSS
- Hospedagem: Vercel ou Firebase Hosting

## Funcionalidades Implementadas
- Autenticação com Firebase Auth
- Dashboard com gráficos e resumos
- Gestão de lançamentos financeiros
- Sistema de categorias
- Relatórios e exportação
- Perfil do usuário
- Modo escuro
- Responsividade completa

## Estrutura Firestore
- `/users/{userId}/lancamentos`
- `/users/{userId}/categorias`

## Comandos Úteis
- `npm run dev` - Executar em desenvolvimento
- `npm run build` - Build para produção
- `npm run start` - Executar build de produção