/**
 * Mesure partagée des tests de valeurs neuves de l'atelier (#3059) : une valeur neuve parse son schéma,
 * hors des champs laissés à la saisie de l'auteur (sentinelle vide `''` ou champ absent).
 */
import type { z } from 'zod';
import { auChemin } from '../../../lib/objet.mjs';
import type { Catalogue } from './catalogue';
import type { LivreDeTest } from './catalogueDeTest.testkit';
import { parserSousCatalogue } from './references';

/** Champ laissé à la saisie de l'auteur : sentinelle vide ou absent. */
const aSaisir = (v: unknown): boolean => v === '' || v === undefined;

/** L'issue `i` tient-elle à un champ laissé à la saisie dans `valeur` : le sien, ou, d'une union, tous ceux d'une de ses variantes. */
const tientALaSaisie = (valeur: unknown, i: z.core.$ZodIssue): boolean =>
  aSaisir(auChemin(valeur, i.path)) || (i.code === 'invalid_union' && i.errors.some((v) => v.length > 0 && v.every((x) => tientALaSaisie(auChemin(valeur, i.path), x))));

/** Refus d'une valeur neuve hors des champs laissés à la saisie de l'auteur. */
export function refusHorsSentinelle(schema: z.ZodType<unknown>, valeur: unknown, cat: Catalogue): string[] {
  const r = parserSousCatalogue(schema, valeur, cat);
  if (r.success) return [];
  return r.error.issues.filter((i) => !tientALaSaisie(valeur, i)).map((i) => `${i.path.join('.')} : ${i.message}`);
}

const source = { book: 'livre-de-l-atelier-de-test', page: 1 };

export const OBJET_DE_L_ATELIER = {
  id: 'ration-du-banc-de-l-atelier', type: 'trappings', label: 'Ration de l’atelier', accord: 'feminin',
  categorie: 'trapping', subType: null, availability: null, qualities: [], price: null,
  source,
} satisfies NonNullable<LivreDeTest['trappings.json']>[number];

export const CLASSE_DE_L_ATELIER = {
  id: 'citadins', type: 'classes', label: 'Classe de l’atelier', trappings: [], source,
} satisfies NonNullable<LivreDeTest['classes.json']>[number];

export const CROISSANCE_DE_L_ATELIER = {
  id: 'croissance-de-l-atelier', type: 'croissances', label: 'Croissance de l’atelier',
  paliers: [{ id: 'premier-palier-de-l-atelier', taille: 2, prerequis: { kind: 'always' }, source }],
  source,
} satisfies NonNullable<LivreDeTest['croissances.json']>[number];
