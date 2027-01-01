/** Le Tableau des Oups ! de fixture et l'Incident de Tir de chaque cœur. LDB 14 l.21-34 ; CRB 036 l.102-113 */
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';

const source = { book: 'livre-de-base', page: 1 } as const;
export const RATE_DE_TEST = 'Raté de test';
export const EXPLOSION_DE_TEST = 'Explosion de test';
export const OUPS_DE_TEST = {
  id: 'oups-de-test', type: 'oups', label: 'Oups de test', die: { n: 1, sides: 8 }, source,
  entries: [
    { id: 'blessure-de-test', min: 1, max: 2, kind: 'selfWound', label: 'Blessure de test', source },
    { id: 'arme-de-test', min: 3, max: 4, kind: 'weaponDamageActLast', label: 'Arme de test', source },
    { id: 'malus-de-test', min: 5, max: 6, kind: 'actionPenalty', ops: [{ op: 'testMod', amount: -7, jusquALaFinDuProchainTour: true }], label: 'Malus de test', source },
    { id: 'mouvement-de-test', min: 7, max: 8, kind: 'loseMovement', label: 'Mouvement de test', source },
    { id: 'incident-de-test', kind: 'misfire', label: 'Incident de test', source },
  ],
  incidentDeTir: { jets: 'pairs' },
  variants: [{ when: { coeur: '5e' }, incidentDeTir: { jets: [99, 100], table: { die: { n: 1, sides: 10 }, entries: [
    { id: 'rate-de-test', min: 1, max: 8, label: RATE_DE_TEST, source },
    { id: 'explosion-de-test', min: 9, max: 10, label: EXPLOSION_DE_TEST, explosion: { dr: 0 }, source },
  ] } } }],
} as const satisfies LivreDeTest['oups.json'];
