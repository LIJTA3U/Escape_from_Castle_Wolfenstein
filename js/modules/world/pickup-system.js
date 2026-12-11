import { formatRocketAmmo } from '../weapons/ammo-format.js';
import { triggerPlayerPortraitReaction } from '../player/player-state.js';

/** Item motion, overlap detection and collection effects. Rewards are unchanged. */
export function createPickupSystem({
  game, rectHit, applyAmmoPickup, collectWeaponPickup,
  playGoldSound = () => {}, addParticles = () => {}, tone = () => {}, onPickupCollected = () => {}
} = {}) {
  if (!game || typeof game !== 'object' || !game.player || !Array.isArray(game.pickups)) {
    throw new TypeError('pickup system requires game state');
  }
  if (typeof rectHit !== 'function' || typeof applyAmmoPickup !== 'function'
    || typeof collectWeaponPickup !== 'function') {
    throw new TypeError('pickup system requires collision and inventory operations');
  }

  function ensureSecretArchiveDocuments() {
    for (const building of game.buildings || []) {
      const room = building.secretRoom;
      if (!room?.wallDestroyed || room.documentsCollected) continue;
      const archiveId = room.id;
      const exists = game.pickups.some(item => item.kind === 'secret_documents' &&
        item.secretArchiveId === archiveId && !item.dead && !item.gone);
      if (exists) continue;
      const floor = Math.max(0, Math.min((building.floorYs?.length || 1) - 1, Number(room.floor) || 0));
      const floorY = building.floorYs?.[floor] ?? 590;
      game.pickups.push({ id: `secret-documents-${building.id}`, x: building.x + 115,
        y: floorY - 84, w: 28, h: 26, kind: 'secret_documents', value: 6000, bob: 0,
        stayOnSurface: true, buildingId: building.id, floorIndex: floor,
        secretArchiveId: archiveId, guaranteed: true, onTable: true, dead: false, gone: false });
    }
  }

  function update({ dt, playerBox } = {}) {
    if (!Number.isFinite(dt) || dt < 0) throw new RangeError('dt must be a non-negative number');
    if (!playerBox) throw new TypeError('pickup update requires the current player collision box');

    // Repair old/malformed world states after the hidden wall has been opened.
    ensureSecretArchiveDocuments();
    const player = game.player;
    const weapons = game.weapons;
    const unlocked = game.unlocked;
    for (const pickup of game.pickups) {
      if (!pickup.stayOnSurface) pickup.bob = (Number(pickup.bob) || 0) + dt * 4;
      const pickupBox = {
        x: pickup.x,
        y: pickup.y + (pickup.stayOnSurface ? 0 : Math.sin(pickup.bob) * 5),
        w: pickup.w,
        h: pickup.h
      };
      if (!rectHit(playerBox, pickupBox)) continue;

      let collected = false;
      if (pickup.kind === 'grenade') {
        if (player.grenades < 2) {
          player.grenades = Math.min(2, player.grenades + 1);
          game.notice = 'ГРАНАТА +1';
          tone(520, .12, 'sine', .05);
          collected = true;
        }
      } else if (pickup.kind === 'health') {
        if (player.hp < player.maxHp) {
          player.hp = Math.min(player.maxHp, player.hp + 1); triggerPlayerPortraitReaction(player, 'heal', .75);
          game.notice = 'ЗАПАС ЗДОРОВЬЯ +1';
          tone(690, .2, 'sine', .06);
          collected = true;
        }
      } else if (pickup.kind === 'armor') {
        if (player.armor < player.maxArmor) {
          const added = Math.min(35, player.maxArmor - player.armor);
          player.armor += added; triggerPlayerPortraitReaction(player, 'pickup', .6);
          game.notice = 'БРОНЕЖИЛЕТ +' + Math.round(added);
          tone(760, .16, 'triangle', .05);
          collected = true;
        }
      } else if (pickup.kind === 'thulian_medallion') {
        player.hasThulianMedallion = true;
        game.notice = 'БЛАСКОВИЦ: «Что это за медальон?.. Кристаллов нет. Кесслер должен знать, что это такое.»';
        tone(410, .28, 'triangle', .05);
        addParticles(pickup.x + pickup.w * .5, pickup.y + pickup.h * .5, '#a7b6c8', 22);
        collected = true;
      } else if (pickup.kind === 'knife') {
        if (!player.hasCombatKnife) {
          player.hasCombatKnife = true;
          triggerPlayerPortraitReaction(player, 'pickup', .85);
          player.meleeMode = 'knife';
          player.knifeComboStep = 0;
          player.knifeComboTimer = 0;
          game.notice = 'БОЕВОЙ НОЖ SS ПОДОБРАН · B — КУЛАКИ / НОЖ';
          tone(880, .09, 'triangle', .045);
          addParticles(pickup.x + pickup.w * .5, pickup.y + pickup.h * .5, '#dce7e5', 12);
        } else {
          game.notice = 'БОЕВОЙ НОЖ УЖЕ ЕСТЬ';
          tone(430, .055, 'sine', .02);
        }
        collected = true;
      } else if (pickup.kind === 'mp43_bayonet') {
        if (!game.unlocked?.[3]) {
          game.notice = 'ШТЫК НЕ ПОДХОДИТ · ТРЕБУЕТСЯ MP-43';
          tone(320, .08, 'sine', .02);
          continue;
        }
        if (!player.hasMp43Bayonet) {
          player.hasMp43Bayonet = true;
          triggerPlayerPortraitReaction(player, 'bayonet', .9);
          game.notice = 'ШТЫК УСТАНОВЛЕН НА MP-43 · БЛИЖНИЙ БОЙ';
          tone(610, .1, 'metal', .04);
          addParticles(pickup.x + pickup.w * .5, pickup.y + pickup.h * .5, '#d6e0d9', 14);
        } else {
          game.notice = 'ШТЫК MP-43 УЖЕ УСТАНОВЛЕН';
          tone(360, .05, 'sine', .018);
        }
        collected = true;
      } else if (pickup.kind === 'luger_suppressor') {
        const luger = weapons[0];
        if (luger && !luger.suppressed) {
          luger.suppressed = true; triggerPlayerPortraitReaction(player, 'pickup', .85);
          game.notice = 'ГЛУШИТЕЛЬ УСТАНОВЛЕН · LUGER P08';
          tone(620, .12, 'triangle', .045);
          addParticles(pickup.x + pickup.w * .5, pickup.y + pickup.h * .5, '#aeb8ad', 9);
          collected = true;
        } else if (luger?.suppressed) {
          collected = true;
        }
      } else if (pickup.kind === 'weapon') {
        if (unlocked[pickup.weapon]) {
          // A world drop can have been created before another source granted
          // this unique weapon. Remove the stale duplicate without granting it.
          collected = true;
        } else if (collectWeaponPickup({ weaponIndex: pickup.weapon, weapons, unlocked, player, ammo: pickup.ammo, reloads: pickup.reloads })) {
          game.weaponIndex = pickup.weapon;
          player.weaponPickupGlareTimer = 3.5; triggerPlayerPortraitReaction(player, 'pickup', .85);
          game.notice = 'ОРУЖИЕ: ' + weapons[game.weaponIndex].name;
          tone(560, .12, 'square', .05);
          collected = true;
        }
      } else if (pickup.kind === 'gold' || pickup.kind === 'gold_idol' || pickup.kind === 'gold_watch' || pickup.kind === 'gold_reliquary' || pickup.kind === 'gold_crown' || pickup.kind === 'gold_black_sun' || pickup.kind === 'secret_documents') {
        if (pickup.kind === 'secret_documents') {
          const archive = (game.buildings || []).find(item => item.secretRoom?.id === pickup.secretArchiveId);
          if (archive?.secretRoom) archive.secretRoom.documentsCollected = true;
        }
        game.score += pickup.value || 200;
        if (pickup.kind === 'secret_documents') triggerPlayerPortraitReaction(player, 'secret', .95);
        game.notice = (pickup.kind === 'gold_idol' ? 'ЗОЛОТОЙ ИДОЛ'
          : pickup.kind === 'gold_watch' ? 'ЗОЛОТЫЕ ЧАСЫ'
            : pickup.kind === 'gold_reliquary' ? 'ЗОЛОТАЯ РЕЛИКВИЯ'
              : pickup.kind === 'gold_crown' ? 'ЗОЛОТАЯ КОРОНА'
                : pickup.kind === 'gold_black_sun' ? 'ЗНАК ЧЁРНОГО СОЛНЦА'
                  : pickup.kind === 'secret_documents' ? 'СЕКРЕТНЫЕ ДОКУМЕНТЫ' : 'ЗОЛОТО')
          + ' +' + (pickup.value || 200) + ' ОЧКОВ';
        playGoldSound();
        addParticles(pickup.x + 15, pickup.y + 15,
          pickup.kind === 'secret_documents' ? '#9de8f4' : '#f5d47b', 16);
        collected = true;
      } else if (pickup.kind === 'ammo' || pickup.kind === 'ammo_belt') {
        const currentWeapon = unlocked[game.weaponIndex] && !player.weaponThrown
          ? weapons[game.weaponIndex] : null;
        if (currentWeapon) {
          const belt = pickup.kind === 'ammo_belt';
          const applications = belt ? 2 : 1;
          let added = 0, reserve = false;
          for (let index = 0; index < applications; index += 1) {
            const result = applyAmmoPickup(currentWeapon);
            added += Math.max(0, Number(result?.added) || 0);
            reserve = reserve || Boolean(result?.reserve);
          }
          if (added > 0) {
            game.notice = belt
              ? (reserve ? 'ПАТРОННАЯ ЛЕНТА · +' + added + ' ОБОЙМЫ' : 'ПАТРОННАЯ ЛЕНТА · +' + added + ' ПАТРОНОВ')
              : game.weaponIndex === 4
                ? 'PANZERFAUST · +' + formatRocketAmmo(added)
                : reserve ? 'ЗАПАС ОБОЙМ +' + added : 'БОЕПРИПАСЫ +' + added;
            tone(belt ? 560 : 480, .12, 'sine', .05);
            collected = true;
          }
        }
      }
      // Keep unusable pickups in the world so the player can collect them later.
      if (collected) {
        player.pickupAnim = Math.max(player.pickupAnim || 0, .42);
        onPickupCollected(pickup);
        pickup.gone = true;
      }
    }

    game.pickups = game.pickups.filter(pickup => !pickup.gone);
  }

  return Object.freeze({ update });
}
