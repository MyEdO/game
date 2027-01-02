/** La résolution d'un lancement jeté : ce qu'il coûte, ce que son Test décide, ses touches et sa clôture. */

import type { ContactDuSort, IncantationEnCours, RituelEnCours } from '../pendings/incantation';
import { type IssueDeTest, issueDeMarge } from '../../engine/issueDeTest';
import type { PoseCouverte } from '../monde/zones';
import {
  type CastResult,
  type CritChoice,
  consignerLaPriere,
  consumeMalepierre,
  incantationFocaliseeEchouee,
  isMagicMissile,
  lancerVideLaReserve,
  maitriseLaMalepierre,
  malepierreItemOf,
  pechesDeLaPriereRepetee,
  reserveDeFocalisation,
} from '../../engine/magic';
import {
  type MissileResult,
  applyFullPower,
  drDuSortContre,
  entreeDIncantation,
  evaluateMissile,
  incantationCritique,
  issueDuJetDIncantation,
  margeSurLeNi,
  modDeZoneContre,
  porteeDuLancement,
  sortDesVoisins,
  sousLaResistance,
  spellSLFor,
} from '../../engine/testDeMagie';
import {
  castInfoIsPrayer,
  contrecoupsDuSort,
  diviniteDeLaPriere,
  estUneRune,
  castInfo,
} from '../../engine/canauxDeMagie';
import { testAuLieu } from '../../engine/magic';
import type { Get, Set as SetFn } from '../flowTypes';
import type { LaissezPasser } from '../../engine/actesReconnus';
import type { Combatant, HitLocation } from '../../engine/types';
import type { LancerDuSort, SortJoue, ToucheDeProjectile } from '../pendings/coup';
import { cloturer, comptePorteursDeSuite } from '../effets/suites';
import {
  type PasseDuLancer,
  type ToucheAppliquee,
  agitApresSaPose,
  aireDuSort,
  atteinteDuSort,
  centreDirectDeLaZone,
  conclureLInscription,
  contactManque,
  ctxDuLancer,
  decorTropGrand,
  dureeDuLancer,
  filtreHorsPoseDuSort,
  lieuDuContact,
  resteDuBatiment,
  runCastFlow,
  sourceDuSort,
  toucheDuLancer,
  toucherEnChemin,
  ouvrirEntreLesCibles,
  toucherLesStructures,
} from './lancer';
import { slBonus, valeurSansTirage } from '../../engine/formule';
import { type OptionsDeLImparfaite, avecLesPresents, coutDuLancement, faimALIncantation, jouerLesOpsDuDe, suitesDuTest, sujetsDuTirage } from './imparfaite';
import { campGain, campSpend } from './advantagePool';
import { rappelerParLIncantation } from '../retraitDuJeu';
import { spellIsOffensive } from '../../engine/polariteDesOps';
import { surprendreParLInvisible } from './arme';
import { leverParLaTrahison } from './coup';
import { magieDuLieu } from '../magieDuLieu';
import { garanti } from '../../lib/garanti';
import {
  autrePart,
  castRefused,
  domaineDe,
  objetEnJeu,
  objetsQueViseLeSort,
  optionsDePortee,
  porteeDuSort,
} from './incantation';
import { ciblesDesignables, poserApresLeLancer, poserLaZoneDuSort, voisinsDeLaZone, detruireLesHordesVoisines } from './apresLeLancer';
import { combatConditionCtx, projectileFrappe } from './flowEval';
import { markAttacked } from '../../engine/engagement';
import { auDomaineDuLancement, domaineDuLancement, partsDuSort } from '../../engine/grimoire';
import { type EntreeDuJournal, entreeDEtapeDuSort, entreeDeSansObjet } from '../../engine/journal';
import { groupesPris, optionsDuLancement } from '../../engine/optionsDuLancement';
import { effectivelyHostile } from '../../engine/relations';
import { aUnePasseDuLanceur } from '../../engine/marcheDuFlux';
import { evalCondition } from '../../engine/conditionsDuFlux';
import { spellEffectOps, spellFlowFor, spellOps } from '../../engine/flowCore';
import { faitsDuLieu } from '../faitsDuLieu';
import { echelleDe } from '../../geometry/grid';
import { distanceDeCombat } from '../monde/lineOfSight';
import { dataLabel } from '../../data/schemas/dataLabel';
import { nomDe } from '../../engine/nom';
import { regimeDuSort, useSpellComponent } from './gratuites';
import { payerLUsage, runConsumable } from '../consumableFlow';
import { effetsDeLaLecture, objetAuLieuDuComposant } from '../../engine/lecture';
import { depenserLaChance } from '../corruptionFlow';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import { cibleBrute, evaluateTest } from '../../engine/tests';
import { getTestPolicy } from '../../engine/testPolicy';
import { momentumDIncantationLibre, sourceDeLaCapacite } from '../../engine/combatFeatures/dispatch';
import { applyMiscast, declencherLImparfaite, jouerLaColereDuTest, subirLEnergieEtrangere } from './contrecoupDuSort';
import type { MiscastSeverity } from '../../engine/miscast';
import { chatierLeProfanateur } from '../../engine/fauxEtMorts';
import { entreeDeFait } from '../../engine/faits';
import { regleActive } from '../../data/schemas/catalogue/catalogue';
import { appliquerLeLancerSurCible, appliquerTouchePourCible, jouerLeRebond, rebondDeclare } from './sortSurCible';
import type { Jeu } from '../etat';
import { avecLesCapsDuGeste } from '../orientation';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { emitCombatEvent } from '../combatEvents';
import { inBattleId } from '../monde/combatants';
import { collapseStructure } from './critiqueDeStructure';
import { EVT, bus } from '../bus';
import { touchActors } from '../combatOrParty';
import { drainPendingLog } from '../effets/journal';
import { souffleDuSort } from './crochets';
import { entiteDAction, journaliser } from '../combatLog';
import { finishPlayerAction, pousserLeSouffle } from './finDeCombat';
import { overcastSourceOf } from '../../engine/overcast';
import { energiesManiees } from '../../engine/energieEtrangere';
import { effetsDesAttributs, flowDuDomaine } from '../../engine/domainAttributes';
import { runCombatFlow } from './triggeredTest';
import { applyTriggeredEffects, jouerLAgression, jouerLePort, utiliserLObjetPorte } from '../declenchement';
import { copieDeSort } from '../../engine/politiqueDIncantation';
import { applyOps } from '../../engine/ops';
import { occupants } from '../monde/combatGeometry';
import { sortSEnPrendA } from '../infraction';
import { armesNeuves } from './pieces';
import { risquerLeSurmenage } from '../surmenage';
import { payerLesActions } from './etapes';
import { noterLaMagieDuTour } from './tourPilote';
import { MAIN_RENDUE } from '../effets/marche';
import { minutesDePriere, rompreSesPrieres } from '../effets/soins';
import { accueillirLesInvoques } from '../summonFlow';
import { hebergerLesCibles } from '../combatPlacement';


/** Ce que son lanceur a réglé d'un lancement avant qu'il ne se résolve. */
export interface ReglagesDuLancement {
  durationMult?: number;
  durationBonusRounds?: number;
  overcastDurationSteps?: number;
  drDOption?: number;
  overcastDamageSteps?: number;
  overcastZoneSteps?: number;
  overcastRangeSteps?: number;
  optionsDeSurincantation?: IncantationEnCours['optionsDeSurincantation'];
  chosenTableRolls?: number;
  formeChoisie?: string;
  opposedOutcome?: Record<string, IssueDeTest>;
  contacts?: IncantationEnCours['contacts'];
  localisations?: IncantationEnCours['localisations'];
  objetsVises?: IncantationEnCours['objetsVises'];
  /** La zone posée ; nulle quand le lanceur renonce à son Sort jeté (`renoncerALaPose`). */
  pose?: PoseCouverte | null;
  rituel?: RituelEnCours;
  libre?: true;
  /** Lancé sans jet ni coût (`IncantationDue.garanti`). VDM 96 l.108 */
  garanti?: true;
  /** Ceux qui ont soutenu le Test, chacun pour son Action (`payerLesActions`). ADE3 71 l.11 */
  aidants?: readonly string[];
  /** Les DR dépensés en Surincantation (`drDeSurincantation`). HEPG 39 l.13 */
  drDeSurincantation?: number;
}

type ResultatDuJet = CastResult & Partial<MissileResult>;
/** Un lancement qui se résout : son Sort, son jet, ses cibles, et ce qu'il écrit au journal (`lignes`). */
type Lancement = ReturnType<typeof ouvrirLeLancement>;

/** Résout le lancement de `sort` par `caster` sur `designees`, au jet `res`, en combat comme hors combat : ce qu'il paie, ce
 *  qu'il fait à ses cibles, ce qu'il coûte au lanceur, puis ce qui le suit. LDB 46 ; VDM 10-13 ; CRB 070 */
export function applyCast(
  get: Get, set: SetFn, passe: LaissezPasser, caster: Combatant, designees: readonly Combatant[], sort: SortJoue, res: ResultatDuJet, missile: boolean, critChoice?: CritChoice, reglages: ReglagesDuLancement = {},
): void {
  rompreSesPrieres(get, set, caster.id); // LDB 43 l.97
  const ciblesDuLancer = hebergerLesCibles(get, set, designees);
  const suitesAvant = comptePorteursDeSuite(get());
  const l = ouvrirLeLancement(get, set, passe, caster, ciblesDuLancer, sort, res, missile, critChoice, reglages);
  payerLesOptions(l);
  const test = jugerLeTest(l, employerLesComposants(l));
  signerLeDomaine(l);
  const { pose } = reglages;
  if (l.porte && pose?.cases) {
    const couverte = { centre: pose.centre, cases: pose.cases };
    l.lignes.push(...toucherLesStructures(get, set, caster, l.lancer(), couverte), ...toucherEnChemin(get, set, caster, l.lancer(), couverte, l.targets));
  }
  if (missile) toucherAuProjectile(l);
  else toucherSansProjectile(l);
  subirLesContrecoups(l, test);
  jouerLEchec(l);
  if (!conclureLInscriptionLancee(l, test)) agirSurLeLanceur(l);
  if (castInfoIsPrayer(l.spell) && !reglages.garanti) prier(l, test);
  provoquerLesCibles(l);
  cloreLeLancement(l, suitesAvant);
}

/** Ce dont le plus fort de deux lanceurs donne la Durée d'un Sort uni. VDM 98 l.41 */
const BONUS_DE_DUREE = { bonusOf: 'force-mentale' } as const;

/** Ouvre le lancement : il consomme l'Action gratuite, la réserve de Focalisation et la surprise, puis arrête ses cibles, son DR et sa
 *  portée. */
function ouvrirLeLancement(
  get: Get, set: SetFn, passe: LaissezPasser, caster: Combatant, ciblesDuLancer: readonly Combatant[], sort: SortJoue, jete: ResultatDuJet, missile: boolean, critChoice: CritChoice | undefined, reglages: ReglagesDuLancement,
) {
  const cat = get().catalogue;
  const { rituel, pose, garanti: offert } = reglages;
  const drDOption = reglages.drDOption ?? 0;
  const degatsDOption = slBonus({ drDOption }, sort.damageParDR); // LDB 51 l.17
  const spell: SortJoue = {
    ...avecLesPresents(get, caster, sort), ...(degatsDOption ? { damage: valeurSansTirage(sort.damage ?? 0, caster, cat) + degatsDOption } : {}),
    ...(reglages.optionsDeSurincantation?.length || reglages.drDOption ? { lancement: get().forgerUnId('lancement') } : {}),
  };
  const prix = reglages.libre ? momentumDIncantationLibre(caster, cat) : 0; // CRB 021 l.728
  const perdu = prix ? campSpend(get, caster, prix) : null;
  const { battle } = get();
  // LDB 46 l.28-32, l.159 ; VDM 10 l.52-56
  const critique = incantationCritique(jete, spell, cat);
  const effetCritique = critique && !jete.dispelled ? critChoice : undefined;
  if (jete.cast) rappelerParLIncantation(get, set, spell.id, caster.id);
  if ((jete.cast || effetCritique === 'puissance') && spellIsOffensive(spell, cat)) for (const cible of ciblesDuLancer) { // LDB 46 l.31 ; VDM 10 l.55 ; CRB 070 l.16
    surprendreParLInvisible(get, caster, cible);
    leverParLaTrahison(get, set, caster, cible);
  }
  const armesTenues = new Set(caster.weapons.map((w) => w.uid));
  const reserveServie = !offert && reserveDeFocalisation(caster, spell, magieDuLieu(get(), caster), cat, rituel?.niMods) > 0;
  const composantEngage = reserveServie && caster.focus?.spell === spell.id && !!caster.focus.composant; // LDB 46 l.114-116
  const contrecoups = contrecoupsDuSort(caster, spell, 'incantation', cat); // avant que la réserve ne se vide
  // La réserve est consommée au lancement, avant toute touche ; celle d'un Rituel finit avec lui. LDB 46 l.135 ; VDM 10 l.133 ; CRB 070 l.59
  if (!offert && ((rituel && !spell.lecture) || lancerVideLaReserve(caster, spell, magieDuLieu(get(), caster), cat))) caster.focus = undefined;
  const uni = partsDuSort(spell, cat).length > 0;
  const autre = autrePart(get(), caster, spell, cat);
  const targets = uni && !autre ? [] : ciblesDuSort({ get, caster, spell, ciblesDuLancer, jete, pose });
  const parLaDuree = autre && valeurSansTirage(BONUS_DE_DUREE, autre, cat) > valeurSansTirage(BONUS_DE_DUREE, caster, cat) ? autre : caster; // VDM 98 l.41
  const [ancre] = targets;
  const contactDe = (t: Combatant): ContactDuSort | undefined => reglages.contacts?.[t.id];
  const possibles = new Map(targets.map((t) => [t.id, objetsQueViseLeSort(get(), caster, t, spell, { issue: issueDeMarge(jete.sl), drDIncantation: jete.sl, drDOption })]));
  const objetDe = (t: Combatant): { objetVise?: PasseDuLancer['objetVise'] } => {
    const objetVise = objetEnJeu(spell, possibles.get(t.id) ?? [], reglages.objetsVises?.[t.id]);
    return objetVise ? { objetVise } : {};
  };
  // L'objet que vise le sort est-il porté par `t` ? CRB 071 l.444
  const surElle = (t: Combatant): boolean => !!possibles.get(t.id)?.some((o) => o.lieu === 'surLui' && [objetDe(t).objetVise].flat().includes(o.uid));
  const frappees = missile ? targets.filter((t) => projectileFrappe(caster, spell, t, get().gameTime, cat) && (!spell.cibleObjet || surElle(t))) : [];
  const [premiere] = frappees;
  const overcastDamageSteps = Math.max(0, reglages.overcastDamageSteps ?? 0);
  const lieuDe = (t: Combatant): HitLocation | undefined => reglages.localisations?.[t.id] ?? lieuDuContact(contactDe(t), t, cat);
  const evaluer = (t: Combatant, jet: ResultatDuJet): ResultatDuJet => evaluateMissile(caster, t, spell, jet, lieuDe(t), overcastDamageSteps, cat);
  for (const t of targets) if (missile || sortSEnPrendA(caster, t, spell, cat)) markAttacked(caster, t); // LDB 46 ; LDB 85 l.383
  const centreDirect = centreDirectDeLaZone(get, spell, caster, ancre);
  const zoneSteps = reglages.overcastZoneSteps ?? 0;
  // Un Sort qui agit après sa pose n'affecte personne avant elle (`toucherLesCouverts`). CRB 115 l.174 ; CRB 021 l.394
  const voisins = spell.voisins ? hebergerLesCibles(get, set, voisinsDeLaZone(get, caster, spell, centreDirect ?? pose?.centre, targets, zoneSteps)) : [];
  // Le Talent se lit sur les cibles du lancement, le Trait sur chacune. LDB 85 l.302 ; LDB 10 l.1022 ; #1007
  const resistance = sousLaResistance(jete, agitApresSaPose(spell) ? [] : [...targets, ...voisins], spell, cat);
  let res = resistance.res;
  if (res !== jete && premiere) res = evaluer(premiere, res);
  const marge = margeSurLeNi(res); // avant la Puissance totale, qui lève le NI
  // L'allocation des Dégâts suit le jet, déjà figé. VDM 10 l.198
  if (premiere && res.cast && (overcastDamageSteps > 0 || degatsDOption > 0 || lieuDe(premiere) || premiere !== ancre || spell.initiales)) res = evaluer(premiere, res);
  const puissanceTotale = effetCritique === 'puissance' && !res.cast;
  if (effetCritique === 'puissance') {
    const pleine = applyFullPower(res); // LDB 46 l.31 ; VDM 10 l.55 ; CRB 070 l.16
    res = premiere ? evaluer(premiere, pleine) : pleine;
  }
  const portee = porteeDuLancement(res, targets, cat, { domain: auDomaineDuLancement(caster, spell, cat).domain, famille: spell.famille });
  if (missile && !premiere) res = { ...res, issue: undefined, hit: false };
  // LDB 46 l.28-32
  const entree = res.dispelled || (res.issue && (!effetCritique || effetCritique === 'critique'))
    ? null
    : entreeDIncantation(caster, spell, puissanceTotale ? { genre: 'puissanceTotale' } : offert ? { genre: 'lance', dr: res.sl, garanti: true } : issueDuJetDIncantation(spell, res, effetCritique, cat));
  const lignes: EntreeDuJournal[] = [...resistance.lignes, ...(entree ? [entree] : [])];
  const aire = aireDuSort(get, caster, spell, pose?.centre ?? centreDirect, zoneSteps);
  const sourceSpell = sourceDuSort(get(), spell, caster, zoneSteps, cat);
  const dureeAllongee = () => dureeDuLancer(get, parLaDuree, spell, res.sl, Math.max(1, reglages.durationMult ?? 1), Math.max(0, reglages.durationBonusRounds ?? 0));
  const overcastDurationSteps = Math.max(0, reglages.overcastDurationSteps ?? 0); // EDOC 103 l.9-15
  const lancer = (): LancerDuSort => ({
    casterId: caster.id, spell, res, margeSurLeNi: marge, critWound: effetCritique === 'critique', // LDB 46 l.30
    duree: dureeAllongee(),
    overcastDamageSteps, overcastDurationSteps, drDOption,
    ...(reglages.chosenTableRolls != null ? { chosenTableRolls: reglages.chosenTableRolls } : {}),
    ...(reglages.formeChoisie ? { formeChoisie: reglages.formeChoisie } : {}),
    ...(sourceSpell ? { sourceSpell } : {}), ...(critique ? { critique } : {}), ...(aire ? { aire } : {}),
  });
  return {
    get, set, passe, cat, caster, ciblesDuLancer, spell, res, missile, reglages, drDOption, battle, perdu, critique, armesTenues, reserveServie, composantEngage, contrecoups, targets, ancre, contactDe, objetDe, frappees,
    overcastDamageSteps, overcastDurationSteps, evaluer, centreDirect, voisins, marge, sourceSpell, portee, lignes, dureeAllongee, lancer,
    /** Le Sort est lancé, et nul Contre-sort ne l'a défait. */
    porte: res.cast && !res.dispelled,
    renonce: pose === null,
    /** La part que l'autre lanceur a lancée, ou celle-ci qui l'attend. VDM 98 l.37 */
    autre, partSeule: uni && !autre,
    isSort: !castInfoIsPrayer(spell) && !estUneRune(spell),
    zoneMod: (t: Combatant): number => modDeZoneContre(portee, t, cat),
    /** DR du Sort tel que le subit `t`. */
    slFor: (t: Combatant): number => drDuSortContre(portee, t, cat),
    /** Une cible qu'une option de Portée, non prise, admettait au ciblage. */
    horsDePortee: horsDeSaPortee({ get, caster, sort }),
    /** Les groupes d'options de Surincantation que le lanceur a pris. */
    groupes: res.cast && !res.dispelled ? groupesPris(optionsDuLancement(caster, spell, cat), reglages.optionsDeSurincantation, drDOption) : [],
    /** Les Blessures que ce lancement inflige, toutes cibles réunies. TOS 28 l.5 */
    infligees: 0,
  };
}

/** Les cibles qu'un Sort retient de celles de son lancer : toutes, celles que son filtre admet, ou le lanceur seul quand aucune
 *  n'est un ennemi. CRB 067 l.350 */
function ciblesDuSort({ get, caster, spell, ciblesDuLancer, jete, pose }: {
  get: Get; caster: Combatant; spell: SortJoue; ciblesDuLancer: readonly Combatant[]; jete: ResultatDuJet; pose: ReglagesDuLancement['pose'];
}): readonly Combatant[] {
  const cat = get().catalogue;
  if (spell.target?.kind === 'area' && spell.target.lanceurSansEnnemi && !ciblesDuLancer.some((c) => effectivelyHostile(caster, c))) return [caster];
  const affects = pose ? undefined : filtreHorsPoseDuSort(spell);
  if (!affects) return ciblesDuLancer;
  const drPour = (c: Combatant): number => spellSLFor(sousLaResistance(jete, [c], spell, cat).res.sl, c, undefined, cat, auDomaineDuLancement(caster, spell, cat));
  return ciblesDuLancer.filter((c) => evalCondition(affects, combatConditionCtx(c, { caster, now: get().gameTime, centreDeZone: centreDirectDeLaZone(get, spell, caster, ciblesDuLancer[0]), issue: issueDeMarge(drPour(c)) }, faitsDuLieu(get))));
}

/** Une cible est-elle au-delà de la Portée que `sort` a sans ses options ? */
function horsDeSaPortee({ get, caster, sort }: { get: Get; caster: Combatant; sort: SortJoue }): (t: Combatant) => boolean {
  const { battle, scene, catalogue: cat } = get();
  const sansOption = battle && !sort.initiales && optionsDePortee(caster, sort, cat).length ? porteeDuSort(caster, sort, echelleDe(scene), cat) : null;
  return (t) => sansOption !== null && !!caster.pos && !!t.pos && distanceDeCombat(get().scene, caster, t, get().catalogue) > sansOption;
}

/** Le Sort sans cible se dit, et les options prises se paient avant ses effets. LDB 47 l.17, l.28 */
function payerLesOptions({ get, set, cat, caster, spell, res, targets, renonce, porte, partSeule, autre, groupes, lignes }: Lancement): void {
  if (porte && partSeule) {
    caster.partDeSort = { sort: spell.id, domaine: garanti(domaineDuLancement(caster, spell, cat), spell.id, 'Domaine de la part'), minute: get().gameTime };
    lignes.push(entreeDeSansObjet(dataLabel(spell.label), { motif: 'partDeSortSeule' }));
    return;
  }
  if (porte && autre) autre.partDeSort = undefined;
  if (res.cast && (renonce || (!targets.length && !agitApresSaPose(spell)))) lignes.push(entreeDeSansObjet(dataLabel(spell.label), { motif: renonce ? 'sortRenonce' : 'zoneSansCible' }));
  for (const { price: prix, source } of groupes) {
    if (!prix) continue;
    lignes.push(entreeDEtapeDuSort({ etape: 'prixDeSurincantation', lanceur: { id: caster.id, nom: nomDe(caster) }, source }), ...coutDuLancement(get, set, caster, prix, source));
  }
}

/** Le lanceur emploie son composant, la malepierre qu'il porte, le parchemin qu'il lit et la Chance que coûte un Sort sans Test ; rend `true` quand un composant a servi, dont
 *  ceux qu'a payés un Rituel. EDOC 084 l.36 ; LDB 46 l.114, l.116, l.176 ; ADE II 21 l.416-422, l.463 ; VDM 10 l.163-165, VDM 12 l.27 ; VDM 74 l.9-17, VDM 77 l.26 */
function employerLesComposants({ get, set, cat, caster, spell, res, isSort, composantEngage, reglages, lignes }: Lancement): boolean {
  if (reglages.garanti) return false;
  const composant = reglages.rituel && !spell.lecture ? !!spell.ritual?.composants?.length : isSort && (spell.lecture !== undefined || composantEngage || (!objetAuLieuDuComposant(caster, res.sources, !!get().battle, cat) && useSpellComponent(caster, spell.id, lignes, cat, get())));
  if (isSort) faimALIncantation(get, set, caster, spell, composant, lignes);
  const malepierre = res.malepierreConsumed ? malepierreItemOf(caster) : undefined;
  consumeMalepierre(caster, res.malepierreConsumed, cat);
  if (malepierre && !maitriseLaMalepierre(caster, cat)) runConsumable(get, set, caster, malepierre);
  if (spell.lecture && 'fortune' in spell.lecture) depenserLaChance(caster, get, set, (depense) => depense(), spell.lecture.fortune);
  const parchemin = spell.lecture?.uid !== undefined && (res.cast || res.dispelled) ? caster.items?.find((i) => i.uid === spell.lecture!.uid) : undefined;
  if (parchemin) {
    const { perdu, suites } = payerLUsage(get, set, caster, parchemin, undefined, spell.id);
    lignes.push(...perdu, ...suites);
    const effets = effetsDeLaLecture(parchemin, objetDuNarratif(get().campaignNarratif, cat), cat);
    if (effets) runConsumable(get, set, caster, parchemin, { flow: effets });
  }
  return composant;
}

/** Ce que le Test du lancement lui vaudra de contrecoups (`suites`), et de quoi les jouer. */
type TestDuLancement = ReturnType<typeof jugerLeTest>;
function jugerLeTest({ get, set, cat, caster, spell, res, critique, isSort, reserveServie, contrecoups, targets, lignes }: Lancement, composant: boolean) {
  const imposee = spell.lecture && 'sansTest' in spell.lecture ? spell.lecture.imparfaite : undefined;
  const reussi = evaluateTest(res.roll, cibleBrute(res), undefined, getTestPolicy(cat)).success;
  const absorbee = critique ? sourceDeLaCapacite(caster, 'castNoMiscastOnDouble', cat) : undefined;
  if (absorbee) lignes.push(entreeDeSansObjet(nomDe(caster), { motif: 'imparfaiteAbsorbee', par: absorbee }));
  // LDB 46 l.28, l.88, l.135 ; SHP 06 l.23
  const echecApresFocalisation = reserveServie && !res.sansTest && incantationFocaliseeEchouee(res, cat);
  const propre = isSort && (imposee || (critique && !absorbee) || res.isFumble || echecApresFocalisation) ? 'mineure' : null;
  const divinite = diviniteDeLaPriere(caster, spell.id, cat);
  const inscription = spell.inscription === undefined ? undefined : { uid: spell.inscription, sort: { id: spell.id } };
  // Les `targetOps` d'une rangée visent les cibles du lancement. LDB 40 l.64 ; #6733
  const options: OptionsDeLImparfaite = { targetIds: targets.map((t) => t.id), ...(divinite ? { divinite } : {}), ...(inscription ? { inscription } : {}) };
  const issues = new Set<ReturnType<typeof declencherLImparfaite>['issue']>();
  return {
    reussi, inscription, options, issues,
    optionsDuSort: { ...regimeDuSort(caster, contrecoups, spell, composant && !imposee, cat), dr: res.sl, ...(spell.grimoire ? { grimoire: spell.grimoire } : {}) },
    suites: suitesDuTest(get, caster, testAuLieu('incantation', castInfo(spell)), contrecoups, { propre, roll: res.roll, reussi, composant }, !isSort || res.sansTest),
    contrecoup: (severite: MiscastSeverity, opts: OptionsDeLImparfaite): EntreeDuJournal[] => {
      const { lignes: siennes, issue } = declencherLImparfaite(get, set, caster, severite, { ...opts, ...options });
      issues.add(issue);
      return siennes;
    },
  };
}

/** Le Domaine d'un Sort lancé : ce qu'il coûte au profanateur, et l'Avantage d'une cible que le même Domaine a déjà visée ce Round.
 *  LDB 46 l.126-128 ; LRCC 23 l.105 ; LDB 47 l.307 ; VDM 10 l.126 */
function signerLeDomaine({ get, cat, caster, spell, res, battle, isSort, ancre, targets, contactDe, lignes }: Lancement): void {
  const domaine = auDomaineDuLancement(caster, spell, cat).domain?.id;
  if (!res.cast || !domaine) return;
  lignes.push(...chatierLeProfanateur(caster, cat, domaine));
  if (!battle || !isSort) return;
  const marques = battle.domainCasts ?? [];
  if (ancre && marques.some((m) => m.targetId === ancre.id && m.domain === domaine)) {
    const gain = campGain(get, caster, 1, 'sortDuMemeDomaine');
    if (gain) lignes.push(entreeDeFait(caster, gain, { entite: { kind: 'domaine', id: domaine } }));
  }
  const affectees = regleActive('magie-vdm-incantation', cat) ? targets.filter((t) => !contactManque(contactDe(t))) : targets;
  battle.domainCasts = [...marques, ...affectees.map((t) => ({ targetId: t.id, domain: domaine }))];
}

/** Pose la zone d'un Sort lancé, ou ce qu'il laisse derrière lui quand il agit après sa pose. */
function poserSaZone({ get, set, caster, spell, res, porte, renonce, reglages, ancre, centreDirect, slFor, drDOption, lancer, lignes }: Lancement): void {
  if (!porte || renonce) return;
  const { pose = reglages.rituel?.portail?.seuil, overcastZoneSteps: paliers = 0, overcastRangeSteps = 0 } = reglages;
  if (agitApresSaPose(spell)) {
    poserApresLeLancer(get, set, caster, lancer(), { zone: paliers, range: overcastRangeSteps }, pose?.centre ?? (ancre?.pos && { ...ancre.pos, altitude: ancre.altitude }), lignes);
    return;
  }
  poserLaZoneDuSort(get, set, caster, ancre, centreDirect, {
    pose: pose ?? undefined,
    paliers,
    drs: { issue: issueDeMarge(!pose && ancre ? slFor(ancre) : res.sl), drDIncantation: res.sl, drDOption },
    lancer: lancer(),
    jet: res.roll,
  }, lignes);
}

/** Le lancer touche `t` sans Projectile. */
function appliquerSansTouche(l: Lancement, t: Combatant, sort: SortJoue = l.spell): void {
  const { get, set, caster, portee, reglages } = l;
  const avant = t.wounds.current;
  l.lignes.push(...appliquerLeLancerSurCible(get, set, caster, t, { ...l.lancer(), ...(sort === l.spell ? {} : { spell: sort, critWound: false }) }, portee, { contact: l.contactDe(t), opp: reglages.opposedOutcome?.[t.id], horsDePortee: l.horsDePortee(t), ...l.objetDe(t) }));
  l.infligees += Math.max(0, avant - t.wounds.current);
}

/** Une touche de Projectile sur `t`, comptée sur les Blessures de son jet quand sa fenêtre la suspend. */
function frapperAuProjectile(l: Lancement, t: Combatant, touche: ToucheDeProjectile): ToucheAppliquee {
  const appliquee = appliquerTouchePourCible(l.get, l.set, t, touche);
  l.infligees += appliquee.issue.startsWith('suspendue') ? touche.mres.woundsLost ?? 0 : appliquee.blessures;
  l.lignes.push(...appliquee.lignes);
  return appliquee;
}

/** Les autres cibles de la Zone jouent leur propre touche. LDB 48 l.250 ; CRB 071 l.207 */
function toucherLesVoisins({ get, set, caster, porte, spell, voisins, centreDirect, reglages, lignes }: Lancement, toucher: (t: Combatant, sort: SortJoue) => void): void {
  if (!porte || !spell.voisins) return;
  lignes.push(...detruireLesHordesVoisines(get, set, caster, spell, centreDirect ?? reglages.pose?.centre, reglages.overcastZoneSteps ?? 0));
  const sort = sortDesVoisins(spell, spell.voisins);
  for (const t of voisins) toucher(t, sort);
}

/** Le Projectile frappe sa cible, puis celles de la Surincantation au même jet, les voisines, et rebondit. LDB 46 l.104 ; LDB 47 l.28-31, l.338 ;
 *  CRB 070 l.467 */
function toucherAuProjectile(l: Lancement): void {
  const { get, set, cat, caster, res, targets, ancre, frappees, zoneMod, contactDe, objetDe } = l;
  const [premiere, ...autres] = frappees;
  const lance = l.lancer();
  const rebond = premiere && rebondDeclare(get, caster, lance, targets, premiere);
  if (ancre && caster.pos && ancre.pos && caster.id !== ancre.id) set((s: Jeu) => avecLesCapsDuGeste(s, [[caster, ancre], [ancre, caster]]));
  const toucheInitiale = premiere && { ...toucheDuLancer(lance, premiere, res, zoneMod(premiere), contactDe(premiere)), ...objetDe(premiere), ...(rebond ? { rebond } : {}) };
  const initiale = premiere && toucheInitiale && frapperAuProjectile(l, premiere, toucheInitiale);
  if (res.cast) {
    for (const t of targets) if (!isOutOfAction(t, cat)) emitCombatEvent('onStartled', { get, set, battle: get().battle, self: t, sink: (entree) => l.lignes.push(entree), triggerCtx: { startleCause: 'magic' } });
    for (const t of autres) frapperAuProjectile(l, t, { ...toucheDuLancer(lance, t, l.evaluer(t, res), zoneMod(t), contactDe(t)), ...objetDe(t) });
    for (const t of targets) if (!frappees.includes(t)) appliquerSansTouche(l, t);
  }
  toucherLesVoisins(l, (t, sort) => {
    if (sort.damage === undefined) return appliquerSansTouche(l, t, sort);
    const mres = evaluateMissile(caster, t, sort, res, undefined, l.overcastDamageSteps, cat);
    frapperAuProjectile(l, t, { ...toucheDuLancer(lance, t, mres, zoneMod(t)), spell: structuredClone(sort), critWound: false });
  });
  // Suspendue, la touche initiale rebondit à sa reprise, sur des Blessures à jour.
  if (initiale?.touche) l.lignes.push(...jouerLeRebond(get, set, initiale.touche, initiale.blessures));
  poserSaZone(l);
}

/** Le Sort agit sur ses cibles sans Projectile : ses effets, le bâtiment qu'il emmène, son Souffle, sa zone. */
function toucherSansProjectile(l: Lancement): void {
  const { get, set, caster, spell, res, targets, ancre, battle } = l;
  if (res.cast) {
    const emmene = spellEffectOps(spell.effects).some((o) => o.op === 'teleport'); // le bâtiment suit la structure visée
    const batiment = emmene ? [] : targets.flatMap((t) => resteDuBatiment(get(), spell, t));
    for (const t of [...targets, ...batiment]) {
      if (decorTropGrand(get(), caster, spell, res.sl, t)) castRefused(get, set, caster, { motif: 'sansObjetVise', sort: { id: spell.id } });
      else appliquerSansTouche(l, t);
    }
    for (const nu of batiment.filter((c) => c.effondree && !inBattleId(get().battle, c.id))) collapseStructure(get, set, nu);
    toucherLesVoisins(l, (t, sort) => appliquerSansTouche(l, t, sort));
    if (l.porte) l.lignes.push(...ouvrirEntreLesCibles(get, set, caster, l.lancer(), targets));
    if (spell.breathAttack && ancre) soufflerDuSort(l, spell.breathAttack, ancre);
    poserSaZone(l);
  }
  if (!battle || !ancre) return;
  if (caster.pos && ancre.pos && caster.id !== ancre.id) set((s: Jeu) => avecLesCapsDuGeste(s, [[caster, ancre]]));
  bus.emit(EVT.ANIM_ATTACK, { from: caster.id, to: ancre.id, result: res, kind: 'spell', projectile: false, spell: spell.id, ...domaineDe(spell), defense: 'aucune' });
}

/** Le Souffle qu'un Sort donne à son lanceur, sur `ancre` et son cône. LDB 46 l.104 ; LDB 47 l.505 ; LDB 51 l.17 */
function soufflerDuSort({ get, set, passe, cat, caster, spell, res, battle, portee, marge, sourceSpell, drDOption, overcastDamageSteps, dureeAllongee, lignes }: Lancement, souffle: NonNullable<SortJoue['breathAttack']>, ancre: Combatant): void {
  if (!battle || !caster.pos) {
    lignes.push(entreeDeSansObjet(dataLabel(spell.label), { motif: 'zoneSansPlace' }));
    return;
  }
  const { type, def, indice } = souffleDuSort(caster, spell, souffle, { issue: issueDeMarge(res.sl), drDOption }, cat);
  journaliser(get, set, lignes.splice(0), 'sort', { actorId: caster.id });
  pousserLeSouffle(get, set, caster, {
    passe, cible: ancre.id, def, indice,
    projectile: { ...portee, sort: { id: spell.id, roll: res.roll, marge, ...dureeAllongee(), ...(sourceSpell ? { sourceSpell } : {}) }, missile: isMagicMissile(spell), overcastDamageSteps, source: overcastSourceOf(spell) },
  });
  if (!type) lignes.push(entreeDeSansObjet(nomDe(caster), { motif: 'souffleSansType' }));
}

/** Les contrecoups du Test : les ops de son dé, ses Incantations Imparfaites que les options prises n’écartent pas, et l'énergie
 *  étrangère d'un jet raté ; le Sort lu au grimoire joue ce que l'usage du livre déclenche, et tire en plus sur la table du livre à sa
 *  Maladresse. TOS 27 l.33 ; TOS 28 l.12 ; VDM 76 l.36, l.54 */
function subirLesContrecoups({ get, set, cat, caster, spell, res, isSort, groupes, reglages, infligees, lignes }: Lancement, { suites, optionsDuSort, contrecoup, reussi }: TestDuLancement): void {
  const epargnes = groupes.filter((g) => !g.siDegats || infligees > 0)
    .flatMap((g) => g.options.flatMap((o) => (o.epargne && reglages.optionsDeSurincantation?.includes(o.cle) ? [o.epargne] : [])));
  let epargne = jouerLesOpsDuDe(get, set, caster, suites.ops, epargnes.reduce<number>((n, e) => n + (e === 'tout' ? Infinity : e), 0));
  for (const { severite, zone, sansRemede } of epargnes.includes('tout') ? [] : suites.tirages) {
    lignes.push(...contrecoup(severite, { ...optionsDuSort, ...sujetsDuTirage(get, set, caster, zone), sansRemede, ...(spell.imparfaite ? { sortSubi: spell.imparfaite } : {}), ...(epargne ? { epargneDeCorruption: epargne } : {}) }));
    epargne = 0;
  }
  const livre = spell.grimoire && copieDeSort(cat) ? caster.items?.find((i) => i.uid === spell.grimoire) : undefined;
  if (livre) lignes.push(...utiliserLObjetPorte(get, set, caster, livre, null, spell.id));
  if (spell.grimoire && isSort && res.isFumble && regleActive('magie-vdm-incantation', cat)) {
    lignes.push(...applyMiscast(get, set, caster, 'grimoire', { sort: spell.id, grimoire: spell.grimoire }));
  }
  if (!isSort || res.sansTest || reussi) return;
  const domaine = auDomaineDuLancement(caster, spell, cat).domain?.id;
  lignes.push(...subirLEnergieEtrangere(get, set, caster, [domaine, ...energiesManiees(caster, cat)], suites.tirages.length ? domaine : undefined));
}

/** Le Sort raté joue son Flow d'échec, sauf celui d'un Rituel, qui le joue quand il finit (`poursuivreLeRituel`) ; le Sort qui ne se
 *  subit qu'une fois par Domaine marque ses cibles. LDB 43 l.91 ; EDOC 104 l.128 ; VDM 12 l.33 */
function jouerLEchec({ get, set, cat, caster, spell, res, reglages, critique, drDOption, sourceSpell, targets, contactDe, porte, lignes }: Lancement): void {
  if (spell.echec && !res.cast && !res.dispelled && !reglages.rituel) {
    const passe: PasseDuLancer = { sl: res.sl, maladresse: res.isFumble, critique, drDOption, duree: dureeDuLancer(get, caster, spell, res.sl), centreDeZone: reglages.pose?.centre, casesDeZone: reglages.pose?.cases, ...(sourceSpell ? { sourceSpell } : {}) };
    if (spellOps(spell.echec, 'target').length) for (const t of targets) lignes.push(...runCastFlow(get, set, t, caster, spellFlowFor(spell.echec, 'target'), ctxDuLancer(get, set, caster, spell, passe)));
    if (spellOps(spell.echec, 'caster').length) lignes.push(...runCastFlow(get, set, caster, caster, spellFlowFor(spell.echec, 'caster'), { ...ctxDuLancer(get, set, caster, spell, passe), ...(targets[0] ? { victime: targets[0] } : {}) }));
  }
  if (spell.once && porte) {
    const domaine = domaineDuLancement(caster, spell, cat) ?? '';
    for (const t of targets.filter((c) => !contactManque(contactDe(c)))) (t.sortsSubis ??= {})[spell.id] = [...new Set([...(t.sortsSubis[spell.id] ?? []), domaine])];
  }
}

/** Conclut l'inscription que visait ce lancement, sauf si son contrecoup attend un choix ; `false` : il n'en visait aucune. */
function conclureLInscriptionLancee({ cat, caster, res, lignes }: Lancement, { inscription, issues }: TestDuLancement): boolean {
  if (!inscription) return false;
  const perdue = !res.cast || issues.has('subie');
  if (perdue || !issues.has('aDecider')) conclureLInscription(caster, inscription, !perdue, lignes, cat);
  return true;
}

/** Ce que le Sort lancé fait à son lanceur, une fois par lancement : l'attribut de son Domaine, ce que ses Traits en tirent, et ses
 *  propres effets `on: 'caster'`, sauf s'il n'a touché personne. LDB 46 l.108 ; LRCC 23 l.105 ; CRB 070 l.35 ; CRB 071 l.507 */
function agirSurLeLanceur(l: Lancement): void {
  const { get, set, cat, caster, spell, res, battle, marge, infligees, sourceSpell, critique, drDOption, overcastDurationSteps, dureeAllongee, reglages, targets, lignes } = l;
  if (!res.cast) return;
  const duDomaine = flowDuDomaine(auDomaineDuLancement(caster, spell, cat), cat);
  if (duDomaine) runCombatFlow({ get, set, target: caster, caster, label: duDomaine.label, opsCtx: { auteurId: null, label: duDomaine.label, source: duDomaine.source, round: battle?.round } }, duDomaine.flow);
  lignes.push(...applyTriggeredEffects(get, caster, effetsDesAttributs(caster, spell, cat), 'onCastResolved', {
    set, issue: issueDeMarge(marge), woundsDealt: infligees, indice: spell.cn ?? undefined, sort: () => ({ ...dureeAllongee(), sourceSpellId: spell.id, ...(sourceSpell ? { sourceSpell } : {}) }),
  }));
  const sansPrise = targets.length > 0 && targets.every((t) => contactManque(l.contactDe(t)) || decorTropGrand(get(), caster, spell, res.sl, t));
  if (!aUnePasseDuLanceur(spell.effects) || sansPrise) return;
  const atteintes = () => targets.filter((t) => atteinteDuSort(get, caster, spell, t, { mres: res, zoneTalentMod: l.zoneMod(t), resiste: reglages.opposedOutcome?.[t.id]?.reussi }).atteint);
  const ctx = ctxDuLancer(get, set, caster, spell, {
    sl: l.slFor(caster), duree: dureeAllongee(), overcastDurationSteps, drDOption, chosenTableRolls: reglages.chosenTableRolls, sourceSpell, critique, formeChoisie: reglages.formeChoisie, centreDeZone: reglages.pose?.centre, casesDeZone: reglages.pose?.cases,
    ...(spell.ritual || targets.some((t) => t.id === caster.id) ? { objetVise: objetEnJeu(spell, objetsQueViseLeSort(get(), caster, caster, spell, { issue: issueDeMarge(marge), drDIncantation: res.sl, drDOption }), reglages.objetsVises?.[caster.id] ?? reglages.rituel?.objet) } : {}),
  });
  lignes.push(...runCastFlow(get, set, caster, caster, spellFlowFor(spell.effects, 'caster'), {
    ...ctx, ...(targets[0] ? { victime: targets[0] } : {}), ciblesDuSort: atteintes().map((t) => t.id), ciblesDesignables: ciblesDesignables(get, caster, spell, reglages.overcastRangeSteps ?? 0, atteintes),
  }));
}

/** La Colère que le Test d'une Prière attire, puis le Péché d'une Prière répétée sur les mêmes cibles. LDB 40 l.36 ; LDB 41 l.17 ; #5056 */
function prier({ get, set, cat, caster, spell, res, targets, lignes }: Lancement, { options }: TestDuLancement): void {
  lignes.push(...jouerLaColereDuTest(get, set, caster, { de: res.roll, maladresse: res.isFumble }, options));
  if (!res.cast) return;
  const cibleIds = targets.map((t) => t.id);
  const peches = pechesDeLaPriereRepetee(caster, spell.id, cibleIds, cat);
  if (peches.length) {
    lignes.push(...applyOps(caster, peches, { idNeuf: get().forgerUnId, auteurId: null, now: get().gameTime, catalogue: cat, sourceSpellId: spell.id }));
  }
  consignerLaPriere(caster, spell.id, cibleIds);
}

/** Ceux à qui le Sort s'en prend sont agressés, et les armes qu'il donne au lanceur sont portées. */
function provoquerLesCibles({ get, set, passe, cat, caster, spell, porte, reglages: { pose }, targets, armesTenues, lignes }: Lancement): void {
  const agresses = !spell.impactDiffere ? targets : pose?.cases ? occupants(get().scene, get().battle?.combatants ?? [], { centre: pose.centre, cases: pose.cases }, cat) : [];
  if (porte) for (const t of agresses.filter((c) => sortSEnPrendA(caster, c, spell, cat))) lignes.push(...jouerLAgression(get, set, passe, caster, t));
  const octroyees = armesNeuves(caster, armesTenues);
  if (octroyees.length) lignes.push(...jouerLePort(get, set, passe, caster, octroyees));
}

/** Les événements du lancement résolu, réussi ou non, ce qu'il a coûté au lanceur et à ses aidants, puis sa sortie : l'Action et le
 *  journal, et la suite de son Rituel. LDB 46 ; TOS 27 l.19 ; TT 11 l.108 ; VDM 12 l.33 */
function cloreLeLancement({ get, set, cat, caster, ciblesDuLancer, spell, res, battle, porte, ancre, reglages, perdu, lignes }: Lancement, suitesAvant: number): void {
  const { rituel, libre, aidants, garanti: offert } = reglages;
  const sink = (entree: EntreeDuJournal): void => { lignes.push(entree); };
  if (res.dispelled && !res.detourne && !rituel) emitCombatEvent('onSonSortDissipe', { get, set, battle, self: caster, attributs: effetsDesAttributs(caster, spell, cat), sink });
  if (porte && !castInfoIsPrayer(spell)) for (const cible of ciblesDuLancer) emitCombatEvent('onSortSubi', { get, set, battle, self: cible, sink, triggerCtx: { victim: caster } });
  emitCombatEvent('onCastResolved', { get, set, battle, self: caster, ...(porte ? { targets: ciblesDuLancer, sort: spell } : {}), sink, triggerCtx: { ...(ancre ? { victim: ancre } : {}), ...(porte ? { sortLance: spell } : {}) } });
  accueillirLesInvoques(get, set, caster.id, sink);
  if (porte) risquerLeSurmenage(set, caster, spell, reglages.drDeSurincantation ?? 0, cat);
  if (aidants?.length) lignes.push(...payerLesActions(get, set, aidants, entiteDAction('incantation')));
  if (offert) {
    set(touchActors(get()));
    journaliser(get, set, lignes, 'sort', { actorId: caster.id, extra: drainPendingLog(get, set) });
    bus.emit(EVT.SCENE_DIRTY);
    return;
  }
  if (!castInfoIsPrayer(spell)) noterLaMagieDuTour(get, set, caster, libre);
  if (perdu) lignes.push(entreeDeFait(caster, perdu, { entite: { kind: 'action', id: 'incantation-gratuite' } }));
  finishPlayerAction(get, set, { auteur: caster.id, ...(libre ? { action: 'incantation-gratuite' } : {}) }, lignes, 'sort', libre);
  if (rituel) {
    cloturer(get, set, comptePorteursDeSuite(get()) > suitesAvant ? MAIN_RENDUE : undefined, [porte ? { verbe: 'poursuivreLeRituel', rituel, etape: 'fin' } : { verbe: 'poursuivreLeRituel', rituel, etape: 'echec', issue: issueDeMarge(res.sl, res.isFumble) }]);
  }
  const minutes = battle ? 0 : minutesDePriere(get(), caster.id); // LDB 43 l.97
  if (minutes) cloturer(get, set, comptePorteursDeSuite(get()) > suitesAvant ? MAIN_RENDUE : undefined, [{ verbe: 'avancerHorloge', minutes }]);
}
