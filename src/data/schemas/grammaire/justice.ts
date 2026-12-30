/**
 * LA JUSTICE (MyEdO/game#7420, plan `docs/plans/2026-12-22-guet-justice-prisons-contacts.md`) : la gravité d'un délit et la
 * geôle d'un établissement, que composent les ops de la justice, la Condition `casier`, les sortes d'établissement et la
 * save. DSLF 085, 090, 095, 096
 */
import type { z } from 'zod';
import { enumNomme } from './valeurs/enums';

/** La gravité d'un délit, de la moindre à la pire (`rangDeGravite`, `engine/justice.ts`). DSLF 090 l.5, l.21, l.35 ; DSLF 096 l.17 */
export const graviteSchema = enumNomme({ mineur: 'Mineur', modere: 'Modéré', grave: 'Grave', odieux: 'Odieux' });
export type Gravite = z.output<typeof graviteSchema>;

/** Ce qu'il advient d'un délit : jamais connu, jugé et puni, ou jugé sans faute. DSLF 084 l.27-33 ; DSLF 085 l.11 ; DSLF 088 l.19 */
export const issueDuDelitSchema = enumNomme({ ignore: 'Resté inconnu', coupable: 'Jugé coupable', acquitte: 'Acquitté', meconnu: 'Auteur non reconnu' });
export type IssueDuDelit = z.output<typeof issueDuDelitSchema>;

/** Ce qu'un établissement garde de prisonniers ; `maitre` : des asservis, jusqu'à leur rachat ou leur évasion. DSLF 085 l.11,
 *  l.15 ; Lustria 18 l.23, l.37 */
export const geoleSchema = enumNomme({ poste: 'Les cellules d’un poste', prison: 'Une prison', maitre: 'La maison d’un maître' });
export type Geole = z.output<typeof geoleSchema>;
