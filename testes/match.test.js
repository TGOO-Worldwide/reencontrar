// testes/match.test.js — testes do sistema de correspondência (src/utils/match.js)
// Correr: node --test testes/match.test.js
// (Fica fora de src/ e de scripts/: não entra na imagem Docker. Sem dependências: node:test é do Node.)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { avaliar, sugerir, nivelDe, palavrasChave, normalizar } = require('../src/utils/match');

// Ajudante: item com valores por omissão
let proximoId = 1;
function item(campos) {
  return { id: proximoId++, tipo: 'perdido', categoria_id: 1, local_id: null, cor: null, tamanho: null,
    titulo: '', descricao: '', data_ocorrencia: '2026-10-10', ...campos };
}

test('normalizar tira acentos, maiúsculas e pontuação', () => {
  assert.equal(normalizar('Telemóvel PRETO, com capa!'), 'telemovel preto com capa');
  assert.equal(normalizar('Óculos Ray-Ban'), 'oculos rayban');
});

test('sinónimos e plurais reduzem-se à mesma palavra', () => {
  assert.deepEqual(palavrasChave('telefone'), palavrasChave('Telemóvel'));
  assert.deepEqual(palavrasChave('kispo'), palavrasChave('casaco'));
  assert.deepEqual(palavrasChave('blusão'), palavrasChave('casacos'));
  assert.deepEqual(palavrasChave('chaves'), palavrasChave('chave'));
  assert.deepEqual(palavrasChave('lenço'), palavrasChave('cachecol'));
  assert.deepEqual(palavrasChave('cachecóis'), palavrasChave('cachecol'));
});

test('cores e marcas não contam como palavras-chave', () => {
  assert.deepEqual(palavrasChave('casaco azul Nike'), ['casaco']);
});

test('caso típico: casaco azul com capuz -> forte, com motivos legíveis', () => {
  const p = item({ tipo: 'perdido', categoria_id: 2, cor: 'Azul', tamanho: 'M', local_id: 3, local: 'Bar',
    titulo: 'Casaco azul-marinho', descricao: 'Casaco azul-marinho com capuz, tamanho M', data_ocorrencia: '2026-10-10' });
  const e = item({ tipo: 'encontrado', categoria_id: 2, cor: 'azul', tamanho: 'm', local_id: 3,
    titulo: 'Kispo azul', descricao: 'Blusão azul com capuz deixado no bar', data_ocorrencia: '2026-10-11' });
  const r = avaliar(p, e);
  // 30 categoria + 15 cor + 12 palavras (casaco, capuz) + 5 local + 6 datas + 5 tamanho = 73
  assert.equal(r.pontuacao, 73);
  assert.equal(r.nivel, 'forte');
  assert.ok(r.motivos.includes('Mesma categoria'));
  assert.ok(r.motivos.includes('Cor: azul'));
  assert.ok(r.motivos.some(m => m.startsWith('Palavras:') && m.includes('casaco') && m.includes('capuz')));
  assert.ok(r.motivos.includes('Mesmo local: Bar'));
  assert.ok(r.motivos.includes('Tamanho: M'));
});

test('a cor da descrição conta quando o campo cor está vazio', () => {
  const p = item({ categoria_id: 9, descricao: 'Garrafa térmica verde com autocolantes' });
  const e = item({ tipo: 'encontrado', categoria_id: 8, cor: 'Verde', descricao: 'Garrafa' });
  const r = avaliar(p, e);
  assert.ok(r.motivos.includes('Cor: verde'));
});

test('marca em comum dá 20 pontos (e iphone conta como Apple)', () => {
  const p = item({ categoria_id: 1, descricao: 'iPhone 13 com capa transparente' });
  const e = item({ tipo: 'encontrado', categoria_id: 1, descricao: 'Telemóvel Apple, capa' });
  const r = avaliar(p, e);
  assert.ok(r.motivos.includes('Marca: Apple'));
  assert.ok(r.pontuacao >= 30 + 20);
});

test('encontrado datado antes de se perder (folga de 2 dias) é penalizado', () => {
  const base = { categoria_id: 1, descricao: 'mochila Eastpak', cor: 'preto' };
  const p = item({ ...base, data_ocorrencia: '2026-10-10' });
  const antes = item({ ...base, tipo: 'encontrado', data_ocorrencia: '2026-10-01' });
  const folga = item({ ...base, tipo: 'encontrado', data_ocorrencia: '2026-10-08' });
  const rAntes = avaliar(p, antes), rFolga = avaliar(p, folga);
  assert.ok(rAntes.motivos.includes('Encontrado antes da data em que foi perdido'));
  assert.ok(!rFolga.motivos.includes('Encontrado antes da data em que foi perdido'));
  assert.ok(rFolga.motivos.includes('Datas próximas (até 3 dias)'));
  assert.equal(rFolga.pontuacao - rAntes.pontuacao, 26); // +6 em vez de -20
  // a ordem dos argumentos não interessa: o perdido é identificado pelo tipo
  assert.equal(avaliar(antes, p).pontuacao, rAntes.pontuacao);
});

test('tamanho diferente penaliza; "Não sei" é ignorado', () => {
  const p = item({ categoria_id: 2, tamanho: 'M', descricao: 'casaco' });
  const eL = item({ tipo: 'encontrado', categoria_id: 2, tamanho: 'L', descricao: 'casaco' });
  const eNs = item({ tipo: 'encontrado', categoria_id: 2, tamanho: 'Não sei', descricao: 'casaco' });
  assert.ok(avaliar(p, eL).motivos.includes('Tamanho diferente (M / L)'));
  assert.equal(avaliar(p, eNs).pontuacao - avaliar(p, eL).pontuacao, 10);
});

test('pontuação limitada entre 0 e 100', () => {
  const muito = 'casaco capuz fecho bolso forro logotipo manga gola';
  const p = item({ categoria_id: 2, cor: 'azul', tamanho: 'M', local_id: 1, descricao: muito + ' Nike' });
  const e = item({ tipo: 'encontrado', categoria_id: 2, cor: 'azul', tamanho: 'M', local_id: 1, descricao: muito + ' nike' });
  assert.equal(avaliar(p, e).pontuacao, 100);
  const nada = avaliar(item({ categoria_id: 1, tamanho: 'S', data_ocorrencia: '2026-10-10' }),
    item({ tipo: 'encontrado', categoria_id: 2, tamanho: 'XL', data_ocorrencia: '2026-01-01' }));
  assert.equal(nada.pontuacao, 0);
});

test('níveis: forte ≥60, possível 35–59, abaixo disso nada', () => {
  assert.equal(nivelDe(60), 'forte');
  assert.equal(nivelDe(59), 'possivel');
  assert.equal(nivelDe(35), 'possivel');
  assert.equal(nivelDe(34), null);
});

test('sugerir: só tipo oposto, ≥35, ordenado, no máximo 5', () => {
  const p = item({ tipo: 'perdido', categoria_id: 5, cor: 'azul', descricao: 'chaves com porta-chaves azul' });
  const candidatos = [
    item({ tipo: 'perdido', categoria_id: 5, cor: 'azul', descricao: 'chaves com porta-chaves azul' }), // mesmo tipo
    item({ tipo: 'encontrado', categoria_id: 5, cor: 'azul', descricao: 'Molho de chaves, porta-chaves azul' }),
    item({ tipo: 'encontrado', categoria_id: 5, descricao: 'chave pequena' }),
    item({ tipo: 'encontrado', categoria_id: 1, descricao: 'calculadora casio' }), // abaixo de 35
    ...Array.from({ length: 6 }, () => item({ tipo: 'encontrado', categoria_id: 5, cor: 'azul', descricao: 'objeto' }))
  ];
  const s = sugerir(p, candidatos);
  assert.equal(s.length, 5);
  assert.ok(s.every(x => x.item.tipo === 'encontrado' && x.pontuacao >= 35));
  for (let i = 1; i < s.length; i++) assert.ok(s[i - 1].pontuacao >= s[i].pontuacao);
  assert.equal(s[0].item.descricao, 'Molho de chaves, porta-chaves azul');
  assert.equal(s[0].nivel, 'forte');
  assert.ok(Array.isArray(s[0].motivos) && s[0].motivos.length > 0);
});

test('o caso 7 do seed (chaves) aparece em 1.º lugar entre vários encontrados', () => {
  const perdido = item({ tipo: 'perdido', categoria_id: 5, local_id: 2, titulo: 'Chaves com porta-chaves azul',
    descricao: 'Três chaves com um porta-chaves azul em forma de golfinho', data_ocorrencia: '2026-11-10' });
  const encontrados = [
    item({ tipo: 'encontrado', categoria_id: 9, cor: 'castanho', titulo: 'Óculos graduados', descricao: 'Armação tartaruga', data_ocorrencia: '2026-11-11' }),
    item({ tipo: 'encontrado', categoria_id: 4, cor: 'preto', titulo: 'Calculadora Casio fx-991', descricao: 'Calculadora científica', data_ocorrencia: '2026-11-09' }),
    item({ tipo: 'encontrado', categoria_id: 5, local_id: 2, cor: 'azul', titulo: 'Chaves', descricao: 'Molho de 3 chaves com golfinho azul', data_ocorrencia: '2026-11-11' })
  ];
  const s = sugerir(perdido, encontrados);
  assert.equal(s.length, 1);
  assert.equal(s[0].item.titulo, 'Chaves');
  assert.equal(s[0].nivel, 'forte');
});

test('aceita datas como Date ou texto com hora', () => {
  const p = item({ data_ocorrencia: new Date('2026-10-10T00:00:00Z') });
  const e = item({ tipo: 'encontrado', data_ocorrencia: '2026-10-11 10:00:00' });
  assert.ok(avaliar(p, e).motivos.includes('Datas próximas (até 3 dias)'));
});

test('o nome da categoria num título gerado ("Roupa Azul") não conta como palavra em comum', () => {
  const p = item({ categoria_id: 2, categoria: 'Roupa', titulo: 'Roupa Azul', descricao: 'casaco com capuz' });
  const e = item({ tipo: 'encontrado', categoria_id: 2, categoria: 'Roupa', titulo: 'Roupa Azul', descricao: 'casaco' });
  const r = avaliar(p, e);
  assert.ok(r.motivos.includes('Palavras: casaco'));
  // ...mas na descrição conta (ex.: categoria "Chaves" e "três chaves" na descrição; o motivo mostra a palavra como foi escrita)
  const pc = item({ categoria_id: 5, categoria: 'Chaves', titulo: 'Chaves', descricao: 'três chaves' });
  const ec = item({ tipo: 'encontrado', categoria_id: 5, categoria: 'Chaves', titulo: 'Chaves', descricao: 'molho de chaves' });
  assert.ok(avaliar(pc, ec).motivos.includes('Palavras: chaves'));
});
