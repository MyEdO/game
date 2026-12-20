// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { dessinDeLIcone } from '../../src/hote/icones';
import { CADRES } from '../kit/ecran';
import { GABARITS, monterLeGabarit } from '../kit/gabarits';
import { lieuDAventure } from './lieuxDAventure';
import { attributsDAventure } from './piecesDAventure';
import { choixDAventure, epreuveEnPieces } from './recitDAventure';

const dessins = { icone: dessinDeLIcone, geste: attributsDAventure, scene: (cadres: string) => cadres };
const vue = { nom: 'Bourg', sous: 'Jour 1', fiche: '', carte: '' };
const fragment = (contenu: string) => {
  const parent = document.createElement('div');
  parent.innerHTML = contenu;
  return parent;
};

it('pose les enseignes aux coordonnées du dessin, en conservant la cible et les signaux de quête', () => {
  const racine = fragment(monterLeGabarit('hameau', { ...vue, panorama: {
    dessin: '', largeur: 800, hauteur: 300,
    enseignes: [{
      id: 'a" b', nom: 'Relais <ouvert>', role: 'Repos', icone: 'repos/chope', x: 200, y: 150,
      ruine: false, etape: 'Premier arrêt', peutBatir: true, soins: false,
    }],
  } }, dessins));
  const enseigne = racine.querySelector<HTMLButtonElement>('.toile .enseigne.quete')!;
  expect([enseigne.style.left, enseigne.style.top]).toEqual(['25%', '50%']);
  expect(enseigne.dataset).toMatchObject({ a: 'batiment', id: 'a" b', bulle: 'Premier arrêt' });
  expect(enseigne.textContent).toContain('Relais <ouvert>');
  expect(enseigne.querySelector('.pastille-batir')).not.toBeNull();
  expect(enseigne.querySelector('.pastille-soins')).toBeNull();
});

it('conserve le soigneur sélectionné dans son sac, la salle courante et le refus du départ', () => {
  const racine = fragment(monterLeGabarit('voyage', { ...vue, fond: '', carnet: {
    ressources: [], annonce: 'Halte', appel: 'Avancer', refus: 'Groupe épuisé', relire: false,
    index: 1, salles: [{ nom: 'Camp', icone: 'repos/campement', faite: true }, { nom: 'Puits', icone: 'scenario/puits', faite: false }],
    sacs: [{ porteur: 'Greta', objets: '', actions: [{
      nom: 'Soin', apercu: { nom: 'Soin' }, icone: 'journal/soin',
      geste: { action: 'soigneur', id: 'g', choisi: true },
    }] }],
  } }, dessins));
  expect(racine.querySelector('.sac-heros [data-a="soigneur"][aria-pressed="true"]')?.getAttribute('data-id')).toBe('g');
  expect(racine.querySelector('.frise-route .ici')?.getAttribute('data-bulle')).toBe('Puits');
  expect(racine.querySelector('[data-a="avancer"]:disabled')?.getAttribute('data-bulle')).toBe('Groupe épuisé');
  expect(racine.querySelector('[data-a="relire"]')).toBeNull();
});

it('distingue la tentative impossible du passage sans test et traite les noms du récit comme du texte', () => {
  const contenu = choixDAventure('Un coffre', [
    { id: 'examiner', libelle: 'Examiner', pictogramme: 'interface/oeil', rub: 'Test', disponibilite: { possible: false, bulle: 'Aucun candidat' } },
    { id: 'passer', libelle: 'Passer', pictogramme: 'scenario/voyage', rub: 'Sans Test' },
  ]);
  const racine = fragment(contenu.texte);
  expect(racine.querySelector('[data-k="examiner"]:disabled')?.getAttribute('data-bulle')).toBe('Aucun candidat');
  expect(racine.querySelector('[data-k="passer"]')).toBeNull();
  const pied = fragment(contenu.gestes);
  expect(pied.querySelector('.plaque:enabled')?.getAttribute('data-k')).toBe('passer');
  expect(pied.querySelector('.plaque + .glose')?.textContent).toBe('Sans Test');
  const recit = fragment(epreuveEnPieces({
    dr: '−2', reussite: false, nom: '<img>', test: 'Observation', difficulte: '', dit: 'Échec',
    victimes: [{ nom: 'A', marques: ['<img>'] }],
  }));
  expect(recit.querySelector('img')).toBeNull();
  expect(recit.querySelector('.touche .reste')?.textContent).toBe('<img>');
});

it('le lieu compose fiche, carton ou service sans ouvrir le carnet derrière eux', () => {
  const lieu = {
    type: 'hameau' as const, nom: 'Bourg', sous: 'Jour 1', socle: { heros: [], choisi: () => false, geste: 'choisir' },
    panorama: { nom: '', niveaux: { relais: 1, forge: 1, cartographe: 1, salle: 0, hospice: 0 }, enseignes: [] },
    carnet: (): never => { throw new Error('Le carnet devrait rester fermé'); },
    service: { cadre: 'Commerce' }, fiche: '', carte: '',
  };
  const cadres = (o: { cadres: string }) => o.cadres;
  const sansPanorama = (contenu: string) => {
    const racine = fragment(contenu);
    racine.querySelector('.panorama')!.remove();
    return racine.textContent?.trim();
  };
  expect(sansPanorama(lieuDAventure(cadres, lieu))).toBe('Commerce');
  const carton = fragment(lieuDAventure(cadres, { ...lieu, carte: 'Récit' }));
  expect(carton.textContent).toContain('Bourg');
  expect(carton.textContent).toContain('Récit');
  expect(carton.textContent).not.toContain('Commerce');
  expect(sansPanorama(lieuDAventure(cadres, { ...lieu, fiche: 'Greta' }))).toBe('Greta');
});

it('les deux carnets nomment les cadres de la scène et échappent les informations de la quête', () => {
  const etape = { quete: 'Départ', titre: 'Une <b>quête</b>', consigne: '<img>', destination: { geste: 'batiment', id: 'a" b' } };
  const racines = {
    hameau: fragment(monterLeGabarit('hameau', {
      ...vue, panorama: { dessin: '', largeur: 100, hauteur: 100, enseignes: [] },
      carnet: {
        etape, ressources: ['Trois pièces'], objectif: { nom: 'Étapes', bulle: 'Haltes', pleins: 1, total: 3 },
        journal: 'Le départ', action: { libelle: 'Partir', geste: 'partir', icone: 'scenario/voyage' },
      },
    }, dessins)),
    voyage: fragment(monterLeGabarit('voyage', {
      ...vue, fond: '', carnet: {
        etape, ressources: ['Trois pièces'], annonce: 'Halte', appel: 'Avancer', relire: true, sacs: [],
        index: 0, salles: [{ nom: 'Halte', icone: 'repos/campement', faite: false }],
      },
    }, dessins)),
  };
  for (const lieu of ['hameau', 'voyage'] as const) {
    const racine = racines[lieu];
    const rects = [...racine.querySelectorAll<HTMLElement>('[data-rect]')].map((e) => e.dataset.rect);
    for (const { role } of GABARITS[lieu].cadres) expect(rects).toContain(CADRES[role].join(' '));
    expect(racine.querySelector('.note-quete img')).toBeNull();
    expect(racine.querySelector('.note-quete')?.textContent).toContain(etape.titre);
    expect(racine.querySelector('.note-quete [data-a="batiment"]')?.getAttribute('data-id')).toBe('a" b');
    expect(racine.querySelector('.ressources')?.textContent).toBe('Trois pièces');
  }
  expect(racines.voyage.querySelector('[data-a="relire"]')).not.toBeNull();
  expect(racines.hameau.querySelector('[data-a="partir"]')).not.toBeNull();
});
