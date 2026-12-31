/**
 * CONTRAT POSITIF de la migration « l'empreinte vient du TYPE » (#mobilier T1) : l'empreinte d'un
 * décor SOLIDE de `props.json` couvre TOUTES ses cases dans TOUTE scène livrée, y compris
 * celles compilées par `MapSpec` — qui posent leurs entités sans passer par l'éditeur et n'ont donc
 * jamais porté d'empreinte d'instance. Personne ne doit naître DANS un décor : ce balayage affirme
 * qu'aucune entité NON-prop (départ du groupe, PNJ, ennemi de rencontre expansé par `avecRencontres`) ni aucun
 * point d'entrée ne se tient sur une case couverte par l'empreinte effective d'un prop solide de la MÊME couche :
 * le groupe posé dans un décor n'y joue pas les déclencheurs de son arrivée.
 *
 * Joué par le commun (`src/noyau/monde/prop-footprint-occupancy.test.ts`) et par chaque projet sur ses scènes.
 * Élargir le corps d'une recette (`PropData.volume`) ou déplacer un prop dans une scène rejoue ce balayage : c'est
 * le filet qui manquait quand `epave-carrosse` est passée de 1 à 4 cases sous deux mutants d'embuscade.
 */

import { propFootTiles } from './footprint';
import { propIsSolid } from './sceneRules';
import { type Scene, type SceneEntity } from './scene';
import { sceneMetresPerTile } from '../../geometry/grid';

const zDe = (e: SceneEntity): number => e.z ?? 0;

/** `<source>/<scène>/<entité> sur (x,y,z) — <prop>` pour chaque occupant né dans une empreinte. */
export function occupantsDansUnDecor(source: string, scene: Scene): string[] {
  const couverture = new Map<string, string>();
  for (const e of scene.entities ?? []) {
    if (e.kind !== 'prop' || !propIsSolid(e.decor?.id)) continue;
    for (const t of propFootTiles(e.decor?.id, e.pos, e, sceneMetresPerTile(scene))) couverture.set(`${t.x},${t.y},${zDe(e)}`, `${e.decor?.id} (${e.id})`);
  }
  const fautifs: string[] = [];
  const juger = (id: string, { x, y }: { x: number; y: number }, z: number): void => {
    const prop = couverture.get(`${x},${y},${z}`);
    if (prop) fautifs.push(`${source}/${scene.id}/${id} sur (${x},${y},${z}) — ${prop}`);
  };
  for (const e of scene.entities ?? []) if (e.kind !== 'prop') juger(e.id, e.pos, zDe(e)); // le décor se superpose
  for (const [id, pt] of Object.entries(scene.entryPoints ?? {})) juger(id, pt, pt.z ?? 0);
  return fautifs;
}
