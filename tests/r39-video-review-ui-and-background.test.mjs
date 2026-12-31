import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createWorldRendererSystems } from '../js/modules/world/world-renderer-systems.js';
import { createStoryMissionPanel } from '../js/modules/ui/story-mission-panel.js';

function makeElement(id) {
  const listeners = new Map();
  const element = {
    id, hidden: id === 'storyMissionPanel', textContent: '', innerHTML: '', dataset: {}, style: {},
    attributes: {}, children: [],
    addEventListener(type, fn) { listeners.set(type, fn); },
    removeEventListener(type, fn) { if (listeners.get(type) === fn) listeners.delete(type); },
    setAttribute(name, value) { this.attributes[name] = value; },
    querySelector(selector) {
      if (selector !== '[data-mission-chevron]') return null;
      return { replaceChildren: node => { this.chevron = node.textContent; } };
    },
    click() { listeners.get('click')?.(); },
    get listenerCount() { return listeners.size; }
  };
  return element;
}

function makeMissionDocument() {
  const elements = new Map(['storyMissionToggle','storyMissionToggleText','storyMissionPanel','storyMissionDetails','storyMissionChecklist','storyMissionText','storySabotageMeter','storySabotageFill']
    .map(id => [id, makeElement(id)]));
  return {
    elements,
    getElementById: id => elements.get(id) || null,
    createTextNode: textContent => ({ textContent })
  };
}

test('video-review biome selector keeps castle out of the river band and gates sawmill on actual riverCrossed', () => {
  const world = createWorldRendererSystems({ ctx: {}, game: {}, documentRef: null });
  const zone = world.selectStoryBackgroundZone;
  assert.equal(zone('endless', 12000, { riverCrossed: false }), 'endless', 'Endless keeps its original background system');
  assert.equal(zone('story', 5400, null), 'castle');
  assert.equal(zone('story', 6000, null), 'perimeter');
  assert.equal(zone('story', 7131, { riverCrossed: false }), 'river');
  assert.equal(zone('story', 10169, { riverCrossed: false }), 'river', 'distance alone must not show the sawmill before crossing');
  assert.equal(zone('story', 10169, { riverCrossed: true }), 'sawmill');
});

test('Story mission journal stays beside HUD switches, shows one current objective and expands/collapses safely', () => {
  const documentRef = makeMissionDocument();
  let mode = 'story';
  let sabotage = { status: 'idle', progress: 0 };
  let save = { phase: 'riverApproach', bridge: { mechanismActivated: false, motorAvailable: true },
    escape: { riverApproachReached: true }, completedObjectives: [], optional: {} };
  const journal = createStoryMissionPanel({ documentRef, getMode: () => mode, getCampaignSave: () => save, getSabotageState: () => sabotage });
  const toggle = documentRef.elements.get('storyMissionToggle');
  const panel = documentRef.elements.get('storyMissionPanel');
  const details = documentRef.elements.get('storyMissionDetails');
  const text = documentRef.elements.get('storyMissionText');
  const list = documentRef.elements.get('storyMissionChecklist');
  journal.update();
  assert.equal(toggle.hidden, false);
  assert.equal(panel.hidden, true, 'the full journal is collapsed by default');
  assert.equal(details.hidden, true);
  assert.equal(documentRef.elements.get('storyMissionToggleText').textContent, 'ЦЕЛИ',
    'the compact control stays short; the title tooltip and expanded journal hold the full objective');
  assert.equal(text.textContent, 'НАЙТИ СПОСОБ ПЕРЕСЕЧЬ РЕКУ');
  sabotage = { status: 'running', progress: .4 };
  journal.update();
  assert.equal(documentRef.elements.get('storySabotageMeter').hidden, false);
  assert.equal(documentRef.elements.get('storySabotageFill').style.width, '40%');
  sabotage = { status: 'idle', progress: 0 };
  journal.update();
  toggle.click();
  assert.equal(panel.hidden, false);
  assert.equal(details.hidden, false);
  assert.ok(list.innerHTML.includes('is-active'), 'one current objective is highlighted in the journal');
  assert.equal(toggle.attributes['aria-expanded'], 'true');
  save = { ...save, phase: 'bridgeLowering', bridge: { mechanismActivated: true, motorAvailable: true } };
  journal.update();
  assert.ok(list.innerHTML.includes('Опустить подъёмный мост'));
  assert.match(list.innerHTML, /class="[^"]*is-active[^"]*" data-objective-id="bridge-lowered"/,
    'the bridge task, rather than the generic river task, is highlighted after motor activation');
  toggle.click();
  assert.equal(panel.hidden, true);
  assert.equal(details.hidden, true);
  mode = 'endless';
  journal.update();
  assert.equal(toggle.hidden, true);
  assert.equal(panel.hidden, true);
  assert.equal(journal.expanded, false, 'switching modes resets the journal to compact state');
  assert.equal(toggle.listenerCount, 1);
  journal.dispose();
  assert.equal(toggle.listenerCount, 0);
});

test('Story world systems do not overwrite the single mission-objective adapter', async () => {
  for (const file of ['../js/modules/story/totenkopf-base-system.js', '../js/modules/story/story-river-system.js', '../js/modules/story/story-sawmill-system.js']) {
    const source = await readFile(new URL(file, import.meta.url), 'utf8');
    assert.doesNotMatch(source, /getElementById\?\.\('storyMissionText'\)/, `${file} must not write the primary objective text directly`);
  }
  const panel = await readFile(new URL('../js/modules/ui/story-mission-panel.js', import.meta.url), 'utf8');
  assert.match(panel, /getChapterOneObjectivePresentation\(save, sabotage\)/);
  assert.match(panel, /title\.textContent = objective\.title/);
});

test('PC main menu and WolfGame story-spawn API have explicit dedicated entry points', async () => {
  const menu = await readFile(new URL('../js/modules/ui/menu-controller.js', import.meta.url), 'utf8');
  const consoleSource = await readFile(new URL('../js/modules/ui/developer-console.js', import.meta.url), 'utf8');
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(menu, /classList\.toggle\('pcMenuOverlay', kind === 'start'\)/);
  assert.match(menu, /className = kind === 'start' \? 'pcMainMenu'/);
  assert.match(menu, /continueStoryBtn/);
  assert.match(menu, /newCampaignBtn/);
  assert.match(menu, /introReplayBtn/);
  assert.match(menu, /assets\/ui\/escape-from-castle-wolfenstein-logo\.svg\?v=4\.77\.0/);
  assert.match(html, /id="storyMissionToggle"/);
  assert.match(html, /id="hudModeToggle"/);
  assert.match(html, /id="playerRenderToggle"/);
  assert.match(html, /id="storyMissionToggleText"/);
  const architecture = await readFile(new URL('../js/modules/world/building-renderer.js', import.meta.url), 'utf8');
  for (const role of ['industrial-approach','rocket-command','tesla-laboratory','radio-bunker']) assert.ok(architecture.includes(role));
  assert.match(architecture, /TOTENKOPF · AUSSENWACHE/);
  assert.match(architecture, /NORTH GATE \/ ARMOURED SECURITY BLOCK/);
  assert.match(architecture, /TOTENKOPF · HOCHSPANNUNG/);
  assert.match(architecture, /TESLA TEST HALL \/ INSULATED COIL CHAMBER/);
  assert.match(architecture, /TOTENKOPF · FUNKZENTRALE/);
  assert.match(architecture, /LONG RANGE RADIO \/ REINFORCED COMMAND BUNKER/);
  assert.match(architecture, /drawTotenkopfRocketCommandHall/);
  for (const command of ['spawnTotenkopfFacility','spawnTotenkopfIndustrialApproach','spawnTotenkopfRocketHall',
    'spawnTotenkopfTeslaLab','spawnTotenkopfRadioBunker','spawnStoryRiver','spawnSawmill','spawnKessler','getStoryStatus']) {
    assert.ok(consoleSource.includes(`api.${command}`), `${command} is exposed on WolfGame`);
  }
  assert.match(consoleSource, /debug spawn never completes objectives/);
});


test('video-review damage flash is restrained and does not wash out the whole combat scene', async () => {
  const source = await readFile(new URL('../js/modules/world/world-renderer.js', import.meta.url), 'utf8');
  assert.match(source, /Math\.min\(\.12, flash \* \.5\)/,
    'full-screen impact flash is capped at 12 percent alpha');
  const damage = await readFile(new URL('../js/modules/player/player-damage-feedback-renderer.js', import.meta.url), 'utf8');
  assert.match(damage, /edge gradients keep the cue/);
  assert.match(damage, /lowHealthPulse/);
});

test('video-review Canvas gait plants both boots at rest and scales foot lift only with movement speed', async () => {
  const { resolveCanvasGaitPose } = await import('../js/modules/player/player-renderer.js');
  const idle = resolveCanvasGaitPose(1.7, 0);
  assert.equal(idle.strength, 0);
  assert.equal(idle.leftLift, 0);
  assert.equal(idle.rightLift, 0);
  assert.equal(idle.leftSwing, 0);
  assert.equal(idle.rightSwing, 0);
  const half = resolveCanvasGaitPose(0, 6.6);
  assert.equal(half.strength, .5);
  assert.equal(half.leftLift, 2);
  assert.equal(half.rightLift, 0);
  const full = resolveCanvasGaitPose(0, 13.2);
  assert.equal(full.strength, 1);
  assert.equal(full.leftLift, 4);
  assert.equal(full.rightLift, 0);
});

test('video-review Canvas weapon renderer has distinct mechanical detail passes for MP40, shotgun, MP-43 and Rail Cannon', async () => {
  const source = await readFile(new URL('../js/modules/weapons/weapon-renderer.js', import.meta.url), 'utf8');
  assert.match(source, /Folding stock, perforated barrel shroud and ribbed stick magazine/);
  assert.match(source, /selectedWeaponIndex===2/);
  assert.match(source, /ctx\.moveTo\(-27,-5\)/);
  assert.match(source, /ctx\.arc\(61,-9,1\.6/);
  assert.match(source, /Distinct angled wooden buttstock, curved magazine/);
  assert.match(source, /Experimental Rail Cannon: twin conductive rails/);
  assert.match(source, /RTCW-style Tesla Gun: insulated dark receiver/);
});

test('castle backdrop restores the historical German Empire black-white-red tricolour banners without additional insignia', async () => {
  const source = await readFile(new URL('../js/modules/world/world-renderer-systems.js', import.meta.url), 'utf8');
  assert.match(source, /German Empire black-white-red horizontal tricolour banners/);
  assert.match(source, /ctx\.fillStyle='#17191a';ctx\.fillRect\(bx\+1,-330,52,17\)/);
  assert.match(source, /ctx\.fillStyle='#ece8dc';ctx\.fillRect\(bx\+1,-313,52,17\)/);
  assert.match(source, /ctx\.fillStyle='#9c2927';ctx\.fillRect\(bx\+1,-296,52,17\)/);
});
