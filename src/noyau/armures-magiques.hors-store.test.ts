/** Les armures et boucliers magiques du catalogue joués par le noyau : début du Round, coup entier, jour neuf, port.
 *  ADE II 21 l.304, l.341-368, l.393 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { findSpellById } from '../data';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { AttackResult } from '../engine/modeDeCombat';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { hasCondition } from '../engine/conditions';
import { deDeLaPartie, deFixe, desEnSuite } from '../engine/dice.testkit';
import { engage } from '../engine/engagement';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { damageArmour } from '../engine/items/usure';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { evaluateMissile } from '../engine/testDeMagie';
import { drFixe } from '../engine/tests.testkit';
import type { Combatant, ItemInstance, Weapon } from '../engine/types';
import { garanti } from '../lib/garanti';
import { ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { poserBattleRng } from './battleRng';
import { draineEtapes } from './cascade.testkit';
import { applyAttackResult } from './combat/toucheDuCoup';
import { applyCast } from './combat/resolutionDuSort';
import { perdreDesBlessures, subirUneBlessureCritique } from './combat/critiquesDuCoup';
import type { BattleState } from './etatDeBataille';
import { refusDePorter } from './progressionDuHeros';
import { fireTriggers } from './declenchement';
import { purgeClockEffects } from './entretien/horloge';
import { PASSE } from './laissezPasser.testkit';
import { capacitesDeLOuvrage } from './verdictsDInterlude/composition';
import { emptyScene } from './monde/sceneNeuve';
import { naitreLaTouche } from '../engine/modeDeCombat';

const porter = (qualite: string, ...ids: string[]): ItemInstance[] =>
  ids.map((id) => { const o = itemFromTrappingById(id, idsDeTest)!; return { ...o, equipped: true, qualities: [...o.qualities, { id: qualite }] }; });
const combattant = (id: string, camp: Combatant['camp'], items: ItemInstance[], x: number): Combatant => {
  const c = combattantDeTest({ id, camp, items, pos: { x, y: 0 } });
  recomputeLoadout(c);
  return c;
};

const batailleDe = (combatants: Combatant[]): BattleState => {
  const order = combatants.map((c) => c.id);
  return { combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as unknown as BattleState;
};

describe('Armure argentée scintillante (ADE II 21 l.365)', () => {
  const COMPLETE = ['plastron', 'brassards', 'jambieres-d-acier', 'heaume'];
  /** L'adversaire Engagé et l'éloigné sont-ils Aveuglés au début du Round, sur un Test au dé `jet` ? */
  function eblouis(jet: number, lightLevel: number, pieces: string[]): [boolean, boolean] {
    const banc = ouvrirLeBanc();
    const porteur = combattant('porteur', 'groupe', porter('armure-argentee-scintillante', ...pieces), 0);
    const engagé = combattant('engage', 'ennemis', [], 1);
    const loin = combattant('loin', 'ennemis', [], 6);
    engage(porteur, engagé);
    banc.setState({
      battle: batailleDe([porteur, engagé, loin]), mode: 'battle', scene: emptyScene('scene-740'), gameTime: 720, lightLevel, party: [], journal: [],
    });
    poserBattleRng(deDeLaPartie(deFixe(jet)));
    fireTriggers(banc.getState, porteur, 'onRoundStart', { set: banc.setState });
    return [hasCondition(engagé, 'aveugle'), hasCondition(loin, 'aveugle')];
  }
  it('en pleine lumière, l’adversaire Engagé qui rate son Test d’Agilité est Aveuglé, lui seul', () => {
    expect(eblouis(99, 1, COMPLETE)).toEqual([true, false]);
    expect(eblouis(2, 1, COMPLETE)).toEqual([false, false]);
  });
  it('sans lumière vive, ou l’armure incomplète, personne n’est ébloui', () => {
    expect(eblouis(99, 0.2, COMPLETE)).toEqual([false, false]);
    expect(eblouis(99, 1, COMPLETE.slice(1))).toEqual([false, false]);
  });
});

describe('une armure faite pour une autre Taille (ADE II 21 l.304)', () => {
  it('la plate trop petite se refuse ; la maille, la plate à sa Taille et la plate trop grande se portent', () => {
    const refus = (id: string, size: 'moyenne' | 'petite', sizeFor: 'petite' | 'grande' = 'petite') => { const o = { ...itemFromTrappingById(id, idsDeTest)!, sizeFor }; return refusDePorter({ ...combattant('h', 'groupe', [o], 0), size }, o.uid)?.motif ?? null; };
    expect([refus('plastron', 'moyenne'), refus('cotte-de-mailles', 'moyenne'), refus('plastron', 'petite'), refus('plastron', 'moyenne', 'grande')]).toEqual(['armureHorsDeSaTaille', null, null, null]);
  });
});

describe('les capacités offertes à l’ouvrage d’un forgeron (ADE II 21 l.214, l.249, l.349, l.369)', () => {
  const offertes = (ouvrage: string, ...atouts: string[]) => capacitesDeLOuvrage(ouvrage, catalogueDuProcessus(), atouts);
  it('le gromril et l’ithilmar s’excluent, et le cuir ne reçoit ni l’un ni l’autre', () => {
    expect(offertes('plastron')).toEqual(expect.arrayContaining(['armure-magique', 'armure-en-gromril', 'armure-en-ithilmar']));
    expect(offertes('plastron', 'armure-en-gromril')).not.toContain('armure-en-ithilmar');
    expect(offertes('veste-de-cuir')).toContain('armure-de-chance');
    expect(offertes('veste-de-cuir')).not.toContain('armure-en-gromril');
  });
  it('ce qu’une capacité confère ne s’offre plus, et la cinquième ferme la liste', () => {
    expect(offertes('plastron', 'armure-de-chance')).not.toContain('armure-magique');
    const quatre = ['armure-de-chance', 'armure-du-farceur', 'armure-de-resilience', 'armure-sans-faille'];
    expect(offertes('plastron', ...quatre)).toContain('armure-de-soulagement');
    expect(offertes('plastron', ...quatre, 'armure-de-soulagement')).toEqual([]);
  });
});

describe('un coup entier contre une pièce magique (ADE II 21 l.341, l.362-368, l.393)', () => {
  const arme: Weapon = { uid: 'lame', label: 'Lame', type: 'melee', damage: { plusBF: true, flat: 0 }, qualities: [], hands: 1 };
  /** Un coup d'arme au Corps qui retire 4 Blessures, critique ou non. */
  const touche = (critique: boolean): AttackResult => naitreLaTouche({
    attackerRoll: 44, netSL: 4, location: 'corps', damage: 8, woundsLost: 4,
    critical: critique, advantageTo: null, defenderDefeated: false, issue: TOUCHE_DE_TEST,
  }, critique ? 'corps' : 'gardee');
  /** La cible aux 20 Blessures, vêtue de `items`, face à un adversaire. */
  function banc(items: ItemInstance[], blessures = 20): { banc: Banc; a: Combatant; c: Combatant } {
    const b = ouvrirLeBanc({ catalogue: catalogueAvec({}, { regles: { ...SANS_DEROUTE, 'combat-deviation-critique': false } }) });
    const a = combattant('a', 'ennemis', [], 0);
    const c = Object.assign(combattant('c', 'ennemis', items, 1), { wounds: { ...blessuresDeBase(20), current: blessures } });
    b.setState({ battle: batailleDe([a, c]), mode: 'battle', scene: emptyScene('scene-740'), party: [], journal: [], pendingCascade: null, suspendedCascades: [] });
    return { banc: b, a, c };
  }
  /** Les Blessures perdues, les Blessures critiques et les étapes jouées, les dés de la partie tombant sur `faces` puis 50. */
  function coup(items: ItemInstance[], { critique = false, faces = [50], blessures }: { critique?: boolean; faces?: number[]; blessures?: number }) {
    const m = banc(items, blessures);
    poserBattleRng(deDeLaPartie(desEnSuite(faces, { ensuite: 50 })));
    applyAttackResult(m.banc.getState, m.banc.setState, m.a, m.c, arme, touche(critique), { suite: { passe: PASSE } });
    const etapes = draineEtapes(m.banc.getState, 50);
    return { perdues: (blessures ?? 20) - m.c.wounds.current, critiques: m.c.criticalWounds ?? 0, etapes };
  }
  const plastron = (qualite: string) => porter(qualite, 'plastron');

  it.each([['armure-du-farceur', 9, 10], ['armure-de-chance', 8, 9]])('%s : à %i le coup porte, à %i il s’ignore', (id, rate, reussi) => {
    expect([coup(plastron(id), { faces: [rate] }).perdues, coup(plastron(id), { faces: [reussi] }).perdues]).toEqual([4, 0]);
  });
  it('bouclier de sort : à 31 le Projectile magique porte, à 30 il s’ignore', () => {
    const lance = (de: number): number => {
      const m = banc(porter('bouclier-de-sort', 'bouclier').map((i) => ({ ...i, equipped: false })));
      const sort = garanti(findSpellById('flechette'), 'flechette', 'Projectile magique');
      poserBattleRng(deDeLaPartie(desEnSuite([de], { ensuite: 50 })));
      applyCast(m.banc.getState, m.banc.setState, PASSE, m.a, [m.c], sort, evaluateMissile(m.a, m.c, sort, { cast: true, roll: 44, target: 60, sl: drFixe(4), isCritical: false, isFumble: false }), true, undefined, undefined);
      draineEtapes(m.banc.getState, 50);
      return m.c.wounds.current;
    };
    expect(lance(31)).toBeLessThan(20);
    expect(lance(30)).toBe(20);
  });
  it('soulagement : la Blessure critique se tire deux fois, le plus bas retenu ; un seul jet sans elle', () => {
    const jets = (qualite: string) => coup(plastron(qualite), { critique: true, faces: [70, 30] }).etapes.map((e) => e.deuxJets && [e.deuxJets.jets.map((j) => j.roll), e.chosen]).filter(Boolean);
    expect([jets('armure-de-soulagement'), jets('armure-magique')]).toEqual([[[[70, 30], '1']], []]);
  });
  it('gromril : le Coup critique blesse sans Blessure critique, tant qu’il reste des Blessures', () => {
    expect(coup(plastron('armure-en-gromril'), { critique: true })).toMatchObject({ perdues: 2, critiques: 0 });
    expect(coup(plastron('armure-magique'), { critique: true }).critiques).toBe(1);
    expect(coup(plastron('armure-en-gromril'), { critique: true, blessures: 0 }).critiques).toBe(2);
  });
  it('gromril : ni une perte hors coup au-delà de 0, ni une Blessure critique imposée ne passent', () => {
    const horsCoup = (qualite: string) => { const { banc: b, c } = banc(plastron(qualite)); perdreDesBlessures(b.getState, b.setState, c, { blessures: 25, lieu: 'corps', auteur: null, mitigation: 'sans' }, [], c); draineEtapes(b.getState); return c.criticalWounds ?? 0; };
    expect([horsCoup('armure-en-gromril'), horsCoup('armure-magique')]).toEqual([0, 1]);
    const imposee = (qualite: string) => { const { banc: b, c } = banc(porter(qualite, 'jambieres-d-acier')); subirUneBlessureCritique(b.getState, b.setState, c, { op: 'blessureCritique', lieu: 'jambe' }, [], {}); draineEtapes(b.getState); return c.criticalWounds ?? 0; };
    expect([imposee('armure-en-gromril'), imposee('armure-magique')]).toEqual([0, 1]);
  });
});

describe('le premier Dégât du jour (ADE II 21 l.347)', () => {
  it('au jour neuf, chaque porteur du groupe le retrouve, pas avant', () => {
    const b = ouvrirLeBanc();
    const party = ['h1', 'h2', 'h3'].map((id) => combattant(id, 'groupe', porter('armure-magique', 'plastron'), 0));
    party.forEach((h) => damageArmour(h, 'corps'));
    b.setState({ party, gameTime: 23 * 60 });
    const uses = () => b.getState().party.map((h) => !!h.items![0].premierDegatDuJour);
    purgeClockEffects(b.getState, b.setState, 60);
    expect(uses()).toEqual([true, true, true]);
    b.setState({ gameTime: 24 * 60 + 60 });
    purgeClockEffects(b.getState, b.setState, 120);
    expect(uses()).toEqual([false, false, false]);
  });
});
