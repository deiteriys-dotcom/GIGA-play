'use strict'
const api={"url":"https://dqjyqqwxzhlsrdboltvg.supabase.co","key":"sb_publishable_oYT_ye6PonrhHa4B0nuQxg_uDVNLzLB"}
const $=id=>document.getElementById(id)
const labels={won:'Победа',dead:'Гибель',saved:'Сохранено',active:'Без финала'}
const zones=['Голова','Торс','Левая рука','Правая рука','Левая нога','Правая нога']
const slots={arms:'Оружие',plates:'Броня',belt:'Пояс',quick:'Разгрузка',bag:'Рюкзак'}
const n=x=>Math.max(0,Number(x)||0)
const list=x=>Array.isArray(x)?x.filter(o=>o&&typeof o==='object'):[]
const date=t=>new Date(t).toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short'})
const clock=x=>Math.floor(x/60)+':'+String(Math.floor(x%60)).padStart(2,'0')
const short=r=>'#'+r.player.slice(0,8).toUpperCase()
const final=r=>r.status==='won'||r.status==='dead'
const cause=d=>d?.type==='shot'?'Выстрел · '+(zones[d.zone]||'—'):d?.type==='grenade'?'Граната':d?.type==='bleed'?'Кровотечение':'Неизвестно'
let token='',runs=[]
// Every game field is untrusted. Only render strings via textContent.
function el(parent,tag,text='',cls=''){
 const e=document.createElement(tag);e.className=cls;e.textContent=String(text);parent.append(e);return e
}
function table(container,headers,rows,open){
 container.replaceChildren()
 if(!rows.length)return el(container,'p','Нет записей за этот период')
 const t=el(container,'table'),head=el(t,'tr')
 for(const h of headers)el(head,'th',h)
 rows.forEach((cols,i)=>{
  const row=el(t,'tr')
  if(open){
   row.tabIndex=0
   row.onclick=()=>open(i)
   row.onkeydown=e=>{if(e.key==='Enter')row.click()}
  }
  for(const c of cols)el(row,'td',c??'—',Object.hasOwn(labels,c)?c:'')
 })
}
function weapons(rows){
 const groups=new Map()
 for(const r of rows)for(const w of list(r.detail.weapons)){
  if(typeof w.key!=='string')continue
  if(!groups.has(w.key))groups.set(w.key,{name:w.name,shots:0,hits:0,kills:0,time:0,damage:0})
  const g=groups.get(w.key)
  for(const key of ['shots','hits','kills','time','damage'])g[key]+=n(w[key])
 }
 return [...groups.values()].sort((a,b)=>b.shots-a.shots||b.time-a.time)
}
function gunTable(target,rows){
 table(target,['Модель','Выстрелы','Попадания','Урон','Убийства','В руках'],weapons(rows).map(w=>[w.name,w.shots,w.hits+' / '+(w.shots?Math.round(w.hits*100/w.shots)+'%':'—'),Math.round(w.damage),w.kills,clock(w.time)]))
}
function show(r){
 const d=r.detail,box=$('report')
 box.replaceChildren()
 $('profile').textContent=short(r)+' · '+date(r.started)
 el(box,'h3',[labels[r.status],clock(r.seconds),'Код дома '+d.seed,'Уровень '+d.level,'Этаж '+(d.floor||'—'),'HP '+d.hp,'Убийства '+d.kills].join('　'))
 el(box,'p','Обновлено '+date(r.updated)+' · '+(d.compact?'Компактный':'Полный')+' · Сложность '+d.difficulty+' · v'+d.version+' · '+d.lang)
 if(r.status==='dead')el(box,'p',[cause(d.death),d.death?.weapon,d.death?.tier?'Тир '+d.death.tier:null].filter(Boolean).join(' · '),'dead')
 if(Array.isArray(d.health))el(box,'p',zones.map((z,i)=>z+' '+Math.round(n(d.health[i]))).join(' · '))
 gunTable(el(box,'div','','scroll'),[r])
 el(box,'h2',final(r)?'Инвентарь в конце рейда':'Последний снимок инвентаря')
 const gear=el(box,'div','','grid')
 for(const [slot,name] of Object.entries(slots)){
  const items=list(d.items).filter(o=>o.slot===slot)
  if(!items.length)continue
  const group=el(gear,'div')
  el(group,'h3',name)
  for(const o of items){
   const cell=el(group,'div','','item')
   const art=o.kind==='gun'&&Number.isInteger(o.model)?'w'+o.model:['band','heal','pack','mag','gren','part','kit'].includes(o.kind)?o.kind:null
   if(art){const img=el(cell,'img');img.alt='';img.src='icons/'+art+'.webp';img.onerror=()=>img.hidden=true}
   const info=el(cell,'div')
   el(info,'b',String(o.name)+(o.qty>1?' ×'+o.qty:''))
   el(info,'span',[o.tier?'Тир '+o.tier:null,o.caliber,o.ap?'ББ':null,o.ammo!=null?o.ammo+' патр.':null,o.condition!=null?o.condition+'%':null,...[o.parts,o.perks].filter(Array.isArray).flat()].filter(Boolean).join(' · '),'muted')
  }
 }
 $('detail').showModal()
}
function historyRows(){
 const term=$('query').value.trim().toLowerCase()
 const rows=runs.filter(r=>(!$('filter').value||$('filter').value===r.status)&&(short(r)+' '+r.player+' '+r.detail.seed).toLowerCase().includes(term))
 table($('history'),['Начало','Игрок','Время','Уровень / этаж','Убийства','Чаще стрелял','Исход',''],rows.map(r=>{
  const w=weapons([r])[0],d=r.detail
  return [date(r.started),short(r),clock(r.seconds),d.level+' / '+(d.floor||'—'),d.kills,w?.shots?w.name:'—',labels[r.status],'Открыть →']
 }),i=>show(rows[i]))
}
function render(data){
 const visits=data.filter(r=>r.kind==='visit'),people=new Map(),causes=new Map()
 runs=data.filter(r=>r.kind==='raid')
 const done=runs.filter(final),wins=done.filter(r=>r.status==='won').length
 for(const r of visits){
  if(!people.has(r.player))people.set(r.player,{r,count:0})
  people.get(r.player).count++
 }
 for(const r of done)if(r.status==='dead'){
  const c=cause(r.detail.death)
  causes.set(c,(causes.get(c)||0)+1)
 }
 const players=[...people.values()]
 $('metrics').replaceChildren()
 for(const [label,value] of [['Посещения',visits.length],['Игроки',players.length],['Играли до периода',players.filter(p=>p.r.returning_player).length],['Всего рейдов',runs.length],['Победы',done.length?wins+' / '+done.length+' · '+Math.round(100*wins/done.length)+'%':'—'],['Среднее время',done.length?clock(done.reduce((s,r)=>s+r.seconds,0)/done.length):'—']]){
  const c=el($('metrics'),'div',label,'card');el(c,'b',value)
 }
 gunTable($('guns'),runs)
 $('causes').replaceChildren()
 if(!causes.size)el($('causes'),'p','Нет зарегистрированных смертей')
 for(const [name,count] of [...causes].sort((a,b)=>b[1]-a[1])){
  const row=el($('causes'),'div','','row');el(row,'span',name);el(row,'b',count)
  el(el($('causes'),'div','','track'),'div').style.width=100*count/(done.length-wins)+'%'
 }
 historyRows()
 table($('visits'),['Игрок','Последний вход','Входы','Язык','Устройство','Версия'],players.map(({r,count})=>[short(r),date(r.started),count,r.detail.lang,r.detail.touch?'Сенсорное':'ПК',r.detail.version]),i=>{
  $('query').value=short(players[i].r);$('filter').value='';historyRows();$('tools').scrollIntoView()
 })
 $('stamp').textContent='Начались за выбранный период · обновлено '+date(Date.now())
}
async function request(path,body){
 const headers={apikey:api.key,'Content-Type':'application/json'}
 if(token)headers.Authorization='Bearer '+token
 const res=await fetch(api.url+path,{method:'POST',headers,body:JSON.stringify(body),cache:'no-store'})
 if(!res.ok)throw Error(res.status===429?'Слишком много попыток. Попробуй позже.':res.status>=500?'Сервис временно недоступен.':'Нет доступа. Проверь адрес, подтверждение почты и пароль.')
 return res.status===204?null:JSON.parse(await res.text(),(k,v)=>k==='toString'||k==='valueOf'?undefined:v)
}
async function load(){
 $('reload').disabled=$('period').disabled=true
 const until_at=new Date().toISOString(),since=new Date(Date.now()-86400000*Number($('period').value)).toISOString()
 const rows=[]
 try{
  for(;;){
   const page=await request('/rest/v1/rpc/raid_report',{since,until_at,skip_rows:rows.length})
   rows.push(...page)
   if(page.length<250)break
  }
  render(rows)
  $('login').hidden=true;$('exit').hidden=$('board').hidden=false
  $('status').textContent=''
 }finally{$('reload').disabled=$('period').disabled=false}
}
function error(e){$('status').textContent=e.message}
$('login').onsubmit=async e=>{
 e.preventDefault()
 const form=e.target,signup=e.submitter?.value==='signup'
 $('status').textContent='Подключение…'
 token=''
 try{
  const path=signup?'signup':'token?grant_type=password'
  const result=await request('/auth/v1/'+path,Object.fromEntries(new FormData(form)))
  form.password.value=''
  if(!result.access_token){$('status').textContent='Подтверди адрес по ссылке из письма. После подтверждения вернись на эту страницу и нажми «Войти».';return}
  token=result.access_token
  await load()
 }catch(e){token='';error(e)}
}
$('exit').onclick=async()=>{try{await request('/auth/v1/logout',{})}finally{location.reload()}}
$('period').onchange=$('reload').onclick=()=>load().catch(error)
$('close').onclick=()=>$('detail').close()
$('query').oninput=$('filter').onchange=historyRows
