/** La ville tenue, lue et redistribuée entre ses secteurs, sans la page. */
import type { Etat } from './contrat';
import type { Batiment, Decor, Emprise, SecteurTrace, TourelleDeToit } from '../documentEmprises';
import type { OperationsDuTrace } from '../../../src/hote/traceDeVille';

const aplaties = new WeakMap<Etat, Emprise[]>();
/** Les emprises de tous les secteurs de `etat`, dans leur ordre, calculées une fois par état. */
export function emprisesDe(etat: Etat): Emprise[] {
  let emprises = aplaties.get(etat);
  if (!emprises) aplaties.set(etat, emprises = etat.secteurs.flatMap((s) => s.emprises));
  return emprises;
}
/** Les bâtiments habités de tous les secteurs de `etat`. */
export const batimentsDe = (etat: Etat): Batiment[] => etat.secteurs.flatMap((s) => s.batiments ?? []);
const SANS_SECTEUR = { emprises: [], decors: [] };
/** Jusqu'où (cases) une maison tient les décors d'un secteur qui n'en a aucune. */
const RUE_VOISINE = 20;
/** Le secteur du bâtiment `b` ; aucun si son emprise manque au tracé. */
export const secteurDuBatiment = (etat: Etat, b: Batiment) => etat.secteurs.find((s) => s.emprises.some((e) => e.id === b.emprises[0]));
/** Les décors, autour de `b`, de chaque secteur sans maison. */
function decorsSansMaison(etat: Etat, b: Batiment, secteur: SecteurTrace) {
  const coins = secteur.emprises.filter((e) => b.emprises.includes(e.id)).flatMap((e) => e.contour);
  return etat.secteurs.filter((s) => s !== secteur && s.decors.length && !s.emprises.some((e) => e.batisseur?.type === 'maisonMarchande'))
    .map((s) => ({ secteur: s, decors: s.decors.filter((d) => coins.some((c) => Math.hypot(c.x - d.pos.x, c.y - d.pos.y) < RUE_VOISINE)) })).filter(({ decors }) => decors.length);
}
const ouverts = new WeakMap<Batiment, { sources: SecteurTrace[]; tenu: Pick<SecteurTrace, 'emprises' | 'decors'> }>();
/** Les emprises du secteur de `b`, ses décors et ceux, autour de lui, des secteurs sans maison ; le même objet tant qu'ils ne changent pas. */
export function secteurOuvertPar(etat: Etat, b: Batiment): Pick<SecteurTrace, 'emprises' | 'decors'> {
  const secteur = secteurDuBatiment(etat, b);
  if (!secteur) return SANS_SECTEUR;
  const rue = decorsSansMaison(etat, b, secteur), sources = [secteur, ...rue.map((r) => r.secteur)], lu = ouverts.get(b);
  if (!rue.length) return secteur;
  if (lu && lu.sources.length === sources.length && lu.sources.every((s, i) => s === sources[i])) return lu.tenu;
  const tenu = { emprises: secteur.emprises, decors: [...secteur.decors, ...rue.flatMap((r) => r.decors)] };
  ouverts.set(b, { sources, tenu });
  return tenu;
}
/** Les secteurs de `etat` où `decors` remplace ceux de `secteurOuvertPar` : chacun reste à son secteur, un neuf va à celui de `b`. */
export function avecLesDecors(etat: Etat, b: Batiment, decors: Decor[]): SecteurTrace[] {
  const secteur = secteurDuBatiment(etat, b)!, suite = new Map(decors.map((d) => [d.id, d]));
  const rue = new Map(decorsSansMaison(etat, b, secteur).map((r) => [r.secteur, new Set(r.decors.map((d) => d.id))])), ailleurs = new Set([...rue.values()].flatMap((ids) => [...ids]));
  return etat.secteurs.map((s) => {
    if (s === secteur) return { ...s, decors: decors.filter((d) => !ailleurs.has(d.id)) };
    const siens = rue.get(s);
    if (!siens || s.decors.every((d) => !siens.has(d.id) || suite.get(d.id) === d)) return s;
    return { ...s, decors: s.decors.flatMap((d) => (siens.has(d.id) ? suite.get(d.id) ?? [] : d)) };
  });
}
/** Le secteur `secteur` et ses seuls bâtiments `batiments`. */
export function avecBatiments(secteur: SecteurTrace, batiments: Batiment[]): SecteurTrace {
  const suite: SecteurTrace = { ...secteur, batiments };
  if (!batiments.length) delete suite.batiments;
  return suite;
}
/** Vrai du secteur dont toutes les listes sont vides. */
export const estVide = (s: SecteurTrace) => ![s.emprises, s.decors, s.quais, s.pontons, s.courbesDeNiveau, s.terrasses, s.montees, s.sols].some((liste) => liste?.length);

/** Les secteurs de `etat` après un geste qui rend la liste aplatie `emprises` : chaque id retourne au secteur qui le
 *  portait, un id neuf va à la fin du secteur ouvert, un secteur dont la liste rend les mêmes objets garde le sien, une
 *  emprise retirée sort de son bâtiment (`sansLEmprise`), et un secteur ne sort que si toutes ses listes sont vides ; un
 *  secteur neuf naît à la fin. */
export function redistribuer(etat: Etat, emprises: Emprise[], sansLEmprise: OperationsDuTrace['batimentsSansLEmprise']): SecteurTrace[] {
  const secteurDe = new Map<string, string>();
  for (const secteur of etat.secteurs) for (const e of secteur.emprises) secteurDe.set(e.id, secteur.id);
  const listes = new Map<string, Emprise[]>(etat.secteurs.map((secteur) => [secteur.id, []]));
  for (const e of emprises) {
    const id = secteurDe.get(e.id) ?? etat.secteurOuvert;
    if (id === undefined) throw new Error(AUCUN_SECTEUR);
    const liste = listes.get(id);
    if (liste) liste.push(e);
    else listes.set(id, [e]);
  }
  const secteurs = etat.secteurs.flatMap((secteur): SecteurTrace[] => {
    const liste = listes.get(secteur.id)!;
    if (liste.length === secteur.emprises.length && liste.every((e, i) => e === secteur.emprises[i])) return [secteur];
    const gardees = new Set(liste.map((e) => e.id));
    const batiments = secteur.emprises.filter((e) => !gardees.has(e.id)).reduce((reste, e) => sansLEmprise(reste, e.id), secteur.batiments ?? []);
    const suite = avecBatiments({ ...secteur, emprises: liste }, batiments);
    return estVide(suite) ? [] : [suite];
  });
  const presents = new Set(etat.secteurs.map((secteur) => secteur.id));
  for (const [id, liste] of listes) if (!presents.has(id)) secteurs.push({ id, emprises: liste, decors: [] });
  return secteurs;
}

/** L'id libre dans `etat` d'un décor du type `prop` dans la maison `maison`, hors de ceux déjà `pris`. */
export function idDeDecorLibre(etat: Etat, maison: string, prop: string, pris: ReadonlySet<string> = new Set()): string {
  const racine = `${maison}-${prop}`, libre = (id: string) => !pris.has(id) && !etat.secteurs.some((s) => s.decors.some((d) => d.id === id));
  let n = 1;
  while (!libre(`${racine}-${n}`)) n++;
  return `${racine}-${n}`;
}

export const AUCUN_SECTEUR = 'Choisissez le secteur ouvert, où naît le tracé.';
export const pilierDe = (e?: Emprise) => e?.batisseur?.type === 'cloture' && e.batisseur.nature === 'pilierDeCloture' ? e.batisseur : undefined;
export function peutRelier(de: Emprise, vers: Emprise) {
  const cible = pilierDe(vers);
  return cible && vers.id !== de.id && cible.portailVers?.pilier !== de.id;
}
export function sansPortail(e: Emprise): Emprise {
  const pilier = pilierDe(e);
  if (!pilier?.portailVers) return e;
  const batisseur = { ...pilier };
  delete batisseur.portailVers;
  return { ...e, batisseur };
}
export function sansLiensOrphelins(emprises: Emprise[]) {
  const ids = new Set(emprises.map((e) => e.id));
  return emprises.map((e) => {
    const lien = pilierDe(e)?.portailVers;
    return lien && !ids.has(lien.pilier) ? sansPortail(e) : e;
  });
}

export function tourelles(e?: Emprise): readonly TourelleDeToit[] {
  return e?.batisseur?.type === 'maisonMarchande' ? e.batisseur.tourelles ?? [] : [];
}
