import { beforeEach, describe, expect, it } from 'vitest';
import { applyLeafOps } from './effets/ops';
import { MAIN_RENDUE } from './effets/marche';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { garanti } from '../lib/garanti';
import type { HitLocation, Main } from '../engine/types';

// Désarmement sans bras désigné : la main tirée à la porte des jets. AA 07 l.144 ; #7583

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** Un héros qui tient `droite` et, s'il y en a une, `gauche`. */
function heros(droite: string, gauche?: string) {
  const objet = (id: string, uid: string) => ({ ...garanti(itemFromTrappingById(id, idsDeTest), id, 'arme du test'), uid, equipped: true });
  const c = combattantDeTest({ id: 'h', label: 'Héros', camp: 'groupe', items: [objet(droite, 'droite'), ...(gauche ? [objet(gauche, 'gauche')] : [])] });
  c.loadouts = [{ id: 'l1', main: 'droite', ...(gauche ? { secondaire: 'gauche' } : {}) }];
  c.activeLoadoutId = 'l1';
  recomputeLoadout(c);
  banc.setState({ party: [c], battle: null, pendingCascade: null });
}
const desarmer = (location: HitLocation) => {
  const { getState, setState } = banc;
  return applyLeafOps(getState, setState, getState().party[0], { type: 'ops', on: 'target', ops: [{ op: 'disarm' }] }, { auteurId: null, idNeuf: idsDeTest, location });
};
const tenues = (): Main[] => {
  const l = banc.getState().party[0].loadouts![0];
  return [...(l.main ? ['main' as const] : []), ...(l.secondaire ? ['secondaire' as const] : [])];
};

describe('désarmement sans bras désigné', () => {
  it.each([[1, ['secondaire']], [2, ['main']]] as const)('le dé tombé sur %i ouvre la main tirée', (de, restent) => {
    heros('dague', 'dague');
    expect(desarmer('corps')).toBe(MAIN_RENDUE);
    const etape = banc.getState().pendingCascade!.participants[0];
    expect(etape).toMatchObject({ kind: 'operationsDe', actorId: 'h', de: { spec: { n: 1, sides: 2 } } });
    expect(tenues(), 'rien ne tombe avant le dé').toEqual(['main', 'secondaire']);
    banc.getState().jetImposerLeResultat('cascadeTirage', de, etape.id);
    banc.getState().jetValider('cascade');
    expect(tenues()).toEqual(restent);
    expect(banc.getState().pendingCascade).toBeNull();
  });

  it('le bras du coup désigne la main : aucun dé', () => {
    heros('dague', 'dague');
    expect(desarmer('brasG')).not.toBe(MAIN_RENDUE);
    expect(tenues()).toEqual(['main']);
  });

  it('une arme à deux mains tombe des deux mains : aucun dé', () => {
    heros('hallebarde');
    expect(desarmer('corps')).not.toBe(MAIN_RENDUE);
    expect(tenues()).toEqual([]);
  });
});
