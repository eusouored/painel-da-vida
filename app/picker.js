// O campo continua responsável por digitação, validação e formato salvo.
(()=>{
'use strict'
const pad=n=>String(n).padStart(2,'0')
const iso=d=>[String(d.getFullYear()).padStart(4,'0'),pad(d.getMonth()+1),pad(d.getDate())].join('-')
const months=Array.from({length:12},(_,m)=>new Date(2020,m,1).toLocaleString('pt-BR',{month:'long'}))
function openPicker(field){
 const date=field.type==='date', now=new Date(), today=iso(now)
 const dlg=document.createElement('dialog')
 dlg.className='pv-picker'
 dlg.setAttribute('aria-label',date?'Escolher data':'Escolher horário')
 const probe=field.cloneNode()
 const valid=value=>{probe.value=value;return !!probe.value&&probe.validity.valid}
 function commit(value){
  if(value&&!valid(value))return
  dlg.close()
  if(!field.isConnected||field.value===value&&!field.validity.badInput)return
  field.value=value
  for(const type of ['input','change'])field.dispatchEvent(new Event(type,{bubbles:true}))
 }
 function node(parent,tag,text){
  const el=document.createElement(tag)
  if(text!=null)el.textContent=text
  parent.append(el)
  return el
 }
 function tools(){const el=node(dlg,'div');el.className='pv-tools';return el}
 function button(parent,text,click,disabled=false){
  const b=node(parent,'button',text);b.type='button';b.disabled=disabled;b.onclick=click;return b
 }
 function choice(parent,label,items,index){
  const s=node(parent,'select');s.setAttribute('aria-label',label)
  items.forEach((v,i)=>s.add(new Option(v,i,false,i===index)))
  return s
 }
 function position(){
  const width=document.documentElement.clientWidth
  dlg.style.maxWidth=Math.max(0,width-16)+'px'
  const r=field.getBoundingClientRect(),w=dlg.offsetWidth,h=dlg.offsetHeight
  dlg.style.left=Math.max(8,Math.min(width-w-8,r.left))+'px'
  dlg.style.top=Math.max(8,Math.min(innerHeight-h-8,r.bottom+h+12<=innerHeight?r.bottom+6:r.top-h-6))+'px'
 }
 const head=tools()
 if(date){
  dlg.classList.add('pv-calendar')
  const initial=/^\d{4}-\d{2}-\d{2}$/.test(field.value)?field.value:today
  let cursor=new Date(initial+'T12:00:00')
  let choosing=false
  const title=button(head,'',()=>{choosing=!choosing;paint()})
  title.className='pv-period'
  const caption=node(title,'span')
  title.insertAdjacentHTML('beforeend','<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>')
  const shift=n=>{
   cursor.setDate(1)
   cursor.setMonth(cursor.getMonth()+(choosing?12:1)*n)
   paint()
  }
  function arrow(n){
   const b=button(head,'',()=>shift(n))
   b.innerHTML='<svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+(n<0?'M13 4l-6 6 6 6':'M7 4l6 6-6 6')+'"/></svg>'
   return b
  }
  const prev=arrow(-1),next=arrow(1)
  const grid=node(dlg,'div')
  function paint(){
   const m=cursor.getMonth(),y=cursor.getFullYear()
   prev.disabled=y===1&&(choosing||!m);next.disabled=y===9999&&(choosing||m===11)
   prev.setAttribute('aria-label',choosing?'Ano anterior':'Mês anterior')
   next.setAttribute('aria-label',choosing?'Próximo ano':'Próximo mês')
   const label=choosing?'Escolher mês':months[m][0].toUpperCase()+months[m].slice(1)+' '+y
   caption.textContent=label
   title.setAttribute('aria-label',choosing?label+', voltar aos dias de '+y:label+', escolher mês e ano')
   title.setAttribute('aria-expanded',String(choosing))
   grid.replaceChildren()
   grid.className=choosing?'pv-months':'pv-days'
   if(choosing){
    const year=node(grid,'input')
    year.type='number';year.min=1;year.max=9999;year.value=y
    year.setAttribute('aria-label','Ano')
    const setYear=()=>{
     if(year.value&&year.validity.valid){
      cursor.setFullYear(+year.value,cursor.getMonth(),1)
      title.setAttribute('aria-label',year.value+', voltar aos dias')
      prev.disabled=+year.value===1;next.disabled=+year.value===9999
     }else year.value=cursor.getFullYear()
    }
    year.onchange=setYear
    year.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();setYear();grid.querySelector('button').focus()}}
    months.forEach((name,i)=>{
     const b=button(grid,name[0].toUpperCase()+name.slice(1,3),()=>{
      cursor.setMonth(i,1);choosing=false;paint()
      const focusDay=grid.querySelector('[tabindex="0"]')||title
      focusDay.focus()
     })
     b.setAttribute('aria-label',name);b.setAttribute('aria-pressed',String(m===i))
    })
   }else{
    for(const s of ['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'])node(grid,'span',s)
    const d=new Date(cursor);d.setDate(1)
    for(let i=0;i<(d.getDay()+6)%7;i++)node(grid,'i')
    while(d.getMonth()===m){
     const value=iso(d)
     const b=button(grid,d.getDate(),()=>commit(value),!valid(value))
     b.dataset.day=value;b.tabIndex=-1
     b.setAttribute('aria-label',d.toLocaleDateString('pt-BR',{dateStyle:'long'}))
     if(value===today)b.setAttribute('aria-current','date')
     b.setAttribute('aria-pressed',String(field.value===value));d.setDate(d.getDate()+1)
    }
    const active=grid.querySelector('[data-day="'+iso(cursor)+'"]:enabled')||grid.querySelector('button:enabled')
    if(active)active.tabIndex=0
   }
   if(dlg.open)position()
  }
  grid.onkeydown=e=>{
   if(!e.target.dataset.day)return
   const d=new Date(e.target.dataset.day+'T12:00:00')
   const delta={ArrowLeft:-1,ArrowRight:1,ArrowDown:7,ArrowUp:-7,Home:-((d.getDay()+6)%7),End:6-((d.getDay()+6)%7)}[e.key]
   if(delta===undefined)return
   e.preventDefault();d.setDate(d.getDate()+delta)
   if(d.getFullYear()<1||d.getFullYear()>9999||!valid(iso(d)))return
   cursor=d;paint();grid.querySelector('[data-day="'+iso(d)+'"]').focus()
  }
  paint()
 }else{
  const [h,m]=(field.value||'00:00').split(':').map(Number)
  const hh=choice(node(head,'label','Hora'),'Hora',Array.from({length:24},(_,i)=>pad(i)),h)
  const mm=choice(node(head,'label','Minuto'),'Minuto',Array.from({length:60},(_,i)=>pad(i)),m)
  const val=()=>pad(hh.value)+':'+pad(mm.value)
  const apply=button(head,'Aplicar',()=>commit(val()),!valid(val()))
  hh.onchange=mm.onchange=()=>apply.disabled=!valid(val())
 }
 const foot=tools()
 button(foot,'Limpar',()=>commit(''),field.required)
 button(foot,'Cancelar',()=>dlg.close())
 const v=date?today:pad(now.getHours())+':'+pad(now.getMinutes())
 button(foot,date?'Hoje':'Agora',()=>commit(v),!valid(v))
 // O foco inicial da abertura não é uma navegação por Tab.
 dlg.addEventListener('pointerdown',()=>dlg.classList.remove('pv-tab-focus'),true)
 dlg.addEventListener('keydown',e=>{
  if(!e.repeat)dlg.classList.toggle('pv-tab-focus',e.key==='Tab')
  e.stopPropagation()
  if(e.key==='Escape'&&!dlg.querySelector('select:open')){e.preventDefault();dlg.close()}
 })
 dlg.addEventListener('click',e=>{e.stopPropagation();if(e.target===dlg){const r=dlg.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dlg.close()}})
 dlg.addEventListener('close',()=>{window.removeEventListener('resize',position);dlg.remove()})
 window.addEventListener('resize',position)
 document.body.append(dlg);dlg.showModal();position()
 const target=dlg.querySelector('.pv-days [tabindex="0"]')||dlg.querySelector('.pv-period,select')
 target?.focus({preventScroll:true})
}
function enabled(t){return t.matches?.('input:is([type=date],[type=time]):enabled:not([readonly])')}
document.addEventListener('keydown',e=>{
 if(enabled(e.target)&&(e.key==='F4'||e.altKey&&e.key==='ArrowDown')){
  e.preventDefault();e.stopPropagation();openPicker(e.target)
 }
},true)
document.addEventListener('click',e=>{
 const t=e.target
 if(!enabled(t)||!e.detail)return
 const r=t.getBoundingClientRect(),css=getComputedStyle(t)
 if(r.right-e.clientX>parseFloat(css.paddingRight)+parseFloat(css.fontSize)+5)return
 e.preventDefault();e.stopPropagation();openPicker(t)
},true)
})()
