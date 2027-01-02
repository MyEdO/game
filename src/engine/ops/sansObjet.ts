/** Pourquoi une op ne trouve rien à faire sur sa cible. */

import {
  type ActiveEffect,
  type BodyShape,
  type CastPenalty,
  type Combatant,
  type ConditionId,
  type EffectSource,
  type HitLocation,
  type ItemInstance,
  effectRef,
} from '../types';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { cibleDeRef, estCibleType, identiteDeCiblage } from '../psych/ciblage';
import { type PsychAffliction, effectivePsychTraits, isFrenzyCapable, psychologiesIgnorees } from '../psychology';
import { type Catalogue, entreeDe, libelleDe } from '../../data/schemas/catalogue/catalogue';
import {
  effetActif,
  effetsAPenitence,
  porteursDeLEtat,
} from '../conditions';
import { immuniseALEtat, isConditionLocked, pionsRetirables, type retirerLesPions } from '../poseDesEtats';
import { type OpsCtx, estUnSoin, limitesDuSoin, sourceDuCtx } from './contexte';
import type { PerSL } from './formules';
import { resolveFormula, slBonus } from '../formule';
import { type ExposureKind, echecsDExpositionPoses } from '../exposure';
import { type FaitDeDureeDeMaladie, type ObjetTenu, entreeDeFait } from '../faits';
import type { NomDeDonnee, PlayerText } from '../../i18n/playerText';
import { type MotifDeRefusDeRecuperation, maladieABenir, maladiesAGuerir } from '../rest';
import type { Echelle } from '../../geometry/grid';
import { activeLoadout } from '../items/lots';
import { objetDeSlot } from '../items/armesDuPorteur';
import { isWeaponActive } from '../weaponLoad';
import { armureAReduire, armureAUser, deLaMatiereVisee, objetsDissous, objetsVisables, piecesADetruire } from '../items/usure';
import { estMagique, griefsDeLObjet, hasQuality, resolveQualities } from '../qualities/dispatch';
import { type ChoixDOp, cleDeSource } from '../opAChoix';
import { dataLabel } from '../../data/schemas/dataLabel';
import { type EntreeDuJournal, entreeDeSansObjet } from '../journal';
import { nomDe } from '../nom';
import type { PreparationId } from '../../data/schemas/grammaire/valeurs/enums';
import type { RefDesignee } from '../../data/schemas/grammaire/ref';
import { doseDejaPrise, usageDe, usageDePoison } from '../consumables';
import { cleDuTestDActivite, jourDuTest } from '../testDActivite';
import { effetsAgissants, memeSource } from '../suspension';
import { estLEffet } from '../cibleDesignee';
import { isFromSpell, pionLeveAvecLeSort } from '../dispel';
import { possessionASaTaille } from '../size';
import { catalogueDu } from '../catalogueDu';
import { traitCapability } from '../traits/dispatch';
import { sourceMagique } from './passifs';
import { etatEcarteParLArmure } from '../typesDeDegats';
import { traitsAccordesPar } from '../grantedTraits';
import { t } from '../../i18n';
import { porteurDIvresse } from '../drunkenness';
import { peutEtreRanime } from '../fortune';
import { infectionsActives, maladieSansRemede } from '../cycleDesMaladies';
import { occurrenceARegenerer } from '../regeneration';
import {
  fractureAAbreger,
  lesionAAbreger,
  protheseAPoser,
  surgeryTraumas,
} from '../trauma';
import { guerieParUnSoinDeCritique } from '../evolutionDesTraumas';
import { ouvrageAAmeliorer } from '../activities';
import { MINUTES_PER_DAY } from '../clock';
import { campOf } from '../relations';
import { bonusDe } from '../characteristics';
import { aideOperante, cappedHealAmount, guerisonReservee, plaieAPanser, soinMagiqueOperant } from '../healing';
import { blessuresDExposition } from '../passifsDePrivation';
import { aLaver } from '../toilette';
import { exemplaireSansEffet } from '../items/don';
import { trappingDuCatalogue } from '../items/naissance';
import { paUnParUn } from '../armourBypass';
import { deitySkills, focaliseEncore, priestCult } from '../canauxDeMagie';
import { degatsSubis } from '../repair';
import { acquisAPerdre, acquisDesigne } from '../acquisPerdus';
import { dejaCompte, etatDeLaJauge, jaugeDuCatalogue, tientLaJauge } from '../jauges';
import { sortsAOublier } from '../sortsDuPnj';
import { parcheminsDe } from '../lecture';
import type { Id } from '../../data/schemas/grammaire/ref';
import { eligibleTalent } from '../grimoire';
import { refLabel as libelleDeRef } from '../../data/schemas/catalogue/libelles';
import { objetLePlusPrecieux, objetsADelester, objetsAPerdre, objetsMagiques, valeurDeLObjet } from '../items/inventaire';
import { DIR8_ORDER } from '../../geometry/dir8';
import { objetsAuMonde } from '../capabilities';
import { garanti } from '../../lib/garanti';
import { isObjet } from '../structures';
import { attendUnArgument } from '../marcheDuFlux';

/** Rang dans `c.psychTraits` du Trait que retire `o` : l'instance visée (type et Cible), sinon le premier Trait
 *  du type nommé, sinon le premier porté ; −1 si aucun. */
export function rangDuTraitARetirer(c: Combatant, o: Extract<GameOp, { op: 'removePsychTrait' }>): number {
  const traits = c.psychTraits ?? [];
  if (!o.psychType) return traits.length ? 0 : -1;
  const type = o.psychType.id;
  if (o.target === undefined) return traits.findIndex((p) => p.type === type);
  const visee = identiteDeCiblage(type, cibleDeRef(o.target));
  return traits.findIndex((p) => identiteDeCiblage(p.type, p.cible) === visee);
}

type OpPose = Extract<GameOp, { op: 'beginPsych' }>;

/** Rang dans `list` de l'entrée que la pose `o` met à jour : même identité de ciblage pour un Trait CIBLÉ, même
 *  `type`, `sourceId` et `cause` sinon ; −1 si elle en crée une. LDB 21 l.25 ; LDB 09 l.287 */
export function rangDeLaPose(list: readonly PsychAffliction[], o: OpPose): number {
  const cible = o.target === undefined ? undefined : cibleDeRef(o.target);
  if (cible === undefined) return list.findIndex((p) => p.type === o.psychType.id && p.sourceId === o.sourceId && p.cause === o.cause?.id);
  const identite = identiteDeCiblage(o.psychType.id, cible);
  return list.findIndex((p) => identiteDeCiblage(p.type, p.cible) === identite);
}

/** La pose `o` est-elle NUE (aucun champ de résolution : Indice, échéance, Calme, Round du Test, issue) sur un état déjà subi
 *  par `c` (actif pour un Trait ciblé) ? Elle ne lui changerait rien. LDB 21 */
function poseSansEffet(c: Combatant, o: OpPose, cat: Catalogue): boolean {
  if (o.indice != null || o.durationRounds != null || o.jusquALaFinDuProchainTour || o.calmeDR != null || o.surmontee != null || o.lastTestRound != null || o.fromTest != null || o.active === false) return false;
  const list = c.psychState ?? [];
  const entree = list[rangDeLaPose(list, o)];
  return !!entree && (!estCibleType(entree.type, cat) || entree.active === true);
}

/** L'état psychologique que porte `c` et qui l'immunise contre les autres (`psychImmune`), quand on lui pose `type`.
 *  LDB 21 l.33 */
const etatImmunisant = (c: Combatant, type: string, cat: Catalogue): PsychAffliction | undefined =>
  (c.psychState ?? []).find((p) => p.type !== type && entreeDe('psychologies', p.type, cat)?.psychImmune);

/** `c` porte-t-il la forme `tag` (effet actif de même `effectId`) ? */
const dansLaForme = (c: Combatant, tag: string): boolean => !!effetActif(c, tag);

/** Le contexte où se juge une op de retrait : DR et source de l'application ; `avantLeJet` juge l'op avant le
 *  Test qui l'échelonne, un compte qui croît avec le DR restant alors possible. */
export type ContexteDeRetrait = Pick<OpsCtx, 'issue' | 'location' | 'drDIncantation' | 'jetDeLAuteur' | 'drDOption' | 'source' | 'attackKind' | 'affliction' | 'sourceSpell' | 'sourceSpellId' | 'divinite' | 'sortDuContrecoup' | 'grimoire' | 'objet' | 'victime' | 'now' | 'catalogue'> & { avantLeJet?: boolean };

/** Les afflictions de `c` auxquelles `o` met fin : l'instance du contexte (`instance`, par son identité de
 *  ciblage), celles du type qu'une action de la source a causées (`sourceId` et `cause`), ou celles du type ; une
 *  affliction ciblée seulement si elle est ACTIVE. LDB 09 l.204, l.287 */
export function afflictionsFinies(c: Combatant, o: Extract<GameOp, { op: 'endPsych' }>, ctx: ContexteDeRetrait, cat: Catalogue): PsychAffliction[] {
  const visee = o.instance
    ? (p: PsychAffliction) => !!ctx.affliction && identiteDeCiblage(p.type, p.cible) === identiteDeCiblage(ctx.affliction.type, ctx.affliction.cible)
    : (p: PsychAffliction) => p.type === o.psychType?.id && (o.sourceId === undefined || (p.sourceId === o.sourceId && p.cause === o.cause?.id));
  return (c.psychState ?? []).filter((p) => visee(p) && (!estCibleType(p.type, cat) || p.active === true));
}

/** Le type d'état psy que nomme une op `endPsych` (celui de l'instance du contexte, sinon le sien). */
const typeDeFin = (o: Extract<GameOp, { op: 'endPsych' }>, ctx: ContexteDeRetrait): string | undefined =>
  o.instance ? ctx.affliction?.type : o.psychType?.id;

/** Un compte `base` + échelle de DR est-il positif sous `ctx` ? */
function comptePositif(base: number, parDR: PerSL | undefined, ctx: ContexteDeRetrait): boolean {
  return base + slBonus(ctx, parDR) > 0 || (!!ctx.avantLeJet && !!parDR && parDR.amount > 0 && !parDR.enCasDEchec);
}

/** Pourquoi l'op n'a rien à changer à sa cible : son id d'op, et ce qui manque ou ce qui l'en empêche. Rendue par
 *  `humanizeSansObjet` (`noyau/codex/mots/sansObjet.ts`), au journal comme aux verdicts. */
export type RaisonSansObjet =
  /** `etat` absent : la cible ne porte aucun État. */
  | { op: 'removeCondition'; etat?: ConditionId }
  /** L'État `etat` auquel la cible est immunisée (`immuniseALEtat`) ; `magieSeule` : qu'elle ne subit que de magie
   *  (`etatReserveALaMagie`). VDM 83 l.155 */
  | { op: 'condition'; etat: ConditionId; magieSeule?: true }
  | { op: 'removeTrait' | 'indiceMod'; trait: Extract<GameOp, { op: 'removeTrait' }>['trait'] }
  /** `psych` absent : l'instance du contexte est introuvable. */
  | { op: 'endPsych'; psych?: string }
  /** LDB 21 l.33 */
  | { op: 'beginPsych'; psych: string; immunisePar?: string }
  | { op: 'transform' | 'endTransform' }
  /** La journée déjà couverte, ou le Bonus d'Endurance atteint en journées d'en-cas de suite. TAV 16 l.89 */
  | { op: 'nourrir'; cause: 'journeeCouverte' | 'enCasDeSuite' }
  | { op: 'rollMutation' | 'removePsychTrait' | 'sinMod' | 'penitenceAchevee' | 'oublierLesCauchemars' | 'retirerLIvresse' | 'testDActivite' | 'consacrerLeCorps' | 'ranimer' | 'cureDisease' | 'cureCriticalWound' | 'abregerLaFracture' | 'aideMedicale' | 'toilette' | 'preventInfection' | 'convalescenceAbregee' | 'suppressSymptom' }
  /** `perdues` : le genre d'Exposition dont l'op ne rend que les Blessures. MSRC 10 l.115 */
  | { op: 'heal'; perdues?: ExposureKind }
  /** Le porteur n'a pas d'ouvrage en cours, ou le sien a déjà reçu son Sort, ou l'op ne le vise pas. HEPG 45 l.87 */
  | { op: 'ouvrageEnCours'; cause: 'aucun' | 'dejaAmeliore' | 'horsDeSaCible' }
  /** Le porteur garde déjà tout ce que `max` lui permet. HEPG 40 l.11 */
  | { op: 'freeReroll' }
  /** Aucune maladie active à raccourcir, `ciblee` par l'op, ou toutes `benie`s déjà. */
  | { op: 'reduceDiseaseDays'; ciblee?: true; benie?: true }
  /** Le porteur n'a ni l'effet durable `effet`, ni rien que l'op puisse lever de l'objet `origine`. CRB 047 l.89 ; ZI 47 l.85 */
  | { op: 'leverLEffetDurable'; effet: Extract<GameOp, { op: 'leverLEffetDurable'; effet: unknown }>['effet'] }
  | { op: 'leverLEffetDurable'; origine: string }
  | { op: 'leverLEffetDurable'; sort: string }
  /** Aucun exemplaire de `objet` où poser l'effet durable, ou tous le portent. TOS 20 l.9 */
  | { op: 'effetDurable'; objet: string }
  /** Aucun Test d'Exposition raté à retrancher. TOS 21 l.7 */
  | { op: 'echecDExposition'; volet: ExposureKind }
  /** Aucune armure de la matière ou de l'objet visés à user ; ou aucun Point d'Armure à perdre à `loc`, `null` sans touche. */
  | { op: 'damageArmour'; loc?: HitLocation | null }
  | { op: 'objetPerdu' | 'suspendreLObjet' | 'reparerUnObjet' | 'prixFeint' | 'horsDuMonde' | 'poserLEtatDeLObjet' | 'transformerLObjet' | 'prendreEnMain' | 'inapercu' | 'augmentWeapon' | 'taillerLObjet' | 'suppressPsych' | 'deitySkillMod' | 'interruptFocus' }
  /** Aucun Sort lancé que la cible connaisse, ou dont elle ait le Talent. CRB 070 l.193, l.208 */
  | { op: 'suppressTalents' | 'perdreUnAcquis' }
  | { op: 'oublierLeSort'; auHasard?: true }
  /** Talent au Maxi, que seul un octroi permanent rend bloquant. */
  | { op: 'grantTalent'; talent: Extract<GameOp, { op: 'grantTalent' }>['talent'] }
  /** Le porteur suit déjà la Carrière, ou aucune des listées n'est de son édition. LSS 42 l.122-128 */
  | { op: 'entrerEnCarriere' }
  /** Le porteur suit déjà la Carrière, n'a plus de Niveau à y prendre, ou tient déjà ce passage. MyEdO/game#7827 */
  | { op: 'ouvrirLePassage' }
  /** `fixee` : l'arme fixée à la main tirée, que rien ne désarme (ADE II 12 l.93) ; absente, la main était vide. */
  | { op: 'disarm'; fixee?: ObjetTenu }
  /** Aucune armure portée où ajouter des PA (`surLArmure`). */
  | { op: 'ap' }
  /** Aucune divinité à qui rattacher l'interdit (#6733) ou la garde. LDB 40 l.64 ; Lustria 86 l.82 ; LDB 41 l.76 */
  | { op: 'deityBan' | 'gardeDesCommandements' }
  /** Aucun lanceur pour recevoir les Dégâts. */
  | { op: 'martyr' }
  /** La maladie `maladie` que la cible porte déjà, dont elle est immunisée, dont elle n'est pas la cible
   *  (`neToucheQue`), ou dont elle est protégée ce jour. LDB 20 l.10-14 ; CRB 039 l.29, l.201 */
  | { op: 'contractDisease'; maladie: string; cause: 'porteur' | 'immunise' | 'horsDeSaCible' | 'protege' }
  /** Aucun autre port où porter la commission. */
  | { op: 'commission' }
  /** Le `suivi` du navire (vivres ou eau) n'est pas tenu. */
  | { op: 'provisions'; suivi: 'vivres' | 'eauDouce' }
  /** Aucune recrue embarquable (`postesRecrutables`) ; `role`, celui de la recrue refusée quand elle en a un. MDG 54 l.21, l.73-76 */
  | { op: 'equipage'; role?: string }
  /** Le facteur `facteur` de la jauge `jauge` ne la déplace pas (`compterLeFacteur`). MDG 79 l.7 */
  | { op: 'jauge'; jauge: string; facteur: string; cause: 'dejaCompte' | 'depasse' }
  /** La cible ne tient pas la jauge `jauge` (`tientLaJauge`). */
  | { op: 'jauge'; jauge: string; cause: 'nonTenue' }
  /** La route n'a aucune rencontre d'embuscade. */
  | { op: 'embuscadeDeRoute' }
  /** L'embuscade qui n'a pas eu lieu ne laisse aucune victoire. */
  | { op: 'aLaVictoireEnRoute' }
  /** Le navire n'est à quai dans aucun port, ou la carte n'en montre aucun autre. MDG 79 l.171-181 */
  | { op: 'marcheDuPort'; cause: 'horsPort' | 'sansAutrePort' }
  /** Le péril `peril` évité par le modificateur du navire `evitePar` (sans id, `engine/seaVoyage.ts`). MDG 79 l.92 */
  | { op: 'perilDeMer'; peril: string; evitePar: PlayerText }
  /** Le navire hostile ne juge pas le navire de campagne vulnérable, et passe son chemin. MDG 79 l.62, l.68 */
  | { op: 'navireHostile' }
  /** Le Talent `talent` dispense du Test. CRB 021 l.530, l.562 */
  | { motif: 'dispenseDuTest'; talent: string }
  /** Le repos ne rend aucune Blessure (`refusDeRecuperation`). LDB 16 l.74, l.105 ; LDB 18 l.336 */
  | { motif: 'sansRecuperation'; cause: MotifDeRefusDeRecuperation }
  /** La Blessure critique écartée : la coque n'a pas de table de Critiques (`tableDeLaCoque`), son porteur y est immunisé
   *  (EERC 030 l.17), l'armure de la `localisation` l'ignore (LDB 60 l.50 ; ADE II 21 l.341), ou son porteur n'a pas cette
   *  `localisation` (CRB 038 l.51-53) ; `forme` absente : humanoïde. `premiereDuJour` : `eviterLePremier`. ADE II 21 l.501 ;
   *  `mortSubite` : `usesSuddenDeath`. LDB 18 l.44 */
  | { motif: 'critiqueEcartee'; cause: 'sansTable' | 'immunite' | 'premiereDuJour' | 'mortSubite' }
  /** Le Critique d'Équipage que son déclencheur n'inflige pas à l'équipage. MDG 68 l.4-20 */
  | { motif: 'critiqueEcartee'; cause: 'equipageEpargne' }
  /** La rangée `rangee` d'une coque qui la relance (`relanceSi`). EW 17 l.32, l.36 */
  | { motif: 'critiqueEcartee'; cause: 'relance'; rangee: string }
  /** La rangée `rangee` qu'une visée remplace (`siVise`). EW 19 l.128-129 */
  | { motif: 'critiqueEcartee'; cause: 'visee'; rangee: string }
  /** La rangée `rangee`, ou la localisation `localisation`, sans objet sur cette coque : la rangée `par` ou la localisation
   *  `vers` joue à sa place. MDG 70 l.109-112 */
  | { motif: 'critiqueEcartee'; cause: 'inapplicable'; rangee: string; par: string }
  | { motif: 'critiqueEcartee'; cause: 'inapplicable'; localisation: string; vers: string }
  | { motif: 'critiqueEcartee'; cause: 'armure' | 'localisationAbsente'; localisation: HitLocation; forme?: BodyShape }
  /** L'État `etat` qu'écarte l'armure de la `localisation` (`attenue`). ADE II 21 l.364 */
  | { motif: 'etatEcarte'; etat: string; localisation: HitLocation; forme?: BodyShape }
  /** L'État `etat` d'une vapeur magique que perce le regard (`vapeursPercees`). MDG 29 l.130 ; DPG 34 l.183 */
  | { motif: 'vapeurPercee'; etat: string }
  /** Le composant (`par` absent, LDB 46 l.114) ou la capacité `par` (LDB 10 l.342, l.554) absorbe l'Incantation Imparfaite. */
  | { motif: 'imparfaiteAbsorbee'; par?: EffectSource }
  /** Le soin sans magie d'un porteur que seule la magie soigne (Trait `soinMagiqueSeul`). VDM 83 l.189 */
  | { motif: 'soinMagiqueSeul' }
  /** Le soin d'un porteur que son Trait réserve à d'autres voies (`guerisonReservee`). LDB 85 l.421 ; CRB 115 l.366 */
  | { motif: 'guerisonReservee' }
  /** Le Sort `sort` qu'écarte l'immunité du porteur, à son Domaine ou à toute magie. VDM 80 l.16, l.53 ; ZI 35 l.27 ; RM 06 l.119-121 */
  | { motif: 'immuniteAuxSorts'; sort: string }
  /** La Prière `sort` interdite sur ce porteur. LDB 40 l.64 */
  | { motif: 'priereInterdite'; sort: string }
  /** La cible qui remporte le Test opposé au Sort `sort`. LDB 12 l.160 */
  | { motif: 'sortResiste'; sort: string }
  /** La cible que le lanceur du Sort `sort` n'a pas touchée. LDB 46 l.108 ; CRB 070 l.35 */
  | { motif: 'contactManque'; sort: string }
  | { motif: 'sortTropCourt'; sort: string }
  /** Le Sort hostile `sort` qu'un objet porté fait échouer sur ce porteur. ADE II 21 l.477 */
  | { motif: 'sortDejoue'; sort: string }
  /** Le Sort `sort` dont le DR `dr`, réduit par la Résistance à la Magie, n'atteint plus son NI `ni`. LDB 46 l.24 ; LDB 85 l.302 */
  | { motif: 'sortSousLeNi'; sort: string; dr: number; ni: number }
  /** Le Souffle dont le lanceur n'a pas de Type de Souffle (`DomainData.arcane`). LDB 47 l.505 */
  | { motif: 'souffleSansType' }
  /** Le lanceur renonce à diriger son Sort jeté. LDB 47 l.28 */
  | { motif: 'sortRenonce' }
  /** La part qu'il lance attend celle d'un autre lanceur au même Round. VDM 98 l.37 */
  | { motif: 'partDeSortSeule' }
  /** La Zone d'Effet du Sort ne touche personne. LDB 47 l.28 */
  | { motif: 'zoneSansCible' }
  /** Le Sort réussi que l'adversaire `par` prend à son lanceur, ou renvoie en miroir (`partage`), ou que nul ne lance. VDM 96 l.101-112 */
  | { motif: 'sortDetourne' | 'sortPerdu' | 'sortPartage'; par: NomDeDonnee }
  /** Le Sort détourné n'a aucune cible que son nouveau lanceur `par` puisse viser. VDM 96 l.108 */
  | { motif: 'sortDetourneSansCible'; par: NomDeDonnee }
  /** Un héros garanti contre le temps du `volet` (froid ou chaleur) par une protection magique. */
  | { motif: 'meteoConjuree'; volet: ExposureKind }
  /** La zone persistante n'a nulle part où se poser. */
  | { motif: 'zoneSansPlace' }
  /** Aucune case libre pour l'invocation. */
  | { motif: 'invocationSansCase'; echelle?: Echelle }
  /** Une invocation sans rencontre où entrer. #6387 */
  | { motif: 'invocationHorsRencontre' }
  /** L'invocation de `invoque` dont le nombre tombe à zéro. DSLF 060 l.23 */
  | { motif: 'invocationSansRenfort'; invoque: string }
  | { motif: 'invocationDissipee'; invoque: string }
  /** Celui qui n'entend pas la voix d'`orateur` dans le bruit. VDM 43 l.23 */
  | { motif: 'voixCouverte'; orateur: PlayerText }
  /** Aucune personne à désigner. */
  | { motif: 'sansPersonneADesigner' }
  /** Personne n'est pris par surprise : l'objet `objet` a donné l'alerte. ADE II 21 l.498 */
  | { motif: 'surpriseDejouee'; objet: PlayerText; phrase?: PlayerText; nombre?: number }
  /** L'objet `objet` signale qui entre dans son aura, ou le dit au loin à qui l'a gravé, sous la phrase qu'il retient. DPG 34 l.271, l.295 */
  | { motif: 'intrusSignale' | 'graveurPrevenu'; objet: PlayerText; phrase?: PlayerText }
  /** La Cible retenue pour un Trait psychologique acquis n'est pas l'une de celles offertes. ADE II 31 l.5, ADE II 32 l.5 */
  | { motif: 'cibleAcquiseAbsente' }
  /** Aucun marin ne tient le rôle `role`. */
  | { motif: 'roleSansTitulaire'; role: string }
  /** Aucun volontaire. */
  | { motif: 'sansVolontaire' }
  /** Aucune cargaison à piller. */
  | { motif: 'pillageSansCargaison' }
  /** Le barreur qui a la Compétence de Navigation franchit le `peril` sans Test. MSRC 31 l.19 */
  | { motif: 'passageConnu'; peril: string }
  /** Le navire est déjà au pire niveau de salissures. MDG 62 l.38 */
  | { motif: 'salissuresAuPire'; niveau: number }
  /** Aucun événement ne ponctionne les bourses. */
  | { motif: 'bourseIntacte' }
  /** Le titulaire de l'Activité `activite` a souffert d'un État Exténué pendant l'Étape. EDOC 053 l.50 */
  | { motif: 'etatPendantLEtape'; etat: RefDesignee; activite: string }
  /** Aucun autre marché connu, ou une rumeur déjà entendue. MSRC 40 l.174 */
  | { motif: 'sansRumeurNeuve' }
  /** La chute ramenée à 0 m. */
  | { motif: 'chuteSansDegat' }
  /** L'événement de port tiré puis écarté : relâche refusée, ou port au-delà de la Taille `tailleMax`. */
  | { motif: 'evenementDePortEcarte'; cause: 'relacheRefusee' }
  | { motif: 'evenementDePortEcarte'; cause: 'portTropGrand'; tailleMax: number };

/** Les armes que l'enchantement `o` prend à `c` : celle d'`armeAEnchanter`, puis, jusqu'à `exemplaires`, les autres que `c` a sur lui, les mêmes
 *  formes et la même matière admises. LRCC 23 l.447 */
export function armesAEnchanter(c: Combatant, o: Extract<GameOp, { op: 'augmentWeapon' }>, source: EffectSource | undefined, exemplaires: number, cat: Catalogue): ItemInstance[] {
  const tenue = armeAEnchanter(c, o, source, cat);
  if (o.exemplaires === undefined) return tenue ? [tenue] : [];
  const autres = (c.items ?? []).filter((i) => i.uid !== tenue?.uid && !i.destroyed && !i.horsDuMonde && (i.kind === 'melee' || i.kind === 'distance') && admetLArme(i, o, cat));
  return [...(tenue ? [tenue] : []), ...autres].slice(0, exemplaires);
}

/** L'enchantement `o` admet-il l'arme `i`, à sa fiche, sa matière et sa forme ? LDB 42 l.145 */
const admetLArme = (i: ItemInstance, o: Extract<GameOp, { op: 'augmentWeapon' }>, cat: Catalogue): boolean =>
  (!o.armes || o.armes.some((id) => id === i.trappingId)) && deLaMatiereVisee(i, o.matiere, cat) && (!o.requiresWeapon || o.requiresWeapon.some((id) => id === i.shape?.id));

/** L'arme tenue du set actif de `c` que l'enchantement `o` admet (`requiresWeapon`, `matiere`) : celle qui porte la Qualité dont
 *  l'enchantement naît (`source`), sinon la première ; `undefined` sans elle, ou si `magie` la refuse. LDB 42 l.145 ; LDB 43 l.252, l.281 ; ADE II 21 l.247 ; RM 48 l.103 */
export function armeAEnchanter(c: Combatant, o: Extract<GameOp, { op: 'augmentWeapon' }>, source: EffectSource | undefined, cat: Catalogue): ItemInstance | undefined {
  if (o.objet !== undefined) return (c.items ?? []).find((i) => i.uid === o.objet);
  const lo = activeLoadout(c);
  const admises = [lo?.main, lo?.secondaire]
    .map((u) => objetDeSlot(c, u, cat))
    .filter((i): i is ItemInstance => !!i && isWeaponActive(c, i.uid) && admetLArme(i, o, cat));
  const arme = (source?.kind === 'qualite' ? admises.find((i) => resolveQualities(i, cat).some((q) => q.id === source.id)) : undefined) ?? admises[0];
  return arme && (o.magie === undefined || estMagique(arme, cat) === (o.magie === 'requise')) ? arme : undefined;
}

/** Les Qualités de `o.auChoix` que `arme` n'a pas, offertes au choix du porteur. ADE II 21 l.247 */
export function choixDeLaQualite(arme: ItemInstance, o: Extract<GameOp, { op: 'augmentWeapon' }>, cat: Catalogue): ChoixDOp[] {
  return (o.auChoix ?? []).filter((id) => !hasQuality(arme, id, cat)).map((id) => ({ key: id, label: libelleDe('qualities', id, cat) }));
}

/** L'entrée de journal qui dit que l'op est restée sans objet sur `c` ; une Durée de maladie qui ne peut pas raccourcir
 *  se dit par son fait de valeur 0, comme l'application qui la tente. */
export const entreeSansObjet = (c: Combatant, raison: RaisonSansObjet | FaitDeDureeDeMaladie): EntreeDuJournal =>
  'genre' in raison ? entreeDeFait(c, raison) : entreeDeSansObjet(nomDe(c), raison);

/** L'op `wounds` inflige-t-elle des Dégâts, et non une perte de Blessures ? LDB 43 l.107, l.115 ; CRB 067 l.288 */
export const estUnDegat = (o: Extract<GameOp, { op: 'wounds' }>): boolean => o.ignoreTB === false || !!o.enDegats;

/** Ce que l'objet `id` a produit : tout ce qui vient de lui, ou, s'il a plusieurs préparations, de celles qui sont un
 *  poison. ZI 47 l.113 ; MSRC 09 l.7-23 */
export function vientDeLObjet(id: string, cat: Catalogue): (e: Parameters<typeof effectRef>[0]) => boolean {
  const origine = effectRef({ source: { kind: 'objet', id } });
  const fiche = entreeDe('trappings', id, cat);
  const empoisonne = (preparation: PreparationId | undefined): boolean => {
    const usage = usageDe(fiche, trappingDuCatalogue(cat), preparation);
    return !!usage && usageDePoison(usage.consumable);
  };
  return (e) => memeSource(effectRef(e), origine) && (!fiche?.preparations || empoisonne(e.source?.preparation));
}

/** Les ops viennent-elles d'un Sort, de son effet ou de son contrecoup ? HEPG 47 l.73 */
export const dUnSort = (ctx: OpsCtx): boolean => (ctx.sortDuContrecoup ?? ctx.sourceSpellId) !== undefined;
/** Le lanceur dont une op lève le Sort `id` : celui du même Sort qui la joue, celui du Sort qui a posé sur l'arme du coup l'effet
 *  à la touche qui la joue, ou quiconque. LDB 46 l.122 */
export const lanceurLeve = (id: string, { sourceSpell, caster, weapon }: Pick<OpsCtx, 'sourceSpell' | 'caster' | 'weapon'>): string | undefined =>
  (sourceSpell?.spellId === id ? sourceSpell
    : weapon?.uid ? caster?.activeEffects?.find((e) => e.spell?.spellId === id && (e.enchantRef ?? e.conjuredSet)?.itemUid === weapon.uid)?.spell : undefined)?.casterId;

/** Les effets actifs que lève l'op `o` : l'effet durable qu'elle nomme, ou tout effet que son objet d'origine
 *  (`vientDeLObjet`) ou son Sort a posé sur le porteur ; l'enduit d'une arme (`enchantRef`) vise qui elle touche et reste. CRB 047 l.89 ; ZI 47 l.85 */
export function effetVise(o: Extract<GameOp, { op: 'leverLEffetDurable' }>, ctx: Parameters<typeof lanceurLeve>[1], cat: Catalogue): (e: ActiveEffect) => boolean {
  if (o.effet) return (e) => estLEffet(e, o.effet, o.target) && (!o.surLeSort || e.surLeSort === o.surLeSort.id) && (!o.groupe || e.groupe === o.groupe.id);
  if (o.spell) return (e) => isFromSpell(e, o.spell.id, lanceurLeve(o.spell.id, ctx));
  const deLui = vientDeLObjet(o.origine.id, cat);
  return (e) => !e.enchantRef && deLui(e);
}

/** Les modificateurs d'incantation que lève l'op `o` : ceux que son objet d'origine a posés. MSRC 10 l.77 */
export function contrecoupVise(o: Extract<GameOp, { op: 'leverLEffetDurable' }>, cat: Catalogue): (p: CastPenalty) => boolean {
  return o.effet || o.spell ? () => false : vientDeLObjet(o.origine.id, cat);
}

/** Un de ces `symptomes` a-t-il posé le pion `p` ? AU2 24 l.90 */
export const estDesSymptomes = (p: { source?: EffectSource }, symptomes: readonly string[]): boolean => p.source?.kind === 'symptome' && symptomes.some((id) => id === p.source?.id);

/** Les pions d'État que lève l'op `o` sur `c` : ceux que son objet d'origine ou son Sort a posés, hors les États `sauf` et l'État qu'un
 *  verrou tient. CRB 040 l.5-7 ; CRB 042 l.95 */
export function pionVise(o: Extract<GameOp, { op: 'leverLEffetDurable' }>, c: Combatant, ctx: Parameters<typeof lanceurLeve>[1], cat: Catalogue): Parameters<typeof retirerLesPions>[1] {
  if (o.spell) return (p, inst) => pionLeveAvecLeSort(p, inst, c, o.spell.id, lanceurLeve(o.spell.id, ctx), cat);
  if (!o.origine) return () => false;
  const deLui = vientDeLObjet(o.origine.id, cat);
  return (p, inst) => deLui(p) && !o.sauf?.some((e) => e.id === inst.id) && !isConditionLocked(inst, c, cat);
}

/** L'État que l'op `o` retire à `c` : celui qu'elle nomme, sinon le premier hors de `sauf`. CRB 066 l.183 */
export const etatARetirer = (c: Combatant, o: Extract<GameOp, { op: 'removeCondition' }>): string | undefined =>
  o.id?.id ?? c.conditions.find((e) => !o.sauf?.some((id) => id === e.id))?.id;

type OpDeTaille = Extract<GameOp, { op: 'taillerLObjet' }>;
/** L'objet `it` porte-t-il une Qualité que `o` retire ? */
export const aRetirer = (it: ItemInstance, o: OpDeTaille): boolean => it.qualities.some((q) => o.remove?.some((id) => id === q.id));
/** Les armures de `c` que `o` a à reprendre : faites pour une autre Taille, ou à une Qualité qu'elle retire. ADE II 21 l.304 */
export const armuresARajuster = (c: Combatant, o: OpDeTaille): ItemInstance[] =>
  (c.items ?? []).filter((it) => it.kind === 'armor' && (!possessionASaTaille(it.sizeFor, o.pour ?? c.size) || aRetirer(it, o)));

/** La raison pour laquelle l'op de RETRAIT ou de SOIN `o` n'a rien à ôter ni à rendre à `c` sous `ctx` (État, Trait
 *  accordé, état ou Trait psychologique, maladie, Blessure critique, Péché, Blessures, Aide Médicale, pansement), ni
 *  l'op de POSE rien à poser (État auquel `c` est immunisé, état psychologique déjà subi, forme déjà prise ou déjà
 *  quittée), ni l'op qui vise une part de la fiche rien à viser (arme tenue à enchanter, cuir à user, Trait psychologique à suspendre, Indice à changer, jauge tenue où le facteur ne compte pas déjà, Compétence de
 *  la divinité), ni l'op qui nourrit aucune faim à couvrir, ni le soin sans magie d'un porteur de `soinMagiqueSeul`
 *  (VDM 83 l.189), ou `null` : l'op changerait la fiche. Prédicat UNIQUE : `applyOps` saute sans un mot l'op sans objet, les gestes délibérés disent sa
 *  raison (`entreeSansObjet`) ; les ops dont seule l'application révèle l'absence la disent elles-mêmes. */
export function opSansObjet(c: Combatant, o: GameOp, ctx: ContexteDeRetrait): RaisonSansObjet | FaitDeDureeDeMaladie | null {
  const cat = catalogueDu(ctx);
  if (estUnSoin(o) && traitCapability(c, 'soinMagiqueSeul', cat) && !sourceMagique(ctx, cat)) return { motif: 'soinMagiqueSeul' };
  switch (o.op) {
    // Une pose récurrente (`perRound`) est jugée à chaque Round, par l'op littérale qu'elle rejoue.
    case 'condition': return !o.perRound && !o.malgreLImmunite && (immuniseALEtat(c, o.id.id, cat) || (!!ctx.location && etatEcarteParLArmure(c, o.id.id, ctx.location, cat))) ? { op: 'condition', etat: o.id.id } : null;
    case 'removeCondition': {
      if (o.grapple) return c.grapplingWith?.length ? null : { op: 'removeCondition' };
      if (o.desSymptomes) return c.conditions.some((x) => x.pionsLies?.some((p) => estDesSymptomes(p, o.desSymptomes!))) ? null : { op: 'removeCondition' };
      const id = etatARetirer(c, o);
      if (!id) return { op: 'removeCondition' };
      const verrouille = o.verrouCompris === true;
      const retirable = porteursDeLEtat(c, id, sourceDuCtx(ctx)).length > 0 || c.conditions.some((x) => (x.id === id || entreeDe('etats', x.id, cat)?.retireAvec?.some((e) => e === id)) && (verrouille || pionsRetirables(c, x.id, false, cat) > 0));
      return retirable ? null : { op: 'removeCondition', etat: id };
    }
    case 'rollMutation': return isObjet(c) ? { op: 'rollMutation' } : null;
    case 'removeTrait':
      return traitsAccordesPar(c, o.trait.id, ctx.source).length ? null : { op: 'removeTrait', trait: o.trait };
    case 'indiceMod':
      return c.traits?.some((t) => t.id === o.trait.id && t.value !== undefined && !(typeof o.amount === 'number' && o.amount < 0 && t.value <= (o.min ?? 0))) ? null : { op: 'indiceMod', trait: o.trait };
    case 'endPsych': {
      if (afflictionsFinies(c, o, ctx, cat).length) return null;
      const type = typeDeFin(o, ctx);
      return type ? { op: 'endPsych', psych: type } : { op: 'endPsych' };
    }
    case 'beginPsych': {
      const immunisant = o.active === false ? undefined : etatImmunisant(c, o.psychType.id, cat);
      if (immunisant) return { op: 'beginPsych', psych: o.psychType.id, immunisePar: immunisant.type };
      const ignoree = o.active !== false && psychologiesIgnorees(c).includes(o.psychType.id);
      return ignoree || poseSansEffet(c, o, cat) ? { op: 'beginPsych', psych: o.psychType.id } : null;
    }
    case 'transform': return dansLaForme(c, o.tag) ? { op: 'transform' } : null;
    case 'endTransform': return dansLaForme(c, o.tag) ? null : { op: 'endTransform' };
    case 'removePsychTrait': return rangDuTraitARetirer(c, o) < 0 ? { op: 'removePsychTrait' } : null;
    case 'penitenceAchevee': return effetsAPenitence(c).length ? null : { op: 'penitenceAchevee' };
    case 'oublierLesCauchemars': return c.nightmares ? null : { op: 'oublierLesCauchemars' };
    case 'sinMod': return o.amount === 0 || (o.amount < 0 && !(c.sinPoints ?? 0)) ? { op: 'sinMod' } : null;
    case 'testDActivite': return doseDejaPrise(c, cleDuTestDActivite(o), 'jour', jourDuTest(o, ctx)) ? { op: 'testDActivite' } : null;
    case 'retirerLIvresse': return porteurDIvresse(c) ? null : { op: 'retirerLIvresse' };
    case 'consacrerLeCorps': return (o.ame ? c.ameBannie : o.domain ? c.corpsConsacre?.includes(o.domain.id) : c.corpsPerdu) ? { op: 'consacrerLeCorps' } : null;
    case 'ranimer': return peutEtreRanime(c, o.depuis.minutes, ctx.now) ? null : { op: 'ranimer' };
    case 'cureDisease':
      return maladiesAGuerir(c, o.disease?.id, o.saufMagiques, cat).length && comptePositif(o.count ?? 1, o.countParDR, ctx) ? null : { op: 'cureDisease' };
    case 'remedeDeMaladie': return maladieSansRemede(c, o.disease.id, o.evite) ? null : { op: 'cureDisease' };
    case 'muerLaMaladie': return maladiesAGuerir(c, o.disease.id, undefined, cat).length ? null : { op: 'cureDisease' };
    case 'cureCriticalWound':
      if (o.sequelle) return (c.traumas ?? []).some((tr) => tr.traumaId === o.sequelle!.id) ? null : { op: 'cureCriticalWound' };
      if (o.prothese && protheseAPoser(c) !== undefined) return null;
      return (o.regeneration ? occurrenceARegenerer(c) !== undefined : (c.caracteristiquesPerdues ?? []).some((p) => p.regain.soinDeCritique) || (c.traumas ?? []).some((tr) => guerieParUnSoinDeCritique(tr, cat)) || (o.chirurgie && surgeryTraumas(c).length > 0)) && comptePositif(o.count ?? 1, o.countParDR, ctx) ? null : { op: 'cureCriticalWound' };
    case 'ouvrageEnCours': {
      const vise = ouvrageAAmeliorer(c, o, cat);
      return 'cause' in vise ? { op: 'ouvrageEnCours', cause: vise.cause } : null;
    }
    case 'abregerLaFracture': return fractureAAbreger(c, cat) ? null : { op: 'abregerLaFracture' };
    case 'reduceDiseaseDays': {
      const opts = { disease: o.disease?.id, once: o.oncePerDisease };
      const dz = maladieABenir(c, opts, cat);
      if (!dz) return { op: 'reduceDiseaseDays', ...(opts.disease ? { ciblee: true } : {}), ...(opts.once ? { benie: true } : {}) };
      const raccourcit = dz.minutesLeft > MINUTES_PER_DAY && (!!o.dice || comptePositif(o.jours ?? 1, o.joursParDR, ctx));
      return o.oncePerDisease || raccourcit ? null : { genre: 'dureeDeMaladie', cible: c.id, camp: campOf(c), id: dz.id, valeur: 0 };
    }
    case 'nourrir':
      if (o.enCas ? c.hunger?.coveredDay : c.hunger?.coveredDay === true) return { op: 'nourrir', cause: 'journeeCouverte' };
      return o.enCas && (c.hunger?.enCas ?? 0) >= bonusDe(c, 'endurance', undefined, cat) ? { op: 'nourrir', cause: 'enCasDeSuite' } : null;
    case 'aideMedicale':
      return aideOperante(c, 'medicalAid') ? null : { op: 'aideMedicale' };
    case 'toilette': return aLaver(c, cat) ? null : { op: 'toilette' };
    case 'heal': {
      const rendable = (o.ouvrage || soinMagiqueOperant(c, cat)) && cappedHealAmount(c, 1, cat, limitesDuSoin(o, ctx)) > 0;
      if (o.perdues ? rendable && blessuresDExposition(c, o.perdues) > 0 : rendable || aideOperante(c, ctx.sourceSpellId != null ? 'magic' : 'medicalAid')) return null;
      if (c.wounds.current < c.wounds.max && guerisonReservee(c, ctx, cat)) return { motif: 'guerisonReservee' };
      return { op: 'heal', ...(o.perdues ? { perdues: o.perdues } : {}) };
    }
    case 'suppressSymptom':
      return entreeDe('symptoms', o.symptom.id, cat)?.capabilities?.infectionDePlaie && !infectionsActives(c, cat)
        ? { op: 'suppressSymptom' } : null;
    case 'convalescenceAbregee': return lesionAAbreger(c, o.lesions) ? null : { op: 'convalescenceAbregee' };
    case 'preventInfection':
      return c.plaieOuverte || plaieAPanser(c) ? null : { op: 'preventInfection' };
    case 'leverLEffetDurable':
      if (o.effet && o.objetVise) return c.items?.some((i) => [ctx.objet ?? []].flat().includes(i.uid) && i.effetsDurables?.includes(o.effet)) ? null : { op: 'leverLEffetDurable', effet: o.effet };
      if ((c.activeEffects ?? []).some(effetVise(o, ctx, cat)) || (c.castPenalties ?? []).some(contrecoupVise(o, cat)) || c.conditions.some((inst) => inst.pionsLies?.some((p) => pionVise(o, c, ctx, cat)(p, inst)))) return null;
      return o.effet ? { op: 'leverLEffetDurable', effet: o.effet } : o.spell ? { op: 'leverLEffetDurable', sort: o.spell.id } : { op: 'leverLEffetDurable', origine: o.origine.id };
    case 'augmentWeapon': {
      const [arme] = armesAEnchanter(c, o, ctx.source, 1, cat);
      return arme && (!o.auChoix || choixDeLaQualite(arme, o, cat).length) ? null : { op: 'augmentWeapon' };
    }
    case 'effetDurable': return !o.objet || exemplaireSansEffet(c, o.objet.id, o.effet) ? null : { op: 'effetDurable', objet: o.objet.id };
    case 'echecDExposition': return !o.remove || echecsDExpositionPoses(c, o.volet, cat).length ? null : { op: 'echecDExposition', volet: o.volet };
    case 'damageArmour': return (o.auHasard !== undefined ? paUnParUn(c, cat).length : o.moitie ? armureAReduire(c, o.bypass!, cat) : o.bypass ? piecesADetruire(c, ctx.location ?? 'corps', o.bypass, cat).length
      : (!o.matiere && !o.objet) || armureAUser(c, o, cat, ctx.source?.exemplaire)) ? null : { op: 'damageArmour' };
    case 'suspendreLObjet': return !o.auChoix || sourcesASuspendre(c, cat).length ? null : { op: 'suspendreLObjet' };
    case 'interruptFocus': return focaliseEncore(c) ? null : { op: 'interruptFocus' };
    case 'objetPerdu': return o.tirage !== 'vise' || (o.cibleObjet ? objetsDissous(c, o.cibleObjet, cat) : []).length || [ctx.objet ?? []].flat().length ? null : { op: 'objetPerdu' };
    case 'reparerUnObjet': {
      const uids = ctx.objet === undefined ? undefined : [ctx.objet].flat();
      return !uids || c.items?.some((it) => uids.includes(it.uid) && (!!o.quality || !!it.destroyed || degatsSubis(it) > 0)) ? null : { op: 'reparerUnObjet' };
    }
    case 'prixFeint': case 'horsDuMonde':
      return (o.op === 'horsDuMonde' && o.reprendre ? c.items?.some((i) => i.horsDuMonde?.sort === ctx.sourceSpellId) : [ctx.objet ?? []].flat().length) ? null : { op: o.op };
    case 'inapercu': case 'poserLEtatDeLObjet': case 'transformerLObjet': case 'prendreEnMain':
      if (o.op === 'inapercu' && !o.cibleObjet && o.objet === undefined) return null;
      if (o.op === 'prendreEnMain' && o.de === 'sol') return null;
      return (o.cibleObjet ? objetsVisables(o.op === 'prendreEnMain' && o.de === 'cible' ? ctx.victime ?? c : c, o.cibleObjet, cat) : [o.objet ?? ctx.objet ?? []].flat()).length ? null : { op: o.op };
    case 'taillerLObjet': return !o.armures || armuresARajuster(c, o).length ? null : { op: 'taillerLObjet' };
    case 'suppressPsych':
      return c.psychTraits?.length || effectivePsychTraits(c, cat).length || isFrenzyCapable(c, cat) ? null : { op: 'suppressPsych' };
    case 'deitySkillMod': return deitySkills(ctx.divinite ?? priestCult(c, cat), cat).length ? null : { op: 'deitySkillMod' };
    case 'oublierLeSort': return sortOublie(c, o, ctx) || ecritsOublies(c, o, ctx).length ? null : { op: 'oublierLeSort', ...(o.auHasard ? { auHasard: o.auHasard } : {}) };
    case 'perdreUnAcquis': return acquisDesigne(o) || o.aDefaut || acquisAPerdre(c, o, cat).length ? null : { op: 'perdreUnAcquis' };
    case 'suppressTalents': return o.talents || talentDuContrecoup(c, ctx, cat) ? null : { op: 'suppressTalents' };
    case 'jauge': {
      const jauge = jaugeDuCatalogue(o.jauge.id, cat);
      if (!tientLaJauge(c, jauge, cat)) return { op: 'jauge', jauge: jauge.id, cause: 'nonTenue' };
      return o.facteur && dejaCompte(etatDeLaJauge(c.jauges, jauge), jauge, o.facteur.id) ? { op: 'jauge', jauge: jauge.id, facteur: o.facteur.id, cause: 'dejaCompte' } : null;
    }
    default: return null;
  }
}

type Oubli = Extract<GameOp, { op: 'oublierLeSort' }>;
/** Le Sort connu de `c` que `o` lui fait oublier : le sien, l'un des siens au rang que `lire` tire, sinon celui du contrecoup.
 *  CRB 070 l.208 ; EDOC 104 l.25 ; TT 11 l.80 */
export function sortOublie(c: Combatant, o: Oubli, ctx: Pick<OpsCtx, 'sortDuContrecoup' | 'catalogue'>, lire: () => number = () => 1): string | undefined {
  if (o.auHasard) {
    const siens = sortsAOublier(c, catalogueDu(ctx));
    return siens[siens.length > 1 ? lire() - 1 : 0];
  }
  const sort = o.spell?.id ?? ctx.sortDuContrecoup;
  return c.spells?.find((id) => id === sort);
}
/** Le passif `op` tel que son effet le garde : son `plus`, résolu, s'ajoute à son modificateur. TT 11 l.292 */
export function passifPose<O extends GameOp>(op: O, c: Combatant, cat: Catalogue): O {
  if ((op.op !== 'skillMod' && op.op !== 'charMod') || op.plus === undefined) return structuredClone(op);
  const { plus, mod, ...reste } = op, resolue = (f: Parameters<typeof resolveFormula>[0]): number => resolveFormula(f, c, undefined, undefined, undefined, undefined, undefined, undefined, cat);
  return { ...reste, mod: resolue(mod) + resolue(plus) } as O;
}

/** Les écrits de `c` où ce Sort est inscrit, quand `o` les efface (`ecrits`), ou le grimoire où il le lit, quand elle en brûle la page (`page`).
 *  EDOC 104 l.25 ; VDM 10 l.262 */
export function ecritsOublies(c: Combatant, o: Oubli, ctx: Pick<OpsCtx, 'sortDuContrecoup' | 'grimoire' | 'catalogue' | 'resolveTrapping'>): ItemInstance[] {
  const sort = o.spell?.id ?? ctx.sortDuContrecoup;
  if (o.page) return (c.items ?? []).filter((i) => i.uid === ctx.grimoire && !i.destroyed && !!sort && !!i.sortsEcrits?.includes(sort));
  const cat = catalogueDu(ctx);
  return o.ecrits ? parcheminsDe(c, ctx.resolveTrapping ?? ((id) => entreeDe('trappings', id, cat))).flatMap((p) => (p.sort === sort && !p.recueil ? [p.item] : [])) : [];
}

/** Le Talent de `c` qui ouvre le Sort du contrecoup (`OpsCtx.sortDuContrecoup`). CRB 070 l.193 */
export function talentDuContrecoup(c: Combatant, ctx: Pick<OpsCtx, 'sortDuContrecoup'>, cat: Catalogue): Id<'talent'> | undefined {
  const sort = entreeDe('spells', ctx.sortDuContrecoup, cat);
  return entreeDe('talents', sort && eligibleTalent(c, sort, cat)?.talentId, cat)?.id;
}

/** La raison pour laquelle les ops de RÉUSSITE `ops` d'un geste délibéré (Activité, consommable) n'auraient
 *  rien à changer à `c` : chacune est `opSansObjet`, et la première dit pourquoi ; `null` sinon, ou quand l'une attend encore son argument
 *  (`attendUnArgument`). */
export function reussiteSansObjet(c: Combatant, ops: readonly GameOp[], ctx: ContexteDeRetrait): RaisonSansObjet | FaitDeDureeDeMaladie | null {
  if (!ops.length) return null;
  const raisons = ops.map((o) => (attendUnArgument(o) ? null : opSansObjet(c, o, ctx)));
  return raisons.every((r) => r != null) ? raisons[0] : null;
}

/** Ce que disent les ops `ops` d'une rangée TIRÉE (Colère des dieux, Incantation Imparfaite) qui n'ont rien à changer à
 *  `c` : une entrée par op sans objet (`opSansObjet`), jugée avant l'application qui la tait. LDB 40 l.56-86 ;
 *  LDB 46 l.57-78 */
export const sansObjetDeLaRangee = (c: Combatant, ops: readonly GameOp[], ctx: ContexteDeRetrait): EntreeDuJournal[] =>
  ops.flatMap((o) => { const raison = opSansObjet(c, o, ctx); return raison ? [entreeSansObjet(c, raison)] : []; });

const unParCle = (choix: readonly ChoixDOp[]): ChoixDOp[] => [...new Map(choix.map((x) => [x.key, x])).values()];

/** Ce que l'op `suspendreLObjet` au choix offre à son auteur chez `c` : les Sorts qu'il porte, ses objets magiques, puis les
 *  Sorts qu'il connaît. HEPG 42 l.81 */
export function sourcesASuspendre(c: Combatant, cat: Catalogue): ChoixDOp[] {
  const portes = effetsAgissants(c).flatMap((e) => { const r = effectRef(e); return r?.category === 'spells' ? [r.id] : []; });
  const sorts = (ids: readonly string[]): ChoixDOp[] => ids.map((id) => ({ key: cleDeSource('spells', id), label: libelleDeRef('spells', { id }, undefined, cat) }));
  const objets = objetsMagiques(c, cat).flatMap((i): ChoixDOp[] => (i.trappingId === undefined ? [] : [{ key: cleDeSource('trappings', i.trappingId), label: dataLabel(i.label) }]));
  return unParCle([...sorts(portes), ...objets, ...sorts(c.spells ?? [])]);
}

/** Les caps qu'une poussée au choix offre à son auteur. HEPG 42 l.137 ; TOS 28 l.107 */
export const capsAuChoix = (): ChoixDOp[] => DIR8_ORDER.map((key) => ({ key, label: t(`incantation.direction.${key}`) }));

/** Les objets que l'op `objetPerdu` `o` prend à `c`, `lire` rendant la face de son dé. CRB 047 l.69 ; LDB 22 l.107 ; Lustria 83 l.120 ; ADE II 21 l.160 */
export function objetsPerdus(c: Combatant, o: Extract<GameOp, { op: 'objetPerdu' }>, lire: () => number, cat: Catalogue): ItemInstance[] {
  if (o.tirage === 'vise') return [];
  if (o.tirage === 'reclames') return objetsAuMonde(c).filter((it) => griefsDeLObjet(it, cat).some((g) => g.peuple.id === o.peuple?.id));
  if (o.tirage === 'plusLourds') return objetsADelester(c, garanti(o.encGarde, o.tirage, 'Encombrement gardé'), cat);
  const objets = objetsAPerdre(c, o, cat);
  if (o.tirage === 'moinsPrecieux') return objets.sort((a, b) => valeurDeLObjet(a, cat) - valeurDeLObjet(b, cat)).slice(0, 1);
  if (o.tirage === 'plusPrecieux') return [objetLePlusPrecieux(c, cat, objets)].filter((i) => i !== undefined);
  return objets.length > 1 ? [objets[lire() - 1]] : objets;
}
