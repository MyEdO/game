// @vitest-environment jsdom
import { afterAll, describe, expect, it } from 'vitest';
import { terrainEnVue, type TerrainEnVue } from '../../src/hote/projection';
import { lumiereDeLaScene, solDuTerrain, terrainDuPourtour } from '../../src/noyau/index';
import { partieDuScenario } from './partie.testkit';
import { dessinerLePlateau } from './plateau';
import { terrainDeTest } from './plateau.testkit';

/**
 * Le plateau de « La salle et le réduit » à l'ouverture du combat, écrit depuis le plan du scénario :
 *
 * ```
 *        0 1 2 3 4 5 6 7
 *          ‾ ‾ ⌒ ‾ ‾
 *     0  . |t . . b . |r r
 *     1  . |. . . . . ]r c
 *     2  . |. . . . . |r r
 *     3  . |. . . . T |r r
 *          ‾ ‾ ‾ ‾ ‾   ‾ ‾
 *     4  . . . . . . . .
 * ```
 */
const o = partieDuScenario('salle-et-reduit', 7, 'auto');
afterAll(() => o.partie.fermer());
const terrain = terrainEnVue(o.partie.etat());
const racine = document.createElement('div');
racine.innerHTML = dessinerLePlateau(terrain).svg;
const cles = (selecteur: string) => [...racine.querySelectorAll<SVGElement>(selecteur)].map((e) => e.dataset.cle).sort();

describe('le plateau des pions d’une salle murée (#5200)', () => {
  it('contient exactement les vingt cases de la salle, x 1 à 5 et y 0 à 3 ; le réduit et le dehors n’y sont pas', () => {
    const salle = [1, 2, 3, 4, 5].flatMap((x) => [0, 1, 2, 3].map((y) => `${x},${y}`));
    expect(cles('.case')).toEqual(salle.sort());
  });

  it('contient exactement les arêtes de la salle : la porte ouverte au nord, la porte fermée à l’est, seize pans de mur', () => {
    const aretes = [...racine.querySelectorAll<SVGElement>('.arete')].map((e) => [e.dataset.cle, e.dataset.piece]);
    expect(aretes.filter(([, piece]) => piece !== 'mur').sort()).toEqual([['3,0,N,0', 'porte-ouverte'], ['5,1,E,0', 'porte-fermee']]);
    expect(aretes.filter(([, piece]) => piece === 'mur')).toHaveLength(16);
    expect(aretes).toHaveLength(18);
  });

  it('contient exactement le tonneau, la table et la bourse posée, chacun à sa case ; pas le coffre du réduit', () => {
    expect(terrain.decors.map((e) => [e.id, e.pos]).sort()).toEqual([
      ['bourse-posee', [4, 0, 0]],
      ['table-de-la-salle', [5, 3, 0]],
      ['tonneau-de-la-salle', [1, 0, 0]],
    ]);
    expect(cles('.decor')).toEqual(['bourse-posee', 'table-de-la-salle', 'tonneau-de-la-salle']);
  });
});

/** Un hors-carte sans sol, pour qui ne regarde que les cases. */
const SANS_SOL: TerrainEnVue['horsCarte'] = { sol: null, fonduCases: 6, penombre: '#0f1013' };

describe('les buts au sol de l’objectif (MyEdO/game#5215)', () => {
  it('le nom se couche au milieu du bord sud du but, à la hauteur de son plancher', () => {
    const pose = (hauteurM: number) => {
      const el = document.createElement('div');
      const plateau = dessinerLePlateau(terrainDeTest({ w: 3, h: 2, metresParCase: 2, palier: 1, zoneJouable: { x: 0, y: 0, w: 3, h: 2 }, aretes: [], motifs: {}, decors: [], lueurs: [], horsCarte: SANS_SOL, buts: [{ cases: [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0]], camp: null, banniere: null, nom: 'Puits', objets: [] }], cases: Array.from({ length: 6 }, () => ({ terrain: 'sol', teintes: ['#888', '#777'] as [string, string], bati: false, hauteurM, vue: 2 as const })) }));
      el.innerHTML = plateau.svg;
      return { transform: el.querySelector('.nom-du-but')!.getAttribute('transform'), milieu: plateau.projete(0.5, 1.5, hauteurM) };
    };
    for (const hauteurM of [0, 4]) {
      const { transform, milieu: [x, y] } = pose(hauteurM);
      expect(transform).toBe(`matrix(1,0.5,0,1,${x},${y})`);
    }
  });

  it('chaque case du but à la teinte de son camp, son contour sans trait entre ses cases, son nom échappé une fois ; rien sans but', () => {
    const dessine = (buts: TerrainEnVue['buts']) => {
      const el = document.createElement('div');
      el.innerHTML = dessinerLePlateau(terrainDeTest({ w: 4, h: 1, metresParCase: 2, palier: 1, zoneJouable: { x: 0, y: 0, w: 4, h: 1 }, aretes: [], motifs: {}, decors: [], lueurs: [], horsCarte: SANS_SOL, buts, cases: Array.from({ length: 4 }, (_, x) => ({ terrain: 'sol', teintes: ['#888', '#777'] as [string, string], bati: false, hauteurM: x === 1 ? 1 : 0, vue: 2 as const })) })).svg;
      return el;
    };
    const el = dessine([{ cases: [[0, 0, 0], [1, 0, 0]], camp: 'groupe', banniere: null, nom: 'Le <puits>', objets: [] }, { cases: [[3, 0, 0]], camp: null, banniere: null, nom: null, objets: [] }]);
    const marques = [...el.querySelectorAll<SVGElement>('.but')];
    expect(marques.map((m) => [m.dataset.cle, m.dataset.camp]).sort()).toEqual([['0,0', 'groupe'], ['1,0', 'groupe'], ['3,0', '']]);
    const cotes = (cle: string) => marques.find((m) => m.dataset.cle === cle)!.lastElementChild!.getAttribute('d')!.split('M').length - 1;
    expect([cotes('0,0'), cotes('1,0'), cotes('3,0')]).toEqual([3, 3, 4]);
    expect([...el.querySelectorAll('.nom-du-but')].map((n) => n.textContent)).toEqual(['Le <puits>']);
    expect(dessine([]).querySelector('.but, .nom-du-but')).toBeNull();
  });

  it('l’objet à prendre se montre en pastille, sans son nom, un lieu tenu porte le sien', () => {
    const but = (icone: string | null): TerrainEnVue['buts'][number] => ({ cases: [[0, 0, 0]], camp: null, banniere: null, nom: 'Coffre', objets: icone ? [{ icone, pos: [0, 0, 0] }] : [] });
    const peint = (icone: string | null) => dessinerLePlateau(terrainDeTest({ w: 1, h: 1, metresParCase: 2, palier: 1, zoneJouable: { x: 0, y: 0, w: 1, h: 1 }, aretes: [], motifs: {}, decors: [], lueurs: [], horsCarte: SANS_SOL, buts: [but(icone)], cases: [{ terrain: 'sol', teintes: ['#888', '#777'] as [string, string], bati: false, hauteurM: 0, vue: 2 as const }] })).svg;
    expect([peint('objet/sac'), peint(null)].map((svg) => [svg.includes('objet-du-but'), svg.includes('>Coffre</text>')])).toEqual([[true, false], [false, true]]);
  });
});

describe('les nappes au sol d’une scène à cases : une zone qui dure, la visée d’un adversaire', () => {
  it('chaque case à la teinte de sa zone, son contour sans trait entre ses cases ; la visée adverse en menace ; rien sans nappe', () => {
    const dessine = (nappes: TerrainEnVue['nappes']) => {
      const el = document.createElement('div');
      el.innerHTML = dessinerLePlateau(terrainDeTest({ w: 4, h: 1, metresParCase: 2, palier: 1, zoneJouable: { x: 0, y: 0, w: 4, h: 1 }, aretes: [], motifs: {}, decors: [], lueurs: [], horsCarte: SANS_SOL, nappes, cases: Array.from({ length: 4 }, (_, x) => ({ terrain: 'sol', teintes: ['#888', '#777'] as [string, string], bati: false, hauteurM: x === 1 ? 1 : 0, vue: 2 as const })) })).svg;
      return el;
    };
    const el = dessine([{ cases: [[0, 0, 0], [1, 0, 0], [2, 0, 0]], couleur: '#123456' }, { cases: [[3, 0, 0]], couleur: null }]);
    const nappe = (cle: string) => el.querySelector<SVGElement>(`.nappe-de-cases[data-cle="${cle}"]`)!;
    expect(['0,0', '3,0'].map((cle) => [nappe(cle).getAttribute('style'), nappe(cle).classList.contains('menace')])).toEqual([['color:#123456', false], [null, true]]);
    expect(['0,0', '1,0', '2,0', '3,0'].map((cle) => nappe(cle).querySelector('.bord')!.getAttribute('d')!.split('M').length - 1)).toEqual([3, 2, 3, 4]);
    expect(!!nappe('1,0').closest('.levee'), 'la case haute la porte à sa hauteur').toBe(true);
    expect(dessine([]).querySelector('.nappe-de-cases')).toBeNull();
  });
});

describe('le sol du plateau (#6426)', () => {
  /** Une rangée de vingt cases d'un même terrain, bâti ou non, de tons `teintes`. */
  const sol = (teintes: [string, string], bati: boolean) => {
    const el = document.createElement('div');
    el.innerHTML = dessinerLePlateau(terrainDeTest({ w: 20, h: 1, metresParCase: 2, palier: 1, zoneJouable: { x: 0, y: 0, w: 20, h: 1 }, aretes: [], motifs: {}, decors: [], lueurs: [], horsCarte: SANS_SOL, cases: Array.from({ length: 20 }, () => ({ terrain: 'sol', teintes, bati, hauteurM: 0, vue: 2 as const })) })).svg;
    return el;
  };
  const canal = (hex: string, k: number) => parseInt(hex.slice(1 + 2 * k, 3 + 2 * k), 16);

  it('peint d’un seul tenant, entre ses deux tons, les cases d’un même sol, sans trait de case', () => {
    const nappes = [...sol(['#4a7536', '#3a5c28'], false).querySelectorAll('.tapis')];
    expect(nappes).toHaveLength(1);
    for (const k of [0, 1, 2]) expect(canal(nappes[0].getAttribute('fill')!, k)).toSatisfy((v: number) => v < canal('#4a7536', k) && v > canal('#3a5c28', k));
    expect(nappes[0].getAttribute('d')!.split('M')).toHaveLength(21);
    expect(nappes[0].getAttribute('stroke')).toBeNull();
  });

  it('voile une case explorée hors de vue, d’un seul voile pour toutes', () => {
    const el = document.createElement('div');
    el.innerHTML = dessinerLePlateau(terrainDeTest({ w: 20, h: 1, metresParCase: 2, palier: 1, zoneJouable: { x: 0, y: 0, w: 20, h: 1 }, aretes: [], motifs: {}, decors: [], lueurs: [], horsCarte: SANS_SOL, cases: Array.from({ length: 20 }, (_, x) => ({ terrain: 'sol', teintes: ['#a7a39d', '#7c7872'] as [string, string], bati: true, hauteurM: 0, vue: x < 15 ? 1 as const : 2 as const })) })).svg;
    const voiles = [...el.querySelectorAll('.voilees')];
    expect(voiles.map((v) => [v.getAttribute('opacity'), v.getAttribute('d')!.split('M').length - 1])).toEqual([['0.18', 15]]);
  });

  it('pose la lueur d’une source sur le sol des cases, sous ce qui s’y dresse, et sur le dessus des cases levées à sa portée, au même point du plan, de la couleur de la source', () => {
    const el = document.createElement('div');
    const cases = [0, 2, 20, 0, 0, 0, 0, 2].map((hauteurM) => ({ terrain: 'sol', teintes: ['#a7a39d', '#7c7872'] as [string, string], bati: true, hauteurM, vue: 2 as const }));
    el.innerHTML = dessinerLePlateau(terrainDeTest({ w: 8, h: 1, metresParCase: 2, palier: 1, zoneJouable: { x: 0, y: 0, w: 8, h: 1 }, aretes: [], motifs: {}, horsCarte: SANS_SOL, cases,
      decors: [{ id: 'caisse', genre: 'prop', nom: null, pos: [0, 0, 0], faces: null, dessin: null, piedM: 0 }], lueurs: [{ x: 0, y: 0, rayonCases: 3, couleur: '#ff9a3a' }] })).svg;
    const ordre = [...el.querySelectorAll('.case, .lueur, .bloc, .decor')].map((e) => e.closest('.levee') ? `${e.getAttribute('class')} levée` : e.getAttribute('class'));
    expect(ordre.slice(0, 6), 'les cases au sol, puis la lueur').toEqual(['case', 'case', 'case', 'case', 'case', 'lueur']);
    expect(ordre.slice(6).sort(), 'trois blocs, une seule case levée éclairée').toEqual(['bloc', 'bloc', 'bloc', 'case levée', 'case levée', 'case levée', 'decor', 'lueur levée']);
    const [auSol, enHaut] = [...el.querySelectorAll('.lueur')];
    const eclairee = el.querySelector('.case[data-cle="1,0"]')!;
    expect(enHaut!.closest('.levee'), 'la lueur monte avec sa case').toBe(eclairee.closest('.levee'));
    expect([enHaut!.getAttribute('d'), enHaut!.getAttribute('fill')], 'le dessus de la case, au dégradé de la lueur au sol').toEqual([eclairee.getAttribute('d'), auSol!.getAttribute('fill')]);
    const degrade = el.querySelector(auSol!.getAttribute('fill')!.slice(4, -1))!;
    expect(degrade.getAttribute('gradientUnits'), 'un dégradé posé au plan, non à chaque tracé').toBe('userSpaceOnUse');
    expect(new Set([...degrade.querySelectorAll('stop')].map((e) => e.getAttribute('stop-color')))).toEqual(new Set(['#ff9a3a']));
  });

  it('unit les lueurs en une seule couche en écran, pleine dans l’obscurité, faible en plein jour : dix lanternes n’éclairent pas plus qu’une', () => {
    const couche = (palier: number, n: number) => {
      const el = document.createElement('div');
      el.innerHTML = dessinerLePlateau(terrainDeTest({ w: 2, h: 1, metresParCase: 2, palier, zoneJouable: { x: 0, y: 0, w: 2, h: 1 }, aretes: [], motifs: {}, horsCarte: SANS_SOL, decors: [], cases: [0, 0].map((hauteurM) => ({ terrain: 'sol', teintes: ['#a7a39d', '#7c7872'] as [string, string], bati: true, hauteurM, vue: 2 as const })),
        lueurs: Array.from({ length: n }, () => ({ x: 0, y: 0, rayonCases: 3, couleur: '#ff9a3a' })) })).svg;
      const couches = [...el.querySelectorAll<SVGGElement>('.lueurs')];
      return couches.map((g) => [Number(g.getAttribute('opacity')), g.children.length > 0, el.querySelectorAll('.lueur').length]);
    };
    expect([couche(0, 1), couche(0, 10), couche(1, 0)]).toEqual([[[0.9, true, 1]], [[0.9, true, 10]], []]);
    expect(couche(1, 10)[0][0]).toBeLessThan(0.3);
  });

  it('dessine un décor qui a son dessin à sa case, dans le cadre de son repère, au lieu de son volume ; un dessin posé deux fois n’est défini qu’une', () => {
    const dessin = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-90 -200 180 220"><path class="dessin-d-epreuve" d="M0,0L0,-100"/></svg>';
    const el = document.createElement('div');
    el.innerHTML = dessinerLePlateau(terrainDeTest({ w: 2, h: 1, metresParCase: 2, palier: 1, zoneJouable: { x: 0, y: 0, w: 2, h: 1 }, aretes: [], motifs: {}, horsCarte: SANS_SOL, lueurs: [], cases: [0, 0].map((hauteurM) => ({ terrain: 'sol', teintes: ['#a7a39d', '#7c7872'] as [string, string], bati: true, hauteurM, vue: 2 as const })),
      decors: ['dessine', 'redessine'].map((id, x) => ({ id, genre: 'prop', nom: null, pos: [x, 0, 0] as [number, number, number], faces: null, dessin: { svg: dessin, miroir: false, ancre: [x, 0] as [number, number] }, piedM: 0 })) })).svg;
    const renvois = ['dessine', 'redessine'].map((id) => el.querySelector(`.decor[data-cle="${id}"] use`)!.getAttribute('href')!);
    expect(renvois[0]).toBe(renvois[1]);
    const imbrique = el.querySelector(`${renvois[0]} > svg`)!;
    expect(imbrique.querySelector('.dessin-d-epreuve')).not.toBeNull();
    expect(['x', 'y', 'width', 'height'].map((a) => imbrique.getAttribute(a))).toEqual(['-90', '-200', '180', '220']);
    expect(el.querySelectorAll('.dessin-d-epreuve')).toHaveLength(1);
  });

  it('pose le dessin d’une pièce d’arête au milieu de son arête : tel quel le long de x, retourné et à l’ombre le long de y, teint de sa palette', () => {
    const dessin = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-40 -120 80 140"><path class="pan-d-epreuve" fill="var(--corps, #000)" d="M-23,-11L23,11"/></svg>';
    const arete = (cle: string, milieu: { x: number; y: number }, sens: { x: number; y: number }) =>
      ({ cle, cases: [], milieu, sens, pied: 0, piece: 'mur' as const, famille: 'colombage' as const, palette: { corps: '#a1b2c3' }, dessin: { piece: dessin, mur: dessin }, etages: 1 });
    const el = document.createElement('div');
    el.innerHTML = dessinerLePlateau(terrainDeTest({ w: 2, h: 2, metresParCase: 2, palier: 1, zoneJouable: { x: 0, y: 0, w: 2, h: 2 }, motifs: {}, horsCarte: SANS_SOL, lueurs: [], decors: [],
      cases: Array.from({ length: 4 }, () => ({ terrain: 'sol', teintes: ['#a7a39d', '#7c7872'] as [string, string], bati: true, hauteurM: 0, vue: 2 as const })),
      aretes: [arete('le-long-de-x', { x: 1, y: 0.5 }, { x: 1, y: 0 }), arete('le-long-de-y', { x: 0.5, y: 1 }, { x: 0, y: 1 })] })).svg;
    const pose = (cle: string) => el.querySelector(`.arete[data-cle="${cle}"] > g`)!;
    const echelle = (g: Element) => Number(/scale\((-?[\d.]+),/.exec(g.getAttribute('transform')!)![1]);
    for (const cle of ['le-long-de-x', 'le-long-de-y']) {
      expect(el.querySelector(`${pose(cle).querySelector('use')!.getAttribute('href')} .pan-d-epreuve`), cle).not.toBeNull();
      expect(pose(cle).getAttribute('style'), cle).toContain('--corps:#a1b2c3');
    }
    expect(echelle(pose('le-long-de-x'))).toBeGreaterThan(0);
    expect(pose('le-long-de-x').hasAttribute('filter')).toBe(false);
    expect(el.querySelectorAll('.pan-d-epreuve'), 'le dessin défini une fois pour ses deux poses').toHaveLength(1);
    expect(echelle(pose('le-long-de-y'))).toBe(-echelle(pose('le-long-de-x')));
    expect(el.querySelector(pose('le-long-de-y').getAttribute('filter')!.replace(/^url\((#[^)]+)\)$/, '$1'))!.tagName).toBe('filter');
  });

  it('dresse une arête à son pied et pose un décor à son pied, chacun assombri de la pénombre hors de la zone jouable, sans transparence', () => {
    /** Une dalle posée à son pied, à un mètre. */
    const volume = [{ sommets: [[0.5, -0.5, 1], [1.5, -0.5, 1], [1.5, 0.5, 1], [0.5, 0.5, 1]] as [number, number, number][], couleur: '#806040', mur: null }];
    const el = document.createElement('div');
    el.innerHTML = dessinerLePlateau(terrainDeTest({ w: 6, h: 1, metresParCase: 2, palier: 1, zoneJouable: { x: 0, y: 0, w: 3, h: 1 }, motifs: {}, horsCarte: { sol: null, fonduCases: 4, penombre: '#0a0b0c' }, lueurs: [],
      cases: Array.from({ length: 6 }, () => ({ terrain: 'sol', teintes: ['#a7a39d', '#7c7872'] as [string, string], bati: true, hauteurM: 0, vue: 2 as const })),
      aretes: [[0, 'au-sol'], [3, 'sur-la-courtine'], [4, 'hors-zone']].map(([x, cle]) => ({ cle: String(cle), cases: [], milieu: { x: Number(x), y: -0.5 }, sens: { x: 1, y: 0 }, pied: cle === 'sur-la-courtine' ? 4 : 0, piece: 'mur' as const, famille: 'colombage' as const, palette: {}, dessin: null, etages: 1 })),
      decors: [
        ...[[1, 'pose', 0], [2, 'sur-la-table', 1], [5, 'perdu', 0]].map(([x, id, piedM]) => ({ id: String(id), genre: 'prop' as const, nom: null, pos: [Number(x), 0, 0] as [number, number, number], faces: null, dessin: null, piedM: Number(piedM) })),
        { id: 'dessine', genre: 'prop', nom: null, pos: [1, 0, 0], faces: volume, dessin: { svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><rect width="8" height="8"/></svg>', miroir: false, ancre: [1, 0] }, piedM: 1 },
        { id: 'en-volume', genre: 'prop', nom: null, pos: [1, 0, 0], faces: volume, dessin: null, piedM: 1 },
      ] })).svg;
    const leve = (e: Element) => Number(/translate\(0,(-?[\d.]+)\)/.exec(e.getAttribute('transform') ?? '')?.[1] ?? 0);
    const [arete, decor] = [(cle: string) => el.querySelector(`.arete[data-cle="${cle}"]`)!, (cle: string) => el.querySelector(`.decor[data-cle="${cle}"]`)!];
    expect(leve(arete('au-sol'))).toBe(0);
    expect(leve(arete('sur-la-courtine')), 'quatre mètres, deux cases de deux mètres : deux pans d’arête').toBe(-80);
    expect(leve(decor('pose'))).toBe(0);
    expect(leve(decor('sur-la-table'))).toBe(-20);
    expect(leve(decor('dessine')), 'son dessin levé avec son sol').toBe(-20);
    expect(leve(decor('en-volume')), 'ses faces portent déjà leur hauteur').toBe(0);
    expect([arete('au-sol'), decor('pose'), decor('sur-la-table')].map((e) => e.hasAttribute('filter'))).toEqual([false, false, false]);
    const voile = (e: Element) => el.querySelector(`filter.voile${/^url\((#[^)]+)\)$/.exec(e.getAttribute('filter')!)![1]} feFlood`)!;
    for (const e of [arete('hors-zone'), decor('perdu')]) {
      expect(e.hasAttribute('opacity'), 'opaque').toBe(false);
      expect(voile(e).getAttribute('flood-color')).toBe('#0a0b0c');
    }
    expect(Number(voile(arete('hors-zone')).getAttribute('flood-opacity'))).toBeGreaterThan(0);
    expect(Number(voile(decor('perdu')).getAttribute('flood-opacity'))).toBeGreaterThan(Number(voile(arete('hors-zone')).getAttribute('flood-opacity')));
  });

  it('couvre le dessus d’une case et chaque étage des flancs d’un bloc de la tuile de motif de leur terrain, aux tons de la case', () => {
    const motif = (classe: string) => `<rect class="${classe}" width="64" height="64" fill="var(--teinte)"/>`;
    const el = document.createElement('div');
    el.innerHTML = dessinerLePlateau(terrainDeTest({ w: 2, h: 1, metresParCase: 2, palier: 1, zoneJouable: { x: 0, y: 0, w: 2, h: 1 }, aretes: [], horsCarte: SANS_SOL, lueurs: [], decors: [],
      motifs: { carrelage: { dessus: motif('dessus-d-epreuve') }, maconnerie: { flanc: motif('flanc-d-epreuve') } },
      cases: [{ terrain: 'carrelage', teintes: ['#a7a39d', '#7c7872'], bati: true, hauteurM: 0, vue: 2 }, { terrain: 'maconnerie', teintes: ['#a7a39d', '#7c7872'], bati: true, hauteurM: 8, vue: 2 }] })).svg;
    const symbole = (classe: string) => el.querySelector(`symbol:has(.${classe})`)!;
    const poses = (classe: string) => [...el.querySelectorAll(`use[href="#${symbole(classe).id}"]`)];
    expect(symbole('dessus-d-epreuve').getAttribute('viewBox')).toBe('0 0 64 64');
    const pavage = el.querySelector(el.querySelector('.tapis')!.getAttribute('fill')!.slice(4, -1))!;
    expect(pavage.tagName.toLowerCase()).toBe('pattern');
    expect(pavage.getAttribute('style')).toMatch(/--clair:#a7a39d;--sombre:#7c7872;--teinte:#/);
    expect(poses('dessus-d-epreuve').map((u) => u.closest('pattern'))).toEqual([pavage]);
    const pans = [...el.querySelectorAll('.bloc .flanc')].map((p) => el.querySelector(p.getAttribute('fill')!.slice(4, -1))!);
    expect(new Set(pans).size, 'un pavage par flanc vu').toBe(2);
    expect(poses('flanc-d-epreuve').map((u) => u.closest('pattern')), 'chacun de la tuile de flanc').toEqual([...new Set(pans)]);
  });

  it('peint d’un seul tracé et d’une seule copie de la tuile les cases au sol de même teinte, et de motifs partagés les flancs d’un même mur', () => {
    const motif = '<rect width="64" height="64" fill="var(--teinte)"/>';
    const dessine = (w: number) => {
      const el = document.createElement('div');
      const teintes: [string, string] = ['#a7a39d', '#7c7872'];
      el.innerHTML = dessinerLePlateau(terrainDeTest({ w, h: 2, metresParCase: 2, palier: 1, zoneJouable: { x: 0, y: 0, w, h: 2 }, aretes: [], horsCarte: SANS_SOL, lueurs: [], decors: [],
        motifs: { mur: { dessus: motif, flanc: motif } },
        cases: Array.from({ length: 2 * w }, (_, i) => ({ terrain: 'mur', teintes, bati: true, hauteurM: i < w ? 0 : 8, vue: 2 })) })).svg;
      return el;
    };
    const [petit, grand] = [dessine(40), dessine(120)];
    expect(petit.querySelectorAll('.case')).toHaveLength(80);
    expect(petit.querySelectorAll('.tapis').length).toBeLessThan(40);
    expect(grand.querySelectorAll('.tapis').length, 'une carte plus grande ne pose pas plus de tracés').toBeLessThanOrEqual(petit.querySelectorAll('.tapis').length + 3);
    const flancs = (el: HTMLElement) => new Set([...el.querySelectorAll('.flanc')].map((f) => f.getAttribute('fill'))).size;
    expect(flancs(grand), 'ni plus de motifs de flanc').toBe(flancs(petit));
  });

  it('pose la tuile du sommet du flanc sur l’étage du haut de chacun des deux flancs vus, celle du flanc sur les autres', () => {
    const motif = (classe: string) => `<rect class="${classe}" width="64" height="64" fill="var(--teinte)"/>`;
    const el = document.createElement('div');
    el.innerHTML = dessinerLePlateau(terrainDeTest({ w: 2, h: 1, metresParCase: 2, palier: 1, zoneJouable: { x: 0, y: 0, w: 2, h: 1 }, aretes: [], horsCarte: SANS_SOL, lueurs: [], decors: [],
      motifs: { motte: { flanc: motif('corps-d-epreuve'), 'flanc-haut': motif('sommet-d-epreuve') } },
      cases: [{ terrain: 'motte', teintes: ['#a7a39d', '#7c7872'], bati: false, hauteurM: 0, vue: 2 }, { terrain: 'motte', teintes: ['#a7a39d', '#7c7872'], bati: false, hauteurM: 8, vue: 2 }] })).svg;
    const pans = (classe: string) => {
      const symbole = `use[href="#${el.querySelector(`symbol:has(.${classe})`)!.id}"]`;
      return [...el.querySelectorAll('.bloc .flanc')].filter((f) => el.querySelector(f.getAttribute('fill')!.slice(4, -1))!.querySelector(symbole));
    };
    expect([pans('sommet-d-epreuve').length, pans('corps-d-epreuve').length]).toEqual([2, 2]);
    const haut = (f: Element) => Math.min(...[...f.getAttribute('d')!.matchAll(/,(-?[\d.]+)/g)].map((m) => Number(m[1])));
    for (const [i, sommet] of pans('sommet-d-epreuve').entries()) expect(haut(sommet), 'aucun étage au-dessus du sommet').toBeLessThan(haut(pans('corps-d-epreuve')[i]));
  });

  it('borde les cases jouables d’un liseré', () => {
    expect(sol(['#4a7536', '#3a5c28'], false).querySelectorAll('.lisere')).toHaveLength(1);
  });
});

describe('la zone jouable du plateau (#6441)', () => {
  /** Un plateau de 4 × 3 cases dont seules (1, 1) et (2, 1) se jouent, le reste en lisière. */
  const el = document.createElement('div');
  el.innerHTML = dessinerLePlateau(terrainDeTest({ w: 4, h: 3, metresParCase: 2, palier: 1, zoneJouable: { x: 1, y: 1, w: 2, h: 1 }, aretes: [], motifs: {}, decors: [], lueurs: [], horsCarte: SANS_SOL,
    cases: Array.from({ length: 12 }, () => ({ terrain: 'sol', teintes: ['#4a7536', '#3a5c28'] as [string, string], bati: false, hauteurM: 0, vue: 2 as const })) })).svg;
  const cles = (selecteur: string) => [...el.querySelectorAll<SVGElement>(selecteur)].map((e) => e.dataset.cle).sort();

  it('ne tient en cases que celles de la zone jouable, les autres dessinées en lisière', () => {
    expect(cles('.case')).toEqual(['1,1', '2,1']);
    expect(cles('.hors-zone')).toEqual(['0,0', '0,1', '0,2', '1,0', '1,2', '2,0', '2,2', '3,0', '3,1', '3,2']);
  });

  it('cerne la zone jouable de son liseré, pas la grille', () => {
    const autour = dessinerLePlateau(terrainDeTest({ w: 2, h: 1, metresParCase: 2, palier: 1, zoneJouable: { x: 0, y: 0, w: 2, h: 1 }, aretes: [], motifs: {}, decors: [], lueurs: [], horsCarte: SANS_SOL,
      cases: Array.from({ length: 2 }, () => ({ terrain: 'sol', teintes: ['#4a7536', '#3a5c28'] as [string, string], bati: false, hauteurM: 0, vue: 2 as const })) })).svg;
    const trace = (svg: string) => /class="lisere" d="([^"]*)"/.exec(svg)![1];
    const coins = (d: string) => d.slice(1, -1).split('L').map((p) => p.split(',').map(Number));
    const [zone, deux] = [coins(trace(el.innerHTML)), coins(trace(autour))];
    expect(zone[1][0] - zone[0][0]).toBeCloseTo(deux[1][0] - deux[0][0], 3);
    expect(zone[2][1] - zone[1][1]).toBeCloseTo(deux[2][1] - deux[1][1], 3);
  });

  /** Le plateau de `w` × `h` cases dont la zone `zoneJouable` se joue, au palier d'ambiance `palier`. */
  const plateau = (w: number, h: number, zoneJouable: TerrainEnVue['zoneJouable'], palier = 1) => dessinerLePlateau(terrainDeTest({ w, h, metresParCase: 2, palier, zoneJouable, aretes: [], motifs: {}, decors: [], lueurs: [], horsCarte: SANS_SOL,
    cases: Array.from({ length: w * h }, () => ({ terrain: 'sol', teintes: ['#4a7536', '#3a5c28'] as [string, string], bati: false, hauteurM: 0, vue: 2 as const })) }));

  it('cadre la zone jouable, pas la grille : la lisière ne rapetisse pas l’arène', () => {
    const [entouree, seule] = [plateau(8, 7, { x: 3, y: 3, w: 2, h: 1 }).cadrage, plateau(2, 1, { x: 0, y: 0, w: 2, h: 1 }).cadrage];
    expect(entouree.largeur).toBeCloseTo(seule.largeur, 3);
    expect(entouree.hauteur).toBeCloseTo(seule.hauteur, 3);
  });

  it('perd les cases de la lisière dans la pénombre en s’éloignant de la zone jouable, jamais la zone', () => {
    const coins = (d: string) => d.split('M').slice(-1)[0].slice(0, -1).split('L').map((c) => c.split(',').map(Number));
    const gauche = (d: string) => Math.min(...coins(d).map(([x]) => x));
    const bords = [...el.querySelectorAll('.pourtour')].map((a) => gauche(a.getAttribute('d')!));
    const zone = gauche(el.querySelector('.lisere')!.getAttribute('d')!);
    expect(bords[0]).toBeLessThan(zone);
    expect(bords).toEqual([...bords].sort((a, b) => b - a));
  });

  it('voile l’ambiance d’autant plus que le palier de la scène est bas, chaque plateau d’une page de son propre dégradé', () => {
    const ambiance = (svg: string) => {
      const d = document.createElement('div');
      d.innerHTML = svg;
      const degrade = d.querySelector(d.querySelector('.ambiance')!.getAttribute('fill')!.slice(4, -1))!;
      return { id: degrade.id, opacites: [...degrade.querySelectorAll('stop')].map((e) => Number(e.getAttribute('stop-opacity'))) };
    };
    const [jour, nuit, ailleurs] = [ambiance(plateau(4, 3, { x: 1, y: 1, w: 2, h: 1 }, 1).svg), ambiance(plateau(4, 3, { x: 1, y: 1, w: 2, h: 1 }, 0.18).svg), ambiance(plateau(8, 7, { x: 3, y: 3, w: 2, h: 1 }, 1).svg)];
    expect(jour.opacites[0]).toBe(0);
    jour.opacites.forEach((o, i) => expect(nuit.opacites[i]).toBeGreaterThan(o));
    expect(jour.opacites[1]).toBeGreaterThan(jour.opacites[0]);
    expect(new Set([jour.id, nuit.id, ailleurs.id]).size).toBe(3);
  });

  it('laisse passer tout geste vers les cases qu’il voile (#5742)', () => {
    const d = document.createElement('div');
    d.innerHTML = plateau(4, 3, { x: 1, y: 1, w: 2, h: 1 }, 0.18).svg;
    expect(d.querySelector('.ambiance')!.getAttribute('pointer-events')).toBe('none');
  });
});

describe('le hors-carte du plateau (#6438)', () => {
  const TEINTES: [string, string] = ['#4a7536', '#3a5c28'];
  /** Un plateau de `w` × `h` cases dont le pourtour se perd en `fonduCases` cases. */
  const plateau = (w: number, h: number, sol: TerrainEnVue['horsCarte']['sol']) => {
    const el = document.createElement('div');
    el.innerHTML = dessinerLePlateau(terrainDeTest({ w, h, metresParCase: 2, palier: 1, zoneJouable: { x: 0, y: 0, w, h }, aretes: [], motifs: {}, decors: [], lueurs: [], horsCarte: { sol, fonduCases: 4, penombre: '#123456' },
      cases: Array.from({ length: w * h }, () => ({ terrain: 'sol', teintes: TEINTES, bati: false, hauteurM: 0, vue: 2 as const })) })).svg;
    return el;
  };

  it('pose d’abord la pénombre sur toute la boîte du plateau', () => {
    const el = plateau(3, 2, null);
    const [svg, fond] = [el.querySelector('svg')!, el.querySelector('svg > rect')!];
    expect(fond.getAttribute('class')).toBe('penombre');
    expect(fond.getAttribute('fill')).toBe('#123456');
    expect([fond.getAttribute('x'), fond.getAttribute('y'), fond.getAttribute('width'), fond.getAttribute('height')].join(' ')).toBe(svg.getAttribute('viewBox'));
    expect(el.querySelectorAll('.hors-carte')).toHaveLength(0);
  });

  /** Les cases que couvre un tracé de cases. */
  const nombre = (trace: Element | null) => (trace?.getAttribute('d') ?? '').split('M').length - 1;

  it('prolonge le sol du pourtour hors de la carte jusqu’au fondu, d’un seul tenant avec le même sol de la carte', () => {
    const sol = { terrain: 'sol', teintes: TEINTES, bati: false, priorite: 0 };
    const [seul, prolonge] = [plateau(3, 2, null), plateau(3, 2, sol)].map((el) => [...el.querySelectorAll('.tapis')]);
    expect([seul.length, prolonge.length]).toEqual([1, 1]);
    expect(nombre(seul[0])).toBe(6);
    expect(nombre(prolonge[0])).toBeGreaterThan(6 + 2 * (3 + 2));
  });

  it('perd le pourtour dans la pénombre par anneaux, de rien au bord de la zone à tout au fondu', () => {
    const anneaux = [...plateau(3, 2, { terrain: 'sol', teintes: TEINTES, bati: false, priorite: 0 }).querySelectorAll('.pourtour')];
    expect(anneaux.length).toBeGreaterThan(5);
    expect(new Set(anneaux.map((a) => a.getAttribute('fill')))).toEqual(new Set(['#123456']));
    const forces = anneaux.map((a) => Number(a.getAttribute('opacity')));
    expect(forces[0]).toBeLessThan(0.1);
    expect(forces[forces.length - 1]).toBe(1);
  });

  it('voile le pourtour comme la case du bord la plus proche : rien devant une case inconnue, voilé devant une explorée', () => {
    const dessine = (premiere: 0 | 1 | 2) => {
      const el = document.createElement('div');
      el.innerHTML = dessinerLePlateau(terrainDeTest({ w: 2, h: 1, metresParCase: 2, palier: 1, zoneJouable: { x: 0, y: 0, w: 2, h: 1 }, aretes: [], motifs: {}, decors: [], lueurs: [], horsCarte: { sol: { terrain: 'sol', teintes: TEINTES, bati: false, priorite: 0 }, fonduCases: 4, penombre: '#123456' },
        cases: [premiere ? { terrain: 'sol', teintes: TEINTES, bati: false, hauteurM: 0, vue: premiere } : null, { terrain: 'sol', teintes: TEINTES, bati: false, hauteurM: 0, vue: 2 }] })).svg;
      return { sol: nombre(el.querySelector('.tapis')), voile: nombre(el.querySelector('.voilees')) };
    };
    const [inconnue, exploree, vue] = [dessine(0), dessine(1), dessine(2)];
    expect(inconnue.sol).toBeLessThan(vue.sol);
    expect([exploree.sol, vue.voile]).toEqual([vue.sol, 0]);
    expect(exploree.voile).toBe(vue.sol - inconnue.sol);
  });

  it('montre le hors-carte que le noyau sert : le sol du pourtour, son fondu et la pénombre', () => {
    const etat = o.partie.etat();
    const lumiere = lumiereDeLaScene({ ...etat, scene: etat.scene! }, 'tactique');
    const pourtour = terrainDuPourtour(etat.scene!);
    expect(terrain.horsCarte).toEqual({ sol: pourtour === null ? null : solDuTerrain(pourtour), fonduCases: lumiere.horsCarte.fonduCases, penombre: lumiere.brume.couleur });
    expect(lumiere.horsCarte.sol?.matiere ?? null).toBe(pourtour === null ? null : `terrain--${pourtour}`);
  });
});
