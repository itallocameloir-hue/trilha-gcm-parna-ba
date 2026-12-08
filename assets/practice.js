(function practice(){
'use strict';
const C=EliteCore;
let practiceScope='',chosenDisc='',chosenTopic='',difficulty='',filter='',round=null,index=0,lastChoice=null,examIndex=0,reviewId=null,ticker=null,lookup=new Map();
function ui(){return window.EliteUI}
async function bankFor(discId){const m=await C.init();const lists=await Promise.all(m.scope.disciplines.filter(d=>!discId||d.id===discId).map(d=>C.resources('questions',d)));const qs=lists.flat();for(const q of qs)lookup.set(q.id,q);return qs}
function caption(q){return [ui().model.topics[q.topicId]?.title,q.difficulty,'Autoral'].filter(Boolean).map(esc).join(' · ')}
function select(label,key,values,value){return `<label>${esc(label)} <select data-change="${key}">${values.map(([id,text])=>ui().opt(id,text,value)).join('')}</select></label>`}
function exp(q,n){return `<ol type="A">${q.options.map((o,i)=>`<li class="${i===q.answer?'ok':n===i?'bad':''}"><b>${esc(o)}</b> · ${esc(q.explanations[i])}</li>`).join('')}</ol><p>${esc(q.hint)}</p><p>${ui().ref(q.source,q.reference||'Referência')}</p>`}
function favorite(q,s){return ui().button('qFavorite',s.favorites[q.id]?'★ Favorita':'☆ Favoritar',q.id)}
function eligible(pool,s,scope){const latest=new Map(s.attempts.map(a=>[a.q,a]));return pool.filter(q=>(!(scope||chosenTopic)||q.topicId===(scope||chosenTopic))&&(!difficulty||q.difficulty===difficulty)&&(!filter||(filter==='unseen'?!latest.has(q.id):filter==='wrong'?latest.get(q.id)?.ok===false:s.favorites[q.id])))}
async function questions(t){
 const u=ui(),s=C.read(),scope=t?.id||'';
 if(scope!==practiceScope){round=null;practiceScope=scope;chosenTopic='';difficulty='';filter=''}
 if(round){if(index>=round.length){const n=round.filter(r=>r.ok).length;return `<h2>Resultado do treino</h2><p>${n} acertos em ${round.length} questões.</p>${u.button('qEnd','Voltar ao banco')}`}
 const q=lookup.get(round[index].id);if(!q){round=null;return questions(t)}
 return `<small>${index+1}/${round.length} · ${caption(q)}</small><h2>${esc(q.stem)}</h2>${q.options.map((o,i)=>`<button class="option" data-action="qAnswer" data-value="${i}" ${lastChoice===null?'':'disabled'}>${String.fromCharCode(65+i)} · ${esc(o)}</button>`).join('')}${favorite(q,s)} ${u.button('qEnd','Sair do treino')}${lastChoice===null?'':`<p class="${lastChoice===q.answer?'ok':'bad'}">${lastChoice===q.answer?'Resposta correta':'Gabarito · '+String.fromCharCode(65+q.answer)}</p>${exp(q,lastChoice)}${u.button('qNext',index+1===round.length?'Ver resultado':'Próxima questão','','primary')}`}`}
 const m=u.model,disc=t?.d.id||chosenDisc,ds=m.scope.disciplines.filter(d=>d.resources?.questions),pool=await bankFor(disc),choices=eligible(pool,s,scope);
 if(t&&!pool.some(q=>q.topicId===scope))return `<p>Este assunto ainda não tem treino autoral na versão publicada.</p>${u.button('route','Abrir banco de questões','Questões')}`;
 return `<h2>${t?'Treinar este assunto':'Banco de questões'}</h2><div class="row">${t?'':select('Disciplina','qDisc',[['','Todas'],...ds.map(d=>[d.id,d.title])],chosenDisc)+select('Assunto','qTopic',[['','Todos'],...ds.filter(d=>!disc||d.id===disc).flatMap(d=>d.topics.map(t=>[t.id,t.title]))],chosenTopic)}${select('Dificuldade','qDifficulty',[['','Todas'],...['fácil','média','difícil'].map(x=>[x,x])],difficulty)}${select('Histórico','qFilter',[['','Todos'],['unseen','Não respondidas'],['wrong','Última resposta errada'],['fav','Favoritas']],filter)}</div><p>${choices.length} questões disponíveis com esta seleção.</p>${choices.length?u.button('qStart','Iniciar treino de '+Math.min(6,choices.length)+' questões',scope,'primary'):''}`
}
async function errors(){const u=ui(),s=C.read();const last=new Map(s.attempts.map(a=>[a.q,a]));const misses=[...last.values()].filter(a=>!a.ok);if(!misses.length)return u.panel('Nenhum erro pendente no banco autoral.');await bankFor('');return u.panel(`${u.button('qErrors','Treinar erros','','primary')}${misses.map(a=>{const q=lookup.get(a.q);return q?`<details><summary>${esc(q.stem)}</summary>${exp(q,a.opt)}</details>`:''}).join('')}`)}
function history(s){const u=ui();return u.panel(`<h2>Histórico de simulados</h2>${s.exams.slice().reverse().map(e=>`<p>${new Date(e.finished).toLocaleDateString('pt-BR')} · ${e.right}/${e.questions.length} acertos · ${u.percent(e.score,e.max)} ${u.button('examReview','Rever correção',e.id)}</p>`).join('')||'Nenhuma tentativa concluída.'}`)}
async function exams(){
 const u=ui(),s=C.read();const current=s.active;
 if(current||reviewId)await bankFor('');
 if(reviewId){const e=s.exams.find(x=>x.id===reviewId);if(e)return u.panel(`<h2>Correção do simulado</h2><p>${e.right}/${e.questions.length} acertos · ${u.percent(e.score,e.max)}</p>${u.button('examClose','Voltar aos simulados')}${e.questions.map((id,i)=>{const q=lookup.get(id);if(!q)return '';const ans=e.answers[id];return `<details><summary>${i+1}. ${esc(q.stem)}</summary><p>Sua resposta · ${ans===undefined?'Em branco':String.fromCharCode(65+ans)}</p>${exp(q,ans)}</details>`}).join('')}`);reviewId=null}
 if(current){if(Date.now()>=current.end){await finish();return exams()}examIndex=Math.min(examIndex,current.questions.length-1);const q=lookup.get(current.questions[examIndex]);
 return u.panel(`<small>SIMULADO DE PRÁTICA · <span id="examClock" role="timer"></span></small><h2>${examIndex+1}. ${esc(q.stem)}</h2>${q.options.map((o,i)=>u.button('examAnswer',String.fromCharCode(65+i)+' · '+o,String(i),'option'+(current.answers[q.id]===i?' active':''))).join('')}<h3>Cartão-resposta</h3><div class="answer-grid">${current.questions.map((id,i)=>u.button('examPick',(i+1)+(current.answers[id]===undefined?'':' · '+String.fromCharCode(65+current.answers[id])),String(i),i===examIndex?'active':'')).join('')}</div><p>${u.button('examFinish','Entregar simulado','','primary')}</p>`)}
 const ds=u.model.scope.disciplines.filter(d=>d.resources?.questions);
 return u.panel(`<h2>Simulado de prática</h2><p>Escolha até 60 questões entre os conteúdos publicados. Cada acerto vale um ponto. A tentativa fica salva se você sair da página.</p><div class="row">${select('Disciplina','examDisc',[['','Todas'],...ds.map(d=>[d.id,d.title])],examDisc)}<label>Questões <input id="examSize" type="number" min="1" max="60" value="20"></label><label>Minutos <input id="examDuration" type="number" min="1" max="240" value="40"></label></div>${u.button('examStart','Começar simulado','','primary')}`)+history(s)
}
let examDisc='';
async function finish(){const s=C.read();if(!s.active)return;await bankFor('');const {exam,events}=C.finishExam(s.active,lookup,ui().model);C.change(state=>{if(state.active?.id!==exam.id)return;state.active=null;state.exams.push(exam);state.attempts.push(...events)});reviewId=exam.id;stopClock()}
function stopClock(){clearInterval(ticker);ticker=null}
function clock(){stopClock();const tick=()=>{const el=document.getElementById('examClock'),s=C.read();if(!el||!s.active)return stopClock();const sec=Math.max(0,Math.ceil((s.active.end-Date.now())/1000));el.textContent=Math.floor(sec/60)+'min '+String(sec%60).padStart(2,'0')+'s';if(!sec){stopClock();finish().then(()=>ui().refresh()).catch(e=>ui().notice(e.message))}};ticker=setInterval(tick,1000);tick()}
async function act(action,value){
 const u=ui(),s=C.read();
 if(action==='qStart'){const t=u.model.topics[value];const pool=eligible(await bankFor(t?.d.id||chosenDisc),s,value);round=C.draw(pool,6,s.attempts).map(q=>({id:q.id}));index=0;lastChoice=null}
 else if(action==='qAnswer'){if(!round||lastChoice!==null)return;const q=lookup.get(round[index].id),opt=Number(value);if(!Number.isInteger(opt)||!q.options[opt])return;const ok=opt===q.answer;C.change(d=>d.attempts.push({id:crypto.randomUUID(),q:q.id,topic:q.topicId,ok,opt,at:Date.now()}));lastChoice=opt;round[index].ok=ok}
 else if(action==='qNext'){if(lastChoice===null)return;index++;lastChoice=null}
 else if(action==='qEnd'){round=null;index=0;lastChoice=null}
 else if(action==='qFavorite')C.change(d=>{d.favorites[value]=!d.favorites[value]});
 else if(action==='qErrors'){round=null;chosenDisc='';chosenTopic='';practiceScope='';difficulty='';filter='wrong';u.navigate('Questões');return}
 else if(action==='examStart'){const n=Number(document.getElementById('examSize').value),minutes=Number(document.getElementById('examDuration').value);if(!Number.isInteger(n)||n<1||n>60||!Number.isInteger(minutes)||minutes<1||minutes>240)throw Error('Escolha de 1 a 60 questões e de 1 a 240 minutos.');const pool=await bankFor(examDisc);if(!pool.length)throw Error('Nenhuma questão disponível nesta disciplina.');const ids=C.draw(pool,n,s.attempts).map(q=>q.id);C.change(d=>{if(!d.active)d.active={id:crypto.randomUUID(),questions:ids,answers:{},end:Date.now()+minutes*60000,mode:'pratica'}});examIndex=0;reviewId=null}
 else if(action==='examPick')examIndex=Number(value);
 else if(action==='examAnswer'){if(!s.active)return;if(Date.now()>=s.active.end)await finish();else C.change(d=>{if(d.active?.id===s.active.id)d.active.answers[d.active.questions[examIndex]]=Number(value)})}
 else if(action==='examFinish'){if(!confirm('Entregar este simulado e ver a correção?'))return;await finish()}
 else if(action==='examReview'){reviewId=value;if(page!=='Simulado'){u.navigate('Simulado');return}}
 else if(action==='examClose')reviewId=null;
 else return;
 u.refresh()
}
function change(key,value){if(key==='qDisc'){chosenDisc=value;chosenTopic=''}else if(key==='qTopic')chosenTopic=value;else if(key==='qDifficulty')difficulty=value;else if(key==='qFilter')filter=value;else if(key==='examDisc')examDisc=value;else return;ui().refresh()}
window.ElitePractice={questions,errors,exams,history,act,change,clock,stopClock};
})();
