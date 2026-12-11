# Книжник — дизайн сюжетного босса

> **Текущий статус R52:** Книжник использует оригинальный 16-кадровый 4×4 RGBA atlas `assets/sprites/scribe/scribe-veil-atlas.png` (512×768, 128×192 per cell, floor anchor y=184). `scribe-sprite-atlas.js` selects idle/walk/cast/hit/defeat frames; the existing enemy renderer uses sprite-first composition and falls back to procedural Canvas while the atlas is loading or unavailable. The older R41 implementation-status notes below are superseded by this current implementation.

## Идентичность и визуальная реализация

Книжник (The Scribe) — авторский Story-босс, вдохновлённый архетипом Scribe из *Wolfenstein* (2009). Первоначально в R41 использовался оригинальный процедурный Canvas-рисунок. Позднее в R45 добавлен 16-кадровый атлас; runtime теперь использует sprite-first рендеринг с процедурным Canvas fallback. Образ: высокий худой оккультный офицер, бледное лицо, круглые тёмные очки, длинный тёмный мундир с высоким воротником и синяя энергия Покрова. На одежде нет эмблем, политических знаков или флагов.

## Триггер и арена

Story Mode only. Мост должен быть полностью опущен и доступен. Ящик находится на настиле; открытие выдаёт Рейлган (2 заряда), ammo belt, health и armor. После взаимодействия босс появляется на том же мосту, имеет 60 HP, и player movement is constrained between calculated bridge endpoints. Стрельба, прыжок, приседание и прицеливание остаются доступны. На победе ограничение снимается.

## Способности

- Сгусток Тени: летящий синий projectile, 1.5 damage, круговой радиус hit test 10 px, collision and closed-cover checks use existing projectile pipeline.
- Phase shift/teleport: every ~4.8s, moves to a new bridge location and becomes semi-transparent/invulnerable for 1.9s, leaving an afterimage.
- Shield: protects the boss and up to three nearby allies of types Sniffer, Looper and Geist for limited durations. Ordinary shots are blocked; Rail Cannon passes ally/self shield. Phase shift itself remains invulnerable to Rail.
- Mind control: repeatedly summons Sniffers/Loopers behind the player's visible area, with a bounded active group.

## Чёрное солнце

At 30 HP the same bridge/river/castle scene receives a blue-violet screen-space treatment for 15 seconds. Exactly 15 Geist are spawned in staggered arrivals from behind the player. A second supply crate provides Tesla Gun, ammo belt, health and armor. The world geometry is not replaced or teleported to a separate map.

## Persistence

CampaignSave v5 includes: `scribeSpawned`, `scribeDefeated`, `phaseTwoStarted`, `phaseTwoCompleted`, `scribeHp`, both crate-open flags, and `ghostsSpawned`. Re-entry restores the actor and phase state without duplicating claimed supplies or Geist. On defeat, owner projectiles and controlled summons are removed and bridge arena movement is unlocked.

## Dialogue

The Scribe speaks mainly Latin incantations with occasional German commands. Current short lines include `UMBRA VIGILAT`, `SCUTUM TENEBRIS`, `VOS IN MEA POTESTATE ESTIS`, `NON TRANSIBIS`, `SOL NIGER TE ASPICIT`, `Knie nieder`, `Du gehörst mir`, and `Haltet die Stellung`.

## Tactics

Rail Cannon pierces shield effects. Tesla Gun and Panzerfaust are high-impact options. During the Black Sun interval, track the 15-second countdown, handle Geist pressure and collect the second crate if necessary.
