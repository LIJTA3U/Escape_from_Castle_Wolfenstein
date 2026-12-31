/**
 * Versioned touch layout preferences and in-game layout editor.
 * Pointer capture is isolated from gameplay while editing.
 */
import { DEFAULT_TOUCH_LAYOUT, loadTouchLayout, saveTouchLayout } from './touch-settings-storage.js';

const clone = value => JSON.parse(JSON.stringify(value));
if (typeof document !== 'undefined') {
let layout = loadTouchLayout();
const byId = id => document.getElementById(id);
const actionPad = byId('actionPad');
const stick = byId('touchStick');
const aim = byId('touchAim');
if (!actionPad || !stick) throw new Error('Touch layout anchors are missing');
const buttons = [...actionPad.querySelectorAll('button[data-action]')];
const elements = new Map([['touchStick', stick], ['touchAim', aim], ['weaponWheelPanel', byId('weaponWheel')], ...buttons.map(b => [b.dataset.action, b])].filter(([,el]) => !!el));
const styleElement = (id, value) => {
  const el = elements.get(id); if (!el) return;
  el.style.left = `${value.x}%`; el.style.top = `${value.y}%`;
  el.style.right = 'auto'; el.style.bottom = 'auto';
  el.style.transform = 'translate(-50%, -50%)';
  el.style.width = `${value.size}px`; el.style.height = `${value.size}px`;
  el.style.opacity = String(value.opacity);
};
function apply() { for (const [id, value] of Object.entries(layout)) styleElement(id, value); }
apply();

const editButton = document.createElement('button');
editButton.id = 'editControlsButton'; editButton.type = 'button'; editButton.textContent = 'EDIT CONTROLS';
editButton.className = 'touchEditEntry';
document.body.append(editButton);
const menuButtons = document.createElement('button');
menuButtons.type = 'button'; menuButtons.textContent = 'EDIT CONTROLS';
menuButtons.className = 'touchEditMenuEntry';
const menuPanel = document.querySelector('#overlay .panel');
if (menuPanel) menuPanel.append(menuButtons);
if (menuPanel && typeof MutationObserver === 'function') {
  const menuObserver = new MutationObserver(() => {
    if (menuPanel.querySelector('.touchEditMenuEntry')) return;
    const isPaused = menuPanel.classList.contains('pausedPanel');
    const isMain = menuPanel.classList.contains('pcMainMenu');
    if (!isPaused && !isMain) return;
    const entry = document.createElement('button');
    entry.type = 'button'; entry.textContent = 'EDIT CONTROLS'; entry.className = 'touchEditMenuEntry';
    entry.addEventListener('click', openEditor);
    const target = isPaused ? menuPanel.querySelector('.actions') : menuPanel.querySelector('.pcMenuToolsActions');
    target?.append(entry);
  });
  menuObserver.observe(menuPanel, { childList: true, attributes: true, attributeFilter: ['class'] });
}
const editor = document.createElement('section');
editor.id = 'touchLayoutEditor'; editor.hidden = true;
editor.innerHTML = `<div class="touchEditorPanel" role="dialog" aria-modal="true" aria-label="Редактор мобильного управления">
 <header><b>МОБИЛЬНОЕ УПРАВЛЕНИЕ</b><span>Перетаскивай элементы · измени параметры</span></header>
 <div class="touchEditorBody"><div class="touchEditorList" id="touchEditorList"></div>
 <div class="touchEditorSettings"><label>Элемент <select id="touchSelected"></select></label>
 <label>Размер <input id="touchSize" type="range" min="36" max="180" value="68"></label>
 <label>Прозрачность <input id="touchOpacity" type="range" min="15" max="100" value="72"></label>
 <p>Положение меняется перетаскиванием элемента на игровом поле.</p></div></div>
 <footer><button data-editor="save">SAVE</button><button data-editor="reset">RESET</button><button data-editor="cancel">CANCEL</button><button data-editor="exit">EXIT</button></footer>
 </div>`;
document.body.append(editor);
const select = editor.querySelector('#touchSelected');
const sizeInput = editor.querySelector('#touchSize');
const opacityInput = editor.querySelector('#touchOpacity');
const list = editor.querySelector('#touchEditorList');
const labels = {touchStick:'JOYSTICK',touchAim:'AIM AREA',weaponWheelPanel:'WEAPON WHEEL PANEL',fire:'FIRE',jump:'JUMP',crouch:'CROUCH',melee:'MELEE',knife:'KNIFE',reload:'RELOAD',grenade:'GRENADE',interact:'USE / INTERACT',throw:'DROP WEAPON',peek:'PEEK',weaponWheel:'WEAPON WHEEL'};
for (const [id,label] of Object.entries(labels)) {
 if (!elements.has(id)) continue;
 const option=document.createElement('option'); option.value=id; option.textContent=label; select.append(option);
 const item=document.createElement('button'); item.type='button'; item.textContent=label; item.dataset.select=id; list.append(item);
}
let editing=false, snapshot=null, selected=select.value || 'fire', drag=null, wheelWasHidden=true;
function refreshEditor() {
 selected=select.value; const v=layout[selected]; if(!v)return;
 sizeInput.value=String(v.size); opacityInput.value=String(Math.round(v.opacity*100));
 list.querySelectorAll('button').forEach(b=>b.classList.toggle('selected',b.dataset.select===selected));
}
select.addEventListener('change',refreshEditor);
list.addEventListener('click',e=>{const b=e.target.closest('[data-select]');if(b){select.value=b.dataset.select;refreshEditor();}});
sizeInput.addEventListener('input',()=>{layout[selected].size=Number(sizeInput.value);apply();});
opacityInput.addEventListener('input',()=>{layout[selected].opacity=Number(opacityInput.value)/100;apply();});
function openEditor() {
 if(editing)return; editing=true; snapshot=clone(layout); wheelWasHidden=byId('weaponWheel')?.hidden ?? true; if(byId('weaponWheel'))byId('weaponWheel').hidden=false;
 editor.hidden=false; editor.classList.add('active');
 document.body.classList.add('touch-layout-editing');
 for(const [id,el] of elements){el.classList.add('touch-edit-target');el.dataset.editId=id;}
 refreshEditor();
}
function closeEditor(keep) {
 if(!editing)return;
 if(!keep)layout=clone(snapshot);
 apply(); editing=false; snapshot=null; if(byId('weaponWheel'))byId('weaponWheel').hidden=wheelWasHidden;
 editor.hidden=true; editor.classList.remove('active');
 document.body.classList.remove('touch-layout-editing');
 for(const el of elements.values())el.classList.remove('touch-edit-target');
}
function save(){saveTouchLayout(layout);closeEditor(true);}
editor.addEventListener('click',e=>{
 const action=e.target.closest('[data-editor]')?.dataset.editor;
 if(action==='save')save();
 if(action==='reset'){layout=clone(DEFAULTS);apply();refreshEditor();}
 if(action==='cancel'||action==='exit')closeEditor(false);
});
const startDrag=e=>{
 if(!editing)return;
 const el=e.target.closest('[data-edit-id]'); if(!el)return;
 e.preventDefault(); e.stopImmediatePropagation();
 const id=el.dataset.editId; selected=id;select.value=id;refreshEditor();
 drag={id,pointerId:e.pointerId};
 try{el.setPointerCapture(e.pointerId)}catch{}
};
const moveDrag=e=>{
 if(!drag||drag.pointerId!==e.pointerId)return;
 e.preventDefault();e.stopImmediatePropagation();
 const rect=document.getElementById('shell').getBoundingClientRect();
 const v=layout[drag.id];
 v.x=Math.max(2,Math.min(98,(e.clientX-rect.left)/rect.width*100));
 v.y=Math.max(5,Math.min(95,(e.clientY-rect.top)/rect.height*100));
 apply();
};
const endDrag=e=>{if(drag?.pointerId===e.pointerId)drag=null;};
for(const el of elements.values()){
 el.addEventListener('pointerdown',startDrag,true);
 el.addEventListener('pointermove',moveDrag,true);
 el.addEventListener('pointerup',endDrag,true);
 el.addEventListener('pointercancel',endDrag,true);
}
editButton.addEventListener('click',openEditor);
menuButtons.addEventListener('click',openEditor);
document.querySelectorAll('.touchEditMenuEntry').forEach(b=>b.addEventListener('click',openEditor));
window.addEventListener('orientationchange',()=>{if(!editing)apply();});
window.addEventListener('blur',()=>{drag=null;});

}
