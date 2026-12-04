// src/routes/reclamacoes.js — "Isto é meu!" e entrega na secretaria (código / QR Code)
//
// "Isto é meu!" é o segundo caminho para recuperar um objeto (o primeiro é a secretaria
// ligar o perdido ao encontrado: correspondencias.js). Os dois caminhos respeitam a mesma regra:
// um encontrado só pode ser reservado se estiver LIVRE (contrato §1), verificado dentro da
// transação com SELECT ... FOR UPDATE — assim dois pedidos ao mesmo tempo não reservam o mesmo objeto.
const express = require('express');
const crypto = require('crypto');
const QRCode = require('qrcode');
const { pool, ERRO_DUPLICADO } = require('../db');
const { autenticar, soStaff, ehStaff } = require('../middleware/auth');
const { erroHttp, responderErro, ehId, emTransacao } = require('./itens');

const router = express.Router();

// Código de 6 caracteres sem letras confusas (sem O/0, I/1)
function gerarCodigo() {
  const letras = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from(crypto.randomBytes(6), b => letras[b % letras.length]).join('');
}

// Gera um código que ainda não existe nem em reclamações nem em correspondências
// (a secretaria lê o código sem saber de que tabela vem)
async function gerarCodigoUnico(ligacao) {
  for (let tentativa = 0; tentativa < 10; tentativa++) {
    const codigo = gerarCodigo();
    const [[existe]] = await ligacao.query(
      `SELECT 1 AS x FROM reclamacoes WHERE codigo_devolucao = ?
       UNION ALL SELECT 1 FROM correspondencias WHERE codigo_devolucao = ? LIMIT 1`, [codigo, codigo]);
    if (!existe) return codigo;
  }
  throw new Error('Não foi possível gerar um código único.');
}

// Bloqueia a linha do encontrado e diz se está livre (sem correspondência confirmada nem reclamação aprovada)
async function bloquearEncontrado(ligacao, itemId) {
  const [[item]] = await ligacao.query(
    'SELECT id, tipo, estado, utilizador_id FROM itens WHERE id = ? FOR UPDATE', [itemId]);
  // Um achado de aluno ainda por entregar na secretaria é privado: responde como se não existisse
  if (!item || item.estado === 'a_entregar') return { item: null, livre: false };
  if (item.tipo !== 'encontrado' || item.estado !== 'por_levantar') return { item, livre: false };
  const [[ocupado]] = await ligacao.query(
    `SELECT 1 AS x FROM correspondencias WHERE encontrado_id = ? AND estado = 'confirmada'
     UNION ALL SELECT 1 FROM reclamacoes WHERE item_id = ? AND estado = 'aprovada' LIMIT 1`, [itemId, itemId]);
  return { item, livre: !ocupado };
}

// POST /api/reclamacoes — o aluno diz que um objeto encontrado é seu
router.post('/', autenticar, async (req, res) => {
  try {
    const { item_id } = req.body || {};
    const mensagem = typeof (req.body || {}).mensagem === 'string' ? req.body.mensagem.trim() : '';
    if (!ehId(item_id)) return res.status(400).json({ erro: 'Objeto inválido.' });
    if (mensagem.length < 10) {
      return res.status(400).json({ erro: 'Descreve o objeto com pelo menos 10 caracteres para provar que é teu.' });
    }
    if (mensagem.length > 2000) return res.status(400).json({ erro: 'A mensagem é demasiado longa (máx. 2000 caracteres).' });

    await emTransacao(async ligacao => {
      const { item, livre } = await bloquearEncontrado(ligacao, Number(item_id));
      if (!item) throw erroHttp(404, 'Item não encontrado.');
      if (item.tipo !== 'encontrado') throw erroHttp(404, 'Item não encontrado.');
      if (item.utilizador_id === req.utilizador.id) throw erroHttp(409, 'Não podes pedir um objeto que tu próprio registaste.');
      if (!livre) throw erroHttp(409, 'Este objeto já não está disponível para pedidos.');
      await ligacao.query('INSERT INTO reclamacoes (item_id, utilizador_id, mensagem) VALUES (?, ?, ?)',
        [Number(item_id), req.utilizador.id, mensagem]);
    });
    res.status(201).json({ ok: true });
  } catch (erro) {
    if (erro.code === ERRO_DUPLICADO) return res.status(409).json({ erro: 'Já fizeste um pedido para este objeto.' });
    responderErro(res, erro, 'Erro ao enviar o pedido.');
  }
});

// GET /api/reclamacoes/minhas — pedidos do utilizador (com QR Code se aprovado)
router.get('/minhas', autenticar, async (req, res) => {
  try {
    const staff = ehStaff(req.utilizador);
    const [linhas] = await pool.query(
      `SELECT r.id, r.estado, r.codigo_devolucao, r.criado_em, i.titulo, i.id AS item_id, i.imagem_url,
              c.nome AS categoria, c.sensivel
       FROM reclamacoes r
       JOIN itens i ON i.id = r.item_id
       JOIN categorias c ON c.id = i.categoria_id
       WHERE r.utilizador_id = ? ORDER BY r.criado_em DESC`, [req.utilizador.id]);
    for (const r of linhas) {
      // Categorias sensíveis: sem foto nem título (o título pode ter o nome de outro aluno)
      if (r.sensivel && !staff) { r.imagem_url = null; r.titulo = r.categoria; }
      delete r.sensivel;
      if (r.estado === 'aprovada') r.qr = await QRCode.toDataURL(`VALDORIO-AP:${r.codigo_devolucao}`, { margin: 1, width: 220 });
    }
    res.json(linhas);
  } catch (erro) {
    responderErro(res, erro, 'Erro ao obter os pedidos.');
  }
});

// ----------------- Área da secretaria -----------------

// GET /api/reclamacoes — todos os pedidos (só staff), pendentes primeiro
router.get('/', autenticar, soStaff, async (req, res) => {
  try {
    const [linhas] = await pool.query(
      `SELECT r.id, r.mensagem, r.estado, r.codigo_devolucao, r.criado_em,
              i.id AS item_id, i.titulo, i.tipo, i.estado AS item_estado, i.imagem_url, i.data_ocorrencia, c.icone,
              u.nome AS aluno, u.turma
       FROM reclamacoes r
       JOIN itens i ON i.id = r.item_id
       JOIN categorias c ON c.id = i.categoria_id
       JOIN utilizadores u ON u.id = r.utilizador_id
       ORDER BY array_position(ARRAY['pendente','aprovada','entregue','rejeitada']::text[], r.estado::text),
                r.criado_em DESC`);
    res.json(linhas);
  } catch (erro) {
    responderErro(res, erro, 'Erro ao obter os pedidos.');
  }
});

// POST /api/reclamacoes/entregar — a secretaria lê o código/QR e confirma a entrega.
// O código pode ser de uma CORRESPONDÊNCIA (confirmada) ou de uma RECLAMAÇÃO (aprovada).
// (Fica antes de "/:id" por clareza; os métodos são diferentes, por isso não colidem.)
router.post('/entregar', autenticar, soStaff, async (req, res) => {
  try {
    const codigo = String((req.body || {}).codigo || '').trim().toUpperCase().replace(/^VALDORIO-AP:/, '').trim();
    const INVALIDO = 'Código inválido ou já utilizado.';
    if (!/^[A-Z0-9]{6}$/.test(codigo)) return res.status(404).json({ erro: INVALIDO });

    const resultado = await emTransacao(async ligacao => {
      // ---- 1.º caminho: correspondência confirmada ----
      const [[corr]] = await ligacao.query(
        "SELECT id, perdido_id, encontrado_id FROM correspondencias WHERE codigo_devolucao = ? AND estado = 'confirmada'", [codigo]);
      if (corr) {
        // Bloqueia os dois itens (sempre pela mesma ordem, para evitar bloqueios mútuos) e volta a confirmar
        await ligacao.query('SELECT id FROM itens WHERE id IN (?, ?) ORDER BY id FOR UPDATE', [corr.perdido_id, corr.encontrado_id]);
        const [, r] = await ligacao.query(
          `UPDATE correspondencias SET estado = 'entregue', entregue_por = ?, entregue_em = NOW()
           WHERE id = ? AND estado = 'confirmada'`, [req.utilizador.id, corr.id]);
        if (!r.affectedRows) throw erroHttp(404, INVALIDO); // outra pessoa entregou entretanto
        const [, e] = await ligacao.query(
          "UPDATE itens SET estado = 'entregue' WHERE id = ? AND tipo = 'encontrado' AND estado = 'por_levantar'", [corr.encontrado_id]);
        if (!e.affectedRows) throw erroHttp(409, 'Este objeto já não está por levantar.');
        await ligacao.query("UPDATE itens SET estado = 'devolvido' WHERE id = ?", [corr.perdido_id]);
        // Os pedidos "Isto é meu!" sobre este objeto deixam de valer
        await ligacao.query(
          `UPDATE reclamacoes SET estado = 'rejeitada', decidido_por = COALESCE(decidido_por, ?), decidido_em = NOW()
           WHERE item_id = ? AND estado IN ('pendente','aprovada')`, [req.utilizador.id, corr.encontrado_id]);
        return { tipo: 'correspondencia', id: corr.id, item_id: corr.encontrado_id, perdido_id: corr.perdido_id };
      }

      // ---- 2.º caminho: reclamação aprovada ----
      const [[recl]] = await ligacao.query(
        "SELECT id, item_id FROM reclamacoes WHERE codigo_devolucao = ? AND estado = 'aprovada'", [codigo]);
      if (!recl) throw erroHttp(404, INVALIDO);
      const [[item]] = await ligacao.query('SELECT id, tipo, estado FROM itens WHERE id = ? FOR UPDATE', [recl.item_id]);
      const [, r] = await ligacao.query(
        "UPDATE reclamacoes SET estado = 'entregue' WHERE id = ? AND estado = 'aprovada'", [recl.id]);
      if (!r.affectedRows) throw erroHttp(404, INVALIDO);

      if (item.tipo === 'perdido') {
        // Dados antigos: antes era possível "reclamar" um perdido. Fica devolvido.
        await ligacao.query("UPDATE itens SET estado = 'devolvido' WHERE id = ?", [item.id]);
      } else {
        if (item.estado !== 'por_levantar') throw erroHttp(409, 'Este objeto já não está por levantar.');
        await ligacao.query("UPDATE itens SET estado = 'entregue' WHERE id = ?", [item.id]);
        // Uma correspondência ativa sobre o mesmo objeto (não devia existir) é anulada e o perdido volta a pendente
        const [ativas] = await ligacao.query(
          "UPDATE correspondencias SET estado = 'anulada' WHERE encontrado_id = ? AND estado = 'confirmada' RETURNING perdido_id", [item.id]);
        for (const a of ativas) {
          await ligacao.query("UPDATE itens SET estado = 'pendente' WHERE id = ? AND estado = 'encontrado'", [a.perdido_id]);
        }
      }
      // Os outros pedidos sobre o mesmo item deixam de valer
      await ligacao.query(
        `UPDATE reclamacoes SET estado = 'rejeitada', decidido_por = COALESCE(decidido_por, ?), decidido_em = NOW()
         WHERE item_id = ? AND id <> ? AND estado IN ('pendente','aprovada')`, [req.utilizador.id, item.id, recl.id]);
      return { tipo: 'reclamacao', id: recl.id, item_id: item.id };
    });

    // Dados para o balcão confirmar a quem entrega (só a secretaria chega aqui)
    const [[info]] = resultado.tipo === 'correspondencia'
      ? await pool.query(
        `SELECT e.titulo, u.nome AS aluno, u.turma FROM itens e
         JOIN itens p ON p.id = ? JOIN utilizadores u ON u.id = p.utilizador_id
         WHERE e.id = ?`, [resultado.perdido_id, resultado.item_id])
      : await pool.query(
        `SELECT i.titulo, u.nome AS aluno, u.turma FROM reclamacoes r
         JOIN itens i ON i.id = r.item_id JOIN utilizadores u ON u.id = r.utilizador_id
         WHERE r.id = ?`, [resultado.id]);
    res.json({ ok: true, tipo: resultado.tipo, item_id: resultado.item_id,
      titulo: info ? info.titulo : null, aluno: info ? info.aluno : null, turma: info ? info.turma : null });
  } catch (erro) {
    responderErro(res, erro, 'Erro ao confirmar a entrega.');
  }
});

// PATCH /api/reclamacoes/:id — aprovar ou rejeitar ({ decisao: 'aprovada' | 'rejeitada' })
router.patch('/:id', autenticar, soStaff, async (req, res) => {
  try {
    if (!ehId(req.params.id)) return res.status(404).json({ erro: 'Pedido não encontrado.' });
    const decisao = (req.body || {}).decisao;
    if (!['aprovada', 'rejeitada'].includes(decisao)) return res.status(400).json({ erro: 'Decisão inválida.' });
    const id = Number(req.params.id);

    const codigo = await emTransacao(async ligacao => {
      const [[recl]] = await ligacao.query('SELECT id, item_id, estado FROM reclamacoes WHERE id = ?', [id]);
      if (!recl) throw erroHttp(404, 'Pedido não encontrado.');

      let codigo = null;
      if (decisao === 'aprovada') {
        // O objeto tem de estar livre (bloqueado até ao fim da transação)
        const { livre } = await bloquearEncontrado(ligacao, recl.item_id);
        if (recl.estado !== 'pendente') throw erroHttp(409, 'Este pedido já foi decidido.');
        if (!livre) throw erroHttp(409, 'Este objeto já está reservado ou já não está por levantar.');
        codigo = await gerarCodigoUnico(ligacao);
      }
      // "AND estado = 'pendente'" + affectedRows: se outra pessoa decidiu entretanto, não decidimos duas vezes
      const [, r] = await ligacao.query(
        `UPDATE reclamacoes SET estado = ?, codigo_devolucao = ?, decidido_por = ?, decidido_em = NOW()
         WHERE id = ? AND estado = 'pendente'`, [decisao, codigo, req.utilizador.id, id]);
      if (!r.affectedRows) throw erroHttp(409, 'Este pedido já foi decidido.');

      if (decisao === 'aprovada') {
        // Só um aluno pode levantar o objeto: os outros pedidos pendentes são rejeitados
        await ligacao.query(
          `UPDATE reclamacoes SET estado = 'rejeitada', decidido_por = ?, decidido_em = NOW()
           WHERE item_id = ? AND id <> ? AND estado = 'pendente'`, [req.utilizador.id, recl.item_id, id]);
      }
      return codigo;
    });
    res.json({ ok: true, codigo });
  } catch (erro) {
    if (erro.code === ERRO_DUPLICADO) return res.status(409).json({ erro: 'Tenta outra vez.' });
    responderErro(res, erro, 'Erro ao decidir o pedido.');
  }
});

module.exports = router;
module.exports.gerarCodigoUnico = gerarCodigoUnico;
