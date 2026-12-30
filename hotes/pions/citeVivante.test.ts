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

/** Où l'écran du téléphone montre chaque lieu de `lieux`, à l'ouverture de la carte. */
const ouverte = (...lieux: LieuDeLaCite[]): number[] => {
  const [racine, pose] = [document.createElement('div'), document.createElement('div')];
  racine.append(pose);
  Object.defineProperties(racine, { clientWidth: { value: TELEPHONE.l }, clientHeight: { value: TELEPHONE.h } });
  const fond = monterLeFondDeLaCite(racine, pose, '.rien', dessinsSansPartie());
  fond.montrer(MONDE, { cite: { lieux, choisi }, chef: undefined });
  fond.mesurer();
  const { width, transform } = racine.querySelector<HTMLElement>('.gs-lieux-de-la-cite')!.style;
  return lieux.map((l) => parseFloat(transform.slice('translate('.length)) + l.x * parseFloat(width));
};

it('à l’ouverture, le lieu offert le plus proche se voit, si loin soit-il', () => {
  const [camp, proche, lointain] = ouverte(lieu('camp', 0.3, 'camp'), lieu('proche', 0.55, 'offert'), lieu('lointain', 0.9, 'offert'));
  expect(camp).toBeCloseTo(TELEPHONE.l / 2);
  expect(proche).toBeGreaterThan(camp);
  expect(proche).toBeLessThan(TELEPHONE.l);
  expect(lointain).toBeGreaterThan(TELEPHONE.l);
});
