/** Formules des quantités d'une op, et ce qu'elles valent hors du jet. */

import { type DiceSpec, moyenneDuDe } from '../dice';
import type { CharKey, Combatant } from '../types';
import type { TermeDeBareme } from '../modeleDeProgression';
import type { RegleOptionnelleId } from '../policy';
import type { SizeCategory } from '../size';
import type { Id } from '../../data/schemas/grammaire/ref';
import { type Elan, elanApresGain, elanApresPerte } from '../elan';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { caracDuCombattant, estAuDR, evaluer, referentDuLancer, resolveFormula, valeurSansTirage } from '../formule';
import type { z } from 'zod';
import type { fenetreDeDeterminationSchema } from '../../data/schemas/grammaire/mecanique/valeursDOp';
import type { Duration } from '../duration';
import type { perSLSchema } from '../../data/schemas/grammaire/valeurs/plages';

/** Autant de dés que le DR du Test courant, aucun sans DR positif (`desTires`). HEPG 45 l.69 */
export type DesAuDR = { n: { dr: true }; sides: number };

/** Termes dont la valeur ne se connaît qu'AU jet : les dés, la VALEUR du jet d'une op `rollThreshold`
 *  (`{rolled}` — Régénération « récupère [le dé] PB »), les DR du Test courant. */
export type TermeDeJet =
  | { dice: DiceSpec | DesAuDR }
  | { rolled: true }
  | TermeDeDR
  /** Le DR du Test que l'auteur du Flow a jeté (`ctx.jetDeLAuteur`). #7491 */
  | { dr: 'auteur' }
  /** Les DR alloués à l'option du Sort (`ctx.drDOption`). HEPG 42 l.19 */
  | { dr: 'option' }
  | TermeLie;

/** DR (Degrés de Réussite) du Test COURANT (`ctx.issue`), pour une quantité échelonnée par la marge que `parDR`, pas
 *  linéaire ajouté à un socle, n'exprime pas : celle de Mendier. Hors d'un Test : 0. `'incantation'` lit
 *  `ctx.drDIncantation`. LDB 09 l.97 ; LRCC 23 l.197 */
export type TermeDeDR = { dr: true | 'incantation' };

/** VALEUR LIÉE dans la portée d'un Flow : `{tire, de}` la DÉFINIT, `{tire}` la RELIT. Toutes sont liées
 *  UNE fois au départ du Flow et substituées par leur valeur (`lierLesTirages`, `engine/marcheDuFlux.ts`) avant
 *  toute évaluation ; les dés d'une définition passent par la porte des dés de monde
 *  (`noyau/effets/ops.lierLaSuite`). MDG 79 l.164. Lue non liée, elle lève. */
export type TermeLie = { tire: string; de?: Formula };

/** La grammaire d'une quantité, paramétrée par les termes de jet qu'elle admet (`J`). */
export type FormuleDe<J> =
  | number
  | { bonusOf: CharKey }
  | { charOf: CharKey }
  | J
  /** INDICE de l'attaque NATURELLE en cours (« Morsure +10 », « Souffle +15 ») — injecté par le
   *  résolveur de manœuvre (`ctx.indice`). Permet d'authorer les Dégâts « Indice » d'une manœuvre en
   *  GameOp : `wounds { amount: {indiceOf:true}, ignoreTB:false, ignoreAP:false }`. 0 hors contexte. */
  | { indiceOf: true }
  /** Nombre de PIONS de l'État qui DÉCLENCHE l'effet (Empoisonné « 1 PB/pion », En Flammes « +1/pion ») —
   *  injecté par le bus d'événements (`ctx.stacks`) quand un `effects: onRoundEnd` d'État est joué. 0 hors contexte. */
  | { stacks: 'self' }
  /** ÉCART d'Avantage avec les adversaires ENGAGÉS (`max(0, meilleur Avantage ennemi engagé − le sien)`) —
   *  injecté par le dispatcher de combat (`ctx.engagedAdvantageGap`, calculé sur la `battle`). Valeur
   *  RELATIONNELLE de l'arène (Instable « perd la différence d'Avantage », LDB 85 l.177). 0 hors contexte. */
  | { engagedAdvantageGap: true }
  /** Blessures infligées par l'attaque/lancement courant (`ctx.woundsDealt`) — miroir Formula de la
   *  Condition `woundsDealt`. Absorption « Toute attaque qui touche la créature inflige une quantité ÉGALE
   *  de Dégâts à la victime absorbée » (EDO 82 l.53) : `wounds { amount: { woundsDealt: true } }`. 0 hors contexte. */
  | { woundsDealt: true }
  /** Dégâts du coup qui cause l'effet, avant l'encaisse de sa cible (`ctx.degatsDuCoup`). 0 hors contexte. EDOC 047 l.38 */
  | { degatsDuCoup: true }
  /** Le NI imprimé du Sort en jeu (`ctx.sourceSpellId`). 0 hors contexte. VDM 76 l.76 */
  | { niDuSort: true }
  /** BLESSURES MAXIMALES du référent (`wounds.max`) — « Le vaisseau perd 75 % de ses Blessures »
   *  (MDG 78 l.33) s'écrit `{parTranche:4, of:{times:{of:{blessuresMax:true}, facteur:3}}}`. 0 sans combattant. */
  | { blessuresMax: true }
  /** BLESSURES RESTANTES du référent (`wounds.current`). 0 sans combattant. AA 77 l.35 */
  | { blessuresRestantes: true }
  /** TAILLE du navire référent, sa longueur en mètres (MDG 54 l.55) : « payer 1d10 CO plus la Taille du
   *  navire en pistoles » (MDG 79 l.165). 0 hors du référent du navire de campagne (`referentDuNavire`). */
  | { tailleDuNavire: true }
  /** VALEUR de la cargaison en cale du navire référent, en sous de cuivre (Enc × prix de base de chaque lot) :
   *  « 10 % de la valeur de toute la cargaison » (MDG 79 l.166). 0 hors du référent du navire de campagne. `illicite` : celle
   *  des lots illicites du groupe (`lotsIllicites`, `noyau/carriers.ts`), avec ou sans navire (`referentDuHeros`). Salzenmund 69 l.46 */
  | { valeurCargaison: true | 'illicite' }
  /** NOMBRE de combattants distincts que le référent a mis hors de combat dans sa dernière rencontre (`misHorsDeCombat`),
   *  celui d'id `victime` seul quand il est posé ; pour un crédit de PX, le référent est le groupe engagé
   *  (`referentAuGroupe`). 0 hors d'un combattant. #5347 ; CRB 076 l.127 ; MyEdO/game#5204 */
  | { misHorsDeCombat: true; victime?: string }
  /** PX d'un poste du barème de récompense, lu sur le modèle de progression du référent (`pxDuBareme`).
   *  LDB 51 l.232-249 ; CRB 076 l.127-138 */
  | TermeDeBareme
  /** SOMME de termes (composition) — « 1d10 + (pions − 1) » des Dégâts d'En Flammes (LDB 16 l.84). Permet
   *  d'authorer une formule composée sans coder en dur l'addition au moteur. Récursif. */
  | { sum: FormuleDe<J>[] }
  /** FACTEUR multiplicatif (« 1d10 × 10 minutes » — Mystracine/Mandragore, LDB 71 l.33/35) : résout `of`
   *  puis multiplie par `facteur`. NB : `10d10` n'est PAS équivalent (distribution différente) — fidélité RAW.
   *  `facteur` est lui-même une `Formula` : le PRODUIT DE DEUX FORMULES (« (Force Mentale) × 1d10 minutes »,
   *  VDM 33 — Contact doré) s'écrit `{times:{of:{charOf:'force-mentale'}, facteur:{dice:{n:1,sides:10}}}}`. */
  | { times: { of: FormuleDe<J>; facteur: FormuleDe<J> } }
  /** VALEUR d'une RÈGLE OPTIONNELLE du registre (`src/data/reglesOptionnelles.json`, lue par
   *  `regle(id, cat)`, `formule.ts`) — terme GÉNÉRAL : toute quantité qu'un livre ne chiffre pas (`maison`) reste ÉDITABLE
   *  au panneau in-game au lieu d'être figée dans le moteur. Une règle non numérique (ou inconnue) vaut
   *  0, comme toute formule malformée. */
  | { rule: RegleOptionnelleId }
  /** BORNE BASSE d'un terme (`max(minimum, of)`) — clause d'ENTRÉE du livre, portée par la formule
   *  qui la reçoit : « inutilisable pour 1d10 – (Bonus d'Endurance) Rounds (minimum de 1) »
   *  (`AA 46 l.45`, `LDB 18 l.110`) s'écrit `{minimum:1, of:{sum:[…]}}`. Récursif. `minimum` nomme CE
   *  concept seul — `atLeast` est déjà le seuil d'un palier (`rollThreshold`) et d'une Condition. */
  | { minimum: number; of: FormuleDe<J> }
  /** NOMBRE DE TRANCHES ENTIÈRES de `parTranche` dans `of` (`⌊of / parTranche⌋`) — « l'État Sonné pour
   *  chaque tranche de 5 Blessures subies » (`LDB 85 l.324`) s'écrit
   *  `{minimum:1, of:{parTranche:5, of:{woundsDealt:true}}}`. Récursif. */
  | { parTranche: number; of: FormuleDe<J> }
  /** CORRUPTION du référent, ses points (`Combatant.corruption`). ISS 09 l.49 ; AU2 05 l.203 */
  | { corruption: true }
  /** Le nombre de mutations (`mutationsComptees`). HEPG 47 l.212 */
  | { mutations: true }
  /** DOSES de l'objet nommé que le référent a prises ce jour (`Combatant.dosesDuJour`). MSRC 10 l.77 */
  | { dosesDuJour: { id: string } }
  /** PA PORTÉS par le référent, sommés sur ses Localisations (`paPortes`, `engine/armourBypass`). Lustria 53 l.73 */
  | { paPortes: true }
  /** PA du bouclier qui compte pour le référent (`paDuBouclier`, `engine/armourBypass`). CRB 021 l.592 ; CRB 087 l.34 */
  | { paDuBouclier: true }
  /** MOUVEMENT du référent sous ses États et son Encombrement (`effectiveMovement`, `engine/encumbrance`). HEPG 30 */
  | { movement: true }
  /** CRANS DE TAILLE qui séparent le référent de la Taille nommée, quand il est plus petit (`sizeGap`), 0 sinon.
   *  Lustria 83 l.114 */
  | { cransSousLaTaille: SizeCategory }
  /** VALEUR de la Compétence nommée chez le référent (`skillBaseValue`, `engine/skills`). CRB 070 l.527 ; CRB 067 l.366 */
  | { skillOf: { id: string } }
  /** NIVEAU auquel le référent porte le Talent nommé (`niveauDuTalent`, `engine/talentEffects`), 0 sans lui.
   *  DPG 21 l.55, l.79 */
  | { niveauDuTalent: { id: string } }
  /** TAILLE du lieu où se tient le groupe (`tailleDuLieu`, `noyau/worldMap.ts`), figée en littéral à la composition de
   *  l'Activité qui la lit (`flowDeLActivite`) ; 0 hors d'elle, comme `indiceOf` hors d'une manœuvre. LDB 23 l.116 */
  | { tailleDuLieu: true }
  /** MISE du joueur, en sous de cuivre, figée en littéral à la composition de l'Activité qui la lit (`flowDeLActivite`) ;
   *  0 hors d'elle. DSLF 040 l.17-19 */
  | { mise: true }
  /** RÉSERVE du véhicule de l'auteur (`OpsCtx.hull`, à défaut l'auteur) : son score, ou ce qui le sépare de son maximum sûr
   *  (`Jauge.surete`), négatif au-dessus. 0 sans réserve. EW 18 l.7-9 */
  | { reserve: 'score' | 'marge' }
  /** Les vivants à `radiusM` au plus du lanceur, hors lui et ses adversaires, figés en littéral au lancer du Sort qui les
   *  lit (`avecLesPresents`, `noyau/combat/imparfaite.ts`) ; 0 hors de lui. DSLF 024 l.43 */
  | { presents: { radiusM: FormuleDe<J> } }
  /** Les pions que le référent porte de l'État. MDG 53 l.72 */
  | { etat: Id<'etat'> }
  /** STANDING du référent dans son Échelon (`actorStatus`, `engine/social`). LSS 41 l.41 */
  | { standing: true }
  | SurLaCible<J>;

/** Le contenu lu sur la CIBLE de l'op, et non sur le lanceur : un terme d'application, admis dans la seule grammaire
 *  avec jet (la cible n'est connue qu'à l'application). Évalué sans cible, il lève (`cibleNonLiee`). #6215 ;
 *  ISS 09 l.49 ; VDM 57 l.101 ; LDB 48 l.351 */
export type SurLaCible<J> = [J] extends [never] ? never : { surLaCible: FormuleDe<J> };

/** Quantité résolue à l'application : littéral, « (Bonus de X) », « (X) », dés, terme de jet. */
export type Formula = FormuleDe<TermeDeJet>;

/** Quantité LUE AVANT tout jet — portée, cibles et zone d'un Sort, bonus de DR, modificateur de Test
 *  affiché : aucun terme de jet n'y entre (#2817), son évaluation (`valeurSansTirage`) ne tire rien. */
export type FormuleSansTirage = FormuleDe<never>;

/** Quantité lue une fois le Test joué, sans aucun dé : la durée d'un Sort. Elle lit le DR (`{dr}`), son évaluation
 *  (`valeurAuDR`) ne tire rien. LRCC 23 l.457-465 */
export type FormuleAuDR = FormuleDe<TermeDeDR>;

/** Le prix d'un nœud `choix` : sans tirage, hormis la valeur liée qu'il définit, liée au départ du Flow
 *  (`lierLesTirages`) ; son évaluation (`valeurLiee`) ne tire rien. MDG 79 l.164-166 */
export type FormuleLiee = FormuleDe<TermeLie>;

/** L'Avantage d'un CAMP SANS FICHE (habitué, figurants) après des ops DÉCLARÉES : seul le vocabulaire
 *  d'Avantage s'y lit (`gainAdvantage`, `spendAdvantage`), par la porte de l'élan (`engine/elan`). Toute
 *  autre op lève : elle n'a aucun porteur où tomber (#2333). */
export function avantageDeCampSansFiche(avant: Elan, ops: readonly GameOp[], plafond: number, ref: Combatant | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): Elan {
  return ops.reduce((n, o) => {
    if (o.op === 'gainAdvantage') {
      if (typeof o.amount !== 'number' && !ref) throw new Error(`[avantage de camp] formule d'Avantage sans fiche où la résoudre (#2333)`);
      return elanApresGain(n, Math.max(0, typeof o.amount === 'number' ? o.amount : resolveFormula(o.amount, ref!, undefined, undefined, undefined, undefined, undefined, undefined, cat)), plafond, 'contenu', undefined, cat);
    }
    if (o.op === 'spendAdvantage') return elanApresPerte(n, o.amount ?? 'tout', 'contenu', undefined, cat);
    throw new Error(`[avantage de camp] op « ${o.op} » hors du vocabulaire d'Avantage d'un camp sans fiche (#2333)`);
  }, avant);
}

/** Clés reconnues d'une `Formula` OBJET — SOURCE UNIQUE, alignée sur l'union `Formula` et sur les
 *  branches de `resolveFormula`. Réutilisée par le garde-fou d'intégrité des données
 *  (`src/data/data-wellformed.test.ts`) pour valider les champs Formula des `GameOp` sans re-coder la liste. */
export const FORMULA_OBJECT_KEYS = ['bonusOf', 'charOf', 'dice', 'rolled', 'indiceOf', 'stacks', 'engagedAdvantageGap', 'woundsDealt', 'degatsDuCoup', 'niDuSort', 'blessuresMax', 'blessuresRestantes', 'misHorsDeCombat', 'tailleDuNavire', 'valeurCargaison', 'bareme', 'dr', 'tire', 'rule', 'sum', 'times', 'minimum', 'parTranche', 'corruption', 'mutations', 'dosesDuJour', 'paPortes', 'paDuBouclier', 'movement', 'cransSousLaTaille', 'skillOf', 'niveauDuTalent', 'tailleDuLieu', 'presents', 'mise', 'standing', 'etat', 'surLaCible', 'reserve'] as const;

/** Une valeur est-elle une `Formula` VALIDE — résoluble par `resolveFormula` sans planter ? `number` FINI,
 *  ou objet portant exactement une clé connue (`sum` récursif). PUR. Rejette une string (un `'$indice'`
 *  non substitué qui atteindrait `resolveFormula` — le bug qu'on garde), un objet vide, `NaN`/`Infinity`. */
export function isValidFormula(f: unknown): f is Formula {
  if (typeof f === 'number') return Number.isFinite(f);
  if (typeof f !== 'object' || f === null) return false;
  const o = f as Record<string, unknown>;
  if ('minimum' in o) return typeof o.minimum === 'number' && Number.isFinite(o.minimum) && isValidFormula(o.of);
  if ('parTranche' in o) return Number.isInteger(o.parTranche) && (o.parTranche as number) > 0 && isValidFormula(o.of);
  if ('sum' in o) return Array.isArray(o.sum) && o.sum.every(isValidFormula);
  if ('tire' in o) return typeof o.tire === 'string' && (o.de === undefined || isValidFormula(o.de));
  if ('surLaCible' in o) return isValidFormula(o.surLaCible);
  if ('times' in o) {
    const t = o.times as Record<string, unknown> | null;
    return !!t && typeof t === 'object' && isValidFormula(t.of) && isValidFormula(t.facteur);
  }
  return FORMULA_OBJECT_KEYS.some((k) => k in o);
}

/** Fenêtre d'une dépense de Point de Détermination sur l'État que porte une op `condition` PASSIVE, distincte de la durée
 *  de l'État posé (`durationRounds`/`durationMinutes`/`durationHours`). LDB 16 l.117 ; LDB 17 l.61 ; LDB 20 l.164, l.182 */
export type ResolveWindow = z.output<typeof fenetreDeDeterminationSchema>;

/** Résout la fenêtre ci-dessus en `Duration` sous `cat`, `undefined` pour un refus. PURE (`now` injecté). */
export function resolveWindowDuration(w: ResolveWindow | undefined, ref: Combatant, now: number, cat: Catalogue = catalogueDuProcessus()): Extract<Duration, { scale: 'rounds' | 'clock' }> | undefined {
  if (w === undefined) return { scale: 'rounds', left: 1 };
  if (w === 'none') return undefined;
  if (w.echelle === 'rounds') return { scale: 'rounds', left: valeurSansTirage(w.left, ref, cat) };
  return { scale: 'clock', until: now + valeurSansTirage(w.minutes, ref, cat) };
}

/** Échelle « par +N DR » d'un sort (LDB 41/42/47 — « +1 par +2 DR », « +DR Dégâts ») :
 *  appliquée au DR du jet d'incantation (`OpsCtx.issue`), jamais négative. */
export type PerSL = z.output<typeof perSLSchema>;
/** Estimation DÉTERMINISTE d'une `Formula` pour le SCORING (jamais de tirage — le planning ne doit PAS
 *  consommer le RNG seedable, sous peine de désync du flux déterministe / coop / tests reproductibles, et
 *  d'une magnitude aléatoire). Calque la convention statique de `missileDamage` (valeur écrite). Les dés
 *  rendent leur MOYENNE (`n×(faces+1)/2 + plus`) ; `(X)`/`(Bonus de X)` la valeur réelle (déterministe) ;
 *  `{rolled}` une valeur de référence neutre (le dé moyen d'un d10 ≈ 5,5) ; `{rule}` la valeur de la règle,
 *  comme `resolveFormula` (terme PUR et déterministe : il se score comme il se résout) ; les axes
 *  relationnels (écart d'Avantage/PB infligés) absents au planning → 0, l'Indice et les pions aussi sauf `indice` et `stacks` connus. `{minimum}` borne
 *  l'espérance de `of` — approximation : E[max(n,X)] ≥ max(n,E[X]). `cible` : la cible candidate que lit
 *  `surLaCible` (#5927). PUR, sans RNG. */
export function formulaExpectation(f: Formula, ref: Combatant, cat: Catalogue = catalogueDuProcessus(), cible: Combatant | undefined = undefined, indice: number | undefined = undefined, stacks: number | undefined = undefined): number {
  const referent = cible ? referentDuLancer(ref, cible, cat) : caracDuCombattant(ref, cat);
  const espere = (t: TermeDeJet): number => ('tire' in t && t.de !== undefined ? evaluer<TermeDeJet>(t.de, referent, espere, indice, stacks, undefined, undefined, cat) : jetEspere(t));
  return evaluer<TermeDeJet>(f, referent, espere, indice, stacks, undefined, undefined, cat);
}

/** Le terme de jet à son espérance (`formulaExpectation`) : dé moyen, `{rolled}` 5,5, `{dr}`, une valeur liée relue
 *  et tout objet inconnu (formule malformée) 0 ; une définition `{tire, de}` vaut l'espérance de `de`. */
function jetEspere(t: TermeDeJet): number {
  if ('dice' in t) return estAuDR(t.dice) ? 0 : moyenneDuDe(t.dice);
  if ('rolled' in t) return 5.5;
  return 0;
}
