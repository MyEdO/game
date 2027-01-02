import type { z } from 'zod';
import { estObjet } from '../../../../lib/objet.mjs';
import {
  estNomDAttaquesSubies,
  estNomDAttaqueGratuite,
  estNomDeMarqueurDeCombat,
  estNomDeZone,
  estNomDAlteration,
  estNomDOpDesHerosVises,
  estNomDOpDifferee,
  estNomDOpDuGroupe,
  estNomDOpDuNavire,
  estNomDeMeteo,
  estNomDOpDuWalkerDeCombat,
  estNomDOups,
  estNomDePoussee,
  estNomDeRebond,
  estNomDeTeleportation,
  type NomDeMarqueurDeCombat,
  type NomDOpDesHerosVises,
  type NomDOpDuGroupe,
  type NomDOpDuNavire,
  type NomDOpDuWalkerDeCombat,
} from '../../../../engine/famillesDOps';
import type { RegimeDePorteur } from '../ref';
import type { PayloadDeclare, ChampAChoixDeclare, ChampReserveDeclare } from './valeursDOp';
import type { DeclarationsDOps } from './declarationsRecursives';
import type { RegimeDuChamp } from './typesDesOps';
import type { Condition } from './conditions';
import { enTexte } from '../../../../lib/enTexte';

type ChampsAChoixDe<K extends string, D> = D extends PayloadDeclare<infer F>
  ? { [C in keyof F & string]: F[C] extends ChampAChoixDeclare ? `${K}.${C}` : never }[keyof F & string]
  : never;

/** `<op>.<champ>` de chaque champ à choix, DÉRIVÉ des déclarations du catalogue. */
export type ChampAChoix = { [K in keyof DeclarationsDOps & string]: ChampsAChoixDe<K, DeclarationsDOps[K]> }[keyof DeclarationsDOps & string];

type ChampsReservesDe<K extends string, D> = D extends PayloadDeclare<infer F>
  ? { [C in keyof F & string]: F[C] extends ChampReserveDeclare ? `${K}.${C}` : never }[keyof F & string]
  : never;

/** `<op>.<champ>` de chaque champ réservé, DÉRIVÉ des déclarations du catalogue. */
export type ChampReserve = { [K in keyof DeclarationsDOps & string]: ChampsReservesDe<K, DeclarationsDOps[K]> }[keyof DeclarationsDOps & string];

/** Les Conditions RÉSERVÉES à un porteur, admises par le régime `condition.<kind>` de sa famille et refusées
 *  nommément partout ailleurs. `cibleEnVue` ne se lit qu'au contexte d'une affliction psychologique ou d'un Sort qui retient sa cible (`localisationVisee`) ; `allieAuContact`
 *  qu'au début du Round, dans les effets de Trait (`onRoundStart`, relevé `releveDeRound`) ; `aBougeOuAgi` qu'à la fin
 *  du tour, dans les effets de Trait (`onTurnEnd`, budget du tour lu par `aBougeOuAgiCeTour`) ; `elanEnJeu` qu'au gain
 *  d'un État, dans les effets de Talent (`onGainCondition`, faits de la pose `FaitsDeLaPose`) ; `incantationCritique` et `touches` que dans
 *  les effets d'un Sort, joués par son lancer (`ctxDuLancer`) ; `interlocuteur` et
 *  `ecartAvecLInterlocuteur` que dans les `modificateurs` d'un Test qui décrit son interlocuteur (`vsGroups`, `vsStatus`) et
 *  dans les rangées de la règle du Statut (`regles.json`), et `ecartAvecLInterlocuteur` sur la ligne « Tests » d'un Talent (`matchApplies`) ; `objetIdentifie` et `respectDesExigences` qu'à
 *  la magie d'un objet (`conditionDeMagieSchema`) ; `enEspaceClos` que sur la ligne « Tests » d'un Talent, jugée pour son
 *  porteur (`matchApplies`, `conditionsTenues`) ; `lieuTenu` qu'à une rencontre, dont la scène porte la zone nommée
 *  (`conditionDeRencontreSchema`) ; `deDuTest` et `faitDeBataille` que dans la résolution d'une Activité, lue à son jet et à
 *  sa Scène (`resolutionDActivite.ts`) ; `unAdversaire` qu'au choix d'une doctrine de l'IA (`doctrines.json`).
 *  LDB 85 l.335 ; TT 10 l.181 ; CRB 021 l.518 ; LDB 46 l.26-32 ; ADE3 64 l.21 ; LDB 08 l.57-83 ; ADE II 21 l.159-167 ; LDB 10 l.19, l.259, l.822 */
export const CONDITIONS_RESERVEES = ['cibleEnVue', 'allieAuContact', 'aBougeOuAgi', 'elanEnJeu', 'incantationCritique', 'touches', 'interlocuteur', 'ecartAvecLInterlocuteur', 'objetIdentifie', 'respectDesExigences', 'enEspaceClos', 'lieuTenu', 'unAdversaire', 'deDuTest', 'faitDeBataille'] as const;

/** La valeur `v` (Flow, Condition, op) porte-t-elle, à quelque profondeur que ce soit, une Condition de `kind` réservé ? */
export function porteLaCondition(v: unknown, kind: ConditionReservee): boolean {
  if (Array.isArray(v)) return v.some((x) => porteLaCondition(x, kind));
  if (!v || typeof v !== 'object') return false;
  return (v as { kind?: unknown }).kind === kind || Object.values(v).some((x) => porteLaCondition(x, kind));
}
export type ConditionReservee = (typeof CONDITIONS_RESERVEES)[number];

/** Régime d'une Condition réservée. */
export type RegimeDeCondition = `condition.${ConditionReservee}`;

/** Régime des feuilles de `Formula` de premier niveau des payloads : `peche` les ouvre au dialecte de la Colère
 *  des dieux (`formulaSinSchema`). LDB 40 l.46 */
type RegimeDeFormule = { formule: 'peche' };

/** L'op remet-elle un objet en état ? VDM 33 l.262 ; LSS 41 l.113 */
const estNomDeReparation = (op: string): boolean => op === 'reparerUnObjet';

/** Les classes d'ops à CHEMIN RESTREINT, inertes dans `applyOps` : une famille n'en admet une qu'à son régime ; hors de
 *  lui, ses ops n'y sont ni offertes ni admises, elles sont refusées nommément (`unionDesOps`). #5650 #5663 #5676 #5698 */
export const OPS_A_CHEMIN_RESTREINT = {
  /** Jouées par `jouerLesOpsDuMonde` (`noyau/opsDuMonde.ts`) sur chaque héros visé. */
  opsDesHerosVises: { estNom: (op: string): boolean => estNomDOpDesHerosVises(op) && !estNomDeReparation(op), genre: 'une op du monde' },
  /** Jouée par `applyOps` sur l'objet en jeu, à défaut par l'intermède (`jouerLesOpsDuMonde`). VDM 33 l.262 */
  reparations: { estNom: estNomDeReparation, genre: 'une réparation d’objet' },
  /** Jouées par `applyOps` sur l'objet que vise un sort (`SpellData.cibleObjet`). */
  alterations: { estNom: estNomDAlteration, genre: 'une altération de l’objet visé' },
  /** Jouées par `jouerLesOpsDuMonde` une fois pour le groupe : une liste rejouée par héros ne les porte pas. */
  opsDuGroupe: { estNom: estNomDOpDuGroupe, genre: 'une op du monde jouée pour le groupe' },
  /** Jouées par `appliquerAuNavire` (`noyau/navireOps.ts`) : feuille de scène à `on: 'navire'`. */
  opsDuNavire: { estNom: (op: string) => estNomDOpDuNavire(op) && op !== 'shipCritical', genre: 'une op de navire' },
  /** Jouée par `appliquerAuNavire`, ou par `runCombatFlow` sur le véhicule dont la jauge la porte (`jauges.json`). EW 18 l.13 */
  critiquesDeCoque: { estNom: (op: string) => op === 'shipCritical', genre: 'un Critique de coque' },
  /** Jouée par `appliquerAuNavire` à `on: 'navire'`, sinon par le crochet du ciel (`crochetDuCiel`, `noyau/meteoDuLieu.ts`). */
  meteos: { estNom: estNomDeMeteo, genre: 'une météo imposée' },
  /** Jouée par la feuille de scène `ops`, seule, sur une cible unique (`noyau/effets/ops.ts`). */
  attaquesSubies: { estNom: estNomDAttaquesSubies, genre: 'une op de feuille de scène' },
  /** Programmée par `applyLeafOps` (`noyau/effets/ops.ts`) au premier niveau d'une feuille. */
  opsDifferees: { estNom: estNomDOpDifferee, genre: 'une op différée' },
  /** Posée à sa durée par le crochet `onZone` du walker de combat (`crochetDeZone`), ou par le sort qui la porte
   *  (`placeSpellZone`). */
  zones: { estNom: estNomDeZone, genre: 'une zone' },
  /** Jouée par `resolveFreeAttacks` (effet déclenché) ou par le plafond des attaques d'Arme gratuites (passif). */
  attaquesGratuites: { estNom: estNomDAttaqueGratuite, genre: 'une attaque gratuite' },
  /** Marqueur du Flow que le combat construit (`runCombatFlow`) : aucune famille d'auteur ne l'admet. */
  marqueursDeCombat: { estNom: estNomDeMarqueurDeCombat, genre: 'une op interne au combat' },
  /** Des ops du walker de combat, celles que `runCombatFlow` ne lit qu'au premier niveau d'une feuille : une rangée de table ne
   *  les porte pas. */
  opsDeConduite: { estNom: (op: string) => op === 'avancerLaCoque' || op === 'conduire' || op === 'subirUnProbleme', genre: 'une op de conduite d’un véhicule' },
  /** Jouées par le walker de combat : un crochet d'`applyLeafOps` (`noyau/effets/ops.ts`), ou `runCombatFlow` pour la
   *  conduite d'un véhicule. */
  opsDuWalkerDeCombat: { estNom: estNomDOpDuWalkerDeCombat, genre: 'une op du walker de combat' },
  /** Jouée par le walker de combat (`crochetDeLOups`) sous l'échec du Test que l'auteur jette. HEPG 30 l.17 */
  oupsDeLAuteur: { estNom: estNomDOups, genre: 'un jet sur le Tableau des Oups !' },
  /** Jouée par le walker de combat (`crochetDePoussee`) sur la grille du combat, sans effet hors d'elle. */
  poussees: { estNom: estNomDePoussee, genre: 'une poussée' },
  /** Mise en file par le walker de combat (`crochetDeTeleportation`), posée au tour du lanceur d'un sort ou de l'auteur
   *  d'une manœuvre. */
  teleportations: { estNom: estNomDeTeleportation, genre: 'une téléportation' },
  /** Déclaré par `applyCast` (`noyau/combat/resolutionDuSort.ts`) sur la touche d'un Projectile magique. */
  rebonds: { estNom: estNomDeRebond, genre: 'un rebond de Projectile magique' },
} as const;
export type ClasseRestreinte = keyof typeof OPS_A_CHEMIN_RESTREINT;
export const CLASSES_RESTREINTES = Object.keys(OPS_A_CHEMIN_RESTREINT) as ClasseRestreinte[];
/** Les noms d'op que le régime `R` refuse : ceux de chaque classe restreinte qu'il n'admet pas. */
export type OpsRefusees<R> = {
  [C in ClasseRestreinte]: 'admis' extends RegimeDuChamp<R, C> ? never : NomsDesClasses[C];
}[ClasseRestreinte];
export type NomsDesClasses = {
  opsDesHerosVises: Exclude<NomDOpDesHerosVises, 'reparerUnObjet'>;
  reparations: 'reparerUnObjet';
  alterations: 'prixFeint' | 'horsDuMonde';
  opsDuGroupe: NomDOpDuGroupe;
  opsDuNavire: Exclude<NomDOpDuNavire, 'shipCritical'>;
  critiquesDeCoque: 'shipCritical';
  meteos: 'meteoImposee';
  attaquesSubies: 'attaquesSubies';
  opsDifferees: 'delayed';
  zones: 'zone';
  attaquesGratuites: 'grantFreeAttack';
  marqueursDeCombat: NomDeMarqueurDeCombat;
  opsDuWalkerDeCombat: NomDOpDuWalkerDeCombat;
  opsDeConduite: 'avancerLaCoque' | 'conduire' | 'subirUnProbleme';
  oupsDeLAuteur: 'oups';
  poussees: 'push';
  teleportations: 'teleport';
  rebonds: 'chain';
};
/** La sortie de l'union des ops `D` au régime `R` : sans les ops qu'il refuse. */
export type SortieDesOps<D extends Readonly<Record<string, z.ZodType>>, R> = Exclude<z.output<D[keyof D]>, { op: OpsRefusees<R> }>;

/** Régime d'une liste passive qui admet la suspension de Talents sans durée (`suppressTalents` passif) : le passif d'un
 *  symptôme, seul lu par `effectiveTalents` (`diseasePassiveOps`) ; aucun lecteur général ne la lit, car `passiveMods`
 *  passe par `effectiveTalents`. CRB 039 l.187 */
export const SUSPENSIONS_PASSIVES = 'suspensionsPassives';
type RegimeDuPassif = typeof SUSPENSIONS_PASSIVES;

/** Régime d'un Flow dont le Test porte des voies au choix (`flowTestAVoiesSchema`) : celui d'un consommable, que le combat
 *  (`resolveFlowTest`) et la scène (`openSkillTest`) jouent sur la voie retenue. CRB 040 l.5 */
export const VOIES_DU_TEST = 'voiesDuTest';
/** Régime d'un Flow dont l'auteur peut jeter le Test (`flowTestAJeteurSchema`) : celui d'un Sort, d'une manœuvre ou d'un
 *  effet déclenché.
 *  CRB 071 l.408 ; HEPG 36 l.29 ; HEPG 37 l.87 ; HEPG 42 l.137 ; #7491 */
export const JETEUR_DU_TEST = 'jeteurDuTest';
type RegimeDuTest = typeof VOIES_DU_TEST | typeof JETEUR_DU_TEST;

/** Régime d'un Flow qui se rejoue contre chaque adversaire Engagé ou désigné (`parAdversaireEngage`) : celui d'une manœuvre ou d'un
 *  Sort. #7491 ; TOS 28 l.180 */
export const PAR_ADVERSAIRE_ENGAGE = 'parAdversaireEngage';
/** Régime d'un Flow où l'auteur choisit une quantité (nœud `quantite`) : celui d'un effet du combat. EW 18 l.9, l.19-21 */
export const QUANTITES = 'quantites';
/** Régime d'un Flow dont la cible peut trancher un choix (`choix.par`) : celui d'un Sort. ADE II 13 l.52 */
export const CHOIX_DE_LA_CIBLE = 'choixDeLaCible';
/** Régime d'un Flow dont un corps se rejoue (`repeter`) : celui d'un Sort, et de la rangée d'une table de rencontre. #6231 ; MyEdO/game#6516 */
export const REPETITIONS = 'repetitions';
type RegimeDuFlow = typeof PAR_ADVERSAIRE_ENGAGE | typeof QUANTITES | typeof REPETITIONS | typeof CHOIX_DE_LA_CIBLE;

/** Régime d'un Flow dont une feuille vise les témoins de l'événement (`on: 'compagnonsTemoins'`) : celui d'un effet déclenché, que
 *  `figerLEvenement` (`noyau/triggeredEffects.ts`) relève à l'événement. GMB 23 l.23 */
export const TEMOINS_DE_L_EVENEMENT = 'compagnonsTemoins';
/** Régime d'un Flow dont un geste offert vise la cible du Sort qui l'offre (`on: 'ciblesDuSort'`) : celui d'un Sort. LDB 49 l.43 */
export const CIBLES_DU_SORT = 'ciblesDuSort';
type RegimeDesTemoins = typeof TEMOINS_DE_L_EVENEMENT | typeof CIBLES_DU_SORT;

/** Régime d'un Flow dont la source donne sa durée à ce que ses ops portent : celui d'un Sort (`duration`), d'un
 *  consommable (`consumableDuration`) et d'une rangée de contrecoup (`duration`), que leur document juge (`portesSansDuree`) ; hors de lui, l'op dit la sienne. #6723 */
export const DUREE_DE_LA_SOURCE = 'dureeDeLaSource';
type RegimeDeDuree = typeof DUREE_DE_LA_SOURCE;

/** Régime d'une famille dont les Flows admettent le nœud `repartition` : celle des effets d'un sort. VDM 39 l.186 */
export const REPARTITIONS = 'repartitions';
type RegimeDeRepartition = typeof REPARTITIONS;

/** Régime d'un Flow que joue le symptôme d'une maladie : le `contractDisease` sans maladie y vise la sienne (`dansLaMaladie`,
 *  `engine/disease.ts`) ; hors de lui, l'op nomme la maladie qu'elle prolonge. LDB 20 l.194 */
export const MALADIE_DU_SYMPTOME = 'maladieDuSymptome';
type RegimeDeMaladie = typeof MALADIE_DU_SYMPTOME;

/** L'op `op` attend-elle sa maladie du symptôme qui la joue ? */
export const attendSaMaladie = (op: unknown): boolean => estObjet(op) && op.op === 'contractDisease' && op.disease == null && !op.parLAuteur;
/** Une op de `noeud`, à toute profondeur, attend-elle sa maladie (`attendSaMaladie`) ? */
export const porteUneOpSansMaladie = (noeud: unknown): boolean =>
  attendSaMaladie(noeud) || (typeof noeud === 'object' && noeud !== null && Object.values(noeud).some(porteUneOpSansMaladie));

const CHAMPS_DE_DUREE = ['durationRounds', 'durationMinutes', 'durationHours', 'jusquALAube', 'jusquALaFinDuProchainTour'] as const;
/** Les champs par lesquels une op différée donne sa durée à ce que ses ops portent. */
const CHAMPS_DE_DUREE_DIFFEREE = ['forRounds', 'forMinutes', 'forHours', 'forDays'] as const;

/** Le refus de l'op `op` quand elle porte un État, octroie un symptôme sans maladie, rend Ivre d'emblée ou offre un
 *  geste sans dire sa durée ; celui d'une op différée sans durée est le premier de ses ops.
 *  #1695 ; CRB 040 l.7 ; CRB 031 l.89 ; MSRC 10 l.113 */
export function refusSansDuree(op: unknown): string | undefined {
  if (!estObjet(op) || CHAMPS_DE_DUREE.some((champ) => op[champ] != null)) return undefined;
  if (op.op === 'delayed') return CHAMPS_DE_DUREE_DIFFEREE.some((champ) => op[champ] != null) ? undefined : portesSansDuree(op.ops)[0];
  const porte = op.op === 'condition' && op.carried === true ? 'un État porté (« carried »)'
    : op.op === 'grantSymptom' && op.disease == null ? 'un symptôme octroyé sans maladie'
      : op.op === 'intoxicate' && op.ivre === true ? 'une Ivresse d’emblée (« ivre »)'
        : op.op === 'gesteOffert' && op.sansEcheance !== true ? 'un geste offert' : undefined;
  return porte && `op « ${enTexte(op.op)} » : ${porte} exige une durée, de l’op ou de sa source.`;
}

/** Les refus (`refusSansDuree`) des ops de `noeud`, à toute profondeur : ceux d'un porteur sans durée, une
 *  op différée jugée d'un bloc. */
export function portesSansDuree(noeud: unknown): string[] {
  if (Array.isArray(noeud)) return noeud.flatMap(portesSansDuree);
  if (!estObjet(noeud)) return [];
  const refus = refusSansDuree(noeud);
  if (noeud.op === 'delayed') return refus ? [refus] : [];
  return [...(refus ? [refus] : []), ...Object.values(noeud).flatMap(portesSansDuree)];
}

/** Régime de chaque champ d'un porteur : un champ à choix absent est `specSeule`, un champ réservé, une Condition réservée,
 *  une classe d'ops à chemin restreint, un régime du passif, celui du Test, celui des témoins, celui de la durée, celui
 *  de la répartition ou celui de la maladie absents sont REFUSÉS, une formule absente est générale. */
export type Regimes = Readonly<Partial<Record<ChampAChoix, RegimeDePorteur> & Record<ChampReserve | RegimeDeCondition | ClasseRestreinte | RegimeDuPassif | RegimeDuTest | RegimeDuFlow | RegimeDesTemoins | RegimeDeDuree | RegimeDeRepartition | RegimeDeMaladie, 'admis'> & RegimeDeFormule>>;

/** Les régimes d'une liste jouée une fois par héros visé (`noyau/opsDuMonde.ts`) : les seules ops du monde jouées sur
 *  les héros visés. #5676 */
export const REGIMES_DES_HEROS_VISES = { opsDesHerosVises: 'admis', reparations: 'admis' } as const satisfies Regimes;

/** Les régimes d'une liste que joue un chemin des ops du monde une fois, sur les héros qu'elle vise (`noyau/opsDuMonde.ts`) :
 *  les ops du monde nommées et la bourse du groupe (`money.groupe`). #5650 */
export const REGIMES_DU_MONDE = { ...REGIMES_DES_HEROS_VISES, opsDuGroupe: 'admis', 'money.groupe': 'admis' } as const satisfies Regimes;

/** Les régimes d'une feuille de scène `ops` et des Flows que `runFlow` joue (handler `ops`, `noyau/effets/effetsDuCorps.ts`) :
 *  ceux du monde, les ops de navire, que la feuille admet à `on: 'navire'`, les attaques subies, seules dans leur
 *  feuille et sur une cible unique, les ops du walker de combat, sur qui se bat (`controlerLaCibleDeLaFeuille`), et l'op différée, que `applyLeafOps` programme. #5663
 *  #5676 */
export const REGIMES_DE_SCENE = { ...REGIMES_DU_MONDE, opsDuNavire: 'admis', critiquesDeCoque: 'admis', meteos: 'admis', attaquesSubies: 'admis', opsDifferees: 'admis', opsDuWalkerDeCombat: 'admis' } as const satisfies Regimes;

/** Les régimes d'un effet déclenché dont la source est énumérée par `effectSourcesOf` (`noyau/triggeredEffects.ts`) : la
 *  zone, posée à sa durée par le walker de combat (`crochetDeZone`), et les ops de ses autres crochets, hors des
 *  déclencheurs tirés hors du combat (`DECLENCHEURS_HORS_COMBAT`), et l'attaque gratuite, que `resolveFreeAttacks` joue aux
 *  déclencheurs `DECLENCHEURS_D_ATTAQUE_GRATUITE`, les ops de navire à `on: 'navire'` (`runCombatFlow`), les témoins et les Groupes adverses que fige `figerLEvenement`, le Test que jette
 *  son auteur, le lanceur du Sort qui l'a posé ou son porteur. Les
 *  effets des manœuvres et des Domaines, joués hors de cette énumération, restent à la famille fermée. #5676 #5698 */
export const REGIMES_DES_EFFETS_DECLENCHES = { jeteurDuTest: 'admis', 'testMod.groupesAdverses': 'admis', 'grantPsychTrait.groupeAdverse': 'admis', 'grantPsychTrait.remplacant': 'admis', compagnonsTemoins: 'admis', zones: 'admis', opsDuWalkerDeCombat: 'admis', opsDeConduite: 'admis', poussees: 'admis', attaquesGratuites: 'admis', quantites: 'admis', opsDuNavire: 'admis' } as const satisfies Regimes;

/** Les régimes des effets d'une manœuvre : l'auteur peut y jeter le Test, y accorder des frappes (`FileDeFrappes`,
 *  `noyau/pendings/fuite.ts`), à chaque adversaire Engagé compris, s'y déplacer, et y poser une op de crochet ou un Critique de coque. EW 20 l.74-76 ; #7491 #7526 */
export const REGIMES_DE_MANOEUVRE = {
  critiquesDeCoque: 'admis',
  jeteurDuTest: 'admis',
  opsDuWalkerDeCombat: 'admis',
  opsDeConduite: 'admis',
  parAdversaireEngage: 'admis',
  quantites: 'admis',
  attaquesGratuites: 'admis',
  teleportations: 'admis',
  'avancerLaCoque.vers': 'admis',
  'avancerLaCoque.reste': 'admis',
  'grantFreeAttack.frappeurs': 'admis',
  'grantFreeAttack.sansAction': 'admis',
  'grantFreeAttack.contre': 'admis',
  'grantFreeAttack.bonusDegats': 'admis',
  'grantFreeAttack.enCharge': 'admis',
  'grantFreeAttack.surLeJetDeLAuteur': 'admis',
  'grantFreeAttack.aLaRonde': 'admis',
  'grantFreeAttack.nue': 'admis',
  'grantFreeAttack.qualities': 'admis',
  oupsDeLAuteur: 'admis',
} as const satisfies Regimes;

export const OPS_NON_TYPEES: readonly string[] = [];

/** Kinds hors de l'ensemble `admis` rencontrés dans une `Condition` authored (récursif : `all`/`any`/`not`). */
export function kindsHors(cond: unknown, admis: ReadonlySet<Condition['kind']>, out: Set<string> = new Set()): Set<string> {
  if (!cond || typeof cond !== 'object') return out;
  const c = cond as { kind?: unknown; of?: unknown };
  // La Condition arrive ICI encore NON VALIDÉE (`unknown`) : son `kind` est une chaîne quelconque.
  if (typeof c.kind === 'string' && !(admis as ReadonlySet<string>).has(c.kind)) out.add(c.kind);
  if (Array.isArray(c.of)) for (const sub of c.of) kindsHors(sub, admis, out);
  else if (c.of) kindsHors(c.of, admis, out);
  return out;
}

/** Les Conditions du lieu où se tient un corps, et de qui il est, que la projection des passifs juge à chaque transition
 *  (`passifsProjetesSuivis`, `src/noyau/transitionDuJeu.ts`). */
export const KINDS_DU_TANT_QUE: ReadonlySet<Condition['kind']> = new Set<Condition['kind']>(['eclairage', 'terrain', 'pleinAir', 'dansLaBrume', 'agglomeration', 'seul', 'milieu', 'astreVisible', 'effetDurable', 'has', 'compare', 'all', 'any', 'not']);

/** Familles de `Condition` que la VUE d'un acteur GARANTIT — elles ne lisent que `buildActorView`. Tout le reste
 *  (drapeaux de scène, horloge, bourse, inventaire de groupe, contexte de résolution d'une touche) en est absent. */
const SUJETS_DE_VERROU = new Set(['always', 'compare', 'capability', 'has', 'relation', 'casterChaosDomain', 'visiblePassive', 'navire', 'ouvrage', 'personnageJoueur', 'immunitePsychologique', 'profane', 'horsDeSonTerrain', 'legitimeDefense'] as const);

/** Les `kind` d'une Condition que ni la vue d'un acteur ni `enPlus` ne garantissent (récursif sur `all`/`any`/`not`). */
export function sujetsNonGarantis(cond: unknown, enPlus: ReadonlySet<string>): string[] {
  if (!cond || typeof cond !== 'object') return [];
  const c = cond as Record<string, unknown>;
  if (c.kind === 'all' || c.kind === 'any') return (Array.isArray(c.of) ? c.of : []).flatMap((s) => sujetsNonGarantis(s, enPlus));
  if (c.kind === 'not') return sujetsNonGarantis(c.of, enPlus);
  if (c.kind === 'compare' && typeof c.subject === 'object' && c.subject) {
    const ecart = Object.keys(c.subject).find((cle) => cle === 'ecart' || cle === 'ecartAvecLeLieu');
    if (ecart) return [`compare › ${ecart}`];
    if ([c.subject, c.value].some((s) => !!s && typeof s === 'object' && (s as { field?: unknown }).field === 'minutesDepuisCorruption')) return ['compare › minutesDepuisCorruption'];
  }
  return typeof c.kind === 'string' && !(SUJETS_DE_VERROU as ReadonlySet<string>).has(c.kind) && !enPlus.has(c.kind) ? [c.kind] : [];
}

/** Le sujet que pose qui filtre les cibles d'un sort ou d'un effet : où il se tient et vers où. */
export const SUJETS_DU_REGARD: ReadonlySet<string> = new Set<Condition['kind']>(['regarde']);
