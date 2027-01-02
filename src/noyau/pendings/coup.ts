import type { FireArc, HitLocation, Weapon, ItemInstance } from '../../engine/types';
import type { LaissezPasser } from '../../engine/actesReconnus';
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import type { OpsCtx } from '../../engine/ops/contexte';
import type { TestResult } from '../../engine/tests';
import type { AttackResult, NouvelleLocalisation, RollBreakdown } from '../../engine/modeDeCombat';
import type { OrigineCritique } from '../../engine/critical';
import type { IssueDeTest } from '../../engine/issueDeTest';
import type { SpellData } from '../../data';
import type { AuxValeursInitiales } from '../../engine/overcast';
import type { CastResult } from '../../engine/magic';
import type { MissileResult } from '../../engine/testDeMagie';
import type { SpellLike } from '../../engine/canauxDeMagie';
import type { LectureDeSort } from '../../engine/lecture';
import type { RebondDeChaine, DecisionDeCritique, DeviationCtx, CoupSuspendu } from './critique';
import type { QueueDuCoup, ToucheDeManoeuvre } from './suiteDuCoup';
import type { AttaqueJetee } from './attaque';
import type { ReactionDeBouclier } from './test';

/** Les dés d'un Sort tombés une fois pour toutes ses cibles, par clé : `duree`, puis `cleDeDe` d'une valeur liée de ses effets.
 *  VDM 33 l.72 ; HEPG 42 l.163 */
export type DesDuSort = Readonly<Record<string, number>>;

/** Un Sort tel qu'un lancer le joue : son entrée, ce qu'elle imprime quand une option la change, la lecture du parchemin
 *  qui le porte, l'écrit (`inscription`, son uid) où il s'inscrit au lieu d'être lancé, le grimoire (`grimoire`, son uid) où il est lu, et ses dés tombés.
 *  LDB 47 l.17, l.21 ; VDM 74 l.27 */
export type SortJoue = SpellData & Pick<SpellLike, 'lecture'> & AuxValeursInitiales & { inscription?: string; grimoire?: string; desDuSort?: DesDuSort };

/** L'objet porté d'un lancer : où le Sort est lu, grimoire d'un Sort non mémorisé (LDB 47 l.21) ou parchemin
 *  (ADE II 21 l.418), ou l'écrit à achever où il s'inscrit (`inscription`), de mémoire ou au grimoire (VDM 74 l.23-27). */
export type SupportDuSort = { uid: string; grimoire: boolean; inscription?: true } | LectureDeSort;

/**
 * LA TOUCHE d'un Projectile magique, en DONNÉE (#1508) — tout ce que l'application d'une touche de sort
 * lit APRÈS la sauvegarde. Calquée sur `PendingCritSeverity` ci-dessus : le sort y voyage entier (comme
 * l'arme y voyage), parce qu'un lancement peut porter un sort qui n'est dans aucun dataset (Souffle de
 * créature, sort monté par un test). `zoneTalentMod` est le modificateur de DR du TALENT Résistance à la
 * Magie de la ZONE du lancement (`LDB 10 l.1022`), figé à l'ouverture : sans lui, la reprise devrait
 * rebâtir cette zone, qui n'est pas une donnée de la cible. Le DR subi (`spellSLFor`) s'en dérive.
 */
export interface ToucheDeProjectile {
  casterId: string;
  /** D'où part la touche à l'écran : le lanceur, ou la cible précédente d'un rebond (LDB 47 l.338). */
  de: string;
  targetId: string;
  spell: SortJoue;
  mres: CastResult & Partial<MissileResult>;
  /** Les DR du Test au-delà du NI. TOS 28 l.5 ; CCF 14 l.29 */
  margeSurLeNi: number;
  /** Modificateur de DR du TALENT de la zone du lancement. Une cible touchée HORS de cette zone
   *  (rebond d'« Attaques en chaîne ») est SA propre zone : elle porte alors son propre Talent. */
  zoneTalentMod: number;
  /** Le lanceur n'a pas touché la cible (`ContactDuSort`). LDB 46 l.108 */
  contactManque?: true;
  /** Le REBOND qui suit CETTE touche (#1508) — absent si le Sort n'enchaîne pas. */
  rebond?: RebondDeChaine;
  /** Blessure Critique choisie par le lanceur (LDB 46 l.30) — `crit && choice === 'critique'`, tranché à l'ouverture. */
  critWound: boolean;
  /** Nouvelle Localisation de la touche sur `targetId`, jumelle d'`AttackResult.critLocation` ; absente = Localisation de touche.
   *  LDB 18 l.53, l.55 ; AA 45 l.5, l.11 ; #1595 c.6226467544. */
  critLocation?: NouvelleLocalisation;
  overcastDamageSteps: number;
  overcastDurationSteps: number;
  /** DR alloués à l'option du Sort (`OpsCtx.drDOption`). LDB 47 l.17 */
  drDOption: number;
  chosenTableRolls?: number;
  formeChoisie?: string;
  /** L'objet de la cible que vise le sort (`ObjetVise.uid`), ou tous. CRB 071 l.444 */
  objetVise?: string | readonly string[];
  /** Les Blessures critiques de la touche déjà tranchées à leur fenêtre, dans l'ordre (#1426 ; LDB 63 l.30) —
   *  posées par la seule reprise de la fenêtre. */
  critiques?: readonly DecisionDeCritique[];
  /** La sauvegarde « 1d10 ≥ Indice » de la touche déjà tombée à sa fenêtre, jumelle d'`AttackResult.sauvegarde` : la reprise
   *  ne rejette pas le dé. LDB 85 l.98 */
  sauvegarde?: AttackResult['sauvegarde'];
  /** Le Destin de la cible déjà décidé à sa fenêtre, jumeau d'`AttackResult.destin`. CRB 025 l.25 ; CRB 070 l.31 */
  destin?: AttackResult['destin'];
  /** Les Blessures que l'objet porté a retranchées de la touche, jumelles d'`AttackResult.absorption`. ADE II 21 l.479 */
  absorption?: AttackResult['absorption'];
  /** Le Bonus d'Endurance compté une seconde fois et les Blessures rendues par la touche déjà passée par les modificateurs,
   *  jumeaux d'`AttackResult.amorti` et d'`AttackResult.report`. LSS 42 l.65 ; DSLF 024 l.11 */
  amorti?: AttackResult['amorti'];
  report?: AttackResult['report'];
  /** Les effets du cœur du vortex qui touche la cible, joués après ceux du Sort, une fois la touche non ignorée. VDM 57 l.66 ;
   *  CRB 025 l.25 */
  coeur?: Flow;
  /** IDENTITÉ du Sort source pour la dissipation (LDB 46 l.161-163), composée à l'ouverture du
   *  lancement (`applyCast`) : donnée pure, elle voyage telle quelle plutôt que d'être recomposée à la
   *  reprise — une 2ᵉ composition serait une 2ᵉ vérité. */
  sourceSpell?: OpsCtx['sourceSpell'];
}

/**
 * L'ENCHAÎNEMENT qui suit un coup appliqué (#1508) — une DÉCLARATION du site d'origine, jamais un
 * défaut muet : chaque site dit LEQUEL des balayages il a tranché, y compris « aucun ». Qui pose quoi :
 *  - `balayage` : la Frappe Mortelle d'un coup (LDB 14 l.9 ; LDB 85 l.362), posée par `coupAuJet.resoudreLeCoup` (ni
 *    Maniement de deux armes, ni Maladresse de l'attaquant), par le coup dans le dos (`rompreLeContact.ts`), et par la gratuite de talent (`applyTalentFreeAttack`) ;
 *    la machine l'enchaîne quand elle conduit l'attaquant (`aiDriven`), sinon une fenêtre l'offre. `wasChain` = ce coup était-il déjà un maillon d'un balayage en cours.
 *    Jugée sur la touche RÉELLE : l'enchaînement EXIGE une cible TUÉE, donc il se décide APRÈS le dé
 *    de sauvegarde, qui décide de la mort ;
 *  - `chaine` : maillon de balayage encore à jouer (`ChaineDeBalayage`), posé par `runCleaveChain` — y
 *    compris quand une fenêtre de défense s'interpose, qui le porte dans SA suite ;
 *  - `auto` : le défaut d'un coup qui ne déclare rien, balayage de la seule MACHINE (`autoCleave`, LDB 85 l.362) ;
 *  - `aucun` : le site d'origine a tranché qu'AUCUN balayage ne suit ce coup — Maladresse de
 *    l'attaquant, frappe du Maniement de deux armes ;
 *  - `bordee` : les coups RESTANTS d'une bordée (MDG 73 l.73), posés par `jouerLesTirsDeBordee` ;
 *  - `apresCoup` : la frappe passive d'un défenseur (`jouerLaFrappePassive`) rend la main à l'après-coup
 *    du coup qui l'a provoquée, au temps porté par `queue`. LDB 10 l.1033 ; LDB 85 l.71 ;
 *  - `defenseVisee` : la défense de la cible visée d'un tir porté sur un autre, `queue` son échange et l'enchaînement
 *    déclaré, posé par la seule `suiteSurLaVictime`. LDB 14 l.114 ;
 *  - `subie` : les attaques RESTANTES de la série d'attaques subies hors bataille (`EtatDeJeu.serieSubie`),
 *    posé sur chacun de ses coups par `ouvrirLaSerieSubie` puis `poursuivreLaSerie`. MDG 79 l.65, l.69.
 */
export type EnchainementDuCoup =
  | { mode: 'balayage'; wasChain: boolean }
  | ({ mode: 'chaine' } & ChaineDeBalayage)
  | ({ mode: 'bordee' } & TirsDeBordee)
  | ({ mode: 'tourbillon' } & ToucheDeTourbillon)
  | { mode: 'auto' }
  | { mode: 'aucun' }
  | { mode: 'apresCoup'; queue: QueueDuCoup }
  | { mode: 'defenseVisee'; queue: QueueDuCoup }
  | { mode: 'subie' };

/** Un tir à son jet final, qui attend celui qu'il frappe : une attaque, le premier d'une bordée, ou la touche d'un Projectile magique sur une
 *  coque. MDG 68 l.20 */
export type TirSansVictime = { pa: AttaqueJetee; bordee?: undefined; projectile?: undefined } | { bordee: TirsDeBordee; pa?: undefined; projectile?: undefined } | { projectile: ToucheDeProjectile; pa?: undefined; bordee?: undefined };

/** Un tir qui frappe au hasard, et les ids des éligibles dans l'ordre des faces. LDB 14 l.104, l.114 ; CRB 036 l.203 ; MDG 68 l.20 */
export type TirAuHasardDu = TirSansVictime & { parmi: string[] };

/** Le Critique dû à la Structure `structureId` : son auteur, et le coup dont l'après se joue à son application.
 *  AA 77 l.20-35 */
export interface CritiqueDeStructureDu {
  structureId: string;
  auteurId?: string;
  coup?: { ctx: DeviationCtx; lieu: HitLocation; origine: OrigineCritique };
}

/** Le coup de rang `rang` que la rangée `rangee` du Critique de la Structure `structureId` inflige à un Personnage au hasard.
 *  AA 77 l.28 */
export interface DebrisDus { structureId: string; rangee: string; rang: number; auteurId: string | null }

/** Tirs d'une bordée dont le coup reste à faire naître, dans l'ordre des pièces (MDG 73 l.73) : l'issue de chacun, et son
 *  dé `de` une fois tombé ; un tir manqué n'en a pas. `actedAvant` : l'`acted` du
 *  navire avant la bordée, rendu après chaque coup — la bordée est une tâche d'équipage (MDG 72 l.32). */
export interface TirsDeBordee {
  passe: LaissezPasser;
  targetId: string;
  actedAvant: boolean;
  tirs: { tireurId: string; weapon: Weapon; issue: Pick<TestResult, 'sl' | 'success'>; de?: number; depense?: DepenseDuTir }[];
}

/** La bordée dont une étape joue le Test d'équipage : sa cible, et le bord qui porte. MDG 73 l.73 */
export interface BordeeAJouer { targetId: string; side: FireArc }

/** Ce qu'un tir a dépensé : la munition tirée, et les cibles que l'Atout payant du coup touche. ADE I 41 l.82 */
export interface DepenseDuTir { firedAmmo?: ItemInstance; ciblesPayees?: number }

/** La touche d'un tourbillon et les Engagés qui l'encaissent encore, à la Localisation du premier (`jouerLeTourbillon`).
 *  DPG 21 l.203 */
export interface ToucheDeTourbillon { cibles: string[]; touche: Pick<AttackResult, 'netSL' | 'location' | 'dmgProxy'> & { attackerDetail: RollBreakdown } }

/** État d'une chaîne de BALAYAGE en cours (Frappe Mortelle/Taille, LDB 14 l.9 / LDB 85 l.362) : cibles
 *  déjà frappées, enchaînements consommés, borne BCC, mode (Taille vs Frappe Mortelle). */
export interface ChaineDeBalayage { hitIds: string[]; n: number; bcc: number; fm: boolean }

/**
 * CE QUE L'APPELANT FERA APRÈS LE COUP (#1508) — une DONNÉE, pas un geste d'après-coup. Elle entre PAR
 * LE HAUT (paramètre d'`applyAttackResult`) et voyage dans TOUTE charge de suspension (sauvegarde
 * `SauvegardeSuite`, Déviation `PendingDeviation`/`PendingCritSeverity`), si bien qu'une fenêtre de plus
 * ne la perd pas : la dernière reprise la joue UNE fois. La fenêtre qui s'ouvre n'a jamais à deviner
 * laquelle vient de s'ouvrir — elle reçoit la suite dans sa propre charge.
 *
 * Les champs sont ceux que la reprise lit déjà : deux DRAPEAUX DU COUP (l'Avantage différé du
 * Maniement de deux armes LDB 10 l.763-769, l'Empoignade LDB 14 l.157 — un coup repris sans eux ne
 * serait plus le même coup), la RESTITUTION de l'Action d'une gratuite, les EFFETS de sa manœuvre,
 * les gratuites « à la touche » du héros, la 2ᵉ frappe du Maniement de deux armes, et l'ENCHAÎNEMENT
 * (ci-dessous). Tous JSON-sérialisables : la suite voyage sur l'étape.
 */
export interface SuiteDeCoup {
  /** Ce qui a admis ce coup. LDB 40 l.25-31 */
  passe: LaissezPasser;
  deferAttackerAdvantage?: boolean;
  grapple?: boolean;
  /** L'Action d'AVANT une gratuite (LDB 85 l.43, LDB 21 l.33), rendue au bout du coup ENTIER : chaque
   *  maillon de son enchaînement la porte, et seule la fin de la chaîne la joue — une fenêtre qui
   *  suspend un maillon l'emporte avec lui. */
  restitution?: { prevActed: boolean };
  /** L'attaquant lâche la cible une fois le coup appliqué : la Langue préhensile relâche après l'Attaque gratuite du Trait
   *  Arme. LDB 85 l.213 ; CRB 115 l.328 */
  lacherLaCible?: true;
  /** L'id de la gratuite (`attaqueNaturelle`) dont les effets attendent la touche — propre
   *  au coup principal, jamais portée par un maillon. */
  manoeuvre?: { id: string };
  /** Les gratuites `onHit` du coup PRINCIPAL (Assaut féroce, LDB 10 l.72), jouées sur la touche RÉELLE. */
  gratuitesALaTouche?: boolean;
  /** L'enchaînement d'après CE coup — DÉCLARÉ par le site d'origine, jamais déduit à la reprise. */
  enchainement?: EnchainementDuCoup;
  /** 2ᵉ frappe du Maniement de deux armes, DÉCLARÉE par le site d'origine de la frappe de la main
   *  principale : la fenêtre `pendingDualStrike` d'un siège humain ou la machine (`aiDriven`) la joue.
   *  Son jet se tire du coup appliqué (`lancerDeLaSecondeMain`) ; `jet` : le dé qui lui manquait est tombé.
   *  LDB 10 l.763-769 */
  dualMain?: { offWeaponUid: string; jet?: number };
  /** Ce coup est la 2ᵉ frappe du Maniement de deux armes, qui n'existe que si la 1ʳᵉ a touché : sa touche
   *  donne l'Avantage des deux frappes (`applyAttackResult`). LDB 10 l.769 */
  secondeFrappe?: true;
  /** Le coup d'un engin sur qui il traverse : ni Avantage gagné par lui, ni Engagement. EW 18 l.39 */
  eperonnage?: true;
  /** Réaction de Porte-Bouclier DÉCLARÉE par le défenseur qui a paré (variante `AA 86 l.79`) : jouée
   *  au temps `reaction` de l'après-coup, APRÈS l'application — suspendue ou non. */
  reaction?: ReactionDeBouclier;
  /** Riposte du défenseur (LDB 10 l.1033) : `false` = refusée à sa fenêtre ; absente = déclarée. */
  riposte?: boolean;
  /** Ce que le tir a déjà dépensé avant que son coup ne s'applique : les pièces d'une bordée. MDG 73 l.73 */
  depense?: DepenseDuTir;
  /** Le nombre de projectiles d'une volée qui restent à résoudre après ce coup, et les cibles auxquelles le tireur a renoncé
   *  pour elle ; un projectile de la volée porte ce nombre à 0. ADE II 21 l.285 ; LDB 40 l.29-31 */
  volee?: { restantes: number; epargnees?: string[] };
  /** Le coup est un tir immobile, le Mouvement du Tour payé : chaque projectile de sa volée l'est. LDB 14 l.70 ; ADE II 21 l.285 */
  tirImmobile?: true;
}

/**
 * CE QUI SUIT LA FERMETURE D'UNE FENÊTRE DE DÉFENSE (#1858) — union par SITE DE REPRISE, patron
 * `SuiteDeCoup`/#1508 : posée par celui qui OUVRE la fenêtre, dans le littéral même de la défense due, lue par
 * le SEUL applier de son étape (`jetDeDefense`). Deux reprises, donc deux variantes :
 *  - `pilotee` : l'attaque FIGÉE d'un siège humain (MJ ou héros) est résolue avec le résultat OPPOSÉ par le
 *    chemin d'application de l'attaque (`coupAuJet.resoudreLeCoup` : balayage, gratuites onHit, Maladresse, tir
 *    immobile…), qui reste UNIQUE ; le forçage de l'attaquant (LDB 17 l.68) voyage sur cette attaque ;
 *  - `machine` : le coup est appliqué ICI, et sa `SuiteDeCoup` est celle que le producteur aurait passée
 *    à `applyAttackResult` sur son chemin instantané — coup nu, maillon de balayage, ou gratuite.
 * JSON-sérialisable : elle voyage dans le snapshot coop avec le reste du pending.
 */
export type SuiteDeDefense =
  | { mode: 'pilotee'; pa: AttaqueJetee }
  | { mode: 'machine'; coup: SuiteDeCoup };

/** LA SUITE d'un coup dont la sauvegarde reste à jouer — union par SITE DE REPRISE, patron
 *  `PendingDeviation.mode` (`'melee'` ré-entre dans l'applier d'attaque, l'autre est auto-contenu).
 *  JSON-sérialisable : elle voyage sur l'étape. */
export type SauvegardeSuite =
  | {
    mode: 'melee';
    attackerId: string;
    targetId: string;
    weapon: Weapon;
    res: AttackResult;
    /** Ce que l'appelant fera APRÈS le coup — entrée par le haut, jamais parquée après coup. */
    suite: SuiteDeCoup;
  }
  | { mode: 'projectile'; touche: ToucheDeProjectile }
  | { mode: 'sort'; sort: SortSurLaCible }
  | { mode: 'manoeuvre'; touche: ToucheDeManoeuvre }
  | Extract<CoupSuspendu, { mode: 'sansJet' }>;

/**
 * UN SORT NON PROJECTILE SUR UNE CIBLE, en DONNÉE, jumeau de `ToucheDeProjectile` : ce que son application par cible lit
 * après les filtres de la cible (opposition, Prière interdite, immunité de Domaine, NI). Le Destin de la cible déjà décidé
 * à sa fenêtre y voyage. CRB 025 l.25 ; CRB 071 l.153 ; #6166
 */
export interface SortSurLaCible {
  casterId: string;
  targetId: string;
  spell: SortJoue;
  /** Le jet du lancer, au DR que subit la cible : son d100, lu par le Coup Critique d'une Incantation critique, et le DR
   *  auquel s'oppose le Test que le Flow du Sort lui demande. LDB 46 l.30 ; ADE3 34 l.65 ; CRB 067 l.482 */
  jet: TestResult;
  /** DR du Sort tel que le subit la cible (`drDuSortContre`). */
  sl: number;
  /** Les DR du Test au-delà du NI. TOS 28 l.5 ; CCF 14 l.29 */
  margeSurLeNi: number;
  /** Issue de l'opposition perdue par la cible (`opposedOutcome`). */
  issue?: IssueDeTest;
  duree: Pick<OpsCtx, 'defaultDurationRounds' | 'defaultUntilTime'>;
  overcastDurationSteps: number;
  /** Versés au Projectile que le Flow du Sort émet (`OpsCtx.overcastDamageSteps`). VDM 10 l.198 */
  overcastDamageSteps: number;
  /** DR alloués à l'option du Sort (`OpsCtx.drDOption`). LDB 47 l.17 */
  drDOption: number;
  chosenTableRolls?: number;
  formeChoisie?: string;
  /** L'objet de la cible que vise le sort (`ObjetVise.uid`), ou tous. CRB 071 l.444 */
  objetVise?: string | readonly string[];
  sourceSpell?: OpsCtx['sourceSpell'];
  /** L'aire du Sort (`aireDuSort`). HEPG 46 l.243 */
  aire?: OpsCtx['aire'];
  /** Blessure Critique choisie par le lanceur. LDB 46 l.30 */
  critWound: boolean;
  /** Le lancer est une Incantation Critique (`incantationCritique`). LDB 46 l.26-32 */
  critique?: boolean;
  /** Le dé qui fait échouer le Sort sur la cible, déjà tombé, jumeau d'`AttackResult.sauvegarde`. ADE II 21 l.477 */
  sauvegarde?: AttackResult['sauvegarde'];
  /** Le Destin de la cible déjà décidé à sa fenêtre, jumeau d'`AttackResult.destin`. CRB 025 l.25 */
  destin?: AttackResult['destin'];
  /** Les effets du cœur du vortex qui touche la cible, jumeaux de `ToucheDeProjectile.coeur`. VDM 57 l.66 ; CRB 025 l.25 */
  coeur?: Flow;
}

/** UN LANCER DE SORT ABOUTI, en DONNÉE : ce qu'il fixe pour chaque cible qu'il touche, Projectile (`ToucheDeProjectile`) ou non
 *  (`SortSurLaCible`), au lancement et à chaque déplacement du vortex qu'il pose. LDB 47 l.28 ; VDM 10 l.79-82 */
export interface LancerDuSort extends Pick<SortSurLaCible, 'casterId' | 'spell' | 'margeSurLeNi' | 'duree' | 'overcastDurationSteps' | 'drDOption' | 'chosenTableRolls' | 'formeChoisie' | 'sourceSpell' | 'critWound' | 'critique' | 'coeur' | 'aire'>,
  Pick<ToucheDeProjectile, 'overcastDamageSteps'> {
  res: CastResult & Partial<MissileResult>;
}
