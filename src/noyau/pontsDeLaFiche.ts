/**
 * Les ponts d'un navire (#3686), lus dans la seule source de leur forme : `ponts` de sa fiche (`vehicles.json`),
 * que la construction de son modèle 3D lit aussi (`scripts/personnage-3d/vehicule/plan_de_jeu.py`), et leur aménagement
 * (`vehicles.json › amenagement`, #6523). Une case de 2 m (`sceneMetresPerTile`), la proue à `x = 0`, tribord à `y = 0`,
 * la hauteur en mètres depuis la flottaison ; le centre du plan est l'origine du modèle ; un étage par pont. Une trappe
 * est la case du pont du dessous à la hauteur du pont du dessus, l'étage du dessus y est vide ; son échelle
 * (`MOTS_DES_PONTS.echelle`) est l'arête escaladable qui la joint au pont (LDB 15 l.55).
 */
import type { MapSpec, ReliefSpec, WallSpec } from './mapSpec';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { MOTS_DES_PONTS, grilleDesPonts, type AreteDePont, type CaseDePont } from '../data/schemas/grammaire/carte-ascii';
import { garanti } from '../lib/garanti';
import { tableTotale } from '../lib/tableTotale';
import { terrainAbsent, terrainsAvecGlyphe } from './monde/terrain';

/** Ce qu'une Amélioration installée ajoute aux ponts. */
type ApportDUneAmelioration = Pick<MapSpec, 'relief' | 'elevate' | 'walls' | 'entities'>;

/** Les ponts du navire `id` : leur plan (`MapSpec`) complet, cases, cloisons, portes, échelles, pièces, sols et décors ; et
 *  ce que l'Amélioration `amelioration` (id de `naval-traits`) y ajoute, `undefined` quand elle n'y change rien : son
 *  apport de l'aménagement, et les arêtes du mot qu'elle ouvre (`ouvreLeMot`) en fenêtres aux volets clos. */
export function pontsDeLaFiche(id: string, cat: Catalogue): { plan: MapSpec; apportDe: (amelioration: string) => ApportDUneAmelioration | undefined } {
  const fiche = garanti(entreeDe('vehicles', id, cat), id, 'véhicule');
  const plancher = garanti(terrainsAvecGlyphe(cat)['='], '=', 'terrain du plancher');
  const [ponts, hauteurs] = garanti(fiche.ponts, id, 'ponts du véhicule');
  const { pieces, sols, decors, ameliorations } = fiche.amenagement ?? {};
  const grille = grilleDesPonts(ponts);
  const caseDuPont = (x: number, y: number, z: number): CaseDePont | undefined =>
    grille.cases.find((c) => c.x === x && c.y === y && c.z === z);
  /** L'arête de pont `e` comme `WallSpec`, portée par la case qui existe de ses deux côtés (la seconde d'abord). */
  const areteDuPlan = (e: AreteDePont): WallSpec => {
    const seconde = caseDuPont(e.x, e.y, e.z);
    if (e.sens === 't') return seconde ? { x: e.x, y: e.y, side: 'O', z: e.z } : { x: e.x - 1, y: e.y, side: 'E', z: e.z };
    return seconde ? { x: e.x, y: e.y, side: 'N', z: e.z } : { x: e.x, y: e.y - 1, side: 'S', z: e.z };
  };
  const aretesDe = (mot: string): WallSpec[] => grille.aretes.filter((e) => e.glyphe === mot).map(areteDuPlan);
  const hauteurDe = (glyphe: string): number => garanti(hauteurs[glyphe], glyphe, 'hauteur du glyphe');
  const reliefDe = (liste: typeof sols): ReliefSpec[] => (liste ?? []).map(({ rect: { x, y, w, h }, z, glyphe }) => ({ rect: [x, y, x + w - 1, y + h - 1], height: hauteurDe(glyphe), z }));
  // Les cartes `walled` des ponts : une échelle y est une arête ouverte, un sabord une arête de coque murée.
  const cartes = Object.fromEntries(ponts.map((carte, z) => [`z${z}`, carte.split('\n').map((ligne, l) =>
    ligne.split(MOTS_DES_PONTS.echelle).join(' ').split(MOTS_DES_PONTS.sabord).join(l % 2 === 0 ? '-' : '|')).join('\n')]));

  /** La pièce de la trappe (x, y) du pont `z` : celle de ses voisines du pont du dessus à sa hauteur, sans mot sur leur
   *  arête (#3815). */
  const pieceDeLaTrappe = (calques: Record<string, string[]>, x: number, y: number, z: number): string => {
    const glyphe = (cx: number, cy: number, cz: number) => caseDuPont(cx, cy, cz)?.glyphe;
    const hauteur = hauteurs[garanti(glyphe(x, y, z), `${x},${y},${z}`, 'case de trappe')];
    const lettres = new Set(([[1, 0], [-1, 0], [0, 1], [0, -1]] as const).flatMap(([dx, dy]) => {
      const [nx, ny] = [x + dx, y + dy];
      const voisine = glyphe(nx, ny, z + 1);
      const [sens, ax, ay] = dx ? ['t', Math.max(x, nx), y] : ['l', x, Math.max(y, ny)];
      const mot = grille.aretes.some((e) => e.z === z + 1 && e.sens === sens && e.x === ax && e.y === ay);
      return voisine !== undefined && hauteurs[voisine] === hauteur && !mot ? [garanti(calques[`z${z + 1}`], `z${z + 1}`, 'pièces du pont du dessus')[ny][nx]] : [];
    }));
    return garanti(lettres.size === 1 ? [...lettres][0] : undefined, `${x},${y},${z}`, 'pièce où débouche la trappe');
  };
  /** Les cartes des pièces, chaque trappe dans la pièce où elle débouche : sous la minuscule de sa lettre, une pièce à
   *  l'étage de la trappe (une pièce vit à un seul étage, `roomTiles`), que la légende nomme `<pièce>-<étage>`. */
  const piecesDuPlan = (): Pick<MapSpec, 'zoneMap' | 'zoneLegend'> => {
    if (!pieces) return {};
    const zoneMap: Record<string, string[]> = Object.fromEntries(Object.entries(pieces.cartes).map(([etage, rangs]) =>
      [etage, rangs.map((rang, y) => [...rang].map((l, x) => (l === '^' ? pieceDeLaTrappe(pieces.cartes, x, y, Number(etage.slice(1))).toLowerCase() : l)).join(''))]));
    const zoneLegend: NonNullable<MapSpec['zoneLegend']> = {
      ...pieces.legende,
      ...Object.fromEntries(Object.entries(zoneMap).flatMap(([etage, rangs]) => [...new Set(rangs.join('').match(/[a-z]/g))].map((l) => {
        const piece = garanti(pieces.legende[l.toUpperCase()], l, 'pièce où débouche une trappe');
        return [l, { ...piece, id: `${piece.id}-${etage}` }];
      }))),
    };
    return { zoneMap, zoneLegend };
  };

  const plan: MapSpec = {
    id,
    label: fiche.label,
    size: [grille.w, grille.h],
    terrain: terrainAbsent(cat),
    legend: tableTotale(Object.keys(hauteurs), () => plancher),
    walled: cartes,
    elevate: hauteurs,
    walls: aretesDe(MOTS_DES_PONTS.echelle).map((e): WallSpec => ({ ...e, climb: { kind: 'ladder' } })),
    ...piecesDuPlan(),
    ...(sols ? { relief: reliefDe(sols) } : {}),
    ...(decors ? { entities: decors } : {}),
  };
  const apportDe = (amelioration: string): ApportDUneAmelioration | undefined => {
    const { ouvreLeMot } = garanti(entreeDe('navalTraits', amelioration, cat), amelioration, 'Amélioration de navire');
    const apport = ameliorations?.find((a) => a.amelioration.id === amelioration);
    if (!apport && !ouvreLeMot) return undefined;
    return {
      relief: reliefDe(apport?.sols),
      elevate: Object.fromEntries(Object.entries(apport?.releves ?? {}).map(([glyphe, vers]) => [glyphe, hauteurDe(vers)])),
      walls: [
        ...(apport?.aretes ?? []),
        ...(ouvreLeMot ? aretesDe(MOTS_DES_PONTS[ouvreLeMot]).map((e): WallSpec => ({ ...e, window: true, shuttered: true })) : []),
      ],
      entities: apport?.decors ?? [],
    };
  };
  return { plan, apportDe };
}
