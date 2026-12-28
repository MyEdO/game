/** La portée d'une aura : le Bonus d'une Caractéristique, ou des mètres fixes. LDB 85 l.262 ; ADE3 71 l.15 ; DPG 26 l.23 */
import { describe, it, expect } from 'vitest';
import talentsJson from '../../talents.json';
import traitsJson from '../../traits.json';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';
import { validateDataset } from '../validate';
import { gameOpSchema } from './mecanique/opsRecursives';

const passive = [{ op: 'testMod', amount: -20 }];
/** Perturbant tel que la donnée le porte, son aura remplacée par `aura`. */
const avecAura = (aura: object) => traitsJson.filter((t) => t.id === 'perturbant').map(({ desc: _desc, ...t }) => ({ ...t, aura }));

describe.each([
  ['l’aura d’un Trait', (aura: object) => validateDataset('traits.json', avecAura(aura), catalogueDuProcessus())],
  ['l’aura d’un Talent', (aura: object) => validateDataset('talents.json', talentsJson.filter((t) => t.id === 'robuste').map(({ desc: _desc, ...t }) => ({ ...t, aura })), catalogueDuProcessus())],
  ['l’op `aura`', (aura: object) => gameOpSchema.safeParse({ op: 'aura', ...aura }).error?.message ?? null],
])('%s porte exactement une portée', (_, faute) => {
  it.each([
    ['le Bonus seul', { rangeChar: 'endurance' }, null],
    ['les mètres seuls', { rangeMeters: 4, affects: 'maitre' }, null],
    ['les deux', { rangeChar: 'endurance', rangeMeters: 4 }, 'exactement l’une'],
    ['aucune', {}, 'exactement l’une'],
    ['zéro mètre, la même case', { rangeMeters: 0 }, null],
    ['des mètres négatifs', { rangeMeters: -1 }, '>=0'],
  ])('%s', (_cas, portee, attendu) => {
    const rendue = faute({ ...portee, passive });
    if (attendu === null) expect(rendue).toBeNull();
    else expect(rendue).toContain(attendu);
  });
});
