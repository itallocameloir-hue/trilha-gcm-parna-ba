(function ui(){
'use strict';
const C=EliteCore,V=EliteVault;
const menus=['Missão diária','Trilha de estudos','Cronograma','Revisões','Questões','Simulado','Caderno de erros','Desempenho','Lei seca','Meus PDFs','Fontes','Backup'];
const tabNames={video:'Videoaula',theory:'Estudo teórico',law:'Lei seca',questions:'Questões',map:'Mapa mental',cards:'Flashcards',notes:'Anotações'};
const discAlias={'Português':'port','RLM':'rlm','TIC':'tic','Regional':'regional','Municipal':'municipal','Trânsito':'transito','Administrativo':'administrativo','Constitucional':'constitucional','Penal':'penal','Direitos Humanos':'dh'};
const E=esc;
const opt=(value,label,selected)=>`<option value="${E(value)}"${value===selected?' selected':''}>${E(label)}</option>`;
const button=(action,label,value='',className='')=>`<button type="button" class="${E(className)}" data-action="${E(action)}" data-value="${E(value)}">${E(label)}</button>`;
const link=(action,label,value)=>button(action,label,value,'link');
const panel=html=>`<section class="panel">${html}</section>`;
const percent=(a,b)=>b?Math.round(100*a/b)+'%':'—';
const date=ms=>new Date(ms).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'});
const ref=(url,label)=>/^https?:\/\//i.test(url)?`<a href="${E(url)}" target="_blank" rel="noopener noreferrer">${E(label)}</a>`:E(label);
let generation=0,model,route={},selectedDisc='',pdfId='',flipped=null,cardPos=0,lastTick=Date.now(),currentTopic=null,trackedPage=null;
function timerTick(){const now=Date.now();if(!document.hidden&&currentTopic&&trackedPage===page){const elapsed=Math.min(now-lastTick,30000);if(elapsed>=1000){try{C.change(s=>{s.time[currentTopic]=(s.time[currentTopic]||0)+elapsed})}catch(e){notice(e.message)}}}lastTick=now}
setInterval(timerTick,30000);addEventListener('pagehide',timerTick);document.addEventListener('visibilitychange',()=>{if(document.hidden&&currentTopic){const elapsed=Math.min(Date.now()-lastTick,30000);if(elapsed>1000)C.change(s=>{s.time[currentTopic]=(s.time[currentTopic]||0)+elapsed})}lastTick=Date.now()});
function notice(msg){const target=document.getElementById('elite-notice');target.textContent=msg;target.hidden=false}
function refresh(){render()}
function navigate(n,r={}){timerTick();currentTopic=null;route=r;flipped=null;cardPos=0;page=n;const params=new URLSearchParams({p:n,...r});history.pushState(null,'','#'+params);render();window.scrollTo(0,0)}
function readRoute(){const params=Object.fromEntries(new URLSearchParams(location.hash.slice(1)));if(menus.includes(params.p)||params.p==='Assunto'){page=params.p;delete params.p;route=params}else{route={};page='Missão diária'}if(route.day&&/^\d+$/.test(route.day))idx=Math.max(0,Math.min(days.length-1,+route.day));render()}
window.addEventListener('popstate',readRoute);
const options=(id,m)=>m.scope.disciplines.map(d=>opt(d.id,d.title,id)).join('');
function title(n,subtitle=''){return `<header class="elite-title"><h1>${E(n)}</h1>${subtitle?`<p>${E(subtitle)}</p>`:''}</header>`}
function emptyText(t){return `<p class="muted">${E(t)}</p>`}
function topicBtns(ids,block=''){return ids.map(id=>{const t=model.topics[id];return t?button('topic',t.title,id+'|'+block,'topic-button'):''}).join('')}
function topicMarks(t,s){return Object.keys(s.marks).filter(k=>k.startsWith(t+':')&&s.marks[k]).length}
function dueCount(s){return Object.values(s.reviews).filter(v=>v.due<=Date.now()).length}
function recommendations(s){const ranked=C.weakest(s.attempts).filter(([k,v])=>model.topics[k]&&v.right<v.n);return ranked.slice(0,3).map(([k,v])=>`${link('topic',model.topics[k].title,k)} <small>${v.right}/${v.n} acertos</small>`).join(' · ')}
function daily(m,s){const d=days[idx];return title('Missão diária')+`<div class="day-toolbar">${button('prev','‹ Dia anterior')}<select aria-label="Dia do cronograma" data-change="day">${days.map((r,i)=>opt(String(i),r[0]+' · '+r[1],String(idx))).join('')}</select>${button('next','Dia seguinte ›')}</div><p>${E(d[2])} · ${E(d[9])}</p><div class="grid">`+[0,1].map(b=>{const k=idx+'-'+b,ts=m.blocks[k]||[];return panel(`<small>${b?'NOITE':'MANHÃ'} · 60 MIN</small><h2>${E(d[b?6:3])}</h2><p class="gold">${E(d[b?7:4])}</p><p>${E(d[b?8:5])}</p>${ts.length===1?button('topic','Abrir assunto',ts[0]+'|'+k,'primary'):`<details><summary>Escolher assunto (${ts.length})</summary>${topicBtns(ts,k)}</details>`}<label><input type="checkbox" data-change="block" value="${k}" ${st.done[k]?'checked':''}> Bloco concluído</label><details><summary>Anotações do bloco e aula cadastrada</summary><textarea data-input="legacyNote" data-key="${k}" placeholder="Anotações deste bloco">${E(st.notes[k]||'')}</textarea><div class="row"><input data-video-field="${k}" aria-label="Link da aula do bloco" placeholder="Link ou ID do YouTube" value="${E(st.videos[k]||'')}">${button('saveVideo','Salvar aula',k)}${st.videos[k]?button('removeVideo','Remover',k):''}</div></details>`)}).join('')+'</div>'+panel(`<h2>Revisão de hoje</h2><p>${dueCount(s)} flashcards vencidos.</p>${button('due','Abrir revisões')}${recommendations(s)?'<p>Retome pelos erros recentes · '+recommendations(s)+'</p>':''}`)}
function trail(s){const d=model.disc[selectedDisc]||model.scope.disciplines[0];return title('Trilha de estudos')+`<label>Disciplina <select data-change="discipline">${options(d.id,model)}</select></label>`+d.topics.map(t=>panel(`<h2>${E(t.title)}</h2><p>${E(t.scope)}</p><small>${topicMarks(t.id,s)} recursos concluídos</small> ${button('topic','Estudar assunto',t.id)}`)).join('')}
function schedule(){return title('Cronograma')+`<div class="panel table-scroll"><table><thead><tr><th>Data</th><th>Manhã</th><th>Noite</th></tr></thead><tbody>${days.map((r,i)=>`<tr><td>${button('day',r[0],String(i),'link')}</td>${[0,1].map(b=>`<td><strong>${E(r[b?6:3])}</strong><br>${link('block',r[b?7:4],i+'-'+b)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`}
async function study(t,s){
 const block=model.blocks[route.block]?.includes(t.id)?route.block:'';
 const applicable=['municipal','transito','administrativo','constitucional','penal','dh'].includes(t.d.id);
 const available={video:true,theory:t.d.resources?.lessons,law:applicable,questions:t.d.resources?.questions,map:t.d.resources?.maps,cards:t.d.resources?.cards,notes:true};
 const tabs=Object.entries(tabNames).filter(([key])=>available[key]);
 const tab=available[route.tab]?route.tab:available.theory?'theory':available.law?'law':'video';
 let body='';
 if(tab==='theory'||tab==='map'||tab==='cards'){const kind={theory:'lessons',map:'maps',cards:'cards'}[tab],items=(await C.resources(kind,t.d)).filter(v=>v.topicId===t.id);
 if(tab==='theory')body=items.map(lesson).join('');
 if(tab==='map')body=items.map(mapView).join('');
 if(tab==='cards')body=cardView(items,s);
 }else if(tab==='video')body=await videos(t,block);
 else if(tab==='law')body='<div id="law-reader"></div>';
 else if(tab==='questions')body=await ElitePractice.questions(t);
 else body=`<label>Suas anotações sobre este assunto<textarea data-input="topicNote" data-key="${E(t.id)}">${E(s.notes[t.id]||'')}</textarea></label>`+(block?`<label>Anotação do bloco ${E(block)}<textarea data-input="legacyNote" data-key="${block}">${E(st.notes[block]||'')}</textarea></label>`:'');
 const key=t.id+':'+tab;return `<div class="breadcrumb">${link('route','Trilha de estudos','Trilha de estudos')} / ${E(t.d.title)}</div>${title(t.title,t.scope)}<div class="tabs" aria-label="Recursos do assunto">${tabs.map(([k,label])=>button('tab',label,k,k===tab?'active':'')).join('')}</div>${panel((body||emptyText('Conteúdo pendente de conferência.'))+(tab==='notes'||tab==='law'||!body?'':`<label class="complete"><input type="checkbox" data-change="mark" value="${key}" ${s.marks[key]?'checked':''}> Marcar este recurso como concluído</label>`))}`
}
function lesson(v){return `<article class="reading"><p class="intro">${E(v.intro)}</p>${v.sections.map(x=>`<h3>${E(x.title)}</h3><p>${E(x.text)}</p>`).join('')}<h3>Exemplo prático</h3><p>${E(v.example)}</p><h3>Compare</h3><table>${v.comparison.map(o=>`<tr><th>${E(o.label)}</th><td>${E(o.text)}</td></tr>`).join('')}</table><h3>Atenção na prova</h3><p>${E(v.attention)}</p><h3>Resumo</h3><p>${E(v.summary)}</p><details><summary>Referências</summary>${v.sources.map(r=>`<p>${ref(r.url,r.title)}</p>`).join('')}</details></article>`}
function mapView(m){return `<section class="concept"><h2>${E(m.title)}</h2><div class="branches">${m.branches.map(b=>`<section><h3>${E(b.label)}</h3><ul>${b.items.map(i=>`<li>${E(i)}</li>`).join('')}</ul></section>`).join('')}</div></section>`}
let cardIds=[];
function cardView(cards,s){cardIds=cards;if(!cards.length)return emptyText('Nenhum cartão pendente.');cardPos=Math.min(cardPos,cards.length-1);const c=cards[cardPos],v=s.reviews[c.id];return `<div class="card-review"><small>${cardPos+1} DE ${cards.length} · ${E(model.topics[c.topicId]?.title||'Revisão')}</small><h2>${E(c.question)}</h2>${c.id===flipped?`<p class="intro">${E(c.answer)}</p><p>${E(c.explanation)}</p><div class="row">${['Errei','Difícil','Bom','Fácil'].map((g,i)=>button('rate',g,String(i))).join('')}</div>`:button('flip','Ver resposta',c.id,'primary')}${v?`<p class="muted">Próxima revisão · ${date(v.due)}</p>`:''}<div class="row">${button('prevCard','Anterior')}${button('nextCard','Próximo')}</div></div>`}
async function reviews(s){const select=new Set(Object.entries(s.reviews).filter(([,r])=>r.due<=Date.now()).map(([id])=>id));const cards=select.size?(await Promise.all(model.scope.disciplines.map(d=>C.resources('cards',d)))).flat().filter(c=>select.has(c.id)).sort((a,b)=>s.reviews[a.id].due-s.reviews[b.id].due):[];return title('Revisões')+panel(`<h2>Flashcards pendentes</h2>${cardView(cards,s)}`)+panel(`<h2>Revisão do cronograma</h2><label>Dia de referência <select data-change="reviewDay">${days.map((r,i)=>opt(String(i),r[0],String(idx))).join('')}</select></label>${[1,7,30].map(n=>idx>=n?`<p>${n} dia(s) · ${link('day',days[idx-n][4]+' / '+days[idx-n][7],String(idx-n))}</p>`:emptyText(n+' dia(s) · ainda sem conteúdo anterior.')).join('')}`)}
async function videos(t,block){const catalog=await C.json('catalogo-videoaulas.json');const found=new Map();const add=(id,title)=>{if(/^[\w-]{11}$/.test(id||'')&&!found.has(id))found.set(id,title||'Videoaula')};
 if(block){add(st.videos[block],'Sua aula cadastrada neste bloco');const exact=catalog.topics.find(item=>item.blocks.some(b=>b.key===block));if(exact){add(exact.video?.id,exact.video?.title);for(const v of exact.supplements||[])add(v.id,v.title)}}
 for(const item of catalog.topics){if(discAlias[item.subject]!==t.d.id||!item.blocks.some(b=>model.blocks[b.key]?.includes(t.id)))continue;add(item.video?.id,item.video?.title);for(const v of item.supplements||[])add(v.id,v.title)}
 if(!found.size)return `<p>Aula em vídeo para este recorte ainda sem confirmação. </p>${t.d.resources?.lessons?button('tab','Abrir estudo teórico','theory'):t.d.id==='municipal'?button('tab','Consultar a legislação','law'):''}`;
 const current=found.has(route.v)?route.v:[...found.keys()][0];return `<label>Aula <select data-change="studyVideo">${[...found].map(([k,v])=>opt(k,v,current)).join('')}</select></label><div class="video-screen"><div id="elite-player" data-video="${current}"></div></div><p id="elite-player-status" role="status" class="muted">Carregando player…</p>${ref('https://www.youtube.com/watch?v='+current,'Assistir no YouTube')}`}
function dashboard(s){const a=s.attempts,old=st.answers||[],count=a.length+old.length,right=a.filter(x=>x.ok).length+old.filter(x=>x.ok).length,topics=Object.values(model.topics),marked=Object.keys(s.marks).filter(k=>s.marks[k]),studied=topics.filter(t=>s.marks[t.id+':theory']).length;const laws=window.EliteLaws?.stats?.()||{};const entries={'Assuntos com teoria concluída':`${studied}/${topics.length}`,'Blocos do cronograma':`${Object.values(st.done).filter(Boolean).length}/${days.length*2}`,'Videoaulas marcadas':marked.filter(k=>k.endsWith(':video')).length,'Respostas registradas':count,'Taxa de acertos':percent(right,count),'Artigos estudados':laws.read||0,'Revisões feitas':Object.values(s.reviews).reduce((n,r)=>n+r.count,0),'Flashcards vencidos':dueCount(s),'Simulados concluídos':s.exams.length,'Tempo ativo nos assuntos':Math.round(Object.values(s.time).reduce((x,y)=>x+y,0)/60000)+' min'};
 const week=new Map();for(const x of [...old.map(o=>({at:Date.parse(o.date),ok:o.ok})),...a].sort((x,y)=>x.at-y.at)){const day=new Date(x.at).toLocaleDateString('pt-BR');const z=week.get(day)||[0,0];z[0]+=Number(x.ok);z[1]++;week.set(day,z)}
 return title('Desempenho')+`<div class="metrics">${Object.entries(entries).map(([k,v])=>`<div><small>${E(k)}</small><b>${E(v)}</b></div>`).join('')}</div>`+panel(`<h2>Desempenho por disciplina</h2><div class="table-scroll"><table><tr><th>Disciplina</th><th>Teoria</th><th>Acertos / respostas</th><th>Aproveitamento</th></tr>${model.scope.disciplines.map(d=>{const aa=a.filter(x=>model.topics[x.topic]?.d.id===d.id),oo=old.filter(x=>Object.entries(discAlias).some(([legacy,id])=>id===d.id&&bank[x.id]?.[0]===(aliases[legacy]||legacy))),all=[...aa,...oo],r=all.filter(x=>x.ok).length;return `<tr><td>${E(d.title)}</td><td>${d.topics.filter(t=>s.marks[t.id+':theory']).length}/${d.topics.length}</td><td>${r}/${all.length}</td><td>${percent(r,all.length)}</td></tr>`}).join('')}</table></div>`)+panel(`<h2>Prioridades de revisão</h2>${recommendations(s)||'Responda às questões para identificar os assuntos que precisam de revisão.'}<h3>Melhor aproveitamento</h3>${C.weakest(a).reverse().filter(([k,v])=>v.right>0&&model.topics[k]).slice(0,3).map(([k,v])=>`${E(model.topics[k].title)} · ${v.right}/${v.n}`).join('<br>')||'Sem respostas corretas registradas.'}`)+panel(`<h2>Evolução por dia de prática</h2>${[...week].slice(-14).map(([k,[r,n]])=>`<p>${E(k)} · ${r}/${n} · ${percent(r,n)}</p>`).join('')||'Sem respostas registradas.'}`)+ElitePractice.history(s)}
async function documents(){const docs=await V.list(),d=docs.find(x=>x.id===pdfId);return title('Meus PDFs','Os documentos ficam neste navegador. O backup exportado inclui os arquivos importados.')+panel(`<label>Disciplina <select id="pdf-disc">${options('',model)}</select></label><label>Importar PDF <input data-change="upload" type="file" accept="application/pdf,.pdf"></label>${docs.map(o=>button('pdf',o.name,o.id,o.id===pdfId?'active':'')).join(' ')}`)+(d?panel(`<h2>${E(d.name)}</h2><p>${E(model.disc[d.discipline]?.title||'')}</p><div class="row"><label>Página <input id="pdf-page" type="number" min="1" value="${E(d.page||1)}"></label>${button('gotoPdf','Ir')}${button('bookmark','Marcar página')}</div><p>${d.bookmarks.map(n=>button('pdfPage','Pág. '+n,String(n))).join(' ')}</p><object class="pdf" type="application/pdf" data="${E(V.view(d,d.page))}"><p>Abra o PDF no visualizador do navegador.</p></object><p>${refPdf()}</p><label>Anotações do documento<textarea id="pdf-note">${E(d.note)}</textarea></label>${button('savePdfNote','Salvar anotação')} ${button('removePdf','Excluir documento')}`):'')}
function refPdf(){return '<a id="pdf-external" target="_blank" rel="noopener">Abrir PDF em outra aba</a>'}
function backup(){return title('Backup')+panel(`<h2>Exportar progresso e documentos</h2><p>O JSON contém suas respostas, simulados, revisões, marcações, vídeos, anotações e PDFs pessoais.</p>${button('export','Baixar backup','','primary')}`)+panel(`<h2>Restaurar ou combinar</h2><p>Importe um backup da versão 1 ou 2. Registros existentes são preservados e históricos repetidos são combinados.</p><label>Arquivo de backup <input data-change="restore" type="file" accept=".json,application/json"></label>`)}
async function show(){
 const gen=++generation;timerTick();currentTopic=null;trackedPage=null;V.release();ElitePractice.stopClock();
 document.querySelectorAll('nav button').forEach(b=>{const active=b.dataset.value===page||(page==='Assunto'&&b.dataset.value==='Trilha de estudos');b.classList.toggle('active',active);if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
 try{model=await C.init();if(gen!==generation)return;const s=C.read();let h;
 switch(page){
 case 'Missão diária':h=daily(model,s);break;
 case 'Trilha de estudos':h=trail(s);break;
 case 'Cronograma':h=schedule();break;
 case 'Assunto':{const t=model.topics[route.topic];if(!t){h=trail(s);break}h=await study(t,s);break}
 case 'Revisões':h=await reviews(s);break;
 case 'Desempenho':h=dashboard(s);break;
 case 'Questões':h=title('Questões')+panel(await ElitePractice.questions())+`<details class="panel" ${session.length?'open':''}><summary>Treinos da versão anterior e questões oficiais</summary>${question()}</details>`;break;
 case 'Caderno de erros':h=title(page)+await ElitePractice.errors()+panel(`<h2>Histórico anterior</h2>${st.answers.filter(x=>!x.ok).map(x=>`<p><b>${E(bank[x.id]?.[1])}</b><br>${E(bank[x.id]?.[6])}</p>`).join('')||'Nenhum erro registrado.'}`);break;
 case 'Simulado':h=title(page)+await ElitePractice.exams()+panel(`<h2>Diagnóstico da versão anterior</h2>${button('diagnostic','Iniciar diagnóstico de 16 questões')}`);break;
 case 'Lei seca':h=title(page)+'<div id="law-reader"></div>';break;
 case 'Meus PDFs':h=await documents();break;
 case 'Backup':h=backup();break;
 default:h=title('Fontes')+panel(`<p>${ref(model.scope.source,'Edital nº 001/2026 · texto consolidado')}</p>`+sources.map(x=>`<p>${ref(x[1],x[0])}</p>`).join(''));break
 }
 if(gen!==generation)return;app.innerHTML=h;setupPlayers();if(page==='Assunto'){currentTopic=route.topic;trackedPage=page;lastTick=Date.now()}
 const target=document.getElementById('law-reader');if(target)await EliteLaws.mount(target,{subjectId:route.topic||'',disciplineId:model.topics[route.topic]?.d.id||'',onStudy:()=>{if(route.topic)C.change(s=>{s.marks[route.topic+':law']=true})}});
 if(page==='Simulado')ElitePractice.clock();if(page==='Meus PDFs'&&document.querySelector('object.pdf'))document.getElementById('pdf-external').href=document.querySelector('object.pdf').data
 }catch(e){if(gen===generation){app.innerHTML=panel(`<h2>Não foi possível abrir esta área</h2><p>${E(e.message)}</p>${button('retry','Tentar novamente')}`);console.error(e)}}
}
async function act(action,value,el){
 if(action==='route')return navigate(value);
 if(action==='retry')return refresh();
 if(action==='topic'){const [topic,block]=value.split('|');return navigate('Assunto',{topic,...(block?{block}:{}),tab:block?'video':'theory'})}
 if(action==='tab'){return navigate('Assunto',{...route,tab:value})}
 if(action==='day'||action==='prev'||action==='next'){idx=Math.max(0,Math.min(days.length-1,action==='day'?+value:idx+(action==='next'?1:-1)));return navigate('Missão diária',{day:String(idx)})}
 if(action==='block'){const ids=model.blocks[value]||[];if(ids.length===1)return act('topic',ids[0]+'|'+value);return act('day',value.split('-')[0])}
 if(action==='due')return navigate('Revisões');
 if(action==='flip')flipped=value;
 else if(action==='rate'){const c=cardIds[cardPos];if(c?.id!==flipped)return;C.rate(c.id,+value);flipped=null;if(page!=='Revisões')cardPos=(cardPos+1)%cardIds.length}
 else if(action==='nextCard'||action==='prevCard'){cardPos=(cardPos+(action==='nextCard'?1:-1)+cardIds.length)%cardIds.length;flipped=null}
 else if(action==='export'){await V.download();return}
 else if(action==='diagnostic'){startDiagnostic();setTimeout(()=>{const d=document.querySelector('details.panel');if(d)d.open=true},100);return}
 else if(action==='saveVideo'||action==='removeVideo'){const id=parseVideo(document.querySelector('[data-video-field="'+value+'"]').value);if(action==='saveVideo'&&!id)throw Error('Informe um link válido do YouTube.');if(action==='removeVideo')delete st.videos[value];else st.videos[value]=id;save()}
 else if(action==='pdf'){pdfId=value}
 else if(['gotoPdf','bookmark','savePdfNote','pdfPage','removePdf'].includes(action)){const d=(await V.list()).find(x=>x.id===pdfId);if(!d)return;if(action==='removePdf'){if(!confirm('Excluir este PDF e suas marcações deste navegador?'))return;await V.remove(pdfId);pdfId=''}else{d.note=document.getElementById('pdf-note').value;const n=Number(action==='pdfPage'?value:document.getElementById('pdf-page').value);if(!Number.isSafeInteger(n)||n<1)throw Error('Informe uma página válida.');d.page=n;if(action==='bookmark')d.bookmarks=[...new Set([...d.bookmarks,n])].sort((a,b)=>a-b);await V.put(d)}}
 else return ElitePractice.act(action,value,el);
 refresh()
}
async function change(el){const key=el.dataset.change,v=el.value;
 if(key==='day')return act('day',v);
 if(key==='reviewDay')idx=+v;
 else if(key==='block'){st.done[v]=el.checked;save();return}
 else if(key==='mark'){C.change(s=>{s.marks[v]=el.checked});return}
 else if(key==='discipline')selectedDisc=v;
 else if(key==='studyVideo')return navigate('Assunto',{...route,v});
 else if(key==='upload'){if(!el.files[0])return;pdfId=await V.add(el.files[0],document.getElementById('pdf-disc').value)}
 else if(key==='restore'){if(!el.files[0])return;await V.restore(JSON.parse(await el.files[0].text()));notice('Backup combinado com o progresso deste navegador.')}
 else return ElitePractice.change(key,v,el);
 refresh()
}
document.addEventListener('click',e=>{const el=e.target.closest('[data-action]');if(el)act(el.dataset.action,el.dataset.value,el).catch(err=>notice(err.message))});
document.addEventListener('change',e=>{if(e.target.dataset.change)change(e.target).catch(err=>notice(err.message))});
document.addEventListener('input',e=>{const el=e.target;try{if(el.dataset.input==='legacyNote')note(el.dataset.key,el.value);if(el.dataset.input==='topicNote')C.change(s=>{s.notes[el.dataset.key]=el.value})}catch(err){notice(err.message)}});
document.getElementById('nav').innerHTML=menus.map(n=>button('route',n,n)).join('');
const banner=document.createElement('div');banner.id='elite-notice';banner.setAttribute('role','status');banner.hidden=true;app.before(banner);
window.EliteUI={button,ref,percent,opt,options,notice,navigate,refresh,panel,title,E,get model(){return model},get route(){return route}};
render=show;go=n=>navigate(n);choose=i=>act('day',String(i));readRoute();
})();
