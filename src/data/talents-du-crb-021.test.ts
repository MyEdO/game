/**
 * Les Talents que le catalogue du cœur 5e lit au chapitre 021 du CRB : chacun cite sa propre ligne, et sa ligne « Tests »
 * donne l'Avantage, jamais le DR par Niveau du LDB. CRB 021 l.5 ; LDB 10 l.19
 */
import { describe, expect, it } from 'vitest';
import { catalogueDuBanc, catalogueDuJeu5e } from '../noyau/banc.testkit';
import { collectionDuCatalogue, type Catalogue } from './schemas/catalogue/catalogue';

const LIGNE = /^CRB 021 l\.(\d+)/;
const duCRB = (cat: Catalogue) => collectionDuCatalogue('talents', cat).filter((t) => t.source.book === 'core-rulebook-5e');
const lus = duCRB(catalogueDuJeu5e());

describe('les Talents du CRB 021', () => {
  it('chacun cite sa ligne, qu’aucun autre ne cite', () => {
    const lignes = lus.map((t) => LIGNE.exec(t.source.note ?? '')?.[1]);
    expect(lus.length).toBeGreaterThan(0);
    expect(lus.filter((_, i) => !lignes[i]).map((t) => t.id)).toEqual([]);
    expect(lus.filter((_, i) => lignes.indexOf(lignes[i]) !== i).map((t) => t.id)).toEqual([]);
  });

  it('aucune ligne « Tests » n’y donne le DR par Niveau', () => {
    expect(lus.filter((t) => t.test?.matches.some((m) => !m.donne && !m.manual)).map((t) => t.id)).toEqual([]);
  });

  it('hors du CRB, seul le Talent dont le texte même imprime le DR par Niveau le garde (MDG 09 l.54)', () => {
    const autres = collectionDuCatalogue('talents', catalogueDuJeu5e()).filter((t) => t.source.book !== 'core-rulebook-5e');
    expect(autres.filter((t) => t.test?.matches.some((m) => !m.donne && !m.manual)).map((t) => t.id)).toEqual(['commandant-emerite']);
  });

  it('au cœur 4e, aucun Talent du LDB ne donne l’Avantage', () => {
    const ldb = collectionDuCatalogue('talents', catalogueDuBanc()).filter((t) => t.source.book !== 'core-rulebook-5e');
    expect(ldb.filter((t) => t.test?.matches.some((m) => m.donne)).map((t) => t.id)).toEqual([]);
  });
});
