// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { bouton, choix, ligne, puce, type Choix, type Element } from '../../src/hote/elements';
import { jeuDuClic, type DessinsDeLHote } from './elements';
import { decisionDuGroupe, decisionEnScene } from './decision';

const dessins: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: () => '',
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};
it.each(['butin', 'destin'])(
  'préserve les choix et les refus de %s', (disposition) => {
    const action = bouton('valider', 'Valider', { type: 'fenetreValider', args: [disposition] });
    const page = document.createElement('div');
    page.innerHTML = decisionDuGroupe({
      'fenetre.titre': [ligne('titre', 'Une décision')], 'fenetre.etape': [],
      'fenetre.corps': [ligne('texte', 'Détail')], 'fenetre.gestes': [action],
      'fenetre.reglages': [{ ...action, id: 'refus', refus: 'Indisponible' }],
    }, dessins, disposition);
    expect(page.textContent).toContain('Détail');
    expect(page.querySelector('[data-id="refus"]:disabled')?.getAttribute('data-bulle')).toBe('Indisponible');
    expect(jeuDuClic(page.querySelector('[data-id="valider"]'))).toEqual(action.jeu);
  },
);

it.each([
  ['Accepter le colis', 'Accepter le colis', 'Mira'],
  ['Le prédateur bondit. Encaisser son attaque plutôt que de le laisser faire ?', 'Décision', 'Le prédateur bondit. Encaisser son attaque plutôt que de le laisser faire ?Mira'],
])('le choix d’une cascade sans dé dit sa question et le prix de chaque carte, son titre au ruban s’il est court : %s', (titre, ruban, consigne) => {
    const page = document.createElement('div'), oui = { ...bouton('oui', 'Oui', { type: 'fenetreChoisir', args: ['cascade', 'choix', 'oui'] }), detail: 'Bourse : +200 CO' };
    page.innerHTML = decisionEnScene({ 'fenetre.titre': [ligne('titre', titre)], 'fenetre.etape': [ligne('etape', 'Mira')],
      'fenetre.reglages': [{ type: 'choix', id: 'choix', libelle: 'Réponse', ton: 'neutre', focus: false, refus: null, valeurs: [oui, { ...oui, id: 'non', libelle: 'Non', detail: null }] }] }, dessins, { disposition: 'cascade/choix' });
    expect(page.querySelector('#jet > .ruban')?.textContent).toBe(ruban);
    expect(page.querySelector('#jet [data-place="fenetre/gauche"]')?.textContent).toBe(consigne);
    expect([...page.querySelectorAll('#jet [data-place^="fenetre/carte-"]')].map((c) => c.textContent)).toEqual(['OuiBourse : +200 CO', 'Non']);
  },
);

it('un choix de plus de réponses que de cartes, même donné en liste, se pagine au large et garde sa consigne', () => {
  const page = document.createElement('div');
  page.innerHTML = decisionEnScene({ 'fenetre.titre': [ligne('titre', 'Journée de route')], 'fenetre.etape': [ligne('etape', 'Mira')],
    'fenetre.reglages': [{ type: 'liste', id: 'choix', libelle: 'Choisir', ton: 'neutre', focus: false, refus: null,
      valeurs: ['Naviguer', 'Camper', 'Cuisiner', 'Chasser', 'Récupérer'].map((n) => bouton(n, n, { type: 'fenetreChoisir', args: ['cascade', 'choix', n] })) }] }, dessins);
  expect(page.querySelector('#jet [data-place="fenetre/gauche"]')?.textContent).toBe('Mira');
  expect([...page.querySelectorAll('#jet [data-place="fenetre/large"] .paginee > .carte:not([hidden])')].map((c) => c.textContent)).toEqual(['Naviguer', 'Camper', 'Cuisiner']);
});

const jet = { type: 'jet' as const, id: 'jet', ton: 'reussite' as const, qui: 'Mira', combattant: null, libelle: 'Résistance',
  cible: '≤ 45', resultat: '32', dr: 'DR +1', verdict: 'Réussite', modificateurs: [], detail: null };

it.each(['cascade/competence', 'corruption', ''])('le jet se lit à la fenêtre du combat, à même la scène, quelle que soit la disposition « %s »', (disposition) => {
  const action = bouton('valider', 'Valider', { type: 'jetValider', args: ['cascade'] });
  const page = document.createElement('div');
  page.innerHTML = decisionEnScene({
    'fenetre.titre': [ligne('titre', 'Résistance')], 'fenetre.corps': [jet], 'fenetre.gestes': [action], 'fenetre.reglages': [],
  }, dessins, { disposition, avis: 'Refusé' });
  expect(page.querySelector('.scene-fixe > #jet [data-place="fenetre/gauche"] .camp')?.textContent).toContain('Mira');
  expect(page.querySelector('.scene-fixe > .avis-de-la-scene')?.textContent).toBe('Refusé');
  expect(jeuDuClic(page.querySelector('#suites [data-jeu]'))).toEqual(action.jeu);
});

it('ceux qui portent chacun leur Test tiennent dans la même fenêtre, celui qui joue en lumière, sans colonne à part', () => {
  const lancer = bouton('lancer', 'Lancer', { type: 'jetLancer', args: ['cascade'] });
  const heros = ['Mira', 'Tomas'].map((nom, k) => ({ type: 'entite' as const, id: `heros/${k}`, ton: 'neutre' as const, nom, elements: [
    { ...jet, id: `jet/${k}`, qui: nom, ...(k ? { resultat: null, dr: null, verdict: null } : {}) }, ...(k ? [lancer] : []),
  ] }));
  const page = document.createElement('div');
  page.innerHTML = decisionEnScene({ 'fenetre.titre': [ligne('titre', 'Campement')], 'groupe.heros': heros }, dessins, { disposition: 'cascade/epreuve' });
  expect([...page.querySelectorAll('#jet .lanceur')].map((l) => l.classList.contains('courant'))).toEqual([false, true]);
  expect(page.querySelector('#jet [data-place="fenetre/gauche"]')?.textContent).toContain('Tomas');
  expect(page.querySelector('.decideurs')).toBeNull();
  expect([...page.querySelectorAll('#suites [data-jeu]')].map((b) => jeuDuClic(b))).toEqual([lancer.jeu]);
});

it('ouverte pendant l’interlude, la fenêtre prend le bas de sa scène, qui reste derrière elle sans son bandeau ni ses gestes', () => {
  const lancer = bouton('lancer', 'Lancer', { type: 'jetLancer', args: ['cascade'] });
  const clore = bouton('clore', 'Clore', { type: 'fenetreFermer', args: ['interlude'] });
  const repit = { selection: {}, zones: {
    'fenetre.titre': [ligne('titre', 'Entre deux aventures')], 'fenetre.gestes': [clore],
    'fenetre.corps': [{ type: 'entite' as const, id: 'repit/mira', nom: 'Mira', ton: 'neutre' as const, elements: [] }],
  } };
  const page = document.createElement('div');
  page.innerHTML = decisionEnScene({ 'fenetre.titre': [ligne('titre', 'Ragot')], 'fenetre.corps': [ligne('texte', 'Détail')], 'fenetre.gestes': [lancer] }, dessins, { repit });
  expect(page.querySelector('.interlude #titre')?.textContent).toContain('Entre deux aventures');
  expect(page.querySelector('.interlude .scene-fixe > #jet')?.textContent).toContain('Ragot');
  expect([...page.querySelectorAll('[data-jeu]')].map((b) => jeuDuClic(b))).toEqual([lancer.jeu]);
});

it('une réponse trop longue pour une carte passe avec les autres en liste, son texte entier et son italique ; une seule consigne se lit au centre, au large dès qu’elle est longue (MyEdO/game#7160)', () => {
  const page = document.createElement('div');
  const longue = 'Le noble vous reçoit dans son salon et vous propose *la Lanterne* contre une enquête discrète sur les disparitions du port.';
  const poser = (reglages: Choix[], corps: Element[]) => {
    page.innerHTML = decisionEnScene({ 'fenetre.titre': [ligne('titre', 'Une offre')], 'fenetre.corps': corps, 'fenetre.reglages': reglages, 'fenetre.gestes': [bouton('clore', 'Continuer', { type: 'jetValider', args: ['cascade'] })] }, dessins, { disposition: 'cascade/choix' });
  };
  const oui = bouton('oui', 'Accepter', { type: 'fenetreChoisir', args: ['cascade', 'choix', 'oui'] });
  poser([choix('choix', 'Réponse', [{ ...oui, detail: longue }, { ...oui, id: 'non', libelle: 'Refuser' }])], []);
  expect([...page.querySelectorAll('#jet .cartes.liste .carte .n')].map((n) => n.textContent)).toEqual(['Accepter', 'Refuser']);
  expect(page.querySelector('#jet .cartes.liste .carte i')?.textContent).toBe('la Lanterne');
  expect(page.querySelector('#jet [data-place^="fenetre/carte-"]')).toBeNull();
  const places = (texte: string) => { poser([], [ligne('consigne', texte)]); return [...page.querySelectorAll('#jet [data-place^="fenetre/"]')].map((e) => e.getAttribute('data-place')).filter((p) => p === 'fenetre/centre' || p === 'fenetre/toute'); };
  expect([places('La nuit est tombée.'), places('La nuit est tombée. '.repeat(12))]).toEqual([['fenetre/centre'], ['fenetre/toute']]);
});

it('hors d’un lieu, la décision garde le décor où elle s’ouvre ; une puce d’un héros reste dans sa carte et ne fait pas de lui un décideur (MyEdO/game#7160)', () => {
  const page = document.createElement('div');
  const mira = { type: 'entite' as const, id: 'heros/mira', ton: 'neutre' as const, nom: 'Mira', elements: [puce('etat', 'À terre', '1')] };
  page.innerHTML = decisionEnScene({ 'fenetre.titre': [ligne('titre', 'Ragot')], 'fenetre.corps': [ligne('texte', 'Détail')], 'groupe.heros': [mira] }, dessins, { decor: '<i id="salle"></i>' });
  expect(page.querySelector('.decor-d-ecran #salle')).not.toBeNull();
  expect(page.querySelector('.decideurs')).toBeNull();
});

it('le verdict d’un jet s’ouvre par une majuscule, sans couleur quand il ne réussit ni n’échoue ; sans visage, un lanceur porte son nom (MyEdO/game#7160)', () => {
  const page = document.createElement('div');
  const seuil = { ...jet, combattant: null, ton: 'neutre' as const, verdict: 'exposition modérée', dr: null };
  page.innerHTML = decisionEnScene({ 'fenetre.titre': [ligne('titre', 'Exposition')], 'fenetre.corps': [seuil], 'fenetre.gestes': [] }, dessins, { disposition: 'cascade/epreuve' });
  const issue = page.querySelector('#jet .issue');
  expect([issue?.textContent.trim(), ['reussite', 'echec', 'critique'].filter((c) => issue?.classList.contains(c))]).toEqual(['Exposition modérée', []]);
  const lanceurs = ['Mira', 'Le brigand'].map((nom, k) => ({ type: 'entite' as const, id: `heros/${k}`, ton: 'neutre' as const, nom, elements: [{ ...jet, id: `jet/${k}`, qui: nom, resultat: null, dr: null, verdict: null }, ...(k ? [] : [bouton('lancer', 'Lancer', { type: 'jetLancer', args: ['cascade'] })])] }));
  page.innerHTML = decisionEnScene({ 'fenetre.titre': [ligne('titre', 'Campement')], 'groupe.heros': lanceurs }, dessins, { disposition: 'cascade/epreuve' });
  expect([...page.querySelectorAll('#jet .lanceur')].map((l) => l.textContent.includes('≤ 45'))).toEqual([true, true]);
  expect([...page.querySelectorAll('#jet .lanceur > span > i')].map((i) => i.textContent)).toEqual(['Mira', 'Le brigand']);
});

it('une bande qui mêle plusieurs Tests dit sous chaque portrait ce que joue sa case ; une bande d’un seul Test n’en dit rien (MyEdO/game#7160)', () => {
  const page = document.createElement('div');
  const cases = (objets: readonly (string | undefined)[]) => objets.map((objet, k) => ({ type: 'entite' as const, id: `heros/${k}`, ton: 'neutre' as const, nom: 'Mira', elements: [{ ...jet, id: `jet/${k}`, combattant: 'mira', ...(objet ? { objet } : {}) }, ...(k ? [] : [bouton('lancer', 'Lancer', { type: 'jetLancer', args: ['cascade'] })])] }));
  const dits = (objets: readonly (string | undefined)[]) => {
    page.innerHTML = decisionEnScene({ 'fenetre.titre': [ligne('titre', 'Nuit à bord')], 'groupe.heros': cases(objets) }, dessins, { disposition: 'cascade/epreuve' });
    return [...page.querySelectorAll('#jet .lanceur > span > i')].map((i) => i.textContent);
  };
  expect(dits(['Plaie ouverte', 'Infection'])).toEqual(['Plaie ouverte', 'Infection']);
  expect(dits([undefined, undefined])).toEqual([jet.dr, jet.dr]);
  dits(['Changements du vent : à l’aube, à midi', 'Infection']);
  expect([...page.querySelectorAll('#jet .lanceur > span > i .suite')].map((i) => i.textContent)).toEqual([' : à l’aube, à midi']);
});

it('le Test que passe un navire porte son nom, sans visage : à sa case parmi d’autres, et au camp du jet seul (MyEdO/game#7160)', () => {
  const page = document.createElement('div');
  const navire = { ...jet, id: 'rangee/1', qui: null, combattant: null, libelle: 'Endurance', porteur: 'Cogue' };
  const mira = { ...jet, id: 'rangee/0', combattant: 'mira', libelle: 'Orientation' };
  page.innerHTML = decisionEnScene({ 'fenetre.titre': [ligne('titre', 'Journée en mer')], 'fenetre.corps': [mira, navire], 'fenetre.gestes': [bouton('lancer', 'Lancer', { type: 'jetLancer', args: ['cascade'] })] }, dessins, { disposition: 'cascade/epreuve' });
  const cases = [...page.querySelectorAll('#jet .lanceur')];
  expect(cases.map((l) => l.querySelector(':scope > span > i')?.textContent)).toEqual(['Orientation', 'Cogue · Endurance']);
  expect(cases[1]!.querySelector('.portrait')).toBeNull();
  page.innerHTML = decisionEnScene({ 'fenetre.titre': [ligne('titre', 'Journée en mer')], 'fenetre.corps': [{ ...navire, id: 'jet/navire' }] }, dessins, { disposition: 'cascade/epreuve' });
  expect([page.querySelector('#jet')!.textContent.includes('Cogue'), page.querySelector('#jet .portrait')]).toEqual([true, null]);
});

it('une ligne d’un héros que son nom dit déjà ne se répète pas (MyEdO/game#7160)', () => {
  const page = document.createElement('div');
  const equipage = { type: 'entite' as const, id: 'page', ton: 'neutre' as const, nom: 'Désertion : 16 ou moins (4d100)', elements: [ligne('sous', 'Désertion : 16 ou moins')] };
  page.innerHTML = decisionEnScene({ 'fenetre.titre': [ligne('titre', 'Désertion')], 'fenetre.corps': [{ ...jet, combattant: null, cible: null, dr: null, resultat: null, verdict: null, page: equipage }] }, dessins, { disposition: 'cascade/tirage' });
  expect(page.textContent.match(/16 ou moins/g)).toHaveLength(1);
});
