# Reencontrar: análise funcional e plano técnico (só auditoria, nenhum ficheiro alterado)

Li tudo isto: `src/` (server, config, db, middleware/auth, routes/auth|itens|reclamacoes, utils/match), `scripts/` (migrar, seed, dados-teste.sql, criar-admin), `migracoes/001_estrutura.sql`, todos os `public/*.html`, `public/js/comum.js`, mais `CLAUDE.md`, `Dockerfile`, `docker-entrypoint.sh` e `.claude/agents/guardiao.md`. Estado do git: 3 commits. Ainda não estão commitados `scripts/criar-admin.js`, `CLAUDE.md`, `.claude/`, os PNG da marca e as alterações a `dados-teste.sql`, `seed.js`, `package.json` e `README`.

---

## 1. Pedido vs. estado atual

| Pedido | Estado atual | Veredito |
|---|---|---|
| O aluno reporta um PERDIDO em poucos passos | `publicar.html` mostra um formulário único com perdido/encontrado, título, categoria, local, tamanho, cor, data, descrição e foto | **Parcial**. Não há passos e são campos a mais |
| Categoria + descrição livre obrigatórias | A API obriga a `titulo`, `tipo`, `data_ocorrencia` e `categoria_id`. A `descricao` é **opcional** | **Contradiz**. A descrição tem de passar a obrigatória e o título a opcional ou gerado |
| Foto opcional no perdido | Existe | Já existe. Falta comprimir no cliente e corrigir a segurança (ver §4) |
| O aluno vê o estado: pendente / encontrado / não encontrado | `conta.html` só lista as **reclamações** ("Isto é meu!"). Os perdidos que o aluno publicou não aparecem em lado nenhum com estado | **Falta** |
| Só a secretaria regista ENCONTRADOS | **Qualquer aluno** publica "Encontrei" (`POST /api/itens` só tem `autenticar`) | **Contradiz** |
| Foto obrigatória no encontrado (câmara ou ficheiro) | Foto opcional, `accept` sem `capture` | **Falta** |
| Encontrado com descrição, categoria, data e local | Local e descrição opcionais | **Parcial** |
| Correspondência perdido↔encontrado com sugestões automáticas | `match.js` calcula uma pontuação e `GET /api/itens/:id` mostra até 3 sugestões a **qualquer visitante**. Não há forma de **confirmar** uma correspondência nem nenhuma ligação guardada | **Parcial**. Falta a ligação persistida e a ação da secretaria |
| Estados do perdido: pendente → encontrado → devolvido / não encontrado | `itens.estado` ∈ ativo/reclamado/devolvido/arquivado é **comum** aos dois tipos. "reclamado" vem de reclamações e não de correspondências | **Falta** |
| Estados do encontrado: por levantar → entregue | Usa ativo/reclamado → devolvido (só através de reclamação + código) | **Parcial**. O fluxo de entrega com código/QR existe e pode ser reaproveitado |
| Seed com 8–12 itens realistas, imagens e ciclo completo | 12 itens sem imagem, 2 reclamações pendentes, nenhum ciclo concluído | **Falta** |
| Hero com vídeo | O hero só tem texto e pesquisa | **Falta** (só reservar o lugar) |
| Marca Val do Rio | O topo usa um ícone Lucide e o texto "Achados & Perdidos". O favicon e o logótipo não estão ligados | **Falta**. Os PNG (127–152 KB, 1254/2164 px) precisam de versões otimizadas |

**Defeitos encontrados durante a leitura** (corrigir na reconstrução):
1. **XSS por upload (crítico).** `filename` usa `path.extname(originalname)` e o `mimetype` é declarado pelo cliente. Um `x.html` enviado como `image/png` fica guardado como `.html` e é servido como `text/html` na mesma origem. O token JWT está em `localStorage`, por isso pode ser roubado.
2. O `fileFilter` rejeita **em silêncio** (`cb(null,false)`): o item é criado sem foto e sem erro. `LIMIT_FILE_SIZE` vai para o handler por omissão do Express e devolve 500 em HTML, não JSON.
3. `PATCH /api/reclamacoes/:id` não lê `affectedRows`: devolve um `codigo` mesmo quando o pedido já tinha sido decidido.
4. Aprovar uma reclamação não rejeita as outras do mesmo item. Podem existir 2 códigos aprovados, e o segundo continua a dar "entrega" de um item já devolvido.
5. `POST /api/reclamacoes` aceita itens `perdido`, `devolvido` ou `arquivado` (só o frontend esconde o botão). Rejeitar a reclamação deixa o item em `reclamado` para sempre.
6. Ids não numéricos (`/api/itens/abc`) fazem o Postgres falhar e dão 500.
7. **RGPD.** `GET /api/itens` e `GET /api/itens/:id` são públicos e devolvem `publicado_por` (nome completo de alunos menores). As sugestões de correspondência também ficam expostas a visitantes anónimos.
8. As fotos são guardadas tal como chegam, **com EXIF** (incluindo GPS de telemóveis).
9. Na entrega, o `rollback()` corre sem `BEGIN` se a 1.ª query falhar (inofensivo, mas gera ruído).

---

## 2. Modelo de dados: `migracoes/002_fluxo_perdidos_encontrados.sql`

**Decisão:** manter a tabela `itens` com `tipo`, trocar o vocabulário de `estado` para estados próprios de cada tipo, e criar a tabela `correspondencias` para a ligação perdido↔encontrado. Assim fica histórico das anulações, um código de levantamento e auditoria de quem confirmou. A tabela `reclamacoes` fica intacta, para os códigos já aprovados em produção continuarem válidos.

Estados por tipo:
- perdido: `pendente`, `encontrado`, `devolvido`, `nao_encontrado`, `arquivado`
- encontrado: `por_levantar`, `entregue`, `arquivado`

**Atenção:** `nao_encontrado` tem 14 caracteres e a coluna é `VARCHAR(12)`, por isso tem de ser alargada. O nome do CHECK foi gerado automaticamente (em princípio `itens_estado_check`), por isso deve ser removido de forma robusta.

```sql
-- 002: fluxo perdido (aluno) / encontrado (secretaria) + correspondências
ALTER TABLE itens ALTER COLUMN estado TYPE VARCHAR(20);
ALTER TABLE itens ALTER COLUMN estado DROP DEFAULT;          -- a API define sempre o estado de forma explícita

DO $$ DECLARE r RECORD; BEGIN                                 -- remove o CHECK antigo do estado, seja qual for o nome
  FOR r IN SELECT conname FROM pg_constraint
           WHERE conrelid = 'itens'::regclass AND contype = 'c'
             AND pg_get_constraintdef(oid) ILIKE '%estado%' LOOP
    EXECUTE format('ALTER TABLE itens DROP CONSTRAINT %I', r.conname);
  END LOOP; END $$;

UPDATE itens SET estado = CASE
  WHEN tipo='perdido'    AND estado IN ('ativo','reclamado') THEN 'pendente'
  WHEN tipo='encontrado' AND estado IN ('ativo','reclamado') THEN 'por_levantar'
  WHEN tipo='encontrado' AND estado = 'devolvido'            THEN 'entregue'
  ELSE estado END;                                            -- perdido devolvido / arquivado ficam iguais

ALTER TABLE itens ADD CONSTRAINT itens_estado_por_tipo CHECK (
  (tipo='perdido'    AND estado IN ('pendente','encontrado','devolvido','nao_encontrado','arquivado')) OR
  (tipo='encontrado' AND estado IN ('por_levantar','entregue','arquivado')));

CREATE TABLE correspondencias (
  id               INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  perdido_id       INTEGER NOT NULL REFERENCES itens(id) ON DELETE CASCADE,
  encontrado_id    INTEGER NOT NULL REFERENCES itens(id) ON DELETE CASCADE,
  estado           VARCHAR(12) NOT NULL DEFAULT 'confirmada' CHECK (estado IN ('confirmada','entregue','anulada')),
  pontuacao        SMALLINT NULL,                 -- pontuação no momento da confirmação (auditoria)
  codigo_devolucao CHAR(6) NULL UNIQUE,
  criado_por       INTEGER NOT NULL REFERENCES utilizadores(id),
  criado_em        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  entregue_por     INTEGER NULL REFERENCES utilizadores(id),
  entregue_em      TIMESTAMP NULL,
  CHECK (perdido_id <> encontrado_id));
-- No máximo uma correspondência ativa para cada perdido e para cada encontrado
CREATE UNIQUE INDEX uq_corr_perdido_ativa    ON correspondencias (perdido_id)    WHERE estado <> 'anulada';
CREATE UNIQUE INDEX uq_corr_encontrado_ativa ON correspondencias (encontrado_id) WHERE estado <> 'anulada';
CREATE INDEX idx_itens_utilizador ON itens (utilizador_id);
CREATE INDEX idx_itens_categoria  ON itens (categoria_id);
```

Notas:
- A regra "perdido_id aponta para um item `perdido`" não se consegue exprimir com uma FK. Valida-se na API dentro da transação (`SELECT ... FOR UPDATE` aos dois itens).
- **A foto obrigatória fica na API, não na base de dados.** Um `CHECK ... NOT VALID` também se aplica a UPDATEs, e entregar um encontrado antigo sem foto deixaria de funcionar.
- Na mesma migração não há dados de teste nem contas.
- A migração tem de ir no **mesmo commit** que o código novo: o código antigo não conhece os estados novos. Pedir um `pg_dump` de produção antes do deploy.

**Transições** (todas feitas pela API e numa transação):
- Perdido: `pendente → encontrado`, quando a secretaria confirma uma correspondência.
- Perdido: `encontrado → devolvido`, na entrega com código. Ao mesmo tempo o encontrado passa a `entregue` e a correspondência a `entregue`.
- Perdido: `encontrado → pendente`, quando a correspondência é anulada. O encontrado continua `por_levantar`.
- Perdido: `pendente → nao_encontrado`, pela secretaria ou pelo prazo (pergunta em aberto). Pode voltar a `pendente` ("reabrir").
- Perdido: `pendente → arquivado`, quando o próprio aluno cancela.
- Encontrado: `por_levantar → entregue`, por correspondência ou por reclamação aprovada com código. `por_levantar → arquivado` só pela secretaria (doação/descartado).

---

## 3. API e matching

O contrato JSON tem de ser fixado antes dos blocos paralelos (ver §6).

| Rota | Acesso | Alteração |
|---|---|---|
| `GET /api/itens?tipo&categoria&local&q` | público | Por omissão devolve encontrados `por_levantar` e perdidos `pendente`. **Deixa de devolver `publicado_por`**. Valida os ints |
| `GET /api/itens/:id` | público | Sem `correspondencias`. Valida o id (`/^\d+$/` → 404) |
| `POST /api/itens/perdidos` *(nova)* | `autenticar` | Campos `categoria_id`*, `descricao`* (mín. 10), `titulo?` (se vier vazio é gerado: "Categoria · cor" ou as primeiras palavras), `cor?`, `tamanho?`, `local_id?`, `data_ocorrencia?` (hoje por omissão), `imagem?`. Estado `pendente` |
| `POST /api/itens/encontrados` *(nova)* | `autenticar, soStaff` | `imagem`*, `descricao`*, `categoria_id`*, `data_ocorrencia`*, `local_id`*, `titulo?`, `cor?`, `tamanho?`. Estado `por_levantar`. A resposta já inclui `sugestoes` |
| `POST /api/itens` (antiga) | | Remover, ou responder 410. Os ecrãs novos usam as duas rotas acima |
| `GET /api/itens/meus` *(nova)* | `autenticar` | Perdidos do aluno com estado e, quando há correspondência: foto e local do encontrado, `codigo_devolucao` e `qr` (data URL). Filtro `WHERE utilizador_id = ?` |
| `DELETE /api/itens/:id` | `autenticar` (dono ou staff) | Passa para `arquivado`. O aluno só arquiva perdidos `pendente` seus |
| `PATCH /api/itens/:id/estado` *(nova)* | `autenticar, soStaff` | `{estado}` ∈ `nao_encontrado`, `pendente` (reabrir), `arquivado`, com transições validadas |
| `GET /api/admin/itens?tipo&estado` *(nova)* | `autenticar, soStaff` | Lista completa para a secretaria (autor, turma, n.º de sugestões, correspondência ativa) |
| `GET /api/correspondencias/sugestoes?item_id=` *(nova)* | `autenticar, soStaff` | Até 5 candidatos do tipo oposto, livres, com `pontuacao` (0–100) e `motivos[]` |
| `POST /api/correspondencias` *(nova)* | `autenticar, soStaff` | `{perdido_id, encontrado_id}`. Transação com `FOR UPDATE`; valida tipos e estados (`pendente` / `por_levantar`); insere com um código único (verificado em `correspondencias` e `reclamacoes`); o perdido passa a `encontrado`. Um conflito do índice parcial dá 409 |
| `POST /api/correspondencias/:id/anular` *(nova)* | `autenticar, soStaff` | Só a partir de `confirmada`. O perdido volta a `pendente` |
| `POST /api/reclamacoes/entregar` | `autenticar, soStaff` | Procura o código em `correspondencias` (confirmada) e depois em `reclamacoes` (aprovada). No 1.º caso: corr `entregue`, perdido `devolvido`, encontrado `entregue`. No 2.º: reclamação `entregue`, encontrado `entregue`, **e as outras reclamações do item passam a `rejeitada`** |
| `POST /api/reclamacoes` | `autenticar` | Só para itens `encontrado` + `por_levantar` |
| `PATCH /api/reclamacoes/:id` | `soStaff` | Verifica `affectedRows` (409 se o pedido já foi decidido) |
| `GET /api/reclamacoes/minhas` | `autenticar` | Mantém-se (o histórico aparece em `conta.html`) |
| `GET /api/estatisticas` | público | Contagens com os estados novos: perdidos pendentes, encontrados por levantar, devolvidos/entregues, correspondências por confirmar (só agregados) |

Novo módulo `src/routes/correspondencias.js`, montado em `/api/correspondencias`. As rotas `/api/admin/*` podem ficar em `itens.js`, para não criar mais um ficheiro partilhado.

**Algoritmo (`src/utils/match.js`).** Continua a ser uma função pura e sem dependências:
- Candidatos: só perdidos `pendente` ↔ encontrados `por_levantar` sem correspondência ativa (filtrados no SQL).
- Normalização: minúsculas, sem acentos, plural simples (`-s`, `-es`) e um **dicionário de sinónimos PT** (telemóvel/telemovel/telefone/smartphone/iphone; casaco/blusão/kispo/jaqueta/sweat; mochila/saco; cachecol/lenço; garrafa/cantil/termo; chaves/porta-chaves; óculos; caderno/bloco/dossier).
- Cores extraídas também da descrição quando `cor` está vazia (lista fechada: azul, preto, branco, ...). Marcas com peso extra (Apple, Samsung, Xiaomi, Nike, Adidas, Eastpak, Casio, Ray-Ban, ...).
- Pesos sugeridos:

| Critério | Pontos |
|---|---|
| Mesma categoria | +30 |
| Cor | +15 |
| Marca | +20 |
| Cada palavra-chave partilhada | +6 (máx. 24) |
| Mesmo local | +5 |
| Datas a ≤3 dias | +6 |
| Datas a ≤14 dias | +3 |
| Encontrado datado **antes** de o objeto ser perdido (folga de 2 dias) | −20 |
| Tamanho igual | +5 |
| Tamanho diferente | −10 |

  Limitar a 0–100 e só sugerir a partir de ≥35.
- Devolve `motivos` legíveis ("Mesma categoria", "Cor: azul", "Marca: Samsung", "Palavras: capuz"), para a secretaria perceber cada sugestão.
- Opcional: `node --test` com casos fixos (sem dependências, fora da imagem Docker).

---

## 4. Uploads

**Novo `src/utils/upload.js`**, partilhado por todas as rotas:
- Mapa `{'image/jpeg':'.jpg','image/png':'.png','image/webp':'.webp'}`. O nome do ficheiro é `randomUUID() + mapa[mimetype]`; o `originalname` nunca é usado.
- Depois de gravar, verificar os **magic bytes**: JPEG `FF D8 FF`; PNG `89 50 4E 47`; WEBP `RIFF....WEBP`. Se não baterem, `unlink` e 400.
- `fileFilter` com erro explícito. `limits: { fileSize: 5 MB, files: 1, fields: 20 }`.
- Um middleware `tratarErroUpload` converte `MulterError`/formato em JSON PT: 413 "A foto tem mais de 5 MB.", 400 "Formato não suportado (usa JPG, PNG ou WebP)."
- Se o INSERT falhar depois do upload, apagar o ficheiro (evita órfãos).

**Em `src/server.js`:**
- `/uploads` passa a usar `express.static(UPLOADS_DIR, { index:false, dotfiles:'ignore', setHeaders })` com `X-Content-Type-Options: nosniff`, `Content-Security-Policy: default-src 'none'; img-src 'self'; sandbox` e `Cache-Control: public, max-age=31536000, immutable`.
- Antes disso, um middleware que só serve extensões `.jpg/.jpeg/.png/.webp` e dá 404 às restantes. Isto também neutraliza ficheiros maliciosos que **já existam** em produção.
- `nosniff` global e um handler de erros JSON no fim.

**Frontend:**
- **Câmara ou ficheiro**: dois inputs. "Tirar foto" com `accept="image/*" capture="environment"` e "Escolher ficheiro" com `accept="image/*"` sem `capture`. Em muitos Android, `capture` esconde a galeria.
- Em `comum.js`, `comprimirImagem(file) → Promise<Blob>`: `createImageBitmap` (respeita a orientação), canvas com o lado maior ≤1600 px, `toBlob('image/jpeg', 0.82)`. O resultado fica em ~200–400 KB e **remove o EXIF/GPS**. Se o browser não conseguir descodificar (HEIC fora do Safari), envia o original quando o tipo é aceite; caso contrário mostra uma mensagem.
- Redimensionar no servidor exigiria `sharp` (nativo, pesado), por isso fica de fora. O limite de 5 MB no servidor é a rede de segurança.

**Recomendação:** a correção de upload/XSS é independente do redesenho. Pode sair primeiro como hotfix, com revisão do guardião.

---

## 5. Seed

**Onde ficam as imagens:**
- Proposta: `scripts/exemplos/*.webp`, 8–12 ficheiros com ~800 px e ≤120 KB cada, guardados no Git.
- O `seed.js` copia-as para `UPLOADS_DIR` com o prefixo `exemplo-`, e o SQL usa `imagem_url = '/uploads/exemplo-casaco-azul.webp'`.
- Assim o seed passa pelo mesmo caminho e pelos mesmos cabeçalhos que os uploads reais, e não ficam imagens de teste públicas em produção. Acrescentar `scripts/exemplos` ao `.dockerignore`.
- Alternativa: `public/exemplos/` é mais simples, mas fica servido em produção.

**`scripts/seed.js`:**
- Mantém o bloqueio `NODE_ENV==='production'` e acrescenta outro: recusa se o host de `DATABASE_URL` não for `localhost`/`127.0.0.1`.
- Copia as imagens com `fs.copyFileSync`; é idempotente.
- Nova flag `--repor`: `TRUNCATE correspondencias, reclamacoes, itens RESTART IDENTITY CASCADE`, só localmente, para voltar a carregar.
- Continua a não carregar nada se já existirem itens (sem `--repor`).

**`scripts/dados-teste.sql`:**
- Corre depois da 002.
- Datas relativas a `CURRENT_DATE - n`, para a demonstração parecer sempre recente.
- Pesquisas pelo título, email e nome, como já acontece.
- Acrescentar 2–3 contas de aluno de teste (ex.: `ines@`, `tiago@`) com o mesmo hash, para a lista não parecer de uma só pessoa.

10 objetos (cerca de 17 linhas em `itens`):

| # | Objeto | Perdido (aluno) | Encontrado (secretaria, com foto) | Correspondência | Resultado |
|---|---|---|---|---|---|
| 1 | Casaco azul-marinho com capuz, tam. M | ✔ | ✔ | entregue | devolvido / entregue |
| 2 | Telemóvel Samsung A54, capa transparente | ✔ | ✔ | entregue | devolvido / entregue |
| 3 | Mochila Eastpak preta | ✔ | ✔ | entregue | devolvido / entregue |
| 4 | Cachecol cinzento de lã | ✔ | ✔ | confirmada + código | encontrado / por levantar (QR na conta do Max) |
| 5 | Óculos graduados, armação tartaruga | ✔ | ✔ | confirmada + código | encontrado / por levantar |
| 6 | Garrafa térmica verde com autocolantes | ✔ (com foto) | ✔ | confirmada + código | encontrado / por levantar |
| 7 | Chaves com porta-chaves azul | ✔ pendente | ✔ por levantar | **nenhuma** (sugestão forte para demonstrar) | pendente |
| 8 | Caderno A4 Ambar quadriculado | ✔ pendente | — | — | pendente |
| 9 | Auriculares sem fios brancos | ✔ | — | — | não encontrado |
| 10 | Calculadora Casio fx-991 | — | ✔ por levantar | — | sem dono |

6 dos 10 objetos têm o ciclo completo simulado (≥ metade). Também ficam 1–2 reclamações "Isto é meu!" pendentes, para o painel não ficar vazio.

---

## 6. Páginas e blocos paralelos

**Páginas:**
- `index.html` (alterada): hero com o lugar do vídeo, ou seja `<video muted loop playsinline autoplay poster>` com proporção fixa e `prefers-reduced-motion`/`saveData` → só o poster. Também pesquisa, galeria de encontrados e a chamada "Perdi uma coisa".
- `item.html` (alterada)
- `entrar.html` (alterada)
- `reportar.html` (**nova**): passos 1) categoria em mosaico 2) descrição/cor/tamanho/quando/onde 3) foto opcional + revisão
- `conta.html` (alterada): cronologia de estados, QR e reclamações
- `publicar.html`: passa a redirecionar para `reportar.html`
- `admin.html` (alterada): indicadores, filas, entrega por código
- `admin-registar.html` (**nova**): câmara obrigatória e sugestões logo a seguir
- `admin-corresponder.html` (**nova**): perdido vs. encontrado lado a lado, motivos, confirmar/anular
- Marca: `public/marca/logo.webp` (~600 px), `favicon-32.png`, `apple-touch-icon.png` (180), gerados a partir dos PNG originais

**Fase 0, contrato (o orquestrador, antes de tudo, sem ficheiros):** estados, rotas, formato do JSON de cada rota (§3), nomes de colunas (§2), e as funções e classes CSS que `comum.js`/`estilo.css` expõem: `desenharTopo`, `api`, `seguro`, `cartaoItem`, `badgeEstado(tipo, estado)`, `comprimirImagem`, `campoFoto({obrigatoria})`.

| Bloco | Ficheiros (exclusivos) | Depende de |
|---|---|---|
| **A. Migração** | `migracoes/002_fluxo_perdidos_encontrados.sql` | contrato |
| **B1. Uploads + servidor** | `src/utils/upload.js` (novo), `src/server.js` (cabeçalhos `/uploads`, handler de erros, montar `/api/correspondencias`, estatísticas) | contrato |
| **B2. Rotas + matching** | `src/routes/itens.js`, `src/routes/reclamacoes.js`, `src/routes/correspondencias.js` (novo), `src/utils/match.js` | contrato. Para testar precisa de A e B1 |
| **C. Seed** | `scripts/dados-teste.sql`, `scripts/seed.js`, `scripts/exemplos/*`, `.dockerignore` | A (esquema). Imagens geradas ou fotografadas à parte |
| **D. Design system + base comum** | `public/css/estilo.css`, `public/js/comum.js`, `public/marca/*`, `public/favicon.png` (derivados) | contrato. **Deve arrancar primeiro**: define os componentes |
| **E1. Páginas públicas** | `public/index.html`, `public/item.html`, `public/entrar.html`, `public/css/paginas/publico.css` | D (pode avançar em paralelo com classes do contrato) |
| **E2. Fluxo do aluno** | `public/reportar.html` (novo), `public/conta.html`, `public/publicar.html`, `public/css/paginas/aluno.css` | D |
| **F. Secretaria** | `public/admin.html`, `public/admin-registar.html` (novo), `public/admin-corresponder.html` (novo), `public/css/paginas/admin.css` | D |

**Regra de não sobreposição:** só D mexe em `estilo.css` e `comum.js`. Os blocos de páginas põem os estilos próprios no seu `css/paginas/*.css`. Só B1 mexe em `server.js`.

**Ordem:**
1. Fase 1: A, B1, D e as imagens do seed.
2. Fase 2: B2, C, E1, E2 e F.
3. Fase 3: integração, um revisor por bloco e o guardião sobre o diff completo:
   - `npm run check`
   - migração numa base limpa **e** numa base com os dados antigos do seed (remapeamento de estados)
   - testes curl de permissões: aluno → `POST /encontrados` dá 403; anónimo → `/meus` dá 401
   - teste de upload `x.html` → 400
   - ciclo E2E no browser

---

## 7. Riscos e perguntas em aberto

**Riscos:**
1. **A migração altera dados reais** (remapeia estados). Não tem volta fácil, e o código antigo deixa de ser compatível. Precisa de um `pg_dump` antes do deploy, da migração e do código no mesmo commit, e de testes contra uma cópia dos estados de produção.
2. Os nomes dos CHECK gerados automaticamente: o bloco `DO $$` resolve isso. Testar em PGlite e em Postgres.
3. **Numeração das migrações:** se o utilizador correr `npm run admin:criar` em paralelo, gera também um `002_admin_*`. Combinar a numeração antes do commit (as duas aplicam-se por ordem alfabética, mas é confuso).
4. **XSS por upload:** já hoje explorável e com o token em `localStorage`. É prioritário e pode sair antes do redesenho. Ficheiros maliciosos que já estejam em produção ficam neutralizados pela allowlist de extensões e pela CSP `sandbox`. Fazer uma verificação manual da pasta `uploads` no servidor; não apagar nada automaticamente.
5. **RGPD (menores):** nomes públicos, fotos públicas de cartões de aluno e documentos, EXIF/GPS nas fotos já guardadas.
6. `capture` e HEIC variam conforme o dispositivo. Testar em Android e iOS reais.
7. Peso do vídeo do hero: alvo ≤3 MB (MP4 H.264 + poster). Decidir se vai para o Git (`public/media/`) ou para `STORAGE_DIR`.
8. Imagens do seed geradas por IA podem contradizer o pedido de "não parecer IA". Fotografias reais dos objetos dão mais autenticidade à PAP.
9. A qualidade do matching é subjetiva e não há testes automáticos. Convém validar com o seed (o caso 7 tem de aparecer em 1.º lugar).

**Perguntas para o utilizador:**
1. Os alunos deixam de poder publicar "Encontrei" e passam a entregar o objeto na secretaria? (É o que recomendo.)
2. Mantém-se o "Isto é meu!" na galeria de encontrados, como segundo caminho além da correspondência feita pela secretaria?
3. O que é público sem sessão? Galeria de encontrados com foto completa? Perdidos de outros alunos (sem nome)? Categorias sensíveis (cartão, documentos) com foto escondida?
4. Há um prazo para "não encontrado" automático (ex.: 30 dias) e para o destino dos encontrados não levantados (doação/arquivo), ou fica tudo manual?
5. No reporte do aluno, o título é obrigatório ou gerado a partir da categoria e da descrição?
6. Avisar o aluno quando o objeto é encontrado (email)? Hoje não há envio de emails; ficaria fora do âmbito.
7. Imagens do seed: fotografias reais dos alunos ou imagens geradas?
8. Horário e local de levantamento a mostrar ("Secretaria, 9h–17h"?).
9. Quem faz o backup da base de produção antes do deploy desta migração?
10. A conta `funcionario` tem os mesmos poderes que `admin` em tudo (registar, corresponder, entregar)?
11. Nome do produto na interface: "Reencontrar" ou "Achados & Perdidos"?
