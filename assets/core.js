(function core(){
'use strict';
const progressKey='gcm-elite-v2';
const empty=()=>({version:2, marks:{},notes:{}, favorites:{}, reviews:{}, attempts:[], exams:[], time:{}, active:null});
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
function validateState(s){
 if(!obj(s)||s.version!==2)throw Error('Versão de progresso incompatível.');
 for(const key of ['marks','notes','favorites','reviews','time'])if(!obj(s[key]))throw Error('Campo inválido: '+key);
 for(const [key,values] of Object.entries({marks:s.marks,notes:s.notes,favorites:s.favorites,reviews:s.reviews,time:s.time}))for(const [id,value] of Object.entries(values)){
  if(!/^[\w:.-]+$/.test(id)||['constructor','prototype','__proto__'].includes(id))throw Error('Identificador inválido.');
  const valid= key==='notes'?typeof value==='string':key==='time'?Number.isFinite(value)&&value>=0:key==='reviews'?obj(value)&&Number.isFinite(value.due)&&Number.isSafeInteger(value.count)&&value.count>=1&&Number.isFinite(value.interval)&&value.interval>=0:typeof value==='boolean';
  if(!valid)throw Error('Valor de progresso inválido: '+key);
 }
 if(!Array.isArray(s.attempts)||s.attempts.some(a=>!obj(a)||typeof a.id!=='string'||typeof a.q!=='string'||typeof a.topic!=='string'||typeof a.ok!=='boolean'||!Number.isFinite(a.at)))throw Error('Histórico de respostas inválido.');
 const validExam=x=>obj(x)&&typeof x.id==='string'&&Array.isArray(x.questions)&&x.questions.length>0&&x.questions.every(k=>typeof k==='string')&&obj(x.answers)&&Object.values(x.answers).every(o=>Number.isInteger(o)&&o>=0&&o<5)&&Number.isFinite(x.end)&&typeof x.mode==='string';
 if(!Array.isArray(s.exams)||s.exams.some(x=>!validExam(x)||!Number.isFinite(x.score)||!Number.isFinite(x.max))||(s.active!==null&&!validExam(s.active)))throw Error('Simulado inválido.');
 return s;
}
function read(){const raw=localStorage.getItem(progressKey);return raw?validateState(JSON.parse(raw)):empty()}
function change(f){const state=read();f(state);localStorage.setItem(progressKey,JSON.stringify(validateState(state)));return state}
const cache=new Map();
function json(path){if(!cache.has(path))cache.set(path,fetch(path).then(r=>{if(!r.ok)throw Error('Não foi possível carregar '+path+' ('+r.status+').');return r.json()}).catch(e=>{cache.delete(path);throw e}));return cache.get(path)}
function resources(kind,d){if(!d.resources?.[kind])return Promise.resolve([]);return json('data/'+kind+'/'+(d.group==='geral'?'general-':'specific-')+d.id+'.json')}
let model;
async function init(){if(model)return model;const [scope,walk]=await Promise.all([json('data/scope.json'),json('data/crosswalk.json')]);const topics=Object.create(null),disc=Object.fromEntries(scope.disciplines.map(d=>[d.id,d]));
 for(const d of scope.disciplines)for(const t of d.topics)topics[t.id]={...t,d};
 model={scope,topics,disc,blocks:walk.blocks};return model}
function rate(card,grade,now=Date.now()){return change(s=>{const previous=s.reviews[card]?.interval||0,day=86400000;const interval=grade===0?600000:grade===1?Math.max(day,previous*1.2):grade===2?Math.max(3*day,previous*2):Math.max(7*day,previous*3);s.reviews[card]={count:(s.reviews[card]?.count||0)+1,interval,due:now+interval,grade}})}
function weakest(events){const groups={};for(const a of events){const g=groups[a.topic]??={right:0,n:0};g.n++;g.right+=Number(a.ok)}return Object.entries(groups).sort((a,b)=>a[1].right/a[1].n-b[1].right/b[1].n||b[1].n-a[1].n)}
function shuffle(list){const a=[...list];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function draw(list,n,events){const latest=new Map(events.map(x=>[x.q,x.at]));return shuffle(list).sort((a,b)=>(latest.get(a.id)||0)-(latest.get(b.id)||0)).slice(0,n)}
function finishExam(current,lookup,model,now=Date.now()){
 let score=0,max=0,right=0;const events=[];
 for(const id of current.questions){const q=lookup.get(id);if(!q)throw Error('Questão indisponível: '+id);const w=current.mode==='oficial'?model.disc[q.disciplineId].weight:1;max+=w;const opt=current.answers[id];if(opt===undefined)continue;const ok=q.answer===opt;score+=ok?w:0;right+=Number(ok);events.push({id:current.id+':'+id,q:id,topic:q.topicId,opt,ok,at:now})}
 return {exam:{...current,finished:now,score,max,right},events}
}
window.EliteCore={progressKey,empty,validateState,read,change,json,resources,init,rate,weakest,draw,finishExam,shuffle};
})();
