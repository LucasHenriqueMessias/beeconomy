# Beenance - Sistema de Fluxo de Caixa

Um sistema completo de controle de fluxo de caixa desenvolvido com Next.js, Firebase e Tailwind CSS.

## 🚀 Tecnologias

- **Frontend**: Next.js 15 com TypeScript
- **Backend**: Firebase (Firestore + Auth)
- **Estilização**: Tailwind CSS
- **Gráficos**: Chart.js + React Chart.js 2
- **Formulários**: React Hook Form
- **Notificações**: React Hot Toast
- **Ícones**: Lucide React
- **Deploy**: Vercel

## 📋 Funcionalidades

### ✅ Implementadas
- **Autenticação**: Login e registro com Firebase Auth
- **Dashboard**: Visão geral com gráficos e resumos financeiros
- **Lançamentos**: Formulário para adicionar entradas e saídas
- **Navegação**: Layout responsivo com sidebar
- **Validação**: Formulários com validação completa
- **Feedback**: Toasts para ações do usuário

### 🔄 Em Desenvolvimento
- **Lançamentos**: Lista completa com filtros e busca
- **Categorias**: CRUD completo de categorias
- **Relatórios**: Exportação CSV/PDF e gráficos avançados
- **Perfil**: Alteração de senha e preferências
- **Dark Mode**: Tema escuro
- **Firestore Rules**: Regras de segurança

## 🛠️ Instalação e Configuração

### Pré-requisitos
- Node.js 18+ 
- NPM ou Yarn
- Conta no Firebase

### 1. Clone e instale dependências
```bash
# Navegar para o diretório do projeto
cd beenance

# Instalar dependências
npm install
```

### 2. Configurar Firebase
1. Crie um projeto no [Firebase Console](https://console.firebase.google.com)
2. Ative Authentication (Email/Password)
3. Crie um banco Firestore
4. Copie as credenciais do projeto

### 3. Configurar variáveis de ambiente
Renomeie `.env.local` e configure:
```env
NEXT_PUBLIC_FIREBASE_API_KEY=sua_api_key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=seu_projeto.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=seu_projeto_id
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=seu_projeto.appspot.com
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=seu_sender_id
NEXT_PUBLIC_FIREBASE_APP_ID=seu_app_id
```

### 4. Executar o projeto
```bash
# Desenvolvimento
npm run dev

# Build para produção
npm run build

# Executar build
npm start
```

## 📁 Estrutura do Projeto

```
src/
├── app/                    # App Router do Next.js
│   ├── page.tsx           # Página de login
│   └── dashboard/         # Páginas do dashboard
├── components/            # Componentes reutilizáveis
├── contexts/             # Context API (Auth)
├── lib/                  # Configurações (Firebase)
├── types/                # Tipos TypeScript
└── utils/                # Utilitários
```

## 🔥 Firebase - Estrutura do Firestore

```
users/{userId}/
├── lancamentos/          # Lançamentos financeiros
│   ├── id: string
│   ├── tipo: 'entrada' | 'saida'
│   ├── valor: number
│   ├── categoria: string
│   ├── dataCompetencia: Timestamp
│   ├── dataVencimento: Timestamp
│   ├── descricao: string
│   ├── status: 'pendente' | 'pago' | 'vencido'
│   └── timestamps
└── categorias/           # Categorias personalizadas
    ├── id: string
    ├── nome: string
    ├── cor: string
    ├── tipo: 'entrada' | 'saida' | 'ambos'
    └── timestamps
```

## 🎯 Como Usar

1. **Primeiro acesso**: Crie uma conta na tela inicial
2. **Dashboard**: Visualize resumo financeiro e gráficos
3. **Novo Lançamento**: Adicione entradas e saídas
4. **Lançamentos**: Gerencie todos os lançamentos
5. **Categorias**: Organize por categorias
6. **Relatórios**: Exporte dados e visualize análises
7. **Perfil**: Configure preferências e segurança

## 🚀 Deploy

### Vercel (Recomendado)
```bash
# Instalar Vercel CLI
npm i -g vercel

# Deploy
vercel

# Configurar variáveis de ambiente no dashboard da Vercel
```

### Firebase Hosting
```bash
# Instalar Firebase CLI
npm i -g firebase-tools

# Build do projeto
npm run build

# Deploy
firebase deploy
```

## 🔐 Segurança

- Autenticação Firebase Auth
- Regras Firestore por usuário
- Validação client e server-side
- Variáveis de ambiente protegidas

## 📱 Responsividade

- Design mobile-first
- Sidebar responsiva
- Cards adaptáveis
- Gráficos responsivos

## 🎨 Customização

- Tailwind CSS para estilização
- Componentes modulares
- Tema claro/escuro (em desenvolvimento)
- Cores e ícones customizáveis

## 🤝 Contribuição

1. Fork o projeto
2. Crie uma branch para sua feature
3. Commit suas mudanças
4. Push para a branch
5. Abra um Pull Request

## 📄 Licença

Este projeto está sob a licença MIT. Veja o arquivo [LICENSE](LICENSE) para detalhes.

## 📞 Suporte

Para dúvidas ou suporte, abra uma issue no GitHub.

---

**Desenvolvido com ❤️ para controle financeiro eficiente**
