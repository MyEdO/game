import { describe, it, expect } from 'vitest';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { bibliothequeDe, composer } from '../../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { parserSousCatalogue } from '../../data/schemas/catalogue/references';
import { idDe } from '../../data/schemas/grammaire/ref';
import { isThrownWeapon } from '../weaponGroup';
import { resolveQualities } from './dispatch';

const source = { book: 'livre-de-base', page: 296 } as const;
const cat = catalogueDeTest({
  'weaponGroups.json': [
    {
      id: 'poudre-noire', type: 'weaponGroups', label: 'Poudre noire', kind: 'weapon', source,
      qualities: [{ id: 'a-poudre-noire' }, { id: 'devastatrice' }],
    },
    {
      id: 'explosifs', type: 'weaponGroups', label: 'Explosifs', kind: 'weapon', source,
      variants: [{ when: { coeur: '5e' }, source, qualities: [{ id: 'a-poudre-noire' }, { id: 'devastatrice' }] }],
    },
    { id: 'base', type: 'weaponGroups', label: 'Base', kind: 'weapon', source },
  ],
});
const cat5e = composer(bibliothequeDe(cat), { regles: {}, coeur: '5e' });

describe('resolveQualities — qualités de famille', () => {
  it('les Qualités du Groupe s’ajoutent après celles de l’arme', () => {
    const pistolet = { subType: 'poudre-noire', qualities: [{ id: 'pistolet' }] };
    expect(resolveQualities(pistolet, cat).map((r) => r.id)).toEqual(['pistolet', 'a-poudre-noire', 'devastatrice']);
  });

  it('la qualité propre prime sur celle de la famille de même id', () => {
    const arme = { subType: 'poudre-noire', qualities: [{ id: 'devastatrice', value: 2 }] };
    const resolved = resolveQualities(arme, cat);
    expect(resolved.filter((r) => r.id === 'devastatrice').map((r) => r.indice)).toEqual([2]);
    expect(resolved.map((r) => r.id)).toContain('a-poudre-noire');
  });

  it('les Qualités d’un Groupe se lisent sous le cœur de la partie (variante de cœur)', () => {
    const bombe = { subType: 'explosifs', qualities: [{ id: 'dangereuse' }] };
    expect(resolveQualities(bombe, cat).map((r) => r.id)).toEqual(['dangereuse']);
    expect(resolveQualities(bombe, cat5e).map((r) => r.id)).toEqual(['dangereuse', 'a-poudre-noire', 'devastatrice']);
  });

  it('un groupe sans qualité de famille laisse les qualités propres seules', () => {
    const arme = { subType: 'base', qualities: [{ id: 'precise' }] };
    expect(resolveQualities(arme, cat).map((r) => r.id)).toEqual(['precise']);
  });

  it('résout la famille, la capacité et le marqueur dans le catalogue demandé', () => {
    const idQualite = 'qualite-privee-du-groupe';
    const idGroupe = 'groupe-prive-de-lancer';
    const definition = {
      id: idQualite, type: 'qualities', label: 'Qualité du groupe', polarite: 'atout', subType: 'arme',
      desc: 'Qualité de la fixture.', source,
    } as const;
    const avecQualite = catalogueDeTest({
      'qualities.json': [{ ...definition, capabilities: { fastStrike: true } }],
    });
    const idLu = parserSousCatalogue(idDe('quality'), idQualite, avecQualite);
    if (!idLu.success) throw idLu.error;
    const groupe = {
      id: idGroupe, type: 'weaponGroups', label: 'Groupe de lancer', kind: 'weapon', combat: 'distance',
      source,
    } as const;
    const a = catalogueDeTest({
      ...livreDe(avecQualite),
      'weaponGroups.json': [{ ...groupe, qualities: [{ id: idLu.data, value: 1 }], lancee: true }],
    });
    const b = catalogueDeTest({
      ...livreDe(a),
      'qualities.json': [definition],
      'weaponGroups.json': [{ ...groupe, qualities: [{ id: idLu.data, value: 2 }] }],
    });
    const arme = { weaponGroup: idGroupe, subType: 'poudre-noire', qualities: [] };

    function lire(cat: Catalogue) {
      const [qualite] = resolveQualities(arme, cat);
      return {
        id: qualite?.id,
        indice: qualite?.indice,
        rapide: qualite?.caps?.fastStrike === true,
        lancee: isThrownWeapon(arme, cat),
      };
    }

    const premier = { id: idQualite, indice: 1, rapide: true, lancee: true };
    expect(lire(a)).toEqual(premier);
    expect(lire(b)).toEqual({ id: idQualite, indice: 2, rapide: false, lancee: false });
    expect(lire(a)).toEqual(premier);
  });
});
