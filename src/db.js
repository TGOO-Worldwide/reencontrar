// src/db.js — ligação à base de dados PostgreSQL
// Usamos um "pool" de ligações: reaproveita ligações em vez de abrir uma nova a cada pedido.
// A ligação vem da variável DATABASE_URL (em produção é preenchida pelo servidor).
require('dotenv').config();
const { Pool, types } = require('pg');

// Datas e horas chegam como texto ("2026-10-13", "2026-10-13 10:00:00"), tal como no frontend se espera
types.setTypeParser(1082, v => v); // DATE
types.setTypeParser(1114, v => v); // TIMESTAMP

const pg = new Pool({ connectionString: process.env.DATABASE_URL, max: 10 });

// As rotas escrevem as consultas com "?" (como no MySQL); o Postgres usa $1, $2, ...
// Esta função troca cada "?" fora de texto entre aspas pelo número certo.
function converterParametros(sql) {
  let n = 0, dentroDeAspas = false, resultado = '';
  for (const c of sql) {
    if (c === "'") dentroDeAspas = !dentroDeAspas;
    resultado += (c === '?' && !dentroDeAspas) ? '$' + (++n) : c;
  }
  return resultado;
}

// Devolve [linhas, info] — o mesmo formato que o mysql2 usava, para mexer pouco nas rotas.
// info.affectedRows = n.º de linhas alteradas por um UPDATE/DELETE.
// Sem parâmetros, o SQL vai tal e qual (permite ficheiros com vários comandos, como as migrações).
async function executar(cliente, sql, params = []) {
  const r = params.length ? await cliente.query(converterParametros(sql), params) : await cliente.query(sql);
  return [r.rows, { affectedRows: r.rowCount }];
}

const pool = {
  query: (sql, params) => executar(pg, sql, params),

  // Ligação dedicada, para transações (BEGIN ... COMMIT)
  async getConnection() {
    const cliente = await pg.connect();
    return {
      query: (sql, params) => executar(cliente, sql, params),
      beginTransaction: () => cliente.query('BEGIN'),
      commit: () => cliente.query('COMMIT'),
      rollback: () => cliente.query('ROLLBACK'),
      release: () => cliente.release()
    };
  },

  end: () => pg.end()
};

// Código de erro do Postgres para "valor repetido numa coluna UNIQUE"
const ERRO_DUPLICADO = '23505';

// Testa a ligação ao arrancar — se falhar, vemos logo o erro no terminal
async function testarLigacao() {
  try {
    await pg.query('SELECT 1');
    console.log('✅ Ligação à base de dados estabelecida');
  } catch (erro) {
    console.error('❌ Erro ao ligar à base de dados:', erro.message);
    process.exit(1);
  }
}

module.exports = { pool, testarLigacao, ERRO_DUPLICADO };
