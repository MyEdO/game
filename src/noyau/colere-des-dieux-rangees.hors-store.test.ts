/** Les rangées de la Colère qui se jouent après le tirage : les démons et le Serviteur
 *  qui répondent, le Trait psychologique au choix, le jugement dernier. LDB 40 l.59, l.68, l.73, l.80, l.84, l.86 ;
 *  MyEdO/game#7680 */
import { issueDeMarge } from '../engine/issueDeTest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { capterLesEntrees, catalogueDuBanc, catalogueDuJeu5e, ENTREES_DU_BANC, ouvrirLeBanc, type Banc } from './banc.testkit';
import { avecLaPosition, membreParId } from './compagnies';
import { creerPartie } from './partie';
import { pratiquer, tirerSansEffet, issueDActivite, idDeLActivite } from './interlude.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { avanceEtapeCascade, draineEtapes, poseSurDeNonTombe } from './cascade.testkit';
import { checkBattleOver, constaterLesMisesHorsDeCombat } from './combat/finDeCombat';
import { TABLES } from './combat/registre';
import { jouerLIssueDuTest } from './declenchement';
import { applySummon } from './summonFlow';
import { sceneAuxAdversaires } from './bandeDeRencontre';
import { crochetsDeBlessure } from './combat/perteHorsCoup';
import { ecrireActeur } from './monde/combatants';
import { lesDesA } from './battleRng.testkit';
import { payerLeTravail } from './travailDesCompagnies';
import { joursParSemaine, MINUTES_PER_DAY } from '../engine/clock';
import { semaineCourante } from '../engine/gages';
import { texteAuJournal } from '../hote/journal';
import { chargerLaSave, exporterLaSauvegarde, lireSave, snapshotSave } from './persistance/save';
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
import { opsAuxDes } from '../engine/opsAuxDes.testkit';
import { ciblePsy } from '../engine/psych/ciblage';
import { effectiveTalents } from '../engine/talentsPossedes';
import { echelleDe } from '../geometry/grid';
import { makeRNG } from '../engine/dice';
import type { Combatant } from '../engine/types';
import { emptyScene } from './monde/sceneNeuve';
import { poserLesBlessures } from '../engine/characteristics';

const CAT = catalogueDuBanc(), CAT_5E = catalogueDuJeu5e();
const CARS = { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 40, endurance: 40, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 40, sociabilite: 40 };
const ARME = [{ label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 0 }, qualities: [], uid: 'epee' }] as never;

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT }); setDesFixes(true); });
afterEach(() => { resetDesFixes(); resetCadence(); });
const g = () => banc.getState();

const combattant = (p: Partial<Combatant> & { id: string }): Combatant => blessuresSurLeProfil({
  label: p.id, camp: 'groupe', characteristics: CARS, wounds: blessuresDeBase(20), advantage: elanFixe(0), conditions: [], movement: 4,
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
    mode: 'battle', party: tous.filter((c) => c.camp === 'groupe'), scene: emptyScene('colere', 40, 40), pendingCascade: null, gameTime: 1000,
    battle: { combatants: tous, order: tous.map((c) => c.id), baseOrder: tous.map((c) => c.id), turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, acted: false, log: [], over: null } as never,
  });
}
const vif = (id = 'h') => [...(g().battle?.combatants ?? []), ...g().party].find((c) => c.id === id)!;

/** Le Test de Prière de `id`, réussi au dé 41 sous `peche` Points, qui ouvre la Colère. */
function tirerSousPeche(peche: number, id = 'h'): void {
  vif(id).sinPoints = peche;
  jouerLIssueDuTest(g, vif(id), { issue: issueDeMarge(0), de: 41, jet: { porteur: id, teste: { skill: { id: 'priere' } } }, set: banc.setState });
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
  opsAuxDes(vif(id), m.ops, { auteurId: null, idNeuf: idsDeTest, now: g().gameTime, catalogue: CAT, source: miscastRowSource(m.tirage.rangee.id) }, makeRNG(1));
}
const renforts = () => g().battle!.combatants.filter((c) => c.id !== 'h' && c.id !== 'e');
const loinDuPretre = (c: Combatant) => distanceEntre(echelleDe(g().scene!), vif().pos!, c.pos!);

describe('ce qui répond à la Prière en combat (LDB 40 l.73, l.84)', () => {
  it('88 : des démons d’une seule sorte, hostiles, à distance', () => {
    bataille(pretre('sigmar'), combattant({ id: 'e', camp: 'ennemis', pos: { x: 30, y: 30 } }));
    subir(88);
    expect(renforts().length).toBeGreaterThan(0);
    expect(new Set(renforts().map((c) => c.label.replace(/ \d+$/, ''))).size).toBe(1);
    expect(renforts().every((c) => c.camp === 'ennemis' && c.traits!.some((t) => t.id === 'demoniaque'))).toBe(true);
  });

  it('141-145 : le Serviteur du dieu, Magique, surgit loin du prêtre, l’attaque et tient dans la scène', () => {
    bataille(pretre('ulric'), combattant({ id: 'e', camp: 'ennemis', pos: { x: 30, y: 30 } }));
    subirSousPeche(143, 6);
    const [s, ...reste] = renforts();
    expect(reste).toEqual([]);
    expect([s.label, s.camp, s.traits!.some((t) => t.id === 'magique')]).toEqual(['Loup Blanc', 'ennemis', true]);
    expect(s.psychState).toMatchObject([{ type: 'haine', active: true }]);
    expect(s.pos!.x >= 0 && s.pos!.x < 40 && s.pos!.y >= 0 && s.pos!.y < 40).toBe(true);
    expect(loinDuPretre(s)).toBeGreaterThan(5);
  });
});

describe('ce qui répond à la Prière hors combat ouvre un combat dans la scène (LDB 40 l.73, l.84)', () => {
  const PNJ = { id: 'badaud', kind: 'personnage' as const, pos: { x: 2, y: 2 }, creature: { id: 'mutant' } };
  const DEMONETTE = { creature: { id: 'demonette-de-slaanesh' }, count: 1, camp: 'adverse' } as const;
  const appeler = () => TABLES.clotures.ouvrirLInvocation(g, banc.setState, { verbe: 'ouvrirLInvocation', casterId: 'h', op: DEMONETTE, opts: {} });
  const reprendreLaSave = () => {
    const lue = lireSave(exporterLaSauvegarde(snapshotSave(g(), '2026-12-24T00:00:00.000Z')), null, CAT);
    if (typeof lue === 'string') throw new Error(lue);
    banc = ouvrirLeBanc({ catalogue: CAT });
    banc.setState(chargerLaSave(lue, CAT).etat);
  };
  const vaincre = () => {
    for (const c of renforts()) c.dead = true;
    banc.setState({ battle: { ...g().battle! } });
    checkBattleOver(g, banc.setState);
    draineEtapes(g);
    g().fenetreFermer('victoire');
  };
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
    expect(renforts().every((c) => c.camp === 'ennemis' && c.traits!.some((t) => t.id === 'demoniaque'))).toBe(true);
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
    expect([s.creatureId, s.camp, s.traits!.some((t) => t.id === 'magique'), s.summon?.byId]).toEqual([serviteurDe('ulric', CAT), 'ennemis', true, 'h']);
    expect(s.psychState).toMatchObject([{ type: 'haine', active: true, cible: ciblePsy.individu('h') }]);
    expect(loinDuPretre(s)).toBeGreaterThan(5);
    vaincre();
    expect(g().battle).toBeNull();
    g().avancerLeTemps(60);
    expect([g().battle, g().mode]).toEqual([null, 'exploration']);
    sceneIntacte();
  });

  it('la Prière se résout d’abord : la séquence tenue porte l’invocation, qu’une save garde et rejoue une fois', () => {
    enExploration('sigmar');
    tirerSousPeche(1);
    const pose = poseSurDeNonTombe(78);
    const etape = () => g().pendingCascade?.participants[g().pendingCascade!.cursor];
    for (let i = 0; i < 40 && etape() && etape()!.kind !== 'operationsDe'; i++) {
      avanceEtapeCascade(g, (e) => (e.kind === 'tableDIncantationImparfaite' ? pose(e) : 40));
    }
    expect(g().battle).toBeNull();
    expect(etape()?.kind).toBe('operationsDe');
    reprendreLaSave();
    expect(g().battle).toBeNull();
    draineEtapes(g);
    expect(renforts().length).toBeGreaterThan(0);
    expect(g().pendingCascade).toBeNull();
    sceneIntacte();
  });

  it('tout appel hostile du groupe ouvre ce combat, sous la durée de son sort ; un second du même geste le rejoint', () => {
    enExploration('sigmar');
    for (let i = 0; i < 2; i++) TABLES.clotures.ouvrirLInvocation(g, banc.setState, { verbe: 'ouvrirLInvocation', casterId: 'h', op: DEMONETTE, opts: { rounds: 3 } });
    expect(renforts().map((c) => [c.creatureId, c.camp, c.summon!.expiresAtRound])).toEqual(Array(2).fill(['demonette-de-slaanesh', 'ennemis', 4]));
    expect(new Set(g().battle!.combatants.map((c) => c.id)).size).toBe(3);
    sceneIntacte();
  });

  it('à l’étage du groupe, chacun sur sa case, héros compris', () => {
    enExploration('sigmar');
    banc.setState({ party: [...g().party, ...['a', 'b', 'c', 'd'].map((id) => combattant({ id }))] });
    const scene = g().scene!;
    banc.setState({ scene: { ...scene, layers: [...scene.layers, { ...scene.layers[0], z: 1 }] }, partyPos: { x: 20, y: 20, z: 1 } });
    TABLES.clotures.ouvrirLInvocation(g, banc.setState, { verbe: 'ouvrirLInvocation', casterId: 'h', op: { creature: { id: 'demonette-de-slaanesh' }, count: 8, camp: 'adverse' }, opts: {} });
    const cases = g().battle!.combatants.map(({ pos }) => `${pos!.x},${pos!.y},${pos!.z}`);
    expect([cases.length, new Set(cases).size, cases.every((k) => k.endsWith(',1'))]).toEqual([13, 13, true]);
    sceneIntacte();
  });

  it('celui qu’elle vise parti, l’invocation est perdue et le journal le dit', () => {
    enExploration('sigmar');
    TABLES.clotures.ouvrirLInvocation(g, banc.setState, { verbe: 'ouvrirLInvocation', casterId: 'parti', op: DEMONETTE, opts: {} });
    expect([g().battle, g().journal.slice(-1)]).toMatchObject([null, [{ sorte: 'consequencePerdue', absent: 'cible' }]]);
  });

  it('une invocation alliée hors combat se pose près du groupe et n’ouvre aucun combat', () => {
    enExploration('sigmar');
    expect(applySummon(g, banc.setState, vif(), { creature: { id: 'zombie' }, count: 1 }, {})).toMatchObject([{ fait: { genre: 'presence', camp: 'groupe', raison: 'invocation' } }]);
    expect(g().battle).toBeNull();
  });

  it('le groupe entier Inconscient : le combat s’ouvre, et se perd', () => {
    enExploration('sigmar');
    banc.setState({ party: [pretre('sigmar', { conditions: [{ id: 'inconscient', value: 1 }] })] });
    appeler();
    expect(g().battle!.over).toBeFalsy();
    g().fenetreValider('debutDuRound');
    banc.reprendreTout();
    expect(g().battle?.over?.groupe).toBe('defaite');
  });

  it('sauvé en plein combat, il se gagne après la reprise, et la Colère suivante en ouvre un autre', () => {
    enExploration('sigmar');
    appeler();
    reprendreLaSave();
    vaincre();
    expect([g().battle, g().mode]).toEqual([null, 'exploration']);
    sceneIntacte();
    appeler();
    expect(renforts()).toHaveLength(1);
    expect(g().battle!.over).toBeFalsy();
    sceneIntacte();
  });

  /** Joue `geste` par une partie ouverte sur l'état du banc, dont le banc reprend l'état. */
  const parLaPartie = (geste: (p: ReturnType<typeof creerPartie>) => void) => {
    const partie = creerPartie(g(), { ...ENTREES_DU_BANC, catalogue: CAT, desFixes: true });
    let etat;
    try { geste(partie); etat = partie.etat(); } finally { partie.fermer(); }
    banc = ouvrirLeBanc({ catalogue: CAT, etat: structuredClone(Object.fromEntries(Object.entries(etat).filter(([, v]) => typeof v !== 'function'))) });
  };
  const entrer = () => parLaPartie((p) => { p.envoyer({ type: 'fenetreFermer', args: ['ecranDuLieu'] }); p.entrer({ scene: emptyScene('arrivee', 40, 40) }); });
  const attendus = (id = 'h') => (membreParId(g(), id)?.appelsEnAttente ?? []).length;

  it.each([
    ['en route', { enSceneDepuis: null }],
    ['à l’écran du lieu, avant d’entrer en scène', { enSceneDepuis: null, lieuOuvert: true }],
  ] as const)('%s, l’appel attend, le journal le dit, une save le garde ; il se joue une fois, à la première scène', (_ou, etat) => {
    enExploration('sigmar');
    banc.setState(etat);
    subir(88);
    expect([g().battle, attendus()]).toEqual([null, 1]);
    expect(g().journal).toContainEqual(expect.objectContaining({ sorte: 'differe', echeance: 'prochaineScene', fait: expect.objectContaining({ cible: 'h', raison: 'invocation' }) }));
    expect(JSON.stringify(g().journal)).not.toContain('invocationHorsRencontre');
    reprendreLaSave();
    parLaPartie((p) => p.relever());
    expect([g().battle, attendus()]).toEqual([null, 1]);
    expect(g().journal.filter((e) => e.sorte === 'differe')).toHaveLength(1);
    entrer();
    expect(renforts().length).toBeGreaterThan(0);
    expect([g().scene!.id, attendus()]).toEqual(['arrivee', 0]);
    vaincre();
    parLaPartie((p) => p.relever());
    expect(g().battle).toBeNull();
  });

  it('au temple d’Altdorf, la Colère de l’Activité « Pénitence » attend la fin de l’intermède', () => {
    enExploration('sigmar');
    vif().sinPoints = 3;
    banc.setState(avecLaPosition(g(), { lieu: lieuDeTest('altdorf') }));
    g().ouvrirLInterlude(1);
    tirerSansEffet(g);
    pratiquer(g, 'h', 'penitence');
    g().jetLancer('cascade', idDeLActivite(g()));
    banc.setState((s) => issueDActivite(s, { roll: 88, success: verdictFixe(false), sl: drFixe(-1) }));
    g().jetValider('cascade');
    const pose = poseSurDeNonTombe(58);
    draineEtapes(g, 40, (e) => (e.kind === 'tableDIncantationImparfaite' ? pose(e) : 40), () => undefined);
    expect([g().battle, attendus()]).toEqual([null, 1]);
    parLaPartie((p) => p.relever());
    expect([g().battle, attendus()]).toEqual([null, 1]);
    parLaPartie((p) => p.envoyer({ type: 'fenetreValider', args: ['interlude'] }));
    expect(g().interlude).toBeNull();
    expect([renforts().length > 0, attendus()]).toEqual([true, 0]);
  });

  it('entré en scène par une embuscade, le groupe la livre d’abord ; l’appel se joue après la victoire', () => {
    enExploration('sigmar');
    banc.setState({ enSceneDepuis: null });
    appeler();
    const scene = sceneAuxAdversaires(emptyScene('embuscade', 40, 40), { x: 30, y: 30 }, [{ id: 'guet-apens', adversaires: [{ id: 'brigand', count: 1 }] }], CAT);
    parLaPartie((p) => p.entrer({ scene, combat: { rencontre: 'guet-apens' } }));
    draineEtapes(g);
    expect(renforts().map((c) => c.creatureId)).toEqual(['brigand']);
    g().fenetreValider('debutDuRound');
    vaincre();
    expect([g().battle, attendus()]).toEqual([null, 1]);
    parLaPartie((p) => p.relever());
    expect([renforts().map((c) => c.creatureId), attendus()]).toEqual([['demonette-de-slaanesh'], 0]);
  });

  it('le prêtre d’une autre compagnie garde l’appel : le groupe ne le reçoit pas, il se joue quand il le rejoint', () => {
    enExploration('sigmar');
    const ailleurs = vif();
    const [b] = [combattant({ id: 'b' })];
    banc.setState((s) => ({ party: [b], compagnies: [...s.compagnies, { id: 'autre', label: 'Autre', reserve: [{ heros: ailleurs, lieu: null }], position: null }] }));
    applySummon(g, banc.setState, ailleurs, { ...DEMONETTE }, {});
    parLaPartie((p) => p.relever());
    expect([g().battle, attendus()]).toEqual([null, 1]);
    banc.setState((s) => ({ party: [...s.party, membreParId(s, 'h')!], compagnies: s.compagnies.filter((c) => c.id !== 'autre') }));
    parLaPartie((p) => p.relever());
    expect([renforts().filter((c) => c.camp === 'ennemis').length, attendus()]).toEqual([1, 0]);
  });

  /** L'appel du Serviteur de Sigmar, Énorme (LDB 40 l.84). */
  const GRIFFON = { creature: { id: 'griffon' }, count: 1, camp: 'adverse' } as const;
  const ditSansPlace = () => g().journal.filter((e) => e.sorte === 'sansObjet' && 'motif' in e.raison && e.raison.motif === 'invocationSansCase').length;
  const ditAttendre = () => g().journal.filter((e) => e.sorte === 'differe').length;
  const passerA = (id: string, cote: number) => parLaPartie((p) => p.entrer({ scene: emptyScene(id, cote, cote) }));
  const chambre = () => { enExploration('sigmar'); banc.setState({ scene: emptyScene('chambre', 3, 3), partyPos: { x: 1, y: 1 } }); };

  it.each(['en scène', 'en attente'] as const)('sans place dans la scène, l’appel subi %s reste sur le prêtre, le journal le dit une fois ; il se joue à la prochaine où la créature tient', (quand) => {
    chambre();
    if (quand === 'en attente') banc.setState({ enSceneDepuis: null });
    subirSousPeche(141, 5);
    banc.setState({ enSceneDepuis: 1000 });
    for (let i = 0; i < 3; i++) parLaPartie((p) => p.relever());
    expect([g().battle, attendus(), ditSansPlace(), ditAttendre()]).toEqual([null, 1, 1, 1]);
    banc.setState({ scene: emptyScene('chambre', 40, 40) });
    parLaPartie((p) => p.relever());
    expect(attendus(), 'la même scène ne se retente pas').toBe(1);
    reprendreLaSave();
    passerA('cellule', 3);
    expect([g().battle, attendus(), ditSansPlace(), ditAttendre()], 'une autre scène trop petite').toEqual([null, 1, 1, 1]);
    passerA('plaine', 40);
    expect([renforts().map((c) => c.creatureId), attendus()]).toEqual([['griffon'], 0]);
  });

  it('sans place sur le plateau d’un combat, l’appel reste sur le combattant, revient au groupe à la victoire et se joue à la prochaine scène', () => {
    chambre();
    TABLES.clotures.ouvrirLInvocation(g, banc.setState, { verbe: 'ouvrirLInvocation', casterId: 'h', op: DEMONETTE, opts: {} });
    expect(renforts()).toHaveLength(1);
    expect(applySummon(g, banc.setState, g().battle!.combatants.find((c) => c.id === 'h')!, GRIFFON, {}).map((e) => e.sorte)).toEqual(['sansObjet', 'differe']);
    g().fenetreValider('debutDuRound');
    vaincre();
    parLaPartie((p) => p.relever());
    expect([g().battle, attendus()]).toEqual([null, 1]);
    passerA('plaine', 40);
    expect([renforts().map((c) => c.creatureId), attendus()]).toEqual([['griffon'], 0]);
  });

  it('deux appels en attente se jouent dans le même combat ; ceux dont la créature ne tient pas restent', () => {
    const subirL = (op: typeof GRIFFON | typeof DEMONETTE) => TABLES.clotures.ouvrirLInvocation(g, banc.setState, { verbe: 'ouvrirLInvocation', casterId: 'h', op, opts: {} });
    chambre();
    subirL(GRIFFON);
    banc.setState({ enSceneDepuis: null });
    for (const op of [GRIFFON, DEMONETTE, DEMONETTE]) subirL(op);
    banc.setState({ enSceneDepuis: 1000 });
    parLaPartie((p) => p.relever());
    expect([renforts().map((c) => c.creatureId), attendus()]).toEqual([['demonette-de-slaanesh', 'demonette-de-slaanesh'], 2]);
  });

  it('le prêtre d’une compagnie de l’IA, à ses Revenus de Prière, subit la Colère : son appel attend ou se perd, le journal du joueur n’en dit rien', () => {
    enExploration('sigmar');
    const semaine = semaineCourante(g());
    const prieur = pretre('sigmar', { id: 'p', career: 'pretre', careerLevel: 1 });
    banc.setState((s) => ({
      gameTime: s.gameTime + joursParSemaine(CAT) * MINUTES_PER_DAY,
      compagnies: [...s.compagnies, { id: 'ia', label: 'Autre', reserve: [{ heros: prieur, lieu: null }], position: { lieu: lieuDeTest('ailleurs') }, pilotage: { profil: 'profil-de-test' as never, dernierTour: 0 }, travail: { semaine, depuis: { p: semaine } } }],
    }));
    const ecrites = capterLesEntrees(banc);
    lesDesA(5, 88, () => payerLeTravail(g, banc.setState));
    expect([g().battle, attendus('p')]).toEqual([null, 1]);
    const [{ op, opts }] = membreParId(g(), 'p')!.appelsEnAttente!;
    banc.setState((s) => ecrireActeur(s, 'p', (h) => ({ ...h, dead: true })));
    TABLES.clotures.ouvrirLInvocation(g, banc.setState, { verbe: 'ouvrirLInvocation', casterId: 'p', op, opts });
    expect(ecrites.map((e) => e.sorte)).toEqual(expect.arrayContaining(['fiasco', 'differe', 'consequencePerdue']));
    expect(g().journal.slice(-ecrites.length).map((e) => texteAuJournal(e, g())).filter((x) => x !== null)).toEqual([]);
  });

  it('le combat du groupe n’est pas celui du prêtre absent : son appel attend', () => {
    const absent = pretre('sigmar');
    bataille(combattant({ id: 'b', pos: { x: 3, y: 3 } }), combattant({ id: 'x', camp: 'ennemis', pos: { x: 9, y: 9 } }));
    banc.setState((s) => ({ compagnies: [...s.compagnies, { id: 'autre', label: 'Autre', reserve: [{ heros: absent, lieu: null }], position: null }] }));
    applySummon(g, banc.setState, absent, { ...DEMONETTE }, {});
    expect([g().battle!.combatants.map((c) => c.id), attendus()]).toEqual([['b', 'x'], 1]);
  });

  it('mort avant la scène, l’appel est perdu et le journal le dit', () => {
    enExploration('sigmar');
    banc.setState({ enSceneDepuis: null });
    appeler();
    vif().dead = true;
    entrer();
    expect([g().battle, attendus()]).toEqual([null, 0]);
    expect(g().journal.some((e) => e.sorte === 'consequencePerdue')).toBe(true);
  });
});

it('la mort par op d’un héros se tranche à sa fenêtre si un humain le tient ; d’une compagnie de l’IA, le moteur dépense son Destin, puis il meurt (LDB 17 l.29)', () => {
  const tuer = (id: string) => {
    applyOps(vifPartout(id), [{ op: 'kill' }], contexteDeMort());
    constaterLesMisesHorsDeCombat(g, banc.setState);
  };
  const vifPartout = (id: string) => membreParId(g(), id)!;
  const contexteDeMort = () => ({ idNeuf: g().forgerUnId, catalogue: CAT, auteurId: null, ...crochetsDeBlessure(g, banc.setState) });
  horsCombat(pretre('sigmar', { fate: 1 }));
  banc.setState((s) => ({ compagnies: [...s.compagnies, { id: 'ia', label: 'Autre', reserve: [{ heros: combattant({ id: 'x', fate: 1 }), lieu: null }], position: null, pilotage: { profil: 'profil-de-test' as never, dernierTour: 0 } }] }));
  tuer('x');
  expect([g().pendingFateSave, vifPartout('x').fate, !!vifPartout('x').dead]).toEqual([null, 0, false]);
  tuer('x');
  expect([g().pendingFateSave, vifPartout('x').dead]).toEqual([null, true]);
  tuer('h');
  expect([g().pendingFateSave?.heroId, vifPartout('h').fate, !!vifPartout('h').dead]).toEqual(['h', 1, false]);
});

it('chaque dieu à pénitences a un Serviteur ; un aspect a celui de son dieu (LDB 40 l.91 ; DSLF 005 l.3)', () => {
  const dieux = collectionDuCatalogue('gods', CAT).filter((d) => d.penitences);
  expect(dieux.length).toBeGreaterThan(10);
  expect(dieux.filter((d) => !serviteurDe(d.id, CAT)).map((d) => d.id)).toEqual([]);
  expect(serviteurDe('ranald-le-trompeur', CAT)).toBe(serviteurDe('ranald', CAT));
});

describe('121-125 : le Trait psychologique au choix (LDB 40 l.80)', () => {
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
    const e = pretre('sigmar', { id: 'e', camp: 'ennemis' });
    bataille(combattant({ id: 'h', pos: { x: 5, y: 5 } }), e);
    subirSansFenetre(123, 'e');
    expect(vif('e').psychTraits).toHaveLength(1);
  });
});

describe('151+ : le jugement dernier (LDB 40 l.86)', () => {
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
    constaterLesMisesHorsDeCombat(g, banc.setState);
    expect(g().pendingFateSave).toMatchObject({ heroId: 'h', source: 'immediate' });
    g().fenetreChoisir('destin', 'issue', 'survivre');
    expect([vif().dead ?? false, vif().fate, talents(), vif().skills.find((s) => s.id === 'priere')?.advances]).toEqual([false, 0, [], 0]);
  });
});

it('chaque rangée de la Colère porte ce qu’elle fait, en 4e et en 5e : ops, ops sur les cibles, ou Test (LDB 40 l.52-86 ; CRB 065 l.43-73)', () => {
  const rangees = [CAT, CAT_5E].flatMap((cat) => cat['miscast.json']!.find((t) => t.gravite === 'colere')!.entries);
  expect(new Set(rangees.map((r) => r.source!.book)).size).toBe(2);
  expect(rangees.filter((r) => !r.ops?.length && !r.targetOps?.length && !r.test).map((r) => r.id)).toEqual([]);
});

it('101-105 : l’Inconscient ne se retire pas avant une Blessure regagnée (LDB 40 l.76)', () => {
  horsCombat(pretre('sigmar'));
  subirSousPeche(103, 6);
  const porte = () => vif().conditions.some((c) => c.id === 'inconscient');
  const retirer = () => applyOps(vif(), [{ op: 'removeCondition', id: { id: 'inconscient' }, value: 1 }], { idNeuf: idsDeTest, catalogue: CAT, auteurId: null });
  expect([vif().wounds.current, porte()]).toEqual([0, true]);
  retirer();
  expect(porte()).toBe(true);
  poserLesBlessures(vif(), { ...vif().wounds, current: 1 });
  retirer();
  expect(porte()).toBe(false);
});

describe('la Colère de la 5e (CRB 065 l.60, l.67)', () => {
  beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT_5E }); });
  it('88 : un seul démon', () => {
    bataille(pretre('sigmar'), combattant({ id: 'e', camp: 'ennemis', pos: { x: 30, y: 30 } }));
    subir(88);
    expect(renforts()).toHaveLength(1);
  });
  it('121-125 : le prochain regain de Chance ne rend qu’un point', () => {
    horsCombat(pretre('sigmar', { fate: 3, fortune: 0 }));
    subirSousPeche(123, 6);
    expect(vif().psychTraits ?? []).toEqual([]);
    expect(vif().activeEffects?.map((e) => e.regainDeFortune)).toEqual([{ plafond: 1, jusqua: 'prochainRegain' }]);
  });
});
