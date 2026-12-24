/**
 * LE TEST ÉTENDU D'UNE ACTIVITÉ (MyEdO/game#7464) : par Étape de voyage, ou jusqu'à l'ouvrage qu'elle fait
 * (`activities.json`) ; et le barème de prix qui cote un ouvrage (`regles.json`). LDB 12 l.170-185 ; LDB 23 l.74-102 ;
 * CRB 048 l.98-127
 */
import { z } from 'zod';
import { structureDuDomaine } from './interne/domaine';
import { executeesDe } from './mecanique';
import { nommerChamps } from './meta';
import { ref, refOuSpec } from './ref';
import { availabilitySchema, difficultySchema, echelonDeStatutSchema, enumNomme } from './valeurs';

const admission = (raison: string) => ({ raison, ticket: 7464 });

/** Le barème qui cote un ouvrage à son prix et à sa Disponibilité. LDB 23 l.76-93 ; CRB 048 l.100-119 */
export const baremeDOuvrageSchema = structureDuDomaine(nommerChamps(z.strictObject({
  dr: z.array(structureDuDomaine(nommerChamps(z.strictObject({ echelon: echelonDeStatutSchema, dr: z.number().int().positive() }), {
    echelon: { label: 'Échelon' }, dr: { label: 'DR requis' },
  }), admission('les DR d’un échelon de prix : seul un barème d’ouvrage les déclare')))
    .refine((l) => l.length === echelonDeStatutSchema.options.length && new Set(l.map((x) => x.echelon)).size === l.length, { message: 'Un barème donne les DR de chaque échelon, une seule fois.' }),
  difficulte: z.record(availabilitySchema, difficultySchema),
  pctDuPrix: z.number().int().min(0),
}), {
  dr: { label: 'DR par prix courant', hint: 'Les DR du Test étendu, selon la pièce la plus forte du prix de l’objet' },
  difficulte: { label: 'Difficulté par Disponibilité' },
  pctDuPrix: { label: 'Matériaux (% du prix)', hint: 'Part du prix de l’objet que coûtent ses matériaux' },
}), admission('le barème de prix d’un ouvrage : seule sa fiche de `regles.json` le déclare'));

/** Les réserves où un ouvrage prend les Qualités qu'il vise (`qualitesDesViviers`, `src/engine/activities.ts`). */
export const vivierDOuvrageSchema = enumNomme({
  atoutDObjet: 'Atouts d’objet', defautDObjet: 'Défauts d’objet', capaciteMagique: 'Capacités magiques', matiere: 'Matières', rune: 'Runes naines',
});

/** Ce que chaque Qualité visée d'un vivier fait aux DR de l'ouvrage. LDB 23 l.95 ; CRB 048 l.127 */
const qualitesDOuvrageSchema = structureDuDomaine(nommerChamps(z.strictObject({
  vivier: vivierDOuvrageSchema,
  dr: z.number().int().optional(),
  moitie: z.literal(true).optional(),
}).refine((q) => q.dr === undefined || q.moitie === undefined, { path: ['moitie'], message: 'Une Qualité ajoute ses DR ou diminue le total de moitié, jamais les deux.' }), {
  vivier: { label: 'Vivier' },
  dr: { label: 'DR ajoutés', hint: 'Par Qualité visée' },
  moitie: { label: 'Total diminué de moitié', hint: 'À chaque Qualité visée, arrondi au supérieur' },
}), admission('ce qu’une Qualité visée fait aux DR d’un ouvrage : seule une Activité le déclare'));

/** L'ouvrage que fait une Activité : l'objet, sa cote et les Qualités qu'il vise, comptées dans l'ordre de la liste. */
export const ouvrageSchema = structureDuDomaine(nommerChamps(z.strictObject({
  objet: enumNomme({ catalogue: 'Du catalogue', possede: 'Possédé' }),
  cote: structureDuDomaine(nommerChamps(z.strictObject({
    par: enumNomme({ prix: 'Prix de l’objet', entree: 'Qualité visée' }),
    bareme: ref('regle').optional(),
    difficulte: z.record(enumNomme({ ordinaire: 'Ordinaire', majeure: 'Majeure' }), difficultySchema).optional(),
  }).refine((c) => (c.par === 'prix') === (c.bareme !== undefined), { path: ['bareme'], message: 'Une cote au prix, et elle seule, a un barème.' })
    .refine((c) => (c.par === 'entree') === (c.difficulte !== undefined), { path: ['difficulte'], message: 'Une cote à la Qualité visée, et elle seule, déclare ses Difficultés.' }), {
    par: { label: 'Cotée par' },
    bareme: { label: 'Barème', hint: 'La règle qui porte les DR, la Difficulté et la part du prix' },
    difficulte: { label: 'Difficulté de la Qualité visée', hint: 'Ordinaire, ou majeure (rune maîtresse) ; ses DR sont ceux de sa fiche' },
  }), admission('la cote d’un ouvrage : seule une Activité la déclare')),
  qualites: z.array(qualitesDOuvrageSchema)
    .refine((qs) => new Set(qs.map((q) => q.vivier)).size === qs.length, { message: 'Un vivier ne se déclare qu’une fois.' }),
  /** DPG 33 l.19 */
  outilsDe: refOuSpec('skill').optional(),
}).refine((o) => (o.objet === 'possede') === (o.cote.par === 'entree'), { path: ['cote', 'par'], message: 'Un objet possédé, et lui seul, se cote à la Qualité visée.' })
  .refine((o) => (o.objet === 'possede') === (o.qualites.length === 1 && o.qualites[0]?.vivier === 'rune'), { path: ['qualites'], message: 'Un objet possédé vise le seul vivier des runes, qu’aucun autre ouvrage ne vise.' })
  .refine((o) => !o.qualites.some((q) => q.vivier === 'rune' && (q.dr !== undefined || q.moitie)), { path: ['qualites'], message: 'Une rune se cote par sa fiche.' }), {
  objet: { label: 'Objet', hint: 'Il naît du catalogue, ou reçoit la Qualité visée' },
  cote: { label: 'Cote' },
  qualites: { label: 'Qualités visées', hint: 'Comptées dans l’ordre de la liste' },
  outilsDe: { label: 'Métier des outils', hint: 'Le Métier dont il faut les outils et l’atelier ; absent, celui du Test' },
}), admission('l’ouvrage d’une Activité : seule `activities.json` le déclare'));

/** Le Test étendu d'une Activité : les DR requis par Étape, ou une réussite à chacune (`reussiteParEtape`), et ce que
 *  l'achèvement applique à l'auteur du jet qui atteint la cible, ou l'ouvrage à faire. LDB 12 l.170-185 ; EDOC 08 l.161 ;
 *  LSS 36 l.31 ; LDB 23 l.74-102 */
export const testEtenduDActiviteSchema = z.union([
  structureDuDomaine(nommerChamps(z.strictObject({ drPerStage: z.number().optional(), reussiteParEtape: z.literal(true).optional(), acheve: executeesDe().optional() })
    .refine((e) => (e.drPerStage === undefined) !== (e.reussiteParEtape === undefined), { error: 'Un Test étendu d’Étape compte ses DR ou une réussite par Étape, l’un des deux.' }), {
    drPerStage: { label: 'DR par étape' },
    reussiteParEtape: { label: 'une réussite à chaque Étape' },
    acheve: { label: 'à l’achèvement' },
  }), admission('le Test étendu par Étape : seule une Activité de voyage le déclare')),
  structureDuDomaine(nommerChamps(z.strictObject({ ouvrage: ouvrageSchema }), { ouvrage: { label: 'Ouvrage' } }),
    admission('le Test étendu d’un ouvrage : seule une Activité le déclare')),
]);
