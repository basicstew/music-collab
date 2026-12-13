const { JSDOM } = require('jsdom');
const fs = require('fs');
const html = fs.readFileSync('/mnt/project-files/music-collab/index.html', 'utf8');
const errs = [];
const SIM_RT = 0.05; // simulated speaker->mic delay
const dom = new JSDOM(html, { runScripts: 'outside-only', pretendToBeVisual: true, url: 'http://localhost/' });
const w = dom.window;
w.addEventListener('error', e => errs.push('ERR ' + e.message));
const t0real = Date.now();
const P = () => ({ value: 0, setValueAtTime(){}, linearRampToValueAtTime(){}, exponentialRampToValueAtTime(){}, setTargetAtTime(){}, cancelScheduledValues(){} });
const clicksAt = []; // calibration/metronome oscillators
class Node { connect(){} disconnect(){} }
class Ctx {
  constructor(){ this.sampleRate = 48000; this.state='running'; this.outputLatency=0.01; this.baseLatency=0.005; this.destination=new Node(); this.audioWorklet={addModule: async()=>{}}; }
  get currentTime(){ return (Date.now()-t0real)/1000; }
  async resume(){}
  createGain(){ const n=new Node(); n.gain=P(); return n; }
  createDynamicsCompressor(){ const n=new Node(); n.threshold=P(); n.ratio=P(); return n; }
  createBiquadFilter(){ const n=new Node(); n.frequency=P(); n.Q=P(); return n; }
  createOscillator(){ const n=new Node(); n.frequency=P(); n.detune=P(); n.start=t=>{ if(n.type==='square' && n.frequency.value===2000) clicksAt.push(t); }; n.stop=()=>{}; return n; }
  createBufferSource(){ const n=new Node(); n.start=(a,b)=>{ starts.push([a,b]); }; n.stop=()=>{}; return n; }
  createBuffer(ch,len,rate){ const d=new Float32Array(len); return { duration: len/rate, getChannelData:()=>d, copyToChannel:(src)=>d.set(src) }; }
  createMediaStreamSource(){ return new Node(); }
}
const starts = [];
let micMode = 'beats';
class AWN extends Node {
  constructor(ctx){ super(); this.ctx=ctx; const self=this; this.port={ onmessage:null, postMessage(m){ self.msg(m); } }; }
  msg(m){
    if (m==='start'){ this.frame = Math.round(this.ctx.currentTime*48000); this.pos=this.frame; this.iv = setInterval(()=>this.emit(), 50); }
    else if (m==='stop'){ this.emit(); clearInterval(this.iv); setTimeout(()=>this.port.onmessage({data:{done:true}}),5); }
  }
  emit(){
    const now = Math.round(this.ctx.currentTime*48000); const n = now-this.pos; if (n<=0) return;
    const d = new Float32Array(n);
    // impulses: in beats mode, at every beat time + SIM_RT relative to song t0 (performer plays on the beat)
    const S = w.__layer;
    for (let i=0;i<n;i++){ const t=(this.pos+i)/48000; d[i]= (Math.random()-0.5)*0.002;
      if (micMode==='beats' && S.playing){ const b=(t - SIM_RT - S.t0)/(60/S.song.bpm); const fr=b-Math.round(b); if (b>-0.01 && Math.abs(fr*(60/S.song.bpm))<0.0005) d[i]=0.8; }
      if (micMode==='cal'){ for (const c of clicksAt){ const dt=t-c-SIM_RT; if (dt>=0 && dt<0.003) d[i]=0.7; } }
    }
    this.port.onmessage({ data:{ frame:this.pos, data:d } }); this.pos=now;
  }
}
if(!w.Blob.prototype.text) w.Blob.prototype.text=function(){return new Promise(r=>{const fr=new w.FileReader();fr.onload=()=>r(fr.result);fr.readAsText(this)})};
require('fake-indexeddb/auto'); w.indexedDB = globalThis.indexedDB; w.eval('var indexedDB = window.indexedDB');
w.Worker = class { constructor(u,o){ this.opts=o; } postMessage(m){ const self=this; let i=0; const send=d=>setTimeout(()=>self.onmessage({data:d}), 10*(++i));
  send({type:'progress',file:'model.onnx',loaded:50e6,total:92e6}); send({type:'ready'});
  m.parts.forEach((p,k)=>send({type:'step',i:k+1,of:m.parts.length}));
  const pcm=new Float32Array(24000*1.5); pcm[0]=0.9; send({type:'done',rate:24000,pcm}); } };
globalThis.__parts = null;
w.AudioContext = Ctx; w.AudioWorkletNode = AWN;
w.ResizeObserver = class { observe(){} };
w.HTMLCanvasElement.prototype.getContext = () => ({ scale(){}, fillRect(){}, set fillStyle(v){}, set globalAlpha(v){} });
w.HTMLDialogElement.prototype.showModal = function(){ this.open = true; };
w.HTMLDialogElement.prototype.close = function(){ this.open = false; };
Object.defineProperty(w.navigator, 'mediaDevices', { value: { getUserMedia: async () => ({ active: true, getAudioTracks: () => [{ getSettings: () => ({}) }] }) } });
w.URL.createObjectURL = () => 'blob:x';
const script = html.match(/<script>([\s\S]*?)<\/script>\s*<\/body>/)[1];
try { w.eval(script); } catch (e) { errs.push('EVAL ' + e.stack); }
const $ = s => w.document.querySelector(s);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const click = el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
(async () => {
  await sleep(200);
  const S = w.__layer;
  console.log('loaded', !!S.song, 'tracks', S.song.tracks.length);
  $('#bpm').value = '120'; $('#bpm').dispatchEvent(new w.Event('change'));
  $('#bars').value = '1'; $('#bars').dispatchEvent(new w.Event('change'));
  // drums + grid
  click($('#addD')); click(w.document.querySelector('[data-p=mode-edit]'));
  const grid = () => w.document.querySelector('.grid');
  for (const [col,row] of [[0,0],[4,1],[8,0],[12,1]]) { grid().dispatchEvent(new w.MouseEvent('click',{bubbles:true,clientX:46+col*22+5,clientY:row*32+10})); await sleep(5); }
  console.log('drum notes', JSON.stringify(S.song.tracks[0].notes.map(n=>[n.t,n.n])));
  grid().dispatchEvent(new w.MouseEvent('click',{bubbles:true,clientX:46+4*22+5,clientY:1*32+10})); await sleep(5);
  console.log('after remove', S.song.tracks[0].notes.length);
  // keys record
  click($('#addI'));
  click(w.document.querySelector('[data-p=mode-play]'));
  console.log('kb keys', w.document.querySelectorAll('.kb [data-n]').length, 'panel has quant?', !!w.document.querySelector('[data-p=quant]'));
  click($('#rec')); await sleep(150);
  console.log('rec state', !!S.rec, S.rec && S.rec.kind, 'playing', S.playing, 't0-now', (S.t0 - S.ctx.currentTime).toFixed(2));
  await sleep(2000); // count-in 2s at 120
  const key = n => w.document.querySelector(`.kb [data-n="${n}"]`);
  for (const n of [60,64,67]) { key(n).dispatchEvent(new w.MouseEvent('pointerdown',{bubbles:true})); await sleep(250); key(n).dispatchEvent(new w.MouseEvent('pointerup',{bubbles:true})); await sleep(250); }
  await sleep(700);
  console.log('playing', S.playing, 'keys notes', JSON.stringify(S.song.tracks[1].notes.map(n=>[+n.t.toFixed(2),+n.d.toFixed(2),n.n])));
  click(w.document.querySelector('[data-p=mode-edit]')); click(w.document.querySelector('[data-p=quant]'));
  console.log('quantized', JSON.stringify(S.song.tracks[1].notes.map(n=>[n.t,n.d,n.n])));
  // audio record with known latency 50ms
  w.localStorage.setItem('layer.lat', '50');
  click($('#addA')); click($('#rec'));
  await sleep(2000 + 2000 + 600);
  const a = S.song.tracks[2].audio;
  if (!a) console.log('NO AUDIO'); else {
    const hits=[]; for (let i=0;i<a.pcm.length;i++) if (a.pcm[i]>0.5 && (i===0||a.pcm[i-1]<=0.5)) hits.push(+((a.offset + i/a.rate)).toFixed(4));
    console.log('audio offset', a.offset.toFixed(4), 'len s', (a.pcm.length/a.rate).toFixed(2), 'impulses at song seconds', JSON.stringify(hits), '(expect 0,0.5,1,1.5)');
  }
  // playback with loop: check sources scheduled
  starts.length = 0;
  click($('#bLoop')); click($('#play')); await sleep(2300); click($('#play'));
  console.log('audio starts (rel to t0)', JSON.stringify(starts.map(([a,b])=>[+(a-S.t0).toFixed(3), +(b||0).toFixed(3)])));
  // export / import
  const txt = w.eval('(()=>{})')(); 
  // calibration
  micMode = 'cal'; w.localStorage.removeItem('layer.lat');
  click($('#bSet')); click($('#bCal')); await sleep(6500);
  console.log('cal msg:', $('#calMsg').textContent);
  // share fallback + import merge
  let blobText = null;
  w.URL.createObjectURL = (f) => { blobText = f; return 'blob:x'; };
  w.HTMLAnchorElement.prototype.click = function(){};
  click($('#bShare')); await sleep(100);
  const text = await blobText.text();
  console.log('export size KB', (text.length/1024).toFixed(0));
  // simulate a friend: parse, add a track, re-export, import back
  const j = JSON.parse(text); j.song.tracks.push({ id:'friend1', type:'inst', inst:'bass', name:'Bass by Sam', author:'Sam', vol:0.9, notes:[{t:0,d:1,n:40,v:.8}], updated: Date.now()+1000 });
  const f = new w.File([JSON.stringify(j)], 'x.json', { type:'application/json' });
  Object.defineProperty($('#file'), 'files', { value: [f], configurable: true });
  $('#file').dispatchEvent(new w.Event('change')); await sleep(100);
  console.log('import dialog:', $('#impMsg').textContent, 'merge visible', !$('#impMerge').classList.contains('hide'));
  click($('#impMerge')); await sleep(50);
  console.log('tracks after merge', S.song.tracks.map(t=>t.name+'/'+t.author).join(', '));
  const at = S.song.tracks.find(t=>t.type==='audio');
  console.log('audio survived roundtrip?', at.audio.pcm.length);
  // speech track
  click($('#addS'));
  $('#ttsText').value = 'Hello there. This is Layer!\nSecond line here'; $('#ttsText').dispatchEvent(new w.Event('input'));
  $('#ttsBar').value = '1'; $('#ttsBar').dispatchEvent(new w.Event('change'));
  $('#ttsVoice').value = 'bm_george'; $('#ttsVoice').dispatchEvent(new w.Event('change'));
  click($('#ttsGo')); await sleep(30); console.log('tts msg while busy:', $('#ttsMsg').textContent, 'disabled', $('#ttsGo').disabled);
  await sleep(200);
  const sp = S.song.tracks.find(t=>t.type==='speech');
  console.log('speech audio', sp.audio && sp.audio.rate, sp.audio && sp.audio.pcm.length, 'offset', sp.audio && sp.audio.offset, 'label', w.document.querySelector('.trk:last-child .by').textContent, 'btn', $('#ttsGo').textContent);
  // play includes speech
  starts.length=0; click($('#play')); await sleep(300); click($('#play'));
  console.log('starts incl speech', starts.filter(([a,b])=>b===0).length);
  // export/import roundtrip keeps tts
  click($('#bShare')); await sleep(100); const j2 = JSON.parse(await blobText.text());
  const st = j2.song.tracks.find(t=>t.type==='speech'); console.log('export speech', !!st.audio.pcm16, JSON.stringify(st.tts));
  // record while speech selected makes a new mic track
  const nBefore = S.song.tracks.length; click($('#rec')); await sleep(100); console.log('rec from speech made', S.song.tracks[S.song.tracks.length-1].type, S.song.tracks.length-nBefore); click($('#rec')); await sleep(200);
  await sleep(600); const all = await new Promise(r=>{const q=w.indexedDB.open('layer',1);q.onsuccess=()=>{const g=q.result.transaction('songs').objectStore('songs').getAll();g.onsuccess=()=>r(g.result)}});
  console.log('saved songs', all.length, 'tracks', all[0].tracks.length, 'pcm type', all[0].tracks.find(t=>t.audio)?.audio.pcm.constructor.name, 'has _ch?', '_ch' in all[0].tracks[0]);
  console.log('ERRORS:', errs.length ? errs.join('\n') : 'none');
  process.exit(0);
})().catch(e => { console.log('HARNESS', e.stack, errs); process.exit(1); });
