/**
 * Schéma de `doctrines.json` — les doctrines tactiques de l'IA de combat (MyEdO/game#5599) : le jeu de poids COMPLET
 * du cœur discrétionnaire (`chooseEnemyAction`, `src/noyau/monde/ai.ts`) et le seuil de repli d'une doctrine. Valeurs
 * maison de latitude d'IA : aucune règle ne les porte.
 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { enumNomme } from '../../grammaire/valeurs/enums';
import { nommerChamps } from '../../grammaire/meta';
import { conditionDe } from '../../grammaire/mecanique/conditions';

export const file = 'doctrines.json';
export const famille = 'entite';

/** Les grandeurs du cœur discrétionnaire, chacune nommée, avec ce qu'elle mesure. */
const grandeurSchema = enumNomme({
  damageDealt: 'Dégâts infligés',
  threat: 'Menace de la cible',
  killSecure: 'Achever',
  overkill: 'Acharnement',
  flankRear: 'Flanc ou dos',
  coverGain: 'Couvert gagné',
  highGround: 'Prise de hauteur',
  preferredRange: 'Portée préférée',
  approachDist: 'Distance d’approche',
  dangerAvoid: 'Évitement du danger',
  cohesion: 'Cohésion',
  objectif: 'Objectif de la bataille',
}, {
  damageDealt: 'Par Blessure espérée infligée à la cible ce tour',
  threat: 'Dégâts que la cible peut infliger, pondérés par sa portée et sa fragilité',
  killSecure: 'Prime quand les dégâts espérés couvrent les Blessures restantes de la cible',
  overkill: 'Malus pour frapper une cible déjà neutralisée',
  flankRear: 'Prime pour frapper hors du champ de vision avant de la cible',
  coverGain: 'Par cran de couvert gagné en se déplaçant',
  highGround: 'Prime pour frapper une cible en contrebas, malus pour la frapper d’en bas',
  preferredRange: 'Prime quand la case d’arrivée respecte la portée de l’arme',
  approachDist: 'Malus par case qui reste à fermer après un déplacement',
  dangerAvoid: 'Malus par Blessure espérée que les héros infligeraient depuis la case d’arrivée',
  cohesion: 'Malus quand la case d’arrivée isole de l’escouade',
  objectif: 'Par case de route gagnée vers le but au sol de l’objectif, ou qu’un départ en ferait perdre',
});

const poidsSchema = z.record(grandeurSchema, z.number());

/** Quand la sélection de l'IA retient une doctrine : la première dont la Condition est vraie, de la plus haute priorité à la plus basse.
 *  Le porteur est `caster` ; l'adversaire que lit `unAdversaire`, `target`. */
const choixSchema = nommerChamps(z.strictObject({
  priorite: z.number().int().positive(),
  when: conditionDe({ 'condition.unAdversaire': 'admis' }),
}), {
  priorite: { label: 'Priorité', hint: 'La plus haute est essayée la première' },
  when: { label: 'Quand' },
});

const doc = document(
  'doctrines',
  famille,
  {
    choix: choixSchema.optional(),
    poids: poidsSchema,
    retreatBelow: z.number().gt(0).lt(1).optional(),
    soutien: z.number().int().positive().optional(),
  },
  {
    choix: { label: 'Choix', hint: 'Absent : la doctrine ne vaut que posée sur un combattant' },
    poids: { label: 'Poids', hint: 'Le poids de chaque grandeur dans l’utilité d’une action' },
    retreatBelow: { label: 'Repli sous', hint: 'Fraction des Blessures sous laquelle un combattant non Bestial et non Engagé se replie ; absent : aucun repli' },
    soutien: { label: 'Soutien', hint: 'Cases qui séparent au plus un combattant de qui le soutient quand il court vers l’adversaire ; absent : il y court seul' },
  },
  {
    codex: { keys: ['doctrines'] },
    edit: { dataset: 'doctrines' },
  },
  {
    exiges: ['maison'],
    provenanceExclusive: true,
    affinerDataset: (dataset) => dataset.superRefine((v, ctx) => {
      const choix = (v as { choix?: z.output<typeof choixSchema> }[]).flatMap((d) => (d.choix ? [d.choix] : []));
      if (new Set(choix.map((c) => c.priorite)).size < choix.length) ctx.addIssue({ code: 'custom', message: `${file} : deux doctrines ont la même priorité, leur ordre ne se décide pas.` });
      if (!choix.some((c) => c.when.kind === 'always')) ctx.addIssue({ code: 'custom', message: `${file} : aucune doctrine ne se choisit « Toujours » ; un combattant sans signal n’en aurait aucune.` });
    }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
