/**
 * La sous-liste discriminée lue sous le catalogue jugé, et la fenêtre de FORME d'`aLaFormeDe` (`grammaire/ref.ts`). #5070
 */
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { catalogueDeTest } from '../catalogue/catalogueDeTest.testkit';
import { idsDeLaSousListe } from '../catalogue/ids';
import { jugerSousCatalogue } from '../catalogue/references';
import { aLaFormeDe } from './formes';
import { type Id, recordDIds } from './ref';
import { affinerAvecCatalogues } from './raffinement';

const SOURCE = { book: 'livre-de-la-fenetre', page: 1 };
const GROUPE = 'groupe-du-temoin-de-fenetre' as Id<'weaponGroup'>;
const OBJET = 'objet-du-groupe-du-temoin';

describe('sous-liste DISCRIMINÉE — le champ qui la porte se lit au catalogue jugé', () => {
  it('une valeur que seul le catalogue jugé porte (`subType` d’un groupe neuf) désigne sa sous-liste', () => {
    const cat = catalogueDeTest({
      'weaponGroups.json': [{ id: GROUPE, type: 'weaponGroups', label: 'Groupe du témoin', kind: 'inventory', source: SOURCE }],
      'trappings.json': [{ id: OBJET, type: 'trappings', label: 'Objet du témoin', accord: 'masculin', categorie: 'trapping', subType: { id: GROUPE }, availability: null, qualities: [], price: null, source: SOURCE }],
    });
    expect(idsDeLaSousListe('trapping', GROUPE, cat)).toEqual([OBJET]);
  });
});

describe('fenêtre de FORME — `aLaFormeDe` juge la silhouette, aucun catalogue', () => {
  it('un raffinement de catalogue ne juge pas sous elle', () => {
    const espion = vi.fn();
    expect(aLaFormeDe(affinerAvecCatalogues(z.string(), () => espion), 'x')).toBe(true);
    expect(espion).not.toHaveBeenCalled();
  });

  it('la clé d’un `recordDIds` y est admise, sa valeur jugée : une valeur hors forme n’a pas la forme', () => {
    expect(aLaFormeDe(recordDIds('skill', z.number()), { 'cle-hors-de-tout-catalogue': 'x' })).toBe(false);
  });

  it('un nœud qui lit `catalogueLu` ne lit aucun catalogue sous elle, et le lit sous un catalogue', () => {
    const lus: unknown[] = [];
    const noeud = affinerAvecCatalogues(z.string(), (lire) => {
      const catalogue = lire.catalogueLu('skill');
      return () => {
        lus.push(catalogue());
      };
    });
    expect(aLaFormeDe(noeud, 'x')).toBe(true);
    expect(lus).toEqual([]);
    const cat = catalogueDeTest({});
    jugerSousCatalogue(cat, () => noeud.parse('x'));
    expect(lus).toEqual([cat]);
  });
});
