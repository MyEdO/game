/**
 * L'apparence d'un PNJ de campagne (`NPC`, `campagnes/lib.mjs`) se juge sous le catalogue du processus (#5070, #5081) :
 * une espèce posée à la base vivante est admise sans l'index des ids, et refusée une fois retirée.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
// @ts-expect-error - module ESM JS (pas de types)
import { NPC } from '../campagnes/lib.mjs';
import { resetData, setDataset } from '../../../src/data/overrides';
import { species } from '../../../src/data';
import { poserRegimeVivant, type RegimeVivant } from '../../../src/data/schemas/grammaire/idsVivants';

const ESPECE = 'espece-de-la-fixture-apparence';
const pnj = () => NPC('pnj-de-la-fixture', 1, 1, 'PNJ de la fixture', { appearance: { species: ESPECE }, statblock: {} });

let regime: RegimeVivant | undefined;
beforeEach(() => {
  regime = poserRegimeVivant(undefined);
});
afterEach(() => {
  poserRegimeVivant(regime);
  resetData();
});

describe('campagne — apparence jugée sous le catalogue du processus', () => {
  it('l’espèce posée à la base vivante est admise', () => {
    setDataset('species', [...species, { id: ESPECE, type: 'species', label: 'Espèce de la fixture' }] as never);
    expect(pnj().appearance.species).toBe(ESPECE);
  });

  it('sans elle, refusée', () => {
    expect(pnj).toThrow(/appearance\.species/);
  });
});
