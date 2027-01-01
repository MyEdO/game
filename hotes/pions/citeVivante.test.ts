// @vitest-environment jsdom
// MyEdO/game#7801
import { expect, it } from 'vitest';
import type { LieuDeLaCite } from '../../src/hote/citeEnScene';
import { MONDE } from '../../src/hote/mondeDeTest.testkit';
import { monterLeFondDeLaCite } from './citeVivante';
import { dessinsSansPartie } from './page';

const TELEPHONE = { l: 390, h: 844 };
const lieu = (id: string, x: number, etat: LieuDeLaCite['etat']): LieuDeLaCite => ({ id, nom: id, x, y: 0.5, etat, sien: false, couleur: null, bandes: [], dessous: null, gain: null, signes: [] });
const choisi = { id: 'camp', titre: 'Camp', sousTitre: null, tenant: null, menaces: [], lignes: [], bataille: null, gestes: [], aAlleger: null };

/** Où l'écran du téléphone montre chaque lieu de la dernière des cartes `cartes`, montrées l'une après l'autre. */
const montrees = (...cartes: LieuDeLaCite[][]): number[] => {
  const [racine, pose] = [document.createElement('div'), document.createElement('div')];
  racine.append(pose);
  Object.defineProperties(racine, { clientWidth: { value: TELEPHONE.l }, clientHeight: { value: TELEPHONE.h } });
  const fond = monterLeFondDeLaCite(racine, pose, '.rien', dessinsSansPartie());
  for (const lieux of cartes) {
    fond.montrer(MONDE, { cite: { lieux, choisi }, chef: undefined });
    fond.mesurer();
  }
  const { width, transform } = racine.querySelector<HTMLElement>('.gs-lieux-de-la-cite')!.style;
  return cartes[cartes.length - 1].map((l) => parseFloat(transform.slice('translate('.length)) + l.x * parseFloat(width));
};

it('à l’ouverture, le camp et le lieu offert le plus proche se voient, si loin soit-il ; un trop lointain reste hors de l’écran', () => {
  const [camp, proche, lointain] = montrees([lieu('camp', 0.3, 'camp'), lieu('proche', 0.55, 'offert'), lieu('lointain', 0.95, 'offert')]);
  expect(camp).toBeGreaterThan(0);
  expect(proche).toBeGreaterThan(camp);
  expect(proche).toBeLessThan(TELEPHONE.l);
  expect((camp + proche) / 2).toBeCloseTo(TELEPHONE.l / 2);
  expect(lointain).toBeGreaterThan(TELEPHONE.l);
});

it('du plan de la ville à la carte entière, la vue se cadre de nouveau ; le même camp la laisse où elle est', () => {
  expect(montrees([lieu('quartier', 0.3, 'camp')], [lieu('ville', 0.7, 'camp')])[0]).toBeCloseTo(TELEPHONE.l / 2);
  expect(montrees([lieu('ville', 0.3, 'camp')], [lieu('ville', 0.7, 'camp')])[0]).toBeGreaterThan(TELEPHONE.l);
});
