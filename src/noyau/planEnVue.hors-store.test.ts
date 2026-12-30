/**
 * LE PLAN CONSEILLÉ EN VUE (MyEdO/game#5214 D2, #5601) : `planEnVue` donne, par héros, les étapes de son plan
 * (`planDuNiveau`), chaque objet de son plan qui lui manque (`equipementManquant`) avec ce qui le refuse au lieu de sa
 * compagnie (`lignesDuLieu`), et le geste `suivreLePlanDuHeros` avec son refus, que le siège qui tient le héros joue
 * (`appliquerLIntentionDUnSiege`).
 *
 * Carte, échoppe, article et plan DÉCLARÉS par le banc du plan (`delegationDuPlan.testkit.ts`).
 */
import { describe, expect, it } from 'vitest';
import { ECHOPPE, REF_DE_L_ARTICLE, ouvrirLeBancDuPlan } from './delegationDuPlan.testkit';
import { appliquerLIntentionDUnSiege } from './intentionsDeSiege';
import { planEnVue } from './planEnVue';
import { planDuNiveau } from './monde/planDuNiveau';
import { selectionDuLieu } from './merchantFlow';
import { ecrireActeur } from './monde/combatants';
import { withBourseMoney } from '../engine/bourse';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { garanti } from '../lib/garanti';
import { nomDe } from '../engine/nom';
import { sourceDeLaGraine } from './rollSeam';

const ARTICLE = { ref: REF_DE_L_ARTICLE, nom: 'Article de test' };

describe('le plan conseillé d’un héros en vue (MyEdO/game#5214 D2)', () => {
  it('au lieu de l’échoppe : ses étapes, l’objet en stock sans refus, et le geste ouvert', () => {
    const lu = ouvrirLeBancDuPlan(1000, false);
    const g = lu.banc.getState;
    expect(lu.stockTire(), 'article en stock').toBeGreaterThan(0);
    const vue = garanti(planEnVue(g(), 'a1'), 'a1', 'plan en vue');
    const etapes = planDuNiveau(lu.heros('a1'), sourceDeLaGraine, selectionDuLieu(g(), 'a1')).map(({ geste: _geste, ...e }) => e);
    expect(etapes.length, 'le plan a des étapes').toBeGreaterThan(0);
    expect(vue.etapes.map(({ refus: _refus, ...e }) => e), 'les étapes du plan, sans leur geste').toEqual(etapes);
    expect(vue.etapes[0], 'la première : l’Endurance du plan').toMatchObject({ genre: 'carac', id: 'endurance' });
    expect(vue.objets).toEqual([{ ...ARTICLE, refus: null }]);
    expect(vue.suivre).toEqual({ geste: { verbe: 'suivreLePlanDuHeros', args: ['a1'] }, refus: null });
  });

  it('le geste, joué par le siège qui tient le héros, achète l’objet à l’étal et dépense ses PX', () => {
    const lu = ouvrirLeBancDuPlan(1000, false);
    const g = lu.banc.getState;
    const stock = lu.stockTire();
    expect(stock, 'article en stock').toBeGreaterThan(0);
    const { geste } = garanti(planEnVue(g(), 'a1'), 'a1', 'plan en vue').suivre;
    expect(appliquerLIntentionDUnSiege(g, g().net.mySeat, geste.verbe, geste.args)).toBe('appliquee');
    expect(lu.unites('a1'), 'l’objet du plan va au héros').toBe(1);
    expect(lu.enStock(), 'le stock s’épuise de 1').toBe(stock - 1);
    expect(lu.heros('a1').xp, 'ses PX se dépensent').toBeLessThan(1000);
  });

  it('sous un étal ouvert, le geste se ferme sur le refus du verbe', () => {
    const lu = ouvrirLeBancDuPlan(1000, false);
    lu.banc.getState().ouvrirLaBoutique(ECHOPPE);
    expect(garanti(planEnVue(lu.banc.getState(), 'a1'), 'a1', 'plan en vue').suivre.refus).toEqual({ motif: 'mainTenue' });
  });

  it('l’objet que la bourse du héros ne paie pas est refusé à l’étal, par le refus de la ligne', () => {
    const lu = ouvrirLeBancDuPlan(1000, false);
    lu.stockTire();
    lu.banc.setState((s) => ecrireActeur(s, 'a1', (h) => withBourseMoney(h, { gold: 0, silver: 0, brass: 0 }, idsDeTest)));
    const vue = garanti(planEnVue(lu.banc.getState(), 'a1'), 'a1', 'plan en vue');
    expect(vue.objets).toEqual([{ ...ARTICLE, refus: { genre: 'etal', refus: { motif: 'bourseDuPayeurInsuffisante', qui: nomDe(lu.heros('a1')), cout: { gold: 0, silver: 1, brass: 0 } } } }]);
    expect(vue.suivre.refus, 'ses PX paient la première étape').toBeNull();
  });

  it('hors du lieu de l’échoppe, l’objet est hors du lieu ; sans PX, le geste se ferme sur la première étape', () => {
    const lu = ouvrirLeBancDuPlan(0, true);
    const vue = garanti(planEnVue(lu.banc.getState(), 'a1'), 'a1', 'plan en vue');
    expect(vue.objets).toEqual([{ ...ARTICLE, refus: { genre: 'horsDuLieu' } }]);
    expect(vue.suivre.refus).toEqual({ motif: 'pxDeLaPremiereEtape', etape: vue.etapes[0].label, px: vue.etapes[0].cout });
  });
});
