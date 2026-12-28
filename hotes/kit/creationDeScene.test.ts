// @vitest-environment jsdom
/** La création d'un personnage en scène, sur des zones typées : ses étapes, ce qui se choisit, ce que le livre en dit. MyEdO/game#7875 */
import { describe, expect, it } from 'vitest';
import { bouton, entite, jauge, ligne, puce, type Bouton, type Choix, type Element, type Entite, type Jeu } from '../../src/hote/elements';
import { creationDeScene, type VueDeLaCreation } from './creationDeScene';
import type { DessinsDeLHote } from './elements';

const DESSINS = { icone: () => ({ trace: '' }), paysage: () => '', fond: (id: string) => `<svg data-fond="${id}"></svg>`, portrait: () => '', figurine: (id: string) => `<svg class="figurine" data-qui="${id}"></svg>` } as unknown as DessinsDeLHote;
const geste = (n: string): Jeu => ({ type: n, args: [] });
const valeur = (id: string, libelle: string, o: Partial<Bouton> = {}): Bouton => ({ ...bouton(id, libelle, geste(id)), ...o });
const choix = (id: string, libelle: string, valeurs: Bouton[], page?: Entite, type: 'choix' | 'liste' = 'choix'): Choix => ({ type, id, ton: 'neutre', libelle, focus: false, refus: null, valeurs, ...(page ? { page } : {}) } as Choix);
const ETAPES = ['species', 'career', 'chars', 'skills.career'];
/** Les zones de la création ouverte à l'étape `ouverte`, son corps `corps`, celles d'après fermées, la suivante refusée de `refus`. */
const lire = (ouverte: string, corps: Element[], v: { regarde?: string; refus?: string | null; seule?: true } = {}): HTMLElement => {
  const rang = ETAPES.indexOf(ouverte);
  const zones: VueDeLaCreation['zones'] = {
    'creation.titre': [{ ...ligne('page', 'titre'), etapes: ETAPES.map((e, k) => valeur(e, `Page ${e}`, { presse: k === rang, refus: k > rang ? 'Choisissez d’abord.' : null })) }],
    'creation.corps': corps,
    'creation.gestes': [...(rang ? [valeur('precedente', 'Précédent')] : []), valeur('suivante', 'Suivant', { refus: v.refus ?? null })],
    'groupe.gestes': [{ ...valeur('creation', 'Nouveau héros'), page: entite('preview', 'Skrik', [puce('px', 'PX', '70'), puce('carriere', 'Voleur', null), entite('acquis/species', 'Race', [puce('valeur', 'Skavens', null), puce('gain/px', 'PX', '+20 PX')]), puce('carac/CC', 'CC', '41')]) }],
  };
  return Object.assign(document.createElement('div'), { innerHTML: creationDeScene({ zones, regarde: v.regarde ?? '', refus: null, seule: v.seule }, DESSINS) });
};
const textes = (e: ParentNode, sel: string) => [...e.querySelectorAll(sel)].map((x) => x.textContent!.trim());
const panneaux = (e: ParentNode) => [...e.querySelectorAll<HTMLElement>('.gs-panneau')] as [HTMLElement, HTMLElement];

describe('la création en scène (MyEdO/game#7875)', () => {
  it('nomme l’étape et son rang, montre le personnage et ce que chaque étape a retenu ; seule une étape atteinte se rouvre ; abandonner prévient de ce qui se perd', () => {
    const page = lire('career', []);
    expect([textes(page, 'h1')[0], textes(page, 'header > p'), page.querySelector<HTMLElement>('[data-qui]')!.dataset.qui, textes(page, '.gs-son-nom > *')]).toEqual(['Page career', ['Étape 2 sur 4'], 'preview', ['Skrik', '70 PX']]);
    expect([...page.querySelectorAll('.gs-etapes > *')].map((l) => [l.tagName, l.classList.contains('tenu'), textes(l, 'small')[0] ?? null])).toEqual([['BUTTON', false, 'Skavens'], ['BUTTON', true, null], ['DIV', false, null], ['DIV', false, null]]);
    const quitter = page.querySelector<HTMLElement>('[data-touche="Échap"]')!;
    expect([quitter.dataset.id, quitter.dataset.confirme]).toEqual(['creation', expect.stringContaining('sera perdu')]);
    expect(lire('species', []).querySelector<HTMLElement>('[data-touche="Échap"]')!.dataset.confirme, 'rien à perdre à la première').toBeUndefined();
  });

  it('menée seule, hors d’une partie, elle a son propre décor et se finit plus tard sans rien perdre', () => {
    const [seule, enJeu] = [lire('career', [], { seule: true }), lire('career', [])];
    const quitter = seule.querySelector<HTMLElement>('[data-touche="Échap"]')!;
    expect([quitter.textContent, quitter.dataset.confirme]).toEqual([expect.stringContaining('Finir plus tard'), undefined]);
    expect([seule, enJeu].map((p) => p.querySelector('.gs-gravure') !== null)).toEqual([true, false]);
  });

  it('un geste doré avance d’Entrée et nomme l’étape suivante, ou dit ce qui manque', () => {
    const avance = (refus: string | null) => lire('species', [], { refus }).querySelector<HTMLElement>('.gs-appel')!;
    expect([avance(null).dataset.touche, avance(null).dataset.id, textes(avance(null), 'small')]).toEqual(['Entrée', 'suivante', ['Page career']]);
    expect([avance('Choisissez une race.').getAttribute('aria-disabled'), textes(avance('Choisissez une race.'), 'small')]).toEqual(['true', ['Choisissez une race.']]);
  });

  const SKAVENS = { ...puce('espece', 'Skavens', null), page: entite('espece', 'Skavens', [ligne('sous', 'Trois Compétences'), puce('fait/mouvement', 'Mouvement', '5'), entite('talents', 'Talents', [puce('talent/0', 'Infravision', null)]), ligne('texte/0', 'Les hommes-rats.')]) };
  const FAMILLE = choix('famille', 'Race', [valeur('famille/0', 'Skavens', { presse: true }), valeur('famille/1', 'Humains', { page: entite('option', 'Humains', [puce('gain/px', 'PX', '+20 PX'), puce('plage', 'd100', '01–90')]) })]);
  const TIRAGE = { ...valeur('tirage', 'Tirer la race'), page: entite('tirage', 'Tirer la race', [puce('gain/px', 'PX', '+20 PX')]) };

  it('ce qui se choisit au milieu, chaque valeur jouée d’un clic, ce que le livre dit de la choisie à droite', () => {
    const [milieu, droite] = panneaux(lire('species', [TIRAGE, FAMILLE, SKAVENS]));
    expect([textes(milieu, '.gs-tuile b'), textes(milieu, '.gs-tuile small')]).toEqual([['Tirer la race'], ['+20 PX']]);
    expect([...milieu.querySelectorAll<HTMLElement>('.gs-lignes .gs-ligne')].map((l) => [textes(l, 'b')[0], textes(l, 'em'), l.getAttribute('aria-pressed'), l.dataset.jeu])).toEqual([
      ['Skavens', [], 'true', JSON.stringify(geste('famille/0'))], ['Humains', ['01–90', '+20 PX'], 'false', JSON.stringify(geste('famille/1'))],
    ]);
    expect([textes(droite, 'h2, .gs-sous-titre'), textes(droite, '.gs-puces > *'), textes(droite, '.gs-corps > p')]).toEqual([['Skavens', 'Trois Compétences'], ['Mouvement 5', 'Infravision'], ['Les hommes-rats.']]);
  });

  const compteur = (id: string, nom: string, n: number): Choix => choix(id, nom, Array.from({ length: 6 }, (_, k) => valeur(`${id}/${k}`, String(k), { presse: k === n, refus: k === 5 ? 'Plus rien à répartir.' : null })),
    entite(id, nom, [jauge('reste', 'À répartir', [3, 5]), ligne('note', `Ce que fait ${nom}`)]));

  it('des compteurs montrent toutes leurs valeurs, ce qui reste une seule fois ; le nom de l’un l’ouvre à droite', () => {
    const corps = [compteur('augmentation/CC', 'Capacité de Combat', 2), compteur('augmentation/F', 'Force', 0)];
    const [milieu] = panneaux(lire('chars', corps));
    expect([milieu.querySelectorAll('.gs-mesure').length, textes(milieu, '.gs-mesure > em'), milieu.querySelectorAll('.gs-compteur > span > button').length]).toEqual([1, ['3 sur 5'], 12]);
    expect([textes(milieu, '.gs-compteur [aria-pressed="true"]'), milieu.querySelectorAll('.gs-compteur [aria-disabled="true"]').length]).toEqual([['2', '0'], 2]);
    expect(milieu.querySelector<HTMLElement>('.gs-compteur > button')!.dataset.detail).toBe('augmentation/CC');
    const [, droite] = panneaux(lire('chars', corps, { regarde: 'augmentation/F' }));
    expect(textes(droite, 'h2, .gs-corps > p')).toEqual(['Force', 'Ce que fait Force']);
  });

  it('ce qui dépend d’une Compétence se choisit sous elle ; ce qu’aucune place n’attend se rend à la fin', () => {
    const specialite = choix('specialite/arme', 'Spécialité', Array.from({ length: 6 }, (_, k) => valeur(`specialite/arme/${k}`, `Arme ${k}`)), undefined, 'liste');
    const [milieu] = panneaux(lire('skills.career', [compteur('competence/arme', 'Corps à corps', 1), compteur('competence/nage', 'Natation', 0), specialite, valeur('nouveau', 'Geste neuf')]));
    const rendus = [...milieu.querySelectorAll<HTMLElement>('.gs-compteur, .gs-famille, .gs-tuile')].map((e) => e.dataset.id ?? e.querySelector('summary span')!.textContent);
    expect(rendus).toEqual(['competence/arme', 'Spécialité', 'competence/nage', 'nouveau']);
    expect(milieu.querySelector('details')!.open, 'ouverte tant que rien n’y est pris').toBe(true);
  });

  it('à la dernière étape, le personnage entier et ce qu’elle y ajoute se lisent d’un seul panneau', () => {
    const page = lire('skills.career', [puce('nom', 'Skrik', null), puce('motivation', 'Motivation', 'La gloire')]);
    expect([textes(page, '.gs-panneau h2'), textes(page, '.gs-panneau .gs-scores > *'), textes(page, '.gs-panneau .gs-puces > *')]).toEqual([['Votre personnage'], ['41CC'], ['Voleur', 'Motivation La gloire']]);
  });
});
