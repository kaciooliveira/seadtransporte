<div align="center">
  <h1>🚌 SEAD Transporte</h1>
  <p>Sistema de Gestão de Logística e Escala de Motoristas</p>
  <p><strong>SEAD — Secretaria de Estado de Administração de Goiás</strong></p>
</div>

---

## ⚡ Deploy Rápido

### Railway (Recomendado — Grátis)

1. Crie conta em [railway.app](https://railway.app)
2. Clique em **New Project → Deploy from GitHub Repo**
3. Selecione este repositório
4. Vá em **Variables** e adicione:
   ```
   JWT_SECRET=<gere uma chave forte>
   ADMIN_PASSWORD=<sua senha admin>
   KACIO_PASSWORD=<sua senha pessoal>
   NODE_ENV=production
   DATA_DIR=/data
   ```
5. Vá em **Volumes** → Add Volume → Mount em `/data`
6. O deploy acontece automaticamente ✅

### Render (Alternativa Grátis)

1. Crie conta em [render.com](https://render.com)
2. Clique em **New → Web Service → Connect a repository**
3. O arquivo `render.yaml` já configura tudo automaticamente
4. Adicione as variáveis `ADMIN_PASSWORD` e `KACIO_PASSWORD` manualmente

### Hostinger VPS / Servidor próprio (Docker)

```bash
# Clone o repositório
git clone <seu-repo> sead-transporte
cd sead-transporte

# Crie o .env com suas variáveis
cp .env.example .env
nano .env  # edite as variáveis

# Suba com Docker
docker build -t sead-transporte .
docker run -d \
  --name sead-transporte \
  -p 3000:3000 \
  --env-file .env \
  -v sead-data:/data \
  sead-transporte
```

---

## 🛠 Desenvolvimento Local

**Pré-requisitos:** Node.js 18+

```bash
# 1. Instale dependências
npm install

# 2. Crie o arquivo de ambiente
cp .env.example .env
# Edite o .env com suas configurações locais

# 3. Rode em modo desenvolvimento
npm run dev
```

Acesse: `http://localhost:3000`

**Credenciais padrão:**
- Email: `admin@admin` / Senha: definida em `ADMIN_PASSWORD`

---

## 🗂 Estrutura do Projeto

```
sead-transporte/
├── src/
│   ├── pages/          # Telas da aplicação (React)
│   ├── components/     # Componentes reutilizáveis
│   ├── lib/            # API client e utilitários
│   └── server_db.ts    # Conexão com SQLite
├── routes/
│   ├── configuracoes.ts
│   └── relatorios.ts
├── server.ts           # Servidor Express + Vite
├── railway.json        # Config Railway
├── render.yaml         # Config Render
└── Dockerfile          # Config Docker
```

---

## 🔐 Segurança em Produção

- Gere um `JWT_SECRET` forte: `node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"`
- Nunca suba o arquivo `.env` para o repositório
- Nunca suba o arquivo `.db` para o repositório
- Troque as senhas padrão antes do primeiro deploy

---

## 📦 Banco de Dados

O sistema usa **SQLite** com persistência via volume em `/data`.

- **Railway:** Configure um Volume montado em `/data`
- **Render:** O `render.yaml` já configura o disco automaticamente
- **Docker:** Use `-v sead-data:/data` no `docker run`

---

<div align="center">
  <p>Desenvolvido por <strong>KEST Digital — Soluções Inteligentes</strong></p>
  <p>© 2025 Raimundo Kácio de Oliveira — Goiânia, Goiás, Brasil</p>
</div>
