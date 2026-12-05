// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { poserLesReglesDuRoguelite } from '../noyau';
import { preferenceDef } from '../../../../src/noyau';
import { avancer, type RecitDeSalle } from '../jeu';
import { enRoute } from '../jeu/salles.testkit';
import { stockage } from '../sauvegarde';
import { reglerUnePreference } from '../../../../src/hote/preferences';
import { sousLaCadence } from '../../../../src/hote/cadence.testkit';
import { poserLEcranDeJsdom } from '../../../../hotes/kit/ecranDeJsdom.testkit';
import { jouerAuClic } from '../../../../hotes/pions/ecranDeCombat.testkit';
import { ouvrirLeCombatDeSalle } from './combat';

beforeAll(() => poserLesReglesDuRoguelite());

describe('le combat d’une salle s’ouvre dans l’écran des pions, en source vivante, dans la partie de la compagnie (#6036)', () => {
  sousLaCadence();
  poserLEcranDeJsdom();
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
  });
  afterEach(() => vi.useRealTimers());

  it('en manuel, chaque geste se joue au clic dans l’écran ; la rencontre close, la salle se solde en récit et la partie reprend sa cadence `auto`', () => {
    reglerUnePreference(stockage(), 'combat-cadence', 'manuel');
    const e = enRoute(3, [{ type: 'combat', ennemis: ['snotling'], faite: false }]);
    try {
      document.body.innerHTML = '<div id="combat" hidden></div>';
      const ecran = document.querySelector<HTMLElement>('#combat')!;
      const combat = avancer(e);
      if (!combat || !('solder' in combat)) throw new Error('la salle de combat rend son combat entré');
      let recit: RecitDeSalle | null = null;
      ouvrirLeCombatDeSalle(e, combat, 'reikwald', (r) => { recit = r; });
      expect([ecran.hidden, preferenceDef('combat-cadence')!.get()]).toEqual([false, 'manuel']);
      const compte = jouerAuClic(ecran, () => !!recit);
      expect(compte.case + compte.cible + compte.offre, JSON.stringify(compte)).toBeGreaterThan(0);
      expect(recit, 'la salle soldée depuis la rencontre close').toMatchObject({ titre: 'Embuscade', franchie: true });
      expect([ecran.hidden, preferenceDef('combat-cadence')!.get(), e.expedition!.index]).toEqual([true, 'auto', 1]);
    } finally { e.session.partie.fermer(); }
  }, 60_000);
});
