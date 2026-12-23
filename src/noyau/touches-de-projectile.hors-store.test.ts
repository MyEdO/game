/**
 * Les champs qui règlent la touche d'un Projectile magique, chacun joué sur un Sort de fixture par le flux du banc : rebonds,
 * cibles frappées, autres cibles de la Zone, Localisation au choix, objet visé, impact différé, contact, et réserve créditée.
 * LDB 46 l.103-105 ; LDB 48 l.252 ; CRB 067 l.11-13 ; CRB 070 l.35-37, l.467 ; CRB 071 l.65, l.87, l.127, l.195, l.207, l.237-239, l.444 ; LDB 47 l.340 ; LDB 48 l.147-149, l.582
 */
import { describe, expect, it } from 'vitest';
import { JEU_DE_TEST_5E, SANS_DEROUTE, catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade, type PoseDe } from './cascade.testkit';
import { applyCast, buildAiInput, castCommitZone, castTargetBlock, openRoundEndCascade } from './combatFlow';
import { decayZones } from './monde/zones';
import { poserLesSorts, sortDeTest } from './sortDeTest.testkit';
import { emptyScene } from './monde/scene';
import { expectedSpellOutput, spellActionValue } from './monde/aiSpellValue';
import type { PendingCast } from './pendings';
import { evaluateMissile, type CastResult } from '../engine/magic';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { poserLEtat } from '../engine/conditions';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById, objetsDeMetal, recomputeLoadout } from '../engine/items';
import { hitLocationByShape } from '../engine/localisationDuCoup';
import { reverseRoll } from '../engine/tests';
import { drFixe } from '../engine/tests.testkit';
import type { Coeur } from '../engine/modeleDeProgression';
import type { Combatant } from '../engine/types';
import type { SpellData } from '../data';

const FM = { bonusOf: 'force-mentale' } as const;
const rien: SpellData['effects'] = { kind: 'sequence', etapes: [] };
const ops = (on: 'target' | 'caster', ...liste: object[]) => ({ kind: 'effet', effet: { type: 'ops', on, ops: liste } });
const suite = (...etapes: object[]) => ({ kind: 'sequence', etapes }) as SpellData['effects'];
const projectile = (nom: string, champs: Partial<SpellData>) => sortDeTest(nom, {
  missile: true, damage: 8, effects: rien, range: { kind: 'distance', value: 30, unit: 'm' }, target: { kind: 'count', n: 1 }, ...champs,
} as Partial<SpellData>);
const AU_DELA_DU_BE = { kind: 'compare', subject: { who: 'target', field: 'blessuresRecues' }, op: '>', value: { who: 'target', characteristic: 'endurance', bonus: true } };
const A_ZERO = { kind: 'compare', subject: { who: 'target', field: 'woundsCurrent' }, op: '<=', value: 0 };

const CHAINE = projectile('chaine-au-dela-du-be', { damage: 12, effects: suite(ops('caster', { op: 'chain', si: AU_DELA_DU_BE, maxBounces: 2, hopMeters: FM, degatsParSaut: -1, ciblesParDR: { every: 2, amount: 1, de: 'option' } })) });
const CHAINE_A_ZERO = projectile('chaine-a-zero', { effects: suite(ops('caster', { op: 'chain', si: A_ZERO, maxBounces: 2, hopMeters: FM, dansLaPortee: true })) });
const CHAINE_PAR_DR = projectile('chaine-par-dr', { damage: 12, effects: suite(ops('caster', { op: 'chain', si: AU_DELA_DU_BE, maxBounces: 1, hopMeters: FM, ciblesParDR: { every: 2, amount: 1, de: 'option' } })) });
const VORTEX = projectile('vortex', { missileContre: { kind: 'has', who: 'target', what: 'trait', ref: { id: 'mort-vivant' } } as never, effects: suite(ops('target', { op: 'condition', id: { id: 'aveugle' } })) });
const BRASIER = projectile('brasier', { damage: 10, bypass: 'all', voisins: { damage: 5, bypass: 'all' }, target: { kind: 'area', span: 'diameter', meters: 6, anchor: 'target' } as never });
const BRASIER_ESQUIVE = projectile('brasier-esquive', {
  damage: 10, bypass: 'all', target: { kind: 'area', span: 'diameter', meters: 6, anchor: 'target' } as never,
  voisins: { damage: 5, bypass: 'all', effects: { kind: 'test', test: { skill: { id: 'esquive' }, difficulty: 'intermediaire', menace: 'magie' }, reussite: rien, echec: ops('target', { op: 'condition', id: { id: 'en-flammes' } }) } as never },
});
const LANCE = projectile('lance', { localisationAuChoix: true });
const CREUSET = projectile('creuset', { damage: 6, bypass: 'all', ignoreBE: true, cibleObjet: 'metalNonMagique', variants: [{ when: { coeur: '5e' }, ignoreBE: false, cibleObjet: 'metalNonMagiqueDUnePartie' }] } as never);
const CARESSE = projectile('caresse', { domainId: { id: 'mort' } as never, range: { kind: 'touch' }, bypass: 'all', ignoreBE: true, mainExigee: true, effects: suite(
  ops('target', { op: 'attrMod', attr: 'wounds', mod: { times: { of: { parTranche: 2, of: { woundsDealt: true } }, factor: -1 } } }),
  ops('caster', { op: 'gainFocus', amount: { parTranche: 2, of: { woundsDealt: true } } })) });
const TOUCHER = projectile('toucher', { range: { kind: 'touch' } });
const MIRACLE = projectile('miracle', { range: { kind: 'touch' }, family: 'invocation' });
const BENEDICTION = projectile('benediction', { range: { kind: 'touch' }, family: 'beni' });
const zone = { kind: 'area', span: 'diameter', meters: 4 } as never;
const COMETE_AUX_DES = projectile('comete-aux-des', { target: zone, impactDiffere: { rounds: 1, tests: [{ characteristic: 'capacite-de-tir', difficulty: 'intermediaire' }], metresParDR: FM, metresParDRNegatif: { n: 1, sides: 10 }, maison: 'fixture' } });
const COMETE_FIXE = projectile('comete-fixe', { target: zone, impactDiffere: { rounds: 1, tests: [{ characteristic: 'capacite-de-tir', difficulty: 'intermediaire' }], metresParDR: FM, metresParDRNegatif: FM, maison: 'fixture' } });
poserLesSorts(CHAINE, CHAINE_PAR_DR, CHAINE_A_ZERO, VORTEX, BRASIER, BRASIER_ESQUIVE, MIRACLE, BENEDICTION, LANCE, CREUSET, CARESSE, TOUCHER, COMETE_AUX_DES, COMETE_FIXE);

const COEURS: readonly Coeur[] = ['4e', '5e'];
const jet = (over: Partial<CastResult> = {}): CastResult => ({ cast: true, roll: 42, target: 80, sl: drFixe(0), isCritical: false, isFumble: false, niRequired: 0, ...over });
const pion = (id: string, kind: Combatant['kind'], x: number, over: Partial<Combatant> = {}): Combatant =>
  combattantDeTest({ id, label: id, kind, pos: { x, y: 5 }, fate: 0, wounds: blessuresDeBase(60), ...over });

/** Le banc au cœur `coeur`, `tous` au combat, la main au premier. */
function combat(coeur: Coeur, tous: Combatant[]): Banc {
  const catalogue = coeur === '5e' ? catalogueDuJeu5e() : catalogueDuBanc(SANS_DEROUTE);
  const banc = ouvrirLeBanc({ catalogue, ...(coeur === '5e' ? { jeu: JEU_DE_TEST_5E } : {}), desFixes: true });
  const order = tous.map((c) => c.id);
  banc.setState({
    mode: 'battle', scene: { ...emptyScene('scene-test', 40, 11), metresPerTile: 1 }, gameTime: 720, journal: [], pendingCascade: null, party: tous.filter((c) => c.kind === 'heros'),
    battle: { combatants: tous, order, baseOrder: order, turn: 0, round: 1, action: 'incantation', selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as never,
  });
  return banc;
}
const relu = (banc: Banc, id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;
const perdues = (banc: Banc, id: string): number => { const { max, current } = relu(banc, id).wounds; return max - current; };
const etats = (banc: Banc, id: string): string[] => (relu(banc, id).conditions ?? []).map((c) => c.id);
const sort = (banc: Banc, s: { id: string }): SpellData => banc.getState().catalogue['spells.json']!.find((x) => x.id === s.id) as SpellData;

/** `spell` lancé par `mage` sur `cible` par la validation de l'incantation, la cascade jouée. */
function valider(banc: Banc, cible: string, spell: { id: string }, over: Partial<PendingCast> = {}, poser?: PoseDe): string[] {
  const s = sort(banc, spell);
  banc.setState({ pendingCast: { casterId: 'mage', targetId: cible, spellId: s.id, missile: true, result: evaluateMissile(relu(banc, 'mage'), relu(banc, cible), s, jet(), undefined, 0, banc.getState().catalogue), ...over } });
  banc.getState().jetValider('incantation');
  const kinds: string[] = [];
  for (let i = 0; i < 12; i++) {
    if (banc.getState().pendingCascade) kinds.push(...draineCascade(banc.getState, 40, poser));
    if (!banc.getState().pendingCast) break;
    banc.getState().jetValider('incantation');
  }
  return kinds;
}
/** `spell` appliqué par `mage` sur `cibles`. */
function appliquer(banc: Banc, cibles: string[], spell: { id: string }, drDOption = 0, jets: Partial<CastResult> = {}, extras: object = {}): void {
  const s = sort(banc, spell);
  const mage = relu(banc, 'mage');
  const mres = evaluateMissile(mage, relu(banc, cibles[0]), s, jet(jets), undefined, 0, banc.getState().catalogue);
  applyCast(banc.getState, banc.setState, mage, cibles.map((id) => relu(banc, id)), s, mres, true, undefined, { drDOption, ...extras });
  draineCascade(banc.getState);
}

describe.each(COEURS)('rebonds (`chain`), cœur %s', (coeur) => {
  const trois = () => [pion('mage', 'heros', 0), pion('a', 'ennemi', 4), pion('b', 'ennemi', 6), pion('c', 'ennemi', 8), pion('d', 'ennemi', 10)];
  it('un Dégât de moins à chaque saut, au plus `maxBounces` sauts : CRB 070 l.467', () => {
    const banc = combat(coeur, trois());
    appliquer(banc, ['a'], CHAINE);
    const d = perdues(banc, 'a');
    expect(d).toBeGreaterThan(3);
    expect(['b', 'c', 'd'].map((id) => perdues(banc, id))).toEqual([d - 1, d - 2, 0]);
  });
  it('une cible de plus tous les 2 DR versés : CRB 070 l.467', () => {
    const banc = combat(coeur, trois());
    appliquer(banc, ['a'], CHAINE, 2);
    expect(perdues(banc, 'd')).toBe(perdues(banc, 'a') - 3);
  });
  it('un saut de plus tous les 2 DR versés à l’option : LDB 47 l.17, l.340', () => {
    const sauts = (dr: number): number => {
      const banc = combat(coeur, trois());
      appliquer(banc, ['a'], CHAINE_PAR_DR, dr, { sl: drFixe(dr) });
      return ['b', 'c', 'd'].filter((id) => perdues(banc, id) > 0).length;
    };
    expect([sauts(1), sauts(2), sauts(4)]).toEqual([1, 2, 3]);
  });
  it('la plus proche autre cible, de tout camp, jamais le lanceur : LDB 47 l.340 ; CRB 070 l.467', () => {
    const banc = combat(coeur, [pion('mage', 'heros', 3), pion('a', 'ennemi', 4), pion('ami', 'heros', 6), pion('b', 'ennemi', 7)]);
    appliquer(banc, ['a'], CHAINE);
    expect([perdues(banc, 'mage'), perdues(banc, 'ami') > perdues(banc, 'b'), perdues(banc, 'b') > 0]).toEqual([0, true, true]);
  });
  it('l’IA compte en perte le saut sur les siens', () => {
    const valeur = (suivant: 'heros' | 'ennemi'): number => {
      const banc = combat(coeur, [pion('mage', 'ennemi', 0, { spells: [CHAINE.id] as never }), pion('a', 'heros', 4), pion('b', suivant, 6)]);
      const s = buildAiInput(relu(banc, 'mage'), banc.getState).spells.find((x) => x.id === CHAINE.id)!;
      return spellActionValue(relu(banc, 'mage'), sort(banc, CHAINE), { kind: 'unit', subject: relu(banc, 'a'), rebond: s.rebond }, { landProb: 1, refEnemy: null, horizon: 1, catalogue: banc.getState().catalogue });
    };
    const seul = combat(coeur, [pion('mage', 'ennemi', 0), pion('a', 'heros', 4)]);
    const nue = spellActionValue(relu(seul, 'mage'), sort(seul, CHAINE), { kind: 'unit', subject: relu(seul, 'a') }, { landProb: 1, refEnemy: null, horizon: 1, catalogue: seul.getState().catalogue });
    expect(valeur('heros')).toBeGreaterThan(nue);
    expect(valeur('ennemi')).toBeLessThan(nue);
  });
  it('des Blessures qui ne dépassent pas le BE arrêtent la chaîne : CRB 070 l.467', () => {
    const tous = trois();
    tous[1].armour = { ...tous[1].armour, tete: 12, brasG: 12, brasD: 12, corps: 12, jambeG: 12, jambeD: 12 };
    const banc = combat(coeur, tous);
    appliquer(banc, ['a'], CHAINE);
    expect(perdues(banc, 'a')).toBeLessThanOrEqual(3);
    expect(perdues(banc, 'b')).toBe(0);
  });
  it('la condition « à 0 Blessure » ne rebondit que d’une cible abattue : LDB 47 l.340', () => {
    const debout = combat(coeur, trois());
    appliquer(debout, ['a'], CHAINE_A_ZERO);
    expect(perdues(debout, 'b')).toBe(0);
    const tous = trois();
    tous[1].wounds = blessuresDeBase(60, 1);
    const banc = combat(coeur, tous);
    appliquer(banc, ['a'], CHAINE_A_ZERO);
    expect(perdues(banc, 'b')).toBeGreaterThan(0);
  });
});

describe.each(COEURS)('`missileContre`, cœur %s', (coeur) => {
  it('la touche frappe les seules cibles de la Condition, les effets toutes : LDB 48 l.582 ; CRB 071 l.127', () => {
    const banc = combat(coeur, [pion('mage', 'heros', 0), pion('vif', 'ennemi', 4), pion('spectre', 'ennemi', 5, { traits: [{ id: 'mort-vivant' }] })]);
    appliquer(banc, ['vif', 'spectre'], VORTEX);
    expect([perdues(banc, 'vif'), perdues(banc, 'spectre') > 0]).toEqual([0, true]);
    expect([etats(banc, 'vif'), etats(banc, 'spectre')]).toEqual([['aveugle'], ['aveugle']]);
  });
});

describe('`voisins` : LDB 48 l.252 ; CRB 071 l.207', () => {
  it.each(COEURS)('chacun subit les effets des voisins, jamais la cible : LDB 48 l.252, cœur %s', (coeur) => {
    const agile = (agilite: number) => ({ characteristics: { agilite }, skills: [] }) as unknown as Partial<Combatant>;
    const banc = combat(coeur, [pion('mage', 'heros', 0), pion('a', 'ennemi', 10, agile(1)), pion('lent', 'ennemi', 12, agile(1)), pion('vif', 'ennemi', 9, agile(99))]);
    appliquer(banc, ['a'], BRASIER_ESQUIVE);
    expect([etats(banc, 'a'), etats(banc, 'lent'), etats(banc, 'vif')]).toEqual([[], ['en-flammes'], []]);
    expect(perdues(banc, 'vif')).toBeGreaterThan(0);
  });
  it('les autres cibles de la Zone, amis compris, subissent leur propre touche ; hors de la Zone, rien', () => {
    const banc = combat('5e', [pion('mage', 'heros', 0), pion('a', 'ennemi', 10), pion('b', 'ennemi', 12), pion('ami', 'heros', 9), pion('loin', 'ennemi', 16)]);
    appliquer(banc, ['a'], BRASIER);
    const a = perdues(banc, 'a');
    expect([perdues(banc, 'b'), perdues(banc, 'ami'), perdues(banc, 'loin')]).toEqual([a - 5, a - 5, 0]);
  });
  it('la Surincantation des Dégâts vaut aussi pour les voisins : CRB 070 l.77', () => {
    const pertes = (overcastDamageSteps: number): number[] => {
      const banc = combat('5e', [pion('mage', 'heros', 0), pion('a', 'ennemi', 10), pion('b', 'ennemi', 12)]);
      appliquer(banc, ['a'], BRASIER, 0, {}, { overcastDamageSteps });
      return [perdues(banc, 'a'), perdues(banc, 'b')];
    };
    const [sans, avec] = [pertes(0), pertes(4)];
    expect(avec[0] - sans[0]).toBeGreaterThan(0);
    expect(avec[1] - sans[1]).toBe(avec[0] - sans[0]);
  });
  it('l’IA compte les voisins adverses, moins les siens', () => {
    const banc = combat('5e', [pion('mage', 'ennemi', 0), pion('a', 'heros', 10), pion('b', 'heros', 12), pion('ami', 'ennemi', 9)]);
    const ctx = { landProb: 1, refEnemy: null, horizon: 1, catalogue: banc.getState().catalogue };
    const valeur = (...voisins: string[]) => spellActionValue(relu(banc, 'mage'), sort(banc, BRASIER), { kind: 'unit', subject: relu(banc, 'a'), voisins: voisins.map((id) => relu(banc, id)) }, ctx);
    expect(valeur('b')).toBeGreaterThan(valeur());
    expect(valeur('ami')).toBeLessThan(valeur());
  });
});

describe.each(COEURS)('le Projectile qui frappe vaut 1 Blessure au moins, cœur %s : CRB 036 l.48', (coeur) => {
  it('pour l’IA comme pour la touche ; 0 à qui il ne frappe pas', () => {
    const blinde = { armour: { tete: 40, brasG: 40, brasD: 40, corps: 40, jambeG: 40, jambeD: 40 } };
    const banc = combat(coeur, [pion('mage', 'heros', 0), pion('a', 'ennemi', 4, blinde), pion('spectre', 'ennemi', 5, { ...blinde, traits: [{ id: 'mort-vivant' }] })]);
    const cat = banc.getState().catalogue;
    const espere = (id: string) => expectedSpellOutput(relu(banc, 'mage'), relu(banc, id), sort(banc, VORTEX), cat);
    expect([espere('a'), espere('spectre')]).toEqual([0, 1]);
    appliquer(banc, ['spectre'], VORTEX);
    expect(perdues(banc, 'spectre')).toBe(1);
  });
});

describe('`localisationAuChoix` : CRB 071 l.65', () => {
  it('le lanceur choisit la Localisation, la moins protégée d’abord', () => {
    const cible = pion('a', 'ennemi', 5, { armour: { tete: 5, brasG: 5, brasD: 5, corps: 5, jambeG: 0, jambeD: 5 } });
    const banc = combat('5e', [pion('mage', 'heros', 0), cible]);
    expect(valider(banc, 'a', LANCE)).toContain('localisationDuSort');
    expect(banc.getState().battle!.log.map((e) => e.entree).find((e) => e.sorte === 'coup')).toMatchObject({ issue: { id: 'touche' }, chiffres: { lieu: 'jambeG' } });
  });
});

describe('`cibleObjet` : LDB 48 l.423 ; CRB 071 l.444', () => {
  const equipe = (banc: Banc, id: string, ...objets: string[]): void => {
    const c = relu(banc, id);
    c.items = objets.map((o) => ({ ...itemFromTrappingById(o, idsDeTest)!, equipped: true }));
    recomputeLoadout(c, banc.getState().catalogue);
  };
  it('un objet tenu est lâché et détruit, sans touche', () => {
    const banc = combat('5e', [pion('mage', 'heros', 0), pion('a', 'ennemi', 2)]);
    equipe(banc, 'a', 'epee');
    valider(banc, 'a', CREUSET);
    expect([perdues(banc, 'a'), relu(banc, 'a').items![0].destroyed]).toEqual([0, true]);
  });
  it('un objet porté est détruit et sa cible frappée', () => {
    const banc = combat('5e', [pion('mage', 'heros', 0), pion('a', 'ennemi', 2)]);
    equipe(banc, 'a', 'plastron');
    valider(banc, 'a', CREUSET);
    expect([perdues(banc, 'a') > 0, relu(banc, 'a').items![0].destroyed]).toEqual([true, true]);
  });
  it('au 5e la frappe ignore les PA, pas le Bonus d’Endurance ; au 4e elle l’ignore', () => {
    const pertes = (coeur: Coeur, endurance: number): number => {
      const banc = combat(coeur, [pion('mage', 'heros', 0), pion('a', 'ennemi', 2, { characteristics: { endurance } as never })]);
      equipe(banc, 'a', 'plastron');
      appliquer(banc, ['a'], CREUSET);
      return perdues(banc, 'a');
    };
    expect(pertes('5e', 20) - pertes('5e', 40)).toBe(2);
    expect(pertes('4e', 20)).toBe(pertes('4e', 40));
  });
  it.each([['metalNonMagique', 3], ['metalNonMagiqueDUnePartie', 2]] as const)('%s : la pièce de plusieurs parties, hors de l’offre d’une seule', (vise, offerts) => {
    const banc = combat('5e', [pion('mage', 'heros', 0), pion('a', 'ennemi', 2)]);
    const c = relu(banc, 'a');
    const plastron = itemFromTrappingById('plastron', idsDeTest)!;
    c.items = ([['corps'], ['brasG', 'brasD'], ['corps', 'brasG', 'brasD']] as const).map((locs, i) => ({ ...plastron, uid: `p${i}`, locs: [...locs], equipped: true }));
    recomputeLoadout(c, banc.getState().catalogue);
    expect(objetsDeMetal(c, vise, banc.getState().catalogue).map((o) => o.uid)).toHaveLength(offerts);
  });
  it('une cible dont la seule pièce couvre deux parties est refusée au 5e', () => {
    const banc = combat('5e', [pion('mage', 'heros', 0), pion('a', 'ennemi', 2)]);
    const c = relu(banc, 'a');
    c.items = [{ ...itemFromTrappingById('plastron', idsDeTest)!, locs: ['corps', 'brasG'], equipped: true }];
    recomputeLoadout(c, banc.getState().catalogue);
    expect(castTargetBlock(banc.getState, relu(banc, 'mage'), sort(banc, CREUSET), c)).toMatchObject({ refus: { motif: 'sansObjetVise' } });
  });
  it.each(COEURS)('pour l’IA, l’arme tenue détruite vaut l’attaque qu’elle ôte, une cible sans métal rien, cœur %s', (coeur) => {
    const banc = combat(coeur, [pion('mage', 'ennemi', 0), pion('a', 'heros', 2), pion('nu', 'heros', 3)]);
    equipe(banc, 'a', 'epee');
    const valeur = (id: string) => spellActionValue(relu(banc, 'mage'), sort(banc, CREUSET), { kind: 'unit', subject: relu(banc, id) }, { landProb: 1, refEnemy: null, horizon: 3, catalogue: banc.getState().catalogue });
    expect([valeur('a') > 0, valeur('nu')]).toEqual([true, 0]);
    expect(relu(banc, 'a').items![0].destroyed).toBeUndefined();
  });
  it('une cible sans métal est refusée, avec sa raison', () => {
    const banc = combat('5e', [pion('mage', 'heros', 0), pion('a', 'ennemi', 2)]);
    expect(castTargetBlock(banc.getState, relu(banc, 'mage'), sort(banc, CREUSET), relu(banc, 'a'))).toMatchObject({ refus: { motif: 'sansObjetVise' } });
  });
});

describe('contact d’un sort : LDB 46 l.103-105 ; CRB 067 l.11-13 ; CRB 070 l.35-37', () => {
  const duel = (coeur: Coeur) => combat(coeur, [pion('mage', 'heros', 4), pion('a', 'ennemi', 5)]);
  it.each(COEURS)('le contact réussi frappe à la Localisation du Test de contact inversé, cœur %s', (coeur) => {
    const banc = duel(coeur);
    expect(valider(banc, 'a', TOUCHER, {}, (e) => (e.kind === 'contactDuSort' ? 5 : null))).toContain('contactDuSort');
    const lieu = hitLocationByShape(reverseRoll(5), 'humanoide', banc.getState().catalogue);
    expect(lieu).not.toBe(hitLocationByShape(reverseRoll(jet().roll), 'humanoide', banc.getState().catalogue));
    expect(banc.getState().battle!.log.map((e) => e.entree).find((e) => e.sorte === 'coup')).toMatchObject({ issue: { id: 'touche' }, chiffres: { lieu } });
  });
  it.each(COEURS)('le contact raté laisse la cible intacte, cœur %s', (coeur) => {
    const banc = duel(coeur);
    valider(banc, 'a', TOUCHER, {}, (e) => (e.kind === 'contactDuSort' ? 99 : null));
    expect(perdues(banc, 'a')).toBe(0);
  });
  it('au 4e, Bagarre seule ; au 5e, Bagarre ou Escamotage', () => {
    const voies = (coeur: Coeur): number => {
      const mage = pion('mage', 'heros', 4, { skills: [{ id: 'escamotage', characteristic: 'dexterite', advances: 60 }, { id: 'corps-a-corps', spec: 'bagarre', characteristic: 'capacite-de-combat', advances: 1 }] as never });
      const banc = combat(coeur, [mage, pion('a', 'ennemi', 5)]);
      const s = sort(banc, TOUCHER);
      banc.setState({ pendingCast: { casterId: 'mage', targetId: 'a', spellId: s.id, missile: true, result: evaluateMissile(relu(banc, 'mage'), relu(banc, 'a'), s, jet(), undefined, 0, banc.getState().catalogue) } });
      banc.getState().jetValider('incantation');
      const etape = banc.getState().pendingCascade!.participants.find((e) => e.kind === 'contactDuSort')!;
      return JSON.stringify(etape).split('escamotage').length - 1;
    };
    expect(voies('4e')).toBe(0);
    expect(voies('5e')).toBeGreaterThan(0);
  });
  it.each([['4e', MIRACLE, false], ['5e', MIRACLE, true], ['4e', BENEDICTION, false], ['5e', BENEDICTION, false]] as const)('Prière de Contact, cœur %s : seul le Miracle du 5e demande ce Test', (coeur, priere, demande) => {
    expect(valider(duel(coeur), 'a', priere).includes('contactDuSort')).toBe(demande);
  });
  it.each(COEURS)('un bâton enchanté tenu porte le contact à son Allonge, sauf d’un Sort qui exige la main ou d’une Prière, cœur %s', (coeur) => {
    const mage = pion('mage', 'heros', 2);
    const banc = combat(coeur, [mage, pion('a', 'ennemi', 5)]);
    const bloque = (s: { id: string }) => castTargetBlock(banc.getState, relu(banc, 'mage'), sort(banc, s), relu(banc, 'a'))?.refus;
    expect(bloque(TOUCHER)).toMatchObject({ motif: 'sortHorsDePortee', portee: 1 });
    const m = relu(banc, 'mage');
    m.items = [{ ...itemFromTrappingById('baton-enchante', idsDeTest)!, equipped: true }];
    recomputeLoadout(m, banc.getState().catalogue);
    const portee = (bloque(TOUCHER) as { portee?: number } | undefined)?.portee ?? 3;
    expect(portee).toBeGreaterThan(1);
    expect(bloque(CARESSE)).toMatchObject({ motif: 'sortHorsDePortee', portee: 1 });
    if (coeur === '5e') expect(bloque(MIRACLE)).toMatchObject({ motif: 'sortHorsDePortee', portee: 1 });
  });
});

describe('`gainFocus` et maximum de Blessures : CRB 071 l.87', () => {
  it('1 DR à la réserve et 1 Blessure de moins au maximum par tranche de 2 infligées, gardés à la sauvegarde', () => {
    const mage = pion('mage', 'heros', 4, { talents: [{ talentId: 'magie-des-arcanes', spec: 'mort', times: 1 }], skills: [{ id: 'focalisation', spec: 'mort', characteristic: 'force-mentale', advances: 10 }] as never });
    const banc = combat('5e', [mage, pion('a', 'ennemi', 5)]);
    const max = relu(banc, 'a').wounds.max;
    valider(banc, 'a', CARESSE, {}, (e) => (e.kind === 'contactDuSort' ? 1 : null));
    const infligees = 60 - relu(banc, 'a').wounds.current;
    const tranches = Math.floor(infligees / 2);
    expect(tranches).toBeGreaterThan(0);
    expect([relu(banc, 'mage').focus?.dr, max - relu(banc, 'a').wounds.max]).toEqual([tranches, tranches]);
    const copie = structuredClone(relu(banc, 'a'));
    expect(copie.wounds.max).toBe(max - tranches);
    expect(copie.activeEffects?.some((e) => 'attrMods' in e || JSON.stringify(e).includes('wounds'))).toBe(true);
  });
});

describe.each([['5e', COMETE_AUX_DES], ['4e', COMETE_FIXE]] as const)('`impactDiffere`, cœur %s', (coeur, comete) => {
  /** La comète posée en (20,5), puis `rounds` fins de Round. */
  function posee(x = 20, over: Partial<Combatant> = {}): Banc {
    const banc = combat(coeur, [pion('mage', 'heros', 5, over), pion('a', 'ennemi', x), pion('loin', 'ennemi', 35)]);
    const s = sort(banc, comete);
    banc.setState({ pendingCast: { casterId: 'mage', targetId: 'mage', spellId: s.id, missile: true, result: jet() as never, zone: { center: null, placing: true } } });
    castCommitZone(banc.getState, banc.setState, { x: 20, y: 5 });
    draineCascade(banc.getState);
    return banc;
  }
  /** Franchit une fin de Round, sa cascade jouée au dé `test` du lanceur et aux dés `des` de la dispersion. */
  function finDeRound(banc: Banc, poser: PoseDe = () => null): string[] {
    banc.setState((s) => ({ battle: { ...s.battle!, zones: decayZones(s.battle!.zones ?? []).zones } }) as never);
    openRoundEndCascade(banc.getState, banc.setState);
    return draineCascade(banc.getState, 60, poser);
  }
  const zones = (banc: Banc) => banc.getState().battle!.zones ?? [];

  it('le point visé attend la fin du Round suivant, visible : LDB 48 l.147 ; CRB 071 l.237', () => {
    const banc = posee();
    expect([zones(banc).length, zones(banc)[0].tiles.length > 0, perdues(banc, 'a')]).toEqual([1, true, 0]);
    expect(finDeRound(banc)).not.toContain('guidageDeLImpact');
    expect([zones(banc).length, perdues(banc, 'a')]).toEqual([1, 0]);
    expect(finDeRound(banc, (e) => (e.kind === 'guidageDeLImpact' ? 30 : null))).toContain('guidageDeLImpact');
    expect([zones(banc).length, perdues(banc, 'a') > 0]).toEqual([0, true]);
  });
  it('un DR positif déplace l’impact sur la meilleure issue : LDB 48 l.147 ; CRB 071 l.239', () => {
    const banc = posee(25);
    finDeRound(banc);
    finDeRound(banc, (e) => (e.kind === 'guidageDeLImpact' ? 1 : null));
    expect(perdues(banc, 'a')).toBeGreaterThan(0);
  });
  it('un DR négatif le dévie au hasard : LDB 48 l.149 ; CRB 071 l.239', () => {
    const banc = posee();
    finDeRound(banc);
    const kinds = finDeRound(banc, (e) => (e.kind === 'guidageDeLImpact' ? 95 : e.kind === 'dispersionDe' ? 1 : null));
    expect(kinds.filter((k) => /dispersion/i.test(k)).length).toBeGreaterThan(0);
    expect(zones(banc)).toEqual([]);
  });
  it('un lanceur hors d’action ne guide rien : l’impact tombe au point visé', () => {
    const banc = posee();
    finDeRound(banc);
    poserLEtat(relu(banc, 'mage'), 'inconscient', 1, banc.getState().catalogue, { auteur: null });
    expect(finDeRound(banc)).not.toContain('guidageDeLImpact');
    expect(perdues(banc, 'a')).toBeGreaterThan(0);
  });
  it('l’attente survit à la sauvegarde', () => {
    const banc = posee();
    const zone = zones(banc)[0];
    expect(JSON.parse(JSON.stringify(zone))).toEqual(zone);
  });
});
