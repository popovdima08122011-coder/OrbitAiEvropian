/* ORBIS — переходник для GitHub Pages.
   Даёт странице те же функции, что были на claude.ai:
   - user / db / room — через Firebase (если вписан в firebase-config.js) или локально в браузере;
   - mcp "Parallel Search" — поиск для бота через Википедию (факты) и Stack Overflow (код), без ключей. */
(function(){
'use strict';
const CFG=window.ORBIS_CONFIG||{};
let resolveApi;const ready=new Promise(r=>{resolveApi=r});
window.claude={use:n=>ready.then(api=>api[n]||null)};
const TAB=Math.random().toString(36).slice(2,10)+Date.now().toString(36);
const rid=()=>Math.random().toString(36).slice(2,12)+Date.now().toString(36).slice(-4);
const LS={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const clone=o=>o===undefined?undefined:JSON.parse(JSON.stringify(o));

/* ---------------- поиск для бота ---------------- */
const cyr=s=>/[а-яё]/i.test(s||'');
async function getJSON(url){const r=await fetch(url);if(!r.ok)throw new Error('HTTP '+r.status);return r.json()}
async function wikiSearch(qs,obj){
  const all=(qs||[]).join(' ')+' '+(obj||'');const lang=cyr(all)?'ru':'en';const api='https://'+lang+'.wikipedia.org/w/api.php?format=json&origin=*&';
  let titles=[];
  for(const q of qs||[]){if(!q)continue;const s=await getJSON(api+'action=query&list=search&srlimit=4&srsearch='+encodeURIComponent(q));
    titles=(s.query&&s.query.search||[]).map(x=>x.title);if(titles.length)break}
  titles=titles.slice(0,3);
  const pages=await Promise.all(titles.map(t=>getJSON(api+'action=query&prop=extracts&explaintext=1&exsectionformat=plain&redirects=1&titles='+encodeURIComponent(t)).catch(()=>null)));
  const out=[];
  pages.forEach((p,i)=>{if(!p||!p.query)return;const pg=Object.values(p.query.pages||{})[0];if(!pg||!pg.extract)return;
    const text=pg.extract.split(/\n(?:Примечания|Литература|Ссылки|См\. также|References|External links|See also|Notes|Further reading)\n/)[0].slice(0,9000);
    out.push({url:'https://'+lang+'.wikipedia.org/wiki/'+encodeURIComponent((pg.title||titles[i]).replace(/ /g,'_')),title:pg.title||titles[i],excerpts:[text]})});
  return out}
function htmlToText(h){const d=document.createElement('textarea');
  const withCode=String(h||'').replace(/<pre[^>]*>\s*<code[^>]*>([\s\S]*?)<\/code>\s*<\/pre>/gi,(m,c)=>'\n```\n'+c.replace(/<[^>]+>/g,'')+'\n```\n').replace(/<br\s*\/?>/gi,'\n').replace(/<\/p>/gi,'\n').replace(/<[^>]+>/g,'');
  d.innerHTML=withCode;return d.value}
async function stackSearch(qs){
  let q=String((qs&&qs[0])||'').replace(/пример кода|code example/gi,' ').replace(/\s+/g,' ').trim();if(!q)return [];
  const sites=cyr(q)?['ru.stackoverflow','stackoverflow']:['stackoverflow'];const out=[];
  for(const site of sites){
    const s=await getJSON('https://api.stackexchange.com/2.3/search/advanced?order=desc&sort=relevance&pagesize=6&site='+site+'&q='+encodeURIComponent(q));
    const items=(s.items||[]).filter(x=>x.answer_count>0).slice(0,5);if(!items.length)continue;
    const ids=items.map(x=>x.question_id).join(';');const title=Object.fromEntries(items.map(x=>[x.question_id,htmlToText(x.title)]));
    const a=await getJSON('https://api.stackexchange.com/2.3/questions/'+ids+'/answers?order=desc&sort=votes&pagesize=10&filter=withbody&site='+site);
    const host=site==='ru.stackoverflow'?'ru.stackoverflow.com':'stackoverflow.com';
    for(const x of a.items||[])out.push({url:'https://'+host+'/a/'+x.answer_id,title:title[x.question_id]||host,excerpts:[htmlToText(x.body)]});
    if(out.length)break}
  return out}
const mcp={
  async callTool(server,tool,input){
    if(tool!=='web_search')throw {code:'not_in_manifest',message:'Инструмент недоступен'};
    const obj=String(input&&input.objective||''),qs=(input&&input.search_queries)||[];
    try{const results=/^Рабочий пример кода/.test(obj)?await stackSearch(qs):await wikiSearch(qs,obj);return {content:[],payload:{results}}}
    catch(e){throw {code:'server_unavailable',message:String(e&&e.message||e)}}},
  async listTools(){return {servers:[{server:'Parallel Search',authStatus:'connected',tools:[{name:'web_search',description:'Википедия и Stack Overflow'}]}]}}};

/* ---------------- локальный режим (без Firebase) ---------------- */
function localApi(){
  let uid=LS.get('orbis.uid',null);if(!uid){uid='u'+rid();LS.set('orbis.uid',uid)}
  const store=LS.get('orbis.db',{}),subs=new Set(),segs=p=>p.split('/').filter(Boolean);
  const save=()=>LS.set('orbis.db',store),notify=()=>{for(const f of [...subs])try{f()}catch(e){}};
  const meta={fromCache:false,hasPendingWrites:false};
  const snapDoc=p=>({id:segs(p).pop(),exists:store[p]!==undefined,data:()=>clone(store[p]),metadata:meta});
  const cmp=(a,op,b)=>op==='=='?a===b:op==='!='?a!==b:op==='<'?a<b:op==='<='?a<=b:op==='>'?a>b:op==='>='?a>=b:op==='in'?(b||[]).includes(a):op==='not-in'?!(b||[]).includes(a):op==='array-contains'?Array.isArray(a)&&a.includes(b):false;
  function run(q){const n=segs(q.path).length;let docs=Object.keys(store).filter(k=>k.startsWith(q.path+'/')&&segs(k).length===n+1).map(snapDoc);
    for(const [f,op,v] of q.where)docs=docs.filter(d=>cmp((d.data()||{})[f],op,v));
    if(q.order){const [f,dir]=q.order;docs=docs.filter(d=>(d.data()||{})[f]!==undefined).sort((a,b)=>{const x=a.data()[f],y=b.data()[f];return (x>y?1:x<y?-1:0)*(dir==='desc'?-1:1)})}else docs.sort((a,b)=>a.id<b.id?-1:1);
    if(q.lim)docs=docs.slice(0,q.lim);return {docs,size:docs.length,empty:!docs.length,metadata:meta,docChanges:()=>[]}}
  function merge(a,b){for(const k in b){const v=b[k];if(v&&typeof v==='object'&&!Array.isArray(v)&&a[k]&&typeof a[k]==='object'&&!Array.isArray(a[k]))merge(a[k],v);else a[k]=v}return a}
  function docRef(path){return {id:segs(path).pop(),path,
    get:async()=>snapDoc(path),
    set:async d=>{store[path]=clone(d);save();notify()},
    update:async d=>{if(store[path]===undefined)throw {code:'invalid_argument',message:'Документа нет'};merge(store[path],clone(d));save();notify()},
    delete:async()=>{delete store[path];save();notify()},
    acquire:async()=>({acquired:true}),
    onSnapshot(next){const f=()=>next(snapDoc(path));subs.add(f);setTimeout(f,0);return()=>subs.delete(f)},
    collection:p=>colRef(path+'/'+p)}}
  function query(q){return {where:(f,op,v)=>query({...q,where:[...q.where,[f,op,v]]}),orderBy:(f,dir)=>query({...q,order:[f,dir||'asc']}),limit:n=>query({...q,lim:n}),
    get:async()=>run(q),onSnapshot(next){const f=()=>next(run(q));subs.add(f);setTimeout(f,0);return()=>subs.delete(f)}}}
  function colRef(path){return {...query({path,where:[],order:null,lim:0}),path,doc:id=>docRef(path+'/'+(id||rid())),add:async d=>{const r=docRef(path+'/'+rid());await r.set(d);return r}}}
  addEventListener('storage',e=>{if(e.key==='orbis.db'){const fresh=LS.get('orbis.db',{});for(const k of Object.keys(store))delete store[k];Object.assign(store,fresh);notify()}});
  const user={id:async()=>uid,me:async()=>({id:uid}),isOwner:async()=>true,canEdit:async()=>true,can:async()=>true,profiles:async()=>({}),search:async()=>[]};
  return {user,db:{doc:docRef,collection:colRef},room:null,mcp,mode:'local',uid};
}

/* ---------------- Firebase (общие онлайн и память для всех) ---------------- */
async function firebaseApi(fc){
  const B='https://www.gstatic.com/firebasejs/10.12.2/';
  const [appM,authM,fs]=await Promise.all([import(B+'firebase-app.js'),import(B+'firebase-auth.js'),import(B+'firebase-firestore.js')]);
  const app=appM.initializeApp(fc),auth=authM.getAuth(app),fdb=fs.getFirestore(app);
  const uid=await new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('Firebase не ответил')),15000);
    authM.onAuthStateChanged(auth,u=>{if(u){clearTimeout(t);res(u.uid)}});authM.signInAnonymously(auth).catch(e=>{clearTimeout(t);rej(e)})});
  const owners=(CFG.owners||[]).map(String),owner=owners.includes(uid);
  const md=m=>({fromCache:!!(m&&m.fromCache),hasPendingWrites:!!(m&&m.hasPendingWrites)});
  const wrapDoc=s=>({id:s.id,exists:s.exists(),data:()=>s.exists()?s.data():undefined,metadata:md(s.metadata)});
  const wrapQ=s=>{const docs=s.docs.map(wrapDoc);return {docs,size:docs.length,empty:!docs.length,metadata:md(s.metadata),docChanges:()=>s.docChanges().map(c=>({type:c.type,doc:wrapDoc(c.doc),oldIndex:c.oldIndex,newIndex:c.newIndex}))}};
  const err=e=>e&&e.code==='invalid_argument'?e:{code:e&&e.code==='permission-denied'?'invalid_argument':e&&e.code==='resource-exhausted'?'quota_exceeded':'unavailable',message:String(e&&e.message||e)};
  function docRef(path){const r=fs.doc(fdb,path);return {id:r.id,path,
    get:async()=>{try{return wrapDoc(await fs.getDoc(r))}catch(e){throw err(e)}},
    set:async d=>{try{await fs.setDoc(r,d)}catch(e){throw err(e)}},
    update:async d=>{try{const s=await fs.getDoc(r);if(!s.exists())throw {code:'invalid_argument',message:'Документа нет'};await fs.setDoc(r,d,{merge:true})}catch(e){throw err(e)}},
    delete:async()=>{try{await fs.deleteDoc(r)}catch(e){throw err(e)}},
    acquire:async()=>({acquired:true}),
    onSnapshot:(n,er)=>fs.onSnapshot(r,s=>n(wrapDoc(s)),e=>er&&er(err(e))),
    collection:p=>colRef(path+'/'+p)}}
  function query(path,cons){const build=()=>fs.query(fs.collection(fdb,path),...cons);return {
    where:(f,op,v)=>query(path,[...cons,fs.where(f,op,v)]),orderBy:(f,d)=>query(path,[...cons,fs.orderBy(f,d||'asc')]),limit:n=>query(path,[...cons,fs.limit(n)]),
    get:async()=>{try{return wrapQ(await fs.getDocs(build()))}catch(e){throw err(e)}},
    onSnapshot:(n,er)=>fs.onSnapshot(build(),s=>n(wrapQ(s)),e=>er&&er(err(e)))}}
  function colRef(path){const newPath=()=>fs.doc(fs.collection(fdb,path)).path;return {...query(path,[]),path,doc:id=>docRef(id?path+'/'+id:newPath()),add:async d=>{const r=docRef(newPath());await r.set(d);return r}}}
  /* комната: кто сейчас на сайте + сигналы */
  function makeRoom(){
    const mine={};let peersArr=Object.freeze([]),last=new Map(),raw=[],lastWrite=0,pend=null;const handlers=new Set(),conn=new Set(),ev={};
    const pref=fs.doc(fdb,'presence/'+TAB);
    const write=()=>{lastWrite=Date.now();fs.setDoc(pref,{p:mine,uid,ts:Date.now()}).catch(()=>{})};
    const schedule=()=>{if(pend)return;pend=setTimeout(()=>{pend=null;write()},Math.max(0,1200-(Date.now()-lastWrite)))};
    setInterval(write,25000);write();
    addEventListener('pagehide',()=>{fs.deleteDoc(pref).catch(()=>{})});
    function recompute(){const now=Date.now(),list=[];
      for(const d of raw){if(now-(d.ts||0)>70000&&d.id!==TAB)continue;
        list.push(Object.freeze({peer:d.id,by:d.uid||null,isMe:d.uid===uid,sameTab:d.id===TAB,kind:'viewer',guest:false,presence:Object.freeze(d.id===TAB?{...mine}:(d.p||{})),updatedAt:d.ts||now}))}
      if(!list.some(p=>p.sameTab))list.push(Object.freeze({peer:TAB,by:uid,isMe:true,sameTab:true,kind:'viewer',guest:false,presence:Object.freeze({...mine}),updatedAt:now}));
      const m=new Map(list.map(p=>[p.peer,p]));
      const joined=list.filter(p=>!last.has(p.peer)),left=[...last.values()].filter(p=>!m.has(p.peer)),updated=list.filter(p=>last.has(p.peer)&&last.get(p.peer).updatedAt!==p.updatedAt);
      last=m;peersArr=Object.freeze(list);if(joined.length||left.length||updated.length)for(const h of handlers)h({peers:peersArr,joined,left,updated})}
    fs.onSnapshot(fs.collection(fdb,'presence'),s=>{raw=s.docs.map(d=>({id:d.id,...d.data()}));recompute()},()=>{});
    setInterval(recompute,20000);
    const t0=Date.now();
    fs.onSnapshot(fs.query(fs.collection(fdb,'events'),fs.orderBy('ts','desc'),fs.limit(15)),s=>{s.docChanges().forEach(c=>{if(c.type!=='added')return;const x=c.doc.data();if(!x||(x.ts||0)<t0)return;
      for(const h of ev[x.topic]||[])h({topic:x.topic,data:x.data,peer:x.peer,by:x.uid||null,isMe:x.uid===uid,sameTab:x.peer===TAB,kind:'viewer',guest:false})})},()=>{});
    addEventListener('online',()=>conn.forEach(h=>h(true)));addEventListener('offline',()=>conn.forEach(h=>h(false)));
    return {
      presence:async patch=>{for(const k in patch){if(patch[k]===null)delete mine[k];else mine[k]=patch[k]}schedule();recompute()},
      peers:()=>peersArr,
      onPeers:h=>{handlers.add(h);setTimeout(()=>h({peers:peersArr,joined:peersArr,left:[],updated:[]}),0);return()=>handlers.delete(h)},
      emit:async(topic,data)=>{await fs.addDoc(fs.collection(fdb,'events'),{topic,data:data===undefined?null:data,uid,peer:TAB,ts:Date.now()})},
      on:(topic,h)=>{(ev[topic]||(ev[topic]=[])).push(h);return()=>{ev[topic]=(ev[topic]||[]).filter(x=>x!==h)}},
      connected:()=>navigator.onLine,
      onConnection:h=>{conn.add(h);setTimeout(()=>h(navigator.onLine),0);return()=>conn.delete(h)}}}
  const user={id:async()=>uid,me:async()=>({id:uid}),isOwner:async()=>owner,canEdit:async()=>owner,can:async()=>true,profiles:async()=>({}),search:async()=>[]};
  return {user,db:{doc:docRef,collection:colRef},room:makeRoom(),mcp,mode:'firebase',uid};
}

/* ---------------- запуск ---------------- */
function banner(text){const d=document.createElement('div');d.textContent=text;
  d.style.cssText='position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:99;max-width:92vw;padding:12px 18px;border-radius:16px;background:#fff;color:#111;font:14px/1.4 system-ui,sans-serif;box-shadow:0 10px 30px #0006;user-select:all';
  (document.body||document.documentElement).append(d);return d}
(async()=>{
  let api;
  const fc=CFG.firebase;
  if(fc&&fc.apiKey&&fc.projectId){try{api=await firebaseApi(fc)}catch(e){console.warn('ORBIS: Firebase не подключился, работаю локально',e);api=localApi();
    addEventListener('DOMContentLoaded',()=>banner('Firebase не подключился — сайт работает локально. Проверь firebase-config.js и включи Anonymous вход.'))}}
  else api=localApi();
  window.ORBIS_MODE=api.mode;
  resolveApi(api);
  if(/[?&]id(=|&|$)/.test(location.search)){const show=()=>banner('Твой ID: '+api.uid+' — впиши его в owners в firebase-config.js и в firestore.rules');document.body?show():addEventListener('DOMContentLoaded',show)}
})();
})();
