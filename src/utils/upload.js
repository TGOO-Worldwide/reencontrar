// src/utils/upload.js — receber fotos de forma segura (usado pelas rotas de itens)
//
// Porque é que isto existe num ficheiro à parte:
//  * o nome do ficheiro é SEMPRE gerado por nós (UUID) e a extensão vem do tipo da imagem,
//    nunca do nome original — um "x.html" enviado como imagem não pode ficar guardado como .html;
//  * o tipo declarado pelo browser (mimetype) pode ser falso, por isso depois de gravar
//    confirmamos os primeiros bytes do ficheiro ("magic bytes");
//  * os erros (ficheiro grande, formato errado) chegam ao utilizador em JSON e em português.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const { UPLOADS_DIR } = require('../config');

const TAMANHO_MAXIMO = 5 * 1024 * 1024; // 5 MB

// Tipos aceites e a extensão com que ficam guardados
const EXTENSOES = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };

const MSG_FORMATO = 'Formato não suportado (usa JPG, PNG ou WebP).';
const MSG_GRANDE = 'A foto tem mais de 5 MB.';

// Erro "nosso", com o código HTTP que deve chegar ao cliente
function erroHttp(status, mensagem) {
  const erro = new Error(mensagem);
  erro.status = status;
  erro.expor = true; // a mensagem pode ser mostrada ao utilizador
  return erro;
}

// Lê os primeiros bytes e diz que imagem é: 'image/jpeg', 'image/png', 'image/webp' ou null
function tipoPorBytes(b) {
  if (!b || b.length < 12) return null;
  if (b[0] === 0xFF && b[1] === 0xD8 && b[2] === 0xFF) return 'image/jpeg';
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4E && b[3] === 0x47) return 'image/png';
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

// Lê os primeiros 12 bytes de um ficheiro (sem o carregar todo para a memória)
async function primeirosBytes(ficheiro) {
  const fh = await fs.promises.open(ficheiro, 'r');
  try {
    const b = Buffer.alloc(12);
    const { bytesRead } = await fh.read(b, 0, 12, 0);
    return b.subarray(0, bytesRead);
  } finally {
    await fh.close();
  }
}

// ---------- multer: só um ficheiro, no campo "imagem", até 5 MB ----------
const uploadFoto = multer({
  storage: multer.diskStorage({
    destination: UPLOADS_DIR,
    filename: (req, ficheiro, cb) => cb(null, crypto.randomUUID() + EXTENSOES[ficheiro.mimetype])
  }),
  limits: { fileSize: TAMANHO_MAXIMO, files: 1, fields: 20 },
  // Tipo não aceite -> erro explícito (antes era ignorado em silêncio e o item ficava sem foto)
  fileFilter: (req, ficheiro, cb) => {
    if (EXTENSOES[ficheiro.mimetype]) cb(null, true);
    else cb(erroHttp(400, MSG_FORMATO));
  }
}).single('imagem');

// Depois do multer gravar: confirma que o conteúdo é mesmo uma imagem.
// Devolve o endereço público ("/uploads/<uuid>.jpg") ou null se não veio foto.
// Se o conteúdo não for imagem, apaga o ficheiro e lança um erro 400.
async function verificarFoto(req) {
  if (!req.file) return null;
  const caminho = req.file.path;
  let tipo = null;
  try { tipo = tipoPorBytes(await primeirosBytes(caminho)); } catch { tipo = null; }
  if (!tipo) {
    await fs.promises.unlink(caminho).catch(() => {});
    req.file = undefined;
    throw erroHttp(400, MSG_FORMATO);
  }
  // O browser disse PNG mas é JPEG (acontece)? Corrigimos a extensão para bater com o conteúdo,
  // para o servidor a servir com o Content-Type certo.
  const extCerta = EXTENSOES[tipo];
  if (path.extname(req.file.filename) !== extCerta) {
    const novoNome = path.basename(req.file.filename, path.extname(req.file.filename)) + extCerta;
    const novoCaminho = path.join(UPLOADS_DIR, novoNome);
    await fs.promises.rename(caminho, novoCaminho);
    req.file.filename = novoNome;
    req.file.path = novoCaminho;
  }
  return '/uploads/' + req.file.filename;
}

// Apaga uma foto já gravada (ex.: o INSERT falhou depois do upload -> não deixar ficheiros órfãos).
// Só aceita endereços "/uploads/<nome simples>", para nunca apagar nada fora da pasta.
async function apagarFoto(url) {
  if (!url || typeof url !== 'string' || !url.startsWith('/uploads/')) return;
  const nome = url.slice('/uploads/'.length);
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(nome)) return;
  await fs.promises.unlink(path.join(UPLOADS_DIR, nome)).catch(() => {});
}

// Middleware de erro (4 argumentos): converte erros do multer e de formato em JSON pt-PT
function tratarErroUpload(erro, req, res, next) {
  if (erro instanceof multer.MulterError) {
    if (erro.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ erro: MSG_GRANDE });
    if (erro.code === 'LIMIT_FILE_COUNT' || erro.code === 'LIMIT_UNEXPECTED_FILE') {
      return res.status(400).json({ erro: 'Envia só uma foto, no campo «imagem».' });
    }
    return res.status(400).json({ erro: 'Pedido inválido.' });
  }
  if (erro && erro.expor) return res.status(erro.status || 400).json({ erro: erro.message });
  next(erro);
}

module.exports = { uploadFoto, verificarFoto, apagarFoto, tratarErroUpload, tipoPorBytes, primeirosBytes, EXTENSOES };
