/** Les décors que le pont sert : les types posés dont un modèle est servi, leurs poses et leurs saisons. */
import { type Catalogue, type PoseDeDecor, type Scene, posesDesDecors, provenanceDesNavires, seasonLabel } from '../../../src/noyau';
import { SAISONS, type Saison } from '../asset/element';
import { type ModelesDeLAtelier, noeudsCaches, paletteSelon } from './atelier';
import type { EtatDuPont } from './etat';

/**
 * @contrat Corps d'un combattant
 * Un décor de la scène servi par son modèle (#4335), à la place des surfaces du volume qu'il pose.
 */
export interface DecorServi {
  /** l'id de son élément `decor` (`ModelesDeLAtelier.decors`). */
  element: string;
  /** chaque pose de ce décor dans la scène (`posesDesDecors`, section « Monde »), dans l'ordre du volume. */
  poses: PoseDeDecorServie[];
  /**
   * par emplacement de palette, la couleur de la saison du décor
   * (`selon.<saison>.palette` de son manifeste, `paletteSelon`) ; `{}` sans saison.
   */
  palette: Record<string, string>;
  /**
   * les noms des nœuds à cacher (`noeudsCaches`, `atelier.ts`) : pour chaque saison que nomme le
   * `selon` de son manifeste, `sans-<saison>` si c'est la sienne, `avec-<saison>` sinon.
   */
  caches: string[];
}

/**
 * @contrat Corps d'un combattant
 * Une pose d'un décor servi (`PoseDeDecor`, section « Monde »), et le navire qui la porte.
 */
export interface PoseDeDecorServie extends PoseDeDecor {
  /**
   * l'id de l'entité du navire posé par ses ponts qui emporte son entité (`provenanceDesNavires`), absent pour un décor
   * qu'aucun navire n'emporte : elle suit le glissement de sa coque (`MontageDesModeles`).
   */
  navire?: string;
}

/**
 * @contrat Atelier 3D
 * Une saison où montrer un échantillon dont un décor servi change selon la saison (#4335).
 */
export interface SaisonOfferte {
  /** l'id de la saison (`SAISONS`). */
  id: Saison;
  /** son libellé, celui de sa donnée (`seasonLabel`). */
  libelle: string;
}

/** Les modèles indexés ensemble par un appel de `modeles`. */
export interface ModelesServis {
  manifestes: Record<string, unknown>;
  modeles: ModelesDeLAtelier;
  revision: number;
  indisponibles: Set<string>;
}

/** La sélection du pont, par identifiant de type de décor posé. */
export interface SelectionDeDecors {
  index: ModelesServis | null;
  servies: ReadonlySet<string>;
}

const sansDecorsServis: ReadonlySet<string> = new Set();

export const memeSelection = (a: SelectionDeDecors, b: SelectionDeDecors): boolean =>
  a.index === b.index && a.servies.size === b.servies.size && [...a.servies].every((id) => b.servies.has(id));

/** Les types de décor posés que sert l'index courant, lus aussi par le volume et les nappes. */
export const selectionDe = (pont: EtatDuPont, scene: Scene, cat: Catalogue): SelectionDeDecors => {
  const index = pont.modeles;
  if (!index || !Object.keys(index.modeles.decors).length) return { index, servies: sansDecorsServis };
  const servies = new Set<string>();
  for (const { prop } of posesDesDecors(scene, cat)) {
    if (Object.prototype.hasOwnProperty.call(index.modeles.decors, prop) && !index.indisponibles.has(prop)) servies.add(prop);
  }
  return { index, servies };
};

/** Les décors réservés à la prise quand l'hôte sait demander leur recette à nouveau. */
export const decorsDePrise = (pont: EtatDuPont, selection: SelectionDeDecors): ReadonlySet<string> | undefined =>
  pont.secoursDesDecors ? selection.servies : undefined;

/** Par type de décor sélectionné, le modèle et ses poses (`posesDesDecors`), en la saison `saison`
 *  (`null` : aucune, le modèle tel que bâti). */
export const decorsServis = (scene: Scene, { index, servies }: SelectionDeDecors, saison: Saison | null, cat: Catalogue): Record<string, DecorServi> => {
  const servis: Record<string, DecorServi> = Object.create(null);
  if (!index || !servies.size) return servis;
  const { entites } = provenanceDesNavires(scene, cat);
  for (const pose of posesDesDecors(scene, cat)) {
    if (!servies.has(pose.prop)) continue;
    const element = index.modeles.decors[pose.prop];
    const manifeste = index.manifestes[element];
    const navire = pose.entId === undefined ? undefined : entites.get(pose.entId);
    (servis[pose.prop] ??= { element, poses: [], palette: paletteSelon(manifeste, saison), caches: noeudsCaches(manifeste, saison ? [saison] : [], [], {}) }).poses.push(navire ? { ...pose, navire } : pose);
  }
  return servis;
};

/** Chaque saison de `SAISONS`, à son libellé, dès que le `selon` d'un décor de `decors` en nomme une ; aucune sinon. */
export const saisonsOffertes = (decors: Record<string, DecorServi>, index: ModelesServis | null): SaisonOfferte[] =>
  index && Object.values(decors).some(({ element }) => Object.keys((index.manifestes[element] as { selon?: object }).selon ?? {}).length)
    ? SAISONS.map((id) => ({ id, libelle: seasonLabel(id) }))
    : [];
