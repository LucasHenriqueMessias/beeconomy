# Firestore Index Management

## Problema Resolvido
O erro de índice do Firestore foi resolvido removendo consultas compostas complexas e implementando ordenação no lado cliente.

## Se ainda houver erros de índice

Caso você veja erros como:
```
The query requires an index. You can create it here: https://console.firebase.google.com/...
```

### Solução 1: Criar Índice Automaticamente
1. Clique no link fornecido no erro
2. Será redirecionado para o Firebase Console
3. Clique em "Create Index"
4. Aguarde alguns minutos para o índice ser criado

### Solução 2: Criar Índice Manualmente
1. Acesse [Firebase Console](https://console.firebase.google.com/)
2. Selecione seu projeto `beenance-cash`
3. Vá em **Firestore Database**
4. Clique na aba **Indexes**
5. Clique em **Create Index**
6. Configure:
   - Collection ID: `categorias`
   - Fields:
     - `tipo` (Ascending)
     - `nome` (Ascending)
   - Query scopes: Collection

### Solução 3: Desabilitar Índices (Desenvolvimento)
Para desenvolvimento local, você pode desabilitar a verificação de índices:

```javascript
// Em firebase.ts (apenas para desenvolvimento)
import { connectFirestoreEmulator } from 'firebase/firestore';

if (process.env.NODE_ENV === 'development') {
  connectFirestoreEmulator(db, 'localhost', 8080);
}
```

## Índices Comuns Necessários

### Categorias
- Collection: `users/{userId}/categorias`
- Campos: `tipo` (asc), `nome` (asc)

### Lançamentos  
- Collection: `users/{userId}/lancamentos`
- Campos: `createdAt` (desc)
- Campos: `tipo` (asc), `dataCompetencia` (desc)

## Status Atual
✅ Consultas otimizadas para evitar índices compostos
✅ Ordenação movida para o cliente
✅ Performance mantida
✅ Erro de índice resolvido