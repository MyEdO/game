import { describe, it, expect } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { pretire, pretires, GROUPE_VITRINE, groupeVitrine } from './pregens';
import { idDuPretire } from '../lib/idDeHerosDuRoster';
import { catalogueDuBanc } from '../noyau/banc.testkit';
import { catalogueDeTest, livreDe } from './schemas/catalogue/catalogueDeTest.testkit';
import { collectionDuCatalogue } from './schemas/catalogue/catalogue';
import { meta } from './schemas/defs/personnages/pregens';
import { validateDataset } from './schemas/validate';
import { versDisque } from './schemas/grammaire/prose';
import { ficheDeHerosSchema } from './schemas/grammaire/ficheDeHeros';

const cat = catalogueDeTest(livreDe(catalogueDuBanc()));
const pregens = collectionDuCatalogue('pregens', cat);

describe('prétirés officiels — fiches imprimées figées (#3884)', () => {
  it('la forme est la fiche de héros et son identité imprimée, EXACTEMENT', () => {
    expect(Object.keys(meta).sort()).toEqual([...Object.keys(ficheDeHerosSchema.shape), 'age', 'motivation', 'richesse', 'sex', 'xp'].sort());
  });

  it('chaque prétiré se bâtit, à l’id stable de son entrée', () => {
    for (const d of pregens) {
      const h = pretire(idsDeTest, d.id, cat);
      expect(h.id, d.id).toBe(idDuPretire(d.id));
      expect([h.camp, h.label, h.species], d.id).toEqual(['groupe', d.label, d.species.id]);
      expect(h.careerHistory, d.id).toEqual(d.carrieres);
    }
    expect(pretires(idsDeTest, cat).map((h) => h.id)).toEqual(pregens.map((d) => idDuPretire(d.id)));
  });

  it('un id inconnu lève', () => {
    expect(() => pretire(idsDeTest, 'inconnu', cat)).toThrow(/inconnu/);
  });

  it('les ids sont uniques et l’id de héros en dérive', () => {
    expect(new Set(pregens.map((d) => d.id)).size).toBe(pregens.length);
    expect(idDuPretire('x')).toBe('pretire-x');
  });

  it('une entrée sans `source` est refusée au parse', () => {
    const disque = versDisque(pregens);
    expect(validateDataset('pregens.json', disque, cat)).toBeNull();
    const sansSource = disque.map(({ source: _source, ...d }) => d);
    expect(validateDataset('pregens.json', sansSource, cat)).not.toBeNull();
  });

  it('`GROUPE_VITRINE` désigne des prétirés, bâtis dans son ordre', () => {
    for (const id of GROUPE_VITRINE) expect(pregens.some((d) => d.id === id), id).toBe(true);
    expect(groupeVitrine(idsDeTest, cat).map((h) => h.id)).toEqual(GROUPE_VITRINE.map(idDuPretire));
  });

  it('aucune dotation texte n’imprime une quantité aux dés (elle est un `count.roll`, tiré à l’engagement)', () => {
    for (const d of pregens) for (const t of d.trappings) if ('texte' in t) expect(t.texte, d.id).not.toMatch(/\d+d\d+/);
  });
});
