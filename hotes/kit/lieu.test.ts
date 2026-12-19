// @vitest-environment jsdom
/** L'interlude du kit sur la maquette validée `interlude-interlude-en-ville` (`hotes/godot/cibles/validees.json`) : les
 *  Activités restantes à gauche, le lieu choisi à droite, les avis au sceau sous elles, l'Activité en cours sur la carte
 *  du héros. Le registre de l'interlude reste séparé des héros. MyEdO/game#5742, #5236, #6503, #5481 */
import { describe, expect, it } from 'vitest';
import type { Element, Entite } from '../../src/hote/elements';
import { CADRES } from './ecran';
import { appelDuFormulaire, type DessinsDeLHote } from './elements';
import { lieu } from './lieu';

const dessins: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: (id) => `<i class="portrait" data-qui="${id}"></i>`,
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};
const soldat: Entite = {
  type: 'entite', id: 'repit/soldat', nom: 'Soldat', ton: 'neutre',
  elements: [{
    type: 'formulaire', verbe: 'fenetreChoisir', id: 'apport/soldat', refus: null, focus: false, libelle: 'Apport',
    champs: [
      { type: 'fixe', id: 'fenetre', nom: 'fenetre', valeur: 'interlude', optionnel: false },
      { type: 'fixe', id: 'axe', nom: 'axe', valeur: 'apport', optionnel: false },
      { type: 'saisieNombre', id: 'valeur', nom: 'valeur', valeur: 0, min: 0, max: 2400, pas: 1, libelle: 'Apport', optionnel: false, ton: 'neutre' },
      { type: 'fixe', id: 'pid', nom: 'pid', valeur: 'soldat', optionnel: false },
    ],
  }],
};
const colonie: Entite = {
  type: 'entite', id: 'domaine/comptoir', nom: 'Comptoir', ton: 'neutre',
  elements: [{ type: 'entite', id: 'etablissement/ferme', nom: 'Ferme', ton: 'neutre',
    elements: [{ type: 'puce', id: 'fait/0', libelle: 'Structure', valeur: 'Vacante', ton: 'neutre', detail: null, jeu: null }] }],
};

/** Un héros de l'interlude tel que la projection le pose (`herosDeLInterlude`) à la phase des Activités : ses
 *  Activités restantes en jauge, l'Événement de sa période, l'Activité qu'il compose s'il en compose une, le choix de
 *  l'Activité et le bouton qui la pratique. */
const membre = (id: string, nom: string, restantes: number, recues: number, evenement: string, composee?: string): Entite => ({
  type: 'entite', id: `repit/${id}`, nom, ton: 'neutre',
  elements: [
    { type: 'jauge', id: 'restantes', ton: 'neutre', libelle: 'Activités restantes', courant: restantes, max: recues, texte: `${restantes} / ${recues}` },
    { type: 'puce', id: 'px', ton: 'neutre', libelle: 'PX', valeur: '50', detail: null, jeu: null },
    { type: 'puce', id: 'evenement', ton: 'neutre', libelle: 'Événement', valeur: evenement, detail: null, jeu: null },
    ...(composee ? [{ type: 'entite', id: 'composee', ton: 'neutre', nom: composee, elements: [{ type: 'icone', id: 'icone', icone: 'repos/chope' }, { type: 'ligne', id: 'enjeu', ton: 'neutre', texte: 'Réussite : un gain.', detail: null, touche: null }] } satisfies Entite] : []),
    { type: 'choix', id: 'activite', ton: 'neutre', libelle: 'Activité', focus: false, refus: null, valeurs: [
      { type: 'bouton', id: 'activite/0', libelle: 'Revenus', jeu: { type: 'composerActivite', args: [id, 'revenus'] }, presse: composee === 'Revenus', focus: false, detail: null, touche: null, refus: null },
    ] },
    { type: 'bouton', id: 'pratiquer', libelle: 'Entreprendre', jeu: { type: 'pratiquerActivite', args: [id] }, presse: false, focus: false, detail: null, touche: null, refus: null },
  ],
});
/** La carte d'un héros du groupe (`herosDuGroupe`) : son portrait, sa carrière, ses Blessures. */
const carteDuHeros = (id: string, nom: string, carriere: string): Entite => ({
  type: 'entite', id: `heros/${id}`, nom, ton: 'neutre',
  elements: [
    { type: 'portrait', id: 'portrait', combattant: id },
    { type: 'ligne', id: 'carriere', ton: 'neutre', texte: carriere, detail: null, touche: null },
    { type: 'jauge', id: 'blessures', ton: 'neutre', libelle: 'Blessures', courant: 11, max: 12, texte: '11 / 12' },
  ],
});
const ligne = (id: string, texte: string, detail: string | null = null): Element => ({ type: 'ligne', id, ton: 'neutre', texte, detail, touche: null });

/** L'interlude : Bjorn compose une Activité, Mira n'en compose aucune. */
const interlude = (selection = {}) => {
  const page = document.createElement('main');
  page.innerHTML = lieu({
    'fenetre.titre': [{ type: 'ligne', id: 'titre', ton: 'neutre', texte: 'Entre deux aventures', detail: null, touche: null }],
    'fenetre.corps': [
      ligne('repit/semaines', '1 semaine de répit', '1 Activité par semaine, 3 au plus'),
      ligne('repit/regional', 'Événement régional : Météo radieuse'), ligne('repit/cloture', 'Le groupe perdra 3 CO.'),
      membre('bjorn', 'Bjorn', 1, 3, 'Profits abondants', 'Revenus'), membre('mira', 'Mira', 2, 3, 'Rien à signaler'),
    ],
    'groupe.heros': [carteDuHeros('bjorn', 'Bjorn', 'Chasseur'), carteDuHeros('mira', 'Mira', 'Éclaireuse')],
  }, dessins, selection);
  return page;
};
/** Le cadre posé au rôle `role` de `CADRES`, par son rectangle. */
const auRole = (page: HTMLElement, role: keyof typeof CADRES) => page.querySelector(`.place-cadre[data-rect="${CADRES[role].join(' ')}"]`);

describe('l’interlude sur la maquette validée', () => {
  it('les Activités restantes tiennent la colonne de gauche : le rythme, un rang par héros, son Événement et ses losanges', () => {
    const gauche = auRole(interlude(), 'colonne-gauche')!;
    expect(gauche.querySelector('.ruban')?.textContent).toBe('L’interlude');
    expect(gauche.querySelector('.titre')?.textContent).toBe('Activités restantes');
    expect(gauche.querySelector('.sous-titre')?.textContent).toBe('1 Activité par semaine, 3 au plus');
    const rangs = [...gauche.querySelectorAll<HTMLElement>('.habitant')];
    expect(rangs.map((r) => r.querySelector('.rang .sous-titre')?.textContent)).toEqual(['Événement · Profits abondants', 'Événement · Rien à signaler']);
    expect(rangs.map((r) => [r.querySelectorAll('.pas > i').length, r.querySelectorAll('.pas > i:not(.vide)').length])).toEqual([[3, 1], [3, 2]]);
    expect(rangs[0].querySelector('.pas')?.getAttribute('aria-label')).toBe('1 sur 3');
  });

  it('le lieu choisi tient la colonne de droite : son nom, l’Activité prise en entier, le geste qui la pratique', () => {
    const droite = auRole(interlude({ service: 'activites' }), 'colonne-droite')!;
    expect(droite.querySelector('.titre')?.textContent).toBe('Activités');
    expect(droite.querySelector('.activite.prise')?.textContent).toContain('Revenus');
    expect(droite.querySelector('.activite.prise i')?.textContent).toBe('Réussite : un gain.');
    expect(droite.querySelector('[data-id="pratiquer"]')).not.toBeNull();
  });

  it('les avis se posent sous les Activités restantes, chacun à son sceau, l’événement régional compris', () => {
    const note = auRole(interlude(), 'note')!;
    expect([...note.querySelectorAll('.avis')].map((a) => [a.querySelector('[data-primitive="sceau"]') !== null, a.textContent])).toEqual([
      [true, 'Le groupe perdra 3 CO.'], [true, 'Événement régional : Météo radieuse'],
    ]);
    expect(interlude().querySelector('.interlude')?.textContent?.match(/Événement régional/g)).toHaveLength(1);
  });

  it('la carte du héros dit l’Activité en cours, ou l’attente du héros choisi qui n’en compose aucune', () => {
    const page = interlude({ membre: 'repit/mira' });
    const carte = (id: string) => page.querySelector(`.socle-compagnie .carte[data-membre-du-lieu="repit/${id}"]`)!;
    expect(carte('bjorn').querySelector('.c')?.textContent).toBe('Chasseur');
    expect(carte('bjorn').querySelector('[data-id="blessures"]')).not.toBeNull();
    expect(carte('bjorn').querySelector('.en-cours [data-primitive="medaillon"]')).not.toBeNull();
    expect(carte('bjorn').querySelector('.en-cours')?.textContent).toBe('Revenus');
    expect(carte('mira').querySelector('.etiquette')?.textContent).toBe('À envoyer en ville');
    expect(carte('bjorn').querySelector('.etiquette')).toBeNull();
  });

  it('le titre nomme l’écran, puis sa durée', () => {
    const titre = auRole(interlude(), 'cartouche')!;
    expect(titre.querySelector('.n')?.textContent).toBe('Entre deux aventures');
    expect(titre.querySelector('.sous-titre')?.textContent).toBe('1 semaine de répit');
  });

  it('l’enseigne des Activités dit ce qu’on y fait et porte le portrait du héros qui s’y rend', () => {
    const enseigne = interlude().querySelector('.enseigne[data-service="activites"]')!;
    expect(enseigne.querySelector('.rubrique')?.textContent).toBe('Entreprendre une Activité');
    expect([...enseigne.querySelectorAll('.qui > .portrait, .qui > div > .portrait')].map((p) => p.getAttribute('data-qui'))).toEqual(['bjorn']);
  });
});

it('le domaine ouvre ses structures sans prendre une place du groupe ni devenir un héros sélectionnable', () => {
  const page = document.createElement('main');
  page.innerHTML = lieu({ 'fenetre.corps': [colonie, soldat] }, dessins, { service: 'domaines' });
  expect(page.querySelectorAll('.habitant')).toHaveLength(1);
  expect(page.querySelector('.habitant')?.textContent).toContain('Soldat');
  expect(page.querySelector('[data-service="domaines"]')?.getAttribute('aria-pressed')).toBe('true');
  expect(page.querySelector('.services')?.textContent).toContain('Ferme');
  expect(page.querySelector('.services')?.textContent).toContain('Vacante');
});

it('l’apport saisi passe au bon associé par un argument numérique', () => {
  const page = document.createElement('main');
  page.innerHTML = lieu({ 'fenetre.corps': [soldat] }, dessins);
  expect(page.querySelector('[data-service="domaines"]')).toBeNull();
  const formulaire = page.querySelector('form')!;
  formulaire.querySelector('input[type="number"]')!.setAttribute('value', '240');
  expect(appelDuFormulaire(formulaire)).toEqual({ type: 'fenetreChoisir', args: ['interlude', 'apport', 240, 'soldat'] });
});

it('un service du site devient une enseigne du plan, et son choix montre ses offres, la prise refusée avec sa raison', () => {
  const prendre = (id: string, refus: string | null): Element => ({ type: 'bouton', id, libelle: 'Prendre', jeu: { type: 'prendreLOffre', args: ['tableau', id] }, presse: false, focus: false, detail: null, touche: null, refus });
  const tableau: Entite = {
    type: 'entite', id: 'service/tableau', nom: 'Le tableau de la place', ton: 'neutre',
    elements: [
      { type: 'icone', id: 'icone', icone: 'scenario/puits' },
      { type: 'entite', id: 'offre/chasse', nom: 'Rapporter du butin', ton: 'neutre', elements: [
        { type: 'puce', id: 'montant', ton: 'neutre', libelle: 'Montant', valeur: '5 CO', detail: null, jeu: null }, prendre('chasse', 'Aucun butin n’est signalé.'),
      ] },
    ],
  };
  const page = document.createElement('main');
  page.innerHTML = lieu({ 'fenetre.corps': [tableau] }, dessins, { service: 'service/tableau' });
  const enseigne = page.querySelector('.enseigne[data-service="service/tableau"]')!;
  expect(enseigne.textContent).toContain('Le tableau de la place');
  expect(enseigne.getAttribute('aria-pressed')).toBe('true');
  const offre = page.querySelector('.services [data-id="offre/chasse"]')!;
  expect(offre.textContent).toContain('5 CO');
  const prise = offre.querySelector('[data-id="chasse"]')!;
  expect([prise.textContent, prise.hasAttribute('disabled'), prise.getAttribute('data-bulle')]).toEqual(['Prendre', true, 'Aucun butin n’est signalé.']);
});

it('vingt services de l’écran du lieu posent vingt enseignes, chacune à sa place dans le plan', () => {
  const service = (k: number): Entite => ({ type: 'entite', id: `service/s${k}`, nom: `Service ${k}`, ton: 'neutre', elements: [{ type: 'icone', id: 'icone', icone: 'scenario/ville' }] });
  const page = document.createElement('main');
  page.innerHTML = lieu({ 'fenetre.corps': Array.from({ length: 20 }, (_, k) => service(k)) }, dessins);
  const places = [...page.querySelectorAll<HTMLElement>('.ville .enseigne')].map((e) => [parseFloat(e.style.left), parseFloat(e.style.top)]);
  expect(places).toHaveLength(20);
  expect(new Set(places.map((p) => p.join())).size).toBe(20);
  expect(places.every((p) => p.every((v) => v > 0 && v < 100))).toBe(true);
});

it('l’écran du lieu dit sa date au titre, ses alentours à gauche, et chaque point d’intérêt à son enseigne', () => {
  const page = document.createElement('main');
  page.innerHTML = lieu({
    'fenetre.titre': [{ type: 'ligne', id: 'titre', ton: 'neutre', texte: 'Bourg', detail: null, touche: null }],
    'fenetre.corps': [
      ligne('lieu/date', 'Festag 1 Sigmarzeit'), ligne('lieu/description', 'Un **bourg** au gué.'),
      { type: 'bouton', id: 'lieu/carte', libelle: 'Carte', jeu: { type: 'ouvrirLaCarte', args: [] }, presse: false, focus: false, detail: null, touche: null, refus: null },
      ligne('lieu/trajets', 'Trajets'), { type: 'entite', id: 'trajet/r1', nom: 'Altdorf', ton: 'neutre', elements: [] },
      { type: 'entite', id: 'poi/cave', nom: 'La cave', ton: 'neutre', elements: [
        { type: 'bouton', id: 'entrer', libelle: 'Entrer', jeu: { type: 'fenetreChoisir', args: ['ecranDuLieu', 'entrer', 'cave'] }, presse: false, focus: false, detail: null, touche: null, refus: null },
      ] },
    ],
  }, dessins, { service: 'poi/cave' });
  expect(auRole(page, 'cartouche')!.querySelector('.sous-titre')?.textContent).toBe('Festag 1 Sigmarzeit');
  const gauche = auRole(page, 'colonne-gauche')!;
  expect(gauche.querySelector('.prose')?.innerHTML).toBe('Un <b>bourg</b> au gué.');
  expect(['lieu/carte', 'trajet/r1'].map((id) => gauche.querySelector(`[data-id="${id}"]`) !== null)).toEqual([true, true]);
  expect(page.querySelector('[data-service="achats"]'), 'la carte n’ouvre pas d’échoppe').toBeNull();
  expect(page.querySelector('.enseigne[data-service="poi/cave"]')?.getAttribute('aria-pressed')).toBe('true');
  expect(auRole(page, 'colonne-droite')!.querySelector('[data-id="entrer"]')).not.toBeNull();
});
