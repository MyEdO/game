import { describe, it, expect } from 'vitest';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { parserSousCatalogue } from '../../data/schemas/catalogue/references';
import { idDe } from '../../data/schemas/grammaire/ref';
import { isThrownWeapon } from '../weaponGroup';
import { resolveQualities } from './dispatch';

const source = { book: 'livre-de-base', page: 296 } as const;
const cat = catalogueDeTest({
  'weaponGroups.json': [
    {
      id: 'escrime', type: 'weaponGroups', label: 'Escrime', kind: 'weapon', maniement: 'escrime', source,
      qualities: [{ id: 'rapide' }, { id: 'empaleuse' }],
    },
    { id: 'base', type: 'weaponGroups', label: 'Base', kind: 'weapon', maniement: 'lame1m', source },
  ],
});

describe('resolveQualities — qualités de famille', () => {
  it('rapière : Rapide et Empaleuse viennent de la famille', () => {
    const rapiere = { subType: 'escrime', qualities: [] };
    expect(resolveQualities(rapiere, cat).map((r) => r.id).sort()).toEqual(['empaleuse', 'rapide']);
  });

  it('fleuret : la famille et les qualités propres sont fusionnées sans doublon', () => {
    const fleuret = { subType: 'escrime', qualities: [{ id: 'pointue' }, { id: 'inoffensive' }] };
    expect(resolveQualities(fleuret, cat).map((r) => r.id).sort()).toEqual(['empaleuse', 'inoffensive', 'pointue', 'rapide']);
  });

  it('la qualité propre prime sur celle de la famille de même id', () => {
    const arme = { subType: 'escrime', qualities: [{ id: 'empaleuse', value: 2 }] };
    const resolved = resolveQualities(arme, cat);
    expect(resolved.filter((r) => r.id === 'empaleuse').map((r) => r.indice)).toEqual([2]);
    expect(resolved.map((r) => r.id)).toContain('rapide');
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
      maniement: 'jet', source,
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
    const arme = { weaponGroup: idGroupe, subType: 'escrime', qualities: [] };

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
