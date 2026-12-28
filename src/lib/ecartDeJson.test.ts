/** L'ÉCART DE DEUX DOCUMENTS JSON (MyEdO/game#7765) : rendu sur sa référence, il redonne le document, et rien ne s'écrit de ce
 *  qui n'a pas changé. */
import { expect, it } from 'vitest';
import { ecartDeJson, rendreLEcart } from './ecartDeJson';

const REFERENCE = { a: 1, liste: [{ id: 'x', n: 1 }, { id: 'y', n: 2 }], objet: { reste: 'long texte inchangé', part: true }, vide: null };

it.each([
  ['une valeur, au fond d’une liste', { ...REFERENCE, liste: [{ id: 'x', n: 1 }, { id: 'y', n: 3 }] }],
  ['une clé ajoutée, une clé retirée', { ...REFERENCE, objet: { reste: 'long texte inchangé', neuve: [] } }],
  ['une liste allongée', { ...REFERENCE, liste: [...REFERENCE.liste, { id: 'z', n: 4 }] }],
  ['un objet devenu liste, une liste devenue objet', { ...REFERENCE, liste: { 0: 'x' }, objet: [] }],
  ['une valeur devenue nulle, une nulle devenue objet', { ...REFERENCE, a: null, vide: { v: 1 } }],
])('%s se rend', (_quoi, document) => {
  const ecart = JSON.parse(JSON.stringify(ecartDeJson(REFERENCE, document))) as ReturnType<typeof ecartDeJson>;
  expect(rendreLEcart(REFERENCE, ecart)).toEqual(document);
  expect(JSON.stringify(ecart)).not.toContain('inchangé');
});

it('deux documents pareils n’ont pas d’écart', () => {
  expect(ecartDeJson(REFERENCE, structuredClone(REFERENCE))).toBeNull();
  expect(rendreLEcart(REFERENCE, null)).toBe(REFERENCE);
});
