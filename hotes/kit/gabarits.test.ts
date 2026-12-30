// @vitest-environment jsdom
// MyEdO/game#5236, MyEdO/game#6789
import { afterEach, describe, expect, it } from 'vitest';
import { zonesDeLEditeur } from '../../src/hote/editeur/vues';
import type { Bouton, Choix, Element, Entite, Jeu, Ligne } from '../../src/hote/elements';
import { emptyNarratif, emptyScene, ouvrirLEdition } from '../../src/noyau/index';
import type { ProjetDEdition } from '../../src/noyau/sceneEditLecture';
import { CADRES, ecran, PLACES } from './ecran';
import { brancherLesElements, jeuDuClic, type DessinsDeLHote } from './elements';
import { GABARITS, monterLeGabarit, type EcranMonte } from './gabarits';

/** Les dessins de l'hôte de test : chaque dessin vide, un plan sans motif. */
const DESSINS: DessinsDeLHote = {
  icone: () => ({ trace: '' }),
  fond: () => '',
  paysage: () => '',
  portrait: () => '',
  motifs: { largeur: 100, hauteur: 100, dessins: {} },
  decor: { largeur: 100, hauteur: 64 },
};

const bouton = (id: string, libelle: string, jeu: Jeu, refus: string | null = null): Bouton => ({ type: 'bouton', id, libelle, jeu, presse: false, focus: false, detail: null, touche: null, refus });
const entite = (id: string, nom: string, elements: Element[]): Entite => ({ type: 'entite', id, ton: 'neutre', nom, elements });
const ligne = (id: string, texte: string): Ligne => ({ type: 'ligne', id, ton: 'neutre', texte, detail: null, touche: null });

/** Le cadre posé au rôle `role`, `null` s'il n'est pas posé. */
const cadreAuRole = (page: HTMLElement, role: keyof typeof CADRES) => page.querySelector(`.place-cadre[data-rect="${CADRES[role].join(' ')}"]`);
afterEach(() => { document.body.innerHTML = ''; });

it('un écran monté se lit comme une chaîne ; ni une chaîne ni le retour d’`ecran` n’en est un', () => {
  const chaine: string = monterLeGabarit('enTeteDuGroupe', { texte: 'En route' }, DESSINS);
  // @ts-expect-error — une chaîne n'est pas un écran monté
  const libre: EcranMonte = '<div></div>';
  // @ts-expect-error — `ecran` ne monte aucun gabarit
  const nu: EcranMonte = ecran({ nom: 'Libre', cadres: '' });
  expect([chaine, libre, nu].every((x) => typeof x === 'string')).toBe(true);
});

it('la table des gabarits est sérialisable', () => {
  expect(JSON.parse(JSON.stringify(GABARITS))).toEqual(GABARITS);
});

/** Les zones d'une victoire, à la forme que `recitDeLaFenetre` leur donne (`src/hote/recit.ts`). */
const REPRENDRE = { ...bouton('fermer', 'Reprendre', { type: 'fenetreFermer', args: ['victoire'] }), focus: true };
const destinataire = (objet: number, pid: string, nom: string, charge: string, presse: boolean): Bouton =>
  ({ ...bouton(`ligne/${objet}/${pid}`, nom, { type: 'fenetreChoisir', args: ['victoire', 'ligne', { ligne: objet, pid }] }), presse, detail: charge });
const HACHE: Choix = { type: 'choix', id: 'ligne/0', ton: 'neutre', libelle: 'Hache', focus: false, refus: null, valeurs: [destinataire(0, 'ilyanwe', 'Ilyanwe', 'Enc 4 / 6', false), destinataire(0, 'berta', 'Berta', 'Enc 5 / 8', true)] };
const VICTOIRE = {
  'recit.titre': [entite('issue', 'Victoire', [ligne('suite/0', '20 PX pour chaque membre'), ligne('suite/1', '14/6 répartis entre les bourses')])],
  'recit.pertes': [entite('perte/ilyanwe', 'Ilyanwe', [ligne('critique/0', 'Nez cassé'), ligne('sequelle/1', 'Main amputée')]), entite('perte/berta', 'Berta', [ligne('horsDeCombat/0', 'Hors de combat')])],
  'recit.vaincus': [ligne('vaincu/0', 'Orc ×1'), ligne('vaincu/1', 'Grand Loup ×1'), bouton('depecer/loup', 'Dépecer', { type: 'fenetreChoisir', args: ['victoire', 'depecer', 'loup'] })],
  'recit.butin': [HACHE],
  'recit.geste': [REPRENDRE],
} satisfies Parameters<typeof monterLeGabarit<'recit'>>[1];
/** Une fin sans rien dans la fenêtre du bas. */
const DEFAITE = { ...VICTOIRE, 'recit.titre': [entite('issue', 'Défaite', [ligne('suite/0', 'Le combat est perdu.')])], 'recit.pertes': [], 'recit.vaincus': [], 'recit.butin': [] };

const recit = (zones: Parameters<typeof monterLeGabarit<'recit'>>[1]) => {
  document.body.innerHTML = monterLeGabarit('recit', zones, DESSINS);
  return document.body;
};
/** La place `nom` de la fenêtre du bas. */
const placeDeLaFenetre = (page: HTMLElement, nom: string) => page.querySelector<HTMLElement>(`#jet [data-place="fenetre/${nom}"]`)!;

describe('le gabarit du récit', () => {
  it('l’issue porte son nom en bannière et sa suite, une part par ligne, sans dialogue', () => {
    const page = recit(VICTOIRE);
    expect(page.querySelector('.issue-du-combat .banniere')!.textContent).toBe('Victoire');
    expect(page.querySelector('[data-place="issue/suite"]')!.textContent).toBe('20 PX pour chaque membre · 14/6 répartis entre les bourses');
    expect(page.querySelector('[role="dialog"]')).toBeNull();
    expect(page.querySelector('.socle-compagnie')).toBeNull();
  });

  it('la fenêtre du bas porte ses trois places à leur rect, chacune sous sa rubrique', () => {
    const page = recit(VICTOIRE);
    expect(page.querySelector('#jet')!.getAttribute('data-rect')).toBe(CADRES.fenetre.join(' '));
    expect(page.querySelector('#jet .ruban')!.textContent).toBe('Butin');
    const places = ['pleine-gauche', 'pleine-centre', 'pleine-droite'].map((p) => placeDeLaFenetre(page, p));
    expect(places.map((p) => p.querySelector('.rub')!.textContent)).toEqual(['Pertes', 'Vaincus', 'Butin, à qui va chaque objet']);
    expect(places.map((p) => [p.style.left, p.style.top, p.style.width, p.style.height].map(parseFloat))).toEqual(['pleine-gauche', 'pleine-centre', 'pleine-droite'].map((p) => PLACES[`fenetre/${p}`]));
  });

  it('une perte se lit en ligne : le membre, ses pertes l’une sous l’autre, `plusieurs` quand il en a plus d’une', () => {
    const lignes = [...placeDeLaFenetre(recit(VICTOIRE), 'pleine-gauche').querySelectorAll<HTMLElement>('[data-defile="liste"] > .ligne-b')];
    expect(lignes.map((l) => [l.querySelector('span')!.textContent, l.querySelector('i')!.innerHTML, l.classList.contains('plusieurs')]))
      .toEqual([['Ilyanwe', 'Nez cassé<br>Main amputée', true], ['Berta', 'Hors de combat', false]]);
  });

  it('un vaincu se lit en ligne de liste, son dépeçage au bout, qui joue son jeu', () => {
    const vaincus = placeDeLaFenetre(recit(VICTOIRE), 'pleine-centre');
    expect([...vaincus.querySelectorAll('.ligne-de-liste')].map((l) => [l.querySelector('.n')!.textContent, l.querySelector('[data-element="bouton"]')?.textContent ?? null]))
      .toEqual([['Orc ×1', null], ['Grand Loup ×1', 'Dépecer']]);
    expect(jeuDuClic(vaincus.querySelector('[data-id="depecer/loup"] span'))).toEqual({ type: 'fenetreChoisir', args: ['victoire', 'depecer', 'loup'] });
  });

  it('un objet se lit en ligne : son nom et la liste de ses destinataires, la valeur pressée choisie, chacun sa charge et son jeu', () => {
    const objet = placeDeLaFenetre(recit(VICTOIRE), 'pleine-droite').querySelector('[data-defile="liste"] > .ligne-b')!;
    expect(objet.querySelector('span')!.textContent).toBe('Hache');
    const liste = objet.querySelector<HTMLElement>('.liste-a-choisir')!;
    expect([liste.dataset.la, liste.querySelector('input')!.value, liste.querySelector('input')!.placeholder]).toEqual(['ligne/0/berta', 'Berta', 'À qui ?']);
    expect(JSON.parse(liste.dataset.arbre!).entrees.map((e: { nom: string; precision: string }) => [e.nom, e.precision])).toEqual([['Ilyanwe', 'Enc 4 / 6'], ['Berta', 'Enc 5 / 8']]);
    document.body.insertAdjacentHTML('beforeend', `<div class="deroulant">${JSON.parse(liste.dataset.arbre!).entrees.map((e: { cle: string; attrs: string }) => `<button ${e.attrs} data-k="${e.cle}">x</button>`).join('')}</div>`);
    expect(jeuDuClic(document.querySelector('.deroulant [data-k="ligne/0/ilyanwe"]'))).toEqual({ type: 'fenetreChoisir', args: ['victoire', 'ligne', { ligne: 0, pid: 'ilyanwe' }] });
  });

  it('une place sans élément dit son vide ; les vaincus n’en ont pas', () => {
    const page = recit({ ...VICTOIRE, 'recit.pertes': [], 'recit.butin': [] });
    expect(['pleine-gauche', 'pleine-centre', 'pleine-droite'].map((p) => placeDeLaFenetre(page, p).querySelector('.glose')?.textContent ?? null)).toEqual(['Aucune perte.', null, 'Aucun objet.']);
  });

  it('quand une place a du contenu, le geste est le rond maître de la fin, rien sous la bannière', () => {
    const page = recit(VICTOIRE);
    const fin = page.querySelector<HTMLElement>('#fin')!;
    expect([fin.getAttribute('data-rect'), fin.querySelector('.rubrique')!.textContent]).toEqual([CADRES['fin-du-tour'].join(' '), 'Reprendre']);
    expect(jeuDuClic(fin.querySelector('[data-primitive="rond"]'))).toEqual({ type: 'fenetreFermer', args: ['victoire'] });
    expect(page.querySelector('[data-place="issue/geste"]')).toBeNull();
  });

  it('quand aucune place n’a de contenu, ni fenêtre ni rond : le geste est la plaque d’appel armée sous la bannière', () => {
    const page = recit(DEFAITE);
    expect([page.querySelector('#jet'), page.querySelector('#fin')]).toEqual([null, null]);
    const appel = page.querySelector<HTMLButtonElement>('.issue-du-combat [data-place="issue/geste"] > .plaque.appel.armee')!;
    expect(appel.textContent).toBe('Reprendre');
    expect(jeuDuClic(appel.querySelector('span'))).toEqual({ type: 'fenetreFermer', args: ['victoire'] });
  });

  it('sous la bannière, la suite puis la sortie en colonne au haut de la suite : chacune au moins de sa hauteur, la sortie à son écart de la suite, qu’une suite plus longue descend', () => {
    const page = recit(DEFAITE);
    const [suite, geste] = ['suite', 'geste'].map((n) => page.querySelector<HTMLElement>(`[data-piece="issue"] .places-empilees > div > [data-place="issue/${n}"]`)!);
    const [[, ys, , hs], [xg, yg, lg, hg]] = ['suite', 'geste'].map((n) => PLACES[`issue/${n}`]);
    expect(page.querySelector<HTMLElement>('.places-empilees')!.style.top).toBe(`${ys}px`);
    expect([suite.style.minHeight, geste.parentElement!.style.paddingTop, geste.parentElement!.style.paddingLeft, geste.style.width, geste.style.minHeight].map(parseFloat)).toEqual([hs, yg - ys - hs, xg, lg, hg]);
    expect([suite.style.position, suite.style.height, geste.style.position, geste.style.height], 'dans le flux, de hauteur libre').toEqual(['', '', '', '']);
  });
});

/** Les zones de l'éditeur à l'ouverture d'un projet d'une scène, telles que la session les rend (`zonesDeLEditeur`). */
const EDITION = zonesDeLEditeur(ouvrirLEdition({ scenes: [emptyScene('atelier', 4, 4)], narratif: emptyNarratif() } as ProjetDEdition, { duDepot: false }));
const edition = (o?: Parameters<typeof monterLeGabarit<'edition'>>[3]) => {
  document.body.innerHTML = monterLeGabarit('edition', EDITION, DESSINS, o);
  return document.body;
};
/** Les ids des éléments du kit posés dans `el`, chacun hors de tout autre élément, dans leur ordre. */
const idsDesElements = (el: globalThis.Element) =>
  [...el.querySelectorAll<HTMLElement>('[data-element]')].filter((e) => !e.parentElement!.closest('[data-element]')).map((e) => e.dataset.id);

describe('le gabarit de l’édition', () => {
  it('le plan de campagne sépare les outils, les couches, la barre et les propriétés', () => {
    const page = edition({ plan: { nord: 15, taille: '4 × 4 cases' } });
    const plan = cadreAuRole(page, 'plan')!;
    const volets = cadreAuRole(page, 'volets')!;
    expect(plan.textContent).toContain('15°');
    expect(plan.querySelector('[data-id="couche/ajouter"]')).toBeTruthy();
    expect(volets.querySelector('[data-id="couche/ajouter"]')).toBeNull();
    expect(volets.querySelectorAll('.palette-d-edition button')).toHaveLength(EDITION['editeur.outils'][0].valeurs.length);
    expect(cadreAuRole(page, 'pied')!.textContent).toContain('4 × 4 cases');
    expect(cadreAuRole(page, 'inspecteur')!.querySelector('.inspecteur-d-edition')).toBeTruthy();
    const barre = cadreAuRole(page, 'barre-d-outils')!;
    expect(barre.querySelector('[data-id="document/carte"]')).toBeTruthy();
    expect(barre.querySelector('[data-id="tester"]')!.hasAttribute('disabled')).toBe(true);
  });

  it('chaque zone se pose dans le cadre de son rôle, dans l’ordre de la table', () => {
    const page = edition();
    for (const c of GABARITS.edition.cadres) {
      const ids = c.zones.flatMap((z) => EDITION[z].map((e) => e.id));
      if (!ids.length) continue;
      expect(idsDesElements(cadreAuRole(page, c.role)!), c.role).toEqual(ids);
    }
  });

  it('la barre, les volets et le pied sont de bois, l’inspecteur de parchemin', () => {
    const page = edition();
    const fond = (role: keyof typeof CADRES) => cadreAuRole(page, role)!.querySelector(':scope > .cadre > .fond')!.classList;
    expect((['barre-d-outils', 'volets', 'inspecteur'] as const).map((r) => [fond(r).contains('bois'), fond(r).contains('parchemin')])).toEqual([[true, false], [true, false], [false, true]]);
  });

  it('la barre pose ses zones dans la rangée du kit, sans ruban ; les volets défilent sous leur ruban', () => {
    const page = edition();
    const barre = cadreAuRole(page, 'barre-d-outils')!;
    expect([!!barre.querySelector(':scope > .cadre > .fond > .gestes'), barre.querySelector('[data-defile]'), barre.querySelector('.ruban')]).toEqual([true, null, null]);
    const volets = cadreAuRole(page, 'volets')!;
    expect([!!volets.querySelector(':scope > .cadre > .fond > [data-defile="liste"]'), volets.querySelector('.ruban')!.textContent]).toEqual([true, 'Scène']);
  });

  it('l’écran est un lieu, sans dialogue', () => {
    const page = edition();
    expect(page.querySelector('.ecran-plein')!.classList.contains('lieu')).toBe(true);
    expect(page.querySelector('[role="dialog"]')).toBeNull();
  });

  it('la croix se pose sous le lieu si l’appelant a de quoi fermer l’écran', () => {
    expect(edition().querySelector('[data-a="fermer-panneau"]')).toBeNull();
    expect(edition({ fermer: true }).querySelector('.lieu [data-a="fermer-panneau"]')).not.toBeNull();
  });

  it('un cadre dont les zones sont vides ne se pose pas : le pied, rien n’étant pointé à l’ouverture', () => {
    expect(EDITION['editeur.pointee']).toEqual([]);
    const page = edition();
    expect([cadreAuRole(page, 'pied'), !!cadreAuRole(page, 'barre-d-outils')]).toEqual([null, true]);
  });
});

describe('le tour de combat (#5209, #5742, #7160)', () => {
  it('garde six emplacements rapides, l’armé pressé, le refus en bulle et la fin une seule fois, à sa place', () => {
    const sort = { ...bouton('rapide/0', 'Soin', { suite: [] }), icone: 'repos/chope', presse: true };
    const fin = { ...bouton('fin-de-tour', 'Fin du tour', { suite: [] }), place: 'fin' as const, touche: 'fin_de_tour' as const };
    const libre = { type: 'ligne', id: 'rapide/1', ton: 'neutre', texte: 'Libre', detail: null, touche: null } as const;
    document.body.innerHTML = monterLeGabarit('combat', {
      'combat.actif': [entite('mira', 'Mira', [])],
      'combat.offres': [{ type: 'choix', id: 'economie/aucun', ton: 'neutre', libelle: 'Tour', focus: false, refus: null, valeurs: [fin] }],
      'combat.rapides': [sort, libre, { ...sort, id: 'rapide/2', refus: 'Épuisé', presse: false },
        ...[3, 4, 5].map((n) => ({ ...libre, id: 'rapide/' + n }))],
      'combat.avis': [], 'combat.apercu': [], 'combat.ordre': [], 'combat.tour': [], 'journal.titre': [], 'journal.lignes': [],
    }, DESSINS);
    const barre = document.querySelector('#barre')!;
    expect(barre.querySelectorAll('#rapides .case-r')).toHaveLength(6);
    expect(barre.querySelector('[data-id="rapide/0"]')?.classList.contains('armee')).toBe(true);
    expect(barre.querySelector('[data-id="rapide/2"]')?.getAttribute('data-bulle')).toBe('Épuisé\nAppui long ou clic droit : changer');
    expect(document.querySelectorAll('[data-id="fin-de-tour"]')).toHaveLength(1);
    expect(document.querySelector('#fin [data-id="fin-de-tour"]')).not.toBeNull();
    document.body.replaceChildren();
  });

  it('un nom rapide long déborde près d’un court, et se coupe à sa case près d’un autre long', () => {
    const rapide = (id: string, libelle: string) => ({ ...bouton(id, libelle, { suite: [] }), icone: 'repos/chope' });
    document.body.innerHTML = monterLeGabarit('combat', {
      'combat.actif': [entite('mira', 'Mira', [])], 'combat.offres': [],
      'combat.rapides': ['Fléchette', 'Dôme', 'Libre', 'Brise-crâne', 'Pourfendeur', 'Dard'].map((n, k) => rapide('rapide/' + k, n)),
      'combat.avis': [], 'combat.apercu': [], 'combat.ordre': [], 'combat.tour': [], 'journal.titre': [], 'journal.lignes': [],
    }, DESSINS);
    expect([...document.querySelectorAll('#rapides .case-r')].map((c) => c.classList.contains('serre')))
      .toEqual([false, false, true, true, true, false]);
    document.body.replaceChildren();
  });
});

/** Un indice du carnet, à la forme que `zonesDuCarnet` lui donne (`src/hote/ecran/carnet.ts`) : sa puce de genre, son bouton
 *  qui l'épingle (`epingle`, pressé quand il l'est), puis ses lectures, la dernière en tête, chacune sa prose et le titre
 *  du document qu'elle croise, qui le porte en `page`. */
const indiceDuCarnet = (id: string, epingle: boolean, lectures: [stade: string, prose: string, document?: Entite][]) => entite(`indice/${id}`, id, [
  { type: 'puce', id: 'genre', ton: 'neutre', libelle: 'Indice', valeur: null, detail: null, jeu: null },
  { ...bouton('epingle', epingle ? 'Détacher' : 'Épingler', { type: 'epinglerLIndice', args: [id, !epingle] }), presse: epingle },
  ...lectures.flatMap(([stade, prose, doc]) => [...(prose ? [ligne(`lecture/${stade}`, prose)] : []), ...(doc ? [{ ...ligne(`titre/${stade}`, doc.nom), page: doc } as Element] : [])]),
]);
const LETTRE = entite('document/lettre', 'La lettre', [ligne('texte', 'Premier paragraphe.\n\nSecond *paragraphe*.')]);
const CARNET = {
  'carnet.titre': [entite('carnet', 'Carnet d’enquête', [{ type: 'icone', id: 'icone', icone: 'navigation/carnet' }])],
  'carnet.affaires': [
    entite('affaire/heritage', 'Un héritage', [indiceDuCarnet('lettre', false, [['affidavit', 'On lit l’affidavit.'], ['lettre', '', LETTRE]])]),
    entite('affaire/guilde', 'La guilde', [indiceDuCarnet('sceau', true, [['sceau', 'Un sceau brisé.']]), indiceDuCarnet('registre', false, [['registre', 'Le registre.']])]),
  ],
  'carnet.documents': [LETTRE],
} satisfies Parameters<typeof monterLeGabarit<'carnet'>>[1];
const carnet = (zones: Parameters<typeof monterLeGabarit<'carnet'>>[1], o?: Parameters<typeof monterLeGabarit<'carnet'>>[3]) => {
  document.body.innerHTML = monterLeGabarit('carnet', zones, DESSINS, o);
  return document.body;
};
/** Les lignes du rail : libellé et compte. */
const railDuCarnet = (page: HTMLElement) => [...page.querySelectorAll<HTMLElement>('[data-piece="colonne-gestion"] .rubrique-du-rail .plaque')]
  .map((p) => `${p.querySelector('span')!.textContent} ${p.querySelector('.prix')!.textContent}${p.classList.contains('armee') ? ' armée' : ''}`);

describe('le gabarit du carnet (#4411, #7160)', () => {
  it('le rail compte les indices épinglés de toutes les affaires, puis chaque affaire et ses indices, l’ouverte armée', () => {
    expect(railDuCarnet(carnet(CARNET))).toEqual(['Épinglés 1', 'Un héritage 1 armée', 'La guilde 2']);
    expect(document.querySelector('[data-piece="colonne-gestion"] .documents')!.textContent).toContain('La lettre');
  });

  it('l’affaire ouverte est celle que la tenue presse, la première sans elle', () => {
    expect(carnet(CARNET).querySelector('#affaire .titre')!.textContent).toBe('Un héritage');
    const page = carnet(CARNET, { pressee: 'affaire/guilde' });
    expect(page.querySelector('#affaire .titre')!.textContent).toBe('La guilde');
    expect(page.querySelector('#affaire .sous-titre')!.textContent).toBe('2 indices');
    expect(railDuCarnet(page)).toEqual(['Épinglés 1', 'Un héritage 1', 'La guilde 2 armée']);
    expect(page.querySelector('[data-id="affaire/guilde"]')!.getAttribute('aria-pressed')).toBe('true');
  });

  it('les lectures se lisent la dernière en tête, les précédentes atténuées, le document en paragraphes sous son titre', () => {
    const page = carnet(CARNET);
    const [derniere, precedentes] = [...page.querySelectorAll('#affaire .lectures > div')];
    expect(derniere.querySelector('.rub')!.textContent).toBe('Dernière lecture');
    expect(derniere.querySelector('.lu:not(.attenue)')!.textContent).toBe('On lit l’affidavit.');
    expect(precedentes.querySelector('.rub')!.textContent).toBe('Lectures précédentes');
    const lettre = precedentes.querySelector('.lu.attenue')!;
    expect(lettre.querySelector('.tete')!.textContent).toBe('La lettre');
    expect([...lettre.querySelectorAll('p')].map((p) => p.innerHTML)).toEqual(['Premier paragraphe.', 'Second <i>paragraphe</i>.']);
  });

  it('chaque indice porte son bouton qui l’épingle, son jeu ; la croix ne se pose que si l’appelant a de quoi fermer', () => {
    const page = carnet(CARNET);
    expect(JSON.parse(page.querySelector<HTMLElement>('#affaire [data-id="epingle"]')!.dataset.jeu!)).toEqual({ type: 'epinglerLIndice', args: ['lettre', true] });
    expect(page.querySelector('[data-a="fermer-panneau"]')).toBeNull();
    expect(carnet(CARNET, { fermer: true }).querySelector('[data-piece="fermer"][data-a="fermer-panneau"]')).not.toBeNull();
  });

  it('sans affaire, rien ne se pose', () => {
    expect(monterLeGabarit('carnet', { ...CARNET, 'carnet.titre': [], 'carnet.affaires': [] }, DESSINS)).toBe('');
  });
});

describe('le gabarit du chapitre (#717, #7160)', () => {
  const SANS_FENETRE = { 'fenetre.titre': [], 'fenetre.corps': [], 'fenetre.gestes': [], 'groupe.heros': [] };
  const monter = (zones: Parameters<typeof monterLeGabarit<'chapitre'>>[1]): HTMLElement => {
    document.body.innerHTML = monterLeGabarit('chapitre', zones, DESSINS);
    return document.body;
  };

  it('le chapitre qui s’ouvre : son numéro sur la toile, son texte en paragraphes, la compagnie au bandeau', () => {
    const page = monter({
      ...SANS_FENETRE,
      'fenetre.corps': [ligne('chapitre/numero', 'III'), ligne('chapitre/titre', 'La traversée'), ligne('chapitre/recit', 'Une barque.\n\nUne rive.')],
      'fenetre.gestes': [bouton('fenetreValider/ouverture', 'Commencer', { type: 'fenetreValider', args: ['ouverture'] })],
    });
    expect(page.querySelector('.toile')!.textContent).toBe('III');
    expect([...page.querySelectorAll('#carton p')].map((p) => p.textContent)).toEqual(['Une barque.', 'Une rive.']);
  });

  it('celui qui se clôt : ses PX signés, chaque liste ou son vide, la compagnie au bandeau', () => {
    const page = monter({
      ...SANS_FENETRE, 'groupe.heros': [entite('h1', 'Björn', [])], 'fenetre.titre': [ligne('titre', 'Fin de chapitre')],
      'fenetre.corps': [
        ligne('chapitre/titre', 'À quai'), { ...ligne('chapitre/px', '12 PX'), gain: '+12' }, ligne('chapitre/chronique', 'Chronique'), ligne('chapitre/objectif/0', 'Passe franchie'),
        ligne('chapitre/tombes', 'Tombés'), ligne('chapitre/sansPerte', 'Aucune perte'), ligne('chapitre/lieux', 'Lieux'), ligne('chapitre/lieu/0', 'Altdorf'),
      ],
    });
    expect(page.querySelector('.px b')!.textContent).toBe('+12');
    expect(page.querySelector('.solde')!.textContent).toContain('Passe franchie');
    expect([...page.querySelectorAll('.deux p')].map((p) => p.textContent)).toEqual(['Altdorf', 'Aucune perte']);
    expect([...page.querySelectorAll<HTMLElement>('.case-du-heros .qui')].map((c) => c.dataset.bulle)).toEqual(['Björn']);
  });

  it('une autre fenêtre ne pose rien', () => {
    expect(monter({ ...SANS_FENETRE, 'fenetre.corps': [ligne('butin', 'Une bourse')] }).innerHTML).toBe('');
  });
});

describe('le gabarit de l’exploration (#7160)', () => {
  const monter = (zones: Parameters<typeof monterLeGabarit<'exploration'>>[1], o?: Parameters<typeof monterLeGabarit<'exploration'>>[3]): HTMLElement => {
    document.body.innerHTML = monterLeGabarit('exploration', zones, DESSINS, o);
    return document.body;
  };
  const LIEU_OUVERT = {
    'fenetre.titre': [], 'fenetre.etape': [], 'fenetre.corps': [], 'fenetre.reglages': [], 'fenetre.gestes': [], 'journal.lignes': [],
    'exploration.gestes': [], 'dialogue.orateur': [], 'dialogue.replique': [], 'dialogue.reponses': [],
    'exploration.lieu': [entite('scene', 'La Diligence', [ligne('sous', 'Le soir')])],
    'groupe.heros': [entite('heros/mira', 'Mira', [])],
  };
  const verbe = (id: string): Jeu => ({ type: 'cliquerLaCase', args: [id] }) as unknown as Jeu;
  const texte = (page: HTMLElement, s: string) => page.querySelector(s)?.textContent?.trim();

  it('chaque geste va à sa place : la chose sur la scène, le geste au bord gauche, la sortie au pied', () => {
    const page = monter({
      ...LIEU_OUVERT,
      'exploration.gestes': [
        { ...bouton('comptoir', 'Parler', verbe('comptoir')), place: 'champ', sur: 'gustav' }, { ...bouton('fouiller', 'Fouiller', verbe('fouiller'), 'Rien à fouiller.'), place: 'gestes' },
        { ...bouton('carte', 'Carte', verbe('carte')), place: 'ecrans' }, { ...bouton('sortir', 'Sortir', verbe('sortir')), place: 'retour' },
      ],
    });
    expect(texte(page, '[data-piece="cartouche"] .gothique')).toBe('La Diligence');
    expect(jeuDuClic(page.querySelector('.marque-de-scene[data-sur="gustav"]'))).toEqual(verbe('comptoir'));
    expect(texte(page, '#gestes-groupe .rubrique')).toBe('Fouiller');
    expect(jeuDuClic(page.querySelector('#gestes-groupe button')), 'un geste refusé ne se joue pas').toBeNull();
    expect(jeuDuClic(page.querySelector('[data-piece="ouvrir-1"]'))).toEqual(verbe('carte'));
    expect(jeuDuClic(page.querySelector('[data-piece="retour"]'))).toEqual(verbe('sortir'));
  });

  it('la conversation : une réponse par plaque, son Test annoncé et son prix, la refusée fermée de sa raison', () => {
    const page = monter({
      ...LIEU_OUVERT,
      'dialogue.orateur': [ligne('orateur', 'Gustav')], 'dialogue.replique': [ligne('replique', 'Que voulez-vous ?')],
      'dialogue.reponses': [
        { ...bouton('sonder', 'Le sonder', verbe('sonder')), page: entite('sonder', 'Le sonder', [{ type: 'puce', id: 'test', ton: 'neutre', libelle: 'Intuition', valeur: 'Difficile', detail: null, jeu: null }]) },
        { ...bouton('chopes', 'Quatre chopes', verbe('chopes'), 'Pas assez d’argent.'), page: entite('chopes', 'Quatre chopes', [{ type: 'puce', id: 'prix', ton: 'neutre', libelle: 'Prix', valeur: '4 sc', detail: null, jeu: null }]) },
      ],
    });
    const [sonder, chopes] = page.querySelectorAll<HTMLElement>('#jet .reponses .plaque');
    expect(texte(page, '.camp.parle [data-texte="réplique"]')).toBe('Que voulez-vous ?');
    expect(sonder!.querySelector('.annonce')!.textContent).toMatch(/Intuition.*Difficile/);
    expect(jeuDuClic(sonder!)).toEqual(verbe('sonder'));
    expect([jeuDuClic(chopes!), chopes!.textContent]).toEqual([null, expect.stringContaining('4 sc')]);
    expect(page.querySelector('.bandeau-des-heros, [data-piece="bandeau"]'), 'la conversation prend la place du groupe').toBeNull();
  });

  it('la fouille : une prise par héros et par objet, celle qui le tient cochée, et « Laisser »', () => {
    const prise = (id: string, libelle: string, presse = false): Bouton => ({ ...bouton(id, libelle, verbe(id)), presse });
    const page = monter({
      ...LIEU_OUVERT, 'fenetre.titre': [ligne('titre', 'Butin')],
      'fenetre.corps': [entite('fouille', 'Le corps', [ligne('par', 'Fouillé par Mira')]), entite('charge/mira', 'Mira', []), entite('charge/bjorn', 'Bjorn', [])],
      'fenetre.reglages': [{ type: 'choix', id: 'epee', ton: 'neutre', libelle: 'Épée', page: entite('epee', 'Épée', []), valeurs: [prise('mira', 'Mira', true), prise('bjorn', 'Bjorn'), prise('laisser', 'Laisser')] } as unknown as Choix],
    });
    const prises = [...page.querySelectorAll<HTMLElement>('.partage .prise')];
    expect(prises.map((b) => b.getAttribute('aria-pressed'))).toEqual(['true', 'false', 'false']);
    expect(jeuDuClic(prises[1]!)).toEqual(verbe('bjorn'));
    expect(texte(page, '.partage .laisser')).toBe('Laisser');
  });

  it('un choix de plus de trois valeurs tient en cartes paginées, à la page de la valeur retenue, que ses pas tournent', () => {
    const page = monter({
      ...LIEU_OUVERT, 'fenetre.titre': [ligne('titre', 'Désigner un héros')],
      'fenetre.reglages': [{ type: 'choix', id: 'heros', ton: 'neutre', libelle: '', valeurs: ['Bjorn', 'Mira', 'Aldric', 'Greta'].map((n) => ({ ...bouton(n, n, verbe(n)), presse: n === 'Greta' })) } as unknown as Choix],
      'fenetre.gestes': [bouton('valider', 'Désigner', verbe('valider'))],
    });
    const joues: Jeu[] = [];
    brancherLesElements(page, (jeu) => joues.push(jeu));
    const vues = () => [...page.querySelectorAll<HTMLElement>('.paginee > .carte:not([hidden]) .n')].map((n) => n.textContent);
    expect(vues()).toEqual(['Greta']);
    page.querySelector<HTMLElement>('[data-tourner="-1"]')!.click();
    expect([vues(), joues]).toEqual([['Bjorn', 'Mira', 'Aldric'], []]);
    page.querySelector<HTMLElement>('.paginee > .carte')!.click();
    expect(joues).toEqual([verbe('Bjorn')]);
  });
});
