import { describe, it, expect } from 'vitest';
import { propRefPatch } from './sceneEdit';
import { EMPTY_FLOW } from '../engine/flowCore';
import { empreinteDuProp } from '../data/schemas/props.types';
import { catalogueDuBanc } from './banc.testkit';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';

const decorsDuBanc = collectionDuCatalogue('props', catalogueDuBanc());
const CAT = catalogueDeTest({ 'props.json': decorsDuBanc.filter(({ id }) => ['coffre', 'tonneau', 'tribune'].includes(id)) });

describe('propRefPatch — l’action de FOUILLE pré-armée à la pose d’un décor `searchable`', () => {
  it('décor searchable sans action → pré-arme une action `fouiller` à Flow vide, jouable une fois', () => {
    const p = propRefPatch('coffre', undefined, CAT);
    expect(p.decor?.id).toBe('coffre');
    expect(p.usable).toEqual({ actions: [{ id: 'fouiller', flow: EMPTY_FLOW, unique: true }] });
  });
  it('la fouille suit le même décor dans deux catalogues alternés', () => {
    const coffre = entreeDe('props', 'coffre', CAT)!;
    const sansFouille = catalogueDeTest({ 'props.json': [{ ...coffre, searchable: false }] });
    const aUneAction = (cat: typeof CAT) => propRefPatch('coffre', undefined, cat).usable?.actions?.some((action) => action.id === 'fouiller');
    expect(aUneAction(CAT)).toBe(true);
    expect(aUneAction(sansFouille)).toBeUndefined();
    expect(aUneAction(CAT)).toBe(true);
  });
  it('décor searchable dont l’instance porte DÉJÀ une action → la liste de l’auteur est intacte', () => {
    const deja = { actions: [{ id: 'ouvrir', flow: EMPTY_FLOW }] };
    const p = propRefPatch('coffre', { usable: deja }, CAT);
    expect(p).toEqual({ decor: { id: 'coffre' } });
    expect('usable' in p).toBe(false);
  });
  it('l’ASSISE déjà activée survit à la pré-arme : les deux faits cohabitent dans l’enveloppe', () => {
    const p = propRefPatch('coffre', { usable: { assise: true } }, CAT);
    expect(p.usable).toEqual({ assise: true, actions: [{ id: 'fouiller', flow: EMPTY_FLOW, unique: true }] });
  });
  it('décor pur (non searchable) → seulement ref, aucune action', () => {
    const p = propRefPatch('tonneau', undefined, CAT);
    expect(p).toEqual({ decor: { id: 'tonneau' } });
  });
});

describe('propRefPatch — l’empreinte n’est PAS une propriété d’instance', () => {
  it('gros décor (tribune 3×1) → aucune empreinte posée sur l’entité : elle vient du catalogue', () => {
    expect(propRefPatch('tribune', undefined, CAT)).toEqual({ decor: { id: 'tribune' } });
    expect(empreinteDuProp(entreeDe('props', 'tribune', CAT), 'S', 2)).toEqual({ w: 3, h: 1 });
  });
  it('décor 1×1 (tonneau) → seulement la ref', () => {
    expect(propRefPatch('tonneau', undefined, CAT)).toEqual({ decor: { id: 'tonneau' } });
  });
});
