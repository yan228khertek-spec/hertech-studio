/* Amur review. All changes remain local until the reviewer shares a copy. */
(() => {
'use strict';
const storage='amur:review:v1:1223';
const $=s=>document.querySelector(s);
const box=document.createElement('aside'), launch=document.createElement('button');
box.id='ar-box'; box.lang='ru'; box.hidden=true; box.setAttribute('aria-label','Правки к сайту');
launch.id='ar-launch';launch.lang='ru';launch.type='button';
launch.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" aria-hidden="true"><path d="m3 21 5-1L21 7a2 2 0 0 0 0-3l-1-1a2 2 0 0 0-3 0L4 16zM14 6l4 4"/></svg><span></span>';
let edits=new Map(), picking=false, transient=false, localOK=true, activeEditor=false;
const originals=new WeakMap(), targets=new Map();
function mount(){
 const host=document.querySelector('dialog[open]')||document.body;
 if(launch.parentNode!==host)host.append(launch,box);
}
function badge(){
 document.documentElement.classList.toggle('ar-picking',picking);
 launch.setAttribute('aria-pressed',String(picking));
 launch.lastChild.textContent=picking?'Выберите текст или фото · ×':(transient?'Полученные правки':'Правки')+(edits.size?' · '+edits.size:'');
}
function close(){
 box.hidden=true; launch.hidden=false;activeEditor=false;picking=false;badge();
}
function panel(title,html){
 picking=false;badge();mount();launch.hidden=true;box.hidden=false;box.scrollTop=0;
 box.innerHTML='<div class="ar-head"><strong></strong><button type="button" class="ar-x" aria-label="Закрыть">×</button></div>'+html;
 box.querySelector('strong').textContent=title;
 box.querySelector('.ar-x').onclick=close;
}
function status(s){
 const spot=box.querySelector('.ar-status');if(spot)spot.textContent=s;
}
function valid(arr){
 if(!Array.isArray(arr)||arr.length>500)throw Error('format');
 const out=new Map();
 for(const a of arr){
  if(!Array.isArray(a)||a.length!==5||!a.every(x=>typeof x==='string'&&x.length<=4000)||!a[0]||!a[1])throw Error('value');
  out.set(a[0],a.slice(1));
 }
 return out;
}
function pack(){return JSON.stringify(Array.from(edits,([k,v])=>[k,...v]))}
function save(){
 if(!transient)try{localStorage.setItem(storage,pack());localOK=true}catch{localOK=false}
 refresh();badge()
}
function load(){
 try{edits=valid(JSON.parse(localStorage.getItem(storage)||'[]'))}catch{localOK=false}
}
function compact(s,n=78){return s.length>n?s.slice(0,n)+'…':s}
function locale(){return document.documentElement.lang.startsWith('ru')?'RU':'中文'}
function keyFor(s){let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return (h>>>0).toString(36)}
function scope(el){
 const card=el.closest('article.place'),detail=el.closest('dialog');
 const idx=card?.querySelector('[data-details]')?.dataset.details;
 if(idx!=null)return 'Карточка '+(Number(idx)+1)+' · '+data[idx].ru;
 if(detail&&typeof activePlace!=='undefined'&&activePlace&&typeof data!=='undefined'){
 const n=data.findIndex(p=>p===activePlace||p.source===activePlace.source&&p.ru===activePlace.ru);
 if(n>=0)return 'Карточка '+(n+1)+' · '+data[n].ru
 }
 if(detail)return 'Карта';
 if(el.closest('.hero'))return 'Первый экран';
 if(el.closest('#contact'))return 'Контакты';
 if(el.closest('#map'))return 'Карта';
 if(el.closest('#catalog'))return 'Путеводитель';
 if(el.closest('.quick'))return 'Памятка';
 if(el.closest('footer'))return 'Подвал';
 return 'Навигация'
}
function refresh(){
 mount();targets.clear();
 const nodes=document.querySelectorAll('body :is(h1,h2,h3,h4,p,a,small,b,span,div,button,footer,label,img,li,strong,em)');
 for(const el of nodes){
  if(el.closest('#ar-box,#ar-launch,.dot,.pin,.gallery-controls,.heart,.close,[data-gallery],[data-lang],.photo-count,.feedback,.placeholder,script,style'))continue;
  const image=el.tagName==='IMG';
  let textNodes=image?[]:Array.from(el.childNodes).filter(n=>n.nodeType===3&&n.textContent.trim());
  if(!image&&!textNodes.length)continue;
  if(!image&&textNodes.length>1&&!el.matches('.meta,.numbers'))continue;
  let rec=originals.get(el);
  const now=image?el.getAttribute('src')||'':textNodes.map(t=>t.textContent.trim()).join('\n');
  if(!rec||rec.last!==now||rec.lang!==locale()||(!image&&rec.first!==textNodes[0])){
   if(!image&&(!/[A-Za-zА-Яа-яЁё\d\u3400-\u9fff]/.test(now)||now.length>3000))continue;
   const group=scope(el);
   const original=image?'Фото · '+(el.alt||group)+' · '+now.split('/').pop():now;
   const prefix=locale()+' · '+group;
   const k=(image?'i':'t')+keyFor(prefix+'|'+now);
   rec={k,original,prefix,lang:locale(),first:textNodes[0],last:now};originals.set(el,rec);
  }
  const {k,original,prefix}=rec;
  el.dataset.arKey=k;targets.set(k,[prefix,original]);
  const item=edits.get(k), match=item&&item[1]===original&&item[0]===prefix;
  el.classList.toggle('ar-changed',!!match);
  if(image)continue;
  const wanted=match&&item[2]?item[2]:original;
  const parts=wanted.split('\n');
  if(wanted!==now&&parts.length===textNodes.length){
   textNodes.forEach((t,i)=>{t.textContent=t.textContent.match(/^\s*/)[0]+parts[i]+t.textContent.match(/\s*$/)[0]});
   rec.last=wanted;
  }
 }
}
function editor(k){
 const [prefix,original,value,note]=edits.get(k)||targets.get(k);
 const isText=k.startsWith('t'), num=original.split('\n').length;
 activeEditor=true;
 panel(isText?'Исправить текст':'Комментарий','<small class="ar-desc"></small><label id="ar-tlabel">Текст на странице<textarea maxlength="3000" id="ar-text"></textarea></label><label>Комментарий<textarea maxlength="2500" id="ar-note" rows="3" placeholder="Что нужно изменить?"></textarea></label><p role="status" class="ar-status ar-alert"></p><button class="ar-main" id="ar-save">Применить</button><div class="ar-row"><button id="ar-back">Все правки</button><button id="ar-remove">Убрать правку</button></div>');
 $('#ar-box .ar-desc').textContent=prefix+(isText?' · '+compact(original,120):' · '+original);
 $('#ar-tlabel').hidden=!isText;
 const field=$('#ar-text');field.value=value||original;field.rows=Math.max(2,Math.min(7,Math.ceil(original.length/34)+num-1));
 $('#ar-note').value=note||'';
 $('#ar-back').onclick=()=>menu();
 $('#ar-remove').hidden=!edits.has(k);
 $('#ar-remove').onclick=()=>{edits.delete(k);save();menu()};
 $('#ar-save').onclick=()=>{
 const v=isText?field.value.trim().split('\n').map(s=>s.trim()).join('\n'):original;
 const comment=$('#ar-note').value.trim();
 if(isText&&(!v||v.split('\n').length!==num||v.split('\n').some(s=>!s)))return status(num===1?'Введите текст в одну строку.':'Сохраните количество строк — '+num+'.');
 if(v===original&&!comment){if(!edits.has(k))return status('Измените текст или добавьте комментарий.');edits.delete(k)}
 else edits.set(k,[prefix,original,v===original?'':v,comment]);
 save();close();if(!localOK&&!transient)menu();
 };
 (isText?field:$('#ar-note')).focus({preventScroll:true})
}
function menu(){
 activeEditor=false;
 panel('Правки'+(edits.size?' · '+edits.size:''),'<p class="ar-info"></p><button id="ar-start" class="ar-main">Выбрать текст или фото</button><button id="ar-general">Комментарий к странице</button><div class="ar-items"></div><div id="ar-send"><button id="ar-link">Скопировать ссылку с правками</button><div class="ar-row"><button id="ar-copy">Скопировать список</button><button id="ar-dl">Скачать .txt</button></div><p>Перешлите ссылку или список команде. Не указывайте личные данные.</p></div><button id="ar-return">Вернуться к своим правкам</button><p class="ar-status" role="status"></p>');
 $('#ar-box .ar-info').textContent=transient?'Открыта копия из ссылки. Чтобы сохранить новые изменения, скопируйте новую ссылку.':localOK?'Выберите текст, чтобы исправить его, или фото для комментария. Черновик хранится только в этом браузере.':'Сохранение в браузере недоступно. Скопируйте правки до закрытия страницы.';
 $('#ar-return').hidden=!transient;
 $('#ar-return').onclick=()=>{transient=false;edits.clear();load();refresh();menu()};
 $('#ar-start').onclick=()=>{close();picking=true;badge()};
 $('#ar-general').onclick=()=>{const k='g'+locale();targets.set(k,[locale()+' · Вся страница','Общий комментарий']);editor(k)};
 $('#ar-send').hidden=!edits.size;
 for(const [k,[prefix,original,val,note]] of edits){
 const item=document.createElement('button');item.className='ar-item';
 for(const [tag,txt] of [['b',prefix],[val?'s':'span',original],['span',val],['i',note]]){
 if(!txt)continue;
 const line=document.createElement(tag);line.textContent=compact(txt,130);item.append(line)
 }
 item.onclick=()=>editor(k);$('#ar-box .ar-items').append(item);
 }
 $('#ar-link').onclick=share;
 $('#ar-copy').onclick=()=>copy(summary(),'Список скопирован. Перешлите его команде.');
 $('#ar-dl').onclick=()=>{
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([summary()],{type:'text/plain;charset=utf-8'}));a.download='Амур-пешком-правки.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
 };
}
function summary(){
 return 'Амур пешком · Правки\n\n'+Array.from(edits.values(),([p,o,v,n],i)=>(i+1)+'. '+p+'\n'+o+(v?'\n→ '+v:'')+(n?'\nКомментарий — '+n:'')).join('\n\n')
}
async function copy(s,msg){
 try{await navigator.clipboard.writeText(s);status(msg)}
 catch{const el=document.createElement('textarea');el.value=s;box.append(el);el.focus();el.select();status('Скопируйте выделенный текст вручную.')}
}
async function share(){
 try{
 const bytes=new TextEncoder().encode(pack());
 if(bytes.length>100000)throw Error();
 const zipped=typeof CompressionStream==='function';
 const raw=zipped?new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()):bytes;
 if(raw.length>5600)throw Error();
 const link=location.origin+location.pathname+'#amur1'+(zipped?'z':'s')+btoa(String.fromCharCode(...raw)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
 if(link.length>3900)throw Error();
 await copy(link,'Ссылка скопирована. Отправьте её команде. После новых правок скопируйте ссылку ещё раз.');
 }catch{status('Для ссылки слишком много правок. Скопируйте список или скачайте файл.')}
}
async function receive(){
 if(!location.hash.startsWith('#amur1'))return;
 const encoded=location.hash.slice(6);
 history.replaceState(null,'',location.pathname+location.search);
 try{
 if(encoded.length>8000||!/^([zs])[A-Za-z0-9_-]+$/.test(encoded))throw Error();
 const bytes=Uint8Array.from(atob(encoded.slice(1).replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
 let raw=bytes;
 if(encoded[0]==='z'){
 const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
 const chunks=[];let size=0;
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>100000){reader.cancel();throw Error()}chunks.push(value)}
 raw=await new Blob(chunks).arrayBuffer()
 }
 const items=valid(JSON.parse(new TextDecoder().decode(raw)));
 if(!items.size)throw Error();
 panel('Присланы правки · '+items.size,'<p>Открыть их в отдельной копии? Ваш черновик останется в браузере.</p><button id="ar-view" class="ar-main">Посмотреть правки</button><button id="ar-stay">Оставить мой черновик</button>');
 $('#ar-view').onclick=()=>{transient=true;edits=items;setLanguage([...edits.values()][0][0].startsWith('RU')?'ru':'zh');refresh();menu()};
 $('#ar-stay').onclick=close;
 }catch{menu();status('Ссылка неполная или устарела. Запросите список правок.')}
}
launch.onclick=()=>{if(picking)close();else menu()};
document.addEventListener('click',e=>{
 if(box.contains(e.target)||launch.contains(e.target))return;
 if(!picking){if(!box.hidden&&!activeEditor)close();return}
 e.preventDefault();e.stopImmediatePropagation();
 const el=e.target.closest('[data-ar-key]');
 if(el&&targets.has(el.dataset.arKey))editor(el.dataset.arKey);
 else{menu();status('Выберите текст или фото. Для остального оставьте комментарий к странице.')}
},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&(picking||!box.hidden)){e.preventDefault();e.stopImmediatePropagation();close()}},true);
load();refresh();badge();
const watch=new MutationObserver(list=>{
 if(list.some(m=>!box.contains(m.target)&&!launch.contains(m.target)))refresh()
});
watch.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['open','lang']});
window.addEventListener('hashchange',receive);
receive();
})();

