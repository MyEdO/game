/**
 * Les plateaux de combat des projets (#6458) : chaque scène de chaque paquet de projet, passé par la porte du document
 * (`campagneDuPaquet`, puis `paquetDuJeu`), avec les lieux et les routes de sa carte qui y mènent. Montée par
 * `hotes/pions/plateaux.ts`.
 */
import { campagneDuPaquet, nomDeLaRoute, paquetDuJeu, sceneEnJeu, type Scene } from '../noyau';
import type { CompositionDuProjet } from '../data/schemas/catalogue/composition';
import { composerLeJeu } from './catalogue';
import { terrainDeLaScene } from './projection';
import { type TerrainEnVue } from './formesDeLaProjection';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

/** Un paquet de projet tel que lu sur disque : son chemin sous `projets/`, son document et la composition de son projet. */
export interface PaquetLu {
  readonly fichier: string;
  readonly paquet: { readonly scenes: readonly unknown[] } & Readonly<Record<string, unknown>>;
  readonly composition: CompositionDuProjet;
}

/** Une scène d'un projet : la scène passée par la porte, et les noms des lieux et des routes qui y entrent. */
export interface PlateauDuProjet {
  readonly scene: Scene;
  readonly lieux: readonly string[];
  readonly routes: readonly string[];
}

/** Un projet : son id, son libellé et le plateau de chacune de ses scènes, dans l'ordre du paquet. */
export interface ProjetDesPlateaux {
  readonly id: string;
  readonly libelle: string;
  readonly plateaux: readonly PlateauDuProjet[];
}

/** Les plateaux de chacun des `paquets`. */
export function plateauxDesProjets(paquets: readonly PaquetLu[]): ProjetDesPlateaux[] {
  return paquets.map(({ fichier, paquet, composition }) => {
    const { id, label, scenes, worldMap } = paquetDuJeu(campagneDuPaquet(paquet, fichier, composerLeJeu({ regles: {}, ...composition })));
    return {
      id,
      libelle: label,
      plateaux: scenes.map((scene) => ({
        scene,
        lieux: worldMap?.places.filter((p) => p.scene?.id === scene.id || p.assaut?.id === scene.id).map((p) => p.label) ?? [],
        routes: worldMap?.routes.filter((r) => r.ambush?.scene.id === scene.id).map((r) => nomDeLaRoute(worldMap, r)) ?? [],
      })),
    };
  });
}

/** Le terrain du plateau d'une scène telle qu'elle se joue (`sceneEnJeu`). */
export const terrainDuPlateau = ({ scene }: PlateauDuProjet, cat: Catalogue = catalogueDuProcessus()): TerrainEnVue => terrainDeLaScene(sceneEnJeu(scene, cat), cat);
