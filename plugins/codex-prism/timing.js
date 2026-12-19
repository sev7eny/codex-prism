/* Modified for Codex Prism on 2026-12-19. Based on Obsidian Prism by RMvdesi. GPL-3.0-only. */
/* Codex Prism 1.1.3 · GPL-3.0-only. One clock for desktop interactions.
 * Spring parameters are stiffness / damping / mass. Seconds only inside the solver.
 * Dissipate overshoot on routine moves. LIFT and POP keep their spring tails. */
globalThis.__prismTime=(()=>{
 const spring=(stiffness,damping)=>Object.freeze({stiffness,damping,mass:1,restDelta:.002,restSpeed:.04});
 const springs={
  HOVER_IN:spring(1100,66), // pointer enters
  HOVER_OUT:spring(300,35), // leaves the group
  HOVER_SWITCH:spring(2500,100), // passes to the next control
  OPEN:spring(1000,60), // popup from its anchor
  SETTLE:spring(420,31), // tabs, selection and FLIP
  APPEAR:spring(260,30), // new item or message
  VANISH:spring(900,60), // departing item
  LIFT:spring(520,24), // picked up
  SINK:spring(170,26), // cancelled
  POP:spring(600,15) // success only
 };
 const ms={
  FAST:150, // controls, backdrop, reduced motion, labels
  PICTURE_IN:280, // decoded bitmap
  LEAN_IN:300, LEAN_OUT:200, // pointer magnification
  PROGRESS:400, // progress and usage
  EXIT:300, // transient status departure
  DWELL:130, // rest on tile
  HOVER_SHOW:200,HOVER_HIDE:300, // hover card
  SLOW:400, // delayed loading threshold
  TOAST:4000,TOAST_ACTION:6000, // transient messages
  CHECK:250, // pen stroke
  SCROLL_HIDE:600, // idle scrollbar
  STAGGER:35, // new group
  SWITCH:80, // previous hover disappears
  FOCUS:240, // composer light
  STREAM:60, // streaming highlight stage
  REFRESH:140, // tool row batch
  BRIEF:90, SUBTLE:120, // quiet tier
  SHORT:180, // compact entrance
  ERROR:320, // two shakes
  BOOT:340, // mascot reveal
  BLINK:1050, // caret
  SNOW:13000, // optional scenery
  REST:0 // no motion
 };
 const curves={out:'ease-out',quart:'cubic-bezier(.165,.84,.44,1)',linear:'linear',standard:'ease',soft:'ease-in-out',in:'ease-in'};
 // Legacy CSS palettes, grouped by their originating visual module.
 // codex: editor accents, optics: ambient events, periodic: picker, mascot: ambient loops.
 const legacy={
  "codex_160": "160ms",
  "codex_190": "190ms",
  "codex_2800": "2800ms",
  "codex_curve_3": "cubic-bezier(.2,.75,.25,1)",
  "optics_220": "220ms",
  "optics_100": "100ms",
  "optics_55": "55ms",
  "optics_70": "70ms",
  "optics_curve_8": "cubic-bezier(.16,1,.3,1)",
  "optics_curve_9": "cubic-bezier(.2,0,0,1)",
  "optics_curve_10": "cubic-bezier(.4,0,1,1)",
  "optics_curve_11": "cubic-bezier(.34,1.4,.64,1)",
  "optics_curve_12": "cubic-bezier(.22,1.08,.36,1)",
  "optics_curve_13": "cubic-bezier(.22,1,.36,1)",
  "gallery_135": "135ms",
  "studio110_160": "160ms",
  "periodic_2d_style_190": "190ms",
  "periodic_2d_style_165": "165ms",
  "periodic_2d_style_110": "110ms",
  "periodic_2d_style_100": "100ms",
  "periodic_2d_style_230": "230ms",
  "periodic_2d_style_175": "175ms",
  "periodic_2d_style_220": "220ms",
  "periodic_2d_style_curve_23": "cubic-bezier(0.22,1,0.36,1)",
  "periodic_2d_style_curve_24": "cubic-bezier(0.4,0,0.2,1)",
  "periodic_2d_style_curve_25": "cubic-bezier(0.2,0,0,1)",
  "periodic_2d_style_curve_26": "cubic-bezier(0.22,1.24,0.36,1)",
  "periodic_2d_style_curve_27": "cubic-bezier(0.18,0.85,0.32,1)",
  "periodic_2d_style_curve_28": "cubic-bezier(0.2,0.8,0.3,1)",
  "periodic_2d_style_curve_29": "cubic-bezier(0.22,0.9,0.34,1)",
  "periodic_2d_style_curve_30": "cubic-bezier(0.16,0.82,0.28,1)",
  "mascot_4800": "4800ms",
  "mascot_4300": "4300ms",
  "mascot_5200": "5200ms"
};
 const css=[];
 for(const [k,v] of Object.entries(ms))css.push('--pt-'+k+':'+v+'ms');
 for(const [k,v] of Object.entries({...curves,...legacy}))css.push('--pt-'+k+':'+v);
 function solve(key,velocity=0){
   const model=globalThis.__agMotionEngine?.springLinear?.({...springs[key],velocity});
   if(!model)return {easing:curves.linear,durationMs:0};
   if(key==='LIFT'||key==='POP')return model;
   const samples=[...model.samples];let stop=samples.findIndex(v=>v>=1);
   if(stop<1)stop=samples.length-1;
   const values=samples.slice(0,stop+1);values[stop]=1;
   return {durationMs:Math.round(model.durationMs*stop/(samples.length-1)),easing:'linear('+values.join(',')+')',solveAt:model.solveAt}
 }
 const cache=new Map();
 function response(key){if(!cache.has(key))cache.set(key,solve(key));return cache.get(key)}
 function sheet(){
   const rules=[...css];
   for(const k of Object.keys(springs)){
    const {easing,durationMs}=response(k);
    rules.push('--pt-'+k+':'+durationMs+'ms','--pt-'+k+'-ease:'+easing)
   }
   return 'html[data-ag-cs-style=codex]{'+rules.join(';')+'}'
 }
 const wait=key=>ms[key];
 return Object.freeze({wait,waveDamping:1,ms,curves,springs,solve,sheet,response})
})();
