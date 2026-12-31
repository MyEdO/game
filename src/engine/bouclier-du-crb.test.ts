/**
 * La qualité Shield du CRB, variante 5e de Protectrice : +1 DR et PA du bouclier en Parade comme en Esquive, un seul
 * bouclier, aucun après avoir frappé de lui ; l'Esquive des tirs à toute portée dès 2 PA. Défensive tenue, une fois ; les
 * qualités du LDB absentes du CRB inertes au 5e. CRB 087 l.32-40 ; CRB 086 l.218-220 ; LDB 62 l.238, l.270-272, l.294 ;
 * #1816 ; #6163
 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { apresDeviations, compteDuCoup, finishMelee, rangedDefenseModes, type AttackResult, type DefenseMode, naitreLaTouche } from './combat';
import { woundsFromHit } from './woundsCalc';
import { bouclierPorte, bouclierUtilisable } from './items/lots';
import { equipConflicts, recomputeLoadout } from './items/armesDuPorteur';
import { isOffHandEligible } from './items/maniement';
import { isWearable } from './items/port';
import { combattantDeTest } from './combattantDeTest.testkit';
import { paDuBouclier } from './armourBypass';
import { idsDeTest } from './idsDeTest.testkit';
import { itemFromTrappingById } from './items/gabarit';
import { weaponFromItem } from './items/lots';
import { bouclierQuiCompte, canPushback, estDefensive } from './qualities/dispatch';
import { armeDeMainPrincipale } from './combat';
import { compareEquip } from './equipCompare';
import { cibleDuTest, evaluateTest } from './tests';
import type { Combatant, HitLocation, Weapon } from './types';
import { bouclierDeFixture, qualiteDeFixture, HAST_FX, QUALITE_SANGLE_FX, SHIELD_FX } from './bouclierDuCrb.testkit';
import { TOUCHE_DE_TEST } from './journal.testkit';

const LDB = { book: 'livre-de-base', page: 298 } as const;
const CRB = { book: 'core-rulebook-5e', page: 306 } as const;
const SHIELD = SHIELD_FX;
const DEFENSIVE = 'defensive-de-fixture';
const POUSSEE = 'perturbante-de-fixture';
const DESEQUILIBREE = 'desequilibree-de-fixture';
const BOUCLIER_T = 'bouclier-de-fixture';

const fixtures = {
  'weaponGroups.json': [HAST_FX],
  'qualities.json': [
    QUALITE_SANGLE_FX,
    qualiteDeFixture(DEFENSIVE, { bonusDOpposition: 1 }),
    qualiteDeFixture(POUSSEE, { pushback: true }, { capabilities: {} }),
    qualiteDeFixture(DESEQUILIBREE, {}, { capabilities: { beats: [DEFENSIVE] } }),
  ],
  'trappings.json': [{
    id: BOUCLIER_T, type: 'trappings', label: 'Bouclier de fixture', accord: 'masculin', categorie: 'melee', subType: { id: 'base' }, shield: true, enc: 1,
    availability: null, reach: 'Très courte', localisation: null, pa: null, damage: { plusBF: true, flat: 2 },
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
function coup(d: Combatant, mode: DefenseMode, cat: Catalogue, parade: Weapon = EPEE, loc: HitLocation = 'corps') {
  const atk = evaluateTest(11, cibleDuTest(90), 50);
  const def = evaluateTest(96, cibleDuTest(30), 30);
  const res = finishMelee(attaquant, d, EPEE, atk, def, mode, { catalogue: cat }, loc, [], undefined, undefined, parade, false, undefined, undefined, undefined, cat);
  return { netSL: res.netSL, woundsLost: res.woundsLost!, paExterne: res.paExterne };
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
    expect(bouclierQuiCompte(defenseur([bouclier(3, { hand: 'main' }), bouclier(2)], { bouclierAFrappe: 'bouclier-3' }), undefined, 'melee', CAT_5E)?.pa).toBe(2);
  });

  it('une défense sociale n’est ni Esquive ni Corps à corps : ni +1 DR ni PA (CRB 087 l.34)', () => {
    expect(gain(defenseur([EPEE]), defenseur([EPEE, bouclier(2)]), 'substituee', CAT_5E)).toEqual({ dr: 0, blessures: 0 });
  });

  it('Défensive et bouclier ne cumulent pas : +1', () => {
    expect(gain(defenseur([EPEE]), defenseur([EPEE, MAIN_GAUCHE, bouclier(2, { hand: 'main', uid: 'b' })]), 'parade', CAT_5E)).toEqual({ dr: 1, blessures: 3 });
  });

  it('les PA du bouclier : ceux du bouclier qui compte, du binôme compris, aucun après la frappe (CRB 021 l.592)', () => {
    expect({
      tenu: paDuBouclier(defenseur([bouclier(2)]), CAT_5E),
      frappe: paDuBouclier(defenseur([bouclier(2)], { bouclierAFrappe: 'bouclier-2' }), CAT_5E),
      binome: bouclierQuiCompte(defenseur([EPEE]), bouclier(3), 'melee', CAT_5E)?.pa,
      quatrieme: paDuBouclier(defenseur([bouclier(2)]), CAT_4E),
    }).toEqual({ tenu: 2, frappe: 0, binome: 3, quatrieme: 0 });
  });
});

describe('Bouclier sanglé (CRB 087 l.38)', () => {
  const objet = () => itemFromTrappingById(BOUCLIER_T, idsDeTest, undefined, undefined, CAT_5E)!;
  const sangle = () => ({ ...objet(), equipped: true });

  it('le port sanglé compte pour la réaction et le prêt de PA au 5e', () => {
    const b = sangle();
    const c = defenseur([EPEE], { items: [b] });
    expect(bouclierPorte(c, CAT_4E)).toBeUndefined();
    expect(bouclierPorte(c, CAT_5E)?.uid).toBe(b.uid);
    expect(bouclierUtilisable(c, CAT_5E)?.uid).toBe(b.uid);
    c.bouclierAFrappe = b.uid;
    expect(bouclierUtilisable(c, CAT_5E)).toBeUndefined();
  });

  it('le port sur le corps se choisit au 5e et remplace le précédent bouclier sanglé', () => {
    const ancien = sangle();
    const autre = objet();
    expect([isWearable(autre, CAT_4E), isWearable(autre, CAT_5E)]).toEqual([false, true]);
    expect(equipConflicts({ items: [ancien, autre] }, autre, CAT_5E)).toEqual([ancien]);
  });

  it.each([
    ['tete', 2], ['corps', 2], ['brasG', 2], ['brasD', 0], ['jambeG', 0], ['jambeD', 0],
  ] as const)('le bouclier sanglé apporte +1 DR et ses PA selon le lieu du coup (%s)', (loc, pa) => {
    const sans = coup(defenseur([EPEE]), 'esquive', CAT_5E, EPEE, loc);
    const avec = coup(defenseur([EPEE], { items: [sangle()] }), 'esquive', CAT_5E, EPEE, loc);
    expect(sans.netSL - avec.netSL).toBe(1);
    expect(sans.woundsLost - avec.woundsLost).toBe(1 + pa);
    expect(avec.paExterne).toEqual([{ montant: 2, localisations: ['tete', 'corps', 'brasG'] }]);
  });

  it('le set à deux mains laisse compter le bouclier sanglé avec une arme d’hast uniquement', () => {
    const protege = (subType: string) => {
      const b = sangle();
      const arme = { ...objet(), shield: undefined, subType, hands: 2 as const, qualities: [] };
      const d = defenseur([], { items: [b, arme], activeLoadoutId: 'set', loadouts: [{ id: 'set', main: arme.uid, secondaire: b.uid }] });
      recomputeLoadout(d, CAT_5E);
      expect(d.weapons.some((w) => w.uid === b.uid)).toBe(false);
      expect(d.weapons.find((w) => w.uid === arme.uid)?.hands).toBe(2);
      return paDuBouclier(d, CAT_5E);
    };
    expect([protege(HAST_FX.id), protege('autre-groupe-de-fixture')]).toEqual([2, 0]);
  });

  it('seule la targe sanglée accompagne une arme d’Enc 0 dans la main secondaire', () => {
    const b = sangle();
    const targe = { ...b, shape: { id: 'targe' as const } };
    const arme = { ...objet(), shield: undefined, enc: 0, qualities: [] };
    const porte = (bouclier: typeof b, enc: number) => {
      const secondaire = { ...arme, enc };
      const d = defenseur([EPEE, { ...MAIN_GAUCHE, uid: arme.uid }], { items: [bouclier, secondaire] });
      return [isOffHandEligible(secondaire, CAT_5E, bouclier), paDuBouclier(d, CAT_5E)];
    };
    expect(porte(b, 0)).toEqual([false, 0]);
    expect(porte(targe, 1)).toEqual([false, 0]);
    expect(porte(targe, 0)).toEqual([true, 2]);
  });

  it('à indice égal le bouclier tenu protège aussi les jambes, sans cumul', () => {
    const d = defenseur([bouclier(2, { hand: 'main' })], { items: [sangle()] });
    expect(coup(d, 'esquive', CAT_5E, EPEE, 'jambeG').paExterne).toEqual([{ montant: 2 }]);
  });
});

describe('Protectrice au cœur 4e (LDB 62 l.294)', () => {
  it('l’Esquive ne gagne rien du bouclier', () => {
    expect(gain(defenseur([EPEE]), defenseur([EPEE, bouclier(2)]), 'esquive', CAT_4E)).toEqual({ dr: 0, blessures: 0 });
  });

  it('la Parade au bouclier donne ses PA, sans +1 DR', () => {
    const b = bouclier(2, { hand: 'main' });
    expect(gain(defenseur([EPEE]), defenseur([EPEE, b]), 'parade', CAT_4E, b)).toEqual({ dr: 0, blessures: 2 });
  });
});

describe.each([['4e', CAT_4E], ['5e', CAT_5E]] as const)('Défensive tenue, cœur %s (LDB 62 l.238 ; CRB 086 l.220)', (_coeur, cat) => {
  it('la main gauche Défensive tenue donne +1 DR à la Parade à l’épée', () => {
    expect(gain(defenseur([EPEE]), defenseur([EPEE, MAIN_GAUCHE]), 'parade', cat)).toEqual({ dr: 1, blessures: 1 });
  });

  it('pas à l’Esquive', () => {
    expect(gain(defenseur([EPEE]), defenseur([EPEE, MAIN_GAUCHE]), 'esquive', cat)).toEqual({ dr: 0, blessures: 0 });
  });
});

describe('Tirs contre un bouclier (CRB 087 l.36 ; LDB 62 l.294)', () => {
  const ARC: Weapon = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 4 }, range: 100, qualities: [] };
  const archer = combattantDeTest({ id: 'archer', label: 'archer', camp: 'ennemis' });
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

describe.each([['4e', CAT_4E], ['5e', CAT_5E]] as const)('l’arme Défensive se lit par sa capacité, cœur %s (LDB 62 l.238 ; CRB 086 l.220)', (_coeur, cat) => {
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
    const res: AttackResult = naitreLaTouche({ attackerRoll: 21, netSL: 1, location: 'corps', damage: 7, woundsLost, critical: false, advantageTo: 'attaquant', defenderDefeated: false, paExterne: [{ montant: 3 }], issue: TOUCHE_DE_TEST }, 'gardee');
    const attendu = woundsFromHit(EPEE, apresDeviations(cible, 'corps', 2), 'corps', 7, 3, 1, undefined);
    expect(compteDuCoup(res, EPEE, attaquant, cible, 2).compte.blessures).toBe(attendu);
  });
});
