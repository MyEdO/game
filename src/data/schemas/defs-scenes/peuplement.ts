/**
 * LE PEUPLEMENT D'UNE VILLE (`src/scenes/peuplements/<ville>.json`, MyEdO/game#8166) : ses quartiers, ce qu'on y fait pour vivre et combien s'y logent. Qui loge où
 * et qui tient quoi s'en déduit sur ses maisons (`peupler`, `src/noyau/monde/ville/peupler.ts`). Chaque ville inscrit son fichier par un module voisin.
 */
import { z } from 'zod';
import { metierDeMaisonSchema } from '../grammaire/bati';
import { listeCle } from '../grammaire/collection-cle';
import type { Sortie } from '../grammaire/journee-type';
import { document } from '../grammaire/document';
import { posteDuLieuSchema } from '../grammaire/effectif';
import { nommerChamps, nommerNoeud } from '../grammaire/meta';
import { ref, refs, specRef } from '../grammaire/ref';
import { sexeSchema, slotSchema } from '../grammaire/valeurs/apparence';
import { enumNomme } from '../grammaire/valeurs/enums';
import { coiffureEtPiecesSchema } from '../defs/personnages/presets-de-personnage';

const TECHNIQUE = { regime: 'technique' } as const, DESIGNATION = { regime: 'designation' } as const;
const REPLIQUE = { regime: 'narration', horsContrat: { motif: 'sans-saisie-campagne', preuve: 'src/noyau/monde/ville/figurants.ts' } } as const;
const identifiant = z.string().min(1);
const adresses = z.array(identifiant).min(1);
/** Les adresses d'une sortie ; aucune, on reste à table chez soi, ou l'on va au logeur et aux portes du quartier. */
const lieux = z.array(identifiant);
const oui = z.literal(true);

/** Un endroit où s'exerce un métier, essayé dans l'ordre : les ateliers de ces métiers de maison ; des adresses du guide ; une tournée de l'une à l'autre ; la maison
 *  d'un maître ; chez soi ; un poste en armes de la carte, pour sa part de l'effectif ; hors les murs. */
const lieuDExerciceSchema = z.union([
  nommerChamps(z.strictObject({ ateliers: z.array(metierDeMaisonSchema).min(1) }), { ateliers: { label: 'ateliers' } }),
  nommerChamps(z.strictObject({ adresses }), { adresses: { label: 'adresses', texte: TECHNIQUE } }),
  nommerChamps(z.strictObject({ tournee: adresses }), { tournee: { label: 'tournée', texte: TECHNIQUE } }),
  nommerChamps(z.strictObject({ maitre: oui }), { maitre: { label: 'chez un maître' } }),
  nommerChamps(z.strictObject({ domicile: oui }), { domicile: { label: 'chez soi' } }),
  nommerChamps(z.strictObject({ armes: posteDuLieuSchema, part: z.number().positive().max(1) }), { armes: { label: 'poste en armes' }, part: { label: 'part de l’effectif' } }),
  nommerChamps(z.strictObject({ hors: oui }), { hors: { label: 'hors les murs' } }),
]);

const habitantsSchema = listeCle(nommerChamps(z.strictObject({ quartier: identifiant, count: z.number().int().min(1) }), {
  quartier: { label: 'quartier', texte: TECHNIQUE }, count: { label: 'habitants' },
}), 'quartier');

const poids = z.number().positive();
/** Les peuples d'un quartier ou d'un métier, chacun à son poids. */
const partsDesPeuplesSchema = z.array(nommerChamps(z.strictObject({ race: ref('race'), poids }), { race: { label: 'peuple' }, poids: { label: 'poids' } })).min(1);

/** Un habit entier par sexe, un à chacun, et les couleurs où chacun prend celle de chaque emplacement. */
const tenueSchema = nommerChamps(z.strictObject({
  id: identifiant,
  label: z.string().min(1),
  habits: z.record(sexeSchema, z.array(coiffureEtPiecesSchema).min(1)),
  etoffes: z.partialRecord(slotSchema, z.array(ref('material', undefined, 'couleur')).min(1)),
}), {
  id: { label: 'identifiant', texte: TECHNIQUE },
  label: { label: 'nom', texte: DESIGNATION },
  habits: { label: 'habits par sexe', hint: 'Chacun porte l’un d’eux' },
  etoffes: { label: 'étoffes', hint: 'Par emplacement de palette, les couleurs où chacun prend la sienne' },
});

/** La carrure d'un peuple et ses coiffures ; sa Taille, ses yeux et ses cheveux sont ceux de sa race. */
const peupleSchema = nommerChamps(z.strictObject({
  race: ref('race'),
  stature: poids.optional(),
  largeurRelative: poids.optional(),
  teteRelative: poids.optional(),
  coiffures: z.record(sexeSchema, z.array(nommerChamps(z.strictObject({ poids, coiffure: ref('gardeRobe', undefined, 'coiffure').optional() }), { poids: { label: 'poids' }, coiffure: { label: 'coiffure' } })).min(1)),
}), {
  race: { label: 'peuple' },
  stature: { label: 'stature', hint: 'Part de la Taille de sa race ; vide, toute' },
  largeurRelative: { label: 'carrure', hint: 'Rapportée à celle du modèle ; vide, la même' },
  teteRelative: { label: 'tête', hint: 'Rapportée à celle du modèle ; vide, la même' },
  coiffures: { label: 'coiffures par sexe', hint: 'Une ligne sans coiffure garde celle du modèle' },
});

/** Les liens communs à un métier et à une situation sans métier. */
const champsDeVie = {
  id: identifiant,
  label: z.string().min(1),
  labelF: z.string().min(1).optional(),
  tenue: identifiant,
  sexe: sexeSchema.optional(),
  age: enumNomme({ enfant: 'De cinq à quatorze ans', jeune: 'Jeune', ancien: 'Âgé' }).optional(),
  peuples: partsDesPeuplesSchema.optional(),
  repliques: z.array(z.string().min(1)).min(1),
  habitants: habitantsSchema,
  journees: z.array(identifiant).min(1),
  loge: enumNomme({ 'sur-place': 'À l’ouvrage', dehors: 'Dans la rue', auberge: 'À l’auberge' }).optional(),
  gens: oui.optional(),
};
const METAS_DE_VIE = {
  id: { label: 'identifiant', texte: TECHNIQUE },
  label: { label: 'nom', texte: DESIGNATION },
  labelF: { label: 'nom féminin', texte: DESIGNATION },
  tenue: { label: 'tenue', texte: TECHNIQUE },
  sexe: { label: 'sexe', hint: 'Vide : l’un ou l’autre' },
  age: { label: 'âge', hint: 'Vide : adulte' },
  peuples: { label: 'peuples', hint: 'Vide : ceux de son quartier' },
  repliques: { label: 'répliques', texte: REPLIQUE },
  habitants: { label: 'habitants par quartier' },
  journees: { label: 'journées types', hint: 'Une par équipe : les tenants d’un même poste se les partagent', texte: TECHNIQUE },
  loge: { label: 'logement', hint: 'Vide : un logis de son quartier' },
  gens: { label: 'a des domestiques' },
} as const;

const quartierSchema = nommerChamps(z.strictObject({
  id: identifiant,
  secteurs: z.array(identifiant).min(1),
  sorties: nommerChamps(z.strictObject({ taverne: lieux, temple: lieux, marche: lieux, promenade: lieux, jeu: lieux, aumone: lieux }), {
    taverne: { label: 'taverne', texte: TECHNIQUE }, temple: { label: 'temple', texte: TECHNIQUE }, marche: { label: 'marché', texte: TECHNIQUE },
    promenade: { label: 'promenade', texte: TECHNIQUE }, jeu: { label: 'jeu', texte: TECHNIQUE }, aumone: { label: 'où l’on donne', hint: 'Où mangent ceux qui n’ont rien', texte: TECHNIQUE },
  }) satisfies z.ZodType<Record<Sortie, string[]>>,
  residence: identifiant.optional(),
  postes: z.partialRecord(posteDuLieuSchema, adresses).optional(),
  peuples: partsDesPeuplesSchema.optional(),
}), {
  id: { label: 'lieu de la carte', texte: TECHNIQUE },
  secteurs: { label: 'secteurs', texte: TECHNIQUE },
  sorties: { label: 'sorties' },
  residence: { label: 'résidence', hint: 'Où servent les domestiques d’un quartier sans maître', texte: TECHNIQUE },
  postes: { label: 'postes en armes', hint: 'Où tient chaque poste ; vide, une ronde de ses adresses', texte: TECHNIQUE },
  peuples: { label: 'peuples', hint: 'Vide : le premier de la ville' },
});

const metierSchema = nommerChamps(z.strictObject({
  ...champsDeVie,
  famille: z.string().min(1),
  career: ref('career'),
  specialite: specRef('skill').optional(),
  ou: z.array(lieuDExerciceSchema).min(1),
  facade: identifiant.optional(),
}), {
  ...METAS_DE_VIE,
  famille: { label: 'famille', texte: DESIGNATION },
  career: { label: 'carrière' },
  specialite: { label: 'spécialité', hint: 'Le Métier qu’il exerce ; vide, sa carrière n’en a pas' },
  ou: { label: 'où il s’exerce' },
  facade: { label: 'façade', hint: 'Le métier que croient les voisins', texte: TECHNIQUE },
});

const situationSchema = nommerChamps(z.strictObject({
  ...champsDeVie,
  menage: nommerNoeud(enumNomme({ conjoint: 'Conjoint', enfant: 'Enfant', ancien: 'Ancien', apprenti: 'Apprenti' }).optional(), { nom: 'place dans le ménage' }),
  ou: z.array(lieuDExerciceSchema).min(1).optional(),
}), {
  ...METAS_DE_VIE,
  menage: { label: 'place dans le ménage', hint: 'Vide : tient son propre ménage' },
  ou: { label: 'où l’on passe ses heures d’ouvrage' },
});

/** Les carrières du catalogue que nul n'exerce en ville, et pourquoi. */
const carrieresAbsentesSchema = nommerChamps(z.strictObject({ motif: z.string().min(1), carrieres: refs('career', { min: 1 }) }), {
  motif: { label: 'motif', texte: { regime: 'atelier', usage: 'pourquoi nul n’exerce ces carrières en ville' } }, carrieres: { label: 'carrières' },
});

export const peuplementDoc = document(
  'peuplement',
  'config',
  {
    quartiers: listeCle(quartierSchema, 'id'), metiers: listeCle(metierSchema, 'id'), situations: listeCle(situationSchema, 'id'),
    tenues: listeCle(tenueSchema, 'id'), peuples: z.array(peupleSchema).min(1), carrieresAbsentes: z.array(carrieresAbsentesSchema).min(1).optional(),
  },
  {
    quartiers: { label: 'Quartiers' }, metiers: { label: 'Métiers' }, situations: { label: 'Situations sans métier' },
    tenues: { label: 'Tenues' }, peuples: { label: 'Peuples', hint: 'Le premier est celui de la ville' },
    carrieresAbsentes: { label: 'Carrières absentes', hint: 'Dites, toute carrière du catalogue est d’un métier ou d’ici' },
  },
  {
    codex: {
      exempt: {
        raison: 'répartition des habitants d’une ville (conteneur d’application) : le Codex expose des fiches de règle ; les carrières que ses métiers exercent y sont exposées par leur propre document.',
      },
    },
    edit: { none: 'éditée par l’Atelier des villes, jamais par un formulaire du Codex' },
  },
  { provenanceExclusive: true },
);

export const peuplementSchema = peuplementDoc.schema;
export type Peuplement = z.output<typeof peuplementSchema>;
export type LieuDExercice = z.output<typeof lieuDExerciceSchema>;
