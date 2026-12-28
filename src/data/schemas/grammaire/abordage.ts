/**
 * L'ABORDAGE D'UNE RENCONTRE (#6523) : les lignes de grappin qu'une coque jette sur une autre, et la morale que le texte
 * de la rencontre chiffre, abordage compris. Lus par `noyau/grappins.ts` et `noyau/deroute.ts`. MSRC 14 l.159-165
 *
 * Structures du domaine (`structureDuDomaine`) : la rencontre de la scène seule les compose.
 */
import { z } from 'zod';
import { listeCle } from './collection-cle';
import { nommerChamps } from './meta';
import { ref, type PorteeLocale } from './ref';
import { difficultySchema } from './valeurs/difficulte';
import { structureDuDomaine } from './interne/domaine';

const DE_LA_RENCONTRE = { raison: 'l’abordage d’une rencontre, que seule la rencontre de la scène compose', ticket: 6523 } as const;

/** Les membres de la rencontre, que désigne la cible de son objectif `woundsThreshold`. #3606 */
export const MEMBRES_DE_LA_RENCONTRE = { collection: 'members', catalogue: 'membres de la rencontre' } as const satisfies PorteeLocale;

/** Une part d'une bande, en pourcentage. */
const pourcentageSchema = z.number().min(0).max(100);

/** Les lignes de grappin que des membres de la coque `coque` jettent sur la coque `target` : une corde par lanceur, notée
 *  `BE` et `B`. MSRC 14 l.159-161 ; EDO 11 l.91 */
export const grappinsDeRencontreSchema = structureDuDomaine(nommerChamps(z.strictObject({
  coque: ref(MEMBRES_DE_LA_RENCONTRE),
  target: ref(MEMBRES_DE_LA_RENCONTRE),
  lanceurs: listeCle(ref(MEMBRES_DE_LA_RENCONTRE), 'id', { min: { taille: 1, message: 'une ligne de grappin a au moins un lanceur' } }),
  BE: z.number().int().nonnegative(),
  B: z.number().int().min(1),
}), { coque: { label: 'coque des lanceurs', texte: { regime: 'technique' } }, target: { label: 'coque visée', texte: { regime: 'technique' } }, lanceurs: { label: 'lanceurs', texte: { regime: 'technique' } }, BE: { label: 'Bonus d’Endurance de la corde' }, B: { label: 'Blessures de la corde' } }), DE_LA_RENCONTRE);

/** La morale de la bande à l'abordage : la Difficulté de son Test et la part de ses abordeurs tués qui la fait fuir.
 *  MSRC 14 l.165 */
const moraleALAbordageSchema = structureDuDomaine(nommerChamps(z.strictObject({ difficulty: difficultySchema, fuiteDesAbordeurs: pourcentageSchema }),
  { difficulty: { label: 'Difficulté à l’abordage' }, fuiteDesAbordeurs: { label: 'fuite à ce pourcentage d’abordeurs tués' } }), DE_LA_RENCONTRE);

/** La morale que le texte d'une rencontre chiffre, qui remplace les règles optionnelles `deroute-*` : le seuil du premier
 *  Test de Commandement et sa Difficulté, le seuil de la fuite sans Test (absent, aucune), et, la coque de la bande au
 *  contact d'une coque adverse, sa morale à l'abordage. MSRC 14 l.163-165 */
export const moraleDeRencontreSchema = structureDuDomaine(nommerChamps(z.strictObject({
  premierTest: pourcentageSchema,
  difficulty: difficultySchema,
  fuite: pourcentageSchema.optional(),
  abordage: moraleALAbordageSchema.optional(),
}), { premierTest: { label: 'premier Test à ce pourcentage de pertes' }, difficulty: { label: 'Difficulté du Test' }, fuite: { label: 'fuite à ce pourcentage de pertes' }, abordage: { label: 'à l’abordage' } }), DE_LA_RENCONTRE);
