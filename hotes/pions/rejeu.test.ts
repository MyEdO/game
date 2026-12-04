// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { jouerLeCombat, type Pas } from '../../src/hote/combat';
import { partieDuScenario } from './partie.testkit';
import { fermerLeRejeu, gisant, ouvrirLeRejeu, pionsDu, poserLePas, rejeuOuvert, type RejeuDuProjet } from './rejeu';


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
});

describe('le rejeu tient tous ses minuteurs et les annule ensemble (MyEdO/game#5850)', () => {
  const o = partieDuScenario('salle-et-reduit', 7, 'auto');
  const issue = jouerLeCombat(o, [o.lancement]);
  o.partie.fermer();
  const fin = vi.fn();
  const projet: RejeuDuProjet = {
    issue, suite: '', fin, habillage: {}, icones: { combat: '', journal: '' },
    libelleDEtat: (id) => id, nomDeSort: (id) => id, gloser: () => {},
  };
  /** Ouvre le rejeu et le joue jusqu’au premier pas qui anime des coups ou des États : des minuteurs en vol en plus de
   *  celui du pas suivant. */
  const ouvrirEnPleineAnimation = (ecran: HTMLElement) => {
    ouvrirLeRejeu(ecran, projet);
    while (vi.getTimerCount() === 1) vi.advanceTimersToNextTimer();
  };
  afterEach(() => vi.useRealTimers());

  it('« Passer » au milieu des animations n’en laisse aucun ; fermé à son issue, le rejeu n’en laisse aucun', () => {
    vi.useFakeTimers();
    const ecran = document.createElement('div');
    ouvrirEnPleineAnimation(ecran);
    expect(vi.getTimerCount(), 'des animations en vol').toBeGreaterThan(1);
    fermerLeRejeu();
    expect([vi.getTimerCount(), !!ecran.querySelector('#combat-fin'), ecran.querySelectorAll('.flottant, .trait, .cible').length]).toEqual([0, true, 0]);
    fermerLeRejeu();
    expect([vi.getTimerCount(), rejeuOuvert(), ecran.hidden, fin.mock.calls.length]).toEqual([0, false, true, 1]);
  });

  it('rouvert par-dessus un rejeu en vol, il ne garde que les minuteurs du rejeu neuf', () => {
    vi.useFakeTimers();
    const ecran = document.createElement('div');
    ouvrirLeRejeu(ecran, projet);
    const neuf = vi.getTimerCount();
    ouvrirEnPleineAnimation(ecran);
    ouvrirLeRejeu(ecran, projet);
    expect(vi.getTimerCount()).toBe(neuf);
    fermerLeRejeu();
    fermerLeRejeu();
    expect([vi.getTimerCount(), rejeuOuvert()]).toEqual([0, false]);
  });
});
