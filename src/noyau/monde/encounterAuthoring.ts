/**
 * Helper d'AUTHORING de rencontres — PUR. Transforme une liste d'ennemis terse en la forme
 * CANONIQUE du schéma : des `SceneEntity` 'personnage' (qui portent profil/apparence/arme/
 * `combat`) + un `EncounterDef.members` qui les référence. L'expansion se fait à l'AUTHORING (jamais
 * au chargement : une scène est chargée telle qu'elle est écrite), et
 * la VISIBILITÉ (`hidden`) est un choix explicite (défaut : visible — RAW, le groupe voit ses
 * adversaires, quitte à les manquer sur un Test de Perception opposé via `surprise`).
 *
 * Les générateurs de campagne des projets (Node pur) délèguent à `buildScene` (`tsx`, MÊME compilateur) — pas de
 * mirroir JS séparé à maintenir.
 */
import type { Scene, AuMoinsUnPorteurDeFiche, EncounterDef, EncounterMember, SceneEntity, VictoryCondition } from './scene';
import type { EntityAppearance } from '../../engine/authoringAppearance';
import type { FlowDeScene } from '../../data/schemas/defs-scenes/effets';
import type { OptionalDeScene } from '../../data/schemas/defs-scenes/scene';
import type { AuthoredShipPoste, NavalTraitRef } from '../../engine/types';
import type { SkillRefDesignee } from '../../data';
import type { Dir8 } from '../../geometry/dir8';

/** Un ennemi authoré NOMME sa fiche (`AuMoinsUnPorteurDeFiche`, #1882) : son corps (`creature`, `vehicule`, `engin`),
 *  `statblock`, `presetId` (`narratif.presetsPnj`, #671) ou `heros` (#5704), recopiés tels quels sur la `SceneEntity`, avec
 *  son parcours de carrière (`ParcoursDeCarriere`) s'il en a un et ses mutations choisies. */
export type AuthoredEnemy = AuMoinsUnPorteurDeFiche & Pick<SceneEntity, 'carrieres' | 'talentsDeCarriere' | 'competencesDeCarriere' | 'dotationsDeCarriere' | 'mutations'> & {
  pos: { x: number; y: number };
  /** Étage. */
  z?: SceneEntity['z'];
  appearance?: EntityAppearance;
  inventaire?: SceneEntity['inventaire'];
  objetsLibres?: SceneEntity['objetsLibres'];
  facing?: Dir8;
  label?: string;
  /** Faction de l'entité (`SceneEntity.faction`). */
  faction?: SceneEntity['faction'];
  anim?: SceneEntity['anim'];
  /** Camp où il se bat (défaut `ennemis`). */
  camp?: EncounterMember['camp'];
  navireDeCampagne?: boolean;
  /** PNJ allié piloté par l'IA (avec `camp: 'groupe'`) : agit seul, le joueur ne le micro-gère pas. */
  ai?: boolean;
  /** Monture rideable. */
  mount?: boolean;
  /** Index (dans `enemies`) de la monture chevauchée au spawn. */
  rides?: number;
  /** Cf. `EncounterMember.ops`. */
  ops?: EncounterMember['ops'];
  optionals?: OptionalDeScene[];
  spells?: string[];
  randomChars?: boolean;
  graineDuTirage?: number;
  /** Compétences d'AUTEUR ajoutées (réfs `SkillRefDesignee`) — fusionnées au spawn (servant de pièce : Projectiles
   *  du Groupe de son engin, AA 78 l.9-13). */
  skills?: SkillRefDesignee[];
  /** Talents d'AUTEUR posés par-dessus ceux du profil (LDB 10 l.9). MyEdO/game#5815 */
  talents?: NonNullable<SceneEntity['combat']>['talents'];
  /** Augmentations d'AUTEUR de Caractéristiques (LDB 06 l.147). MyEdO/game#5815 */
  charAdvances?: NonNullable<SceneEntity['combat']>['charAdvances'];
  /** Gabarits de créature appliqués (`SceneEntity.combat.gabarits`). DSLF 113 l.36 */
  gabarits?: NonNullable<SceneEntity['combat']>['gabarits'];
  /** La station tenue à bord (`SceneEntity.station`). */
  station?: SceneEntity['station'];
  altitude?: SceneEntity['altitude'];
  /** Coque/navire (`vehicule`) : l'ÉQUIPAGE exposé (MDG 71-77).
   *  Les ids des ennemis de la rencontre sont déterministes : `enemy-<idRencontre>-<index>`. */
  equipage?: SceneEntity['equipage'];
  /** Coque/navire : pièces d'artillerie MONTÉES (postes, MDG 54-70). Chaque poste désigne ses
   *  `servants` (ids déterministes `enemy-<idRencontre>-<index>`) ; `applyShipPostes` sert le poste au chef. */
  postes?: AuthoredShipPoste[];
  /** Coque/navire : Améliorations d'INSTANCE (MDG 56, réfs par id ex. `{ id: 'blindage-fer' }`) — posées
   *  sur le Combattant au spawn (Blindage → PA de coque, Lissage → M…). */
  upgrades?: NavalTraitRef[];
  /** Surcharge la visibilité de la rencontre pour CET ennemi. */
  hidden?: boolean;
};

export interface AuthoredEncounter {
  id: string;
  enemies: AuthoredEnemy[];
  /** Camp pris en embuscade (Test de Surprise opposé, LDB 13). */
  surprise?: EncounterDef['surprise'];
  onVictory?: FlowDeScene;
  /** Cf. `EncounterDef.onDefeat`. */
  onDefeat?: FlowDeScene;
  /** Cf. `EncounterDef.rixe`. */
  rixe?: true;
  /** Cf. `EncounterDef.auRound`. */
  auRound?: EncounterDef['auRound'];
  /** Invisibles en exploration jusqu'au combat (embuscade visuelle). Défaut : false (visibles). */
  hidden?: boolean;
  /** Avantage initial — Manœuvrabilité (AA 84 l.51-63), cf. `EncounterDef.maneuverability`. */
  maneuverability?: EncounterDef['maneuverability'];
  /** Avantage initial — Menace (AA 84 l.51-63), cf. `EncounterDef.threat`. */
  threat?: EncounterDef['threat'];
  /** Avantage initial — Terrain (AA 84 l.51-63), cf. `EncounterDef.terrain`. */
  terrain?: EncounterDef['terrain'];
  /** Objectif de victoire (#197), cf. `EncounterDef.victoryCondition`. Absent = `allEnemiesDead`. */
  victoryCondition?: VictoryCondition;
  /** Cf. `EncounterDef.siege`. */
  siege?: EncounterDef['siege'];
  /** Camp adverse que le lancement nomme, cf. `EncounterDef.adversaire`. */
  adversaire?: EncounterDef['adversaire'];
  /** Cf. `EncounterDef.butinDesVaincus`. */
  butinDesVaincus?: true;
}

export interface BuiltEncounter {
  /** Entités à fusionner dans `scene.entities`. */
  entities: SceneEntity[];
  /** Rencontre à fusionner dans `scene.encounters`. */
  encounter: EncounterDef;
}

/** Les champs qu'un ennemi authoré partage avec son entité, recopiés tels quels. MyEdO/game#5786 */
export const CHAMPS_DE_L_ENTITE = [
  'z', 'creature', 'vehicule', 'engin', 'statblock', 'presetId', 'heros', 'equipage', 'station', 'altitude', 'postes', 'upgrades', 'appearance', 'inventaire', 'objetsLibres',
  'facing', 'label', 'faction', 'anim', 'carrieres', 'talentsDeCarriere', 'competencesDeCarriere', 'dotationsDeCarriere', 'mutations',
] as const satisfies readonly (keyof AuthoredEnemy & keyof SceneEntity)[];

/** Les champs qu'un ennemi authoré range sous le rôle de combat de son entité (`SceneEntity.combat`), chacun vers sa
 *  clé. MyEdO/game#5786 */
export const CHAMPS_DU_COMBAT = {
  hidden: 'hiddenUntilCombat', optionals: 'optionals', spells: 'spells', randomChars: 'randomChars', graineDuTirage: 'graineDuTirage', skills: 'skills', talents: 'talents',
  charAdvances: 'charAdvances', gabarits: 'gabarits',
} as const satisfies { [K in keyof AuthoredEnemy]?: keyof NonNullable<SceneEntity['combat']> };

/** Un ennemi authoré sans sa position, variante par variante de `AuMoinsUnPorteurDeFiche`. */
export type EnnemiSansPosition = AuthoredEnemy extends infer E ? (E extends unknown ? Omit<E, 'pos'> : never) : never;

/** Une valeur d'auteur posée : ni absente, ni un drapeau à `false` (absent vaut `false`). */
const posee = (v: unknown): boolean => v !== undefined && v !== false;

/** Les paires `[de, vers]` de `paires` dont `source[de]` est posée, recopiées en `vers`. */
function recopier(source: object, paires: readonly (readonly [string, string])[]): Record<string, unknown> {
  const s = source as Record<string, unknown>;
  return Object.fromEntries(paires.filter(([de]) => posee(s[de])).map(([de, vers]) => [vers, s[de]]));
}

const PAIRES_DE_L_ENTITE = CHAMPS_DE_L_ENTITE.map((c) => [c, c] as const);
const PAIRES_DU_COMBAT = Object.entries(CHAMPS_DU_COMBAT);

/** L'id de l'entité, donc du combattant, de l'ennemi de rang `i` de la rencontre `rencontre`. */
export const idDeLEnnemi = (rencontre: string, i: number): string => `enemy-${rencontre}-${i}`;

/** Expanse une rencontre terse en `{ entities, encounter(members) }`. PUR. */
export function buildEncounter(a: AuthoredEncounter): BuiltEncounter {
  const ids = a.enemies.map((_, i) => idDeLEnnemi(a.id, i));
  const entities: SceneEntity[] = a.enemies.map((e, i) => {
    const ent = { id: ids[i], kind: 'personnage', pos: { ...e.pos }, ...recopier(e, PAIRES_DE_L_ENTITE) } as SceneEntity;
    const combat = recopier({ ...e, hidden: e.hidden ?? a.hidden }, PAIRES_DU_COMBAT);
    if (Object.keys(combat).length) ent.combat = combat as SceneEntity['combat'];
    return ent;
  });
  const members: EncounterMember[] = a.enemies.map((e, i) => {
    const m: EncounterMember = { entityId: { id: ids[i] } };
    if (e.camp) m.camp = e.camp;
    if (e.navireDeCampagne) m.navireDeCampagne = true;
    if (e.ai) m.ai = e.ai;
    if (e.mount) m.mount = e.mount;
    if (e.rides != null && ids[e.rides]) m.ridesEntityId = { id: ids[e.rides] };
    if (e.ops) m.ops = e.ops;
    return m;
  });
  const encounter: EncounterDef = { id: a.id, members };
  if (a.surprise) encounter.surprise = a.surprise;
  if (a.onVictory) encounter.onVictory = a.onVictory;
  if (a.onDefeat) encounter.onDefeat = a.onDefeat;
  if (a.rixe) encounter.rixe = true;
  if (a.auRound) encounter.auRound = a.auRound;
  if (a.maneuverability) encounter.maneuverability = a.maneuverability;
  if (a.threat) encounter.threat = a.threat;
  if (a.terrain) encounter.terrain = a.terrain;
  if (a.victoryCondition) encounter.victoryCondition = a.victoryCondition;
  if (a.siege) encounter.siege = a.siege;
  if (a.adversaire) encounter.adversaire = a.adversaire;
  if (a.butinDesVaincus) encounter.butinDesVaincus = true;
  return { entities, encounter };
}

/** Sucre : plusieurs rencontres → toutes les entités + toutes les rencontres, prêtes à étaler
 *  dans `scene({ entities: [...props, ...enc.entities], encounters: enc.encounters })`. PUR. */
export function buildEncounters(list: AuthoredEncounter[]): { entities: SceneEntity[]; encounters: EncounterDef[] } {
  const built = list.map(buildEncounter);
  return { entities: built.flatMap((b) => b.entities), encounters: built.map((b) => b.encounter) };
}

/** La scène `scene` augmentée des rencontres authored (terse) `list` : chaque liste d'ennemis expansée en entités
 *  'personnage' + `members` canoniques, ajoutées aux entités de la scène, et ses rencontres posées. PURE. */
export function avecRencontres(scene: Scene, list: AuthoredEncounter[]): Scene {
  const built = buildEncounters(list);
  return { ...scene, entities: [...scene.entities, ...built.entities], encounters: built.encounters };
}
