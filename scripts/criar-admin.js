// scripts/criar-admin.js — cria (ou promove) uma conta da secretaria/admin em TODOS os ambientes
// Uso: npm run admin:criar
//
// Pede o email, o nome e a password e escreve uma migração nova em /migracoes com a
// password já encriptada (bcrypt). Depois de fazer commit e push, a migração é aplicada
// sozinha no próximo deploy. A password em texto simples nunca é guardada em lado nenhum.
//
// Porquê assim e não "o primeiro que se registar com este email fica admin"?
// Porque o registo não confirma o email: qualquer pessoa podia registar-se com o
// email da secretaria antes dela e ficar com acesso ao painel.
const fs = require('fs');
const path = require('path');
const readline = require('readline');
const bcrypt = require('bcryptjs');

const PASTA = path.join(__dirname, '..', 'migracoes');
const DOMINIO = '@valdorio.net';

// Pergunta no terminal; com "escondido" os caracteres escritos não aparecem no ecrã
const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: !!process.stdin.isTTY });
const linhas = rl[Symbol.asyncIterator]();
let esconder = false;
const escreverOriginal = rl._writeToOutput.bind(rl);
rl._writeToOutput = s => { if (!esconder) escreverOriginal(s); };

async function perguntar(texto, escondido = false) {
  process.stdout.write(texto);
  esconder = escondido;
  const { value, done } = await linhas.next();
  esconder = false;
  if (escondido) process.stdout.write('\n');
  if (done) throw new Error('Entrada terminada antes do fim.');
  // A password vai tal e qual (o login também não corta espaços); o resto sem espaços à volta
  return escondido ? value : value.trim();
}

// Texto seguro dentro de aspas simples em SQL
const sqlTexto = v => "'" + String(v).replace(/'/g, "''") + "'";

async function main() {
  // Sem um terminal "a sério" (ex.: Git Bash/mintty) não dá para esconder a password
  if (!process.stdin.isTTY && !process.env.ADMIN_CRIAR_TESTE) {
    throw new Error('Este terminal não consegue esconder a password. Corre o comando no PowerShell, na Linha de Comandos ou no terminal do VS Code.');
  }

  const email = (await perguntar('Email da secretaria: ')).toLowerCase();
  if (!/^[a-z0-9._%+-]+@valdorio\.net$/.test(email)) throw new Error(`Email inválido: tem de ser nome${DOMINIO}.`);
  if (email.length > 150) throw new Error('O email tem mais de 150 caracteres.');
  const nome = (await perguntar('Nome a mostrar (ex.: Secretaria Val do Rio): ')) || 'Secretaria Val do Rio';
  if (nome.length > 100) throw new Error('O nome tem mais de 100 caracteres.');
  const password = await perguntar('Password (mín. 12 caracteres): ', true);
  if (password.length < 12) throw new Error('A password precisa de pelo menos 12 caracteres.');
  const confirmar = await perguntar('Repetir a password: ', true);
  if (password !== confirmar) throw new Error('As passwords não coincidem.');

  const hash = await bcrypt.hash(password, 12);

  const numeros = fs.readdirSync(PASTA).map(f => parseInt(f, 10)).filter(n => !isNaN(n));
  const proximo = String(Math.max(0, ...numeros) + 1).padStart(3, '0');
  const ficheiro = path.join(PASTA, `${proximo}_admin_${email.split('@')[0].replace(/[^a-z0-9]/g, '_')}.sql`);

  fs.writeFileSync(ficheiro,
`-- Conta da secretaria (admin) criada com "npm run admin:criar".
-- Só contém a password encriptada (bcrypt); a password original não está guardada.
-- Se já existir uma conta com este email, passa a admin e fica com esta password,
-- este nome e sem turma (o registo não confirma emails: alguém pode tê-la criado antes).
INSERT INTO utilizadores (nome, email, password_hash, tipo)
VALUES (${sqlTexto(nome)}, ${sqlTexto(email)}, ${sqlTexto(hash)}, 'admin')
ON CONFLICT (email) DO UPDATE SET tipo = 'admin', ativo = TRUE, nome = EXCLUDED.nome, turma = NULL,
                                  password_hash = EXCLUDED.password_hash;
`);

  console.log(`\n✅ Migração criada: migracoes/${path.basename(ficheiro)}`);
  console.log('   ⚠️  Se este email já tiver conta em produção criada por outra pessoa, essa conta passa a ser');
  console.log('      a da secretaria (com a nova password) e fica com os objetos/pedidos que essa pessoa publicou.');
  console.log('   Para publicar: commit da migração, revisão do guardião e depois git push tgoo HEAD:main');
}

main()
  .catch(erro => { console.error('❌', erro.message); process.exitCode = 1; })
  .finally(() => rl.close());
