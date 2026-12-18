// ===== DADOS GUARDADOS NO CELULAR =====
const CHAVE = 'controleGastos';

function carregar() {
  const salvo = localStorage.getItem(CHAVE);
  if (salvo) return JSON.parse(salvo);
  return {
    grupos: ['Michele', 'Marina', 'Fernando', 'Família'],
    categorias: ['Alimentação', 'Lazer', 'Transporte', 'Saúde', 'Casa', 'Outros'],
    gastos: []
  };
}

function guardar() {
  localStorage.setItem(CHAVE, JSON.stringify(dados));
}

let dados = carregar();
let fotoAtual = null; // imagem em base64

const $ = (id) => document.getElementById(id);

// ===== TROCA DE TELAS =====
function mostrarTela(id, titulo) {
  document.querySelectorAll('.tela').forEach(t => t.classList.remove('ativa'));
  $(id).classList.add('ativa');
  $('titulo').textContent = titulo;
}

function irParaGasto() { mostrarTela('telaGasto', 'Novo gasto'); }
function irParaConfig() { desenharConfig(); mostrarTela('telaConfig', 'Configurações'); }
function irParaRelatorios() { mostrarTela('telaRelatorios', 'Relatórios'); desenharRelatorio(); }

$('btnConfig').onclick = irParaConfig;
$('btnRelatorios').onclick = irParaRelatorios;
$('voltarConfig').onclick = irParaGasto;
$('voltarRel').onclick = irParaGasto;

// ===== PREENCHER AS LISTAS =====
function preencherListas() {
  const gSel = $('grupo').value;
  const cSel = $('categoria').value;
  $('grupo').innerHTML = dados.grupos.map(g => `<option>${g}</option>`).join('');
  $('categoria').innerHTML = dados.categorias.map(c => `<option>${c}</option>`).join('');
  if (dados.grupos.includes(gSel)) $('grupo').value = gSel;
  if (dados.categorias.includes(cSel)) $('categoria').value = cSel;
}

function hojeISO() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
}

// ===== FOTO DO COMPROVANTE =====
$('btnFoto').onclick = () => $('arquivoFoto').click();

$('arquivoFoto').onchange = (e) => {
  const arquivo = e.target.files[0];
  if (!arquivo) return;
  const leitor = new FileReader();
  leitor.onload = () => {
    fotoAtual = leitor.result;
    $('miniatura').src = fotoAtual;
    $('miniatura').style.display = 'block';
  };
  leitor.readAsDataURL(arquivo);
};

// ===== AVISO NA TELA =====
function avisar(texto, ok = true) {
  const a = $('aviso');
  a.textContent = texto;
  a.style.display = 'block';
  a.style.background = ok ? '#c8e6c9' : '#ffcdd2';
  setTimeout(() => { a.style.display = 'none'; }, 4000);
}

// ===== SALVAR GASTO =====
$('btnSalvar').onclick = () => {
  const valor = parseFloat($('valor').value);
  if (!valor || valor <= 0) { avisar('Informe um valor válido.', false); return; }
  if (!$('data').value) { avisar('Informe a data.', false); return; }

  dados.gastos.push({
    id: Date.now(),
    grupo: $('grupo').value,
    categoria: $('categoria').value,
    valor: valor,
    data: $('data').value,
    foto: fotoAtual
  });
  guardar();

  $('valor').value = '';
  fotoAtual = null;
  $('miniatura').style.display = 'none';
  $('arquivoFoto').value = '';
  avisar('Gasto salvo!');
};

// ===== CONFIGURAÇÕES: GRUPOS E CATEGORIAS =====
function desenharLista(chave, idDiv) {
  const div = $(idDiv);
  div.innerHTML = '';
  dados[chave].forEach((nome, i) => {
    const linha = document.createElement('div');
    linha.className = 'item';
    const span = document.createElement('span');
    span.textContent = nome;
    const acoes = document.createElement('div');

    const editar = document.createElement('button');
    editar.textContent = '✏️';
    editar.onclick = () => renomear(chave, i);

    const apagar = document.createElement('button');
    apagar.textContent = '🗑️';
    apagar.onclick = () => remover(chave, i);

    acoes.append(editar, apagar);
    linha.append(span, acoes);
    div.append(linha);
  });
}

function desenharConfig() {
  desenharLista('grupos', 'listaGrupos');
  desenharLista('categorias', 'listaCategorias');
}

function campoDoGasto(chave) {
  return chave === 'grupos' ? 'grupo' : 'categoria';
}

function renomear(chave, i) {
  const antigo = dados[chave][i];
  const novo = prompt('Novo nome:', antigo);
  if (!novo || !novo.trim() || novo.trim() === antigo) return;
  const nome = novo.trim();
  dados[chave][i] = nome;
  // atualiza também os gastos já registrados
  const campo = campoDoGasto(chave);
  dados.gastos.forEach(g => { if (g[campo] === antigo) g[campo] = nome; });
  guardar(); preencherListas(); desenharConfig();
}

function remover(chave, i) {
  const nome = dados[chave][i];
  const campo = campoDoGasto(chave);
  const emUso = dados.gastos.some(g => g[campo] === nome);
  const aviso = emUso
    ? `"${nome}" já tem gastos registrados. Eles continuam salvos, mas o nome some das listas. Apagar mesmo?`
    : `Apagar "${nome}"?`;
  if (!confirm(aviso)) return;
  dados[chave].splice(i, 1);
  guardar(); preencherListas(); desenharConfig();
}

function adicionar(chave) {
  const novo = prompt('Nome:');
  if (!novo || !novo.trim()) return;
  const nome = novo.trim();
  if (dados[chave].includes(nome)) { alert('Esse nome já existe.'); return; }
  dados[chave].push(nome);
  guardar(); preencherListas(); desenharConfig();
}

$('addGrupo').onclick = () => adicionar('grupos');
$('addCategoria').onclick = () => adicionar('categorias');

// ===== INÍCIO =====
$('data').value = hojeISO();
preencherListas();

// (A Parte 3 continua daqui: voz, relatórios e backup)

// ===== COMANDO DE VOZ =====
const Reconhecimento = window.SpeechRecognition || window.webkitSpeechRecognition;

function semAcento(t) {
  return t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function acharOpcao(lista, texto) {
  const t = semAcento(texto).trim();
  return lista.find(item => semAcento(item) === t)
      || lista.find(item => t.includes(semAcento(item)) || semAcento(item).includes(t));
}

const NUMEROS = { zero:0, um:1, uma:1, dois:2, duas:2, tres:3, quatro:4, cinco:5, seis:6, sete:7, oito:8, nove:9, dez:10,
  onze:11, doze:12, treze:13, quatorze:14, quinze:15, dezesseis:16, dezessete:17, dezoito:18, dezenove:19,
  vinte:20, trinta:30, quarenta:40, cinquenta:50, sessenta:60, setenta:70, oitenta:80, noventa:90,
  cem:100, cento:100, duzentos:200, trezentos:300, quatrocentos:400, quinhentos:500, seiscentos:600,
  setecentos:700, oitocentos:800, novecentos:900 };

function lerValor(texto) {
  let t = semAcento(texto).replace('reais', '').replace('real', '').trim();
  // número em dígitos, com vírgula ou ponto
  const m = t.match(/\d+([.,]\d+)?/);
  if (m) return parseFloat(m[0].replace(',', '.'));
  // número por extenso, ex.: cinquenta e cinco, cento e vinte
  let total = 0, achou = false;
  t.split(/\s+/).forEach(p => {
    if (p === 'mil') { total = (total || 1) * 1000; achou = true; }
    else if (NUMEROS[p] !== undefined) { total += NUMEROS[p]; achou = true; }
  });
  return achou ? total : null;
}

const MESES = { janeiro:1, fevereiro:2, marco:3, abril:4, maio:5, junho:6, julho:7, agosto:8,
  setembro:9, outubro:10, novembro:11, dezembro:12 };

function lerData(texto) {
  const t = semAcento(texto).trim();
  const hoje = new Date();
  const iso = (d) => { d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
  if (t.includes('hoje')) return iso(new Date());
  if (t.includes('anteontem')) { const d = new Date(); d.setDate(d.getDate() - 2); return iso(d); }
  if (t.includes('ontem')) { const d = new Date(); d.setDate(d.getDate() - 1); return iso(d); }
  // formato dia/mês ou dia/mês/ano
  let m = t.match(/(\d{1,2})[\/\-.](\d{1,2})(?:[\/\-.](\d{2,4}))?/);
  if (m) {
    let ano = m[3] ? parseInt(m[3]) : hoje.getFullYear();
    if (ano < 100) ano += 2000;
    return `${ano}-${String(m[2]).padStart(2, '0')}-${String(m[1]).padStart(2, '0')}`;
  }
  // formato "15 de março"
  m = t.match(/(\d{1,2})\s*(?:de\s+)?([a-z]+)(?:\s+de\s+(\d{4}))?/);
  if (m && MESES[m[2]]) {
    const ano = m[3] ? parseInt(m[3]) : hoje.getFullYear();
    return `${ano}-${String(MESES[m[2]]).padStart(2, '0')}-${String(m[1]).padStart(2, '0')}`;
  }
  return null;
}

function processarFala(fala) {
  const t = semAcento(fala);
  const chaves = ['grupo', 'categoria', 'valor', 'data'];
  // acha onde cada palavra-chave aparece na frase
  const posicoes = chaves
    .map(c => ({ c, i: t.indexOf(c) }))
    .filter(x => x.i >= 0)
    .sort((a, b) => a.i - b.i);

  if (posicoes.length === 0) {
    avisar('Não entendi. Diga por exemplo: categoria alimentação, grupo família, valor 50, data hoje.', false);
    return;
  }

  const feitos = [], falhas = [];
  posicoes.forEach((p, k) => {
    const inicio = p.i + p.c.length;
    const fim = k + 1 < posicoes.length ? posicoes[k + 1].i : t.length;
    const trecho = t.slice(inicio, fim).trim();
    if (p.c === 'grupo') {
      const r = acharOpcao(dados.grupos, trecho);
      if (r) { $('grupo').value = r; feitos.push('grupo'); } else falhas.push('grupo');
    } else if (p.c === 'categoria') {
      const r = acharOpcao(dados.categorias, trecho);
      if (r) { $('categoria').value = r; feitos.push('categoria'); } else falhas.push('categoria');
    } else if (p.c === 'valor') {
      const v = lerValor(trecho);
      if (v) { $('valor').value = v; feitos.push('valor'); } else falhas.push('valor');
    } else if (p.c === 'data') {
      const d = lerData(trecho);
      if (d) { $('data').value = d; feitos.push('data'); } else falhas.push('data');
    }
  });

  if (falhas.length) avisar('Não consegui entender: ' + falhas.join(', ') + '. Confira os campos.', false);
  else avisar('Preenchido: ' + feitos.join(', ') + '. Confira e toque em Salvar.');
}

$('btnVoz').onclick = () => {
  if (!Reconhecimento) { avisar('Este navegador não aceita comando de voz. Use o Chrome.', false); return; }
  const rec = new Reconhecimento();
  rec.lang = 'pt-BR';
  rec.interimResults = false;
  rec.onstart = () => { $('btnVoz').textContent = '🎤 Ouvindo...'; };
  rec.onend = () => { $('btnVoz').textContent = '🎤 Preencher por voz'; };
  rec.onerror = () => avisar('Não consegui ouvir. Verifique a permissão do microfone.', false);
  rec.onresult = (e) => processarFala(e.results[0][0].transcript);
  rec.start();
};

// ===== RELATÓRIOS =====
const CORES = ['#2e7d32', '#1565c0', '#f9a825', '#c62828', '#6a1b9a', '#00838f', '#ef6c00', '#5d4037', '#455a64'];
let periodo = 'mes';
let visao = 'categoria';

function intervaloPeriodo() {
  const hoje = new Date();
  const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
  if (periodo === 'mes') return [iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1)), iso(new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0))];
  if (periodo === '3meses') return [iso(new Date(hoje.getFullYear(), hoje.getMonth() - 2, 1)), iso(new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0))];
  if (periodo === 'ano') return [`${hoje.getFullYear()}-01-01`, `${hoje.getFullYear()}-12-31`];
  return [$('dtIni').value || '0000-01-01', $('dtFim').value || '9999-12-31'];
}

function formatarReais(v) {
  return 'R$ ' + v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function desenharRelatorio() {
  const [ini, fim] = intervaloPeriodo();
  const gastos = dados.gastos.filter(g => g.data >= ini && g.data <= fim);
  const somas = {};
  gastos.forEach(g => { somas[g[visao]] = (somas[g[visao]] || 0) + g.valor; });
  const total = Object.values(somas).reduce((a, b) => a + b, 0);

  $('totalPeriodo').textContent = 'Total: ' + formatarReais(total);

  const canvas = $('pizza');
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const legenda = $('legenda');
  legenda.innerHTML = '';

  const itens = Object.entries(somas).sort((a, b) => b[1] - a[1]);
  if (total === 0) { legenda.textContent = 'Nenhum gasto neste período.'; return; }

  let ang = -Math.PI / 2;
  itens.forEach(([nome, valor], i) => {
    const fatia = (valor / total) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(150, 150);
    ctx.arc(150, 150, 140, ang, ang + fatia);
    ctx.closePath();
    ctx.fillStyle = CORES[i % CORES.length];
    ctx.fill();
    ang += fatia;

    const linha = document.createElement('div');
    const cor = document.createElement('span');
    cor.className = 'cor';
    cor.style.background = CORES[i % CORES.length];
    const pct = Math.round((valor / total) * 100);
    linha.append(cor, `${nome}: ${formatarReais(valor)} (${pct}%)`);
    legenda.append(linha);
  });
}

document.querySelectorAll('#chipsPeriodo .chip').forEach(chip => {
  chip.onclick = () => {
    document.querySelectorAll('#chipsPeriodo .chip').forEach(c => c.classList.remove('sel'));
    chip.classList.add('sel');
    periodo = chip.dataset.p;
    $('blocoCustom').style.display = periodo === 'custom' ? 'block' : 'none';
    desenharRelatorio();
  };
});

document.querySelectorAll('#chipsVisao .chip').forEach(chip => {
  chip.onclick = () => {
    document.querySelectorAll('#chipsVisao .chip').forEach(c => c.classList.remove('sel'));
    chip.classList.add('sel');
    visao = chip.dataset.v;
    desenharRelatorio();
  };
});

$('dtIni').onchange = desenharRelatorio;
$('dtFim').onchange = desenharRelatorio;

// ===== BACKUP =====
$('btnBackup').onclick = () => {
  const blob = new Blob([JSON.stringify(dados)], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'backup-gastos-' + hojeISO() + '.json';
  link.click();
  URL.revokeObjectURL(link.href);
};

$('btnRestaurar').onclick = () => $('arquivoBackup').click();

$('arquivoBackup').onchange = (e) => {
  const arquivo = e.target.files[0];
  if (!arquivo) return;
  const leitor = new FileReader();
  leitor.onload = () => {
    try {
      const lido = JSON.parse(leitor.result);
      if (!lido.grupos || !lido.categorias || !lido.gastos) throw new Error('formato');
      if (!confirm('Isso substitui todos os dados atuais pelos do backup. Continuar?')) return;
      dados = lido;
      guardar(); preencherListas(); desenharConfig();
      alert('Backup restaurado!');
    } catch (erro) {
      alert('Arquivo de backup inválido.');
    }
  };
  leitor.readAsText(arquivo);
};

// ===== SERVICE WORKER (para funcionar como app) =====
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js');
}
