'use strict';
// Cálculos comuns ao Hoje, à estante, às metas e ao celular. Sem acesso ao DOM ou ao armazenamento.
window.createReadingRules = function({today,normTxt,f2}) {
function atLastPage(b){return +b.pages>0&&+b.page>=+b.pages}
function finishReading(b,date,lib){
 if(b.status!=='lendo'||!atLastPage(b))return false;
 b.page=+b.pages;
 b.status='lido';
 if(!b.end){b.end=date;b.autoEnd=date}
 if(lib.current===b.id)lib.current='';
 return true
}

function readingCredits(day,total,legacyBook){
 let remaining=Math.max(0,total);
 const pa=day?.pa,credits=[];
 const entries=Array.isArray(pa?.credits)?pa.credits:pa?[pa]:pa===undefined&&legacyBook?[{book:legacyBook.id,n:remaining}]:[];
 for(const entry of entries){
  const n=Math.min(remaining,Math.max(0,Number(entry?.n)||0));
  if(!n)continue;
  credits.push({book:typeof entry.book==='string'?entry.book:null,n});
  remaining=f2(remaining-n)
 }
 if(remaining>0)credits.push({book:null,n:remaining});
 return credits
}
function addReadingCredit(credits,book,n){
 if(n<=0)return;
 const last=credits.at(-1);
 if(last?.book===book)last.n=f2(last.n+n);else credits.push({book,n})
}
function saveReadingCredits(day,credits){
 const last=credits.findLast(entry=>entry.book);
 day.pa=last&&credits.length>1?{...last,credits}:last||null
}
function removeReadingCredits(credits,amount,book,undo){
 let removed=0;
 for(let i=credits.length-1;i>=0&&amount>0;i--){
  const entry=credits[i];if(book!==undefined&&entry.book!==book)continue;
  const n=Math.min(amount,entry.n);entry.n=f2(entry.n-n);
  if(!entry.n)credits.splice(i,1);
  if(undo&&entry.book)undo(entry.book,n);
  removed=f2(removed+n);amount=f2(amount-n)
 }
 return removed
}

const readingIdentity=b=>JSON.stringify([normTxt(b.title||'').trim(),normTxt(b.author||'').trim(),b.end]);

function readingKey(b){return normTxt(b.title||'').trim()?readingIdentity(b):b.id}
function uniqueReadings(books,inRange,until=today()){
 const unique=new Map();
 for(const b of books){
  if(b.status!=='lido'||typeof b.end!=='string'||!b.end||!inRange(b.end)||b.end>until)continue;
  // Prefere o cadastro com paginação quando a mesma leitura foi registrada duas vezes.
  const key=readingKey(b),previous=unique.get(key);
  if(!previous||(!(previous.pages>0)&&b.pages>0))unique.set(key,b)
 }
 return [...unique.values()]
}
function readingYear(books,y,t=today(),docs={},current=null){
 const finished=uniqueReadings(books,()=>true,t);
 const completed=finished.filter(b=>b.end.slice(0,4)===y);
 // O diário determina o ano dos registros, mesmo quando a leitura atravessa dezembro.
 const canonical=new Map(finished.map(b=>[readingKey(b),b.id]));
 const ids=new Map(books.filter(b=>b.status==='lido').map(b=>[b.id,canonical.get(readingKey(b))]));
 const tracked=new Map();
 let pages=0;
 for(const [key,log] of Object.entries(docs)){
  if(!/^log-\d{4}$/.test(key))continue;
  for(const [date,day] of Object.entries(log.days||{})){
   if(date>t||!(day?.h?.paginas>0))continue;
   const year=date.slice(0,4);
   for(const {book,n} of readingCredits(day,+day.h.paginas,date===t?current:null)){
    if(year===y)pages+=n;
    if(!book)continue;
    const id=ids.get(book)||book,prev=tracked.get(id);
    tracked.set(id,{n:(prev?.n||0)+n,first:prev?.first<year?prev.first:year})
   }
  }
 }
 // Somar apenas a parte que não está no diário (inclusive livros cadastrados depois).
 for(const b of [...finished,...books.filter(b=>b.status==='lendo')]){
  const log=tracked.get(b.id);
  const progress=b.status==='lido'?(+b.pages||+b.page||0):(+b.page||0);
  const origin=String(b.start||b.progressYear||log?.first||b.end||t).slice(0,4);
  if(origin===y)pages+=Math.max(0,progress-(log?.n||0))
 }
 pages=f2(pages);
 const months=y===t.slice(0,4)?+t.slice(5,7):12;
 return {completed,pages,monthly:completed.length/months}
}

return Object.freeze({atLastPage,finishReading,readingCredits,addReadingCredit,saveReadingCredits,removeReadingCredits,readingIdentity,uniqueReadings,readingYear});
};
