// src/utils/match.js — sistema de correspondência ("match") entre PERDIDOS e ENCONTRADOS
//
// Ideia: comparamos um objeto perdido com um encontrado e damos pontos a cada coincidência
// (categoria, cor, marca, palavras em comum, local, datas, tamanho). O total fica entre 0 e 100.
//   >= 60  -> "forte"     35–59 -> "possível"     < 35 -> não é sugerido
// Cada ponto ganho (ou perdido) fica explicado em "motivos", para a secretaria perceber a sugestão.
//
// É uma função pura: não fala com a base de dados (as rotas é que escolhem os candidatos).
// Testes: node --test testes/match.test.js

// ---------- Pesos (ver docs/auditoria/4-plano-funcional.md §3) ----------
const PESOS = {
  categoria: 30,
  cor: 15,
  marca: 20,
  palavra: 6, palavrasMax: 24,
  local: 5,
  dias3: 6, dias14: 3,
  antesDePerder: -20,   // encontrado datado antes de o objeto ter sido perdido
  tamanhoIgual: 5, tamanhoDiferente: -10
};
const FOLGA_DIAS = 2;     // tolerância para datas mal indicadas pelo aluno
const MINIMO_SUGESTAO = 35;
const MINIMO_FORTE = 60;

const PALAVRAS_IGNORADAS = new Set(['de', 'da', 'do', 'das', 'dos', 'com', 'um', 'uma', 'o', 'a', 'os', 'as',
  'e', 'em', 'no', 'na', 'nos', 'nas', 'para', 'por', 'que', 'tem', 'muito', 'meu', 'minha', 'meus', 'minhas',
  'sem', 'mais', 'foi', 'era', 'ser', 'esta', 'este', 'isto', 'acho', 'perdi', 'perdeu', 'encontrado',
  'encontrei', 'deixei', 'dia', 'ontem', 'hoje', 'tipo', 'cor', 'onde', 'quando', 'nao', 'sei']);

// Sinónimos em português: cada grupo fica reduzido a uma só palavra (a primeira)
const GRUPOS_SINONIMOS = [
  ['telemovel', 'telefone', 'smartphone', 'tlm', 'telemoveis'],
  ['casaco', 'blusao', 'kispo', 'jaqueta', 'sweat', 'sweatshirt', 'hoodie', 'parka', 'anorak', 'impermeavel'],
  ['mochila', 'saco', 'mala'],
  ['cachecol', 'lenco', 'echarpe'],
  ['garrafa', 'cantil', 'termo', 'termica', 'termos'],
  ['chave', 'chaveiro'],
  ['oculos', 'oculo'],
  ['caderno', 'bloco', 'dossier', 'dossie', 'sebenta'],
  ['auriculares', 'auricular', 'fones', 'fone', 'headphones', 'headphone', 'earbuds', 'airpods'],
  ['carteira', 'portamoedas'],
  ['estojo', 'penal'],
  ['tenis', 'sapatilhas', 'sapatilha'],
  ['calculadora', 'maquina']
];

// Cores (lista fechada) -> forma base no masculino/singular
const CORES = {
  azul: 'azul', azuis: 'azul', marinho: 'azul',
  preto: 'preto', preta: 'preto', pretos: 'preto', pretas: 'preto',
  branco: 'branco', branca: 'branco', brancos: 'branco', brancas: 'branco',
  vermelho: 'vermelho', vermelha: 'vermelho', encarnado: 'vermelho', encarnada: 'vermelho',
  verde: 'verde', verdes: 'verde',
  amarelo: 'amarelo', amarela: 'amarelo',
  cinzento: 'cinzento', cinzenta: 'cinzento', cinza: 'cinzento', cinzentos: 'cinzento',
  rosa: 'rosa', cor_de_rosa: 'rosa',
  roxo: 'roxo', roxa: 'roxo', lilas: 'roxo',
  laranja: 'laranja',
  castanho: 'castanho', castanha: 'castanho', castanhos: 'castanho',
  bege: 'bege',
  dourado: 'dourado', dourada: 'dourado',
  prateado: 'prateado', prateada: 'prateado', prata: 'prateado',
  transparente: 'transparente'
};

// Marcas -> nome para mostrar. Alguns produtos denunciam a marca (iphone -> Apple).
const MARCAS = {
  apple: 'Apple', iphone: 'Apple', ipad: 'Apple', airpods: 'Apple', macbook: 'Apple',
  samsung: 'Samsung', galaxy: 'Samsung', xiaomi: 'Xiaomi', redmi: 'Xiaomi', huawei: 'Huawei',
  oppo: 'Oppo', realme: 'Realme', motorola: 'Motorola', nokia: 'Nokia', sony: 'Sony', jbl: 'JBL',
  lenovo: 'Lenovo', asus: 'Asus', acer: 'Acer', hp: 'HP', lg: 'LG',
  nike: 'Nike', adidas: 'Adidas', puma: 'Puma', vans: 'Vans', converse: 'Converse', reebok: 'Reebok',
  eastpak: 'Eastpak', quechua: 'Quechua', northface: 'The North Face', zara: 'Zara', levis: "Levi's",
  casio: 'Casio', texas: 'Texas Instruments', rayban: 'Ray-Ban', swatch: 'Swatch', fossil: 'Fossil',
  stanley: 'Stanley', tupperware: 'Tupperware', ambar: 'Ambar', bic: 'BIC', parker: 'Parker'
};

// "Ténis PRETOS!" -> "tenis pretos" (minúsculas, sem acentos, só letras e números)
function normalizar(texto) {
  return String(texto || '')
    .toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/ray[\s-]*ban/g, 'rayban')            // marcas escritas com hífen ou espaço
    .replace(/north[\s-]*face/g, 'northface')
    .replace(/porta[\s-]*moedas/g, 'portamoedas')
    .replace(/cor[\s-]*de[\s-]*rosa/g, 'cor_de_rosa')
    .replace(/[^a-z0-9_]+/g, ' ')
    .trim();
}

// Plural simples: "casacos" -> "casaco", "cachecóis" -> "cachecol", "luzes" -> "luz"
function singular(p) {
  if (p.length > 5 && p.endsWith('ois')) return p.slice(0, -3) + 'ol';
  if (p.length > 4 && /(r|z|s)es$/.test(p)) return p.slice(0, -2);
  if (p.length > 3 && p.endsWith('s') && !p.endsWith('ss') && !p.endsWith('us')) return p.slice(0, -1);
  return p;
}

// Mapa palavra -> palavra base (construído uma vez, já com as palavras normalizadas)
const SINONIMOS = new Map();
for (const grupo of GRUPOS_SINONIMOS) {
  const base = grupo[0];
  for (const p of grupo) { SINONIMOS.set(p, base); SINONIMOS.set(singular(p), base); }
}

// Converte uma palavra já normalizada na sua forma base (para comparar)
function formaBase(p) {
  if (SINONIMOS.has(p)) return SINONIMOS.get(p);
  const s = singular(p);
  return SINONIMOS.get(s) || s;
}

// Analisa o texto de um item: palavras-chave (formas base), cores e marcas
function analisar(item) {
  const palavras = new Map();   // forma base -> palavra para mostrar nos motivos
  const cores = new Set();
  const marcas = new Set();
  // Quando o título fica vazio, a API gera-o como "<Categoria> <cor>" (ex.: "Roupa Azul").
  // O nome da categoria no título não pode contar como palavra em comum (já vale +30 na categoria).
  const daCategoria = new Set(normalizar(item.categoria).split(' ').filter(Boolean).map(formaBase));
  const partes = [[item.titulo, true], [item.descricao, false]];
  for (const [texto, ehTitulo] of partes) {
    // Palavra como o utilizador a escreveu (com acentos), por forma base:
    // os motivos mostram "alça" e não "alca"
    const originais = new Map();
    for (const r of String(texto || '').toLowerCase().split(/[^\p{L}\p{N}]+/u)) {
      const b = r && formaBase(normalizar(r));
      if (b && !originais.has(b)) originais.set(b, r);
    }
    for (const p of normalizar(texto).split(' ')) {
      if (!p) continue;
      if (CORES[p]) { cores.add(CORES[p]); continue; }          // cores e marcas contam à parte,
      if (MARCAS[p]) { marcas.add(MARCAS[p]); continue; }       // não como palavras-chave
      if (p.length <= 2 || PALAVRAS_IGNORADAS.has(p) || /^\d+$/.test(p)) continue;
      const base = formaBase(p);
      if (ehTitulo && daCategoria.has(base)) continue;
      if (!palavras.has(base)) palavras.set(base, originais.get(base) || base);
    }
  }
  // A cor indicada no campo "cor" tem prioridade; a da descrição só conta se o campo estiver vazio
  const corCampo = new Set(normalizar(item.cor).split(' ').map(p => CORES[p]).filter(Boolean));
  return { palavras, cores: corCampo.size ? corCampo : cores, marcas };
}

// Compatibilidade: lista de palavras-chave (formas base) de um texto
function palavrasChave(texto) {
  return [...analisar({ titulo: texto }).palavras.keys()];
}

// "2026-10-13" ou Date -> dia (número de dias desde 1970), ou null
function dia(valor) {
  if (!valor) return null;
  const t = valor instanceof Date ? valor.getTime() : Date.parse(String(valor).slice(0, 10) + 'T00:00:00Z');
  return Number.isNaN(t) ? null : Math.round(t / 86400000);
}

function normalizarTamanho(t) {
  const v = String(t || '').trim().toUpperCase();
  if (!v || v === 'NÃO SEI' || v === 'NAO SEI' || v === 'ÚNICO' || v === 'UNICO') return null; // não ajuda a decidir
  return v;
}

// Compara dois itens. Devolve { pontuacao (0–100), nivel ('forte'|'possivel'|null), motivos[] }
function avaliar(a, b) {
  let pontos = 0;
  const motivos = [];

  // 1. Categoria
  if (a.categoria_id != null && Number(a.categoria_id) === Number(b.categoria_id)) {
    pontos += PESOS.categoria;
    motivos.push('Mesma categoria');
  }

  const ia = analisar(a), ib = analisar(b);

  // 2. Cor
  const cores = [...ia.cores].filter(c => ib.cores.has(c));
  if (cores.length) { pontos += PESOS.cor; motivos.push('Cor: ' + cores.join(', ')); }

  // 3. Marca
  const marcas = [...ia.marcas].filter(m => ib.marcas.has(m));
  if (marcas.length) { pontos += PESOS.marca; motivos.push('Marca: ' + marcas.join(', ')); }

  // 4. Palavras-chave em comum (6 pontos cada, no máximo 24)
  const comuns = [...ia.palavras.keys()].filter(p => ib.palavras.has(p));
  if (comuns.length) {
    pontos += Math.min(comuns.length * PESOS.palavra, PESOS.palavrasMax);
    motivos.push('Palavras: ' + comuns.slice(0, 6).map(p => ia.palavras.get(p)).join(', '));
  }

  // 5. Local
  if (a.local_id != null && Number(a.local_id) === Number(b.local_id)) {
    pontos += PESOS.local;
    motivos.push(a.local ? 'Mesmo local: ' + a.local : 'Mesmo local');
  }

  // 6. Datas — sabendo qual é o perdido, um encontrado "antes" de se perder é suspeito
  const perdido = a.tipo === 'perdido' ? a : b.tipo === 'perdido' ? b : null;
  const encontrado = perdido === a ? b : perdido === b ? a : null;
  const dp = dia(perdido ? perdido.data_ocorrencia : a.data_ocorrencia);
  const de = dia(encontrado ? encontrado.data_ocorrencia : b.data_ocorrencia);
  if (dp != null && de != null) {
    if (perdido && de < dp - FOLGA_DIAS) {
      pontos += PESOS.antesDePerder;
      motivos.push('Encontrado antes da data em que foi perdido');
    } else {
      const diferenca = Math.abs(de - dp);
      if (diferenca <= 3) { pontos += PESOS.dias3; motivos.push('Datas próximas (até 3 dias)'); }
      else if (diferenca <= 14) { pontos += PESOS.dias14; motivos.push('Datas próximas (até 2 semanas)'); }
    }
  }

  // 7. Tamanho (só quando os dois o indicam)
  const ta = normalizarTamanho(a.tamanho), tb = normalizarTamanho(b.tamanho);
  if (ta && tb) {
    if (ta === tb) { pontos += PESOS.tamanhoIgual; motivos.push('Tamanho: ' + ta); }
    else { pontos += PESOS.tamanhoDiferente; motivos.push(`Tamanho diferente (${ta} / ${tb})`); }
  }

  const pontuacao = Math.max(0, Math.min(100, pontos));
  return { pontuacao, nivel: nivelDe(pontuacao), motivos };
}

function nivelDe(pontuacao) {
  if (pontuacao >= MINIMO_FORTE) return 'forte';
  if (pontuacao >= MINIMO_SUGESTAO) return 'possivel';
  return null;
}

// Devolve as melhores sugestões para "item" entre os candidatos (só do tipo oposto).
// Formato: [{ item: candidato, pontuacao, nivel, motivos }], da maior para a menor pontuação.
function sugerir(item, candidatos, { limite = 5, minimo = MINIMO_SUGESTAO } = {}) {
  return candidatos
    .filter(c => c.id !== item.id && c.tipo !== item.tipo)
    .map(c => ({ item: c, ...avaliar(item, c) }))
    .filter(s => s.pontuacao >= minimo)
    .sort((x, y) => y.pontuacao - x.pontuacao || (y.item.id || 0) - (x.item.id || 0))
    .slice(0, limite);
}

module.exports = { avaliar, sugerir, nivelDe, palavrasChave, normalizar, PESOS, MINIMO_SUGESTAO, MINIMO_FORTE };
