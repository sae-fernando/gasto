const $=i=>document.getElementById(i),CH='controleGastos';
let dados,foto=null,editId=null,hArq=null,pend=false,per='3',vis='categoria',modo='mensal';
const ym=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');
const reais=v=>'R$ '+v.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
const hojeISO=()=>{const d=new Date();d.setMinutes(d.getMinutes()-d.getTimezoneOffset());return d.toISOString().slice(0,10)};

// ===== armazenamento (IndexedDB, bem maior que o anterior) =====
const idb=new Promise((ok,er)=>{const r=indexedDB.open('gastos',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>ok(r.result);r.onerror=er});
const kv=async(m,k,v)=>{const d=await idb;return new Promise((ok,er)=>{const s=d.transaction('kv',m==='get'?'readonly':'readwrite').objectStore('kv');const q=m==='get'?s.get(k):s.put(v,k);q.onsuccess=()=>ok(q.result);q.onerror=er})};
const ordC=(a,b)=>a.localeCompare(b,'pt',{sensitivity:'base'});
function ordena(){dados.grupos.sort(ordC);dados.categorias.sort(ordC)}
async function guardar(){ordena();await kv('put','dados',dados)}

function avisar(t,ok=true){const a=$('aviso');a.textContent=t;a.style.display='block';a.style.background=ok?'#c8e6c9':'#ffcdd2';setTimeout(()=>a.style.display='none',5000)}
function baixar(b,n){const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=n;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}

// ===== telas =====
const tela=(id,t)=>{document.querySelectorAll('.tela').forEach(s=>s.classList.remove('ativa'));$(id).classList.add('ativa');$('menu').classList.remove('aberto');{const bt=document.querySelector('#menu button[data-t="'+id+'"]');$('sub').textContent=t==='Editar gasto'?t:(bt?bt.textContent:t)}window.scrollTo(0,0);document.querySelectorAll('#menu button').forEach(b=>b.classList.toggle('on',b.dataset.t===id))};
function limpar(){editId=null;foto=null;$('valor').value='';$('data').value=$('dpag').value=hojeISO();$('tU').checked=$('tP').checked=$('mT').checked=$('mP').checked=false;$('blocoP').style.display='none';$('npar').value=2;$('parcs').innerHTML='';$('coment').value='';audio=null;mostrarAudio();dpagT=false;$('miniatura').style.display=$('bDelFoto').style.display='none';$('bSalvar').textContent='Salvar gasto';$('bCancel').style.display='none'}
const irGasto=()=>{if(editId)limpar();tela('telaGasto','Novo gasto')};
$('bNovo').onclick=irGasto;$('bMenu').onclick=()=>$('menu').classList.toggle('aberto');$('bMetas').onclick=()=>{metasUI();tela('telaMetas','Metas')};$('bImpT').onclick=()=>tela('telaImp','Importar');$('bRec').onclick=()=>{recUI();tela('telaRec','Receitas')};
$('bCancel').onclick=irGasto;
$('bEd').onclick=()=>{filtrosEd();listaEd();tela('telaEd','Editar registros')};
$('bCfg').onclick=()=>{cfg();tela('telaCfg','Configurações')};
$('bCsv').onclick=()=>{if(!$('cDe').value)$('cDe').value=new Date().getFullYear()+'-01';if(!$('cAte').value)$('cAte').value=ym(new Date());tela('telaCsv','Exportar')};
$('bRel').onclick=()=>{filtro('fG','grupos');filtro('fC','categorias');filtro('fQ','quem');if(!$('bDe').value){$('bAte').value=ym(new Date());$('bDe').value=mk(ym(new Date()),-11)}tela('telaRel','Gráficos');pizza();barras();aplicaModoRec();fillMetas();metasGraf();filtro('gRXG','grupos',()=>desenhaG('gRX'));filtro('gRXC','categorias',()=>desenhaG('gRX'));filtro('gRMG','grupos',()=>desenhaG('gRM'));filtro('gRMC','categorias',()=>desenhaG('gRM'));['gRB','gRL','gBL','gRX','gRM'].forEach(desenhaG)};

function listas(){const g=$('grupo').value,c=$('categoria').value;
 $('grupo').innerHTML=dados.grupos.map(x=>`<option>${x}</option>`).join('');
 if(dados.grupos.includes(g))$('grupo').value=g;
 const G=$('grupo').value,cs=dados.categorias.filter(x=>{const m=(dados.catG||{})[x]||[];return !m.length||m.includes(G)});
 $('categoria').innerHTML=cs.map(x=>`<option>${x}</option>`).join('');if(cs.includes(c))$('categoria').value=c;$('semCfg').style.display=dados.grupos.length&&dados.categorias.length?'none':'block'}
$('grupo').onchange=listas;

// ===== foto (câmera na hora ou galeria, reduzida para economizar espaço) =====
const mostrarFoto=()=>{$('miniatura').src=foto;$('miniatura').style.display=$('bDelFoto').style.display='block'};
function lerFoto(f){if(!f)return;const r=new FileReader();r.onload=()=>{const im=new Image();im.onload=()=>{const k=Math.min(1,1280/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=im.width*k;c.height=im.height*k;c.getContext('2d').drawImage(im,0,0,c.width,c.height);foto=c.toDataURL('image/jpeg',.7);mostrarFoto()};im.src=r.result};r.readAsDataURL(f)}
$('bCam').onclick=()=>$('inCam').click();$('bGal').onclick=()=>$('inGal').click();
$('inCam').onchange=e=>{lerFoto(e.target.files[0]);e.target.value=''};
$('inGal').onchange=e=>{lerFoto(e.target.files[0]);e.target.value=''};

// ===== salvar / editar =====
$('bSalvar').onclick=async()=>{const v=parseFloat($('valor').value);
 if(!v||v<=0)return avisar('Informe um valor válido.',false);if(!$('data').value)return avisar('Informe a data da compra.',false);const n=nParc(),ds=n<2?[$('dpag').value]:[...$('parcs').querySelectorAll('input')].map(x=>x.value);if(ds.some(d=>!d))return avisar('Preencha as datas de pagamento.',false);let tot=v,parcelas;if(n>1&&$('mP').checked){tot=Math.round(v*n*100)/100;parcelas=ds.map(d=>({d,v}))}else parcelas=partir(v,ds);
 const o=editId&&dados.gastos.find(g=>g.id===editId),r={id:editId||Date.now(),grupo:$('grupo').value,categoria:$('categoria').value,valor:tot,data:$('data').value,foto,parcelas,mt:{g:metaPara('grupos',$('grupo').value,ds[0]),c:metaPara('categorias',$('categoria').value,ds[0])},coment:$('coment').value.trim(),audio,quem:o?o.quem:(dados.quem||'')};
 const ed=!!editId;if(ed)dados.gastos=dados.gastos.map(g=>g.id===editId?r:g);else dados.gastos.push(r);
 await guardar();limpar();if(ed)avisar('Alterações salvas!');else{const b=$('bSalvar');b.style.background='#2e7d32';b.style.color='#fff';b.textContent='Novo Gasto salvo!';setTimeout(()=>{b.style.background=b.style.color='';b.textContent='Salvar gasto'},3000)}if(ed){listaEd();tela('telaEd','Editar registros')}};
function editar(g){editId=g.id;$('grupo').value=g.grupo;listas();if(![...$('categoria').options].some(o=>o.value===g.categoria))$('categoria').add(new Option(g.categoria));$('categoria').value=g.categoria;$('valor').value=g.valor;$('data').value=g.data;const pcs=pc(g);$('dpag').value=pcs[0].d;$('tP').checked=pcs.length>1;$('tU').checked=pcs.length<2;$('mT').checked=pcs.length>1;$('mP').checked=false;if(pcs.length>1)$('npar').value=pcs.length;$('blocoP').style.display=pcs.length>1?'block':'none';parcs(pcs.map(p=>p.d));$('coment').value=g.coment||'';audio=g.audio||null;mostrarAudio();foto=g.foto||null;
 if(foto)mostrarFoto();else $('miniatura').style.display=$('bDelFoto').style.display='none';$('bSalvar').textContent='Salvar alterações';$('bCancel').style.display='block';tela('telaGasto','Editar gasto')}
function okF(id,ch,val){const m=marc(id);return m.length===LST[ch][1]().length||m.includes(val)}
function filtrosEd(){filtro('eG','grupos',listaEd);filtro('eC','categorias',listaEd);filtro('eA','anos',listaEd);filtro('eM','meses',listaEd)}
function listaEd(){const d=$('listaEd');d.innerHTML=dados.gastos.length?'':'<p>Nenhum registro ainda.</p>';
 dados.gastos.filter(g=>okF('eG','grupos',g.grupo)&&okF('eC','categorias',g.categoria)&&okF('eA','anos',g.data.slice(0,4))&&okF('eM','meses',g.data.slice(5,7))).sort((a,b)=>a.data<b.data?1:-1).forEach(g=>{const l=document.createElement('div');l.className='item';
  l.innerHTML=`<span>${g.data.split('-').reverse().join('/')}<br>${g.grupo} - ${g.categoria}<br><b>${reais(g.valor)}</b>${pc(g).length>1?' em '+pc(g).length+'X':''}${g.foto?' 📷':''}${g.audio?' 🎧':''}</span><span><button>✏️</button><button>🗑️</button></span>`;
  const [e,x]=l.querySelectorAll('button');e.onclick=()=>editar(g);
  x.onclick=async()=>{if(confirm('Apagar este registro?')){dados.gastos=dados.gastos.filter(k=>k.id!==g.id);await guardar();listaEd()}};d.append(l)})}

// ===== configurações: grupos e categorias =====
function cfg(){lista('grupos','lG','grupo');lista('categorias','lC','categoria');$('quem').value=dados.quem||'';modoRecUI();temaUI();$('gTodos').checked=dados.grupos.length>0&&(dados.gOcultos||[]).length===dados.grupos.length}
function lista(ch,id,campo){const d=$(id);d.innerHTML='';dados.catG=dados.catG||{};dados.gOcultos=dados.gOcultos||[];
 dados[ch].forEach((n,i)=>{
  if(ch==='categorias'&&dados.gOcultos.length){const gs=dados.catG[n]||[];if(!gs.some(g=>dados.gOcultos.includes(g)))return}
  const l=document.createElement('div');l.className='item';l.innerHTML=`<span></span><span><button>✏️</button><button>🗑️</button></span>`;
  const t=l.firstChild;t.textContent=n;
  if(ch==='grupos'){const c=document.createElement('input');c.type='checkbox';c.title='Mostrar só as categorias deste grupo';c.checked=dados.gOcultos.includes(n);c.style.cssText='width:auto;margin-right:8px';
   c.onchange=async()=>{dados.gOcultos=c.checked?[...dados.gOcultos,n]:dados.gOcultos.filter(x=>x!==n);await guardar();cfg()};t.prepend(c)}
  else{const gs=dados.catG[n]||[];if(gs.length){const s=document.createElement('small');s.style.cssText='display:block;color:#9a9a9a';s.textContent=gs.join(', ');t.append(s)}}
  const [e,x]=l.querySelectorAll('button');
  e.onclick=ch==='categorias'?()=>abrirCat(n):async()=>{const v=(prompt('Novo nome:',n)||'').trim();if(!v||v===n)return;dados[ch][i]=v;dados.gastos.forEach(g=>{if(g[campo]===n)g[campo]=v});if(dados.metas&&dados.metas[ch]&&dados.metas[ch][n]){dados.metas[ch][v]=dados.metas[ch][n];delete dados.metas[ch][n]}
   for(const k in dados.catG)dados.catG[k]=dados.catG[k].map(g=>g===n?v:g);dados.gOcultos=dados.gOcultos.map(g=>g===n?v:g);await guardar();listas();cfg()};
  x.onclick=async()=>{if(!confirm(dados.gastos.some(g=>g[campo]===n)?`"${n}" tem gastos registrados. Eles continuam salvos. Apagar mesmo?`:`Apagar "${n}"?`))return;dados[ch].splice(i,1);if(dados.metas&&dados.metas[ch])delete dados.metas[ch][n];
   if(ch==='grupos'){for(const k in dados.catG)dados.catG[k]=dados.catG[k].filter(g=>g!==n);dados.gOcultos=dados.gOcultos.filter(g=>g!==n)}else delete dados.catG[n];await guardar();listas();cfg()};
  d.append(l)})}
async function add(ch){const v=(prompt('Nome:')||'').trim();if(!v)return;if(dados[ch].includes(v))return alert('Esse nome já existe.');dados[ch].push(v);await guardar();listas();cfg()}
$('aG').onclick=()=>add('grupos');$('gTodos').onchange=async()=>{dados.gOcultos=$('gTodos').checked?[...dados.grupos]:[];await guardar();cfg()};$('aC').onclick=()=>abrirCat(null);

// ===== exportar CSV =====
$('bExp').onclick=async()=>{const a=$('cDe').value,b=$('cAte').value;if(!a||!b||a>b)return avisar('Confira o período.',false);
 const l=dados.gastos.filter(g=>g.data.slice(0,7)>=a&&g.data.slice(0,7)<=b).sort((x,y)=>x.data<y.data?-1:1);
 const sq={},cod={};[...dados.gastos].sort((x,y)=>x.data<y.data?-1:x.data>y.data?1:x.id-y.id).forEach(g=>{const y=g.data.slice(0,4);sq[y]=(sq[y]||0)+1;cod[g.id]=g.data.replace(/-/g,'')+'-'+String(sq[y]).padStart(3,'0')});
 const csv='\ufeffID;Data da compra;Datas dos pagamentos;Parcelas;Grupo;Categoria;Valor;Quem registra;Comentário;Grupos da categoria;Meta do grupo (R$);Tipo da meta do grupo;Meta da categoria (R$);Tipo da meta da categoria\n'+l.map(g=>[cod[g.id],g.data,pc(g).map(p=>p.d).join('|'),pc(g).length,g.grupo,g.categoria,g.valor.toFixed(2).replace('.',','),(g.quem||dados.quem||'').replace(/;/g,','),(g.coment||'').replace(/[;\r\n]+/g,' '),...mtCols(g)].join(';')).join('\n');
 const blob=new Blob([csv],{type:'text/csv'}),nome=hojeISO()+'.csv';
 try{if(window.showSaveFilePicker){const h=await showSaveFilePicker({suggestedName:nome,types:[{description:'CSV',accept:{'text/csv':['.csv']}}]});const w=await h.createWritable();await w.write(blob);await w.close()}else baixar(blob,nome);avisar(`Exportados ${l.length} registros.`)}
 catch(e){if(e.name!=='AbortError'){baixar(blob,nome);avisar('Salvei na pasta Downloads.')}}};

// ===== relatórios: pizza =====
const COR=['#d4af2d','#1565c0','#2e7d32','#c62828','#6a1b9a','#00838f','#ef6c00','#8d6e63','#90a4ae'];
let opP='tot';
function pizza(){const h=new Date(),a=ym(h),y=h.getFullYear();let i,f;
 if(per==='ano'){i=y+'-01';f=y+'-12'}else if(per==='custom'){i=$('dtIni').value||'0000-00';f=$('dtFim').value||'9999-99'}
 else{const n=+per;if(opP==='pas'){i=mk(a,1-n);f=a}else if(opP==='fut'){i=a;f=mk(a,n-1)}else{i=mk(a,-Math.floor((n-1)/2));f=mk(i,n-1)}}
 const hj=hojeISO(),s={},Q=marc('fQ'),tq=Q.length===quems().length;
 dados.gastos.forEach(g=>{if(!(tq||Q.includes(qm(g))))return;pc(g).forEach(p=>{const k=p.d.slice(0,7);if(k<i||k>f||(opP==='pas'&&p.d>hj)||(opP==='fut'&&p.d<=hj))return;s[g[vis]]=(s[g[vis]]||0)+p.v})});
 const tot=Object.values(s).reduce((p,q)=>p+q,0),x=$('pizza').getContext('2d'),L=$('legenda');
 x.clearRect(0,0,300,300);L.innerHTML='';$('totalPer').textContent='Total: '+reais(tot);if(!tot){L.textContent='Nenhum gasto neste período.';return}
 let ang=-Math.PI/2;Object.entries(s).sort((p,q)=>q[1]-p[1]).forEach(([n,v],k)=>{const fa=v/tot*2*Math.PI;
  x.beginPath();x.moveTo(150,150);x.arc(150,150,140,ang,ang+fa);x.fillStyle=COR[k%9];x.fill();ang+=fa;
  L.innerHTML+=`<div><span class="cor" style="background:${COR[k%9]}"></span>${n}: ${reais(v)} (${Math.round(v/tot*100)}%)</div>`})}

// ===== relatórios: barras por mês =====
const LST={grupos:['Grupos',()=>dados.grupos],categorias:['Categorias',()=>dados.categorias],quem:['Quem registra',()=>quems()],
 anos:['Anos',()=>[...new Set(dados.gastos.map(g=>g.data.slice(0,4)))].sort()],
 meses:['Meses',()=>MN.map((m,i)=>[String(i+1).padStart(2,'0'),m[0].toUpperCase()+m.slice(1)])]};
['b','l'].forEach(t=>{LST['ranos_'+t]=['Anos',()=>[...new Set((dados.receitas||[]).filter(r=>r.t===t).map(r=>r.d.slice(0,4)))].sort()];
 LST['rnomes_'+t]=['Nomes',()=>[...new Set((dados.receitas||[]).filter(r=>r.t===t).map(r=>r.nome||'(sem nome)'))].sort(ordC)]});
function filtro(id,ch,cb){const d=$(id),ant=d.dataset.ok?[...d.querySelectorAll('input:not([data-t])')].filter(x=>!x.checked).map(x=>x.value):[];
 d.dataset.ok=1;const [tit,fn]=LST[ch],it=fn().map(z=>Array.isArray(z)?z:[z,z]);
 d.innerHTML=`<summary>${tit}</summary><label><input type="checkbox" data-t="1"> Todos</label>`+it.map(([v,l])=>`<label><input type="checkbox" value="${v}"> ${l}</label>`).join('');
 const c=[...d.querySelectorAll('input:not([data-t])')];c.forEach(x=>x.checked=!ant.includes(x.value));d.querySelector('[data-t]').checked=c.every(x=>x.checked);
 d.onchange=e=>{if(e.target.dataset.t)c.forEach(x=>x.checked=e.target.checked);else d.querySelector('[data-t]').checked=c.every(x=>x.checked);(cb||(()=>{barras();pizza()}))()}}
const marc=id=>[...$(id).querySelectorAll('input:not([data-t]):checked')].map(x=>x.value);
let opB='tot',bL=12,bAno=false,bCus=false,bIni=null;
const mk=(k,d)=>{let[y,m]=k.split('-').map(Number);m+=d;y+=Math.floor((m-1)/12);m=((m-1)%12+12)%12+1;return y+'-'+String(m).padStart(2,'0')};
function linhaB(){const h=ym(new Date()),ks=dados.gastos.flatMap(g=>pc(g).map(p=>p.d.slice(0,7)));let a=ks.reduce((x,y)=>x<y?x:y,h),b=ks.reduce((x,y)=>x>y?x:y,h);
 if(opB==='pas')b=h;else if(opB==='fut')a=h;
 const r=[];for(let k=a;k<=b;k=mk(k,1))r.push(k);
 while(r.length<bL)opB==='pas'?r.unshift(mk(r[0],-1)):r.push(mk(r[r.length-1],1));return r}
function barras(){const h=ym(new Date()),hj=hojeISO(),y=h.slice(0,4);let T=linhaB(),L=bL,ini=0;
 if(bCus){const de=$('bDe').value,ate=$('bAte').value;T=[];for(let k=de;de&&ate&&k<=ate&&T.length<12;k=mk(k,1))T.push(k);L=T.length;$('bSl').disabled=true}
 else{$('bSl').disabled=false;const ih=T.indexOf(h);if(bIni===null)bIni=bAno?T.indexOf(y+'-01'):opB==='pas'?ih-L+1:opB==='fut'?ih:ih-Math.floor(L/2);
  bIni=Math.max(0,Math.min(bIni,T.length-L));ini=bIni;$('bSl').max=T.length-L;$('bSl').value=ini}
 const W=T.slice(ini,ini+L),G=marc('fG'),C=marc('fC'),Q=marc('fQ'),tg=G.length===dados.grupos.length,tc=C.length===dados.categorias.length,tq=Q.length===quems().length,s={};
 W.forEach(k=>s[k]=0);
 dados.gastos.forEach(g=>{if(!((tg||G.includes(g.grupo))&&(tc||C.includes(g.categoria))&&(tq||Q.includes(qm(g)))))return;pc(g).forEach(p=>{const k=p.d.slice(0,7);if(!(k in s)||(opB==='pas'&&p.d>hj)||(opB==='fut'&&p.d<=hj))return;s[k]+=p.v})});
 const v=W.map(k=>s[k]);if(modo==='acum')for(let i=1;i<v.length;i++)v[i]+=v[i-1];
 const c=$('barras'),x=c.getContext('2d'),CW=c.width,H=c.height,mx=Math.max(...v,1),bw=(CW-20)/Math.max(W.length,1),fm=n=>n>=1000?(n/1000).toFixed(1).replace('.',',')+'k':String(Math.round(n));
 x.clearRect(0,0,CW,H);x.textAlign='center';
 v.forEach((val,i)=>{const k=W[i],bh=val/mx*(H-75),px=10+i*bw;x.globalAlpha=k>h?.5:1;x.fillStyle=cv('botao');x.fillRect(px+3,H-40-bh,bw-6,bh);x.globalAlpha=1;
  x.fillStyle=cv('texto');x.font='10px Arial';x.fillText(fm(val),px+bw/2,H-44-bh);x.font='bold 12px Arial';x.fillText('JFMAMJJASOND'[+k.slice(5)-1],px+bw/2,H-24);x.font='10px Arial';x.fillText(k.slice(2,4),px+bw/2,H-10)});
 $('totBarras').textContent='Total: '+reais(modo==='acum'?(v[v.length-1]||0):v.reduce((p,q)=>p+q,0));
 $('bSlTxt').textContent=W.length?`${MN[+W[0].slice(5)-1].slice(0,3)}/${W[0].slice(2,4)} a ${MN[+W[W.length-1].slice(5)-1].slice(0,3)}/${W[W.length-1].slice(2,4)}`:''}
$('bSl').oninput=()=>{bIni=+$('bSl').value;barras()};
function chips(id,fn){document.querySelectorAll('#'+id+' .chip').forEach(c=>c.onclick=()=>{document.querySelectorAll('#'+id+' .chip').forEach(x=>x.classList.remove('sel'));c.classList.add('sel');fn(c.dataset.v)})}
$('pSl').oninput=()=>{per=$('pSl').value;$('pn').textContent=per;$('pCus').classList.remove('sel');$('cust').style.display='none';pizza()};
$('pCus').onclick=()=>{const on=per!=='custom';per=on?'custom':$('pSl').value;$('pCus').classList.toggle('sel',on);$('cust').style.display=on?'block':'none';pizza()};
chips('chVis',v=>{vis=v;pizza()});
$('bCusBtn').onclick=()=>{bCus=!bCus;$('bCusBtn').classList.toggle('sel',bCus);$('bCust').style.display=bCus?'block':'none';bIni=null;barras()};
chips('chOpcB',v=>{opB=v;bIni=null;barras()});
chips('chOpcP',v=>{opP=v;pizza()});
chips('chModo',v=>{modo=v;barras()});
$('dtIni').onchange=$('dtFim').onchange=pizza;
$('bDe').onchange=$('bAte').onchange=barras;

$('bDelFoto').onclick=()=>{if(confirm('Deletar a imagem deste registro? Toque em Salvar para confirmar.')){foto=null;$('miniatura').style.display=$('bDelFoto').style.display='none'}};

// ===== importar CSV =====
const qm=g=>g.quem||'(sem nome)';
const quems=()=>[...new Set(dados.gastos.map(qm))].sort(ordC);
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
 if(t.includes('amanha'))return dd(-1);if(t.includes('anteontem'))return dd(2);if(t.includes('ontem'))return dd(1);if(t.includes('hoje'))return dd(0);
 const a=new Date().getFullYear(),p=n=>String(n).padStart(2,'0');let m=t.match(/(\d{1,2})[\/\-.](\d{1,2})(?:[\/\-.](\d{2,4}))?/);
 if(m){let y=m[3]?+m[3]:a;if(y<100)y+=2000;return `${y}-${p(m[2])}-${p(m[1])}`}
 m=t.match(/(\d{1,2})\s*(?:de\s+)?([a-z]+)(?:\s+de\s+(\d{4}))?/);if(m&&MES[m[2]])return `${m[3]||a}-${p(MES[m[2]])}-${p(m[1])}`;m=t.match(/dia\s+(\d{1,2})/);if(m){const d=new Date();return somaMes(d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(+m[1]),/mes que vem|proximo mes/.test(t)?1:0)}return null}
function lerParc(s){let q=s.match(/(?:quantidade|numero) de parcelas\s*(?:de|e|em|igual a|sao)?\s*(\d+)/);if(q)return+q[1];for(const w in NUM){if(new RegExp('(?:quantidade|numero) de parcelas\\s*(?:de|e|em|igual a|sao)?\\s*'+w+'\\b').test(s))return NUM[w]}let m=s.match(/(\d+)\s*(x|vez|parcela)/)||s.match(/em\s+(\d+)/);if(m)return+m[1];for(const w in NUM){if(new RegExp('\\b'+w+'\\s*(x|vez|parcela)').test(s))return NUM[w]}return 0}
function falar(f){const t=sa(f),R={grupo:/grupo/,categoria:/categoria/,compra:/data da compra|data de compra|compra/,pag:/data do pagamento|data de pagamento|pagamento/,valor:/valor/,tipo:/unico|parcelad|a vista|quantidade de parcelas|numero de parcelas/},ps=[];
 for(const c in R){const m=t.match(R[c]);if(m)ps.push({c,i:m.index,l:m[0].length})}ps.sort((a,b)=>a.i-b.i);
 if(!ps.length)return avisar('Não entendi. Diga, nesta ordem: grupo, categoria, data da compra, data do pagamento, valor e único ou parcelado.',false);
 const res={},bad=[];ps.forEach((p,k)=>{const s=t.slice(p.i+(p.c==='tipo'?0:p.l),k+1<ps.length?ps[k+1].i:t.length).trim();
  const r=p.c==='grupo'?acha(dados.grupos,s):p.c==='categoria'?acha(dados.categorias,s):p.c==='valor'?lerValor(s):p.c==='tipo'?s:lerData(s);if(r)res[p.c]=r;else bad.push(p.c==='pag'?'data do pagamento':p.c==='compra'?'data da compra':p.c)});
 if(res.grupo){$('grupo').value=res.grupo;listas()}
 if(res.categoria){$('categoria').value=res.categoria;if($('categoria').value!==res.categoria)bad.push('categoria (não pertence ao grupo)')}
 if(res.compra){$('data').value=res.compra;if(!dpagT)$('dpag').value=res.compra}
 if(res.pag){$('dpag').value=res.pag;dpagT=true}
 if(res.valor)$('valor').value=res.valor;
 if(res.tipo){const s=res.tipo;if(/unico|a vista/.test(s)){$('tU').checked=true;$('tP').checked=false}
  else{$('tP').checked=true;$('tU').checked=false;const n=lerParc(s);if(n>1)$('npar').value=n;
   if(/cada parcela|valor da parcela|da parcela/.test(s)){$('mP').checked=true;$('mT').checked=false}else if(/total|a prazo/.test(s)){$('mT').checked=true;$('mP').checked=false}}}
 tipoUI();avisar(bad.length?'Não entendi: '+bad.join(', ')+'. Confira os campos.':'Preenchido. Confira e toque em Salvar.',!bad.length)}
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

// ===== tipo de gasto, parcelas e modo de receitas =====
const nParc=()=>$('tP').checked?+$('npar').value:1;
function tipoUI(){$('blocoP').style.display=$('tP').checked?'block':'none';parcs()}
$('tU').onchange=()=>{if($('tU').checked)$('tP').checked=false;tipoUI()};
$('tP').onchange=()=>{if($('tP').checked){$('tU').checked=false;if(+$('npar').value<2)$('npar').value=2}tipoUI()};
$('mT').onchange=()=>{if($('mT').checked)$('mP').checked=false;parcVals()};
$('mP').onchange=()=>{if($('mP').checked)$('mT').checked=false;parcVals()};
function aplicaModoRec(){const m=dados.modoRec||'a',s=(ids,v)=>ids.forEach(i=>$(i).style.display=v?'':'none');s(['hRB','gRB','rRB'],m!=='l');s(['hRL','gRL','rRL'],m!=='b');s(['hBL','gBL','rBL'],m==='a')}
function modoRecUI(){const m=dados.modoRec||'a';document.querySelectorAll('.mr').forEach(c=>c.checked=c.value===m)}
document.querySelectorAll('.mr').forEach(c=>c.onchange=async()=>{dados.modoRec=c.checked?c.value:(dados.modoRec||'a');modoRecUI();aplicaModoRec();await guardar()});

// ===== gráficos de receitas =====
const GR={};
function iniG(id,tipo){const e=GR[id]={tipo,op:'tot',L:12,cus:false,ini:null,modo:'mensal',src:'b',base:'grupos'},box=$(id);
 const ch=(k,l)=>`<div class="chips${k==='op'?' um':''}" data-k="${k}">${l.map(([v,t],i)=>`<button class="chip${i?'':' sel'}" data-v="${v}">${t}</button>`).join('')}</div>`;
 box.innerHTML=(tipo==='saldo'||tipo==='rmeta'?ch('src',[['b','Receitas Brutas'],['l','Receitas Líquidas']]):'')+(tipo==='rmeta'?ch('base',[['grupos','Metas de grupos'],['categorias','Metas de categorias']]):'')+ch('op',[['tot','Receitas Totais'],['fut','Receitas Futuras'],['pas','Receitas Passadas']])+`<label>Meses exibidos: <b class="gn">12</b></label><input type="range" class="gl" min="1" max="12" value="12" style="width:100%">`+(tipo==='bl'||tipo==='saldo'||tipo==='rmeta'?`<div class="chips"><button class="chip cb">Período personalizado</button></div><div class="cu" style="display:none"><label>De</label><input type="month" class="cd"><label>Até (máximo 12 meses)</label><input type="month" class="ca"></div>`:'')+ch('modo',[['mensal','Mês a mês'],['acum','Acumulado']])
  +(tipo==='saldo'||tipo==='rmeta'?`<details id="${id}G"></details><details id="${id}C"></details>`:'')
  +`<h3 class="gt"></h3><p class="gw" style="color:#ff5252;font-weight:bold;margin:4px 0"></p><canvas width="320" height="260"></canvas><input type="range" class="gs" min="0" max="0" value="0" style="width:100%;margin-top:8px"><p class="gx" style="text-align:center;font-size:13px;margin:0"></p>`;
 box.querySelectorAll('.chips[data-k]').forEach(c=>{const k=c.dataset.k;c.querySelectorAll('.chip').forEach(b=>b.onclick=()=>{c.querySelectorAll('.chip').forEach(z=>z.classList.remove('sel'));b.classList.add('sel');const v=b.dataset.v;
  e[k]=v;if(k==='op')e.ini=null;desenhaG(id)})});
 box.querySelector('.gs').oninput=ev=>{e.ini=+ev.target.value;desenhaG(id)};
 const gl=box.querySelector('.gl'),cb=box.querySelector('.cb');gl.oninput=()=>{e.L=+gl.value;box.querySelector('.gn').textContent=gl.value;e.ini=null;desenhaG(id)};
 if(cb){cb.onclick=()=>{e.cus=!e.cus;cb.classList.toggle('sel',e.cus);box.querySelector('.cu').style.display=e.cus?'block':'none';gl.disabled=e.cus;if(e.cus&&!box.querySelector('.cd').value){const hh=ym(new Date());box.querySelector('.ca').value=hh;box.querySelector('.cd').value=mk(hh,-5)}e.ini=null;desenhaG(id)};box.querySelectorAll('.cu input').forEach(z=>z.onchange=()=>desenhaG(id))}}
function desenhaG(id){const e=GR[id],box=$(id),h=ym(new Date()),hj=hojeISO(),y=h.slice(0,4),R=t=>(dados.receitas||[]).filter(r=>r.t===t).map(r=>({d:r.d,v:r.v}));
 let S1,S2=null;
 if(e.tipo==='b')S1=R('b');else if(e.tipo==='l')S1=R('l');else if(e.tipo==='bl'){S1=R('b');S2=R('l')}
 else{const G=marc(id+'G'),C=marc(id+'C'),tg=G.length===dados.grupos.length,tc=C.length===dados.categorias.length;S1=R(e.src);S2=[];
  dados.gastos.forEach(g=>{if((tg||G.includes(g.grupo))&&(tc||C.includes(g.categoria)))pc(g).forEach(p=>S2.push({d:p.d,v:p.v}))})}
 const ks=S1.concat(S2||[]).map(z=>z.d.slice(0,7));let a=ks.reduce((p,q)=>p<q?p:q,h),b=ks.reduce((p,q)=>p>q?p:q,h);
 if(e.op==='pas')b=h;else if(e.op==='fut')a=h;
 const T=[];let L=e.L;if(e.cus){const de=box.querySelector('.cd').value,ate=box.querySelector('.ca').value;for(let k=de;de&&ate&&k<=ate&&T.length<12;k=mk(k,1))T.push(k);if(!T.length)T.push(h);L=T.length}
 else{for(let k=a;k<=b;k=mk(k,1))T.push(k);while(T.length<L)e.op==='pas'?T.unshift(mk(T[0],-1)):T.push(mk(T[T.length-1],1))}
 if(e.tipo==='rmeta'){S2=metasMes(e.base,marc(id+(e.base==='grupos'?'G':'C')),T);$(id+'G').style.display=e.base==='grupos'?'':'none';$(id+'C').style.display=e.base==='categorias'?'':'none'}
 const ih=T.indexOf(h);if(e.ini===null)e.ini=e.op==='pas'?ih-L+1:e.op==='fut'?ih:ih-Math.floor(L/2);
 e.ini=e.cus?0:Math.max(0,Math.min(e.ini,T.length-L));const W=T.slice(e.ini,e.ini+L),sl=box.querySelector('.gs');sl.max=Math.max(0,T.length-L);sl.value=e.ini;sl.disabled=!!e.cus;
 const som=S=>{const m={};W.forEach(k=>m[k]=0);S.forEach(z=>{const k=z.d.slice(0,7);if(!(k in m)||(z.m?((e.op==='pas'&&k>h)||(e.op==='fut'&&k<h)):((e.op==='pas'&&z.d>hj)||(e.op==='fut'&&z.d<=hj))))return;m[k]+=z.v});return W.map(k=>m[k])};
 let v1=som(S1),v2=S2?som(S2):null;
 if(e.tipo==='saldo'||e.tipo==='rmeta'){v1=v1.map((v,i)=>v-v2[i]);v2=null}
 if(e.modo==='acum')for(let i=1;i<v1.length;i++){v1[i]+=v1[i-1];if(v2)v2[i]+=v2[i-1]}
 const c=box.querySelector('canvas'),x=c.getContext('2d'),CW=c.width,H=c.height,bw=(CW-20)/Math.max(W.length,1),topo=22;let base=H-40;
 const sd=e.tipo==='saldo'||e.tipo==='rmeta';const todos=v1.concat(v2||[]),mxp=Math.max(0,...todos),mnn=Math.min(0,...todos);if(mnn<0)base=H-58;const esc=(base-topo)/((mxp-mnn)||1),zero=topo+mxp*esc;
 const fm=n=>Math.abs(n)>=1000?(n/1000).toFixed(1).replace('.',',')+'k':String(Math.round(n)),ouro=cv('ouro'),bt=cv('botao');
 x.clearRect(0,0,CW,H);x.textAlign='center';
 W.forEach((k,i)=>{const fut=k>h,px=10+i*bw,w=bw-6;
  const cor=(v,n)=>{if(e.tipo==='bl'&&v2[i]>v1[i])return n===1?'#e53935':'#8e1b1b';if(sd)return v>=0?(fut?'#9a9a9a':'#2e7d32'):(fut?'#5a5a5a':'#c62828');if(e.tipo==='bl')return n===1?(fut?'#9a9a9a':ouro):(fut?'#5a5a5a':'#8a6d1a');return bt};
  const bar=(v,n)=>{const hv=v*esc;x.globalAlpha=(e.tipo==='b'||e.tipo==='l')&&fut?.5:1;x.fillStyle=cor(v,n);x.fillRect(px+3,zero-hv,w,hv);x.globalAlpha=1;return hv};
  const h1=bar(v1[i],1);let h2=0;if(v2)h2=bar(v2[i],2);
  x.fillStyle=cv('texto');x.font='10px Arial';x.fillText(fm(v1[i]),px+bw/2,v1[i]>=0?zero-h1-4:zero-h1+11);
  if(v2){if(Math.abs(h2)>14){x.fillStyle='#111';x.fillText(fm(v2[i]),px+bw/2,zero-h2+11)}else{x.fillStyle=cv('texto');x.fillText(fm(v2[i]),px+bw/2,zero-h2-14)}}
  x.fillStyle=cv('texto');x.font='bold 12px Arial';x.fillText('JFMAMJJASOND'[+k.slice(5)-1],px+bw/2,H-24);x.font='10px Arial';x.fillText(k.slice(2,4),px+bw/2,H-10)});
 if(sd){x.strokeStyle=cv('texto');x.globalAlpha=.4;x.beginPath();x.moveTo(10,zero);x.lineTo(CW-10,zero);x.stroke();x.globalAlpha=1}
 const f=q=>e.modo==='acum'?(q[q.length-1]||0):q.reduce((p,r)=>p+r,0);
 const gt=box.querySelector('.gt');
 if(e.tipo==='bl')gt.innerHTML=`<span class="cor" style="background:${ouro}"></span>Brutas: ${reais(f(v1))}<br><span class="cor" style="background:#8a6d1a"></span>Líquidas: ${reais(f(v2))}`;else gt.textContent=(sd?'Saldo: ':'Total: ')+reais(f(v1));
 box.querySelector('.gw').textContent=e.tipo==='bl'&&v1.some((v,i)=>v2[i]>v)?'Atenção, receita líquida maior que bruta':'';
 box.querySelector('.gx').textContent=`${MN[+W[0].slice(5)-1].slice(0,3)}/${W[0].slice(2,4)} a ${MN[+W[W.length-1].slice(5)-1].slice(0,3)}/${W[W.length-1].slice(2,4)}`}
iniG('gRB','b');iniG('gRL','l');iniG('gBL','bl');iniG('gRX','saldo');iniG('gRM','rmeta');

// ===== receitas =====
const RT={b:'Receitas Brutas',l:'Receitas Líquidas'};
let recSel={b:{a:null,m:null},l:{a:null,m:null}},recEd=null,recTipo='b';
function recDatas(){const n=+$('mrN2').value,bx=$('mrDatas'),ant=[...bx.querySelectorAll('input')].map(i=>i.value);bx.innerHTML='';$('mrNn').textContent=n;
 for(let i=0;i<n;i++){const l=document.createElement('label');l.style.fontWeight='normal';l.textContent=`Recebimento ${i+1}/${n}`;const x=document.createElement('input');x.type='date';x.value=ant[i]||(i&&ant[0]?somaMes(ant[0],i):'');
  x.onchange=()=>{if(i===0)bx.querySelectorAll('input').forEach((z,k)=>{if(k)z.value=x.value?somaMes(x.value,k):''})};l.append(x);bx.append(l)}}
$('mrN2').oninput=recDatas;
$('mrRec').onchange=()=>{const on=$('mrRec').checked;$('mrRecBox').style.display=on?'block':'none';$('mrDW').style.display=on?'none':'block';
 if(on){$('mrN2').value=1;$('mrDatas').innerHTML='';recDatas();if(recEd){const f=$('mrDatas').querySelector('input');f.value=recEd.d}}};
const recVis={b:false,l:false};
const recDraw={};
function recUI(){dados.receitas=dados.receitas||[];const box=$('recBox');
 ['b','l'].forEach(t=>{let sec=$('rs_'+t);
  if(!sec){sec=document.createElement('div');sec.id='rs_'+t;
   sec.innerHTML=`<h2>${RT[t]}</h2><div class="g3"><details id="ra_${t}"></details><details id="rm_${t}"></details><details id="rn_${t}"></details></div><h3 class="rt"></h3><div style="display:flex;gap:8px;align-items:stretch"><button class="btn sec" style="flex:1;width:auto">Adicionar ${t==='b'?'Receita Bruta':'Receita Líquida'}</button><button class="btn sec rtg" style="width:auto;padding:0 14px">Exibir</button></div><div class="rl" style="display:none"></div>`;
   box.append(sec);sec.querySelector('button').onclick=()=>abrirRec(t,null);{const tg=sec.querySelector('.rtg'),rl=sec.querySelector('.rl'),av=()=>{rl.style.display=recVis[t]?'block':'none';tg.textContent=recVis[t]?'Ocultar':'Exibir'};tg.onclick=()=>{recVis[t]=!recVis[t];av()};av()}
   recDraw[t]=()=>{const A=marc('ra_'+t),M=marc('rm_'+t),N=marc('rn_'+t),ta=A.length===LST['ranos_'+t][1]().length,tm=M.length===12,tn=N.length===LST['rnomes_'+t][1]().length;
    const L=dados.receitas.filter(r=>r.t===t&&(ta||A.includes(r.d.slice(0,4)))&&(tm||M.includes(r.d.slice(5,7)))&&(tn||N.includes(r.nome||'(sem nome)')));
    sec.querySelector('.rt').textContent='Total acumulado do filtro: '+reais(L.reduce((p,r)=>p+r.v,0));
    const lst=sec.querySelector('.rl');lst.innerHTML='';
    L.sort((x,y)=>x.d<y.d?1:-1).forEach(r=>{const l=document.createElement('div');l.className='item';
     l.innerHTML=`<span></span><span><button>✏️</button><button>🗑️</button></span>`;l.firstChild.innerHTML=`${r.d.split('-').reverse().join('/')}<br><b>${reais(r.v)}</b><small style="display:block;color:#9a9a9a"></small>`;
     l.firstChild.querySelector('small').textContent=r.nome||'(sem nome)';
     const [e,x]=l.querySelectorAll('button');e.onclick=()=>abrirRec(t,r);
     x.onclick=async()=>{if(confirm('Excluir esta receita?')){dados.receitas=dados.receitas.filter(k=>k.id!==r.id);await guardar();recUI()}};lst.append(l)})}}
  const d=recDraw[t];filtro('ra_'+t,'ranos_'+t,d);filtro('rm_'+t,'meses',d);filtro('rn_'+t,'rnomes_'+t,d);d()})}
function abrirRec(t,r){recTipo=t;recEd=r;$('mrT').textContent=(r?'Editar ':'Nova ')+(t==='b'?'receita bruta':'receita líquida');
 $('mrN').value=r?(r.nome||''):'';$('mrV').value=r?r.v:'';$('mrD').value=r?r.d:hojeISO();
 const nm=[...new Set(dados.receitas.filter(z=>z.t===t&&z.nome).map(z=>z.nome))].sort(ordC),bx=$('mrNomes');bx.innerHTML='';
 nm.forEach(n=>{const l=document.createElement('label');l.className='chk';const i=document.createElement('input');i.type='radio';i.name='mrn';i.checked=!!r&&r.nome===n;i.onchange=()=>$('mrN').value=n;l.append(i,n);bx.append(l)});
 $('mrRec').checked=false;$('mrRecBox').style.display='none';$('mrDW').style.display='block';$('mRec').style.display='block'}
$('mrN').oninput=()=>$('mrNomes').querySelectorAll('input').forEach(i=>i.checked=false);
$('mrNo').onclick=()=>$('mRec').style.display='none';
$('mrOk').onclick=async()=>{const v=parseFloat($('mrV').value),d=$('mrD').value,rc=$('mrRec').checked;if(!(v>0)||(!rc&&!d))return alert('Informe o valor e a data.');
 const nm=$('mrN').value.trim();if(rc){const ds=[...$('mrDatas').querySelectorAll('input')].map(i=>i.value);if(ds.some(z=>!z))return alert('Preencha todas as datas de recebimento.');ds.forEach((z,i)=>{if(i===0&&recEd){recEd.v=v;recEd.d=z;recEd.nome=nm}else dados.receitas.push({id:Date.now()+i,t:recTipo,v,d:z,nome:nm})})}
 else if(recEd){recEd.v=v;recEd.d=d;recEd.nome=nm}else dados.receitas.push({id:Date.now(),t:recTipo,v,d,nome:nm});$('mRec').style.display='none';await guardar();recUI()};

$('bLimpApp').onclick=()=>{document.querySelectorAll('#mApp .ma').forEach(c=>c.checked=false);$('mApp').style.display='block'};
$('maNo').onclick=()=>$('mApp').style.display='none';
$('maOk').onclick=async()=>{const s=[...document.querySelectorAll('#mApp .ma:checked')].map(c=>c.value),nomes={g:'grupos',c:'categorias',r:'receitas',x:'gastos',m:'metas'};
 if(!s.length)return alert('Marque o que deseja excluir.');if(!confirm('Excluir de forma definitiva: '+s.map(v=>nomes[v]).join(', ')+'? Faça um backup antes.'))return;
 dados.catG=dados.catG||{};
 if(s.includes('g')){dados.grupos=[];dados.gOcultos=[];dados.gMarcM=[];for(const k in dados.catG)dados.catG[k]=[]}
 if(s.includes('c')){dados.categorias=[];dados.catG={}}
 if(s.includes('r'))dados.receitas=[];if(s.includes('x'))dados.gastos=[];
 if(s.includes('m')||s.includes('c')||s.includes('g'))dados.metas={grupos:{},categorias:s.includes('m')||s.includes('c')?{}:((dados.metas||{}).categorias||{})};
 $('mApp').style.display='none';await guardar();listas();cfg();avisar('Itens excluídos.')};

// ===== metas =====
let mv='grupos',mp='m';
LST.metaanos=['Anos',()=>Array.from({length:26},(_,i)=>String(2025+i))];
function aplicaMarc(id,arr){const d=$(id),c=[...d.querySelectorAll('input:not([data-t])')];c.forEach(x=>x.checked=!arr||!arr.length||arr.includes(x.value));d.querySelector('[data-t]').checked=c.every(x=>x.checked)}
function metaPara(ch,nome,iso){if(ch==='grupos'){const v=metaGrupoMes(nome,iso.slice(0,4),iso.slice(5,7));return v>0?{v:Math.round(v*100)/100,t:'m'}:null}const m=((dados.metas||{})[ch]||{})[nome];if(!m)return null;if(m.serie==='v'){const v=mVal(m,nome,null,iso.slice(0,4),iso.slice(5,7));return{v:Math.round(v*100)/100,t:'m'}}const a=iso.slice(0,4),me=iso.slice(5,7);
 if(m.anos&&m.anos.length&&!m.anos.includes(a))return null;if(m.meses&&m.meses.length&&!m.meses.includes(me))return null;return{v:m.v,t:m.t}}
function mtCols(g){const m=g.mt||{g:metaPara('grupos',g.grupo,pc(g)[0].d),c:metaPara('categorias',g.categoria,pc(g)[0].d)},f=x=>x?[String(x.v).replace('.',','),x.t==='a'?'Anual':'Mensal']:['',''];
 return[((dados.catG||{})[g.categoria]||[]).join('|'),...f(m.g),...f(m.c)]}
function metasMes(base,sel,T){const all=base==='grupos'?dados.grupos:dados.categorias,ts=sel.length===all.length,r=[],C=((dados.metas||{}).categorias)||{};
 T.forEach(k=>{let s=0;const a=k.slice(0,4),me=k.slice(5,7);all.forEach(n=>{if(!(ts||sel.includes(n)))return;s+=base==='grupos'?metaGrupoMes(n,a,me):(C[n]?mVal(C[n],n,null,a,me):0)});r.push({d:k+'-01',v:s,m:true})});return r}
let metaVis={grupos:false,categorias:false},metaAb={};
function perMetas(){const a=+$('m1').value,b=+$('m2').value;$('mPerT').textContent='Período: '+MN[a-1]+(a===b?'':' a '+MN[b-1])}
$('m1').oninput=()=>{if(+$('m1').value>+$('m2').value)$('m2').value=$('m1').value;perMetas();metasGraf()};
$('m2').oninput=()=>{if(+$('m2').value<+$('m1').value)$('m1').value=$('m2').value;perMetas();metasGraf()};
$('mAno').onchange=metasGraf;
const MC={ref:'l',ini:null,modo:'mensal'};
function iniMC(){const b=$('metasCh');b.innerHTML=`<div class="chips ct"><label class="chk"><input type="checkbox" class="rf" value="b"> Receita Bruta</label><label class="chk" style="margin-left:14px"><input type="checkbox" class="rf" value="l" checked> Receita Líquida</label></div><div class="chips ct mm"><button class="chip sel" data-v="mensal">Mês a mês</button><button class="chip" data-v="acum">Acumulado</button></div><p class="gw" style="color:#ff5252;font-weight:bold;margin:4px 0;text-align:center"></p><canvas width="320" height="270"></canvas><input type="range" class="gs" min="0" max="0" value="0" style="width:100%;margin-top:8px"><p class="gx" style="text-align:center;font-size:13px;margin:0"></p><p style="font-size:12px;color:#9a9a9a">Barras: meta de gastos dos grupos, com o valor e o % da receita do mês; verde quando a receita cobre a meta e vermelha quando a meta é maior. Linha branca: receita do mês, com o valor. Use as caixas dos grupos para ver só alguns.</p>`;
 b.querySelectorAll('.rf').forEach(c=>c.onchange=()=>{MC.ref=c.checked?c.value:MC.ref;b.querySelectorAll('.rf').forEach(z=>z.checked=z.value===MC.ref);desenhaMC()});
 b.querySelector('.gs').oninput=e=>{MC.ini=+e.target.value;desenhaMC()};
 b.querySelectorAll('.mm .chip').forEach(c=>c.onclick=()=>{b.querySelectorAll('.mm .chip').forEach(z=>z.classList.remove('sel'));c.classList.add('sel');MC.modo=c.dataset.v;desenhaMC()})}
function desenhaMC(){const box=$('metasCh'),h=ym(new Date());dados.metas=dados.metas||{grupos:{},categorias:{}};dados.metas.categorias=dados.metas.categorias||{};
 const C=dados.metas.categorias,ys=new Set();for(const c in C){const m=C[c];if(m.anos&&m.anos.length)m.anos.forEach(y=>ys.add(y))}if(!ys.size)ys.add(h.slice(0,4));
 const yl=[...ys].sort(),T=[];for(let k=yl[0]+'-01';k<=yl[yl.length-1]+'-12';k=mk(k,1))T.push(k);while(T.length<12)T.push(mk(T[T.length-1],1));
 if(MC.ini===null)MC.ini=Math.max(0,T.indexOf(h.slice(0,4)+'-01'));MC.ini=Math.max(0,Math.min(MC.ini,T.length-12));
 const sl=box.querySelector('.gs');sl.max=T.length-12;sl.value=MC.ini;const W=T.slice(MC.ini,MC.ini+12),GS=dados.gMarcM&&dados.gMarcM.length?dados.gMarcM:dados.grupos;
 let metas=W.map(k=>GS.reduce((p,g)=>p+metaGrupoMes(g,k.slice(0,4),k.slice(5,7)),0)),recs=W.map(k=>(dados.receitas||[]).filter(r=>r.t===MC.ref&&r.d.startsWith(k)).reduce((p,r)=>p+r.v,0));
 if(MC.modo==='acum')for(let i=1;i<12;i++){metas[i]+=metas[i-1];recs[i]+=recs[i-1]}
 const c=box.querySelector('canvas'),x=c.getContext('2d'),CW=c.width,H=c.height,bw=(CW-20)/12,topo=34,base=H-40,mx=Math.max(...metas,...recs,1),esc=(base-topo)/mx,fm=n=>n>=1000?(n/1000).toFixed(1).replace('.',',')+'k':String(Math.round(n));
 x.clearRect(0,0,CW,H);x.textAlign='center';let aviso=false;
 W.forEach((k,i)=>{const px=10+i*bw,hm=metas[i]*esc,hr=recs[i]*esc,vm=metas[i]>0&&metas[i]>recs[i];if(vm)aviso=true;
  x.fillStyle=vm?'#e53935':'#2e7d32';x.fillRect(px+3,base-hm,bw-6,hm);
  x.fillStyle=cv('texto');x.font='9px Arial';x.fillText(fm(metas[i]),px+bw/2,base-hm-14);x.fillText(recs[i]>0?Math.round(metas[i]/recs[i]*100)+'%':'s/ rec.',px+bw/2,base-hm-4);
  if(recs[i]>0){x.fillRect(px,base-hr-1,bw,2);x.fillText(fm(recs[i]),px+bw/2,base-hr-5)}
  x.font='bold 12px Arial';x.fillText('JFMAMJJASOND'[+k.slice(5)-1],px+bw/2,H-24);x.font='10px Arial';x.fillText(k.slice(2,4),px+bw/2,H-10)});
 box.querySelector('.gw').textContent=aviso?'Atenção, meta de gasto superior a receita':'';
 box.querySelector('.gx').textContent=`${MN[+W[0].slice(5)-1].slice(0,3)}/${W[0].slice(2,4)} a ${MN[+W[11].slice(5)-1].slice(0,3)}/${W[11].slice(2,4)}`}
let sugestao=[];
function abrirSug(){$('mSug').style.display='block';calcSug()}
function calcSug(){const ref=([...document.querySelectorAll('#mSug .sr')].find(c=>c.checked)||{value:'l'}).value,sob=+$('sSobra').value||0,N=+$('sH').value,h=ym(new Date()),ini=mk(h,1-N);$('sHn').textContent=N;
 const R=dados.receitas.filter(r=>r.t===ref&&r.d.slice(0,7)>=ini&&r.d.slice(0,7)<=h).reduce((p,r)=>p+r.v,0)/N,gc={};let tg=0;
 dados.gastos.forEach(g=>pc(g).forEach(p=>{const k=p.d.slice(0,7);if(k<ini||k>h)return;gc[g.categoria]=(gc[g.categoria]||0)+p.v;tg+=p.v}));
 const box=$('sRes');box.innerHTML='';sugestao=[];if(!R||!tg){box.textContent=!R?'Não há receitas desse tipo no período do histórico.':'Não há gastos no período do histórico.';return}
 const alvo=R*(1-sob/100);box.innerHTML=`<p>Receita média mensal: <b>${reais(R)}</b><br>Gasto mensal sugerido: <b>${reais(alvo)}</b> (sobram ${sob}%, ou ${reais(R*sob/100)})</p>`;
 Object.entries(gc).sort((a,b)=>b[1]-a[1]).forEach(([c,v])=>{const s=Math.round(alvo*v/tg*100)/100;sugestao.push([c,s]);const d=document.createElement('div');d.style.cssText='display:flex;justify-content:space-between;gap:8px;font-size:14px;margin:3px 0';d.innerHTML='<span></span><span></span>';d.firstChild.textContent=`${c} (${(v/tg*100).toFixed(1).replace('.',',')}%)`;d.lastChild.textContent=reais(s);box.append(d)})}
$('sH').oninput=$('sSobra').oninput=calcSug;
document.querySelectorAll('#mSug .sr').forEach(c=>c.onchange=()=>{document.querySelectorAll('#mSug .sr').forEach(z=>z.checked=z===c);calcSug()});
$('sNo').onclick=()=>$('mSug').style.display='none';
$('sOk').onclick=async()=>{if(!sugestao.length)return alert('Não há sugestões para aplicar.');if(!confirm('Isso cria metas mensais planas para '+sugestao.length+' categorias, substituindo as que já existem nelas. Continuar?'))return;
 dados.metas.categorias=dados.metas.categorias||{};sugestao.forEach(([c,s])=>{if(dados.categorias.includes(c))dados.metas.categorias[c]={serie:'p',v:s,t:'m',anos:[],meses:[]}});
 $('mSug').style.display='none';await guardar();metasUI()};
iniMC();
function mVal(m,c,g,a,q){if(m.serie==='v'){const gs=g?[g]:((dados.catG||{})[c]||[]),L=gs.length?gs:[''];let s=0;
  L.forEach(x=>{const k=m.t==='m'?`${a}|${q}|${x}`:`${a}||${x}`,v=(m.linhas&&m.linhas[k]!==undefined)?m.linhas[k]:(m.base||0);s+=m.t==='m'?v:v/12});return s}
 return mEq(m,a,q)}
function mEq(m,a,q){if(m.anos&&m.anos.length&&!m.anos.includes(a))return 0;if(m.meses&&m.meses.length&&!m.meses.includes(q))return 0;return m.t==='m'?m.v:m.v/12}
function metaGrupoMes(g,a,q){let s=0;const C=((dados.metas||{}).categorias)||{};for(const c in C){if(((dados.catG||{})[c]||[]).includes(g))s+=mVal(C[c],c,g,a,q)}return s}
const inter=(arr,sel,tot)=>sel.length===tot||(!arr||!arr.length?sel.length>0:arr.some(x=>sel.includes(x)));
const passaF=(m,fa,fm)=>inter(m.anos,marc(fa),26)&&inter(m.meses,marc(fm),12);
function tabGrupo(g,fa,fm){const C=dados.metas.categorias,A=marc(fa),M=marc(fm),h=new Date(),ra=A.length===26?String(h.getFullYear()):(A[0]||String(h.getFullYear())),rm=M.length===12?String(h.getMonth()+1).padStart(2,'0'):(M[0]||'01');
 const vs=dados.categorias.filter(c=>((dados.catG||{})[c]||[]).includes(g)&&C[c]&&(C[c].serie==='v'||passaF(C[c],fa,fm))).map(c=>[c,mVal(C[c],c,g,ra,rm)]).filter(x=>x[1]>0);
 return{vs,tot:vs.reduce((p,x)=>p+x[1],0),ref:rm+'/'+ra}}
function metasUI(){dados.metas=dados.metas||{grupos:{},categorias:{}};dados.metas.categorias=dados.metas.categorias||{};dados.gMarcM=dados.gMarcM||[];const b=$('metasBox');b.innerHTML='';
 [['grupos','Grupos'],['categorias','Categorias']].forEach(([ch,tit])=>{
  const h=document.createElement('h2');h.style.cssText='display:flex;justify-content:space-between;align-items:center';const ht=document.createElement('span');ht.textContent=tit;const tg=document.createElement('button');tg.className='mini';tg.textContent=metaVis[ch]?'Ocultar':'Exibir';h.append(ht,tg);b.append(h);
  const cont=document.createElement('div');cont.style.display=metaVis[ch]?'block':'none';b.append(cont);tg.onclick=()=>{metaVis[ch]=!metaVis[ch];cont.style.display=metaVis[ch]?'block':'none';tg.textContent=metaVis[ch]?'Ocultar':'Exibir'};
  const fa='mfa_'+ch,fm='mfm_'+ch,fl=document.createElement('div');fl.className='g2';fl.innerHTML=`<details id="${fa}"></details><details id="${fm}"></details>`;const lst=document.createElement('div');if(ch==='categorias'){const bs=document.createElement('button');bs.className='btn sec';bs.textContent='Sugerir metas';bs.onclick=abrirSug;cont.append(bs)}cont.append(fl);if(ch==='grupos'){const lk=document.createElement('label');lk.className='chk';const ck=document.createElement('input');ck.type='checkbox';ck.checked=dados.grupos.length>0&&dados.gMarcM.length===dados.grupos.length;lk.append(ck,' Exibir todas as categorias dos grupos');cont.append(lk);ck.onchange=async()=>{dados.gMarcM=ck.checked?[...dados.grupos]:[];await guardar();metasUI()}}cont.append(lst);
  const desenha=()=>{lst.innerHTML='';const full=marc(fa).length===26&&marc(fm).length===12;
   dados[ch].forEach((n,ix)=>{
    if(ch==='categorias'){const M=dados.metas.categorias[n];if(dados.gMarcM.length&&!((dados.catG||{})[n]||[]).some(g=>dados.gMarcM.includes(g)))return;if(!full&&!(M&&passaF(M,fa,fm)))return}
    else if(!full&&!tabGrupo(n,fa,fm).vs.length)return;
    const id=ch+'_'+ix,l=document.createElement('div');l.className='item';l.style.cssText='flex-direction:column;align-items:stretch';
    const nm=document.createElement('div');nm.style.cssText='display:flex;align-items:center;gap:8px';
    if(ch==='grupos'){const c=document.createElement('input');c.type='checkbox';c.title='Mostrar só as categorias deste grupo';c.checked=dados.gMarcM.includes(n);c.style.width='auto';
     c.onchange=async()=>{dados.gMarcM=c.checked?[...dados.gMarcM,n]:dados.gMarcM.filter(x=>x!==n);await guardar();metasUI()};nm.append(c)}
    const sp=document.createElement('b');sp.textContent=n;nm.append(sp);
    const bx=document.createElement('span');bx.style.cssText='margin-left:auto;display:flex;gap:6px';
    const tb=document.createElement('button');tb.className='mini';tb.textContent='☰';tb.title='Ver detalhes';
    const body=document.createElement('div');body.style.cssText='margin-top:8px;display:'+(metaAb[id]?'block':'none');
    let sv=null,pos=null,mostra=null;
    if(ch==='grupos'){
     const T=tabGrupo(n,fa,fm),ln=(a,c)=>{const d=document.createElement('div');d.style.cssText='display:flex;justify-content:space-between;gap:8px;font-size:14px;margin:3px 0';const s1=document.createElement('span'),s2=document.createElement('span');s1.textContent=a;s2.textContent=c;d.append(s1,s2);return d};
     body.append(ln('Valor total (mensal, '+T.ref+')',reais(T.tot)),ln('Equivalente anual',reais(T.tot*12)));
     T.vs.sort((x,y)=>ordC(x[0],y[0])).forEach(([c,v])=>body.append(ln(c,`${reais(v)} · ${T.tot?(v/T.tot*100).toFixed(1).replace('.',','):0}%`)));
     if(!T.vs.length)body.append(ln('Nenhuma meta de categoria neste grupo',''))
    }else{
     const m=dados.metas.categorias[n]||{v:'',t:'m',anos:[],meses:[],serie:'p'},S={serie:m.serie||'p'},LN=Object.assign({},m.linhas||{}),LR={};let cur=[];
     const num=(ph,val)=>{const i=document.createElement('input');i.type='number';i.step='0.01';i.placeholder=ph;i.value=val;return i},mkT=val=>{const s=document.createElement('select');s.innerHTML='<option value="m">Mensal</option><option value="a">Anual</option>';s.value=val;return s};
     const ida='ma_'+id,idm='mm_'+id,idc='mc_'+id,idd='md_'+id;
     const sr=document.createElement('div');sr.className='g2';sr.innerHTML='<label class="chk"><input type="checkbox" class="sp"> Plana</label><label class="chk"><input type="checkbox" class="sv"> Variável</label>';const cp=sr.querySelector('.sp'),cvv=sr.querySelector('.sv');
     const pl=document.createElement('div'),r1=document.createElement('div');r1.style.cssText='display:flex;gap:8px';
     const v=num('Teto em R$',m.serie==='v'?'':m.v),t=mkT(m.serie==='v'?'m':m.t);v.style.flex='1';t.style.flex='0 0 110px';r1.append(v,t);
     const g2=document.createElement('div');g2.className='g2';g2.style.margin='6px 0';g2.innerHTML=`<details id="${ida}"></details><details id="${idm}"></details>`;pl.append(r1,g2);
     const va=document.createElement('div'),rb=document.createElement('div');rb.style.cssText='display:flex;align-items:center;gap:8px;margin-bottom:6px';
     const bl=document.createElement('b');bl.textContent='Valor base';const base=num('Valor base em R$',m.serie==='v'?m.base:'');base.style.flex='1';rb.append(bl,base);
     const tv=mkT(m.serie==='v'?m.t:'m'),g3=document.createElement('div');g3.className='g3';g3.style.margin='6px 0';g3.innerHTML=`<span></span><details id="${idc}"></details><details id="${idd}"></details>`;g3.firstChild.replaceWith(tv);
     const lb=document.createElement('div');va.append(rb,g3,lb);
     const tab=document.createElement('div');tab.style.marginTop='8px';
     const recPer=(a,q,ref)=>(dados.receitas||[]).filter(r=>r.t===ref&&r.d.startsWith(q?a+'-'+q:a)).reduce((p,r)=>p+r.v,0);
     const linhas=()=>{lb.innerHTML='';cur=[];g3.lastChild.style.display=tv.value==='a'?'none':'';if(S.serie!=='v')return;
      const A=marc(idc),Mm=marc(idd),mens=tv.value==='m',gs=(dados.catG||{})[n]||[],Gs=gs.length?gs:[''],cb=[];
      A.forEach(a=>{if(mens)Mm.forEach(q=>Gs.forEach(g=>cb.push([a,q,g])));else Gs.forEach(g=>cb.push([a,'',g]))});
      if(cb.length>120){lb.textContent='Muitas combinações ('+cb.length+'). Marque menos anos ou meses (máximo 120 linhas).';return}
      cb.forEach(([a,q,g])=>{const key=`${a}|${q}|${g}`;cur.push(key);if(LN[key]===undefined)LN[key]=+base.value||0;LR[key]=LR[key]||'l';
       const w=document.createElement('div');w.style.cssText='border-top:1px solid #333;padding:8px 0';
       const tt=document.createElement('b');tt.textContent=[a,q?MN[+q-1][0].toUpperCase()+MN[+q-1].slice(1):'',g].filter(Boolean).join(' · ');
       const c2=document.createElement('div');c2.className='chips ct';c2.innerHTML='<button class="chip">% Receita Bruta</button><button class="chip">% Receita Líquida</button>';const [b1,b2]=c2.children;
       const wr=document.createElement('div');wr.style.cssText='position:relative;padding-top:16px';const pcl=document.createElement('span');pcl.style.cssText='position:absolute;top:0;font-size:11px;color:var(--ouro);transform:translateX(-50%);white-space:nowrap';
       const sl=document.createElement('input');sl.type='range';sl.min=0;sl.max=100;sl.step=.5;sl.style.width='100%';wr.append(pcl,sl);
       const vl=num('Valor (R$)',LN[key]);vl.style.marginTop='6px';
       const atual=()=>{const rec=recPer(a,q,LR[key]),p=rec?Math.min(100,LN[key]/rec*100):0;sl.value=p;pcl.textContent=rec?p.toFixed(1).replace('.',',')+'%':'sem receita';pcl.style.left=`calc(${p}% + ${(50-p)*.24}px)`;b1.classList.toggle('sel',LR[key]==='b');b2.classList.toggle('sel',LR[key]==='l')};
       b1.onclick=()=>{LR[key]='b';atual()};b2.onclick=()=>{LR[key]='l';atual()};
       sl.oninput=()=>{LN[key]=Math.round(recPer(a,q,LR[key])*sl.value)/100;vl.value=LN[key];atual()};
       vl.oninput=()=>{LN[key]=+vl.value||0;atual()};
       w.append(tt,c2,wr,vl);lb.append(w);atual()})};
     const setS=s=>{S.serie=s;cp.checked=s==='p';cvv.checked=s==='v';pl.style.display=s==='p'?'block':'none';va.style.display=s==='v'?'block':'none';linhas()};
     cp.onchange=()=>setS('p');cvv.onchange=()=>setS('v');base.oninput=()=>{const b2=+base.value||0;for(const k in LN)LN[k]=b2;linhas()};tv.onchange=linhas;
     body.append(sr,pl,va,tab);
     mostra=()=>{const s=dados.metas.categorias[n];tab.innerHTML='';if(!s){tab.textContent='Meta ainda não salva.';return}
      const rows=[['Série',s.serie==='v'?'Variável':'Plana'],[s.serie==='v'?'Valor base':'Valor',reais(s.v)],['Tipo',s.t==='a'?'Anual':'Mensal'],['Anos',s.anos&&s.anos.length?s.anos.join(', '):'Todos'],['Meses',s.meses&&s.meses.length?s.meses.map(x=>MN[+x-1].slice(0,3)).join(', '):'Todos']];
      if(s.serie==='v')rows.push(['Linhas',String(Object.keys(s.linhas||{}).length)]);
      const tb2=document.createElement('table');tb2.style.cssText='width:100%;font-size:13px';rows.forEach(([a,c])=>{const r=tb2.insertRow();r.insertCell().textContent=a;r.insertCell().textContent=c});tab.append(tb2)};
     sv=document.createElement('button');sv.className='mini';sv.textContent='💾';sv.title='Salvar meta';
     sv.onclick=async()=>{if(S.serie==='v'){const b3=parseFloat(base.value);if(base.value!==''&&b3>=0){const sa2=marc(idc),sm2=tv.value==='m'?marc(idd):[];linhas();const L2={};cur.forEach(k=>L2[k]=LN[k]);dados.metas.categorias[n]={serie:'v',t:tv.value,v:b3,base:b3,anos:sa2,meses:sm2,linhas:L2}}else delete dados.metas.categorias[n]}
      else{const x=parseFloat(v.value);if(x>0){const pega=(i2,tot)=>{const s=marc(i2);return s.length===tot?[]:s};dados.metas.categorias[n]={serie:'p',v:x,t:t.value,anos:pega(ida,26),meses:pega(idm,12)}}else delete dados.metas.categorias[n]}
      await guardar();sv.textContent='✔';sv.style.color='#2e7d32';setTimeout(()=>{sv.textContent='💾';sv.style.color=''},1500);mostra();desenhaMC()};
     pos=()=>{filtro(ida,'metaanos',()=>{});filtro(idm,'meses',()=>{});aplicaMarc(ida,m.serie==='v'?[]:m.anos);aplicaMarc(idm,m.serie==='v'?[]:m.meses);
      filtro(idc,'metaanos',linhas);filtro(idd,'meses',linhas);aplicaMarc(idc,m.serie==='v'?m.anos:[String(new Date().getFullYear())]);aplicaMarc(idd,m.serie==='v'?m.meses:[]);setS(S.serie)}
    }
    tb.onclick=()=>{metaAb[id]=!metaAb[id];body.style.display=metaAb[id]?'block':'none';if(metaAb[id]&&mostra)mostra()};
    if(sv)bx.append(sv);bx.append(tb);nm.append(bx);l.append(nm,body);lst.append(l);if(pos)pos();if(metaAb[id]&&mostra)mostra()})};
  filtro(fa,'metaanos',desenha);filtro(fm,'meses',desenha);desenha()});desenhaMC()}
function fillMetas(){const h=new Date(),ya=[...new Set(dados.gastos.flatMap(g=>pc(g).map(p=>p.d.slice(0,4))).concat(String(h.getFullYear())))].sort();
 $('mAno').innerHTML=ya.map(a=>`<option>${a}</option>`).join('');$('mAno').value=h.getFullYear();
 $('m1').value=$('m2').value=h.getMonth()+1;perMetas();$('mPer').style.display=mp==='m'?'':'none'}
function metasGraf(){dados.metas=dados.metas||{grupos:{},categorias:{}};const ch=mv,a=$('mAno').value,m1=+$('m1').value,m2=+$('m2').value,mens=mp==='m',box=$('metasGraf'),gasto={};box.innerHTML='';
 dados.gastos.forEach(g=>pc(g).forEach(p=>{if(p.d.slice(0,4)!==a||(mens&&(+p.d.slice(5,7)<m1||+p.d.slice(5,7)>m2)))return;const n=g[ch==='grupos'?'grupo':'categoria'];gasto[n]=(gasto[n]||0)+p.v}));
 const nM=m=>m.meses&&m.meses.length?m.meses.length:12;let it;
 if(ch==='grupos')it=dados.grupos.map(n=>{let s=0;for(let q=mens?m1:1;q<=(mens?m2:12);q++)s+=metaGrupoMes(n,a,String(q).padStart(2,'0'));return{n,meta:s>0?s:null,g:gasto[n]||0}}).filter(i=>i.meta!==null);
 else it=Object.entries(dados.metas[ch]).map(([n,m])=>{if(m.serie==='v'){let s=0;for(let q=mens?m1:1;q<=(mens?m2:12);q++)s+=mVal(m,n,null,a,String(q).padStart(2,'0'));return{n,meta:s>0?s:null,g:gasto[n]||0}}const ap=!m.anos||!m.anos.length||m.anos.includes(a);let meta=null;
  if(ap){if(mens){let s=0,any=false;for(let q=m1;q<=m2;q++){if(!m.meses||!m.meses.length||m.meses.includes(String(q).padStart(2,'0'))){s+=m.t==='m'?m.v:m.v/12;any=true}}meta=any?s:null}else meta=m.t==='a'?m.v:m.v*nM(m)}
  return{n,meta,g:gasto[n]||0}}).filter(i=>i.meta!==null);
 if(!it.length){$('metasPie').style.display='none';$('metasPieLeg').innerHTML='';box.textContent='Nenhuma meta definida aqui. Defina no menu Metas.';return}
 const pcv=$('metasPie'),px=pcv.getContext('2d'),pl=$('metasPieLeg'),tm=it.reduce((p,i)=>p+i.meta,0);px.clearRect(0,0,300,300);pl.innerHTML='';
 if(tm>0){pcv.style.display='block';let ang=-Math.PI/2;[...it].sort((p,q)=>q.meta-p.meta).forEach((i,k)=>{const fa=i.meta/tm*2*Math.PI;px.beginPath();px.moveTo(150,150);px.arc(150,150,140,ang,ang+fa);px.fillStyle=COR[k%9];px.fill();ang+=fa;
  const d=document.createElement('div');d.innerHTML=`<span class="cor" style="background:${COR[k%9]}"></span>`;d.append(`${i.n}: ${reais(i.meta)} (${Math.round(i.meta/tm*100)}%)`);pl.append(d)})}else pcv.style.display='none';
 const tl=document.createElement('div');tl.style.cssText='font-weight:bold;margin:8px 0';tl.textContent='Total das metas no período: '+reais(it.reduce((p,i)=>p+i.meta,0));box.append(tl);{const lg=document.createElement('p');lg.style.cssText='font-size:12px;color:#9a9a9a;margin:4px 0';lg.textContent='Dourado: gasto. Cinza: falta para a meta. Vermelho: acima da meta. Linha branca: a meta.';box.append(lg)}
 it.forEach(i=>{const mx=Math.max(i.meta,i.g)*1.05,ok=i.g<=i.meta,dif=Math.abs(i.meta-i.g),pct=n=>(n/mx*100)+'%',r=document.createElement('div');r.style.margin='14px 0';
  r.innerHTML=`<div style="display:flex;justify-content:space-between;font-size:14px"><b></b><span>${reais(i.g)} de ${reais(i.meta)}</span></div>
<div style="position:relative;height:22px;background:#222;border-radius:6px;overflow:hidden;margin-top:4px">
<div style="position:absolute;left:0;top:0;bottom:0;width:${pct(Math.min(i.g,i.meta))};background:var(--botao)"></div>
<div style="position:absolute;left:${pct(Math.min(i.g,i.meta))};top:0;bottom:0;width:${pct(dif)};background:${ok?'#4a4a4a':'#c62828'}"></div>
<div style="position:absolute;left:${pct(i.meta)};top:0;bottom:0;width:2px;background:#fff"></div></div>
<div style="font-size:12px;color:${ok?'#9a9a9a':'#ff6b6b'}">${ok?'Faltam '+reais(dif)+' para a meta':'Passou '+reais(dif)+' da meta'}</div>`;
  r.querySelector('b').textContent=i.n;box.append(r)})}
chips('chMV',v=>{mv=v;metasGraf()});
chips('chMP',v=>{mp=v;$('mPer').style.display=v==='m'?'':'none';metasGraf()});


// ===== datas, parcelas e comentário =====
let audio=null,dpagT=false,grav=null,pedacos=[];
const pc=g=>g.parcelas||[{d:g.data,v:g.valor}];
const partir=(v,ds)=>{const n=ds.length,vp=Math.floor(v/n*100)/100;return ds.map((d,i)=>({d,v:i<n-1?vp:Math.round((v-vp*(n-1))*100)/100}))};
function somaMes(iso,k){let [y,m,d]=iso.split('-').map(Number);m+=k;y+=Math.floor((m-1)/12);m=(m-1)%12+1;return y+'-'+String(m).padStart(2,'0')+'-'+String(Math.min(d,new Date(y,m,0).getDate())).padStart(2,'0')}
function parcVals(){const n=nParc(),vv=+$('valor').value||0;$('vtot').textContent='Valor total a ser pago: '+reais($('mP').checked?vv*n:vv);if(n<2)return;const vs=$('mP').checked?Array(n).fill({v:+$('valor').value||0}):partir(+$('valor').value||0,Array(n).fill(''));document.querySelectorAll('#parcs .pr').forEach((s,i)=>s.textContent=' — '+reais(vs[i].v))}
function parcs(ds){const n=nParc(),b=$('parcs');b.innerHTML='';if(n<2)return;
 for(let i=0;i<n;i++){const l=document.createElement('label');l.style.fontWeight='normal';l.innerHTML=`<span>Pagamento da parcela ${i+1}/${n}</span><span class="pr"></span>`;const x=document.createElement('input');x.type='date';x.value=(ds&&ds[i])||somaMes($('dpag').value||hojeISO(),i);l.append(x);b.append(l)}parcVals()}
$('npar').innerHTML=Array.from({length:24},(_,i)=>`<option value="${i+1}">${i+1}</option>`).join('');
$('npar').onchange=()=>parcs();$('valor').oninput=parcVals;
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
function mcGrupos(sel){$('mcG').innerHTML='';[...dados.grupos,...nG].sort(ordC).forEach(g=>{const l=document.createElement('label');l.style.fontWeight='normal';const c=document.createElement('input');c.type='checkbox';c.value=g;c.checked=sel.includes(g);c.style.cssText='width:auto;margin-right:8px';l.append(c,g);$('mcG').append(l)})}
const mcSel=()=>[...$('mcG').querySelectorAll('input:checked')].map(x=>x.value);
function abrirCat(nome){mcAnt=nome;nG=[];$('mcT').textContent=nome?'Editar categoria':'Nova categoria';$('mcN').value=nome||'';$('mcNG').value='';mcGrupos((nome&&(dados.catG||{})[nome])||[]);$('mCat').style.display='block'}
$('mcAdd').onclick=()=>{const v=$('mcNG').value.trim();if(!v)return;const s=mcSel();if(!dados.grupos.includes(v)&&!nG.includes(v))nG.push(v);if(!s.includes(v))s.push(v);$('mcNG').value='';mcGrupos(s)};
$('mcNo').onclick=()=>$('mCat').style.display='none';
$('mcOk').onclick=async()=>{const n=$('mcN').value.trim();if(!n)return avisar('Dê um nome à categoria.',false);
 if(n!==mcAnt&&dados.categorias.includes(n))return avisar('Essa categoria já existe.',false);
 const s=mcSel();nG.forEach(g=>{if(!dados.grupos.includes(g))dados.grupos.push(g)});dados.catG=dados.catG||{};
 if(mcAnt){const i=dados.categorias.indexOf(mcAnt);dados.categorias[i]=n;dados.gastos.forEach(g=>{if(g.categoria===mcAnt)g.categoria=n});delete dados.catG[mcAnt];if(dados.metas&&dados.metas.categorias&&dados.metas.categorias[mcAnt]&&mcAnt!==n){dados.metas.categorias[n]=dados.metas.categorias[mcAnt];delete dados.metas.categorias[mcAnt]}}else dados.categorias.push(n);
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
telaGasto:['Novo gasto',[['🎤 Preencher por voz','fale nesta ordem: grupo, categoria, data da compra, data do pagamento, valor e único ou parcelado. Em parcelado, diga também a quantidade de parcelas (por exemplo, quantidade de parcelas 3) e se o valor é da parcela ou o total. Exemplo: grupo família, categoria casa, data da compra 5 de janeiro, data do pagamento 10 de fevereiro, valor 120, parcelado em 3 vezes, valor da parcela. Confira e toque em Salvar.'],['Grupo, Categoria e Valor','escolha nas listas e digite o valor total.'],['Data da compra e Data do pagamento','as duas começam em hoje; a do pagamento acompanha a da compra até você mudá-la.'],['Único e Parcelado','duas caixas, vazias no início (sem marcar, vale como único). Parcelado mostra Valor total a prazo (cada parcela é o valor dividido pela quantidade) ou Valor da parcela (cada parcela é o próprio valor digitado), a Quantidade de parcelas e as datas de cada parcela, sugeridas mês a mês e editáveis.'],['Comentário','texto livre. 🎤 Ditar texto transcreve a sua fala. ⏺ Gravar áudio grava a voz; toque de novo para parar. Apagar áudio remove a gravação.'],['📷 Tirar foto','abre a câmera para fotografar o comprovante ou a nota fiscal (opcional).'],['🖼️ Galeria','escolhe uma foto que já está no celular (opcional).'],['Salvar gasto','grava o registro. Na edição, o botão vira Salvar alterações.'],['Cancelar edição','aparece só ao editar e descarta as mudanças.'],['Deletar imagem','aparece quando a foto está no formulário. Remove só a foto; toque em Salvar para confirmar.'],['Menu ☰','o botão no canto direito do topo abre a lista de telas: Novo Gasto, Configurações, Exportar, Importar, Editar Registros, Gráficos, Metas e Receitas. O topo fica sempre visível.']]],
telaEd:['Editar registros',[['Filtros','Grupos, Categorias, Anos e Meses: marque um ou mais em cada lista (Todos marca tudo) para ver só esses registros. Ano e mês são os da data da compra.'],['Lista','mostra data, grupo, categoria e valor de cada gasto. O 📷 indica que há foto.'],['✏️','abre o registro no formulário para corrigir, inclusive para deletar a imagem. Depois toque em Salvar alterações.'],['🗑️','apaga o registro inteiro.'],['Limpar registros','apaga em massa: escolha o ano e quantos meses, a partir de janeiro, serão apagados. Pede confirmação.']]],
telaCsv:['Exportar',[['De e Até','mês e ano inicial e final do período.'],['Exportar planilha CSV','cria uma planilha com os gastos do período. O nome do arquivo é a data de hoje (AAAA-MM-DD) e você escolhe a pasta. Inclui Quem registra, Grupos da categoria e as metas (valor e tipo) do grupo e da categoria, conforme a data do pagamento.'],['Exportar backup','salva uma cópia completa, com fotos e áudios, na pasta que você escolher. O Chrome tenta lembrar a última pasta.']]],
telaImp:['Importar',[['Adicionar aos registros atuais','lê um CSV (por exemplo, vários empilhados) e acrescenta os registros novos, pulando os que já existem. Cria grupos e categorias que faltarem. CSV não leva fotos.'],['Substituir tudo pelo novo CSV','apaga todos os registros atuais, com as fotos, e usa só o CSV. Pede confirmação antes.'],['Restaurar backup','troca todos os dados atuais pelos de um arquivo de backup. Use com cuidado.']]],
telaRec:['Receitas',[['Filtros Anos, Meses e Nomes','marque um ou mais em cada lista (Todos marca tudo). O total acumulado e a lista de receitas mostram só o que passa pelos três filtros.'],['Adicionar Receita Bruta / Líquida','abre a janela para digitar o nome, o valor e a data de recebimento. Os nomes já usados aparecem com uma bolinha: toque nela para reutilizar o nome.'],['✏️ e 🗑️','editam ou excluem a receita.'],['Exibir / Ocultar','botão ao lado de Adicionar: mostra ou esconde a lista de receitas, já com os filtros. Começa em Exibir, com a lista escondida.'],['Receita recorrente','caixa na janela de adicionar ou editar: com ela marcada, o controle deslizante define de 1 a 24 recebimentos. A data fica em branco; ao preencher a primeira, as outras avançam mês a mês no mesmo dia, e cada uma pode ser editada. Ao editar uma receita, ela vira o primeiro recebimento e as demais são criadas.']]],
telaCfg:['Configurações',[['Quem cria os registros','seu nome, que vai em cada registro novo e na coluna Quem registra do CSV.'],['Limpar aplicativo','abre uma lista para marcar o que será excluído: grupos, categorias, receitas, gastos e metas. Pede confirmação, não tem volta, e vale só neste aparelho. Faça um backup antes.'],['Receitas','escolha operar só com líquidas, só com brutas ou com as duas. Isso mostra ou esconde as seções Receitas Brutas e Receitas Líquidas em Gráficos.'],['Grupos de gastos','a caixa Exibir todas as categorias dos grupos marca ou desmarca todos os grupos de uma vez. Marque a caixa de um ou mais grupos para ver na lista de Categorias só as categorias deles; sem nenhuma marcada, aparecem todas. ✏️ renomeia e 🗑️ apaga (os gastos continuam salvos).'],['+ Adicionar Grupo','cria um novo grupo.'],['Categorias de gastos','mostram em cinza os grupos a que pertencem. ✏️ abre a janela para renomear, escolher os grupos ou criar um grupo novo. No Novo Gasto, ao escolher o grupo, só aparecem as categorias dele; categorias sem grupo aparecem sempre.'],['+ Adicionar Categoria','cria a categoria e já permite escolher os grupos.'],['Tema','escolha as cores da barra superior, do fundo, do destaque dourado, dos campos, dos botões e dos textos. Restaurar cores padrão volta ao preto e dourado.']]],
telaMetas:['Metas',[['','Defina o teto de gastos de cada categoria. O valor de cada grupo é a soma das metas das suas categorias. Use o botão 💾 da categoria para salvar.'],['☰','abre e fecha os detalhes do quadro. Na categoria: Plana ou Variável, valores, Anos, Meses e o que está salvo. No grupo: o valor total e a divisão entre as categorias, em R$ e %, só para consulta.'],['Plana','um único valor, Mensal ou Anual, que vale para os anos e meses marcados (todos, se tudo estiver marcado).'],['Variável','o Valor base vale para todos os períodos. Escolha Mensal ou Anual, os Anos e os Meses: cada combinação de ano, mês e grupo da categoria vira uma linha com valor próprio. Em cada linha, % Receita Bruta ou Líquida e o controle deslizante calculam o valor como % da receita daquele período, ou você digita o valor. Alterar o Valor base preenche todas as linhas de novo.'],['Anos e Meses','listas com caixas de marcar (anos de 2025 a 2050). Ao abrir a lista, o título fica fixo no topo: toque nele para fechar.'],['Filtros Anos e Meses','abaixo de Exibir: mostram só as metas que valem para os anos e meses marcados.'],['Sugerir metas','em Categorias: escolha a receita (bruta ou líquida), quanto deve sobrar por mês (%) e o histórico de 1 a 36 meses. O app distribui o gasto mensal possível entre as categorias, na proporção do que você gastou. Aplicar cria metas mensais planas.'],['💾','salva a meta da categoria. Ela só vale depois de salva.'],['Exibir / Ocultar','mostra ou esconde a seção.'],['Caixa nos grupos','marque um ou mais grupos para listar em Categorias só as categorias deles e para o gráfico Metas X Receitas; sem nenhuma marcada, valem todos.'],['Exibir todas as categorias dos grupos','caixa abaixo dos filtros de Grupos: marca ou desmarca todos os grupos de uma vez.'],['Metas X Receitas','barras com a meta de gastos dos grupos por mês, o valor e o % da receita escolhida (bruta ou líquida). A linha branca é a receita do mês, com o valor. A barra é verde quando a receita cobre a meta e vermelha quando a meta é maior. Mês a mês ou Acumulado, e o controle deslizante anda pelos meses.']]],
telaRel:['Gráficos',[['Meses e Período personalizado','em Análises, o controle deslizante escolhe de 1 a 24 meses. Em Gastos por mês, a janela é de 12 meses e você anda com o controle deslizante. Nas Receitas Brutas e Líquidas, o controle vai de 1 a 12 meses. Em Brutas X Líquidas e Receitas X Gastos há também Período personalizado, com De e Até de até 12 meses.'],['Por categoria / Por grupo','muda o que a pizza mostra.'],['Grupos e Categorias','listas com marcas para filtrar o gráfico de barras. Todos marca ou desmarca tudo.'],['Barras: período','a janela mostra 12 meses; Período personalizado aceita de 1 a 12 meses.'],['Mês a mês / Acumulado','barras do total de cada mês ou da soma ao longo do período.'],['Quem registra','filtro por pessoa, com os nomes da coluna Quem registra dos registros. Vale para as análises e para as barras.'],['Gastos Totais, passados e futuros','valem para as Análises e para as barras. Passados é o que já foi pago (pagamento até hoje), futuros é o que ainda será pago e totais é tudo. Os gráficos usam a data de pagamento de cada parcela.'],['Controle deslizante','abaixo das barras: arraste para ver meses anteriores ou seguintes e mudar a proporção entre passados e futuros. Barras claras são meses ainda a pagar.'],['Situação das metas','escolha Grupos ou Categorias, metas mensais ou anuais, o ano e, nas metas mensais, o período com o controle de dois pontos (mês inicial e final). Gasto em dourado, o que falta em cinza, o que passou em vermelho, e a linha branca marca a meta. Meta anual vira mensal dividida por 12. A pizza mostra a parte de cada meta no total, e a linha no topo mostra o total das metas do período.'],['Receitas Brutas e Líquidas','gráficos de barras das receitas cadastradas, pela data de recebimento: Receitas Totais, Futuras ou Passadas, janela de Ano inteiro, 3, 6 ou 9 meses, controle deslizante, e Mês a mês ou Acumulado.'],['Receitas Brutas X Líquidas','aparece só com a opção Operar com receitas líquidas e brutas. A barra da bruta fica atrás e a da líquida na frente, em dois tons de dourado. Meses futuros aparecem em dois tons de cinza.'],['Receitas X Metas','igual à Receitas X Gastos, mas compara a receita com as metas do menu Metas, mês a mês. Escolha Metas de grupos ou Metas de categorias e filtre quais entram. Meta anual conta dividida por 12.'],['Receitas X Gastos','receita escolhida (bruta ou líquida) menos os gastos do mês, pela data de pagamento. Barra para cima, em verde, é sobra e barra para baixo, em vermelho, é falta. Os botões Grupos e Categorias filtram os gastos. Meses futuros aparecem em cinza.']]]};
function instr(id){const[t,l]=INS[id];$('mTit').textContent='Instruções: '+t;$('mTxt').innerHTML=l.map(([b,x])=>b?`<p><b>${b}:</b> ${x}</p>`:`<p>${x}</p>`).join('');$('modal').style.display='block'}
$('mVolta').onclick=()=>$('modal').style.display='none';
document.querySelectorAll('.tela').forEach(s=>{const b=document.createElement('button');b.className='btn sec';b.textContent='ℹ️ Instruções';b.onclick=()=>instr(s.id);if(s.id==='telaEd'){const d=document.createElement('div');d.className='dois';const lb=document.createElement('button');lb.className='btn sec';lb.textContent='🧹 Limpar registros';lb.onclick=abrirLimpar;d.append(b,lb);s.prepend(d)}else if(s.id==='telaGasto')s.append(b);else s.prepend(b)});

// ===== início =====
(async()=>{dados=await kv('get','dados');
 if(!dados){const s=localStorage.getItem(CH);dados=s?JSON.parse(s):{grupos:[],categorias:[],gastos:[]};await kv('put','dados',dados)}
 if(dados.gFlagV!==2){dados.gOcultos=[];dados.gFlagV=2;await kv('put','dados',dados)}
 if(dados.temaV!==2){delete dados.tema;dados.temaV=2;await kv('put','dados',dados)}
 ordena();$('data').value=$('dpag').value=hojeISO();listas();aplicaTema();aplicaModoRec();
 if(navigator.storage&&navigator.storage.persist)navigator.storage.persist();
})();
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
