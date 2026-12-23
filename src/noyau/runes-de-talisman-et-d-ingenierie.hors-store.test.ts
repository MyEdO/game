/** Les runes naines de talisman et d'ingénierie, celles des objets nommés (LSS) et de Ghal-Maraz, sur la donnée du
 *  catalogue ; les auras, `runes-naines-auras.hors-store.test.ts`. DPG 34 l.175-437 ; LSS 05 l.49 ; EER 084 l.449-453 ; MyEdO/game#7464 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { bonus } from '../engine/characteristics';
import { resolveMelee, resolveRanged, type AttackResult } from '../engine/combat';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { deDeLaPartie, deFixe, desEnSuite } from '../engine/dice.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { groupsFor } from '../engine/groups';
import { hydratePoste, itemFromTrappingById, recomputeLoadout } from '../engine/items';
import { fearSourceFor } from '../engine/psychology';
import { hasQuality } from '../engine/qualities/dispatch';
import { traitSeesInDark } from '../engine/traits/dispatch';
import { fortuneMax } from '../engine/talentEffects';
import type { Combatant, HitLocation, ItemInstance, Weapon } from '../engine/types';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { battleRng, poserBattleRng } from './battleRng';
import { draineEtapes } from './cascade.testkit';
import { fireWakeTriggers } from './clockHooks';
import { applyAttackResult, firedWeapon } from './combatFlow';
import type { BattleState } from './etat';
import { drDuPorteur } from './ligneDeJet';
import { emptyScene } from './monde/scene';

const cat = catalogueDuProcessus();
/** L'objet `id` du catalogue, gravé de `n` exemplaires de `rune` ; hors service sans `porte`. */
const grave = (id: string, rune?: string, porte = true, n = 1): ItemInstance => {
  const o = itemFromTrappingById(id, idsDeTest)!;
  return { ...o, uid: id, equipped: porte, qualities: [...o.qualities, ...(rune ? Array.from({ length: n }, () => ({ id: rune })) : [])] };
};
const heros = (items: ItemInstance[], reste: Partial<Combatant> = {}): Combatant => {
  const arme = items.find((i) => i.kind === 'melee' || i.kind === 'distance');
  const c = combattantDeTest({
    id: 'h', kind: 'heros', pos: { x: 0, y: 0 }, characteristics: { 'capacite-de-combat': 60, 'capacite-de-tir': 60, endurance: 40 }, wounds: blessuresDeBase(20), items,
    loadouts: [{ id: 'main', main: arme?.uid }] as Combatant['loadouts'], activeLoadoutId: 'main', ...reste,
  });
  recomputeLoadout(c);
  return c;
};
const ennemi = (reste: Partial<Combatant> = {}): Combatant => heros([], { id: 'e', kind: 'ennemi', pos: { x: 1, y: 0 }, wounds: blessuresDeBase(60), ...reste });

function auCombat(combatants: Combatant[], de = 50): Banc {
  const banc = ouvrirLeBanc();
  const order = combatants.map((c) => c.id);
  banc.setState({
    mode: 'battle', scene: emptyScene('forge', 20, 4), party: combatants.filter((c) => c.kind === 'heros'), journal: [], pendingCascade: null, suspendedCascades: [],
    battle: { combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as unknown as BattleState,
  });
  poserBattleRng(deDeLaPartie(deFixe(de)));
  return banc;
}
const lu = (banc: Banc, id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;

const enMelee = (a: Combatant, c: Combatant, jet: number, location: HitLocation = 'corps'): AttackResult =>
  resolveMelee(a, c, a.weapons[0], desEnSuite([jet], { ensuite: 50 }), { defense: 'aucune', location }, cat);
const auTir = (a: Combatant, c: Combatant, arme: Weapon, jet: number): AttackResult =>
  resolveRanged(() => undefined, a, c, arme, desEnSuite([jet], { ensuite: 50 }), 4, 'corps', undefined, undefined, 2, false, undefined, undefined, cat);

/** Le coup `res` de `a` porté à `c` par `arme`, toute la suite jouée au dé 5 : les étapes tirées, et la partie. */
function frapper(a: Combatant, c: Combatant, res: AttackResult, arme = a.weapons[0]) {
  const banc = auCombat([a, c], 5);
  applyAttackResult(banc.getState, banc.setState, a, c, arme, res);
  return { etapes: draineEtapes(banc.getState, 50, () => 5), banc };
}

describe('talismans : le porteur seul (DPG 34 l.175-261)', () => {
  it('Chance : +1 par rune au maximum de Chance tant que le talisman est porté (l.207)', () => {
    const chance = (porte: boolean, n: number) => fortuneMax(heros([grave('amulette', 'rune-de-chance', porte, n)], { fate: 2, fortune: 2 }), cat);
    expect([[true, 0], [true, 1], [true, 3], [false, 3]].map(([porte, n]) => chance(!!porte, Number(n)))).toEqual([2, 3, 5, 2]);
  });
  it('Rétablissement : le réveil rend le Bonus d’Endurance en Blessures, une fois par rune (l.213)', () => {
    const rendues = (porte: boolean, n: number) => {
      const banc = ouvrirLeBanc();
      banc.setState({ party: [heros([grave('amulette', 'rune-de-retablissement', porte, n)], { wounds: { ...blessuresDeBase(20), current: 5 } })] });
      fireWakeTriggers(banc.getState, { rng: battleRng() }, banc.getState().party);
      return banc.getState().party[0].wounds.current - 5;
    };
    expect([rendues(true, 0), rendues(true, 1), rendues(true, 3), rendues(false, 3)]).toEqual([0, bonus(40), 3 * bonus(40), 0]);
  });
  it('Garde : −10 par rune aux attaques qui visent le porteur, en mêlée comme au tir (l.231)', () => {
    const [epeiste, archer] = [heros([grave('epee')], { id: 'e' }), heros([grave('arc')], { id: 'e' })];
    const cibles = (n: number) => {
      const c = heros([grave('amulette', 'rune-de-garde', true, n)]);
      return [
        resolveMelee(epeiste, c, epeiste.weapons[0], desEnSuite([12], { ensuite: 50 }), { defense: 'aucune' }, cat),
        resolveRanged(() => undefined, archer, c, archer.weapons[0], desEnSuite([12], { ensuite: 50 }), 4, undefined, undefined, undefined, 2, false, undefined, undefined, cat),
      ].map((r) => r.attackerDetail!.target);
    };
    const nu = cibles(0);
    expect([1, 3].map((n) => cibles(n).map((v, i) => v - nu[i]))).toEqual([[-10, -10], [-30, -30]]);
  });
  it('Dépit : qui blesse le porteur en mêlée subit 2d10 Dégâts, réduits par son Bonus d’Endurance ; ni au tir, ni sans Blessure (l.261)', () => {
    const DEPIT = 'rune-maitresse-de-depit';
    const subies = (arme: string, rune: string | undefined, blessures?: number) => {
      const a = ennemi({ items: [grave(arme)], loadouts: [{ id: 'main', main: arme }] as Combatant['loadouts'] });
      recomputeLoadout(a);
      const h = heros([grave('amulette', rune)], { wounds: blessuresDeBase(60) });
      const res = arme === 'arc' ? auTir(a, h, a.weapons[0], 12) : enMelee(a, h, 12);
      const { banc } = frapper(a, h, blessures === undefined ? res : { ...res, woundsLost: blessures });
      return 60 - lu(banc, 'e').wounds.current;
    };
    expect([subies('epee', DEPIT), subies('epee', undefined), subies('arc', DEPIT), subies('epee', DEPIT, 0)]).toEqual([10 - bonus(40), 0, 0, 0]);
  });
});

describe('talisman : Clairvoyance', () => {
  it('trois runes voient dans l’obscurité, deux non (DPG 34 l.183 ; atlas runes-naines)', () => {
    const voit = (n: number, porte = true) => traitSeesInDark(heros([grave('amulette', 'rune-de-clairvoyance', porte, n)]).traits, cat);
    expect([voit(2), voit(3), voit(3, false)]).toEqual([false, true, false]);
  });
});

describe('runes d’ingénierie : la pièce servie (DPG 34 l.363-389)', () => {
  /** Le chef de pièce d'une baliste gravée de `n` exemplaires de `rune`. */
  const chef = (rune: string, n: number): Combatant => {
    const poste = hydratePoste({ engin: { id: 'baliste' }, side: 'tribord', crewIds: ['h'] }, 'poste', cat);
    const c = heros([], { mannedPoste: { ...poste, item: { ...poste.item, qualities: [...poste.item.qualities, ...Array.from({ length: n }, () => ({ id: rune }))] } } });
    c.characteristics['capacite-de-tir'] = 10;
    return c;
  };
  const piece = (c: Combatant): Weapon => c.weapons.find((w) => w.uid === 'poste')!;
  const ecarts = (rune: string, lire: (c: Combatant) => number): number[] => [1, 3].map((n) => lire(chef(rune, n)) - lire(chef(rune, 0)));
  const loin = () => ennemi({ pos: { x: 4, y: 0 } });
  it('Précision : +10 par rune pour toucher (l.371)', () => {
    expect(ecarts('rune-de-precision', (c) => auTir(c, loin(), piece(c), 12).attackerDetail!.target)).toEqual([10, 30]);
  });
  it('Pénétration : +2 Dégâts par rune (l.389)', () => {
    expect(ecarts('rune-de-penetration', (c) => auTir(c, loin(), piece(c), 12).damage!)).toEqual([2, 6]);
  });
  it('Traque : +20 par rune pour toucher une cible qui vole, elle seule (l.401)', () => {
    const [vole, marche] = [{ traits: [{ id: 'vol', value: 40 }], flying: true }, {}].map((r) => (c: Combatant) => auTir(c, ennemi({ pos: { x: 4, y: 0 }, ...r }), piece(c), 12).attackerDetail!.target);
    expect([ecarts('rune-de-traque', vole), ecarts('rune-de-traque', marche)]).toEqual([[20, 60], [0, 0]]);
  });
  it('Embrasement : la cible touchée prend un État En flammes par rune (l.377)', () => {
    expect(ecarts('rune-d-embrasement', (c) => {
      const e = loin();
      const { banc } = frapper(c, e, auTir(c, e, piece(c), 12), piece(c));
      return lu(banc, 'e').conditions.find((x) => x.id === 'en-flammes')?.value ?? 0;
    })).toEqual([1, 3]);
  });
});

describe('runes des objets nommés', () => {
  it('Skaldour : 4 Dégâts de moins à qui porte la pièce ; un coup à 0 Dégât ne blesse pas (LSS 05 l.53)', () => {
    const perdues = (rune: string | undefined, force: number, endurance = 0) => enMelee(
      heros([grave('epee')], { characteristics: { 'capacite-de-combat': 80, force } as Combatant['characteristics'] }),
      heros([grave('plastron-en-gromril', rune)], { id: 'e', characteristics: { endurance } as Combatant['characteristics'] }), 60, 'brasD').woundsLost!;
    const SKALDOUR = 'rune-maitresse-de-skaldour';
    expect(perdues(undefined, 60) - perdues(SKALDOUR, 60)).toBe(4);
    expect([perdues(undefined, 60, 99), perdues(SKALDOUR, 60, 99)]).toEqual([1, 1]);
    expect([perdues(undefined, 0), perdues(SKALDOUR, 0)]).toEqual([4, 0]);
  });
  it('Écrasement : les Blessures infligées doublent, plus quatre ; rien si le coup ne blesse pas (LSS 09 l.45)', () => {
    const perdues = (rune?: string, reste: Partial<Combatant> = {}) => enMelee(heros([grave('epee', rune)]), ennemi(reste), 12).woundsLost!;
    const ECRASEMENT = 'rune-maitresse-d-ecrasement';
    expect(perdues(ECRASEMENT)).toBe(2 * perdues() + 4);
    expect(perdues(ECRASEMENT, { inert: true })).toBe(0);
  });
  it('Préservation : sans Points faibles, un Coup Critique Empaleur n’ignore plus les PA (LSS 05 l.49)', () => {
    const perdues = (rune?: string) => enMelee(heros([grave('rapiere')]), heros([grave('plastron-en-gromril', rune)], { id: 'e' }), 11).woundsLost!;
    expect(perdues() - perdues('rune-de-preservation')).toBe(3);
  });
  const GHAL_MARAZ = 'ghal-maraz-regenere';
  it('Courage : +2 DR par rune au Calme contre la Peur et la Terreur, à qui tient le marteau (EER 084 l.452)', () => {
    const dr = (psych: string, arme = GHAL_MARAZ, rune?: string) => drDuPorteur(heros([grave(arme, rune)]), { teste: { skill: { id: 'calme' } }, contexte: 'psych', psych } as never, cat)
      .filter((m) => m.dr).map((m) => [m.ref?.id, m.dr]);
    const COURAGE = ['rune-de-courage', 2];
    expect([dr('peur'), dr('terreur'), dr('haine'), dr('peur', 'ghal-maraz'), dr('peur', GHAL_MARAZ, 'rune-de-courage')]).toEqual([[COURAGE], [COURAGE], [], [], [COURAGE, COURAGE]]);
  });
  it('Tuegobelin : l’arme est Percutante contre orc, gobelin, snotling ou hobgobelin, et contre eux seuls (EER 010 l.539)', () => {
    const arme = (id: string, groups: string[]) => {
      const [a, c] = [heros([grave(id)], { skills: ['base', 'deux-mains'].map((spec) => ({ id: 'corps-a-corps', spec, advances: 5 })) as Combatant['skills'] }), ennemi({ groups })];
      const banc = auCombat([a, c]);
      return hasQuality(firedWeapon(() => undefined, banc.getState().scene, a, c, a.weapons[0].uid, [a, c], undefined, undefined, cat), 'percutante', cat);
    };
    const BESTIAIRE = ['orc', 'gobelin', 'snotling', 'hobgobelin', 'troll', 'skaven'].map((id) => groupsFor({ creature: entreeDe('creatures', id, cat) }, cat));
    expect(BESTIAIRE.map((g) => arme('imitation-de-ghal-maraz', g))).toEqual([true, true, true, true, false, false]);
    expect(arme('ghal-maraz', BESTIAIRE[0])).toBe(true);
    expect(arme('epee', BESTIAIRE[0])).toBe(false);
  });
  it('Ghal-Maraz : les gobelins craignent son porteur, Peur 1 ; ni les orcs, ni les hobgobelins, ni l’imitation (EER 084 l.450 ; EER 010 l.539)', () => {
    const peur = (id: string, creatureId: string) => fearSourceFor(ennemi({ creatureId }), { genre: 'combattant', c: heros([grave(id)]) }, undefined, cat);
    expect(['gobelin', 'gobelin-de-la-nuit', 'gobelin-hcvm', 'orc', 'hobgobelin'].map((g) => peur('ghal-maraz', g)?.indice ?? 0)).toEqual([1, 1, 1, 0, 0]);
    expect([peur(GHAL_MARAZ, 'gobelin'), peur('imitation-de-ghal-maraz', 'gobelin')]).toEqual([{ kind: 'peur', indice: 1 }, null]);
  });
  it('Bris de crânes de Smednir : +40 au Coup Critique à la tête seule (EER 084 l.449)', () => {
    const severite = (lieu: HitLocation, arme = GHAL_MARAZ) => {
      const [a, c] = [heros([grave(arme)]), ennemi({ wounds: blessuresDeBase(200) })];
      const { etapes } = frapper(a, c, { ...enMelee(a, c, 11, lieu), critLocation: lieu });
      return etapes.find((e) => e.kind === 'deviation')!.table!.mod ?? 0;
    };
    expect([severite('tete'), severite('tete', 'epee'), severite('corps')]).toEqual([40, 0, 0]);
  });
});
