// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { jouerLeCombat } from '../../src/hote/combat';
import { partieDuScenario } from './partie.testkit';
import type { Habillage } from './plateau';
import { gisant, pionsDu, poserLePas } from './rejeu';

const HABILLAGE: Habillage = { figurine: (pion) => `<svg class="figurine" data-figurine="${pion.id}"></svg>` };

describe('le combat de « La salle et le réduit » posé pas à pas sur le plateau des pions (#5200)', () => {
  const o = partieDuScenario('salle-et-reduit', 7);
  const issue = jouerLeCombat(o, [o.lancement]);
  o.partie.fermer();
  const conteneur = document.createElement('div');

  it('se joue jusqu’à une victoire ou une défaite', () => {
    expect(['victoire', 'defaite']).toContain(issue.issue);
  });

  it('chaque pas montre le plateau de son terrain et exactement ses pions, chacun à sa case', () => {
    for (const pas of issue.pas) {
      const plateau = poserLePas(conteneur, pas, HABILLAGE);
      expect(plateau.terrain).toBe(pas.terrain);
      expect(conteneur.querySelectorAll('.case')).toHaveLength(pas.terrain.cases.filter(Boolean).length);
      const poses = [...conteneur.querySelectorAll<HTMLElement>('.pion')].map((el) => [el.dataset.id, Number(el.dataset.px), Number(el.dataset.py)]);
      const attendus = pionsDu(pas).map((c) => [c.id, ...plateau.centre(c.pos![0], c.pos![1], c.empreinte)]);
      expect(poses.sort()).toEqual(attendus.sort());
    }
  });

  it('au dernier pas, tout le camp vaincu est hors de combat (mort, sorti ou Inconscient) et dessiné gisant', () => {
    const dernier = issue.pas[issue.pas.length - 1];
    poserLePas(conteneur, dernier, HABILLAGE);
    const vaincus = dernier.plateau.filter((c) => (issue.issue === 'victoire' ? c.camp !== 'heros' : c.camp === 'heros'));
    expect(vaincus.length).toBeGreaterThan(0);
    for (const c of vaincus) {
      expect(gisant(c)).toBe(true);
      expect(conteneur.querySelector(`.pion[data-id="${c.id}"]`)!.classList.contains('gisant')).toBe(true);
    }
  });
});
