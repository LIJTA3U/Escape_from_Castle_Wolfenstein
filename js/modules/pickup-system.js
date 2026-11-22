/** Item motion, overlap detection and collection effects. Rewards are unchanged. */
export function createPickupSystem({
  game, rectHit, applyAmmoPickup, collectWeaponPickup,
  playGoldSound = () => {}, addParticles = () => {}, tone = () => {}
} = {}) {
  if (!game || typeof game !== 'object' || !game.player || !Array.isArray(game.pickups)) {
    throw new TypeError('pickup system requires game state');
  }
  if (typeof rectHit !== 'function' || typeof applyAmmoPickup !== 'function'
    || typeof collectWeaponPickup !== 'function') {
    throw new TypeError('pickup system requires collision and inventory operations');
  }

  function update({ dt, playerBox } = {}) {
    if (!Number.isFinite(dt) || dt < 0) throw new RangeError('dt must be a non-negative number');
    if (!playerBox) throw new TypeError('pickup update requires the current player collision box');

    const player = game.player;
    const weapons = game.weapons;
    const unlocked = game.unlocked;
    for (const pickup of game.pickups) {
      pickup.bob += dt * 4;
      const pickupBox = {
        x: pickup.x,
        y: pickup.y + Math.sin(pickup.bob) * 5,
        w: pickup.w,
        h: pickup.h
      };
      if (!rectHit(playerBox, pickupBox)) continue;

      if (pickup.kind === 'grenade') {
        player.grenades = Math.min(2, player.grenades + 1);
        game.notice = 'ГРАНАТА +1';
        tone(520, .12, 'sine', .05);
      } else if (pickup.kind === 'health') {
        player.hp = Math.min(player.maxHp, player.hp + 1);
        game.notice = 'ЗАПАС ЗДОРОВЬЯ +1';
        tone(690, .2, 'sine', .06);
      } else if (pickup.kind === 'armor') {
        player.armor = Math.min(player.maxArmor, player.armor + 35);
        game.notice = 'БРОНЕЖИЛЕТ +35';
        tone(760, .16, 'triangle', .05);
      } else if (pickup.kind === 'weapon') {
        if (collectWeaponPickup({ weaponIndex: pickup.weapon, weapons, unlocked, player })) {
          game.weaponIndex = pickup.weapon;
          game.notice = 'ОРУЖИЕ: ' + weapons[game.weaponIndex].name;
          tone(560, .12, 'square', .05);
        }
      } else if (pickup.kind === 'gold' || pickup.kind === 'gold_idol' || pickup.kind === 'gold_watch' || pickup.kind === 'gold_reliquary' || pickup.kind === 'gold_crown' || pickup.kind === 'gold_black_sun') {
        game.score += pickup.value || 200;
        game.notice = (pickup.kind === 'gold_idol' ? 'ЗОЛОТОЙ ИДОЛ'
          : pickup.kind === 'gold_watch' ? 'ЗОЛОТЫЕ ЧАСЫ' : pickup.kind === 'gold_reliquary' ? 'ЗОЛОТАЯ РЕЛИКВИЯ' : pickup.kind === 'gold_crown' ? 'ЗОЛОТАЯ КОРОНА' : pickup.kind === 'gold_black_sun' ? 'ЗНАК ЧЁРНОГО СОЛНЦА' : 'ЗОЛОТО')
          + ' +' + (pickup.value || 200) + ' ОЧКОВ';
        playGoldSound();
        addParticles(pickup.x + 15, pickup.y + 15, '#f5d47b', 12);
      } else {
        const currentWeapon = unlocked[game.weaponIndex] && !player.weaponThrown
          ? weapons[game.weaponIndex] : null;
        if (currentWeapon) {
          const result = applyAmmoPickup(currentWeapon);
          game.notice = game.weaponIndex === 4
            ? (result.added ? 'PANZERFAUST · +1 РАКЕТА' : 'БОЕЗАПАС PANZERFAUST ПОЛОН')
            : result.reserve
              ? 'ЗАПАС ОБОЙМ +' + result.added
              : 'БОЕПРИПАСЫ' + (result.added ? ' +' + result.added : '');
        } else {
          game.notice = 'НЕТ ОРУЖИЯ ДЛЯ ЭТИХ БОЕПРИПАСОВ';
        }
        tone(480, .12, 'sine', .05);
      }
      pickup.gone = true;
    }

    game.pickups = game.pickups.filter(pickup => !pickup.gone);
  }

  return Object.freeze({ update });
}
