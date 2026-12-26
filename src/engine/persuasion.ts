/**
 * PERSUADER (MyEdO/game#7791) : ce que coûte un pot-de-vin à qui l'on corrompt, et combien écoutent un discours. PUR.
 * LDB 09 l.91-93, l.541-548 ; DSLF 096 l.5-28
 */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { findEffectTableById } from '../data/schemas/catalogue/effectTables';
import type { Gravite } from '../data/schemas/grammaire/justice';
import { garanti } from '../lib/garanti';
import { bonusDe } from './characteristics';
import { multiplicateurDAuditoire, partDuPotDeVin } from './combatFeatures/dispatch';
import type { Combatant } from './types';

/** La table qui dit ce qu'une personne fait d'un pot-de-vin. DSLF 096 l.13-18 */
export const INTEGRITE = 'integrite';

/** La rangée d'intégrité `rangee`. DSLF 096 l.13-18 */
export const integriteDe = (rangee: string, cat: Catalogue) =>
  garanti(findEffectTableById(INTEGRITE, cat).entries.find((r) => r.id === rangee), rangee, 'rangée d’intégrité');

/** Ce que multiplie du revenu de qui a l'intégrité `rangee` ce que pèse la gravité `gravite`. DSLF 096 l.16-18 */
export const foisLeRevenu = (rangee: string, gravite: Gravite, cat: Catalogue): number =>
  garanti(integriteDe(rangee, cat).foisLeRevenu?.[gravite], `${rangee}/${gravite}`, 'prix de cette intégrité');

/** Le pot-de-vin `brass` tel que `c` le négocie. LDB 11 l.63 */
export const potDeVinNegocie = (brass: number, c: Combatant, cat: Catalogue): number => Math.ceil(brass * partDuPotDeVin(c, cat) / 100);

/** Combien de personnes le discours de `c`, réussi de `dr` DR, gagne au plus. LDB 09 l.91-93 ; LDB 10 l.866-884 */
export const auditoireGagne = (c: Combatant, dr: number, cat: Catalogue): number =>
  (bonusDe(c, 'sociabilite', undefined, cat) + Math.max(0, dr)) * multiplicateurDAuditoire(c, 'charme', cat);
