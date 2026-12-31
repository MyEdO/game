/**
 * « Entre deux aventures » (LDB 22-23 — Jalon 5) : flux d'interlude.
 *
 * Séquence : Événements, dénouement, achats, Activités, clôture. LDB 22 l.5 ; LDB 23 l.5, l.15, l.189 ;
 * CRB 044 l.21-25
 */
import type { ModificateurDIntermede } from '../opsDIntermede';
import type { IdDeSource } from '../entreprises';
import type { RefDeLieu } from '../../data/schemas/grammaire/lieu';
import type { RefDeContact } from '../../engine/contacts';
import type { CompositionDActivite } from '../verdictsDInterlude/composition';
import type { ActivityDef, GenreDeDepot } from '../../engine/activities';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtxGele } from '../../engine/ops/contexte';

export interface InterludeHeroState {
  /** L'Événement tiré : la table de l'étape (`tableDuHeros` à l'ouverture) et le jet d100 (LDB 22 ; Lustria 87 l.7).
   *  ABSENT tant que le dé n'est pas tombé (phase `'tirage'`, #942 L7) ; tout lecteur résout la rangée par
   *  `evenementDuJet` sur cette table, jamais re-dérivée. */
  evenement?: { tableId: string; roll: number };
  /** Modificateurs de la période propres au héros, posés par les ops d'intermède (`opsDIntermede.ts`). */
  modificateurs?: ModificateurDIntermede[];
  /** Activités restantes (min(3, semaines) − pertes d'événement/devoir elfique). */
  left: number;
  /** Activités OCTROYÉES à ce héros pour l'interlude (même calcul, AVANT toute dépense) — `left`
   *  ne dit plus, une fois dépensé, s'il en a jamais eu. Lu par `resetInterruptedFavorProgress`
   *  (noyau/favorFlow) : sans emplacement possible, aucune chaîne de Faveur ne casse. */
  granted: number;
  /** Le plafond de ses Activités (`plafondDesActivites`) ; aucun gain de la période ne le dépasse. HEPG 20 l.24 */
  plafond?: number;
  /** Les Activités ouvertes au héros que le lieu de l'intermède n'accueille pas (`activitesHorsAccueil`), lues à
   *  l'ouverture ; absent : toutes. LSS 40 l.9 */
  activitesPermises?: ActivityDef['id'][];
  /** Devoir elfique APPLIQUÉ (elfe, et `devoirElfique` du modèle de progression satisfait) —
   *  source UNIQUE de la conséquence : l'UI rend ce drapeau, elle ne re-dérive jamais la règle. */
  elfDuty?: boolean;
  /** A entrepris Revenus — maintient les Niveaux 3-4 (« Avec le pouvoir », LDB 23 l.33). */
  didRevenus?: boolean;
  /** Gains de Revenus, crédités APRÈS le gaspillage (LDB 23 l.189) — en sous de cuivre. */
  revenueBrass: number;
  /** Les Sources de revenu par lesquelles le héros a pris ses Revenus cet interlude, lues à la clôture pour le repos de
   *  celles d'un interlude sur deux (`entreprisesAuRepos`). ADE3 18 l.27 ; ADE3 19 l.25 */
  sourcesDeRevenus?: IdDeSource[];
  /** Les Activités que le héros a prises cet interlude, dans l'ordre (`depenserDesActivites`), lues à la clôture pour
   *  l'entretien de ses établissements (`entretiensManques`). DSLF 058 l.7 */
  activitesPrises?: ActivityDef['id'][];
  /** Fonds retirés d'un dépôt pendant l'interlude, remis APRÈS le gaspillage — en sous de cuivre. LDB 23 l.170 ;
   *  CRB 048 l.64 */
  retraitsBrass?: number;
  /** Issues d'Activité DIFFÉRÉES à la clôture (États « le premier jour de votre prochaine aventure »,
   *  ACE 93 l.15 ; Standing de Réputation, LDB 23 l.232) — appliquées par `cloreLInterlude` APRÈS le repos de
   *  clôture (un État posé avant serait dissipé par la récupération des nuits écoulées). */
  closeOps?: LotDeCloture[];
  /** Semer la dissension (LDB 23 l.234-246) : le Test de Ragot (1ʳᵉ des DEUX Activités requises) a
   *  identifié les personnalités influentes du coin — débloque la 2ᵉ Activité (Test de Charme) DANS
   *  CET interlude. Consommé (remis à `false`) à l'issue de la 2ᵉ Activité, succès ou échec. */
  dissensionReady?: boolean;
  /** Faveurs (LDB 23 l.137-149, #509) déjà créditées d'une Activité CET interlude — trace la
   *  « consécutivité » (`Favor.progress`) pour `resetInterruptedFavorProgress` (noyau/favorFlow). */
  favorProgress?: string[];
  /** L'Activité que le héros compose (`fenetreChoisir('interlude', …)`), que le choix `pratiquer` conclut. */
  composition?: CompositionDActivite;
  /** Les établissements (`cleDuNoeud`) dont le séjour vaut déjà au héros pour la prochaine aventure (`jouerLesSejours`). Lustria 86 l.82, l.90 */
  sejours?: string[];
  /** Où le héros accomplit son Rituel : le site `id` de l'Activité `activite` (`ActivityDef.sites`), lu par `magieDuLieu`. VDM 13 l.11 */
  site?: { activite: ActivityDef['id']; id: string };
  /** A fait une Opération bancaire pendant l'interlude. DSLF 040 l.17 */
  aBanque?: true;
}

/** Un lot d'issues différées à la clôture, et le contexte gelé de l'Activité qui l'a produit (libellé,
 *  source, DR) : la clôture l'applique sous ce contexte. */
export interface LotDeCloture {
  ops: GameOp[];
  ctx: OpsCtxGele;
}

/** Ce qui se joue après le repos de la clôture : les lots différés, les Tests de gain, et le palier de chaque intérêt
 *  manqué (`palierDeLImpaye`). LDB 23 l.15-17 ; CRB 048 l.19 ;
 *  ADE3 07 l.27-29 */
export interface SuiteDuReposDInterlude {
  lots: { heroId: string; lots: LotDeCloture[] }[];
  testsDeGain: string[];
  impayes: import('../creances').Impaye[];
}

export interface InterludeState {
  semaines: number;
  /** Le temps de l'interlude, des Événements aux Activités en passant par les échoppes du lieu. LDB 23 l.15 ; CRB 044 l.23 */
  phase: 'tirage' | 'achats' | 'activities';
  /** Reconstruit à neuf à chaque ouverture d'interlude (`ouvrirLInterlude`) : aucun état de progression
   *  LONGUE (ouvrage en cours) n'y vit — celle-ci est portée par `Combatant.ouvrages` (`engine/types.ts`), qui survit à la
   *  clôture. */
  perHero: Record<string, InterludeHeroState>;
  /** Modificateurs de la période valant pour tout le groupe, posés par les ops d'intermède (`opsDIntermede.ts`). */
  modificateurs?: ModificateurDIntermede[];
  /** L'événement régional (CRB 046 l.5) : la table tirée, les héros que ses effets visent (ceux dont le modèle la porte)
   *  et son jet, ABSENT tant que le dé n'est pas tombé ; absent sans héros dont le modèle porte une table régionale. */
  regional?: { tableId: string; heros: string[]; roll?: number };
  /** Les tables du groupe tirées cet interlude (`tablesDuGroupe`). LSS 48 l.39 */
  tablesTirees?: string[];
  /** L'établissement dont l'Événement se joue (`evenementDuBien`) : les ops et les Conditions du bien d'un héros le
   *  visent, où que soit le groupe (`bienDuHeros`). DSLF 060 l.5 */
  bienEnJeu?: RefDeLieu;
  /** Les établissements dont l'Événement est tiré cet interlude, par clé de nœud (`cleDuNoeud`). DSLF 060 l.5 */
  biensTires?: string[];
  /** Le Contact dont l'évolution se joue (`evolutionDuContact`), que l'op `contactEvolue` et la Condition `contact` visent.
   *  DSLF 053 l.9 */
  contactEnJeu?: RefDeContact;
  /** Les Contacts dont l'évolution est tirée cet interlude, par clé (`cleDuContact`). DSLF 053 l.9 */
  contactsTires?: string[];
  /** Le héros qui a inversé son jet d'intermède cet interlude (`inversionOfferte`) ; un seul le peut. Lustria 86 l.100 */
  inversion?: string;
}

/** Ce qu'une période entre deux aventures garde d'un interlude au suivant, sous un tour de campagne (`periode.ts`) : la minute
 *  où elle s'est ouverte, les Événements tirés et ce qu'ils y tiennent. LDB 22 l.5 ; MyEdO/game#7026 */
export interface PeriodeEntreDeuxAventures extends Pick<InterludeState, 'modificateurs' | 'regional' | 'tablesTirees' | 'biensTires' | 'contactsTires' | 'inversion'> {
  ouverte: number;
  perHero: Record<string, Pick<InterludeHeroState, 'evenement' | 'sejours' | 'modificateurs'>>;
}

/** Dépôt bancaire (Opérations bancaires, LDB 23 l.162-174 ; `mecenat` = variante d'ACE 93 l.45-49,
 *  retrait résolu par un Test d'Évaluation Intermédiaire) — survit aux interludes et aventures. */
export interface BankDeposit {
  /** Son identité, posée au dépôt. */
  uid: string;
  heroId: string;
  kind: GenreDeDepot;
  /** Montant déposé, en sous de cuivre. */
  brass: number;
  /** Indice d'intérêts (1-10) — taux % ET risque de faillite (invest seulement). */
  rate: number;
  /** L'`uid` de la carte née de la même confection, où la planque est indiquée. MDG 80 l.29 */
  carte?: string;
}
