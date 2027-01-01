/**
 * LA GARDE-ROBE DES ÉLÉMENTS 3D (#2972 v4, D6(b) ; #3116) : les ids de pièce de `garde-robe.json` de l'ensemble qui
 * habille une chose, et les emplacements de la garde-robe, que la validation d'un élément 3D lit.
 */
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import { ensembleDe, varianteDePiece } from '../../data/schemas/catalogue/garde-robe';
import { couleurDe } from '../../data/schemas/catalogue/apparences';
import type { Slot } from '../../lib/palette';
import type { CorpsDeRaceId, CorpsId, EmplacementId, HabilleDEnsemble } from '../../data/schemas/defs/apparence/garde-robe';
import type { Allure, Facture } from '../../data/schemas/defs/apparence/raceAppearance';
import type { Couleurs } from '../../data/schemas/grammaire/valeurs/objets';
import { garanti } from '../../lib/garanti';

type EntreeDeGardeRobe = EntreeDuDataset<'gardeRobe'>;
type NatureDeGardeRobe = EntreeDeGardeRobe['kind'];
export type LigneDeGardeRobe<K extends NatureDeGardeRobe = NatureDeGardeRobe> = Extract<EntreeDeGardeRobe, { kind: K }>;

/** La ligne `id` de la garde-robe de `cat` si elle est de la nature demandée. */
export function ligneDeGardeRobe<K extends NatureDeGardeRobe>(
  kind: K,
  id: string | null | undefined,
  cat: Catalogue,
): LigneDeGardeRobe<K> | undefined {
  const ligne = entreeDe('gardeRobe', id, cat);
  return ligne?.kind === kind ? (ligne as LigneDeGardeRobe<K>) : undefined;
}

/** Les pièces de l'ensemble qui habille `habille`, aucune si la garde-robe n'en déclare pas. */
export const piecesDEnsemble = (habille: HabilleDEnsemble, cat: Catalogue = catalogueDuProcessus()): LigneDeGardeRobe<'ensemble'>['pieces'] =>
  ensembleDe(habille, cat)?.pieces ?? [];

/** `id` est-il un emplacement de la garde-robe (`kind: emplacement`) ? */
export const estEmplacement = (id: string, cat: Catalogue = catalogueDuProcessus()): id is EmplacementId =>
  ligneDeGardeRobe('emplacement', id, cat) !== undefined;

/** La pièce `id`, ou la pièce dont la variante `id` est une autre apparence (#3446) ; `undefined` pour un id inconnu. */
export const pieceRacine = (id: string, cat: Catalogue = catalogueDuProcessus()): LigneDeGardeRobe<'piece'> | undefined =>
  ligneDeGardeRobe('piece', id, cat) ?? ligneDeGardeRobe('piece', varianteDePiece(id, cat)?.piece.id, cat);

/** La pièce ou la variante `id`, au libellé de la variante et à la catégorie de sa pièce (#3446). */
export const pieceOuVariante = (
  id: string,
  cat: Catalogue = catalogueDuProcessus(),
): Pick<LigneDeGardeRobe<'piece'>, 'label' | 'categorie'> | undefined => {
  const racine = pieceRacine(id, cat);
  return racine && { label: (varianteDePiece(id, cat) ?? racine).label, categorie: racine.categorie };
};

/** L'emplacement de la pièce d'accessoire `id` (ou de la pièce de la variante `id`), `undefined` pour toute autre pièce ou un
 *  id inconnu. */
export function emplacementDePiece(id: string, cat: Catalogue = catalogueDuProcessus()): EmplacementId | undefined {
  const piece = pieceRacine(id, cat);
  return piece?.categorie === 'accessoire' ? piece.emplacement.id : undefined;
}

export type EmblemeResolu = Pick<LigneDeGardeRobe<'embleme'>, 'id'>;

/** Le dessin de l'emblème `embleme` : son document SVG (`svg`), que l'hôte peint. MyEdO/game#6427 */
export const dessinDeLEmbleme = ({ id }: EmblemeResolu, cat: Catalogue = catalogueDuProcessus()): string | undefined =>
  ligneDeGardeRobe('embleme', id, cat)?.svg;

/** Le dessin d'un corps : son document SVG, au repère de la figurine, le point où se tient sa tête, le haut de son
 *  dessin, et ses couches sous un cavalier, si on la monte. */
export type DessinDuCorps = Pick<LigneDeGardeRobe<'corps'>, 'svg' | 'pointDeTete' | 'sommet' | 'montee'>;

/** Le dessin du corps `corps` de la garde-robe. MyEdO/game#6433 */
export function dessinDuCorps({ id }: { id: CorpsId }, cat: Catalogue = catalogueDuProcessus()): DessinDuCorps {
  const { svg, pointDeTete, sommet, montee } = garanti(ligneDeGardeRobe('corps', id, cat), id, 'corps de la garde-robe');
  return { svg, pointDeTete, sommet, ...(montee && { montee }) };
}

/** L'humeur que la tenue `id` donne au visage de qui la porte. MyEdO/game#6425 */
export const humeurDeLaTenue = (id: string, cat: Catalogue = catalogueDuProcessus()) => ligneDeGardeRobe('tenue', id, cat)?.humeur;
export type Humeur = NonNullable<ReturnType<typeof humeurDeLaTenue>>;

/** Le dessin d'une tête : son document SVG, au repère de la tête, ses dessins de face s'il en a
 *  d'autres, le haut de son dessin, et si c'est celui d'une femme. */
export type DessinDeLaTete = Pick<LigneDeGardeRobe<'tete'>, 'svg' | 'visages' | 'visagesDeFace' | 'sommet'> & { feminin?: true };

/** Le dessin de la tête `tete` de la garde-robe, sur une femme ou un homme (`sex`). MyEdO/game#6432 */
export function dessinDeLaTete({ id }: { id: string }, cat: Catalogue = catalogueDuProcessus(), sex: 'M' | 'F' = 'M'): DessinDeLaTete {
  const { svg, visages, svgFeminin, visagesFeminins, visagesDeFace, sommet } = garanti(ligneDeGardeRobe('tete', id, cat), id, 'tête de la garde-robe');
  const femme = sex === 'F' && svgFeminin !== undefined, autres = femme ? visagesFeminins : visages;
  return { svg: femme ? svgFeminin : svg, ...(autres === undefined ? {} : { visages: autres }), ...(visagesDeFace === undefined ? {} : { visagesDeFace }), sommet, ...(femme && { feminin: true }) };
}

/** Le dessin d'une coiffure : son document SVG au repère de la coiffure et le haut de son dessin, absents pour une
 *  coiffure qui ne trace rien, qu'elle rase les cheveux de la tête et qu'elle pousse au visage. */
export type DessinDeLaCoiffure = Pick<LigneDeGardeRobe<'coiffure'>, 'svg' | 'sommet'> & { rase: boolean; auVisage: boolean };

/** Le dessin de la coiffure `coiffure` de la garde-robe. MyEdO/game#6432 */
export function dessinDeLaCoiffure({ id }: { id: string }, cat: Catalogue = catalogueDuProcessus()): DessinDeLaCoiffure {
  const { svg, sommet, rase, auVisage } = garanti(ligneDeGardeRobe('coiffure', id, cat), id, 'coiffure de la garde-robe');
  return { ...(svg === undefined ? {} : { svg, sommet }), rase: rase ?? false, auVisage: auVisage ?? false };
}

/** La couleur des bras : un emplacement de palette, ou une couleur `#rrggbb` du nuancier. MyEdO/game#6485 */
export type CouleurDesManches = Slot | { couleur: string };

/** Les `manches` d'une ligne de la garde-robe, leur couleur du nuancier résolue sous `cat` (`couleurDe`). */
const couleurDesManches = (manches: LigneDeGardeRobe<'piece'>['manches'], cat: Catalogue): CouleurDesManches | undefined =>
  manches === undefined || typeof manches === 'string' ? manches : { couleur: garanti(couleurDe(manches.id, cat), manches.id, 'couleur du nuancier').couleur };

/** Le dessin d'une pièce portée sur le pion : ses dessins par partie du corps, ses coupes par allure (#6485) et le
 *  sommet de son dessin de la tête, ceux de la variante qui a des dessins, sinon ceux de sa pièce ; les points qu'il offre et la taille de l'emblème, ceux de la variante qui en porte, sinon ceux de
 *  sa pièce sous une variante sans dessin ; la couleur de ses manches (`couleurDesManches`), celle de la variante qui en
 *  déclare, sinon celle de sa pièce, comme leur coupe ; son rang, qu'elle couvre le torse, la couleur de ses mains et le point où elle se
 *  pose, ceux de sa pièce. */
export type DessinDeLaPiece = Pick<LigneDeGardeRobe<'piece'>, 'rang' | 'dessins' | 'allures' | 'sommet' | 'couvreLeTorse' | 'chausse' | 'carquois' | 'facultative' | 'coupeDesManches' | 'mains' | 'points' | 'tailleDeLEmbleme' | 'pose' | 'geste' | 'prise'> & { manches?: CouleurDesManches; cacheDuCorps?: LigneDeGardeRobe<'variante'>['cacheDuCorps'] };

/** Le dessin de la pièce ou de la variante `id` de la garde-robe (`pieceRacine`). MyEdO/game#6455 */
export function dessinDeLaPiece({ id }: { id: string }, cat: Catalogue = catalogueDuProcessus()): DessinDeLaPiece {
  const { rang, dessins, allures, sommet, couvreLeTorse, chausse, carquois, facultative, manches, coupeDesManches, mains, points, tailleDeLEmbleme, pose, geste, prise } = garanti(pieceRacine(id, cat), id, 'pièce de la garde-robe');
  const variante = varianteDePiece(id, cat);
  const dessin = variante?.dessins ? { dessins: variante.dessins, allures: variante.allures, sommet: variante.sommet } : { dessins, allures, sommet, points, tailleDeLEmbleme };
  return Object.fromEntries(Object.entries({ rang, ...dessin, ...(variante?.points && { points: variante.points, tailleDeLEmbleme: variante.tailleDeLEmbleme }), couvreLeTorse, chausse, carquois, cacheDuCorps: variante?.cacheDuCorps ?? (chausse && 'pieds'), facultative, manches: couleurDesManches(variante?.manches ?? manches, cat), coupeDesManches: variante?.coupeDesManches ?? coupeDesManches, mains, pose, geste, prise }).filter(([, v]) => v !== undefined)) as DessinDeLaPiece;
}

/** Le dessin d'un corps de race : ses dessins par partie, ses flancs, la couleur de ses bras (`couleurDesManches`) et de
 *  ses mains, ses griffes et ses pieds nus. */
export type DessinDuCorpsDeRace = Pick<LigneDeGardeRobe<'corps-de-race'>, 'dessins' | 'flancs' | 'mains' | 'griffes' | 'piedsNus'> & { manches?: CouleurDesManches };

/** Le dessin du corps de race `corps` de la garde-robe. MyEdO/game#6464 */
export function dessinDuCorpsDeRace({ id }: { id: CorpsDeRaceId }, cat: Catalogue = catalogueDuProcessus()): DessinDuCorpsDeRace {
  const { dessins, flancs, manches, mains, griffes, piedsNus } = garanti(ligneDeGardeRobe('corps-de-race', id, cat), id, 'corps de race de la garde-robe');
  const bras = couleurDesManches(manches, cat);
  return { dessins, flancs, ...(bras && { manches: bras }), ...(mains && { mains }), ...(griffes && { griffes }), ...(piedsNus && { piedsNus }) };
}

/** Une apparence d'objet portée : son id et sa forme racine quand elle en est une variante. */
type ApparencePortee = { id: string; racine?: string };

/** L'id du dessin de nature `type` que montre l'apparence `id` (`apparences.dessin`), sinon sa racine ; `undefined` sans dessin de cette nature. */
function idDuDessin({ id, racine }: ApparencePortee, type: 'arme' | 'bouclier', cat: Catalogue): string | undefined {
  const dessin = entreeDe('apparences', id, cat)?.dessin ?? entreeDe('apparences', racine, cat)?.dessin;
  return dessin?.type === type ? dessin.id : undefined;
}

/** Le dessin d'une arme, le poing à l'origine : en main (`svg`), rangée (`rangee`), et ce que la figurine en tient. */
export type DessinDeLArme = Pick<LigneDeGardeRobe<'arme'>, 'svg' | 'port' | 'longueur' | 'mancheSousLaMain' | 'poigneeADeuxMains' | 'dUneMain'> & { rangee: string };

/** Le dessin de l'arme d'apparence `apparence`, tenue de `mains`, à la `facture` de la race de son porteur ; `undefined` pour une
 *  apparence qui ne dessine pas d'arme. MyEdO/game#6442 */
export function dessinDeLArme(apparence: ApparencePortee, { mains, facture }: { mains?: 1 | 2; facture?: Facture } = {}, cat: Catalogue = catalogueDuProcessus()): DessinDeLArme | undefined {
  const ligne = ligneDeGardeRobe('arme', idDuDessin(apparence, 'arme', cat), cat);
  if (!ligne) return undefined;
  const { port, longueur, mancheSousLaMain, poigneeADeuxMains, dUneMain, svgAuFourreau } = ligne;
  const propre = facture && ligne.factures?.[facture], { svg: commun, svgAUneMain, svgADeuxMains } = propre ?? ligne;
  const svg = (mains === 1 ? svgAUneMain : mains === 2 ? svgADeuxMains : undefined) ?? commun;
  return { svg, rangee: propre ? svg : svgAuFourreau ?? svg, port, longueur, ...(mancheSousLaMain && { mancheSousLaMain }), ...(poigneeADeuxMains && { poigneeADeuxMains }), ...(dUneMain && { dUneMain }) };
}

/** Le dessin d'un bouclier, son centre à l'origine, l'umbo qu'il montre sans emblème, et où se peint l'emblème. */
export type DessinDuBouclier = Pick<LigneDeGardeRobe<'bouclier'>, 'svg' | 'umbo' | 'points' | 'tailleDeLEmbleme' | 'empoigne'>;

/** Le dessin du bouclier d'apparence `apparence` ; `undefined` pour une apparence qui n'en dessine pas. MyEdO/game#6442 */
export function dessinDuBouclier(apparence: ApparencePortee, cat: Catalogue = catalogueDuProcessus()): DessinDuBouclier | undefined {
  const ligne = ligneDeGardeRobe('bouclier', idDuDessin(apparence, 'bouclier', cat), cat);
  if (!ligne) return undefined;
  const { svg, umbo, points, tailleDeLEmbleme, empoigne } = ligne;
  return { svg, umbo, points, tailleDeLEmbleme, ...(empoigne && { empoigne }) };
}

/** Où le pion montre l'arme ou le bouclier rangé à l'emplacement `point` ; `undefined` s'il ne l'y montre pas. MyEdO/game#5215 */
export const rangementDe = (point: string | undefined, cat: Catalogue = catalogueDuProcessus()) => ligneDeGardeRobe('emplacement', point, cat)?.rangement;

/** La couleur `#rrggbb` de chaque emplacement de palette (`SLOTS`) qu'une palette colore. */
export type Palette = Partial<Record<Slot, string>>;

/** La palette de `couleurs`, chacune résolue au nuancier sous `cat` (`couleurDe`), à étaler : absente sans couleur. */
export function paletteDesCouleurs(couleurs: Couleurs, cat: Catalogue): { palette?: Palette } {
  const entrees = Object.entries(couleurs) as [Slot, { id: string } | undefined][];
  const palette: Palette = Object.fromEntries(entrees.flatMap(([slot, c]) => (c ? [[slot, couleurDe(c.id, cat)!.couleur]] : [])));
  return Object.keys(palette).length ? { palette } : {};
}

/** Les couleurs, en `#rrggbb`, que tirent les gens d'une race en plus de la sienne. */
type TeintsDesGens = Record<'cheveux' | 'peau', readonly string[]>;
const enCouleurs = (refs: readonly { id: string }[], cat: Catalogue): string[] => refs.map(({ id }) => couleurDe(id, cat)!.couleur);

/** La silhouette d'une race de rendu : son allure (`debout` sans allure déclarée), la coiffure que porte chaque sexe,
 *  celles que chacun tire, les teints que tirent ses gens, la taille de sa tête, le dessin de son corps (`dessinDuCorpsDeRace`), absent sans corps de race, la facture de ses armes et ses couleurs. */
export type SilhouetteDeLaRace = { allure: Allure; coiffures: NonNullable<EntreeDuDataset<'raceAppearance'>['coiffures']>; corps?: DessinDuCorpsDeRace; facture?: Facture } & Pick<EntreeDuDataset<'raceAppearance'>, 'coiffuresTirees' | 'tailleDeTete'> & { teintsDesGens?: TeintsDesGens } & ReturnType<typeof paletteDesCouleurs>;

/** La silhouette de la race de rendu `race`. MyEdO/game#6432 #6464 */
export function silhouetteDeLaRace({ id }: { id: string }, cat: Catalogue = catalogueDuProcessus()): SilhouetteDeLaRace {
  const { allure, coiffures, coiffuresTirees, teintsDesGens, tailleDeTete, corps, facture, couleurs } = garanti(entreeDe('raceAppearance', id, cat), id, 'race de rendu');
  return {
    allure: allure ?? 'debout', coiffures: coiffures ?? {}, coiffuresTirees, tailleDeTete, ...(teintsDesGens && { teintsDesGens: { cheveux: enCouleurs(teintsDesGens.cheveux, cat), peau: enCouleurs(teintsDesGens.peau, cat) } }), ...(corps && { corps: dessinDuCorpsDeRace(corps, cat) }), ...(facture && { facture }), ...paletteDesCouleurs(couleurs ?? {}, cat),
  };
}

export function emblemeDuPorteur(
  reference: { id: string } | null | undefined,
  cat: Catalogue = catalogueDuProcessus(),
): EmblemeResolu | undefined {
  const embleme = ligneDeGardeRobe('embleme', reference?.id, cat);
  return embleme ? { id: embleme.id } : undefined;
}
