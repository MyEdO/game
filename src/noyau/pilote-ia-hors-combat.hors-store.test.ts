/**
 * LE PILOTE IA HORS COMBAT (MyEdO/game#5214, #5042) : l'IA joue le verbe du joueur au nom d'un héros d'une compagnie,
 * sans combat, par la primitive du pilote (`jouerPourLIA`). Le refus du verbe revient au pilote, et rien ne bouge ; le
 * verbe admis joue son effet.
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { engage } from './creation/engagement.testkit';
import { brouillonAuxJets } from './creation/remplir.testkit';
import { newDraft, withSpecies } from './creation/brouillon';
import { placeDuHeros } from './compagnies';
import { jouerPourLIA } from './cascade';
import { garanti } from '../lib/garanti';

/** Le groupe `a1` et la compagnie formée avec `b1`, un nain sans Talent de Destinée, hors combat. */
function ouvrir(): Banc {
  const banc = ouvrirLeBanc({ etat: { tientUneReserve: true } });
  banc.actions.recruterLeHeros(engage('a1'));
  banc.actions.creerLaCompagnie('Bande');
  banc.actions.recruterLeHeros({ brouillon: { ...brouillonAuxJets(withSpecies(newDraft(4242), 'nains'), 'presentation'), label: 'Nain' }, id: 'b1' }, banc.getState().compagnies[banc.getState().compagnies.length - 1].id);
  return banc;
}

const heros = (banc: Banc, id: string) => garanti(placeDuHeros(banc.getState(), id), id, 'héros placé').heros;

describe('le pilote IA joue le verbe du joueur hors combat (MyEdO/game#5214)', () => {
  it('le verbe refusé rend son refus au pilote, et rien ne bouge', () => {
    const banc = ouvrir();
    expect(banc.getState().battle).toBeNull();
    const avant = banc.getState();
    const refus = jouerPourLIA(banc.getState, 'b1', (a) => a.ecrireLHistorique('b1', { destinee: 'Venger son frère' }));
    expect(refus).toEqual({ motif: 'inapteALaDestinee' });
    expect(banc.getState(), 'rien ne bouge, journal compris').toBe(avant);
    banc.actions.ecrireLHistorique('b1', { destinee: 'Venger son frère' });
    expect(banc.getState().refus?.raison, 'le joueur lit le même refus au journal').toEqual(refus);
  });

  it('le verbe admis joue son effet', () => {
    const banc = ouvrir();
    expect(jouerPourLIA(banc.getState, 'b1', (a) => a.ecrireLHistorique('b1', { motivation: 'vengeance' }))).toBeNull();
    expect(heros(banc, 'b1').motivation).toBe('vengeance');
  });
});
