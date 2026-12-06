// @vitest-environment jsdom
/** La bataille des ruines rejouée dans `pions` (MyEdO/game#5203) : chaque pas posé jusqu'au dernier, chaque vaincu
 *  dessiné selon son état. */
import { describe, expect, it } from 'vitest';
import { gisant, pionsDu, poserLePas } from '../../../hotes/pions/ecranDeCombat';
import { livrerBataille } from '../bataille';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import { deuxBandes } from './bandes.testkit';

describe('la bataille des ruines posée pas à pas sur le plateau des pions', () => {
  sousLaCadence('auto');

  it('chaque pas montre exactement ses pions ; au dernier, chaque vaincu est dessiné gisant ou sorti selon son état', () => {
    const { o, adversaire } = deuxBandes(1, [15, 15]);
    const issue = (() => {
      try {
        return livrerBataille(o, adversaire);
      } finally {
        o.partie.fermer();
      }
    })();
    expect(['victoire', 'defaite']).toContain(issue.issue);
    const conteneur = document.createElement('div');
    for (const pas of issue.pas) {
      poserLePas(conteneur, pas);
      expect([...conteneur.querySelectorAll<HTMLElement>('.pion')].map((el) => el.dataset.id).sort()).toEqual(pionsDu(pas).map((c) => c.id).sort());
    }
    const dernier = issue.pas[issue.pas.length - 1]!;
    const vaincus = dernier.plateau.filter((c) => (issue.issue === 'victoire' ? c.camp !== 'heros' : c.camp === 'heros'));
    const dessin = (id: string) => conteneur.querySelector(`.pion[data-id="${id}"]`)!.classList;
    for (const c of vaincus) {
      expect(c.horsCombat || gisant(c), `${c.id} reste dans la rencontre`).toBe(true);
      expect([dessin(c.id).contains('gisant'), dessin(c.id).contains('sorti')], c.id).toEqual([!c.sorti, c.sorti]);
    }
  }, 120_000); // banc : trente héros créés puis quinze contre quinze en cadence auto (MyEdO/game#5203)
});
