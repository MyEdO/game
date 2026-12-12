// @vitest-environment jsdom
import { rendre } from '../../../../hotes/pions/renduDAventure';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { retoucherLeRang } from '../../../../hotes/pions/aventure.testkit';
import { ecranDeLaBande } from '../../../../hotes/pions/bande';
import { formatMoney, poserLesReglesDuRoguelite, totalDesBourses } from '../noyau';
import * as J from '../jeu';
import { panneauDeService } from './services';

beforeAll(() => poserLesReglesDuRoguelite());
afterEach(() => vi.restoreAllMocks());

/** Les rangs d'un fragment : chacun porte-t-il la retouche ? */
const rangs = (html: string) => {
  const hote = document.createElement('div');
  hote.innerHTML = html;
  return [...hote.querySelectorAll('[data-primitive="rang"]')].map((r) => r.hasAttribute('data-retouche'));
};

describe('une primitive du kit, un fichier, deux écrans (#5220)', () => {
  it('le rang retouché dans le kit se voit sur l’hospice du roguelite et sur la bande des pions', () => {
    const e = J.nouvellePartie(3);
    try {
      const hospice = () => rendre(panneauDeService({ e, client: e.roster[0].c.id, emplacement: 'main', dest: null, choix: new Set(), congediement: null }, 'hospice').cadre);
      const bande = () => ecranDeLaBande({ membres: e.roster.map((h) => h.c), bourseDe: (c) => formatMoney(totalDesBourses([c])) });
      expect(rangs(hospice()).length).toBeGreaterThan(0);
      expect(rangs(bande())).toHaveLength(e.roster.length);
      expect([...rangs(hospice()), ...rangs(bande())].every((retouche) => !retouche)).toBe(true);

      retoucherLeRang();
      expect(rangs(hospice()).every(Boolean)).toBe(true);
      expect(rangs(bande()).every(Boolean)).toBe(true);
    } finally {
      e.session.partie.fermer();
    }
  });
});
