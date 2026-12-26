const $=i=>document.getElementById(i),CH='controleGastos';
let dados,foto=null,editId=null,hArq=null,pend=false,per='3',vis='categoria',modo='mensal';
const ym=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');
const reais=v=>'R$ '+v.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
const hojeISO=()=>{const d=new Date();d.setMinutes(d.getMinutes()-d.getTimezoneOffset());return d.toISOString().slice(0,10)};

// ===== armazenamento (IndexedDB, bem maior que o anterior) =====
const idb=new Promise((ok,er)=>{const r=indexedDB.open('gastos',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>ok(r.result);r.onerror=er});
const kv=async(m,k,v)=>{const d=await idb;return new Promise((ok,er)=>{const s=d.transaction('kv',m==='get'?'readonly':'readwrite').objectStore('kv');const q=m==='get'?s.get(k):s.put(v,k);q.onsuccess=()=>ok(q.result);q.onerror=er})};
async function guardar(){await kv('put','dados',dados)}

function avisar(t,ok=true){const a=$('aviso');a.textContent=t;a.style.display='block';a.style.background=ok?'#c8e6c9':'#ffcdd2';setTimeout(()=>a.style.display='none',5000)}
function baixar(b,n){const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=n;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}

// ===== telas =====
const tela=(id,t)=>{document.querySelectorAll('.tela').forEach(s=>s.classList.remove('ativa'));$(id).classList.add('ativa');document.querySelectorAll('#menu button').forEach(b=>b.classList.toggle('on',b.dataset.t===id))};
function limpar(){editId=null;foto=null;$('valor').value='';$('data').value=$('dpag').value=hojeISO();$('npar').value=1;$('parcs').innerHTML='';$('coment').value='';audio=null;mostrarAudio();dpagT=false;$('miniatura').style.display=$('bDelFoto').style.display='none';$('bSalvar').textContent='Salvar gasto';$('bCancel').style.display='none'}
const irGasto=()=>{if(editId)limpar();tela('telaGasto','Novo gasto')};
$('bNovo').onclick=irGasto;$('bMetas').onclick=()=>tela('telaMetas','Metas');
$('bCancel').onclick=irGasto;
$('bEd').onclick=()=>{listaEd();tela('telaEd','Editar registros')};
$('bCfg').onclick=()=>{cfg();tela('telaCfg','Configurações')};
$('bCsv').onclick=()=>{if(!$('cDe').value)$('cDe').value=new Date().getFullYear()+'-01';if(!$('cAte').value)$('cAte').value=ym(new Date());tela('telaCsv','Exportar / Importar')};
$('bRel').onclick=()=>{filtro('fG','grupos');filtro('fC','categorias');filtro('fQ','quem');if(!$('bDe').value)defN(6);tela('telaRel','Gráficos');pizza();barras()};

function listas(){const g=$('grupo').value,c=$('categoria').value;
 $('grupo').innerHTML=dados.grupos.map(x=>`<option>${x}</option>`).join('');
 if(dados.grupos.includes(g))$('grupo').value=g;
 const G=$('grupo').value,cs=dados.categorias.filter(x=>{const m=(dados.catG||{})[x]||[];return !m.length||m.includes(G)});
 $('categoria').innerHTML=cs.map(x=>`<option>${x}</option>`).join('');if(cs.includes(c))$('categoria').value=c}
$('grupo').onchange=listas;

// ===== foto (câmera na hora ou galeria, reduzida para economizar espaço) =====
const mostrarFoto=()=>{$('miniatura').src=foto;$('miniatura').style.display=$('bDelFoto').style.display='block'};
function lerFoto(f){if(!f)return;const r=new FileReader();r.onload=()=>{const im=new Image();im.onload=()=>{const k=Math.min(1,1280/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=im.width*k;c.height=im.height*k;c.getContext('2d').drawImage(im,0,0,c.width,c.height);foto=c.toDataURL('image/jpeg',.7);mostrarFoto()};im.src=r.result};r.readAsDataURL(f)}
$('bCam').onclick=()=>$('inCam').click();$('bGal').onclick=()=>$('inGal').click();
$('inCam').onchange=e=>{lerFoto(e.target.files[0]);e.target.value=''};
$('inGal').onchange=e=>{lerFoto(e.target.files[0]);e.target.value=''};

// ===== salvar / editar =====
$('bSalvar').onclick=async()=>{const v=parseFloat($('valor').value);
 if(!v||v<=0)return avisar('Informe um valor válido.',false);if(!$('data').value)return avisar('Informe a data da compra.',false);const n=+$('npar').value,ds=n<2?[$('dpag').value]:[...$('parcs').querySelectorAll('input')].map(x=>x.value);if(ds.some(d=>!d))return avisar('Preencha as datas de pagamento.',false);const parcelas=partir(v,ds);
 const o=editId&&dados.gastos.find(g=>g.id===editId),r={id:editId||Date.now(),grupo:$('grupo').value,categoria:$('categoria').value,valor:v,data:$('data').value,foto,parcelas,coment:$('coment').value.trim(),audio,quem:o?o.quem:(dados.quem||'')};
 const ed=!!editId;if(ed)dados.gastos=dados.gastos.map(g=>g.id===editId?r:g);else dados.gastos.push(r);
 await guardar();limpar();avisar(ed?'Alterações salvas!':'Gasto salvo!');if(ed){listaEd();tela('telaEd','Editar registros')}};
function editar(g){editId=g.id;$('grupo').value=g.grupo;listas();if(![...$('categoria').options].some(o=>o.value===g.categoria))$('categoria').add(new Option(g.categoria));$('categoria').value=g.categoria;$('valor').value=g.valor;$('data').value=g.data;const pcs=pc(g);$('dpag').value=pcs[0].d;$('npar').value=pcs.length;parcs(pcs.map(p=>p.d));$('coment').value=g.coment||'';audio=g.audio||null;mostrarAudio();foto=g.foto||null;
 if(foto)mostrarFoto();else $('miniatura').style.display=$('bDelFoto').style.display='none';$('bSalvar').textContent='Salvar alterações';$('bCancel').style.display='block';tela('telaGasto','Editar gasto')}
function listaEd(){const d=$('listaEd');d.innerHTML=dados.gastos.length?'':'<p>Nenhum registro ainda.</p>';
 [...dados.gastos].sort((a,b)=>a.data<b.data?1:-1).forEach(g=>{const l=document.createElement('div');l.className='item';
  l.innerHTML=`<span>${g.data.split('-').reverse().join('/')}<br>${g.grupo} - ${g.categoria}<br><b>${reais(g.valor)}</b>${pc(g).length>1?' em '+pc(g).length+'X':''}${g.foto?' 📷':''}${g.audio?' 🎧':''}</span><span><button>✏️</button><button>🗑️</button></span>`;
  const [e,x]=l.querySelectorAll('button');e.onclick=()=>editar(g);
  x.onclick=async()=>{if(confirm('Apagar este registro?')){dados.gastos=dados.gastos.filter(k=>k.id!==g.id);await guardar();listaEd()}};d.append(l)})}

// ===== configurações: grupos e categorias =====
function cfg(){lista('grupos','lG','grupo');lista('categorias','lC','categoria');$('quem').value=dados.quem||'';temaUI()}
function lista(ch,id,campo){const d=$(id);d.innerHTML='';dados.catG=dados.catG||{};dados.gOcultos=dados.gOcultos||[];
 dados[ch].forEach((n,i)=>{
  if(ch==='categorias'){const gs=dados.catG[n]||[];if(gs.length&&gs.every(g=>dados.gOcultos.includes(g)))return}
  const l=document.createElement('div');l.className='item';l.innerHTML=`<span></span><span><button>✏️</button><button>🗑️</button></span>`;
  const t=l.firstChild;t.textContent=n;
  if(ch==='grupos'){const c=document.createElement('input');c.type='checkbox';c.title='Exibir as categorias deste grupo';c.checked=!dados.gOcultos.includes(n);c.style.cssText='width:auto;margin-right:8px';
   c.onchange=async()=>{dados.gOcultos=c.checked?dados.gOcultos.filter(x=>x!==n):[...dados.gOcultos,n];await guardar();cfg()};t.prepend(c)}
  else{const gs=dados.catG[n]||[];if(gs.length){const s=document.createElement('small');s.style.cssText='display:block;color:#9a9a9a';s.textContent=gs.join(', ');t.append(s)}}
  const [e,x]=l.querySelectorAll('button');
  e.onclick=ch==='categorias'?()=>abrirCat(n):async()=>{const v=(prompt('Novo nome:',n)||'').trim();if(!v||v===n)return;dados[ch][i]=v;dados.gastos.forEach(g=>{if(g[campo]===n)g[campo]=v});
   for(const k in dados.catG)dados.catG[k]=dados.catG[k].map(g=>g===n?v:g);dados.gOcultos=dados.gOcultos.map(g=>g===n?v:g);await guardar();listas();cfg()};
  x.onclick=async()=>{if(!confirm(dados.gastos.some(g=>g[campo]===n)?`"${n}" tem gastos registrados. Eles continuam salvos. Apagar mesmo?`:`Apagar "${n}"?`))return;dados[ch].splice(i,1);
   if(ch==='grupos'){for(const k in dados.catG)dados.catG[k]=dados.catG[k].filter(g=>g!==n);dados.gOcultos=dados.gOcultos.filter(g=>g!==n)}else delete dados.catG[n];await guardar();listas();cfg()};
  d.append(l)})}
async function add(ch){const v=(prompt('Nome:')||'').trim();if(!v)return;if(dados[ch].includes(v))return alert('Esse nome já existe.');dados[ch].push(v);await guardar();listas();cfg()}
$('aG').onclick=()=>add('grupos');$('aC').onclick=()=>abrirCat(null);

// ===== exportar CSV =====
$('bExp').onclick=async()=>{const a=$('cDe').value,b=$('cAte').value;if(!a||!b||a>b)return avisar('Confira o período.',false);
 const l=dados.gastos.filter(g=>g.data.slice(0,7)>=a&&g.data.slice(0,7)<=b).sort((x,y)=>x.data<y.data?-1:1);
 const sq={},cod={};[...dados.gastos].sort((x,y)=>x.data<y.data?-1:x.data>y.data?1:x.id-y.id).forEach(g=>{const y=g.data.slice(0,4);sq[y]=(sq[y]||0)+1;cod[g.id]=g.data.replace(/-/g,'')+'-'+String(sq[y]).padStart(3,'0')});
 const csv='\ufeffID;Data da compra;Datas dos pagamentos;Parcelas;Grupo;Categoria;Valor;Quem registra;Comentário\n'+l.map(g=>[cod[g.id],g.data,pc(g).map(p=>p.d).join('|'),pc(g).length,g.grupo,g.categoria,g.valor.toFixed(2).replace('.',','),(g.quem||dados.quem||'').replace(/;/g,','),(g.coment||'').replace(/[;\r\n]+/g,' ')].join(';')).join('\n');
 const blob=new Blob([csv],{type:'text/csv'}),nome=hojeISO()+'.csv';
 try{if(window.showSaveFilePicker){const h=await showSaveFilePicker({suggestedName:nome,types:[{description:'CSV',accept:{'text/csv':['.csv']}}]});const w=await h.createWritable();await w.write(blob);await w.close()}else baixar(blob,nome);avisar(`Exportados ${l.length} registros.`)}
 catch(e){if(e.name!=='AbortError'){baixar(blob,nome);avisar('Salvei na pasta Downloads.')}}};

// ===== relatórios: pizza =====
const COR=['#2e7d32','#1565c0','#f9a825','#c62828','#6a1b9a','#00838f','#ef6c00','#5d4037','#455a64'];
function pizza(){const h=new Date(),a=ym(h),y=h.getFullYear();
 const [i,f]=per==='ano'?[y+'-01',y+'-12']:per==='custom'?[$('dtIni').value||'0000-00',$('dtFim').value||'9999-99']:[ym(new Date(y,h.getMonth()-(+per)+1,1)),a];
 const s={},Q=marc('fQ'),tq=Q.length===quems().length;dados.gastos.forEach(g=>{const k=g.data.slice(0,7);if(k>=i&&k<=f&&(tq||Q.includes(qm(g))))s[g[vis]]=(s[g[vis]]||0)+g.valor});
 const tot=Object.values(s).reduce((p,q)=>p+q,0),x=$('pizza').getContext('2d'),L=$('legenda');
 x.clearRect(0,0,300,300);L.innerHTML='';$('totalPer').textContent='Total: '+reais(tot);if(!tot){L.textContent='Nenhum gasto neste período.';return}
 let ang=-Math.PI/2;Object.entries(s).sort((p,q)=>q[1]-p[1]).forEach(([n,v],k)=>{const fa=v/tot*2*Math.PI;
  x.beginPath();x.moveTo(150,150);x.arc(150,150,140,ang,ang+fa);x.fillStyle=COR[k%9];x.fill();ang+=fa;
  L.innerHTML+=`<div><span class="cor" style="background:${COR[k%9]}"></span>${n}: ${reais(v)} (${Math.round(v/tot*100)}%)</div>`})}

// ===== relatórios: barras por mês =====
function defN(n){const h=new Date();$('bAte').value=ym(h);$('bDe').value=ym(new Date(h.getFullYear(),h.getMonth()-n+1,1))}
function meses(){let [y,m]=$('bDe').value.split('-').map(Number);const fim=$('bAte').value,r=[];
 while(r.length<12){const k=y+'-'+String(m).padStart(2,'0');if(k>fim)break;r.push(k);if(++m>12){m=1;y++}}return r}
function filtro(id,ch){const d=$(id),ant=d.dataset.ok?[...d.querySelectorAll('input:not([data-t])')].filter(x=>!x.checked).map(x=>x.value):[];
 d.dataset.ok=1;d.innerHTML=`<summary>${ch==='grupos'?'Grupos':ch==='quem'?'Quem registra':'Categorias'}</summary><label><input type="checkbox" data-t="1"> Todos</label>`+(ch==='quem'?quems():dados[ch]).map(n=>`<label><input type="checkbox" value="${n}"> ${n}</label>`).join('');
 const c=[...d.querySelectorAll('input:not([data-t])')];c.forEach(x=>x.checked=!ant.includes(x.value));d.querySelector('[data-t]').checked=c.every(x=>x.checked);
 d.onchange=e=>{if(e.target.dataset.t)c.forEach(x=>x.checked=e.target.checked);else d.querySelector('[data-t]').checked=c.every(x=>x.checked);barras();pizza()}}
const marc=id=>[...$(id).querySelectorAll('input:not([data-t]):checked')].map(x=>x.value);
function barras(){const ms=meses(),G=marc('fG'),C=marc('fC'),Q=marc('fQ'),tq=Q.length===quems().length,tg=G.length===dados.grupos.length,tc=C.length===dados.categorias.length,s=ms.map(()=>0);
 dados.gastos.forEach(g=>{const i=ms.indexOf(g.data.slice(0,7));if(i>=0&&(tg||G.includes(g.grupo))&&(tc||C.includes(g.categoria))&&(tq||Q.includes(qm(g))))s[i]+=g.valor});
 if(modo==='acum')for(let i=1;i<s.length;i++)s[i]+=s[i-1];
 const c=$('barras'),x=c.getContext('2d'),W=c.width,H=c.height,mx=Math.max(...s,1),bw=(W-30)/Math.max(s.length,1);
 x.clearRect(0,0,W,H);x.font='11px Arial';x.textAlign='center';
 s.forEach((v,i)=>{const h=v/mx*(H-60),px=20+i*bw;x.fillStyle=cv('botao');x.fillRect(px+4,H-30-h,bw-8,h);x.fillStyle=cv('texto');x.fillText(Math.round(v),px+bw/2,H-34-h);x.fillText(ms[i].slice(5)+'/'+ms[i].slice(2,4),px+bw/2,H-12)});
 $('totBarras').textContent='Total: '+reais(s.length?(modo==='acum'?s[s.length-1]:s.reduce((p,q)=>p+q,0)):0)}
function chips(id,fn){document.querySelectorAll('#'+id+' .chip').forEach(c=>c.onclick=()=>{document.querySelectorAll('#'+id+' .chip').forEach(x=>x.classList.remove('sel'));c.classList.add('sel');fn(c.dataset.v)})}
chips('chPer',v=>{per=v;$('cust').style.display=v==='custom'?'block':'none';pizza()});
chips('chVis',v=>{vis=v;pizza()});
chips('chN',v=>{$('bCust').style.display=v==='custom'?'block':'none';if(v==='ano'){const y=new Date().getFullYear();$('bDe').value=y+'-01';$('bAte').value=y+'-12'}else if(v!=='custom')defN(+v);barras()});
chips('chModo',v=>{modo=v;barras()});
$('dtIni').onchange=$('dtFim').onchange=pizza;
$('bDe').onchange=$('bAte').onchange=()=>{const m=meses();if(m.length===12&&$('bAte').value>m[11])$('bDe').value=(()=>{let [y,n]=$('bAte').value.split('-').map(Number);n-=11;if(n<1){n+=12;y--}return y+'-'+String(n).padStart(2,'0')})();barras()};

$('bDelFoto').onclick=()=>{if(confirm('Deletar a imagem deste registro? Toque em Salvar para confirmar.')){foto=null;$('miniatura').style.display=$('bDelFoto').style.display='none'}};

// ===== importar CSV =====
const qm=g=>g.quem||'(sem nome)';
const quems=()=>[...new Set(dados.gastos.map(qm))];
function lerCsv(txt){const L=txt.replace(/^\ufeff/,'').split(/\r?\n/).filter(x=>x.trim());if(!L.length)return[];
 const sep=L[0].includes(';')?';':',',cel=l=>l.split(sep).map(x=>x.trim().replace(/^"|"$/g,''));
 let ix={data:0,grupo:1,categoria:2,valor:3,quem:4};
 const out=[];L.forEach(l=>{const c=cel(l),h=c.map(sa);if(h.some(x=>x.startsWith('data'))&&h.includes('valor')){ix={data:0,grupo:1,categoria:2,valor:3,quem:4};h.forEach((n,i)=>{if(n.startsWith('quem'))ix.quem=i;else if(n.startsWith('data da'))ix.data=i;else if(n.startsWith('datas'))ix.pag=i;else if(n.startsWith('coment'))ix.com=i;else if(n in ix)ix[n]=i});return}
  let d=c[ix.data]||'';const m=d.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);if(m)d=`${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`;
  let v=(c[ix.valor]||'').replace(/R\$|\s/g,'');v=parseFloat(v.includes(',')?v.replace(/\./g,'').replace(',','.'):v);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(d)||!v||!c[ix.grupo]||!c[ix.categoria])return;
  out.push({grupo:c[ix.grupo],categoria:c[ix.categoria],valor:v,data:d,quem:c[ix.quem]||'',coment:c[ix.com]||'',parcelas:(ds=>ds.length?partir(v,ds):undefined)((c[ix.pag]||'').split('|').filter(x=>/^\d{4}-\d{2}-\d{2}$/.test(x)))})});return out}
let modoImp='add';
$('bImp').onclick=()=>{modoImp='add';$('inCsv').click()};
$('bImpR').onclick=()=>{modoImp='redef';$('inCsv').click()};
$('inCsv').onchange=e=>{const f=e.target.files[0];e.target.value='';if(!f)return;const r=new FileReader();
 r.onload=async()=>{const novos=lerCsv(r.result);if(!novos.length)return avisar('Não encontrei registros válidos no arquivo.',false);
  const chave=g=>[g.data,g.grupo,g.categoria,g.valor.toFixed(2),qm(g)].join('|');
  if(modoImp==='redef'){if(!confirm(`Isso apaga os ${dados.gastos.length} registros atuais e as fotos, e usa os ${novos.length} do CSV. Continuar?`))return;dados.gastos=[]}
  const ja=new Set(dados.gastos.map(chave));let n=0,id=Date.now();
  novos.forEach(g=>{if(ja.has(chave(g)))return;['grupo','categoria'].forEach(c=>{const l=dados[c==='grupo'?'grupos':'categorias'];if(!l.includes(g[c]))l.push(g[c])});dados.gastos.push({...g,id:id++,foto:null});n++});
  await guardar();listas();avisar(`Importados ${n} registros.`+(novos.length>n?` ${novos.length-n} repetidos foram ignorados.`:''))};
 r.readAsText(f)};

// ===== backup completo =====
$('bBkp').onclick=async()=>{const b=new Blob([JSON.stringify(dados)],{type:'application/json'}),n='backup-gastos-'+hojeISO()+'.json';
 try{if(window.showSaveFilePicker){const h=await showSaveFilePicker({id:'backup',startIn:'documents',suggestedName:n,types:[{description:'Backup',accept:{'application/json':['.json']}}]});const w=await h.createWritable();await w.write(b);await w.close()}else baixar(b,n);avisar('Backup salvo.')}
 catch(e){if(e.name!=='AbortError'){baixar(b,n);avisar('Salvei na pasta Downloads.')}}};
$('bRes').onclick=()=>$('inBkp').click();
$('inBkp').onchange=e=>{const f=e.target.files[0];if(!f)return;const r=new FileReader();r.onload=async()=>{try{const l=JSON.parse(r.result);if(!l.grupos||!l.categorias||!l.gastos)throw 0;
 if(!confirm('Isso substitui todos os dados atuais pelos do backup. Continuar?'))return;dados=l;await guardar();listas();cfg();aplicaTema();alert('Backup restaurado!')}catch(x){alert('Arquivo de backup inválido.')}};r.readAsText(f);e.target.value=''};

// ===== comando de voz =====
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
const sa=t=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const acha=(l,t)=>{t=sa(t).trim();return l.find(i=>sa(i)===t)||l.find(i=>t.includes(sa(i))||sa(i).includes(t))};
const NUM={um:1,uma:1,dois:2,duas:2,tres:3,quatro:4,cinco:5,seis:6,sete:7,oito:8,nove:9,dez:10,onze:11,doze:12,treze:13,quatorze:14,quinze:15,dezesseis:16,dezessete:17,dezoito:18,dezenove:19,vinte:20,trinta:30,quarenta:40,cinquenta:50,sessenta:60,setenta:70,oitenta:80,noventa:90,cem:100,cento:100,duzentos:200,trezentos:300,quatrocentos:400,quinhentos:500,seiscentos:600,setecentos:700,oitocentos:800,novecentos:900};
function lerValor(t){t=sa(t);const m=t.match(/\d+([.,]\d+)?/);if(m)return parseFloat(m[0].replace(',','.'));let s=0,ok=0;t.split(/\s+/).forEach(p=>{if(p==='mil'){s=(s||1)*1000;ok=1}else if(NUM[p]){s+=NUM[p];ok=1}});return ok?s:null}
const MES={janeiro:1,fevereiro:2,marco:3,abril:4,maio:5,junho:6,julho:7,agosto:8,setembro:9,outubro:10,novembro:11,dezembro:12};
function lerData(t){t=sa(t);const dd=n=>{const d=new Date();d.setDate(d.getDate()-n);d.setMinutes(d.getMinutes()-d.getTimezoneOffset());return d.toISOString().slice(0,10)};
 if(t.includes('anteontem'))return dd(2);if(t.includes('ontem'))return dd(1);if(t.includes('hoje'))return dd(0);
 const a=new Date().getFullYear(),p=n=>String(n).padStart(2,'0');let m=t.match(/(\d{1,2})[\/\-.](\d{1,2})(?:[\/\-.](\d{2,4}))?/);
 if(m){let y=m[3]?+m[3]:a;if(y<100)y+=2000;return `${y}-${p(m[2])}-${p(m[1])}`}
 m=t.match(/(\d{1,2})\s*(?:de\s+)?([a-z]+)(?:\s+de\s+(\d{4}))?/);return m&&MES[m[2]]?`${m[3]||a}-${p(MES[m[2]])}-${p(m[1])}`:null}
function falar(f){const t=sa(f),ps=['grupo','categoria','valor','data'].map(c=>({c,i:t.indexOf(c)})).filter(x=>x.i>=0).sort((a,b)=>a.i-b.i);
 if(!ps.length)return avisar('Não entendi. Diga: categoria alimentação, grupo família, valor 50, data hoje.',false);
 const bad=[],res={};ps.forEach((p,k)=>{const s=t.slice(p.i+p.c.length,k+1<ps.length?ps[k+1].i:t.length).trim();
  const r=p.c==='grupo'?acha(dados.grupos,s):p.c==='categoria'?acha(dados.categorias,s):p.c==='valor'?lerValor(s):lerData(s);if(r)res[p.c]=r;else bad.push(p.c)});if(res.grupo){$('grupo').value=res.grupo;listas()}for(const k in res)if(k!=='grupo')$(k).value=res[k];if(res.data&&!dpagT){$('dpag').value=res.data;parcs()}
 avisar(bad.length?'Não entendi: '+bad.join(', ')+'. Confira os campos.':'Preenchido. Confira e toque em Salvar.',!bad.length)}
$('bVoz').onclick=()=>{if(!SR)return avisar('Este navegador não aceita voz. Use o Chrome.',false);const r=new SR();r.lang='pt-BR';
 r.onstart=()=>$('bVoz').textContent='🎤 Ouvindo...';r.onend=()=>$('bVoz').textContent='🎤 Preencher por voz';
 r.onerror=()=>avisar('Não consegui ouvir. Verifique a permissão do microfone.',false);r.onresult=e=>falar(e.results[0][0].transcript);r.start()};

// ===== tema e quem registra =====
const TEMA=[['topo','Barra superior'],['fundo','Fundo'],['ouro','Cor de destaque (linha, título e menu)'],['campo','Fundo dos campos'],['botao','Botões'],['txtb','Texto dos botões'],['texto','Texto']];
const TPAD={topo:'#000000',fundo:'#000000',ouro:'#d4af2d',campo:'#1c1c1c',botao:'#d4af2d',txtb:'#111111',texto:'#ffffff'};
const cv=n=>getComputedStyle(document.documentElement).getPropertyValue('--'+n).trim();
function aplicaTema(){const t={...TPAD,...(dados.tema||{})};for(const k in t)document.documentElement.style.setProperty('--'+k,t[k])}
function temaUI(){const b=$('temaBox');b.innerHTML='';TEMA.forEach(([k,n])=>{const l=document.createElement('label');l.textContent=n;const i=document.createElement('input');i.type='color';i.value=(dados.tema&&dados.tema[k])||TPAD[k];i.style.cssText='width:100%;height:44px';
 i.oninput=()=>{dados.tema={...(dados.tema||{}),[k]:i.value};aplicaTema()};i.onchange=guardar;l.append(i);b.append(l)})}
$('bTemaPad').onclick=async()=>{delete dados.tema;aplicaTema();temaUI();await guardar()};
$('quem').onchange=async()=>{dados.quem=$('quem').value.trim();await guardar()};

// ===== datas, parcelas e comentário =====
let audio=null,dpagT=false,grav=null,pedacos=[];
const pc=g=>g.parcelas||[{d:g.data,v:g.valor}];
const partir=(v,ds)=>{const n=ds.length,vp=Math.floor(v/n*100)/100;return ds.map((d,i)=>({d,v:i<n-1?vp:Math.round((v-vp*(n-1))*100)/100}))};
function somaMes(iso,k){let [y,m,d]=iso.split('-').map(Number);m+=k;y+=Math.floor((m-1)/12);m=(m-1)%12+1;return y+'-'+String(m).padStart(2,'0')+'-'+String(Math.min(d,new Date(y,m,0).getDate())).padStart(2,'0')}
function parcs(ds){const n=+$('npar').value,b=$('parcs');b.innerHTML='';if(n<2)return;
 for(let i=0;i<n;i++){const l=document.createElement('label');l.style.fontWeight='normal';l.textContent=`Pagamento da parcela ${i+1}/${n}`;const x=document.createElement('input');x.type='date';x.value=(ds&&ds[i])||somaMes($('dpag').value||hojeISO(),i);l.append(x);b.append(l)}}
$('npar').innerHTML=Array.from({length:24},(_,i)=>`<option value="${i+1}">${i+1}X</option>`).join('');
$('npar').onchange=()=>parcs();
$('dpag').onchange=()=>{dpagT=true;parcs()};
$('data').onchange=()=>{if(!dpagT){$('dpag').value=$('data').value;parcs()}};
function mostrarAudio(){const p=$('player');p.style.display=$('bDelAud').style.display=audio?'block':'none';if(audio)p.src=audio;else p.removeAttribute('src')}
$('bDelAud').onclick=()=>{audio=null;mostrarAudio()};
$('bDitar').onclick=()=>{if(!SR)return avisar('Este navegador não aceita ditado. Use o Chrome.',false);const r=new SR();r.lang='pt-BR';
 r.onstart=()=>$('bDitar').textContent='🎤 Ouvindo...';r.onend=()=>$('bDitar').textContent='🎤 Ditar texto';r.onerror=()=>avisar('Não consegui ouvir. Verifique o microfone.',false);
 r.onresult=e=>{$('coment').value=($('coment').value+' '+e.results[0][0].transcript).trim()};r.start()};
$('bGrav').onclick=async()=>{if(grav&&grav.state==='recording')return grav.stop();
 try{const s=await navigator.mediaDevices.getUserMedia({audio:true});pedacos=[];grav=new MediaRecorder(s);grav.ondataavailable=e=>pedacos.push(e.data);
  grav.onstop=()=>{s.getTracks().forEach(t=>t.stop());const rd=new FileReader();rd.onload=()=>{audio=rd.result;mostrarAudio()};rd.readAsDataURL(new Blob(pedacos,{type:grav.mimeType}));$('bGrav').textContent='⏺ Gravar áudio'};
  grav.start();$('bGrav').textContent='⏹ Parar gravação'}catch(e){avisar('Não consegui acessar o microfone.',false)}};

// ===== categorias e grupos =====
let mcAnt=null,nG=[];
function mcGrupos(sel){$('mcG').innerHTML='';[...dados.grupos,...nG].forEach(g=>{const l=document.createElement('label');l.style.fontWeight='normal';const c=document.createElement('input');c.type='checkbox';c.value=g;c.checked=sel.includes(g);c.style.cssText='width:auto;margin-right:8px';l.append(c,g);$('mcG').append(l)})}
const mcSel=()=>[...$('mcG').querySelectorAll('input:checked')].map(x=>x.value);
function abrirCat(nome){mcAnt=nome;nG=[];$('mcT').textContent=nome?'Editar categoria':'Nova categoria';$('mcN').value=nome||'';$('mcNG').value='';mcGrupos((nome&&(dados.catG||{})[nome])||[]);$('mCat').style.display='block'}
$('mcAdd').onclick=()=>{const v=$('mcNG').value.trim();if(!v)return;const s=mcSel();if(!dados.grupos.includes(v)&&!nG.includes(v))nG.push(v);if(!s.includes(v))s.push(v);$('mcNG').value='';mcGrupos(s)};
$('mcNo').onclick=()=>$('mCat').style.display='none';
$('mcOk').onclick=async()=>{const n=$('mcN').value.trim();if(!n)return avisar('Dê um nome à categoria.',false);
 if(n!==mcAnt&&dados.categorias.includes(n))return avisar('Essa categoria já existe.',false);
 const s=mcSel();nG.forEach(g=>{if(!dados.grupos.includes(g))dados.grupos.push(g)});dados.catG=dados.catG||{};
 if(mcAnt){const i=dados.categorias.indexOf(mcAnt);dados.categorias[i]=n;dados.gastos.forEach(g=>{if(g.categoria===mcAnt)g.categoria=n});delete dados.catG[mcAnt]}else dados.categorias.push(n);
 dados.catG[n]=s;$('mCat').style.display='none';await guardar();listas();cfg()};

// ===== limpar registros em massa =====
const MN=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
function infoL(){const n=+$('lQtd').value,a=$('lAno').value,c=dados.gastos.filter(g=>g.data.startsWith(a)&&+g.data.slice(5,7)<=n).length;$('lInfo').textContent=`Serão apagados ${c} registros, de janeiro a ${MN[n-1]} de ${a}, com as fotos.`}
function abrirLimpar(){const an=[...new Set(dados.gastos.map(g=>g.data.slice(0,4)))].sort();if(!an.length)return avisar('Não há registros.',false);
 $('lAno').innerHTML=an.map(a=>`<option>${a}</option>`).join('');$('lQtd').innerHTML=MN.map((m,i)=>`<option value="${i+1}">${i+1} ${i?'meses':'mês'}</option>`).join('');infoL();$('mLimp').style.display='block'}
$('lAno').onchange=$('lQtd').onchange=infoL;
$('lNo').onclick=()=>$('mLimp').style.display='none';
$('lOk').onclick=async()=>{const n=+$('lQtd').value,a=$('lAno').value,f=g=>g.data.startsWith(a)&&+g.data.slice(5,7)<=n,c=dados.gastos.filter(f).length;
 if(!c)return avisar('Nenhum registro nesse período.',false);if(!confirm(`Apagar ${c} registros? Não tem volta. Faça um backup antes.`))return;
 dados.gastos=dados.gastos.filter(g=>!f(g));await guardar();$('mLimp').style.display='none';listaEd();avisar(`${c} registros apagados.`)};

// ===== instruções =====
const INS={
telaGasto:['Novo gasto',[['🎤 Preencher por voz','fale os nomes dos campos e os valores, por exemplo: categoria alimentação, grupo família, valor 50, data hoje. Confira e toque em Salvar.'],['Grupo, Categoria e Valor','escolha nas listas e digite o valor total.'],['Data da compra e Data do pagamento','as duas começam em hoje; a do pagamento acompanha a da compra até você mudá-la.'],['Gasto parcelado','padrão 1X. Em 2X ou mais, aparecem as datas das parcelas, sugeridas mês a mês a partir da data do pagamento, e você pode mudar cada uma.'],['Comentário','texto livre. 🎤 Ditar texto transcreve a sua fala. ⏺ Gravar áudio grava a voz; toque de novo para parar. Apagar áudio remove a gravação.'],['📷 Tirar foto','abre a câmera para fotografar o comprovante ou a nota fiscal (opcional).'],['🖼️ Galeria','escolhe uma foto que já está no celular (opcional).'],['Salvar gasto','grava o registro. Na edição, o botão vira Salvar alterações.'],['Cancelar edição','aparece só ao editar e descarta as mudanças.'],['Deletar imagem','aparece quando a foto está no formulário. Remove só a foto; toque em Salvar para confirmar.'],['Menu','os botões abaixo da linha dourada trocam de tela: Novo Gasto, Configurações, Exportar/Importar, Editar Registros, Gráficos e Metas.']]],
telaEd:['Editar registros',[['Lista','mostra data, grupo, categoria e valor de cada gasto. O 📷 indica que há foto.'],['✏️','abre o registro no formulário para corrigir, inclusive para deletar a imagem. Depois toque em Salvar alterações.'],['🗑️','apaga o registro inteiro.'],['Limpar registros','apaga em massa: escolha o ano e quantos meses, a partir de janeiro, serão apagados. Pede confirmação.']]],
telaCsv:['Exportar / Importar',[['De e Até','mês e ano inicial e final do período.'],['Exportar CSV','cria uma planilha com os gastos do período. O nome do arquivo é a data de hoje (AAAA-MM-DD) e você escolhe a pasta. Inclui a coluna Quem registra.'],['Exportar backup','salva uma cópia completa, com as fotos, na pasta que você escolher. O Chrome tenta lembrar a última pasta.'],['Restaurar backup','troca todos os dados atuais pelos de um arquivo de backup. Use com cuidado.'],['Adicionar aos registros atuais','lê um CSV (por exemplo, vários empilhados) e acrescenta os registros novos, pulando os que já existem. Cria grupos e categorias que faltarem. CSV não leva fotos.'],['Redefinir tudo com o CSV','apaga todos os registros atuais, com as fotos, e usa só o CSV. Pede confirmação antes.']]],
telaCfg:['Configurações',[['Grupos','a caixa marcada exibe as categorias do grupo na lista de Categorias; desmarque para esconder. ✏️ renomeia e 🗑️ apaga (os gastos continuam salvos).'],['+ Adicionar Grupo','cria um novo grupo.'],['Categorias','mostram em cinza os grupos a que pertencem. ✏️ abre a janela para renomear, escolher os grupos ou criar um grupo novo. No Novo Gasto, ao escolher o grupo, só aparecem as categorias dele; categorias sem grupo aparecem sempre.'],['+ Adicionar Categoria','cria a categoria e já permite escolher os grupos.'],['Quem registra','seu nome. Ele vai em cada registro novo e na coluna Quem registra do CSV, para juntar planilhas de pessoas diferentes.'],['Tema','escolha as cores da barra superior, do fundo, do destaque dourado, dos campos, dos botões e dos textos. Restaurar cores padrão volta ao preto e dourado.']]],
telaMetas:['Metas',[['Metas','tela em construção: em breve você define tetos de gastos por grupo e categoria.']]],
telaRel:['Gráficos',[['Ano inteiro, 3, 6, 9, 12 meses e Personalizado','períodos da pizza e das barras, cada parte com os seus botões. Em Personalizado você escolhe De e Até.'],['Por categoria / Por grupo','muda o que a pizza mostra.'],['Grupos e Categorias','listas com marcas para filtrar o gráfico de barras. Todos marca ou desmarca tudo.'],['Barras: período','Ano inteiro mostra janeiro a dezembro; os meses contam até o mês atual; Personalizado aceita até 12 meses.'],['Mês a mês / Acumulado','barras do total de cada mês ou da soma ao longo do período.'],['Quem registra','filtro por pessoa, com os nomes da coluna Quem registra dos registros. Vale para a pizza e para as barras.']]]};
function instr(id){const[t,l]=INS[id];$('mTit').textContent='Instruções: '+t;$('mTxt').innerHTML=l.map(([b,x])=>`<p><b>${b}:</b> ${x}</p>`).join('');$('modal').style.display='block'}
$('mVolta').onclick=()=>$('modal').style.display='none';
document.querySelectorAll('.tela').forEach(s=>{const b=document.createElement('button');b.className='btn sec';b.textContent='ℹ️ Instruções';b.onclick=()=>instr(s.id);if(s.id==='telaEd'){const d=document.createElement('div');d.className='dois';const lb=document.createElement('button');lb.className='btn sec';lb.textContent='🧹 Limpar registros';lb.onclick=abrirLimpar;d.append(b,lb);s.prepend(d)}else if(s.id==='telaGasto')s.append(b);else s.prepend(b)});

// ===== início =====
(async()=>{dados=await kv('get','dados');
 if(!dados){const s=localStorage.getItem(CH);dados=s?JSON.parse(s):{grupos:['Michele','Marina','Fernando','Família'],categorias:['Alimentação','Lazer','Transporte','Saúde','Casa','Outros'],gastos:[]};await kv('put','dados',dados)}
 if(dados.temaV!==2){delete dados.tema;dados.temaV=2;await kv('put','dados',dados)}
 $('data').value=$('dpag').value=hojeISO();listas();aplicaTema();
 if(navigator.storage&&navigator.storage.persist)navigator.storage.persist();
})();
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
