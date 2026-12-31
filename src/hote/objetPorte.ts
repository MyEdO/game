import { armeRangeeAu, objetDessine, type ObjetDessine, type PorteeDeComposition } from '../noyau';

/** Une arme ou un bouclier porté, à peindre par l'hôte (`objetDessine`), et où il se dessine s'il est rangé (`armeRangeeAu`). */
export type ObjetPorteDessine = ObjetDessine & { rangement?: NonNullable<ReturnType<typeof armeRangeeAu>> };

/** L'objet que porte l'élément de portée, dessiné ; `undefined` sans silhouette. MyEdO/game#6063 */
export function objetPorteDessine({ cle, point }: PorteeDeComposition['portees'][number]): ObjetPorteDessine | undefined {
  const objet = cle.champ === 'apparence' ? objetDessine(cle) : undefined, rangement = point && armeRangeeAu(point);
  return objet && { ...objet, ...(rangement && { rangement }) };
}
