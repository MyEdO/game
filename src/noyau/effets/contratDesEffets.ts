import type { IconId } from '../../data/schemas/icons';
import type { Catalogue, EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import type { Effect } from '../../data/schemas/defs-scenes/effets';
import type { Jeu } from '../etat';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import type { Combatant } from '../../engine/types';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import type { EffectEnv } from './environnement';

/** Contexte de validation des réfs d'un effet (id-sets de la scène/projet + bornes de la carte). Fourni
 *  par `validateScene` ; `refs` produit des avertissements génériques (sans scope/refId — re-décorés par
 *  l'appelant), ce qui co-localise la validation d'un effet AVEC son application (fin du switch parallèle). */
export interface EffectRefCtx {
  catalogue?: Catalogue;
  sceneIds: ReadonlySet<string>;
  /** Les personnages de la scène (`PERSONNAGES_DE_LA_SCENE`). */
  entityIds: ReadonlySet<string>;
  /** LA FICHE derrière une entité `personnage`, par la MÊME projection que le runtime (`sceneNpc`) —
   *  un handler peut ainsi exiger une COMPÉTENCE du PNJ désigné, pas seulement son existence. Fourni
   *  comme `within` : une fonction du contexte, jamais un canal parallèle vers la scène. */
  npcSheet(id: string): Combatant | undefined;
  within(x: number, y: number): boolean;
  /** Le groupe peut-il être posé en (x,y), étage `z` — `groupePosable` de la scène, comme `within`. Lue sur une case `within`. */
  walkable(x: number, y: number, z: number): boolean;
}
export interface EffectRefIssue {
  level: 'error' | 'warn';
  message: string;
}

/**
 * Un effet = UN handler portant TOUTES ses facettes (fin des Records parallèles `EFFECT_LABEL`/
 * `EFFECT_ICON`/`EFFECT_GROUPS`/`newEffect` + du switch `checkEffect`) : son APPLICATION (`apply`), ses
 * métadonnées d'auteur (`label`/`icon`/`group` pour le picker de l'éditeur), sa FABRIQUE par défaut
 * (`make`), sa VALIDATION de réfs (`refs`) et son REFUS D'OUVERTURE (`refusDOuverture`). Le RENDU des champs
 * (`EffectFields`) et le `summary` restent dans l'UI (`EffectList`) car ils dépendent de React / `opSummary` (sib. éditeur) : l'inverser
 * tirerait l'UI dans le moteur (cycle). `T` = la variante d'Effet narrowée (apply/make typés sur elle).
 */
export interface EffectHandler<T extends Effect = Effect> {
  /** Groupe d'intention d'auteur. */
  group: string;
  /** Libellé long (picker) et icône (rangée repliée). */
  label: string;
  icon: IconId;
  /** Effet par défaut posé quand l'auteur ajoute ce type. */
  make(cat: Catalogue): T;
  /** Conséquence appliquée par `applyEffects`/`runFlow`. Un effet qui ouvre un porteur de suite (dé à la porte,
   *  geste joueur) n'en dit rien : `applyEffects` le lit à l'état (`comptePorteursDeSuite`) et lui confie le reste. */
  apply(e: T, env: EffectEnv): void;
  /** Réfs cassées / valeurs invalides. Absent = rien à valider. */
  refs?(e: T, ctx: EffectRefCtx): EffectRefIssue[];
  /** La raison pour laquelle cet effet ne s'ouvrirait pas sur l'état `s`, porté par le héros `porteurId`
   *  (`EffectEnv.porteurId`), `null` s'il s'ouvre : le verdict que son application lit aussi, et que l'offre d'un Flow lit
   *  avant de le jouer (`refusDOuvrirLeFlow`) ; qui l'affiche la rédige (`humanizeRefus`). `sansRefus` : l'effet s'ouvre
   *  toujours, ou n'ouvre rien. PUR. */
  refusDOuverture(e: T, s: Jeu & Partial<CatalogueDeLaPartie>, porteurId?: string): RaisonDuRefus | null;
  /** Refusé, il refuse le Flow entier dont il est une étape (`refusDOuvrirLeFlow`) : ce que le Flow raconte tient à lui. */
  tientLeFlow?: true;
  /** Il ne se joue que hors d'un combat, et la victoire le garde pour sa sortie (`finishVictory`), ou qu'en combat ; `validateScene` le
   *  refuse aux Flows de l'autre moment. MyEdO/game#5211 ; MyEdO/game#5275 */
  moment?: 'horsDuCombat' | 'enCombat';
  /** Les dialogues de la scène que cet effet OUVRE — `validateScene` avertit d'un dialogue qu'aucun
   *  ouvreur ne cite. Absent = l'effet n'en ouvre aucun. */
  ouvreDialogues?(e: T): readonly string[];
}

export type SpellData = EntreeDuDataset<'spells'>;
export type WaterExposureMode = Extract<Effect, { type: 'waterExposure' }>['mode'];
