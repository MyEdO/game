/** Les valeurs que lit la valeur d'un combattant portent leur provenance, refusée absente par le schéma : la Condition
 *  `si` d'un aspect de Puissance (`mass-battle.json`) et l'`ajustement` d'un profil du bestiaire (`creatures.json`).
 *  MyEdO/game#6552 */
import { describe, expect, it } from 'vitest';
import { schema as massBattle } from './mass-battle';
import { schema as creatures } from './creatures';
import { parserSousCatalogue } from '../catalogue/references';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';
import { livreDe } from '../catalogue/catalogueDeTest.testkit';

const cat = catalogueDuProcessus();
const vivant = livreDe(cat);
const chemins = (r: { success: boolean; error?: { issues: readonly { path: readonly PropertyKey[] }[] } }): string[] =>
  r.success ? [] : r.error!.issues.map((i) => i.path.join('.'));

describe('provenance de la Condition d’un aspect de Puissance', () => {
  const doc = vivant['mass-battle.json']!;
  const [rangee] = doc.mightModifiers;

  it('un aspect sans provenance de sa Condition est refusé', () => {
    const { provenanceDuSi: _, ...sans } = rangee;
    expect(chemins(parserSousCatalogue(massBattle, { ...doc, mightModifiers: [sans] }, cat))).toContain('mightModifiers.0.provenanceDuSi');
  });

  it('une provenance vide est refusée, une raison maison suffit', () => {
    expect(chemins(parserSousCatalogue(massBattle, { ...doc, mightModifiers: [{ ...rangee, provenanceDuSi: {} }] }, cat))).toContain('mightModifiers.0.provenanceDuSi.source');
    expect(parserSousCatalogue(massBattle, { ...doc, mightModifiers: [{ ...rangee, provenanceDuSi: { maison: 'raison' } }] }, cat).success).toBe(true);
  });
});

describe('provenance de l’ajustement d’un profil', () => {
  const [profil] = vivant['creatures.json']!;

  it('un ajustement sans provenance est refusé, avec sa provenance il est admis', () => {
    expect(chemins(parserSousCatalogue(creatures, [{ ...profil, ajustement: 5 }], cat))).toContain('0.provenanceDeLAjustement');
    expect(parserSousCatalogue(creatures, [{ ...profil, ajustement: 5, provenanceDeLAjustement: { maison: 'raison' } }], cat).success).toBe(true);
  });
});
