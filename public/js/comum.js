// public/js/comum.js — funções partilhadas por todas as páginas (bloco D)
// Sem módulos: tudo fica global. Ordem nas páginas:
//   <script src="/vendor/lucide/lucide.min.js"></script>
//   <script src="/js/comum.js"></script>
//   <script> ... código da página ... </script>

// Ligação para o site da escola (rodapé). A CONFIRMAR com a escola: enquanto
// estiver vazia, o rodapé mostra só o nome da escola, sem ligação.
const URL_ESCOLA = '';
const NOME_ESCOLA = 'Escola Profissional Val do Rio';

// ---------- Sessão (token guardado no navegador) ----------
const Sessao = {
  obter() { try { return JSON.parse(localStorage.getItem('sessao')); } catch { return null; } },
  guardar(dados) { localStorage.setItem('sessao', JSON.stringify(dados)); },
  terminar() { localStorage.removeItem('sessao'); location.href = '/'; },
  ehStaff() { const s = this.obter(); return !!(s && s.utilizador && ['admin', 'funcionario'].includes(s.utilizador.tipo)); }
};

// ---------- Pedidos à API ----------
// Junta o token de sessão, converte objetos em JSON e trata os erros num só sítio.
// O erro lançado traz .estado (código HTTP) para a página poder distinguir 404, 409…
async function api(caminho, opcoes = {}) {
  const sessao = Sessao.obter();
  let corpo = opcoes.body;
  // Só objetos/arrays "simples" viram JSON. FormData, Blob, URLSearchParams,
  // ArrayBuffer… seguem tal como estão e o navegador escolhe o Content-Type.
  const proto = corpo && typeof corpo === 'object' ? Object.getPrototypeOf(corpo) : undefined;
  const ehJSON = Array.isArray(corpo) || proto === Object.prototype || proto === null;
  if (ehJSON) corpo = JSON.stringify(corpo);

  // Sem corpo ou com texto (JSON já feito) mantém-se o Content-Type JSON de sempre
  const cabecalhos = ehJSON || corpo == null || typeof corpo === 'string' ? { 'Content-Type': 'application/json' } : {};
  if (sessao && sessao.token) cabecalhos.Authorization = 'Bearer ' + sessao.token;

  let resposta;
  try {
    resposta = await fetch('/api' + caminho, { ...opcoes, body: corpo, headers: { ...cabecalhos, ...opcoes.headers } });
  } catch {
    const erro = new Error('Sem ligação ao servidor. Verifica a internet e tenta outra vez.');
    erro.estado = 0;
    throw erro;
  }
  const dados = await resposta.json().catch(() => ({}));
  // Token expirado ou inválido: esquece a sessão e redesenha o cabeçalho
  // (deixa de mostrar "Sair"/"Secretaria"). A página trata o erro como sempre.
  // (Não no /auth/: aí um 401 é só a palavra-passe errada.)
  if (resposta.status === 401 && sessao && sessao.token && !caminho.startsWith('/auth/')) {
    try { localStorage.removeItem('sessao'); } catch {}
    if (document.getElementById('topo')?.classList.contains('topo')) desenharTopo(desenharTopo.ultima);
  }
  if (!resposta.ok) {
    const erro = new Error(dados.erro || 'Ocorreu um erro. Tenta outra vez.');
    erro.estado = resposta.status;
    throw erro;
  }
  return dados;
}

// ---------- Utilitários ----------
// Converte texto em HTML seguro (evita XSS): escapa & < > " e ' para poder
// ser usado tanto dentro de elementos como dentro de atributos.
function seguro(texto) {
  return String(texto ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Datas em pt-PT: "10 nov." (com o ano só se não for o ano atual).
// Aceita "AAAA-MM-DD", "AAAA-MM-DD HH:MM:SS" (TIMESTAMP do Postgres) ou um ISO.
const MESES = ['jan.', 'fev.', 'mar.', 'abr.', 'mai.', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.'];
function dataPT(iso) {
  if (!iso) return '';
  const so = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/);
  // Só mostramos o dia, por isso usamos sempre o dia escrito no texto:
  // evita conversões de fuso e o Safari, que dá "Invalid Date" com
  // "2026-11-13 15:25:00" (espaço em vez de T).
  const data = so ? new Date(+so[1], +so[2] - 1, +so[3]) : new Date(iso);
  if (isNaN(data)) return '';
  const ano = data.getFullYear() !== new Date().getFullYear() ? ' ' + data.getFullYear() : '';
  return `${data.getDate()} ${MESES[data.getMonth()]}${ano}`;
}

// Código da etiqueta de achado: RC- + id com 4 dígitos (ex.: RC-0142)
function codigoAchado(id) { return 'RC-' + seguro(String(id ?? '').padStart(4, '0')); }

// ---------- Ícones (Lucide) ----------
// Gera o SVG logo aqui, sem esperar por lucide.createIcons(): os ícones
// aparecem ao mesmo tempo que o resto do HTML. aria-hidden porque são decorativos.
function icone(nome, classe = '') {
  const nomeSeguro = String(nome || 'package').replace(/[^a-z0-9-]/gi, '');
  const pascal = nomeSeguro.replace(/(^|-)([a-z0-9])/g, (_, __, c) => c.toUpperCase());
  const lib = window.lucide && window.lucide.icons;
  const no = lib && (lib[pascal] || lib.Package);
  if (!no) return `<i data-lucide="${nomeSeguro}" class="icone ${seguro(classe)}" aria-hidden="true"></i>`;
  const filhos = no.map(([tag, attrs]) =>
    `<${tag} ${Object.entries(attrs).map(([k, v]) => `${k}="${seguro(v)}"`).join(' ')}/>`).join('');
  return `<svg class="icone ${seguro(classe)}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${filhos}</svg>`;
}
// Compatibilidade: converte qualquer <i data-lucide> que ainda exista na página
function desenharIcones() { if (window.lucide) lucide.createIcons({ attrs: { 'aria-hidden': 'true', class: 'icone' } }); }

// ---------- Estados públicos (contrato §1) ----------
const ESTADOS = {
  perdido: {
    pendente:       ['pendente', 'Pendente'],
    encontrado:     ['encontrado', 'Encontrado · pronto a levantar'],
    devolvido:      ['entregue', 'Encontrado · entregue'],
    nao_encontrado: ['nao-encontrado', 'Não encontrado'],
    arquivado:      ['nao-encontrado', 'Arquivado']
  },
  encontrado: {
    a_entregar:   ['pendente', 'Por entregar na secretaria'],
    por_levantar: ['encontrado', 'Por levantar'],
    entregue:     ['entregue', 'Entregue'],
    arquivado:    ['nao-encontrado', 'Arquivado']
  },
  // Pedidos "Isto é meu!" e correspondências (usados na conta e na secretaria)
  reclamacao: {
    pendente:  ['pendente', 'Pendente'],
    aprovada:  ['encontrado', 'Aprovado · pronto a levantar'],
    rejeitada: ['nao-encontrado', 'Recusado'],
    entregue:  ['entregue', 'Entregue']
  },
  correspondencia: {
    confirmada: ['encontrado', 'Confirmada · por levantar'],
    entregue:   ['entregue', 'Entregue'],
    anulada:    ['nao-encontrado', 'Anulada']
  }
};
function badgeEstado(tipo, estado) {
  const [classe, texto] = (ESTADOS[tipo] && ESTADOS[tipo][estado]) || ['nao-encontrado', String(estado || '—').replace(/_/g, ' ')];
  const visto = classe === 'entregue' ? icone('check') : '';
  return `<span class="estado estado--${classe}">${visto}${seguro(texto)}</span>`;
}

// ---------- Etiqueta de achado (assinatura) ----------
// opcoes.grande = versão do ecrã de sucesso / balcão
function etiquetaAchado(item, opcoes = {}) {
  const codigo = codigoAchado(item.id);
  const data = dataPT(item.data_ocorrencia || item.criado_em);
  return `<span class="etiqueta-achado${opcoes.grande ? ' etiqueta-achado--grande' : ''}">` +
    `<span class="etiqueta-achado__furo" aria-hidden="true"></span>` +
    `<span class="etiqueta-achado__codigo"><span class="sr-only">Etiqueta </span>${codigo}</span>` +
    (data ? `<span class="etiqueta-achado__data"><span class="sr-only">, </span>${data}</span>` : '') +
    `</span>`;
}

// ---------- Cartão de um encontrado (galeria) ----------
function cartaoItem(item) {
  const titulo = seguro(item.titulo || item.categoria || 'Objeto');
  const semFoto = item.sensivel || !item.imagem_url;
  const foto = semFoto
    ? `<span class="cartao-item__sem-foto">${icone(item.icone || 'package')}${item.sensivel ? '<span class="cartao-item__aviso">Foto reservada para proteger o dono</span>' : ''}</span>`
    // alt="" porque o link já tem nome (o título no <h3>): não o lemos duas vezes
    : `<img src="${seguro(item.imagem_url)}" alt="" loading="lazy" decoding="async" data-icone="${seguro(item.icone || 'package')}">`;
  return `
    <a class="cartao-item" href="/item.html?id=${encodeURIComponent(item.id)}">
      <div class="cartao-item__foto">${foto}${etiquetaAchado(item)}</div>
      <div class="cartao-item__corpo">
        <h3 class="cartao-item__titulo">${titulo}</h3>
        <p class="cartao-item__meta">${icone('map-pin')}<span>${seguro(item.local || 'Local não indicado')}</span></p>
      </div>
    </a>`;
}
// Se uma foto falhar a carregar, troca-a pelo ícone da categoria (sem atributos onerror no HTML)
document.addEventListener('error', e => {
  const img = e.target;
  if (!(img instanceof HTMLImageElement) || !img.closest('.cartao-item__foto')) return;
  img.outerHTML = `<span class="cartao-item__sem-foto">${icone(img.dataset.icone || 'package')}</span>`;
}, true);

// ---------- Linha temporal ----------
// passos = [{ titulo, quando?, feito: bool, atual?: bool, conteudo?: html já seguro }]
function linhaTemporal(passos) {
  return `<ol class="linha-temporal">${passos.map(p => {
    const classe = p.atual ? 'is-atual' : (p.feito ? 'is-feito' : '');
    const estadoSr = p.atual ? ' (passo atual)' : (p.feito ? ' (concluído)' : '');
    return `<li class="linha-temporal__passo ${classe}"${p.atual ? ' aria-current="step"' : ''}>
      <span class="linha-temporal__no" aria-hidden="true"></span>
      <p class="linha-temporal__titulo">${seguro(p.titulo)}<span class="sr-only">${estadoSr}</span></p>
      ${p.quando ? `<p class="linha-temporal__quando">${seguro(p.quando)}</p>` : ''}
      ${p.conteudo ? `<div class="linha-temporal__conteudo">${p.conteudo}</div>` : ''}
    </li>`;
  }).join('')}</ol>`;
}

// ---------- Indicador de passos (formulários em vários passos) ----------
// passosIndicador(['Categoria', 'Descrição', 'Foto'], 1) → passo 2 de 3 ativo (índice a partir de 0)
// No telemóvel os nomes não cabem lado a lado: as barras ficam sem pontos nem nomes
// e aparece por cima uma só linha "Passo 2 de 3 · Descrição" (.passos__resumo).
function passosIndicador(nomes, atual) {
  const resumo = `Passo ${atual + 1} de ${nomes.length} · ${seguro(nomes[atual] || '')}`;
  return `<div class="passos-indicador">
    <p class="passos__resumo" aria-hidden="true">${resumo}</p>
    <ol class="passos" aria-label="Passo ${atual + 1} de ${nomes.length}">${nomes.map((nome, i) => {
    const classe = i === atual ? 'is-atual' : (i < atual ? 'is-feito' : '');
    return `<li class="passos__item ${classe}"${i === atual ? ' aria-current="step"' : ''}>
      <span class="passos__nome"><span class="passos__texto"><span class="passos__num">${i + 1}.</span> ${seguro(nome)}</span></span>
    </li>`;
  }).join('')}</ol>
  </div>`;
}

// ---------- Estados de carregamento / erro / vazio ----------
// estadoCarregamento(el) — numa .grelha-itens mostra cartões-esqueleto; noutro sítio, linhas.
function estadoCarregamento(el, opcoes = {}) {
  if (!el) return;
  const cartoes = opcoes.tipo ? opcoes.tipo === 'cartoes' : el.classList.contains('grelha-itens');
  const n = opcoes.quantidade || (cartoes ? 8 : 3);
  const bloco = cartoes
    ? '<div class="esqueleto-cartao" aria-hidden="true"><span class="esqueleto esqueleto--foto"></span><span class="esqueleto esqueleto--texto"></span><span class="esqueleto esqueleto--texto"></span></div>'
    : '<span class="esqueleto esqueleto--linha" aria-hidden="true"></span>';
  el.setAttribute('aria-busy', 'true');
  el.innerHTML = `<span class="sr-only" role="status">A carregar…</span>` + bloco.repeat(n);
}

// acao = { texto, aoClicar: função } ou { texto, href }
function htmlAcao(acao, classe = 'botao') {
  if (!acao) return '';
  const conteudo = (acao.icone ? icone(acao.icone) : '') + seguro(acao.texto);
  return acao.href
    ? `<a class="${classe}" href="${seguro(acao.href)}">${conteudo}</a>`
    : `<button type="button" class="${classe}" data-acao>${conteudo}</button>`;
}
function ligarAcao(el, acao) {
  if (acao && acao.aoClicar) el.querySelector('[data-acao]')?.addEventListener('click', acao.aoClicar);
}

// estadoErro(el, 'Não foi possível carregar os achados.', { texto: 'Tentar outra vez', aoClicar: carregar })
function estadoErro(el, mensagem, acao) {
  if (!el) return;
  el.removeAttribute('aria-busy');
  el.innerHTML = `
    <div class="estado-bloco estado-bloco--erro" role="alert">
      <span class="estado-bloco__icone">${icone('circle-alert')}</span>
      <p class="estado-bloco__titulo">Algo correu mal</p>
      <p class="estado-bloco__texto">${seguro(mensagem || 'Não foi possível carregar. Tenta outra vez.')}</p>
      ${htmlAcao(acao, 'botao botao--secundario')}
    </div>`;
  ligarAcao(el, acao);
}

// estadoVazio(el, { titulo, texto, acao?, icone? })
function estadoVazio(el, { titulo, texto, acao, icone: nomeIcone } = {}) {
  if (!el) return;
  el.removeAttribute('aria-busy');
  el.innerHTML = `
    <div class="estado-bloco">
      <span class="estado-bloco__icone">${icone(nomeIcone || 'search')}</span>
      <p class="estado-bloco__titulo">${seguro(titulo || 'Nada por aqui')}</p>
      ${texto ? `<p class="estado-bloco__texto">${seguro(texto)}</p>` : ''}
      ${htmlAcao(acao, 'botao botao--secundario')}
    </div>`;
  ligarAcao(el, acao);
}

// aviso(el, 'sucesso' | 'erro' | 'info', texto) — mensagem curta num contentor da página.
// Sem texto, limpa e esconde o contentor.
function aviso(el, tipo, texto) {
  if (!el) return;
  if (!texto) { el.innerHTML = ''; el.hidden = true; return; }
  const icones = { sucesso: 'circle-check', erro: 'circle-alert', info: 'info' };
  const t = icones[tipo] ? tipo : 'info';
  el.hidden = false;
  el.innerHTML = `<div class="mensagem mensagem--${t}" role="${t === 'erro' ? 'alert' : 'status'}">${icone(icones[t])}<span>${seguro(texto)}</span></div>`;
  return el.firstElementChild;
}

// ---------- Fotos: compressão no telemóvel antes de enviar ----------
// Lado maior ≤ 1600 px, JPEG 0.82. Redesenhar num canvas remove o EXIF
// (incluindo a localização GPS) e corrige a orientação da câmara.
const TIPOS_FOTO = ['image/jpeg', 'image/png', 'image/webp'];
async function comprimirImagem(file) {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const escala = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bmp.width * escala);
    canvas.height = Math.round(bmp.height * escala);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';                       // PNG transparente → fundo branco no JPEG
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    if (bmp.close) bmp.close();
    const blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', 0.82));
    if (!blob) throw new Error('toBlob');
    // Um File (que também é um Blob) leva nome: o FormData envia-o como foto.jpg
    return typeof File === 'function' ? new File([blob], 'foto.jpg', { type: 'image/jpeg' }) : blob;
  } catch {
    if (TIPOS_FOTO.includes(file.type)) return file;  // não deu para descodificar, mas o servidor aceita
    throw new Error('Formato não suportado (usa JPG, PNG ou WebP).');
  }
}

// ---------- Campo de foto (câmara + ficheiro, pré-visualização, remover) ----------
// HTML: campoFoto({ obrigatoria: true, nome: 'imagem' })
// Depois: const foto = ligarCampoFoto(form); ... const ficheiro = await foto.obterFicheiro();
// Os inputs NÃO têm name: a página junta o ficheiro já comprimido ao FormData com
// fd.append(foto.nome, ficheiro). foto.validar() mostra o erro se for obrigatória e faltar.
let contadorCampoFoto = 0;
function campoFoto({ obrigatoria = false, nome = 'imagem', rotulo = 'Foto', ajuda } = {}) {
  const id = 'campo-foto-' + (++contadorCampoFoto);
  const textoAjuda = ajuda || 'JPG, PNG ou WebP. A foto é reduzida antes de ser enviada.';
  return `
    <div class="campo-foto" data-campo-foto data-nome="${seguro(nome)}" data-obrigatoria="${obrigatoria ? 'true' : 'false'}" role="group" aria-labelledby="${id}-rotulo" aria-describedby="${id}-ajuda ${id}-erro">
      <span class="campo__rotulo" id="${id}-rotulo">${seguro(rotulo)} <span class="${obrigatoria ? 'obrigatorio' : 'opcional'}">(${obrigatoria ? 'obrigatória' : 'opcional'})</span></span>
      <div class="campo-foto__zona">
        <div class="campo-foto__vazio" data-vazio>
          ${icone('camera')}
          <p class="campo-foto__titulo">${obrigatoria ? 'Tira uma foto do objeto' : 'Tens uma foto? Ajuda a reconhecer o objeto'}</p>
          <p class="campo__ajuda" id="${id}-ajuda">${seguro(textoAjuda)}</p>
          <div class="campo-foto__botoes">
            <label class="botao botao--secundario campo-foto__camara">${icone('camera')}Tirar foto
              <input type="file" class="sr-only" accept="image/*" capture="environment" data-entrada>
            </label>
            <label class="botao botao--secundario">${icone('image-up')}Escolher ficheiro
              <input type="file" class="sr-only" accept="image/jpeg,image/png,image/webp,image/*" data-entrada>
            </label>
          </div>
        </div>
        <div class="campo-foto__previa" data-previa hidden>
          <img alt="Pré-visualização da foto escolhida" data-imagem>
          <div class="campo-foto__info">
            <span data-info aria-live="polite"></span>
            <button type="button" class="botao botao--texto botao--perigo" data-remover>${icone('trash-2')}Remover foto</button>
          </div>
        </div>
      </div>
      <p class="campo__erro" id="${id}-erro" data-erro aria-live="polite"></p>
    </div>`;
}

function ligarCampoFoto(raiz) {
  const campo = raiz && raiz.matches && raiz.matches('[data-campo-foto]') ? raiz : raiz && raiz.querySelector('[data-campo-foto]');
  if (!campo) throw new Error('ligarCampoFoto: não encontrei o campo de foto.');
  const obrigatoria = campo.dataset.obrigatoria === 'true';
  const vazio = campo.querySelector('[data-vazio]');
  const previa = campo.querySelector('[data-previa]');
  const imagem = campo.querySelector('[data-imagem]');
  const info = campo.querySelector('[data-info]');
  const erro = campo.querySelector('[data-erro]');
  const zona = campo.querySelector('.campo-foto__zona');
  let pronto = null;        // Promise<Blob> da foto escolhida (comprimida)
  let urlPrevia = null;

  function mostrarErro(texto) {
    erro.innerHTML = texto ? icone('circle-alert') + seguro(texto) : '';
    campo.classList.toggle('campo-foto--erro', !!texto);
  }
  function limpar() {
    pronto = null;
    if (urlPrevia) URL.revokeObjectURL(urlPrevia);
    urlPrevia = null;
    imagem.removeAttribute('src');
    previa.hidden = true;
    vazio.hidden = false;
    campo.querySelectorAll('[data-entrada]').forEach(i => { i.value = ''; });
  }
  async function escolher(ficheiro) {
    if (!ficheiro) return;
    mostrarErro('');
    if (ficheiro.type && !ficheiro.type.startsWith('image/')) { mostrarErro('Escolhe uma imagem (JPG, PNG ou WebP).'); return; }
    vazio.hidden = true;
    previa.hidden = false;
    info.textContent = 'A preparar a foto…';
    const esta = pronto = comprimirImagem(ficheiro);
    try {
      const blob = await esta;
      // Se entretanto escolheram outra foto (ou removeram), esta já não conta
      if (pronto !== esta) return;
      if (urlPrevia) URL.revokeObjectURL(urlPrevia);
      urlPrevia = URL.createObjectURL(blob);
      imagem.src = urlPrevia;
      info.textContent = `Foto pronta (${Math.max(1, Math.round(blob.size / 1024))} KB)`;
    } catch (e) {
      if (pronto !== esta) return;
      limpar();
      mostrarErro(e.message);
    }
  }

  campo.querySelectorAll('[data-entrada]').forEach(entrada =>
    entrada.addEventListener('change', () => escolher(entrada.files && entrada.files[0])));
  // Foca o primeiro input visível (no computador o botão da câmara está escondido)
  const focarEntrada = () => [...campo.querySelectorAll('[data-entrada]')]
    .find(i => i.closest('label').offsetParent !== null)?.focus();
  campo.querySelector('[data-remover]').addEventListener('click', () => { limpar(); focarEntrada(); });
  // Arrastar e largar (computador)
  zona.addEventListener('dragover', e => { e.preventDefault(); campo.classList.add('campo-foto--arrastar'); });
  zona.addEventListener('dragleave', () => campo.classList.remove('campo-foto--arrastar'));
  zona.addEventListener('drop', e => {
    e.preventDefault();
    campo.classList.remove('campo-foto--arrastar');
    escolher(e.dataTransfer.files && e.dataTransfer.files[0]);
  });

  return {
    nome: campo.dataset.nome || 'imagem',
    temFoto: () => !!pronto,
    // Devolve a foto comprimida, ou null se não houver nenhuma
    async obterFicheiro() {
      if (!pronto) return null;
      try { return await pronto; } catch { return null; }
    },
    // true se está tudo bem; se for obrigatória e faltar, mostra o erro e devolve false
    validar() {
      if (obrigatoria && !pronto) {
        mostrarErro('A foto é obrigatória.');
        if (vazio.hidden === false) focarEntrada();
        return false;
      }
      return true;
    },
    mostrarErro,
    limpar
  };
}

// ---------- Cabeçalho comum ----------
// paginaAtiva: 'achados' | 'reportar' | 'conta' | 'admin' | 'entrar'
function desenharTopo(paginaAtiva) {
  const nomesAntigos = { inicio: 'achados', publicar: 'reportar' };
  desenharTopo.ultima = paginaAtiva;
  const ativa = nomesAntigos[paginaAtiva] || paginaAtiva;
  const sessao = Sessao.obter();
  const staff = Sessao.ehStaff();
  const primeiroNome = sessao && sessao.utilizador && sessao.utilizador.nome ? sessao.utilizador.nome.split(' ')[0] : '';
  const atual = id => (id === ativa ? ' aria-current="page"' : '');

  const ligacoes = [
    ['achados', '/', 'Achados', 'search'],
    ...(sessao ? [['conta', '/conta.html', 'Os meus pedidos', 'list-checks']] : []),
    ...(staff ? [['admin', '/admin.html', 'Secretaria', 'clipboard-list']] : [])
  ];
  // Os dois botões principais, com o mesmo destaque: «Perdi» (verde) e «Achei» (azul-marinho).
  // No telemóvel pequeno mostram o rótulo curto; o aria-label diz sempre o nome completo.
  const botaoTopo = (href, id, classe, longo, curto) =>
    `<a class="botao botao--compacto ${classe} topo__cta" href="${href}"${atual(id)} aria-label="${longo}">` +
    `<span class="topo__cta-longo">${longo}</span><span class="topo__cta-curto" aria-hidden="true">${curto}</span></a>`;
  const cta = botaoTopo('/reportar.html', 'reportar', '', 'Perdi uma coisa', 'Perdi') +
              botaoTopo('/achei.html', 'achei', 'botao--azul', 'Achei uma coisa', 'Achei');

  let topo = document.getElementById('topo');
  if (!topo) {
    topo = document.createElement('header');
    topo.id = 'topo';
    document.body.prepend(topo);
  }
  topo.classList.add('topo');

  // Ligação "Saltar para o conteúdo": aponta para o <main> da página
  const principal = document.getElementById('conteudo') || document.querySelector('main');
  if (principal && !principal.id) principal.id = 'conteudo';
  if (principal && !document.querySelector('.saltar')) {
    principal.setAttribute('tabindex', '-1');
    document.body.insertAdjacentHTML('afterbegin', '<a class="saltar" href="#conteudo">Saltar para o conteúdo</a>');
  }

  topo.innerHTML = `
    <div class="contentor topo__barra">
      <a class="topo__marca" href="/" aria-label="Reencontrar, ${NOME_ESCOLA}: página inicial">
        <picture>
          <source media="(max-width: 599px)" srcset="/marca/simbolo-64.png" width="32" height="32">
          <img src="/marca/logo-horizontal.png" alt="" width="125" height="36">
        </picture>
        <span class="topo__divisoria" aria-hidden="true"></span>
        <span class="topo__nome">Reencontrar</span>
      </a>

      <nav class="topo__nav" aria-label="Principal">
        ${ligacoes.map(([id, url, nome]) => `<a href="${url}"${atual(id)}>${nome}</a>`).join('')}
        <span class="topo__acoes">
          ${cta}
          ${sessao
            ? `<button type="button" class="botao botao--compacto botao--secundario" data-sair title="Terminar a sessão de ${seguro(primeiroNome)}">Sair</button>`
            : `<a class="botao botao--compacto botao--secundario" href="/entrar.html"${atual('entrar')}>Entrar</a>`}
        </span>
      </nav>

      ${cta}
      <button type="button" class="botao botao--secundario botao--compacto botao--icone topo__menu-botao" aria-expanded="false" aria-controls="topo-painel" aria-label="Abrir menu">${icone('menu', 'topo__icone-abrir')}${icone('x', 'topo__icone-fechar')}</button>
    </div>
    <div class="topo__painel" id="topo-painel" hidden>
      <nav class="contentor" aria-label="Principal (telemóvel)">
        <ul>
          ${ligacoes.map(([id, url, nome, ic]) => `<li><a href="${url}"${atual(id)}>${icone(ic)}${nome}</a></li>`).join('')}
          <li><a href="/reportar.html"${atual('reportar')}>${icone('circle-plus')}Perdi uma coisa</a></li>
          <li><a href="/achei.html"${atual('achei')}>${icone('hand-helping')}Achei uma coisa</a></li>
        </ul>
        ${sessao
          ? `<p class="topo__utilizador">Sessão de ${seguro(primeiroNome)}</p><button type="button" class="topo__ligacao" data-sair>${icone('log-out')}Sair</button>`
          : `<ul><li><a href="/entrar.html"${atual('entrar')}>${icone('log-in')}Entrar</a></li></ul>`}
      </nav>
    </div>`;

  topo.querySelectorAll('[data-sair]').forEach(b => b.addEventListener('click', () => Sessao.terminar()));

  // Menu compacto (telemóvel): abre/fecha, Esc ou clicar fora fecha
  topo.querySelector('.topo__menu-botao').addEventListener('click', () => abrirMenuTopo(topo.querySelector('.topo__painel').hidden));
  if (!desenharTopo.ligado) {     // os ouvintes do documento só se ligam uma vez
    desenharTopo.ligado = true;
    document.addEventListener('keydown', e => {
      const painel = document.getElementById('topo-painel');
      if (e.key === 'Escape' && painel && !painel.hidden) { abrirMenuTopo(false); document.querySelector('.topo__menu-botao').focus(); }
    });
    document.addEventListener('click', e => {
      const painel = document.getElementById('topo-painel');
      if (painel && !painel.hidden && !e.target.closest('#topo')) abrirMenuTopo(false);
    });
  }
  desenharIcones();
}
function abrirMenuTopo(aberto) {
  const painel = document.getElementById('topo-painel');
  const botao = document.querySelector('.topo__menu-botao');
  if (!painel || !botao) return;
  painel.hidden = !aberto;
  botao.setAttribute('aria-expanded', String(aberto));
  botao.setAttribute('aria-label', aberto ? 'Fechar menu' : 'Abrir menu');   // o ícone troca por CSS (aria-expanded)
}

// ---------- Rodapé comum ----------
function desenharRodape() {
  let rodape = document.getElementById('rodape');
  if (!rodape) {
    rodape = document.createElement('footer');
    rodape.id = 'rodape';
    document.body.append(rodape);
  }
  rodape.classList.add('rodape');
  rodape.innerHTML = `
    <div class="contentor">
      <div class="rodape__grelha">
        <div>
          <p class="rodape__nome">Reencontrar</p>
          <p class="rodape__texto">Os achados e perdidos da ${NOME_ESCOLA}. Perdeste alguma coisa? Procura nos achados ou diz-nos o que perdeste.</p>
        </div>
        <nav aria-label="Rodapé">
          <p class="rodape__titulo">Reencontrar</p>
          <ul>
            <li><a href="/">Achados</a></li>
            <li><a href="/reportar.html">Perdi uma coisa</a></li>
            <li><a href="/achei.html">Achei uma coisa</a></li>
            <li><a href="/conta.html">Os meus pedidos</a></li>
          </ul>
        </nav>
        <div>
          <p class="rodape__titulo">Escola</p>
          <ul>
            <li>${URL_ESCOLA
              ? `<a href="${URL_ESCOLA}" target="_blank" rel="noopener">${NOME_ESCOLA}${icone('external-link', 'icone--pequeno')}<span class="sr-only"> (abre noutro separador)</span></a>`
              : `<span class="rodape__escola">${NOME_ESCOLA}</span>`}</li>
          </ul>
          <p class="rodape__texto pequeno">Levanta os teus objetos na secretaria da escola.</p>
        </div>
      </div>
      <div class="rodape__base">
        <span>${NOME_ESCOLA}</span>
        <span>PAP 2026 · TISO24</span>
      </div>
    </div>`;
}
