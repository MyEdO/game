// @vitest-environment jsdom
/**
 * Le plateau des pions sur une scène à navire (MyEdO/game#6461) : chaque case à la couche la plus haute hors du
 * couvercle du groupe (`couvercleDuGroupe`, MyEdO/game#6476), le pont d'une barge et l'eau à la fois quand le groupe est à bord ; un pion posé à la
 * hauteur de sa case, rangé à la profondeur de sa case au sol ; les cases jouables clefées à leur couche
 * (`cleDeLaCase`) ; la coque d'un navire dessiné posée sous ses ponts, peinte devant ce qui est derrière eux, son pion
 * réduit à son jeton, à sa place dans l'ordre du tour et le rang des héros ; une coque terrestre gardant son pion ; les
 * arêtes de ses ponts dessinées.
 */
import { seMontreParLeMonde } from '../../src/noyau/planDeNavire';
import { catalogueDuProcessus } from '../../src/data/catalogueDuProcessus';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { terrains } from '../../src/data';
import { poserLeDataset } from '../../src/data/datasetDeTest.testkit';
import { coqueDesPonts } from '../../src/data/schemas/grammaire/carte-ascii';
import { cadreDeLaCoque, cadreDeLEmpreinte } from '../../src/data/schemas/grammaire/svg';
import { blessuresDeBase } from '../../src/engine/combattantDeTest.testkit';
import { sousLaCadence } from '../../src/hote/cadence.testkit';
import { casesAtteignables, projeter, terrainEnVue } from '../../src/hote/projection';
import { cleDeLaCase, plateauEnVue } from '../../src/hote/figurinesEnVue';
import { PROJECTION_SANS_BORNE, type TerrainEnVue } from '../../src/hote/formesDeLaProjection';
import { provenanceDesNavires, tileFromKey } from '../../src/noyau/index';
import { edgeKey } from '../../src/noyau/monde/facades';
import { poserLEcranDeJsdom } from './ecranDeJsdom.testkit';
import type { DessinsDeLHote } from '../kit/elements';
import { ouvrirLeCombat } from './ecranDeCombat';
import { poserLePas } from './animationDuCoup';
import { avancerJusquALaMain, presserLaFenetre } from './ecranDeCombat.testkit';
import { partieDuScenario } from './partie.testkit';
import { dessinerLePlateau, placeDuPion, placesDesPions } from './plateau';
import { ECHELLE_DES_FIGURINES } from './piecesDuPlateau';
import { pasDe, terrainDeTest } from './plateau.testkit';
import { VIE_DE_LA_PAGE } from './page';

/** Le pion d'un corps que le plateau dessine lui-même : son jeton, un halo sans figure. MyEdO/game#6522 */
const jetonSansFigure = (pion: Element | null) => {
  expect(pion?.querySelector('.figurine .halo'), 'son jeton, qui le désigne').toBeTruthy();
  expect(pion!.querySelector('.corps'), 'sans figure : le plateau le dessine').toBeNull();
};

/** Les couches que montre `terrain`, et le nombre de ses cases à chacune. */
const parCouche = (terrain: TerrainEnVue) => terrain.cases.reduce<Record<number, number>>((n, c) => (c ? { ...n, [c.z]: (n[c.z] ?? 0) + 1 } : n), {});

describe('le plateau d’une scène à barge, le groupe à bord (MyEdO/game#6461)', () => {
  it('montre chaque case à la plus haute couche que le regard laisse : le pont et l’eau à la fois d’une case du pont d’où le groupe voit l’eau, et jamais l’eau sous un pont', () => {
    const o = partieDuScenario('a-bord-de-la-barge', 3, 'auto');
    try {
      const etat = o.partie.etat();
      const scene = etat.scene!;
      const ponts = [...provenanceDesNavires(scene).cases.keys()].map(tileFromKey).filter((c) => c.z === 1);
      const vus = ponts.map((p) => terrainEnVue({ ...etat, partyPos: { x: p.x, y: p.y, z: 1 } }));
      const terrain = vus.find((t) => (parCouche(t)[0] ?? 0) > 0);
      expect(terrain, 'une case du pont d’où le groupe voit l’eau').toBeDefined();
      expect(Object.keys(parCouche(terrain!)).map(Number)).toEqual(expect.arrayContaining([0, 1]));
      for (const t of vus) {
        t.cases.forEach((c, i) => {
          if (c?.z === 0) expect(ponts.some((p) => p.x === i % t.w && p.y === Math.floor(i / t.w)), `la case ${i} sous un pont montrée à l’eau`).toBe(false);
        });
      }
    } finally {
      o.partie.fermer();
    }
  });

  it('dessine chaque cloison nue des ponts dans la matière de la coque, et leurs échelles en échelles (MyEdO/game#7425)', () => {
    const o = partieDuScenario('a-bord-de-la-barge', 3, 'auto');
    try {
      const etat = o.partie.etat();
      const { aretes } = provenanceDesNavires(etat.scene!);
      const nues = new Set(etat.scene!.walls!.filter((w) => aretes.has(edgeKey(w)) && !w.structure && !w.appearance).map(edgeKey));
      const aBord = terrainEnVue(etat).aretes.filter((a) => nues.has(a.cle));
      const { dessins } = catalogueDuProcessus()['structureAppearance.json'].find((a) => a.id === terrains.find((t) => t.coqueDeNavire)!.appareil!.id)!;
      const murs = aBord.filter((a) => a.piece === 'mur');
      expect(murs.length, 'une cloison des ponts au plateau').toBeGreaterThan(0);
      for (const a of murs) expect(a.dessin?.piece === dessins!.mur, a.cle).toBe(true);
      const echelles = aBord.filter((a) => a.piece === 'echelle');
      expect(echelles.length, 'une échelle des ponts au plateau').toBeGreaterThan(0);
      for (const a of echelles) expect(a.dessin, a.cle).not.toBeNull();
    } finally {
      o.partie.fermer();
    }
  });

  it('dessine les arêtes des ponts du navire, à leur couche', () => {
    const o = partieDuScenario('a-bord-de-la-barge', 3, 'auto');
    try {
      const etat = o.partie.etat();
      const { aretes } = provenanceDesNavires(etat.scene!);
      const terrain = terrainEnVue(etat);
      expect(terrain.aretes.filter((a) => aretes.has(a.cle)).length, 'une arête des ponts au plateau').toBeGreaterThan(0);
      const racine = document.createElement('div');
      racine.innerHTML = dessinerLePlateau(terrain).svg;
      expect([...racine.querySelectorAll<SVGElement>('.arete')].some((a) => aretes.has(a.dataset.cle!))).toBe(true);
    } finally {
      o.partie.fermer();
    }
  });
});


/** Les dessins de l'hôte de test : aucun tracé, un portrait par id. */
const DESSINS: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: (id) => `<i data-combattant="${id}"></i>`,
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};

describe('l’embuscade fluviale sur l’écran de combat des pions (MyEdO/game#6461)', () => {
  sousLaCadence();
  poserLEcranDeJsdom();
  /** Chaque navire à plan des ponts porte un dessin d'épreuve de sa coque, à chaque cap, au cadre de son plan. */
  poserLeDataset('vehicles', (livre) => livre.map((v) => {
    const coque = v.ponts && coqueDesPonts(v.ponts);
    if (!coque) return v;
    const { x, y, largeur, hauteur } = cadreDeLaCoque(coque);
    const svg = (cap: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${largeur} ${hauteur}"><path class="coque-d-epreuve-${cap}" d="M0,0L10,10"/></svg>`;
    return { ...v, dessins: { S: svg('S'), N: svg('N') } };
  }));
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('pose la coque de la barge dessinée sous ses ponts, à son cap, son pion réduit à son jeton ; ses cases levées à la hauteur de son pont, sans flancs dessous', () => {
    const o = partieDuScenario('embuscade-fluviale', 3, 'auto');
    try {
      const etat = o.partie.etat();
      const barges = etat.battle!.combatants.filter((c) => seMontreParLeMonde(etat.scene, c.id));
      const barge = barges.find((c) => c.camp === 'groupe')!;
      expect(barge, 'la barge du groupe, un combattant montré par le monde').toBeDefined();
      expect(plateauEnVue(etat).map((c) => c.id), 'la barge au plateau du pas').toContain(barge.id);
      const terrain = terrainEnVue(etat);
      expect(terrain.parLeMonde).toEqual(barges.map((c) => c.id));
      expect(terrain.coques.map((c) => [c.id, c.dessin.miroir])).toEqual(barges.map((c) => [c.id, true]));
      const conteneur = document.createElement('div');
      poserLePas(conteneur, pasDe(etat));
      for (const { id } of barges) expect(conteneur.querySelector(`.coque[data-cle="${id}"] use`), `${id} : la coque posée par son dessin`).not.toBeNull();
      expect(conteneur.querySelectorAll(`.coque-d-epreuve-S`), 'le dessin du cap S de leur type, retourné au cap E').toHaveLength(1);
      jetonSansFigure(conteneur.querySelector(`.pion[data-id="${barge.id}"]`));
      const pont = terrain.cases.flatMap((c, i) => (c && c.z === 1 && c.piedM > 0 && c.hauteurM <= c.piedM ? [cleDeLaCase(i % terrain.w, Math.floor(i / terrain.w), 1)] : []));
      expect(pont.length, 'une case du pont à la hauteur de la coque').toBeGreaterThan(0);
      for (const cle of pont) {
        expect(conteneur.querySelector(`.bloc[data-cle="${cle}"]`), `${cle} : ses flancs cèdent à la coque`).toBeNull();
        expect(conteneur.querySelector(`.case[data-cle="${cle}"]`)!.closest('.levee'), `${cle} : son losange levé`).not.toBeNull();
      }
    } finally {
      o.partie.fermer();
    }
  });

  it('pose chaque ligne de grappin en vue à sa case du pont, son pion nommé, son grappin dessiné, sa corde tendue jusqu’à son lanceur en vue tant qu’il la tient (MyEdO/game#7418)', () => {
    const o = partieDuScenario('embuscade-fluviale', 3, 'auto');
    try {
      const etat = o.partie.etat();
      const cordes = plateauEnVue(etat).filter((c) => c.creature === 'grappin');
      expect(cordes.length, 'une corde en vue du groupe').toBeGreaterThan(0);
      const conteneur = document.createElement('div');
      const plateau = poserLePas(conteneur, pasDe(etat));
      for (const c of cordes) {
        const pion = conteneur.querySelector<HTMLElement>(`.pion[data-id="${c.id}"]`);
        expect(pion?.dataset.bulle, c.id).toBe(c.nom);
        const [x, y, z] = c.pos!;
        expect(Number(pion!.dataset.py), `${c.id} : à sa case du pont`).toBeCloseTo(plateau.centre(x, y, c.empreinte, z)[1], 3);
        expect(c.forme?.corps?.id, `${c.id} : son dessin à la garde-robe`).toBe('grappin');
      }
      const tendues = () => cordes.flatMap((c) => (conteneur.querySelector(`.pion[data-id="${c.id}"] > .corde`) ? [c.id] : []));
      const enVue = new Set(plateauEnVue(etat).map((c) => c.id));
      const tenues = etat.battle!.amarrages!.flatMap((a) => a.cordes.filter((l) => enVue.has(l.corde) && enVue.has(l.lanceur)));
      expect(tenues.length, 'un lanceur en vue du groupe').toBeGreaterThan(0);
      expect(tendues()).toEqual(tenues.map((l) => l.corde));
      const { corde, lanceur } = tenues[0];
      const bout = (id: string, champ: 'px' | 'py') => Number(conteneur.querySelector<HTMLElement>(`.pion[data-id="${id}"]`)!.dataset[champ]);
      const trace = conteneur.querySelector(`.pion[data-id="${corde}"] > .corde path`)!.getAttribute('d')!;
      expect(Number(trace.split(' ')[2]!.split(',')[0]) * ECHELLE_DES_FIGURINES, 'la corde finit au lanceur').toBeCloseTo(bout(lanceur, 'px') - bout(corde, 'px'), 3);
      poserLePas(conteneur, pasDe({ ...etat, battle: { ...etat.battle!, amarrages: etat.battle!.amarrages!.map((a) => ({ ...a, reunies: true })) } }));
      expect(tendues(), 'les coques réunies, plus personne ne tient sa ligne').toEqual([]);
    } finally {
      o.partie.fermer();
    }
  });

  it('pose un pion du pont plus haut que le sol de sa case, à la hauteur de sa couche', () => {
    const o = partieDuScenario('embuscade-fluviale', 3, 'auto');
    try {
      const etat = o.partie.etat();
      const conteneur = document.createElement('div');
      const plateau = poserLePas(conteneur, pasDe(etat));
      const abord = plateauEnVue(etat).filter((c) => c.pos![2] === 1);
      expect(abord.length).toBeGreaterThan(0);
      for (const c of abord) {
        const [x, y, z] = c.pos!;
        const py = Number(conteneur.querySelector<HTMLElement>(`.pion[data-id="${c.id}"]`)!.dataset.py);
        expect(py, c.id).toBeCloseTo(plateau.centre(x, y, c.empreinte, z)[1], 3);
        expect(py, `${c.id} : plus haut qu’à la couche 0`).toBeLessThan(plateau.centre(x, y, c.empreinte, 0)[1] - 1);
      }
    } finally {
      o.partie.fermer();
    }
  });

  it('garde la barge du groupe, montrée par ses ponts, dans l’ordre du tour et le rang des héros, Blessures lisibles', () => {
    const o = partieDuScenario('embuscade-fluviale', 3, 'manuel');
    try {
      const ecran = document.createElement('div');
      document.body.replaceChildren(ecran);
      ouvrirLeCombat(ecran, { vie: VIE_DE_LA_PAGE, partie: { ...o, lignes: 0, jour: null }, recus: [o.lancement], dessins: DESSINS, stockage: null, fin: () => {} });
      const racine = ecran.firstElementChild as HTMLElement;
      avancerJusquALaMain(ecran, racine);
      const etat = o.partie.etat();
      const barge = plateauEnVue(etat).find((c) => seMontreParLeMonde(etat.scene, c.id) && c.camp === 'groupe')!;
      expect(barge, 'la barge du groupe au plateau du pas').toBeDefined();
      jetonSansFigure(racine.querySelector(`.plateau .pion[data-id="${barge.id}"]`));
      const rang = racine.querySelector(`.chrome-du-combat .gs-ordre [data-entite][data-id="ordre/${barge.id}"]`);
      expect(rang?.getAttribute('data-ton'), 'la barge au rang des héros de l’ordre du tour').not.toBe('echec');
      expect(rang?.getAttribute('data-bulle')).toBe(`${barge.nom} · ${barge.pb.join(' / ')}`);
    } finally {
      o.partie.fermer();
    }
  });

  it('marque et nomme la case de chaque être qu’un sort en cours révèle', () => {
    const o = partieDuScenario('embuscade-fluviale', 3, 'manuel');
    try {
      const heros = o.partie.etat().battle!.combatants.find((c) => c.camp === 'groupe' && c.pos)!;
      heros.activeEffects = [{ label: 'Veille', bonus: 0, duration: { scale: 'rounds', left: 9 }, passive: [{ op: 'reveler', quoi: 'presences', radiusM: 200 }] }];
      const ecran = document.createElement('div');
      document.body.replaceChildren(ecran);
      ouvrirLeCombat(ecran, { vie: VIE_DE_LA_PAGE, partie: { ...o, lignes: 0, jour: null }, recus: [o.lancement], dessins: DESSINS, stockage: null, fin: () => {} });
      const racine = ecran.firstElementChild as HTMLElement;
      avancerJusquALaMain(ecran, racine);
      const etat = o.partie.etat();
      const { presences } = projeter(etat, 0, 0, PROJECTION_SANS_BORNE);
      const marquees = [...racine.querySelectorAll<SVGElement>('.plateau .case.presence')];
      expect(marquees.length).toBeGreaterThan(0);
      for (const el of marquees) {
        const ici = presences.filter((p) => cleDeLaCase(p.pos.x, p.pos.y, p.pos.z ?? 0) === el.dataset.cle);
        expect(ici.some((p) => el.dataset.bulle!.startsWith(p.nom)), el.dataset.cle).toBe(true);
      }
    } finally {
      o.partie.fermer();
    }
  });

  it('rend jouable chaque case atteignable montrée, clefée à sa couche, et aucune autre', () => {
    const o = partieDuScenario('embuscade-fluviale', 3, 'manuel');
    try {
      const ecran = document.createElement('div');
      document.body.replaceChildren(ecran);
      ouvrirLeCombat(ecran, { vie: VIE_DE_LA_PAGE, partie: { ...o, lignes: 0, jour: null }, recus: [o.lancement], dessins: DESSINS, stockage: null, fin: () => {} });
      const racine = ecran.firstElementChild as HTMLElement;
      avancerJusquALaMain(ecran, racine);
      for (let n = 0; n < 20 && !casesAtteignables(o.partie.etat()).length; n++) {
        presserLaFenetre(racine);
        avancerJusquALaMain(ecran, racine);
      }
      const etat = o.partie.etat();
      const terrain = terrainEnVue(etat);
      const montrees = new Set(terrain.cases.flatMap((c, i) => (c ? [cleDeLaCase(i % terrain.w, Math.floor(i / terrain.w), c.z)] : [])));
      const atteignables = casesAtteignables(etat).map((c) => cleDeLaCase(c.case.x, c.case.y, c.case.z ?? 0)).filter((cle) => montrees.has(cle));
      expect(atteignables.some((cle) => (tileFromKey(cle).z ?? 0) > 0), 'une case atteignable sur un pont').toBe(true);
      const jouables = [...racine.querySelectorAll<SVGElement>('.plateau .case.jouable')];
      expect(jouables.map((el) => el.dataset.cle).sort()).toEqual([...new Set(atteignables)].sort());
      for (const el of jouables) {
        const p = JSON.parse(el.dataset.jeu!).args[0] as { x: number; y: number; z?: number };
        expect(cleDeLaCase(p.x, p.y, p.z ?? 0), 'le jeu de la case porte sa couche').toBe(el.dataset.cle);
      }
    } finally {
      o.partie.fermer();
    }
  });
});

/** La diligence de « coque-terrestre », posée à l'écran de combat des pions : son id, la vue de son terrain et ce que le
 *  pas pose. */
function diligenceALEcran(): { id: string; terrain: TerrainEnVue; conteneur: HTMLElement } {
  const o = partieDuScenario('coque-terrestre', 7, 'auto');
  try {
    (o.partie.etat() as unknown as { lancerLeCombat(id: string): void }).lancerLeCombat('enc-diligence');
    const etat = o.partie.etat();
    const diligence = etat.battle!.combatants.find((c) => seMontreParLeMonde(etat.scene, c.id))!;
    expect(diligence, 'la diligence, une coque montrée par le monde').toBeDefined();
    const conteneur = document.createElement('div');
    poserLePas(conteneur, pasDe(etat));
    return { id: diligence.id, terrain: terrainEnVue(etat), conteneur };
  } finally {
    o.partie.fermer();
  }
}

describe('une coque terrestre sans dessin sur l’écran de combat des pions (MyEdO/game#6461)', () => {
  sousLaCadence();
  poserLEcranDeJsdom();
  poserLeDataset('vehicles', (livre) => livre.map(({ vues: _vues, sommetDesVues: _sommet, ...v }) => v));

  it('pose le pion de la diligence, qu’aucun pont ni dessin ne montre', () => {
    const { id, terrain, conteneur } = diligenceALEcran();
    expect(terrain.parLeMonde).toEqual([]);
    expect(conteneur.querySelector(`.pion[data-id="${id}"]`), 'le pion de la diligence').not.toBeNull();
  });
});

describe('une coque terrestre dessinée sur l’écran de combat des pions (MyEdO/game#6491)', () => {
  sousLaCadence();
  poserLEcranDeJsdom();
  /** Chaque véhicule porte une vue d'épreuve, à chaque cap, au cadre de son empreinte. */
  poserLeDataset('vehicles', (livre) => livre.map((v) => {
    const { x, y, largeur, hauteur } = cadreDeLEmpreinte(v.hull?.footprint ?? 1);
    const svg = (cap: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${largeur} ${hauteur}"><path class="vue-d-epreuve-${cap}" d="M0,0L10,10"/></svg>`;
    return { ...v, vues: { S: svg('S'), N: svg('N') }, sommetDesVues: y / 2 };
  }));

  it('dessine la diligence entière par le plateau, à son cap, son pion réduit à son jeton', () => {
    const { id, terrain, conteneur } = diligenceALEcran();
    expect(terrain.parLeMonde).toEqual([id]);
    expect(terrain.coques.map((c) => c.id)).toEqual([id]);
    jetonSansFigure(conteneur.querySelector(`.pion[data-id="${id}"]`));
    expect(conteneur.querySelector(`.plateau-sol .coque[data-cle="${id}"] use`), 'son dessin posé').not.toBeNull();
    expect(conteneur.querySelector('.plateau-sol [class^="vue-d-epreuve-"]'), 'sa vue définie au plateau').not.toBeNull();
  });
});

describe('une structure de siège sur l’écran de combat des pions (MyEdO/game#6522)', () => {
  sousLaCadence();
  poserLEcranDeJsdom();

  it('réduit le pion de chaque structure à son jeton : le plateau la dessine par la pièce de son arête ; un corps sans Blessures ne porte aucune jauge', () => {
    const o = partieDuScenario('siege-enceinte', 1, 'auto');
    try {
      const lu = o.partie.etat(), [piece] = lu.battle!.combatants.filter((c) => c.bodyShape === 'engin');
      const etat = { ...lu, battle: { ...lu.battle!, combatants: lu.battle!.combatants.map((c) => (c === piece ? { ...c, wounds: blessuresDeBase(0) } : c)) } };
      const structures = plateauEnVue(etat).filter((c) => etat.battle.combatants.find((b) => b.id === c.id)?.structureEdge);
      expect(structures.length, 'les structures du scénario au plateau').toBeGreaterThan(0);
      const conteneur = document.createElement('div');
      poserLePas(conteneur, pasDe(etat));
      for (const c of structures) jetonSansFigure(conteneur.querySelector(`.pion[data-id="${c.id}"]`));
      expect(conteneur.querySelector(`.pion[data-id="${piece.id}"]`)!.classList, 'aucune jauge à vider').toContain('sans-blessures');
    } finally {
      o.partie.fermer();
    }
  });
});

/** Une case d'épreuve de sol, vue. */
const SOL = { terrain: 'sol', teintes: ['#808080', '#606060'] as [string, string], bati: false, vue: 2 as const };

/** Un plateau de 3 × 3 cases : (1,1) un pont de navire à la couche 1, haut de 1,95 m, posé sur une coque dessinée dont
 *  il est la case la plus au fond ; (0,0) un bloc de terre haut de 2 m, derrière lui ; le reste au sol de la couche 0. */
const plateauAuPont = () => dessinerLePlateau(terrainDeTest({
  w: 3, h: 3, metresParCase: 2, palier: 1, zoneJouable: { x: 0, y: 0, w: 3, h: 3 }, aretes: [], motifs: {}, decors: [], lueurs: [],
  horsCarte: { sol: null, fonduCases: 4, penombre: '#000000' },
  coques: [{ id: 'navire', centre: [1, 1], hM: 0, fond: [1, 1], dessin: { svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><path d="M0,0"/></svg>', miroir: false } }],
  parLeMonde: ['navire'],
  cases: Array.from({ length: 9 }, (_, i) => (i === 4 ? { ...SOL, z: 1, hauteurM: 1.95, piedM: 1.95 } : i === 0 ? { ...SOL, hauteurM: 2 } : { ...SOL, hauteurM: 0 })),
}));

describe('l’ordre du plateau des pions au-dessus du sol (MyEdO/game#6461)', () => {
  it('range un pion du pont à la profondeur de sa case au sol : devant le pion de la case derrière lui', () => {
    const plateau = plateauAuPont();
    const pont = placeDuPion(plateau, 1, 1, 1, 1);
    const derriere = placeDuPion(plateau, 0, 1, 1, 0);
    expect(pont.py, 'le pion du pont levé au-dessus du pion de derrière').toBeLessThan(derriere.py);
    expect(pont.rang, 'le pion du pont devant celui de derrière').toBeGreaterThan(derriere.rang);
  });

  it('écarte de son avance la figure d’une bête attelée, à la hauteur de la case qu’elle tient', () => {
    const plateau = plateauAuPont();
    const [ici, la] = [null, [1, 0] as const].map((avance) => placeDuPion(plateau, 0, 1, 1, 0, undefined, avance));
    const [de, vers] = [plateau.pied(0, 1, 1), plateau.pied(1, 1, 1)];
    expect([la.px - ici.px, la.py - ici.py]).toEqual([vers[0] - de[0], vers[1] - de[1]]);
    expect(la.rang, 'et la range à cette profondeur').toBe(Math.round(vers[1]));
  });

  it('tient côte à côte deux pions que le relief met au même point de l’écran, et laisse les autres à leur case', () => {
    const plateau = plateauAuPont(), pion = (id: string, pos: [number, number, number]) => ({ id, pos, empreinte: 1, avance: null });
    const pont = plateau.centre(1, 1, 1, 1), cache = { ...plateau, centre: (x: number, y: number, n?: number, z?: number) => (x === 0 && y === 0 ? pont : plateau.centre(x, y, n, z)) } as typeof plateau;
    const seuls = placesDesPions(plateau, [pion('pont', [1, 1, 1]), pion('loin', [2, 0, 0])]), ensemble = placesDesPions(cache, [pion('pont', [1, 1, 1]), pion('fond', [0, 0, 0])]);
    expect(seuls.get('pont')).toEqual(placeDuPion(plateau, 1, 1, 1, 1));
    const [fond, devant] = [ensemble.get('fond')!, ensemble.get('pont')!];
    expect(devant.px - fond.px, 'le pion de devant à droite de celui du fond').toBeGreaterThan(20);
    expect(devant.py, 'à la même hauteur').toBe(fond.py);
    expect(devant.rang, 'et toujours devant').toBeGreaterThan(fond.rang);
  });

  it('peint la coque après le bloc derrière ses ponts et avant ses ponts', () => {
    const racine = document.createElement('div');
    racine.innerHTML = plateauAuPont().svg;
    const ordre = [...racine.querySelectorAll<SVGElement>('.bloc[data-cle="0,0"], .coque, .levee .case[data-cle="1,1,1"]')].map((el) => el.dataset.cle);
    expect(ordre).toEqual(['0,0', 'navire', '1,1,1']);
  });
});
