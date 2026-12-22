// @vitest-environment jsdom
/** La halte, l'auberge, le bord et les jeux de sa salle. MyEdO/game#5236, #6497, #7160. */
import { expect, it } from 'vitest';
import { bouton, choix, entite, ligne, type Element, type Entite, type Plan } from '../../src/hote/elements';
import { appelDuFormulaire, jeuDuClic, type DessinsDeLHote } from './elements';
import { nuitDuPanneau, type TenueDeLaNuit } from './nuit';

const dessins: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '<svg data-bord></svg>', portrait: () => '<i></i>',
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};
const dormir = bouton('fenetreValider@repos', 'Passer la nuit', { type: 'fenetreValider', args: ['repos'] });
const partir = bouton('fenetreFermer@repos', 'Reprendre la route', { type: 'fenetreFermer', args: ['repos'] });
const chambre = (id: string) => bouton('0', 'Chambre', { type: 'fenetreChoisir', args: ['repos', 'couchage', 'chambre', id] }, id === 'a', id === 'b' ? 'Pleine' : null);
const ration = (id: string) => bouton('1', 'Ration', { type: 'fenetreChoisir', args: ['repos', 'pitance', 'ration', id] });
const fiche = (id: string) => bouton('fiche/' + id, 'Fiche', { fiche: { porteur: id } });
const heros = (id: string): Entite => entite('heros/' + id, id, [
  { type: 'portrait', id: 'portrait', combattant: id }, fiche(id),
  choix('couchage', 'Couchage', [chambre(id)], 'liste'), choix('pitance', 'Pitance', [ration(id)], 'liste'),
]);

type Couche = 'halte-feu' | 'halte-toit' | 'lanterne-navire';
const zones = (couche: Couche, ids: readonly string[] = ['a', 'b'], ...corps: Element[]): Parameters<typeof nuitDuPanneau>[0] => ({
  'fenetre.titre': [ligne('titre', 'La halte')], 'fenetre.etape': [],
  'fenetre.corps': [{ type: 'paysage', id: 'scene/paysage', paysage: [couche] }, ligne('repos/note', 'Prix du repas'), ...corps],
  'fenetre.gestes': [partir, dormir], 'fenetre.reglages': [], 'groupe.heros': ids.map(heros), 'groupe.gestes': [],
});
const montrer = (z: Parameters<typeof nuitDuPanneau>[0], disposition = 'repos', avis = '', tenue: TenueDeLaNuit = {}): HTMLElement => {
  const page = document.createElement('main');
  page.innerHTML = nuitDuPanneau(z, dessins, disposition, avis, tenue);
  return page;
};
const jeux = (page: ParentNode, dans = '') => [...page.querySelectorAll(`${dans} [data-jeu]`)].map(jeuDuClic);

it.each(['halte-feu', 'halte-toit'] as const)('conserve tous les gestes et le refus du second dormeur sous %s', (couche) => {
  const page = montrer(zones(couche), 'repos', '<div role="alert">Avis</div>');
  expect(page.querySelector('#dortoir')?.textContent).toContain('Prix du repas');
  expect(page.querySelector('[role=alert]')?.textContent).toBe('Avis');
  expect(jeux(page)).toEqual(expect.arrayContaining([dormir.jeu, partir.jeu, chambre('a').jeu, ...['a', 'b'].flatMap((id) => [ration(id).jeu, fiche(id).jeu])]));
  expect(jeux(page)).toHaveLength(8);
  expect(jeuDuClic(page.querySelector('.dormeur[aria-pressed=true]'))).toEqual(chambre('a').jeu);
  expect(page.querySelector('.dormeur:disabled')?.getAttribute('data-bulle')).toBe('b : Pleine');
  expect(page.querySelector('button button')).toBeNull();
});

it('au-delà de quatre dormeurs, la pitance passe en rangées et garde ses gestes', () => {
  const ids = ['a', 'b', 'c', 'd', 'e'], page = montrer(zones('halte-toit', ids));
  expect(jeux(page, '#dortoir')).toEqual(expect.arrayContaining(ids.map((id) => ration(id).jeu)));
  expect(page.querySelectorAll('.pitance')).toHaveLength(0);
});

it('à bord garde le paysage de la route et hors repos cède la scène', () => {
  expect(montrer(zones('lanterne-navire')).querySelector('[data-bord]')).not.toBeNull();
  expect(nuitDuPanneau(zones('halte-feu'), dessins, 'voyage', '')).toBe('');
});

it('en route, garde la frise et le moment du soir', () => {
  const plan: Plan = {
    type: 'plan', id: 'voyage/frise', cadre: null, emprise: { x: 0, y: 0, largeur: 1, hauteur: 1 },
    noms: null, ecran: null, niveaux: [1], pions: [], symbole: 1, decor: { fragments: [], poses: [] }, esquisse: null, surligne: null, traits: [],
    points: ([['depart', 'Le comptoir', 0], ['ici', '', .5], ['arrivee', 'Pyramides des Lianes', 1]] as const).map(([id, nom, x]) => ({ type: 'point', id, nom, x, y: .5, ton: 'neutre', elements: [] })),
  };
  const page = montrer(zones('halte-feu', ['a'], plan, ligne('scene/moment', 'Le comptoir → Pyramides des Lianes')));
  for (const dit of ['Le comptoir', 'Pyramides des Lianes']) expect(page.querySelector('#frise')?.textContent).toContain(dit);
  expect(page.querySelector('#recit')?.textContent).toBe('Le comptoir → Pyramides des Lianes');
});

it('chaque qualité de salle a son décor', () => {
  const decors = ['pietre', 'normale', 'grande'].map((qualite) => nuitDuPanneau(zones('halte-toit', ['a'], ligne('repos/qualite/' + qualite, 'Hôte')), dessins, 'repos', ''));
  expect(new Set([...decors, nuitDuPanneau(zones('halte-feu', ['a'], ligne('repos/qualite/normale', 'Hôte')), dessins, 'repos', '')]).size).toBe(4);
});

const reglage = { gameId: 'dominos', opponent: { kind: 'profil', id: 'humain' } };
const table = (jeu: string, ...joueurs: string[]): Entite => entite(`taverne/jeu/${jeu}`, `Les ${jeu}`, joueurs.map((id) => ({
  type: 'formulaire' as const, verbe: 'jouerALaTaverne' as const, id: `${jeu}/${id}`, libelle: 'Jouer', refus: null, focus: false, champs: [
    { type: 'fixe' as const, nom: 'heroId', id: 'heros', optionnel: false, valeur: id },
    { type: 'fixe' as const, nom: 'partie', id: 'partie', optionnel: false, valeur: { ...reglage, gameId: jeu } },
  ] })));
it('à la table, le jeu et le joueur ouverts portent le réglage de la partie, et la sortie reste', () => {
  const quitter = bouton('fenetreFermer@jeuxDeTaverne', 'Quitter', { type: 'fenetreFermer', args: ['jeuxDeTaverne'] });
  const z = { ...zones('halte-toit'), 'fenetre.corps': [table('dominos', 'a', 'b'), table('dés', 'a')], 'fenetre.gestes': [quitter] };
  const page = montrer(z, 'jeuxDeTaverne');
  expect(page.querySelector('[data-nuit-table][aria-pressed=true]')?.textContent).toBe('Les dominos');
  expect(page.querySelectorAll('[data-nuit-joueur]')).toHaveLength(2);
  expect(appelDuFormulaire(page.querySelector('form')!)).toEqual({ type: 'jouerALaTaverne', args: ['a', reglage] });
  expect(jeux(page)).toContainEqual(quitter.jeu);
  expect(appelDuFormulaire(montrer(z, 'jeuxDeTaverne', '', { joueur: 'dominos/b' }).querySelector('form')!)).toEqual({ type: 'jouerALaTaverne', args: ['b', reglage] });
  expect(appelDuFormulaire(montrer(z, 'jeuxDeTaverne', '', { table: 'taverne/jeu/dés' }).querySelector('form')!)).toEqual({ type: 'jouerALaTaverne', args: ['a', { ...reglage, gameId: 'dés' }] });
});
