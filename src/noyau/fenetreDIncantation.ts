/**
 * LA FENÊTRE D'INCANTATION EN DONNÉES (#3059) — ce que la fenêtre d'incantation montre, lu de l'état :
 * le Sort, son NI et sa Zone d'Effet, la ligne du jet (aperçu ou jet tombé), les réglages d'avant et d'après le jet
 * (ton de la Prière, forme de l'arme invoquée, effet d'Incantation Critique, Surincantation, jets sur le Tableau, pose
 * de la zone), chacun avec la raison qui le refuse, les fermetures de son jet, l'annulation et l'issue. Lecteur PUR,
 * partagé par l'écran d'incantation et par tout hôte qui lit la partie sans écran ; ses refus sont ceux que
 * les réglages du jet (`jetRegler('cascade', …)`, `reglagesDuCombat`) et la pose de la zone appliquent (`combat/fenetres.ts`).
 * Ses textes sortent du catalogue par `t()`.
 */
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { FermeturesDuJet } from './fluxDeJet/fermetures';
import { REGLAGE_DE_L_AXE, type ReglageDu } from './reglagesDuJet';
import type {
  IdDeCapDePoussee,
  IdDeChoixDeCibles,
  IdDeFormeConjuree,
  IdDOptionDuSort,
  IdDeDomaineDuLancement,
} from './designations';
import {
  capsDePousseeEnAttente,
  choixDeCiblesEnAttente,
  choixDeCiblesRetenu,
  domainesEnAttente,
  estCapDePoussee,
  optionsDeSurincantationEnAttente,
  optionsDuSortEnAttente,
  sortARegler,
  formesEnAttente,
  blessuresContreDREnAttente,
} from './reglagesDIncantation';
import { actorIn } from './monde/combatants';
import { aiDriven, influencesLocally } from './netOwnership';
import { fermeturesDuFlux } from './verbesOuverts';
import { magieDuLieu } from './magieDuLieu';
import { fermetureDuReglage } from './rollFlowSpecs';
import { formeDuLancer, surincantationRejugee } from './combat/incantation';
import { poseDuSupport } from './combat/supportDuSort';
import { capaciteDeCibles, candidatesDeLIncantation } from './combat/ciblesDeSurincantation';
import { castOvercastAxes, drDeSurincantation, effectiveSpellOf, optionsEnTrop } from './combat/surincantation';
import { contreSortAttendu } from './combat/contreSort';
import { libelleDuLancement, previewCast } from './combat/apercu';
import { ancreDeLaZdE, choixDuLancement } from '../engine/spellRange';
import { aUnNi, domaineDuLancement } from '../engine/grimoire';
import { chanceDeSurmenage, surmenageEncouru } from '../engine/surmenage';
import { libelleDuReglage } from './libelles';
import { gesteDuReglage, type ChoixNomme, type SelectionNommee } from './reglages';
import { effetDeLOption, nomDeLOption, prixDeLOption } from './codex/describe';
import { etapeDIncantationCourante, incantationCourante } from './etapeDIncantation';
import type { IncantationEnCours } from './pendings/incantation';
import {
  exclusionRompue,
  optionsPrises,
  type OptionDuLancement,
  nombreDePrises,
  prisesAuPlus,
} from '../engine/optionsDuLancement';
import { zoneNonPosee } from './targetingHolder';
import { libelleDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { dataLabel } from '../data/schemas/dataLabel';
import { catalogueDu } from '../engine/catalogueDu';
import type { SpellData } from '../data';
import { evaluateTest, cibleBrute } from '../engine/tests';
import {
  castAfterCrit,
  incantationCritique,
  castOvercastBudget,
  issueDuJetDIncantation,
  sortInfligeDesDegats,
  margeSurLeNi,
  castOvercastSurplus,
  coutDuPasDeSurincantation,
} from '../engine/testDeMagie';
import { castInfo, castInfoIsPrayer} from '../engine/canauxDeMagie';
import { castingNumberOf, type CritChoice, type FormeDeZdE } from '../engine/magic';
import type { TestDesigne } from '../engine/skills';
import type { Combatant } from '../engine/types';
import {
  cransDOption,
  missileOvercastDamageBonus,
  overcastSourceOf,
  SANS_SURINCANTATION,
  type OvercastAxis,
  drRestantsDeSurincantation,
  jetsSurLeTableauPermis,
} from '../engine/overcast';
import { echelleDe, estContinue } from '../geometry/grid';
import { t } from '../i18n';
import type { EntreeDuCoup } from '../engine/journal';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { coupDuProjectile } from '../engine/toucheResolue';
import { nouvelleLocalisationDuProjectile } from './combat/lancer';

type EtatDIncantation = Jeu & Partial<CatalogueDeLaPartie>;

/** Les effets d'Incantation Critique, dans l'ordre de la fenêtre. LDB 46 l.30-32 */
const EFFETS_CRITIQUES: readonly CritChoice[] = ['critique', 'puissance', 'ineluctable'];

/** Un pas de Surincantation sur un axe : les pas alloués (des DR pour l'option), les valeurs qu'il propose et ce qui refuse
 *  d'en rendre ou d'en allouer un. */
interface AxeDeSurincantation { axe: OvercastAxis; pas: number; valeurs: number[]; refusDeRendre: RaisonDuRefus | null; refusDAllouer: RaisonDuRefus | null }

/** La Surincantation d'un jet qui lance le Sort : le budget en pas, ce qu'il en reste, le coût d'un pas en DR, les axes
 *  que le Sort ouvre, la capacité de cibles supplémentaires et celles déjà désignées (choisies sur la carte en combat,
 *  parmi `candidats` hors combat), le bonus de Dégâts alloué, et les jets sur le Tableau ; pour un Sort à option, le
 *  surplus en DR et ce qu'il en reste (`option`). LDB 47 l.15-31 ; VDM 10 l.198 ; EDOC 103 l.15 */
interface SurincantationEnVue {
  budget: number;
  restant: number;
  coutDuPas: number;
  option: { restant: number; surplus: number } | null;
  axes: AxeDeSurincantation[];
  cibles: { capacite: number; designees: number; surLaCarte: boolean; candidats: string[] } | null;
  bonusDeDegats: number;
  jetsSurLeTableau: { choisis: number; max: number; refusDeDecliner: RaisonDuRefus | null; refusDeRefaire: RaisonDuRefus | null } | null;
  /** Le risque de surmenage, en %, des DR dépensés (`chanceDeSurmenage`) ; `null` pour qui ne le court pas. HEPG 39 l.13 */
  surmenage: number | null;
}

/** La ligne du jet du lanceur : le Test, sa valeur et ses modificateurs, la cible, et le d100 tombé (`null` avant). */
interface LigneDIncantation extends ReturnType<typeof previewCast> {
  label: string;
  jet: { roll: number; target: number; sl: number; success: boolean } | null;
}

/** La vue désigne les combattants par id, comme `fenetreDAttaque` ; ses valeurs sont explicites (`null`, jamais une clé
 *  `undefined`). Un réglage absent (`null`) est fermé maintenant (`fermetureDuReglage`) ; présent, chacune de ses
 *  options porte la raison qui la refuse. */
export interface FenetreDIncantation {
  lanceurId: string;
  cibleId: string;
  sortId: string;
  sort: string;
  priere: boolean;
  intitule: string;
  /** Le NI effectif : figé au jet, sinon celui que le jet opposera (`castingNumberOf`) ; `null` pour une Prière. */
  ni: number | null;
  surSoi: boolean;
  /** Le gabarit de la Zone d'Effet en cases, après la Surincantation : un disque de `cote` cases de côté, une ligne
   *  de `largeur` cases sur `longueur`, ou un mur de `longueur` cases ; et s'il reste à poser. LDB 47 l.15, l.28 ; LRCC 23 l.191, l.379 */
  zone: { forme: { kind: 'disque'; cote: number } | Exclude<FormeDeZdE, { kind: 'disque' }>; aPoser: boolean } | null;
  jete: boolean;
  /** Le Test du lanceur ; `null` quand le Sort part sans Test. ADE II 21 l.457, l.463 */
  ligne: LigneDIncantation | null;
  ton: ChoixNomme<boolean> | null;
  /** Le Domaine où le Sort est lancé, parmi ceux que le lanceur peut retenir (`domaine`). HEPG 35 l.29 ; HEPG 37 l.11 */
  domaine: ChoixNomme | null;
  /** L'effet retenu d'un Sort dont l'effet racine est un `choix`, nommé par son invite (`effetAuChoix`). VDM 57 l.74 */
  effet: ChoixNomme | null;
  /** Le cap des poussées au choix du Sort : à l'opposé du lanceur, ou l'un des huit caps (`directionDePoussee`). VDM 39 l.186 */
  direction: ChoixNomme | null;
  forme: ChoixNomme | null;
  cibles: ChoixNomme | null;
  critique: ChoixNomme<CritChoice> | null;
  /** Les Blessures à perdre contre autant de DR quand le Sort échoue ; aucune n'est retenue avant le choix, qui les perd.
   *  ADE II 21 l.450 */
  blessures: ChoixNomme<number> | null;
  surincantation: SurincantationEnVue | null;
  /** Les pas de Surincantation de chaque axe ouvert, en choix réglés (`REGLAGE_DE_L_AXE`, `valeursDeLAxe`), chaque pas
   *  avec la raison qui le refuse ; vide quand le jet n'ouvre aucun pas. LDB 47 l.15-17 */
  crans: ChoixNomme<number>[];
  /** Les options à prix fixe offertes au Sort lancé, chacune avec ce qui la refuse ; `null` sans option. LDB 47 l.17 */
  options: SelectionNommee | null;
  /** La pose de la zone après le jet (`jetRegler('cascade', 'carte', 'zone')`) : la raison qui la refuse ; `null` sans zone à poser. */
  pose: { refus: RaisonDuRefus | null } | null;
  /** Les fermetures du jet de l'étape (`fermeturesDuFlux`). */
  fermetures: FermeturesDuJet;
  /** Pourquoi l'annulation est refusée (`fermetures.cancel`), `null` si elle est offerte. */
  annulation: RaisonDuRefus | null;
  /** L'issue du jet (`issueDeLIncantation`), `null` avant le jet ou quand l'opposition l'annule. */
  issue: IssueDuLancer | null;
}

/** Ce que refuse le réglage `reglage` de l'incantation maintenant, en mots du joueur ; `null` : ouvert. La fermeture
 *  est celle que `jetRegler` applique (`fermetureDuReglage` : sa phase, puis son offre) ; la fenêtre et les refus de
 *  valeur ci-dessous la lisent ici. */
export function refusDuReglage(s: EtatDIncantation, reglage: ReglageDu<'cascade'>): RaisonDuRefus | null {
  const f = fermetureDuReglage(() => s, 'cascade', reglage, etapeDIncantationCourante(s)?.id);
  return f ? { motif: 'jetFerme', fermeture: f } : null;
}

/** Ce qui refuse l'effet d'Incantation Critique `choix` (`null` : offert) : le réglage fermé, ou la Blessure Critique
 *  d'un Sort qui n'inflige pas de Dégâts. LDB 46 l.30 ; LDB 47 l.451 */
export function refusDuChoixCritique(s: EtatDIncantation, choix: CritChoice): RaisonDuRefus | null {
  const ferme = refusDuReglage(s, 'effetCritique');
  if (ferme) return ferme;
  const pc = incantationCourante(s);
  const sort = pc && effectiveSpellOf(pc, actorIn(s, pc.casterId), catalogueDu(s));
  return choix === 'critique' && sort && !sortInfligeDesDegats(sort) ? { motif: 'sortSansDegats' } : null;
}

/** Ce qui refuse la forme `forme` (id de l'arme ou de la créature) : le réglage fermé, ou une forme que le sort n'offre pas
 *  au lanceur. LDB 47 l.319 ; LDB 48 l.23 */
export function refusDeLaForme(s: EtatDIncantation, forme: IdDeFormeConjuree): RaisonDuRefus | null {
  return refusDuReglage(s, 'formeConjuree') ?? (formesEnAttente(s).some((f) => f.id === forme) ? null : { motif: 'formeNonOfferte' });
}

/** Refus du choix de cibles dans la phase ou hors des options déclarées par le sort. */
export function refusDuChoixDeCibles(s: EtatDIncantation, id: IdDeChoixDeCibles): RaisonDuRefus | null {
  return refusDuReglage(s, 'choixDeCibles')
    ?? (choixDeCiblesEnAttente(s).some((option) => option.id === id) ? null : { motif: 'choixDeCiblesNonOffert' });
}

/** Refus de l'option du sort dans la phase ou hors de celles qu'il offre. VDM 57 l.74 */
export function refusDeLOptionDuSort(s: EtatDIncantation, id: IdDOptionDuSort): RaisonDuRefus | null {
  return refusDuReglage(s, 'effetAuChoix')
    ?? (optionsDuSortEnAttente(s).some((option) => option.id === id) ? null : { motif: 'optionDuSortNonOfferte' });
}

/** Refus du Domaine dans la phase ou hors de ceux offerts (`domainesEnAttente`). HEPG 35 l.29 */
export function refusDuDomaine(s: EtatDIncantation, id: IdDeDomaineDuLancement): RaisonDuRefus | null {
  return refusDuReglage(s, 'domaine') ?? (domainesEnAttente(s).some((d) => d.id === id) ? null : { motif: 'domaineNonOffert' });
}

/** Refus du cap de poussée dans la phase ou hors des caps offerts. VDM 39 l.186 */
export function refusDuCapDePoussee(s: EtatDIncantation, id: IdDeCapDePoussee): RaisonDuRefus | null {
  return refusDuReglage(s, 'directionDePoussee') ?? (estCapDePoussee(id) ? null : { motif: 'capDePousseeNonOffert' });
}

/** Refus de `n` Blessures perdues contre autant de DR, hors de la phase ou des bornes. ADE II 21 l.450 */
export function refusDesBlessuresContreDR(s: EtatDIncantation, n: number): RaisonDuRefus | null {
  return refusDuReglage(s, 'blessuresContreDR')
    ?? (Number.isInteger(n) && n >= 1 && n <= (blessuresContreDREnAttente(s)?.max ?? 0) ? null : { motif: 'blessuresHorsBornes' });
}

/** Ce que permet la Surincantation du lancement `pc` : `null` sans jet, sans lanceur ou sans Sort. */
function etatDeLaSurincantation(s: EtatDIncantation, cat: Catalogue, pc: IncantationEnCours | null = incantationCourante(s)) {
  const lanceur = pc && actorIn(s, pc.casterId);
  const sort = pc && effectiveSpellOf(pc, lanceur ?? undefined, cat);
  if (!pc?.result || !sort || !lanceur) return null;
  const budget = castOvercastBudget(sort, pc.result, pc.critChoice, lanceur, cat);
  const surplus = castOvercastSurplus(sort, pc.result, pc.critChoice, lanceur, cat) + (pc.tempete?.dr ?? 0);
  const coutDuPas = coutDuPasDeSurincantation(lanceur, sort, cat);
  const oc = pc.overcast ?? SANS_SURINCANTATION;
  const groupes = optionsDeSurincantationEnAttente(s);
  const drRestants = drRestantsDeSurincantation(coutDuPas, surplus, oc, optionsPrises(groupes, pc.optionsDeSurincantation));
  return { groupes, pc, resultat: pc.result, sort, lanceur, budget, surplus, coutDuPas, oc, drRestants, axes: castOvercastAxes(pc, sort, cat) };
}

/** Les valeurs que `axe` propose : de 0 au budget en pas, ou les crans en DR de l'option du Sort. LDB 47 l.15-17 */
const valeursDeLAxe = (e: NonNullable<ReturnType<typeof etatDeLaSurincantation>>, axe: OvercastAxis, cat: Catalogue): number[] =>
  axe === 'option' ? [0, ...cransDOption(e.sort, e.surplus, cat)] : Array.from({ length: e.budget + 1 }, (_, n) => n);

/** Ce qui refuse `pas` pas alloués à la Surincantation sur `axe` (la valeur de son réglage, `REGLAGE_DE_L_AXE`) : jet
 *  non lancé, lanceur d'un autre siège, axe que le Sort n'ouvre pas, aucun pas à rendre, DR hors des crans de l'option,
 *  condition de l'échelle non tenue, option exclusive prise, budget commun dépassé. LDB 47 l.15-17 ; TT 11 l.124 */
export function refusDuPasDeSurincantation(s: EtatDIncantation, axe: OvercastAxis, pas: number): RaisonDuRefus | null {
  const e = etatDeLaSurincantation(s, catalogueDu(s));
  if (!e) return { motif: 'jetFerme', fermeture: 'jetNonLance' };
  if (!influencesLocally(s, e.lanceur.id)) return { motif: 'jetFerme', fermeture: 'rangeeTemoin' };
  if (!e.axes.includes(axe)) return { motif: 'axeFerme' };
  if (!Number.isInteger(pas) || pas < 0) return { motif: 'aucunPasARendre' };
  if (axe === 'option' && pas > 0 && !cransDOption(e.sort, pas, catalogueDu(s)).includes(pas)) return { motif: 'horsCranDOption' };
  const echelle = axe === 'option' && pas > 0 ? e.groupes.find((g) => g.echelle && !g.ouvert)?.when : undefined;
  if (echelle) return { motif: 'conditionDOptionNonTenue', condition: echelle };
  if (exclusionRompue(e.groupes, e.pc.optionsDeSurincantation, pas > 0)) return { motif: 'surincantationExclusive' };
  if (pas > e.oc[axe] && e.drRestants < (pas - e.oc[axe]) * (axe === 'option' ? 1 : e.coutDuPas)) return { motif: 'surincantationEpuisee' };
  return null;
}

/** Ce qui refuse de tenir `cles` pour la liste des options de Surincantation prises : jet non lancé, lanceur d'un autre
 *  siège, zone déjà posée, option non offerte ou au-delà de son maximum (`prisesAuPlus`), seconde option ouverte par une marge, marge trop courte, condition
 *  non tenue d'une option qui s'ajoute, seconde zone ou
 *  second rebond, option exclusive avec une autre dépense, DR que les axes gardés ne laissent pas (`surincantationRejugee`). LDB 47 l.15-17 ; TOS 28 l.5 ; TT 11 l.124 */
export function refusDesOptionsDeSurincantation(s: EtatDIncantation, cles: readonly string[]): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  const e = etatDeLaSurincantation(s, cat);
  if (!e) return { motif: 'jetFerme', fermeture: 'jetNonLance' };
  if (!influencesLocally(s, e.lanceur.id)) return { motif: 'jetFerme', fermeture: 'rangeeTemoin' };
  if (e.pc.zone?.center || e.pc.tempete?.dr !== undefined) return { motif: 'axeFerme' };
  const prises = optionsPrises(e.groupes, cles);
  const aLaMarge = e.groupes.flatMap(({ marge, options }) => (marge === undefined ? [] : options.filter((o) => prises.includes(o)).map(() => marge)));
  if (prises.length !== cles.length || aLaMarge.length > 1 || prises.some((o) => nombreDePrises(cles, o.cle) > prisesAuPlus(o, e.lanceur, cat))) return { motif: 'choixHorsBornes' };
  if (aLaMarge.some((marge) => margeSurLeNi(e.resultat) < marge)) return { motif: 'surincantationEpuisee' };
  const nouvelles = prises.filter((o) => nombreDePrises(cles, o.cle) > nombreDePrises(e.pc.optionsDeSurincantation ?? [], o.cle));
  const condition = e.groupes.find((g) => !g.ouvert && g.options.some((o) => nouvelles.includes(o)))?.when;
  if (condition) return { motif: 'conditionDOptionNonTenue', condition };
  const apres = etatDeLaSurincantation(s, cat, surincantationRejugee(s, { ...e.pc, optionsDeSurincantation: prises.map((o) => o.cle) }));
  const pose = optionsEnTrop(prises, apres?.sort.effects, etatDeLaSurincantation(s, cat, { ...e.pc, optionsDeSurincantation: [] })?.sort.effects);
  if (pose) return { motif: 'poseEnDouble', pose };
  if (exclusionRompue(e.groupes, cles, Object.values(apres?.oc ?? {}).some(Boolean))) return { motif: 'surincantationExclusive' };
  return apres && apres.drRestants < 0 ? { motif: 'surincantationEpuisee' } : null;
}

/** Ce qui refuse la pose de la zone (`on`) ou le retour à la fenêtre (`!on`) : aucune zone à poser hors combat, jet non
 *  lancé, Sort qui ne part pas (`castAfterCrit`), lanceur d'un autre siège. LDB 47 l.15, l.28 ; LDB 46 l.31 */
export function refusDeLaPose(s: EtatDIncantation, on: boolean): RaisonDuRefus | null {
  const pc = incantationCourante(s);
  if (!zoneNonPosee(pc) || !s.battle) return { motif: 'jetFerme', fermeture: 'nonOffert' };
  if (!on) return pc.zone.placing ? null : { motif: 'jetFerme', fermeture: 'nonOffert' };
  const spell = effectiveSpellOf(pc, actorIn(s, pc.casterId), catalogueDu(s));
  if (!spell || ancreDeLaZdE(spell) !== 'point') return { motif: 'jetFerme', fermeture: 'nonOffert' };
  if (!pc.result) return { motif: 'jetFerme', fermeture: 'jetNonLance' };
  if (!castAfterCrit(pc.result, pc.critChoice)) return { motif: 'sortNonLance' };
  return influencesLocally(s, pc.casterId) ? null : { motif: 'jetFerme', fermeture: 'rangeeTemoin' };
}

/** Le réglage `reglage` se montre : ouvert, ou refusé au seul siège qui ne pilote pas le lanceur (`rangeeTemoin`). */
const seMontre = (s: EtatDIncantation, reglage: ReglageDu<'cascade'>): boolean => {
  const f = fermetureDuReglage(() => s, 'cascade', reglage, etapeDIncantationCourante(s)?.id);
  return !f || f === 'rangeeTemoin';
};

/** La Surincantation en vue, `null` quand le jet n'ouvre aucun pas et que le Sort lancé n'a ni option, ni cible au-delà de la première. LDB 47 l.15-17 */
function surincantationEnVue(s: EtatDIncantation, cat: Catalogue): SurincantationEnVue | null {
  const e = etatDeLaSurincantation(s, cat);
  // Le moteur alloue seul la Surincantation du lanceur qu'il conduit (`aiOvercastPlan`).
  const aOption = !!e && e.axes.includes('option') && valeursDeLAxe(e, 'option', cat).length > 1;
  if (!e || aiDriven(s, e.lanceur)) return null;
  const { pc, sort, lanceur, oc } = e;
  const domaine = domaineDuLancement(lanceur, sort, cat);
  const lance = castAfterCrit(e.resultat, pc.critChoice);
  const aPrixFixe = lance && e.groupes.some((g) => g.options.length);
  const capacite = lance ? capaciteDeCibles(sort, oc.targets, lanceur, cat) : 0;
  if (!aPrixFixe && !capacite && ((e.budget <= 0 && !aOption) || !e.axes.length)) return null;
  const source = overcastSourceOf(sort);
  const tableau = refusDuReglage(s, 'jetsDeTable');
  const jetsPermis = jetsSurLeTableauPermis(source, oc.duration, cat);
  const choisis = pc.chosenTableRolls ?? jetsPermis;
  return {
    budget: e.budget,
    restant: Math.floor(e.drRestants / e.coutDuPas),
    coutDuPas: e.coutDuPas,
    option: aPrixFixe || e.axes.includes('option') ? { restant: e.drRestants, surplus: e.surplus } : null,
    axes: e.axes.map((axe) => {
      const valeurs = valeursDeLAxe(e, axe, cat);
      const rang = valeurs.indexOf(oc[axe]);
      return {
        axe, pas: oc[axe], valeurs,
        refusDeRendre: refusDuPasDeSurincantation(s, axe, valeurs[rang - 1] ?? -1), refusDAllouer: refusDuPasDeSurincantation(s, axe, valeurs[rang + 1] ?? e.surplus + 1),
      };
    }),
    cibles: capacite > 0
      ? {
          capacite, designees: pc.extraTargetIds?.length ?? 0, surLaCarte: !!s.battle,
          candidats: candidatesDeLIncantation(s, { ...pc, overcast: oc }, lanceur, sort).map((c) => c.id),
        }
      : null,
    surmenage: surmenageEncouru(lanceur, domaine, cat) ? chanceDeSurmenage(lanceur, domaine, drDeSurincantation(lanceur, pc, sort, cat), cat) : null,
    bonusDeDegats: missileOvercastDamageBonus(source, oc.damage, cat) ?? 0,
    jetsSurLeTableau: !seMontre(s, 'jetsDeTable')
      ? null
      : {
          choisis, max: jetsPermis,
          refusDeDecliner: tableau ?? (choisis > 0 ? null : { motif: 'aucunJetADecliner' }),
          refusDeRefaire: tableau ?? (choisis < jetsPermis ? null : { motif: 'tousLesJetsFaits' }),
        },
  };
}

/** L'option de Surincantation `o`, nommée `option` avec son coût, en une ligne : ce qu'elle fait et le prix de son groupe.
 *  LDB 47 l.17 */
function libelleDeLOption(o: OptionDuLancement, option: string, prix: Parameters<typeof prixDeLOption>[0] | undefined, cat: Catalogue): string {
  const effet = effetDeLOption(o, [], cat);
  return prix ? t('codex.surincantation.optionEffetEtPrix', { option, effet, prix: prixDeLOption(prix, [], cat) }) : t('codex.surincantation.optionEtEffet', { option, effet });
}

/** Le NI que `lanceur` opposera au lancement de `sort`, grimoire compris (`castingNumberOf`) ; `null` pour une Prière ou sans NI chiffré. LDB 46 l.24 */
export function niDuSortPour(s: EtatDIncantation, lanceur: Combatant, sort: SpellData, cat: Catalogue = catalogueDu(s)): number | null {
  if (castInfoIsPrayer(sort) || !aUnNi(sort, cat)) return null;
  const effectif = effectiveSpellOf({ spellId: sort.id, ...poseDuSupport({ ...s, catalogue: cat }, lanceur, sort, undefined) }, lanceur, cat) ?? sort;
  return castingNumberOf(effectif, magieDuLieu(s, lanceur), [], lanceur, cat) ?? null;
}

/** Ce que la fenêtre offre pour `o`, `prises` tenues : la prendre ou la rendre, d'une unité à la fois, ses prises et son
 *  maximum dits, si elle se prend plusieurs fois. LDB 47 l.17 */
function lignesDeLOption(o: OptionDuLancement, prises: readonly string[], prix: Parameters<typeof prixDeLOption>[0] | undefined, lanceur: Combatant, cat: Catalogue): Pick<SelectionNommee['options'][number], 'valeur' | 'libelle'>[] {
  const n = nombreDePrises(prises, o.cle);
  const rendue = prises.filter((_, i) => i !== prises.lastIndexOf(o.cle));
  if (!o.chaque) return [{ valeur: n ? rendue : [...prises, o.cle], libelle: libelleDeLOption(o, nomDeLOption(o, cat), prix, cat) }];
  const max = prisesAuPlus(o, lanceur, cat);
  const compte = max === Infinity ? String(n) : t('ecran.jauge', { courant: n, max });
  return [
    { valeur: [...prises, o.cle], libelle: libelleDeLOption(o, t('incantation.option.prendre', { option: nomDeLOption({ ...o, max: undefined }, cat), compte }), prix, cat) },
    ...(n ? [{ valeur: rendue, libelle: t('incantation.option.rendre', { option: o.label, compte }) }] : []),
  ];
}

/** La fenêtre de l'incantation que joue l'étape courante, `null` hors d'elle. PUR. */
export function fenetreDIncantation(s: EtatDIncantation): FenetreDIncantation | null {
  const pc = incantationCourante(s);
  if (!pc) return null;
  const lanceur = actorIn(s, pc.casterId);
  const cible = actorIn(s, pc.targetId);
  const cat = catalogueDu(s);
  const sort = effectiveSpellOf(pc, lanceur ?? undefined, cat);
  if (!lanceur || !cible || !sort) return null;
  const res = pc.result;
  const priere = castInfoIsPrayer(sort);
  const montre = (reglage: ReglageDu<'cascade'>): boolean => seMontre(s, reglage);
  const choix = <V extends string | number | boolean>(reglage: ReglageDu<'cascade'>, choisie: V | null, options: ChoixNomme<V>['options']): ChoixNomme<V> =>
    ({ geste: gesteDuReglage('cascade', reglage), libelle: libelleDuReglage('cascade', reglage, cat), choisie, options });
  const ni = res?.niRequired ?? castingNumberOf(sort, magieDuLieu(s, lanceur), pc.rituel?.niMods, lanceur, cat) ?? null;
  const forme = pc.zone ? formeDuLancer(s, pc, sort, lanceur, cat) : null;
  const zoneAPoser = zoneNonPosee(pc) && ancreDeLaZdE(sort) === 'point';
  const jet = res ? { roll: res.roll, target: res.target, sl: res.sl, success: evaluateTest(res.roll, cibleBrute(res), undefined, undefined, cat).success } : null;
  // Un jet que sa garde fait manquer ne se lit plus (`gardesDuTest.manqueePar`). VDM 75 l.211
  const apercu = castInfo(sort).sansTest || res?.sansTest ? null : previewCast(s, pc, lanceur, cible, sort, jet, cat);
  const auLancement = choixDuLancement(sortARegler(pc, cat)?.effects);
  const formes = formesEnAttente(s);
  const optionsDeCibles = choixDeCiblesEnAttente(s);
  const valeurDeCibles = choixDeCiblesRetenu(optionsDeCibles, pc.choixDeCibles)?.id ?? null;
  const refusDesCibles = refusDuReglage(s, 'choixDeCibles');
  const refusDeForme = refusDuReglage(s, 'formeConjuree');
  const fermetures = fermeturesDuFlux(s, 'cascade', etapeDIncantationCourante(s)?.id);
  const surincantation = surincantationEnVue(s, cat);
  const groupes = surincantation ? optionsDeSurincantationEnAttente(s) : [];
  const prises = pc.optionsDeSurincantation ?? [];
  return {
    lanceurId: lanceur.id,
    cibleId: cible.id,
    sortId: sort.id,
    sort: sort.label,
    priere,
    intitule: t(priere ? 'incantation.titrePriere' : 'incantation.titre'),
    ni: castInfo(sort).requireNI ? ni : null,
    surSoi: lanceur.id === cible.id,
    zone: forme ? { forme: forme.kind === 'disque' ? { kind: 'disque', cote: forme.rayon * 2 + (estContinue(echelleDe(s.scene)) ? 0 : 1) } : forme, aPoser: zoneAPoser } : null,
    jete: !!res,
    ligne: apercu && {
      label: libelleDuLancement(sort, ni),
      ...apercu,
      jet,
    },
    // LDB 40 l.40-42
    ton: montre('discret')
      ? choix('discret', !!pc.discreet, [
          { valeur: false, libelle: t('incantation.ton.aVoixHaute'), refus: refusDuReglage(s, 'discret') },
          { valeur: true, libelle: t('incantation.ton.discretement'), refus: refusDuReglage(s, 'discret') },
        ])
      : null,
    domaine: montre('domaine')
      ? choix('domaine', sort.domain?.id ?? null, domainesEnAttente(s).map((d) => ({ valeur: d.id, libelle: d.label, refus: refusDuReglage(s, 'domaine') })))
      : null,
    effet: montre('effetAuChoix') && auLancement
      ? { ...choix('effetAuChoix', pc.effetAuChoix ?? optionsDuSortEnAttente(s)[0]?.id ?? null, optionsDuSortEnAttente(s).map((option) => ({
          valeur: option.id, libelle: dataLabel(option.label), refus: refusDuReglage(s, 'effetAuChoix'),
        }))), libelle: dataLabel(auLancement.noeud.invite) }
      : null,
    direction: montre('directionDePoussee')
      ? choix('directionDePoussee', pc.directionDePoussee ?? 'loin', capsDePousseeEnAttente(s).map((cap) => ({
          valeur: cap.id, libelle: cap.label, refus: refusDuReglage(s, 'directionDePoussee'),
        })))
      : null,
    // LDB 47 l.319 ; LDB 48 l.23
    forme: montre('formeConjuree')
      ? choix('formeConjuree', pc.formeChoisie ?? null, formes.map((f) => ({
          valeur: f.id,
          libelle: f.de === 'creatures' ? libelleDe('creatures', f.id, cat) : t('incantation.forme', {
            arme: refLabel('trappings', { id: f.id }, undefined, cat),
            groupe: libelleDe('weaponGroups', f.groupe, cat),
          }),
          refus: refusDeForme,
        })))
      : null,
    cibles: montre('choixDeCibles')
      ? choix('choixDeCibles', valeurDeCibles, optionsDeCibles.map((option) => ({
          valeur: option.id, libelle: option.label, refus: refusDesCibles,
        })))
      : null,
    // LDB 46 l.26-32 : aucun effet n'est retenu tant que le lanceur n'a pas choisi.
    critique: montre('effetCritique')
      ? choix('effetCritique', pc.critChoice ?? null, EFFETS_CRITIQUES.map((c) => ({
          valeur: c, libelle: t(`valeur.${c}`), refus: refusDuChoixCritique(s, c),
        })))
      : null,
    blessures: montre('blessuresContreDR')
      ? choix<number>('blessuresContreDR', null, Array.from({ length: blessuresContreDREnAttente(s)?.max ?? 0 }, (_, i) => ({
          valeur: i + 1, libelle: String(i + 1), refus: refusDuReglage(s, 'blessuresContreDR'),
        })))
      : null,
    surincantation,
    crans: (surincantation?.axes ?? []).map(({ axe, pas, valeurs }) => choix(REGLAGE_DE_L_AXE[axe], pas, valeurs.map((n) => ({
      valeur: n, libelle: axe === 'option' ? t('incantation.cranDOption', { dr: n }) : String(n), refus: refusDuPasDeSurincantation(s, axe, n),
    })))),
    options: groupes.some((g) => g.options.length)
      ? {
          geste: gesteDuReglage('cascade', 'optionsDeSurincantation'), libelle: libelleDuReglage('cascade', 'optionsDeSurincantation', cat), choisies: [...prises],
          options: groupes.flatMap(({ price: prix, options }) => options.flatMap((o) => lignesDeLOption(o, prises, prix, lanceur, cat)))
            .map((ligne) => ({ ...ligne, refus: refusDesOptionsDeSurincantation(s, ligne.valeur) })),
        }
      : null,
    pose: zoneAPoser && res && s.battle ? { refus: refusDeLaPose(s, true) } : null,
    fermetures,
    annulation: fermetures.annuler ? { motif: 'jetFerme', fermeture: fermetures.annuler } : null,
    issue: issueDeLIncantation(s, sort),
  };
}

/** L'issue d'une incantation telle que sa fenêtre la montre : le Sort lancé, critique ou non, la touche d'un Projectile
 *  (son entrée de coup), la Maladresse, la réussite sous le NI, l'échec, le refus sans la Compétence. LDB 46 l.22-32 */
export type IssueDuLancer =
  | { genre: 'lance' | 'lanceCritique' | 'maladresse' | 'echec' }
  | { genre: 'tropFaible'; dr: number; ni: number }
  | { genre: 'nonMaitrisee'; competence: TestDesigne }
  | { genre: 'touche'; coup: EntreeDuCoup };

/** Issue de l'incantation ; `null` avant le jet, et pour un Sort qu'un Contre-sort peut encore annuler
 *  (`contreSortAttendu`) ou a annulé (#1004). LDB 46 l.22-32, l.159 */
function issueDeLIncantation(s: EtatDIncantation, sort: SpellData): IssueDuLancer | null {
  const pc = incantationCourante(s);
  const res = pc?.result;
  if (!pc || !res) return null;
  if (res.dispelled || (res.cast && contreSortAttendu(s, pc).length > 0)) return null;
  const jet = issueDuJetDIncantation(sort, res, undefined, catalogueDu(s));
  const critique = incantationCritique(res, sort, catalogueDu(s));
  const cible = actorIn(s, pc.targetId);
  switch (jet.genre) {
    case 'lance': return pc.missile && res.issue && cible
      ? { genre: 'touche', coup: coupDuProjectile({ ...res, issue: res.issue, ...nouvelleLocalisationDuProjectile({ spell: sort, critWound: critique && pc.critChoice === 'critique' }, cible, catalogueDu(s)) }) }
      : { genre: critique ? 'lanceCritique' : 'lance' };
    case 'nonMaitrisee': return jet;
    case 'sousLeNi': return res.isFumble ? { genre: 'maladresse' } : { genre: 'tropFaible', dr: jet.dr, ni: jet.ni };
    case 'echec': return res.isFumble ? { genre: 'maladresse' } : { genre: 'echec' };
  }
}
