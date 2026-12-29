/**
 * Schéma de `locations.json` — Lieux de la carte du monde, miroir strict de `LocationData`
 * (`src/data/index.ts`). `parent` désigne un autre Lieu (`ref('location')`), ou vaut `null` si racine.
 *
 * `prefix`/`suffix` : AUCUN consommateur mesuré dans `src/**` hors ce def, et `prefix` vaut `null`
 * sur 100 % des entrées — leur libellé d'atelier reste donc DESCRIPTIF de la forme, pas de l'usage
 * (aucune JSDoc d'origine ne les documentait). Champs candidats à la mort, pas à l'invention d'un
 * sens : #1540.
 */
import { z } from 'zod';
import { document, exigerLesProvenances } from '../../grammaire/document';
import { ref } from '../../grammaire/ref';
import { provenanceDeValeurSchema } from '../../grammaire/route';
import { releveSchema } from '../../grammaire/releveGeographique';
import { tailleDuLieuSchema } from '../../defs-scenes/worldmap';

export const file = 'locations.json';
export const famille = 'entite';

const doc = document(
  'locations',
  famille,
  {
    parent: ref('location').nullable(),
    prefix: z.string().nullable(),
    suffix: z.string().nullable(),
    taille: tailleDuLieuSchema.optional(),
    provenanceDeLaTaille: provenanceDeValeurSchema.optional(),
    releve: releveSchema.optional(),
  },
  {
    parent: { label: 'Lieu parent', inverseCodex: true, hint: 'Lieu englobant dans la hiérarchie de la carte ; absent = racine' },
    prefix: { label: 'Préfixe du nom', hint: 'Aucun consommateur mesuré, valeur nulle sur toutes les entrées' },
    suffix: { label: 'Suffixe du nom', hint: 'Aucun consommateur mesuré hors de ce document' },
    taille: { label: 'Taille', hint: 'Indice de Taille de la communauté (1 hameau, 2 village, 3 ville, 4 grande ville), MSRC 40 l.43-49' },
    provenanceDeLaTaille: { label: 'Provenance de la taille', hint: 'Le livre et la page, ou la raison maison de la Taille' },
    releve: { label: 'Relevé géographique', hint: 'La ligne que l’index géographique d’un livre donne au lieu : dirigeant, population, Richesse, production, garnison et milice' },
  },
  {
    codex: { keys: ['locations'] },
    edit: { dataset: 'locations' },
  },
  // Un lieu porte une seule provenance : la référence au livre, ou la raison maison du lieu relevé sur une carte. MyEdO/game#5702
  {
    provenanceExclusive: true,
    affinerEntree: (entree) => entree.superRefine(exigerLesProvenances([['taille', 'provenanceDeLaTaille', 'de la taille']])),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
