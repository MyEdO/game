/**
 * VOYAGE TERRESTRE (LDB « Voyage » + EDOC 050 « Voyage par Étapes ») — la journée de route JOUÉE.
 * Depuis la Phase B, TOUS les jets du JOUR terrestre (Activités de l'Étape, Exposition de fin d'Étape,
 * péripéties Survie/Perception) passent par la MÊME cascade (`purpose:'travelDay'`) que le voyage fluvial et
 * la nuit : influençable jour par jour (Chance/Pacte/Résilience), jouée d'office sous ordres (`TravelPlan.orders`,
 * #3935) — aucune auto-résolution inline. La cascade
 * du jour se clôt sur le calcul de la progression puis enchaîne la halte
 * de nuit / l'arrivée. La marche forcée reste une étape de la cascade de NUIT (inchangée).
 */
import { degreTire, axesTires } from '../engine/ciel';
import { TABLES_DE_VOYAGE } from '../engine/travelTables';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { MALADIE_DE_TEST, TEMPERATURES_DE_TEST, TEMPS_DE_TEST } from './meteoDuLieu.testkit';
import { combatStakeRef, stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { texteDeLEnjeu } from '../data/schemas/catalogue/enjeux';
import { refLabel, testSkillLabel } from '../data/schemas/catalogue/libelles';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { activitiesFor } from '../engine/activities';
import { describe, it, expect, beforeEach, afterEach, vi, onTestFinished } from 'vitest';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { FLOWS } from './rollFlowSpecs';
import { battleRng, seedBattleRng } from './battleRng';
import { bonus } from '../engine/characteristics';
import type { BatchParticipant } from './pendings/cascade';
import { makeRNG } from '../engine/dice';
import { contractDisease } from '../engine/disease';
import { enJours } from '../engine/maladie.testkit';
import { prevoirLaMeteo } from './meteoPrevue';
import { voyageEnVue } from './voyageEnVue';
import { recitEnVue } from './recitEnVue';
import { garanti } from '../lib/garanti';
import { tableTotale } from '../lib/tableTotale';
import { catalogueDu } from '../engine/catalogueDu';
import { aucunDe, desEnSuite } from '../engine/dice.testkit';
import {
  avecLesProfils, saisonsDuCalendrierDeFixture, GUERISON, LIVRE_DES_PROFILS, PERIPETIE_ATTAQUE, PERIPETIE_EREINTANTE, PERIPETIE_REPOSANTE, TABLES_D_ETAPE, avecLesTablesDEtape, avecLesTablesDuJour,
  rangeeDeFixture, tablesDEtapeDeFixture, type RangeeDEtape,
} from '../engine/profilsDeVoyageDeTest.testkit';
import { emptyScene, Scene } from './monde/scene';
import { avecRencontres } from './monde/encounterAuthoring';
import { documentDeProjet, parseProject, type MapRouteTrace, type RoutePeril, type WorldMap } from './worldMap';
import { emptyNarratif } from './monde/campaignNarratif';
import { campaignStart, dayIndex } from '../engine/clock';
import { allumerLesEtapes, reglerLaPartie, retablirLaPartie } from './reglesDeLaPartie.testkit';
import { applierQuiOuvre, avecLesTables } from './noyau.testkit';
import { tablesDuJeu } from './tablesDuJeu';
import { stacks, poserLEtat } from '../engine/conditions';
import { jouerFlowEntier } from './effets/marche';
import { runFlow } from './effets/effets';
import { refusDOpDuMonde } from './opsDuMonde';
import { setCadence } from '../engine/cadence';
import { setDesFixes, resetDesFixes } from '../engine/fixedDie';
import { t } from '../i18n';
import { nomDe } from '../engine/nom';
import type { Effect, FlowDeScene } from '../data/schemas/defs-scenes/effets';
import { etapeDeLEpreuve, buildStageSteps } from './travelPostes';
import { saisonDuProfil, type Weather } from '../engine/travelStages';
import { currentSeason, type Season } from '../engine/saisons';
import { creditBourse } from './bourseFlow';
import { modificateurDeDifficulte, montantDe, type Combatant, type ItemInstance } from '../engine/types';
import type { Possession } from '../engine/possession';
import { applierDe, jouerLaJournee, rollTableStep, startCascade } from './cascade';
import { bandStep, monoStep, rollStep, testeurPrevu } from './rollSeam';
import { inexplique, soutienDe, draineCascade, draineEtapes, avanceEtapeCascade, cascadeDeTest, type ChoisitCle, type PoseDe } from './cascade.testkit';
import { refusPersonneNePeutTenter, skillBaseValue, testValue } from '../engine/skills';
import { lignesDe } from '../engine/modLine.testkit';
import { refDeRegle } from '../engine/reglesChiffrees';
import { ligneAllureForcee } from '../engine/vehicle';
import { DEFAULT_VOYAGE_ORDERS } from './voyageCadence';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { jetDe, faitDEtat, donneeDe } from '../engine/journal.testkit';
import { texteRedige } from '../hote/journal.testkit';
import { entreeDeDonnee, entreeDeJalon, entreeDeRefus, type EntreeDuJournal } from '../engine/journal';
import { entreeDeFait, faitDePossession, faitsDe } from '../engine/faits';
import { fixtureText } from '../i18n/fixtureText';
import { lieuDeTest, regionDeTest } from '../engine/lieuDeTest.testkit';
import { bibliothequeDe, entreeDe, livreAugmente, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { positionDuGroupe } from './compagnies';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { dangersDeLaRoute } from './bandeDeRencontre';
import { BETE_DE_FIXTURE, LIVRE_DE_LA_BETE } from './betesDeFixture.testkit';
import { idDuTest, testOuvert } from './testDeScene.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);

const ration = (uid: string): ItemInstance => ({ ...itemFromTrappingById('ration', idsDeTest)!, uid, enc: 0 });
const hero = (p: Partial<Combatant> = {}): Combatant => (blessuresSurLeProfil({
  id: 'h', label: 'Hilda', camp: 'groupe',
  characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 35, sociabilite: 30 },
  wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], skills: [], talents: [],
  weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
  items: [], movement: 4, ...p,
}) as Combatant);
function sceneA(surprise?: 'groupe' | 'ennemis'): Scene {
  const s = emptyScene('scene-test', 10, 10); s.id = 'lieu-a-scene'; s.label = 'A';
  return avecRencontres(s, [{
    id: 'enc-test',
    surprise,
    enemies: [{ statblock: { type: 'statblock', label: 'Brigand', char: { 'capacite-de-combat': 30, force: 30, endurance: 30, initiative: 30, agilite: 29, B: 8 } }, pos: { x: 5, y: 5 } }],
  }]);
}
function sceneB(): Scene { const s = emptyScene('scene-test', 10, 10); s.id = 'lieu-b-scene'; s.label = 'B'; return s; }
/** La scène B portant la Rencontre de A, ses personnages renommés : un id de personnage ne se répète pas entre les scènes
 *  d'une campagne. #5350 */
function sceneBAvecLaRencontre(surprise?: 'groupe' | 'ennemis'): Scene {
  const a = sceneA(surprise);
  const deB = (id: string): string => `${id}-b`;
  return {
    ...a, id: 'lieu-b-scene', label: 'B',
    entities: a.entities.map((e) => (e.kind === 'personnage' ? { ...e, id: deB(e.id) } : e)),
    encounters: a.encounters.map((enc) => ({ ...enc, members: enc.members?.map((m) => ({ ...m, entityId: { id: deB(m.entityId.id) } })) })),
  };
}
function map(rp: Partial<MapRouteTrace> = {}): WorldMap {
  return { id: 'c', label: 'c', places: [
    { id: lieuDeTest('pa'), label: 'A', pos: { x: 20, y: 50 }, scene: { id: 'lieu-a-scene' } },
    { id: lieuDeTest('pb'), label: 'B', pos: { x: 70, y: 40 }, scene: { id: 'lieu-b-scene' } },
  ], routes: [{ id: 'r1', a: { id: lieuDeTest('pa') }, b: { id: lieuDeTest('pb') }, km: 12, modes: ['pied'], perilDie: 0, ...rp }] };
}
function setup(wm: WorldMap, party: Combatant[], scenes = [sceneA(), sceneB()]) {
  banc.setState({ party, gameTime: campaignStart(), travelPlan: null, pendingRest: null, pendingCascade: null, travelRecap: null, journal: [] });
  get().chargerLeProjet({ scenes, entryId: 'lieu-a-scene', worldMap: wm, projet: null });
  banc.setState({ gameTime: campaignStart() });
}

type CategorieDEtape = Parameters<Parameters<typeof tablesDEtapeDeFixture>[1]>[0];
/** Pose au banc les tables du voyage en fixture : la table du jour du modèle 4e (`peripeties`) à la seule rangée
 *  `peripetie`, les profils de voyage de la fixture et ses tables d'Étape (d100), chaque catégorie à la seule rangée
 *  que `etape` lui donne. */
function poserLesTablesDuVoyage(peripetie = rangeeDeFixture('peripetie-de-fixture'), etape = (c: CategorieDEtape) => rangeeDeFixture(`rencontre-${c}`)): void {
  const { regles, ...livre } = livreDe(avecLesTablesDuJour(get().catalogue, [{ id: 'peripeties', rangee: peripetie }], '4e'));
  banc.recomposer(catalogueDeTest({ ...livre, regles, ...LIVRE_DES_PROFILS, 'tables.json': avecLesTablesDEtape(livre['tables.json'] ?? [], { n: 1, sides: 100 }, (c) => [etape(c)]) }));
}

/** Déroule la cascade OUVERTE (jour ou nuit) — pilote PARTAGé `cascade.testkit › draineCascade`. */
function drainCascade(): void {
  draineCascade(get);
}
/** Draine la cascade OUVERTE au geste `pose` ; le Test de scène qu'une conséquence de Rencontre y ouvre
 *  (`testDeScene`) se joue au dé `de` s'il est posé. Rend les genres d'étape
 *  joués et ce Test (sa Compétence, son dé, son verdict). LDB 51 l.215-221 */
function draineEtJoueLeTest(pose?: PoseDe, de?: number) {
  let test: { skill: string | undefined; roll: number | null | undefined; success: boolean | undefined } | undefined;
  const etapes: string[] = [];
  for (let i = 0; i < 40 && get().pendingCascade; i++) {
    const p = get().pendingCascade!;
    const cur = p.participants[p.cursor];
    if (cur) etapes.push(cur.kind);
    avanceEtapeCascade(get, cur?.kind === 'testDeScene' ? () => de : pose, undefined, () => {
      const jete = testOuvert(get());
      if (jete) test = { skill: jete.sujet.skill?.id, roll: jete.roll, success: jete.success };
    });
  }
  return { etapes, test };
}
/** Va au bout d'un voyage : draine cascades du jour, dort les haltes, jusqu'à l'arrivée (ou blocage). */
function runToEnd(maxSteps = 60): void {
  for (let i = 0; i < maxSteps; i++) {
    if (get().pendingCascade) { drainCascade(); continue; }
    if (get().pendingRest) { get().fenetreValider('repos'); drainCascade(); continue; }
    if (!get().travelPlan) return;
  }
}

/** Franchit la Météo d'Étape — étape à TABLE en tête du jour (#1426) dont l'applier INSÈRE les pas qui
 *  dépendent du temps qu'il fait (Résistance de traversée, postes). Sans elle, la séquence du jour n'a
 *  encore qu'une étape : c'est le dé de monde qui fait exister la suite. En cadence MANUELLE la table
 *  attend sa fenêtre : le pilote partagé (`cascade.testkit › avanceEtapeCascade`) la LANCE puis valide,
 *  exactement comme le joueur qui voit la rangée et clique. */
function passerLaMeteo(): void {
  if (get().pendingCascade?.participants[get().pendingCascade!.cursor]?.kind !== 'etape-meteo') return;
  avanceEtapeCascade(get);
}

// ─────────────────────────────────────────────────────────────────────────────────────────────
// (b) INFLUENCE : les jets du JOUR terrestre sont des étapes influençables d'une cascade travelDay.
// ─────────────────────────────────────────────────────────────────────────────────────────────
describe('cascade du JOUR terrestre — les jets d’Étape sont influençables (purpose travelDay)', () => {
  beforeEach(() => allumerLesEtapes());

  it('la Météo d’Étape déclare la table de SA SAISON, SANS modificateur hors d’une région décalée (#1426)', () => {
    seedBattleRng(1);
    setup(map({ km: 12, perilDie: 0 }), [hero({ travelRole: { activityId: 'approvisionnement' }, items: [] })]);
    get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
    const meteo = get().pendingCascade!.participants.find((st) => st.kind === 'etape-meteo')!;
    expect(meteo, 'la Météo est une étape à TABLE de monde').toBeTruthy();
    expect(meteo.worldOwner).toBe(true);
    // La SAISON choisit la TABLE — jamais un `mod` : un décalage saisonnier rendrait des lignes
    // faussement inatteignables à la pose (les N premiers naturels seraient morts).
    const saison = currentSeason(get().gameTime);
    expect(meteo.table!.tableId).toBe(`ciel-temps-${saison}`);
    expect(meteo.table!.mod ?? 0).toBe(0);
  });

  it('la région de la route décale le jet de Météo d’Étape : la plus interne qui en déclare un, borné à la table (EDOC 052 l.17-21)', () => {
    seedBattleRng(1);
    const carte: WorldMap = {
      ...map({ km: 12, perilDie: 0, region: { id: regionDeTest('fief') } }),
      regions: [
        { id: regionDeTest('nord'), label: 'Nord', decalageMeteo: 20, provenanceDuDecalage: { maison: 'fixture' } },
        { id: regionDeTest('fief'), label: 'Fief', parent: { id: regionDeTest('nord') } },
      ],
    };
    setup(carte, [hero({ travelRole: { activityId: 'approvisionnement' }, items: [] })]);
    get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
    const meteo = get().pendingCascade!.participants.find((st) => st.kind === 'etape-meteo')!;
    expect(meteo.table).toMatchObject({ mod: 20, clamp: 'plage' });
    const saison = currentSeason(get().gameTime);
    const rng = makeRNG(1);
    expect(rollTableStep({ tableId: `ciel-temps-${saison}`, mod: 30, clamp: 'plage', forcedRoll: 95 }, rng).id).toBe(degreTire(100, saison, 'temps'));
    expect(rollTableStep({ tableId: `ciel-temps-${saison}`, mod: -30, clamp: 'plage', forcedRoll: 5 }, rng).id).toBe(degreTire(1, saison, 'temps'));
  });

  it('la rangée APPLIQUÉE est celle que la ligne AFFICHÉE annonce — 100 jets × 4 saisons (#1463 L4)', () => {
    // UN jet, DEUX lectures : l'applier `etape-meteo` prend l'id de la rangée trouvée dans les `rows`
    // de la table enregistrée (`step.table.result`), la ligne montrée passe par `weatherFromRoll` (les
    // bornes authorées de `weather.json`). Tant que la borne basse des `rows` était reconstruite par
    // POSITION, éditer un `min` au Codex les faisait diverger sans un mot.
    const rng = makeRNG(1);
    const saisons: Season[] = ['printemps', 'ete', 'automne', 'hiver'];
    for (const s of saisons) {
      for (let jet = 1; jet <= 100; jet++) {
        const applique = rollTableStep({ tableId: `ciel-temps-${s}`, forcedRoll: jet }, rng).id;
        expect(applique, `saison ${s}, jet ${jet} : la rangée appliquée n’est pas celle qu’annonce la ligne affichée`).toBe(
          degreTire(jet, s, 'temps'),
        );
      }
    }
  });

  it('les bornes des rangées de la table sont AUTHORÉES, jamais reconstruites par position (#1463 L4)', () => {
    // La donnée réelle est écrite dans l'ordre croissant : une borne basse reconstruite par position y
    // rendrait les MÊMES chiffres — c'est ce qui la rendait indétectable. On mesure donc la
    // construction sur une saison RÉORDONNÉE (ce que le Codex permet) : la rangée trouvée doit rester
    // celle que la fourchette authorée désigne.
    const { catalogue } = get();
    const meteo = catalogue['weather.json'];
    const desordre = catalogueDeTest({ ...livreDe(catalogue), 'weather.json': { ...meteo, saisons: meteo.saisons.map((s) => ({ ...s, entries: [...s.entries].reverse() })) } });
    for (const saison of meteo.saisons) for (const axe of axesTires(saison.id, catalogue)) {
      for (let jet = saison.die.n; jet <= saison.die.n * saison.die.sides; jet++) {
        expect(degreTire(jet, saison.id, axe, desordre), `table ${saison.id}, jet ${jet}`).toBe(degreTire(jet, saison.id, axe, catalogue));
      }
    }
  });

  it('les postes AVEC Test = UN pas BATCH (arbitrage user : jets indépendants), une rangée par héros', () => {
    seedBattleRng(1);
    const h = hero({ travelRole: { activityId: 'approvisionnement' }, items: [], skills: [{ id: 'survie-en-exterieur', advances: 40 } as any] });
    setup(map({ km: 12, perilDie: 0 }), [h]);
    get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
    const pc0 = get().pendingCascade;
    expect(pc0?.purpose).toBe('travelDay'); // le jour ne s'auto-résout plus
    passerLaMeteo();
    const pc = get().pendingCascade;
    const batch = pc!.participants.find((s) => s.kind === 'etapePosteEnBande');
    expect(batch?.participants?.length).toBe(1); // une rangée pour le seul héros posté
    const part = batch!.participants![0];
    expect(part.target).toBeGreaterThan(0);
    expect(part.result ?? null).toBeNull(); // pas encore roulé → influençable par rangée
  });

  it('la Résilience force la réussite d’une RANGÉE du batch (mécanisme UNIQUE de cascade)', () => {
    seedBattleRng(5); // seed où l'Approvisionnement échoue (parité : 78/70)
    const h = hero({ id: 'h', travelRole: { activityId: 'approvisionnement' }, resilience: 2, items: [], skills: [{ id: 'survie-en-exterieur', advances: 40 } as any] });
    setup(map({ km: 12, perilDie: 0 }), [h]);
    get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
    expect(get().pendingCascade!.purpose).toBe('travelDay');
    passerLaMeteo();
    const batch = get().pendingCascade!.participants.find((s) => s.kind === 'etapePosteEnBande')!;
    get().jetForcerLaReussite('cascadeEnBande', batch.participants![0].id); // Résilience « Je ne faillirai pas ! » par rangée
    const after = get().pendingCascade!.participants.find((s) => s.kind === 'etapePosteEnBande')!;
    expect(after.participants![0].result?.success).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────────────────────────────────────
// (a) GOLDEN RNG à graine fixe : la mise en scène en cascade ne change RIEN aux issues RAW.
//     Valeurs figées par probe à graine fixe.
// ─────────────────────────────────────────────────────────────────────────────────────────────
describe('GOLDEN — issues figées à graine égale', () => {

  // EDOC 053 l.19 ; LDB 09 l.556-558
  it('Approvisionnement seed 1 : fourrage réussi (DR 7), 8 rations reçues par le seul héros', () => {
    allumerLesEtapes();
    seedBattleRng(1);
    const h = hero({ travelRole: { activityId: 'approvisionnement' }, items: [], skills: [{ id: 'survie-en-exterieur', advances: 40 } as any] });
    setup(map({ km: 12, perilDie: 0 }), [h]);
    get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
    drainCascade();
    const st = get();
    expect(positionDuGroupe(st)?.lieu).toBe('pb');
    expect((st.party[0].items ?? []).length).toBe(1 + 7);
    const j = st.journal.map((e) => texteRedige(e)).join('\n');
    // Le jet est DÉJÀ affiché par la rangée de l'étape (CascadeModal) — succès sans effet PROPRE (le
    // gain de ration vient de l'agrégation de fin d'Étape) → aucune ligne de verdict (#295 Lot 5).
    expect(j).not.toContain('réussi (DR');
    expect(faitsDe(st.journal).flatMap((f) => (f.genre === 'possession' ? [[f.cible, f.objet, f.valeur]] : [])), 'un fait par receveur, ses 8 rations')
      .toEqual([[h.id, { trapping: 'ration', nom: expect.any(String) }, 8]]);
  });

  it('Approvisionnement seed 5 : échec 78/70 → Exténué, 0 ration', () => {
    allumerLesEtapes();
    seedBattleRng(5);
    const h = hero({ travelRole: { activityId: 'approvisionnement' }, items: [], skills: [{ id: 'survie-en-exterieur', advances: 40 } as any] });
    setup(map({ km: 12, perilDie: 0 }), [h]);
    get().partirEnVoyage('r1', 'pied');
    drainCascade();
    const st = get();
    expect((st.party[0].items ?? []).length).toBe(0);
    expect(st.party[0].conditions.some((c) => c.id === 'extenue')).toBe(true);
    // La conséquence est la lecture du fait que l'op `condition` a appliqué (#4574), jamais une chaîne
    // composée « Nom — Activité : Exténué. ».
    expect(faitsDe(st.journal)).toContainEqual(faitDEtat(h.id, 'extenue'));
  });

  it('Exposition seed 4 : transi → escalade de froid (3 effets exposition-froid, rang 1)', () => {
    reglerLaPartie('voyage-attraper-froid', true); allumerLesEtapes();
    seedBattleRng(4);
    const h = hero({ travelRole: { activityId: 'recuperer' } });
    setup(map({ km: 12, perilDie: 0 }), [h]);
    get().partirEnVoyage('r1', 'pied');
    drainCascade();
    const st = get();
    const eff = (st.party[0].activeEffects ?? []).map((e) => e.effectId);
    expect(eff.filter((e) => e === 'exposition-froid').length).toBe(3); // rang 1 : −10 CT/Ag/Dex
    expect(st.journal).toContainEqual({ sorte: 'fait', fait: { genre: 'privation', cible: st.party[0].id, camp: 'groupe', besoin: 'froid', valeur: 1 }, nom: nomDe(st.party[0]) });
  });

  it('Péripétie seed 2 : Test de Survie réussi → pas de retard', () => {
    seedBattleRng(2);
    const hh = hero({ items: [ration('r1')], skills: [{ id: 'survie-en-exterieur', advances: 20 } as any, { id: 'perception', advances: 20 } as any] });
    setup(map({ km: 12, perilDie: 8 }), [hh]);
    poserLesTablesDuVoyage(PERIPETIE_EREINTANTE);
    get().partirEnVoyage('r1', 'pied');
    const { test } = draineEtJoueLeTest();
    const st = get();
    expect(positionDuGroupe(st)?.lieu).toBe('pb');
    expect(st.party[0].conditions.some((c) => c.id === 'extenue')).toBe(false); // Survie réussie → pas d'Exténué
    expect(st.journal.map(donneeDe), 'la péripétie tirée, désignée au journal').toContainEqual({ category: 'effectTableRows', id: 'peripetie-ereintante' });
    expect(test, 'le Test de Survie de la péripétie (LDB 51 l.215)').toMatchObject({ skill: 'survie-en-exterieur', success: true });
  });

  it('Péripétie seed 3 : guérison complète, soigne toutes les Blessures (routé par applyHealWounds, #473)', () => {
    seedBattleRng(3);
    const h = hero({ wounds: blessuresDeBase(12, 5) });
    setup(map({ km: 12, perilDie: 8 }), [h]);
    poserLesTablesDuVoyage(PERIPETIE_REPOSANTE);
    get().partirEnVoyage('r1', 'pied');
    drainCascade();
    const st = get();
    expect(positionDuGroupe(st)?.lieu).toBe('pb');
    expect(st.party[0].wounds.current).toBe(12); // soin total (non-régression sans munition logée)
    expect(faitsDe(st.journal).filter((f) => f.genre === 'blessures')).toEqual([expect.objectContaining({ cible: h.id, valeur: 7 })]);
  });

  it('Péripétie seed 3 : guérison complète, munition logée plafonne le soin (LDB 62 l.248)', () => {
    seedBattleRng(3);
    const h = hero({ wounds: blessuresDeBase(12, 5), conditions: [{ id: 'munition-logee', value: 1 }] });
    setup(map({ km: 12, perilDie: 8 }), [h]);
    poserLesTablesDuVoyage(PERIPETIE_REPOSANTE);
    get().partirEnVoyage('r1', 'pied');
    drainCascade();
    const st = get();
    expect(st.party[0].wounds.current).toBe(11); // plafonné à max−1
    expect(faitsDe(st.journal).filter((f) => f.genre === 'blessures')).toEqual([expect.objectContaining({ cible: h.id, valeur: 6 })]);
  });

  it('Rencontre seed 7 : Succès Impressionnant → Rencontre positive de guérison complète (routé par applyHealWounds, #473)', () => {
    allumerLesEtapes();
    seedBattleRng(7);
    const h = hero({ travelRole: { activityId: 'approvisionnement' }, items: [], skills: [{ id: 'survie-en-exterieur', advances: 60 } as any], wounds: blessuresDeBase(12, 5) });
    setup(map({ km: 12, perilDie: 0 }), [h]);
    poserLesTablesDuVoyage(undefined, (c) => (c === 'positives' ? { ...rangeeDeFixture('rencontre-reposante'), ops: GUERISON } : rangeeDeFixture(`rencontre-${c}`)));
    get().partirEnVoyage('r1', 'pied');
    drainCascade();
    const st = get();
    expect(st.party[0].wounds.current).toBe(12); // soin total (non-régression sans munition logée)
    expect(st.journal.map(donneeDe), 'la Rencontre tirée, désignée au journal').toContainEqual({ category: 'effectTableRows', id: 'rencontre-reposante' });
  });

  it('Rencontre seed 7 : « guerisonComplete » avec munition logée → soin plafonné (LDB 62 l.248)', () => {
    allumerLesEtapes();
    seedBattleRng(7);
    const h = hero({ travelRole: { activityId: 'approvisionnement' }, items: [], skills: [{ id: 'survie-en-exterieur', advances: 60 } as any], wounds: blessuresDeBase(12, 5), conditions: [{ id: 'munition-logee', value: 1 }] });
    setup(map({ km: 12, perilDie: 0 }), [h]);
    poserLesTablesDuVoyage(undefined, (c) => (c === 'positives' ? { ...rangeeDeFixture('rencontre-reposante'), ops: GUERISON } : rangeeDeFixture(`rencontre-${c}`)));
    get().partirEnVoyage('r1', 'pied');
    drainCascade();
    const st = get();
    expect(st.party[0].wounds.current).toBe(11); // plafonné à max−1
  });

  it('Rencontre seed 2 : échec d’Approvisionnement → Rencontre dangereuse, une entrée de journal qui la désigne', () => {
    allumerLesEtapes();
    seedBattleRng(2);
    const h = hero({ travelRole: { activityId: 'approvisionnement' }, items: [], skills: [{ id: 'survie-en-exterieur', advances: 0 } as any] });
    setup(map({ km: 12, perilDie: 0 }), [h]);
    poserLesTablesDuVoyage();
    get().partirEnVoyage('r1', 'pied');
    drainCascade();
    expect(get().journal.map(donneeDe).filter((d) => typeof d === 'object' && 'category' in d && d.id === 'rencontre-dangereuses'), 'une Rencontre = une entrée de journal').toEqual([{ category: 'effectTableRows', id: 'rencontre-dangereuses' }]);
  });
});

describe('Rencontre du bilan sous le catalogue du trajet', () => {
  const source = { book: 'livre-des-rencontres', page: 1 };
  const libre: RangeeDEtape = { id: 'temps-libre', label: 'Halte au moulin', min: 1, max: 6, ops: GUERISON };
  const tranquille: RangeeDEtape = { id: 'gue-tranquille', label: 'Le gué', min: 2, max: 8, ops: [] };
  let ambiant: Banc;
  beforeEach(() => { ambiant = ouvrirLeBanc(); });

  function livre(positives: RangeeDEtape[], die = { n: 1, sides: 6 }) {
    const fond = ambiant.getState().catalogue;
    const autre: RangeeDEtape = { min: die.n, max: die.n * die.sides, id: 'passage', label: 'Passage', ops: [] };
    return catalogueDeTest({
      ...bibliothequeDe(fond), regles: fond.composition.regles,
      'books.json': [...fond['books.json'], { id: source.book, type: 'books', label: 'Rencontres au moulin', abbr: 'TEST', langue: 'VF', folder: null }],
      ...LIVRE_DES_PROFILS,
      'tables.json': avecLesTablesDEtape(fond['tables.json'], die, (c) => (c === 'positives' ? positives : c === 'fortuites' ? [autre] : [{ ...autre, id: 'detour' }])),
    });
  }

  /** Le catalogue d'ambiance, celui du processus, ne connaît pas les tables du trajet. */
  function verifierLeRepli() {
    expect(catalogueDu({})).toBe(ambiant.getState().catalogue);
    expect(catalogueDu({})).not.toBe(get().catalogue);
    expect(entreeDe('effectTables', TABLES_D_ETAPE[0], catalogueDu({}))).toBeUndefined();
  }

  function jouerLeBilan(cat: Catalogue) {
    banc.recomposer(cat);
    expect(get().catalogue).toBe(cat);
    verifierLeRepli();
    const h = hero({ wounds: blessuresDeBase(12, 5), conditions: [{ id: 'extenue', value: 1 }] });
    set({ party: [h], worldMap: map({ perilDie: 0 }), journal: [], pendingCascade: null, travelPlan: {
      routeId: 'r1', fromPlaceId: lieuDeTest('pa'), toPlaceId: lieuDeTest('pb'), mode: 'pied', hoursPerDay: 6, km: 12, kmDone: 0, diseasesAtStart: [], interrupted: false, etapes: 1,
      postes: { [h.id]: { activityId: 'plein-air' } },
    } });
    const steps = buildStageSteps(get, set, 'groupe', 'beau', 'ete', 0);
    const plan = garanti(get().travelPlan, 'r1', 'trajet');
    const stage = garanti(plan.stage, plan.routeId, 'étape');
    set({ travelPlan: { ...plan, stage: { ...stage, results: [{
      activityId: 'plein-air', actorId: h.id, roll: 14, target: 54, sl: 4, success: true, extenue: false, ops: [], stageOutcome: 'suppressExposure',
    }] } } });
    const bilan = garanti(steps.find((e) => e.kind === 'etapeBilan'), 'r1', 'bilan');
    set({ pendingCascade: cascadeDeTest([bilan]) });
    get().jetValider('cascade');
  }

  function rencontreCourante() {
    const p = garanti(get().pendingCascade, 'r1', 'cascade');
    const rencontre = p.participants[p.cursor];
    expect(rencontre.kind).toBe('rencontreDeVoyage');
    expect(rencontre.table?.tableId, 'la réussite d’Activité tire la table positive').toBe(TABLES_D_ETAPE[0]);
    return rencontre;
  }

  function lancer(faces: number[], sides: number, entree: RangeeDEtape) {
    verifierLeRepli();
    const rencontre = rencontreCourante();
    expect(rencontre.table?.result ?? null).toBeNull();
    expect(FLOWS.cascadeTirage.picker?.(rencontre, undefined, get())).toMatchObject({ tirage: { des: { n: faces.length, sides } } });
    expect(get().travelPlan?.evenements ?? []).toEqual([]);
    const des = vi.spyOn(battleRng(), 'int').mockImplementation(desEnSuite(faces).int);
    try {
      get().jetLancer('cascadeTirage', rencontre.id);
      expect(des.mock.calls).toEqual(faces.map(() => [1, sides]));
      expect(rencontreCourante().table?.result).toEqual({
        roll: 5, die: 5, id: entree.id, lines: [entree.label],
      });
    } finally {
      des.mockRestore();
    }
  }

  function sansTirage(geste: () => void) {
    const des = vi.spyOn(battleRng(), 'int').mockImplementation(aucunDe.int);
    try {
      geste();
      expect(des).not.toHaveBeenCalled();
    } finally {
      des.mockRestore();
    }
  }

  function valider(entree: RangeeDEtape, repos: boolean) {
    verifierLeRepli();
    sansTirage(() => get().jetValider('cascade'));
    expect(get().travelPlan?.evenements).toEqual([{
      source: { table: TABLES_D_ETAPE[0], id: entree.id }, title: entree.label,
      jet: { naturel: 5, effectif: 5 }, tone: 'reussite',
    }]);
    const designees = get().journal.map(donneeDe).filter((d) => typeof d === 'object' && 'category' in d && d.id === entree.id);
    expect(designees, 'la rangée tirée, une fois au journal').toHaveLength(1);
    expect(get().party[0].wounds.current).toBe(repos ? 12 : 5);
    expect(get().party[0].conditions.some((c) => c.id === 'extenue')).toBe(!repos);
  }

  it('le bilan ouvre la table du trajet et le jet validé en applique une fois la rangée', () => {
    const a = livre([libre]);
    const b = livre([tranquille], { n: 2, sides: 4 });
    const jouer = (cat: Catalogue, faces: number[], sides: number, entree: RangeeDEtape, repos: boolean) => {
      sansTirage(() => jouerLeBilan(cat));
      lancer(faces, sides, entree);
      valider(entree, repos);
    };
    jouer(a, [5], 6, libre, true);
    jouer(b, [2, 3], 4, tranquille, false);
    jouer(a, [5], 6, libre, true);
  });

  it('la validation relit l’id joué après le déplacement de sa bande et la modification de son issue', () => {
    jouerLeBilan(livre([libre]));
    lancer([5], 6, libre);
    const deplacee: RangeeDEtape = { id: libre.id, label: libre.label, min: 1, max: 4, ops: [] };
    banc.recomposer(livre([deplacee, { ...tranquille, min: 5, max: 6, ops: GUERISON }]));
    valider(deplacee, false);
  });

  it('à la reprise du résultat, l’id retiré ne produit plus d’événement', () => {
    jouerLeBilan(livre([libre]));
    lancer([5], 6, libre);
    banc.recomposer(livre([{ ...tranquille, min: 1, max: 6 }]));
    sansTirage(() => get().jetValider('cascade'));
    expect(get().travelPlan?.evenements ?? []).toEqual([]);
    expect(get().party[0].wounds.current).toBe(5);
    expect(get().party[0].conditions.some((c) => c.id === 'extenue')).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────────────────────────────────────
// #4005 — L'ÉVÉNEMENT DU JOUR : la Rencontre tirée vit sur le trajet (`TravelPlan.evenements`), servie à l'hôte
// par `voyageEnVue`, puis rangée une fois dans le jour clos à chaque sortie (halte, arrivée, interruption).
// ─────────────────────────────────────────────────────────────────────────────────────────────
describe('#4005 — la Rencontre tirée est l’événement du jour, rangé à la sortie du jour', () => {
  const DANGEREUSES = TABLES_D_ETAPE[2];
  const territoire = () => garanti(entreeDe('effectTables', DANGEREUSES, get().catalogue)?.entries[0], DANGEREUSES, 'rangée');
  /** Une péripétie d'auteur à 100 % : une étape du jour APRÈS la Rencontre, qui garde la journée ouverte. */
  const colporteur: RoutePeril = { label: 'Un colporteur partage la route.', chance: 100, effects: [{ type: 'journal', desc: 'Il vend des amulettes.' }] };
  /** Ouvre le jour de la Rencontre de la graine 2 (échec d'Approvisionnement → « Territoire hostile ») et avance pas à
   *  pas jusqu'à ce que l'étape de Rencontre soit appliquée, la journée encore ouverte. */
  function jourDeRencontre(wm: WorldMap): void {
    allumerLesEtapes();
    seedBattleRng(2);
    setup(wm, [hero({ travelRole: { activityId: 'approvisionnement' }, items: [ration('r1'), ration('r2')], skills: [{ id: 'survie-en-exterieur', advances: 0 } as any] })]);
    poserLesTablesDuVoyage();
    get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
    expect(voyageEnVue(get())!.evenements, 'un jour sans événement sert une liste vide').toEqual([]);
    const tiree = () => get().pendingCascade?.participants.some((st) => st.kind === 'rencontreDeVoyage' && st.committed);
    for (let i = 0; i < 40 && get().pendingCascade && !tiree(); i++) avanceEtapeCascade(get);
    expect(tiree(), 'la Rencontre est appliquée, la journée encore ouverte').toBe(true);
  }
  const evenementAttendu = () => expect.objectContaining({ source: { table: DANGEREUSES, id: territoire().id }, title: territoire().label, tone: 'echec' });

  it('halte : servie par `voyageEnVue` pendant le jour (source, titre, jet, dé de la table, ton), puis rangée une fois au jour clos', () => {
    jourDeRencontre(map({ km: 30, perilDie: 0, perils: [colporteur] }));
    const servis = voyageEnVue(get())!.evenements;
    expect(servis).toEqual([evenementAttendu()]);
    expect(servis[0].de, 'le dé de la table de Rencontre').toEqual({ n: 1, sides: 100 });
    const jet = servis[0].jet!;
    expect(jet.effectif, 'sans modificateur, le dé effectif est le naturel').toBe(jet.naturel);
    expect(jet.effectif, 'le dé effectif tombe dans la rangée').toBeGreaterThanOrEqual(territoire().min!);
    expect(jet.effectif).toBeLessThanOrEqual(territoire().max!);
    drainCascade();
    expect(get().pendingRest, 'la journée va à la halte').toBeTruthy();
    expect(voyageEnVue(get())!.evenements, 'le trajet n’en sert plus').toEqual([]);
    expect(get().travelPlan!.log!.slice(-1)[0].events).toEqual([evenementAttendu()]);
  });

  it('arrivée le jour de la Rencontre (12 km) : l’événement est dans le jour du bilan d’arrivée, une fois', () => {
    jourDeRencontre(map({ km: 12, perilDie: 0, perils: [colporteur] }));
    drainCascade();
    expect(get().travelPlan, 'arrivé').toBeNull();
    expect(get().travelRecap!.status).toBe('arrived');
    expect(get().travelRecap!.days.flatMap((j) => j.events ?? [])).toEqual([evenementAttendu()]);
    const [journee] = recitEnVue(get())!.journees;
    expect(journee.evenements, 'le récit publie la journée d’arrivée et son événement, avec le dé de sa table').toEqual([expect.objectContaining({ source: { table: DANGEREUSES, id: territoire().id }, de: { n: 1, sides: 100 } })]);
    expect(Object.keys(journee.meteo!).sort(), 'la météo d’Étape par son id et son nom, sans son jet').toEqual(['id', 'nom']);
    expect(journee.lignes, 'les lignes structurées du jour, telles quelles').toEqual(get().travelRecap!.days[0].lines);
  });

  it('interruption puis reprise : l’événement reste avec le jour interrompu et ne fuit pas dans le jour repris', () => {
    jourDeRencontre(map({ km: 60, perilDie: 0, perils: [{ label: 'Brigands !', chance: 100, effects: [{ type: 'transition', scene: { id: 'lieu-b-scene' } }] }] }));
    drainCascade();
    expect(get().travelPlan!.interrupted, 'la péripétie interrompt le jour de la Rencontre').toBe(true);
    expect(recitEnVue(get()), 'la transition différée attend : les lieux du récit se nomment par la carte').toMatchObject({ issue: 'embuscade', depart: 'pa', arrivee: 'pb', de: 'A', vers: 'B' });
    get().fenetreFermer('recitDeVoyage');
    expect(get().scene?.id, 'l’acquittement joue la transition différée').toBe('lieu-b-scene');
    // route sans péripétie : la reprise ouvre le jour suivant (patron de `travel.hors-store.test.ts`)
    set({ worldMap: { ...get().worldMap!, routes: get().worldMap!.routes.map((x) => ({ ...x, perils: [] })) } });
    get().reprendreLeVoyage();
    expect(get().travelPlan!.log!.slice(-1)[0].events, 'le jour interrompu, clos au log, porte l’événement').toEqual([evenementAttendu()]);
    expect(voyageEnVue(get())!.evenements, 'le jour repris ne l’hérite pas').toEqual([]);
  });
});

// ─────────────────────────────────────────────────────────────────────────────────────────────
// (c) ENCHAÎNEMENT : jour → halte de nuit → reprise → arrivée.
// ─────────────────────────────────────────────────────────────────────────────────────────────
describe('enchaînement JOUR → halte de nuit → reprise → arrivée', () => {

  it('trajet long (30 km) avec Étapes : le jour ouvre la cascade, sa clôture pose la halte de nuit', () => {
    allumerLesEtapes();
    seedBattleRng(1);
    const h = hero({ travelRole: { activityId: 'approvisionnement' }, items: [ration('r1'), ration('r2')], skills: [{ id: 'survie-en-exterieur', advances: 40 } as any] });
    setup(map({ km: 30, perilDie: 0 }), [h]);
    get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
    // Le jour ouvre la cascade travelDay ; sa clôture pose la halte de nuit (30 km > 24 km/jour).
    expect(get().pendingCascade?.purpose).toBe('travelDay');
    drainCascade();
    expect(get().pendingRest).toBeTruthy();
    expect(get().scene?.id).toBe('lieu-a-scene'); // toujours en route
    // Dormir puis reprendre : arrivée.
    runToEnd();
    expect(get().travelPlan).toBeNull();
    expect(positionDuGroupe(get())?.lieu).toBe('pb');
  });

  it.each([true, false])('pendant la halte, l’incubation acquise en route attend l’arrivée seulement par Étapes (%s)', (etapes) => {
    banc.recomposer(avecLesProfils(catalogueDuBanc({ 'voyage-etapes': etapes })));
    seedBattleRng(1);
    const rhume = (incubation = 1) => contractDisease('rhume-commun', { incubation: enJours(incubation), duration: enJours(5) })!;
    const auDepart = hero({ id: 'ancien', diseases: [rhume()], items: [ration('ancien')] });
    const enRoute = hero({ id: 'nouveau', items: [ration('nouveau')] });
    // 60 km : le lendemain de la halte est encore en route.
    setup(map({ km: 60 }), [auDepart, enRoute]);
    get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
    drainCascade();
    expect(get().pendingRest).toBeTruthy();

    set({ party: get().party.map((h) => h.id === enRoute.id ? { ...h, diseases: [rhume(0.25)] } : h) });
    const phase = (id: string) => get().party.find((h) => h.id === id)?.diseases?.[0]?.phase;
    get().fenetreValider('repos');
    // LDB 09 l.552
    for (let i = 0; i < 6 && get().pendingCascade?.participants[0]?.kind === 'campement'; i++) avanceEtapeCascade(get);
    expect(phase(auDepart.id)).toBe('active');
    expect(phase(enRoute.id)).toBe(etapes ? 'incubation' : 'active');
    runToEnd();
    expect(positionDuGroupe(get())?.lieu).toBe('pb');
    expect(phase(enRoute.id)).toBe('active');
  });

  it('péripétie de transition pendant le jour : le voyage est INTERROMPU (recap.then), pas de halte', () => {
    seedBattleRng(1);
    const h = hero({ items: [ration('r1')] });
    setup(map({ km: 30, perils: [{ label: 'Brigands !', chance: 100, effects: [{ type: 'transition', scene: { id: 'lieu-b-scene' } }] }] }), [h]);
    get().partirEnVoyage('r1', 'pied');
    drainCascade();
    const st = get();
    expect(st.scene?.id).toBe('lieu-a-scene'); // différé derrière le récit
    expect(st.travelRecap?.then?.kind).toBe('effects');
    expect(st.travelPlan?.interrupted).toBe(true);
    expect(st.pendingRest).toBeFalsy(); // interrompu → pas de halte de nuit
  });
});

// ─────────────────────────────────────────────────────────────────────────────────────────────
// #270 — Attelage FORCÉ (allure « galop », EDOC 044 l.48) : le Test de Conduite d'attelage au km est une chaîne
// d'étapes `rythmeForceATerre` (cascade `travelDay`), que le siège du conducteur joue, ou que la journée joue d'office.
// ─────────────────────────────────────────────────────────────────────────────────────────────
describe('#270 — allure forcée (attelage) : une seule chaîne d’étapes, tenue ou non par un humain', () => {
  function forcedRoute(km: number): WorldMap {
    return { id: 'c', label: 'c', places: [
      { id: lieuDeTest('pa'), label: 'A', pos: { x: 0, y: 0 }, scene: { id: 'lieu-a-scene' } },
      { id: lieuDeTest('pb'), label: 'B', pos: { x: 70, y: 0 }, scene: { id: 'lieu-b-scene' } },
    ], routes: [{ id: 'r1', a: { id: lieuDeTest('pa') }, b: { id: lieuDeTest('pb') }, km, modes: ['diligence', 'pied'], perilDie: 0 }] };
  }

  it('conducteur JOUEUR (humanControlled) → la cascade travelDay s’ouvre sur une étape rythmeForceATerre influençable', () => {
    reglerLaPartie('voyage-allures', true);
    seedBattleRng(1);
    const h = hero({ id: 'h', skills: [{ id: 'conduite-d-attelage', advances: 40 } as any] });
    banc.setState({ party: [h], gameTime: campaignStart(), travelPlan: null, pendingRest: null, pendingCascade: null, travelRecap: null, journal: [] });
    get().chargerLeProjet({ scenes: [sceneA(), sceneB()], entryId: 'lieu-a-scene', worldMap: forcedRoute(20), projet: null });
    banc.setState({ gameTime: campaignStart() });
    creditBourse(get, set, 'h', { gold: 500, silver: 0, brass: 0 }); // passage de l'attelage (dépense de groupe)
    get().partirEnVoyage('r1', 'diligence', { allure: 'galop', cadence: 'jourParJour' });
    const pc = get().pendingCascade;
    expect(pc?.purpose).toBe('travelDay');
    const first = pc!.participants[0];
    expect(first.kind).toBe('rythmeForceATerre');
    expect(first.result ?? null).toBeNull(); // pas encore roulé → influençable (Chance/Résilience)
  });

  it('conducteur SANS pilote humain (aiControlled) → la journée joue la même chaîne, son jet et le retour au pas au journal', () => {
    reglerLaPartie('voyage-allures', true);
    seedBattleRng(1);
    const h = hero({ id: 'h', aiControlled: true, skills: [{ id: 'conduite-d-attelage', advances: 40 } as any] });
    banc.setState({ party: [h], gameTime: campaignStart(), travelPlan: null, pendingRest: null, pendingCascade: null, travelRecap: null, journal: [] });
    get().chargerLeProjet({ scenes: [sceneA(), sceneB()], entryId: 'lieu-a-scene', worldMap: forcedRoute(20), projet: null });
    banc.setState({ gameTime: campaignStart() });
    creditBourse(get, set, 'h', { gold: 500, silver: 0, brass: 0 }); // passage de l'attelage (dépense de groupe)
    get().partirEnVoyage('r1', 'diligence', { allure: 'galop' });
    expect(draineEtapes(get).map((e) => e.kind), 'aucune fenêtre au conducteur').not.toContain('rythmeForceATerre');
    const auPas = expect.objectContaining({ sorte: 'geste', acteur: { id: 'h', nom: nomDe(h) }, geste: { verbe: 'repasserAuPas' } });
    expect(get().journal, 'le jet que personne n’a vu').toContainEqual(jetDe({ skill: 'conduite-d-attelage' }, { nom: nomDe(h) }, { reussi: false }));
    expect(get().journal, 'et le retour au pas qui le suit').toContainEqual(auPas);
    expect(get().travelRecap!.days.flatMap((d) => d.lines), 'que le récap du jour montre aussi').toContainEqual({ entree: auPas, phase: 'route' });
  });

  it('aucun conducteur ne peut tenter la Conduite d’attelage (Inconscient) → la journée suit la cadence de base (LDB 16 l.113)', () => {
    reglerLaPartie('voyage-allures', true);
    seedBattleRng(1);
    const h = hero({ id: 'h', aiControlled: true, conditions: [{ id: 'inconscient', value: 1 }] as never, skills: [{ id: 'conduite-d-attelage', advances: 40 } as any] });
    banc.setState({ party: [h], gameTime: campaignStart(), travelPlan: null, pendingRest: null, pendingCascade: null, travelRecap: null, journal: [] });
    get().chargerLeProjet({ scenes: [sceneA(), sceneB()], entryId: 'lieu-a-scene', worldMap: forcedRoute(20), projet: null });
    banc.setState({ gameTime: campaignStart() });
    creditBourse(get, set, 'h', { gold: 500, silver: 0, brass: 0 });
    get().partirEnVoyage('r1', 'diligence', { allure: 'galop' });
    expect(get().pendingCascade).toBeNull();
    expect(get().gameTime, 'la journée a roulé').toBeGreaterThan(campaignStart());
    expect(get().journal.filter((e) => e.sorte === 'jet'), 'aucun Test de Conduite d’attelage au pas de course').toEqual([]);
  });
});

// ─────────────────────────────────────────────────────────────────────────────────────────────
// #341, #7490 : l'épreuve de traversée d'un temps (Neige EDOC 052 l.39, Blizzard EDOC 052 l.80) à l'ouverture de l'Étape, distincte de
// l'Exposition de fin d'Étape ; et le détail des modificateurs sur les rangées de bande d'Activité.
// ─────────────────────────────────────────────────────────────────────────────────────────────
describe('#341 — épreuve de traversée d’un temps à l’ouverture de l’Étape', () => {
  /** Ouvre l'épreuve du temps `temps` et rend la bande de Tests qu'elle a poussée. */
  const ouvrirLEpreuve = (temps: Weather) => {
    startCascade(get, set, { title: fixtureText('Traversée'), purpose: 'travelDay', steps: etapeDeLEpreuve(get(), 'groupe', temps, 0) });
    if (!get().pendingCascade?.participants.some((s) => s.kind === 'testDeChacun')) get().jetValider('cascade');
    return garanti(get().pendingCascade?.participants.find((s) => s.kind === 'testDeChacun'), temps, 'bande de l’épreuve');
  };

  it('Neige : une rangée par héros en route, enjeu VERBATIM EDOC, cible = Résistance + Accessible', () => {
    set({ party: [hero({ id: 'h1' }), hero({ id: 'h2' })], pendingCascade: null });
    const step = ouvrirLEpreuve('neige');
    expect(step.participants?.map((p) => p.id)).toEqual(['h1', 'h2']);
    const enjeu = step.stake!;
    expect('key' in enjeu && texteDeLEnjeu(enjeu.key, get().catalogue)?.texte).toContain('Résistance Accessible (+20)'); // enjeu verbatim (EDOC 052 l.39)
    const p0 = step.participants![0];
    expect(p0.target).toBe(Math.min(99, p0.base! + 20));
    expect(p0.difficulty).toBe('accessible');
    expect(p0.mods ?? []).toEqual([]);
  });

  it('un temps sans épreuve ne pose aucune étape ; le Blizzard en pose une', () => {
    set({ party: [hero({ id: 'h1' })] });
    expect((['blizzard', 'beau', 'pluie'] as const).map((w) => etapeDeLEpreuve(get(), 'groupe', w, 0).length)).toEqual([1, 0, 0]);
  });

  it('l’épreuve ratée laisse son porteur Exténué, et lui seul', () => {
    set({ party: [hero({ id: 'h1' }), hero({ id: 'h2' })], pendingCascade: null, journal: [] });
    const step = ouvrirLEpreuve('neige');
    const participants = step.participants!.map((p, i) => ({ ...p, result: { roll: i ? 1 : 99, target: p.target!, sl: drFixe(i ? 4 : -4), success: verdictFixe(!!i) } }));
    const pc = get().pendingCascade!;
    set({ pendingCascade: { ...pc, participants: pc.participants.map((x) => (x.id === step.id ? { ...x, participants } : x)) } });
    get().jetValider('cascade');
    expect(get().party.map((h) => h.conditions.some((c) => c.id === 'extenue'))).toEqual([true, false]);
    expect(faitsDe(get().journal)).toContainEqual(faitDEtat('h1', 'extenue')); // #4574
  });
});

describe('#341 — breakdown de mods sur les rangées BATCH d’activité (source unique avec le mono)', () => {
  it('Pluie diluvienne : Plein air porte la ligne « Météo » ; carto (Métier=Dex) la ligne « Tests physiques »', () => {
    allumerLesEtapes();
    const hOut = hero({ id: 'hOut', travelRole: { activityId: 'plein-air' }, skills: [{ id: 'survie-en-exterieur', advances: 20 } as never] });
    const hCarto = hero({ id: 'hCarto', travelRole: { activityId: 'etablir-cartes' }, skills: [{ id: 'metier', spec: 'cartographe', advances: 20 } as never] });
    set({ party: [hOut, hCarto], travelPlan: {
      routeId: 'r1', fromPlaceId: 'pa', toPlaceId: 'pb', mode: 'pied', hoursPerDay: 6, km: 12, kmDone: 0, diseasesAtStart: [], interrupted: false, etapes: 1,
      postes: { hOut: { activityId: 'plein-air' }, hCarto: { activityId: 'etablir-cartes' } },
    } as never });
    const steps = buildStageSteps(get, set, 'groupe', 'pluie-diluvienne', 'ete', 0);
    const batch = steps.find((s) => s.kind === 'etapePosteEnBande')!;
    const outPart = batch.participants!.find((p) => p.id === 'hOut')!;
    const cartoPart = batch.participants!.find((p) => p.id === 'hCarto')!;
    expect(cartoPart.teste).toEqual({ skill: { id: 'metier', spec: 'cartographe' } });
    expect(outPart.mods?.filter((m) => m.ref?.category === 'weatherConditions').map((m) => m.value)).toEqual([-20]); // Plein air -20 (EDOC 053 l.15)
    expect(lignesDe(cartoPart.mods, { category: 'weatherConditions', id: 'pluie-diluvienne' }).map((m) => m.value)).toEqual([-10]); // EDOC 052 l.35, carac Dex
  });

  /** #1153 L2bis (sonde du juge B3) : la rangée batch monte sa ligne par le MONTEUR — un `mods` posé
   *  APRÈS l'étalement l'écrasait, et l'écart météo repartait en chip « autres ». */
  it('la rangée d’Étape n’a AUCUNE part anonyme : base nue, chips météo, cible et écrêtage du monteur', () => {
    allumerLesEtapes();
    const hOut = hero({ id: 'hOut', travelRole: { activityId: 'plein-air' }, skills: [{ id: 'survie-en-exterieur', advances: 20 } as never] });
    const hCarto = hero({ id: 'hCarto', travelRole: { activityId: 'etablir-cartes' }, skills: [{ id: 'metier', spec: 'cartographe', advances: 20 } as never] });
    set({ party: [hOut, hCarto], travelPlan: {
      routeId: 'r1', fromPlaceId: 'pa', toPlaceId: 'pb', mode: 'pied', hoursPerDay: 6, km: 12, kmDone: 0, diseasesAtStart: [], interrupted: false, etapes: 1,
      postes: { hOut: { activityId: 'plein-air' }, hCarto: { activityId: 'etablir-cartes' } },
    } as never });
    const batch = buildStageSteps(get, set, 'groupe', 'pluie-diluvienne', 'ete', 0).find((s) => s.kind === 'etapePosteEnBande')!;
    expect(batch.participants!.length).toBeGreaterThan(1);
    for (const part of batch.participants!) {
      const st = { base: part.base, target: part.target, mods: part.mods, difficulty: part.difficulty, clamped: part.clamped } as never;
      expect(inexplique(st), `rangée ${part.id} : chip « autres » = un monteur qui ment`).toBe(0);
      // …et les chips météo sont bien LÀ (le résidu nul ne vient pas d'une ligne vidée de ses mods).
      expect(part.mods?.length ?? 0).toBeGreaterThan(0);
    }
  });
});

/**
 * #1153 L2bis — l'étape-jet insérée par une péripétie pose le Niveau de Compétence NU (`LDB 09 l.17`)
 * et sort le Soutien (LDB 12 l.187-200) en ligne de mod NOMMÉE ; la CIBLE reste dérivée de la valeur
 * SOUTENUE (l.189-190), au point près. Un meneur sous ÉTAT le PROUVE : la pénalité d'État sépare la
 * nue (`skillBaseValue`) de la valeur jetée (`testValue`), qu'une base fondue confondrait.
 */
describe('Péripétie terrestre — base NUE + Soutien NOMMÉ, cible invariante (#1153 L2bis)', () => {
  /** La rangée `rangeeId` de la table des péripéties (LDB 51 l.210-221) tirée : son applier joue sa conséquence, dont le
   *  Test attend le joueur. */
  const peripetieTestee = (rangeeId: string) => {
    const step = { id: 'p', kind: 'rencontreDeVoyage', table: { tableId: 'peripeties', result: { id: rangeeId, roll: 4, die: 4, lines: [] } } } as never;
    applierDe('rencontreDeVoyage')!(get, set, step, undefined, { steps: [step], index: 0 });
    return garanti(testOuvert(get()), rangeeId, 'Test de la péripétie');
  };

  it('Péripétie au Test de Survie : `base` = Survie NUE du meneur EMPOISONNÉ, chip « Soutien », cible = valeur soutenue', () => {
    const lead = hero({ id: 'lead', skills: [{ id: 'survie-en-exterieur', advances: 25 } as never], conditions: [{ id: 'empoisonne', value: 1 }] as never });
    // DEUX soutiens (+20) : le Soutien ne compense pas exactement l'État (−10), donc une base FONDUE
    // ne peut pas se faire passer pour la nue par coïncidence arithmétique.
    const aide = hero({ id: 'aide', skills: [{ id: 'survie-en-exterieur', advances: 3 } as never] });
    const aide2 = hero({ id: 'aide2', skills: [{ id: 'survie-en-exterieur', advances: 2 } as never] });
    setup(map({ perilDie: 8 }), [lead, aide, aide2]);
    poserLesTablesDuVoyage(PERIPETIE_EREINTANTE);
    set({ travelPlan: { routeId: 'r1', fromPlaceId: 'pa', toPlaceId: 'pb', mode: 'pied', hoursPerDay: 6, km: 12, kmDone: 0, diseasesAtStart: [], interrupted: false } as never });

    const nue = skillBaseValue(lead, { skill: { id: 'survie-en-exterieur' } });
    const jetee = testValue(lead, { skill: { id: 'survie-en-exterieur' } });
    expect(jetee, 'l’État mord le jet, pas le Niveau de Compétence').toBeLessThan(nue);
    const soutien = testeurPrevu({ membres: get().party, impose: lead }, { skill: { id: 'survie-en-exterieur' } })!.support;
    expect(soutien.bonus, 'le camarade éligible soutient (EDOC 054 l.16)').toBeGreaterThan(0);

    const st = peripetieTestee('peripetie-ereintante');
    expect(st.actorId).toBe('lead');
    expect(st.base, 'Niveau de Compétence NU (LDB 09 l.17)').toBe(nue);
    expect(soutienDe(st), 'le Soutien est une ligne de mod NOMMÉE').toBe(soutien.bonus);
    // CIBLE INVARIANTE : la valeur SOUTENUE + la Difficulté Accessible (+20) — inchangée par la migration.
    expect(st.target).toBe(jetee + soutien.bonus + modificateurDeDifficulte('accessible', '4e'));
    // CLIQUET « zéro chip anonyme » : l'État est NOMMÉ lui aussi, il ne reste aucun écart muet.
    expect(inexplique(st), 'aucune chip « autres » : États compris, tout est nommé').toBe(0);
  });
});

/**
 * #1153 L2bis (sondes du juge B1/B4) — l'attelage forcé au fil des kilomètres : chaque km REDEMANDE le
 * même Test de Conduite d'attelage, avec le MÊME conducteur soutenu (`LDB 12 l.189` : « le Personnage
 * qui possède la plus forte chance de réussite lance les dés. Chaque Personnage qui apporte son
 * soutien octroie un bonus de +10 au Test ») — les passagers sont adjacents (l.196) et ce Test n'est
 * pas une résistance (l.197). La pénalité de −10/km (`EDOC 044 l.48`) est fondue dans la valeur et
 * NOMMÉE une seule fois.
 */
describe('#1153 — allure forcée : km suivant et reprise de contrôle, une seule grandeur', () => {
  beforeEach(() => setDesFixes(true));
  afterEach(() => resetDesFixes());
  function attelage(avances: number): { lead: Combatant; aide: Combatant } {
    const lead = hero({ id: 'lead', label: 'Lead', skills: [{ id: 'conduite-d-attelage', advances: avances } as never] });
    const aide = hero({ id: 'aide', label: 'Aide', skills: [{ id: 'conduite-d-attelage', advances: 5 } as never] });
    return { lead, aide };
  }

  function ouvreJournee(avances = 40): void {
    reglerLaPartie('voyage-allures', true);
    seedBattleRng(1);
    const { lead, aide } = attelage(avances);
    banc.setState({ party: [lead, aide], gameTime: campaignStart(), travelPlan: null, pendingRest: null, pendingCascade: null, travelRecap: null, journal: [] });
    get().chargerLeProjet({ scenes: [sceneA(), sceneB()], entryId: 'lieu-a-scene', worldMap: { id: 'c', label: 'c', places: [
      { id: 'pa', label: 'A', pos: { x: 0, y: 0 }, scene: { id: 'lieu-a-scene' } },
      { id: 'pb', label: 'B', pos: { x: 70, y: 0 }, scene: { id: 'lieu-b-scene' } },
    ], routes: [{ id: 'r1', a: { id: 'pa' }, b: { id: 'pb' }, km: 20, modes: ['diligence', 'pied'], perilDie: 0 }] } as WorldMap, projet: null });
    banc.setState({ gameTime: campaignStart() });
    creditBourse(get, set, 'lead', { gold: 500, silver: 0, brass: 0 });
    get().partirEnVoyage('r1', 'diligence', { allure: 'galop', cadence: 'jourParJour' });
  }

  it('1ᵉʳ km : base NUE, Soutien NOMMÉ, aucune chip anonyme', () => {
    ouvreJournee();
    const st = get().pendingCascade!.participants.find((s) => s.kind === 'rythmeForceATerre')!;
    const picked = testeurPrevu({ membres: get().party }, { skill: { id: 'conduite-d-attelage' } })!;
    expect(st.base).toBe(skillBaseValue(get().party.find((h) => h.id === picked.id)!, { skill: { id: 'conduite-d-attelage' } }));
    expect(soutienDe(st)).toBe(picked.support.bonus);
    expect(st.target).toBe(picked.value + modificateurDeDifficulte('intermediaire', '4e'));
    expect(inexplique(st)).toBe(0);
  });

  it('le conducteur que le groupe désigne au 1ᵉʳ km garde les rênes au km suivant (LDB 12 l.189 ; EDOC 044 l.48)', () => {
    ouvreJournee();
    const st = () => get().pendingCascade!.participants.find((s) => s.kind === 'rythmeForceATerre')!;
    expect(st().actorId, 'le plus fort est proposé').toBe('lead');
    get().jetRegler('cascade', 'participants', ['aide'], st().id);
    expect(st().actorId).toBe('aide');
    const designe = st();
    const reussi = { ...designe, result: { roll: 5, target: designe.target!, sl: 3, success: true } } as typeof designe;
    const aide = get().party.find((h) => h.id === 'aide')!;
    const out = applierDe('rythmeForceATerre')!(get, set, reussi, aide, { steps: [reussi], index: 0 });
    const km2 = (out?.insert ?? []).find((s) => s.kind === 'rythmeForceATerre')!;
    expect(km2.actorId).toBe('aide');
    expect(km2.candidats, 'le conducteur ne se désigne qu’une fois').toBeUndefined();
  });

  it('2ᵉ km : le −10/km est NOMMÉ une seule fois et la cible ne le compte pas deux fois (B1)', () => {
    ouvreJournee();
    const st = get().pendingCascade!.participants.find((s) => s.kind === 'rythmeForceATerre')!;
    const picked = testeurPrevu({ membres: get().party }, { skill: { id: 'conduite-d-attelage' } })!;
    // Le km courant RÉUSSIT → l'applier insère le km suivant (`galloped = 1`, pénalité −10).
    const reussi = { ...st, result: { roll: 5, target: st.target!, sl: 3, success: true } } as typeof st;
    const out = applierDe('rythmeForceATerre')!(get, set, reussi, get().party[0], { steps: [reussi], index: 0 });
    const km2 = (out?.insert ?? []).find((s) => s.kind === 'rythmeForceATerre')!;
    expect(km2, 'le kilomètre suivant s’insère').toBeTruthy();
    expect(km2.base, 'base NUE : ni le Soutien ni la pénalité ne s’y cachent').toBe(skillBaseValue(get().party.find((h) => h.id === picked.id)!, { skill: { id: 'conduite-d-attelage' } }));
    expect(lignesDe(km2.mods, refDeRegle('allure-forcee-attelage'))).toEqual([ligneAllureForcee(1)]);
    expect(soutienDe(km2)).toBe(picked.support.bonus);
    expect(km2.target).toBe(picked.value + montantDe(ligneAllureForcee(1)!) + modificateurDeDifficulte('intermediaire', '4e'));
    expect(inexplique(km2), 'aucune chip « autres » : le −10 compte UNE fois').toBe(0);
  });

  it('sous le cœur 5e, le km suivant porte sa pénalité au DR du Test, jamais à sa cible (CRB 116 l.17-19 ; CRB 024 l.58-63)', () => {
    banc = ouvrirLeBanc({ catalogue: catalogueDuJeu5e() });
    ouvreJournee();
    const st = get().pendingCascade!.participants.find((s) => s.kind === 'rythmeForceATerre')!;
    const reussi = { ...st, result: { roll: 5, target: st.target!, sl: 3, success: true } } as typeof st;
    const out = applierDe('rythmeForceATerre')!(get, set, reussi, get().party[0], { steps: [reussi], index: 0 });
    const km2 = (out?.insert ?? []).find((s) => s.kind === 'rythmeForceATerre')!;
    expect([km2.meta?.modificateurDR, km2.target, lignesDe(km2.mods, refDeRegle('allure-forcee-attelage'))]).toEqual([-1, st.target, []]);
  });

  /** La journée jouée, le km raté d'un cheveu et chaque bête tombée à `d100`, son dé de Blessures à 9 ; rend les étapes
   *  des bêtes et le journal. EDOC 044 l.48, l.72 */
  function repasserAuPas(d100: number) {
    ouvreJournee();
    const cible = garanti(get().pendingCascade!.participants[0].target, 'km', 'cible du km');
    const avant = get().journal.length;
    const des: Record<string, number> = { rythmeForceATerre: cible + 1, rythmeForceATerreBete: d100, rythmeForceATerreBeteBlessures: 9 };
    const etapes = draineEtapes(get, 60, (e) => des[e.kind]).filter((e) => e.kind.startsWith('rythmeForceATerreBete'));
    return { etapes, entrees: get().journal.slice(avant) };
  }
  /** Ce que chaque bête du transporteur perd, dans l'ordre du journal : son genre et sa valeur. #6875 */
  const pertesDesBetes = (entrees: readonly EntreeDuJournal[]) => entrees.flatMap((e) => (e.sorte === 'fait' && ['attelage-1', 'attelage-2'].includes(e.fait.cible) && (e.fait.genre === 'etat' || e.fait.genre === 'blessures') ? [[e.fait.genre, e.fait.valeur]] : []));

  it.each([
    ['réussite', 5, []], ['échec', 50, [['etat', 1]]], ['Échec Impressionnant', 90, [['etat', 2]]],
  ] as const)('%s d’une bête repassée au pas : un Test du monde par bête, posé, puis ses États (EDOC 044 l.48, EDOC 044 l.72)', (_nom, d100, attendu) => {
    const { etapes, entrees } = repasserAuPas(d100);
    expect(etapes.map((e) => e.meta?.beteLiee), 'chacune la sienne').toEqual(['attelage-1', 'attelage-2']);
    expect(etapes.map((e) => [e.kind, e.worldOwner, e.target])).toEqual([['rythmeForceATerreBete', true, 45], ['rythmeForceATerreBete', true, 45]]);
    expect(entrees, 'le retour au pas').toContainEqual(expect.objectContaining({ sorte: 'geste', geste: { verbe: 'repasserAuPas' } }));
    expect(pertesDesBetes(entrees)).toEqual([...attendu, ...attendu]);
  });

  it('Échec Stupéfiant d’une bête : son dé de Blessures s’ouvre après son Test, moins son Bonus d’Endurance (EDOC 044 l.72)', () => {
    const { etapes, entrees } = repasserAuPas(100);
    expect(etapes.map((e) => [e.kind, e.de?.spec])).toEqual([
      ['rythmeForceATerreBete', undefined], ['rythmeForceATerreBeteBlessures', { n: 1, sides: 10 }],
      ['rythmeForceATerreBete', undefined], ['rythmeForceATerreBeteBlessures', { n: 1, sides: 10 }],
    ]);
    expect(pertesDesBetes(entrees)).toEqual([['etat', 2], ['blessures', -5], ['etat', 2], ['blessures', -5]]);
  });

  /** L'Échec Stupéfiant (−6 DR) du km ouvert : l'étape du tirage des Problèmes de véhicule, sa rangée `id` tirée. EDOC 044 l.72 */
  function problemeTire(id: string) {
    const st = get().pendingCascade!.participants.find((s) => s.kind === 'rythmeForceATerre')!;
    const rate = { ...st, result: { roll: 99, target: st.target!, sl: -6, success: false } } as typeof st;
    const [tirage, ...reste] = (applierDe('rythmeForceATerre')!(get, set, rate, get().party[0], { steps: [rate], index: 0 })?.insert ?? []).filter((e) => e.kind !== 'rythmeForceATerreBete');
    expect(reste, 'le tirage suit les Tests des bêtes').toEqual([]);
    expect(tirage).toMatchObject({ kind: 'rythmeForceATerreVehicule', actorId: 'lead', table: { tableId: 'problemes-vehicule' } });
    return { ...tirage, table: { ...tirage.table!, result: { id, roll: 1, die: 1, lines: [] } } } as typeof st;
  }
  const jouerLeProbleme = (id: string) => {
    const tiree = problemeTire(id);
    return applierDe('rythmeForceATerreVehicule')!(get, set, tiree, get().party[0], { steps: [tiree], index: 0 });
  };
  const probleme = (id: string) => entreeDeDonnee({ category: 'effectTableRows', id }, { nature: 'problemeDeVehicule', vehicule: nomDe(get().travelPlan!.vehicle!) });
  const coque = () => get().travelPlan!.vehicle!;
  const D2D10 = { n: 2, sides: 10 };
  const desOuverts = () => (get().pendingCascade?.participants ?? []).filter((e) => e.kind === 'operationsDe' && !e.de!.result).map((e) => [e.actorId, e.de!.spec]);
  /** Le km raté de 6 DR, joué par la porte, tire la rangée du d100 `d100` ; rend les entrées dites depuis. EDOC 044 l.72 */
  function raterLeKm(d100: number): readonly EntreeDuJournal[] {
    ouvreJournee(5);
    const avant = get().journal.length;
    const jouees = [100, 50, 50, d100].map((de) => avanceEtapeCascade(get, () => de));
    expect(jouees, 'le km, ses deux bêtes, le tirage du Problème').toEqual(['rythmeForceATerre', 'rythmeForceATerreBete', 'rythmeForceATerreBete', 'rythmeForceATerreVehicule']);
    return get().journal.slice(avant);
  }
  const etatsDe = (c: Combatant) => c.conditions.map((e) => e.id);
  const etapeEnCours = () => get().pendingCascade?.participants[get().pendingCascade!.cursor];

  it('EDOC 044 l.72 — un Échec ordinaire du conducteur ne tire aucun Problème de véhicule', () => {
    ouvreJournee();
    const st = get().pendingCascade!.participants.find((s) => s.kind === 'rythmeForceATerre')!;
    const rate = { ...st, result: { roll: 99, target: st.target!, sl: -5, success: false } } as typeof st;
    expect(applierDe('rythmeForceATerre')!(get, set, rate, get().party[0], { steps: [rate], index: 0 })?.insert?.some((e) => e.kind === 'rythmeForceATerreVehicule')).toBe(false);
  });

  it('EDOC 044 l.103 — plus personne ne peut tenir les rênes : l’attelage Incontrôlable devient un Accident, sans jet', () => {
    ouvreJournee();
    const tiree = problemeTire('incontrolable');
    // Le conducteur et son aide tombent Inconscients pendant le km (LDB 16 l.113).
    banc.setState({ party: get().party.map((h) => ({ ...h, conditions: [...h.conditions, { id: 'inconscient', value: 1 }] })) });
    const out = applierDe('rythmeForceATerreVehicule')!(get, set, tiree, get().party[0], { steps: [tiree], index: 0 });
    expect(out?.insert ?? [], 'aucune reprise de contrôle à jouer').toEqual([]);
    expect(out?.applique?.slice(0, 3)).toEqual([
      probleme('incontrolable'),
      { sorte: 'refus', raison: refusPersonneNePeutTenter({ skill: { id: 'conduite-d-attelage' } }) },
      probleme('accident'),
    ]);
    expect(desOuverts()).toEqual([[undefined, D2D10], ['lead', D2D10], ['aide', D2D10]]);
  });

  it('EDOC 044 l.93 — « Endommagé » : la coque garde ses Blessures, ne roule plus qu’au pas, et nul n’est blessé', () => {
    ouvreJournee();
    const [intacte, indemnes] = [coque().wounds.current, get().party.map((h) => h.wounds.current)];
    const out = jouerLeProbleme('endommage');
    expect(out?.applique?.[0]).toEqual(probleme('endommage'));
    expect(etatsDe(coque())).toEqual(['vehicule-endommage']);
    expect([coque().wounds.current, get().party.map((h) => h.wounds.current)]).toEqual([intacte, indemnes]);
  });

  it('EDOC 044 l.95 — « Cassé » au pas de course se traite comme un Accident : ses dés tombés, la coque hors d’usage, chaque occupant blessé', () => {
    const dites = raterLeKm(80);
    expect(dites.filter((e) => e.sorte === 'donnee')).toMatchObject([probleme('casse'), probleme('accident')]);
    const [intacte, indemnes] = [coque().wounds.current, get().party.map((h) => h.wounds.current)];
    expect(etatsDe(coque()), 'rien avant la chute des dés').toEqual([]);
    expect(desOuverts(), 'la coque et chaque occupant ont le leur').toEqual([[undefined, D2D10], ['lead', D2D10], ['aide', D2D10]]);
    const roulante = coque();
    avanceEtapeCascade(get, () => 20);
    expect(etatsDe(coque())).toEqual(['vehicule-hors-d-usage']);
    expect(coque().wounds.current).toBe(Math.max(0, intacte - (20 - bonus(roulante.characteristics.endurance))));
    for (let pas = 0; pas < 10 && desOuverts().length; pas++) avanceEtapeCascade(get, () => 20);
    draineCascade(get);
    get().party.forEach((h, i) => expect(h.wounds.current, h.id).toBeLessThan(indemnes[i]));
  });

  describe('« Cassé » sans l’Accident de la course (EDOC 044 l.93)', () => {
    poserLeDataset('effectTables', (l) => l.map((table) => (table.id !== TABLES_DE_VOYAGE.vehicule ? table : { ...table, entries: table.entries.map((r) => (r.id === 'casse' ? { ...r, plusViteQueLaMarche: undefined } : r)) })) as never);
    it.each([[95, true], [1, false]])('qui mène l’attelage, seul, tâche de ne pas tomber de 2 mètres : au dé %i, chute %s', (d100, chute) => {
      raterLeKm(80);
      const [avant, roulante] = [get().party.map((h) => h.wounds.current), coque()];
      const epreuves: unknown[] = [];
      for (let e = etapeEnCours(); e && ['operationsDe', 'testDeclencheEnBande', 'chuteDe'].includes(e.kind); e = etapeEnCours()) {
        if (e.kind === 'testDeclencheEnBande') epreuves.push(...e.participants!.map((r) => [r.id, r.teste, r.difficulty]));
        avanceEtapeCascade(get, (x) => (x.de ? 5 : d100));
      }
      expect(epreuves).toEqual([['lead', { skill: { id: 'athletisme' } }, 'intermediaire']]);
      const perdues = get().party.map((h, k) => avant[k] - h.wounds.current);
      expect([perdues[0] > 0, perdues[1], etatsDe(roulante)], 'la Blessure de chacun déjà prise').toEqual([chute, 0, ['vehicule-hors-d-usage']]);
    });
  });

  it('la journée ne s’achève qu’une fois tombé le dernier dé de l’accident (EDOC 044 l.48, l.103)', () => {
    raterLeKm(100);
    for (const reste of [2, 1, 0]) {
      expect(get().travelPlan, 'le trajet attend').not.toBeNull();
      avanceEtapeCascade(get, () => 2);
      expect(desOuverts()).toHaveLength(reste);
    }
    draineCascade(get);
    expect(get().journal[get().journal.length - 1]).toMatchObject({ sorte: 'jalon', jalon: { flux: 'voyage', moment: 'arrivee' } });
  });

  it('reprise de contrôle : MÊME conducteur soutenu que le km, sur les DEUX surfaces (B4)', () => {
    ouvreJournee();
    const st = get().pendingCascade!.participants.find((s) => s.kind === 'rythmeForceATerre')!;
    const picked = testeurPrevu({ membres: get().party }, { skill: { id: 'conduite-d-attelage' } })!;
    // Échec STUPÉFIANT (−6 DR), « Incontrôlable » tiré : l'étape du tirage insère la reprise de contrôle.
    const out = jouerLeProbleme('incontrolable');
    expect(out?.applique).toEqual([probleme('incontrolable')]);
    const control = (out?.insert ?? []).find((s) => s.kind === 'rythmeForceATerreControle') as typeof st | undefined;
    expect(control, 'la reprise de contrôle se joue').toBeTruthy();
    expect(control!.actorId).toBe(picked.id);
    expect(control!.base).toBe(skillBaseValue(get().party.find((h) => h.id === picked.id)!, { skill: { id: 'conduite-d-attelage' } }));
    expect(soutienDe(control!), 'le Soutien s’applique aussi à la reprise (LDB 12 l.189)').toBe(picked.support.bonus);
    expect(control!.target, 'la cible NE dépend PAS de la surface : même valeur soutenue').toBe(picked.value + modificateurDeDifficulte('intermediaire', '4e'));
    expect(inexplique(control!)).toBe(0);
    // Ratée, l'attelage subit l'Accident (EDOC 044 l.103) ; réussie, il ne subit rien.
    const issue = (success: boolean) => {
      const jouee = { ...control!, result: { roll: 50, target: control!.target!, sl: 0, success } } as typeof st;
      return applierDe('rythmeForceATerreControle')!(get, set, jouee, get().party[0], { steps: [jouee], index: 0 })?.applique ?? [];
    };
    expect(issue(true)).toEqual([]);
    expect(etatsDe(coque())).toEqual([]);
    expect(issue(false)[0]).toEqual(probleme('accident'));
    expect(desOuverts()).toEqual([[undefined, D2D10], ['lead', D2D10], ['aide', D2D10]]);
  });
});

// ─────────────────────────────────────────────────────────────────────────────────────────────
// #4006 — sous `jouerLaJournee` (appelé par `runTravelDays`, `travelFlow.ts`), ce que l'applier d'un péril d'auteur ouvre arrête le jour.
// ─────────────────────────────────────────────────────────────────────────────────────────────
describe('péril d’auteur dont l’effet ouvre un nœud de scène sous la journée pilotée (#4006)', () => {
  /** Cadence déférée : aucun siège ne tient les dés du jour, le pilote joue l'applier du péril lui-même. */
  beforeEach(() => { setCadence('rapide'); reglerLaPartie('priere-petites', true); });
  afterEach(() => setCadence('manuel'));
  const drapeau = (flag: string): FlowDeScene => ({ kind: 'effet', effet: { type: 'setFlag', flag } });
  const NOEUDS: { noeud: string; etape: string; reward: FlowDeScene }[] = [
    { noeud: 'test', etape: 'testDeScene', reward: { kind: 'test', test: { characteristic: 'force' }, reussite: drapeau('branche'), echec: drapeau('branche') } },
    { noeud: 'choix', etape: 'choixDeFlux', reward: { kind: 'choix', invite: 'Prier encore', options: [{ id: 'oui', label: 'Oui', flow: drapeau('branche') }, { id: 'non', label: 'Non', flow: drapeau('branche') }] } },
  ];
  /** Le jour : le péril « Sanctuaire » (sa Petite Prière exaucée d'office, Prière à 200 avances, joue le nœud),
   *  puis le péril « Rien », qui ne survient jamais. 30 km : la journée finit sur la halte de nuit. */
  const partir = (reward: FlowDeScene) => {
    seedBattleRng(1);
    const h = hero({ items: [ration('r1')], skills: [{ id: 'priere', characteristic: 'sociabilite', advances: 200 } as any] });
    setup(map({ km: 30, perils: [
      { label: 'Sanctuaire', chance: 100, effects: [{ type: 'petitePriere', heroId: h.id, reward }] },
      { label: 'Rien', chance: 0, effects: [{ type: 'setFlag', flag: 'rien' }] },
    ] }), [h]);
    get().partirEnVoyage('r1', 'pied');
  };
  /** Les traces du dé du péril `libelle` au verdict `verdict` (`unwitnessedTraceLines`). */
  const traces = (libelle: string, verdict: string) => get().journal
    .filter((l) => l.sorte === 'jet' && l.contexte?.id === 'seuil' && l.contexte.verdict === verdict && 'libelle' in l.camp.sujet && l.camp.sujet.libelle === libelle).length;
  const exaucee = () => get().journal.filter((l) => l.sorte === 'de' && l.auMJ).length;
  const jours = () => get().travelPlan?.log?.length ?? 0;

  for (const { noeud, etape, reward } of NOEUDS) it(`nœud \`${noeud}\` : il passe avant la suite du jour, repris une fois à sa clôture, une journée comptée, la halte après`, () => {
    partir(reward);
    expect(exaucee(), `prémisse (${noeud}) : l’applier du péril a joué l’effet`).toBe(1);
    expect(get().pendingCascade?.participants[get().pendingCascade!.cursor]?.kind, `prémisse (${noeud}) : le nœud ouvert tient le slot`).toBe(etape);
    expect(get().suspendedCascades.map((c) => [c.purpose, c.cursor]), `le jour en vol est parqué derrière son péril et le dé de sa prière, sous le nœud (${noeud})`).toEqual([['travelDay', 3]]);

    expect(get().suspendedCascades[0]!.participants[3]!.committed, `la suite du jour attend le nœud (${noeud})`).toBeFalsy();
    expect(traces('Rien', t('seuil.evite')), `le péril suivant n’est pas joué par-dessus (${noeud})`).toBe(0);
    expect(jours(), `aucune journée comptée sous le nœud (${noeud})`).toBe(0);
    expect(get().pendingRest, `aucune halte sous le nœud (${noeud})`).toBeNull();
    for (let i = 0; i < 20 && get().pendingCascade; i++) {
      avanceEtapeCascade(get);
      if (get().flags.branche) break;
    }
    expect(get().flags.branche, `la branche du nœud est jouée (${noeud})`).toBe(true);

    expect(get().pendingCascade, `le jour repris va au bout (${noeud})`).toBeNull();
    expect(get().suspendedCascades, `la pile est vide (${noeud})`).toEqual([]);
    expect(traces('Rien', t('seuil.evite')), `la suite du jour jouée une fois, après le nœud (${noeud})`).toBe(1);
    expect(traces('Sanctuaire', t('seuil.survient')), `le péril ouvrant n’est pas rejoué (${noeud})`).toBe(1);
    expect(exaucee(), `son effet n’est pas rejoué (${noeud})`).toBe(1);
    expect(jours(), `une journée comptée (${noeud})`).toBe(1);
    expect(get().pendingRest, `la halte de nuit s’ouvre après la clôture (${noeud})`).toBeTruthy();
  });

  /** Les deux branches du nœud quittent la scène du départ ; un second péril, qui survient toujours, suit. */
  const quitteLaRoute: FlowDeScene = { kind: 'sequence', etapes: [drapeau('branche'), { kind: 'effet', effet: { type: 'transition', scene: { id: 'lieu-b-scene' } } }] };
  const NOEUDS_QUI_QUITTENT: { noeud: string; reward: FlowDeScene }[] = [
    { noeud: 'test', reward: { kind: 'test', test: { characteristic: 'force' }, reussite: quitteLaRoute, echec: quitteLaRoute } },
    { noeud: 'choix', reward: { kind: 'choix', invite: 'Prier encore', options: [{ id: 'oui', label: 'Oui', flow: quitteLaRoute }, { id: 'non', label: 'Non', flow: quitteLaRoute }] } },
    { noeud: 'si', reward: { kind: 'si', condition: { kind: 'always' }, alors: quitteLaRoute } },
  ];
  for (const cadence of ['rapide', 'manuel'] as const) for (const { noeud, reward } of NOEUDS_QUI_QUITTENT) it(`cadence ${cadence}, nœud \`${noeud}\` dont la branche change de scène : le voyage s’interrompt, sans journée comptée, sans halte, sans péril restant (#4115)`, () => {
    setCadence(cadence);
    seedBattleRng(1);
    const h = hero({ items: [ration('r1')], skills: [{ id: 'priere', characteristic: 'sociabilite', advances: 200 } as any] });
    setup(map({ km: 30, perils: [
      { label: 'Sanctuaire', chance: 100, effects: [{ type: 'petitePriere', heroId: h.id, reward }] },
      { label: 'Encore', chance: 100, effects: [{ type: 'setFlag', flag: 'encore' }] },
    ] }), [h]);
    get().partirEnVoyage('r1', 'pied');
    for (let i = 0; i < 30 && get().pendingCascade; i++) {
      avanceEtapeCascade(get);
    }
    expect(get().flags.branche, `prémisse (${noeud}) : la branche du nœud est jouée`).toBe(true);
    expect(get().scene?.id, `la branche a changé de scène (${noeud})`).toBe('lieu-b-scene');
    expect(get().travelPlan?.interrupted, `le voyage est interrompu (${noeud})`).toBe(true);
    expect(get().travelRecap?.status, `le récit du segment dit l’interruption (${noeud})`).toBe('interrupted');
    expect(jours(), `aucune journée comptée (${noeud})`).toBe(0);
    expect(get().pendingRest, `aucune halte dans la scène d’arrivée (${noeud})`).toBeNull();
    expect(get().flags.encore, `le péril restant n’est pas joué (${noeud})`).toBeUndefined();
    expect([get().pendingCascade, get().suspendedCascades], `rien ne reste en vol (${noeud})`).toEqual([null, []]);
  });

  /** Une transition vers la scène du départ ne la quitte pas : au premier niveau comme dans une branche. */
  const resteIci: FlowDeScene = { kind: 'effet', effet: { type: 'transition', scene: { id: 'lieu-a-scene' } } };
  const RESTENT: { niveau: string; effects: (heroId: string) => Effect[] }[] = [
    { niveau: 'premier niveau', effects: () => [{ type: 'transition', scene: { id: 'lieu-a-scene' } }] },
    { niveau: 'branche `si`', effects: (heroId) => [{ type: 'petitePriere', heroId, reward: { kind: 'si', condition: { kind: 'always' }, alors: resteIci } }] },
  ];
  for (const cadence of ['rapide', 'manuel'] as const) for (const { niveau, effects } of RESTENT) it(`cadence ${cadence}, transition vers la scène du départ (${niveau}) : le voyage continue, une journée comptée, le péril suivant joué (#4115)`, () => {
    setCadence(cadence);
    seedBattleRng(1);
    const h = hero({ items: [ration('r1')], skills: [{ id: 'priere', characteristic: 'sociabilite', advances: 200 } as any] });
    setup(map({ km: 30, perils: [
      { label: 'Sanctuaire', chance: 100, effects: effects(h.id) },
      { label: 'Encore', chance: 100, effects: [{ type: 'setFlag', flag: 'encore' }] },
    ] }), [h]);
    get().partirEnVoyage('r1', 'pied');
    for (let i = 0; i < 30 && get().pendingCascade; i++) {
      avanceEtapeCascade(get);
    }
    expect(get().scene?.id, `prémisse (${niveau}) : le groupe est dans la scène du départ`).toBe('lieu-a-scene');
    expect(get().travelPlan?.interrupted, `le voyage n’est pas interrompu (${niveau})`).toBe(false);
    expect(get().flags.encore, `le péril suivant est joué (${niveau})`).toBe(true);
    expect(jours(), `une journée comptée (${niveau})`).toBe(1);
    expect(get().pendingRest, `la halte de nuit s’ouvre (${niveau})`).toBeTruthy();
  });
});

// ─────────────────────────────────────────────────────────────────────────────────────────────
// #4075 — la journée tenue au SLOT (cadence manuelle) suit la règle de son pilote : ce que l'applier de sa
// DERNIÈRE étape ouvre passe avant son dénouement (`cascade.ts › sequenceDuPiloteAContexteHorsCombat`).
// ─────────────────────────────────────────────────────────────────────────────────────────────
describe('péril d’auteur, dernière étape du jour tenu au slot, dont l’effet ouvre un nœud (#4075)', () => {
  beforeEach(() => reglerLaPartie('priere-petites', true));
  afterEach(() => reglerLaPartie('priere-petites', false));
  const drapeau = (flag: string): FlowDeScene => ({ kind: 'effet', effet: { type: 'setFlag', flag } });
  const priere = (reward: FlowDeScene) => [{ type: 'petitePriere', heroId: 'h', reward }];
  const PERILS: { noeud: string; effects: unknown[] }[] = [
    { noeud: 'Test d’exposition', effects: [{ type: 'exposureNight', kind: 'froid', count: 1, target: 'groupe' }] },
    { noeud: 'choix', effects: priere({ kind: 'choix', invite: 'Prier encore', options: [{ id: 'oui', label: 'Oui', flow: drapeau('branche') }, { id: 'non', label: 'Non', flow: drapeau('branche') }] }) },
    { noeud: 'Test de scène', effects: priere({ kind: 'test', test: { characteristic: 'force' }, reussite: drapeau('branche'), echec: drapeau('branche') }) },
    { noeud: 'poursuite', effects: [{ type: 'startPursuit', partyRole: 'fleeing', distance: 4, skill: { id: 'athletisme' }, foes: [{ id: 'loup' }] }] },
  ];
  const jours = () => get().travelPlan?.log?.length ?? 0;
  const etat = () => { const s = get(); const p = s.pendingCascade; return `slot=${p ? `${p.purpose}@${p.cursor}/${p.participants.length}` : '-'} test=${!!testOuvert(s)} pile=[${s.suspendedCascades.map((c) => `${c.purpose}@${c.cursor}/${c.participants.length}`)}] jours=${jours()} halte=${!!s.pendingRest} combat=${!!s.battle}`; };

  for (const geste of ['Suivant', 'Tout résoudre'] as const) for (const { noeud, effects } of PERILS) {
    it(`${noeud}, par « ${geste} » : la journée se compte et la halte s’ouvre à la clôture du nœud, une fois`, () => {
      seedBattleRng(1);
      const h = hero({ items: [ration('r1')], skills: [{ id: 'priere', characteristic: 'sociabilite', advances: 200 } as any] });
      setup(map({ km: 30, perils: [{ label: 'Péril', chance: 100, effects: effects as any }] }), [h]);
      get().partirEnVoyage('r1', 'pied');
      const jour = get().pendingCascade!;
      expect([jour.purpose, jour.cursor, jour.participants.length], `prémisse : le péril est la dernière étape du jour, au slot (${etat()})`).toEqual(['travelDay', 1, 2]);
      if (geste === 'Suivant') avanceEtapeCascade(get); else get().jetLancer('cascade');
      banc.reprendreTout();
      expect(get().pendingCascade?.purpose ?? (testOuvert(get()) ? 'test' : null), `prémisse : le nœud ouvert tient le slot (${etat()})`).not.toBeNull();
      let tours = 0;
      for (; tours < 80 && get().pendingCascade; tours++) {
        expect(jours(), `aucune journée comptée sous le nœud (${etat()})`).toBe(0);
        expect(get().pendingRest, `aucune halte sous le nœud (${etat()})`).toBeNull();
        expect(get().suspendedCascades.map((c) => [c.purpose, c.cursor === c.participants.length]), `le jour attend en pile, fini (${etat()})`).toEqual([['travelDay', true]]);
        avanceEtapeCascade(get);
        banc.reprendreTout();
      }
      expect(tours, `le nœud s’est clos (${etat()})`).toBeLessThan(80);
      expect(get().suspendedCascades, `la pile est vide (${etat()})`).toEqual([]);
      expect(jours(), `une journée comptée (${etat()})`).toBe(1);
      expect(get().pendingRest, `la halte s’ouvre après la clôture (${etat()})`).toBeTruthy();
    });
  }
});

// ─────────────────────────────────────────────────────────────────────────────────────────────
// #4075 — la révélation émise sous la journée tenue au SLOT (cadence manuelle) ouvre sa fenêtre, comme quand
// le pilote joue l'étape lui-même (`effets/journal.ts › pushReveal`).
// ─────────────────────────────────────────────────────────────────────────────────────────────
describe('péril d’auteur qui émet une révélation, dernière étape du jour tenu au slot : sa carte se montre (#4075)', () => {
  const MALADIE = 'fievre-de-route';
  const label = 'Fièvre de route';
  const titreDeMaladie = t('eff.titreDeMaladie', { disease: label });
  const maladie = { type: 'inflictDisease', disease: MALADIE } as const;
  beforeEach(() => {
    const { catalogue } = get();
    banc.recomposer(catalogueDeTest({
      ...bibliothequeDe(catalogue),
      'maladies.json': [
        ...catalogue['maladies.json'] ?? [],
        {
          id: MALADIE, type: 'maladies', label, desc: 'Une fièvre.',
          source: { book: 'livre-du-banc', page: 1 }, contractDifficulty: 'intermediaire',
          incubation: { dice: { n: 1, sides: 10 }, unite: 'days' },
          duration: { dice: { n: 1, sides: 10 }, unite: 'days' },
          symptoms: [],
        },
      ],
    }));
  });
  const exposition = { type: 'exposureNight', kind: 'froid', count: 1, target: 'groupe' };
  const jours = () => get().travelPlan?.log?.length ?? 0;
  const etat = () => { const s = get(); const p = s.pendingCascade; return `slot=${p ? `${p.purpose}@${p.cursor}/${p.participants.length}` : '-'} pile=[${s.suspendedCascades.map((c) => `${c.purpose}@${c.cursor}/${c.participants.length}`)}] jours=${jours()} halte=${!!s.pendingRest}`; };
  /** Le jour au slot, son péril seule étape, joué par « Suivant » ; puis la cascade jusqu'au slot libre : rend la suite des
   *  séquences tenues au slot (`purpose`, ou le titre pour une carte), sans répétition. Sous elles, aucune journée comptée. */
  const jouerLeJour = (effects: unknown[], auPremierSlot?: () => void) => {
    seedBattleRng(1);
    setup(map({ km: 30, perils: [{ label: 'Péril', chance: 100, effects: effects as any }] }), [hero({ items: [ration('r1')] })]);
    get().partirEnVoyage('r1', 'pied');
    const jour = get().pendingCascade!;
    expect([jour.purpose, jour.cursor, jour.participants.length], `prémisse : le péril est la dernière étape du jour, au slot (${etat()})`).toEqual(['travelDay', 1, 2]);
    avanceEtapeCascade(get);
    banc.reprendreTout();
    auPremierSlot?.();
    const vues: string[] = [];
    for (let i = 0; i < 80 && get().pendingCascade; i++) {
      const p = get().pendingCascade!;
      const vue = p.purpose === 'affichage' ? p.title : p.purpose;
      if (vues[vues.length - 1] !== vue) vues.push(vue);
      expect(jours(), `aucune journée comptée tant que le slot est tenu (${etat()})`).toBe(0);
      expect(get().pendingRest, `aucune halte tant que le slot est tenu (${etat()})`).toBeNull();
      avanceEtapeCascade(get);
      banc.reprendreTout();
    }
    expect(get().suspendedCascades, `la pile est vide (${etat()})`).toEqual([]);
    expect(jours(), `une journée comptée (${etat()})`).toBe(1);
    expect(get().pendingRest, `la halte s’ouvre après la clôture (${etat()})`).toBeTruthy();
    return vues;
  };

  it('A.1 : sous le Test de scène, le départ commandé attend la carte de maladie avant son dénouement', () => {
    const { catalogue } = get();
    banc.recomposer(catalogueDeTest({ ...livreDe(catalogue), regles: { ...catalogue.composition.regles, 'voyage-etapes': false } }));
    seedBattleRng(1);
    setup(map({ km: 30, perils: [{ label: 'Péril', chance: 100, effects: [maladie] }] }), [hero({ items: [ration('r1')] })]);

    const branche: FlowDeScene = { kind: 'effet', effet: { type: 'setFlag', flag: 'test-joue' } };
    runFlow(banc.getState, banc.setState, { kind: 'test', test: { characteristic: 'force' }, reussite: branche, echec: branche });
    expect(get().pendingCascade?.participants.map((s) => s.kind)).toEqual(['testDeScene']);

    get().partirEnVoyage('r1', 'pied', { cadence: 'commande' });
    expect(testOuvert(get())).not.toBeNull();
    expect(get().party[0].diseases?.map((d) => d.id)).toContain(MALADIE);
    expect(get().pendingCascade?.participants.map((s) => s.kind)).toEqual(['testDeScene', 'effet']);
    expect(get().suspendedCascades.map((s) => [s.purpose, s.cursor, s.participants.length])).toEqual([['travelDay', 2, 3]]);
    expect([jours(), get().pendingRest]).toEqual([0, null]);

    get().jetLancer('cascade', idDuTest(get()));
    get().jetValider('cascade');
    banc.reprendreTout();
    expect(get().flags['test-joue']).toBe(true);
    expect(testOuvert(get())).toBeNull();
    const slot = get().pendingCascade;
    expect(slot?.participants[slot.cursor]?.label).toBe(titreDeMaladie);
    expect([jours(), get().pendingRest]).toEqual([0, null]);

    avanceEtapeCascade(get);
    banc.reprendreTout();
    expect(get().pendingCascade).toBeNull();
    expect(get().suspendedCascades).toEqual([]);
    expect(jours()).toBe(1);
    expect(get().pendingRest).toBeTruthy();
  });

  it('[inflictDisease] : la carte de maladie tient le slot, une fois, le jour attend en pile ; fermée, le jour se dénoue une fois', () => {
    const carteAuSlot = () => {
      const carte = get().pendingCascade;
      expect([carte?.purpose, carte?.title, carte?.cursor], `la carte de maladie est au curseur du slot (${etat()})`).toEqual(['affichage', titreDeMaladie, 0]);
      expect(get().suspendedCascades.map((c) => [c.purpose, c.cursor]), `le jour attend en pile, fini (${etat()})`).toEqual([['travelDay', 2]]);
    };
    expect(jouerLeJour([maladie], carteAuSlot), 'la carte, seule, une fois').toEqual([titreDeMaladie]);
  });

  it('[inflictDisease, exposureNight] : la carte de maladie et son dé passent avant le Test d’exposition, puis le jour se dénoue une fois', () => {
    expect(jouerLeJour([maladie, exposition]), 'la carte, puis le Test ; le dé tombe sans fenêtre').toEqual([titreDeMaladie, 'test']);
  });

  it('[exposureNight, inflictDisease] : la carte rejoint le Test, qui n’a pas de pilote, puis le jour se dénoue une fois', () => {
    const carteDansLeTest = () => expect(get().pendingCascade?.participants.map((x) => x.label), `la carte est une étape du Test (${etat()})`).toContain(titreDeMaladie);
    expect(jouerLeJour([exposition, maladie], carteDansLeTest), 'le Test seul, la carte en son sein').toEqual(['test']);
  });

  it('[setTime] qui franchit minuit : la carte d’entretien quotidien tient le slot, une fois, le jour attend en pile ; fermée, le jour se dénoue une fois', () => {
    const carteAuSlot = () => {
      expect([get().pendingCascade?.purpose, get().pendingCascade?.cursor], `la carte d’entretien est au curseur du slot (${etat()})`).toEqual(['upkeep', 0]);
      expect(get().suspendedCascades.map((c) => [c.purpose, c.cursor, c.participants.length]), `le jour attend en pile, fini (${etat()})`).toEqual([['travelDay', 2, 2]]);
    };
    expect(jouerLeJour([{ type: 'setTime', heure: 6 }], carteAuSlot), 'la carte, seule, une fois').toEqual(['upkeep']);
  });
});

// ─────────────────────────────────────────────────────────────────────────────────────────────
// #4006 — l'applier de la Rencontre d'Étape (`rencontresDeVoyage.ts › TABLES.appliers.rencontreDeVoyage`), joué
// d'office par le pilote du jour (`jouerLaJournee`), ouvre un nœud de scène : il passe avant le dénouement du jour,
// halte ou arrivée.
// ─────────────────────────────────────────────────────────────────────────────────────────────
describe('Rencontre d’Étape dont l’applier ouvre un nœud sous la journée pilotée (#4006)', () => {
  beforeEach(() => { setCadence('rapide'); allumerLesEtapes(); });
  afterEach(() => { setCadence('manuel'); retablirLaPartie('voyage-etapes'); });
  const drapeau = (flag: string): FlowDeScene => ({ kind: 'effet', effet: { type: 'setFlag', flag } });
  const OUVREURS: { ouvreur: string; etape: string; flow: FlowDeScene }[] = [
    { ouvreur: 'test', etape: 'testDeScene', flow: { kind: 'test', test: { characteristic: 'force' }, reussite: drapeau('branche'), echec: drapeau('branche') } },
    { ouvreur: 'choix', etape: 'choixDeFlux', flow: { kind: 'choix', invite: 'Prier encore', options: [{ id: 'oui', label: 'Oui', flow: drapeau('branche') }, { id: 'non', label: 'Non', flow: drapeau('branche') }] } },
    { ouvreur: 'volontaires', etape: 'volontaireDeFlux', flow: { kind: 'effet', effet: { type: 'ops', on: { volontaires: 'Qui monte la garde ?' }, ops: [{ op: 'condition', id: { id: 'extenue' }, value: 1 }] } } },
    { ouvreur: 'contagion', etape: 'maladieDeFinDeCombat', flow: { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'exposeDisease', disease: { id: 'blessure-purulente' } }] } } },
  ];
  const volontaire: ChoisitCle = (etape) => (etape.kind === 'volontaireDeFlux' ? 'oui' : undefined);
  const jours = () => get().travelPlan?.log?.length ?? 0;
  const etat = () => { const s = get(); const p = s.pendingCascade; return `slot=${p ? `${p.purpose}@${p.cursor}/${p.participants.length}:${p.participants[p.cursor]?.kind}` : '-'} test=${!!testOuvert(s)} pile=[${s.suspendedCascades.map((c) => `${c.purpose}@${c.cursor}/${c.participants.length}`)}] jours=${jours()} halte=${!!s.pendingRest} lieu=${positionDuGroupe(s)?.lieu}`; };
  const rencontreQuiOuvre = (flow: FlowDeScene | null) => applierQuiOuvre('rencontreDeVoyage', flow);
  /** Le jour : l'Approvisionnement de Hilda au slot, puis le pilote joue le bilan d'Étape et sa Rencontre tirée. */
  const partir = (km: number, graine: number) => {
    seedBattleRng(graine);
    const h = hero({ travelRole: { activityId: 'approvisionnement' }, items: [ration('r1')], skills: [{ id: 'survie-en-exterieur', advances: 60 } as any] });
    setup(map({ km, perilDie: 0 }), [h]);
    get().partirEnVoyage('r1', 'pied');
    expect([get().pendingCascade?.purpose, get().pendingCascade?.participants[get().pendingCascade!.cursor]?.kind], `prémisse : le poste du jour tient le slot (${etat()})`).toEqual(['travelDay', 'etapePosteEnBande']);
    avanceEtapeCascade(get);
  };
  /** Les rangées du nœud telles qu'elles se valident, jets compris. */
  let rangeesDuNoeud: readonly BatchParticipant[] = [];
  /** Le nœud au slot, le jour en pile derrière sa Rencontre, devant `reste` : la seule fin d'Étape le jour de l'arrivée,
   *  rien un jour sans arrivée, où l'Étape tient (EDOC 048 l.9, EDOC 052 l.43) ; joué jusqu'à sa clôture, le jour se dénoue. */
  const jouerLeNoeud = (cas: string, etape: string, reste: readonly string[]) => {
    expect(get().pendingCascade?.participants[get().pendingCascade!.cursor]?.kind, `le nœud tient le slot (${cas}, ${etat()})`).toBe(etape);
    const jour = get().suspendedCascades.map((c) => [c.purpose, c.participants.slice(c.cursor).map((st) => st.kind)]);
    expect(jour, `le jour attend en pile, devant ${reste.join(', ') || 'rien'} (${cas}, ${etat()})`).toEqual([['travelDay', reste]]);
    let tours = 0;
    for (; tours < 20 && get().pendingCascade; tours++) {
      expect(jours(), `aucune journée comptée sous le nœud (${cas}, ${etat()})`).toBe(0);
      expect(get().pendingRest, `aucune halte sous le nœud (${cas}, ${etat()})`).toBeNull();
      expect(get().travelPlan, `aucune arrivée sous le nœud (${cas}, ${etat()})`).not.toBeNull();
      expect(get().suspendedCascades.map((c) => c.purpose), `le jour attend en pile (${cas}, ${etat()})`).toEqual(['travelDay']);
      const noeud = get().pendingCascade?.participants.find((p) => p.kind === etape);
      if (noeud) rangeesDuNoeud = noeud.participants ?? [];
      avanceEtapeCascade(get, undefined, volontaire);
    }
    banc.reprendreTout();
    expect(tours, `le nœud s’est clos (${cas}, ${etat()})`).toBeLessThan(20);
    expect([get().pendingCascade, get().suspendedCascades], `le slot est libre, la pile vide (${cas}, ${etat()})`).toEqual([null, []]);
  };
  /** L'effet du nœud est joué : la branche du Test ou du choix, l'État du volontaire, le verdict de contagion. */
  const brancheJouee = (ouvreur: string) => {
    if (ouvreur === 'volontaires') return get().party[0]!.conditions.some((c) => c.id === 'extenue');
    // LDB 20 l.10-14
    if (ouvreur === 'contagion') return rangeesDuNoeud.length > 0 && rangeesDuNoeud.every((r) => r.result) && ((get().party[0]!.diseases ?? []).length > 0) === rangeesDuNoeud.some((r) => !r.result!.success);
    return !!get().flags.branche;
  };

  for (const graine of [7, 2]) for (const { ouvreur, etape, flow } of OUVREURS) it(`${ouvreur}, graine ${graine}, 30 km : le nœud passe avant le dénouement du jour, une journée comptée, la halte après`, () => {
    const cas = `${ouvreur}, graine ${graine}`;
    const passages = rencontreQuiOuvre(flow);
    partir(30, graine);
    expect(passages.n, `prémisse (${cas}) : le pilote a joué l’applier de la Rencontre`).toBe(1);
    jouerLeNoeud(cas, etape, []);
    expect(brancheJouee(ouvreur), `l’effet du nœud est joué (${cas})`).toBe(true);
    expect(passages.n, `la Rencontre n’est pas rejouée (${cas})`).toBe(1);
    expect(jours(), `une journée comptée (${cas})`).toBe(1);
    expect(get().pendingRest, `la halte s’ouvre après la clôture (${cas})`).toBeTruthy();
  });

  /** Le dénouement « arrivée », que le témoin sans nœud fixe : plan clos au lieu d'arrivée, sans halte. */
  const arrivee = () => [get().travelPlan, positionDuGroupe(get())?.lieu, get().pendingRest, get().scene?.id, get().journal.slice(-1)[0]];
  const ARRIVEE = [null, 'pb', null, 'lieu-a-scene', entreeDeJalon({ flux: 'voyage', moment: 'arrivee', lieu: { id: lieuDeTest('pb'), nom: 'B' } })];
  it('témoin sans nœud, 12 km : le jour de la Rencontre finit sur l’arrivée', () => {
    const passages = rencontreQuiOuvre(null);
    partir(12, 7);
    banc.reprendreTout();
    expect(passages.n, 'prémisse : le pilote a joué l’applier de la Rencontre').toBe(1);
    expect([get().pendingCascade, get().suspendedCascades], 'le jour s’est dénoué').toEqual([null, []]);
    expect(arrivee()).toEqual(ARRIVEE);
  });
  for (const { ouvreur, etape, flow } of OUVREURS) it(`${ouvreur}, 12 km : le nœud passe avant l’arrivée, puis le voyage arrive comme le témoin`, () => {
    const passages = rencontreQuiOuvre(flow);
    partir(12, 7);
    expect(passages.n, `prémisse (${ouvreur}) : le pilote a joué l’applier de la Rencontre`).toBe(1);
    jouerLeNoeud(ouvreur, etape, ['etapeFinDEtape']);
    expect(brancheJouee(ouvreur), `l’effet du nœud est joué (${ouvreur})`).toBe(true);
    expect(passages.n, `la Rencontre n’est pas rejouée (${ouvreur})`).toBe(1);
    expect(arrivee(), `le même dénouement que le témoin (${ouvreur})`).toEqual(ARRIVEE);
  });
});

// ─────────────────────────────────────────────────────────────────────────────────────────────
// #4005 — la rangée de Rencontre porte sa `consequence` (Flow de scène), jouée par
// `rencontresDeVoyage.ts › TABLES.appliers.rencontreDeVoyage` après l'événement du jour. EDOC 054 l.46, l.53
// ─────────────────────────────────────────────────────────────────────────────────────────────
describe('Rencontre d’Étape porteuse d’une conséquence : jouée sous la journée (#4005)', () => {
  type Consequence = NonNullable<RangeeDEtape['consequence']>;
  const MALADIE = 'fievre-du-gue';
  const survie: Consequence = {
    kind: 'test', test: { skill: { id: 'survie-en-exterieur' }, difficulty: 'accessible' },
    reussite: { kind: 'sequence', etapes: [] },
    echec: { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'condition', id: { id: 'extenue' }, value: 1 }] } },
  };
  const exposition: Consequence = { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'exposeDisease', disease: { id: MALADIE } }] } };
  /** Les trois tables de Rencontre, au d6, ne portent qu'une rangée : celle de la conséquence `consequence`. */
  function livreAConsequence(consequence: Consequence): Catalogue {
    const fond = get().catalogue;
    const source = { book: 'livre-des-rencontres', page: 1 };
    const rangee = (id: string): RangeeDEtape => ({ min: 1, max: 6, id, label: 'Le gué', consequence });
    return catalogueDeTest({
      ...bibliothequeDe(fond), regles: fond.composition.regles,
      'books.json': [...fond['books.json'], { id: source.book, type: 'books', label: 'Rencontres au gué', abbr: 'TEST', langue: 'VF', folder: null }],
      'maladies.json': [...fond['maladies.json'] ?? [], {
        id: MALADIE, type: 'maladies', label: 'Fièvre du gué', desc: 'Une fièvre.', source, contractDifficulty: 'intermediaire',
        incubation: { dice: { n: 1, sides: 10 }, unite: 'days' }, duration: { dice: { n: 1, sides: 10 }, unite: 'days' }, symptoms: [],
      }],
      ...LIVRE_DES_PROFILS,
      'tables.json': avecLesTablesDEtape(fond['tables.json'], { n: 1, sides: 6 }, (c) => (c === 'positives' ? [rangee('gue-positif')] : c === 'fortuites' ? [rangee('gue-fortuit')] : [rangee('gue-dangereux')])),
    });
  }
  /** Les États Exténué de chaque héros juste avant la Rencontre, relevés au seam des tables ; `n` : passages de l'applier. */
  const releve = { n: 0, extenue: {} as Record<string, number> };
  const releverAvantLaRencontre = () => {
    releve.n = 0; releve.extenue = {};
    const jeu = garanti(tablesDuJeu().appliers.rencontreDeVoyage, 'rencontreDeVoyage', 'applier');
    avecLesTables({ appliers: { ...tablesDuJeu().appliers, rencontreDeVoyage: (g, s, step, h, sctx) => {
      releve.n++;
      for (const m of g().party) releve.extenue[m.id] = stacks(m, 'extenue');
      return jeu(g, s, step, h, sctx);
    } } });
  };
  const groupe = (): Combatant[] => [
    hero({ id: 'a', label: 'Anna', travelRole: { activityId: 'approvisionnement' }, items: [ration('ra')], skills: [{ id: 'survie-en-exterieur', advances: 5 } as any] }),
    hero({ id: 'b', label: 'Bert', items: [ration('rb')], skills: [{ id: 'survie-en-exterieur', advances: 40 } as any] }),
    hero({ id: 'c', label: 'Cora', items: [ration('rc')] }),
  ];
  const jours = () => get().travelPlan?.log?.length ?? 0;
  const etat = () => { const s = get(); const p = s.pendingCascade; return `slot=${p ? `${p.purpose}@${p.cursor}/${p.participants.length}:${p.participants[p.cursor]?.kind}` : '-'} test=${testOuvert(s)?.actorId ?? '-'} pile=[${s.suspendedCascades.map((c) => c.purpose)}] jours=${jours()} halte=${!!s.pendingRest}`; };
  const partir = (consequence: Consequence, orders?: { cadence: 'commande' }) => {
    banc.recomposer(livreAConsequence(consequence));
    releverAvantLaRencontre();
    seedBattleRng(7);
    setup(map({ km: 30, perilDie: 0 }), groupe());
    get().partirEnVoyage('r1', 'pied', orders);
    for (let i = 0; i < 40 && releve.n === 0; i++) avanceEtapeCascade(get);
    expect(releve.n, `prémisse : la Rencontre est tirée (${etat()})`).toBe(1);
  };
  /** Le Test de Survie de la conséquence tient le jour : posé, Accessible, le jour fini en pile, ni halte ni journée. */
  const leTestTientLeJour = () => {
    const pt = garanti(testOuvert(get()), 'r1', `Test de la conséquence (${etat()})`);
    expect([pt.difficulty, pt.rollLabel], `le Test de la conséquence (${etat()})`).toEqual(['accessible', testSkillLabel({ skill: { id: 'survie-en-exterieur' } }, get().catalogue)]);
    expect(get().suspendedCascades.map((c) => c.purpose), `le jour attend en pile (${etat()})`).toEqual(['travelDay']);
    expect([jours(), get().pendingRest], `ni journée ni halte sous le Test (${etat()})`).toEqual([0, null]);
  };
  const resoudreLeTest = (d100: number) => {
    get().jetLancer('cascade', idDuTest(get()));
    setDesFixes(true);
    try { get().jetImposerLeResultat('cascade', d100, idDuTest(get())); } finally { resetDesFixes(); }
    get().jetValider('cascade');
    for (let i = 0; i < 40 && get().pendingCascade; i++) avanceEtapeCascade(get);
    banc.reprendreTout();
  };
  const extenues = () => Object.fromEntries(get().party.map((m) => [m.id, stacks(m, 'extenue')]));
  const plus = (n: number) => Object.fromEntries(Object.entries(releve.extenue).map(([id, v]) => [id, v + n]));
  const laHalteSOuvre = () => {
    expect([get().pendingCascade, get().suspendedCascades], `le slot est libre, la pile vide (${etat()})`).toEqual([null, []]);
    expect(jours(), `une journée comptée (${etat()})`).toBe(1);
    expect(get().pendingRest, `la halte s’ouvre une fois la conséquence résolue (${etat()})`).toBeTruthy();
  };

  describe('cadence rapide', () => {
    beforeEach(() => { setCadence('rapide'); allumerLesEtapes(); });
    afterEach(() => { setCadence('manuel'); retablirLaPartie('voyage-etapes'); });
    for (const [issue, d100, n] of [['échec', 96, 1], ['réussite', 5, 0]] as const) it(`Test de Survie, ${issue} : ${n} Exténué à chaque héros du groupe, puis la halte`, () => {
      partir(survie);
      leTestTientLeJour();
      resoudreLeTest(d100);
      expect(extenues(), `Exténué de chaque héros (${issue})`).toEqual(plus(n));
      laHalteSOuvre();
    });
    it('exposition à une maladie : chaque héros a son Test de contraction', () => {
      partir(exposition);
      const p = garanti(get().pendingCascade, 'r1', `contagion (${etat()})`);
      const contagion = p.participants[p.cursor];
      expect(contagion.kind, `la contagion tient le slot (${etat()})`).toBe('maladieDeFinDeCombat');
      expect((contagion.participants ?? []).map((r) => r.id), 'une rangée de contraction par héros').toEqual(['a', 'b', 'c']);
      let rangees: readonly BatchParticipant[] = [];
      for (let i = 0; i < 40 && get().pendingCascade; i++) {
        const noeud = get().pendingCascade?.participants.find((st) => st.kind === 'maladieDeFinDeCombat');
        if (noeud) rangees = noeud.participants ?? [];
        avanceEtapeCascade(get);
      }
      banc.reprendreTout();
      for (const m of get().party) {
        const r = garanti(rangees.find((x) => x.id === m.id)?.result, m.id, 'contraction');
        expect((m.diseases ?? []).some((d) => d.id === MALADIE), `${m.label} contracte la maladie ssi son Test échoue`).toBe(!r.success);
      }
      laHalteSOuvre();
    });
  });

  it('cadence manuelle, Test de Survie échoué : le jour parqué puis repris jusqu’à la halte', () => {
    setCadence('manuel');
    allumerLesEtapes();
    try {
      partir(survie);
      leTestTientLeJour();
      resoudreLeTest(96);
      expect(extenues()).toEqual(plus(1));
      laHalteSOuvre();
    } finally { retablirLaPartie('voyage-etapes'); }
  });

  it('sous ordres (cadence commande), Test de Survie échoué : le Test arrête le jour, la halte s’ouvre une fois résolu', () => {
    allumerLesEtapes();
    try {
      partir(survie, { cadence: 'commande' });
      leTestTientLeJour();
      resoudreLeTest(96);
      expect(extenues()).toEqual(plus(1));
      laHalteSOuvre();
    } finally { retablirLaPartie('voyage-etapes'); }
  });
});

// ─────────────────────────────────────────────────────────────────────────────────────────────
// #4005 — « Très mauvais temps » : la Rencontre pose le modificateur du PROCHAIN jet de Météo (op du groupe
// `meteoDuProchainJet`), servi une fois à la Météo de l'Étape suivante, perdu avec le trajet. EDOC 054 l.51
// ─────────────────────────────────────────────────────────────────────────────────────────────
describe('Rencontre « Très mauvais temps » : +40 au prochain jet de Météo (#4005)', () => {
  type Consequence = NonNullable<RangeeDEtape['consequence']>;
  const orage: Consequence = { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'meteoDuProchainJet', mod: 40 }] } };
  /** Chaque saison tire au d100 Beau temps (1-60), Pluie (61-90), puis Blizzard, ouvert en haut ; chaque table de Rencontre
   *  au d6 : l'orage (1-3, la conséquence), le calme (4-6, sans conséquence). */
  function livreDeLOrage(): Catalogue {
    const fond = get().catalogue;
    const source = { book: 'livre-de-l-orage', page: 1 };
    const rangees = (cat: string): RangeeDEtape[] => [
      { min: 1, max: 3, id: `orage-${cat}`, label: 'L’orage', consequence: orage },
      { min: 4, max: 6, id: `calme-${cat}`, label: 'Le calme' },
    ];
    return catalogueDeTest({
      ...bibliothequeDe(fond), regles: fond.composition.regles,
      'books.json': [...fond['books.json'], { id: source.book, type: 'books', label: 'Le livre de l’orage', abbr: 'TEST', langue: 'VF', folder: null }],
      'weather.json': {
        ...fond['weather.json'],
        saisons: saisonsDuCalendrierDeFixture([
          { min: 1, max: 60, temps: { id: 'beau' } }, { min: 61, max: 90, temps: { id: 'pluie' } }, { min: 91, max: null, temps: { id: 'blizzard' } },
        ], { n: 1, sides: 100 }),
        conditions: fond['weather.json'].conditions.map(({ id }) => ({ id, label: `Météo ${id}`, icon: 'meteo/beau' })),
        physicalTestChars: [],
      },
      ...LIVRE_DES_PROFILS,
      'tables.json': avecLesTablesDEtape(fond['tables.json'], { n: 1, sides: 6 }, (c) => (c === 'positives' ? rangees('positif') : c === 'fortuites' ? rangees('fortuit') : rangees('dangereux'))),
    });
  }
  /** Les Météos jouées, relevées au seam des tables : le `mod` déclaré, la rangée et le total lus ; et le modificateur
   *  que le plan porte encore à la sortie de l'applier. Les Rencontres tirées, par rangée. */
  const meteos: { mod: number; id: string; die: number; reste?: { mod: number } }[] = [];
  const rencontres: string[] = [];
  const releverLesMeteos = () => {
    meteos.length = 0;
    rencontres.length = 0;
    const meteo = garanti(tablesDuJeu().appliers['etape-meteo'], 'etape-meteo', 'applier');
    const rencontre = garanti(tablesDuJeu().appliers.rencontreDeVoyage, 'rencontreDeVoyage', 'applier');
    avecLesTables({ appliers: { ...tablesDuJeu().appliers, 'etape-meteo': (g, s, step, h, sctx) => {
      const out = meteo(g, s, step, h, sctx);
      meteos.push({ mod: step.table!.mod ?? 0, id: step.table!.result!.id, die: step.table!.result!.die, reste: g().travelPlan?.prochaineMeteo });
      return out;
    }, rencontreDeVoyage: (g, s, step, h, sctx) => {
      rencontres.push(step.table!.result!.id);
      return rencontre(g, s, step, h, sctx);
    } } });
  };
  /** Le geste du joueur : la Météo au naturel 70 ; chaque poste à Test échoue (100), d'où une Rencontre dangereuse, tout
   *  autre Test réussit (1) ; la Rencontre de l'Étape `n` (1 d'abord) au dé que `rencontre(n)` dit. */
  const poser = (rencontre: (n: number) => number): PoseDe => (etape, rangee) =>
    etape.kind === 'etape-meteo' ? 70 : etape.kind === 'rencontreDeVoyage' ? rencontre(meteos.length)
      : etape.kind === 'etapePosteEnBande' || etape.kind === 'etapePoste' ? 100 : rangee || etape.target != null ? 1 : undefined;
  const groupe = (): Combatant[] => [hero({ id: 'a', label: 'Anna', travelRole: { activityId: 'approvisionnement' }, items: [ration('ra'), ration('rb'), ration('rc')], skills: [{ id: 'survie-en-exterieur', advances: 5 } as any] })];
  /** Joue le trajet jusqu'à `fin` : chaque étape au geste `pose`, chaque halte dormie. */
  const jouer = (pose: PoseDe, fin: () => boolean) => {
    for (let i = 0; i < 400 && !fin(); i++) {
      if (get().pendingCascade) avanceEtapeCascade(get, pose);
      else if (get().pendingRest) get().fenetreValider('repos');
      else banc.reprendreTout();
    }
  };
  const partir = (km: number, carte: WorldMap = map({ km, perilDie: 0 })) => {
    banc.recomposer(livreDeLOrage());
    releverLesMeteos();
    seedBattleRng(7);
    setup(carte, groupe());
    get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
  };
  beforeEach(() => { allumerLesEtapes(); setDesFixes(true); });
  afterEach(() => { retablirLaPartie('voyage-etapes'); resetDesFixes(); });

  it('la Météo de l’Étape suivante se tire à +40 : le naturel 70 lit la dernière rangée, ouverte (110), puis l’Étape d’après revient à +0', () => {
    partir(200);
    jouer(poser((n) => (n === 1 ? 1 : 4)), () => meteos.length >= 3);
    expect(rencontres.slice(0, 2), 'prémisse : l’orage à la première Étape, le calme à la deuxième').toEqual(['orage-dangereux', 'calme-dangereux']);
    expect(meteos.map(({ mod, id, die }) => ({ mod, id, die })), 'Météo des trois premières Étapes').toEqual([
      { mod: 0, id: 'pluie', die: 70 },
      { mod: 40, id: 'blizzard', die: 110 },
      { mod: 0, id: 'pluie', die: 70 },
    ]);
    expect(meteos.map((m) => m.reste), 'le modificateur est servi une fois : effacé par la Météo qui le lit').toEqual([undefined, undefined, undefined]);
  });

  it('le modificateur s’ajoute au décalage de la région de la route : −20 puis +20, borné à la table (EDOC 052 l.17-21, EDOC 054 l.51)', () => {
    partir(200, {
      ...map({ km: 200, perilDie: 0, region: { id: regionDeTest('sud') } }),
      regions: [{ id: regionDeTest('sud'), label: 'Sud', decalageMeteo: -20, provenanceDuDecalage: { maison: 'fixture' } }],
    });
    jouer(poser((n) => (n === 1 ? 1 : 4)), () => meteos.length >= 3);
    expect(meteos.map(({ mod, id, die }) => ({ mod, id, die })), 'Météo des trois premières Étapes').toEqual([
      { mod: -20, id: 'beau', die: 50 },
      { mod: 20, id: 'pluie', die: 90 },
      { mod: -20, id: 'beau', die: 50 },
    ]);
  });

  it('le temps prévu tombe à l’Étape prévue, quel que soit le dé posé alors, et s’arrête à la saison (ISS 12 l.33-35)', () => {
    partir(200);
    const auxPrevues = (naturel: number): PoseDe => (etape, rangee) => (etape.kind === 'meteoPrevue' ? naturel : poser(() => 4)(etape, rangee));
    jouer(poser(() => 4), () => meteos.length >= 1 && !get().pendingCascade);
    const ouvertes = get().travelPlan!.etapesOuvertes!;
    banc.setState({ gameTime: get().gameTime - 20 * 24 * 60 });
    expect(prevoirLaMeteo(get, set, 400, get().party[0])).toBe(true);
    jouer(auxPrevues(95), () => !get().pendingCascade);
    const prevues = get().travelPlan!.meteosPrevues!;
    expect([Object.keys(prevues).map(Number)[0], new Set(Object.values(prevues).map((p) => p.roll))]).toEqual([ouvertes, new Set([95])]);
    expect(get().journal.filter((e) => e.sorte === 'revelation')).toHaveLength(Object.keys(prevues).length);
    expect(prevoirLaMeteo(get, set, 400, get().party[0])).toBe(true);
    jouer(auxPrevues(10), () => !get().pendingCascade);
    expect(get().travelPlan!.meteosPrevues, 'un temps prévu ne se retire pas').toEqual(prevues);
    const deja = meteos.length;
    jouer(poser(() => 4), () => meteos.length > deja);
    expect(meteos[deja].id).toBe('blizzard');
  });

  it('la prévision ne passe ni ses jours, ni la saison, ni un trajet sans route (ISS 12 l.35)', () => {
    partir(200);
    jouer(poser(() => 4), () => meteos.length >= 1 && !get().pendingCascade);
    const compter = (jours: number, gameTime: number) => {
      const avant = { travelPlan: get().travelPlan, gameTime: get().gameTime };
      banc.setState({ gameTime });
      prevoirLaMeteo(get, set, jours, get().party[0]);
      jouer((etape) => (etape.kind === 'meteoPrevue' ? 50 : undefined), () => !get().pendingCascade);
      const n = Object.keys(get().travelPlan!.meteosPrevues ?? {}).length;
      banc.setState(avant);
      return n;
    };
    const jour = 24 * 60, ici = get().gameTime - 20 * jour;
    const saison = (minute: number) => saisonDuProfil(minute, get().catalogue['profils-de-voyage.json']![0], () => false, get().catalogue).id;
    let veille = ici;
    while (saison(veille + jour) === saison(ici)) veille += jour;
    const tout = compter(400, ici);
    expect(tout).toBeGreaterThan(1);
    expect(compter(1, ici)).toBeLessThan(tout);
    expect(compter(400, veille)).toBeLessThan(tout);
    banc.setState({ travelPlan: null });
    expect(prevoirLaMeteo(get, set, 3, get().party[0])).toBe(false);
  });

  it('un trajet qui arrive emporte le modificateur : le trajet suivant tire sa première Météo à +0', () => {
    partir(12);
    jouer(poser(() => 1), () => get().travelPlan === null);
    expect([meteos.map((m) => m.mod), rencontres], 'le trajet d’une Étape, sa Rencontre d’orage tirée').toEqual([[0], ['orage-dangereux']]);
    expect(positionDuGroupe(get())?.lieu, 'le groupe est arrivé').toBe('pb');
    get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
    jouer(poser(() => 4), () => meteos.length >= 2);
    expect(meteos.map((m) => m.mod)).toEqual([0, 0]);
  });

  it('hors d’un trajet terrestre, l’op est refusée et ne pose rien (N3)', () => {
    banc.recomposer(livreDeLOrage());
    setup(map({ km: 200, perilDie: 0 }), groupe());
    const op = { op: 'meteoDuProchainJet', mod: 40 } as const;
    expect(refusDOpDuMonde(get(), op), 'au lieu, sans trajet').toEqual({ motif: 'horsDuTrajet' });
    jouerFlowEntier(runFlow(get, set, orage, 'L’orage'));
    expect(get().travelPlan, 'aucun trajet n’est créé').toBeNull();
    get().partirEnVoyage('r1', 'pied');
    expect(refusDOpDuMonde(get(), op), 'en route : l’op se joue').toBeNull();
  });
});

// ─────────────────────────────────────────────────────────────────────────────────────────────
// #4005 — « Temps libre » : chaque héros choisit une Activité de voyage supplémentaire (op du groupe
// `activiteDeVoyageSupplementaire`), tenue en une bande et soldée par son bilan avant la fin d'Étape. EDOC 054 l.16
// ─────────────────────────────────────────────────────────────────────────────────────────────
describe('Rencontre « Temps libre » : une Activité de voyage supplémentaire par héros (#4005)', () => {
  type Consequence = NonNullable<RangeeDEtape['consequence']>;
  const tempsLibre: Consequence = { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'activiteDeVoyageSupplementaire' }] } };
  /** Chaque saison tire au d100 Beau temps (1-60), puis Pluie, à la Météo `pluie` dès 1 ; chaque table de Rencontre au d6
   *  ne porte qu'une rangée, le Temps libre. */
  function livreDuTempsLibre(pluie = false): Catalogue {
    const fond = get().catalogue;
    const source = { book: 'livre-du-temps-libre', page: 1 };
    const rangee = (id: string): RangeeDEtape => ({ min: 1, max: 6, id, label: 'Le temps libre', consequence: tempsLibre });
    return catalogueDeTest({
      ...bibliothequeDe(fond), regles: fond.composition.regles,
      'books.json': [...fond['books.json'], { id: source.book, type: 'books', label: 'Le livre du temps libre', abbr: 'TEST', langue: 'VF', folder: null }],
      'maladies.json': [...fond['maladies.json'], MALADIE_DE_TEST],
      'weather.json': {
        ...fond['weather.json'],
        saisons: saisonsDuCalendrierDeFixture([
          ...(pluie ? [] : [{ min: 1, max: 60, temps: { id: 'beau' as const } }]), { min: pluie ? 1 : 61, max: null, temps: { id: 'pluie' as const } },
        ], { n: 1, sides: 100 }),
        conditions: fond['weather.json'].conditions.map(({ id }) => ({ id, label: `Météo ${id}`, icon: 'meteo/beau', ...(id === 'pluie' ? { temperature: TEMPS_DE_TEST[0].temperature } : {}) })),
        temperatures: [...fond['weather.json'].temperatures, ...TEMPERATURES_DE_TEST],
        physicalTestChars: [],
      },
      ...LIVRE_DES_PROFILS,
      'tables.json': avecLesTablesDEtape(fond['tables.json'], { n: 1, sides: 6 }, (c) => (c === 'positives' ? [rangee('libre-positif')] : c === 'fortuites' ? [rangee('libre-fortuit')] : [rangee('libre-dangereux')])),
    });
  }
  type Applier = NonNullable<ReturnType<typeof tablesDuJeu>['appliers'][string]>;
  /** Les étapes de l'Étape appliquées, dans l'ordre : genre, porteur, rangées et le poste de leur meta (Activité, puis
   *  Compétence pratiquée), clé choisie. */
  const jouees: { kind: string; actorId?: string; rangees?: [string, string][]; chosen?: string }[] = [];
  const GENRES = ['etapePosteEnBande', 'etapePoste', 'etapeBilan', 'etapePosteCamp', 'rencontreDeVoyage', 'choixDActiviteSupplementaire', 'etapeBilanSupplementaire', 'etapeFinDEtape', 'etapeExposition'];
  const relever = () => {
    jouees.length = 0;
    const jeu = tablesDuJeu().appliers;
    const espion = (kind: string): Applier => (g, s, step, h, sctx) => {
      jouees.push({
        kind: step.kind, ...(step.actorId ? { actorId: step.actorId } : {}), ...(step.chosen ? { chosen: step.chosen } : {}),
        ...(step.participants ? { rangees: step.participants.map((r): [string, string] => [r.id, [r.meta?.activityId, r.meta?.freeSkillId].filter((x) => x !== undefined).join(':')]) } : {}),
      });
      return garanti(jeu[kind], kind, 'applier')(g, s, step, h, sctx);
    };
    avecLesTables({ appliers: { ...jeu, ...tableTotale(GENRES, (kind) => espion(kind)) } });
  };
  /** Les options offertes au choix de chaque héros, relevées au geste, et son Exténué à cet instant. */
  const offertes: Record<string, { cles: string[]; extenue: number }> = {};
  const choisir = (cles: Record<string, string>): ChoisitCle => (etape) => {
    if (etape.kind === 'etapePosteCamp') { const cle = cles[`camp-${etape.actorId}`]; return etape.options?.some((o) => o.key === cle) ? cle : 'renoncer'; }
    if (etape.kind !== 'choixDActiviteSupplementaire' || !etape.actorId) return undefined;
    const heros = garanti(get().party.find((h) => h.id === etape.actorId), etape.actorId, 'héros du choix');
    offertes[etape.actorId] = { cles: (etape.options ?? []).map((o) => o.key), extenue: stacks(heros, 'extenue') };
    return garanti(cles[etape.actorId], etape.actorId, 'clé choisie');
  };
  /** Les Activités de voyage que l'Exténué de l'Étape ferme, lues sur leur donnée. EDOC 053 l.50 */
  const fermeesParLExtenue = () => activitiesFor('voyage', get().catalogue).filter((d) => d.fermeeParLEtat?.id === 'extenue').map((d) => d.id);
  const jouer = (fin: () => boolean, choix?: ChoisitCle, pose?: PoseDe) => {
    for (let i = 0; i < 300 && !fin(); i++) {
      if (get().pendingCascade) avanceEtapeCascade(get, pose, choix);
      else banc.reprendreTout();
    }
  };
  const finDuJour = () => !!get().pendingRest || !get().travelPlan;
  const choixAuSlot = () => { const p = get().pendingCascade; const st = p?.participants[p.cursor]; return st?.kind === 'choixDActiviteSupplementaire' ? st : undefined; };
  /** Un trajet d'une Étape : 30 km, la halte du soir la laisse ouverte ; 12 km, l'arrivée du soir la clôt. EDOC 048 l.9 */
  const partir = (groupe: Combatant[], orders?: { cadence: 'commande' | 'jourParJour' }, pluie = false, km = 30) => {
    for (const k of Object.keys(offertes)) delete offertes[k];
    banc.recomposer(livreDuTempsLibre(pluie));
    relever();
    seedBattleRng(7);
    setup(map({ km, perilDie: 0 }), groupe);
    get().partirEnVoyage('r1', 'pied', orders);
  };

  describe('chaque héros choisit ou renonce, sa bande et son bilan passent avant les Expositions de fin d’Étape', () => {
    const groupe = (): Combatant[] => [
      hero({ id: 'a', label: 'Anna', travelRole: { activityId: 'approvisionnement' }, items: [ration('ra')], skills: [{ id: 'survie-en-exterieur', advances: 5 } as any] }),
      hero({ id: 'b', label: 'Bert', travelRole: { activityId: 'approvisionnement' }, items: [ration('rb')], skills: [{ id: 'survie-en-exterieur', advances: 5 } as any] }),
      hero({ id: 'c', label: 'Cora', travelRole: { activityId: 'approvisionnement' }, items: [ration('rc')], skills: [{ id: 'survie-en-exterieur', advances: 5 } as any] }),
    ];
    /** Sous la Pluie, chaque dé du jet tombe à 70 : chaque Test d'Activité et d'Exposition échoue. */
    const desA70 = () => { const des = vi.spyOn(battleRng(), 'int').mockImplementation((_min, max) => Math.min(max, 70)); onTestFinished(() => des.mockRestore()); };
    const CADENCES = [
      ['rapide', () => setCadence('rapide'), undefined],
      ['manuelle', () => setCadence('manuel'), { cadence: 'jourParJour' }],
      ['sous ordres', () => setCadence('manuel'), { cadence: 'commande' }],
    ] as const;
    beforeEach(() => { reglerLaPartie('voyage-attraper-froid', true); allumerLesEtapes(); });
    afterEach(() => { setCadence('manuel'); retablirLaPartie('voyage-etapes'); retablirLaPartie('voyage-attraper-froid'); });
    for (const [nom, poserLaCadence, orders] of CADENCES) it(`cadence ${nom} : le choix s’ouvre sans défaut, puis la bande supplémentaire, son bilan, la fin d’Étape à l’arrivée`, () => {
      poserLaCadence();
      partir(groupe(), orders, true, 12);
      desA70();
      jouer(() => !!choixAuSlot() || finDuJour());
      const choix = garanti(choixAuSlot(), 'r1', `le choix du premier héros tient le slot (${nom})`);
      expect([choix.actorId, choix.defaultChoice, jouees.some((j) => j.kind === 'choixDActiviteSupplementaire')], `aucun défaut pris d’office (${nom})`).toEqual(['a', undefined, false]);
      jouer(finDuJour, choisir({ a: 'plein-air', b: 'renoncer', c: 'approvisionnement' }));
      const apres = jouees.slice(jouees.findIndex((j) => j.kind === 'rencontreDeVoyage'));
      expect(apres.map(({ kind, actorId, rangees, chosen }) => [kind, actorId ?? rangees ?? null, chosen ?? null]), `la suite de la Rencontre (${nom})`).toEqual([
        ['rencontreDeVoyage', null, null],
        ['choixDActiviteSupplementaire', 'a', 'plein-air'],
        ['choixDActiviteSupplementaire', 'b', 'renoncer'],
        ['choixDActiviteSupplementaire', 'c', 'approvisionnement'],
        ['etapePosteEnBande', [['a', 'plein-air'], ['c', 'approvisionnement']], null],
        ['etapeBilanSupplementaire', null, null],
        ['etapeFinDEtape', null, null],
        ['etapeExposition', [['a', ''], ['b', ''], ['c', '']], null],
      ]);
      expect(jouees.filter((j) => j.kind === 'rencontreDeVoyage'), `une seule Rencontre à l’Étape (${nom}) ; EDOC 054 l.58`).toHaveLength(1);
      expect(positionDuGroupe(get())?.lieu, `le trajet arrive (${nom})`).toBe('pb');
    });
  });

  describe('cadence manuelle, dés posés', () => {
    beforeEach(() => { allumerLesEtapes(); setDesFixes(true); });
    afterEach(() => { retablirLaPartie('voyage-etapes'); resetDesFixes(); });
    /** Beau temps, la Rencontre au 1, chaque rangée au dé que `rangs` lui donne (5 sinon). */
    const poser = (rangs: Record<string, number>): PoseDe => (etape, rangee) =>
      etape.kind === 'etape-meteo' || etape.kind === 'rencontreDeVoyage' ? 1 : rangee ? rangs[rangee.id] ?? 5 : etape.target != null ? 5 : undefined;

    it('Récupérer exclue pour l’Exténué de l’Étape, levé par le camp ou toujours là ; Pratiquer une Compétence offre ses Compétences', () => {
      const cora = hero({ id: 'c', label: 'Cora', travelRole: { activityId: 'approvisionnement' }, items: [ration('rc')], skills: [{ id: 'survie-en-exterieur', advances: 40 } as any] });
      poserLEtat(cora, 'extenue', 1, catalogueDuProcessus());
      partir([
        hero({ id: 'a', label: 'Anna', travelRole: { activityId: 'plein-air' }, items: [ration('ra')], skills: [{ id: 'survie-en-exterieur', advances: 5 } as any] }),
        hero({ id: 'b', label: 'Bert', travelRole: { activityId: 'monter-camp' }, items: [ration('rb')], skills: [{ id: 'survie-en-exterieur', advances: 40 } as any, { id: 'pistage', advances: 10 } as any] }),
        cora,
      ], { cadence: 'jourParJour' });
      jouer(finDuJour, choisir({ 'camp-b': 'extenue:a', a: 'renoncer', b: 'pratiquer-competence:pistage', c: 'renoncer' }), poser({ a: 100 }));
      const fermees = fermeesParLExtenue();
      expect(fermees.length, 'prémisse : une Activité de voyage se ferme à l’Exténué').toBeGreaterThan(0);
      expect(offertes.a.extenue, 'prémisse : le camp a levé l’Exténué de Plein air raté').toBe(0);
      expect(fermees.filter((id) => offertes.a.cles.includes(id)), 'levé par le camp pendant l’Étape : exclue').toEqual([]);
      expect(fermees.filter((id) => offertes.c.cles.includes(id)), 'Exténué au choix : exclue').toEqual([]);
      expect(fermees.filter((id) => offertes.b.cles.includes(id)), 'sans Exténué de l’Étape : offerte').toEqual(fermees);
      const pratiquer = offertes.b.cles.filter((k) => k.startsWith('pratiquer-competence'));
      expect(pratiquer, 'une option par Compétence, keyée par ids').toContain('pratiquer-competence:pistage');
      expect(pratiquer.every((k) => k.startsWith('pratiquer-competence:')), 'jamais l’Activité sans sa Compétence').toBe(true);
      const bande = garanti(jouees.filter((j) => j.kind === 'etapePosteEnBande')[1], 'r1', 'bande supplémentaire');
      expect(bande.rangees, 'Bert pratique sa Compétence').toEqual([['b', 'pratiquer-competence:pistage']]);
    });

    for (const [choix, attendues] of [['renoncer', ['a', 'b']], ['plein-air', []]] as const) it(`Activité supplémentaire « ${choix} » sous la Pluie : les Expositions de fin d’Étape le lisent ; EDOC 052 l.43, EDOC 053 l.15`, () => {
      reglerLaPartie('voyage-attraper-froid', true);
      onTestFinished(() => retablirLaPartie('voyage-attraper-froid'));
      partir([
        hero({ id: 'a', label: 'Anna', travelRole: { activityId: 'approvisionnement' }, items: [ration('ra')], skills: [{ id: 'survie-en-exterieur', advances: 40 } as any] }),
        hero({ id: 'b', label: 'Bert', travelRole: { activityId: 'approvisionnement' }, items: [ration('rb')], skills: [{ id: 'survie-en-exterieur', advances: 40 } as any] }),
      ], { cadence: 'jourParJour' }, true, 12);
      jouer(finDuJour, choisir({ a: choix, b: 'renoncer' }), poser({}));
      expect(jouees.some((j) => j.kind === 'etapeFinDEtape'), 'prémisse : la fin d’Étape est jouée').toBe(true);
      expect(jouees.filter((j) => j.kind === 'etapeExposition').flatMap((j) => j.rangees?.map(([id]) => id) ?? []), 'un Plein air supplémentaire réussi dispense le groupe').toEqual(attendues);
    });

    it('la chaîne de camp du bilan supplémentaire s’ouvre au camp neuf : le camp de la première bande ne se rejoue pas', () => {
      partir([
        hero({ id: 'a', label: 'Anna', travelRole: { activityId: 'monter-camp' }, items: [ration('ra')], skills: [{ id: 'survie-en-exterieur', advances: 40 } as any] }),
        hero({ id: 'b', label: 'Bert', travelRole: { activityId: 'approvisionnement' }, items: [ration('rb')], skills: [{ id: 'survie-en-exterieur', advances: 40 } as any] }),
      ], { cadence: 'jourParJour' });
      jouer(finDuJour, choisir({ a: 'renoncer', b: 'monter-camp' }), poser({}));
      const camps = jouees.filter((j) => j.kind === 'etapePosteCamp');
      expect(camps.map((j) => [j.actorId, j.chosen]), 'Anna renonce à ses DR, Bert campe à l’Activité supplémentaire et renonce aux siens').toEqual([['a', 'renoncer'], ['b', 'renoncer']]);
      expect(jouees.findIndex((j) => j.kind === 'etapePosteCamp' && j.actorId === 'b'), 'le camp de Bert suit le bilan supplémentaire')
        .toBeGreaterThan(jouees.findIndex((j) => j.kind === 'etapeBilanSupplementaire'));
    });
  });
});

// ─────────────────────────────────────────────────────────────────────────────────────────────
// #3935 — la route de terre se joue sous les ordres du trajet (`TravelPlan.orders`, `traverseeCommandee`).
// ─────────────────────────────────────────────────────────────────────────────────────────────
describe('#3935 — la route de terre se joue sous les ordres du trajet', () => {
  /** Quatre héros, chacun tient un poste à Test. */
  const quatrePostes = (): Combatant[] => ([
    ['h1', 'Hilda', 'plein-air', 'survie-en-exterieur'],
    ['h2', 'Gunther', 'approvisionnement', 'survie-en-exterieur'],
    ['h3', 'Elsa', 'recueillir-informations', 'ragot'],
    ['h4', 'Bruno', 'rester-aux-aguets', 'perception'],
  ] as const).map(([id, label, activityId, skill]) => hero({ id, label, travelRole: { activityId }, items: [ration(`${id}-r`)], skills: [{ id: skill, advances: 20 } as any] }));
  const traceDe = (label: string) => get().journal.filter((e) => e.sorte === 'jet' && e.camp.nom === label);
  /** Route à péripétie d'attaque (au d8) dont l'embuscade est configurée. */
  const routeAEmbuscade = () => map({ km: 30, perilDie: 8, ambush: { scene: { id: 'lieu-a-scene' }, encounter: 'enc-test' } });
  /** Draine la cascade de nuit ; s'arrête sur celle du jour suivant si elle s'ouvre. */
  const dormir = () => {
    get().fenetreValider('repos');
    for (let i = 0; i < 40 && get().pendingCascade && get().pendingCascade!.purpose !== 'travelDay'; i++) avanceEtapeCascade(get);
  };

  it('sous ordres, quatre postes tenus : du départ à la halte sans arrêt, chaque Test au journal', () => {
    allumerLesEtapes();
    seedBattleRng(1);
    setup(map({ km: 30, perilDie: 0 }), quatrePostes());
    get().partirEnVoyage('r1', 'pied', { cadence: 'commande' });
    expect(get().travelPlan!.orders, 'le plan de terre porte les ordres du départ').toEqual({ cadence: 'commande' });
    expect(get().pendingCascade, 'aucune fenêtre ne s’ouvre dans la journée').toBeNull();
    expect(get().pendingRest, 'la journée va à la halte').toBeTruthy();
    for (const label of ['Hilda', 'Gunther', 'Elsa', 'Bruno']) expect(traceDe(label).length, `le Test de poste de ${label} laisse sa ligne`).toBeGreaterThanOrEqual(1);
  });

  it('jour par jour (défaut du départ), la même journée s’arrête sur la bande des postes', () => {
    allumerLesEtapes();
    seedBattleRng(1);
    setup(map({ km: 30, perilDie: 0 }), quatrePostes());
    get().partirEnVoyage('r1', 'pied');
    expect(get().travelPlan!.orders, 'le plan de terre porte les ordres par défaut').toEqual(DEFAULT_VOYAGE_ORDERS);
    passerLaMeteo();
    const pc = get().pendingCascade!;
    expect(pc.purpose).toBe('travelDay');
    expect(pc.participants[pc.cursor].kind).toBe('etapePosteEnBande');
    expect(pc.participants[pc.cursor].participants!.every((r) => r.result == null), 'aucune rangée roulée').toBe(true);
  });

  it('sous ordres, le Test d’une péripétie tient le jour comme toute conséquence de Rencontre, puis le jour va au bout', () => {
    seedBattleRng(2);
    setup(map({ km: 12, perilDie: 8 }), [hero({ items: [ration('r1')], skills: [{ id: 'survie-en-exterieur', advances: 20 } as any, { id: 'perception', advances: 20 } as any] })]);
    poserLesTablesDuVoyage(PERIPETIE_EREINTANTE);
    get().partirEnVoyage('r1', 'pied', { cadence: 'commande' });
    const pc = garanti(get().pendingCascade, 'r1', 'Test de la péripétie');
    const test = pc.participants[pc.cursor];
    expect(test, 'le Test de Survie de la péripétie (LDB 51 l.215)').toMatchObject({ kind: 'testDeScene', stake: { key: { kind: 'route-peripetie-survie' } } });
    expect(draineEtJoueLeTest().test?.skill, 'le Test se joue sous le jour').toBe('survie-en-exterieur');
    expect(positionDuGroupe(get())?.lieu).toBe('pb');
  });

  for (const [nom, peripetie, skill] of [['éreintant', PERIPETIE_EREINTANTE, 'survie-en-exterieur'], ['attaqués', PERIPETIE_ATTAQUE, 'perception']] as const) {
    it(`péripétie ${nom} : le Test de ${skill} passe par la porte des participants, sans étape de choix (LDB 51 l.215-221)`, () => {
      seedBattleRng(2);
      const membre = (id: string, advances: number) => hero({ id, label: id, skills: [{ id: 'survie-en-exterieur', characteristic: 'intelligence', advances }, { id: 'perception', characteristic: 'initiative', advances }] });
      setup(map({ perilDie: 8 }), [membre('faible', 0), membre('fort', 60)]);
      poserLesTablesDuVoyage(peripetie);
      get().partirEnVoyage('r1', 'pied');
      const genres: string[] = [];
      for (let i = 0; i < 40 && get().pendingCascade; i++) {
        const pc = get().pendingCascade!;
        genres.push(pc.participants[pc.cursor].kind);
        if (pc.participants[pc.cursor].kind === 'testDeScene') break;
        avanceEtapeCascade(get);
      }
      expect(genres[genres.length - 1], 'le Test de la péripétie tient la cascade').toBe('testDeScene');
      expect(genres.some((k) => /choix|AuChoix|testeur/i.test(k)), 'aucune étape de choix dédiée').toBe(false);
      expect(testOuvert(get())?.sujet.skill?.id).toBe(skill);
      expect(testOuvert(get())?.actorId, 'le plus fort proposé').toBe('fort');
      get().jetRegler('cascade', 'participants', ['faible'], idDuTest(get()));
      expect(testOuvert(get())?.actorId, 'le joueur désigne par la porte').toBe('faible');
    });
  }

  it('une péripétie qui ouvre un combat arrête le jour par l’interruption de terre', () => {
    seedBattleRng(326);
    setup(routeAEmbuscade(), [hero({ skills: [{ id: 'perception', advances: 20 } as any] })]);
    poserLesTablesDuVoyage(PERIPETIE_ATTAQUE);
    get().partirEnVoyage('r1', 'pied', { cadence: 'commande' });
    drainCascade();
    expect(get().pendingCascade).toBeNull();
    expect(get().travelPlan!.interrupted).toBe(true);
    expect(get().travelRecap!.then?.kind).toBe('ambush');
    expect(get().pendingRest, 'interrompu : aucune halte').toBeFalsy();
    expect(get().battle, 'le combat attend l’acquittement du récit').toBeNull();
  });

  it('à terre, les ordres donnés à la première fenêtre sont ceux du premier jour (#4173)', () => {
    seedBattleRng(1);
    setup(map({ km: 60, perilDie: 0 }), [hero({ items: [ration('r1'), ration('r2'), ration('r3')], skills: [{ id: 'survie-en-exterieur', advances: 20 } as any] })]);
    allumerLesEtapes();
    banc.setState({ party: get().party.map((h) => ({ ...h, travelRole: { activityId: 'approvisionnement' } })) });
    get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
    expect(get().pendingCascade, 'chemin : le premier jour attend').toMatchObject({ purpose: 'travelDay' });
    get().fixerLaCadence('commande');
    expect(get().pendingCascade?.purpose, 'le premier jour ne rouvre aucune fenêtre').not.toBe('travelDay');
    expect(get().travelPlan!.log!.length).toBeGreaterThan(0);
  });

  it('fixerLaCadence en route : jour par jour → commandée, les jours suivants se jouent sans arrêt jusqu’à l’arrivée', () => {
    seedBattleRng(1);
    setup(map({ km: 60, perilDie: 0 }), [hero({ items: [ration('r1'), ration('r2'), ration('r3')], skills: [{ id: 'survie-en-exterieur', advances: 20 } as any] })]);
    allumerLesEtapes();
    banc.setState({ party: get().party.map((h) => ({ ...h, travelRole: { activityId: 'approvisionnement' } })) });
    get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
    expect(get().pendingCascade?.purpose, 'jour 1 : la journée ouvre ses fenêtres').toBe('travelDay');
    drainCascade();
    expect(get().pendingRest).toBeTruthy();
    get().fixerLaCadence('commande');
    dormir();
    expect([get().pendingCascade, get().pendingRest, positionDuGroupe(get())?.lieu], 'aucune fenêtre du matin à l’arrivée').toEqual([null, null, 'pb']);
  });

  it('fixerLaCadence en route : commandée → jour par jour, le jour suivant s’arrête', () => {
    seedBattleRng(1);
    setup(map({ km: 60, perilDie: 0 }), [hero({ items: [ration('r1'), ration('r2'), ration('r3')], skills: [{ id: 'survie-en-exterieur', advances: 20 } as any] })]);
    allumerLesEtapes();
    banc.setState({ party: get().party.map((h) => ({ ...h, travelRole: { activityId: 'approvisionnement' } })) });
    get().partirEnVoyage('r1', 'pied', { cadence: 'commande' });
    expect(get().pendingCascade, 'jour 1 : aucune fenêtre').toBeNull();
    expect(get().pendingRest).toBeTruthy();
    get().fixerLaCadence('jourParJour');
    dormir();
    expect(get().pendingCascade?.purpose, 'jour 2 : la journée ouvre ses fenêtres').toBe('travelDay');
    expect(get().travelPlan!.log!.length).toBe(1);
  });

  it('sous ordres, l’allure forcée d’un conducteur joueur se joue d’office, chaque km au journal', () => {
    reglerLaPartie('voyage-allures', true);
    seedBattleRng(1);
    const h = hero({ id: 'h', skills: [{ id: 'conduite-d-attelage', advances: 40 } as any] });
    setup({ ...map({ km: 20, perilDie: 0 }), routes: [{ ...map().routes[0], km: 20, modes: ['diligence', 'pied'], perilDie: 0 }] }, [h]);
    creditBourse(get, set, 'h', { gold: 500, silver: 0, brass: 0 });
    get().partirEnVoyage('r1', 'diligence', { allure: 'galop', cadence: 'commande' });
    expect(get().pendingCascade, 'aucune fenêtre ne s’ouvre dans la journée').toBeNull();
    const kms = traceDe('Hilda');
    expect(kms.length, 'prémisse : des km au pas de course').toBeGreaterThan(0);
    expect(new Set(kms.map((e) => (e.sorte === 'jet' && 'teste' in e.camp.sujet ? e.camp.sujet.teste.skill?.id : undefined))), 'chaque km joué laisse la trace de son Test de Conduite d’attelage').toEqual(new Set(['conduite-d-attelage']));
  });

  /** Chaque moyen de terre, sous ordres puis sans cadence déclarée : en selle, transport payant, attelage conduit. */
  const monture = (uid: string, ownerId: string): Possession => ({ uid, ownerId, nature: 'bete', ref: { id: 'cheval-de-monte' }, location: { kind: 'avec-son-proprietaire' }, items: [] } as Possession);
  it.each([
    { moyen: 'en selle', mode: 'monture', opts: { allure: 'trot' }, montures: true },
    { moyen: 'transport payant', mode: 'diligence', opts: {}, montures: false },
    { moyen: 'attelage conduit au galop', mode: 'diligence', opts: { allure: 'galop' }, montures: false },
  ] as const)('$moyen : sous ordres, aucune fenêtre ; sans cadence déclarée, jour par jour, la journée ouvre la sienne', ({ mode, opts, montures }) => {
    for (const cadence of ['commande', undefined] as const) {
      reglerLaPartie('voyage-allures', true);
      allumerLesEtapes();
      seedBattleRng(1);
      setup(map({ km: 30, modes: ['pied', 'diligence'] }), [
        hero({ id: 'h1', label: 'Hilda', travelRole: { activityId: 'approvisionnement' }, items: [ration('a'), ration('b')], skills: [{ id: 'survie-en-exterieur', advances: 20 } as any, { id: 'conduite-d-attelage', advances: 40 } as any, { id: 'equitation', advances: 20 } as any] }),
        hero({ id: 'h2', label: 'Bruno', travelRole: { activityId: 'rester-aux-aguets' }, items: [ration('c'), ration('d')], skills: [{ id: 'perception', advances: 20 } as any] }),
      ]);
      if (montures) banc.setState({ possessions: [monture('m1', 'h1'), monture('m2', 'h2')] });
      creditBourse(get, set, 'h1', { gold: 500, silver: 0, brass: 0 });
      get().partirEnVoyage('r1', mode, { ...opts, ...(cadence ? { cadence } : {}) });
      if (cadence) {
        expect(get().pendingCascade, 'sous ordres : aucune fenêtre').toBeNull();
        expect(positionDuGroupe(get())?.lieu, 'la route va au bout sans arrêt').toBe('pb');
      } else {
        expect(get().travelPlan?.mode, 'le trajet part par ce moyen').toBe(mode);
        expect(get().pendingCascade?.purpose, 'jour par jour : la journée ouvre sa fenêtre').toBe('travelDay');
      }
    }
  });

  it('hors mode local, un jour de terre aux ordres commandés reste jour par jour', () => {
    allumerLesEtapes();
    seedBattleRng(1);
    setup(map({ km: 30, perilDie: 0 }), quatrePostes());
    banc.setState({ net: { ...get().net, mode: 'hote' } });
    get().partirEnVoyage('r1', 'pied', { cadence: 'commande' });
    expect(get().travelPlan!.orders).toEqual({ cadence: 'commande' });
    expect(get().pendingCascade?.purpose, 'la journée ouvre ses fenêtres').toBe('travelDay');
  });

  it('le pilote du jour (`jouerLaJournee`) : commandé, la bande et le Test qui la suit se jouent d’office au journal ; sinon il s’arrête sur la bande', () => {
    for (const commandee of [false, true]) {
      const a = hero({ id: 'a', label: 'Anna', skills: [{ id: 'survie-en-exterieur', characteristic: 'intelligence', advances: 5 } as any] });
      const b = hero({ id: 'b', label: 'Bert', skills: [{ id: 'survie-en-exterieur', characteristic: 'intelligence', advances: 5 } as any] });
      banc.setState({ party: [a, b], pendingCascade: null, journal: [] });
      const bande = bandStep({ stake: { authored: 'Le Test.' }, id: 'stage-postes', kind: 'etapePosteEnBande', label: t('step.stagePostes') }, [a, b].map((h) => ({
        id: h.id, teste: { skill: { id: 'survie-en-exterieur' } }, label: testSkillLabel({ skill: { id: 'survie-en-exterieur' } }, get().catalogue), interactive: true, result: null, difficulty: 'intermediaire' as const,
        ...rollStep({ actor: h, test: { skill: { id: 'survie-en-exterieur' } }, difficulty: 'intermediaire' }),
      })))!;
      const peril = monoStep({ id: 'peril-survie', kind: 'etapePoste', actor: a, label: t('step.stagePostes'), difficulty: 'accessible',
        stake: stakeRef('voyage', 'route-peripetie-survie', undefined, get().catalogue), ligne: { test: { skill: { id: 'survie-en-exterieur' } } } })!;
      banc.setState({ travelPlan: commandee ? { orders: { cadence: 'commande' } } as never : null });
      jouerLaJournee(get, set, [bande, peril], { title: fixtureText('Jour'), purpose: 'travelDay' }, true);
      const pc = get().pendingCascade;
      if (!commandee) {
        expect(pc?.participants[pc.cursor].kind, 'jour par jour : arrêt sur la bande').toBe('etapePosteEnBande');
        continue;
      }
      expect(pc, 'commandé : la journée va au bout').toBeNull();
      for (const label of ['Anna', 'Bert']) expect(traceDe(label).length, `la rangée de ${label} laisse sa ligne`).toBeGreaterThanOrEqual(1);
      expect(traceDe('Anna').length, 'le Test qui suit laisse aussi la sienne').toBe(2);
    }
  });
});

describe('Rester aux aguets, de l’Étape au combat (#4154)', () => {
  const combat = { type: 'startCombat', encounter: { id: 'enc-test' } } as const;
  const transition = { type: 'transition', scene: { id: 'lieu-b-scene' } } as const;
  const embuscade = { perilDie: 8, ambush: { scene: transition.scene, encounter: combat.encounter.id } };
  const miseEnPlace = (route: Partial<MapRouteTrace>, surpris: 'groupe' | 'ennemis' = 'groupe') => {
    seedBattleRng(1);
    const scenes = [sceneA(surpris), sceneBAvecLaRencontre(surpris)];
    const worldMap = map({ provenances: { perilDie: { maison: 'Seuil du banc de voyage.' } }, ...route });
    const identite = { type: 'projet', id: 'voyage-aux-aguets', label: 'Voyage aux aguets', versionContenu: 1, maison: 'Banc de voyage.' } as const;
    const projet = parseProject(documentDeProjet(identite, scenes, { worldMap, narratif: emptyNarratif() }));
    setup(projet.worldMap!, [hero({
      travelRole: { activityId: 'rester-aux-aguets' },
      items: [ration('r1'), ration('r2')],
      skills: [{ id: 'perception', characteristic: 'initiative', advances: 20 }, { id: 'discretion', characteristic: 'agilite', advances: 60 }],
    })], projet.scenes);
    poserLesTablesDuVoyage(PERIPETIE_ATTAQUE);
    get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
  };
  const poser = (aguets: number, seuil = 8): PoseDe => (etape) => {
    switch (etape.kind) {
      case 'etape-meteo': return 31;
      case 'etapePosteEnBande': return aguets;
      case 'rencontreDeVoyageDuJour': return seuil;
      case 'rencontreDeVoyage': return 1;
      case 'perilDeScene': return 1;
      default: return undefined;
    }
  };
  const enjeuSurprise = () => combatStakeRef('embuscade-reperer', undefined, get().catalogue);
  const surpriseEnCours = () => get().pendingCascade?.participants.map((s) => s.stake) ?? [];

  beforeEach(() => {
    allumerLesEtapes();
    setCadence('manuel');
    setDesFixes(true);
  });
  afterEach(() => {
    retablirLaPartie('voyage-etapes');
    resetDesFixes();
  });

  it.each([
    { aguets: 21, peripetie: 92, surprise: false },
    { aguets: 92, peripetie: 92, surprise: true },
    { aguets: 92, peripetie: 21, surprise: false },
  ])('péripétie d’attaque : aguets $aguets, Perception $peripetie, Surprise $surprise', ({ aguets, peripetie, surprise }) => {
    miseEnPlace(embuscade);
    const { etapes, test } = draineEtJoueLeTest(poser(aguets), peripetie);
    expect(etapes).toContain('etapePosteEnBande');
    expect(test?.roll, 'le Test de Perception de la péripétie (LDB 51 l.221)').toBe(peripetie);
    expect(get().travelRecap?.then?.kind).toBe('ambush');
    expect(get().battle).toBeNull();
    get().fenetreFermer('recitDeVoyage');
    expect(get().battle).not.toBeNull();
    if (surprise) expect(surpriseEnCours()).toContainEqual(enjeuSurprise());
    else expect(surpriseEnCours()).not.toContainEqual(enjeuSurprise());
  });

  it('l’embuscade configurée après minuit reste couverte si l’Étape n’a pas changé', () => {
    miseEnPlace({ ...embuscade, perils: [{ label: 'Retard jusqu’à l’aube', chance: 100, effects: [{ type: 'setTime', heure: 6 }] }] });
    const jour = dayIndex(get().gameTime);
    const { etapes, test } = draineEtJoueLeTest(poser(21), 92);
    expect(test).toMatchObject({ roll: 92, success: false });
    expect(etapes.filter((kind) => kind === 'etapePosteEnBande')).toHaveLength(1);
    expect(dayIndex(get().gameTime)).toBe(jour + 1);
    expect(get().travelRecap?.then?.kind).toBe('ambush');
    expect(get().battle).toBeNull();
    get().fenetreFermer('recitDeVoyage');
    expect(get().scene?.id).toBe('lieu-b-scene');
    expect(get().battle).not.toBeNull();
    expect(surpriseEnCours()).not.toContainEqual(enjeuSurprise());
  });

  it('la garde du groupe laisse jouer l’embuscade tendue aux ennemis', () => {
    miseEnPlace(embuscade, 'ennemis');
    draineEtJoueLeTest(poser(21), 92);
    get().fenetreFermer('recitDeVoyage');
    expect(get().battle).not.toBeNull();
    expect(draineCascade(get, 40)).toContain('discretionDeLEmbuscade');
    expect(get().battle!.log.map((e) => e.entree)).toContainEqual(expect.objectContaining({
      sorte: 'opposition',
      attaquant: expect.objectContaining({ nom: 'Hilda', sujet: { libelle: 'Discrétion' } }),
      defenseur: expect.objectContaining({ nom: 'Brigand', sujet: expect.objectContaining({ teste: { skill: expect.objectContaining({ id: 'perception' }) }, precision: { libelle: 'Surprise' } }) }),
    }));
  });

  it('après la halte, la réussite de l’Étape précédente ne couvre plus la suivante', () => {
    // 60 km, deux Étapes : la seconde s'ouvre le jour qui passe ses 30 km, le lendemain de la halte. EDOC 048 l.9
    miseEnPlace({ ...embuscade, km: 60 });
    expect(draineCascade(get, 40, poser(21, 1))).toContain('etapePosteEnBande');
    expect(get().battle).toBeNull();
    expect(get().pendingRest?.travelHalt).toBe(true);
    get().fenetreValider('repos');
    const { etapes } = draineEtJoueLeTest(poser(92), 92);
    expect(etapes.filter((kind) => kind === 'etapePosteEnBande')).toHaveLength(1);
    expect(get().travelRecap?.then?.kind).toBe('ambush');
    get().fenetreFermer('recitDeVoyage');
    expect(get().battle).not.toBeNull();
    expect(surpriseEnCours()).toContainEqual(enjeuSurprise());
  });

  it('une transition sans combat ne transmet pas la protection au combat libre dans la scène atteinte', () => {
    miseEnPlace({ perils: [{ label: 'Arrivée au pont', chance: 100, effects: [transition] }] });
    draineEtJoueLeTest(poser(21), 92);
    get().fenetreFermer('recitDeVoyage');
    expect(get().travelPlan?.interrupted).toBe(true);
    expect(get().scene?.id).toBe('lieu-b-scene');
    expect(get().battle).toBeNull();
    get().lancerLeCombat('enc-test');
    expect(get().battle).not.toBeNull();
    expect(surpriseEnCours()).toContainEqual(enjeuSurprise());
  });

  it('l’entrée de combat d’une Rencontre jouée dans l’Étape lit aussi la porte', () => {
    const rencontre = applierQuiOuvre('rencontreDeVoyage', { kind: 'effet', effet: combat });
    miseEnPlace({});
    const etapes = draineEtapes(get, 40, poser(1, 1));
    expect(rencontre.n).toBe(1);
    expect(get().battle).not.toBeNull();
    expect(etapes.map((e) => e.stake)).not.toContainEqual(enjeuSurprise());
    expect(surpriseEnCours()).not.toContainEqual(enjeuSurprise());
  });
});

describe('#4804 — la route passe à pied en tête de la journée où un héros n’est plus en selle', () => {
  /** Le geste du groupe qui continue à pied. */
  const A_PIED = { sorte: 'geste', acteur: null, geste: { verbe: 'continuerAPied' } };
  /** Trajet de `km` en selle (63 km le premier jour) ; le héros descend à la halte du premier soir, puis dort. */
  function descendreALaHalte(km: number): void {
    reglerLaPartie('voyage-allures', true);
    seedBattleRng(1);
    setup(map({ km, perilDie: 0 }), [hero({ items: [ration('r1'), ration('r2'), ration('r3')] })]);
    banc.setState({ possessions: [{ uid: 'm1', ownerId: 'h', nature: 'bete', ref: { id: 'cheval-de-monte' }, location: { kind: 'avec-son-proprietaire' }, items: [] } as Possession] });
    get().partirEnVoyage('r1', 'monture', { cadence: 'commande' });
    expect(get().pendingRest, 'prémisse : la halte du premier soir').toBeTruthy();
    expect(get().travelPlan?.mode).toBe('monture');
    get().quitterLaSelle('m1');
    get().fixerLaCadence('jourParJour');
    get().fenetreValider('repos');
  }

  it('descendre à la halte du soir : le lendemain part à pied, sans calage', () => {
    descendreALaHalte(200);
    for (let i = 0; i < 40 && get().pendingCascade; i++) avanceEtapeCascade(get);
    expect(get().travelPlan?.mode).toBe('pied');
    expect(get().travelPlan?.interrupted ?? false).toBe(false);
    expect(get().journal).toContainEqual(A_PIED);
    expect(get().journal).not.toContainEqual(entreeDeRefus({ motif: 'surcharge' }));
    const log = get().travelPlan?.log ?? [];
    const jourDuLendemain = log[log.length - 1];
    expect(jourDuLendemain?.lines.map((l) => l.entree)).toContainEqual(A_PIED);
  });

  it('arrivée le jour du passage à pied : le récit de voyage dit « à pied »', () => {
    descendreALaHalte(80);
    runToEnd();
    expect(get().travelPlan, 'arrivé').toBeNull();
    expect(get().travelRecap?.status).toBe('arrived');
    expect(get().travelRecap?.mode).toBe('pied');
  });
});

// ─────────────────────────────────────────────────────────────────────────────────────────────
// #4005 — « Territoire hostile » : le groupe choisit de traverser (un Test que chaque héros fait, un seul échec le jette
// dans l'embuscade de la route, `embuscadeDeRoute`) ou de contourner (un Exténué pour chacun). EDOC 054 l.48
// ─────────────────────────────────────────────────────────────────────────────────────────────
describe('Rencontre « Territoire hostile » : traverser ou contourner (#4005)', () => {
  type Consequence = NonNullable<RangeeDEtape['consequence']>;
  const territoire: Consequence = { kind: 'choix', invite: 'Traverser la lande', options: [{ id: 'oui', label: 'Oui', flow: {
      kind: 'test', test: { skill: { id: 'discretion' }, difficulty: 'intermediaire', chacun: 'tous' },
      reussite: { kind: 'sequence', etapes: [] },
      echec: { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'embuscadeDeRoute', surpris: true }] } },
    } }, { id: 'non', label: 'Non', flow: { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'condition', id: { id: 'extenue' }, value: 1 }] } } }] };
  /** Les trois tables de Rencontre, au d6, ne portent qu'une rangée : la lande. */
  function livreDeLaLande(): Catalogue {
    const fond = get().catalogue;
    const source = { book: 'livre-de-la-lande', page: 1 };
    const rangee = (id: string): RangeeDEtape => ({ min: 1, max: 6, id, label: 'La lande', consequence: territoire });
    return catalogueDeTest({
      ...bibliothequeDe(fond), regles: fond.composition.regles,
      'books.json': [...fond['books.json'], { id: source.book, type: 'books', label: 'Rencontres de la lande', abbr: 'TEST', langue: 'VF', folder: null }],
      ...LIVRE_DES_PROFILS,
      'tables.json': avecLesTablesDEtape(fond['tables.json'], { n: 1, sides: 6 }, (c) => (c === 'positives' ? [rangee('lande-positive')] : c === 'fortuites' ? [rangee('lande-fortuite')] : [rangee('lande-dangereuse')])),
    });
  }
  /** Anna se fond dans la lande (Discrétion 95), Bert pas (30). */
  const groupe = (): Combatant[] => [
    hero({ id: 'a', label: 'Anna', items: [ration('ra')], skills: [{ id: 'discretion', advances: 65 } as any] }),
    hero({ id: 'b', label: 'Bert', items: [ration('rb')] }),
  ];
  const AVEC_EMBUSCADE = { ambush: { scene: { id: 'lieu-a-scene' }, encounter: 'enc-test' } };
  const extenue = { avant: {} as Record<string, number>, passages: 0 };
  /** Les verdicts du Test de chacun, relevés au seam des tables : les rangées jouées et l'issue agrégée. */
  const verdicts: { rangees: { id: string; success: boolean }[]; success: boolean }[] = [];
  const partir = (route: Partial<MapRouteTrace>, orders?: { cadence: 'commande' }) => {
    banc.recomposer(livreDeLaLande());
    extenue.passages = 0;
    verdicts.length = 0;
    const appliers = tablesDuJeu().appliers;
    const rencontre = garanti(appliers.rencontreDeVoyage, 'rencontreDeVoyage', 'applier');
    const testDeChacun = garanti(appliers.testDeChacun, 'testDeChacun', 'applier');
    avecLesTables({ appliers: { ...appliers,
      rencontreDeVoyage: (g, s, step, h, sctx) => {
        extenue.passages++;
        extenue.avant = Object.fromEntries(g().party.map((m) => [m.id, stacks(m, 'extenue')]));
        return rencontre(g, s, step, h, sctx);
      },
      testDeChacun: (g, s, step, h, sctx) => {
        if (step.result) verdicts.push({ rangees: (step.participants ?? []).map((r) => ({ id: r.id, success: !!r.result?.success })), success: step.result.success });
        return testDeChacun(g, s, step, h, sctx);
      },
    } });
    seedBattleRng(7);
    setup(map({ km: 30, perilDie: 0, ...route }), groupe());
    get().partirEnVoyage('r1', 'pied', orders);
    for (let i = 0; i < 40 && extenue.passages === 0; i++) avanceEtapeCascade(get);
    expect(extenue.passages, 'prémisse : la Rencontre est tirée').toBe(1);
  };
  const enCours = () => { const p = get().pendingCascade; return p?.participants[p.cursor]; };
  /** Joue la décision du groupe et, s'il traverse, le Test de chacun au d100 `d100`. */
  const decider = (choix: 'oui' | 'non', d100 = 50): void => {
    const des = vi.spyOn(battleRng(), 'int').mockImplementation(() => d100);
    try {
      for (let i = 0; i < 20 && (enCours()?.kind === 'choixDeFlux' || enCours()?.kind === 'testDeChacun'); i++) avanceEtapeCascade(get, undefined, () => choix);
    } finally { des.mockRestore(); }
    for (let i = 0; i < 40 && get().pendingCascade; i++) avanceEtapeCascade(get);
    banc.reprendreTout();
  };
  const extenues = () => Object.fromEntries(get().party.map((m) => [m.id, stacks(m, 'extenue')]));
  const plus = (n: number) => Object.fromEntries(Object.entries(extenue.avant).map(([id, v]) => [id, v + n]));
  const embuscadePosee = () => {
    expect(get().travelPlan?.interrupted, 'l’embuscade interrompt le jour').toBe(true);
    expect(get().travelRecap?.then, 'la rencontre de la route, sa scène, sans surprise').toEqual({ kind: 'ambush', scene: 'lieu-a-scene', encounter: 'enc-test', noSurprise: false });
    expect(get().battle, 'le combat attend l’acquittement du récit').toBeNull();
    get().fenetreFermer('recitDeVoyage');
    expect(get().battle, 'le combat se lance à l’acquittement').not.toBeNull();
  };
  const laHalteSOuvre = () => {
    expect(get().travelPlan?.interrupted ?? false, 'aucune interruption').toBe(false);
    expect(get().pendingRest, 'la halte s’ouvre').toBeTruthy();
  };

  for (const [cadence, orders] of [['rapide', undefined], ['manuel', undefined], ['commande', { cadence: 'commande' } as const]] as const) {
    describe(`cadence ${cadence}`, () => {
      beforeEach(() => { if (cadence !== 'commande') setCadence(cadence); allumerLesEtapes(); });
      afterEach(() => { setCadence('manuel'); retablirLaPartie('voyage-etapes'); });

      it('traverser, chacun réussit : pas d’embuscade, la halte', () => {
        partir(AVEC_EMBUSCADE, orders);
        decider('oui', 3);
        expect(verdicts).toEqual([{ rangees: [{ id: 'a', success: true }, { id: 'b', success: true }], success: true }]);
        laHalteSOuvre();
      });

      it('traverser, un seul échoue : l’embuscade de la route, le combat à l’acquittement', () => {
        partir(AVEC_EMBUSCADE, orders);
        decider('oui', 50);
        expect(verdicts).toEqual([{ rangees: [{ id: 'a', success: true }, { id: 'b', success: false }], success: false }]);
        embuscadePosee();
      });

      it('contourner : un Exténué pour chacun, aucun Test', () => {
        partir(AVEC_EMBUSCADE, orders);
        decider('non');
        expect(verdicts, 'aucun Test').toEqual([]);
        expect(extenues()).toEqual(plus(1));
        laHalteSOuvre();
      });
    });
  }

  it('route sans embuscade : l’embuscade tirée reste sans objet, rien d’autre', () => {
    allumerLesEtapes();
    try {
      partir({});
      decider('oui', 50);
      expect(verdicts.map((v) => v.success), 'le Test échoue').toEqual([false]);
      expect(get().journal.filter((e) => e.sorte === 'sansObjet')).toEqual([expect.objectContaining({ raison: { op: 'embuscadeDeRoute' } })]);
      expect(extenues()).toEqual(plus(0));
      laHalteSOuvre();
    } finally { retablirLaPartie('voyage-etapes'); }
  });

  it('hors d’une journée de voyage terrestre, l’embuscade de la route est refusée', () => {
    expect(refusDOpDuMonde(get(), { op: 'embuscadeDeRoute', surpris: true })).toEqual({ motif: 'horsDeLaJournee' });
  });
});

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
// #7502 — une embuscade dont la rencontre attend un adversaire oppose une bande tirée au hasard, selon la route et sa région
// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
describe('Embuscade à adversaire : une bande tirée des dangers de la route (#7502)', () => {
  const VALEUR = 3000;
  const plateau: Scene = { ...emptyScene('scene-test', 24, 16), id: 'plateau', label: 'Le plateau', entryPoints: { adverse: { x: 16, y: 8 } }, encounters: [{ id: 'rencontre', members: [], adversaire: { id: 'adverse' } }] };
  const carteDuFief = (region: Partial<NonNullable<WorldMap['regions']>[number]>, route: Partial<MapRouteTrace>): WorldMap => ({
    ...map({ km: 30, perilDie: 0, region: { id: regionDeTest('fief') }, ambush: { scene: { id: 'plateau' }, encounter: 'rencontre' }, ...route }),
    regions: [{ id: regionDeTest('fief'), label: 'Fief', milieux: ['foret-temperee'], ...region }],
  });
  const deLaRegion = { valeurDesRencontres: VALEUR, provenanceDeLaValeurDesRencontres: { maison: 'fixture' } };
  const HOSTILE: RangeeDEtape = {
    ...rangeeDeFixture('territoire-hostile'),
    consequence: {
      kind: 'choix', invite: 'Traverser',
      options: [
        { id: 'oui', label: 'Oui', flow: { kind: 'test', test: { skill: { id: 'discretion' }, difficulty: 'intermediaire', chacun: 'tous' }, reussite: { kind: 'sequence', etapes: [] }, echec: { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'embuscadeDeRoute', surpris: true }] } } } },
        { id: 'non', label: 'Non' },
      ],
    },
  };
  const RANGEES = {
    'Territoire hostile': { route: {}, graine: 5, poser: () => { allumerLesEtapes(); poserLesTablesDuVoyage(undefined, () => HOSTILE); } },
    'Attaqués !': { route: { perilDie: 8 }, graine: 326, poser: () => { retablirLaPartie('voyage-etapes'); poserLesTablesDuVoyage(PERIPETIE_ATTAQUE); } },
  } as const;
  afterEach(() => { retablirLaPartie('voyage-etapes'); });
  const maladroits = (n: number, p: Partial<Combatant> = {}) => Array.from({ length: n }, (_, i) => hero({ id: `h${i}`, label: `H${i}`, ...p, characteristics: { ...hero().characteristics, agilite: 1, initiative: 1, ...p.characteristics } }));
  /** Part sur la route du fief à la graine de la rangée, jusqu'à la fin du jour : traverser, et manquer le Test. */
  const voyager = (rangee: keyof typeof RANGEES, party: Combatant[], region: Parameters<typeof carteDuFief>[0] = deLaRegion): void => {
    const { route, graine, poser } = RANGEES[rangee];
    setup(carteDuFief(region, route), party, [sceneA(), sceneB(), plateau]);
    poser();
    seedBattleRng(graine);
    get().partirEnVoyage('r1', 'pied', { cadence: 'commande' });
    for (let i = 0; i < 60 && get().pendingCascade; i++) avanceEtapeCascade(get, undefined, () => 'oui');
  };
  /** Les profils que le combat de l'embuscade oppose au groupe, un par ennemi. */
  const ennemis = () => garanti(get().battle, 'r1', 'combat de l’embuscade').combatants.filter((c) => c.camp !== 'groupe').map((c) => garanti(c.creatureId, c.id, 'profil de l’ennemi')).sort();
  const candidats = () => garanti(dangersDeLaRoute(get().worldMap!, { id: 'r1' }, get().catalogue), 'r1', 'dangers').candidats;
  const candidat = (profil: string) => garanti(candidats().find((c) => c.profil === profil), profil, 'agresseur de la route');

  for (const rangee of ['Territoire hostile', 'Attaqués !'] as const) {
    it(`« ${rangee} » : la bande tient sous la valeur de la région, et le combat l’oppose au groupe`, () => {
      voyager(rangee, maladroits(4));
      get().fenetreFermer('recitDeVoyage');
      expect(ennemis().length).toBeGreaterThan(0);
      expect(ennemis().reduce((s, profil) => s + candidat(profil).valeur, 0)).toBeLessThanOrEqual(VALEUR);
      expect(get().scene?.id, 'une copie : la scène d’auteur reste vierge').not.toBe('plateau');
      expect(get().cargoRaid, 'la cargaison du convoi est en jeu').toBe(true);
    });
  }

  it('la force du groupe ne change pas la bande', () => {
    const tirage = (party: Combatant[]) => { voyager('Attaqués !', party); get().fenetreFermer('recitDeVoyage'); return ennemis(); };
    const faible = tirage(maladroits(1));
    expect(tirage(maladroits(1, { characteristics: { ...hero().characteristics, 'capacite-de-combat': 90, force: 90, endurance: 90 }, xp: 20000 }))).toEqual(faible);
  });

  it('dés fixés : chaque membre de la bande attend son dé, et la face posée choisit son profil (#7589)', () => {
    voyager('Attaqués !', maladroits(1));
    setDesFixes(true);
    try {
      get().fenetreFermer('recitDeVoyage');
      const enAttente = () => { const c = get().pendingCascade; return c?.participants[c.cursor]; };
      expect(get().battle, 'le combat attend les dés').toBeNull();
      const premier = garanti(enAttente(), 'r1', 'dé de la bande');
      expect(premier.de?.spec).toEqual({ n: 1, sides: candidats().length });
      const seulSuffit = candidats().map((c, i) => ({ valeur: c.valeur, face: i + 1 })).filter((c) => c.valeur >= VALEUR * 0.8 && c.face !== premier.de!.forcedRoll);
      const { face } = garanti(seulSuffit[0], 'r1', 'agresseur qui tient la bande à lui seul');
      const choisi = candidats()[face - 1];
      avanceEtapeCascade(get, () => face);
      for (let i = 0; i < 200 && enAttente()?.kind === 'naissance'; i++) avanceEtapeCascade(get);
      expect(ennemis()).toContain(choisi.profil);
      expect(new Set(ennemis().map((profil) => candidat(profil).peuple))).toEqual(new Set([choisi.peuple]));
    } finally { resetDesFixes(); }
  });

  it('région sans valeur : l’embuscade reste sans objet, le jour continue', () => {
    voyager('Attaqués !', maladroits(2), {});
    expect(get().travelPlan?.interrupted ?? false).toBe(false);
    expect(get().journal.filter((e) => e.sorte === 'sansObjet')).toEqual([expect.objectContaining({ raison: { op: 'embuscadeDeRoute' } })]);
  });
});

// ─────────────────────────────────────────────────────────────────────────────────────────────
// #4005 — « Monture en fuite » : une bête en selle tirée au dé du monde s'enfuit ; chaque volontaire prend un Exténué, fait
// le Test d'Exposition que la nuit lui impose et la retrouve ; sans volontaire, elle est perdue. EDOC 054 l.54
// ─────────────────────────────────────────────────────────────────────────────────────────────
describe('Rencontre « Monture en fuite » : chaque volontaire part chercher la bête (#4005)', () => {
  type Consequence = NonNullable<RangeeDEtape['consequence']>;
  const QUESTION = 'Chercher la bête';
  const fuite: Consequence = { kind: 'sequence', etapes: [
    { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'montureEnFuite' }] } },
    { kind: 'effet', effet: { type: 'ops', on: { volontaires: QUESTION }, ops: [{ op: 'condition', id: { id: 'extenue' }, value: 1 }, { op: 'testDExposition' }, { op: 'montureRetrouvee' }] } },
    { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'monturePerdue' }] } },
  ] };
  /** Chaque saison tire la Météo `meteo` ; chaque table de Rencontre au d6 ne porte qu'une rangée, la fuite ; la bête de
   *  fixture est au bestiaire. */
  function livreDeLaFuite(meteo: Weather): Catalogue {
    const fond = get().catalogue;
    const source = { book: 'livre-de-la-fuite', page: 1 };
    const rangee = (id: string): RangeeDEtape => ({ min: 1, max: 6, id, label: 'La fuite', consequence: fuite });
    return catalogueDeTest({
      ...bibliothequeDe(fond), regles: fond.composition.regles,
      'books.json': [...fond['books.json'], { id: source.book, type: 'books', label: 'Le livre de la fuite', abbr: 'TEST', langue: 'VF', folder: null }],
      ...livreAugmente(fond, LIVRE_DE_LA_BETE),
      'maladies.json': [...fond['maladies.json'], MALADIE_DE_TEST],
      'weather.json': {
        ...fond['weather.json'],
        saisons: saisonsDuCalendrierDeFixture([{ min: 1, max: null, temps: { id: meteo } }], { n: 1, sides: 100 }),
        conditions: fond['weather.json'].conditions.map(({ id }) => ({ id, label: `Météo ${id}`, icon: 'meteo/beau', ...(id === 'pluie' ? { temperature: TEMPS_DE_TEST[0].temperature } : {}) })),
        temperatures: [...fond['weather.json'].temperatures, ...TEMPERATURES_DE_TEST],
        physicalTestChars: [],
      },
      ...LIVRE_DES_PROFILS,
      'tables.json': avecLesTablesDEtape(fond['tables.json'], { n: 1, sides: 6 }, (c) => (c === 'positives' ? [rangee('fuite-positive')] : c === 'fortuites' ? [rangee('fuite-fortuite')] : [rangee('fuite-dangereuse')])),
    });
  }
  /** La bête de fixture dressée à la monte : elle porte son propriétaire. */
  const bete = (uid: string, ownerId: string): Possession => ({ uid, ownerId, nature: 'bete', ref: { id: BETE_DE_FIXTURE }, learnedTraits: ['dresse-monture'], location: { kind: 'avec-son-proprietaire' }, items: [] } as Possession);
  const cape = (uid: string): ItemInstance => ({ ...itemFromTrappingById('cape', idsDeTest)!, uid, equipped: true });
  const tente = (uid: string): ItemInstance => ({ ...itemFromTrappingById('tente', idsDeTest)!, uid });
  type Applier = NonNullable<ReturnType<typeof tablesDuJeu>['appliers'][string]>;
  /** Les étapes appliquées, dans l'ordre : genre, porteur, Difficulté de chaque rangée, et à l'instant de l'application la
   *  bête marquée en fuite et les bêtes détruites. */
  const jouees: { kind: string; actorId?: string; rangees?: [string, string | undefined][]; faces?: number; enFuite?: string; detruites: string[] }[] = [];
  const GENRES = ['rencontreDeVoyage', 'volontaireDeFlux', 'operationsDuMondeDe', 'etapeExposition', 'etapeFinDEtape'];
  const detruites = () => get().possessions.filter((p) => p.destroyed).map((p) => p.uid);
  const relever = () => {
    jouees.length = 0;
    const jeu = tablesDuJeu().appliers;
    const espion = (kind: string): Applier => (g, s, step, h, sctx) => {
      jouees.push({
        kind: step.kind, ...(step.actorId ? { actorId: step.actorId } : {}),
        ...(step.participants ? { rangees: step.participants.map((r): [string, string | undefined] => [r.id, r.difficulty]) } : {}),
        ...(step.de ? { faces: step.de.spec.sides } : {}),
        ...(g().travelPlan?.montureEnFuite ? { enFuite: g().travelPlan!.montureEnFuite!.possessionUid } : {}), detruites: detruites(),
      });
      return garanti(jeu[kind], kind, 'applier')(g, s, step, h, sctx);
    };
    avecLesTables({ appliers: { ...jeu, ...tableTotale(GENRES, (kind) => espion(kind)) } });
  };
  const CADENCES = [
    ['rapide', () => setCadence('rapide'), undefined],
    ['manuelle', () => setCadence('manuel'), { cadence: 'jourParJour' }],
    ['sous ordres', () => setCadence('manuel'), { cadence: 'commande' }],
  ] as const;
  /** Chaque dé du jet tombe à 5 (au plus à la face haute du dé) : chaque Test réussit, le dé de deux bêtes tire la seconde. */
  const desA5 = () => { const des = vi.spyOn(battleRng(), 'int').mockImplementation((min, max) => Math.max(min, Math.min(max, 5))); onTestFinished(() => des.mockRestore()); };
  const finDuJour = () => !!get().pendingRest || !get().travelPlan;
  /** Part sous la Météo `meteo` avec le groupe et ses bêtes, puis joue le jour : les `volontaires` disent oui. */
  const jouerLeJour = (meteo: Weather, groupe: Combatant[], betes: Possession[], volontaires: readonly string[], orders?: { cadence: 'jourParJour' | 'commande' }, pose?: PoseDe) => {
    banc.recomposer(livreDeLaFuite(meteo));
    relever();
    seedBattleRng(7);
    setup(map({ km: 30, perilDie: 0 }), groupe);
    banc.setState({ possessions: betes });
    desA5();
    get().partirEnVoyage('r1', 'pied', orders);
    const choisir: ChoisitCle = (etape) => (etape.kind === 'volontaireDeFlux' ? (volontaires.includes(etape.actorId ?? '') ? 'oui' : 'non') : undefined);
    for (let i = 0; i < 300 && !finDuJour(); i++) {
      if (get().pendingCascade) avanceEtapeCascade(get, pose, choisir);
      else banc.reprendreTout();
    }
    expect(jouees.filter((j) => j.kind === 'rencontreDeVoyage'), 'prémisse : la Rencontre est tirée').toHaveLength(1);
    expect(finDuJour(), 'prémisse : le jour se clôt').toBe(true);
  };
  /** Chaque héros s'approvisionne (Survie 70) : au dé de 5, un Succès impressionnant tire la Rencontre. EDOC 054 l.3 */
  const poste = (activityId: string): Partial<Combatant> => ({ travelRole: { activityId }, skills: [{ id: 'survie-en-exterieur', advances: 40 } as any] });
  const anna = (p: Partial<Combatant> = {}) => hero({ id: 'a', label: 'Anna', items: [ration('ra')], ...poste('approvisionnement'), ...p });
  const bert = (p: Partial<Combatant> = {}) => hero({ id: 'b', label: 'Bert', items: [ration('rb')], ...poste('approvisionnement'), ...p });
  const extenues = () => get().party.map((h) => [h.id, stacks(h, 'extenue')]);
  const expositions = () => jouees.filter((j) => j.kind === 'etapeExposition').flatMap((j) => j.rangees ?? []);

  beforeEach(() => { reglerLaPartie('voyage-attraper-froid', false); allumerLesEtapes(); });
  afterEach(() => { setCadence('manuel'); retablirLaPartie('voyage-etapes'); retablirLaPartie('voyage-attraper-froid'); });

  for (const [nom, poserLaCadence, orders] of CADENCES) describe(`cadence ${nom}`, () => {
    beforeEach(() => poserLaCadence());

    it('aucun volontaire : la bête est perdue', () => {
      jouerLeJour('beau', [anna(), bert()], [bete('m1', 'a')], [], orders);
      expect(jouees.filter((j) => j.kind === 'volontaireDeFlux').map((j) => [j.actorId, j.enFuite]), 'la question suit la marque').toEqual([['a', 'm1'], ['b', 'm1']]);
      expect(detruites()).toEqual(['m1']);
      expect(get().journal.flatMap((e) => (e.sorte === 'donnee' && e.detail ? [e.detail] : [])), 'la rencontre tirée, puis la fuite nomme la bête et son propriétaire, puis la perte').toEqual([
        { nature: 'rangeeCommune', jet: 5, libelle: 'La fuite' },
        { nature: 'beteEnFuite', animal: 'Bête de fixture', proprietaire: 'Anna' },
      ]);
      const proprietaire = get().party.find((h) => h.id === 'a')!;
      expect(get().journal.filter((e) => e.sorte === 'fait' && e.fait.genre === 'possession' && 'possession' in e.fait.objet), 'puis la perte, chez le propriétaire, sous la rangée qui la cause').toEqual([
        entreeDeFait(proprietaire, faitDePossession(proprietaire, { possession: { id: 'm1', nom: 'Bête de fixture' } }, -1), { libelle: refLabel('effectTableRows', { id: 'fuite-positive' }, undefined, get().catalogue) }),
      ]);
      expect(get().travelPlan?.montureEnFuite, 'la marque est effacée').toBeUndefined();
      expect(extenues()).toEqual([['a', 0], ['b', 0]]);
    });

    it('deux volontaires : chacun prend un Exténué, la bête est gardée', () => {
      jouerLeJour('beau', [anna(), bert()], [bete('m1', 'a')], ['a', 'b'], orders);
      expect(extenues()).toEqual([['a', 1], ['b', 1]]);
      expect(detruites()).toEqual([]);
      expect(get().travelPlan?.montureEnFuite).toBeUndefined();
      expect(expositions(), 'Beau temps : aucun Test d’Exposition').toEqual([]);
    });

    it('cape et tente sous la Pluie : un seul Test, celui du chercheur, hors de l’abri, à la Difficulté nue de la Pluie ; EDOC 052 l.43', () => {
      reglerLaPartie('voyage-attraper-froid', true);
      jouerLeJour('pluie', [anna({ items: [ration('ra'), cape('ca'), tente('ta')] }), bert({ items: [ration('rb'), cape('cb')] })], [bete('m1', 'a')], ['a'], orders);
      expect(expositions()).toEqual([['a', 'intermediaire']]);
    });

    it('option « Attraper froid » éteinte, l’Exposition encore ouverte : la bête retrouvée n’est pas perdue', () => {
      jouerLeJour('pluie', [anna(), bert()], [bete('m1', 'a')], ['a'], orders);
      expect(jouees.filter((j) => j.kind === 'etapeExposition').map((j) => [j.actorId, j.enFuite ?? null, j.detruites]), 'à l’Exposition, la marque est effacée').toEqual([['a', null, []]]);
      expect(detruites()).toEqual([]);
    });

    it('deux bêtes : le dé du monde tire la seconde', () => {
      jouerLeJour('beau', [anna(), bert()], [bete('m1', 'a'), bete('m2', 'b')], [], orders);
      expect(jouees.filter((j) => j.kind === 'operationsDuMondeDe').map((j) => j.faces), 'un dé à deux faces').toEqual([2]);
      expect(detruites()).toEqual(['m2']);
    });
  });

  it('Plein air réussi à l’Étape : le chercheur ne fait aucun Test d’Exposition', () => {
    jouerLeJour('pluie', [anna(poste('plein-air')), bert()], [bete('m1', 'a')], ['a', 'b']);
    expect(extenues(), 'prémisse : les deux cherchent').toEqual([['a', 1], ['b', 1]]);
    expect(expositions()).toEqual([]);
  });

  it('Météo clémente : aucun Test d’Exposition', () => {
    jouerLeJour('beau', [anna(), bert()], [bete('m1', 'a')], ['a']);
    expect(extenues()).toEqual([['a', 1], ['b', 0]]);
    expect(expositions()).toEqual([]);
  });

  describe('le chercheur rate son Test d’Exposition sous la Pluie, en saison froide : le rhume suit l’option « Attraper froid » ; EDOC 052 l.45', () => {
    beforeEach(() => { setCadence('manuel'); setDesFixes(true); });
    afterEach(() => resetDesFixes());
    /** Le dé du Test d'Exposition tombe à 100 ; tout autre dé suit le jet. */
    const rateLExposition: PoseDe = (etape) => (etape.kind === 'etapeExposition' ? 100 : undefined);
    for (const [option, maladie] of [[true, [MALADIE_DE_TEST.id]], [false, []]] as const) it(`option ${option ? 'allumée' : 'éteinte'} : ${maladie.length ? 'la maladie' : 'aucune maladie'}, l’issue d’Exposition s’applique`, () => {
      reglerLaPartie('voyage-attraper-froid', option);
      jouerLeJour('pluie', [anna({ items: [ration('ra'), cape('ca'), tente('ta')] }), bert({ items: [ration('rb'), cape('cb')] })], [bete('m1', 'a')], ['a'], { cadence: 'jourParJour' }, rateLExposition);
      const a = garanti(get().party.find((h) => h.id === 'a'), 'a', 'chercheuse');
      expect(expositions(), 'prémisse : le seul Test est celui de la chercheuse').toEqual([['a', 'intermediaire']]);
      expect(entreeDe('weather', garanti(get().travelPlan?.stage, 'a', 'Étape en cours').season, get().catalogue)?.froide, 'prémisse : Étape en saison froide').toBe(true);
      expect((a.activeEffects ?? []).some((e) => e.effectId === 'exposition-froid'), 'l’issue d’Exposition').toBe(true);
      expect((a.diseases ?? []).map((d) => d.id)).toEqual(maladie);
    });
  });

  it('sans monture : ni question ni Exténué, le refus se dit au journal', () => {
    jouerLeJour('pluie', [anna(), bert()], [], ['a', 'b']);
    expect(jouees.filter((j) => j.kind === 'volontaireDeFlux')).toEqual([]);
    expect(extenues()).toEqual([['a', 0], ['b', 0]]);
    const journal = get().journal;
    const rangee = journal.findIndex((e) => e.sorte === 'donnee' && e.detail?.nature === 'rangeeCommune');
    expect(journal.slice(rangee), 'la rangée tirée, puis le refus de sa conséquence').toEqual([
      entreeDeDonnee({ category: 'effectTableRows', id: 'fuite-positive' }, { nature: 'rangeeCommune', jet: 5, libelle: fixtureText('La fuite') }),
      entreeDeRefus({ motif: 'sansBeteEnSelle' }),
    ]);
  });
});

// #6551 — le dé du jour tire la table que le modèle de l'édition du groupe nomme (`ModeleDeProgression.voyage`), parmi
// celles qui valent au lieu de la route ; la rangée tirée se joue une fois pour le groupe. Les tables du jour des
// modèles sont posées en fixture sous leurs ids.
describe('Rencontre du jour : la table de l’édition, au lieu de la route, jouée une fois pour le groupe (#6551)', () => {
  const rangee = (id: string, consequence?: RangeeDEtape['consequence']): RangeeDEtape => ({ id, label: id, min: 1, max: 10, ops: [], ...(consequence ? { consequence } : {}) });
  /** Un Test de Perception du groupe, dont l'échec retarde le trajet d'un jour. LDB 51 l.215 */
  const PERCEPTION: RangeeDEtape['consequence'] = {
    kind: 'test', test: { skill: { id: 'perception' }, difficulty: 'accessible' },
    reussite: { kind: 'sequence', etapes: [] },
    echec: { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'jourDeRetard' }] } },
  };
  function partir(party: Combatant[], peripeties: RangeeDEtape) {
    setup(map({ km: 12, perilDie: 3 }), party);
    banc.recomposer(avecLesTablesDuJour(get().catalogue, [
      { id: 'peripeties', rangee: peripeties },
      { id: 'rencontres-de-route', lieu: 'route', rangee: rangee('rangee-de-la-route') },
    ], party[0].progression ?? '4e'));
    get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
  }
  beforeEach(() => setDesFixes(true));
  afterEach(() => resetDesFixes());
  /** Le dé du jour à la face de la route, la rangée unique de la table tirée. */
  const pose: PoseDe = (etape) => (etape.kind === 'rencontreDeVoyageDuJour' ? 3 : etape.kind === 'rencontreDeVoyage' ? 1 : undefined);
  const tirees = () => get().journal.map(donneeDe).flatMap((d) => (typeof d === 'object' && d !== null && 'category' in d && d.category === 'effectTableRows' ? [d.id] : []));
  const voyageur = (p: Partial<Combatant> = {}) => hero({ items: [ration('r1'), ration('r2')], skills: [{ id: 'perception', advances: 20 } as never], ...p });

  it.each([
    { edition: '4e', progression: undefined, tiree: 'rangee-des-peripeties' },
    { edition: '5e', progression: '5e' as const, tiree: 'rangee-de-la-route' },
  ])('édition $edition : la rencontre du jour se tire sur la table de son modèle (LDB 51 l.208 ; CRB 076 l.183)', ({ progression, tiree }) => {
    partir([voyageur(progression ? { progression } : {})], rangee('rangee-des-peripeties'));
    draineEtJoueLeTest(pose);
    expect(tirees()).toEqual([tiree]);
  });

  it.each([
    { cas: '5e, d’une ville : la vie urbaine le premier jour seul', progression: '5e' as const, taille: 3, attendues: ['rangee-de-la-ville', 'rangee-de-la-route', 'rangee-de-la-route'] },
    { cas: '5e, d’un village : la route seule', progression: '5e' as const, taille: 2, attendues: ['rangee-de-la-route', 'rangee-de-la-route'] },
    { cas: '4e, d’une ville : les péripéties seules', progression: undefined, taille: 3, attendues: ['rangee-des-peripeties', 'rangee-des-peripeties'] },
  ])('deux jours de trajet au départ — $cas (CRB 076 l.183)', ({ progression, taille, attendues }) => {
    const carte = map({ km: 40, perilDie: 3 });
    setup({ ...carte, places: carte.places.map((p) => (p.id === 'pa' ? { ...p, taille } : p)) }, [voyageur(progression ? { progression } : {})]);
    banc.recomposer(avecLesTablesDuJour(get().catalogue, [
      { id: 'peripeties', rangee: rangee('rangee-des-peripeties') },
      { id: 'rencontres-de-route', lieu: 'route', rangee: rangee('rangee-de-la-route') },
      { id: 'vie-urbaine', lieu: 'ville', rangee: rangee('rangee-de-la-ville') },
    ], progression ?? '4e'));
    get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
    draineEtJoueLeTest(pose);
    const premier = tirees();
    for (let i = 0; i < 10 && get().travelPlan; i++) {
      if (get().pendingRest) get().fenetreValider('repos');
      draineEtJoueLeTest(pose);
    }
    expect(tirees()).toEqual(attendues);
    expect(premier).toEqual(attendues.slice(0, -1));
  });

  it('la rangée de renvoi du CRB tire la table des compagnons une fois pour le groupe, rangée journalisée (CRB 076 l.166)', () => {
    setup(map({ km: 12, perilDie: 3 }), [voyageur({ progression: '5e' }), voyageur({ id: 'h2', label: 'Gunda', progression: '5e' })]);
    banc.recomposer(avecLesTablesDuJour(get().catalogue, [
      { id: 'rencontres-de-route', lieu: 'route', rangee: { ...rangee('rangee-de-renvoi'), ops: [{ op: 'tirageCommun', table: { id: 'compagnons-de-route' } }] } },
      { id: 'compagnons-de-route', rangee: rangee('rangee-des-compagnons') },
    ], '5e'));
    get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
    draineEtJoueLeTest(pose);
    expect(tirees()).toEqual(['rangee-de-renvoi', 'rangee-des-compagnons']);
  });

  it.each([[15, ['rangee-de-renvoi', 'rangee-des-compagnons']], [16, ['rangee-de-renvoi']]])('un tirage à 15 % de chance a lieu au d100 %i : %j (LRC 093 l.55)', (d100, attendues) => {
    setup(map({ km: 12, perilDie: 3 }), [voyageur()]);
    banc.recomposer(avecLesTablesDuJour(get().catalogue, [
      { id: 'peripeties', rangee: { ...rangee('rangee-de-renvoi'), ops: [{ op: 'tirageCommun', chance: 15, table: { id: 'compagnons-de-route' } }] } },
      { id: 'compagnons-de-route', rangee: rangee('rangee-des-compagnons') },
    ], '4e'));
    get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
    draineEtJoueLeTest((etape) => (etape.de ? d100 : pose(etape)));
    expect(tirees()).toEqual(attendues);
  });

  it('le trajet prend quatre heures de retard, sans jour entier (MSRC 25 l.39)', () => {
    const arrivee = (ops: RangeeDEtape['ops']) => {
      partir([voyageur()], { ...rangee('rangee-des-peripeties'), ops });
      draineEtJoueLeTest(pose);
      return get().gameTime;
    };
    expect(arrivee([{ op: 'jourDeRetard', heures: 4 }]) - arrivee([])).toBe(4 * 60);
  });

  it('la conséquence de la rangée se joue une fois pour le groupe : un seul Test pour deux héros', () => {
    partir([voyageur(), voyageur({ id: 'h2', label: 'Gunda' })], rangee('rangee-testee', PERCEPTION));
    const { etapes, test } = draineEtJoueLeTest(pose, 1);
    expect(etapes.filter((kind) => kind === 'testDeScene')).toHaveLength(1);
    expect(test?.skill).toBe('perception');
  });

  it('l’échec du Test retarde le trajet d’un jour, la réussite non (LDB 51 l.215)', () => {
    const jours = (de: number) => {
      partir([voyageur()], rangee('rangee-testee', PERCEPTION));
      const depart = dayIndex(get().gameTime);
      expect(draineEtJoueLeTest(pose, de).test?.success).toBe(de === 1);
      runToEnd();
      expect(positionDuGroupe(get())?.lieu).toBe('pb');
      return { jours: dayIndex(get().gameTime) - depart, detour: get().journal.filter((e) => e.sorte === 'jalon' && e.jalon.moment === 'retard').length };
    };
    const reussi = jours(1);
    expect(jours(99)).toEqual({ jours: reussi.jours + 1, detour: 1 });
    expect(reussi.detour).toBe(0);
  });
});
