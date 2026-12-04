// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { jouerLeCombat, type Pas } from '../../src/hote/combat';
import { partieDuScenario } from './partie.testkit';
import { cliquerDansLeRejeu, gisant, ouvrirLeRejeu, pionsDu, poserLePas } from './rejeu';


describe('le combat de « La salle et le réduit » posé pas à pas sur le plateau des pions (#5200)', () => {
  const o = partieDuScenario('salle-et-reduit', 7, 'auto');
  const issue = jouerLeCombat(o, [o.lancement]);
  o.partie.fermer();
  const conteneur = document.createElement('div');

  it('se joue jusqu’à une victoire ou une défaite', () => {
    expect(['victoire', 'defaite']).toContain(issue.issue);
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
    const jauge = el.querySelector('.pv-fig');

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

  it('le rejeu fermé à son issue n’a plus aucun minuteur : ses animations en cours s’annulent avec lui', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      const ecran = document.createElement('div');
      document.body.append(ecran);
      ouvrirLeRejeu(ecran, {
        issue, suite: '', fin: () => {}, habillage: {}, icones: { combat: '', journal: '' },
        libelleDEtat: (e) => String(e), nomDeSort: () => 'Sort', gloser: () => {},
      });
      while (vi.getTimerCount() === 1) vi.advanceTimersToNextTimer();
      const enCours = vi.getTimerCount();
      cliquerDansLeRejeu(ecran.querySelector('[data-v="0"]')!);
      cliquerDansLeRejeu(ecran.querySelector('#combat-fin')!);
      expect([enCours > 1, ecran.hidden, vi.getTimerCount()]).toEqual([true, true, 0]);
      ecran.remove();
    } finally {
      vi.useRealTimers();
    }
  });
});
