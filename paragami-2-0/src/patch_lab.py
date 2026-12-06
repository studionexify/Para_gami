import re,sys,json
W='/tmp/claude-0/s/332193745801/scratchpad/work/'
s=open(W+'lab_p.html').read()
def rep(old,new,count=1):
    global s
    n=s.count(old)
    if n!=count: sys.exit('FAIL (%d matches, wanted %d): %s'%(n,count,old[:90]))
    s=s.replace(old,new)
# ---------- CSS ----------
rep('grid-template-columns:repeat(4,1fr);gap:2px;padding:8px 8px 0','grid-template-columns:repeat(5,1fr);gap:2px;padding:8px 8px 0')
rep('</style>','''.pad{display:flex;flex-direction:column;gap:6px;margin:4px 0 8px}.pad canvas{width:100%;max-width:260px;aspect-ratio:1;border:1px solid var(--line);border-radius:12px;background:#fffdf9;touch-action:none;cursor:crosshair}.padbar{display:flex;flex-wrap:wrap;gap:4px}.padbar .btn[aria-pressed=true]{background:var(--ink);color:#fff}.padctl{display:flex;flex-direction:column;gap:2px}.note{font-size:11.5px;line-height:1.35;color:var(--mute);margin:0}.photo{display:flex;flex-direction:column;gap:6px;margin:4px 0 8px}.ptabs button{font-size:11.5px}</style>''')
# ---------- HTML ----------
rep('''</svg>Colour</button>
</div>''','''</svg>Colour</button>
<button type="button" role="tab" id="pt-cut" data-t="cut" aria-controls="pp-cut" aria-selected="false" tabindex="-1"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="2"/><circle cx="15.5" cy="8.5" r="2"/><circle cx="8.5" cy="15.5" r="2"/><circle cx="15.5" cy="15.5" r="2"/></svg>Cut</button>
</div>''')
rep('<div class="pp" id="pp-colour" role="tabpanel" aria-labelledby="pt-colour" hidden></div>','<div class="pp" id="pp-colour" role="tabpanel" aria-labelledby="pt-colour" hidden></div>\n<div class="pp" id="pp-cut" role="tabpanel" aria-labelledby="pt-cut" hidden></div>')
rep('<button class="btn ic" id="undo"','''<button class="btn ic" id="dice" type="button" title="New seeds: same structure, new details" aria-label="New seeds"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 4v5h-5"/></svg></button>
<button class="btn ic" id="play" type="button" aria-pressed="false" title="Animate the phase" aria-label="Animate the phase"><svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="m7 4 13 8-13 8z"/></svg></button>
<button class="btn ic" id="undo"''')
# ---------- layer formulas (phase) ----------
rep('f:".5+.5*cos(TAU*(hypot(x-$fx*R,y-$fy*R)/$len-$ph))"','f:".5+.5*cos(TAU*(hypot(x-$fx*R,y-$fy*R)/$len-$ph-phase))"')
rep('/$len+$ph))"','/$len+$ph+phase))"')
rep('+TAU*($twist*hypot(x,y)/R+$ph))"','+TAU*($twist*hypot(x,y)/R+$ph+phase))"')
rep('f:"fbm(x/$size+$seed*7.13,y/$size-$seed*3.71,$oct)"','f:"fbm(x/$size+$seed*7.13+phase*3,y/$size-$seed*3.71,$oct)"')
rep('f:"checker(x,y,$size,$ang)"}}','''f:"checker(x,y,$size,$ang)"},ridged:{n:"Ridged noise",p:[["size","Feature size (mm)",40,10,800,200],["oct","Detail",1,1,6,3],["sharp","Sharpness",.3,.1,4,1.5],["seed","Seed",0,1,99,2]],f:"ridged(x/$size+$seed*7.13+phase*3,y/$size-$seed*3.71,$oct,$sharp)"},photo:{n:"Image",p:[["con","Contrast",0,.05,3,1],["gam","Gamma",.2,.05,3,1],["edge","Edge enhance",0,.05,4,0],["rad","Edge radius (mm)",2,1,60,12]],f:"pimg(x,y,$con,$gam,$edge,$rad)"},ctrl:{n:"Drawn",p:[["base","Background value",0,.05,1,0]],f:"ctrl(x,y,$els,R,$base)"}}''')
# ---------- sections ----------
rep('["tile","Tiling",["square","hex","tri","cairo","polar"]]','["tile","Tiling",["square","hex","tri","cairo","polar","rect","voronoi","sunflower"]]')
rep('["edge","Edge cells",["inside","centre","trim"]]],Ne=','["edge","Edge cells",["inside","centre","trim"]],["tvar","Variation (voronoi irregularity, rect length)",0,.05,1,.8]],Ne=')
rep('["seed","Seed",0,1,999,1]],re=[','["seed","Seed",0,1,999,1],["phase","Phase (animation)",0,.01,1,0]],re=[')
rep('["twist","Twist (\\xB0)",-45,1,45,0]],L={Studio','["twist","Twist (\\xB0)",-45,1,45,0],["inv","Invert relief",["off","on"]]],L={Studio')
FIN='''FIN=[["mode","Finish",["none","dither","halftone","contour"]],["pitch","Pixel / dot pitch (mm)",4,1,300,60],["ang","Screen angle (\\xB0)",0,5,90,45],["lv","Levels (dither)",2,1,8,2],["pat","Dither pattern",["bayer4","bayer8","noise","white"]],["metric","Dot shape (halftone)",["circle","diamond","square","line"]],["hard","Hard dot edge",0,.05,1,.3],["lines","Contour lines",2,1,40,10],["lwid","Line width",.05,.01,.9,.3]],'''
CUT='''CUT=[["mode","Output",["blocks","plate","web","knockout"]],["thick","Plate thickness (mm)",1,.5,60,6],["follow","Thickness follows field",0,.05,1,0],["gap","Gap between pieces (mm)",0,.1,4,0],["hole","Hole shape",["circle","square","diamond","triangle","hexagon","star","cell"]],["pts","Star points",3,1,12,5],["inner","Star inner ratio",.1,.05,.9,.45],["turn","Hole turn (\\xB0)",0,5,355,0],["slope","Turn follows slope",0,.05,1,0],["smin","Hole size where field is 0",0,.02,1,.15],["smax","Hole size where field is 1",0,.02,1,.85],["morph","Shape morph (round to shape)",0,.05,1,1],["mfield","Morph follows field",0,.05,1,0],["web","Minimum web (mm)",.4,.1,10,1.2],["minh","Minimum hole diameter (mm)",.4,.1,10,1.5],["thr","Knockout threshold",0,.01,1,.35]],'''
rep(',le=[["board","Board"',','+FIN+CUT+'le=[["board","Board"')
rep('["mask","Fill mask","#65a30d","\\u25E9",se]],j=e=>','["mask","Fill mask","#65a30d","\\u25E9",se],["finish","Finish","#0891b2","\\u25A4",FIN],["cut","Cut-through","#db2777","\\u25CE",CUT]],j=e=>')
# layer factory + normalising M
rep('({type:e,w:n,blend:a,on:!0,p:{...j(v[e].p),...o}})','({type:e,w:n,blend:a,on:!0,p:{...j(v[e].p),...o},...(e==="ctrl"?{els:[{k:"point",p:[[0,0]],r:.8,v:1,hard:0},{k:"line",p:[[-.9,-.7],[.9,.5]],r:.35,v:.55,hard:0}]}:{})})')
rep('mask:{...j(se),...e.mask},layers:e.layers})','mask:{...j(se),...e.mask},finish:{...j(FIN),...e.finish},cut:{...j(CUT),...e.cut},layers:e.layers.map(l=>{const t=b(l.type,l.w,l.blend,l.p);t.on=l.on!==!1;Array.isArray(l.els)&&(t.els=l.els);return t})})')
# variable-name map
rep('edge:"boardEdge"},space:{sym:"sym",folds:"folds",warp:"warp",wsize:"wsize",seed:"seedN"},relief:{base:"base",amp:"amp",curve:"curve",terr:"terraces",top:"top",point:"pointy",lean:"lean",twist:"twist"},mask:{keep:"keep",ang:"keepSide",fray:"fray",patchy:"patchy",patch:"patch",dir:"directed",seed:"maskSeed"}}',
    'edge:"boardEdge",tvar:"tvar"},space:{sym:"sym",folds:"folds",warp:"warp",wsize:"wsize",seed:"seedN",phase:"phase"},relief:{base:"base",amp:"amp",curve:"curve",terr:"terraces",top:"top",point:"pointy",lean:"lean",twist:"twist",inv:"reliefInv"},mask:{keep:"keep",ang:"keepSide",fray:"fray",patchy:"patchy",patch:"patch",dir:"directed",seed:"maskSeed"},finish:{mode:"fmode",pitch:"fpitch",ang:"fang",lv:"flev",pat:"fpat",metric:"fmetric",hard:"fhard",lines:"flines",lwid:"lwid"},cut:{mode:"cutMode",thick:"cutThick",follow:"cutFollow",gap:"cutGap",hole:"holeShape",pts:"holePts",inner:"holeInner",turn:"holeTurn",slope:"holeSlope",smin:"sizeMin",smax:"sizeMax",morph:"holeMorph",mfield:"morphField",web:"minWeb",minh:"minHole",thr:"cutThr"}}')
# ---------- prelude ----------
rep('const a = k * TAU / n; t += cos(','const a = (k + phase) * TAU / n; t += cos(')
pre=open(W+'snip/prelude_add.js').read().rstrip('\n')
rep('return m === "add" ? a + w * b : lerp(a, r, w) }`,Re=','return m === "add" ? a + w * b : lerp(a, r, w) }'+pre.replace('\\','\\\\')+'`,Re=')
# ---------- compile core ----------
i=s.index('seed(seedN);\nconst cells = grid(tile, width, height, cell)'); j=s.index('});`,"",`// recipe:',i)+3
s=s[:i]+open(W+'snip/core_new.js').read().rstrip('\n').replace('\\','\\\\')+s[j:]
# ctrl elements emission
rep('for(const r of s.p)a.push(_(`L${l}_${r[0]}`,t.p[r[0]],r))}return a.push("",Pe,','for(const r of s.p)a.push(_(`L${l}_${r[0]}`,t.p[r[0]],r));t.type==="ctrl"&&a.push(`const L${l}_els = ${JSON.stringify(t.els||[])};`)}return a.push("",Pe,')
# image from picker
rep('+(()=>{try{return localStorage.getItem("paragami-photo")||"null"}catch{return"null"}})()+','+(()=>{try{return window.__imgJSON||localStorage.getItem("paragami-photo")||"null"}catch{return window.__imgJSON||"null"}})()+')
# ---------- recipe load back-fill ----------
rep('E=function(e,n,a=!0){m=structuredClone(e),','E=function(e,n,a=!0){m=M(structuredClone(e)),')
# ---------- panels ----------
rep('for(const o of["layers","relief","board","colour"])c("#pp-"+o).textContent="";','for(const o of["layers","relief","board","colour","cut"])c("#pp-"+o).textContent="";')
rep('for(const p of v[o.type].p)l.append(Q(o.p,p,z));n.append(l)})','for(const p of v[o.type].p)l.append(Q(o.p,p,z));o.type==="ctrl"&&l.append(padUI(o));o.type==="photo"&&l.append(photoUI());n.append(l)})')
rep('o==="board"?()=>{z(),we()}:z);i.dataset.k=d[0],','o==="board"?()=>{z(),we()}:o==="finish"||o==="cut"?()=>{z(),wf()}:z);i.dataset.k=d[0],i.dataset.s=o,')
rep('}}we()},Se=function(){','}}we(),wf()},Se=function(){')
rep('Fe={space:"layers",relief:"relief",mask:"relief",board:"board",colour:"colour"},qe=new Set(["relief","board","colour"])','Fe={space:"layers",relief:"relief",mask:"relief",board:"board",colour:"colour",finish:"layers",cut:"cut"},qe=new Set(["relief","board","colour","cut"])')
# ---------- 3D preview with holes ----------
rep('for(const x of p.F)for(let w=1;w<x.length-1;w++)for(const C of[x[0],x[w],x[w+1]])g.push(h[3*C],h[3*C+1],h[3*C+2])','p.F.forEach((x,fi)=>{for(const T3 of tf(p,fi))for(const C of T3)g.push(h[3*C],h[3*C+1],h[3*C+2])})')
# thumbnails with holes
rep('`<polygon points="${d.F[0].map(S=>i[3*S].toFixed(1)+","+(-i[3*S+1]).toFixed(1)).join(" ")}" fill="rgb(${Ge})"/>`','`<path d="${[d.F[0],...(d.H&&d.H[0]||[])].map(L=>"M"+L.map(S=>i[3*S].toFixed(1)+" "+(-i[3*S+1]).toFixed(1)).join("L")+"Z").join("")}" fill-rule="evenodd" fill="rgb(${Ge})"/>`')
# summary with hole stats
rep('return`${e.length} blocks \\xB7 ${n} colour${n>1?"s":""} \\xB7 tallest ${Math.round(a)} mm`}','let hl=0,hm=1e9;for(const o of e)if(o.H&&o.H[0]){hl++;let A=0;const L=o.H[0][0];for(let t=0;t<L.length;t++){const p=L[t],q=L[(t+1)%L.length];A+=o.V[3*p]*o.V[3*q+1]-o.V[3*q]*o.V[3*p+1]}hm=Math.min(hm,2*Math.sqrt(Math.abs(A)/2/Math.PI))}return`${e.length} ${hl?"pieces":"blocks"} \\xB7 ${n} colour${n>1?"s":""} \\xB7 tallest ${Math.round(a)} mm`+(hl?` \\xB7 ${hl} holed, smallest hole \\u2300 ${hm.toFixed(1)} mm`:"")}')
# ---------- mutation ----------
rep('ee(a.space,oe,n),ee(a.relief,re,n*.7,["base"])','ee(a.space,oe,n,["phase"]),ee(a.relief,re,n*.7,["base","inv"]),ee(a.finish,FIN,n*.6,["mode"]),ee(a.cut,CUT,n*.5,["mode","gap"])')
rep('ee(o.p,v[o.type].p,n),','ee(o.p,v[o.type].p,n),o.els&&o.els.forEach(el=>{el.p=el.p.map(q=>[Math.max(-1.5,Math.min(1.5,q[0]+Ee()*.12*n)),Math.max(-1.5,Math.min(1.5,q[1]+Ee()*.12*n))]);el.r=+Math.max(.03,Math.min(1.5,el.r*(1+Ee()*.3*n))).toFixed(3);el.v=+Math.max(0,Math.min(1,el.v+Ee()*.25*n)).toFixed(2)}),')
# ---------- import / plate ----------
rep('mask:a.mask,layers:a.layers.map(t=>({...b(t.type,+t.w||0,R.includes(t.blend)?t.blend:"add",t.p),on:t.on!==!1}))','mask:a.mask,finish:a.finish,cut:a.cut,layers:a.layers.map(t=>({...b(t.type,+t.w||0,R.includes(t.blend)?t.blend:"add",t.p),on:t.on!==!1,els:Array.isArray(t.els)?t.els:void 0}))')
rep('mask:s.mask,layers:s.layers.map(r=>({...b(r.type,+r.w||0,R.includes(r.blend)?r.blend:"add",r.p),on:r.on!==!1}))','mask:s.mask,finish:s.finish,cut:s.cut,layers:s.layers.map(r=>({...b(r.type,+r.w||0,R.includes(r.blend)?r.blend:"add",r.p),on:r.on!==!1,els:Array.isArray(r.els)?r.els:void 0}))')
# ---------- presets ----------
NEWP='''"Halftone plate":M({board:{tile:"square",cell:16,gap:0},relief:{amp:20},colour:{pal:"Mono",n:2},cut:{mode:"plate",thick:5,hole:"circle",smin:.08,smax:.92},layers:[b("dist",1,"add",{reach:1.15,fall:1.2}),b("noise",.35,"add",{size:300,oct:3})]}),"Star lattice":M({board:{tile:"hex",cell:46,gap:0},colour:{pal:"Ocean"},cut:{mode:"plate",thick:6,hole:"star",pts:6,inner:.5,smin:.25,smax:.85,morph:1,turn:15,slope:.6},layers:[b("waves",1,"add",{len:200,ang:30}),b("noise",.4,"add",{size:320})]}),"Voronoi web":M({board:{tile:"voronoi",cell:46,tvar:.85,gap:0},colour:{pal:"Forest"},cut:{mode:"web",thick:8,follow:.5,smin:.25,smax:.8},relief:{amp:20},layers:[b("cells",1,"add",{m:"domes",size:150}),b("noise",.3,"add",{size:300})]}),"Dither relief":M({board:{tile:"square",cell:18},relief:{amp:30,lean:0,top:.95},colour:{pal:"Candy",n:3},finish:{mode:"dither",pitch:36,lv:3,pat:"bayer4",ang:0},layers:[b("dist",1,"add",{reach:1.2,fall:1}),b("waves",.4,"add",{len:220,ang:20})]}),"Contour ridges":M({board:{tile:"hex",cell:20},relief:{amp:26,lean:.4,top:.5},colour:{pal:"Sunset"},finish:{mode:"contour",lines:12,lwid:.35},layers:[b("ridged",1,"add",{size:260,oct:4}),b("noise",.3,"add",{size:400})]}),"Halftone domes":M({board:{tile:"square",cell:20},relief:{amp:34,lean:.7,top:.3},colour:{pal:"Studio"},finish:{mode:"halftone",pitch:100,ang:45,metric:"circle",hard:.2},layers:[b("dist",1,"add",{reach:1.1,fall:1}),b("waves",.3,"add",{len:240,ang:60})]}),"Drawn gradient":M({board:{tile:"hex",cell:26,gap:0},colour:{pal:"Sunset"},cut:{mode:"plate",thick:5,hole:"hexagon",smin:.1,smax:.9,slope:.5},layers:[b("ctrl",1,"add",{base:0})]}),"Photo relief":M({board:{tile:"square",cell:18},relief:{amp:40,lean:.3,top:.9},colour:{pal:"Mono",n:4},layers:[b("photo",1,"add",{edge:.8,rad:12})]})'''
rep('b("cells",.4,"min",{m:"domes",size:120})]})},Te=','b("cells",.4,"min",{m:"domes",size:120})]}),'+NEWP+'},Te=')
# ---------- UI code ----------
ui=open(W+'snip/ui_add.js').read().rstrip('\n')
rep('c("#mut").oninput=()=>H(c("#mut"))',ui+'\nc("#mut").oninput=()=>H(c("#mut"))')
open(W+'lab_new.html','w').write(s)
print('patched',len(s))
