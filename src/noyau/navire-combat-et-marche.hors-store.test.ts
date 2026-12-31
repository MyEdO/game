import { auContact } from './monde/footprint';
import { nomDe } from '../engine/nom';
/** Les nœuds hors combat, le combat en mer à issue et le marché du port. */
import { heightAt } from './monde/scene';
import { footprintTiles, footprintN } from './monde/footprint';
import { inBattleId } from './monde/combatants';
import { pontPrincipal } from './voyageEnMer/bord';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { candidatsDuTest, ditParLeGeste } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import type { WorldMap } from './worldMap';
import { applyEffects, runFlow } from './effets/effets';
import { jouerFlowEntier } from './effets/marche';
import { continueSeaDayAfterCascade, finalizePortArrivalTo, runSeaDay } from './voyageEnMer/journee';
import { devisDAmelioration, installerLAmelioration } from './voyageEnMer/chantier';
import { reparerAuPort } from './voyageEnMer/reparationAuPort';
import { quitterLeLieu } from './lieuFlow';
import { navireVise } from './navireOps';
import { reparationMaritime } from '../engine/seaNavigation';
import { attendreLEvenementDePort, tirerLEvenementDePort, vivreLEscale } from './evenementDePort.testkit';
import { findTableEntry } from '../engine/tables';
import { WORLD_STEP_OWNER } from './pendings/cascade';
import { heroFaceAUnEnnemi } from './combatDeTest.testkit';
import { testScene } from '../scenes/test-fixture';
import { avanceEtapeCascade, draineCascade, draineEtapes, poseLeMaximum, poseSurDeNonTombe, tomberLesDes, type PoseDe } from './cascade.testkit';
import { faitsDuJournal } from './combatLog.testkit';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { acheterAuMarche, validerLeLotDeDes } from './cargaison.testkit';
import { applierDe } from './cascade';
import { partyMoneyTotal } from './bourseFlow';
import { verserEnBourse } from './bourse.testkit';
import { MINUTES_PER_DAY } from '../engine/clock';
import { evenementsDePort, modDeLEvenementDePort, scoreDHumeur } from '../engine/seaVoyage';
import type { Jeu } from './etat';
import { fixtureText } from '../i18n/fixtureText';
import { type Flow } from '../engine/flowCore';
import type { Combatant } from '../engine/types';
import { t } from '../i18n';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { entreeDeCompte, entreeDeSansObjet } from '../engine/journal';
import { entreeDeFait, faitDAmelioration, faitDArgent, faitsDe, nomDeSource } from '../engine/faits';
import { garanti } from '../lib/garanti';
import { fromBrass, toBrass } from '../engine/money';
import { checkBattleOver } from './combat/finDeCombat';
import { isInanimate } from '../engine/structures';
import { humanizeFlow } from './codex/mots/flux';
import { currentPort, devisDAchatEnPort, devisDAvitaillement, ouvrirLePort, vivresAchetables } from './portFlow';
import { nomDuNavire } from './carriers';
import { type QuantitesDeVivres } from '../engine/provisions';
import { quantitesDeCale } from '../engine/caleDeTest.testkit';
import { libelleEffet } from '../data/schemas/defs-scenes/effets';
import { capEnCombat, provenanceDesNavires } from './planDeNavire';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { dataLabel } from '../data/schemas/dataLabel';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { texteRedige } from '../hote/journal.testkit';
import { lieuDeTest, regionDeTest } from '../engine/lieuDeTest.testkit';
import { avecLaPosition, positionDuGroupe } from './compagnies';
import { planEnMer } from './aubeDeVoyage.testkit';
import { issueDeMarge } from '../engine/issueDeTest';
import { idDuTest, testAvec, testOuvert } from './testDeScene.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import {
  banc,
  BISCUITS,
  carte,
  etatFrais,
  FRAIS,
  get,
  opDeScene,
  poserLeBanc,
  poserLesEvenements,
  PRESERVEE,
  seaEvents,
  set,
  vivres,
} from '../navireFlow.testkit';

poserLeBanc();

const commande = (v: Record<string, number>) => v as QuantitesDeVivres;

describe('Nœuds hors combat (#1652 lot 7 — MDG 79 l.65, l.69, l.75-77, l.93)', () => {
  beforeEach(etatFrais);
  afterEach(() => { vi.restoreAllMocks(); });

  const sansMarins = () => set({ vessel: { ...get().vessel!, crew: [] } });
  const consequence = (id: string): Flow => seaEvents.boardEvents.entries.find((e) => e.id === id)!.consequence!;
  const bandeDeContraction = () => get().pendingCascade?.participants.find((s) => s.kind === 'maladieDeFinDeCombat');
  const jour = (evenement: string): void => {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carte.routes[0], { cadence: 'jourParJour' })!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, forcedEventId: evenement } } });
    runSeaDay(get, set);
  };

  it('Présage : le Test de Prière revient au Béni (Manann), même moins doué qu’un autre héros (MDG 79 l.77, l.93)', () => {
    const [h0, h1, ...reste] = get().party;
    set({ party: [
      { ...h0, skills: [...(h0.skills ?? []), { id: 'priere', characteristic: 'sociabilite', advances: 5 }], talents: [...h0.talents, { talentId: 'beni', spec: 'manann', times: 1 }] },
      { ...h1, skills: [...(h1.skills ?? []), { id: 'priere', characteristic: 'sociabilite', advances: 40 }] },
      ...reste,
    ] });
    jour('presage-divin-albatros');
    expect(testOuvert(get())?.actorId).toBe(h0.id);
    expect(candidatsDuTest(get()).map((c) => c.id)).toEqual([]);
  });

  it('la donnée réserve la Prière des deux Présages au Béni (Manann)', () => {
    for (const id of ['presage-divin-albatros', 'presage-divin-feu-bleu']) {
      expect(JSON.stringify(consequence(id))).toContain('"when":{"kind":"talent","id":"beni","spec":"manann"}');
    }
  });

  it('une exposition HORS combat ouvre tout de suite la bande de Contraction, et consomme le marqueur (LDB 20)', () => {
    jouerFlowEntier(runFlow(get, set, { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'exposeDisease', disease: { id: 'peste-noire' } }] } as never }, 'Puces'));
    const bande = bandeDeContraction();
    expect(bande?.meta).toEqual({ entry: 'contagion', disease: 'peste-noire' });
    expect(bande?.participants?.map((p) => [p.id, p.difficulty])).toEqual(get().party.map((h) => [h.id, 'accessible']));
    expect(get().party.every((h) => !h.diseaseExposure?.length)).toBe(true);
  });

  it('`membreAuHasard` : la feuille touche UN héros quand l’équipage PNJ est vide', () => {
    sansMarins();
    jouerFlowEntier(runFlow(get, set, { kind: 'effet', effet: { type: 'ops', on: 'membreAuHasard', ops: [{ op: 'exposeDisease', disease: { id: 'fievre-du-rongeur' } }] } as never }, 'Rats'));
    tomberLesDes(get);
    expect(bandeDeContraction()?.participants).toHaveLength(1);
  });

  const bandeDeLEquipage = () => get().pendingCascade?.participants.find((s) => s.kind === 'maladieDeLEquipage');
  const maladiesDeLEquipage = () => (get().vessel!.porteurDeLEquipage?.diseases ?? []).map((d) => d.id);
  /** Le membre du bord désigné par la plus haute face, le dernier inscrit s'il y en a, puis la table posée sur `face`. */
  const dernierPuis = (face: number): PoseDe => (e) => (e.kind === 'effetDe' && e.meta?.opsDeCle === 'membre' ? poseLeMaximum(e) : poseSurDeNonTombe(face)(e));
  const feuilleAuHasard = (ops: GameOp[], face: number, sl?: number) => {
    jouerFlowEntier(runFlow(get, set, { kind: 'effet', effet: { type: 'ops', on: 'membreAuHasard', ops } as never }, 'Rats', undefined, sl === undefined ? undefined : issueDeMarge(sl)));
    tomberLesDes(get, dernierPuis(face));
  };
  /** La table de l'Infestation de rats géants : 30 % d'exposition à la fièvre du rongeur. MDG 79 l.65 */
  const fievreA30: GameOp = { op: 'rollTable', die: { n: 1, sides: 100 }, entries: [
    { min: 1, max: 30, ops: [{ op: 'exposeDisease', disease: { id: 'fievre-du-rongeur' } }] }, { min: 31, max: 100, ops: [] },
  ] };
  /** Le dé 1d10 + |DR négatif| (`drAjoute`) : 6 et plus expose. MSRC 55 l.27 */
  const parLeDRNegatif: GameOp = { op: 'rollTable', die: { n: 1, sides: 10 }, drAjoute: 'negatif', entries: [
    { min: 1, max: 5, ops: [] }, { min: 6, max: 99, ops: [{ op: 'exposeDisease', disease: { id: 'fievre-du-rongeur' } }] },
  ] };

  it('un marin tiré, dé 1-30 : la bande de l’équipage seul ; son échec lui donne la fièvre du rongeur (MDG 79 l.65)', () => {
    feuilleAuHasard([fievreA30], 30);
    const bande = bandeDeLEquipage();
    expect(bande?.meta).toEqual({ disease: 'fievre-du-rongeur' });
    expect(bande?.participants?.map((p) => p.id)).toEqual([WORLD_STEP_OWNER]);
    draineCascade(get, 20, (_e, rangee) => (rangee ? 100 : undefined));
    expect(maladiesDeLEquipage()).toEqual(['fievre-du-rongeur']);
    expect(get().journal.filter((e) => e.sorte === 'sansObjet')).toEqual([]);
  });

  it('un marin tiré, dé 1-30 : sa réussite le laisse sain (MDG 79 l.65)', () => {
    feuilleAuHasard([fievreA30], 30);
    expect(bandeDeLEquipage()?.participants?.map((p) => p.id)).toEqual([WORLD_STEP_OWNER]);
    draineCascade(get, 20, (_e, rangee) => (rangee ? 1 : undefined));
    expect(maladiesDeLEquipage()).toEqual([]);
  });

  it('un marin tiré, dé 31-100 : ni bande ni ligne « marin » (MDG 79 l.65)', () => {
    const avant = get().journal.length;
    feuilleAuHasard([fievreA30], 31);
    expect(get().pendingCascade).toBeNull();
    expect(get().journal.slice(avant).map((e) => e.sorte), 'ses deux dés, rien d’autre').toEqual(['dePose', 'dePose']);
  });

  it('aucune âme à bord : ni bande ni ligne « marin »', () => {
    set({ party: [] });
    sansMarins();
    const avant = get().journal.length;
    feuilleAuHasard([fievreA30], 30);
    expect(get().pendingCascade).toBeNull();
    expect(get().journal.map((e) => texteRedige(e)).slice(avant)).toEqual([]);
  });

  it('une table à `drAjoute` se lit pareil sur un héros et sur l’équipage (MSRC 55 l.27)', () => {
    set({ party: get().party.slice(0, 1) });
    sansMarins();
    feuilleAuHasard([parLeDRNegatif], 10, -5);
    expect(bandeDeContraction()?.participants?.map((p) => p.id)).toEqual([get().party[0].id]);
    etatFrais();
    set({ party: [] });
    feuilleAuHasard([parLeDRNegatif], 10, -5);
    expect(bandeDeLEquipage()?.participants?.map((p) => p.id)).toEqual([WORLD_STEP_OWNER]);
  });

  it('un marin tiré, `contractDisease` : l’équipage porte la maladie sans bande (`contractDisease`, #4448)', () => {
    applyEffects(get, set, [{ type: 'ops', on: 'membreAuHasard', ops: [{ op: 'contractDisease', disease: { id: 'fievre-du-rongeur' } }] } as never]);
    avanceEtapeCascade(get, poseLeMaximum);
    expect(maladiesDeLEquipage()).toEqual(['fievre-du-rongeur']);
    expect(get().pendingCascade!.participants.slice(1).map((e) => [e.kind, e.worldOwner]), 'son incubation se tire, sans Test').toEqual([['temps-de-maladie', true]]);
  });

  it('un marin tiré, `contractDisease` aux temps et à la contraction de l’op, comme un héros', () => {
    const jours = (plus: number) => ({ dice: { n: 0, sides: 0, plus }, unite: 'days' as const });
    const fievre = { op: 'contractDisease' as const, disease: { id: 'fievre-du-rongeur' as const } };
    feuilleAuHasard([{ ...fievre, contraction: false }], 100);
    expect(maladiesDeLEquipage()).toEqual([]);
    feuilleAuHasard([{ ...fievre, incubation: jours(2), duration: jours(1) }], 100);
    expect(get().vessel!.porteurDeLEquipage!.diseases!.map((d) => [d.id, d.phase, d.minutesLeft, d.durationMinutes])).toEqual([['fievre-du-rongeur', 'incubation', 2 * MINUTES_PER_DAY, MINUTES_PER_DAY]]);
  });

  it('`maladie-mode` désactivée : l’équipage tiré n’est pas exposé (LDB 20 l.35)', () => {
    reglerLaPartie('maladie-mode', 'off');
    feuilleAuHasard([fievreA30], 30);
    expect(get().pendingCascade).toBeNull();
    expect(maladiesDeLEquipage()).toEqual([]);
  });

  it('en bataille : la maladie tirée sur l’équipage se refuse, l’équipage reste sain', () => {
    const { vessel } = get();
    heroFaceAUnEnnemi(banc, testScene());
    set({ vessel });
    expect(get().battle).toBeTruthy();
    expect(() => feuilleAuHasard([fievreA30], 30)).toThrow(t('eff.maladieDeLEquipageEnCombat'));
    expect(maladiesDeLEquipage()).toEqual([]);
  });

  it('la bataille reportée, son issue encore à l’écran : la maladie de l’équipage se joue (MyEdO/game#4879)', () => {
    const { vessel } = get();
    heroFaceAUnEnnemi(banc, testScene());
    set({ vessel, battle: { ...get().battle!, over: { groupe: 'victoire' } } });
    expect(() => feuilleAuHasard([fievreA30], 30)).not.toThrow();
    expect(bandeDeLEquipage()).toBeDefined();
  });

  it('Infestations : la donnée porte la RAW (Complexe 25 DR / 3d10 Enc / 30 % ; Intermédiaire 10 DR / 1d10 Enc / 15 %)', () => {
    const geants = JSON.stringify(consequence('infestation-de-rats-geants'));
    expect(geants).toContain('"test":{"crewTestType":"extermination-nuisibles","difficulty":"complexe"},"drCible":25');
    expect(geants).toContain('{"op":"cargaison","perdueEnc":{"dice":{"n":3,"sides":10}}}');
    expect(geants).toContain('{"min":1,"max":30,"ops":[{"op":"exposeDisease","disease":{"id":"fievre-du-rongeur"}}]}');
    const rats = JSON.stringify(consequence('infestation-de-rats'));
    expect(rats).toContain('"test":{"crewTestType":"extermination-nuisibles","difficulty":"intermediaire"},"drCible":10');
    expect(rats).toContain('{"op":"cargaison","perdueEnc":{"dice":{"n":1,"sides":10}}}');
    expect(rats).toContain('{"min":1,"max":15,"ops":[{"op":"exposeDisease","disease":{"id":"fievre-du-rongeur"}}]}');
  });

  it('Extermination : chaque étape cumule ses DR jusqu’au total, et l’infestation tombe (MDG 73 l.43-49)', () => {
    jouerFlowEntier(runFlow(get, set, consequence('infestation-de-rats'), 'Infestation de rats'));
    expect(get().vessel!.infestation?.drCible).toBe(10);
    set({ travelPlan: planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carte.routes[0])! });
    const appliquer = (sl: number) => applierDe('equipage-extermination')!(get, set, { id: 'equipage-extermination', kind: 'equipage-extermination', label: fixtureText('extermination'), extendedDrTarget: get().vessel!.infestation!.drCible, result: { roll: 0, target: 0, sl, success: sl >= 0 } } as never, undefined, { steps: [], index: 0 });
    appliquer(6);
    expect(get().vessel!.infestation?.progres).toBe(6);
    appliquer(4);
    expect(get().vessel!.infestation).toBeUndefined();
  });

  it('nuit en mer : le Flow de nuit de l’infestation se joue', () => {
    jouerFlowEntier(runFlow(get, set, consequence('infestation-de-rats'), 'Infestation de rats'));
    set({ vessel: { ...get().vessel!, cargo: [{ uid: 'lot', cargoId: 'bois-mer', enc: 50, basePriceGold: 1 }] } });
    set({ travelPlan: planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carte.routes[0])! });
    continueSeaDayAfterCascade(get, set);
    tomberLesDes(get);
    expect((get().vessel!.cargo ?? []).reduce((n, l) => n + l.enc, 0)).toBeLessThan(50);
  });

  it('Infestation : chaque nuit, la cale perd 1d10 Enc', () => {
    jouerFlowEntier(runFlow(get, set, consequence('infestation-de-rats'), 'Infestation de rats'));
    const nuit = get().vessel!.infestation!.chaqueNuit;
    set({ vessel: { ...get().vessel!, cargo: [{ uid: 'lot', cargoId: 'bois-mer', enc: 50, basePriceGold: 1 }] } });
    jouerFlowEntier(runFlow(get, set, nuit, 'Infestation de rats'));
    tomberLesDes(get);
    const perdus = 50 - get().vessel!.cargo!.reduce((s, l) => s + l.enc, 0);
    expect(perdus).toBeGreaterThanOrEqual(1);
    expect(perdus).toBeLessThanOrEqual(10);
  });

  it('Vaisseau de pestiférés : l’abordage rapporte caisses, rations, eau et CO ; seul le volontaire est exposé (MDG 79 l.75)', () => {
    set({ vessel: { ...get().vessel!, provisions: vivres({}), waterLitres: 0 } });
    const bourse0 = toBrass(partyMoneyTotal(get));
    jouerFlowEntier(runFlow(get, set, consequence('vaisseau-de-pestiferes'), 'Vaisseau de pestiférés'));
    avanceEtapeCascade(get, undefined, () => 'oui');
    tomberLesDes(get);
    const v = get().vessel!;
    const caisses = (v.cargo ?? []).reduce((s, l) => s + l.enc, 0);
    expect(caisses).toBeGreaterThanOrEqual(2);
    expect(caisses).toBeLessThanOrEqual(20);
    expect(Object.keys(quantitesDeCale(v.provisions))).toEqual([BISCUITS]);
    expect(quantitesDeCale(v.provisions)[BISCUITS]).toBeGreaterThanOrEqual(1);
    expect(quantitesDeCale(v.provisions)[BISCUITS]).toBeLessThanOrEqual(100);
    expect(v.waterLitres! % 145).toBe(0);
    expect(v.waterLitres! / 145).toBeGreaterThanOrEqual(2);
    expect(v.waterLitres! / 145).toBeLessThanOrEqual(20);
    const co = (toBrass(partyMoneyTotal(get)) - bourse0) / 240;
    expect(Number.isInteger(co)).toBe(true);
    expect(co).toBeGreaterThanOrEqual(3);
    expect(co).toBeLessThanOrEqual(30);
    const [volontaire] = get().party;
    for (const h of get().party) {
      const etape = get().pendingCascade!.participants[get().pendingCascade!.cursor];
      expect(etape.kind).toBe('volontaireDeFlux');
      expect(etape.actorId).toBe(h.id);
      expect(etape.defaultChoice).toBe('non');
      avanceEtapeCascade(get, undefined, () => (h.id === volontaire.id ? 'oui' : 'non'));
    }
    expect(get().pendingCascade!.participants.filter((s) => s.kind === 'maladieDeFinDeCombat').flatMap((s) => s.participants!.map((p) => p.id))).toEqual([volontaire.id]);
  });

  it('Vaisseau de pestiférés : sans abordage, rien ne change', () => {
    jouerFlowEntier(runFlow(get, set, consequence('vaisseau-de-pestiferes'), 'Vaisseau de pestiférés'));
    avanceEtapeCascade(get, undefined, () => 'non');
    expect(get().vessel!.cargo ?? []).toEqual([]);
    expect(get().pendingCascade).toBeNull();
  });
});

describe('Combat en mer à issue (#1652 lot 8 — MDG 79 l.56, l.58, l.66)', () => {
  beforeEach(etatFrais);

  const consequence = (id: string) => seaEvents.boardEvents.entries.find((e) => e.id === id)?.consequence;
  const surLeNavire = (ops: unknown[]): Flow => ({ kind: 'effet', effet: { type: 'ops', on: 'navire', ops } as never });
  const d = (n: number, sides: number) => ({ dice: { n, sides } });
  /** En mer, sur la route `r1` : la coque de campagne porte le pont. */
  const enMer = () => set({ travelPlan: planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carte.routes[0], { cadence: 'jourParJour' })! });
  const ennemis = () => get().battle!.combatants.filter((c) => c.camp === 'ennemis');
  const aDemi = (c: Combatant) => { poserLesBlessures(c, { ...c.wounds, current: Math.floor(c.wounds.max / 2) }); };
  const retraits = () => faitsDuJournal(get().battle!.log, 'presence');

  it('la donnée porte la RAW : Triton et son issue au 1d10, les monstres du livre repoussés à la moitié de leurs Blessures', () => {
    const combat = (id: string, nombre = 1, extra: object = {}) => ({ op: 'combatEnMer', adversaire: { id, count: nombre, ...extra }, repousseAPct: 50 });
    expect(consequence('triton')).toEqual(surLeNavire([{ // MDG 79 l.56-59
      op: 'combatEnMer', adversaire: { id: 'triton', count: 1 },
      victoire: surLeNavire([{ op: 'rollTable', die: { n: 1, sides: 10 }, entries: [
        { min: 1, max: 5, ops: [{ op: 'jauge', jauge: { id: 'humeur-de-manann' }, delta: { sign: 1, ...d(2, 10) } }] },
        { min: 6, max: 10, ops: [{ op: 'jauge', jauge: { id: 'humeur-de-manann' }, delta: { sign: -1, ...d(2, 10) } }] },
      ] }]),
    }]));
    expect(consequence('puissant-monstre-marin')).toEqual(surLeNavire([{ op: 'rollTable', die: { n: 1, sides: 10 }, entries: [ // MDG 79 l.63-64
      { min: 1, max: 3, ops: [combat('hydre-d-os')] },
      { min: 4, max: 5, ops: [combat('sangsue-des-abysses')] },
      { min: 6, max: 9, ops: [combat('gargantuan')] },
      { min: 10, max: 10, ops: [combat('leviathan-noir')] },
    ] }]));
    expect(consequence('monstre-marin')).toEqual(surLeNavire([{ op: 'rollTable', die: { n: 1, sides: 10 }, entries: [ // MDG 74 l.35-38
      { min: 1, max: 3, ops: [combat('kharibde')] },
      { min: 4, max: 5, ops: [combat('anguille-macheprise', 1, { optionals: [{ id: 'nuee' }] })] },
      { min: 6, max: 9, ops: [combat('syrene-bleue', 3)] },
      { min: 10, max: 10, ops: [combat('wyrm-des-mers')] },
    ] }]));
  });

  it('Triton : le combat s’ouvre sur le pont, la traversée s’interrompt (MDG 79 l.56-57)', () => {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carte.routes[0], { cadence: 'jourParJour' })!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, forcedEventId: 'triton' } } });
    runSeaDay(get, set);
    expect(ennemis().map((c) => c.creatureId)).toEqual(['triton']);
    expect(get().battle!.victoryCondition).toBeUndefined();
    expect(get().travelPlan!.interrupted).toBe(true);
  });

  it('la scène de combat générée contient le pont entier de la caraque, le groupe sur son pont principal et Triton dans l’eau à le toucher (#3994, #3835, #5155)', () => {
    set((etat) => ({ vessel: { ...etat.vessel!, vehicleId: 'caraque' } }));
    enMer();
    jouerFlowEntier(runFlow(get, set, consequence('triton')!, 'Triton !'));
    const etat = get();
    const scene = etat.scene!;
    const coque = etat.battle!.combatants.find((c) => c.creatureId === 'caraque')!;
    const triton = ennemis()[0];
    expect(capEnCombat(etat, coque.id)).toBe('E');
    const { flottaison, cases } = provenanceDesNavires(scene);
    expect(flottaison.size).toBe(90);
    const rangs = [...flottaison.keys()].map((c) => c.split(',').map(Number));
    expect(rangs.every(([x, y]) => x > 0 && y > 0 && x < scene.dimensions.w - 1 && y < scene.dimensions.h - 1)).toBe(true);
    const pont = new Set(pontPrincipal(scene, coque.id, etat.catalogue).map((c) => `${c.x},${c.y},${c.z}`));
    for (const h of etat.party) { const { x, y, z } = inBattleId(etat.battle, h.id)!.pos!; expect(pont.has(`${x},${y},${z ?? 0}`), nomDe(h)).toBe(true); }
    expect(footprintTiles(triton.pos!, footprintN(triton)).some((c) => cases.has(`${c.x},${c.y},0`)), 'Triton hors de la coque').toBe(false);
    expect([...pont].some((c) => { const [x, y, z] = c.split(',').map(Number); return auContact(scene, triton, { ...inBattleId(etat.battle, etat.party[0].id)!, pos: { x, y, z, h: heightAt(scene, x, y, z) } }); })).toBe(true);
  });

  it('Triton vaincu : 1d10, l’Humeur de Manann gagne ou perd 2d10 (MDG 79 l.58-60)', () => {
    enMer();
    const avant = scoreDHumeur(get().vessel?.jauges, get().catalogue);
    jouerFlowEntier(runFlow(get, set, consequence('triton')!, 'Triton !'));
    draineEtapes(get);
    for (const c of ennemis()) c.dead = true;
    expect(checkBattleOver(get, set)).toBe(true);
    draineCascade(get);
    expect(get().battle!.over?.groupe).toBe('victoire');
    const apres = scoreDHumeur(get().vessel!.jauges, get().catalogue);
    const ecart = Math.abs(apres - avant);
    expect(ecart).toBeGreaterThanOrEqual(2);
    expect(ecart).toBeLessThanOrEqual(20);
    expect(faitsDe(get().journal).filter((f) => f.genre === 'jauge')).toEqual([expect.objectContaining({ jauge: { id: 'humeur-de-manann', nom: 'Humeur de Manann' }, valeur: apres - avant, total: apres })]);
  });

  it('Triton non vaincu (défaite) : les personnes du groupe à terre, la coque à flot, l’Humeur ne bouge pas', () => {
    enMer();
    const avant = scoreDHumeur(get().vessel?.jauges, get().catalogue);
    jouerFlowEntier(runFlow(get, set, consequence('triton')!, 'Triton !'));
    expect(get().battle!.combatants.some((x) => x.camp === 'groupe' && isInanimate(x)), 'prémisse : la coque du groupe').toBe(true);
    const tomber = () => { for (const c of get().battle!.combatants.filter((x) => x.camp === 'groupe' && !isInanimate(x))) c.dead = true; };
    tomber();
    while (!checkBattleOver(get, set)) tomber();
    expect(get().battle!.over?.groupe).toBe('defaite');
    expect(scoreDHumeur(get().vessel?.jauges, get().catalogue)).toBe(avant);
  });

  it('3 syrènes bleues : chacune est repoussée à la moitié de ses Blessures, la victoire vient quand aucune ne reste (MDG 79 l.66)', () => {
    enMer();
    jouerFlowEntier(runFlow(get, set, surLeNavire([{ op: 'combatEnMer', adversaire: { id: 'syrene-bleue', count: 3 }, repousseAPct: 50 }]), 'Monstre marin'));
    draineEtapes(get);
    const [a, b, c] = ennemis();
    expect([a, b, c].map((x) => x.creatureId)).toEqual(['syrene-bleue', 'syrene-bleue', 'syrene-bleue']);
    aDemi(a);
    expect(checkBattleOver(get, set)).toBe(false);
    expect(a.outOfRencontre).toBe(true);
    expect(a.exitReason).toBe('repousse');
    expect(b.outOfRencontre).toBeFalsy();
    expect(retraits()).toEqual([{ kind: 'detail', fait: { genre: 'presence', cible: a.id, camp: 'ennemis', raison: 'repousse', valeur: -1 } }]);
    aDemi(b);
    c.dead = true;
    expect(checkBattleOver(get, set)).toBe(true);
    draineCascade(get);
    expect(get().battle!.over?.groupe).toBe('victoire');
  });

  it('une créature au-dessus de la moitié de ses Blessures reste au combat', () => {
    enMer();
    jouerFlowEntier(runFlow(get, set, surLeNavire([{ op: 'combatEnMer', adversaire: { id: 'kharibde', count: 1 }, repousseAPct: 50 }]), 'Monstre marin'));
    const [k] = ennemis();
    poserLesBlessures(k, { ...k.wounds, current: Math.floor(k.wounds.max / 2) + 1 });
    expect(checkBattleOver(get, set)).toBe(false);
    expect(k.outOfRencontre).toBeFalsy();
  });

  it('nuée d’anguilles mâcheprises : le Trait facultatif Nuée est posé (MDG 79 l.66 ; MDG 84 l.31)', () => {
    enMer();
    jouerFlowEntier(runFlow(get, set, surLeNavire([{ op: 'combatEnMer', adversaire: { id: 'anguille-macheprise', count: 1, optionals: [{ id: 'nuee' }] } }]), 'Monstre marin'));
    const [anguille] = ennemis();
    expect(anguille.traits?.some((x) => x.id === 'nuee')).toBe(true);
  });

  it('sans navire de campagne en mer, aucun combat ne s’ouvre et la conséquence perdue se dit, navire absent', () => {
    jouerFlowEntier(runFlow(get, set, surLeNavire([{ op: 'combatEnMer', adversaire: { id: 'kharibde', count: 1 } }]), 'Monstre marin'));
    expect(get().battle).toBeNull();
    expect(get().journal).toContainEqual({ sorte: 'consequencePerdue', source: { libelle: 'Monstre marin' }, absent: 'navire' });
  });

  /** MUTATION : inverser `absent` (`adjustVessel`, `effets/`) — l'entrée attendue manque. */
  it('un ajustement du navire sans navire de campagne : la conséquence perdue se dit, navire absent (#4574)', () => {
    set({ vessel: null, journal: [] });
    applyEffects(get, set, [{ type: 'adjustVessel', morale: 5 }]);
    expect(get().journal).toEqual([{ sorte: 'consequencePerdue', source: { libelle: libelleEffet('adjustVessel') }, absent: 'navire' }]);
  });

  it('la fiche Codex dit le combat, le repli et la suite de la victoire', () => {
    const triton = humanizeFlow(consequence('triton')!, []);
    expect(triton).toContain(t('codex.op.combatEnMer', { nombre: 1, adversaire: 'Triton' }));
    expect(triton).toContain(t('codex.op.combatEnMer.victoire', { victoire: '' }).trim());
    const monstre = humanizeFlow(consequence('monstre-marin')!, []);
    expect(monstre).toContain(t('codex.op.combatEnMer.repousse', { pct: 50, s: '' }));
    expect(monstre).toContain('Nuée');
  });

  it('`combatEnMer` est inerte dans `applyOps` (op de navire)', () => {
    const h = get().party[0];
    expect(applyOps(h, [{ op: 'combatEnMer', adversaire: { id: 'kharibde', count: 1 } }], { auteurId: null, idNeuf: idsDeTest }).map((e) => texteRedige(e))).toEqual([]);
  });
});

describe('Événements laissés au MJ et marché du port (#1652 lot 9 — MDG 79, valeurs maison du 2026-11-07)', () => {
  beforeEach(etatFrais);

  const deuxPorts: WorldMap = {
    ...carte,
    places: [
      { ...carte.places[0], port: { taille: 2, richesse: 2, production: ['poisson-sale'] } },
      { ...carte.places[1], port: { taille: 3, richesse: 3, production: ['bois-mer', 'commerce-mer'], surplus: { vin: 1 } } },
    ],
  };
  const deBord = (id: string) => seaEvents.boardEvents.entries.find((e) => e.id === id)!;
  const dEscale = (id: string) => seaEvents.portEvents.entries.find((e) => e.id === id)!;
  /** La table de port du livre, chaque rangée sous la conséquence de l'évènement `id` (aucune sous `null`). */
  const poserLaTableDePort = (id: string | null) => {
    const c = id ? dEscale(id).consequence : undefined;
    poserLesEvenements('portEvents', seaEvents.portEvents.entries.map(({ min, max, id: rangee, label, desc, source }) => ({ min, max, id: rangee, label, desc, source, ...(c ? { consequence: c } : {}) })));
  };
  /** Accoste à Erengrad, le groupe parti de son lieu (`quitterLeLieu`), avec la seule rangée `id` à l'escale. */
  const escale = (id: string | null) => {
    poserLaTableDePort(id);
    set(quitterLeLieu(get()));
    vivreLEscale(get, set, deuxPorts.places[1]);
  };
  function jour(evenement: string): void {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carte.routes[0], { cadence: 'jourParJour' })!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, forcedEventId: evenement } } });
    runSeaDay(get, set);
  }
  const joueLeTest = (reussi: boolean) => {
    get().jetLancer('cascade', idDuTest(get()));
    set({ pendingCascade: testAvec(get(), { roll: reussi ? 1 : 99, success: verdictFixe(reussi), sl: drFixe(reussi ? 1 : -3) }) });
    get().jetValider('cascade');
  };
  const profil = () => currentPort(get)!.port;
  const ici = (id: string) => deuxPorts.places.find((p) => p.id === id)!;
  beforeEach(() => set({ worldMap: deuxPorts }));

  it('aucune rangée ne porte plus de genre ni de paramètres', () => {
    for (const e of [...seaEvents.boardEvents.entries, ...seaEvents.portEvents.entries]) expect(Object.keys(e), e.id).not.toContain('kind');
    for (const e of [...seaEvents.boardEvents.entries, ...seaEvents.portEvents.entries]) expect(Object.keys(e), e.id).not.toContain('params');
  });

  it('Culte de la personnalité : l’allégeance du zélote se tire au d10 et se raconte (MDG 79 l.75-79)', () => {
    for (const graine of [1, 2, 3]) {
      seedBattleRng(graine);
      set({ journal: [] });
      jour('culte-de-la-personnalite');
      draineCascade(get);
      const j = get().journal.map((e) => texteRedige(e)).join('\n');
      expect(['millénarisme', 'contrebande', 'Stromfels', 'Tzeentch'].some((mot) => j.includes(mot)), j).toBe(true);
    }
  });

  it('Culte de la personnalité : le nombre d’initiés rassemblés se tire au second d10 et s’annonce (MDG 79 l.75-76)', () => {
    for (const graine of [1, 2, 3]) {
      seedBattleRng(graine);
      set({ journal: [] });
      jour('culte-de-la-personnalite');
      draineCascade(get);
      const annonces = get().journal.flatMap((e) => (e.sorte === 'narration' && e.nombre !== undefined ? [e] : []));
      expect(annonces.map((e) => e.texte), get().journal.map((e) => texteRedige(e)).join('\n')).toEqual(["combien d'initiés sensibles à ses paroles il a rassemblés"]);
      expect(annonces[0].nombre).toBeGreaterThanOrEqual(1);
      expect(annonces[0].nombre).toBeLessThanOrEqual(10);
    }
  });

  it.each([['la-tache-noire', seaEvents.portEvents.entries]] as const)(
    '%s se raconte sans conséquence (omission dite au raw.manifest)', (id, table) => {
      expect(table.find((e) => e.id === id)!.consequence).toBeUndefined();
    });

  /** C3 (#7079) — MUTATIONS : rétablir la ligne du tirage avant la fiche, désigner l'évènement sous une autre catégorie que
   *  `seaPortEvents`, ou sous un autre évènement que celui tiré (voyageEnMer/escale.ts, `jouerLEvenementDePort`). */
  it.each([1, 9])('l’évènement de port tiré (d10 à %i) ouvre l’escale par sa fiche, sa prose lue au Codex (#4574)', (d10) => {
    poserLaTableDePort(null);
    const { catalogue, vessel } = get();
    const tire = findTableEntry(evenementsDePort(catalogue), 2 * d10 + modDeLEvenementDePort(scoreDHumeur(vessel?.jauges, catalogue), catalogue)).id;
    finalizePortArrivalTo(get, set, deuxPorts.places[1], true);
    tirerLEvenementDePort(get, 2 * d10);
    const n = get().journal.length;
    attendreLEvenementDePort(get);
    expect(get().journal.slice(n)[0], 'l’escale s’ouvre sur la fiche de l’évènement tiré').toEqual({ sorte: 'donnee', cible: { category: 'seaPortEvents', id: tire }, detail: { nature: 'prose' } });
  });

  it('Offre de mission : accepter le colis le destine à un autre port, et 200 CO tombent à la bourse du groupe à l’accostage là-bas, pas ailleurs (MDG 79 l.179)', () => {
    escale('offre-de-mission');
    avanceEtapeCascade(get, undefined, () => 'oui');
    expect(get().vessel!.commissions).toEqual([{ label: expect.any(String), placeId: 'A', brass: 200 * 240 }]);
    expect(faitsDe(get().journal).filter((f) => f.genre === 'effet' && 'op' in f && f.op.op === 'commission')).toEqual([expect.objectContaining({
      cible: get().vessel!.uid, valeur: 1, op: expect.objectContaining({ montant: { brass: 200 * 240 } }), lieu: { id: 'A', nom: deuxPorts.places[0].label },
    })]);
    const avant = toBrass(partyMoneyTotal(get));
    escale(null);
    expect(toBrass(partyMoneyTotal(get))).toBe(avant);
    expect(get().vessel!.commissions).toHaveLength(1);
    finalizePortArrivalTo(get, set, deuxPorts.places[0], true);
    expect(toBrass(partyMoneyTotal(get))).toBe(avant + 200 * 240);
    expect(get().vessel!.commissions).toBeUndefined();
  });

  /** MUTATION : livrer la commission sans son port (`accosterLeNavire`, voyageEnMer/escale.ts). I-L6.1 (#6869) */
  it('C10-d — la commission livrée se lève sur la coque avec son port, puis l’argent de chaque héros crédité par tête (MDG 79 l.179)', () => {
    escale('offre-de-mission');
    avanceEtapeCascade(get, undefined, () => 'oui');
    const [{ label }] = get().vessel!.commissions!;
    escale(null);
    const n = get().journal.length;
    finalizePortArrivalTo(get, set, deuxPorts.places[0], true);
    const coque = navireVise(get())!.coque;
    const source = { libelle: fixtureText(label) };
    const part = (200 * 240) / 3;
    expect(get().journal.slice(n).filter((e) => e.sorte === 'fait' && (e.fait.genre === 'effet' || e.fait.genre === 'argent'))).toEqual([
      entreeDeFait(coque, { genre: 'effet', cible: coque.id, camp: 'groupe', op: { op: 'commission', montant: { brass: 200 * 240 } }, valeur: -1, lieu: { id: 'A', nom: deuxPorts.places[0].label } }, source),
      ...get().party.map((h) => entreeDeFait(h, faitDArgent(h, part), source)),
    ]);
  });

  it('Offre de mission : refuser le colis ne pose aucune commission', () => {
    escale('offre-de-mission');
    avanceEtapeCascade(get, undefined, () => 'non');
    expect(get().vessel!.commissions).toBeUndefined();
  });

  /** La réparation au port de `manquantes` Blessures sur 50, dés posés par `poser` : ses étapes jouées et son solde. */
  const reparer = (manquantes: number, poser: PoseDe) => {
    set({ vessel: { ...get().vessel!, wounds: { current: 50 - manquantes, max: 50 } } });
    verserEnBourse(get, set, get().party[0].id, { gold: 100, silver: 0, brass: 0 });
    const avant = { bourse: toBrass(partyMoneyTotal(get)), temps: get().gameTime, journal: get().journal.length };
    reparerAuPort(get, set);
    const etapes = draineEtapes(get, 40, poser).filter((st) => st.kind.startsWith(TEST));
    return { etapes, paye: avant.bourse - toBrass(partyMoneyTotal(get)), duree: get().gameTime - avant.temps, entrees: get().journal.slice(avant.journal) };
  };
  const travaux = (entrees: Jeu['journal']) => entrees.flatMap((e) => (e.sorte === 'compte' ? [e.compte] : []));
  const [TEST, BLESSURES, DUREE] = ['mer-reparation-au-port', 'mer-reparation-au-port-blessures', 'mer-reparation-au-port-duree'];

  it('Réparation au port : le constructeur local teste à `constructeurLocal` jusqu’à la coque pleine, un Test raté ne restaure rien ; les heures de tous ses Tests se tirent à la fin (MDG 69 l.7)', () => {
    escale(null);
    const jets = [99, 1, 1];
    const { etapes, paye, duree, entrees } = reparer(12, (st) => (st.kind === TEST ? jets.shift() : st.kind === BLESSURES ? 6 : 17));
    expect(etapes.map((st) => st.kind)).toEqual([TEST, TEST, BLESSURES, TEST, BLESSURES, DUREE]);
    expect(etapes.every((st) => st.worldOwner), 'tout tombe au monde : aucun héros ne jette').toBe(true);
    expect(new Set(etapes.map((st) => st.id)).size, 'chaque étape a son adresse').toBe(6);
    expect(etapes.filter((st) => st.kind === TEST).map((st) => st.target)).toEqual(Array(3).fill(reparationMaritime(get().catalogue).constructeurLocal));
    const { testHours: { dice } } = reparationMaritime(get().catalogue);
    expect(etapes[5].de?.spec, 'trois Tests').toEqual({ ...dice, n: 3 * dice.n });
    expect(get().vessel!.wounds).toEqual({ current: 50, max: 50 });
    expect(paye).toBe(toBrass({ gold: 12 * reparationMaritime(get().catalogue).portCostGoldPerWound, silver: 0, brass: 0 }));
    expect(duree).toBe(17 * 60);
    expect(travaux(entrees), 'la fenêtre a montré le dé des heures').toEqual([]);
    expect(entrees.filter((e) => e.sorte === 'fait' && e.fait.genre === 'blessures')).toMatchObject([{ fait: { valeur: 12 }, source: { libelle: t('codex.fiche.reparationsAuPort') } }]);
  });

  it('Réparation au port : elle ne s’ouvre pas deux fois', () => {
    escale(null);
    set({ vessel: { ...get().vessel!, wounds: { current: 40, max: 50 } } });
    verserEnBourse(get, set, get().party[0].id, { gold: 100, silver: 0, brass: 0 });
    reparerAuPort(get, set);
    reparerAuPort(get, set);
    expect(get().pendingCascade!.participants).toHaveLength(1);
    expect(get().refus?.raison).toEqual({ motif: 'reparationEnCours' });
  });

  it('Constructeur de navires itinérant : la réparation de l’escale se teste à Constructeur de navires 68 et prend 1d10 jours ; il part à l’appareillage (MDG 79 l.173)', () => {
    escale('constructeur-de-navires-itinerant');
    expect(get().vessel!.constructeurDEscale).toEqual({ value: 68, duration: { dice: { n: 1, sides: 10 } } });
    const { etapes, duree, entrees } = reparer(6, (st) => (st.kind === TEST ? 1 : 6));
    expect(etapes.map((st) => [st.kind, st.target])).toEqual([[TEST, 68], [BLESSURES, undefined]]);
    expect(get().vessel!.wounds).toEqual({ current: 50, max: 50 });
    expect([duree % MINUTES_PER_DAY, duree >= MINUTES_PER_DAY, duree <= 10 * MINUTES_PER_DAY]).toEqual([0, true, true]);
    expect(travaux(entrees), 'des jours qu’aucune fenêtre n’a montrés').toEqual([{ flux: 'voyage', quoi: 'travaux', minutes: duree }]);
    set(avecLaPosition(get(), { lieu: lieuDeTest('B') }));
    get().partirEnVoyage('r1', 'mer');
    expect(get().vessel!.constructeurDEscale).toBeUndefined();
  });

  it('Constructeur de navires itinérant : chaque Amélioration qu’il pose tire ses 1d10 jours, même le Blindage, au port à chantier naval spécialisé (MDG 63 l.92 ; MDG 56 l.37)', () => {
    escale('constructeur-de-navires-itinerant');
    set({ worldMap: { ...deuxPorts, places: deuxPorts.places.map((p, i) => (i === 1 ? { ...p, port: { ...p.port!, navalPort: { id: get().catalogue['naval-ports.json'].find((p) => p.chantierNavalSpecialise)!.id } } } : p)) } });
    verserEnBourse(get, set, get().party[0].id, { gold: 100000, silver: 0, brass: 0 });
    const poser = (traitId: string, face: number) => {
      const avant = get().gameTime;
      installerLAmelioration(get, set, traitId);
      draineEtapes(get, 200, poseSurDeNonTombe(face));
      return { jours: (get().gameTime - avant) / MINUTES_PER_DAY };
    };
    expect(poser('blindage-fer', 3)).toEqual({ jours: 3 });
    expect(poser('ancre', 7)).toEqual({ jours: 7 });
  });

  /** MUTATION : désigner l'Amélioration dans `traits` (`installerLAmelioration`, voyageEnMer/chantier.ts). I-L6.2 (#6869) */
  it('C10-c — l’Amélioration installée se désigne dans `navalTraits`, puis l’argent de chaque héros débité (MDG 56 l.5)', () => {
    escale(null);
    const [payeur] = get().party;
    verserEnBourse(get, set, payeur.id, { gold: 100000, silver: 0, brass: 0 });
    const cat = get().catalogue;
    const devis = devisDAmelioration(get().vessel, 'ancre', 1, get().party, null, undefined, cat);
    const avant = get().gameTime;
    const dit = get().journal.length;
    installerLAmelioration(get, set, 'ancre');
    tomberLesDes(get);
    const applique = get().journal.slice(dit).filter((e) => e.sorte !== 'fait' || e.fait.genre !== 'etat');
    const coque = navireVise(get())!.coque;
    const [amelioration] = faitsDe(applique).flatMap((f) => (f.genre === 'amelioration' ? [f.amelioration] : []));
    expect(applique).toEqual([
      entreeDeFait(coque, faitDAmelioration(coque, { id: 'ancre', nom: garanti(entreeDe('navalTraits', 'ancre', cat), 'ancre', 'Amélioration').label }, 1)),
      entreeDeFait(payeur, faitDArgent(payeur, -toBrass({ gold: garanti(devis.gold, 'ancre', 'prix de l’ancre'), silver: 0, brass: 0 })), { libelle: fixtureText(amelioration.nom) }),
      entreeDeCompte({ flux: 'voyage', quoi: 'travaux', minutes: get().gameTime - avant }),
    ]);
    expect(get().gameTime).toBeGreaterThan(avant);
    expect(entreeDe('navalTraits', amelioration.id, cat)?.label).toBe(amelioration.nom);
  });

  /** À quai à Erengrad avec la seule rangée `id` à l'escale, cale suivie (10 rations-jour, 100 L), 10 CO de plus. */
  const aQuai = (id: string | null) => {
    escale(id);
    set({ vessel: { ...get().vessel!, provisions: vivres({ [PRESERVEE]: 10 }), waterLitres: 100 } });
    verserEnBourse(get, set, get().party[0].id, { gold: 10, silver: 0, brass: 0 });
  };
  const cale = () => ({ provisions: quantitesDeCale(get().vessel!.provisions), eau: get().vessel!.waterLitres, bourse: toBrass(partyMoneyTotal(get)) });
  const RATION_PRESERVEE = 2 * 12, RATION_BISCUITS = 12, TONNEAU = 8 * 12 + 6;

  it('Avitaillement à quai : biscuits et préservée au prix du catalogue, tonneaux à 8/6, chaque vivre à sa part de la cale (MDG 76 l.9, l.14-18)', () => {
    aQuai(null);
    const avant = cale();
    get().avitaillerLeNavire(commande({ [BISCUITS]: 3, [PRESERVEE]: 5 }), 2);
    expect(cale()).toEqual({
      provisions: { [PRESERVEE]: 15, [BISCUITS]: 3 },
      eau: avant.eau! + 2 * 145,
      bourse: avant.bourse - (3 * RATION_BISCUITS + 5 * RATION_PRESERVEE + 2 * TONNEAU),
    });
  });

  it.each([
    ['ostland', 2],
    ['nordland', 1],
  ] as const)('avitaille à Erengrad, en Ostland, avec une mauvaise récolte en %s', (region, facteur) => {
    aQuai('bonne-peche');
    const [salzenmund, erengrad] = get().worldMap!.places;
    set({
      worldMap: {
        ...get().worldMap!,
        regions: [{ id: regionDeTest('nordland'), label: 'Nordland' }, { id: regionDeTest('ostland'), label: 'Ostland' }],
        places: [{ ...salzenmund, region: { id: regionDeTest('nordland') } }, { ...erengrad, region: { id: regionDeTest('ostland') } }],
      },
      modificateursDuMarcheDIntermede: [{ source: 'mauvaise-recolte', region: regionDeTest(region), prixDesAlimentsPct: 100 }],
    });
    const quantites = commande({ [FRAIS]: 4, [PRESERVEE]: 1, [BISCUITS]: 2 });
    const devis = devisDAvitaillement(get(), quantites, 1);
    const total = (4 * 3 + RATION_PRESERVEE + 2 * RATION_BISCUITS) * facteur + TONNEAU;
    expect(devis.refus).toBeNull();
    expect(toBrass(devis.tonneau)).toBe(TONNEAU);
    expect(toBrass(devis.total)).toBe(total);
    expect(devis.vivres.find((v) => v.id === FRAIS)?.prix).toEqual(fromBrass(3 * facteur));
    expect(devis.vivres.find((v) => v.id === PRESERVEE)?.prix).toEqual(fromBrass(RATION_PRESERVEE * facteur));

    const avant = cale();
    const n = get().journal.length;
    get().avitaillerLeNavire(quantites, 1);
    expect(cale()).toEqual({
      provisions: { [PRESERVEE]: 11, [FRAIS]: 4, [BISCUITS]: 2 },
      eau: avant.eau! + 145,
      bourse: avant.bourse - total,
    });
    const dits = get().journal.slice(n);
    const argent = dits.findIndex((e) => e.sorte === 'fait' && e.fait.genre === 'argent');
    expect(dits.slice(0, argent).every((e) => e.sorte === 'fait' && (e.fait.genre === 'possession' || e.fait.genre === 'chargement')), 'les biens, puis l’argent').toBe(true);
    expect(dits.slice(argent).reduce((somme, e) => somme + (e.sorte === 'fait' && e.fait.genre === 'argent' ? e.fait.valeur : 0), 0)).toBe(-total);
  });

  it('à quai en région inconnue les vivres payants sont refusés, les vivres gratuits et l’eau restent accessibles', () => {
    aQuai(null);
    set({ journal: [], modificateursDuMarcheDIntermede: [
      { source: 'mauvaise-recolte', region: regionDeTest('ostland'), prixDesAlimentsPct: 100 },
    ] });
    const avant = cale();
    const raison = { motif: 'prixDesAlimentsRegionInconnue' };
    const achat = commande({ [PRESERVEE]: 1 });
    expect(devisDAvitaillement({ ...get(), ...avecLaPosition(get(), null) }, achat, 0).refus).toEqual({ motif: 'pasAQuai' });
    expect(devisDAvitaillement(get(), achat, -1).refus).toEqual({ motif: 'avitaillementVide' });
    expect(devisDAvitaillement(get(), commande({ [FRAIS]: 1 }), 0).refus)
      .toEqual({ motif: 'vivreHorsVente', vivre: { id: FRAIS } });
    expect(devisDAvitaillement(get(), achat, 0).refus).toEqual(raison);
    expect(ditParLeGeste(banc, () => get().avitaillerLeNavire(achat, 0))).toEqual({ journal: [], refus: raison });
    expect(cale()).toEqual(avant);

    expect(devisDAvitaillement(get(), commande({}), 1).refus).toBeNull();
    get().avitaillerLeNavire(commande({}), 1);
    expect(cale()).toEqual({ ...avant, eau: avant.eau! + 145, bourse: avant.bourse - TONNEAU });

    set({ vessel: { ...get().vessel!, rationsDEscale: 0 } });
    const gratuits = commande({ [FRAIS]: 2 });
    expect(devisDAvitaillement(get(), gratuits, 0)).toMatchObject({ total: fromBrass(0), refus: null });
    get().avitaillerLeNavire(gratuits, 0);
    expect(cale()).toEqual({
      provisions: { [PRESERVEE]: 10, [FRAIS]: 2 }, eau: avant.eau! + 145, bourse: avant.bourse - TONNEAU,
    });
  });

  it('Avitaillement à quai : les vivres achetables sont ceux qui tiennent en mer, le frais n’en est pas (MDG 76 l.5)', () => {
    aQuai(null);
    expect(vivresAchetables(get().vessel!, 1, get().catalogue)).toEqual([
      { id: 'ration-soupe-chou-fermente', prix: { gold: 0, silver: 3, brass: 0 } },
      { id: PRESERVEE, prix: { gold: 0, silver: 2, brass: 0 } },
      { id: BISCUITS, prix: { gold: 0, silver: 1, brass: 0 } },
    ]);
    set({ journal: [] });
    const avant = cale();
    expect(ditParLeGeste(banc, () => get().avitaillerLeNavire(commande({ [FRAIS]: 4 }), 0))).toEqual({ journal: [], refus: { motif: 'vivreHorsVente', vivre: { id: FRAIS } } });
    expect(cale()).toEqual(avant);
  });

  it('Avitaillement hors quai : refus nommé, rien ne change', () => {
    set({ vessel: { ...get().vessel!, provisions: vivres({ [PRESERVEE]: 10 }), waterLitres: 100 }, journal: [] });
    const avant = cale();
    expect(ditParLeGeste(banc, () => get().avitaillerLeNavire(commande({ [PRESERVEE]: 5 }), 2))).toEqual({ journal: [], refus: { motif: 'pasAQuai' } });
    expect(cale()).toEqual(avant);
  });

  it('Avitaillement à bourse courte : refus nommé, rien ne change', () => {
    aQuai(null);
    set({ journal: [] });
    const avant = cale();
    const rations = Math.floor(avant.bourse / RATION_PRESERVEE) + 1;
    expect(ditParLeGeste(banc, () => get().avitaillerLeNavire(commande({ [PRESERVEE]: rations }), 0))).toEqual({ journal: [], refus: { motif: 'bourseInsuffisante', cout: fromBrass(rations * RATION_PRESERVEE) } });
    expect(cale()).toEqual(avant);
  });

  it('Bonne pêche : le frais s’achète à 3 sous de cuivre la ration-jour à l’escale, plus après l’appareillage ; la préservée garde son prix (MDG 79 l.180)', () => {
    aQuai('bonne-peche');
    let avant = cale();
    get().avitaillerLeNavire(commande({ [FRAIS]: 4, [PRESERVEE]: 1 }), 0);
    expect(cale()).toEqual({ ...avant, provisions: { [PRESERVEE]: 11, [FRAIS]: 4 }, bourse: avant.bourse - 4 * 3 - RATION_PRESERVEE });
    set(avecLaPosition(get(), { lieu: lieuDeTest('B') }));
    get().partirEnVoyage('r1', 'mer');
    set({ travelPlan: null });
    escale(null);
    set({ journal: [] });
    avant = cale();
    expect(ditParLeGeste(banc, () => get().avitaillerLeNavire(commande({ [FRAIS]: 4 }), 0))).toEqual({ journal: [], refus: { motif: 'vivreHorsVente', vivre: { id: FRAIS } } });
    expect(cale()).toEqual(avant);
  });

  it('l’accostage met le navire à quai, l’appareillage l’en retire', () => {
    escale(null);
    expect(get().vessel!.escale).toBe('B');
    set(avecLaPosition(get(), { lieu: lieuDeTest('B') }));
    get().partirEnVoyage('r1', 'mer');
    expect(get().vessel!.escale).toBeUndefined();
  });

  it('Pénuries : au port de l’escale, la Production manque et le Surplus passe en Production, jusqu’au départ du navire (MDG 79 l.171)', () => {
    escale('penuries');
    expect(positionDuGroupe(get())?.lieu).toBe('B');
    expect(profil().production).toEqual(['commerce-mer', 'vin']);
    expect(profil().surplus).toEqual({});
    expect(get().journal.filter((e) => e.sorte === 'compte')).toEqual([entreeDeCompte({ flux: 'marche', quoi: 'penurie', port: { id: ici('B').id, nom: dataLabel(ici('B').label) } })]);
    get().partirEnVoyage('r1', 'mer');
    expect(get().alterationsDuMarche).toEqual([]);
  });

  it('Saturation de produits : la Production passe en Surplus à +1, le Surplus double (MDG 79 l.181)', () => {
    escale('saturation-de-produits');
    expect(profil().production).toEqual(['commerce-mer']);
    expect(profil().surplus).toEqual({ 'bois-mer': 1, vin: 2 });
    expect(get().journal.filter((e) => e.sorte === 'compte')).toEqual([entreeDeCompte({ flux: 'marche', quoi: 'saturation', port: { id: ici('B').id, nom: dataLabel(ici('B').label) } })]);
  });

  it('Pénuries : l’étal du port n’offre plus la Production, la cargaison de commerce comprise (MDG 79 l.171, MDG 81 l.15)', () => {
    escale('penuries');
    for (const graine of [1, 2, 3, 4, 5]) {
      seedBattleRng(graine);
      ouvrirLePort(get, set);
      validerLeLotDeDes(get);
      for (const o of get().port!.offers) expect(o.cargoId, `graine ${graine}`).toBe('vin');
    }
  });

  it('Trop beau pour être vrai : le client offre jusqu’à 500 Enc à −50 %, le lot embarqué garde son prix de base (MDG 79 l.174)', () => {
    expect(dEscale('trop-beau-pour-etre-vrai').consequence).toEqual({ kind: 'effet', effet: { type: 'ops', ops: [{ op: 'marcheDuPort', offre: { enc: 500, remisePct: 50 } }] } });
    escale('trop-beau-pour-etre-vrai');
    draineCascade(get);
    const [alteration] = get().alterationsDuMarche;
    expect(alteration).toMatchObject({ placeId: 'B', jusqua: 'escale', offre: { enc: 500, remisePct: 50 } });
    expect(get().journal.filter((e) => e.sorte === 'compte')).toEqual([entreeDeCompte({ flux: 'marche', quoi: 'offre', cargaison: { category: 'cargoes', id: alteration.offre!.cargoId }, enc: 500, remisePct: 50 })]);
    ouvrirLePort(get, set);
    validerLeLotDeDes(get);
    const offre = get().port!.offers.find((o) => o.remisePct === 50)!;
    expect(offre).toMatchObject({ cargoId: alteration.offre!.cargoId, enc: 500 });
    const devis = devisDAchatEnPort(get(), get().vessel!.uid, offre.cargoId, 10);
    expect(devis.estimationGold).toBe(Math.round(10 * offre.basePrice / 2));
  });

  it('Trop beau : le lot acheté s’épuise dans l’offre, l’étal rouvert ne le remet pas', () => {
    verserEnBourse(get, set, get().party[0].id, { gold: 5000, silver: 0, brass: 0 });
    escale('trop-beau-pour-etre-vrai');
    draineCascade(get);
    ouvrirLePort(get, set);
    validerLeLotDeDes(get);
    const offre = get().port!.offers.find((o) => o.remisePct === 50)!;
    expect(acheterAuMarche(get, 'port', get().vessel!.uid, offre.cargoId, 10)).toBeNull();
    draineCascade(get);
    const lot = get().vessel!.cargo!.find((l) => l.cargoId === offre.cargoId)!;
    expect(lot.basePriceGold).toBe(offre.basePrice);
    expect(get().alterationsDuMarche[0].offre!.enc).toBe(500 - lot.enc);
  });

  it('Trop beau : le lot épuisé rend à l’étal l’offre ordinaire de la même cargaison', () => {
    escale(null);
    set({ alterationsDuMarche: [{ placeId: lieuDeTest('B'), jusqua: 'escale', offre: { cargoId: 'bois-mer', enc: 0, remisePct: 50 } }] });
    const bois = [1, 2, 3, 4, 5].map((graine) => {
      seedBattleRng(graine);
      ouvrirLePort(get, set);
      validerLeLotDeDes(get);
      return get().port!.offers.find((o) => o.cargoId === 'bois-mer');
    }).filter((o) => o !== undefined);
    expect(bois.length).toBeGreaterThan(0);
    for (const o of bois) expect(o.remisePct).toBeUndefined();
  });

  it('Rumeurs commerciales : Ragot réussi, la Demande d’une cargaison croît de 2 dans l’autre port pour 10+2d10 jours (MDG 79 l.177)', () => {
    escale('rumeurs-commerciales');
    joueLeTest(true);
    tomberLesDes(get);
    const [a] = get().alterationsDuMarche;
    expect(a.placeId).toBe('A');
    expect(a.demande!.delta).toBe(2);
    const jours = ((a.jusqua as number) - get().gameTime) / MINUTES_PER_DAY;
    expect(jours).toBeGreaterThanOrEqual(12);
    expect(jours).toBeLessThanOrEqual(30);
    expect(get().journal.filter((e) => e.sorte === 'compte')).toEqual([entreeDeCompte({ flux: 'marche', quoi: 'demande', cargaison: { category: 'cargoes', id: a.demande!.cargoId }, port: { id: ici('A').id, nom: dataLabel(ici('A').label) }, delta: 2, jours })]);
    set(avecLaPosition(get(), { lieu: lieuDeTest('A') }));
    expect(profil().demande?.[a.demande!.cargoId]).toBe(2);
    set({ gameTime: a.jusqua as number });
    expect(profil().demande?.[a.demande!.cargoId]).toBeUndefined();
  });

  it('Rumeurs commerciales sur une carte au seul port de l’escale : nulle Demande ne change, et le journal le dit', () => {
    escale(null);
    set({ worldMap: { ...deuxPorts, places: [deuxPorts.places[1]], routes: [] }, journal: [] });
    applyEffects(get, set, [{ type: 'ops', ops: [{ op: 'marcheDuPort', demande: 2, jours: 3 }] } as never]);
    expect([get().alterationsDuMarche, get().journal]).toEqual([[], [entreeDeSansObjet(dataLabel(nomDeSource(undefined)), { op: 'marcheDuPort', cause: 'sansAutrePort' })]]);
  });

  it('Rumeurs commerciales : Ragot raté, rien ne change', () => {
    escale('rumeurs-commerciales');
    joueLeTest(false);
    expect(get().alterationsDuMarche).toEqual([]);
  });

  it('Autres voyageurs : le laisser approcher apporte une rumeur et signale les périls pendant 1d10 jours (MDG 79 l.82)', () => {
    jour('autres-voyageurs');
    avanceEtapeCascade(get, undefined, () => 'oui');
    tomberLesDes(get);
    expect(get().alterationsDuMarche[0]?.demande?.delta).toBe(2);
    const [mod] = get().vessel!.modificateurs!;
    expect(mod.evite).toEqual(['iceberg', 'debris-marins', 'rocher', 'bas-fonds']);
    const jours = ((mod.jusqua as number) - get().gameTime) / MINUTES_PER_DAY;
    expect(jours).toBeGreaterThanOrEqual(0);
    expect(jours).toBeLessThanOrEqual(10);
  });

  it('Autres voyageurs : les dangers signalés font éviter la Collision soudaine qui suit', () => {
    jour('autres-voyageurs');
    avanceEtapeCascade(get, undefined, () => 'oui');
    tomberLesDes(get);
    set({ journal: [], pendingCascade: null });
    jour('collision-soudaine');
    draineCascade(get);
    expect(get().journal).toContainEqual({ sorte: 'sansObjet', nom: nomDuNavire(get().vessel!), raison: { op: 'perilDeMer', peril: 'rocher', evitePar: deBord('autres-voyageurs').label } });
  });

  it('un `navireMod` qui évite un péril jusqu’au prochain événement de bord est refusé à la donnée', () => {
    expect(parserSousCatalogue(opDeScene, { op: 'navireMod', evite: ['rocher'], jusqua: 'evenementDeBord' }, get().catalogue).success).toBe(false);
    expect(parserSousCatalogue(opDeScene, { op: 'navireMod', evite: ['rocher'], jusqua: { jours: 3 } }, get().catalogue).success).toBe(true);
  });

  it('Autres voyageurs : le tenir à distance ne change rien', () => {
    jour('autres-voyageurs');
    avanceEtapeCascade(get, undefined, () => 'non');
    expect(get().alterationsDuMarche).toEqual([]);
    expect(get().vessel!.modificateurs ?? []).toEqual([]);
  });

  it('Île inconnue : accoster remplit les tonneaux et la cale, et les bancs de sable menacent sur 1-2 (MDG 79 l.88)', () => {
    expect(deBord('ile-inconnue').consequence).toEqual({ kind: 'choix', invite: 'Accoster sur l’île', options: [{ id: 'oui', label: 'Oui', flow: { kind: 'effet', effet: { type: 'ops', on: 'navire', ops: [
        { op: 'provisions', eauTonneaux: { dice: { n: 2, sides: 10 } } },
        { op: 'provisions', jours: { dice: { n: 1, sides: 10 } }, vivre: { id: FRAIS } },
        { op: 'rollTable', die: { n: 1, sides: 10 }, entries: [{ min: 1, max: 2, ops: [{ op: 'perilDeMer', collision: { id: 'bas-fonds' } }] }, { min: 3, max: 10, ops: [] }] },
      ] } } }, { id: 'non', label: 'Non' }] });
    set({ vessel: { ...get().vessel!, waterLitres: 0, provisions: vivres({}) } });
    jour('ile-inconnue');
    avanceEtapeCascade(get, undefined, () => 'oui');
    tomberLesDes(get);
    expect(get().vessel!.waterLitres).toBeGreaterThanOrEqual(2 * 145);
    expect(quantitesDeCale(get().vessel!.provisions)[FRAIS]).toBeGreaterThan(0);
  });

  it('`marcheDuPort` est inerte dans `applyOps` (op du monde)', () => {
    const h = get().party[0];
    expect(applyOps(h, [{ op: 'marcheDuPort', colonnes: 'penurie' }], { auteurId: null, idNeuf: idsDeTest }).map((e) => texteRedige(e))).toEqual([]);
  });

  it('hors escale, les colonnes ne changent nulle part et le journal le dit', () => {
    applyEffects(get, set, [{ type: 'ops', ops: [{ op: 'marcheDuPort', colonnes: 'saturation' }] } as never]);
    expect(get().alterationsDuMarche).toEqual([]);
    expect(get().journal).toEqual([entreeDeSansObjet(dataLabel(nomDeSource(undefined)), { op: 'marcheDuPort', cause: 'horsPort' })]);
  });

  it('la fiche Codex dit chaque altération', () => {
    expect(humanizeFlow(dEscale('penuries').consequence!, [])).toContain(t('codex.op.marcheDuPort.penurie'));
    expect(humanizeFlow(dEscale('trop-beau-pour-etre-vrai').consequence!, [])).toContain(t('codex.op.marcheDuPort.offre', { enc: '500', pct: 50 }));
    expect(humanizeFlow(dEscale('rumeurs-commerciales').consequence!, [])).toContain('Demande +2');
  });
});
