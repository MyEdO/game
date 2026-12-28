import { describe, it, expect } from 'vitest';
import { propRefPatch } from './sceneEdit/entites';
import { EMPTY_FLOW } from '../engine/flowCore';
import { empreinteDuProp } from '../data/schemas/props.types';
import { decorBoiteDeTest } from './monde/sceneCatalogue.testkit';
import { catalogueDeTest, idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';

const VIDE = catalogueDeTest({});
const COFFRE = { ...decorBoiteDeTest(idDeFixtureSousCatalogue('prop', 'coffre-de-test', undefined, VIDE)), searchable: true };
const TONNEAU = decorBoiteDeTest(idDeFixtureSousCatalogue('prop', 'tonneau-de-test', undefined, VIDE));
const TRIBUNE = decorBoiteDeTest(idDeFixtureSousCatalogue('prop', 'tribune-de-test', undefined, VIDE), 5, 1.5);
const CAT = catalogueDeTest({ 'props.json': [COFFRE, TONNEAU, TRIBUNE] });

describe('propRefPatch — l’action de FOUILLE pré-armée à la pose d’un décor `searchable`', () => {
  it('décor searchable sans action → pré-arme une action `fouiller` à Flow vide, jouable une fois', () => {
    const p = propRefPatch(COFFRE.id, undefined, CAT);
    expect(p.decor?.id).toBe(COFFRE.id);
    expect(p.usable).toEqual({ actions: [{ id: 'fouiller', flow: EMPTY_FLOW, unique: true }] });
  });
  it('la fouille suit le même décor dans deux catalogues alternés', () => {
    const coffre = entreeDe('props', COFFRE.id, CAT)!;
    const sansFouille = catalogueDeTest({ 'props.json': [{ ...coffre, searchable: false }] });
    const aUneAction = (cat: typeof CAT) => propRefPatch(COFFRE.id, undefined, cat).usable?.actions?.some((action) => action.id === 'fouiller');
    expect(aUneAction(CAT)).toBe(true);
    expect(aUneAction(sansFouille)).toBeUndefined();
    expect(aUneAction(CAT)).toBe(true);
  });
  it('décor searchable dont l’instance porte DÉJÀ une action → la liste de l’auteur est intacte', () => {
    const deja = { actions: [{ id: 'ouvrir', flow: EMPTY_FLOW }] };
    const p = propRefPatch(COFFRE.id, { usable: deja }, CAT);
    expect(p).toEqual({ decor: { id: COFFRE.id } });
    expect('usable' in p).toBe(false);
  });
  it('l’ASSISE déjà activée survit à la pré-arme : les deux faits cohabitent dans l’enveloppe', () => {
    const p = propRefPatch(COFFRE.id, { usable: { assise: true } }, CAT);
    expect(p.usable).toEqual({ assise: true, actions: [{ id: 'fouiller', flow: EMPTY_FLOW, unique: true }] });
  });
  it('décor pur (non searchable) → seulement ref, aucune action', () => {
    const p = propRefPatch(TONNEAU.id, undefined, CAT);
    expect(p).toEqual({ decor: { id: TONNEAU.id } });
  });
});

describe('propRefPatch — l’empreinte n’est PAS une propriété d’instance', () => {
  it('gros décor (tribune 3×1) → aucune empreinte posée sur l’entité : elle vient du catalogue', () => {
    expect(propRefPatch(TRIBUNE.id, undefined, CAT)).toEqual({ decor: { id: TRIBUNE.id } });
    expect(empreinteDuProp(entreeDe('props', TRIBUNE.id, CAT), { facing: 'S' }, 2)).toEqual({ w: 3, h: 1 });
  });
  it('décor 1×1 (tonneau) → seulement la ref', () => {
    expect(propRefPatch(TONNEAU.id, undefined, CAT)).toEqual({ decor: { id: TONNEAU.id } });
  });
});
