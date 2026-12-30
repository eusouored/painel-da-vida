(()=>{'use strict';
/* ---------- utilidades ---------- */
const $=(s,r=document)=>r.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Math.random().toString(36).slice(2,9)+Date.now().toString(36).slice(-3);
const pad=n=>String(n).padStart(2,'0');
const iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const parseISO=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const today=()=>iso(new Date());
const addDays=(s,n)=>{const d=parseISO(s);d.setDate(d.getDate()+n);return iso(d)};
const daysBetween=(a,b)=>Math.round((parseISO(b)-parseISO(a))/864e5);
// Formatadores criados uma vez e resultados guardados por data: formatar datas e números era o maior custo de cada redesenho.
const memo=f=>{const m=new Map();return k=>{let v=m.get(k);if(v===undefined){v=f(k);if(m.size>4000)m.clear();m.set(k,v)}return v}};
const DF_DM=new Intl.DateTimeFormat('pt-BR',{day:'2-digit',month:'short'}),DF_WD=new Intl.DateTimeFormat('pt-BR',{weekday:'long',day:'numeric',month:'short'}),DF_WS=new Intl.DateTimeFormat('pt-BR',{weekday:'short'}),DF_WDL=new Intl.DateTimeFormat('pt-BR',{weekday:'long',day:'numeric',month:'long'}),DF_MY=new Intl.DateTimeFormat('pt-BR',{month:'long',year:'numeric'});
const NF_BRL=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}),NF_NUM=new Intl.NumberFormat('pt-BR',{maximumFractionDigits:1});
const fmtDate=memo(s=>s?DF_DM.format(parseISO(s)).replace('.',''):'');
const wdShort=memo(s=>DF_WS.format(parseISO(s)).replace('.',''));
const dayTitle=memo(s=>DF_WDL.format(parseISO(s)));
const fmtDM=s=>s.slice(8)+'/'+s.slice(5,7);
const brl=n=>NF_BRL.format(+n||0);
const num=n=>NF_NUM.format(+n||0);
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const sum=a=>a.reduce((s,v)=>s+(+v||0),0);
const avg=a=>a.length?sum(a)/a.length:0;
const hm=h=>{const m=Math.round(h*60);return Math.floor(m/60)+'h'+pad(m%60)};
const byId=(l,id)=>l.find(x=>x.id===id);
const lastDays=(n,end=today())=>Array.from({length:n},(_,i)=>addDays(end,i-n+1));
const weekStart=s=>addDays(s,-((parseISO(s).getDay()+6)%7));
const weekDays=(s=today())=>Array.from({length:7},(_,i)=>addDays(weekStart(s),i));
const wdName=memo(s=>DF_WD.format(parseISO(s)));
const monthName=memo(m=>DF_MY.format(new Date(+m.slice(0,4),+m.slice(5,7)-1,1)));
const f1=x=>+x.toFixed(1);
const autoDeadline=()=>{const end=periodRange('mes')[1];return daysBetween(today(),end)>=14?end:periodRange('mes',addDays(end,1))[1]};
const plu=(n,a,b)=>n+' '+(n===1?a:b);
const hue=s=>{let h=0;for(const c of String(s||'x'))h=(h*31+c.charCodeAt(0))%360;return h};

const PILLARS=[
 {id:'estudos',name:'Estudos',icon:'M3 9l9-5 9 5-9 5-9-5zM7 11.5V16c2.5 2 7.5 2 10 0v-4.5'},
 {id:'trabalho',name:'Trabalho',icon:'M4 8h16v11H4zM9 8V5h6v3M4 13h16'},
 {id:'financas',name:'Vida financeira',icon:'M4 7h14a2 2 0 012 2v9H4zM4 7V5h12v2M15.5 13h2'},
 {id:'leituras',name:'Leituras',icon:'M4 5h6a2 2 0 012 2v12a2 2 0 00-2-2H4zM20 5h-6a2 2 0 00-2 2v12a2 2 0 012-2h6z'},
 {id:'filmes-series',name:'Filmes e séries',icon:'M4 6h16v12H4zM8 6v12M16 6v12M4 10h4M4 14h4M16 10h4M16 14h4'},
 {id:'saude',name:'Saúde',icon:'M3 12h4l2-5 4 10 2-5h6'}];
const pName=id=>(byId(PILLARS,id)||{}).name||(id==='ajustes'?'Ajustes e backup':id==='mente'?'Mente':id==='geral'?'Geral':'');
// Ordem dos pilares escolhida por você (arrastando no menu); pilares novos entram no fim.
// Cores dos gráficos: cada hábito, meta, projeto, curso ou objetivo fica sempre com o mesmo tom, pela posição dele na própria lista.
const TONES=6,tone=n=>`--tone:var(--t${n});--tone-ink:var(--t${n}-ink);--tone-ink3:var(--t${n}-ink3)`,toneIdx=(list,id)=>{const i=(list||[]).findIndex(x=>x.id===id);return Math.max(i,0)%TONES+1};
const hTone=h=>h?tone(toneIdx(D.core.habits,h.id)):'',T_MOOD=tone(2),T_SLEEP=tone(3);
const navOrder=()=>['visao-geral','semana',...pillars().map(p=>p.id)];
const pillars=()=>{const o=(D.core&&D.core.settings.pillarOrder)||[];return[...o.map(id=>byId(PILLARS,id)).filter(Boolean),...PILLARS.filter(p=>!o.includes(p.id))]};
// Hábitos pausados saem do check-in e das telas, mas os registros continuam guardados.
// Dias ISO, de segunda (1) a domingo (7). Sem agenda, o hábito continua diário.
const allWeek=[1,2,3,4,5,6,7],habitDays=['Segunda-feira','Terça-feira','Quarta-feira','Quinta-feira','Sexta-feira','Sábado','Domingo'];
// Cada intervalo termina na véspera de "until". A agenda atual vale após o último intervalo.
function scheduleAt(h,dt){
 const past=h.scheduleHistory;
 if(!past?.length||dt>=past.at(-1).until)return h.weekdays;
 let lo=0,hi=past.length-1;
 while(lo<hi){const mid=(lo+hi)>>1;if(dt<past[mid].until)hi=mid;else lo=mid+1}
 return past[lo].weekdays;
}
function scheduled(h,dt){
 const days=scheduleAt(h,dt);
 return !days?.length||days.includes(parseISO(dt).getDay()||7);
}
function normalizeHistory(h){
 if(!Array.isArray(h.scheduleHistory)){delete h.scheduleHistory;return}
 const byDate=new Map();
 for(const item of h.scheduleHistory){
  if(!isDate(item?.until))continue;
  const entry={until:item.until,weekdays:item.weekdays};
  normalizeSchedule(entry);
  byDate.set(entry.until,entry);
 }
 if(byDate.size)h.scheduleHistory=[...byDate.values()].sort((a,b)=>a.until.localeCompare(b.until));
 else delete h.scheduleHistory;
}
function saveSchedule(h,old,dt){
 normalizeSchedule(h);
 if(!old||String(old.weekdays)===String(h.weekdays))return;
 const past=(old.scheduleHistory||[]).filter(entry=>entry.until<=dt);
 // Várias edições no mesmo dia preservam apenas a agenda da véspera.
 if(past.at(-1)?.until!==dt)past.push({until:dt,weekdays:old.weekdays?.slice()});
 if(String(past.at(-1).weekdays)===String(h.weekdays))past.pop();
 if(past.length)h.scheduleHistory=past;else delete h.scheduleHistory;
}
const usesCheckin=h=>h.pillar!=='financas';
const checkinHabits=()=>activeHabits().filter(usesCheckin);
const todayHabits=(dt=today())=>checkinHabits().filter(h=>scheduled(h,dt));
const scheduleLabel=h=>h.weekdays?.length?h.weekdays.map(n=>habitDays[n-1].slice(0,3)).join(' · '):'Todos os dias';
function normalizeSchedule(h){
 const days=Array.isArray(h.weekdays)?allWeek.filter(n=>h.weekdays.includes(n)):[];
 if(days.length&&days.length<7)h.weekdays=days;else delete h.weekdays;
}
const activeHabits=()=>D.core.habits.filter(h=>!h.off);
const hmMin=m=>m>=60?hm(m/60):num(m)+' min';
const addMonths=(m,n)=>{const d=new Date(+m.slice(0,4),+m.slice(5,7)-1+n,1);return d.getFullYear()+'-'+pad(d.getMonth()+1)};
const daysLeftTxt=n=>n<0?`venceu há ${n===-1?'1 dia':-n+' dias'}`:n===0?'vence hoje':n===1?'vence amanhã':`faltam ${n} dias`;
const XI='<svg class="xi" viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7"/></svg>';
const GRIP='<svg class="grip" aria-hidden="true" width="8" height="12" viewBox="0 0 8 12" fill="currentColor"><circle cx="2" cy="2" r="1.25"/><circle cx="6" cy="2" r="1.25"/><circle cx="2" cy="6" r="1.25"/><circle cx="6" cy="6" r="1.25"/><circle cx="2" cy="10" r="1.25"/><circle cx="6" cy="10" r="1.25"/></svg>';
const CHEV='<svg class="chev" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5L10.5 8 6 12.5"/></svg>';
const NAV_ICON={'visao-geral':'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',semana:'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',ajustes:'M4 7h10M18 7h2M4 17h4M12 17h8M14 5v4M8 15v4'};
const svgI=d=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const CHL='<svg class="chv" viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3.5L5.5 8 10 12.5"/></svg>',CHR='<svg class="chv" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5L10.5 8 6 12.5"/></svg>';
const CHECK='<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7"/></svg>';
const ST_ICON={
 good:'<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7" fill="var(--acc)"/><path d="M4.8 8.3l2.2 2.2 4.2-4.8" fill="none" stroke="var(--acc-ink)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
 warn:'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.5l7 12.5H1z" fill="var(--warn)"/><path d="M8 6v4M8 11.6v.4" stroke="var(--acc-ink)" stroke-width="1.6" stroke-linecap="round"/></svg>',
 crit:'<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="1.5" y="1.5" width="13" height="13" rx="3" fill="var(--crit)"/><path d="M5.3 5.3l5.4 5.4M10.7 5.3l-5.4 5.4" stroke="var(--acc-ink)" stroke-width="1.8" stroke-linecap="round"/></svg>',
 info:'<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 7.2v4M8 4.6v.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
 ok:''};
const THEME_ICON={auto:'<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="M10 3a7 7 0 000 14z" fill="currentColor"/></svg>',light:'<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="10" cy="10" r="3.5"/><path d="M10 2v2M10 16v2M2 10h2M16 10h2M4.3 4.3l1.4 1.4M14.3 14.3l1.4 1.4M4.3 15.7l1.4-1.4M14.3 5.7l1.4-1.4"/></svg>',dark:'<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="M16 12.5A6.5 6.5 0 017.5 4a6.5 6.5 0 108.5 8.5z"/></svg>'};
const THEME_NAME={auto:'automático',light:'claro',dark:'escuro'};
const MOODS=['','Péssimo','Ruim','Ok','Bem','Ótimo'];
const PER={dia:{d:1,l:'por dia'},semana:{d:7,l:'por semana'},quinzena:{d:14,l:'a cada 2 semanas'},mes:{d:30.44,l:'por mês'},bimestre:{d:60.88,l:'a cada 2 meses'},trimestre:{d:91.31,l:'por trimestre'},semestre:{d:182.62,l:'por semestre'},ano:{d:365.25,l:'por ano'},unica:{d:0,l:'até uma data'}};
const CATS=['Alimentação','Mercado','Transporte','Moradia','Saúde','Educação','Impostos','Dívidas e juros','Família','Lazer','Assinaturas','Compras','Investimentos','Renda','Transferências','Pagamento de fatura','Outros'];
const CAT_RULES=[
 [/pagamento (de |da )?fatura|pgto\.? ?fatura|pag\.? fatura|pagamento recebido|fatura (do )?cart/i,'Pagamento de fatura'],
 [/sal[aá]rio|pagamento de sal|folha|pro.?labore|rendimento|benef[ií]cio inss|inss benef|aposentadoria/i,'Renda'],
 [/(?<!\p{L})(das|darf|ipva|iptu|irpf|dasn)(?!\p{L})|simples nacional|imposto|tribut|licenciamento/iu,'Impostos'],
 [/juros|(?<!\p{L})iof(?!\p{L})|encargo|multa|rotativo|acordo|renegocia|empr[eé]stimo|financiamento|cheque especial|consignado/iu,'Dívidas e juros'],
 [/plano de sa[uú]de|unimed|amil|hapvida|sulam[eé]rica|bradesco sa[uú]de|notredame|farm[aá]cia|drog|hospital|cl[ií]nica|m[eé]dic|dentist|laborat|academia|smart ?fit|gympass|wellhub/i,'Saúde'],
 [/ifood|restaurante|lanch|pizza|burger|padaria|caf[eé]|bar |rappi|mc ?donald/i,'Alimentação'],
 [/amazon|mercado ?livre|shopee|magalu|americanas|shein|aliexpress|loja/i,'Compras'],
 [/mercado|supermerc|atacad|carrefour|assa[ií]|p[aã]o de a[cç]|hortifruti|extra /i,'Mercado'],
 [/uber|99 ?app|99\*|posto|combust|shell|ipiranga|metr[oô]|[oô]nibus|estaciona|ped[aá]gio/i,'Transporte'],
 [/(?<!\p{L})(aluguel|condom\p{L}*|energia|enel|cpfl|light|sabesp|[aá]gua|internet|vivo|claro|tim|g[aá]s)(?!\p{L})/iu,'Moradia'],
 [/netflix|spotify|prime|disney|hbo|max\b|youtube|icloud|google one|assinatura|crunchyroll/i,'Assinaturas'],
 [/cinema|ingresso|show|steam|playstation|xbox|nintendo|livraria/i,'Lazer'],
 [/faculdade|universidade|curso|udemy|alura|coursera|duolingo|escola|mensalidade|material escolar|matr[ií]cula/i,'Educação'],
 [/invest|cdb|tesouro|corretora|aplica[cç][aã]o|poupan[cç]a|xp |rico |nuinvest/i,'Investimentos'],
 [/(pix|ted|doc|transfer\p{L}*).{0,14}receb|receb\p{L}*.{0,14}(pix|ted|transfer)/iu,'Renda'],
 [/pix|ted|doc|transfer/i,'Transferências']];

/* ---------- estado e salvamento ---------- */
let D={};
const ui={date:today(),year:+today().slice(0,4),wall:'',seg:null,selMood:null,openMood:null,promptShift:0,cs:null,lastRoute:'',finMonth:today().slice(0,7),mediaFilter:'todos',mediaSearch:'',mediaStatus:'todos',bookSearch:'',bookStatus:'todos',healthDate:null,healthYear:null,sleepDrafts:new Map(),draft:null,imp:null,bk:null,busy:''};
const store={mode:'loading',desktop:null,cfg:null,bad:new Set(),lastErr:null,errPart:'',retry:0,col:null,assets:null,downloads:null,dirty:new Set(),remotePending:new Set(),retiredPosters:new Set(),timer:null,busy:false,state:'idle'};
let lastDay=today();
const READY=()=>['cloud','local','desktop'].includes(store.mode);
const aurl=id=>store.desktop?'arquivo://local/'+encodeURIComponent(id):'/_blob/'+id;
const curYear=()=>+today().slice(0,4);
const refDay=()=>ui.year<curYear()?ui.year+'-12-31':today();
const MES_LONG=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const MES=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
let hostTheme=document.documentElement.getAttribute('data-theme');

function defaults(){return{
 core:{settings:{theme:'auto',sleepGoal:7,sleepMin:6,lastBackup:''},
  habits:[
   {id:'treino',name:'Treino',type:'check',pillar:'saude',goal:0,per:'semana',created:today()},
   {id:'paginas',name:'Páginas lidas',type:'num',unit:'pág',pillar:'leituras',goal:0,per:'dia',created:today()},
   {id:'estudo',name:'Tempo estudando',type:'num',unit:'min',pillar:'estudos',goal:0,per:'dia',created:today()},
   {id:'lazer',name:'Tempo de lazer',type:'num',unit:'min',pillar:'saude',goal:0,per:'dia',created:today()},
   {id:'duolingo',name:'Prática de idioma (app)',type:'check',pillar:'estudos',goal:7,per:'semana',base:0,baseDate:today(),created:today()},
   {id:'trabalho-h',name:'Horas de trabalho',type:'num',unit:'h',pillar:'trabalho',goal:0,per:'dia',created:today()}],
  goals:[
   {id:'g-livro',pillar:'leituras',title:'Ler um livro por mês',metric:'books',target:1,per:'mes',created:today()}],
  steps:[],projects:[],reviews:{}},
 lib:{books:[],media:[],current:''},
 edu:{courses:[],subjects:[],sessions:[],exams:[],reviews:[],weeks:{},timer:null},
 work:{entries:[],weeks:{},timer:null},
 fin:{balance:0,salary:0,salaryDay:5,salaryGot:{},incomes:[],bills:[],recv:[],invest:[],cards:[],debts:[],budget:{limits:{}},reviews:{},biz:{}}}}
const KEY_OK=/^[\w-]{1,40}$/;
const DOC_KEY=/^(core|lib|edu|work|fin|log-\d{4}|tx-\d{4})$/;
const fixIds=l=>{const seen=new Set();return(Array.isArray(l)?l:[]).filter(x=>x&&typeof x==='object'&&!Array.isArray(x)).map(x=>{if(!KEY_OK.test(String(x.id||''))||seen.has(x.id))x.id=uid();seen.add(x.id);return x})};
const fixNums=(o,keys)=>{for(const k of keys)if(o[k]!==undefined&&o[k]!==''){const v=+o[k];o[k]=isFinite(v)?v:''}};
const dateShape=v=>typeof v==='string'&&/^\d{4}-\d\d-\d\d$/.test(v);
const isDate=v=>dateShape(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
function normalizeDocs(raw){const d=defaults();
 for(const k in raw||{}){const v=raw[k];if(!DOC_KEY.test(k)||!v||typeof v!=='object'||Array.isArray(v))continue;if(d[k])d[k]={...d[k],...v};else d[k]=v}
 d.core.settings={...defaults().core.settings,...d.core.settings};
 for(const k of['habits','goals','steps','projects'])d.core[k]=fixIds(d.core[k]);d.core.mind=normMind(d.core.mind);
 /* Mente saiu do painel: passos dela vão para Geral (aparecem em Hoje); hábitos e metas vão para Saúde. */
 for(const x of d.core.steps)if(x.pillar==='mente')x.pillar='geral';
 for(const x of d.core.habits.concat(d.core.goals,d.core.steps))if(!byId(PILLARS,x.pillar)&&!(x.pillar==='geral'&&d.core.steps.includes(x)))x.pillar='saude';
 d.lib.books=fixIds(d.lib.books);d.lib.media=fixIds(d.lib.media);for(const k of['courses','subjects','sessions','exams','reviews'])d.edu[k]=fixIds(d.edu[k]);
 d.edu.weeks=d.edu.weeks&&typeof d.edu.weeks==='object'&&!Array.isArray(d.edu.weeks)?d.edu.weeks:{};
 {const tm=d.edu.timer;d.edu.timer=tm&&typeof tm==='object'&&isFinite(+tm.start)&&+tm.start>0?{start:+tm.start,subject:String(tm.subject||'')}:null}
 for(const c of d.edu.courses)fixNums(c,['hours']);
 d.work.entries=fixIds(d.work.entries).filter(e=>dateShape(e.date));for(const e of d.work.entries)fixNums(e,['min','brk']);
 d.work.weeks=d.work.weeks&&typeof d.work.weeks==='object'&&!Array.isArray(d.work.weeks)?d.work.weeks:{};
 {const tm=d.work.timer;d.work.timer=tm&&typeof tm==='object'&&isFinite(+tm.start)&&+tm.start>0?{start:+tm.start,project:String(tm.project||''),paused:Math.max(0,+tm.paused||0),pauseAt:+tm.pauseAt>=+tm.start?+tm.pauseAt:null}:null}
 for(const x of d.core.projects)fixNums(x,['value','rate','paid']);
 for(const x of d.core.steps)if(x.time&&!/^\d\d:\d\d$/.test(String(x.time)))x.time='';
 for(const x of d.edu.subjects)fixNums(x,['weight','weekly','absences','maxAbs','minGrade']);
 for(const x of d.edu.sessions){fixNums(x,['min','q','ok','words']);if(!dateShape(x.date))x.date=today()}
 for(const x of d.edu.exams)fixNums(x,['score','max']);
 d.edu.reviews=d.edu.reviews.filter(r=>dateShape(r.due));
 for(const k of['bills','recv','invest'])d.fin[k]=fixIds(d.fin[k]);
 for(const k in d){if(/^tx-\d{4}$/.test(k)){d[k].items=fixIds(d[k].items);for(const x of d[k].items){
  if(!dateShape(x.date))x.date=k.slice(3)+'-01-01';
  if(x.balanceApplied!==undefined&&typeof x.balanceApplied!=='boolean')x.balanceApplied=false;
  if(x.balanceEpoch!==undefined&&typeof x.balanceEpoch!=='string'){delete x.balanceEpoch;x.balanceApplied=false}
 }}if(/^log-\d{4}$/.test(k)){if(!d[k].days||typeof d[k].days!=='object')d[k].days={};for(const dd of Object.values(d[k].days)){if(!dd||typeof dd!=='object')continue;if(Array.isArray(dd.moods)){dd.moods=dd.moods.filter(e=>e&&+e.v>=1&&+e.v<=5).map(e=>{const nt=typeof e.note==='string'?e.note.trim().slice(0,240):'';return nt?{t:/^\d\d:\d\d$/.test(e.t||'')?e.t:'',v:Math.round(+e.v),note:nt}:{t:/^\d\d:\d\d$/.test(e.t||'')?e.t:'',v:Math.round(+e.v)}});if(dd.moods.length&&!(+dd.mood>=1))dd.mood=Math.round(dd.moods.reduce((a,e)=>a+e.v,0)/dd.moods.length);if(!dd.moods.length)delete dd.moods}for(const q of['en','st'])if(dd[q]!=null&&!(+dd[q]>=1&&+dd[q]<=5))delete dd[q];for(const q of['sleepStart','sleepEnd','note'])if(dd[q]!=null&&typeof dd[q]!=='string')delete dd[q];if(dd.h!=null&&(typeof dd.h!=='object'||Array.isArray(dd.h)))dd.h={};if(dd.tags&&!Array.isArray(dd.tags))delete dd.tags;if(dd.grat&&!Array.isArray(dd.grat))delete dd.grat;if(dd.th&&!Array.isArray(dd.th))delete dd.th}}}
  for(const h of d.core.habits){normalizeSchedule(h);normalizeHistory(h);if(!habitIcons.has(h.icon))delete h.icon;if(h.type!=='num')h.type='check';if(!PER[h.per]||h.per==='unica')h.per=h.type==='num'?'dia':'semana';fixNums(h,['goal','base']);h.off=h.off===true;if(+h.base&&h.baseThrough===undefined)h.baseThrough=h.baseDate?addDays(h.baseDate,-1):''}
 for(const g of d.core.goals){fixNums(g,['target']);if(!PER[g.per])g.per='mes';if(g.deadline&&!isDate(g.deadline))g.deadline=''}
 for(const x of d.core.steps){x.text=String(x.text||'');if(x.due&&!isDate(x.due))x.due=''}
 for(const x of d.edu.exams){if(x.date&&!isDate(x.date))x.date='';if(x.repeat&&!REP.some(r=>r[0]===x.repeat))x.repeat=''}
 for(const b of d.lib.books){for(const f of['deadline','start','end','date'])if(b[f]&&!isDate(b[f]))b[f]='';fixNums(b,['pages','page','rating'])}
 for(const m of d.lib.media){if(m.status==='vendo')m.status='quero';for(const f of['date','start'])if(m[f]&&!isDate(m[f]))m[f]='';fixNums(m,['season','episode','episodesTotal','rating','runtime']);if(typeof m.synopsis!=='string')delete m.synopsis;if(m.kind==='filme'){delete m.season;delete m.episode;delete m.episodesTotal}else if(!(+m.episodesTotal>0))delete m.episodesTotal}
 for(const b of d.fin.bills)fixNums(b,['amount','day']);
 for(const r of d.fin.recv)fixNums(r,['amount']);
 for(const i of d.fin.invest)fixNums(i,['target','saved','monthly']);
 fixNums(d.fin,['balance','salary','salaryDay']);fixNums(d.core.settings,['sleepGoal','sleepMin']);
 {const o=d.core.settings.pillarOrder;d.core.settings.pillarOrder=Array.isArray(o)?[...new Set(o.filter(id=>byId(PILLARS,id)))]:[]}
 d.core.reviews=d.core.reviews&&typeof d.core.reviews==='object'?d.core.reviews:{};
 d.fin.salaryGot=d.fin.salaryGot&&typeof d.fin.salaryGot==='object'?d.fin.salaryGot:{};
 // Vida financeira: o salário antigo vira a primeira renda; contas sem início passam a valer a partir do primeiro mês marcado.
 {const F=d.fin,obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
  // Olha o documento gravado: defaults() já traz incomes:[] e esconderia os dados antigos.
  if(!Array.isArray(raw&&raw.fin&&raw.fin.incomes)){F.incomes=[];if(+F.salary>0)F.incomes.push({id:'sal',name:'Salário',kind:'salario',amount:+F.salary,day:+F.salaryDay||5,freq:'mensal',who:'',got:{...F.salaryGot}})}
  for(const k of['incomes','cards','debts'])F[k]=fixIds(F[k]);
  for(const i of F.incomes){fixNums(i,['amount','day','month','parts']);i.got=obj(i.got)}
  for(const b of F.bills){fixNums(b,['month','parts']);b.paid=obj(b.paid);if(b.amt)b.amt=obj(b.amt);if(!b.since&&b.freq!=='anual'){const ks=Object.keys(b.paid).filter(k=>b.paid[k]).sort();b.since=ks[0]||today().slice(0,7)}if(b.day===0)b.day=''}
  for(const c of F.cards){fixNums(c,['closeDay','dueDay','max']);c.paid=obj(c.paid)}
  for(const x of F.debts){fixNums(x,['balance','rate','payment','left','dueDay']);x.paid=obj(x.paid);x.hist=Array.isArray(x.hist)?x.hist:[]}
  // Uma data inválida não deve impedir o uso dos outros meses do mesmo registro.
  if(F.balanceEpoch!==undefined&&typeof F.balanceEpoch!=='string')delete F.balanceEpoch;
  for(const item of [...F.incomes,...F.recv,...F.bills,...F.cards,...F.debts,...F.invest]){
   if(item.markEpochs!==undefined)item.markEpochs=obj(item.markEpochs);
   for(const field of ['paidDates','doneDates'])if(item[field]!==undefined){
    const dates=item[field]=obj(item[field]);
    for(const [month,date] of Object.entries(dates)){
     if(!isDate(date)||date.slice(0,7)!==month)delete dates[month]
    }
   }
  }
  for(const i of F.invest)if(i.done!==undefined)i.done=obj(i.done);
  F.budget=obj(F.budget);F.budget.limits=obj(F.budget.limits);F.reviews=obj(F.reviews);if(F.bizOn===undefined)F.bizOn=F.biz===true||!!(F.biz&&typeof F.biz==='object'&&Object.keys(F.biz).length);F.biz=obj(F.biz);fixNums(F.biz,['balance','limit'])}
 for(const x of d.lib.books.concat(d.lib.media)){if(x.asset&&!/^[\w.-]{1,80}$/.test(String(x.asset)))delete x.asset;if(x.img&&!/^data:image\/(jpeg|png|webp);base64,/.test(String(x.img)))delete x.img}
 for(const c of d.edu.courses)if(c.cert&&(typeof c.cert!=='object'||!/^[\w.-]{1,80}$/.test(String(c.cert.asset||''))))delete c.cert;
 if(!d.core.settings.appGeneric){const h=d.core.habits.find(x=>x.id==='duolingo'&&x.name==='Duolingo');if(h)h.name='Prática de idioma (app)';d.core.settings.appGeneric=true}
 delete d.core.career;
 recoverFinishedBooks(d,isDate);
 return d
}
function hydrate(raw){
 D=normalizeDocs(raw);ui.sleepDrafts.clear();try{_txv++}catch(e){}
 // Preservar apenas o vínculo implícito que já era mostrado hoje.
 const date=today(),day=dayGet(date),b=currentBook();
 if(day?.pa===undefined&&day?.h?.paginas>0&&b&&!(date<b.start)){
  saveReadingCredits(day,readingCredits(day,+day.h.paginas,b));
  touch('log-'+date.slice(0,4))
 }
 // Fixar o ano do saldo inicial sem inventar uma data de início.
 const pending=D.lib.books.filter(x=>x.status==='lendo'&&+x.page>0&&!x.start&&!/^\d{4}$/.test(x.progressYear));
 if(!pending.length)return;
 const first=new Map();
 for(const [key,log] of Object.entries(D)){
  if(!/^log-\d{4}$/.test(key))continue;
  for(const [dt,d] of Object.entries(log.days)){
   if(dt>date||!d?.pa)continue;
   for(const c of readingCredits(d,+d.h?.paginas||0)){
    if(c.book&&dt<(first.get(c.book)||date))first.set(c.book,dt)
   }
  }
 }
 for(const x of pending)x.progressYear=(first.get(x.id)||date).slice(0,4);
 touch('lib')
}
function touch(key){if(/^tx-/.test(key))_txv++;store.dirty.add(key);clearTimeout(store.timer);store.timer=setTimeout(flush,700);setSave('saving')}
function relatedGroups(keys){
 return [/^(core|lib|edu|work|log-\d{4})$/, /^(fin|tx-\d{4})$/]
  .map(re=>keys.filter(k=>re.test(k)&&D[k])).filter(group=>group.length>1)
}
async function flush(){
 if(store.busy){clearTimeout(store.timer);store.timer=setTimeout(flush,400);return}
 store.busy=true;const keys=[...store.dirty].filter(k=>!store.bad.has(k)&&!store.remotePending.has(k));store.dirty.clear();const conflicts=[...store.remotePending],failed=[];let err=null;
 // Mantenha os documentos da mesma operação juntos, inclusive durante a resolução de conflitos.
 const grouped=new Map();
 if(store.mode==='desktop'&&store.desktop?.writeGroup){
  for(const group of relatedGroups(keys)){
   const docs=JSON.parse(JSON.stringify(Object.fromEntries(group.map(k=>[k,D[k]]))));
   const retired=[...store.retiredPosters];
   let result;
   try{result=await store.desktop.writeGroup(docs)}catch(e){result={error:e.code||'gravar'}}
   for(const k of group)grouped.set(k,{result,data:docs[k],retired})
  }
 }
 for(const k of keys){if(!D[k])continue;
  try{const batch=grouped.get(k),data=batch?.data||JSON.parse(JSON.stringify(D[k])),retired=k==='lib'?(batch?.retired||[...store.retiredPosters]):[];
   if(store.mode==='cloud')await store.col.doc(k).set(data);
   else if(store.mode==='desktop'){const r=batch?batch.result:await store.desktop.writeDoc(k,data);if(r&&r.conflict){conflicts.push(k);if(k==='lib')store.retiredPosters.clear();continue}else if(r&&r.error==='chave')continue;else if(!r||!r.ok)throw{code:(r&&r.error)||'gravar'}}
   else{localStorage.setItem('pv:'+k,JSON.stringify(data));localStorage.setItem('pv:keys',JSON.stringify(Object.keys(D)))}
   if(retired.length){
    // O pôster anterior só pode sair após a gravação da ficha que não o usa.
    const referenced=new Set([...assetRefs({lib:data}),...assetRefs(D)].map(ref=>ref.o[ref.k]));
    for(const id of retired){store.retiredPosters.delete(id);if(!referenced.has(id)&&store.assets)store.assets.delete(id).catch(()=>{})}
   }}
  catch(e){failed.push(k);store.dirty.add(k);err=err||e}}
 if(conflicts.length){store.busy=false;await reloadDocs(conflicts,true)}
 if(!err&&store.remotePending.size){err={code:'conflito'};failed.push(...store.remotePending)}
 if(!err){store.retry=0;store.lastErr=null;store.errPart='';setSave(store.dirty.size?'saving':'saved')}
 else{store.lastErr=err;store.errPart=failed.map(DOC_NAME).join(', ');setSave('error',err);
  store.retry=Math.min(60000,(store.retry||2500)*2);clearTimeout(store.timer);store.timer=setTimeout(flush,store.retry)}
 store.busy=false;
 if(store.dirty.size&&store.state!=='error'){clearTimeout(store.timer);store.timer=setTimeout(flush,400)}return{ok:!err&&!conflicts.length&&store.dirty.size===0,failed,conflicts}}
const flushNow=()=>{if(store.dirty.size&&!store.busy){clearTimeout(store.timer);flush()}};
// Ao fechar o app: grava até não sobrar nada (ou perto de 14 s, antes do limite de 15 s do processo principal).
window.__pvFlush=()=>ui.busy==='restore'?Promise.resolve({ok:false}):flushPending();
async function flushPending(){const end=Date.now()+14000,wait=ms=>new Promise(r=>setTimeout(r,ms));let conflict=false;
 while((store.busy||store.dirty.size)&&Date.now()<end){clearTimeout(store.timer);if(store.busy){await wait(50);continue}
  const outcome=await flush();conflict=conflict||!!outcome?.conflicts.length;clearTimeout(store.timer);if(store.state==='error'&&store.dirty.size)await wait(500)}
 if(store.dirty.size&&!store.busy){clearTimeout(store.timer);store.timer=setTimeout(flush,store.retry||400)}
 return{ok:!conflict&&!store.busy&&store.dirty.size===0&&store.state!=='error'}}
const DOC_NAME=k=>k==='core'?'metas, hábitos, passos e ajustes':k==='lib'?'livros, filmes e séries':k==='edu'?'estudos (cursos, matérias e registros)':k==='work'?'horas e semanas do trabalho':k==='fin'?'finanças':/^log-/.test(k)?'check-ins de '+k.slice(4):/^tx-/.test(k)?'extratos de '+k.slice(3):k;
// Partes que mudaram fora daqui. conflict: a gravação desta janela foi recusada porque o arquivo mudou antes.
async function reloadDocs(keys,conflict){
 if(store.busy){setTimeout(()=>reloadDocs(keys,conflict),500);return}
 store.busy=true;const docs={},clash=new Set();
 try{for(const k of keys){if(!conflict&&store.dirty.has(k))continue;
   try{const before=JSON.stringify(D[k]);let doc=null;
    if(store.mode==='desktop'){const r=await store.desktop.readDoc(k);if(r&&r.bad){store.bad.add(k);continue}if(r?.missing)doc=null;else if(r?.doc)doc=r.doc;else continue}
    else if(store.mode==='cloud'){const sn=await store.col.doc(k).get();if(!sn.exists)continue;doc=JSON.parse(JSON.stringify(sn.data()))}
    else continue;
    // Igual ao que esta janela tinha antes da leitura: nada novo veio de fora (só a data do arquivo mudou); uma edição feita agora segue para a gravação.
    if(!conflict&&JSON.stringify(doc)===before)continue;
    // Alterada aqui durante a leitura: o processo principal já conhece o arquivo novo e a próxima gravação o apagaria. Vira conflito.
    const c=conflict||store.dirty.has(k);
    docs[k]=doc;if(c)clash.add(k)}catch(e){}}
  if(conflict){
   const missing=new Set(keys.filter(k=>!Object.hasOwn(docs,k)));
   for(const group of relatedGroups(keys))if(group.some(k=>missing.has(k)))for(const k of group)missing.add(k);
   for(const k of missing){delete docs[k];clash.delete(k);deferConflict(k)}
  }
  if(Object.keys(docs).length)await adoptRemote(docs,clash)}
 finally{store.busy=false}}
// Depois de readDoc, o processo principal já conhece a versão externa.
// Se a reconciliação falhar, a próxima tentativa deve reler, nunca sobrescrever.
function deferConflict(key){
 store.remotePending.add(key);
 store.dirty.add(key);
}
async function adoptRemote(docs,clash){
 const P=store.desktop,can=store.mode==='desktop'&&P?.saveConflictCopy;
 const saved=new Map(),failed=new Set();
 // A segunda passagem inclui edições feitas enquanto uma cópia estava em curso.
 if(can)for(let pass=0;pass<2;pass++){
  for(const k of Object.keys(docs)){
   if(store.dirty.has(k))clash.add(k);
   if(!clash.has(k)||failed.has(k))continue;
   const data=JSON.stringify(D[k]);
   if(saved.get(k)===data)continue;
   try{
    const r=await P.saveConflictCopy(k,JSON.parse(data));
    if(r?.ok)saved.set(k,data);else failed.add(k);
   }catch{failed.add(k)}
  }
 }
 // Se uma das cópias falhar, mantenha todo o grupo local para a próxima tentativa.
 for(const group of relatedGroups([...clash])){
  if(can&&group.some(k=>failed.has(k)||saved.get(k)!==JSON.stringify(D[k])))for(const k of group)failed.add(k)
 }
 const raw={...D};let applied=0;
 for(const k in docs){
  if(store.dirty.has(k))clash.add(k);
  if(can&&clash.has(k)&&(failed.has(k)||saved.get(k)!==JSON.stringify(D[k]))){
   deferConflict(k);failed.add(k);continue;
  }
  if(docs[k]===null)delete raw[k];else raw[k]=docs[k];
  store.bad.delete(k);store.dirty.delete(k);store.remotePending.delete(k);applied++;
 }
 if(applied){hydrate(raw);applyTheme();if(modalFn)drawModal();render()}
 if(failed.size){
  toast('Não foi possível guardar a cópia mais recente. Suas alterações continuam aqui.',null,'warn');
  return;
 }
 toast(!clash.size?'Atualizei com as mudanças feitas em outro computador.':can?'Isto foi alterado em outro computador ao mesmo tempo. Abri a versão mais nova e guardei a sua como cópia na pasta “copias”.':'Isto foi alterado em outro computador ao mesmo tempo. Abri a versão mais nova; confira e refaça a última alteração.',null,clash.size?'warn':'info')}
let cloudAt=0;
async function cloudRefresh(){if(store.mode!=='cloud'||Date.now()-cloudAt<20000)return;cloudAt=Date.now();
 try{const snap=await store.col.get();const raw={...D};let n=0;
  snap.docs.forEach(x=>{if(store.dirty.has(x.id))return;const v=JSON.parse(JSON.stringify(x.data()));if(JSON.stringify(v)!==JSON.stringify(D[x.id])){raw[x.id]=v;n++}});
  if(n){hydrate(raw);if(modalFn)drawModal();render();toast('Atualizei com as mudanças feitas em outro aparelho.')}}catch(e){}}
function setSave(st,e){
 store.state=st;
 const pending=Array.from(ui.sleepDrafts).filter(([dt,d])=>sameSleep(d.base,sleepTimes(dt))).length;
 const night=$('#night-state');
 if(night){
  const state=nightSaveState(night.closest('form').dataset.date,st);
  night.dataset.state=state.kind;
  if(night.textContent!==state.text)night.textContent=state.text
 }
 const el=$('#save-state');if(!el)return;
 el.classList.toggle('saved',st==='saved'&&!store.bad.size&&!pending);
 el.classList.toggle('pending',!!pending&&st==='saved'&&!store.bad.size);
 el.classList.toggle('err',st==='error');el.classList.toggle('saving',st==='saving');
 if(st==='error'){const c=e&&(e.code||e.name),msg=c==='pasta-ausente'?'A pasta de dados não está disponível.':(c==='quota_exceeded'||c==='QuotaExceededError'||c===22)?'O espaço de dados está cheio.':'Não foi possível salvar'+(store.errPart?': '+store.errPart:'')+'.';
  el.innerHTML=`${msg} Suas alterações continuam aqui e serão salvas sozinhas. <button class="btn sm" data-act="retry-save" type="button">Tentar agora</button>`;return}
 if(store.bad.size&&st!=='saving'){el.textContent='Algumas partes não estão sendo salvas';el.classList.add('err');el.title=el.textContent;return}
 el.textContent=st==='saving'?'Salvando…':pending?(pending===1?'Sono · 1 noite não salva':`Sono · ${pending} noites não salvas`):store.mode==='desktop'?'Tudo salvo na sua pasta':store.mode==='cloud'?'Tudo salvo na sua conta':store.mode==='local'?'Salvo só neste navegador':'Carregando…';el.title=el.textContent}

async function boot(){
 applyTheme();drawNav();
 if(window.painel){const P=store.desktop=window.painel;
  store.assets={upload:async(blob,o)=>P.saveAsset(await blob.arrayBuffer(),(o&&o.type)||blob.type),delete:id=>P.deleteAsset(id)};
  store.downloads={save:async({filename,data})=>{const buf=data instanceof Blob?await data.arrayBuffer():typeof data==='string'?new TextEncoder().encode(data).buffer:data;const ok=await P.saveFile(filename,buf);if(!ok)throw{code:'declined'};return{status:'saved'}}};
  if(P.onChanged)P.onChanged(keys=>{if(store.mode==='desktop')reloadDocs(keys,false)});
  try{store.cfg=await P.getConfig()}catch(e){store.mode='error';render();return}
  if(!store.cfg.folder){store.mode='setup';render();return}
  await loadDesktop();applyTheme();render();if(READY())setSave('saved');return}
 if(window.claude&&typeof window.claude.use==='function'){await bootCloud();return}
 store.mode='local';loadLocal();applyTheme();render();setSave('saved')}
async function bootCloud(){store.mode='loading';render();
 let db=null,user=null,assets=null,dl=null,id=null;
 try{[db,user,assets,dl]=await Promise.all(['db','user','assets','downloads'].map(n=>Promise.resolve(window.claude.use(n))));id=user?await user.id():null}
 catch(e){store.mode='error';render();return}
 store.assets=assets||null;store.downloads=dl||null;
 if(db&&id){store.col=db.collection('data/users/'+id);await loadCloud()}
 else{store.mode='local';loadLocal()}
 applyTheme();render();if(READY())setSave('saved')}
async function loadDesktop(){store.mode='loading';store.retiredPosters.clear();render();clearTimeout(store.missTimer);
 try{const r=await store.desktop.readAll();
  if(r&&r.error==='pasta-ausente'){store.mode='missing';store.missingFolder=r.folder||'';
   store.missTimer=setTimeout(async()=>{if(store.mode!=='missing')return;await loadDesktop();applyTheme();render();if(READY())setSave('saved')},15000);return}
  store.bad=new Set((r&&r.bad)||[]);hydrate((r&&r.docs)||{});store.mode='desktop'}catch(e){store.mode='error'}}
async function loadCloud(){store.mode='loading';render();
 try{const snap=await Promise.race([store.col.get(),new Promise((_,r)=>setTimeout(()=>r({code:'timeout'}),10000))]);
  const raw={};snap.docs.forEach(d=>{raw[d.id]=JSON.parse(JSON.stringify(d.data()))});hydrate(raw);store.mode='cloud';cloudAt=Date.now()}
 catch(e){store.mode='error'}}
function loadLocal(){const raw={};store.bad=new Set();let keys=[];
 try{keys=JSON.parse(localStorage.getItem('pv:keys')||'[]')}catch(e){keys=[]}
 for(const k of Array.isArray(keys)?keys:[]){try{const v=localStorage.getItem('pv:'+k);if(v)raw[k]=JSON.parse(v)}catch(e){store.bad.add(k)}}
 hydrate(raw)}
function applyTheme(){const t=(D.core&&D.core.settings.theme)||(()=>{try{return localStorage.getItem('pv:theme')}catch(e){return null}})()||'auto';
 const r=document.documentElement;
 r.setAttribute('data-palette','menta');
 if(t==='auto'){if(hostTheme)r.setAttribute('data-theme',hostTheme);else r.removeAttribute('data-theme')}else r.setAttribute('data-theme',t);
 const b=$('#theme-btn');if(b){b.innerHTML=THEME_ICON[t]||THEME_ICON.auto;b.title='Tema '+(THEME_NAME[t]||THEME_NAME.auto)+'. Clique para trocar.'}}

/* ---------- dados do dia e hábitos ---------- */
const dayGet=date=>{const y=D['log-'+date.slice(0,4)];return y&&y.days?y.days[date]:undefined};
function dayMut(date){const k='log-'+date.slice(0,4);if(!D[k])D[k]={days:{}};const ds=D[k].days;if(!ds[date])ds[date]={h:{}};if(!ds[date].h)ds[date].h={};touch(k);return ds[date]}
const habit=id=>byId(D.core.habits,id);
// Registros detalhados são o piso do total. O excedente é tempo avulso do check-in.
function detailedTime(id,date){
 if(id==='estudo')return sum(D.edu.sessions.filter(x=>x.date===date).map(x=>+x.min||0));
 if(id==='trabalho-h')return sum(D.work.entries.filter(x=>x.date===date).map(x=>+x.min||0))/60;
 return 0
}
function manualTime(id,date){
 const total=+dayGet(date)?.h?.[id]||0;
 return Math.max(0,total-detailedTime(id,date))
}
function syncTime(h,date,extra){
 const v=detailedTime(h.id,date)+extra;
 setHabitVal(date,h.id,v<1e-8?0:v)
}
function hval(h,date){const d=dayGet(date);const v=d&&d.h?d.h[h.id]:0;return h.type==='check'?(v?1:0):Math.max(+v||0,detailedTime(h.id,date))}
const validSleepTime = value => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
function sleepH(d){if(!d||!d.sleepStart||!d.sleepEnd)return null;const[a,b]=d.sleepStart.split(':').map(Number),[c,e]=d.sleepEnd.split(':').map(Number);if([a,b,c,e].some(x=>!isFinite(x)))return null;let m=(c*60+e)-(a*60+b);if(m<0)m+=1440;if(m===0||m>16*60)return null;return m/60}
// Check-in feito: humor, sono, nota ou algum hábito registrado. É o mesmo critério do lembrete do Windows (main.js).
const checkinDone=d=>!!(d&&(d.mood||d.sleepEnd||(d.note&&String(d.note).trim())||(d.h&&Object.keys(d.h).length)));
const sleepOdd=d=>!!(d&&d.sleepStart&&d.sleepEnd&&sleepH(d)==null);
function streak(h,end){const t=end||today(),B=+h.base?(h.baseThrough||''):'';let d=scheduled(h,t)&&hval(h,t)?t:addDays(t,-1),n=0;
 for(let scanned=0;n<5000&&scanned<35000;scanned++){if(B&&d<=B){n+=+h.base;break}if(!scheduled(h,d)){d=addDays(d,-1);continue}if(!hval(h,d))break;n++;d=addDays(d,-1)}
 return n}
function periodRange(per,ref=today()){const d=parseISO(ref),y=d.getFullYear(),m=d.getMonth();
 if(per==='dia')return[ref,ref];
 if(per==='semana'){const s=weekStart(ref);return[s,addDays(s,6)]}
 // quinzenas fixas, contadas a partir de uma segunda-feira de referência
 if(per==='quinzena'){const s=weekStart(ref),k=Math.floor(daysBetween('2024-01-01',s)/7),a=k%2?addDays(s,-7):s;return[a,addDays(a,13)]}
 const span={mes:1,bimestre:2,trimestre:3,semestre:6,ano:12}[per]||1,sm=Math.floor(m/span)*span;
 return[iso(new Date(y,sm,1)),iso(new Date(y,sm+span,0))]}
function metricValue(metric,a,b){const inR=x=>x&&x>=a&&x<=b&&x<=today();
 if(metric==='mood:days'||metric==='note:days'||metric==='mood:good'){let s=0;const end=b<today()?b:today();for(let d=a;d<=end;d=addDays(d,1)){const y=dayGet(d);if(!y)continue;if(metric==='note:days'?hasWriting(y):metric==='mood:good'?+y.mood>=4:+y.mood>0)s++}return s}
 if(metric==='books')return uniqueReadings(D.lib.books,inR).length;
 if(metric==='courses')return D.edu.courses.filter(x=>x.status==='concluido'&&inR(x.doneDate)).length;
 if(metric==='media')return D.lib.media.filter(x=>x.status==='visto'&&inR(x.date)).length;
 if(metric==='sleep'){let s=0;const g=+D.core.settings.sleepGoal||7,end=b<today()?b:today();for(let d=a;d<=end;d=addDays(d,1)){const h=sleepH(dayGet(d));if(h!=null&&h>=g)s++}return s}
 // Dinheiro: quanto foi guardado (aportes e aplicações), gasto no total ou numa categoria, no período.
 if(metric.startsWith('fin:')){if(b>today())b=today();if(a>b)return 0;const ms=[],spend=x=>spendOf(x,'pf',a,b);for(let x=a.slice(0,7);x<=b.slice(0,7);x=addMonths(x,1))ms.push(x);
  if(metric==='fin:saved')return f2(sum(ms.map(x=>spend(x).saved+sum(D.fin.invest.map(i=>{if(!inFinancialRange(x,i.doneDates?.[x],a,b))return 0;const v=(i.done||{})[x];return typeof v==='number'?v:v?+i.monthly||0:0})))));
  if(metric==='fin:spent')return f2(sum(ms.map(x=>spend(x).spent)));
  if(metric.startsWith('fin:cat:')){const c=metric.slice(8);return f2(sum(ms.map(x=>spend(x).cats[c]||0)))}return 0}
 // Horas de trabalho e tempo de estudo também somam o que foi lançado nas próprias abas.
 if(metric.startsWith('habit:')){const id=metric.slice(6),h=habit(id)||(['trabalho-h','estudo'].includes(id)?{id}:null);if(!h)return 0;const hv=h.id==='trabalho-h'?dayHours:h.id==='estudo'?dayMin:(d=>hval(h,d));let s=0;const end=b<today()?b:today();for(let d=a;d<=end;d=addDays(d,1))s+=hv(d);return f2(s)}
 return 0}
// Um só critério de ritmo para metas e hábitos: com alvo pequeno (até 3) só avisa no fim do período; nos outros, a partir da metade.
const paceRisk=(val,t,el)=>{if(!(t>0)||val>=t)return false;const p=clamp(val/t,0,1);return t<=3?(el>=.75&&p<el*.8):(el>=.5&&p<el*.6)};
function goalState(g){const t=+g.target||0;let val,a,b,elapsed;const goalMetric=(m,x,y)=>m==='tasks'?D.core.steps.filter(s=>s.pillar===g.pillar&&s.done&&s.doneAt&&s.doneAt>=x&&s.doneAt<=y).length:metricValue(m,x,y);
 if(g.per==='unica'){a=g.created||today();b=g.deadline||'';
  val=g.metric==='manual'?(+(g.vals||{}).u||0):goalMetric(g.metric,a,b||today());
  elapsed=b?clamp(daysBetween(a,today())/Math.max(1,daysBetween(a,b)),0,1):0}
 else{[a,b]=periodRange(g.per);val=g.metric==='manual'?(+(g.vals||{})[a]||0):goalMetric(g.metric,a,b);
  // Meta criada no meio do período: o ritmo conta a partir do dia em que ela foi criada.
  const a2=g.created&&g.created>a?g.created:a;elapsed=(daysBetween(a2,today())+1)/(daysBetween(a2,b)+1)}
 let prog=val;if(g.metric==='books'&&val<t){const cb=currentBook();if(cb&&+cb.pages)prog+=clamp((+cb.page||0)/+cb.pages,0,.99)}
 const pct=t?clamp(prog/t,0,1):0;let st='ok';
 if(g.dir==='max')st=val>t?'over':'ok';else if(t&&val>=t)st='done';else if(g.per==='unica'&&b&&b<today())st='late';else if(g.per!=='dia'&&paceRisk(prog,t,elapsed))st='risk';
 return{val,t,pct,st,a,b,left:b?daysBetween(today(),b):null}}
const goalKey=g=>g.per==='unica'?'u':periodRange(g.per)[0];
const goalDesc=g=>g.per==='unica'?`${num(g.target)} ${g.deadline?'até '+fmtDate(g.deadline):'sem prazo'}`:`${num(g.target)} ${PER[g.per].l}`;
function isReduction(o,n){
 const rate=g=>{if(g.per!=='unica')return(+g.target||0)/PER[g.per].d;if(!g.deadline)return 0;return(+g.target||0)/Math.max(1,daysBetween(g.created||today(),g.deadline))};
 if(o.per==='unica'&&n.per==='unica')return(+n.target<+o.target)||(!!o.deadline&&!n.deadline)||(!!o.deadline&&!!n.deadline&&n.deadline>o.deadline);
 return rate(n)<rate(o)-1e-9}

/* ---------- leituras ---------- */
const {atLastPage,finishReading,readingCredits,addReadingCredit,saveReadingCredits,removeReadingCredits,uniqueReadings,readingYear:calculateReadingYear}=window.createReadingRules({today,normTxt:value=>normTxt(value),f2:value=>f2(value)});
function currentBook(){const bs=D.lib.books.filter(b=>b.status==='lendo');return byId(bs,D.lib.current)||bs[0]||null}
// A conclusão automática não lança páginas. Só o registro de leitura altera o total diário.
function readingYear(books,y,t=today()){
 return calculateReadingYear(books,y,t,D,currentBook())
}
function finishToday(b){finishReading(b,today(),D.lib)}
function reopenReading(b){
 if(b.status!=='lido'||!b.autoEnd||b.autoEnd!==b.end||atLastPage(b))return;
 b.status='lendo';b.end='';delete b.autoEnd;
 if(!D.lib.current)D.lib.current=b.id
}
// Em versões anteriores o último crédito podia deixar o livro em "Lendo".
// Só recupere a data quando o registro identifica o livro, sem atribuir a data de abertura.
function recoverFinishedBooks(d,isDate){
 const pending=new Map(d.lib.books.filter(b=>b.status==='lendo'&&atLastPage(b)&&b.autoEnd!==false).map(b=>[b.id,b]));
 if(!pending.size)return;
 const last=new Map(),now=today();
 for(const key of Object.keys(d)){
  if(!/^log-\d{4}$/.test(key))continue;
  for(const [date,day] of Object.entries(d[key].days)){
   if(!day?.pa||!isDate(date)||date>now)continue;
   for(const entry of readingCredits(day,+day.h?.paginas||0)){
    const book=pending.get(entry.book);
    if(book&&date>=(book.start||'')&&date>(last.get(book.id)||''))last.set(book.id,date)
   }
  }
 }
 for(const [id,date] of last)finishReading(pending.get(id),date,d.lib)
}
// As versões anteriores guardavam um único crédito de leitura em pa.
function readingPlan(b){if(!b||!+b.pages)return null;const left=Math.max(0,(+b.pages||0)-(+b.page||0));
 const date=today(),hp=habit('paginas'),tp=sum(readingCredits(dayGet(date),hp?hval(hp,date):0,currentBook()).filter(x=>x.book===b.id).map(x=>x.n)),left0=Math.min(+b.pages,left+tp);
 const days=b.deadline?daysBetween(today(),b.deadline)+1:null;
 return{left,days,perDay:days&&days>0?Math.ceil(left0/days):null,today:tp,pct:clamp((+b.page||0)/+b.pages,0,1)}}
function recentPace(){const h=habit('paginas');if(!h)return 0;return sum(lastDays(7).map(d=>hval(h,d)))/7}
const coverSrc=x=>x.asset?aurl(x.asset):(x.img||'');
function titleMonogram(t){const ws=String(t||'').trim().split(/\s+/).filter(w=>/[\p{L}\p{N}]/u.test(w));if(!ws.length)return'LV';if(ws.length===1)return ws[0].slice(0,2).toUpperCase();return (ws[0][0]+ws[1][0]).toUpperCase()}
function coverHTML(x,opts={}){const src=coverSrc(x),med=!!x.kind,title=String(x.title||'Sem título').trim();
 if(med){const kl={filme:'Filme',serie:'Série',anime:'Anime'}[x.kind]||'Título';
  return `<span aria-hidden="true" class="cover poster${!src?' nocov':''}">${src?`<img src="${esc(src)}" alt="" loading="lazy">`:`<span class="poster-ph"><span class="poster-ph-top"><span>${kl}</span></span><span class="poster-ph-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M10 9.5l5 2.5-5 2.5z"/></svg></span></span>`}</span>`}
 const bg=COVERS[hue(title)%COVERS.length];
 if(src)return `<span aria-hidden="true" class="cover"><img src="${esc(src)}" alt="" loading="lazy"></span>`;
 if(opts.compact)return `<span aria-hidden="true" class="cover" style="background:${bg}"><span class="cover-mono" data-monogram="${esc(titleMonogram(title))}"></span></span>`;
 return `<span aria-hidden="true" class="cover" style="background:${bg}"><span class="cover-ph"><span>${esc(title)}</span></span></span>`}
// As capas sem imagem usam títulos brancos, inclusive no tema escuro.
const COVERS=['var(--hoje-start)','var(--hoje-mid)','var(--hoje-end)','var(--cover-pine)','var(--cover-gray)'];
const stars=v=>{const n=clamp(Math.round(+v)||0,0,5);return `<span class="stars" aria-label="${n} de 5 estrelas">${'★'.repeat(n)}<span class="off">${'★'.repeat(5-n)}</span></span>`};

/* ---------- finanças ---------- */
const allTx=()=>Object.keys(D).filter(k=>k.startsWith('tx-')).flatMap(k=>D[k].items||[]);
const dimOf=m=>new Date(+m.slice(0,4),+m.slice(5,7),0).getDate();
/* ---------- Vida financeira: modelo e cálculos ---------- */
// Rendas fixas, contas (mensais ou anuais), faturas de cartão e parcelas de dívidas entram no mesmo mês.
// O saldo em conta acompanha o que você marca: receber soma, pagar e guardar tiram. Assim o "Livre" não muda só por marcar.
const NOSPEND=new Set(['Investimentos','Renda','Transferências','Pagamento de fatura']);
const GRP={nec:['Moradia','Mercado','Transporte','Saúde','Educação','Impostos','Família'],des:['Alimentação','Lazer','Assinaturas','Compras','Outros'],obj:['Investimentos','Dívidas e juros']};
const grpOf=c=>GRP.nec.includes(c)?'nec':GRP.obj.includes(c)?'obj':'des';
const GRP_L={nec:'Necessidades',des:'Estilo de vida',obj:'Objetivos e dívidas'},GRP_T={nec:.5,des:.3,obj:.2};
const INC_K=[['salario','Salário'],['beneficio','Aposentadoria ou benefício'],['prolabore','Pró-labore'],['aluguel','Aluguel recebido'],['pensao','Pensão'],['decimo','13º salário'],['outra','Outra renda']];
const BILL_CATS=CATS.filter(c=>!NOSPEND.has(c));
const curM=()=>today().slice(0,7);
const monthsBetween=(a,b)=>(+b.slice(0,4)-+a.slice(0,4))*12+(+b.slice(5,7)-+a.slice(5,7));
// Conta ou renda vale no mês? Anual vale no mês escolhido (e nos seguintes, se for parcelada).
function activeIn(x,m){if(x.since&&x.since.slice(0,7)>m)return false;if(x.until&&x.until.slice(0,7)<m)return false;
 if(x.freq==='anual'){const mm=+m.slice(5,7),st=+x.month||1,n=clamp(Math.round(+x.parts||1),1,12);return((mm-st+12)%12)<n}return true}
const amtIn=(x,m)=>{const o=x.amt&&x.amt[m];if(o!=null&&o!==''&&isFinite(+o))return +o;return x.freq==='anual'?f2((+x.amount||0)/clamp(Math.round(+x.parts||1),1,12)):+x.amount||0};
const dueN=(day,m)=>+day?Math.min(+day,dimOf(m)):0;
// "Parcela 3/10", "PARC 03/10" e, em faturas, "03/10" no fim da descrição.
function parseInst(desc,card){const s=String(desc||'');let m=s.match(/parc(?:ela)?\.?\s*(\d{1,2})\s*(?:\/|de)\s*(\d{1,2})(?!\d)/i);if(!m&&card&&!/(?:compra|em|dia|data|de)\s+\d{1,2}\/\d{1,2}\s*$/i.test(s))m=s.match(/(?:^|\s)(\d{1,2})\/(\d{1,2})\s*$/);
 if(!m)return null;const n=+m[1],of=+m[2];return n>=1&&of>=2&&of<=72&&n<=of?{n,of}:null}
const txMonth=x=>x.inv||x.date.slice(0,7);
const isPJ=x=>x.acc==='pj';
// Mês da fatura de uma compra no cartão, pelo dia de fechamento e de vencimento.
function invMonthOf(c,date){const d=+date.slice(8),cl=+c.closeDay||Math.max(1,(+c.dueDay||10)-7),due=+c.dueDay||10,m0=date.slice(0,7),closeM=d<=cl?m0:addMonths(m0,1);return due>cl?closeM:addMonths(closeM,1)}
let _txc=null,_txv=0;const txCache=()=>{if(_txc&&_txc.v===_txv)return _txc;const all=allTx(),by={};for(const x of all){const k=txMonth(x);(by[k]=by[k]||[]).push(x)}return _txc={v:_txv,all,by}};
const txOfMonth=m=>txCache().by[m]||[];
// Parcelas já assumidas que caem em meses futuros (a partir das compras parceladas da fatura mais recente).
const _cp={v:-1,m:new Map()};
function cardProjection(c){if(_cp.v!==_txv){_cp.v=_txv;_cp.m.clear()}const hit=_cp.m.get(c.id);if(hit)return hit;
 const rows=allTx().filter(x=>x.card===c.id),groups=new Map(),missing={};
 for(const x of rows){const n=+(x.inst&&x.inst.n),of=+(x.inst&&x.inst.of),month=txMonth(x);if(!Number.isInteger(n)||!Number.isInteger(of)||n<1||of<n||of>999||!(+x.amount<0)||!/^\d{4}-\d{2}$/.test(month))continue;
  const merchant=normTxt(x.desc).replace(/parc(?:ela)?\.?\s*\d{1,3}\s*(?:\/|de)\s*\d{1,3}/g,'').replace(/(?:^|\s)\d{1,3}\/\d{1,3}\s*$/,'').replace(/[^a-z0-9]+/g,' ').trim();
  // Parcelas da mesma compra podem diferir em centavos (33,33 / 33,33 / 33,34): o grupo não usa o valor exato.
  const first=addMonths(month,1-n),v=f2(-x.amount);let g=null;
  for(const y of groups.get(merchant+'|'+of+'|'+first)||[])if(Math.abs(y.value-v)<=Math.max(0.05,y.value*0.01)){g=y;break}
  if(!g){g={first,of,value:v,counts:{}};const k=merchant+'|'+of+'|'+first;groups.set(k,(groups.get(k)||[]).concat(g))}
  g.counts[month]=(g.counts[month]||0)+1;
 }
 for(const L of groups.values())for(const g of L){const copies=Math.max(...Object.values(g.counts)),firstKnown=Object.keys(g.counts).sort()[0];for(let i=0;i<g.of;i++){const month=addMonths(g.first,i);if(month<firstKnown)continue;const count=Math.max(0,copies-(g.counts[month]||0));if(count)missing[month]=f2((missing[month]||0)+count*g.value)}}
 const out={rows,missing};_cp.m.set(c.id,out);return out;
}
function cardFuture(c,after=today().slice(0,7)){const p=cardProjection(c),out={};for(const x of p.rows){const month=txMonth(x);if(month>after)out[month]=f2((out[month]||0)-x.amount)}for(const [m,v] of Object.entries(p.missing))if(m>after)out[m]=f2((out[m]||0)+v);return out}
function invoiceTotal(c,m){const p=cardProjection(c),known=-sum(p.rows.filter(x=>txMonth(x)===m).map(x=>x.amount)),extra=p.missing[m]||0;return{v:f2(known+extra),est:extra>0||!p.rows.some(x=>txMonth(x)===m)}}
function monthBills(m){const F=D.fin,out=[];
 for(const b of F.bills)if(activeIn(b,m))out.push({id:b.id,src:'bill',o:b,name:b.name||'Conta sem nome',amount:amtIn(b,m),day:+b.day||0,cat:b.cat||'Moradia',paid:!!(b.paid||{})[m],annual:b.freq==='anual'});
 for(const c of F.cards){if(!+c.dueDay)continue;const iv=invoiceTotal(c,m);if(!iv.v&&!(c.paid||{})[m])continue;out.push({id:c.id,src:'card',o:c,name:'Fatura do '+(c.name||'cartão'),amount:iv.v,day:+c.dueDay,cat:'Pagamento de fatura',paid:!!(c.paid||{})[m],est:iv.est})}
 for(const d of F.debts){if(d.status==='quitada'&&!(d.paid||{})[m])continue;if(!+d.payment||!+d.dueDay)continue;if(d.since&&d.since.slice(0,7)>m)continue;
  const ahead=monthsBetween(curM(),m);if(ahead>0&&(+d.left||0)-ahead<=0)continue;if(ahead<=0&&(+d.left||0)<=0&&!(d.paid||{})[m])continue;
  out.push({id:d.id,src:'debt',o:d,name:'Parcela: '+(d.name||'dívida'),amount:+d.payment,day:+d.dueDay,cat:'Dívidas e juros',paid:!!(d.paid||{})[m]})}
 return out.sort((a,b)=>(dueN(a.day,m)||99)-(dueN(b.day,m)||99))}
function monthIncomes(m){return D.fin.incomes.filter(i=>activeIn(i,m)).map(i=>({o:i,amount:amtIn(i,m),day:+i.day||0,got:!!(i.got||{})[m]})).sort((a,b)=>(dueN(a.day,m)||99)-(dueN(b.day,m)||99))}
const recvOf=m=>D.fin.recv.filter(r=>r.date?r.date.slice(0,7)===m||(m===curM()&&!r.got&&r.date.slice(0,7)<m):m===curM()&&!r.got);
// Gastos do mês por categoria. Compras no cartão contam no mês da fatura. O pagamento da fatura no extrato do banco
// reduz o saldo, mas não é gasto de novo: vinculado a um cartão e fatura com compras lançadas, fica de fora; vinculado a uma
// fatura sem compras lançadas, conta como "Fatura do cartão (sem detalhes)"; sem vínculo, só conta se nenhum cartão tem compras no mês.
const cardHasDetail=(card,inv)=>(txOfMonth(inv)||[]).some(t=>t.card===card);
const linkedPay=x=>!x.card&&x.payCard&&/^\d{4}-\d{2}$/.test(x.payInv||'')&&byId(D.fin.cards,x.payCard)?x:null;
// Lançamentos sem dia conhecido só participam de intervalos que cobrem o mês inteiro.
function inFinancialRange(m,date,start,end){
 if(!start)return true;
 if(date&&date.slice(0,7)===m)return date>=start&&date<=end;
 return start<=m+'-01'&&end>=m+'-'+dimOf(m)
}
function spendOf(m,acc='pf',start,end){const L=txOfMonth(m).filter(x=>(acc==='pj'?isPJ(x):!isPJ(x))&&inFinancialRange(m,x.inv?x.inv+'-'+String(dueN(byId(D.fin.cards,x.card)?.dueDay,m)||+x.date.slice(8)).padStart(2,'0'):x.date,start,end)),cardsWithTx=new Set(L.filter(x=>x.card).map(x=>x.card)),cats={};let inc=0,saved=0,fat=0;
 for(const x of L){if(x.amount>0){if(x.card&&x.cat!=='Pagamento de fatura'&&x.cat!=='Transferências'){cats[x.cat]=(cats[x.cat]||0)-x.amount;continue}if(x.cat!=='Pagamento de fatura'&&x.cat!=='Transferências'&&!x.card)inc+=x.amount;continue}
  const v=-x.amount;if(x.cat==='Investimentos'){saved+=v;continue}if(x.cat==='Transferências'||x.cat==='Renda')continue;
  if(x.cat==='Pagamento de fatura'){const lk=linkedPay(x);if(lk?cardHasDetail(lk.payCard,lk.payInv):cardsWithTx.size)continue;fat+=v;cats['Fatura do cartão (sem detalhes)']=(cats['Fatura do cartão (sem detalhes)']||0)+v;continue}
  cats[x.cat]=(cats[x.cat]||0)+v}
 // Contas marcadas como pagas à mão também são gasto, a não ser que o mesmo valor já esteja no extrato.
 if(acc==='pf')for(const b of monthBills(m)){if(!inFinancialRange(m,b.o.paidDates?.[m]||(b.day?m+'-'+String(dueN(b.day,m)).padStart(2,'0'):null),start,end))continue;if(!b.paid||(b.o.paid||{})[m]!==true||!b.amount)continue;
  if(b.src==='card'){if(cardsWithTx.has(b.id)||fat>0||allTx().some(x=>{const lk=linkedPay(x);return lk&&lk.payCard===b.id&&lk.payInv===m}))continue;cats['Fatura do cartão (sem detalhes)']=(cats['Fatura do cartão (sem detalhes)']||0)+b.amount;continue}
  if(L.some(x=>x.amount<0&&x.cat===b.cat&&Math.abs(-x.amount-b.amount)<=Math.max(1,b.amount*.01)))continue;cats[b.cat]=(cats[b.cat]||0)+b.amount}
 for(const c in cats){cats[c]=f2(cats[c]);if(cats[c]<=0)delete cats[c]}
 const spent=sum(Object.values(cats));return{cats,spent:f2(spent),inc:f2(inc),saved:f2(saved),n:L.length}}
// Custo de vida: média dos gastos dos 3 últimos meses fechados; sem extrato, a soma das contas fixas.
function lifeCost(){const F=D.fin;if(+F.costOverride>0)return{v:+F.costOverride,src:'manual'};const cm=curM(),ms=[1,2,3].map(k=>addMonths(cm,-k)).filter(m=>spendOf(m).n);
 if(ms.length){return{v:f2(avg(ms.map(m=>Math.max(spendOf(m).spent,sum(monthBills(m).filter(b=>b.src!=='card').map(b=>b.amount)))))),src:'extrato',ms}}
 return{v:f2(sum(monthBills(cm).filter(b=>!b.annual&&b.src!=='card').map(b=>b.amount))),src:'contas'}}
// Entradas de cada mês (extrato ou rendas marcadas), para quem tem renda variável.
function incomeHistory(n=6){const cm=curM(),out=[];for(let k=1;k<=n;k++){const m=addMonths(cm,-k),s=spendOf(m),marked=sum(monthIncomes(m).filter(i=>i.got).map(i=>i.amount))+sum(D.fin.recv.filter(r=>r.got&&(r.date||'').slice(0,7)===m).map(r=>+r.amount||0));const v=Math.max(s.inc,marked);if(v>0)out.push({m,v:f2(v)})}return out}
const annualBills=()=>D.fin.bills.filter(b=>b.freq==='anual');
const provisionMonthly=()=>f2(sum(annualBills().map(b=>+b.amount||0))/12);
function finCalc(m){const F=D.fin,t=today(),cm=t.slice(0,7),cur=m===cm,past=m<cm,dd=+t.slice(8);
 const inc=monthIncomes(m),bills=monthBills(m),rv=recvOf(m);
 const salaryPend=sum(inc.filter(i=>!i.got).map(i=>i.amount)),incTotal=sum(inc.map(i=>i.amount)),incGot=sum(inc.filter(i=>i.got).map(i=>i.amount));
 const recvPend=sum(rv.filter(r=>!r.got&&!r.maybe).map(r=>+r.amount||0)),recvMaybe=sum(rv.filter(r=>!r.got&&r.maybe).map(r=>+r.amount||0)),recvGot=sum(rv.filter(r=>r.got).map(r=>+r.amount||0));
 const billsOpen=sum(bills.filter(b=>!b.paid).map(b=>b.amount)),billsPaid=sum(bills.filter(b=>b.paid).map(b=>b.amount)),billsTotal=billsOpen+billsPaid;
 const reserve=sum(F.invest.filter(i=>!(i.done||{})[m]&&!(i.until&&i.until<m)).map(i=>+i.monthly||0)),prov=F.provision?provisionMonthly():0;
 const bal=cur?(+F.balance||0):0,falta=cur?Math.max(0,billsOpen-bal):0;
 const livre=cur?bal+salaryPend+recvPend-billsOpen-reserve-prov:incTotal+recvPend+recvGot-billsTotal-sum(F.invest.filter(i=>!(i.until&&i.until<m)).map(i=>+i.monthly||0))-prov;
 const dim=dimOf(m),left=cur?dim-dd+1:dim;
 return{cur,past,future:m>cm,salaryPend,recvPend,recvMaybe,recvGot,incTotal,incGot,billsOpen,billsPaid,billsTotal,reserve,prov,bal,falta,livre:f2(livre),left,perDay:livre>0?livre/left:0,aReceber:salaryPend+recvPend,bills,inc,rv}}
// O saldo só muda quando o que você marca acontece agora (mês atual ou futuro). Marcar um mês passado é só registro.
function moveBalance(m,delta,what){if(m<curM()||!delta)return;D.fin.balance=f2((+D.fin.balance||0)+delta);touch('fin');toastOk(`${what} Saldo em conta: ${brl(D.fin.balance)}.`)}
const moneyVal=v=>{if(v===''||v==null)return'';if(typeof v==='number')return v;const n=parseNum(v);return isNaN(n)?NaN:n};
const moneyTxt=v=>v===''||v==null||!isFinite(+v)?'':(+v).toLocaleString('pt-BR',{minimumFractionDigits:(+v)%1?2:0,maximumFractionDigits:2});
const dmoney=(k,ph)=>`<input id="d-${k}" class="in" type="text" inputmode="decimal" autocomplete="off" value="${esc(typeof ui.draft[k]==='number'?moneyTxt(ui.draft[k]):ui.draft[k]??'')}" placeholder="${esc(ph||'0,00')}" data-draft="${k}">`;
const guessCat=(desc,amount)=>{for(const[re,c]of CAT_RULES)if(re.test(desc))return c==='Renda'&&amount<0?'Transferências':c;return amount>0?'Renda':'Outros'};
function parseNum(s){s=String(s??'').replace(/[R$\s"\u00a0]|BRL/gi,'').replace(/\u2212/g,'-');if(!s)return NaN;let sign=1;
 if(/^\(.*\)$/.test(s)){sign=-1;s=s.slice(1,-1)}
 if(/[Dd]$/.test(s)){sign=-sign;s=s.slice(0,-1)}else if(/[Cc]$/.test(s))s=s.slice(0,-1);
 if(/-$/.test(s)){sign=-sign;s=s.slice(0,-1)}
 if(/^[+-]/.test(s)){if(s[0]==='-')sign=-sign;s=s.slice(1)}
 if(!/^\d[\d.,]*$/.test(s))return NaN;
 const c=s.lastIndexOf(','),d=s.lastIndexOf('.');
 if(c>-1&&d>-1)s=c>d?s.replace(/\./g,'').replace(',','.'):s.replace(/,/g,'');
 else if(c>-1)s=/^\d{1,3}(,\d{3})+$/.test(s)&&!/^0,/.test(s)?s.replace(/,/g,''):s.replace(',','.');
 else if(d>-1&&/^\d{1,3}(\.\d{3})+$/.test(s))s=s.replace(/\./g,'');
 const v=parseFloat(s);return isNaN(v)?NaN:sign*v}
function validYMD(y,m,d){y=+y;m=+m;d=+d;if(y<100)y+=2000;if(y<1990||y>2100||m<1||m>12||d<1||d>31)return'';const t=new Date(y,m-1,d);return t.getMonth()===m-1&&t.getDate()===d?y+'-'+pad(m)+'-'+pad(d):''}
function parseDate(s,mdy){s=String(s||'').trim().replace(/"/g,'');let m;
 if((m=s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?!\d)/)))return validYMD(m[1],m[2],m[3]);
 if((m=s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4}|\d{2})(?!\d)/)))return mdy?validYMD(m[3],m[1],m[2]):validYMD(m[3],m[2],m[1]);
 if((m=s.match(/^(\d{1,2})\/(\d{1,2})$/)))return mdy?validYMD(today().slice(0,4),m[1],m[2]):validYMD(today().slice(0,4),m[2],m[1]);
 if((m=s.match(/^(\d{4})(\d{2})(\d{2})$/)))return validYMD(m[1],m[2],m[3]);
 return''}
const DATE_LIKE=/^\s*"?\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}/;
const isBalanceRow=desc=>/^s\s*a\s*l\s*d\s*o\b/i.test(desc)||/saldo\s+(anterior|do\s+dia|final|dispon|atual|bloqueado|em\s+conta|inicial)/i.test(desc)||/^saldo$/i.test(desc.trim());
function splitCSV(line,dl){const out=[];let cur='',q=false;for(let i=0;i<line.length;i++){const ch=line[i];
  if(q){if(ch==='"'){if(line[i+1]==='"'){cur+='"';i++}else q=false}else cur+=ch}
  else if(ch==='"')q=true;else if(ch===dl){out.push(cur);cur=''}else cur+=ch}
 out.push(cur);return out.map(x=>x.trim())}
function parseStatement(text){
 if(/<STMTTRN>/i.test(text)){const tag=(b,t)=>{const m=b.match(new RegExp('<'+t+'>([^<\\r\\n]*)','i'));return m?m[1].trim():''};
  const rows=text.split(/<STMTTRN>/i).slice(1).map(b=>({date:parseDate(tag(b,'DTPOSTED').slice(0,8)),desc:tag(b,'MEMO')||tag(b,'NAME')||'Lançamento',amount:parseNum(tag(b,'TRNAMT')),fitid:tag(b,'FITID').slice(0,64)})).filter(r=>r.date&&!isNaN(r.amount)&&r.amount!==0);
  // Conta de origem (banco/agência/conta do OFX): o identificador da transação só é único dentro dela.
  const head=text.split(/<STMTTRN>/i)[0],bank=tag(head,'BANKID'),acct=tag(head,'ACCTID');
  rows.acct=acct?((bank?bank+'/':'')+acct).slice(0,64):'';rows.mdy=false;return rows}
 const lines=text.split(/\r?\n/).filter(l=>l.trim());if(!lines.length)return[];
 const sample=lines.slice(0,8).join('\n'),cnt=c=>(sample.split(c).length-1),dl=cnt(';')>=cnt(',')&&cnt(';')>0?';':cnt('\t')>cnt(',')?'\t':',';
 const rows=lines.map(l=>splitCSV(l,dl));
 const hi=rows.findIndex(r=>r.some(c=>/^data|date/i.test(c))&&r.some(c=>/valor|amount|quantia|cr[eé]dito|d[eé]bito|entrada|sa[ií]da/i.test(c)));
 let di=-1,xi=-1,vi=-1,ci=-1,bi=-1;
 if(hi>-1){const h=rows[hi];di=h.findIndex(c=>/^data|date/i.test(c));
  const pick=res=>{for(const re of res){const i=h.findIndex((c,j)=>j!==di&&re.test(c));if(i>-1)return i}return -1};
  xi=pick([/descri/i,/hist[oó]rico/i,/title|estabelecimento|memo|detalhe|benefici|favorecido/i,/lan[cç]amento/i]);
  vi=h.findIndex((c,j)=>j!==di&&/^valor|amount|quantia/i.test(c));ci=h.findIndex(c=>/cr[eé]dito|entrada/i.test(c));bi=h.findIndex(c=>/d[eé]bito|sa[ií]da/i.test(c))}
 const body=rows.slice(hi+1);
 // Descobre se o arquivo usa mês/dia (cartões internacionais) em vez de dia/mês.
 const dcells=body.map(r=>hi>-1?r[di]:r.find(c=>DATE_LIKE.test(c))).filter(c=>c&&DATE_LIKE.test(c));
 const mdy=dcells.length>0&&!dcells.every(c=>parseDate(c,false))&&dcells.every(c=>parseDate(c,true));
 const out=[];
 for(const r of body){let date,desc,amount;
  if(hi>-1){date=parseDate(r[di],mdy);
   const texts=r.filter((c,i)=>i!==di&&i!==vi&&i!==ci&&i!==bi&&c&&isNaN(parseNum(c))&&!parseDate(c,mdy));
   if(texts.some(isBalanceRow))continue;
   desc=(xi>-1&&r[xi])?r[xi]:texts.join(' ');
   if(vi>-1)amount=parseNum(r[vi]);else amount=(parseNum(r[ci])||0)-Math.abs(parseNum(r[bi])||0)}
  else{const d=r.findIndex(c=>parseDate(c,mdy));if(d<0)continue;date=parseDate(r[d],mdy);
   const nums=r.map((c,i)=>i!==d&&/\d/.test(c)&&!isNaN(parseNum(c))&&!parseDate(c,mdy)?i:-1).filter(i=>i>-1);if(!nums.length)continue;
   const v=nums[0];amount=parseNum(r[v]);desc=r.filter((c,i)=>i!==d&&!nums.includes(i)).join(' ');if(isBalanceRow(desc))continue}
  desc=String(desc||'').replace(/\s+/g,' ').trim().slice(0,160);
  if(isBalanceRow(desc))continue;
  if(date&&!isNaN(amount)&&amount!==0)out.push({date,desc:desc||'Lançamento',amount})}
 out.mdy=mdy;return out}

/* ---------- alertas ---------- */
function alerts(){const A=[],S=D.core.settings,t=today(),add=(lv,p,txt,summary)=>A.push({lv,p,txt,summary});
 const dT=dayGet(t),sh=sleepH(dT);
 if(sh!=null&&sh<S.sleepMin)add('crit','saude',`Você dormiu ${hm(sh)} esta noite, abaixo do seu mínimo de ${hm(+S.sleepMin)}. Tente deitar mais cedo hoje.`,
   {title:'Sono',icon:'moon',detail:'Última noite abaixo do mínimo',value:hm(sh),caption:'Mínimo de '+hm(+S.sleepMin)});
 const sl=lastDays(7).map(d=>sleepH(dayGet(d))).filter(v=>v!=null);
 if(sl.length>=3&&avg(sl)<S.sleepGoal)add('warn','saude',`Sua média de sono em 7 dias é ${hm(avg(sl))}. A meta é ${hm(+S.sleepGoal)}.`,
   {title:'Sono',icon:'moon',detail:'Média dos últimos 7 dias',value:hm(avg(sl)),caption:'Meta de '+hm(+S.sleepGoal)});
 for(const g of D.core.goals){const s=goalState(g);
  const linked=g.metric?.startsWith('habit:')&&habit(g.metric.slice(6));
  if(linked&&!scheduled(linked,t)&&s.st==='risk')continue;
  if(s.st==='late')add('crit',g.pillar,`O prazo da meta “${g.title}” venceu com ${num(s.val)} de ${num(s.t)}.`,
   {action:'edit-goal',id:g.id,title:g.title,icon:'target',detail:'Prazo vencido',value:goalFmt(g,s.val,s.t)+' de '+goalFmt(g,s.t,s.t),caption:'Meta'});
  else if(s.st==='over')add('crit',g.pillar,`Passou do limite: “${g.title}”, ${num(s.val)} de no máximo ${num(s.t)}.`,
   {action:'edit-goal',id:g.id,title:g.title,icon:'target',detail:'Limite ultrapassado',value:goalFmt(g,s.val,s.t),caption:'Limite de '+goalFmt(g,s.t,s.t)});
  else if(s.st==='risk')add('warn',g.pillar,`Meta em risco: “${g.title}”. Você fez ${goalFmt(g,s.val,s.t)} de ${goalFmt(g,s.t,s.t)}${s.left!=null?(s.left<=0?' e o período termina hoje':` e ${s.left===1?'falta 1 dia':'faltam '+s.left+' dias'}`):''}.`,
   {action:'edit-goal',id:g.id,title:g.title,icon:'target',detail:'Meta em risco',value:goalFmt(g,s.val,s.t)+' de '+goalFmt(g,s.t,s.t),caption:s.left==null?'Meta':s.left<=0?'Termina hoje':plu(s.left,'dia restante','dias restantes')})}
 // Hábito novo só é cobrado a partir do dia em que foi criado; se uma meta já mede o hábito, o aviso fica só na meta.
 for(const h of activeHabits()){if(!scheduled(h,t)||!+h.goal||h.per==='dia'||D.core.goals.some(g=>g.metric==='habit:'+h.id))continue;const[a,b]=periodRange(h.per),a2=h.created&&h.created>a?h.created:a,v=metricValue('habit:'+h.id,a,b),el=(daysBetween(a2,t)+1)/(daysBetween(a2,b)+1);
  if(paceRisk(v,+h.goal,el)){const u=h.type==='num'?h.unit||'':'';add('warn',h.pillar,`“${h.name}” está abaixo do ritmo: ${fmtU(v,u)} de ${fmtU(+h.goal,u)} ${PER[h.per].l}.`,
   {action:'edit-habit',id:h.id,title:h.name,icon:habitIcon(h).id,detail:'Abaixo do ritmo',value:fmtU(v,u)+' de '+fmtU(+h.goal,u),caption:({semana:'Meta semanal',mes:'Meta mensal'})[h.per]||'Meta '+PER[h.per].l})}}
 for(const x of D.edu.exams){if(!x.date)continue;const n=daysBetween(t,x.date);if(n>=0&&n<=7)add(n<=1?'crit':'warn','estudos',`${n===0?'Hoje':n===1?'Amanhã':'Em '+n+' dias'}: ${exK(x.kind).toLowerCase()} “${x.title||exK(x.kind)}”${n>1?', '+wdName(x.date).replace(/\.$/,''):''}.`,
   {action:'edit-exam',id:x.id,title:x.title||exK(x.kind),icon:'graduation-cap',detail:exK(x.kind),value:n===0?'Hoje':n===1?'Amanhã':'Em '+n+' dias',caption:fmtDate(x.date)})}
 const b=currentBook(),pl=readingPlan(b);
 if(pl&&b.deadline&&pl.left>0){if(pl.days<=0)add('crit','leituras',`O prazo de “${b.title}” venceu e faltam ${pl.left} páginas.`,
   {action:'open-book',id:b.id,title:b.title,detail:'Prazo vencido',value:plu(pl.left,'página','páginas'),caption:pl.left===1?'Restante':'Restantes'});
  else{const pace=recentPace();if(pl.perDay>Math.max(pace*1.4,pace+5)&&pl.days<=20)add('warn','leituras',`Para terminar “${b.title}” até ${fmtDate(b.deadline)} você precisa de ${pl.perDay} páginas por dia. Seu ritmo recente é de ${num(pace)}.`,
   {action:'open-book',id:b.id,title:b.title,detail:'Ritmo de '+num(pace)+' pág/dia',value:pl.perDay+' pág/dia',caption:'Até '+fmtDate(b.deadline)})}}
 for(const c of D.edu.courses){
  if(c.status!=='concluido'&&c.deadline){const dl=daysBetween(t,c.deadline);
   if(dl<0)add('crit','estudos',`O prazo de “${c.title}” venceu há ${-dl} ${-dl===1?'dia':'dias'}.`,
   {action:'open-course',id:c.id,title:c.title,detail:'Curso atrasado',value:plu(-dl,'dia','dias'),caption:'Após o prazo'});else if(dl<=7)add('warn','estudos',`${dl===0?'Hoje é o prazo':'Faltam '+dl+(dl===1?' dia':' dias')+' para o prazo'} de “${c.title}”.`,
   {action:'open-course',id:c.id,title:c.title,detail:'Prazo do curso',value:dl===0?'Hoje':plu(dl,'dia','dias'),caption:fmtDate(c.deadline)})}
  if(c.validity){const v=daysBetween(t,c.validity);if(v<0)add('warn','estudos',`O certificado de “${c.title}” venceu em ${fmtDate(c.validity)}.`,
   {action:'open-course',id:c.id,title:c.title,detail:'Certificado vencido',value:fmtDate(c.validity),caption:'Validade'});else if(v<=30)add('warn','estudos',`O certificado de “${c.title}” vence em ${v} dias.`,
   {action:'open-course',id:c.id,title:c.title,detail:'Validade do certificado',value:v===0?'Hoje':plu(v,'dia','dias'),caption:fmtDate(c.validity)})}}
 {const m=t.slice(0,7),C=finCalc(m),dd=+t.slice(8),Fd=D.fin,pm=addMonths(m,-1);
  for(const b of C.bills){const d=dueN(b.day,m);if(b.paid||!d)continue;const k=d-dd;
   if(k<0)add('crit','financas',`${b.src==='card'?'A fatura':'A conta'} “${b.name.replace(/^Fatura do /,'')}” (${brl(b.amount)}) venceu no dia ${d}.`);else if(k<=3)add('warn','financas',`“${b.name}” (${brl(b.amount)}) vence ${k===0?'hoje':'em '+k+(k===1?' dia':' dias')}.`)}
  for(const b of monthBills(pm))if(!b.paid&&b.src==='bill'&&b.o.since&&b.o.since.slice(0,7)<=pm)add('crit','financas',`A conta “${b.name}” (${brl(b.amount)}) de ${MES_LONG[+pm.slice(5,7)-1]} não foi marcada como paga.`);
  for(const x of C.inc){const d=dueN(x.day,m);if(!x.got&&d&&dd>d+2)add('warn','financas',`“${x.o.name||'Renda'}” de ${MES_LONG[+m.slice(5,7)-1]} ainda não foi marcado como recebido.`)}
  if(C.livre<0&&(C.billsTotal||C.bal))add('crit','financas',`Suas contas e o que você quer guardar superam o que você tem e vai receber em ${brl(-C.livre)}.`);
  else if(C.falta>0)add('warn','financas',`Faltam ${brl(C.falta)} entrarem na conta para cobrir as contas em aberto.`);
  const sp=spendOf(m),L=(Fd.budget||{}).limits||{};for(const c in L)if(+L[c]>0&&(sp.cats[c]||0)>+L[c])add('warn','financas',`Você passou do limite de ${c}: ${brl(sp.cats[c])} de ${brl(+L[c])}.`);
  for(const c of Fd.cards){const iv=invoiceTotal(c,m);if(+c.max&&iv.v>+c.max)add('warn','financas',`A fatura do ${c.name||'cartão'} (${brl(iv.v)}) passou do seu limite de ${brl(+c.max)}.`)}
  for(const x of Fd.debts)if(x.status==='atrasada')add('crit','financas',`A dívida “${x.name}” está atrasada. Negocie antes que os juros cresçam.`);
  const nm=addMonths(m,1),nx=annualBills().filter(b=>activeIn(b,nm)&&!activeIn(b,m));if(nx.length)add('warn','financas',`No mês que vem vence${nx.length>1?'m':''} ${nx.map(b=>`“${b.name}” (${brl(amtIn(b,nm))})`).join(' e ')}.`)}
 // Atrasados: um aviso por pilar, com os nomes; no pilar a lista já aparece, então a própria página não repete o aviso.
 {const byP={};D.core.steps.filter(s=>!s.done&&s.due&&s.due<t).forEach(s=>(byP[s.pillar]=byP[s.pillar]||[]).push(s));
  for(const p in byP){const L=byP[p].sort((a,b)=>a.due<b.due?-1:1),w=p==='trabalho'?['Tarefa atrasada','tarefas atrasadas']:['Próximo passo atrasado','próximos passos atrasados'];
   A.push({lv:'warn',p,k:'step',firstId:L[0].id,txt:L.length===1?`${w[0]}: “${L[0].text}” (era para ${fmtDate(L[0].due)}).`:`${L.length} ${w[1]}: ${L.slice(0,2).map(s=>'“'+s.text+'”').join(', ')}${L.length>2?` e mais ${L.length-2}`:''}.`})}}
 for(const pj of D.core.projects){if(!pj.deadline||!(pj.status==='andamento'||pj.status==='planejado'||!pj.status))continue;const n=daysBetween(t,pj.deadline),nm=pj.name||'sem nome';
  if(n<0)add('crit','trabalho',`O prazo do projeto “${nm}” venceu há ${n===-1?'1 dia':-n+' dias'}.`,
   {action:'edit-project',id:pj.id,title:nm,detail:'Projeto atrasado',value:plu(-n,'dia','dias'),caption:'Após o prazo'});else if(n<=3)add('warn','trabalho',`${n===0?'Hoje é a entrega':n===1?'Amanhã é a entrega':'Faltam '+n+' dias para a entrega'} do projeto “${nm}”.`,
   {action:'edit-project',id:pj.id,title:nm,detail:'Entrega do projeto',value:n===0?'Hoje':n===1?'Amanhã':'Em '+n+' dias',caption:fmtDate(pj.deadline)})}
 for(const h of activeHabits()){if(!scheduled(h,t)||h.type!=='check')continue;const st=streak(h);if(st>=3&&!hval(h,t))add('info',h.pillar,`Sua sequência de ${st} dias em “${h.name}” depende de hoje.`,
   {action:'edit-habit',id:h.id,title:h.name,icon:habitIcon(h).id,detail:'Registro de hoje pendente',value:st+' dias',caption:'Em sequência'})}
 if(sleepOdd(dT))add('warn','saude','Os horários de sono de hoje parecem errados. Confira “Dormi às” e “Acordei às”.');
 if(!checkinDone(dT))add('info','geral','Você ainda não fez o check-in de hoje.');
 const lb=S.lastBackup;if(lb&&daysBetween(lb,t)>30)add('info','ajustes',`Seu último backup foi há ${daysBetween(lb,t)} dias.`,
   {title:'Último backup',icon:'clock',detail:'Cópia desatualizada',value:daysBetween(lb,t)+' dias',caption:'Desde a última cópia'});
 const o={crit:0,warn:1,info:2};return A.filter(x=>x.p==='ajustes'||x.p==='geral'||byId(PILLARS,x.p)).sort((x,y)=>o[x.lv]-o[y.lv])}

/* ---------- gráficos ---------- */
// Escala de minutos em horas redondas (0, 30 min, 1h, 2h...) em vez de 50 ou 100 minutos.
function minsMax(v){if(v<=0)return 60;for(const m of [60,120,180,240,360,480,600,720])if(v<=m)return m;return Math.ceil(v/240)*240}
function niceMax(v){if(v<=0)return 1;const p=Math.pow(10,Math.floor(Math.log10(v))),n=v/p;return(n<=1?1:n<=2?2:n<=5?5:10)*p}
// Cada gráfico recebe foco pelo teclado (setas mostram cada valor) e uma lista oculta com os valores para leitor de tela.
function chartOut(open,s,aria){const tips=[...s.matchAll(/data-tip="([^"]*)"/g)].map(m=>m[1]);
 return `${open}${s}</svg>${tips.length?`<ul class="sr-only" aria-label="Valores de: ${esc(aria)}">${tips.map(t=>`<li>${t}</li>`).join('')}</ul>`:''}`}
// Rótulo da meta: vai para a ponta (esquerda ou direita) onde as barras não chegam até ele, para não cobrir dados.
function goalTag(txt,gy,vals,mx,{L,W,R,T,ph,step}){
 const w=txt.length*7.5+10,need=gy-18;
 const topIn=(a,b)=>{let t=Infinity;vals.forEach((v,i)=>{const x0=L+i*step;if(v>0&&x0+step>a&&x0<b)t=Math.min(t,T+ph-(v/mx)*ph)});return t};
 const tl=topIn(L,L+w),tr=topIn(W-R-w,W-R),useR=tr>tl,t=useR?tr:tl;
 const yy=t>=need+2?gy-5:Math.max(T+8,t-5);
 return `<text x="${useR?W-R-4:L+4}" y="${f1(yy)}" text-anchor="${useR?'end':'start'}" class="tick strong">${esc(txt)}</text>`}
function colChart({vals,labels,tips,goal,goalLabel,h=160,fmt=num,aria='',int=false,tn='',wide=false,mins=false}){
 const top_=Math.max(goal||0,...vals.map(v=>v||0),0),mx=mins?minsMax(top_):niceMax(top_),tks=int&&mx%2?[0,mx]:[0,mx/2,mx];
 // A margem esquerda cresce com o texto do eixo, para "1h40" ou "R$ 500" não ficarem cortados em cartões estreitos.
 const n=vals.length,W=560,H=h,L=Math.max(38,12+Math.max(...tks.map(t=>String(fmt(t)).length))*9),R=8,T=14,B=22,pw=W-L-R,ph=H-T-B;
 const step=pw/n,bw=Math.min(24,Math.max(3,step-4)),y=v=>f1(T+ph-(v/mx)*ph);let s='';
 for(const tk of tks)s+=`<line x1="${L}" x2="${W-R}" y1="${y(tk)}" y2="${y(tk)}" class="${tk?'grid':'axis'}"/><text x="${L-6}" y="${y(tk)+4}" text-anchor="end" class="tick">${fmt(tk)}</text>`;
 const every=Math.ceil(n/8);
 vals.forEach((v,i)=>{const x=f1(L+i*step+(step-bw)/2);
  if(v>0){const hh=Math.max(1.5,(v/mx)*ph),r=f1(Math.min(4,hh,bw/2)),yy=f1(T+ph-hh);
   s+=`<path class="bar" d="M${x},${T+ph}V${yy+r}Q${x},${yy} ${x+r},${yy}H${f1(x+bw-r)}Q${f1(x+bw)},${yy} ${f1(x+bw)},${yy+r}V${T+ph}Z"/>`}
  if(i%every===(n-1)%every)s+=`<text x="${f1(L+i*step+step/2)}" y="${H-B}" dy="1.35em" text-anchor="middle" class="tick">${esc(labels[i])}</text>`;
  s+=`<rect x="${f1(L+i*step)}" y="${T}" width="${f1(step)}" height="${ph}" fill="transparent" data-tip="${esc(tips?tips[i]:labels[i]+': '+(v==null?'sem registro':fmt(v)))}"/>`});
 if(goal)s+=`<line x1="${L}" x2="${W-R}" y1="${y(goal)}" y2="${y(goal)}" class="goal-line"/>${goalLabel===''?'':goalTag(goalLabel||'meta',y(goal),vals,mx,{L,W,R,T,ph,step})}`;
 return chartOut(`<svg data-plot-size="${W} ${H}" class="chart${wide?' wide':''}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(aria)}" tabindex="0"${tn?` style="${tn}"`:''}>`,s,aria)}
function groupChart({a,b,labels,h=170,aria='',la='entradas',lb='saídas',fv=brl}){
 const n=labels.length,W=560,H=h,L=52,R=8,T=14,B=22,pw=W-L-R,ph=H-T-B,mx=niceMax(Math.max(...a,...b,0)),step=pw/n,bw=Math.min(22,(step-14)/2),y=v=>f1(T+ph-(v/mx)*ph);let s='';
 const kf=v=>v>=1000?num(v/1000)+' mil':num(v);
 for(const tk of[0,mx/2,mx])s+=`<line x1="${L}" x2="${W-R}" y1="${y(tk)}" y2="${y(tk)}" class="${tk?'grid':'axis'}"/><text x="${L-6}" y="${y(tk)+4}" text-anchor="end" class="tick">${kf(tk)}</text>`;
 const bar=(x,v,c)=>{if(!(v>0))return'';const hh=Math.max(1.5,(v/mx)*ph),r=f1(Math.min(4,hh,bw/2)),yy=f1(T+ph-hh);x=f1(x);return `<path class="bar ${c}" d="M${x},${T+ph}V${yy+r}Q${x},${yy} ${x+r},${yy}H${f1(x+bw-r)}Q${f1(x+bw)},${yy} ${f1(x+bw)},${yy+r}V${T+ph}Z"/>`};
 labels.forEach((l,i)=>{const cx=L+i*step+step/2;s+=bar(cx-bw-1,a[i],'b1')+bar(cx+1,b[i],'b2');
  s+=`<text x="${f1(cx)}" y="${H-6}" text-anchor="middle" class="tick">${esc(l)}</text><rect x="${f1(L+i*step)}" y="${T}" width="${f1(step)}" height="${ph}" fill="transparent" data-tip="${esc(l+': '+la+' '+fv(a[i])+', '+lb+' '+fv(b[i]))}"/>`});
 return `<div class="legend"><span><i style="background:var(--s1)"></i>${esc(la[0].toUpperCase()+la.slice(1))}</span><span><i style="background:var(--s2)"></i>${esc(lb[0].toUpperCase()+lb.slice(1))}</span></div>${chartOut(`<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(aria)}" tabindex="0">`,s,aria)}`}

/* ---------- peças de interface ---------- */
const card=(t,body,o={})=>`<section class="card ${o.cls||''}"><header class="card-h"><h2>${t}</h2>${o.side||''}</header>${o.note?`<p class="card-note">${o.note}</p>`:''}${body}</section>`;
const pill=(st,txt,wrap)=>`<span class="pill ${st}${wrap?' wrap':''}">${ST_ICON[st]||''}<span>${esc(txt)}</span></span>`;
const fld=(label,html)=>`<label class="fld"><span class="lbl">${esc(label)}</span>${html}</label>`;
function inp(ent,it,field,o={}){return `<input id="${ent}-${it.id}-${field}" class="in ${o.cls||''}" type="${o.type||'text'}" value="${esc(it[field]??'')}" placeholder="${esc(o.ph||'')}" ${o.type==='number'?`step="${o.step||'any'}" min="0" max="1000000000000" inputmode="decimal"`:''} ${o.label?`aria-label="${esc(o.label)}"`:''} data-ent="${ent}" data-id="${it.id}" data-field="${field}" ${o.live?`data-live="${o.live}"`:''} ${o.suggest?'role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="msug" aria-describedby="msug-status"':''}>`}
function sel(ent,it,field,opts,live,label){return `<select id="${ent}-${it.id}-${field}" class="in" data-ent="${ent}" data-id="${it.id}" data-field="${field}" ${live?`data-live="${live}"`:''}${label?` aria-label="${esc(label)}"`:''}>${opts.map(([v,l])=>`<option value="${esc(v)}" ${it[field]===v?'selected':''}>${esc(l)}</option>`).join('')}</select>`}
const area=(ent,it,field,rows,ph)=>`<textarea id="${ent}-${it.id}-${field}" class="in" rows="${rows}" placeholder="${esc(ph||'')}" data-ent="${ent}" data-id="${it.id}" data-field="${field}">${esc(it[field]||'')}</textarea>`;
const tog=(on,label,attrs)=>`<button type="button" class="tog ${on?'on':''}" aria-pressed="${!!on}" ${attrs}>${on?CHECK:''}${esc(label)}</button>`;

const STEP={min:15,'pág':1,h:1,'R$':10};
const stepOf=h=>STEP[h.unit]||1;
function habitTarget(h,dt){if(h.type!=='num')return 0;const pl=pagePlanFor(h,dt);if(pl)return pl.perDay;return h.per==='dia'?+h.goal||0:0}
function pagePlanFor(h,dt){
 if(h.id!=='paginas'||dt!==today())return null;
 const plan=readingPlan(currentBook());
 return plan?.perDay?plan:null
}
function habitDone(h,dt){const v=pagePlanFor(h,dt)?.today??hval(h,dt),t=habitTarget(h,dt);return h.type==='check'?v>0:(t?v>=t:v>0)}
function backupAge(d){const n=daysBetween(d,today());return n<=0?'hoje':n===1?'ontem':`${fmtDate(d)} (há ${plu(n,'dia','dias')})`}
function pageAllocation(date=today(),book=currentBook()){
 const total=+dayGet(date)?.h?.paginas||0;
 const credits=readingCredits(dayGet(date),total,date===today()?book:null);
 const own=f2(sum(credits.filter(c=>c.book===(book?.id||null)).map(c=>c.n)));
 return {total,credits,own}
}
function pageLines(credits){
 const groups=new Map();
 for(const c of credits)groups.set(c.book,f2((groups.get(c.book)||0)+c.n));
 return [...groups].map(([id,n])=>{
  const b=byId(D.lib.books,id);
  const label=`${esc(id?b?.title||'Livro removido':'Sem livro')} · ${num(n)} pág.`;
  if(!b)return `<li>${label}</li>`;
  return `<li><button type="button" class="linkish" data-act="open-book" data-id="${esc(id)}">${label}</button>${b.status==='lendo'&&id!==currentBook()?.id?` <button type="button" class="linkish sm" data-act="set-current" data-id="${esc(id)}">Usar este livro</button>`:''}</li>`
 }).join('')
}
function editBookPages(date,id,value){
 const b=byId(D.lib.books,id);
 if(date>today()||!b||date<b.start||b.id!==currentBook()?.id||!Number.isFinite(value))return false;
 const {own,total,credits}=pageAllocation(date,b);
 const start=+b.page||0,max=+b.pages>0?Math.max(0,+b.pages-start):1e6;
 const delta=f2(Math.min(max,Math.max(-own,-start,value-own),Math.max(0,1e6-total)));
 if(!delta)return true;
 const d=dayMut(date);
 if(delta>0)addReadingCredit(credits,id,delta);
 else removeReadingCredits(credits,-delta,id);
 const next=f2(total+delta);
 if(next)d.h.paginas=next;else delete d.h.paginas;
 saveReadingCredits(d,credits);
 b.page=f2(start+delta);touch('lib');finishReading(b,date,D.lib);
 return true
}
function editDayTotal(date,value){
 if(date>today()||!Number.isFinite(value)||value===pageAllocation(date).total)return;
 setHabitVal(date,'paginas',value)
}
function setHabitVal(dt,id,v){
 const floor=detailedTime(id,dt);
 if(floor>(+v||0)){v=floor;toastWarn('Para reduzir este total, ajuste os registros em '+(id==='estudo'?'Estudos':'Trabalho')+'.')}
 const d=dayMut(dt),old=+d.h[id]||0;if(v==null||!(v>0))delete d.h[id];else d.h[id]=v;
 if(id!=='paginas')return;
 const delta=f2((+d.h[id]||0)-old);if(!delta)return;
 const current=currentBook(),b=dt<current?.start?null:current,credits=readingCredits(d,old,dt===today()?b:null);
 if(delta>0){
  const before=+b?.page||0,limit=+b?.pages>0?Math.max(0,+b.pages-before):delta;
  const advance=b?Math.min(delta,limit):0;
  if(advance){b.page=f2(before+advance);touch('lib');addReadingCredit(credits,b.id,advance);finishReading(b,dt,D.lib)}
  addReadingCredit(credits,null,f2(delta-advance))
 }else{
  removeReadingCredits(credits,-delta,undefined,(book,n)=>{
   const credited=byId(D.lib.books,book);
   if(credited&&+credited.page>0){credited.page=Math.max(0,f2(+credited.page-n));reopenReading(credited);touch('lib')}
  })
 }
 saveReadingCredits(d,credits)
}


const mobileNumber = value => Number.isFinite(value) && value >= 0 && value <= 1000000;
function mobileTodayState(date) {
 const day = dayGet(date) || {};
 const duration = sleepH(day);
 const sleep = {
  start: validSleepTime(day.sleepStart) ? day.sleepStart : '',
  end: validSleepTime(day.sleepEnd) ? day.sleepEnd : '',
  minutes: duration === null ? null : Math.round(duration * 60)
 };
 const habits = todayHabits(date).filter(h => !Object.hasOwn(Object.prototype, h.id)).map(h => ({
  id: h.id, name: h.name, type: h.type, unit: h.unit || '',
  value: h.type === 'check' ? !!hval(h, date) : hval(h, date), done: habitDone(h, date)
 }));
 const pages=habits.find(h=>h.id==='paginas');
 if(pages){
  const b=currentBook(),{own,total}=pageAllocation(date,b);
  pages.book=b?{id:b.id,title:b.title||'Sem título',page:+b.page||0,pages:+b.pages||0}:null;
  pages.value=b?own:total;pages.total=total;
 }
 return { date, sleep, habits, palette:'menta', theme:D.core.settings.theme||'auto' };
}

window.__pvMobileToday = async command => {
 const date = today();
 const log = 'log-' + date.slice(0, 4);
 const unavailable = error => ({ code: 'unavailable', error });
 const invalid = { code: 'invalid', error: 'Confira os valores do registro.' };
 const outdated = { code: 'outdated', error: 'O registro mudou. Atualize a página antes de alterar novamente.' };
 if (store.mode !== 'desktop' || ui.busy || store.busy) {
  return unavailable('Aguarde o Painel no computador e tente novamente.');
 }
 if (store.bad.has('core') || store.bad.has(log)) {
  return unavailable('Há registros que precisam ser revisados no Painel do computador.');
 }
 const state = mobileTodayState(date);
 if (command === null) return { state };
 if (!command) return outdated;
 if (command.date !== date) return { code: 'outdated', error: 'O dia mudou no computador. Toque em “Atualizar” antes de registrar novamente.' };
 if (command.kind === 'habit') {
  const entry = state.habits.find(h => h.id === command.id);
  if (!entry) return outdated;
  const valid = entry.type === 'check' ? typeof command.value === 'boolean' : mobileNumber(command.value);
  if (!valid) return invalid;
  if(entry.id==='paginas'&&command.bookId!==(entry.book?.id||null)){
   if(command.bookId&&dayGet(date)?.pa?.book===command.bookId&&byId(D.lib.books,command.bookId)?.autoEnd===date&&pageAllocation(date,{id:command.bookId}).own===command.value)return {state};
   return {...outdated,error:'A leitura atual mudou no computador. Atualize antes de registrar páginas.'}
  }
  if (command.expected !== entry.value && command.value !== entry.value) return outdated;
  if (entry.id === 'paginas' && store.bad.has('lib')) {
   return unavailable('Revise os dados de Leituras no Painel do computador.');
  }
  if(command.value!==entry.value){
   if(Number(command.value)<detailedTime(entry.id,date))return {...invalid,error:'Ajuste primeiro os registros detalhados no computador.'};
   if(entry.id==='paginas'&&entry.book){
    if(entry.book.pages>0&&command.value-entry.value>entry.book.pages-entry.book.page)return {...invalid,error:'O valor ultrapassa o fim do livro. Confira as páginas lidas hoje.'};
    if(!editBookPages(date,entry.book.id,command.value))return outdated
   }else if(entry.id==='paginas'&&command.value<entry.value&&pageAllocation(date).credits.some(c=>c.book)){
    return {...invalid,error:'Para corrigir páginas de livros concluídos, use o total do dia no computador.'}
   }else setHabitVal(date,entry.id,Number(command.value))
  }
 } else if (command.kind === 'sleep') {
  const { start, end, expectedStart, expectedEnd } = command;
  if (![start, end].every(value => value === '' || validSleepTime(value))) return invalid;
  if (start && end && sleepH({ sleepStart: start, sleepEnd: end }) === null) {
   return { code: 'invalid', error: 'Informe horários diferentes que totalizem no máximo 16 horas.' };
  }
  if (start !== state.sleep.start || end !== state.sleep.end) {
   if (expectedStart !== state.sleep.start || expectedEnd !== state.sleep.end) return outdated;
   const day = dayMut(date);
   if (start) day.sleepStart = start; else delete day.sleepStart;
   if (end) day.sleepEnd = end; else delete day.sleepEnd;
  }
 } else return invalid;

 if (store.dirty.size) {
  clearTimeout(store.timer);
  const saved = await flush();
  if (saved?.conflicts.length) return outdated;
  if (!saved || saved.failed.length) return unavailable('A gravação ainda não foi confirmada. Confira o registro antes de repetir.');
  render();
 }
 return { state: mobileTodayState(date) };
};

function habitSub(h,dt){const out=[];
 if(h.id==='paginas'&&dt<currentBook()?.start)return 'Páginas avulsas';
 if(h.type==='check'){if(+h.goal&&h.per!=='dia'){const[a,b]=periodRange(h.per,dt);out.push(`${num(metricValue('habit:'+h.id,a,b))} de ${num(h.goal)} ${h.per==='semana'?'na semana':'no mês'}`)}const st=streak(h,dt);if(st>=2)out.push(`${st} dias seguidos`)}
 else{const t=habitTarget(h,dt);if(h.id==='paginas'&&t&&dt===today())out.push(`mínimo de hoje: ${t} pág`);else if(t)out.push(`meta: ${num(t)} ${h.unit||''}`);else if(+h.goal)out.push(`meta: ${num(h.goal)} ${h.unit||''} ${PER[h.per].l}`)}
 return out.join(', ')}
const PROMPTS=['Qual foi o melhor momento do seu dia?','O que você aprendeu hoje?','Qual pequena vitória você teve hoje?','Pelo que você é grato hoje?','O que deixou o seu dia mais leve?','O que você quer lembrar deste dia?','O que faria diferente amanhã?','Quem fez diferença no seu dia?','Do que você se orgulha hoje?','O que te deu energia hoje?','O que te tirou do sério e como você lidou?','Qual foi a melhor conversa de hoje?'];
const dayIdx=dt=>Math.floor(parseISO(dt)/864e5);
const promptFor=dt=>PROMPTS[((dayIdx(dt)+ui.promptShift)%PROMPTS.length+PROMPTS.length)%PROMPTS.length];
const MOOD_FACE={1:'M8 16.6c1.1-1.6 2.5-2.4 4-2.4s2.9.8 4 2.4',2:'M8.7 15.9c.9-.8 2-1.2 3.3-1.2s2.4.4 3.3 1.2',3:'M8.7 15.2h6.6',4:'M8.7 14.3c.9.8 2 1.2 3.3 1.2s2.4-.4 3.3-1.2',5:'M8 13.6c1.1 1.9 2.5 2.8 4 2.8s2.9-.9 4-2.8'};
/* Humor ao longo do dia: cada registro tem horário; o humor do dia (usado nos gráficos) é a média dos registros. */
const moodsOf=d=>!d?[]:Array.isArray(d.moods)&&d.moods.length?d.moods:d.mood?[{t:'',v:+d.mood}]:[];
function setMoods(d,L){L=L.filter(e=>e&&e.v>=1&&e.v<=5).sort((a,b)=>(a.t||'')<(b.t||'')?-1:(a.t||'')>(b.t||'')?1:0);if(L.length){d.moods=L;d.mood=Math.round(avg(L.map(e=>e.v)))}else{delete d.moods;d.mood=0}}
// Aceita 10:30, 1030, 9:05, 905 ou vazio (sem horário). Devolve null se não for um horário válido.
const normHM=x=>{const s=String(x||'').trim();if(!s)return '';const m=s.match(/^(\d{1,2})[:h.]?(\d{2})$/);if(!m)return null;const h=+m[1],mi=+m[2];return h<24&&mi<60?pad(h)+':'+pad(mi):null};
const nowHM=()=>{const n=new Date();return pad(n.getHours())+':'+pad(n.getMinutes())};
const hasHabitRec=(h,dt)=>{if(detailedTime(h.id,dt)>0)return true;const d=dayGet(dt);return!!(d&&d.h&&d.h[h.id]!==undefined&&d.h[h.id]!==null&&d.h[h.id]!=='')};
function moodButtons(d,dt,label){const L=moodsOf(d),last=L[L.length-1];return `<div class="mood-grid5" role="group" aria-label="${label}">${[1,2,3,4,5].map(v=>`<button type="button" class="mood-btn m${v}${last&&last.v===v?' on':''}" data-act="mood" data-v="${v}" data-date="${dt}" aria-label="Registrar humor${dt===today()?' agora':''}: ${MOODS[v]}">${face(v)}<span>${MOODS[v]}</span></button>`).join('')}</div>`}
// Dica do registro de humor selecionado (um clique na pílula) e a nota de um registro: usadas pela tela e pelos eventos.
const moodHint=(e,i,dt)=>`<div class="mpill-hint"><span>${MOODS[e.v]}${e.t?' às '+esc(e.t):''} · dê 2 cliques para ${e.note?'abrir a nota':'escrever'}</span><button type="button" class="linkish sm" data-act="mood-open" data-i="${i}" data-date="${dt}">Abrir</button></div>`;
function setMoodNote(dt,i,val){const d=dayMut(dt),L=moodsOf(d).map(x=>({...x}));if(!L[i])return;const nt=String(val??'').trim().slice(0,240);if(nt)L[i].note=nt;else delete L[i].note;setMoods(d,L)}
function moodLog(d,dt){const L=moodsOf(d);if(!L.length)return `<p class="mlog-empty">${dt===today()?'Nenhum momento registrado hoje ainda.':'Nenhum momento registrado neste dia.'}</p>`;
 const openI=ui.openMood&&ui.openMood.dt===dt&&L[ui.openMood.i]?ui.openMood.i:-1;
 const selI=openI<0&&ui.selMood&&ui.selMood.dt===dt&&L[ui.selMood.i]?ui.selMood.i:-1;
 const pills=`<div class="mpills" role="group" aria-label="Registros de humor do dia">${L.map((e,i)=>{const act=openI===i||selI===i;return `<button type="button" class="mpill${act?' on':''}" data-act="mood-pill" data-i="${i}" data-date="${dt}" aria-expanded="${openI===i}" title="${e.note?'Dois cliques para abrir a nota':'Dois cliques para escrever uma nota'}">${face(e.v)}<span class="mpill-t">${esc(e.t||'sem hora')}</span>${e.note?`<span aria-hidden="true">·</span><span class="mpill-prev">${esc(e.note)}</span>`:''}</button>`}).join('')}</div>`;
 const hint=selI>-1?moodHint(L[selI],selI,dt):'';
 const editor=openI>-1?(()=>{const e=L[openI];return `<div class="mood-ed" data-mood-editor="${openI}" data-date="${dt}">
  <div class="mood-ed-top"><div class="mood-ed-id">${face(e.v)}<select class="mlog-v" data-moodv="${openI}" data-date="${dt}" aria-label="Alterar humor deste momento">${[1,2,3,4,5].map(v=>`<option value="${v}"${e.v===v?' selected':''}>${MOODS[v]}</option>`).join('')}</select><input type="text" inputmode="numeric" maxlength="5" placeholder="sem hora" class="mlog-t" value="${esc(e.t||'')}" data-moodt="${openI}" data-date="${dt}" aria-label="Horário do registro ${MOODS[e.v]}"></div>
   <div style="display:flex;align-items:center;gap:4px"><button type="button" class="btn-clean sm" data-act="mood-close">Fechar</button><button type="button" class="ib sm ghost" data-act="mood-close" title="Recolher" aria-label="Recolher nota">${XI}</button></div></div>
  <form class="mood-ed-form" data-form="mood-note" data-i="${openI}" data-date="${dt}"><input id="mood-note-open" type="text" maxlength="240" placeholder="Escreva o que aconteceu nesse momento..." class="in-clean sm" value="${esc(e.note||'')}" data-moodn="${openI}" data-date="${dt}" aria-label="Nota do humor${e.t?' das '+e.t:''}"><button type="submit" class="btn-clean sm">Guardar</button></form>
  <div class="mood-ed-foot"><span class="muted">Nota individual deste momento</span><button type="button" class="linkish crit-link" data-act="mood-del" data-i="${openI}" data-date="${dt}">Excluir este registro</button></div></div>`})():'';
 return `<div class="stack" style="gap:10px">${pills}<div data-mood-hint${hint?'':' hidden'}>${hint}</div>${editor}</div>`}
const face=v=>`<svg class="face" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle class="eye" cx="9" cy="10" r="1.1"/><circle class="eye" cx="15" cy="10" r="1.1"/><path d="${MOOD_FACE[v]||MOOD_FACE[3]}"/></svg>`;
const HOURS=Array.from({length:24},(_,i)=>pad(i)),MINS=Array.from({length:60},(_,i)=>pad(i));
// Sem horário salvo, a lista já abre perto do mais comum: 23h para dormir, 7h para acordar.
const T_HINT={sleepStart:'23',sleepEnd:'07'};
// Horário em duas partes: clicar na hora mostra só as horas; clicar nos minutos mostra só os minutos.
function timeField(dt,k,label,val){const[hh,mm]=val?String(val).split(':'):['',''],o=ui.seg&&ui.seg.k===k&&ui.seg.date===dt?ui.seg.part:'';
 const pop=part=>{const cur=part==='h'?hh:mm,list=part==='h'?HOURS:MINS,hint=cur||(part==='h'?T_HINT[k]||'':'00');
  return `<div class="tpop" role="listbox" aria-label="${part==='h'?'Escolha a hora':'Escolha os minutos'}">${list.map(v=>`<button type="button" role="option" tabindex="-1" class="opt${cur===v?' on':''}${v===hint?' hint':''}" aria-selected="${cur===v}" data-act="seg-pick" data-k="${k}" data-part="${part}" data-v="${v}" data-date="${dt}">${v}</button>`).join('')}</div>`};
 const seg=(part,v)=>`<span class="segw"><button type="button" class="seg${o===part?' open':''}${v?'':' empty'}" id="seg-${k}-${part}" data-act="seg" data-k="${k}" data-part="${part}" data-date="${dt}" aria-haspopup="listbox" aria-expanded="${o===part}" aria-label="${esc(label)}, ${part==='h'?'hora':'minutos'}: ${v||'vazio'}">${v||'--'}</button>${o===part?pop(part):''}</span>`;
 return `<div class="time${val?' has':''}${o?' active':''}" data-tf="${k}"><span class="time-l">${esc(label)}</span><span class="segs">${seg('h',hh)}<span class="colon" aria-hidden="true">:</span>${seg('m',mm)}</span>${val?`<button type="button" class="t-clear" data-act="clear-time" data-k="${k}" data-date="${dt}" aria-label="Limpar: ${esc(label)}" title="Limpar este horário">${XI}</button>`:''}</div>`}
function sleepCardHoje(dt,d){const sh=sleepH(d),S=D.core.settings,low=sh!=null&&sh<+S.sleepMin,ok=sh!=null&&sh>=+S.sleepGoal,isT=dt===today();
 const badge=sh==null?'<span class="pv-badge muted">Sem registro</span>':`<span class="pv-badge ${low?'crit':ok?'ok':'warn'}">${hm(sh)} · ${low?'abaixo do mínimo de '+hm(+S.sleepMin):ok?'meta de '+hm(+S.sleepGoal)+' cumprida':'abaixo da meta de '+hm(+S.sleepGoal)}</span>`;
 return `<section class="pv-card"><div class="pv-card-h"><h2>${isT?'Como foi sua noite de sono?':'Sono em '+fmtDate(dt)}</h2>${badge}</div>
  <div class="sleep-clean">${timeField(dt,'sleepStart','Dormi às',d.sleepStart)}${timeField(dt,'sleepEnd','Acordei às',d.sleepEnd)}<div class="sleep-dur"><span>Duração</span><b style="${low?'color:var(--crit)':''}">${sh!=null?hm(sh):'—'}</b></div></div></section>`}
function moodCardHoje(dt,d){const pr=promptFor(dt),isT=dt===today();
 return `<section class="pv-card"><div><h2>${isT?'Como você está se sentindo?':'Humor em '+fmtDate(dt)}</h2><p class="pv-card-sub">Toque em um rosto para registrar; dê dois cliques no horário para ver ou editar a nota</p></div>
  ${moodButtons(d,dt,'Humor')}${moodLog(d,dt)}
  <div style="border-top:1px solid var(--line);padding-top:12px;display:flex;flex-direction:column;gap:8px">
   <div class="mpill-hint"><label for="day-note" style="font-weight:500;color:var(--ink-2)">${esc(pr)}</label><button type="button" class="linkish sm" data-act="prompt">Outra pergunta</button></div>
   <textarea id="day-note" class="in-clean" rows="2" aria-label="Reflexão geral do dia: ${esc(pr)}" placeholder="Reflexão geral do dia (opcional)..." data-day="${dt}" data-k="note">${esc(d.note||'')}</textarea>
  </div></section>`}
function habitRowHoje(h,dt,d){const v=hval(h,dt),hasR=hasHabitRec(h,dt),on=habitDone(h,dt),sub=habitSub(h,dt),t=habitTarget(h,dt),nm=esc(h.name),isT=dt===today();
 if(h.type==='check'){
  const badge=on?'<span class="pv-badge ok">Feito</span>':`<span class="pv-badge muted">${isT||hasR?'Pendente':'Sem registro'}</span>`;
  return `<div class="div-row"><div style="display:flex;align-items:center;gap:12px;min-width:0;flex:1"><button type="button" class="chk ${on?' on':''}" data-act="toggle-habit" data-h="${h.id}" data-date="${dt}" aria-pressed="${on}" aria-label="Marcar ${nm}">${on?CHECK:''}</button><div class="min-w0" style="min-width:0;flex:1"><div style="font-size:0.875rem;font-weight:550;color:var(--ink)">${habitName(h)}</div>${sub?`<div style="font-size:0.75rem;color:var(--muted)">${esc(sub)}</div>`:''}</div></div>${badge}</div>`}
 const raw=hasR?f2(v):'',pct=t?Math.round(clamp((pagePlanFor(h,dt)?.today??v)/t,0,1)*100):0;
 return `<div class="div-row"><div style="display:flex;align-items:center;gap:12px;min-width:0;flex:1"><button type="button" class="chk ${on?' on':''}" data-act="num-toggle" data-h="${h.id}" data-date="${dt}" aria-pressed="${on}" aria-label="${on?'Zerar':'Marcar'}: ${nm}">${on?CHECK:''}</button><div style="min-width:0;flex:1"><div style="font-size:0.875rem;font-weight:550;color:var(--ink)">${habitName(h)}</div>${sub?`<div style="font-size:0.75rem;color:var(--muted)">${esc(sub)}</div>`:''}${t?`<div class="bar" style="height:4px;max-width:170px;background:var(--soft);border-radius:4px;margin-top:6px;overflow:hidden"><i ${meter('meta:'+dt+':'+h.id+(h.id==='paginas'?':'+(currentBook()?.id||''):''),pct)}></i></div>`:''}</div></div>
  <span class="step"><button type="button" class="step-btn" data-act="num-step" data-h="${h.id}" data-date="${dt}" data-d="-1" aria-label="Diminuir: ${nm}">−</button><label for="day-${h.id}"><input id="day-${h.id}" type="number" min="0" max="1000000" step="any" inputmode="decimal" value="${esc(raw)}" placeholder="—" aria-label="${nm}${h.unit?' em '+esc(h.unit):''}" data-day="${dt}" data-k="h.${h.id}"><em aria-hidden="true">${esc(h.unit||'')}</em></label><button type="button" class="step-btn" data-act="num-step" data-h="${h.id}" data-date="${dt}" data-d="1" aria-label="Aumentar: ${nm}">+</button></span></div>`}
// A data e a identidade impedem que outro dia ou livro herde o movimento.
function figure(key,value){
 return `<span data-motion="${esc(key)}" data-count="${value}"><span>${num(value)}</span></span>`
}
function meter(key,pct){
 return `data-motion="${esc(key)}" style="transform:translateX(${pct-100}%)"`
}
function habitsCardHoje(dt,d,hs){const done=hs.filter(h=>habitDone(h,dt)).length,isT=dt===today();
 return `<section class="pv-card"><div class="pv-card-h"><div><h2>${isT?'Hábitos de hoje':'Hábitos de '+fmtDate(dt)}</h2></div><div style="display:flex;align-items:center;gap:12px"><span style="font-size:0.75rem;font-weight:600;color:var(--acc)">${figure('feitos:'+dt,done)}/${hs.length} feitos</span><a class="linkish sm" href="#ajustes" data-goto="habitos">Gerenciar</a></div></div>
  ${hs.length?`<div class="div-clean">${hs.map(h=>habitRowHoje(h,dt,d)).join('')}</div>`:'<p class="empty">Nenhum hábito programado para este dia.</p>'}</section>`}

// Unidade da meta: a do hábito medido (h, R$, ligações), "tarefas" ou nenhuma.
const goalUnit=g=>{if(g.metric&&g.metric.startsWith('fin:'))return'R$';if(g.metric&&g.metric.startsWith('habit:')){const h=habit(g.metric.slice(6));return h&&h.type==='num'?h.unit||'':''}return g.metric==='tasks'?(g.pillar==='trabalho'?'tarefas':'passos'):/^(mood|note):/.test(g.metric||'')?'dias':''};
const goalFmt=(g,v,tt)=>{const u=goalUnit(g);return u==='R$'?brl(v):u==='min'&&+tt>=120?hmMin(v):num(v)+(u&&u!=='tarefas'&&u!=='passos'&&u!=='dias'?' '+unitTxt(v,u):'')};
const goalStep=g=>+g.target>=1000?100:+g.target>=200?10:1;
function goalsBlock(p){const gs=D.core.goals.filter(g=>g.pillar===p);
 const rows=gs.map(g=>{const s=goalState(g),u=goalUnit(g),fv=v=>u==='R$'?brl(v):u==='min'&&+s.t>=120?hmMin(v):num(v)+(u&&u!=='tarefas'&&u!=='passos'&&u!=='dias'?' '+unitTxt(v,u):''),stp=goalStep(g),m=g.dir==='max'?(s.st==='over'?['crit','Passou do limite']:['ok','Dentro do limite']):{done:['good','Concluída'],risk:['warn','Em risco'],late:['crit','Prazo vencido'],ok:['ok','No ritmo']}[s.st];
  const per=g.per==='unica'?(g.deadline?'até '+fmtDate(g.deadline):'sem prazo'):PER[g.per].l;
  return `<li style="${tone(toneIdx(D.core.goals,g.id))}"><div class="goal-top"><button type="button" class="linkish tname" data-act="edit-goal" data-id="${g.id}"><i class="tdot" aria-hidden="true"></i>${esc(g.title)}</button>${pill(m[0],m[1])}</div>
   <div class="meter ${m[0]==='ok'||m[0]==='good'&&g.dir!=='max'?'':m[0]}"><i style="width:${Math.round(s.pct*100)}%"></i></div>
   <div class="goal-bot"><span><b>${fv(s.val)}</b> de ${g.dir==='max'?'no máximo ':''}${fv(s.t)}${u==='tarefas'||u==='passos'||u==='dias'?' '+u:''} ${per}</span>${g.metric==='manual'?`<span class="stepper"><button type="button" class="ib sm" data-act="goal-step" data-id="${g.id}" data-d="-${stp}" aria-label="Diminuir ${stp}">−</button><input class="in gnum" id="gv-${g.id}" type="number" min="0" step="any" inputmode="decimal" value="${esc(String(s.val))}" aria-label="Progresso de ${esc(g.title)}" data-goalv="${g.id}"><button type="button" class="ib sm" data-act="goal-step" data-id="${g.id}" data-d="${stp}" aria-label="Aumentar ${stp}">+</button></span>`:'<span class="soft">calculado pelos seus registros</span>'}</div></li>`}).join('');
 return card('Metas',gs.length?`<ul class="list" aria-label="Metas de ${esc(pName(p))}">${rows}</ul>`:'<p class="empty">Nenhuma meta neste pilar ainda. Crie a primeira.</p>',{cls:'goals-panel',side:`<button type="button" class="btn sm" data-act="add-goal" data-p="${p}">Nova meta</button>`})}
function stepsBlock(p,title='Próximos passos',ph='Novo passo'){const t=today();
 const open=D.core.steps.filter(s=>s.pillar===p&&!s.done).sort((a,b)=>(a.due||'9999')<(b.due||'9999')?-1:1),done=D.core.steps.filter(s=>s.pillar===p&&s.done).slice(-4).reverse();
 const row=s=>`<li class="stp ${s.done?'done':''}"><button type="button" class="chk ${s.done?'on':''}" data-act="toggle-step" data-id="${s.id}" aria-label="${s.done?'Reabrir':'Concluir'}: ${esc(s.text)}">${s.done?CHECK:''}</button>${p==='saude'?`<div class="care-actions"><button type="button" class="linkish" data-act="care-edit" data-id="${s.id}">${esc(s.text)}${s.time?' · '+esc(s.time):''}</button>${s.due&&store.downloads?`<button type="button" class="linkish sm" data-act="care-export" data-id="${s.id}">Exportar para agenda</button>`:''}</div>`:`<span class="stp-t">${esc(s.text)}</span>`}${s.due?`<span class="due ${!s.done&&s.due<t?'late':''}">${fmtDate(s.due)}</span>`:'<span></span>'}<button type="button" class="ib sm ghost" data-act="del-step" data-id="${s.id}" aria-label="Remover: ${esc(s.text)}">${XI}</button></li>`;
 return card(title,`${open.length||done.length?`<ul class="list" style="gap:10px">${open.map(row).join('')}${done.map(row).join('')}</ul>`:'<p class="empty">Nada na lista. Adicione o próximo passo abaixo.</p>'}
  <form class="addrow" data-form="step" data-p="${p}"><input class="in" name="text" id="step-new-${p}" placeholder="${esc(ph)}" aria-label="${esc(ph)}" value="${esc((ui.stepDraft||{})[p]||'')}" data-draftstep="${p}" required><input class="in" type="date" name="due" id="step-due-${p}" aria-label="Prazo (opcional)"><button class="btn sm" type="submit">Adicionar</button></form>`)}
const AL_LV={crit:'Urgente',warn:'Atenção',info:'Lembrete'};
const AL_ICON={
 crit:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v6m0 3v.1',
 warn:'M10 4 2 18q-1 2 2 2h16q3 0 2-2L14 4q-2-3-4 0ZM12 9v4m0 3v.1',
 info:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v5l3 2'
};
const alertList=(A,inPillar)=>`<div class="alerts">${A.map(a=>{const b=`<span class="al-ic">${svgI(AL_ICON[a.lv])}</span><span class="al-b"><small>${inPillar?AL_LV[a.lv]:esc(a.p==='ajustes'?'Backup':pName(a.p))}</small><span>${esc(a.txt)}</span></span>`;return inPillar?`<div class="alert ${a.lv}" data-status="${a.lv}">${b}</div>`:`<a class="alert ${a.lv}" data-status="${a.lv}" href="#${a.p}">${b}${CHEV}</a>`}).join('')}</div>`;
function pageHead(p,sub,side=''){const LV={crit:0,warn:1,info:2},A=alerts().filter(a=>a.p===p&&!(p==='saude'&&a.summary?.title==='Sono')&&a.lv!=='info'&&!(a.k==='step'&&(p==='trabalho'||p==='estudos'))&&!(p==='financas'&&ui.finMonth!==today().slice(0,7))).sort((a,b)=>(LV[a.lv]??2)-(LV[b.lv]??2)),pl=byId(PILLARS,p);return `<header class="phead pillar-h"><span class="ph-ic">${svgI(pl?pl.icon:(NAV_ICON[p]||''))}</span><div class="ph-t"><h1>${esc(pName(p))}</h1>${sub?`<p class="sub">${sub}</p>`:''}</div>${side?`<div class="ph-side">${side}</div>`:''}</header>${A.length?`<div class="palerts">${alertList(A.length>3&&!(ui.alMore||{})[p]?A.slice(0,3):A,true)}${A.length>3?`<button type="button" class="linkish al-more" data-act="al-more" data-p="${p}" aria-expanded="${!!(ui.alMore||{})[p]}">${(ui.alMore||{})[p]?'Mostrar menos avisos':`Mostrar mais ${plu(A.length-3,'aviso','avisos')}`}</button>`:''}</div>`:''}`}

/* ---------- sugestões de metas a partir do texto da revisão ---------- */
const NUMW={um:1,uma:1,dois:2,duas:2,tres:3,quatro:4,cinco:5,seis:6,sete:7,oito:8,nove:9,dez:10,doze:12,quinze:15,vinte:20,trinta:30,quarenta:40,cinquenta:50,sessenta:60,cem:100};
const normTxt=x=>String(x||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
function numIn(c,unit){const re=new RegExp('(\\d+(?:[.,]\\d+)?|'+Object.keys(NUMW).join('|')+')\\s*(?:'+unit+')');const m=c.match(re);if(!m)return null;const v=NUMW[m[1]]??+m[1].replace(',','.');return isFinite(v)&&v>0?v:null}
const perIn=c=>/(por|ao|a cada|todo|toda) ?(dia)|diari|todos os dias|todo dia/.test(c)?'dia':/(por|na|toda|a cada) ?semana|semanal|vezes|x\b/.test(c)?'semana':/(por|no|todo) ?mes|mensal/.test(c)?'mes':'';
function suggestGoals(text){const out=[],seen=new Set(),add=s=>{if(!seen.has(s.key)){seen.add(s.key);out.push(s)}};
 const clauses=normTxt(text).split(/[.;!?\n]+|,|\s+e\s+(?=(?:quero|vou|preciso|tentar|comecar|voltar|parar|ler|treinar|estudar|dormir|deitar|economizar|guardar|gastar|meditar|assistir|ver|trabalhar|praticar|fazer)\b)/).map(x=>x.trim()).filter(x=>x.length>3);
 const gHas=(metric,per)=>D.core.goals.some(g=>g.metric===metric&&g.per===per);
 for(const c of clauses){const less=/\bmenos\b|\bparar\b|\bevitar\b|\breduzir\b/.test(c);
  if(/trein|academia|malh|exercic|corr(er|ida)|muscula|pilates|natac|caminh|pedal/.test(c)&&!less){const h=habit('treino'),n=numIn(c,'x|vezes|vez|dias')||3;
   if(h)add({key:'treino',pillar:'saude',kind:'goal',label:`Treinar ${num(n)} ${n===1?'vez':'vezes'} por semana`,g:{title:`Treinar ${num(n)} ${n===1?'vez':'vezes'} por semana`,metric:'habit:'+h.id,target:n,per:'semana'}});continue}
  if(/dorm|sono|deitar|acordar/.test(c)){const hrs=numIn(c,'h\\b|horas?')||Math.max(+D.core.settings.sleepGoal||7,7),n=numIn(c,'noites|dias')||5;
   add({key:'sono',pillar:'saude',kind:'goal',label:`Dormir ${num(hrs)}h em ${n} noites por semana`,g:{title:`Dormir ${num(hrs)}h em ${n} noites por semana`,metric:'sleep',target:n,per:'semana'},sleep:hrs});continue}
  if(/\blivros?\b/.test(c)&&!less){const n=numIn(c,'livros?')||1,per=perIn(c)||'mes';if(!gHas('books',per)||numIn(c,'livros?'))add({key:'livros',pillar:'leituras',kind:'goal',label:`Ler ${num(n)} ${n===1?'livro':'livros'} ${PER[per==='dia'?'mes':per].l}`,g:{title:`Ler ${num(n)} ${n===1?'livro':'livros'} ${PER[per==='dia'?'mes':per].l}`,metric:'books',target:n,per:per==='dia'?'mes':per}});continue}
  if(/\bler\b|leitura|paginas?|\bpags?\b/.test(c)&&!less){const h=habit('paginas'),n=numIn(c,'paginas?|pags?')||20;if(h)add({key:'paginas',pillar:'leituras',kind:'habit',label:`Ler ${num(n)} páginas por dia`,id:h.id,patch:{goal:n,per:perIn(c)==='semana'?'semana':'dia'}});continue}
  if(/frances|ingles|espanhol|italiano|alemao|japones|idioma|duolingo|babbel|busuu|memrise/.test(c)&&!less){const hs=D.core.habits.filter(h=>h.pillar==='estudos'&&h.type==='check'),h=hs.find(x=>c.split(/\W+/).some(w=>w.length>3&&normTxt(x.name).includes(w)))||hs[0],n=numIn(c,'x|vezes|dias')||7;
   if(h)add({key:'idioma',pillar:'estudos',kind:'habit',label:`${h.name}: ${num(n)} ${n===1?'dia':'dias'} por semana`,id:h.id,patch:{goal:n,per:'semana',off:false}});
   else add({key:'idioma',pillar:'estudos',kind:'newhabit',label:'Praticar idioma todos os dias',h:{name:'Prática de idioma',type:'check',pillar:'estudos',goal:7,per:'semana'}});continue}
  if(/estud|\baula|revis|faculdade|prova/.test(c)&&!less){const h=habit('estudo'),hr=numIn(c,'h\\b|horas?'),mn=numIn(c,'min(?:utos)?'),m=mn||(hr?hr*60:60),per=perIn(c)==='semana'?'semana':'dia';
   if(h)add({key:'estudo',pillar:'estudos',kind:'habit',label:`Estudar ${hmMin(m)} ${PER[per].l}`,id:h.id,patch:{goal:m,per}});continue}
  if(/\bcursos?\b/.test(c)&&/termin|conclu|fazer|fechar/.test(c)){const n=numIn(c,'cursos?')||1;add({key:'cursos',pillar:'estudos',kind:'goal',label:`Concluir ${num(n)} ${n===1?'curso':'cursos'} por mês`,g:{title:`Concluir ${num(n)} ${n===1?'curso':'cursos'} por mês`,metric:'courses',target:n,per:'mes'}});continue}
  if(/medit|respira|yoga|mindful/.test(c)&&!less){const mn=numIn(c,'min(?:utos)?'),hr=numIn(c,'h\\b|horas?'),m=mn||(hr?hr*60:0),n=numIn(c,'x|vezes|dias')||5,act=/yoga/.test(c)?'Yoga':'Meditar',ex=D.core.habits.find(h=>normTxt(h.name).includes(normTxt(act)));
   if(ex)add({key:'meditar',pillar:ex.pillar==='mente'?'saude':ex.pillar,kind:'habit',label:m&&ex.type==='num'?`${ex.name}: ${hmMin(m)} por dia`:`${ex.name}: ${n} ${n===1?'vez':'vezes'} por semana`,id:ex.id,patch:m&&ex.type==='num'?{goal:m,per:'dia',off:false}:{goal:n,per:'semana',off:false}});
   else if(m)add({key:'meditar',pillar:'saude',kind:'newhabit',label:`${act} ${hmMin(m)} por dia`,h:{name:act,type:'num',unit:'min',pillar:'saude',goal:m,per:'dia'}});
   else add({key:'meditar',pillar:'saude',kind:'newhabit',label:`${act} ${n} ${n===1?'vez':'vezes'} por semana`,h:{name:act,type:'check',pillar:'saude',goal:n,per:'semana'}});continue}
  if(/(filme|serie|anime|tela|celular|rede social|instagram|tiktok)/.test(c)&&less){add({key:'menos-tela',pillar:'filmes-series',kind:'step',label:'Combinar um limite de tela para a semana',text:'Combinar um limite de tela para a semana'});continue}
  if(/lazer|descans|relax|hobby|desconect/.test(c)){const h=habit('lazer'),hr=numIn(c,'h\\b|horas?'),mn=numIn(c,'min(?:utos)?'),m=mn||(hr?hr*60:60);if(h)add({key:'lazer',pillar:'saude',kind:'habit',label:`${hmMin(m)} de lazer por dia`,id:h.id,patch:{goal:m,per:'dia'}});continue}
  if(/(guard|econom|poup|invest|reserva)/.test(c)&&!less){const v=numIn(c,'reais|r\\$|conto')||(()=>{const m=c.match(/r\$\s*(\d+(?:[.,]\d+)?)/);return m?+m[1].replace(/\./g,'').replace(',','.'):null})();
   add({key:'guardar',pillar:'financas',kind:'invest',label:v?`Guardar ${brl(v)} por mês`:'Criar uma reserva mensal',inv:{name:/emergenc/.test(c)?'Reserva de emergência':'Reserva',monthly:v||''}});continue}
  if(/assist|filme|serie|anime/.test(c)&&!less){const n=numIn(c,'filmes?|series?|titulos?|animes?')||4;add({key:'midia',pillar:'filmes-series',kind:'goal',label:`Ver ${num(n)} filmes ou séries por mês`,g:{title:`Ver ${num(n)} filmes ou séries por mês`,metric:'media',target:n,per:'mes'}});continue}
  // Sem uma medida clara, a frase vira um próximo passo no pilar que ela cita.
  const p=/trabalh|projeto|entreg|reuni|chefe|cliente/.test(c)?'trabalho':/gast|dinheiro|cartao|divid|delivery|ifood|compras/.test(c)?'financas':/comer|aliment|agua|medico|saude|ansied|estresse|humor|sono/.test(c)?'saude':'';
  if(p){const raw=String(text).split(/[.;!?\n]+/).map(x=>x.trim()).find(x=>normTxt(x).includes(c.slice(0,12)))||c;const tx=raw.length>90?raw.slice(0,87)+'…':raw;add({key:'passo:'+p+':'+c.slice(0,20),pillar:p,kind:'step',label:tx.charAt(0).toUpperCase()+tx.slice(1),text:tx.charAt(0).toUpperCase()+tx.slice(1)})}}
 return out.slice(0,5)}
const SUG_BTN={goal:'Criar meta',habit:'Ajustar hábito',newhabit:'Criar hábito',step:'Adicionar passo',invest:'Criar objetivo'};
function sugHTML(text){const L=suggestGoals(text);if(!L.length)return '';
 return `<div class="sugs"><p class="sugs-h">${SPARK}O painel sugere, a partir do que você escreveu</p>${L.map((x,i)=>`<div class="sug"><span class="sug-t">${esc(x.label)}<small>${esc(pName(x.pillar))}${x.kind==='step'?', como próximo passo':''}</small></span><button type="button" class="btn sm" data-act="apply-sug" data-i="${i}">${SUG_BTN[x.kind]}</button></div>`).join('')}</div>`}
const SPARK='<svg class="spark" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.5l1.4 4.1 4.1 1.4-4.1 1.4L8 12.5 6.6 8.4 2.5 7l4.1-1.4z"/></svg>';
function applySug(i){const ws=panelMonth(),R=D.core.reviews[ws]||{},x=suggestGoals(R.adjust||'')[i];if(!x)return;
 if(x.kind==='goal'){ui.draft={id:uid(),pillar:x.pillar,deadline:'',created:today(),...x.g};openModal(goalModal,'narrow');if(x.sleep&&+x.sleep!==+D.core.settings.sleepGoal)toastWarn(`A meta conta noites com pelo menos ${hm(+D.core.settings.sleepGoal)} de sono. Para mudar para ${num(x.sleep)}h, ajuste a meta de sono em Saúde.`);return}
 if(x.kind==='habit'){const h=habit(x.id);if(!h)return;ui.draft={...h,...x.patch};openModal(habitModal,'narrow');return}
 if(x.kind==='newhabit'){ui.draft={id:uid(),unit:'',base:0,...x.h};openModal(habitModal,'narrow');return}
 if(x.kind==='step'){D.core.steps.push({id:uid(),pillar:x.pillar,text:x.text,due:'',done:false,created:today()});touch('core');render();toastOk(`Adicionado aos próximos passos de ${pName(x.pillar)}.`);return}
 if(x.kind==='invest'){const o={id:uid(),name:x.inv.name,target:'',saved:0,monthly:x.inv.monthly};D.fin.invest.push(o);touch('fin');location.hash='#financas';finDraft('invest',o,false);toastOk('Objetivo criado em Vida financeira. Defina quanto quer juntar.')}}

/* ---------- telas ---------- */
const VIEWS={};
// Uma data pode conservar o objeto do diário mesmo depois de apagar o último registro.
function dayRecordCount(d){
 if(!d)return 0;
 const habits=Object.values(d.h||{}).filter(v=>+v>0).length;
 return habits+Number(!!moodsOf(d).length)+Number(sleepHours(d)!=null)+Number(!!String(d.note??'').trim())
}
function yearWall(){const y=ui.year,S=D.core.settings,AH=activeHabits(),ms=[['mood','Humor','mente',T_MOOD],['sleep','Sono','saude',T_SLEEP],...AH.map(h=>['h:'+h.id,h.name,h.pillar,hTone(h)])],cur=ms.find(m=>m[0]===ui.wall)||null;
 const h=cur&&cur[0].startsWith('h:')?habit(cur[0].slice(2)):null,ds=(D['log-'+y]||{}).days||{};let mx=0;
 if(h&&h.type==='num')for(const k in ds)mx=Math.max(mx,+((ds[k].h||{})[h.id])||0);
 const val=x=>{if(!x)return[0,'sem registro'];
  if(!cur){const n=dayRecordCount(x),tot=Math.max(n,AH.length+3);return n?[clamp(Math.ceil(n/tot*5),1,5),`${n} de ${tot} registros`]:[0,'sem registro']}
  if(cur[0]==='mood')return x.mood?[x.mood,'humor '+MOODS[x.mood].toLowerCase()]:[0,'sem registro'];
  if(cur[0]==='sleep'){const sl=sleepH(x);if(sl==null)return[0,'sem registro'];const r=sl/(+S.sleepGoal||8);return[r<.6?1:r<.75?2:r<.9?3:r<1?4:5,hm(sl)+' de sono']}
  const v=(x.h||{})[h.id];if(h.type==='check')return v?[5,'feito']:[0,'não feito'];
  return +v>0?[clamp(Math.ceil(+v/mx*5),1,5),num(v)+' '+(h.unit||'')]:[0,'sem registro']};
 return monthlyCalendar(val,`${ms.map(m=>{const on=!!cur&&m[0]===cur[0];return `<button type="button" class="chip tchip ${on?'on':''}" style="${m[3]}" data-act="wall-metric" data-m="${m[0]}" title="${on?'Clique de novo para ver tudo junto':esc(m[1])}" aria-pressed="${on}"><i class="tdot" aria-hidden="true"></i>${esc(m[1])}</button>`}).join('')}`)
}
function monthDays(m){
 return Array.from({length:new Date(+m.slice(0,4),+m.slice(5),0).getDate()},(_,i)=>m+'-'+pad(i+1))
}
function calendarHeader(key,m){
 const arrow=n=>`<button class="ib" type="button" ${key==="panel"&&n>0&&m===today().slice(0,7)?"disabled":""} data-act="month-shift" data-key="${key}" data-d="${n}" aria-label="${n<0?'Mês anterior':'Próximo mês'}">${n<0?CHL:CHR}</button>`;
 return `<div class="month-nav">${arrow(-1)}<strong aria-live="polite">${capFirst(monthName(m))}</strong>${arrow(1)}</div>`
}
function calendarGrid(m,cell){
 const offset=daysBetween(weekStart(m+'-01'),m+'-01');
 return `<div class="month-grid">${['S','T','Q','Q','S','S','D'].map(l=>`<span aria-hidden="true">${l}</span>`).join('')}${'<i aria-hidden="true"></i>'.repeat(offset)}${monthDays(m).map(cell).join('')}</div>`
}
function datedAgenda(key){
 const care=key==='care',date=ui[key+'Day']||today(),m=date.slice(0,7),events=new Map();
 const records=care?D.core.steps.filter(s=>s.pillar==='saude'):D.edu.exams;
 for(const x of records){
  const d=care?x.due:x.date;if(!d)continue;
  if(!events.has(d))events.set(d,[]);
  events.get(d).push(x)
 }
 const grid=calendarGrid(m,d=>{
  const n=events.get(d)?.length||0,day=+d.slice(8);
  return `<button type="button" aria-label="${day}, ${dayTitle(d)}, ${plu(n,'registro','registros')}" data-act="agenda-day" data-key="${key}" data-date="${d}" aria-pressed="${date===d}" ${d===today()?'aria-current="date"':''}>${day}${n?'<i></i>':''}</button>`
 });
 const rows=(events.get(date)||[]).slice().sort((a,b)=>(a.time||'').localeCompare(b.time||'')).map(x=>`<button type="button" class="agenda-entry" data-act="${care?'care-edit':'edit-exam'}" data-id="${esc(x.id)}"><b>${esc(care?x.text:x.title||exK(x.kind))}</b><small>${esc(care?[x.time,x.done?'Concluído':''].filter(Boolean).join(' · '):exK(x.kind))}</small>${CHR}</button>`).join('');
 return card(care?'Agenda de saúde':'Calendário de avaliações',`${grid}<div class="now-h"><h3>${capFirst(dayTitle(date))}</h3>${date!==today()?`<button type="button" class="linkish" data-act="agenda-day" data-key="${key}" data-date="${today()}">Hoje</button>`:''}</div><div class="agenda-results" aria-live="polite">${rows||'<p class="empty sm">Sem registros neste dia.</p>'}</div>`,{side:calendarHeader(key,m),cls:'agenda-panel'})
}
// Trocar uma data não deve reconstruir as outras seções nem alterar a rolagem delas.
function updateAgenda(button,key){
 const panel=button.closest('.agenda-panel');
 const template=document.createElement('template');
 template.innerHTML=datedAgenda(key);
 const next=template.content.firstElementChild;
 const grid=$('.month-grid',panel);
 const selected=grid.querySelector('[data-date="'+ui[key+'Day']+'"]');
 if(selected){
  grid.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false');
  selected.setAttribute('aria-pressed','true');
  $('.now-h',panel).replaceWith($('.now-h',next));
  const list=$('.agenda-results',panel);
  list.replaceChildren(...$('.agenda-results',next).childNodes);
  list.scrollTop=0
 }else panel.replaceWith(next);
 const target=selected||(button.dataset.act==='month-shift'
  ? next.querySelector('[data-act=month-shift][data-d="'+button.dataset.d+'"]')
  : next.querySelector('[aria-pressed=true]'));
 target.focus({preventScroll:true});
 target.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
 // Mostra o primeiro compromisso sem empurrar o dia focado para fora da janela.
 if(button.dataset.act==='agenda-day'){
  const entry=$('.agenda-results .agenda-entry',target.closest('.agenda-panel'));
  if(entry){
   const offset=Math.min(entry.getBoundingClientRect().bottom+8-innerHeight,target.getBoundingClientRect().top-8);
   if(offset>0)window.scrollBy({top:offset,behavior:'instant'})
  }
 }
}
function careNotices(){
 const next=D.core.steps.filter(s=>s.pillar==='saude'&&!s.done&&s.due>=today()).sort((a,b)=>(a.due+(a.time||'')).localeCompare(b.due+(b.time||'')))[0];
 return next?`<button type="button" class="agenda-entry care-notice" data-act="care-edit" data-id="${esc(next.id)}"><b>${esc(next.text)}</b><span>${next.due===today()?'Hoje':fmtDateY(next.due)}${next.time?' · '+esc(next.time):''}</span>${CHR}</button>`:''
}
function panelMonth(){
 const rd=refDay();
 return ui.monthView?.startsWith(ui.year+'-')?ui.monthView:rd.slice(0,7)
}
function monthlyCalendar(metric,filters){
 const m=panelMonth(),t=today();
 const grid=calendarGrid(m,d=>{
  const day=+d.slice(8);
  const [level,detail]=metric(dayGet(d));
  return `<button type="button" data-act="pick-day" data-date="${d}" aria-label="${day}, ${dayTitle(d)}, ${esc(detail)}" ${d>t?'disabled':''} ${d===t?'aria-current="date"':''} style="--density:${level*16}%">${day}${level?'<i></i>':''}</button>`
 });
 const months=MES.map((name,i)=>{
  const k=ui.year+'-'+pad(i+1),days=monthDays(k),count=days.filter(d=>d<=t&&dayRecordCount(dayGet(d))>0).length;
  return `<button type="button" data-act="month-select" data-m="${k}" aria-pressed="${k===m}" ${k>t.slice(0,7)?'disabled':''}><b>${esc(name)}</b><small>${count}/${days.length}</small><span class="meter"><i style="width:${100*count/days.length}%"></i></span></button>`
 }).join('');
 return card('Registros do mês',`<div class="chips month-filters">${filters}</div>${grid}<p class="card-note">Filtre por atividade ou escolha um dia para abrir os registros.</p>`,{cls:'month-panel'})+card(`Dias registrados em ${ui.year}`,`<div class="month-strip">${months}</div>`)
}

const capFirst=s=>s?s.charAt(0).toUpperCase()+s.slice(1):'';
function greetingTitle(){const h=new Date().getHours();return h<5?'Boa noite':h<12?'Bom dia':h<18?'Boa tarde':'Boa noite'}
function careModal(){
 const s=ui.draft;
 return `<h2>Consulta, exame ou cuidado</h2><div class="stack">
 ${fld('Nome',draftInput('text',s.text))}
 ${fld('Data',draftInput('due',s.due,'date'))}
 ${fld('Horário',draftInput('time',s.time,'time'))}
 <label class="fld"><span class="lbl">Lembrete</span><select class="in" data-draft="advance">${[['','Sem lembrete'],['0','Na hora'],['30','30 minutos antes'],['60','Uma hora antes'],['1440','Um dia antes']].map(([value,label])=>`<option value="${value}" ${String(s.advance??'')===value?'selected':''}>${label}</option>`).join('')}</select></label>
 <p class="formula">O aviso aparece com o Painel aberto ou na bandeja. Sem horário, será usado 9h. Salve antes de exportar para a agenda.</p>
 <div class="m-foot"><button type="button" class="btn" data-act="close-modal">Cancelar</button><button type="button" class="btn primary" data-act="care-save">Salvar</button></div></div>`
}
function draftInput(key,value,type='text'){
 return `<input class="in" data-draft="${key}" type="${type}" value="${esc(value||'')}">`
}
function careCalendar(s){
 const text=String(s.text).replace(/\\/g,'\\\\').replace(/\r\n?|\n/g,'\\n').replace(/[,;]/g,'\\$&');
 const start=s.due.replaceAll('-','')+'T'+(s.time||'09:00').replace(':','')+'00';
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Painel da Vida//Cuidados//PT-BR','BEGIN:VEVENT','UID:'+String(s.id).replace(/[^a-zA-Z0-9_-]/g,'')+'@painel-da-vida','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'Z','DTSTART:'+start,'SUMMARY:'+text];
 if(['0','30','60','1440'].includes(String(s.advance)))lines.push('BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:Lembrete de cuidado','TRIGGER:-PT'+s.advance+'M','END:VALARM');
 return [...lines,'END:VEVENT','END:VCALENDAR',''].join('\r\n')
}

function todayMovie(date){
 const movies=D.lib.media.filter(m=>m.kind==='filme'&&m.status==='quero'&&String(m.title||'').trim());
 const key='pv:filme-de-hoje';
 let saved=ui.todayMovie;
 try{if(!saved)saved=JSON.parse(localStorage.getItem(key))}catch(e){}
 let movie=saved&&saved.date===date?byId(movies,saved.id):null;
 if(movie)ui.todayMovie=saved;
 if(!movie&&movies.length){
  const pool=movies.length>1&&saved?.date!==date?movies.filter(m=>m.id!==saved?.id):movies;
  movie=pool[Math.floor(Math.random()*pool.length)];
  ui.todayMovie={date,id:movie.id};
  try{localStorage.setItem(key,JSON.stringify(ui.todayMovie))}catch(e){}
 }
 const heading='Recomendação de filme de hoje';
 if(!movie)return `<section class="pv-card hoje-pick"><h2>${heading}</h2><p class="hoje-pick-note">Nenhum filme na fila “Quero ver”.</p><a class="linkish sm" href="#filmes-series">Abrir filmes e séries</a></section>`;
 const title=esc(movie.title),poster=coverHTML(movie,{compact:true}),expanded=ui.expandedMovie===movie.id;
 return `<section class="pv-card hoje-pick hoje-film" aria-label="${heading}">
 <div class="hoje-film-body">
  ${coverSrc(movie)?`<button type="button" class="hoje-pick-cover" data-act="preview-film" data-id="${movie.id}" aria-label="Ampliar pôster de ${title}" aria-haspopup="dialog">${poster}</button>`:`<span class="hoje-pick-cover">${poster}</span>`}
  <div class="hoje-film-head"><div class="pick-heading"><div class="hoje-film-name"><button type="button" class="linkish hoje-film-title" data-act="open-media" data-id="${movie.id}">${title}</button><span class="hoje-recommend"><span>Recomendado</span></span></div><button type="button" class="quick-action" data-act="today-watched" data-id="${esc(movie.id)}">Já assisti</button></div>
   <span class="hoje-runtime">${movie.runtime>0?`<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg><span>${num(movie.runtime)} min</span>`:'Duração não cadastrada'}</span></div>
  <div class="hoje-film-text"><p id="hoje-sinopse" class="hoje-film-synopsis${expanded?' expanded':''}">${esc(movie.synopsis?.trim()||'Sinopse não cadastrada.')}</p>
   <button type="button" class="linkish hoje-more" data-act="toggle-synopsis" data-id="${movie.id}" aria-controls="hoje-sinopse" aria-expanded="${expanded}" hidden>${expanded?'Recolher sinopse':'Ler sinopse completa'}</button></div>
 </div></section>`
}
let synopsisObserver;
function observeSynopsis(root){
 synopsisObserver?.disconnect();
 const p=root.querySelector("#hoje-sinopse");if(!p)return;
 const badge=root.querySelector('.hoje-recommend');
 const refresh=()=>{
  const hideMore=p.scrollHeight<=Math.ceil(parseFloat(getComputedStyle(p).lineHeight)*2);
  if(badge){
   const box=badge.getBoundingClientRect();
   // Acompanhe o centro do fundo arredondado na grade de pixels.
   // A Onest precisa de 1/8 de pixel de compensação óptica no início do R.
   const scale=window.devicePixelRatio||1;
   const snap=x=>Math.round(x*scale)/scale;
   const offset=(snap(box.left)+snap(box.right)-box.left-box.right)/2+.125;
   const dy=(snap(box.top)+snap(box.bottom)-box.top-box.bottom)/2 - (scale>=2 ? .125 : 0);
   badge.firstElementChild.style.insetBlockStart=dy+'px';
   badge.firstElementChild.style.insetInlineStart=offset?offset+'px':'';
  }
  p.nextElementSibling.hidden=hideMore;
 };
 refresh();
 if(typeof ResizeObserver!=="undefined"){
  synopsisObserver=new ResizeObserver(refresh);
  synopsisObserver.observe(p);
  if(badge){synopsisObserver.observe(badge.parentElement);synopsisObserver.observe(badge,{box:'device-pixel-content-box'})}
 }
}
function activeBookCard(book,plan,showPages,compact){
 const page=Math.max(0,+book.page||0),total=+book.pages||0;
 const pct=total>0?Math.min(100,100*page/total):0;
 const action=compact?((!book.start||ui.date>=book.start)&&+book.pages>+book.page&&habit('paginas')&&!habit('paginas').off?`<button type="button" class="quick-action" data-act="complete-book" data-id="${esc(book.id)}" data-date="${ui.date}">Concluir livro</button>`:''):'';
 const title=esc(book.title||'Sem título');
 const open=`data-act="open-book" data-id="${esc(book.id)}"`;
 return `<div class="book-now">${compact?'<div class="item book-link today-book-link">':'<button type="button" class="item book-link" '+open+'>'}
   ${coverHTML(book,{compact:true})}
   <span class="book-copy">${compact?`<span class="pick-heading"><button type="button" class="linkish book-open" ${open}><b>${title}</b></button>${action}</span>`:`<b>${title}</b>`}
    ${book.author?`<small>${esc(book.author)}</small>`:''}
    <span>Pág. ${figure('pagina:'+ui.date+':'+book.id,page)}${total>0?` de ${num(total)}`:''}</span>
    ${total>0?`<span class="hoje-track" aria-hidden="true"><span ${meter('livro:'+ui.date+':'+book.id,pct)}></span></span>`:''}</span>${compact?'</div>':'</button>'}
  ${showPages?readToday(plan,compact):''}</div>`
}
// O total do dia pode incluir outras obras. Só reaproveitar páginas sem vínculo com autorização.
let lastCompletion;
function completeFromToday(button){
 const {id,date}=button.dataset,b=currentBook();
 if(!b||id!==b.id||date!==ui.date||date>today()||!+b.pages||!habit('paginas')||habit('paginas').off)return;
 if(b.start&&date<b.start)return;
 const signature=()=>JSON.stringify([b.page,b.pages,b.start,b.status,dayGet(date)?.h?.paginas,dayGet(date)?.pa]);
 const left=f2(+b.pages-(+b.page||0)),{total,credits}=pageAllocation(date,b);
 if(left<=0)return;
 const use=Math.min(left,sum(credits.filter(c=>!c.book).map(c=>c.n)));
 const next=f2(total+left-use);
 if(next>1e6)return;
 const d=dayMut(date),old={pa:d.pa,total:d.h.paginas,current:D.lib.current,page:b.page,end:b.end,autoEnd:b.autoEnd};
 if(use){let n=use;for(const c of credits)if(!c.book){const part=Math.min(n,c.n);c.n-=part;n-=part}}
 const parts=credits.filter(c=>c.n>0);addReadingCredit(parts,id,left);
 d.h.paginas=next;saveReadingCredits(d,parts);b.page=+b.pages;b.end=date;
 finishReading(b,date,D.lib);b.autoEnd=date;touch('lib');
 const focusReading=selector=>{
  if(date!==ui.date||modalFn)return;
  const target=$('#main .hoje-pick-reading '+selector);
  if(!target)return;
  target.focus({preventScroll:true});
  const rect=target.getBoundingClientRect();
  if(rect.top<4||rect.bottom>($('.toast:not(.in-side)')?.getBoundingClientRect().top??window.innerHeight)-4)
   target.scrollIntoView({block:'center',behavior:'instant'})
 };
 const stamp=signature();
 const valid=()=>byId(D.lib.books,id)===b&&dayGet(date)===d&&stamp===signature()&&!D.lib.current;
 lastCompletion={date,valid,undo(){
  if(!valid())return;
  lastCompletion=null;
  if(old.total===undefined)delete d.h.paginas;else d.h.paginas=old.total;
  if(old.pa===undefined)delete d.pa;else d.pa=old.pa;
  Object.assign(b,{page:old.page,end:old.end,autoEnd:old.autoEnd,status:'lendo'});D.lib.current=old.current;
  touch('lib');dayMut(date);render();
  focusReading('[data-act="complete-book"]')
 }};
 render();
 focusReading(currentBook()?'.book-open':'a[href="#leituras"]')
}
function loosePages(date,book){
 if(!book||!(date<book.start))return 0;
 const free=sum(pageAllocation(date,book).credits.filter(c=>!c.book).map(c=>c.n));
 return Math.min(free,+book.pages>0?Math.max(0,book.pages-(+book.page||0)):free)
}
function linkLoosePages(button){
 const {date,id}=button.dataset,book=currentBook();
 if(date!==ui.date||date>today()||book?.id!==id)return;
 const n=loosePages(date,book);if(!n)return;
 const {credits}=pageAllocation(date,book);
 removeReadingCredits(credits,n,null);
 addReadingCredit(credits,id,n);saveReadingCredits(dayMut(date),credits);
 book.start=date;book.page=f2((+book.page||0)+n);
 finishReading(book,date,D.lib);touch('lib');render();
 $('#main .hoje-pick-reading .book-open, #main .hoje-pick-reading a')?.focus()
}
function todayReading(book,plan,isToday){
 const free=loosePages(ui.date,book);
 const link=free?'<button type="button" class="quick-action" data-act="link-pages" data-date="'+ui.date+'" data-id="'+esc(book.id)+'">Vincular '+plu(free,'página','páginas')+' e iniciar em '+fmtDate(ui.date)+'</button>':'';
 const undo=lastCompletion?.date===ui.date&&lastCompletion.valid()?'<button type="button" class="quick-action" data-act="undo-completion">Desfazer conclusão</button>':'';
 return `<section class="pv-card hoje-pick hoje-pick-reading" aria-label="Leitura atual">${book?activeBookCard(book,plan,isToday,true):'<h2>Leitura atual</h2><p class="hoje-pick-note">Nenhum livro em andamento.</p><a class="linkish sm" href="#leituras">Escolher livro</a>'}${link}${undo}</section>`
}
const WK_NUM=new Intl.NumberFormat('pt-BR',{notation:'compact',maximumSignificantDigits:2});
function weekCard(dt,hs=activeHabits()){
 const t=today(),wk=weekDays(dt),first=wk[0],last=wk[6];
 const range=first.slice(0,7)===last.slice(0,7)?Number(first.slice(-2))+' a '+parseISO(last).toLocaleDateString('pt-BR',{day:'numeric',month:'long'}):fmtDate(first)+' a '+fmtDate(last);
 const head=wk.map(d=>`<span class="wk7-day${d===dt?' sel':''}" title="${esc(fmtDate(d))}">${esc(wdShort(d))}</span>`).join('');
 const rows=hs.map(h=>{
  const nm=esc(h.name),check=h.type==='check';
  let total=0;
  const cells=wk.map(d=>{
   const fut=d>t,v=fut?0:hval(h,d),done=!fut&&habitDone(h,d),part=!done&&v>0;
   total+=v;
   const short=!check&&v>=1000?WK_NUM.format(v):'';
   if(!scheduled(h,d)&&!v)return `<button type="button" disabled class="wk7-cell" data-weekday="${esc(wdShort(d))}" aria-label="${esc(wdName(d)+': '+h.name+', descanso')}"><span aria-hidden="true">–</span></button>`;
   const status=fut?'dia futuro':check?(v?'feito':'não feito'):num(v)+' '+(h.unit||'');
   const lab=esc(wdName(d)+': '+h.name+', '+status);
   const content=!check&&v>0?`<span class="wk7-value${short?' has-short':''}">${num(v)}</span>${short?`<span class="wk7-short" data-short="${short}" aria-hidden="true"></span>`:''}`:
    done?`<span class="wk7-check">${CHECK}</span>`:'<span class="wk7-dot" aria-hidden="true"></span>';
   return `<button type="button" data-weekday="${esc(wdShort(d))}" class="wk7-cell${d===dt?' is-selected':''}${done?' on':part?' part':''}" ${check?`aria-pressed="${done}"`:''} ${fut||!scheduled(h,d)?'disabled':''} data-act="${check?'toggle-habit':'goto-day'}" data-h="${h.id}" data-date="${d}" data-tip="${lab}" aria-label="${lab}">${content}</button>`
  }).join('');
  const unit=h.unit==='pág'?'pág.':h.unit;
  const label=check?total+(total===1?' dia':' dias'):fmtU(total,unit);
  return `<div class="wk7-row" role="group" aria-labelledby="wk7-h-${h.id}"><span class="wk7-name" id="wk7-h-${h.id}" title="${nm}">${habitName(h)}</span>${cells}<span class="wk7-total"><span class="sr-only">Total: </span>${esc(label)}</span></div>`
 }).join('');
 return `<section class="pv-card week-compact${ui.weekIcons?" icons-only":""}"><div class="pv-card-h"><h2>${dt>=weekStart(t)?'Esta semana':'Semana de '+fmtDate(first)}</h2><div class="week-tools"><span class="wk7-range">${range}</span><button class="btn-clean sm" type="button" data-act="week-style" title="Alternar entre ícones e nomes dos hábitos">${ui.weekIcons?'Ver nomes':'Só ícones'}</button></div></div>${hs.length?`<div class="wk7-grid"><div class="wk7-head" aria-hidden="true"><span>Hábito</span>${head}<span>Total</span></div>${rows}</div>`:'<p class="empty">Ative ao menos um hábito em Ajustes para acompanhar a grade semanal.</p>'}</section>`
}
function todayAlertRow(a){
 const category=a.p==='ajustes'?'Backup':pName(a.p)||'Geral',urgent=a.lv==='crit';
 const {title=category,detail=a.txt,value,caption}=a.summary||{};
 const sub=[urgent?'Urgente':'',title!==category?category:'',detail].filter(Boolean).join(' · ');
 const action=a.summary?.action||(a.k==='step'?(a.p==='trabalho'?'edit-task':a.p==='saude'?'care-edit':''):'');
 const attrs=action?`data-act="${action}" data-id="${esc(a.summary?.id||a.firstId)}"`:a.k==='step'?`data-goto="${a.p==='estudos'?'study-tasks':'step-new-'+a.p}"`:title==='Sono'?'data-goto="health-sleep-card"':'';
 return `<a class="pv-alert-row ${a.lv}" data-status="${a.lv}" href="#${esc(a.p)}" ${attrs} title="${esc(a.txt)}">
  <span class="pv-alert-icon">${svgI(AL_ICON[a.lv])}</span>
  <span class="pv-alert-copy"><b>${esc(title)}</b><span>${esc(sub)}</span></span>
  ${value?`<span class="pv-alert-value"><b>${esc(value)}</b><span>${esc(caption)}</span></span>`:''}
  ${CHR}</a>`
}
function todayNotices(source){const t=today(),A=source.filter(a=>a.p!=='financas'&&!(a.k==='step'&&a.p==='saude')&&!a.txt.startsWith('Você ainda não fez o check-in'));
 for(const item of D.core.steps.filter(x=>x.pillar==='saude'&&!x.done&&x.due===t).sort((a,b)=>(b.time||'').localeCompare(a.time||''))){
  A.unshift({lv:'warn',p:'saude',txt:item.text,summary:{action:'care-edit',id:item.id,title:item.text,detail:'Consultas, exames e cuidados',value:item.time||'Hoje',caption:item.time?'Hoje':''}})
 }
 return A.sort((a,b)=>Number(b.lv==='crit')-Number(a.lv==='crit'))
}
VIEWS['visao-geral']=()=>{const t=today(),dt=ui.date,isT=dt===t,d=dayGet(dt)||{h:{}},A=todayNotices(alerts());
 const hs=todayHabits(dt),done=hs.filter(h=>habitDone(h,dt)).length,left=hs.length-done,C=f1(2*Math.PI*15),pct=hs.length?done/hs.length:0;
 const hero=greetingTitle();
 const statusTxt=hs.length===0?'Nenhum hábito programado para este dia.':left===0?(isT?'Todos os hábitos de hoje foram registrados.':'Todos os hábitos deste dia foram registrados.'):(left===1?'falta 1 hábito para fechar o dia.':`faltam ${left} hábitos para fechar o dia.`);
 const cb=currentBook(),pl=readingPlan(cb);
 const closed=hs.length>0&&done===hs.length;
 const ringPill=`<div class="pv-ring-pill" role="status"><svg class="w-8 h-8" width="34" height="34" viewBox="0 0 38 38" aria-hidden="true"><circle cx="19" cy="19" r="15" fill="none" stroke="var(--soft-2)" stroke-width="3.5"/><circle class="ring-v" data-motion="anel:${dt}" style="stroke-dashoffset:${f1(C*(1-pct))}px;opacity:${pct>0?1:0}" cx="19" cy="19" r="15" fill="none" stroke="var(--acc)" stroke-width="3.5" stroke-dasharray="${C} ${C}" stroke-linecap="round" transform="rotate(-90 19 19)"/>${closed?'<path class="ring-ok" d="M13 19.5l4 4 8-9" fill="none" stroke="var(--acc)" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>':''}</svg><div class="pv-rp-t"><b>${figure('dia:'+dt,done)} de ${hs.length} hábitos</b><span>${hs.length===0?'Sem hábitos previstos':closed?'Dia fechado':isT?'Progresso de hoje':'Progresso do dia'}</span></div></div>`;
 const urg=A.filter(a=>a.lv==='crit').length,reminders=A.every(a=>a.lv==='info'),alShown=ui.allAlerts?A:A.slice(0,4);
 const alC=`<section class="pv-card"><div class="pv-card-h"><h2>Precisa de atenção</h2>${urg>0?`<span class="pv-badge crit">${urg} ${urg===1?'urgente':'urgentes'}</span>`:A.length?`<span class="pv-badge ${reminders?'info':'warn'}">${reminders?plu(A.length,'lembrete','lembretes'):plu(A.length,'aviso','avisos')}</span>`:`<span class="pv-badge ok">Tudo em dia</span>`}</div>
  ${alShown.length?`<div class="pv-alert-list">${alShown.map(todayAlertRow).join('')}</div>${A.length>4?`<button type="button" class="linkish sm" data-act="all-alerts" aria-expanded="${ui.allAlerts?'true':'false'}">${ui.allAlerts?'Mostrar menos':`Ver todos os ${A.length} avisos`}</button>`:''}`
   :`<p class="empty" style="font-size:0.8125rem">Nenhuma pendência urgente ou atrasada nos seus registros.</p>`}</section>`;
 return `<div class="pv-page"><header class="pv-head hoje-banner"><svg class="banner-mark" viewBox="30 70 196 106" aria-hidden="true"><use href="#pv-sun"/></svg><div class="pv-head-l"><div class="pv-head-row"><h1>${esc(hero)}!</h1><div class="hoje-controls"><div class="pv-nav-grp"><button type="button" data-act="day" data-d="-1" aria-label="Dia anterior">${CHL}</button><button type="button" data-act="day" data-d="1" ${isT?'disabled':''} aria-label="Próximo dia">${CHR}</button></div>${isT?'':'<button type="button" class="btn-clean sm" data-act="day" data-d="0">Voltar para hoje</button>'}</div></div><p class="pv-head-sub" aria-live="polite">Hoje é ${esc(dayTitle(t))}. ${isT?'':`<strong>Registros de ${esc(dayTitle(dt))}${dt.slice(0,4)===t.slice(0,4)?'':' de '+dt.slice(0,4)}</strong> `}${esc(capFirst(statusTxt))}</p></div>${ringPill}</header>
  <div class="pv-grid-12 hoje-grid"><div class="pv-col">${sleepCardHoje(dt,d)}${moodCardHoje(dt,d)}${habitsCardHoje(dt,d,hs)}</div><div class="pv-col">${alC}<div class="hoje-picks">${todayReading(cb,pl,isT)}${todayMovie(t)}</div>${weekCard(dt,checkinHabits())}</div></div></div>`};
function monthPlan(wk){
 const dates=monthDays(panelMonth()),study=sum(wk.map(dayMin)),work=sum(wk.map(dayHours));
 const sm=studyH()?.per==='dia'?dailyPlan(studyH(),dates):Math.round(weekGoalMin()*dates.length/7);
 const wh=workH()?.per==='dia'?dailyPlan(workH(),dates):weekExpected()*dates.length/7;
 const rows=[['Estudos',hmMin(study),sm?hmMin(sm):'Sem meta'],['Trabalho',fmtH(work),wh?fmtH(wh):'Sem meta']];
 const tasks=D.core.steps.filter(s=>!s.done&&['estudos','trabalho'].includes(s.pillar)&&s.due&&s.due<=wk.at(-1));
 return `<section class="pv-card"><h2>Planejado e realizado no mês</h2><div class="compare month-plan">
  <table aria-label="Planejado e realizado no mês">
   <thead><tr><th scope="col">Área</th><th scope="col">Meta estimada</th><th scope="col">Feito</th></tr></thead>
   <tbody>${rows.map(([name,actual,target])=>`<tr>
    <th scope="row">${name}</th>
    <td><span aria-hidden="true">Meta estimada</span>${target}</td>
    <td><span aria-hidden="true">Feito</span><strong>${actual}</strong></td>
   </tr>`).join('')}</tbody>
  </table></div>
 ${tasks.length?`<details class="page-log"><summary>Pendências até ${fmtDate(wk.at(-1))} · ${tasks.length}</summary><form data-form="month-move" data-until="${wk.at(-1)}">${tasks.map(s=>`<label class="review-line"><input type="checkbox" name="tasks" value="${esc(s.id)}"><span>${esc(s.text)} · ${pName(s.pillar)} · ${fmtDate(s.due)}</span></label>`).join('')}<button class="btn sm" type="submit">Mover para ${monthName(addMonths(panelMonth(),1))}</button></form></details>`:''}</section>`
}
VIEWS.semana=()=>{const S=D.core.settings,rd=refDay(),ws=panelMonth(),wk=monthDays(ws).filter(d=>d<=rd),R=D.core.reviews[ws]||{},AH=activeHabits();
 const tr=habit('treino'),trCnt=tr&&!tr.off?wk.filter(d=>habitDone(tr,d)).length:null;
 const slRows=wk.map(d=>({dt:d,h:sleepH(dayGet(d))})),slRecs=slRows.filter(x=>x.h!=null),slAvg=slRecs.length?avg(slRecs.map(x=>x.h)):null;
 const pgH=habit('paginas'),pgDays=pgH&&!pgH.off?wk.filter(d=>hasHabitRec(pgH,d)):[],pgSum=pgDays.reduce((s,d)=>s+hval(pgH,d),0);
 const monthDates=wk,md14=monthDates.map(d=>{const q=dayGet(d);return{dt:d,m:q&&q.mood?+q.mood:null}}),md7=wk.map(d=>(dayGet(d)||{}).mood).filter(Boolean),mdAvg=md7.length?avg(md7):null;
 const mdDom=mdAvg!=null?MOODS[clamp(Math.round(mdAvg),1,5)]:'—',md14Recs=md14.filter(x=>x.m!=null).length;
 const kpi=`<section class="pv-card"><div class="pv-kpi4">
  <div><div class="k-l">Treinos</div><div class="k-v">${trCnt!=null?trCnt:'—'}</div><div class="k-s" style="color:${trCnt>0?'var(--ok)':'var(--muted)'}">${trCnt>0?'no mês':'sem treinos registrados'}</div></div>
  <div><div class="k-l">Sono médio</div><div class="k-v">${slAvg!=null?hm(slAvg):'—'}</div><div class="k-s">${slRecs.length?`${slRecs.length}/${wk.length} noites registradas`:'sem registros'}</div></div>
  <div><div class="k-l">Páginas lidas</div><div class="k-v">${pgDays.length?num(pgSum):'—'}</div><div class="k-s">${pgDays.length?`em ${plu(pgDays.length,'dia','dias')}`:'sem registros'}</div></div>
  <div><div class="k-l">Humor médio</div><div class="k-v">${mdDom}</div><div class="k-s">${mdAvg!=null?`média ${num(mdAvg)} de 5`:'sem registros de humor'}</div></div>
 </div></section>`;
 const previous=Object.entries(D.core.reviews).filter(([d,v])=>wk.includes(d)&&v&&(v.good||v.adjust)).sort();
 const revC=`<section class="pv-card rev-fill"><div class="pv-card-h"><h2>Revisão do mês</h2><small class="saved">${CHECK}Salvo automaticamente</small></div>
  <div class="rev-fields">
   <label class="fld"><span class="lbl">O que funcionou bem neste mês?</span><textarea class="in-clean" rows="3" id="p-rev-good" data-path="core.reviews.${ws}.good" placeholder="Registre conquistas e o que ajudou sua rotina...">${esc(R.good||'')}</textarea></label>
   <label class="fld"><span class="lbl">O que vou ajustar no próximo mês?</span><textarea class="in-clean" rows="3" id="p-rev-adj" data-path="core.reviews.${ws}.adjust" placeholder="Ex.: quero treinar 3 vezes por semana e ler 20 páginas por dia">${esc(R.adjust||'')}</textarea></label>
  </div><div id="rev-sug">${sugHTML(R.adjust||'')}</div>${previous.length?`<details class="page-log"><summary>Revisões semanais anteriores</summary>${previous.map(([d,v])=>`<h3>Semana de ${fmtDate(d)}</h3><p>${esc(v.good||"")}</p><p>${esc(v.adjust||"")}</p>`).join("")}</details>`:""}</section>`;
 const constC=`<section class="pv-card"><div class="pv-card-h"><h2>Constância do mês</h2><span style="font-size:0.75rem;color:var(--muted)">${fmtDate(wk[0])} a ${fmtDate(wk.at(-1))}</span></div>
  ${AH.length?`<div class="div-clean weekly-consistency">${AH.map(h=>{const planned=wk.filter(d=>scheduled(h,d)),dn=planned.filter(d=>habitDone(h,d)).length,gl=+h.goal?`${num(h.goal)}${h.per==='semana'?'x/sem':h.unit?' '+h.unit:''}`:scheduleLabel(h);
   return `<div class="div-row"><div style="min-width:0"><div style="font-size:0.84375rem;font-weight:500;color:var(--ink)">${habitName(h)}</div><div style="font-size:0.75rem;color:var(--muted)">${esc(pName(h.pillar)||'Rotina')} · meta ${esc(gl)}</div></div>
    <div class="month-progress"><progress max="${planned.length||1}" value="${dn}" aria-label="${esc(h.name)}"></progress><span>${dn}/${planned.length}</span></div></div>`}).join('')}</div>`
   :'<p class="empty">Nenhum hábito ativo configurado.</p>'}</section>`;
 const sleepC=`<section class="pv-card" tabindex="0" aria-label="Sono por noite"><div class="pv-card-h"><h2>Sono por noite</h2><span style="font-size:0.75rem;color:var(--muted)">Meta: ${hm(+S.sleepGoal||7)} por noite</span></div>
  <div style="display:flex;flex-direction:column;gap:10px">${slRows.map(x=>{const has=x.h!=null,pct=has?Math.min(100,Math.round(x.h/9*100)):0,col=!has?'var(--soft)':x.h<+S.sleepMin?'var(--crit)':x.h>=+S.sleepGoal?'var(--acc)':'var(--acc-mid)';
   return `<div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) max-content;gap:10px;align-items:center;font-size:0.75rem"><span style="color:var(--muted)">${esc(wdShort(x.dt))} ${x.dt.slice(8)}</span><div style="height:8px;border-radius:999px;background:var(--soft);overflow:hidden"><div style="height:100%;border-radius:999px;width:${pct}%;background:${col}"></div></div><span style="text-align:right;font-weight:550;font-variant-numeric:tabular-nums;color:${has?'var(--ink)':'var(--muted)'}">${has?hm(x.h):'—'}</span></div>`}).join('')}</div></section>`;
 const mood14C=`<section class="pv-card month-mood"><div class="pv-card-h"><h2>Humor por dia</h2><span style="font-size:0.75rem;color:var(--muted)">${md14Recs}/${wk.length} dias registrados</span></div>
  <div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:8px">${md14.map(x=>x.m==null?`<button type="button" data-act="pick-day" data-date="${x.dt}" style="border:0;border-radius:12px;padding:8px 0;background:var(--soft);color:var(--muted);display:flex;flex-direction:column;align-items:center;gap:4px;font-size:0.75rem" title="${esc(fmtDate(x.dt))}: sem registro de humor"><span class="mood-day-icon" aria-hidden="true">—</span><span>${x.dt.slice(8)}</span></button>`
   :`<button type="button" data-act="pick-day" data-date="${x.dt}" style="border:0;border-radius:12px;padding:8px 0;background:${x.m>=4?'var(--acc-soft)':'var(--soft)'};color:${x.m>=4?'var(--acc)':'var(--ink-2)'};display:flex;flex-direction:column;align-items:center;gap:4px;font-size:0.75rem" title="${esc(fmtDate(x.dt))}: ${MOODS[x.m]}"><span class="mood-day-icon">${face(x.m)}</span><span>${x.dt.slice(8)}</span></button>`).join('')}</div></section>`;
 return `<div class="pv-page"><header class="pv-head"><h1>Mês</h1>${calendarHeader("panel",ws)}</header>${kpi}${yearWall()}${monthPlan(wk)}${constC}<div class="pv-grid-12"><div class="pv-col">${mood14C}${revC}</div><div class="pv-col month-sleep">${sleepC}</div></div></div>`};

/* ---------- peças compartilhadas pelas páginas dos pilares ---------- */
// Na aba Estudos os quadradinhos são botões: dá para marcar um dia que passou. Só os últimos 7 entram na ordem do Tab.
const strip=(h,n=28,act=false)=>{const t=today(),ds=lastDays(n),lbl=`${esc(h.name)}: ${ds.filter(d=>hval(h,d)).length} de ${n} dias`;
 if(!act)return `<div class="strip" style="--c:${n/2}" role="img" aria-label="${lbl}">${ds.map(d=>`<i class="${hval(h,d)?'on':''}${d===t?' t':''}" data-tip="${esc(wdName(d)+': '+(hval(h,d)?'feito':scheduled(h,d)?'não feito':'descanso'))}"></i>`).join('')}</div>`;
 return `<div class="strip act" style="--c:${n/2}" role="group" aria-label="${lbl}">${ds.map((d,i)=>{const on=!!hval(h,d),rest=!on&&!scheduled(h,d);return `<button ${rest?'disabled':''} type="button" class="${on?'on':''}${d===t?' t':''}" data-act="toggle-habit" data-h="${h.id}" data-date="${d}" aria-pressed="${on}" aria-label="${esc(wdName(d))}" ${i<n-7?'tabindex="-1"':''} data-tip="${esc(wdName(d)+': '+(on?'feito. Clique para desmarcar':rest?'descanso':'não feito. Clique para marcar'))}"></button>`}).join('')}</div>`};
const ring=(pct,sz=56,sw=6)=>{const r=(sz-sw)/2,C=2*Math.PI*r;return `<svg class="pring" viewBox="0 0 ${sz} ${sz}" width="${sz}" height="${sz}" aria-hidden="true"><circle cx="${sz/2}" cy="${sz/2}" r="${r}" fill="none" stroke="var(--raised)" stroke-width="${sw}"/>${pct>0?`<circle class="pring-v" cx="${sz/2}" cy="${sz/2}" r="${r}" fill="none" stroke="var(--tone,var(--acc))" stroke-width="${sw}" stroke-dasharray="${f1(C*clamp(pct,0,1))} ${f1(C)}" stroke-linecap="round" transform="rotate(-90 ${sz/2} ${sz/2})"/>`:''}</svg>`};
const wkLetters=['S','T','Q','Q','S','S','D'];

/* ---------- Estudos: o que estudar hoje, tempo, provas, revisões, matérias, desempenho e cursos ---------- */
const SES_K=[['teoria','Teoria'],['questoes','Questões'],['revisao','Revisão'],['aula','Aula'],['leitura','Leitura ou fichamento'],['escrita','Escrita'],['redacao','Redação'],['simulado','Simulado'],['pratica','Prática de idioma']];
const sesK=k=>(SES_K.find(x=>x[0]===k)||[0,'Estudo'])[1];
const EX_K=[['prova','Prova'],['simulado','Simulado'],['redacao','Redação'],['trabalho','Trabalho'],['seminario','Seminário'],['entrega','Entrega'],['orientacao','Reunião de orientação'],['qualificacao','Qualificação ou defesa']];
const exK=k=>(EX_K.find(x=>x[0]===k)||[0,'Data'])[1];
const exGraded=k=>k!=='orientacao'&&k!=='entrega';
const CK=[['curso','Curso'],['faculdade','Faculdade'],['pos','Pós-graduação'],['idioma','Idioma'],['preparatorio','Preparação para prova']];
const cK=k=>(CK.find(x=>x[0]===k)||CK[0])[1];
const LVL={facil:['Fácil',.8],media:['Média',1],dificil:['Difícil',1.3]};
const GAP_L={1:'revisão de 1 dia',7:'revisão de 7 dias',30:'revisão de 30 dias',erros:'refazer os erros'};
// "50", "1h30", "1:30", "2h", "45 min" e "1,5h" viram minutos.
function parseDur(v){const s=normTxt(v).replace(/\s+/g,'').replace(',','.');if(!s)return 0;let m;
 if((m=s.match(/^(\d+(?:\.\d+)?)h(?:(\d{1,2})(?:m|min)?)?$/)))return Math.round(+m[1]*60+(+m[2]||0));
 if((m=s.match(/^(\d{1,2}):(\d{2})$/)))return +m[1]*60+ +m[2];
 if((m=s.match(/^(\d+(?:\.\d+)?)(?:m|min|minutos?)?$/)))return Math.round(+m[1]);return NaN}
const fmtDateY=s=>s?fmtDate(s)+(s.slice(0,4)===today().slice(0,4)?'':' de '+s.slice(0,4)):'';
const fmtFull=s=>wdName(s)+(s.slice(0,4)===today().slice(0,4)?'':' de '+s.slice(0,4));
const whenTxt=n=>n===0?'hoje':n===1?'amanhã':n===-1?'ontem':n>0?`em ${n} dias`:`há ${-n} dias`;
const byDate=(a,b)=>a.date<b.date?-1:a.date>b.date?1:0;
const subj=id=>byId(D.edu.subjects,id);
const ofName=x=>{const s=x.subject&&subj(x.subject),c=x.course&&byId(D.edu.courses,x.course);return s?s.name:c?(c.title||cK(c.kind)):''};
const ofVal=x=>x.subject?'s:'+x.subject:x.course?'c:'+x.course:'';
const ofSet=(o,v)=>{o.subject=/^s:/.test(v||'')?v.slice(2):'';o.course=/^c:/.test(v||'')?v.slice(2):''};
const ofOpts=keep=>[['','Nenhuma'],...D.edu.subjects.filter(x=>!x.off||'s:'+x.id===keep).map(x=>['s:'+x.id,x.name||'Matéria sem nome']),...D.edu.courses.filter(c=>c.status!=='concluido'||'c:'+c.id===keep).map(c=>['c:'+c.id,cK(c.kind)+': '+(c.title||'sem nome')])];
const studyH=()=>habit('estudo');
function ensureStudyHabit(){let h=studyH();if(!h){h={id:'estudo',name:'Tempo estudando',type:'num',unit:'min',pillar:'estudos',goal:0,per:'dia',created:today()};D.core.habits.push(h);touch('core')}return h}
// Minutos do dia: o hábito "Tempo estudando" guarda o total (check-in e registros feitos aqui); os registros valem como mínimo.
const dayMin=d=>hval(studyH()||{id:'estudo'},d);
// Sem dias personalizados, Trabalho mantém a meta em dias úteis.
function plannedTimeDay(h,d){
 if(!h)return isWorkday(d);
 if(h.id==='trabalho-h'&&!scheduleAt(h,d))return isWorkday(d);
 return scheduled(h,d);
}
function dailyPlan(h,dates=weekDays()){
 return (+h.goal||0)*dates.filter(d=>plannedTimeDay(h,d)).length;
}
const workFrequency=h=>h?.weekdays?'por dia programado':'por dia útil';
function weekGoalMin(h=studyH()){if(!h||!+h.goal)return 0;return h.per==='dia'?dailyPlan(h):h.per==='semana'?+h.goal:Math.round(+h.goal/PER[h.per].d*7)}
const elapsedMin=tm=>Math.max(0,Math.round((Date.now()-(+tm.start||Date.now()))/60000));
// Expediente com pausas: o tempo parado não conta como trabalho.
const wPauseMin=tm=>Math.max(0,Math.round(((+tm.paused||0)+(tm.pauseAt?Math.max(0,Date.now()-tm.pauseAt):0))/60000));
const wWorkMin=tm=>Math.max(0,Math.round(((tm.pauseAt||Date.now())-(+tm.start||Date.now())-(+tm.paused||0))/60000));
// Minutos de pausa informados num lançamento ("45", "1h", "1h30"); vazio é zero, inválido é NaN.
const brkMin=v=>String(v??'').trim()===''?0:parseDur(v);
const entryRngMin=e=>e.start&&e.end&&normHM(e.start)===e.start&&normHM(e.end)===e.end?hmDiff(e.start,e.end)-(+e.brk||0):null;
// Ciclo de estudos: a meta da semana é dividida entre as matérias pelo peso e pela dificuldade; a próxima da vez é a mais atrasada.
function cycle(){const subs=D.edu.subjects.filter(s=>!s.off),ws=weekStart(today()),we=addDays(ws,6),T=weekGoalMin(),done={},last={};
 for(const s of D.edu.sessions){if(!s.subject)continue;if(s.date>=ws&&s.date<=we)done[s.subject]=(done[s.subject]||0)+(+s.min||0);if(!last[s.subject]||s.date>last[s.subject])last[s.subject]=s.date}
 const w=s=>clamp(+s.weight||1,1,5)*(LVL[s.level]||LVL.media)[1];
 const fixed=sum(subs.filter(s=>+s.weekly>0).map(s=>+s.weekly*60)),autoS=subs.filter(s=>!(+s.weekly>0)),W=sum(autoS.map(w)),rest=Math.max(0,T-fixed);
 const rows=subs.map(s=>{const tgt=+s.weekly>0?Math.round(+s.weekly*60):(W&&rest?Math.max(15,Math.round(rest*w(s)/W/5)*5):0),d=done[s.id]||0;return{s,tgt,done:d,gap:tgt-d,last:last[s.id]||''}});
 const behind=rows.filter(r=>r.tgt&&r.gap>0).sort((a,b)=>b.gap/b.tgt-a.gap/a.tgt||b.gap-a.gap);
 const next=behind[0]||rows.slice().sort((a,b)=>(a.last<b.last?-1:a.last>b.last?1:w(b.s)-w(a.s)))[0]||null;
 return{rows,next,allMet:rows.some(r=>r.tgt)&&!behind.length}}
function accBy(days=30){const a=addDays(today(),1-days),m={};for(const s of D.edu.sessions)if(+s.q>0&&s.date>=a){const k=s.subject||'';m[k]=m[k]||{q:0,ok:0};m[k].q+=+s.q;m[k].ok+=Math.min(+s.ok||0,+s.q)}return m}
const graded=()=>D.edu.exams.filter(x=>x.score!==''&&x.score!=null&&isFinite(+x.score)&&isFinite(+x.max)&&+x.max>0&&+x.score>=0&&+x.score<=+x.max);
const courseMin=c=>sum(D.edu.sessions.filter(s=>s.course===c.id||(s.subject&&(subj(s.subject)||{}).course===c.id)).map(s=>+s.min||0));
function mainExam(){const t=today(),up=D.edu.exams.filter(x=>x.date&&x.date>=t);return up.filter(x=>x.main).sort(byDate)[0]||up.filter(x=>x.kind==='prova'||x.kind==='qualificacao').sort(byDate)[0]||null}
const revDue=()=>D.edu.reviews.filter(r=>!r.done&&r.due<=today()).sort((a,b)=>a.due<b.due?-1:a.due>b.due?1:0);
const swRow=(k,label,sub)=>`<div class="swrow"><span><b>${esc(label)}</b>${sub?`<small>${esc(sub)}</small>`:''}</span><button type="button" class="sw ${ui.draft[k]?'on':''}" data-act="draft-flag" data-k="${k}" aria-pressed="${!!ui.draft[k]}" aria-label="${esc(label)}"></button></div>`;
const darea=(k,rows,ph)=>`<textarea id="d-${k}" class="in" rows="${rows}" placeholder="${esc(ph||'')}" data-draft="${k}">${esc(ui.draft[k]??'')}</textarea>`;

function examCountdown(){const x=mainExam();if(!x)return'';const n=daysBetween(today(),x.date);
 return `<button type="button" class="cdown" data-act="edit-exam" data-id="${x.id}"><b>${n===0?'Hoje':n===1?'Amanhã':n+' dias'}</b><span>${n>1?'para ':''}${esc(x.title||exK(x.kind))}<small>${esc(fmtFull(x.date))}</small></span></button>`}

function nowCard(cy){const t=today(),due=revDue(),exs=D.edu.exams.filter(x=>x.date===t),st=D.core.steps.filter(s=>s.pillar==='estudos'&&!s.done&&s.due&&s.due<=t),tmr=D.edu.reviews.filter(r=>!r.done&&r.due===addDays(t,1)).length,tm=D.edu.timer;
 let next;
 if(cy.next){const r=cy.next,s=r.s,why=r.tgt?(r.gap>0?`faltam ${hmMin(r.gap)} da meta da semana`:'a meta da semana desta matéria já foi cumprida'):r.last?`o último estudo foi ${whenTxt(daysBetween(t,r.last))}`:'ainda não há estudo registrado';
  next=`<div class="nx" style="${tone(toneIdx(D.edu.subjects,s.id))}"><div class="nx-b"><button type="button" class="linkish nx-n" data-act="edit-subject" data-id="${s.id}"><i class="tdot" aria-hidden="true"></i>${esc(s.name||'Matéria sem nome')}</button><p class="nx-s">${cy.allMet?'Todas as matérias cumpriram a meta da semana. Esta é a que você estudou há mais tempo.':'É a próxima da vez: '+why+'.'}${s.last?` Parei em: ${esc(s.last)}.`:''}</p></div>${tm?'':`<button type="button" class="btn primary" data-act="add-session" data-s="${s.id}">Registrar estudo</button>`}</div>`}
 else next=`<div class="nx nx-empty"><p class="nx-s">Cadastre suas matérias, as disciplinas do semestre ou os temas da pesquisa. Com elas o painel indica qual estudar agora e de onde você parou.</p><button type="button" class="btn sm" data-act="add-subject">Nova matéria</button></div>`;
 const exRow=x=>`<li class="stp now-ex"><span class="now-badge" aria-hidden="true">${svgI('M5 5h14v15H5zM5 9h14M9 3v4M15 3v4')}</span><span class="stp-t"><button type="button" class="linkish" data-act="edit-exam" data-id="${x.id}">${esc(x.title||exK(x.kind))}</button><small>${esc(exK(x.kind))} hoje${ofName(x)?', '+esc(ofName(x)):''}</small></span><span></span><span></span></li>`;
 const rvRow=r=>{const late=r.due<t,s=subj(r.subject);return `<li class="stp"><button type="button" class="chk" data-act="rev-done" data-id="${r.id}" aria-label="Revisão feita: ${esc(r.topic)}"></button><span class="stp-t">${esc(r.topic)}<small>${esc([s?s.name:'',GAP_L[r.gap]||'revisão'].filter(Boolean).join(', '))}</small></span><span class="due ${late?'late':''}">${late?'atrasada, '+fmtDate(r.due):'hoje'}</span><button type="button" class="ib sm ghost" data-act="rev-del" data-id="${r.id}" aria-label="Remover revisão: ${esc(r.topic)}">${XI}</button></li>`};
 const stRow=s=>`<li class="stp"><button type="button" class="chk" data-act="toggle-step" data-id="${s.id}" aria-label="Concluir: ${esc(s.text)}"></button><span class="stp-t">${esc(s.text)}<small>tarefa</small></span><span class="due ${s.due<t?'late':''}">${s.due<t?'atrasado, '+fmtDate(s.due):'hoje'}</span><span></span></li>`;
 const n=exs.length+due.length+st.length,MAX=6,rows=[...exs.map(exRow),...due.map(rvRow),...st.map(stRow)];
 const list=n?`<ul class="list now-l">${rows.slice(0,ui.nowAll?99:MAX).join('')}</ul>${n>MAX&&!ui.nowAll?`<button type="button" class="linkish sm" data-act="now-all">Ver mais ${n-MAX}</button>`:''}${tmr?`<p class="formula">Amanhã: ${plu(tmr,'revisão','revisões')}.</p>`:''}`:`<p class="empty sm">Nenhuma revisão ou tarefa para hoje.${tmr?` Amanhã: ${plu(tmr,'revisão','revisões')}.`:''}</p>`;
 return card('Para estudar hoje',next+`<div class="now-h"><h3 id="study-tasks">Revisões e tarefas</h3>${n?`<span class="soft">${n}</span>`:''}</div>`+list,{cls:'now-card'})}

function timeCard(){const h=studyH(),wk=weekDays(),mins=wk.map(dayMin),tot=sum(mins),G=weekGoalMin(),dg=h&&h.per==='dia'?+h.goal||0:0,tm=D.edu.timer,t=today();
 const tsub=tm&&tm.subject&&subj(tm.subject);
 const run=tm?`<div class="timer" role="status"><span class="timer-t"><span class="live" aria-hidden="true"></span>Estudando${tsub?' '+esc(tsub.name):''} há <b data-timer="${+tm.start}">${hmMin(elapsedMin(tm))}</b></span><span class="timer-a"><button type="button" class="btn sm primary" data-act="timer-stop">Parar e registrar</button><button type="button" class="btn sm" data-act="timer-cancel">Descartar</button></span></div>`:'';
 const hero=`<div class="hero-n"><b>${hmMin(tot)}</b><span>${G?`de ${hmMin(G)} nesta semana, ${tot>=G?'meta cumprida':'faltam '+hmMin(G-tot)}`:'estudados nesta semana'}</span></div>${G?`<div class="meter t-meter"><i style="width:${Math.round(clamp(tot/G,0,1)*100)}%"></i></div>`:''}`;
 const ge=ui.goalEdit?`<form class="goalf" data-form="study-goal"><label class="fld"><span class="lbl">Meta de estudo, em horas</span><input class="in" name="h" id="sg-h" inputmode="decimal" value="${h&&+h.goal?esc(num(+h.goal/60)):''}" placeholder="Ex.: 1,5" required></label><label class="fld"><span class="lbl">Frequência</span><select class="in" name="per" id="sg-per"><option value="dia" ${!h||h.per!=='semana'?'selected':''}>por dia</option><option value="semana" ${h&&h.per==='semana'?'selected':''}>por semana</option></select></label><span class="goalf-a"><button class="btn sm primary" type="submit">Salvar meta</button><button type="button" class="btn sm" data-act="study-goal">Cancelar</button></span></form>`:'';
 const acts=`<div class="t-acts"><button type="button" class="btn primary" data-act="add-session">Registrar estudo</button>${tm?'':`<button type="button" class="btn" data-act="timer-start">Usar cronômetro</button>`}${ui.goalEdit?'':`<button type="button" class="linkish sm" data-act="study-goal">${G?'Mudar a meta':'Definir uma meta de tempo'}</button>`}</div>`;
 const off=h&&h.off?`<p class="formula">O hábito “Tempo estudando” está pausado, então este tempo não aparece no check-in de Hoje. <button type="button" class="linkish sm" data-act="habit-onoff" data-id="estudo">Mostrar no check-in</button></p>`:'';
 const rec=D.edu.sessions.slice().sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:0).slice(0,4);
 const recH=rec.length?`<div class="now-h"><h3>Últimos registros</h3></div><ul class="ses">${rec.map(s=>{const of=ofName(s),qq=+s.q?`${num(s.ok||0)} de ${num(s.q)} questões`:'',ww=+s.words?num(s.words)+' palavras':'';return `<li><span class="ses-d">${s.date===t?'hoje':s.date===addDays(t,-1)?'ontem':esc(fmtDate(s.date))}</span><span class="ses-b">${esc(sesK(s.kind))}${of?', '+esc(of):''}${s.topic||qq||ww?`<small>${esc([s.topic,qq,ww].filter(Boolean).join(', '))}</small>`:''}</span><span class="ses-m">${hmMin(+s.min||0)}</span><button type="button" class="ib sm ghost" data-act="del-session" data-id="${s.id}" aria-label="Apagar o registro de ${esc(fmtDate(s.date))}">${XI}</button></li>`}).join('')}</ul>`:'';
 const chart=colChart({tn:h?hTone(h):'',vals:mins,labels:wkLetters,tips:wk.map((d,i)=>wdName(d)+': '+hmMin(mins[i])),goal:dg,goalLabel:'',fmt:v=>v?hm(v/60):'0',mins:true,h:120,aria:'Minutos de estudo por dia nesta semana'});
 return card('Tempo de estudo',run+hero+chart+acts+ge+off+recH,{cls:'time-card'})}

function agendaCard(){const t=today(),ev=[];
 for(const x of D.edu.exams){if(!x.date)continue;if(x.date>=t)ev.push({d:x.date,x})}
 for(const c of D.edu.courses){if(c.deadline&&c.status!=='concluido'&&c.deadline>=addDays(t,-30))ev.push({d:c.deadline,c,txt:`Prazo para concluir “${c.title||cK(c.kind)}”`});
  if(c.validity&&c.validity>=addDays(t,-30)&&c.validity<=addDays(t,120))ev.push({d:c.validity,c,txt:`Certificado de “${c.title||cK(c.kind)}” vence`})}
 ev.sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:0);const MAX=8,show=ui.agAll?ev:ev.slice(0,MAX),cy=today().slice(0,4);
 const row=e=>{const n=daysBetween(t,e.d),x=e.x,yr=e.d.slice(0,4)!==cy?' '+e.d.slice(2,4):'';
  const what=x?`<button type="button" class="linkish" data-act="edit-exam" data-id="${x.id}">${esc(x.title||exK(x.kind))}</button><small>${esc([exK(x.kind),ofName(x)].filter(Boolean).join(', '))}, ${esc(wdShort(e.d))}, ${e.pend?'sem nota lançada':whenTxt(n)}</small>`
   :`<button type="button" class="linkish" data-act="open-course" data-id="${e.c.id}">${esc(e.txt)}</button><small>${esc(wdShort(e.d))}, ${n<0?'venceu '+whenTxt(n):whenTxt(n)}</small>`;
  return `<li class="${e.pend?'':n<0?'late':n<=7?'soon':''}"><span class="tl-d"><b>${+e.d.slice(8)}</b>${MES[+e.d.slice(5,7)-1]}${yr}</span><span class="tl-b">${what}</span>${e.pend?`<button type="button" class="btn sm" data-act="edit-exam" data-id="${x.id}">Lançar nota</button>`:'<span></span>'}</li>`};
 return card('Provas e entregas',ev.length?`<ol class="tl">${show.map(row).join('')}</ol>${ev.length>MAX&&!ui.agAll?`<button type="button" class="linkish sm" data-act="ag-all">Ver mais ${ev.length-MAX}</button>`:''}`:'<p class="empty">Nenhuma data marcada. Adicione provas, trabalhos, simulados, redações, entregas e reuniões de orientação para ver a contagem regressiva.</p>',{side:`<button type="button" class="btn sm" data-act="add-exam">Nova data</button>`})}

function subjectsCard(cy){const acc=accBy(30),G=graded(),G0=weekGoalMin(),multi=new Set(cy.rows.map(r=>r.s.course||'')).size>1;
 const row=r=>{const s=r.s,a=acc[s.id],c=s.course&&byId(D.edu.courses,s.course),gs=G.filter(x=>x.subject===s.id),mixed=new Set(gs.map(x=>+x.max)).size>1,av=gs.length?avg(gs.map(x=>mixed?100*+x.score/+x.max:+x.score)):null,abs=+s.absences||0,mx=+s.maxAbs||0;
  const x=a?`<b>${Math.round(a.ok/a.q*100)}%</b><small>de acertos</small>`:av!=null?`<b class="${!mixed&&s.minGrade!==''&&s.minGrade!=null&&av<+s.minGrade?'crit':''}">${num(av)}${mixed?'%':''}</b><small>${mixed?'média normalizada':('média de '+num(gs[0].max))}${s.minGrade!==''&&s.minGrade!=null?(mixed?'; mínimo cadastrado: ':', mínimo ')+num(s.minGrade):''}</small>`:'';
  return `<li class="sj" style="${tone(toneIdx(D.edu.subjects,s.id))}"><button type="button" class="linkish sj-n" data-act="edit-subject" data-id="${s.id}"><i class="tdot" aria-hidden="true"></i><span>${esc(s.name||'Matéria sem nome')}<small>${esc([c&&multi?(c.title||cK(c.kind)):'',`peso ${clamp(+s.weight||1,1,5)}`,(LVL[s.level]||LVL.media)[0].toLowerCase()].filter(Boolean).join(', '))}</small>${s.last?`<span class="sj-last">Parei em: ${esc(s.last)}</span>`:''}</span></button>
   <div class="sj-w"><div class="meter"><i style="width:${r.tgt?Math.round(clamp(r.done/r.tgt,0,1)*100):0}%"></i></div><small>${hmMin(r.done)}${r.tgt?' de '+hmMin(r.tgt):''} nesta semana</small></div>
   <div class="sj-x">${x}</div>
   <div class="sj-a">${mx?`<small class="${abs>=mx?'crit':abs>=mx*.75?'warn':''}">${num(abs)} de ${num(mx)} faltas</small><button type="button" class="ib sm" data-act="abs-add" data-id="${s.id}" aria-label="Registrar uma falta em ${esc(s.name)}">+</button>`:''}</div></li>`};
 const note=cy.rows.length&&!G0&&cy.rows.some(r=>!(+r.s.weekly>0))?`<p class="card-note">Defina uma meta de tempo em “Tempo de estudo” para o painel dividir a semana entre as matérias pelo peso e pela dificuldade.</p>`:'';
 return card('Matérias',cy.rows.length?note+`<ul class="sjs">${cy.rows.map(row).join('')}</ul>`:'<p class="empty">Nenhuma matéria ainda. Cadastre as matérias do edital, as disciplinas do semestre ou os temas da pesquisa. Cada uma tem peso, dificuldade, horas na semana, faltas e notas.</p>',{side:`<button type="button" class="btn sm" data-act="add-subject">Nova matéria</button>`})}

function practiceCard(){const hs=activeHabits().filter(h=>h.pillar==='estudos'&&h.id!=='estudo'),t=today();
 const perStreak=h=>!h.weekdays&&h.per!=='dia'&&+h.goal>0&&!(h.per==='semana'&&+h.goal>=7&&h.type==='check');
 const appCard=h=>{const dn=!!hval(h,t),u=h.unit?' '+h.unit:'';let big,lbl,sub='';
  if(perStreak(h)){const n=periodStreak(h),[a,b]=periodRange(h.per),v=metricValue('habit:'+h.id,a,b),m=h.per==='mes';big=n;lbl=m?(n===1?'mês seguido na meta':'meses seguidos na meta'):(n===1?'semana seguida na meta':'semanas seguidas na meta');sub=`${num(v)}${h.type==='num'?u:''} de ${num(h.goal)}${h.type==='num'?u:''} ${m?'neste mês':h.per==='semana'?'nesta semana':PER[h.per].l}`}
  else{const st=streak(h);big=st;lbl=st===1?'dia seguido':'dias seguidos'}
  const ctl=!scheduled(h,t)&&!dn?'<span class="soft">Descanso hoje</span>':h.type==='check'?`<button type="button" class="tog ${dn?'on':''}" data-act="toggle-habit" data-h="${h.id}" data-date="${t}" aria-pressed="${dn}">${dn?CHECK+'Feito hoje':'Marcar hoje'}</button>`
   :`<span class="step sm"><button type="button" data-act="num-step" data-h="${h.id}" data-date="${t}" data-d="-1" aria-label="Diminuir: ${esc(h.name)}">−</button><label for="day-${h.id}"><input id="day-${h.id}" type="number" min="0" max="1000000" step="any" inputmode="decimal" value="${esc(hval(h,t)||'')}" placeholder="0" aria-label="${esc(h.name)} hoje${h.unit?' em '+esc(h.unit):''}" data-day="${t}" data-k="h.${h.id}"><em aria-hidden="true">${esc(h.unit||'')}</em></label><button type="button" data-act="num-step" data-h="${h.id}" data-date="${t}" data-d="1" aria-label="Aumentar: ${esc(h.name)}">+</button></span>`;
  return `<div class="appc" style="${hTone(h)}"><div class="appc-top"><div class="appc-l"><p class="appc-n">${habitName(h)}</p><p class="appc-s"><b>${big}</b>${lbl}</p>${sub?`<p class="appc-x">${esc(sub)}</p>`:''}</div>${ctl}</div>${strip(h,28,h.type==='check')}<button type="button" class="linkish sm" data-act="edit-habit" data-id="${h.id}">Editar, trocar o app ou pausar</button></div>`};
 return card('Práticas e apps',hs.length?`<div class="apps">${hs.map(appCard).join('')}</div>`:'<p class="empty">Acompanhe um app ou uma prática diária, como Duolingo, Anki, flashcards ou redação. Cada dia ou semana cumprida conta na sequência.</p>',{side:`<button type="button" class="btn sm" data-act="add-habit" data-p="estudos">Nova prática</button>`,note:hs.some(h=>h.type==='check')?'Clique em um quadradinho para marcar ou desmarcar um dia que passou.':''})}
// Sequência de períodos cumpridos (semanas ou meses), contando o atual só se já estiver cumprido.
function periodStreak(h){const g=+h.goal;if(!g)return 0;let[a,b]=periodRange(h.per),n=0;if(metricValue('habit:'+h.id,a,b)>=g)n++;let ref=addDays(a,-1);
 for(let i=0;i<520;i++){const[x,y]=periodRange(h.per,ref);if(h.created&&y<h.created)break;if(metricValue('habit:'+h.id,x,y)<g)break;n++;ref=addDays(x,-1)}return n}

function coursesCard(){const cs=D.edu.courses,t=today();
 const cCard=c=>{const dl=c.deadline&&c.status!=='concluido'?daysBetween(t,c.deadline):null,kl=cK(c.kind),org=String(c.org||'').trim(),lab=org&&!normTxt(org).includes(normTxt(kl))?kl+', '+org:org||kl,hrs=+c.hours||0,st=hrs?courseMin(c)/60:0,ns=D.edu.subjects.filter(s=>s.course===c.id).length;
  return `<button type="button" class="course" style="${tone(toneIdx(D.edu.courses,c.id))}" data-act="open-course" data-id="${c.id}"><span class="c-k"><i class="tdot" aria-hidden="true"></i>${esc(lab)}</span><h3>${esc(c.title||'Sem título')}</h3>
   ${dl!=null?`<span class="c-dl ${dl<0?'late':dl<=7?'soon':''}">${daysLeftTxt(dl)}, ${fmtDateY(c.deadline)}</span>`:''}
   ${hrs&&c.status!=='concluido'?`<span class="meter thin"><i style="width:${Math.round(clamp(st/hrs,0,1)*100)}%"></i></span><span class="c-dl">${num(f1(st))} de ${num(hrs)} h estudadas</span>`:''}
   ${c.status==='concluido'&&c.doneDate?`<span class="c-dl">concluído em ${fmtDateY(c.doneDate)}</span>`:''}${c.cert||c.goal||ns?`<span class="c-tags">${c.cert?pill('good','Certificado'):''}${ns?`<span class="item-s">${plu(ns,'matéria','matérias')}</span>`:''}${c.goal?`<span class="item-s">${esc(c.goal)}</span>`:''}</span>`:''}</button>`};
 const cols=[['Em andamento',cs.filter(c=>c.status==='andamento')],['Planejados',cs.filter(c=>c.status==='planejado'||!c.status)],['Concluídos',cs.filter(c=>c.status==='concluido').sort((a,b)=>(a.doneDate||'')<(b.doneDate||'')?1:-1)]].filter(c=>c[1].length);
 const certs=cs.filter(c=>c.cert);
 const body=cs.length?`<div class="kanban kc${cols.length}">${cols.map(([ti,l])=>`<div class="kcol"><p class="kcol-h">${ti}<span class="soft">${l.length}</span></p>${l.map(cCard).join('')}</div>`).join('')}</div>${certs.length?`<div class="now-h cert-h"><h3>Certificados</h3><span class="soft">${certs.length}</span></div><div class="certs">${certs.map(c=>`<button type="button" class="certc" data-act="open-course" data-id="${c.id}">${/^image\//.test(c.cert.type||'')?`<img src="${esc(aurl(c.cert.asset))}" alt="" loading="lazy">`:'<span class="pdf">PDF</span>'}<span>${esc(c.title||'Curso')}</span></button>`).join('')}</div>`:''}`
  :'<p class="empty">Adicione faculdades, pós-graduações, cursos livres e idiomas. Cada um guarda prazo, carga horária, matérias, anotações e certificado.</p>';
 return card('Cursos e faculdades',body,{side:`<button type="button" class="btn sm" data-act="add-course">Novo curso</button>`})}

VIEWS.estudos=()=>{const cy=cycle();
 return `<div class="pv-page">${pageHead('estudos','Provas, entregas e registros de estudo.',examCountdown())}
 <div class="pv-grid-12 ord-g"><div class="pv-col"><div class="ord-o" style="--o:1">${agendaCard()}</div><div class="ord-o" style="--o:2">${nowCard(cy)}</div><div class="ord-o" style="--o:4">${subjectsCard(cy)}</div><div class="ord-o" style="--o:6">${practiceCard()}</div><div class="ord-o" style="--o:7">${goalsBlock("estudos")}</div></div><div class="pv-col"><div class="ord-o" style="--o:3">${datedAgenda("exam")}</div><div class="ord-o" style="--o:5">${timeCard()}</div><div class="ord-o study-courses" style="--o:8">${coursesCard()}</div></div></div></div>`};


// O cronômetro atualiza só o número na tela, sem redesenhar a página.
setInterval(()=>{document.querySelectorAll('[data-timer]').forEach(el=>{const v=hmMin(Math.max(0,Math.round((Date.now()-+el.dataset.timer)/60000)));if(el.textContent!==v)el.textContent=v})},15000);

/* ---------- Trabalho: hoje, horas, prazos, quem você aguarda, projetos, números, metas e semana ---------- */
const REP=[['','Não repete'],['diaria','Todo dia'],['uteis','Todo dia útil'],['semanal','Toda semana'],['quinzenal','A cada 2 semanas'],['mensal','Todo mês']];
const repL=r=>(REP.find(x=>x[0]===r)||REP[0])[1];
// Mensal: mantém o dia original (day). Um dia 31 cai em 28/29 de fevereiro e volta ao 31 em março; o ajuste vale só para aquele mês.
function nextDue(d,r,day){const b=d||today();if(r==='diaria')return addDays(b,1);
 if(r==='uteis'){let x=addDays(b,1);while(!isWorkday(x))x=addDays(x,1);return x}
 if(r==='semanal')return addDays(b,7);if(r==='quinzenal')return addDays(b,14);
 if(r==='mensal'){const p=parseISO(b),n=new Date(p.getFullYear(),p.getMonth()+1,1),last=new Date(n.getFullYear(),n.getMonth()+1,0).getDate(),want=clamp(Math.round(+day)||p.getDate(),1,31);return iso(new Date(n.getFullYear(),n.getMonth(),Math.min(want,last)))}return''}
// Dia original de uma tarefa ou prova que se repete todo mês (guardado só quando é mensal).
const repDayOf=(x,date)=>Math.round(+x.repDay)||+String(date||'').slice(8,10)||0;
const isWorkday=d=>{const w=parseISO(d).getDay();return w>0&&w<6};
const wTasks=()=>D.core.steps.filter(s=>s.pillar==='trabalho');
const proj=id=>id?byId(D.core.projects,id):null;
const activeProjects=()=>D.core.projects.filter(p=>p.status!=='entregue');
const PST={planejado:'Planejado',andamento:'Em andamento',pausado:'Pausado',entregue:'Entregue'};
const workH=()=>habit('trabalho-h');
function ensureWorkHabit(){let h=workH();if(!h){h={id:'trabalho-h',name:'Horas de trabalho',type:'num',unit:'h',pillar:'trabalho',goal:0,per:'dia',created:today()};D.core.habits.push(h);touch('core')}return h}
// Horas do dia: o hábito "Horas de trabalho" guarda o total (check-in e lançamentos daqui); os lançamentos valem como mínimo.
const dayHours=d=>hval(workH()||{id:'trabalho-h'},d);
function weekExpected(h=workH()){if(!h||!+h.goal)return 0;return h.per==='dia'?dailyPlan(h):h.per==='semana'?+h.goal:+h.goal/PER[h.per].d*7}
const fmtH=v=>{const m=Math.round((+v||0)*60);return m%60?Math.floor(m/60)+'h'+pad(m%60):Math.floor(m/60)+'h'};
const fmtU=(v,u)=>u==='R$'?brl(v):num(v)+(u?' '+u:'');
const hhmm=ms=>{const d=new Date(+ms);return pad(d.getHours())+':'+pad(d.getMinutes())};
const people=()=>[...new Set(wTasks().map(s=>String(s.who||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
const wFilt=s=>{const f=ui.wf;if(!f)return true;return f.t==='p'?s.project===f.v:normTxt(s.who||'')===normTxt(f.v)};
const tSort=(a,b)=>{const x=(a.due||'9999')+(a.time||'99'),y=(b.due||'9999')+(b.time||'99');return x<y?-1:x>y?1:0};
function projValue(p){if(+p.value>0)return +p.value;if(+p.rate>0)return f2(sum(D.work.entries.filter(e=>e.project===p.id&&e.bill).map(e=>+e.min||0))/60*+p.rate);return 0}

function tRow(s,o={}){const t=today(),p=proj(s.project),late=!s.done&&s.due&&s.due<t;
 const meta=[p?p.name||'Projeto sem nome':'',s.who?(s.wait?'aguardando '+s.who:s.who):(s.wait?'aguardando':''),s.rep?repL(s.rep).toLowerCase():'',late?'atrasada desde '+fmtDate(s.due):'',o.when&&s.due?whenTxt(daysBetween(t,s.due)):''].filter(Boolean);
 return `<li class="wt${s.done?' done':''}${late?' late':''}"${p?` style="${tone(toneIdx(D.core.projects,p.id))}"`:''}><button type="button" class="chk ${s.done?'on':''}" data-act="toggle-step" data-id="${s.id}" aria-label="${s.done?'Reabrir':'Concluir'}: ${esc(s.text)}">${s.done?CHECK:''}</button><span class="wt-h">${esc(s.time||'')}</span><span class="wt-b"><button type="button" class="linkish wt-n" data-act="edit-task" data-id="${s.id}">${esc(s.text)}</button>${meta.length?`<small>${p?'<i class="tdot" aria-hidden="true"></i>':''}${esc(meta.join(', '))}</small>`:''}</span>${o.bring?`<button type="button" class="btn sm" data-act="task-today" data-id="${s.id}">Para hoje</button>`:o.chase?`<button type="button" class="btn sm" data-act="task-today" data-id="${s.id}">Cobrar hoje</button>`:'<span></span>'}</li>`}

function filterBar(){const ps=activeProjects(),pp=people();if(!ps.length&&!pp.length)return'';const f=ui.wf;
 const chip=(t,v,l,tn)=>{const on=!!(t?f&&f.t===t&&f.v===v:!f);return `<button type="button" class="chip ${on?'on':''}" data-act="wf" data-t="${t}" data-v="${esc(v)}" aria-pressed="${on}"${tn?` style="${tn}"`:''}>${tn?'<i class="tdot" aria-hidden="true"></i>':''}<span>${esc(l)}</span></button>`};
 return `<div class="wfilt" role="group" aria-label="Mostrar tarefas de"><span class="wfilt-l">Mostrar</span><div class="chips">${chip('','','Tudo')}${ps.map(p=>chip('p',p.id,p.name||'Projeto sem nome',tone(toneIdx(D.core.projects,p.id)))).join('')}${pp.map(x=>chip('w',x,x)).join('')}</div></div>`}

function todayCard(){const t=today(),T=wTasks().filter(wFilt),open=T.filter(s=>!s.done),late=open.filter(s=>s.due&&s.due<t).sort(tSort),now=open.filter(s=>s.due===t).sort(tSort),doneT=T.filter(s=>s.done&&s.doneAt===t),tm=open.filter(s=>s.due===addDays(t,1)).length,f=ui.wd||{},due=f.due??t;
 const form=`<form class="wadd" data-form="wtask"><input class="in" name="text" id="wt-text" placeholder="Nova tarefa" aria-label="Nova tarefa" value="${esc(f.text||'')}" data-wd="text" required><input class="in" type="date" name="due" id="wt-due" aria-label="Data da tarefa" value="${esc(due)}" data-wd="due"><input class="in" type="time" name="time" id="wt-time" aria-label="Horário (opcional)" value="${esc(f.time||'')}" data-wd="time">${activeProjects().length?`<select class="in" name="project" id="wt-proj" aria-label="Projeto (opcional)" data-wd="project"><option value="">Sem projeto</option>${activeProjects().map(p=>`<option value="${p.id}" ${f.project===p.id?'selected':''}>${esc(p.name||'Projeto sem nome')}</option>`).join('')}</select>`:''}<button class="btn primary" type="submit">Adicionar</button></form>
  <div class="chips wq" role="group" aria-label="Data rápida">${[['Hoje',t],['Amanhã',addDays(t,1)],['Sem data','']].map(([l,v])=>`<button type="button" class="chip ${due===v?'on':''}" data-act="wd-date" data-v="${v}" aria-pressed="${due===v}">${l}</button>`).join('')}</div>`;
 const lateH=late.length?`<div class="overdue-box"><div class="now-h"><h3 class="crit-h">Atrasadas</h3><span class="soft">${late.length}</span>${late.length>1?`<button type="button" class="linkish sm" data-act="late-today">Trazer todas para hoje</button>`:''}</div><ul class="wl">${late.map(s=>tRow(s,{bring:1})).join('')}</ul></div>`:'';
 const nowH=`<div class="now-h"><h3>Para hoje</h3>${now.length?`<span class="soft">${now.length}</span>`:''}</div>${now.length?`<ul class="wl">${now.map(s=>tRow(s)).join('')}</ul>`:`<p class="empty sm">${late.length?'Nada marcado para hoje além das atrasadas.':'Nada marcado para hoje. Adicione acima o que precisa sair hoje, com horário se for reunião.'}</p>`}`;
 const doneH=doneT.length?`<div class="now-h"><h3>Feitas hoje</h3><span class="soft">${doneT.length}</span></div><ul class="wl">${doneT.map(s=>tRow(s)).join('')}</ul>`:'';
 return card('Tarefas',lateH+form+nowH+doneH+(tm?`<p class="formula">Amanhã: ${plu(tm,'tarefa','tarefas')}.</p>`:''),{cls:'wtoday'})}

function hoursCard(){const h=workH(),t=today(),wk=weekDays(),hrs=wk.map(dayHours),tot=sum(hrs),G=weekExpected(),dg=h&&h.per==='dia'?+h.goal||0:0,tm=D.work.timer,ws=wk[0];
 const ent=D.work.entries.filter(e=>e.date>=ws&&e.date<=wk[6]),bill=sum(ent.filter(e=>e.bill).map(e=>+e.min||0))/60,over=G&&tot>G+.01;
 const tp=tm&&proj(tm.project);
 const tpz=tm&&tm.pauseAt,tpm=tm?wPauseMin(tm):0,tbtn=`<button type="button" class="btn sm primary" data-act="wtimer-stop">Encerrar e lançar</button><button type="button" class="btn sm" data-act="wtimer-cancel">Descartar</button>`;
 const run=!tm?'':tpz?`<div class="timer paused" role="status"><span class="timer-t"><span class="live" aria-hidden="true"></span>Em pausa há <b data-timer="${+tm.pauseAt}">${hmMin(Math.max(0,Math.round((Date.now()-tm.pauseAt)/60000)))}</b> (desde ${esc(hhmm(tm.pauseAt))}). Você trabalhou <span class="timer-total">${hmMin(wWorkMin(tm))}</span>${tp?' em '+esc(tp.name):''} desde ${esc(hhmm(tm.start))}.</span><span class="timer-a"><button type="button" class="btn sm primary" data-act="wtimer-resume">Retomar</button>${tbtn.replace(' primary','')}</span></div>`
  :`<div class="timer" role="status"><span class="timer-t"><span class="live" aria-hidden="true"></span>Trabalhando${tp?' em '+esc(tp.name):''} desde ${esc(hhmm(tm.start))}, há <b data-timer="${+tm.start+(+tm.paused||0)}">${hmMin(wWorkMin(tm))}</b>${tpm?`, sem contar ${hmMin(tpm)} de pausa`:''}</span><span class="timer-a"><button type="button" class="btn sm" data-act="wtimer-pause">Pausar</button>${tbtn}</span></div>`;
 const hero=`<div class="hero-n"><b>${fmtH(tot)}</b><span>${G?(over?`trabalhadas, ${fmtH(tot-G)} além das ${fmtH(G)} esperadas na semana`:`de ${fmtH(G)} esperadas na semana${dg?` (${fmtH(dg)} ${workFrequency(h)})`:''}, faltam ${fmtH(G-tot)}`):'trabalhadas nesta semana'}${bill?`. ${fmtH(bill)} faturáveis`:''}</span></div>${G?`<div class="meter t-meter ${over?'warn':''}"><i style="width:${Math.round(clamp(tot/G,0,1)*100)}%"></i></div>`:''}`;
 const DN=['seg','ter','qua','qui','sex','sáb','dom'],rec=d=>{const x=dayGet(d);return!!(h&&x&&x.h&&x.h[h.id]!=null)||D.work.entries.some(e=>e.date===d)};
 const miss=wk.filter(d=>d<t&&plannedTimeDay(h,d)&&!rec(d));
 const chart=colChart({tn:h?hTone(h):'',vals:hrs,labels:wk.map((d,i)=>d===t?'hoje':DN[i]),tips:wk.map((d,i)=>wdName(d)+': '+(d>t?'ainda não chegou':!rec(d)&&!hrs[i]?'sem registro':fmtH(hrs[i]))),goal:dg,goalLabel:'',fmt:v=>fmtH(v),h:120,aria:'Horas de trabalho por dia nesta semana'});
 const quick=`<div class="hq"><span class="hq-l">Horas de hoje</span><span class="step sm"><button type="button" data-act="wh-step" data-d="-1" aria-label="Meia hora a menos hoje">−</button><label for="wh-today"><input id="wh-today" type="number" min="0" max="24" step="0.5" inputmode="decimal" value="${h&&hval(h,t)?esc(String(f2(hval(h,t)))):''}" placeholder="0" aria-label="Horas trabalhadas hoje" data-wh="${t}"><em aria-hidden="true">h</em></label><button type="button" data-act="wh-step" data-d="1" aria-label="Meia hora a mais hoje">+</button></span></div>`;
 const ge=ui.wGoalEdit?`<form class="goalf" data-form="work-goal"><label class="fld"><span class="lbl">Horas esperadas</span><input class="in" name="h" id="wg-h" inputmode="decimal" value="${h&&+h.goal?esc(num(+h.goal)):''}" placeholder="Ex.: 8" required></label><label class="fld"><span class="lbl">Frequência</span><select class="in" name="per" id="wg-per"><option value="dia" ${!h||h.per!=='semana'?'selected':''}>${workFrequency(h)}</option><option value="semana" ${h&&h.per==='semana'?'selected':''}>por semana</option></select></label><span class="goalf-a"><button class="btn sm primary" type="submit">Salvar</button><button type="button" class="btn sm" data-act="wgoal">Cancelar</button></span></form>`:'';
 const acts=`<div class="t-acts">${tm?'':`<button type="button" class="btn primary" data-act="wtimer-start">Começar o expediente</button>`}<button type="button" class="btn" data-act="add-entry">Lançar horas</button>${ui.wGoalEdit?'':`<button type="button" class="linkish sm" data-act="wgoal">${G?'Mudar as horas esperadas':'Definir as horas esperadas'}</button>`}</div>`;
 const off=h&&h.off?`<p class="formula">O hábito “Horas de trabalho” está pausado, então estas horas não aparecem no check-in de Hoje. <button type="button" class="linkish sm" data-act="habit-onoff" data-id="trabalho-h">Mostrar no check-in</button></p>`:'';
 const missH=miss.length?`<p class="formula">Sem horas registradas: ${esc(miss.map(d=>wdShort(d)).join(', '))}. Use “Lançar horas” para preencher.</p>`:'';
 const last=D.work.entries.slice().sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:0).slice(0,5);
 const recH=last.length?`<div class="now-h"><h3>Últimos lançamentos</h3></div><ul class="ses">${last.map(e=>{const p=proj(e.project),hasRng=entryRngMin(e)===+e.min;return `<li><span class="ses-d">${e.date===t?'hoje':e.date===addDays(t,-1)?'ontem':esc(fmtDate(e.date))}</span><span class="ses-b"><button type="button" class="linkish" data-act="edit-entry" data-id="${e.id}">${esc(p?p.name:'Sem projeto')}</button><small>${[hasRng?`das ${esc(e.start)} às ${esc(e.end)}${+e.brk?`, ${hmMin(+e.brk)} de pausa`:''}`:'duração manual',e.bill?'faturável':''].filter(Boolean).join(', ')}</small></span><span class="ses-m">${fmtH((+e.min||0)/60)}</span><button type="button" class="ib sm ghost" data-act="del-entry" data-id="${e.id}" aria-label="Apagar o lançamento de ${esc(fmtDate(e.date))}">${XI}</button></li>`}).join('')}</ul>`:'';
 return card('Horas',run+hero+chart+quick+acts+ge+missH+off+recH,{cls:'time-card'})}

function workCalendar(){
 const t=today(),selected=ui.workDay||t,m=selected.slice(0,7),first=m+'-01',last=addDays(addMonths(m,1)+'-01',-1);
 const f=ui.wf,events=new Map(),nod=[];
 function add(d,item){if(d<first||d>last)return;if(!events.has(d))events.set(d,[]);events.get(d).push(item)}
 for(const s of wTasks().filter(wFilt)){
  if(s.due)add(s.due,{s});else if(!s.done)nod.push(s)
 }
 for(const p of D.core.projects){
  if(p.deadline&&p.status!=='pausado'&&p.status!=='entregue'&&(!f||(f.t==='p'&&f.v===p.id)))add(p.deadline,{p})
 }
 const side=`<div class="daynav"><button class="ib" type="button" data-act="work-month" data-d="-1" aria-label="Mês anterior">${CHL}</button><span class="cap">${monthName(m)}</span><button class="ib" type="button" data-act="work-month" data-d="1" aria-label="Próximo mês">${CHR}</button></div>`;
 const cells=Array.from({length:+last.slice(8)},(_,i)=>{
  const d=m+'-'+pad(i+1),items=events.get(d)||[],n=items.length,open=items.some(x=>!x.s?.done);
  const label=dayTitle(d)+', '+(n?plu(n,'compromisso','compromissos'):'sem compromissos');
  return `<button type="button" data-act="work-date" data-date="${d}" aria-label="${i+1}, ${esc(label)}" aria-pressed="${selected===d}" ${d===t?'aria-current="date"':''} ${i?'':`style="grid-column-start:${daysBetween(weekStart(first),first)+1}"`}>${i+1}${n?`<i class="${open?(d<t?'late':''):'closed'}"></i>`:''}</button>`
 }).join('');
 const rows=(events.get(selected)||[]).sort((a,b)=>a.s&&b.s?tSort(a.s,b.s):Number(!!a.s)-Number(!!b.s))
  .map(({s,p})=>s?tRow(s):`<li><button type="button" class="linkish" data-act="edit-project" data-id="${esc(p.id)}">Entrega de ${esc(p.name||'projeto sem nome')}</button></li>`).join('');
 const list=`<div class="now-h"><h3>${capFirst(dayTitle(selected))}</h3>${selected!==t?`<button type="button" class="linkish sm" data-act="work-date" data-date="${t}">Hoje</button>`:''}<button type="button" class="btn sm" data-act="work-new" data-date="${selected}">Nova tarefa</button></div>
 <div aria-live="polite">${rows?`<ul class="wl">${rows}</ul>`:'<p class="empty sm">Sem tarefas ou entregas neste dia.</p>'}</div>`;
 const nodH=nod.length?`<div class="now-h"><h3>Sem data</h3><span class="soft">${nod.length}</span></div><ul class="wl">${nod.sort(tSort).map(s=>tRow(s)).join('')}</ul>`:'';
 return card('Tarefas e entregas',`<div class="work-days">${['S','T','Q','Q','S','S','D'].map(l=>`<span aria-hidden="true">${l}</span>`).join('')}${cells}</div>${list}${nodH}`,{side,cls:'work-calendar'})
}

function projectsCard(){const t=today(),ps=D.core.projects,ord={andamento:0,planejado:1,pausado:2,entregue:3},m=t.slice(0,7);
 const sorted=ps.slice().sort((a,b)=>(ord[a.status||'andamento']-ord[b.status||'andamento'])||((a.deadline||'9999')<(b.deadline||'9999')?-1:(a.deadline||'9999')>(b.deadline||'9999')?1:0));
 const act=sorted.filter(p=>p.status!=='entregue'),ent=sorted.filter(p=>p.status==='entregue').sort((a,b)=>(b.doneAt||'')<(a.doneAt||'')?-1:1);
 const got=sum(ps.filter(p=>(p.paidAt||'').startsWith(m)).map(p=>+p.paid||projValue(p))),due=ps.filter(p=>!p.paidAt&&projValue(p)>0),dueV=sum(due.map(projValue));
 const row=p=>{const st=p.status||'andamento',dl=p.deadline&&(st==='andamento'||st==='planejado')?daysBetween(t,p.deadline):null,open=wTasks().filter(s=>s.project===p.id&&!s.done).length,hrs=sum(D.work.entries.filter(e=>e.project===p.id&&e.date.startsWith(m)).map(e=>+e.min||0))/60,val=projValue(p);
  return `<li class="pj" style="${tone(toneIdx(ps,p.id))}"><button type="button" class="linkish pj-n" data-act="edit-project" data-id="${p.id}"><i class="tdot" aria-hidden="true"></i><span>${esc(p.name||'Projeto sem nome')}<small>${esc(PST[st])}</small></span></button>
   <span class="pj-d ${dl!=null&&dl<0?'late':dl!=null&&dl<=7?'soon':''}">${dl!=null?esc(daysLeftTxt(dl)+', '+fmtDateY(p.deadline)):st==='entregue'?(p.doneAt?'entregue em '+esc(fmtDateY(p.doneAt)):'entregue'):st==='pausado'?'':'sem prazo'}</span>
   <span class="pj-x">${st==='entregue'?'':open?plu(open,'tarefa aberta','tarefas abertas'):'nenhuma tarefa aberta'}${hrs?(st==='entregue'?'':', ')+fmtH(hrs)+' neste mês':''}</span>
   <span class="pj-v">${val?`<b>${brl(val)}</b><small>${p.paidAt?'recebido em '+esc(fmtDate(p.paidAt)):+p.value>0?'a receber':'em horas faturáveis'}</small>`:''}</span></li>`};
 const money=got||dueV?`<p class="card-note">${got?`Recebido em ${MES_LONG[+m.slice(5,7)-1]}: <b>${brl(got)}</b>. `:''}${dueV?`A receber: <b>${brl(dueV)}</b> em ${plu(due.length,'projeto','projetos')}.`:''}</p>`:'';
 const body=ps.length?money+(act.length?`<ul class="pjs">${act.map(row).join('')}</ul>`:'<p class="empty sm">Nenhum projeto em andamento.</p>')+(ent.length?(ui.pjDone?`<div class="now-h"><h3>Entregues</h3><span class="soft">${ent.length}</span></div><ul class="pjs">${ent.map(row).join('')}</ul>`:`<button type="button" class="linkish sm pj-more" data-act="pj-done">Ver ${plu(ent.length,'projeto entregue','projetos entregues')}</button>`):'')
  :'<p class="empty">Nenhum projeto ainda. Vincule tarefas e horas a um projeto para acompanhar prazos e valores a receber.</p>';
 return card('Projetos',body,{side:`<button type="button" class="btn sm" data-act="add-project">Novo projeto</button>`})}

function workWeekCard(){const t=today(),ws=weekStart(t),we=addDays(ws,6),T=wTasks(),W=D.work.weeks||{},cur=W[ws]||{},prev=W[addDays(ws,-7)]||{};
 const doneW=T.filter(s=>s.done&&(s.doneAt||'')>=ws&&(s.doneAt||'')<=we).sort((a,b)=>(b.doneAt||'')<(a.doneAt||'')?-1:(b.doneAt||'')>(a.doneAt||'')?1:0);
 const hrs=sum(weekDays().map(dayHours)),bill=sum(D.work.entries.filter(e=>e.bill&&e.date>=ws&&e.date<=we).map(e=>+e.min||0))/60,wait=T.filter(s=>!s.done&&s.wait).length;
 const stats=[[num(doneW.length),doneW.length===1?'tarefa concluída':'tarefas concluídas'],[fmtH(hrs),'trabalhadas'],...(bill?[[fmtH(bill),'faturáveis']]:[]),[num(wait),'aguardando outras pessoas']];
 const MX=6,list=doneW.length?`<div class="now-h"><h3>Concluídas nesta semana</h3><span class="soft">${doneW.length}</span></div><ul class="wl">${(ui.wwAll?doneW:doneW.slice(0,MX)).map(s=>tRow(s)).join('')}</ul>${doneW.length>MX&&!ui.wwAll?`<button type="button" class="linkish sm" data-act="ww-all">Ver todas</button>`:''}`:'';
 const ta=(k,label,ph)=>`<label class="fld"><span class="lbl">${label}</span><textarea id="p-work-weeks-${ws}-${k}" class="in" rows="3" placeholder="${esc(ph)}" data-path="work.weeks.${ws}.${k}">${esc(cur[k]||'')}</textarea></label>`;
 let hist='';
 if(ui.wHist){const rows=[];for(let i=1;i<=6;i++){const a=addDays(ws,-7*i),b=addDays(a,6),L=T.filter(s=>s.done&&(s.doneAt||'')>=a&&(s.doneAt||'')<=b),hh=sum(Array.from({length:7},(_,j)=>dayHours(addDays(a,j)))),n=(W[a]||{}).good||'';
  rows.push(`<li><div class="wh-h"><b>Semana de ${esc(fmtDate(a))}</b><span>${plu(L.length,'tarefa concluída','tarefas concluídas')}, ${fmtH(hh)}</span></div>${L.length?`<p class="wh-l">${esc(L.map(s=>s.text).join('; '))}</p>`:''}${n.trim()?`<p class="wh-l">Avançou: ${esc(n.trim())}</p>`:''}</li>`)}
  hist=`<div class="now-h"><h3>Semanas anteriores</h3><button type="button" class="linkish sm" data-act="w-hist">Esconder</button></div><ul class="whist">${rows.join('')}</ul>`}
 else hist=`<button type="button" class="linkish sm" data-act="w-hist">Ver as semanas anteriores</button>`;
 return card('Semana',`<div class="stat-row">${stats.map(([v,l])=>`<div><b>${v}</b><span>${l}</span></div>`).join('')}</div>${list}${(prev.next||'').trim()?`<p class="formula wr-prev">Na semana passada ficou para esta: “${esc(prev.next.trim())}”</p>`:''}<div class="row2 wr">${ta('good','O que avançou nesta semana','Ex.: entreguei a proposta da Bike Urbana')}${ta('next','O que fica para a próxima','Ex.: cobrar o pagamento do Café Grão')}</div>${hist}`,{side:`<small class="saved">${CHECK}salvo automaticamente</small>`})}

VIEWS.trabalho=()=>`<div class="pv-page">${pageHead('trabalho','Tarefas, calendário de entregas, projetos e horas registradas.')}${filterBar()}
 <div class="pv-grid-12 ord-g"><div class="pv-col"><div class="ord-o" style="--o:1">${todayCard()}</div><div class="ord-o" style="--o:3">${projectsCard()}</div><div class="ord-o" style="--o:5">${hoursCard()}</div><div class="ord-o" style="--o:8">${workWeekCard()}</div></div><div class="pv-col"><div class="ord-o" style="--o:2">${goalsBlock("trabalho")}</div><div class="ord-o" style="--o:4">${workCalendar()}</div></div></div></div>`;

function taskModal(){const s=ui.draft,isNew=!byId(D.core.steps,s.id),pp=people();
 return `<h2>${isNew?'Nova tarefa':'Tarefa'}</h2><div class="stack">${fld('Tarefa',dfield('text',{ph:'Ex.: enviar a proposta para a Bike Urbana'}))}
  <div class="row3">${fld('Data',dfield('due',{type:'date'}))}${fld('Horário (opcional)',dfield('time',{type:'time'}))}${fld('Repetir',dsel('rep',REP))}</div>
  <div class="row2">${fld('Projeto',dsel('project',[['','Sem projeto'],...D.core.projects.filter(p=>p.status!=='entregue'||p.id===s.project).map(p=>[p.id,p.name||'Projeto sem nome'])]))}${fld('Pessoa',`<input id="d-who" class="in" list="who-list" value="${esc(s.who||'')}" placeholder="Ex.: Ana, cliente, RH" data-draft="who"><datalist id="who-list">${pp.map(x=>`<option value="${esc(x)}">`).join('')}</datalist>`)}</div>
  ${swRow('wait','Depende de outra pessoa','Use para tarefas que dependem de uma resposta ou aprovação.')}
  ${fld('Anotações',darea('notes',4,'Pauta, combinados da reunião, links'))}
  <div class="m-foot">${isNew?'':`<button type="button" class="btn danger" data-act="del-task" data-id="${s.id}">Excluir tarefa</button>`}<span class="sp"></span><button type="button" class="btn" data-act="close-modal">Cancelar</button><button type="button" class="btn primary" data-act="save-task">Salvar tarefa</button></div></div>`}
function entryCalc(e){const span=e.start&&e.end&&normHM(e.start)===e.start&&normHM(e.end)===e.end?hmDiff(e.start,e.end):null,b=brkMin(e.brk);
 if(!(span>0))return 'Informe horário de início e término.';
 if(isNaN(b))return 'Escreva a pausa em minutos, por exemplo 45, ou como 1h30.';
 if(b>=span)return 'A pausa ficou maior que o tempo entre os horários.';
 return b?`Das ${esc(e.start)} às ${esc(e.end)} são ${fmtH(span/60)}. Sem a pausa de ${hmMin(b)}, contam <strong>${fmtH((span-b)/60)}</strong>.`:`Duração calculada pelos horários: <strong>${fmtH(span/60)}</strong>.`}
function entryModal(){const e=ui.draft,mode=e.mode==='manual'?'manual':'interval',isEdit=!!e._old;
 const modeBar=`<div class="seg-clean entry-mode-seg" role="group" aria-label="Forma de informar o tempo"><button type="button" data-act="entry-mode" data-mode="interval" class="${mode==='interval'?'active':''}" aria-pressed="${mode==='interval'}">Por horário de início e fim</button><button type="button" data-act="entry-mode" data-mode="manual" class="${mode==='manual'?'active':''}" aria-pressed="${mode==='manual'}">Informar duração manual</button></div>`;
 const body=mode==='interval'
  ?`<div class="row3">${fld('Comecei às',dfield('start',{type:'time'}))}${fld('Terminei às',dfield('end',{type:'time'}))}${fld('Pausas',dfield('brk',{ph:'Ex.: 45 min'}))}</div><p class="formula" id="entry-calc" style="margin:0" aria-live="polite">${entryCalc(e)}</p>`
  :`${fld('Quanto tempo',dfield('dur',{ph:'Ex.: 8h, 7h30 ou 45 min'}))}<p class="formula" style="margin:0">Registre apenas o tempo dedicado, sem informar horários.</p>`;
 return `<h2>${isEdit?'Editar horas lançadas':'Lançar horas'}</h2><div class="stack">${fld('Dia',dfield('date',{type:'date'}))}${modeBar}${body}
  ${fld('Projeto ou cliente',dsel('project',[['','Sem projeto'],...D.core.projects.filter(p=>p.status!=='entregue'||p.id===e.project).map(p=>[p.id,(p.name||'Projeto sem nome')+(p.status==='entregue'?' (entregue)':'')])]))}
  ${swRow('bill','Hora faturável','Conta no valor do projeto quando ele tem valor por hora.')}
  <div class="m-foot"><span class="sp"></span><button type="button" class="btn" data-act="close-modal">Cancelar</button><button type="button" class="btn primary" data-act="save-entry">${isEdit?'Salvar alterações':'Lançar horas'}</button></div></div>`}
function projectModal(){const p=ui.draft,isNew=!proj(p.id),hrs=isNew?0:sum(D.work.entries.filter(e=>e.project===p.id&&e.bill).map(e=>+e.min||0))/60;
 return `<h2>${isNew?'Novo projeto':'Projeto'}</h2><div class="stack">${fld('Nome',dfield('name',{hint:'hint-name'})+'<small class="field-example" id="hint-name">Ex.: Site da Bike Urbana, Relatório de custos</small>')}
  <div class="row2">${fld('Situação',dsel('status',Object.entries(PST)))}${fld('Prazo de entrega',dfield('deadline',{type:'date'}))}</div>
  <div class="row3">${fld('Valor combinado (R$)',dfield('value',{type:'number',ph:'opcional'}))}${fld('Valor por hora (R$)',dfield('rate',{type:'number',ph:'opcional'}))}${fld('Recebi em',dfield('paidAt',{type:'date'}))}</div>
  ${+p.rate>0&&!(+p.value>0)?`<p class="formula" style="margin:0">${fmtH(hrs)} faturáveis lançadas: ${brl(hrs*+p.rate)}.</p>`:''}
  ${fld('Anotações',darea('notes',4,'Escopo, contatos, links'))}
  <div class="m-foot">${isNew?'':`<button type="button" class="btn danger" data-act="del-project" data-id="${p.id}">Excluir projeto</button>`}<span class="sp"></span><button type="button" class="btn" data-act="close-modal">Cancelar</button><button type="button" class="btn primary" data-act="save-project">Salvar projeto</button></div></div>`}
const hmDiff=(a,b)=>{const[x,y]=a.split(':').map(Number),[z,w]=b.split(':').map(Number);let m=(z*60+w)-(x*60+y);if(m<0)m+=1440;return m};

/* ---------- Vida financeira: página ---------- */
const mShort=m=>MES[+m.slice(5,7)-1]+(m.slice(0,4)===today().slice(0,4)?'':'/'+m.slice(2,4));
const mLong=m=>MES_LONG[+m.slice(5,7)-1]+(m.slice(0,4)===today().slice(0,4)?'':' de '+m.slice(0,4));
const dayBadge=(d,m,txt)=>`<span class="bday"><b>${d?pad(d):'--'}</b><small>${txt||MES[+m.slice(5,7)-1]}</small></span>`;
function finChips(){const F=D.fin,c=(k,l)=>`<button type="button" class="chip ${F[k]?'on':''}" data-act="fin-flag" data-k="${k}" aria-pressed="${!!F[k]}">${F[k]?CHECK:''}${l}</button>`;
 return `<div class="fin-prof" role="group" aria-label="Como é a sua vida financeira"><span class="wfilt-l">Mostrar também</span><div class="chips">${c('variable','Minha renda varia')}${c('split','Divido as contas da casa')}${c('bizOn','Tenho CNPJ (MEI ou empresa)')}${c('rule','Usar a regra 50/30/20')}</div></div>`}
function finStart(){return `<section class="card fin-start"><h2>Comece por aqui</h2><p class="sub">Três passos para o painel calcular quanto você pode gastar até o fim do mês.</p><ol class="fs-steps">
 <li><b>Saldo em conta.</b> Confira no app do banco e digite quanto tem hoje.<span class="fs-in"><input class="in" id="fin-bal" type="text" inputmode="decimal" placeholder="Ex.: 1.250,00" aria-label="Saldo em conta hoje" data-money="fin.balance"></span></li>
 <li><b>Quanto entra.</b> Salário, aposentadoria, pró-labore ou outra renda, com o dia em que cai.<span class="fs-in"><button type="button" class="btn sm" data-act="fin-new" data-k="income">Cadastrar renda</button></span></li>
 <li><b>Contas fixas.</b> Aluguel, luz, internet, faculdade. Contas do ano, como IPVA e IPTU, também entram aqui.<span class="fs-in"><button type="button" class="btn sm" data-act="fin-new" data-k="bill">Cadastrar conta</button></span></li></ol>
 <p class="formula">Se preferir, importe o extrato do banco em CSV ou OFX: os gastos entram por categoria.</p></section>`}
function moneyBreakdown(m,C){
 const rows=[];
 if(C.cur)rows.push(['Saldo atual',C.bal]);
 for(const i of C.inc)if(!C.cur||!i.got)rows.push([i.o.name||'Renda',i.amount,'income',i.o.id]);
 for(const r of C.rv)if((!C.cur&&r.got)||(!r.got&&!r.maybe))rows.push([r.name||'A receber',+r.amount||0,'recv',r.id]);
 for(const b of C.bills)if(!C.cur||!b.paid)rows.push([b.name,-b.amount,b.src,b.id]);
 for(const i of D.fin.invest)if((!C.cur||!i.done?.[m])&&!(i.until&&i.until<m))rows.push([i.name||'Investimento',-(+i.monthly||0),'invest',i.id]);
 if(C.prov)rows.push(['Provisão anual',-C.prov]);
 return `<details class="card breakdown"><summary>Como o valor livre foi calculado · ${brl(C.livre)}</summary>${rows.map(([name,amount,type,id])=>`<div class="div-row">${id?`<button type="button" class="linkish" data-act="fin-edit-item" data-k="${esc(type)}" data-id="${esc(id)}">${esc(name)}</button>`:`<span>${esc(name)}</span>`}<b>${brl(amount)}</b></div>`).join('')}</details>`
}
function finHero(m,C){const mn=monthName(m),F=D.fin;
 if(C.cur){const avail=C.bal+C.aReceber,res=C.reserve+C.prov,used=C.billsOpen+res,base=Math.max(avail,used,1),free=Math.max(0,C.livre);
  const seg=(cls,v,l)=>v>0?`<i class="fs ${cls}" style="width:${f1(v/base*100)}%" data-tip="${esc(l+': '+brl(v))}"></i>`:'';
  const comp=`<div class="flow" role="img" aria-label="Contas em aberto ${brl(C.billsOpen)}, para guardar ${brl(res)}, livre ${brl(free)}">${seg('bills',C.billsOpen,'Contas em aberto')}${seg('inv',res,'Para guardar')}${seg('free',free,'Livre para gastar')}${used>avail&&avail>0?`<span class="flow-mark" style="left:${f1(avail/base*100)}%" data-tip="${esc('O que você tem e vai receber: '+brl(avail))}"></span>`:''}</div>
   <div class="flow-l"><span><i class="fs bills"></i>Contas em aberto <b>${brl(C.billsOpen)}</b></span><span><i class="fs inv"></i>Para guardar <b>${brl(res)}</b></span><span><i class="fs free"></i>Livre <b>${brl(free)}</b></span></div>`;
  const big=C.livre>=0?[`Livre para gastar em ${mn}`,brl(C.livre),`${brl(C.perDay)} por dia nos ${C.left} ${C.left===1?'dia que resta':'dias que restam'}.${C.recvMaybe?` Se entrar o que ainda não é certo (${brl(C.recvMaybe)}), sobe para ${brl(C.livre+C.recvMaybe)}.`:''}`]
   :[`Falta dinheiro em ${mn}`,brl(C.livre),`As contas e o que você quer guardar passam do que você tem e vai receber em ${brl(-C.livre)}.`];
  const ent=C.incTotal+sum(C.rv.map(r=>+r.amount||0)),entGot=C.incGot+C.recvGot,nb=C.bills.length,np=C.bills.filter(b=>b.paid).length;
  const mini=`<div><span>Saldo em conta<span class="fh-currency" aria-hidden="true"> (R$)</span></span><label class="fh-balw"><span aria-hidden="true">R$</span><textarea class="in fh-bal" id="fin-bal" rows="1" inputmode="decimal" aria-label="Saldo em conta hoje, em reais" data-money="fin.balance" spellcheck="false">${esc((+F.balance||0).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}))}</textarea></label><small>${F.balanceAt?'conferido '+(F.balanceAt===today()?'hoje':'em '+fmtDate(F.balanceAt)):'confira no app do banco'}</small></div>
   <div><span>Entra no mês</span><b>${brl(ent)}</b><small>${ent?`${brl(entGot)} já entrou${C.aReceber+C.recvMaybe?`, ${brl(C.aReceber+C.recvMaybe)} a receber`:''}`:'cadastre sua renda'}</small></div>
   <div><span>Contas do mês</span><b>${brl(C.billsTotal)}</b><small>${nb?`${np} de ${nb} pagas, ${brl(C.billsOpen)} em aberto`:'nenhuma conta cadastrada'}</small></div>
   <div><span>Para guardar</span><b>${brl(res)}</b><small>${res?[C.reserve?'aportes do mês':'',C.prov?'provisão das contas do ano':''].filter(Boolean).join(' e '):'nenhum aporte pendente'}</small></div>`;
  return `<section class="card fin-hero${C.livre<0?' neg':''}"><div class="fh-main"><p class="fh-l">${big[0]}</p><p class="fh-v">${big[1]}</p><p class="fh-s">${big[2]}</p>${comp}</div><div class="fh-mini">${mini}</div></section>`}
 if(C.past){const s=spendOf(m),ap=sum(F.invest.map(i=>{const v=(i.done||{})[m];return typeof v==='number'?v:v?+i.monthly||0:0})),hasTx=s.n>0;
  const inn=hasTx?s.inc:C.incGot+C.recvGot,out=hasTx?s.spent:C.billsPaid,sav=s.saved+ap,left=f2(inn-out-sav);
  return `<section class="card fin-hero${left<0?' neg':''}"><div class="fh-main"><p class="fh-l">${left>=0?'Sobrou em '+mn:'Faltou em '+mn}</p><p class="fh-v">${brl(left)}</p><p class="fh-s">${hasTx?'Pelo extrato do mês: entradas menos gastos e o que foi guardado.':'Pelo que foi marcado no mês. Importe o extrato de '+mLong(m)+' para ver os gastos de verdade.'}</p></div>
   <div class="fh-mini"><div><span>Entrou</span><b>${brl(inn)}</b><small>${hasTx?'no extrato':'rendas marcadas como recebidas'}</small></div><div><span>Gastou</span><b>${brl(out)}</b><small>${hasTx?'sem transferências e aplicações':'contas marcadas como pagas'}</small></div><div><span>Guardou</span><b>${brl(sav)}</b><small>aportes e aplicações</small></div><div><span>Contas pagas</span><b>${C.bills.filter(b=>b.paid).length} de ${C.bills.length}</b><small>${brl(C.billsPaid)} de ${brl(C.billsTotal)}</small></div></div></section>`}
 const res=sum(F.invest.filter(i=>!(i.until&&i.until<m)).map(i=>+i.monthly||0))+C.prov,ent=C.incTotal+C.recvPend+C.recvGot;
 return `<section class="card fin-hero${C.livre<0?' neg':''}"><div class="fh-main"><p class="fh-l">Previsão para ${mn}</p><p class="fh-v">${brl(C.livre)}</p><p class="fh-s">É o que deve sobrar no mês: entra ${brl(ent)}, as contas somam ${brl(C.billsTotal)} e você quer guardar ${brl(res)}. Não conta o saldo de hoje.</p></div>
  <div class="fh-mini"><div><span>Entra</span><b>${brl(ent)}</b><small>rendas e valores com data${C.recvMaybe?`, mais ${brl(C.recvMaybe)} incerto`:''}</small></div><div><span>Contas</span><b>${brl(C.billsTotal)}</b><small>${plu(C.bills.length,'conta','contas')}${C.bills.some(b=>b.annual)?', com contas do ano':''}</small></div><div><span>Para guardar</span><b>${brl(res)}</b><small>aportes${C.prov?' e provisão':''}</small></div><div><span>Parcelas do cartão</span><b>${brl(sum(C.bills.filter(b=>b.src==='card').map(b=>b.amount)))}</b><small>já assumidas</small></div></div></section>`}

function incomeCard(m,C){const F=D.fin,t=today(),cur=m===curM(),dd=+t.slice(8);
 const incRow=x=>{const i=x.o,d=dueN(x.day,m),late=!x.got&&cur&&d&&d+2<dd;return `<div class="billr${x.got?' paid':''}${late?' late':''}">${dayBadge(d,m)}<span class="bname"><button type="button" class="linkish" data-act="fin-edit-item" data-k="income" data-id="${i.id}">${esc(i.name||'Renda')}</button><small>${esc([(INC_K.find(k=>k[0]===i.kind)||INC_K[6])[1],i.who,x.got?'recebido':late?'ainda não marcado':i.freq==='anual'?'entra uma vez no ano':'previsto'].filter(Boolean).join(', '))}</small></span><b class="bamt pos">${brl(x.amount)}</b>${tog(x.got,x.got?'Recebido':'Marcar recebido',`data-act="fin-inc" data-id="${i.id}"`)}</div>`};
 const rvRow=r=>`<div class="billr${r.got?' paid':''}">${dayBadge(r.date?+r.date.slice(8):0,r.date?r.date.slice(0,7):m,r.date?MES[+r.date.slice(5,7)-1]:'sem data')}<span class="bname"><button type="button" class="linkish" data-act="fin-edit-item" data-k="recv" data-id="${r.id}">${esc(r.name||'Valor a receber')}</button><small>${r.got?'recebido':r.maybe?'ainda não é certo, fica fora do Livre':'a receber'}${r.date&&r.date.slice(0,7)<m&&!r.got?', atrasado':''}</small></span><b class="bamt pos">${brl(r.amount)}</b>${tog(r.got,r.got?'Recebido':'Marcar recebido',`data-act="fin-recv" data-id="${r.id}"`)}</div>`;
 let extra='';
 if(F.variable){const H=incomeHistory(6);if(H.length){const vs=H.map(h=>h.v).sort((a,b)=>a-b),low=vs.slice(0,Math.min(3,vs.length)),sug=f2(avg(low)),mn=H.find(h=>h.v===vs[0]);
  extra+=`<div class="fin-note"><h3>Renda variável</h3><p>Média de ${brl(avg(vs))} por mês nos últimos ${plu(H.length,'mês','meses')}. O mês mais fraco foi ${mLong(mn.m)}, com ${brl(vs[0])}.</p><p>Para não contar com o mês bom, planeje com <b>${brl(sug)}</b> por mês (média dos ${low.length===1?'mês mais fraco':low.length+' meses mais fracos'}) e guarde o que passar disso.</p>${!F.incomes.some(i=>i.kind==='prolabore')?`<button type="button" class="btn sm" data-act="fin-prolabore" data-v="${sug}">Usar ${brl(sug)} como pró-labore</button>`:''}</div>`}
  else extra+=`<div class="fin-note"><h3>Renda variável</h3><p>Marque o que recebe em cada mês ou importe os extratos. Com dois meses ou mais, o painel mostra a média e o mês mais fraco.</p></div>`}
 if(F.split){const ppl={};monthIncomes(m).filter(x=>x.o.freq!=='anual').forEach(x=>{const w=String(x.o.who||'').trim()||'Sem nome';ppl[w]=(ppl[w]||0)+x.amount});const ks=Object.keys(ppl),house=sum(C.bills.filter(b=>b.src==='bill'&&b.o.shared!==false).map(b=>b.amount)),tot=sum(ks.map(k=>ppl[k]));
  extra+=`<div class="fin-note"><h3>Divisão das contas da casa</h3>${ks.length<2?'<p>Cadastre a renda de cada pessoa com o nome dela no campo “De quem”. As contas da casa são divididas pela renda de cada um.</p>':`<div class="chips" role="group" aria-label="Como dividir">${[['prop','Proporcional à renda'],['igual','Meio a meio']].map(([v,l])=>`<button type="button" class="chip ${(F.splitMode||'prop')===v?'on':''}" data-act="fin-split" data-v="${v}" aria-pressed="${(F.splitMode||'prop')===v}">${l}</button>`).join('')}</div><ul class="split">${ks.map(k=>{const sh=(F.splitMode||'prop')==='igual'?1/ks.length:(tot?ppl[k]/tot:0);return `<li><span>${esc(k)}</span><b>${brl(house*sh)}</b><small>${Math.round(sh*100)}% de ${brl(house)}</small></li>`}).join('')}</ul>`}</div>`}
 const rows=C.inc.map(incRow).join('')+C.rv.map(rvRow).join('');
 return card('Quanto entra',(rows?`<div class="bills">${rows}</div>`:'<p class="empty">Cadastre o que entra todo mês, com o dia: salário, aposentadoria, pró-labore. Valores avulsos, como um freela, entram em “Valor a receber”.</p>')+extra,{side:`<div class="chips"><button type="button" class="btn sm" data-act="fin-new" data-k="income">Nova renda</button><button type="button" class="btn sm" data-act="fin-new" data-k="recv">Valor a receber</button></div>`})}

function billsCard(m,C){const t=today(),cur=m===curM(),dd=+t.slice(8),mn=monthName(m);
 const row=b=>{const d=dueN(b.day,m),late=!b.paid&&cur&&d&&d<dd,st=b.paid?'paga':!d?'sem dia de vencimento':late?'vencida':cur&&d===dd?'vence hoje':'em aberto';
  const sub=[st,b.annual?'conta do ano':'',b.src==='card'?(b.est?'pelas parcelas já assumidas':'pela fatura importada'):'',b.src==='debt'?`faltam ${plu(+b.o.left||0,'parcela','parcelas')}`:''].filter(Boolean).join(', ');
  return `<div class="billr${b.paid?' paid':''}${late?' late':''}">${dayBadge(d,m)}<span class="bname"><button type="button" class="linkish" data-act="fin-edit-item" data-k="${b.src}" data-id="${b.id}">${esc(b.name)}</button><small>${esc(sub)}</small></span><b class="bamt">${brl(b.amount)}</b>${tog(b.paid,b.paid?'Paga':'Marcar paga',`data-act="fin-pay" data-src="${b.src}" data-id="${b.id}"`)}</div>`};
 let cal='';if(ui.finCal){const dim=dimOf(m),ev={},push=(d,o)=>{(ev[d]=ev[d]||[]).push(o)};
  for(const b of C.bills){const d=dueN(b.day,m);if(d)push(d,{cls:b.paid?'paid':cur&&d<dd?'late':'bill',tip:`${b.name}: ${brl(b.amount)}, ${b.paid?'paga':cur&&d<dd?'vencida':'vence'}`})}
  for(const x of C.inc){const d=dueN(x.day,m);if(d)push(d,{cls:'inc',tip:`${x.o.name||'Renda'}: ${brl(x.amount)}${x.got?', recebido':''}`})}
  for(const r of C.rv)if(r.date&&r.date.startsWith(m))push(+r.date.slice(8),{cls:'inc',tip:`${r.name||'A receber'}: ${brl(r.amount)}${r.got?', recebido':''}`});
  cal=`<div class="mcal" style="--n:${dim}">${Array.from({length:dim},(_,i)=>i+1).map(d=>`<div class="md${cur&&d===dd?' t':''}${cur&&d<dd?' past':''}${ev[d]?' has':''}"${ev[d]?` data-tip="${esc(d+' de '+mn+': '+ev[d].map(e=>e.tip).join('; '))}"`:''}><span>${d}</span><span class="md-e" aria-hidden="true">${(ev[d]||[]).slice(0,3).map(e=>`<i class="${e.cls}"></i>`).join('')}</span>${ev[d]?`<span class="sr-only">${esc(ev[d].map(e=>e.tip).join('; '))}</span>`:''}</div>`).join('')}</div><div class="mcal-l"><span><i class="bill"></i>vence</span><span><i class="late"></i>vencida</span><span><i class="paid"></i>paga</span><span><i class="inc"></i>entrada</span></div>`}
 return card('Contas do mês',(C.bills.length?`<div class="bills">${C.bills.map(row).join('')}</div>`:'<p class="empty">Nenhuma conta neste mês. Cadastre as contas fixas com o dia de vencimento. IPVA, IPTU e matrícula entram como conta do ano, só no mês em que vencem.</p>')+(C.bills.length?`<button type="button" class="linkish sm fin-cal-t" data-act="fin-cal" aria-expanded="${!!ui.finCal}">${ui.finCal?'Esconder o calendário':'Ver no calendário'}</button>${cal}`:''),{side:`<button type="button" class="btn sm" data-act="fin-new" data-k="bill">Nova conta</button>`})}

function budgetCard(m,C){const F=D.fin,s=spendOf(m),L=(F.budget||{}).limits||{},prevM=addMonths(m,-1),ps=spendOf(prevM);
 const cats=[...new Set([...Object.keys(L).filter(c=>+L[c]>0),...Object.keys(s.cats)])].sort((a,b)=>(s.cats[b]||0)-(s.cats[a]||0)||a.localeCompare(b));
 const S=Math.max(1,...cats.map(c=>Math.max(s.cats[c]||0,+L[c]||0)));
 const row=c=>{const v=s.cats[c]||0,lim=+L[c]||0,over=lim&&v>lim,i=CATS.indexOf(c);return `<div class="bud${over?' over':''}" style="${tone((i<0?12:i)%TONES+1)}"><span class="bud-n"><i class="tdot" aria-hidden="true"></i>${esc(c)}</span><span class="trk"><i style="width:${(v/S*100).toFixed(1)}%"></i>${lim?`<em class="bud-lim" style="left:${(lim/S*100).toFixed(1)}%" title="Limite de ${brl(lim)}"></em>`:''}</span><span class="bud-v"><b>${brl(v)}</b><small>${lim?(over?`${brl(v-lim)} acima do limite de ${brl(lim)}`:`de ${brl(lim)}, sobram ${brl(lim-v)}`):'sem limite'}</small></span></div>`};
 let rule='';if(F.rule){const renda=C.incTotal+sum(C.rv.filter(r=>!r.maybe).map(r=>+r.amount||0))||s.inc;
  const real={nec:0,des:0,obj:s.saved+sum(F.invest.map(i=>{const v=(i.done||{})[m];return typeof v==='number'?v:v?+i.monthly||0:0}))};for(const c in s.cats){const g=grpOf(c);real[g]+=s.cats[c]}
  rule=`<div class="fin-note"><h3>Regra 50/30/20 sobre ${brl(renda)} de renda</h3>${renda?`<div class="r503">${['nec','des','obj'].map(g=>{const lim=renda*GRP_T[g],v=real[g],over=g!=='obj'?v>lim:false;return `<div class="${over?'over':''}"><span>${GRP_L[g]}</span><b>${brl(v)}</b><small>${Math.round(v/renda*100)}% ${g==='obj'?'guardado ou pago de dívidas':'gasto'}, meta de ${Math.round(GRP_T[g]*100)}% (${brl(lim)})</small></div>`}).join('')}</div><p class="formula" style="margin:0">Necessidades: moradia, mercado, transporte, saúde, educação, impostos e família. Estilo de vida: restaurantes, lazer, assinaturas e compras.</p>`:'<p>Cadastre sua renda para dividir o mês em 50% para necessidades, 30% para estilo de vida e 20% para objetivos.</p>'}</div>`}
 const cmp=s.spent&&ps.spent?`<p class="card-note">${m===curM()?`Até hoje você gastou ${brl(s.spent)} em ${mLong(m)}. Em ${mLong(prevM)} inteiro foram ${brl(ps.spent)}.`:`Você gastou ${brl(s.spent)} em ${mLong(m)}, ${s.spent<=ps.spent?brl(ps.spent-s.spent)+' a menos':brl(s.spent-ps.spent)+' a mais'} que em ${mLong(prevM)} (${brl(ps.spent)}).`}</p>`:'';
 const body=cats.length?cmp+`<div class="buds">${cats.map(row).join('')}</div>`:`<p class="empty">${s.n?'Nenhum gasto neste mês.':'Importe o extrato do banco ou lance os gastos para ver para onde foi o dinheiro e comparar com os limites de cada categoria.'}</p>`;
 return card('Orçamento por categoria',body+rule,{side:`<div class="chips"><button type="button" class="btn sm" data-act="fin-limits">Limites por categoria</button><button type="button" class="btn sm" data-act="fin-new" data-k="tx">Lançar gasto</button></div>`})}

function cardsCard(m){const F=D.fin;
 const one=c=>{const iv=invoiceTotal(c,m),fu=cardFuture(c,m),fm=Object.keys(fu).filter(k=>k>m).sort().slice(0,6),lim=+c.max||0,over=lim&&iv.v>lim;
  return `<div class="ccard${over?' over':''}" style="${tone(toneIdx(F.cards,c.id))}"><div class="cc-top"><button type="button" class="linkish cc-n" data-act="fin-edit-item" data-k="card" data-id="${c.id}"><i class="tdot" aria-hidden="true"></i>${esc(c.name||'Cartão')}</button><small>${+c.closeDay?'fecha dia '+c.closeDay+', ':''}${+c.dueDay?'vence dia '+c.dueDay:'defina o dia de vencimento'}</small></div>
   <p class="cc-v"><b>${brl(iv.v)}</b> na fatura de ${mLong(m)}${iv.est&&iv.v?' (parcelas já assumidas)':''}</p>
   ${lim?`<div class="meter ${over?'crit':''}"><i style="width:${Math.round(clamp(iv.v/lim,0,1)*100)}%"></i></div><small class="cc-l">${over?`${brl(iv.v-lim)} acima do seu limite de ${brl(lim)}`:`seu limite: ${brl(lim)}, sobram ${brl(lim-iv.v)}`}</small>`:''}
   ${fm.length?`<div class="cc-fu"><span>Parcelas nos próximos meses</span><ul>${fm.map(k=>`<li><small>${mShort(k)}</small><b>${brl(fu[k])}</b></li>`).join('')}</ul></div>`:''}</div>`};
 return card('Cartões de crédito',F.cards.length?`<div class="ccards">${F.cards.map(one).join('')}</div><p class="formula">Importe a fatura em CSV e marque “fatura de cartão”: as compras entram por categoria no mês da fatura, o pagamento da fatura no extrato do banco não conta duas vezes e as parcelas futuras aparecem aqui.</p>`:'<p class="empty">Cadastre o cartão com o dia de fechamento, o de vencimento e um limite que você se permite gastar por mês. A fatura entra nas contas do mês.</p>',{side:`<button type="button" class="btn sm" data-act="fin-new" data-k="card">Novo cartão</button>`})}

function debtsCard(){const F=D.fin,act=F.debts.filter(d=>d.status!=='quitada'),done=F.debts.filter(d=>d.status==='quitada'),ord=F.debtOrder||'juros';
 const sorted=act.slice().sort((a,b)=>ord==='saldo'?(+a.balance||0)-(+b.balance||0):(+b.rate||0)-(+a.rate||0)||(+b.balance||0)-(+a.balance||0));
 const tot=sum(act.map(d=>+d.balance||0)),jur=sum(act.map(d=>(+d.balance||0)*(+d.rate||0)/100)),par=sum(act.map(d=>+d.payment||0));
 const row=(d,i)=>{const h=d.hist||[],first=h[0],drop=first?f2((+first.before||0)-(+d.balance||0)):0,endM=+d.left>0?addMonths(curM(),(+d.left)-((d.paid||{})[curM()]?0:1)):'';
  return `<li class="dv${d.status==='atrasada'?' late':''}"><span class="dv-n"><button type="button" class="linkish" data-act="fin-edit-item" data-k="debt" data-id="${d.id}">${esc(d.name||'Dívida')}</button><small>${esc([d.creditor,+d.rate?num(+d.rate)+'% ao mês':'juros não informados',{atrasada:'atrasada',negociando:'em negociação'}[d.status]||''].filter(Boolean).join(', '))}</small>${i===0&&act.length>1?pill('warn',ord==='saldo'?'Quite primeiro: menor saldo':'Pague primeiro: juros mais altos'):''}</span>
   <span class="dv-v"><b>${brl(+d.balance||0)}</b><small>${+d.payment?`${brl(+d.payment)} por mês${+d.left?`, ${plu(+d.left,'parcela','parcelas')}${endM?', quita em '+mShort(endM):''}`:''}`:'sem parcela definida'}${drop>0?`. Caiu ${brl(drop)} desde ${mShort(first.m)}`:''}</small></span></li>`};
 return card('Dívidas',act.length?`<p class="card-note">Você deve <b>${brl(tot)}</b>. Os juros custam cerca de <b>${brl(jur)}</b> por mês, e as parcelas somam ${brl(par)}.</p><div class="chips" role="group" aria-label="Ordem para quitar">${[['juros','Juros mais altos primeiro'],['saldo','Menor saldo primeiro']].map(([v,l])=>`<button type="button" class="chip ${ord===v?'on':''}" data-act="fin-dorder" data-v="${v}" aria-pressed="${ord===v}">${l}</button>`).join('')}</div><ul class="dvs">${sorted.map(row).join('')}</ul>${done.length?`<p class="formula">${plu(done.length,'dívida quitada','dívidas quitadas')}: ${esc(done.map(d=>d.name).join(', '))}.</p>`:''}`:
  `<p class="empty">${done.length?`Nenhuma dívida em aberto. ${plu(done.length,'dívida quitada','dívidas quitadas')}.`:'Liste cada dívida com o saldo, os juros ao mês e a parcela. O painel mostra o total, quanto os juros custam e qual pagar primeiro. Cartão no rotativo e cheque especial costumam ter os juros mais altos.'}</p>`,{side:`<button type="button" class="btn sm" data-act="fin-new" data-k="debt">Nova dívida</button>`})}

function goalsFinCard(m){const F=D.fin,cm=curM(),lc=lifeCost();
 const one=i=>{const tg=i.kind==='reserva'&&+i.months>0?f2(+i.months*lc.v):+i.target||0,sv=+i.saved||0,pct=tg?clamp(sv/tg,0,1):0,rest=Math.max(0,tg-sv),mo=+i.monthly||0,dnCur=(i.done||{})[cm],eta=rest>0&&mo>0?Math.ceil((rest-(dnCur?0:0))/mo):null,dn=(i.done||{})[m];
  const etaM=eta?addMonths(cm,dnCur?eta:eta-1):'',need=i.by&&rest>0?f2(rest/Math.max(1,monthsBetween(cm,i.by)+(dnCur?0:1))):0;
  const msg=!tg?(i.kind==='reserva'?'Defina quantos meses do custo de vida quer cobrir.':'Defina o valor que quer juntar.'):rest<=0?'Objetivo alcançado.':[eta?`No ritmo de ${brl(mo)} por mês, você chega lá em ${mLong(etaM)}.`:'Defina um aporte mensal para ver quando chega lá.',need?`Para chegar em ${mLong(i.by)}, guarde ${brl(need)} por mês.`:''].filter(Boolean).join(' ');
  return `<div class="invc" style="${tone(toneIdx(F.invest,i.id))}"><div class="invc-top">${ring(pct,60,7)}<div class="invc-t"><button type="button" class="linkish" data-act="fin-edit-item" data-k="invest" data-id="${i.id}">${esc(i.name||'Objetivo')}</button><span>${brl(sv)}${tg?` de ${brl(tg)}`:''}</span>${i.kind==='reserva'&&lc.v?`<small>Cobre ${num(f1(sv/lc.v))} ${f1(sv/lc.v)===1?'mês':'meses'} do seu custo de vida${+i.months?`, a meta é ${plu(+i.months,'mês','meses')}`:''}.</small>`:''}<small>${msg}</small></div></div>
   <div class="invc-b">${tog(dn,dn?`Aporte de ${MES[+m.slice(5,7)-1]} feito`:`Registrar aporte de ${MES_LONG[+m.slice(5,7)-1]}${mo?' ('+brl(mo)+')':''}`,`data-act="fin-aporte" data-id="${i.id}"`)}</div></div>`};
 const reserva=F.invest.some(i=>i.kind==='reserva');
 return card('Reserva e objetivos',(lc.v?`<p class="card-note">Seu custo de vida: <b>${brl(lc.v)}</b> por mês, ${lc.src==='manual'?'informado por você':lc.src==='extrato'?'pela média dos gastos de '+lc.ms.slice().sort().map(mShort).join(', ').replace(/, ([^,]*)$/,' e $1'):'pela soma das contas fixas'}. <button type="button" class="linkish sm" data-act="fin-cost">Ajustar</button></p>`:'')+(F.invest.length?`<div class="invs">${F.invest.map(one).join('')}</div>`:'')+(!reserva?`<div class="fin-note"><h3>Reserva de emergência primeiro</h3><p>O comum é guardar de 3 a 6 meses do custo de vida, e de 6 a 12 meses para quem tem renda variável. Ela fica separada dos outros objetivos.</p><button type="button" class="btn sm" data-act="fin-new" data-k="invest" data-kind="reserva">Criar reserva de emergência</button></div>`:''),{side:`<button type="button" class="btn sm" data-act="fin-new" data-k="invest">Novo objetivo</button>`})}

function yearCard(){const F=D.fin,cm=curM(),A=annualBills(),tot=sum(A.map(b=>+b.amount||0)),pv=provisionMonthly(),inc13=F.incomes.filter(i=>i.freq==='anual');
 const nextOf=b=>{const st=+b.month||1;let m=cm.slice(0,4)+'-'+pad(st);if(m<cm&&!activeIn(b,cm))m=addMonths(m,12);return activeIn(b,cm)?cm:m};
 const rows=A.map(b=>({b,m:nextOf(b)})).sort((a,c)=>a.m<c.m?-1:1);
 const r=x=>{const b=x.b,n=monthsBetween(cm,x.m),parts=clamp(Math.round(+b.parts||1),1,12);return `<li><span class="yr-m"><b>${MES[+x.m.slice(5,7)-1]}</b><small>${x.m.slice(0,4)}</small></span><span class="yr-n"><button type="button" class="linkish" data-act="fin-edit-item" data-k="bill" data-id="${b.id}">${esc(b.name||'Conta do ano')}</button><small>${n<=0?'neste mês':n===1?'no mês que vem':'daqui a '+n+' meses'}${parts>1?`, em ${parts} parcelas de ${brl((+b.amount||0)/parts)}`:''}</small></span><b>${brl(+b.amount||0)}</b></li>`};
 const i13=inc13.length?`<div class="fin-note"><h3>Entradas do ano</h3><ul class="yrs">${inc13.map(i=>`<li><span class="yr-m"><b>${MES[(+i.month||12)-1]}</b><small>${(+i.month||12)>=+cm.slice(5,7)?cm.slice(0,4):+cm.slice(0,4)+1}</small></span><span class="yr-n"><button type="button" class="linkish" data-act="fin-edit-item" data-k="income" data-id="${i.id}">${esc(i.name||'13º salário')}</button><small>${+i.parts>1?`em ${i.parts} parcelas`:'uma vez no ano'}</small></span><b class="pos">${brl(+i.amount||0)}</b></li>`).join('')}</ul>${tot?`<p class="formula" style="margin:0">Usar o 13º nas contas do início do ano evita parcelar IPVA, IPTU e matrícula no cartão.</p>`:''}</div>`:'';
 return card('Despesas do ano',(A.length?`<ul class="yrs">${rows.map(r).join('')}</ul><div class="swrow fin-sw"><span><b>Separar ${brl(pv)} por mês para as contas do ano</b><small>O total de ${brl(tot)} dividido por 12 sai do “Livre” todo mês, para não pesar tudo de uma vez.</small></span><button type="button" class="sw ${F.provision?'on':''}" data-act="fin-flag" data-k="provision" aria-pressed="${!!F.provision}" aria-label="Separar a provisão das contas do ano"></button></div>`:'<p class="empty">Cadastre as contas que vencem uma vez por ano, como IPVA, IPTU, matrícula, material escolar e seguro. Escolha “Uma vez por ano” ao cadastrar a conta.</p>')+i13,{side:`<button type="button" class="btn sm" data-act="fin-new" data-k="bill" data-freq="anual">Conta do ano</button>`})}

function bizCard(m){const F=D.fin,B=F.biz||{},y=m.slice(0,4),s=spendOf(m,'pj'),ms=Array.from({length:12},(_,i)=>y+'-'+pad(i+1)),ano=sum(ms.map(k=>spendOf(k,'pj').inc)),lim=+B.limit||81000,pl=sum(txOfMonth(m).filter(x=>isPJ(x)&&x.amount<0&&(x.cat==='Transferências'||/pr[oó].?labore/i.test(x.desc))).map(x=>-x.amount));
 return card('Empresa (CNPJ)',`<div class="fh-mini biz-mini"><div><span>Faturamento em ${mLong(m)}</span><b>${brl(s.inc)}</b><small>entradas da conta da empresa</small></div><div><span>Faturamento em ${y}</span><b>${brl(ano)}</b><small>${Math.round(ano/lim*100)}% do limite anual de ${brl(lim)}</small></div><div><span>Despesas da empresa</span><b>${brl(s.spent)}</b><small>no mês, sem transferências</small></div><div><span>Pró-labore retirado</span><b>${brl(pl)}</b><small>transferências para você no mês</small></div></div>
  <div class="meter ${ano>lim?'crit':ano>lim*.8?'warn':''}" style="margin-top:12px"><i style="width:${Math.round(clamp(ano/lim,0,1)*100)}%"></i></div>
  <div class="row2" style="margin-top:14px">${fld('Saldo na conta da empresa (R$)',`<input class="in" id="fin-bizbal" type="text" inputmode="decimal" value="${esc(moneyTxt(+B.balance||0))}" data-money="fin.biz.balance">`)}${fld('Limite de faturamento anual (R$)',`<input class="in" id="fin-bizlim" type="text" inputmode="decimal" value="${esc(moneyTxt(lim))}" data-money="fin.biz.limit">`)}</div>
  <p class="formula">O dinheiro da empresa fica fora do “Livre para gastar”. Importe o extrato da conta da empresa escolhendo “Conta da empresa”. Confira o limite anual vigente do MEI e cadastre o DAS como conta mensal na categoria Impostos.</p>`)}

function statementCard(m){const F=D.fin,y=m.slice(0,4),acc=F.bizOn&&ui.finAcc==='pj'?'pj':'pf',L=txOfMonth(m).filter(x=>acc==='pj'?isPJ(x):!isPJ(x)).sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:0),shown=ui.txAll?L:L.slice(0,40);
 const ms=Array.from({length:12},(_,i)=>y+'-'+pad(i+1)),ins=ms.map(k=>spendOf(k,acc).inc),outs=ms.map(k=>spendOf(k,acc).spent);
 const accChips=F.bizOn?`<div class="chips" role="group" aria-label="Conta">${[['pf','Pessoal'],['pj','Empresa']].map(([v,l])=>`<button type="button" class="chip ${acc===v?'on':''}" data-act="fin-acc" data-v="${v}" aria-pressed="${acc===v}">${l}</button>`).join('')}</div>`:'';
 const cn=id=>{const c=byId(F.cards,id);return c?c.name||'cartão':''};
 return card('Extrato de '+monthName(m),`${accChips}${sum(ins)+sum(outs)>0?`<div style="margin:6px 0 14px"><h3 class="sub-h">Entradas e gastos em ${y}</h3>${groupChart({a:ins,b:outs,labels:ms.map(k=>MES[+k.slice(5,7)-1]),aria:'Entradas e gastos por mês'})}</div>`:''}
  ${L.length?`<div class="tx"><table><thead><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th class="n">Valor</th></tr></thead><tbody>${shown.map(x=>`<tr><td>${fmtDM(x.date)}</td><td><button type="button" class="linkish tx-d" data-act="fin-edit-item" data-k="tx" data-id="${x.id}">${esc(x.desc)}</button>${x.card||x.inst?`<small class="tx-s">${esc([cn(x.card),x.inst?`parcela ${x.inst.n} de ${x.inst.of}`:''].filter(Boolean).join(', '))}</small>`:''}</td><td>${sel('tx',x,'cat',CATS.map(c=>[c,c]),'1',`Categoria de ${x.desc||'lançamento'}, ${fmtDM(x.date)}`)}</td><td class="n ${x.amount>0?'pos':''}">${brl(x.amount)}</td></tr>`).join('')}</tbody></table></div>${L.length>40&&!ui.txAll?`<button type="button" class="linkish sm" data-act="tx-all">Ver todos os ${L.length} lançamentos</button>`:''}`:`<p class="empty">Nenhum lançamento em ${mLong(m)}. Importe o extrato do banco em CSV ou OFX, ou lance os gastos à mão.</p>`}`,{side:`<div class="chips"><button type="button" class="btn sm" data-act="fin-new" data-k="tx">Lançar</button><button type="button" class="btn sm primary" data-act="import-statement">Importar extrato</button></div>`})}

function finReviewCard(m,C){const F=D.fin,R=(F.reviews||{})[m]||{},pm=addMonths(m,-1),P=(F.reviews||{})[pm]||{},s=spendOf(m),ps=spendOf(pm),ap=sum(F.invest.map(i=>{const v=(i.done||{})[m];return typeof v==='number'?v:v?+i.monthly||0:0}));
 const inn=s.n?s.inc:C.incGot+C.recvGot,out=s.n?s.spent:C.billsPaid,sav=s.saved+ap,left=f2(inn-out-sav);
 const ch=[...new Set([...Object.keys(s.cats),...Object.keys(ps.cats)])].map(c=>({c,d:(s.cats[c]||0)-(ps.cats[c]||0)})).filter(x=>Math.abs(x.d)>=1).sort((a,b)=>Math.abs(b.d)-Math.abs(a.d)).slice(0,3);
 const ta=(k,label,ph)=>`<label class="fld"><span class="lbl">${label}</span><textarea id="p-fin-reviews-${m}-${k}" class="in" rows="3" placeholder="${esc(ph)}" data-path="fin.reviews.${m}.${k}">${esc(R[k]||'')}</textarea></label>`;
 return card('Revisão de '+monthName(m),`<div class="stat-row"><div><b>${brl(inn)}</b><span>entrou</span></div><div><b>${brl(out)}</b><span>gastou</span></div><div><b>${brl(sav)}</b><span>guardou</span></div><div><b>${brl(left)}</b><span>${left>=0?'sobrou':'faltou'}${m===curM()?' até hoje':''}</span></div></div>
  ${ch.length&&ps.n&&(m<curM()||dimOf(m)-+today().slice(8)<5)?`<p class="card-note">Em relação a ${mLong(pm)}: ${ch.map(x=>`${esc(x.c)} ${x.d>0?'subiu':'caiu'} ${brl(Math.abs(x.d))}`).join('; ')}.</p>`:''}
  ${(P.adjust||'').trim()?`<p class="formula wr-prev">No mês passado você quis ajustar: “${esc(P.adjust.trim())}”</p>`:''}
  <div class="row2 wr">${ta('good','O que funcionou neste mês','Ex.: cozinhar em casa nos dias de semana')}${ta('adjust','O que ajustar no próximo','Ex.: limite de R$ 400 em restaurantes')}</div>`,{side:`<small class="saved">${CHECK}salvo automaticamente</small>`})}

VIEWS.financas=()=>{const m=ui.finMonth,C=finCalc(m),F=D.fin,empty=!F.incomes.length&&!F.bills.length&&!(+F.balance)&&!allTx().length&&!F.invest.length&&!F.debts.length&&!F.cards.length;
 const side=`<div class="daynav fin-month-nav"><button type="button" class="ib" data-act="fin-month" data-d="-1" aria-label="Mês anterior">${CHL}</button><span class="cap mname">${monthName(m)}</span><button type="button" class="ib" data-act="fin-month" data-d="1" aria-label="Próximo mês">${CHR}</button>${m!==curM()?'<button type="button" class="btn sm" data-act="fin-month" data-d="0">Mês atual</button>':''}</div>`;
 return pageHead('financas','Quanto entra, as contas, o orçamento, o cartão, as dívidas, a reserva e as contas do ano.',side)+
 (m!==curM()?`<p class="fin-other">Você está vendo ${mLong(m)}. ${m<curM()?'Marcar algo aqui é só registro: o saldo de hoje não muda.':'Marcar algo aqui como pago ou recebido já mexe no saldo de hoje.'}</p>`:'')+finChips()+
 (empty?finStart():finHero(m,C)+moneyBreakdown(m,C))+
 (empty?`<div class="grid g2 top">${incomeCard(m,C)}${billsCard(m,C)}</div>`:'')+
 (empty?card('Quando quiser, cadastre também',`<p class="card-note">Cada item abre a sua parte nesta página: orçamento, cartões, dívidas, reserva, contas do ano e extrato.</p><div class="chips fin-more"><button type="button" class="btn sm" data-act="import-statement">Importar extrato</button><button type="button" class="btn sm" data-act="fin-new" data-k="tx">Lançar gasto</button><button type="button" class="btn sm" data-act="fin-new" data-k="card">Cartão de crédito</button><button type="button" class="btn sm" data-act="fin-new" data-k="debt">Dívida</button><button type="button" class="btn sm" data-act="fin-new" data-k="invest" data-kind="reserva">Reserva de emergência</button><button type="button" class="btn sm" data-act="fin-new" data-k="bill" data-freq="anual">Conta do ano</button></div>`)+(F.bizOn?bizCard(m):'')
 :`<div class="pv-row fin-cols ord-g" data-bal><div class="pv-col"><div class="ord-o" style="--o:1">${incomeCard(m,C)}</div><div class="ord-o" style="--o:6">${goalsFinCard(m)}</div></div><div class="pv-col"><div class="ord-o" style="--o:2">${billsCard(m,C)}</div><div class="ord-o" style="--o:3">${cardsCard(m)}</div><div class="ord-o" style="--o:4">${debtsCard()}</div><div class="ord-o" style="--o:5" data-bal-item>${yearCard()}</div></div></div>
 ${budgetCard(m,C)}
 ${F.bizOn?bizCard(m):''}
 ${statementCard(m)}
 <details class="fin-fold"><summary><span>Revisão de ${esc(monthName(m))}</span><small>Abrir comparativo e anotações do mês</small></summary><div class="fin-fold-body">${finReviewCard(m,C)}</div></details>`)+
 `<div class="grid g2 zone">${goalsBlock('financas')}${stepsBlock('financas')}</div>`};

/* Mente saiu do painel. Os registros antigos continuam guardados nos dados (core.mind) e voltam no backup. */
function normMind(m){m=m&&typeof m==='object'&&!Array.isArray(m)?m:{};const arr=x=>Array.isArray(x)?x:[];
 m.tags=arr(m.tags).filter(x=>typeof x==='string'&&x.trim());
 m.signals=arr(m.signals).filter(x=>x&&x.text).map(x=>({id:x.id||uid(),text:String(x.text)}));
 m.contacts=arr(m.contacts).filter(x=>x&&(x.name||x.phone)).map(x=>({id:x.id||uid(),name:String(x.name||''),phone:String(x.phone||'')}));
 m.items=arr(m.items).filter(x=>x&&x.text).map(x=>({id:x.id||uid(),text:String(x.text),done:!!x.done,date:x.date||''}));
 for(const k of['plan','next','who','homework','last'])m[k]=typeof m[k]==='string'?m[k]:'';return m}
const unitTxt=(v,u)=>u==='vezes'?(+v===1?'vez':'vezes'):u;
const hasWriting=d=>!!(d&&((d.note||'').trim()||(d.grat||[]).some(x=>(x||'').trim())||(d.th||[]).length));

/* ---------- Saúde ---------- */
const sleepIcons={
 moon:'M21 13A9 9 0 1 1 11 3a7.5 7.5 0 0 0 10 10Z',
 sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
 target:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 low:'M5 5l14 14M7 19h12V7',tune:'M3 7h5m4 0h9M3 17h10m4 0h4M8 4v6m9 4v6'
};
const sleepIcon=k=>`<span class="sleep-icon">${svgI(sleepIcons[k])}</span>`;
function sleepTargets(){
 const s=D.core.settings;
 return {goal:+s.sleepGoal||7,min:+s.sleepMin||6}
}
function checkSleepGoal(f){
 const {goal,min}=f.elements;
 const invalid=min.valueAsNumber>goal.valueAsNumber;
 $('#hsg-error',f).hidden=!invalid;
 if(invalid)min.setAttribute('aria-invalid','true');else min.removeAttribute('aria-invalid');
 return !invalid
}
function sleepGoalModal(){
 const {goal,min}=sleepTargets();
 return `<h2>Metas de sono</h2><form class="stack" data-form="health-sleep-goal">
  ${fld('Meta por noite (horas)',`<input class="in" name="goal" id="hsg-goal" type="number" step="0.5" min="4" max="12" value="${goal}" required>`)}
  ${fld('Mínimo por noite (horas)',`<input class="in" name="min" id="hsg-min" type="number" step="0.5" min="3" max="10" value="${min}" required aria-describedby="hsg-error">`)}
  <p id="hsg-error" role="alert" hidden>O mínimo não pode superar a meta.</p>
  <div class="m-foot"><button type="button" class="btn" data-act="close-modal">Cancelar</button><button type="submit" class="btn primary">Aplicar</button></div></form>`
}
function sleepDate(){
 const ref=refDay();
 return ui.healthDate&&ui.healthYear===ui.year&&ui.healthDate<=ref?ui.healthDate:ref
}
function sleepTimes(dt){
 const d=dayGet(dt);
 return {sleepStart:d?.sleepStart||'',sleepEnd:d?.sleepEnd||''}
}
const sameSleep=(a,b)=>a.sleepStart===b.sleepStart&&a.sleepEnd===b.sleepEnd;
const sleepHours=d=>validSleepTime(d.sleepStart)&&validSleepTime(d.sleepEnd)?sleepH(d):null;
function sleepSummary(d){
 const {goal,min}=sleepTargets(),h=sleepHours(d);
 if(h==null)return `<b>—</b><span class="${d.sleepStart&&d.sleepEnd?'invalid':''}">${d.sleepStart&&d.sleepEnd?'Confira os horários. A duração deve ser maior que zero e de até 16 horas.':'Informe os dois horários'}</span>`;
 const gap=hmMin(Math.round(Math.abs(h-(h<min?min:goal))*60));
 return `<b>${hm(h)}</b><span class="${h>=goal?'hit':h<min?'low':''}">${h===goal?'Meta atingida':h>goal?gap+' acima da meta':h<min?gap+' abaixo do mínimo':gap+' abaixo da meta'}</span>`
}
function nightSaveState(dt,st){
 const base=sleepTimes(dt),draft=ui.sleepDrafts.get(dt);
 if(draft&&sameSleep(draft.base,base))return {kind:'draft',text:'Alterações não salvas. Use “Salvar noite” para gravar.'};
 if(!base.sleepStart&&!base.sleepEnd)return {kind:'empty',text:'Sem registro para esta noite.'};
 if(st==='error'||store.bad.has('log-'+dt.slice(0,4)))return {kind:'error',text:'Não foi possível confirmar o salvamento.'};
 if(st!=='saved')return {kind:'saving',text:'Salvando…'};
 return {kind:'saved',text:'Horários salvos.'}
}
function sleepEditor(dt,ref){
 const base=sleepTimes(dt),draft=ui.sleepDrafts.get(dt),d=draft&&sameSleep(draft.base,base)?draft:base;
 const date=dt===today()?'Hoje':dt===addDays(today(),-1)?'Ontem':capFirst(wdShort(dt));
 const field=(icon,label,key)=>`<label>${sleepIcon(icon)} ${label}<input type="time" required class="in" id="night-${key}" name="${key}" value="${esc(d[key])}"></label>`;
 return `<form class="pv-card night-editor" id="health-sleep-card" data-form="health-record" data-date="${dt}" data-start="${esc(base.sleepStart)}" data-end="${esc(base.sleepEnd)}">
  <header class="pv-card-h"><h3 id="night-date" tabindex="-1">${esc(date)} · ${esc(fmtDateY(dt))}</h3>
   <div class="night-pager"><button type="button" class="ib" data-act="health-day" data-d="-1" aria-label="Dia anterior">${CHL}</button>
   <button type="button" class="ib" data-act="health-day" data-d="1" ${dt>=ref?'disabled':''} aria-label="Próximo dia">${CHR}</button></div></header>
  <div class="night-summary" id="night-summary" tabindex="-1" aria-live="polite">${sleepSummary(d)}</div>
  <div class="night-fields">${field('moon','Dormi às','sleepStart')}${field('sun','Acordei às','sleepEnd')}</div>
  <p class="night-help">A data do registro é o dia em que você acordou.</p>
  <p class="night-help" id="night-state" role="status" aria-atomic="true"></p>
  <div class="night-actions"><button type="submit" class="btn-acc" id="night-save">${CHECK} Salvar noite</button>
  <button type="button" class="linkish" data-act="health-clear" ${base.sleepStart||base.sleepEnd||d.sleepStart||d.sleepEnd?'':'hidden'}>Limpar</button></div>
 </form>`
}
function sleepChart(dt,ref){
 const {goal,min}=sleepTargets();
 const end=addDays(ref,-7*Math.floor(daysBetween(dt,ref)/7)),week=lastDays(7,end);
 const hours=week.map(date=>sleepHours(sleepTimes(date))),scale=Math.max(goal,...hours)+2;
 const bars=week.map((date,i)=>{
  const h=hours[i],status=h==null?'empty-night':h>=goal?'hit':h<min?'low':'mid';
  const lab=fmtFull(date)+', '+(h==null?'sem registro completo':h>=goal?'na meta':h<min?'abaixo do mínimo':'abaixo da meta');
  return `<button type="button" class="night-bar ${status}" data-act="health-night" data-date="${date}" aria-pressed="${date===dt}" aria-description="${esc(lab)}" style="--duration:${f1(100*h/scale)}%">
   <b>${h==null?'—':hm(h)}</b><i></i><span>${esc(wdShort(date))} <strong>${+date.slice(8)}</strong></span></button>`
 }).join('');
 return `<section class="pv-card night-chart" aria-label="Duração por noite">
  <header class="pv-card-h"><div><h3>Duração por noite</h3><p class="pv-card-sub">Escolha uma noite para editar.</p></div><div class="night-pager">
   <button type="button" class="ib" data-act="health-week" data-d="-1" aria-label="7 dias anteriores">${CHL}</button>
   <span>${esc(fmtDateY(week[0]))} – ${esc(fmtDateY(end))}</span>
   <button type="button" class="ib" data-act="health-week" data-d="1" ${end>=ref?'disabled':''} aria-label="7 dias seguintes">${CHR}</button></div></header>
  <div class="night-bars" style="--goal:${f1(100*goal/scale)}%;--goal-ratio:${goal/scale}">${bars}</div>
  <div class="night-key"><span class="hit">Na meta</span><span class="mid">Abaixo da meta</span><span class="low">Abaixo do mínimo</span><span class="goal-line">${hm(goal)}</span></div>
 </section>`
}
function healthSleep(ref){
 const {goal,min}=sleepTargets(),dt=sleepDate();
 const nights=lastDays(30,ref).map(date=>sleepHours(sleepTimes(date))).filter(h=>h!=null);
 const stat=(icon,value,label)=>`<div class="pv-card night-stat" data-stat="${icon}">${sleepIcon(icon)}<div><b>${value}</b><span>${label}</span></div></div>`;
 return `<section class="health-sleep" aria-label="Sono">
  <header class="pv-card-h"><h2>Sono</h2><div class="night-targets"><span>Meta <b>${hm(goal)}</b></span><span>Mínimo <b>${hm(min)}</b></span>
   <button type="button" class="btn-clean sm" data-act="health-goal-toggle" aria-label="Ajustar metas de sono">${sleepIcon('tune')} Ajustar</button></div></header>
  <div class="night-layout">${sleepEditor(dt,ref)}${sleepChart(dt,ref)}</div>
  ${alertList(alerts().filter(a=>a.p==='saude'&&a.summary?.title==='Sono'),true)}
  <div class="pv-card-h night-period"><h3>${ref===today()?'Últimos 30 dias':'30 dias até '+esc(fmtDateY(ref))}</h3>
   ${dt!==today()?`<button type="button" class="btn-clean sm" data-act="health-today">Voltar para hoje</button>`:''}</div>
  <div class="night-stats">${stat('clock',nights.length?hm(avg(nights)):'—','Média por noite')}
   ${stat('target',nights.length?`${nights.filter(h=>h>=goal).length} de ${nights.length}`:'—','Noites na meta')}
   ${stat('low',nights.length?nights.filter(h=>h<min).length:'—','Abaixo do mínimo')}</div></section>`
}
function chooseSleepDate(dt,fromChart=false){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(dt)||dt>refDay()||iso(parseISO(dt))!==dt)return;
 ui.healthYear=ui.year;ui.healthDate=dt===refDay()?null:dt;
 render();
 if(!fromChart&&dt===refDay()){
  // A seta de avanço fica desativada e o botão de retorno desaparece.
  $('#night-date')?.focus({preventScroll:true});
  $('#health-sleep-card')?.scrollIntoView({block:'start'})
 }else if(fromChart){
  const editor=$('#health-sleep-card');
  if(editor&&editor.getBoundingClientRect().top<0){
   editor.scrollIntoView({block:'start'});$('#night-sleepStart').focus({preventScroll:true})
  }
 }
}
const nightBase=f=>({sleepStart:f.dataset.start,sleepEnd:f.dataset.end});
const nightInput=f=>({sleepStart:f.elements.sleepStart.value,sleepEnd:f.elements.sleepEnd.value});
function draftNight(f){
 const dt=f.dataset.date,base=nightBase(f),d=nightInput(f);
 if(sleepHours(d)!=null){
  f.elements.sleepEnd.removeAttribute('aria-invalid');
  f.elements.sleepEnd.removeAttribute('aria-describedby')
 }
 if(sameSleep(base,d))ui.sleepDrafts.delete(dt);else ui.sleepDrafts.set(dt,{base,...d});
 setSave(store.state,store.lastErr);
 $('.night-summary',f).innerHTML=sleepSummary(d);
 $('[data-act="health-clear"]',f).hidden=!(base.sleepStart||base.sleepEnd||d.sleepStart||d.sleepEnd)
}
function writeNight(dt,expected,next){
 if(dt!==sleepDate()||dt>today()||!sameSleep(sleepTimes(dt),expected)){
  ui.sleepDrafts.delete(dt);render();toastWarn('O registro mudou. Confira os horários antes de salvar.');return false
 }
 if(!sameSleep(expected,next)){
  const d=dayMut(dt);
  for(const k of ['sleepStart','sleepEnd']){if(next[k])d[k]=next[k];else delete d[k]}
 }
 ui.sleepDrafts.delete(dt);render();return true
}
function saveNight(f){
 const d=nightInput(f);
 if(sleepHours(d)==null){
  dismissNotice();
  const end=f.elements.sleepEnd;
  end.setAttribute('aria-invalid','true');end.setAttribute('aria-describedby','night-summary');
  const summary=$('.night-summary',f);
  summary.focus({preventScroll:true});
  summary.scrollIntoView({block:'center'});return
 }
 writeNight(f.dataset.date,nightBase(f),d)
}
function clearNight(f){
 const dt=f.dataset.date,base=nightBase(f),draft=ui.sleepDrafts.get(dt);
 if(!base.sleepStart&&!base.sleepEnd){ui.sleepDrafts.delete(dt);render();return}
 if(!writeNight(dt,base,{sleepStart:'',sleepEnd:''}))return;
 toast('Registro de sono removido.',()=>{
  const current=sleepTimes(dt);
  if(current.sleepStart||current.sleepEnd||ui.sleepDrafts.has(dt)){toastWarn('Já há novos horários para essa noite.');return}
  const day=dayMut(dt);
  if(base.sleepStart)day.sleepStart=base.sleepStart;
  if(base.sleepEnd)day.sleepEnd=base.sleepEnd;
  if(draft)ui.sleepDrafts.set(dt,draft);
  render()
 })
}
VIEWS.saude=()=>{const t=today(),rd=refDay(),sleepCard=healthSleep(rd);
 const wkDays=weekDays(t),sHabits=activeHabits().filter(h=>h.pillar==='saude');
 const healthWeek=h=>`<div class="health-week">${wkDays.map(d=>{
  const pause=!scheduled(h,d),disabled=d>t||pause,done=habitDone(h,d),check=h.type==='check';
  const status=pause?'descanso':done?'meta cumprida':hval(h,d)?'registrado, abaixo da meta':'sem registro';
  const label=wdShort(d)+', '+h.name+', '+fmtDate(d)+': '+status+(!check&&!disabled?'. Abrir o dia':'');
  return `<button type="button" class="health-day${done?' done':hval(h,d)?' partial':''}${d===t&&!pause?' current':''}" data-act="${check?'toggle-habit':'goto-day'}" data-h="${h.id}" data-date="${d}" aria-label="${esc(label)}" ${check?`aria-pressed="${done}"`:''} ${disabled?'disabled':''}>${esc(wdShort(d))}</button>`
 }).join('')}</div>`;
 const bodyCard=`<section class="pv-card"><div class="pv-card-h"><h2>Rotina do corpo</h2><button type="button" class="btn-clean sm" data-act="add-habit" data-p="saude">+ Novo hábito</button></div>
  ${sHabits.length?`<div style="display:flex;flex-direction:column;gap:12px">${sHabits.map(h=>{const isN=h.type==='num',planned=wkDays.filter(d=>scheduled(h,d)),wkCnt=planned.filter(d=>habitDone(h,d)).length,on=habitDone(h,t),st=streak(h);
   const rest=!scheduled(h,t),restLabel='<span class="soft">Descanso hoje</span>';
   if(isN){const raw=hasHabitRec(h,t)?hval(h,t):null,tgt=+h.goal||1,stp=stepOf(h),segT=clamp(Math.round(tgt/stp),4,10),segF=Math.min(segT,Math.round((raw||0)/stp));
    return `<div class="pv-softbox"><div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap"><div><div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><button type="button" class="linkish" data-act="edit-habit" data-id="${h.id}">${habitName(h)}</button>${rest?'':`<span class="pv-badge ${on?'ok':''}">${raw!=null?num(raw):'—'} / ${num(tgt)} ${esc(h.unit||'')}</span>`}</div><div style="font-size:0.75rem;color:var(--muted);margin-top:2px">${wkCnt} de ${planned.length} dias na meta nesta semana</div></div>${rest?restLabel:`<div style="display:flex;align-items:center;gap:6px"><button type="button" class="step-btn" style="background:var(--surface)" data-act="num-step" data-h="${h.id}" data-date="${t}" data-d="-1" aria-label="Diminuir ${esc(h.name)}">−</button><button type="button" class="btn-acc sm" data-act="num-step" data-h="${h.id}" data-date="${t}" data-d="1">+ ${num(stp)} ${esc(h.unit||'')}</button></div>`}</div>
     ${rest?'':`<div class="pv-segbar" style="grid-template-columns:repeat(${segT},minmax(0,1fr))">${Array.from({length:segT},(_,si)=>`<span style="background:${si<segF?'var(--acc)':'var(--surface)'}"></span>`).join('')}</div>`}
     ${healthWeek(h)}</div>`}
   return `<div class="pv-softbox"><div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap"><div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><button type="button" class="linkish" data-act="edit-habit" data-id="${h.id}">${habitName(h)}</button><span class="pv-badge">${h.per==='semana'&&+h.goal?`${wkCnt} de ${h.goal} na semana`:`${wkCnt} ${wkCnt===1?'dia':'dias'} nesta semana`}</span>${st>=2?`<span style="font-size:0.75rem;font-weight:550;color:var(--acc)">${st} dias seguidos</span>`:''}</div>${rest?restLabel:`<button type="button" class="btn-act${on?' on':''}" data-act="toggle-habit" data-h="${h.id}" data-date="${t}">${on?CHECK+'Feito hoje':'Marcar hoje'}</button>`}</div>
    ${healthWeek(h)}</div>`}).join('')}</div>`
   :'<p class="empty">Nenhum hábito corporal ativo no momento.</p>'}</section>`;
 return `<div class="pv-page">${pageHead('saude','Sono, rotina do corpo, metas e agenda de cuidados.')}${careNotices()}${sleepCard}<div class="pv-row" data-bal><div class="pv-col">${bodyCard}</div><div class="pv-col">${datedAgenda("care")}${goalsBlock('saude')}<div data-bal-item>${stepsBlock('saude','Consultas, exames e cuidados','Novo cuidado')}</div></div></div></div>`};

/* ---------- Leituras ---------- */
/* Leitura de hoje: o mesmo registro do hábito "Páginas lidas" do check-in. */
function readToday(pl,compact=false){const h=habit('paginas'),t=today();if(!h)return '';
 const cls=compact?'rtoday hoje-pages':'rtoday';
 if(h.off)return `<div class="${cls}"><div class="rt-l"><b>Leitura de hoje</b><span>O registro de páginas está desligado.</span></div><a class="linkish sm" href="#ajustes" data-goto="habitos">Ligar em Escolher hábitos</a></div>`;
 const b=currentBook(),{own,total,credits}=pageAllocation(t),v=b?own:total,min=pl?.perDay||0;
 const sub=min?(v>=min?`mínimo de ${min} páginas cumprido`:`mínimo de ${min} páginas`):'';
 const key=b?`data-reading="${esc(b.id)}"`:'';
 const limit=b&&+b.pages>0?own+Math.max(0,+b.pages-(+b.page||0)):1e6;
 return `<div class="${cls}"><div class="rt-l"><b id="rt-t">${b?'Páginas hoje neste livro':'Total de páginas hoje'}</b>${sub&&!compact?`<span>${sub}</span>`:''}</div><span class="step" role="group" aria-labelledby="rt-t"><button type="button" data-act="num-step" data-h="paginas" data-date="${t}" ${key} data-d="-1" aria-label="Diminuir páginas lidas hoje" ${v<=0?'disabled':''}>−</button><label for="rt-paginas"><input id="rt-paginas" type="number" min="0" max="${limit}" step="1" inputmode="numeric" value="${v||''}" placeholder="0" aria-labelledby="rt-t" ${key} data-day="${t}" data-k="h.paginas"></label><button type="button" data-act="num-step" data-h="paginas" data-date="${t}" ${key} data-d="1" aria-label="Aumentar páginas lidas hoje" ${v>=limit?'disabled':''}>+</button></span></div>${total?`<details class="page-log"><summary>Total de hoje · ${num(total)} pág.</summary><ul>${pageLines(credits)}</ul></details>`:''}`
}
// Corrigir primeiro os créditos mais recentes desta obra. O restante é saldo inicial.
function creditPages(b,old,now){
 const h=habit('paginas'),diff=Math.round(now-old);
 if(!diff||!h||currentBook()?.id!==b.id)return;
 const t=today();
 if(diff>0){
  if(h.off)return;
  const {total,credits}=pageAllocation(t,b),day=dayMut(t);
  addReadingCredit(credits,b.id,diff);
  day.h.paginas=f2(total+diff);saveReadingCredits(day,credits);
  return
 }
 let left=-diff;
 const dates=Object.keys(D).filter(k=>/^log-\d{4}$/.test(k))
  .flatMap(k=>Object.keys(D[k].days)).filter(dt=>dt<=t&&dayGet(dt)?.h?.paginas>0).sort().reverse();
 for(const dt of dates){
  const {total,credits}=pageAllocation(dt,b);
  const removed=removeReadingCredits(credits,left,b.id);
  if(!removed)continue;
  const day=dayMut(dt),next=f2(total-removed);
  if(next)day.h.paginas=next;else delete day.h.paginas;
  saveReadingCredits(day,credits);
  left=f2(left-removed);if(!left)break
 }
}
/* Calendário de leitura: o mês inteiro, cada dia com as páginas lidas. */
const readMonthOf=()=>ui.readMonth||today().slice(0,7);
function readNav(){const m=readMonthOf(),cur=today().slice(0,7);return `<div class="daynav"><button type="button" class="ib" data-act="read-month" data-d="-1" aria-label="Mês anterior">${CHL}</button><span class="cap mname">${monthName(m)}</span><button type="button" class="ib" data-act="read-month" data-d="1" aria-label="Próximo mês" ${m>=cur?'disabled':''}>${CHR}</button></div>`}
function readCal(h,min){
 const m=readMonthOf(),t=today(),Y=+m.slice(0,4),M=+m.slice(5,7),n=new Date(Y,M,0).getDate(),first=(new Date(Y,M-1,1).getDay()+6)%7;
 const days=Array.from({length:n},(_,i)=>m+'-'+pad(i+1)),vals=days.map(d=>d>t?null:hval(h,d));
 const read=vals.filter(v=>v>0),mx=read.length?Math.max(...read):0,tot=sum(read),best=mx?days[vals.indexOf(mx)]:'';
 const stats=readingStats([[num(tot),tot===1?'página no mês':'páginas no mês'],[num(read.length),read.length===1?'dia de leitura':'dias de leitura'],[mx?num(mx):'—',mx?'pág. em '+fmtDate(best)+' · melhor dia':'melhor dia']]);
 const weekdays=['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'];
 const rows=[];
 // Semanas de segunda a domingo. As células vazias não trazem páginas de outro mês.
 for(let start=-first;start<n;start+=7){
  let week=0,cells='';
  for(let i=start;i<start+7;i++){
   if(i<0||i>=n){cells+='<span aria-hidden="true"></span>';continue}
   const d=days[i],v=vals[i],fut=v==null,hit=min>0&&(d===t&&currentBook()?pageAllocation(d).own:v)>=min;
   week+=v||0;
   const lab=`${wdName(d)}: ${fut?'ainda não chegou':v?plu(v,'página','páginas'):'sem leitura'}${hit?', atingiu a referência atual':''}`;
   cells+=`<button type="button" class="rc${fut?' fut':''}${d===t?' today':''}${hit?' hit':''}" ${fut?'disabled':`data-act="goto-day" data-h="${h.id}" data-date="${d}"`} data-tip="${esc(lab)}">
    <span class="rc-d" aria-hidden="true"><span class="rc-label">${weekdays[i-start]} </span>${i+1}</span>${v?`<i aria-hidden="true" style="height:${Math.max(8,v/mx*90)}%"></i><b aria-hidden="true">${num(v)}</b>`:''}<span class="sr-only">${esc(lab)}</span></button>`
  }
  rows.push(`<div class="rc-week">${cells}<strong class="rc-total"><span class="rc-label" aria-hidden="true">Total</span><span class="sr-only">Total da semana no mês: </span>${week?num(week):'–'}</strong></div>`)
 }
 return `<div class="rcal">${stats}<div class="rc-cal" role="region" aria-label="Páginas por dia e totais semanais" tabindex="0">
  <div class="rc-grid">${[...weekdays,'Pág.'].map(x=>`<span class="rc-wd" aria-hidden="true">${x}</span>`).join('')}${rows.join('')}</div></div>
  <div class="rc-key"><span>Os totais semanais incluem só os dias deste mês.</span>${min?`<span><i></i> Referência atual de ${plu(min,'página','páginas')}</span>`:''}</div></div>`
}
/* ---------- ordenação das listas ---------- */
const SORTS={book:[['','Ordem de cadastro'],['title','Título (A a Z)'],['author','Autor (A a Z)'],['pages-','Mais páginas'],['pages','Menos páginas'],['rating-','Mais estrelas'],['end-','Terminados mais recentes']],
 media:[['','Ordem de cadastro'],['title','Título (A a Z)'],['rating-','Mais estrelas'],['date-','Vistos mais recentes'],['kind','Tipo']]};
const COLL=new Intl.Collator('pt-BR',{sensitivity:'base',numeric:true});
function sortItems(l,key){if(!key)return l;const desc=key.endsWith('-'),k=desc?key.slice(0,-1):key,numK=k==='pages'||k==='rating',val=x=>numK?(+x[k]||0):String(x[k]||'').trim(),empty=x=>!val(x);
 return l.slice().sort((a,b)=>{const ea=empty(a),eb=empty(b);if(ea!==eb)return ea?1:-1;const va=val(a),vb=val(b),c=numK?va-vb:COLL.compare(va,vb);return desc?-c:c})}
const sortKey=(ent,slot=ent,def='')=>{const S=D.core.settings.sort||{},v=S[slot]!=null?S[slot]:(S[ent]||def);return SORTS[ent].some(o=>o[0]===v)?v:''};
const sortSel=(ent,label,slot=ent,skip=[],def='')=>{
 const options=SORTS[ent].filter(([v])=>!skip.includes(v)),selected=sortKey(ent,slot,def);
 const current=options.find(([v])=>v===selected)||options[0];
 return `<label class="sortsel"><span>Ordenar</span><span class="sort-choice"><select id="sort-${slot}" class="in" data-path="core.settings.sort.${slot}" aria-label="${label}"><optgroup label="${label}"><legend hidden>${label}</legend>${options.map(([v,l])=>`<option value="${v}"${selected===v?' selected':''}>${l}</option>`).join('')}</optgroup></select><span class="sort-current" aria-hidden="true">${esc(current[1])}</span></span></label>`;
};
function readingStats(items){
 return `<div class="reading-stats">${items.map(([value,label])=>`<div><b>${esc(value)}</b><span>${esc(label)}</span></div>`).join('')}</div>`
}
function readingSummary(annual,y){
 const list=annual.completed.slice().sort((a,b)=>b.end.localeCompare(a.end));
 const nav=`<div class="daynav"><button type="button" class="ib" data-act="year" data-d="-1" aria-label="Ano anterior">${CHL}</button><b aria-live="polite">${y}</b><button type="button" class="ib" data-act="year" data-d="1" aria-label="Próximo ano" ${+y>=curYear()?'disabled':''}>${CHR}</button></div>`;
 const stats=readingStats([[num(list.length),list.length===1?'livro lido':'livros lidos'],[num(annual.pages),annual.pages===1?'página':'páginas'],[num(annual.monthly),'livros por mês']]);
 const history=list.length?`<div class="year-covers" role="group" aria-label="Livros concluídos em ${y}">${list.map(b=>{
  const label=esc([b.title||'Sem título',b.author,fmtDate(b.end),+b.pages>0?num(b.pages)+' pág.':'Sem paginação'].filter(Boolean).join(' · '));
  return `<button type="button" class="item year-cover" data-act="open-book" data-id="${esc(b.id)}" title="${label}" aria-label="${label}">${coverHTML(b,{compact:true})}</button>`
 }).join('')}</div>`:`<p class="empty">Nenhum livro concluído em ${y}.</p>`;
 return card('Seu ano de leitura',stats+history,{side:nav,cls:'reading-year'})
}
function readingPlanCard(cb,pl,pace){
 const prompt='<p class="empty">Marque um livro como “Lendo” e informe o total de páginas para calcular quantas páginas ler por dia.</p>';
 if(!cb)return `<div class="plan">${prompt}${readToday(null)}</div>`;
 const eta=pl&&pace>0&&pl.left>0?addDays(today(),Math.ceil(pl.left/pace)):null;
 const due=!pl||!cb.deadline?'Sem prazo':pl.days<=0?'Prazo vencido em '+fmtDate(cb.deadline):`${plu(pl.days,'dia','dias')} até ${fmtDate(cb.deadline)}`;
 const progress=pl?`<div class="plan-n"><span>${plu(pl.left,'página restante','páginas restantes')}</span><span>${due}</span></div>
`:'<p class="empty">Informe o total de páginas para calcular o plano.</p>';
 const note=pl?.left===0?'Você chegou ao fim. Abra o livro e marque como lido.':eta?`Ritmo de ${num(pace)} pág/dia nos últimos 7 dias · Término em <b>${fmtDate(eta)}</b>`:'As páginas de hoje avançam esta leitura automaticamente.';
 return `<div class="plan">${activeBookCard(cb,pl,true,false)}${progress}
  <div class="row3 plan-f">${fld('Página atual',inp('book',cb,'page',{type:'number',step:'1',live:'1'}))}${fld('Total de páginas',inp('book',cb,'pages',{type:'number',step:'1',live:'1'}))}${fld('Prazo',inp('book',cb,'deadline',{type:'date',live:'1'}))}</div>
  <p class="formula">${note}</p></div>`
}
VIEWS.leituras=()=>{const bs=D.lib.books,cb=currentBook(),pl=readingPlan(cb),y=String(ui.year),h=habit('paginas'),pace=recentPace();
 const reading=bs.filter(b=>b.status==='lendo'),annual=readingYear(bs,y),readC=bs.filter(b=>b.status==='lido'&&b.end?.startsWith(y)).length,wantC=bs.filter(b=>b.status==='quero').length;
 const sf=ui.bookStatus||'todos',q=normTxt(ui.bookSearch||'').trim(),hasFilter=sf!=='todos'||q.length>0;
 const fBs=sortItems(bs.filter(b=>(sf==='todos'||(sf==='sem-data'?b.status==='lido'&&!b.end:b.status===sf))&&(sf!=='lido'||b.end?.startsWith(y))&&(!q||normTxt((b.title||'')+' '+(b.author||'')+' '+(b.notes||'')).includes(q))),sortKey('book','book_shelf'));
 const plan=readingPlanCard(cb,pl,pace);
 const curSwitcher=reading.length?`<section class="pv-card compact"><div class="pv-card-h"><h2>Em leitura (${reading.length})</h2><span style="font-size:0.75rem;color:var(--muted)">${reading.length>1?"Escolha o livro do plano":""}</span></div><div class="reading-switcher">${reading.map(b=>{const isCur=cb&&cb.id===b.id;return `<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:var(--panel-padding);border-radius:12px;background:var(--soft);border:1px solid ${isCur?'var(--acc)':'transparent'}"><button type="button" data-act="open-book" data-id="${b.id}" style="display:flex;align-items:center;gap:10px;min-width:0;flex:1;background:none;border:0;padding:0;text-align:left"><span style="width:36px;flex:none">${coverHTML(b,{compact:true})}</span><span style="min-width:0"><span style="display:block;font-size:0.8125rem;font-weight:550;color:var(--ink);overflow-wrap:anywhere">${esc(b.title||'Sem título')}</span><span style="display:block;overflow-wrap:anywhere;font-size:0.75rem;color:${isCur?'var(--acc)':'var(--muted)'}">${+b.page||0}/${+b.pages||0} pág</span></span></button>${isCur?'<span class="pv-badge ok">Atual</span>':`<button type="button" class="btn-clean sm" data-act="set-current" data-id="${b.id}">Usar</button>`}</div>`}).join('')}</div></section>`:'';
 const bar=bs.length?`<div class="pv-list-tools" style="margin-bottom:14px"><div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px"><div class="seg-clean" role="group" aria-label="Filtrar livros por situação">${[['todos',`Todos (${bs.length})`],['lendo',`Lendo (${reading.length})`],['quero',`Quero ler (${wantC})`],['lido',`Lidos (${readC})`],...(!bs.some(b=>b.status==='lido'&&!b.end)?[]:[['sem-data','Sem data']])].map(([k,l])=>`<button type="button" data-act="book-status" data-v="${k}" class="${sf===k?'active':''}" aria-pressed="${sf===k}">${l}</button>`).join('')}</div></div><div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px"><input id="book-search" class="in-clean sm" style="width:190px" type="search" value="${esc(ui.bookSearch||'')}" placeholder="Título ou autor" aria-label="Buscar livros na estante" data-bsearch="1">${fBs.length>1?sortSel('book','Ordenar acervo','book_shelf'):''}</div></div>`:'';
 const stLbl={lendo:'Em leitura',quero:'Quero ler',lido:'Lido'};
 const limit=ui.shelfCount||48;
 let hasMore=false;
 const bookGroup=(items,label)=>{if(items.length>limit)hasMore=true;return items.length?`<section class="shelf-group"><h3>${label} <small>${items.length}</small></h3><div class="shelf">${items.slice(0,limit).map(b=>{const pg=+b.pages||0,pgTx=b.status==='lendo'?`${+b.page||0}/${pg} pág.`:(pg?`${pg} pág.`:'');return `<button type="button" class="item" data-act="open-book" data-id="${b.id}" title="${esc(b.title||'Sem título')}">${coverHTML(b)}<span class="item-t">${esc(b.title||'Sem título')}</span><span class="item-s item-a">${esc(b.author||'')||'&nbsp;'}</span><span class="item-meta"><span class="pg">${pgTx}</span>${b.rating?stars(b.rating):''}</span><span style="display:flex;flex-wrap:wrap;gap:4px;margin-top:2px"><span class="pv-badge ${b.status==='lendo'?'ok':''}">${stLbl[b.status]||'Quero ler'}</span></span></button>`}).join('')}</div></section>`:''};
 const shelfGrid=fBs.length?`${bookGroup(fBs.filter(b=>b.status==="lendo"),"Em leitura")}${bookGroup(fBs.filter(b=>!["lendo","lido"].includes(b.status)),"Acervo")}${bookGroup(fBs.filter(b=>b.status==="lido"),"Concluídos")}${hasMore?`<button type="button" class="btn load-more" data-act="book-more">Mostrar mais livros</button>`:""}`
  :`<div class="pv-softbox" style="align-items:center;text-align:center"><p class="empty">${bs.length?'Nenhum livro corresponde aos filtros selecionados.':'Nenhum livro cadastrado no acervo ainda.'}</p>${hasFilter?'<button type="button" class="btn-clean sm" data-act="book-clear">Limpar filtros</button>':'<button type="button" class="btn-clean sm" data-act="add-book">+ Adicionar primeiro livro</button>'}</div>`;
 return `<div class="pv-page">${pageHead('leituras','Plano de leitura, páginas de hoje, ritmo para o prazo e sua estante.')}
  <div class="pv-row reading-layout"><div class="pv-col">${card('Plano de leitura',plan)}</div><div class="pv-col">${readingSummary(annual,y)}${curSwitcher}</div></div>
  <div class="reading-goals">${goalsBlock("leituras")}</div>
  ${card(`Acervo e histórico <span class="soft">${bs.length}</span>`,bar+shelfGrid,{side:'<button type="button" class="btn-acc sm" data-act="add-book">+ Novo livro</button>',note:bs.length?'Clique em qualquer livro para editar situação, avaliação ou anotações.':''})}
  ${h&&!h.off?card('Páginas lidas por dia',readCal(h,pl&&pl.perDay?pl.perDay:0),{side:readNav(),cls:'rcal-card'}):''}</div>`};

/* ---------- Filmes e séries ---------- */
// Quando a ação muda o cartão de seção, o teclado acompanha o título.
function confirmMediaWatched(m){
 const message=`“${m.title||'Título'}” foi adicionado aos vistos.`;
 const tools=$('#media-search')?.closest('.pv-list-tools');
 if(!tools||window.matchMedia('(min-width:1181px)').matches){
  toastOk(`“${m.title||'Título'}” foi para os vistos. Que tal dar uma nota?`);return
 }
 // A confirmação faz parte da lista até a próxima atualização, sem cobrir os cartões.
 const notice=document.createElement('p');
 notice.className='media-confirmation';
 notice.textContent='Adicionado aos vistos.';
 notice.setAttribute('aria-hidden','true');
 tools.after(notice);
 const live=$('#sr-live');
 if(live)live.textContent=message
}
function focusMediaAfterMove(id,event,index){
 if(event?.detail!==0)return;
 const item=$(`#main .item[data-act="open-media"][data-id="${CSS.escape(id)}"]`);
 if(item){item.focus();return}
 // Na Watchlist o cartão removido sai da lista. Preserve a posição para o próximo registro.
 const remaining=document.querySelectorAll('#main [data-act="media-done"]');
 if(index>=0&&remaining.length){
  const next=remaining[Math.min(index,remaining.length-1)];
  next.focus({preventScroll:true});
  next.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
  return
 }
 const empty=$('#media-empty');
 if(empty){empty.focus();return}
 const heading=$('#main h1');if(heading){heading.tabIndex=-1;heading.focus()}
}
function mediaEmptyState(status,year,filtered,hasTitles,seen,undated){
 let message,action='';
 if(filtered){
  message='Nenhum título corresponde aos filtros atuais.';
  action='<button type="button" class="btn-clean sm" data-act="media-clear">Limpar filtros</button>'
 }else{
  if(status==='quero')message='Sua Watchlist está vazia.';
  else if(status==='visto')message=`Nenhum título marcado como visto em ${year}.`;
  else if(status==='sem-data')message='Nenhum título visto sem data.';
  else if(!hasTitles)message='Você ainda não cadastrou filmes ou séries.';
  else message=`Sua Watchlist está vazia e não há títulos vistos em ${year}.`;
  if(status==='quero'&&seen)action='<button type="button" class="btn-clean sm" data-act="media-history" data-v="visto">Ver vistos</button>';
  else if(status!=='sem-data'&&undated)action='<button type="button" class="btn-clean sm" data-act="media-history" data-v="sem-data">Ver vistos sem data</button>'
 }
 return `<div style="padding:18px 0;text-align:center"><p id="media-empty" class="empty" role="status" tabindex="-1">${message}</p>${action}</div>`
}
VIEWS['filmes-series']=()=>{const f=ui.mediaFilter,stF=ui.mediaStatus||'todos',q=normTxt(ui.mediaSearch||'').trim(),all=D.lib.media,y=String(ui.year),kL={filme:'Filme',serie:'Série',anime:'Anime'};
 const ms=all.filter(m=>(f==='todos'||m.kind===f)&&(!q||normTxt((m.title||'')+' '+(m.notes||'')).includes(q)));

 const want=sortItems(ms.filter(m=>m.status==='quero'),sortKey('media','media_lista',sortKey('media','media_visto','date-')));
 const seen=sortItems(ms.filter(m=>m.status==='visto'&&m.date?.startsWith(y)),sortKey('media','media_lista',sortKey('media','media_visto','date-')));
 const cnt=k=>all.filter(m=>m.kind===k&&m.status==='visto'&&(m.date||'').startsWith(y)).length;

 const posterCard=(m,kind)=>{const ep=m.kind!=='filme',cl=String(m.title||'Sem título').trim(),meta=[kL[m.kind]||'Filme',!ep&&m.runtime>0?num(m.runtime)+' min':'',kind==='visto'&&m.date?fmtDate(m.date):''].filter(Boolean).join(' · ');
  return `<article class="pv-mcard"><button type="button" class="item" data-act="open-media" data-id="${m.id}" title="${esc(cl)}">${coverHTML(m)}<span class="item-t">${esc(cl)}</span><span class="item-s">${esc(meta)}</span></button><div class="pv-mcard-f">${m.rating?stars(m.rating):'<span></span>'}${kind==='quero'?`<button type="button" class="btn-clean sm" data-act="media-done" data-id="${m.id}" aria-label="Já assisti a ${esc(cl)}">Já assisti</button>`:''}</div></article>`};
 const listSt=stF;
 const undated=ms.filter(m=>m.status==='visto'&&!m.date);
 const history=listSt==='sem-data'?undated:seen;
 const section=(items,status,key)=>{
  const size=36,count=ui[key]||size;
  return `<div class="pv-poster-grid">${items.slice(0,count).map(m=>posterCard(m,status)).join('')}</div>${items.length>count?`<button type="button" class="btn load-more" data-act="media-more" data-list="${key}">Mostrar mais · ${count} de ${items.length}</button>`:''}`
 };
 const showQuero=(listSt==='todos'||listSt==='quero')&&want.length>0,showSeen=(listSt==='todos'||listSt==='visto'||listSt==='sem-data')&&history.length>0;
 const wantAllC=all.filter(m=>m.status==='quero').length;
 const head=`<header class="pv-head"><div class="pv-head-l"><h1>Filmes e séries</h1><p class="pv-head-sub">${wantAllC} na fila · Em ${y}: ${plu(cnt('filme'),'filme','filmes')}, ${plu(cnt('serie'),'série','séries')} e ${plu(cnt('anime'),'anime','animes')}.</p></div><button type="button" class="btn-acc sm" data-act="add-media">+ Novo título</button></header>`;


 const listTools=`<div class="pv-list-tools"><div class="seg-clean" role="group" aria-label="Filtrar fila e histórico">${[['todos',`Fila e vistos (${want.length+seen.length})`],['quero',`Watchlist (${want.length})`],['visto',`Vistos (${seen.length})`],...(undated.length?[['sem-data',`Sem data (${undated.length})`]]:[])].map(([k,l])=>`<button type="button" data-act="media-status" data-v="${k}" class="${listSt===k?'active':''}" aria-pressed="${listSt===k}">${l}</button>`).join('')}</div>
  <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px"><label class="pv-media-query muted" for="media-search"><span>Buscar por título ou anotação</span><input id="media-search" class="in-clean sm" type="search" value="${esc(ui.mediaSearch||'')}" data-msearch="1"></label><select id="media-kind-sel" class="in-clean sm" style="width:auto" aria-label="Filtrar por tipo" data-mkind="1">${[['todos','Todos os tipos'],['filme','Filmes'],['serie','Séries'],['anime','Animes']].map(([v,l])=>`<option value="${v}"${f===v?' selected':''}>${l}</option>`).join('')}</select>${(want.length+seen.length)>1?sortSel('media','Ordenar fila e histórico','media_lista',[],sortKey('media','media_visto','date-')):''}</div></div>`;
 const listBody=(!showQuero&&!showSeen)?mediaEmptyState(listSt,y,!!q||f!=='todos',all.length,seen.length,undated.length)
  :`${showQuero?`<div><div class="pv-card-h"><h2>Watchlist (${want.length})</h2></div>${section(want,'quero','wantCount')}</div>`:''}${showSeen?`<div><div class="pv-card-h"><h2>${listSt==='sem-data'?'Vistos sem data':'Vistos em '+y} (${history.length})</h2></div>${section(history,'visto','seenCount')}</div>`:''}`;
 return `<div class="pv-page">${head}<section class="pv-card">${listTools}${listBody}</section>${goalsBlock('filmes-series')}</div>`};

VIEWS.ajustes=()=>{const S=D.core.settings,nA=assetRefs(D).length,dk=!!store.desktop,c=store.cfg||{},rm=c.reminder||{};
 const sw=(on,k,label)=>`<button type="button" class="sw ${on?'on':''}" data-act="cfg-toggle" data-k="${k}" aria-pressed="${!!on}" aria-label="${label}"></button>`;
 const appCard=`<section class="pv-card"><div><h2>Aparência</h2><p class="pv-card-sub">No modo automático, o Painel acompanha o Windows.</p></div><div class="pv-tri appearance">${[['auto','Automático'],['light','Claro'],['dark','Escuro']].map(([k,l])=>`<button type="button" data-act="set-theme" data-t="${k}" aria-pressed="${S.theme===k}" style="border:0;border-radius:12px;padding:11px 10px;font-size:0.75rem;font-weight:550;background:${S.theme===k?'var(--acc)':'var(--soft)'};color:${S.theme===k?'var(--acc-ink)':'var(--ink-2)'}">${l}</button>`).join('')}</div></section>`;
 const habCard=`<section class="pv-card"><div class="pv-card-h"><div><h2>Hábitos</h2><p class="pv-card-sub">Você pode pausar um hábito sem perder o histórico.</p></div><button type="button" class="btn-clean sm" data-act="add-habit" data-p="saude">+ Novo hábito</button></div><ul class="hlist" id="habitos">${D.core.habits.map(h=>`<li class="${h.off?'off':''}"><span><button type="button" class="linkish" data-act="edit-habit" data-id="${h.id}">${habitName(h)}</button><small>${esc(pName(h.pillar))}${+h.goal?`, ${num(h.goal)} ${esc(h.unit||(h.type==='check'?'vezes':''))} ${PER[h.per].l}`:''}${h.weekdays?' · '+scheduleLabel(h):''}${usesCheckin(h)?'':' · Fora de Hoje'}${h.off?', pausado':''}</small></span><button type="button" class="sw ${h.off?'':'on'}" data-act="habit-onoff" data-id="${h.id}" aria-pressed="${!h.off}" aria-label="${esc(h.name)}${usesCheckin(h)?' no check-in':' ativo'}"></button></li>`).join('')}</ul></section>`;
 const folderCard=dk?`<section class="pv-card"><h2>Pasta pessoal e lembretes</h2><p class="path">${esc(c.folder||'')}</p><div class="chips"><button type="button" class="btn-clean sm" data-act="open-folder">Abrir pasta</button><button type="button" class="btn-clean sm" data-act="change-folder">Trocar pasta</button></div><div style="border-top:1px solid var(--line);padding-top:10px"><div class="switch"><span>Lembrete do check-in<small>Notificação do Windows se o check-in do dia ainda não foi feito.</small></span>${sw(rm.on,'reminder','Lembrete do check-in')}</div><div class="switch"><label for="cfg-time">Horário do lembrete</label><input class="in-clean sm" style="width:120px" type="time" id="cfg-time" value="${esc(rm.time||'21:00')}" data-cfg="time"></div><div class="switch"><span>Abrir junto com o Windows<small>Inicia na bandeja para os lembretes funcionarem.</small></span>${c.autostartSupported===false?'<span class="soft">Indisponível nesta cópia de revisão</span>':sw(c.autostart,'autostart','Abrir junto com o Windows')}</div></div></section>`:'';
 const bkCard=`<section class="pv-card"><div><h2>Backup e restauração</h2><p class="pv-card-sub">Reúne todos os registros e anexos (${nA} ${nA===1?'capa ou certificado':'capas e certificados'}).</p></div><div class="chips"><button type="button" class="btn-acc sm" data-act="backup" ${ui.busy?'disabled':''}>${ui.busy==='backup'?'Preparando…':dk?'Salvar backup completo (.zip)':'Baixar backup'}</button><button type="button" class="btn-clean sm" data-act="copy-backup">Copiar JSON</button><button type="button" class="btn-clean sm" data-act="read-backup">Restaurar backup (.zip/.json)</button></div><p class="formula">${S.lastBackup?`Último backup: ${backupAge(S.lastBackup)}.`:'Você ainda não fez nenhum backup.'}</p></section>`;
 const aboutCard=card('Sobre o Painel da Vida',`<p>${dk&&c.version?`Versão ${esc(c.version)}. `:''}Seus registros, capas e certificados ficam só com você: ${dk?'na pasta escolhida neste computador':store.mode==='local'?'neste navegador':'na sua conta'}. ${dk?'O painel só usa a internet quando você pede para buscar uma capa ou um pôster.':''}</p><p class="formula">Feito com Electron (licença MIT), JSZip (licença MIT) e a fonte Onest (SIL Open Font License 1.1).${dk?' Os textos das licenças estão em licencas.txt.':''}</p>`);
 return `<div class="pv-page">${pageHead('ajustes','Aparência, hábitos, pasta pessoal e cópias de segurança.')}<div class="pv-grid-2"><div class="pv-col">${appCard}${habCard}</div><div class="pv-col">${folderCard}${bkCard}${aboutCard}</div></div></div>`};

/* ---------- render ---------- */
const route=()=>{const h=location.hash.slice(1);return VIEWS[h]?h:'visao-geral'};
function drawNav(){const r=route(),A=READY()?alerts().filter(a=>a.lv!=='info'):[],notices=READY()?todayNotices(A):[],n=notices.length,cy=curYear(),th=(D.core&&D.core.settings.theme)||'auto';
 const sc=id=>{if(!store.desktop)return'';if(id==='ajustes')return',';const k=navOrder().indexOf(id);return k>-1&&k<9?String(k+1):''};
 const a=(id,label,extra='',attrs='')=>{const k=sc(id);return `<a href="#${id}" title="${label}${k?` (Ctrl+${k})`:''}"${k?` aria-keyshortcuts="Control+${k===','?'Comma':k}"`:''} draggable="false" ${r===id?'aria-current="page"':''} ${attrs}><span class="ni">${svgI(NAV_ICON[id]||(byId(PILLARS,id)||{}).icon||'')}</span><span class="nl">${label}</span>${extra}</a>`};
 const cnt=p=>{const k=A.filter(x=>x.p===p).length;return k?`<span class="pdot${A.some(a=>a.p===p&&a.lv==='crit')?' crit':''}" aria-label="${k} ${k===1?'alerta':'alertas'}">${k}</span>`:''};
 $('#nav').innerHTML=a('visao-geral','Hoje',n?`<span class="cnt hot${notices.some(a=>a.lv==='crit')?' crit':''}" aria-label="${n} alertas">${n}</span>`:'')+a('semana','Mês')+
  `<div class="pgroup" role="group" aria-labelledby="pg-h"><p class="pg-h" id="pg-h"><span>Pilares</span><small>arraste para ordenar</small></p><div class="plist">${READY()?pillars().map(p=>a(p.id,p.name,cnt(p.id)+GRIP,`data-pid="${p.id}" aria-describedby="pg-hint"`)).join(''):''}</div><span id="pg-hint" hidden>Para mudar a ordem, segure Alt e use as setas para cima ou para baixo.</span><span id="pg-live" class="sr" aria-live="polite"></span></div>`;
 $('#side-foot').innerHTML=`<div class="yr"><button type="button" data-act="year" data-d="-1" aria-label="Ano anterior">${CHL}</button><b aria-live="polite">${ui.year}</b><button type="button" data-act="year" data-d="1" aria-label="Próximo ano" ${ui.year>=cy?'disabled':''}>${CHR}</button></div>${ui.year!==cy?`<button type="button" class="yr-back" data-act="year" data-d="0" title="Voltar para ${cy}"><span class="nl">Voltar para ${cy}</span></button>`:''}
  <div class="side-row">${a('ajustes','Ajustes e backup')}<button type="button" class="ib ghost" id="theme-btn" data-act="theme" title="Tema ${THEME_NAME[th]}. Clique para trocar." aria-label="Trocar tema">${THEME_ICON[th]}</button></div><span id="save-state"></span>`;
 if(store.state==='error')setSave('error',store.lastErr);else if(READY())setSave(store.state==='saving'||store.dirty.size?'saving':'saved')}
function setPillarOrder(ids){D.core.settings.pillarOrder=ids;touch('core')}
function movePillar(id,delta){const ids=pillars().map(p=>p.id),i=ids.indexOf(id),j=clamp(i+delta,0,ids.length-1);if(i<0||i===j)return;ids.splice(i,1);ids.splice(j,0,id);setPillarOrder(ids);drawNav();
 const el=$(`.plist a[data-pid="${id}"]`);if(el){el.focus({preventScroll:true});el.classList.add('moved')}const lv=$('#pg-live');if(lv)lv.textContent=`${pName(id)} agora é o ${j+1}º pilar.`}
// Arrastar um pilar no menu muda a ordem. Um clique sem arrastar continua abrindo a página.
let pdrag=null,pdragJust=false;
// Arrastar para reordenar: só com o botão principal, um ponteiro por vez e só no menu vertical.
// Se o gesto for interrompido (cancelado pelo sistema, janela perde o foco, Esc ou captura perdida), nada é salvo.
document.addEventListener('pointerdown',e=>{const a=e.target.closest&&e.target.closest('.plist a');if(!a||e.button!==0||!READY()||pdrag)return;
 if(getComputedStyle(a.parentElement).flexDirection==='row')return;
 pdrag={a,id:a.dataset.pid,y0:e.clientY,on:false,pid:e.pointerId}},true);
document.addEventListener('pointermove',e=>{const P=pdrag;if(!P||e.pointerId!==P.pid)return;const dy=e.clientY-P.y0;
 if(!P.on){if(Math.abs(dy)<6)return;P.on=true;P.list=P.a.parentElement;P.items=[...P.list.children];P.i=P.items.indexOf(P.a);P.tops=P.items.map(x=>x.getBoundingClientRect().top);P.step=P.items.length>1?P.tops[1]-P.tops[0]:P.a.offsetHeight;P.j=P.i;P.list.classList.add('sorting');P.a.classList.add('dragging');hideTip();
  try{P.a.setPointerCapture(P.pid)}catch(err){}}
 const n=P.items.length,lim=dy<0?Math.max(dy,-P.i*P.step):Math.min(dy,(n-1-P.i)*P.step);P.a.style.transform=`translateY(${lim}px)`;
 P.j=clamp(P.i+Math.round(lim/P.step),0,n-1);
 P.items.forEach((x,k)=>{if(k===P.i)return;const sh=P.i<P.j&&k>P.i&&k<=P.j?-P.step:P.i>P.j&&k<P.i&&k>=P.j?P.step:0;x.style.transform=sh?`translateY(${sh}px)`:''})});
const pdragClear=P=>{if(P.items)P.items.forEach(x=>{x.style.transform='';x.classList.remove('dragging')});if(P.list)P.list.classList.remove('sorting');try{if(P.a.hasPointerCapture&&P.a.hasPointerCapture(P.pid))P.a.releasePointerCapture(P.pid)}catch(err){}};
const pdragCancel=()=>{const P=pdrag;pdrag=null;if(!P||!P.on)return;pdragJust=true;setTimeout(()=>{pdragJust=false},0);pdragClear(P)};
const pdragEnd=e=>{const P=pdrag;if(!P||(e&&e.pointerId!==P.pid))return;pdrag=null;if(!P.on)return;pdragJust=true;setTimeout(()=>{pdragJust=false},0);pdragClear(P);
 const ids=P.items.map(x=>x.dataset.pid);ids.splice(P.i,1);ids.splice(P.j,0,P.id);
 if(P.j!==P.i){setPillarOrder(ids);const lv=$('#pg-live');if(lv)lv.textContent=`${pName(P.id)} agora é o ${P.j+1}º pilar.`}
 drawNav();const el=$(`.plist a[data-pid="${P.id}"]`);if(el)el.classList.add('moved')};
document.addEventListener('pointerup',pdragEnd,true);
document.addEventListener('pointercancel',e=>{if(pdrag&&e.pointerId===pdrag.pid)pdragCancel()},true);
document.addEventListener('lostpointercapture',e=>{if(pdrag&&pdrag.on&&e.pointerId===pdrag.pid&&e.target===pdrag.a)setTimeout(()=>{if(pdrag&&pdrag.on)pdragCancel()},0)},true);
window.addEventListener('blur',pdragCancel);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&pdrag&&pdrag.on){pdragCancel();e.stopPropagation()}},true);
// As setas mudam a opção ativa sem tirar o foco do campo que aceita texto.
document.addEventListener('keydown',e=>{
 const input=$('#modal-root [aria-controls="msug"]'),box=$('#msug');
 if(e.target!==input||!box||box.hidden||e.isComposing)return;
 const S=ui.msug;if(!S)return;
 if(e.key==='Escape'){msugClose();e.preventDefault();e.stopPropagation();return}
 if(e.key==='Enter'&&S.active>=0){e.preventDefault();e.stopPropagation();msugPick(S.active);return}
 if(e.key==='ArrowDown'||e.key==='ArrowUp'){
  const n=S.items.length,step=e.key==='ArrowDown'?1:-1;
  msugActivate(input,box,S.active<0?(step>0?0:n-1):(S.active+step+n)%n);
  e.preventDefault()
 }
},true);
document.addEventListener('mousedown',e=>{if(e.target.closest?.('.msug-o'))e.preventDefault()});
document.addEventListener('focusout',e=>{
 const input=e.target;if(input.matches?.('[aria-controls="msug"]'))setTimeout(()=>{
  if(input.isConnected&&document.activeElement!==input)msugClose(true)
 },120)
});
document.addEventListener('click',e=>{if(pdragJust&&e.target.closest&&e.target.closest('.plist')){e.preventDefault();e.stopPropagation()}},true);
// Duas colunas vizinhas: o cartão marcado com data-bal-item vai para a coluna em que as duas ficam com alturas
// mais parecidas. Mede as alturas naturais (sem o último cartão esticado) e só age com as duas colunas lado a lado.
function balanceCols(root){for(const row of root.querySelectorAll('.pv-row[data-bal]')){
 const cols=row.querySelectorAll(':scope>.pv-col'),mv=row.querySelector('[data-bal-item]');
 if(cols.length!==2||!mv||getComputedStyle(row).gridTemplateColumns.trim().split(/\s+/).length<2)continue;
 row.classList.add('measuring');
 const h=c=>[...c.children].reduce((t,e)=>t+e.getBoundingClientRect().height+16,0),m=mv.getBoundingClientRect().height+16,from=mv.parentElement,to=from===cols[0]?cols[1]:cols[0],hf=h(from),ht=h(to);
 if(Math.abs((hf-m)-(ht+m))+1<Math.abs(hf-ht))to.appendChild(mv);
 row.classList.remove('measuring')}}
let balT=0;addEventListener('resize',()=>{clearTimeout(balT);balT=setTimeout(()=>{const m=$('#main');if(m)balanceCols(m)},150)});
document.addEventListener('scroll',e=>{
 if(e.target.classList?.contains('year-covers'))ui.yearScroll=e.target.scrollTop
},true);
function renderAfterLogRemoval(button,addAction){
 const selector='#main .ses button[data-act="'+button.dataset.act+'"]';
 const index=[...document.querySelectorAll(selector)].indexOf(button);
 render();
 if(index<0)return;
 const remaining=document.querySelectorAll(selector);
 const target=remaining[Math.min(index,remaining.length-1)]||$('#main .t-acts [data-act="'+addAction+'"]');
 target?.focus()
}
function render(trigger){const mainEl=$('#main');
 document.body.classList.toggle('bare',store.mode==='setup'||store.mode==='missing');
 if(store.mode==='missing'){mainEl.innerHTML=`<div class="setup"><div class="setup-box"><div class="logo"><svg class="mark" viewBox="0 0 256 256" aria-hidden="true" focusable="false"><use href="#pv-mark"/></svg>Painel da Vida</div><h1>Não encontrei a pasta de dados</h1><p>O painel guarda tudo em <b>${esc(store.missingFolder)}</b>, mas essa pasta não está disponível agora.</p><p>Se ela fica no Google Drive, espere o Drive terminar de abrir: o painel tenta de novo sozinho a cada 15 segundos. Se você mudou a pasta de lugar, escolha o novo local.</p><div class="chips"><button type="button" class="btn primary lg" data-act="retry-load">Tentar de novo</button><button type="button" class="btn lg" data-act="choose-folder">Escolher a pasta</button></div><p class="muted">Nada foi apagado. Enquanto a pasta não aparecer, o painel não grava nada.</p></div></div>`;drawNav();return}
 if(store.mode==='setup'){mainEl.innerHTML=`<div class="setup"><div class="setup-box"><div class="logo"><svg class="mark" viewBox="0 0 256 256" aria-hidden="true" focusable="false"><use href="#pv-mark"/></svg>Painel da Vida</div><h1>Onde guardar seus dados?</h1><p>Escolha uma pasta no seu computador. O painel cria dentro dela uma pasta chamada Painel da Vida com tudo o que você registrar: check-ins, metas, livros, finanças, capas e certificados.</p><p>Se você usa o Google Drive para computador, escolha uma pasta dentro do Drive. Assim tudo fica salvo na nuvem e volta sozinho se você formatar o computador.</p><div><button type="button" class="btn primary lg" data-act="choose-folder">Escolher pasta</button></div><p class="muted">Se a pasta escolhida já tiver dados do Painel da Vida, eles são abertos.</p></div></div>`;drawNav();return}
 if(store.mode==='loading'){mainEl.innerHTML='<div class="load"><p>Carregando seus dados…</p></div>';return}
 if(store.mode==='error'){mainEl.innerHTML='<div class="load"><div><p style="margin-bottom:12px">Não foi possível carregar seus dados agora. Nada foi alterado.</p><button type="button" class="btn primary" data-act="retry-load">Tentar de novo</button></div></div>';return}
 const a=document.activeElement,ach=a&&a.matches&&a.matches('svg.chart')&&mainEl.contains(a)?{i:[...mainEl.querySelectorAll('svg.chart')].indexOf(a),ki:a.dataset.ki}:null,aid=a&&a.id&&mainEl.contains(a)?a.id:null,asig=!aid&&a&&a.matches&&a.matches('[data-act]')&&(mainEl.contains(a)||$('.side').contains(a))?{act:a.dataset.act,sig:sig(a)}:null,sy=window.scrollY;
 hideTip();
 const rt=route(),bad=[...store.bad];
 const enter=rt!==ui.lastRoute;ui.lastRoute=rt;
 const before=enter?null:window.PVMotion?.capture(mainEl);
 // O resumo de Hoje pode ganhar ou perder uma linha ao fechar o dia.
 // Preserve o ponto de toque do mesmo registro e a rolagem interna da lista.
 const checkins=!enter&&rt==='visao-geral'?$('.div-clean',mainEl):null;
 const habitScroll=checkins?.querySelector('[data-date]')?.dataset.date===ui.date?checkins.scrollTop:0;
 const pin=sy>0&&!enter&&trigger?.closest?.('.hoje-grid .div-clean, .hoje-grid .hoje-pages')?trigger.getBoundingClientRect():null;
 const bookScroll=enter?0:$('.reading-switcher',mainEl)?.scrollLeft;
 const listScroll=enter?[]:Array.from(mainEl.querySelectorAll('.goals-panel .list'),list=>list.scrollTop);
 mainEl.innerHTML=`<div class="view${enter?' enter':''}" data-route="${rt}">${bad.length?`<div class="banner" role="alert"><b>Não consegui ler ${esc(bad.map(DOC_NAME).join(', '))}.</b> Para não estragar o arquivo original, as alterações nessa parte não serão salvas por enquanto. ${store.desktop?'Na pasta de dados, em dados/copias, ficam cópias diárias de cada arquivo. ':''}Você também pode restaurar um backup em Ajustes.</div>`:''}${VIEWS[rt]()}</div>`;drawNav();
 balanceCols(mainEl);
 if(habitScroll){
  const list=$('.div-clean',mainEl);
  if(list)list.scrollTop=habitScroll
 }
 if(bookScroll){
  const rail=$('.reading-switcher',mainEl);
  if(rail)rail.scrollLeft=bookScroll
 }
 if(listScroll.length)mainEl.querySelectorAll('.goals-panel .list').forEach((list,i)=>{list.scrollTop=listScroll[i]||0});
 observeSynopsis(mainEl);
 if(aid){const el=mainEl.querySelector('#'+CSS.escape(aid));if(el)el.focus({preventScroll:true})}
 else if(asig)refocus(document,asig);
 else if(ach){const c=mainEl.querySelectorAll('svg.chart')[ach.i];if(c){if(ach.ki!=null)c.dataset.ki=ach.ki;c.focus({preventScroll:true})}}
 let scrollY=sy;
 if(pin&&pin.bottom>0&&pin.top<window.innerHeight){
  const next=[...mainEl.querySelectorAll(`.hoje-grid [data-act="${trigger.dataset.act}"]`)].find(el=>sig(el)===sig(trigger));
  if(next)scrollY=window.scrollY+next.getBoundingClientRect().top-pin.top
 }
 window.scrollTo(0,scrollY);applyPop();fitCharts();
 window.PVMotion?.play(mainEl,before);
 if(ui.yearScroll&&rt==='leituras'){const list=$('.year-covers');if(list)list.scrollTop=ui.yearScroll}
 if(ui.goto){const el=document.getElementById(ui.goto),c=el&&el.closest('.card,.pv-card');ui.goto='';if(c){c.scrollIntoView({block:'center'});c.classList.add('goto-hl');const f=c.querySelector('button,a');if(f)f.focus({preventScroll:true})}}}
function refocus(root,S){
 const matches=[...root.querySelectorAll(`[data-act="${S.act}"]`)].filter(el=>sig(el)===S.sig);
 const el=matches[S.index]||matches[0];if(!el)return false;
 el.focus({preventScroll:true});return true
}
// Os gráficos são desenhados numa largura fixa e encolhem com o cartão; o texto dos eixos é compensado para ficar com 11px na tela.
// Cartões fora da tela não são desenhados (content-visibility); os gráficos deles são ajustados quando entram na tela.
const cvSkipped=el=>el.checkVisibility?!el.checkVisibility({contentVisibilityAuto:true}):false;
document.addEventListener('contentvisibilityautostatechange',e=>{if(!e.skipped&&e.target.querySelector&&e.target.querySelector('svg.chart'))fitCharts(e.target)});
// Amplie a área do SVG para os rótulos reais, sem acumular margem a cada redimensionamento.
function fitColumnLabels(svg){
 const [W,H]=svg.dataset.plotSize.split(' ').map(Number);
 const ticks=[...svg.querySelectorAll('text.tick')].map(t=>t.getBBox());
 const left=Math.min(0,Math.floor(Math.min(...ticks.map(t=>t.x))-4));
 const top=Math.min(0,Math.floor(Math.min(...ticks.map(t=>t.y))-4));
 const bottom=Math.max(H,Math.ceil(Math.max(...ticks.map(t=>t.y+t.height))+4));
 const view=[left,top,W-left,bottom-top].join(' ');
 if(svg.getAttribute('viewBox')!==view)svg.setAttribute('viewBox',view)
}
function fitCharts(root=document){const svgs=[...root.querySelectorAll('svg.chart')].filter(s=>!cvSkipped(s)),ws=svgs.map(s=>s.getBoundingClientRect().width);
 svgs.forEach((svg,i)=>{const w=ws[i];if(!w)return;const k=clamp(((svg.viewBox.baseVal.x+svg.viewBox.baseVal.width)||560)/w,.7,2.4).toFixed(3);if(svg.style.getPropertyValue('--k')!==k)svg.style.setProperty('--k',k)});
 svgs.filter(svg=>svg.hasAttribute('data-plot-size')).forEach(fitColumnLabels)
}
document.fonts?.addEventListener('loadingdone',()=>fitCharts());
let fitT=null;window.addEventListener('resize',()=>{clearTimeout(fitT);fitT=setTimeout(fitCharts,120)});
const hideTip=()=>{const t=$('#tip');if(t)t.hidden=true;document.querySelectorAll('.chart .kbi').forEach(x=>x.classList.remove('kbi'))};
function showTipAt(el){const tip=$('#tip');if(!tip||!el.dataset.tip)return;tip.textContent=el.dataset.tip;tip.hidden=false;const r=el.getBoundingClientRect(),w=tip.offsetWidth,h=tip.offsetHeight;
 tip.style.left=clamp(r.left+r.width/2-w/2,8,innerWidth-w-8)+'px';tip.style.top=(r.top-h-8<8?r.bottom+8:r.top-h-8)+'px'}
function chartPick(svg,i){const rs=[...svg.querySelectorAll('rect[data-tip]')];if(!rs.length)return;i=clamp(i,0,rs.length-1);svg.dataset.ki=i;
 rs.forEach((r,k)=>r.classList.toggle('kbi',k===i));showTipAt(rs[i]);const lv=$('#sr-live');if(lv)lv.textContent=rs[i].dataset.tip}
document.addEventListener('focusin',e=>{const t=e.target;if(!t||!t.matches)return;
 if(t.matches('svg.chart')){if(t.matches(':focus-visible'))chartPick(t,t.dataset.ki!=null?+t.dataset.ki:1e9);return}
 const d=t.closest('[data-tip]');if(d&&t.matches(':focus-visible'))showTipAt(d)});
document.addEventListener('focusout',e=>{const t=e.target;if(t&&t.closest&&(t.closest('[data-tip]')||t.matches('svg.chart')))hideTip()});
const sig=el=>{const d={...el.dataset};delete d.tip;return JSON.stringify(d)};
['pointerdown','hashchange'].forEach(ev=>window.addEventListener(ev,hideTip,true));window.addEventListener('scroll',()=>{const a=document.activeElement;
 // Com o foco vindo do teclado, a dica acompanha o elemento quando a página rola; com o mouse, ela some.
 if(a&&a.matches&&a.matches(':focus-visible')){if(a.matches('svg.chart')&&a.dataset.ki!=null){requestAnimationFrame(()=>chartPick(a,+a.dataset.ki));return}const d=a.closest&&a.closest('[data-tip]');if(d){requestAnimationFrame(()=>showTipAt(d));return}}
 hideTip()},{capture:true,passive:true});
const POP=new Set(['fin-pay','fin-inc','fin-recv','fin-aporte','toggle-habit','num-toggle','num-step','mood','toggle-step','cfg-toggle','set-theme','wall-metric','rate','goal-step','habit-onoff','seg-pick']);
// Botões redesenhados após o clique voltam do aperto com o mesmo impulso dos que não são redesenhados.
function applyTap(){const T=ui.tap;if(!T)return;ui.tap=null;
 const same=[...document.querySelectorAll(`button[data-act="${T.act}"]`)].filter(el=>sig(el)===T.sig),el=same[T.i]||null;
 if(el&&!el.matches(':active'))el.classList.add('tap')}
function applyPop(){applyTap();const P=ui.pop;if(!P)return;ui.pop=null;
 if(P.act==='num-step')return;
 document.querySelectorAll(`[data-act="${P.act}"]`).forEach(el=>{if(sig(el)===P.sig)el.classList.add('pop')})}
// Enquanto o botão do mouse está pressionado, o redesenho espera: assim o clique não se perde.
let ptrDown=false,pend=false;
const ptrUp=()=>{ptrDown=false;if(pend){pend=false;setTimeout(renderSoon,0)}};
document.addEventListener('pointerdown',()=>{ptrDown=true},true);
document.addEventListener('pointerup',ptrUp,true);document.addEventListener('pointercancel',ptrUp,true);
// O seletor recebe o foco temporariamente. Preserve o campo de origem até a escolha.
function afterPicker(){
 const field=document.activeElement
 if(field?.matches('input[type=date],input[type=time]'))renderAfter(field)
 else renderSoon()
}
let rTimer=null
const renderSoon=()=>{
 if(ptrDown){pend=true;return}
 clearTimeout(rTimer)
 rTimer=setTimeout(()=>{
  const picker=$('dialog.pv-picker[open]')
  if(picker){picker.addEventListener('close',afterPicker,{once:true});return}
  if(modalFn)drawModal()
  render()
 },0)
};
// Campos de data e hora só redesenham ao sair do campo; redesenhar no meio da digitação embaralha os números.
const renderAfter=t=>{if((t.type==='date'||t.type==='time')&&document.activeElement===t)t.addEventListener('blur',renderSoon,{once:true});else renderSoon()};

/* ---------- janelas ---------- */
let modalFn=null,modalCls='';
function openModal(fn,cls='',keepBack=false){
 dismissNotice();
 if(!keepBack){
  const a=document.activeElement;ui.modalBack=null;
  if(a?.matches?.('[data-act]')){
   const act=a.dataset.act,key=sig(a);
   const matches=[...document.querySelectorAll(`[data-act="${act}"]`)].filter(el=>sig(el)===key);
   ui.modalBack={act,sig:key,index:matches.indexOf(a)}
  }
 }
 if(!keepBack){
  const draft=ui.newItem?.data||([habitModal,projectModal,careModal,taskModal].includes(fn)?ui.draft:null);
  ui.initialDraft=draft?JSON.stringify(draft):null
 }
 modalFn=fn;modalCls=cls;ui.modalEnter=true;drawModal();
 const f=$('#modal-root h2[tabindex="-1"]')||$('#modal-root .in')||$('#modal-root button');
 if(f)f.focus()
}
function drawModal(){if(ui.msug)msugClose();const root=$('#modal-root');if(!modalFn){root.innerHTML='';document.body.classList.remove('modal-open');return}
 document.body.classList.toggle('modal-open',true);hideTip();
 const a=document.activeElement?.closest?.('select')||document.activeElement,aid=a&&a.id&&root.contains(a)?a.id:null,asig=!aid&&a&&root.contains(a)&&a.matches('[data-act]')?{act:a.dataset.act,sig:sig(a)}:null,sc=$('.modal',root),st=sc?sc.scrollTop:0;
 root.innerHTML=`<div class="overlay${ui.modalEnter?' enter':''}" data-overlay="1"><div class="modal ${modalCls}" role="dialog" aria-modal="true">${modalFn()}</div></div>`;
 {const m=$('.modal',root),h=m&&m.querySelector('h2');if(h){h.id='modal-t';m.setAttribute('aria-labelledby','modal-t')}else if(m)m.setAttribute('aria-label','Janela do Painel da Vida')}
 if(aid){const el=root.querySelector('#'+CSS.escape(aid));if(el)el.focus({preventScroll:true})}else if(asig)refocus(root,asig);const n=$('.modal',root);if(n)n.scrollTop=st;ui.modalEnter=false;applyPop()}
// Criação só altera o acervo depois de Salvar. Uma ficha existente continua com salvamento automático.
function startItem(ent,data,modal){
 ui.newItem={ent,id:data.id,data};ui.initialDraft=JSON.stringify(data);openModal(()=>modal(data.id),'',!!modalFn)
}
function saveItem(){
 const n=ui.newItem;if(!n)return;
 if(ui.busy){toastWarn('Aguarde o fim do envio.');return}
 if(!String(n.data.title||'').trim()){toastWarn('Preencha o nome antes de salvar.');$('#modal-root input[data-field="title"]')?.focus();return}
 const E=ENT[n.ent];
 E.list().push(n.data);ui.newItem=null;touch(E.key(n.data));
 if(n.ent==='book'&&n.data.status==='lendo'&&!D.lib.current)D.lib.current=n.id;
 closeModal();toastOk('Cadastro salvo.')
}
function discardItem(){
 const n=ui.newItem;if(!n)return;
 const asset=n.data.asset||n.data.cert?.asset;
 if(asset&&store.assets)store.assets.delete(asset).catch(()=>{});
 ui.newItem=null
}
function itemFooter(ent,it,label,extra=''){
 const fresh=ui.newItem?.data===it;
 return `${fresh?'':'<small class="saved">Alterações salvas automaticamente</small>'}<div class="m-foot">${fresh?'<span class="sp"></span><button type="button" class="btn" data-act="cancel-new">Cancelar</button><button type="button" class="btn primary" data-act="save-new">Salvar</button>':`<button type="button" class="btn danger" data-act="del" data-ent="${ent}" data-id="${it.id}">Excluir ${label}</button><span class="sp"></span>${extra}<button type="button" class="btn primary" data-act="close-modal">Concluir</button>`}</div>`
}
async function dismissForm(){
 const item=ui.newItem?.data||ui.draft;
 if(item&&ui.initialDraft!=null&&JSON.stringify(item)!==ui.initialDraft){
  const discard=await ask({title:'Descartar alterações?',body:'<p>O que você preencheu ainda não foi salvo.</p>',ok:'Descartar',cancel:'Continuar editando',danger:true,focusCancel:true});
  if(!discard||item!==(ui.newItem?.data||ui.draft))return
 }
 closeModal()
}
function closeModal(){if(ui.busy==='restore')return;if(ui.cs){csFree();ui.cs=null}discardItem();ui.initialDraft=null;modalFn=null;ui.draft=null;ui.subReturn='';drawModal();render();if(ui.modalBack){refocus(document,ui.modalBack);ui.modalBack=null}}
function ask({title,body,ok,cancel,danger,focusCancel=false,focusTitle=false}){return new Promise(res=>{const root=$('#dialog-root');
 root.innerHTML=`<div class="overlay" style="z-index:50"><div class="modal narrow dialog" role="alertdialog" aria-modal="true" aria-labelledby="dlg-t"><h2 id="dlg-t">${esc(title)}</h2>${body}<div class="m-foot"><span class="sp"></span><button type="button" class="btn ${danger?'primary':''}" data-dlg="0">${esc(cancel)}</button><button type="button" class="btn ${danger?'danger':'primary'}" data-dlg="1">${esc(ok)}</button></div></div></div>`;
 const back=document.activeElement,preview=focusTitle?$('#modal-root:not([inert])'):null;
 const done=v=>{root.innerHTML='';root.onkeydown=null;if(preview)preview.inert=false;res(v);if(back&&back.isConnected)back.focus({preventScroll:true})};
 root.onclick=e=>{const b=e.target.closest('[data-dlg]');if(b)done(b.dataset.dlg==='1');else if(e.target.classList.contains('overlay')&&pressAt===e.target)done(false)};
 root.onkeydown=e=>{if(e.key==='Escape'){e.stopPropagation();done(false)}};
 if(focusTitle){
  if(preview)preview.inert=true;
  const heading=$('#dlg-t',root),message=$('.dialog p',root);
  if(message){message.id='dlg-message';$('.dialog',root).setAttribute('aria-describedby',message.id)}
  heading.tabIndex=-1;
  heading.focus({preventScroll:true})
 }else $(focusCancel?'[data-dlg="0"]':'[data-dlg="1"]',root).focus()
})}
// O aviso aparece no espaço livre do menu lateral, longe dos botões. Em janelas estreitas ou com uma janela aberta ele flutua, mas deixa os cliques passarem.
const toastOk=(msg,undo)=>toast(msg,undo,'ok');
const toastWarn=msg=>toast(msg,null,'warn');
const toastError=msg=>toast(msg,null,'crit');
function dismissNotice(){
 const notice=$('.toast:not(.in-side):not(:has(.toast-u))');
 if(notice){clearTimeout(toast.t);notice.remove()}
}
function toast(msg,undo,level='info'){const slot=$('#toast-slot'),side=slot&&!document.body.classList.contains('modal-open')&&!document.body.classList.contains('bare')&&window.matchMedia('(min-width:1181px)').matches;
 clearTimeout(toast.t);
 document.querySelectorAll('.toast').forEach(x=>x.remove());
 const t=document.createElement('div'),text=document.createElement('span'),lv=$('#sr-live');
 t.className='toast'+(side?' in-side':'');t.dataset.status=level;
 // A região de status já anuncia a mensagem. A ação permanece acessível.
 text.textContent=msg;text.setAttribute('aria-hidden','true');t.appendChild(text);
 toast.undo=null;
 const expire=()=>{
  toast.undo=null;t.inert=true;t.classList.add('out');
  t.addEventListener('transitionend',()=>t.remove(),{once:true});setTimeout(()=>t.remove(),2500)
 };
 const schedule=()=>{clearTimeout(toast.t);toast.t=setTimeout(expire,undo?8000:4600)};
 if(undo){
  const u=document.createElement('button');
  const run=()=>{
   if(toast.undo!==run)return;
   clearTimeout(toast.t);toast.undo=null;t.remove();undo();
   if(lv&&!document.querySelector('.toast')){lv.textContent='';setTimeout(()=>{lv.textContent='Desfeito.'},60)}
  };
  toast.undo=run;u.type='button';u.className='toast-u';u.textContent='Desfazer';
  u.title='Desfazer (Ctrl+Z)';u.setAttribute('aria-keyshortcuts','Control+Z');
  u.addEventListener('click',run);
  u.addEventListener('focus',()=>clearTimeout(toast.t));
  u.addEventListener('blur',()=>{if(toast.undo===run)schedule()});
  t.appendChild(u)
 }
 (side?slot:document.body).appendChild(t);
 if(lv){lv.textContent='';setTimeout(()=>{if(t.isConnected)lv.textContent=undo?msg+' Para desfazer, aperte Ctrl+Z.':msg},60)}
 schedule()
}
async function confirmLower(oldDesc,progress){return ask({title:'Tem certeza de que quer diminuir?',
 body:`<p>Você se comprometeu com <strong>${esc(oldDesc)}</strong> porque sabia que era capaz. ${esc(progress||'')}</p><p>Uma fase difícil não muda quem você está se tornando. Antes de baixar a régua, tente manter a meta por mais um ciclo e diminuir só o tamanho do próximo passo.</p>`,
 ok:'Manter minha meta',cancel:'Diminuir mesmo assim'})}

const dfield=(k,o={})=>`<input id="d-${k}" class="in" type="${o.type||'text'}" value="${esc(ui.draft[k]??'')}" ${o.type==='number'?'step="any" min="0" inputmode="decimal"':''} ${o.hint?`aria-describedby="${esc(o.hint)}"`:`placeholder="${esc(o.ph||'')}"`} data-draft="${k}">`;
const dsel=(k,opts,live)=>`<select id="d-${k}" class="in" data-draft="${k}" ${live?'data-live="1"':''}>${opts.map(([v,l])=>`<option value="${esc(v)}" ${ui.draft[k]===v?'selected':''}>${esc(l)}</option>`).join('')}</select>`;
function goalModal(){const g=ui.draft,isNew=!byId(D.core.goals,g.id);
 const P=g.pillar,metrics=[['manual','Eu atualizo o progresso'],...(P==='financas'?[['fin:saved','Dinheiro guardado (aportes e aplicações)'],['fin:spent','Total gasto'],...BILL_CATS.map(c=>['fin:cat:'+c,'Gasto em '+c])]:[]),['tasks',P==='trabalho'?'Tarefas concluídas em Trabalho':'Próximos passos concluídos neste pilar'],...[['mood:days','Dias com o humor registrado'],['note:days','Dias com algo escrito no diário'],['mood:good','Dias com humor Bem ou Ótimo']].filter(x=>g.metric===x[0]),...[['books','Livros concluídos','leituras'],['courses','Cursos concluídos','estudos'],['media','Filmes e séries vistos','filmes-series'],['sleep','Noites com o sono da meta','saude']].filter(x=>!ui.goalPillarFixed||x[2]===P||g.metric===x[0]).map(x=>[x[0],x[1]]),...D.core.habits.slice().sort((a,b)=>(a.pillar===P?0:1)-(b.pillar===P?0:1)).filter(h=>!ui.goalPillarFixed||h.pillar===P||g.metric==='habit:'+h.id||P==='saude').map(h=>['habit:'+h.id,(h.pillar==='trabalho'&&h.id!=='trabalho-h'?'Número: ':'Hábito: ')+h.name])];
 const PH={trabalho:'Ex.: enviar 10 propostas por semana',estudos:'Ex.: estudar 20 horas por semana',leituras:'Ex.: ler um livro por mês',financas:'Ex.: guardar R$ 500 por mês',saude:'Ex.: treinar 4 vezes por semana','filmes-series':'Ex.: ver 2 filmes por mês'};
 return `<h2>${isNew?'Nova meta':'Editar meta'}</h2><div class="stack">${fld('O que você quer alcançar',dfield('title',{ph:PH[P]||'Ex.: ler um livro por mês'}))}
  ${ui.goalPillarFixed?fld('Como medir',dsel('metric',metrics)):`<div class="row2">${fld('Pilar',dsel('pillar',pillars().map(p=>[p.id,p.name])))}${fld('Como medir',dsel('metric',metrics))}</div>`}
  <div class="${g.per==='unica'?'row2':'row3'}">${fld('Tipo',dsel('dir',[['min','Pelo menos'],['max','No máximo']]))}${fld('Quantidade',dfield('target',{type:'number'}))}${fld('Frequência',dsel('per',Object.entries(PER).map(([k,v])=>[k,v.l]),1))}${g.per==='unica'?fld('Prazo',dfield('deadline',{type:'date'})):''}</div>
  <div class="m-foot">${isNew?'':`<button type="button" class="btn danger" data-act="del-goal" data-id="${g.id}">Excluir meta</button>`}<span class="sp"></span><button type="button" class="btn" data-act="close-modal">Cancelar</button><button type="button" class="btn primary" data-act="save-goal">Salvar meta</button></div></div>`}
/* Ícones dos hábitos. Somente o identificador da escolha manual vai para os dados. */
const habitIcons=new Map(HABIT_ICONS.map(([id,category,words,svg])=>{
 const name=words.split(' ')[0];
 return [id,{id,category,name,svg,terms:normTxt(words).split(' '),search:normTxt(words+' '+category)}]
}));
const habitDefaults=new Map([['estudo','clock'],['trabalho-h','briefcase'],['paginas','book-open'],['lazer','gamepad-2'],['duolingo','languages'],['treino','dumbbell']]);
const pillarIcons=new Map([['estudos','graduation-cap'],['trabalho','briefcase'],['saude','heart-pulse'],['leituras','book-open'],['financas','wallet'],['filmes-series','clapperboard']]);
const iconSkip=new Set(['por','com','uma','para','das','dos','min','dia','tempo','pratica']);
function suggestHabitIcon(h){
 const words=normTxt(h.name).split(/[^a-z0-9]+/).filter(w=>w.length>2&&!iconSkip.has(w));
 for(const word of words){
  for(const icon of habitIcons.values())if(icon.terms.includes(word))return icon;
  if(word.length>=4)for(const icon of habitIcons.values())if(icon.terms.some(t=>t.startsWith(word)))return icon
 }
 return habitIcons.get(habitDefaults.get(h.id)||pillarIcons.get(h.pillar)||'target')
}
const habitIcon=h=>habitIcons.get(h.icon)||suggestHabitIcon(h);
const iconSvg=icon=>`<svg class="hi-svg" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${icon.svg}</svg>`;
const habitName=h=>`<span class="hi-item">${iconSvg(habitIcon(h))}<span>${esc(h.name)}</span></span>`;
function iconTile(icon,current){
 return `<button type="button" class="hi-tile" data-act="habit-icon" data-icon="${icon.id}" title="${esc(icon.name)}" aria-label="${esc(icon.name)}" aria-pressed="${icon===current}">${iconSvg(icon)}</button>`
}
function iconSuggestions(h){
 const suggested=suggestHabitIcon(h),current=habitIcon(h);
 const list=[suggested,...[...habitIcons.values()].filter(i=>i.category===suggested.category&&i!==suggested)].slice(0,10);
 if(!list.includes(current))list[list.length-1]=current;
 return `<div class="hi-line"><span class="lbl">Ícones sugeridos</span><button class="linkish sm" type="button" data-act="habit-icons">Ver todos ${CHR}</button></div>
 <div class="hi-grid">${list.map(i=>iconTile(i,current)).join('')}</div>`
}
function refreshHabitIcons(){
 const main=$('.hi-main');if(!main)return;
 const icon=habitIcon(ui.draft);
 main.innerHTML=iconSvg(icon);main.setAttribute('aria-label','Escolher ícone. Atual: '+icon.name);
 $('#hi-quick').innerHTML=iconSuggestions(ui.draft)
}
function iconResults(query='',category=''){
 const q=normTxt(query).trim(),current=habitIcon(ui.draft);
 const icons=[...habitIcons.values()].filter(i=>(!category||category===i.category)&&i.search.includes(q));
 return icons.map(i=>iconTile(i,current)).join('')||'<p class="empty" role="status">Nenhum ícone encontrado. Tente outro nome ou categoria.</p>'
}
function filterHabitIcons(){
 const grid=$('.hi-lib');grid.innerHTML=iconResults($('#hi-search').value,$('#hi-cat').value);grid.scrollTop=0
}
function habitIconModal(){
 const categories=[...new Set([...habitIcons.values()].map(i=>i.category))];
 return `<h2>Escolher ícone</h2><div class="stack"><div class="row2">
 <input class="in" id="hi-search" type="search" aria-label="Buscar ícone" placeholder="Buscar ícone">
 <select class="in" id="hi-cat" aria-label="Categoria"><option value="">Todas as categorias</option>${categories.map(c=>`<option>${esc(c)}</option>`).join('')}</select></div>
 <div class="hi-grid hi-lib">${iconResults()}</div>
 <div class="hi-line"><button type="button" class="linkish sm" data-act="habit-auto">Usar sugestão</button><button type="button" class="btn" data-act="habit-back">Voltar</button></div></div>`
}
function backToHabit(){
 modalFn=habitModal;drawModal();$('.hi-main')?.focus()
}
function chooseHabitIcon(id){
 if(habitIcons.has(id))ui.draft.icon=id;else delete ui.draft.icon;
 if(modalFn===habitIconModal){backToHabit();return}
 refreshHabitIcons();
 $('#hi-quick [aria-pressed="true"]')?.focus({preventScroll:true})
}
const APPS=['Duolingo','Babbel','Busuu','Memrise','Anki','Cambly'];
function schedulePicker(h){
 const selected=h.weekdays??allWeek,n=selected.length;
 return `<div class="habit-plan">
  <div class="habit-plan-head"><b id="habit-days-title">${usesCheckin(h)?'Dias no check‑in':'Dias da semana'}</b><button type="button" class="linkish sm" data-act="habit-all">${n===7?'Limpar seleção':'Todos os dias'}</button></div>
  <div class="habit-days" role="group" aria-labelledby="habit-days-title">${habitDays.map((day,i)=>`<button type="button" data-act="habit-day" data-n="${i+1}" aria-label="${day}" aria-pressed="${selected.includes(i+1)}">${day.slice(0,3)}</button>`).join('')}</div>
  <div class="habit-plan-info" role="status"><b>${n===7?'Todos os dias':n?plu(n,'dia por semana','dias por semana'):'Escolha pelo menos um dia'}</b>
  <small>${!n?'Selecione os dias para salvar o hábito.':h.off?'A agenda volta a valer quando você reativar o hábito.':!usesCheckin(h)?'Esses dias contam em “Constância do mês”.':n===7?'Aparece diariamente em Hoje.':'Aparece em Hoje só nos dias escolhidos.'}</small></div>
 </div>`;
}
function changeSchedule(day){
 const h=ui.draft,days=h.weekdays??allWeek;
 h.weekdays=day?allWeek.filter(n=>n===day?!days.includes(n):days.includes(n)):days.length===7?[]:allWeek.slice();
 const root=$('#modal-root');
 if(!root)return;
 const picker=$('.habit-plan',root);
 if(!picker)return;
 const fresh=document.createElement('template');
 fresh.innerHTML=schedulePicker(h);
 const updated=fresh.content.firstElementChild;
 for(const button of picker.querySelectorAll('[data-n]'))button.setAttribute('aria-pressed',String(h.weekdays.includes(+button.dataset.n)));
 $('[data-act="habit-all"]',picker).textContent=$('[data-act="habit-all"]',updated).textContent;
 $('.habit-plan-info',picker).innerHTML=$('.habit-plan-info',updated).innerHTML;
 $('[data-act="save-habit"]',root).disabled=!h.weekdays.length;
}
function habitModal(){const h=ui.draft,isNew=!habit(h.id),wk=h.pillar==='trabalho'&&h.id!=='trabalho-h';
 const toggleLabel=usesCheckin(h)?'Aparece no check-in':'Hábito ativo';
 const toggleHelp=usesCheckin(h)
  ?(h.off?'Pausado: fica fora do check-in e o histórico continua guardado.':'Desligue para pausar sem perder o histórico.')
  :'Hábitos de Vida financeira não aparecem em Hoje.';
 const example={estudos:'Babbel ou inglês',trabalho:wk?'ligações ou vendas':'horas de trabalho',leituras:'páginas lidas',financas:'registrar gastos','filmes-series':'assistir a um filme'}[h.pillar]||'meditar';
 return `<h2>${wk?(isNew?'Novo número':'Editar número'):isNew?'Novo hábito':'Editar hábito'}</h2><div class="stack"><div class="hi-name"><div><span class="lbl">Ícone</span><button class="hi-main" type="button" data-act="habit-icons" aria-label="Escolher ícone. Atual: ${esc(habitIcon(h).name)}">${iconSvg(habitIcon(h))}</button></div>${fld('Nome',dfield('name',{hint:'hi-name-help'}))}
  <p id="hi-name-help">Por exemplo, ${esc(example)}.</p></div><div id="hi-quick">${iconSuggestions(h)}</div>
  ${h.pillar==='estudos'?`<div class="appchips"><p class="soft">Pratica com algum app? Clique em um para usar o nome dele, ou escreva outro.</p><div class="chips">${APPS.map(a=>`<button type="button" class="chip ${h.name===a?'on':''}" data-act="habit-app" data-v="${a}" aria-pressed="${h.name===a}">${a}</button>`).join('')}</div></div>`:''}
  <div class="${h.type==='num'?'row3':'row2'}">${fld('Como registrar',dsel('type',[['check','Fiz ou não fiz'],['num','Uma quantidade']],1))}${h.type==='num'?fld('Unidade',dfield('unit',{ph:wk?'R$, ligações':'min, pág, km'})):''}${fld('Pilar',dsel('pillar',pillars().map(p=>[p.id,p.name]),1))}</div>
  <div class="${h.type==='check'?'row3':'row2'}">${fld(h.type==='check'?'Meta (vezes)':'Meta (quantidade)',dfield('goal',{type:'number',ph:'0 = sem meta'}))}${fld('Frequência da meta',dsel('per',[['dia','por dia'],['semana','por semana'],['mes','por mês']]))}${h.type==='check'&&!wk?fld('Dias já seguidos',dfield('base',{type:'number'})):''}</div>
  ${schedulePicker(h)}
  <div class="swrow"><span><b>${toggleLabel}</b><small>${toggleHelp}</small></span><button type="button" class="sw ${h.off?'':'on'}" data-act="draft-off" aria-pressed="${!h.off}" aria-label="${toggleLabel}"></button></div>
  <div class="m-foot">${isNew?'':`<button type="button" class="btn danger" data-act="del-habit" data-id="${h.id}">${wk?'Excluir número':'Excluir hábito'}</button>`}<span class="sp"></span><button type="button" class="btn" data-act="close-modal">Cancelar</button><button type="button" class="btn primary" data-act="save-habit" ${h.weekdays?.length===0?'disabled':''}>${wk?'Salvar número':'Salvar hábito'}</button></div></div>`}
const starsInput=(ent,it)=>`<div class="starbtns" role="group" aria-label="Nota em estrelas">${[1,2,3,4,5].map(v=>`<button type="button" class="${(+it.rating||0)>=v?'on':''}" data-act="rate" data-ent="${ent}" data-id="${it.id}" data-v="${v}" aria-label="${v} ${v===1?'estrela':'estrelas'}" aria-pressed="${+it.rating===v}">★</button>`).join('')}</div>`;
const canSearch=()=>!!(store.desktop&&store.desktop.searchCovers);
const coverSide=(ent,it)=>`<div class="m-cover">${coverHTML(it)}${canSearch()?`<button type="button" class="btn sm primary" data-act="cover-search" data-ent="${ent}" data-id="${it.id}" ${ui.busy?'disabled':''}>${ui.busy==='poster'?(ent==='book'?'Trazendo a capa…':'Trazendo o pôster…'):ent==='book'?'Pesquisar livro ou mangá':'Buscar pôster na internet'}</button>`:''}<button type="button" class="btn sm" data-act="pick-cover" data-ent="${ent}" data-id="${it.id}" ${ui.busy?'disabled':''}>${ui.busy==='cover'?'Enviando…':coverSrc(it)?'Trocar por um arquivo':'Enviar do computador'}</button>${coverSrc(it)?`<button type="button" class="btn sm danger" data-act="del-cover" data-ent="${ent}" data-id="${it.id}">Remover capa</button>`:''}<p class="m-cover-tip">Achou a capa em outro site? Copie a imagem e cole aqui com Ctrl+V, ou arraste o arquivo para esta janela.</p></div>`;
function titleSuggestions(ent,item){
 const suggest=!!store.desktop?.suggestTitles,book=ent==='book',kind=item.catalog==='manga'?'manga':'livro';
 return `${book&&suggest?`<div class="seg-clean" role="group" aria-label="Catálogo">${[['livro','Livro'],['manga','Mangá']].map(([k,l])=>`<button type="button" data-act="book-catalog" data-id="${esc(item.id)}" data-k="${k}" class="${kind===k?'active':''}" aria-pressed="${k===kind}">${l}</button>`).join('')}</div>`:''}
 <div class="msug-wrap">${fld('Título',inp(ent,item,'title',{ph:suggest?'Digite o título':book?'Nome do livro':'Nome do título',suggest}))}
 ${suggest?'<div id="msug" class="msug" role="listbox" aria-label="Sugestões de títulos" hidden></div><p id="msug-status" role="status" aria-atomic="true"></p><button type="button" class="linkish msug-retry" data-act="msug-retry" hidden>Tentar novamente</button>':''}</div>
 ${book&&suggest?`<details class="page-log"><summary>Como funciona a busca</summary><p>Ao digitar duas letras, o título é enviado para ${CS_SRC[kind]}. O Painel consulta edições na Open Library e usa o código de algumas edições do Apple Books para conferir idioma e páginas durante a busca ou, se necessário, na seleção. Seus registros de leitura ficam no dispositivo.</p></details>`:''}`
}
function bookModal(id){const b=ENT.book.find(id);if(!b)return'';const pl=readingPlan(b),isCur=currentBook()===b;
 return `<div class="m-grid m-edit"><div class="stack m-edit-fields"><h2 style="margin:0">Livro</h2>${titleSuggestions('book',b)}${fld('Autor',inp('book',b,'author'))}
  <div class="row3">${fld('Situação',sel('book',b,'status',[['quero','Quero ler'],['lendo','Lendo'],['lido','Lido']],'modal'))}${fld('Total de páginas',inp('book',b,'pages',{type:'number',step:'1',live:'modal'}))}${fld('Página atual',inp('book',b,'page',{type:'number',step:'1',live:'modal'}))}</div>
  <div class="row3">${fld('Comecei em',inp('book',b,'start',{type:'date'}))}${fld('Quero terminar até',inp('book',b,'deadline',{type:'date',live:'modal'}))}${fld('Terminei em',inp('book',b,'end',{type:'date'}))}</div>
  ${b.status==='lendo'&&pl?`<p class="formula" style="margin:0">${pl.perDay!=null?`Faltam ${pl.left} páginas em ${pl.days} dias: leia pelo menos <strong>${pl.perDay} páginas por dia</strong>.`:pl.days!=null?`O prazo já passou e faltam ${pl.left} páginas. Escolha uma nova data.`:`Faltam ${pl.left} páginas. Defina uma data para calcular as páginas por dia.`}${isCur?' Esta é a sua leitura atual.':''}</p>`:''}
  <div class="fld"><span class="lbl">Minha nota</span>${starsInput('book',b)}</div>
  ${fld('Anotações',area('book',b,'notes',7,'Trechos, ideias e o que ficou deste livro'))}
  ${itemFooter('book',b,'livro',(b.status==='lendo'&&!isCur?`<button type="button" class="btn" data-act="set-current" data-id="${b.id}">Tornar leitura atual</button>`:'')+(b.status==='lido'?`<button type="button" class="btn" data-act="reread" data-id="${b.id}">Começar releitura</button>`:''))}</div>${coverSide('book',b)}</div>`}
function mediaModal(id){const m=ENT.media.find(id);if(!m)return'';const ep=m.kind!=='filme';
 return `<div class="m-grid m-edit"><div class="stack m-edit-fields"><h2 style="margin:0">Filme, série ou anime</h2>${titleSuggestions('media',m)}
  <div class="row3">${fld('Tipo',sel('media',m,'kind',[['filme','Filme'],['serie','Série'],['anime','Anime']],'modal'))}${fld('Situação',sel('media',m,'status',[['quero','Quero ver'],['visto','Já assisti']],'modal'))}${fld(ep?'Terminei em':'Assisti em',inp('media',m,'date',{type:'date'}))}</div>
  ${ep?"":fld("Duração (minutos)",inp("media",m,"runtime",{type:"number",step:"1",ph:"opcional"}))}
  ${fld('Sinopse',area('media',m,'synopsis',4,'Preenchida pela busca quando disponível'))}
  <div class="fld"><span class="lbl">Minha nota</span>${starsInput('media',m)}</div>
  ${fld('Anotações',area('media',m,'notes',7,'O que achei, cenas marcantes, com quem vi'))}
  ${itemFooter('media',m,'título')}</div>${coverSide('media',m)}</div>`}
function courseModal(id){const c=ENT.course.find(id);if(!c)return'';const ce=c.cert,isNew=ui.newItem&&ui.newItem.id===c.id,kl=cK(c.kind),subs=D.edu.subjects.filter(s=>s.course===c.id);
 const cert=ce?`<div class="cert"><span>${pill('good','Certificado anexado')}</span><span class="item-s">${esc(ce.name||'arquivo')}</span><a class="btn sm" href="${esc(aurl(ce.asset))}" target="_blank" rel="noopener">Abrir</a><button type="button" class="btn sm danger" data-act="del-cert" data-id="${c.id}">Remover</button>${/^image\//.test(ce.type||'')?`<img src="${esc(aurl(ce.asset))}" alt="Certificado de ${esc(c.title||'curso')}">`:''}</div>`
  :`<div class="cert"><button type="button" class="btn sm" data-act="add-cert" data-id="${c.id}" ${ui.busy||!store.assets?'disabled':''}>${ui.busy==='cert'?'Enviando…':'Anexar certificado'}</button><span class="item-s">${store.assets?'PDF, PNG ou JPG, até 20 MB.':'Para anexar o certificado, use o Painel da Vida instalado no computador.'}</span></div>`;
 const hrs=+c.hours||0,st=courseMin(c)/60;
 return `<h2>${isNew?'Novo: '+esc(kl.toLowerCase()):esc(kl)}</h2><div class="stack">${fld('Nome',inp('course',c,'title',{ph:c.kind==='faculdade'?'Ex.: Análise e Desenvolvimento de Sistemas':c.kind==='idioma'?'Ex.: Inglês intermediário':c.kind==='preparatorio'?'Ex.: Concurso TRT, ENEM':'Nome do curso'}))}
  <div class="row3">${fld('Instituição',inp('course',c,'org'))}${fld('Tipo',sel('course',c,'kind',CK,'modal'))}${fld('Situação',sel('course',c,'status',[['planejado','Planejado'],['andamento','Em andamento'],['concluido','Concluído']],'modal'))}</div>
  <div class="row3">${fld('Comecei em',inp('course',c,'start',{type:'date'}))}${fld('Prazo para concluir (opcional)',inp('course',c,'deadline',{type:'date'}))}${fld('Concluí em',inp('course',c,'doneDate',{type:'date'}))}</div>
  <div class="row2">${fld('Meta deste curso',inp('course',c,'goal')+'<small class="field-example">Ex.: 2 aulas por semana</small>')}${fld('Carga horária (h)',inp('course',c,'hours',{type:'number',live:'modal'}))}</div>
  ${hrs?`<p class="formula" style="margin:0">Você registrou ${num(f1(st))} de ${num(hrs)} horas neste curso${st<hrs?`. Faltam ${num(f1(hrs-st))} horas`:''}.</p>`:''}
  ${isNew?'<p class="formula">Depois de salvar o curso, você poderá adicionar matérias.</p>':`<div class="fld"><span class="lbl">Matérias ou disciplinas</span><div class="chips">${subs.map(s=>`<button type="button" class="chip" style="${tone(toneIdx(D.edu.subjects,s.id))}" data-act="edit-subject" data-id="${s.id}" data-course="${c.id}"><i class="tdot" aria-hidden="true"></i>${esc(s.name)}</button>`).join('')}<button type="button" class="btn sm" data-act="add-subject" data-course="${c.id}">Nova matéria neste curso</button></div></div>`}
  <div class="fld"><span class="lbl">Certificado</span>${cert}</div>
  ${fld('Validade do certificado (opcional)',inp('course',c,'validity',{type:'date'}))}
  ${fld('Anotações',area('course',c,'notes',5,'Resumos, links e o que você aprendeu'))}
  ${itemFooter('course',c,'curso')}</div>`}
function sessionModal(){const s=ui.draft,q=s.kind==='questoes'||s.kind==='simulado',w=s.kind==='escrita'||s.kind==='redacao';
 return `<h2>Registrar estudo</h2><div class="stack">
  <div class="row3 wide-3">${fld('Quanto tempo',dfield('dur',{hint:'hint-dur'})+'<small class="field-example" id="hint-dur">Ex.: 50 ou 1h30</small>')}${fld('Dia',dfield('date',{type:'date'}))}${fld('Atividade',dsel('kind',SES_K,1))}</div>
  ${fld('Matéria ou curso',dsel('of',ofOpts(s.of)))}
  ${fld('O que você estudou',dfield('topic',{hint:'hint-topic'})+'<small class="field-example" id="hint-topic">Ex.: controle de constitucionalidade, capítulo 3</small>')}
  ${q?`<div class="row2">${fld('Questões feitas',dfield('q',{type:'number'}))}${fld('Acertos',dfield('ok',{type:'number'}))}</div>`:''}
  ${w?`<div class="row2">${fld('Palavras escritas',dfield('words',{type:'number',ph:'opcional'}))}<span></span></div>`:''}
  ${fld('Onde parei, para retomar na próxima vez',dfield('last',{hint:'hint-last'})+'<small class="field-example" id="hint-last">Ex.: artigo 5º, inciso X</small>')}
  ${swRow('rev','Agendar revisões em 1, 7 e 30 dias','O que você estudou volta para “Para estudar hoje” nessas datas.')}
  ${q?swRow('revErr','Refazer os erros daqui a 7 dias','Entra como uma revisão própria, separada das outras.'):''}
  <div class="m-foot"><span class="sp"></span><button type="button" class="btn" data-act="close-modal">Cancelar</button><button type="button" class="btn primary" data-act="save-session">Salvar registro</button></div></div>`}
function examModal(){const x=ui.draft,isNew=!byId(D.edu.exams,x.id),gr=exGraded(x.kind),main=x.kind==='prova'||x.kind==='qualificacao'||x.kind==='simulado';
 return `<h2>${isNew?'Nova data':esc(exK(x.kind))}</h2><div class="stack">
  <div>${fld('Nome',dfield('title',{hint:'hint-exam-title'}))}<small class="field-example" id="hint-exam-title">Ex.: P2 de Cálculo ou ENEM.</small></div>
  <div class="row2">${fld('Tipo',dsel('kind',EX_K,1))}${fld('Data',dfield('date',{type:'date'}))}</div>
  ${fld('Matéria ou curso',dsel('of',ofOpts(x.of)))}
  <div class="row2">${fld('Repetir',dsel('repeat',REP))}<span></span></div>
  ${gr?`<div class="row2 exam-grades">
   <div>${fld('Nota que tirei',dfield('score',{type:'number',hint:'hint-exam-score'}))}<small class="field-example" id="hint-exam-score">Você pode preencher a nota depois.</small></div>
   ${fld('Nota máxima',dfield('max',{type:'number'}))}
  </div>`:''}
  ${main?swRow('main','Mostrar a contagem regressiva no topo de Estudos','Use para a prova que guia o seu plano, como o concurso, o ENEM ou a qualificação.'):''}
  ${fld(x.kind==='orientacao'?'Pauta e o que ficou combinado':'Anotações',darea('notes',4,x.kind==='orientacao'?'Antes: o que levar para discutir. Depois: o que ficou combinado.':'Conteúdo que cai, local, materiais'))}
  <div class="m-foot">${isNew?'':`<button type="button" class="btn danger" data-act="del-exam" data-id="${x.id}">Excluir</button>`}${!isNew&&x.repeat?`<button type="button" class="btn" data-act="exam-next" data-id="${x.id}">Avançar recorrência</button>`:''}<span class="sp"></span><button type="button" class="btn" data-act="close-modal">Cancelar</button><button type="button" class="btn primary" data-act="save-exam">Salvar</button></div></div>`}
function subjectModal(){const s=ui.draft,isNew=!subj(s.id),auto=(cycle().rows.find(r=>r.s.id===s.id)||{}).tgt,t=today();
 const ses=isNew?[]:D.edu.sessions.filter(x=>x.subject===s.id).sort((a,b)=>a.date<b.date?1:-1).slice(0,5),exs=isNew?[]:D.edu.exams.filter(x=>x.subject===s.id).sort(byDate);
 const hist=ses.length||exs.length?`<div class="fld"><span class="lbl">Histórico</span><ul class="ses">${exs.map(x=>`<li><span class="ses-d">${esc(fmtDateY(x.date))}</span><span class="ses-b">${esc(x.title||exK(x.kind))}<small>${esc(exK(x.kind))}${x.date>=t?', '+whenTxt(daysBetween(t,x.date)):''}</small></span><span class="ses-m">${graded().includes(x)?num(x.score)+' de '+num(x.max):''}</span><span></span></li>`).join('')}${ses.map(x=>`<li><span class="ses-d">${esc(fmtDate(x.date))}</span><span class="ses-b">${esc(sesK(x.kind))}${x.topic?`<small>${esc(x.topic)}</small>`:''}</span><span class="ses-m">${hmMin(+x.min||0)}</span><span></span></li>`).join('')}</ul></div>`:'';
 return `<h2>${isNew?'Nova matéria':'Matéria'}</h2><div class="stack">${fld('Nome',dfield('name',{ph:'Ex.: Direito Constitucional, Cálculo I, Redação, Revisão de literatura'}))}
  ${fld('Faz parte de',dsel('course',[['','Nenhum curso'],...D.edu.courses.map(c=>[c.id,cK(c.kind)+': '+(c.title||'sem nome')])]))}<div class="row3">${fld('Horas por semana',dfield('weekly',{type:'number',ph:auto&&!(+s.weekly>0)?'automático: '+hmMin(auto):'automático'}))}${fld('Peso na prova ou no semestre',dsel('weight',[['1','1, pesa pouco'],['2','2'],['3','3, peso médio'],['4','4'],['5','5, pesa muito']]))}${fld('Para mim é',dsel('level',[['facil','Fácil'],['media','Média'],['dificil','Difícil']]))}</div>
  <p class="formula" style="margin:0">Sem horas definidas, a meta de estudo da semana é dividida entre as matérias pelo peso e pela dificuldade.</p>
  <div class="row3">${fld('Faltas',dfield('absences',{type:'number'}))}${fld('Limite de faltas',dfield('maxAbs',{type:'number',ph:'opcional'}))}${fld('Nota mínima para passar',dfield('minGrade',{type:'number',ph:'opcional'}))}</div>
  ${fld('Onde parei',dfield('last',{ph:'Ex.: capítulo 4, exercício 12'}))}
  ${hist}
  <div class="m-foot">${isNew?'':`<button type="button" class="btn danger" data-act="del-subject" data-id="${s.id}">Excluir matéria</button>`}<span class="sp"></span><button type="button" class="btn" data-act="subject-cancel">Cancelar</button><button type="button" class="btn primary" data-act="save-subject">Salvar matéria</button></div></div>`}
/* ---------- Vida financeira: janelas de cadastro ---------- */
const FREQ=[['mensal','Todo mês'],['anual','Uma vez por ano']];
const MONTHS=MES_LONG.map((l,i)=>[String(i+1),l[0].toUpperCase()+l.slice(1)]);
const dmonth=k=>`<input id="d-${k}" class="in" type="month" value="${esc(ui.draft[k]||'')}" data-draft="${k}">`;
const finFoot=(isNew,label)=>`<div class="m-foot">${isNew?'':`<button type="button" class="btn danger" data-act="fin-del">Excluir</button>`}<span class="sp"></span><button type="button" class="btn" data-act="close-modal">Cancelar</button><button type="button" class="btn primary" data-act="fin-save">${label}</button></div>`;
const FIN_T={income:['Nova renda','Renda'],bill:['Nova conta','Conta'],recv:['Novo valor a receber','Valor a receber'],card:['Novo cartão','Cartão de crédito'],debt:['Nova dívida','Dívida'],invest:['Novo objetivo','Objetivo'],tx:['Novo lançamento','Lançamento']};
function finModal(){const d=ui.draft,k=d._k,isNew=d._new,F=D.fin,T=FIN_T[k],h=`<h2>${isNew?T[0]:T[1]}</h2>`;
 if(k==='income')return h+`<div class="stack">${fld('Nome',dfield('name',{hint:'hint-name'})+'<small class="field-example" id="hint-name">Ex.: salário, aposentadoria do INSS, pró-labore</small>')}
  <div class="row3 wide-1">${fld('Tipo',dsel('kind',INC_K))}${fld('Valor líquido (R$)',dmoney('amount'))}${fld('Dia em que cai',dfield('day',{type:'number',ph:'1 a 31'}))}</div>
  <div class="row3">${fld('Frequência',dsel('freq',FREQ,1))}${d.freq==='anual'?fld('Mês',dsel('month',MONTHS))+fld('Parcelas',dfield('parts',{type:'number',ph:'1'})):fld('De quem (opcional)',dfield('who',{ph:F.split?'Ex.: Ana':'Ex.: você'}))+'<span></span>'}</div>
  <p class="formula" style="margin:0">Use o valor que cai na conta. Renda que varia: cadastre um pró-labore fixo e marque “Minha renda varia” para ver a média dos meses.</p>${finFoot(isNew,'Salvar renda')}</div>`;
 if(k==='bill')return h+`<div class="stack">${fld('Nome',dfield('name',{ph:d.freq==='anual'?'Ex.: IPVA, IPTU, matrícula, seguro do carro':'Ex.: aluguel, luz, internet, plano de saúde'}))}
  <div class="row3">${fld(d.freq==='anual'?'Valor total no ano (R$)':'Valor (R$)',dmoney('amount'))}${fld('Dia do vencimento',dfield('day',{type:'number',ph:'1 a 31'}))}${fld('Categoria',dsel('cat',BILL_CATS.map(c=>[c,c])))}</div>
  ${d.freq==='anual'?`<div class="row3">${fld('Frequência',dsel('freq',FREQ,1))}${fld('Mês do vencimento',dsel('month',MONTHS))}${fld('Em quantas parcelas',dfield('parts',{type:'number',ph:'1'}))}</div>`:`<div class="row3">${fld('Frequência',dsel('freq',FREQ,1))}<span></span><span></span></div><div class="row2">${fld('Começa em',dmonth('since'))}${fld('Termina em (opcional)',dmonth('until'))}</div>`}
  ${d.freq!=='anual'&&!isNew?fld(`Valor em ${mLong(ui.finMonth)}, se mudou (R$)`,dmoney('amtNow','igual ao de sempre')):''}
  ${F.split?swRow('shared','Conta da casa','Entra na divisão entre as pessoas da casa.'):''}${finFoot(isNew,'Salvar conta')}</div>`;
 if(k==='recv')return h+`<div class="stack">${fld('De quem ou de quê',dfield('name',{ph:'Ex.: freela do site, reembolso, venda'}))}<div class="row2">${fld('Valor (R$)',dmoney('amount'))}${fld('Data prevista',dfield('date',{type:'date'}))}</div>
  ${swRow('maybe','Ainda não é certo','Fica fora do “Livre para gastar” até você marcar como recebido.')}${finFoot(isNew,'Salvar')}</div>`;
 if(k==='card')return h+`<div class="stack">${fld('Nome do cartão',dfield('name',{ph:'Ex.: Nubank, Itaú Click'}))}<div class="row3">${fld('Dia de fechamento',dfield('closeDay',{type:'number',ph:'1 a 31'}))}${fld('Dia de vencimento',dfield('dueDay',{type:'number',ph:'1 a 31'}))}${fld('Limite que você se permite (R$)',dmoney('max','opcional'))}</div>
  <p class="formula" style="margin:0">Compras feitas até o dia de fechamento entram na fatura do mês; depois dele, na seguinte. O limite pessoal é o máximo que você quer gastar por fatura, não o limite do banco.</p>${finFoot(isNew,'Salvar cartão')}</div>`;
 if(k==='debt')return h+`<div class="stack">${fld('Nome',dfield('name',{ph:'Ex.: cartão no rotativo, cheque especial, empréstimo, acordo'}))}<div class="row3">${fld('Credor',dfield('creditor',{ph:'Ex.: banco, loja'}))}${fld('Saldo devedor hoje (R$)',dmoney('balance'))}${fld('Juros ao mês (%)',dmoney('rate','Ex.: 2,5'))}</div>
  <div class="row3">${fld('Parcela (R$)',dmoney('payment','opcional'))}${fld('Parcelas restantes',dfield('left',{type:'number',ph:'opcional'}))}${fld('Dia de pagamento',dfield('dueDay',{type:'number',ph:'1 a 31'}))}</div>
  ${fld('Situação',dsel('status',[['emdia','Em dia'],['atrasada','Atrasada'],['negociando','Em negociação'],['quitada','Quitada']]))}
  <p class="formula" style="margin:0">Com parcela e dia de pagamento, a parcela entra nas contas do mês. Ao marcar como paga, o saldo devedor cai pelo valor pago menos os juros do mês.</p>${finFoot(isNew,'Salvar dívida')}</div>`;
 if(k==='invest'){const lc=lifeCost();return h+`<div class="stack">${fld('Nome',dfield('name',{ph:d.kind==='reserva'?'Reserva de emergência':'Ex.: viagem, entrada do apartamento, aposentadoria'}))}
  <div class="row3 wide-1">${fld('Tipo',dsel('kind',[['reserva','Reserva de emergência'],['objetivo','Outro objetivo']],1))}${d.kind==='reserva'?fld('Meses do custo de vida',dfield('months',{type:'number',ph:'Ex.: 6'})):fld('Valor que quer juntar (R$)',dmoney('target'))}${fld('Já guardado (R$)',dmoney('saved'))}</div>
  <div class="row2">${fld('Aporte por mês (R$)',dmoney('monthly'))}${fld('Quero chegar até (opcional)',dmonth('by'))}</div>
  ${d.kind==='reserva'?`<p class="formula" style="margin:0">${lc.v?`Seu custo de vida é de ${brl(lc.v)} por mês. ${+d.months?`${num(+d.months)} meses dão ${brl(+d.months*lc.v)}.`:''}`:'Cadastre as contas fixas ou importe o extrato para o painel calcular o seu custo de vida.'} O comum é de 3 a 6 meses, e de 6 a 12 para quem tem renda variável.</p>`:''}${finFoot(isNew,'Salvar objetivo')}</div>`}
 if(k==='tx'){const cards=F.cards.map(c=>['c:'+c.id,'Cartão '+(c.name||'sem nome')]);return h+`<div class="stack">${fld('Descrição',dfield('desc',{ph:'Ex.: mercado, farmácia, presente'}))}
  <div class="row3">${fld('Tipo',dsel('sign',[['-','Gasto'],['+','Entrada']]))}${fld('Valor (R$)',dmoney('amount'))}${fld('Data',dfield('date',{type:'date'}))}</div>
  <div class="row3 wide-1">${fld('Categoria',dsel('cat',CATS.map(c=>[c,c]),1))}${fld('Pago com',dsel('pay',[['conta','Conta'],...cards],1))}${/^c:/.test(d.pay||'')&&isNew?fld('Parcelas',dfield('parts',{type:'number',ph:'1'})):'<span></span>'}</div>
  ${d.cat==='Pagamento de fatura'&&d.pay==='conta'&&F.cards.length?`<div class="row2">${fld('Paga a fatura do cartão',dsel('payCard',[['','Não vincular'],...F.cards.map(c=>[c.id,c.name||'Cartão sem nome'])],1))}${d.payCard?fld('Fatura que vence em',dfield('payInv',{type:'month'})):'<span></span>'}</div><p class="formula" style="margin:0">Vinculado, o pagamento tira o valor do saldo mas não conta como gasto de novo, porque as compras já estão na fatura.</p>`:''}
  ${F.bizOn?fld('Conta',dsel('acc',[['pf','Pessoal'],['pj','Empresa']])):''}${finFoot(isNew,'Salvar lançamento')}</div>`}
 return''}
function limitsModal(){return `<h2>Limites por categoria</h2><div class="stack"><p class="formula" style="margin:0">Quanto você quer gastar no máximo por mês em cada categoria. Deixe em branco o que não quer limitar.</p>
 <div class="lims">${BILL_CATS.map(c=>`<label class="fld"><span class="lbl">${esc(c)}</span>${dmoney('l_'+c,'sem limite')}</label>`).join('')}</div>
 <div class="m-foot"><span class="sp"></span><button type="button" class="btn" data-act="close-modal">Cancelar</button><button type="button" class="btn primary" data-act="fin-save-limits">Salvar limites</button></div></div>`}
function costModal(){const lc=lifeCost();return `<h2>Custo de vida</h2><div class="stack"><p class="formula" style="margin:0">É quanto você gasta num mês normal. Ele define o tamanho da reserva de emergência. ${lc.src==='manual'?'':`Pelo painel: ${brl(lc.v)}.`}</p>${fld('Meu custo de vida por mês (R$)',dmoney('cost','deixe em branco para o painel calcular'))}
 <div class="m-foot"><span class="sp"></span><button type="button" class="btn" data-act="close-modal">Cancelar</button><button type="button" class="btn primary" data-act="fin-save-cost">Salvar</button></div></div>`}
function importModal(){const I=ui.imp,card=I.kind==='fatura',k=card?-1:1,st=classifyImport(I),rows=I.rows.filter((r,i)=>st[i]!=='skip'),ds=rows.map(r=>r.date).sort(),F=D.fin;
 const go=I.rows.filter((r,i)=>willImport(I,st,i)),dups=st.filter(x=>x==='dup').length,maybe=I.rows.map((r,i)=>({r,i})).filter(x=>st[x.i]==='maybe'),pays=importPayments(I,st),unlinked=card?0:go.filter(r=>r.amount<0&&guessCat(r.desc,r.amount)==='Pagamento de fatura').length-pays.length;
 const ins=sum(go.filter(r=>r.amount*k>0).map(r=>r.amount*k)),outs=-sum(go.filter(r=>r.amount*k<0).map(r=>r.amount*k)),M=card?null:importMatches(go,I.acc),on=t=>(I.unchecked||[]).includes(t)?'':'checked';
 const cardSel=card?`<div class="row2">${fld('Cartão',`<select class="in" id="imp-card">${F.cards.map(c=>`<option value="${c.id}" ${I.card===c.id?'selected':''}>${esc(c.name||'Cartão')}</option>`).join('')}<option value="__new" ${I.card==='__new'?'selected':''}>Novo cartão…</option></select>`)}${I.card==='__new'?fld('Nome do novo cartão',`<input class="in" id="imp-cardname" value="${esc(I.cardName||'')}" placeholder="Ex.: Nubank">`):fld('Fatura que vence em',`<input class="in" type="month" id="imp-inv" value="${esc(I.inv||'')}">`)}</div>${I.card==='__new'?fld('Fatura que vence em',`<input class="in" type="month" id="imp-inv" value="${esc(I.inv||'')}">`):''}`:'';
 const S1=`<p>Encontrei <strong>${plu(rows.length,'lançamento','lançamentos')}</strong> em “${esc(I.name)}”, de ${fmtDate(ds[0])} a ${fmtDate(ds[ds.length-1])}.</p>
  <div class="imp-q"><span id="imp-q1">Que arquivo é este</span><div class="chips" role="group" aria-labelledby="imp-q1">${[['extrato','Extrato da conta'],['fatura','Fatura de cartão']].map(([v,l])=>`<button type="button" class="chip ${I.kind===v?'on':''}" data-act="imp-kind" data-v="${v}" aria-pressed="${I.kind===v}">${l}</button>`).join('')}</div></div>
  ${F.bizOn&&!card?`<div class="imp-q"><span id="imp-q2">De qual conta</span><div class="chips" role="group" aria-labelledby="imp-q2">${[['pf','Conta pessoal'],['pj','Conta da empresa']].map(([v,l])=>`<button type="button" class="chip ${I.acc===v?'on':''}" data-act="imp-acc" data-v="${v}" aria-pressed="${I.acc===v}">${l}</button>`).join('')}</div></div>`:''}
  ${cardSel}
  <div class="stat-row"><div><b>${brl(ins)}</b><span>${card?'créditos e estornos':'entradas'}</span></div><div><b>${brl(outs)}</b><span>${card?'compras':'saídas'}</span></div>${card?`<div><b>${rows.filter(r=>parseInst(r.desc,true)).length}</b><span>compras parceladas</span></div>`:''}</div>
  ${card?'<p class="formula" style="margin:0">Nas faturas, os valores positivos são compras. A linha de pagamento da fatura anterior é ignorada, e o pagamento da fatura no extrato do banco não conta como gasto de novo.</p>':''}
  ${dups?`<p class="formula" style="margin:0">${plu(dups,'lançamento já estava','lançamentos já estavam')} no painel com o mesmo identificador nesta conta e ${dups>1?'ficam':'fica'} de fora.</p>`:''}
`,S2=`  ${maybe.length?`<div class="fin-note"><h3>Possíveis duplicados (${maybe.length})</h3><p class="formula" style="margin:0 0 8px">Já existe no painel um lançamento com a mesma data, descrição e valor. Pode ser o mesmo, ou duas compras iguais. Desmarque os que já estão lançados.</p>
   <ul class="imp-m">${maybe.map(({r,i})=>`<li><label><input type="checkbox" data-imp-dup="${i}" ${(I.dupSkip||[]).includes(i)?'':'checked'}> Importar ${fmtDate(r.date)} · ${esc(r.desc)} · ${brl(Math.abs(r.amount))}<small class="item-s">Mesma data, descrição e valor em ${I.kind==='fatura'?'uma fatura deste cartão':'um lançamento desta conta'}.</small></label></li>`).join('')}</ul>
   <div style="display:flex;gap:8px;margin-top:8px"><button type="button" class="btn sm" data-act="imp-dup-all" data-v="on">Importar todos</button><button type="button" class="btn sm" data-act="imp-dup-all" data-v="off">Pular todos</button></div></div>`:''}
`,S3=`  ${pays.length?`<div class="fin-note"><h3>Pagamentos de fatura</h3><p class="formula" style="margin:0 0 8px">Tiram o valor do saldo, mas não contam como gasto de novo: as compras já estão na fatura do cartão.</p><ul class="imp-m">${pays.map(x=>`<li><label><input type="checkbox" data-imp-match="${esc(x.token)}" ${on(x.token)}> ${brl(x.amount)} em ${fmtDate(x.date)} paga a fatura do ${esc(x.card.name||'cartão')} de ${mShort(x.inv)}</label></li>`).join('')}</ul></div>`:''}
  ${unlinked>0?`<p class="formula" style="margin:0">${plu(unlinked,'pagamento de fatura ficou','pagamentos de fatura ficaram')} sem cartão identificado. Depois, abra o lançamento e escolha o cartão e a fatura.</p>`:''}
  ${M&&(M.bills.length||M.inc.length||M.recv.length)?`<div class="fin-note"><h3>Confira o que será marcado</h3><ul class="imp-m">${M.bills.map(x=>`<li><label><input type="checkbox" data-imp-match="${esc(x.token)}" ${(I.unchecked||[]).includes(x.token)?'':'checked'}> Conta “${esc(x.name)}” de ${mShort(x.m)} como paga</label></li>`).join('')}${M.inc.map(x=>`<li><label><input type="checkbox" data-imp-match="${esc(x.token)}" ${(I.unchecked||[]).includes(x.token)?'':'checked'}> “${esc(x.name)}” de ${mShort(x.m)} como recebido</label></li>`).join('')}${M.recv.map(x=>`<li><label><input type="checkbox" data-imp-match="${esc(x.token)}" ${(I.unchecked||[]).includes(x.token)?'':'checked'}> “${esc(x.name)}” como recebido</label></li>`).join('')}</ul></div>`:''}
`,S4=`  ${!card&&(I.acc||'pf')==='pf'?`<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="imp-bal" ${I.bal?'checked':''}> ${ins-outs>=0?`Somar ${brl(ins-outs)} ao`:`Tirar ${brl(outs-ins)} do`} saldo em conta (só se o saldo que você digitou é de antes destes lançamentos)</label>`:''}
  ${I.mdy?'<p class="formula" style="margin:0">As datas deste arquivo estão no formato mês/dia e foram lidas assim.</p>':''}
  <p class="formula" style="margin:0">Linhas de saldo são ignoradas.</p>
`;
 // Em etapas: o arquivo e o resumo; os possíveis duplicados; os pagamentos de fatura e contas que serão marcadas; a confirmação.
 const steps=[['Arquivo',S1],maybe.length&&['Duplicados',S2],S3.trim()&&['Pagamentos e contas',S3],['Confirmar',S4]].filter(Boolean),n=steps.length,si=clamp(+I.step||0,0,n-1),last=si===n-1;
 return `<h2>Importar extrato</h2><ol class="imp-steps" aria-label="Etapas">${steps.map(([t],q)=>`<li class="${q<si?'done':q===si?'on':''}" ${q===si?'aria-current="step"':''}><span>${q<si?CHECK:q+1}</span>${t}</li>`).join('')}</ol><div class="stack">${steps[si][1]}${last?`<p class="imp-sum">Vão entrar <b>${plu(go.length,'lançamento','lançamentos')}</b>: ${brl(ins)} em ${card?'créditos':'entradas'} e ${brl(outs)} em ${card?'compras':'saídas'}.</p>`:''}
  <div class="m-foot">${si?'<button type="button" class="btn" data-act="imp-step" data-d="-1">Voltar</button>':''}<span class="sp"></span><button type="button" class="btn" data-act="close-modal">Cancelar</button>${last?`<button type="button" class="btn primary" data-act="do-import" ${go.length?'':'disabled'}>${go.length?`Importar ${plu(go.length,'lançamento','lançamentos')}`:'Nada novo para importar'}</button>`:`<button type="button" class="btn primary" data-act="imp-step" data-d="1">Continuar</button>`}</div></div>`}
// Duplicados na importação. Confirmado: mesmo identificador da transação (FITID) vindo da mesma conta de origem
// (o cartão, ou a conta pessoal/da empresa e, quando o OFX informa, banco e número da conta) — esses ficam de fora sozinhos.
// Possível: só data, descrição e valor iguais a um lançamento que já existe — aparece para revisão, porque duas compras podem ser iguais.
const txScope=x=>x.card?'c:'+x.card:'a:'+(x.acc==='pj'?'pj':'pf');
const simKey=(date,desc,amount)=>date+'|'+normTxt(desc).replace(/\s+/g,' ').trim()+'|'+f2(amount);
function classifyImport(I){const card=I.kind==='fatura',k=card?-1:1,scope=card?'c:'+(I.card||''):'a:'+(I.acc==='pj'?'pj':'pf'),acct=I.acct||'',ids=new Set(),simAll=new Map(),simNoId=new Map();
 for(const x of allTx()){if(txScope(x)!==scope)continue;if(x.fitid&&(!x.acct||!acct||x.acct===acct))ids.add(x.fitid);const sk=simKey(x.date,x.desc,x.amount);simAll.set(sk,(simAll.get(sk)||0)+1);if(!x.fitid)simNoId.set(sk,(simNoId.get(sk)||0)+1)}
 const seenIds=new Set(),seen=new Map();
 return I.rows.map(r=>{const amount=f2(r.amount*k);if(card&&guessCat(r.desc,amount)==='Pagamento de fatura')return'skip';
  if(r.fitid){if(ids.has(r.fitid)||seenIds.has(r.fitid))return'dup';seenIds.add(r.fitid)}
  // Uma linha com identificador só se parece com lançamentos antigos sem identificador; duas linhas com identificadores diferentes são transações diferentes.
  const sk=simKey(r.date,r.desc,amount),pool=r.fitid?simNoId:simAll,ck=(r.fitid?'i|':'a|')+sk,j=(seen.get(ck)||0)+1;seen.set(ck,j);return j<=(pool.get(sk)||0)?'maybe':'new'})}
const willImport=(I,st,i)=>st[i]==='new'||(st[i]==='maybe'&&!(I.dupSkip||[]).includes(i));
const nameIn=(name,desc)=>{const stop=new Set(['conta','pagamento','recebimento','pago','paga','pix','boleto','transferencia','valor','cartao','fatura','credito','banco']),words=normTxt(name).split(/[^a-z0-9]+/).filter(w=>w.length>=3&&!stop.has(w)),text=new Set(normTxt(desc).split(/[^a-z0-9]+/));return words.some(w=>text.has(w))};
// Qual cartão e qual fatura um pagamento do extrato quita: primeiro pelo valor da fatura, depois pelo nome do cartão na descrição;
// com um cartão só, é dele. A fatura é a que vence mais perto da data do pagamento.
function payLink(date,v,desc){const cards=D.fin.cards,m0=date.slice(0,7),months=[addMonths(m0,-1),m0,addMonths(m0,1)];
 const opts=c=>months.map(m=>{const iv=invoiceTotal(c,m).v,due=+c.dueDay?m+'-'+String(dueN(c.dueDay,m)).padStart(2,'0'):'';return{card:c,inv:m,amt:iv>0&&Math.abs(iv-v)<=Math.max(1,iv*.01),gap:due?Math.abs(daysBetween(due,date)):(m===m0?0:99)}});
 const best=L=>L.sort((a,b)=>a.gap-b.gap)[0],one=L=>new Set(L.map(x=>x.card.id)).size===1;
 const byAmt=cards.flatMap(opts).filter(x=>x.amt);if(byAmt.length&&one(byAmt))return best(byAmt);
 const named=cards.filter(c=>nameIn(c.name||'',desc));if(named.length===1)return best(opts(named[0]).filter(x=>x.gap<=31))||null;
 if(cards.length===1)return best(opts(cards[0]).filter(x=>x.gap<=31))||null;return null}
function importPayments(I,st){if(I.kind==='fatura')return[];const out=[];I.rows.forEach((r,i)=>{if(!willImport(I,st,i)||r.amount>=0||guessCat(r.desc,r.amount)!=='Pagamento de fatura')return;const lk=payLink(r.date,-r.amount,r.desc);if(lk)out.push({i,card:lk.card,inv:lk.inv,token:'pay:'+i,amount:-r.amount,date:r.date})});return out}
function importMatches(rows,acc){if(acc==='pj')return{bills:[],inc:[],recv:[]};const out={bills:[],inc:[],recv:[]},entries=[],near=(a,b,p)=>Math.abs(Math.abs(a)-b)<=Math.max(.01,b*p);
 const stop=new Set(['conta','pagamento','recebimento','pago','paga','pix','boleto','transferencia','valor']);
 const named=(name,desc)=>{const words=normTxt(name).split(/[^a-z0-9]+/).filter(w=>w.length>=3&&!stop.has(w)),text=new Set(normTxt(desc).split(/[^a-z0-9]+/));return words.some(w=>text.has(w))};
 const add=(kind,o,m,name,amount,sign,p,ok)=>{const indexes=[];rows.forEach((r,i)=>{if((!m||r.date.slice(0,7)===m)&&(sign<0?r.amount<0:r.amount>0)&&near(r.amount,amount,p)&&named(name,r.desc)&&(!ok||ok(r)))indexes.push(i)});entries.push({kind,o,m,name,token:kind+':'+o.id+':'+(m||''),indexes})};
 const ms=[...new Set(rows.map(r=>r.date.slice(0,7)))];for(const m of ms){for(const b of D.fin.bills)if(activeIn(b,m)&&!(b.paid||{})[m]&&amtIn(b,m)>0)add('bills',b,m,b.name,amtIn(b,m),-1,.1);for(const x of monthIncomes(m))if(!x.got)add('inc',x.o,m,x.o.name,x.amount,1,.05)}
 for(const r of D.fin.recv)if(!r.got&&+r.amount>0)add('recv',r,'',r.name,+r.amount,1,.01,x=>!r.date||Math.abs(daysBetween(r.date,x.date))<=20);
 const candidates=new Map();for(const e of entries)for(const i of e.indexes)candidates.set(i,(candidates.get(i)||0)+1);for(const e of entries)if(e.indexes.length===1&&candidates.get(e.indexes[0])===1){delete e.indexes;const kind=e.kind;delete e.kind;out[kind].push(e)}return out;
}
function backupComparison(B){
 const metrics=docs=>{
  const logs=Object.keys(docs).filter(k=>k.startsWith('log-')).flatMap(k=>Object.keys(docs[k]?.days||{})).sort();
  const lastDay=logs.at(-1)?.replace(/^(\d{4})-(\d{2})-(\d{2})$/,'$3/$2/$1')||'—';
  return [logs.length,lastDay,docs.core?.habits?.length||0,docs.core?.goals?.length||0,docs.lib?.books?.length||0,docs.lib?.media?.length||0,docs.edu?.courses?.length||0,docs.edu?.sessions?.length||0,docs.work?.entries?.length||0,sum(Object.keys(docs).filter(k=>k.startsWith('tx-')).map(k=>docs[k]?.items?.length||0)),assetRefs(docs).length]
 };
 const next=B.data.docs,a=metrics(D),b=metrics(next);
 const files=new Set((B.zip?.file(/^arquivos\//)||[]).map(f=>f.name.slice(9).replace(/\.[^.]+$/,'')));
 const absent=assetRefs(next).filter(r=>!files.has(String(r.o[r.k]))).length;
 const labels=['Dias registrados','Último dia','Hábitos','Metas','Livros','Filmes e séries','Cursos','Sessões de estudo','Expedientes','Lançamentos','Anexos vinculados'];
 const rows=labels.map((label,i)=>`<tr${Math.max(String(a[i]).length,String(b[i]).length)>6?' class="compare-long"':''}>
  <th scope="row">${label}</th>
  <td><span aria-hidden="true">Atuais</span>${esc(String(a[i]))}</td>
  <td><span aria-hidden="true">Backup</span><strong>${esc(String(b[i]))}</strong></td>
 </tr>`).join('');
 return `<div class="compare"><table aria-label="Registros atuais e registros do backup">
  <thead><tr><th scope="col">Registros</th><th scope="col">Atuais</th><th scope="col">Backup</th></tr></thead>
  <tbody>${rows}</tbody>
 </table></div>${absent?`<p class="formula" data-status="warn">${plu(absent,'anexo ausente','anexos ausentes')} no arquivo. O Painel tentará usar as cópias locais disponíveis.</p>`:''}`
}
function backupModal(){const B=ui.bk;
 const generated=new Date(B.data.exportedAt);
 const stamp=B.data.exportedAt&&Number.isFinite(generated.getTime())?generated.toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'}):'';
 return `<h2 tabindex="-1">Conteúdo do backup</h2><div class="stack"><p class="backup-source">${esc(B.name)}${stamp?`<br>Gerado em ${stamp}`:''}</p>
  ${backupComparison(B)}
  <p class="formula" style="margin:0">Restaurar substitui todos os dados atuais do painel pelos deste arquivo.</p>
  <div class="m-foot"><span class="sp"></span><button type="button" class="btn" data-act="close-modal" ${ui.busy==='restore'?'disabled':''}>Fechar</button><button type="button" class="btn primary" data-act="do-restore" ${ui.busy?'disabled':''}>${ui.busy==='restore'?'Restaurando…':'Restaurar este backup'}</button></div></div>`}

/* ---------- busca de capas e pôsteres ---------- */
const CS_KINDS=[['livro','Livro'],['manga','Mangá'],['filme','Filme'],['serie','Série'],['anime','Anime']];
const CS_SRC={livro:'Apple Books, Google Livros e Open Library',manga:'MyAnimeList (Jikan), Kitsu, Apple Books, Google Livros e Open Library',filme:'JustWatch e IMDb',serie:'JustWatch, TVmaze e IMDb',anime:'MyAnimeList, Kitsu, AniList e JustWatch'};
function coverSearchModal(){const C=ui.cs,busy=C.st==='busy',kinds=C.ent==='book'?CS_KINDS.slice(0,2):CS_KINDS.slice(2);
 const res=C.res,items=res&&res.items||[],book=C.ent==='book';
 return `<div class="cs"><div class="cs-head"><button type="button" class="ib" data-act="cs-back" aria-label="Voltar">${CHL}</button><h2>${C.ent==='book'?'Pesquisar livro ou mangá':'Buscar pôster'}</h2></div>
  <div class="cs-bar"><input class="in" id="cs-q" type="search" value="${esc(C.q)}" placeholder="Nome do ${C.kind==='manga'?'mangá':C.ent==='book'?'livro':'título'}" aria-label="O que buscar" ${book?'aria-describedby="cs-search-data"':''}><button type="button" class="btn primary" data-act="cs-go" ${C.st?'disabled':''}>Buscar</button></div>
  ${kinds.length>1?`<div class="chips" style="margin-top:10px">${kinds.map(([k,l])=>`<button type="button" class="chip ${C.kind===k?'on':''}" data-act="cs-kind" data-k="${k}" aria-pressed="${C.kind===k}" ${C.st.startsWith('pick:')?'disabled':''}>${l}</button>`).join('')}</div>`:''}
  ${book?`<div class="cs-privacy">
   <p class="formula" id="cs-search-data">O Painel envia o termo da busca para ${CS_SRC[C.kind]}. Seus registros de leitura ficam na pasta de dados.</p>
   <p class="formula"><strong>Apple Books.</strong> Durante a busca, o Painel usa o código de algumas edições para consultar idioma e número de páginas. Ao escolher um resultado do Apple Books, consulta o código se ainda faltarem esses dados.</p>
  </div>`:''}
  <div class="cs-res" aria-live="polite">${busy?`<p class="cs-st"><span class="spin"></span>${book?'Buscando títulos e verificando capas…':'Buscando títulos e verificando pôsteres…'}</p>`:C.err?`<p class="cs-st ${C.wait?'wait':'err'}">${esc(C.err)}</p>`:res?(items.length?`${C.perr?`<p class="cs-st err cs-perr" role="alert">${esc(C.perr)}</p>`:''}<div class="cs-grid">${items.map((x,i)=>`<button type="button" class="cs-it" data-act="cs-pick" data-i="${i}" ${C.st?'disabled':''}><span class="cover${C.ent==='book'?'':' poster'}">${C.urls[i]?`<img src="${esc(C.urls[i])}" alt="">`:''}</span><span class="item-t">${esc(x.title)}</span>${x.sub?`<span class="item-s">${esc(x.sub)}</span>`:''}${x.pages>0?`<span class="item-s">${num(x.pages)} pág.</span>`:''}${C.st==='pick:'+i?'<span class="cs-busy"><span class="spin"></span>Verificando…</span>':''}</button>`).join('')}</div>`:(C.perr?`<p class="cs-st err" role="alert">${esc(C.perr)} Não sobrou nenhuma opção: tente outro nome.</p>`:'<p class="cs-st">Nada encontrado. Tente outro nome ou outro tipo.</p>')):'<p class="cs-st">Digite o nome e clique em Buscar.</p>'}</div>
  ${book?'<p class="formula">Na Open Library, o Painel usa o código da obra para consultar edições. Para baixar capas, usa os endereços de imagem dos catálogos.</p>':''}
  <p class="formula cs-safe">${SHIELD}${book?'':`A busca envia o título pesquisado para ${CS_SRC[C.kind]}. `}Cada imagem só entra se vier de um endereço conhecido, for de fato uma imagem JPG, PNG ou WebP${res&&res.scan==='ok'?', passar pelo antivírus do Windows':''} e for redesenhada pelo painel, o que descarta qualquer conteúdo escondido no arquivo.${res&&res.scan==='indisponivel'?' O antivírus do Windows não respondeu nesta busca, então valeram as outras verificações.':''}${res&&res.blocked?` ${plu(res.blocked,'imagem foi bloqueada','imagens foram bloqueadas')} pelas verificações.`:''}</p></div>`}
const SHIELD='<svg class="shield" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.5l5 2v4c0 3.2-2.1 5.6-5 7-2.9-1.4-5-3.8-5-7v-4z"/><path d="M5.6 8l1.7 1.7 3.2-3.4"/></svg>';
function csFree(){const C=ui.cs;if(C&&C.urls)C.urls.forEach(u=>{try{URL.revokeObjectURL(u)}catch(e){}});if(C)C.urls=[]}
let csRunning=false;
const csQuery=C=>String(C.q).trim().slice(0,120);
async function runCoverSearch(){
 const C=ui.cs;if(!C||C.st?.startsWith('pick:'))return;
 const q=csQuery(C),kind=C.kind;
 if(C.search?.q===q&&C.search.kind===kind)return;
 C.search=q?{q,kind}:null;C.pending=C.search;
 C.st=q?'busy':'';C.wait=false;C.err='';C.perr='';C.res=null;csFree();drawModal();
 if(csRunning)return;
 csRunning=true;
 try{
  while(ui.cs?.pending){
   const current=ui.cs,request=current.pending;current.pending=null;
   let r;try{r=await store.desktop.searchCovers(request.q,request.kind)}catch(e){r={error:'rede'}}
   if(ui.cs!==current||current.search!==request)continue;
   current.st='';current.search=null;
   if(csQuery(current)!==request.q){drawModal();continue}
   if(!r||r.error){
    current.wait=r?.error==='ocupado';
    current.err=r?.error==='rede'?'Não consegui buscar agora. Confira a conexão com a internet e tente de novo.':r?.error==='ocupado'?'Uma busca ainda está em andamento. Espere um instante.':'A busca não funcionou desta vez. Tente de novo em instantes.';
   }else{
    current.res=r;current.urls=r.items.map(x=>x.thumb?URL.createObjectURL(new Blob([x.thumb],{type:x.type})):'');
   }
   drawModal()
  }
 }finally{csRunning=false}
}
/* ---------- sugestões de títulos enquanto digita (filmes, séries e animes) ---------- */
let msugT=null,msugSeq=0;
const MSUG_K={filme:'Filme',serie:'Série',anime:'Anime'};
function msugStatus(message='',level='info',loading=false){
 const status=$('#msug-status'),button=$('.msug-retry');
 if(status){status.dataset.status=level;status.textContent=message;status.toggleAttribute('data-loading',loading)}
 if(button)button.hidden=level!=='crit'&&level!=='warn'
}
function msugClose(keepStatus=false){
 msugSeq++;clearTimeout(msugT);
 if(!keepStatus||$('#msug-status')?.hasAttribute('data-loading'))msugStatus();
 ui.msug?.observer?.disconnect();
 if(ui.msug?.loadingPosters)store.desktop?.cancelPosterPreviews?.().catch(()=>{});
 for(const url of ui.msug?.urls||[])URL.revokeObjectURL(url);
 const box=$('#msug'),input=$('#modal-root [aria-controls="msug"]');
 if(box){box.hidden=true;box.innerHTML=''}
 if(input){input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant')}
 ui.msug=null
}
function msugPreviews(){
 const suggestions=ui.msug,box=$('#msug');
 if(!suggestions||!box||!store.desktop?.previewPosters)return;
 const images=box.querySelectorAll('.msug-cover'),size=8;
 const queue=[],requested=new Set();
 const current=()=>ui.msug===suggestions&&box.isConnected;
 async function load(start){
  if(!current()||requested.has(start))return;
  requested.add(start);queue.push(start);
  if(suggestions.loadingPosters)return;
  suggestions.loadingPosters=true;
  try{
   while(current()&&queue.length){
    const offset=queue.shift(),urls=suggestions.items.slice(offset,offset+size).map(item=>item.thumbUrl||'');
    if(!urls.some(Boolean))continue;
    let previews;
    try{previews=await store.desktop.previewPosters(urls)}catch{continue}
    if(!current()||!Array.isArray(previews))continue;
    for(const [i,image] of previews.entries()){
     const target=images[offset+i];
     if(!image?.thumb||!target)continue;
     const url=URL.createObjectURL(new Blob([image.thumb],{type:image.type}));
     suggestions.urls.push(url);
     const img=document.createElement('img');img.alt='';img.src=url;target.append(img)
    }
   }
  }finally{suggestions.loadingPosters=false}
 }
 const initial=load(0);
 if(images.length<=size)return initial;
 // A rolagem e a navegação por teclado podem saltar diretamente para o último lote.
 const observer=suggestions.observer=new IntersectionObserver(entries=>{
  for(const entry of entries)if(entry.isIntersecting){
   const i=Number(entry.target.dataset.i);
   load(Math.floor(i/size)*size);observer.unobserve(entry.target)
  }
 },{root:box,rootMargin:'100px 0px'});
 for(const row of box.querySelectorAll('.msug-o[data-i]'))if(Number(row.dataset.i)>=size)observer.observe(row)
 return initial
}
function msugActivate(input,box,i){
 const opts=box.querySelectorAll('[role="option"]'),opt=opts[i];
 if(!opt)return;
 ui.msug.active=i;opts.forEach((o,j)=>o.setAttribute('aria-selected',String(i===j)));
 input.setAttribute('aria-activedescendant',opt.id);
 const row=opt.getBoundingClientRect(),list=box.getBoundingClientRect();
 if(row.height>box.clientHeight||row.top<list.top)box.scrollTop+=row.top-list.top-box.clientTop;
 else if(row.bottom>list.bottom)box.scrollTop+=row.bottom-list.bottom
 box.scrollIntoView?.({block:'nearest',behavior:'instant'})
}
function msugQueue(t,delay=350){
 msugClose();
 if(!store.desktop?.suggestTitles)return;
 const q=t.value.trim(),id=t.dataset.id,seq=msugSeq;
 if(q.length<2)return;
 msugT=setTimeout(async()=>{
  const ent=t.dataset.ent==='book'?'book':'media',m=ENT[ent].find(id);if(!m||!t.isConnected||document.activeElement!==t)return;
  const loading=setTimeout(()=>{
   if(seq===msugSeq&&t.isConnected&&document.activeElement===t)msugStatus('Buscando títulos…','info',true)
  },400);
  let r;try{r=await store.desktop.suggestTitles(q,ent==='book'?(m.catalog==='manga'?'manga':'livro'):m.kind==='anime'?'anime':'midia')}catch{r={error:'rede'}}
  clearTimeout(loading);
  if(seq!==msugSeq||!t.isConnected||document.activeElement!==t||t.value.trim()!==q)return;
  const box=$('#msug');if(!box)return;
  if(r?.error==='parcial')return msugStatus('Alguns catálogos não responderam. Você pode preencher os dados manualmente.','warn');
  if(r?.error||!Array.isArray(r?.items))return msugStatus('Não foi possível acessar os catálogos. Confira sua conexão ou preencha os dados manualmente.','crit');
  const items=r.items;
  if(!items.length)return msugStatus('Nenhum título encontrado. Tente outro nome ou preencha os dados manualmente.');
  msugStatus();
  ui.msug={id,ent,items,active:-1,urls:[]};
  box.innerHTML=items.map((x,i)=>{
   const info=(ent==='book'?[x.author||x.sub,x.pages>0?num(x.pages)+' pág.':'',x.portuguese?'Português':'']:[x.year,MSUG_K[x.kind]]).filter(Boolean).join(' · ');
   const duration=x.runtime>0?`<span class="msug-duration">${esc(num(x.runtime))}&nbsp;min</span>`:'';
   return `<div class="msug-o" id="msug-opt-${i}" role="option" aria-selected="false" data-act="msug-pick" data-i="${i}"><span class="msug-cover" aria-hidden="true"></span><span class="msug-copy"><span class="msug-t">${esc(x.title)}</span><span class="msug-s">${esc(info)}${info&&duration?'<span class="msug-divider"> · </span>':''}${duration}</span></span></div>`;
  }).join('');
  box.hidden=false;box.scrollTop=0;t.setAttribute('aria-expanded','true');
  box.scrollIntoView?.({block:'nearest',behavior:'instant'});msugPreviews()
 },delay)
}
async function msugPick(i){const S=ui.msug,x=S&&S.items[i];if(!x)return;const ent=S.ent||'media',m=ENT[ent].find(S.id);msugClose();if(!m)return;
 if(ui.posterJob?.id===m.id){ui.posterJob=null;if(ui.busy==='poster')ui.busy=null}
 detachPoster(m);applySearchMetadata(ent,m,x);touch('lib');
 if(ent==='book'&&x.appleId&&!x.appleChecked&&store.desktop?.bookDetails){
  const token=ui.editionRequest={};
  store.desktop.bookDetails(x.appleId).then(d=>{if(ui.editionRequest!==token||ENT.book.find(m.id)!==m||m.title!==x.title||m.pages||!d?.pages)return;m.pages=d.pages;touch('lib');if(!ui.msug&&$('#modal-root [aria-controls="msug"]')?.dataset.id===m.id)drawModal()}).catch(()=>{})
 }
 if(!(x.full||x.thumbUrl)||!store.assets){drawModal();return}
 const job={id:m.id,title:m.title,kind:m.kind};
 const current=()=>{const it=ENT[ent].find(job.id);return ui.posterJob===job&&it&&it.title===job.title&&it.kind===job.kind&&!coverSrc(it)?it:null};
 ui.posterJob=job;ui.busy='poster';drawModal();
 try{
  const result=await store.desktop.fetchCover(x.full||x.thumbUrl,x.thumbUrl);
  if(!current())return;
  if(result?.error==='malware'){toastError('O antivírus do Windows bloqueou esta imagem. Escolha outra na busca.');return}
  if(!result||result.error)throw new Error('pôster');
  const blob=await resizeImage(new Blob([result.bytes],{type:result.type}),600,900);
  if(!current())return;
  const up=await store.assets.upload(blob,{type:'image/jpeg'}),it=current();
  if(!it){store.assets.delete(up.id).catch(()=>{});return}
  it.asset=up.id;touch('lib');toastOk(ent==='book'?'Livro preenchido e capa aplicada.':'Título selecionado e pôster aplicado.')
 }catch(e){if(current())toastWarn(ent==='book'?'Dados preenchidos. Capa indisponível.':'Dados preenchidos. Pôster indisponível.')}
 finally{
  if(ui.posterJob===job){
   ui.posterJob=null;if(ui.busy==='poster')ui.busy=null;
   const input=$('#modal-root [aria-controls="msug"]');
   if(!ui.msug&&input?.dataset.id===job.id&&input.value===job.title)drawModal()
  }
 }}
function detachPoster(media){
 if(media.asset&&store.assets)store.retiredPosters.add(media.asset);
 delete media.asset;delete media.img
}
function applySearchMetadata(ent,it,x){
 if(ent==='book'){
  ui.editionRequest=null;
  const input=$('#modal-root input[data-ent="book"][data-field="title"]');
  if(input&&input.dataset.id===it.id)input.value=x.title;
  it.title=x.title;
  it.author=x.author||'';
  it.pages=x.pages>0?x.pages:''
 }else{
  const changed=it.title!==x.title;
  it.title=x.title;
  // A troca da janela pode disparar change no campo antigo enquanto ele perde o foco.
  const input=$('#modal-root input[data-ent="media"][data-field="title"]');
  if(input&&input.dataset.id===it.id)input.value=it.title;
  if(MSUG_K[x.kind]&&!(it.kind==='anime'&&x.kind!=='anime'))it.kind=x.kind;
  if(it.kind==='filme'&&x.runtime>0)it.runtime=x.runtime;
  else if(changed||it.kind!=='filme')delete it.runtime;
  if(x.synopsis)it.synopsis=x.synopsis;
  else if(changed)delete it.synopsis
 }
}
async function pickCover(i){const C=ui.cs,x=C&&C.res&&C.res.items[i];if(!x||C.st)return;C.st='pick:'+i;C.perr='';drawModal();
 if(!x.full&&!x.thumbUrl){
  const it=ENT[C.ent].find(C.id);
  if(it){detachPoster(it);applySearchMetadata(C.ent,it,x);touch(ENT[C.ent].key(it))}
  closeCoverSearch(!!it);return
 }
 const [r,details]=await Promise.all([
  store.desktop.fetchCover(x.full,x.thumbUrl).catch(()=>({error:'rede'})),
  x.appleId&&!x.appleChecked&&store.desktop.bookDetails?store.desktop.bookDetails(x.appleId).catch(()=>({})):{}
 ]);
 if(ui.cs!==C)return;
 if(!r||r.error){C.st='';C.perr={malware:'O antivírus do Windows encontrou um problema nesta imagem. Ela foi descartada.',tipo:'Esse arquivo não é uma imagem válida. Escolha outra.',grande:'A imagem é grande demais. Escolha outra.',bloqueado:'Esta imagem vinha de um endereço desconhecido e foi bloqueada. Escolha outra.'}[r&&r.error]||'Não consegui baixar esta imagem. Escolha outra.';if(r&&(r.error==='malware'||r.error==='tipo'||r.error==='bloqueado')){try{URL.revokeObjectURL(C.urls[i])}catch(e){}C.urls.splice(i,1);C.res.items.splice(i,1)}drawModal();return}
 const E=ENT[C.ent];if(!E.find(C.id)){closeCoverSearch();return}
 try{
  const blob=await resizeImage(new Blob([r.bytes],{type:r.type}),600,900);
  if(ui.cs!==C)return;
  const up=await store.assets.upload(blob,{type:'image/jpeg'}),it=E.find(C.id);
  if(ui.cs!==C||!it){
   store.assets.delete(up.id).catch(()=>{});
   if(ui.cs===C)closeCoverSearch();
   return
  }
  detachPoster(it);
  it.asset=up.id;delete it.img;
  applySearchMetadata(C.ent,it,{...x,...details});touch(E.key(it))
 }catch(e){if(ui.cs===C){C.st='';C.err='Não consegui usar esta imagem. Escolha outra.';drawModal()}return}
 closeCoverSearch(true);toastOk(r.scan==='ok'?'Capa aplicada. A imagem passou pelo antivírus do Windows e foi redesenhada pelo painel.':'Capa aplicada. A imagem foi conferida e redesenhada pelo painel.')}
function closeCoverSearch(applied=false){
 const C=ui.cs;if(!C)return;csFree();ui.cs=null;const id=C.id;
 openModal(C.ent==='book'?()=>bookModal(id):()=>mediaModal(id),'',true);
 if(!applied)$('#modal-root [data-act="cover-search"]')?.focus()
}

/* ---------- arquivos ---------- */
function pickFile(accept,cb){const f=$('#file');f.accept=accept;f.value='';f.onchange=()=>{if(f.files[0])cb(f.files[0])};f.click()}
function resizeImage(file,mw,mh,asData){return new Promise((res,rej)=>{const url=URL.createObjectURL(file),im=new Image();
 im.onload=()=>{const k=Math.min(1,mw/im.width,mh/im.height),c=document.createElement('canvas');c.width=Math.max(1,Math.round(im.width*k));c.height=Math.max(1,Math.round(im.height*k));
  c.getContext('2d').drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(url);
  if(asData)res(c.toDataURL('image/jpeg',.8));else c.toBlob(b=>b?res(b):rej(new Error('img')),'image/jpeg',.86)};
 im.onerror=()=>{URL.revokeObjectURL(url);rej(new Error('img'))};im.src=url})}
const upErr=e=>({too_large:'O arquivo passa do limite de 20 MB.',unsupported_type:'Esse tipo de arquivo não é aceito. Use PDF, PNG ou JPG.',quota_or_state:'O espaço de arquivos deste painel está cheio.',rate_limited:'Muitos envios seguidos. Tente de novo em instantes.'}[e&&e.code]||'Não foi possível enviar o arquivo. Tente de novo.');
async function setCover(ent,id,file){const E=ENT[ent],it=E.find(id);if(!it)return;ui.busy='cover';drawModal();
 try{if(file.size>8e6){toastWarn('A imagem é grande demais. Escolha uma de até 8 MB.');ui.busy='';drawModal();return}
  // No app de computador, toda imagem (enviada, colada ou arrastada) passa pelo antivírus do Windows antes de ser usada.
  if(store.desktop&&store.desktop.scanImage){const r=await store.desktop.scanImage(new Uint8Array(await file.arrayBuffer()));
   if(r&&r.error){toastError({malware:'O antivírus do Windows encontrou um problema nesta imagem. Ela foi descartada.',tipo:'Esse arquivo não é uma imagem PNG, JPG ou WebP.',grande:'A imagem é grande demais. Escolha uma de até 8 MB.'}[r.error]||'Não consegui conferir essa imagem.');ui.busy='';drawModal();return}}
  if(store.assets){const blob=await resizeImage(file,600,900),r=await store.assets.upload(blob,{type:'image/jpeg'}),old=it.asset;if(E.find(id)!==it){store.assets.delete(r.id).catch(()=>{});ui.busy='';return}it.asset=r.id;delete it.img;if(old)store.assets.delete(old).catch(()=>{})}
  else{it.img=await resizeImage(file,300,450,true)}
  touch(E.key(it))}catch(e){toastError(e&&e.code?upErr(e):'Não consegui ler essa imagem. Envie um arquivo PNG ou JPG.')}
 ui.busy='';drawModal()}
// Colar (Ctrl+V) ou arrastar uma imagem para a janela de um livro ou título troca a capa. Útil para capas copiadas de sites como o Skoob.
const coverTarget=()=>{const b=$('#modal-root [data-act="pick-cover"]');return b&&!ui.busy?{ent:b.dataset.ent,id:b.dataset.id}:null};
const imgFile=list=>[...(list||[])].find(f=>/^image\/(png|jpeg|webp)$/.test(f.type));
document.addEventListener('paste',e=>{const t=coverTarget();if(!t)return;const f=imgFile(e.clipboardData&&e.clipboardData.files);if(!f)return;e.preventDefault();setCover(t.ent,t.id,f)});
// Tipo do arquivo pelo conteúdo (o processo principal confere os mesmos bytes ao salvar), não pela extensão do nome.
async function sniffType(blob){const u=new Uint8Array(await blob.slice(0,12).arrayBuffer()),s=String.fromCharCode(...u);
 return u[0]===0xFF&&u[1]===0xD8&&u[2]===0xFF?'image/jpeg':s.startsWith('\x89PNG')?'image/png':s.startsWith('RIFF')&&s.slice(8,12)==='WEBP'?'image/webp':s.startsWith('%PDF-')?'application/pdf':null}
async function addCert(id,file){const c=ENT.course.find(id);if(!c||!store.assets)return;
 const type=await sniffType(file);
 if(!type){toastWarn('Envie o certificado em PDF, PNG ou JPG.');return}
 ui.busy='cert';drawModal();
 try{const r=await store.assets.upload(file,{type});if(ENT.course.find(id)!==c){store.assets.delete(r.id).catch(()=>{});return}c.cert={asset:r.id,name:file.name,type};touch('edu')}catch(e){toastError(upErr(e))}
 ui.busy='';drawModal()}
async function importStatement(file){if(/\.pdf$/i.test(file.name)){toastWarn('Extrato em PDF não pode ser lido. No app do banco, exporte em CSV ou OFX.');return}
 const buf=await file.arrayBuffer();let text;try{text=new TextDecoder('utf-8',{fatal:true}).decode(buf)}catch(e){text=new TextDecoder('windows-1252').decode(buf)}
 let rows=[];try{rows=parseStatement(text)}catch(e){}
 if(rows.length>20000){toastWarn('O arquivo tem lançamentos demais. Exporte um período menor.');return}
 if(!rows.length){toastWarn('Não encontrei lançamentos nesse arquivo. Importe o extrato em CSV ou OFX.');return}
 const card=/fatura|cart[aã]o|card/i.test(file.name);ui.imp={rows,name:file.name,kind:card?'fatura':'extrato',acc:'pf',bal:false,mdy:!!rows.mdy,acct:rows.acct||'',dupSkip:[]};if(card){ui.imp.card=(D.fin.cards[0]||{}).id||'__new';impInv()}openModal(importModal,'narrow')}
const f2=x=>Math.round(x*100)/100;
function assetRefs(docs){const out=[],l=docs.lib||{},e=docs.edu||{};
 (l.books||[]).concat(l.media||[]).forEach(x=>{if(x.asset)out.push({o:x,k:'asset'})});(e.courses||[]).forEach(c=>{if(c.cert&&c.cert.asset)out.push({o:c.cert,k:'asset'})});return out}
const EXT={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','application/pdf':'pdf'};
const exportData=()=>({app:'painel-da-vida',version:1,exportedAt:new Date().toISOString(),docs:JSON.parse(JSON.stringify(D))});
async function doBackup(){if(!store.downloads||typeof JSZip==='undefined'){toastWarn('O download não está disponível nesta visualização. Use “Copiar JSON”.');return}
 ui.busy='backup';render();let miss=0;
 try{
  const zip=new JSZip(),snapshot=exportData(),manifest=JSON.stringify(snapshot);
  if(new Blob([manifest]).size>BACKUP_DOC_LIMIT){
   toastWarn('Os dados ultrapassam o limite de 200 MB para restaurar um ZIP. Use “Copiar JSON” para guardar os registros sem anexos.');return
  }
  zip.file('dados.json',manifest);
  // As fichas podem mudar enquanto uma capa é lida. Use só referências do retrato exportado.
  const ids=new Set(assetRefs(snapshot.docs).map(r=>r.o[r.k]));
  for(const id of ids){
   try{
    const rs=await fetch(aurl(id));if(!rs.ok)throw 0;
    const b=await rs.blob();if(b.size>BACKUP_ASSET_LIMIT)throw 0;
    zip.file('arquivos/'+id+'.'+(EXT[b.type.split(';')[0]]||'bin'),b)
   }catch(e){miss++}
  }
  const blob=await zip.generateAsync({type:'blob',compression:'DEFLATE'});
  if(blob.size>BACKUP_LIMIT){
   toastWarn('O ZIP ultrapassa o limite de 500 MB para restauração. Use “Copiar JSON” para guardar os registros sem anexos.');return
  }
  await store.downloads.save({filename:`Painel da Vida - Backup - ${today()}.zip`,data:blob});
  D.core.settings.lastBackup=today();touch('core');toast(miss?`Backup salvo, mas ${miss} ${miss===1?'arquivo não pôde ser incluído':'arquivos não puderam ser incluídos'}.`:'Backup salvo. Guarde o arquivo em um lugar seguro, como o Google Drive.',null,miss?'warn':'ok')}
 catch(e){toast(e&&e.code==='declined'?'Backup não salvo.':'Não foi possível gerar o backup. Tente de novo.',null,e?.code==='declined'?'info':'crit')}
 finally{ui.busy='';render()}}
const BACKUP_LIMIT=500e6,BACKUP_DOC_LIMIT=200e6,BACKUP_ASSET_LIMIT=25*1024*1024;
const isBackupObject=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
// Recuse datas impossíveis antes de normalizar ou substituir o acervo.
function validBackupDates(key,doc){
 const valid=(rows,...fields)=>!Array.isArray(rows)||rows.every(row=>fields.every(f=>{
  const v=row?.[f];
  return v==null||typeof v==='string'&&(!dateShape(v)||isDate(v))
 }));
 switch(key){
  case 'core':return valid(doc.steps,'due')&&valid(doc.goals,'deadline')&&valid(doc.projects,'deadline');
  case 'lib':return valid(doc.books,'deadline','start','end','date')&&valid(doc.media,'date','start');
  case 'work':return valid(doc.entries,'date');
  case 'edu':return valid(doc.sessions,'date')&&valid(doc.reviews,'due')&&valid(doc.exams,'date')&&valid(doc.courses,'start','deadline','doneDate');
  default:return !/^tx-\d{4}$/.test(key)||valid(doc.items,'date')
 }
}
const validBackupDocs=docs=>isBackupObject(docs)&&isBackupObject(docs.core)
 &&Object.entries(docs).every(([key,doc])=>!DOC_KEY.test(key)||(isBackupObject(doc)&&validBackupDates(key,doc)));
function readBackupEntry(entry,limit){
 return new Promise((resolve,reject)=>{
  const size=entry?._data?.uncompressedSize;
  if(!Number.isSafeInteger(size)||size<0||size>limit){reject(new Error('tamanho'));return}
  const result=new Uint8Array(size),stream=entry.internalStream('uint8array');let offset=0;
  stream.on('data',chunk=>{
   if(chunk.length>size-offset){stream.pause();reject(new Error('tamanho'));return}
   result.set(chunk,offset);offset+=chunk.length
  }).on('error',reject).on('end',()=>{
   if(offset===size)resolve(result);
   else reject(new Error('tamanho'))
  }).resume()
 })
}
async function readBackup(file){
 try{
  if(file.size>BACKUP_LIMIT){toastWarn('Este arquivo é grande demais para ser um backup do painel.');return}
  let data,zip=null,files=0;
  if(/\.json$/i.test(file.name))data=JSON.parse(await file.text());
  else{
   if(typeof JSZip==='undefined')throw 0;
   zip=await JSZip.loadAsync(file);
   const bytes=await readBackupEntry(zip.file('dados.json'),BACKUP_DOC_LIMIT);
   data=JSON.parse(new TextDecoder().decode(bytes));files=zip.file(/^arquivos\//).length
  }
  if(data?.app!=='painel-da-vida'||!validBackupDocs(data.docs))throw 0;
  ui.bk={data,zip,name:file.name,files};openModal(backupModal,'narrow')
 }catch(e){toastError('Esse arquivo não é um backup do Painel da Vida.')}
}
async function doRestore(){
 const B=ui.bk;if(!B||ui.busy)return;
 const ok=await ask({title:'Restaurar backup?',body:'<p>O backup substituirá todos os dados atuais. Você não poderá desfazer essa ação.</p>',ok:'Restaurar backup',cancel:'Cancelar',focusTitle:true});
 if(!ok||ui.bk!==B||ui.busy)return;
 let docs;
 try{
  if(!validBackupDocs(B.data.docs))throw 0;
  docs=normalizeDocs(JSON.parse(JSON.stringify(B.data.docs)))
 }catch(e){toastError('Este backup contém dados inválidos e não foi restaurado.');return}
 ui.busy='restore';drawModal();
 try{
  if(store.busy||store.dirty.size){
   const saved=await flushPending();
   if(!saved.ok){toastError('Não consegui salvar as alterações atuais. Salve-as antes de restaurar o backup.');return}
  }
  // A cópia precisa existir antes de alterar ou apagar registros.
  if(store.mode==='desktop'&&store.desktop.snapshot){
   let snap=false;try{snap=await store.desktop.snapshot('antes da restauração')}catch(e){}
   if(!snap){toastError('Não consegui guardar uma cópia dos dados atuais, então o backup não foi restaurado. Confira se a pasta de dados está disponível e tente de novo.');return}
  }
  const entries=new Map(),available=new Map();let lost=0;
  for(const f of B.zip?.file(/^arquivos\//)||[]){
   const name=/^arquivos\/([\w.-]{1,80})\.[a-z0-9]+$/i.exec(f.name);
   if(name&&!entries.has(name[1]))entries.set(name[1],f)
  }
  for(const r of assetRefs(docs)){
   const id=r.o[r.k];
   if(!available.has(id)){
    let asset=null;
    try{
     const rs=await fetch(aurl(id));if(rs.ok)asset=id
    }catch(e){}
    const f=entries.get(id);
    if(!asset&&f&&store.assets)try{
     const blob=new Blob([await readBackupEntry(f,BACKUP_ASSET_LIMIT)]),type=await sniffType(blob);
     if(type){const up=await store.assets.upload(new Blob([blob],{type}),{type});asset=up.id}
    }catch(e){}
    available.set(id,asset)
   }
   const asset=available.get(id);
   if(asset)r.o[r.k]=asset;
   else{lost++;delete r.o[r.k]}
  }
  for(const c of docs.edu.courses)if(c.cert&&!c.cert.asset)delete c.cert;
  const gone=Object.keys(D).filter(k=>!docs[k]),stuck=[];
  D=docs;_txv++;
  for(const k of gone)try{
   if(store.mode==='cloud')await store.col.doc(k).delete();
   else if(store.mode==='desktop'){
    const r=await store.desktop.deleteDoc(k,{skipSnapshot:true});if(r!==true&&!r?.deleted)throw 0
   }else localStorage.removeItem('pv:'+k)
  }catch(e){stuck.push(k)}
  store.bad.clear();Object.keys(D).forEach(touch);clearTimeout(store.timer);
  const outcome=await flush(),pending=store.dirty.size>0||store.state==='error';
  ui.bk=null;ui.busy='';applyTheme();closeModal();
  const notes=[];
  if(outcome?.conflicts.length)notes.push('Houve conflito com alterações no disco. Confira as partes afetadas e as cópias de conflito.');
  if(pending)notes.push('Suas alterações continuam na fila. Use “Tentar agora” para salvar.');
  if(lost)notes.push(`${lost} ${lost===1?'arquivo não pôde ser restaurado':'arquivos não puderam ser restaurados'}.`);
  if(stuck.length)notes.push(`Não consegui apagar da pasta de dados: ${stuck.map(DOC_NAME).join(', ')}. ${stuck.length===1?'Essa parte pode voltar':'Essas partes podem voltar'} na próxima vez que o painel abrir.`);
  const partial=outcome?.ok!==true||stuck.length>0||lost>0;
  const summary=pending?'Backup aplicado, mas algumas partes ainda não foram salvas.':partial?'Backup aplicado parcialmente.':'Backup restaurado.';
  toast([summary,...notes].join(' '),null,notes.length?'warn':'ok')
 }catch(e){toastError('A restauração foi interrompida. Confira a pasta de dados e a cópia de segurança antes de tentar novamente.')}
 finally{ui.busy='';if(ui.bk===B)drawModal()}
}

/* ---------- entidades e eventos ---------- */
const L=(get,key,ent)=>({find:id=>ent&&ui.newItem?.ent===ent&&ui.newItem.id===id?ui.newItem.data:byId(get(),id),list:get,key:()=>key});
const ENT={habit:L(()=>D.core.habits,'core'),goal:L(()=>D.core.goals,'core'),step:L(()=>D.core.steps,'core'),project:L(()=>D.core.projects,'core'),
 book:L(()=>D.lib.books,'lib','book'),media:L(()=>D.lib.media,'lib','media'),course:L(()=>D.edu.courses,'edu','course'),
 bill:L(()=>D.fin.bills,'fin'),recv:L(()=>D.fin.recv,'fin'),invest:L(()=>D.fin.invest,'fin'),
 tx:{find:id=>allTx().find(x=>x.id===id),key:x=>'tx-'+x.date.slice(0,4)}};
const HOOK={
 book(b,f){
  if(f==='status'&&b.status!=='lido'&&b.autoEnd&&b.autoEnd===b.end)b.end='';
  if(f==='end'||f==='status')delete b.autoEnd;
  if(f==='status'){if(b.status==='lendo'){
    // Uma reabertura manual deve sobreviver à recuperação de cadastros antigos.
    if(atLastPage(b))b.autoEnd=false;
    if(!b.start)b.start=today();if(!b.deadline)b.deadline=autoDeadline();if(ui.newItem?.data!==b&&!byId(D.lib.books.filter(x=>x.status==='lendo'),D.lib.current))D.lib.current=b.id}
   if(b.status==='lido'){if(!b.end)b.end=today();if(+b.pages)b.page=+b.pages}}
  if(f==='page'&&+b.pages&&+b.page>+b.pages)b.page=+b.pages;
  if(f==='page'||f==='pages'){
   reopenReading(b);
   if(!atLastPage(b))delete b.autoEnd;
   if(f==='pages')finishToday(b)
  }},
 media(m,f){if(f==='status'&&m.status==='quero')delete m.date;if(f==='status'&&m.status==='visto'&&!m.date)m.date=today();if(f==='kind'&&m.kind==='filme'){delete m.season;delete m.episode;delete m.episodesTotal}},
 course(c,f){if(f==='status'){if(c.status==='concluido'&&!c.doneDate)c.doneDate=today();if(c.status==='andamento'&&!c.start)c.start=today()}}};
// Números digitados: o que não é número vira vazio, abaixo do mínimo vira o mínimo e há um teto de 1 trilhão.
const numIn_=(t,empty)=>{if(t.value==='')return empty;let v=+t.value;if(!isFinite(v))return empty;if(t.min!==''&&v<+t.min)v=+t.min;return clamp(v,-1e12,1e12)};
function applyField(t,final){const E=ENT[t.dataset.ent];if(!E)return;const it=E.find(t.dataset.id);if(!it)return;const f=t.dataset.field,pg=t.dataset.ent==='book'&&f==='page';
 if(pg&&t.dataset.orig==null)t.dataset.orig=String(+it.page||0);
 if(final&&t.dataset.ent==='book'&&f==='status'&&t.value==='lido'&&it===currentBook()&&+it.pages>+it.page&&(!it.end||it.end===today()))creditPages(it,+it.page||0,+it.pages);
 it[f]=t.type==='number'?numIn_(t,''):t.value;touch(E.key(it));if(final&&HOOK[t.dataset.ent])HOOK[t.dataset.ent](it,f);
 if(pg&&final){const old=+t.dataset.orig;delete t.dataset.orig;creditPages(it,old,+it.page||0);finishToday(it)}}
function applyPath(t){const p=t.dataset.path.split('.');let o=D;for(let i=0;i<p.length-1;i++){if(!o[p[i]]||typeof o[p[i]]!=='object')o[p[i]]={};o=o[p[i]]}
 const k=p[p.length-1],old=o[k];o[k]=t.type==='number'?numIn_(t,0):t.value;
 if(/^core\.settings\.sleep(Goal|Min)$/.test(t.dataset.path))o[k]=clamp(+o[k]||0,1,16);
 if(t.dataset.path==='fin.salaryDay')o[k]=clamp(Math.round(+o[k]||0),1,31);
 touch(p[0]);return{o,k,old}}
function applyDay(t){const dt=t.dataset.day,k=t.dataset.k,d=dayMut(dt);
 if(k.startsWith('grat.')){const g=Array.isArray(d.grat)?d.grat.slice(0,3):['','',''];while(g.length<3)g.push('');g[+k.slice(5)]=t.value;if(g.some(x=>x.trim()))d.grat=g;else delete d.grat;return}
 if(k.startsWith('h.'))setHabitVal(dt,k.slice(2),t.value===''?null:clamp(+t.value||0,0,1e6))
 else d[k]=t.value}
const isText=t=>t.tagName==='TEXTAREA'||(t.tagName==='INPUT'&&t.type==='text');

let sugT=null,searchT=null;
document.addEventListener('input',e=>{const t=e.target;
 if(t.form?.dataset?.form==='health-sleep-goal'){
  if(!$('#hsg-error').hidden)checkSleepGoal(t.form);
  return
 }
 if(t.form?.dataset?.form==='health-record'){draftNight(t.form);return}
 if(t.id==='hi-search'){filterHabitIcons();return}
 if(t.id==='p-rev-adj'){clearTimeout(sugT);sugT=setTimeout(()=>{const box=$('#rev-sug');if(box)box.innerHTML=sugHTML(t.value)},350)}
 if(t.dataset.bsearch!==undefined){ui.shelfCount=48;ui.bookSearch=t.value;clearTimeout(searchT);const p=t.selectionStart;searchT=setTimeout(()=>{render();const el=$('#book-search');if(el&&el===document.activeElement)try{el.setSelectionRange(p,p)}catch{}},120);return}
 if(t.dataset.msearch!==undefined){ui.seenCount=ui.wantCount=36;ui.mediaSearch=t.value;clearTimeout(searchT);const p=t.selectionStart;searchT=setTimeout(()=>{render();const el=$('#media-search');if(el&&el===document.activeElement)try{el.setSelectionRange(p,p)}catch{}},120);return}
 if(t.dataset.moodn!==undefined){setMoodNote(t.dataset.date,+t.dataset.moodn,t.value);return}

 if(t.id==='cs-q'){ui.cs.q=t.value;return}
 if((t.dataset.ent==='media'||t.dataset.ent==='book')&&t.dataset.field==='title')msugQueue(t);
 if(t.dataset.draftstep){(ui.stepDraft=ui.stepDraft||{})[t.dataset.draftstep]=t.value;return}
 if(t.dataset.wd){(ui.wd=ui.wd||{})[t.dataset.wd]=t.value;return}
 if(t.dataset.draft){ui.draft[t.dataset.draft]=t.type==='number'?(t.value===''?'':+t.value):t.value;if(modalFn===habitModal&&t.dataset.draft==='name')refreshHabitIcons();const c=/^(start|end|brk)$/.test(t.dataset.draft)&&$('#entry-calc');if(c)c.innerHTML=entryCalc(ui.draft);return}
 if(!isText(t))return;
 if(t.dataset.ent)applyField(t,false);else if(t.dataset.path)applyPath(t);else if(t.dataset.day)applyDay(t)});
document.addEventListener('change',async e=>{const t=e.target;
 // O título de mídia já é salvo em input. Change pode chegar depois da escolha de uma sugestão.
 if((t.dataset.ent==='media'||t.dataset.ent==='book')&&t.dataset.field==='title')return;
 if(t.dataset.impDup!==undefined&&ui.imp){const i=+t.dataset.impDup,off=new Set(ui.imp.dupSkip||[]);if(t.checked)off.delete(i);else off.add(i);ui.imp.dupSkip=[...off];drawModal();return}
 if(t.dataset.impMatch!==undefined&&ui.imp){const off=new Set(ui.imp.unchecked||[]);if(t.checked)off.delete(t.dataset.impMatch);else off.add(t.dataset.impMatch);ui.imp.unchecked=[...off];return}
 if(t.dataset.bsearch!==undefined){ui.bookSearch=t.value;render();return}
 if(t.dataset.msearch!==undefined){ui.mediaSearch=t.value;render();return}
 if(t.dataset.mkind!==undefined){ui.mediaFilter=t.value||'todos';render();return}

 if(t.dataset.moodn!==undefined){setMoodNote(t.dataset.date,+t.dataset.moodn,t.value);return}
 if(t.dataset.moodv!==undefined){const d=dayMut(t.dataset.date),L=moodsOf(d).map(x=>({...x})),i=+t.dataset.moodv,ref=L[i];if(ref){ref.v=clamp(+t.value,1,5);setMoods(d,L);if(ui.openMood&&ui.openMood.dt===t.dataset.date)ui.openMood={dt:t.dataset.date,i:d.moods.indexOf(ref)};renderAfter(t)}return}
 if(t.dataset.moodt!==undefined){const d=dayMut(t.dataset.date),L=moodsOf(d).map(x=>({...x})),i=+t.dataset.moodt,ref=L[i];if(ref){const v=normHM(t.value);if(v===null){t.value=ref.t||'';toastWarn('Esse horário não existe. Digite como 10:30 ou 1030, ou apague para deixar sem hora.');return}ref.t=v;setMoods(d,L);if(ui.openMood&&ui.openMood.dt===t.dataset.date)ui.openMood={dt:t.dataset.date,i:d.moods.indexOf(ref)};renderSoon()}return}
 if(t.dataset.cfg==='time'&&store.desktop){try{store.cfg=await store.desktop.setConfig({reminder:{...(store.cfg.reminder||{}),time:t.value||'21:00'}})}catch(err){t.value=store.cfg?.reminder?.time||'21:00';toastError('Não foi possível salvar o horário do lembrete.')}return}
 if(t.dataset.wd){(ui.wd=ui.wd||{})[t.dataset.wd]=t.value;if(t.dataset.wd==='due')renderAfter(t);return}
 if(t.dataset.wh){const h=ensureWorkHabit(),v=t.value===''?null:clamp(+t.value||0,0,24);setHabitVal(t.dataset.wh,h.id,v);renderAfter(t);return}
 if(t.dataset.money){const v=moneyVal(t.value);if(t.value.trim()!==''&&isNaN(v)){toastWarn('Use números, por exemplo 1.250,50.');t.value=moneyTxt(t.dataset.money.split('.').reduce((o,k)=>o&&o[k],D));return}
  const p=t.dataset.money.split('.');let o=D;for(let i=0;i<p.length-1;i++){o[p[i]]=o[p[i]]&&typeof o[p[i]]==='object'?o[p[i]]:{};o=o[p[i]]}o[p[p.length-1]]=v===''?0:f2(v);if(t.dataset.money==='fin.balance'){D.fin.balanceAt=today();D.fin.balanceEpoch=uid()}touch('fin');renderAfter(t);return}
 if(t.id==='imp-card'){ui.imp.card=t.value;impInv();drawModal();return}
 if(t.id==='imp-inv'){ui.imp.inv=t.value;return}
 if(t.id==='imp-bal'){ui.imp.bal=t.checked;return}
 if(t.id==='imp-cardname'){ui.imp.cardName=t.value;return}
 if(t.dataset.goalv){const g=byId(D.core.goals,t.dataset.goalv);if(g){g.vals=g.vals||{};g.vals[goalKey(g)]=t.value===''?0:Math.max(0,+t.value||0);touch('core');renderAfter(t)}return}
 if(t.id==='hi-cat'){filterHabitIcons();return}
 if(t.dataset.draft){ui.draft[t.dataset.draft]=t.type==='number'?(t.value===''?'':+t.value):t.value;if(t.dataset.live)drawModal();return}
 if(t.dataset.ent){applyField(t,true);if(!isText(t)||t.dataset.live)renderAfter(t);return}
 if(t.dataset.day){if(!isText(t)){
  if(t.dataset.reading)editBookPages(t.dataset.day,t.dataset.reading,Math.max(0,Math.round(+t.value||0)));
  else if(t.dataset.k==='h.paginas')editDayTotal(t.dataset.day,clamp(+t.value||0,0,1e6));
  else applyDay(t);renderAfter(t)
 }return}
 if(t.dataset.path){if(isText(t))return;const r=applyPath(t);
  if(t.dataset.path==='core.settings.sleepGoal'&&+r.o[r.k]<+r.old&&+r.old>0){const keep=await confirmLower(hm(+r.old)+' de sono por noite','Dormir bem sustenta todos os outros pilares.');if(keep){r.o[r.k]=r.old;touch('core')}}
  renderSoon()}});
document.addEventListener('submit',e=>{e.preventDefault();const f=e.target;
 if(f.dataset.form==='month-move'){
  const chosen=new Set(new FormData(f).getAll('tasks')),until=f.dataset.until,next=monthDays(addMonths(until.slice(0,7),1));
  const tasks=D.core.steps.filter(s=>chosen.has(s.id)&&!s.done&&s.due&&s.due<=until&&['trabalho','estudos'].includes(s.pillar));
  if(!tasks.length){toastWarn('Escolha as pendências que deseja mover.');return}
  const dates=tasks.map(s=>s.due);
  tasks.forEach(s=>s.due=next[Math.min(+s.due.slice(-2),next.length)-1]);
  touch('core');render();toastOk('Pendências movidas para o próximo mês.',()=>{tasks.forEach((s,i)=>s.due=dates[i]);touch('core');render()});return
 }
 if(f.dataset.form==='wtask'){const text=f.elements.text.value.trim();if(!text)return;const due=f.elements.due.value||'',time=f.elements.time.value||'',pj=f.elements.project?f.elements.project.value:'';
  D.core.steps.push({id:uid(),pillar:'trabalho',text,due,time:/^\d\d:\d\d$/.test(time)?time:'',project:pj,who:'',wait:false,rep:'',notes:'',done:false,created:today()});touch('core');ui.wd={due,project:pj};render();const n=$('#wt-text');if(n)n.focus();toastOk(due?`Tarefa para ${due===today()?'hoje':due===addDays(today(),1)?'amanhã':fmtDate(due)}${time?' às '+time:''}.`:'Tarefa sem data adicionada.');return}
 if(f.dataset.form==='work-goal'){const hrs=+String(f.elements.h.value).replace(',','.'),per=f.elements.per.value==='semana'?'semana':'dia';if(!(hrs>0)||hrs>(per==='dia'?24:120)){toastWarn(per==='dia'?'Informe de 0,5 a 24 horas por dia útil.':'Informe até 120 horas por semana.');return}
  (async()=>{const h=ensureWorkHabit(),old=weekExpected();if(old&&weekExpected({...h,goal:hrs,per})<old-1e-9&&await confirmLower(`${fmtH(+h.goal)} de trabalho ${h.per==='dia'?workFrequency(h):PER[h.per].l}`,'')){ui.wGoalEdit=false;render();toast('Meta mantida.');return}
   h.goal=f2(hrs);h.per=per;touch('core');ui.wGoalEdit=false;render();toastOk(`Horas esperadas: ${fmtH(hrs)} ${per==='dia'?workFrequency(h):'por semana'}.`)})();return}
 if(f.dataset.form==='study-goal'){const hrs=+String(f.elements.h.value).replace(',','.'),per=f.elements.per.value==='semana'?'semana':'dia';if(!(hrs>0)||hrs>(per==='dia'?16:112)){toastWarn(per==='dia'?'Informe de 0,25 a 16 horas por dia.':'Informe até 112 horas por semana.');return}
  (async()=>{const h=ensureStudyHabit(),g=Math.round(hrs*60),old=weekGoalMin();
   if(old&&weekGoalMin({...h,goal:g,per})<old-1e-9&&await confirmLower(`${hmMin(+h.goal)} de estudo ${PER[h.per].l}`,'')){ui.goalEdit=false;render();toast('Meta mantida. Você consegue.');return}
   h.goal=g;h.per=per;touch('core');ui.goalEdit=false;render();toastOk(`Meta de estudo: ${hmMin(g)} ${PER[per].l}.`)})();return}
 if(f.dataset.form==='mood-note'){const el=f.querySelector('[data-moodn]');if(el)setMoodNote(f.dataset.date,+f.dataset.i,el.value);ui.openMood=null;ui.selMood=null;render();return}

 if(f.dataset.form==='health-record'){saveNight(f);return}
 if(f.dataset.form==='health-sleep-goal'){
  const g=f.elements.goal.valueAsNumber,m=f.elements.min.valueAsNumber;
  if(!checkSleepGoal(f)){
   f.elements.min.focus({preventScroll:true});
   $('#hsg-error').scrollIntoView({block:'center'});return
  }
  (async()=>{const old=+D.core.settings.sleepGoal||7;if(g<old&&await confirmLower(hm(old)+' de sono por noite','Dormir bem sustenta todos os outros pilares.')){closeModal();return}
   D.core.settings.sleepGoal=f1(g);D.core.settings.sleepMin=f1(m);touch('core');closeModal();toastOk('Metas de sono atualizadas.')})();return}
 if(f.dataset.form==='step'){const text=f.elements.text.value.trim();if(!text)return;if(ui.stepDraft)delete ui.stepDraft[f.dataset.p];D.core.steps.push({id:uid(),pillar:f.dataset.p,text,due:f.elements.due.value||'',done:false,created:today()});touch('core');render();const n=$('#step-new-'+f.dataset.p);if(n)n.focus()}});
document.addEventListener('dblclick',e=>{const p=e.target.closest&&e.target.closest('[data-act="mood-pill"]');if(p&&READY())ACT['mood-open'](p)});
let segBuf='',segBufT=null;
document.addEventListener('keydown',e=>{const t=e.target;
 // A lista de opções aberta trata Esc e as teclas de navegação antes do modal.
 if(t.tagName==='OPTION'&&t.closest('select:open'))return;
 if(e.key==='Escape'&&ui.openMood&&!modalFn&&!$('#dialog-root .modal')){e.preventDefault();ACT['mood-close']();return}
 if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&!e.altKey&&(e.key==='z'||e.key==='Z')&&toast.undo&&!modalFn&&!(t.matches&&t.matches('input,textarea,select,[contenteditable]'))){e.preventDefault();toast.undo();return}
 if(store.desktop&&e.ctrlKey&&!e.altKey&&!e.shiftKey&&!e.metaKey&&!modalFn&&!$('#dialog-root .modal')&&READY()&&(/^[1-9]$/.test(e.key)||e.key===',')){
  const id=e.key===','?'ajustes':navOrder()[+e.key-1];if(id){e.preventDefault();if(location.hash!=='#'+id)location.hash='#'+id;const h=$('#main h1');if(h){h.setAttribute('tabindex','-1');setTimeout(()=>{const x=$('#main h1');if(x){x.setAttribute('tabindex','-1');x.focus({preventScroll:true})}},0)}return}}
 // Gráfico em foco: setas, Home e End passam por cada valor; Esc esconde a dica.
 if(t.matches&&t.matches('svg.chart')&&/^(ArrowLeft|ArrowRight|Home|End)$/.test(e.key)){const n=t.querySelectorAll('rect[data-tip]').length,i=t.dataset.ki!=null?+t.dataset.ki:n-1;chartPick(t,e.key==='Home'?0:e.key==='End'?n-1:i+(e.key==='ArrowLeft'?-1:1));e.preventDefault();return}
 if(t.matches&&t.matches('svg.chart')&&e.key==='Escape'){hideTip();return}
 // Seletor de horário: Esc fecha, setas andam pela lista.
 if(ui.seg&&(e.key==='Escape'||(e.key==='Tab'&&t.matches?.('.tpop .opt')))){
  const{k,part}=ui.seg;ui.seg=null;render();const el=$('#seg-'+k+'-'+part);if(el)el.focus({preventScroll:true});
  if(e.key==='Escape')e.preventDefault();
  return
 }
 if(t.classList&&t.classList.contains('opt')&&/^(Arrow(Up|Down)|Home|End|Page(Up|Down))$/.test(e.key)){const all=[...document.querySelectorAll('.tpop .opt')],i=all.indexOf(t),j=e.key==='Home'?0:e.key==='End'?all.length-1:i+({ArrowUp:-1,ArrowDown:1,PageUp:-6,PageDown:6}[e.key]),n=all[clamp(j,0,all.length-1)];if(n){n.focus();n.scrollIntoView({block:'nearest'});e.preventDefault()}return}
 // Na hora ou nos minutos: setas sobem e descem, números digitados entram direto.
 if(t.classList&&t.classList.contains('seg')&&(e.key==='ArrowUp'||e.key==='ArrowDown'||/^\d$/.test(e.key))){const{k,part,date}=t.dataset,d=dayMut(date),[hh,mm]=String(d[k]||'').split(':');let H=+hh||0,M=+mm||0;
  if(/^\d$/.test(e.key)){clearTimeout(segBufT);segBuf=(segBuf+e.key).slice(-2);segBufT=setTimeout(()=>{segBuf=''},1200);const v=+segBuf;if(part==='h')H=clamp(v,0,23);else M=clamp(v,0,59)}
  else{const s=e.key==='ArrowUp'?1:-1;if(part==='h')H=(H+s+24)%24;else M=(M+s+60)%60}
  e.preventDefault();d[k]=pad(H)+':'+pad(M);ui.seg=null;render();
  const go=/^\d$/.test(e.key)&&segBuf.length===2&&part==='h'?'m':part;if(go!==part)segBuf='';const el=$('#seg-'+k+'-'+go);if(el)el.focus({preventScroll:true});return}
 // Alt com setas muda a ordem do pilar em foco no menu.
 if(e.altKey&&(e.key==='ArrowUp'||e.key==='ArrowDown')){const a=t.closest&&t.closest('.plist a');if(a&&READY()){e.preventDefault();movePillar(a.dataset.pid,e.key==='ArrowUp'?-1:1);return}}
 if(e.key==='Enter'&&!e.isComposing&&t.id==='fin-bal'&&t.tagName==='TEXTAREA'){e.preventDefault();t.blur();return}
 if(e.key==='Enter'&&t.id==='cs-q'){e.preventDefault();ui.cs.q=t.value;runCoverSearch();return}
 if(e.key==='Escape'&&modalFn&&!$('#dialog-root').innerHTML){if(modalFn===habitIconModal){e.preventDefault();backToHabit();return}if(ui.cs){closeCoverSearch();return}dismissForm();return}
 // O Tab fica dentro da janela aberta.
 if(e.key==='Tab'){const box=$('#dialog-root .modal')||(modalFn&&$('#modal-root .modal'));if(!box)return;
  const f=[...box.querySelectorAll('button:not(:disabled),input:not([type=hidden]):not(:disabled),select,textarea,a[href],[tabindex="0"]')].filter(x=>x.offsetParent!==null);if(!f.length)return;
  const i=f.indexOf(document.activeElement);if(e.shiftKey&&(i<=0)){e.preventDefault();f[f.length-1].focus()}else if(!e.shiftKey&&(i===-1||i===f.length-1)){e.preventDefault();f[0].focus()}return}
 // Setas navegam pela parede do ano.
 const c=e.target.closest&&e.target.closest('.wall .cell');if(c&&/^Arrow/.test(e.key)){const d=c.dataset.date,step={ArrowLeft:-1,ArrowRight:1}[e.key];let nd=null;
  if(step)nd=addDays(d,step);else{const dt=parseISO(d);dt.setMonth(dt.getMonth()+(e.key==='ArrowUp'?-1:1));if(dt.getDate()===+d.slice(8))nd=iso(dt)}
  const n=nd&&$(`.wall .cell[data-date="${nd}"]:not(:disabled)`);if(n){e.preventDefault();c.tabIndex=-1;n.tabIndex=0;n.focus()}}});
document.addEventListener('mousemove',e=>{const tip=$('#tip'),t=e.target.closest?e.target.closest('[data-tip]'):null;
 if(t?.classList.contains('wk7-cell')){showTipAt(t);return}
 if(!t){tip.hidden=true;return}tip.textContent=t.dataset.tip;tip.hidden=false;const w=tip.offsetWidth;tip.style.left=clamp(e.clientX+14,8,window.innerWidth-w-8)+'px';tip.style.top=Math.max(8,e.clientY-36)+'px'});
window.addEventListener('hashchange',()=>{ui.openMood=null;ui.selMood=null;ui.seg=null;window.scrollTo(0,0);render()});
// Virada do dia com o app aberto, gravação ao esconder a janela e mudanças vindas de outro aparelho.
function rollDay(){const t=today();if(t===lastDay)return false;const was=lastDay;lastDay=t;
 if(ui.date===was)ui.date=t;for(const key of ['workDay','examDay','careDay'])if(ui[key]===was)ui[key]=t;for(const key of ['monthView','readMonth'])if(ui[key]===was.slice(0,7))ui[key]=t.slice(0,7);if(ui.finMonth===was.slice(0,7))ui.finMonth=t.slice(0,7);if(ui.year===+was.slice(0,4))ui.year=+t.slice(0,4);return true}
const onWake=timer=>{if(rollDay()&&READY()){if(modalFn)drawModal();render()}if(!timer&&store.mode==='cloud')cloudRefresh()};
document.addEventListener('visibilitychange',()=>{if(document.hidden)flushNow();else onWake()});
window.addEventListener('pagehide',flushNow);window.addEventListener('blur',flushNow);window.addEventListener('focus',()=>onWake());setInterval(()=>onWake(true),60000);
// Arquivo solto na janela: extrato vai para Finanças, backup abre o leitor de backup; nada mais navega para fora do painel.
window.addEventListener('dragover',e=>e.preventDefault());
window.addEventListener('drop',e=>{e.preventDefault();const f=e.dataTransfer&&e.dataTransfer.files&&e.dataTransfer.files[0];if(!f||!READY())return;
 const ct=coverTarget();if(ct&&imgFile([f])){setCover(ct.ent,ct.id,f);return}
 if(/\.(csv|ofx|txt)$/i.test(f.name)){if(route()!=='financas')location.hash='#financas';importStatement(f)}
 else if(/\.(zip|json)$/i.test(f.name))readBackup(f);else toastWarn('Solte aqui um extrato CSV ou OFX, ou um arquivo de backup.')});

try{ui.weekIcons=localStorage.getItem('pv:weekIcons')==='1'}catch{}
// O cartão é recriado em cada troca de estado. Mantenha o foco junto ao tempo.
function focusTimerAction(action){
 const button=$('#main [data-act="'+action+'"]');
 if(!button)return;
 button.focus({preventScroll:true});
 const card=button.closest('.timer')||button;
 const target=card.offsetHeight<=window.innerHeight?card:button;
 target.scrollIntoView({block:'nearest',behavior:'instant'})
}
function updateTimer(area,action,message){
 touch(area);render();focusTimerAction(action);
 const live=$('#sr-live');
 if(live)live.textContent=message
}
const ACT={
 'week-style'(){ui.weekIcons=!ui.weekIcons;try{localStorage.setItem('pv:weekIcons',ui.weekIcons?'1':'0')}catch{}render();document.querySelector('[data-act=week-style]')?.focus({preventScroll:true})},
 'agenda-day'(b){const k=b.dataset.key;ui[k+'Day']=b.dataset.date;updateAgenda(b,k)},
 'month-select'(b){ui.monthView=b.dataset.m;render()},
 'month-shift'(b){
  const k=b.dataset.key,n=+b.dataset.d;
  if(k==='panel'){
   const m=addMonths(panelMonth(),n);
   if(m>today().slice(0,7))return;
   ui.monthView=m;ui.year=+m.slice(0,4)
  }else{
   const m=addMonths((ui[k+'Day']||today()).slice(0,7),n);
   ui[k+'Day']=m===today().slice(0,7)?today():m+'-01';
   return updateAgenda(b,k)
  }
  render();
  const nav=$('.month-nav');
  if(nav){
   const arrow=nav.querySelector('[data-d="'+n+'"]:enabled')||nav.querySelector('button:enabled');
   arrow?.focus()
  }
 },
 'retry-load':async()=>{if(store.desktop)await loadDesktop();else if(window.claude&&typeof window.claude.use==='function'){await bootCloud();return}else await loadCloud();applyTheme();render();if(READY())setSave('saved')},
 async 'choose-folder'(){let r=null;try{r=await store.desktop.chooseFolder()}catch(e){toastError('Não foi possível confirmar a pasta. Confira as permissões e o espaço disponível.');return}if(!r)return;if(r.error){toastWarn('Escolha uma pasta fora da pasta de dados atual.');return}store.cfg=await store.desktop.getConfig();await loadDesktop();applyTheme();render();if(READY())setSave('saved')},
 'open-folder'(){store.desktop.openFolder()},
 async 'change-folder'(){
  if(store.busy){toastWarn('Aguarde o fim do salvamento antes de trocar de pasta.');return}
  if(store.dirty.size||store.remotePending.size){
   clearTimeout(store.timer);
   const saved=await flush();
   if(!saved?.ok){toastWarn('A pasta continua a mesma. Confira as alterações antes de tentar de novo.');return}
  }
  let r=null;try{r=await store.desktop.chooseFolder()}catch(e){toastError('Não foi possível confirmar a pasta. Confira as permissões e o espaço disponível.');return}if(!r)return;
  if(r.error){toastWarn('Escolha uma pasta fora da pasta de dados atual.');return}if(r.same){toast('Essa já é a pasta em uso.');return}store.cfg=await store.desktop.getConfig();
  if(r.fresh){store.bad.clear();Object.keys(D).forEach(k=>store.dirty.add(k));const saved=await flush();render();
   if(!saved?.ok){toastError('A pasta foi trocada, mas não consegui confirmar a gravação de todos os dados. Confira o salvamento antes de sair.');return}
   toastWarn('Pasta trocada. Gravei nela os dados que estavam abertos; capas e certificados da pasta antiga não puderam ser copiados.');return}
  await loadDesktop();applyTheme();render();if(READY())setSave('saved');toastOk(r.copied?'Seus dados foram copiados para a nova pasta.':'Pasta trocada. Os dados dela foram abertos.')},
 async 'cfg-toggle'(b){const c=store.cfg||{},k=b.dataset.k;if(k==='autostart'&&c.autostartSupported===false){toast('A cópia de revisão não altera a inicialização do Windows.');return}const patch=k==='reminder'?{reminder:{...(c.reminder||{}),on:!(c.reminder&&c.reminder.on)}}:{autostart:!c.autostart};try{store.cfg=await store.desktop.setConfig(patch)}catch(e){toastError('Não foi possível salvar a configuração.')}render()},
 'num-step'(b){const h=habit(b.dataset.h);if(!h||h.pillar==='saude'&&!scheduled(h,b.dataset.date))return;const dt=b.dataset.date,step=(+b.dataset.d)*stepOf(h);
  if(b.dataset.reading)editBookPages(dt,b.dataset.reading,pageAllocation(dt).own+step);
  else if(h.id==='paginas')editDayTotal(dt,Math.max(0,f2(hval(h,dt)+step)));
  else setHabitVal(dt,h.id,Math.max(0,f2(hval(h,dt)+step)));render(b)},
 'num-toggle'(b){const h=habit(b.dataset.h);if(!h)return;const dt=b.dataset.date,v=hval(h,dt);const next=habitDone(h,dt)?0:Math.max(habitTarget(h,dt),v,stepOf(h));
  const plan=pagePlanFor(h,dt);
  if(plan)editBookPages(dt,currentBook().id,plan.today>=plan.perDay?0:plan.perDay);
  else if(h.id==='paginas')editDayTotal(dt,next);
  else setHabitVal(dt,h.id,next);render(b)},
 'retry-save':()=>{store.retry=0;clearTimeout(store.timer);flush()},
 theme(){const o=['auto','light','dark'],S=D.core?D.core.settings:null,c=S?S.theme:'auto',n=o[(o.indexOf(c)+1)%3];ACT['set-theme']({dataset:{t:n}})},
 'set-theme'(b){if(!D.core)return;D.core.settings.theme=b.dataset.t;try{localStorage.setItem('pv:theme',b.dataset.t)}catch(e){}touch('core');applyTheme();render()},
 year(b){const k=+b.dataset.d,cy=curYear();ui.year=k===0?cy:Math.min(cy,ui.year+k);ui.finMonth=ui.year===cy?today().slice(0,7):ui.year+(ui.year<cy?'-12':'-01');render()},
 'pick-day'(b){ui.openMood=null;ui.selMood=null;ui.date=b.dataset.date;if(route()!=='visao-geral')location.hash='#visao-geral';else render();window.scrollTo(0,0)},
 'wall-metric'(b){ui.wall=ui.wall===b.dataset.m?'':b.dataset.m;render()},
 day(b){ui.openMood=null;ui.selMood=null;const k=+b.dataset.d;ui.date=k===0?today():addDays(ui.date,k);if(ui.date>today())ui.date=today();render()},
 'goto-day'(b){ui.openMood=null;ui.selMood=null;ui.date=b.dataset.date;if(location.hash!=='#visao-geral'&&location.hash!=='')location.hash='#visao-geral';render();window.scrollTo(0,0);const el=$('#day-'+b.dataset.h);if(el)el.focus({preventScroll:true})},
 mood(b){const dt=b.dataset.date,d=dayMut(dt),v=+b.dataset.v,L=moodsOf(d).slice(),t=dt===today()?nowHM():'',obj={t,v};
  const before=moodsOf(d).map(x=>({...x}));L.push(obj);setMoods(d,L);const ni=d.moods?d.moods.lastIndexOf(obj):-1;
  ui.selMood=null;ui.openMood=ni>-1?{dt,i:ni}:null;render();const inpEl=$('#mood-note-open');if(inpEl)inpEl.focus({preventScroll:true});
  toastOk(`Registrado: ${MOODS[v]}${t?' às '+t:''}.`,()=>{ui.openMood=null;ui.selMood=null;setMoods(dayMut(dt),before);render()})},
 'mood-pill'(b,event){if(event&&event.detail===0){ACT['mood-open'](b);return}if(event&&event.detail>1)return;
  const dt=b.dataset.date,i=+b.dataset.i;ui.openMood=null;ui.selMood=(ui.selMood&&ui.selMood.dt===dt&&ui.selMood.i===i)?null:{dt,i};
  // Preserve the clicked node so the browser can dispatch a native dblclick.
  const box=b.closest('.stack');if(!box)return;
  const editor=box.querySelector('.mood-ed');if(editor)editor.remove();
  box.querySelectorAll('.mpill').forEach(p=>{p.classList.toggle('on',!!ui.selMood&&+p.dataset.i===i);p.setAttribute('aria-expanded','false')});
  const slot=box.querySelector('[data-mood-hint]'),entry=moodsOf(dayGet(dt))[i];if(slot){slot.hidden=!ui.selMood;slot.innerHTML=ui.selMood&&entry?moodHint(entry,i,dt):''}},
 'mood-open'(b){const dt=b.dataset.date,i=+b.dataset.i;ui.selMood=null;ui.openMood={dt,i};render();const n=$('#mood-note-open');if(n)n.focus({preventScroll:true})},
 'mood-close'(){const prev=ui.openMood;ui.openMood=null;ui.selMood=null;render();const pill=prev&&$('.mpill[data-date="'+prev.dt+'"][data-i="'+prev.i+'"]');if(pill)pill.focus({preventScroll:true})},
 'mood-del'(b){const dt=b.dataset.date,d=dayMut(dt),before=moodsOf(d).map(x=>({...x})),L=before.map(x=>({...x})),[x]=L.splice(+b.dataset.i,1);setMoods(d,L);ui.openMood=null;ui.selMood=null;render();
  const f=$(`.mpill[data-date="${dt}"]`)||$(`.mood-btn[data-date="${dt}"]`);if(f)f.focus({preventScroll:true});
  toast(`Registro ${x?MOODS[x.v]:''} apagado.`,()=>{setMoods(dayMut(dt),before);render()})},
 'toggle-habit'(b){const h=habit(b.dataset.h);if(!h||!scheduled(h,b.dataset.date))return;const d=dayMut(b.dataset.date);if(d.h[b.dataset.h])delete d.h[b.dataset.h];else d.h[b.dataset.h]=1;render(b)},
 'add-goal'(b){ui.goalPillarFixed=!!b.dataset.p&&pillars().some(p=>p.id===b.dataset.p);ui.draft={id:uid(),pillar:b.dataset.p,title:'',metric:'manual',target:1,per:'mes',deadline:'',created:today()};openModal(goalModal,'narrow')},
 'edit-goal'(b){ui.draft={...byId(D.core.goals,b.dataset.id)};ui.goalPillarFixed=ui.draft.pillar===location.hash.slice(1);openModal(goalModal,'narrow')},
 async 'save-goal'(){const g=ui.draft;if(!String(g.title).trim()){toastWarn('Dê um nome para a meta.');return}if(!(+g.target>0)){toastWarn('Informe uma quantidade maior que zero.');return}
  const old=byId(D.core.goals,g.id);
  if(old&&isReduction(old,g)){const s=goalState(old);const keep=await confirmLower(old.title+' ('+goalDesc(old)+')',s.val>0?`Neste período você já fez ${num(s.val)} de ${num(s.t)}.`:s.left>0?`Ainda restam ${s.left} dias neste período para virar o jogo.`:'');
   if(keep){closeModal();toast('Meta mantida. Você consegue.');return}
   g.history=(old.history||[]).concat({date:today(),from:goalDesc(old),to:goalDesc(g)})}
  if(old)Object.assign(old,g);else D.core.goals.push(g);touch('core');closeModal()},
 async 'del-goal'(b){if(await ask({title:'Excluir esta meta?',body:'<p>O histórico de progresso dela também é apagado.</p>',ok:'Excluir meta',cancel:'Manter'})){D.core.goals=D.core.goals.filter(g=>g.id!==b.dataset.id);touch('core');closeModal()}},
 'goal-step'(b){const g=byId(D.core.goals,b.dataset.id);if(!g)return;g.vals=g.vals||{};const k=goalKey(g);g.vals[k]=Math.max(0,(+g.vals[k]||0)+(+b.dataset.d));touch('core');render()},
 'del-step'(b){const i=D.core.steps.findIndex(s=>s.id===b.dataset.id);if(i<0)return;const [x]=D.core.steps.splice(i,1);touch('core');render();toast('Passo removido.',()=>{D.core.steps.splice(i,0,x);touch('core');render()})},
 'habit-icons'(){modalFn=habitIconModal;drawModal();const search=$('#hi-search');if(search){search.closest('.modal').scrollTop=0;search.focus()}},
 'habit-icon'(b){chooseHabitIcon(b.dataset.icon)},
 'habit-auto'(){chooseHabitIcon(null)},
 'habit-back':backToHabit,
 'add-habit'(b){ui.draft={id:uid(),name:'',type:b.dataset.kind==='num'?'num':'check',unit:'',pillar:b.dataset.p,goal:0,per:'semana',base:0};openModal(habitModal,'narrow')},
 'edit-habit'(b){ui.draft={...habit(b.dataset.id)};openModal(habitModal,'narrow')},
 'habit-day'(b){changeSchedule(+b.dataset.n)},
 'habit-all'(){changeSchedule()},
 async 'save-habit'(){const h=ui.draft;if(h.weekdays?.length===0)return;if(!String(h.name).trim()){toastWarn('Dê um nome para o hábito.');return}const old=habit(h.id);h.goal=+h.goal||0;h.base=+h.base||0;
  if(old&&+old.goal>0&&h.goal/PER[h.per].d<old.goal/PER[old.per].d-1e-9){const keep=await confirmLower(`${old.name}: ${num(old.goal)} ${PER[old.per].l}`,`Sua sequência atual é de ${streak(old)} dias.`);if(keep){closeModal();toast('Meta mantida. Você consegue.');return}}
  if(!old&&!h.created)h.created=today();
  if(!old||(+old.base||0)!==h.base){h.baseDate=today();h.baseThrough=hval(h,today())?today():addDays(today(),-1)}
  saveSchedule(h,old,today());if(old){Object.assign(old,h);if(!h.scheduleHistory)delete old.scheduleHistory;if(!h.weekdays)delete old.weekdays;if(!h.icon)delete old.icon}else D.core.habits.push(h);
  touch('core');closeModal()},
 async 'del-habit'(b){if(await ask({title:'Excluir este hábito?',body:'<p>Os registros antigos ficam guardados. Para interromper o hábito por um tempo, você pode pausá-lo.</p>',ok:'Excluir hábito',cancel:'Manter'})){if(['estudo','trabalho-h'].includes(b.dataset.id))habit(b.dataset.id).off=true;else D.core.habits=D.core.habits.filter(h=>h.id!==b.dataset.id);touch('core');closeModal()}},
 'add-book'(){const b={id:uid(),title:'',author:'',pages:'',page:0,status:'quero',rating:0,notes:''};startItem('book',b,bookModal)},
 'open-book'(b){openModal(()=>bookModal(b.dataset.id))},
 'reread'(button){
  const original=byId(D.lib.books,button.dataset.id);if(!original||original.status!=='lido')return;
  const {title,author,pages,catalog,img}=original;
  const copy={id:uid(),title,author,pages,catalog,img,status:'lendo',page:0,start:today(),deadline:autoDeadline(),notes:'',rating:0};
  startItem('book',copy,bookModal);
  if(original.asset&&store.assets){
   // Copiar o arquivo, pois excluir uma ficha não deve invalidar a capa da outra.
   const n=ui.newItem;
   ui.busy='cover';drawModal();
   fetch(aurl(original.asset)).then(r=>{if(!r.ok)throw Error();return r.blob()}).then(blob=>store.assets.upload(blob,{type:blob.type})).then(r=>{
    if(ui.newItem===n)copy.asset=r.id;else store.assets.delete(r.id).catch(()=>{})
   }).catch(()=>toastWarn('A releitura está pronta. Anexe a capa novamente.')).finally(()=>{ui.busy='';if(ui.newItem===n)drawModal()})
  }
 },
 'book-more'(){const old=ui.shelfCount||48;ui.shelfCount=old+48;render();document.querySelectorAll('.shelf .item')[old]?.focus({preventScroll:true})},
 'book-status'(b){ui.bookStatus=b.dataset.v||'todos';render()},
 'book-clear'(){ui.bookStatus='todos';ui.bookSearch='';render()},
 'set-current'(b){
  const date=today(),day=dayGet(date),previous=currentBook();
  if(previous&&previous.id!==b.dataset.id&&day?.pa===undefined&&day?.h?.paginas>0){
   // Nos registros antigos o vínculo era implícito até a primeira troca de leitura.
   saveReadingCredits(dayMut(date),pageAllocation(date,previous).credits)
  }
  D.lib.current=b.dataset.id;touch('lib');
  if(modalFn){drawModal();return}
  render();
  const rail=$('.reading-switcher');
  if(!rail)return;
  const active=rail.querySelector('[data-act=open-book][data-id="'+CSS.escape(b.dataset.id)+'"]');
  if(!active)return;
  active.focus({preventScroll:true});
  active.parentElement.scrollIntoView({inline:'start',block:'nearest',behavior:'instant'})},
 'add-media'(){const m={id:uid(),title:'',kind:ui.mediaFilter==='todos'?'filme':ui.mediaFilter,status:'quero',rating:0,notes:''};startItem('media',m,mediaModal)},
 'toggle-synopsis'(b){
  const expanded=b.getAttribute('aria-expanded')!=='true';
  ui.expandedMovie=expanded?b.dataset.id:null;
  b.previousElementSibling.classList.toggle('expanded',expanded);
  b.setAttribute('aria-expanded',String(expanded));b.textContent=expanded?'Recolher sinopse':'Ler sinopse completa';
 },
 'preview-film'(b){
  const movie=byId(D.lib.media,b.dataset.id);if(!movie||!coverSrc(movie))return;
  openModal(()=>`<h2>${esc(movie.title)}</h2><img class="hoje-poster-large" src="${esc(coverSrc(movie))}" alt="Pôster de ${esc(movie.title)}"><div class="m-foot"><span class="sp"></span><button type="button" class="btn" data-act="close-modal">Fechar</button></div>`,'narrow');
 },
 'open-media'(b){openModal(()=>mediaModal(b.dataset.id))},
 'media-more'(b){
  const key=b.dataset.list==='wantCount'?'wantCount':'seenCount',count=ui[key]||36;
  const index=[...document.querySelectorAll('.pv-poster-grid')].indexOf(b.previousElementSibling);
  ui[key]=count+36;render();
  document.querySelectorAll('.pv-poster-grid')[index]?.children[count]?.focus({preventScroll:true})
 },
 'media-status'(b){ui.mediaStatus=b.dataset.v||'todos';render()},
 'media-history'(b){
  ACT['media-status'](b);
  const heading=$('#main .pv-card-h h2');
  if(heading){heading.tabIndex=-1;heading.focus();heading.scrollIntoView({block:'center'})}
 },
 'media-clear'(){ui.mediaFilter='todos';ui.mediaStatus='todos';ui.mediaSearch='';render()},

 'add-course'(){const c={id:uid(),title:'',org:'',kind:'curso',status:'andamento',start:today(),deadline:'',goal:'',notes:''};startItem('course',c,courseModal)},
 'open-course'(b){openModal(()=>courseModal(b.dataset.id))},
 rate(b){const it=ENT[b.dataset.ent].find(b.dataset.id),v=+b.dataset.v;it.rating=it.rating===v?0:v;touch('lib');drawModal()},
 'pick-cover'(b){pickFile('image/*',f=>setCover(b.dataset.ent,b.dataset.id,f))},
 'del-cover'(b){const it=ENT[b.dataset.ent].find(b.dataset.id);if(it.asset&&store.assets)store.assets.delete(it.asset).catch(()=>{});delete it.asset;delete it.img;touch('lib');drawModal()},
 'add-cert'(b){pickFile('.pdf,.png,.jpg,.jpeg,.webp',f=>addCert(b.dataset.id,f))},
 async 'del-cert'(b){const c=ENT.course.find(b.dataset.id);if(!c||!c.cert)return;if(!await ask({title:'Remover o certificado?',body:'<p>O arquivo anexado é apagado do painel. O curso continua.</p>',ok:'Remover certificado',cancel:'Manter'}))return;
  if(store.assets)store.assets.delete(c.cert.asset).catch(()=>{});delete c.cert;touch('edu');drawModal()},
 async del(b){const ent=b.dataset.ent,E=ENT[ent],it=E.find(b.dataset.id);if(!it)return;const big=['book','media','course'].includes(ent);
  if(big&&!await ask({title:`Excluir “${it.title||'sem título'}”?`,body:'<p>A nota, as anotações e as imagens anexadas são apagadas junto e não dá para recuperar.</p>',ok:{book:'Excluir livro',media:'Excluir título',course:'Excluir curso'}[ent]||'Excluir',cancel:'Manter'}))return;
  const a=it.asset||(it.cert&&it.cert.asset);if(a&&store.assets)store.assets.delete(a).catch(()=>{});
  const l=E.list(),i=l.indexOf(it);if(i>-1)l.splice(i,1);touch(E.key(it));if(big)closeModal();else render()},
 'tx-all'(){ui.txAll=true;render()},
 'all-alerts'(){ui.allAlerts=!ui.allAlerts;render()},
 'read-month'(b){
  const current=today().slice(0,7),m=addMonths(readMonthOf(),+b.dataset.d);
  const returnFocus=document.activeElement===b&&m>=current;
  ui.readMonth=m>current?current:m;
  render();
  if(returnFocus)$('[data-act="read-month"][data-d="-1"]')?.focus({preventScroll:true})
 },
 'import-statement'(){pickFile('.csv,.ofx,.txt,.pdf',importStatement)},
 backup:doBackup,
 'read-backup'(){pickFile('.zip,.json',readBackup)},
 'do-restore':doRestore,
 async 'copy-backup'(){try{await navigator.clipboard.writeText(JSON.stringify(exportData()));toastOk('Dados copiados. Cole em um arquivo de texto e salve com o final .json.')}catch(e){toastError('Não foi possível copiar os dados nesta visualização.')}},
 'close-modal':dismissForm,
 seg(b){const{k,part,date}=b.dataset;ui.seg=ui.seg&&ui.seg.k===k&&ui.seg.part===part&&ui.seg.date===date?null:{k,part,date};render();if(ui.seg)focusOpt()},
 'seg-pick'(b){const{k,part,v,date}=b.dataset,d=dayMut(date),[hh,mm]=String(d[k]||'').split(':');let H=hh||'',M=mm||'';if(part==='h')H=v;else M=v;
  d[k]=(H||'00')+':'+(M||'00');const next=part==='h'&&!mm?'m':part==='m'&&!hh?'h':null;ui.seg=next?{k,part:next,date}:null;render();
  if(ui.seg)focusOpt();else{const el=$('#seg-'+k+'-'+part);if(el)el.focus({preventScroll:true})}},
 'clear-time'(b){const d=dayMut(b.dataset.date);delete d[b.dataset.k];ui.seg=null;render();const el=$('#seg-'+b.dataset.k+'-h');if(el)el.focus({preventScroll:true});toast('Horário apagado.')},
 prompt(){ui.promptShift++;render();const n=$('#day-note');if(n)n.focus({preventScroll:true})},
 'habit-app'(b){ui.draft.name=b.dataset.v;drawModal();const n=$('#modal-root [data-act="habit-app"][data-v="'+b.dataset.v+'"]');if(n)n.focus()},
 'draft-off'(){ui.draft.off=!ui.draft.off;drawModal();const n=$('#modal-root [data-act="draft-off"]');if(n)n.focus()},
 'habit-onoff'(b){const h=habit(b.dataset.id);if(!h)return;h.off=!h.off;touch('core');render();toastOk(h.off?`“${h.name}” foi pausado. O histórico continua guardado.`:`“${h.name}” foi reativado.`)},
 'apply-sug'(b){applySug(+b.dataset.i)},

 'health-goal-toggle'(){openModal(sleepGoalModal,'narrow')},
 'health-clear'(b){clearNight(b.form)},
 'health-today'(){ui.year=curYear();chooseSleepDate(today())},
 'health-day'(b){chooseSleepDate(addDays(sleepDate(),+b.dataset.d))},
 'health-week'(b){chooseSleepDate(addDays(sleepDate(),7*(+b.dataset.d)))},
 'health-night'(b){chooseSleepDate(b.dataset.date,true)},
 'link-pages':linkLoosePages,
 'complete-book':completeFromToday,
 'undo-completion':()=>lastCompletion?.undo(),
 'today-watched'(b){
  const m=byId(D.lib.media,b.dataset.id);
  if(m?.kind!=='filme'||m.status!=='quero'||ui.todayMovie?.id!==m.id)return;
  ACT['media-done'](b);
  ($('#main [data-act="today-watched"]')||$('#main .hoje-pick a[href="#filmes-series"]'))?.focus?.({preventScroll:true})
 },
 'media-done'(b,e){
  const m=byId(D.lib.media,b.dataset.id);if(!m)return;
  const index=e?.detail===0?[...document.querySelectorAll('#main [data-act="media-done"]')].indexOf(b):-1;
  m.status='visto';m.date=today();ui.year=curYear();touch('lib');
  render();confirmMediaWatched(m);focusMediaAfterMove(m.id,e,index)
 },
 'cover-search'(b){const it=ENT[b.dataset.ent].find(b.dataset.id);if(!it)return;ui.cs={ent:b.dataset.ent,id:b.dataset.id,q:it.title||'',kind:b.dataset.ent==='book'?(it.catalog==='manga'?'manga':'livro'):(it.kind||'filme'),st:'',res:null,urls:[]};openModal(coverSearchModal,'',true);if(ui.cs.q)runCoverSearch()},
 'cs-go'(){const q=$('#cs-q');if(q)ui.cs.q=q.value;runCoverSearch()},
 'cs-kind'(b){const C=ui.cs,kind=b.dataset.k;if(!C||C.kind===kind||C.st.startsWith('pick:'))return;C.kind=kind;runCoverSearch()},
 'cs-pick'(b){pickCover(+b.dataset.i)},
 'book-catalog'(b){
  const book=ENT.book.find(b.dataset.id);if(!book)return;
  msugClose();book.catalog=b.dataset.k==='manga'?'manga':'livro';touch('lib');drawModal();
  const input=$('#modal-root [aria-controls="msug"]');if(input){input.focus();msugQueue(input,0)}
 },
 'msug-pick'(b){msugPick(+b.dataset.i)},
 'msug-retry'(){const input=$('#modal-root [aria-controls="msug"]');if(input){input.focus();msugQueue(input,0)}},
 'cs-back'(){closeCoverSearch()}};
Object.assign(ACT,{
 'draft-flag'(b){ui.draft[b.dataset.k]=!ui.draft[b.dataset.k];drawModal();const n=$(`#modal-root [data-act="draft-flag"][data-k="${b.dataset.k}"]`);if(n)n.focus()},
 'now-all'(){ui.nowAll=true;render()},
 'ag-all'(){ui.agAll=true;render()},
 'study-goal'(){ui.goalEdit=!ui.goalEdit;render();const n=$(ui.goalEdit?'#sg-h':'[data-act="study-goal"]');if(n)n.focus()},
 'timer-start'(b){if(D.edu.timer)return;const nx=cycle().next,s=b.dataset.s||(nx?nx.s.id:'');D.edu.timer={start:Date.now(),subject:s};updateTimer('edu','timer-stop','Cronômetro de estudo iniciado.')},
 'timer-stop'(){const tm=D.edu.timer;if(!tm)return;const m=elapsedMin(tm);
  ui.draft={date:iso(new Date(+tm.start)),dur:m?String(m):'',kind:'teoria',of:tm.subject?'s:'+tm.subject:'',topic:'',q:'',ok:'',words:'',last:(subj(tm.subject)||{}).last||'',rev:true,revErr:true,fromTimer:true};
  openModal(sessionModal,'narrow');if(m>720)toastWarn('O cronômetro ficou ligado por mais de 12 horas. Confira o tempo antes de salvar.')},
 async 'timer-cancel'(){if(!await ask({title:'Descartar o cronômetro?',body:'<p>O tempo contado até agora não é registrado.</p>',ok:'Descartar',cancel:'Manter',danger:true,focusCancel:true}))return;D.edu.timer=null;updateTimer('edu','timer-start','Cronômetro descartado.')},
 'add-session'(b){const s=b.dataset.s||'';ui.draft={date:today(),dur:'',kind:'teoria',of:s?'s:'+s:'',topic:'',q:'',ok:'',words:'',last:'',rev:true,revErr:true};openModal(sessionModal,'narrow')},
 'save-session'(){const s=ui.draft,m=parseDur(s.dur);
  if(!(m>0)){toastWarn('Informe quanto tempo você estudou, por exemplo 50 ou 1h30.');const n=$('#d-dur');if(n)n.focus();return}
  if(m>960){toastWarn('Mais de 16 horas em um registro parece engano. Confira o tempo.');return}
  if(!s.date||s.date>today()){toastWarn('Escolha um dia até hoje.');return}
  const q=Math.max(0,Math.round(+s.q||0)),ok=clamp(Math.round(+s.ok||0),0,q),x={id:uid(),date:s.date,min:m,kind:s.kind||'teoria',topic:String(s.topic||'').trim(),q,ok,words:Math.max(0,Math.round(+s.words||0))};ofSet(x,s.of);
  if(+s.ok>q&&q){toastWarn('Os acertos não podem passar das questões feitas. Confira os números.');return}
  const h=ensureStudyHabit(),extra=manualTime(h.id,x.date);D.edu.sessions.push(x);syncTime(h,x.date,extra);
  const sb=x.subject&&subj(x.subject),top=x.topic||(sb?sb.name:'');let nr=0;
  if(s.rev&&top&&x.kind!=='revisao')for(const g of[1,7,30]){D.edu.reviews.push({id:uid(),topic:top,subject:x.subject,due:addDays(x.date,g),gap:g,from:x.id});nr++}
  if(s.revErr&&q>ok){D.edu.reviews.push({id:uid(),topic:`Refazer ${plu(q-ok,'questão errada','questões erradas')}${top?' de '+top:''}`,subject:x.subject,due:addDays(x.date,7),gap:'erros',from:x.id});nr++}
  if(sb&&String(s.last||'').trim())sb.last=String(s.last).trim();
  if(s.fromTimer)D.edu.timer=null;
  touch('edu');closeModal();if(s.fromTimer)focusTimerAction('timer-start');toastOk(`Registrado: ${hmMin(m)}${sb?' de '+sb.name:''}.${nr?` ${plu(nr,'revisão agendada','revisões agendadas')}.`:''}`)},
 async 'del-session'(b){const x=byId(D.edu.sessions,b.dataset.id);if(!x)return;
  if(!await ask({title:'Apagar este registro?',body:`<p>${esc(hmMin(+x.min||0))} saem do tempo de estudo de ${esc(fmtDate(x.date))}. As revisões ainda não feitas que vieram dele também são apagadas.</p>`,ok:'Apagar registro',cancel:'Manter',danger:true,focusCancel:true}))return;
  const h=studyH()||{id:'estudo'},extra=manualTime(h.id,x.date);
  D.edu.sessions=D.edu.sessions.filter(y=>y!==x);syncTime(h,x.date,extra);D.edu.reviews=D.edu.reviews.filter(r=>r.from!==x.id||r.done);touch('edu');renderAfterLogRemoval(b,'add-session')},
 'rev-done'(b){const r=byId(D.edu.reviews,b.dataset.id);if(!r)return;r.done=today();touch('edu');render();toastOk(`Revisão feita: ${r.topic}.`)},
 'rev-del'(b){D.edu.reviews=D.edu.reviews.filter(r=>r.id!==b.dataset.id);touch('edu');render()},
 'add-exam'(){ui.draft={id:uid(),title:'',kind:'prova',date:'',repeat:'',of:'',score:'',max:10,main:false,notes:''};openModal(examModal,'narrow')},
 'edit-exam'(b){const x=byId(D.edu.exams,b.dataset.id);if(!x)return;ui.draft={repeat:'',...x,of:ofVal(x)};openModal(examModal,'narrow')},
 'save-exam'(){const x=ui.draft;if(!String(x.title).trim()){toastWarn('Dê um nome, por exemplo “P2 de Cálculo”.');const n=$('#d-title');if(n)n.focus();return}if(!x.date){toastWarn('Escolha a data.');return}
  const hasScore=x.score!==''&&x.score!=null,hasMax=x.max!==''&&x.max!=null;if((hasMax&&(!Number.isFinite(+x.max)||+x.max<=0))||(hasScore&&(!Number.isFinite(+x.score)||+x.score<0||!hasMax||+x.score>+x.max))){toastWarn('Informe uma nota entre zero e a nota máxima, que precisa ser maior que zero.');return}
  const o={id:x.id,title:String(x.title).trim(),kind:x.kind,date:x.date,repeat:x.repeat||'',score:hasScore?+x.score:'',max:hasMax?+x.max:'',main:!!x.main&&['prova','qualificacao','simulado'].includes(x.kind),notes:x.notes||''};ofSet(o,x.of);
  if(o.main)D.edu.exams.forEach(y=>{if(y.id!==o.id)y.main=false});
  const old=byId(D.edu.exams,o.id);if(old){if(old.date!==o.date||o.repeat!=='mensal')delete old.repDay;Object.assign(old,o)}else D.edu.exams.push(o);touch('edu');closeModal()},
 'exam-next'(b){if(ui.draft&&ui.draft.id===b.dataset.id&&modalFn){ACT['save-exam']();if(modalFn)return}const x=byId(D.edu.exams,b.dataset.id);if(!x||!x.repeat)return;const existing=x.nextId&&byId(D.edu.exams,x.nextId);if(existing){closeModal();toast('A próxima ocorrência já existe em '+fmtDate(existing.date)+'.');return}const day=repDayOf(x,x.date||today()),n={...x,id:uid(),date:nextDue(x.date||today(),x.repeat,day),score:'',notes:'',previousId:x.id};delete n.nextId;if(x.repeat==='mensal')n.repDay=day;else delete n.repDay;x.nextId=n.id;if(x.main)x.main=false;D.edu.exams.push(n);touch('edu');closeModal();toast('Próxima data: '+fmtDate(n.date)+'. O registro anterior foi preservado.')},
 async 'del-exam'(b){if(!await ask({title:'Excluir esta data?',body:'<p>A nota e as anotações dela também são apagadas.</p>',ok:'Excluir',cancel:'Manter'}))return;D.edu.exams=D.edu.exams.filter(x=>x.id!==b.dataset.id);touch('edu');closeModal()},
 'add-subject'(b){const inC=b.closest&&b.closest('.modal')?b.dataset.course||'':'';ui.subReturn=inC;ui.draft={id:uid(),name:'',course:b.dataset.course||'',weight:'1',level:'media',weekly:'',absences:'',maxAbs:'',minGrade:'',last:''};openModal(subjectModal,'narrow')},
 'edit-subject'(b){const s=subj(b.dataset.id);if(!s)return;ui.subReturn=b.closest&&b.closest('.modal')&&b.dataset.course?b.dataset.course:'';ui.draft={...s,weight:String(s.weight||1)};openModal(subjectModal,'narrow')},
 'subject-cancel'(){const c=ui.subReturn;ui.subReturn='';if(c&&byId(D.edu.courses,c)){ui.draft=null;openModal(()=>courseModal(c))}else closeModal()},
 'save-subject'(){const s=ui.draft;if(!String(s.name).trim()){toastWarn('Dê um nome para a matéria.');const n=$('#d-name');if(n)n.focus();return}
  const nn=v=>v===''||v==null||!isFinite(+v)?'':Math.max(0,+v);
  const o={id:s.id,name:String(s.name).trim(),course:s.course||'',weight:clamp(+s.weight||1,1,5),level:LVL[s.level]?s.level:'media',weekly:nn(s.weekly),absences:nn(s.absences),maxAbs:nn(s.maxAbs),minGrade:nn(s.minGrade),last:String(s.last||'').trim()};
  const old=subj(o.id);if(old)Object.assign(old,o);else D.edu.subjects.push(o);touch('edu');ACT['subject-cancel']()},
 async 'del-subject'(b){const s=subj(b.dataset.id);if(!s)return;if(!await ask({title:`Excluir “${s.name}”?`,body:'<p>Os registros de estudo e as notas continuam guardados, só que sem matéria. As revisões ainda não feitas desta matéria são apagadas.</p>',ok:'Excluir matéria',cancel:'Manter'}))return;
  D.edu.subjects=D.edu.subjects.filter(x=>x!==s);D.edu.sessions.forEach(x=>{if(x.subject===s.id)x.subject=''});D.edu.exams.forEach(x=>{if(x.subject===s.id)x.subject=''});D.edu.reviews=D.edu.reviews.filter(r=>r.subject!==s.id||r.done);touch('edu');ui.subReturn='';closeModal()},
 'abs-add'(b){const s=subj(b.dataset.id);if(!s)return;s.absences=(+s.absences||0)+1;touch('edu');render();const mx=+s.maxAbs||0;toast(mx&&s.absences>=mx?`${s.name}: ${num(s.absences)} de ${num(mx)} faltas. Você chegou ao limite.`:`${s.name}: ${num(s.absences)}${mx?' de '+num(mx):''} faltas.`,null,mx&&s.absences>=mx?'crit':mx&&s.absences>=mx*.75?'warn':'info')},
 'care-edit'(b){
  const s=byId(D.core.steps,b.dataset.id);if(s?.pillar!=='saude')return;
  ui.draft={...s};openModal(careModal,'narrow')
 },
 'care-save'(){
  const o=ui.draft,s=byId(D.core.steps,o.id);if(s?.pillar!=='saude')return;
  if(!o.text.trim()||(!o.due&&(o.time||String(o.advance??'')))){toastWarn('Preencha o nome e informe a data para usar horário ou lembrete.');return}
  Object.assign(s,{text:o.text.trim(),time:o.time||'',due:o.due||'',advance:o.advance??''});touch('core');closeModal()
 },
 async 'care-export'(b){
  const s=byId(D.core.steps,b.dataset.id);if(!s?.due||s.pillar!=='saude')return;
  try{await store.downloads.save({filename:'Painel da Vida - Cuidado - '+s.due+'.ics',data:careCalendar(s)});toastOk('Arquivo de agenda salvo.')}
  catch(e){if(e.code!=='declined')toastWarn('Não foi possível salvar a agenda.')}
 },
 'save-new':saveItem,
 'cancel-new':dismissForm});
Object.assign(ACT,{
 // Concluir uma tarefa que se repete cria a próxima; reabrir desfaz a próxima, se ela ainda não foi feita.
 'toggle-step'(b){const s=byId(D.core.steps,b.dataset.id);if(!s)return;s.done=!s.done;s.doneAt=s.done?today():'';
  if(s.rep){if(s.done&&!s.nextId){const day=repDayOf(s,s.due||today()),n={id:uid(),pillar:s.pillar,text:s.text,due:nextDue(s.due||today(),s.rep,day),time:s.time||'',project:s.project||'',who:s.who||'',wait:!!s.wait,rep:s.rep,notes:'',done:false,created:today()};if(s.rep==='mensal')n.repDay=day;D.core.steps.push(n);s.nextId=n.id;toastOk(`Concluída. A próxima fica para ${fmtFull(n.due).replace(/\.$/,'')}.`)}
   else if(!s.done&&s.nextId){const n=byId(D.core.steps,s.nextId),untouched=n&&!n.done&&!n.nextId&&!String(n.notes||'').trim()&&n.text===s.text&&n.due===nextDue(s.due||today(),s.rep,repDayOf(s,s.due||today()))&&['pillar','time','project','who','rep'].every(k=>(n[k]||'')===(s[k]||''))&&!!n.wait===!!s.wait;if(!n||untouched){if(n)D.core.steps=D.core.steps.filter(x=>x!==n);delete s.nextId}}}
  touch('core');render()},
 'wf'(b){ui.wf=b.dataset.t?{t:b.dataset.t,v:b.dataset.v}:null;render()},
 'wd-date'(b){(ui.wd=ui.wd||{}).due=b.dataset.v;render();const n=$('#wt-text');if(n)n.focus({preventScroll:true})},
 'work-date'(b){ui.workDay=b.dataset.date;render()},
 'work-month'(b){const t=today(),m=addMonths((ui.workDay||t).slice(0,7),+b.dataset.d);ui.workDay=m===t.slice(0,7)?t:m+'-01';render()},
 'work-new'(b){const f=ui.wf;ui.draft={id:uid(),text:'',due:b.dataset.date||'',time:'',rep:'',notes:'',wait:false,project:f?.t==='p'?f.v:'',who:f?.t==='w'?f.v:''};openModal(taskModal,'narrow')},
 'ww-all'(){ui.wwAll=true;render()},
 'w-hist'(){ui.wHist=!ui.wHist;render()},'pj-done'(){ui.pjDone=true;render()},
 'task-today'(b){const s=byId(D.core.steps,b.dataset.id);if(!s)return;s.due=today();touch('core');render()},
 'late-today'(){const t=today();wTasks().filter(s=>!s.done&&s.due&&s.due<t).filter(wFilt).forEach(s=>{s.due=t});touch('core');render();toastOk('As atrasadas foram para hoje.')},
 'edit-task'(b){const s=byId(D.core.steps,b.dataset.id);if(!s)return;ui.draft={...s,due:s.due||'',time:s.time||'',project:s.project||'',who:s.who||'',rep:s.rep||'',notes:s.notes||'',wait:!!s.wait};openModal(taskModal,'narrow')},
 'save-task'(){const d=ui.draft;if(!String(d.text||'').trim()){toastWarn('Escreva a tarefa.');const n=$('#d-text');if(n)n.focus();return}
  if(d.time&&!/^\d\d:\d\d$/.test(d.time))d.time='';if(d.rep&&!d.due)d.due=today();
  const o={text:String(d.text).trim(),due:d.due||'',time:d.time||'',project:d.project||'',who:String(d.who||'').trim(),wait:!!d.wait,rep:d.rep||'',notes:d.notes||''};
  const s=byId(D.core.steps,d.id);if(s){if(s.due!==o.due||o.rep!=='mensal')delete s.repDay;Object.assign(s,o)}else D.core.steps.push({id:d.id,pillar:'trabalho',done:false,created:today(),...o});touch('core');closeModal()},
 async 'del-task'(b){const s=byId(D.core.steps,b.dataset.id);if(!s)return;if(!await ask({title:'Excluir esta tarefa?',body:`<p>“${esc(s.text)}” sai da lista e não dá para recuperar.${s.rep?' As próximas repetições também deixam de ser criadas.':''}</p>`,ok:'Excluir tarefa',cancel:'Manter'}))return;
  D.core.steps=D.core.steps.filter(x=>x!==s);touch('core');closeModal()},
 'wh-step'(b){const h=ensureWorkHabit(),t=today();setHabitVal(t,h.id,Math.max(0,f2(hval(h,t)+(+b.dataset.d)*.5)));render()},
 'wgoal'(){ui.wGoalEdit=!ui.wGoalEdit;render();const n=$(ui.wGoalEdit?'#wg-h':'[data-act="wgoal"]');if(n)n.focus()},
 'wtimer-start'(){if(D.work.timer)return;const f=ui.wf;D.work.timer={start:Date.now(),project:f&&f.t==='p'?f.v:''};updateTimer('work','wtimer-pause','Expediente iniciado.')},
 'wtimer-stop'(){const tm=D.work.timer;if(!tm)return;const m=wWorkMin(tm),pb=Math.round((+tm.paused||0)/60000);ui.draft={date:iso(new Date(+tm.start)),mode:'interval',start:hhmm(tm.start),end:hhmm(tm.pauseAt||Date.now()),brk:pb?String(pb):'',dur:'',project:tm.project||'',bill:!!(proj(tm.project)&&+proj(tm.project).rate>0),fromTimer:true};
  // Horários sem segundos e sem a data final podem alterar o total medido.
  const draft=ui.draft;
  if(hmDiff(draft.start,draft.end)-pb!==m||(tm.pauseAt||Date.now())-tm.start>=86400000){
   Object.assign(draft,{mode:'manual',dur:m?String(m):'',start:'',end:'',brk:''})
  }
  openModal(entryModal,'narrow');if(m>960)toastWarn('O expediente ficou aberto por mais de 16 horas. Confira os horários antes de lançar.')},
 'wtimer-pause'(){const tm=D.work.timer;if(!tm||tm.pauseAt)return;tm.pauseAt=Date.now();updateTimer('work','wtimer-resume','Pausa iniciada. Esse tempo não conta como trabalho.')},
 'wtimer-resume'(){const tm=D.work.timer;if(!tm||!tm.pauseAt)return;const p=Math.max(0,Date.now()-tm.pauseAt);tm.paused=(+tm.paused||0)+p;tm.pauseAt=null;updateTimer('work','wtimer-pause','Expediente retomado.')},
 async 'wtimer-cancel'(){if(!await ask({title:'Descartar o expediente aberto?',body:'<p>O tempo contado até agora não é lançado.</p>',ok:'Descartar',cancel:'Manter',danger:true,focusCancel:true}))return;D.work.timer=null;updateTimer('work','wtimer-start','Expediente descartado.')},
 'add-entry'(){const f=ui.wf;ui.draft={date:today(),mode:'interval',start:'',end:'',dur:'',project:f&&f.t==='p'?f.v:'',bill:false};openModal(entryModal,'narrow')},
 'edit-entry'(b){const x=byId(D.work.entries,b.dataset.id);if(!x)return;const hasInt=entryRngMin(x)===+x.min;ui.draft={...x,_old:x.id,mode:hasInt?'interval':'manual',dur:hasInt?'':fmtH((+x.min||0)/60),start:hasInt?x.start:'',end:hasInt?x.end:'',brk:hasInt&&+x.brk?String(x.brk):''};openModal(entryModal,'narrow')},
 'entry-mode'(b){const d=ui.draft,nxt=b.dataset.mode==='manual'?'manual':'interval';if(!d||d.mode===nxt)return;
  if(nxt==='manual'){if(!String(d.dur||'').trim()&&d.start&&d.end){const b=brkMin(d.brk),m=hmDiff(d.start,d.end)-(isNaN(b)?0:b);if(m>0)d.dur=fmtH(m/60)}d._savedInterval={start:d.start||'',end:d.end||'',brk:d.brk||''};d.start='';d.end='';d.brk=''}
  else{if(d._savedInterval&&d._savedInterval.start&&d._savedInterval.end&&!String(d.dur||'').trim()){d.start=d._savedInterval.start;d.end=d._savedInterval.end;d.brk=d._savedInterval.brk||''}else if(String(d.dur||'').trim()){const dm=parseDur(d.dur);const s=d.start||'09:00';d.start=s;if(dm>0&&dm<1440){const[sh,sm]=s.split(':').map(Number);const e=(sh*60+sm+dm)%1440;d.end=pad(Math.floor(e/60))+':'+pad(e%60)}else d.end=''}d.dur=''}
  d.mode=nxt;drawModal()},
 'save-entry'(){const e=ui.draft,manual=e.mode==='manual';
  let m=0,st='',en='',bk=0;
  if(manual){m=parseDur(e.dur);if(!(m>0)){toastWarn('Informe quanto tempo, por exemplo 8h, 7h30 ou 45 min.');return}}
  else{if(!e.start||!e.end||normHM(e.start)!==e.start||normHM(e.end)!==e.end){toastWarn('Informe os horários de início e fim, ou troque para Duração manual.');return}st=e.start;en=e.end;m=hmDiff(st,en);if(!(m>0)){toastWarn('O horário final precisa ser diferente do inicial.');return}
   bk=brkMin(e.brk);if(isNaN(bk)){toastWarn('Escreva a pausa em minutos, por exemplo 45, ou como 1h30.');return}if(bk>=m){toastWarn('A pausa ficou maior que o tempo entre os horários. Confira.');return}m-=bk}
  if(m>1440){toastWarn('Mais de 24 horas num dia parece engano. Confira.');return}
  if(!e.date||e.date>today()){toastWarn('Escolha um dia até hoje.');return}
  const h=ensureWorkHabit(),old=e._old?byId(D.work.entries,e._old):null;
  const extra=manualTime(h.id,e.date);
  if(old){const prev=old.date,oldExtra=manualTime(h.id,prev);
   if(manual&&old.start&&old.end&&m===+old.min){st=old.start;en=old.end;bk=+old.brk||0}Object.assign(old,{date:e.date,min:m,project:e.project||'',bill:!!e.bill,start:st,end:en});if(bk)old.brk=bk;else delete old.brk;
   if(prev!==old.date)syncTime(h,prev,oldExtra);syncTime(h,old.date,extra);touch('work');closeModal();toastOk(`Atualizado: ${fmtH(m/60)}${proj(old.project)?' em '+proj(old.project).name:''}.`);return}
  const x={id:uid(),date:e.date,min:m,project:e.project||'',bill:!!e.bill,start:st,end:en};if(bk)x.brk=bk;D.work.entries.push(x);
  syncTime(h,x.date,extra);if(e.fromTimer)D.work.timer=null;touch('work');closeModal();if(e.fromTimer)focusTimerAction('wtimer-start');toastOk(`Lançado: ${fmtH(m/60)}${proj(x.project)?' em '+proj(x.project).name:''}.`)},
 async 'del-entry'(b){const x=byId(D.work.entries,b.dataset.id);if(!x)return;if(!await ask({title:'Apagar este lançamento?',body:`<p>${esc(fmtH((+x.min||0)/60))} saem das horas de ${esc(fmtDate(x.date))}.</p>`,ok:'Apagar lançamento',cancel:'Manter',danger:true,focusCancel:true}))return;
  const h=workH()||{id:'trabalho-h'},extra=manualTime(h.id,x.date);D.work.entries=D.work.entries.filter(y=>y!==x);syncTime(h,x.date,extra);touch('work');renderAfterLogRemoval(b,'add-entry')},
 'add-project'(){ui.draft={id:uid(),name:'',client:'',status:'andamento',deadline:'',value:'',rate:'',paidAt:'',notes:''};openModal(projectModal,'narrow')},
 'edit-project'(b){const p=proj(b.dataset.id);if(!p)return;ui.draft={client:'',value:'',rate:'',paidAt:'',notes:'',...p,status:p.status||'andamento'};openModal(projectModal,'narrow')},
 'save-project'(){const d=ui.draft;if(!String(d.name||'').trim()){toastWarn('Dê um nome ao projeto.');const n=$('#d-name');if(n)n.focus();return}
  const nn=v=>v===''||v==null||!isFinite(+v)?'':Math.max(0,+v),old=proj(d.id);
  const o={id:d.id,name:String(d.name).trim(),client:String(d.client||'').trim(),status:PST[d.status]?d.status:'andamento',deadline:d.deadline||'',value:nn(d.value),rate:nn(d.rate),paidAt:d.paidAt||'',notes:d.notes||''};
  o.doneAt=o.status==='entregue'?((old&&old.doneAt)||today()):'';if(o.paidAt&&!(old&&old.paidAt===o.paidAt))o.paid=projValue({...o,id:o.id});else if(old&&old.paid&&o.paidAt)o.paid=old.paid;
  if(old)Object.assign(old,o);else D.core.projects.push(o);touch('core');closeModal()},
 async 'del-project'(b){const p=proj(b.dataset.id);if(!p)return;if(!await ask({title:`Excluir “${p.name||'projeto sem nome'}”?`,body:'<p>As tarefas e as horas ligadas a ele continuam guardadas, só que sem projeto.</p>',ok:'Excluir projeto',cancel:'Manter'}))return;
  D.core.projects=D.core.projects.filter(x=>x!==p);D.core.steps.forEach(s=>{if(s.project===p.id)s.project=''});D.work.entries.forEach(e=>{if(e.project===p.id){e.project='';touch('work')}});if(ui.wf&&ui.wf.v===p.id)ui.wf=null;touch('core');closeModal()}});
// Abre a janela de cadastro com um rascunho; nada é criado antes de salvar.
const FIN_LIST={income:'incomes',bill:'bills',recv:'recv',card:'cards',debt:'debts',invest:'invest'};
function finDraft(k,o,isNew){const m=ui.finMonth,d={_k:k,_new:isNew,...JSON.parse(JSON.stringify(o))};
 if(k==='bill'){d.freq=d.freq||'mensal';d.cat=d.cat||'Moradia';d.month=String(d.month||+m.slice(5,7));d.since=(d.since||'').slice(0,7);d.until=(d.until||'').slice(0,7);d.amtNow=d.amt&&d.amt[m]!=null?d.amt[m]:'';d.shared=d.shared!==false}
 if(k==='income'){d.freq=d.freq||'mensal';d.kind=d.kind||'salario';d.month=String(d.month||12)}
 if(k==='invest')d.kind=d.kind||'objetivo';
 if(k==='debt')d.status=d.status||'emdia';
 if(k==='tx'){d.sign=d.amount>0?'+':'-';d.amount=d.amount!=null&&d.amount!==''?Math.abs(+d.amount):'';d.pay=d.card?'c:'+d.card:'conta';d.acc=d.acc||'pf';d.cat=d.cat||'Outros';d.payCard=d.payCard&&byId(D.fin.cards,d.payCard)?d.payCard:'';d.payInv=d.payInv||(d.date?d.date.slice(0,7):'')}
 ui.draft=d;openModal(finModal,'narrow')}
const intIn=(v,a,b)=>{if(v===''||v==null)return'';const n=Math.round(+v);return isFinite(n)&&n>=a&&n<=b?n:NaN};
// Uma edição estorna somente o efeito que o lançamento teve no saldo da conta.
// Importações e marcações automáticas não geram outro débito.
function currentMark(item,key){
 return (item.markEpochs?.[key]||'')===(D.fin.balanceEpoch||'')
}
function stampMark(item,key){
 item.markEpochs=item.markEpochs||{};
 item.markEpochs[key]=D.fin.balanceEpoch||''
}
function paidCardsBalance(){
 return f2(sum(D.fin.cards.map(card=>markedBalance('card',card))))
}
function reconcileCards(previous){
 moveBalance(curM(),f2(paidCardsBalance()-previous),'Fatura ajustada.')
}
function markedBalance(kind,item){
 if(!item)return 0;
 if(kind==='recv')return item.got===true&&currentMark(item,'recv')?(+item.amount||0):0;
 if(!['income','bill','debt','card'].includes(kind))return 0;
 const marks=kind==='income'?item.got:item.paid;
 return f2(sum(Object.entries(marks||{}).map(([month,flag])=>{
  if(flag!==true||month<curM()||!currentMark(item,month))return 0;
  if(kind==='card')return -invoiceTotal(item,month).v;
  if(kind==='debt')return -(+item.payment||0);
  if(!activeIn(item,month))return 0;
  return (kind==='income'?1:-1)*amtIn(item,month)
 })))
}
function balanceImpact(x){
 if(!x||isPJ(x)||x.card)return 0;
 if(x.balanceEpoch!==undefined&&x.balanceEpoch!==(D.fin.balanceEpoch||''))return 0;
 const applied=x.balanceApplied??(x.manual&&x.date.slice(0,7)>=curM()&&!D.fin.balanceEpoch);
 return applied?+x.amount||0:0
}
function reconcileTx(old,x){
 const before=balanceImpact(old);
 if(x){
  const current=x.balanceEpoch===undefined?!D.fin.balanceEpoch:x.balanceEpoch===(D.fin.balanceEpoch||'');
  if(x.manual&&current&&(old.date!==x.date||old.acc!==x.acc||old.card!==x.card))
   x.balanceApplied=!isPJ(x)&&!x.card&&x.date.slice(0,7)>=curM();
 }
 const delta=f2(balanceImpact(x)-before);
 if(delta)moveBalance(curM(),delta,'Saldo ajustado.');
 const link=linkedPay(old);
 if(!link)return;
 const card=byId(D.fin.cards,old.payCard);
 if(card.paid?.[old.payInv]==='x'&&!allTx().some(t=>linkedPay(t)&&t.payCard===old.payCard&&t.payInv===old.payInv)){
  delete card.paid[old.payInv];touch('fin')
 }
}
function finSave(){const d=ui.draft,k=d._k,F=D.fin,m=ui.finMonth,cm=curM();const bad=t=>{toastWarn(t);return false};
 const money=(f,req,lbl)=>{const v=moneyVal(d[f]);if(v===''||v==null){if(req)return bad(`Informe ${lbl}.`),NaN;return''}if(isNaN(v))return bad(`${lbl[0].toUpperCase()+lbl.slice(1)}: use números, por exemplo 1.250,50.`),NaN;if(v<0)return bad(`${lbl[0].toUpperCase()+lbl.slice(1)} não pode ser negativo.`),NaN;return f2(v)};
 const name=String(d.name||'').trim();
 if(k==='tx'){const priorCards=paidCardsBalance(),v=money('amount',true,'o valor');if(isNaN(v))return;if(!v)return bad('O valor precisa ser maior que zero.');if(!d.date)return bad('Escolha a data.');const desc=String(d.desc||'').trim()||(d.sign==='+'?'Entrada':'Gasto');
  const card=/^c:/.test(d.pay||'')?d.pay.slice(2):'',cc=card&&byId(F.cards,card),amount=d.sign==='+'?v:-v;
  // Pagamento de fatura vinculado a um cartão e a uma fatura (só para lançamentos da conta).
  const link=!card&&d.cat==='Pagamento de fatura'&&d.payCard&&byId(F.cards,d.payCard)?{payCard:d.payCard,payInv:/^\d{4}-\d{2}$/.test(d.payInv||'')?d.payInv:d.date.slice(0,7)}:null;
  const setLink=x=>{if(link){Object.assign(x,link);const c=byId(F.cards,link.payCard);c.paid=c.paid||{};if(!c.paid[link.payInv])c.paid[link.payInv]='x';touch('fin')}else{delete x.payCard;delete x.payInv}};
  if(!d._new){const x=allTx().find(t=>t.id===d.id);if(!x)return closeModal();const prior={...x},oldK='tx-'+x.date.slice(0,4);Object.assign(x,{desc,amount,cat:d.cat,acc:d.acc==='pj'?'pj':undefined});setLink(x);if(card){const moved=card!==x.card||d.date!==x.date||!x.inv;x.card=card;if(cc&&moved)x.inv=addMonths(invMonthOf(cc,d.date),x.inst&&+x.inst.n>1?Math.round(+x.inst.n)-1:0)}else{delete x.card;delete x.inv}
   if(x.date!==d.date){x.date=d.date;const nk='tx-'+d.date.slice(0,4);if(nk!==oldK){D[oldK].items=D[oldK].items.filter(t=>t!==x);(D[nk]=D[nk]||{items:[]}).items.push(x);touch(nk)}}touch(oldK);_txv++;reconcileTx(prior,x);reconcileCards(priorCards);closeModal();return}
  const n=card?clamp(Math.round(+d.parts||1),1,48):1,each=f2(amount/n),last=f2(amount-each*(n-1));
  for(let i=0;i<n;i++){const dk='tx-'+d.date.slice(0,4);(D[dk]=D[dk]||{items:[]});const x={id:uid(),date:d.date,desc:n>1?`${desc} (parcela ${i+1} de ${n})`:desc,amount:i===n-1?last:each,cat:d.cat,manual:true,balanceApplied:!card&&d.date.slice(0,7)>=cm&&d.acc!=='pj',balanceEpoch:F.balanceEpoch||''};if(d.acc==='pj')x.acc='pj';if(card){x.card=card;x.inv=addMonths(cc?invMonthOf(cc,d.date):addMonths(d.date.slice(0,7),1),i);if(n>1)x.inst={n:i+1,of:n}}else setLink(x);D[dk].items.push(x);touch(dk)}
  _txv++;reconcileCards(priorCards);if(!card&&d.date.slice(0,7)>=cm&&d.acc!=='pj')moveBalance(cm,amount,d.sign==='+'?'Entrada lançada.':'Gasto lançado.');else toastOk(n>1?`Compra lançada em ${n} parcelas de ${brl(Math.abs(each))}.`:'Lançamento salvo.');closeModal();return}
 if(!name&&k!=='invest')return bad('Dê um nome.');
 const o=k==='invest'?{name:name||(d.kind==='reserva'?'Reserva de emergência':'Objetivo')}:{name};
 if(k==='income'){const v=money('amount',true,'o valor');if(isNaN(v))return;const day=intIn(d.day,1,31);if(Number.isNaN(day))return bad('O dia precisa ser de 1 a 31.');
  Object.assign(o,{kind:d.kind,amount:v,day,freq:d.freq,who:String(d.who||'').trim()});if(d.freq==='anual'){o.month=clamp(+d.month||12,1,12);o.parts=intIn(d.parts,1,12)||1}}
 if(k==='bill'){const v=money('amount',true,'o valor');if(isNaN(v))return;const day=intIn(d.day,1,31);if(Number.isNaN(day))return bad('O dia do vencimento precisa ser de 1 a 31.');
  Object.assign(o,{amount:v,day,cat:d.cat,freq:d.freq,shared:d.shared!==false});
  if(d.freq==='anual'){o.month=clamp(+d.month||1,1,12);o.parts=intIn(d.parts,1,12)||1;o.since='';o.until=''}else{o.since=d.since||cm;o.until=d.until||'';if(o.until&&o.until<o.since)return bad('O mês de término vem antes do início.')}
  if(!d._new&&d.freq!=='anual'){const now=money('amtNow',false,'o valor do mês');if(Number.isNaN(now))return;o.amt={...(d.amt||{})};if(now===''||now===v)delete o.amt[m];else o.amt[m]=now}}
 if(k==='recv'){const v=money('amount',true,'o valor');if(isNaN(v))return;Object.assign(o,{amount:v,date:d.date||'',maybe:!!d.maybe})}
 if(k==='card'){const cl=intIn(d.closeDay,1,31),du=intIn(d.dueDay,1,31);if(Number.isNaN(cl)||Number.isNaN(du))return bad('Os dias precisam ser de 1 a 31.');if(!du)return bad('Informe o dia de vencimento da fatura.');const mx=money('max',false,'o limite');if(Number.isNaN(mx))return;Object.assign(o,{closeDay:cl,dueDay:du,max:mx})}
 if(k==='debt'){const b=money('balance',true,'o saldo devedor');if(isNaN(b))return;const r=money('rate',false,'os juros');if(Number.isNaN(r))return;if(r!==''&&r>30)return bad('Juros acima de 30% ao mês parecem engano. Confira a taxa ao mês.');const p=money('payment',false,'a parcela');if(Number.isNaN(p))return;const lf=intIn(d.left,0,600),du=intIn(d.dueDay,1,31);if(Number.isNaN(lf)||Number.isNaN(du))return bad('Confira as parcelas restantes e o dia de pagamento.');
  Object.assign(o,{creditor:String(d.creditor||'').trim(),balance:b,rate:r,payment:p,left:lf,dueDay:du,status:d.status,since:d.since||cm});if(d._new)o.hist=[]}
 if(k==='invest'){const sv=money('saved',false,'o valor guardado');if(Number.isNaN(sv))return;const mo=money('monthly',false,'o aporte');if(Number.isNaN(mo))return;Object.assign(o,{kind:d.kind,saved:sv||0,monthly:mo,by:d.by||''});
  if(d.kind==='reserva'){const mm=intIn(d.months,1,60);if(Number.isNaN(mm))return bad('Use de 1 a 60 meses.');o.months=mm;o.target=''}else{const tg=money('target',false,'o valor do objetivo');if(Number.isNaN(tg))return;o.target=tg;o.months=''}}
 const list=F[FIN_LIST[k]];let it=byId(list,d.id);
 if(it){
  const before=markedBalance(k,it);
  Object.assign(it,o);
  moveBalance(cm,f2(markedBalance(k,it)-before),'Saldo ajustado.')
 }else{it={id:d.id||uid(),...o};list.push(it)}
 if(k==='income'&&d._new&&it.freq!=='anual'&&+it.day&&+it.day<+today().slice(8)&&m===cm){it.got={[cm]:'auto'};toastWarn(`Como o dia ${it.day} já passou, considerei ${it.name} de ${mLong(cm)} como recebido. Se ainda não caiu, desmarque.`)}
 if(k==='bill'&&d._new&&it.freq!=='anual'&&+it.day&&+it.day<+today().slice(8)&&m===cm&&(!it.since||it.since<=cm)){it.paid={[cm]:'auto'};toastWarn(`Como o dia ${it.day} já passou, considerei ${it.name} de ${mLong(cm)} como paga. Se ainda não pagou, desmarque.`)}
 touch('fin');_txv++;closeModal()}
Object.assign(ACT,{
 'fin-new'(b){const k=b.dataset.k,m=ui.finMonth,o={id:uid()};if(k==='bill'){o.freq=b.dataset.freq||'mensal';o.since=m>curM()?m:curM()}if(k==='invest')o.kind=b.dataset.kind||'objetivo';if(k==='invest'&&o.kind==='reserva')o.months=6;if(k==='tx'){o.date=m===curM()?today():m+'-01';o.cat='Outros'}if(k==='recv')o.date='';finDraft(k,o,true)},
 'fin-edit-item'(b){const k=b.dataset.k,id=b.dataset.id,it=k==='tx'?allTx().find(x=>x.id===id):byId(D.fin[FIN_LIST[k]],id);if(it)finDraft(k,it,false)},
 'fin-save':finSave,
 async 'fin-del'(){const d=ui.draft,k=d._k;if(!await ask({title:'Excluir?',body:`<p>“${esc(d.name||d.desc||'item')}” sai da Vida financeira. ${k==='debt'?'O histórico de pagamentos dela também sai.':''}</p>`,ok:'Excluir',cancel:'Manter'}))return;
  if(k==='tx'){const x=allTx().find(t=>t.id===d.id);if(x){const priorCards=paidCardsBalance(),dk='tx-'+x.date.slice(0,4);D[dk].items=D[dk].items.filter(t=>t!==x);touch(dk);_txv++;reconcileTx(x,null);reconcileCards(priorCards)}}else{moveBalance(curM(),-markedBalance(k,byId(D.fin[FIN_LIST[k]],d.id)),'Saldo ajustado.');D.fin[FIN_LIST[k]]=D.fin[FIN_LIST[k]].filter(x=>x.id!==d.id);touch('fin')}closeModal()},
 'fin-flag'(b){const F=D.fin,k=b.dataset.k;F[k]=!F[k];touch('fin');render()},
 'fin-split'(b){D.fin.splitMode=b.dataset.v;touch('fin');render()},
 'fin-dorder'(b){D.fin.debtOrder=b.dataset.v;touch('fin');render()},
 'fin-acc'(b){ui.finAcc=b.dataset.v;ui.txAll=false;render()},
 'fin-cal'(){ui.finCal=!ui.finCal;render()},
 'fin-month'(b){ui.txAll=false;const d=+b.dataset.d;ui.finMonth=d===0?curM():addMonths(ui.finMonth,d);ui.year=+ui.finMonth.slice(0,4);render()},
 'fin-inc'(b){const i=byId(D.fin.incomes,b.dataset.id),m=ui.finMonth;if(!i)return;i.got=i.got||{};const was=i.got[m];i.got[m]=!was;if(!was)stampMark(i,m);touch('fin');const v=was&&(was!==true||!currentMark(i,m))?0:amtIn(i,m);moveBalance(m,i.got[m]?v:-v,i.got[m]?`${i.name||'Renda'} recebido.`:'Recebimento desmarcado.');render()},
 'fin-recv'(b){const r=byId(D.fin.recv,b.dataset.id);if(!r)return;const was=r.got;r.got=!r.got;if(!was)stampMark(r,'recv');touch('fin');if(!was||was===true&&currentMark(r,'recv'))moveBalance(curM(),r.got?+r.amount||0:-(+r.amount||0),r.got?`${r.name||'Valor'} recebido.`:'Recebimento desmarcado.');render()},
 'fin-pay'(b){const m=ui.finMonth,src=b.dataset.src,F=D.fin,it=byId(src==='bill'?F.bills:src==='card'?F.cards:F.debts,b.dataset.id);if(!it)return;
  const row=monthBills(m).find(x=>x.src===src&&x.id===it.id),v=row?row.amount:0;it.paid=it.paid||{};const was=it.paid[m],now=!was;it.paid[m]=now;if(now)stampMark(it,m);it.paidDates=it.paidDates||{};if(now)it.paidDates[m]=m===curM()?today():undefined;else delete it.paidDates[m];
  if(src==='debt'){it.hist=it.hist||[];if(now){const before=+it.balance||0,jur=f2(before*(+it.rate||0)/100),after=Math.max(0,f2(before-Math.max(0,(+it.payment||0)-jur)));it.balance=after;it.left=Math.max(0,(+it.left||0)-1);it.hist.push({m,before,after});if(after<=0.009||(+it.left===0&&after<1))it.status='quitada'}
   else{const h=it.hist.findIndex(x=>x.m===m);if(h>-1){it.balance=it.hist[h].before;it.hist.splice(h,1)}it.left=(+it.left||0)+1;if(it.status==='quitada')it.status='emdia'}}
  touch('fin');if(now||was===true&&currentMark(it,m))moveBalance(m,now?-v:v,now?`${row?row.name:'Conta'} paga.`:'Pagamento desmarcado.');else render();if(src==='debt'&&now&&it.status==='quitada')toastOk(`Dívida “${it.name}” quitada.`);render()},
 'fin-aporte'(b){const i=byId(D.fin.invest,b.dataset.id);if(!i)return;i.done=i.done||{};const m=ui.finMonth,prev=i.done[m];let v;
  if(prev){v=typeof prev==='number'?prev:(+i.monthly||0);i.saved=Math.max(0,f2((+i.saved||0)-v));i.done[m]=false;touch('fin');if(currentMark(i,m))moveBalance(m,v,'Aporte desmarcado.')}
  else{v=+i.monthly||0;if(!v){toastWarn('Defina o aporte por mês deste objetivo.');finDraft('invest',i,false);return}i.saved=f2((+i.saved||0)+v);i.done[m]=v;stampMark(i,m);i.doneDates=i.doneDates||{};i.doneDates[m]=m===curM()?today():undefined;touch('fin');moveBalance(m,-v,`Aporte de ${brl(v)} registrado.`)}render()},
 'fin-prolabore'(b){finDraft('income',{id:uid(),name:'Pró-labore',kind:'prolabore',amount:+b.dataset.v,day:5,freq:'mensal'},true)},
 'fin-limits'(){const L=(D.fin.budget||{}).limits||{},d={};BILL_CATS.forEach(c=>{d['l_'+c]=+L[c]>0?+L[c]:''});ui.draft=d;openModal(limitsModal,'narrow')},
 'fin-save-limits'(){const L={};for(const c of BILL_CATS){const v=moneyVal(ui.draft['l_'+c]);if(v==='')continue;if(isNaN(v)||v<0){toastWarn(`Limite de ${c}: use números, por exemplo 600 ou 1.250,50.`);return}if(v>0)L[c]=f2(v)}D.fin.budget={...(D.fin.budget||{}),limits:L};touch('fin');closeModal()},
 'fin-cost'(){ui.draft={cost:+D.fin.costOverride>0?+D.fin.costOverride:''};openModal(costModal,'narrow')},
 'fin-save-cost'(){const v=moneyVal(ui.draft.cost);if(v!==''&&(isNaN(v)||v<0)){toastWarn('Use números, por exemplo 3.200.');return}D.fin.costOverride=v===''?'':f2(v);touch('fin');closeModal()},
 'imp-kind'(b){const I=ui.imp;I.kind=b.dataset.v;if(I.kind==='fatura'){I.card=I.card||(D.fin.cards[0]||{}).id||'__new';impInv()}drawModal()},
 'imp-acc'(b){ui.imp.acc=b.dataset.v;drawModal()},
 'imp-dup-all'(b){const I=ui.imp,st=classifyImport(I);I.dupSkip=b.dataset.v==='off'?st.map((x,i)=>x==='maybe'?i:-1).filter(i=>i>=0):[];drawModal()},
 'imp-step'(b){const I=ui.imp;if(!I)return;I.step=Math.max(0,(+I.step||0)+(+b.dataset.d||0));drawModal();const m=$('.modal');if(m)m.scrollTop=0},
 'do-import':doImport});
function impInv(){const I=ui.imp,last=I.rows.map(r=>r.date).sort().pop(),c=byId(D.fin.cards,I.card);I.inv=c&&last?invMonthOf(c,last):last?addMonths(last.slice(0,7),1):curM()}
function doImport(){const I=ui.imp,card=I.kind==='fatura',k=card?-1:1,F=D.fin;let n=0,last='',net=0,cid='';
 if(card){const inv=($('#imp-inv')||{}).value||I.inv;if(!/^\d{4}-\d\d$/.test(inv||'')){toastWarn('Escolha o mês em que a fatura vence.');return}I.inv=inv;
  if(I.card==='__new'||!byId(F.cards,I.card)){const nm=(($('#imp-cardname')||{}).value||I.cardName||'').trim()||'Cartão';const c={id:uid(),name:nm,closeDay:'',dueDay:'',max:''};F.cards.push(c);touch('fin');cid=c.id}else cid=I.card}
 const importedRows=[],st=classifyImport({...I,card:card?cid:I.card}),pays=new Map(importPayments(I,st).filter(x=>!(I.unchecked||[]).includes(x.token)).map(x=>[x.i,x]));let linked=0;
 I.rows.forEach((r,i)=>{if(!willImport(I,st,i))return;const amount=f2(r.amount*k);
  const dk='tx-'+r.date.slice(0,4);if(!D[dk])D[dk]={items:[]};const it={id:uid(),date:r.date,desc:r.desc,amount,cat:guessCat(r.desc,amount)};if(r.fitid)it.fitid=r.fitid;if(I.acct)it.acct=I.acct;
  if(card){it.card=cid;it.inv=I.inv;const ins=parseInst(r.desc,true);if(ins)it.inst=ins}else{if(I.acc==='pj')it.acc='pj';const p=pays.get(i);if(p){it.cat='Pagamento de fatura';it.payCard=p.card.id;it.payInv=p.inv;p.card.paid=p.card.paid||{};if(!p.card.paid[p.inv])p.card.paid[p.inv]='x';linked++;touch('fin')}}
  it.balanceApplied=!card&&!isPJ(it)&&!!$('#imp-bal')?.checked;it.balanceEpoch=F.balanceEpoch||'';D[dk].items.push(it);importedRows.push(r);touch(dk);n++;net+=amount;if(r.date>last)last=r.date});
 const M=card?null:importMatches(importedRows,I.acc);if(M){for(const k of ['bills','inc','recv'])M[k]=M[k].filter(x=>!(I.unchecked||[]).includes(x.token))}let marks=linked;if(M){M.bills.forEach(x=>{x.o.paid=x.o.paid||{};x.o.paid[x.m]='x';marks++});M.inc.forEach(x=>{x.o.got=x.o.got||{};x.o.got[x.m]='x';marks++});M.recv.forEach(x=>{x.o.got='x';marks++});if(marks)touch('fin')}
 const addBal=!card&&(I.acc||'pf')==='pf'&&($('#imp-bal')||{}).checked;if(addBal&&n){F.balance=f2((+F.balance||0)+net);F.balanceAt=today();touch('fin')}
 _txv++;if(card&&I.inv){ui.finMonth=I.inv}else if(last){ui.finMonth=last.slice(0,7)}ui.year=+ui.finMonth.slice(0,4);ui.imp=null;closeModal();
 toast(n?`${plu(n,'lançamento importado','lançamentos importados')}${marks?`, ${plu(marks,'item marcado','itens marcados')} como pago ou recebido`:''}${addBal?`. Saldo em conta: ${brl(F.balance)}`:''}.`:'Todos os lançamentos desse arquivo já estavam no painel.',null,n?'ok':'info')}
Object.assign(ACT,{'al-more'(b){ui.alMore=ui.alMore||{};ui.alMore[b.dataset.p]=!ui.alMore[b.dataset.p];render()}});
Object.assign(ACT,{
 skip(){const h=$('#main h1')||$('#main');if(h){h.setAttribute('tabindex','-1');h.focus()}},
});
// A lista do horário abre para baixo; se a janela for baixa e faltar espaço embaixo, abre para cima ou encolhe.
const fitPop=()=>{
 const p=$('.tpop');if(!p)return;
 const seg=p.parentElement.getBoundingClientRect(),edge=8;
 const below=innerHeight-seg.bottom-6-edge,above=seg.top-6-edge;
 const up=below<Math.min(p.scrollHeight,180)&&above>below;
 p.classList.toggle('up',up);
 p.style.maxHeight=Math.max(0,Math.min(236,up?above:below))+'px';
 const half=p.offsetWidth/2,center=(seg.left+seg.right)/2,viewport=document.documentElement.clientWidth;
 p.style.setProperty('--tpop-shift',(clamp(center,edge+half,viewport-edge-half)-center)+'px')
};
window.addEventListener('resize',fitPop);
const focusOpt=()=>{fitPop();const o=$('.tpop .opt.on')||$('.tpop .opt.hint')||$('.tpop .opt');if(!o)return;const l=o.parentElement;l.scrollTop=o.offsetTop-l.clientHeight/2+o.offsetHeight/2;o.focus({preventScroll:true})};
// Só fecha a janela pelo fundo escuro quando o clique começa e termina nele. Arrastar para selecionar um texto
// e soltar o mouse fora da janela não fecha mais nada.
let pressAt=null;document.addEventListener('pointerdown',e=>{pressAt=e.target},true);
document.addEventListener('click',e=>{
 {const g=e.target.closest&&e.target.closest('[data-goto]');if(g){ui.goto=g.dataset.goto;if(ui.goto==='health-sleep-card'){ui.year=curYear();ui.healthDate=null}}}
 if(ui.seg&&!(e.target.closest&&e.target.closest('[data-tf]'))){ui.seg=null;const b0=e.target.closest&&e.target.closest('[data-act]');if(!b0)renderSoon()}
 if(e.target.dataset&&e.target.dataset.overlay&&modalFn){if(pressAt===e.target){if(modalFn===habitIconModal)backToHabit();else if(ui.cs)closeCoverSearch();else dismissForm()}return}
 const b=e.target.closest('[data-act]');if(!b||b.disabled)return;const fn=ACT[b.dataset.act];if(!fn)return;
 if(POP.has(b.dataset.act))ui.pop={act:b.dataset.act,sig:sig(b),h:b.dataset.h};else if(b.tagName==='BUTTON'){const sg=sig(b),same=[...document.querySelectorAll(`button[data-act="${b.dataset.act}"]`)].filter(x=>sig(x)===sg);ui.tap={act:b.dataset.act,sig:sg,i:same.indexOf(b)}}
 if(!['theme','retry-load','choose-folder','retry-save'].includes(b.dataset.act)&&!READY())return;
 if(b.classList?.contains('pv-alert-row'))e.preventDefault();
 fn(b,e)});
boot();
})();
