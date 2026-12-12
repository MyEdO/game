// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { cadresDuVoyage, hameau, lieuDAventure } from './lieuxDAventure';
import { choixDAventure, epreuveEnPieces } from './recitDAventure';

const fragment = (contenu: string) => {
  const parent = document.createElement('div');
  parent.innerHTML = contenu;
  return parent;
};

it('pose les enseignes aux coordonnées du dessin, en conservant la cible et les signaux de quête', () => {
  const racine = fragment(hameau({
    dessin: '', largeur: 800, hauteur: 300, scene: '',
    enseignes: [{
      id: 'a" b', nom: 'Relais <ouvert>', role: 'Repos', icone: 'repos/chope', x: 200, y: 150,
      ruine: false, etape: 'Premier arrêt', peutBatir: true, soins: false,
    }],
  }));
  const enseigne = racine.querySelector<HTMLButtonElement>('.toile .enseigne.quete')!;
  expect([enseigne.style.left, enseigne.style.top]).toEqual(['25%', '50%']);
  expect(enseigne.dataset).toMatchObject({ a: 'batiment', id: 'a" b', bulle: 'Premier arrêt' });
  expect(enseigne.textContent).toContain('Relais <ouvert>');
  expect(enseigne.querySelector('.pastille-batir')).not.toBeNull();
  expect(enseigne.querySelector('.pastille-soins')).toBeNull();
});

it('conserve le soigneur sélectionné dans son sac, la salle courante et le refus du départ', () => {
  const racine = fragment(cadresDuVoyage('', {
    ressources: [], annonce: 'Halte', appel: 'Avancer', refus: 'Groupe épuisé', relire: false,
    index: 1, salles: [{ nom: 'Camp', icone: 'repos/campement', faite: true }, { nom: 'Puits', icone: 'scenario/puits', faite: false }],
    sacs: [{ porteur: 'Greta', objets: '', actions: [{
      nom: 'Soin', apercu: { nom: 'Soin' }, icone: 'journal/soin',
      geste: { action: 'soigneur', id: 'g', choisi: true },
    }] }],
  }));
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
  expect(racine.querySelector('.passer:enabled')?.getAttribute('data-k')).toBe('passer');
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
    panorama: { dessin: '', largeur: 100, hauteur: 100, enseignes: [] },
    carnet: (): never => { throw new Error('Le carnet devrait rester fermé'); },
    service: { cadre: 'Commerce' }, fiche: '', carte: '',
  };
  const cadres = (o: { cadres: string }) => o.cadres;
  expect(fragment(lieuDAventure(cadres, lieu)).textContent?.trim()).toBe('Commerce');
  const carton = fragment(lieuDAventure(cadres, { ...lieu, carte: 'Récit' }));
  expect(carton.textContent).toContain('Bourg');
  expect(carton.textContent).toContain('Récit');
  expect(carton.textContent).not.toContain('Commerce');
  expect(fragment(lieuDAventure(cadres, { ...lieu, fiche: 'Greta' })).textContent?.trim()).toBe('Greta');
});
