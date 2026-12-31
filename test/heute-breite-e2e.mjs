// „Heute“ → „Mehr für euch“ bleibt in der Bildschirmbreite (3.81.3), auch mit Geschenk-Radar kurz vor einem Anlass.
// Erfundene Namen, nichts geht nach außen. Aufruf: NODE_PATH=<Ordner mit playwright> node test/heute-breite-e2e.mjs   (APP_ROOT=<Ordner> prüft eine andere Fassung)
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = process.env.APP_ROOT || path.resolve(import.meta.dirname, '..'), HOST='http://localhost:8000';
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'};
const D2=fs.readFileSync(root+'/js/data2.js','utf8'); const zid=(D2.match(/id: "([^"]+)"[^}]*Fähre/)||[])[1];
const likes=['kochen','genuss','kaffee','reisen'];
const st={v:2,onboarded:true,sender:'Mia',receiver:'Ben',seenVersion:'9.9.9',statsOk:false,launches:5,forLikes:likes.slice(0,6),giftBudget:25,common:zid?{traumziele:{[zid]:'yes'}}:{},partner:{pair:'ABCDEF',token:'t',secret:'TESTSECRETTESTSECRETTEST12',role:'a',joined:true,confirmed:true},deviceId:'a'.repeat(32)};
const b=await chromium.launch(); let bad=0; console.log('Ziel',zid,'Vorlieben',st.forLikes.join());
for (const w of [320, 360, 390, 412]) {
 const c=await b.newContext({viewport:{width:w,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,serviceWorkers:'block',locale:'de-DE',timezoneId:'Europe/Berlin'});
 await c.clock.install({time:new Date('2026-12-30T23:20:00+01:00')});
 await c.addInitScript(s=>localStorage.setItem('luzifer.v2',JSON.stringify(s)),st);
 await c.route('**/*',r=>{const u=new URL(r.request().url()); if(u.origin!==HOST) return r.abort(); let p=u.pathname; if(p==='/')p='/index.html'; const f=path.join(root,p); return fs.existsSync(f)?r.fulfill({body:fs.readFileSync(f),contentType:MIME[path.extname(f)]||'application/octet-stream'}):r.fulfill({status:404,body:''});});
 const p=await c.newPage(); const err=[]; p.on('pageerror',e=>err.push(e.message)); await p.goto(HOST+'/'); await p.waitForFunction(()=>window.LZ&&window.LZP); 
 await p.evaluate(()=>{document.querySelector('#homeMore').open=true;window.LZP.renderGiftRadar()}); await p.waitForTimeout(700);
 const r=await p.evaluate(()=>{const W=innerWidth,o=[];document.querySelectorAll('#view-home *').forEach(e=>{const x=e.getBoundingClientRect(); if(x.width&&(x.left<-1||x.right>W+1)&&!e.closest('.tips'))o.push((e.id||e.className||e.tagName)+' '+Math.round(x.left)+'..'+Math.round(x.right))});const m=document.querySelector('#homeMore').getBoundingClientRect();const t=document.querySelector('#giftRadar');return{W,more:[Math.round(m.left),Math.round(m.right)],radar:t.className,txt:t.innerText.slice(0,160),n:o.length,o:o.slice(0,6)}});
 console.log(JSON.stringify(r),err.length?err:'keine JS-Fehler'); if(r.n)bad++;
 await c.close();
}
await b.close(); process.exit(bad?1:0);
