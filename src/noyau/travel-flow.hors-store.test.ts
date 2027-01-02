/**
 * VOYAGE TERRESTRE (LDB « Voyage » + EDOC 050 « Voyage par Étapes ») — la journée de route JOUÉE.
 * Depuis la Phase B, TOUS les jets du JOUR terrestre (Activités de l'Étape, Exposition de fin d'Étape,
 * péripéties Survie/Perception) passent par la MÊME cascade (`purpose:'travelDay'`) que le voyage fluvial et
 * la nuit : influençable jour par jour (Chance/Pacte/Résilience), jouée d'office sous ordres (`TravelPlan.orders`,
 * #3935) — aucune auto-résolution inline. La cascade
 * du jour se clôt sur le calcul de la progression puis enchaîne la halte
 * de nuit / l'arrivée. La marche forcée reste une étape de la cascade de NUIT (inchangée).
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { findTableEntry } from '../engine/tables';
import { axesTires, rangeesDuCiel } from '../engine/ciel';
import { texteDeLEnjeu } from '../data/schemas/catalogue/enjeux';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { avecLesProfils } from '../engine/profilsDeVoyageDeTest.testkit';
import { FLOWS } from './rollFlowSpecs';
import { battleRng, seedBattleRng } from './battleRng';
import { makeRNG } from '../engine/dice';
import { contractDisease } from '../engine/disease';
import { enJours, MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { voyageEnVue } from './voyageEnVue';
import { recitEnVue } from './recitEnVue';
import { garanti } from '../lib/garanti';
import { catalogueDu } from '../engine/catalogueDu';
import { aucunDe, desEnSuite } from '../engine/dice.testkit';
import {
  GUERISON,
  LIVRE_DES_PROFILS,
  PERIPETIE_EREINTANTE,
  PERIPETIE_REPOSANTE,
  TABLES_D_ETAPE,
  avecLesTablesDEtape,
  rangeeDeFixture,
  type RangeeDEtape,
} from '../engine/profilsDeVoyageDeTest.testkit';
import { type RoutePeril, type WorldMap } from './worldMap';
import { campaignStart } from '../engine/clock';
import { allumerLesEtapes, reglerLaPartie } from './reglesDeLaPartie.testkit';
import { nomDe } from '../engine/nom';
import { etapeDeLEpreuve, buildStageSteps } from './travelPostes';
import { type Weather } from '../engine/travelStages';
import { verserEnBourse } from './bourse.testkit';
import { startCascade } from './cascade';
import { rollTableStep } from './tableDEtape';
import { draineEtapes, avanceEtapeCascade, cascadeDeTest } from './cascade.testkit';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { jetDe, faitDEtat, donneeDe } from '../engine/journal.testkit';
import { texteRedige } from '../hote/journal.testkit';
import { faitsDe } from '../engine/faits';
import { fixtureText } from '../i18n/fixtureText';
import { lieuDeTest, regionDeTest } from '../engine/lieuDeTest.testkit';
import { bibliothequeDe, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { positionDuGroupe } from './compagnies';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import {
  banc,
  drainCascade,
  draineEtJoueLeTest,
  get,
  hero,
  map,
  passerLaMeteo,
  poserLesTablesDuVoyage,
  ration,
  rouvrirLeBanc,
  runToEnd,
  sceneA,
  sceneB,
  set,
  setup,
} from './trajetATerre.testkit';
import { currentSeason, type Season } from '../engine/saisons';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

beforeEach(() => rouvrirLeBanc());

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

  it('la région de la route décale le jet de Météo d’Étape : la plus interne qui en déclare un, borné à la table (EDOC 052 l.17)', () => {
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
    expect(rollTableStep({ tableId: `ciel-temps-${saison}`, mod: 30, clamp: 'plage', forcedRoll: 95 }, rng).id).toBe(findTableEntry(rangeesDuCiel(saison, 'temps', catalogueDuProcessus()), 100).id);
    expect(rollTableStep({ tableId: `ciel-temps-${saison}`, mod: -30, clamp: 'plage', forcedRoll: 5 }, rng).id).toBe(findTableEntry(rangeesDuCiel(saison, 'temps', catalogueDuProcessus()), 1).id);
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
          findTableEntry(rangeesDuCiel(s, 'temps', catalogueDuProcessus()), jet).id,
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
        expect(findTableEntry(rangeesDuCiel(saison.id, axe, desordre), jet).id, `table ${saison.id}, jet ${jet}`).toBe(findTableEntry(rangeesDuCiel(saison.id, axe, catalogue), jet).id);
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
      activityId: 'plein-air', actorId: h.id, roll: 14, target: 54, sl: 4, success: true, ops: [], auNavire: [], stageOutcome: 'suppressExposure',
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
      source: { table: TABLES_D_ETAPE[0], id: entree.id },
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
  const evenementAttendu = () => expect.objectContaining({ source: { table: DANGEREUSES, id: territoire().id }, tone: 'echec' });
  const evenementServi = () => expect.objectContaining({ rangee: { category: 'effectTableRows', id: territoire().id }, tone: 'echec' });

  it('halte : servie par `voyageEnVue` pendant le jour (rangée, jet, dé de la table, ton), puis rangée une fois au jour clos', () => {
    jourDeRencontre(map({ km: 30, perilDie: 0, perils: [colporteur] }));
    const servis = voyageEnVue(get())!.evenements;
    expect(servis).toEqual([evenementServi()]);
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
    expect(journee.evenements, 'le récit publie la journée d’arrivée et son événement, avec le dé de sa table').toEqual([expect.objectContaining({ rangee: { category: 'effectTableRows', id: territoire().id }, de: { n: 1, sides: 100 } })]);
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
    const rhume = (incubation = 1) => contractDisease('rhume-de-test', { incubation: enJours(incubation), duration: enJours(5) })!;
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

  it('conducteur JOUEUR (pilotedByHuman) → la cascade travelDay s’ouvre sur une étape rythmeForceATerre influençable', () => {
    reglerLaPartie('voyage-allures', true);
    seedBattleRng(1);
    const h = hero({ id: 'h', skills: [{ id: 'conduite-d-attelage', advances: 40 } as any] });
    banc.setState({ party: [h], gameTime: campaignStart(), travelPlan: null, pendingRest: null, pendingCascade: null, travelRecap: null, journal: [] });
    get().chargerLeProjet({ scenes: [sceneA(), sceneB()], entryId: 'lieu-a-scene', worldMap: forcedRoute(20), projet: null });
    banc.setState({ gameTime: campaignStart() });
    verserEnBourse(get, set, 'h', { gold: 500, silver: 0, brass: 0 }); // passage de l'attelage (dépense de groupe)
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
    verserEnBourse(get, set, 'h', { gold: 500, silver: 0, brass: 0 }); // passage de l'attelage (dépense de groupe)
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
    verserEnBourse(get, set, 'h', { gold: 500, silver: 0, brass: 0 });
    get().partirEnVoyage('r1', 'diligence', { allure: 'galop' });
    expect(get().pendingCascade).toBeNull();
    expect(get().gameTime, 'la journée a roulé').toBeGreaterThan(campaignStart());
    expect(get().journal.filter((e) => e.sorte === 'jet'), 'aucun Test de Conduite d’attelage au pas de course').toEqual([]);
  });
});

// ─────────────────────────────────────────────────────────────────────────────────────────────
// #341, #7490 : l'épreuve de traversée d'un temps (Neige EDOC 052 l.37, Blizzard EDOC 052 l.78) à l'ouverture de l'Étape, distincte de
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
    expect('key' in enjeu && texteDeLEnjeu(enjeu.key, get().catalogue)?.texte).toContain('Résistance Accessible (+20)'); // enjeu verbatim (EDOC 052 l.37)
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
