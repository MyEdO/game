/** La barre au pied de la scène : les gestes que le projet y montre, dans l'ordre où il les déclare, les autres sous « Menu ». MyEdO/game#7801 */
import { t } from '../../../src/i18n';
import { COMMANDES, type IdDeCommande, type MotsDesCommandes } from '../../kit/commandes';
import { OUVRIR_LE_MENU } from '../../kit/rondDuMenu';
import type { GroupeDeScene, OutilDeScene } from '../../kit/piecesDeScene';

/** Un geste de la scène, ou plusieurs rangés sous un seul nom, à la commande dont il tient. */
export type GesteDeLaScene = readonly [IdDeCommande, OutilDeScene | GroupeDeScene];

/** Les gestes `gestes` sous le nom `nom` ; un seul se montre lui-même. */
export const sousUnSeul = (id: IdDeCommande, nom: string, icone: string, gestes: readonly OutilDeScene[]): GesteDeLaScene[] =>
  (gestes.length > 1 ? [[id, { nom, icone, rubriques: [{ gestes }] }]] : gestes.map((g) => [id, g] as const));

/** Les gestes `gestes` que `montres` déclare, puis « Menu », qui range les autres sous `tete` (HTML). */
export function barreDuProjet(montres: MotsDesCommandes['barre'] = [], gestes: readonly GesteDeLaScene[], tete: string): (OutilDeScene | GroupeDeScene)[] {
  const ranges = gestes.filter(([id]) => !montres.includes(id)).map(([, g]) => g);
  return [
    ...montres.flatMap((montre) => gestes.filter(([id]) => id === montre).map(([, g]) => g)),
    { nom: COMMANDES.menu.nom, icone: COMMANDES.menu.icone, tete, rubriques: [
      { gestes: [...ranges.flatMap((g) => ('rubriques' in g ? [] : [g])), { ...COMMANDES.menu, nom: t('ecran.enScene.partie'), attrs: `data-geste="${OUVRIR_LE_MENU}"` }] },
      ...ranges.flatMap((g) => ('rubriques' in g ? g.rubriques.map((r) => ({ titre: g.nom, ...r })) : [])),
    ] },
  ];
}
