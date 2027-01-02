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
const lire = (ouverte: string, corps: Element[], v: { regarde?: string; refus?: string | null; seule?: true; etapes?: readonly string[] } = {}): HTMLElement => {
  const etapes = v.etapes ?? ETAPES, rang = etapes.indexOf(ouverte);
  const zones: VueDeLaCreation['zones'] = {
    'creation.titre': [{ ...ligne('page', 'titre'), etapes: etapes.map((e, k) => valeur(e, `Page ${e}`, { presse: k === rang, refus: k > rang ? 'Choisissez d’abord.' : null })) }],
    'creation.corps': corps,
    'creation.gestes': [...(rang ? [valeur('precedente', 'Précédent')] : []), valeur('suivante', 'Suivant', { refus: v.refus ?? null })],
    'groupe.gestes': [{ ...valeur('creation', 'Nouveau héros'), page: entite('preview', 'Skrik', [puce('px', 'PX', '70'), puce('carriere', 'Carrière', 'Voleur'), entite('acquis/species', 'Race', [puce('valeur', 'Skavens', null), puce('gain/px', 'PX', '+20 PX')]), puce('carac/CC', 'CC', '41')]) }],
  };
  return Object.assign(document.createElement('div'), { innerHTML: creationDeScene({ zones, regarde: v.regarde ?? '', refus: null, seule: v.seule }, DESSINS) });
};
const textes = (e: ParentNode, sel: string) => [...e.querySelectorAll(sel)].map((x) => x.textContent!.trim());
/** Ce qui se choisit, au milieu, et ce qui se lit, à gauche. */
const parts = (e: ParentNode) => ['.gs-offres', '.gs-presentation'].map((x) => e.querySelector<HTMLElement>(x)!) as [HTMLElement, HTMLElement];

describe('la création en scène (MyEdO/game#7875)', () => {
  it('nomme l’étape, montre le personnage et ce que chaque étape a retenu ; seule une étape atteinte se rouvre ; abandonner prévient de ce qui se perd', () => {
    const page = lire('career', []);
    expect([textes(page, 'h1')[0], page.querySelector<HTMLElement>('[data-qui]')!.dataset.qui, textes(page, '.gs-son-nom > *')]).toEqual(['Page career', 'preview', ['Skrik', '70 PX']]);
    expect([...page.querySelectorAll<HTMLElement>('.gs-etapes > *')].map((l) => [l.tagName, l.getAttribute('aria-pressed'), l.dataset.bulle ?? null])).toEqual([['BUTTON', 'false', expect.stringContaining('Skavens')], ['BUTTON', 'true', null], ['SPAN', null, null], ['SPAN', null, null]]);
    const quitter = page.querySelector<HTMLElement>('[data-touche="Échap"]')!;
    expect([quitter.dataset.id, quitter.dataset.confirme]).toEqual(['creation', expect.stringContaining('sera perdu')]);
    expect(lire('species', []).querySelector<HTMLElement>('[data-touche="Échap"]')!.dataset.confirme, 'rien à perdre à la première').toBeUndefined();
  });

  it('menée seule, hors d’une partie, elle se finit plus tard sans rien perdre', () => {
    const [seule, enJeu] = [lire('career', [], { seule: true }), lire('career', [])];
    const quitter = seule.querySelector<HTMLElement>('[data-touche="Échap"]')!;
    expect([quitter.textContent, quitter.dataset.confirme]).toEqual([expect.stringContaining('Finir plus tard'), undefined]);
    expect([seule, enJeu].map((p) => p.querySelector('.gs-gravure') !== null), 'le même décor').toEqual([true, true]);
  });

  it('un geste doré avance d’Entrée et nomme l’étape suivante, ou dit ce qui manque', () => {
    const avance = (refus: string | null) => lire('species', [], { refus }).querySelector<HTMLElement>('.gs-appel')!;
    expect([avance(null).dataset.touche, avance(null).dataset.id, textes(avance(null), 'small')]).toEqual(['Entrée', 'suivante', ['Page career']]);
    expect([avance('Choisissez une race.').getAttribute('aria-disabled'), textes(avance('Choisissez une race.'), 'small')]).toEqual(['true', ['Choisissez une race.']]);
  });

  const SKAVENS = { ...puce('espece', 'Skavens', null), page: entite('espece', 'Skavens', [ligne('sous', 'Trois Compétences'), puce('fait/mouvement', 'Mouvement', '5'), entite('talents', 'Talents', [puce('talent/0', 'Infravision', null)]), ligne('texte/0', 'Les hommes-rats.')]) };
  const LIGNEE = choix('lignee', 'Lignée', [valeur('lignee/0', 'Skavens', { presse: true, icone: 'creature/griffes' }), valeur('lignee/1', 'Humains', { icone: 'creature/griffes', page: entite('option', 'Humains', [puce('gain/px', 'PX', '+20 PX'), puce('plage', 'd100', '01–90')]) })]);
  const TIRAGE = { ...valeur('tirage', 'Tirer la race'), page: entite('tirage', 'Tirer la race', [puce('gain/px', 'PX', '+20 PX')]) };

  it('ce qui se choisit au milieu, chaque valeur jouée d’un clic, ce que le livre dit de la choisie à gauche', () => {
    const page = lire('career', [TIRAGE, LIGNEE, SKAVENS]), [milieu] = parts(page), [, lue] = parts(lire('species', [TIRAGE, LIGNEE, SKAVENS]));
    expect(textes(page, 'header [data-id="tirage"]')).toEqual(['Tirer la race (+20 PX)']);
    expect([...milieu.querySelectorAll<HTMLElement>('.gs-choses.ou > button')].map((l) => [textes(l, 'b')[0], l.getAttribute('aria-pressed'), l.dataset.jeu])).toEqual([
      ['Skavens', 'true', JSON.stringify(geste('lignee/0'))], ['Humains', 'false', JSON.stringify(geste('lignee/1'))],
    ]);
    expect([textes(lue, '.gs-regardee > *'), textes(lue, '.gs-puces > *'), textes(lue, '.gs-corps > p')]).toEqual([['Skavens', 'Trois Compétences'], ['Infravision'], ['Les hommes-rats.']]);
  });

  const compteur = (id: string, nom: string, n: number): Choix => choix(id, nom, Array.from({ length: 6 }, (_, k) => valeur(`${id}/${k}`, String(k), { presse: k === n, refus: k === 5 ? 'Plus rien à répartir.' : null })),
    entite(id, nom, [jauge('reste', 'À répartir', [3, 5]), ligne('note', `Ce que fait ${nom}`)]));

  it('ce qui se dose tient son chiffre entre son moins et son plus, ce qui reste une seule fois ; l’un pressé s’ouvre à gauche', () => {
    const corps = [compteur('augmentation/CC', 'Capacité de Combat', 2), compteur('augmentation/F', 'Force', 0)];
    const [milieu] = parts(lire('chars', corps));
    expect([milieu.querySelectorAll('.gs-mesure').length, textes(milieu, '.gs-mesure > em'), textes(milieu, '.gs-dose .chiffres')]).toEqual([1, ['2 / 5'], ['2', '0']]);
    const boutons = [...milieu.querySelectorAll<HTMLElement>('.gs-dose > .moins-plus > button')];
    expect([boutons.map((b) => b.dataset.jeu ?? null), milieu.querySelector<HTMLElement>('.gs-dose > button')!.dataset.detail]).toEqual([
      [...['1', '3'].map((k) => JSON.stringify(geste(`augmentation/CC/${k}`))), null, JSON.stringify(geste('augmentation/F/1'))], 'augmentation/CC',
    ]);
    const [, lue] = parts(lire('chars', corps, { regarde: 'augmentation/F' }));
    expect(textes(lue, 'h2, .gs-corps > p')).toEqual(['Force', 'Ce que fait Force']);
  });

  it('ce qui dépend d’une Compétence se choisit à gauche, sous elle ; ce qu’aucune place n’attend se rend à la fin', () => {
    const specialite = choix('specialite/arme', 'Spécialité', Array.from({ length: 6 }, (_, k) => valeur(`specialite/arme/${k}`, `Arme ${k}`)), undefined, 'liste');
    const page = lire('skills.career', [compteur('competence/arme', 'Corps à corps', 1), compteur('competence/nage', 'Natation', 0), specialite, valeur('nouveau', 'Geste neuf')], { regarde: 'competence/arme' });
    const [milieu] = parts(page);
    expect([...milieu.querySelectorAll<HTMLElement>('.gs-dose, [data-id="nouveau"]')].map((e) => e.dataset.id)).toEqual(['competence/arme', 'competence/nage', 'nouveau']);
    expect(page.querySelectorAll('[data-id^="specialite/arme/"]').length, 'une seule fois').toBe(6);
  });

  it('une entrée offerte sous de nombreuses spécialités se choisit une fois, puis sa spécialité à sa page', () => {
    const talent = (id: string, nom: string, spec: string | null) => valeur(id, spec ? `${nom} (${spec})` : nom, { icone: 'talent/x', page: entite('talent', nom, spec ? [puce('specialisation', spec, null)] : [ligne('texte/0', 'Le livre.')]) });
    const offre = choix('talentDeCarriere', 'Talent', [...Array.from({ length: 6 }, (_, k) => talent(`t/${k}`, 'Artiste', `Art ${k}`)), talent('t/6', 'Costaud', null)]);
    const page = lire('skills.career', [offre]);
    expect(textes(page, '.gs-a-choisir .gs-choses b')).toEqual(['Artiste', 'Costaud']);
    const ouvre = page.querySelector<HTMLElement>('.gs-a-choisir .gs-choses button')!.dataset.detail!;
    const seule = lire('skills.career', [offre], { regarde: ouvre });
    const arts = [...seule.querySelectorAll<HTMLElement>('.gs-a-choisir button')];
    expect([textes(seule, 'h1'), arts.length, arts[2].dataset.jeu]).toEqual([['Artiste'], 6, JSON.stringify(geste('t/2'))]);
    expect(parts(seule)[1].textContent, 'rien de pris, rien de dit').not.toContain('Art 0');
  });

  it('le premier choix qui manque s’amène en vue, celui qui s’ouvre à sa page comme les autres', () => {
    const pris = choix('tire/0', 'Talent', [valeur('tire/0/0', 'Artiste', { icone: 'talent/x', presse: true })]);
    const aFaire = (n: number, o: Partial<Choix> = {}) => ({ ...choix('utilisation/0', 'Artiste', Array.from({ length: n }, (_, k) => valeur(`utilisation/0/${k}`, `Art ${k}`))), ...o });
    const amene = (corps: Element[]) => textes(lire('skills.talents', corps, { refus: 'Choisissez la spécialité.', etapes: [...ETAPES, 'skills.talents'] }), '.gs-a-completer');
    expect([amene([pris, aFaire(3)]), amene([pris, aFaire(20, { icone: 'talent/x' })]), amene([pris])]).toEqual([[expect.stringContaining('Art 0')], [expect.stringContaining('Artiste')], []]);
  });

  it('à la dernière étape, le personnage entier se lit à gauche, ce qu’il a appris au milieu', () => {
    const [milieu, lue] = parts(lire('skills.career', [puce('nom', 'Skrik', null), puce('motivation', 'Motivation', 'La gloire')]));
    expect([textes(lue, 'h2'), lue.textContent, milieu.querySelectorAll('.gs-dose').length]).toEqual([['Skrik'], expect.stringContaining('Voleur'), 0]);
    expect(lue.textContent).toContain('La gloire');
  });

  it('un choix important s’ouvre d’une carte sur son écran, et l’objet d’un bagage se montre en image (MyEdO/game#6587)', () => {
    const presente = (id: string) => valeur(id, id, { presentation: entite('presentation/gods', `Le ${id}`, [ligne('question', 'Quel dieu ?'), ligne('engager', 'Servir')]) });
    const dieux = choix('dieu', 'Dieu', [presente('dieu/sigmar'), presente('dieu/ulric'), valeur('dieu/aucun', 'Aucun')]);
    const page = lire('species', [dieux]);
    expect(page.querySelector<HTMLElement>('.gs-offres [data-detail]')!.dataset.detail).toBe('dieu/sigmar');
    const ecran = lire('species', [dieux], { regarde: 'dieu/ulric' });
    const engager = ecran.querySelector<HTMLElement>('.gs-appel')!;
    expect([textes(ecran, 'h1'), engager.dataset.jeu, engager.dataset.detail]).toEqual([['Page species'], JSON.stringify(geste('dieu/ulric')), '']);
    const bagage = { ...puce('bagage', 'Le bagage', null), page: entite('bagage', 'Le bagage', [{ ...puce('objet/0', 'Dague', null), icone: 'objet/dague', page: entite('objet/0', 'Dague', [ligne('note', 'Une lame courte.')]) }]) };
    const sac = lire('species', [bagage], { regarde: 'bagage/objet/0' });
    expect([textes(sac, '.gs-choses button b'), sac.querySelector<HTMLElement>('.gs-choses button')!.dataset.detail, textes(parts(sac)[1], '.gs-corps > p')]).toEqual([['Dague'], 'bagage/objet/0', ['Une lame courte.']]);
  });
});
