/** Les Tests d'équipage du voyage : seuil, enjeu, soutien, chanson et manque de bras. MDG 72 l.9-50 */
import { fixtureText } from '../i18n/fixtureText';
import { describe, it, expect, beforeEach } from 'vitest';
import { buildSeaPlan } from './voyageEnMer/traversee';
import { runSeaDay } from './voyageEnMer/journee';
import { buildOverspeedSteps } from './voyageEnMer/allure';
import { etapesDeLaCrise } from './voyageEnMer/jour';
import { ecartDeLaManche } from '../engine/seaNavigation';
import { metresParPoint, voieEnVigueur } from '../engine/coque';
import { etapeDEquipage, buildVoyageCrewStep } from './voyageEnMer/equipage';
import { jouerLaFile } from './critiqueDeNavire.testkit';
import { seedBattleRng, battleRng } from './battleRng';
import { rangeeAuTotal } from '../engine/travelTables.testkit';
import { modificateurDeDifficulte } from '../engine/types';
import { effectiveChar, poserLesBlessures } from '../engine/characteristics';
import { skillBaseValue, testValue } from '../engine/skills';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { testSkillLabel } from '../data/schemas/catalogue/libelles';
import type { CascadeStep } from './pendings/cascade';
import { garanti } from '../lib/garanti';
import { runFlow } from './effets/effets';
import { EMPTY_FLOW } from '../engine/flowCore';
import { navigationDuNavire } from './shipCrew';
import { estCompetenceDePropulsion } from '../engine/crewMorale';
import { applierDe } from './cascade';
import { rollBatchParticipant } from './jetDeLEtape';
import { inexplique, soutienDe, appliquerEnChaine, avanceEtapeCascade, avanceJusquAuGenre, draineCascade } from './cascade.testkit';
import { rollLine } from './ligneDeJet';
import { modDuVoyageRapide } from '../engine/seaVoyage';
import { makeRNG } from '../engine/dice';
import { cibleDe, ECHEC_SANS_JET, estJete, evaluateTest } from '../engine/tests';
import { jete, drFixe, verdictFixe } from '../engine/tests.testkit';
import type { GenreDeCascade } from './tablesPosees';
import { desEnSuite, deFixe } from '../engine/dice.testkit';
import { texteRedige } from '../hote/journal.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { carteDeMer } from './carteDeMer.testkit';
import { humanizeRefus } from './codex/refus';
import { planEnMer } from './aubeDeVoyage.testkit';
import { moralDe, moralDeTest } from '../engine/moralDeTest.testkit';
import { testOuvert } from './testDeScene.testkit';
import {
  freshState,
  get,
  set,
  banc,
  stepCascade,
  enjeuDe,
  etatDuPeril,
  poserLaRegle,
  permettreLeSuccesDEquipageAZero,
  poserLeBancDeMer,
} from '../voyageEnMer.testkit';

poserLeBancDeMer();

/**
 * SEUIL DE SUCCÈS d'un Test d'équipage résolu PAR CASCADE (#1019) — MDG 72 l.9. La machinerie de batch
 * (`cascade.ts`) est sous quarantaine d'import naval (#328) : le flux propriétaire lui INJECTE son
 * prédicat (`reglesDeSucces['crew-test']`), l'étape ne portant que l'id.
 * Sans cette injection, une étape de voyage retomberait sur le seuil générique et IGNORERAIT la règle
 * optionnelle `equipage-zero-dr-succes`.
 */
describe('Test d’équipage par CASCADE — seuil de succès injecté par le flux naval (MDG 72 l.9, #1019)', () => {
  beforeEach(freshState);

  /** Avance la journée jusqu'à l'étape d'équipage `kind` (non encore jouée), et la rend. */
  function driveToCrewStep(kind: string): CascadeStep | undefined {
    for (let i = 0; i < 30 && !get().pendingRest; i++) {
      const p = get().pendingCascade;
      if (!p) break;
      const cur = p.participants[p.cursor];
      if (cur?.kind === kind) return cur;
      stepCascade();
    }
    return undefined;
  }

  /** Joue la journée jusqu'à l'étape `equipage-progression`, FORCE un total d'équipage de 0 DR (chaque
   *  contributeur à 0), valide, et rend le `result` agrégé de l'étape committée. */
  function crewStepAtZero(): { sl: number; success: boolean } {
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    const step = driveToCrewStep('equipage-progression');
    expect(step).toBeTruthy();
    expect(step!.meta?.aggregateSuccessRule).toBe('crew-test'); // le flux naval verse SON id de règle
    expect(Number(step!.meta?.aggregateFlatDR ?? 0)).toBe(0); // Moral 75, sans saboteur ni trait → total = Σ des DR
    const p = get().pendingCascade!;
    const zeroed = p.participants.map((s, i) => (i !== p.cursor ? s : {
      ...s, participants: s.participants!.map((part) => ({ ...part, result: { roll: 40, target: 40, sl: drFixe(0), success: verdictFixe(true) } })),
    }));
    set({ pendingCascade: { ...p, participants: zeroed } });
    get().jetValider('cascade'); // agrège via `aggregateBatchStep` → prédicat de succès du registre
    const committed = get().pendingCascade?.participants.find((s) => s.kind === 'equipage-progression') ?? zeroed[p.cursor];
    return { sl: committed.result!.sl, success: committed.result!.success };
  }

  it('DR total 0 → ÉCHEC par défaut (« 1 DR ou plus … est un succès », MDG 72 l.9)', () => {
    const r = crewStepAtZero();
    expect(r.sl).toBe(0);
    expect(r.success).toBe(false);
  });

  it('DR total 0 → SUCCÈS sous la règle optionnelle « 0 DR compte comme un succès » (2ᵉ phrase de MDG 72 l.9)', () => {
    permettreLeSuccesDEquipageAZero();
    const r = crewStepAtZero();
    expect(r.sl).toBe(0);
    expect(r.success).toBe(true); // le bord qui manquait avant l'injection
  });

  /** Le navire de campagne `vehicleId` à `mousses` inscrits et 3 héros à bord prend la mer : l'étape de Progression du jour. */
  function progressionAvec(vehicleId: string, mousses: number): CascadeStep {
    set({ vessel: { ...get().vessel!, vehicleId, crew: [{ role: 'mousse', count: mousses }] } });
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    return garanti(driveToCrewStep('equipage-progression'), vehicleId, 'étape de Progression');
  }
  /** Le Manque de bras que l'étape verse à l'agrégat : DR plat (Moral 75, sans saboteur ni trait : lui seul) et plafond. */
  const manqueDeBras = (step: CascadeStep) => ({ dr: Number(step.meta?.aggregateFlatDR ?? 0), plafond: step.meta?.aggregateCapTo });

  it('petit équipage à qui manque un bras : −2 DR et jamais mieux qu’un Succès Minime (MDG 72 l.50)', () => {
    expect(manqueDeBras(progressionAvec('cogue', 4))).toEqual({ dr: -2, plafond: 1 }); // 3 héros + 4 = 7, (É) 8
  });

  it('les héros comptent dans le minimum (MDG 61 l.41)', () => {
    expect(manqueDeBras(progressionAvec('cogue', 5))).toEqual({ dr: 0, plafond: undefined }); // 3 héros + 5 = 8
  });

  it('grand navire : −2 DR par tranche de 10 % manquante, rien sous la première (MDG 72 l.50)', () => {
    expect(manqueDeBras(progressionAvec('loup-imperial', 24))).toEqual({ dr: -2, plafond: 1 }); // 27/30 : 10 %
    freshState();
    expect(manqueDeBras(progressionAvec('loup-imperial', 25))).toEqual({ dr: 0, plafond: undefined }); // 28/30 : 6,7 %
  });

  it('le minimum est le (É) de la propulsion du jour : 5 bras tiennent les voiles d’un langskip, pas ses avirons (MDG 54 l.43)', () => {
    expect(manqueDeBras(progressionAvec('langskip', 2))).toEqual({ dr: 0, plafond: undefined }); // voile (É) 4
    const plan = get().travelPlan!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, modeToday: 'avirons' } } });
    const step = garanti(buildVoyageCrewStep(get, 'progression', 'equipage-progression'), 'langskip', 'étape aux avirons');
    expect(manqueDeBras(step)).toEqual({ dr: -2, plafond: 1 }); // avirons (É) 30
  });

  /** Un PJ ÉPINGLÉ (`shipRole`) à la barre sans Voile — Compétence Avancée sans Augmentation (LDB 09 l.30). */
  function barreSansVoile(): string {
    const [a, b, c] = get().party;
    set({ party: [a, b, { ...c, shipRole: 'timonier', skills: c.skills.filter((sk) => sk.id !== 'voile') }] });
    return c.id;
  }

  it('membre qui ne peut pas tenter son rôle : N+1 rangées, dont UNE échec sans jet à refus nommé (LDB 09 l.30 ; #2588 Q1)', () => {
    const muet = barreSansVoile();
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    const rows = driveToCrewStep('equipage-progression')!.participants!;
    const sansJet = rows.filter((r) => r.result && !estJete(r.result));
    expect(sansJet.map((r) => r.id)).toEqual([muet]);
    expect(sansJet[0].result).toEqual(ECHEC_SANS_JET);
    expect(humanizeRefus(sansJet[0].refus!)).toBe(`${get().party[2].label} ne peut pas tenter le Test de Voile (Cogue).`);
    expect(sansJet[0].interactive).toBe(false);
    const tentables = rows.filter((r) => r.id !== muet);
    expect(tentables.length).toBeGreaterThan(0);
    expect(tentables.every((r) => r.result === null)).toBe(true); // les N autres attendent LEUR jet
  });

  it('membre qui ne peut pas tenter son rôle : total = Σ des N jets + DR plats (MDG 72 l.9)', () => {
    const muet = barreSansVoile();
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    const step = driveToCrewStep('equipage-progression')!;
    for (const r of step.participants!) if (r.id !== muet) get().jetLancer('cascadeEnBande', r.id);
    const p = get().pendingCascade!;
    const rolled = p.participants[p.cursor];
    const somme = rolled.participants!.filter((r) => r.id !== muet).reduce((t, r) => t + jete(r.result).sl * (r.essential ? 2 : 1), 0);
    get().jetValider('cascade');
    const committed = get().pendingCascade?.participants.find((s) => s.kind === 'equipage-progression') ?? rolled;
    expect(committed.result!.sl).toBe(somme + Number(rolled.meta?.aggregateFlatDR ?? 0));
  });

  it('membre qui ne peut pas tenter son rôle : ni jet, ni Résilience, ni Chance — aucun tirage consommé (LDB 09 l.30 ; #2588 Q1)', () => {
    const muet = barreSansVoile();
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    driveToCrewStep('equipage-progression');
    const avant = get().party.find((h) => h.id === muet)!;
    const points = { fortune: Math.max(1, avant.fortune ?? 0), resilience: Math.max(1, avant.resilience ?? 0) };
    Object.assign(avant, points);
    seedBattleRng(9);
    get().jetLancer('cascadeEnBande', muet);
    get().jetForcerLaReussite('cascadeEnBande', muet);
    get().jetAjouterUnDR('cascadeEnBande', muet);
    get().jetRelancer('cascadeEnBande', muet);
    const p = get().pendingCascade!;
    expect(p.participants[p.cursor].participants!.find((r) => r.id === muet)!.result).toEqual(ECHEC_SANS_JET);
    const apres = get().party.find((h) => h.id === muet)!;
    expect({ fortune: apres.fortune, resilience: apres.resilience }).toEqual(points); // aucun point dépensé
    expect(battleRng().int(1, 1_000_000)).toBe(makeRNG(9).int(1, 1_000_000));
  });

  it('équipage au complet : aucune pénalité de Manque de bras, aucun plafond', () => {
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    const step = driveToCrewStep('equipage-progression');
    expect(Number(step!.meta?.aggregateFlatDR ?? 0)).toBe(0);
    expect(step!.meta?.aggregateCapTo).toBeUndefined();
  });
});

describe('table appliers — les 10 Tests d’équipage de VOYAGE (#275 Ronde 2 cran 3 — PILOTE RÉEL)', () => {
  beforeEach(freshState);

  function planWithSea() {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
    set({ travelPlan: plan });
    return plan;
  }

  /** Étape À PARTICIPANTS déjà agrégée (`commitStep`/`aggregateBatchStep`, #275 Décision 4 cran 1) —
   *  `result.sl` = total agrégé, `result.success` = total ≥ 1 (MDG 72 l.9). */
  function step(kind: GenreDeCascade, sl: number, success = sl >= 1): CascadeStep {
    return { id: kind, kind, label: fixtureText(kind), result: { roll: 0, target: 0, sl: drFixe(sl), success: verdictFixe(success) }};
  }

  const apply = (kind: GenreDeCascade, sl: number, success = sl >= 1) =>
    applierDe(kind)!(get, set, step(kind, sl, success), undefined, { steps: [], index: 0 });

  /** L'applier du Test, puis les dés qu'il ouvre, posés à `des`. */
  const enChaine = (kind: GenreDeCascade, sl: number, ...des: number[]) => appliquerEnChaine(get, set, step(kind, sl), desEnSuite(des));

  it('entretien : réussite (total ≥ 1) → réparation temporaire 1d10 Blessures, PERSISTÉE (#30 ; MDG 73 l.67 + MDG 69 l.11)', () => {
    const plan = planWithSea();
    poserLesBlessures(plan.vehicle!, { ...plan.vehicle!.wounds, current: 30 }); // coque endommagée (max 50 : cogue)
    enChaine('equipage-entretien', 1, 7);
    expect(get().vessel!.wounds!.current).toBe(37);
    expect(apply('equipage-entretien', 0)).toBeUndefined(); // MDG 72 l.9
    expect(get().vessel!.wounds!.current).toBe(37);
  });

  it('orientation : dérive majeure (DR ≤ −5) → Changement de cap (retard % sur la distance restante), km jamais réduit', () => {
    const plan = planWithSea();
    set({ travelPlan: { ...plan, kmDone: 100 } });
    const before = get().travelPlan!.km;
    enChaine('equipage-orientation', -6, 4); // 4 + 2 = 6 : +10 %, MDG 64 l.24
    expect(get().travelPlan!.km).toBe(before + (before - 100) * 0.1);
  });

  const deriver = (face: number) => enChaine('equipage-orientation', -4, face);
  const reste = () => get().travelPlan!.km - get().travelPlan!.kmDone;

  it('retards du cap : seul le plus lourd de la traversée compte, le journal dit celui qui l’est déjà (MDG 64 l.24-25)', () => {
    planWithSea();
    const depart = reste();
    deriver(4);
    expect(reste()).toBeCloseTo(depart * 1.1);
    deriver(4);
    expect(reste()).toBeCloseTo(depart * 1.1);
    expect(get().travelPlan!.sea!.lines.slice(-1)[0]).toMatchObject({ detail: { nature: 'changementDeCap', dejaCompte: true } });
    deriver(7);
    expect(reste()).toBeCloseTo(depart * 1.25);
    deriver(4);
    expect(reste()).toBeCloseTo(depart * 1.25);
  });

  it('retards du cap, règle `mer-retards-de-cap-cumules` active : chacun s’ajoute au reste de la route (MDG 64 l.24-25)', () => {
    poserLaRegle('mer-retards-de-cap-cumules', true);
    planWithSea();
    const depart = reste();
    deriver(4);
    deriver(7);
    expect(reste()).toBeCloseTo(depart * 1.1 * 1.25);
  });

  it.each([[{ cause: 'avaries' }, 1], [{ cause: 'echoue' }, 1], [{ cause: 'test' }, 1.1]] as const)('changement de cap un jour à la cause %j : un navire arrêté n’en prend pas (MDG 64 l.7, l.24-25)', (causeDuJour, allonge) => {
    poserLaRegle('mer-retards-de-cap-cumules', true);
    planWithSea();
    set({ travelPlan: { ...get().travelPlan!, sea: { ...get().travelPlan!.sea!, causeDuJour } } });
    const depart = reste();
    deriver(4);
    expect(reste()).toBeCloseTo(depart * allonge);
  });

  it('affaler : échec → Critique au Gréement PERSISTÉ (`vessel.criticals`)', () => {
    planWithSea();
    apply('equipage-affaler', -3, false);
    expect(get().vessel!.criticals ?? [], 'rien avant le dé de la rangée').toEqual([]);
    expect(jouerLaFile(get)).toEqual(['critiqueDeNavire']);
    expect(get().vessel!.criticals).toHaveLength(1);
  });

  it('affaler : réussite → aucun Critique, rien de plus à dire que le Test d’équipage', () => {
    planWithSea();
    expect(apply('equipage-affaler', 3, true)).toBeUndefined();
    expect(get().vessel!.criticals?.length ?? 0).toBe(0);
  });

  it('phare : réussite → le signal est perçu (MDG 64 l.31)', () => {
    planWithSea();
    apply('equipage-phare', 1, true);
    expect(get().travelPlan!.sea!.signalPercu).toBe(true);
  });

  it('phare : échec → le signal échappe à la vigie', () => {
    planWithSea();
    apply('equipage-phare', -1, false);
    expect(get().travelPlan!.sea!.signalPercu).toBe(false);
  });

  it('extermination : progression cumulée jusqu’à extermination complète (MDG 73 l.43-49)', () => {
    planWithSea();
    set({ vessel: { ...get().vessel!, infestation: { label: 'Rats', crewTestType: 'extermination-nuisibles', difficulty: 'intermediaire', drCible: 5, progres: 0, chaqueNuit: EMPTY_FLOW } } });
    const extermination = (sl: number) => applierDe('equipage-extermination')!(get, set, { ...step('equipage-extermination', sl, true), extendedDrTarget: 5 }, undefined, { steps: [], index: 0 });
    extermination(3);
    expect(get().vessel!.infestation?.progres).toBe(3);
    extermination(2);
    expect(get().vessel!.infestation).toBeUndefined();
  });

  it('extermination : chaque Test avance l’horloge des heures de son propre dé (MDG 73 l.45 ; #7081)', () => {
    planWithSea();
    set({ vessel: { ...get().vessel!, infestation: { label: 'Rats', crewTestType: 'extermination-nuisibles', difficulty: 'intermediaire', drCible: 5, progres: 0, chaqueNuit: EMPTY_FLOW } } });
    const heures = [[3, 7], [2, 4]].map(([sl, face]) => {
      const avant = get().gameTime;
      const { etapes } = appliquerEnChaine(get, set, { ...step('equipage-extermination', sl, true), extendedDrTarget: 5 }, desEnSuite([face]));
      expect(etapes.map((e) => e.de?.spec)).toEqual([undefined, { n: 1, sides: 10 }]);
      return (get().gameTime - avant) / 60;
    });
    expect(heures).toEqual([7, 4]);
  });

  it.each([1, 9])('voyage-rapide : calcule ET applique le palier (Rude épreuve, MDG 78 l.28), dés à %i', (face) => {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, fast: { days: 3, weeks: 0 } } } });
    const n = get().journal.length;
    const { jauges } = get().vessel!;
    enChaine('equipage-voyage-rapide', 2, face);
    // `finalizeFastVoyage` a tourné : `pendingFinalize` retombe à false (ou le plan a été purgé à l'accostage).
    expect(get().travelPlan?.sea?.fast?.pendingFinalize).toBeFalsy();
    // C2 (#7079) — MUTATIONS : rétablir la ligne du calcul avant la fiche, désigner le palier sous une autre catégorie que
    // `effectTableRows`, ou sous un autre palier que celui atteint (voyageEnMer/traversee.ts, `finalizeFastVoyage`).
    const atteint = rangeeAuTotal('rapide', face + modDuVoyageRapide(2, jauges, 0, get().catalogue), get().catalogue);
    expect(get().journal.slice(n)[0], 'le palier atteint ouvre son récit par sa fiche, sa prose lue au Codex (#4574)').toEqual({ sorte: 'donnee', cible: { category: 'effectTableRows', id: atteint }, detail: { nature: 'prose' } });
  });

  it.each(['equipage-voyage-rapide', 'testDEquipage'] as const)('%s : un total de Rude épreuve à −2 DR retire 2 points de Moral au navire, un total positif aucun (MDG 73 l.55, MDG 78 l.27)', (kind) => {
    const traverser = (sl: number): number => {
      set({ vessel: { ...get().vessel!, jauges: { ...get().vessel!.jauges, ...moralDeTest() } } });
      const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
      set({ travelPlan: { ...plan, sea: { ...plan.sea!, fast: { days: 3, weeks: 0 } } } });
      // L'étape que le voyage construit (traversée rapide, nœud `test` de Flow à `crewTestType`), son total posé.
      const etape = etapeDEquipage(get, 'rude-epreuve', kind, stakeRef('voyage', 'equipage-voyage-rapide', undefined, get().catalogue))!;
      const resolue: CascadeStep = { ...etape, result: { roll: 0, target: 0, sl: drFixe(sl), success: verdictFixe(sl >= 1) } };
      applierDe(kind)!(get, set, resolue, undefined, { steps: [], index: 0 });
      return moralDe(get().vessel).score;
    };
    expect(traverser(-2)).toBe(73);
    expect(traverser(3)).toBe(75);
  });

  it('le capitaine Commandant émérite ajoute son niveau en DR au Test d’équipage qu’il réussit (MDG 39 l.54)', () => {
    const dr = (times: number): number => {
      const [capitaine, ...compagnons] = get().party;
      set({ party: [{
        ...capitaine, shipRole: 'capitaine', skills: [...capitaine.skills, { id: 'commandement', characteristic: 'sociabilite', advances: 10 }],
        talents: times ? [{ talentId: 'commandant-emerite', times }] : [],
      }, ...compagnons.map((h) => ({ ...h, shipRole: 'repos' as const }))] });
      set({ travelPlan: buildSeaPlan(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])! });
      const etape = etapeDEquipage(get, 'progression', 'equipage-progression', stakeRef('voyage', 'equipage-voyage-rapide', undefined, get().catalogue))!;
      const rangee = etape.participants!.find((r) => r.id === capitaine.id)!;
      return rollBatchParticipant(rangee, deFixe(1)).sl - evaluateTest(1, cibleDe(rangee)).sl;
    };
    expect([dr(0), dr(2)]).toEqual([0, 2]);
  });

  it('poursuite : le Test de l’équipage appelle celui du navire hostile, la crise reste posée', () => {
    const plan = planWithSea();
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, crisis: { kind: 'poursuite', label: 'Écumeur', distance: 0, escapeAt: 100, foeM: 3, foeTest: { id: 'voile' }, foeSkill: 10 } } } });
    apply('equipage-poursuite', 10, true);
    expect(get().travelPlan!.sea!.crisis).toBeTruthy();
  });

  it.each([['cogue', 'complexe'], ['loup-imperial', 'difficile']] as const)('poursuite, navire à l’ancre (%s) : un Test de Force %s par manche, qui ne bouge pas avant 15 DR (MDG 56 l.21)', (vehicleId, difficulty) => {
    set({ vessel: { ...get().vessel!, vehicleId } });
    const plan = planWithSea();
    const poser = (cabestan?: number) => set({ travelPlan: { ...plan, sea: { ...plan.sea!, causeDuJour: { cause: 'affale', ancre: true }, crisis: { kind: 'poursuite', label: 'Écumeur', distance: 50, escapeAt: 100, foeM: 9, foeTest: { id: 'voile' }, foeSkill: 10, ...(cabestan === undefined ? {} : { cabestan }) } } } });
    const crise = () => { const c = get().travelPlan!.sea!.crisis; return c?.kind === 'poursuite' ? c : undefined; };
    const jeter = (success: boolean, sl: number) => {
      const [etape] = etapesDeLaCrise(get);
      return applierDe(etape.kind as GenreDeCascade)!(get, set, { ...etape, result: { roll: 1, target: 50, sl: drFixe(sl), success: verdictFixe(success) } }, undefined, { steps: [], index: 0 });
    };
    poser();
    expect(etapesDeLaCrise(get)).toMatchObject([{ kind: 'mer-lever-l-ancre', difficulty, extendedDrTarget: 15, extendedDrDone: 0 }]);
    const manche = jeter(true, 6);
    expect(crise()).toMatchObject({ cabestan: 6, distance: 50 });
    expect(manche!.insert, 'le Poursuivant avance, le navire à l’ancre non').toMatchObject([{ kind: 'mer-voile-du-poursuivant', meta: { navireArrete: true } }]);
    applierDe('mer-voile-du-poursuivant')!(get, set, { ...manche!.insert![0], result: { roll: 1, target: 10, sl: drFixe(0), success: verdictFixe(true) } }, undefined, { steps: [], index: 0 });
    const ecart = ecartDeLaManche({ m: 1, dr: 0, rate: false, arrete: true }, { m: 9, dr: 0, rate: false }, metresParPoint(voieEnVigueur(plan.vehicle!, plan, get().catalogue), get().catalogue), get().catalogue);
    expect(ecart).toBeLessThan(0);
    expect(crise()!.distance).toBe(50 + ecart);
    jeter(true, 9);
    expect(crise()!.cabestan).toBe(15);
    expect(etapesDeLaCrise(get)[0].kind, 'l’ancre levée, la course reprend').toBe('equipage-poursuite');
    set({ travelPlan: { ...get().travelPlan!, sea: { ...get().travelPlan!.sea!, causeDuJour: undefined, crisis: { ...crise()!, cabestan: undefined } } } });
    expect(etapesDeLaCrise(get)[0].kind, 'sans ancre jetée').toBe('equipage-poursuite');
  });

  it('tourbillon : chaque manche endommage la coque (IC − Endurance/10) et cumule l’évasion', () => {
    const plan = planWithSea();
    poserLesBlessures(plan.vehicle!, { ...plan.vehicle!.wounds, current: plan.vehicle!.wounds.max });
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, crisis: { kind: 'tourbillon', whirlpoolId: 'maelstrom', need: 999, progress: 0, label: 'Maelström' } } } });
    const before = plan.vehicle!.wounds.current;
    apply('equipage-tourbillon', 3, true);
    expect(get().travelPlan!.vehicle!.wounds.current).toBeLessThanOrEqual(before); // Dégâts de collision (peuvent être nuls si BE couvre)
    expect(get().travelPlan!.sea!.crisis).toBeTruthy(); // `need` 999 : le total agrégé ne peut pas l'atteindre en une manche
  });

  it('progression : applique les milles du jour PUIS insère le reste de la journée (Décision 2, cran 3)', () => {
    planWithSea();
    const out = apply('equipage-progression', 2, true);
    expect(get().travelPlan!.sea!.milesToday).toBeGreaterThan(0);
    // Orientation (toujours jouée) fait partie de l'insert post-progression.
    expect(out?.insert?.some((s) => s.kind === 'equipage-orientation')).toBe(true);
  });
});

describe('Précipitations sur le pont — Tests d’équipage du jour de mer (MDG 63 l.26-41, #1936)', () => {
  beforeEach(freshState);

  const MALUS_TRES_ABONDANTES: Record<string, number> = {
    athletisme: -30, escalade: -30, commandement: -20, orientation: -20, perception: -20, ramer: -20, voile: -20,
  };

  it('un jour Très abondantes : chaque marin du Test d’Orientation porte la ligne « Météo : Très abondantes » sur la cible', () => {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, weather: { ...plan.sea!.weather, precipitations: 'tres-abondantes', vent: 'brise-fraiche' } } } });
    runSeaDay(get, set);
    let orientation: CascadeStep | undefined;
    for (let i = 0; i < 30 && !orientation; i++) {
      const p = get().pendingCascade;
      if (!p) break;
      const cur = p.participants[p.cursor];
      if (cur?.kind === 'equipage-orientation') { orientation = cur; break; }
      avanceEtapeCascade(get);
    }
    expect(orientation?.participants?.length).toBeGreaterThan(0);
    for (const part of orientation!.participants!) {
      expect(part.mods).toContainEqual(expect.objectContaining({
        label: 'Météo : Très abondantes', value: MALUS_TRES_ABONDANTES[part.teste.skill?.id ?? ''] ?? -10, famille: 'circonstance',
      }));
    }
  });

  /** Le plan du jour sous Précipitations `precip`, à la cadence `cadence` (ordres permanents). */
  const sousLaPluie = (precip: 'aucune' | 'tres-abondantes', cadence: 'jourParJour' | 'commande') => {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence })!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, weather: { ...plan.sea!.weather, precipitations: precip, vent: 'brise-fraiche' } } } });
  };
  const METEO_CARAC = { label: 'Météo : Très abondantes', value: -10, famille: 'circonstance' };

  it('ÉCHOUÉ un jour Très abondantes : le Test de Force de dégagement porte « Météo » (Test de Caractéristique, −10) sur la cible', () => {
    sousLaPluie('tres-abondantes', 'jourParJour');
    etatDuPeril('echoue', 'rocher');
    runSeaDay(get, set);
    const st = get().pendingCascade?.participants.find((x) => x.kind === 'mer-degagement');
    expect(st?.mods).toContainEqual(expect.objectContaining(METEO_CARAC));
    expect(inexplique(st!)).toBe(0);
  });

  it('un Test de Caractéristique SANS Compétence ouvert en mer (`runFlow` → `openSkillTest`) porte « Météo » (−10) sur la cible', () => {
    sousLaPluie('tres-abondantes', 'jourParJour');
    runFlow(get, set, { kind: 'test', test: { characteristic: 'force', difficulty: 'intermediaire' }, reussite: EMPTY_FLOW, echec: EMPTY_FLOW });
    const pt = testOuvert(get())!;
    expect(pt.sujet?.skill?.id).toBeUndefined();
    expect(pt.mods).toContainEqual(expect.objectContaining(METEO_CARAC));
  });

  it('cadence COMMANDÉE (résolution sur place) : au procès-verbal, la cible du Test d’Orientation inclut le −20 des Précipitations', () => {
    const lignesOrientation = (precip: 'aucune' | 'tres-abondantes') => {
      freshState();
      seedBattleRng(7);
      sousLaPluie(precip, 'commande');
      runSeaDay(get, set);
      expect(get().pendingCascade?.purpose ?? null, 'aucune fenêtre de jour en cadence commandée').not.toBe('travelDay');
      return (get().travelPlan?.log?.slice(-1)[0]?.entries ?? []).filter((e) => e.id?.startsWith('mer-equipage-orientation-')).map((e) => e.d!);
    };
    const seche = lignesOrientation('aucune');
    const mouille = lignesOrientation('tres-abondantes');
    expect(seche.length).toBeGreaterThan(0);
    expect(mouille.map((d) => d.base)).toEqual(seche.map((d) => d.base));
    expect(mouille.map((d) => d.target)).toEqual(seche.map((d) => d.target - 20));
  });

  it('EXPOSITION par le chemin joueur (`runSeaDay`) : sous Très abondantes, chaque cible de Résistance vaut celle du temps sec − 10', () => {
    const ciblesExposition = (precip: 'aucune' | 'tres-abondantes') => {
      freshState();
      seedBattleRng(7);
      const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
      set({ travelPlan: { ...plan, sea: { ...plan.sea!, daysAtSea: 1, weather: { ...plan.sea!.weather, temperature: 'glaciale', precipitations: precip, vent: 'brise-fraiche' } } } });
      runSeaDay(get, set);
      let guard = 0;
      while (get().pendingCascade && get().pendingCascade!.purpose !== 'seaExposure' && guard++ < 80) stepCascade();
      const casc = get().pendingCascade;
      expect(casc?.purpose, 'la journée atteint les Tests d’Exposition').toBe('seaExposure');
      return casc!.participants[0].participants!.map((r) => ({ id: r.id, target: r.target!, mods: r.mods ?? [] }));
    };
    const sec = ciblesExposition('aucune');
    const mouille = ciblesExposition('tres-abondantes');
    expect(sec.length).toBeGreaterThan(0);
    expect(mouille.map((r) => r.id)).toEqual(sec.map((r) => r.id));
    expect(mouille.map((r) => r.target)).toEqual(sec.map((r) => r.target - 10));
    for (const r of mouille) expect(r.mods).toContainEqual(expect.objectContaining(METEO_CARAC));
  });

  it('ÉPUISEMENT par le chemin joueur (`runSeaDay`) : sous Très abondantes, la cible vaut celle du temps sec − 10, et le même dé fait l’Exténué (MDG 61 l.72, MDG 63 l.26, l.41)', () => {
    const extenue = (id: string): number => get().party.find((h) => h.id === id)?.conditions.find((c) => c.id === 'extenue')?.value ?? 0;
    /** Joue la journée de rythme forcé jusqu'à la bande d'Épuisement, puis la draine au dé `de(rangée)`. */
    const journee = (precip: 'aucune' | 'tres-abondantes', de: (id: string, target: number) => number) => {
      freshState();
      seedBattleRng(7);
      // Forcer le rythme est un Test de Voile (MDG 61 l.58-68) : un marin au moins doit pouvoir le tenter.
      set({ party: get().party.map((h) => ({ ...h, skills: [...h.skills.filter((sk) => sk.id !== 'voile'), { id: 'voile', spec: 'cogue', characteristic: 'agilite', advances: 10 }] })) } as never);
      const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { pace: 1, cadence: 'jourParJour' })!;
      set({ travelPlan: { ...plan, sea: { ...plan.sea!, daysAtSea: 1, forcePace: 1, paceToday: undefined, weather: { ...plan.sea!.weather, temperature: 'mediane', precipitations: precip, vent: 'brise-fraiche' } } } });
      runSeaDay(get, set);
      let guard = 0;
      while (get().pendingCascade && get().pendingCascade!.purpose !== 'seaExhaustion' && guard++ < 80) stepCascade();
      const casc = get().pendingCascade;
      expect(casc?.purpose, 'la journée atteint le Test d’Épuisement').toBe('seaExhaustion');
      const rangees = casc!.participants[0].participants!.map((r) => ({ id: r.id, target: r.target!, mods: r.mods ?? [], avant: extenue(r.id) }));
      draineCascade(get, 200, (etape, rangee) => (etape.kind === 'mer-epuisement' && rangee ? de(rangee.id, rangee.target!) : undefined));
      return rangees.map((r) => ({ ...r, gagne: extenue(r.id) - r.avant }));
    };
    const sec = journee('aucune', (_id, target) => target);
    const cibleSeche = new Map(sec.map((r) => [r.id, r.target]));
    const mouille = journee('tres-abondantes', (id) => cibleSeche.get(id)!);
    expect(sec.length).toBeGreaterThan(0);
    expect(mouille.map((r) => r.id)).toEqual(sec.map((r) => r.id));
    expect(mouille.map((r) => r.target)).toEqual(sec.map((r) => r.target - 10));
    for (const r of mouille) expect(r.mods).toContainEqual(expect.objectContaining(METEO_CARAC));
    expect(sec.map((r) => r.gagne), 'temps sec : le dé égal à la cible réussit').toEqual(sec.map(() => 0));
    expect(mouille.map((r) => r.gagne), 'sous la pluie : le même dé échoue, l’applier pose l’Exténué').toEqual(mouille.map(() => 1));
  });

  /** MDG 63 l.28-41 : écart de cible imposé par chaque palier à un Test de chacune des trois familles. */
  const PALIERS = [
    { precip: 'legeres', physique: -10, manoeuvre: 0, autre: 0 },
    { precip: 'abondantes', physique: -20, manoeuvre: -10, autre: 0 },
    { precip: 'tres-abondantes', physique: -30, manoeuvre: -20, autre: -10 },
  ] as const;
  it.each(PALIERS)('palier « $precip » au monteur canonique : Athlétisme $physique, Perception $manoeuvre, Résistance $autre', ({ precip, physique, manoeuvre, autre }) => {
    const h = get().party[0];
    const ecart = (skill: string, char: 'agilite' | 'initiative' | 'endurance') => {
      const sec = rollLine({ actor: h, test: { skill: { id: skill }, characteristic: char }, difficulty: 'intermediaire' }).target;
      return rollLine({ actor: h, test: { skill: { id: skill }, characteristic: char }, difficulty: 'intermediaire', ciel: { precipitations: precip } }).target - sec;
    };
    expect(ecart('athletisme', 'agilite')).toBe(physique);
    expect(ecart('perception', 'initiative')).toBe(manoeuvre);
    expect(ecart('resistance', 'endurance')).toBe(autre);
  });
});

/**
 * #1117 — le SOUTIEN doit atteindre la CIBLE du Test : « Chaque Personnage qui apporte son soutien
 * octroie un bonus de +10 au Test » (LDB 12, fiche `soutien`). La porte du Test de groupe rend la valeur
 * SOUTENUE ; trois étapes la posaient en `base` mais recalculaient leur cible depuis la carac NUE
 * (`effectiveTarget` sans `baseOverride`) — les soutiens n'amélioraient RIEN, et le réconciliateur
 * comblait l'écart par une chip « autres ». Invariant UNIVERSEL vérifié ici : sur toute étape qui
 * porte un `support`, l'écart base→cible s'explique par la SEULE Difficulté.
 */
describe('Soutien — il entre dans la CIBLE de toute étape soutenue (#1117)', () => {
  beforeEach(freshState);

  /** Le groupe de test soutient VRAIMENT : chaque pregen reçoit les Compétences des étapes visées
   *  (le Soutien exige un avancement dans la Compétence testée — LDB 12 l.195). */
  function partyThatSupports() {
    set({
      party: get().party.map((h) => ({
        ...h,
        skills: [
          ...h.skills.filter((sk) => !['voile', 'ramer', 'resistance'].includes(sk.id)),
          { id: 'voile', spec: 'cogue', advances: 10 },
          { id: 'ramer', advances: 10 },
          { id: 'resistance', advances: 10 },
        ],
      })),
    } as never);
  }

  // Cliquet « zéro chip anonyme » et lecture du Soutien : SOURCE UNIQUE `cascade.testkit`
  // (`inexplique`/`soutienDe`) — les quatre flux migrés jugent la MÊME grandeur.

  /** Toutes les étapes SOUTENUES posées par la cascade courante. */
  function soutenues(): CascadeStep[] {
    const p = get().pendingCascade;
    return (p?.participants ?? []).filter((st) => soutienDe(st) > 0 && st.target != null);
  }

  function seaDay(patch: Record<string, unknown>) {
    partyThatSupports();
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { pace: 1, cadence: 'jourParJour' })!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, ...patch } } });
  }

  it('« Forcer le rythme » : la cible porte le Soutien (aucun résidu)', () => {
    seaDay({ forcePace: 1, paceToday: undefined });
    runSeaDay(get, set);
    const st = soutenues().find((x) => x.kind === 'mer-forcer-le-rythme');
    expect(st, 'l’étape de Forcer le rythme est posée ET soutenue').toBeTruthy();
    expect(soutienDe(st!), 'des soutiens contribuent, en ligne de mod NOMMÉE').toBeGreaterThan(0);
    expect(inexplique(st!), 'aucune chip « autres » : tout est nommé').toBe(0);
  });

  it('« Dégagement » (échouage) : la cible porte le Soutien (aucun résidu)', () => {
    seaDay({});
    etatDuPeril('echoue', 'bas-fonds');
    runSeaDay(get, set);
    const st = soutenues().find((x) => x.kind === 'mer-degagement');
    expect(st, 'l’étape de Dégagement est posée ET soutenue').toBeTruthy();
    expect(inexplique(st!), 'aucune chip « autres » : tout est nommé').toBe(0);
  });

  it('« Survitesse » : le navire teste, aucun Soutien de l’équipage n’entre dans la cible (MDG 62 l.15)', () => {
    seaDay({ forcePace: 1, milesToday: 50, effMToday: 12 });
    const steps = buildOverspeedSteps(get);
    expect(steps.length).toBeGreaterThan(0);
    for (const st of steps) {
      expect(soutienDe(st)).toBe(0);
      expect(inexplique(st), 'aucune chip « autres » : tout est nommé').toBe(0);
    }
  });

  it('le Soutien atteint le JET RÉEL, pas seulement l’affichage (cible roulée)', () => {
    seaDay({ forcePace: 1, paceToday: undefined });
    runSeaDay(get, set);
    const st = soutenues().find((x) => x.kind === 'mer-forcer-le-rythme')!;
    const attendu = st.target!;
    get().jetLancer('cascade', st.id);
    const roule = (get().pendingCascade!.participants.find((x) => x.id === st.id))!;
    expect(roule.result, 'le jet a bien eu lieu').toBeTruthy();
    expect(roule.result!.target, 'la cible ROULÉE est la cible soutenue').toBe(attendu);
    // Et cette cible vaut bien la base NUE + le Soutien (ligne de mod) ± Difficulté : le +Soutien
    // entre UNE fois dans la cible, il n'a pas été rejoué ailleurs.
    expect(attendu).toBe(st.base! + soutienDe(st) + modificateurDeDifficulte(st.difficulty!, '4e'));
  });

  it('« Forcer le rythme » : les seuls participants retenus manient la voile du jour (MDG 61 l.72 ; LDB 12 l.189)', () => {
    seaDay({ forcePace: 1, paceToday: undefined });
    runSeaDay(get, set);
    const etape = () => get().pendingCascade!.participants.find((x) => x.kind === 'mer-forcer-le-rythme')!;
    avanceJusquAuGenre(get, 'mer-forcer-le-rythme');
    const [, second] = [...etape().candidats!].sort((a, b) => b.chance - a.chance);
    get().jetRegler('cascade', 'participants', [second.id], etape().id);
    expect(etape()).toMatchObject({ actorId: second.id, target: second.lignes[0].target });
    expect(etape().support).toBeUndefined();
    avanceEtapeCascade(get);
    expect(get().travelPlan!.sea!.manieursToday).toEqual([second.id]);
  });

  it('voie « Navigation » : une base SOUTENUE qui franchit le plafond NOMME son écrêtage', () => {
    partyThatSupports();
    // Un barreur très compétent : base soutenue > 99 → la cible est écrêtée, et l'écart doit se NOMMER.
    set({
      party: get().party.map((h, i) => (i !== 0 ? h : {
        ...h,
        skills: [...h.skills.filter((sk) => sk.id !== 'voile'), { id: 'voile', spec: 'cogue', advances: 80 }],
      })),
    } as never);
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { pace: 1, cadence: 'jourParJour' })!;
    set({ travelPlan: plan });
    runSeaDay(get, set);
    // Répond « Navigation » au choix de Progression (MDG 73 l.9).
    avanceJusquAuGenre(get, 'merProgressionChoix');
    avanceEtapeCascade(get, undefined, () => 'nav');
    const nav = get().pendingCascade!.participants.find((x) => x.kind === 'merProgressionNavigation');
    expect(nav, 'la voie Navigation est posée').toBeTruthy();
    expect(nav!.base!, 'la base soutenue franchit bien le plafond (sinon le cas ne prouve rien)').toBeGreaterThan(99);
    // Le CONTRAT d'abord (ce que le joueur lit), le mécanisme ensuite (ce qui le produit).
    expect(inexplique(nav!), 'aucune chip « autres » sur la voie Navigation').toBe(0);
    expect(nav!.clamped, 'l’écrêtage est MESURÉ à la construction').toBeTruthy();
  });

  it('« Survitesse » sous ÉTAT du groupe : la cible reste l’Endurance du navire ± la Difficulté (MDG 54 l.59)', () => {
    seaDay({ forcePace: 1, milesToday: 50, effMToday: 12 });
    set({ party: get().party.map((h) => ({ ...h, conditions: [{ id: 'empoisonne', value: 1 }] })) } as never);
    const porteur = get().party[0]!;
    expect(testValue(porteur, { skill: { id: 'resistance' }, characteristic: 'endurance' }), 'l’État mord les jets du PJ').toBeLessThan(skillBaseValue(porteur, { skill: { id: 'resistance' }, characteristic: 'endurance' }));

    const st = buildOverspeedSteps(get)[0];
    const hullE = effectiveChar(get().travelPlan!.vehicle!, 'endurance');
    expect(st.worldOwner).toBe(true);
    expect(st.base).toBe(hullE);
    expect(inexplique(st), 'aucune chip « autres »').toBe(0);
    expect(st.target).toBe(hullE + modificateurDeDifficulte(st.difficulty!, '4e'));
  });
});

/**
 * #1117 volet E — l'ENJEU d'un Test d'équipage disait la règle-cadre (« ce Test peut être remplacé
 * par un Test d'équipage »), qui n'apprend rien au joueur sur ce qu'il risque. Deux contrats :
 * l'enjeu AFFICHÉ décrit l'EFFET du jet (catalogue `stakes.json`), et le VERBATIM MDG 71-77 se
 * lit à un clic (fiche `regles.json` portée par le type). Et le choix ouvert par MDG 73 l.9
 * (« vous pouvez effectuer un Test d'équipage au lieu d'un Test de Navigation ») est POSÉ au joueur.
 */
describe('Tests d’équipage — enjeu d’EFFET, règle en fiche, choix de Progression (#1117)', () => {
  beforeEach(() => {
    freshState();
    // Un barreur qui peut tenter la Voile (LDB 09 l.30) : aucun prétiré ne l'a.
    set({ party: get().party.map((h, i) => (i === 0 ? { ...h, skills: [...h.skills, { id: 'voile', spec: 'cogue', characteristic: 'agilite' as const, advances: 10 }] } : h)) });
  });

  it('la Progression PROPOSE les deux voies RAW, équipage par défaut', () => {
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    const choix = avanceJusquAuGenre(get, 'merProgressionChoix');
    expect(choix, 'le choix est POSÉ, jamais tranché en silence').toBeTruthy();
    expect(choix!.options!.map((o) => o.key)).toEqual(['crew', 'nav']);
    expect(choix!.defaultChoice, 'cadence commandée = voie d’équipage').toBe('crew');
  });

  it('« Navigation » retenue → un Test MONO de Voile/Ramer, et la journée continue pareil', () => {
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    avanceJusquAuGenre(get, 'merProgressionChoix');
    avanceEtapeCascade(get, undefined, () => 'nav');
    const nav = get().pendingCascade!.participants.find((s) => s.kind === 'merProgressionNavigation');
    expect(nav, 'la voie Navigation est insérée').toBeTruthy();
    expect(nav!.participants, 'voie MONO : un barreur, pas un batch d’équipage').toBeUndefined();
    const competence = navigationDuNavire(get, get().travelPlan!.vehicle!);
    expect(estCompetenceDePropulsion(competence, get().catalogue), 'Voile ou Ramer').toBe(true);
    expect(nav!.rollLabel).toBe(testSkillLabel({ skill: competence }, get().catalogue));
  });

  it('personne qui puisse tenter la Voile (LDB 09 l.30) : la voie Navigation reste OFFERTE, fermée avec son refus nommé', () => {
    set({ party: get().party.map((h) => ({ ...h, skills: h.skills.filter((sk) => sk.id !== 'voile') })) });
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    const choix = avanceJusquAuGenre(get, 'merProgressionChoix');
    expect(choix, 'le choix MDG 73 l.9 reste posé').toBeTruthy();
    const nav = choix!.options!.find((o) => o.key === 'nav');
    expect(nav, 'la voie Navigation est présente').toBeTruthy();
    expect(nav!.refus).toEqual({ motif: 'nonTentable', qui: null, quoi: { skill: { id: 'voile', spec: 'cogue' } } });
    expect(choix!.options!.find((o) => o.key === 'crew')!.refus, 'la voie d’équipage reste ouverte').toBeUndefined();
    expect(choix!.defaultChoice).toBe('crew');
  });

  it('l’enjeu d’une étape d’équipage dit son EFFET, jamais la règle-cadre de substitution', () => {
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    let vus = 0;
    for (let i = 0; i < 40; i++) {
      const p = get().pendingCascade;
      if (!p) break;
      for (const st of p.participants) {
        // Test d'ÉQUIPAGE = une bande qui AGRÈGE (`summed-dr`) ; les bandes de jets INDÉPENDANTS
        // (Mal de mer, Scorbut, Exposition, Épuisement — `aggregate:'none'`) ne sont pas du périmètre.
        if (!st.participants || !st.stake || st.aggregate === 'none') continue;
        vus += 1;
        const enjeu = enjeuDe(st.stake);
        expect(enjeu.text ?? '', `« ${st.kind} » : l’enjeu ne récite pas la règle-cadre`).not.toMatch(/peut être remplacé|au lieu d'un Test de Navigation/);
        expect(enjeu.foyer?.id, `« ${st.kind} » : la règle MDG reste à un clic`).toMatch(/^test-equipage-/);
      }
      stepCascade();
    }
    expect(vus, 'au moins une étape d’équipage a été mesurée').toBeGreaterThan(0);
  });
});

/**
 * #1153 L2bis (sonde du juge B2) — la rangée d'un contributeur de Test d'équipage se lit comme un jet
 * mono : base NUE (`LDB 09 l.17`) et TOUT le reste NOMMÉ. Le modificateur de chanson de marin
 * (`MDG 41 l.77` : « un modificateur de +10 sur les Tests individuels de chaque membre d'équipage
 * impliqué dans un Test d'équipage », donnée `sea-shanties.json`) est FONDU par `crewRoleValue` : il
 * doit ressortir en chip portant le NOM de la chanson, sinon la rangée ment de +10.
 */
describe('Test d’équipage — la chanson de marin est NOMMÉE sur la rangée (#1153)', () => {
  beforeEach(freshState);

  it('un équipage qui chante : base nue, chip de la chanson, cible fondue — aucun résidu', () => {
    // Chanson ACTIVE sur tout l'équipage (op `crewTestMod`, +10 aux Tests individuels).
    const chanson = { label: 'Naviguons tous ensemble', crewTestMod: 10, duration: { scale: 'permanent' as const } };
    set({
      party: get().party.map((h) => ({
        ...h,
        skills: [...h.skills.filter((sk) => !['voile', 'ramer'].includes(sk.id)), { id: 'voile', spec: 'cogue', advances: 12 }, { id: 'ramer', advances: 12 }],
        activeEffects: [...(h.activeEffects ?? []), chanson],
      })),
    } as never);
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { pace: 1, cadence: 'jourParJour' })!;
    set({ travelPlan: plan });
    runSeaDay(get, set);
    let batch: CascadeStep | undefined;
    for (let i = 0; i < 20 && !batch && get().pendingCascade; i++) {
      const p = get().pendingCascade!;
      const cur = p.participants[p.cursor];
      if (cur?.participants?.length) batch = cur;
      else avanceEtapeCascade(get);
    }
    expect(batch, 'la journée pose bien un Test d’équipage').toBeTruthy();
    for (const part of batch!.participants!) {
      const crew = get().party.find((h) => h.id === part.id)!;
      expect(part.mods, 'la chanson se NOMME sur la rangée du marin').toContainEqual({ label: chanson.label, value: chanson.crewTestMod, famille: 'jet' });
      expect(part.base, 'base NUE : la chanson n’y est plus fondue')
        .toBe(skillBaseValue(crew, { skill: part.teste.skill }));
      const st = { base: part.base, target: part.target, mods: part.mods, difficulty: part.difficulty, clamped: part.clamped } as never;
      expect(inexplique(st), 'aucune chip « autres » sur une rangée d’équipage').toBe(0);
    }
  });
});

/**
 * MANQUE DE BRAS — MDG 72 l.50, verbatim : « Même en occupant deux rôles, il peut être impossible de
 * remplir le nombre minimum de membres d'équipage requis. Dans ce cas, les résultats du Test
 * d'équipage subissent –2 DR et ne peuvent jamais être meilleurs qu'un Succès Minime. »
 *
 * Cas LIMITE : AUCUN PJ apte (tous Inconscients — LDB 16 l.113, « Vous ne pouvez absolument rien
 * faire de votre tour »). Le jour ne se saute pas en silence : il se JOUE au plancher, et la
 * non-viabilité du groupe est constatée par l'invariant HORS COMBAT (`checkPartyWiped`), qui présente
 * l'écran de défaite et purge le voyage.
 */
describe('aucun PJ apte : la journée se joue au plancher de Manque de bras (MDG 72 l.50)', () => {
  beforeEach(freshState);

  it('la Progression se fait au plancher, sans Test d’équipage posé, puis la défaite est CONSTATÉE', () => {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
    set({
      travelPlan: plan,
      party: get().party.map((h) => ({ ...h, conditions: [{ id: 'inconscient', value: 1 }] })),
      journal: [],
      partyWiped: false,
    });
    const causes: unknown[] = [];
    const desabonner = banc.subscribe((etat) => { const cause = etat.travelPlan?.sea?.causeDuJour; if (cause && !causes.includes(cause)) causes.push(cause); });
    runSeaDay(get, set);
    desabonner();

    expect(causes, 'la Progression du jour se fait au plancher').toEqual([{ cause: 'manqueDeBras' }]);
    const etapes: CascadeStep[] = get().pendingCascade?.participants ?? [];
    expect(etapes.some((e) => e.kind === 'equipage-progression'), 'une étape de Progression a été posée sans PJ apte').toBe(false);

    // Verrou : l'issue est la DÉFAITE hors combat (`noyau/partyWipe.ts` — prédicat identique à la
    // victoire de combat, constatée à la CLÔTURE de la cascade du jour), pas une interruption muette.
    draineCascade(get, 80);
    expect(get().partyWiped, 'le groupe entièrement à terre n’est pas constaté non viable').toBe(true);
    expect(get().travelPlan, 'le voyage a survécu à la défaite').toBeNull();
  });

  it('journée SANS JET (aucune étape bâtie) : le départ constate la défaite lui-même, aucune cascade à drainer', () => {
    set({
      party: get().party.map((h) => ({ ...h, conditions: [{ id: 'inconscient', value: 1 }] })),
      journal: [],
      partyWiped: false,
    });
    get().partirEnVoyage('r1', 'mer');

    expect(get().pendingCascade, 'la journée a bâti une étape : ce n’est pas le raccourci sans jet').toBeNull();
    expect(get().suspendedCascades, 'une séquence attend derrière').toEqual([]);
    expect(get().partyWiped, 'le raccourci « journée sans jet » n’a pas constaté le groupe non viable').toBe(true);
    expect(get().travelPlan, 'le voyage a survécu à la défaite').toBeNull();
    // La défaite PRÉCÈDE le dénouement du jour, comme à la clôture d'une cascade (`dispatchCascadeDone`) :
    // l'entretien du bord (`continueSeaDayAfterCascade`) n'est pas joué par un groupe qui n'est plus viable.
    expect(get().journal.map((e) => texteRedige(e)).join(' | '), 'l’entretien du jour s’est joué après la défaite').not.toMatch(/Résistance/);
  });
});
