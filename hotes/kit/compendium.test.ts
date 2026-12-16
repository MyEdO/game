// @vitest-environment jsdom
// MyEdO/game#7066
import { describe, expect, it } from 'vitest';
import { bouton, choix, entite, ligne, puce, type Formulaire, type Jeu } from '../../src/hote/elements';
import type { ZonesDeLEcran } from '../../src/hote/ecran';
import { CADRES } from './ecran';
import { appelDuFormulaire, jeuDuClic, type DessinsDeLHote } from './elements';
import { monterLeGabarit } from './gabarits';
import { compendium, proseARenvois } from './compendium';

const DESSINS: DessinsDeLHote = { icone: () => ({ trace: '<path/>' }), portrait: () => '', fond: () => '', paysage: () => '', motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 } };
const geste = (g: object) => ({ compendium: g }) as Jeu;
const suivre = (id: string, libelle: string, categorie: string) => bouton(id, libelle, geste({ geste: 'suivre', categorie, id }));
const RECHERCHE: Formulaire = {
  type: 'formulaire', id: 'recherche', libelle: 'Rechercher', verbe: 'recherche', focus: false, refus: null,
  champs: [{ type: 'saisieTexte', id: 'terme', ton: 'neutre', nom: 'terme', optionnel: true, libelle: 'Rechercher', valeur: 'march' }],
};
const CARRIERES = [suivre('careers/colporteur', 'Colporteur (N2)', 'careers'), suivre('careers/negociant', 'Négociant (N1)', 'careers')];
const ZONES = {
  'compendium.gestes': [bouton('fermer', 'Fermer', { compendium: null })],
  'compendium.familles': [choix('familles', 'Familles', [bouton('competences', 'Compétences', geste({ geste: 'famille', famille: 'competences' }), true), bouton('tables', 'Tables', geste({ geste: 'famille', famille: 'tables' }))])],
  'compendium.categories': [
    choix('categories', 'Catégories', [bouton('skills', 'Compétences', geste({ geste: 'categorie', categorie: 'skills' })), bouton('talents', 'Talents', geste({ geste: 'categorie', categorie: 'talents' }), true)], 'liste'),
    choix('groupe/axes', 'Axes', [bouton('axes', 'Axes de forces', geste({ geste: 'categorie', categorie: 'axes' }))], 'liste'),
  ],
  'compendium.recherche': [RECHERCHE, choix('facette/book', 'Livre', ['AA', 'LDB', 'VDM'].map((l) => bouton(l, `${l} (1)`, geste({ geste: 'facette', cle: 'book', valeur: l }), l === 'VDM')), 'liste')],
  'compendium.liste': [choix('entrees', 'Talents', [bouton('obstine', 'Obstiné', geste({ geste: 'montrer', id: 'obstine' })), bouton('negociateur', 'Négociateur', geste({ geste: 'montrer', id: 'negociateur' }), true), bouton('ame-pure', 'Âme pure', geste({ geste: 'montrer', id: 'ame-pure' }))], 'liste')],
  'compendium.fiche': [
    entite('tete', 'Négociateur', [puce('meta/0', 'Max', 'Bonus de Sociabilité'), suivre('meta/1', 'Test : Marchandage', 'skills'), ligne('source', 'LDB p. 142')]),
    entite('section/0/0', 'Carrières', CARRIERES),
    entite('section/1/0', 'Notes', [ligne('1/0/0', 'Une note <b>.')]),
    entite('prose', 'Description', [ligne('texte', 'Quand vous utilisez la Compétence Marchandage, vous réduisez le prix.\n\n**Remarque:** le Marchandage a ses limites.'), suivre('lien/0', 'Marchandage', 'skills')]),
    entite('renvoi/careers', 'Carrières', CARRIERES),
    entite('renvoi/creatures', 'Créatures', [suivre('creatures/marchand', 'Marchand', 'creatures')]),
  ],
  'compendium.etat': [],
} satisfies Partial<ZonesDeLEcran>;

const monter = (z: Partial<ZonesDeLEcran> = ZONES, o: Parameters<typeof monterLeGabarit<'compendium'>>[3] = {}) => {
  document.body.innerHTML = monterLeGabarit('compendium', z as never, DESSINS, o);
  return document.body;
};
const piece = (p: HTMLElement, role: keyof typeof CADRES) => p.querySelector<HTMLElement>(`[data-piece="${role}"]`)!;
const textes = (p: ParentNode, s: string) => [...p.querySelectorAll(s)].map((e) => e.textContent);

describe('le gabarit du Compendium', () => {
  it('pose la barre, la liste et la fiche à leurs rects de la scène ; l’Index seulement ouvert, ou faute de catégorie consultée', () => {
    const p = monter();
    expect((['barre-du-compendium', 'liste-du-compendium', 'fiche-du-compendium'] as const).map((r) => piece(p, r).dataset.rect)).toEqual(['16 8 1248 44', '16 60 300 644', '328 60 936 644']);
    expect(piece(p, 'index-du-compendium')).toBeNull();
    expect(piece(monter(ZONES, { index: true }), 'index-du-compendium').dataset.rect).toBe('16 60 1248 644');
    expect(piece(monter({ ...ZONES, 'compendium.liste': [], 'compendium.fiche': [], 'compendium.recherche': [] }), 'index-du-compendium')).not.toBeNull();
  });

  it('la barre : le fil de la famille, de la catégorie et de l’entrée, ses liens ouvrant l’Index ; la recherche écrite ; « Fermer » en croix', () => {
    const barre = piece(monter(), 'barre-du-compendium');
    expect(barre.querySelector('.fil')!.textContent).toBe('Compétences › Talents › Négociateur');
    expect(textes(barre, '.fil [data-a="index"]')).toEqual(['Compétences', 'Talents']);
    const form = barre.querySelector<HTMLElement>('form[data-a="ecrit"]')!;
    expect(appelDuFormulaire(form)).toEqual({ type: 'recherche', args: ['march'] });
    expect(form.querySelector('input')!.placeholder).toBe('Rechercher…');
    expect(jeuDuClic(barre.querySelector('.croix button'))).toEqual({ compendium: null });
  });

  it('la liste : sa tête comptée qui ouvre l’Index, chaque entrée son geste, la montrée choisie, le rail aux initiales triées, la lue dorée', () => {
    const liste = piece(monter(), 'liste-du-compendium');
    expect(liste.querySelector('.tete-de-liste')!.textContent).toBe('Talents3');
    expect(liste.querySelector<HTMLElement>('.tete-de-liste')!.dataset.a).toBe('index');
    const rangees = [...liste.querySelectorAll<HTMLElement>('.corps-de-liste .ligne-de-liste')];
    expect(rangees.map((r) => [r.textContent, r.classList.contains('choisie'), r.dataset.initiale])).toEqual([['Obstiné', false, 'O'], ['Négociateur', true, 'N'], ['Âme pure', false, 'A']]);
    expect(jeuDuClic(rangees[0])).toEqual(geste({ geste: 'montrer', id: 'obstine' }));
    expect([...liste.querySelectorAll<HTMLElement>('.rail b')].map((b) => [b.textContent, b.classList.contains('la'), b.dataset.k])).toEqual([['A', false, 'A'], ['N', true, 'N'], ['O', false, 'O']]);
  });

  it('une facette : la valeur tenue d’abord, dorée, deux valeurs montrées et le reste derrière son nombre ; dépliée, toutes', () => {
    const facettes = (p: HTMLElement) => [...piece(p, 'liste-du-compendium').querySelectorAll<HTMLElement>('.livres .etiquette')];
    const pliee = facettes(monter());
    expect(pliee.map((e) => [e.textContent, e.classList.contains('or'), e.dataset.a ?? null])).toEqual([['VDM (1)', true, null], ['AA (1)', false, null], ['+1', false, 'facettes']]);
    expect(pliee[2].dataset.k).toBe('facette/book');
    expect(jeuDuClic(pliee[1])).toEqual(geste({ geste: 'facette', cle: 'book', valeur: 'AA' }));
    expect(facettes(monter(ZONES, { deplie: 'facette/book' })).map((e) => e.textContent)).toEqual(['AA (1)', 'LDB (1)', 'VDM (1)', 'moins']);
  });

  it('la fiche : son nom, son genre, sa source ; ses faits en puces, un fait lié en renvoi ; sa prose, ses liens suivis ; une section qui redit un groupe de renvois ne se pose pas', () => {
    const fiche = piece(monter(), 'fiche-du-compendium');
    expect([fiche.querySelector('.tete .titre')!.textContent, fiche.querySelector('.tete .sous-titre')!.textContent, fiche.querySelector('.tete .source')!.textContent]).toEqual(['Négociateur', 'Talents', 'LDB p. 142']);
    expect(textes(fiche, '.gauche .puce')).toEqual(['MaxBonus de Sociabilité', 'Test : Marchandage']);
    expect(jeuDuClic(fiche.querySelector('.gauche .puce .renvoi-du-codex'))).toEqual(geste({ geste: 'suivre', categorie: 'skills', id: 'meta/1' }));
    expect(textes(fiche, '.gauche .rub')).toEqual(['Notes']);
    expect(fiche.querySelector('.gauche')!.textContent).toContain('Une note <b>.');
    const paragraphes = [...fiche.querySelectorAll('.gauche p[data-texte^="description"]')];
    expect(paragraphes.map((x) => x.textContent)).toEqual(['Quand vous utilisez la Compétence Marchandage, vous réduisez le prix.', 'Remarque: le Marchandage a ses limites.']);
    expect(paragraphes[1].querySelector('b')!.textContent).toBe('Remarque:');
    expect([...fiche.querySelectorAll('.gauche p .renvoi-du-codex')].map((l) => [l.textContent, jeuDuClic(l)])).toEqual([['Marchandage', geste({ geste: 'suivre', categorie: 'skills', id: 'lien/0' })]]);
  });

  it('les renvois : un onglet compté par groupe, le premier ouvert, ou celui que l’hôte tient ; chaque nom suit son entrée', () => {
    const onglets = (p: HTMLElement) => [...piece(p, 'fiche-du-compendium').querySelectorAll<HTMLElement>('.onglets-comptes b')].map((b) => [b.textContent, b.classList.contains('la'), b.dataset.k]);
    const p = monter();
    expect(onglets(p)).toEqual([['Carrières2', true, 'renvoi/careers'], ['Créatures1', false, 'renvoi/creatures']]);
    expect(textes(piece(p, 'fiche-du-compendium'), '.renvois .noms .ligne-de-liste')).toEqual(['Colporteur (N2)', 'Négociant (N1)']);
    const tenu = monter(ZONES, { onglet: 'renvoi/creatures' });
    expect(onglets(tenu).map((o) => o[1])).toEqual([false, true]);
    expect(jeuDuClic(piece(tenu, 'fiche-du-compendium').querySelector('.renvois .noms .renvoi-du-codex'))).toEqual(geste({ geste: 'suivre', categorie: 'creatures', id: 'creatures/marchand' }));
  });

  it('sans entrée montrée, la fiche dit quoi faire ; le refus du dernier geste s’y lit', () => {
    const fiche = piece(monter({ ...ZONES, 'compendium.fiche': [], 'compendium.etat': [ligne('refus', 'Entrée inconnue', 'alerte')] }), 'fiche-du-compendium');
    expect(fiche.querySelector('.tete')).toBeNull();
    expect(textes(fiche, '.glose')).toEqual(['Entrée inconnue', 'Choisir une entrée de la liste.']);
  });

  it('l’Index : chaque famille son geste, l’ouverte choisie ; les catégories de l’ouverte, ses sous-groupes en intertitres, la consultée tenue', () => {
    const index = piece(monter(ZONES, { index: true }), 'index-du-compendium');
    expect([...index.querySelectorAll<HTMLElement>('.familles .ligne-de-liste')].map((l) => [l.textContent, l.classList.contains('choisie')])).toEqual([['Compétences', true], ['Tables', false]]);
    expect(jeuDuClic(index.querySelector('.familles .ligne-de-liste:last-child'))).toEqual(geste({ geste: 'famille', famille: 'tables' }));
    expect([...index.querySelectorAll<HTMLElement>('.categories > *')].map((l) => [l.textContent, l.getAttribute('aria-pressed')])).toEqual([['Compétences', 'false'], ['Talents', 'true'], ['Axes', null], ['Axes de forces', 'false']]);
    expect(jeuDuClic(index.querySelector('.categories .ligne-d-index'))).toEqual(geste({ geste: 'categorie', categorie: 'skills' }));
  });
});

describe('les pièces du Compendium', () => {
  it('la prose rend chaque lien à sa place dans l’ordre du texte, échappé, et laisse le texte sans lien tel quel', () => {
    const p = document.createElement('div');
    p.innerHTML = proseARenvois('Le Charme puis le Charme & <la Ruse>.', [{ texte: 'Charme', attrs: 'data-k="1"' }, { texte: 'Charme', attrs: 'data-k="2"' }, { texte: 'absent' }]);
    expect(p.textContent).toBe('Le Charme puis le Charme & <la Ruse>.');
    expect([...p.querySelectorAll<HTMLElement>('.renvoi-du-codex')].map((l) => [l.textContent, l.dataset.k])).toEqual([['Charme', '1'], ['Charme', '2']]);
  });

  it('la liste d’une recherche groupe ses résultats par catégorie, chacune son compte ; l’Index compte ses familles et ses catégories', () => {
    const p = document.createElement('div');
    p.innerHTML = compendium({
      barre: { livre: { trace: '<path/>' }, titre: 'Compendium', fil: '2 résultats' },
      liste: { titre: 'Résultats', compte: 2, groupes: [{ nom: 'Carrières', rangees: [{ nom: 'Marchand', livre: 'LDB' }] }, { nom: 'Créatures', rangees: [{ nom: 'Marchand', livre: 'HCVM', choisie: true }] }] },
      fiche: { gauche: '' },
      index: { titre: 'Index', resume: '7 familles', familles: [{ nom: 'Tables', compte: 63, choisie: true }], categories: [{ nom: 'Oups !', compte: 8 }] },
    });
    expect(textes(p, '#liste-du-compendium .groupe')).toEqual(['Carrières1', 'Créatures1']);
    expect(textes(p, '#liste-du-compendium .ligne-de-liste')).toEqual(['MarchandLDB', 'MarchandHCVM']);
    expect([p.querySelector('#index-du-compendium .familles')!.textContent, p.querySelector('#index-du-compendium .categories')!.textContent]).toEqual(['Tables63', 'Oups !8']);
  });
});
