// @vitest-environment jsdom
// MyEdO/game#7066
import { describe, expect, it } from 'vitest';
import { bouton, choix, entite, ligne, puce, type Formulaire, type Jeu } from '../../src/hote/elements';
import type { ZonesDeLEcran } from '../../src/hote/ecran/zones';
import { CADRES } from './ecran';
import { appelDuFormulaire, jeuDuClic, type DessinsDeLHote } from './elements';
import { monterLeGabarit } from './gabarits';
import { compendium, proseARenvois } from './compendium';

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
    entite('tete', 'Négociateur', [ligne('genre', 'Talent'), puce('meta/0', 'Max', 'Bonus de Sociabilité'), { ...suivre('meta/1', 'Test : Marchandage', 'skills'), couple: { rubrique: 'Test', valeur: 'Marchandage' } }, ligne('source', 'LDB p. 142')]),
    entite('section/1/0', 'Notes', [ligne('1/0/0', 'Une note <b>.')]),
    entite('prose', 'Description', [ligne('texte', 'Quand vous utilisez la Compétence Marchandage, vous réduisez le prix.\n\n**Remarque:** le Marchandage a ses limites.'), suivre('lien/0', 'Marchandage', 'skills')]),
    entite('renvoi/careers', 'Carrières', [ligne('note', 'par rang'), ...CARRIERES]),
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
  it('pose la barre, la liste et la fiche à leurs rects de la scène ; l’Index seulement ouvert, ou faute de catégorie consultée et de refus à dire', () => {
    const p = monter();
    expect((['barre-du-compendium', 'liste-du-compendium', 'fiche-du-compendium'] as const).map((r) => piece(p, r).dataset.rect)).toEqual(['16 8 1248 44', '16 60 300 644', '328 60 936 644']);
    expect((['barre-du-compendium', 'liste-du-compendium', 'fiche-du-compendium'] as const).map((r) => piece(p, r).dataset.etire), 'une vue plus haute que la scène agrandit la liste et la fiche').toEqual([undefined, 'hauteur', 'hauteur']);
    expect(piece(p, 'index-du-compendium')).toBeNull();
    expect(piece(monter(ZONES, { index: true }), 'index-du-compendium').dataset.rect).toBe('16 60 1248 644');
    expect(piece(monter({ ...ZONES, 'compendium.liste': [], 'compendium.fiche': [], 'compendium.recherche': [] }), 'index-du-compendium')).not.toBeNull();
    const refusee = monter({ ...ZONES, 'compendium.liste': [], 'compendium.fiche': [], 'compendium.recherche': [], 'compendium.etat': [ligne('refus', 'Hors de l’édition', 'alerte')] });
    expect([piece(refusee, 'index-du-compendium'), textes(piece(refusee, 'fiche-du-compendium'), '.glose')]).toEqual([null, ['Hors de l’édition']]);
  });

  it('la barre : « Précédent » et « Suivant » en ronds, fermés refusés ; le fil de la famille, de la catégorie et de l’entrée, ses liens ouvrant l’Index ; la recherche écrite ; « Fermer » en croix', () => {
    const barre = piece(monter(), 'barre-du-compendium');
    const pas = [...barre.querySelectorAll<HTMLButtonElement>('.bouton-rond')].filter((b) => !b.closest('.croix'));
    expect(pas.map((b) => [b.getAttribute('aria-label'), b.disabled])).toEqual([['Précédent', true], ['Suivant', false]]);
    expect(jeuDuClic(pas[1])).toEqual(geste({ geste: 'suivant' }));
    expect(barre.querySelector('.fil')!.textContent).toBe('Compétences › Talents › Négociateur');
    expect(textes(barre, '.fil [data-a="index"]')).toEqual(['Compétences', 'Talents']);
    const ailleurs = { ...ZONES, 'compendium.liste': [{ ...ZONES['compendium.liste'][0], famille: 'Savoirs' }] };
    expect(piece(monter(ailleurs), 'barre-du-compendium').querySelector('.fil')!.textContent, 'la famille de la catégorie, quelle que soit celle ouverte à l’Index').toBe('Savoirs › Talents › Négociateur');
    const form = barre.querySelector<HTMLElement>('form[data-a="ecrit"]')!;
    expect(appelDuFormulaire(form)).toEqual({ type: 'recherche', args: ['march'] });
    expect(form.querySelector('input')!.placeholder).toBe('Rechercher…');
    expect(jeuDuClic(barre.querySelector('.croix button'))).toEqual({ compendium: null });
  });

  it('la liste : sa tête comptée qui ouvre l’Index, chaque entrée son geste et son livre, la montrée choisie, le rail aux initiales triées, la lue dorée', () => {
    const liste = piece(monter(), 'liste-du-compendium');
    expect(liste.querySelector('.tete-de-liste')!.textContent).toBe('Talents3');
    expect(liste.querySelector<HTMLElement>('.tete-de-liste')!.dataset.a).toBe('index');
    const rangees = [...liste.querySelectorAll<HTMLElement>('.corps-de-liste .ligne-de-liste')];
    expect(rangees.map((r) => [r.textContent, r.classList.contains('choisie'), r.dataset.initiale])).toEqual([['Âme pureVDM', false, 'A'], ['NégociateurLDB', true, 'N'], ['ObstinéLDB', false, 'O']]);
    expect(jeuDuClic(rangees[2])).toEqual(geste({ geste: 'montrer', id: 'obstine' }));
    expect([...liste.querySelectorAll<HTMLElement>('.rail b')].map((b) => [b.textContent, b.classList.contains('la'), b.dataset.k])).toEqual([['A', false, 'A'], ['N', true, 'N'], ['O', false, 'O']]);
  });

  it('une liste dans l’ordre imprimé (une table au dé, une échelle) n’a pas de rail de lettres', () => {
    const imprimee = { ...ZONES, 'compendium.liste': [choix('entrees', 'Critiques', [entree('coupure', 'Coupure mineure', 'LDB'), entree('choc', 'Choc au bras', 'LDB', true)], 'liste')] };
    const liste = piece(monter(imprimee), 'liste-du-compendium');
    expect(liste.querySelectorAll('.corps-de-liste .ligne-de-liste')).toHaveLength(2);
    expect(liste.querySelector('.rail')).toBeNull();
  });

  it('une facette : chaque valeur et son compte, la tenue d’abord, dorée, deux valeurs montrées et le reste derrière son nombre ; dépliée, toutes, dans l’ordre de l’hôte', () => {
    const facettes = (p: HTMLElement) => [...piece(p, 'liste-du-compendium').querySelectorAll<HTMLElement>('.livres .etiquette')];
    const pliee = facettes(monter());
    expect(pliee.map((e) => [e.textContent, e.classList.contains('or'), e.dataset.a ?? null])).toEqual([['VDM8', true, null], ['LDB168', false, null], ['+1', false, 'facettes']]);
    expect(pliee[2].dataset.k).toBe('facette/book');
    expect(jeuDuClic(pliee[1])).toEqual(geste({ geste: 'facette', cle: 'book', valeur: 'LDB' }));
    expect(facettes(monter(ZONES, { deplie: 'facette/book' })).map((e) => e.textContent)).toEqual(['LDB168', 'VDM8', 'AA1', 'moins']);
  });

  it('la fiche : son nom, son genre, sa source ; ses faits en puces, un fait lié en renvoi ; ses sections ; sa prose, ses liens suivis', () => {
    const fiche = piece(monter(), 'fiche-du-compendium');
    expect([fiche.querySelector('.tete .titre')!.textContent, fiche.querySelector('.tete .sous-titre')!.textContent, fiche.querySelector('.tete .source')!.textContent]).toEqual(['Négociateur', 'Talent', 'LDB p. 142']);
    expect(textes(fiche, '.gauche .puce')).toEqual(['MaxBonus de Sociabilité', 'TestMarchandage']);
    expect(fiche.querySelector('.gauche .puce .renvoi-du-codex')!.textContent).toBe('Marchandage');
    expect(jeuDuClic(fiche.querySelector('.gauche .puce .renvoi-du-codex'))).toEqual(geste({ geste: 'suivre', categorie: 'skills', id: 'meta/1' }));
    expect(textes(fiche, '.gauche .rub')).toEqual(['Notes']);
    expect(fiche.querySelector('.gauche')!.textContent).toContain('Une note <b>.');
    const paragraphes = [...fiche.querySelectorAll('.gauche p[data-texte^="description"]')];
    expect(paragraphes.map((x) => x.textContent)).toEqual(['Quand vous utilisez la Compétence Marchandage, vous réduisez le prix.', 'Remarque: le Marchandage a ses limites.']);
    expect(paragraphes[1].querySelector('b')!.textContent).toBe('Remarque:');
    expect([...fiche.querySelectorAll('.gauche p .renvoi-du-codex')].map((l) => [l.textContent, jeuDuClic(l)])).toEqual([['Marchandage', geste({ geste: 'suivre', categorie: 'skills', id: 'lien/0' })]]);
  });

  it('les renvois : un onglet compté par groupe, le premier ouvert, ou celui que l’hôte tient, ce que son titre tait en légende ; chaque nom suit son entrée, sa note au bout', () => {
    const onglets = (p: HTMLElement) => [...piece(p, 'fiche-du-compendium').querySelectorAll<HTMLElement>('.onglets-comptes b')].map((b) => [b.textContent, b.classList.contains('la'), b.dataset.k]);
    const p = monter();
    expect(onglets(p)).toEqual([['Carrières2', true, 'renvoi/careers'], ['Créatures1', false, 'renvoi/creatures']]);
    expect(textes(piece(p, 'fiche-du-compendium'), '.renvois .noms .ligne-de-liste')).toEqual(['ColporteurN2', 'Capitaine Cavalier LégerN4 · AA']);
    expect(piece(p, 'fiche-du-compendium').querySelector('.renvois > .rub')!.textContent).toBe('par rang · toutes, la colonne défile');
    const tenu = monter(ZONES, { onglet: 'renvoi/creatures' });
    expect(onglets(tenu).map((o) => o[1])).toEqual([false, true]);
    expect(jeuDuClic(piece(tenu, 'fiche-du-compendium').querySelector('.renvois .noms .renvoi-du-codex'))).toEqual(geste({ geste: 'suivre', categorie: 'creatures', id: 'creatures/marchand' }));
  });

  it('sans entrée montrée, la fiche dit quoi faire ; le refus du dernier geste s’y lit', () => {
    const fiche = piece(monter({ ...ZONES, 'compendium.fiche': [], 'compendium.etat': [ligne('refus', 'Entrée inconnue', 'alerte')] }), 'fiche-du-compendium');
    expect(fiche.querySelector('.tete')).toBeNull();
    expect(textes(fiche, '.glose')).toEqual(['Entrée inconnue', 'Choisir une entrée de la liste.']);
  });

  it('l’Index : ses totaux, son filtre écrit ; chaque famille son geste et son compte, l’ouverte choisie ; les catégories de l’ouverte comptées, ses sous-groupes en intertitres, la consultée tenue', () => {
    const index = piece(monter(ZONES, { index: true }), 'index-du-compendium');
    expect(index.querySelector('.tete-d-index > .rubrique')!.textContent).toBe(`2 familles · 66 catégories · ${(4774).toLocaleString('fr')} entrées`);
    expect(appelDuFormulaire(index.querySelector<HTMLElement>('form[data-a="ecrit"]')!)).toEqual({ type: 'index', args: ['tab'] });
    expect([...index.querySelectorAll<HTMLElement>('.familles .ligne-de-liste')].map((l) => [l.textContent, l.classList.contains('choisie')])).toEqual([['Compétences3', true], ['Tables63', false]]);
    expect(jeuDuClic(index.querySelector('.familles .ligne-de-liste:last-child'))).toEqual(geste({ geste: 'famille', famille: 'tables' }));
    expect([...index.querySelectorAll<HTMLElement>('.categories > *')].map((l) => [l.textContent, l.getAttribute('aria-pressed')])).toEqual([['Compétences48', 'false'], ['Talents187', 'true'], ['Axes', null], ['Axes de forces9', 'false']]);
    expect(jeuDuClic(index.querySelector('.categories .ligne-d-index'))).toEqual(geste({ geste: 'categorie', categorie: 'skills' }));
  });

  it('une recherche : ses résultats par catégorie à la place de la liste, chacun son livre et son geste, sous le filtre de livre ; le fil dit leur compte', () => {
    const resultats = [
      choix('resultats/skills', 'Compétences', [compte(bouton('marchandage', 'Marchandage', geste({ geste: 'suivre', categorie: 'skills', id: 'marchandage' })), 'LDB')], 'liste'),
      choix('resultats/creatures', 'Créatures', [compte(bouton('marchand', 'Marchand', geste({ geste: 'suivre', categorie: 'creatures', id: 'marchand' })), 'HCVM')], 'liste'),
    ];
    const p = monter({ ...ZONES, 'compendium.liste': resultats, 'compendium.fiche': [] });
    const liste = piece(p, 'liste-du-compendium');
    expect([liste.querySelector('.tete-de-liste')!.textContent, ...textes(liste, '.groupe'), ...textes(liste, '.ligne-de-liste')]).toEqual(['Résultats2', 'Compétences1', 'Créatures1', 'MarchandageLDB', 'MarchandHCVM']);
    expect(textes(liste, '.livres .etiquette')).toEqual(['VDM8', 'LDB168', '+1']);
    expect([textes(liste, '.rail b'), liste.querySelector('.rail .la')]).toEqual([['M'], null]);
    expect(jeuDuClic(liste.querySelectorAll('.ligne-de-liste')[1])).toEqual(geste({ geste: 'suivre', categorie: 'creatures', id: 'marchand' }));
    expect(piece(p, 'barre-du-compendium').querySelector('.fil')!.textContent).toBe('2 résultats dans 2 catégories');
    expect(piece(p, 'index-du-compendium')).toBeNull();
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

  it('fermé : la bascule ouvre l’entrée lue ; sans atelier offert, pas de bascule', () => {
    const p = monter({ ...ZONES, 'compendium.atelier': [bouton('modifier', 'Modifier', geste({ geste: 'modifier' }))] });
    const bascule = piece(p, 'barre-du-compendium').querySelector<HTMLElement>('.plaque')!;
    expect([bascule.textContent, bascule.classList.contains('armee'), jeuDuClic(bascule)]).toEqual(['Atelier', false, geste({ geste: 'modifier' })]);
    expect(piece(monter(), 'barre-du-compendium').querySelector('.plaque')).toBeNull();
  });

  it('ouvert : la bascule armée l’abandonne ; ses champs courts par paires, l’identifiant après le premier, le long à sa largeur ; ce que l’entrée ne porte pas s’ajoute', () => {
    const p = monter(OUVERT);
    const bascule = piece(p, 'barre-du-compendium').querySelector<HTMLElement>('.plaque')!;
    expect([bascule.classList.contains('armee'), jeuDuClic(bascule)]).toEqual([true, geste({ geste: 'abandonner' })]);
    const fiche = piece(p, 'fiche-du-compendium');
    expect(fiche.querySelector('.tete .sous-titre')!.textContent).toBe('Atelier · Talents');
    expect([...fiche.querySelectorAll('.formulaire > :is(.deux, .un)')].map((r) => [r.className, textes(r, '.champ > .rubrique')])).toEqual([
      ['deux', ['Nom', 'Identifiant']], ['deux', ['Test associé']], ['un long', ['Description']], ['deux', ['Page']],
    ]);
    const nomme = fiche.querySelector<HTMLElement>('form[data-id="label"]')!;
    expect([nomme.dataset.a, appelDuFormulaire(nomme)]).toEqual(['ecrit', { type: 'valeur', args: [['label'], 'Négociateur'] }]);
    expect([...fiche.querySelectorAll('.formulaire .etiquette')].map((e) => [e.textContent, jeuDuClic(e)])).toEqual([['Ajouter : Spécialisations', geste({ geste: 'valeur' })]]);
  });

  it('ses gestes au pied : « Enregistrer » armé, « Supprimer » fermé, sa raison en bulle, ce qui désigne l’entrée en légende de ses renvois', () => {
    const fiche = piece(monter(OUVERT), 'fiche-du-compendium');
    expect([...fiche.querySelectorAll<HTMLButtonElement>('.pied .plaque')].map((b) => [b.textContent, b.classList.contains('armee'), b.disabled, b.dataset.bulle ?? null])).toEqual([
      ['Enregistrer', true, false, null], ['Abandonner', false, false, null], ['Supprimer', false, true, 'Des carrières la désignent'],
    ]);
    expect(fiche.querySelector('.renvois > .rub')!.textContent).toBe('Désignent cette entrée : « Supprimer » est fermé');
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
