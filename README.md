# Reencontrar — Portal de Achados e Perdidos Digital — Val do Rio

PAP 2026 · TISO24 · Salvador Carvalho (n.º 5700) e Max Oliveira (n.º 5879)

Node.js + Express + PostgreSQL, frontend em HTML/CSS/JavaScript. O deploy é automático: todo push na `main` publica a aplicação.

## Como pôr a funcionar (local)

```bash
cp .env.example .env
npm install
npm run db:local     # Postgres embutido (PGlite), sem instalar nada — deixar este terminal aberto
npm run db:migrar    # noutro terminal: cria as tabelas, categorias e locais
npm run db:seed      # carrega as contas e objetos de teste
npm run dev          # http://localhost:3000
```

Quem tiver Docker pode usar `npm run db:up` em vez de `npm run db:local`.

## Contas de teste (password: `teste123`)

Só existem localmente, depois do `npm run db:seed`.

| Email | Tipo |
|---|---|
| secretaria@valdorio.net | admin (vê o Painel da Secretaria) |
| salvador@valdorio.net | aluno |
| max@valdorio.net | aluno |

## Conta da secretaria (produção)

Em produção não há contas de teste. Para criar a conta admin da secretaria:

```bash
npm run admin:criar   # no PowerShell/cmd (esconde a password); cria uma migração com a password encriptada
git add migracoes && git commit -m "Conta da secretaria"
# depois publicar como em "Publicar" (com a revisão do guardião)
```

No deploy seguinte a conta fica criada. O mesmo comando serve para trocar a password.

⚠️ O registo não confirma o email: se alguém já se tiver registado com o email da secretaria, essa conta passa a ser a da secretaria (com a nova password, o nome escolhido e sem turma) e fica com os objetos e pedidos que essa pessoa publicou. Antes de publicar, confirmar no painel se o email já tem conta.

## Publicar

Publica-se fazendo push para a `main` do repositório `TGOO-Worldwide/reencontrar`. Num clone desse repositório:

```bash
git push origin main
```

(Na máquina de desenvolvimento original o remote da TGOO chama-se `tgoo` e o `origin` é o repositório antigo em MySQL: aí usa-se `git push tgoo HEAD:main`.) Com o Claude Code, o guardião tem de aprovar o commit antes do push — ver `CLAUDE.md`.

Em 2 a 4 minutos a nova versão está no ar. Em cada deploy o servidor aplica sozinho as migrações (`scripts/migrar.js`) e arranca o Express na porta 3000.

Se o deploy não atualizar, abrir o separador **Actions** deste repositório: o workflow **CI** aplica as migrações num Postgres, arranca o servidor, testa o `/api/health` e constrói a imagem Docker — mostra o erro.

## Base de dados

As alterações à base de dados são ficheiros SQL na pasta `migracoes/`, aplicados por ordem do nome:

```
migracoes/001_estrutura.sql
migracoes/002_adiciona_coluna_x.sql   <- próxima alteração
```

Nunca editar uma migração já publicada; criar uma nova. A tabela `migracoes` regista as que já foram aplicadas.

## Fotos e ficheiros

O contentor é recriado a cada deploy, por isso as fotos enviadas vão para a pasta persistente `STORAGE_DIR` (em produção, no disco do servidor; localmente `./storage`, fora do Git). São servidas em `/uploads/<nome>`.

## Variáveis de ambiente

| Variável | Para quê |
|---|---|
| `DATABASE_URL` | ligação ao PostgreSQL (em produção é preenchida pelo servidor) |
| `PORT` | porta do servidor (produção: 3000) |
| `STORAGE_DIR` | pasta persistente para as fotos |
| `JWT_SECRET` | opcional — se faltar, é gerado e guardado em `STORAGE_DIR/.jwt-secret` |

Nova variável? Adicionar em `.env.example` com um valor de exemplo e pedir ao responsável pela infraestrutura para a registar em produção.

## Estrutura

```
├── migracoes/              estrutura da base de dados (SQL, aplicado em cada deploy)
├── scripts/
│   ├── migrar.js           aplica as migrações em falta
│   ├── seed.js             dados de teste (só local)
│   └── dados-teste.sql
├── src/
│   ├── server.js           arranque do Express, rotas gerais e /api/health
│   ├── db.js               ligação ao PostgreSQL (pool)
│   ├── config.js           pasta persistente e segredo JWT
│   ├── middleware/auth.js  verificação do token JWT
│   ├── routes/auth.js      registo e login (bcrypt)
│   ├── routes/itens.js     publicar, listar, ver, upload de fotos
│   ├── routes/reclamacoes.js  "Isto é meu!", aprovação, código/QR, entrega
│   └── utils/match.js      algoritmo de correspondência perdido ↔ encontrado
├── public/                 frontend (HTML, CSS, JavaScript)
├── Dockerfile              imagem de produção
└── docker-entrypoint.sh    migrações + arranque no servidor
```

## Rotas da API

| Método | Rota | Quem | Para quê |
|---|---|---|---|
| POST | /api/auth/registo | todos | criar conta (só @valdorio.net) |
| POST | /api/auth/login | todos | iniciar sessão |
| GET | /api/itens | todos | listar com pesquisa e filtros |
| GET | /api/itens/:id | todos | detalhe + correspondências |
| POST | /api/itens | com sessão | publicar (com foto) |
| DELETE | /api/itens/:id | autor / secretaria | arquivar |
| POST | /api/reclamacoes | com sessão | "Isto é meu!" |
| GET | /api/reclamacoes/minhas | com sessão | os meus pedidos (+ QR Code) |
| GET | /api/reclamacoes | secretaria | todos os pedidos |
| PATCH | /api/reclamacoes/:id | secretaria | aprovar / rejeitar |
| POST | /api/reclamacoes/entregar | secretaria | confirmar entrega com o código |
| GET | /api/categorias, /api/locais, /api/estatisticas | todos | listas e números |
| GET | /api/health | servidor | 200 quando a aplicação e a base de dados funcionam |
