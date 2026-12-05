// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { ECHELLE_DU_LIEU_SANS_NOM, LARGEUR_DU_SYMBOLE } from '../../src/noyau';
import { readFileSync } from 'node:fs';
import { bornerLaVue, dessinerLaCarte, dessinerLeSol, teintesDesFactions, viewBoxDeLaVue, type VueDeLaCarte } from './carte';
import { dessinerLesCompagnies } from './compagnies';
import { MONDE } from '../../src/hote/mondeDeTest.testkit';
import { EMBLEME_DE_FIXTURE, MOTIFS } from './carte.testkit';

/** La carte dessinée à la vue `vue`, dans un conteneur du document. */
function carteA(vue: VueDeLaCarte) {
  const racine = document.createElement('div');
  racine.innerHTML = dessinerLaCarte(MONDE, MOTIFS, vue);
  return racine;
}
/** Le sol de la carte, dans un conteneur du document. */
function solA() {
  const racine = document.createElement('div');
  racine.innerHTML = dessinerLeSol(MONDE, MOTIFS);
  return racine;
}
const VUE_D_ENSEMBLE: VueDeLaCarte = { niveau: 0, centre: { x: 0.5, y: 0.5 } };
/** Le nœud de la marque du lieu `id`, et celui de son nom. */
const lieuDe = (racine: Element, id: string) => racine.querySelector<SVGGElement>(`.lieux > .lieu[data-lieu="${id}"]`)!;
const nomDe = (racine: Element, id: string) => racine.querySelector<SVGGElement>(`.noms > .lieu[data-lieu="${id}"]`)!;
const attributs = (el: Element, noms: string[]) => noms.map((a) => el.getAttribute(a));
/** Les nombres `valeurs`, au calcul flottant près. */
const proches = (valeurs: number[]) => valeurs.map((v) => expect.closeTo(v, 9));
/** Les attributs `noms` de `el`, en nombres. */
const nombres = (el: Element, noms: string[]) => noms.map((a) => Number(el.getAttribute(a)));
/** Les quatre nombres d'une `viewBox`. */
const boite = (viewBox: string) => viewBox.split(' ').map(Number);
const nommes = (racine: Element) => [...racine.querySelectorAll<SVGGElement>('.noms > .lieu')].map((g) => g.dataset.lieu);

describe('la vue de la carte (`bornerLaVue`, `viewBoxDeLaVue`) : une fenêtre de l’emprise, réduite du zoom du niveau (#5651)', () => {
  it('au premier niveau, la fenêtre est l’emprise, quel que soit le centre demandé', () => {
    expect(boite(viewBoxDeLaVue(MONDE, { niveau: 0, centre: { x: 0.9, y: 0.1 } }))).toEqual(proches([10, 3.2, 80, 51.2]));
  });

  it('à un niveau plus fort, la fenêtre se centre sur le centre demandé, réduite du zoom', () => {
    expect(boite(viewBoxDeLaVue(MONDE, { niveau: 1, centre: { x: 0.45, y: 0.5 } }))).toEqual(proches([45 - 20, 32 - 12.8, 40, 25.6]));
  });

  it('la fenêtre reste dans l’emprise, le niveau parmi ceux du plan', () => {
    expect(bornerLaVue(MONDE, { niveau: 1, centre: { x: 0, y: 1 } })).toEqual({ niveau: 1, centre: { x: expect.closeTo(0.3, 9), y: expect.closeTo(0.65, 9) } });
    expect(bornerLaVue(MONDE, { niveau: 7, centre: { x: 0.5, y: 0.5 } }).niveau).toBe(2);
  });
});

describe('la carte du monde des pions (#5584, #5642, #5651)', () => {
  it('cadre son dessin sur la fenêtre de la vue et dit son niveau', () => {
    const svg = carteA({ niveau: 2, centre: { x: 0.5, y: 0.5 } }).querySelector('svg.carte-du-monde')!;
    expect([boite(svg.getAttribute('viewBox')!), svg.getAttribute('data-niveau')]).toEqual([proches([50 - 10, 32 - 6.4, 20, 12.8]), '2']);
  });

  it('dessine un nœud par lieu du plan, lisible au survol', () => {
    const racine = carteA(VUE_D_ENSEMBLE);
    expect([...racine.querySelectorAll<SVGGElement>('.lieux > .lieu')].map((g) => g.dataset.lieu)).toEqual(['bourg', 'gue', 'tour', 'fort', 'cite']);
    expect(lieuDe(racine, 'gue').querySelector('title')!.textContent).toBe('Le Gué');
  });

  it('nomme un lieu à partir de son niveau d’apparition seulement', () => {
    expect([0, 1, 2].map((niveau) => nommes(carteA({ ...VUE_D_ENSEMBLE, niveau })))).toEqual([['bourg', 'cite'], ['bourg', 'tour', 'cite'], ['bourg', 'tour', 'fort', 'cite']]);
  });

  it('pose chaque nom au décalage, à l’ancre et au corps que le plan donne, divisés par le zoom du niveau', () => {
    const racine = carteA({ niveau: 1, centre: { x: 0.5, y: 0.5 } });
    const texte = (id: string) => nomDe(racine, id).querySelector('text')!;
    expect([...nombres(texte('bourg'), ['x', 'y']), ...attributs(texte('bourg'), ['text-anchor']), texte('bourg').querySelector('.nom')!.textContent])
      .toEqual([...proches([20 + 3 / 2, 19.2 - 1.28 / 2]), 'start', 'Le Bourg']);
    expect([...nombres(texte('tour'), ['x', 'y']), texte('tour').getAttribute('text-anchor')]).toEqual([...proches([80, 12.8 + 3.2 / 2]), 'middle']);
    expect([...nombres(texte('cite'), ['x']), texte('cite').getAttribute('text-anchor')]).toEqual([...proches([40 - 3 / 2]), 'end']);
    expect([texte('bourg'), texte('cite')].map((t) => parseFloat(t.querySelector<SVGElement>('.nom')!.style.fontSize))).toEqual(proches([1.4 / 2, 1.8 / 2]));
  });

  it('le texte d’un nom, tenu ou non, ne porte que son nom (#5989)', () => {
    const racine = carteA({ ...VUE_D_ENSEMBLE, niveau: 2 });
    expect(['bourg', 'tour', 'cite'].map((id) => [...nomDe(racine, id).querySelectorAll('tspan')].map((t) => t.getAttribute('class')))).toEqual([['nom'], ['nom'], ['nom']]);
  });

  it('marque chaque lieu tenu d’un écu sur son symbole, centré sur son coin haut gauche, à la teinte de la faction de son tenant, celle des pions de ses compagnies ; un lieu sans tenant n’en porte aucun (#5989)', () => {
    const racine = carteA({ niveau: 1, centre: { x: 0.5, y: 0.5 } });
    const ecus = [...racine.querySelectorAll<SVGGElement>('.lieux > .lieu .tenant-du-lieu')];
    expect(ecus.map((g) => [g.closest<SVGGElement>('.lieu')!.dataset.lieu, g.dataset.tenant])).toEqual([['bourg', MONDE.lieux[0].tenant!.id], ['tour', MONDE.lieux[2].tenant!.id], ['cite', 'garde']]);
    const pions = document.createElement('div');
    pions.innerHTML = `<svg>${dessinerLesCompagnies(MONDE, 1, 1, { apercu: (c) => ({ nom: c.nom }), emblemes: MOTIFS.emblemes, choisie: null, rencontres: [] })}</svg>`;
    const teinteDuPion = (id: string) => [...pions.querySelector(`.pion-de-compagnie[data-compagnie="${id}"]`)!.classList].find((c) => c.startsWith('teinte-'));
    const teinteDeLEcu = (id: string) => [...lieuDe(racine, id).querySelector('.tenant-du-lieu')!.classList].find((c) => c.startsWith('teinte-'));
    expect([teinteDeLEcu('bourg'), teinteDeLEcu('cite')], 'la guilde des Lanciers, la ligue de la Garde').toEqual([teinteDuPion('lanciers'), teinteDuPion('garde')]);
    expect(teinteDeLEcu('tour'), 'l’ordre, sans compagnie, a sa propre teinte').not.toBe(teinteDeLEcu('bourg'));
    const cote = (LARGEUR_DU_SYMBOLE * 100) / 2;
    const [tx, ty] = lieuDe(racine, 'tour').querySelector('.tenant-du-lieu')!.getAttribute('transform')!.match(/-?[\d.]+/g)!.map(Number);
    const lEcu = cote * 0.36;
    expect([tx, ty - lEcu * 0.6], 'le milieu de l’écu au coin haut gauche de la marque').toEqual(proches([80 - cote / 2, 12.8 - cote / 2]));
    expect(lieuDe(racine, 'tour').querySelector('.tenant-du-lieu .ecu')!.getAttribute('d')).toMatch(new RegExp(`^M${-lEcu / 2} `));
  });

  it('un écran pose l’aperçu de chaque lieu au survol, à la place de son nom en titre, et dessine son calque sous les noms, sur les lieux (#5858)', () => {
    const racine = document.createElement('div');
    racine.innerHTML = dessinerLaCarte(MONDE, MOTIFS, VUE_D_ENSEMBLE, { apercuDuLieu: (l) => ({ nom: l.nom, nature: 'Lieu' }), calque: '<g class="calque-de-test"/>' });
    expect([JSON.parse(lieuDe(racine, 'gue').dataset.apercu!), lieuDe(racine, 'gue').querySelector('title')]).toEqual([{ nom: 'Le Gué', nature: 'Lieu' }, null]);
    expect([racine.querySelector('g.lieux')!.nextElementSibling!.getAttribute('class'), racine.querySelector('g.noms')!.previousElementSibling!.getAttribute('class')]).toEqual(['calque-de-test', 'calque-de-test']);
  });

  it('pose chaque dessin une fois, et chaque lieu à symbole le cite, centré sur sa position, large du symbole au niveau s’il y est nommé ; un lieu sans symbole garde son cercle', () => {
    const racine = carteA({ niveau: 1, centre: { x: 0.5, y: 0.5 } });
    expect([...racine.querySelectorAll('defs > symbol')].map((s) => [s.getAttribute('viewBox'), s.firstElementChild!.getAttribute('class')]))
      .toEqual([['0 0 50 40', 'dessin-tour'], ['0 0 50 40', 'dessin-cite']]);
    const cote = (LARGEUR_DU_SYMBOLE * 100) / 2;
    const haut = (cote * 40) / 50;
    const cite = (id: string) => racine.querySelector(lieuDe(racine, id).querySelector('use.symbole')!.getAttribute('href')!)!;
    expect(nombres(lieuDe(racine, 'tour').querySelector('use.symbole')!, ['x', 'y', 'width', 'height'])).toEqual(proches([80 - cote / 2, 12.8 - haut / 2, cote, haut]));
    expect([cite('tour').querySelector('path.dessin-tour'), cite('fort'), cite('cite').querySelector('rect.dessin-cite')]).toEqual([expect.anything(), cite('tour'), expect.anything()]);
    expect([lieuDe(racine, 'gue').querySelector('use'), nombres(lieuDe(racine, 'gue').querySelector('circle')!, ['cx', 'r'])]).toEqual([null, proches([50, cote / 4])]);
  });

  it('un lieu à symbole qui n’est pas nommé au niveau y est son symbole réduit, centré sur sa position ; entier à partir de son apparition (#5728)', () => {
    const symbole = (niveau: number) => lieuDe(carteA({ niveau, centre: { x: 0.5, y: 0.5 } }), 'fort');
    const reduit = ((LARGEUR_DU_SYMBOLE * 100) / 2) * ECHELLE_DU_LIEU_SANS_NOM;
    expect([nombres(symbole(1).querySelector('use.symbole')!, ['x', 'y', 'width', 'height']), symbole(1).querySelector('circle:not(.prise)')])
      .toEqual([proches([70 - reduit / 2, 38.4 - (reduit * 0.8) / 2, reduit, reduit * 0.8]), null]);
    const entier = (LARGEUR_DU_SYMBOLE * 100) / 4;
    expect(nombres(symbole(2).querySelector('use.symbole')!, ['x', 'width'])).toEqual(proches([70 - entier / 2, entier]));
  });

  it('dessine les noms après toutes les marques des lieux : aucune marque ne recouvre un nom (#5728)', () => {
    const racine = carteA({ niveau: 2, centre: { x: 0.5, y: 0.5 } });
    const [lieux, noms] = ['g.lieux', 'g.noms'].map((g) => racine.querySelector(g)!);
    expect([lieux.nextElementSibling, lieux.querySelectorAll('text').length, noms.querySelectorAll('use, circle').length, noms.querySelectorAll('text').length])
      .toEqual([noms, 0, 0, 4]);
  });

  it('marque chaque lieu du rang de son cartouche, et lui seul', () => {
    const racine = carteA(VUE_D_ENSEMBLE);
    expect(['ville', 'capitale'].map((rang) => [...racine.querySelectorAll<SVGGElement>(`.lieux > .lieu.${rang}`)].map((g) => g.dataset.lieu))).toEqual([['tour'], ['cite']]);
  });

  it('pose le ruban d’un nom en cartouche au rectangle que le plan donne, et le nom à sa largeur, divisés par le zoom du niveau (#5652)', () => {
    const racine = carteA({ niveau: 1, centre: { x: 0.5, y: 0.5 } });
    const ruban = (id: string) => nomDe(racine, id).querySelector('rect.cartouche')!;
    expect([ruban('tour').getAttribute('class'), ...nombres(ruban('tour'), ['x', 'y', 'width', 'height'])]).toEqual(['cartouche ville', ...proches([80 - 4 / 2, 12.8 + 2.56 / 2, 8 / 2, 1.92 / 2])]);
    expect([ruban('cite').getAttribute('class'), ...nombres(ruban('cite'), ['x', 'y', 'width', 'height'])]).toEqual(['cartouche capitale', ...proches([40 - 10 / 2, 51.2 - 1.6 / 2, 8 / 2, 2.56 / 2])]);
    const nom = (id: string) => nomDe(racine, id).querySelector('.nom')!;
    expect(['tour', 'cite'].map((id) => [Number(nom(id).getAttribute('textLength')), nom(id).getAttribute('lengthAdjust')])).toEqual([[expect.closeTo(6 / 2, 9), 'spacing'], [expect.closeTo(6 / 2, 9), 'spacing']]);
    expect([nomDe(racine, 'bourg').querySelector('rect'), nom('bourg').getAttribute('textLength')], 'un nom sans cartouche, sans ruban ni largeur imposée').toEqual([null, null]);
  });

  it('chaque lieu porte sa prise, un disque large d’un symbole au niveau centré sur sa position ; le lieu choisi, marqué, son anneau sous son symbole', () => {
    const racine = document.createElement('div');
    racine.innerHTML = dessinerLaCarte(MONDE, MOTIFS, { niveau: 1, centre: { x: 0.5, y: 0.5 } }, { choisi: 'gue' });
    const cote = (LARGEUR_DU_SYMBOLE * 100) / 2;
    expect(nombres(lieuDe(racine, 'tour').querySelector('.prise')!, ['cx', 'cy', 'r'])).toEqual(proches([80, 12.8, cote / 2]));
    expect([...racine.querySelectorAll<SVGGElement>('.lieu.choisi')].map((g) => g.dataset.lieu)).toEqual(['gue']);
    expect([...racine.querySelectorAll('.anneau-du-lieu')].map((c) => c.closest<SVGGElement>('.lieu')!.dataset.lieu)).toEqual(['gue']);
  });

  it('à l’échelle que l’écran donne, chaque nom se réduit autour de son ancre ; le symbole garde sa taille (#5858)', () => {
    const racine = document.createElement('div');
    racine.innerHTML = dessinerLaCarte(MONDE, MOTIFS, { niveau: 1, centre: { x: 0.5, y: 0.5 } }, { echelle: 0.5 });
    const [ax, ay] = [20 + 3 / 2, 19.2 - 1.28 / 2];
    const g = nomDe(racine, 'bourg').firstElementChild!;
    expect([g.tagName, g.getAttribute('transform'), ...nombres(g.querySelector('text')!, ['x', 'y'])]).toEqual(['g', `matrix(0.5 0 0 0.5 ${ax * 0.5} ${ay * 0.5})`, ...proches([ax, ay])]);
    expect(nombres(lieuDe(racine, 'tour').querySelector('use.symbole')!, ['width'])).toEqual(proches([(LARGEUR_DU_SYMBOLE * 100) / 2]));
  });

  it('un nom au-dessus de son lieu se réduit autour de son pivot, le haut du symbole à l’aplomb du lieu : il y reste collé (#5994)', () => {
    const racine = document.createElement('div');
    const niveau = MONDE.niveaux.length - 1;
    racine.innerHTML = dessinerLaCarte(MONDE, MOTIFS, { niveau, centre: { x: 0.7, y: 0.6 } }, { echelle: 0.5 });
    const z = MONDE.niveaux[niveau];
    const [px, py] = [70, 0.6 * 64 - (0.03 * 64) / z];
    expect(nomDe(racine, 'fort').firstElementChild!.getAttribute('transform')).toBe(`matrix(0.5 0 0 0.5 ${px * 0.5} ${py * 0.5})`);
  });
});

describe('la teinte de chaque faction (`teintesDesFactions`), la même pour ses compagnies et ses lieux (#5858, #5989)', () => {
  const [LANCIERS, GARDE] = MONDE.compagnies;
  const ORDRE = MONDE.lieux[2].tenant!.id;

  it('le rang de la faction parmi celles des compagnies et des tenants des lieux, triées par id ; sans faction, la sienne', () => {
    const teinte = teintesDesFactions(MONDE);
    const rang = [LANCIERS.faction!.id, GARDE.faction!.id, ORDRE].sort();
    expect([LANCIERS.faction, GARDE.faction, { id: ORDRE }, null].map(teinte)).toEqual([...[LANCIERS.faction!.id, GARDE.faction!.id, ORDRE].map((id) => `teinte-${rang.indexOf(id)}`), 'sans-faction']);
  });

  it('douze factions, douze teintes que `pions.css` peint chacune d’une couleur propre ; la treizième revient à la première (MyEdO/game#5958)', () => {
    const factions = Array.from({ length: 13 }, (_, i) => ({ id: `f${String(i).padStart(2, '0')}` }));
    const compagnies = factions.slice(0, 7).map((f, i) => ({ ...LANCIERS, id: `c${i}` as never, faction: { ...LANCIERS.faction!, id: f.id as never } }));
    const lieux = factions.slice(7).map((f, i) => ({ ...MONDE.lieux[0], id: `l${i}`, tenant: { genre: 'faction' as const, id: f.id, nom: null } }));
    const teintes = factions.map(teintesDesFactions({ compagnies, lieux }));
    expect(teintes).toEqual([...Array.from({ length: 12 }, (_, i) => `teinte-${i}`), 'teinte-0']);
    const css = readFileSync('hotes/pions/pions.css', 'utf8');
    const couleurs = teintes.slice(0, 12).map((t) => new RegExp(`\\.${t} \\{ --teinte: (#[0-9a-f]{6}); \\}`).exec(css)?.[1]);
    expect(new Set(couleurs).size, `couleurs : ${couleurs.join(', ')}`).toBe(12);
    expect(couleurs.every((c) => c !== undefined)).toBe(true);
  });
});

describe('le sol de la carte du monde des pions, le même à tous les niveaux (#5630, #5858)', () => {
  it('dessine le décor sous les routes : ses fragments tels quels, puis chaque pose à la largeur d’un symbole à son échelle sur la carte, retournée en miroir autour de son axe, son dessin posé une fois', () => {
    const racine = solA();
    const decor = racine.querySelector('svg.sol-de-la-carte > g.decor')!;
    expect([decor.nextElementSibling?.getAttribute('class'), decor.querySelector('path.fixture-lac')?.getAttribute('d')]).toEqual(['routes', 'M10 10L20 10L15 20Z']);
    const cote = LARGEUR_DU_SYMBOLE * 100;
    const [une, miroir] = [...decor.querySelectorAll('use')];
    expect([racine.querySelectorAll('defs > symbol').length, racine.querySelector(une.getAttribute('href')!)!.querySelector('path.dessin-tour'), ...nombres(une, ['x', 'y', 'width', 'height']), une.getAttribute('transform')])
      .toEqual([1, expect.anything(), ...proches([30 - cote / 2, 25.6 - (cote * 0.8) / 2, cote, cote * 0.8]), null]);
    expect([...nombres(miroir, ['x', 'width']), miroir.getAttribute('transform')]).toEqual([...proches([60 - cote / 4, cote / 2]), 'matrix(-1 0 0 1 120 0)']);
  });

  it('dessine un segment par route, d’un lieu à l’autre', () => {
    const segments = [...solA().querySelectorAll<SVGLineElement>('line.route')];
    expect(segments.map((l) => l.dataset.route)).toEqual(['bourg-gue', 'gue-tour']);
    const cercle = (id: string) => lieuDe(carteA(VUE_D_ENSEMBLE), id).querySelector('circle')!;
    expect(attributs(segments[0], ['x1', 'y1'])).toEqual(attributs(cercle('bourg'), ['cx', 'cy']));
    expect(attributs(segments[0], ['x2', 'y2'])).toEqual(attributs(cercle('gue'), ['cx', 'cy']));
  });
});

describe('l’emblème d’un lieu sur la carte (#5638)', () => {
  /** La carte au premier niveau, la cité à l'emblème de fixture. */
  function carteAvecEmbleme() {
    const racine = document.createElement('div');
    const monde = { ...MONDE, lieux: MONDE.lieux.map((l) => (l.id === 'cite' ? { ...l, embleme: EMBLEME_DE_FIXTURE } : l)) };
    racine.innerHTML = dessinerLaCarte(monde, MOTIFS, VUE_D_ENSEMBLE);
    return racine;
  }

  it('le lieu à emblème le montre en pastille au coin de sa marque, son dessin posé une fois en symbole', () => {
    const racine = carteAvecEmbleme();
    const pastille = lieuDe(racine, 'cite').querySelector('.embleme-du-lieu')!;
    const symbole = racine.querySelector(`defs > symbol#${pastille.querySelector('use')!.getAttribute('href')!.slice(1)}`)!;
    expect([pastille.getAttribute('data-embleme'), symbole.querySelectorAll('rect.dessin-blason').length]).toEqual([EMBLEME_DE_FIXTURE, 1]);
  });

  it('un lieu sans emblème n’en montre aucun', () => {
    const racine = carteAvecEmbleme();
    expect(['bourg', 'gue', 'tour', 'fort'].map((id) => lieuDe(racine, id).querySelectorAll('.embleme-du-lieu').length)).toEqual([0, 0, 0, 0]);
  });
});
