(function(){const burger=document.querySelector('.burger'),drawer=document.querySelector('#drawer'),nav=document.querySelector('#nav');
function menu(open){
 drawer.classList.toggle('open',open); drawer.style.setProperty('--nb',nav.getBoundingClientRect().bottom+'px');
 document.documentElement.style.overflow=open?'hidden':'';
 burger.setAttribute('aria-expanded',String(open));burger.setAttribute('aria-label',open?'Close menu':'Open menu');
}
burger.onclick=()=>menu(!drawer.classList.contains('open'));
drawer.addEventListener('click',e=>{if(e.target.closest('a'))menu(false)});
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&drawer.classList.contains('open')){menu(false);burger.focus()}});
window.addEventListener('resize',()=>{if(!burger.offsetWidth&&drawer.classList.contains('open'))menu(false)});
var soundBtn=document.getElementById('soundbtn'),music=null,wantSound=true,ducked=false;
  try{wantSound=localStorage.getItem('sr-music')!=='off'}catch(e){}
  var MIX={level:.6,sea:1,pad:.5,notes:.5};
  var CHORDS=[[130.81,164.81,196,246.94,293.66],[110,164.81,196,246.94,261.63],[87.31,130.81,220,329.63,392],[98,146.83,220,246.94,329.63]];
  var NOTES=[523.25,587.33,659.25,783.99,880,1046.5];
  function Music(){
    var Ctx=window.AudioContext||window.webkitAudioContext,c=this.c=new Ctx(),m=this,i;
    var comp=c.createDynamicsCompressor();comp.threshold.value=-20;comp.knee.value=18;comp.ratio.value=2.5;comp.attack.value=.05;comp.release.value=.6;
    m.master=c.createGain();m.master.gain.value=0;m.master.connect(comp);comp.connect(c.destination);
    /* echo: one delay line with a soft, dark feedback */
    var delay=c.createDelay(1),fb=c.createGain(),fbLp=c.createBiquadFilter(),wet=c.createGain();
    delay.delayTime.value=.42;fb.gain.value=.36;fbLp.type='lowpass';fbLp.frequency.value=2200;wet.gain.value=.5;
    delay.connect(fbLp);fbLp.connect(fb);fb.connect(delay);delay.connect(wet);wet.connect(m.master);m.echo=delay;
    /* pad */
    m.filter=c.createBiquadFilter();m.filter.type='lowpass';m.filter.frequency.value=640;m.filter.Q.value=.3;
    var pad=c.createGain();pad.gain.value=.3*MIX.pad;m.filter.connect(pad);pad.connect(m.master);
    /* sea: two beds of noise that never line up, each with a low body and a high wash */
    var seaHp=c.createBiquadFilter(),seaBus=c.createGain();seaHp.type='highpass';seaHp.frequency.value=80;seaBus.gain.value=.95*MIX.sea;seaHp.connect(seaBus);seaBus.connect(m.master);
    m.sides=[-.65,.65].map(function(pan,k){
      var len=Math.floor(c.sampleRate*(k?9.3:7.1)),x=Math.floor(c.sampleRate*.3),raw=new Float32Array(len+x),last=0,w,sum=0;
      for(i=0;i<len+x;i++){w=Math.random()*2-1;last=(last+.05*w)/1.05;raw[i]=last+w*.13;sum+=raw[i]*raw[i]}
      /* levelled to the same loudness on every visit */
      var norm=.22/Math.sqrt(sum/(len+x));for(i=0;i<len+x;i++)raw[i]*=norm;
      var buf=c.createBuffer(1,len,c.sampleRate),d=buf.getChannelData(0);
      /* the first moments are blended with what would have followed the end, so the loop has no seam */
      for(i=0;i<len;i++)d[i]=i<x?raw[i]*(i/x)+raw[len+i]*(1-i/x):raw[i];
      var src=c.createBufferSource(),body=c.createBiquadFilter(),bodyGain=c.createGain(),hp=c.createBiquadFilter(),washGain=c.createGain(),out=c.createGain();
      src.buffer=buf;src.loop=true;body.type='lowpass';body.frequency.value=650;body.Q.value=.2;bodyGain.gain.value=.2;
      hp.type='highpass';hp.frequency.value=1800;washGain.gain.value=.07;
      src.connect(body);body.connect(bodyGain);bodyGain.connect(out);src.connect(hp);hp.connect(washGain);washGain.connect(out);
      if(c.createStereoPanner){var sp=c.createStereoPanner();sp.pan.value=pan;out.connect(sp);sp.connect(seaHp)}else{out.connect(seaHp)}
      src.start();
      return {body:body,bodyGain:bodyGain,washGain:washGain,next:0,lead:k*3.7};
    });
    m.voices=[];m.chord=0;m.nextChord=0;m.nextNote=0;m.lastNote=-1;m.on=false;m.timer=0;m.sleep=0;
  }
  /* One wave on one side, starting at audio time t: the body swells and its tone opens, the wash
     arrives just after the crest, then both draw back. Every value ends where the next wave begins. */
  Music.prototype.wave=function(s,t){
    var period=8+Math.random()*5,rise=period*(.34+Math.random()*.08),crest=t+rise,end=t+period,peak=.5+Math.random()*.32;
    var g=s.bodyGain.gain,f=s.body.frequency,h=s.washGain.gain;
    g.setValueAtTime(.2,t);g.linearRampToValueAtTime(peak,crest);g.linearRampToValueAtTime(.2+(peak-.2)*.3,crest+(end-crest)*.45);g.linearRampToValueAtTime(.2,end);
    f.setValueAtTime(650,t);f.linearRampToValueAtTime(1500+peak*1600,crest);f.linearRampToValueAtTime(650,end);
    h.setValueAtTime(.07,t);h.linearRampToValueAtTime(.09,crest-.6);h.linearRampToValueAtTime(.3+peak*.6,crest+.35);h.linearRampToValueAtTime(.16,crest+(end-crest)*.5);h.linearRampToValueAtTime(.07,end);
    return period;
  };
  Music.prototype.playChord=function(t){
    var c=this.c,filter=this.filter;
    this.voices.forEach(function(v){v.gain.gain.setValueAtTime(v.level,t);v.gain.gain.linearRampToValueAtTime(0,t+8);v.oscs.forEach(function(o){o.stop(t+8.2)})});
    this.voices=CHORDS[this.chord++%CHORDS.length].map(function(f,i){
      var gain=c.createGain(),a=c.createOscillator(),b=c.createOscillator(),level=i===0?.16:.2;
      gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(level,t+8);
      a.type='sine';a.frequency.value=f*.9985;b.type='sine';b.frequency.value=f*1.0015;
      a.connect(gain);b.connect(gain);gain.connect(filter);a.start(t);b.start(t);
      return {oscs:[a,b],gain:gain,level:level};
    });
  };
  Music.prototype.note=function(t){
    var c=this.c,k;do{k=Math.floor(Math.random()*NOTES.length)}while(k===this.lastNote);this.lastNote=k;
    var o=c.createOscillator(),g=c.createGain();o.type='sine';o.frequency.value=NOTES[k];
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.07*MIX.notes,t+.02);g.gain.exponentialRampToValueAtTime(.0001,t+4);
    o.connect(g);
    if(c.createStereoPanner){var sp=c.createStereoPanner();sp.pan.value=Math.random()*1.2-.6;g.connect(sp);sp.connect(this.master);sp.connect(this.echo)}else{g.connect(this.master);g.connect(this.echo)}
    o.start(t);o.stop(t+4.2);
  };
  /* Everything is placed on the audio clock a few seconds ahead. While the page is hidden or the
     music is off the clock stands still, so nothing piles up and it continues where it stopped. */
  Music.prototype.tick=function(){
    var m=this,now=m.c.currentTime;
    m.sides.forEach(function(s){if(!s.next)s.next=now+.1+s.lead;while(s.next<now+3)s.next+=m.wave(s,s.next)});
    if(now+1>m.nextChord){var at=Math.max(now+.05,m.nextChord);m.playChord(at);m.nextChord=at+24}
    if(!m.nextNote)m.nextNote=now+9;
    if(now+1>m.nextNote){var n=Math.max(now+.05,m.nextNote);m.note(n);if(Math.random()<.3)m.note(n+.84);m.nextNote=n+6+Math.random()*10}
  };
  Music.prototype.fade=function(to,seconds){var t=this.c.currentTime,g=this.master.gain;g.cancelScheduledValues(t);g.setValueAtTime(g.value,t);g.linearRampToValueAtTime(to,t+seconds)};
  Music.prototype.run=function(){
    var m=this;function go(){if(!m.on||document.hidden)return;m.tick();clearInterval(m.timer);m.timer=setInterval(function(){m.tick()},500)}
    var p=m.c.resume();if(p&&p.then){p.then(go,function(){})}else{go()}
  };
  Music.prototype.play=function(){var m=this;clearTimeout(m.sleep);m.on=true;m.run();m.fade(ducked?0:MIX.level,3)};
  Music.prototype.stop=function(){
    var m=this;m.on=false;clearInterval(m.timer);m.fade(0,1.2);
    clearTimeout(m.sleep);m.sleep=setTimeout(function(){if(!m.on)m.c.suspend()},1400);
  };
  function soundState(){
    var on=!!music&&music.on;
    soundBtn.setAttribute('aria-pressed',on?'true':'false');
    soundBtn.setAttribute('aria-label',on?'Turn music off':'Turn music on');
    soundBtn.querySelector('use').setAttribute('href',on?'#i-sound':'#i-mute');
  }
  function musicOn(){try{if(!music)music=new Music();music.play()}catch(e){music=null}soundState()}
  function musicOff(){if(music)music.stop();soundState()}
  function remember(v){try{localStorage.setItem('sr-music',v)}catch(e){}}
  soundBtn.addEventListener('click',function(){
    if(music&&music.on){wantSound=false;remember('off');musicOff()}else{wantSound=true;remember('on');musicOn()}
  });
  /* The first tap or click anywhere starts it (on release, which is what phones count as a touch).
     Not the first key press: someone using a keyboard or a screen reader chooses it with the button,
     so speech is never covered without asking. A tap that leaves the page or starts the film, which
     has its own sound, does not start it. */
  var armed=wantSound;
  function firstTouch(e){
    if(!armed)return;
    var el=e.target&&e.target.closest?e.target:null,link=el&&el.closest('a[href]');
    if(el&&(el.closest('#soundbtn')||el.closest('#playbtn')||(link&&link.getAttribute('href').charAt(0)!=='#')))return;
    armed=false;
    if(wantSound&&!(music&&music.on))musicOn();
  }
  ['pointerup','touchend','click'].forEach(function(type){window.addEventListener(type,firstTouch,true)});
  function wake(){
    if(!music||!music.on)return;
    if(document.hidden){clearInterval(music.timer);music.c.suspend()}else{music.run()}
  }
  document.addEventListener('visibilitychange',wake);
  window.addEventListener('pageshow',function(e){if(e.persisted)wake()});
})();
const views = [...document.querySelectorAll('main')];
const evening = document.querySelector('#evening');
function total(){return evening.checked?'€31':'€22'}
evening.onchange=()=>document.querySelector('#total').textContent=total();
document.querySelector('#order').onsubmit=e=>{e.preventDefault();location.hash=evening.checked?'thanks-pack':'thanks'};
function route(){const hash=location.hash.slice(1);const page=hash==='checkout'?'checkout':hash.startsWith('thanks')?'thanks':'sales';views.forEach(v=>v.hidden=v.id!==page);document.querySelector('#receipt').textContent=hash==='thanks-pack'?'€31 with Evening Wind-Down Pack':'€22 Reset';if(['days','included'].includes(hash)){document.getElementById(hash).scrollIntoView()}else{window.scrollTo(0,0)}}
addEventListener('hashchange',route);route();