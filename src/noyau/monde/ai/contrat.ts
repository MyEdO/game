/** Ce que l'IA d'un ennemi reçoit, ce qu'elle garde d'une décision à l'autre, et ce qu'elle rend. */
import type { Catalogue, EntreeDuDataset } from '../../../data/schemas/catalogue/catalogue';
import { Combatant, Weapon, type CoverClass, type EffectSource } from '../../../engine/types';
import type { Scene } from '../scene';
import type { Echelle } from '../../../geometry/grid';
import type { Franchissement } from '../../aretes';
import type { ButDeLIA } from '../../objectifDeBataille';
import { Pt, type MoveEnv } from '../path';
import type { IdDePorte } from '../../designations';
import type { LosMemo, VoileDeVue } from '../lineOfSight';
import type { AttackEnv } from '../../combat/environnement';
import type { TrappingResolver } from '../../../data/schemas/trappings.types';
import type { OpEvalCtx, SuitesDeLaTouche } from '../pesees';
import { spellIsOffensive } from '../../../engine/polariteDesOps';
import type { Flow } from '../../../engine/flowCore';
import type { GesteOffertPorte } from '../../../engine/gesteOffert';
import type { GameOp } from '../../../data/schemas/grammaire/mecanique/typesDesOps';
import type { SpellData } from '../../../data';
import type { SautDeLaScene } from '../jumpMove';
import type { Dir8 } from '../../../geometry/dir8';
import type { FormeDeZdE } from '../../../engine/magic';
import type { BattleZone, PartDeZone, PorteMagique, PoseDeZone } from '../zones';
import { catalogueDuProcessus } from '../../../data/catalogueDuProcessus';

/** UN sort connu de l'ennemi, ou lu sur l'un de ses objets (`supportUid`), RÉSOLU + enrichi de ses métadonnées impures (données, portée en cases,
 *  forme, fiabilité d'incantation, état de Focalisation, Unicité) par la couche impure (`buildAiInput`,
 *  combat/vueIA). L'énumération PURE en dérive des candidats `cast`/`castArea`/`focus` scorés par
 *  `spellActionValue`. `data` porte les `effects`/`opposed`/`range`/`target` lus par l'évaluateur. */
export interface CastableSpell {
  id: string;
  /** L'objet du lanceur où il le lit (`parcheminsSus`). ADE II 21 l.418, l.463 */
  supportUid?: string;
  /** Ce que l'usage réussi de cet objet coûte à son lecteur, en Blessures-équivalent (`effetsDeLaLecture`). ADE II 21 l.416 */
  prixDeLaLecture?: number;
  data: SpellData;
  /** Portée en CASES de la cible ou de la visée (`porteeDeLaVisee` : la longueur d'une ligne) ; null = non chiffrable →
   *  pas de gate de portée. */
  range: number | null;
  /** `single` (mono-cible) / `self` (sur soi) / `{area}` (ZdE, sa forme en cases, `formeDeLaZdE`). */
  shape: 'single' | 'self' | { area: FormeDeZdE };
  /** Probabilité (0..1) DÉTERMINISTE que l'incantation sur cette cible aboutisse (réussite ET DR≥NI) — `castLandProbability` ;
   *  `null` : aucune cible désignée (ZdE à poser), ses `occupants` seuls y opposent leur Résistance à la Magie.
   *  LDB 43 l.139-145 ; CRB 115 l.174 */
  landProb: (cible: Combatant | null, occupants?: readonly Combatant[]) => number;
  /** Focalisation (LDB 46 l.131-135) : `ready` = sort focalisé et prêt (NI 0) ; un plan = sort d'arcane que le
   *  lanceur sait focaliser, lancé au NI 0 après `rounds` Rounds espérés ; `none` = aucune Focalisation. */
  focusState: 'none' | 'ready' | PlanDeFocalisation;
  /** Les autres combattants de la Zone ancrée à une cible (`SpellData.voisins`). LDB 48 l.250 ; CRB 071 l.207 */
  voisins?: (cible: Combatant) => readonly Combatant[];
  /** La cible du prochain rebond (op `chain`). CRB 070 l.467 */
  rebond?: SuitesDeLaTouche['rebond'];
  /** Ce que vaut l'attaque de Souffle du sort centrée sur la cible. LDB 47 l.505 ; CRB 070 l.443 */
  souffle?: (cible: Combatant) => number;
  /** Ce que vaut la meilleure case où une téléportation porte le lanceur (`OpEvalCtx.arrivee`). */
  arrivee?: number;
  /** Les corps que son invocation trouve à relever (`OpEvalCtx.corps`). */
  corps?: ReadonlyMap<string, number>;
  /** Le sort admet-il cette cible, ou la case où elle se tient (`refusDeLaCibleNommee`, `refusSelonLaCible`) ? Absent : toute cible.
   *  VDM 11 l.73 ; LDB 43 l.115 */
  vise?: (cible: Combatant) => boolean;
  /** Ses effets ne disent pas le camp qu'il sert (`spellAffinity` « tout ») : chaque camp est essayé, sa valeur tranche. */
  pourLesDeuxCamps?: true;
  /** Sa zone, posée en `centre`, agit-elle sur ce combattant qu'elle couvre ? Absent : sur tous. LDB 47 l.28 */
  touche?: (c: Combatant, centre: PoseDeZone['centre']) => boolean;
  /** La case de l'objet posé `supportUid` où il frappe la rune (`runesAPortee`), le centre de sa zone. DPG 34 l.441-453 */
  pose?: PoseDeZone['centre'];
}
/** Les suites de la touche de `sp` sur `cible`, lues par `spellActionValue`. */
export const suitesDe = (sp: CastableSpell, cible: Combatant): SuitesDeLaTouche => ({ voisins: sp.voisins?.(cible), rebond: sp.rebond, souffle: sp.souffle?.(cible) });
/** Focalisation espérée d'un sort (`buildAiInput`) : Rounds restants avant le NI 0 et fiabilité à NI 0. */
interface PlanDeFocalisation {
  rounds: number;
  landProbNI0: CastableSpell['landProb'];
}
/** Le lanceur peut focaliser le sort : candidat `focalisation`, à côté de son incantation d'un jet. */
export const focalisable = (sp: CastableSpell): sp is CastableSpell & { focusState: PlanDeFocalisation } => typeof sp.focusState === 'object';
/** L'arsenal de `spells` porte-t-il un sort offensif, hors de ceux qu'un objet lui
 *  prête (`supportUid`) ? */
export const aUnSortOffensif = (spells: readonly Pick<CastableSpell, 'data' | 'supportUid'>[], cat: Catalogue = catalogueDuProcessus()): boolean =>
  spells.some((sp) => sp.supportUid === undefined && spellIsOffensive(sp.data, cat));
/** `c` garde sa distance : un sort offensif de son arsenal (`aUnSortOffensif`), ou une arme à distance hors de
 *  la restriction de la rencontre (`banRanged`, NADJ 21 l.131). Lu par la décision de l'IA et par l'ouverture de
 *  l'Empoignade (`startGrapple`, `voieDEmpoignade`). LDB 14 l.159 */
export function gardeSaDistance(c: Pick<Combatant, 'weapons'>, spells: readonly Pick<CastableSpell, 'data' | 'supportUid'>[], banRanged = false, cat: Catalogue = catalogueDuProcessus()): boolean {
  return aUnSortOffensif(spells, cat) || (!banRanged && c.weapons.some((w) => w.type === 'distance'));
}
/** Un geste d'arête du joueur ou un saut, sans l'adversaire qu'il rapproche. */
export type GesteDArete = Omit<Extract<EnemyAction, { kind: 'franchir' }>, 'thenTargetId'> | Omit<Extract<EnemyAction, { kind: 'saut' }>, 'thenTargetId'>;
/** Une prière en cours. LDB 43 l.97 */
export interface PriereTenue { cibleId: string; ops: readonly GameOp[]; rounds: number }
export type EnemyAction =
  | { kind: 'incantation'; targetId: string; spell: string; supportUid?: string } // incantation offensive sur la cible
  | { kind: 'incantationDeZone'; spell: string; supportUid?: string; center: PoseDeZone['centre'] } // sort de ZONE (ZdE) auto-posé sur un point couvrant ≥2 héros
  | { kind: 'focalisation'; spell: string } // Focalisation (LDB 46) d'un sort offensif infaisable en un seul jet
  | { kind: 'tir'; targetId: string; weaponUid?: string; deuxArmes?: true } // tir depuis la position courante, avec l'arme évaluée (`pickAttackWeaponList`) ; `deuxArmes` : des deux armes (LDB 10 l.763-769)
  | { kind: 'rechargement' } // LDB 62 l.333 ; CRB 086 l.296
  | { kind: 'melee'; targetId: string; weaponUid?: string; deuxArmes?: true }
  | { kind: 'poussee'; targetId: string; to: Pt }
  | { kind: 'deplacement'; to: Pt; thenTargetId: string; fuite?: true; versLeBut?: true } // approche ; attaque après si adjacent ; `fuite` : fuite forcée (`fleeMove`) ; `versLeBut` : marche au but de l'objectif, jamais une Charge
  | { kind: 'franchir'; vers: Pt; geste: Franchissement['geste']; thenTargetId: string } // geste d'arête du joueur (`franchirLArete`) qui rapproche la route ; l'IA re-décide ensuite
  | { kind: 'ramassage'; entityId: string; key: string } // l'objet du but au sol (`ButDeLIA.ramasser`) MyEdO/game#5215
  | { kind: 'saut'; arrivee: Pt; thenTargetId: string } // saut du joueur (`sautsDuTour`) qui rapproche la route ; l'IA re-décide ensuite
  | { kind: 'ouvrirLaPorte'; porte: IdDePorte; thenTargetId: string } // la porte fermée au contact (`actionnerLaPorte`) qui ouvre la route ; l'IA re-décide ensuite
  | { kind: 'eteindreLaCoque' } // le feu de la coque qui le porte (EER 014 l.79, l.105)
  | { kind: 'depenseDeRessource'; resource: 'determination'; via: 'retirerEtat'; id: string } // dépense PROACTIVE de Détermination pour retirer un État verrouillant (Brisé) et se ressaisir (LDB 17 l.57-61)
  | { kind: 'empoignade'; targetId: string; resolution: 'briser' | 'test' } // Empoigné à son tour (LDB 14 l.159) : son Action EST le Test opposé de Force, OU « Briser » (Avantage supérieur) pour regagner sa liberté d'action puis re-décider
  | { kind: 'servirLePoste'; posteUid: string } // « Servir cette pièce » (MDG 54-58) : devenir chef d'un poste de siège NON servi adjacent (l'arme de siège est octroyée) — Action gratuite, LDB 13 l.106
  | { kind: 'manoeuvreSurSoi'; maneuverId: string } // capacité SUR SOI (`ciblage: 'soi'`), jouée par le verbe `manoeuvrerSurSoi`
  | { kind: 'gesteOffert'; gesteId: string; cibleId?: string } // geste qu'un effet lui offre, joué par le verbe `jouerLeGesteOffert`
  | { kind: 'defensive' } // l'Action « Sur la défensive » (`prendreLaDefensive`), au contact d'une cible interdite. LDB 13 l.108-110
  | { kind: 'attaqueDeZone'; attaqueId: string } // attaque immédiate qui prend l'Action (`attaqueImmediate`), jouée par le verbe `lancerLAttaqueDeZone`
  | { kind: 'survol'; to: Pt } // Mouvement au-dessus de ceux qu'une attaque `surLeTrajet` atteindra ; l'IA re-décide ensuite
  | { kind: 'sortieDuCombat' } // le fuyard acculé à une issue du plateau quitte la rencontre (`quitterLeCombat`)
  | { kind: 'prier' } // tenir la prière commencée, son Action laissée à elle (`prieresTenues`). LDB 43 l.97
  | { kind: 'fin' }; // rien à faire, passe la main
export interface EnemyTurnInput {
  /** Le monde et le lieu des acteurs, que lisent les Conditions d'un sort évalué ; absent d'une décision isolée. */
  lieu?: OpEvalCtx['lieu'];
  catalogue?: Catalogue;
  /** Résolution du projet, fournie par le tour du noyau. Une décision isolée utilise le catalogue. */
  resolveTrapping?: TrappingResolver;
  /** L'ennemi qui agit (doit avoir `pos`). */
  enemy: Combatant;
  /** Héros encore en action (vivants), tous avec `pos`. */
  heroes: Combatant[];
  /** Combattants en action de tout camp que vise une Cible à pulsion d'attaque de l'ennemi (`ciblesDePulsion`,
   *  `engine/psychology.ts`) : ils rejoignent ses viviers de cible. ABSENT = aucun. #3045 */
  ciblesDePulsion?: Combatant[];
  /** Un État de l'acteur, ou de la monture qui partage son tour, lui impose de fuir (`doitFuir`). LDB 16 l.52 ; AA 67 l.48 */
  doitFuir?: true;
  scene: Scene;
  /** Contraintes de déplacement de la géométrie porteuse, celles du geste du joueur (`moveEnv`, la monture d'un
   *  cavalier, LDB 14 l.177) : transit, empreinte (LDB 15 l.12), arrêt interdit (LDB 85 l.373-374), nage, Grimpant
   *  (LDB 85 l.160-162). */
  env: MoveEnv;
  /** La case `to` est-elle retenue à ce déplacement ? Posé par l'appelant : la case que le geste du joueur a refusée à
   *  une décision précédente du tour, qui n'approche pas de `cibleImposee`, ou qui rapproche d'une source de Peur
   *  après l'échec du Test (LDB 21 l.27, l.33). ABSENT = aucune. */
  deplacementRetenu?: (to: Pt) => boolean;
  /** La cible que le geste d'attaque du joueur a refusée à une décision précédente du tour : ni mêlée ni tir sur elle.
   *  ABSENT = aucune. */
  attaqueRetenue?: (cibleId: string) => boolean;
  /** La cible dont le dieu de l'acteur le détourne, une autre lui restant : ni attaque, ni sort, ni approche. Posé par
   *  l'appelant ; ABSENT = aucune. LDB 40 l.25-31 */
  cibleInterdite?: (cibleId: string) => boolean;
  /** L'acteur, au contact d'une cible interdite, peut-il se mettre sur la défensive ? Posé par l'appelant ; ABSENT = non.
   *  LDB 13 l.108-110 */
  defensiveOuverte?: boolean;
  /** L'attaque de l'arme `w` sur `cible` que la porte d'attaque du joueur refuse (`firedAttackBlock` : munition, portée
   *  minimale, arc, effectif, arme qui entrave, attaque interdite). Posé par l'appelant ; ABSENT = aucun refus. */
  attaqueRefusee?: (w: Weapon, cible: Combatant) => boolean;
  /** L'Action de ce tour est prise ou hors d'atteinte (`refusActionDepensee`, `refusHorsDEtatDAgir`) : seuls les gestes
   *  qui ne la coûtent pas restent candidats (`SANS_L_ACTION`). LDB 13 l.14 ; LDB 16 l.125. ABSENT = libre. */
  sansAction?: boolean;
  /** La décision ne porte que sur une incantation, celle qu'une Action gratuite offre. CRB 021 l.728. ABSENT = toute action. */
  incantationSeule?: true;
  /** La cible que la Frénésie ou un effet impose au joueur (`cibleImposee` de `refusDuTour.ts`, LDB 21 l.33), posée par
   *  l'appelant ; `null` ou ABSENT : aucune contrainte. */
  cibleImposee?: Combatant | null;
  /** Le but au sol que ce combattant va tenir pour l'objectif de la bataille, ou l'objet qu'il va y ramasser (`butDeLIA`).
   *  ABSENT = il se bat. MyEdO/game#5215 */
  but?: ButDeLIA;
  /** Mouvement effectif en cases (dérivé de l'Encombrement par l'appelant). */
  movement: number;
  /** Les mètres de Marche d'une case de ce Mouvement (`echelleDeMarche`, `mount.ts`), l'échelle de ce que coûte un
   *  franchissement. ABSENT = l'échelle de la scène. CRB 032 l.13 */
  echelleDeMarche?: Echelle;
  /** Les sauts de la scène que la réussite du Test couvre pour le corps qui se déplace (`sautsDeLaScene`), que sa route
   *  emprunte ; ABSENT = aucun. LDB 15 l.76 ; CRB 032 l.39 */
  sauts?: readonly SautDeLaScene[];
  /** Les portes magiques qui l'emportent s'il les traverse sans s'y tenir déjà (`portesMagiquesPour`), et où il en ressort. TOS 28 l.31 */
  portes?: readonly PorteMagique[];
  /** Les zones en jeu (`zonesEnJeu`) ; ABSENT = aucune. */
  zones?: readonly BattleZone[];
  /** Son allure, Charge ou Course, se joue d'un trait : il n'a plus de Mouvement au sortir d'une porte. LDB 15 l.35-41 */
  dUnTrait?: true;
  /** Le saut vers `arrivee`, de sa case, est-il ouvert au geste du joueur (`sautsOuverts`) ? ABSENT = non. */
  sautOuvert?: (arrivee: Pt) => boolean;
  /** La zone que le geste du joueur accepte, posée sur la bataille (`battle.reachable`, `displayedReach`) : celle d'une
   *  Fuite (`completeFlee`) ou d'un Désengagement. ABSENT = la portée se calcule au Mouvement. LDB 15 l.68 ; #6793 */
  zonePosee?: ReadonlyMap<string, number>;
  /** TOUS les sorts de l'ennemi, connus ou lus sur ses objets, RÉSOLUS + enrichis par l'appelant (couche impure qui a les
   *  données + le `battle`) : portée/forme/fiabilité/Focalisation/Unicité. L'énumération PURE en dérive
   *  des candidats `cast`/`castArea`/`focus` scorés par `spellActionValue`. Vide = aucun sort → aucun
   *  candidat de sort (comportement strictement inchangé pour les fixtures sans sort). */
  spells: CastableSpell[];
  /** Les prières que tient l'acteur : ce qu'elles rendront à `cibleId`, dans combien de Rounds (`prieresTenues`). ABSENT = aucune.
   *  LDB 43 l.97 */
  prieresTenues?: readonly PriereTenue[];
  /** Vol (LDB 85 l.433) : le déplacement ignore terrains/obstacles/personnages traversés. */
  flying?: boolean;
  /** Ce qui voile la vue au combat (`voileDuLieu`). */
  voile?: VoileDeVue;
  /** Vision RÉCIPROQUE : cases (`"x,y,0"`) où CET ennemi perçoit réellement un corps à cette altitude (Ligne de Vue + lumière,
   *  vision nocturne incluse) — calculé par l'appelant via le moteur de vision. L'ennemi ne cible/poursuit
   *  que les héros sur ces cases (furtivité). ABSENT = pas de gate (comportement historique / tests purs). */
  perceived?: (altitude?: number) => ReadonlySet<string>;
  /** Orientation MONDE (`Dir8`) des combattants, lue de `get().facing` par l'appelant (couche impure :
   *  `ai.ts` est pur, sans store). Sert au bonus de FLANC/DOS du positionnement (`isFlankOrRear`,
   *  LDB 14 l.62). ABSENT = aucun bonus de flanc (graceful : tests purs / scène sans orientation). */
  facing?: Record<string, Dir8>;
  /** Les alliés posés et en action, hors attaquant, pour la cohésion d'escouade. */
  squad?: Combatant[];
  /** Les combattants de la bataille, y compris ceux hors de la perception de l'IA. LDB 14 l.108 */
  combatants?: readonly Combatant[];
  /** Les pièces (par `uid`) que l'acteur peut servir et dont l'équipe est incomplète, posées par l'appelant, qui a tous
   *  les combattants (`servablePostes`) : une candidate `servirLePoste` chacune. */
  servablePostes?: readonly string[];
  /** Les manœuvres sur soi que la barre du joueur OFFRE ouvertes au porteur (`offresDeLActif`), par id, posées par
   *  l'appelant : seules celles-là sont candidates. */
  manoeuvresSurSoiOffertes: readonly string[];
  /** Ce que vaut la meilleure case où chacune d'elles le téléporte, par son id (`OpEvalCtx.arrivee`). */
  arriveesDesManoeuvres?: Readonly<Record<string, number | undefined>>;
  /** Les gestes que l'acteur joue à son gré (`gestesAuGreDe`) et que la barre du joueur OFFRE ouverts, chacun sur sa
   *  cible (`offresDeLActif`) ; `genre` : celui de la source qui l'offre ; `zone` : les adversaires que couvrirait la zone qu'il déplace, et ce qu'elle joue par Round. ABSENT = aucun. */
  gestesOfferts?: readonly { gesteId: string; geste: GesteOffertPorte['effet']['gesteOffert']; genre?: EffectSource['kind']; cibleId?: string; zone?: { couverts: readonly string[]; flow?: Flow } }[];
  /** Les attaques immédiates qui prennent l'Action et que l'offre du joueur (`availableAttacks`) lui ouvre, chacune avec ceux
   *  qu'elle atteint d'où il est, ou, `surLeTrajet`, une fois rendu en `vers`. SWC 06 l.83 */
  attaquesDeZone?: readonly { id: string; def: EntreeDuDataset<'maneuvers'>; indice: number; cibles: (vers?: Pt) => readonly Combatant[] }[];
  /** Structures destructibles encore debout (porte/mur, `isStructure`), surfacées par l'appelant impur.
   *  Une arme de SIÈGE les cible (`AA 78 l.5`) — l'Atout Siège (×2 aux structures, `woundsFromHit`) fait
   *  que la valeur d'une telle attaque est NATURELLEMENT élevée → une pièce de siège PRIORISE la porte.
   *  `structureImmune` écarte les armes qui ne l'abîment pas ; les autres restent candidates.
   *  ABSENT/vide (toute fixture sans structure) → aucun candidat (parité golden). */
  structures?: Combatant[];
  meleeDeStructure?: {
    cibles: Combatant[];
    combattants: Combatant[];
    profils: (cible: Combatant) => Weapon[];
    poussee?: { coque: Combatant; arrivees: ReadonlyMap<string, number> };
    /** Une machine de son camp gagne la structure (`machineEnMarche`) : il n'en approche pas à pied. MyEdO/game#7632 */
    laisseLaPlace?: true;
  };
  /** Cet ennemi sert un poste d'engin ACTIF (`crewPosteOf`, #196 : bélier, batterie de siège — le naval lie
   *  déjà son équipage autrement, `shipOfCrew`) — il TIENT SA FORMATION plutôt que de charger : c'est le
   *  MOUVEMENT DU POSTE (poussée du chef) qui le déplace, pas une décision individuelle. Implémenté en
   *  plafonnant son Mouvement effectif à 0 (aucune approche/charge générée) ; Engagé (ennemi déjà adjacent),
   *  il se défend/attaque normalement DEPUIS sa case (la mêlée sur cible adjacente n'exige aucun Mouvement).
   *  ABSENT/faux = comportement normal (parité golden). */
  holdsFormation?: boolean;
  /** Restriction d'armes à distance EFFECTIVE de la rencontre (#537, résolue par `banRangedActive(battle)`
   *  — SOURCE UNIQUE, `ai.ts` reste pur sans `battle`). Sous ban, l'IA ne considère PLUS ses armes à distance
   *  comme jouables (`hasRanged`) : elle bascule mêlée/approche au lieu de télégraphier un tir no-op
   *  (`resolveAttack` le refuserait silencieusement, refus `armeBannie` de `combat/resolution.ts`). Ne touche PAS aux sorts offensifs
   *  (NADJ 21 l.131 : la restriction ne vise QUE les projectiles). ABSENT = aucune restriction. */
  banRanged?: boolean;
  /** MÉMO de Ligne de Vue de la DÉCISION en cours (`makeLosMemo`, `lineOfSight.ts`). L'appelant impur
   *  (`buildAiInput`) en pose un par décision et `aiApproachPlan` le REPASSE à ses deux ré-énumérations
   *  (Charge, Course) : une case n'est donc évaluée qu'UNE fois pour toute la décision. ABSENT (tests
   *  purs) = un mémo local à l'appel est créé — mêmes verdicts, mémoïsation seulement moins large. */
  losMemo?: LosMemo;
  /** La paire du Maniement de deux armes de l'ennemi (`paireDesDeuxArmes`), surfacée par l'appelant impur. ABSENT =
   *  aucune attaque des deux armes. LDB 10 l.763-769 */
  paireDesDeuxArmes?: { principale: Weapon; secondaire: Weapon };
  /** MÉMOS de la DÉCISION en cours (`MemoDeLaDecision`) : posés et repassés comme `losMemo`, renouvelés quand
   *  l'ennemi change (`nouveauMemoDeLaDecision`). ABSENT (tests purs) = des mémos locaux à l'appel. */
  memoDeLaDecision?: MemoDeLaDecision;
  /** Ce que la résolution lirait du coup d'`arme` porté par `attaquant`, là où il est posé, sur `cible` (`attackEnv`). ABSENT
   *  (tests purs) : l'estimation ne compte que le Surnombre. */
  environDuCoup?: (attaquant: Combatant, cible: Combatant, arme: Weapon) => AttackEnv;
}
/** Ce que vaut un sort s'il aboutit, et les cases que menacent ses zones posées au contact du lanceur (`meilleurePose`). */
export interface LancerAbouti { valeur: number; cases?: readonly PartDeZone[] }
/** Les mémos d'UNE décision, partagés par ses ré-énumérations d'approche (`aiApproachPlan`), qui gardent l'ennemi, les
 *  héros et la scène : les distances à fermer par cible (`approcheVers`), les Blessures espérées de chaque coup
 *  d'un héros sur l'ennemi (`dangerAt`), par héros, arme et distance de tir, la menace de chaque cible (`threatOf`), par
 *  case le danger (`dangerAt`) et le couvert face à chaque tireur (`couvertDuTireur`), par arme, cible et case ce que lirait la
 *  résolution du coup (`environDe`), le contact depuis une case avec une cible (`withinMelee`),
 *  la route jusqu'au but (`routeAuBut`), et ce que
 *  vaut chaque sort abouti sur ceux qu'il touche (`placementsDe`). */
export interface MemoDeLaDecision {
  approches: MemoDesApproches;
  degatsSubis: Map<string, number>;
  menaces: Map<string, number>;
  dangers: Map<string, number>;
  couverts: Map<string, CoverClass>;
  environs: Map<Weapon, Map<string, AttackEnv>>;
  contacts: Map<string, boolean>;
  but?: Approche | null;
  lancers: Map<string, LancerAbouti>;
}
/** Des mémos vierges pour une décision neuve. */
export const nouveauMemoDeLaDecision = (): MemoDeLaDecision => ({
  approches: new Map(), degatsSubis: new Map(), menaces: new Map(), dangers: new Map(), couverts: new Map(), environs: new Map(), contacts: new Map(), lancers: new Map(),
});
/** Ce qui reste à fermer depuis une case (clé) vers une cible, ou au sortir d'une porte magique ; `parLesPortes` : une route que seules des portes fermées
 *  barrent, comptée portes ouvertes (`sceneAuxPortesOuvertes`) ; `contourne` : elle évite les zones où passer blesse. */
export interface Approche { vers: (k: string) => number | undefined; auSortir?: (porte: PorteMagique) => number | undefined; parLesPortes?: true; contourne?: true }
/** L'approche de chaque cible, ou `null` sans route vers le contact. */
type MemoDesApproches = Map<string, Approche | null>;
/** Ce qui impose sa décision à l'IA : l'État qui fait fuir l'acteur ou son repli ; celui de la monture qui partage son tour
 *  (`doitFuir`) ; la Frénésie ; l'attaque qu'un effet impose (`cibleImposee`) ; la prise qui le tient ; le feu qui emporte la
 *  coque qui le porte (`coqueQuiSePerd`). LDB 16 l.52 ; AA 67 l.48 ; LDB 21 l.33 ; LDB 14 l.159 ; EER 014 l.79, l.105 */
export type CauseDeLaDecision = 'fuite' | 'montureEmportee' | 'frenesie' | 'cibleImposee' | 'empoignade' | 'incendie';
/** Une décision de l'IA : l'action, et sa note, l'utilité de l'argmax, 0 pour une action forcée ou faute de candidat. */
export interface DecisionDeLIA {
  action: EnemyAction;
  utilite: number;
  /** Ce qui l'impose : seul le geste qui lève cette cause la remplace. */
  imposee?: CauseDeLaDecision;
  /** Ce que pèse une Blessure-équivalent dans `utilite`. */
  poids: number;
  /** L'utilité d'un effet de `valeur` Blessures-équivalent sur `cible`, dont `blessures` de Blessures seules s'il aboutit, à la
   *  `chance` que compte déjà `valeur` ; à l'échelle d'`utilite`. */
  peser: (cible: Combatant, valeur: number, blessures?: () => number, chance?: number) => number;
}
