// scripts/migrar.js — aplica as migrações da pasta /migracoes que ainda não foram aplicadas
// Corre sozinho a cada deploy (docker-entrypoint.sh) e localmente com "npm run db:migrar".
// Cada ficheiro .sql corre numa transação: ou entra todo, ou nada.
const fs = require('fs');
const path = require('path');
const { pool } = require('../src/db');

const PASTA = path.join(__dirname, '..', 'migracoes');

async function migrar() {
  const ligacao = await pool.getConnection();
  try {
    await ligacao.query(`CREATE TABLE IF NOT EXISTS migracoes (
      nome TEXT PRIMARY KEY,
      aplicada_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP)`);
    // Impede que dois arranques ao mesmo tempo apliquem a mesma migração
    await ligacao.query('SELECT pg_advisory_lock(7238001)');

    const [feitas] = await ligacao.query('SELECT nome FROM migracoes');
    const jaAplicadas = new Set(feitas.map(m => m.nome));
    const ficheiros = fs.readdirSync(PASTA).filter(f => f.endsWith('.sql')).sort();

    for (const f of ficheiros) {
      if (jaAplicadas.has(f)) continue;
      console.log(`➡️  A aplicar migração ${f}`);
      await ligacao.beginTransaction();
      try {
        await ligacao.query(fs.readFileSync(path.join(PASTA, f), 'utf8'));
        await ligacao.query('INSERT INTO migracoes (nome) VALUES (?)', [f]);
        await ligacao.commit();
      } catch (erro) {
        await ligacao.rollback();
        throw new Error(`Migração ${f} falhou: ${erro.message}`);
      }
    }
    console.log('✅ Base de dados atualizada');
  } finally {
    ligacao.release();
    await pool.end();
  }
}

migrar().catch(erro => { console.error('❌', erro.message); process.exit(1); });
