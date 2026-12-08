(function laws(){
'use strict';
const key='gcmEliteLawsV2';
const regional=[
 ['Lei Orgânica de Parnaíba','https://www.parnaiba.pi.leg.br/lei-organica/'],
 ['Lei Municipal 2.128/2005 · Diário Oficial, p. 4','https://dom.parnaiba.pi.gov.br/assets/diarios-anteriores/204.pdf#page=4'],
 ['Legislação municipal de Parnaíba','https://parnaiba.pi.gov.br/legislacao']
];
const definitions={transito:[2],administrativo:[1,5],constitucional:[1],penal:[3,6,7,8,9,10,11,12,13,14,16],dh:[1,4,11,12,15,16]};
const read=()=>JSON.parse(localStorage.getItem(key)||'{}');
function stats(){return {read:Object.values(read()).filter(r=>r.read).length}}
function mount(container,{disciplineId='',onStudy}={}){
 const list=disciplineId==='municipal'?regional:definitions[disciplineId]?definitions[disciplineId].map(i=>sources[i]):[...sources.slice(1,-1),...regional];
 let selection=0,article='',term='',onlyFav=false;
 const normKey=()=>encodeURIComponent(list[selection][1])+'|'+article.toLowerCase();
 const save=patch=>{const data=read(),id=normKey();data[id]={...data[id],norm:list[selection][0],article,...patch};localStorage.setItem(key,JSON.stringify(data))};
 const clean=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 function render(){
 const data=read(),current=data[normKey()]||{},entries=Object.entries(data).filter(([,r])=>list.some(n=>n[0]===r.norm)&&(!onlyFav||r.favorite)&&clean([r.norm,r.article,r.note,r.highlight].join(' ')).includes(clean(term)));
 container.innerHTML=`<section class="panel"><h2>Consulta às normas</h2><label>Norma <select data-law="select">${list.map(([n],i)=>`<option value="${i}" ${selection===i?'selected':''}>${esc(n)}</option>`).join('')}</select></label><p>${EliteUI.ref(list[selection][1],'Abrir texto na fonte oficial')}</p><label>Artigo ou trecho estudado <input data-law="article" placeholder="Ex.: art. 5º, XI" value="${esc(article)}"></label><label><input type="checkbox" data-law="read" ${current.read?'checked':''}> Leitura concluída</label><label><input type="checkbox" data-law="favorite" ${current.favorite?'checked':''}> Favorito</label><label>Trecho destacado <textarea data-law="highlight">${esc(current.highlight||'')}</textarea></label><label>Minha anotação <textarea data-law="note">${esc(current.note||'')}</textarea></label></section><section class="panel"><h2>Minhas marcações</h2><label>Buscar norma, artigo ou anotação <input data-law="search" value="${esc(term)}" type="search"></label><label><input type="checkbox" data-law="onlyFav" ${onlyFav?'checked':''}> Somente favoritos</label><div data-law="matches"></div></section>`;
 showMatches(entries)
 }
 function showMatches(entries){container.querySelector('[data-law="matches"]').innerHTML=entries.length?entries.map(([id,r])=>`<button type="button" data-law-record="${esc(id)}">${esc(r.norm)} · ${esc(r.article||'Norma completa')}</button>`).join(' '):'<p>Nenhuma marcação encontrada.</p>'}
 container.onchange=e=>{const a=e.target.dataset.law,v=e.target.value;if(a==='select'){selection=Number(v);article=''}else if(a==='article')article=v.trim().slice(0,160);else if(a==='read'||a==='favorite'){save({[a]:e.target.checked});if(a==='read'&&e.target.checked)onStudy?.()}else if(a==='onlyFav')onlyFav=e.target.checked;else return;render()};
 container.oninput=e=>{const a=e.target.dataset.law;if(a==='note'||a==='highlight'){save({[a]:e.target.value})}else if(a==='search')term=e.target.value;else return;showMatches(Object.entries(read()).filter(([,r])=>list.some(n=>n[0]===r.norm)&&(!onlyFav||r.favorite)&&clean([r.norm,r.article,r.note,r.highlight].join(' ')).includes(clean(term))))};
 container.onclick=e=>{const id=e.target.closest('[data-law-record]')?.dataset.lawRecord,r=id&&read()[id];if(!r)return;selection=list.findIndex(v=>v[0]===r.norm);article=r.article;render()};render()
}
window.EliteLaws={mount,stats};
})();
