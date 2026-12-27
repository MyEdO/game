/** La fiche d'un navire que mènent des bêtes dit leur nombre, son Mouvement et sa Compétence. TOS 24 l.11, l.41-47 */
import { expect, it } from 'vitest';
import { CODEX } from './registry';

it('l’Avant-coureur : une bête, M 4 pour un équipage de 1, au Dressage (Monstres marins)', () => {
  const fiche = CODEX.find((c) => c.key === 'vehicles')!.items.find((i) => i.id === 'avant-coureur')!;
  const texte = JSON.stringify([fiche.meta, fiche.sections]);
  expect(texte).toContain('M4 (équipage 1)');
  expect(fiche.meta).toContainEqual(expect.objectContaining({ label: 'Bêtes qui le tirent', value: '1' }));
  expect(texte).toContain('Monstres marins');
});
