// @vitest-environment jsdom
// MyEdO/game#7507
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ecran, menuDeGestes } from './ecran';
import { monterLeGabarit } from './gabarits';
import { plaque } from './kit';
import { decorPose, poserLeDialogue, poserLEcran, poserLesCouches, poserLImpression, type OptionsDePose } from './pose';
import { champ, installerLesListesAChoisir, listeAChoisir } from './saisies';

const DESSINS = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '<i class="soir"></i>', portrait: () => '', motifs: { largeur: 1, hauteur: 1, dessins: {} }, decor: { largeur: 1, hauteur: 1 },
};
/** L'écran `dessus`, sans zone nommée. */
const devant = (dessus: string) => monterLeGabarit('carnet', { 'carnet.titre': [], 'carnet.affaires': [], 'carnet.documents': [] }, DESSINS, { dessus });
/** Un écran d'un seul cadre, sans zone nommée, devant un décor. */
const annonce = (texte: string) => devant(ecran({ nom: 'Annonce', decor: DESSINS.paysage(), cadres: `<div class="fond">${texte}</div>` }));
let racine: HTMLElement;
beforeEach(() => {
  racine = document.createElement('main');
  document.body.replaceChildren(racine);
});
afterEach(() => { vi.useRealTimers(); });

interface Etat { gauche?: string; cleGauche?: string; droite?: string; cleDroite?: string; menu?: string }
/** Un écran à trois zones : un menu et deux corps, chacun l'identité de ce qu'il montre. */
const troisZones = ({ gauche = '', cleGauche = 'liste', droite = '', cleDroite = 'greta', menu = '' }: Etat = {}) => {
  const corps = (nom: string, cle: string, html: string) => `<div class="defile" data-zone-posee="${nom}" data-cle="${cle}">${html}</div>`;
  const dessus = ecran({ nom: 'Atelier', cadres: `<div data-zone-posee="menu">${menu}</div>${corps('gauche', cleGauche, gauche)}${corps('droite', cleDroite, droite)}` });
  return monterLeGabarit('carnet', { 'carnet.titre': [], 'carnet.affaires': [], 'carnet.documents': [] }, DESSINS, { dessus });
};
const poser = (e: Etat, o?: OptionsDePose) => poserLEcran(racine, troisZones(e), o);
const zone = (nom: string) => racine.querySelector<HTMLElement>(`[data-zone-posee="${nom}"]`)!;
const nomme = (a: string) => racine.querySelector<HTMLInputElement>(`[data-a="${a}"]`)!;
const evenement = (cible: Element, type: string) => cible.dispatchEvent(new Event(type, { bubbles: true }));
const souris = (cible: Element, type: string) => cible.dispatchEvent(new MouseEvent(type, { bubbles: true, button: 0 }));

describe('la pose d’un écran', () => {
  it('le second clic d’un double-clic ne presse pas un bouton amené sous le pointeur, mais represse le même (MyEdO/game#7898)', () => {
    poser({ gauche: '<button aria-label="Chance">*</button><button>Résilience</button>' });
    const presses: string[] = [];
    racine.addEventListener('click', (ev) => presses.push((ev.target as Element).textContent!));
    const [chance, resilience] = racine.querySelectorAll('[data-zone-posee="gauche"] button');
    const clic = (cible: Element, detail: number) => cible.dispatchEvent(new MouseEvent('click', { bubbles: true, detail }));
    clic(chance, 1);
    clic(resilience, 2);
    clic(chance, 2);
    clic(resilience, 1);
    expect(presses).toEqual(['*', '*', 'Résilience']);
  });

  it('ne remplace que la zone dont la chaîne change', () => {
    poser({ gauche: '<b>liste</b>', droite: '<p>Greta</p>' });
    const [liste, plein] = [zone('gauche').firstChild, racine.querySelector('.ecran-plein')];
    const redessinees: ParentNode[] = [];
    poser({ gauche: '<b>liste</b>', droite: '<p>Gretel</p>' }, { apres: (r) => redessinees.push(r) });
    expect(zone('gauche').firstChild).toBe(liste);
    expect(racine.querySelector('.ecran-plein')).toBe(plein);
    expect(zone('droite').textContent).toBe('Gretel');
    expect(redessinees).toEqual([zone('droite')]);
  });

  it('un clic commencé sur ce qu’une frappe redessine n’est pas perdu : la pose attend qu’il finisse', () => {
    vi.useFakeTimers();
    const gauche = (valeur: string) => champ('Nom', 'data-a="nom"', { valeur }) + plaque('Tirer', 'data-a="tirer"');
    poser({ gauche: gauche('Greta') });
    const joues: string[] = [];
    racine.addEventListener('change', () => poser({ gauche: gauche('Nora') }));
    racine.addEventListener('click', (ev) => { joues.push((ev.target as Element).closest<HTMLElement>('[data-a]')!.dataset.a!); });
    const bouton = nomme('tirer');
    souris(bouton, 'mousedown');
    evenement(nomme('nom'), 'change');
    expect(nomme('tirer')).toBe(bouton);
    souris(bouton, 'mouseup');
    souris(bouton, 'click');
    vi.runAllTimers();
    expect(joues).toEqual(['tirer']);
    expect(nomme('nom').value).toBe('Nora');
  });

  it('Tab quitte un champ, dont la frappe redessine tout : le focus arrive au champ suivant, dessiné après lui', () => {
    vi.useFakeTimers();
    const gauche = (nom: string) => champ('Nom', 'data-a="nom"', { valeur: nom }) + champ('Notes', 'data-a="notes"', { valeur: '' });
    poser({ gauche: gauche('Greta') });
    racine.addEventListener('change', () => poser({ gauche: gauche('Nora') }));
    const notes = nomme('notes');
    nomme('nom').focus();
    nomme('nom').dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    nomme('nom').blur();
    evenement(nomme('nom'), 'change');
    notes.focus();
    vi.runAllTimers();
    expect([nomme('nom').value, notes.isConnected, document.activeElement]).toEqual(['Nora', true, notes]);
  });

  it('la pose du clic remplace celle qu’il retenait, et reprend ses zones forcées', () => {
    vi.useFakeTimers();
    const gauche = champ('Force', 'data-a="force"', { valeur: '30' });
    poser({ gauche });
    nomme('force').value = 'beaucoup';
    souris(zone('droite'), 'mousedown');
    poser({ gauche, droite: 'ancienne' }, { forcer: ['gauche'] });
    expect(nomme('force').value).toBe('beaucoup');
    souris(zone('droite'), 'mouseup');
    poser({ gauche, droite: 'neuve' });
    vi.runAllTimers();
    expect([nomme('force').value, zone('droite').textContent]).toEqual(['30', 'neuve']);
  });

  it('une valeur refusée se redessine à la demande, alors que la chaîne est la même', () => {
    const gauche = champ('Force', 'data-a="force"', { valeur: '30' });
    poser({ gauche });
    const force = nomme('force');
    force.focus();
    force.value = 'beaucoup';
    evenement(force, 'input');
    evenement(force, 'change');
    poser({ gauche });
    expect(nomme('force').value).toBe('beaucoup');
    poser({ gauche }, { forcer: ['gauche'] });
    expect([nomme('force').value, document.activeElement]).toEqual(['30', nomme('force')]);
  });

  it('pendant la frappe, le champ reste en place avec son curseur ; ce qui l’entoure se redessine', () => {
    const gauche = (lignes: string) => `<div class="barre">${champ('', 'data-a="recherche"')}</div><ul>${lignes}</ul>`;
    poser({ gauche: gauche('<li>Greta</li><li>Nora</li>') });
    const recherche = nomme('recherche');
    recherche.focus();
    recherche.value = 'gre';
    recherche.setSelectionRange(1, 2);
    evenement(recherche, 'input');
    poser({ gauche: gauche('<li>Greta</li>') });
    expect([nomme('recherche'), document.activeElement]).toEqual([recherche, recherche]);
    expect([recherche.value, recherche.selectionStart, recherche.selectionEnd]).toEqual(['gre', 1, 2]);
    expect(zone('gauche').querySelectorAll('li')).toHaveLength(1);
  });

  it('une frappe dont le champ change de place le suit, et se remet à la page quand on le quitte', () => {
    poser({ gauche: champ('Nom', 'data-a="nom"') });
    nomme('nom').focus();
    nomme('nom').value = 'Gre';
    evenement(nomme('nom'), 'input');
    poser({ gauche: `<section>${champ('Nom', 'data-a="nom"')}</section>` });
    expect([nomme('nom').value, document.activeElement]).toEqual(['Gre', nomme('nom')]);
    const remis: string[] = [];
    racine.addEventListener('change', (ev) => remis.push((ev.target as HTMLInputElement).value));
    nomme('nom').blur();
    expect(remis).toEqual(['Gre']);
  });

  it('une pose demandée pendant une pose la suit : l’état le plus neuf reste à l’écran', () => {
    poser({ droite: 'ancienne' });
    poser({ gauche: 'liste', droite: 'moyenne' }, { apres: (r) => { if (r === zone('gauche')) poser({ gauche: 'liste', droite: 'neuve' }); } });
    expect(zone('droite').textContent).toBe('neuve');
  });

  it('une liste déroulée le reste ; choisie, elle rend la valeur de la page', () => {
    installerLesListesAChoisir();
    const gauche = (la: string, autour = '') => `${autour}${listeAChoisir({ entrees: [{ cle: 'garde', nom: 'Garde' }, { cle: 'pretre', nom: 'Prêtre' }] }, la, 'data-a="metier"', { coche: { trace: '' } })}`;
    poser({ gauche: gauche('') });
    const filtre = racine.querySelector<HTMLInputElement>('[data-filtre]')!;
    filtre.focus();
    filtre.value = 'gar';
    evenement(filtre, 'input');
    poser({ gauche: gauche('', '<p>neuf</p>') });
    expect([filtre.isConnected, filtre.value, racine.querySelector<HTMLElement>('.deroulant')!.hidden]).toEqual([true, 'gar', false]);
    souris(racine.querySelector('.deroulant .entree')!, 'click');
    poser({ gauche: gauche('') }, { forcer: ['gauche'] });
    expect(racine.querySelector<HTMLInputElement>('[data-filtre]')!.value).toBe('');
  });

  it('le focus reste au même geste ; si le geste a disparu, à sa zone', () => {
    const bouton = (a: string, texte: string) => plaque(texte, `data-a="${a}" data-i="1"`);
    poser({ gauche: bouton('ouvrir', 'Ouvrir') });
    nomme('ouvrir').focus();
    poser({ gauche: bouton('ouvrir', 'Ouvert') });
    expect(document.activeElement).toBe(nomme('ouvrir'));
    poser({ gauche: bouton('fermer', 'Fermer') });
    expect(document.activeElement).toBe(zone('gauche'));
  });

  it('garde les `details` que l’utilisateur a ouverts, suit la page pour les autres', () => {
    const gauche = (n: number, ouvert = '') => `<details data-section="reserve"><summary>Réserve ${n}</summary></details><details data-section="options"${ouvert}><summary>Options</summary></details>`;
    poser({ gauche: gauche(1) });
    racine.querySelector<HTMLDetailsElement>('[data-section="reserve"]')!.open = true;
    poser({ gauche: gauche(2, ' open') });
    expect([...zone('gauche').querySelectorAll('details')].map((d) => d.open)).toEqual([true, true]);
  });

  it('garde le défilement d’un corps, et le remet au haut quand il montre autre chose', () => {
    poser({ droite: '<p>Greta</p>' });
    zone('droite').scrollTop = 120;
    poser({ droite: '<p>Greta, blessée</p>' });
    expect(zone('droite').scrollTop).toBe(120);
    poser({ droite: '<p>Nora</p>', cleDroite: 'nora' });
    expect([zone('droite').scrollTop, zone('droite').dataset.cle]).toEqual([0, 'nora']);
  });

  it('un gabarit sans zones se remplace entier, son défilement gardé ; une racine vidée se repose', () => {
    poserLEcran(racine, annonce('Kurt'));
    racine.querySelector('.fond')!.scrollTop = 40;
    poserLEcran(racine, annonce('Wanda'));
    expect([racine.querySelector('.fond')!.scrollTop, racine.textContent!.includes('Wanda')]).toEqual([40, true]);
    racine.replaceChildren();
    poserLEcran(racine, annonce('Wanda'));
    expect(racine.textContent).toContain('Wanda');
  });

  it('`repartir` rend l’écran à son haut, et `apres` y cale ce que la page garde', () => {
    poserLEcran(racine, annonce('Kurt'));
    racine.querySelector('.fond')!.scrollTop = 40;
    poserLEcran(racine, annonce('Wanda'), { repartir: true });
    expect(racine.querySelector('.fond')!.scrollTop).toBe(0);
    poserLEcran(racine, annonce('Greta'), { repartir: true, apres: () => { racine.querySelector('.fond')!.scrollTop = 25; } });
    expect(racine.querySelector('.fond')!.scrollTop).toBe(25);
  });

  it('le paysage d’un écran en scène s’ouvre une fois : d’un geste à l’autre il tient, même quand son ciel change', () => {
    const route = (ciel: string, classe = 'gs-route') => devant(`<div class="${classe} en-scene"><div class="gs-gravure"><svg data-ciel="${ciel}"></svg></div></div>`);
    const ouvert = () => racine.querySelector<HTMLElement>('.gs-gravure')!.style.animation;
    const vus = [route('aube'), route('aube'), route('nuit'), route('quai', 'gs-commerce')].map((e) => { poserLEcran(racine, e, { forcer: true }); return ouvert(); });
    expect(vus).toEqual(['', 'none', 'none', '']);
  });

  it('pose les ronds de la page au coin de la scène, à la suite de ceux qu’elle a', () => {
    const rond = '<button data-geste="menu"></button>';
    poserLEcran(racine, annonce('Kurt'), { coin: rond });
    expect(racine.querySelectorAll('.scene-fixe > [data-primitive="coins"] > [data-geste="menu"]')).toHaveLength(1);
    poserLEcran(racine, monterLeGabarit('lieuDeScene', { zones: {}, nouvelles: [], volet: 'surPlace', surface: '', refus: null }, DESSINS), { coin: rond });
    expect(racine.querySelectorAll('.gs-en-route > header > .gs-du-trajet > [data-geste="menu"]'), 'en scène, à droite de l’en-tête').toHaveLength(1);
    const seule = monterLeGabarit('enTeteDuGroupe', { texte: 'En route' }, { ...DESSINS, fond: () => '', paysage: () => '', portrait: () => '', motifs: { largeur: 1, hauteur: 1, dessins: {} }, decor: { largeur: 1, hauteur: 1 } });
    poserLEcran(racine, seule, { coin: rond });
    expect([racine.textContent, racine.querySelector('[data-geste]')], 'sans scène, aucun coin').toEqual(['En route', null]);
  });

  it('rend le décor de l’écran posé à celui qui le remplace', () => {
    expect(decorPose(racine)).toBeUndefined();
    poserLEcran(racine, monterLeGabarit('lieuDeScene', { zones: {}, nouvelles: [], volet: 'surPlace', surface: '<i class="soir"></i>', refus: null }, DESSINS));
    const decor = decorPose(racine)!;
    racine.replaceChildren();
    expect(decor).toContain('<i class="soir"></i>');
  });

  it('n’accepte qu’un écran monté par un gabarit', () => {
    // @ts-expect-error — une page ne pose pas son propre HTML
    const libre = () => poserLEcran(racine, '<div></div>');
    expect(libre).toBeTypeOf('function');
  });

  it('reprend son échelle quand un autre écran de la page a posé la sienne', () => {
    Object.assign(window, { innerWidth: 1600, innerHeight: 900 });
    poser({});
    document.documentElement.style.setProperty('--echelle', '2');
    poser({ gauche: 'liste' });
    expect(document.documentElement.style.getPropertyValue('--echelle')).toBe('1.25');
  });

  it('suit la taille de la vue', () => {
    Object.assign(window, { innerWidth: 1280, innerHeight: 720 });
    poser({});
    Object.assign(window, { innerWidth: 1600, innerHeight: 900 });
    window.dispatchEvent(new Event('resize'));
    expect(racine.querySelector<HTMLElement>('.scene-fixe')!.style.transform).toBe('scale(1.25)');
  });
});

describe('le menu ⋮', () => {
  const ouvrir = () => {
    poser({ menu: menuDeGestes('Autres gestes', plaque('Imprimer', 'data-a="imprimer"')) });
    const menu = racine.querySelector<HTMLDetailsElement>('details')!;
    menu.open = true;
    return menu;
  };
  it('son bouton est nommé et ses gestes sous lui', () => {
    document.body.innerHTML = menuDeGestes('Fichiers', plaque('Importer', ''));
    expect([document.querySelector('summary')!.getAttribute('aria-label'), document.querySelectorAll('details > .cadre .plaque').length]).toEqual(['Fichiers', 1]);
  });
  it('se ferme au clic dehors et après un geste, qui se joue', () => {
    const joues: string[] = [];
    racine.addEventListener('click', (ev) => { const a = (ev.target as Element).closest<HTMLElement>('[data-a]')?.dataset.a; if (a) joues.push(a); });
    const menu = ouvrir();
    souris(zone('gauche'), 'click');
    expect(menu.open).toBe(false);
    menu.open = true;
    nomme('imprimer').focus();
    souris(nomme('imprimer'), 'click');
    expect([menu.open, joues, document.activeElement]).toEqual([false, ['imprimer'], menu.querySelector('summary')]);
  });
  it('se ferme par Échap, le focus à son bouton, sans fermer ce qui est derrière', () => {
    const menu = ouvrir();
    const derriere = vi.fn();
    racine.addEventListener('keydown', derriere);
    nomme('imprimer').focus();
    nomme('imprimer').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect([menu.open, document.activeElement, derriere.mock.calls.length]).toEqual([false, menu.querySelector('summary'), 0]);
  });
});

describe('les couches d’une page', () => {
  it('se posent vides, dans leur ordre, cachées au besoin', () => {
    const { vue, combat } = poserLesCouches(racine, { vue: { classes: 'vue' }, combat: { classes: 'combat', cachee: true } });
    expect([...racine.children]).toEqual([vue, combat]);
    expect([vue.hidden, combat.hidden, combat.className]).toEqual([false, true, 'combat']);
  });

  it('le dialogue prend le focus devant l’écran inerte, le garde redessiné, et le rend à ce qui l’a ouvert', () => {
    const { vue, dialogues } = poserLesCouches(racine, { vue: { classes: 'vue' }, dialogues: { classes: 'dialogues' } });
    poserLEcran(vue, troisZones({ gauche: plaque('Supprimer', 'data-a="supprimer"') }));
    nomme('supprimer').focus();
    const troupe = (n: string) => ({ titre: 'Garder en troupe', fermer: 'data-a="fermer"', corps: champ('Nombre', 'data-a="nombre"', { valeur: n }) });
    poserLeDialogue(dialogues, troupe('2'), vue);
    expect([vue.inert, document.activeElement]).toEqual([true, nomme('fermer')]);
    nomme('nombre').focus();
    poserLeDialogue(dialogues, troupe('3'), vue);
    expect([document.activeElement, nomme('nombre').value]).toEqual([nomme('nombre'), '3']);
    poserLEcran(vue, troisZones({ gauche: plaque('Supprimer !', 'data-a="supprimer"') }));
    poserLeDialogue(dialogues, undefined, vue);
    expect([vue.inert, dialogues.childElementCount, document.activeElement]).toEqual([false, 0, nomme('supprimer')]);
  });

  it('fermé alors que ce qui l’a ouvert a disparu, le dialogue rend le focus à l’écran', () => {
    const { vue, dialogues } = poserLesCouches(racine, { vue: { classes: 'vue' }, dialogues: { classes: 'dialogues' } });
    poserLEcran(vue, troisZones({ gauche: plaque('Supprimer', 'data-a="supprimer"') }));
    nomme('supprimer').focus();
    poserLeDialogue(dialogues, { titre: 'Supprimer ?', fermer: 'data-a="fermer"', corps: '' }, vue);
    poserLEcran(vue, troisZones());
    poserLeDialogue(dialogues, undefined, vue);
    expect(document.activeElement).toBe(vue);
  });

  it('l’impression porte une fiche par article', () => {
    const { impression } = poserLesCouches(racine, { impression: { classes: 'impression' } });
    expect(poserLImpression(impression, ['<p>Greta</p>', '<p>Nora</p>']).map((a) => a.textContent)).toEqual(['Greta', 'Nora']);
    expect(impression.querySelectorAll('article.fiche')).toHaveLength(2);
  });
});
