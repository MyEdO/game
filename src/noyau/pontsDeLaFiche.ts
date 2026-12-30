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

/** Le pont principal d'un plan de ponts : le deuxième, au-dessus de la cale (`coqueDesPonts`). */
const PONT_PRINCIPAL = 1;

/** Le pas vers la case voisine à travers chaque côté d'une case du plan. */
const COTES = [['N', 0, -1], ['E', 1, 0], ['S', 0, 1], ['O', -1, 0]] as const;

/** Les ponts du navire `id` : leur plan (`MapSpec`) complet, cases, cloisons, portes, échelles, pièces, sols et décors ; et
 *  ce que l'Amélioration `amelioration` (id de `naval-traits`) y ajoute, `undefined` quand elle n'y change rien : son
 *  apport de l'aménagement, les arêtes du mot qu'elle ouvre (`ouvreLeMot`) en fenêtres aux volets clos, et sa Structure
 *  posée au pourtour du pont principal (`allegeDuPourtour`), franchissable par son allège. */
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
  /** La case `c` est-elle une trappe : l'étage du dessus y est vide, et une voisine de cet étage est à sa hauteur ? */
  const estUneTrappe = ({ x, y, z, glyphe }: CaseDePont): boolean => !caseDuPont(x, y, z + 1) && COTES.some(([, dx, dy]) => {
    const voisine = caseDuPont(x + dx, y + dy, z + 1);
    return !!voisine && hauteurDe(voisine.glyphe) === hauteurDe(glyphe);
  });
  /** Le POURTOUR du pont principal (MSRC 12 l.111) : chaque côté sans arête du plan d'une de ses cases, de ses sols ou de
   *  ses trappes (`estUneTrappe`) qui borde une colonne sans case ni sol à son étage ni à ceux du dessous, le dehors de la
   *  coque ; le toit d'une cabine est au-dessus. */
  const pourtourDuPont = (): WallSpec[] => {
    const colonnes = new Set(grille.cases.filter((c) => c.z <= PONT_PRINCIPAL).map((c) => `${c.x},${c.y}`));
    const pont = [
      ...grille.cases.filter((c) => c.z === PONT_PRINCIPAL || (c.z === PONT_PRINCIPAL - 1 && estUneTrappe(c))),
      ...(sols ?? []).filter((s) => s.z === PONT_PRINCIPAL).flatMap(({ rect: { x, y, w, h } }) => Array.from({ length: w * h }, (_, i) => ({ x: x + (i % w), y: y + Math.floor(i / w) }))),
    ];
    for (const c of pont) colonnes.add(`${c.x},${c.y}`);
    const dessinees = new Set(grille.aretes.filter((e) => e.z === PONT_PRINCIPAL).map((e) => `${e.sens},${e.x},${e.y}`));
    const dessinee = (x: number, y: number, side: (typeof COTES)[number][0]): boolean =>
      dessinees.has(side === 'E' ? `t,${x + 1},${y}` : side === 'O' ? `t,${x},${y}` : side === 'S' ? `l,${x},${y + 1}` : `l,${x},${y}`);
    return pont.flatMap(({ x, y }) => COTES.flatMap(([side, dx, dy]) =>
      (colonnes.has(`${x + dx},${y + dy}`) || dessinee(x, y, side) ? [] : [{ x, y, side, z: PONT_PRINCIPAL }])));
  };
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
    const { ouvreLeMot, structure, allegeDuPourtour } = garanti(entreeDe('navalTraits', amelioration, cat), amelioration, 'Amélioration de navire');
    const apport = ameliorations?.find((a) => a.amelioration.id === amelioration);
    if (!apport && !ouvreLeMot && allegeDuPourtour === undefined) return undefined;
    return {
      relief: reliefDe(apport?.sols),
      elevate: Object.fromEntries(Object.entries(apport?.releves ?? {}).map(([glyphe, vers]) => [glyphe, hauteurDe(vers)])),
      walls: [
        ...(apport?.aretes ?? []),
        ...(ouvreLeMot ? aretesDe(MOTS_DES_PONTS[ouvreLeMot]).map((e): WallSpec => ({ ...e, window: true, shuttered: true })) : []),
        ...(allegeDuPourtour !== undefined && structure ? pourtourDuPont().map((e): WallSpec => ({ ...e, structure: structure.id, crossable: true, allege: allegeDuPourtour })) : []),
      ],
      entities: apport?.decors ?? [],
    };
  };
  return { plan, apportDe };
}
