# Contrato da reconstrução (Fase 0)

Fonte única para todos os blocos paralelos. Se um bloco precisar de algo que não está aqui, **não inventa**: implementa a versão mais simples compatível e regista a dúvida no relatório. Base: `docs/auditoria/*` (plano funcional, revisão do guardião, revisão do diretor de design). Em caso de conflito, **este ficheiro ganha**.

## 0. Decisões aprovadas pelo utilizador

1. Só a secretaria (tipo `admin` ou `funcionario` = "staff") regista ENCONTRADOS. Alunos só reportam PERDIDOS.
2. Pedidos de PERDIDO são **privados**: só o próprio aluno e a staff os veem. O público (com ou sem sessão) vê a galeria de ENCONTRADOS `por_levantar`, sem nomes de pessoas.
3. "Isto é meu!" (tabela `reclamacoes`) mantém-se como segundo caminho, só sobre encontrados livres.
4. Nome do produto na interface: **Reencontrar**. Escola escrita por extenso: "Escola Profissional Val do Rio". `<html lang="pt-PT">`.
5. Sem notificações por email; sem factos inventados. Horário/local da secretaria: texto marcado `<!-- A CONFIRMAR -->` e copy "Levanta na secretaria da escola".
6. "Não encontrado" e arquivo são ações manuais da staff. Sem prazos automáticos.
7. Correspondência mostrada como **"Forte"** (pontuação ≥ 60) ou **"Possível"** (35–59), nunca percentagem. Sempre com motivos.

## 1. Estados

| Tipo | Estado interno (BD) | Estado público mostrado ao aluno |
|---|---|---|
| perdido | `pendente` | Pendente |
| perdido | `encontrado` | Encontrado · pronto a levantar (com código/QR) |
| perdido | `devolvido` | Encontrado · entregue |
| perdido | `nao_encontrado` | Não encontrado |
| perdido | `arquivado` | (cancelado pelo aluno / arquivado — não aparece em "Em curso") |
| encontrado | `por_levantar` | (galeria pública) |
| encontrado | `entregue` | — |
| encontrado | `arquivado` | — |

Correspondência: `confirmada` → `entregue` | `anulada`.

**Encontrado livre** (regra única, usada em todo o lado): `tipo='encontrado' AND estado='por_levantar' AND` sem correspondência `confirmada` `AND` sem reclamação `aprovada`. Verificada **dentro da transação** com `SELECT ... FOR UPDATE` à linha do encontrado em: `POST /api/reclamacoes`, `PATCH /api/reclamacoes/:id` (aprovar), `POST /api/correspondencias`. 

Entrega (`POST /api/reclamacoes/entregar`, staff, transação, `FOR UPDATE`):
- Código de uma **correspondência** `confirmada`: corr → `entregue` (+`entregue_por`, `entregue_em`), perdido → `devolvido`, encontrado → `entregue`; todas as reclamações `pendente`/`aprovada` desse encontrado → `rejeitada`.
- Código de uma **reclamação** `aprovada`:
  - sobre um encontrado: exige `estado='por_levantar'`; reclamação → `entregue`, encontrado → `entregue`, outras reclamações do item → `rejeitada`, correspondência ativa do item (se existir, não devia) → `anulada` e o perdido dela volta a `pendente`.
  - sobre um **perdido** (dados antigos de produção): reclamação → `entregue`, perdido → `devolvido`.
- Código inexistente/já usado → 404 "Código inválido ou já utilizado."

Transições da staff (`PATCH /api/itens/:id/estado`): perdido `pendente`→`nao_encontrado`, `nao_encontrado`→`pendente`, `pendente|nao_encontrado`→`arquivado`; encontrado `por_levantar`→`arquivado` **só se livre** (senão 409). Aluno: `DELETE /api/itens/:id` arquiva um perdido seu **só** em `pendente` ou `nao_encontrado` (com correspondência ativa → 409).

## 2. Base de dados — `migracoes/002_fluxo_perdidos_encontrados.sql`

Uma só migração, bloco A. Segura sobre dados reais (produção já tem dados). Conteúdo obrigatório:
- `itens.estado` → `VARCHAR(20)`, **manter um DEFAULT inofensivo não é possível** com o CHECK por tipo: fazer `DROP DEFAULT` (a API passa a enviar sempre o estado). Remover o CHECK antigo do estado de forma robusta (bloco `DO $$` por `pg_get_constraintdef ILIKE '%estado%'` em `contype='c'`).
- Remapear: perdido `ativo|reclamado`→`pendente`; encontrado `ativo|reclamado`→`por_levantar`; encontrado `devolvido`→`entregue`; resto igual.
- `CHECK itens_estado_por_tipo` (como no plano funcional §2).
- `categorias.sensivel BOOLEAN NOT NULL DEFAULT FALSE`; `UPDATE categorias SET sensivel = TRUE WHERE nome IN ('Cartão de aluno','Documentos')` (dados de referência, não de teste).
- Tabela `correspondencias` exatamente como no plano funcional §2 (com os dois índices únicos parciais `WHERE estado <> 'anulada'`), mais índices `idx_itens_utilizador`, `idx_itens_categoria`.
- Reclamações antigas: `pendente` sobre itens `perdido` ou sobre encontrados não `por_levantar` → `rejeitada` (`decidido_em = NOW()`). As `aprovada` mantêm-se (a entrega trata-as, ver §1).
- Sem dados de teste. Sem contas.
- Tem de correr numa base vazia **e** numa base com os dados antigos do seed (ativo/reclamado/devolvido + reclamações), em PGlite.

## 3. API (bloco B)

Todas as respostas JSON; erros `{ erro: "mensagem pt-PT" }`. Ids de rota validados com `/^\d+$/` → 404. Inteiros do body validados → 400. Ordem de montagem: rotas literais (`/meus`, `/admin`, `/perdidos`, `/encontrados`) **antes** de `/:id`.

Formato de item público (`ItemPublico`): `{ id, titulo, descricao, cor, tamanho, tipo, estado, data_ocorrencia, imagem_url, categoria_id, categoria, icone, local_id, local, criado_em }`. **Nunca** `publicado_por`, `utilizador_id`, email ou turma. Se `categorias.sensivel` e o pedido não é de staff: `imagem_url = null`, `titulo = categoria`, `descricao = null`, mais `sensivel: true`.

| Método e rota | Acesso | Resposta / regras |
|---|---|---|
| `GET /api/health` | público | inalterado |
| `GET /api/categorias` | público | `[{id,nome,icone,tem_tamanho,sensivel}]` |
| `GET /api/locais` | público | inalterado |
| `GET /api/estatisticas` | público | `{ perdidos, encontrados, devolvidos, pendentes, por_levantar, entregues_30d, porLocal }` — `perdidos`=perdidos `pendente`, `encontrados`=encontrados `por_levantar`, `devolvidos`=perdidos `devolvido`+encontrados `entregue` sem correspondência, `pendentes`=reclamações `pendente`. Só agregados. |
| `GET /api/itens?q&categoria&local` | público | `ItemPublico[]` só de encontrados `por_levantar`, `ORDER BY data_ocorrencia DESC, id DESC`. `q` com ILIKE em título/descrição. |
| `GET /api/itens/:id` | público p/ encontrados; perdido só dono ou staff (senão 404) | `ItemPublico` (+ `meu: true` se for do próprio). Sem `correspondencias`. |
| `POST /api/itens/perdidos` | `autenticar` | multipart: `categoria_id`*, `descricao`* (≥10 chars), `titulo?` (vazio → `"<categoria> <cor>"` ou primeiras 6 palavras da descrição), `cor?`, `tamanho?`, `local_id?`, `data_ocorrencia?` (omissão: hoje), `imagem?`. Estado `pendente`. → `201 {id}` |
| `POST /api/itens/encontrados` | `soStaff` | multipart: `imagem`* (obrigatória → 400 "A foto é obrigatória."), `descricao`*, `categoria_id`*, `data_ocorrencia`*, `local_id`*, `titulo?`, `cor?`, `tamanho?`. Estado `por_levantar`. → `201 {id, sugestoes: Sugestao[]}` |
| `POST /api/itens` | — | **410** `{erro:"Usa /api/itens/perdidos ou /api/itens/encontrados."}` |
| `GET /api/itens/meus` | `autenticar` | perdidos do próprio: `[{...ItemPublico, estado_publico, correspondencia: null | {id, estado, codigo_devolucao, qr (data URL, só se confirmada), encontrado: ItemPublico}}]` |
| `GET /api/itens/admin?tipo&estado&q` | `soStaff` | itens completos + `autor`, `turma`, `n_sugestoes`, `correspondencia_ativa` (`{id, outro_id}` ou null) |
| `PATCH /api/itens/:id/estado` | `soStaff` | `{estado}` com as transições de §1 → `{ok:true}` ou 409 |
| `DELETE /api/itens/:id` | dono (perdido pendente/nao_encontrado) ou staff | arquiva; regras de §1 |
| `GET /api/correspondencias/sugestoes?item_id=` | `soStaff` | `Sugestao[]` (até 5) para o item dado, do tipo oposto, livres/pendentes, pontuação ≥35 |
| `POST /api/correspondencias` | `soStaff` | `{perdido_id, encontrado_id}` → transação, valida tipos, perdido `pendente`, encontrado livre; gera código único (verificado em `correspondencias` e `reclamacoes`); perdido→`encontrado`. `201 {id, codigo_devolucao}`; conflito → 409 |
| `POST /api/correspondencias/:id/anular` | `soStaff` | só `confirmada` → `anulada`; perdido → `pendente` |
| `GET /api/correspondencias?estado=` | `soStaff` | lista com os dois itens resumidos |
| `POST /api/reclamacoes` | `autenticar` | só sobre encontrado livre, não sobre item próprio; mensagem ≥10 |
| `GET /api/reclamacoes/minhas` | `autenticar` | inalterado (+ `imagem_url` do item) |
| `GET /api/reclamacoes` | `soStaff` | inalterado (ordenação pendente primeiro) |
| `PATCH /api/reclamacoes/:id` | `soStaff` | aprovar exige encontrado livre (409); lê `affectedRows` (409 se já decidido); aprovar rejeita as outras pendentes do mesmo item |
| `POST /api/reclamacoes/entregar` | `soStaff` | §1 |

`Sugestao` = `{ item: ItemPublico (com imagem mesmo se sensível — é staff), pontuacao (0–100), nivel: "forte"|"possivel", motivos: string[] }`.

**Matching** (`src/utils/match.js`, função pura): pesos e normalização do plano funcional §3 (sinónimos PT, cores extraídas da descrição, marcas, penalização por datas impossíveis e tamanhos diferentes), limitado a 0–100, `nivel` forte ≥60, possível 35–59.

**Uploads** (`src/utils/upload.js`): exporta `uploadFoto` (multer single('imagem'), 5 MB, 1 ficheiro, mapa mimetype→extensão, nome `randomUUID()+ext`, nunca `originalname`), `verificarFoto(req)` (magic bytes JPEG/PNG/WEBP após gravar; se falhar apaga e lança erro 400), `apagarFoto(url)` (para limpar órfãos se o INSERT falhar), `tratarErroUpload` (middleware de erro → JSON pt-PT: 413 "A foto tem mais de 5 MB.", 400 "Formato não suportado (usa JPG, PNG ou WebP).").

**Servidor** (`src/server.js`): `/uploads` com `X-Content-Type-Options: nosniff`, `Content-Security-Policy: default-src 'none'; img-src 'self'; sandbox`, cache longo; extensões `.jpg/.jpeg/.png/.webp` servidas normalmente; outra extensão ou nenhuma → ler os primeiros bytes: se JPEG/PNG/WEBP servir com o `Content-Type` certo, senão 404 (protege ficheiros antigos de produção). `nosniff` global; handler de erros JSON no fim; monta `/api/correspondencias`.

## 4. Seed (bloco C)

- `scripts/exemplos/<slug>.png` (ou `.webp`/`.jpg`): imagens geradas à parte (o orquestrador trata disso). Slugs fixos: `casaco-azul`, `telemovel-samsung`, `mochila-preta`, `cachecol-cinzento`, `oculos-tartaruga`, `garrafa-verde`, `chaves-porta-chaves-azul`, `caderno-quadriculado`, `auriculares-brancos`, `calculadora-casio`. O seed aceita qualquer das extensões; se a imagem não existir, avisa e usa `imagem_url = NULL` (não falha).
- `seed.js` copia-as para `UPLOADS_DIR` como `exemplo-<slug>.<ext>`; recusa se `NODE_ENV=production` ou se o host de `DATABASE_URL` não for `localhost`/`127.0.0.1`/`::1`; `--repor` faz `TRUNCATE correspondencias, reclamacoes, itens RESTART IDENTITY CASCADE` (só depois das duas verificações) e volta a carregar.
- `dados-teste.sql` reescrito para os estados novos (todos os INSERT com `estado`), datas `CURRENT_DATE - n`, ids por subconsulta, títulos únicos, as 10 linhas do plano funcional §5 (6 ciclos completos), contas extra `ines@valdorio.net` e `tiago@valdorio.net` (mesmo hash teste123), 1–2 reclamações pendentes. Correspondências com `codigo_devolucao` fixos legíveis (ex.: `K7M2QX`).
- `.dockerignore`: acrescentar `scripts/exemplos`.

## 5. Frontend

### Tokens (bloco D define em `public/css/estilo.css`; os outros só usam)
Paleta, tipografia, espaçamento, raios e sombras **exatamente** como em `docs/auditoria/3-revisao-diretor-design.md` §D (cores medidas da marca: `--brand-green #6BB704`, `--brand-navy #01397E`, `--blue #0063B3`, etc., estados em cápsula com os rácios indicados). Fonte: Plus Jakarta Sans já instalada (`/vendor/fonte/…`, pesos 400/500/600/700, sem `@import` em cascata: `<link rel="preload">` + `@font-face`). Mono: pilha do sistema `ui-monospace, "Cascadia Mono", "SF Mono", Menlo, Consolas, monospace` (sem dependência nova). Botões não são cápsula. Foco visível em tudo. Sem degradês exceto a linha de 3px verde→azul do hero e do ecrã de sucesso. Sem emoji. Sem palavra destacada a cor nos títulos.

### Assinatura
- **Etiqueta de achado**: cartão-tag com "furo" de 6px, código em mono (ex.: `RC-0142` = `RC-` + id com 4 dígitos), data. Usada no cartão de item, no sucesso e no balcão.
- **Pontos**: círculos de 8px `--blue-brand` como nós da linha temporal, do indicador de passos e marcadores.

### Base comum (bloco D é o único dono de `public/css/estilo.css`, `public/js/comum.js`, `public/marca/*`)
`comum.js` expõe (globais, sem módulos):
- `Sessao` (inalterado: `obter`, `guardar`, `terminar`, `ehStaff`), `api(caminho, opcoes)`, `seguro(texto)` (passa a escapar também `"` e `'`), `dataPT(iso)`, `icone(nome, classe?)`.
- `desenharTopo(paginaAtiva)` → cabeçalho com logótipo (`/marca/logo-*.png`), 64px desktop / 56px telemóvel, navegação: Achados (`/`), Perdi uma coisa (`/reportar.html`, CTA), Os meus pedidos (`/conta.html`, com sessão), Secretaria (`/admin.html`, staff), Entrar/Sair. Em telemóvel: menu compacto + "Perdi uma coisa" sempre acessível.
- `desenharRodape()` → rodapé comum (escola por extenso, PAP 2026 · TISO24, ligação para a escola). Todas as páginas chamam.
- `cartaoItem(item)` → cartão de encontrado com foto (ou ícone da categoria se sensível/sem foto), etiqueta de achado, local e data.
- `badgeEstado(tipo, estado)` → `<span class="estado estado--…">texto público</span>` segundo §1.
- `etiquetaAchado(item)` → HTML da etiqueta.
- `linhaTemporal(passos)` → `passos = [{titulo, quando?, feito: bool, atual?: bool, conteudo?: html}]`.
- `comprimirImagem(file) → Promise<Blob>` (createImageBitmap, lado maior ≤1600, JPEG 0.82, remove EXIF; se não conseguir descodificar e o tipo for aceite, devolve o original).
- `campoFoto({ obrigatoria, nome: 'imagem' })` → HTML de zona de foto com dois inputs ("Tirar foto" `capture="environment"` e "Escolher ficheiro") + `ligarCampoFoto(raiz) → { obterFicheiro(): Promise<Blob|null> }` (pré-visualização, remover, compressão).
- `estadoCarregamento(el)`, `estadoErro(el, mensagem, acao?)`, `estadoVazio(el, {titulo, texto, acao?})`.
- `aviso(el, tipo, texto)` (tipos: sucesso, erro, info).
Classes CSS públicas: `.contentor`, `.pagina`, `.botao`, `.botao--secundario`, `.botao--texto`, `.botao--perigo`, `.botao--compacto`, `.campo`, `.campo__ajuda`, `.campo__erro`, `.cartao`, `.grelha-itens`, `.cartao-item`, `.estado`, `.estado--pendente|em-analise|encontrado|entregue|nao-encontrado|erro`, `.etiqueta-achado`, `.linha-temporal`, `.passos`, `.chip`, `.chip--ativo`, `.tabela`, `.mensagem`, `.mensagem--sucesso|erro|info`, `.esqueleto` (skeleton), `.barra-acoes` (barra fixa em baixo no telemóvel), `.mosaico-categorias`, `.oculto`, `.sr-only`.
Ícones: Lucide via `/vendor/lucide/lucide.min.js` mantém-se (otimização de peso fica para depois; não bloqueia). Usar `glass-water` em vez de `bottle`.
Marca: gerar `public/marca/logo-horizontal.png` (~440px de largura), `public/marca/simbolo-64.png`, `public/favicon-32.png`, `public/apple-touch-icon.png` (180) a partir dos PNG originais (sem dependências: PowerShell `System.Drawing`). Não apagar os originais. Todas as páginas: `<link rel="icon" href="/favicon-32.png">`, `<link rel="apple-touch-icon" href="/apple-touch-icon.png">`.

### Páginas (cada bloco é dono exclusivo dos seus ficheiros; estilos próprios em `public/css/paginas/<bloco>.css`)
- **E1 público** (`index.html`, `item.html`, `entrar.html`, `css/paginas/publico.css`): hero com `<video autoplay muted loop playsinline preload="metadata" poster="/media/hero-poster.jpg">` com `<source src="/media/hero.mp4" type="video/mp4">` (ficheiros ainda não existem: o hero tem de ficar bem só com o fundo navy quando faltam; `prefers-reduced-motion` → sem vídeo), pesquisa, "Como funciona" em 3 passos, galeria de encontrados com filtros por categoria (chips) e local, estados vazio/erro/carregamento. Item: foto grande, etiqueta, dados, "Isto é meu!" (só com sessão, só aluno, só encontrado livre), "Levanta na secretaria". Entrar: login/registo com "Palavra-passe".
- **E2 aluno** (`reportar.html` novo, `conta.html`, `publicar.html` → redireciona para `reportar.html`, `css/paginas/aluno.css`): reportar em 3 passos (1 categoria em mosaico 4×3/2 col; 2 descrição*, cor, tamanho se categoria `tem_tamanho`, quando, onde; 3 foto opcional + revisão), barra de ações fixa, validação em linha, sucesso com etiqueta e link para o estado. Conta: separadores "Em curso / Resolvidos", cada pedido com `badgeEstado` e `linhaTemporal` (Registado → Em análise → Encontrado [cartão do encontrado + código + QR] → Entregue | Não encontrado), cancelar pedido pendente, e a secção "Isto é meu!" (reclamações).
- **F secretaria** (`admin.html`, `admin-registar.html` novo, `admin-corresponder.html` novo, `css/paginas/admin.css`): admin = indicadores, filas (perdidos pendentes com nº de sugestões; encontrados por levantar; reclamações pendentes; correspondências confirmadas), entrega por código (campo + leitura do formato `VALDORIO-AP:XXXXXX`), sem scroll horizontal no telemóvel. Registar = foto obrigatória (câmara/ficheiro) + categoria, descrição, data, local, cor, tamanho → ao gravar mostra logo as sugestões. Corresponder = perdido ↔ encontrado lado a lado, nível Forte/Possível + motivos, Confirmar (diálogo) / Anular; navegação a partir de qualquer item.

## 6. Regras para todos os blocos

- Ler `CLAUDE.md` (invariantes). SQL parametrizado; `seguro()` em todo o HTML vindo da API; autorização no servidor.
- **Só tocar nos ficheiros do próprio bloco.** Se precisar de algo de outro bloco, assume o contrato.
- Não fazer commits, push, `npm install` de dependências novas, nem tocar em `.claude/`, `CLAUDE.md`, `README.md`, `.env*`.
- Não usar a base `localhost:5432` nem o servidor `:3450` (são do orquestrador). Para testar: PGlite próprio (`npx pglite-server --port=<porta> --max-connections=10`, esperar pela porta) e servidor próprio (`PORT=<porta> DATABASE_URL=postgresql://postgres:postgres@localhost:<porta-db>/postgres STORAGE_DIR=<pasta temporária> node src/server.js`). Portas por bloco: A db 5601; B db 5602 / http 3462; C db 5603 / http 3463; D http 3464; E db 5605 / http 3465; F db 5606 / http 3466. Parar no fim tudo o que arrancou.
- Texto em pt-PT, informal com o aluno ("Perdeste…"), comentários didáticos curtos como no código existente.
- Relatório final: ficheiros alterados, o que testou e como, o que ficou por fazer, desvios ao contrato.

## 7. Adenda (2026-12-04): «Achei uma coisa»

Pedido do utilizador: os alunos também podem registar objetos que encontraram.

- Novo estado do encontrado: `a_entregar` (migração 005). Fluxo: `a_entregar` → (secretaria carrega em «Recebido») → `por_levantar` → `entregue`. A secretaria pode arquivar um `a_entregar`; o aluno não.
- `a_entregar` é **privado** (como um perdido): fora da galeria, das sugestões, das reclamações e das correspondências; `GET /api/itens/:id` dá 404 a quem não é o dono nem a secretaria. O autor nunca aparece ao público.
- Rotas: `POST /api/itens/achados` (`autenticar`; foto obrigatória exceto categorias sensíveis, onde uma foto enviada é descartada; local e data obrigatórios), `GET /api/itens/meus-achados` (`autenticar`), `POST /api/itens/:id/receber` (`soStaff`, `a_entregar` → `por_levantar`, devolve sugestões).
- Páginas: `/achei.html` (servida pelo servidor a partir de `reportar.html`, que muda os textos pelo endereço), secção «Objetos que encontraste» em `conta.html`, fila «Entregas de alunos» em `admin.html`, botão «Achei uma coisa» no topo, menu, rodapé e hero.
