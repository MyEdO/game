/** Les rangées de la Colère qui se jouent après le tirage : l'État que seul un Test de Prière lève, les démons et le Serviteur
 *  qui répondent, le Trait psychologique au choix, le jugement dernier. LDB 40 l.59, l.71, l.76, l.83, l.87, l.89 ;
 *  MyEdO/game#7680 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, draineEtapes, poseSurDeNonTombe } from './cascade.testkit';
import { gestesDeRachat } from './combatSlice';
import { buildAiInput, checkBattleOver, TABLES } from './combatFlow';
import { jouerLIssueDuTest } from './triggeredEffects';
import { emptyScene } from './monde/scene';
import { applySummon } from './summonFlow';
import { chargerLaSave, exporterLaSauvegarde, lireSave, snapshotSave } from './persistance/save';
import { chooseEnemyAction } from './monde/ai';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { resetCadence } from '../engine/cadence';
import { resetDesFixes, setDesFixes } from '../engine/fixedDie';
import { distanceEntre } from '../engine/grid';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { serviteurDe } from '../engine/magic';
import { miscastRowSource } from '../engine/miscast';
import { tirerAuDe } from '../engine/miscast.testkit';
import { applyOps } from '../engine/ops';
import { ciblePsy } from '../engine/psych/ciblage';
import { effectiveTalents } from '../engine/talentsPossedes';
import { echelleDe } from '../geometry/grid';
import { makeRNG } from '../engine/dice';
import type { Combatant } from '../engine/types';

const CAT = catalogueDuBanc();
const CARS = { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 40, endurance: 40, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 40, sociabilite: 40 };
const ARME = [{ label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 0 }, qualities: [], uid: 'epee' }] as never;

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT }); setDesFixes(true); });
afterEach(() => { resetDesFixes(); resetCadence(); });
const g = () => banc.getState();

const combattant = (p: Partial<Combatant> & { id: string }): Combatant => blessuresSurLeProfil({
  label: p.id, kind: 'heros', characteristics: CARS, wounds: blessuresDeBase(20), advantage: elanFixe(0), conditions: [], movement: 4,
  weapons: ARME, armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
  skills: [], talents: [], fortune: 0, resilience: 0, fate: 0, ...structuredClone(p),
}) as Combatant;
const pretre = (dieu: string, p: Partial<Combatant> = {}) => combattant({
  id: 'h', pos: { x: 20, y: 20 }, talents: ['beni', 'invocation'].map((talentId) => ({ talentId, spec: dieu, times: 1 })) as Combatant['talents'],
  skills: [{ id: 'priere', characteristic: 'sociabilite', advances: 20 }] as Combatant['skills'], ...p,
});
function horsCombat(p: Combatant): void {
  banc.setState({ party: [p], battle: null, pendingCascade: null, scene: emptyScene('colere', 40, 40), partyPos: { x: 20, y: 20 }, enSceneDepuis: 1000, gameTime: 1000 });
}
function bataille(p: Combatant, ...autres: Combatant[]): void {
  const tous = [p, ...autres];
  banc.setState({
    mode: 'battle', party: tous.filter((c) => c.kind === 'heros'), scene: emptyScene('colere', 40, 40), pendingCascade: null, gameTime: 1000,
    battle: { combatants: tous, order: tous.map((c) => c.id), baseOrder: tous.map((c) => c.id), turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, acted: false, log: [], over: null } as never,
  });
}
const vif = (id = 'h') => [...(g().battle?.combatants ?? []), ...g().party].find((c) => c.id === id)!;
const etats = (id = 'h') => Object.fromEntries(vif(id).conditions.map((c) => [c.id, c.value]));
const ouverte = (kind: string) => g().pendingCascade?.participants.slice(g().pendingCascade!.cursor).find((e) => e.kind === kind);

/** Le Test de Prière de `id`, réussi au dé 41 sous `peche` Points, qui ouvre la Colère. */
function tirerSousPeche(peche: number, id = 'h'): void {
  vif(id).sinPoints = peche;
  jouerLIssueDuTest(g, vif(id), { reussi: true, sl: 0, de: 41, jet: { porteur: id, teste: { skill: { id: 'priere' } } }, rng: makeRNG(1), set: banc.setState });
}
/** La Colère à `total` au-delà du dé, par le Péché. */
function subirSousPeche(total: number, peche: number, id = 'h'): void {
  tirerSousPeche(peche, id);
  const pose = poseSurDeNonTombe(total - 10 * peche);
  draineEtapes(g, 40, (e) => (e.kind === 'tableDIncantationImparfaite' ? pose(e) : 40), () => undefined);
}
/** `subirSousPeche` à un seul Péché. */
const subir = (total: number, id = 'h'): void => subirSousPeche(total, 1, id);

/** La rangée `total` appliquée à `id`, que tient l'IA et qui tire sans fenêtre. */
function subirSansFenetre(total: number, id: string): void {
  const peche = total > 60 ? 6 : 1;
  const m = tirerAuDe('colere', total - 10 * peche, CAT, { peche });
  applyOps(vif(id), m.ops, { auteurId: null, idNeuf: idsDeTest, rng: makeRNG(1), now: g().gameTime, catalogue: CAT, source: miscastRowSource(m.tirage.rangee.id) });
}
/** `h` se remet de ce que sa Colère lui a posé, au dé `de` de son Test. */
function seRemettre(de: number): void {
  const [offre] = gestesDeRachat(g(), 'h');
  banc.actions.seRemettre('h', offre.id);
  if (g().pendingTest) { g().jetLancer('test'); g().jetImposerLeResultat('test', de); g().jetValider('test'); }
  draineEtapes(g, 40, (e) => (e.kind === 'testDeclenche' ? de : 1));
}
const offre = () => gestesDeRachat(g(), 'h')[0];

describe('l’État que seul un Test de Prière lève (LDB 40 l.59, l.71)', () => {
  it('16-20 : À Terre tient jusqu’au Test de Prière Accessible réussi', () => {
    horsCombat(pretre('sigmar'));
    subir(18);
    expect(etats()).toEqual({ 'a-terre': 1 });
    seRemettre(95);
    expect(etats(), 'un échec ne l’ôte pas').toEqual({ 'a-terre': 1 });
    seRemettre(79); // 60 + 20 = 80
    expect([etats(), offre()]).toEqual([{}, undefined]);
  });

  it('66-70 : 1 + Péché États Aveuglé ; un Test Intermédiaire réussi en ôte 1 + DR', () => {
    horsCombat(pretre('sigmar'));
    subir(68);
    expect(etats()).toEqual({ 'a-terre': 1, aveugle: 2 });
    seRemettre(60); // 0 DR
    expect(etats().aveugle).toBe(1);
    seRemettre(29);
    expect([etats(), offre()]).toEqual([{ 'a-terre': 1 }, undefined]);
  });

  it('ce Test ouvre lui-même la Colère', () => {
    horsCombat(pretre('sigmar'));
    subir(18);
    vif().sinPoints = 3;
    const [o] = gestesDeRachat(g(), 'h');
    banc.actions.seRemettre('h', o.id);
    g().jetLancer('test'); g().jetImposerLeResultat('test', 42); g().jetValider('test');
    expect(ouverte('tableDIncantationImparfaite')).toBeDefined();
  });

  it('interdit de prier, il ne se remet pas ; l’interdiction finie, il le peut', () => {
    horsCombat(pretre('sigmar'));
    subir(18);
    vif().castPenalties = [{ label: 'Vous abusez de ma patience', skill: 'priere', blocked: true, untilTime: 1010 }] as never;
    expect(offre().refus).toMatchObject({ motif: 'priereBloquee' });
    g().avancerLeTemps(11);
    expect(offre().refus).toBeNull();
  });

  it('l’interdiction en Rounds que tire la Colère ne le retient pas hors combat', () => {
    horsCombat(pretre('sigmar'));
    subir(18);
    subir(23);
    g().avancerLeTemps(11);
    expect(offre().refus).toBeNull();
  });
});

const renforts = () => g().battle!.combatants.filter((c) => c.id !== 'h' && c.id !== 'e');
const loinDuPretre = (c: Combatant) => distanceEntre(echelleDe(g().scene!), vif().pos!, c.pos!);

describe('ce qui répond à la Prière en combat (LDB 40 l.76, l.87)', () => {
  it('88 : des démons d’une seule sorte, hostiles, à distance', () => {
    bataille(pretre('sigmar'), combattant({ id: 'e', kind: 'ennemi', pos: { x: 30, y: 30 } }));
    subir(88);
    expect(renforts().length).toBeGreaterThan(0);
    expect(new Set(renforts().map((c) => c.label.replace(/ \d+$/, ''))).size).toBe(1);
    expect(renforts().every((c) => c.kind === 'ennemi' && c.traits!.some((t) => t.id === 'demoniaque'))).toBe(true);
  });

  it('141-145 : le Serviteur du dieu, Magique, surgit loin du prêtre, l’attaque et tient dans la scène', () => {
    bataille(pretre('ulric'), combattant({ id: 'e', kind: 'ennemi', pos: { x: 30, y: 30 } }));
    subirSousPeche(143, 6);
    const [s, ...reste] = renforts();
    expect(reste).toEqual([]);
    expect([s.label, s.kind, s.traits!.some((t) => t.id === 'magique')]).toEqual(['Loup Blanc', 'ennemi', true]);
    expect(s.psychState).toMatchObject([{ type: 'haine', active: true }]);
    expect(s.pos!.x >= 0 && s.pos!.x < 40 && s.pos!.y >= 0 && s.pos!.y < 40).toBe(true);
    expect(loinDuPretre(s)).toBeGreaterThan(5);
  });
});

describe('ce qui répond à la Prière hors combat ouvre un combat dans la scène (LDB 40 l.76, l.87)', () => {
  const PNJ = { id: 'badaud', kind: 'personnage' as const, pos: { x: 2, y: 2 }, creature: { id: 'mutant' } };
  const enExploration = (dieu: string) => {
    horsCombat(pretre(dieu));
    banc.setState({ scene: { ...g().scene!, entities: [PNJ] } });
  };
  /** Rien de la rencontre composée ne reste à la scène ni aux fiches gardées. */
  const sceneIntacte = () => expect([g().scene!.entities, g().scene!.encounters, g().fichesDesPnj]).toEqual([[PNJ], [], []]);

  it('88 : les démons, d’une seule sorte, entrent en combat à distance du groupe, à l’initiative de tous', () => {
    enExploration('sigmar');
    subir(88);
    expect(g().mode).toBe('battle');
    expect(renforts().length).toBeGreaterThan(0);
    expect(new Set(renforts().map((c) => c.creatureId)).size).toBe(1);
    expect(renforts().every((c) => c.kind === 'ennemi' && c.traits!.some((t) => t.id === 'demoniaque'))).toBe(true);
    expect(loinDuPretre(renforts()[0])).toBeGreaterThanOrEqual(1);
    expect([...g().battle!.order].sort()).toEqual(['h', ...renforts().map((c) => c.id)].sort());
    expect(JSON.stringify(g().battle!.log)).toContain('"raison":"invocation"');
    expect(JSON.stringify(g().journal)).not.toContain('invocationHorsRencontre');
    sceneIntacte();
  });

  it('141-145 : le Serviteur, Magique, surgit loin et hait le prêtre ; vaincu, il ne laisse rien et ne revient pas', () => {
    enExploration('ulric');
    subirSousPeche(143, 6);
    const [s, ...reste] = renforts();
    expect(reste).toEqual([]);
    expect([s.creatureId, s.kind, s.traits!.some((t) => t.id === 'magique'), s.summon?.byId]).toEqual([serviteurDe('ulric', CAT), 'ennemi', true, 'h']);
    expect(s.psychState).toMatchObject([{ type: 'haine', active: true, cible: ciblePsy.individu('h') }]);
    expect(loinDuPretre(s)).toBeGreaterThan(5);
    s.dead = true;
    banc.setState({ battle: { ...g().battle! } });
    checkBattleOver(g, banc.setState);
    draineEtapes(g);
    expect(g().battle!.over).toBe('victoire');
    g().fenetreFermer('victoire');
    expect(g().battle).toBeNull();
    g().avancerLeTemps(60);
    expect([g().battle, g().mode]).toEqual([null, 'exploration']);
    sceneIntacte();
  });

  it('la Prière se résout d’abord : la séquence tenue porte l’invocation, qu’une save garde et rejoue une fois', () => {
    enExploration('sigmar');
    tirerSousPeche(1);
    const pose = poseSurDeNonTombe(78);
    for (let i = 0; i < 40 && !JSON.stringify(g().pendingCascade ?? 'ouvrirLInvocation').includes('ouvrirLInvocation'); i++) {
      avanceEtapeCascade(g, (e) => (e.kind === 'tableDIncantationImparfaite' ? pose(e) : 40));
    }
    expect(g().battle).toBeNull();
    expect(JSON.stringify(g().pendingCascade)).toContain('ouvrirLInvocation');
    const lue = lireSave(exporterLaSauvegarde(snapshotSave(g(), '2026-12-24T00:00:00.000Z')), null, CAT);
    if (typeof lue === 'string') throw new Error(lue);
    banc = ouvrirLeBanc({ catalogue: CAT });
    banc.setState(chargerLaSave(lue, CAT).etat);
    expect(g().battle).toBeNull();
    draineEtapes(g);
    expect(renforts().length).toBeGreaterThan(0);
    expect(g().pendingCascade).toBeNull();
    sceneIntacte();
  });

  it('tout appel hostile du groupe ouvre ce combat, sous la durée de son sort ; un second du même geste le rejoint', () => {
    enExploration('sigmar');
    const demonette = { creature: { id: 'demonette-de-slaanesh' }, count: 1, allyOfCaster: false } as const;
    for (let i = 0; i < 2; i++) TABLES.clotures.ouvrirLInvocation(g, banc.setState, { verbe: 'ouvrirLInvocation', casterId: 'h', op: demonette, opts: { rounds: 3 } });
    expect(renforts().map((c) => [c.creatureId, c.kind, c.summon!.expiresAtRound])).toEqual(Array(2).fill(['demonette-de-slaanesh', 'ennemi', 4]));
    expect(new Set(g().battle!.combatants.map((c) => c.id)).size).toBe(3);
    sceneIntacte();
  });

  it('à l’étage du groupe, chacun sur sa case, héros compris', () => {
    enExploration('sigmar');
    banc.setState({ party: [...g().party, ...['a', 'b', 'c', 'd'].map((id) => combattant({ id }))] });
    const scene = g().scene!;
    banc.setState({ scene: { ...scene, layers: [...scene.layers, { ...scene.layers[0], z: 1 }] }, partyPos: { x: 20, y: 20, z: 1 } });
    TABLES.clotures.ouvrirLInvocation(g, banc.setState, { verbe: 'ouvrirLInvocation', casterId: 'h', op: { creature: { id: 'demonette-de-slaanesh' }, count: 8, allyOfCaster: false }, opts: {} });
    const cases = g().battle!.combatants.map(({ pos }) => `${pos!.x},${pos!.y},${pos!.z}`);
    expect([cases.length, new Set(cases).size, cases.every((k) => k.endsWith(',1'))]).toEqual([13, 13, true]);
    sceneIntacte();
  });

  it('celui qu’elle vise parti, l’invocation est perdue et le journal le dit', () => {
    enExploration('sigmar');
    TABLES.clotures.ouvrirLInvocation(g, banc.setState, { verbe: 'ouvrirLInvocation', casterId: 'parti', op: { creature: { id: 'demonette-de-slaanesh' }, count: 1, allyOfCaster: false }, opts: {} });
    expect([g().battle, g().journal.slice(-1)]).toMatchObject([null, [{ sorte: 'consequencePerdue', absent: 'cible' }]]);
  });

  it('une invocation alliée hors combat n’ouvre rien, et le dit', () => {
    enExploration('sigmar');
    expect(applySummon(g, banc.setState, vif(), { creature: { id: 'zombie' }, count: 1, allyOfCaster: true }, { rng: makeRNG(1) })).toMatchObject([{ raison: { motif: 'invocationHorsRencontre' } }]);
    expect(g().battle).toBeNull();
  });

  it('en route ou en intermède, le groupe n’est dans aucune scène : le journal dit qu’il n’y a pas de rencontre', () => {
    enExploration('sigmar');
    banc.setState({ enSceneDepuis: null });
    subir(88);
    expect(g().battle).toBeNull();
    expect(JSON.stringify(g().journal)).toContain('invocationHorsRencontre');
    sceneIntacte();
  });
});

it('chaque dieu à pénitences a un Serviteur ; un aspect a celui de son dieu (LDB 40 l.96 ; DSLF 005 l.3)', () => {
  const dieux = collectionDuCatalogue('gods', CAT).filter((d) => d.penitences);
  expect(dieux.length).toBeGreaterThan(10);
  expect(dieux.filter((d) => !serviteurDe(d.id, CAT)).map((d) => d.id)).toEqual([]);
  expect(serviteurDe('ranald-le-trompeur', CAT)).toBe(serviteurDe('ranald', CAT));
});

describe('121-125 : le Trait psychologique au choix (LDB 40 l.83)', () => {
  it('le joueur choisit parmi la liste, le Trait tient', () => {
    horsCombat(pretre('sigmar'));
    tirerSousPeche(6);
    const pose = poseSurDeNonTombe(63);
    const auChoix = () => g().pendingCascade?.participants.slice(g().pendingCascade!.cursor).find((e) => (e.options?.length ?? 0) > 2);
    for (let i = 0; i < 20 && !auChoix(); i++) avanceEtapeCascade(g, pose);
    expect(auChoix()?.options).toHaveLength(6);
    const cle = auChoix()!.options![3].key;
    draineEtapes(g, 40, undefined, () => cle);
    expect(vif().psychTraits?.map((t) => t.type)).toEqual(['haine']);
  });

  it('un prêtre de l’IA le tire', () => {
    const e = pretre('sigmar', { id: 'e', kind: 'ennemi' });
    bataille(combattant({ id: 'h', pos: { x: 5, y: 5 } }), e);
    subirSansFenetre(123, 'e');
    expect(vif('e').psychTraits).toHaveLength(1);
  });
});

describe('151+ : le jugement dernier (LDB 40 l.89)', () => {
  const talents = () => effectiveTalents(vif(), CAT).map((t) => t.talentId);
  it('sans Point de Destin, il ne revient jamais', () => {
    horsCombat(pretre('sigmar'));
    subirSousPeche(155, 6);
    expect(vif()?.dead ?? true).toBeTruthy();
    expect(g().pendingFateSave).toBeNull();
  });

  it('un Point dépensé, il revient, chassé par son dieu', () => {
    horsCombat(pretre('sigmar', { fate: 1 }));
    subirSousPeche(155, 6);
    expect(g().pendingFateSave).toMatchObject({ heroId: 'h', source: 'immediate' });
    g().fenetreChoisir('destin', 'issue', 'survivre');
    expect([vif().dead ?? false, vif().fate, talents(), vif().skills.find((s) => s.id === 'priere')?.advances]).toEqual([false, 0, [], 0]);
  });
});

it('un prêtre de l’IA joue son Test de Prière quand il n’a rien d’autre à faire (LDB 40 l.59)', () => {
  const e = pretre('sigmar', { id: 'e', kind: 'ennemi', pos: { x: 35, y: 35 }, weapons: [], movement: 0 });
  bataille(combattant({ id: 'h', pos: { x: 1, y: 1 } }), e);
  subirSansFenetre(18, 'e');
  const decision = () => chooseEnemyAction(buildAiInput(vif('e'), g));
  expect(decision()).toEqual({ kind: 'liberation', state: 'imparfaiteRows/colere-prouvez-votre-devotion' });
  vif('e').castPenalties = [{ label: 'Interdit', skill: 'priere', blocked: true, roundsLeft: 3 }] as never;
  expect(decision().kind).not.toBe('liberation');
});

it('chaque rangée de la Colère porte ce qu’elle fait : ops, ops sur les cibles, ou Test (LDB 40 l.52-90)', () => {
  const { entries } = CAT['miscast.json']!.find((t) => t.gravite === 'colere')!;
  expect(entries.filter((r) => !r.ops?.length && !r.targetOps?.length && !r.test).map((r) => r.id)).toEqual([]);
});
