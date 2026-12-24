/** Les runes naines d'arme et d'armure du catalogue, une par famille d'effet, jouées par le noyau. DPG 34 l.11-173 ;
 *  MDG 06 l.249-255 ; LRCC 71 l.27 ; EER 010 l.541 ; MyEdO/game#7464 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { sourcesDArmureA } from '../engine/armourBypass';
import { blessuresReconciliees, effectiveChar } from '../engine/characteristics';
import { defenseTargetMods, initiativeEnCombat, resolveMelee, resolveRanged, type AttackResult } from '../engine/combat';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { combatTestPenalty, COND, drDesEtats, hasCondition, poserLEtat } from '../engine/conditions';
import { deDeLaPartie, deFixe, desEnSuite } from '../engine/dice.testkit';
import { isWeatherWarded } from '../engine/exposure';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { damageArmour, deviatableArmourAt, itemFromTrappingById, recomputeLoadout } from '../engine/items';
import { evaluateMissile } from '../engine/magic';
import { applyFall } from '../engine/movement';
import { applyOps, type OpsCtx } from '../engine/ops';
import { fearSourceFor } from '../engine/psychology';
import { lignesDAttaqueDeLObjet } from '../engine/qualities/dispatch';
import { effectiveTalents } from '../engine/talentsPossedes';
import { drFixe } from '../engine/tests.testkit';
import { montantDe, type Combatant, type HitLocation, type ItemInstance } from '../engine/types';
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

describe.each(['4e', '5e'] as const)('le geste de mêlée sous une rune, cœur %s', (coeur) => {
  const sous = catalogueAvec({}, { regles: {}, coeur });
  const ctx = (location?: HitLocation): OpsCtx => ({ catalogue: sous, auteurId: null, idNeuf: idsDeTest, rng: desEnSuite([], { ensuite: 5 }), ...(location ? { location } : {}) });
  const coup = (a: Combatant, c: Combatant, jets: number[], defense: 'aucune' | 'parade' | 'esquive' = 'aucune', location: HitLocation = 'corps'): AttackResult =>
    resolveMelee(a, c, a.weapons[0], desEnSuite(jets, { ensuite: 50 }), { defense, location }, sous);
  const arme = (id: string, rune?: string, n = 1, reste: Partial<Combatant> = {}): Combatant => porteur(grave(id, rune, n), reste);
  const enArmure = (rune: string | undefined, n = 1, reste: Partial<Combatant> = {}, ...autres: ItemInstance[]): Combatant =>
    porteur(grave('epee'), { id: 'e', kind: 'ennemi', pos: { x: 1, y: 0 }, wounds: blessuresDeBase(60), ...reste }, [grave('plastron-en-gromril', rune, n), ...autres]);

  it('Célérité : -30 à la parade de Corps à corps, l’arme de parade fût-elle Rapide ; rien à l’Esquive (DPG 34 l.115)', () => {
    const cibleDe = (attaquante: Combatant, mode: 'parade' | 'esquive', parade = 'epee') => coup(attaquante, arme(parade, undefined, 1, { id: 'e' }), [12, 50], mode).defenderDetail!.target;
    const perte = (mode: 'parade' | 'esquive', parade?: string) => cibleDe(arme('epee', 'rune-maitresse-de-celerite'), mode, parade) - cibleDe(arme('epee'), mode, parade);
    expect([perte('parade'), perte('parade', 'rapiere'), perte('esquive')]).toEqual([-30, -30, 0]);
  });
  it('Snorri Spangelhelm : le Test de Corps à corps raté réussit à 0 DR, à l’attaque comme à la parade ; plus de DR en face l’emporte (DPG 34 l.109)', () => {
    const SNORRI = 'rune-maitresse-de-snorri-spangelhelm';
    const attaque = (rune?: string) => { const { hit, attackerDetail: d } = coup(arme('epee', rune), cible(), [97]); return [hit, d!.success, d!.sl]; };
    expect([attaque(), attaque(SNORRI)]).toEqual([[false, false, expect.any(Number)], [true, true, 0]]);
    const oppose = (def: number) => coup(arme('epee', SNORRI), arme('epee', undefined, 1, { id: 'e' }), [97, def], 'parade').hit;
    expect([oppose(12), oppose(98)]).toEqual([false, true]);
    const paradeur = (rune?: string) => arme('epee', rune, 1, { id: 'e', skills: [{ id: 'corps-a-corps', spec: 'base', advances: 5 }] as Combatant['skills'] });
    const parade = (rune: string | undefined, mode: 'parade' | 'esquive') => coup(arme('epee'), paradeur(rune), [12, 97], mode).defenderDetail!.success;
    expect([parade(undefined, 'parade'), parade(SNORRI, 'parade'), parade(SNORRI, 'esquive')]).toEqual([false, true, false]);
  });
  it('Force : en Charge, le coup de mêlée gagne par rune les PA de la Localisation la mieux protégée (DPG 34 l.125)', () => {
    const degats = (rune: string | undefined, n: number, chargedThisTurn: boolean) => coup(enArmure(rune, n, { chargedThisTurn }), cible(), [12]).damage!;
    const pa = Math.max(...Object.values(enArmure(undefined).armour!));
    expect(pa).toBeGreaterThan(0);
    expect([[1, true], [2, true], [3, true], [3, false]].map(([n, charge]) => degats('rune-de-force', n as number, charge as boolean) - degats(undefined, 1, charge as boolean))).toEqual([pa, 2 * pa, 3 * pa, 0]);
  });
  it('Résistance : +10 par rune pour opposer une attaque de mêlée, parade ou Esquive, non un tir (DPG 34 l.143)', () => {
    const total = (n: number, mode: 'parade' | 'esquive', contre: string) => {
      const c = enArmure(n ? 'rune-de-resistance' : undefined, n);
      const attaquante = porteur(grave(contre), { loadouts: [{ id: 'main', main: contre }] as Combatant['loadouts'] }).weapons[0];
      return defenseTargetMods(c, mode, undefined, c.weapons[0], attaquante, sous).mods.reduce((s, m) => s + montantDe(m), 0);
    };
    const gain = (n: number, mode: 'parade' | 'esquive', contre = 'epee') => total(n, mode, contre) - total(0, mode, contre);
    expect([gain(1, 'parade'), gain(2, 'esquive'), gain(3, 'parade'), gain(3, 'esquive', 'arc')]).toEqual([10, 20, 30, 0]);
  });
  it('Rempart : -2 Dégâts par rune au tir et au Sort, non à la mêlée ni à l’Invocation ; à 0 Dégât, aucune Blessure (DPG 34 l.149)', () => {
    const nu = { characteristics: { 'capacite-de-combat': 60, endurance: 0 } as Combatant['characteristics'] };
    const parTir = (n: number, force = 60) => {
      const a = porteur(grave('epee'), { characteristics: { 'capacite-de-tir': 60, force } as Combatant['characteristics'] });
      const arc = { label: 'Arc', type: 'distance', range: 50, damage: { plusBF: true, flat: 0 }, qualities: [] } as never;
      return resolveRanged(() => undefined, a, enArmure(n ? 'rune-de-rempart' : undefined, n, nu), arc, desEnSuite([9], { ensuite: 50 }), 4, 'jambeG', undefined, undefined, 2, false, undefined, undefined, false, sous).woundsLost!;
    };
    const parSort = (id: string, n: number) => evaluateMissile(cible(), enArmure(n ? 'rune-de-rempart' : undefined, n, nu), { ...entreeDe('spells', id, sous)!, damage: 10 } as never, { cast: true, roll: 44, target: 60, sl: drFixe(4), isCritical: false, isFumble: false }, 'jambeG', 0, sous).woundsLost!;
    const enMelee = (n: number) => coup(arme('epee'), enArmure(n ? 'rune-de-rempart' : undefined, n, nu), [12]).woundsLost!;
    const ecart = (lire: (n: number) => number) => [1, 2, 3].map((n) => lire(0) - lire(n));
    expect([ecart(parTir), ecart((n) => parSort('carreau', n)), ecart((n) => parSort('tempete-de-glace', n)), ecart(enMelee)]).toEqual([[2, 4, 6], [2, 4, 6], [0, 0, 0], [0, 0, 0]]);
    expect(parTir(0, 0)).toBeGreaterThan(0);
    expect(parTir(3, 0)).toBe(0);
  });
  it('Acier : 10 Blessures au plus à chaque fois, du coup comme de la chute (DPG 34 l.173)', () => {
    const ACIER = 'rune-maitresse-d-acier';
    const fort = () => arme('epee', undefined, 1, { characteristics: { 'capacite-de-combat': 60, force: 200 } as Combatant['characteristics'] });
    const parCoup = (rune?: string) => coup(fort(), enArmure(rune), [12]).woundsLost!;
    const parChute = (rune?: string) => { let n = 0; applyFall(enArmure(rune), 12, 10, (b) => { n = b; }, sous); return n; };
    const parOp = (rune?: string) => { const c = enArmure(rune); applyOps(c, [{ op: 'wounds', amount: 25, ignoreTB: true, ignoreAP: true }], ctx()); return 60 - c.wounds.current; };
    expect([parCoup(ACIER), parChute(ACIER), parOp(ACIER)]).toEqual([10, 10, 10]);
    expect(Math.min(parCoup(), parChute(), parOp())).toBeGreaterThan(10);
  });
  it.each([['corps', []], ['tete', ['heaume-en-gromril']]] as const)('Gromril : rien n’abîme ni ne perce ses PA (%s), ce qui ignore l’armure les ignore (DPG 34 l.167)', (loc, autres) => {
    const GROMRIL = 'rune-maitresse-de-gromril';
    const c = (rune?: string) => enArmure(rune, 1, {}, ...autres.map((id) => grave(id)));
    const pa = (x: Combatant) => x.armour![loc];
    const uses = (x: Combatant) => { const avant = pa(x); damageArmour(x, loc, sous); return avant - pa(x); };
    expect([uses(c()), uses(c(GROMRIL))]).toEqual([1, 0]);
    expect([deviatableArmourAt(c(), loc, sous), deviatableArmourAt(c(GROMRIL), loc, sous)]).toEqual([true, false]);
    const perdues = (x: Combatant, rune?: string, n = 1) => coup(arme('epee', rune, n), x, [12], 'aucune', loc).woundsLost!;
    const perce = (x: Combatant) => perdues(x, 'rune-de-tranchant', 1) - perdues(x);
    expect([perce(c()), perce(c(GROMRIL))]).toEqual([2, 0]);
    const ignorant = (x: Combatant, ignoreAP: boolean) => { applyOps(x, [{ op: 'wounds', amount: 20, ignoreTB: true, ignoreAP }], ctx(loc)); return 60 - x.wounds.current; };
    expect([ignorant(c(GROMRIL), true), ignorant(c(GROMRIL), false)]).toEqual([20, 20 - pa(c(GROMRIL))]);
  });
  it('Fournaise : ni En flammes ni chaleur, et 4 Dégâts de feu de moins (DPG 34 l.201)', () => {
    const c = (rune?: string) => porteur(grave('amulette', rune), { wounds: blessuresDeBase(60) });
    const FOURNAISE = 'rune-de-la-fournaise';
    const flambe = (x: Combatant) => { poserLEtat(x, COND.enFlammes, 2, sous, { auteur: null }); return hasCondition(x, COND.enFlammes); };
    expect([flambe(c()), flambe(c(FOURNAISE))]).toEqual([true, false]);
    expect([c(), c(FOURNAISE)].map((x) => (['chaleur', 'froid'] as const).map((v) => isWeatherWarded(x, v, sous)))).toEqual([[false, false], [true, false]]);
    const perdues = (x: Combatant, amount: number, type?: string) => { applyOps(x, [{ op: 'wounds', amount, ignoreTB: true, ignoreAP: true, ...(type ? { typeDeDegats: { id: type } } : {}) } as never], ctx()); return 60 - x.wounds.current; };
    expect([perdues(c(), 9, 'feu'), perdues(c(FOURNAISE), 9, 'feu'), perdues(c(FOURNAISE), 3, 'feu'), perdues(c(FOURNAISE), 9)]).toEqual([9, 5, 0, 9]);
  });
  it('Inlassable : un pion d’Exténué ignoré au premier Niveau de plus que ses Niveaux, l’État demeurant (DPG 21 l.187)', () => {
    const malus = (times: number, pions: number) => {
      const x = porteur(grave('epee'), { talents: times ? [{ talentId: 'inlassable', times }] : [] });
      poserLEtat(x, COND.extenue, pions, sous);
      return [combatTestPenalty(x, { skill: 'corps-a-corps' }, sous) + drDesEtats(x, { skill: 'corps-a-corps' }, sous).reduce((n, l) => n + l.dr, 0), x.conditions[0].value];
    };
    const [un] = malus(0, 1);
    expect(un).toBeLessThan(0);
    const quatre = malus(0, 4)[0];
    expect([malus(1, 4), malus(2, 4), malus(1, 2), malus(3, 4)]).toEqual([[quatre / 2, 4], [quatre / 4, 4], [0, 2], [0, 4]]);
  });
});
