/**
 * LA FENÊTRE D'INCANTATION EN DONNÉES (#3059) — ce que la fenêtre d'incantation (`pendingCast`) montre, lu de l'état :
 * le Sort, son NI et sa Zone d'Effet, la ligne du jet (aperçu ou jet tombé), les réglages d'avant et d'après le jet
 * (ton de la Prière, forme de l'arme invoquée, effet d'Incantation Critique, Surincantation, jets sur le Tableau, pose
 * de la zone), chacun avec la raison qui le refuse, les fermetures du flux `incantation`, l'annulation et l'issue. Lecteur PUR,
 * partagé par l'écran d'incantation et par tout hôte qui lit la partie sans écran ; ses refus sont ceux que
 * les réglages du jet (`jetRegler('incantation', …)`, `reglagesDuCombat`) et la pose de la zone appliquent (`combatSlice.ts`).
 * Ses textes sortent du catalogue par `t()`.
 */
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { FermeturesDuJet } from './rollFlowFactory';
import { REGLAGE_DE_L_AXE, type ReglageDu } from './reglagesDuJet';
import type { IdDeCapDePoussee, IdDeChoixDeCibles, IdDeFormeConjuree } from './designations';
import {
  blessuresContreDREnAttente,
  capsDePousseeEnAttente,
  choixDeCiblesEnAttente,
  choixDeCiblesRetenu,
  estCapDePoussee,
  sortARegler,
} from './reglagesDIncantation';
import { acteursEnJeu, actorIn } from './monde/combatants';
import { aiDriven, influencesLocally } from './netOwnership';
import { fermeturesDuFlux } from './verbesOuverts';
import { fermetureDuReglage } from './rollFlowSpecs';
import {
  ancreDeLaZdE,
  castOvercastAxes,
  contreSortAttendu,
  effectiveSpellOf,
  formeDuLancer,
  libelleDuLancement,
  overcastTargetCandidates,
  previewCast,
} from './combatFlow';
import { libelleDuReglage } from './libelles';
import { gesteDuReglage, type ChoixNomme } from './reglages';
import { zoneNonPosee } from './targetingHolder';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import { catalogueDu } from '../engine/catalogueDu';
import { conjureFormOptions } from '../engine/conjuredWeapons';
import { evaluateTest, cibleBrute } from '../engine/tests';
import {
  castAfterCrit,
  castInfo,
  castInfoIsPrayer,
  incantationCritique,
  castingNumberOf,
  castOvercastBudget,
  issueDuJetDIncantation,
  sortInfligeDesDegats,
  spellTargetCount,
  type CritChoice,
  type SpellLike,
  castOvercastSurplus,
} from '../engine/magic';
import type { TestDesigne } from '../engine/skills';
import { cransDOption, extraTargetCapacity, missileOvercastDamageBonus, overcastSourceOf, overcastStepCost, type OvercastAxis } from '../engine/overcast';
import { t } from '../i18n';
import type { EntreeDuCoup, RaisonDuRefus } from '../engine/journal';
import { coupDuProjectile } from '../engine/combat';

type EtatDIncantation = Jeu & Partial<CatalogueDeLaPartie>;

/** Les effets d'Incantation Critique, dans l'ordre de la fenêtre. LDB 46 l.30-32 */
const EFFETS_CRITIQUES: readonly CritChoice[] = ['critique', 'puissance', 'ineluctable'];

/** Un pas de Surincantation sur un axe : les pas alloués (des DR pour l'option), les valeurs qu'il propose et ce qui refuse
 *  d'en rendre ou d'en allouer un. */
interface AxeDeSurincantation { axe: OvercastAxis; pas: number; valeurs: number[]; refusDeRendre: RaisonDuRefus | null; refusDAllouer: RaisonDuRefus | null }

/** La Surincantation d'un jet qui lance le Sort : le budget en pas, ce qu'il en reste, le coût d'un pas en DR, les axes
 *  que le Sort ouvre, la capacité de cibles supplémentaires et celles déjà désignées (choisies sur la carte en combat,
 *  parmi `candidats` hors combat), le bonus de Dégâts alloué, et les jets sur le Tableau ; pour un Sort à option, le
 *  surplus en DR et ce qu'il en reste (`option`). LDB 47 l.15-31 ; VDM 02 l.198 ; EDOC 13 l.276 */
interface SurincantationEnVue {
  budget: number;
  restant: number;
  coutDuPas: number;
  option: { restant: number; surplus: number } | null;
  axes: AxeDeSurincantation[];
  cibles: { capacite: number; designees: number; surLaCarte: boolean; candidats: string[] } | null;
  bonusDeDegats: number;
  jetsSurLeTableau: { choisis: number; max: number; refusDeDecliner: RaisonDuRefus | null; refusDeRefaire: RaisonDuRefus | null } | null;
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
  /** Le gabarit de la Zone d'Effet en cases, après la Surincantation : un disque de `cote` cases de côté, ou une ligne
   *  de `largeur` cases sur `longueur` ; et s'il reste à poser. LDB 47 l.15, l.28 ; LRCC 23 l.191, l.381 */
  zone: { forme: { kind: 'disque'; cote: number } | { kind: 'ligne'; largeur: number; longueur: number }; aPoser: boolean } | null;
  jete: boolean;
  /** Le Test du lanceur ; `null` quand le Sort part sans Test. ADE II 04 l.459, l.465 */
  ligne: LigneDIncantation | null;
  ton: ChoixNomme<boolean> | null;
  /** L'effet retenu d'un Sort dont l'effet racine est un `choix`, nommé par son invite (`effetAuChoix`). VDM 09 l.311 */
  effet: ChoixNomme<boolean> | null;
  /** Le cap des poussées au choix du Sort : à l'opposé du lanceur, ou l'un des huit caps (`directionDePoussee`). VDM 06 l.427 */
  direction: ChoixNomme | null;
  forme: ChoixNomme | null;
  cibles: ChoixNomme | null;
  critique: ChoixNomme<CritChoice> | null;
  /** Les Blessures à perdre contre autant de DR quand le Sort échoue ; aucune n'est retenue avant le choix, qui les perd.
   *  ADE II 04 l.452 */
  blessures: ChoixNomme<number> | null;
  surincantation: SurincantationEnVue | null;
  /** Les pas de Surincantation de chaque axe ouvert, en choix réglés (`REGLAGE_DE_L_AXE`, `valeursDeLAxe`), chaque pas
   *  avec la raison qui le refuse ; vide quand le jet n'ouvre aucun pas. LDB 47 l.15-17 */
  crans: ChoixNomme<number>[];
  /** La pose de la zone après le jet (`jetRegler('incantation', 'carte', 'zone')`) : la raison qui la refuse ; `null` sans zone à poser. */
  pose: { refus: RaisonDuRefus | null } | null;
  /** Les fermetures du flux `incantation` (`FLOWS.incantation.fermetures`). */
  fermetures: FermeturesDuJet;
  /** Pourquoi l'annulation est refusée (`fermetures.cancel`), `null` si elle est offerte. */
  annulation: RaisonDuRefus | null;
  /** L'issue du jet (`issueDeLIncantation`), `null` avant le jet ou quand l'opposition l'annule. */
  issue: IssueDuLancer | null;
}

/** Ce que refuse le réglage `reglage` de l'incantation maintenant, en mots du joueur ; `null` : ouvert. La fermeture
 *  est celle que `jetRegler` applique (`fermetureDuReglage` : sa phase, puis son offre) ; la fenêtre et les refus de
 *  valeur ci-dessous la lisent ici. */
export function refusDuReglage(s: EtatDIncantation, reglage: ReglageDu<'incantation'>): RaisonDuRefus | null {
  const f = fermetureDuReglage(() => s, 'incantation', reglage);
  return f ? { motif: 'jetFerme', fermeture: f } : null;
}

/** Ce qui refuse l'effet d'Incantation Critique `choix` (`null` : offert) : le réglage fermé, ou la Blessure Critique
 *  d'un Sort qui n'inflige pas de Dégâts. LDB 46 l.30 ; LDB 47 l.453 */
export function refusDuChoixCritique(s: EtatDIncantation, choix: CritChoice): RaisonDuRefus | null {
  const ferme = refusDuReglage(s, 'effetCritique');
  if (ferme) return ferme;
  const sort = s.pendingCast && effectiveSpellOf(s.pendingCast, catalogueDu(s));
  return choix === 'critique' && sort && !sortInfligeDesDegats(sort) ? { motif: 'sortSansDegats' } : null;
}

/** Ce qui refuse la forme d'arme invoquée `arme` (id de l'arme) : le réglage fermé, ou une forme que le lanceur
 *  n'a pas. LDB 47 */
export function refusDeLaForme(s: EtatDIncantation, arme: IdDeFormeConjuree): RaisonDuRefus | null {
  const ferme = refusDuReglage(s, 'formeConjuree');
  if (ferme) return ferme;
  const lanceur = s.pendingCast && actorIn(s, s.pendingCast.casterId);
  return lanceur && conjureFormOptions(lanceur, catalogueDu(s)).some((f) => f.weapon === arme) ? null : { motif: 'formeNonOfferte' };
}

/** Refus du choix de cibles dans la phase ou hors des options déclarées par le sort. */
export function refusDuChoixDeCibles(s: EtatDIncantation, id: IdDeChoixDeCibles): RaisonDuRefus | null {
  return refusDuReglage(s, 'choixDeCibles')
    ?? (choixDeCiblesEnAttente(s).some((option) => option.id === id) ? null : { motif: 'choixDeCiblesNonOffert' });
}

/** Refus du cap de poussée dans la phase ou hors des caps offerts. VDM 06 l.427 */
export function refusDuCapDePoussee(s: EtatDIncantation, id: IdDeCapDePoussee): RaisonDuRefus | null {
  return refusDuReglage(s, 'directionDePoussee') ?? (estCapDePoussee(id) ? null : { motif: 'capDePousseeNonOffert' });
}

/** Refus de `n` Blessures perdues contre autant de DR, hors de la phase ou des bornes. ADE II 04 l.452 */
export function refusDesBlessuresContreDR(s: EtatDIncantation, n: number): RaisonDuRefus | null {
  return refusDuReglage(s, 'blessuresContreDR')
    ?? (Number.isInteger(n) && n >= 1 && n <= (blessuresContreDREnAttente(s)?.max ?? 0) ? null : { motif: 'blessuresHorsBornes' });
}

/** Ce que permet maintenant la Surincantation du jet en attente : `null` sans jet, sans lanceur ou sans Sort. */
function etatDeLaSurincantation(s: Jeu, cat: Catalogue) {
  const pc = s.pendingCast;
  const sort = pc && effectiveSpellOf(pc, cat);
  const lanceur = pc && actorIn(s, pc.casterId);
  if (!pc?.result || !sort || !lanceur) return null;
  const budget = castOvercastBudget(sort, pc.result, pc.critChoice, cat);
  const surplus = castOvercastSurplus(pc.result, pc.critChoice, cat);
  const coutDuPas = overcastStepCost(overcastSourceOf(sort), cat);
  const oc = pc.overcast ?? { range: 0, zone: 0, duration: 0, targets: 0, damage: 0, option: 0 };
  const drRestants = surplus - (oc.range + oc.zone + oc.duration + oc.targets + oc.damage) * coutDuPas - oc.option;
  return { pc, sort, lanceur, budget, surplus, coutDuPas, oc, drRestants, axes: castOvercastAxes(pc, sort, cat) };
}

/** Les valeurs que `axe` propose : de 0 au budget en pas, ou les crans en DR de l'option du Sort. LDB 47 l.15-17 */
const valeursDeLAxe = (e: NonNullable<ReturnType<typeof etatDeLaSurincantation>>, axe: OvercastAxis, cat: Catalogue): number[] =>
  axe === 'option' ? [0, ...cransDOption(e.sort, e.surplus, cat)] : Array.from({ length: e.budget + 1 }, (_, n) => n);

/** Ce qui refuse `pas` pas alloués à la Surincantation sur `axe` (la valeur de son réglage, `REGLAGE_DE_L_AXE`) : jet
 *  non lancé, lanceur d'un autre siège, axe que le Sort n'ouvre pas, aucun pas à rendre, DR hors des crans de l'option,
 *  budget commun dépassé. LDB 47 l.15-17 */
export function refusDuPasDeSurincantation(s: EtatDIncantation, axe: OvercastAxis, pas: number): RaisonDuRefus | null {
  const e = etatDeLaSurincantation(s, catalogueDu(s));
  if (!e) return { motif: 'jetFerme', fermeture: 'jetNonLance' };
  if (!influencesLocally(s, e.lanceur.id)) return { motif: 'jetFerme', fermeture: 'rangeeTemoin' };
  if (!e.axes.includes(axe)) return { motif: 'axeFerme' };
  if (!Number.isInteger(pas) || pas < 0) return { motif: 'aucunPasARendre' };
  if (axe === 'option' && pas > 0 && !cransDOption(e.sort, pas, catalogueDu(s)).includes(pas)) return { motif: 'horsCranDOption' };
  if (pas > e.oc[axe] && e.drRestants < (pas - e.oc[axe]) * (axe === 'option' ? 1 : e.coutDuPas)) return { motif: 'surincantationEpuisee' };
  return null;
}

/** Ce qui refuse la pose de la zone (`on`) ou le retour à la fenêtre (`!on`) : aucune zone à poser hors combat, jet non
 *  lancé, Sort qui ne part pas (`castAfterCrit`), lanceur d'un autre siège. LDB 47 l.15, l.28 ; LDB 46 l.31 */
export function refusDeLaPose(s: EtatDIncantation, on: boolean): RaisonDuRefus | null {
  const pc = s.pendingCast;
  if (!zoneNonPosee(pc) || !s.battle) return { motif: 'jetFerme', fermeture: 'nonOffert' };
  if (!on) return pc.zone.placing ? null : { motif: 'jetFerme', fermeture: 'nonOffert' };
  const spell = entreeDe('spells', pc.spellId, catalogueDu(s));
  if (!spell || ancreDeLaZdE(spell) !== 'point') return { motif: 'jetFerme', fermeture: 'nonOffert' };
  if (!pc.result) return { motif: 'jetFerme', fermeture: 'jetNonLance' };
  if (!castAfterCrit(pc.result, pc.critChoice)) return { motif: 'sortNonLance' };
  return influencesLocally(s, pc.casterId) ? null : { motif: 'jetFerme', fermeture: 'rangeeTemoin' };
}

/** Le réglage `reglage` se montre : ouvert, ou refusé au seul siège qui ne pilote pas le lanceur (`rangeeTemoin`). */
const seMontre = (s: EtatDIncantation, reglage: ReglageDu<'incantation'>): boolean => {
  const f = fermetureDuReglage(() => s, 'incantation', reglage);
  return !f || f === 'rangeeTemoin';
};

/** La Surincantation en vue, `null` quand le jet n'ouvre aucun pas. */
function surincantationEnVue(s: EtatDIncantation, cat: Catalogue): SurincantationEnVue | null {
  const e = etatDeLaSurincantation(s, cat);
  // Le moteur alloue seul la Surincantation du lanceur qu'il conduit (`aiOvercastPlan`).
  const aOption = !!e && e.axes.includes('option') && valeursDeLAxe(e, 'option', cat).length > 1;
  if (!e || (e.budget <= 0 && !aOption) || !e.axes.length || aiDriven(s, e.lanceur)) return null;
  const { pc, sort, lanceur, oc } = e;
  const source = overcastSourceOf(sort);
  const capacite = extraTargetCapacity(source, oc.targets, spellTargetCount(sort, lanceur, cat), cat);
  const pool = acteursEnJeu(s);
  const tableau = refusDuReglage(s, 'jetsDeTable');
  const choisis = pc.chosenTableRolls ?? oc.duration;
  return {
    budget: e.budget,
    restant: Math.floor(e.drRestants / e.coutDuPas),
    coutDuPas: e.coutDuPas,
    option: e.axes.includes('option') ? { restant: e.drRestants, surplus: e.surplus } : null,
    axes: e.axes.map((axe) => {
      const valeurs = valeursDeLAxe(e, axe, cat);
      const rang = valeurs.indexOf(oc[axe]);
      return {
        axe, pas: oc[axe], valeurs,
        refusDeRendre: refusDuPasDeSurincantation(s, axe, valeurs[rang - 1] ?? -1), refusDAllouer: refusDuPasDeSurincantation(s, axe, valeurs[rang + 1] ?? e.surplus + 1),
      };
    }),
    cibles: e.axes.includes('targets') && capacite > 0
      ? {
          capacite, designees: pc.extraTargetIds?.length ?? 0, surLaCarte: !!s.battle,
          candidats: overcastTargetCandidates(s.scene, pool, lanceur, pc.targetId, sort, oc.range, undefined, cat).map((c) => c.id),
        }
      : null,
    bonusDeDegats: missileOvercastDamageBonus(source, oc.damage, cat),
    jetsSurLeTableau: !seMontre(s, 'jetsDeTable')
      ? null
      : {
          choisis, max: oc.duration,
          refusDeDecliner: tableau ?? (choisis > 0 ? null : { motif: 'aucunJetADecliner' }),
          refusDeRefaire: tableau ?? (choisis < oc.duration ? null : { motif: 'tousLesJetsFaits' }),
        },
  };
}

/** La fenêtre d'incantation ouverte (`pendingCast`), `null` sans incantation en attente. PUR. */
export function fenetreDIncantation(s: EtatDIncantation): FenetreDIncantation | null {
  const pc = s.pendingCast;
  if (!pc) return null;
  const lanceur = actorIn(s, pc.casterId);
  const cible = actorIn(s, pc.targetId);
  const cat = catalogueDu(s);
  const sort = effectiveSpellOf(pc, cat);
  if (!lanceur || !cible || !sort) return null;
  const res = pc.result;
  const priere = castInfoIsPrayer(sort);
  const montre = (reglage: ReglageDu<'incantation'>): boolean => seMontre(s, reglage);
  const choix = <V extends string | number | boolean>(reglage: ReglageDu<'incantation'>, choisie: V | null, options: ChoixNomme<V>['options']): ChoixNomme<V> =>
    ({ geste: gesteDuReglage('incantation', reglage), libelle: libelleDuReglage('incantation', reglage, cat), choisie, options });
  const ni = res?.niRequired ?? castingNumberOf(sort, {}, [], lanceur, cat);
  const forme = pc.zone ? formeDuLancer(s, pc, sort, lanceur, cat) : null;
  const zoneAPoser = zoneNonPosee(pc) && ancreDeLaZdE(sort) === 'point';
  const apercu = castInfo(sort).sansTest ? null : previewCast(s, pc, lanceur, cible, sort, !!res, cat);
  const effetsOfferts = sortARegler(pc, cat)?.effects;
  const formes = conjureFormOptions(lanceur, cat);
  const optionsDeCibles = choixDeCiblesEnAttente(s);
  const valeurDeCibles = choixDeCiblesRetenu(optionsDeCibles, pc.choixDeCibles)?.id ?? null;
  const refusDesCibles = refusDuReglage(s, 'choixDeCibles');
  const refusDeForme = refusDuReglage(s, 'formeConjuree');
  const fermetures = fermeturesDuFlux(s, 'incantation');
  const surincantation = surincantationEnVue(s, cat);
  return {
    lanceurId: lanceur.id,
    cibleId: cible.id,
    sortId: sort.id,
    sort: sort.label,
    priere,
    intitule: t(priere ? 'incantation.titrePriere' : 'incantation.titre'),
    ni: castInfo(sort).requireNI ? ni : null,
    surSoi: lanceur.id === cible.id,
    zone: forme ? { forme: forme.kind === 'disque' ? { kind: 'disque', cote: forme.rayon * 2 + 1 } : forme, aPoser: zoneAPoser } : null,
    jete: !!res,
    ligne: apercu && {
      label: libelleDuLancement(sort, ni),
      ...apercu,
      jet: res ? { roll: res.roll, target: res.target, sl: res.sl, success: evaluateTest(res.roll, cibleBrute(res)).success } : null,
    },
    // LDB 40 l.40-42
    ton: montre('discret')
      ? choix('discret', !!pc.discreet, [
          { valeur: false, libelle: t('incantation.ton.aVoixHaute'), refus: refusDuReglage(s, 'discret') },
          { valeur: true, libelle: t('incantation.ton.discretement'), refus: refusDuReglage(s, 'discret') },
        ])
      : null,
    effet: montre('effetAuChoix') && effetsOfferts?.kind === 'choix'
      ? { ...choix('effetAuChoix', pc.effetAuChoix ?? true, [
          { valeur: true, libelle: t('valeur.oui'), refus: refusDuReglage(s, 'effetAuChoix') },
          { valeur: false, libelle: t('valeur.non'), refus: refusDuReglage(s, 'effetAuChoix') },
        ]), libelle: dataLabel(effetsOfferts.invite) }
      : null,
    direction: montre('directionDePoussee')
      ? choix('directionDePoussee', pc.directionDePoussee ?? 'loin', capsDePousseeEnAttente(s).map((cap) => ({
          valeur: cap.id, libelle: cap.label, refus: refusDuReglage(s, 'directionDePoussee'),
        })))
      : null,
    // LDB 47
    forme: montre('formeConjuree')
      ? choix('formeConjuree', pc.conjureForm?.weapon ?? formes[0]?.weapon ?? null, formes.map((f) => ({
          valeur: f.weapon,
          libelle: t('incantation.forme', {
            arme: entreeDe('trappings', f.weapon, cat)?.label ?? f.weapon,
            groupe: dataLabel(entreeDe('weaponGroups', f.group, cat)?.label, f.group),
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
    pose: zoneAPoser && res && s.battle ? { refus: refusDeLaPose(s, true) } : null,
    fermetures,
    annulation: fermetures.annuler ? { motif: 'jetFerme', fermeture: fermetures.annuler } : null,
    issue: issueDeLIncantation(s, sort),
  };
}

/** L'issue d'une incantation telle que sa fenêtre la montre : le Sort lancé, critique ou non, la touche d'un Projectile
 *  (son entrée de coup), la Maladresse, la réussite sous le NI, l'échec, le refus sans la Compétence. LDB 46 l.22-32 */
export type IssueDuLancer =
  | { id: 'lance' | 'lanceCritique' | 'maladresse' | 'echec' }
  | { id: 'tropFaible'; dr: number; ni: number }
  | { id: 'nonMaitrisee'; competence: TestDesigne }
  | { id: 'touche'; coup: EntreeDuCoup };

/** Issue de l'incantation ; `null` avant le jet, et pour un Sort que l'opposition peut encore annuler ou a annulé : un
 *  Contre-sort attendu (`contreSortAttendu`) ou réussi, la cible principale qui résiste (#1004). LDB 46 l.22-32, l.156 */
function issueDeLIncantation(s: EtatDIncantation, sort: SpellLike): IssueDuLancer | null {
  const pc = s.pendingCast;
  const res = pc?.result;
  if (!pc || !res) return null;
  const primaire = s.pendingCastOpposition?.participants.find((p) => p.id === pc.targetId);
  const annule = res.dispelled || res.cast && (
    contreSortAttendu(s, pc).length > 0
    || (!!primaire && (!primaire.result || primaire.result.resisted)));
  if (annule) return null;
  const jet = issueDuJetDIncantation(sort, res);
  switch (jet.id) {
    case 'lance': return pc.missile && res.issue ? { id: 'touche', coup: coupDuProjectile({ ...res, issue: res.issue }) } : { id: incantationCritique(res, sort) ? 'lanceCritique' : 'lance' };
    case 'nonMaitrisee': return jet;
    case 'sousLeNi': return res.isFumble ? { id: 'maladresse' } : { id: 'tropFaible', dr: jet.dr, ni: jet.ni };
    case 'echec': return res.isFumble ? { id: 'maladresse' } : { id: 'echec' };
  }
}
