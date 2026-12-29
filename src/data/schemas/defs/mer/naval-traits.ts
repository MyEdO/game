import { nommerChamps, nommerNoeud } from '../../grammaire/meta';
/** MDG 12 ; MSRC 12 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { passifsDe } from '../../grammaire/mecanique/opsRecursives';
import { chocAmelioreSchema, propulsionApporteeSchema } from '../../grammaire/deplacement';
import { ref, refs } from '../../grammaire/ref';
import { dureeEnJoursSchema } from '../../grammaire/valeurs/durees';
import { maisonSchema } from '../../grammaire/valeurs/source';
import { sauvegardeSchema } from '../../grammaire/objetMagique';
import { MOTS_DES_PONTS } from '../../grammaire/carte-ascii';

export const file = 'naval-traits.json';
export const famille = 'entite';

const installBandSchema = nommerChamps(z.strictObject({
  maxLengthM: z.number().nullable(),
  value: dureeEnJoursSchema,
  /** MSRC 12 l.54-135. */
  vehicules: refs('vehicle').optional(),
  maison: maisonSchema.optional(),
}), {
  maxLengthM: { label: 'Longueur maximale (m)' },
  value: { label: 'Valeur' },
  vehicules: { label: 'Types de bateau' },
  maison: { label: 'Arbitrage maison' },
});

const installBaremeSchema = z.union([
  nommerChamps(z.strictObject({
    bands: z.array(installBandSchema).superRefine((bandes, ctx) => {
      const types = new Set<string>();
      bandes.forEach((bande, i) => {
        bande.vehicules?.forEach((id, j) => {
          if (types.has(id)) {
            ctx.addIssue({ code: 'custom', path: [i, 'vehicules', j], message: `Type de bateau « ${id} » répété dans ce barème` });
          }
          types.add(id);
        });
      });
    }),
    per: z.enum(['5m', '10m', 'unite']).optional(),
  }), { bands: { label: 'Bandes' }, per: { label: 'Unité de calcul' } }, { label: 'barème' }),
  nommerNoeud(z.literal('modele'), { label: 'ceux du modèle embarqué' }),
]);

/** Les mots des ponts (`MOTS_DES_PONTS`) qu'une Amélioration peut ouvrir : tous sauf l'échelle. */
type MotOuvrable = Exclude<keyof typeof MOTS_DES_PONTS, 'echelle'>;
const motOuvrableSchema = z.enum(Object.keys(MOTS_DES_PONTS).filter((mot) => mot !== 'echelle') as [MotOuvrable, ...MotOuvrable[]]);

const navalInstallSchema = nommerChamps(z.strictObject({
  voie: ref('voieDeDeplacement').optional(),
  installation: installBaremeSchema,
  weightEnc: installBaremeSchema.optional(),
  /** MDG 12 l.232 ; MDG 12 l.293 */
  jours: installBaremeSchema.optional(),
  /** MDG 12 l.232 */
  chantierSpecialise: z.boolean().optional(),
}).superRefine((pose, ctx) => {
  for (const champ of ['installation', 'weightEnc'] as const) {
    const bareme = pose[champ];
    if (!bareme || bareme === 'modele') continue;
    bareme.bands.forEach(({ value }, i) => {
      if (typeof value !== 'number') ctx.addIssue({
        code: 'custom', path: [champ, 'bands', i, 'value'], message: 'Seule la durée de pose s’exprime en semaines.',
      });
    });
  }
}), { voie: { label: 'Gabarit de référence' }, installation: { label: 'Installation' }, weightEnc: { label: 'Poids (Enc)' }, jours: { label: 'Durée de pose' }, chantierSpecialise: { label: 'Exige un chantier naval spécialisé' } });

const doc = document(
  'naval-traits',
  famille,
  {
    kind: z.enum(['trait', 'amelioration']),
    install: navalInstallSchema.optional(),
    ranked: z.boolean().optional(),
    passive: passifsDe().optional(),
    /** MDG 12 l.311 ; MSRC 12 l.255 */
    apporte: propulsionApporteeSchema.optional(),
    /** MDG 12 l.223 */
    ram: nommerChamps(z.strictObject({ ic: z.number(), ap: z.number() }), { ic: { label: 'Indice de Critique' }, ap: { label: 'Points d’Armure' } }).optional(),
    /** SWC 05 l.81-83 */
    choc: chocAmelioreSchema.optional(),
    /** MDG 12 l.366 ; MSRC 12 l.85 ; MSRC 12 l.111 ; AA 10 l.23 */
    structure: ref('structure').optional(),
    /** MSRC 12 l.111 ; LDB 15 l.55 */
    allegeDuPourtour: z.number().min(0).optional(),
    /** MSRC 12 l.66 */
    navTestMod: z.number().optional(),
    /** SWC 03 l.1154 */
    capacityPct: z.number().optional(),
    /** MDG 12 l.366 */
    ouvreLeMot: motOuvrableSchema.optional(),
    /** SKC 23 l.33 */
    sauvegarde: sauvegardeSchema.optional(),
  },
  {
    kind: { label: 'Nature', hint: 'Trait naval ou Amélioration installable' },
    install: { label: 'Coût d’installation', hint: 'Coût (or), poids et durée de pose, par type de bateau, par longueur de coque ou au modèle' },
    ranked: { label: 'À paliers', hint: 'Amélioration cumulable par palier (plutôt qu’achat unique)' },
    passive: {
      label: 'Effets passifs',
      hint: 'Effets mécaniques permanents tant que le Trait/l’Amélioration équipe le navire',
    },
    apporte: { label: 'Propulsion apportée', hint: 'La propulsion que l’Amélioration ajoute au bateau, et son Mouvement sur les voies qui le fixent ; ailleurs, celui du bateau' },
    ram: { label: 'Bélier', hint: 'Bonus de collision (IC + PA), sous-système collision hors vocabulaire combattant' },
    choc: { label: 'Choc', hint: 'Ce que l’Amélioration change au choc du véhicule qui heurte' },
    structure: {
      label: 'Structure de pont',
      hint: 'La Structure que l’Amélioration installe ; sa Pénalité de Couvert est le couvert de qui se tient sur le pont',
    },
    allegeDuPourtour: {
      label: 'Allège du pourtour (m)',
      hint: 'Posée, la Structure borde le pont principal, franchissable par cette hauteur d’allège',
    },
    navTestMod: {
      label: 'Modificateur de manœuvre',
      hint: 'Points au Test de Navigation pour DIRIGER le navire (ex. Bouteur +20, Gréement de course −10)',
    },
    capacityPct: {
      label: 'Contenance (%)',
      hint: 'Part de la Contenance du navire que l’Amélioration lui ajoute',
    },
    ouvreLeMot: {
      label: 'Arêtes ouvertes à bord',
      hint: 'Le mot des cartes des ponts dont l’Amélioration installée ouvre chaque arête en fenêtre aux volets clos',
    },
    sauvegarde: { label: 'Coup ignoré au dé', hint: 'Le dé qui fait passer une attaque à travers la coque sans l’abîmer' },
  },
  {
    codex: { keys: ['navalTraits'] },
    edit: { dataset: 'navalTraits' },
  },
  {
    exiges: ['desc'],
    affinerEntree: (entree) =>
      entree.superRefine((v, ctx) => {
        const e = v as { id: string; allegeDuPourtour?: number; structure?: unknown };
        if (e.allegeDuPourtour !== undefined && !e.structure)
          ctx.addIssue({ code: 'custom', path: ['allegeDuPourtour'], message: `${e.id} : allège du pourtour sans \`structure\` — le pourtour pose la Structure de l’Amélioration` });
      }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
