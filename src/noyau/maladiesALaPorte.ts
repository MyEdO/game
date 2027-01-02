/**
 * LES DÉS D'UNE MALADIE À LA PORTE : l'incubation, la Durée et ce qui l'allonge, une étape par temps dû
 * (`engine/disease.TempsDu`), l'épreuve que certaines maladies tirent avant leur Test, et le d100 d'un vivre qui lasse.
 * LDB 20 l.10-14, l.194 ; EDOC 052 l.43 ; Lustria 79 l.111-126 ; SYL 16 l.72 ; #6539
 */
import type { Ciel } from '../engine/ciel';
import { combatStakeRef, stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { collectionDuCatalogue, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { refLabel, testSkillLabel } from '../data/schemas/catalogue/libelles';
import { dataLabel } from '../data/schemas/dataLabel';
import { dayIndex } from '../engine/clock';
import { contractDiseaseOnce, epreuveAuDe, tempsALEntretien, type OuvreurDeTemps } from '../engine/disease';
import { differerLeTestDeFinTire, poserLeTemps } from '../engine/cycleDesMaladies';
import type { Applique } from '../engine/faits';
import { tuerLeParasite } from '../engine/parasites';
import type { OpsCtx } from '../engine/ops/contexte';
import { poserLeTempsDeLaFiche, repondreAuDestinDeLaFiche } from '../engine/rest';
import type { SujetContextualise } from '../engine/skills';
import { deDeLaTableTiree } from '../engine/tables';
import { easeDifficulty } from '../engine/tests';
import { DIFFICULTY_NAMES, type Combatant, type Difficulty, type UpkeepDeferTest } from '../engine/types';
import type { TransmetteurDeMaladie } from '../engine/expositionDeMaladie';
import { t } from '../i18n';
import type { PlayerText } from '../i18n/playerText';
import { garanti } from '../lib/garanti';
import { memoParIdentite } from '../lib/memoParIdentite';
import { accueilDuMonde, compteurDeSequence } from './sequenceOuverte';
import { ouvrirAuSlotLibre } from './piloteDeCascade';
import { pushStep } from './cascade';
import { type TableStepDef } from './tableDEtape';
import { crochetsDeBlessure } from './combat/perteHorsCoup';
import type { ContractionEntry } from './combat/contagionsDeFin';
import { hebergerLePnjGarde } from './combatPlacement';
import { touchActors } from './combatOrParty';
import { ligneDeContraction } from './contraction';
import { etapeDuDestin, payerLeDestin } from './integrite';
import { cielSubiPar } from './meteoDuLieu';
import { incubationPendantLeVoyage } from './expositionAMaladie';
import type { Get, Set } from './flowTypes';
import { nightBands } from './nightBands';
import { WORLD_STEP_OWNER, type CascadeStep } from './pendings/cascade';
import { deferredUpkeepSteps } from './restFlow';
import { buildBand, type BandPorteur, type BandRowsSpec } from './bandes';
import { dieStep, worldStep } from './etapesSansTest';
import { openSequence } from './rollSeam';
import { stepPrecision } from './libellesDeJet';
import { tableStep } from './etapesATable';
import { porteursABord, type PorteurABord } from './conseilDeBord';
import type { BuiltCascadeStep } from './stepBrand';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { differe, enfilerLEntretien, type DeferredUpkeepTest } from './entretien/tests';

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['temps-de-maladie', 'destin-de-maladie', 'epreuve-de-maladie', 'risque-de-maladie', 'epreuve-du-parasite'] as const;

type DeDuTemps = Extract<Parameters<UpkeepDeferTest>[0], { kind: 'temps-de-maladie' }>;
type OffreDuDestin = Extract<Parameters<UpkeepDeferTest>[0], { kind: 'destin-de-maladie' }>;

const porteurDeLEtape = (porteurId: string) => (porteurId === WORLD_STEP_OWNER ? { worldOwner: true } : { actorId: porteurId });

/** L'étape du dé `temps` d'une maladie du porteur `porteurId`. */
export const etapeDuTemps = (id: string, porteurId: string, temps: Pick<DeDuTemps, 'label' | 'de' | 'meta'>, meta: { day?: number; differeLaSuite?: true }): BuiltCascadeStep | undefined =>
  dieStep({
    id, kind: 'temps-de-maladie', ...porteurDeLEtape(porteurId), icon: 'medical/infection', label: dataLabel(temps.label),
    spec: temps.de.spec, unite: temps.de.unite, meta: { ...temps.meta, ...meta },
  });

/** L'offre faite à `porteurId` d'un Point de Destin contre sa maladie, que nul ordre de traversée ne tranche. LRCC 65 l.84 */
export const etapeDuDestinDeMaladie = (id: string, porteurId: string, offre: Pick<OffreDuDestin, 'label' | 'meta'>, meta: { day?: number; differeLaSuite?: true }, cat: Catalogue): BuiltCascadeStep | undefined =>
  etapeDuDestin({
    id, kind: 'destin-de-maladie', actorId: porteurId, icon: 'medical/infection', label: dataLabel(offre.label),
    stakeRule: { category: 'maladies', id: garanti(offre.meta?.diseaseName, id, 'maladie') }, meta: { ...offre.meta, ...meta, horsOrdres: true },
  }, cat);

/** L'étape de ce que la maladie de `porteurId` attend (`OuvreurDeTemps`). */
const etapeDuDu = (rang: number, porteurId: string, du: DeDuTemps | OffreDuDestin, cat: Catalogue): BuiltCascadeStep | undefined => (du.kind === 'temps-de-maladie'
  ? etapeDuTemps(`${du.kind}-${porteurId}-${rang}`, porteurId, du, { differeLaSuite: true })
  : etapeDuDestinDeMaladie(`${du.kind}-${porteurId}-${rang}`, porteurId, du, { differeLaSuite: true }, cat));

/** L'étape du d100 `risque`, qui dit si `porteurId` contracte la maladie qu'il nomme. SYL 16 l.72 */
export const etapeDuRisque = (id: string, porteurId: string, risque: Pick<Extract<DeferredUpkeepTest, { kind: 'risque-de-maladie' }>, 'label' | 'pourcent' | 'meta' | 'day'>, cat: Catalogue): BuiltCascadeStep =>
  worldStep({
    id, kind: 'risque-de-maladie', actorId: porteurId, icon: 'medical/infection', label: stepPrecision(t('step.risqueDeMaladie', { pourcent: String(risque.pourcent) }), dataLabel(risque.label)),
    cible: risque.pourcent, verdict: { reussite: t('seuil.contractee'), echec: t('seuil.nonContractee') }, stake: stakeRef('nuit', 'risque-de-maladie', undefined, cat), meta: { ...risque.meta, day: risque.day },
  });

/** L'étape du Test d'Endurance du parasite que le poison de `porteurId` a tenu. Lustria 79 l.169 */
export const etapeDuParasite = (id: string, porteurId: string, du: Pick<Extract<DeferredUpkeepTest, { kind: 'epreuve-du-parasite' }>, 'label' | 'pourcent' | 'meta' | 'day'>, cat: Catalogue): BuiltCascadeStep =>
  worldStep({
    id, kind: 'epreuve-du-parasite', actorId: porteurId, icon: 'medical/infection', label: stepPrecision(t('step.epreuveDuParasite', { endurance: String(du.pourcent) }), dataLabel(du.label)),
    cible: du.pourcent, verdict: { reussite: t('seuil.parasiteSurvit'), echec: t('seuil.parasiteMort') }, stake: stakeRef('nuit', 'epreuve-du-parasite', undefined, cat), meta: { ...du.meta, day: du.day },
  });

/** Joue `geste`, puis ouvre à la porte, dans l'ordre, ce que des maladies s'y sont mises à devoir : l'état du porteur est écrit
 *  avant que son dé ne tombe. `ouvrir` reçoit un temps à tirer ; `defer`, ce que doit la fiche d'un porteur que l'horloge suit,
 *  celle d'un PNJ gardée sous `sceneId` comprise : ses étapes sont celles de l'entretien, en file jusqu'à la fin d'une bataille
 *  (#253), d'office pour un membre hors du groupe (`differe`). La suite de l'appelant attend les étapes ouvertes. LDB 20 l.10-14,
 *  l.200 ; MSRC 55 l.74 */
export function avecLesDus<T>(
  get: Get, set: Set, geste: (ouvrir: OuvreurDeTemps, defer: (porteur: Combatant, sceneId?: string) => UpkeepDeferTest) => T,
): T {
  const { catalogue } = get();
  const temps: { porteurId: string; du: DeDuTemps | OffreDuDestin }[] = [];
  const dus: { porteur: Combatant; sceneId?: string; du: Parameters<UpkeepDeferTest> }[] = [];
  const rendu = geste(
    (p, maladieId, du) => tempsALEntretien((spec) => temps.push({ porteurId: p.id, du: spec as DeDuTemps | OffreDuDestin }), catalogue)(p, maladieId, du),
    (porteur, sceneId) => (...du) => { dus.push({ porteur, sceneId, du }); },
  );
  if (temps.length) {
    ouvrirAuSlotLibre(get, set, () => {
      for (const { porteurId, du } of temps) pushStep(set, (index) => etapeDuDu(index, porteurId, du, catalogue), accueilDuMonde);
    });
  }
  const tests: DeferredUpkeepTest[] = [];
  for (const { porteur, sceneId, du } of dus) {
    const h = sceneId === undefined ? porteur : hebergerLePnjGarde(get, set, sceneId, porteur);
    differe(get, set, h, dayIndex(get().gameTime), (test) => { tests.push(test); }, catalogue)(...du);
  }
  if (!tests.length) return rendu;
  const { battle, deferredUpkeepQueue: { length: rangEnFile } } = get();
  if (battle) enfilerLEntretien(get, set, nightBands(deferredUpkeepSteps(get(), tests, rangEnFile, catalogue), get));
  else ouvrirAuSlotLibre(get, set, () => {
    const tenant = tests.map((test) => ({ ...test, meta: { ...test.meta, differeLaSuite: true } }));
    const rang = compteurDeSequence(get(), accueilDuMonde(get()));
    for (const etape of nightBands(deferredUpkeepSteps(get(), tenant, rang, catalogue), get)) pushStep(set, etape, accueilDuMonde);
  });
  return rendu;
}

/** L'ouvreur que les ops d'une maladie reçoivent (`OpsCtx.onTempsDeMaladie`) : chaque temps dû s'ouvre à la porte. */
export const crochetDeMaladie = (get: Get, set: Set): Required<Pick<OpsCtx, 'onTempsDeMaladie'>> => ({
  onTempsDeMaladie: (porteur, maladieId, du) => avecLesDus(get, set, (ouvrir) => ouvrir(porteur, maladieId, du)),
});

/** L'équipage collectif du navire de campagne, s'il est à bord. */
const equipageCollectif = (get: Get, set: Set): PorteurABord | undefined => porteursABord(get, set).find((p) => p.id === WORLD_STEP_OWNER);

/** L'id de la table de l'épreuve que tire la maladie `maladieId`. */
const tableDeLEpreuve = (maladieId: string): string => `epreuve-de-maladie:${maladieId}`;

/** Les tables des épreuves tirées, une par maladie qui en déclare une. Lustria 79 l.111-126 */
const tablesDesEpreuves = memoParIdentite((cat: Catalogue) => new Map<string, TableStepDef>(
  collectionDuCatalogue('maladies', cat).flatMap(({ id, epreuveTiree }): [string, TableStepDef][] => {
    if (!epreuveTiree) return [];
    const rows = epreuveTiree.entries.map(({ min, max, test: { skill, difficulty } }) => ({
      min, max, id: `${min}-${max}`, label: stepPrecision(garanti(testSkillLabel({ skill }, cat), id, 'Compétence de l’épreuve'), dataLabel(DIFFICULTY_NAMES[difficulty])),
    }));
    return [[tableDeLEpreuve(id), {
      label: refLabel('maladies', { id }, undefined, cat), die: deDeLaTableTiree(epreuveTiree), rows,
      lines: (de) => rows.filter((r) => de >= r.min && de <= r.max).map((r) => r.label),
    }]];
  }),
));

/** Une exposition à une maladie qui tire son épreuve : ses crans de Difficulté, son incubation « Instantanée ». EDO 82 l.59-61 */
export interface EpreuveATirer { maladieId: string; crans: number; instant?: true }

/** L'étape de l'épreuve que tire la maladie `maladieId` pour `porteurId`. Lustria 79 l.111-126 */
export const etapeDeLEpreuve = (id: string, porteurId: string, maladieId: string, label: PlayerText, meta: { day?: number; contraction?: true; crans?: number; instant?: true }, cat: Catalogue): BuiltCascadeStep | undefined =>
  tableStep({
    id, kind: 'epreuve-de-maladie', ...porteurDeLEtape(porteurId), icon: 'medical/infection', label,
    table: { tableId: tableDeLEpreuve(maladieId) }, stake: stakeRef('nuit', 'maladie-epreuve-tiree', undefined, cat), meta: { ...meta, diseaseName: maladieId },
  });

/** Les étapes des épreuves `aTirer` avant leur Test de Contraction, pour `porteurId`. Lustria 79 l.111-126 */
export const etapesDesEpreuves = (porteurId: string, aTirer: readonly EpreuveATirer[], rang: number, cat: Catalogue): BuiltCascadeStep[] =>
  aTirer.flatMap(({ maladieId, crans, instant }, i) => etapeDeLEpreuve(
    `epreuve-de-maladie-${porteurId}-${maladieId}-${rang + i}`, porteurId, maladieId,
    stepPrecision(t('step.contagion'), refLabel('maladies', { id: maladieId }, undefined, cat)),
    { contraction: true, crans, ...(instant ? { instant } : {}) }, cat,
  ) ?? []);

/** Ouvre hors combat les épreuves `aTirer` de `porteurId`. Lustria 79 l.111-126 */
export function ouvrirLesEpreuves(get: Get, set: Set, porteurId: string, aTirer: readonly EpreuveATirer[]): void {
  const steps = etapesDesEpreuves(porteurId, aTirer, compteurDeSequence(get(), 'test'), get().catalogue);
  if (steps.length) openSequence(get, set, { title: t('step.contagion'), icon: 'medical/infection', purpose: 'test', steps });
}

/** La bande du Test de Contraction `test` que doivent `porteurs`. LDB 20 l.25/51 ; EDO 82 l.59-61 */
export const bandeDeContraction = (
  id: string, kind: 'maladieDeFinDeCombat' | 'maladieDeLEquipage', label: PlayerText,
  { disease, difficulty, entry, instant, transmetteur }: { disease: string; difficulty: Difficulty; entry?: ContractionEntry; instant?: boolean; transmetteur?: TransmetteurDeMaladie },
  porteurs: BandPorteur[], cat: Catalogue,
): BandRowsSpec & { porteurs: BandPorteur[] } => ({
  id, kind, label, icon: 'medical/infection', menace: 'maladie', difficulty, porteurs,
  meta: { ...(entry ? { entry } : {}), disease, ...(instant ? { instant: true } : {}), ...(transmetteur ? { transmetteur } : {}) },
  stake: combatStakeRef('combat-fin-maladie', { entryId: disease }, cat),
});

/** Le porteur `h` d'une rangée de Contraction de `disease`, à son `sujet`, transmise par `transmetteur`, sous le `ciel` qu'il
 *  subit. */
export const porteurDeContraction = (h: Combatant, disease: string, ciel: Ciel | undefined, sujet: SujetContextualise, cat: Catalogue, transmetteur?: TransmetteurDeMaladie): BandPorteur =>
  ({ actor: h, ligne: ligneDeContraction(h, disease, ciel, cat, sujet, transmetteur), menace: 'maladie' });

/** Le Test de Contraction qu'impose l'épreuve de `step`, tombée à `total`. Lustria 79 l.111-126 */
function contractionTiree(get: Get, set: Set, step: CascadeStep, maladieId: string, total: number, hero: Combatant | undefined): BuiltCascadeStep | undefined {
  const { catalogue: cat } = get();
  const { sujet, difficulty } = epreuveAuDe(maladieId, total, cat);
  const porteur = step.worldOwner ? equipageCollectif(get, set)?.contraction(maladieId, sujet) : hero && porteurDeContraction(hero, maladieId, cielSubiPar(get(), hero.id), sujet, cat);
  return porteur && buildBand(get, bandeDeContraction(
    `contraction-${step.id}`, step.worldOwner ? 'maladieDeLEquipage' : 'maladieDeFinDeCombat', garanti(step.label, step.id, 'libellé de l’épreuve'),
    { disease: maladieId, difficulty: easeDifficulty(difficulty, step.meta?.crans ?? 0), entry: 'contagion', instant: !!step.meta?.instant }, [porteur], cat,
  ));
}

/** Les Tests que la fiche `hero` se met à devoir pendant `geste`, en étapes à insérer : à la minute où chacun est dû, sinon au
 *  jour de l'étape `step`. */
function testsDus(get: Get, set: Set, step: CascadeStep, hero: Combatant, rang: number, geste: (defer: UpkeepDeferTest) => void): BuiltCascadeStep[] {
  const { catalogue: cat } = get();
  const dus: DeferredUpkeepTest[] = [];
  geste(differe(get, set, hero, step.meta?.day ?? dayIndex(get().gameTime), (test) => { dus.push(test); }, cat));
  return nightBands(deferredUpkeepSteps(get(), dus, rang, cat), get);
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    // LDB 20 l.10-14, l.194 ; EDOC 055 l.13
    'temps-de-maladie': (get, set, step, hero, ctx) => {
      const total = step.de?.result?.total;
      if (total === undefined) return;
      const { catalogue: cat } = get();
      const maladieId = garanti(step.meta?.diseaseName, step.id, 'maladie');
      const sur = garanti(step.meta?.tempsDe, step.id, 'temps de la maladie');
      if (step.worldOwner) {
        const equipage = equipageCollectif(get, set);
        return equipage && { applique: avecLesDus(get, set, (ouvrir) => {
          const lignes = poserLeTemps(equipage.porteur, maladieId, sur, total, ouvrir, undefined, cat);
          equipage.ecrire();
          return lignes;
        }) };
      }
      if (!hero || hero.dead) return;
      const incubation = incubationPendantLeVoyage(get);
      let applique: Applique = [];
      const insert = testsDus(get, set, step, hero, ctx.steps.length, (defer) => {
        applique = poserLeTempsDeLaFiche(hero, maladieId, sur, total, tempsALEntretien(defer, cat), defer, incubation && ((id) => incubation(hero.id, id)), cat, crochetsDeBlessure(get, set).onPerteHorsCoup);
      });
      set(touchActors(get(), [hero.id]));
      return { applique, insert };
    },
    // LRCC 65 l.84
    'destin-de-maladie': (get, set, step, hero, ctx) => {
      if (!hero || hero.dead) return;
      const { catalogue: cat } = get();
      const applique: Applique = [];
      const paye = payerLeDestin(get, step, hero, null, applique);
      const incubation = incubationPendantLeVoyage(get);
      const insert = testsDus(get, set, step, hero, ctx.steps.length, (defer) => {
        applique.push(...repondreAuDestinDeLaFiche(hero, garanti(step.meta?.diseaseName, step.id, 'maladie'), paye, tempsALEntretien(defer, cat), defer, incubation && ((id) => incubation(hero.id, id)), cat, crochetsDeBlessure(get, set).onPerteHorsCoup));
      });
      set(touchActors(get(), [hero.id]));
      return { applique, insert };
    },
    // Lustria 79 l.111-126
    'epreuve-de-maladie': (get, set, step, hero, ctx) => {
      const total = step.table?.result?.die;
      if (total === undefined || (hero ? hero.dead : !step.worldOwner)) return;
      const maladieId = garanti(step.meta?.diseaseName, step.id, 'maladie');
      if (step.meta?.contraction) {
        const bande = contractionTiree(get, set, step, maladieId, total, hero);
        return { insert: bande ? [bande] : [] };
      }
      return hero && { insert: testsDus(get, set, step, hero, ctx.steps.length, (defer) => differerLeTestDeFinTire(hero, maladieId, total, defer, get().catalogue)) };
    },
    // SYL 16 l.72
    'risque-de-maladie': (get, set, step, hero, ctx) => {
      if (!step.result?.success || !hero || hero.dead) return;
      const { catalogue: cat } = get();
      let applique: Applique = [];
      const insert = testsDus(get, set, step, hero, ctx.steps.length, (defer) => {
        applique = contractDiseaseOnce(hero, garanti(step.meta?.diseaseName, step.id, 'maladie'), tempsALEntretien(defer, cat), undefined, cat);
      });
      set(touchActors(get(), [hero.id]));
      return { applique, insert };
    },
    // Lustria 79 l.169
    'epreuve-du-parasite': (get, set, step, hero) => {
      if (!step.result || step.result.success || !hero || hero.dead) return;
      const applique = tuerLeParasite(hero, String(step.meta?.diseaseName));
      set(touchActors(get(), [hero.id]));
      return { applique };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  famillesTirables: [tablesDesEpreuves],
} satisfies FragmentDeTables;
