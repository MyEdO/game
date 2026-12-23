/** La fiche d'une Qualité : ce qu'elle donne selon l'objet, au fourreau, et la fiche de celle qu'elle confère. ADE II 04 l.212, l.224 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../../data/catalogueAvec.testkit';
import { qualiteDeFixture } from '../../engine/bouclierDuCrb.testkit';
import { categoryByKey } from './registry';
import { bibliothequeDe } from '../../data/schemas/catalogue/catalogue';

const qualite = (id: string, champs: object) => ({ ...qualiteDeFixture(id, {}), ...champs });
const cat = catalogueAvec({
  'qualities.json': [
    qualite('donnee-fx', {}), qualite('otee-fx', {}),
    qualite('double-fx', { auFourreau: true, selonLObjet: [
      { type: 'melee', confere: [{ id: 'donnee-fx' }], retire: ['otee-fx'] },
      { type: 'distance', passive: [{ op: 'charMod', characteristic: 'initiative', mod: 10 }] },
    ] }),
  ],
} as never, { regles: {}, coeur: '4e' }); // ids de fixture hors de l'index des ids (`catalogueAvec`)
const fiche = (id: string) => categoryByKey('qualities', bibliothequeDe(cat), cat)!.items.find((i) => i.id === id)!;
const texte = (v: unknown) => JSON.stringify(v ?? []);

describe('la fiche d’une Qualité au Codex', () => {
  it('chaque type d’arme a ses sections, qui citent les Qualités conférées et retirées', () => {
    const sections = fiche('double-fx').sections!.map((s) => [s.title, texte(s.rows)] as const);
    expect(sections.slice(0, 3).map(([titre]) => titre)).toEqual(['Qualités conférées (Corps à corps)', 'Qualités retirées (Corps à corps)', 'Modificateurs (À distance)']);
    expect(sections.map(([, rangees]) => ['donnee-fx', 'otee-fx'].filter((id) => rangees.includes(id))).slice(0, 2)).toEqual([['donnee-fx'], ['otee-fx']]);
  });
  it('dit qu’elle agit au fourreau, et la Qualité conférée la cite en retour', () => {
    expect(texte(fiche('double-fx').meta)).toContain('Agit au fourreau');
    expect(texte(fiche('donnee-fx').sections)).toContain('double-fx');
  });
});
