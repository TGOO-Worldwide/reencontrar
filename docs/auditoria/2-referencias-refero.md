# Reencontrar: pesquisa de referências no Refero e proposta de "reference lock"

Fiz 4 pesquisas de estilos, 2 estilos abertos, 12 pesquisas de ecrãs (web e iOS), 6 imagens vistas e 2 pesquisas de fluxos. Nada instalado e nenhum ficheiro do projeto alterado.

**Por verificar:**
- Os hex da marca (lima, azul e azul-marinho) são estimados a partir da descrição do logótipo. Têm de ser medidos nos PNG antes da reconstrução.
- Não abri o fluxo 7381 nem os ecrãs das secções (c) que não constam da lista de 6 imagens vistas (incluindo Asos, Klarna e Kinhive). Para esses, só li a descrição do Refero.

---

## (a) Referências

### Estilos (abertos com refero_get_style)
| Produto | Estilo / id | O que tirar |
|---|---|---|
| **Zendesk**: "human warmth, electric lime" | `5faa8caf-af3b-4cf9-a784-407a15c2347f` | **Direção principal.** Lima usado só em ações, nunca em superfícies grandes. Branco como base, com faixas escuras de cor da marca só como "destinos" (prova, demonstração, fecho). Hero com fotografia num palco arredondado de 32px, com um gradiente escuro à esquerda para o texto. Títulos com peso 500/600 e tracking normal. Etiqueta pequena em maiúsculas acima de cada título. Botões de 48px com raio de 16px, com um botão secundário em contorno ao lado do principal. Elevação quase nula. Fragmentos de interface a flutuar, com um halo lima. |
| **Airbnb**: "human stories, miniature worlds" | `2b556363-5cb0-443f-a550-7273d108fea9` | **Traço emprestado: catálogo e fotografia.** Fotografias de proporção constante com cantos arredondados e metadados pequenos por baixo, sem cartão pesado à volta. Texto secundário em cinza #6a6a6a, abaixo do título a carvão. Uma única família tipográfica com tracking negativo nos títulos. Fecho calmo com FAQ num fundo cinza claro, sem banner de venda agressivo. Sombra de cartão discreta: `0 0 0 1px rgba(0,0,0,.04), 0 6px 16px rgba(0,0,0,.12)`. |

### Estilos vistos só na pesquisa
- **Duolingo** `bd4b3de7-fd30-4620-a8ca-e850b0f2817b`: verde e azul como a marca, mas **é o caminho a rejeitar** (mascotes, tom infantil).
- **Signal** `be9a3385-fbf2-48dd-b676-4e59e7a0bd53`: azul de ação confiável num serviço público. Serve de referência para o azul de link/foco.
- **Brilliant** `b36dc35b-…`, **Era** `c991def4-…`, **Faire** `7d0c8803-…`: ver os detalhes na lista de rejeitados, na secção (b).

### Ecrãs
| Produto | Ecrã | Id Refero | Vi a imagem? | O que tirar |
|---|---|---|---|---|
| Farfetch Second Life | Passo "Photo upload" de um formulário de 4 passos | `0f376f84-b578-4769-bf83-3f630223457c` | Sim | Barra de passos com 4 segmentos e o rótulo por cima (ativo a preto, futuros a cinza). Coluna lateral de "Dicas para uma boa descrição" (aqui seriam "Dicas para uma boa foto"). Espaços de foto com contorno tracejado e legenda. Tipografia sóbria e muito espaço. |
| komoot (iOS) | "Submit report" | `f0aa13dc-6319-4aea-be95-89230ff2139b` | Sim | Lista de opções num cartão branco arredondado, linhas com divisória e o círculo de seleção à direita. Fundo off-white quente. Botão escuro arredondado. Modelo para o seletor de categoria no telemóvel. |
| Instagram (iOS) | Order Details com Status | `b361d740-51da-4fba-ae0c-a0e8afce0b41` | Sim | Linha temporal vertical: passos feitos com ✓ e data/hora, passo pendente com círculo vazio. A ação do passo atual aparece dentro da própria linha temporal, com uma frase a explicar. Modelo exato para o "Estado do pedido". |
| Pinterest | Pesquisa com fila de chips de filtro | `4e5bf623-e35c-44a8-8419-e0494f0765c3` | Sim | Barra de pesquisa larga em forma de cápsula. Fila horizontal de chips com miniatura, que desliza na horizontal. **Rejeitar** a grelha em mosaico (masonry) e as cores pastel aleatórias nos chips. |
| Intercom | Detalhe de ticket com pedido de resolução | `7f417be3-6fbb-40af-82ba-310467aa4b19` (fluxo 662) | Sim | Três painéis: navegação com contadores, lista e painel de detalhe. Os dados aparecem em pares rótulo/valor. A confirmação ("Resolver e fechar") é um diálogo pequeno com uma ação escura e uma alternativa em texto. Modelo para o painel da secretaria. |
| Pexels | Página de upload | `df621ca8-52b5-4204-930d-761b3b1a3aad` | Sim | Foto grande à esquerda e campos à direita, dentro de um painel cinza com raio grande. Barra inferior fixa com o estado ("0 de 1 carregadas") e o botão de submeter desativado até haver foto. Modelo para "Registar encontrado". |
| PayPal | "Report a problem" (anexos) | `2cd9839c-3eaa-4fad-8e61-1fe09cfc8a19` | Não | Resumo do contexto no topo, área de largar ficheiros e notas, ações Continuar/Cancelar. |
| Asos | Detalhe de produto | `896e2f9b-9bf9-4d57-8691-f21c0fe7c46d` | Não | Galeria à esquerda e painel de informação/ação à direita. Carrossel de "vistos recentemente" (aqui seriam "semelhantes"). |
| Klarna (iOS) | Entregas em estado vazio | `76681df5-de78-4153-a45b-ef8d53ce0c3b` | Não | Separadores "A caminho / Entregues", estado vazio com ilustração, texto e um único CTA. |
| Shop.app | "Can't find it" | `e1c31fa0-1c98-47cb-9670-4b6f1e9d10b8` | Não | Estado vazio com o campo de pesquisa para tentar de novo. |
| Exactly.ai | Sem resultados com "Reset all" | `40c167a2-1c0a-4337-94fd-bac77dc3c341` | Não | O estado vazio de filtros oferece "Limpar filtros". |
| Kinhive | Cartões de correspondências sugeridas | `b9268113-d76e-4da2-9d7c-ef5cc47d7273` | Não | Cada cartão de sugestão mostra palavras-chave realçadas que explicam porque coincide ("Good match"). Útil para justificar as sugestões automáticas. |

### Fluxos
| Produto | Fluxo | Id | O que tirar |
|---|---|---|---|
| Train Fitness (iOS) | Report Issue with Screenshots | `7175` | Fluxo vazio → anexar → descrever → submeter → toast de confirmação. Os anexos aparecem como miniaturas que se podem remover. |
| BeReal (iOS) | Contact support with attachments | `4943` | Escolha da origem (Fotos / Câmara / Ficheiros) numa folha. Estado de carregamento visível. Enviar desativado até o carregamento terminar. |
| Cushion (web) | Submit Feedback | `12532` | Rascunho → a carregar → pré-visualização do anexo → a submeter → concluído. Todos os estados intermédios são explícitos. |
| Intercom (web) | Inbox ticket review and resolve | `662` | Abrir o ticket → rever os detalhes → confirmar → o contador da lista diminui. Modelo para "Confirmar correspondência". |
| PayPal (web) | Add tracking information | `7381` | Validação em linha e ecrã de sucesso com um CTA de regresso. Não abri este fluxo, só li a descrição. |

---

## (b) Reference lock

**Tese:** *"Um serviço da escola com o calor de um produto de consumo: branco e azul-marinho calmos, fotografias reais dos objetos como protagonistas, e o verde-lima da Val do Rio reservado para o gesto seguinte."*

- **Direção principal: Zendesk.** Base branca. Lima só em ações. Faixas azul-marinho como "destinos" (hero, prova, rodapé). Hero fotográfico (aqui um vídeo) num palco arredondado. Títulos médios e amigáveis. Elevação quase nula.
- **Traço emprestado 1, do Airbnb (modo catálogo):** grelha de fotografias com proporção constante e metadados pequenos por baixo, sem moldura pesada. Texto secundário em cinza. Sombra ténue só no hover.
- **Traço emprestado 2, do Instagram Order Details e do Intercom:** a linha temporal de estado com a ação dentro do passo atual, e o painel de três colunas com dados em pares rótulo/valor para a secretaria.

**Rejeitar:**
- Tom Duolingo: mascotes, verde saturado em grandes áreas, botões "3D".
- Gradientes roxo/rosa "de IA" e glassmorphism em todo o lado.
- Fila de 3 cartões com um ícone num círculo colorido.
- Emojis.
- Lima em texto sobre branco (não tem contraste suficiente).
- Mosaico estilo Pinterest e chips em pastel aleatório.
- Hero só com texto centrado.
- Cópias da Zendesk: não usar o verde floresta (#203524) nem a sua composição com pessoa e auscultadores. O verde floresta passa a azul-marinho da marca.
- Cartões com sombra em todo o lado.
- Tracking positivo ou peso 800 nos títulos.

### Paleta (papéis)
Os valores de marca são estimados e devem ser medidos nos PNG da marca.

| Token | Hex | Papel |
|---|---|---|
| `--ink` | `#0E1B33` | Texto principal e títulos. Azul-marinho quase preto, derivado do texto do logótipo. |
| `--ink-muted` | `#55607A` | Texto secundário, legendas e metadados. |
| `--ink-subtle` | `#8A93A6` | Placeholders e ícones desativados. |
| `--navy` | `#13305E` | **Palcos escuros**: sobreposição do hero, faixa de prova, rodapé, painel do login. Nunca em fundos de formulários. |
| `--navy-deep` | `#0A1730` | Extremidade dos gradientes escuros e fundo do rodapé. |
| `--lime` | `#C6EE5E` | **Só ações principais**: preenchimento do botão (texto `--ink`), indicador do passo ativo, brilho subtil atrás do item resolvido. Nunca em texto sobre branco. |
| `--lime-ink` | `#5E8F12` | Variante legível do lima: uma palavra em destaque num título, números de prova sobre branco, ✓ concluído. |
| `--blue` | `#1E6FD9` | Links, anel de foco e estado "em análise / correspondência proposta". É o azul do símbolo VR, um pouco escurecido para AA. |
| `--blue-wash` | `#EAF2FD` | Fundo informativo e fundo da correspondência sugerida. |
| `--canvas` | `#FFFFFF` | Fundo da página. |
| `--surface` | `#F5F6F2` | Painéis agrupados, faixa de FAQ, fundo por trás das fotos. É um neutro "pedra" ligeiramente quente. |
| `--line` | `#E3E6EA` | Divisórias e contornos de inputs (`inset 0 0 0 1px`). |
| `--line-strong` | `#C9CED6` | Contorno do botão secundário e tracejado da zona de foto. |

**Estados** (cada um é um par fundo/texto, sempre em forma de cápsula):

| Estado | Fundo | Texto |
|---|---|---|
| Pendente | `#FFF4DB` | `#8A5A00` |
| Em análise / correspondência proposta | `#EAF2FD` | `#1E5BB8` |
| Encontrado / pronto a levantar | `#ECF7DA` | `#3F6B0A` |
| Não encontrado / arquivado | `#F0F1F4` | `#5B6475` |
| Entregue | `#ECF7DA` com ✓ | `#3F6B0A` |
| Erro | `#FDECEC` | `#B42318` |

**Gradiente do palco escuro** (adaptação do "Green product atmosphere" da Zendesk, com outro tom):
```css
radial-gradient(at 70% 110%, rgba(198,238,94,.18) 0%, transparent 45%),
radial-gradient(at 50% 100%, #1B3F78 0%, #0A1730 85%)
```

**Dark mode:** opcional. Se for feito, usar `--canvas #0B1222`, `--surface #121B2E`, texto `#E8ECF3`, e o lima mantém-se como preenchimento das ações.

### Tipografia
**Manter a Plus Jakarta Sans** (Google Fonts, já está no projeto) como **família única**, com pesos 400, 500, 600 e 700. Tem o carácter geométrico e arredondado das referências e não precisa de uma segunda fonte. Para números e códigos usar `font-variant-numeric: tabular-nums`. Se se quiser um mono para códigos (ex.: `RC-0142`), a opção é JetBrains Mono 500 a 13px, mas não é obrigatório.

| Receita | Tamanho / altura de linha | Peso | Tracking | Uso |
|---|---|---|---|---|
| display | 56/60 (telemóvel 36/40) | 600 | −0.03em | Título do hero. |
| h1 | 40/46 (telemóvel 30/36) | 600 | −0.02em | Título de página. |
| h2 | 28/34 | 600 | −0.015em | Secções. |
| h3 | 20/28 | 600 | −0.01em | Títulos de cartão e painel. |
| lead | 18/28 | 400 | normal | Texto de apoio do hero e das secções (`--ink-muted`). |
| body | 16/24 | 400 | normal | Texto corrido. |
| body-strong | 16/24 | 600 | normal | Rótulos e nomes de itens. |
| small | 14/20 | 400/500 | normal | Metadados e ajudas. |
| eyebrow | 12/16 | 700 | +0.06em, maiúsculas | Etiqueta acima dos títulos ("ACHADOS RECENTES"). |
| button | 16/20 | 600 | normal | Botões (14/18 nos compactos). |

### Espaçamento, raios e elevação
- **Escala (base 4):** 4 · 8 · 12 · 16 · 20 · 24 · 32 · 40 · 48 · 64 · 80 · 96.
  - Secções: 80px no desktop e 56px no telemóvel.
  - Container: 1200px de largura máxima, com 24px de margem lateral (16px no telemóvel).
  - Separações: etiqueta→título 8, título→texto 16, texto→ações 32, intervalo das grelhas 24 (16 no telemóvel).
- **Raios:**

| Elemento | Raio |
|---|---|
| Inputs | 12 |
| Botões | 14 (altura 48; compactos 40) |
| Chips, estados e pesquisa | 999 (cápsula) |
| Cartões e fotos | 16 |
| Painéis grandes | 28 |
| Palco do hero | 32 |
| Miniaturas | 10 |

- **Sombras:**
  - Por defeito: nenhuma.
  - Hover de cartão: `0 0 0 1px rgba(14,27,51,.05), 0 8px 24px -10px rgba(14,27,51,.22)`.
  - Popover e diálogo: `0 24px 48px -16px rgba(14,27,51,.32)`.
  - Barra de ações fixa: `0 -1px 0 var(--line)`.
  - Foco: `outline 2px var(--blue)` com offset de 2.

### Tratamento das fotos dos itens
- **Proporção 4:3 em todo o lado.** Na grelha e no detalhe, `object-fit: cover`, raio 16, fundo `--surface` enquanto carrega (com skeleton). Sem filtros nem tintas da marca.
- **Direção para o seed:** todos os objetos fotografados da mesma forma, para a grelha parecer um catálogo de produto e não uma colagem.
  - Ângulo 3/4 ligeiramente de cima, objeto centrado ocupando 60–70% do enquadramento.
  - Fundo neutro e liso, como o balcão claro da secretaria (cinza-pedra).
  - Luz natural lateral e sombra de contacto curta.
- **Sobreposições:** cápsula de estado no canto superior esquerdo (fundo branco a 92% + blur de 8px). Data relativa por baixo da foto, nunca por cima.
- **Sem foto** (perdido sem foto opcional): mostrar o ícone Lucide da categoria a 40px em `--ink-subtle`, sobre `--surface`. Nunca um placeholder genérico de "imagem".

### Ícones
- **Lucide**, traço 1.75, 20px por defeito, 16px em chips e metadados, 24px na navegação do telemóvel. Cor herdada (`currentColor`). Sem círculos coloridos à volta.
- **Categorias:** shirt (roupa), smartphone (eletrónica), backpack (mochilas), glasses (óculos), key-round (chaves), notebook-pen (material escolar), cup-soda ou bottle (garrafas), wallet (carteiras/documentos), watch (acessórios), package (outros).

### Logótipo
- `valdorio.png` no cabeçalho com 32–36px de altura sobre branco.
- Sobre azul-marinho, usar só o símbolo (`favicon.png`) ou o logótipo dentro de uma cápsula branca.
- Exportar versões redimensionadas (2× o tamanho exibido, WebP com ~400px de largura), porque os PNG atuais são de 1254/2164px e ~140 KB.

---

## (c) Padrões por ecrã

**1. Home e pesquisa** (Zendesk hero + Airbnb catálogo + chips do Pinterest)
- **Cabeçalho:** fixo, 72px, branco a 90% com blur e linha inferior. Logótipo à esquerda. Ao centro "Achados", "Como funciona" e "Os meus pedidos". À direita "Entrar" (botão secundário compacto) e "Perdi algo" (lima compacto).
- **Hero (lugar do vídeo de 8 s):**
  - Palco inset com 16px de margem e raio 32. Desktop: altura `min(640px, 78vh)`, largura total menos as margens. Telemóvel: proporção 4:5, raio 24.
  - `<video autoplay muted loop playsinline preload="metadata" poster="hero-poster.webp">`, com `object-fit: cover` e `object-position: 70% 50%`.
  - O vídeo deve ser exportado em 16:9 (1920×1080, H.264 e WebM, ≤3 MB) com o assunto no **terço direito** e o lado esquerdo calmo e escuro, para o texto.
  - Sobreposição: `linear-gradient(90deg, rgba(10,23,48,.78) 0%, rgba(10,23,48,.45) 40%, transparent 65%)`.
  - Com `prefers-reduced-motion`, mostrar só o poster e um botão de pausa discreto no canto inferior direito.
  - Coluna de texto com ~560px: etiqueta "SECRETARIA · ESCOLA PROFISSIONAL VAL DO RIO", display em branco ("Perdeste alguma coisa na escola? Vamos encontrá-la."), lead a 80% de branco.
  - Por baixo, uma **pesquisa em cápsula** com 56px de altura ("Procura por objeto, cor ou marca…") e duas ações: "Reportar objeto perdido" (lima) e "Ver achados" (contorno branco).
  - Um cartão branco pequeno a flutuar no canto inferior direito, com a foto de um item e o estado "Pronto a levantar". É o "fragmento de produto" da Zendesk.
- **Faixa de prova:** 3 números com dados reais ("itens devolvidos este ano", "tempo médio até devolução", "achados por levantar"), em `--lime-ink` a 40px sobre branco, com rótulo pequeno por baixo.
- **Achados recentes:**
  - Etiqueta e h2 à esquerda; "Ver todos →" à direita.
  - Fila de chips de categoria com ícone Lucide; ativo = `--ink` com texto branco; desliza na horizontal no telemóvel.
  - Grelha de 4 colunas (2 no telemóvel). Cada cartão: foto 4:3, depois `body-strong` (nome), `small` muted ("Pavilhão B · há 2 dias") e a cápsula de estado sobre a foto.
- **Como funciona:** três passos ligados por uma linha vertical fina (adaptação do "Connected mechanism" da Zendesk): Reportas → A secretaria cruza com os achados → Levantas na secretaria. Cada passo mostra um mini-fragmento de interface, não um ícone num círculo.
- **FAQ:** acordeões com regra de 1px num fundo `--surface` (fecho calmo do Airbnb). Inclui horário e local da secretaria.
- **Rodapé:** azul-marinho escuro, com o símbolo, os contactos da secretaria e a linha "Precisas de ajuda? **Fala com a secretaria**" (link lima sublinhado).
- **Pesquisa sem resultados:** "Ainda não temos nada parecido com «casaco verde»." Ações: "Limpar filtros" e "Reportar como perdido" (lima), com a pesquisa pré-preenchida na descrição.

**2. Reportar perdido** (barra de passos e dicas da Farfetch, lista de opções do komoot, fluxos 7175 e 4943)
- Página própria, coluna de 640px com um painel de dicas de 280px à direita no desktop.
- Barra de **3 passos** no topo, em segmentos com rótulo: 1 O quê · 2 Descrição · 3 Foto e confirmação.
- **Passo 1:** grelha de mosaicos de categoria (3×3 no desktop, 2 colunas no telemóvel). Cada mosaico tem ícone 24 e rótulo, 88px de altura, raio 16, contorno `--line`. O selecionado tem contorno de 2px `--ink` e ✓ lima. O tipo/subcategoria é um select que aparece depois.
- **Passo 2:**
  - Textarea obrigatória com 6 linhas e contador.
  - Por baixo, chips de ajuda que inserem texto: "Cor", "Marca", "Tamanho", "Sinais particulares".
  - Campos opcionais "Onde achas que perdeste?" (select de locais) e "Quando?" (data, por defeito hoje).
  - Painel lateral "Como descrever bem": por exemplo "Mochila Eastpak azul-marinho, porta-chaves do Benfica".
- **Passo 3:**
  - Zona de foto opcional (tracejado `--line-strong`, raio 16) com "Tirar foto" (`capture="environment"`) e "Escolher ficheiro". Depois de escolhida, aparece a miniatura com ✕.
  - Resumo do pedido em pares rótulo/valor.
- **Barra de ações fixa em baixo:** "Voltar" (texto) e "Continuar" / "Enviar pedido" (lima). O botão fica desativado até os obrigatórios estarem válidos, com erros em linha a vermelho por baixo do campo.
- **Sucesso:** ecrã com ✓ grande, "Pedido RC-0142 registado" e "Vais receber notificação quando houver novidades". Ações: "Ver estado do pedido" (lima) e "Voltar ao início".

**3. Estado do pedido** (Instagram Order Details e separadores do Klarna)
- **Em "Conta › Os meus pedidos":** separadores em cápsula "Em curso / Resolvidos". Cada linha mostra miniatura, nome, código, data e cápsula de estado.
- **Página do pedido:**
  - Cabeçalho com foto ou ícone de categoria, h1 com o objeto, código e a cápsula de estado grande.
  - **Linha temporal vertical:** ● Pedido registado (data) → ● Em análise pela secretaria → ● Correspondência encontrada (com o cartão do item encontrado e a foto) → ○ Pronto a levantar.
  - O passo atual tem o ponto lima com anel e uma ação dentro da linha: "Levantar na secretaria — 2.ª a 6.ª, 8h30–17h, Bloco A" e "Confirmo que é meu".
  - Os passos futuros aparecem em cinza.
  - "Não encontrado" fecha a linha temporal com ○ cinza e um texto empático, sem vermelho. Ações: "Atualizar descrição" e "Manter pedido aberto".
- **Notas da secretaria:** bloco `--surface` por baixo.

**4. Detalhe de item** (Asos e Airbnb)
- Duas colunas 7/5.
- Esquerda: foto 4:3 grande com raio 16 e zoom ao clicar (lightbox), com miniaturas se houver mais fotos.
- Direita:
  - Cápsula de estado e h1.
  - Lista rótulo/valor: Categoria, Encontrado em, Data, Código RC-xxxx, Entregue à secretaria por.
  - Descrição em body.
  - CTA lima "É meu — pedir levantamento", que abre uma confirmação curta com a pergunta "descreve um sinal que só o dono saberia". CTA secundário "Partilhar".
- **"Objetos parecidos":** fila de 4 cartões.
- No telemóvel: foto em largura total e CTA fixo em baixo.

**5. Painel da secretaria com correspondências** (Intercom em três painéis e Kinhive para o porquê da coincidência)
- **Navegação lateral (240px):** Correspondências (contador), Perdidos pendentes, Achados por reclamar, Devolvidos, Registar encontrado (botão lima no topo).
- **Lista central (360px):** pedidos de perdido pendentes. Cada linha tem ícone ou miniatura, descrição truncada, há quanto tempo e um selo "3 sugestões" em `--blue-wash`.
- **Painel de comparação (resto da largura):** duas colunas lado a lado, **Perdido (aluno)** ↔ **Encontrado (candidato)**.
  - Fotos e descrições alinhadas linha a linha: categoria, cor, marca, local, data.
  - Os campos que coincidem levam ✓ `--lime-ink`; as diferenças ficam em muted.
  - Por cima, "Coincidência 82%" (barra fina) e chips de razões ("mesma categoria", "azul", "Nike", "mesmo pavilhão"), com as palavras realçadas como no Kinhive.
  - Setas ‹ › para os outros candidatos (1 de 3).
  - Ações: "Confirmar correspondência" (lima), "Não é este" (secundário) e "Marcar como não encontrado" (texto).
- **Confirmação:** diálogo pequeno ao estilo Intercom: "Confirmar que o casaco RC-0131 é do pedido RC-0142? O aluno será notificado para levantar." Ações "Confirmar e notificar" / "Cancelar". Depois de confirmar, o contador desce e aparece um toast.
- **Estado vazio:** "Nenhuma correspondência por rever. Bom trabalho." com o ícone check-circle.

**6. Registar encontrado com câmara** (Pexels, fluxos 4943 e 12532)
- **Desktop:** painel `--surface` com raio 28.
  - Esquerda: **foto obrigatória**. Zona 4:3 grande com dois botões, "Tirar foto" (`input capture="environment"`, ou `getUserMedia` com obturador) e "Carregar ficheiro" (também aceita arrastar).
  - Depois de escolhida: pré-visualização, botão "Repetir" e estado de carregamento visível.
  - Direita: Categoria (select com ícones), Descrição (textarea com os mesmos chips de ajuda), Data (hoje), Local (select de locais da escola) e Notas internas.
- **Barra inferior fixa:** à esquerda o estado ("○ Falta a foto" / "✓ Foto carregada"); à direita "Registar achado" (lima, desativado sem foto).
- **Após registar:** painel "Possíveis donos" com os pedidos de perdido semelhantes e a ligação direta para a comparação.
- **Telemóvel:** abre direto na câmara em ecrã inteiro com obturador grande; depois o formulário em coluna única com a foto no topo.

**7. Login**
- Ecrã dividido.
- Esquerda (480px): logótipo, h1 "Entrar no Reencontrar", e-mail institucional, palavra-passe, "Entrar" (lima, largura total), "Esqueci-me da palavra-passe" (link azul), e a nota "Usa o teu e-mail @valdorio.net".
- Direita: palco azul-marinho com o gradiente da marca e o poster do vídeo do hero (ou uma foto de item), mais uma frase curta e o cartão flutuante "Pronto a levantar".
- Telemóvel: só o formulário, com o símbolo no topo.

**Copy:** português de Portugal, segunda pessoa informal ("Perdeste", "Vamos encontrá-la"), frases curtas, ações com verbo ("Reportar objeto perdido", "Confirmar correspondência"). Sem "revolucionário" nem emojis.
