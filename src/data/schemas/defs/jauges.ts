/**
 * Schéma de `jauges.json` — les JAUGES nommées : un score que son `porteur` tient (`JaugesPortees`,
 * `src/engine/jauges.ts`), né à sa `base` et déplacé par l'op `jauge`, d'une variation libre ou d'un de ses `facteurs`.
 * `uneFois`, `cadence`, `groupe` d'un facteur (valeur `maison` de l'entrée) : `compterLeFacteur`, `noterLeFacteur`.
 * `paliers` : `palierDeLaJauge`, leurs `passive` par `passifsDesJauges` et `passifsDesJaugesDuPersonnage`. MDG 14 l.141-202 ; MDG 15 l.85, l.97-124
 */
import { z } from 'zod';
import { document } from '../grammaire/document';
import { listeCle } from '../grammaire/collection-cle';
import { facteurDeJaugeSchema } from '../grammaire/jauge';
import { palierDeJaugeSchema } from '../grammaire/palierDeJauge';
import { ecartsDeCouverture, enumNomme, periodeDHorlogeSchema } from '../grammaire/valeurs';

export const file = 'jauges.json';
export const famille = 'entite';

const doc = document(
  'jauges',
  famille,
  {
    porteur: enumNomme({ navire: 'Navire', personnage: 'Personnage' }),
    base: z.number().int(),
    uneFois: z.literal(true).optional(),
    cadence: periodeDHorlogeSchema.optional(),
    facteurs: listeCle(facteurDeJaugeSchema, 'id', { espace: {} }),
    paliers: listeCle(palierDeJaugeSchema, 'id').optional(),
  },
  {
    porteur: { label: 'Porteur', hint: 'Qui tient la jauge' },
    base: { label: 'Base', hint: 'Le score de départ' },
    uneFois: { label: 'Chaque facteur une seule fois', hint: 'Un facteur déjà compté sur un porteur n’y compte plus' },
    cadence: { label: 'Recalcul périodique', hint: 'Les facteurs se notent, puis se tirent ensemble au terme de chaque période ; sans elle, un facteur joue aussitôt' },
    facteurs: { label: 'Facteurs', hint: 'Ce qui déplace la jauge, chacun de son effet en dés signés ; dans un même groupe un seul compte : le meilleur effet obtenu, ou le dernier noté d’une jauge à recalcul périodique' },
    paliers: { label: 'Paliers', hint: 'Les effets passifs du porteur selon son score, d’un seul tenant ; une borne extrême chiffrée arrête le score' },
  },
  {
    codex: { keys: ['jauges'] },
    edit: { dataset: 'jauges' },
  },
  {
    exiges: ['source'],
    espace: { discriminant: 'porteur' },
    affinerEntree: (entree) => entree.superRefine((v, ctx) => {
      const { id, porteur, base, uneFois, cadence, facteurs, paliers } = v as {
        id: string; porteur: 'navire' | 'personnage'; base: number; uneFois?: true; cadence?: unknown; facteurs: { groupe?: string }[];
        paliers?: { id: string; min: number | null; max: number | null; parRole?: unknown }[];
      };
      if (uneFois && cadence) ctx.addIssue({ code: 'custom', path: ['uneFois'], message: 'Une jauge à recalcul périodique rejoue ses facteurs : « une seule fois » ne s’y combine pas.' });
      if (!uneFois && !cadence) facteurs.forEach((f, i) => {
        if (f.groupe !== undefined) ctx.addIssue({ code: 'custom', path: ['facteurs', i, 'groupe'], message: 'Un groupe non cumulatif exige une jauge où chaque facteur compte une seule fois, ou à recalcul périodique.' });
      });
      if (!paliers) return;
      if (porteur === 'personnage') paliers.forEach((p, i) => {
        if (p.parRole) ctx.addIssue({ code: 'custom', path: ['paliers', i, 'parRole'], message: 'Seule une jauge de navire donne des effets aux titulaires de rôles.' });
      });
      const bornes = [...paliers].sort((a, b) => (a.min ?? -Infinity) - (b.min ?? -Infinity));
      const [bas, haut] = [bornes[0]?.min ?? 'ouverte', bornes[bornes.length - 1]?.max ?? 'ouverte'] as const;
      const ecarts = ecartsDeCouverture(paliers, bas, haut, (p) => `le palier « ${p.id} »`);
      if ((bas !== 'ouverte' && base < bas) || (haut !== 'ouverte' && base > haut)) ecarts.push(`la base ${base} est hors des paliers`);
      if (ecarts.length) ctx.addIssue({ code: 'custom', path: ['paliers'], message: `jauges.json : les paliers de « ${id} » ne couvrent pas son score d'un seul tenant — ${ecarts.join(' ; ')}.` });
    }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
