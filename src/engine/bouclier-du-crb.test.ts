/**
 * La qualité Shield du CRB, variante 5e de Protectrice : +1 DR et PA du bouclier en Parade comme en Esquive, un seul
 * bouclier, aucun après avoir frappé de lui ; l'Esquive des tirs à toute portée dès 2 PA. Défensive tenue, une fois ; les
 * qualités du LDB absentes du CRB inertes au 5e. CRB 087 l.32-40 ; CRB 086 l.218-220 ; LDB 62 l.240, l.272-274, l.296 ;
 * #1816 ; #6163
 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { apresDeviations, compteDuCoup, finishMelee, rangedDefenseModes, type AttackResult, type DefenseMode } from './combat';
import { woundsFromHit } from './woundsCalc';
import { recomputeLoadout } from './items';
import { combattantDeTest } from './combattantDeTest.testkit';
import { paDuBouclier } from './armourBypass';
import { makeRNG } from './dice';
import { idsDeTest } from './idsDeTest.testkit';
import { itemFromTrappingById, weaponFromItem } from './items';
import { bouclierQuiCompte, canPushback, estDefensive } from './qualities/dispatch';
import { armeDeMainPrincipale } from './combat';
import { compareEquip } from './equipCompare';
import { cibleDuTest, evaluateTest } from './tests';
import type { Combatant, Weapon } from './types';
import { bouclierDeFixture, qualiteDeFixture, QUALITE_SHIELD_FX, SHIELD_FX } from './bouclierDuCrb.testkit';

const LDB = { book: 'livre-de-base', page: 298 } as const;
const CRB = { book: 'core-rulebook-5e', page: 306 } as const;
const SHIELD = SHIELD_FX;
const DEFENSIVE = 'defensive-de-fixture';
const POUSSEE = 'perturbante-de-fixture';
const DESEQUILIBREE = 'desequilibree-de-fixture';
const BOUCLIER_T = 'bouclier-de-fixture';

const fixtures = {
  'qualities.json': [
    QUALITE_SHIELD_FX,
    qualiteDeFixture(DEFENSIVE, { bonusDOpposition: true }),
    qualiteDeFixture(POUSSEE, { pushback: true }, { capabilities: {} }),
    qualiteDeFixture(DESEQUILIBREE, {}, { capabilities: { beats: [DEFENSIVE] } }),
  ],
  'trappings.json': [{
    id: BOUCLIER_T, type: 'trappings', label: 'Bouclier de fixture', categorie: 'melee', subType: { id: 'base' }, shield: true, enc: 1,
    availability: null, reach: 'Très courte', loc: null, pa: null, damage: { plusBF: true, flat: 2 },
    qualities: [{ id: idDeFixture('quality', SHIELD), value: 2 }], price: null, source: LDB,
    variants: [{ when: { coeur: '5e' }, source: CRB, damage: { plusBF: true, flat: 1 }, reach: 'Personnelle' }],
  }],
} as never;
const CAT_4E: Catalogue = catalogueAvec(fixtures, { regles: {} });
const CAT_5E: Catalogue = catalogueAvec(fixtures, { regles: {}, coeur: '5e' });

const EPEE: Weapon = { label: 'Épée', type: 'melee', damage: { plusBF: false, flat: 12 }, qualities: [], hand: 'main', uid: 'epee' };
const bouclier = bouclierDeFixture;
const MAIN_GAUCHE: Weapon = { label: 'Main gauche', type: 'melee', damage: { plusBF: true, flat: 2 }, qualities: [{ id: DEFENSIVE }], hand: 'secondaire', uid: 'main-gauche' };

const attaquant = combattantDeTest({ id: 'a', label: 'a' });
const defenseur = (weapons: Weapon[], over: Partial<Combatant> = {}): Combatant => combattantDeTest({ id: 'd', label: 'd', weapons, ...over });

/** L'épée de `attaquant` touche au Corps contre la défense ratée de `d` en `mode`, parée de `parade`. */
function coup(d: Combatant, mode: DefenseMode, cat: Catalogue, parade: Weapon = EPEE) {
  const atk = evaluateTest(11, cibleDuTest(90), 50);
  const def = evaluateTest(96, cibleDuTest(30), 30);
  const res = finishMelee(attaquant, d, EPEE, atk, def, mode, { rng: makeRNG(1), catalogue: cat }, 'corps', [], undefined, undefined, parade, false, undefined, undefined, undefined, cat);
  return { netSL: res.netSL, woundsLost: res.woundsLost! };
}
/** Ce que gagne `avec` sur `sans` au même coup : le DR d'opposition et les Blessures évitées. */
function gain(sans: Combatant, avec: Combatant, mode: DefenseMode, cat: Catalogue, parade?: Weapon) {
  const [s, a] = [coup(sans, mode, cat), coup(avec, mode, cat, parade)];
  return { dr: s.netSL - a.netSL, blessures: s.woundsLost - a.woundsLost };
}

describe('Shield au cœur 5e (CRB 087 l.32-40)', () => {
  it('le héros au Bouclier 2 qui esquive un coup d’épée et perd : +1 DR à l’opposition, 2 PA au Corps', () => {
    expect(gain(defenseur([EPEE]), defenseur([EPEE, bouclier(2)]), 'esquive', CAT_5E)).toEqual({ dr: 1, blessures: 3 });
  });

  it('en Parade à l’épée, bouclier tenu : même bonus, un seul', () => {
    expect(gain(defenseur([EPEE]), defenseur([EPEE, bouclier(2)]), 'parade', CAT_5E)).toEqual({ dr: 1, blessures: 3 });
  });

  it('un seul bouclier compte, celui de plus haut Indice', () => {
    expect(gain(defenseur([EPEE]), defenseur([EPEE, bouclier(1), bouclier(3, { hand: 'main' })]), 'esquive', CAT_5E)).toEqual({ dr: 1, blessures: 4 });
  });

  it('après avoir frappé de son bouclier, ni bonus ni PA', () => {
    expect(gain(defenseur([EPEE]), defenseur([EPEE, bouclier(2)], { bouclierAFrappe: 'bouclier-2' }), 'esquive', CAT_5E)).toEqual({ dr: 0, blessures: 0 });
  });

  it('seul le bouclier qui a frappé cesse de compter : l’autre bouclier tenu reste', () => {
    expect(bouclierQuiCompte(defenseur([bouclier(3, { hand: 'main' }), bouclier(2)], { bouclierAFrappe: 'bouclier-3' }), undefined, CAT_5E)?.pa).toBe(2);
  });

  it('une défense sociale n’est ni Esquive ni Corps à corps : ni +1 DR ni PA (CRB 087 l.34)', () => {
    expect(gain(defenseur([EPEE]), defenseur([EPEE, bouclier(2)]), 'social', CAT_5E)).toEqual({ dr: 0, blessures: 0 });
  });

  it('Défensive et bouclier ne cumulent pas : +1', () => {
    expect(gain(defenseur([EPEE]), defenseur([EPEE, MAIN_GAUCHE, bouclier(2, { hand: 'main', uid: 'b' })]), 'parade', CAT_5E)).toEqual({ dr: 1, blessures: 3 });
  });

  it('les PA du bouclier : ceux du bouclier qui compte, du binôme compris, aucun après la frappe (CRB 021 l.592)', () => {
    expect({
      tenu: paDuBouclier(defenseur([bouclier(2)]), CAT_5E),
      frappe: paDuBouclier(defenseur([bouclier(2)], { bouclierAFrappe: 'bouclier-2' }), CAT_5E),
      binome: bouclierQuiCompte(defenseur([EPEE]), bouclier(3), CAT_5E)?.pa,
      quatrieme: paDuBouclier(defenseur([bouclier(2)]), CAT_4E),
    }).toEqual({ tenu: 2, frappe: 0, binome: 3, quatrieme: 0 });
  });
});

describe('Protectrice au cœur 4e (LDB 62 l.296)', () => {
  it('l’Esquive ne gagne rien du bouclier', () => {
    expect(gain(defenseur([EPEE]), defenseur([EPEE, bouclier(2)]), 'esquive', CAT_4E)).toEqual({ dr: 0, blessures: 0 });
  });

  it('la Parade au bouclier donne ses PA, sans +1 DR', () => {
    const b = bouclier(2, { hand: 'main' });
    expect(gain(defenseur([EPEE]), defenseur([EPEE, b]), 'parade', CAT_4E, b)).toEqual({ dr: 0, blessures: 2 });
  });
});

describe.each([['4e', CAT_4E], ['5e', CAT_5E]] as const)('Défensive tenue, cœur %s (LDB 62 l.240 ; CRB 086 l.220)', (_coeur, cat) => {
  it('la main gauche Défensive tenue donne +1 DR à la Parade à l’épée', () => {
    expect(gain(defenseur([EPEE]), defenseur([EPEE, MAIN_GAUCHE]), 'parade', cat)).toEqual({ dr: 1, blessures: 1 });
  });

  it('pas à l’Esquive', () => {
    expect(gain(defenseur([EPEE]), defenseur([EPEE, MAIN_GAUCHE]), 'esquive', cat)).toEqual({ dr: 0, blessures: 0 });
  });
});

describe('Tirs contre un bouclier (CRB 087 l.36 ; LDB 62 l.296)', () => {
  const ARC: Weapon = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 4 }, range: 100, qualities: [] };
  const archer = combattantDeTest({ id: 'archer', label: 'archer', kind: 'ennemi' });
  const modes = (b: Weapon, los: boolean, cat: Catalogue) =>
    rangedDefenseModes((id) => entreeDe('trappings', id, cat), archer, defenseur([b]), ARC, 40, los, 2, undefined, cat);

  it.each([
    ['5e, Bouclier 2 PA, à longue portée, sans Ligne de Vue', bouclier(2), false, CAT_5E, ['esquive']],
    ['5e, Bouclier 2 PA, en Ligne de Vue : l’Esquive, pas la Parade', bouclier(2), true, CAT_5E, ['esquive']],
    ['5e, Targe 1 PA, hors Bout Portant', bouclier(1), true, CAT_5E, []],
    ['4e, Protectrice 2, en Ligne de Vue', bouclier(2), true, CAT_4E, ['parade']],
  ] as const)('%s', (_cas, b, los, cat, attendu) => {
    expect(modes(b, los, cat)).toEqual(attendu);
  });
});

describe('Qualités du LDB absentes du CRB, et profil de variante (#1816 ; CRB 087 l.40)', () => {
  it('Perturbante repousse au 4e, plus au 5e', () => {
    const fleau: Weapon = { ...EPEE, qualities: [{ id: POUSSEE }] };
    expect([canPushback(fleau, CAT_4E), canPushback(fleau, CAT_5E)]).toEqual([true, false]);
  });

  it('l’Allonge du bouclier suit sa variante de cœur', () => {
    const allonge = (cat: Catalogue) => weaponFromItem(itemFromTrappingById(BOUCLIER_T, idsDeTest, undefined, undefined, cat)!, 'secondaire', undefined, undefined, cat).reach;
    expect([allonge(CAT_4E), allonge(CAT_5E)]).toEqual(['Très courte', 'Personnelle']);
  });
});

describe('Défensive et Déséquilibrée (CRB 086 l.220)', () => {
  const LOURDE: Weapon = { ...MAIN_GAUCHE, label: 'Lourde', qualities: [{ id: DEFENSIVE }, { id: DESEQUILIBREE }], uid: 'lourde' };
  it('au 5e, Déséquilibrée l’emporte sur Défensive ; au 4e, les deux restent', () => {
    expect([estDefensive(LOURDE, CAT_4E), estDefensive(LOURDE, CAT_5E)]).toEqual([true, false]);
  });

  it('au 5e, l’arme Défensive et Déséquilibrée tenue ne donne plus +1 DR', () => {
    expect(gain(defenseur([EPEE]), defenseur([EPEE, LOURDE]), 'parade', CAT_5E)).toEqual({ dr: 0, blessures: 0 });
  });
});

describe.each([['4e', CAT_4E], ['5e', CAT_5E]] as const)('l’arme Défensive se lit par sa capacité, cœur %s (LDB 62 l.240 ; CRB 086 l.220)', (_coeur, cat) => {
  it('la main principale n’est jamais l’arme Défensive, même plus forte', () => {
    const forte: Weapon = { ...MAIN_GAUCHE, hand: 'main', damage: { plusBF: false, flat: 20 }, uid: 'forte' };
    expect(armeDeMainPrincipale(defenseur([EPEE, forte]), cat).uid).toBe('epee');
  });

  it('la comparaison d’équipement d’un bouclier lit la qualité qui lui donne ses PA', () => {
    const neuf = itemFromTrappingById(BOUCLIER_T, idsDeTest, undefined, undefined, cat)!;
    expect(compareEquip(neuf, defenseur([bouclier(1)]), cat).rows).toEqual([
      { label: 'Protection', current: `${SHIELD} 1`, next: `${SHIELD} 2`, trend: 'up' },
    ]);
  });
});

describe('les PA d’opposition comptent aussi au surcroît des Déviations (LDB 18 l.53 ; CRB 087 l.34)', () => {
  it('Dégâts 7, armure 2 au Corps, 2 Déviations, 3 PA du bouclier : le compte est celui de l’armure déviée et des 3 PA', () => {
    const cible = combattantDeTest({ id: 'c', label: 'c', items: [{ uid: 'p1', label: 'Pièce', kind: 'armor', equipped: true, pa: 2, locs: ['corps'], qualities: [], enc: 0 } as never] });
    recomputeLoadout(cible);
    const woundsLost = woundsFromHit(EPEE, cible, 'corps', 7, 3, 1, undefined);
    const res: AttackResult = { hit: true, attackerRoll: 21, netSL: 1, location: 'corps', damage: 7, woundsLost, critical: false, advantageTo: 'attaquant', defenderDefeated: false, paExterne: [{ montant: 3 }] } as AttackResult;
    const attendu = woundsFromHit(EPEE, apresDeviations(cible, 'corps', 2), 'corps', 7, 3, 1, undefined);
    expect(compteDuCoup(res, EPEE, attaquant, cible, 2).compte.blessures).toBe(attendu);
  });
});
