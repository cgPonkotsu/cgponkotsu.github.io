// ui.js: sidebar, tree editor, floating panes. reads C (core) and P (pack).
var $=s=>document.querySelector(s),E=(t,c,x)=>{var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
var LS={get:(k,d)=>{try{return JSON.parse(localStorage['cg.'+k])??d}catch(e){return d}},set:(k,v)=>localStorage['cg.'+k]=JSON.stringify(v)};
var UND=[],RED=[],MS='{}',CK=null,Z=10,FA=0,pk=P.make(),name='scratch',cur=null,dirty=0,rows={},CHUNK=20;

// ---------- load
async function take(raw,nm){var pass=raw;
 var z=Object.keys(raw).filter(k=>/\.zip$/i.test(k));if(z.length==1&&Object.keys(raw).length==1){nm=z[0];pass=await P.unzip(raw[z[0]].buffer)}
 pk=P.load(pass);UND=[];RED=[];MS=JSON.stringify(pk.meta);name=(nm||'pack').replace(/\.zip$/i,'').replace(/^.*\//,'');cur=null;dirty=0;
 side();var f=LS.get('last:'+name);open(pk.files[f]?f:null)}
async function readEntry(en,pre,o){if(en.isFile)return new Promise(r=>en.file(async f=>{o[pre+en.name]=new Uint8Array(await f.arrayBuffer());r()}));
 var rd=en.createReader(),all=[],b;do{b=await new Promise(r=>rd.readEntries(r));all.push(...b)}while(b.length);
 for(var c of all)await readEntry(c,pre+en.name+'/',o)}
document.ondragover=e=>e.preventDefault();
document.ondrop=async e=>{e.preventDefault();var o={},it=[...e.dataTransfer.items].map(i=>i.webkitGetAsEntry&&i.webkitGetAsEntry()).filter(Boolean);
 for(var en of it)await readEntry(en,'',o);take(o,it.length==1?it[0].name:'pack')};
$('#fdir').onchange=async e=>{var o={},fs=[...e.target.files];for(var f of fs)o[f.webkitRelativePath]=new Uint8Array(await f.arrayBuffer());take(o,fs[0]&&fs[0].webkitRelativePath.split('/')[0])};
$('#fzip').onchange=async e=>{var f=e.target.files[0];if(f)take({[f.name]:new Uint8Array(await f.arrayBuffer())},f.name)};
// paste json anywhere outside a field: becomes a scratch file
document.onpaste=e=>{if(/INPUT|TEXTAREA/.test(document.activeElement.tagName))return;var t=e.clipboardData.getData('text');try{JSON.parse(t)}catch(x){return}
 var n=1;while(pk.files['scratch/pasted_'+n+'.json'])n++;var p='scratch/pasted_'+n+'.json';P.put(pk,p,t);P.scan(pk);side();open(p)};
$('#exp').onclick=()=>{dl(P.dump(pk),name);dirty=0};
onbeforeunload=e=>{if(dirty){e.preventDefault();return ''}};

// ---------- sidebar. folds remembered per pack, default shut except the path to the open file
var VIEW=LS.get('view','f');  // f = minecraft folders, b = your buckets
var hue=b=>{for(var h=0,i=0;i<b.length;i++)h=h*31+b.charCodeAt(i)>>>0;return h%360};
var dot=b=>{var d=E('i','bd');d.style.background='hsl('+hue(b)+',70%,60%)';d.title=b;return d};
function side(){var tr={},sb=$('#side');sb.textContent='';rows={};$('#pname').textContent=name;$('#view').textContent='view: '+(VIEW=='b'?'buckets':'folders');
 // display path -> real path. bucket view puts each file under every bucket it is in, loose ones under "no bucket"
 var put=(d,p)=>{var t=tr;d.split('/').forEach((s,i,a)=>t=t[s]=t[s]||(i==a.length-1?p:{}))};
 Object.keys(pk.files).sort().forEach(p=>{if(VIEW!='b')return put(p,p);var bs=P.bOf(pk,p);bs.length?bs.forEach(b=>put('◆'+b+'/'+p,p)):put('◇ no bucket/'+p,p)});
 var op=LS.get('side:'+VIEW+':'+name,{}),real=f=>VIEW=='b'?f.replace(/^[◆◇][^\/]*\/?/,''):f;
 (function dir(t,pre,el,depth){Object.keys(t).sort((a,b)=>(typeof t[b]=='object')-(typeof t[a]=='object')||a.localeCompare(b)).forEach(k=>{
  var v=t[k],full=pre+k;
  if(typeof v=='object'){var d=E('div','dir'),h=E('div','row d',k.replace(/^◆/,'')),kids=E('div','kids');var w=P.where(real(full)+'/x.json');
   if(depth==0&&k[0]=='◆')h.prepend(dot(k.slice(1)));
   if(w)d.dataset.reg=w.reg.replace(/^tags\//,'');d.classList.toggle('open',!!op[full]);h.style.paddingLeft=depth*10+'px';
   h.onclick=e=>{if(e.target.tagName=='SELECT'||e.target.classList.contains('bk'))return;op[full]=!op[full]||undefined;d.classList.toggle('open',!!op[full]);LS.set('side:'+VIEW+':'+name,op)};
   if(!(VIEW=='b'&&depth==0))bkBtn(h,real(full)+'/');
   d.append(h,kids);el.append(d);dir(v,full+'/',kids,depth+1)}
  else{var r=E('div','row f',k.replace(/\.json$/,'')),f=pk.files[v],w2=P.where(v),wn=P.warn(v);(rows[v]=rows[v]||[]).push(r);r.style.paddingLeft=depth*10+'px';
   if(w2)r.dataset.reg=w2.reg.replace(/^tags\//,'');if(!/\.json$/.test(v))r.classList.add('bin');
   if(wn.length){r.classList.add('warn');r.title=wn.join('\n')}if(f.err)r.classList.add('bad');else if(w2&&S.root[w2.reg]&&f.j!==undefined&&Object.keys(S.check(f.j,S.root[w2.reg]).bad).length)r.classList.add('inv');if(f.md)r.classList.add('noted');
   // hover the counts, not the file: ← lights what uses it, → lights what it uses
   var o=(pk.out[v]||[]).length,i=(pk.inn[v]||[]).length,dg=E('i','deg');
   if(VIEW!='b')P.bOf(pk,v).forEach(b=>dg.append(dot(b)));
   [[i,'←','usedby'],[o,'→','uses']].forEach(([n,a,c])=>{if(!n)return;var b=E('b','h'+c,a+n);b.onmouseenter=()=>near(v,c,1);b.onmouseleave=()=>near(v,c,0);dg.append(b)});
   r.append(dg);bkBtn(r,v);r.onclick=e=>{if(e.target.tagName!='SELECT'&&!e.target.classList.contains('bk'))open(v)};el.append(r)}})})(tr,'',sb,0);
 if(cur)reveal(cur);bkPane()}
// ⊞ on a sidebar row: put this file or folder in a bucket, or take it out
function bkBtn(row,p){var b=E('b','bk','⊞');b.title='buckets';row.append(b);b.onclick=e=>{e.stopPropagation();var B=pk.meta.buckets,bn=Object.keys(B).sort(),
 o=bn.map(x=>(B[x].indexOf(p)>=0?'− remove from ':P.inB(pk,x,p)?'· (via folder) ':'+ add to ')+x).concat('+ new bucket…');
 menu(row,o,c=>{if(c[0]=='·')return;snap([]);if(c=='+ new bucket…'){var n=prompt('bucket name (e.g. terrain, villages, economy)');if(!n||!n.trim())return;B[n=n.trim()]=B[n]||[];B[n].push(p)}
  else{var x=c.replace(/^[−+] (remove from|add to) /,'');c[0]=='−'?B[x].splice(B[x].indexOf(p),1):B[x].push(p)}dirty=1;side()})}}
// hover a file: light its neighbours, and the shut folders they hide in
function near(p,c,on){var lit=t=>(rows[t]||[]).forEach(r0=>{for(var r=r0;r&&r.id!='side';r=r.parentNode)(r.classList.contains('dir')?r.firstChild:r==r0?r:null)?.classList.toggle(c,on)});
 c=='uses'?(pk.out[p]||[]).forEach(e=>e.to.forEach(lit)):(pk.inn[p]||[]).forEach(lit)}
// buckets pane: what each bucket needs from the others, pull loose deps in, export one pack per bucket
function bkPane(){var b=$('#bk .body'),B=pk.meta.buckets,bn=Object.keys(B).sort();b.textContent='';
 if(!bn.length){b.append(E('div','dim','no buckets yet. hover a file or folder in the sidebar and click ⊞'));return}
 bn.forEach(x=>{var n=P.need(pk,x),fs=P.bFiles(pk,x),d=E('div','bkr'),h=E('div','bkh');h.append(dot(x),E('b',0,x),E('span','dim',' '+fs.length+' files '));
  var ex=E('a',0,'export');ex.onclick=()=>dl(P.dumpB(pk,x),name+'-'+x);var rn=E('a',0,'rename');rn.onclick=()=>{var t=prompt('rename bucket',x);if(!t||!(t=t.trim())||t==x||B[t])return;snap([]);B[t]=B[x];delete B[x];dirty=1;side()};
  var rm=E('a',0,'×');rm.title='delete bucket (files stay)';rm.onclick=()=>{snap([]);delete B[x];dirty=1;side()};h.append(ex,rn,rm);d.append(h);
  var ks=Object.keys(n).sort();if(!ks.length)d.append(E('div','ok','✓ stands alone'));
  ks.forEach(k=>{var l=E('details','nd'),sm=E('summary',0,k?'needs '+n[k].length+' from ':'needs '+n[k].length+' with no bucket ');if(k)sm.append(dot(k),E('span',0,k));
   if(!k){var pl=E('a','pull','pull them in');pl.onclick=e=>{e.preventDefault();snap([]);B[x].push(...n['']);dirty=1;side()};sm.append(pl)}
   l.append(sm);n[k].forEach(t=>{var a=E('a','nf',t.replace(/^data\//,''));a.onclick=()=>open(t);l.append(a)});d.append(l)});b.append(d)});
 var lo=Object.keys(pk.files).filter(p=>/^data\//.test(p)&&!P.bOf(pk,p).length).length;b.append(E('div','dim',lo+' data files in no bucket'));
 var all=E('a','pull','export every bucket as its own pack');all.onclick=()=>bn.forEach(x=>dl(P.dumpB(pk,x),name+'-'+x));b.append(all)}
function dl(files,nm){var a=E('a');a.href=URL.createObjectURL(P.zip(files));a.download=nm+'.zip';a.click()}
$('#view').onclick=()=>{VIEW=VIEW=='b'?'f':'b';LS.set('view',VIEW);side()};
function reveal(p){document.querySelectorAll('#side .cur').forEach(x=>x.classList.remove('cur'));(rows[p]||[]).forEach(r=>{r.classList.add('cur');
 for(var d=r.parentNode;d&&d.id!='side';d=d.parentNode)if(d.classList.contains('dir'))d.classList.add('open');r.scrollIntoView({block:'nearest'})})}

// ---------- open + editor
function open(p){cur=p;LS.set('last:'+name,p);var ed=$('#ed');ed.textContent='';
 $('#fname').textContent=p||'drop a pack folder or zip, or paste json';if(!p){code();note();links();return}reveal(p);
 var f=pk.files[p];if(f.j===undefined){ed.append(E('pre','raw',f.err?'json error: '+f.err:typeof f.t=='string'?f.t:'(binary, '+f.t.length+' bytes, passed through on export)'))}
 else{var w=P.where(p),rt=w&&S.root[w.reg];CK=rt?S.check(f.j,rt):null;ed.append(node(f.j,'',null,0))}code();note();links()}
function folds(){return LS.get('fold:'+name+':'+cur,{})}
function setFold(k,v){var f=folds();v?f[k]=1:delete f[k];LS.set('fold:'+name+':'+cur,f)}
function labels(){return pk.meta.labels[cur]=pk.meta.labels[cur]||{}}
// one tree row. every obj/arr folds. alt-click folds the whole branch
function node(v,ptr,key,dep){var k=C.kind(v),box=E('div','n '+k),row=E('div','row'),fo=folds();box.dataset.p=ptr;
 if(key!=null)row.append(E('span','k',key));
 if(CK&&CK.bad[ptr]){row.classList.add('bad');row.title=CK.bad[ptr].join('\n')}
 if(k=='obj'||k=='arr'){var n=k=='arr'?v.length:Object.keys(v).length,tw=E('b','tw');row.prepend(tw);
  row.append(E('span','sum',(k=='arr'?'['+n+']':'{'+n+'}')+(v.type?' '+String(v.type).replace('minecraft:',''):'')));
  if(fo[ptr])box.classList.add('shut');
  tw.onclick=e=>{var s=!box.classList.contains('shut');(e.altKey?[box,...box.querySelectorAll('.n.obj,.n.arr,.grp')]:[box]).forEach(b=>{b.classList.toggle('shut',s);setFold(b.dataset.p||b.dataset.g,s)})};
  var add=E('b','act','+');add.title='add';add.onclick=()=>addTo(v,ptr,k,row);row.append(add)}
 // density spots: wrap in a tweak node, or unwrap (keep what's inside, bump it up). no-op wrappers get a badge
 if(CK&&CK.kind[ptr]=='d'){var nop=S.nop(v);if(nop){row.classList.add('nop');row.append(E('span','nopb','no-op'))}
  var wr=E('b','act','⤓');wr.title='wrap in add 0 / mul 1 / cache / clamp';wr.onclick=()=>wrap(ptr,row);row.append(wr);
  if(k=='obj'&&S.inner(v).length){var uw=E('b','act','⤒');uw.title='unwrap: drop this '+S.ty(v.type)+', keep what is inside';uw.onclick=()=>unwrap(ptr,v,row);row.append(uw)}}
 else row.append(val(v,ptr));
 if(ptr){var x=E('b','act','×');x.title='delete';x.onclick=()=>{C.del(pk.files[cur].j,ptr);edit(1)};row.append(x)}
 if(ptr&&!labels()[ptr]){var lb=E('b','addlab','✎');lb.title='insert a label here: folds this row and the ones after it, up to the next label';lb.onclick=()=>label(ptr);row.prepend(lb)}
 box.append(row);
 if(k=='obj'||k=='arr'){var kids=E('div','kids'),ks=k=='arr'?v.map((_,i)=>i):Object.keys(v),L=labels(),g=null;
  // labels open a foldable group that runs until the next labelled sibling. long unlabelled arrays chunk by 20
  var lab=ks.some(c=>L[ptr+'/'+C.esc(c)]!=null);
  ks.forEach((c,i)=>{var cp=ptr+'/'+C.esc(c),t=L[cp];
   if(t!=null||(!lab&&k=='arr'&&v.length>CHUNK*1.5&&i%CHUNK==0)){var gk='g'+cp;g=E('div','grp'+(t!=null?' lab':''));g.dataset.g=gk;
    var gh=E('div','row gh'),gt=E('b','tw');gh.append(gt,E('span','lt',t!=null?t:'['+i+'–'+(Math.min(i+CHUNK,v.length)-1)+']'));
    if(t!=null){gh.lastChild.onclick=()=>label(cp);gh.lastChild.title='click to rename';var lx=E('b','act','×');lx.title='remove label';lx.onclick=()=>{snap([cur]);delete labels()[cp];dirty=1;open(cur)};gh.append(lx)}
    if(fo[gk]??(t==null))g.classList.add('shut');let G=g;gt.onclick=()=>{var s=!G.classList.contains('shut');G.classList.toggle('shut',s);setFold(G.dataset.g,s)};
    var gb=E('div','kids');g.append(gh,gb);kids.append(g);g=gb}
   (g||kids).append(node(v[c],cp,c,dep+1))});box.append(kids)}
 return box}
function val(v,ptr){var k=C.kind(v),kt=CK&&CK.kind[ptr];
 if(kt=='type'||kt&&kt.slice(0,2)=='e:'){var os=kt=='type'?Object.keys(S.DF).map(t=>'minecraft:'+t):kt.slice(2).split('|'),sel=E('select','v pick');
  if(os.indexOf(v)<0&&!(kt=='type'&&os.indexOf('minecraft:'+v)>=0))os=[v].concat(os);os.forEach(o=>{var e=E('option',0,o);e.selected=o==v||o=='minecraft:'+v;sel.append(e)});
  sel.onchange=()=>{var j=pk.files[cur].j;C.set(j,ptr,sel.value);
   if(kt=='type'){var par=C.get(j,ptr.replace(/\/[^\/]*$/,'')),fs=S.fields('d',par);fs&&S.fill(fs.slice(1),par)}edit(1)};return sel}
 if(k=='boolean'){var c=E('input');c.type='checkbox';c.checked=v;c.onchange=()=>{C.set(pk.files[cur].j,ptr,c.checked);edit()};return c}
 var i=E('input','v '+k);i.value=k=='null'?'null':String(v);i.size=Math.max(4,Math.min(48,i.value.length+1));
 i.onchange=()=>{var s=i.value,o=k=='number'?(isNaN(+s)||s.trim()==''?s:+s):k=='null'&&s=='null'?null:s;C.set(pk.files[cur].j,ptr,o);edit(typeof o!=k&&!(k=='null'&&o===null))};
 if(k=='string'){var r=(pk.out[cur]||[]).find(e=>e.ptr==ptr);if(r){i.classList.add(r.dang?'dang':'ref');if(r.dang)i.title='no file in this pack has this id';
  else{var w=E('span','rw');w.append(i);r.to.forEach(t=>{var j=E('b','jump','↗');j.title=t;j.onclick=()=>open(t);w.append(j)});return w}}}
 return i}
// move labels + folds that live under one pointer to another, drop ones under a dropped branch
function relabel(from,to,stay){var L=labels(),o={},a=L[stay];for(var p in L)if(p!=stay)p==from||p.indexOf(from+'/')==0?o[to+p.slice(from.length)]=L[p]:o[p]=L[p];
 if(a!=null)o[stay]=o[stay]!=null&&o[stay]!=a?a+' / '+o[stay]:a;pk.meta.labels[cur]=o}  // the label above this row stays, merged if two land on it
function put(ptr,v){var f=pk.files[cur];ptr?C.set(f.j,ptr,v):f.j=v}
function menu(row,opts,fn){var sel=E('select','pick');sel.append(E('option',0,'…'));opts.forEach(o=>sel.append(E('option',0,o)));
 sel.onchange=()=>fn(opts[sel.selectedIndex-1]);sel.onblur=()=>sel.remove();row.append(sel);sel.focus();try{sel.showPicker()}catch(e){}}
function cut(ptr,v,k){var L=labels();for(var p in L)if(p.indexOf(ptr+'/')==0&&!(p==ptr+'/'+k||p.indexOf(ptr+'/'+k+'/')==0))delete L[p];relabel(ptr+'/'+k,ptr,ptr);put(ptr,v[k])}
function unwrap(ptr,v,row){var go=k=>{cut(ptr,v,k);edit()};
 var n=S.nop(v),ins=S.inner(v);n?go(n):ins.length==1?go(ins[0]):menu(row,ins,go)}
function wrap(ptr,row){var v=C.get(pk.files[cur].j,ptr);menu(row,['add 0','mul 1','cache','clamp -1 1'],o=>{
 var w=o=='add 0'?{type:'minecraft:add',left:v,right:0}:o=='mul 1'?{type:'minecraft:mul',left:v,right:1}:o=='cache'?{type:'minecraft:cache',input:v}:{type:'minecraft:clamp',input:v,min:-1,max:1};
 relabel(ptr,ptr+'/'+(w.left!==undefined?'left':'input'),ptr);put(ptr,w);edit()})}
// ---------- undo: every change snapshots the touched files' text + the label file. ctrl+z / ctrl+shift+z
function snap(ps){UND.push({fs:ps.map(p=>[p,pk.files[p].t]),m:MS});RED=[];setTimeout(()=>MS=JSON.stringify(pk.meta))}
function back(A,B){var e=A.pop();if(!e)return;B.push({fs:e.fs.map(([p])=>[p,pk.files[p].t]),m:JSON.stringify(pk.meta)});
 e.fs.forEach(([p,t])=>P.put(pk,p,t));pk.meta=C.meta(e.m);MS=e.m;dirty=1;P.scan(pk);side();open(e.fs.length==1?e.fs[0][0]:cur)}
document.addEventListener('keydown',e=>{if(!(e.ctrlKey||e.metaKey)||/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))return;
 var k=e.key.toLowerCase();if(k=='z'||k=='y'){e.preventDefault();k=='y'||e.shiftKey?back(RED,UND):back(UND,RED)}});
// nuke no-ops: deepest first, skip any with a label on it (labelled = on purpose). one undo step for the lot
function nuke(ps){var was=cur,n=0,hit=[];ps=ps.filter(p=>{var w=P.where(p);return w&&S.root[w.reg]=='d'&&pk.files[p].j!==undefined});
 ps.forEach(p=>{cur=p;var j=()=>pk.files[p].j,c=0,old=pk.files[p].t,L=labels();
  for(;;){var k=S.check(j(),'d').kind,q=Object.keys(k).filter(x=>k[x]=='d'&&S.nop(C.get(j(),x))&&L[x]==null).sort((a,b)=>b.length-a.length)[0];
   if(q==null)break;var v=C.get(j(),q);cut(q,v,S.nop(v));c++;L=labels()}
  if(c){hit.push([p,old]);pk.files[p].t=C.emit(j(),C.indent(old));n+=c}});
 cur=was;if(!n)return 0;UND.push({fs:hit,m:MS});RED=[];MS=JSON.stringify(pk.meta);dirty=1;P.scan(pk);side();open(cur);return n+' no-ops in '+hit.length+' file'+(hit.length>1?'s':'')}
$('#nuke').onclick=()=>{var r=nuke(Object.keys(pk.files));$('#fname').textContent=r?'nuked '+r+'. ctrl+z puts them back':'no unlabelled no-ops in this pack'};
// unfold down to a pointer and flash it
function goto(p){var n=$('#ed').querySelector('.n[data-p="'+CSS.escape(p)+'"]');if(!n)return;for(var e=n.parentNode;e&&e.id!='ed';e=e.parentNode)e.classList&&e.classList.contains('shut')&&e.classList.remove('shut');
 n.scrollIntoView({block:'center'});n.firstChild.classList.add('flash');setTimeout(()=>n.firstChild.classList.remove('flash'),900)}
function addTo(v,ptr,k,row){var fs=k=='obj'&&CK&&CK.kind[ptr]&&S.fields(CK.kind[ptr],v);
 if(fs){var miss=fs.filter(f=>!(f.k in v));if(!miss.length)return;var sel=E('select','pick');sel.append(E('option',0,'add field…'));
  miss.forEach(f=>sel.append(E('option',0,f.k+(f.opt?' (optional)':''))));sel.onchange=()=>{var f=miss[sel.selectedIndex-1];v[f.k]=S.blank(f.t);setFold(ptr,0);edit(1)};
  sel.onblur=()=>sel.remove();row.append(sel);sel.focus();try{sel.showPicker()}catch(e){}return}
 if(k=='arr'){v.push(v.length?JSON.parse(JSON.stringify(v[v.length-1])):0);setFold(ptr,0);return edit(1)}
 var key=prompt('new key');if(!key)return;var t=prompt('value as json',0);try{v[key]=JSON.parse(t)}catch(e){v[key]=t}setFold(ptr,0);edit(1)}
function label(ptr){if(!ptr)return;var L=labels(),t=prompt('label for '+ptr+' (empty removes)',L[ptr]||'');if(t==null)return;snap([cur]);t.trim()?L[ptr]=t.trim():delete L[ptr];dirty=1;open(cur)}
// after any change: re-emit, rescan refs, redraw what depends on it. keep scroll
function edit(){var f=pk.files[cur];snap([cur]);f.t=C.emit(f.j,C.indent(f.t));dirty=1;P.scan(pk);
 var s=$('#ed').scrollTop,a=document.activeElement,fp=a&&a.closest&&a.closest('.n')&&a.closest('.n').dataset.p;open(cur);$('#ed').scrollTop=s;
 if(fp!=null){var n=$('#ed').querySelector('.n[data-p="'+CSS.escape(fp)+'"] input');n&&n.focus()}}

// ---------- panes: code, note, links. drag by bar, css resize, layout saved
function code(){var ta=$('#code textarea');if(document.activeElement==ta)return;var f=cur&&pk.files[cur];ta.value=f&&typeof f.t=='string'?f.t:''}
var ct;$('#code textarea').oninput=e=>{clearTimeout(ct);ct=setTimeout(()=>{var f=pk.files[cur],t=e.target.value;if(!f)return;
 try{f.j=JSON.parse(t);snap([cur]);f.t=t;f.err=null;dirty=1;$('#code .bar').classList.remove('bad');P.scan(pk);var s=$('#ed').scrollTop;var a=document.activeElement;open(cur);$('#ed').scrollTop=s;a.focus()}
 catch(x){$('#code .bar').classList.add('bad');$('#code .bar').title=x.message}},300)};
function note(){var ta=$('#note textarea');ta.value=cur&&pk.files[cur].md||'';ta.disabled=!cur}
$('#note textarea').oninput=e=>{var f=pk.files[cur];if(!f)return;f.md=e.target.value.trim()?e.target.value:undefined;dirty=1;(rows[cur]||[]).forEach(r=>r.classList.toggle('noted',!!f.md))};
function links(){var b=$('#links .body');b.textContent='';if(!cur)return;
 var li=(h,a,fn)=>{if(!a.length)return;b.append(E('h4',0,h));a.forEach(x=>{var d=E('div','li');fn(x,d);b.append(d)})};
 li('warnings',P.warn(cur),(w,d)=>d.textContent=w);
 var nn=CK&&Object.keys(CK.kind).some(p=>CK.kind[p]=='d'&&S.nop(C.get(pk.files[cur].j,p)));if(nn){var nb=E('a','nk','☢ nuke this file’s no-ops (labelled ones stay)');nb.onclick=()=>{var r=nuke([cur]);$('#fname').textContent=r?'nuked '+r+'. ctrl+z puts them back':'every no-op here has a label, so none were touched'};b.append(nb)}
 li('no-ops',CK?Object.keys(CK.kind).filter(p=>CK.kind[p]=='d'&&S.nop(C.get(pk.files[cur].j,p))):[],(p,d)=>{var a=E('a','at',p||'/');a.onclick=()=>goto(p);d.append(a,E('span',0,S.ty(C.get(pk.files[cur].j,p).type)))});
 li('problems',CK?Object.keys(CK.bad):[],(p,d)=>{var a=E('a','at',p||'/');a.onclick=()=>goto(p);d.append(a,E('span','dang',CK.bad[p].join('; ')))});
 li('uses',(pk.out[cur]||[]).filter(e=>!e.dang),(e,d)=>{d.append(E('span','at',e.ptr||'/'));e.to.forEach(t=>{var a=E('a',0,t.replace(/^data\//,''));a.onclick=()=>open(t);d.append(a)})});
 li('dangling',(pk.out[cur]||[]).filter(e=>e.dang),(e,d)=>{d.append(E('span','at',e.ptr),E('span','dang',e.v))});
 li('used by',pk.inn[cur]||[],(t,d)=>{var a=E('a',0,t.replace(/^data\//,''));a.onclick=()=>open(t);d.append(a)})}
document.querySelectorAll('.pane').forEach(p=>{var id=p.id,r=LS.get('pane:'+id);if(r)Object.assign(p.style,r);
 var save=()=>LS.set('pane:'+id,{left:p.style.left,top:p.style.top,width:p.offsetWidth+'px',height:p.offsetHeight+'px',display:p.style.display});
 p.querySelector('.bar').onpointerdown=e=>{if(e.target.tagName=='B')return;var x=e.clientX-p.offsetLeft,y=e.clientY-p.offsetTop;p.style.zIndex=++Z;
  onpointermove=m=>{p.style.left=Math.max(0,m.clientX-x)+'px';p.style.top=Math.max(0,m.clientY-y)+'px'};onpointerup=()=>{onpointermove=onpointerup=null;save()}};
 p.onpointerup=save;p.querySelector('.x').onclick=()=>{p.style.display='none';save()};
 $('#t-'+id).onclick=()=>{p.style.display=p.style.display=='none'?'':'none';save()}});
$('#foldall').onclick=()=>{var s=FA=!FA;$('#ed').querySelectorAll('.n.obj,.n.arr,.grp').forEach(b=>{if(b.dataset.p==='')return;b.classList.toggle('shut',s);setFold(b.dataset.p||b.dataset.g,s)})};
open(null);
