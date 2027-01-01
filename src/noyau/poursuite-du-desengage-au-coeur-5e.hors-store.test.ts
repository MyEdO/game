/**
 * Le Désengagement et ses deux Talents aux deux cœurs, sur des fiches de fixture : le Move de plus loin de l'adversaire
 * (CRB 021 l.278) et la poursuite de qui se Désengage, à la fin de son Tour (CRB 021 l.510 ; CRB 035 l.43-57). #7376
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { remplacerLesEntrees, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { composer, livreAugmente, type Catalogue, type Composition } from '../data/schemas/catalogue/catalogue';
import { resetCadence, setCadence } from '../engine/cadence';
import { chebyshev } from '../engine/grid';
import { hasCondition } from '../engine/conditions';
import { poserLEtat } from '../engine/poseDesEtats';
import { blessuresDeBase, blessuresSurLeProfil, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { elanFixe } from '../engine/elan.testkit';
import type { Coeur } from '../engine/modeleDeProgression';
import type { Combatant, Weapon } from '../engine/types';
import { offresDeLActif } from './verbesDeLaBarre';
import { JEU_DE_TEST_5E, ouvrirLeBanc, type Banc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { estEncerclee } from './combat/surnombre';
import { advanceTurn } from './combat/passageDuTour';
import { runEnemyAI } from './combat/tourDeLIA';
import { buildAiInput } from './combat/vueIA';
import { completeFlee } from './combat/finDeCombat';
import { computeMoveReach } from './combat/deplacement';
import { mountUp, mouvementDuTour, movementRemaining, refusDuMouvement, testDuCavalier } from './mount';
import { siegeDe } from './sieges';
import { esquiver, prendreLaVoie } from './rompreLeContact.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { COND } from '../engine/etatsNommes';
import { emptyScene } from './monde/sceneNeuve';
import { testDeRegle } from '../engine/reglesChiffrees';
import { placeCombatant } from './monde/spawn';

const QUAND_5E = { when: { coeur: '5e' }, source: sourceDuCoeur('5e') } as const;
const FUYARD = 'fuyard-de-fixture';
const TENACE = 'tenace-de-fixture';
const COUVREUR = 'couvreur-de-fixture';
const talent = (id: string, combat: object) => ({ id, type: 'talents', label: id, desc: 'Texte.', source: sourceDuCoeur('4e'), max: 1, variants: [{ ...QUAND_5E, combat }] });
/** Des fiches de fixture, de forme libre. */
const fiches = (...f: ({ id: string } & Record<string, unknown>)[]) => f;
const LIVRE = {
  ...BIBLIOTHEQUE,
  ...remplacerLesEntrees(BIBLIOTHEQUE, 'regles', fiches({
    id: 'desengagement', type: 'regles', label: 'Désengagement de fixture', desc: '', source: sourceDuCoeur('4e'),
    variants: [{ ...QUAND_5E, rangees: [{ id: 'en-surnombre', label: 'En surnombre', sens: 'desavantage', famille: 'circonstance' }],
      tests: [{ id: 'poursuivre', label: 'Poursuite de fixture', source: sourceDuCoeur('5e'), test: { skill: { id: 'athletisme' }, difficulty: 'intermediaire' } }] }],
  })),
  ...livreAugmente(BIBLIOTHEQUE, { 'talents.json': fiches(talent(FUYARD, { moveDeFuite: true }), talent(TENACE, { poursuitQuiSeDesengage: true }), talent(COUVREUR, { couvreLeDesengagement: true })) }),
};
const catalogue = (coeur: Coeur, regles: Composition['regles'] = {}): Catalogue =>
  composer(LIVRE, coeur === '5e' ? { ...JEU_DE_TEST_5E.composition, regles: { ...JEU_DE_TEST_5E.composition.regles, ...regles } } : { regles });
const CATALOGUES: Record<Coeur, Catalogue> = { '4e': catalogue('4e'), '5e': catalogue('5e') };

const CHARS = { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 40, endurance: 30, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
const EPEE = { uid: 'epee', label: 'Épée', type: 'melee', damage: { plusBF: false, flat: 4 }, qualities: [] } as unknown as Weapon;
const ARC = { uid: 'arc', label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 4 }, range: 100, qualities: [] } as unknown as Weapon;
const C = (camp: 'groupe' | 'ennemis', id: string, x: number, y: number, over: object = {}): Combatant => (blessuresSurLeProfil({
  id, name: id, label: id, camp, ...(camp === 'groupe' ? {} : { porteurDeFiche: FICHE_DE_TEST }), pos: { x, y }, movement: 4, characteristics: CHARS,
  weapons: [EPEE], conditions: [], skills: [], talents: [], wounds: blessuresDeBase(20), advantage: elanFixe(0), engagedWith: [], psychState: [], ...over,
}) as unknown as Combatant);
const avec = (...ids: string[]) => ({ talents: ids.map((talentId) => ({ talentId, times: 1 })) });
const contre = (...ids: string[]) => ({ engagedWith: ids });

interface Champ { banc: Banc; cat: Catalogue; b: () => NonNullable<ReturnType<Banc['getState']>['battle']>; ici: (id: string) => Combatant }
/** Un combat ouvert au tour du premier de `combattants`, à 2 m par case : 8 cases de Mouvement au 5e, 4 au 4e. */
function champ(combattants: Combatant[], cat: Catalogue = CATALOGUES['5e']): Champ {
  const banc = ouvrirLeBanc({ catalogue: cat });
  banc.setState({ mode: 'battle', scene: emptyScene('champ', 60, 21), party: [], pendingCascade: null,
    battle: { combatants: combattants, order: combattants.filter((c) => !c.riderId).map((c) => c.id), turn: 0, round: 1, log: [], over: null, action: null, selectedSpellId: null, reachable: new Map(), acted: false, movementUsed: 0, movedPreAction: false } as never });
  const b = () => banc.getState().battle!;
  return { banc, cat, b, ici: (id) => b().combatants.find((c) => c.id === id)! };
}
afterEach(() => { vi.restoreAllMocks(); });
const marcher = ({ banc }: Champ, x: number, y = 10): void => banc.getState().cliquerLaCase({ x, y }, undefined, { confirm: true });
/** Quitte le contact par le Momentum. */
function parMomentum({ banc }: Champ): void {
  banc.getState().rompreLEngagement();
  prendreLaVoie(banc.getState, 'sacrifier');
}
/** Quitte le contact par l'Esquive, dont l'issue est posée. */
function parEsquive({ banc }: Champ, issue: 'gagne' | 'perdu'): void {
  banc.getState().rompreLEngagement();
  esquiver(banc.getState, banc.setState, issue);
}
const zone = (c: Champ): number => Math.max(0, ...c.b().reachable.values());

describe('Le Move de plus de qui se Désengage (CRB 021 l.278)', () => {
  const face = (over: object = {}, cat?: Catalogue): Champ => champ([C('groupe', 'h', 20, 10, { ...avec(FUYARD), ...contre('e'), advantage: elanFixe(1), ...over }), C('ennemis', 'e', 19, 10, contre('h'))], cat);

  it.each([['le Momentum', false], ['l’Esquive', true]] as const)('versé par %s, à part du Mouvement ; il se dépense en premier, et l’Action reste comme elle est', (_nom, esquive) => {
    const c = face();
    if (esquive) parEsquive(c, 'gagne'); else parMomentum(c);
    expect(c.b().moveDeFuite).toEqual({ corps: 'h', total: 8, reste: 8, devant: 'e' });
    expect(zone(c), 'deux Moves').toBe(16);
    marcher(c, 24);
    expect(c.b()).toMatchObject({ movementUsed: 0, moveDeFuite: { reste: 4 }, acted: esquive });
    expect(mouvementDuTour(c.b(), c.ici('h'), 2, c.cat)).toEqual({ restant: 12, total: 16 });
  });

  it('il ne rapproche pas de l’adversaire : l’aperçu, le refus et la dépense le disent', () => {
    const c = face();
    parMomentum(c);
    marcher(c, 30);
    expect(c.b(), 'témoin').toMatchObject({ movementUsed: 2, moveDeFuite: { reste: 0 } });
    const d = face();
    parMomentum(d);
    marcher(d, 24);
    const reach = computeMoveReach(d.banc.getState as never);
    expect([reach.has('36,10'), reach.has('37,10'), reach.has('15,11')], 'loin : 12 cases ; vers lui : 8').toEqual([true, false, false]);
    marcher(d, 15, 11);
    expect(d.ici('h').pos, 'refusé').toMatchObject({ x: 24 });
    marcher(d, 22);
    expect(d.b(), 'un pas vers lui prend le Mouvement du Tour').toMatchObject({ movementUsed: 2, moveDeFuite: { reste: 4 } });
  });

  it('un allié qui couvre la retraite le verse aussi', () => {
    const c = champ([C('groupe', 'h', 20, 10, { ...avec(FUYARD), ...contre('e') }), C('ennemis', 'e', 19, 10, contre('h', 'k')), C('groupe', 'k', 18, 10, { ...avec(COUVREUR), ...contre('e') })]);
    c.banc.getState().rompreLEngagement();
    expect(c.b().moveDeFuite).toMatchObject({ reste: 8, devant: 'e' });
  });

  it.each([
    ['sans le Talent', () => { const c = face({ talents: [] }); parMomentum(c); return c; }, 8],
    ['au cœur 4e', () => { const c = face({}, CATALOGUES['4e']); parMomentum(c); return c; }, 4],
    ['l’Esquive ratée', () => { const c = face(); parEsquive(c, 'perdu'); return c; }, 0],
    ['la Fuite, qui n’est pas un Désengagement', () => { const c = face(); completeFlee(c.banc.getState, c.banc.setState as never, 'h', 'e', 0); return c; }, 8],
    ['un lien d’Engagement périmé', () => { const c = face(); poserLEtat(c.ici('e'), 'inconscient', 1, c.cat, { auteur: null }); c.banc.getState().rompreLEngagement(); return c; }, 0],
  ] as const)('%s : rien', (_nom, jouer, cases) => {
    const c = jouer();
    expect(c.b().moveDeFuite ?? null).toBeNull();
    expect(zone(c)).toBe(cases);
  });

  it('le départ du plus grand n’est pas un Désengagement : ni Move de plus, ni adversaire quitté', () => {
    const c = face({ size: 'enorme' });
    c.banc.getState().rompreLEngagement();
    expect(c.ici('h').engagedWith, 'témoin : parti').toEqual([]);
    expect([c.b().moveDeFuite ?? null, c.b().quittes?.length ?? 0]).toEqual([null, 0]);
  });

  it('un déplacement sur le seul Move de plus s’annule, par la même porte que l’offre', () => {
    const c = face();
    parMomentum(c);
    const annulable = () => { const s = c.banc.getState(); return offresDeLActif({ scene: s.scene, active: c.ici('h'), battle: s.battle!, netMode: s.net.mode, gameTime: s.gameTime, state: s }).find((o) => o.actionId === 'annulation-deplacement')?.gate.ok; };
    marcher(c, 24);
    const offerte = annulable();
    c.banc.getState().annulerLeDeplacement();
    expect(c.ici('h').pos).toMatchObject({ x: 20 });
    expect(c.b()).toMatchObject({ movementUsed: 0, moveDeFuite: { reste: 8 } });
    expect(offerte).toBe(true);
  });

  it('marcher, puis se Désengager par l’Esquive : le Move de plus reste seul ouvert ; sans le Talent, rien', () => {
    for (const [over, cases] of [[{}, 8], [{ talents: [] }, 0]] as const) {
      const c = face(over);
      c.banc.setState({ battle: { ...c.b(), movementUsed: 3, movedPreAction: true } });
      parEsquive(c, 'gagne');
      expect(zone(c)).toBe(cases);
      expect(refusDuMouvement(c.b(), c.ici('h'), 2, c.cat)).toBe(cases ? null : 'mouvementEntrelace');
    }
  });

  it('en selle, il est au corps qui porte ; il s’éteint au Tour suivant', () => {
    const h = C('groupe', 'h', 20, 10, { ...avec(FUYARD), ...contre('e'), advantage: elanFixe(1) });
    const cheval = C('groupe', 'cheval', 20, 10, { movement: 8, mountable: true });
    mountUp(h, cheval, []);
    const c = champ([h, cheval, C('ennemis', 'e', 19, 10, contre('h'))]);
    parMomentum(c);
    expect(c.b().moveDeFuite).toMatchObject({ corps: 'cheval', total: 16 });
    expect(movementRemaining(c.b(), { ...c.ici('h'), mountId: undefined }, 2, c.cat, true), 'pas au cavalier démonté').toBe(8);
    advanceTurn(c.banc.getState, c.banc.setState);
    expect(c.b().moveDeFuite ?? null).toBeNull();
  });

  it('l’IA pèse le Move de plus avant de quitter le contact', () => {
    const portee = (over: object) => {
      const c = champ([C('ennemis', 'e', 20, 10, { ...contre('h'), advantage: elanFixe(1), weapons: [ARC], ...over }), C('groupe', 'h', 19, 10, contre('e'))]);
      const { zonePosee } = buildAiInput(c.ici('e'), c.banc.getState as never);
      return zonePosee && Math.max(...zonePosee.values());
    };
    expect([portee(avec(FUYARD)), portee({})]).toEqual([16, undefined]);
  });
});

describe('La poursuite de qui se Désengage (CRB 021 l.510)', () => {
  /** Le parti `p`, avec le Momentum, Engagé par deux porteurs `a` et `z` du camp adverse ; `suivant` clôt l'ordre. */
  function melee(camp: 'groupe' | 'ennemis', over: { p?: object; a?: object; z?: object } = {}, cat?: Catalogue): Champ {
    const adverse = camp === 'groupe' ? 'ennemis' : 'groupe';
    return champ([
      C(camp, 'p', 20, 10, { ...contre('a', 'z'), advantage: elanFixe(1), ...over.p }),
      C(adverse, 'a', 19, 9, { ...avec(TENACE), ...contre('p'), ...over.a }),
      C(adverse, 'z', 19, 11, { ...avec(TENACE), ...contre('p'), ...over.z }),
    ], cat);
  }
  /** Compte les Tours qui s'ouvrent pendant `jouer`, sans que l'horloge ne joue celui d'une IA. */
  function tours(c: Champ, jouer: () => void): number {
    let n = 0;
    const fin = c.banc.subscribe((s, avant) => { if (s.battle && avant.battle && (s.battle.turn !== avant.battle.turn || s.battle.round !== avant.battle.round)) n += 1; });
    try { jouer(); } finally { fin(); }
    return n;
  }
  const ecart = (c: Champ, id: string): number => chebyshev(c.ici(id).pos!, c.ici('p').pos!);
  const etape = (c: Champ) => { const pc = c.banc.getState().pendingCascade; return pc?.participants[pc.cursor]; };
  const partir = (c: Champ, x = 27): void => { parMomentum(c); marcher(c, x); };

  it.each([['réussi', 1, 1], ['raté', 100, 8]] as const)('deux porteurs tenus par l’IA, Test %s : un seul Tour s’ouvre', (_nom, de, reste) => {
    const c = melee('groupe');
    partir(c);
    imposerLesD100(de, de);
    expect(tours(c, () => advanceTurn(c.banc.getState, c.banc.setState))).toBe(1);
    expect([ecart(c, 'a'), ecart(c, 'z')]).toEqual([reste, reste]);
    expect(c.b()).toMatchObject({ turn: 1, movementUsed: 0 });
    expect(c.b().log.filter((l) => l.entree.sorte === 'geste' && l.entree.geste.verbe === 'poursuivre')).toHaveLength(de === 1 ? 2 : 0);
  });

  it('dans l’eau, la poursuite se teste à la Natation et se nage, deux cases du Mouvement pour une (CRB 032 l.47)', () => {
    const nage = { skills: [{ id: 'natation', characteristic: 'force', advances: 10 }] };
    const c = melee('groupe', { p: { movement: 8, ...nage }, a: nage });
    const riviere = emptyScene('riviere', 60, 21);
    riviere.layers[0].tiles = riviere.layers[0].tiles.map(() => 'eau');
    c.banc.setState({ scene: riviere });
    for (const x of c.b().combatants) placeCombatant(x, riviere, x.pos!, c.cat);
    partir(c, 28);
    expect(c.ici('p').pos, 'huit cases nagées').toMatchObject({ x: 28 });
    imposerLesD100(1);
    advanceTurn(c.banc.getState, c.banc.setState);
    expect(c.ici('a').pos, 'quatre des huit cases de son Mouvement').toMatchObject({ x: 23 });
    expect(testDuCavalier(c.b(), c.ici('a'), testDeRegle('desengagement', 'poursuivre', c.cat), c.cat).skill?.id).toBe('natation');
  });

  it('deux porteurs tenus par des sièges après le Tour d’une IA : chacun choisit, l’un poursuit, l’autre reste, et un seul Tour s’ouvre', () => {
    const c = melee('ennemis', { p: { weapons: [ARC], ...contre('a', 'z') } });
    c.b().acted = true;
    runEnemyAI(c.banc.getState as never, c.banc.setState as never, 'p');
    imposerLesD100(1);
    expect(tours(c, () => {
      c.banc.jusquA((s) => !!s.pendingCascade || s.battle!.turn !== 0);
      expect(c.ici('p').pos!.x, 'témoin : l’IA est partie').not.toBe(20);
      expect(etape(c), 'le choix est au porteur').toMatchObject({ kind: 'poursuivreLeDesengage', actorId: 'a', defaultChoice: 'rester' });
      expect(c.b().turn, 'le Tour attend').toBe(0);
      const avant = ecart(c, 'a');
      avanceEtapeCascade(c.banc.getState, undefined, () => 'poursuivre');
      expect(etape(c), 'son Test suit, à son siège').toMatchObject({ kind: 'testDePoursuiteDuDesengage', actorId: 'a', teste: { skill: { id: 'athletisme' } }, difficulty: 'intermediaire' });
      avanceEtapeCascade(c.banc.getState);
      expect(ecart(c, 'a')).toBeLessThan(avant);
      expect(etape(c)).toMatchObject({ kind: 'poursuivreLeDesengage', actorId: 'z' });
      avanceEtapeCascade(c.banc.getState, undefined, () => 'rester');
      draineCascade(c.banc.getState);
    })).toBe(1);
    expect(c.ici('z').pos, 'resté').toMatchObject({ x: 19, y: 11 });
  });

  /** `p` tenu par l'IA est parti à 7 cases, et finit son Tour. */
  function finDuTourDeP(over: { p?: object; a?: object; z?: object } = {}, cat?: Catalogue, avant: (c: Champ) => void = () => {}): Champ {
    const c = melee('ennemis', over, cat);
    c.b().quittes = ['a', 'z'];
    for (const id of ['p', 'a', 'z']) c.ici(id).engagedWith = (c.ici(id).engagedWith ?? []).filter((x) => x === 'tiers');
    c.ici('p').pos = { x: 27, y: 10 };
    avant(c);
    advanceTurn(c.banc.getState, c.banc.setState);
    return c;
  }
  const offertes = (c: Champ) => (c.banc.getState().pendingCascade?.participants ?? []).filter((e) => e.kind === 'poursuivreLeDesengage').map((e) => e.actorId);

  /** MUTATION : `surfaceDuChoix` égal à `surfaceOf` (`noyau/rollSeam.ts`) — rouge en Rapide. */
  it.each([['rapide', ['a', 'z']], ['auto', []]] as const)('cadence %s : la poursuite s’offre à %j (#7854)', (cadence, attendus) => {
    const c = finDuTourDeP({}, undefined, () => { setCadence(cadence); imposerLesD100(100, 100); });
    expect([offertes(c), c.banc.getState().pendingCascade?.participants[0].chosen]).toEqual([attendus, undefined]);
    resetCadence();
  });

  it('le Test réussi le dégage de tous les autres, et prend un Mouvement hors de son propre Tour', () => {
    const c = finDuTourDeP({ a: { engagedWith: ['p', 'tiers'] } }, undefined, (x) => {
      x.b().combatants.push(C('ennemis', 'tiers', 18, 9, contre('a')));
    });
    imposerLesD100(1);
    avanceEtapeCascade(c.banc.getState, undefined, () => 'poursuivre');
    avanceEtapeCascade(c.banc.getState);
    expect([c.ici('a').engagedWith, c.ici('tiers').engagedWith]).toEqual([[], []]);
    expect(ecart(c, 'a')).toBe(1);
    expect(c.b().movementUsed).toBe(0);
  });

  it('Encerclé, le porteur poursuit : le Désengagement libre du Talent passe avant l’interdit général (CRB 035 l.49)', () => {
    const autour = [[18, 9], [18, 8], [19, 8], [20, 8], [18, 10]];
    const c = finDuTourDeP({ a: { engagedWith: ['tiers', ...autour.map((_, i) => `t${i}`)] } }, undefined, (x) => {
      x.b().combatants.push(...autour.map(([cx, cy], i) => C('ennemis', `t${i}`, cx, cy, contre('a'))));
      x.ici('a').engagedWith = autour.map((_, i) => `t${i}`);
      expect(estEncerclee(x.banc.getState().scene, x.b().combatants, x.ici('a'), x.cat), 'témoin').toBe(true);
    });
    expect(offertes(c)).toContain('a');
  });

  it('chaque choix est au siège de son porteur', () => {
    const c = finDuTourDeP({}, undefined, (x) => x.banc.setState((s) => ({ net: { ...s.net, mode: 'hote', mySeat: 0, ownership: { a: 0, z: 1 }, slots: [0, 1, 0, 0], seatNames: { 0: 'Hôte', 1: 'Invité' } } }) as never));
    expect(offertes(c)).toEqual(['a', 'z']);
    expect(offertes(c).map((id) => siegeDe(c.banc.getState(), id))).toEqual([0, 1]);
  });

  it('un porteur en selle teste Chevaucher', () => {
    const c = finDuTourDeP({ z: { talents: [] } }, undefined, (x) => {
      const cheval = C('groupe', 'cheval', 19, 9, { movement: 8, mountable: true });
      x.b().combatants.push(cheval);
      mountUp(x.ici('a'), cheval, []);
    });
    avanceEtapeCascade(c.banc.getState, undefined, () => 'poursuivre');
    expect(etape(c)).toMatchObject({ kind: 'testDePoursuiteDuDesengage', teste: { skill: { id: 'chevaucher' } } });
  });

  it.each([
    ['témoin : les deux', {}, undefined, undefined, ['a', 'z']],
    ['sans le Talent', { a: { talents: [] } }, undefined, undefined, ['z']],
    ['au cœur 4e', {}, CATALOGUES['4e'], undefined, []],
    ['le porteur hors de combat', {}, undefined, (c: Champ) => { poserLEtat(c.ici('a'), 'inconscient', 1, c.cat, { auteur: null }); }, ['z']],
    ['le porteur sans Mouvement', { a: { movement: 0 } }, undefined, undefined, ['z']],
    ['le porteur Brisé', {}, undefined, (c: Champ) => { poserLEtat(c.ici('a'), COND.brise, 1, c.cat); }, ['z']],
    ['le parti hors de combat', {}, undefined, (c: Champ) => { poserLEtat(c.ici('p'), 'inconscient', 1, c.cat, { auteur: null }); }, []],
    ['le parti resté au contact de l’un', {}, undefined, (c: Champ) => { c.ici('p').pos = { x: 20, y: 9 }; }, ['z']],
  ] as const)('%s', (_nom, over, cat, avant, attendu) => {
    const c = finDuTourDeP(over, cat, avant);
    expect(offertes(c)).toEqual(attendu);
    expect(c.b().quittes, 'consommé').toBeUndefined();
  });

  it('le Test de perte de sang du parti et les choix tiennent dans une séquence ; mort de lui, plus de poursuite, et un seul Tour s’ouvre', () => {
    const c = melee('groupe', {}, catalogue('5e', { 'combat-aa-blessures': 'aa' }));
    c.b().combatants.push(C('groupe', 'k', 50, 10));
    c.banc.setState((s) => ({ net: { ...s.net, gmSeat: 0 } }));
    partir(c);
    poserLesBlessures(c.ici('p'), { ...c.ici('p').wounds, current: 0 });
    poserLEtat(c.ici('p'), COND.hemorragique, 1, c.cat, { auteur: null });
    expect(tours(c, () => {
      advanceTurn(c.banc.getState, c.banc.setState);
      expect(c.banc.getState().pendingCascade?.participants.map((e) => e.kind)).toEqual(['hemorragieInconscient', 'poursuivreLeDesengage', 'poursuivreLeDesengage']);
      draineCascade(c.banc.getState, 30, (e) => (e.kind === 'hemorragieInconscient' ? 100 : 1), (e) => (e.kind === 'poursuivreLeDesengage' ? 'poursuivre' : undefined));
    })).toBe(1);
    expect(hasCondition(c.ici('p'), 'inconscient'), 'témoin').toBe(true);
    expect(ecart(c, 'a'), 'sans objet').toBe(8);
  });
});
