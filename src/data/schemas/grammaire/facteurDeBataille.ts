/** Ce qu'un facteur environnemental d'une bataille de masse a en propre (`mass-battle.json#hazards`, `src/noyau/aleaDeBataille.ts`). */
import { z } from 'zod';
import { structureDuDomaine } from './interne/domaine';
import { mecaniqueDe } from './mecanique/opsRecursives';
import { REGIMES_DE_SCENE } from './mecanique/regimes';
import { testFixeSchema } from './mecanique/tests';
import { nommerChamps } from './meta';
import { ref } from './ref';

/** La bande que le facteur coupe dans le terrain d'un combat en plein air, entre les deux camps : ses `occupants` sont alors
 *  ceux qui s'y tiennent. ADE II 08 l.319 */
export const bandeDeFacteurSchema = structureDuDomaine(nommerChamps(z.strictObject({
  metres: z.number().positive(),
  rendu: ref('rendu'),
}), {
  metres: { label: 'largeur (m)' },
  rendu: { label: 'rendu', texte: { regime: 'technique' } },
}), { raison: 'la bande de terrain que seul un facteur environnemental pose', ticket: 5352 });

type TestFixe = z.output<typeof testFixeSchema>;
type TestDeTroupe = TestFixe & { skill: NonNullable<TestFixe['skill']>; difficulty: NonNullable<TestFixe['difficulty']> };

/** Le Test que passe la troupe alliée à la fin d'un Round de bataille, à sa `valeur` moyenne, et ce que fait son échec.
 *  ADE II 08 l.316 */
export const testDeLaTroupeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  test: testFixeSchema.refine((t): t is TestDeTroupe => !!t.skill && !!t.difficulty, 'La troupe teste une Compétence, à sa Difficulté.'),
  valeur: z.number().int().min(1).max(100),
  echec: mecaniqueDe(REGIMES_DE_SCENE).flow,
}), {
  test: { label: 'Test' },
  valeur: { label: 'valeur moyenne des troupes' },
  echec: { label: 'à l’échec' },
}), { raison: 'le Test de la troupe alliée, que seul un facteur environnemental demande', ticket: 5352 });

/** Ce qui met fin au facteur : la réussite de sa `scene`, aussitôt ou au bout de `rounds` Rounds de bataille de plus ;
 *  `resteALEnnemi`, il pèse sur le seul ennemi. ADE II 08 l.314-322 */
export const finDeFacteurSchema = structureDuDomaine(nommerChamps(z.strictObject({
  scene: ref('sceneDeBataille'),
  rounds: z.number().int().min(1).optional(),
  resteALEnnemi: z.literal(true).optional(),
}), {
  scene: { label: 'Scène', texte: { regime: 'technique' } },
  rounds: { label: 'Rounds de bataille de plus', hint: 'Absent : il finit aussitôt' },
  resteALEnnemi: { label: 'pèse encore sur l’ennemi' },
}), { raison: 'la fin d’un facteur environnemental, que seule sa rangée décrit', ticket: 5352 });
