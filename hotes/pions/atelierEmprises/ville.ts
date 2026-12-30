/** La ville tenue, lue et redistribuée entre ses secteurs, sans la page. */
import type { Etat } from './contrat';
import type { Batiment, Emprise, SecteurTrace, TourelleDeToit } from '../documentEmprises';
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
export const SANS_SECTEUR = { emprises: [], decors: [] };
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
