// core.js: plain json tree + pointers + sidecar notes. no dom. shared with dfbench later.
var C={};
// pointer "/a/0/b" <-> ['a',0,'b']
C.esc=s=>String(s).replace(/~/g,'~0').replace(/\//g,'~1');
C.ptr=k=>k.length?'/'+k.map(C.esc).join('/'):'';
C.keys=p=>p?p.slice(1).split('/').map(s=>s.replace(/~1/g,'/').replace(/~0/g,'~')):[];
C.get=(o,p)=>C.keys(p).reduce((a,k)=>a==null?a:a[k],o);
C.set=(o,p,v)=>{var k=C.keys(p),l=k.pop(),t=k.reduce((a,x)=>a[x],o);t[l]=v};
C.del=(o,p)=>{var k=C.keys(p),l=k.pop(),t=k.reduce((a,x)=>a[x],o);Array.isArray(t)?t.splice(l,1):delete t[l]};
C.kind=v=>v===null?'null':Array.isArray(v)?'arr':typeof v=='object'?'obj':typeof v;
// keep the file's own indent on the way out
C.indent=t=>{var m=/\n([ \t]+)\S/.exec(t);return m?m[1]:'\t'};
C.emit=(v,ind)=>JSON.stringify(v,null,ind||'\t');
C.walk=(v,f,p)=>{p=p||'';f(v,p);if(v&&typeof v=='object')for(var k in v)C.walk(v[k],f,p+'/'+C.esc(k))};

// labels live in <pack>/.cgdp.json: {labels:{"path":{"/ptr":"text"}}}. notes are plain .md beside the file
C.META='.cgdp.json';
C.meta=t=>{try{var m=JSON.parse(t||'{}')}catch(e){m={}}m.labels=m.labels||{};m.buckets=m.buckets||{};return m};
// buckets: {name:[entries]}. an entry is a file path, or a folder path ending in / (covers files added later too)
if(typeof module!='undefined')module.exports=C;
