// Move data for both fighters. Every move carries its own startup,
// active window, recovery, reach and damage, so the match-up can be
// learned: the wizard wins on speed and projectiles, the dwarf wins
// on damage and knockback. Times are in 60 fps frames, reach in
// logical pixels. The select screen prints these numbers, so they
// are the contract. Each fighter also has an ultimate ('ult') that
// fires from the special button at full meter.

export const HEIGHT = { MID: 'mid', LOW: 'low', OVERHEAD: 'overhead' };

export const MOVESETS = {
  wizard: [
    { id: 'light', name: 'Arcane Bolt', button: 'F', startup: 5, active: 4, recovery: 9, reach: 150, damage: 50, chip: 6, knockback: 3, hitstun: 14, blockstun: 9, height: HEIGHT.MID, kind: 'strike' },
    { id: 'heavy', name: 'Staff Slam', button: 'G', startup: 11, active: 5, recovery: 20, reach: 172, damage: 115, chip: 14, knockback: 7, hitstun: 22, blockstun: 14, height: HEIGHT.MID, kind: 'strike' },
    { id: 'kick', name: 'Rune Kick', button: 'FWD + G', startup: 9, active: 5, recovery: 17, reach: 188, damage: 92, chip: 10, knockback: 8, hitstun: 19, blockstun: 12, height: HEIGHT.MID, kind: 'strike' },
    { id: 'sweep', name: 'Robe Sweep', button: 'DOWN + F', startup: 8, active: 5, recovery: 18, reach: 176, damage: 78, chip: 8, knockback: 5, hitstun: 18, blockstun: 11, height: HEIGHT.LOW, kind: 'strike', knockdown: true },
    { id: 'jumpAtk', name: 'Falling Star', button: 'AIR + F', startup: 6, active: 8, recovery: 8, reach: 152, damage: 88, chip: 9, knockback: 5, hitstun: 18, blockstun: 11, height: HEIGHT.OVERHEAD, kind: 'strike' },
    { id: 'block', name: 'Ward Guard', button: 'HOLD BACK', startup: 0, active: 0, recovery: 0, reach: 0, damage: 0, chip: 0, knockback: 0, hitstun: 0, blockstun: 0, height: HEIGHT.MID, kind: 'block' },
    { id: 'special', name: 'Magic Missile', button: 'H (35 meter)', startup: 14, active: 3, recovery: 26, reach: 999, damage: 128, chip: 18, knockback: 8, hitstun: 24, blockstun: 15, height: HEIGHT.MID, kind: 'projectile', projSpeed: 11, projSize: 16 },
    { id: 'grab', name: 'Hex Grab', button: 'F + G close', startup: 7, active: 3, recovery: 24, reach: 118, damage: 105, chip: 0, knockback: 12, hitstun: 26, blockstun: 0, height: HEIGHT.MID, kind: 'grab', unblockable: true },
    { id: 'ult', name: 'METEOR STORM', button: 'H (FULL meter)', startup: 20, active: 3, recovery: 34, reach: 999, damage: 230, chip: 30, knockback: 14, hitstun: 30, blockstun: 18, height: HEIGHT.MID, kind: 'projectile', projSpeed: 7.5, projSize: 34, ult: true },
  ],
  dwarf: [
    { id: 'light', name: 'Hammer Tap', button: 'F', startup: 7, active: 4, recovery: 12, reach: 168, damage: 68, chip: 7, knockback: 4, hitstun: 15, blockstun: 10, height: HEIGHT.MID, kind: 'strike' },
    { id: 'heavy', name: 'Warhammer Swing', button: 'G', startup: 15, active: 6, recovery: 26, reach: 205, damage: 152, chip: 18, knockback: 10, hitstun: 25, blockstun: 16, height: HEIGHT.MID, kind: 'strike' },
    { id: 'kick', name: 'Shoulder Charge', button: 'FWD + G', startup: 12, active: 5, recovery: 22, reach: 214, damage: 108, chip: 11, knockback: 13, hitstun: 20, blockstun: 13, height: HEIGHT.MID, kind: 'strike' },
    { id: 'sweep', name: 'Ankle Crusher', button: 'DOWN + F', startup: 11, active: 6, recovery: 24, reach: 182, damage: 96, chip: 9, knockback: 6, hitstun: 19, blockstun: 12, height: HEIGHT.LOW, kind: 'strike', knockdown: true },
    { id: 'jumpAtk', name: 'Skyfall Hammer', button: 'AIR + F', startup: 8, active: 9, recovery: 10, reach: 174, damage: 112, chip: 10, knockback: 6, hitstun: 19, blockstun: 12, height: HEIGHT.OVERHEAD, kind: 'strike' },
    { id: 'block', name: 'Shield Wall', button: 'HOLD BACK', startup: 0, active: 0, recovery: 0, reach: 0, damage: 0, chip: 0, knockback: 0, hitstun: 0, blockstun: 0, height: HEIGHT.MID, kind: 'block' },
    { id: 'special', name: 'Throwing Axe', button: 'H (35 meter)', startup: 18, active: 3, recovery: 32, reach: 999, damage: 148, chip: 22, knockback: 10, hitstun: 26, blockstun: 17, height: HEIGHT.MID, kind: 'projectile', projSpeed: 8.5, projSize: 22 },
    { id: 'grab', name: 'Forge Slam', button: 'F + G close', startup: 9, active: 3, recovery: 28, reach: 128, damage: 132, chip: 0, knockback: 14, hitstun: 28, blockstun: 0, height: HEIGHT.MID, kind: 'grab', unblockable: true },
    { id: 'ult', name: 'EARTHQUAKE', button: 'H (FULL meter)', startup: 22, active: 6, recovery: 38, reach: 265, damage: 235, chip: 34, knockback: 16, hitstun: 32, blockstun: 20, height: HEIGHT.LOW, kind: 'strike', knockdown: true, ult: true },
  ],
};

export function moveById(fighterId, moveId) {
  return MOVESETS[fighterId].find((m) => m.id === moveId) || null;
}

export function moveTotalFrames(move) {
  return move.startup + move.active + move.recovery;
}
