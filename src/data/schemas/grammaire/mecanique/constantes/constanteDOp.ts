import type { DeclarationsDOps } from '../declarationsRecursives';

/** Ce qu'une op fait à qui la subit. `neutre` : ni un mal ni un bien par elle-même, ou selon ce qu'elle porte ;
 *  `calculee` : lue sur l'op (`POLARITES_CALCULEES`, `engine/polariteDesOps.ts`). */
export type Polarite = 'degats' | 'benefique' | 'hostile' | 'neutre';

/** Les familles d'ops du MONDE, inertes dans `applyOps` et jouées par `jouerLesOpsDuMonde` (`noyau/opsDuMonde.ts`). */
type FamilleDuMonde =
  /** Jouées sur chaque héros visé. */
  | 'heros' | 'intermede' | 'entreprise' | 'justice' | 'contacts' | 'ambitions' | 'bete' | 'trajetDesHeros'
  /** D'intermède, jouées une fois au dénouement des Événements. LDB 22 l.36, l.52, l.87 */
  | 'denouement'
  /** D'intermède, posées sur l'Entreprise du héros visé (`Entreprise.periode`). ADE3 09 l.115, l.135 */
  | 'periodeDeLEntreprise'
  /** Jouée par `applyOps` sur l'objet en jeu, à défaut par l'intermède. VDM 33 l.262 ; LSS 41 l.113 */
  | 'reparation'
  /** Jouées une fois pour le groupe : rejouées par héros, elles le seraient N fois. #5676 */
  | 'groupe' | 'tenue' | 'lieux' | 'activitesDuGroupe' | 'trajetDuGroupe';

/** Les familles d'ops du NAVIRE, résolues sur la seule cible `navire` d'une feuille de scène (`noyau/navireOps.ts`). #5663 */
type FamilleDuNavire = 'navire' | 'critiqueDeCoque';

/** Les familles d'ops d'un combattant que `applyOps` laisse à un seul site, ou à un seul genre de porteur. #5676 #5698 */
type FamilleDuCombattant =
  /** Marqueurs des Flows que le combat construit (`runCombatFlow`), jamais d'auteur. */
  | 'marqueur'
  /** Jouées par un crochet du walker de combat (`applyLeafOps`, `ctxRepris`, `noyau/effets/ops.ts`). #7465 #7491 */
  | 'walker'
  /** Du walker de combat, par son seul crochet : `applyOps` ne les joue pas. */
  | 'walkerSeul'
  /** Jouées par `runCombatFlow` sur un véhicule (`noyau/conduiteDeCoque.ts`). */
  | 'conduite'
  /** Sur la cible `navire`, le temps qu'il fait au navire ; ailleurs, le ciel du lieu (`OpsCtx.onMeteo`). MDG 79 l.73 ; TOS 28 l.164 */
  | 'meteo'
  /** Jouée une fois, sur la cible unique de la feuille de scène qui la porte. #5663 */
  | 'attaqueSubie'
  /** Programmée par `applyLeafOps` au premier niveau d'une feuille. */
  | 'differee'
  /** Posée à sa durée par `crochetDeZone`, ou par le sort qui la porte (`placeSpellZone`). */
  | 'zone'
  /** Jouée par `resolveFreeAttacks`, ou par le plafond des attaques d'Arme gratuites. */
  | 'attaqueGratuite'
  /** Tirée par `crochetDeLOups`, sur le jet manqué de l'auteur. HEPG 30 l.17 */
  | 'oups'
  /** Jouée par `crochetDePoussee` sur la grille du combat ou de la scène. */
  | 'poussee'
  /** Mise en file par `crochetDeTeleportation`. */
  | 'teleportation'
  /** Le rebond d'un Projectile magique, déclaré par `applyCast` sur sa touche. */
  | 'rebond'
  /** Jouées par `applyOps` sur l'objet que vise un sort (`SpellData.cibleObjet`). */
  | 'alteration'
  /** Passifs que rien ne pose : une source les porte, leur collecteur les lit (colonne « Résolveurs » de
   *  `docs/vocabulaire-mecanique.md`). */
  | 'lue';

/** Qui joue une op, quand ce n'est pas `applyOps` seul. */
export type FamilleDOp = FamilleDuMonde | FamilleDuNavire | FamilleDuCombattant;

/** Ce qu'une op dit d'elle sans être jouée. Celle du navire ou du monde, que rien ne joue sur un combattant, n'a ni polarité
 *  ni mesure. */
export type ConstanteDOp = { /** Libellé court, texte seul. */ readonly libelle: string } & (
  | { readonly famille: FamilleDuMonde | FamilleDuNavire }
  | {
    readonly famille?: FamilleDuCombattant;
    readonly polarite: Polarite | 'calculee';
    /** Ce que l'IA lit de l'op : la `fiche` du sujet montre l'effet ; `horsCombat`, aucun effet pendant un combat ; `calculee`,
     *  sa mesure est une fonction (`MESURES_CALCULEES`, `noyau/monde/mesureDesOps.ts`). */
    readonly mesure: 'fiche' | 'horsCombat' | 'calculee';
    /** Forge un objet ou une arme d'uid neuf (`OpsCtx.idNeuf`), ou en détache un de son lot. #5101 */
    readonly forge?: true;
  }
);

/** Les constantes des ops qu'un module de charges déclare. */
export type ConstantesDOps = { readonly [K in keyof DeclarationsDOps]?: ConstanteDOp };
