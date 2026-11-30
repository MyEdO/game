/**
 * LES IDS D'ENTITÉ D'UN PROJET DE SCÈNES (#5350) : un personnage s'identifie par son id dans toute la campagne
 * (`projetSchema`), où ses fiches gardées et l'acteur en jeu qu'il devient se lisent. Un id d'entité neuf de l'éditeur
 * ne reprend donc aucun id des AUTRES scènes du projet, que seul `idsDesAutresScenes` résout, ni de la scène qu'il
 * écrit.
 */
import type { Scene } from './scene';
import type { ProjectScenes } from '../sceneEdit';
import { nextEntityId } from '../../lib/entityId';

declare const marqueDesAutresScenes: unique symbol;

/** Les ids d'entité des scènes du projet autres que la scène écrite : seuls `idsDesAutresScenes` et `HORS_PROJET` le
 *  produisent. */
export type IdsDesAutresScenes = ReadonlySet<string> & { readonly [marqueDesAutresScenes]: true };

/** Les ids d'entité des scènes du projet `p` autres que sa scène éditée. */
export function idsDesAutresScenes(p: ProjectScenes): IdsDesAutresScenes {
  return new Set([...p.avant, ...p.apres].flatMap((sc) => sc.entities.map((e) => e.id))) as unknown as IdsDesAutresScenes;
}

/** Aucune autre scène : une scène compilée seule (`buildScene`, échantillon de rendu), que l'assemblage de son projet
 *  juge (`projetSchema`). */
export const HORS_PROJET = new Set<string>() as unknown as IdsDesAutresScenes;

/** Un id d'entité neuf du `kind`, qu'aucune entité de `scene` ni des autres scènes `autres` ne porte (`nextEntityId`). */
export function idDEntiteNeuf(kind: string, scene: Scene, autres: IdsDesAutresScenes): string {
  return nextEntityId(kind, [...autres, ...scene.entities.map((e) => e.id)]);
}
