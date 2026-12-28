/** Les entrées JSON des méthodes du pont, lues et refusées à leur frontière. */
import { type Catalogue, type Composition, type LectureAuSchema, type SessionDEdition, lireComposition } from '../../../src/noyau';
import { ErreurDeGeste, valider } from '../../../src/hote/partie';
import { estObjet } from '../../../src/lib/objet.mjs';

/** La valeur de `lu`, le champ `champ` de l'entrée de `methode` lu par le noyau ; refusée en `validation`, chaque faute à
 *  son chemin. */
export function valeurLue<T>(methode: string, champ: string, lu: LectureAuSchema<T>): T {
  if (lu.ok) return lu.valeur;
  throw new ErreurDeGeste('validation', `${methode} : ${champ}, ${lu.fautes.map(({ chemin, message }) => `${chemin.join('.') || '(racine)'} : ${message}`).join(' ; ')}`);
}

/** La composition `brut` de `methode`, lue par le noyau sous `cat` (`lireComposition`). */
export const compositionDe = (methode: string, brut: unknown, cat: Catalogue): Composition => valeurLue(methode, 'composition', lireComposition(brut, cat));

/** L'entrée d'une méthode : l'objet JSON de `json` (aucune entrée, ou `null` : `{}`), dont chaque clé est l'une de ses
 *  `cles`. */
export function entreeDe(methode: string, json: string | null | undefined, cles: readonly string[] | ((e: Record<string, unknown>) => readonly string[])): Record<string, unknown> {
  if (json == null) return {};
  let entree: unknown;
  try {
    entree = JSON.parse(json);
  } catch {
    throw new ErreurDeGeste('validation', `${methode} : entrée JSON illisible`);
  }
  valider(estObjet(entree), `${methode} : l’entrée est un objet JSON`);
  const e = entree as Record<string, unknown>;
  const admises = typeof cles === 'function' ? cles(e) : cles;
  const enTrop = Object.keys(e).filter((k) => !admises.includes(k));
  valider(!enTrop.length, `${methode} : ${enTrop.join(', ')} hors de l’entrée (${admises.length ? `clés : ${admises.join(', ')}` : 'aucune clé'})`);
  return e;
}

/** L'index des chapitres du `Source/` que porte `texte`, le texte que sert le poste (`servir.mjs`, `source/manifest.json`) :
 *  du JSON, par livre son sigle et ses chapitres, chacun sa graphie et son titre. */
export function manifesteServi(texte: unknown): NonNullable<SessionDEdition['source']['manifeste']> {
  valider(typeof texte === 'string', 'manifeste, le texte de l’index des chapitres que sert le poste');
  let lu: unknown;
  try {
    lu = JSON.parse(texte as string);
  } catch {
    throw new ErreurDeGeste('validation', 'manifeste, JSON illisible');
  }
  const chapitre = (c: unknown) => estObjet(c) && typeof c.ch === 'string' && typeof c.titre === 'string';
  const livre = (l: unknown) => estObjet(l) && typeof l.abbr === 'string' && Array.isArray(l.chapitres) && l.chapitres.every(chapitre);
  valider(estObjet(lu) && Object.values(lu).every(livre), 'manifeste, par livre { abbr, chapitres: { ch, titre }[] }');
  return lu as NonNullable<SessionDEdition['source']['manifeste']>;
}
