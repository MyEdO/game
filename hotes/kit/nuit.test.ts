// @vitest-environment jsdom
/** Le couchage, le repas et la fiche ont des gestes distincts. MyEdO/game#5236, #6497. */
import { expect, it } from 'vitest';
import { bouton, choix, ligne, type Plan, type Entite } from '../../src/hote/elements';
import { appelDuFormulaire, jeuDuClic, type DessinsDeLHote } from './elements';
import { halteDeNuit } from './nuit';

const dessins: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '<svg data-bord></svg>', portrait: () => '<i></i>',
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};
const dormir = bouton('fenetreValider@repos', 'Passer la nuit', { type: 'fenetreValider', args: ['repos'] });
const partir = bouton('fenetreFermer@repos', 'Reprendre la route', { type: 'fenetreFermer', args: ['repos'] });
const chambre = (id: string) => bouton('0', 'Chambre', { type: 'fenetreChoisir', args: ['repos', 'couchage', 'chambre', id] }, id === 'a', id === 'b' ? 'Pleine' : null);
const ration = (id: string) => bouton('1', 'Ration', { type: 'fenetreChoisir', args: ['repos', 'pitance', 'ration', id] });
const heros = (id: string): Entite => ({
  type: 'entite', id: 'heros/' + id, nom: id, ton: 'neutre', elements: [
    { type: 'portrait', id: 'portrait', combattant: id },
    bouton('fiche/' + id, 'Fiche', { fiche: { porteur: id } }),
    choix('couchage', 'Couchage', [chambre(id)], 'liste'),
    choix('pitance', 'Pitance', [ration(id)], 'liste'),
  ],
});

function zones(couche: 'halte-feu' | 'halte-toit' | 'lanterne-navire'): Parameters<typeof halteDeNuit>[0] {
  return {
    'fenetre.titre': [ligne('titre', 'La halte')], 'fenetre.etape': [],
    'fenetre.corps': [{ type: 'paysage', id: 'scene/paysage', paysage: [couche] }, ligne('repos/note', 'Prix du repas')],
    'fenetre.gestes': [partir, dormir], 'fenetre.reglages': [], 'groupe.heros': [heros('a'), heros('b')], 'groupe.gestes': [],
  };
}

it.each(['halte-feu', 'halte-toit'] as const)('conserve tous les gestes et le refus du second dormeur sous %s', (couche) => {
  const page = document.createElement('main');
  page.innerHTML = halteDeNuit(zones(couche), dessins, 'repos', '<div role="alert">Avis</div>');
  expect(page.querySelectorAll('.decor-de-nuit path').length).toBeGreaterThan(20);
  expect(page.textContent).toContain('Prix du repas');
  expect(page.querySelector('[role=alert]')?.textContent).toBe('Avis');
  expect(jeuDuClic(page.querySelector('[data-zone="fenetre.gestes"] .armee'))).toEqual(dormir.jeu);
  expect(jeuDuClic(page.querySelector('[data-zone="fenetre.gestes"] .retour'))).toEqual(partir.jeu);
  const cibles = page.querySelectorAll('[data-zone="groupe.heros"] [data-element="bouton"]');
  expect([cibles.length, [...cibles].filter((c) => c.hasAttribute('data-jeu')).length], 'le geste refusé montré, sans jeu (#7525)').toEqual([6, 5]);
  expect(jeuDuClic(page.querySelector('.dormeur[aria-pressed=true] span'))).toEqual(chambre('a').jeu);
  expect(page.querySelector('.dormeur:disabled')?.getAttribute('data-bulle')).toBe('Pleine');
  expect([...cibles].map(jeuDuClic)).toContainEqual(ration('b').jeu);
  expect(page.querySelector('button button')).toBeNull();
});

it('à bord garde le paysage de la route et hors repos cède la scène', () => {
  expect(halteDeNuit(zones('lanterne-navire'), dessins, 'repos', '')).toContain('data-bord');
  expect(halteDeNuit(zones('halte-feu'), dessins, 'voyage', '')).toBe('');
});

it('cadre les deux lieux de la halte, avec le repère du groupe et la frise', () => {
  const z = zones('halte-feu');
  const plan: Plan = {
    type: 'plan', id: 'voyage/carte', cadre: null, emprise: { x: 0, y: 0, largeur: 1, hauteur: 1 },
    noms: null, ecran: null, niveaux: [1], pions: [], symbole: 1, decor: { fragments: [], poses: [] },
    esquisse: null, surligne: null, traits: [],
    points: ['Le comptoir', 'Pyramides des Lianes', ''].map((nom, i) => ({
      type: 'point', id: nom || 'ici', nom, x: [.5, .52, .51][i], y: .5, ton: 'neutre', elements: [],
    })),
  };
  z['fenetre.corps'].push(plan, { ...plan, id: 'voyage/frise' }, ligne('scene/moment', 'Le comptoir → Pyramides des Lianes'));
  const page = document.createElement('main');
  page.innerHTML = halteDeNuit(z, dessins, 'repos', '');
  expect(page.querySelector('.trace-route')?.getAttribute('viewBox')).toBe('0 0 308 120');
  expect(page.querySelector('.trace-route .ici')?.getAttribute('cx')).toBe('154');
  expect(page.querySelector('.trace-route text:last-of-type')?.textContent).toBe('Pyramides des Lianes');
  expect(page.querySelector('.moment-du-soir')?.textContent).toBe('Le comptoir → Pyramides des Lianes');
  expect(page.querySelectorAll('.jalons-route span')).toHaveLength(3);
});

it.each(['pietre', 'normale', 'grande'])('la salle %s conserve son décor et indique les couchages par nom', (qualite) => {
  const z = zones('halte-toit');
  z['fenetre.corps'].push(ligne('repos/qualite/' + qualite, qualite));
  const d = { ...dessins, figurine: (id: string) => `<svg data-pion="${id}"></svg>` };
  const page = document.createElement('main');
  page.innerHTML = halteDeNuit(z, d, 'repos', '');
  expect(page.firstElementChild?.getAttribute('data-decor')).toBe(qualite);
  expect(!!page.querySelector('path[d="M1060,46v70"]')).toBe(qualite === 'grande');
  expect(!!page.querySelector('rect[fill="#2b2a28"]')).toBe(qualite === 'pietre');
  expect(page.querySelector('[data-pion]')).toBeNull();
  expect(page.querySelector('.dormeur')?.textContent?.trim()).toBe('a');
});

it('à la table conserve le réglage de la partie et la sortie', () => {
  const z = zones('halte-toit');
  const reglage = { gameId: 'dominos', opponent: { kind: 'profil', id: 'humain' } };
  z['fenetre.corps'] = [{ type: 'entite', id: 'taverne/jeu/dominos', nom: 'Les dominos', ton: 'neutre', elements: [
    { type: 'formulaire', verbe: 'jouerALaTaverne', id: 'dominos/a', libelle: 'Jouer', refus: null, focus: false, champs: [
      { type: 'fixe', nom: 'heroId', id: 'heros', optionnel: false, valeur: 'a' },
      { type: 'fixe', nom: 'partie', id: 'partie', optionnel: false, valeur: reglage },
    ] },
  ] }];
  const quitter = bouton('fenetreFermer@jeuxDeTaverne', 'Quitter', { type: 'fenetreFermer', args: ['jeuxDeTaverne'] });
  z['fenetre.gestes'] = [quitter];
  const page = document.createElement('main');
  page.innerHTML = halteDeNuit(z, dessins, 'jeuxDeTaverne', '');
  expect(page.querySelector('[data-decor=taverne] details[open] summary')?.textContent).toBe('Les dominos');
  expect(appelDuFormulaire(page.querySelector('form')!)).toEqual({ type: 'jouerALaTaverne', args: ['a', reglage] });
  expect(jeuDuClic(page.querySelector('.retour'))).toEqual(quitter.jeu);
});
