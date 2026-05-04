# 🤖 AI Auto Site Builder

Sistema fullstack que gera sites com IA, sobe no GitHub e faz deploy no Vercel automaticamente.

## 📁 Estrutura

```
ai-auto-site-builder/
  /frontend        ← React App (interface)
  /backend         ← Node.js + Express (API)
  README.md
```

## ⚙️ Tokens necessários

| Token | Onde obter |
|---|---|
| OPENAI_API_KEY | https://platform.openai.com/api-keys |
| GITHUB_TOKEN | https://github.com/settings/tokens (scope: repo) |
| VERCEL_TOKEN | https://vercel.com/account/tokens |

> ⚠️ Conecte sua conta GitHub ao Vercel antes em: Vercel > Settings > Integrations > GitHub

## 🖥️ Rodar localmente

### Backend
```bash
cd backend
cp .env.example .env
# Preencha o .env com seus tokens
npm install
npm run dev        # http://localhost:3001
```

### Frontend
```bash
cd frontend
npm install
npm start          # http://localhost:3000
```

## 🌐 Deploy em produção

### Backend → Render.com (gratuito)
1. New > Web Service > conecte este repo
2. Root Directory: `backend`
3. Build: `npm install` | Start: `npm start`
4. Adicione as 3 variáveis de ambiente no painel
5. Copie a URL gerada (ex: `https://meu-backend.onrender.com`)

### Frontend → Vercel
1. Atualize o proxy no `frontend/package.json` para a URL do Render
2. `cd frontend && npm run build`
3. `vercel deploy --prod`

## 🔧 Stack

- **Frontend**: React 18
- **Backend**: Node.js + Express
- **IA**: OpenAI GPT-4o
- **Repositórios**: GitHub REST API v3
- **Deploy**: Vercel API v13
