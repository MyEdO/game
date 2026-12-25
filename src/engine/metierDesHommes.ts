/**
 * LE MÉTIER DES HOMMES EN NOMBRE (MyEdO/game#7709) : la recrue qui remplace un homme d'un profil, et le profil que ses hommes prennent en montant d'un niveau de
 * leur carrière. PUR.
 */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import type { EffectifDuLieu } from '../data/schemas/grammaire/effectif';
import { avecLesHommes, nombreDHommes, POSTES_DU_LIEU, troupesDe, type HommeDuLieu } from './effectifs';

type Profil = HommeDuLieu['id'];

/** Le niveau de carrière d'une recrue. */
export const NIVEAU_DE_RECRUE = 1;
/** Le dernier niveau de carrière d'un homme du rang, le gradé d'une troupe : au-delà, il commande le poste. Valeur maison. */
const NIVEAU_DU_RANG = 3;
/** Les hommes qu'il faut à un poste pour un gradé. EERC 128 l.11, valeur maison */
const HOMMES_PAR_GRADE = 10;

/** Le niveau de carrière des hommes du profil `id` ; `undefined` : il n'a pas de carrière. PUR. */
export const niveauDuProfil = (id: Profil, cat: Catalogue): number | undefined => entreeDe('creatures', id, cat)?.carriere?.niveau;

/** Les profils de la carrière et de l'espèce (`grantGroups`) du profil `id`, au niveau `niveau`, ceux de ses milieux d'abord, puis ceux de son livre. PUR. */
function auNiveau(id: Profil, niveau: number, cat: Catalogue): Profil[] {
  const profil = entreeDe('creatures', id, cat);
  if (!profil?.carriere) return [];
  const proche = (c: typeof profil): number => (c.milieux?.some((m) => profil.milieux?.includes(m)) ? 2 : 0) + (c.source.book === profil.source.book ? 1 : 0);
  return collectionDuCatalogue('creatures', cat)
    .filter((c) => c.carriere?.id === profil.carriere!.id && c.carriere.niveau === niveau && c.grantGroups?.some((g) => profil.grantGroups?.includes(g)))
    .sort((a, b) => proche(b) - proche(a)).map((c) => c.id as Profil);
}

/** La recrue qui prend la place d'un homme du profil `id` : le premier niveau de sa carrière ; lui-même, faute d'un tel profil. PUR. */
export const recrueDe = (id: Profil, cat: Catalogue): Profil => auNiveau(id, NIVEAU_DE_RECRUE, cat)[0] ?? id;

/** Des hommes d'un poste qui montent d'un niveau, de leur profil au profil `vers`. */
export interface Montee extends HommeDuLieu { readonly vers: Profil; readonly nombre: number }

/** Les hommes de l'effectif `e` qui montent d'un niveau, `combien(troupe)` par troupe et `max` en tout : au profil que leur poste compte déjà, sinon au premier de
 *  `auNiveau` ; un poste n'a qu'un homme sur `HOMMES_PAR_GRADE` au niveau `NIVEAU_DU_RANG`, arrondi au-dessus, et nul ne monte au-delà. PUR. */
export function montees(e: EffectifDuLieu, combien: (t: HommeDuLieu & { readonly nombre: number; readonly niveau: number }) => number, cat: Catalogue, max = Infinity): Montee[] {
  let reste = max;
  const grades = new Map(POSTES_DU_LIEU.map((poste) => [poste, (e[poste] ?? []).reduce((n, t) => n + ((niveauDuProfil(t.id, cat) ?? 0) >= NIVEAU_DU_RANG ? t.nombre : 0), 0)]));
  return troupesDe(e).flatMap((t) => {
    const niveau = niveauDuProfil(t.id, cat);
    if (niveau === undefined || niveau >= NIVEAU_DU_RANG) return [];
    const suivants = auNiveau(t.id, niveau + 1, cat);
    const vers = suivants.find((id) => e[t.poste]?.some((x) => x.id === id)) ?? suivants[0];
    const gradee = niveau + 1 === NIVEAU_DU_RANG;
    const places = gradee ? Math.ceil(nombreDHommes(e, t.poste) / HOMMES_PAR_GRADE) - grades.get(t.poste)! : Infinity;
    const nombre = Math.min(t.nombre, combien({ ...t, niveau }), places, reste);
    if (vers === undefined || nombre <= 0) return [];
    reste -= nombre;
    if (gradee) grades.set(t.poste, grades.get(t.poste)! + nombre);
    return [{ poste: t.poste, id: t.id, vers, nombre }];
  });
}

/** L'effectif `e` après les montées `m`. PUR. */
export const apresLesMontees = (e: EffectifDuLieu, m: readonly Montee[]): EffectifDuLieu =>
  m.reduce((x, { poste, id, vers, nombre }) => avecLesHommes(avecLesHommes(x, { poste, id }, -nombre), { poste, id: vers }, nombre), e);
