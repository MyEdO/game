// @vitest-environment jsdom
/** L'écran de la carte du monde des pions joué au clic (MyEdO/game#5858) : où l'on est, ses pions, chaque compagnie
 *  à sa liste ; un clic sur l'une d'elles, un pion, un lieu ou une route de sa fiche le choisit et ouvre son panneau, un clic dans
 *  le vide, « Fermer » ou Échap le lâche ; la barre ouvre et referme le panneau du projet, et change de
 *  cran, fermés à leur borne ; un redessin relit le projet et garde le choix. */
import { describe, expect, it, vi } from 'vitest';
import { ouvrirLEcranDeLaCarte, type EcranDeLaCarte } from './ecranDeLaCarte';
import { MONDE } from '../../src/hote/mondeDeTest.testkit';
import { EMBLEME_DE_FIXTURE, MOTIFS } from './carte.testkit';
import { lieuDeTest, regionDeTest } from '../../src/engine/lieuDeTest.testkit';
import { dessinsSansPartie, VIE_DE_LA_PAGE } from './page';

const DESSINS = dessinsSansPartie();
/** Le modèle de fixture, la ligne sous son nom à `sous`. */
const modele = (sous: string): EcranDeLaCarte => ({
  titre: { nom: 'Le Pays', sous, marque: 'Tour 1' },
  monde: MONDE, motifs: MOTIFS,
  rencontres: [{ ou: { lieu: 'bourg' }, apercu: { nom: 'Rencontre au bourg', nature: 'Tour 1' }, revoir: { attrs: 'data-revoir="0"', geste: 'Revoir' } }],
  panneaux: [{ id: 'chronique', nom: 'Chronique', touche: 'J', icone: 'navigation/journal', contenu: '<p class="contenu-du-projet">Tour 1</p>' },
    { id: 'compagnies', nom: 'Compagnies', touche: 'C', icone: 'nautique/equipage', contenu: { compagnies: true } }],
  appel: { nom: 'Tour suivant', touche: 'Entrée', attrs: 'data-tour' },
  gestes: [],
  avertissement: null,
});

let sous = 'Premier jour';
const racine = document.createElement('main');
document.body.replaceChildren(racine);
const ecran = ouvrirLEcranDeLaCarte(racine, () => modele(sous), DESSINS, VIE_DE_LA_PAGE);
const $ = (sel: string) => racine.querySelector<HTMLElement>(sel);
const cliquer = (sel: string) => racine.querySelector<Element>(sel)!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
/** Le titre du panneau ouvert, `null` sans panneau. */
const panneau = () => $('.panneau-de-la-carte h2')?.textContent ?? null;
/** Les faits du panneau ouvert, chacun à sa valeur. */
const faits = () => [...racine.querySelectorAll('.panneau-de-la-carte .gs-faits > div')].map((f) => [...f.children].map((x) => x.textContent));
/** Les compagnies du panneau ouvert, chacune à sa ligne. */
const lignes = () => [...racine.querySelectorAll<HTMLElement>('.panneau-de-la-carte [data-choisir-compagnie]')].map((b) => b.dataset.choisirCompagnie);
/** Choisit la compagnie `id` à sa liste. */
const choisir = (id: string) => {
  if (panneau() !== 'Compagnies') cliquer('.gs-barre [data-panneau="compagnies"]');
  cliquer(`[data-choisir-compagnie="${id}"]`);
};
const presser = (key: string, cible: EventTarget = window) => cible.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));

describe('l’écran de la carte du monde des pions (#5858)', () => {
  it('où l’on est, la carte, un pion et une ligne de liste par compagnie, la rencontre marquée, l’appel du projet', () => {
    expect([$('.gs-lieu h1')!.textContent, $('.gs-lieu p')!.textContent]).toEqual(['Le Pays', 'Tour 1 · Premier jour']);
    expect([...racine.querySelectorAll<SVGGElement>('svg.carte-du-monde .pion-de-compagnie')].map((g) => g.dataset.compagnie)).toEqual(['lanciers', 'garde', 'colonne']);
    expect([racine.querySelectorAll('svg.carte-du-monde .rencontre[data-revoir="0"]').length, $('[data-tour] > span')!.textContent]).toEqual([1, 'Tour suivant']);
    expect(panneau(), 'rien de choisi').toBeNull();
    cliquer('.gs-barre [data-panneau="compagnies"]');
    expect([panneau(), ...lignes()]).toEqual(['Compagnies', 'lanciers', 'garde', 'colonne']);
  });

  it('une compagnie de la liste se choisit : son panneau, ses membres, son pion marqué, et le retour à la liste', () => {
    choisir('lanciers');
    expect([panneau(), $('.panneau-de-la-carte .gs-sous-titre')!.textContent]).toEqual(['Les Lanciers Gris', '2 membres']);
    expect(faits().slice(1)).toEqual([['Ulla', 'Soldat'], ['Rolf', '']]);
    expect($('.pion-de-compagnie.choisie')!.dataset.compagnie).toBe('lanciers');
    cliquer('.panneau-de-la-carte .gs-outils [data-panneau="compagnies"]');
    expect(panneau()).toBe('Compagnies');
    choisir('lanciers');
  });

  it('un pion choisit sa compagnie : la compagnie en marche dit d’où elle vient, où elle va et quand elle arrive', () => {
    cliquer('.pion-de-compagnie[data-compagnie="colonne"] .ecu');
    expect([panneau(), $('.panneau-de-la-carte .gs-sous-titre')!.textContent, faits(), $('.panneau-de-la-carte .gs-mesure > em')!.textContent])
      .toEqual(['La Colonne', '0 membre', [['En marche', 'Le Bourg → Le Gué']], expect.stringMatching(/·/)]);
    expect($('.trajet.choisie')!.dataset.trajet).toBe('colonne');
  });

  it('un lieu choisit son panneau, cerclé sur la carte : sa Taille, son tenant, ses établissements, ses compagnies, chacune qu’un clic choisit, celle qui y marche, ses routes et ses rencontres', () => {
    cliquer('.lieux .lieu[data-lieu="bourg"] .prise');
    expect([panneau(), racine.querySelector<SVGGElement>('.lieux .lieu .anneau-du-lieu')!.closest<SVGGElement>('.lieu')!.dataset.lieu]).toEqual(['Le Bourg', 'bourg']);
    expect([$('.panneau-de-la-carte .gs-sous-titre')!.textContent, faits()]).toEqual(['Hors agglomération', [['Tenu par', 'La Guilde du Sel']]]);
    expect([...racine.querySelectorAll('.panneau-de-la-carte .gs-puces > span')].map((e) => e.textContent), 'ses établissements').toEqual(['Auberge', 'Taverne']);
    expect([...racine.querySelectorAll<HTMLElement>('.panneau-de-la-carte [data-choisir-lieu]')].map((b) => b.dataset.choisirLieu), 'ses routes').toEqual(['gue']);
    expect([...racine.querySelectorAll<HTMLElement>('.panneau-de-la-carte [data-choisir-compagnie]')].map((b) => b.dataset.choisirCompagnie)).toEqual(['lanciers', 'garde']);
    expect($('.panneau-de-la-carte [data-revoir="0"]')!.dataset.bulle).toBe('Revoir');
    cliquer('.lieux .lieu[data-lieu="gue"] circle');
    expect([...racine.querySelectorAll<HTMLElement>('.panneau-de-la-carte [data-choisir-compagnie]')].map((b) => b.dataset.choisirCompagnie), 'la colonne y marche').toEqual(['colonne']);
    cliquer('.panneau-de-la-carte [data-choisir-lieu="bourg"]');
    expect(panneau(), 'une route mène au lieu voisin').toBe('Le Bourg');
    cliquer('.lieux .lieu[data-lieu="gue"] circle');
    cliquer('.panneau-de-la-carte [data-choisir-compagnie="colonne"]');
    expect(panneau()).toBe('La Colonne');
  });

  it('chaque lieu se choisit au clavier comme au clic : Tab l’atteint sous son nom, Entrée ou Espace le choisit', () => {
    const lieux = [...racine.querySelectorAll<SVGGElement>('svg.carte-du-monde .lieux .lieu')];
    expect(lieux.map((g) => [g.getAttribute('role'), g.getAttribute('tabindex'), g.getAttribute('aria-label')])).toEqual(MONDE.lieux.map((l) => ['button', '0', l.nom]));
    const touche = (id: string, key: string) => presser(key, $(`.lieux .lieu[data-lieu="${id}"]`)!);
    touche('gue', 'Enter');
    expect(panneau()).toBe('Le Gué');
    touche('bourg', ' ');
    expect(panneau()).toBe('Le Bourg');
  });

  it('l’aperçu d’un lieu au survol nomme son tenant et ses établissements ; celui d’un lieu sans établissement n’en dit rien (#5906, #5989)', () => {
    const apercu = (id: string) => JSON.parse($(`.lieux .lieu[data-lieu="${id}"]`)!.dataset.apercu!);
    expect([apercu('bourg').nature, apercu('gue').nature]).toEqual(['Tenu par La Guilde du Sel', undefined]);
    expect(apercu('bourg').texte).toBe('Établissements : Auberge, Taverne. Ici : Les Lanciers Gris, La Garde.');
    expect(apercu('gue').texte).toBe('En route vers lui : La Colonne.');
  });

  it('un clic dans le vide, « Fermer » ou Échap lâche le choix', () => {
    cliquer('svg.carte-du-monde');
    expect(panneau(), 'le vide').toBeNull();
    choisir('garde');
    cliquer('.panneau-de-la-carte [data-lacher]');
    expect(panneau(), '« Fermer »').toBeNull();
    choisir('garde');
    presser('Escape');
    expect(panneau(), 'Échap').toBeNull();
  });

  it('le geste d’un panneau du projet l’ouvre, armé, puis le referme, au clic comme à sa touche', () => {
    cliquer('[data-panneau="chronique"]');
    expect([panneau(), $('.panneau-de-la-carte .contenu-du-projet')!.textContent, $('[data-panneau="chronique"]')!.getAttribute('aria-pressed')]).toEqual(['Chronique', 'Tour 1', 'true']);
    cliquer('[data-panneau="chronique"]');
    expect(panneau()).toBeNull();
    presser('j');
    expect(panneau()).toBe('Chronique');
    presser('j');
    expect(panneau()).toBeNull();
  });

  it('la barre et les touches + et − changent de cran, chaque geste fermé à sa borne, sans perdre le focus', () => {
    const niveau = () => $('svg.carte-du-monde')!.getAttribute('data-niveau');
    const ferme = (pas: string) => $(`[data-zoom="${pas}"]`)!.hasAttribute('aria-disabled');
    expect([niveau(), ferme('-1'), ferme('1')]).toEqual(['0', true, false]);
    const plus = $('[data-zoom="1"]')!;
    plus.focus();
    plus.click();
    plus.click();
    expect([niveau(), ferme('-1'), ferme('1'), document.activeElement === plus]).toEqual(['2', false, true, true]);
    presser('-');
    expect(niveau()).toBe('1');
  });

  it('un redessin relit le projet, et garde le cran et le choix', () => {
    choisir('lanciers');
    sous = 'Second jour';
    ecran.redessiner({ anime: true });
    expect([$('.gs-lieu p > span')!.textContent, $('svg.carte-du-monde')!.getAttribute('data-niveau'), panneau()])
      .toEqual(['Second jour', '1', 'Les Lanciers Gris']);
  });
});

/** Le monde de fixture et le port hors du plan, en deux sorties : `port` au bout de la piste depuis le gué, `port/mer` au
 *  bout de la route de mer depuis le fort, tracée en trois sommets ; une compagnie marche vers chacune. MyEdO/game#7300 */
const MONDE_A_SORTIES = (() => {
  const sortie = (id: string, x: number) => ({ id, nom: 'Le Port', x, y: 0.5, ici: false, etiquette: null, apparition: null, tenant: null, etablissements: [], icone: null, sortie: { dx: 1, dy: 0, lieu: lieuDeTest('port') } });
  return {
    ...MONDE, lieux: [...MONDE.lieux, sortie('port', 1), sortie('port/mer', 0.95)],
    routes: [...MONDE.routes,
      { route: 'gue-port', de: 'gue', vers: 'port', trace: [{ x: 0.5, y: 0.5 }, { x: 1, y: 0.5 }], depuisIci: false },
      { route: 'fort-port', de: 'fort', vers: 'port/mer', trace: [{ x: 0.7, y: 0.6 }, { x: 0.9, y: 0.7 }, { x: 0.95, y: 0.5 }], depuisIci: false }],
    compagnies: [...MONDE.compagnies,
      { id: 'caravane', nom: 'La Caravane', faction: null, membres: [], effectif: 0, ou: { marche: { route: 'gue-port', de: 'gue', vers: 'port', depart: 0, arrivee: 600, part: 0.5 } } },
      { id: 'flotte', nom: 'La Flotte', faction: null, membres: [], effectif: 0, ou: { marche: { route: 'fort-port', de: 'fort', vers: 'port/mer', depart: 0, arrivee: 600, part: 0.5 } } }],
  };
})();

describe('les emblèmes sur l’écran de la carte (#5638)', () => {
  it('seules les deux couches de la carte prennent la vue ; un emblème de lieu ou de pion garde son propre cadre, à chaque cran', () => {
    const autre = document.createElement('main');
    document.body.append(autre);
    const monde = {
      ...MONDE,
      lieux: MONDE.lieux.map((l) => (l.id === 'cite' ? { ...l, embleme: EMBLEME_DE_FIXTURE } : l)),
      compagnies: MONDE.compagnies.map((c) => (c.id === 'lanciers' ? { ...c, faction: { ...c.faction!, embleme: EMBLEME_DE_FIXTURE } } : c)),
    };
    ouvrirLEcranDeLaCarte(autre, () => ({ ...modele('Premier jour'), monde }), DESSINS, VIE_DE_LA_PAGE);
    autre.querySelector('[data-zoom="1"]')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    const cadres = [...autre.querySelectorAll('.carte-du-monde symbol > svg, .pion-de-compagnie svg.embleme > svg')].map((e) => e.getAttribute('viewBox'));
    expect([autre.querySelectorAll('.plan-de-la-carte > svg').length, cadres]).toEqual([2, ['0 0 10 10', '0 0 10 10']]);
    autre.remove();
  });

  it('le symbole d’une ville porte le geste qui y entre, sans ouvrir de panneau ; le plan d’une ville porte celui qui en sort (#4277)', () => {
    const autre = document.createElement('main');
    document.body.append(autre);
    const entrer = { verbe: 'changerDeCadre' as const, args: ['cite'] };
    const sortir = { verbe: 'changerDeCadre' as const, args: [null] };
    const monde = { ...MONDE, ville: { id: regionDeTest('tour'), nom: 'La Tour', sortie: sortir }, lieux: MONDE.lieux.map((l) => (l.id === 'cite' ? { ...l, ville: entrer } : l)) };
    ouvrirLEcranDeLaCarte(autre, () => ({ ...modele('Premier jour'), monde }), DESSINS, VIE_DE_LA_PAGE);
    autre.querySelector('.lieux .lieu[data-lieu="cite"] .prise')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    const entrees = [...autre.querySelectorAll<SVGGElement>('.lieux .lieu[data-jeu]')].map((g) => [g.dataset.lieu, JSON.parse(g.dataset.jeu!)]);
    const sortie = autre.querySelector<HTMLElement>('.gs-barre [data-jeu]')!;
    expect([entrees, autre.querySelector('.panneau-de-la-carte'), JSON.parse(sortie.dataset.jeu!), sortie.textContent])
      .toEqual([[['cite', { type: 'changerDeCadre', args: ['cite'] }]], null, { type: 'changerDeCadre', args: [null] }, 'Sortir de La Tour']);
    autre.remove();
  });

  it('une sortie se choisit au lieu où elle mène : sa sortie de mer comme celle de sa piste ouvre son panneau, qui compte les routes des deux (#7300)', () => {
    const autre = document.createElement('main');
    document.body.append(autre);
    ouvrirLEcranDeLaCarte(autre, () => ({ ...modele('Premier jour'), monde: MONDE_A_SORTIES }), DESSINS, VIE_DE_LA_PAGE);
    autre.querySelector('.lieux .lieu[data-lieu="port/mer"] .prise')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect([
      [...autre.querySelectorAll<SVGGElement>('.lieux .lieu.choisi')].map((g) => g.dataset.lieu),
      [...autre.querySelectorAll<HTMLElement>('.panneau-de-la-carte [data-choisir-lieu]')].map((b) => b.dataset.choisirLieu).sort(),
    ]).toEqual([['port', 'port/mer'], ['fort', 'gue']]);
    autre.remove();
  });

  it('le survol d’une sortie dit les compagnies du lieu où elle mène, comme la fiche que son clic ouvre (#7300)', () => {
    const autre = document.createElement('main');
    document.body.append(autre);
    ouvrirLEcranDeLaCarte(autre, () => ({ ...modele('Premier jour'), monde: MONDE_A_SORTIES }), DESSINS, VIE_DE_LA_PAGE);
    const apercu = (id: string) => JSON.parse(autre.querySelector<SVGGElement>(`.lieux .lieu[data-lieu="${id}"]`)!.getAttribute('data-apercu')!).texte;
    const survols = [apercu('port'), apercu('port/mer')];
    autre.querySelector('.lieux .lieu[data-lieu="port/mer"] .prise')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    const fiche = [...autre.querySelectorAll<HTMLElement>('.panneau-de-la-carte [data-choisir-compagnie]')].map((b) => b.dataset.choisirCompagnie);
    expect([survols, fiche]).toEqual([['En route vers lui : La Caravane, La Flotte.', 'En route vers lui : La Caravane, La Flotte.'], ['caravane', 'flotte']]);
    autre.remove();
  });

  it('le panneau qui se tient à gauche s’ouvre à l’arrivée, sa recherche ne filtre que lui, et un lieu qu’on y ouvre s’affiche à droite (#7320)', () => {
    const autre = document.createElement('main');
    document.body.append(autre);
    const domaines = [['bourg', 'Le Bourg'], ['gue', 'Le Gué']].map(([id, nom]) => ({
      id, nom, colonie: null, ici: false, faits: [],
      etablissements: [{ id: `${id}-auberge`, nom: `L'auberge de ${nom}`, sorte: 'Auberge', entreprise: false, faits: [] }],
    }));
    const panneaux = [
      { id: 'lieux', nom: 'Lieux', touche: 'L', icone: 'scenario/port', contenu: { domaines, entree: 'lieux' as const }, aGauche: true as const },
      { id: 'etablissements', nom: 'Établissements', touche: 'E', icone: 'ressource/bourse', contenu: { domaines, entree: 'etablissements' as const } },
    ];
    ouvrirLEcranDeLaCarte(autre, () => ({ ...modele('Premier jour'), panneaux }), DESSINS, VIE_DE_LA_PAGE);
    const q = (sel: string) => autre.querySelector<HTMLElement>(sel);
    const clic = (sel: string) => q(sel)!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    const visibles = (sel: string) => [...autre.querySelectorAll<HTMLElement>(`${sel} [data-resultats] > [data-domaine]:not([hidden])`)].map((b) => b.dataset.domaine);
    const chercher = (sel: string, texte: string) => {
      const champ = q(`${sel} [data-recherche-domaine]`) as HTMLInputElement;
      champ.value = texte;
      champ.dispatchEvent(new Event('input', { bubbles: true }));
    };
    expect([visibles('.panneau-a-gauche'), q('.gs-barre [data-panneau="lieux"]')!.getAttribute('aria-pressed'), q('.panneau-de-la-carte')]).toEqual([['bourg', 'gue'], 'true', null]);
    clic('[data-panneau="etablissements"]');
    chercher('.panneau-a-gauche', 'gue');
    expect([visibles('.panneau-a-gauche'), visibles('.panneau-de-la-carte')], 'chaque recherche filtre son registre').toEqual([['gue'], ['bourg', 'gue']]);
    clic('.panneau-a-gauche [data-domaine="gue"]');
    expect([q('.panneau-de-la-carte h2')!.textContent, visibles('.panneau-a-gauche')], 'la fiche à droite sous le nom du lieu, la liste à gauche').toEqual([expect.stringContaining('Le Gué'), ['gue']]);
    expect(document.activeElement, 'le clavier suit à droite').toBe(q('.panneau-de-la-carte [data-registre]'));
    clic('.panneau-de-la-carte [data-registre]');
    expect([q('.panneau-de-la-carte'), visibles('.panneau-a-gauche')], 'la liste reste à gauche').toEqual([null, ['gue']]);
    clic('.panneau-a-gauche [data-domaine="gue"]');
    clic('[data-panneau="lieux"]');
    expect([q('.panneau-a-gauche'), q('.gs-barre [data-panneau="lieux"]')!.getAttribute('aria-pressed')]).toEqual([null, 'false']);
    clic('.panneau-de-la-carte [data-registre]');
    expect([q('.panneau-de-la-carte'), visibles('.panneau-a-gauche')], '« Liste » rouvre la liste refermée').toEqual([null, ['gue']]);
    autre.remove();
  });

  it('la liste de gauche tait les sorties du plan ; un lieu qu’elles atteignent garde ses gestes, et celui d’un autre plan n’offre pas d’y centrer la carte (#7320)', () => {
    const autre = document.createElement('main');
    document.body.append(autre);
    const domaines = ['bourg', 'port', 'ailleurs'].map((id) => ({ id, nom: id, colonie: null, ici: false, faits: [], etablissements: [{ id: `${id}-quai`, nom: `Quai ${id}`, sorte: 'Quai', entreprise: false, faits: [] }] }));
    const panneaux = [
      { id: 'lieux', nom: 'Lieux', touche: 'L', icone: 'scenario/port', contenu: { domaines, entree: 'lieux' as const, joueur: true }, aGauche: true as const },
      { id: 'etablissements', nom: 'Établissements', touche: 'E', icone: 'ressource/bourse', contenu: { domaines, entree: 'etablissements' as const } },
    ];
    ouvrirLEcranDeLaCarte(autre, () => ({ ...modele('Premier jour'), monde: MONDE_A_SORTIES, panneaux }), DESSINS, VIE_DE_LA_PAGE);
    const q = (sel: string) => autre.querySelector<HTMLElement>(sel);
    const clic = (sel: string) => q(sel)!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect([...autre.querySelectorAll<HTMLElement>('.panneau-a-gauche [data-domaine]')].map((b) => b.dataset.domaine)).toEqual(['bourg']);
    clic('.lieux .lieu[data-lieu="port"] .prise');
    expect(['[data-jouer-ici="port"]', '[data-ouvrir-registre]'].map((sel) => !!q(`.panneau-de-la-carte ${sel}`))).toEqual([true, true]);
    clic('[data-panneau="etablissements"]');
    const surLaCarte = (id: string) => {
      clic(`.panneau-de-la-carte [data-domaine="${id}"]`);
      const offre = !!q('.panneau-de-la-carte [data-choisir-lieu]');
      clic('.panneau-de-la-carte [data-registre]');
      return offre;
    };
    expect([surLaCarte('port'), surLaCarte('ailleurs')]).toEqual([true, false]);
    autre.remove();
  });

  it('la carte dit la hauteur où elle montre la compagnie suivie, qu’une fenêtre du bas ne pousse pas hors de l’écran ; rien pour une compagnie qu’elle ne montre pas (#8014)', () => {
    const mesures = [vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1280), vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(720)];
    const hauteur = (compagnie: string) => {
      const autre = document.createElement('main');
      document.body.append(autre);
      ouvrirLEcranDeLaCarte(autre, () => modele('Premier jour'), DESSINS, VIE_DE_LA_PAGE, compagnie);
      const dite = autre.querySelector<HTMLElement>('.fond-de-carte')!.style.getPropertyValue('--pied-suivi');
      autre.remove();
      return dite;
    };
    const [suivie, inconnue] = [hauteur('colonne'), hauteur('partie')];
    mesures.forEach((m) => m.mockRestore());
    expect([Number.parseInt(suivie, 10) > 0 && Number.parseInt(suivie, 10) < 720, inconnue]).toEqual([true, '']);
  });

  it('la carte se rapproche de la compagnie suivie quand elle part, au cran où le reste de sa route tient ; tenue à un lieu, elle garde l’ensemble (#7026)', () => {
    const autre = document.createElement('main');
    document.body.append(autre);
    let part: number | null = null;
    const placer = (ou: (typeof MONDE)['compagnies'][number]['ou']) => ('marche' in ou && part !== null ? { marche: { ...ou.marche, part } } : { lieu: 'bourg' });
    const monde = () => ({ ...MONDE, compagnies: MONDE.compagnies.map((c) => (c.id === 'colonne' ? { ...c, ou: placer(c.ou) } : c)) });
    const ecran = ouvrirLEcranDeLaCarte(autre, () => ({ ...modele('Premier jour'), monde: monde() }), DESSINS, VIE_DE_LA_PAGE, 'colonne');
    const cran = () => Number(autre.querySelector<SVGElement>('.carte-du-monde')!.dataset.niveau);
    const tenue = cran();
    part = 0.95;
    ecran.redessiner();
    const enMarche = cran();
    autre.remove();
    expect([tenue, enMarche > 0]).toEqual([0, true]);
  });
});
