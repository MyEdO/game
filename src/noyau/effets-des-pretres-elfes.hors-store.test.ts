import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { SpellData } from '../data';
import { composer } from '../data/schemas/catalogue/catalogue';
import { livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { EntreeVivante } from '../data/schemas/datasets';
import { withBourseMoney } from '../engine/bourse';
import { createHero } from '../engine/character';
import { campaignStart } from '../engine/clock';
import { blessuresDeBase, combattantDeTest, type SurchargeDeCombattant } from '../engine/combattantDeTest.testkit';
import { setDesFixes } from '../engine/fixedDie';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { avecLesProfils } from '../engine/profilsDeVoyageDeTest.testkit';
import type { Combatant } from '../engine/types';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { carteDeMer } from './carteDeMer.testkit';
import { draineEtapes } from './cascade.testkit';
import { runFlow } from './effets/effets';
import { castCommitZone } from './combat/lancement';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { applyZoneCrossings } from './combatPlacement';
import { avecLaPosition } from './compagnies';
import { fenetreDeDetermination, refusDeDepenserLaDetermination } from './determinationDuJet';
import type { BattleState } from './etatDeBataille';
import { expertDeTest, outiller, pratiquer, tirerSansEffet, activiteOuverte, idDeLActivite } from './interlude.testkit';
import { emptyNarratif } from './monde/campaignNarratif';
import { casesBarrees } from './monde/zones';
import { AILLEURS, CLAN, FORGE, monter, PATRON, VILLE } from './personnel.testkit';
import { buildSeaPlan } from './voyageEnMer/traversee';
import { runSeaDay } from './voyageEnMer/journee';
import { poserLesSorts, sortDeTest } from './sortDeTest.testkit';
import { documentDeProjet, parseProject } from './documentDeProjet';
import { type WorldMap } from './worldMap';
import { idDuTest, testOuvert } from './testDeScene.testkit';
import { jeterAuRound, testEtendu } from './testEtendu.testkit';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { emptyScene } from './monde/sceneNeuve';

const surLaCible = (...ops: object[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops } });
const duLanceur = (...ops: object[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'caster', ops } });
const commun = { cn: 2, range: { kind: 'distance', value: 40, unite: 'm' }, duration: { kind: 'rounds', value: 3 } };
const dansUnDisque = { target: { kind: 'area', span: 'radius', metres: 4 } };
const sort = (nom: string, champs: object) => sortDeTest(nom, { ...commun, ...champs } as unknown as Partial<SpellData>);

const prochain = (dr: unknown, champs: object = {}) => ({ op: 'reussiteDOffice', skills: ['savoir', 'langue'], prochainTest: { dr, sauf: [{ id: 'langue', spec: 'magick' }], ...champs } });
const BRUME = sort('brume', { ...dansUnDisque, effects: surLaCible({ op: 'effetDurable', effet: 'brumes-tournoyantes', dansLAire: true, passive: [{ op: 'incomingAttackMod', mode: 'distance', amount: -20 }] }) });
const MEMOIRE = sort('memoire', { target: { kind: 'self' }, effects: surLaCible(prochain({ dr: true })) });
const errante = (nombre?: number) => duLanceur({ op: 'zone', shape: 'disc', vortex: { mouvements: { id: 'vdm-mouvements-du-vortex' }, auPoint: true, ...(nombre ? { count: nombre } : {}) } });
const ESPRITS = sort('esprits', { ...dansUnDisque, effects: errante(), surincantation: [{ options: [2, 3].map((n) => ({ id: `esprits-${n}`, label: `Esprits ${n}`, dr: n, remplace: true, effects: errante(n) })) }] });
const PURETE = sort('purete', { ...dansUnDisque, duration: { kind: 'clock', value: 10, unite: 'minutes' }, effects: duLanceur({
  op: 'zone', shape: 'disc', barriere: { when: { kind: 'has', who: 'target', what: 'group', ref: { id: 'demon' } } },
  onCross: surLaCible({ op: 'wounds', amount: { times: { of: { surLaCible: { mutations: true } }, facteur: 6 } }, onlyGroups: ['mutants'], ignoreTB: true, ignoreAP: true, enDegats: true }),
}) });
const DARDS = sort('dards', { target: { kind: 'count', n: 1 }, effects: surLaCible({ op: 'condition', id: { id: 'sonne' }, value: 1 }) });
const SORTS = [BRUME, MEMOIRE, ESPRITS, PURETE, DARDS];
poserLesSorts(...SORTS);

const lanceur = (champs: SurchargeDeCombattant = {}) => combattantDeTest({
  id: 'lanceur', label: 'Lanceur', camp: 'groupe', pos: { x: 6, y: 6 }, wounds: blessuresDeBase(60), characteristics: { intelligence: 50, sociabilite: 50, 'force-mentale': 40 },
  skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 35 }, { id: 'langue', spec: 'eltharin', characteristic: 'intelligence', advances: 5 }, { id: 'savoir', spec: 'histoire', characteristic: 'intelligence', advances: 5 }],
  spells: SORTS.map((s) => s.id), ...champs,
});
const pion = (id: string, x: number, champs: SurchargeDeCombattant = {}) => combattantDeTest({ id, label: id, camp: 'ennemis', pos: { x, y: 6 }, wounds: blessuresDeBase(60), ...champs });
const porter = (c: Combatant, ...ops: object[]): Combatant => { applyOps(c, ops as GameOp[], { auteurId: null, idNeuf: idsDeTest, label: 'Fixture' }); return c; };

function combattre(...combatants: Combatant[]) {
  const order = combatants.map((c) => c.id);
  const battle: BattleState = {
    combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null,
    reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  };
  const banc = ouvrirLeBanc({ cadence: 'manuel', desFixes: true });
  banc.setState({ mode: 'battle', scene: { ...emptyScene('pretres-elfes'), metresPerTile: 2 }, battle, party: combatants.filter((c) => c.camp === 'groupe'), net: { ...banc.getState().net, gmSeat: 0 } });
  const acteur = (id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;
  /** `id` va en `x` et y traverse les zones. */
  const aller = (id: string, x: number) => { const c = acteur(id), depart = c.pos!; c.pos = { x, y: 6 }; applyZoneCrossings(banc.getState, banc.setState, c, depart, [c.pos]); };
  return { banc, acteur, aller };
}
/** Le lanceur incante `s` autour de sa case, avec les options `options`. */
function repandre(banc: Banc, s: EntreeVivante<SpellData>, options: string[] = []) {
  banc.getState().incanterLeSort('lanceur', s.id);
  cliquerSurLeCombattant(banc.getState, 'lanceur', { confirm: true });
  jeterLIncantation(banc.getState());
  banc.getState().jetImposerLeResultat('cascade', 13, idDeLIncantation(banc.getState()));
  if (options.length) banc.getState().jetRegler('cascade', 'optionsDeSurincantation', options.map((o) => `spells:${s.id}:${o}`), idDeLIncantation(banc.getState()));
  castCommitZone(banc.getState, banc.setState, { x: 6, y: 6 });
  banc.getState().jetValider('cascade');
  draineEtapes(banc.getState, 60);
}

it('la protection d’une aire tombe pour qui la quitte, et reste à qui y bouge (HEPG 46 l.243)', () => {
  const { banc, acteur, aller } = combattre(lanceur(), pion('pres', 7), pion('loin', 14));
  repandre(banc, BRUME);
  const porte = (id: string) => !!acteur(id).activeEffects?.some((e) => e.effectId === 'brumes-tournoyantes');
  expect([porte('pres'), porte('loin')]).toEqual([true, false]);
  aller('pres', 5);
  expect(porte('pres')).toBe(true);
  aller('pres', 12);
  expect([porte('pres'), porte('lanceur')]).toEqual([false, true]);
  aller('pres', 6);
  expect(porte('pres')).toBe(false);
});

describe('Réussite acquise au prochain Test (HEPG 47 l.175, l.181)', () => {
  const ouvrir = (...ops: object[]) => ouvrirLeBanc({ desFixes: true, etat: { party: [porter(lanceur(), ...ops)] } });
  /** Joue le Test de `skill` ; rend sa réussite et son DR. */
  function tester(banc: Banc, skill: object) {
    const get = banc.getState;
    runFlow(get, banc.setState, { kind: 'test', test: { skill, difficulty: 'intermediaire' }, reussite: { kind: 'sequence', etapes: [] }, echec: { kind: 'sequence', etapes: [] } } as never, 'Test', { heroId: 'lanceur' });
    get().jetLancer('cascade', idDuTest(get()));
    const { success, sl } = testOuvert(get())!;
    banc.setState({ pendingCascade: null });
    return { success, sl };
  }
  const SAVOIR = { id: 'savoir', spec: 'histoire' };
  const reste = (banc: Banc) => banc.getState().party[0].activeEffects?.length ?? 0;

  it('le Sort la donne aux DR de son incantation, pour un seul Test', () => {
    const banc = ouvrir();
    banc.getState().incanterLeSort('lanceur', MEMOIRE.id, 'lanceur');
    jeterLIncantation(banc.getState());
    banc.getState().jetImposerLeResultat('cascade', 13, idDeLIncantation(banc.getState()));
    const { sl } = incantationEnCours(banc.getState())!.result!;
    banc.getState().jetValider('cascade');
    draineEtapes(banc.getState, 40);
    expect(reste(banc)).toBe(1);
    expect(tester(banc, SAVOIR)).toMatchObject({ success: true, sl });
    expect(reste(banc)).toBe(0);
  });

  it('un Test qu’elle ne couvre pas la laisse entière', () => {
    const banc = ouvrir(prochain(9));
    expect(tester(banc, { id: 'langue', spec: 'magick' }).sl).not.toBe(9);
    expect(reste(banc)).toBe(1);
    expect(tester(banc, { id: 'langue', spec: 'eltharin' })).toMatchObject({ success: true, sl: 9 });
    expect(tester(banc, SAVOIR).sl).not.toBe(9);
  });

  it.each([['admise', { ouContexte: 'incantation' }, true], ['refusée', {}, false]] as const)('à l’incantation, %s', (_nom, champs, prise) => {
    const banc = ouvrir(prochain(9, champs));
    banc.getState().incanterLeSort('lanceur', DARDS.id, 'lanceur');
    jeterLIncantation(banc.getState());
    expect([incantationEnCours(banc.getState())!.result!.sl === 9, reste(banc)]).toEqual([prise, prise ? 0 : 1]);
  });
});

it('la zone frappe six fois ses mutations qui la traverse, ni Bonus ni Armure n’y font, arrête le Démon, et dure ses dix minutes (HEPG 47 l.212)', () => {
  const mutant = (id: string, n: number) => pion(id, 14, { characteristics: { endurance: 50 }, armour: { corps: 5 }, mutations: Array.from({ length: n }, (_, i) => ({ id: `mutation-${i}`, uid: `m${i}`, label: 'Mutation', kind: 'physique' })) } as unknown as SurchargeDeCombattant);
  const { banc, acteur, aller } = combattre(lanceur(), mutant('double', 2), mutant('simple', 1), pion('sain', 14));
  repandre(banc, PURETE);
  const pertes = ['double', 'simple', 'sain'].map((id) => { aller(id, 7); return 60 - acteur(id).wounds.current; });
  expect(pertes).toEqual([12, 6, 0]);
  const { zones } = banc.getState().battle!;
  const arretees = (groups: string[]) => casesBarrees(zones, pion('entrant', 14, { groups } as SurchargeDeCombattant), banc.getState().battle!.combatants, banc.getState().scene, banc.getState().catalogue).length;
  expect([arretees(['demon']) > 0, arretees([])]).toEqual([true, 0]);
  expect(zones!.map((z) => z.duration)).toEqual([{ scale: 'clock', until: banc.getState().gameTime + 10 }]);
});

it('chaque option remplace la zone du Sort par la sienne, plus nombreuse (HEPG 46 l.133)', () => {
  const zones = (...options: string[]) => {
    const { banc } = combattre(lanceur(), pion('loin', 18));
    repandre(banc, ESPRITS, options);
    return banc.getState().battle!.zones?.length;
  };
  expect([zones(), zones('esprits-2'), zones('esprits-3')]).toEqual([1, 2, 3]);
});

describe('Dés de météo décalés par un voyageur (HEPG 46 l.73)', () => {
  const sous = (mod: number, champs: SurchargeDeCombattant = {}) => lanceur({ id: `veilleur${mod}`, activeEffects: [{ label: 'Œil', effectId: 'oeil-de-la-tempete', bonus: 0, duration: { scale: 'permanent' }, passive: [{ op: 'decalageDuDe', table: 'meteo', mod }, { op: 'decalageDuDe', table: 'site', mod: 40 }] }] as never, ...champs });

  it('en mer, chaque axe de la table le prend, la rose des vents non ; un mort ne compte plus, un décalage de site jamais', () => {
    const mods = (...party: Combatant[]) => {
      const banc = ouvrirLeBanc({ desFixes: true, etat: { party } });
      banc.setState({ worldMap: carteDeMer, ...avecLaPosition(banc.getState(), { lieu: lieuDeTest('A') }), vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: {}, daysToEvent: 5 } });
      banc.setState({ travelPlan: buildSeaPlan(banc.getState, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0]) });
      runSeaDay(banc.getState, banc.setState);
      const etapes = banc.getState().pendingCascade!.participants;
      return [etapes.filter((e) => e.kind === 'mer-meteo').map((e) => e.table!.mod ?? 0), etapes.find((e) => e.kind === 'mer-vent-direction')?.table!.mod ?? 0] as const;
    };
    const [nus, rose] = mods(lanceur());
    expect(nus).toHaveLength(4);
    expect(mods(lanceur(), sous(1))).toEqual([nus.map((n) => n + 1), rose]);
    expect(mods(lanceur(), sous(-1))).toEqual([nus.map((n) => n - 1), rose]);
    expect(mods(lanceur(), sous(1, { dead: true }))).toEqual([nus, rose]);
  });

  it('à terre, le dé de l’Étape le prend', () => {
    const lieu = (id: string) => ({ id: lieuDeTest(id), label: id, pos: { x: 0, y: 0 }, scene: { id } });
    const carte: WorldMap = { id: 'w', label: 'W', params: { perilDie: 0 }, places: [lieu('depart'), lieu('arrivee')], routes: [{ id: 'route', a: { id: lieuDeTest('depart') }, b: { id: lieuDeTest('arrivee') }, km: 5, modes: ['pied'] }] };
    const mod = (...party: Combatant[]) => {
      const catalogue = composer(livreDe(avecLesProfils(catalogueDuBanc())), { coeur: '4e', regles: { 'voyage-etapes': true } });
      const banc = ouvrirLeBanc({ catalogue, etat: { party, gameTime: campaignStart(catalogue) } });
      const identite = { type: 'projet', id: 'voyage-de-pretre', label: 'Voyage', versionContenu: 1, maison: 'Banc de voyage.' } as const;
      const projet = parseProject(documentDeProjet(identite, [emptyScene('depart'), emptyScene('arrivee')], { worldMap: carte, narratif: emptyNarratif() }));
      banc.getState().chargerLeProjet({ scenes: projet.scenes, entryId: 'depart', worldMap: projet.worldMap, projet });
      banc.getState().partirEnVoyage('route', 'pied', { cadence: 'jourParJour' });
      return banc.getState().pendingCascade!.participants.find((e) => e.kind === 'etape-meteo')!.table!.mod ?? 0;
    };
    expect(mod(lanceur(), sous(1)) - mod(lanceur())).toBe(1);
  });
});

describe('Détermination contre les Critiques à un Test étendu (HEPG 45 l.73)', () => {
  beforeEach(() => setDesFixes(true));
  afterEach(() => setDesFixes(false));
  const PLAIE = { traumas: [{ uid: 't1', label: 'Main brisée', location: 'brasD', ops: ['intelligence', 'dexterite'].map((characteristic) => ({ op: 'testMod', characteristic, amount: -20 })) }], resolve: 1 } as unknown as Pick<Combatant, 'traumas' | 'resolve'>;
  const inspire = { activeEffects: [{ label: 'Esprit', effectId: 'esprit-domine-le-corps', bonus: 0, duration: { scale: 'permanent' }, passive: [{ op: 'determinationAuTestEtendu' }] }] } as unknown as Pick<Combatant, 'activeEffects'>;
  const IGNORER = 'ignorerLesCritiques';
  function etudier(champs: SurchargeDeCombattant): Banc {
    const banc = ouvrirLeBanc({ desFixes: true, etat: { party: [lanceur(champs)] } });
    runFlow(banc.getState, banc.setState, { kind: 'effet', effet: { type: 'extendedTest', characteristic: 'intelligence', difficulty: 'intermediaire', label: 'Étude', drCible: 30 } } as never, 'Étude', { heroId: 'lanceur' });
    return banc;
  }
  const heros = (banc: Banc) => banc.getState().party[0];
  const cible = (banc: Banc) => testEtendu(banc.getState())!.target;

  it('le point rend la valeur au Test ouvert, pour tous ses Rounds, une seule fois', () => {
    const banc = etudier({ ...PLAIE, ...inspire });
    const pleine = cible(etudier(inspire));
    expect(pleine - cible(banc)).toBe(20);
    expect(fenetreDeDetermination(banc.getState())).toMatchObject({ porteur: { options: [{ valeur: 'lanceur', refus: null }] }, option: { options: [{ valeur: IGNORER }] } });
    banc.getState().depenserLaDetermination('lanceur', IGNORER);
    expect([cible(banc), heros(banc).resolve, heros(banc).activeEffects?.length]).toEqual([pleine, 0, 1]);
    jeterAuRound(banc, 11);
    banc.getState().jetValider('cascade');
    expect([cible(banc), testEtendu(banc.getState())!.round]).toEqual([pleine, 2]);
    banc.setState({ party: [{ ...heros(banc), resolve: 1 }] });
    expect(refusDeDepenserLaDetermination(banc.getState(), heros(banc), IGNORER)).not.toBeNull();
  });

  it.each([
    ['sans la capacité', PLAIE], ['sans Critique qui y pèse', { ...inspire, resolve: 1 }], ['sans point', { ...PLAIE, ...inspire, resolve: 0 }],
  ] as const)('%s, elle se refuse', (_nom, champs) => {
    const banc = etudier(champs as SurchargeDeCombattant);
    const avant = [cible(banc), heros(banc).resolve];
    banc.getState().depenserLaDetermination('lanceur', IGNORER);
    expect([cible(banc), heros(banc).resolve]).toEqual(avant);
  });

  it('la séance d’un ouvrage la prend aussi, avant son dé', () => {
    const forger = (blesse: boolean) => {
      const h = withBourseMoney(createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 738 }), { gold: 5000, silver: 0, brass: 0 }, idsDeTest);
      const artisan = outiller({ ...h, id: 'A', ...inspire, ...(blesse ? PLAIE : {}), resolve: 1, expertConnu: expertDeTest(), items: (h.items ?? []).filter((i) => i.kind !== 'armor'), skills: [{ id: 'metier', spec: 'forgeron', characteristic: 'dexterite' as const, advances: 60 - h.characteristics.dexterite }] } as Combatant);
      const banc = ouvrirLeBanc({ graine: 738, desFixes: false, etat: { party: [artisan] } });
      banc.setState({ screen: 'interlude' });
      banc.actions.ouvrirLInterlude(3);
      tirerSansEffet(banc.getState);
      pratiquer(banc.getState, 'A', 'craft', { ouvrage: 'dague' });
      pratiquer(banc.getState, 'A', 'craft');
      return banc;
    };
    const visee = (banc: Banc) => activiteOuverte(banc.getState())!.target;
    const [sain, blesse] = [forger(false), forger(true)];
    expect(visee(sain) - visee(blesse)).toBe(20);
    expect(fenetreDeDetermination(blesse.getState())).toMatchObject({ porteur: { options: [{ valeur: 'A', refus: null }] } });
    blesse.getState().depenserLaDetermination('A', IGNORER);
    expect([visee(blesse), heros(blesse).resolve]).toEqual([visee(sain), 0]);
    sain.getState().jetLancer('cascade', idDeLActivite(sain.getState()));
    expect(refusDeDepenserLaDetermination(sain.getState(), heros(sain), IGNORER)).toMatchObject({ motif: 'jetFerme', fermeture: 'jetLance' });
  });
});

it('l’étude gagne ses DR dans l’Entreprise du héros à la marque voulue, là où il est (HEPG 47 l.65)', () => {
  const ajoute = (champs: Parameters<typeof monter>[0]) => {
    const banc = monter(champs);
    const bonusSL = [{ when: { kind: 'etablissements', sortes: [FORGE], min: 1, duHeros: true, marque: { id: 'veilleurs' } }, dr: 2, label: 'Bibliothèque' }];
    runFlow(banc.getState, banc.setState, { kind: 'effet', effet: { type: 'extendedTest', characteristic: 'intelligence', difficulty: 'intermediaire', label: 'Étude', drCible: 30, drAjoutes: bonusSL } } as never, 'Étude', { heroId: PATRON });
    jeterAuRound(banc, 11);
    return Number(testEtendu(banc.getState())!.rangees[0].result!.sl);
  };
  const marques = [{ id: 'veilleurs', compte: 2 }];
  const nu = ajoute({});
  expect([ajoute({ marques }), ajoute({ marques, ici: AILLEURS }), ajoute({ marques, ici: VILLE, sorte: CLAN })]).toEqual([nu + 2, nu, nu]);
});
