/**
 * L'ABORDAGE D'UNE RENCONTRE (#6523) : les lignes de grappin qu'une coque jette sur une autre, et la morale que le texte
 * de la rencontre chiffre, abordage compris. Lus par `noyau/grappins.ts` et `noyau/deroute.ts`. MSRC 43 l.68-74
 */
import { z } from 'zod';
import { listeCle } from './collection-cle';
import { nommerChamps } from './meta';
import { ref, type PorteeLocale } from './ref';
import { difficultySchema } from './valeurs/difficulte';

/** Les membres de la rencontre, que désigne la cible de son objectif `woundsThreshold`. #3606 */
export const MEMBRES_DE_LA_RENCONTRE = { collection: 'members', catalogue: 'membres de la rencontre' } as const satisfies PorteeLocale;

/** Une part d'une bande, en pourcentage. */
const pourcentageSchema = z.number().min(0).max(100);

/** Les lignes de grappin que des membres de la coque `coque` jettent sur la coque `target` : une corde par lanceur, notée
 *  `BE` et `B`. MSRC 43 l.68-70 ; EDO 80 l.13 */
export const grappinsDeRencontreSchema = nommerChamps(z.strictObject({
  coque: ref(MEMBRES_DE_LA_RENCONTRE),
  target: ref(MEMBRES_DE_LA_RENCONTRE),
  lanceurs: listeCle(ref(MEMBRES_DE_LA_RENCONTRE), 'id', { min: { taille: 1, message: 'une ligne de grappin a au moins un lanceur' } }),
  BE: z.number().int().nonnegative(),
  B: z.number().int().min(1),
}), { coque: { label: 'coque des lanceurs', texte: { regime: 'technique' } }, target: { label: 'coque visée', texte: { regime: 'technique' } }, lanceurs: { label: 'lanceurs', texte: { regime: 'technique' } }, BE: { label: 'Bonus d’Endurance de la corde' }, B: { label: 'Blessures de la corde' } });

/** La morale de la bande à l'abordage : la Difficulté de son Test et la part de ses abordeurs tués qui la fait fuir.
 *  MSRC 43 l.74 */
const moraleALAbordageSchema = nommerChamps(z.strictObject({ difficulty: difficultySchema, fuiteDesAbordeurs: pourcentageSchema }),
  { difficulty: { label: 'Difficulté à l’abordage' }, fuiteDesAbordeurs: { label: 'fuite à ce pourcentage d’abordeurs tués' } });

/** L'État que chaque membre de la bande gagne quand l'un d'eux est blessé et que son chef rate son Commandement. EDO 36 l.27 */
const moraleALaBlessureSchema = nommerChamps(z.strictObject({ difficulty: difficultySchema, etat: ref('etat') }),
  { difficulty: { label: 'Difficulté du Test' }, etat: { label: 'État de chacun de ses hommes', texte: { regime: 'technique' } } });

/** La morale que le texte d'une rencontre chiffre, qui remplace les règles optionnelles `deroute-*` : le seuil du premier
 *  Test de Commandement et sa Difficulté, le seuil de la fuite sans Test (absent, aucune), et, la coque de la bande au
 *  contact d'une coque adverse, sa morale à l'abordage ; à la première Blessure de chacun de ses hommes, l'État que leur
 *  vaut son échec. `skill` : ce que teste le meilleur de la bande au lieu du Commandement de son chef ; `pertesParCran` : le nombre de
 *  pertes qui durcit ce Test d'un rang. MSRC 43 l.72-74 ; EDO 36 l.27 ; EDO, page 106 */
export const moraleDeRencontreSchema = nommerChamps(z.strictObject({
  premierTest: pourcentageSchema,
  difficulty: difficultySchema,
  skill: ref('skill').optional(),
  pertesParCran: z.number().int().min(1).optional(),
  fuite: pourcentageSchema.optional(),
  abordage: moraleALAbordageSchema.optional(),
  aLaBlessure: moraleALaBlessureSchema.optional(),
}), { premierTest: { label: 'premier Test à ce pourcentage de pertes' }, difficulty: { label: 'Difficulté du Test' }, skill: { label: 'Compétence testée', hint: 'Absente : le Commandement du chef' }, pertesParCran: { label: 'un rang plus dur toutes les', hint: 'En pertes ; absent : la Difficulté ne change pas' }, fuite: { label: 'fuite à ce pourcentage de pertes' }, abordage: { label: 'à l’abordage' }, aLaBlessure: { label: 'à la blessure de l’un d’eux' } });
