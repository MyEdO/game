// @vitest-environment jsdom
// MyEdO/game#7066
import { describe, expect, it } from 'vitest';
import { bouton, choix, entite, ligne, puce, type Formulaire, type Jeu } from '../../src/hote/elements';
import { fait, faitDit } from '../../src/hote/faits';
import type { ZonesDeLEcran } from '../../src/hote/ecran/zones';
import { compendiumDeScene, proseARenvois, type TenueDuCompendium } from './compendiumDeScene';
import { appelDuFormulaire, jeuDuClic, type DessinsDeLHote } from './elements';

const DESSINS: DessinsDeLHote = { icone: () => ({ trace: '<path/>' }), portrait: () => '', fond: () => '', paysage: () => '', motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 } };
const geste = (g: object) => ({ compendium: g }) as Jeu;
const suivre = (id: string, libelle: string, categorie: string, detail: string | null = null) => ({ ...bouton(id, libelle, geste({ geste: 'suivre', categorie, id })), detail });
const compte = (b: ReturnType<typeof bouton>, detail: string) => ({ ...b, detail });
const RECHERCHE: Formulaire = {
  type: 'formulaire', id: 'recherche', libelle: 'Rechercher', verbe: 'recherche', focus: false, refus: null,
  champs: [{ type: 'saisieTexte', id: 'terme', ton: 'neutre', nom: 'terme', optionnel: true, libelle: 'Rechercher', valeur: 'march' }],
};
const FILTRE_DE_L_INDEX: Formulaire = {
  type: 'formulaire', id: 'index', libelle: 'Filtrer les catégories', verbe: 'index', focus: false, refus: null,
  champs: [{ type: 'saisieTexte', id: 'terme', ton: 'neutre', nom: 'terme', optionnel: true, libelle: 'Filtrer les catégories', valeur: 'tab' }],
};
const CARRIERES = [suivre('careers/colporteur', 'Colporteur', 'careers', 'N2'), suivre('careers/capitaine', 'Capitaine Cavalier Léger', 'careers', 'N4 · AA')];
const entree = (id: string, nom: string, livre: string, presse = false) => compte(bouton(id, nom, geste({ geste: 'montrer', id }), presse), livre);
const ZONES = {
  'compendium.historique': [
    { ...bouton('precedent', 'Précédent', geste({ geste: 'precedent' }), false, 'Aucune entrée avant'), icone: 'interface/precedent' },
    { ...bouton('suivant', 'Suivant', geste({ geste: 'suivant' })), icone: 'interface/suivant' },
  ],
  'compendium.gestes': [bouton('fermer', 'Fermer', { compendium: null })],
  'compendium.familles': [
    choix('familles', 'Familles', [compte(bouton('competences', 'Compétences', geste({ geste: 'famille', famille: 'competences' }), true), '3'), compte(bouton('tables', 'Tables', geste({ geste: 'famille', famille: 'tables' })), '63')]),
    FILTRE_DE_L_INDEX,
    puce('entrees', 'entrées', '4774'),
  ],
  'compendium.categories': [
    choix('categories', 'Catégories', [compte(bouton('skills', 'Compétences', geste({ geste: 'categorie', categorie: 'skills' })), '48'), compte(bouton('talents', 'Talents', geste({ geste: 'categorie', categorie: 'talents' }), true), '187')], 'liste'),
    choix('groupe/axes', 'Axes', [compte(bouton('axes', 'Axes de forces', geste({ geste: 'categorie', categorie: 'axes' })), '9')], 'liste'),
  ],
  'compendium.recherche': [RECHERCHE, choix('facette/book', 'Livre', [['LDB', '168'], ['VDM', '8'], ['AA', '1']].map(([l, n]) => compte(bouton(l, l, geste({ geste: 'facette', cle: 'book', valeur: l }), l === 'VDM'), n)), 'liste')],
  'compendium.liste': [choix('entrees', 'Talents', [entree('ame-pure', 'Âme pure', 'VDM'), entree('negociateur', 'Négociateur', 'LDB', true), entree('obstine', 'Obstiné', 'LDB')], 'liste')],
  'compendium.fiche': [
    entite('tete', 'Négociateur', [ligne('genre', 'Talent'), fait('meta/0', faitDit('codex.fiche.max', 'Bonus de Sociabilité')), { ...suivre('meta/1', 'Test : Marchandage', 'skills'), couple: { rubrique: 'Test', valeur: 'Marchandage' } }, ligne('source', 'LDB p. 142')]),
    entite('section/1/0', 'Notes', [ligne('1/0/0', 'Une note <b>.')]),
    entite('prose', 'Description', [ligne('texte', 'Quand vous utilisez la Compétence Marchandage, vous réduisez le prix.\n\n**Remarque:** le Marchandage a ses limites.'), suivre('lien/0', 'Marchandage', 'skills')]),
    entite('renvoi/careers', 'Carrières', [ligne('note', 'par rang'), ...CARRIERES]),
    entite('renvoi/creatures', 'Créatures', [suivre('creatures/marchand', 'Marchand', 'creatures')]),
  ],
  'compendium.etat': [],
} satisfies Partial<ZonesDeLEcran>;

const monter = (zones: Partial<ZonesDeLEcran> = ZONES, tenue: TenueDuCompendium = {}): HTMLElement => {
  document.body.innerHTML = compendiumDeScene({ zones, tenue }, DESSINS);
  return document.querySelector<HTMLElement>('.gs-compendium')!;
};
const textes = (p: ParentNode, s: string) => [...p.querySelectorAll(s)].map((e) => e.textContent);
const ferme = (b: Element) => b.getAttribute('aria-disabled') === 'true';
const tenue = (b: Element) => b.getAttribute('aria-pressed') === 'true' || b.matches('.tenue, [aria-current="true"]');
const SANS_CATEGORIE = { ...ZONES, 'compendium.liste': [], 'compendium.fiche': [], 'compendium.recherche': [] };

describe('la page du Compendium', () => {
  it('la liste, l’entrée lue et ses renvois ; l’Index seulement ouvert, ou faute de catégorie consultée et de refus à dire', () => {
    const lit = (p: HTMLElement) => ['.gs-au-sommaire', '.gs-lue', '.gs-qui-y-renvoie'].map((s) => !!p.querySelector(s));
    expect([lit(monter()), monter().matches('.a-l-index')]).toEqual([[true, true, true], false]);
    expect([lit(monter(ZONES, { index: true })), monter(ZONES, { index: true }).matches('.a-l-index')]).toEqual([[false, false, false], true]);
    expect(monter(SANS_CATEGORIE).matches('.a-l-index')).toBe(true);
    const refusee = monter({ ...SANS_CATEGORIE, 'compendium.etat': [ligne('refus', 'Hors de l’édition', 'alerte')] });
    expect([refusee.matches('.a-l-index'), refusee.textContent!.includes('Hors de l’édition')]).toEqual([false, true]);
    const vaine = monter({ ...SANS_CATEGORIE, 'compendium.recherche': [{ ...RECHERCHE, champs: RECHERCHE.champs.map((c) => (c.type === 'saisieTexte' ? { ...c, valeur: 'Zzz' } : c)) }] });
    expect([vaine.matches('.a-l-index'), vaine.querySelector('.gs-au-sommaire')!.textContent], 'une recherche sans résultat le dit').toEqual([false, expect.stringContaining('Aucune entrée à ce nom')]);
  });

  it('l’épingle : son geste en tête ; une entrée épinglée à gauche de l’entrée lue, « Détacher » à son pied, à la place de ce qui y renvoie ; l’atelier ouvert, l’entrée lue seule', () => {
    const [epingler, detacher] = (['epingler', 'detacher'] as const).map((g) => bouton(g, g, geste({ geste: g })));
    const enTete = (p: HTMLElement) => ['epingler', 'detacher'].filter((g) => [...p.querySelectorAll('header [data-jeu]')].some((b) => JSON.stringify(jeuDuClic(b)) === JSON.stringify(geste({ geste: g }))));
    const lus = (p: HTMLElement) => textes(p, '.gs-lue > .gs-panneau h2');
    expect([enTete(monter({ ...ZONES, 'compendium.gestes': [epingler] })), enTete(monter({ ...ZONES, 'compendium.gestes': [detacher] }))], 'l’entrée lue est l’épinglée : elle se détache en tête').toEqual([['epingler'], ['detacher']]);
    const deux = { ...ZONES, 'compendium.gestes': [epingler, detacher], 'compendium.epinglee': [entite('tete', 'Obstiné', [ligne('genre', 'Talent'), fait('meta/0', faitDit('codex.fiche.max', '1'))])] };
    const page = monter(deux);
    expect([lus(page), enTete(page), jeuDuClic(page.querySelector('.gs-lue footer [data-jeu]')), page.querySelector('.gs-qui-y-renvoie')]).toEqual([['Obstiné', 'Négociateur'], ['epingler'], geste({ geste: 'detacher' }), null]);
    const sansLue = monter({ ...deux, 'compendium.gestes': [detacher], 'compendium.fiche': [] });
    expect([lus(sansLue), sansLue.querySelector('.gs-lue')!.textContent!.includes('Choisissez une entrée de la liste.')]).toEqual([['Obstiné'], true]);
    expect(lus(monter({ ...deux, 'compendium.atelier': [ligne('titre', 'Atelier : Talents')] }))).toEqual(['Négociateur']);
  });

  it('en tête : la famille et la catégorie, la recherche écrite, « Précédent » fermé de sa raison, l’Index, « Fermer »', () => {
    const tete = monter().querySelector('header')!;
    expect(tete.querySelector('p')!.textContent).toBe('Compétences › Talents');
    const ailleurs = { ...ZONES, 'compendium.liste': [{ ...ZONES['compendium.liste'][0], famille: 'Savoirs' }] };
    expect(monter(ailleurs).querySelector('header p')!.textContent, 'la famille de la catégorie, quelle que soit celle ouverte à l’Index').toBe('Savoirs › Talents');
    const page = monter(), geste = (id: string) => page.querySelector<HTMLElement>(`header [data-id="${id}"]`)!;
    expect([ferme(geste('precedent')), geste('precedent').dataset.bulle, ferme(geste('suivant'))]).toEqual([true, 'Aucune entrée avant', false]);
    expect(jeuDuClic(geste('suivant'))).toEqual({ compendium: { geste: 'suivant' } });
    expect(jeuDuClic(geste('fermer'))).toEqual({ compendium: null });
    expect(page.querySelector('header [data-a="index"]')!.getAttribute('aria-pressed')).toBe('false');
    expect(appelDuFormulaire(page.querySelector<HTMLElement>('header form[data-a="ecrit"]')!)).toEqual({ type: 'recherche', args: ['march'] });
  });

  it('la liste : son nom et son compte, chaque entrée son geste et son livre, la montrée tenue, le rail aux initiales triées', () => {
    const liste = monter().querySelector('.gs-au-sommaire')!, rangees = [...liste.querySelectorAll<HTMLElement>('[data-initiale]')];
    expect([liste.querySelector('h2')!.textContent, liste.textContent!.includes('3 entrées')]).toEqual(['Talents', true]);
    expect(rangees.map((r) => [r.textContent, tenue(r), r.dataset.initiale])).toEqual([['Âme pureVDM', false, 'A'], ['NégociateurLDB', true, 'N'], ['ObstinéLDB', false, 'O']]);
    expect(jeuDuClic(rangees[2])).toEqual(geste({ geste: 'montrer', id: 'obstine' }));
    expect([...liste.querySelectorAll<HTMLElement>('.gs-rail button')].map((b) => [b.textContent, tenue(b), b.dataset.k])).toEqual([['A', false, 'A'], ['N', true, 'N'], ['O', false, 'O']]);
  });

  it('une liste dans l’ordre imprimé (une table au dé, une échelle) n’a pas de rail de lettres', () => {
    const liste = monter({ ...ZONES, 'compendium.liste': [choix('entrees', 'Critiques', [entree('coupure', 'Coupure mineure', 'LDB'), entree('choc', 'Choc au bras', 'LDB', true)], 'liste')] });
    expect([liste.querySelectorAll('.gs-au-sommaire [data-initiale]').length, liste.querySelector('.gs-rail')]).toEqual([2, null]);
  });

  it('une facette : la valeur tenue d’abord, le reste derrière son nombre ; dépliée, toutes dans l’ordre de l’hôte', () => {
    const livres = ['LDB', 'VDM', 'AA', 'MDG', 'ACE', 'ZI', 'NDS', 'HCVM'];
    const zones = { ...ZONES, 'compendium.recherche': [choix('facette/book', 'Livre', livres.map((l) => compte(bouton(l, l, geste({ geste: 'facette', cle: 'book', valeur: l }), l === 'NDS'), '1')), 'liste')] };
    const puces = (p: HTMLElement) => [...p.querySelectorAll<HTMLElement>('.gs-facette button')];
    const pliee = puces(monter(zones)), plier = pliee[pliee.length - 1], montrees = pliee.length - 1;
    expect([pliee[0].textContent, tenue(pliee[0]), plier.textContent, plier.dataset.a, plier.dataset.k]).toEqual(['NDS 1', true, `+${livres.length - montrees}`, 'facettes', 'facette/book']);
    expect(jeuDuClic(pliee[1])).toEqual(geste({ geste: 'facette', cle: 'book', valeur: 'LDB' }));
    const depliee = puces(monter(zones, { deplie: 'facette/book' }));
    expect(depliee.slice(0, -1).map((b) => b.textContent)).toEqual(livres.map((l) => `${l} 1`));
    expect(depliee[depliee.length - 1].dataset.a).toBe('facettes');
  });

  it('l’entrée lue : son nom, son genre, sa source ; ses faits, un fait lié en renvoi ; ses sections ; sa prose, ses liens suivis', () => {
    const lue = monter().querySelector<HTMLElement>('.gs-lue')!;
    expect(lue.querySelector('h2')!.textContent).toBe('Négociateur');
    expect([textes(lue, '.gs-regardee > p'), textes(lue, '.gs-source')]).toEqual([['Talent'], ['LDB p. 142']]);
    expect([textes(lue, '.gs-choses b'), textes(lue, '.gs-choses em')]).toEqual([['Max', 'Test'], ['Bonus de Sociabilité', 'Marchandage']]);
    expect(jeuDuClic(lue.querySelector('.gs-choses button'))).toEqual(geste({ geste: 'suivre', categorie: 'skills', id: 'meta/1' }));
    expect(textes(lue, 'h3')).toContain('Notes');
    expect(lue.textContent).toContain('Une note <b>.');
    const paragraphes = [...lue.querySelectorAll('p')].filter((x) => x.textContent!.includes('Marchandage'));
    expect(paragraphes.map((x) => x.textContent)).toEqual(['Quand vous utilisez la Compétence Marchandage, vous réduisez le prix.', 'Remarque: le Marchandage a ses limites.']);
    expect(paragraphes[1].querySelector('b')!.textContent).toBe('Remarque:');
    expect(paragraphes.flatMap((x) => [...x.querySelectorAll('.gs-renvoi')]).map((l) => [l.textContent, jeuDuClic(l)])).toEqual([['Marchandage', geste({ geste: 'suivre', categorie: 'skills', id: 'lien/0' })]]);
  });

  it('les renvois : un onglet compté par groupe, le premier ouvert, ou celui que l’hôte tient ; chaque nom suit son entrée, sa note au bout', () => {
    const colonne = (t?: TenueDuCompendium) => monter(ZONES, t).querySelector<HTMLElement>('.gs-qui-y-renvoie')!;
    const onglets = (p: HTMLElement) => [...p.querySelectorAll<HTMLElement>('[data-a="renvois"]')].map((b) => [b.textContent, tenue(b), b.dataset.k]);
    const noms = (p: HTMLElement) => [...p.querySelectorAll<HTMLElement>('[data-jeu]')].map((l) => [l.textContent, jeuDuClic(l)]);
    const premier = colonne();
    expect(onglets(premier)).toEqual([['Carrières 2', true, 'renvoi/careers'], ['Créatures 1', false, 'renvoi/creatures']]);
    expect(noms(premier).map(([n]) => n)).toEqual(['ColporteurN2', 'Capitaine Cavalier LégerN4 · AA']);
    expect(premier.querySelector('p')!.textContent).toBe('par rang');
    const tenu = colonne({ onglet: 'renvoi/creatures' });
    expect(onglets(tenu).map((o) => o[1])).toEqual([false, true]);
    expect(noms(tenu)).toEqual([['Marchand', geste({ geste: 'suivre', categorie: 'creatures', id: 'creatures/marchand' })]]);
  });

  it('sans entrée montrée, la page dit quoi faire ; le refus du dernier geste s’y lit', () => {
    const page = monter({ ...ZONES, 'compendium.fiche': [], 'compendium.etat': [ligne('refus', 'Entrée inconnue', 'alerte')] });
    expect([page.querySelector('.gs-lue h2'), page.querySelector('.gs-lue')!.textContent!.trim()]).toEqual([null, 'Choisissez une entrée de la liste.']);
    expect(page.textContent).toContain('Entrée inconnue');
  });

  it('l’Index : ses totaux, son filtre écrit ; chaque famille son geste et son compte, l’ouverte tenue ; ses catégories comptées, ses sous-groupes en intertitres', () => {
    const page = monter(ZONES, { index: true });
    expect(page.textContent).toContain(`66 catégories · ${(4774).toLocaleString('fr')} entrées`);
    expect([...page.querySelectorAll<HTMLElement>('form[data-a="ecrit"]')].map(appelDuFormulaire)).toEqual([{ type: 'recherche', args: ['march'] }, { type: 'index', args: ['tab'] }]);
    const [familles, categories] = [...page.querySelectorAll<HTMLElement>('.gs-panneau')].map((p) => [...p.querySelectorAll<HTMLElement>('[data-jeu]')]);
    expect(familles.map((l) => [l.textContent, tenue(l)])).toEqual([['Compétences3', true], ['Tables63', false]]);
    expect(jeuDuClic(familles[1])).toEqual(geste({ geste: 'famille', famille: 'tables' }));
    expect(categories.map((l) => [l.textContent, tenue(l)])).toEqual([['Compétences48', false], ['Talents187', true], ['Axes de forces9', false]]);
    expect(textes(page, 'h3')).toEqual(['Axes']);
    expect(jeuDuClic(categories[0])).toEqual(geste({ geste: 'categorie', categorie: 'skills' }));
  });

  it('une recherche : ses résultats par catégorie à la place de la liste, chacun son livre et son geste ; l’en-tête dit leur compte', () => {
    const resultats = [
      choix('resultats/skills', 'Compétences', [compte(bouton('marchandage', 'Marchandage', geste({ geste: 'suivre', categorie: 'skills', id: 'marchandage' })), 'LDB')], 'liste'),
      choix('resultats/creatures', 'Créatures', [compte(bouton('marchand', 'Marchand', geste({ geste: 'suivre', categorie: 'creatures', id: 'marchand' })), 'HCVM')], 'liste'),
    ];
    const page = monter({ ...ZONES, 'compendium.liste': resultats, 'compendium.fiche': [] }), liste = page.querySelector('.gs-au-sommaire')!;
    expect([liste.querySelector('h2')!.textContent, ...textes(liste, 'h3'), ...textes(liste, '[data-initiale]')]).toEqual(['Résultats', 'Compétences 1', 'Créatures 1', 'MarchandageLDB', 'MarchandHCVM']);
    expect(jeuDuClic(liste.querySelectorAll('[data-initiale]')[1])).toEqual(geste({ geste: 'suivre', categorie: 'creatures', id: 'marchand' }));
    expect(page.querySelector('header p')!.textContent).toBe('2 résultats dans 2 catégories');
  });
});

describe('l’atelier du Compendium', () => {
  const saisir = (id: string, libelle: string, valeur: string, type: 'saisieTexte' | 'saisieMultiligne' = 'saisieTexte'): Formulaire => ({
    type: 'formulaire', id, libelle: 'Écrire', verbe: 'valeur', focus: false, refus: null,
    champs: [{ type: 'fixe', id: 'chemin', nom: 'chemin', optionnel: false, valeur: [id] }, { type, id: 'valeur', ton: 'neutre', nom: 'valeur', optionnel: true, libelle, valeur }],
  });
  const OUVERT = {
    ...ZONES,
    'compendium.atelier': [
      ligne('titre', 'Atelier : Talents'), saisir('label', 'Nom', 'Négociateur'), saisir('test', 'Test associé', 'Marchandage'), saisir('desc', 'Description', 'Un marché.', 'saisieMultiligne'), saisir('page', 'Page', '142'),
      bouton('valeur/specs/ajouter', 'Ajouter : Spécialisations', geste({ geste: 'valeur' })), saisir('identifier', 'Identifiant', 'negociateur'),
      bouton('abandonner', 'Abandonner', geste({ geste: 'abandonner' })), bouton('enregistrer', 'Enregistrer', geste({ geste: 'enregistrer' })), bouton('supprimer', 'Supprimer', geste({ geste: 'supprimer' }), false, 'Des carrières la désignent'),
    ],
  } satisfies Partial<ZonesDeLEcran>;

  it('fermé : « Atelier » ouvre l’entrée lue ; sans atelier offert, le geste manque', () => {
    const atelier = (p: HTMLElement) => p.querySelector<HTMLElement>('header [data-id="modifier"]');
    const page = monter({ ...ZONES, 'compendium.atelier': [bouton('modifier', 'Modifier', geste({ geste: 'modifier' }))] });
    expect([atelier(page)!.textContent!.includes('Atelier'), jeuDuClic(atelier(page))]).toEqual([true, geste({ geste: 'modifier' })]);
    expect(atelier(monter())).toBeNull();
  });

  it('ouvert : l’identifiant après le premier champ, le long à toute la largeur ; ce que l’entrée ne porte pas s’ajoute', () => {
    const lue = monter(OUVERT).querySelector<HTMLElement>('.gs-lue')!;
    expect(lue.textContent).toContain('Atelier · LDB p. 142');
    expect([...lue.querySelectorAll<HTMLElement>('.gs-formulaire > form')].map((f) => [f.dataset.id, f.matches('.long')])).toEqual([['label', false], ['identifier', false], ['test', false], ['desc', true], ['page', false]]);
    const nomme = lue.querySelector<HTMLElement>('form[data-id="label"]')!;
    expect([nomme.dataset.a, appelDuFormulaire(nomme)]).toEqual(['ecrit', { type: 'valeur', args: [['label'], 'Négociateur'] }]);
    expect(jeuDuClic([...lue.querySelectorAll('[data-jeu]')].find((b) => b.textContent!.includes('Spécialisations'))!)).toEqual(geste({ geste: 'valeur' }));
  });

  it('ses gestes au pied : « Enregistrer » en grand, « Supprimer » fermé de sa raison, dite aussi au-dessus de ce qui désigne l’entrée', () => {
    const page = monter(OUVERT), b = (id: string) => page.querySelector<HTMLElement>(`.gs-lue [data-id="${id}"]`)!;
    expect([b('enregistrer').matches('.gs-appel'), ferme(b('abandonner')), ferme(b('supprimer')), b('supprimer').dataset.bulle]).toEqual([true, false, true, 'Des carrières la désignent']);
    expect(page.querySelector('.gs-qui-y-renvoie p')!.textContent).toContain('« Supprimer »');
  });
});

describe('la prose et ses renvois', () => {
  it('chaque lien à sa place dans l’ordre du texte, échappé ; le texte sans lien reste tel quel', () => {
    const p = document.createElement('div');
    p.innerHTML = proseARenvois('Le Charme puis le Charme & <la Ruse>.', [{ texte: 'Charme', attrs: 'data-k="1"' }, { texte: 'Charme', attrs: 'data-k="2"' }, { texte: 'absent', attrs: '' }]);
    expect(p.textContent).toBe('Le Charme puis le Charme & <la Ruse>.');
    expect([...p.querySelectorAll<HTMLElement>('.gs-renvoi')].map((l) => [l.textContent, l.dataset.k])).toEqual([['Charme', '1'], ['Charme', '2']]);
  });
});
