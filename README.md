# ⚽ Craque Manager

Manager de futebol **online multiplayer**, mobile-first, com **base de dados real** de times,
ligas, jogadores e nações. Você e seus amigos assumem clubes reais na mesma liga, definem
formação/escalação/tática e o motor simula as partidas rodada a rodada ao longo de uma temporada.

- **Online / remoto** — entra pelo link/código da liga, sem cadastro (identidade leve salva no aparelho).
- **Sem senha** — apelido + código da liga. O host controla o avanço das rodadas.
- **IA** — clubes sem técnico humano são controlados pela IA (dá pra jogar sozinho também).
- **Mobile-first / PWA** — instalável no celular.

## Como se joga
1. **Criar liga** → escolha a competição (Brasileirão, Premier League, La Liga, Serie A, Bundesliga, Ligue 1).
2. Compartilhe o **código** com os amigos; cada um **assume um clube** livre. O resto é IA.
3. O **host inicia a temporada** (gera a tabela de jogos, returno duplo).
4. Cada manager define **formação + escalação (XI) + tática** (mentalidade e ritmo).
5. O **host clica “Simular próxima rodada”** → placares, classificação, artilharia, condição física,
   cartões/suspensões e lesões são atualizados para todos.
6. Repita até o fim → **campeão**. O estado persiste; volte quando quiser pelo link.

## Stack
- **Next.js 16** (App Router, TypeScript) + **Tailwind CSS 4**
- **Prisma 6** + **SQLite** (dev) / **PostgreSQL** (produção)
- **TanStack Query** (polling leve para “quase tempo real”)
- Motor de partida próprio: **determinístico** (RNG semeado + Poisson), roda no servidor

## Rodando localmente
Pré-requisitos: Node 20+.

```bash
npm install
npm run db:push     # cria o schema no SQLite (prisma/dev.db)
npm run db:seed     # popula a base real a partir de data/players.json
npm run dev         # http://localhost:3000
```

Testes do motor de partida:
```bash
npm test
```

Regerar a base real a partir do CSV bruto (opcional — o `data/players.json` já vem pronto):
```bash
# baixe o players_20.csv (link em "Base de dados") e rode:
node scripts/build-data.mjs caminho/para/players.csv
```

## Painel Admin (`/admin`)
Painel restrito para **você** curar o catálogo (competições, clubes, jogadores) de forma visual:
editar **nacionalidades, valores, atributos, posições, idade e overall**, fazer **transferências**
(mover jogador entre clubes), **adicionar/remover** jogadores e **apagar ligas** (saves).

- Acesso protegido pela variável de ambiente **`ADMIN_KEY`** (defina uma chave forte). Sem ela, o painel
  fica desativado. O login guarda um cookie de sessão assinado (HMAC); toda rota `/api/admin/*` exige ele.
- As edições valem para o **catálogo** — ou seja, para as **próximas ligas** criadas. Ligas já em andamento
  mantêm o snapshot do momento em que começaram.
- O OVR do clube é **recalculado automaticamente** (média dos 14 melhores) ao editar/transferir jogadores.

Acesse em `/admin` (ex.: `http://localhost:3000/admin`) e informe a `ADMIN_KEY`.

## Deploy (Vercel + Vercel Postgres)
O schema já usa **PostgreSQL** (`provider = "postgresql"`). Passo a passo:

1. **GitHub:** crie um repositório (privado) e suba o código:
   ```bash
   git remote add origin https://github.com/<voce>/<repo>.git
   git push -u origin master
   ```
2. **Vercel — importar:** em [vercel.com/new](https://vercel.com/new), importe o repositório
   (framework Next.js é detectado automaticamente) e faça o primeiro deploy.
3. **Banco (Vercel Postgres):** no projeto → aba **Storage** → **Create Database** → **Postgres** →
   conecte ao projeto. A Vercel injeta as variáveis de conexão. Garanta que exista uma
   env var **`DATABASE_URL`** com a *connection string* (se a Vercel criar com outro nome, ex.
   `POSTGRES_PRISMA_URL`, adicione `DATABASE_URL` com esse mesmo valor).
4. **Env var do admin:** em **Settings → Environment Variables**, adicione **`ADMIN_KEY`** (chave forte).
5. **Criar tabelas + semear** (uma vez, do seu PC apontando para o banco da Vercel):
   ```bash
   # PowerShell — cole a connection string do Vercel Postgres:
   $env:DATABASE_URL="postgresql://...";  npm run db:push;  npm run db:seed
   ```
6. **Redeploy** na Vercel (para aplicar as env vars) e abra a URL. Crie a liga e mande o link. 🎉

> O `postinstall` roda `prisma generate` no build da Vercel. No serverless o SQLite não persiste —
> por isso a produção usa Postgres. Se o `db push` reclamar de pooling, use a connection string
> **direct/unpooled** só para o push/seed.

## Base de dados (fontes e créditos)
- **Top-5 Europa:** dataset estilo FC/FIFA (`players_20.csv`) — jogador, clube, liga, nação, posição,
  overall/potencial e atributos. Curado em `data/players.json` via `scripts/build-data.mjs`.
  Fonte: <https://raw.githubusercontent.com/ifrankandrade/data-visualization/main/datasets/players_20.csv>
- **Brasileirão (20 clubes):** **Sofascore** — nota média de desempenho por jogador na Série A 2026.
  O **overall é derivado da nota** (com regressão por nº de jogos) em `scripts/build-brasileirao.mjs`;
  dados brutos em `data/sofascore_brasileirao_2026_raw.txt`. Nomes/posições/notas reais.
- **Domínio público (referência):** [openfootball](https://github.com/openfootball).

Para regenerar o Brasileirão a partir dos dados brutos:
```bash
node scripts/build-brasileirao.mjs && npm run db:seed
```

### Limitações conhecidas
- **Brasileirão:** o endpoint de notas do Sofascore não traz nacionalidade/idade/valor, então **a nação
  fica como "Brasil"** para todos (jogadores estrangeiros não são distinguidos) e idade/valor de mercado
  são estimativas cosméticas (não afetam a simulação — o motor usa posição + atributos derivados do overall).
- A distribuição de força dos clubes do Brasileirão é naturalmente equilibrada (liga parelha), o que gera
  jogos disputados e zebras.

## Roadmap (profundidade extra)
Mercado de transferências (lances entre amigos + agentes livres) · janelas de transferência · base/juniores
e evolução de potencial · copas mata-mata · finanças/orçamento · multi-temporadas (acesso/rebaixamento) ·
narração de partida ao vivo (SSE/realtime) · notificações · “liga dos sonhos” (clubes de competições
diferentes na mesma tabela).

---
Feito com Next.js. Dados de futebol usados para fins pessoais/educacionais.
