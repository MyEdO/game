import type { HitLocation, Weapon, Combatant } from '../../engine/types';
import type { LaissezPasser } from '../../engine/actesReconnus';
import type { IssueDOppose } from '../../engine/elan';
import type { Pt } from '../monde/path';
import type { Dir8 } from '../../geometry/dir8';
import type { AttackResult, LignesDeDefense, DerivationDeTouche } from '../../engine/combat';
import type { ReactionDeBouclier } from './test';
import type { SuiteDeCoup } from './coup';

/** Attaque en attente : la modale affiche « Lancer », puis le résultat + Chance. */
export type PendingAttack = {
  attackerId: string;
  targetId: string;
  location: HitLocation | null;
  /** Emplacement de coque visé (`localisations-de-coque.json`), et la pièce choisie. EDOC 07 l.314 ; EW 19 l.126-131 */
  emplacement?: DerivationDeTouche['emplacement'];
  /** Arme choisie pour cette attaque (uid d'ItemInstance du loadout actif) ; absent = auto-choix. */
  weaponUid?: string;
  /** AA 08 l.69-77 */
  atoutChoisi?: { weaponUid: string; id: string };
  /** Arme RÉELLEMENT tirée, figée AU JET (#1153) — comme `PendingDefense.weapon` fige celle de
   *  l'attaquant. Un uid ne suffit pas : `Combatant.weapons` ne porte que le loadout ACTIF
   *  (`recomputeLoadout`), donc un uid désignant une arme possédée mais non tenue est INTROUVABLE et
   *  l'auto-choix reprend la main (la mêlée gagne dès qu'elle est à portée). Toute influence de la
   *  ligne résolue (Chance, Relance, dé choisi, Résilience) re-dérive AVEC cette arme-là. */
  weapon?: Weapon;
  /** Contexte du jet FIGÉ à la résolution (#1153), pour que toute re-dérivation retrouve la même
   *  opposition : distance de tir (bande de portée), et les lignes de contexte de la défense, figées avec le
   *  résultat (ci-dessous). Un défaut forgé (0, ou une
   *  distance recalculée) ferait dire au résultat une autre Difficulté que le jet d'origine. */
  distanceTiles?: number;
  /** Relance par Chance déjà effectuée (1 max/Test, LDB 12 l.40). */
  rerolled?: boolean;
  fromCharge?: boolean; // issue d'une Charge → l'attaque est engagée dès le 1ᵉʳ jet (LDB 15 l.35)
  /** Undo PRÉ-JET d'une Charge (jeu vidéo : annuler un misclic comme on annule un déplacement/une attaque) :
   *  état d'AVANT la charge pour restaurer positions/orientation/Mouvement/Avantage/chargedThisTurn si on
   *  Annule AVANT tout jet (`result === null`). Une fois le dé lancé, la charge est engagée (RAW). Capturé à
   *  la déclaration de charge (targetingModes), rejoué par `jetAnnuler('attaque')`. */
  chargeUndo?: { pos: Record<string, Pt>; facing: Record<string, Dir8>; movedPreAction: boolean; movementUsed: number; advGained: number; gainedAdvBefore: boolean; chargedBefore: boolean; avecAvantageBefore: boolean; visee: Combatant['aiming'] };
  /** PRIX payé à la DÉCLARATION (`AttackOption.cost` : Avantage, Mouvement consommé, et la visée d'avant), rendu par
   *  `jetAnnuler('attaque')` tant qu'aucun dé n'est lancé. LDB 85 l.387 ; LDB 85 l.314 */
  coutPaye?: { advantage: number; movement: number; visee: Combatant['aiming'] };
  /** Attaque d'enchaînement d'un balayage (Frappe Mortelle) : son acquittement fait avancer le `pendingCleave`. */
  cleave?: boolean;
  /** « Tirer dans le tas » (LDB 14 l.106) : option de tir — bonus selon la taille du groupe, mais
   *  un combattant au contact de la cible (les DEUX camps, tir fratricide possible) est touché au hasard ;
   *  0 DR si le succès est dû au seul bonus. */
  dansLeTas?: boolean;
  /** Tir IMMOBILE (option de tir) : le héros décide de ne pas bouger ce Tour → annule la pénalité −10 « Tir
   *  en bougeant » (LDB 14 l.70) MAIS consomme son Mouvement (cf. jetValider('attaque')). Proposé seulement s'il
   *  n'a pas déjà bougé. */
  tirImmobile?: boolean;
  /** Mode de tir « corde séparée » (Lance-harpon, ADE II 02 l.720) : le joueur choisit de tirer sans la
   *  corde AVANT le jet — `weaponContextOf` en dérive `WeaponContext.harpoonRopeCut` (Portée 60, perte de
   *  l'Atout Immobilisante, cf. `effectiveWeapon`). Proposé seulement si l'arme tirée porte la capacité
   *  `ItemCapabilities.ropeMode` (arbitrage user « mode de tir choisi », #476). */
  harpoonRopeCut?: boolean;
  /** Réussite FORCÉE, « Je ne faillirai pas ! » (LDB 17 l.68) : ouvre le choix d'`AttackResult.critLocation`
   *  sous `CompteDesCritiques.relance`. */
  forcee?: true;
  /** Dé FIXÉ par le joueur (option « Dés fixés », `PendingBase.fixed`). */
  fixed?: boolean;
  /** Tir rapide (talent, LDB 10) : cette attaque est une INTERRUPTION hors de l'ordre (déclarée à
   *  `pendingRoundStart`, tireur NON-actif). `jetValider('attaque')` applique le tir mais ne fait PAS avancer le
   *  tour ; il épuise le tour NORMAL du tireur (`loseNextAction` + `loseNextMovement`). */
  interrupt?: boolean;
  /** « Retenir ses coups » (Aux Armes 07 l.59-61) : déclaré AVANT le jet — maîtriser sans tuer. En
   *  MÊLÉE seulement, jamais avec une arme *En flammes*. Le moteur (`applyHit`) ignore le drapeau hors
   *  mêlée ; il retire Empaleuse/Percutante/Perforante + l'Atout Taille et supprime le Critique sauf mise à 0. */
  withhold?: boolean;
  /** La feinte, déclarée AVANT le jet (`feinteDuCoupEnAttente`). CRB 021 l.262 */
  feinte?: boolean;
  /** Le dé que l'arme impose au tir, déclaré AVANT le jet (`tirImposeEnAttente`, `PendingBase.deImpose`). DPG 34 l.437 */
  deImpose?: number;
  /** « Empoignade » (LDB 14 l.159) : déclarée AVANT le lancer pour toucher — sur une touche, « au lieu
   *  d'infliger des Dégâts », pose l'Empoignade (les deux) + l'État *Empêtré* (cible), sans Dégâts. MAINS
   *  NUES seulement (cf. `SuiteDeCoup.grapple`). */
  grapple?: boolean;
  /** Le défenseur a renoncé à s'opposer à sa fenêtre : l'échange ne porte aucune défense, et aucune n'est plus due. CRB 036 l.187 */
  defended?: boolean;
  /** Le tourbillon, déclaré AVANT le jet : la touche frappe tous les Engagés de l'attaquant, sans Coup Critique, contre des
   *  Points de Chance (`tourbillonOffert`). DPG 21 l.203 */
  tourbillon?: boolean;
  /** L'id de la manœuvre déclarée AVANT le jet (`manoeuvreOfferte`), que porte l'arme du coup (`attackWeaponOf`). AA 12 l.9, l.28 */
  manoeuvre?: string;
  /** La Localisation que l'attaquant choisit APRÈS le jet, au palier de sa manœuvre (`localisationAuPalier`). AA 12 l.13 */
  localisationAuPalier?: HitLocation;
  /** La Localisation donnée au Critique d'un jet forcé qui frappe au hasard (`localiserLeCritique`) ; sur la cible visée, elle
   *  est à son échange (`result.critLocation`). LDB 17 l.68 */
  lieuDuCritique?: HitLocation;
  /** Attaque-Action en mode « des deux armes » (main directrice) : chaîne une 2ᵉ frappe si elle touche (LDB 10 l.767-773). */
  dualMode?: boolean;
  /** Le Test de Main ensanglantée de la main secondaire est passé pour cette Action des deux armes. AA 07 l.117 */
  secondeMainEprouvee?: boolean;
  /** Cette attaque EST la 2ᵉ frappe (off-hand) d'un Maniement de deux armes : jet imposé, pas de relance. */
  dualSecond?: boolean;
  /** L'id de la manœuvre que joue une attaque GRATUITE de créature de mêlée (Morsure/Attaque caudale/Tentacules/Piétinement — trait ou
   *  Taille d'une créature qu'un héros joue) : ne consomme pas l'Action ; effets onHit propres à la
   *  manœuvre appliqués à la confirmation (cf. jetValider('attaque')). Plafond par tour : `plafondParTour`. */
  freeManeuverId?: string;
  /** Réaction de Porte-Bouclier déclarée par le défenseur SURFACÉ (`AA 13 l.84`) : la fenêtre de défense
   *  la rend ici avec le résultat opposé, et la résolution du coup (`combatSlice.resoudreLeCoup`) la verse dans la
   *  `SuiteDeCoup`. */
  reaction?: ReactionDeBouclier;
  /** Riposte refusée par le défenseur SURFACÉ (LDB 10 l.1037), rendue comme `reaction`. */
  riposte?: boolean;
  /** Ce que la fermeture jouera après le coup : DÉCLARÉ par la couture d'un coup porté hors du geste d'attaque
   *  (`combat/enchainement.porterLeCoup`), dont le prix est payé et l'arme imposée (`weapon`). */
  suite?: SuiteDeCoup;
  /** Nul ne s'oppose à ce coup. CRB 086 l.246 */
  sansOpposition?: boolean;
  /** PILONNAGE INDIRECT (« viser une case », AA 10 l.169/171) : POINT D'IMPACT choisi au sol. Présent → la
   *  touche DÉTONE sur cette case (Explosion/Tir de zone uniforme sur le rayon, RAW LDB 62 l.254), AUCUNE touche
   *  directe « primaire » ni Critique par victime ; `targetId` n'est que la cible-REPÈRE de la bande de
   *  portée/du DR (l'ennemi le plus proche de l'impact). Absent → tir direct (STRICTEMENT inchangé). */
  center?: Pt;
  /** Marqueur de pilonnage indirect (cf. `center`) — `jetValider('attaque')` résout l'aire au lieu d'une touche directe. */
  siege?: boolean;
} & (
  /** Déclarée, sans jet. */
  | { result: null; defenseEnv?: undefined; passe?: undefined }
  /** Résolue : le résultat et les lignes de contexte de la défense que son jet a lues (`defenseEnv`), FIGÉES avec lui ;
   *  toute re-dérivation (`rederiveAttack`) et la fenêtre de défense surfacée (`openSurfacedDefense`) les relisent.
   *  LDB 14 l.79, l.184 ; CRB 024 l.31. `passe` : ce qui a admis le jet. */
  | { result: AttackResult; defenseEnv: LignesDeDefense; passe: LaissezPasser }
);
/** L'attaque dont le jet est tombé. */
export type AttaqueJetee = PendingAttack & { result: AttackResult };
/** Pilonnage INDIRECT EN COURS (« viser une case », AA 10 l.169/171) : une pièce indirecte SERVIE attend le
 *  POINT D'IMPACT au sol — placeur de zone PARTAGÉ (`placingZoneOf` source 'siege', même gabarit que les
 *  sorts de zone). Le clic-case → `poserLePointDImpact` ouvre la modale de tir (`pendingAttack` siège). */
export interface PendingSiegeAim {
  gunnerId: string;
  /** uid de l'arme de la pièce servie (canon ÉPINGLÉ) — re-dérivée par `firedWeapon` à la résolution. */
  weaponUid: string;
  /** Rayon de l'aire (Explosion/Tir de zone) en CASES — gabarit du placeur (`blastRadiusTiles`). */
  radius: number;
  /** Portée chiffrée (cases) du placeur depuis le servant — `null` = pas de cap dur (la bande de portée du
   *  Test de tir gère l'éloignement) ; le point se pose hors de vue comme en vue (`placedZoneValidAt`). */
  rangeTiles: number | null;
}
/** Les zones du Sort `spellId` que son lanceur `casterId` déplace attendent leur case (op `deplacerLaZone`) ; `zoneId` : la seule de
 *  celles qu'il vient de poser qui attend la sienne. LDB 47 l.160 ; LDB 48 l.100 */
export interface PendingZoneADeplacer { casterId: string; spellId: string; zoneId?: string }
/** Balayage en attente (Frappe Mortelle d'un HÉROS plus grand, LDB 14 l.9 / 85 l.299) : après une
 *  touche de mêlée, le joueur enchaîne sur d'autres adversaires adjacents (jusqu'à BCC), via le flux
 *  `pendingAttack` standard. `count` = enchaînements déjà résolus ; `hitIds` = cibles déjà frappées ce balayage. */
export interface PendingCleave {
  attackerId: string;
  hitIds: string[];
  count: number;
  /** Mode Frappe Mortelle (option, hors Taille) : la poursuite EXIGE de tuer chaque cible
   *  (LDB 14 l.9). Absent/false = balayage de Taille (enchaîne sur une simple touche, LDB 85 l.362). */
  fm?: boolean;
  /** La restitution du coup qui a ouvert la chaîne (`SuiteDeCoup.restitution`, LDB 85 l.43,
   *  LDB 21 l.33) : versée dans la suite de chaque maillon, jouée à la fermeture de la chaîne. */
  restitution?: SuiteDeCoup['restitution'];
}
/** Sélection de la 2ᵉ cible du Maniement de deux armes, calquée sur PendingCleave (renoncer :
 *  `fenetreFermer('secondeFrappe')`) ; `jet` = le jet d'attaquant de la 2ᵉ frappe, tranché à l'ouverture.
 *  LDB 10 l.767-773 */
export interface PendingDualStrike {
  attackerId: string;
  offWeaponUid: string;
  jet: number;
}
/** L'issue d'un Test opposé pour celui qui le mène : il l'emporte, le perd, ou statu quo. */
export type IssueOpposee = 'reussite' | 'echec' | 'egalite';

/** L'issue `r` d'un Test opposé, que son initiateur mène, pour l'un de ses deux auteurs. */
export const issueDOppose = (r: IssueOpposee, auteur: 'initiateur' | 'adverse'): IssueDOppose =>
  (r === 'egalite' ? 'egalite' : (r === 'reussite') === (auteur === 'initiateur') ? 'gagne' : 'perdu');
