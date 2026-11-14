#!/usr/bin/env node
// .claude/hooks/guardiao.js — regras automáticas do Guardião do Reencontrar
//
// Corre em dois momentos (ver .claude/settings.json):
//  - UserPromptSubmit: lembra o assistente, em cada pedido, de que o guardião está a fiscalizar.
//  - PreToolUse (Bash, PowerShell, Edit, Write, ...): bloqueia ou pede confirmação para ações perigosas.
//
// É um guarda-corpo contra enganos, não uma barreira de segurança: quem quiser mesmo
// contornar consegue (ex.: escrevendo um script que faça o push). Por isso, em caso de
// erro interno, falha FECHADO para pushes e ABERTO para o resto.
//
// Recebe o evento em JSON pelo stdin e responde em JSON pelo stdout.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const RAIZ = process.env.CLAUDE_PROJECT_DIR || path.resolve(__dirname, '..', '..');
const FICHEIRO_APROVACAO = path.join(RAIZ, '.claude', 'guardiao', 'aprovado');
const HASH_TESTE = '$2b$10$MtEZnxkFPFHAtLEvtTjwiusGcVzQ4g594vrU94AFweniLZ5cPI54y';

function git(...args) {
  try { return execFileSync('git', args, { cwd: RAIZ, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); }
  catch { return null; }
}

function responder(objeto) { process.stdout.write(JSON.stringify(objeto)); process.exit(0); }
function decidir(decisao, motivo) {
  responder({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: decisao, permissionDecisionReason: `🛡️ Guardião: ${motivo}` } });
}
const negar = motivo => decidir('deny', motivo);
const perguntar = motivo => decidir('ask', motivo);
const deixar = () => process.exit(0);

// Caminho relativo à raiz do projeto, com "/" (funciona em Windows e Linux)
function relativo(p) {
  if (!p) return '';
  return path.relative(RAIZ, path.resolve(RAIZ, p)).split(path.sep).join('/');
}
const normalizar = s => s.replace(/\\/g, '/');
const ehGuardiao = ev => ev.agent_type === 'guardiao';

// Parte uma linha de shell nos comandos individuais (&&, ||, ;, |, &, parênteses, mudança de linha).
// Não percebe todas as aspas (ex.: corpo de heredocs é lido como comandos) — na dúvida, é mais restritivo.
function segmentos(cmd) {
  // Os separadores dentro de aspas (ex.: mensagens de commit, node -e "...") não contam
  const partes = [];
  let atual = '', aspa = null;
  for (let i = 0; i < cmd.length; i++) {
    const c = cmd[i];
    if (aspa) { atual += c; if (c === aspa) aspa = null; continue; }
    if (c === '"' || c === "'") { aspa = c; atual += c; continue; }
    const dois = cmd.slice(i, i + 2);
    if (dois === '&&' || dois === '||') { partes.push(atual); atual = ''; i++; continue; }
    const separaE = c === '&' && cmd[i - 1] !== '>' && cmd[i + 1] !== '>';
    if (c === ';' || c === '|' || c === '\n' || c === '(' || c === ')' || separaE) { partes.push(atual); atual = ''; continue; }
    atual += c;
  }
  partes.push(atual);
  return partes.map(s => s.trim()).filter(Boolean);
}

// Palavras de um comando, sem aspas à volta
function palavras(seg) {
  return (seg.match(/"[^"]*"|'[^']*'|\S+/g) || []).map(p => p.replace(/^["']|["']$/g, ''));
}
const semAspas = seg => seg.replace(/"[^"]*"|'[^']*'/g, '""');

// Destinos de redirecionamento (>, >>, 1>, &>), ignorando duplicações como 2>&1
function destinosRedirecionados(seg) {
  const destinos = [];
  const re = />>?\s*("[^"]*"|'[^']*'|[^\s;&|]+)/g;
  let m;
  while ((m = re.exec(seg))) if (!m[1].startsWith('&')) destinos.push(normalizar(m[1].replace(/^["']|["']$/g, '')));
  return destinos;
}

// O segmento escreve/apaga/move o caminho que corresponde a "padrao"?
const COMANDOS_ESCRITA = /(^|\s)(rm|mv|tee|touch|truncate|install|ln|dd)\s|\bsed\s+(-[a-zA-Z]*i|--in-place)|\bgit\s+(rm|mv|checkout|restore)\b|Set-Content|Add-Content|Out-File|New-Item|Move-Item|Remove-Item|Rename-Item|WriteAll|writeFile|appendFile|unlink|rmSync|renameSync|open\(.*['"][wa]/;
function escreveEm(seg, padrao) {
  if (destinosRedirecionados(seg).some(d => padrao.test(d))) return true;
  // cp / Copy-Item / copyFile só escrevem no último argumento (o destino)
  const ps = palavras(seg);
  if (/^(cp|Copy-Item)$/.test(ps[0]) && ps.length > 2) return padrao.test(normalizar(ps[ps.length - 1]));
  if (/copyFile/.test(seg)) return padrao.test(normalizar(seg));
  return padrao.test(normalizar(seg)) && COMANDOS_ESCRITA.test(seg);
}

// ---------------------------------------------------------------- pedidos do utilizador
function aoReceberPedido() {
  responder({
    hookSpecificOutput: {
      hookEventName: 'UserPromptSubmit',
      additionalContext:
        '🛡️ Guardião do Reencontrar ativo. Regras deste pedido: ' +
        '(1) se o pedido mexe em base de dados, autenticação, uploads, deploy, dependências ou dados pessoais, ' +
        'valida o plano com o subagente "guardiao" antes de alterar ficheiros; ' +
        '(2) depois de alterar ficheiros e antes de dizer que está feito, chama o subagente "guardiao" para rever o diff, ' +
        'corrige o que ele BLOQUEAR e relata ao utilizador o veredito e as ressalvas tal como vieram; ' +
        '(3) git push só depois de o guardião aprovar o HEAD exato. Ver CLAUDE.md.'
    }
  });
}

// ---------------------------------------------------------------- git push
// O comando menciona um git push? Lido no texto EM BRUTO (aspas incluídas), para apanhar qualquer forma:
// git.exe, "C:\...\git.exe", Git, $(git push), eval, sh -c, Invoke-Expression, Start-Process ...
// Só se isentam os segmentos onde "push" é texto (mensagens de commit/tag, pesquisa no log, ajuda, stash).
const SEGMENTO_INERTE = /^git\s+(commit|log|tag|help|stash|config|show|grep|notes)\b/i;
function mencionaPush(cmd) {
  return segmentos(cmd).some(s => !SEGMENTO_INERTE.test(s) && /git/i.test(s) && /(^|[^A-Za-z0-9_.-])push([^A-Za-z0-9_.-]|$)/i.test(s));
}

// A única forma de push aceite é a simples, num segmento próprio: git push <remote> [refspec ...] — sem opções
const PUSH_SIMPLES = /^git push( [A-Za-z0-9_][A-Za-z0-9_.-]*)( [+:A-Za-z0-9_./^~@{}][+:A-Za-z0-9_./^~@{}-]*)*$/;
const ehPush = seg => /^git push(\s|$)/.test(seg.trim());

// Devolve um motivo de confirmação (ou null); nega e sai logo se o push não for permitido.
function verificarPush(seg) {
  const ps = palavras(semAspas(seg));
  const args = ps.slice(ps.indexOf('push') + 1);
  const opcoes = args.filter(a => a.startsWith('-'));
  const posicionais = args.filter(a => !a.startsWith('-'));

  if (opcoes.some(o => /^(-f|--force.*|-d|--delete|--mirror|--prune|--all|--tags)$/.test(o) || /^-[a-zA-Z]*f/.test(o))) {
    negar('push forçado, de apagar ou em massa (--force, --delete, --mirror, --all, --tags, --prune) não é permitido.');
  }

  const remote = posicionais[0];
  const refspecs = posicionais.slice(1);
  for (const r of refspecs) {
    if (r.startsWith('+')) negar(`refspec forçada "${r}" não é permitida.`);
    if (r.startsWith(':')) negar(`"${r}" apaga um branch remoto — não é permitido.`);
  }
  // O repositório antigo não faz deploy: basta a confirmação do utilizador, mas o resto do comando continua a ser verificado
  if (remote === 'origin') {
    return 'o remote "origin" é o repositório antigo (MySQL). Confirma com o utilizador que é mesmo para lá.';
  }

  // Quem autoriza o deploy é o utilizador; o guardião só verifica o código.
  // A aprovação gravada deixou de ser obrigatória (decisão do utilizador, 2026-11-14).
  return null;

  let aprovado = null;
  try { aprovado = fs.readFileSync(FICHEIRO_APROVACAO, 'utf8').trim(); } catch {}
  const head = git('rev-parse', 'HEAD');
  if (!aprovado) {
    negar(`push sem aprovação. Chama o subagente "guardiao" para rever \`git diff tgoo/main..HEAD\`; se aprovar, ele grava a aprovação do HEAD (${head ? head.slice(0, 7) : '?'}).`);
  }

  // O que vai ser enviado tem de ser exatamente o commit aprovado
  const origens = refspecs.length ? refspecs.map(r => r.split(':')[0]) : ['HEAD'];
  for (const origem of origens) {
    const sha = git('rev-parse', '--verify', '--quiet', `${origem}^{commit}`);
    if (!sha || sha !== aprovado) {
      negar(`"${origem}" (${sha ? sha.slice(0, 7) : 'desconhecido'}) não é o commit aprovado pelo guardião (${aprovado.slice(0, 7)}). ` +
        'Qualquer commit novo precisa de nova revisão.');
    }
  }
}

// ---------------------------------------------------------------- comandos de shell
function verificarShell(ev) {
  const cmd = String(ev.tool_input?.command || '');
  let pedirConfirmacao = null;

  // Aprovação de deploy: verificada também no comando inteiro (ex.: scripts em node -e / python -c,
  // "cd .claude/guardiao && ... > aprovado", variáveis com o caminho, cp -t, Copy-Item -Destination)
  if (!ehGuardiao(ev) && /guardiao/i.test(normalizar(cmd))) {
    const redireciona = destinosRedirecionados(cmd).some(d => !/^\/dev\/null$|^nul$/i.test(d));
    if (escreveEm(cmd, /guardiao\/aprovado|\.claude\/guardiao\b/) || redireciona ||
        /(^|\s)(cp|Copy-Item)\s/.test(cmd) || COMANDOS_ESCRITA.test(cmd)) {
      negar('só o subagente "guardiao" pode gravar ou apagar a aprovação de deploy. Chama-o para rever o HEAD.');
    }
  }

  // Push: só na forma simples, para poder ser verificado com segurança
  if (mencionaPush(cmd)) {
    const pushes = segmentos(cmd).filter(ehPush);
    const outros = segmentos(cmd).filter(s => !ehPush(s));
    if (!pushes.length || pushes.some(s => !PUSH_SIMPLES.test(s.trim())) || outros.some(s => mencionaPush(s))) {
      negar('não consegui verificar este push. Usa só a forma simples, sozinha ou encadeada: `git push <remote> <refspec>` ' +
        '(ex.: `git push tgoo HEAD:main`), sem opções, variáveis, $(...), eval, aspas ou caminhos para o git.');
    }
  }

  for (const seg of segmentos(cmd)) {
    // Aprovação de deploy: só o próprio guardião a pode escrever ou apagar
    if (!ehGuardiao(ev) && escreveEm(seg, /guardiao\/aprovado|\.claude\/guardiao\b/)) {
      negar('só o subagente "guardiao" pode gravar ou apagar a aprovação de deploy. Chama-o para rever o HEAD.');
    }

    if (ehPush(seg)) pedirConfirmacao = verificarPush(seg) || pedirConfirmacao;

    // Apagar ou mover a pasta de migrações (ou várias de uma vez)
    if (/(^|\s)(rm|mv|Remove-Item|Move-Item|Rename-Item|git\s+rm|git\s+mv)\b/.test(seg) && /migracoes(\/?\*|\/?\s|\/?$|\/\*\.sql)/.test(normalizar(seg) + ' ')) {
      negar('não se apagam nem movem migrações em bloco — as que já estão commitadas podem estar aplicadas em produção.');
    }

    // Segredos no commit
    if (/^git\s+add\b/.test(seg)) {
      const ps = palavras(seg);
      if (ps.some(p => /^(-f|--force)$/.test(p)) || ps.some(p => /(^|\/)\.env$/.test(normalizar(p)))) {
        negar('não se adiciona o .env (nem ficheiros ignorados com -f) ao Git — contém segredos.');
      }
    }

    // Migrações já commitadas não se alteram, nem pela shell
    for (const m of normalizar(seg).match(/migracoes\/[\w.-]+\.sql/g) || []) {
      if (git('cat-file', '-e', `HEAD:${m}`) !== null && escreveEm(seg, new RegExp(m.replace(/\./g, '\\.')))) {
        negar(`${m} já está commitada (e possivelmente aplicada em produção). Cria uma migração nova em vez de a alterar.`);
      }
    }

    // As regras do guardião só mudam com pedido explícito do utilizador
    if (escreveEm(seg, /\.claude\/(settings(\.local)?\.json|hooks\/|agents\/guardiao\.md)/)) {
      pedirConfirmacao = 'este comando altera as regras do guardião. Só com pedido explícito do utilizador.';
    }

    // Ações destrutivas: confirmar com o utilizador
    if (/^git\s+(reset\s+--hard|clean\s+-[a-zA-Z]*f|checkout\s+(--\s|\.\s*$)|restore\s(?!.*--staged)|branch\s+-D|stash\s+(drop|clear))/.test(seg)) {
      pedirConfirmacao = 'este comando apaga alterações locais sem volta. Confirma com o utilizador.';
    }
    if (/\b(DROP\s+(DATABASE|TABLE|SCHEMA)|TRUNCATE)\b/i.test(seg)) {
      pedirConfirmacao = 'comando destrutivo na base de dados. Confirma com o utilizador e garante que não é a base de produção.';
    }
  }
  return pedirConfirmacao ? perguntar(pedirConfirmacao) : deixar();
}

// ---------------------------------------------------------------- edição de ficheiros
function verificarFicheiro(ev) {
  const entrada = ev.tool_input || {};
  const rel = relativo(entrada.file_path || entrada.notebook_path);
  const conteudo = [entrada.content, entrada.new_string, ...(entrada.edits || []).map(e => e.new_string)]
    .filter(v => v != null).join('\n');

  if (rel.startsWith('.claude/guardiao/') && !ehGuardiao(ev)) {
    negar('só o subagente "guardiao" pode mexer na aprovação de deploy.');
  }

  if (/^migracoes\/[^/]+\.sql$/.test(rel)) {
    // Migração já commitada = pode já estar aplicada em produção
    if (git('cat-file', '-e', `HEAD:${rel}`) !== null) {
      negar(`${rel} já está commitada (e possivelmente aplicada em produção). Nunca se edita uma migração publicada — cria uma nova (NNN_descricao.sql).`);
    }
    if (conteudo.includes(HASH_TESTE) || /teste123/.test(conteudo)) {
      negar('dados de teste (password teste123) não podem ir para uma migração — iriam para produção. Usa scripts/dados-teste.sql.');
    }
  }

  if (/^\.env($|\.)/.test(rel) && rel !== '.env.example' && ev.tool_name === 'Write' && fs.existsSync(path.join(RAIZ, rel))) {
    perguntar('vais substituir o .env local inteiro. Confirma com o utilizador.');
  }

  // Mexer nas próprias regras do guardião exige o OK do utilizador
  if (/^\.claude\/settings(\.local)?\.json$/.test(rel) || rel.startsWith('.claude/hooks/') || rel === '.claude/agents/guardiao.md') {
    perguntar(`alteração às regras do guardião (${rel}). Só com pedido explícito do utilizador.`);
  }
  return deixar();
}

// ---------------------------------------------------------------- arranque
let dados = '';
process.stdin.on('data', d => (dados += d));
process.stdin.on('end', () => {
  try {
    const ev = JSON.parse(dados || '{}');
    if (ev.hook_event_name === 'UserPromptSubmit') return aoReceberPedido();
    if (ev.hook_event_name === 'PreToolUse') {
      if (ev.tool_name === 'Bash' || ev.tool_name === 'PowerShell') return verificarShell(ev);
      if (['Edit', 'Write', 'MultiEdit', 'NotebookEdit'].includes(ev.tool_name)) return verificarFicheiro(ev);
    }
    deixar();
  } catch (erro) {
    // Erro interno: um push nunca passa sem verificação; o resto segue (com aviso)
    if (/\bpush\b/.test(dados)) {
      process.stderr.write(`🛡️ Guardião: erro interno (${erro.message}) — push bloqueado por precaução.`);
      process.exit(2);
    }
    process.stderr.write(`🛡️ Guardião: erro interno ignorado (${erro.message}).`);
    process.exit(1);
  }
});
