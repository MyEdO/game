// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { jouerLeCombat, type Pas } from '../../src/hote/combat';
import { partieDuScenario } from './partie.testkit';
import { dureeDesEffets, gisant, pionsDu, poserLePas } from './rejeu';


describe('le combat de « La salle et le réduit » posé pas à pas sur le plateau des pions (#5200)', () => {
  const o = partieDuScenario('salle-et-reduit', 7);
  const issue = jouerLeCombat(o, [o.lancement]);
  o.partie.fermer();
  const conteneur = document.createElement('div');

  it('se joue jusqu’à une victoire ou une défaite', () => {
    expect(['victoire', 'defaite']).toContain(issue.issue);
  });

  it('chaque pas relève ce que ses coups donnent à voir (`effetsDeLAppel`) : chaque coup rendu est un coup relevé du même pas, et prend son temps', () => {
    const rendus = issue.pas.flatMap((p) => p.effets.filter((e) => e.quoi === 'coup').map((e) => ({ p, e })));
    expect(rendus.length, 'le combat donne des coups à voir').toBeGreaterThan(0);
    for (const { p, e } of rendus) {
      expect(p.coups.some((c) => c.vers === e.vers && (e.de === null || c.de === e.de)), `${e.de} → ${e.vers}`).toBe(true);
      expect(dureeDesEffets(p.effets)).toBeGreaterThan(0);
    }
  });

  it('chaque pas montre le plateau de son terrain et exactement ses pions, chacun à sa case', () => {
    for (const pas of issue.pas) {
      const plateau = poserLePas(conteneur, pas);
      expect(plateau.terrain).toBe(pas.terrain);
      expect(conteneur.querySelectorAll('.case')).toHaveLength(pas.terrain.cases.filter(Boolean).length);
      const poses = [...conteneur.querySelectorAll<HTMLElement>('.pion')].map((el) => [el.dataset.id, Number(el.dataset.px), Number(el.dataset.py)]);
      const attendus = pionsDu(pas).map((c) => [c.id, ...plateau.centre(c.pos![0], c.pos![1], c.empreinte)]);
      expect(poses.sort()).toEqual(attendus.sort());
    }
  });

  it('le même pion change de figurine entre deux pas et garde sa jauge', () => {
    const racine = document.createElement('div');
    const pas = issue.pas[0];
    const c = pionsDu(pas).find((q) => q.camp === 'heros' && q.portee)!;
    const portee = c.portee!;
    const avecArme = (id: 'epee' | 'arc'): Pas => ({
      ...pas,
      plateau: pas.plateau.map((q) => q.id === c.id ? { ...q, portee: {
        ...portee,
        portees: [
          { cle: { champ: 'apparence', id }, point: 'main', mains: 1, label: id },
          ...portee.portees.filter((p) => p.point !== 'main'),
        ],
      } } : q),
    });
    const pion = () => racine.querySelector<HTMLElement>(`.pion[data-id="${CSS.escape(c.id)}"]`)!;
    const epee = avecArme('epee');
    const arc = avecArme('arc');
    poserLePas(racine, epee);
    const el = pion();
    const svg = el.querySelector('svg.figurine')!;
    const jauge = document.createElement('span');
    jauge.className = 'pv-fig';
    el.append(jauge);

    poserLePas(racine, arc);
    const nouveauSvg = pion().querySelector('svg.figurine')!;
    expect(pion()).toBe(el);
    expect(el.querySelector('.pv-fig')).toBe(jauge);
    expect(nouveauSvg.outerHTML).not.toBe(svg.outerHTML);
    poserLePas(racine, arc);
    expect(pion().querySelector('svg.figurine')).toBe(nouveauSvg);
  });

  it('un pion sorti de la rencontre est dessiné sorti et debout, un pion tombé est dessiné gisant (MyEdO/game#5203)', () => {
    const racine = document.createElement('div');
    const pas = issue.pas[0];
    const [sorti, tombe] = pionsDu(pas);
    poserLePas(racine, { ...pas, plateau: pas.plateau.map((c) => (
      c.id === sorti!.id ? { ...c, horsCombat: true, sorti: true } : c.id === tombe!.id ? { ...c, horsCombat: true, sorti: false } : c)) });
    const dessin = (id: string) => racine.querySelector(`.pion[data-id="${CSS.escape(id)}"]`)!.classList;
    expect([sorti!.id, tombe!.id].map((id) => [dessin(id).contains('sorti'), dessin(id).contains('gisant')])).toEqual([[true, false], [false, true]]);
  });

  it('au dernier pas, tout le camp vaincu est tombé (mort ou Inconscient) et dessiné gisant, ou sorti de la rencontre et dessiné sorti', () => {
    const dernier = issue.pas[issue.pas.length - 1];
    poserLePas(conteneur, dernier);
    const vaincus = dernier.plateau.filter((c) => (issue.issue === 'victoire' ? c.camp !== 'heros' : c.camp === 'heros'));
    expect(vaincus.length).toBeGreaterThan(0);
    for (const c of vaincus) {
      const pion = conteneur.querySelector(`.pion[data-id="${c.id}"]`)!;
      expect([gisant(c) !== c.sorti, pion.classList.contains('gisant'), pion.classList.contains('sorti')], c.id).toEqual([true, gisant(c), c.sorti]);
    }
  });
});
