// Fixed seed, same loadout and route for each run. Script the player's
// controls while leaving the other nine characters under the game's AI.
function startRoundFPS(seed){
 const q=window.testGame,dt=1/60
 let random=seed
 Math.random=()=>((random=Math.imul(random,1664525)+1013904223>>>0)/4294967296)
 q.freeze(true)
 q.begin(1,seed,null,{arena:'squad',series:3})
 const {game,p,camera,settings}=q.state
 const room=q.room(),keys=new Set()
 const key=(code,down)=>{
  if(keys.has(code)===down)return
  if(down)keys.add(code);else keys.delete(code)
  document.body.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,bubbles:true,cancelable:true}))
 }
 const distance=o=>Math.hypot(o.x-p.x,o.z-p.z)
 const bearing=o=>Math.atan2(p.x-o.x,p.z-o.z)
 const path=[[.9,11.9],[.8,9],[-.75,4.2],[.78,1.9],[.55,-2.5],[-.9,-8],[.6,-11.2],[.4,-2]].map(([x,z])=>({x,z}))
 let leg=0,nextLook=0,target=null,nextShot=0,burst=0,shots=0
 function control(){
  if(p.life<=0||room.wave>1||game.time<5)return
  if(distance(path[leg])<.52)leg=(leg+1)%path.length
  const dest=path[leg],side=bearing(dest)-p.yaw
  const fwd=Math.cos(side),strafe=-Math.sin(side)
  key('KeyW',fwd>.38);key('KeyS',fwd<-.38);key('KeyD',strafe>.38);key('KeyA',strafe<-.38)
  if(game.time>=nextLook){
   nextLook=game.time+1/15
   target=null
   const eye=camera.position
   for(const e of room.enemies){
    if(e.team204===p.team204||e.life<=0||target&&distance(e)>=distance(target))continue
    if(q.blockSight(room,eye,e,1.36)&&q.lineFree(eye.x,eye.z,eye.y,e.x,e.z,1.36))target=e
   }
  }
  const at=target||{x:0,z:-12},yaw=bearing(at)-p.yaw
  const pitch=Math.atan2(1.38-camera.position.y,distance(at))-p.pitch
  const rate=angle=>Math.max(-.067,Math.min(.067,angle*.19))/(.0022*settings.sens)
  q.look(-rate(Math.atan2(Math.sin(yaw),Math.cos(yaw))),-rate(pitch))
  const w=q.gear()
  if(!w||q.state.task)return
  if(!w.mag?.q||w.jam15){key('KeyR',true);key('KeyR',false);return}
  if(!target||game.time<nextShot||q.state.shootCD>0)return
  const ammo=w.mag.q
  q.fire()
  if(w.mag.q<ammo){
   shots++
   nextShot=game.time+(++burst%5===0?.34:.095)
  }
 }
 return {
  tick(n){while(n--){control();q.tick(dt)}},
  get shots(){return shots}
 }
}
;(()=>{
const en=document.documentElement.lang==='en'
const t=(ru,eng)=>en?eng:ru
const stages=[
 [1,'100 %'],[.75,'75 %'],[1.25,'125 %'],
 [1,t('100 % · без SSAO','100 % · no SSAO')],
 [1,t('100 % · оружие 1:1','100 % · weapon 1:1')],
 [1,t('100 % · повтор','100 % · repeat')],
 [1,t('Бой · 100 %','Combat · 100 %')],[.75,t('Бой · 75 %','Combat · 75 %')],
 [1.25,t('Бой · 125 %','Combat · 125 %')]
]
let pilot
const data=window.benchResults=[]
const root=document.createElement('div')
root.id='bench206'
root.style.cssText='position:fixed;inset:0;z-index:200000;display:grid;place-items:center;pointer-events:auto;background:#0f0b09ad;touch-action:pan-y'
const ui=root.attachShadow({mode:'open'})
ui.innerHTML=`<style>
*{box-sizing:border-box}section{font:clamp(15px,3.8vh,22px)/1.3 O,Arial,sans-serif;letter-spacing:.015em;background:#1f150ff7;color:#ffe8c9;border:1px solid #aa825b;padding:4vh 5vw;max-width:min(665px,94vw);max-height:96vh;overflow-y:auto;text-align:left;touch-action:pan-y}
h2{font-size:1.55em;margin:0;color:#ffbe72;font-weight:400}p{margin:.65em 0;max-width:34em}small{color:#d8bfa1;display:block;font:0.8em/1.35 Arial,sans-serif}
button{color:#301909;font:inherit;background:#f1b363;padding:.4em 1.8em;border:0;margin-top:.7em;border-radius:2px;cursor:pointer}
output{position:fixed;top:16%;left:50%;transform:translateX(-50%);white-space:nowrap;background:#130e09ee;border:1px solid #ad794c;font:clamp(13px,3.4vh,23px)/1.2 O,sans-serif;color:#ffdfa9;padding:.35em 1em;text-align:center;min-width:36%}
table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums;font:clamp(11px,3.25vh,17px)/1.3 Arial,sans-serif;margin:1vh 0}
td,th{text-align:right;border-bottom:1px solid #855b3866;padding:.17em .55em}td:first-child,th:first-child{text-align:left;padding-left:0}th{color:#edb270}
</style><section></section><output hidden></output>`
const panel=ui.querySelector('section'),out=ui.querySelector('output')
const title=t('СКВОЗНЯК','CROSSDRAFT')+'　5 × 5　/　FPS'
let q,renderer,gl,stage=-1,phaseAt=0,last=0,stamp=0,elapsed=0,tickCarry=0,fired=0,cost=0,measured=false,active=false
let fw=0,fh=0,prevFrames=0,rows=[]
const round=n=>+n.toFixed(2)
const raf=window.requestAnimationFrame.bind(window)
window.requestAnimationFrame=fn=>raf(ms=>{
 if(!active)return fn(ms)
 const started=performance.now(),before=q.state.frames
 fn(ms)
 if(q.state.frames!==before)cost+=performance.now()-started
})
function ready(){
 if(!window.testGame)return setTimeout(ready,120)
 q=window.testGame
 document.body.appendChild(root)
 panel.innerHTML='<h2>'+title+'</h2><p>'+t('Поверните телефон горизонтально. Первые шесть замеров показывают одну сцену. Затем бот сыграет три отрезка боя.','Hold your phone sideways. Six passes use the same scene. A bot then plays three combat sequences.')+'</p><small>'+t('Тест займёт около минуты. Оставьте вкладку открытой. Результаты останутся на этом устройстве.','About a minute. Keep this tab open. Results stay on this device.')+'</small><button>'+t('Начать','Start')+'</button>'
 panel.querySelector('button').onclick=()=>{
  panel.innerHTML='<h2>'+t('Подготовка раунда…','Preparing round…')+'</h2>'
  setTimeout(launch,400)
 }
}
function fail(reason){
 active=false
 q?.freeze(true)
 root.style.background='#0d0908cc';out.hidden=true;panel.hidden=false
 panel.innerHTML='<h2>'+reason+'</h2><button>'+t('Запустить заново','Restart')+'</button>'
 panel.querySelector('button').onclick=()=>window.parent.location.reload()
}
function launch(){
 try{
  if(innerWidth<=innerHeight)return fail(t('Поверните телефон горизонтально','Rotate to landscape'))
  renderer=q.state.renderer;gl=renderer.getContext()
  renderer.info.autoReset=false
  const bind=renderer.setRenderTarget
  renderer.setRenderTarget=function(target,...args){
   if(target?.depthTexture&&target!==q.state.occlusion08?.target){fw=target.width;fh=target.height}
   return bind.call(this,target,...args)
  }
  q.state.settings.audio=false
  root.style.background='transparent';panel.hidden=true;out.hidden=false
  active=true;next();raf(frame)
 }catch(e){console.error(e);fail(t('Ошибка запуска','Launch failed'))}
}
function next(){
 stage++
 if(stage>=stages.length)return finish()
 const live=stage>=6
 const scale=stages[stage][0]
 q.state.settings.ssao=stage!==3
 q.state.settings.res=scale
 dispatchEvent(new Event('resize'))
 // The canvas was sized at 100%. Skip the weapon supersampling branch
 // without resizing the scene or changing the saved resolution.
 if(stage===4)q.state.settings.res=.999
 if(!stage||live){
  pilot=startRoundFPS(742113)
  pilot.tick(live?390:355)
  if(!live)q.jump(-2.2,13.63,-.72,-.12)
 }
 if(!q.room().squad204||q.room().enemies.length!==9||!q.gear())throw Error('5v5 setup')
 fw=fh=0;rows=[];stamp=last=elapsed=phaseAt=tickCarry=cost=0;measured=false
 prevFrames=q.state.frames;renderer.info.reset()
 out.textContent=(stage+1)+' / '+stages.length+'　'+stages[stage][1]+'　·　'+t('Прогрев','Warm-up')
}
function frame(ms){
 try{
  if(!active)return
  if(document.hidden||innerHeight>=innerWidth||q.state.mode!=='play'||gl.isContextLost())return fail(t('Тест прерван','Test interrupted'))
  if(!phaseAt)phaseAt=ms
  if(!measured&&ms-phaseAt>=(stage===0?2400:1050)){
   measured=true;last=ms;fired=pilot.shots
  }
  const state=q.state
  if(measured&&state.frames>prevFrames&&ms>last){
   const delta=ms-last
   rows.push([delta,cost,renderer.info.render.calls,renderer.info.render.triangles])
   last=ms;elapsed+=delta
   const goal=stage<6?3400:8000
   if(elapsed>=goal&&rows.length>=6){
    sample()
    next()
    if(active)raf(frame)
    return
   }
   if(ms-stamp>=400){
    stamp=ms
    out.textContent=(stage+1)+' / '+stages.length+'　'+stages[stage][1]+'　·　'+(1000*rows.length/elapsed).toFixed(1)+' FPS　·　'+Math.ceil((goal-elapsed)/1000)+t(' с',' s')
   }
   if(stage>=6){
    const t=performance.now()
    tickCarry+=Math.min(.135,delta/1000)
    const ticks=Math.floor(tickCarry*60)
    if(ticks>0){pilot.tick(ticks);tickCarry-=ticks/60}
    cost=performance.now()-t
   }else{
    state.p.yaw=-.72+.24*Math.sin(elapsed/goal*Math.PI*2);q.animateCamera(0)
    cost=0
   }
  }else cost=0
  prevFrames=state.frames;renderer.info.reset();raf(frame)
 }catch(e){console.error(e);fail(t('Ошибка замера','Test failed'))}
}
function sample(){
 const quant=(i,f)=>round(rows.map(v=>v[i]).sort((a,b)=>a-b)[Math.ceil(rows.length*f)-1])
 const avg=i=>Math.round(rows.reduce((a,b)=>a+b[i],0)/rows.length)
 const stat={stage,width:gl.drawingBufferWidth,height:gl.drawingBufferHeight,weaponW:fw,weaponH:fh,frames:rows.length,
  fps:round(rows.length*1000/elapsed),p50:quant(0,.5),p95:quant(0,.95),p99:quant(0,.99),
  slow:round(100*rows.filter(r=>r[0]>34).length/rows.length),worst:quant(0,1),cpu:quant(1,.5),cpu95:quant(1,.95),
  calls:avg(2),triangles:avg(3),time:round(elapsed),bots:q.room().enemies.length,fired:pilot.shots-fired,
  kills:q.state.game.kills,deaths:Number(q.state.p.life<=0),touch:Number(document.body.classList.contains('mobile93'))}
 data.push(stat)
}
function finish(){
 active=false;q.freeze(true)
 document.body.dispatchEvent(new KeyboardEvent('keydown',{code:'Escape',bubbles:true}))
 out.hidden=true;panel.hidden=false;root.style.background='#130e0bbd'
 panel.style.padding='2vh 4vw'
 panel.innerHTML='<h2>'+title+'</h2><table><thead><tr><th>'+t('Режим','Mode')+'</th><th>px</th><th>FPS</th><th>P95 '+t('мс','ms')+'</th><th>JS '+t('мс','ms')+'</th></tr></thead><tbody>'+data.map(v=>'<tr><td>'+stages[v.stage][1]+'</td><td>'+v.width+' × '+v.height+'</td><td>'+v.fps.toFixed(1)+'</td><td>'+v.p95.toFixed(1)+'</td><td>'+v.cpu.toFixed(1)+'</td></tr>').join('')+'</tbody></table><small>'+t('Готово. Сделайте скриншот таблицы.','Done. Take a screenshot of the table.')+'</small><button>'+t('Повторить','Repeat')+'</button>'
 panel.querySelector('button').onclick=()=>window.parent.location.reload()
}
ready()
})()
