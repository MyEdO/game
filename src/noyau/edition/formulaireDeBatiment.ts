/**
 * LE FORMULAIRE D'UN BÂTIMENT tiré de son schéma (`batimentSchema`) : ce que l'éditeur de scène et l'Atelier des villes
 * règlent de son dedans, ses éléments neufs compris, et ce qu'une emprise renommée ou retirée change aux bâtiments.
 * MyEdO/game#7260
 */
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { idFrais } from '../../data/schemas/defs-scenes/ecritures-du-narratif';
import { batimentSchema, type Batiment } from '../../data/schemas/grammaire/batiment';
import type { ChoixDuContexte } from '../codex/editFields';
import { donneSur } from '../monde/batiment/plan';
import { variantesAChoisir } from '../valeursNeuves';
import type { SourceDeLEdition } from './adresseDeProse';
import {
  champsDuFormulaire,
  ecritureAuFormulaire,
  retraitAuFormulaire,
  type ChoixDuFormulaire,
  type EcritureDeValeur,
  type FormeDuFormulaire,
  type Segment,
} from './formulaire';

type Passage = NonNullable<Batiment['passages']>[number];
type Limite = NonNullable<Batiment['limites']>[number];
type Contour = NonNullable<Batiment['pieces']>[number]['contour'];

const pose = (valeur: unknown, libelle: string): ChoixDuContexte => ({ valeur, libelle, refus: null });
/** Un carré de `cote` mètres, d'où partent les tracés neufs. */
const carre = (cote: number): Contour => [{ x: 0, z: 0 }, { x: cote, z: 0 }, { x: cote, z: cote }, { x: 0, z: cote }];

/** Les variantes à choisir du passage `actuel` : tel quel, ou l'autre à la même place, sous le même identifiant ; sans lui, chacune neuve à l'origine. */
const variantesDuPassage = (actuel: Passage | undefined, cat: Catalogue): ChoixDuContexte[] =>
  variantesAChoisir(batimentSchema.shape.passages.unwrap().element, actuel, cat)!.map(({ valeur, libelle, courante }) => {
    if (courante) return pose(valeur, libelle);
    const { x, z } = actuel === undefined ? { x: 0, z: 0 } : actuel.type === 'volee' ? actuel.trajet[0] : actuel;
    const lieu = (valeur as Passage).type === 'volee' ? { trajet: [{ x, z }, { x: x + 4, z }] } : { x, z };
    return pose({ ...valeur as Passage, ...(actuel && { id: actuel.id, niveau: actuel.niveau }), ...lieu }, libelle);
  });

/** Les pièces où donne la porte `p`, qu'elle peut tromper ; aucune d'une ouverture sans battant. */
const piecesAuBord = (p: Passage | undefined, pieces: NonNullable<Batiment['pieces']>) =>
  p?.type === 'baie' && p.battant ? pieces.filter((q) => donneSur(p, { niveau: q.niveau, contour: q.contour.map(({ x, z }) => ({ x, y: z })) })) : [];

/** Les éléments neufs que le contexte du bâtiment `b` pose au rang qui suit le dernier de chacune de ses listes, les variantes d'un passage présent, les locaux d'une pièce et les pièces qu'une porte peut tromper. */
export function choixDuBatiment(b: Batiment, chemin: readonly Segment[], cat: Catalogue): readonly ChoixDuContexte[] | undefined {
  const [liste, rang, sous, rangSous, ...reste] = chemin;
  const { locaux = [], pieces = [], limites = [], passages = [] } = b, pris = elementsDuBatiment(b);
  if (reste.length) return undefined;
  if (sous !== undefined) {
    if (liste === 'pieces' && sous === 'local' && rangSous === undefined) return locaux.map(({ id, label }) => pose({ id }, label));
    if (liste === 'passages' && sous === 'derobee' && rangSous === undefined) return piecesAuBord(passages[rang as number], pieces).map(({ id, label }) => pose({ id }, label));
    const piece = liste === 'pieces' ? pieces[rang as number] : undefined;
    return piece && sous === 'vides' && rangSous === (piece.vides?.length ?? 0) ? [pose(carre(1), 'vide du plancher')] : undefined;
  }
  if (liste === 'passages' && passages[rang as number]) return variantesDuPassage(passages[rang as number], cat);
  const neuf = (l: Segment, n: number) => liste === l && rang === n;
  if (neuf('locaux', locaux.length)) return [pose({ id: idFrais('local', locaux, pris), label: `Local ${locaux.length + 1}` }, 'local')];
  if (neuf('pieces', pieces.length)) return [pose({ id: idFrais('piece', pieces, pris), label: `Pièce ${pieces.length + 1}`, niveau: 0, contour: carre(4) }, 'pièce')];
  if (neuf('passages', passages.length)) return variantesDuPassage(undefined, cat)
    .map(({ valeur, libelle }) => pose({ ...valeur as Passage, id: idFrais((valeur as Passage).type, passages, pris) }, libelle));
  if (neuf('limites', limites.length) && pieces.length) return variantesAChoisir(batimentSchema.shape.limites.unwrap().element, undefined, cat)!
    .map(({ valeur, libelle }) => pose({ ...valeur as Limite, entre: pieces.slice(0, 2).map((p) => p.id) }, libelle));
}

/** Un bâtiment ne porte aucune adresse de prose : aucun `Source/`. */
const SANS_SOURCE: SourceDeLEdition = { manifeste: null, chapitres: {} };
const FORME: FormeDuFormulaire = { noeud: batimentSchema, champs: Object.keys(batimentSchema.shape).filter((cle) => cle !== 'id' && cle !== 'emprises').map((cle) => [cle]), retraits: [] };

/** Ce dont un hôte tire les éléments du formulaire du bâtiment `b` (`elementsDuFormulaireTire`), sous le catalogue `cat`. */
export function formulaireDeBatiment(b: Batiment, cat: Catalogue) {
  const choix: ChoixDuFormulaire = (chemin) => choixDuBatiment(b, chemin, cat);
  return { champs: champsDuFormulaire(FORME, b, choix, SANS_SOURCE, cat), donnee: b, retire: retraitAuFormulaire(FORME, b, choix, cat), retraits: FORME.retraits, offerts: FORME.champs };
}

/** Le bâtiment `b` où `valeur` s'écrit au chemin `chemin` de son formulaire, ou son refus ; `valeur` absente retire le champ. */
export const ecritureDeBatiment = (b: Batiment, chemin: readonly Segment[], valeur: unknown, cat: Catalogue): EcritureDeValeur<Batiment> =>
  ecritureAuFormulaire(FORME, b, chemin, valeur, (c) => choixDuBatiment(b, c, cat), SANS_SOURCE, cat);

/** Les locaux, les pièces et les passages du bâtiment `b`, qui ne partagent aucun identifiant. */
const elementsDuBatiment = (b: Batiment): readonly { id: string }[] => [...b.locaux ?? [], ...b.pieces ?? [], ...b.passages ?? []];
export const idsDuBatiment = (b: Batiment): string[] => elementsDuBatiment(b).map((e) => e.id);

/** Le bâtiment `b` où le local, la pièce ou le passage `de` s'appelle `vers`, ce qui le cite avec lui ; tel quel si `vers` est vide ou pris. */
export function elementDuBatimentRenomme(b: Batiment, de: string, vers: string): Batiment {
  const pris = idsDuBatiment(b);
  if (!vers || !pris.includes(de) || pris.includes(vers)) return b;
  const id = (actuel: string) => (actuel === de ? vers : actuel);
  const renomme = <E extends { id: string }>(liste: readonly E[]): E[] => liste.map((e) => (e.id === de ? { ...e, id: vers } : e));
  return {
    ...b,
    ...(b.locaux && { locaux: renomme(b.locaux) }),
    ...(b.pieces && { pieces: renomme(b.pieces).map((p) => (p.local ? { ...p, local: { id: id(p.local.id) } } : p)) }),
    ...(b.limites && { limites: b.limites.map((l) => ({ ...l, entre: l.entre.map(id) })) }),
    ...(b.passages && { passages: renomme(b.passages) }),
  };
}

/** Les bâtiments où l'emprise `de` s'appelle `vers`. */
export const batimentsDeLEmpriseRenommee = (batiments: readonly Batiment[], de: string, vers: string): Batiment[] =>
  batiments.map((b) => (b.emprises.includes(de) ? { ...b, emprises: b.emprises.map((e) => (e === de ? vers : e)) } : b));

/** Les bâtiments sans l'emprise `id` : celui qu'elle faisait seule disparaît, celui d'une seule restante perd son nom. */
export const batimentsSansLEmprise = (batiments: readonly Batiment[], id: string): Batiment[] =>
  batiments.flatMap((b) => {
    if (!b.emprises.includes(id)) return [b];
    const { label, ...reste } = b, emprises = b.emprises.filter((e) => e !== id);
    return emprises.length ? [{ ...reste, emprises, ...(label !== undefined && emprises.length > 1 && { label }) }] : [];
  });
