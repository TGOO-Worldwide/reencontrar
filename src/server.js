// src/server.js — ponto de entrada da aplicação
require('dotenv').config();
const express = require('express');
const path = require('path');
const { pool, testarLigacao } = require('./db');
const { UPLOADS_DIR } = require('./config');
const { tipoPorBytes, primeirosBytes, tratarErroUpload } = require('./utils/upload');

const app = express();
const PORT = process.env.PORT || 3000;
const raiz = path.join(__dirname, '..');

app.disable('x-powered-by');

// nosniff: o browser usa sempre o Content-Type que enviamos, nunca "adivinha" (ex.: tratar um ficheiro como HTML)
app.use((req, res, next) => { res.set('X-Content-Type-Options', 'nosniff'); next(); });
app.use(express.json());
app.use(express.static(path.join(raiz, 'public')));                // frontend (HTML/CSS/JS)
// "Achei uma coisa" usa o mesmo formulário de 3 passos do "Perdi uma coisa" (a página escolhe os textos pelo endereço)
app.get('/achei.html', (req, res) => res.sendFile(path.join(raiz, 'public', 'reportar.html')));

// ---------- Fotos dos objetos (/uploads) ----------
// Mesmo que alguém consiga guardar um ficheiro malicioso, ele não corre como página:
//  * CSP "sandbox" + default-src 'none' -> sem scripts, sem formulários, sem pedidos;
//  * só se servem imagens JPEG/PNG/WebP (ver abaixo).
const IMAGENS = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
function cabecalhosFoto(res) {
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Content-Security-Policy', "default-src 'none'; img-src 'self'; sandbox");
  res.set('Cache-Control', 'public, max-age=31536000, immutable'); // o nome é aleatório: a foto nunca muda
}
const servirFotos = express.static(UPLOADS_DIR, { index: false, dotfiles: 'ignore', fallthrough: true, setHeaders: cabecalhosFoto });

app.use('/uploads', async (req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return res.sendStatus(404);
  // Só nomes simples (sem subpastas, sem "..", sem ficheiros escondidos)
  let nome;
  try { nome = decodeURIComponent(req.path.slice(1)); } catch { return res.sendStatus(404); }
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(nome)) return res.sendStatus(404);

  const ext = path.extname(nome).toLowerCase();
  if (IMAGENS[ext]) {
    // Extensão de imagem: o express.static serve com o Content-Type da extensão (nosniff + CSP protegem o resto)
    return servirFotos(req, res, () => res.sendStatus(404));
  }
  // Outra extensão ou nenhuma (fotos antigas de produção, ex.: "image", ".jfif"):
  // só se serve se os primeiros bytes forem mesmo de uma imagem, e com o Content-Type certo.
  const caminho = path.join(UPLOADS_DIR, nome);
  let tipo = null;
  try { tipo = tipoPorBytes(await primeirosBytes(caminho)); } catch { tipo = null; }
  if (!tipo) return res.sendStatus(404);
  cabecalhosFoto(res);
  res.type(tipo);
  res.sendFile(caminho, { dotfiles: 'deny' }, erro => { if (erro && !res.headersSent) res.sendStatus(404); });
});

app.use('/vendor/lucide', express.static(path.join(raiz, 'node_modules/lucide/dist/umd')));           // ícones
app.use('/vendor/fonte', express.static(path.join(raiz, 'node_modules/@fontsource/plus-jakarta-sans'))); // tipo de letra

// Verificação usada pelo servidor de produção: 200 = aplicação e base de dados a funcionar
app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'up' });
  } catch {
    res.status(503).json({ status: 'degraded', database: 'down' });
  }
});

// ---------- Rotas da API ----------
app.use('/api/auth', require('./routes/auth'));
app.use('/api/itens', require('./routes/itens'));
app.use('/api/reclamacoes', require('./routes/reclamacoes'));
app.use('/api/correspondencias', require('./routes/correspondencias'));

// Listas simples para preencher os filtros e formulários
app.get('/api/categorias', async (req, res) => {
  const [linhas] = await pool.query('SELECT id, nome, icone, tem_tamanho, sensivel FROM categorias ORDER BY nome');
  res.json(linhas);
});
app.get('/api/locais', async (req, res) => {
  const [linhas] = await pool.query('SELECT id, nome FROM locais ORDER BY nome');
  res.json(linhas);
});

// Números para a página inicial e para o painel da secretaria (só totais, nunca dados de pessoas)
app.get('/api/estatisticas', async (req, res) => {
  const [[totais]] = await pool.query(`
    SELECT COUNT(*) FILTER (WHERE i.tipo = 'perdido' AND i.estado = 'pendente')::int         AS perdidos,
           COUNT(*) FILTER (WHERE i.tipo = 'encontrado' AND i.estado = 'por_levantar')::int  AS encontrados,
           -- devolvidos: cada perdido devolvido + cada encontrado entregue sem correspondência
           -- (um par perdido↔encontrado entregue conta uma só vez)
           COUNT(*) FILTER (WHERE (i.tipo = 'perdido' AND i.estado = 'devolvido')
                               OR (i.tipo = 'encontrado' AND i.estado = 'entregue' AND NOT EXISTS
                                   (SELECT 1 FROM correspondencias co WHERE co.encontrado_id = i.id AND co.estado = 'entregue')))::int AS devolvidos,
           COUNT(*) FILTER (WHERE ((i.tipo = 'perdido' AND i.estado = 'devolvido')
                               OR (i.tipo = 'encontrado' AND i.estado = 'entregue' AND NOT EXISTS
                                   (SELECT 1 FROM correspondencias co WHERE co.encontrado_id = i.id AND co.estado = 'entregue')))
                               AND i.atualizado_em >= NOW() - INTERVAL '30 days')::int AS entregues_30d
    FROM itens i`);
  const [[{ pendentes }]] = await pool.query("SELECT COUNT(*)::int AS pendentes FROM reclamacoes WHERE estado = 'pendente'");
  // por_levantar: objetos já atribuídos a alguém (com código) à espera de serem levantados
  const [[{ por_levantar }]] = await pool.query(`
    SELECT ((SELECT COUNT(*) FROM correspondencias WHERE estado = 'confirmada')
          + (SELECT COUNT(*) FROM reclamacoes r JOIN itens i ON i.id = r.item_id
             WHERE r.estado = 'aprovada' AND (i.estado = 'por_levantar' OR i.tipo = 'perdido')))::int AS por_levantar`);
  const [porLocal] = await pool.query(`
    SELECT l.nome, COUNT(*)::int AS total FROM itens i JOIN locais l ON l.id = i.local_id
    GROUP BY l.id, l.nome ORDER BY total DESC LIMIT 5`);
  res.json({ ...totais, pendentes, por_levantar, porLocal });
});

// Rota da API que não existe -> 404 em JSON (e não a página HTML por omissão do Express)
app.use('/api', (req, res) => res.status(404).json({ erro: 'Rota não encontrada.' }));

// ---------- Tratamento de erros (sempre JSON, em português) ----------
app.use(tratarErroUpload); // foto grande / formato errado, se escapar às rotas
app.use((erro, req, res, next) => {
  if (res.headersSent) return next(erro);
  if (erro.type === 'entity.parse.failed') return res.status(400).json({ erro: 'Pedido inválido (JSON mal formado).' });
  if (erro.type === 'entity.too.large') return res.status(413).json({ erro: 'Pedido demasiado grande.' });
  if (erro.expor) return res.status(erro.status || 400).json({ erro: erro.message });
  console.error(erro);
  res.status(500).json({ erro: 'Erro interno do servidor.' });
});

testarLigacao().then(() => {
  // 0.0.0.0 = aceita ligações de outros computadores (rede local, contentor em produção)
  app.listen(PORT, '0.0.0.0', () => console.log(`🚀 Servidor a correr em http://localhost:${PORT}`));
});
