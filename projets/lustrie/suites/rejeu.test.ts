// @vitest-environment jsdom
/** « Rejouer le combat », dans la page de Skeggi : le combat en scène que le groupe vient de finir se reprend juste avant qu'il ne l'engage.
 *  MyEdO/game#8041 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTO_SLOT, ecrireLaSauvegarde, lireLaSauvegarde } from '../../../src/hote/sauvegardes';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import { stockageEnMemoire } from '../../../src/lib/stockage.testkit';
import { combatOuvert } from '../../../hotes/pions/combatALEcran';
import { cliquer, jouerAuClic } from '../../../hotes/pions/ecranDeCombat.testkit';
import { poserLEcranDeJsdom } from '../../../hotes/pions/ecranDeJsdom.testkit';
import { contenu, partie } from '../skeggi';
import { demarrer } from '../skeggi-page';
import { avec, conteur } from './conteur.testkit';
import { sauver } from './skeggi.testkit';

const DU_GROUPE = { ...contenu, id: contenu.id + '-joueur' };
const COMBATTRE = '.gs-conversation [data-reponse="eviter-les-guetteurs/combat"]';
const REJOUER = '.joueur-de-campagne .combat .main [data-id="rejouer"][data-jeu]';

describe('« Rejouer le combat » dans Skeggi', () => {
  sousLaCadence('auto');
  poserLEcranDeJsdom();
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('devant les guetteurs de Pahuax, le combat perdu se rejoue : le groupe se retrouve devant eux, tel qu’il y était, et peut choisir autrement', () => {
    const stockage = stockageEnMemoire();
    avec(partie.prets[0].id, (j, s) => {
      conteur(j, s, 'envie_riche').flow({ type: 'ops', on: 'groupe', ops: [{ op: 'wounds', amount: s().party[0].wounds.current - 1 }, { op: 'deplacerCompagnie', vers: { lieu: { id: 'pahuax' } } }] } as never);
      j.o.partie.envoyer({ type: 'entrerAuSite', args: [] } as never);
      ecrireLaSauvegarde(stockage, DU_GROUPE, AUTO_SLOT, sauver(j.o));
    });
    const page = document.createElement('main');
    page.dataset.theme = 'campagne';
    document.body.replaceChildren(page);
    const presser = (sel: string) => {
      expect(page.querySelector(sel), sel).not.toBeNull();
      cliquer(page.querySelector(sel)!);
      vi.runAllTimers();
      expect(page.querySelector('.joueur-de-campagne .refus')?.textContent ?? null, `refus après ${sel}`).toBeNull();
    };
    const garde = () => lireLaSauvegarde(stockage, DU_GROUPE, AUTO_SLOT)!;
    demarrer(page, stockage, () => 1);
    presser('[data-id="continuer"]');
    const avant = garde();
    for (let fois = 0; fois < 2; fois++) {
      presser(COMBATTRE);
      expect(combatOuvert(), 'le combat s’ouvre').toBe(true);
      jouerAuClic(page.querySelector<HTMLElement>('.joueur-de-campagne .combat')!, () => !combatOuvert() || !!page.querySelector(REJOUER));
      presser(REJOUER);
      expect([combatOuvert(), !!page.querySelector(COMBATTRE)], 'devant les guetteurs, à choisir de nouveau').toEqual([false, true]);
      expect(garde().data.party, 'le groupe tel qu’avant le combat').toEqual(avant.data.party);
    }
    expect(garde().tirage, 'à d’autres dés').not.toEqual(avant.tirage);
    page.remove();
  }, 180_000);
});
