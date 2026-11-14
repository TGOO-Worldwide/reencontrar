# Reencontrar — regras do projeto

Portal de Achados e Perdidos da Escola Profissional Val do Rio (PAP TISO24). Responder sempre em **português**; código, comentários e mensagens de erro em **português de Portugal**, no estilo didático que já existe (comentários curtos a explicar o *porquê* — é um projeto escolar avaliado).

## Stack e deploy

- Node.js 22 + Express 5 (CommonJS), frontend em HTML/CSS/JS simples em `public/` (sem framework, sem build).
- PostgreSQL via `pg`, através do adaptador `src/db.js` (as rotas escrevem `?`; `pool.query` devolve `[linhas, { affectedRows }]`; um INSERT que precisa do id usa `RETURNING id`).
- Produção: **Coolify**, repositório `TGOO-Worldwide/reencontrar` (remote `tgoo`), em https://reencontrar.apps.tgoo.eu. **Cada push na `main` faz deploy imediato.** O remote `origin` (`geekgrood/Projeto_Reencontrar`) é a versão antiga em MySQL — não fazer push para lá sem pedido explícito.
- Dockerfile → `docker-entrypoint.sh` corre `scripts/migrar.js` e depois `node src/server.js` na porta 3000, como utilizador sem privilégios. Healthcheck: `GET /api/health`.
- Em produção só existem as variáveis `DATABASE_URL`, `PORT`, `STORAGE_DIR` (e as que o responsável da infraestrutura registar). Qualquer variável nova tem de ter um valor por omissão seguro ou ir para `.env.example` e ser pedida.
- O contentor é recriado a cada deploy: tudo o que tem de sobreviver vai para `STORAGE_DIR` (`src/config.js`). Fotos em `STORAGE_DIR/uploads`, servidas em `/uploads`.

## Invariantes (o guardião bloqueia o que as violar)

1. **Migrações:** alterações à base de dados só em ficheiros novos `migracoes/NNN_descricao.sql`. Nunca editar nem apagar uma migração já commitada. Cada migração tem de funcionar numa base que já tem as anteriores aplicadas (produção tem dados reais).
2. **Dados de teste nunca em produção:** contas `teste123`, itens de exemplo, etc. ficam em `scripts/dados-teste.sql` (só `npm run db:seed`, local). Contas admin de produção só via `npm run admin:criar` (corre o utilizador; a password nunca passa pelo assistente).
3. **SQL sempre parametrizado** (`?` + array de parâmetros). Nunca concatenar input do utilizador em SQL.
4. **HTML no frontend:** todo o texto vindo da API passa por `seguro()` antes de entrar em `innerHTML`.
5. **Autorização no servidor:** rotas que alteram dados usam `autenticar`; ações da secretaria usam `soStaff`. Nunca confiar em verificações só do frontend.
6. **Segredos:** nunca commitar `.env`, passwords, tokens ou hashes de contas reais fora de uma migração gerada por `admin:criar`. `JWT_SECRET` vem do ambiente ou de `STORAGE_DIR/.jwt-secret`.
7. **Deploy:** quem autoriza o deploy é o utilizador. O guardião revê o código antes do push e o veredito é relatado ao utilizador, mas não é ele que decide. Nada de `push --force` na `main`.
8. **Line endings:** `*.sh` e `Dockerfile` em LF (`.gitattributes`) — CRLF parte o contentor.
9. **Dependências:** só as necessárias; `npm ci` em produção usa o `package-lock.json`, que tem de vir no mesmo commit que o `package.json`.

## Comandos

```bash
npm run db:local     # Postgres embutido (PGlite) em localhost:5432 — deixar aberto
npm run db:migrar    # aplica migrações em falta
npm run db:seed      # dados de teste (só local)
npm run dev          # servidor com reinício automático (PORT do .env; aqui 3450)
npm run check        # verificação de sintaxe de todos os .js
```

Não há testes automáticos: verificar com `npm run check`, migrações aplicadas a uma base limpa **e** a uma já migrada, e pedidos reais à API (curl) ou no browser.

## Guardião

Existe um agente revisor, `guardiao` (`.claude/agents/guardiao.md`), que fiscaliza todos os pedidos:

- **Antes de alterar ficheiros** num pedido com risco (base de dados, autenticação, uploads, deploy, dependências, dados pessoais), descrever o plano ao guardião e seguir as objeções dele.
- **Depois de alterar ficheiros e antes de dizer que está feito**, chamar o guardião para rever o diff. Corrigir tudo o que ele marcar como BLOQUEADO; relatar ao utilizador as ressalvas que ficarem.
- **Antes de `git push`**: o guardião tem de aprovar o `HEAD` exato (grava `.claude/guardiao/aprovado`). O hook `.claude/hooks/guardiao.js` recusa o push sem isso, e recusa enviar qualquer commit que não seja o aprovado. Nesta máquina o push é `git push tgoo HEAD:main`.
- O veredito do guardião é relatado ao utilizador tal como veio — não suavizar nem omitir.
- Se o guardião aprovar mas não conseguir gravar a aprovação (o hook não o reconhecer), o utilizador pode gravá-la no seu próprio terminal: `git rev-parse HEAD > .claude/guardiao/aprovado`. O assistente nunca a grava por si.

O hook é um **guarda-corpo contra enganos, não uma barreira de segurança**: um script ou alias pode contorná-lo. Contornar o hook de propósito é proibido — se uma regra estiver a bloquear trabalho legítimo, pára e diz ao utilizador.
