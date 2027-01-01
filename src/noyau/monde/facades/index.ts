/**
 * LES FAÇADES AUTHORÉES : le catalogue des apparences de façade (`defs/`), l'index des arêtes qu'une section de façade
 * de la scène porte (`facadeEdges`), et l'apparence de structure (`structureAppearance.json`) de chaque arête de mur
 * qui s'en déduit (`apparenceDArete`), que lisent le rendu web et les arêtes de l'immersion.
 */
import type { FacadeFeature, FacadeSection, Scene, WallSeg } from '../scene';
import { memoByRef } from '../sceneMemo';
import { facade as aubergeRelaisImperiale } from './defs/auberge-relais-imperiale';
import { facade as forge } from './defs/forge';
import { facade as chapelle } from './defs/chapelle';

export interface FacadeFeatureViz {
  prop: string;
  /** SURFACE dont `liftM` compte le décalage. `'sol'` (défaut) = la surface de la case porteuse.
   *  `'toit'` = la COUVERTURE à l'aplomb de l'ancre, lue sur le champ des nappes
   *  (`resolveNappes`/`fieldHeightAt`, source unique des hauteurs de toit) : un `liftM` négatif
   *  ENCASTRE alors le décor dans la couverture qu'il perce. Aucune nappe ne couvre l'ancre ⇒ repli
   *  DÉCLARÉ sur le sol, sans décalage — un décalage relatif à une couverture ne se lit pas sans elle.
   *  `'faite'` = le SOMMET du pignon que l'arête borde (`sommetDuPignon`), qui donne l'ancre et la hauteur :
   *  l'`offset` de la feature ne compte pas, et une arête qui ne borde aucun pignon ne pose rien. */
  base?: 'sol' | 'toit' | 'faite';
  liftM?: number;
  scale?: number;
}

export interface FacadeAppearanceDef {
  id: string;
  wallAppearance: string;
  /** L'apparence de structure des pignons de comble que bordent ses arêtes (`closureAppearance`), quelle que soit celle
   *  de leurs murs ; absente, un pignon prend celle de son mur. */
  pignon?: string;
}

const DEFINITIONS: readonly FacadeAppearanceDef[] = [aubergeRelaisImperiale, forge, chapelle];
const BY_ID: ReadonlyMap<string, FacadeAppearanceDef> = new Map(
  DEFINITIONS.map((definition) => [definition.id, definition]),
);

/** ids posables au clic (picker de `FacadeSection.appearance`, éditeur — #841 FU-C) : pas de `label`
 *  propre à ce catalogue (id technique de préset), affiché tel quel. */
export const FACADE_APPEARANCE_IDS: readonly string[] = DEFINITIONS.map((definition) => definition.id);

export function facadeAppearance(id?: string): FacadeAppearanceDef | undefined {
  return id ? BY_ID.get(id) : undefined;
}

/** La vignette de chaque sorte d'ornement, sur toute façade : son décor par défaut, sa surface, sa hauteur. */
export const VIGNETTES_D_ORNEMENT: Readonly<Record<FacadeFeature['kind'], FacadeFeatureViz>> = {
  sign: { prop: 'enseigne', liftM: 2.2 },
  belfry: { prop: 'clocheton', base: 'toit', liftM: -0.15 },
  faitage: { prop: 'epi-de-faite', base: 'faite', liftM: 0 },
};

/** Clé d'ARÊTE (`x,y,side,z`) — SOURCE UNIQUE de l'indexation des murs et des façades authorées. */
export const edgeKey = (edge: Pick<WallSeg, 'x' | 'y' | 'side'> & { z?: number }): string =>
  `${edge.x},${edge.y},${edge.side},${edge.z ?? 0}`;

/** Le pan de façade qui porte une arête : son apparence, les pièces qu'il révèle. */
export type FacadeEdge = Pick<FacadeSection, 'appearance' | 'roomZoneIds'>;

/** Panneaux de FAÇADE authorés, indexés par arête. Mémoïsé PAR SCÈNE : `wallGeometry`, les joints de
 *  nappes et les fermetures de comble le lisent tous, une seule dérivation. */
export const facadeEdges = memoByRef((scene: Pick<Scene, 'architecture'>): ReadonlyMap<string, FacadeEdge> => {
  const indexed = new Map<string, FacadeEdge>();
  for (const body of scene.architecture ?? [])
    for (const section of body.facades)
      for (const edge of section.edges) {
        const key = edgeKey({ ...edge, z: edge.z ?? section.z });
        if (!indexed.has(key)) indexed.set(key, section);
      }
  return indexed;
});

/** La façade authorée `facade` régit l'arête du segment `seg` tant que le segment ne pose ni structure ni apparence
 *  (#1180) : l'apparence est une DONNÉE de la carte, jamais une cote. */
export const facadeRegit = (facade: FacadeEdge | undefined, seg: WallSeg): facade is FacadeEdge =>
  facade !== undefined && !seg.structure && !seg.appearance;

/** L'apparence de structure du segment `seg` seul : la sienne, sinon celle de sa structure, sinon le mur nu. */
export const apparenceDuSegment = (seg: WallSeg): string => seg.appearance || seg.structure || 'plain';

/** L'apparence de structure de l'arête du segment `seg` de `scene` : celle du mur de la façade qui la régit
 *  (`facadeRegit`), sinon celle du segment (`apparenceDuSegment`). */
export function apparenceDArete(scene: Pick<Scene, 'architecture'>, seg: WallSeg): string {
  const facade = facadeEdges(scene).get(edgeKey(seg));
  return facadeRegit(facade, seg) ? facadeAppearance(facade.appearance)?.wallAppearance ?? facade.appearance : apparenceDuSegment(seg);
}
