/**
 * L'ACTIVITÉ DE PLUS qu'un événement ou le camp du soir offre aux voyageurs, et le CAMP d'un trajet hors des routes : ce qui y est convenu, le
 * choix de chacun, sa bande et son bilan, puis ce que le soir y laisse : la nuit que l'Activité du camp a déjà jouée, les rations qui s'y
 * gâtent et le cru qui s'y mange, les pièges relevés au matin, et le jour de repos. Le
 * groupe et une compagnie du tour y passent par les mêmes fonctions. EDOC 054 l.16 ; DSLF 116 l.5-7 ; DSLF 117 l.13-16 ; DSLF 119 l.7-55
 */
import { purposeDeLaCascadeEnCours } from './sequenceOuverte';
import { coutureStep } from './etapesSansTest';
import { rangeeDuPorteur, bandStep } from './bandes';
import { stacks } from '../engine/pionsDEtat';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { ActivityDef, TravelActivityResult } from '../engine/equipageDEtape';
import { activityById } from '../engine/activities';
import { aggregateActivityOutcomes, bilanDeLActivite, fourrageDe, guidesInferes } from '../engine/postesDEtape';
import { issueAnnoncee, pireIssue } from '../engine/resolutionDActivite';
import { aubeApresNuits, dayIndex } from '../engine/clock';
import { difficulteDeContraction } from '../engine/disease';
import { expositionDue } from '../engine/expositionDeMaladie';
import type { Applique } from '../engine/faits';
import { retirerLesUnites, isRation, unitesDeLObjet } from '../engine/items/inventaire';
import { entreeDeJalon, type SourceDuFait } from '../engine/journal';
import { estRationCrue } from '../engine/provisions';
import { testDeRegle } from '../engine/reglesChiffrees';
import { cloreLEtapeDeRepos } from '../engine/rest';
import { forageYield, vivreDuFourrage } from '../engine/travelStages';
import { dataLabel } from '../data/schemas/dataLabel';
import { type Combatant, DIFFICULTE_PAR_DEFAUT } from '../engine/types';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { garanti } from '../lib/garanti';
import { avecLaMinuterie } from './bandesDeJoueurs';
import { touchActors } from './combatOrParty';
import { effectifDesVoyageurs, type VoyageursDuTrajet } from './compagnies';
import type { ContagionSpec } from './contagion';
import { jouerLeFlowDeLaCompagnie } from './effets/effets';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import { porteurParId } from './monde/combatants';
import { entendLesMurmures, SOMBRES_MURMURES, entendre, cederAuxMurmures } from './murmures';
import { referentDesVoyageurs } from './rencontresDeVoyage';
import {
  activitesDuCamp,
  carteDuCamp,
  resultatsJuges,
  type StageContext,
  etatQuiFerme,
  campDu,
  etapesDuPlan,
  voyageursEnRoute,
  gibierDeLaRoute,
  activitesSurLaRoute,
  posteDuMoment,
  bandeDePostes,
  acheverLesOuvrages,
  solderLeBilan,
  jouerLesIssuesDuBilan,
} from './travelPostes';
import { suffixeDEtape } from './etapesDuTrajet';
import {
  ecrireLEtatDEtape,
  enPleineNature,
  retarderLeTrajetDuTour,
  trajetDEtape,
  voyageursDuHeros,
  type TrajetDEtape,
  metaDesVoyageurs,
  voyageursDuMeta,
} from './voyageursDuTrajet';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { applyOpsDeLActivite } from './activityIssue';
import { choiceStep } from './rollSeam';
import type { BuiltCascadeStep } from './stepBrand';
import { t } from '../i18n';
import type { PlayerText } from '../i18n/playerText';
import type { CascadeStepMeta } from './pendings/metaDEtape';
import { denouerLaRangee, pushStep } from './cascade';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { nomDe } from '../engine/nom';
import { cleDuPoste, effetDuRole, postesOfferts } from './rolesDeMarche';

type JeuAuCatalogue = Jeu & { catalogue: Catalogue };

/** Le voyage hors des routes du trajet que fait le héros `heroId`, réserviste en chemin compris, quand ses Étapes finissent par un camp. DSLF 116 l.5 */
function natureAuCamp(s: JeuAuCatalogue, heroId: string): { plan: TrajetDEtape; nature: NonNullable<ReturnType<typeof enPleineNature>> } | undefined {
  const voyageurs = voyageursDuHeros(s, heroId);
  if (!effectifDesVoyageurs(s, { compagnie: voyageurs === 'groupe' ? s.compagnieDuGroupe : voyageurs.compagnie }).some((h) => h.id === heroId)) return undefined;
  const plan = trajetDEtape(s, voyageurs);
  const nature = plan && enPleineNature(s.worldMap, plan.routeId, plan.contourne, s.catalogue);
  return plan && nature?.activites?.camp ? { plan, nature } : undefined;
}

/** Les voyageurs du héros `heroId` ont-ils joué le camp de la nuit qui finit à l'aube du jour `day` (`jourDuCamp`), ou de celle du jour de
 *  repos qui l'a suivi : elle s'y juge, sans autre Test du camp. DSLF 119 l.33, l.39 */
export function aCampeParActivite(s: JeuAuCatalogue, heroId: string, day: number): boolean {
  const { jourDuCamp, reposAuCamp } = natureAuCamp(s, heroId)?.plan.stage ?? {};
  return jourDuCamp !== undefined && (day === jourDuCamp + 1 || (reposAuCamp === 'pris' && day === jourDuCamp + 2));
}

/** Ce que doit le héros `h` à manger cru le jour `jour` : l'exposition à la maladie du cru de son trajet (`maladieDuCru`) ; rien
 *  là où le camp n'offre pas de cuire. DSLF 117 l.13 ; DSLF 119 l.9 */
export function expositionAuCru(s: JeuAuCatalogue, h: Combatant, jour: number): ContagionSpec | undefined {
  const maladie = natureAuCamp(s, h.id)?.nature.maladieDuCru?.id;
  return maladie !== undefined && expositionDue(h, maladie, jour, s.catalogue)
    ? { porteurId: h.id, diseaseName: maladie, difficulty: difficulteDeContraction(maladie, h, s.catalogue), nombre: 1, jour } : undefined;
}

/** Les `voyageurs` perdent `n` rations, les crues d'abord et une à une à qui en porte le plus, ou les seules crues sous `toutLeCru`.
 *  DSLF 119 l.13-19 */
export function perdreDesRations(get: Get, set: Set, voyageurs: VoyageursDuTrajet, { n, toutLeCru }: { n: number; toutLeCru: boolean }, source: SourceDuFait | undefined): Applique {
  const { catalogue: cat } = get();
  const pertes: Applique = [];
  const porteurs = voyageursEnRoute(get(), voyageurs);
  let reste = n;
  for (const crues of toutLeCru ? [true] : [true, false]) {
    const rations = (h: Combatant) => (h.items ?? []).filter((i) => isRation(i, cat) && estRationCrue(i, cat) === crues);
    const portees = (h: Combatant) => rations(h).reduce((k, i) => k + unitesDeLObjet(i), 0);
    const prises = new Map<Combatant, number>();
    const disponibles = (h: Combatant) => portees(h) - (prises.get(h) ?? 0);
    for (; reste > 0; reste--) {
      const h = porteurs.reduce<Combatant | undefined>((plus, x) => (disponibles(x) > (plus ? disponibles(plus) : 0) ? x : plus), undefined);
      if (!h) break;
      prises.set(h, (prises.get(h) ?? 0) + 1);
    }
    for (const [h, k] of prises) {
      let dues = k;
      retirerLesUnites(h, Object.fromEntries(rations(h).flatMap((i) => {
        const pris = Math.min(dues, unitesDeLObjet(i));
        dues -= pris;
        return pris ? [[i.uid, pris]] : [];
      })), pertes, source, cat);
    }
  }
  set(touchActors(get()));
  return pertes;
}

/** Les prises des pièges tendus au camp des `voyageurs` (`ActivityDef.fourrage`), que chaque piégeur relève à l'aube. DSLF 119 l.47 */
export function tendreLesPieges(get: Get, set: Set, voyageurs: VoyageursDuTrajet): void {
  const { catalogue: cat, gameTime, compagnieDuGroupe } = get();
  const { results, auCamp } = garanti(trajetDEtape(get(), voyageurs)?.stage, 'auCamp', 'Étape en cours');
  for (const r of results.slice(auCamp)) {
    const def = activityById(r.activityId, cat);
    if (!def?.fourrage) continue;
    const count = forageYield(r, fourrageDe(def), cat);
    if (!count) continue;
    const flow: Flow = { kind: 'effet', effet: { type: 'ops', on: 'heros', heroId: r.actorId, label: def.label, ops: [{ op: 'giveTrapping', objet: { id: vivreDuFourrage(cat) }, count, provenance: 'nature' }] } };
    set((s: Jeu) => avecLaMinuterie(s, { executeAt: aubeApresNuits(gameTime, 1, cat), flow }, voyageurs === 'groupe' ? compagnieDuGroupe : voyageurs.compagnie));
  }
}

/** Les `offertes` au camp du trajet `plan`, sans celles d'un seul Test par trajet (`extended.parTrajet`) déjà jouées ou déjà
 *  prises ce soir (`prises`). DSLF 119 l.25-27 */
export const sansOuvrageEcrit = (offertes: readonly ActivityDef[], plan: Pick<TrajetDEtape, 'extendedProgress'>, prises: readonly string[] = []): ActivityDef[] =>
  offertes.filter(({ id, extended }) => !extended?.parTrajet || (!plan.extendedProgress?.[id] && !prises.includes(id)));

/** Ceux des `voyageurs` qui récupèrent au camp de l'Étape entament leur jour de repos (`etapeDeRepos`). DSLF 119 l.39-41 */
function entamerLeRepos(get: Get, voyageurs: VoyageursDuTrajet): void {
  const { results, auCamp } = garanti(trajetDEtape(get(), voyageurs)?.stage, 'reposAuCamp', 'Étape en cours');
  const reposes = new Set(results.slice(auCamp).flatMap((r) => (r.success && r.stageOutcome === 'reposAuCamp' ? [r.actorId] : [])));
  for (const h of voyageursEnRoute(get(), voyageurs)) if (reposes.has(h.id)) h.etapeDeRepos = { du: dayIndex(get().gameTime) };
}

/** Ce que le soir a donné au groupe et qui tient encore après un jour passé au camp : la nuit du camp retenu, la pire si nul n'a campé, et
 *  l'avantage de l'Étape cartographiée, que l'Étape suivante attend. DSLF 118 l.55 ; DSLF 119 l.33, l.39-41 */
function acquisDeLaVeille(s: JeuAuCatalogue): { flow: Flow; label: ActivityDef['label']; porteur: Combatant | undefined }[] {
  const plan = garanti(trajetDEtape(s, 'groupe'), 'reposAuCamp', 'trajet en cours');
  const stage = garanti(plan.stage, 'reposAuCamp', 'Étape en cours');
  const juges = resultatsJuges(stage);
  const camp = aggregateActivityOutcomes(juges).retenus.campMonte;
  const carte = carteDuCamp(s, plan, juges);
  const de = (r: Pick<TravelActivityResult, 'actorId'> | undefined) => (r && porteurParId(s, r.actorId)) ?? referentDesVoyageurs(s, 'groupe');
  const nuits = activitesDuCamp(s, plan, stage.weather).filter((def) => issueAnnoncee(def, s.catalogue).etape === 'campMonte')
    .flatMap((def) => (camp?.success ? camp.consequences ?? [] : pireIssue(def, s.catalogue).suites).map((flow) => ({ flow, label: def.label, porteur: de(camp) })));
  const cartes = carte ? (carte.consequences ?? []).map((flow) => ({ flow, label: garanti(activityById(carte.activityId, s.catalogue), carte.activityId, 'Activité de la carte').label, porteur: de(carte) })) : [];
  return [...nuits, ...cartes];
}

/** Le jour que l'Étape des `voyageurs` passe au camp quand l'un d'eux y récupère : dû au matin pour le groupe, un jour de retard sur le
 *  trajet d'une compagnie au tour. DSLF 119 l.39-41 */
export function deciderDuRepos(get: Get, set: Set, voyageurs: VoyageursDuTrajet): Applique {
  const { results, auCamp } = garanti(trajetDEtape(get(), voyageurs)?.stage, 'reposAuCamp', 'Étape en cours');
  if (!aggregateActivityOutcomes(results.slice(auCamp)).gates.includes('reposAuCamp')) return [];
  ecrireLEtatDEtape(set, voyageurs, (e) => (e.stage ? { ...e, stage: { ...e.stage, reposAuCamp: voyageurs === 'groupe' ? 'du' : 'pris' } } : e));
  if (voyageurs === 'groupe') return [];
  entamerLeRepos(get, voyageurs);
  retarderLeTrajetDuTour(set, voyageurs.compagnie);
  return [entreeDeJalon({ flux: 'voyage', moment: 'retard' })];
}

/** Le groupe passe au camp le jour de repos dû (`reposAuCamp`) : ceux qui récupèrent l'entament, et l'acquis de la veille
 *  (`acquisDeLaVeille`) vaut pour ce jour et sa nuit. DSLF 119 l.33, l.39-41 */
export function passerLeJourAuCamp(get: Get, set: Set): Applique {
  entamerLeRepos(get, 'groupe');
  ecrireLEtatDEtape(set, 'groupe', (e) => ({ ...e, stage: { ...garanti(e.stage, 'reposAuCamp', 'Étape en cours'), reposAuCamp: 'pris' } }));
  const acquis = acquisDeLaVeille(get()).flatMap(({ flow, label, porteur }) => jouerLeFlowDeLaCompagnie(get, set, porteur, flow, label).applique);
  set(touchActors(get()));
  return [entreeDeJalon({ flux: 'voyage', moment: 'retard' }), ...acquis];
}

/** Le jour de repos passé (`reposAuCamp`) finit au matin (`cloreLEtapeDeRepos`). DSLF 119 l.39-41 */
export function finirLeJourAuCamp(get: Get, set: Set): void {
  for (const h of voyageursEnRoute(get(), 'groupe')) cloreLEtapeDeRepos(h, dayIndex(get().gameTime) - 1);
  ecrireLEtatDEtape(set, 'groupe', (e) => {
    const { reposAuCamp: _pris, ...stage } = garanti(e.stage, 'reposAuCamp', 'Étape en cours');
    return { ...e, stage };
  });
  set(touchActors(get()));
}

const RENONCER = 'renoncer';
/** L'option du soir qui prend d'office le choix de chacun. */
const CONVENU = 'convenu';

/** Quand se tient une Activité de plus que celle de la route : au temps libre d'un événement, ou au camp du soir.
 *  EDOC 054 l.16 ; DSLF 116 l.5 */
type MomentDuSupplement = NonNullable<CascadeStepMeta['momentDuSupplement']>;

/** Les Activités offertes aux `voyageurs` au `moment` de l'Étape `stage` du trajet `plan`. EDOC 054 l.16 ; DSLF 116 l.5 */
const activitesEnPlus = (s: Jeu & { catalogue: Catalogue }, voyageurs: VoyageursDuTrajet, moment: MomentDuSupplement, plan: TrajetDEtape, stage: StageContext, prises: readonly string[] = []): ActivityDef[] =>
  (moment === 'camp' ? sansOuvrageEcrit(activitesDuCamp(s, plan, stage.weather), plan, prises) : activitesSurLaRoute(s, voyageurs, plan, stage.weather, s.catalogue).filter((def) => !bilanDeLActivite(def, s.catalogue)));

/** L'Activité que nomme la clé d'option `choix` (`cleDuPoste`). */
const activiteDuChoix = (choix: string): string => choix.split(':')[0];

/** Ce que porte le meta d'une étape de la chaîne d'une Activité de plus (`metaDeLaSuite`). */
const metaDeLaSuite = (moment: MomentDuSupplement, voyageurs: VoyageursDuTrajet, heros: readonly string[], choix: readonly string[]): CascadeStepMeta =>
  ({ momentDuSupplement: moment, herosDuSupplement: [...heros], choixDuSupplement: [...choix], ...metaDesVoyageurs(voyageurs) });
function suiteDuMeta({ id, meta: sien }: { id: string; meta?: CascadeStepMeta }): { moment: MomentDuSupplement; voyageurs: VoyageursDuTrajet; heros: string[]; choix: string[] } {
  const meta = garanti(sien, id, 'meta d’une Activité de plus');
  return { moment: garanti(meta.momentDuSupplement, id, 'moment du supplément'), voyageurs: voyageursDuMeta(meta), heros: garanti(meta.herosDuSupplement, id, 'héros du supplément'), choix: garanti(meta.choixDuSupplement, id, 'choix déjà faits') };
}

/** Le choix par défaut, au camp, du premier de `restants` : une Activité à une seule issue que nul n'a tenue à l'Étape ni prise au
 *  camp (`choix`), s'il est de ceux qui la réussissent le mieux (`guidesInferes`) ; sinon renoncer. MyEdO/game#8014 */
function choixParDefautAuCamp(stage: StageContext, restants: readonly Combatant[], choix: readonly string[], activites: readonly ActivityDef[], compagnons: readonly Combatant[], cat: Catalogue): string {
  const tenues = new Set([...stage.results.map((r) => r.activityId), ...choix.map(activiteDuChoix)]);
  return guidesInferes(restants, activites, tenues, cat, compagnons).get(restants[0].id) ?? RENONCER;
}

/** Le choix de l'Activité de plus du héros des `voyageurs` qui suit ceux de `choix` (les clés déjà choisies par ceux
 *  d'avant) : chaque Activité offerte au `moment` qu'il peut tenir, une option par Compétence offerte à Pratiquer une Compétence et par
 *  gibier de la route, ou renoncer. EDOC 053 l.46, l.50, EDOC 054 l.16 ; DSLF 116 l.5-7 */
function choixDActiviteSupplementaire(s: Jeu & { catalogue: Catalogue }, moment: MomentDuSupplement, voyageurs: VoyageursDuTrajet, heros: readonly string[], choix: readonly string[]): BuiltCascadeStep | undefined {
  const plan = trajetDEtape(s, voyageurs);
  const stage = plan?.stage;
  const heroId = heros[choix.length];
  if (!stage || heroId === undefined) return undefined;
  const { catalogue: cat } = s;
  const restants = heros.slice(choix.length).map((id) => garanti(porteurParId(s, id), id, 'héros d’une Activité de plus'));
  const [hero] = restants;
  const offertes = activitesEnPlus(s, voyageurs, moment, plan, stage, choix.map(activiteDuChoix));
  const compagnons = voyageursEnRoute(s, voyageurs);
  const options: { key: string; label: PlayerText; detail?: string; refus?: RaisonDuRefus }[] = postesOfferts(hero, gibierDeLaRoute(s, plan), offertes, compagnons, cat)
    .filter(({ poste }) => !etatQuiFerme(hero, activityById(poste.activityId, cat)!, stage))
    .map(({ poste, label, refus }) => {
      const detail = effetDuRole(activityById(poste.activityId, cat));
      return { key: cleDuPoste(poste), label, ...(detail === null ? {} : { detail }), ...(refus === null ? {} : { refus }) };
    });
  const auCamp = moment === 'camp';
  options.push({ key: RENONCER, label: t(auCamp ? 'tp.campSeReposer' : 'tp.supplementRenoncer') });
  return choiceStep({
    id: `activite-${moment}-${heroId}${suffixeDEtape(stage.index)}`, kind: 'choixDActiviteSupplementaire', actorId: heroId, icon: auCamp ? 'repos/campement' : 'voyage/boussole',
    label: t(auCamp ? 'tp.campActivite' : 'tp.supplementChoix'),
    options, ...(auCamp ? { defaultChoice: choixParDefautAuCamp(stage, restants, choix, offertes, compagnons, cat) } : {}),
    ...(auCamp && enDoubleJournee(stage, heroId) ? { stake: stakeRef('voyage', 'etape-double-journee', undefined, cat) } : {}),
    meta: metaDeLaSuite(moment, voyageurs, heros, choix),
  });
}

/** Le héros `id` a-t-il au camp une Activité ouverte, hors le repos ? DSLF 116 l.5 */
const peutAgirAuCamp = (s: Jeu & { catalogue: Catalogue }, voyageurs: VoyageursDuTrajet, id: string): boolean =>
  !!choixDActiviteSupplementaire(s, 'camp', voyageurs, [id], [])?.options?.some((o) => o.key !== RENONCER && !o.refus);

/** Ce que chacun des `heros` prend d'office au camp, chacun selon ceux d'avant lui (`choixParDefautAuCamp`). MyEdO/game#8014 */
function choixConvenus(s: Jeu & { catalogue: Catalogue }, voyageurs: VoyageursDuTrajet, heros: readonly string[]): string[] {
  const choix: string[] = [];
  for (const id of heros) choix.push(garanti(choixDActiviteSupplementaire(s, 'camp', voyageurs, heros, choix)?.defaultChoice, id, 'choix d’office au camp'));
  return choix;
}

/** Qui tient quelle Activité au camp, puis qui se repose. */
function detailDuCamp(s: Jeu & { catalogue: Catalogue }, heros: readonly string[], choix: readonly string[]): string {
  const nom = (id: string): string => nomDe(garanti(porteurParId(s, id), id, 'héros au camp'));
  const actifs = heros.flatMap((id, k) => (choix[k] === RENONCER ? [] : [t('tp.postePrecise', { activite: nom(id), precision: activityById(activiteDuChoix(choix[k]), s.catalogue)!.label })]));
  const oisifs = heros.filter((_, k) => choix[k] === RENONCER);
  const repos = !actifs.length ? [t('tp.campTousSeReposent')] : oisifs.length > 1 ? [t('tp.campLesAutres')] : oisifs.map((id) => t('tp.campSeRepose', { name: nom(id) }));
  return [...actifs, ...repos].join(' · ');
}

/** La fenêtre du soir, à leur référent : ce que les `heros` des `voyageurs` font d'office au camp (`choixConvenus`), ou décider pour chacun.
 *  DSLF 116 l.5 ; MyEdO/game#8014 */
function campConvenu(s: Jeu & { catalogue: Catalogue }, voyageurs: VoyageursDuTrajet, heros: readonly string[]): BuiltCascadeStep | undefined {
  const stage = garanti(trajetDEtape(s, voyageurs)?.stage, 'etapeCampConvenu', 'Étape en cours');
  const choix = choixConvenus(s, voyageurs, heros);
  return choiceStep({
    id: `camp-convenu${suffixeDEtape(stage.index)}`, kind: 'etapeCampConvenu', actorId: garanti(referentDesVoyageurs(s, voyageurs), 'etapeCampConvenu', 'référent des voyageurs').id,
    icon: 'repos/campement', label: t('step.campDuSoir'),
    options: [
      { key: CONVENU, label: t('tp.campConvenu'), detail: detailDuCamp(s, heros, choix) },
      { key: 'chacun', label: t('tp.campPourChacun') },
    ],
    defaultChoice: CONVENU,
    ...(heros.some((id, k) => choix[k] !== RENONCER && enDoubleJournee(stage, id)) ? { stake: stakeRef('voyage', 'etape-double-journee', undefined, s.catalogue) } : {}),
    meta: metaDeLaSuite('camp', voyageurs, heros, choix),
  });
}

/** Ouvre le choix de l'Activité supplémentaire de chaque héros vivant, dans la séquence en cours. EDOC 054 l.16 */
export function ouvrirLActiviteSupplementaire(get: Get, set: Set): [] {
  const heros = voyageursEnRoute(get(), 'groupe').map((h) => h.id);
  const choix = choixDActiviteSupplementaire(get(), 'supplement', 'groupe', heros, []);
  if (choix) pushStep(set, choix, purposeDeLaCascadeEnCours);
  return [];
}

/** Ouvre le camp de l'Étape en cours des `voyageurs`, quand elle l'attend (`campDu`) : ce qui est convenu pour tous (`campConvenu`), ou le choix du seul qui
 *  peut agir, puis son bilan. DSLF 116 l.5 ; MyEdO/game#8014 */
export function ouvrirLeCamp(get: Get, set: Set, voyageurs: VoyageursDuTrajet): BuiltCascadeStep[] {
  if (!campDu(get(), voyageurs)) return [];
  ecrireLEtatDEtape(set, voyageurs, (e) => (e.stage ? { ...e, stage: { ...e.stage, auCamp: e.stage.results.length, jourDuCamp: dayIndex(get().gameTime) } } : e));
  const s = get();
  const heros = voyageursEnRoute(s, voyageurs).map((h) => h.id);
  if (!heros.length) return [];
  const agissants = heros.filter((id) => peutAgirAuCamp(s, voyageurs, id));
  const soir = agissants.length > 1 ? campConvenu(s, voyageurs, heros) : choixDActiviteSupplementaire(s, 'camp', voyageurs, agissants, []);
  return soir ? [soir] : epreuvesPuisBande(get, 'camp', voyageurs, agissants, []);
}

/** Le héros `id` a-t-il tenu un poste de la route à l'Étape `stage` ? DSLF 116 l.7 */
const enDoubleJournee = ({ results, auCamp }: StageContext, id: string): boolean => results.slice(0, auCamp).some((r) => r.actorId === id);

/** Le Test de qui tient un poste de la route et un poste du camp. DSLF 116 l.7 */
const DOUBLE_JOURNEE = ['double-journee', 'tenir'] as const;

/** Le Test de chacun des `heros` qui a tenu un poste de la route et prend une Activité au camp ; aucun sans. DSLF 116 l.7 */
function prixDuCamp(get: Get, voyageurs: VoyageursDuTrajet, heros: readonly string[], choix: readonly string[]): BuiltCascadeStep | undefined {
  const { catalogue: cat } = get();
  const stage = garanti(trajetDEtape(get(), voyageurs)?.stage, 'etapeCampPrix', 'Étape en cours');
  const test = testDeRegle(...DOUBLE_JOURNEE, cat);
  const rangees = heros.flatMap((id, k) => {
    const actor = porteurParId(get(), id);
    return !actor || choix[k] === RENONCER || !enDoubleJournee(stage, id) ? []
      : rangeeDuPorteur({ actor, ligne: { test: { skill: test.skill, contexte: 'etat' } } }, test.difficulty ?? DIFFICULTE_PAR_DEFAUT, cat) ?? [];
  });
  return bandStep({ id: `camp-prix${suffixeDEtape(stage.index)}`, kind: 'etapeCampPrix', icon: 'repos/campement', label: dataLabel(test.label),
    stake: stakeRef('voyage', 'etape-double-journee', undefined, cat), meta: metaDeLaSuite('camp', voyageurs, heros, choix) }, rangees);
}

/** Qui tient son guet malgré la voix, et qui s'y endort. */
const MURMURES_DU_GUET = { veiller: 'veiller', dormir: 'dormir' } as const;

/** La voix qui presse de dormir le premier des `heros` à l'entendre, quand son Activité du camp se manque au sommeil (`epreuveSousLEtat`) ; aucune sans lui. LDB 19 l.99-103 */
function murmuresDuGuet(get: Get, moment: MomentDuSupplement, voyageurs: VoyageursDuTrajet, heros: readonly string[], choix: readonly string[]): BuiltCascadeStep | undefined {
  const s = get();
  const tente = moment === 'camp' ? heros.flatMap((id, k) => (activityById(activiteDuChoix(choix[k]), s.catalogue)?.epreuveSousLEtat ? porteurParId(s, id) ?? [] : [])).find((h) => entendLesMurmures(s, h)) : undefined;
  return tente && choiceStep({
    id: `camp-murmures-${tente.id}${suffixeDEtape(trajetDEtape(s, voyageurs)?.stage?.index)}`, kind: 'etapeCampMurmures', actorId: tente.id, icon: 'navigation/mutation',
    label: t('step.campMurmures', { nom: nomDe(tente) }),
    options: [
      { key: MURMURES_DU_GUET.veiller, label: t('opt.murmures.tenirBon'), detail: t('opt.murmures.tenirBonDetail') },
      { key: MURMURES_DU_GUET.dormir, label: t('opt.murmures.dormir'), detail: t('opt.murmures.cederDetail') },
    ],
    defaultChoice: MURMURES_DU_GUET.veiller, stakeRule: { category: 'regles', id: SOMBRES_MURMURES },
    meta: metaDeLaSuite(moment, voyageurs, heros, choix),
  });
}

/** Ceux des `heros` de `endormis` manquent leur Activité sans Test, et la bande des autres suit. DSLF 119 l.55 ; LDB 19 l.103 */
function sEndormir(get: Get, set: Set, voyageurs: VoyageursDuTrajet, heros: readonly string[], choix: readonly string[], endormis: readonly string[]): string[] {
  const rates = endormis.map((id): TravelActivityResult => {
    const def = garanti(activityById(activiteDuChoix(choix[heros.indexOf(id)]), get().catalogue), id, 'Activité éprouvée');
    return { activityId: def.id, actorId: id, sl: 0, success: false, ops: [], auNavire: [], stageOutcome: issueAnnoncee(def, get().catalogue).etape };
  });
  ecrireLEtatDEtape(set, voyageurs, (e) => (e.stage ? { ...e, stage: { ...e.stage, results: [...e.stage.results, ...rates] } } : e));
  return choix.map((c, k) => (endormis.includes(heros[k]) ? RENONCER : c));
}

/** Le Test que passe d'abord chacun des `heros` qui souffre de l'État que nomme son Activité (`epreuveSousLEtat`), puis la bande des
 *  postes (`bandeSupplementaire`), aussitôt sans lui. DSLF 119 l.55 */
function epreuvesPuisBande(get: Get, moment: MomentDuSupplement, voyageurs: VoyageursDuTrajet, heros: readonly string[], choix: readonly string[]): BuiltCascadeStep[] {
  const voix = murmuresDuGuet(get, moment, voyageurs, heros, choix);
  if (voix) return [voix];
  const { catalogue: cat } = get();
  const stage = trajetDEtape(get(), voyageurs)?.stage;
  const rangees = heros.flatMap((id, k) => {
    const actor = porteurParId(get(), id);
    const epreuve = activityById(activiteDuChoix(choix[k]), cat)?.epreuveSousLEtat;
    return !actor || !epreuve || stacks(actor, epreuve.etat.id, cat) === 0 ? []
      : rangeeDuPorteur({ actor, ligne: { test: { skill: epreuve.test.skill, characteristic: epreuve.test.characteristic, contexte: 'etat' } } }, epreuve.test.difficulty ?? DIFFICULTE_PAR_DEFAUT, cat) ?? [];
  });
  const bande = bandStep({ id: `camp-eveil${suffixeDEtape(stage?.index)}`, kind: 'etapeCampEpreuve', icon: 'action/viser', label: t('step.campEveil'),
    stake: stakeRef('voyage', 'etape-guet-extenue', undefined, cat), meta: metaDeLaSuite(moment, voyageurs, heros, choix) }, rangees);
  return bande ? [bande] : bandeSupplementaire(get, moment, voyageurs, heros, choix);
}

/** Ce qui suit les `choix` de tous les `heros` : au camp le prix de la double journée (`prixDuCamp`), puis `epreuvesPuisBande`. DSLF 116 l.7 */
function suiteDesChoix(get: Get, moment: MomentDuSupplement, voyageurs: VoyageursDuTrajet, heros: readonly string[], choix: readonly string[]): BuiltCascadeStep[] {
  const prix = moment === 'camp' ? prixDuCamp(get, voyageurs, heros, choix) : undefined;
  return prix ? [prix] : epreuvesPuisBande(get, moment, voyageurs, heros, choix);
}

/** La bande des Activités de plus que tiennent les `heros` des `voyageurs` au `moment`, à leurs `choix`, chacun
 *  à son `posteDuMoment`, et son bilan (`etapeBilanSupplementaire`), qui ne solde que les résultats neufs ; celui du camp vient même sans
 *  bande. EDOC 054 l.16 ; DSLF 116 l.5 */
function bandeSupplementaire(get: Get, moment: MomentDuSupplement, voyageurs: VoyageursDuTrajet, heros: readonly string[], choix: readonly string[]): BuiltCascadeStep[] {
  const s = get();
  const plan = trajetDEtape(s, voyageurs);
  if (!plan?.stage) return [];
  const { stage } = plan;
  const gibier = gibierDeLaRoute(s, plan);
  const activites = activitesEnPlus(s, voyageurs, moment, plan, stage);
  const compagnons = voyageursEnRoute(s, voyageurs);
  const postes = heros.flatMap((id, k) => {
    const hero = porteurParId(s, id);
    const choisi = hero && postesOfferts(hero, gibier, activites, compagnons, s.catalogue).find(({ poste }) => cleDuPoste(poste) === choix[k])?.poste;
    const poste = hero && choix[k] !== RENONCER ? posteDuMoment(hero, choisi, stage.weather, gibier, activites, compagnons, s.catalogue) : undefined;
    return hero && poste ? [[hero, poste] as const] : [];
  });
  if (!postes.length && moment !== 'camp') return [];
  const suffixe = `-${moment}${suffixeDEtape(stage.index)}`;
  const steps = bandeDePostes(get, voyageurs, postes, stage, etapesDuPlan(plan), suffixe);
  steps.push(coutureStep({ id: `stage-agg${suffixe}`, kind: 'etapeBilanSupplementaire', icon: 'interface/bilan', label: t(moment === 'camp' ? 'step.campBilan' : 'step.stageAggSupplement'),
    meta: { momentDuSupplement: moment, depuis: stage.auCamp ?? stage.results.length, ...metaDesVoyageurs(voyageurs) } }));
  return steps;
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['choixDActiviteSupplementaire', 'etapeCampConvenu', 'etapeCampPrix', 'etapeCampMurmures', 'etapeCampEpreuve', 'etapeBilanSupplementaire'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** EDOC 054 l.16 ; EDOC 054 l.58 ; DSLF 118 l.23, l.57 ; DSLF 119 l.33, l.39 */
    etapeBilanSupplementaire: (get, set, step) => {
      const voyageurs = voyageursDuMeta(step.meta);
      const solde = solderLeBilan(get, set, voyageurs, Number(step.meta?.depuis ?? 0));
      if (!solde || step.meta?.momentDuSupplement !== 'camp' || !referentDesVoyageurs(get(), voyageurs)) return solde;
      solde.applique.push(...jouerLesIssuesDuBilan(get, set, voyageurs), ...acheverLesOuvrages(get, set, voyageurs), ...deciderDuRepos(get, set, voyageurs));
      tendreLesPieges(get, set, voyageurs);
      set(touchActors(get()));
      return solde;
    },
    /** LDB 19 l.99-103 */
    etapeCampMurmures: (get, set, step, guetteur) => {
      if (!step.chosen || !guetteur) return;
      const { heros, choix, moment, voyageurs } = suiteDuMeta(step);
      const dort = step.chosen === MURMURES_DU_GUET.dormir;
      entendre(guetteur);
      const applique = dort ? cederAuxMurmures(get, guetteur) : [];
      set(touchActors(get()));
      return { applique, insert: epreuvesPuisBande(get, moment, voyageurs, heros, dort ? sEndormir(get, set, voyageurs, heros, choix, [guetteur.id]) : choix) };
    },
    /** DSLF 116 l.7 */
    etapeCampPrix: (get, set, step) => {
      const { heros, choix, voyageurs } = suiteDuMeta(step);
      const { echec } = testDeRegle(...DOUBLE_JOURNEE, get().catalogue);
      for (const part of step.participants ?? []) {
        const hero = porteurParId(get(), part.id);
        const def = activityById(activiteDuChoix(choix[heros.indexOf(part.id)]), get().catalogue);
        const applique = hero && def && !part.result?.success ? applyOpsDeLActivite(get, set, hero, def, echec ?? [], undefined) : [];
        for (const l of denouerLaRangee(part, applique)) get().ecrireAuJournal(l.entree, part.id);
      }
      set(touchActors(get()));
      return { insert: epreuvesPuisBande(get, 'camp', voyageurs, heros, choix) };
    },
    /** DSLF 119 l.55 */
    etapeCampEpreuve: (get, set, step) => {
      const { heros, choix, moment, voyageurs } = suiteDuMeta(step);
      const manques = (step.participants ?? []).filter((p) => !p.result?.success).map((p) => p.id);
      return { insert: bandeSupplementaire(get, moment, voyageurs, heros, sEndormir(get, set, voyageurs, heros, choix, manques)) };
    },
    /** EDOC 053 l.46, EDOC 054 l.16 ; DSLF 116 l.5 */
    choixDActiviteSupplementaire: (get, _set, step) => {
      if (!step.chosen) return;
      const { heros, choix: faits, moment, voyageurs } = suiteDuMeta(step);
      const choix = [...faits, step.chosen];
      const suivant = choixDActiviteSupplementaire(get(), moment, voyageurs, heros, choix);
      if (suivant) return { insert: [suivant] };
      return { insert: suiteDesChoix(get, moment, voyageurs, heros, choix) };
    },
    /** DSLF 116 l.5 ; MyEdO/game#8014 */
    etapeCampConvenu: (get, _set, step) => {
      if (!step.chosen) return;
      const { heros, choix, moment, voyageurs } = suiteDuMeta(step);
      if (step.chosen === CONVENU) return { insert: suiteDesChoix(get, moment, voyageurs, heros, choix) };
      const premier = choixDActiviteSupplementaire(get(), moment, voyageurs, heros, []);
      return premier && { insert: [premier] };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
