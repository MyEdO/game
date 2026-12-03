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
import type { ThreatTier } from '../../engine/advantagePool';

/** Un ennemi authoré NOMME sa fiche (`AuMoinsUnPorteurDeFiche`, #1882) : son corps (`creature`, `vehicule`, `engin`),
 *  `statblock`, `presetId` (`narratif.presetsPnj`, #671) ou `heros` (#5704), recopiés tels quels sur la `SceneEntity`, avec
 *  son parcours de carrière (`ParcoursDeCarriere`) s'il en a un et ses mutations choisies. */
export type AuthoredEnemy = AuMoinsUnPorteurDeFiche & Pick<SceneEntity, 'carrieres' | 'talentsDeCarriere' | 'competencesDeCarriere' | 'dotationsDeCarriere' | 'mutations'> & {
  pos: { x: number; y: number };
  appearance?: EntityAppearance;
  inventaire?: SceneEntity['inventaire'];
  facing?: Dir8;
  label?: string;
  anim?: SceneEntity['anim'];
  /** Camp au spawn (défaut 'ennemi'). */
  side?: 'ennemi' | 'allie';
  navireDeCampagne?: boolean;
  /** PNJ allié piloté par l'IA (avec `side:'allie'`) : agit seul, le joueur ne le micro-gère pas. */
  ai?: boolean;
  /** Monture rideable. */
  mount?: boolean;
  /** Index (dans `enemies`) de la monture chevauchée au spawn. */
  rides?: number;
  optionals?: OptionalDeScene[];
  spells?: string[];
  randomChars?: boolean;
  /** Compétences d'AUTEUR ajoutées (réfs `SkillRefDesignee`) — fusionnées au spawn (servant de pièce : Projectiles
   *  du Groupe de son engin, AA 10 l.142-146). */
  skills?: SkillRefDesignee[];
  /** Coque/navire (`vehicule`) : `id`s d'entités d'ÉQUIPAGE exposées (MDG 14).
   *  Les ids des ennemis de la rencontre sont déterministes : `enemy-<idRencontre>-<index>`. */
  crewIds?: string[];
  /** Coque/navire : pièces d'artillerie MONTÉES (postes, MDG 12-13). Chaque poste réfère son équipage par
   *  `crewIds` (ids déterministes `enemy-<idRencontre>-<index>`) ; `applyShipPostes` sert le poste au chef. */
  postes?: AuthoredShipPoste[];
  /** Coque/navire : Améliorations d'INSTANCE (MDG 12, réfs par id ex. `{ id: 'blindage-fer' }`) — posées
   *  sur le Combattant au spawn (Blindage → PA de coque, Lissage → M…). */
  upgrades?: NavalTraitRef[];
  /** Surcharge la visibilité de la rencontre pour CET ennemi. */
  hidden?: boolean;
};

export interface AuthoredEncounter {
  id: string;
  enemies: AuthoredEnemy[];
  /** Camp pris en embuscade (Test de Surprise opposé, LDB 13). */
  surprise?: 'groupe' | 'ennemis';
  onVictory?: FlowDeScene;
  /** Invisibles en exploration jusqu'au combat (embuscade visuelle). Défaut : false (visibles). */
  hidden?: boolean;
  /** Avantage initial — Manœuvrabilité (AA 11 l.53-65), cf. `EncounterDef.maneuverability`. */
  maneuverability?: 'groupe' | 'ennemis';
  /** Avantage initial — Menace (AA 11 l.53-65), cf. `EncounterDef.threat`. */
  threat?: { camp: 'groupe' | 'ennemis'; tier: ThreatTier };
  /** Avantage initial — Terrain (AA 11 l.53-65), cf. `EncounterDef.terrain`. */
  terrain?: { camp: 'groupe' | 'ennemis'; heavy?: boolean };
  /** Objectif de victoire (#197), cf. `EncounterDef.victoryCondition`. Absent = `allEnemiesDead`. */
  victoryCondition?: VictoryCondition;
  /** Rencontre de SIÈGE, cf. `EncounterDef.siege`. Absent = false (l'IA ne cible aucune structure). */
  siege?: boolean;
  /** Camp adverse tenu par une compagnie de héros, cf. `EncounterDef.adversaire`. */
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

/** Expanse une rencontre terse en `{ entities, encounter(members) }`. PUR. */
export function buildEncounter(a: AuthoredEncounter): BuiltEncounter {
  const ids = a.enemies.map((_, i) => `enemy-${a.id}-${i}`);
  const entities: SceneEntity[] = a.enemies.map((e, i) => {
    const ent: SceneEntity = {
      id: ids[i], kind: 'personnage', pos: { ...e.pos },
      ...(e.creature ? { creature: e.creature } : {}),
      ...(e.vehicule ? { vehicule: e.vehicule } : {}),
      ...(e.engin ? { engin: e.engin } : {}),
      ...(e.statblock ? { statblock: e.statblock } : {}),
      ...(e.presetId !== undefined ? { presetId: e.presetId } : {}),
      ...(e.heros ? { heros: e.heros } : {}),
    };
    if (e.crewIds) ent.crewIds = e.crewIds;
    if (e.postes) ent.postes = e.postes;
    if (e.upgrades) ent.upgrades = e.upgrades;
    if (e.appearance) ent.appearance = e.appearance;
    if (e.inventaire) ent.inventaire = e.inventaire;
    if (e.facing) ent.facing = e.facing;
    if (e.label) ent.label = e.label;
    if (e.anim) ent.anim = e.anim;
    if (e.carrieres) ent.carrieres = e.carrieres;
    if (e.talentsDeCarriere) ent.talentsDeCarriere = e.talentsDeCarriere;
    if (e.competencesDeCarriere) ent.competencesDeCarriere = e.competencesDeCarriere;
    if (e.dotationsDeCarriere) ent.dotationsDeCarriere = e.dotationsDeCarriere;
    if (e.mutations) ent.mutations = e.mutations;
    const hidden = e.hidden ?? a.hidden ?? false;
    const combat: NonNullable<SceneEntity['combat']> = {};
    if (hidden) combat.hiddenUntilCombat = true;
    if (e.optionals) combat.optionals = e.optionals;
    if (e.spells) combat.spells = e.spells;
    if (e.randomChars) combat.randomChars = e.randomChars;
    if (e.skills) combat.skills = e.skills;
    if (Object.keys(combat).length) ent.combat = combat;
    return ent;
  });
  const members: EncounterMember[] = a.enemies.map((e, i) => {
    const m: EncounterMember = { entityId: { id: ids[i] } };
    if (e.side) m.side = e.side;
    if (e.navireDeCampagne) m.navireDeCampagne = true;
    if (e.ai) m.ai = e.ai;
    if (e.mount) m.mount = e.mount;
    if (e.rides != null && ids[e.rides]) m.ridesEntityId = { id: ids[e.rides] };
    return m;
  });
  const encounter: EncounterDef = { id: a.id, members };
  if (a.surprise) encounter.surprise = a.surprise;
  if (a.onVictory) encounter.onVictory = a.onVictory;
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
