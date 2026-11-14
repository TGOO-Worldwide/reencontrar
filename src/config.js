// src/config.js — pastas e segredos da aplicação
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// Pasta persistente: sobrevive a deploys e reinícios do servidor.
// Em produção fica no disco de dados do servidor (STORAGE_DIR=/app/storage);
// localmente é ./storage (fora do Git). As fotos enviadas ficam em <STORAGE_DIR>/uploads.
const STORAGE_DIR = path.resolve(process.env.STORAGE_DIR || path.join(__dirname, '..', 'storage'));
const UPLOADS_DIR = path.join(STORAGE_DIR, 'uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

// Segredo para assinar os tokens de sessão (JWT).
// Se não vier no .env, é gerado uma vez e guardado na pasta persistente,
// para as sessões continuarem válidas depois de cada deploy.
function obterSegredoJWT() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  const ficheiro = path.join(STORAGE_DIR, '.jwt-secret');
  if (fs.existsSync(ficheiro)) return fs.readFileSync(ficheiro, 'utf8').trim();
  const segredo = crypto.randomBytes(48).toString('hex');
  fs.writeFileSync(ficheiro, segredo, { mode: 0o600 });
  return segredo;
}

module.exports = { STORAGE_DIR, UPLOADS_DIR, JWT_SECRET: obterSegredoJWT() };
