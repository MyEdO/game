/** Les runes naines de talisman, de protection et d'ingénierie, celles des objets nommés (LSS) et de Ghal-Maraz, une par
 *  famille d'effet joué, sur la donnée du catalogue. DPG 34 l.175-437 ; LSS 05 l.49 ; EER 084 l.449-453 ; MyEdO/game#7464 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { bonus } from '../engine/characteristics';
import { drDuPorteur } from '../engine/conditions';
import { resolveMelee, resolveRanged, type AttackResult } from '../engine/combat';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { deDeLaPartie, deFixe, desEnSuite } from '../engine/dice.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { hydratePoste, itemFromTrappingById, recomputeLoadout } from '../engine/items';
import { fortuneMax } from '../engine/talentEffects';
import type { Combatant, HitLocation, ItemInstance, Weapon } from '../engine/types';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { battleRng, poserBattleRng } from './battleRng';
import { draineEtapes } from './cascade.testkit';
import { fireWakeTriggers } from './clockHooks';
import { fireRoundStartTriggers } from './combat/roundHooks';
import { emitCombatEvent } from './combatEvents';
import { applyAttackResult } from './combatFlow';
import type { BattleState } from './etat';
import { emptyScene } from './monde/scene';

const cat = catalogueDuProcessus();
/** L'objet `id` du catalogue, gravé de `rune` ; hors service sans `porte`. */
const grave = (id: string, rune?: string, porte = true): ItemInstance => {
  const o = itemFromTrappingById(id, idsDeTest)!;
  return { ...o, uid: id, equipped: porte, qualities: [...o.qualities, ...(rune ? [{ id: rune }] : [])] };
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
  resolveRanged(() => undefined, a, c, arme, desEnSuite([jet], { ensuite: 50 }), 4, 'corps', undefined, undefined, 2, false, undefined, undefined, false, cat);

/** Le coup `res` de `a` porté à `c` par `arme`, chaque dé de la suite tombé sur 5 : les étapes tirées, et la partie. */
function frapper(a: Combatant, c: Combatant, res: AttackResult, arme = a.weapons[0]) {
  const banc = auCombat([a, c], 5);
  applyAttackResult(banc.getState, banc.setState, a, c, arme, res);
  return { etapes: draineEtapes(banc.getState, 50, (e) => 5 * (e.de?.spec.n ?? 1)), banc };
}

describe('talismans : le porteur seul (DPG 34 l.175-261)', () => {
  it('Chance : +1 au maximum de Chance tant que le talisman est porté (l.207)', () => {
    const chance = (porte: boolean, rune?: string) => fortuneMax(heros([grave('amulette', rune, porte)], { fate: 2, fortune: 2 }), cat);
    expect([chance(true), chance(true, 'rune-de-chance'), chance(false, 'rune-de-chance')]).toEqual([2, 3, 2]);
  });
  it('Rétablissement : le réveil rend le Bonus d’Endurance en Blessures (l.213)', () => {
    const rendues = (porte: boolean, rune?: string) => {
      const banc = ouvrirLeBanc();
      banc.setState({ party: [heros([grave('amulette', rune, porte)], { wounds: { ...blessuresDeBase(20), current: 5 } })] });
      fireWakeTriggers(banc.getState, { rng: battleRng() }, banc.getState().party);
      return banc.getState().party[0].wounds.current - 5;
    };
    expect([rendues(true), rendues(true, 'rune-de-retablissement'), rendues(false, 'rune-de-retablissement')]).toEqual([0, bonus(40), 0]);
  });
  it('Garde : −10 aux attaques qui visent le porteur, en mêlée comme au tir (l.231)', () => {
    const [epeiste, archer] = [heros([grave('epee')], { id: 'e' }), heros([grave('arc')], { id: 'e' })];
    const cibles = (rune?: string) => { const c = heros([grave('amulette', rune)]); return [enMelee(epeiste, c, 12), auTir(archer, c, archer.weapons[0], 12)].map((r) => r.attackerDetail!.target); };
    const [nu, garde] = [cibles(), cibles('rune-de-garde')];
    expect(garde.map((v, i) => v - nu[i])).toEqual([-10, -10]);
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

describe('runes de protection : autour du porteur (DPG 34 l.263-355)', () => {
  /** Le porteur nain, un nain à 6 m, un à 12, un à 14, un humain et un nain adverse au contact. */
  const ligne = (rune: string, porte = true): Combatant[] => [
    heros([grave('etendard', rune, porte)], { id: 'porteur', groups: ['nain'] }),
    ...([['six', 3, 'nain'], ['douze', 6, 'nain'], ['quatorze', 7, 'nain'], ['humain', 1, 'humain']] as const).map(([id, x, g]) => heros([], { id, pos: { x, y: 0 }, groups: [g] })),
    ennemi({ pos: { x: 0, y: 1 }, groups: ['nain'] }),
  ];
  it.each([['rune-de-bataille', true, [1, 1, 0, 0, 0, 0]], ['rune-maitresse-de-stromni-barbe-rousse', true, [1, 1, 1, 0, 0, 0]], ['rune-de-bataille', false, [0, 0, 0, 0, 0, 0]]] as const)(
    '%s, portée %s : 1 Avantage aux nains alliés à portée, au début du combat (l.277, l.355)', (rune, porte, attendu) => {
      const banc = auCombat(ligne(rune, porte));
      const battle = banc.getState().battle!;
      emitCombatEvent('onCombatStart', { get: banc.getState, set: banc.setState, battle, audience: battle.combatants, sink: () => {}, triggerCtx: { rng: battleRng() } });
      expect(banc.getState().battle!.combatants.map((c) => c.advantage)).toEqual(attendu);
    });
  it('Tuevermine : au début du Round, skavens et rats à portée perdent 2 Blessures, sans Endurance ni PA (l.331)', () => {
    const rat = (id: string, x: number, groups: string[]) => ennemi({ id, pos: { x, y: 0 }, groups });
    const banc = auCombat([heros([grave('etendard', 'rune-de-tuevermine')], { groups: ['nain'] }), rat('skaven', 1, ['skaven']), rat('rat', 3, ['bete', 'rats']), rat('loin', 4, ['skaven']), rat('loup', 2, ['bete'])]);
    fireRoundStartTriggers(banc.getState, banc.setState, banc.getState().battle!, () => {});
    expect(['skaven', 'rat', 'loin', 'loup'].map((id) => 60 - lu(banc, id).wounds.current)).toEqual([2, 2, 0, 0]);
  });
});

describe('runes d’ingénierie : la pièce servie (DPG 34 l.363-389)', () => {
  /** Le chef de pièce d'une baliste gravée de `n` exemplaires de `rune`. */
  const chef = (rune: string, n: number): Combatant => {
    const poste = hydratePoste({ engin: { id: 'baliste' }, side: 'tribord', crewIds: ['h'] }, 'poste', cat);
    const c = heros([], { mannedPoste: { ...poste, item: { ...poste.item, qualities: [...poste.item.qualities, ...Array.from({ length: n }, () => ({ id: rune }))] } } });
    c.characteristics['capacite-de-tir'] = 20;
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
  it('Embrasement : la cible touchée prend un État En flammes par rune (l.377)', () => {
    expect(ecarts('rune-d-embrasement', (c) => {
      const e = loin();
      const { banc } = frapper(c, e, auTir(c, e, piece(c), 12), piece(c));
      return lu(banc, 'e').conditions.find((x) => x.id === 'en-flammes')?.value ?? 0;
    })).toEqual([1, 3]);
  });
});

describe('runes des objets nommés', () => {
  it('Préservation : sans Points faibles, un Coup Critique Empaleur n’ignore plus les PA (LSS 05 l.49)', () => {
    const perdues = (rune?: string) => enMelee(heros([grave('rapiere')]), heros([grave('plastron-en-gromril', rune)], { id: 'e' }), 11).woundsLost!;
    expect(perdues() - perdues('rune-de-preservation')).toBe(3);
  });
  const GHAL_MARAZ = 'ghal-maraz-regenere';
  it('Courage : +2 DR au Calme contre la Peur et la Terreur, à qui tient le marteau (EER 084 l.452)', () => {
    const dr = (psych: string, arme = GHAL_MARAZ) => drDuPorteur(heros([grave(arme)]), { teste: { skill: { id: 'calme' } }, contexte: 'psych', psych } as never, cat)
      .filter((m) => m.ref?.id === 'rune-de-courage').map((m) => m.dr);
    expect([dr('peur'), dr('terreur'), dr('haine'), dr('peur', 'ghal-maraz')]).toEqual([[2], [2], [], []]);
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
