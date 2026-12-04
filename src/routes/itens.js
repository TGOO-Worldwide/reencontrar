// src/routes/itens.js — objetos PERDIDOS (reportados pelos alunos) e ENCONTRADOS (registados pela
// secretaria, ou por um aluno em «Achei uma coisa» — esses ficam "a_entregar" até a secretaria os receber)
//
// Regras principais (docs/contrato.md §0–§3):
//  * o público só vê ENCONTRADOS "por levantar", sem nomes de pessoas;
//  * os PERDIDOS são privados: só o próprio aluno e a secretaria os veem;
//  * categorias sensíveis (cartão de aluno, documentos) não mostram foto nem descrição ao público.
const express = require('express');
const QRCode = require('qrcode');
const { pool } = require('../db');
const { autenticar, soStaff, sessaoOpcional, ehStaff } = require('../middleware/auth');
const { uploadFoto, verificarFoto, apagarFoto, tratarErroUpload } = require('../utils/upload');
const { sugerir } = require('../utils/match');

const router = express.Router();

// ======================================================================
// Ajudantes partilhados (também usados por reclamacoes.js e correspondencias.js)
// ======================================================================

// Erro com código HTTP e mensagem que pode ser mostrada ao utilizador
function erroHttp(status, mensagem) {
  const erro = new Error(mensagem);
  erro.status = status;
  erro.expor = true;
  return erro;
}

// Responde a um erro: os "nossos" (erroHttp) vão tal e qual; os outros dão 500 genérico
function responderErro(res, erro, mensagem500) {
  if (erro && erro.expor) return res.status(erro.status).json({ erro: erro.message });
  console.error(erro);
  res.status(500).json({ erro: mensagem500 });
}

// Ids das rotas e do corpo: só dígitos e dentro do limite de um INTEGER do Postgres.
// (Antes, "/api/itens/abc" chegava ao Postgres e dava erro 500.)
function ehId(valor) {
  if (typeof valor === 'number') return Number.isInteger(valor) && valor > 0 && valor <= 2147483647;
  return typeof valor === 'string' && /^\d{1,10}$/.test(valor) && Number(valor) > 0 && Number(valor) <= 2147483647;
}

// Corre "fn" numa transação: BEGIN ... COMMIT, ou ROLLBACK se algo lançar um erro
async function emTransacao(fn) {
  const ligacao = await pool.getConnection();
  try {
    await ligacao.beginTransaction();
    const resultado = await fn(ligacao);
    await ligacao.commit();
    return resultado;
  } catch (erro) {
    await ligacao.rollback().catch(() => {});
    throw erro;
  } finally {
    ligacao.release();
  }
}

// Condição SQL do "encontrado livre" (regra única do contrato §1):
// por levantar, sem correspondência confirmada e sem reclamação aprovada.
const COND_LIVRE = `(i.tipo = 'encontrado' AND i.estado = 'por_levantar'
  AND NOT EXISTS (SELECT 1 FROM correspondencias co WHERE co.encontrado_id = i.id AND co.estado = 'confirmada')
  AND NOT EXISTS (SELECT 1 FROM reclamacoes rl WHERE rl.item_id = i.id AND rl.estado = 'aprovada'))`;

// Colunas de um item + categoria + local. "utilizador_id" serve só para verificar o dono:
// é retirado por itemPublico() antes de responder.
const SELECT_ITEM = `
  SELECT i.id, i.titulo, i.descricao, i.cor, i.tamanho, i.tipo, i.estado, i.data_ocorrencia,
         i.imagem_url, i.categoria_id, c.nome AS categoria, c.icone, c.sensivel,
         i.local_id, l.nome AS local, i.criado_em, i.utilizador_id, ${COND_LIVRE} AS livre
  FROM itens i
  JOIN categorias c ON c.id = i.categoria_id
  LEFT JOIN locais l ON l.id = i.local_id`;

// Converte uma linha da base de dados no formato público (ItemPublico do contrato).
// Nunca inclui quem publicou. Categoria sensível e pedido sem permissão -> esconde foto e descrição.
function itemPublico(l, { staff = false, dono = false } = {}) {
  const esconder = Boolean(l.sensivel) && !staff && !dono;
  const item = {
    id: l.id,
    titulo: esconder ? l.categoria : l.titulo,
    descricao: esconder ? null : l.descricao,
    cor: l.cor,
    tamanho: l.tamanho,
    tipo: l.tipo,
    estado: l.estado,
    data_ocorrencia: l.data_ocorrencia,
    imagem_url: esconder ? null : l.imagem_url,
    categoria_id: l.categoria_id,
    categoria: l.categoria,
    icone: l.icone,
    local_id: l.local_id,
    local: l.local,
    criado_em: l.criado_em,
    sensivel: Boolean(l.sensivel)
  };
  // "livre" diz ao frontend se ainda se pode carregar em "Isto é meu!" (só faz sentido nos encontrados)
  if (l.tipo === 'encontrado') item.livre = Boolean(l.livre);
  return item;
}

// Candidatos para as sugestões: perdidos pendentes (sem correspondência ativa) e encontrados livres
async function carregarCandidatos(executor = pool) {
  const [linhas] = await executor.query(SELECT_ITEM + `
    WHERE (i.tipo = 'perdido' AND i.estado = 'pendente'
           AND NOT EXISTS (SELECT 1 FROM correspondencias co WHERE co.perdido_id = i.id AND co.estado <> 'anulada'))
       OR ${COND_LIVRE}`);
  return linhas;
}

// Sugestões (até 5) para um item, no formato Sugestao do contrato. Só para a staff: imagem incluída.
function sugestoesPara(item, candidatos, limite = 5) {
  return sugerir(item, candidatos, { limite }).map(s => ({
    item: itemPublico(s.item, { staff: true }),
    pontuacao: s.pontuacao,
    nivel: s.nivel,
    motivos: s.motivos
  }));
}

// Data de hoje em Portugal, "AAAA-MM-DD". O contentor corre em UTC: sem o fuso,
// entre as 00:00 e a 01:00 (hora de verão) a data de hoje do aluno seria "no futuro".
function hoje() {
  return new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Lisbon' });
}

// "AAAA-MM-DD" válida (e não no futuro)?
function validarData(texto) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) return 'Data inválida.';
  const d = new Date(texto + 'T00:00:00Z');
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== texto) return 'Data inválida.';
  if (texto > hoje()) return 'A data não pode ser no futuro.';
  return null;
}

// Lê e valida os campos de um item vindos de um formulário (multipart -> tudo texto).
// Devolve { erro } ou { dados }.
async function lerCamposItem(corpo, { encontrado }) {
  const texto = v => (typeof v === 'string' ? v.trim() : '');
  const descricao = texto(corpo.descricao);
  const titulo = texto(corpo.titulo);
  const cor = texto(corpo.cor);
  const tamanho = texto(corpo.tamanho);
  const categoria_id = texto(corpo.categoria_id);
  const local_id = texto(corpo.local_id);
  const data = texto(corpo.data_ocorrencia);

  if (!ehId(categoria_id)) return { erro: 'Escolhe uma categoria.' };
  if (encontrado) {
    if (!descricao) return { erro: 'Escreve uma descrição do objeto.' };
    if (!data) return { erro: 'Indica a data em que o objeto foi encontrado.' };
    if (!ehId(local_id)) return { erro: 'Indica o local onde o objeto foi encontrado.' };
  } else if (descricao.length < 10) {
    return { erro: 'Descreve o objeto com pelo menos 10 caracteres.' };
  }
  if (local_id && !ehId(local_id)) return { erro: 'Local inválido.' };
  if (descricao.length > 2000) return { erro: 'A descrição é demasiado longa (máx. 2000 caracteres).' };
  if (titulo.length > 120) return { erro: 'O título é demasiado longo (máx. 120 caracteres).' };
  if (cor.length > 30) return { erro: 'A cor é demasiado longa (máx. 30 caracteres).' };
  if (tamanho.length > 10) return { erro: 'Tamanho inválido.' };
  if (data) { const e = validarData(data); if (e) return { erro: e }; }

  // A categoria e o local têm de existir (melhor um 400 claro do que um erro da chave estrangeira)
  const [[categoria]] = await pool.query('SELECT id, nome FROM categorias WHERE id = ?', [Number(categoria_id)]);
  if (!categoria) return { erro: 'Categoria inválida.' };
  if (local_id) {
    const [[local]] = await pool.query('SELECT id FROM locais WHERE id = ?', [Number(local_id)]);
    if (!local) return { erro: 'Local inválido.' };
  }

  // Título opcional: se vier vazio, "Categoria cor" ou as primeiras 6 palavras da descrição
  let tituloFinal = titulo;
  if (!tituloFinal) {
    tituloFinal = cor ? `${categoria.nome} ${cor}` : descricao.split(/\s+/).slice(0, 6).join(' ');
  }
  return {
    dados: {
      titulo: tituloFinal.slice(0, 120), descricao: descricao || null, cor: cor || null, tamanho: tamanho || null,
      categoria_id: Number(categoria_id), local_id: local_id ? Number(local_id) : null, data_ocorrencia: data || hoje()
    }
  };
}

// Texto do estado mostrado ao aluno (contrato §1)
const ESTADO_PUBLICO = {
  pendente: 'Pendente',
  encontrado: 'Encontrado · pronto a levantar',
  devolvido: 'Encontrado · entregue',
  nao_encontrado: 'Não encontrado',
  arquivado: 'Arquivado'
};

// Escapa % e _ para o ILIKE tratar o texto pesquisado como texto simples
function padraoPesquisa(q) {
  return '%' + q.replace(/[\\%_]/g, '\\$&') + '%';
}

// ======================================================================
// Rotas — as literais (/meus, /admin, /perdidos, /encontrados) vêm ANTES de /:id
// ======================================================================

// GET /api/itens?q=casaco&categoria=2&local=3 — galeria pública: encontrados por levantar
router.get('/', sessaoOpcional, async (req, res) => {
  try {
    const { categoria, local } = req.query;
    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : '';
    if (categoria && !ehId(categoria)) return res.status(400).json({ erro: 'Categoria inválida.' });
    if (local && !ehId(local)) return res.status(400).json({ erro: 'Local inválido.' });
    const staff = ehStaff(req.utilizador);

    let sql = SELECT_ITEM + " WHERE i.tipo = 'encontrado' AND i.estado = 'por_levantar'";
    const params = [];
    if (q) {
      // Nas categorias sensíveis o público só pesquisa pelo nome da categoria
      // (senão, procurar um nome revelaria que existe um cartão com esse nome)
      const p = padraoPesquisa(q);
      if (staff) { sql += ' AND (i.titulo ILIKE ? OR i.descricao ILIKE ?)'; params.push(p, p); }
      else { sql += ' AND ((NOT c.sensivel AND (i.titulo ILIKE ? OR i.descricao ILIKE ?)) OR c.nome ILIKE ?)'; params.push(p, p, p); }
    }
    if (categoria) { sql += ' AND i.categoria_id = ?'; params.push(Number(categoria)); }
    if (local) { sql += ' AND i.local_id = ?'; params.push(Number(local)); }
    sql += ' ORDER BY i.data_ocorrencia DESC, i.id DESC';

    // Os "?" são enviados à parte e preenchidos pelo Postgres de forma segura -> protege contra SQL Injection
    const [linhas] = await pool.query(sql, params);
    res.json(linhas.map(l => itemPublico(l, { staff })));
  } catch (erro) {
    responderErro(res, erro, 'Erro ao obter os itens.');
  }
});

// GET /api/itens/meus — os perdidos que o próprio aluno reportou, com o estado e o código/QR
router.get('/meus', autenticar, async (req, res) => {
  try {
    const staff = ehStaff(req.utilizador);
    const [perdidos] = await pool.query(SELECT_ITEM +
      " WHERE i.tipo = 'perdido' AND i.utilizador_id = ? ORDER BY i.criado_em DESC, i.id DESC", [req.utilizador.id]);
    if (!perdidos.length) return res.json([]);

    // Correspondências (não anuladas) desses perdidos e os respetivos encontrados
    const ids = perdidos.map(p => p.id);
    const [corrs] = await pool.query(
      `SELECT id, perdido_id, encontrado_id, estado, codigo_devolucao, criado_em, entregue_em
       FROM correspondencias WHERE perdido_id = ANY(?) AND estado <> 'anulada'`, [ids]);
    const encontradosIds = corrs.map(c => c.encontrado_id);
    const [encontrados] = encontradosIds.length
      ? await pool.query(SELECT_ITEM + ' WHERE i.id = ANY(?)', [encontradosIds]) : [[]];
    const encontradoPorId = new Map(encontrados.map(e => [e.id, e]));
    const corrPorPerdido = new Map(corrs.map(c => [c.perdido_id, c]));

    const resposta = [];
    for (const p of perdidos) {
      const c = corrPorPerdido.get(p.id);
      let correspondencia = null;
      if (c) {
        const e = encontradoPorId.get(c.encontrado_id);
        correspondencia = {
          id: c.id,
          estado: c.estado,
          codigo_devolucao: c.codigo_devolucao,
          // O QR só faz falta enquanto o objeto está por levantar
          qr: c.estado === 'confirmada'
            ? await QRCode.toDataURL(`VALDORIO-AP:${c.codigo_devolucao}`, { margin: 1, width: 220 }) : null,
          criado_em: c.criado_em,
          entregue_em: c.entregue_em,
          encontrado: e ? itemPublico(e, { staff }) : null
        };
      }
      resposta.push({ ...itemPublico(p, { staff, dono: true }), estado_publico: ESTADO_PUBLICO[p.estado] || p.estado, correspondencia });
    }
    res.json(resposta);
  } catch (erro) {
    responderErro(res, erro, 'Erro ao obter os teus pedidos.');
  }
});

// GET /api/itens/admin?tipo=perdido&estado=pendente&q=... — lista completa para a secretaria
const ESTADOS_VALIDOS = ['pendente', 'encontrado', 'devolvido', 'nao_encontrado', 'arquivado', 'a_entregar', 'por_levantar', 'entregue'];
router.get('/admin', autenticar, soStaff, async (req, res) => {
  try {
    const { tipo, estado } = req.query;
    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : '';
    if (tipo && !['perdido', 'encontrado'].includes(tipo)) return res.status(400).json({ erro: 'Tipo inválido.' });
    if (estado && !ESTADOS_VALIDOS.includes(estado)) return res.status(400).json({ erro: 'Estado inválido.' });

    let sql = `
      SELECT i.id, i.titulo, i.descricao, i.cor, i.tamanho, i.tipo, i.estado, i.data_ocorrencia, i.imagem_url,
             i.categoria_id, c.nome AS categoria, c.icone, c.sensivel, i.local_id, l.nome AS local,
             i.utilizador_id, u.nome AS autor, u.turma, i.criado_em, i.atualizado_em, ${COND_LIVRE} AS livre,
             (SELECT json_build_object('id', co.id,
                       'outro_id', CASE WHEN co.perdido_id = i.id THEN co.encontrado_id ELSE co.perdido_id END)
              FROM correspondencias co
              WHERE (co.perdido_id = i.id OR co.encontrado_id = i.id) AND co.estado = 'confirmada'
              LIMIT 1) AS correspondencia_ativa
      FROM itens i
      JOIN categorias c ON c.id = i.categoria_id
      LEFT JOIN locais l ON l.id = i.local_id
      JOIN utilizadores u ON u.id = i.utilizador_id
      WHERE TRUE`;
    const params = [];
    if (tipo) { sql += ' AND i.tipo = ?'; params.push(tipo); }
    if (estado) { sql += ' AND i.estado = ?'; params.push(estado); }
    if (q) {
      const p = padraoPesquisa(q);
      sql += ' AND (i.titulo ILIKE ? OR i.descricao ILIKE ? OR u.nome ILIKE ?)';
      params.push(p, p, p);
    }
    sql += ' ORDER BY i.data_ocorrencia DESC, i.id DESC LIMIT 500';
    const [linhas] = await pool.query(sql, params);

    // N.º de sugestões (≥35) de cada perdido pendente / encontrado livre
    const candidatos = await carregarCandidatos();
    for (const l of linhas) {
      const elegivel = (l.tipo === 'perdido' && l.estado === 'pendente' && !l.correspondencia_ativa) || l.livre;
      l.n_sugestoes = elegivel ? sugerir(l, candidatos, { limite: Infinity }).length : 0;
      l.sensivel = Boolean(l.sensivel);
    }
    res.json(linhas);
  } catch (erro) {
    responderErro(res, erro, 'Erro ao obter os itens.');
  }
});

// POST /api/itens — rota antiga (perdido e encontrado misturados): deixou de existir
router.post('/', (req, res) => {
  res.status(410).json({ erro: 'Usa /api/itens/perdidos ou /api/itens/encontrados.' });
});

// POST /api/itens/perdidos — o aluno reporta um objeto que perdeu (foto opcional)
// A autenticação vem ANTES do upload: um visitante nem chega a gravar ficheiros.
router.post('/perdidos', autenticar, uploadFoto, async (req, res) => {
  let imagem_url = null;
  try {
    imagem_url = await verificarFoto(req);
    const { erro, dados } = await lerCamposItem(req.body || {}, { encontrado: false });
    if (erro) { await apagarFoto(imagem_url); return res.status(400).json({ erro }); }

    const [[novo]] = await pool.query(
      `INSERT INTO itens (titulo, descricao, tamanho, cor, tipo, estado, data_ocorrencia, imagem_url, categoria_id, local_id, utilizador_id)
       VALUES (?, ?, ?, ?, 'perdido', 'pendente', ?, ?, ?, ?, ?) RETURNING id`,
      [dados.titulo, dados.descricao, dados.tamanho, dados.cor, dados.data_ocorrencia, imagem_url,
       dados.categoria_id, dados.local_id, req.utilizador.id]);
    res.status(201).json({ id: novo.id });
  } catch (erro) {
    await apagarFoto(imagem_url); // não deixar a foto órfã se o INSERT falhar
    responderErro(res, erro, 'Erro ao registar o pedido.');
  }
});

// POST /api/itens/encontrados — a secretaria regista um objeto encontrado (foto obrigatória)
// Responde já com as sugestões de perdidos parecidos.
router.post('/encontrados', autenticar, soStaff, uploadFoto, async (req, res) => {
  let imagem_url = null;
  try {
    imagem_url = await verificarFoto(req);
    if (!imagem_url) return res.status(400).json({ erro: 'A foto é obrigatória.' });
    const { erro, dados } = await lerCamposItem(req.body || {}, { encontrado: true });
    if (erro) { await apagarFoto(imagem_url); return res.status(400).json({ erro }); }

    const [[novo]] = await pool.query(
      `INSERT INTO itens (titulo, descricao, tamanho, cor, tipo, estado, data_ocorrencia, imagem_url, categoria_id, local_id, utilizador_id)
       VALUES (?, ?, ?, ?, 'encontrado', 'por_levantar', ?, ?, ?, ?, ?) RETURNING id`,
      [dados.titulo, dados.descricao, dados.tamanho, dados.cor, dados.data_ocorrencia, imagem_url,
       dados.categoria_id, dados.local_id, req.utilizador.id]);
    imagem_url = null; // já está na base de dados: a partir daqui não se apaga

    const [[item]] = await pool.query(SELECT_ITEM + ' WHERE i.id = ?', [novo.id]);
    const sugestoes = sugestoesPara(item, await carregarCandidatos());
    res.status(201).json({ id: novo.id, sugestoes });
  } catch (erro) {
    await apagarFoto(imagem_url);
    responderErro(res, erro, 'Erro ao registar o objeto.');
  }
});

// POST /api/itens/achados — "Achei uma coisa": um aluno regista um objeto que encontrou.
// O objeto ainda está com ele: fica "a_entregar" (privado) até a secretaria confirmar que o recebeu.
// Foto obrigatória, exceto em categorias sensíveis (cartões, documentos: não se fotografam dados pessoais).
router.post('/achados', autenticar, uploadFoto, async (req, res) => {
  let imagem_url = null;
  try {
    imagem_url = await verificarFoto(req);
    const { erro, dados } = await lerCamposItem(req.body || {}, { encontrado: true });
    if (erro) { await apagarFoto(imagem_url); return res.status(400).json({ erro }); }
    const [[cat]] = await pool.query('SELECT sensivel FROM categorias WHERE id = ?', [dados.categoria_id]);
    if (cat.sensivel && imagem_url) { await apagarFoto(imagem_url); imagem_url = null; } // nunca guardar foto de um cartão/documento
    if (!cat.sensivel && !imagem_url) return res.status(400).json({ erro: 'A foto é obrigatória: ajuda o dono a reconhecer o objeto.' });

    const [[novo]] = await pool.query(
      `INSERT INTO itens (titulo, descricao, tamanho, cor, tipo, estado, data_ocorrencia, imagem_url, categoria_id, local_id, utilizador_id)
       VALUES (?, ?, ?, ?, 'encontrado', 'a_entregar', ?, ?, ?, ?, ?) RETURNING id`,
      [dados.titulo, dados.descricao, dados.tamanho, dados.cor, dados.data_ocorrencia, imagem_url,
       dados.categoria_id, dados.local_id, req.utilizador.id]);
    res.status(201).json({ id: novo.id });
  } catch (erro) {
    await apagarFoto(imagem_url);
    responderErro(res, erro, 'Erro ao registar o objeto.');
  }
});

// GET /api/itens/meus-achados — os objetos que o próprio aluno encontrou e registou
const ESTADO_ACHADO = {
  a_entregar: 'Por entregar na secretaria',
  por_levantar: 'Na secretaria · à espera do dono',
  entregue: 'Devolvido ao dono',
  arquivado: 'Arquivado'
};
router.get('/meus-achados', autenticar, async (req, res) => {
  try {
    const [linhas] = await pool.query(SELECT_ITEM +
      " WHERE i.tipo = 'encontrado' AND i.utilizador_id = ? ORDER BY i.criado_em DESC, i.id DESC", [req.utilizador.id]);
    res.json(linhas.map(l => ({ ...itemPublico(l, { dono: true }), estado_publico: ESTADO_ACHADO[l.estado] || l.estado })));
  } catch (erro) {
    responderErro(res, erro, 'Erro ao obter os objetos que encontraste.');
  }
});

// POST /api/itens/:id/receber — a secretaria confirma que recebeu um achado de aluno.
// Passa a "por_levantar": entra na galeria e nas sugestões. Responde com as sugestões de perdidos.
router.post('/:id/receber', autenticar, soStaff, async (req, res) => {
  try {
    if (!ehId(req.params.id)) return res.status(404).json({ erro: 'Item não encontrado.' });
    const id = Number(req.params.id);
    await emTransacao(async ligacao => {
      const [[item]] = await ligacao.query('SELECT tipo, estado FROM itens WHERE id = ? FOR UPDATE', [id]);
      if (!item) throw erroHttp(404, 'Item não encontrado.');
      if (item.tipo !== 'encontrado' || item.estado !== 'a_entregar') throw erroHttp(409, 'Este objeto já não está à espera de entrega.');
      await ligacao.query("UPDATE itens SET estado = 'por_levantar' WHERE id = ?", [id]);
    });
    const [[item]] = await pool.query(SELECT_ITEM + ' WHERE i.id = ?', [id]);
    res.json({ ok: true, sugestoes: sugestoesPara(item, await carregarCandidatos()) });
  } catch (erro) {
    responderErro(res, erro, 'Erro ao confirmar a receção.');
  }
});

// GET /api/itens/:id — detalhe. Encontrados: público (exceto "a_entregar"). Perdidos e "a_entregar": só o dono ou a secretaria.
router.get('/:id', sessaoOpcional, async (req, res) => {
  try {
    if (!ehId(req.params.id)) return res.status(404).json({ erro: 'Item não encontrado.' });
    const [[l]] = await pool.query(SELECT_ITEM + ' WHERE i.id = ?', [Number(req.params.id)]);
    const staff = ehStaff(req.utilizador);
    const dono = Boolean(l && req.utilizador && l.utilizador_id === req.utilizador.id);
    // Um perdido de outra pessoa responde como se não existisse (não revela que existe).
    // O mesmo para um achado de aluno que ainda não chegou à secretaria ("a_entregar").
    const privado = l && (l.tipo === 'perdido' || l.estado === 'a_entregar');
    if (!l || (privado && !staff && !dono)) return res.status(404).json({ erro: 'Item não encontrado.' });
    const item = itemPublico(l, { staff, dono });
    if (dono) item.meu = true;
    res.json(item);
  } catch (erro) {
    responderErro(res, erro, 'Erro ao obter o item.');
  }
});

// Mudança de estado com as regras do contrato §1. Corre dentro de uma transação, com a linha bloqueada.
// "quem" = 'staff' ou 'dono'.
async function mudarEstado(ligacao, id, novo, quem, utilizadorId) {
  const [[item]] = await ligacao.query('SELECT id, tipo, estado, utilizador_id FROM itens WHERE id = ? FOR UPDATE', [id]);
  if (!item) throw erroHttp(404, 'Item não encontrado.');

  if (quem === 'dono') {
    // O aluno só mexe nos seus perdidos (os de outros "não existem" para ele)
    if (item.tipo !== 'perdido' || item.utilizador_id !== utilizadorId) {
      throw item.tipo === 'perdido' ? erroHttp(404, 'Item não encontrado.') : erroHttp(403, 'Não podes remover este item.');
    }
  }

  // Correspondência ativa -> não se mexe no estado sem a anular primeiro
  const [[ativa]] = await ligacao.query(
    `SELECT id FROM correspondencias WHERE (perdido_id = ? OR encontrado_id = ?) AND estado = 'confirmada' LIMIT 1`, [id, id]);

  if (item.tipo === 'perdido') {
    const permitidas = {
      pendente: ['nao_encontrado', 'arquivado'],
      nao_encontrado: ['pendente', 'arquivado']
    };
    if (quem === 'dono' && novo !== 'arquivado') throw erroHttp(403, 'Sem permissão para esta ação.');
    if (ativa || item.estado === 'encontrado') {
      throw erroHttp(409, 'Este pedido já tem um objeto encontrado. Fala com a secretaria.');
    }
    if (!(permitidas[item.estado] || []).includes(novo)) {
      throw erroHttp(409, 'Não é possível mudar este pedido para esse estado.');
    }
  } else if (item.estado === 'a_entregar') {
    // Achado de aluno que nunca chegou à secretaria: só a secretaria o arquiva
    if (quem !== 'staff' || novo !== 'arquivado') throw erroHttp(409, 'Não é possível mudar este objeto para esse estado.');
  } else {
    // Encontrado: a secretaria só o pode arquivar (doado/descartado) e só se estiver livre
    if (novo !== 'arquivado' || item.estado !== 'por_levantar') {
      throw erroHttp(409, 'Não é possível mudar este objeto para esse estado.');
    }
    const [[aprovada]] = await ligacao.query(
      "SELECT id FROM reclamacoes WHERE item_id = ? AND estado = 'aprovada' LIMIT 1", [id]);
    if (ativa || aprovada) throw erroHttp(409, 'Este objeto está reservado para levantamento. Anula primeiro a correspondência ou o pedido.');
    // Pedidos "Isto é meu!" ainda por decidir deixam de fazer sentido
    await ligacao.query(
      `UPDATE reclamacoes SET estado = 'rejeitada', decidido_por = ?, decidido_em = NOW()
       WHERE item_id = ? AND estado = 'pendente'`, [utilizadorId, id]);
  }
  await ligacao.query('UPDATE itens SET estado = ? WHERE id = ?', [novo, id]);
}

// PATCH /api/itens/:id/estado — a secretaria muda o estado ({ estado })
router.patch('/:id/estado', autenticar, soStaff, async (req, res) => {
  try {
    if (!ehId(req.params.id)) return res.status(404).json({ erro: 'Item não encontrado.' });
    const novo = req.body && req.body.estado;
    if (!['pendente', 'nao_encontrado', 'arquivado'].includes(novo)) return res.status(400).json({ erro: 'Estado inválido.' });
    await emTransacao(l => mudarEstado(l, Number(req.params.id), novo, 'staff', req.utilizador.id));
    res.json({ ok: true });
  } catch (erro) {
    responderErro(res, erro, 'Erro ao mudar o estado.');
  }
});

// DELETE /api/itens/:id — arquiva. O aluno: só um perdido seu, pendente ou não encontrado. A secretaria: regras do §1.
router.delete('/:id', autenticar, async (req, res) => {
  try {
    if (!ehId(req.params.id)) return res.status(404).json({ erro: 'Item não encontrado.' });
    const quem = ehStaff(req.utilizador) ? 'staff' : 'dono';
    await emTransacao(l => mudarEstado(l, Number(req.params.id), 'arquivado', quem, req.utilizador.id));
    res.json({ ok: true });
  } catch (erro) {
    responderErro(res, erro, 'Erro ao remover o item.');
  }
});

// Erros do upload (foto grande, formato errado) -> JSON em português
router.use(tratarErroUpload);

module.exports = router;
// Ajudantes para as outras rotas (não são rotas)
Object.assign(module.exports, {
  erroHttp, responderErro, ehId, emTransacao, SELECT_ITEM, COND_LIVRE, itemPublico, carregarCandidatos, sugestoesPara
});
