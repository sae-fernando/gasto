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
