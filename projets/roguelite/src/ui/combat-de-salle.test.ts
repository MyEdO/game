// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { poserLesReglesDuRoguelite } from '../noyau';
import { preferenceDef } from '../../../../src/noyau';
import { avancer, combatRepris, type RecitDeSalle } from '../jeu';
import { enRoute } from '../jeu/salles.testkit';
import { charger, sauver, stockage } from '../sauvegarde';
import { reglerUnePreference } from '../../../../src/hote/preferences';
import { sousLaCadence } from '../../../../src/hote/cadence.testkit';
import { poserLEcranDeJsdom } from '../../../../hotes/kit/ecranDeJsdom.testkit';
import * as combatDeLHote from '../../../../src/hote/combat';
import type { Pas } from '../../../../src/hote/combat';
import { cliquer, GESTE_DU_RECIT, jouerAuClic } from '../../../../hotes/pions/ecranDeCombat.testkit';
import { ouvrirLeCombatDeSalle, revoirLeCombat } from './combat';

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

  it('rechargée en plein combat, la partie rouvre l’écran sur la même rencontre ; finie, la salle se solde une fois', () => {
    reglerUnePreference(stockage(), 'combat-cadence', 'manuel');
    const e = enRoute(3, [{ type: 'combat', ennemis: ['snotling'], faite: false }]);
    let relue: ReturnType<typeof charger> = null;
    try {
      document.body.innerHTML = '<div id="combat" hidden></div>';
      const ecran = document.querySelector<HTMLElement>('#combat')!;
      sauver(e);
      const combat = avancer(e);
      if (!combat || !('solder' in combat)) throw new Error('la salle de combat rend son combat entré');
      const rencontre = e.etat.battle!.combatants.map((c) => c.id).sort();
      const butin = e.expedition!.salles[0].butin;
      const recits: RecitDeSalle[] = [];
      ouvrirLeCombatDeSalle(e, combat, 'reikwald', (r) => recits.push(r));
      let clics = 0;
      jouerAuClic(ecran, () => clics++ >= 3);
      e.session.partie.fermer();
      relue = charger();
      const repris = relue && combatRepris(relue);
      expect(repris, 'la partie rechargée a sa bataille ouverte').toBeTruthy();
      expect(relue!.etat.battle!.combatants.map((c) => c.id).sort(), 'la même rencontre').toEqual(rencontre);
      ouvrirLeCombatDeSalle(relue!, repris!, 'reikwald', (r) => recits.push(r));
      expect([ecran.hidden, [...ecran.querySelectorAll<HTMLElement>('.pion')].map((p) => p.dataset.id).sort()], 'l’écran rouvert sur ses pions').toEqual([false, rencontre]);
      jouerAuClic(ecran, () => recits.length > 0);
      expect(recits, 'une solde').toHaveLength(1);
      expect(recits[0]).toMatchObject({ titre: 'Embuscade', franchie: true, lignes: expect.arrayContaining([expect.stringMatching(new RegExp(`^Butin : ${butin} CO`))]) });
      expect([relue!.expedition!.index, relue!.etat.battle, preferenceDef('combat-cadence')!.get()]).toEqual([1, null, 'auto']);
    } finally { relue?.session.partie.fermer(); }
  }, 60_000);

  it('revoir le combat d’une salle l’ouvre en source figée, sur les pas relevés pendant le combat joué', () => {
    const vrai = combatDeLHote.releveDuCombat;
    let releves: Pas[] | null = null;
    vi.spyOn(combatDeLHote as unknown as Record<string, unknown>, 'releveDuCombat', 'get').mockReturnValue((...a: Parameters<typeof vrai>) => {
      const r = vrai(...a);
      releves = r.pas;
      return r;
    });
    reglerUnePreference(stockage(), 'combat-cadence', 'manuel');
    const e = enRoute(3, [{ type: 'combat', ennemis: ['snotling'], faite: false }]);
    try {
      document.body.innerHTML = '<div id="combat" hidden></div>';
      const ecran = document.querySelector<HTMLElement>('#combat')!;
      const combat = avancer(e);
      if (!combat || !('solder' in combat)) throw new Error('la salle de combat rend son combat entré');
      let recit: RecitDeSalle | null = null;
      ouvrirLeCombatDeSalle(e, combat, 'reikwald', (r) => { recit = r; });
      jouerAuClic(ecran, () => !!recit);
      const joue = (recit as RecitDeSalle | null)?.combat;
      expect([joue?.issue, joue?.pas.length]).toEqual(['victoire', releves!.length]);
      expect(joue!.pas, 'les pas du combat joué, relevés par l’écran vivant').toBe(releves);
      let revu = false;
      revoirLeCombat(joue!, 'reikwald', () => { revu = true; });
      expect([ecran.hidden, !!ecran.querySelector('.main'), !!ecran.querySelector('.cadence')], 'la source figée : ni main ni cadence').toEqual([false, false, false]);
      cliquer(ecran.querySelector('[data-v="0"]')!);
      expect([ecran.querySelector('#round')!.textContent, ecran.querySelector('.ecran-plein [data-piece="issue"] .banniere')?.textContent])
        .toEqual([`Round ${joue!.pas[joue!.pas.length - 1].round}`, 'Victoire']);
      cliquer(ecran.querySelector(GESTE_DU_RECIT)!);
      expect([revu, ecran.hidden]).toEqual([true, true]);
    } finally { e.session.partie.fermer(); }
  }, 60_000);
});
