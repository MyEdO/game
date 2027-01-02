import { nommerChamps, nommerNoeud } from '../meta';
import { z } from 'zod';
import { STAKE_FORMS } from '../../../../engine/types';
import { refTypee } from '../ref';
import type { RefTypee } from '../ref';
import { enumNomme } from './enums';

/**
 * Forme déclarée d'un texte d'enjeu (`STAKE_FORMS`, `src/engine/types.ts`) — porte unique des defs
 * qui portent un enjeu (`stakes`, `activities`, `psychology`, `maneuvers`, `etats`). L'OPTIONALITÉ reste
 * au site : elle se décide par def, pas ici.
 */
export const stakeFormSchema = z.enum(STAKE_FORMS);

/** Issues annoncées avant le dé (#4574). Les citations et catalogues anciens restent lisibles. */
export const enjeuParIssueSchema = z.union([
  nommerNoeud(z.string(), { label: 'Texte libre' }),
  nommerNoeud(z.array(nommerChamps(z.strictObject({
      genre: enumNomme({ reussite: 'Réussite', echec: 'Échec', echecCritique: 'Échec critique',
        etendu: 'Test étendu', palier: 'Palier', regle: 'Règle' }),
      titre: z.string(),
      effet: z.string().min(1),
    }), { genre: { label: 'Nature' }, titre: { label: 'Intitulé' }, effet: { label: 'Effet annoncé' } })).min(1), { label: 'Issues du jet' }),
]);

/** Les espaces où le FOYER d'une règle peut vivre — l'entité qui la PORTE, `regle` (`regles.json`)
 *  n'étant que le foyer des règles de cadre (#1117, amendement A). */
export const typeDeFoyerSchema = enumNomme({
  regle: 'Règle de jeu',
  skill: 'Compétence',
  talent: 'Talent',
  etat: 'État',
  quality: 'Qualité',
  characteristic: 'Caractéristique',
  spell: 'Sort',
  psychology: 'État psychologique',
  symptome: 'Symptôme',
  navalTrait: 'Trait de navire',
});
export type TypeDeFoyer = z.infer<typeof typeDeFoyerSchema>;

/**
 * FOYER de la règle derrière un jet, une action ou une étape : `{ id, type }` (#2820) — la fiche que le
 * ⓘ ouvre. UNE graphie pour ses porteurs (`actions`, `activities`, `stakes`, `crew-test-types`), l'id
 * résolu AU PARSE dans l'espace de son type.
 */
export const foyerDeRegleSchema = refTypee(typeDeFoyerSchema);
export type FoyerDeRegle = RefTypee<TypeDeFoyer>;
