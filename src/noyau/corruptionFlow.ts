/**
 * Corruption & mutations — flux store (LDB 19, moteur pur : engine/corruption).
 *
 *  - `gainCorruption` : ajoute des Points, puis applique le SEUIL (l.70) — au-delà
 *    de BFM+BE (+ niveau d'Âme pure, LDB 10), Test de la fiche `corrompu` à l'étape `seuilDeCorruption` (auto-résolu +
 *    révélation pour les PNJ seuls) ; échec → MUTATION (−BFM Points, d100
 *    corps/esprit par espèce, tirage sur le Tableau physique/mentale) ; puis LIMITES (l.86)
 *    → damné, il quitte le groupe (`emporterLesSortants`), la bête son propriétaire.
 *  - Les Tests d'Exposition et de seuil se jouent en bandes de la cascade (`combatEndBands`) : ceux d'un même
 *    moment, hors d'un combat en cours, tiennent en une fenêtre, une rangée par personnage (`jouerLaBande`).
 *  - « Je te renie ! » (LDB 17 l.67) : un HÉROS avec de la Résilience peut REFUSER la mutation
 *    (1 Point de Résilience ; « comme vous ne mutez pas, vous ne perdez aucun Point de
 *    Corruption ») → étape de choix `renierLaMutation`, la mutation est suspendue.
 *  - Sombre Pacte (l.17) : +1 Point volontaire pour RELANCER un Test — branché dans les
 *    modales de jet (ChanceButtons).
 *  - Effets d'éditeur : `corruptionExposure` joue l'op `corruptionExposure` (`crochetsDeCorruption`) ; gain direct
 *    via l'Effet générique `ops` (op `corruption` + champ `align` optionnel).
 */
import { effetsAgissants } from '../engine/suspension';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { Combatant, Difficulty, EffectSource } from '../engine/types';
import { zoneCovers, zonesEnJeu } from './monde/zones';
import { bonusDe } from '../engine/characteristics';
import { attacherLaMutation } from '../engine/items/usure';
import { sortirDeLaRencontre } from '../engine/conditions';
import {
  corruptionThresholdExceeded,
  corruptionEaseSteps,
  corruptionGain,
  paradeDeLaCorruption,
  easeExposure,
  issuesDExposition,
  recoitLaCorruption,
  mutationLimitExceeded,
  limitesDeMutation,
  mutationTableIdFor,
  tablesDeCiblesDe,
  type Mutation,
  type ExposureLevel,
  type IssueDExposition,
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
import { mutationById, natureDeMutationDe } from '../data/schemas/catalogue/mutations';
import { TABLES_DE_CIBLES } from '../data/schemas/catalogue/obsessions';
import { mutationKindSchema, tablesDAttacheSchema, type TableDAttache } from '../data/schemas/grammaire/valeurs/enums';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { careerLabelFor, libelleDeSpecSource, refLabel } from '../data/schemas/catalogue/libelles';
import { libelleDeValeur } from '../data/schemas/grammaire/meta';
import { dataLabel } from '../data/schemas/dataLabel';
import { deDeLaTableTiree, findTableEntry } from '../engine/tables';
import { accueilDuMonde, etapesDeLaFenetre } from './sequenceOuverte';
import { pushStep } from './cascade';
import { type TableStepDef } from './tableDEtape';
import { memoParIdentite } from '../lib/memoParIdentite';
import { touchActors } from './combatOrParty';
import { acteursEnJeu, autresDuLien, groupeEnJeu, inBattleId, porteurParId, possessionEnJeu } from './monde/combatants';
import { placeDuHeros } from './compagnies';
import { detruireLaPossession } from './possessionsFlow';
import type { BatchParticipant, CascadeStep, PendingCascade } from './pendings/cascade';
import type { ColonnesDeMutation, PendingMutationStep } from './pendings/incident';
import type { CorruptionDue } from './pendings/critique';
import { estJete } from '../engine/tests';
import { applyOps } from '../engine/ops';
import type { OpsCtx, SourceDExposition } from '../engine/ops/contexte';
import { partageLaCorruption } from '../engine/possession';
import { type Applique, type FaitApplique, type FaitDeCorruption, type FaitDeReserve, entreeDeFait } from '../engine/faits';
import { campOf } from '../engine/relations';
import { nomDe } from '../engine/nom';
import { pushReveal } from './effets/journal';
import { emitCombatEvent } from './combatEvents';
import { libelleDeLEntite } from './codex/mots/noms';
import { jouerLeGainDeCorruption } from './declenchement';
import { checkPartyWiped } from './partyWipe';
import { bandeDeFinDeCombat, bandesReunies, combatEndBands, combatEndRowMeta } from './combatEndBands';
import { journaliser } from './combatLog';
import { tenuParUnHumain } from './sieges';
import { inversionsPassives } from '../engine/reverseToken';
import { choiceStep, jouerLaSequence, monoStep } from './rollSeam';
import { gardeDeDeuxJets, plusHaut, tableStep, type DeuxJets, type TableSpec } from './etapesATable';
import { surfaceDesEtapes, surfaceRow } from './surfaceDesJets';
import { stepDetail, stepPrecision } from './libellesDeJet';
import { worldStep } from './etapesSansTest';
import { lanceDeuxFois } from '../engine/combatFeatures/dispatch';
import type { CareerData } from '../data';
import { type BuiltCascadeStep } from './stepBrand';
import { t } from '../i18n';
import type { NatureDInfluence } from '../data/schemas/grammaire/valeurs/enums';
import { hashSeed } from '../engine/dice';
import { mutationsDuPlan } from '../engine/gages';
import { testDeRegle, type TestNomme } from '../engine/reglesChiffrees';
import type { FragmentDeTables, GenreDEtape, PartDeTable } from './tablesPosees';
import { debiterLaChance } from './reserveCommune';
import { valeurDeLaReserve, varierLIndice } from '../engine/talentEffects';
import { entreeDeJalon, type EntreeDuJournal } from '../engine/journal';
import { garanti } from '../lib/garanti';
import { locationLabel } from '../engine/types';
import { localisationTiree } from './tablesDeLocalisation';

/** Le Test d'EXPOSITION de nature `nature` : la fiche `influences-corruptrices` (LDB 19 l.29), à la Difficulté
 *  `difficulty` quand la source en imprime une (ZI 44 l.57). SEULE construction du Test, pour tout producteur
 *  (scène, interlude, fin de combat, op `corruptionExposure`). */
export function testDExposition(nature: NatureDInfluence, difficulty: Difficulty | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): { nature: NatureDInfluence; test: TestNomme } {
  const test = testDeRegle('influences-corruptrices', nature, cat);
  return { nature, test: difficulty ? { ...test, difficulty } : test };
}

/** Ce qu'une étape de Corruption garde de sa source (`CascadeStepMeta.corruption`), sans clé vide. */
const chargeDe = ({ align, natureDeLaMutation, source, auteurId, surEchec, mutation, origine }: CorruptionDue): CorruptionDue => ({
  ...suiteDe({ align, natureDeLaMutation, source, auteurId }), ...(surEchec === undefined ? {} : { surEchec }), ...(mutation && { mutation }), ...(origine === undefined ? {} : { origine }),
});

/** Ce que la charge d'une étape dit de la mutation (`SuiteDeCorruption`). */
const suiteDe = ({ align, natureDeLaMutation, source, auteurId }: SuiteDeCorruption): SuiteDeCorruption =>
  ({ ...(align ? { align } : {}), ...(natureDeLaMutation ? { natureDeLaMutation } : {}), ...(source ? { source } : {}), ...(auteurId ? { auteurId } : {}) });

/** L'accueil de ce qu'un Corrompu tenu par un joueur doit jouer : la séquence en cours, jamais celle d'un pilote sans contexte (`'test'`), qui la
 *  jouerait d'office. LDB 19 l.70 */
const accueilDuCorrompu = (s: Pick<Jeu, 'pendingCascade' | 'battle'>): PendingCascade['purpose'] => {
  const accueil = accueilDuMonde(s);
  return accueil === 'test' && s.pendingCascade?.purpose !== 'test' ? (s.battle ? 'combat' : 'sequence') : accueil;
};

/** Joue le Test `etape`, en bande : qu'aucun siège n'attende, il tombe sur place ; sinon il rejoint la séquence en cours, à défaut ouvre la
 *  sienne. Hors d'un combat qui se joue, sa fin comprise, il rejoint la bande de la même entrée de règle dont aucun dé n'est tombé : les Tests
 *  d'un même moment tiennent en une fenêtre. Rend `true` s'il attend ; joué sur place, ce qui l'amène (`sortie`) se verse d'abord au journal. LDB 19 l.29, l.70 ; MyEdO/game#7875 */
function jouerLaBande(get: Get, set: Set, etape: BuiltCascadeStep | undefined, sortie: Applique): boolean {
  if (!etape) return false;
  const [bande] = combatEndBands([etape]), { battle, pendingCascade } = get(), auCombat = battle && !battle.over && !pendingCascade?.combatEndBoundary;
  if (surfaceDesEtapes(get, [etape]) === 'I') {
    journaliser(get, set, sortie.splice(0), 'information', { actorId: bande.participants?.[0].id });
    const participants = bande.participants?.map((r) => surfaceRow(get, r.id, r, bande));
    jouerLaSequence(get, set, { title: garanti(bande.label, bande.id, 'titre de la bande'), icon: bande.icon, purpose: accueilDuCorrompu(get()), steps: [{ ...bande, participants }] });
    return false;
  }
  pushStep(set, (index) => ({ ...bande, id: `${bande.id}-${index}`, survitAuCombat: true, attendLaFin: true }), accueilDuCorrompu, auCombat ? {} : { joindre: bandesReunies });
  return true;
}

/**
 * LES CROCHETS DE CORRUPTION d'`applyOps` (`OpsCtx.onCorruption`, `OpsCtx.onCorruptionExposure`, `OpsCtx.onMutationAuChoix`) — SOURCE UNIQUE,
 * installée aux portes qui tiennent l'état (`effets/ops.applyLeafOps`, `effets/ops.ctxRepris`, le contexte
 * des effets déclenchés, les `applyOps` directs d'ops d'auteur). La cible arrive en argument, jamais capturée.
 *
 * L'exposition d'un porteur éligible ouvre son étape, qui tombe sur place sans siège qui l'attende.
 * L'exposition d'un maître ou de sa bête liée s'ouvre aussi chez l'autre (`liesParLaCorruption`), au niveau de la source ;
 * chacun n'a que son propre abri (`exposerSousAbri`).
 * LDB 19 l.29 ; LDB 19 l.70 ; ADE3 70 l.45
 */
export function crochetsDeCorruption(get: Get, set: Set): Required<Pick<OpsCtx, 'onCorruption' | 'onCorruptionExposure' | 'onMutationAuChoix'>> {
  return {
    onCorruption: (cible, n, suite, sortie) => { gainCorruption(get, set, cible, n, suite, undefined, sortie); },
    onCorruptionExposure: (...exposition) => exposer(get, set, exposition),
    onMutationAuChoix: (cible, ids) => offrirLaMutation(get, set, cible, ids),
  };
}

type Exposition = Parameters<NonNullable<OpsCtx['onCorruptionExposure']>>;

/** L'Exposition de la cible à la source, et celle de ses liés (`liesParLaCorruption`), chacune à son Test. */
function exposer(get: Get, set: Set, [cible, source, nature, difficulty, sortie]: Exposition): void {
  const { catalogue: cat } = get();
  if (!recoitLaCorruption(cible, cat, source.sort !== undefined)) return;
  const origine = source.origine ?? (source.entite && libelleDeLEntite(source.entite, cat));
  const lies = liesParLaCorruption(get(), cible);
  const sort = entreeDe('spells', source.sort, cat);
  const domaine = sort && domaineDuLancement(cible, sort, cat);
  const dus = lies.length ? new Set(testsDusParLesLies(get, set, cible, lies, source)) : new Set([cible.id]);
  for (const c of [cible, ...lies]) if (dus.has(c.id)) exposerSousAbri(get, set, c, { ...source, origine, auteurId: source.auteurId && source.auteurId !== c.id ? source.auteurId : undefined }, nature, difficulty, c.id === cible.id ? domaine : undefined, sortie);
}

/** Le genre de l'étape où l'on résiste à une Influence corruptrice, une rangée par exposé. LDB 19 l.29 */
const EXPOSITION_A_LA_CORRUPTION = 'expositionALaCorruption';

/** L'étape du Test d'Exposition de `c` à `due`, que `combatEndBands` réunit à celles de la même entrée de règle. LDB 19 l.29 */
export function etapeDExposition(c: Combatant, due: ExpositionDue, nature: NatureDInfluence, difficulty: Difficulty | undefined, domaine: string | undefined, cat: Catalogue): BuiltCascadeStep | undefined {
  const { niveau } = due, corruption = chargeDe(due);
  const degre = libelleDeSpecSource('exposureLevels', niveau, cat), { test } = testDExposition(nature, difficulty, cat);
  const gainEchec = corruptionGain(niveau, false, 0, cat, due.surEchec);
  return monoStep({
    id: `${EXPOSITION_A_LA_CORRUPTION}-${c.id}`, kind: EXPOSITION_A_LA_CORRUPTION, actor: c, icon: 'navigation/mutation',
    difficulty: test.difficulty,
    ligne: { test: { skill: test.skill }, combat: { kind: 'test' } },
    label: stepPrecision(t('step.expoCorruption'), dataLabel(degre)), meta: { niveau, ...(Object.keys(corruption).length ? { corruption } : {}) },
    stake: combatStakeRef('exposition-a-la-corruption', { values: { gainEchec } }, cat),
    menace: 'corruption', ...(domaine === undefined ? {} : { domaine }),
  }, cat);
}

/** Ce que la fenêtre d'Exposition en cours met en jeu, avant tout dé : ce qui expose tous ses exposés, et les Points que coûte chaque
 *  issue. LDB 19 l.29-58 */
export function expositionEnJeu(s: Jeu & Partial<CatalogueDeLaPartie>): { origine: string | null; issues: IssueDExposition[] } | null {
  const bande = s.pendingCascade?.participants[s.pendingCascade.cursor], [premier] = bande?.participants ?? [];
  if (bande?.kind !== EXPOSITION_A_LA_CORRUPTION || !premier || bande.participants!.some((r) => r.result)) return null;
  const { niveau, corruption } = combatEndRowMeta(bande, premier);
  return niveau ? { origine: bande.meta?.corruption?.origine ?? null, issues: issuesDExposition(niveau as ExposureLevel, catalogueDu(s), corruption?.surEchec) } : null;
}

/** Le genre de l'étape où un Corrompu contient sa Corruption, une rangée par Corrompu. LDB 19 l.70 */
const SEUIL_DE_CORRUPTION = 'seuilDeCorruption';

/** L'étape du Test du seuil de `c`, qui garde ce que la source `due` dit de la mutation ; le talent Résistance (Menace) y résiste à la
 *  Mutation. LDB 19 l.70 ; LDB 10 l.1012-1016 */
function etapeDuSeuil(c: Combatant, due: CorruptionDue, cat: Catalogue): BuiltCascadeStep | undefined {
  const test = testDeRegle('corrompu', 'contenir', cat), corruption = chargeDe(due);
  return monoStep({
    id: `${SEUIL_DE_CORRUPTION}-${c.id}`, kind: SEUIL_DE_CORRUPTION, actor: c, icon: 'navigation/mutation',
    difficulty: test.difficulty,
    ligne: { test: { skill: test.skill }, combat: { kind: 'test' } },
    label: t('step.seuilDeCorruption'), ...(Object.keys(corruption).length ? { meta: { corruption } } : {}),
    stake: combatStakeRef('corruption-seuil', undefined, cat),
    menace: 'mutation',
  }, cat);
}

/** Les Expositions que `s` doit encore, dé tombé ou non : leur porteur, leur niveau, ce qu'un échec y ajoute. LDB 19 l.29 */
export function expositionsDues(s: Pick<Jeu, 'pendingCascade' | 'suspendedCascades'>): { heroId: string; niveau: ExposureLevel; surEchec?: number }[] {
  const etapes = [...[s.pendingCascade, ...s.suspendedCascades].flatMap((p) => p?.participants ?? []), ...etapesDeLaFenetre()];
  return etapes.flatMap((e) => (e.kind !== EXPOSITION_A_LA_CORRUPTION || e.committed ? [] : (e.participants ?? []).flatMap((r) => {
    const { niveau, corruption } = combatEndRowMeta(e, r);
    return niveau ? [{ heroId: r.id, niveau: niveau as ExposureLevel, ...(corruption?.surEchec === undefined ? {} : { surEchec: corruption.surEchec }) }] : [];
  })));
}

/** `s` n'attend-elle que des Expositions dont aucun dé n'est tombé ? Une autre du même moment s'y joint (`jouerLaBande`). MyEdO/game#7875 */
export function nAttendQueDesExpositions(s: Pick<Jeu, 'pendingCascade' | 'suspendedCascades'>): boolean {
  const { pendingCascade: p } = s;
  return !!p && !s.suspendedCascades.length && p.participants.slice(p.cursor).every((e) => e.kind === EXPOSITION_A_LA_CORRUPTION && !e.participants?.some((r) => r.result));
}

/** Ce qu'une source d'Exposition coûte à qui la subit : son niveau, les Points en plus d'un échec, la mutation qu'impose le seuil, sa Puissance, son nom, son auteur. */
type ExpositionDue = Pick<SourceDExposition, 'niveau' | 'surEchec' | 'mutation' | 'align' | 'origine'> & Pick<SuiteDeCorruption, 'auteurId'>;

/** L'Exposition de `c` au niveau de la source, que son abri atténue (`corruptionEaseSteps`) : son Test, ou le fait
 *  de sa protection quand l'abri l'annule. VDM 33 l.39 */
function exposerSousAbri(get: Get, set: Set, c: Combatant, { niveau: impose, ...due }: ExpositionDue, nature: NatureDInfluence, difficulty: Difficulty | undefined, domaine: string | undefined, sortie: Applique): void {
  const niveau = easeExposure(impose, corruptionEaseSteps(c, get().catalogue));
  if (niveau) ouvrirLExposition(get, set, c, { ...due, niveau }, nature, difficulty, domaine, sortie);
  else sortie.push(entreeDeFait(c, { genre: 'corruption', cible: c.id, camp: campOf(c), valeur: 0, contre: 'protection' }));
}

/** Joue le Test d'Exposition de `cible` à `due`, et dit son ouverture s'il attend son joueur. LDB 19 l.29 */
function ouvrirLExposition(get: Get, set: Set, cible: Combatant, due: ExpositionDue, nature: NatureDInfluence, difficulty: Difficulty | undefined, domaine: string | undefined, sortie: Applique): void {
  if (!jouerLaBande(get, set, etapeDExposition(cible, due, nature, difficulty, domaine, get().catalogue), sortie)) return;
  sortie.push(entreeDeJalon({ flux: 'corruption', moment: 'ouverture', porteur: { id: cible.id, nom: nomDe(cible) }, test: 'exposition', niveau: due.niveau, ...(due.origine === undefined ? {} : { origine: due.origine }) }));
}

/** Ceux qu'une Exposition de `c` expose aussi, vivants et qui reçoivent la Corruption : le propriétaire de la bête liée
 *  `c`, ou les bêtes liées du héros `c` (`partageLaCorruption`), en combat comme hors combat, où qu'elles soient (distance
 *  maison). Jamais les autres bêtes d'un même maître. ADE3 70 l.45 */
export function liesParLaCorruption(s: Jeu & Partial<CatalogueDeLaPartie>, c: Combatant): Combatant[] {
  const cat = catalogueDu(s);
  return autresDuLien(s, c, (p) => partageLaCorruption(p, cat)).filter((lie) => recoitLaCorruption(lie, cat));
}

/** Compte l'Exposition de `cible` à `source` et rend les ids, parmi elle et ses `lies`, qui lui doivent un Test : à une même
 *  source au même instant (Round en combat, minute sinon), chacun en joue autant que l'a subie le plus exposé de son
 *  lien. ADE3 70 l.45 */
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
 *  (`gainCorruption`). Partagé par la bande (applier `expositionALaCorruption`) et le Test sans siège. LDB 19 l.35 ;
 *  LDB 19 l.48 ; LDB 19 l.58 */
function denouementDExposition(get: Get, set: Set, hero: Combatant, gain: number, suite: SuiteDeCorruption = {}, mutation?: Id<'mutation'>): EntreeDuJournal[] {
  if (gain <= 0) return [];
  return gainCorruption(get, set, hero, gain, suite, mutation);
}

/** Les Points que doit la rangée jetée `row` de la bande d'Exposition `band` (`corruptionGain`, selon
 *  son Degré, son DR et sa source) ; 0 sans Degré ni dé. LDB 19 l.35 ; LDB 19 l.48 ; LDB 19 l.58 */
function gainDeLaRangeeDExposition(band: CascadeStep, row: BatchParticipant, cat: Catalogue): number {
  const { niveau, corruption } = combatEndRowMeta(band, row);
  return niveau && row.result ? corruptionGain(niveau as ExposureLevel, row.result.success, Math.max(0, row.result.sl), cat, corruption?.surEchec) : 0;
}

/** Les faits que prévoit la rangée `row` de la bande `band`, jetée et non validée (#4574) : l'Exposition à la Corruption,
 *  le fait de son gain (`faitDuGainDeCorruption`). Ce que le Test du seuil d'un porteur qu'aucun siège ne tient décide
 *  à la validation (`gainCorruption`, LDB 19 l.70) n'en est pas : un dé le tire. */
export function faitsPrevusDeLaRangee(s: Jeu & Partial<CatalogueDeLaPartie>, band: CascadeStep, row: BatchParticipant): FaitApplique[] {
  const hero = porteurParId(s, row.id);
  if (band.kind !== EXPOSITION_A_LA_CORRUPTION || !hero || !row.result) return [];
  const gain = gainDeLaRangeeDExposition(band, row, catalogueDu(s));
  const fait = gain > 0 ? faitDuGainDeCorruption(s, hero, gain, catalogueDu(s)) : null;
  return fait ? [fait] : [];
}

/** Le fait du gain de `n` Points de Corruption par `hero` sur l'état `s`, sans rien appliquer : aucun pour qui ne la
 *  reçoit pas (LDB 19 l.29, l.70), écarté sous la protection d'une Zone `noCorruption` (LDB 48 l.391), sinon `n` Points
 *  et le total qu'ils portent. La position se lit sur la file de combat, après le report compris (#4860). Lu par
 *  `gainCorruption` et par la fenêtre qui le prévoit. */
export function faitDuGainDeCorruption(s: Pick<Jeu, 'battle' | 'scene'>, hero: Combatant, n: number, cat: Catalogue = catalogueDuProcessus()): FaitDeCorruption | null {
  if (!recoitLaCorruption(hero, cat)) return null;
  const corps = inBattleId(s.battle, hero.id) ?? hero;
  if (n > 0 && zonesEnJeu(s, cat).some((z) => z.noCorruption && zoneCovers(z, { ...hero, pos: corps.pos ?? hero.pos, altitude: corps.altitude }, s.scene, cat))) {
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
export function gainCorruption(get: Get, set: Set, hero: Combatant, n: number, suite: SuiteDeCorruption = {}, mutation?: Id<'mutation'>, sortie: Applique = []): Applique {
  const { catalogue: cat } = get();
  const fait = faitDuGainDeCorruption(get(), hero, n, cat);
  const parade = fait && !('contre' in fait) && n > 0 ? paradeDeLaCorruption(hero, suite.align, cat) : undefined;
  if (!parade) return recevoirLaCorruption(get, set, hero, n, suite, mutation, sortie);
  const { skill, difficulty, aggravee } = parade;
  pushStep(set, (index) => monoStep({
    id: `${PARADE_DE_LA_CORRUPTION}-${hero.id}-${index}`, kind: PARADE_DE_LA_CORRUPTION, actor: hero, icon: 'navigation/mutation',
    difficulty, ligne: { test: { skill } }, label: t('step.paradeDeLaCorruption'),
    stake: combatStakeRef(aggravee ? 'combat-parade-de-corruption-aggravee' : 'combat-parade-de-corruption', { values: { gain: n } }, cat),
    meta: { gainPare: { n, ...suite, ...(mutation && { mutation }), ...(aggravee ? { aggravee } : {}) } },
  }, cat), mutationPurpose(get));
  return sortie;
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
 *  journal, ou un par point pris sur ceux que l'effet accordait (`FaitDeReserve.corrupteurs`). Appelée après chaque dépense.
 *  CRB 070 l.203 ; LDB 46 l.75 */
export function corrompreParLaChance(get: Get, set: Set, hero: Combatant, depense: FaitDeReserve | null): void {
  if (!depense || depense.champ !== 'fortune' || depense.valeur >= 0) return;
  const points = effetsAgissants(hero).some((e) => e.fortuneCorruptrice && e.grantedFortune === undefined) ? -depense.valeur : depense.corrupteurs;
  if (points) journaliser(get, set, gainCorruption(get, set, hero, points), 'information', { actorId: hero.id });
}

/** `points` de Chance de `actor` dépensés par le geste `commettre`, qui reçoit la dépense à jouer s'il est commis ; leur
 *  fait se journalise sur le canal du moment. LDB 17 l.23-25 */
export function depenserLaChance(actor: Combatant, get: Get, set: Set, commettre: (depense: () => void) => void, points = 1): void {
  let faits: ReturnType<typeof debiterLaChance> = [];
  commettre(() => { faits = debiterLaChance(actor, acteursEnJeu(get()), points, get().catalogue); });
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
function recevoirLaCorruption(get: Get, set: Set, hero: Combatant, n: number, suite: SuiteDeCorruption, mutation: Id<'mutation'> | undefined, sortie: Applique = []): Applique {
  const s = get();
  const cat = s.catalogue;
  const fait = faitDuGainDeCorruption(s, hero, n, cat);
  if (!fait) return sortie;
  sortie.push(entreeDeFait(hero, fait));
  if ('contre' in fait) return sortie;
  hero.corruption = fait.total;
  hero.derniereCorruption = s.gameTime;
  const auteur = suite.auteurId === undefined ? undefined : porteurParId(s, suite.auteurId);
  sortie.push(...jouerLeGainDeCorruption(get, set, hero, auteur));

  // Seuil « Corrompu » (LDB 19 l.70) : à CHAQUE gain au-delà de BFM+BE (+ Âme pure), le Test de la fiche
  // `corrompu` ; succès = contenu « pour cette fois », échec = mutation.
  if (!corruptionThresholdExceeded(hero, cat)) return sortie;
  if (jouerLaBande(get, set, etapeDuSeuil(hero, { ...suite, mutation }, cat), sortie)) {
    const { skill, difficulty } = testDeRegle('corrompu', 'contenir', cat);
    sortie.push(entreeDeJalon({
      flux: 'corruption', moment: 'ouverture', porteur: { id: hero.id, nom: nomDe(hero) }, test: 'seuil',
      sujet: { teste: { skill }, difficulte: difficulty, precision: { entite: { kind: 'regle', id: 'corrompu' } } },
    }));
  }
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

/** Le nom de la rangée `id` de la table `table` : sa Localisation, ou son Groupe. */
const libelleDeLaCible = (table: TableDAttache, id: string, cat: Catalogue): string =>
  (table === 'localisations' ? locationLabel(localisationTiree(id)) : refLabel('groups', { id }, undefined, cat));

// Une table par table de Cibles (`TABLES_DE_CIBLES`, sous son id) : la ligne tirée EST le Groupe visé, ou la Localisation. EDOC 084 l.119
const tablesDeCibles = memoParIdentite((cat: Catalogue) => new Map(tablesDAttacheSchema.options.flatMap((id): [string, TableStepDef][] => {
  const table = TABLES_DE_CIBLES[id](cat);
  if (!table) return [];
  const { rows, die } = table;
  return [[id, {
    label: libelleDeValeur(tablesDAttacheSchema, id),
    die,
    rows: rows.map(({ id: groupe, min, max }) => ({ id: groupe, min, max })),
    lines: (de) => [libelleDeLaCible(id, findTableEntry(rows, de).id, cat)],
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

/** L'étape à table de la Cible n° `ctx.cibles.length` que tire la mutation atteinte (`ctx.ligne`). EDOC 084 l.166, l.183 */
function cibleStep(get: Get, hero: Combatant, table: TableDAttache, ctx: PendingMutationStep): BuiltCascadeStep | undefined {
  const { catalogue: cat } = get();
  return etapeDeMutation(get, hero, {
    id: `mutation-cible-${hero.id}-${ctx.cibles?.length ?? 0}`,
    kind: 'mutationCible', actorId: hero.id, icon: 'navigation/mutation',
    label: stepDetail(t('step.mutation'), dataLabel(libelleDeValeur(tablesDAttacheSchema, table))),
    table: { tableId: table },
    mutation: ctx,
    stake: combatStakeRef('mutation-tableau', undefined, cat),
  });
}

/** La mutation `m` atteinte, ses `cibles` tirées : l'étape de sa Cible suivante, sinon son attache. EDOC 084 l.166, l.183 */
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
 *  (`lanceDeuxFois`), le héros choisissant le jet gardé. MSRC 61 l.181 */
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
export function mutationFranchitLesLimites(hero: Combatant, m: Mutation, cat: Catalogue): boolean {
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
 *  mutation qui vient sans dé. EDOC 095 l.13, EDOC 104 l.78 ; SYL 35 l.97 */
export function applyMutation(get: Get, set: Set, hero: Combatant, suite: SuiteDeCorruption = {}, colonnes?: ColonnesDeMutation, imposee?: Id<'mutation'>): EntreeDuJournal[] {
  const { catalogue: cat } = get();
  if (!recoitLaCorruption(hero, cat)) return [];
  const table = natureDeMutationDe(hero.species, cat);
  // LDB 19 l.76. Le débit est À L'ENTRÉE, avant la première étape : pendant la séquence des dés, un nouveau gain relit
  // `corruptionThresholdExceeded` sur la Corruption DÉJÀ débitée — sinon il rouvrirait un Test de seuil (et une 2ᵉ
  // mutation) que la séquence en cours exclut.
  const avant = hero.corruption ?? 0;
  hero.corruption = Math.max(0, avant - bonusDe(hero, 'force-mentale', undefined, cat));
  const debit = hero.corruption === avant ? [] : [entreeDeFait(hero, { genre: 'corruption', cible: hero.id, camp: campOf(hero), valeur: hero.corruption - avant, total: hero.corruption })];
  if (imposee) {
    const venue = suiteDeLaMutation(get, set, hero, mutationOfRow(imposee, undefined, cat), { heroId: hero.id, ...suite, ligne: { id: imposee } }, []);
    if (!venue) return debit;
    if ('applique' in venue) return [...debit, ...venue.applique];
    for (const etape of venue.insert) pushStep(set, etape, mutationPurpose(get));
    return debit;
  }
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

/** Le genre du dé de la mutation à l'entrée d'un Niveau de carrière. EDOC 095 l.13 */
export const MUTATION_DE_CARRIERE = 'mutationDeCarriere';

/** Le genre du choix de cette mutation parmi celles que propose un plan de carrière. MyEdO/game#5215 */
const CHOIX_DE_LA_MUTATION = 'choixDeLaMutation';

/** Ouvre au siège de `hero` le choix d'une mutation parmi `ids`, celles qu'il porte ou qui franchissent ses Limites exceptées ; rien quand il n'en
 *  reste aucune. MyEdO/game#5215 */
function offrirLaMutation(get: Get, set: Set, hero: Combatant, ids: readonly Id<'mutation'>[]): void {
  const { catalogue: cat } = get();
  const offertes = ids.flatMap((id) => { const m = hero.mutations?.some((x) => x.id === id) ? undefined : mutationById(id, cat); return m && !mutationFranchitLesLimites(hero, m, cat) ? m : []; });
  if (offertes.length) pushStep(set, (index) => choiceStep({
    id: `${CHOIX_DE_LA_MUTATION}-${hero.id}-${index}`, kind: CHOIX_DE_LA_MUTATION, actorId: hero.id, icon: 'navigation/mutation', label: t('cor.choixDeLaMutation', { name: nomDe(hero) }),
    options: offertes.map((m) => ({ key: m.id, label: dataLabel(m.label) })),
    defaultChoice: offertes[hashSeed(`${CHOIX_DE_LA_MUTATION}-${hero.id}-${index}`) % offertes.length].id,
  }), mutationPurpose(get));
}

/** La mutation que déclare une carrière à l'entrée de chacun de ses Niveaux (`CareerData.mutationALEntreeDeNiveau`). */
export type MutationDEntreeDeNiveau = NonNullable<CareerData['mutationALEntreeDeNiveau']>;

/** Ouvre le dé de la mutation `m` que `hero` risque en atteignant le Niveau `niveau` de la carrière `carriere` :
 *  sa réussite ouvre la séquence de mutation (`applyMutation`). EDOC 095 l.13 */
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
 *  mutation + effets dérivés, journaux & révélation, puis LIMITES (l.87) → damné. Les Points sont
 *  déjà débités par `applyMutation` (l.76, « D'abord… »). */
function finishMutation(get: Get, set: Set, hero: Combatant, m: Mutation, cibles: readonly string[], cause: EffectSource | undefined): EntreeDuJournal[] {
  const { catalogue: cat } = get();
  const lines: Applique = [];
  attacherLaMutation(hero, m, cibles, lines, cat);
  // Le journal de la bataille se ferme avec elle : celui de la partie garde ce qui dure.
  if (get().battle) get().ecrireAuJournal([...lines]);
  emitCombatEvent('onMutation', { get, set, battle: get().battle, self: hero, sink: (entree) => lines.push(entree), triggerCtx: { cause } });

  // LDB 19 l.87-89 ; ADE3 70 l.45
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

/** Le genre de l'étape où un Corrompu renie la mutation, et ses deux issues. LDB 17 l.67 */
const RENIER_LA_MUTATION = 'renierLaMutation';
const [MUTER, RENIER] = ['muter', 'renier'];

/** Le Test du seuil raté par `hero` : le choix de renier la mutation, s'il lui reste de quoi (`depenseOfferteDe`), sinon la
 *  mutation. LDB 19 l.70 ; LDB 17 l.67 */
function seuilRate(get: Get, set: Set, hero: Combatant, due: CorruptionDue): EntreeDuJournal[] {
  const { catalogue: cat } = get();
  if (!depenseOfferteDe('resilience', 'je-te-renie', cat) || valeurDeLaReserve(hero, 'perteDeResilience') <= 0) return applyMutation(get, set, hero, suiteDe(due), undefined, due.mutation);
  pushStep(set, (index) => choiceStep({
    id: `${RENIER_LA_MUTATION}-${hero.id}-${index}`, kind: RENIER_LA_MUTATION, actorId: hero.id, icon: 'navigation/mutation', label: t('cor.renounceTitle'),
    options: [{ key: RENIER, label: t('cor.renier') }, { key: MUTER, label: t('cor.muter') }],
    ...(tenuParUnHumain(get(), hero.id) ? {} : { defaultChoice: MUTER }),
    meta: { corruption: chargeDe(due) }, survitAuCombat: true, attendLaFin: true,
  }), accueilDuCorrompu);
  return [];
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

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['mutationNature', 'mutationTable', 'mutationCible', MUTATION_DE_CARRIERE, CHOIX_DE_LA_MUTATION, PARADE_DE_LA_CORRUPTION, EXPOSITION_A_LA_CORRUPTION, SEUIL_DE_CORRUPTION, RENIER_LA_MUTATION] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** Points selon le Degré et le DR, seuil, mutation. LDB 19 l.35, l.70 */
    [EXPOSITION_A_LA_CORRUPTION]: bandeDeFinDeCombat((get, set, band, row, hero, { corruption = {} }) =>
      denouementDExposition(get, set, hero, gainDeLaRangeeDExposition(band, row, get().catalogue), suiteDe(corruption), corruption.mutation)),
    /** Réussi, la Corruption est contenue « pour cette fois ». LDB 19 l.70 */
    [SEUIL_DE_CORRUPTION]: bandeDeFinDeCombat((get, set, _band, row, hero, { corruption = {} }) =>
      (row.result?.success || !recoitLaCorruption(hero, get().catalogue) ? [] : seuilRate(get, set, hero, corruption))),
    /** Reniée, la mutation coûte un Point de Résilience ; sinon elle se développe. LDB 17 l.67 ; CRB 116 l.35 */
    [RENIER_LA_MUTATION]: (get, set, step, hero) => {
      const due = step.meta?.corruption;
      if (!due || !hero || !recoitLaCorruption(hero, get().catalogue)) return {};
      if (step.chosen !== RENIER) return { applique: applyMutation(get, set, hero, suiteDe(due), undefined, due.mutation) };
      const perte = varierLIndice(hero, 'perteDeResilience', -1, get().catalogue);
      set(touchActors(get()));
      const applique = perte.map((fait) => entreeDeFait(hero, fait, { libelle: t('cor.renounceTitle') }));
      if (get().battle) get().ecrireAuJournal(applique);
      return { applique };
    },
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
     *  suivante est INSÉRÉE, ou la mutation attachée. EDOC 084 l.166, l.183 */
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
    /** Le dé de la mutation à l'entrée d'un Niveau : sa réussite ouvre la séquence de mutation, ou le choix entre celles que propose son plan
     *  (`mutationsDuPlan`) et qui ne franchissent pas ses Limites. EDOC 095 l.13 ; MyEdO/game#5215 */
    [MUTATION_DE_CARRIERE]: (get, set, step, hero) => {
      if (!step.result?.success || !hero) return {};
      const offertes = mutationsDuPlan(hero, get().catalogue);
      if (!offertes.length) return { applique: applyMutation(get, set, hero, {}, step.meta?.colonnes) };
      offrirLaMutation(get, set, hero, offertes.map((m) => m.id));
      return {};
    },
    /** La mutation choisie parmi celles que propose son plan de carrière. MyEdO/game#5215 */
    [CHOIX_DE_LA_MUTATION]: (get, set, step, hero) =>
      (hero && step.chosen !== undefined ? { applique: applyMutation(get, set, hero, {}, undefined, step.chosen as Id<'mutation'>) } : {}),
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  politiquesDeGarde: {
    /** La nature dont une mutation ne franchit pas les Limites. MSRC 61 l.181 ; LDB 19 l.87 */
    mutationNature: (get, etape, jets) => {
      const { catalogue: cat } = get();
      const hero = etape.mutation && porteurParId(get(), etape.mutation.heroId);
      if (!hero) return plusHaut(get, etape, jets);
      return jetQuiEpargne([natureFranchitLesLimites(hero, jets[0].id, cat), natureFranchitLesLimites(hero, jets[1].id, cat)], get, etape, jets);
    },
    /** La mutation dont l'attache ne franchit pas les Limites ; un jet qui renvoie à une sous-table : `plusHaut`.
     *  MSRC 61 l.181 ; LDB 19 l.87 */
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
