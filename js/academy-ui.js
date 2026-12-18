import {t,html} from './i18n.js';

const text=key=>html(t(key));
const learningPaths=[
 ['Beginner','The everyday essentials','lesson-welcome'],
 ['Intermediate','Run your shop with confidence','lesson-supplier-payments'],
 ['Advanced','Handle the exceptions','lesson-sales-returns']
];

export function academyHome(learning,lessons){
 const completed=learning.count(lessons);
 const percent=Math.round(completed/lessons.length*100);
 const current=lessons.find(item=>item.id===learning.current?.id);
 const next=current??lessons.find(item=>!learning.completed(item.id))??lessons[0];
 const action=learning.current?'data-continue':'data-start="'+next.id+'"';

 return `
  <div class="learning-hero">
   <div class="hero-copy">
    <h1>${text('Your shop skills.')}<br><em>${text('One click better.')}</em></h1>
    <p>${text('Learn the real ShopDesk workflow in a safe, interactive practice shop.')}</p>
    <div class="hero-actions">
     <button class="primary" ${action}>${text(learning.current?'Continue Learning':'Start learning')} <span aria-hidden="true">↗</span></button>
     <a class="button" href="#questions">${text('Find an Answer')}</a>
    </div>
    <div class="hero-meta"><span>✓ ${text('Real controls, fictional records')}</span><span>✓ ${text('5 languages')}</span></div>
   </div>
   <div class="hero-companion">
    <div class="companion-orbit" aria-hidden="true"></div>
    <img src="./assets/shopdesk-cat.png" alt="" width="240" height="240">
    <span class="cat-caption"><span class="green-dot"></span>${text('Your practice buddy')}</span>
   </div>
  </div>
  <div class="learning-summary">
   <div><span class="summary-icon" aria-hidden="true">✓</span><span><strong>${completed}<small> / ${lessons.length}</small></strong><small>${text('Lessons completed')}</small></span></div>
   <div><span class="summary-icon" aria-hidden="true">↗</span><span><strong>3</strong><small>${text('Learning levels')}</small></span></div>
   <div class="overall-progress">
    <span><strong>${percent}%</strong><small>${text('Your learning journey')}</small></span>
    <progress value="${completed}" max="${lessons.length}" aria-label="${text('Overall learning progress')}"></progress>
   </div>
  </div>
  <div class="dashboard-heading">
   <h2>${text('A clear path to everyday confidence.')}</h2>
   <a href="#lessons">${text('All lessons')} <span aria-hidden="true">↗</span></a>
  </div>
  <div class="learning-path">
   ${learningPaths.map(([level,label,id])=>`
    <button class="path-card" data-start="${id}">
     <span class="path-content">
      <small>${text(level)}</small>
      <strong>${text(label)}</strong>
      <span>${text('Practice with guidance')} <span aria-hidden="true">→</span></span>
     </span>
    </button>`).join('')}
  </div>
  <div class="safe-banner">
   <span class="safe-icon" aria-hidden="true">◇</span>
   <div>
    <strong>${text('A practice shop, just for learning.')}</strong>
    <p>${text('Academy simulates ShopDesk. It does not control the installed Windows or Android app, connect to your shop, or change real records.')}</p>
   </div>
   <span class="safe-chip">${text('Demo data only')}</span>
  </div>`;
}
