/**
 * LE PLAN SUIVI D'OFFICE (`ReglageDuTour.planDOffice`, MyEdO/game#7875) : à la clôture de la semaine, chaque Homme de main suit son plan
 * conseillé, une entrée au journal par bande ; chef et lieutenants à la main, chacun réglable. Banc du plan. CRB 048 l.43-45, l.70-72
 */
import { describe, expect, it } from 'vitest';
import { withBourseMoney } from '../engine/bourse';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { engage } from './creation/engagement.testkit';
import { ouvrirLeBancDuPlan, type BancDuPlan } from './delegationDuPlan.testkit';
import type { EtatDeJeu } from './etat';
import { ecrireActeur } from './monde/combatants';
import { planEnVue } from './planEnVue';
import { suivreLesPlansDOffice } from './progressionDOffice';
import { REGLAGE } from './tourDeCampagne.testkit';

const DOFFICE = { ...REGLAGE, planDOffice: true } as EtatDeJeu['reglageDuTour'];

/** Le groupe `a1`, patron de `a2` et `a3`, et la bande `b1`, patronne de `b2`, chacun soldat au plan de la suite, à 200 PX. */
function bandes(reglageDuTour: EtatDeJeu['reglageDuTour'] = DOFFICE): BancDuPlan {
  const lu = ouvrirLeBancDuPlan(200, false);
  const { getState: g, setState } = lu.banc;
  const autre = g().compagnies[1].id;
  setState({ tailleDuGroupe: 10 } as never);
  for (const [id, ou] of [['a2', undefined], ['a3', undefined], ['b2', autre]] as const) g().recruterLeHeros(engage(id), ou);
  const { planDeCarriere } = lu.heros('a1');
  setState((s) => ecrireActeur(s, ['a2', 'a3', 'b2'], (h) => withBourseMoney({ ...h, career: 'soldat', careerLevel: 1, planDeCarriere, xp: 200, patron: h.id === 'b2' ? 'b1' : 'a1' }, { gold: 0, silver: 0, brass: 0 }, idsDeTest)));
  setState({ reglageDuTour, tourDeCampagne: { numero: 3, debut: 0, graine: 1, ordres: {}, trajets: {}, rencontres: [] } } as never);
  return lu;
}
const clore = (lu: BancDuPlan) => suivreLesPlansDOffice(lu.banc.getState, lu.banc.setState);
const px = (lu: BancDuPlan) => ['a1', 'a2', 'a3', 'b1', 'b2'].map((id) => (lu.heros(id).xp ?? 0) < 200);

describe('le plan suivi d’office (MyEdO/game#7875)', () => {
  it('les Hommes de main de chaque bande de joueur progressent ; leurs chefs, non ; une entrée au journal par bande', () => {
    const lu = bandes();
    const avant = lu.banc.getState().journal.length;
    clore(lu);
    expect(px(lu)).toEqual([false, true, true, false, true]);
    const [groupe, autre] = lu.banc.getState().compagnies.map((c) => c.id);
    expect(lu.banc.getState().journal.slice(avant)).toMatchObject([
      { sorte: 'tour', fait: { genre: 'plans-suivis', numero: 3, compagnie: { id: groupe }, hommes: 2, progres: [{ heros: { id: 'a2' } }, { heros: { id: 'a3' } }] } },
      { sorte: 'tour', fait: { genre: 'plans-suivis', compagnie: { id: autre }, hommes: 1 } },
    ]);
    for (const e of lu.banc.getState().journal.slice(avant)) {
      if (e.sorte !== 'tour' || e.fait.genre !== 'plans-suivis') throw new Error('un fait des plans suivis');
      expect(e.fait.progres.every((p) => p.acquis.length > 0), 'ce que chacun a acquis').toBe(true);
    }
    expect([lu.banc.getState().levee, lu.banc.getState().refus]).toEqual([null, null]);
  });

  it('réglé membre par membre : le chef suit le sien, un Homme de main garde ses PX', () => {
    const lu = bandes();
    lu.banc.getState().fixerLaProgression('a1', true);
    lu.banc.getState().fixerLaProgression('a2', false);
    expect(['a1', 'a2', 'a3'].map((id) => planEnVue(lu.banc.getState(), id)!.dOffice)).toMatchObject([
      { suivi: true, geste: { verbe: 'fixerLaProgression', args: ['a1', false] } }, { suivi: false, geste: { args: ['a2', true] } }, { suivi: true },
    ]);
    clore(lu);
    expect(px(lu)).toEqual([true, false, true, false, true]);
  });

  it('la bourse pleine devant un étal ouvert : les PX se dépensent, rien ne s’achète', () => {
    const lu = bandes();
    lu.stockTire();
    lu.banc.setState((s) => ecrireActeur(s, ['a2', 'a3'], (h) => withBourseMoney(h, { gold: 100, silver: 0, brass: 0 }, idsDeTest)));
    const [bourses, stock] = [['a2', 'a3'].map(lu.bourse), lu.enStock()];
    expect(stock, 'article en stock').toBeGreaterThan(0);
    clore(lu);
    expect([px(lu).slice(1, 3), ['a2', 'a3'].map(lu.bourse), ['a2', 'a3'].map(lu.unites), lu.enStock()]).toEqual([[true, true], bourses, [0, 0], stock]);
  });

  it('sans rien à dépenser, rien au journal', () => {
    const lu = bandes();
    lu.banc.setState((s) => ecrireActeur(s, ['a2', 'a3', 'b2'], (h) => ({ ...h, xp: 0 })));
    const avant = lu.banc.getState().journal.length;
    clore(lu);
    expect(lu.banc.getState().journal.length).toBe(avant);
  });

  it('sans le réglage, personne, et rien ne s’y règle', () => {
    const lu = bandes(REGLAGE as EtatDeJeu['reglageDuTour']);
    clore(lu);
    lu.banc.getState().fixerLaProgression('a2', false);
    expect([px(lu), lu.heros('a2').suitSonPlan, planEnVue(lu.banc.getState(), 'a2')!.dOffice]).toEqual([[false, false, false, false, false], undefined, undefined]);
  });
});
