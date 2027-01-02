// @vitest-environment jsdom
/** La bataille des ruines rejouée dans `pions` (MyEdO/game#5203) : chaque pas posé jusqu'au dernier, chaque vaincu
 *  dessiné selon son état. */
import { describe, expect, it } from 'vitest';
import { poserLePas } from '../../../hotes/pions/animationDuCoup';
import { fermerLeCombat, ouvrirLeCombat } from '../../../hotes/pions/ecranDeCombat';
import { gisant } from '../../../hotes/pions/pionCouche';
import { poserLEcranDeJsdom } from '../../../hotes/pions/ecranDeJsdom.testkit';
import { VIE_DE_LA_PAGE } from '../../../hotes/pions/page';
import { livrerBataille } from '../bataille';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import { deuxBandes } from './bandes.testkit';
import { pionsDu } from '../../../hotes/pions/mesuresDesPions';

describe('la bataille des ruines posée pas à pas sur le plateau des pions', () => {
  sousLaCadence('auto');
  poserLEcranDeJsdom();

  it('chaque pas montre exactement ses pions ; au dernier, chaque vaincu est dessiné gisant ou sorti selon son état', () => {
    const { o, adversaire } = deuxBandes(1, [3, 3]);
    const issue = (() => {
      try {
        return livrerBataille(o, adversaire);
      } finally {
        o.partie.fermer();
      }
    })();
    expect(issue.issue).not.toBe('impasse');
    const conteneur = document.createElement('div');
    for (const pas of issue.pas) {
      poserLePas(conteneur, pas);
      expect([...conteneur.querySelectorAll<HTMLElement>('.pion')].map((el) => el.dataset.id).sort()).toEqual(pionsDu(pas).map((c) => c.id).sort());
    }
    const dernier = issue.pas[issue.pas.length - 1]!;
    const vaincus = dernier.plateau.filter((c) => (issue.issue === 'victoire' ? c.camp !== 'groupe' : c.camp === 'groupe'));
    const dessin = (id: string) => conteneur.querySelector(`.pion[data-id="${id}"]`)!.classList;
    for (const c of vaincus) {
      expect(c.horsCombat || gisant(c), `${c.id} reste dans la rencontre`).toBe(true);
      expect([dessin(c.id).contains('gisant'), dessin(c.id).contains('sorti')], c.id).toEqual([!c.sorti, c.sorti]);
    }
    const ecran = document.createElement('div');
    ecran.className = 'en-scene';
    document.body.replaceChildren(ecran);
    ouvrirLeCombat(ecran, { vie: VIE_DE_LA_PAGE, issue, suite: '', fin: () => {} });
    const rangs = new Map(issue.pas[0]!.plateau.map((c) => [c.id, c.chevrons]));
    const montres = [...ecran.querySelectorAll<HTMLElement>('.gs-ordre > .rang')].map((r) => [r.dataset.id!.split('/').pop(), Number(r.querySelector<HTMLElement>('.gs-chevrons')?.dataset.rang)]);
    expect(montres.length).toBeGreaterThan(0);
    expect(montres.filter(([, rang]) => !rang)).toEqual([]);
    expect(montres, 'l’ordre du tour montre le rang de chacun').toEqual(montres.map(([id]) => [id, rangs.get(String(id))]));
    fermerLeCombat();
  }, 60_000);
});
