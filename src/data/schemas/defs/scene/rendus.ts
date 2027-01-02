/**
 * Schéma de `rendus.json` (#3771) : LE catalogue des rendus d'un coup, d'une incantation, d'une zone d'effet (#3783) ou
 * de l'allure d'un déplacement (#5871), éditable. Chaque phase (départ, impact, manque, parade, zone) nomme un visuel du
 * vocabulaire fermé que l'hôte sait dessiner et un son du registre (`src/data/schemas/sons/defs`) ; le trajet nomme un
 * projectile du même régime, sa vitesse et sa cloche ; la traînée, celle qu'un déplacement laisse derrière lui. Un Groupe
 * d'arme, un objet, une forme d'arme (`apparences.json`), un Domaine, un Type de Souffle, une manœuvre, une action désignent le leur par `rendu`.
 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { enumNomme } from '../../grammaire/valeurs/enums';
import { couleurHexSchema } from '../../grammaire/valeurs/apparence';
import { ref } from '../../grammaire/ref';

export const file = 'rendus.json';
export const famille = 'entite';

/** Les visuels d'une phase, que l'hôte dessine au point de la phase (bouche de l'arme, cible). */
export const visuelDEffetSchema = enumNomme({
  'eclair-de-bouche': 'Éclair de bouche et fumée',
  canalisation: 'Canalisation',
  etincelles: 'Étincelles',
  poussiere: 'Poussière',
  explosion: 'Explosion',
  'eclat-magique': 'Éclat magique',
  halo: 'Halo',
  'gerbe-de-flammes': 'Gerbe de flammes',
  nuage: 'Nuage',
  onde: 'Onde',
  'nappe-de-flammes': 'Nappe de flammes',
  entaille: 'Entaille',
  perforation: 'Perforation',
  sillage: 'Sillage',
  choc: 'Choc',
  foudre: 'Foudre',
  eblouissement: 'Éblouissement',
  'poussiere-d-or': 'Poussière d’or',
  'brume-rampante': 'Brume rampante',
  'griffes-d-ambre': 'Griffes d’ambre',
  'poing-de-la-waaagh': 'Poing de la Waaagh',
  ronces: 'Ronces',
  suaires: 'Suaires',
  bourbier: 'Bourbier',
  'crocs-du-sol': 'Crocs du sol',
  dechirure: 'Déchirure',
  fureur: 'Fureur',
  harangue: 'Harangue',
  effroi: 'Effroi',
  deroute: 'Déroute',
  griffures: 'Griffures',
  machoires: 'Mâchoires',
  balayage: 'Balayage',
  encorne: 'Coup de corne',
  fouet: 'Fouet',
  claquement: 'Claquement',
  givre: 'Givre',
  petrification: 'Pétrification',
  secousse: 'Secousse',
  regain: 'Regain',
  dissipation: 'Dissipation',
  'tresse-des-vents': 'Tresse des Vents',
  'mains-spectrales': 'Mains spectrales',
  'yeux-dans-la-brume': 'Yeux dans la brume',
  'lame-d-eau': 'Lame d’eau',
  'vortex-noir': 'Vortex noir',
});
export type VisuelDEffet = z.infer<typeof visuelDEffetSchema>;

/** Les projectiles d'un trajet. */
export const projectileSchema = enumNomme({
  fleche: 'Flèche',
  carreau: 'Carreau',
  balle: 'Balle',
  boulet: 'Boulet',
  pierre: 'Pierre',
  'objet-lance': 'Objet lancé',
  'trait-magique': 'Trait magique',
  'jet-de-flammes': 'Jet de flammes',
  'jet-de-souffle': 'Jet de souffle',
  eclair: 'Éclair',
  rayon: 'Rayon',
});
export type Projectile = z.infer<typeof projectileSchema>;

/** Les traînées d'un déplacement, que l'hôte dessine le long de son chemin. */
export const visuelDeTraineeSchema = enumNomme({
  'poussiere-de-course': 'Poussière de course',
  'elan-de-charge': 'Élan de charge',
  glissade: 'Glissade',
});
export type VisuelDeTrainee = z.infer<typeof visuelDeTraineeSchema>;

const doc = document(
  'rendus',
  famille,
  {
    couleur: couleurHexSchema,
    departVisuel: visuelDEffetSchema.optional(),
    departSon: ref('son').optional(),
    projectile: projectileSchema.optional(),
    vitesseMs: z.number().gt(0).optional(),
    cloche: z.number().min(0).max(1).optional(),
    impactVisuel: visuelDEffetSchema.optional(),
    impactSon: ref('son').optional(),
    manqueVisuel: visuelDEffetSchema.optional(),
    manqueSon: ref('son').optional(),
    paradeVisuel: visuelDEffetSchema.optional(),
    paradeSon: ref('son').optional(),
    zoneVisuel: visuelDEffetSchema.optional(),
    zoneSon: ref('son').optional(),
    zoneBoucle: ref('son').optional(),
    traineeVisuel: visuelDeTraineeSchema.optional(),
    traineeSon: ref('son').optional(),
  },
  {
    couleur: { label: 'Couleur', hint: 'Teinte `#rrggbb` des visuels du rendu, à défaut de celle du Domaine' },
    departVisuel: { label: 'Visuel du départ', hint: 'À l’attaquant ou au lanceur, au moment du coup' },
    departSon: { label: 'Son du départ', hint: 'À l’attaquant ou au lanceur, au moment du coup' },
    projectile: { label: 'Projectile', hint: 'Ce qui vole jusqu’à la cible ; aucun en mêlée' },
    vitesseMs: { label: 'Vitesse du projectile', hint: 'En mètres par seconde, avec le projectile' },
    cloche: { label: 'Cloche du projectile', hint: 'Hauteur de l’arc, en part de la distance, avec le projectile' },
    impactVisuel: { label: 'Visuel de l’impact', hint: 'Sur la cible touchée, ou celle d’une incantation réussie' },
    impactSon: { label: 'Son de l’impact', hint: 'Sur la cible touchée, ou celle d’une incantation réussie' },
    manqueVisuel: { label: 'Visuel du manque', hint: 'Au point visé, le coup manqué' },
    manqueSon: { label: 'Son du manque', hint: 'Au point visé, le coup manqué' },
    paradeVisuel: { label: 'Visuel de la parade', hint: 'Sur le défenseur, quand cette arme pare le coup' },
    paradeSon: { label: 'Son de la parade', hint: 'Sur le défenseur, quand cette arme pare le coup' },
    zoneVisuel: { label: 'Visuel de la zone', hint: 'Sur chaque case d’une zone d’effet, à défaut le visuel de l’impact' },
    zoneSon: { label: 'Son de la zone', hint: 'Au centre d’une zone d’effet, à défaut le son de l’impact' },
    zoneBoucle: { label: 'Son de la zone qui dure', hint: 'En boucle au centre d’une zone persistante, tant qu’elle dure' },
    traineeVisuel: { label: 'Visuel de la traînée', hint: 'Le long du chemin d’un déplacement à l’allure de l’action' },
    traineeSon: { label: 'Son de la traînée', hint: 'Au départ d’un déplacement à l’allure de l’action' },
  },
  {
    codex: {
      exempt: {
        raison: 'rendus visuels et sonores des coups, des incantations, des zones d’effet et des allures (#3771, #3783, #5871), vocabulaire d’APPARENCE — aucune conséquence de règle.',
      },
    },
    edit: { none: 'aucune catégorie Codex ne l’expose, donc aucun formulaire d’atelier ne l’édite', dataset: 'rendus' },
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
