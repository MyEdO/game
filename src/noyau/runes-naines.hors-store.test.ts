/** Les runes naines d'arme et d'armure du catalogue, une par famille d'effet, jouées par le noyau. DPG 34 l.11-173 ;
 *  MDG 06 l.249-255 ; LRCC 71 l.27 ; EER 010 l.541 ; MyEdO/game#7464 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { blessuresReconciliees, effectiveChar } from '../engine/characteristics';
import { initiativeEnCombat, resolveMelee, type AttackResult } from '../engine/combat';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { deDeLaPartie, deFixe, desEnSuite } from '../engine/dice.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById, recomputeLoadout } from '../engine/items';
import { fearSourceFor } from '../engine/psychology';
import { effectiveTalents } from '../engine/talentsPossedes';
import type { Combatant, HitLocation, ItemInstance } from '../engine/types';
import { ouvrirLeBanc } from './banc.testkit';
import { poserBattleRng } from './battleRng';
import { draineEtapes } from './cascade.testkit';
import { applyAttackResult } from './combatFlow';
import type { BattleState } from './etat';
import { emptyScene } from './monde/scene';

const cat = catalogueDuProcessus();
/** L'objet `id` du catalogue, gravé de `n` exemplaires de `rune`. */
const grave = (id: string, rune?: string, n = 1): ItemInstance => {
  const o = itemFromTrappingById(id, idsDeTest)!;
  return { ...o, uid: id, equipped: true, qualities: [...o.qualities, ...(rune ? Array.from({ length: n }, () => ({ id: rune })) : [])] };
};
const porteur = (it: ItemInstance, reste: Partial<Combatant> = {}): Combatant => {
  const c = combattantDeTest({
    id: 'h', characteristics: { 'capacite-de-combat': 60 }, kind: 'heros', pos: { x: 0, y: 0 }, wounds: blessuresDeBase(20), items: [it],
    loadouts: [{ id: 'main', main: it.kind === 'melee' ? it.uid : undefined }] as Combatant['loadouts'], activeLoadoutId: 'main', ...reste,
  });
  recomputeLoadout(c);
  return c;
};
const cible = (reste: Partial<Combatant> = {}): Combatant =>
  combattantDeTest({ id: 'e', kind: 'ennemi', pos: { x: 1, y: 0 }, wounds: blessuresDeBase(60), ...reste });

/** L'attaque de `a` sur `c` au jet `jet`, sans défense. */
const attaquer = (a: Combatant, c: Combatant, jet: number, location: HitLocation = 'corps'): AttackResult =>
  resolveMelee(a, c, a.weapons[0], desEnSuite([jet], { ensuite: 50 }), { defense: 'aucune', location }, cat);
/** Ce que `lire` rend de l'épée gravée de un puis trois exemplaires de `rune`, moins ce qu'il rend de l'épée nue. */
const ecarts = (rune: string, lire: (c: Combatant) => number): number[] => {
  const nue = lire(porteur(grave('epee')));
  return [1, 3].map((n) => lire(porteur(grave('epee', rune, n))) - nue);
};

/** Le coup de `a` porté à `c`, toute la suite jouée au dé `de` : les étapes tirées. */
function frapper(a: Combatant, c: Combatant, res: AttackResult, de: number) {
  const banc = ouvrirLeBanc();
  const order = [a.id, c.id];
  banc.setState({
    mode: 'battle', scene: emptyScene('forge', 6, 2), party: [a], journal: [], pendingCascade: null, suspendedCascades: [],
    battle: { combatants: [a, c], order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as unknown as BattleState,
  });
  poserBattleRng(deDeLaPartie(deFixe(de)));
  applyAttackResult(banc.getState, banc.setState, a, c, a.weapons[0], res);
  const etapes = draineEtapes(banc.getState, 50, () => de);
  return { etapes, cible: banc.getState().battle!.combatants.find((x) => x.id === c.id)! };
}

describe('les runes répétables d’une arme se cumulent (DPG 33 l.19)', () => {
  it('Découpe : +1 Dégât par rune (DPG 34 l.15)', () => {
    expect(ecarts('rune-de-decoupe', (c) => attaquer(c, cible(), 12).damage!)).toEqual([1, 3]);
  });
  it('Tranchant : la touche ignore 2 PA par rune (DPG 34 l.27)', () => {
    const blinde = () => cible({ armour: { tete: 7, corps: 7, brasG: 7, brasD: 7, jambeG: 7, jambeD: 7 } });
    expect(ecarts('rune-de-tranchant', (c) => attaquer(c, blinde(), 1).woundsLost!)).toEqual([2, 6]);
  });
  it('Frappe : +10 par rune au Test d’attaque de cette arme, non à la Capacité de Combat (MDG 06 l.255)', () => {
    expect(ecarts('rune-de-frappe', (c) => attaquer(c, cible(), 12).attackerDetail!.target)).toEqual([10, 30]);
    expect(ecarts('rune-de-frappe', (c) => effectiveChar(c, 'capacite-de-combat', cat))).toEqual([0, 0]);
  });
  it('Vitesse : +10 par rune à l’Initiative en combat, rien hors de lui (MDG 06 l.251)', () => {
    expect(ecarts('rune-de-vitesse', (c) => initiativeEnCombat(c, cat))).toEqual([10, 30]);
    expect(ecarts('rune-de-vitesse', (c) => effectiveChar(c, 'initiative', cat))).toEqual([0, 0]);
  });
  it.each(['tete', 'corps', 'brasD', 'jambeG'] as const)('Rétribution : +20 par rune au jet de Blessure critique, %s (DPG 34 l.21)', (lieu) => {
    expect(ecarts('rune-de-retribution', (a) => {
      const c = cible();
      const { etapes } = frapper(a, c, { ...attaquer(a, c, 11, lieu), critLocation: lieu }, 30);
      return etapes.find((e) => e.kind === 'deviation')!.table!.mod!;
    })).toEqual([20, 60]);
  });
  it('Feu : la touche embrase, un État par rune ; l’imitation de Ghal-Maraz en pose un (EER 010 l.541)', () => {
    const flammes = (a: Combatant): number => {
      const c = cible();
      return frapper(a, c, attaquer(a, c, 12), 50).cible.conditions.find((x) => x.id === 'en-flammes')?.value ?? 0;
    };
    expect(ecarts('rune-de-feu', flammes)).toEqual([1, 3]);
    expect(flammes(porteur(grave('imitation-de-ghal-maraz')))).toBe(1);
  });
});

describe('les autres effets d’une arme gravée', () => {
  it('Skalf Marteau-noir : toute attaque réussie est un Coup Critique, une ratée non (DPG 34 l.97)', () => {
    const critique = (jet: number, rune?: string) => { const { hit, critical } = attaquer(porteur(grave('epee', rune)), cible(), jet); return [hit, critical]; };
    const SKALF = 'rune-maitresse-de-skalf-marteau-noir';
    expect([critique(12), critique(12, SKALF), critique(98, SKALF)]).toEqual([[true, false], [true, true], [false, false]]);
  });
  it('Effroi : le porteur inspire une Peur de 1 tant que l’arme est dégainée (DPG 34 l.33)', () => {
    const peur = (c: Combatant) => fearSourceFor(cible(), { genre: 'combattant', c }, undefined, cat);
    const rangee = { loadouts: [{ id: 'main' }, { id: 'autre', main: 'epee' }] as Combatant['loadouts'] };
    expect([porteur(grave('epee', 'rune-d-effroi')), porteur({ ...grave('epee', 'rune-d-effroi'), equipped: false }, rangee), porteur(grave('epee'))].map(peur))
      .toEqual([{ kind: 'peur', indice: 1 }, null, null]);
  });
  it('Fureur : l’arme en main donne le Talent (DPG 34 l.45)', () => {
    const talent = (rune?: string) => effectiveTalents(porteur(grave('epee', rune)), cat).some((t) => t.talentId === 'maniement-de-deux-armes');
    expect([talent(), talent('rune-de-fureur')]).toEqual([false, true]);
  });
});

describe('les runes d’une armure en gromril', () => {
  const PLASTRON = 'plastron-en-gromril';
  const plastron = (rune?: string, porte = true) => porteur({ ...grave(PLASTRON, rune), equipped: porte });
  const endurance = (c: Combatant) => effectiveChar(c, 'endurance', cat);
  const E = endurance(plastron());
  it('Robustesse : +10 en Endurance, l’armure portée (DPG 34 l.131)', () => {
    expect([plastron('rune-de-robustesse'), plastron('rune-de-robustesse', false)].map((c) => endurance(c) - E)).toEqual([10, 0]);
  });
  it('Inflexibilité : +10 en Endurance, même au sac (LRCC 71 l.27)', () => {
    expect([plastron('rune-maitresse-d-inflexibilite'), plastron('rune-maitresse-d-inflexibilite', false)].map((c) => endurance(c) - E)).toEqual([10, 10]);
  });
  it('Fer : +2 Blessures, perdues quand l’armure est ôtée (DPG 34 l.137)', () => {
    const c = plastron('rune-de-fer', false);
    const equiper = (equipped: boolean) => {
      c.items = c.items!.map((i) => ({ ...i, equipped }));
      recomputeLoadout(c);
      c.wounds = blessuresReconciliees(c, cat);
      return [c.wounds.current, c.wounds.max];
    };
    expect([equiper(false), equiper(true), equiper(false)]).toEqual([[20, 20], [22, 22], [20, 20]]);
  });
  it('Gromril : sans Points faibles, un Coup Critique Empaleur n’ignore plus ses PA (DPG 34 l.167)', () => {
    const perdues = (rune?: string) => attaquer(porteur(grave('rapiere')), plastron(rune), 11).woundsLost!;
    expect(perdues() - perdues('rune-maitresse-de-gromril')).toBe(3);
  });
});
