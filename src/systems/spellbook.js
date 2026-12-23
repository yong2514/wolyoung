import { SpellBookCore } from './spellbookCore.js';
import { FlyingSword } from './spells/flyingSword.js';
import { Thunder } from './spells/thunder.js';
import { Lotus } from './spells/lotus.js';
import { Guard } from './spells/guard.js';
import { Annihilate } from './spells/annihilate.js';
import { Frost } from './spells/frost.js';
import { BlueFlame } from './spells/blueFlame.js';
import { Talisman } from './spells/talisman.js';
import { MoonRing } from './spells/moonRing.js';
import { ThunderSword, FrostLotus, FlameGuard, MoonSeal } from './spells/fusions.js';

const ATTACK_CLASSES = {
  flyingSword: FlyingSword, thunder: Thunder, lotus: Lotus, guard: Guard, annihilate: Annihilate,
  frost: Frost, blueFlame: BlueFlame, talisman: Talisman, moonRing: MoonRing,
  thunderSword: ThunderSword, frostLotus: FrostLotus, flameGuard: FlameGuard, moonSeal: MoonSeal,
};

// 2D 월영의 법술 책 (규칙은 spellbookCore.js, 3D판과 같이 쓴다)
export class SpellBook extends SpellBookCore {
  constructor(scene) { super(scene, ATTACK_CLASSES); }
}
