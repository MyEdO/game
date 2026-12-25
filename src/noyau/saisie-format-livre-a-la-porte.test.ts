/**
 * La porte lit une Compétence ou un Talent à spécialisation et un Trait à argument écrits « format livre », en libellés, en refs d'ids
 * sous un catalogue passé (MyEdO/game#5776).
 */
import { describe, expect, it } from 'vitest';
import { BLESSURES_DU_BANC } from '../engine/tailles.testkit';
import { parseSkillRef, parseTalentRef, parseTraitInstance } from './index';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';

const source = { book: 'livre-de-base' as const, page: 1 };
const cotes = { minuscule: 1, tresPetite: 1, petite: 1, moyenne: 1, grande: 2, enorme: 3, monstrueuse: 4 };
const livre = catalogueDeTest({
  'skills.json': [{ id: 'competence-de-la-fixture-saisie', type: 'skills', label: 'Compétence de la saisie', characteristic: 'agilite', acces: 'base', desc: '', source,
    specs: [{ id: 'specialite-de-la-saisie', label: 'Spécialité de la saisie' }] }],
  'talents.json': [{ id: 'talent-de-la-fixture-saisie', type: 'talents', label: 'Talent de la saisie', max: 1, test: null, desc: '', source,
    specs: [{ id: 'voie-de-la-saisie', label: 'Voie de la saisie' }] }],
  'traits.json': [{ id: 'trait-de-taille-de-la-saisie', type: 'traits', label: 'Taille de la saisie', desc: '', source, specsSource: 'sizes' },
    { id: 'trait-de-mutation-de-la-saisie', type: 'traits', label: 'Mutation de la saisie', desc: '', source, specsSource: 'mutations' }],
  'mutations.json': [{ id: 'mutation-de-la-saisie', type: 'mutations', label: 'Excroissance de la saisie', desc: '', kind: 'physique', source }],
  'sizes.json': { id: 'sizes', type: 'sizes', valeur: {}, provenanceDeLaValeur: { maison: 'fixture' }, label: 'Tailles de la saisie', blessures: BLESSURES_DU_BANC, cranCRB: cotes, compteAuSurnombre: cotes, shipboardEnc: cotes, vehicleEnc: cotes, footprintSide: cotes },
});

describe('saisie « format livre » à la porte, sous le catalogue passé (#5776)', () => {
  it('une Compétence à spécialisation écrite en libellés rend la ref de leurs ids', () => {
    expect(parseSkillRef('Compétence de la saisie (Spécialité de la saisie) 45', livre))
      .toEqual({ id: 'competence-de-la-fixture-saisie', spec: 'specialite-de-la-saisie', value: 45 });
  });

  it('un Talent à spécialisation écrit en libellés rend la ref de leurs ids', () => {
    expect(parseTalentRef('Talent de la saisie (Voie de la saisie) 2', livre)).toEqual({ id: 'talent-de-la-fixture-saisie', spec: 'voie-de-la-saisie', times: 2 });
  });

  it('un Trait à specsSource écrit en libellés rend la pose de leurs ids, Taille comprise', () => {
    expect([parseTraitInstance('Taille de la saisie (Grande)', livre), parseTraitInstance('Mutation de la saisie (Excroissance de la saisie)', livre)])
      .toEqual([{ id: 'trait-de-taille-de-la-saisie', arg: 'grande' }, { id: 'trait-de-mutation-de-la-saisie', arg: 'mutation-de-la-saisie' }]);
  });
});
