(function vault(){
'use strict';
const core=window.EliteCore, lawsKey='gcmEliteLawsV2', legacyKey='gcm-elite-v1';
let database,openUrl;
function db(){if(!database)database=new Promise((resolve,reject)=>{const request=indexedDB.open('trilha-elite-documentos',1);request.onupgradeneeded=()=>request.result.createObjectStore('pdfs',{keyPath:'id'});request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)}).catch(e=>{database=null;throw e});return database}
async function transaction(mode,callback){const connection=await db();return new Promise((resolve,reject)=>{const tx=connection.transaction('pdfs',mode),s=tx.objectStore('pdfs');let request;try{request=callback(s,tx)}catch(e){tx.abort();reject(e);return}tx.oncomplete=()=>resolve(request?.result);tx.onerror=tx.onabort=()=>reject(tx.error||Error('Operação local interrompida.'))})}
const list=()=>transaction('readonly',s=>s.getAll());
const put=doc=>transaction('readwrite',s=>s.put(doc));
function release(){if(openUrl){URL.revokeObjectURL(openUrl);openUrl=null}}
function view(doc,page){release();openUrl=URL.createObjectURL(doc.blob);return openUrl+'#page='+Math.max(1,Number(page)||1)}
const toData=blob=>new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.onerror=()=>reject(r.error);r.readAsDataURL(blob)});
async function isPdf(blob){return (await blob.slice(0,1024).text()).includes('%PDF-')}
async function add(file,discipline){if(!file||!await isPdf(file))throw Error('Selecione um PDF válido.');return put({id:crypto.randomUUID(),name:file.name,discipline,blob:new Blob([file],{type:'application/pdf'}),bookmarks:[],note:'',page:1})}
function mergeRecords(a,b,key){const map=new Map(a.map(v=>[key(v),v]));for(const v of b)if(!map.has(key(v)))map.set(key(v),v);return [...map.values()]}
function mergeNotes(a,b){const out={...b};for(const [k,v] of Object.entries(a)){const other=b[k];out[k]=v&&other&&v!==other&&!v.includes('\n\n'+other)?v+'\n\n'+other:v||other||''}return out}
function mergeState(a,b){const s=core.empty();s.notes=mergeNotes(a.notes,b.notes);
 for(const k of ['marks','favorites']){s[k]={...b[k],...a[k]};for(const id of Object.keys(b[k]))if(b[k][id])s[k][id]=true}
 for(const [k,choose] of [['reviews',(x,y)=>x.count>=y.count?x:y],['time',Math.max]]){s[k]={...a[k]};for(const [id,val] of Object.entries(b[k]))s[k][id]=s[k][id]===undefined?val:choose(s[k][id],val)}
 s.attempts=mergeRecords(a.attempts,b.attempts,v=>v.id).sort((x,y)=>x.at-y.at);s.exams=mergeRecords(a.exams,b.exams,v=>v.id).sort((x,y)=>x.finished-y.finished);s.active=a.active||b.active;if(s.exams.some(e=>e.id===s.active?.id))s.active=null;return core.validateState(s)}
function mergeLegacy(a,b){return {...b,...a,done:{...b.done,...a.done,...Object.fromEntries(Object.entries(b.done).filter(([,v])=>v))},notes:mergeNotes(a.notes,b.notes),videos:{...b.videos,...a.videos},answers:mergeRecords(a.answers,b.answers,v=>v.date+'/'+v.id+'/'+v.ok).sort((x,y)=>Date.parse(x.date)-Date.parse(y.date)),trainingRecent:{...b.trainingRecent,...a.trainingRecent}}}
function safeObject(o){if(!o||typeof o!=='object'||Array.isArray(o))throw Error('Dados de legislação inválidos.');JSON.stringify(o,(k,v)=>{if(['constructor','prototype','__proto__'].includes(k))throw Error('Chave inválida.');return v});return o}
function mergeLaws(a,b){if(window.EliteLaws?.mergeBackup)return window.EliteLaws.mergeBackup(a,b);const merged={...b,...a};for(const [k,v] of Object.entries(b)){if(v&&typeof v==='object'&&!Array.isArray(v)&&a[k]&&typeof a[k]==='object'&&!Array.isArray(a[k]))merged[k]=mergeLaws(a[k],v);else if(Array.isArray(v)&&Array.isArray(a[k]))merged[k]=[...new Set([...a[k],...v])]}return merged}
async function snapshot(){const documents=[];for(const {blob,...d} of await list())documents.push({...d,bytes:await toData(blob)});return {format:'trilha-gcm-elite',version:2,exportedAt:new Date().toISOString(),progress:st,elite:core.read(),laws:JSON.parse(localStorage.getItem(lawsKey)||'{}'),documents}}
async function restore(data){
 if(!data||data.format!=='trilha-gcm-elite'||![1,2].includes(data.version))throw Error('Formato de backup incompatível.');
 const legacy=validateBackup({format:data.format,version:1,progress:data.progress});
 const incoming=data.version===2?core.validateState(data.elite):core.empty();
 const incomingLaws=data.version===2?safeObject(data.laws):{};
 if(window.EliteLaws?.validateBackup&&Object.keys(incomingLaws).length)window.EliteLaws.validateBackup(incomingLaws);
 const docs=[];if(data.version===2){if(!Array.isArray(data.documents))throw Error('Lista de documentos inválida.');for(const {bytes,...meta} of data.documents){if(typeof bytes!=='string'||typeof meta.id!=='string'||!meta.id||typeof meta.name!=='string'||typeof meta.note!=='string'||!Array.isArray(meta.bookmarks)||!meta.bookmarks.every(n=>Number.isInteger(n)&&n>0))throw Error('Metadados de PDF inválidos.');const binary=atob(bytes),array=Uint8Array.from(binary,c=>c.charCodeAt(0)),blob=new Blob([array],{type:'application/pdf'});if(!await isPdf(blob))throw Error('PDF inválido no backup.');docs.push({...meta,blob})}}
 const old=Object.fromEntries([legacyKey,core.progressKey,lawsKey].map(k=>[k,localStorage.getItem(k)]));
 const nextLegacy=mergeLegacy(JSON.parse(old[legacyKey]||JSON.stringify(st)),legacy);
 const values={[legacyKey]:nextLegacy,[core.progressKey]:mergeState(core.read(),incoming),[lawsKey]:mergeLaws(safeObject(JSON.parse(old[lawsKey]||'{}')),incomingLaws)};
 let wrote=false;
 const write=()=>{wrote=true;for(const [k,v] of Object.entries(values))localStorage.setItem(k,JSON.stringify(v))};
 try{if(docs.length){await transaction('readwrite',(s,tx)=>{let req=s.getAll();req.onsuccess=()=>{try{const existing=new Map(req.result.map(d=>[d.id,d]));for(const d of docs){const local=existing.get(d.id);s.put(local?{...d,...local,bookmarks:[...new Set([...local.bookmarks,...d.bookmarks])],note:mergeNotes({n:local.note},{n:d.note}).n}:d)}write()}catch(e){tx.abort()}}})}else write()}catch(e){if(wrote)for(const [k,v] of Object.entries(old))v===null?localStorage.removeItem(k):localStorage.setItem(k,v);throw e}
 st=nextLegacy;session=[];pos=0;score=0;selectedOption=null;activeTraining=null;
}
async function download(){const out=await snapshot(),url=URL.createObjectURL(new Blob([JSON.stringify(out)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='trilha-gcm-2-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
window.EliteVault={list,add,put,view,release,download,restore,snapshot,mergeState,remove:id=>transaction('readwrite',s=>s.delete(id))};
})();
