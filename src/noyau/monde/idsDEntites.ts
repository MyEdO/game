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

/** Les champs d'un document de scène qui renvoient à une entité par son id : membre de rencontre et sa monture, place
 *  assise, interlocuteur, marchand, soigneur, lanceur et cible, servants d'un poste. */
const RENVOIS_D_ENTITE = new Set(['entityId', 'ridesEntityId', 'speakerId', 'casterId', 'targetId', 'crewIds']);

const renvoye = (v: unknown, ids: ReadonlyMap<string, string>): unknown =>
  typeof v === 'string' ? ids.get(v) ?? v : Array.isArray(v) ? v.map((x) => renvoye(x, ids)) : v;

function renommerLesRenvois(v: unknown, ids: ReadonlyMap<string, string>): unknown {
  if (Array.isArray(v)) return v.map((x) => renommerLesRenvois(x, ids));
  if (v === null || typeof v !== 'object') return v;
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, RENVOIS_D_ENTITE.has(k) ? renvoye(x, ids) : renommerLesRenvois(x, ids)]));
}

/** `scene` où chaque personnage prend un id neuf, dérivé du sien, qu'aucune entité de `scene` ni des autres scènes
 *  `autres` ne porte, et chaque renvoi à lui dans la scène le suit. */
export function reidentifierLesPersonnages(scene: Scene, autres: IdsDesAutresScenes): Scene {
  const pris = new Set([...autres, ...scene.entities.map((e) => e.id)]);
  const ids = new Map<string, string>();
  for (const e of scene.entities) {
    if (e.kind !== 'personnage') continue;
    const neuf = nextEntityId(e.id, pris);
    pris.add(neuf);
    ids.set(e.id, neuf);
  }
  const renvoyee = renommerLesRenvois(scene, ids) as Scene;
  return { ...renvoyee, entities: renvoyee.entities.map((e) => (ids.has(e.id) ? { ...e, id: ids.get(e.id)! } : e)) };
}
