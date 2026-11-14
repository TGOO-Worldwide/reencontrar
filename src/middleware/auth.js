// src/middleware/auth.js — proteção das rotas
// O utilizador recebe um "token" (JWT) quando faz login. Em cada pedido envia-o no cabeçalho
// Authorization: Bearer <token>. Aqui verificamos se o token é válido e quem é o utilizador.
const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('../config');

function autenticar(req, res, next) {
  const cabecalho = req.headers.authorization || '';
  const token = cabecalho.startsWith('Bearer ') ? cabecalho.slice(7) : null;
  if (!token) return res.status(401).json({ erro: 'Tens de iniciar sessão.' });

  try {
    req.utilizador = jwt.verify(token, JWT_SECRET); // { id, nome, tipo }
    next();
  } catch {
    res.status(401).json({ erro: 'Sessão inválida ou expirada. Inicia sessão outra vez.' });
  }
}

// Sessão opcional: em rotas públicas, se vier um token válido ficamos a saber quem é
// (ex.: o dono de um perdido pode vê-lo); se não vier, ou for inválido, segue como visitante.
function sessaoOpcional(req, res, next) {
  const cabecalho = req.headers.authorization || '';
  const token = cabecalho.startsWith('Bearer ') ? cabecalho.slice(7) : null;
  req.utilizador = null;
  if (token) {
    try { req.utilizador = jwt.verify(token, JWT_SECRET); } catch { req.utilizador = null; }
  }
  next();
}

// Funcionários e administradores = "staff" (a secretaria)
function ehStaff(utilizador) {
  return Boolean(utilizador) && ['admin', 'funcionario'].includes(utilizador.tipo);
}

// Só deixa passar funcionários e administradores (ex.: secretaria)
function soStaff(req, res, next) {
  if (ehStaff(req.utilizador)) return next();
  res.status(403).json({ erro: 'Sem permissão para esta ação.' });
}

module.exports = { autenticar, soStaff, sessaoOpcional, ehStaff };
