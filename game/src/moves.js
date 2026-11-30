// Move data for both fighters. Every move carries its own startup,
// active window, recovery, reach and damage, so the match-up can be
// learned: the keris fighter wins on speed, the spear fighter wins
// on range. Times are in 60 fps frames, reach in logical pixels.
// The select screen prints these numbers, so they are the contract.

export const HEIGHT = { MID: 'mid', LOW: 'low', OVERHEAD: 'overhead' };

export const MOVESETS = {
  keris: [
    { id: 'light', name: 'Keris Jab', button: 'F', startup: 5, active: 4, recovery: 9, reach: 138, damage: 55, chip: 6, knockback: 3, hitstun: 14, blockstun: 9, height: HEIGHT.MID, kind: 'strike' },
    { id: 'heavy', name: 'Keris Slash', button: 'G', startup: 11, active: 5, recovery: 20, reach: 162, damage: 120, chip: 14, knockback: 7, hitstun: 22, blockstun: 14, height: HEIGHT.MID, kind: 'strike' },
    { id: 'kick', name: 'Side Kick', button: 'FWD + G', startup: 9, active: 5, recovery: 17, reach: 192, damage: 95, chip: 10, knockback: 8, hitstun: 19, blockstun: 12, height: HEIGHT.MID, kind: 'strike' },
    { id: 'sweep', name: 'Low Sweep', button: 'DOWN + F', startup: 8, active: 5, recovery: 18, reach: 177, damage: 80, chip: 8, knockback: 5, hitstun: 18, blockstun: 11, height: HEIGHT.LOW, kind: 'strike', knockdown: true },
    { id: 'jumpAtk', name: 'Diving Keris', button: 'AIR + F', startup: 6, active: 8, recovery: 8, reach: 144, damage: 90, chip: 9, knockback: 5, hitstun: 18, blockstun: 11, height: HEIGHT.OVERHEAD, kind: 'strike' },
    { id: 'block', name: 'Guard', button: 'HOLD BACK', startup: 0, active: 0, recovery: 0, reach: 0, damage: 0, chip: 0, knockback: 0, hitstun: 0, blockstun: 0, height: HEIGHT.MID, kind: 'block' },
    { id: 'special', name: 'Bara Wave', button: 'H (35 meter)', startup: 14, active: 3, recovery: 26, reach: 999, damage: 130, chip: 18, knockback: 8, hitstun: 24, blockstun: 15, height: HEIGHT.MID, kind: 'projectile', projSpeed: 11, projSize: 16 },
    { id: 'grab', name: 'Keris Throw', button: 'F + G close', startup: 7, active: 3, recovery: 24, reach: 117, damage: 110, chip: 0, knockback: 12, hitstun: 26, blockstun: 0, height: HEIGHT.MID, kind: 'grab', unblockable: true },
  ],
  gerbang: [
    { id: 'light', name: 'Spear Poke', button: 'F', startup: 7, active: 4, recovery: 12, reach: 225, damage: 60, chip: 7, knockback: 4, hitstun: 15, blockstun: 10, height: HEIGHT.MID, kind: 'strike' },
    { id: 'heavy', name: 'Spear Thrust', button: 'G', startup: 15, active: 6, recovery: 26, reach: 282, damage: 145, chip: 18, knockback: 9, hitstun: 25, blockstun: 16, height: HEIGHT.MID, kind: 'strike' },
    { id: 'kick', name: 'Gate Kick', button: 'FWD + G', startup: 12, active: 5, recovery: 22, reach: 198, damage: 105, chip: 11, knockback: 10, hitstun: 20, blockstun: 13, height: HEIGHT.MID, kind: 'strike' },
    { id: 'sweep', name: 'Spear Sweep', button: 'DOWN + F', startup: 11, active: 6, recovery: 24, reach: 252, damage: 90, chip: 9, knockback: 6, hitstun: 19, blockstun: 12, height: HEIGHT.LOW, kind: 'strike', knockdown: true },
    { id: 'jumpAtk', name: 'Falling Spear', button: 'AIR + F', startup: 8, active: 9, recovery: 10, reach: 225, damage: 100, chip: 10, knockback: 6, hitstun: 19, blockstun: 12, height: HEIGHT.OVERHEAD, kind: 'strike' },
    { id: 'block', name: 'Gate Guard', button: 'HOLD BACK', startup: 0, active: 0, recovery: 0, reach: 0, damage: 0, chip: 0, knockback: 0, hitstun: 0, blockstun: 0, height: HEIGHT.MID, kind: 'block' },
    { id: 'special', name: 'Tide Lance', button: 'H (35 meter)', startup: 18, active: 3, recovery: 32, reach: 999, damage: 150, chip: 22, knockback: 10, hitstun: 26, blockstun: 17, height: HEIGHT.MID, kind: 'projectile', projSpeed: 8.5, projSize: 22 },
    { id: 'grab', name: 'Gate Slam', button: 'F + G close', startup: 9, active: 3, recovery: 28, reach: 126, damage: 130, chip: 0, knockback: 14, hitstun: 28, blockstun: 0, height: HEIGHT.MID, kind: 'grab', unblockable: true },
  ],
};

export function moveById(fighterId, moveId) {
  return MOVESETS[fighterId].find((m) => m.id === moveId) || null;
}

export function moveTotalFrames(move) {
  return move.startup + move.active + move.recovery;
}
