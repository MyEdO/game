/**
 * Schéma de `doctrines.json` — les doctrines tactiques de l'IA de combat (MyEdO/game#5599) : le jeu de poids COMPLET
 * du cœur discrétionnaire (`chooseEnemyAction`, `src/noyau/monde/ai.ts`) et le seuil de repli d'une doctrine. Valeurs
 * maison de latitude d'IA : aucune règle ne les porte.
 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { enumNomme } from '../../grammaire/valeurs/enums';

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

/** Les doctrines que la sélection du moteur nomme (`pickDoctrine`, `src/noyau/monde/aiDoctrine.ts`) : le catalogue les porte
 *  toutes, et aucune ne se supprime. */
const DOCTRINES_DE_LA_SELECTION = ['standard', 'meute', 'racaille', 'soldats', 'tirailleurs', 'artillerie', 'horde', 'embuscade'] as const;
/** Une doctrine que la sélection du moteur nomme. */
export type DoctrineDeLaSelection = (typeof DOCTRINES_DE_LA_SELECTION)[number];

/** Les poids d'une doctrine, un par grandeur du cœur discrétionnaire. */
export type PoidsDeDoctrine = z.output<typeof poidsSchema>;

const doc = document(
  'doctrines',
  famille,
  {
    poids: poidsSchema,
    retreatBelow: z.number().gt(0).lt(1).optional(),
    soutien: z.number().int().positive().optional(),
  },
  {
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
      const ids = new Set((v as { id: string }[]).map((d) => d.id));
      const manquantes = DOCTRINES_DE_LA_SELECTION.filter((id) => !ids.has(id));
      if (manquantes.length) ctx.addIssue({ code: 'custom', message: `${file} : la sélection du moteur nomme ${manquantes.map((id) => `« ${id} »`).join(', ')}, absente(s) du catalogue des doctrines.` });
    }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
