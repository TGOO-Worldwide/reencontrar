// src/routes/correspondencias.js — a secretaria liga um PERDIDO (do aluno) a um ENCONTRADO
//
// Fluxo: sugestões (match.js) -> a secretaria confirma -> o aluno recebe um código/QR em "Os meus pedidos"
//        -> na entrega, a secretaria lê o código (POST /api/reclamacoes/entregar).
// Tudo o que é desta área é só para a staff.
const express = require('express');
const { pool, ERRO_DUPLICADO } = require('../db');
const { autenticar, soStaff } = require('../middleware/auth');
const { avaliar } = require('../utils/match');
const { erroHttp, responderErro, ehId, emTransacao, SELECT_ITEM, itemPublico, carregarCandidatos, sugestoesPara } = require('./itens');
const { gerarCodigoUnico } = require('./reclamacoes');

const router = express.Router();
router.use(autenticar, soStaff); // todas as rotas deste ficheiro

// GET /api/correspondencias/sugestoes?item_id=12 — até 5 candidatos do tipo oposto, com pontuação ≥35
router.get('/sugestoes', async (req, res) => {
  try {
    const { item_id } = req.query;
    if (!ehId(item_id)) return res.status(400).json({ erro: 'Indica um item válido (item_id).' });
    const [[item]] = await pool.query(SELECT_ITEM + ' WHERE i.id = ?', [Number(item_id)]);
    if (!item) return res.status(404).json({ erro: 'Item não encontrado.' });
    // Só faz sentido sugerir para um perdido pendente ou um encontrado por levantar
    if (!((item.tipo === 'perdido' && item.estado === 'pendente') || (item.tipo === 'encontrado' && item.estado === 'por_levantar'))) {
      return res.json([]);
    }
    res.json(sugestoesPara(item, await carregarCandidatos()));
  } catch (erro) {
    responderErro(res, erro, 'Erro ao calcular as sugestões.');
  }
});

// GET /api/correspondencias?estado=confirmada — lista com os dois itens resumidos
router.get('/', async (req, res) => {
  try {
    const { estado } = req.query;
    if (estado && !['confirmada', 'entregue', 'anulada'].includes(estado)) return res.status(400).json({ erro: 'Estado inválido.' });
    const [corrs] = await pool.query(
      `SELECT co.id, co.estado, co.pontuacao, co.codigo_devolucao, co.perdido_id, co.encontrado_id,
              co.criado_em, co.entregue_em, uc.nome AS criado_por, ue.nome AS entregue_por
       FROM correspondencias co
       JOIN utilizadores uc ON uc.id = co.criado_por
       LEFT JOIN utilizadores ue ON ue.id = co.entregue_por
       ${estado ? 'WHERE co.estado = ?' : ''}
       ORDER BY array_position(ARRAY['confirmada','entregue','anulada']::text[], co.estado::text), co.criado_em DESC
       LIMIT 500`, estado ? [estado] : []);
    if (!corrs.length) return res.json([]);

    // Os itens dos dois lados, numa só consulta; o perdido leva o nome e a turma do aluno (só staff)
    const ids = [...new Set(corrs.flatMap(c => [c.perdido_id, c.encontrado_id]))];
    const [itens] = await pool.query(
      `SELECT x.*, u.nome AS autor, u.turma FROM (${SELECT_ITEM} WHERE i.id = ANY(?)) x
       JOIN utilizadores u ON u.id = x.utilizador_id`, [ids]);
    const porId = new Map(itens.map(i => [i.id, i]));
    const resumo = (id, comAluno) => {
      const l = porId.get(id);
      if (!l) return null;
      const item = itemPublico(l, { staff: true });
      if (comAluno) { item.autor = l.autor; item.turma = l.turma; }
      return item;
    };
    res.json(corrs.map(c => ({ ...c, perdido: resumo(c.perdido_id, true), encontrado: resumo(c.encontrado_id, false) })));
  } catch (erro) {
    responderErro(res, erro, 'Erro ao obter as correspondências.');
  }
});

// POST /api/correspondencias — confirmar { perdido_id, encontrado_id }
router.post('/', async (req, res) => {
  try {
    const { perdido_id, encontrado_id } = req.body || {};
    if (!ehId(perdido_id) || !ehId(encontrado_id)) return res.status(400).json({ erro: 'Indica o perdido e o encontrado.' });
    const pId = Number(perdido_id), eId = Number(encontrado_id);
    if (pId === eId) return res.status(400).json({ erro: 'O perdido e o encontrado têm de ser itens diferentes.' });

    const resultado = await emTransacao(async ligacao => {
      // Bloqueia os dois itens (sempre por ordem de id) até ao fim da transação
      const [bloqueados] = await ligacao.query(
        'SELECT id, tipo, estado FROM itens WHERE id IN (?, ?) ORDER BY id FOR UPDATE', [pId, eId]);
      const perdido = bloqueados.find(i => i.id === pId);
      const encontrado = bloqueados.find(i => i.id === eId);
      if (!perdido || !encontrado) throw erroHttp(404, 'Item não encontrado.');
      if (perdido.tipo !== 'perdido' || encontrado.tipo !== 'encontrado') {
        throw erroHttp(400, 'Liga um objeto perdido a um objeto encontrado.');
      }
      if (perdido.estado !== 'pendente') throw erroHttp(409, 'Este pedido já não está pendente.');
      if (encontrado.estado !== 'por_levantar') throw erroHttp(409, 'Este objeto já não está por levantar.');

      // Regra do "encontrado livre": sem correspondência ativa e sem reclamação aprovada
      const [[ocupado]] = await ligacao.query(
        `SELECT 1 AS x FROM correspondencias WHERE encontrado_id = ? AND estado = 'confirmada'
         UNION ALL SELECT 1 FROM reclamacoes WHERE item_id = ? AND estado = 'aprovada'
         UNION ALL SELECT 1 FROM correspondencias WHERE perdido_id = ? AND estado <> 'anulada' LIMIT 1`, [eId, eId, pId]);
      if (ocupado) throw erroHttp(409, 'Este objeto já está reservado para outra pessoa.');
      // Dados antigos: um perdido com um "Isto é meu!" aprovado já tem código de levantamento
      const [[jaAprovado]] = await ligacao.query(
        "SELECT 1 AS x FROM reclamacoes WHERE item_id = ? AND estado = 'aprovada' LIMIT 1", [pId]);
      if (jaAprovado) throw erroHttp(409, 'Este pedido já tem um código de levantamento aprovado.');

      // Pontuação no momento da confirmação (fica guardada para auditoria)
      const [completos] = await ligacao.query(SELECT_ITEM + ' WHERE i.id IN (?, ?)', [pId, eId]);
      const pc = completos.find(i => i.id === pId), ec = completos.find(i => i.id === eId);
      const { pontuacao } = avaliar(pc, ec);

      const codigo = await gerarCodigoUnico(ligacao);
      const [[nova]] = await ligacao.query(
        `INSERT INTO correspondencias (perdido_id, encontrado_id, estado, pontuacao, codigo_devolucao, criado_por)
         VALUES (?, ?, 'confirmada', ?, ?, ?) RETURNING id`, [pId, eId, pontuacao, codigo, req.utilizador.id]);
      await ligacao.query("UPDATE itens SET estado = 'encontrado' WHERE id = ?", [pId]);
      // Pedidos "Isto é meu!" pendentes sobre este objeto ficam por decidir; aprovar já não será possível
      return { id: nova.id, codigo_devolucao: codigo };
    });
    res.status(201).json(resultado);
  } catch (erro) {
    // Índice único parcial (uma só correspondência ativa por item): alguém confirmou ao mesmo tempo
    if (erro.code === ERRO_DUPLICADO) return res.status(409).json({ erro: 'Este objeto já está reservado para outra pessoa.' });
    responderErro(res, erro, 'Erro ao confirmar a correspondência.');
  }
});

// POST /api/correspondencias/:id/anular — desfaz uma correspondência confirmada (o perdido volta a pendente)
router.post('/:id/anular', async (req, res) => {
  try {
    if (!ehId(req.params.id)) return res.status(404).json({ erro: 'Correspondência não encontrada.' });
    const id = Number(req.params.id);
    await emTransacao(async ligacao => {
      const [[corr]] = await ligacao.query('SELECT id, perdido_id, encontrado_id, estado FROM correspondencias WHERE id = ?', [id]);
      if (!corr) throw erroHttp(404, 'Correspondência não encontrada.');
      await ligacao.query('SELECT id FROM itens WHERE id IN (?, ?) ORDER BY id FOR UPDATE', [corr.perdido_id, corr.encontrado_id]);
      const [, r] = await ligacao.query(
        "UPDATE correspondencias SET estado = 'anulada' WHERE id = ? AND estado = 'confirmada'", [id]);
      if (!r.affectedRows) throw erroHttp(409, 'Só se pode anular uma correspondência confirmada (ainda não entregue).');
      await ligacao.query("UPDATE itens SET estado = 'pendente' WHERE id = ? AND estado = 'encontrado'", [corr.perdido_id]);
    });
    res.json({ ok: true });
  } catch (erro) {
    responderErro(res, erro, 'Erro ao anular a correspondência.');
  }
});

module.exports = router;
