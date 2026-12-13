import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const cases=[
 {name:'Mundo Kids',url:'https://lucasjanoca.github.io/Mundo-Kids/',fn:'MundoKidsHumanCheck',form:'checkoutForm',action:'mundo_kids_order'},
 {name:'Estetica Automotiva',url:'https://lucasjanoca.github.io/gestao-estetica-automotiva/',fn:'DetailnowHumanCheck',form:'cloudLogin',action:'detailnow_login'},
 {name:'Rass Studio',url:'https://rass.infotech-io.com.br/',fn:'RassHumanCheck',form:'bookingForm',arg:'appointment',action:'rass_appointment'},
 {name:'Rass Studio orcamento',url:'https://rass.infotech-io.com.br/',fn:'RassHumanCheck',form:'quoteForm',arg:'quote',action:'rass_quote'},
 {name:'Convite Raquel',url:'https://raquel-25-convite.lucas-janoca.workers.dev/',fn:'RaquelHumanCheck',form:'rsvpForm',arg:'rsvp',action:'raquel_rsvp'},
 {name:'Convite Raquel ADM',url:'https://raquel-25-convite.lucas-janoca.workers.dev/',fn:'RaquelHumanCheck',form:'loginForm',arg:'login',action:'raquel_login'}
];
const browser=await chromium.launch({headless:true});
let failures=0;
try{
 for(const c of cases){
  const context=await browser.newContext({serviceWorkers:'block'});
  // Read-only browser checks: never send writes, credentials or customer data.
  await context.route('**/*',route=>['GET','HEAD','OPTIONS'].includes(route.request().method())?route.continue():route.abort());
  const page=await context.newPage();
  try {
   const response=await page.goto(c.url,{waitUntil:'domcontentloaded',timeout:30000});
   assert.ok(response?.ok(),'page unavailable');
   await page.waitForFunction(fn=>typeof window[fn]==='function',c.fn,{timeout:15000});
   await page.locator('#'+c.form).waitFor({state:'attached',timeout:15000});
   // Simulate widget callback in this browser only. Never call the live API with a mock token.
   const result=await page.evaluate(async c=>{
     let rendered=false,removed=false,action=null;
     const prev=window.turnstile;
     window.turnstile={render(host,opts){rendered=host.isConnected;action=opts.action;queueMicrotask(()=>opts.callback('audit-mock-not-valid-in-production'));return 'test-widget';},remove(){removed=true;}};
     try{
      const fn=window[c.fn];const arg=c.fn==='DetailnowHumanCheck'?document.getElementById(c.form):c.arg;
      const token=await fn(arg);
      return {rendered,removed,action,tokenOK:token==='audit-mock-not-valid-in-production'};
     } finally {window.turnstile=prev;}
   },c);
   assert.deepEqual(result,{rendered:true,removed:true,action:c.action,tokenOK:true});
   console.log('PASS: '+c.name+' — browser form and simulated widget callback');
  } catch(e){failures++;console.error('FAIL: '+c.name+' — '+String(e.message).slice(0,300));}
  finally{await context.close();}
 }
}finally{await browser.close();}
assert.equal(failures,0);
