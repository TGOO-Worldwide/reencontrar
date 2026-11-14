// scripts/seed.js — carrega os dados de teste (contas, itens, correspondências, pedidos) na base LOCAL
// Uso: npm run db:seed              (depois de npm run db:migrar; não faz nada se já houver itens)
//      npm run db:seed -- --repor   (apaga itens, correspondências e pedidos e volta a carregar)
//
// Nunca corre em produção: cria contas com a password conhecida "teste123".
require('dotenv').config(); // lê DATABASE_URL do .env antes das verificações (variáveis já definidas ganham)
const fs = require('fs');
const path = require('path');

// Imagens de exemplo (geradas à parte) em scripts/exemplos/<slug>.<ext>
const PASTA_EXEMPLOS = path.join(__dirname, 'exemplos');
const SLUGS = [
  'casaco-azul', 'telemovel-samsung', 'mochila-preta', 'cachecol-cinzento', 'oculos-tartaruga',
  'garrafa-verde', 'chaves-porta-chaves-azul', 'caderno-quadriculado', 'auriculares-brancos', 'calculadora-casio'
];
const EXTENSOES = ['.png', '.webp', '.jpg', '.jpeg'];
const HOSTS_LOCAIS = ['localhost', '127.0.0.1', '::1'];

// ---------------------------------------------------------
// 1. Verificações de segurança — ANTES de ligar à base
// ---------------------------------------------------------
// Duas barreiras: a variável NODE_ENV e o próprio endereço da base.
// Mesmo que alguém se esqueça do NODE_ENV, uma DATABASE_URL de um servidor remoto é recusada.
function verificarAmbiente() {
  if (process.env.NODE_ENV === 'production') throw new Error('Os dados de teste não podem ir para produção (NODE_ENV=production).');
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('Falta a variável DATABASE_URL (ver .env.example).');
  let endereco;
  try { endereco = new URL(url); } catch { throw new Error('DATABASE_URL inválida.'); }
  // "postgresql://...@[::1]:5432/..." chega como "[::1]": tiramos os parênteses retos
  const host = endereco.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  // ?host=... na URL sobrepõe-se ao host normal (o pg aceita), por isso também é recusado
  const destino = endereco.searchParams.get('host') ?? host;
  if (!HOSTS_LOCAIS.includes(host) || endereco.searchParams.has('host')) {
    throw new Error(`Os dados de teste só podem ir para uma base local (localhost); DATABASE_URL aponta para "${destino || '?'}".`);
  }
}

// Confirma pelos primeiros bytes que o ficheiro é mesmo uma imagem JPEG, PNG ou WebP
// (o servidor só serve estes formatos em /uploads)
function ehImagem(ficheiro) {
  const b = Buffer.alloc(12);
  const fd = fs.openSync(ficheiro, 'r');
  try { fs.readSync(fd, b, 0, 12, 0); } finally { fs.closeSync(fd); }
  const jpeg = b[0] === 0xFF && b[1] === 0xD8 && b[2] === 0xFF;
  const png = b.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4E, 0x47]));
  const webp = b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP';
  return jpeg || png || webp;
}

// ---------------------------------------------------------
// 2. Copiar as imagens de exemplo para a pasta de uploads
// ---------------------------------------------------------
// Assim as fotos de teste passam pelo mesmo caminho (/uploads) e pelos mesmos cabeçalhos
// que as fotos reais. Se faltar uma imagem, o item fica sem foto — o seed não falha.
// Devolve [{ slug, url }] só das imagens que existem.
function copiarImagens(UPLOADS_DIR) {
  const imagens = [];
  for (const slug of SLUGS) {
    const ext = EXTENSOES.find(e => fs.existsSync(path.join(PASTA_EXEMPLOS, slug + e)));
    if (!ext) { console.warn(`⚠️  Imagem de exemplo em falta: scripts/exemplos/${slug}.(png|webp|jpg) — item fica sem foto.`); continue; }
    const origem = path.join(PASTA_EXEMPLOS, slug + ext);
    if (!ehImagem(origem)) { console.warn(`⚠️  scripts/exemplos/${slug}${ext} não é JPEG/PNG/WebP — ignorada.`); continue; }
    const extFinal = ext === '.jpeg' ? '.jpg' : ext;
    const nome = `exemplo-${slug}${extFinal}`;
    fs.copyFileSync(origem, path.join(UPLOADS_DIR, nome)); // substitui a cópia antiga: é idempotente
    imagens.push({ slug, url: '/uploads/' + nome });
  }
  return imagens;
}

// ---------------------------------------------------------
// 3. Carregar os dados
// ---------------------------------------------------------
async function seed() {
  verificarAmbiente();
  const repor = process.argv.includes('--repor');

  // Só depois das verificações é que se abre a ligação à base
  const { pool } = require('../src/db');
  const { UPLOADS_DIR } = require('../src/config');
  const ligacao = await pool.getConnection();
  try {
    const [[{ tabela }]] = await ligacao.query("SELECT to_regclass('correspondencias') AS tabela");
    if (!tabela) throw new Error('A base ainda não tem a migração 002. Corre primeiro: npm run db:migrar');

    if (!repor) {
      // Decide pelos itens, não pelos utilizadores: uma conta admin criada por migração
      // ("npm run admin:criar") não pode impedir os dados de teste de serem carregados.
      const [[{ total }]] = await ligacao.query('SELECT COUNT(*)::int AS total FROM itens');
      if (total > 0) { console.log('ℹ️  Já existem objetos na base — dados de teste não carregados (usa --repor para recarregar).'); return; }
    }

    const imagens = copiarImagens(UPLOADS_DIR);

    // Tudo numa transação: ou fica o seed inteiro, ou nada (incluindo o TRUNCATE do --repor)
    await ligacao.beginTransaction();
    try {
      if (repor) {
        // Os utilizadores ficam (inclui contas criadas com admin:criar); só os dados do fluxo são apagados
        await ligacao.query('TRUNCATE correspondencias, reclamacoes, itens RESTART IDENTITY CASCADE');
        console.log('🧹 Itens, correspondências e pedidos apagados.');
      }
      // Tabela temporária com as fotos que existem: o dados-teste.sql vai lá buscar o imagem_url
      // de cada item pelo slug (se a foto faltar, a subconsulta dá NULL).
      await ligacao.query('CREATE TEMP TABLE IF NOT EXISTS seed_imagens (slug TEXT PRIMARY KEY, url TEXT NOT NULL) ON COMMIT DROP');
      for (const { slug, url } of imagens) {
        await ligacao.query('INSERT INTO seed_imagens (slug, url) VALUES (?, ?)', [slug, url]);
      }
      await ligacao.query(fs.readFileSync(path.join(__dirname, 'dados-teste.sql'), 'utf8'));

      // Rede de segurança: um nome mal escrito no SQL daria um local vazio sem erro
      const [[{ sem_local }]] = await ligacao.query('SELECT COUNT(*)::int AS sem_local FROM itens WHERE local_id IS NULL');
      if (sem_local > 0) throw new Error(`${sem_local} item(ns) ficaram sem local — verifica os nomes em dados-teste.sql.`);
      await ligacao.commit();
    } catch (erro) {
      await ligacao.rollback();
      throw erro;
    }

    const [contagens] = await ligacao.query(
      'SELECT tipo, estado, COUNT(*)::int AS n FROM itens GROUP BY tipo, estado ORDER BY tipo, estado');
    console.log('✅ Dados de teste carregados (password de todas as contas: teste123)');
    console.log(`   Fotos: ${imagens.length}/${SLUGS.length}`);
    for (const c of contagens) console.log(`   ${c.tipo} · ${c.estado}: ${c.n}`);
  } finally {
    ligacao.release();
    await pool.end();
  }
}

seed().catch(erro => { console.error('❌', erro.message); process.exitCode = 1; });
