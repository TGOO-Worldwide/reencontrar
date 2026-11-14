# Revisão do diretor de design: auditoria e reference lock do Reencontrar

## Veredito
- **Auditoria: aprovada com alterações.** É sólida e específica, com linhas citadas e medições feitas. Faltam três áreas inteiras, descritas na secção B.
- **Reference lock: aprovado com alterações significativas.** A estrutura dos ecrãs é boa. A paleta, porém, não é a da marca: é a da Zendesk com outro nome. Essa parte tem de ser refeita antes de avançar.

Fiz duas verificações próprias, sem alterar código:
- **Cores da marca.** Medi as cores reais píxel a píxel nos PNG, num canvas do browser interno. Abri um separador meu e fechei-o no fim.
- **Contrastes.** Calculei com a fórmula WCAG 2.x todos os contrastes que aparecem abaixo.

**Cores medidas nos PNG:**
- Verde da marca: **#52AC02 a #6BB704** (verde-relva saturado, valor médio cerca de #62AE03).
- Azul-marinho do texto: **#01397E**.
- Azul do degradê do símbolo: cerca de **#0070C0**.

---

## A. Problemas, por ordem de gravidade

### Graves
1. **O "lima" proposto não é a marca.** `--lime #C6EE5E` é um lima elétrico pastel, que é exatamente o *signature* da Zendesk ("electric lime"). O verde da ValdoRio é #6BB704, mais escuro e mais "relva". Os azuis-marinho também foram inventados (`#13305E`, `#0E1B33`, `#0A1730`) e não correspondem ao #01397E do logótipo, que é mais saturado. O documento dizia "estimados, medir depois", mas é a parte mais importante do lock. O resultado seria um clone da Zendesk com um logótipo da escola colado: o "SaaS bonito médio" que o cliente quer evitar.
2. **A proposta reintroduz problemas que a auditoria acabou de condenar.** Quatro casos:
   - **Bordas de input.** `--line #E3E6EA` é usado nos inputs com rácio **1.25:1**, exatamente o valor que a auditoria (1.4) marcou como falha 1.4.11.
   - **Contorno do botão secundário e tracejado.** `--line-strong #C9CED6` dá **1.58:1**, o que também falha.
   - **Halo lima.** O gradiente do palco tem um halo radial lima (`rgba(198,238,94,.18)`), o mesmo "blob radial" do item 1.2.1 da auditoria.
   - **Números de prova.** A "faixa de prova" com 3 números regressa (1.2.3). Com um seed de 8 a 12 itens, mostraria "6 itens devolvidos", o que enfraquece o produto em vez de o provar.
3. **Contrastes da proposta que falham AA para texto normal:**

| Par | Rácio | Problema |
|---|---|---|
| `--lime-ink #5E8F12` sobre branco | 3.88 | Proposto para "uma palavra em destaque" e "✓ concluído". Só serve para texto ≥ 24px ou ícones. |
| `--blue #1E6FD9` sobre `--blue-wash #EAF2FD` | 4.30 | É o par "fundo da correspondência sugerida" com link: falha. |
| `--ink-subtle #8A93A6` sobre branco | 3.09 | Proposto para placeholders, que são texto: falha 1.4.3. |
| `--lime` sobre branco | 1.33 | Está bem proibido como texto. Mas também não serve como indicador de passo ativo, nem como ✓ sobre branco: falha 1.4.11, que exige 3:1. |

4. **Falta personalidade própria.** A tese ("calor de produto de consumo") vale para qualquer produto. Para não ser genérico, o sistema precisa de um elemento-assinatura vindo do domínio e da marca, e não de outra empresa. Proponho (ver C):
   - a **etiqueta de achado**: um cartão-tag com furo, código `RC-0142` em mono e data, usado em cartões, no sucesso e no balcão;
   - os **pontos azuis do logótipo** como linguagem dos nós da linha temporal e do indicador de passos.
5. **Privacidade de menores (RGPD) e risco de fraude. Nem a auditoria nem o lock tocam nisto.**
   - "Entregue à secretaria por <nome>" no detalhe público expõe nomes de alunos.
   - Os pedidos de perdido não podem ser públicos. Uma descrição detalhada ("iPhone 13 azul, capa do Benfica") permite reclamações falsas.
   - As fotos de achados públicas devem omitir ou desfocar objetos identificáveis: cartão de aluno, documentos, ecrãs de telemóvel desbloqueados.
   - É preciso remover o EXIF/GPS das fotos tiradas com a câmara.
   - A Google Fonts servida da CDN da Google tem precedente judicial na UE (LG München, 2022). Recomendo alojar o woff2 na própria app.
6. **Estados: o pedido diz 3, a proposta usa 6.** O utilizador pediu "pendente / encontrado / não encontrado". O lock usa pendente, em análise, correspondência proposta, pronto a levantar, entregue e erro. É preciso mapear:
   - **Estados públicos do aluno (3):** Pendente, Encontrado (com subestado "pronto a levantar" e depois "entregue") e Não encontrado.
   - **Estados internos da secretaria:** "em análise" e "correspondência proposta" ficam só aqui.

   Sem este mapeamento, o backend vai divergir do design.

### Médios
7. **"Coincidência 82%" é precisão falsa.** O algoritmo pedido é uma heurística de categoria e descrição. Usar níveis qualitativos ("Forte", "Possível") com chips de razões, como no Kinhive. A percentagem engana a secretaria.
8. **Falta o telemóvel-primeiro para o aluno.** Quase todas as referências e padrões são desktop. A auditoria mediu um cabeçalho de 111px no telemóvel, e a proposta não resolve: fala de um cabeçalho de 72px com blur, sem dizer como fica a navegação a 375px. Falta definir um cabeçalho de 56px, um menu compacto ou uma barra inferior com "Perdi uma coisa" sempre acessível, e a câmara no fluxo do aluno.
9. **Inconsistências internas:**
   - A grelha de categorias é "3×3", mas há 10 categorias na lista de ícones.
   - Há dois rótulos para a mesma ação: "Perdi algo" e "Reportar objeto perdido".
   - A etiqueta do hero escreve "VAL DO RIO", e a auditoria diz que o logótipo escreve "ValdoRio". É preciso uma regra: nome oficial em texto ("Escola Profissional Val do Rio"), estilização só no logótipo. O cliente tem de confirmar.
   - Há 7 raios diferentes (10/12/14/16/28/32/999), e botões a 14 ao lado de inputs a 12 desalinham.
10. **O ícone `bottle` não existe no Lucide.** Usar `glass-water` ou `milk`. A proposta também não resolve o lucide de 450 KB que a auditoria apontou. Proposta: um sprite SVG inline com os cerca de 25 ícones usados.
11. **Etiquetas em maiúsculas por cima de todos os títulos** são, hoje, um dos maiores sinais de "landing de IA". Limitar a 1 ou 2 por página (hero e secção de achados).
12. **Factos inventados apresentados como reais:** "Bloco A, 2.ª a 6.ª 8h30–17h", "Pavilhão B", "Vais receber notificação". Não há sistema de notificações confirmado (e-mail?). Marcar como *placeholder* a confirmar com a escola, ou não prometer notificações.
13. **Lacunas na auditoria:**
   - Não testou ponta a ponta os fluxos de "Isto é meu!", aprovar e entregar, nem os seus estados intermédios.
   - Não reviu `lang="pt-PT"`, formato de datas pt-PT, meta/OG para partilha, página 404 nem o estado sem sessão de cada página.
   - Não comparou com a produção (reencontrar.apps.tgoo.eu).
   - Fotos de câmara: não disse nada sobre o peso (4 a 12 MB), a orientação EXIF ou o redimensionamento no cliente.
   - Seed: não disse nada sobre a validação no servidor da foto obrigatória, nem sobre o modelo de dados (estado do pedido de perdido e ligação perdido↔encontrado).
   - Teclado: não avaliou a ordem de tabulação nem o leitor de ecrã para além dos atributos.

### Menores
14. **Referências do Refero:**
   - Os ids de Brilliant, Era e Faire estão truncados (`b36dc35b-…`), por isso não são citáveis.
   - 6 dos 12 ecrãs e o fluxo 7381 não foram vistos, entre eles o Kinhive, que fundamenta uma funcionalidade central.
   - Falta uma referência do próprio domínio: um portal de *lost property* de transportes, aeroporto ou universidade.
   - Os ids completos dados (Zendesk, Airbnb, Farfetch, komoot, Instagram, Intercom, Pexels) estão corretos em formato e são relevantes.
15. **Copy pt-PT:** "Reportar" é aceitável, mas "Comunicar perda" ou "Perdi uma coisa" soa mais natural para adolescentes. "Password" deve ser "Palavra-passe". O tom informal ("Perdeste") está certo para o público.
16. **Tipografia:** a Plus Jakarta Sans está disponível e cobre Latin Extended (á, à, â, ã, ç, é, ê, í, ó, ô, õ, ú). Está bem, mas sozinha é neutra. O mono (JetBrains Mono, que tem acentos) deixa de ser "opcional" e passa a obrigatório, porque é o que dá voz à etiqueta de achado.

---

## B. O que mudaria (resumo acionável)
1. Substituir a paleta pelos tokens da secção D, ancorados nas cores medidas.
2. Remover o halo radial e a faixa de 3 números. No lugar, pôr uma faixa "Como funciona" com etiquetas reais do seed, ou "Achados desta semana".
3. Definir a assinatura: **etiqueta de achado** (mono, furo, código) e **nós em ponto** do logótipo na linha temporal e nos passos.
4. Mapear 3 estados públicos e N estados internos. Marcar a correspondência como "Forte/Possível", sem percentagem.
5. Escrever uma secção "Privacidade" no plano: pedidos de perdido privados, sem nomes de alunos em público, remoção do EXIF, fotos sensíveis desfocadas.
6. Especificar o telemóvel: cabeçalho de 56px, CTA fixo, captura com `capture="environment"`, redimensionamento a cerca de 1600px em WebP/JPEG antes do upload.
7. Unificar o CTA ("Perdi uma coisa"), corrigir a grelha de categorias (10 → 4×3 no desktop, 2 colunas no telemóvel, com "Outro") e trocar `bottle` por `glass-water`.

---

## C. Direção corrigida (tese)
*"O balcão de achados da escola, bem organizado: fotografias honestas dos objetos, cada uma com a sua etiqueta, o azul-marinho da ValdoRio como estrutura e o verde da escola como o gesto de agir."*

- **Mantém-se:**
  - a estrutura Zendesk de base branca, palco escuro só como destino e elevação quase nula;
  - o catálogo fotográfico do Airbnb;
  - a linha temporal do Instagram;
  - os três painéis do Intercom.
- **Assinatura própria:**
  - etiqueta de achado: código em mono, raio 8 e um "furo" de 6px;
  - pontos (círculos de 8px em azul da marca) nos nós da linha temporal, nos passos e nos marcadores de lista;
  - o degradê verde→azul do símbolo usado **uma só vez**, numa linha de 3px no topo do palco do hero e no ecrã de sucesso, nunca em botões.

---

## D. Tokens corrigidos

### Paleta (rácios calculados)
| Token | Hex | Papel | Contraste |
|---|---|---|---|
| `--ink` | `#0B1F3F` | Texto, títulos, texto dos botões verdes | 16.38 sobre branco |
| `--brand-navy` | `#01397E` | Palcos escuros, rodapé, chip ativo. **É a cor real do logótipo.** | Branco sobre ele: 11.12 |
| `--brand-green` | `#6BB704` | **Preenchimento do botão principal** e indicador de passo ativo. Nunca texto sobre branco (2.50). | `--ink` sobre ele: **6.55** (AA). `#01397E` sobre ele: só 4.45, não usar. |
| `--green-bright` | `#9BD93A` | Destaques e foco sobre fundos escuros | 6.56 sobre `#01397E`, 9.66 sobre `--ink` |
| `--green-ink` | `#3F7A00` | Texto e ✓ verdes sobre branco | 5.26 |
| `--blue` | `#0063B3` | Links e anel de foco (é o #0070C0 da marca escurecido) | 6.11 sobre branco, 5.36 sobre `--blue-wash` |
| `--blue-brand` | `#0070C0` | Decorativo: pontos e degradê | 5.15 sobre branco |
| `--blue-wash` | `#E8F1FB` | Fundo informativo | — |
| `--ink-muted` | `#5B6476` | Texto secundário e metadados | 5.95 sobre branco, 5.43 sobre `--surface` |
| `--ink-placeholder` | `#6A7385` | Placeholders | 4.77 |
| `--ink-disabled` | `#8B93A3` | Só elementos desativados (isentos de contraste) | 3.09 |
| `--canvas` | `#FFFFFF` | Fundo da página | — |
| `--surface` | `#F4F5F1` | Painéis e fundo das fotos | — |
| `--line` | `#E3E6EA` | **Só** divisórias decorativas | 1.25 (não usar em controlos) |
| `--line-control` | `#7E8798` | Contorno de inputs, botão secundário e tracejado da foto | **3.62** (passa 1.4.11) |

**Estados.** Todos são cápsulas fundo/texto. Nenhum estado usa preenchimento sólido verde, para não confundir com o CTA.

| Estado | Público? | Fundo / texto | Rácio |
|---|---|---|---|
| Pendente | sim | `#FFF3D6` / `#8B5A00` | 5.35 |
| Em análise *(interno)* | não | `#E8F1FB` / `#005FAF` | 5.65 |
| Encontrado · pronto a levantar | sim | `#EEF7E0` / `#2F6300` | 6.54 |
| Entregue | subestado de Encontrado | `#EEF0F3` / `#5B6476` + ✓ `--green-ink` | 5.21 |
| Não encontrado | sim | `#EEF0F3` / `#5B6476` | 5.21 |
| Erro | — | `#FDEDEC` / `#B42318` | 5.79 |

**Palco escuro:** `linear-gradient(160deg, #01397E 0%, #0B1F3F 90%)`, sem halo radial. Sobre o vídeo do hero: `linear-gradient(90deg, rgba(11,31,63,.80) 0%, rgba(11,31,63,.45) 42%, transparent 68%)`.

**Foco:** `outline: 2px solid var(--blue); outline-offset: 2px`. Sobre fundos escuros: `var(--green-bright)`.

### Tipografia
- **Famílias:**
  - Plus Jakarta Sans, variable woff2 **alojada na própria app**, subset latin + latin-ext, com `font-display: swap` e `preload`. Pesos 400, 500, 600 e 700.
  - JetBrains Mono 500, só para códigos e etiquetas de achado.
- **Escala** (só valores da escala; nada inline):

| Estilo | Tamanho / linha | Peso | Tracking | Notas |
|---|---|---|---|---|
| display | 56/60 | 600 | −0.025em | Telemóvel 36/40, com −0.015em |
| h1 | 40/48 | 600 | −0.02em | Telemóvel 30/36 |
| h2 | 28/36 | 600 | −0.01em | — |
| h3 | 20/28 | 600 | normal | — |
| lead | 18/28 | 400 | normal | `--ink-muted`, `max-width` 60ch |
| body | 16/24 | 400 | normal | Nunca abaixo de 16 em inputs, para evitar o zoom no iOS |
| label | 14/20 | 600 | normal | — |
| small | 14/20 | 400 | normal | — |
| eyebrow | 12/16 | 600 | +0.08em, maiúsculas | Máximo 2 por página |
| code | 14/20 | 500 | — | JetBrains Mono, `tabular-nums` |

### Espaçamento
- **Base 4:** 4 · 8 · 12 · 16 · 24 · 32 · 48 · 64 · 96. Retirei 20, 40 e 80 para obrigar a saltos claros.
- **Secções:** 96 no desktop, 64 no telemóvel.
- **Container:** 1200 de largura máxima.
- **Margem lateral:** 24 no desktop e **16 no telemóvel**, aplicada pelo container e nunca reescrita por `.pagina`.
- **Alvos de toque:** mínimo 44px.
- **Cabeçalho:** 64 no desktop, 56 no telemóvel.

### Raios (4 níveis + cápsula)
| Nível | Uso |
|---|---|
| 8 | Miniaturas, etiqueta de achado |
| 12 | Inputs e botões (a mesma altura de 48, ou 40 nos compactos, para alinharem) |
| 20 | Cartões, fotos, painéis |
| 28 | Palco do hero (20 no telemóvel) |
| 999 | Só cápsulas de estado e chips de filtro |

Botões **não** são cápsula, para cortar com o padrão "pills em tudo".

### Sombras
| Nome | Valor | Uso |
|---|---|---|
| none | — | Por defeito |
| hover | `0 0 0 1px rgba(11,31,63,.06), 0 8px 24px -12px rgba(11,31,63,.24)` | Cartão no hover |
| overlay | `0 24px 48px -16px rgba(11,31,63,.32)` | Diálogos e popovers |
| sticky-bar | `0 -1px 0 var(--line)` | Barra de ações fixa |

---

## E. Pontos que o cliente tem de decidir
- A grafia do nome em texto: "Val do Rio" ou "ValdoRio".
- O horário e o local reais da secretaria.
- Se haverá notificações por e-mail.
- Se os pedidos de perdido ficam privados. A minha recomendação é que fiquem.
