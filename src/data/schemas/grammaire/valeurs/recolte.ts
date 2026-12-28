import { nommerChamps } from '../meta';
import { tableTotale } from '../../../../lib/tableTotale';
import { z } from 'zod';
import { ECHELONS_DE_STATUT, libelleDEchelon } from '../../../../engine/money';
import type { Status } from '../../../../engine/money';
import { structureDuDomaine } from '../interne/domaine';
import { enumNomme, LIBELLES_DE_DISPONIBILITE } from './enums';

const ARMES = { melee: 'Armes de mêlée', distance: 'Armes à distance' } as const;
export const categorieDArmeSchema = enumNomme(ARMES);

/** CATÉGORIE de catalogue d'une possession — id de logique qui ne s'affiche jamais nu. */
export const trappingCategorieSchema = enumNomme({
  ...ARMES,
  ammunition: 'Munitions',
  armor: 'Armures',
  trapping: 'Équipement',
});

/** Niveau d'une Faveur (`FavorLevel`, `src/engine/favor.ts`). LDB 23 l.145-151 */
export const favorLevelSchema = enumNomme({
  mineure: 'Faveur Mineure',
  majeure: 'Faveur Majeure',
  importante: 'Faveur Importante',
});
/** Échelon d'un Statut (`StatusTier`, `src/engine/money.ts`). LDB 08 l.9 */
export const echelonDeStatutSchema = enumNomme(tableTotale(ECHELONS_DE_STATUT, libelleDEchelon));
/** Statut (`Status`, `src/engine/money.ts`) : un Échelon et un Standing entier, de 0 sans borne haute. LDB 08 l.9, l.101 */
export const statutSchema = nommerChamps(
  z.strictObject({ tier: echelonDeStatutSchema, standing: z.number().int().min(0) }),
  { tier: { label: 'échelon' }, standing: { label: 'standing' } },
) satisfies z.ZodType<Status>;

/** Le Statut que compte un gain (`StatutDesGains`, `engine/social`), quand il passe celui du héros ou toujours (`impose`).
 *  Lustria 88 l.52 ; LSS 41 l.9 */
export const statutDesGainsSchema = structureDuDomaine(nommerChamps(
  z.strictObject({ ...statutSchema.shape, impose: z.literal(true).optional() }),
  { tier: { label: 'échelon' }, standing: { label: 'standing' }, impose: { label: 's’impose' } },
), { raison: 'le Statut que compte une Activité à Revenus : seule l’Activité le déclare', ticket: 7493 });

/** ZI 13 l.286 */
export const harvestRaritySchema = enumNomme({ ...LIBELLES_DE_DISPONIBILITE, unique: 'Unique' });

/** ZI 13 l.298 */
export const harvestDangerSchema = enumNomme({ inoffensive: 'Inoffensive', inquietante: 'Inquiétante', menacante: 'Menaçante', mortelle: 'Mortelle' });

/** ZI 13 l.304-310 : dans l'ordre croissant des quantités. */
export const harvestSizeSchema = enumNomme({ 'inf-moyenne': 'Inférieure à Moyenne', moyenne: 'Moyenne', grande: 'Grande', enorme: 'Énorme', monstrueuse: 'Monstrueuse' });

/** ZI 13 l.403-406 */
const CONSERVATIONS = { frais: 'Frais', conserve: 'Conservé', faisande: 'Faisandé', pourri: 'Pourri' } as const;
export const conservationSchema = enumNomme(CONSERVATIONS);

/** L'état d'une pièce récoltée, jusqu'à celle qui n'a plus aucune valeur. ZI 13 l.389-401 */
export const etatDeRecolteSchema = enumNomme({ ...CONSERVATIONS, perdu: 'Perdu' });
