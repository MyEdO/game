// @vitest-environment jsdom
import { rendre } from '../../../../hotes/pions/renduDAventure';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { retoucherLeRang } from '../../../../hotes/pions/aventure.testkit';
import { monterLeGabarit } from '../../../../hotes/kit/gabarits';
import { zoneDeLaBande } from '../../../../hotes/pions/bande';
import { dessinsDeLaPage } from '../../../../hotes/pions/page';
import { formatMoney, totalDesBourses } from '../noyau';
import * as J from '../jeu';
import { panneauDeService } from './services';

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
      const bande = () => monterLeGabarit('bande', { 'groupe.heros': zoneDeLaBande(e.roster.map((h) => h.c), (c) => formatMoney(totalDesBourses([c]))) }, dessinsDeLaPage(() => e.session.partie.etat()), { campement: {
        onglets: [], onglet: '', bataille: { id: 'bataille', libelle: 'Livrer', refus: null }, formation: [], deployee: false, gestes: [],
        ouvrir: { type: 'bouton', id: 'recruter', libelle: 'Recruter', jeu: { creation: { geste: 'ouvrir', args: [] } }, presse: false, focus: false, detail: null, touche: null, refus: null },
      } });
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
