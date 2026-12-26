/**
 * L'IA SE SERT DE CHAQUE GESTE du cœur 4e (#5042) : son tour joué emploie dans une situation de combat au moins chaque
 * manœuvre, chaque geste qu'un sort ou un objet offre et chaque geste de la barre, ou l'entrée figure au stock (`STOCK`), qui
 * ne peut que baisser.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { setCadence } from '../engine/cadence';
import { scenario as belierPorte } from '../scenes/test-scenarios/42-belier-porte';
import { scenario as duelNaval } from '../scenes/test-scenarios/duel-naval';
import { surUnBancHorsTest } from './banc.testkit';
import { ACCORD, catalogueDeLaPasse, ecartsAuStock, FAMILLES_DE_GESTES, gestesNonServis, nonServisHorsDuStock } from './iaDuContenu.testkit';

const COEUR = '4e';

describe.each([['par défaut', false], ['optionnelles toutes actives', true]] as const)('les gestes, règles %s', (_, toutes) => {
  let releve: ReturnType<typeof gestesNonServis>;
  beforeAll(() => {
    releve = surUnBancHorsTest((banc) => { banc.recomposer(catalogueDeLaPasse(COEUR, toutes)); setCadence('auto'); return gestesNonServis(banc, { duelNaval, belierPorte }); });
  }, 300_000);

  it.each(FAMILLES_DE_GESTES)('%s : chacun est servi, ou au stock', (famille) => {
    if (toutes) expect(nonServisHorsDuStock(releve[famille], COEUR, famille)).toEqual([]);
    else expect(ecartsAuStock(releve[famille], COEUR, famille)).toEqual(ACCORD);
  });
});
