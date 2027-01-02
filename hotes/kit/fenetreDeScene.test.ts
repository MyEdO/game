// @vitest-environment jsdom
/** La fenêtre qui attend un choix, en scène (`fenetreDeScene`), et la touche qui la joue (`presserDevant`). MyEdO/game#7875 */
import { beforeEach, describe, expect, it } from 'vitest';
import { jauge, ligne, puce, type Bouton, type Choix, type Jet } from '../../src/hote/elements';
import { presserDevant } from '../pions/touches';
import type { DessinsDeLHote } from './elements';
import { fenetreDeScene, type VueDeLaFenetre } from './fenetreDeScene';

const DESSINS = { icone: () => ({ trace: '' }), paysage: () => '', figurine: (id: string) => `<svg data-figure="${id}"></svg>`, portrait: (id: string) => `<i data-portrait="${id}"></i>` } as unknown as DessinsDeLHote;
const bouton = (id: string, libelle: string, type: string, args: unknown[], reste: Partial<Bouton> = {}): Bouton =>
  ({ type: 'bouton', id, libelle, jeu: { type, args }, presse: false, focus: false, detail: null, touche: null, refus: null, ...reste }) as Bouton;
const VALIDER = bouton('valider', 'Continuer', 'jetValider', ['cascade']);
const attaquer = bouton('a', 'Attaquer', 'jetRegler', ['cascade', 'choix', 'attaquer'], { detail: 'La bataille commence aussitôt.' });
const passer = bouton('b', 'Laisser passer', 'jetRegler', ['cascade', 'choix', 'laisserPasser'], { presse: true });
const choix = (...valeurs: Bouton[]) => ({ type: 'choix', id: 'choix', ton: 'neutre', libelle: '', valeurs }) as unknown as Choix;
const zones = (reste: Partial<VueDeLaFenetre['zones']> = {}): VueDeLaFenetre['zones'] =>
  ({ 'fenetre.titre': [ligne('titre', 'Une rencontre')], 'fenetre.reglages': [choix(attaquer, passer)], 'fenetre.gestes': [VALIDER], ...reste }) as VueDeLaFenetre['zones'];
const poser = (v: Partial<VueDeLaFenetre> = {}) => { document.body.innerHTML = fenetreDeScene({ zones: zones(), rencontre: null, refus: null, ...v }, DESSINS); };
const lignes = () => [...document.querySelectorAll<HTMLElement>('button.gs-ligne')];
const jeuDe = (el: HTMLElement | null | undefined) => JSON.parse(el!.dataset.jeu!) as unknown;

/** Les jeux pressés depuis la pose. */
let presses: unknown[] = [];
beforeEach(() => {
  presses = [];
  document.body.onclick = (e) => { const el = (e.target as Element).closest<HTMLElement>('[data-jeu]'); if (el) presses.push(jeuDe(el)); };
});
const appuyer = (key: string, code = '') => presserDevant(document.body, new KeyboardEvent('keydown', { key, code }));

describe('la fenêtre d’un seul choix', () => {
  it('chaque valeur est une ligne à son chiffre, avec ce qu’elle entraîne, celle qui est retenue dite pressée', () => {
    poser();
    expect(lignes().map((l) => [l.dataset.touche, l.querySelector('b')!.textContent, l.querySelector('small')?.textContent, l.getAttribute('aria-pressed')])).toEqual([
      ['1', 'Attaquer', 'La bataille commence aussitôt.', 'false'], ['2', 'Laisser passer', undefined, 'true'],
    ]);
  });
  it('le détail tiré d’une liste à une entrée se dit sans sa puce', () => {
    poser({ zones: zones({ 'fenetre.reglages': [choix({ ...attaquer, detail: '- Il a perdu son père.' }, { ...passer, detail: '- Un\n- Deux' })] }) });
    expect(lignes().map((l) => l.querySelector('small')?.textContent)).toEqual(['Il a perdu son père.', '- Un\n- Deux']);
  });
  it('un clic la choisit et valide ; rien d’autre ne reste à presser', () => {
    poser();
    lignes()[0].click();
    expect([presses, document.querySelectorAll('button')]).toEqual([[{ suite: [attaquer.jeu, VALIDER.jeu] }], expect.objectContaining({ length: 2 })]);
  });
  it('le chiffre du clavier la joue, quelle qu’en soit la langue ; Entrée joue la retenue', () => {
    poser();
    expect([appuyer('&', 'Digit1'), appuyer('Enter'), appuyer('9', 'Digit9')]).toEqual([true, true, false]);
    expect(presses).toEqual([{ suite: [attaquer.jeu, VALIDER.jeu] }, { suite: [passer.jeu, VALIDER.jeu] }]);
  });
  it('sans choix déjà pris, Entrée joue le premier ouvert, montré comme tel, et ce que demande un choix se lit à sa ligne', () => {
    const libre = { ...passer, presse: false, exige: 'Résistance 45' };
    poser({ zones: zones({ 'fenetre.reglages': [choix({ ...attaquer, refus: 'Personne n’est en état.' }, libre)] }) });
    expect(lignes().map((l) => [l.getAttribute('aria-pressed'), l.querySelector('.gs-marques')?.textContent])).toEqual([['false', undefined], ['true', 'Résistance 45']]);
    appuyer('Enter');
    expect(presses).toEqual([{ suite: [libre.jeu, VALIDER.jeu] }]);
  });
  it('sans choix déjà pris, Entrée joue celui que le jeu recommande', () => {
    const recommande = { ...passer, presse: false, focus: true };
    poser({ zones: zones({ 'fenetre.reglages': [choix(attaquer, recommande)] }) });
    appuyer('Enter');
    expect([lignes().map((l) => l.getAttribute('aria-pressed')), presses]).toEqual([['false', 'true'], [{ suite: [recommande.jeu, VALIDER.jeu] }]]);
  });
  it('une valeur fermée dit sa raison au survol et ne se joue pas', () => {
    poser({ zones: zones({ 'fenetre.reglages': [choix({ ...attaquer, refus: 'Personne n’est en état.' }, passer)] }) });
    expect([lignes()[0].dataset.bulle, lignes()[0].dataset.jeu, appuyer('1', 'Digit1')]).toEqual(['Personne n’est en état.', undefined, false]);
  });
});

describe('une autre fenêtre', () => {
  it('le nom de qui choisit ne se redit pas quand une ligne le dit ; tout autre se dit', () => {
    const dite = (texte: string) => {
      poser({ zones: zones({ 'fenetre.titre': [ligne('titre', 'La fouille')], 'fenetre.etape': [ligne('etape', texte)], 'fenetre.reglages': [choix({ ...attaquer, libelle: 'Skritt la ramasse' }, passer)] }) });
      return document.querySelector('.gs-corps')!.textContent!.trim();
    };
    expect([dite('Skritt'), dite('Le filon luit. · Skritt'), dite('Ratichon')]).toEqual(['', 'Le filon luit.', 'Ratichon']);
  });
  it('une pause que son étape seule situe se dit à passer ; un second geste la retient', () => {
    const nue = (...gestes: Bouton[]) => { poser({ zones: zones({ 'fenetre.titre': [ligne('titre', 'Round 1')], 'fenetre.etape': [ligne('sous', 'le round débute')], 'fenetre.reglages': [], 'fenetre.gestes': gestes }) }); return document.querySelector('.gs-fenetre.nue') !== null; };
    expect([nue(VALIDER), nue(VALIDER, bouton('c', 'Chance', 'jetRelancer', ['x']))]).toEqual([true, false]);
  });
  it('le texte d’un document se lit à ses paragraphes, son italique rendu', () => {
    poser({ zones: { 'fenetre.titre': [ligne('titre', 'Une lettre')], 'fenetre.corps': [ligne('lecture', '*Mon ami,*\n\nVenez **vite**.')], 'fenetre.gestes': [VALIDER] } as VueDeLaFenetre['zones'] });
    expect([...document.querySelectorAll('.gs-corps p')].map((p) => p.innerHTML)).toEqual(['<i>Mon ami,</i>', 'Venez <b>vite</b>.']);
  });
  it('à deux choix, chacun se règle, et le geste les valide à Entrée', () => {
    poser({ zones: zones({ 'fenetre.reglages': [choix(attaquer), { ...choix(passer), id: 'autre' }] }) });
    lignes()[0].click();
    appuyer('Enter');
    expect(presses).toEqual([attaquer.jeu, VALIDER.jeu]);
  });
  it('à deux gestes sans réglage, chacun est une ligne à son chiffre', () => {
    const refuser = bouton('r', 'Refuser', 'fenetreFermer', ['accord']), accepter = bouton('v', 'Accepter', 'fenetreValider', ['accord']);
    poser({ zones: zones({ 'fenetre.reglages': [], 'fenetre.gestes': [accepter, refuser] }) });
    appuyer('2', 'Digit2');
    expect([lignes().map((l) => l.querySelector('b')!.textContent), presses]).toEqual([['Accepter', 'Refuser'], [refuser.jeu]]);
  });
  it('la rencontre met chaque bande debout face à la nôtre, sous son nom, l’hostile et la neutre à leur couleur', () => {
    const face = (id: string, nom: string, membres: string[], neutre: boolean) => ({ id, nom, membres, neutre, signes: [{ icone: 'nautique/equipage', nom: String(membres.length), dit: `${membres.length} combattants` }, { icone: 'voyage/a-pied', nom: 'De passage', dit: 'De passage, comme vous.' }] });
    const rencontre = { lieu: 'Les ruines', reponse: null, combien: { icone: 'nautique/equipage', nom: '2', dit: 'Vous êtes 2.' }, siens: ['a', 'b'], bandes: [face('x', 'La garde', ['c', 'd'], false), face('y', 'Les sœurs', ['e'], true)] };
    poser({ rencontre });
    const camps = [...document.querySelectorAll('.gs-en-face > article')].map((e) => [e.className, e.querySelector('h3')!.textContent, e.querySelectorAll('.gs-troupe-en-pied [data-figure]').length]);
    expect(camps).toEqual([['siens', 'Votre bande', 2], ['hostile', 'La garde', 2], ['neutre', 'Les sœurs', 1]]);
    expect([...document.querySelectorAll<HTMLElement>('.hostile header p > span')].map((e) => [e.textContent, e.dataset.bulle]), 'ses signes, leur phrase au survol').toEqual([['2', '2 combattants'], ['De passage', 'De passage, comme vous.']]);
    expect(document.querySelector('.gs-sous-titre')!.textContent).toBe('Les ruines');
    poser({ rencontre: { ...rencontre, reponse: 'Les sœurs acceptent.' } });
    expect(document.querySelector('.gs-panneau h2')!.textContent).toBe('Les sœurs acceptent.');
  });
});

describe('la fenêtre où un dé se joue', () => {
  const jet = (reste: Partial<Jet> = {}): Jet => ({ type: 'jet', id: 'jet', ton: 'neutre', qui: 'Skritt', combattant: 's', libelle: 'Endurance', cible: '≤ 45', resultat: null, dr: null, verdict: null, modificateurs: [], detail: null, chances: { pourcent: 45, dit: '' }, ...reste }) as Jet;
  const LANCER = bouton('jetLancer@cascade', 'Lancer', 'jetLancer', ['cascade'], { focus: true });
  const enjeu = { type: 'entite', id: 'enjeu', ton: 'neutre', nom: '', elements: [puce('enjeu/0', 'réussite', 'Rien ne se passe.'), puce('enjeu/1', 'échec', 'Il gagne 1 Point de Corruption.')] } as never;
  const auDe = (reste: Partial<Jet> = {}, ...autres: VueDeLaFenetre['zones'][]) =>
    poser({ zones: Object.assign(zones({ 'fenetre.corps': [jet(reste), ligne('phrase', 'Il ramasse la pierre.'), ligne('sorte', 'Test simple'), enjeu], 'fenetre.reglages': [], 'fenetre.gestes': [LANCER] }), ...autres) });
  const dit = (sel: string) => document.querySelector(sel)?.textContent;

  it('dit qui tente quoi, ses chances et ce que donne chaque issue, sans dé ni genre de Test', () => {
    auDe();
    expect([document.querySelector('.gs-jet [data-portrait]')!.getAttribute('data-portrait'), dit('.gs-jet h3'), dit('.gs-jet p'), dit('.gs-chances b')]).toEqual(['s', 'Skritt', 'Il ramasse la pierre.', '45 %']);
    expect([...document.querySelectorAll('.gs-issues > div')].map((e) => [...e.children].map((x) => x.textContent))).toEqual([['Réussite', 'Rien ne se passe.'], ['Échec', 'Il gagne 1 Point de Corruption.']]);
    expect(document.body.textContent).not.toMatch(/≤|Test simple/);
  });
  it('un Test opposé attend son dé en face-à-face : les chances de l’emporter au centre, ou, l’adversaire inconnu, les siennes près de son visage, des épées et un « ? »', () => {
    const face = (oppose: 'connu' | 'inconnu') => {
      auDe({ id: 'defense/jet', chances: { pourcent: 39, dit: '', oppose } }, { 'fenetre.corps': [jet({ id: 'defense/jet', chances: { pourcent: 39, dit: '', oppose } }), jet({ id: 'attaque', qui: 'Ratichon', combattant: 'r', chances: undefined })] });
      return [dit('.gs-duel > .gs-chances b'), dit('.gs-duelliste .gs-chances.seules b'), !!document.querySelector('.gs-epees'), dit('.gs-face > b'), [...document.querySelectorAll('.gs-duelliste h3')].map((h) => h.textContent)];
    };
    expect(face('connu')).toEqual(['39 %', undefined, false, undefined, ['Skritt', 'Ratichon']]);
    expect(face('inconnu')).toEqual([undefined, '39 %', true, '?', ['Skritt', 'Ratichon']]);
  });
  it('dans une poursuite, l’écart se lit une fois sous le jet : qui l’on chasse, où l’on en est, ce qui la finit à chaque bout', () => {
    const course = { ...jauge('poursuite/mer', 'Les marins', [10, 30]), course: { role: 'Proie', nom: 'Les marins', issues: ['proie rejointe', 'proie échappée'] as [string, string] } };
    auDe({}, zones({ 'fenetre.corps': [jet(), course], 'fenetre.reglages': [], 'fenetre.gestes': [LANCER] }));
    expect([...document.querySelectorAll('.gs-mesure')].map((m) => [...m.querySelectorAll('b, em, small')].map((x) => x.textContent))).toEqual([['Proie : Les marins', '10 sur 30', 'proie rejointe à 0 · proie échappée à 30']]);
    expect(document.body.textContent!.split('Les marins')).toHaveLength(2);
  });
  it('le dé tombé, son issue prend la place des chances et ce qui en découle se lit dessous', () => {
    auDe({ resultat: '78', verdict: 'échec', ton: 'echec', chances: undefined }, { 'fenetre.corps': [jet({ resultat: '78', verdict: 'échec', ton: 'echec', chances: undefined }), puce('consequence/0', 'Corruption', '+1')], 'fenetre.gestes': [VALIDER] });
    expect([dit('.gs-issue.echec b'), dit('.gs-chances'), dit('.gs-puces'), document.querySelector('.gs-issues')]).toEqual(['Échec', undefined, 'Corruption +1', null]);
    expect(document.body.textContent).not.toContain('78');
  });
  it('un seul geste est doré, celui qui mène ; un autre moyen se prend à côté, un moyen fermé ne se montre pas', () => {
    const relancer = bouton('r', 'Relancer', 'jetRelancer', ['cascade'], { detail: '1 Chance' });
    auDe({}, { 'fenetre.gestes': [relancer, bouton('x', 'Tricher', 'jetForcer', ['cascade'], { refus: 'Plus de Chance.' }), LANCER] });
    appuyer('Enter');
    const autres = [...document.querySelectorAll<HTMLElement>('button:not(.gs-appel)')];
    autres[0].click();
    expect([document.querySelectorAll('.gs-appel').length, autres.map((b) => b.textContent), presses]).toEqual([1, ['1Relancer1 Chance'], [LANCER.jeu, relancer.jeu]]);
  });
  it('le prix d’une influence, que son survol donne, s’écrit sur elle', () => {
    auDe({}, { 'fenetre.gestes': [bouton('r', 'Relancer', 'jetRelancer', ['cascade'], { apercu: { nom: 'Relancer', lignes: [{ nom: 'Coûte', valeur: '1 Point' }] } }), LANCER] });
    expect([...document.querySelectorAll('button:not(.gs-appel)')].map((b) => b.textContent)).toEqual(['1RelancerCoûte 1 Point']);
  });
  it('un réglage sans suite dite tient en puces, la retenue pressée', () => {
    auDe({}, { 'fenetre.reglages': [choix({ ...attaquer, detail: null }, passer)] });
    document.querySelector<HTMLElement>('.gs-puces button')!.click();
    expect([[...document.querySelectorAll('.gs-puces button')].map((b) => b.getAttribute('aria-pressed')), presses]).toEqual([['false', 'true'], [attaquer.jeu]]);
  });
  it('un moyen qui a plus à dire tient sa ligne', () => {
    auDe({}, { 'fenetre.gestes': [bouton('r', 'Relancer', 'jetRelancer', ['cascade'], { detail: 'Coûte 1 Point de Chance, ce jet est perdu.' }), LANCER] });
    expect(lignes().map((l) => [l.querySelector('b')!.textContent, l.querySelector('small')!.textContent])).toEqual([['Relancer', 'Coûte 1 Point de Chance, ce jet est perdu.']]);
  });
  it('celui qui lui répond garde son visage et ses chances', () => {
    auDe({ id: 'defense/jet' }, { 'fenetre.corps': [jet({ id: 'defense/jet' }), jet({ id: 'attaque', qui: 'Ratichon', combattant: 'r', chances: { pourcent: 38, dit: '' } })] });
    expect([document.querySelector('.gs-autres-jets [data-portrait]')!.getAttribute('data-portrait'), dit('.gs-autres-jets b'), dit('.gs-autres-jets em')]).toEqual(['r', 'Ratichon', '38 %']);
  });
  it.each([['reussite', 'réussite', 'Réussite'], ['echec', 'échec', 'Échec']] as const)('l’échange fini en %s pour qui se défend garde les deux visages à leur place, son issue entre eux, et tait le propre dé de l’adversaire', (ton, verdict, mienne) => {
    const tombe = { resultat: '30', verdict, ton, chances: undefined } as const;
    auDe({}, { 'fenetre.corps': [jet({ id: 'defense/jet', ...tombe }), jet({ id: 'attaque', qui: 'Ratichon', combattant: 'r', ...tombe })], 'fenetre.gestes': [VALIDER] });
    expect([dit('.gs-duel > .gs-issue b'), [...document.querySelectorAll('.gs-duelliste h3')].map((h) => h.textContent), document.querySelectorAll('.gs-issue').length, document.querySelector('.gs-autres-jets')]).toEqual([mienne, ['Skritt', 'Ratichon'], 1, null]);
  });
  it('un coup se vise sur le corps de qui le reçoit, sans viser se choisit à côté ; un oui ou non bascule, sa valeur pour oui', () => {
    const regler = (id: string, libelle: string, reste: Partial<Bouton>) => bouton(id, libelle, 'jetRegler', ['cascade', id], reste);
    const tete = regler('tete', 'Tête', { localisation: 'tete', detail: '19 %' }), hasard = regler('hasard', 'Au hasard', { presse: true, detail: '39 %' });
    const non = regler('non', 'Non', { presse: true }), oui = regler('oui', 'Oui', { detail: '41 %' });
    auDe({}, { 'fenetre.reglages': [{ ...choix(hasard, tete), libelle: 'Localisation', corps: 'r' }, { ...choix(non, oui), libelle: 'Retenir ses coups', bascule: 'oui' }] });
    const loquet = document.querySelector<HTMLElement>('[role="switch"]')!;
    expect([document.querySelector('.gs-vise [data-figure]')!.getAttribute('data-figure'), dit('.gs-en-tete-de-choix h3'), dit('.gs-en-tete-de-choix button'), loquet.textContent, loquet.getAttribute('aria-checked')]).toEqual(['r', 'Localisation', 'Au hasard 39 %', 'Retenir ses coups41 %', 'false']);
    [...document.querySelectorAll<HTMLElement>('.gs-corps-vise button')].find((b) => b.textContent!.includes('Tête'))!.click();
    loquet.click();
    expect(presses).toEqual([tete.jeu, oui.jeu]);
  });
  it.each([
    ['toutes se valent, aucune tenue : leur chance se lit une fois, en tête', '19 %', false, 'Viser 19 %', ['Tête', 'Corps']],
    ['toutes se valent, la tête tenue : elle se lit en tête', '19 %', true, 'Tête 19 %', ['Tête', 'Corps']],
    ['elles diffèrent : chacune garde la sienne', '41 %', true, 'Tête 19 %', ['Tête 19 %', 'Corps 41 %']],
  ] as const)('les Localisations : %s', (_, auCorps, presse, enTete, noms) => {
    const regler = (id: 'tete' | 'corps', libelle: string, reste: Partial<Bouton>) => bouton(id, libelle, 'jetRegler', ['cascade', id], { localisation: id, ...reste });
    auDe({}, { 'fenetre.reglages': [{ ...choix(regler('tete', 'Tête', { detail: '19 %', presse }), regler('corps', 'Corps', { detail: auCorps })), libelle: 'Localisation', corps: 'r' }] });
    expect([dit('.gs-en-tete-de-choix > b'), [...document.querySelectorAll('.gs-corps-vise button')].map((b) => b.textContent)]).toEqual([enTete, noms]);
  });
  it('renoncer au jet se tient à côté de son lancer, pas parmi ce qui le règle', () => {
    auDe({}, { 'fenetre.gestes': [LANCER, bouton('n', 'Annuler', 'jetAnnuler', ['cascade'])] });
    expect([[...document.querySelectorAll('.gs-decision > *')].map((b) => b.textContent!.includes('Annuler')), lignes().length]).toEqual([[true, false], 0]);
  });
  it('une table qui porte le nom de la fenêtre ne le redit pas', () => {
    const table = { type: 'entite', id: 'table', ton: 'neutre', nom: 'Les voleurs', elements: [ligne('rangee', 'Personne ne vient.')] } as never;
    const nomme = (titre: string) => { auDe({}, { 'fenetre.titre': [ligne('titre', titre)], 'fenetre.corps': [jet(), table] }); return dit('.gs-tirage h3'); };
    expect([nomme('Les voleurs'), nomme('La nuit')]).toEqual([undefined, 'Les voleurs']);
  });
  it('un dé sans seuil montre ce qu’il donne, et dit en bulle les autres dés du tirage', () => {
    const tirage = { type: 'entite', id: 'tirage', ton: 'neutre', nom: 'Volée de bois vert', elements: [puce('de', 'Volée de bois vert', '7'), ligne('autre/0', 'Anna : 3'), ligne('dit/0', 'Il tombe à terre.')] } as never;
    auDe({}, { 'fenetre.corps': [tirage], 'fenetre.gestes': [VALIDER] });
    expect([dit('.gs-chances b'), document.querySelector('.gs-chances')!.getAttribute('data-bulle'), dit('.gs-tirage')]).toEqual(['7', 'Anna : 3', 'Volée de bois vertIl tombe à terre.']);
  });
  it('ce que la fenêtre ne place pas se dessine à la suite, dans la scène', () => {
    const groupe = { type: 'entite', id: 'soute', ton: 'neutre', nom: 'La soute', elements: [puce('sel', 'Sel', '12')] } as never;
    poser({ zones: zones({ 'fenetre.corps': [groupe], 'fenetre.gestes': [VALIDER] }) });
    expect(dit('.gs-puces')).toBe('Sel 12');
  });
  it.each([['sa cible', 'Cible : Ratichon', false], ['un autre que sa cible', 'Cible : Anna', true]])('un coup qui a blessé %s : son compte en bulle, que la phrase ne dit que si nul ne le lit ailleurs', (_qui, vise, enPhrase) => {
    const compte = 'Skritt touche Ratichon : 9 − 4 = 5 Blessures.';
    const tombe = { resultat: '12', verdict: 'réussite', ton: 'reussite', chances: undefined } as const;
    auDe(tombe, { 'fenetre.corps': [jet(tombe), ligne('cible', vise), { ...puce('consequence/blessures/0', 'Blessures', '−5'), detail: 'Ratichon · Blessures' } as never, ligne('issue', compte)], 'fenetre.gestes': [VALIDER] });
    const enBulle = document.querySelector<HTMLElement>('.gs-issue')!.dataset.bulle!.includes(compte);
    expect([document.querySelector('.gs-jet')!.textContent!.includes(compte), enBulle, dit('.gs-puces')]).toEqual([enPhrase, !enPhrase, 'Blessures −5']);
  });
  it.each([['une frappe', { id: 'jet' }, [ligne('cible', 'Cible : Ratichon')], true], ['une Défense', { id: 'defense/jet' }, [ligne('cible', 'Cible : Anna')], false], ['un Test de Résistance', { id: 'jet' }, [], false]])('%s : le jet se dit celui d’un coup porté, ou non', (_quoi, leJet, lignesDuCoup, auCoup) => {
    auDe(leJet, { 'fenetre.corps': [jet(leJet), ...lignesDuCoup] });
    expect(document.querySelector('.gs-jet')!.classList.contains('au-coup')).toBe(auCoup);
    const oppose = { ...leJet, chances: { pourcent: 39, dit: '', oppose: 'connu' as const } };
    auDe(oppose, { 'fenetre.corps': [jet(oppose), jet({ id: 'defense', qui: 'Ratichon', chances: undefined }), ...lignesDuCoup] });
    expect(document.querySelector('.gs-duel')!.classList.contains('au-coup'), 'en face-à-face aussi').toBe(auCoup);
  });
  it('plusieurs au même Test : l’origine et les issues une fois, une ligne chacun avec sa Chance, un seul geste pour tous les dés', () => {
    const rangees = [jet({ id: 'jets/0/0', reserves: [] }), jet({ id: 'jets/0/1', qui: 'Ratichon', combattant: 'r', reserves: [{ id: 'chance', libelle: 'Chance', valeur: '2' }] as never })];
    const sien = bouton('jetInfluencer/avantage/r', 'Avantage', 'jetInfluencer', ['cascadeEnBande', 'r']), tous = bouton('jetLancer@cascadeEnBande*', 'Tout lancer', 'jetLancer', ['cascadeEnBande'], { focus: true });
    const un = bouton('jetLancer@cascadeEnBande', 'Lancer', 'jetLancer', ['cascadeEnBande', 's']);
    auDe({}, { 'fenetre.corps': [...rangees, ligne('phrase', 'La pierre luit.'), enjeu], 'fenetre.gestes': [sien, un, tous] });
    const lignesDeLaBande = [...document.querySelectorAll('.gs-rangees > li')];
    expect(lignesDeLaBande.map((l) => [l.querySelector('b')!.textContent, l.querySelector('small')!.textContent, l.querySelector('em')!.textContent, [...l.querySelectorAll('button')].map((b) => b.textContent)])).toEqual([
      ['Skritt', 'Endurance', '45 %', []], ['Ratichon', 'Endurance · Chance 2', '45 %', ['Avantage']],
    ]);
    expect([document.body.textContent!.split('La pierre luit.').length - 1, document.querySelectorAll('.gs-issues').length, [...document.querySelectorAll('.gs-appel, footer button')].map((b) => b.textContent!.includes('Tout lancer'))]).toEqual([1, 1, [true]]);
    lignesDeLaBande[1].querySelector('button')!.click();
    appuyer('Enter');
    expect(presses).toEqual([sien.jeu, tous.jeu]);
  });
  it('en bande, le Test que chacun peut tenter se choisit à sa ligne ; tant qu’il est offert, le dé ne part pas seul', () => {
    const tente = (qui: string) => ({ ...choix(...['Cartographe', 'Dessin'].map((v, k) => bouton(`voie/${qui}/${k}`, v, 'jetRegler', ['cascadeEnBande', 'voie', String(k), qui], { presse: k === 0 }))), id: `jetRegler@cascadeEnBande#voie/${qui}`, refus: null }) as Choix;
    const rangees = [jet({ id: 'jets/0/0', combattant: 's', reserves: [] }), jet({ id: 'jets/0/1', qui: 'Ratichon', combattant: 'r', reserves: [] })];
    poser({ zones: zones({ 'fenetre.corps': [...rangees, enjeu], 'fenetre.reglages': [tente('r')], 'fenetre.gestes': [LANCER] }), sansAttendre: true });
    expect([...document.querySelectorAll('.gs-rangees > li')].map((l) => [...l.querySelectorAll('button')].map((b) => b.textContent))).toEqual([[], ['Cartographe', 'Dessin']]);
    expect([document.querySelector('.gs-fenetre')!.classList.contains('nue'), document.querySelectorAll('[data-jeu*="jetRegler"]').length]).toEqual([false, 2]);
    document.querySelectorAll<HTMLElement>('.gs-rangees button')[1].click();
    expect(presses).toEqual([tente('r').valeurs[1].jeu]);
  });
  it('les dés de la bande tombés : à chaque ligne son verdict et ce qu’il lui coûte, les issues ne se disent plus', () => {
    const tombes = [jet({ id: 'jets/0/0', reserves: [], resultat: '12', dr: '+3 DR', verdict: 'réussite', ton: 'reussite', chances: undefined }), jet({ id: 'jets/0/1', qui: 'Ratichon', combattant: 'r', reserves: [], resultat: '88', dr: '−4 DR', verdict: 'échec', ton: 'echec', chances: undefined, suites: [{ ...puce('consequence/0', 'Corruption', '+1'), ton: 'echec' }] })];
    auDe({}, { 'fenetre.corps': [...tombes, enjeu], 'fenetre.gestes': [VALIDER] });
    expect([...document.querySelectorAll('.gs-rangees > li')].map((l) => [l.querySelector(':scope > em')!.className, l.querySelector(':scope > em')!.textContent, l.textContent!.includes('Corruption')])).toEqual([['reussite', 'Réussite', false], ['echec', 'Échec', true]]);
    expect(document.querySelector('.gs-issues')).toBeNull();
  });
  it('deux bandes d’un seul écran : chaque Test dit ce qu’il mettait en jeu, et la Chance d’un combattant à sa première ligne seule', () => {
    const tombe = (id: string, objet: string) => jet({ id, objet, combattant: 'r', qui: 'Ratichon', reserves: [], resultat: '88', verdict: 'échec', ton: 'echec', chances: undefined });
    const relancer = bouton('jetRelancer/r', 'Relancer', 'jetRelancer', ['cascadeEnBande', 'r']);
    auDe({}, { 'fenetre.corps': [tombe('jets/0/0', 'Infection'), tombe('jets/1/0', 'Contagion')], 'fenetre.gestes': [relancer, VALIDER] });
    expect([...document.querySelectorAll('.gs-rangees > li')].map((l) => [l.querySelector('small')!.textContent!.split(' · ')[0], [...l.querySelectorAll('button')].map((b) => b.textContent)])).toEqual([['Infection', ['Relancer']], ['Contagion', []]]);
  });
  it('un seul des jeteurs tient la main : son jet en grand, les autres dessous avec le DR qui les compare, ses moyens à la ligne', () => {
    const tombe = { resultat: '35', dr: 'DR +0', verdict: 'réussite', ton: 'reussite', chances: undefined } as const;
    const relancer = bouton('r', 'Relancer', 'jetRelancer', ['cascadeEnBande'], { detail: '1 Point' }), rival = jet({ id: 'rangee/0', qui: 'Badzog', combattant: 'b', ...tombe });
    auDe({}, { 'fenetre.corps': [jet({ reserves: [], ...tombe, dr: 'DR +1' }), rival], 'fenetre.gestes': [VALIDER, relancer] });
    expect([document.querySelector('.gs-rangees'), dit('.gs-jet .gs-issue'), dit('.gs-autres-jets li'), lignes().map((l) => l.textContent), document.querySelector('.gs-fenetre')!.classList.contains('en-deux')])
      .toEqual([null, 'RéussiteDR +1', 'BadzogEndurance · DR +0réussite', ['1Relancer1 Point'], true]);
  });
  it('le geste qui joue d’office toute la suite ne s’offre pas', () => {
    auDe({}, { 'fenetre.gestes': [LANCER, bouton('jetLancer@cascade*', 'Tout résoudre', 'jetLancer', ['cascade'])] });
    expect(document.body.textContent).not.toContain('Tout résoudre');
  });
  it('un Test opposé tranché contre ses dés : son issue une fois, et à chaque ligne le DR qui l’a départagé', () => {
    const tombe = (id: string, qui: string, dr: string) => jet({ id, qui, combattant: qui, resultat: '78', dr, verdict: 'échec', ton: 'echec', chances: undefined });
    auDe({}, { 'fenetre.corps': [tombe('jets/0/0', 'Deuil', 'DR −3'), tombe('jets/0/1', 'Irithok', 'DR −1'), ligne('verdict', 'Réussite')], 'fenetre.gestes': [VALIDER] });
    expect([dit('.gs-exposition'), ...[...document.querySelectorAll('.gs-rangees em')].map((e) => [e.textContent, e.className])]).toEqual(['Réussite', ['DR −3', ''], ['DR −1', '']]);
  });
  it('sans attendre, le dé que rien ne décide se dit à passer et son issue à lire, seul ou en bande ; un choix, une Chance ou un geste fermé les retient', () => {
    const tombe = jet({ resultat: '12', verdict: 'réussite', ton: 'reussite', chances: undefined });
    const enBande = (j: Jet) => [{ ...j, id: 'jets/0/0', reserves: [] }, { ...j, id: 'jets/0/1', qui: 'Ratichon', combattant: 'r', reserves: [] }] as Jet[];
    const relancer = bouton('r', 'Relancer', 'jetRelancer', ['cascade']), ferme = { ...VALIDER, refus: 'Il reste un dé.' };
    const etat = (corps: Jet[], gestes: Bouton[], reglages: Choix[] = [], sansAttendre = true) => {
      poser({ zones: zones({ 'fenetre.corps': corps, 'fenetre.reglages': reglages, 'fenetre.gestes': gestes }), sansAttendre });
      return ['nue', 'lue'].filter((c) => document.querySelector('.gs-fenetre')!.classList.contains(c)).join();
    };
    expect([etat([jet()], [LANCER]), etat(enBande(jet()), [LANCER]), etat([tombe], [VALIDER]), etat(enBande(tombe), [VALIDER])]).toEqual(['nue', 'nue', 'lue', 'lue']);
    expect([etat([jet()], [relancer, LANCER]), etat([jet()], [LANCER], [choix(attaquer, passer)]), etat([tombe], [relancer, VALIDER]), etat([tombe], [ferme]), etat([jet()], [LANCER], [], false), etat([tombe], [VALIDER], [], false)]).toEqual(['', '', '', '', '', '']);
    const pacte = (refus: string | null = null) => bouton('jetPacte/r', 'Pacte', 'jetPacte', ['cascadeEnBande', 'r'], { refus } as never);
    expect([etat(enBande(jet()), [pacte(), LANCER]), etat(enBande(tombe), [pacte(), VALIDER]), etat(enBande(tombe), [pacte('Il a déjà pactisé.'), VALIDER])], 'ce qui se joue à la ligne de l’un').toEqual(['', '', 'lue']);
  });
  it('une fenêtre qui n’a rien à faire lire se dit à passer', () => {
    poser({ zones: zones({ 'fenetre.corps': [jet({ resultat: '6' })], 'fenetre.reglages': [], 'fenetre.gestes': [VALIDER] }), passe: true });
    expect(document.querySelector('.gs-fenetre.nue .gs-appel')).not.toBeNull();
  });
});
