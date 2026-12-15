/** Immobilisante et Inflict (Condition) à la touche, sous chaque cœur, et l'arme qui entrave. LDB 62 l.256-258 ;
 *  CRB 086 l.181, l.200, l.236-238 ; CRB 042 l.79 ; #6968 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec, sourceDuCoeur } from '../../data/catalogueAvec.testkit';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { LivreDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { qualiteDeFixture } from '../../engine/bouclierDuCrb.testkit';
import type { AttackResult } from '../../engine/combat';
import { hasCondition } from '../../engine/conditions';
import { blessuresDeBase, combattantDeTest, FICHE_DE_TEST } from '../../engine/combattantDeTest.testkit';
import { itemFromTrappingById } from '../../engine/items';
import { issueDuCoupDeTest } from '../../engine/journal.testkit';
import type { Combatant, HitLocation, Weapon } from '../../engine/types';
import { ouvrirLeBanc, SANS_DEROUTE, type Banc } from '../banc.testkit';
import { battleRng, seedBattleRng } from '../battleRng';
import { areaTargets, resolveWeaponArea } from '../combatArea';
import { applyAttackResult, firedAttackBlock } from '../combatFlow';
import { emptyScene } from '../monde/scene';
import { appliquerLaRecuperation } from './recover';

type Coeur = '4e' | '5e';
const COEURS: Coeur[] = ['4e', '5e'];

const IMMOBILISANTE = 'immobilisante-de-fixture';
const IMMOBILISANTE_FIXE = 'immobilisante-fixe-de-fixture';
const EXPLOSION = 'explosion-de-fixture';
const BOLAS = 'bolas-de-fixture';
const INFLIGE = { 'a-terre': 'inflige-a-terre-de-fixture', assourdi: 'inflige-assourdi-de-fixture', 'en-flammes': 'inflige-en-flammes-de-fixture' } as const;

const touche = (ops: object[]) => [{ trigger: 'onHit', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops } } }];
const empetrer = (escapeStrength: unknown, cumul: boolean) =>
  touche([{ op: 'condition', id: { id: 'empetre' }, value: 1, escapeStrength, ...(cumul ? {} : { unlessCondition: { id: 'empetre' } }) }]);
const qualite = (id: string, champs: object) =>
  ({ id, type: 'qualities', label: id, polarite: 'atout', subType: 'arme', desc: 'Qualité de fixture.', source: sourceDuCoeur('4e'), ...champs });
const immobilisante = (id: string, escapeStrength: unknown) =>
  qualite(id, { effects: empetrer(escapeStrength, false), variants: [{ when: { coeur: '5e' }, source: sourceDuCoeur('5e'), effects: empetrer(escapeStrength, true) }] });

const SUR_UNE_JAMBE = { kind: 'any', of: [{ kind: 'location', is: 'jambeG' }, { kind: 'location', is: 'jambeD' }] };
const FIXTURES: Omit<LivreDeTest, 'regles'> = {
  'qualities.json': [
    immobilisante(IMMOBILISANTE, { charOf: 'force' }),
    immobilisante(IMMOBILISANTE_FIXE, '$indice'),
    ...Object.entries(INFLIGE).map(([etat, id]) => qualite(id, { effects: touche([{ op: 'condition', id: { id: etat } }]) })),
    qualiteDeFixture(EXPLOSION, { explosion: 'radius' }, { capabilities: { explosion: 'diameter', sansOpposition: true }, passive: [{ op: 'weaponDamageMod', sansDR: true }] }),
  ] as unknown as NonNullable<LivreDeTest['qualities.json']>,
  'trappings.json': [{
    id: BOLAS, type: 'trappings', label: BOLAS, accord: 'masculin', categorie: 'distance', subType: { id: 'lancer' }, enc: 0, availability: 'rare',
    reach: null, range: { bf: 3 }, loc: null, pa: null, damage: { plusBF: true, flat: 0, bare: true }, qualities: [], price: null, source: sourceDuCoeur('4e'),
    variants: [{ when: { coeur: '5e' }, source: sourceDuCoeur('5e'), onHitEffects: [{ trigger: 'onHit', on: 'victime', flow: { kind: 'si', condition: SUR_UNE_JAMBE, alors: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [
      { op: 'condition', id: { id: 'empetre' }, value: 1, escapeStrength: 35 }, { op: 'condition', id: { id: 'a-terre' } }] } } } }] }],
  }] as unknown as NonNullable<LivreDeTest['trappings.json']>,
};
const CAT: Record<Coeur, Catalogue> = {
  '4e': catalogueAvec(FIXTURES, { regles: SANS_DEROUTE, coeur: '4e' }),
  '5e': catalogueAvec(FIXTURES, { regles: SANS_DEROUTE, coeur: '5e' }),
};

const arme = (uid: string, qualities: Weapon['qualities'], type: Weapon['type'] = 'melee'): Weapon =>
  ({ uid, label: uid, type, damage: { plusBF: true, flat: 0, bare: true }, qualities, hand: 'main', hands: 1, ...(type === 'distance' ? { range: 20 } : {}) });
const combattant = (id: string, x: number, over: Partial<Combatant> = {}): Combatant =>
  combattantDeTest({ id, kind: 'ennemi', camp: 'ennemi', porteurDeFiche: FICHE_DE_TEST, pos: { x, y: 0 }, size: 'moyenne', wounds: blessuresDeBase(30), characteristics: { force: 47 }, ...over } as Partial<Combatant>);

/** Un combat de `porteur` contre `victime` sur le banc du cœur `coeur`. */
function combat(coeur: Coeur, armes: Weapon[]): Banc {
  const banc = ouvrirLeBanc({ catalogue: CAT[coeur] });
  seedBattleRng(1);
  banc.setState({
    scene: emptyScene('scene-test', 8, 4), gameTime: 12 * 60,
    battle: { combatants: [combattant('porteur', 0, { weapons: armes }), combattant('victime', 1)], order: ['porteur', 'victime'], turn: 0, round: 1, log: [], acted: false, movementUsed: 0, movedPreAction: false, reachable: new Map() } as never,
  });
  return banc;
}
const vivant = (banc: Banc, id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;
/** Le coup de `w`, réussi ou manqué, à la Localisation `location`, par le flux de la touche (`applyAttackResult`). */
function frapper(banc: Banc, w: Weapon, hit = true, location: HitLocation = 'corps'): void {
  const res = {
    hit, attackerRoll: 30, netSL: 2, critical: false, advantageTo: 'attaquant', defenderDefeated: false, woundsLost: 0, location,
    attackerDetail: { roll: 30, target: 50, success: hit, sl: 2 }, issue: issueDuCoupDeTest(hit),
  } as unknown as AttackResult;
  applyAttackResult(banc.getState, banc.setState, vivant(banc, 'porteur'), vivant(banc, 'victime'), w, res);
}
const empetre = (banc: Banc) => vivant(banc, 'victime').conditions.find((x) => x.id === 'empetre');

describe('Immobilisante à la touche (LDB 62 l.256-258 ; CRB 086 l.236-238)', () => {
  it.each(COEURS)('%s : sans Indice, la Force d’évasion est la Force du porteur', (coeur) => {
    const w = arme('lacet', [{ id: IMMOBILISANTE }]);
    const banc = combat(coeur, [w]);
    frapper(banc, w);
    expect(empetre(banc)?.escapeStrength).toBe(47);
  });
  it.each(COEURS)('%s : à Indice, la Force d’évasion est l’Indice de l’instance', (coeur) => {
    const w = arme('filet', [{ id: IMMOBILISANTE_FIXE, value: coeur === '4e' ? 55 : 50 }], 'distance');
    const banc = combat(coeur, [w]);
    frapper(banc, w);
    expect(empetre(banc)?.escapeStrength).toBe(coeur === '4e' ? 55 : 50);
  });
  it('deux touches : Empêtré se cumule sous 5e (CRB 042 l.79), pas sous 4e', () => {
    const pions = (coeur: Coeur) => {
      const w = arme('lacet', [{ id: IMMOBILISANTE }]);
      const banc = combat(coeur, [w]);
      frapper(banc, w);
      frapper(banc, w);
      return empetre(banc)?.value;
    };
    expect({ '4e': pions('4e'), '5e': pions('5e') }).toEqual({ '4e': 1, '5e': 2 });
  });
});

describe('Inflict (Condition) : l’État à la touche, rien à l’échec (CRB 086 l.236)', () => {
  it.each(Object.entries(INFLIGE))('%s', (etat, id) => {
    const pose = (hit: boolean) => {
      const w = arme('arme', [{ id }]);
      const banc = combat('5e', [w]);
      frapper(banc, w, hit);
      return hasCondition(vivant(banc, 'victime'), etat, CAT['5e']);
    };
    expect({ touche: pose(true), manque: pose(false) }).toEqual({ touche: true, manque: false });
  });
  it('l’État passe aux cibles secondaires d’une Explosion (CRB 086 l.212)', () => {
    const w = arme('bombe', [{ id: EXPLOSION, value: 5 }, { id: INFLIGE.assourdi }], 'distance');
    const banc = combat('5e', [w]);
    const voisin = combattant('voisin', 2);
    banc.setState({ battle: { ...banc.getState().battle!, combatants: [...banc.getState().battle!.combatants, voisin] } as never });
    const b = banc.getState().battle!;
    resolveWeaponArea(banc.getState, banc.setState, { attacker: b.combatants[0], primaryTarget: b.combatants[1], weapon: w, damage: 8, location: 'corps', distanceTiles: 1 },
      areaTargets(b.combatants, 2), battleRng());
    expect(hasCondition(vivant(banc, 'voisin'), 'assourdi', CAT['5e'])).toBe(true);
  });
});

describe('Bolas : Empêtré 35 et À Terre sur une jambe, sous 5e seulement (CRB 086 l.181, l.200)', () => {
  const bolas = (coeur: Coeur): Weapon => {
    let n = 0;
    const objet = itemFromTrappingById(BOLAS, () => `bolas-${++n}`, undefined, undefined, CAT[coeur])!;
    return { ...arme('bolas', objet.qualities ?? [], 'distance'), ...(objet.onHitEffects ? { onHitEffects: objet.onHitEffects } : {}) };
  };
  const effets = (coeur: Coeur, location: HitLocation) => {
    const w = bolas(coeur);
    const banc = combat(coeur, [w]);
    frapper(banc, w, true, location);
    return { empetre: empetre(banc)?.escapeStrength ?? null, aTerre: hasCondition(vivant(banc, 'victime'), 'a-terre', CAT[coeur]) };
  };
  it('5e : une jambe porte les deux États ; le corps, aucun', () => {
    expect({ jambe: effets('5e', 'jambeD'), corps: effets('5e', 'corps') })
      .toEqual({ jambe: { empetre: 35, aTerre: true }, corps: { empetre: null, aTerre: false } });
  });
  it('4e : aucun de ces effets, même sur une jambe', () => {
    expect(effets('4e', 'jambeG')).toEqual({ empetre: null, aTerre: false });
  });
});

describe('L’arme qui entrave ne frappe pas tant que dure l’entrave (LDB 62 l.258 ; CRB 086 l.238)', () => {
  it.each(COEURS)('%s : refusée après la touche, libérée par l’évasion de la victime ; une autre arme frappe', (coeur) => {
    const lacet = arme('lacet', [{ id: IMMOBILISANTE }]);
    const dague = arme('dague', []);
    const banc = combat(coeur, [lacet, dague]);
    const refus = (w: Weapon) => firedAttackBlock(banc.getState, vivant(banc, 'porteur'), vivant(banc, 'victime'), w.uid)?.reason ?? null;
    frapper(banc, lacet);
    const pendant = { lacet: refus(lacet), dague: refus(dague) };
    appliquerLaRecuperation(banc.getState, vivant(banc, 'victime'), 'empetre', { success: true, netSL: 6 }, undefined);
    expect({ pendant, apres: refus(lacet) }).toEqual({ pendant: { lacet: 'entrave', dague: null }, apres: null });
  });
});
