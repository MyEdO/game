/**
 * Une touche sans attaque propre à sa victime se lit au jet pour toucher du coup dont elle vient : l'armure Partielle de
 * l'allié d'un Oups !, du servant d'une Salve, de la cible secondaire d'une Explosion ou d'un Tir de zone, du prêtre qui
 * prend les Dégâts. LDB 14 l.30, l.34 ; LDB 62 l.254 ; LDB 63 l.86 ; AA 08 l.91-93 ; AA 10 l.275 ; CRB 087 l.48 ; #7547
 */
import { issueDeMarge } from '../engine/issueDeTest';
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { applyOups } from './combatFlow';
import { frapper } from './coupHorsBataille.testkit';
import { MELEE } from './combatDeTest.testkit';
import { resolveWeaponArea, type AreaHit } from './combatArea';
import { battleRng } from './battleRng';
import { fireTriggers } from './triggeredEffects';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById, recomputeLoadout } from '../engine/items';
import { jetPourToucherDe } from '../engine/combat';
import type { Combatant, HitLocation, Weapon } from '../engine/types';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { testScene } from '../scenes/test-fixture';

const ARC = { label: 'Arc', type: 'distance', range: 60, damage: { flat: 6, plusBF: false }, qualities: [] } as unknown as Weapon;
const QUATRE = catalogueDuBanc(SANS_DEROUTE);

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: QUATRE }); });

/** Un combattant coiffé de `casque`, BE 3, 40 Blessures. */
function coiffe(id: string, x: number, casque: 'calotte-de-cuir' | 'coiffe-de-mailles' | 'heaume' | null, cat: Catalogue): Combatant {
  const c = combattantDeTest({ id, label: id, kind: 'heros', pos: { x, y: 5 }, wounds: blessuresDeBase(40), items: [] });
  c.characteristics.endurance = 30;
  if (casque) c.items = [{ ...itemFromTrappingById(casque, idsDeTest, undefined, undefined, cat)!, equipped: true }];
  recomputeLoadout(c, cat);
  return c;
}

function monter(...combatants: Combatant[]): void {
  banc.setState({
    battle: { combatants, order: combatants.map((c) => c.id), turn: 0, round: 1, acted: false, log: [], zones: [] } as never,
    party: combatants, scene: testScene(), facing: {}, pendingCascade: null, suspendedCascades: [],
  });
}

const perdues = (id: string): number => 40 - banc.getState().battle!.combatants.find((c) => c.id === id)!.wounds.current;
/** Les PA de la pièce que la touche a comptés : l'écart avec la même touche sans pièce. */
const comptes = (nu: string, coiffeDe: string): number => perdues(nu) - perdues(coiffeDe);

/** Un tir au jet `jet` dont l'aire de `qualite` prend un combattant tête nue et son voisin à la coiffe de mailles. */
function aire(qualite: 'a-explosion' | 'tir-de-zone', jet: AreaHit['jet'], casque: 'coiffe-de-mailles' | 'heaume' = 'coiffe-de-mailles', cat = QUATRE, qualites: Weapon['qualities'] = []): number {
  const [tireur, cible, nu, coiffee] = [coiffe('tireur', 0, null, cat), coiffe('cible', 10, null, cat), coiffe('nu', 11, null, cat), coiffe('coiffee', 11, casque, cat)];
  banc.recomposer(cat);
  monter(tireur, cible, nu, coiffee);
  const weapon = { ...ARC, qualities: [{ id: qualite, value: 4 }, ...qualites] } as Weapon;
  resolveWeaponArea(banc.getState, banc.setState, { attacker: tireur, primaryTarget: cible, weapon, damage: 12, jet, issue: issueDeMarge(0), location: 'tete', distanceTiles: 10 }, () => () => [nu, coiffee], battleRng());
  expect(perdues('nu'), 'chemin : la cible nue est prise').toBe(9);
  return comptes('nu', 'coiffee');
}

describe('Explosion et Tir de zone : chaque cible se lit au jet du tir', () => {
  for (const qualite of ['a-explosion', 'tir-de-zone'] as const) {
    it.each([['pair', 32, false, 0], ['impair', 33, false, 2], ['impair, Coup Critique', 33, true, 0]] as const)(`${qualite}, jet %s : les PA d’une pièce Partielle`, (_, roll, critical, pa) => {
      expect(aire(qualite, { roll, critical })).toBe(pa);
    });
  }

  it('Points faibles : l’Empaleuse sur un Coup Critique, elle seule (LDB 63 l.90)', () => {
    const empaleuse = [{ id: 'empaleuse' }];
    expect([aire('tir-de-zone', { roll: 33, critical: true }, 'heaume', QUATRE, empaleuse), aire('tir-de-zone', { roll: 32, critical: false }, 'heaume', QUATRE, empaleuse), aire('tir-de-zone', { roll: 33, critical: true }, 'heaume')]).toEqual([0, 2, 2]);
  });

  it('à bout portant, le surcroît se calcule sur les mêmes PA que la touche', () => {
    const surcroit = (roll: number): number => {
      const [tireur, cible] = [coiffe('tireur', 5, null, QUATRE), coiffe('cible', 5, 'coiffe-de-mailles', QUATRE)];
      monter(tireur, cible);
      const weapon = { ...ARC, qualities: [{ id: 'tir-de-zone', value: 2 }] } as Weapon;
      resolveWeaponArea(banc.getState, banc.setState, { attacker: tireur, primaryTarget: cible, weapon, damage: 4, jet: { roll, critical: false }, issue: issueDeMarge(0), location: 'tete', distanceTiles: 0 }, () => () => [], battleRng());
      return perdues('cible');
    };
    expect([surcroit(33), surcroit(32)]).toEqual([1, 2]);
  });

  it('5e : la parité du numéro de Localisation, jamais celle du jet ni le Critique (CRB 087 l.48)', () => {
    const cinq = catalogueDuJeu5e();
    expect([21, 12, 33].map((roll) => aire('tir-de-zone', { roll, critical: roll === 33 }, 'coiffe-de-mailles', cinq))).toEqual([0, 2, 2]);
  });
});

describe('Oups ! 91-00 : l’allié est touché par le jet raté du Test, à ses unités et à sa Localisation (LDB 14 l.30 ; CRB 036 l.92)', () => {
  const toucherLAllie = (jetDuTest: number, die: number, cat = QUATRE) => {
    const touches = (['nu', 'coiffee'] as const).map((id) => {
      banc.recomposer(cat);
      const [maladroit, allie] = [coiffe('maladroit', 4, null, cat), coiffe(id, 5, id === 'nu' ? null : 'coiffe-de-mailles', cat)];
      monter(maladroit, allie);
      applyOups(banc.getState, banc.setState, maladroit, ARC, { tableau: 'oups', jetDuTest });
      avanceEtapeCascade(banc.getState, () => die);
      draineCascade(banc.getState);
      const coup = banc.getState().battle!.log.map((l) => l.entree).find((e) => e.sorte === 'coup');
      return { perdues: perdues(id), ...(coup && 'chiffres' in coup ? { lieu: coup.chiffres.lieu as HitLocation, degats: coup.chiffres.degats } : {}) };
    });
    return { ...touches[0]!, pa: touches[0]!.perdues - touches[1]!.perdues };
  };

  it('le DR et la Localisation viennent du Test, pas du dé du tableau', () => {
    expect(toucherLAllie(33, 95)).toMatchObject({ lieu: 'brasD', degats: 9 });
  });

  it('Maladresse à 90 d’une arme Dangereuse : la Tête, pièce Partielle ignorée au LDB, comptée au CRB (09)', () => {
    expect(toucherLAllie(90, 95)).toMatchObject({ lieu: 'tete', degats: 6, pa: 0 });
    expect(toucherLAllie(90, 95, catalogueDuJeu5e())).toMatchObject({ lieu: 'tete', pa: 2 });
  });
});

describe('Salve, Localisation tirée (AA 10 l.275) : le Test de l’Incident au LDB, le dé de Localisation au CRB', () => {
  const salve = (cat: Catalogue, jetDuTest: number, ...des: number[]): number => {
    banc.recomposer(cat);
    const chef = coiffe('chef', 5, null, cat);
    const aide = coiffe('aide', 5, 'coiffe-de-mailles', cat);
    monter(chef, aide);
    banc.setState({ scene: null });
    chef.mannedPoste = { crewIds: ['chef', 'aide'] } as never;
    const piece = { ...ARC, label: 'Pièce', subType: 'ingenierie', qualities: [{ id: 'salve', value: 9 }, { id: 'arme-d-equipe', value: 3 }], chambered: 5 } as unknown as Weapon;
    applyOups(banc.getState, banc.setState, chef, piece, cat === QUATRE
      ? { id: 'incident-de-tir-l-arme-explose-dans-votre-main-degats-au-bras-principal-arme-detruite', roll: jetDuTest, kind: 'misfire', label: 'Incident', explosion: { dr: jetDuTest % 10 } }
      : { tableau: 'incidentDeTir', jetDuTest });
    for (const de of des) avanceEtapeCascade(banc.getState, () => de);
    return comptes('chef', 'aide');
  };

  it('LDB : le Test est pair, la pièce Partielle est ignorée, quel que soit le dé', () => {
    expect([4, 5].map((lieu) => salve(QUATRE, 44, 6, lieu, lieu))).toEqual([0, 0]);
  });

  it('CRB : le numéro tiré décide', () => {
    const cinq = catalogueDuJeu5e();
    expect([4, 5].map((lieu) => salve(cinq, 99, 10, 6, lieu, lieu))).toEqual([0, 2]);
  });
});

describe('les autres touches du même jet', () => {
  it('Martyr (LDB 43 l.107) : la pièce Partielle du prêtre est ignorée au jet pair', () => {
    const pris = (casque: 'coiffe-de-mailles' | null): number => {
      const [frappeur, garde, pretre] = [coiffe('frappeur', 4, null, QUATRE), coiffe('garde', 5, null, QUATRE), coiffe('pretre', 9, casque, QUATRE)];
      frappeur.kind = 'ennemi';
      frappeur.characteristics['capacite-de-combat'] = 60;
      garde.activeEffects = [{ label: 'Martyr', bonus: 0, duration: { scale: 'rounds', left: 4 }, martyrGuard: 'pretre' }] as never;
      monter(frappeur, garde, pretre);
      frapper(banc, frappeur, garde, [20, 99], { ...MELEE });
      draineCascade(banc.getState);
      return perdues('pretre');
    };
    expect(pris(null)).toBeGreaterThan(0);
    expect(pris('coiffe-de-mailles')).toBe(pris(null));
  });

  it('Bombe d’acide (EERC 036 l.27) : les Dégâts de son effet lisent le jet de la touche', () => {
    const pris = (roll: number): number => {
      const [lanceur, nu, coiffee] = [coiffe('lanceur', 4, null, QUATRE), coiffe('nu', 5, null, QUATRE), coiffe('coiffee', 5, 'coiffe-de-mailles', QUATRE)];
      monter(lanceur, nu, coiffee);
      const bombe = { ...ARC, onHitEffects: [{ trigger: 'onHit', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: 10, ignoreTB: false, ignoreAP: false, weaponHit: true }] } } }] } as unknown as Weapon;
      for (const victim of [nu, coiffee]) fireTriggers(banc.getState, lanceur, 'onHit', { victim, weapon: bombe, jet: jetPourToucherDe({ attackerRoll: roll, critical: false }), location: 'tete', attackType: 'distance', rng: battleRng() });
      return comptes('nu', 'coiffee');
    };
    expect([pris(32), pris(33)]).toEqual([0, 2]);
  });
});
