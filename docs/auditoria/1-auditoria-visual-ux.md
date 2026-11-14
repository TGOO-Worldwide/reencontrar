# Auditoria visual e de UX: Reencontrar (estado atual, antes da reconstrução)

**Método.** Li todo o código: `public/css/estilo.css` (201 linhas), `public/js/comum.js` e os 6 HTML. Vi cada página no browser interno, num separador novo (tab-1), em 1280px e 375px: início, item, item inexistente, entrar (incluindo o erro de login), publicar, conta como aluno (max), admin como secretaria, e a pesquisa sem resultados. Para iniciar sessão usei as contas de teste de `scripts/dados-teste.sql`, pelo `/api/auth/login` da própria app. No fim o tamanho ficou reposto (preset "desktop") e o browser ficou com a sessão da secretaria iniciada. Os contrastes foram calculados no browser. Não alterei código.

Nota: as linhas do CSS são as de `public/css/estilo.css` (1–201). As de JS são as de `public/js/comum.js` (1–83).

---

## 1. Transversal

### 1.1 Marca e identidade
- **Grave.** O logótipo `valdorio.png` e o `favicon.png` não são usados em nenhuma página: não há `<link rel="icon">` (confirmado no browser) e não há `<img>` do logótipo. A marca é um ícone Lucide `search-check` num quadrado verde (`comum.js:71`, CSS:46), que parece um ícone de template.
- **Grave.** O nome do produto não bate certo: o projeto chama-se "Reencontrar", mas a UI diz "Achados & Perdidos" em todo o lado (`comum.js:72`, todos os `<title>`). Também se escreve "Val do Rio", quando o logótipo diz "ValdoRio".
- **Médio.** A paleta só se aproxima da marca. `--azul #17324f` e `--verde #8cc63f` (CSS:13–15) estão perto, mas falta o azul vivo do degradê do símbolo (verde-lima → azul) e faltam os "pontos" azuis. O círculo decorativo do herói (CSS:69–72) imita a marca de forma genérica.
- **Menor.** No rodapé aparece "PAP 2026 · TISO24 · nomes" (`index.html:45`), mas não há ligação à escola nem logótipo. Só `index.html` tem rodapé: as outras 5 páginas não têm nenhum.

### 1.2 "Cara de template de IA": componentes exatos
1. **Herói azul-escuro com H1 de duas frases e a segunda destacada a verde** (`index.html:14`, `<em>` em CSS:74), mais um blob radial verde no canto (CSS:69). É o padrão mais reconhecível.
2. **Barra de pesquisa em cápsula branca com sombra e botão em pill** dentro do herói (CSS:76).
3. **Três cartões de estatística a sobrepor o herói** (`margin-top:-52px`, CSS:80), com um "ícone numa bola pastel" e um número (`index.html:26–28`). Os ícones escolhidos são `circle-help`, `hand-heart` e `party-popper`.
4. **Cartões de item sem fotografia**: um ícone Lucide de 54px centrado num fundo pastel verde ou coral (CSS:108–110). Nenhum dos 9 itens tem imagem (`cardImgs: 0`). A grelha fica uma sequência de quadrados cor-de-rosa e verdes com ícones de linha.
5. **Pills em todo o lado**: `border-radius:99px` em botões, menu, filtros, selects, etiquetas e estados (CSS:49, 56, 88–96, 113, 173). Junta-se o hover com `translateY(-1px/-3px)` nos botões e cartões (CSS:60, 107).
6. **Etiquetas em maiúsculas com peso 800** ("PERDIDO", "ENCONTRADO") por cima da foto (CSS:113).
7. **Emoji na copy**: "Objeto entregue. 🎉" (`conta.html:33`), mais o ícone `party-popper` nas estatísticas.
8. **Cartões de seleção "ícone + título + small"** em publicar (`publicar.html:19–23`).
9. **Barras de progresso com degradê** em "Onde se perde mais" (CSS:183).

### 1.3 Tipografia
- **Médio.** Não há escala tipográfica definida, só valores soltos: 12, 13, 14, 15, 16, 17, 18, 20, 26, 30 px e `clamp(30,4.5vw,46)`. Muitos estão inline (`item.html:32`, `admin.html:24,33,42`, `conta.html:29,32,33`).
- **Médio.** O peso 800 é usado em excesso: marca, etiquetas, estados, código (CSS:45, 113, 173, 178). Carregam-se 5 pesos (400–800, CSS:6–10) através de `@import` encadeado, que bloqueia a renderização numa cascata CSS → CSS → woff2.
- **Menor.** O H1 do herói tem `letter-spacing:-.03em` em todos os tamanhos. Fica apertado em telemóvel e parte mal ("Encontra-a / aqui.").
- **Menor.** O texto corrido tem um `line-height:1.5` global, também em títulos de cartão. O comprimento de linha do herói (560px a 17px) está bem. Os subtítulos de página não têm `max-width`.
- **Menor.** Rótulos de 12px em várias zonas (`.chip`, `.etiqueta`, `.ajuda`, `.tabela th`), sempre com peso alto para compensar.

### 1.4 Cor e contraste (WCAG AA)
| Par | Rácio | Resultado |
|---|---|---|
| Branco sobre `#f0a020` (`.etiqueta.reclamado`, CSS:116) | 2.15 | **Falha (Grave)** |
| Verde `#8cc63f` sobre branco (usado como sinal/acento) | 2.05 | Falha como texto |
| `#e3e7df` borda de input sobre branco (CSS:93) | 1.25 | **Falha 1.4.11, componentes não-texto (Médio)**: os campos quase não se veem |
| `--verde-escuro` sobre `--verde-claro` (estado aprovada, mensagem de sucesso, ícones) | 3.10 | Falha para texto de 12–14px (Médio) |
| `--coral` sobre `--coral-claro` (estado rejeitada, `.botao.perigo`) | 3.26 | Falha (Médio) |
| Branco sobre `--verde-escuro` (etiqueta ENCONTRADO, 12px) | 3.43 | Falha (Médio) |
| Branco sobre coral (etiqueta PERDIDO, 12px) | 3.73 | Falha (Médio) |
| `#a46400` sobre `#fff4dc` (pendente) | 4.37 | Falha por pouco (Menor) |
| Azul sobre verde (botão principal) | 6.39 | OK |
| `--texto-2` sobre fundo | 5.35 | OK |

- **Médio.** Os papéis das cores são ambíguos. O verde é ao mesmo tempo marca/CTA, "encontrado" e "aprovada/sucesso". O coral é "perdido" e também "erro/perigo/rejeitada": um item perdido parece um erro. Há ainda cores fora da paleta (`#f0a020`, `#fff4dc`, `#a46400`, `#e6eef7`, `#9dd552`) e muitas estão inline nos HTML (`index.html:26–28`, `admin.html:16–19`, `publicar.html:19,23`).

### 1.5 Espaçamento e grelha
- **Grave (bug).** `.pagina { padding: 32px 0 56px }` (CSS:127) vem depois de `.contentor { padding: 0 20px }` (CSS:40) e anula o padding lateral. Em item, publicar, conta, admin e entrar, o conteúdo fica encostado à borda do ecrã em telemóvel (medido: `padding-left: 0px`). Acontece em qualquer largura abaixo de 1120px.
- **Médio.** Não há escala de espaçamento: 4, 6, 8, 10, 12, 14, 16, 18, 20, 24, 26, 28, 32 px, muitos inline (`style="margin..."` em quase todos os HTML).
- **Médio.** As larguras de conteúdo variam por página: 1120 (início, admin), 780 inline (publicar:11), 820 inline (conta:11), 440 (entrar).

### 1.6 Estados (vazio, carregamento, erro, sucesso)
- **Grave.** Não há nenhum estado de carregamento: as estatísticas mostram "–" e a grelha fica vazia até a API responder. Não há skeletons.
- **Grave.** Os erros de API ao carregar não são tratados: `carregar()` (`item.html:79`), as IIFE de `publicar.html:63` e `conta.html:23`, e `carregarItens` (`index.html:66`). Com `item.html?id=99999` a página fica em branco, só com o botão "Voltar" (verificado), sem mensagem.
- **Médio.** O estado vazio é só texto num cartão branco ("Nada encontrado…", `index.html:80`): sem ilustração, sem limpar filtros, e o título "Publicações recentes" continua visível durante a pesquisa.
- **Médio.** No admin, "Sem pedidos." é uma linha de tabela sem estilo (`admin.html:74`). A ação Aprovar/Rejeitar não tem confirmação, feedback nem tratamento de erro (`admin.html:78–81`).
- **Menor.** O sucesso de "Isto é meu!" (`item.html:73`) deixa o formulário ativo e permite submeter de novo.

### 1.7 Acessibilidade
- **Grave.** Os rádios de tipo usam `display:none` (CSS:138), o que os tira do teclado: não é possível escolher "Perdi/Encontrei" com Tab ou setas. Também não há foco visível nos cartões.
- **Médio.** Os inputs têm `outline:0` (CSS:95, 78). A pesquisa do herói perde o foco por completo (`.pesquisa input { outline:0 }` sem substituto). Não há `:focus-visible` em `.botao`, `.segmentos button`, `.cartao-item` ou `.menu a`.
- **Médio.** O botão de rejeitar só tem ícone e não tem `aria-label` (`admin.html:73`, confirmado `null`). Os ícones Lucide não têm `aria-hidden`.
- **Médio.** As fotos dos itens têm `alt=""` (`comum.js:42`, `item.html:25`). Quando houver fotos reais, devem ter alt com o título. O campo de pesquisa não tem `<label>`, só placeholder (`index.html:18`). O "Fotografia" `<label>` não tem `for` (`publicar.html:39`).
- **Médio.** Os segmentos Todos/Perdidos/Encontrados não têm `aria-pressed` nem role de grupo (`index.html:32`). Os separadores de entrar não são tabs acessíveis.
- **Menor.** Alvos de toque de 34–37px no menu e nos segmentos (medido). `.botao.pequeno` tem cerca de 32px. Não há link "saltar para conteúdo". Os `<h3>` nos cartões não têm H2 de secção coerente em item.html.

### 1.8 Responsivo (375px)
- **Grave.** No admin há scroll horizontal da página inteira: `scrollWidth 588px` para um ecrã de 375. O item de grelha não tem `min-width:0` e a tabela com `display:block` (CSS:200) não contém o overflow. Os 4 números quebram em 3+1 porque o `!important` (CSS:193) se sobrepõe ao inline de 4 colunas (`admin.html:15`).
- **Médio.** O cabeçalho sticky ocupa 111px em telemóvel (cerca de 14% do ecrã) e o menu faz scroll horizontal com "Sair (Ma…" ou "Secre…" cortados (CSS:190–192). Falta um menu compacto ou uma barra inferior.
- **Médio.** O placeholder da pesquisa corta ("Procura por casac") e os cartões de estatística em 3 colunas de 120px ficam apertados, com texto em 2–3 linhas.
- **Menor.** Os cartões de item a 1 coluna ocupam cerca de 330px de altura cada, quase só com ícone: só se vê 1 item por ecrã.

### 1.9 Desempenho percebido
- **Médio.** `valdorio.png` (152 KB, 2164px) e `favicon.png` (127 KB, 1254px) estão sobredimensionados. Quando forem usados é preciso SVG ou WebP/PNG a 2× do tamanho de uso (logótipo cerca de 40px de altura, favicon 32/180px). Hoje não pesam porque não são usados.
- **Médio.** `lucide.min.js` pesa 450 KB e é carregado em todas as páginas para cerca de 20 ícones. Como `createIcons()` corre após o fetch, os ícones aparecem atrasados.
- **Médio.** Os 5 `@import` da fonte (CSS:6–10) criam uma cascata bloqueante. Deve ser `<link rel=preload>` para 2–3 pesos (ou a variable font) com `font-display:swap`.

### 1.10 Copy e microcopy
- **Médio.** O "Publicar um aviso" mistura perdido e encontrado num só formulário de aluno. O fluxo pedido separa: o aluno reporta PERDIDO e a secretaria regista ENCONTRADO.
- **Médio.** Há mojibake nos dados: "� o meu cart�o" na tabela do admin (prova do pedido "Cartão de aluno"). É um problema de encoding nos dados de teste.
- **Menor.** O tom muda entre "Bem-vindo de volta" (genérico, e masculino por defeito), "Isto é meu!", "É teu?" e "OK" (`admin.html:37`). Os estados aparecem em minúsculas com `capitalize` ("Pendente", "aprovada" no texto). "Password" pode ser "Palavra-passe" (pt-PT).
- **Menor.** No cartão do item, "Publicado: Secretaria Val do Rio" e "Local desconhecido" (`comum.js:53`) poderiam ser "Não sei onde".

---

## 2. Por ecrã

### Início (`index.html`)
- Hierarquia: o herói ocupa a dobra com título genérico. Os números sobrepostos competem com a pesquisa. A grelha começa a cerca de 380px (desktop) e a cerca de 950px (telemóvel). **Médio**
- O CTA principal para o aluno ("Perdi algo") não existe no herói: há só pesquisa. "Publicar" está só no menu. **Grave** (fluxo)
- Não há lugar reservado para o vídeo de 8 s do herói. **Médio** (planeamento)
- Os cartões não têm foto, como visto em 1.2. **Grave**
- Os filtros são 2 selects nativos em pill mais segmentos; em telemóvel ocupam 3 linhas. Não há "limpar filtros". **Menor**
- A contagem "9 resultados" fica desalinhada à direita, sem relação com os filtros. A grelha `minmax(240px)` (CSS:102) dá 4 colunas com cartões de altura desigual (a meta usa `margin-top:auto`, mas os títulos variam). **Menor**

### Detalhe do item (`item.html`)
- Sem fotos, há um bloco gigante verde com o ícone de 110px a ocupar 55% da largura (CSS:151–152). **Grave** (visual)
- Os estilos são inline (`item.html:12,32,44–46,54–61`). Os metadados vão numa lista com ícones verdes, todos com o mesmo peso. **Menor**
- O "É teu?" aparece também à secretaria (verificado como admin) e a quem é dono do aviso. **Médio**
- As "Possíveis correspondências" são públicas, com uma barra verde sem número nem legenda e sem significado acessível (`item.html:61`). A correspondência devia ser uma ferramenta da secretaria. **Médio**
- Um ID inexistente dá ecrã em branco (ver 1.6). **Grave**
- "Voltar" vai sempre para `/` e perde os filtros. **Menor**

### Publicar (`publicar.html`)
- Um só ecrã com 9 controlos (tipo, título, categoria, local, tamanho, cor, data, descrição, foto) e um botão no fim. Não corresponde a "poucos passos" com categoria e descrição como obrigatórios. **Grave** (fluxo)
- Os obrigatórios não estão marcados: título, categoria e data têm `required`, a descrição não (e o pedido diz que a descrição é obrigatória). Não há indicação visual nem validação inline; o erro aparece só no fundo (`publicar.html:44,94`). **Grave**
- A categoria pré-seleciona a primeira ("Acessórios") sem placeholder (`publicar.html:28,65`), e o utilizador pode publicar com a categoria errada sem reparar. **Médio**
- Não há opção de câmara (`capture`) nem drag-and-drop. A pré-visualização mostra o nome do ficheiro em bruto (`publicar.html:84`). Não há forma de remover a foto. **Médio**
- O botão "Publicar aviso" não tem estado de envio nem bloqueio contra duplo clique. **Médio**
- Os rádios não funcionam por teclado (ver 1.7). **Grave**
- Sem sessão há redirect, mas a página pisca antes de redirecionar (`publicar.html:53`, depois de `desenharTopo`). **Menor**

### Os meus pedidos (`conta.html`)
- Mostra só os pedidos "Isto é meu!" (`/reclamacoes/minhas`), não os itens perdidos que o aluno reportou. O estado pedido (pendente / encontrado / não encontrado) não existe. **Grave** (fluxo)
- O cartão é pobre: um estado em pill, o título sublinhado e uma frase. Não há timeline de progresso nem data. **Médio**
- O código de levantamento e o QR estão bem pensados, mas o estilo `.codigo` em verde sobre azul a 11–14px fica pequeno para mostrar ao balcão. **Menor**
- O estado vazio é só texto, sem CTA para reportar. **Médio**

### Painel da Secretaria (`admin.html`)
- Não existe o fluxo "registar item ENCONTRADO com foto obrigatória" nem um ecrã de correspondência perdido↔encontrado com sugestões. Hoje o admin só aprova pedidos e confirma entregas. **Grave** (fluxo)
- Os 4 números são decorativos e não clicáveis. "Onde se perde mais" mostra barras com degradê, sem eixo nem percentagem. **Menor**
- A tabela em telemóvel causa overflow da página inteira (ver 1.8). **Grave**
- Aprovar/rejeitar não pede confirmação, não dá feedback e o botão X não tem label. **Médio**
- Os títulos dos cartões são `h2` inline a 18px; "OK" como botão de confirmação de entrega é vago. **Menor**
- O redirect de não-staff vai para `/` sem mensagem (`admin.html:53`). **Menor**

### Entrar (`entrar.html`)
- Esta página é aceitável e é a mais limpa. Os separadores "Entrar/Criar conta" em pill são o mesmo componente dos filtros. **Menor**
- Não há "mostrar password", "esqueci-me da password" nem estado de envio. O título é genérico ("Bem-vindo de volta"). **Menor**
- O erro aparece bem ("Email ou password incorretos.", contraste 5.45, OK), mas sem `role="alert"`/`aria-live`. **Menor**
- Na criação de conta, os campos nome e turma não são `required` no cliente. "Turma (alunos)" é ambíguo para funcionários. **Menor**
- Em telemóvel, o painel fica encostado às margens (bug 1.5). **Grave** (é o mesmo bug)

---

## 3. Os 10 problemas mais importantes, por ordem

1. **Os fluxos pedidos não existem.** O aluno não tem "reportar perdido" em poucos passos com estado pendente / encontrado / não encontrado (`publicar.html`, `conta.html`). A secretaria não tem "registar encontrado com foto obrigatória" nem correspondência com sugestões (`admin.html`). (Grave)
2. **O visual de "template de IA"** vem do herói com destaque a verde e blob radial, das estatísticas em bolas pastel sobrepostas, dos cartões com ícone gigante em vez de foto e das pills em tudo (CSS:68–84, 108–113; `index.html:14–28`). (Grave)
3. **A marca não é usada.** O logótipo e o favicon estão ausentes e o nome muda entre "Reencontrar" e "Achados & Perdidos" (`comum.js:70–73`, todos os `<title>`). (Grave)
4. **Bug de layout: `.pagina` anula o padding lateral do `.contentor`** (CSS:127 vs 40). Em telemóvel, cinco páginas ficam com o conteúdo colado à borda. (Grave)
5. **O admin em telemóvel tem scroll horizontal da página** (588px em 375px; CSS:179, 193, 200; `admin.html:15`). (Grave)
6. **Não há estados de carregamento e os erros de API não são tratados.** Um item inexistente mostra ecrã em branco (`item.html:79`, `conta.html:23`, `publicar.html:63`, `index.html:66`). (Grave)
7. **Os formulários não marcam obrigatórios nem validam inline.** O erro aparece só no fundo, a categoria vem pré-selecionada, não há estado de envio e não há câmara (`publicar.html:27–45`, 65, 88–96). (Grave)
8. **Os rádios de tipo não funcionam por teclado** (`display:none`, CSS:138). Falta foco visível (CSS:78, 95) e há botões só com ícone sem label (`admin.html:73`). (Grave/Médio)
9. **Contraste insuficiente nas etiquetas e estados** (2.15–3.73) e bordas de input invisíveis (1.25:1). Verde e coral acumulam papéis contraditórios (perdido = erro) (CSS:93, 113–117, 173–177). (Médio)
10. **Sistema de design inexistente.** Não há escala tipográfica nem de espaçamento, há dezenas de estilos inline e cores fora dos tokens. A fonte entra por `@import` em cascata, o lucide pesa 450 KB e os PNG da marca estão sobredimensionados (CSS:6–10, HTML passim). (Médio)

Extra fora do top 10: há dados com mojibake ("� o meu cart�o") no seed ou na base local. Deve ser corrigido antes do novo seed.
