/** Les runes naines d'arme et d'armure du catalogue, une par famille d'effet, jouées par le noyau. DPG 34 l.11-173 ;
 *  MDG 06 l.249-255 ; LRCC 71 l.27 ; EER 010 l.541 ; MyEdO/game#7464 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { sourcesDArmureA } from '../engine/armourBypass';
import { blessuresReconciliees, effectiveChar } from '../engine/characteristics';
import { initiativeEnCombat, resolveMelee, type AttackResult } from '../engine/combat';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { deDeLaPartie, deFixe, desEnSuite } from '../engine/dice.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { damageArmour, itemFromTrappingById, recomputeLoadout } from '../engine/items';
import { fearSourceFor } from '../engine/psychology';
import { lignesDAttaqueDeLObjet } from '../engine/qualities/dispatch';
import { effectiveTalents } from '../engine/talentsPossedes';
import type { Combatant, HitLocation, ItemInstance } from '../engine/types';
import { ouvrirLeBanc } from './banc.testkit';
import { poserBattleRng } from './battleRng';
import { draineEtapes } from './cascade.testkit';
import { applyAttackResult } from './combatFlow';
import type { BattleState } from './etat';
import { emptyScene } from './monde/scene';
import { effectSourcesOf } from './triggeredEffects';

const cat = catalogueDuProcessus();
/** L'objet `id` du catalogue, gravé de `n` exemplaires de `rune`, l'argument `arg` à chacun. */
const grave = (id: string, rune?: string, n = 1, arg?: string): ItemInstance => {
  const o = itemFromTrappingById(id, idsDeTest)!;
  return { ...o, uid: id, equipped: true, qualities: [...o.qualities, ...(rune ? Array.from({ length: n }, () => ({ id: rune, ...(arg ? { arg } : {}) })) : [])] };
};
const porteur = (it: ItemInstance, reste: Partial<Combatant> = {}, autres: ItemInstance[] = []): Combatant => {
  const c = combattantDeTest({
    id: 'h', characteristics: { 'capacite-de-combat': 60 }, kind: 'heros', pos: { x: 0, y: 0 }, wounds: blessuresDeBase(20), items: [it, ...autres],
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
  it('Feu : la touche embrase d’un seul État, quel que soit le nombre de runes ; l’imitation de Ghal-Maraz en pose un (DPG 34 l.39 ; EER 010 l.541)', () => {
    const flammes = (a: Combatant): number => {
      const c = cible();
      return frapper(a, c, attaquer(a, c, 12), 50).cible.conditions.find((x) => x.id === 'en-flammes')?.value ?? 0;
    };
    expect(ecarts('rune-de-feu', flammes)).toEqual([1, 1]);
    expect(flammes(porteur(grave('imitation-de-ghal-maraz')))).toBe(1);
  });
});

describe('les autres effets d’une arme gravée', () => {
  it('Skalf Marteau-noir : toute attaque réussie est un Coup Critique, une ratée non (DPG 34 l.97)', () => {
    const critique = (jet: number, rune?: string) => { const { hit, critical } = attaquer(porteur(grave('epee', rune)), cible(), jet); return [hit, critical]; };
    const SKALF = 'rune-maitresse-de-skalf-marteau-noir';
    expect([critique(12), critique(12, SKALF), critique(98, SKALF)]).toEqual([[true, false], [true, true], [false, false]]);
  });
  const peur = (c: Combatant) => fearSourceFor(cible(), { genre: 'combattant', c }, undefined, cat);
  it('Effroi : le porteur inspire une Peur de 1 tant que l’arme est dégainée (DPG 34 l.33)', () => {
    const rangee = { loadouts: [{ id: 'main' }, { id: 'autre', main: 'epee' }] as Combatant['loadouts'] };
    expect([porteur(grave('epee', 'rune-d-effroi')), porteur({ ...grave('epee', 'rune-d-effroi'), equipped: false }, rangee), porteur(grave('epee'))].map(peur))
      .toEqual([{ kind: 'peur', indice: 1 }, null, null]);
  });
  it('Effroi : la Peur compte les runes, et s’ajoute à celle que le porteur inspire déjà (DPG 34 l.33)', () => {
    const indices = (traits: Combatant['traits']) => [0, 1, 2, 3].map((n) => peur(porteur(grave('epee', n ? 'rune-d-effroi' : undefined, n), { traits, causesPeur: traits?.[0]?.value }))?.indice ?? 0);
    expect([indices([]), indices([{ id: 'peur', value: 2 }])]).toEqual([[0, 1, 2, 3], [2, 3, 4, 5]]);
  });
  it('Fureur : un Niveau du Talent par rune, en sus de ceux du porteur (DPG 34 l.45)', () => {
    const DEUX_ARMES = 'maniement-de-deux-armes';
    const niveau = (n: number, propres: number) => effectiveTalents(porteur(grave('epee', n ? 'rune-de-fureur' : undefined, n), { talents: propres ? [{ talentId: DEUX_ARMES, times: propres }] : [] }), cat).find((t) => t.talentId === DEUX_ARMES)?.times ?? 0;
    expect([[0, 0], [1, 0], [3, 0], [2, 1], [3, 2]].map(([n, propres]) => niveau(n, propres))).toEqual([0, 1, 3, 3, 5]);
  });
});

describe('les runes d’une arme contre une cible (DPG 34 l.53, l.59)', () => {
  const coup = (rune: string, n: number, c: Combatant, arg?: string) => {
    const porte = (it: ItemInstance) => attaquer(porteur(it), c, 12);
    const [nu, avec] = [porte(grave('epee')), porte(grave('epee', rune, n, arg))];
    const horsDR = (r: AttackResult) => r.damage! - r.attackerDetail!.sl;
    return [avec.attackerDetail!.target - nu.attackerDetail!.target, horsDR(avec) - horsDR(nu)];
  };
  it('Rancune : +10 au Test et +1 Dégât par rune contre l’ennemi désigné, homme ou peuple, et lui seul', () => {
    const orque = () => cible({ groups: ['peau-verte'] });
    expect([coup('rune-de-rancune', 1, orque(), 'peau-verte'), coup('rune-de-rancune', 3, orque(), 'peau-verte')]).toEqual([[10, 1], [30, 3]]);
    expect([coup('rune-de-rancune', 2, orque(), '@e'), coup('rune-de-rancune', 2, orque(), '@autre'), coup('rune-de-rancune', 2, cible(), 'peau-verte'), coup('rune-de-rancune', 2, orque())])
      .toEqual([[20, 2], [0, 0], [0, 0], [0, 0]]);
  });
  it('Puissance : +3 Dégâts par rune contre plus grand que soi, rien contre un égal ni un plus petit', () => {
    const contre = (n: number, size: Combatant['size']) => coup('rune-de-puissance', n, cible({ size }))[1];
    const tailles = (size: Combatant['size']) => [contre(1, size), contre(3, size)];
    expect([tailles('grande'), tailles('moyenne'), tailles('petite')]).toEqual([[3, 9], [0, 0], [0, 0]]);
  });
  it('un modificateur `enVol` ne vaut que contre une cible qui vole (DPG 34 l.401)', () => {
    const contre = (c: Combatant) => lignesDAttaqueDeLObjet({ label: 'Trait', qualities: [], passive: [{ op: 'weaponRollMod', phase: 'attaque', flatMod: 20, envers: 'enVol' }] }, { attaquant: porteur(grave('epee')), cible: c }, cat).map((l) => l.value);
    expect([contre(cible({ traits: [{ id: 'vol', value: 40 }] })), contre(cible())]).toEqual([[20], []]);
  });
});

describe('deux objets portés : celui qui a le plus d’exemplaires compte, non leur somme ni le premier (DPG 33 l.19)', () => {
  it.each([[1, 2], [2, 1]])('Robustesse, %i rune(s) au plastron et %i aux brassards : 2 comptent', (a, b) => {
    const endurance = (autres: ItemInstance[]) => effectiveChar(porteur(grave('epee'), {}, autres), 'endurance', cat);
    expect(endurance([grave('plastron-en-gromril', 'rune-de-robustesse', a), grave('brassards-en-gromril', 'rune-de-robustesse', b)]) - endurance([])).toBe(20);
  });
  it.each([[1, 2], [2, 1]])('un effet déclenché, %i exemplaire(s) d’un objet et %i de l’autre : 2 sources', (a, b) => {
    const avec = catalogueDeTest({ 'qualities.json': [{
      id: 'signal-7464', type: 'qualities', label: 'Signal', polarite: 'atout', subType: 'objet', desc: 'Qualité de fixture.', source: { book: 'guide-des-nains', page: 1 }, capabilities: { repetable: true },
      effects: [{ trigger: 'onRoundEnd', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'heal', formula: 1 }] } } }],
    }] as never });
    const bague = (uid: string, n: number): ItemInstance => ({ uid, label: uid, kind: 'misc', enc: 0, equipped: true, qualities: Array.from({ length: n }, () => ({ id: 'signal-7464' })) });
    expect(effectSourcesOf(combattantDeTest({ id: 'h', items: [bague('a', a), bague('b', b)] }), () => undefined, undefined, avec).filter((s) => s.key === 'qual:signal-7464')).toHaveLength(2);
  });
});

describe('les runes d’une armure en gromril', () => {
  const PLASTRON = 'plastron-en-gromril';
  const plastron = (rune?: string, porte = true) => porteur({ ...grave(PLASTRON, rune), equipped: porte });
  const endurance = (c: Combatant) => effectiveChar(c, 'endurance', cat);
  const E = endurance(plastron());
  it('Robustesse : chaque rune compte (DPG 34 l.131)', () => {
    expect(endurance(porteur(grave(PLASTRON, 'rune-de-robustesse', 3))) - E).toBe(30);
  });
  it('Robustesse : +10 en Endurance, l’armure portée (DPG 34 l.131)', () => {
    expect([plastron('rune-de-robustesse'), plastron('rune-de-robustesse', false)].map((c) => endurance(c) - E)).toEqual([10, 0]);
  });
  it('Inflexibilité : +10 en Endurance, même au sac (LRCC 71 l.27)', () => {
    expect([plastron('rune-maitresse-d-inflexibilite'), plastron('rune-maitresse-d-inflexibilite', false)].map((c) => endurance(c) - E)).toEqual([10, 10]);
  });
  it.each([1, 3])('Fer : +2 Blessures par rune (%i), perdues quand l’armure est ôtée (DPG 34 l.137)', (n) => {
    const c = porteur({ ...grave(PLASTRON, 'rune-de-fer', n), equipped: false });
    const equiper = (equipped: boolean) => {
      c.items = c.items!.map((i) => ({ ...i, equipped }));
      recomputeLoadout(c);
      c.wounds = blessuresReconciliees(c, cat);
      return [c.wounds.current, c.wounds.max];
    };
    expect([equiper(false), equiper(true), equiper(false)]).toEqual([[20, 20], [20 + 2 * n, 20 + 2 * n], [20, 20]]);
  });
  it('Gromril : sans Points faibles, un Coup Critique Empaleur n’ignore plus ses PA (DPG 34 l.167)', () => {
    const perdues = (rune?: string) => attaquer(porteur(grave('rapiere')), plastron(rune), 11).woundsLost!;
    expect(perdues() - perdues('rune-maitresse-de-gromril')).toBe(3);
  });

  describe('un heaume en gromril porté avec elle en reçoit les bienfaits (DPG 34 l.119)', () => {
    const HEAUMES = ['heaume-en-gromril', 'heaume-ouvert-en-gromril'] as const;
    const avecHeaume = (heaume: string, rune?: string, n = 1, plastronPorte = true) =>
      porteur({ ...grave(PLASTRON, rune, n), equipped: plastronPorte }, {}, [grave(heaume)]);
    it.each(HEAUMES)('Pierre : +1 PA par rune au plastron et au « %s », l’armure portée (DPG 34 l.155)', (heaume) => {
      const pa = (c: Combatant) => [c.armour!.corps, c.armour!.tete];
      const [corps, tete] = pa(avecHeaume(heaume));
      expect([pa(avecHeaume(heaume, 'rune-de-pierre')), pa(avecHeaume(heaume, 'rune-de-pierre', 2))]).toEqual([[corps + 1, tete + 1], [corps + 2, tete + 2]]);
      expect(pa(avecHeaume(heaume, 'rune-de-pierre', 1, false))).toEqual([0, tete]);
      expect(sourcesDArmureA(avecHeaume(heaume, 'rune-de-pierre', 2), 'tete', cat).reduce((n, s) => n + s.pa, 0)).toBe(tete + 2);
    });
    it('un heaume d’un autre métal n’en reçoit rien', () => {
      const tete = (rune?: string) => porteur(grave(PLASTRON, rune), {}, [grave('heaume')]).armour!.tete;
      expect(tete('rune-de-pierre')).toBe(tete());
    });
    it('Pierre : le heaume étendu encaisse un Dégât de plus avant de se briser, et retombe à ses PA l’armure ôtée', () => {
      const c = avecHeaume('heaume-en-gromril', 'rune-de-pierre');
      const faits = Array.from({ length: c.armour!.tete + 1 }, () => damageArmour(c, 'tete', cat)!.issue);
      expect(faits).toEqual([...faits.slice(1).map(() => 'usee'), 'brisee']);
    });
    it('Robustesse : l’effet au porteur ne double pas', () => {
      expect(endurance(avecHeaume('heaume-en-gromril', 'rune-de-robustesse', 2)) - E).toBe(20);
    });
    it('Gromril : le heaume perd aussi ses Points faibles (DPG 34 l.167)', () => {
      const perdues = (rune?: string) => attaquer(porteur(grave('rapiere')), avecHeaume('heaume-en-gromril', rune), 11, 'tete').woundsLost!;
      expect(perdues()).toBeGreaterThan(perdues('rune-maitresse-de-gromril'));
    });
  });
});
