/**
 * Parade avec une arme Défensive à une main d'un autre Groupe : la Spé d'un Groupe `manieLesDefensives` est candidate,
 * l'arbitrage retient le meilleur Test (pénalité de main secondaire évitée comprise, en opposition seulement), et
 * l'exemption suit la Spé possédée retenue. LDB 62 l.149 ; LDB 14 l.78 ; #5512
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { attackModifiers, defenseModifiers } from './modificateursDAttaque';
import { attackTestOf, defenseBaseValue, defenseTestOf } from './modeDeCombat';
import { combattantDeTest } from './combattantDeTest.testkit';
import { ligneDe } from './modLine.testkit';
import { brancherLeCatalogue, catalogueBranche } from './policy';
import { refDeRegle } from './reglesChiffrees';
import type { Combatant, SkillInstance, Weapon } from './types';
import { maniementRetenu } from './weaponGroup';

const SOURCE = { book: 'livre-de-base', page: 296 } as const;
const GROUPE = 'groupe-de-fixture';
const PARANT = 'parant-de-fixture';
const DEUX = 'deux-mains-de-fixture';
const groupe = (id: string, marques = {}) =>
  ({ id, type: 'weaponGroups', label: id, kind: 'weapon', combat: 'melee', ...marques, source: SOURCE }) as const;
const AMBIDEXTRE = 'ambidextre-de-fixture';

const cat: Catalogue = catalogueAvec({
  'weaponGroups.json': [groupe(GROUPE), groupe(DEUX), groupe(PARANT, { manieLesDefensives: true, opposeSansMainSecondaire: true })],
  'talents.json': [{
    id: AMBIDEXTRE, type: 'talents', label: 'Ambidextre de fixture', max: 2, test: null, desc: '', specs: [], source: SOURCE,
    combat: { offHandPenalty: { perLevel: 10, zeroAt: 2 } },
  }],
});

let avant: Catalogue | null = null;
beforeEach(() => {
  avant = catalogueBranche();
  brancherLeCatalogue(() => cat);
});
afterEach(() => brancherLeCatalogue(avant ? () => avant! : null));

const cac = (spec: string, advances: number): SkillInstance => ({ id: 'corps-a-corps', spec, characteristic: 'capacite-de-combat', advances });
const porteur = (skills: SkillInstance[], ambidextre = 0): Combatant =>
  combattantDeTest({ skills, talents: ambidextre ? [{ talentId: AMBIDEXTRE, times: ambidextre }] : [] });
const arme = (over: Partial<Weapon> = {}): Weapon => ({
  label: 'Rondache de fixture', type: 'melee', damage: { plusBF: true, flat: 1 }, subType: GROUPE, hands: 1,
  qualities: [{ id: 'defensive' }], hand: 'secondaire', uid: 'r', ...over,
});
const MAIN_SECONDAIRE = refDeRegle('main-secondaire');

/** Ce que la Parade de `c` avec `w` annonce, vaut et subit en main secondaire. */
function parade(c: Combatant, w: Weapon) {
  return {
    spe: defenseTestOf(c, 'parade', w).skill?.spec,
    valeur: defenseBaseValue(c, 'parade', w),
    ligne: ligneDe(defenseModifiers(c, 'parade', undefined, w, cat).mods, MAIN_SECONDAIRE)?.value,
  };
}

describe('Parade d’une arme Défensive à une main d’un autre Groupe (LDB 62 l.149)', () => {
  it.each([
    ['Parant 15 > Groupe 5', [cac(GROUPE, 5), cac(PARANT, 15)], 0, { spe: PARANT, valeur: 45, ligne: undefined }],
    ['Groupe 30 > Parant 5 + 20', [cac(GROUPE, 30), cac(PARANT, 5)], 0, { spe: GROUPE, valeur: 60, ligne: -20 }],
    ['Parant 5 + 20 > Groupe 15', [cac(GROUPE, 15), cac(PARANT, 5)], 0, { spe: PARANT, valeur: 35, ligne: undefined }],
    ['Ambidextre ×2 : rien à éviter, les Augmentations décident', [cac(GROUPE, 15), cac(PARANT, 5)], 2, { spe: GROUPE, valeur: 45, ligne: undefined }],
    ['Ambidextre ×1 : Parant 6 + 10 > Groupe 15', [cac(GROUPE, 15), cac(PARANT, 6)], 1, { spe: PARANT, valeur: 36, ligne: undefined }],
    ['Ambidextre ×1 : Parant 5 + 10 = Groupe 15, le Groupe de l’arme', [cac(GROUPE, 15), cac(PARANT, 5)], 1, { spe: GROUPE, valeur: 45, ligne: -10 }],
    ['sans la Spé du Groupe parant', [cac(GROUPE, 10)], 0, { spe: GROUPE, valeur: 40, ligne: -20 }],
  ] as const)('%s', (_cas, skills, ambidextre, attendu) => {
    expect(parade(porteur([...skills], ambidextre), arme())).toEqual(attendu);
  });

  it('une arme du Groupe parant parée sans sa Spé garde la pénalité, quel que soit le sujet annoncé', () => {
    const c = porteur([cac(GROUPE, 10)]);
    const w = arme({ subType: PARANT, qualities: [] });
    expect(parade(c, w)).toEqual({ spe: PARANT, valeur: 30, ligne: -20 });
  });

  it('une arme sans Groupe désigne la Spé parante quand elle donne le meilleur Test', () => {
    const sansGroupe = arme({ subType: undefined });
    expect(parade(porteur([cac(GROUPE, 10), cac(PARANT, 0)]), sansGroupe)).toEqual({ spe: PARANT, valeur: 30, ligne: undefined });
    expect(parade(porteur([cac(GROUPE, 25), cac(PARANT, 0)]), sansGroupe)).toEqual({ spe: undefined, valeur: 55, ligne: -20 });
  });

  it('une arme Défensive à deux mains n’ouvre jamais la Spé parante, ni tenue à une main par un autre maniement', () => {
    const c = porteur([cac(GROUPE, 0), cac(DEUX, 0), cac(PARANT, 30)]);
    expect(parade(c, arme({ subType: DEUX, hands: 2 })).spe).toBe(DEUX);
    const batarde: Pick<Weapon, 'subType' | 'hands' | 'qualities' | 'manieAussi'> = { subType: DEUX, hands: 2, qualities: [{ id: 'defensive' }], manieAussi: { [GROUPE]: { mains: 1 } } };
    expect(maniementRetenu(c, batarde, 1, cat, 20)?.groupe).toBe(GROUPE);
    expect(maniementRetenu(c, batarde, undefined, cat, 20)).toBeUndefined();
    expect(parade(c, arme({ subType: DEUX, hands: 1, manieAussi: batarde.manieAussi })).spe).toBe(GROUPE);
  });

  it('l’attaque retient la Spé aux Augmentations les plus hautes, sans pénalité évitée, et garde sa pénalité de main secondaire', () => {
    const ennemi = combattantDeTest({ id: 'e' });
    const haute = porteur([cac(GROUPE, 5), cac(PARANT, 15)]);
    expect(attackTestOf(haute, arme(), 'melee', { cat }).skill?.spec).toBe(PARANT);
    expect(ligneDe(attackModifiers(haute, ennemi, arme(), { kind: 'melee' }).mods, MAIN_SECONDAIRE)?.value).toBe(-20);
    expect(attackTestOf(porteur([cac(GROUPE, 15), cac(PARANT, 5)]), arme(), 'melee', { cat }).skill?.spec).toBe(GROUPE);
  });
});
