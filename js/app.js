import {matchingItems,groupedItems,categoryGrid,categoryContents} from './library.js';
import {academyHome} from './academy-ui.js';
import {icons} from '../data/icons.js';
import {t,html,loadTranslations,setLanguage,getLanguage} from './i18n.js';
import {questions,featureLabel} from '../data/questions/catalog.js';
import {lessons} from '../data/lessons/catalog.js';
import {Guide} from './guide.js';
import {LearningStore} from './progress.js';
import {quickMatches} from '../simulator/v401-ui.js';
import {supplierPayment,saveReturn,receiveReplacement} from '../simulator/v401-model.js';
import {renderSimulator,records} from '../simulator/render.js';
import {clone,saveOrder,saveRecord,saveDailySale,applyDemoImport} from '../simulator/model.js';
let browserStorage;try{browserStorage=window.localStorage;}catch{}
const learning=new LearningStore(browserStorage),guide=new Guide({store:learning}); let view='home', query='',level='all',categoryOpen=null,transitionUntil=0,transitionTimer=0,simMenuOpen=false,modalReturnTarget='',ready=false;
const compact=matchMedia('(max-width:850px)');
const el=id=>document.getElementById(id);
function toast(key){const node=el('toast');node.textContent=t(key);node.hidden=false;clearTimeout(toast.timer);toast.timer=setTimeout(()=>node.hidden=true,4000);}
function top(){el('language').value=getLanguage();el('current-section').textContent=t({home:'Home',explore:'Explore ShopDesk',questions:'Questions',lessons:'Lessons'}[view]);el('academy-menu').setAttribute('aria-label',t('Toggle navigation'));el('top-nav').innerHTML=[['home','Home'],['explore','Explore ShopDesk'],['questions','Questions'],['lessons','Lessons']].map(([id,label])=>`<a href="#${id}" ${id===view?'aria-current="page"':''}>${html(t(label))}</a>`).join('');document.querySelectorAll('[data-i18n]').forEach(node=>node.textContent=t(node.dataset.i18n));el('language').setAttribute('aria-label',t('Language'));el('top-nav').setAttribute('aria-label',t('Academy navigation'));el('simulator-section').setAttribute('aria-label',t('ShopDesk simulator'));el('practice-context').setAttribute('aria-label',t('Practice business type'));for(const option of el('practice-context').options)option.textContent=option.value==='retail'?'IKYZEN · '+t('Grocery Store'):t(({service:'Service Business','retail-service':'Retail + Service','food-bakery':'Food / Bakery','fashion-clothing':'Fashion / Clothing',electronics:'Electronics','beauty-salon':'Beauty / Salon',stationery:'Stationery',hardware:'Hardware','pc-gaming':'PC Gaming',other:'Other'})[option.value]);}
function home(){el('home').innerHTML=academyHome(learning,lessons);}
function library(){
 const isLessons=view==='lessons';el('library').innerHTML=`<div class="library-heading"><span class="eyebrow">${html(t(isLessons?'START FROM THE BEGINNING':'GET UNSTUCK'))}</span><h1>${html(t(isLessons?'Learn ShopDesk, one task at a time.':'What would you like to do?'))}</h1><p>${html(t('Choose a feature to find a guided exercise.'))}</p></div><div class="library-toolbar"><label class="question-search"><span aria-hidden="true">⌕</span><input id="question-search" type="search" value="${html(query)}" placeholder="${html(t('Search questions, features or keywords…'))}" aria-label="${html(t('Search questions'))}"></label><label class="level-filter"><span>${html(t('Learning level'))}</span><select id="learning-level" aria-label="${html(t('Learning level'))}">${['all','Beginner','Intermediate','Advanced'].map(v=>`<option value="${v}" ${level===v?'selected':''}>${html(t(v==='all'?'All levels':v))}</option>`).join('')}</select></label><span id="result-count" role="status"></span>${learning.current?`<button class="primary" data-continue>${html(t('Continue Learning'))}</button>`:''}</div><div id="catalog" class="bubble-catalog"></div>`;
 catalog();el('question-search').addEventListener('input',e=>{query=e.target.value;catalog();});
}
function libraryItems(){return matchingItems(view==='lessons'?lessons:questions,query,level);}
function catalog(){
 const items=libraryItems();el('result-count').textContent=t('{0} results',{0:items.length});
 el('catalog').innerHTML=items.length?categoryGrid(items,learning,view==='lessons'):`<div class="empty-card"><h3>${html(t('No matching questions'))}</h3><p>${html(t('Try a feature name or a shorter search.'))}</p><button data-clear-search>${html(t('Clear search'))}</button></div>`;
 if(categoryOpen)renderCategory();
}
function renderCategory(){const category=groupedItems(libraryItems()).find(c=>c.id===categoryOpen);if(!category){closeCategory();return;}el('category-dialog').innerHTML=categoryContents(category,learning,view==='lessons');}
function openCategory(id){categoryOpen=id;renderCategory();if(!categoryOpen)return;el('category-dialog').showModal();document.body.classList.add('category-open');el('category-dialog').querySelector('[data-start]')?.focus();}
function closeCategory(restore=true){const id=categoryOpen;categoryOpen=null;el('category-dialog').close();el('category-dialog').innerHTML='';document.body.classList.remove('category-open');if(restore&&id)(document.querySelector('[data-category="'+CSS.escape(id)+'"]')??el('question-search'))?.focus({preventScroll:true});}
function canAct(node){return performance.now()>=transitionUntil&&(!guide.isGuided||!node||(node.isConnected&&node.dataset.guideStep===guide.step.id));}
function holdTransition(){transitionUntil=performance.now()+180;el('simulator').dataset.transitioning='true';clearTimeout(transitionTimer);transitionTimer=setTimeout(()=>{transitionUntil=0;el('simulator').dataset.transitioning='false';},185);}
function advance(action,mutate,node,value){if(!canAct(node))return false;const before=guide.step?.id,ok=guide.dispatch(action,mutate,value,node?.dataset.guideStep);if(ok&&before!==guide.step?.id){holdTransition();if(guide.done)refreshProgress();}return ok;}
function refreshProgress(){home();if(guide.done&&!el('library').hidden)catalog();}
function instructionFor(step){const control=el('simulator').querySelector('[data-target="'+CSS.escape(step.target)+'"]'),label=step.rawLabel?step.label:t(featureLabel(step.label));return t(step.action.startsWith('read:')?'Read the guidance, then choose Got it / Continue.':step.action.startsWith('field:')?(control?.tagName==='SELECT'||control?.type==='checkbox'?'Select {0}.':'Enter {0}, then press Enter.'):step.instruction,{0:label});}
function guideView(){
 const node=el('guide');
 if(guide.active){const step=guide.step,label=step.rawLabel?step.label:t(featureLabel(step.label));
  node.innerHTML=`<div class="guide-card continuous-guide" data-step="${html(step.id)}" data-pending="${guide.pending}"><div class="guide-heading"><span class="guide-dot"></span><span>${html(t('Guided practice'))}</span><button data-guide="exit" aria-label="${html(t('Exit lesson'))}">×</button></div><h3>${html(t(guide.active.title))}</h3><p class="step-count">${html(t('Step {0} of {1}',{0:guide.index+1,1:guide.active.steps.length}))}</p><progress value="${guide.index}" max="${guide.active.steps.length}" aria-label="${html(t('Lesson progress'))}"></progress><div class="instruction"><span class="instruction-number">${guide.index+1}</span><h4>${html(instructionFor(step))}</h4></div>${step.explanation?`<p class="step-explanation">${html(t(step.explanation))}</p>`:''}${guide.message?`<p class="guide-error" role="alert">${html(t(guide.message.key))}</p>`:''}${guide.hint?`<div class="hint"><strong>${html(t('Hint'))}</strong><p>${html(t('Follow the yellow outline. Enter a valid value, then press Enter.'))}</p>${step.validation?.type==='equals'?`<p>${html(t('Choose'))}: ${html(['FreshMart Wholesale','South India Foods Supply'].includes(step.validation.value)?step.validation.value:html(step.validation.value))}</p>`:''}${step.validation?.type==='range'?`<p>${step.validation.min} – ${step.validation.max}</p>`:''}</div>`:''}<div class="guide-controls"><button data-guide="previous" ${guide.index||guide.pending?'':'disabled'}>← ${html(t('Previous'))}</button><button data-guide="hint">${html(t('Hint'))}</button><button data-guide="restart">↺ ${html(t('Restart'))}</button></div><p class="guide-footnote">${html(t('Your actions move the lesson forward.'))}</p></div>`;
 }else if(guide.done){node.innerHTML=`<div class="guide-card success-card"><div class="celebrate" aria-hidden="true">✦ <span>✓</span> ✦</div><span class="eyebrow">${html(t('Congratulations!'))}</span><h3>${html(t(guide.done.completion))}</h3><p>${html(t('Temporary records have been cleared. Your workspace is clean again.'))}</p><button class="primary" data-guide="restart">${html(t('Practice again'))}</button><a class="button" href="#lessons">${html(t('Continue learning'))}</a></div>`;}
 else node.innerHTML=`<div class="guide-card explore-card"><img src="./assets/shopdesk-cat.png" alt="" width="58" height="58"><span class="eyebrow">${html(t('LOOK AROUND'))}</span><h3>${html(t('Meet your ShopDesk workspace.'))}</h3><p>${html(t('Open screens, inspect forms and get familiar with the layout. Data entry is locked in Explore Mode.'))}</p><a href="#questions" class="button primary">${html(t('Find an Answer'))} ↗</a><a href="#lessons" class="button">${html(t('Start a Lesson'))}</a><div class="explore-tip"><strong>${html(t('Ready to try it?'))}</strong><p>${html(t('Choose a question to unlock a guided task.'))}</p></div></div>`;
}
function academyMenu(open,returnFocus=false){
 el('academy-menu').setAttribute('aria-expanded',String(open));
 el('top-nav').classList.toggle('menu-open',open);
 el('top-nav').inert=compact.matches&&!open;
 if(returnFocus)el('academy-menu').focus({preventScroll:true});
}
function syncOverlayBounds(){
 const sim=el('simulator'),rect=sim.getBoundingClientRect(),viewport=window.visualViewport;
 const top=viewport?.offsetTop??0,bottom=top+(viewport?.height??innerHeight),left=viewport?.offsetLeft??0,right=left+(viewport?.width??innerWidth);
 const header=document.querySelector('.academy-header').getBoundingClientRect();
 document.documentElement.style.setProperty('--academy-header-height',header.height+'px');
 const guideRect=el('guide').getBoundingClientRect();
 const guideBottom=guide.isGuided&&guideRect.top<bottom&&guideRect.left<rect.right&&guideRect.right>rect.left?guideRect.bottom:top;
 const y=Math.max(top+8,rect.top,compact.matches&&!el('simulator-section').classList.contains('simulator-expanded')?header.bottom:top,guideBottom);
 const x=Math.max(left,rect.left),width=Math.max(0,Math.min(right,rect.right)-x),height=Math.max(0,Math.min(bottom-8,rect.bottom)-y);
 for(const [key,value] of Object.entries({left:x,top:y,width,height}))sim.style.setProperty('--overlay-'+key,value+'px');
 sim.dataset.wide=String(sim.clientWidth>=1200);
}
function revealTarget(target){
 for(let parent=target.parentElement;parent&&parent!==el('simulator');parent=parent.parentElement)if(parent.tagName==='DETAILS')parent.open=true;
 // Scroll each owning region independently so wide tables never scroll the page.
 for(let parent=target.parentElement;parent&&parent!==el('simulator');parent=parent.parentElement){
  if(!parent.matches('.table-wrap,.sd-dialog,.sim-content,.sim-nav,.product-picks'))continue;
  const r=target.getBoundingClientRect(),box=parent.getBoundingClientRect(),pad=10;
  if(r.left<box.left+pad)parent.scrollLeft-=box.left+pad-r.left;
  else if(r.right>box.right-pad)parent.scrollLeft+=r.right-box.right+pad;
  if(r.top<box.top+pad)parent.scrollTop-=box.top+pad-r.top;
  else if(r.bottom>box.bottom-pad)parent.scrollTop+=r.bottom-box.bottom+pad;
 }
 if(!target.closest('.sd-dialog,.sim-sidebar[role=dialog]')){
  const rect=target.getBoundingClientRect(),header=document.querySelector('.academy-header').getBoundingClientRect();
  const guideRect=el('guide').getBoundingClientRect(),simRect=el('simulator').getBoundingClientRect();const reserve=(compact.matches?header.height:0)+(guide.isGuided&&guideRect.left<simRect.right&&guideRect.right>simRect.left?el('guide').offsetHeight:0)+16;
  if(rect.top<reserve)window.scrollBy({top:rect.top-reserve,behavior:'instant'});
  else if(rect.bottom>innerHeight-16)window.scrollBy({top:rect.bottom-innerHeight+16,behavior:'instant'});
 }
 syncOverlayBounds();
 target.focus({preventScroll:true});
}
function renderPractice(scroll=false){
 const sim=el('simulator'),previousScroll=sim.querySelector('.sim-content')?.scrollTop??0,navScroll=sim.querySelector('.sim-nav')?.scrollTop??0;
 if(scroll&&guide.step&&compact.matches)simMenuOpen=!guide.pending&&guide.step.target.startsWith('nav:');
 if(!compact.matches||guide.state.modal)simMenuOpen=false;
 sim.dataset.theme=guide.state.settings.theme;sim.style.setProperty('--sd-opacity',1-Math.min(70,Math.max(0,Number(guide.state.settingsDraft?.transparency??guide.state.settings.transparency)))/100);sim.classList.toggle('collapsed',!compact.matches&&!!guide.state.collapsed);sim.classList.toggle('has-background',!!guide.state.settings.background);el('practice-context').disabled=guide.isGuided;el('practice-context').value=guide.state.business;sim.innerHTML=renderSimulator(guide,{compact:compact.matches,menuOpen:simMenuOpen});sim.dataset.transitioning=String(performance.now()<transitionUntil);if(guide.step)sim.querySelectorAll('[data-action],[data-key],form,[data-target],[data-reading-continue]').forEach(n=>n.dataset.guideStep=guide.step.id);sim.querySelectorAll('[data-search]').forEach(n=>n.readOnly=guide.isGuided&&(guide.pending||guide.step.action!=='field:'+n.dataset.key));guideView();el('mode').textContent=t(guide.isGuided?'Guided Mode':'Explore Mode · View-only');sim.classList.toggle('guided',guide.isGuided);el('simulator-section').classList.toggle('is-guided',guide.isGuided);
 sim.querySelectorAll('[data-filter-category],[data-sale-category],[data-settled],[data-history-period],[data-report-date]').forEach(node=>node.disabled=guide.isGuided);
 sim.querySelector('.sim-content').scrollTop=previousScroll;sim.querySelector('.sim-nav').scrollTop=navScroll;
 // Keep dialogs inside the visible workspace as each validated action advances.
 if(scroll&&guide.state.modal){const rect=sim.getBoundingClientRect(),header=document.querySelector('.academy-header').getBoundingClientRect(),guideRect=el('guide').getBoundingClientRect(),reserve=(compact.matches?header.height:0)+(guide.isGuided&&guideRect.left<rect.right&&guideRect.right>rect.left?el('guide').offsetHeight:0)+16;if(rect.top>reserve+8||rect.bottom<reserve+120)window.scrollBy({top:rect.top-reserve,behavior:'instant'});}
 syncOverlayBounds();
 el('expand-simulator').textContent=t(el('simulator-section').classList.contains('simulator-expanded')?'Close':'Expand workspace');
 if(!guide.isGuided&&guide.state.modal&&scroll)sim.querySelector('.sd-dialog button')?.focus({preventScroll:true});
 if(guide.step&&!guide.pending){const target=Array.from(sim.querySelectorAll('[data-target]')).find(n=>n.dataset.target===guide.step.target);if(target){target.classList.add('tour-target');if(guide.step.action.startsWith('inspect:')){target.dataset.action=guide.step.action;target.tabIndex=0;target.setAttribute('role','button');}target.setAttribute('aria-describedby','guide');if(scroll)revealTarget(target);updateSpotlight();}}
}
function updateSpotlight(){
 const sim=el('simulator'),target=sim.querySelector('.tour-target');let shade=sim.querySelector('.tour-shade');
 if(!target||!target.getClientRects().length){shade?.remove();sim.querySelector('.target-tooltip')?.remove();return;}
 if(!shade){shade=document.createElement('div');shade.className='tour-shade';shade.setAttribute('aria-hidden','true');sim.append(shade);}
 const base=sim.getBoundingClientRect(),rect=target.getBoundingClientRect(),x=Math.max(0,rect.left-base.left-6),y=Math.max(0,rect.top-base.top-6),right=Math.min(base.width,rect.right-base.left+6),bottom=Math.min(base.height,rect.bottom-base.top+6);
 shade.style.clipPath=`polygon(evenodd,0 0,100% 0,100% 100%,0 100%,0 0,${x}px ${y}px,${x}px ${bottom}px,${right}px ${bottom}px,${right}px ${y}px,${x}px ${y}px)`;
 if(!guide.step.action.startsWith('read:')){let tip=sim.querySelector('.target-tooltip');if(!tip){tip=document.createElement('div');tip.className='target-tooltip';tip.id='target-instruction';tip.setAttribute('role','note');sim.append(tip);}tip.textContent=instructionFor(guide.step)+(guide.message?' '+t(guide.message.key):'');const width=Math.min(300,innerWidth-24);tip.style.width=width+'px';tip.style.left=Math.max(12,Math.min(innerWidth-width-12,rect.left))+'px';const minTop=compact.matches?document.querySelector('.academy-header').getBoundingClientRect().bottom+8:12,below=rect.bottom+10,above=rect.top-tip.offsetHeight-10;tip.style.top=Math.max(minTop,Math.min(innerHeight-tip.offsetHeight-12,below+tip.offsetHeight<innerHeight-12?below:above))+'px';target.setAttribute('aria-describedby',tip.id);}

}
function simulatorMenu(open,returnFocus=false){
 simMenuOpen=open;renderPractice();
 if(open){const target=el('simulator').querySelector('.sim-nav .tour-target,.sim-nav [aria-current=page]');if(target)revealTarget(target);}
 else if(returnFocus)el('simulator').querySelector('[data-action="shell:toggle"]')?.focus({preventScroll:true});
}
function navigate(){closeCategory(false);academyMenu(false);simMenuOpen=false;el('simulator-section').classList.remove('simulator-expanded');document.body.classList.remove('workspace-expanded');el('expand-simulator').setAttribute('aria-pressed','false');const next=location.hash.slice(1)||'home';view=['home','explore','questions','lessons'].includes(next)?next:'home';query='';level='all';el('home').hidden=view!=='home';el('library').hidden=!['questions','lessons'].includes(view);top();home();if(!el('library').hidden)library();renderPractice();window.scrollTo({top:0,left:0,behavior:'instant'});}
function openForm(s,kind){s.modal={kind,draft:kind==='settings'?clone(s.settings):{...(kind==='products'?{category:s.categories[0].name,unit:'Pack',stock:0,minStock:5,price:0,cost:0}:{}),...(kind==='gaming'?{rate:18}:{}),...(kind==='services'?{status:'Pending'}:{}),date:'2026-10-11'}};}
function openOrder(s,ids=[],old){s.modal={kind:'order',draft:old?clone(old):{id:'PRACTICE-'+(s.orders.length+1),supplier:'',status:'Ordered',amount:0,paid:0,items:ids.map(id=>{const p=s.products.find(p=>p.id===id);return {id,quantity:Math.max(1,p.minStock*2-p.stock),received:0,applied:0,cost:p.cost};})}};}
function perform(action,target){
 if(!canAct(target)&&action!=='shell:toggle')return;
 if(action==='shell:toggle'){if(compact.matches)simulatorMenu(!simMenuOpen);else{guide.state.collapsed=!guide.state.collapsed;renderPractice();}return;}
 const hadModal=!!guide.state.modal;
 if(!hadModal&&target)modalReturnTarget=target.dataset.target??target.dataset.action;
 if(compact.matches&&action.startsWith('nav:'))simMenuOpen=false;
 const mutate=s=>{
  if(action.startsWith('quick:add:')){const id=action.slice(10);s.saleDraft.quantities[id]??='';s.quickSearch='';return;}
  if(action==='quick:bill'){s.modal={kind:'receipt',saleId:'IKY-PRACTICE-BILL',format:s.quickBill.format};return;}
  if(action==='quick:preferences'){return;}
  if(action==='quick:search-all'){s.saleCategory='';return;}
  if(action.startsWith('supplier:account:')){s.modal={kind:'supplier-account',supplierId:action.slice(17),draft:{date:'2026-10-11'}};return;}
  if(action.startsWith('order:account:')){s.modal={kind:'supplier-account',orderId:action.slice(14),draft:{orderId:action.slice(14),date:'2026-10-11'}};return;}
  if(action.startsWith('return:')){s.modal={kind:action==='return:sale'?'sale-return':'purchase-return',draft:{kind:action==='return:sale'?'sale-return':'purchase-return',condition:'sellable',settlement:'balance'}};return;}
  if(action.startsWith('replacement:')){s.modal={kind:'replacement',draft:{returnId:action.slice(12)}};return;}
  if(action==='master:open'){if(s.role!=='master')throw Error('Only a Master Device can change permissions.');s.modal={kind:'permissions',draft:{}};return;}
  if(action==='master:refresh'){if(s.role!=='master')throw Error('Only a Master Device can change permissions.');return;}
  if(action==='updates:check'){s.updateChecked=true;return;}
  if(action==='help:academy'){s.inspected='academy';return;}
  if(action==='shell:search'){s.screen='inventory';s.modal=null;return;}
  if(action.startsWith('edit:')){const [,kind,id]=action.split(':');const list=kind==='orders'?s.customOrders:s[kind];s.modal={kind,draft:clone(list.find(r=>r.id===id))};return;}
  if(action.startsWith('category:')){const id=action.slice(9);s.categoryFilter=s.categoryFilter===id?'all':id;return;}
  if(action.startsWith('category-product:')){openForm(s,'products');s.modal.draft.category=s.categories.find(c=>c.id===action.slice(17)).name;return;}
  if(action.startsWith('category-edit:')){s.modal={kind:'categories',draft:clone(s.categories.find(c=>c.id===action.slice(14)))};return;}
  if(action.startsWith('customer:history:')||action.startsWith('credit:detail:')){s.modal={kind:action.startsWith('credit')?'credit':'customer-history',customerId:action.split(':').at(-1)};return;}
  if(action.startsWith('repayment:')){openForm(s,'repayment');s.modal.draft.name=s.customers.find(c=>c.id===action.slice(10)).name;s.modal.draft.payment='Cash';return;}
  if(action.startsWith('sale:detail:')){s.modal={kind:'receipt',saleId:action.slice(12)};return;}
  if(action.startsWith('barcode:')){s.modal={kind:'barcode',productId:action.slice(8)};return;}
  if(action.startsWith('service:complete:')){s.modal={kind:'services',draft:{...clone(s.services.find(j=>j.id===action.slice(17))),status:'Completed',completing:true}};return;}
  if(action.startsWith('theme:')){s.settings.theme=action.slice(6);return;}
  if(action==='branding:profile'){s.settings.profile=true;return;}
  if(action==='branding:background'){s.settings.background='shopdesk-cat';return;}
  if(action==='branding:remove-profile'){s.settings.profile=false;return;}
  if(action==='branding:remove-background'){s.settings.background='';return;}
  if(action==='reset:preview'){s.modal={kind:'reset'};return;}
  if(action.startsWith('notes:')){s.notesTab=action.slice(6);return;}
  if(action.startsWith('note:done:')){const n=s.notes.find(n=>n.id===action.slice(10));n.done=!n.done;return;}
  if(action.startsWith('report:')){s.reportTab=action.slice(7);return;}
  if(action.startsWith('chart:')){s.chartMode=action.slice(6);return;}
  if(action.startsWith('receipt:format:')){s.modal.format=action.slice(15);return;}
  if(action==='receipt:print'){window.print();return;}
  if(action==='sale:scan'){const p=s.products.find(p=>p.barcode===s.saleDraft.barcode);if(!p)throw Error('Choose a product.');s.saleDraft.quantities[p.id]=(s.saleDraft.quantities[p.id]??0)+1;return;}

  if(action.startsWith('nav:')){s.screen=action.slice(4);s.modal=null;s.inspected=null;s.search='';return;}
  if(action.startsWith('tab:')){s.tab=action.slice(4);s.inspected=null;return;}
  if(action.startsWith('open:'))return openForm(s,action.slice(5));
  if(action==='close'){s.modal=null;s.inspected=null;return;}
  if(action==='dashboard:low-stock'){s.screen='inventory';return;}
  if(action.startsWith('inspect:')){s.inspected=action.slice(8);return;}
  if(action==='report:financial'){s.inspected='financial';return;}
  if(action==='credit:detail'){s.inspected='credit';return;}
  if(action==='sale:detail'){s.modal={kind:'receipt'};return;}
  if(action==='receipt:preview'){s.inspected='receipt';return;}
  if(action.startsWith('supplier:orders')){s.screen='shop-orders';return;}
  if(action==='order:new')return openOrder(s);
  if(action==='order:edit'){const old=s.orders.find(o=>o.id===(target?.dataset.orderId??s.orders[0].id));if(old)openOrder(s,[],old);return;}
  if(action.startsWith('order:add:')){const id=action.slice(10),p=s.products.find(p=>p.id===id);if(!s.modal?.draft||!p)throw Error('Choose a product.');s.modal.draft.items.push({id,quantity:'',received:0,applied:0,cost:p.cost});return;}
  if(action.startsWith('order:remove:')){const id=action.slice(13);s.modal.draft.items=s.modal.draft.items.filter(i=>i.id!==id);return;}
  if(action==='order:receive-all'){s.modal.draft.items.forEach(i=>i.received=i.quantity);return;}
  if(action==='order:multiple'){s.multiple=!s.multiple;s.selected=[];return;}
  if(action.startsWith('order:select:')){const id=action.slice(13);s.selected=s.selected.includes(id)?s.selected.filter(i=>i!==id):[...s.selected,id];return;}
  if(action==='order:from-low')return openOrder(s,s.selected);
  if(action.startsWith('order:low:'))return openOrder(s,[action.slice(10)]);
  if(action==='order:history'){s.orderTab='history';return;}
  if(action==='order:active'){s.orderTab='active';return;}
  if(action.startsWith('backup:')&&['export','restore'].includes(action.slice(7))){s.modal={kind:'backup',direction:action.slice(7),preview:false};return;}
  if(action==='backup:preview'){s.modal.preview=true;s.inspected='backup';return;}
  if(action==='backup:confirm'){if(s.modal.direction==='export'){const url=URL.createObjectURL(new Blob([JSON.stringify({training:true,settings:s.settings,products:s.products},null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='shopdesk-academy-demo-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}s.modal=null;return;}
  if(action==='import:open'){s.modal={kind:'import'};return;}
  if(action==='import:detect'){s.import.loaded=true;return;}
  if(action==='import:preview'){s.import.preview=true;return;}
  if(action==='import:validate'){s.import.validated=true;s.import.error=s.import.mapping!=='correct';s.import.mapped=!s.import.error;return;}
  if(action==='import:confirm'){s.import.confirmed=true;return;}
  if(action==='import:apply')return applyDemoImport(s);
  throw Error('Follow the highlighted action first.');
 };
 // Explore opens UI and previews, while operations that alter records stay locked.
 const viewOnly=/^(quick:search-all$|supplier:account:|order:account:|return:|replacement:|master:|updates:|help:|shell:|edit:|category:|category-product:|category-edit:|customer:history:|credit:detail:|repayment:|barcode:|service:complete:|sale:detail:|notes:|chart:|reset:preview|nav:|tab:|open:|inspect:|order:(new|edit|multiple|history|active|low:)|supplier:orders|receipt:format:|receipt:print|sale:detail|credit:detail|dashboard:|report:|receipt:|backup:(export|restore|preview)$|import:open$|close$)/.test(action);
 if(!guide.isGuided&&!viewOnly){toast('Start a question to unlock this action.');return;}
 advance(action,mutate,target);renderPractice(true);if(action==='quick:search-all')el('simulator').querySelector('[data-quick-search]')?.focus();
 if(hadModal&&!guide.state.modal&&!guide.isGuided)el('simulator').querySelector('[data-target="'+CSS.escape(modalReturnTarget)+'"]')?.focus({preventScroll:true});
}
function updateField(node){const s=guide.state,key=node.dataset.key,value=node.type==='checkbox'?String(node.checked):node.value;
 if(guide.pending)return;
 if(key==='quick-search'||key==='sales-search'){s.quickSearch=value;const matches=el('simulator').querySelector('.quick-matches');if(matches)matches.innerHTML=quickMatches(s);return;}
 if(node.dataset.search){if(guide.isGuided&&guide.step.action!=='field:'+key)return;s.searches[node.dataset.search]=value;const region=el('simulator').querySelector('.record-results');if(region)region.innerHTML=records(s,guide);return;}
 if(!guide.isGuided||guide.step.action!=='field:'+key)return;
 if(key==='receiptFormat'){s.quickBill.format=value;return;}
 if(key==='exchange'){s.modal.draft.exchange=node.checked;return;}
 if(key==='mapping'){s.import.mapping=value;s.import.validated=false;s.import.confirmed=false;return;}
 if(key==='product-search'){s.orderProductSearch=value;return;}
 if(key.startsWith('sold:')){s.saleDraft.quantities[key.slice(5)]=value;const p=s.products.find(p=>p.id===key.slice(5)),line=el('simulator').querySelector('[data-sale-line="'+p.id+'"]');if(line)line.textContent='₹'+(Number(value)*p.price);return;}
 if(s.screen==='daily-sales'&&!s.modal){if(key==='sale-customer')s.saleDraft.name=value;else if(key==='sale-phone')s.saleDraft.phone=value;else if(key==='barcode-input')s.saleDraft.barcode=value;else s.saleDraft[key]=value;return;}
 if(key.includes(':')){const [field,id]=key.split(':');s.modal.draft.items.find(i=>i.id===id)[field]=value;}
 else if(s.modal?.draft)s.modal.draft[key]=value;
 else if(s.screen==='settings'){s.settingsDraft??=clone(s.settings);s.settingsDraft[key]=value;}
}
function finishField(node){if(!guide.isGuided||!canAct(node))return;updateField(node);const value=node.type==='checkbox'?String(node.checked):node.value;if(advance('field:'+node.dataset.key,()=>{},node,value))renderPractice(true);else{let alert=el('guide').querySelector('.guide-error');if(!alert){alert=document.createElement('p');alert.className='guide-error';alert.setAttribute('role','alert');el('guide').querySelector('.instruction').after(alert);}alert.textContent=t(guide.message.key);updateSpotlight();}}
function commitField(node){if(performance.now()>=transitionUntil){finishField(node);return;}if(node.dataset.commitQueued)return;node.dataset.commitQueued='true';setTimeout(()=>{if(node.isConnected&&node.dataset.guideStep===guide.step?.id)finishField(node);},Math.max(0,transitionUntil-performance.now())+5);}
document.addEventListener('pointerdown',e=>{if(e.target.closest('[data-guide]'))e.preventDefault();if(!e.target.closest('.academy-header'))academyMenu(false);});
document.addEventListener('input',e=>{if(e.target.matches('#simulator [data-key]')){e.target.dataset.edited='true';updateField(e.target);}});
document.addEventListener('change',e=>{
 if(e.target.id==='learning-level'){level=e.target.value;catalog();return;}
 if(e.target.id==='language'||e.target.hasAttribute('data-simulator-language')||e.target.hasAttribute('data-library-language')){setLanguage(e.target.value);top();home();if(!el('library').hidden)library();renderPractice();if(categoryOpen)el('category-dialog').querySelector('[data-library-language]')?.focus();return;}
 if(e.target.id==='practice-context'){guide.exit();guide.state.business=e.target.value;renderPractice();return;}
 if(e.target.hasAttribute('data-filter-category')){guide.state.categoryFilter=e.target.value;renderPractice();return;}
 if(e.target.hasAttribute('data-sale-category')){guide.state.saleCategory=e.target.value;renderPractice();return;}
 if(e.target.hasAttribute('data-settled')){guide.state.includeSettled=e.target.checked;renderPractice();return;}
 if(e.target.hasAttribute('data-history-period')){guide.state.historyPeriod=e.target.value;renderPractice();return;}
 if(e.target.hasAttribute('data-report-date')){guide.state[e.target.dataset.reportDate==='from'?'reportFrom':'reportTo']=e.target.value;renderPractice();return;}
 if(e.target.matches('[data-config="format"]')&&guide.isGuided){guide.state.import.format=e.target.value;return;}
 if(e.target.matches('#simulator select[data-key], #simulator input[type="date"][data-key], #simulator input[type="checkbox"][data-key]')&&guide.isGuided&&guide.step.action==='field:'+e.target.dataset.key)commitField(e.target);
});
document.addEventListener('click',e=>{
 if(e.target.closest('[data-category-close]')||e.target===el('category-dialog')){closeCategory();return;}
 const bubble=e.target.closest('[data-category]');if(bubble){openCategory(bubble.dataset.category);return;}
 if(guide.isGuided&&e.detail>1&&e.target.closest('#simulator,[data-reading-continue]')){e.preventDefault();return;}
 const localLink=e.target.closest('a[href^="#"]');if(localLink&&['#home','#explore','#questions','#lessons'].includes(localLink.getAttribute('href'))&&localLink.getAttribute('href')===location.hash){e.preventDefault();navigate();return;}
 if(e.target.closest('[data-continue]')){closeCategory(false);transitionUntil=0;if(guide.resume([...questions,...lessons])){el('simulator-section').scrollIntoView({block:'start',behavior:'instant'});renderPractice(true);refreshProgress();}return;}
 if(e.target.closest('#academy-appearance')){const theme=document.body.dataset.academyTheme==='light'?'midnight':'light';document.body.dataset.academyTheme=theme;try{browserStorage?.setItem('shopdesk-academy:appearance',theme);}catch{}return;}
 if(e.target.closest('#academy-menu')){academyMenu(el('academy-menu').getAttribute('aria-expanded')!=='true');return;}
 if(e.target.closest('[data-layout="close-navigation"]')){simulatorMenu(false,true);return;}
 if(e.target.closest('#top-nav a'))academyMenu(false);
 if(e.target.closest('#expand-simulator')){const expanded=el('simulator-section').classList.toggle('simulator-expanded');el('expand-simulator').setAttribute('aria-pressed',String(expanded));el('expand-simulator').textContent=t(expanded?'Close':'Expand workspace');document.body.classList.toggle('workspace-expanded',expanded);syncOverlayBounds();if(guide.step&&!guide.pending){const target=el('simulator').querySelector('.tour-target');if(target)revealTarget(target);}return;}
 const start=e.target.closest('[data-start]');if(start){closeCategory(false);transitionUntil=0;guide.start([...questions,...lessons].find(q=>q.id===start.dataset.start));home();el('simulator-section').classList.add('is-guided');el('simulator-section').scrollIntoView({block:'start',behavior:'instant'});renderPractice(true);if(compact.matches){el('guide').scrollIntoView({block:'start',behavior:'instant'});syncOverlayBounds();const target=el('simulator').querySelector('.tour-target');if(target)revealTarget(target);}return;}
 if(e.target.closest('[data-clear-search]')){query='';el('question-search').value='';catalog();el('question-search').focus();return;}
 const g=e.target.closest('[data-guide]');if(g){if(g.dataset.guide==='continue'){if(!canAct(g))return;const before=guide.step?.id;guide.next();if(before!==guide.step?.id)holdTransition();}else if(g.dataset.guide==='hint')guide.hint=!guide.hint;else {transitionUntil=0;guide[g.dataset.guide]();}if(g.dataset.guide==='exit')simMenuOpen=false;renderPractice(true);refreshProgress();return;}
 const action=e.target.closest('#simulator [data-action]');if(action&&!action.disabled)perform(action.dataset.action,action);
});
function submitPractice(form){if(!guide.isGuided||!canAct(form))return;const kind=form.dataset.form;advance('save:'+kind,s=>{if(kind==='supplier-payment')return supplierPayment(s,s.modal.draft);if(['sale-return','purchase-return'].includes(kind))return saveReturn(s,s.modal.draft);if(kind==='replacement')return receiveReplacement(s,s.modal.draft);if(kind==='permissions'){if(s.role!=='master')throw Error('Only a Master Device can change permissions.');s.permissions[s.modal.draft.device]=clone(s.modal.draft);s.modal=null;return;}return kind==='daily-sale'?saveDailySale(s):kind==='order'?saveOrder(s,s.modal.draft):saveRecord(s,kind,kind==='settings'?(s.settingsDraft??s.settings):s.modal.draft);},form);renderPractice(true);}
document.addEventListener('submit',e=>{const form=e.target.closest('#simulator form');if(!form)return;e.preventDefault();submitPractice(form);});
document.addEventListener('keydown',e=>{
 if(categoryOpen){
  if(e.key==='Tab'){const dialog=el('category-dialog'),controls=[...dialog.querySelectorAll('button:not(:disabled),select:not(:disabled),input:not(:disabled),[tabindex="0"]')].filter(node=>node.getClientRects().length),first=controls[0],last=controls.at(-1);if(first&&((e.shiftKey&&document.activeElement===first)||(!e.shiftKey&&document.activeElement===last)||!dialog.contains(document.activeElement))){e.preventDefault();(e.shiftKey?last:first).focus();}}
  if(e.key==='Enter'&&e.repeat)e.preventDefault();if(e.key==='Escape'){e.preventDefault();closeCategory();}return;
 }
 if(e.key==='Enter'&&guide.isGuided&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.isComposing){
  if(e.repeat){e.preventDefault();return;}
  if(e.target.matches('textarea,select'))return;
  if(e.target.closest('#simulator')&&!canAct(e.target.closest('[data-guide-step]'))){e.preventDefault();if(e.target.matches('input[data-key]')&&e.target.dataset.edited==='true'&&e.target.dataset.guideStep===guide.step.id)commitField(e.target);return;}
  if(guide.step.action.startsWith('read:')&&e.target.closest('.reading-step')){e.preventDefault();const before=guide.step.id;guide.next();if(before!==guide.step?.id)holdTransition();renderPractice(true);refreshProgress();return;}
  if(e.target.matches('#simulator input[data-key]')){e.preventDefault();if(guide.step.action==='field:'+e.target.dataset.key)finishField(e.target);return;}
  if(e.target.matches('[data-action][role=button]'))e.preventDefault();
 }

 const dialog=el('simulator').querySelector('.sd-dialog,.sim-sidebar[role=dialog]');
 if(e.key==='Tab'&&dialog&&!guide.isGuided){const focusable=[...dialog.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex="0"]')].filter(n=>n.getClientRects().length);const first=focusable[0],last=focusable.at(-1);if(first&&((e.shiftKey&&(document.activeElement===first||!dialog.contains(document.activeElement)))||(!e.shiftKey&&(document.activeElement===last||!dialog.contains(document.activeElement))))){e.preventDefault();revealTarget(e.shiftKey?last:first);}}
 if(e.ctrlKey&&e.key.toLowerCase()==='k'&&!dialog){e.preventDefault();perform('shell:search');el('simulator').querySelector('[data-search=inventory]')?.focus();}
 if(e.key==='Enter'&&e.target.matches('[data-action][role=button]'))perform(e.target.dataset.action,e.target);
 if(e.key==='Escape'){
  if(el('academy-menu').getAttribute('aria-expanded')==='true'){academyMenu(false,true);return;}
  if(simMenuOpen){simulatorMenu(false,true);return;}
  if(guide.state.modal){if(guide.isGuided)toast('Use Exit lesson to leave guided practice.');else{guide.state.modal=null;renderPractice();el('simulator').querySelector('[data-target="'+CSS.escape(modalReturnTarget)+'"]')?.focus({preventScroll:true});}return;}
  if(el('simulator-section').classList.contains('simulator-expanded'))el('expand-simulator').click();
 }
});
el('category-dialog').addEventListener('cancel',e=>{e.preventDefault();closeCategory();});
window.addEventListener('hashchange',navigate);
function refreshGeometry(){syncOverlayBounds();if(guide.active)updateSpotlight();}
el('simulator').addEventListener('scroll',refreshGeometry,true);window.addEventListener('scroll',refreshGeometry,{passive:true});window.addEventListener('resize',refreshGeometry);
window.visualViewport?.addEventListener('resize',()=>{refreshGeometry();const focused=document.activeElement;if(focused?.matches('.sd-dialog input,.sd-dialog select,.sd-dialog textarea'))revealTarget(focused);});window.visualViewport?.addEventListener('scroll',refreshGeometry);
new ResizeObserver(refreshGeometry).observe(el('guide'));
compact.addEventListener('change',()=>{if(!ready)return;academyMenu(false);renderPractice(true);});
const loading = el('loading');
try {
 const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
 loading.querySelector('.loading-icons').innerHTML = [icons.Store, icons.BarChart3, icons.ShoppingCart]
  .map(icon => `<span>${icon}</span>`).join('');
 const mascot = loading.querySelector('img');
 const decoded = mascot.decode().catch(() => { mascot.hidden = true; });
 await loadTranslations();
 el('loading-text').textContent = t('CAT is preparing ShopDesk Academy.');
 ready = true;
 navigate();
 await decoded;
 // Count startup work toward the intro so slow loads never wait an extra beat.
 const remaining = 780 - performance.now();
 if (!reducedMotion && remaining > 0) {
  await new Promise(resolve => setTimeout(resolve, remaining));
 }
 loading.classList.add('loaded');
 if (reducedMotion) loading.remove();
 else setTimeout(() => loading.remove(), 480);
} catch (error) {
 loading.innerHTML = '<h1>ShopDesk <span>Academy</span></h1><p>Could not load the learning workspace. Please reload the page.</p>';
 console.error(error);
}
