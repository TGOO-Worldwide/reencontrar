// scripts/seed.js — carrega os dados de teste (contas, itens, pedidos) na base LOCAL
// Uso: npm run db:seed  (depois de npm run db:migrar)
const fs = require('fs');
const path = require('path');
const { pool } = require('../src/db');

async function seed() {
  if (process.env.NODE_ENV === 'production') throw new Error('Os dados de teste não podem ir para produção.');
  const [[{ total }]] = await pool.query('SELECT COUNT(*)::int AS total FROM utilizadores');
  if (total > 0) { console.log('ℹ️  Já existem utilizadores — dados de teste não carregados.'); return; }
  await pool.query(fs.readFileSync(path.join(__dirname, 'dados-teste.sql'), 'utf8'));
  console.log('✅ Dados de teste carregados (password de todas as contas: teste123)');
}

seed()
  .catch(erro => { console.error('❌', erro.message); process.exitCode = 1; })
  .finally(() => pool.end());
