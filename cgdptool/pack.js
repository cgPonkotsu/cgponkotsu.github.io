// pack.js: the pack in memory. paths, ids, ref graph, zip in/out. no dom.
var C=typeof module!='undefined'?require('./core.js'):window.C;
var P={};
P.ok=/^[a-z0-9_.\-\/]+$/;            // legal resource path chars
P.WG='biome configured_carver configured_feature density_function noise noise_settings placed_feature processor_list structure structure_set template_pool world_preset flat_level_generator_preset multi_noise_biome_source_parameter_list'.split(' ');
// path -> {ns,reg,id,tag} or null. data/<ns>/<reg..>/<name>.<ext>
P.where=path=>{var s=path.split('/');if(s[0]!='data'||s.length<4)return null;
 var ns=s[1],r=s.slice(2),tag=r[0]=='tags',n=(tag?1:0)+(r[tag?1:0]=='worldgen'?2:1);
 var reg=r.slice(0,n).join('/'),rest=r.slice(n).join('/').replace(/\.[^.\/]+$/,'');
 return {ns,reg,tag,id:(tag?'#':'')+ns+':'+rest,ext:(/\.([^.\/]+)$/.exec(path)||[])[1]||''}};
// soft warnings for a path. only things i'm sure of: bad chars, unknown worldgen folder
P.warn=path=>{var w=P.where(path),o=[];if(!w)return o;
 if(!P.ok.test(path))o.push('illegal char in path (a-z 0-9 _ . - / only): minecraft skips this file');
 var r=w.reg.replace(/^tags\//,'').split('/');
 if(r[0]=='worldgen'&&!w.tag&&P.WG.indexOf(r[1])<0)o.push('worldgen/'+r[1]+' is not a registry folder i know');
 if(w.ext=='nbt'&&w.reg!='structure')o.push('structure templates (.nbt) only load from data/'+w.ns+'/structure/');
 return o};

// pack = {files:{path:{t:text|bytes, j:json, err, md}}, idx:{id:[paths]}, out:{path:[ref]}, inn:{path:[path]}}
P.make=()=>({files:{},idx:{},out:{},inn:{},meta:C.meta()});
P.put=(pk,path,data)=>{var f=pk.files[path]=pk.files[path]||{};f.t=data;
 if(/\.json$/.test(path)&&typeof data=='string'){try{f.j=JSON.parse(data);f.err=null}catch(e){f.err=e.message}}};
P.ID=/^(#?)(?:([a-z0-9_.\-]+):)?([a-z0-9_.\-\/]+)$/;
P.index=pk=>{pk.idx={};for(var p in pk.files){var w=P.where(p);if(w&&/^(json|nbt|mcfunction)$/.test(w.ext))(pk.idx[w.id]=pk.idx[w.id]||[]).push(p)}};
// every string that names a file in the pack is an edge. ns:id not in pack and not minecraft = dangling
P.refs=(pk,path)=>{var f=pk.files[path],o=[];if(!f||!f.j)return o;
 C.walk(f.j,(v,ptr)=>{if(typeof v!='string'||/\/type$/.test(ptr))return;var m=P.ID.exec(v);if(!m)return;
  var id=m[1]+(m[2]||'minecraft')+':'+m[3],to=(pk.idx[id]||[]).filter(x=>x!=path);
  if(to.length)o.push({ptr,v,to});else if(m[2]&&m[2]!='minecraft')o.push({ptr,v,to:[],dang:1})});return o};
P.scan=pk=>{P.index(pk);pk.out={};pk.inn={};
 for(var p in pk.files){var r=pk.out[p]=P.refs(pk,p);r.forEach(e=>e.to.forEach(t=>{var a=pk.inn[t]=pk.inn[t]||[];a.indexOf(p)<0&&a.push(p)}))}};
// the .md beside a .json
P.side=p=>p.replace(/\.json$/,'.md');

// ---- zip. read: stored+deflate via DecompressionStream. write: stored, crc32
P.crcT=(()=>{var t=new Uint32Array(256);for(var n=0;n<256;n++){var c=n;for(var k=0;k<8;k++)c=c&1?0xEDB88320^c>>>1:c>>>1;t[n]=c}return t})();
P.crc=b=>{var c=~0;for(var i=0;i<b.length;i++)c=P.crcT[(c^b[i])&255]^c>>>8;return ~c>>>0};
P.inflate=async b=>new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
P.unzip=async buf=>{var b=new Uint8Array(buf),d=new DataView(buf),e=b.length-22;
 while(e>0&&d.getUint32(e,1)!=0x06054b50)e--;var n=d.getUint16(e+10,1),o=d.getUint32(e+16,1),r={},td=new TextDecoder;
 for(var i=0;i<n;i++){var m=d.getUint16(o+10,1),cs=d.getUint32(o+20,1),nl=d.getUint16(o+28,1),xl=d.getUint16(o+30,1),cl=d.getUint16(o+32,1),lo=d.getUint32(o+42,1);
  var name=td.decode(b.subarray(o+46,o+46+nl));o+=46+nl+xl+cl;if(name.endsWith('/'))continue;
  var s=lo+30+d.getUint16(lo+26,1)+d.getUint16(lo+28,1),raw=b.subarray(s,s+cs);
  r[name]=m==8?await P.inflate(raw):raw.slice()}return r};
P.zip=files=>{var te=new TextEncoder,parts=[],cd=[],off=0;
 for(var name in files){var nb=te.encode(name),data=typeof files[name]=='string'?te.encode(files[name]):files[name],c=P.crc(data);
  var h=new DataView(new ArrayBuffer(30));h.setUint32(0,0x04034b50,1);h.setUint16(4,20,1);h.setUint16(6,0x800,1);h.setUint32(14,c,1);h.setUint32(18,data.length,1);h.setUint32(22,data.length,1);h.setUint16(26,nb.length,1);
  var g=new DataView(new ArrayBuffer(46));g.setUint32(0,0x02014b50,1);g.setUint16(4,20,1);g.setUint16(6,20,1);g.setUint16(8,0x800,1);g.setUint32(16,c,1);g.setUint32(20,data.length,1);g.setUint32(24,data.length,1);g.setUint16(28,nb.length,1);g.setUint32(42,off,1);
  parts.push(h,nb,data);cd.push(g,nb);off+=30+nb.length+data.length}
 var sz=cd.reduce((a,x)=>a+x.byteLength,0),n=Object.keys(files).length,e=new DataView(new ArrayBuffer(22));
 e.setUint32(0,0x06054b50,1);e.setUint16(8,n,1);e.setUint16(10,n,1);e.setUint32(12,sz,1);e.setUint32(16,off,1);
 return new Blob(parts.concat(cd,[e]),{type:'application/zip'})};
// raw files -> pack. bytes that look like text are decoded for json/md/mcmeta/mcfunction
P.load=raw=>{var pk=P.make(),td=new TextDecoder,root=P.root(Object.keys(raw));
 for(var k in raw){var p=k.slice(root.length);if(!p)continue;var v=raw[k];
  if(/\.(json|md|mcmeta|mcfunction|txt)$/.test(p)&&typeof v!='string')v=td.decode(v);
  if(p==C.META){pk.meta=C.meta(v);continue}
  if(/\.md$/.test(p)&&raw[root+p.replace(/\.md$/,'.json')]!=null){(pk.files[p.replace(/\.md$/,'.json')]=pk.files[p.replace(/\.md$/,'.json')]||{}).md=v;continue}
  P.put(pk,p,v)}
 P.scan(pk);return pk};
// strip a shared wrapper folder ("mypack/data/..." -> "data/...")
P.root=ks=>{var d=ks.find(k=>/(^|\/)(data|pack\.mcmeta)/.test(k));if(!d)return '';var m=/^(.*?)(data\/|pack\.mcmeta)/.exec(d);return m?m[1]:''};
P.dump=pk=>{var o={},L=pk.meta.labels;for(var k in L)if(!Object.keys(L[k]).length)delete L[k];if(Object.keys(L).length||Object.keys(pk.meta.buckets).length)o[C.META]=C.emit(pk.meta);for(var p in pk.files){var f=pk.files[p];if(f.t!=null)o[p]=f.t;if(f.md)o[P.side(p)]=f.md}return o};
// ---- buckets: your own grouping on top of minecraft's folders. one source tree, so overlaps can't drift apart
P.inB=(pk,b,p)=>(pk.meta.buckets[b]||[]).some(e=>e.endsWith('/')?p.indexOf(e)==0:p==e);
P.bOf=(pk,p)=>Object.keys(pk.meta.buckets).filter(b=>P.inB(pk,b,p));
P.bFiles=(pk,b)=>Object.keys(pk.files).filter(p=>P.inB(pk,b,p));
// what a bucket reaches but doesn't hold (through loose files too) through refs that it doesn't hold, grouped by which bucket does hold it ('' = no bucket)
P.need=(pk,b)=>{var seen={},q=P.bFiles(pk,b),o={};q.forEach(p=>seen[p]=1);
 while(q.length){var p=q.pop();(pk.out[p]||[]).forEach(e=>e.to.forEach(t=>{if(seen[t])return;seen[t]=1;if(P.inB(pk,b,t))return q.push(t);
  var bs=P.bOf(pk,t);bs.length?bs.forEach(x=>(o[x]=o[x]||[]).push(t)):((o['']=o['']||[]).push(t),q.push(t))}))}  // stop at other buckets: they bring their own deps
 return o};
// one bucket as its own pack: its files + pack.mcmeta/pack.png + its notes and labels
P.dumpB=(pk,b,extra)=>{var o={},L={},keep=p=>P.inB(pk,b,p)||(extra||[]).indexOf(p)>=0||/^pack\.(mcmeta|png)$/.test(p);
 for(var p in pk.files)if(keep(p)){var f=pk.files[p];if(f.t!=null)o[p]=f.t;if(f.md)o[P.side(p)]=f.md;if(pk.meta.labels[p])L[p]=pk.meta.labels[p]}
 if(Object.keys(L).length)o[C.META]=C.emit({labels:L});return o};
if(typeof module!='undefined')module.exports=P;
