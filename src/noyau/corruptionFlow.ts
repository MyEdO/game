/**
 * Corruption & mutations — flux store (LDB 19, moteur pur : engine/corruption).
 *
 *  - `gainCorruption` : ajoute des Points, puis applique le SEUIL (l.70) — au-delà
 *    de BFM+BE (+ niveau d'Âme pure, LDB 10), Test de la fiche `corrompu` en MODALE
 *    différée (pendingCorruption kind 'seuil' — Lancer/Chance/Pacte ; repli auto-résolu +
 *    révélation pour les PNJ seuls) ; échec → MUTATION (−BFM Points, d100
 *    corps/esprit par espèce, tirage sur le Tableau physique/mentale) ; puis LIMITES (l.87)
 *    → damné, il quitte le groupe (`emporterLesSortants`), la bête son propriétaire. Le slot est UNIQUE : les seuils dus EN RAFALE (une bande de fin
 *    de combat qui fait déborder deux héros) prennent rang dans `corruptionQueue`, vidée un à un
 *    par `releaseCorruptionSlot` — jamais un Test roulé en silence faute de fenêtre libre.
 *  - « Je te renie ! » (LDB 17 l.67) : un HÉROS avec de la Résilience peut REFUSER la mutation
 *    (1 Point de Résilience ; « comme vous ne mutez pas, vous ne perdez aucun Point de
 *    Corruption ») → choix par modale (`pendingRenounce`), la mutation est suspendue.
 *  - Sombre Pacte (l.17) : +1 Point volontaire pour RELANCER un Test — branché dans les
 *    modales de jet (ChanceButtons).
 *  - Effets d'éditeur : `corruptionExposure` joue l'op `corruptionExposure` (`crochetsDeCorruption`) ; gain direct
 *    via l'Effet générique `ops` (op `corruption` + champ `align` optionnel).
 */
import { effetsAgissants } from '../engine/suspension';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { Combatant, Difficulty, EffectSource } from '../engine/types';
import { battleRng } from './battleRng';
import type { CloturesDuJet } from './rollFlowSpecs';
import { zoneCovers, zonesEnJeu } from './monde/zones';
import { bonus, effectiveChar } from '../engine/characteristics';
import { attacherLaMutation } from '../engine/items';
import { sortirDeLaRencontre } from '../engine/conditions';
import {
  corruptionThresholdExceeded,
  corruptionEaseSteps,
  corruptionGain,
  paradeDeLaCorruption,
  easeExposure,
  recoitLaCorruption,
  mutationLimitExceeded,
  limitesDeMutation,
  mutationTableIdFor,
  tablesDeCiblesDe,
  type Mutation,
  type SuiteDeCorruption,
  type FaveurDuPacte,
} from '../engine/corruption';
import {
  mutationTableIds, mutationAt, mutationOfRow, mutationSubTableFor, mutationTableDie, mutationTablePlayerLabel, mutationTableRows,
} from '../data/schemas/catalogue/mutations';
import { catalogueDu } from '../engine/catalogueDu';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Id } from '../data/schemas/grammaire/ref';
import { domaineDuLancement } from '../engine/grimoire';
import {
  collectionDuCatalogue,
  depenseOfferteDe,
  type Catalogue,
  entreeDe,
} from '../data/schemas/catalogue/catalogue';
import { natureDeMutationDe } from '../data/schemas/catalogue/mutations';
import { TABLES_DE_CIBLES } from '../data/schemas/catalogue/obsessions';
import { mutationKindSchema, tablesDeCiblesSchema, type TableDeCibles } from '../data/schemas/grammaire/valeurs';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { careerLabelFor, libelleDeSpecSource, refLabel } from '../data/schemas/catalogue/libelles';
import { libelleDeValeur } from '../data/schemas/grammaire/meta';
import { dataLabel } from '../data/schemas/dataLabel';
import { deDeLaTableTiree, findTableEntry } from '../engine/tables';
import { pushStep, type TableStepDef } from './cascade';
import { memoParIdentite } from '../lib/memoParIdentite';
import { touchActors } from './combatOrParty';
import { acteursEnJeu, autresDuLien, groupeEnJeu, inBattleId, porteurParId, possessionEnJeu } from './monde/combatants';
import { placeDuHeros } from './compagnies';
import { detruireLaPossession } from './possessionsFlow';
import type { ColonnesDeMutation, PendingCascade, PendingCorruption, PendingMutationStep } from './pendings';
import { testValue } from '../engine/skills';
import { estJete } from '../engine/tests';
import { applyOps, type OpsCtx, type SourceDExposition } from '../engine/ops';
import { partageLaCorruption } from '../engine/possession';
import { type Applique, type FaitDeCorruption, type FaitDeReserve, entreeDeFait } from '../engine/faits';
import { campOf } from '../engine/relations';
import { nomDe } from '../engine/nom';
import { pushReveal } from './combatEffects';
import { emitCombatEvent } from './combatEvents';
import { jouerLeGainDeCorruption } from './triggeredEffects';
import { checkPartyWiped } from './partyWipe';
import { combatEndBands } from './combatEndBands';
import { journaliser } from './combatLog';
import { tenuParUnHumain } from './sieges';
import { inversionsPassives } from '../engine/reverseToken';
import { gardeDeDeuxJets, monoStep, openSequence, plusHaut, tableStep, stepDetail, stepPrecision, worldStep, type DeuxJets, type TableSpec } from './rollSeam';
import { rollSansPilote } from './testSansFenetre';
import { lanceDeuxFois } from '../engine/combatFeatures/dispatch';
import type { CareerData } from '../data';
import { type BuiltCascadeStep } from './stepBrand';
import { t } from '../i18n';
import { NATURES_D_INFLUENCE, type NatureDInfluence } from '../data/schemas/grammaire/valeurs';
import { testDeRegle } from '../engine/reglesChiffrees';
import type { CorpsDesReglages } from './reglagesDuJet';
import type { CorpsDesChoix } from './choixDesFenetres';
import type { FragmentDeTables, GenreDEtape, PartDeTable } from './tablesPosees';
import { debiterLaChance } from './reserveCommune';
import { perdreUnPointDeResilience, valeurDeLaReserve } from '../engine/talentEffects';
import { campDuJet, entreeDeJalon, type EntreeDuJournal } from '../engine/journal';

/** Le Test d'EXPOSITION de nature `nature` : la fiche `influences-corruptrices` (LDB 19 l.29), à la Difficulté
 *  `difficulty` quand la source en imprime une (ZI 13 l.197). SEULE construction du Test, pour tout producteur
 *  (scène, interlude, fin de combat, op `corruptionExposure`) et le choix du joueur. */
export function testDExposition(nature: NatureDInfluence, difficulty: Difficulty | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): Pick<PendingCorruption, 'nature' | 'test'> {
  const test = testDeRegle('influences-corruptrices', nature, cat);
  return { nature, test: difficulty ? { ...test, difficulty } : test };
}

/** La `SuiteDeCorruption` que porte une fenêtre de Corruption. */
const suiteDe = ({ align, natureDeLaMutation, source }: SuiteDeCorruption): SuiteDeCorruption =>
  ({ ...(align ? { align } : {}), ...(natureDeLaMutation ? { natureDeLaMutation } : {}), ...(source ? { source } : {}) });

/** Le pending du Test d'EXPOSITION que pose le crochet (`crochetsDeCorruption`) : nature imposée par la
 *  source (`natureFixee`), ou indéterminée — le joueur tranche, la modale part de `NATURES_D_INFLUENCE[0]`. */
function expositionPending(heroId: string, { niveau, surEchec, mutation, align }: ExpositionDue, nature: NatureDInfluence | undefined, difficulty: Difficulty | undefined, domaine: string | undefined, cat: Catalogue): PendingCorruption {
  return { heroId, level: niveau, ...(surEchec === undefined ? {} : { surEchec }), ...(mutation && { mutation }), ...(align ? { align } : {}), ...(domaine === undefined ? {} : { domaine }), ...testDExposition(nature ?? NATURES_D_INFLUENCE[0], difficulty, cat), natureFixee: nature != null, difficulteFixee: difficulty, menace: 'corruption' };
}

/**
 * LA PORTE du slot `pendingCorruption` (#1282) — SOURCE UNIQUE de sa pose, pour ses deux producteurs : le Test
 * de SEUIL (`gainCorruption`) et le Test d'EXPOSITION du crochet (`crochetsDeCorruption`).
 *
 * Le slot est UNIQUE, et deux fenêtres de Corruption peuvent se réclamer d'affilée (une bande de fin
 * de combat fait déborder N héros ; une Exposition s'ouvre pendant qu'un seuil est affiché) : la
 * seconde PREND SON RANG dans `corruptionQueue` (LDB 19 l.70) au lieu d'ÉCRASER la fenêtre en place —
 * ce qui supprimerait un Test dû. `releaseCorruptionSlot` reste la couture de sortie unique.
 *
 * Un « Je te renie ! » en attente (`pendingRenounce`) tient le slot tout autant : sa décision est la
 * suite d'un Test déjà joué.
 */
function poseCorruptionPending(get: Get, set: Set, pending: PendingCorruption): void {
  if (get().pendingCorruption || get().pendingRenounce) set({ corruptionQueue: [...get().corruptionQueue, pending] });
  else set({ pendingCorruption: pending });
}

/** Relève les fenêtres de Corruption en vol au début d'un coup sur `porteurId` ; le geste rendu, joué à sa fin, marque de
 *  `avantLeCoup` celles de ce porteur posées depuis. LDB 17 l.32 */
export function releverLesCorruptionsDuCoup(get: Get, set: Set, porteurId: string, avantLeCoup: Combatant): () => void {
  const { pendingCorruption: tete, corruptionQueue: file } = get();
  const marquer = (pc: PendingCorruption): PendingCorruption =>
    pc.heroId !== porteurId || pc.avantLeCoup || pc === tete || file.includes(pc) ? pc : { ...pc, avantLeCoup };
  return () => {
    const { pendingCorruption, corruptionQueue } = get();
    set({ pendingCorruption: pendingCorruption && marquer(pendingCorruption), corruptionQueue: corruptionQueue.map(marquer) });
  };
}

/** Un coup neuf commence sur `porteurId` : les fenêtres de Corruption des coups d'avant lui sont acquises, leur marque
 *  retirée, sauf celles d'un coup dont une étape attend encore (`critiquesSuspendus`). LDB 17 l.32 */
export function acquerirLesCorruptions(get: Get, set: Set, porteurId: string): void {
  const enSuspens = get().critiquesSuspendus.filter((c) => c.porteurId === porteurId).map((c) => JSON.stringify(c.avantLeCoup));
  const acquise = (pc: PendingCorruption): PendingCorruption => {
    if (pc.heroId !== porteurId || !pc.avantLeCoup || enSuspens.includes(JSON.stringify(pc.avantLeCoup))) return pc;
    const { avantLeCoup: _, ...due } = pc;
    return due;
  };
  const { pendingCorruption, corruptionQueue } = get();
  set({ pendingCorruption: pendingCorruption && acquise(pendingCorruption), corruptionQueue: corruptionQueue.map(acquise) });
}

/** Les fenêtres de Corruption posées par le coup que `duCoup` reconnaît à sa marque tombent sans se jouer ; les autres
 *  gardent leur ordre, la suivante prend le slot. LDB 17 l.32 */
export function laisserTomberLesCorruptions(get: Get, set: Set, duCoup: (avantLeCoup: Combatant) => boolean): void {
  const reste = (pc: PendingCorruption): boolean => !pc.avantLeCoup || !duCoup(pc.avantLeCoup);
  const { pendingCorruption, corruptionQueue } = get();
  set({ pendingCorruption: pendingCorruption && reste(pendingCorruption) ? pendingCorruption : null, corruptionQueue: corruptionQueue.filter(reste) });
  releaseCorruptionSlot(get, set);
}

/**
 * LES CROCHETS DE CORRUPTION d'`applyOps` (`OpsCtx.onCorruption`, `OpsCtx.onCorruptionExposure`) — SOURCE UNIQUE,
 * installée aux portes qui tiennent l'état (`combatEffects.applyLeafOps`, `combatEffects.ctxRepris`, le contexte
 * des effets déclenchés, les `applyOps` directs d'ops d'auteur). La cible arrive en argument, jamais capturée.
 *
 * L'exposition d'un porteur éligible tenu par un siège humain ouvre la modale de Corruption
 * (file #1282) ; sans siège, le Test passe par la porte sans pilote et sa ligne de dé va au journal.
 * L'exposition d'un maître ou de sa bête liée s'ouvre aussi chez l'autre (`liesParLaCorruption`), au niveau de la source ;
 * chacun n'a que son propre abri (`exposerSousAbri`).
 * LDB 19 l.29 ; LDB 19 l.70 ; ADE3 70 l.47
 */
export function crochetsDeCorruption(get: Get, set: Set): Required<Pick<OpsCtx, 'onCorruption' | 'onCorruptionExposure'>> {
  return {
    onCorruption: (cible, n, suite) => gainCorruption(get, set, cible, n, suite),
    onCorruptionExposure: (...exposition) => exposer(get, set, exposition, (c, ...due) => ouvrirLExposition(get, set, c, ...due)),
  };
}

type Exposition = Parameters<NonNullable<OpsCtx['onCorruptionExposure']>>;
/** Ouvre le Test d'Exposition que doit un personnage. */
type OuvertureDExposition = (c: Combatant, due: ExpositionDue, nature: NatureDInfluence | undefined, difficulty: Difficulty | undefined, domaine: string | undefined) => EntreeDuJournal[];

/** L'Exposition de la cible à la source, et celle de ses liés (`liesParLaCorruption`), chacune ouverte par `ouvrir`. */
function exposer(get: Get, set: Set, [cible, source, nature, difficulty]: Exposition, ouvrir: OuvertureDExposition): EntreeDuJournal[] {
  const { catalogue: cat } = get();
  if (!recoitLaCorruption(cible, cat, source.sort !== undefined)) return [];
  const lies = liesParLaCorruption(get(), cible);
  const sort = entreeDe('spells', source.sort, cat);
  const domaine = sort && domaineDuLancement(cible, sort, cat);
  const dus = lies.length ? new Set(testsDusParLesLies(get, set, cible, lies, source)) : new Set([cible.id]);
  return [cible, ...lies].filter((c) => dus.has(c.id)).flatMap((c) => exposerSousAbri(c, source, nature, difficulty, c.id === cible.id ? domaine : undefined, ouvrir));
}

/** Les `expositions` d'un même moment : les Tests que doivent plusieurs héros des joueurs s'ouvrent en une fenêtre, une bande par niveau ;
 *  un Test seul, celui d'un PNJ ou d'une source qui coûte plus que son niveau, à sa porte (`ouvrirLExposition`). LDB 19 l.29 */
export function exposerEnsemble(get: Get, set: Set, expositions: readonly Exposition[]): EntreeDuJournal[] {
  const dus: Parameters<OuvertureDExposition>[] = [];
  const lignes = expositions.flatMap((x) => exposer(get, set, x, (...due) => { dus.push(due); return []; }));
  const nue = ({ surEchec, mutation, align }: ExpositionDue) => surEchec === undefined && !mutation && !align;
  const ensemble = dus.filter(([c, due]) => nue(due) && tenuParUnHumain(get(), c.id));
  if (ensemble.length < 2) return [...lignes, ...dus.flatMap((x) => ouvrirLExposition(get, set, ...x))];
  const seuls = dus.filter((x) => !ensemble.includes(x)).flatMap((x) => ouvrirLExposition(get, set, ...x));
  const etapes = ensemble.flatMap(([c, { niveau }, nature, difficulty]) => etapeDExposition(c, niveau, nature, difficulty, get().catalogue) ?? []);
  openSequence(get, set, { title: t('step.expoCorruption'), icon: 'navigation/mutation', purpose: 'sequence', steps: combatEndBands(etapes) });
  return [...lignes, ...seuls];
}

/** Le genre de l'étape où l'on résiste à une Influence corruptrice, une rangée par exposé. LDB 19 l.29 */
const EXPOSITION_A_LA_CORRUPTION = 'expositionALaCorruption' satisfies GenreDEtape;

/** L'étape du Test d'Exposition de `c` au niveau `niveau`, que `combatEndBands` réunit à celles du même niveau. LDB 19 l.29 */
export function etapeDExposition(c: Combatant, niveau: SourceDExposition['niveau'], nature: NatureDInfluence | undefined, difficulty: Difficulty | undefined, cat: Catalogue): BuiltCascadeStep | null {
  const degre = libelleDeSpecSource('exposureLevels', niveau, cat), { test } = testDExposition(nature ?? NATURES_D_INFLUENCE[0], difficulty, cat);
  return monoStep({
    id: `${EXPOSITION_A_LA_CORRUPTION}-${c.id}`, kind: EXPOSITION_A_LA_CORRUPTION, actor: c, icon: 'navigation/mutation',
    difficulty: test.difficulty,
    ligne: { test: { skill: test.skill }, combat: { kind: 'test' } },
    label: stepPrecision(t('step.expoCorruption'), dataLabel(degre)), meta: { level: niveau },
    stake: combatStakeRef('exposition-a-la-corruption', { values: { niveau: degre, gainEchec: corruptionGain(niveau, false, 0, cat) } }, cat),
    menace: 'corruption',
  }, cat);
}

/** Ce qu'une source d'Exposition coûte à qui la subit : son niveau, les Points en plus d'un échec, la mutation qu'impose le seuil, sa Puissance. */
type ExpositionDue = Pick<SourceDExposition, 'niveau' | 'surEchec' | 'mutation' | 'align'>;

/** L'Exposition de `c` au niveau de la source, que son abri atténue (`corruptionEaseSteps`) : son Test, ou le fait
 *  de sa protection quand l'abri l'annule. VDM 05 l.269 */
function exposerSousAbri(c: Combatant, { niveau: impose, surEchec, mutation, align }: ExpositionDue, nature: NatureDInfluence | undefined, difficulty: Difficulty | undefined, domaine: string | undefined, ouvrir: OuvertureDExposition): EntreeDuJournal[] {
  const niveau = easeExposure(impose, corruptionEaseSteps(c));
  if (niveau) return ouvrir(c, { niveau, surEchec, mutation, align }, nature, difficulty, domaine);
  return [entreeDeFait(c, { genre: 'corruption', cible: c.id, camp: campOf(c), valeur: 0, contre: 'protection' })];
}

/** Le Test d'Exposition de `cible` à `due` : sa modale s'il est tenu par un siège humain, sinon joué par la porte
 *  sans pilote. LDB 19 l.29 */
function ouvrirLExposition(get: Get, set: Set, cible: Combatant, due: ExpositionDue, nature: NatureDInfluence | undefined, difficulty: Difficulty | undefined, domaine: string | undefined): EntreeDuJournal[] {
  const { catalogue: cat } = get();
  if (tenuParUnHumain(get(), cible.id)) {
    poseCorruptionPending(get, set, expositionPending(cible.id, due, nature, difficulty, domaine, cat));
    return [entreeDeJalon({ flux: 'corruption', moment: 'ouverture', porteur: { id: cible.id, nom: nomDe(cible) }, test: 'exposition', niveau: due.niveau })];
  }
  const { test } = testDExposition(nature ?? NATURES_D_INFLUENCE[0], difficulty, cat);
  return rollSansPilote(get, cible, { skill: test.skill }, testValue(cible, test, undefined, cat), test.difficulty, battleRng(), (tst) => [
    { sorte: 'jet', camp: campDuJet(nomDe(cible), { teste: { skill: test.skill }, difficulte: test.difficulty }, tst), reussi: tst.success },
    ...denouementDExposition(get, set, cible, corruptionGain(due.niveau, tst.success, tst.sl, cat, due.surEchec), suiteDe(due), due.mutation),
  ], { menace: 'corruption' });
}

/** Ceux qu'une Exposition de `c` expose aussi, vivants et qui reçoivent la Corruption : le propriétaire de la bête liée
 *  `c`, ou les bêtes liées du héros `c` (`partageLaCorruption`), en combat comme hors combat, où qu'elles soient (distance
 *  maison). Jamais les autres bêtes d'un même maître. ADE3 70 l.47 */
export function liesParLaCorruption(s: Jeu & Partial<CatalogueDeLaPartie>, c: Combatant): Combatant[] {
  const cat = catalogueDu(s);
  return autresDuLien(s, c, (p) => partageLaCorruption(p, cat)).filter((lie) => recoitLaCorruption(lie, cat));
}

/** Compte l'Exposition de `cible` à `source` et rend les ids, parmi elle et ses `lies`, qui lui doivent un Test : à une même
 *  source au même instant (Round en combat, minute sinon), chacun en joue autant que l'a subie le plus exposé de son
 *  lien. ADE3 70 l.47 */
function testsDusParLesLies(get: Get, set: Set, cible: Combatant, lies: readonly Combatant[], source: SourceDExposition): string[] {
  const { battle, gameTime, expositionsDesLies } = get();
  const moment = battle ? `round:${battle.round}` : `minute:${gameTime}`;
  const origine = JSON.stringify([source.entite?.kind ?? null, source.entite?.id ?? null, source.auteurId]);
  const courantes = expositionsDesLies.filter((e) => e.moment === moment);
  const compteDe = (porteurId: string) => courantes.find((e) => e.porteurId === porteurId && e.origine === origine) ?? { porteurId, origine, moment, subies: 0, tests: 0 };
  const subies = compteDe(cible.id).subies + 1;
  const dus = [cible.id, ...lies.map((c) => c.id)].filter((id) => compteDe(id).tests < subies);
  const comptes = [cible.id, ...lies.map((c) => c.id)].map((id) => {
    const compte = compteDe(id);
    return { ...compte, subies: id === cible.id ? subies : compte.subies, tests: compte.tests + (dus.includes(id) ? 1 : 0) };
  });
  set({ expositionsDesLies: [...courantes.filter((e) => e.origine !== origine || !comptes.some((c) => c.porteurId === e.porteurId)), ...comptes] });
  return dus;
}

/** DÉNOUEMENT d'un Test d'Exposition joué : les `gain` Points dus (`corruptionGain`), puis le seuil
 *  (`gainCorruption`). Partagé par la modale (`resolveCorruptionPending`) et le Test sans siège. LDB 19 l.35 ;
 *  LDB 19 l.48 ; LDB 19 l.58 */
function denouementDExposition(get: Get, set: Set, hero: Combatant, gain: number, suite: SuiteDeCorruption = {}, mutation?: Id<'mutation'>): EntreeDuJournal[] {
  if (gain <= 0) return [];
  return gainCorruption(get, set, hero, gain, suite, mutation);
}

/** Les Points que doit le Test d'Exposition (`corruptionGain`) jeté de la fenêtre `pc` ; 0 pour un Test de seuil.
 *  LDB 19 l.35 ; LDB 19 l.48 ; LDB 19 l.58 */
export function gainDeLExposition(pc: PendingCorruption, cat: Catalogue): number {
  return pc.kind === 'seuil' || pc.roll == null ? 0 : corruptionGain(pc.level ?? 'mineure', !!pc.success, pc.sl ?? 0, cat, pc.surEchec);
}

/** Le fait du gain de `n` Points de Corruption par `hero` sur l'état `s`, sans rien appliquer : aucun pour qui ne la
 *  reçoit pas (LDB 19 l.29, l.70), écarté sous la protection d'une Zone `noCorruption` (LDB 48 l.393), sinon `n` Points
 *  et le total qu'ils portent. La position se lit sur la file de combat, après le report compris (#4860). Lu par
 *  `gainCorruption` et par la fenêtre qui le prévoit. */
export function faitDuGainDeCorruption(s: Pick<Jeu, 'battle' | 'scene'>, hero: Combatant, n: number, cat: Catalogue = catalogueDuProcessus()): FaitDeCorruption | null {
  if (!recoitLaCorruption(hero, cat)) return null;
  const corps = inBattleId(s.battle, hero.id) ?? hero;
  if (n > 0 && zonesEnJeu(s).some((z) => z.noCorruption && zoneCovers(z, { ...hero, pos: corps.pos ?? hero.pos, altitude: corps.altitude }, s.scene, cat))) {
    return { genre: 'corruption', cible: hero.id, camp: campOf(hero), valeur: 0, contre: 'protection' };
  }
  return { genre: 'corruption', cible: hero.id, camp: campOf(hero), valeur: n, total: (hero.corruption ?? 0) + n };
}

/** Le genre de l'étape où un personnage pare un gain de Corruption. HEPG 48 l.33 */
export const PARADE_DE_LA_CORRUPTION = 'paradeDeLaCorruption';

/**
 * LA PORTE UNIQUE d'un gain de `n` Points de Corruption par `hero`, dont la source dit la `suite` : la parade qu'il peut tenter
 * (`paradeDeLaCorruption`) s'ouvre d'abord à son étape, et rien ne s'écrit avant son verdict (applier
 * `PARADE_DE_LA_CORRUPTION`) ; sans parade, le gain est reçu (`recevoirLaCorruption`). HEPG 48 l.33
 */
export function gainCorruption(get: Get, set: Set, hero: Combatant, n: number, suite: SuiteDeCorruption = {}, mutation?: Id<'mutation'>): Applique {
  const { catalogue: cat } = get();
  const fait = faitDuGainDeCorruption(get(), hero, n, cat);
  const parade = fait && !('contre' in fait) && n > 0 ? paradeDeLaCorruption(hero, suite.align, cat) : undefined;
  if (!parade) return recevoirLaCorruption(get, set, hero, n, suite, mutation);
  const { skill, difficulty, aggravee } = parade;
  pushStep(set, (index) => monoStep({
    id: `${PARADE_DE_LA_CORRUPTION}-${hero.id}-${index}`, kind: PARADE_DE_LA_CORRUPTION, actor: hero, icon: 'navigation/mutation',
    difficulty, ligne: { test: { skill } }, label: t('step.paradeDeLaCorruption'),
    stake: combatStakeRef(aggravee ? 'combat-parade-de-corruption-aggravee' : 'combat-parade-de-corruption', { values: { gain: n } }, cat),
    meta: { gainPare: { n, ...suite, ...(mutation && { mutation }), ...(aggravee ? { aggravee } : {}) } },
  }, cat), mutationPurpose(get));
  return [];
}

/** Paie d'un Point de Corruption la relance d'un Sombre Pacte par `hero` ; sous la faveur `faveur`, le Point vient de sa
 *  Puissance, et les effets qu'elle laisse se posent. LDB 19 l.17 ; HEPG 48 l.29 */
export function payerLePacte(get: Get, set: Set, hero: Combatant, faveur: FaveurDuPacte | undefined): Applique {
  const { catalogue: cat, forgerUnId } = get();
  const sortie = gainCorruption(get, set, hero, 1, faveur && { align: faveur.align });
  if (faveur) sortie.push(...applyOps(hero, [{ op: 'effetsDeclenches', effet: faveur.effet, effects: faveur.effects }], {
    catalogue: cat, idNeuf: forgerUnId, auteurId: hero.id, source: { kind: 'regle', id: faveur.regle }, now: get().gameTime,
  }));
  return sortie;
}

/** La Chance que `depense` retire à `hero` sous l'effet `fortuneCorruptrice` lui donne autant de Points de Corruption, au
 *  journal. Appelée après chaque dépense. CRB 070 l.203 */
export function corrompreParLaChance(get: Get, set: Set, hero: Combatant, depense: FaitDeReserve | null): void {
  if (!depense || depense.champ !== 'fortune' || depense.valeur >= 0 || !effetsAgissants(hero).some((e) => e.fortuneCorruptrice)) return;
  journaliser(get, set, gainCorruption(get, set, hero, -depense.valeur), 'information', { actorId: hero.id });
}

/** `points` de Chance de `actor` dépensés par le geste `commettre`, qui reçoit la dépense à jouer s'il est commis ; leur
 *  fait se journalise sur le canal du moment. LDB 17 l.23-25 */
export function depenserLaChance(actor: Combatant, get: Get, set: Set, commettre: (depense: () => void) => void, points = 1): void {
  let faits: ReturnType<typeof debiterLaChance> = [];
  commettre(() => { faits = debiterLaChance(actor, acteursEnJeu(get()), points); });
  for (const { porteur, fait } of faits) {
    journaliser(get, set, [entreeDeFait(porteur, fait)], 'information', { actorId: porteur.id });
    corrompreParLaChance(get, set, actor, fait);
  }
}

/**
 * Ajoute `n` Points de Corruption à `hero`, applique seuil → mutation → limites ; `suite`, ce que la source du gain dit de la
 * mutation, voyage jusqu'à elle.
 * Mute le héros EN PLACE (l'appelant pousse le patch de re-rendu) et renvoie les
 * lignes de journal et le fait de Corruption. `mutation`, celle qu'impose l'échec du Test de seuil (SYL 35 l.97). La révélation (dés du Test/de la table) est poussée en étape d'AFFICHAGE de
 * la séquence en cours (`pushReveal` — jet SUBI, montré puis acquitté).
 */
function recevoirLaCorruption(get: Get, set: Set, hero: Combatant, n: number, suite: SuiteDeCorruption, mutation: Id<'mutation'> | undefined): Applique {
  const sortie: Applique = [];
  const s = get();
  const cat = s.catalogue;
  const fait = faitDuGainDeCorruption(s, hero, n, cat);
  if (!fait) return sortie;
  const lines = sortie;
  sortie.push(entreeDeFait(hero, fait));
  if ('contre' in fait) return sortie;
  hero.corruption = fait.total;
  hero.derniereCorruption = s.gameTime;
  sortie.push(...jouerLeGainDeCorruption(get, set, hero));

  // Seuil « Corrompu » (LDB 19 l.70) : à CHAQUE gain au-delà de BFM+BE (+ Âme pure), le Test de la fiche
  // `corrompu` ; succès = contenu « pour cette fois », échec = mutation.
  if (!corruptionThresholdExceeded(hero, cat)) return sortie;
  const test = testDeRegle('corrompu', 'contenir', cat);
  const sujet = { teste: { skill: test.skill }, difficulte: test.difficulty, precision: { entite: { kind: 'regle', id: 'corrompu' } } } as const;
  // « Un jet = une modale » : dès qu'un siège humain TIENT le porteur (`tenuParUnHumain`, #1426 — la
  // SURFACE, pas l'affordance locale : le héros d'un AUTRE siège tient sa propre fenêtre), le Test du
  // seuil est un VRAI jet différé — modale de Corruption (kind 'seuil', cycle Lancer→Chance→Pacte),
  // résolu dans `resolveCorruptionPending` (succès = contenu ; échec = « Je te renie ! »/mutation —
  // les DEUX fenêtres partent de là).
  if (tenuParUnHumain(get(), hero.id)) {
    lines.push(entreeDeJalon({ flux: 'corruption', moment: 'ouverture', porteur: { id: hero.id, nom: nomDe(hero) }, test: 'seuil', sujet }));
    // `menace: 'mutation'` : l'échec du Test de seuil fait MUTER (LDB 19 l.70) → c'est le Test qui « résiste
    // à la Mutation » du talent Résistance (Menace), LDB 10 l.1016-1020.
    const seuil: PendingCorruption = { heroId: hero.id, kind: 'seuil', test, ...suite, ...(mutation && { mutation }), menace: 'mutation' };
    poseCorruptionPending(get, set, seuil);
    return sortie;
  }
  // REPLI AUTO-RÉSOLU — atteint SEULEMENT quand AUCUN siège humain ne tient le porteur (le `return`
  // ci-dessus a déjà emporté tous les autres) : l'automate ne tient aucune modale, ni de seuil, ni de
  // renoncement. Le Test est donc jeté ici et la mutation appliquée d'office.
  lines.push(...rollSansPilote(get, hero, { skill: test.skill }, testValue(hero, test, undefined, cat), test.difficulty, battleRng(), (tst) => [
    { sorte: 'jet', camp: campDuJet(nomDe(hero), sujet, tst), reussi: tst.success },
    ...(tst.success ? [] : applyMutation(get, set, hero, suite, undefined, mutation)),
  ], { menace: 'mutation' }));
  return sortie;
}

// ---------------------------------------------------------------------------
// Les TROIS tirages de la mutation en étapes à TABLE (#942 L5) — LDB 19 l.73-83 :
// nature (corps ou esprit) → Tableau de Corruption → sous-table éventuelle.
// ---------------------------------------------------------------------------

// Une table par document de `mutation-nature.json` (LDB 19 l.76-81), sous l'id du document : ses rangées par
// RÉFÉRENCE, son dé lu sur le document, et l'id de la ligne tirée EST la nature ('physique'/'mentale'). Le moteur
// lit les MÊMES rangées (`mutationKindFor`), oracle d'équivalence du test — jamais un second chemin de décision.
// FAMILLE (#1692) : le jeu de documents est celui de `mutationNature` À CET INSTANT — un document édité au Codex
// est tirable à son dé, là où un jeu figé à l'import faisait lever `lireEnTable`.
const tablesDeNature = memoParIdentite((cat: Catalogue) => {
  const tables = new Map<string, TableStepDef>();
  for (const doc of collectionDuCatalogue('mutationNature', cat)) {
    const rows = doc.entries;
    tables.set(doc.id, {
      label: doc.label,
      die: deDeLaTableTiree(doc),
      rows,
      lines: (die) => [libelleDeValeur(mutationKindSchema, findTableEntry(rows, die).id)],
      // La ligne tirée EST l'id du Tableau de Corruption qui suivra : sa fiche Codex est le foyer de
      // l'enjeu une fois le dé tombé (`stakeAtTableRow`).
      entryCategory: 'mutationTables',
    });
  }
  return tables;
});

// Une entrée par table RÉELLE de `mutationTables.json` (LDB physique/mentale, tables EDOC par
// Puissance, sous-tables « Tête bestiale ») : fourchettes et ids de mutation PROJETÉS depuis la
// donnée (`mutationTableRows`, par référence) ; le lookup mécanique reste `mutationAt`. Le `label`
// est celui rendu au JOUEUR (rangée de tirage) → `mutationTablePlayerLabel`, sans marque de livre
// (`src/book-ref-guard.test.ts`) ; le libellé d'authoring reste intact en donnée.
// FAMILLE (#1692), même patron que les tables de nature ci-dessus : le jeu de Tableaux est celui de
// `mutationTables` À CET INSTANT — une table ajoutée au Codex est tirable, une table retirée quitte
// le registre, là où une boucle jouée à l'import figeait les deux à vie.
const tablesDeMutation = memoParIdentite((cat: Catalogue) => {
  const tables = new Map<string, TableStepDef>();
  for (const id of mutationTableIds(cat)) {
    const rows = mutationTableRows(id, cat);
    tables.set(id, {
      label: mutationTablePlayerLabel(id, cat),
      die: mutationTableDie(id, cat),
      rows,
      lines: (die) => [mutationAt(id, die, cat).label],
      entryCategory: 'mutations', // la ligne tirée EST la mutation : sa fiche est le foyer de l'enjeu
    });
  }
  return tables;
});

// Une table par table de Cibles (`TABLES_DE_CIBLES`, sous son id) : la ligne tirée EST le Groupe visé. EDOC 12 l.170
const tablesDeCibles = memoParIdentite((cat: Catalogue) => new Map(tablesDeCiblesSchema.options.flatMap((id): [string, TableStepDef][] => {
  const table = TABLES_DE_CIBLES[id](cat);
  if (!table) return [];
  const { rows, die } = table;
  return [[id, {
    label: libelleDeValeur(tablesDeCiblesSchema, id),
    die,
    rows: rows.map(({ id: groupe, min, max }) => ({ id: groupe, min, max })),
    lines: (de) => [refLabel('groups', { id: findTableEntry(rows, de).id }, undefined, cat)],
  }]];
})));

/** La séquence des tirages s'ouvre dans la cascade de COMBAT quand un combat tourne (append à celle en
 *  cours), en séquence autonome sinon — doctrine du slot (#942 L1) : jamais d'écrasement. */
const mutationPurpose = (get: Get): PendingCascade['purpose'] => (get().battle ? 'combat' : 'test');

function natureStep(get: Get, table: ReturnType<typeof natureDeMutationDe>, hero: Combatant, suite: SuiteDeCorruption, colonnes: ColonnesDeMutation | undefined, index: number, cat: Catalogue): BuiltCascadeStep | undefined {
  return etapeDeMutation(get, hero, {
    id: `mutation-nature-${hero.id}-${index}`,
    kind: 'mutationNature', actorId: hero.id, icon: 'navigation/mutation',
    label: t('step.dissolution'),
    table: { tableId: table.id },
    mutation: { heroId: hero.id, ...suite, ...(colonnes ? { colonnes } : {}) },
    stake: combatStakeRef('mutation-nature', undefined, cat),
  });
}

/** La spec de l'étape à table du Tableau de Corruption `tableId` pour le porteur `porteurId`, de genre `kind` : celle de
 *  la mutation d'un héros (`mutationTable`, sa charge `mutation`) comme celle de la mutation d'une variante d'espèce ou
 *  d'une option de création (`meta`, `creationEnCours.ts`, #6048), que leurs appliers lisent par la ligne tirée (`mutationOfRow`, `mutationSubTableFor`). */
function mutationTableSpec(
  kind: GenreDEtape, porteurId: string, tableId: string, mutation: PendingMutationStep | undefined, cat: Catalogue, meta?: TableSpec['meta'],
): TableSpec {
  return {
    id: `mutation-table-${tableId}-${porteurId}`,
    kind, actorId: porteurId, icon: 'navigation/mutation',
    label: stepDetail(t('step.mutation'), mutationTablePlayerLabel(tableId, cat)),
    table: { tableId },
    ...(mutation ? { mutation: { ...mutation, tableId } } : {}),
    ...(meta ? { meta } : {}),
    stake: combatStakeRef('mutation-tableau', undefined, cat),
  };
}

/** L'étape à table de `mutationTableSpec`, tirée une fois. */
export function mutationTableStep(
  kind: GenreDEtape, porteurId: string, tableId: string, mutation: PendingMutationStep | undefined, cat: Catalogue, meta?: TableSpec['meta'],
): BuiltCascadeStep | undefined {
  return tableStep(mutationTableSpec(kind, porteurId, tableId, mutation, cat, meta));
}

/** L'étape à table de la mutation du héros, par `etapeDeMutation` ; celui qui inverse ses Tests contre la mutation choisit entre
 *  le jet et ses chiffres inversés. DPG 34 l.337 */
function mutationTableDuHeros(get: Get, hero: Combatant, tableId: string, ctx: PendingMutationStep): BuiltCascadeStep | undefined {
  const { catalogue: cat } = get();
  const etape = mutationTableSpec('mutationTable', hero.id, tableId, ctx, cat);
  return !lanceDeuxFois(hero, 'mutation', cat) && inversionsPassives(hero, { menace: 'mutation' }, cat).length
    ? gardeDeDeuxJets(get, etape, hero.id, { inverse: true }) : etapeDeMutation(get, hero, etape);
}

/** L'étape à table de la Cible n° `ctx.cibles.length` que tire la mutation atteinte (`ctx.ligne`). EDOC 12 l.217, l.234 */
function cibleStep(get: Get, hero: Combatant, table: TableDeCibles, ctx: PendingMutationStep): BuiltCascadeStep | undefined {
  const { catalogue: cat } = get();
  return etapeDeMutation(get, hero, {
    id: `mutation-cible-${hero.id}-${ctx.cibles?.length ?? 0}`,
    kind: 'mutationCible', actorId: hero.id, icon: 'navigation/mutation',
    label: stepDetail(t('step.mutation'), dataLabel(libelleDeValeur(tablesDeCiblesSchema, table))),
    table: { tableId: table },
    mutation: ctx,
    stake: combatStakeRef('mutation-tableau', undefined, cat),
  });
}

/** La mutation `m` atteinte, ses `cibles` tirées : l'étape de sa Cible suivante, sinon son attache. EDOC 12 l.217, l.234 */
function suiteDeLaMutation(get: Get, set: Set, hero: Combatant, m: Mutation, ctx: PendingMutationStep, cibles: string[]): { insert: BuiltCascadeStep[] } | { applique: EntreeDuJournal[] } | undefined {
  const table = tablesDeCiblesDe(m)[cibles.length];
  if (table) {
    const suivante = cibleStep(get, hero, table, { ...ctx, cibles });
    return suivante ? { insert: [suivante] } : undefined;
  }
  const lines = finishMutation(get, set, hero, m, cibles, ctx.source);
  set({ ...touchActors(get()) });
  return { applique: lines };
}

/** Une étape à table de la mutation de `hero` : doublée par la garde quand il lance deux fois le dé de mutation
 *  (`lanceDeuxFois`), le héros choisissant le jet gardé. MSRC 17 l.307 */
function etapeDeMutation(get: Get, hero: Combatant, etape: TableSpec): BuiltCascadeStep | undefined {
  return lanceDeuxFois(hero, 'mutation', get().catalogue) ? gardeDeDeuxJets(get, etape, hero.id) : tableStep(etape);
}

/** Franchit-il ses Limites si une mutation de nature `kind` s'ajoute aux siennes ? LDB 19 l.87 */
function natureFranchitLesLimites(hero: Combatant, kind: string, cat: Catalogue): boolean {
  const { phys, ment, limitePhys, limiteMent } = limitesDeMutation(hero, cat);
  return phys + (kind === 'physique' ? 1 : 0) > limitePhys || ment + (kind === 'mentale' ? 1 : 0) > limiteMent;
}

/** Franchit-il ses Limites une fois la mutation `m` portée, sur une copie (ses `charMod` d'Endurance et de Force
 *  Mentale, lus en direct sur `mutations`, compris) ? LDB 19 l.87 */
function mutationFranchitLesLimites(hero: Combatant, m: Mutation, cat: Catalogue): boolean {
  return mutationLimitExceeded({ ...hero, mutations: [...(hero.mutations ?? []), m] }, cat);
}

/** Le jet gardé d'office : celui qui ne franchit pas les Limites quand l'autre les franchit, sinon `plusHaut`. LDB 19 l.87 */
function jetQuiEpargne(franchit: readonly [boolean, boolean], get: Get, etape: TableSpec, jets: DeuxJets): 0 | 1 {
  if (franchit[0] !== franchit[1]) return franchit[0] ? 1 : 0;
  return plusHaut(get, etape, jets);
}

/** Applique la MUTATION (l.82-91) : −BFM Points, d100 corps/esprit par espèce, tirage sur le
 *  Tableau de Corruption physique/mentale, effets dérivés, puis LIMITES (l.87) → damné. Rend le fait du débit, aucun
 *  s'il ne retire rien. L'alignement de la `suite` vise les deux tables ; `colonnes`, la table de chaque nature qu'elle
 *  désigne ; sa nature imposée ouvre la table de cette nature sans d100 corps ou esprit ; `imposee`, la
 *  mutation qui vient sans dé. EDOC 13 l.143, l.469 ; SYL 35 l.97 */
export function applyMutation(get: Get, set: Set, hero: Combatant, suite: SuiteDeCorruption = {}, colonnes?: ColonnesDeMutation, imposee?: Id<'mutation'>): EntreeDuJournal[] {
  const { catalogue: cat } = get();
  if (!recoitLaCorruption(hero, cat)) return [];
  const table = natureDeMutationDe(hero.species, cat);
  // LDB 19 l.76. Le débit est À L'ENTRÉE, avant la première étape : pendant la séquence des dés, un nouveau gain relit
  // `corruptionThresholdExceeded` sur la Corruption DÉJÀ débitée — sinon il rouvrirait un Test de seuil (et une 2ᵉ
  // mutation) que la séquence en cours exclut.
  const avant = hero.corruption ?? 0;
  hero.corruption = Math.max(0, avant - bonus(effectiveChar(hero, 'force-mentale', cat)));
  const debit = hero.corruption === avant ? [] : [entreeDeFait(hero, { genre: 'corruption', cible: hero.id, camp: campOf(hero), valeur: hero.corruption - avant, total: hero.corruption })];
  if (imposee) return [...debit, ...finishMutation(get, set, hero, mutationOfRow(imposee, undefined, cat), [], suite.source)];
  // Les dés de la mutation sont des étapes à TABLE CHAÎNÉES, poussées NON RÉSOLUES (#1426) : chaque
  // ligne tirée insère la suivante (appliers `mutationNature`/`mutationTable`), et AUCUNE mutation
  // n'est attachée avant que le DERNIER dé ne tombe (parité avec l'offre de Déviation). Ce qu'il
  // advient de chaque étape appartient au socle (`cascade.poserLeCurseur`) : fenêtre pour le siège
  // qui tient la victime, résolution d'office si nul siège ne la tient — l'option « Dés fixés » n'y
  // ajoute que la POSE. Les dés tombent au RANG de leur étape, jamais tous à l'appel.
  const nature = suite.natureDeLaMutation;
  pushStep(set, (index) => (nature ? mutationTableDuHeros(get, hero, mutationTableIdFor(nature, suite.align, cat), { heroId: hero.id, ...suite }) : natureStep(get, table, hero, suite, colonnes, index, cat)), mutationPurpose(get));
  return debit;
}

/** Le genre du dé de la mutation à l'entrée d'un Niveau de carrière. EDOC 13 l.143 */
export const MUTATION_DE_CARRIERE = 'mutationDeCarriere';

/** La mutation que déclare une carrière à l'entrée de chacun de ses Niveaux (`CareerData.mutationALEntreeDeNiveau`). */
export type MutationDEntreeDeNiveau = NonNullable<CareerData['mutationALEntreeDeNiveau']>;

/** Ouvre le dé de la mutation `m` que `hero` risque en atteignant le Niveau `niveau` de la carrière `carriere` :
 *  sa réussite ouvre la séquence de mutation (`applyMutation`). EDOC 13 l.143 */
export function ouvrirLaMutationDEntreeDeNiveau(get: Get, set: Set, hero: Combatant, carriere: string, niveau: number, m: MutationDEntreeDeNiveau): void {
  const label = t('cor.mutationDEntreeDeNiveau', { name: nomDe(hero), carriere: careerLabelFor({ career: carriere }, get().catalogue), niveau });
  pushStep(set, (index) => worldStep({
    id: `mutation-entree-${hero.id}-${index}`,
    kind: MUTATION_DE_CARRIERE,
    actorId: hero.id,
    label,
    icon: 'navigation/mutation',
    cible: m.chance,
    verdict: { reussite: t('seuil.survient'), echec: t('seuil.evite') },
    ...(m.colonnes ? { meta: { colonnes: { ...m.colonnes } } } : {}),
  }), mutationPurpose(get));
}

/** DÉNOUEMENT de la dernière étape à table (applier `mutationTable`) : attache de la
 *  mutation + effets dérivés, journal & révélation, puis LIMITES (l.87) → damné. Les Points sont
 *  déjà débités par `applyMutation` (l.76, « D'abord… »). */
function finishMutation(get: Get, set: Set, hero: Combatant, m: Mutation, cibles: readonly string[], cause: EffectSource | undefined): EntreeDuJournal[] {
  const { catalogue: cat } = get();
  const lines: Applique = [];
  attacherLaMutation(hero, m, cibles, lines, cat);
  emitCombatEvent('onMutation', { get, set, battle: get().battle, self: hero, sink: (entree) => lines.push(entree), triggerCtx: { cause } });

  // LDB 19 l.87-89 ; ADE3 70 l.47
  const bete = possessionEnJeu(get(), hero.id);
  if (mutationLimitExceeded(hero, cat) && (bete || placeDuHeros(get(), hero.id))) {
    hero.damned = true;
    sortirDeLaRencontre(hero, 'damnation', null, lines, cat);
    if (bete) lines.push(...detruireLaPossession(get, set, bete.uid, { libelle: t('ecran.presence.damnation') }));
  }
  if (tenuParUnHumain(get(), hero.id))
    pushReveal(get, set, { kind: 'mutation', title: t('cor.revealTitle', { label: m.label }), dice: m.roll, lines: [...lines], subjectId: hero.id });
  checkPartyWiped(get, set); // damnation du dernier héros hors combat → défaite (no-op en combat)
  return lines;
}

/** Résolution du choix « Je te renie ! » : `renier` perd le point que la fenêtre a lu ; sinon la mutation
 *  s'applique. LDB 17 l.67 ; CRB 116 l.35 */
export function resolveRenounce(get: Get, set: Set, renounce: boolean): void {
  const pr = get().pendingRenounce;
  if (!pr) return;
  set({ pendingRenounce: null });
  const hero = corruptionTarget(get(), pr.heroId, get().catalogue);
  if (!hero) { releaseCorruptionSlot(get, set); return; }
  const lines: EntreeDuJournal[] = [];
  if (renounce) {
    const fait = perdreUnPointDeResilience(hero);
    if (fait) lines.push(entreeDeFait(hero, fait, { libelle: t('cor.renounceTitle') }));
    pushReveal(get, set, { kind: 'mutation', title: t('cor.renounceTitle'), lines: [], subjectId: hero.id }, { faits: fait ? [fait] : [] });
  } else {
    lines.push(...applyMutation(get, set, hero, suiteDe(pr), undefined, pr.mutation));
  }
  set({ ...touchActors(get()) });
  journaliser(get, set, lines, 'information', { actorId: hero.id });
  releaseCorruptionSlot(get, set);
}

/**
 * REND le slot `pendingCorruption` au Test de SEUIL SUIVANT en attente (`corruptionQueue`, LDB 19 l.70).
 * Appelé à CHAQUE sortie des deux résolutions qui libèrent une fenêtre de Corruption
 * (`resolveCorruptionPending`, `resolveRenounce`) et au coup évité (`laisserTomberLesCorruptions`) — jamais ailleurs : c'est la seule couture où la file
 * avance. Ne prend le slot que s'il est LIBRE et qu'aucun « Je te renie ! » n'attend une décision (deux
 * fenêtres de Corruption ouvertes en même temps se recouvriraient).
 */
export function releaseCorruptionSlot(get: Get, set: Set): void {
  const s = get();
  if (!s.corruptionQueue.length || s.pendingCorruption || s.pendingRenounce) return;
  const prochain = s.corruptionQueue.findIndex(({ heroId }) => {
    const acteur = porteurParId(s, heroId);
    return acteur !== undefined && recoitLaCorruption(acteur, s.catalogue);
  });
  if (prochain === -1) {
    set({ corruptionQueue: [] });
    return;
  }
  set({ pendingCorruption: s.corruptionQueue[prochain], corruptionQueue: s.corruptionQueue.slice(prochain + 1) });
}

/**
 * DÉNOUEMENT d'une fenêtre de Corruption ACQUITTÉE (`pendingCorruption` déjà retiré du slot par
 * l'appelant) — Test d'EXPOSITION (Points selon niveau + DR, puis seuil) OU Test du SEUIL
 * (kind 'seuil', LDB 19 l.70) : succès = Corruption contenue « pour cette fois » ; échec =
 * « Je te renie ! » (Résilience) ou mutation. Vit ICI, avec `gainCorruption`/`applyMutation` dont il
 * est la suite — le store ne fait que déléguer et rendre le slot au suivant.
 */
export function resolveCorruptionPending(get: Get, set: Set, pc: PendingCorruption): void {
  const hero = porteurParId(get(), pc.heroId);
  if (!hero || !recoitLaCorruption(hero, get().catalogue) || pc.roll == null) return;
  if (pc.kind === 'seuil') {
    const renier = !!depenseOfferteDe('resilience', 'je-te-renie', get().catalogue);
    if (!pc.success && renier && valeurDeLaReserve(hero, 'perteDeResilience') > 0) {
      set({ pendingRenounce: { heroId: hero.id, testRoll: pc.roll, testTarget: pc.target ?? 0, ...suiteDe(pc), ...(pc.mutation && { mutation: pc.mutation }) } });
    } else if (!pc.success) {
      for (const l of applyMutation(get, set, hero, suiteDe(pc), undefined, pc.mutation)) get().ecrireAuJournal(l);
    }
    set({ ...touchActors(get()) });
    return;
  }
  for (const l of denouementDExposition(get, set, hero, gainDeLExposition(pc, get().catalogue), suiteDe(pc), pc.mutation)) get().ecrireAuJournal(l);
  set({ ...touchActors(get()) });
}

/** Cible désignée (`porteurParId`) et éligible ou, sans désignation, premier membre éligible du groupe engagé (`groupeEnJeu`),
 *  `outOfRencontre` lu sur la file (`inBattleId`). #4860 */
export function corruptionTarget(s: Jeu, heroId: string | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): Combatant | undefined {
  if (heroId) {
    const actor = porteurParId(s, heroId);
    return actor && recoitLaCorruption(actor, cat) ? actor : undefined;
  }
  return groupeEnJeu(s).find((c) => !(inBattleId(s.battle, c.id) ?? c).outOfRencontre && recoitLaCorruption(c, cat));
}

/** Le choix de « Je te renie ! » (`CorpsDesChoix`, LDB 17 l.67) : `resolveRenounce`. */
export function choixDeCorruption(get: Get, set: Set): Pick<CorpsDesChoix, 'renier'> {
  return { renier: { renier: (renier) => resolveRenounce(get, set, renier) } };
}

/** Le réglage de l'exposition à une Influence corruptrice (`CorpsDesReglages`) : en EXPOSITION seulement, jamais quand la
 *  source impose la nature. LDB 19 l.29, l.70 */
export function reglagesDeCorruption(get: Get, set: Set): Pick<CorpsDesReglages, 'corruption'> {
  return {
    corruption: {
      nature: (nature) => {
        const pc = get().pendingCorruption;
        if (!pc || pc.kind === 'seuil' || pc.natureFixee) return;
        set({ pendingCorruption: { ...pc, ...testDExposition(nature, pc.difficulteFixee, get().catalogue) } });
      },
    },
  };
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['mutationNature', 'mutationTable', 'mutationCible', MUTATION_DE_CARRIERE, PARADE_DE_LA_CORRUPTION] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** ÉTAPE 1 : la LIGNE tirée (`result.id`, l'autorité — jamais un re-lookup sur le dé) donne la nature,
     *  qui désigne la table de Corruption → l'étape 2 est INSÉRÉE juste après. */
    mutationNature: (get, _set, step, hero) => {
      const { catalogue: cat } = get();
      const ctx = step.mutation;
      const rolled = step.table?.result;
      if (!ctx || !rolled || !hero || !recoitLaCorruption(hero, cat)) return;
      const kind = rolled.id as 'physique' | 'mentale';
      const align = ctx.colonnes?.[kind] ?? ctx.align;
      const suivante = mutationTableDuHeros(get, hero, mutationTableIdFor(kind, align, cat), ctx);
      return suivante ? { insert: [suivante] } : undefined;
    },
    /** ÉTAPES 2 et N : la LIGNE tirée (`result.id`) EST la mutation. Ligne à SOUS-TABLE → une étape de plus
     *  est INSÉRÉE (descente pilotée niveau par niveau) ; sinon la mutation est appliquée. */
    mutationTable: (get, set, step, hero) => {
      const { catalogue: cat } = get();
      const ctx = step.mutation;
      const rolled = step.table?.result;
      if (!ctx?.tableId || !rolled || !hero || !recoitLaCorruption(hero, cat)) return;
      const m = mutationOfRow(rolled.id, rolled.roll, cat);
      const sub = mutationSubTableFor(ctx.tableId, m, cat);
      if (sub) {
        const suivante = mutationTableDuHeros(get, hero, sub, ctx);
        return suivante ? { insert: [suivante] } : undefined;
      }
      return suiteDeLaMutation(get, set, hero, m, { ...ctx, ligne: { id: rolled.id, roll: rolled.roll } }, []);
    },
    /** ÉTAPE de CIBLE : la LIGNE tirée (`result.id`) est la Cible d'un Trait que la mutation atteinte octroie ; la
     *  suivante est INSÉRÉE, ou la mutation attachée. EDOC 12 l.217, l.234 */
    mutationCible: (get, set, step, hero) => {
      const { catalogue: cat } = get();
      const ctx = step.mutation;
      const rolled = step.table?.result;
      if (!ctx?.ligne || !rolled || !hero || !recoitLaCorruption(hero, cat)) return;
      return suiteDeLaMutation(get, set, hero, mutationOfRow(ctx.ligne.id, ctx.ligne.roll, cat), ctx, [...(ctx.cibles ?? []), rolled.id]);
    },
    /** Le verdict d'une parade : réussie, le gain est écarté ; ratée, il est reçu, ses DR d'échec en plus quand elle s'aggrave.
     *  HEPG 48 l.33 */
    [PARADE_DE_LA_CORRUPTION]: (get, set, step, hero) => {
      const pare = step.meta?.gainPare;
      if (!pare || !hero || !estJete(step.result)) return;
      if (step.result.success) return { applique: [entreeDeFait(hero, { genre: 'corruption', cible: hero.id, camp: campOf(hero), valeur: 0, contre: 'protection' })] };
      return { applique: recevoirLaCorruption(get, set, hero, pare.n + (pare.aggravee ? Math.max(0, -step.result.sl) : 0), suiteDe(pare), pare.mutation) };
    },
    /** Le dé de la mutation à l'entrée d'un Niveau : sa réussite ouvre la séquence de mutation. EDOC 13 l.143 */
    [MUTATION_DE_CARRIERE]: (get, set, step, hero) => {
      if (!step.result?.success || !hero) return {};
      const colonnes = step.meta?.colonnes;
      return { applique: applyMutation(get, set, hero, {}, colonnes) };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  politiquesDeGarde: {
    /** La nature dont une mutation ne franchit pas les Limites. MSRC 17 l.307 ; LDB 19 l.87 */
    mutationNature: (get, etape, jets) => {
      const { catalogue: cat } = get();
      const hero = etape.mutation && porteurParId(get(), etape.mutation.heroId);
      if (!hero) return plusHaut(get, etape, jets);
      return jetQuiEpargne([natureFranchitLesLimites(hero, jets[0].id, cat), natureFranchitLesLimites(hero, jets[1].id, cat)], get, etape, jets);
    },
    /** La mutation dont l'attache ne franchit pas les Limites ; un jet qui renvoie à une sous-table : `plusHaut`.
     *  MSRC 17 l.307 ; LDB 19 l.87 */
    mutationTable: (get, etape, jets) => {
      const { catalogue: cat } = get();
      const hero = etape.mutation && porteurParId(get(), etape.mutation.heroId);
      const tableId = etape.table.tableId;
      const ms = jets.map((j) => mutationOfRow(j.id, j.roll, cat));
      if (!hero || ms.some((m) => mutationSubTableFor(tableId, m, cat))) return plusHaut(get, etape, jets);
      return jetQuiEpargne([mutationFranchitLesLimites(hero, ms[0], cat), mutationFranchitLesLimites(hero, ms[1], cat)], get, etape, jets);
    },
  } satisfies PartDeTable<'politiquesDeGarde', readonly ['mutationNature', 'mutationTable']>,
  famillesTirables: [
    tablesDeNature,
    tablesDeMutation,
    tablesDeCibles,
  ],
} satisfies FragmentDeTables;

/** Les clôtures de la Corruption (`CloturesDuJet`) : `jetValider` les joue, tant que le flux les ouvre. */
export function cloturesDeCorruption(get: Get, set: Set) {
  return {
    /** Acquitte l'exposition (Points selon niveau + DR, puis seuil) OU le Test du SEUIL
     *  (kind 'seuil', LDB 19 l.70) : dénouement chez `corruptionFlow`, puis le slot LIBÉRÉ revient au
     *  seuil suivant en attente (`corruptionQueue`) — la fenêtre suivante s'ouvre, aucun Test ne se
     *  résout en silence faute de place. */
    corruption: () => {
      const pc = get().pendingCorruption;
      if (!pc) return;
      set({ pendingCorruption: null });
      resolveCorruptionPending(get, set, pc);
      releaseCorruptionSlot(get, set);
    },
  } satisfies Partial<CloturesDuJet>;
}
