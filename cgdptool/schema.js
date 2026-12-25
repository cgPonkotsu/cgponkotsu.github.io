// schema.js: what a file is allowed to say. 26.3 names, taken from the vanilla 26.3 data (misode/mcmeta 26.3-data)
// and the dfbench registry (DeepSlate 0.27.3 checked). one line per type: "field:kind", "field?:kind" = optional.
// kinds: d density (number | id | object)  n number  i id string  e:a|b enum  pt [x,y,z]  L<kind> list  sp spline  O<name> object below
var C=typeof module!='undefined'?require('./core.js'):window.C;
var S={DF:{},O:{}};
S.parse=s=>s?s.split(' ').map(x=>{var m=/^(\w+)(\?)?:(.*)$/.exec(x);return{k:m[1],opt:!!m[2],t:m[3]}}):[];
(()=>{var D=S.DF,f=(ks,s)=>ks.split(' ').forEach(k=>D[k]=s);
 f('abs square cube sqrt negate reciprocal squeeze half_negative quarter_negative log sign blend_density cache','input:d');
 f('add sub mul div min max','left:d right:d');
 f('ceil floor round truncate','input:d multiple?:d');
 f('end_outer_islands beardifier blend_alpha blend_offset','');
 f('shift shift_a shift_b','noise:i');
 D.constant='value:n';D.clamp='input:d min:n max:n';D.lerp='alpha:d first:d second:d';D.pow='base:d exponent:d';
 D.interpolated='input:d cell_size_xz:n cell_size_y:n';
 D.noise='noise:i xz_scale:n y_scale:n shift_x?:d shift_y?:d shift_z?:d';
 D.old_blended_noise='xz_scale:n y_scale:n xz_factor:n y_factor:n smear_scale_multiplier:n';
 D.gradient='axis:e:x|y|z from_coordinate:n to_coordinate:n from_value:n to_value:n tiling?:e:clamp_to_edge|repeat|mirrored_repeat';
 D.slice='axis:e:x|y|z coordinate:n input:d';
 D.range_choice='input:d min_inclusive:n max_exclusive:n when_in_range:d when_out_of_range:d';
 D.interval_select='input:d thresholds:Ln functions:Ld';
 D.find_top_surface='density:d upper_bound:d lower_bound:n cell_height:n';
 D.distance_to_point='point:pt metric:e:euclidean|euclidean_squared|manhattan|chebyshev';
 D.spline='spline:sp';
 D.ore_vein='ore_block:i raw_ore_block:i filler_block:i raw_ore_chance:n density:n richness:n filler_gap:n'; // not in vanilla data: deepslate-checked only
 S.O.noise='base_octave:n base_amplitude:n octave_count?:n amplitude_modifiers?:Ln';
 S.O.point='location:n value:sp derivative:n';
 for(var k in D)D[k]=S.parse(D[k]);for(k in S.O)S.O[k]=S.parse(S.O[k])})();
// which schema a file's root uses, by folder
S.root={'worldgen/density_function':'d','worldgen/noise':'Onoise'};
S.blank=t=>t=='n'||t=='d'||t=='sp'?0:t=='i'?'minecraft:':t=='pt'?[0,0,0]:t[0]=='L'?[]:t.slice(0,2)=='e:'?t.slice(2).split('|')[0]:t[0]=='O'?S.fill(S.O[t.slice(1)],{}):null;
S.fill=(fs,o)=>{fs.forEach(f=>{if(!f.opt&&!(f.k in o))o[f.k]=S.blank(f.t)});return o};
S.ty=v=>String(v).replace(/^minecraft:/,'');
// what fields an object at this spot may have: [fields] or null if unknown
S.fields=(t,v)=>t=='d'&&v&&v.type!=null?(S.DF[S.ty(v.type)]?[{k:'type',t:'type'}].concat(S.DF[S.ty(v.type)]):null)
 :t=='sp'?[{k:'coordinate',t:'d'},{k:'points',t:'LOpoint'}]:t[0]=='O'?S.O[t.slice(1)]:null;
// walk v against kind t. issues -> {ptr:[msg]} ; kinds -> {ptr:t} so the ui knows what each spot is
S.check=(v,t,ptr,out)=>{out=out||{bad:{},kind:{}};ptr=ptr||'';out.kind[ptr]=t;var bad=m=>(out.bad[ptr]=out.bad[ptr]||[]).push(m),k=C.kind(v);
 if(t=='n'){if(k!='number')bad('should be a number')}
 else if(t=='i'){if(k!='string')bad('should be an id string')}
 else if(t.slice(0,2)=='e:'){if(t.slice(2).split('|').indexOf(v)<0)bad('one of: '+t.slice(2).split('|').join(', '))}
 else if(t=='pt'){if(k!='arr'||v.length!=3||v.some(x=>typeof x!='number'))bad('should be [x, y, z]')}
 else if(t[0]=='L'){if(k!='arr')bad('should be a list');else v.forEach((x,i)=>S.check(x,t.slice(1),ptr+'/'+i,out))}
 else if(t=='d'||t=='sp'||t[0]=='O'){
  if(t=='d'&&(k=='number'||k=='string'))return out;
  if(t=='sp'&&k=='number')return out;
  if(k!='obj'){bad(t=='d'?'should be a number, an id or a density function':t=='sp'?'should be a number or a spline':'should be an object');return out}
  if(t=='d'&&v.type==null){bad('missing type');return out}
  var fs=S.fields(t,v);if(!fs){bad('unknown type '+v.type);out.kind[ptr+'/type']='type';return out}
  fs.forEach(f=>{if(f.k in v)f.t=='type'?out.kind[ptr+'/type']='type':S.check(v[f.k],f.t,ptr+'/'+C.esc(f.k),out);else if(!f.opt)bad('missing '+f.k)});
  for(var x in v)if(!fs.some(f=>f.k==x))(out.bad[ptr+'/'+C.esc(x)]=out.bad[ptr+'/'+C.esc(x)]||[]).push('not a field here'+(v.type?' ('+S.ty(v.type)+')':''))}
 return out};
// no-op wrappers: add/sub 0, mul/div 1 -> the side worth keeping, else null
S.nop=v=>{if(!v||typeof v!='object')return null;var t=S.ty(v.type);
 return t=='add'?(v.left===0?'right':v.right===0?'left':null):t=='mul'?(v.left===1?'right':v.right===1?'left':null):(t=='sub'&&v.right===0)||(t=='div'&&v.right===1)?'left':null};
// what unwrap could keep: the density fields that are present
S.inner=v=>{var fs=S.fields('d',v);return fs?fs.filter(f=>f.t=='d'&&f.k in v).map(f=>f.k):[]};
if(typeof module!='undefined')module.exports=S;
