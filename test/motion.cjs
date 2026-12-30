// Fluxo real do renderer, com partição em memória e dados fictícios.
const { app, BrowserWindow } = require('electron');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'pv-motion-')));
app.disableHardwareAcceleration();

async function run() {
  const win = new BrowserWindow({
    width: 1320, height: 950, show: false, frame: false,
    webPreferences: { partition: 'pv-motion', offscreen: true, backgroundThrottling: false }
  });
  const wc = win.webContents;
  const js = code => wc.executeJavaScript(code);
  const errors = [];
  wc.on('console-message', e => { if (e.level === 'error') errors.push(e.message); });
  let iteration=0;
  const load = () => win.loadFile(path.join(__dirname, '../app/index.html'), {hash:'visao-geral',query:{test:String(iteration++)}});
  await load();
  wc.debugger.attach('1.3');
  const setMotion = reduce => wc.debugger.sendCommand('Emulation.setEmulatedMedia',
    {features:[{name:'prefers-reduced-motion', value:reduce ? 'reduce' : 'no-preference'}]});
  const check = '.div-row [data-act=toggle-habit][data-h=treino]';
  const step = '.book-now [data-act=num-step]:last-child';
  const back = '.book-now [data-act=num-step]:first-child';
  const previous = '.hoje-controls [data-act=day][data-d="-1"]';
  const click = selector => js(`document.querySelector(${JSON.stringify(selector)}).click()`);
  const view = selector => js(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({block:"center",behavior:"instant"})`);
  const read = () => js(`(() => {
    const q = sel => document.querySelector(sel);
    const meters = [...document.querySelectorAll('[data-motion]')];
    const flow = q('number-flow');
    return {
      visible: document.visibilityState, theme: document.documentElement.dataset.theme,
      width: innerWidth, font: getComputedStyle(document.documentElement).fontSize,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      count: Number(q('.pv-rp-t [data-count]')?.dataset.count),
      page: Number(q('.book-now [data-count]')?.textContent),
      flows: document.querySelectorAll('number-flow').length,
      hidden: flow?.getAttribute('aria-hidden'), spin: flow?.shadowRoot.getAnimations().length,
      meters: meters.filter(el => el.getAnimations().length).map(el => el.dataset.motion.split(':')[0])
    };
  })()`);
  // A mudança na quantidade de algarismos ou a inclusão do ponto de milhar não pode invadir “Pág.”.
  async function checkBoundary(selector, expected) {
    const snapshot = await js(`(() => {
      document.querySelector(${JSON.stringify(selector)}).click();
      const slot = document.querySelector('.book-now [data-count]');
      const prefix = document.createRange();
      prefix.selectNodeContents(slot.previousSibling);
      return [slot.textContent, !!slot.querySelector('number-flow'),
        slot.getBoundingClientRect().left >= prefix.getBoundingClientRect().right - 0.5];
    })()`);
    assert.deepEqual(snapshot,[expected.toLocaleString('pt-BR'),false,true]);
  }
  for (const width of [1320,320]) for (const theme of ['light','dark']) for (const reduce of [false,true]) {
    const data = {
      core: {settings:{theme}, habits:[
        {id:'treino', name:'Treino', type:'check', pillar:'saude', per:'dia'},
        {id:'paginas', name:'Páginas lidas', type:'num', pillar:'leituras', per:'dia', goal:4, unit:'pág.'}
      ]},
      lib:{current:'b',books:[{id:'b', title:'Teste de leitura', page:98, pages:240, status:'lendo'},
        {id:'c', title:'Outro livro', page:104, pages:160, status:'lendo'},
        {id:'d', title:'Coletânea', page:999, pages:1200, status:'lendo'}]}
    };
    win.setContentSize(width,950);
    await setMotion(reduce);
    if (iteration > 1) await load(); // Finaliza o pagehide do caso anterior antes de semear o próximo.
    await js(`localStorage.clear();const docs=${JSON.stringify(data)};
      localStorage.setItem('pv:keys',JSON.stringify(Object.keys(docs)));
      for (const [key,val] of Object.entries(docs)) localStorage.setItem('pv:'+key,JSON.stringify(val))`);
    await load();
    await js(`document.documentElement.style.fontSize='${width===320?'200%':'100%'}';document.fonts.ready.then(()=>true)`);
    await wait(230);
    const initial = await read();
    assert.equal(initial.width,width);
    assert.equal(initial.font,width===320?'32px':'16px');
    assert.equal(initial.theme,theme,JSON.stringify({initial,errors}));
    assert.equal(initial.count,0);
    assert.equal(initial.page,98);
    assert.equal(initial.flows,0);
    assert.deepEqual(initial.meters,[]);
    if (width===320) await view(check);
    await click(check);
    const tick = await read();
    assert.equal(tick.count,1);
    assert.equal(tick.overflow,0);
    assert.equal(tick.flows>0,!reduce,JSON.stringify(tick));
    if (width>320) assert.equal(tick.meters.includes('anel'),!reduce);
    if (!reduce) assert.ok(tick.spin && tick.hidden==='true');
    await click(check);
    await wait(400);
    const undone = await read();
    assert.equal(undone.count,0);
    assert.equal(undone.flows,0);
    assert.deepEqual(undone.meters,[]);
    await view(step);
    await click(step);
    const page = await read();
    assert.equal(page.page,99);
    assert.equal(page.flows>0,!reduce,JSON.stringify(page));
    assert.equal(page.meters.includes('livro'),!reduce);
    await checkBoundary(step,100);
    await checkBoundary(back,99);
    await checkBoundary(step,100);
    await click(step);
    await wait(430);
    const settled = await read();
    assert.equal(settled.page,101);
    assert.equal(settled.overflow,0);
    assert.equal(settled.flows,0);
    assert.deepEqual(settled.meters,[]);
    await click(step);
    await setMotion(true);
    await wait(70);
    const stopped = await read();
    assert.equal(stopped.page,102);
    assert.equal(stopped.flows,0);
    assert.deepEqual(stopped.meters,[]);
    await setMotion(reduce);
    await click(previous);
    const day = await read();
    assert.equal(day.flows,0);
    assert.deepEqual(day.meters,[]);
    await js("location.hash='leituras'");
    await wait(220);
    await view(step);
    const onEntry = await read();
    assert.equal(onEntry.page,102);
    assert.equal(onEntry.flows,0);
    await js(`document.querySelector(${JSON.stringify(step)}).focus({preventScroll:true})`);
    const enter = { key:'Enter', code:'Enter', windowsVirtualKeyCode:13 };
    await wc.debugger.sendCommand('Input.dispatchKeyEvent',{...enter,type:'keyDown',text:'\r'});
    await wc.debugger.sendCommand('Input.dispatchKeyEvent',{...enter,type:'keyUp'});
    await wait(75);
    const fromKeyboard = await read();
    assert.equal(fromKeyboard.page,103);
    assert.equal(fromKeyboard.flows>0,!reduce,JSON.stringify(fromKeyboard));
    assert.equal(await js(`document.activeElement.matches(${JSON.stringify(step)})`),true);
    await click('.reading-switcher [data-act=set-current][data-id=c]');
    const other = await read();
    assert.equal(other.page,104);
    assert.equal(other.flows,0);
    assert.deepEqual(other.meters,[]);
    assert.equal(other.overflow,0);
    await click('.reading-switcher [data-act=set-current][data-id=d]');
    await view(step);
    await checkBoundary(step,1000);
    await checkBoundary(back,999);
    assert.deepEqual(errors,[]);
    console.log('OK',width,initial.font,theme,reduce?'reduzido':'normal');
  }
  // Dez hábitos concluídos. O resumo pode perder uma linha ao desfazer o primeiro.
  win.setContentSize(320,860);
  const send = (method,params) => wc.debugger.sendCommand(method,params);
  await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
  for (const theme of ['light','dark']) for (const reduce of [false,true]) {
    await setMotion(reduce);
    await load();
    await js(`(() => {
      localStorage.clear();
      const habits = Array.from({length:10},(_,i)=>({
        id:'toque'+i,name:'Hábito '+(i+1),type:'check',pillar:'saude',per:'dia'
      }));
      const date = new Date().toLocaleDateString('sv-SE');
      const log = 'log-'+date.slice(0,4);
      localStorage.setItem('pv:keys',JSON.stringify(['core',log]));
      localStorage.setItem('pv:core',JSON.stringify({settings:{theme:'${theme}'},habits}));
      const h = Object.fromEntries(habits.map(item=>[item.id,true]));
      localStorage.setItem('pv:'+log,JSON.stringify({days:{[date]:{h}}}));
    })()`);
    await load();
    await js("document.documentElement.style.fontSize='200%';document.fonts.ready.then(()=>true)");
    await wait(220);
    const sel = '.div-clean [data-h=toque0]';
    await view(sel);
    const pos = () => js(`(() => {
      const r=document.querySelector('${sel}').getBoundingClientRect();
      return {x:r.x+r.width/2,y:r.y+r.height/2};
    })()`);
    const point = await pos();
    assert.equal((await read()).count,10);
    for (const expected of [9,10]) {
      await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
      await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      await wait(390);
      const after = await pos();
      assert.ok(Math.abs(after.y-point.y)<=1 && Math.abs(after.x-point.x)<=1,JSON.stringify({point,after}));
      assert.equal((await read()).count,expected);
    }
    assert.deepEqual(errors,[]);
    console.log('OK toque repetido',theme,reduce?'reduzido':'normal');
  }
  win.destroy();
}
app.whenReady().then(run).then(() => app.quit(), error => { console.error(error); app.exit(1); });
