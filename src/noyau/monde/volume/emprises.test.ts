import { describe, expect, it } from 'vitest';
import { catalogueDeTest, idDeFixtureSousCatalogue } from '../../../data/schemas/catalogue/catalogueDeTest.testkit';
import { FACADES_DES_KITS, RETOUR_DE_POSE_M } from '../../../data/schemas/piecesDArete';
import type { Emprise, Scene } from '../scene';
import { LIVRE_DE_SCENE } from '../sceneCatalogue.testkit';
import { aretesDesEmprises, aveugles, caseMaitresse, casesCouvertes, empriseResolue, facesDeMasse, travees } from './emprises';
import { EMPRISES_DU_TEMOIN, rectangle } from './emprises.testkit';
import { partsDesCases } from './partsDesCases';
import { nomDeMatiere } from './matieres';
import type { Face } from './types';
import { facePoly, polyNormal } from './worldTris';

const VIDE = catalogueDeTest({});
const [REZ, ETAGE, ENDUIT] = ['rez-du-banc', 'etage-du-banc', 'enduit-du-banc'].map((id) => idDeFixtureSousCatalogue('structureAppearance', id, undefined, VIDE));
const apparence = (id: string, kit: 'colombage' | 'moellons' | 'enduit') =>
  ({ id, type: 'structureAppearance' as const, label: id, kit, face: '#776655', post: '#554433' });
const CAT = catalogueDeTest({
  'defauts-de-compilation.json': LIVRE_DE_SCENE['defauts-de-compilation.json'],
  'structureAppearance.json': [
    apparence('plain', 'colombage'), apparence(REZ, 'moellons'),
    apparence(ETAGE, 'colombage'), apparence(ENDUIT, 'enduit'),
  ],
  'buildings.json': [
    {
      id: 'maison-du-banc', type: 'buildings', label: 'Maison du banc', maison: 'Bâtiment de test',
      etages: { min: 3, max: 4 }, hauteurDEtageM: 3, apparenceDuRez: { id: REZ },
      apparencesDesEtages: [ETAGE, ENDUIT], pitchDeg: { min: 40, max: 50 },
    },
    { id: 'nue-du-banc', type: 'buildings', label: 'Bâtisse sans recette', maison: 'Bâtiment de test' },
  ],
});

const emprise = (id: string, contour: readonly { x: number; y: number }[], champs: Partial<Emprise> = {}): Emprise =>
  ({ id, style: { id: 'maison-du-banc' }, graine: 7, contour: [...contour], ...champs });
/** Une scène plate de 40 × 40 cases de 2 m, à pente de référence 35°, de sol `solM`. */
const scene = (emprises: Emprise[], solM = 0) => ({
  metresPerTile: 2,
  dimensions: { w: 40, h: 40 },
  layers: [{ z: 0, tiles: [], height: new Array(1600).fill(solM) }] as unknown as Scene['layers'],
  roofDefaults: { material: { id: 'toit-du-banc' }, pitchDeg: 35, riseMaxStoreys: 2 } as Scene['roofDefaults'],
  emprises,
});
const TEMOIN = EMPRISES_DU_TEMOIN.map((e, i) => emprise(e.id, e.contour, { graine: i }));

describe('casesCouvertes', () => {
  it('rend les cases couvertes de la sonde `cases-couvertes.mjs` sur son témoin, emprise par emprise, aucune marchable', () => {
    const couvertes = casesCouvertes(scene(TEMOIN));
    const dansLaFenetre = (c: { x: number; y: number }) => c.x >= 0 && c.y >= 0 && c.x < 20 && c.y < 20;
    expect(Object.fromEntries(TEMOIN.map((e) => [e.id, couvertes.get(e.id)!.filter(dansLaFenetre).map((c) => [c.x, c.y])]))).toEqual(COUVERTES_DU_TEMOIN);
    const parts = partsDesCases(scene(TEMOIN));
    const marchables = [...couvertes.values()].flat().filter((c) => parts.taille[(c.y - parts.y0) * parts.largeur + c.x - parts.x0] >= 4);
    expect(marchables).toEqual([]);
  });

  it('couvre la case maîtresse d’une emprise mince qu’aucune case non marchable ne porte par son centre', () => {
    const mince = emprise('mince', [{ x: 5.1, y: 3.6 }, { x: 5.9, y: 3.6 }, { x: 5.9, y: 6.3 }, { x: 5.1, y: 6.3 }]);
    expect(caseMaitresse(mince.contour, 8)).toEqual({ x: 5, y: 5 });
    expect(casesCouvertes(scene([mince])).get('mince')).toEqual([{ x: 5, y: 5 }]);
  });

  it('rattache une case dont le centre est dans deux emprises à chacune', () => {
    const [a, b] = [emprise('a', rectangle(5, 5, 3, 3)), emprise('b', rectangle(5.5, 5, 3, 3))];
    const couvertes = casesCouvertes(scene([a, b]));
    expect(couvertes.get('a')).toContainEqual({ x: 5, y: 5 });
    expect(couvertes.get('b')).toContainEqual({ x: 5, y: 5 });
  });
});

describe('aveugles', () => {
  it('rend la règle `shared` de la sonde `pieces-du-bati.mjs` sur le témoin, côté par côté', () => {
    const s = scene(TEMOIN);
    expect(Object.fromEntries(TEMOIN.map((e) => [e.id, aveugles(s, e).map(Number).join('')]))).toEqual(AVEUGLES_DU_TEMOIN);
  });

  it('dit aveugle le refend de deux emprises accolées, libres leurs autres côtés ; `pansOuverts` prime', () => {
    const [a, b] = [emprise('a', rectangle(5, 5, 4, 4)), emprise('b', rectangle(9, 5, 4, 4))];
    expect(aveugles(scene([a, b]), a)).toEqual([false, true, false, false]);
    expect(aveugles(scene([a, b]), b)).toEqual([false, false, false, true]);
    const ouverte = { ...a, pansOuverts: [1, 2] };
    expect(aveugles(scene([ouverte, b]), ouverte)).toEqual([true, false, false, true]);
  });
});

describe('travees', () => {
  it('coupe un côté libre en pans de 2 m, au moins un, aucun sous 1 m', () => {
    expect([0.99, 1, 2.99, 3.01, 8.6].map(travees)).toEqual([0, 1, 1, 2, 4]);
  });
});

describe('empriseResolue', () => {
  const maison = emprise('m', rectangle(10, 10, 5, 3, 30));

  it('tire étages, apparences, hauteur et pente de la recette, et rend la même résolution à graine égale', () => {
    const r = empriseResolue(scene([maison], 1.5), maison, CAT);
    expect(r.etages.length).toBeGreaterThanOrEqual(3);
    expect(r.etages.length).toBeLessThanOrEqual(4);
    expect(r.etages[0]).toMatchObject({ piedM: 1.5, apparence: REZ });
    expect(new Set(r.etages.slice(1).map((e) => e.apparence)).size).toBe(1);
    expect([ETAGE, ENDUIT]).toContain(r.etages[1].apparence);
    for (const e of r.etages) {
      expect(e.hauteurM).toBeGreaterThanOrEqual(3);
      expect(e.hauteurM).toBeLessThan(3.27);
    }
    r.etages.slice(1).forEach((e, i) => expect(e.piedM).toBeCloseTo(r.etages[i].piedM + r.etages[i].hauteurM, 9));
    expect(r.penteDeg).toBeGreaterThanOrEqual(40);
    expect(r.penteDeg).toBeLessThanOrEqual(50);
    expect(JSON.stringify(empriseResolue(scene([{ ...maison }], 1.5), { ...maison }, CAT))).toBe(JSON.stringify(r));
    const autres = [8, 9, 10, 11, 12].map((graine) => JSON.stringify(empriseResolue(scene([{ ...maison, graine }]), { ...maison, graine }, CAT)));
    expect(new Set(autres).size).toBeGreaterThan(1);
  });

  it('pose le faîte au milieu de la boîte orientée, le long de son grand côté, sauf `ridgeDeg`', () => {
    const { faite } = empriseResolue(scene([maison]), maison, CAT);
    expect(faite.angleDeg).toBeCloseTo(30, 9);
    expect(faite.demiPortee).toBeCloseTo(1.5, 9);
    const [c, s] = [Math.cos(Math.PI / 6), Math.sin(Math.PI / 6)];
    for (const [p, signe] of [[faite.de, -1], [faite.a, 1]] as const) {
      expect(p.x).toBeCloseTo(10 + signe * 2.5 * c, 9);
      expect(p.y).toBeCloseTo(10 + signe * 2.5 * s, 9);
    }
    const tourne = { ...maison, ridgeDeg: 120 };
    expect(empriseResolue(scene([tourne]), tourne, CAT).faite).toMatchObject({ angleDeg: 120, demiPortee: expect.closeTo(2.5, 9) });
  });

  it('prend les surcharges de l’emprise, un étage sur une petite emprise, et la scène pour un type sans recette', () => {
    const surchargee = { ...maison, niveaux: 2, hauteurDEtageM: 2.5, pitchDeg: 60 };
    const r = empriseResolue(scene([surchargee]), surchargee, CAT);
    expect(r.etages.map((e) => e.hauteurM)).toEqual([2.5, 2.5]);
    expect(r.penteDeg).toBe(60);
    const petite = emprise('p', rectangle(10, 10, 1.7, 3));
    expect(empriseResolue(scene([petite]), petite, CAT).etages).toHaveLength(1);
    const nue = emprise('n', rectangle(10, 10, 5, 3), { style: { id: 'nue-du-banc' } });
    expect(empriseResolue(scene([nue]), nue, CAT)).toMatchObject({ etages: [{ apparence: 'plain' }], penteDeg: 35 });
  });
});

describe('facesDeMasse', () => {
  const [a, b] = [emprise('a', rectangle(5, 5, 4, 4)), emprise('b', rectangle(9, 5, 4, 4))];
  const s = scene([a, b]);
  const { etages } = empriseResolue(s, a, CAT);
  const sommet = etages[etages.length - 1].piedM + etages[etages.length - 1].hauteurM;
  /** Le côté de `a` (m), et celui de son contour reculé de `RETOUR_DE_POSE_M`. */
  const [COTE_M, COTE_RECULE_M] = [8, 8 - 2 * RETOUR_DE_POSE_M];
  const DEHORS = [{ x: 0, y: -1 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }];
  const deA = facesDeMasse(s, CAT).filter((m) => m.cle.startsWith('emprise|a|'));
  const matiere = (f: Face) => nomDeMatiere(f.material);
  /** L'aire (m²) des faces `faces`. */
  const aire = (faces: readonly Face[]) => faces.reduce((somme, f) => {
    const [o, ...pts] = facePoly(f, 2).map((p) => [p.x, p.y, p.z]);
    const v = pts.slice(1).reduce(([x, y, z], q, k) => {
      const [p, r] = [pts[k].map((c, n) => c - o[n]), q.map((c, n) => c - o[n])];
      return [x + p[1] * r[2] - p[2] * r[1], y + p[2] * r[0] - p[0] * r[2], z + p[0] * r[1] - p[1] * r[0]];
    }, [0, 0, 0]);
    return somme + Math.hypot(...v) / 2;
  }, 0);
  /** Les profondeurs (m) des points de `f` depuis le côté `k` de `a`, négatives vers le dedans. */
  const profondeurs = (f: Face, k: number) => f.poly.map((p) => ((p.x - 5) * DEHORS[k].x + (p.y - 5) * DEHORS[k].y - 2) * 2);
  const auPlan = (f: Face, k: number, w: number) => profondeurs(f, k).every((p) => Math.abs(p - w) < 1e-9);
  const versLeDehors = (f: Face, k: number) => {
    const n = polyNormal(facePoly(f, 2))!;
    return n.x * DEHORS[k].x + n.z * DEHORS[k].y;
  };
  const deLEtage = (faces: readonly Face[], i: number) =>
    faces.filter((f) => f.poly.every((p) => p.h > etages[i].piedM - 1e-9 && p.h < etages[i].piedM + etages[i].hauteurM + 1e-9));
  /** Les baies (m) des pièces posées au côté `k` et à l'étage `i` de `a`, et la profondeur que leur cadre laisse aux tableaux. */
  const baies = (k: number, i: number) => aretesDesEmprises(s, CAT)
    .filter((ar) => ar.cle.startsWith(`emprise|a|${k}|`) && ar.cle.endsWith(`|${i}`) && ar.piece !== 'mur')
    .map((ar) => {
      const { fenetre, 'porte-fermee': porte } = FACADES_DES_KITS[ar.famille].pieces;
      const travee = Math.hypot(ar.sens.x, ar.sens.y) * 2;
      if (ar.piece === 'porte-fermee') return { l: porte!.largeur * travee, h: porte!.hautM, appuis: 1, tableauM: RETOUR_DE_POSE_M };
      const cadre = Math.min(0, fenetre.cadre[1]) - Math.max(-RETOUR_DE_POSE_M, fenetre.cadre[0]);
      return { l: fenetre.baie.largeur * travee, h: (fenetre.baie.haut - fenetre.baie.bas) * ar.hauteurM, appuis: 2, tableauM: RETOUR_DE_POSE_M - cadre };
    });
  const percee = (k: number, i: number) => baies(k, i).reduce((somme, { l, h }) => somme + l * h, 0);

  it('dresse le mur d’un côté sur son contour, tourné vers le dehors : à l’aveugle un pan plein de l’apparence du dernier étage, au côté libre un mur par étage, percé des baies de ses pièces', () => {
    const murs = deA.slice(0, 4).map((m, k) => m.faces.filter((f) => matiere(f).startsWith('structure--') && auPlan(f, k, 0)));
    murs.forEach((faces, k) => faces.forEach((f) => expect(versLeDehors(f, k)).toBeCloseTo(1, 9)));
    expect(murs[1].map(matiere)).toEqual([`structure--${etages[etages.length - 1].apparence}`]);
    expect(aire(murs[1])).toBeCloseTo(COTE_M * sommet, 6);
    for (const k of [0, 2, 3]) etages.forEach((etage, i) => {
      const mur = deLEtage(murs[k], i);
      expect(percee(k, i), `une baie au côté ${k}, étage ${i}`).toBeGreaterThan(0);
      expect(new Set(mur.map(matiere))).toEqual(new Set([`structure--${etage.apparence}`]));
      expect(aire(mur), `côté ${k}, étage ${i}`).toBeCloseTo(COTE_M * etage.hauteurM - percee(k, i), 6);
    });
  });

  it('borde chaque baie de tableaux de la matière du mur, du contour au recul de pose, sauf où son cadre les remplace ; l’aveugle n’en a aucun', () => {
    const tableaux = deA.slice(0, 4).map((m, k) => m.faces.filter((f) => matiere(f).startsWith('structure--') && !auPlan(f, k, 0)));
    expect(tableaux[1]).toEqual([]);
    for (const k of [0, 2, 3]) etages.forEach((etage, i) => {
      const bords = deLEtage(tableaux[k], i);
      for (const p of bords.flatMap((f) => profondeurs(f, k))) {
        expect(p).toBeGreaterThan(-RETOUR_DE_POSE_M - 1e-9);
        expect(p).toBeLessThan(1e-9);
      }
      expect(new Set(bords.map(matiere))).toEqual(new Set([`structure--${etage.apparence}`]));
      expect(aire(bords), `côté ${k}, étage ${i}`).toBeCloseTo(baies(k, i).reduce((somme, { l, h, appuis, tableauM }) => somme + (2 * h + appuis * l) * tableauM, 0), 6);
    });
  });

  it('double chaque côté d’une coque d’ombre au recul de pose, tournée vers le dedans, percée des mêmes baies', () => {
    const coques = deA.slice(0, 4).map((m) => m.faces.filter((f) => matiere(f) === 'prop--ombre'));
    coques.forEach((faces, k) => faces.forEach((f) => {
      expect(auPlan(f, k, -RETOUR_DE_POSE_M)).toBe(true);
      expect(versLeDehors(f, k)).toBeCloseTo(-1, 9);
    }));
    expect(aire(coques[1])).toBeCloseTo(COTE_RECULE_M * sommet, 6);
    for (const k of [0, 2, 3]) etages.forEach((etage, i) =>
      expect(aire(deLEtage(coques[k], i)), `côté ${k}, étage ${i}`).toBeCloseTo(COTE_RECULE_M * etage.hauteurM - percee(k, i), 6));
  });

  it('couvre le contour reculé d’un plancher au pied de chaque étage et d’un plafond au sommet, à la case couverte la plus proche du centre', () => {
    expect(deA.map((m) => m.cle)).toEqual(['emprise|a|0', 'emprise|a|1', 'emprise|a|2', 'emprise|a|3', 'emprise|a|planchers']);
    const { faces, case: centre } = deA[4];
    expect(centre).toEqual({ x: 5, y: 5, z: 0 });
    expect(new Set(faces.map(matiere))).toEqual(new Set(['terrain--plancher']));
    expect(faces.map((f) => ({ h: [...new Set(f.poly.map((p) => p.h))], vers: Math.round(polyNormal(facePoly(f, 2))!.y) })))
      .toEqual([...etages.map((etage) => ({ h: [etage.piedM], vers: 1 })), { h: [sommet], vers: -1 }]);
    for (const f of faces) expect(aire([f])).toBeCloseTo(COTE_RECULE_M ** 2, 6);
    expect(deA.every((m) => casesCouvertes(s).get('a')!.some((c) => c.x === m.case.x && c.y === m.case.y))).toBe(true);
  });
});

describe('aretesDesEmprises', () => {
  it('pose une arête par travée et par étage des côtés libres, longue de sa part du côté privé de ses onglets, son dehors à (-sens.y, sens.x), la porte au milieu du rez', () => {
    const [a, b] = [emprise('a', rectangle(5, 5, 4, 3, 30)), emprise('b', rectangle(30, 30, 3, 5))];
    const s = scene([a, b]);
    const aretes = aretesDesEmprises(s, CAT).filter((ar) => ar.cle.startsWith('emprise|a|'));
    const { etages } = empriseResolue(s, a, CAT);
    expect(aretes).toHaveLength(etages.length * (4 + 3 + 4 + 3));
    for (const ar of aretes) {
      const versLeCentre = { x: 5 - ar.milieu.x, y: 5 - ar.milieu.y };
      expect(-ar.sens.y * versLeCentre.x + ar.sens.x * versLeCentre.y).toBeLessThan(0);
      const [longueurM, n] = [[8, 4], [6, 3]][Number(ar.cle.split('|')[2]) % 2];
      expect(Math.hypot(ar.sens.x, ar.sens.y) * 2, ar.cle).toBeCloseTo((longueurM - 2 * RETOUR_DE_POSE_M) / n, 9);
    }
    const rez = aretes.filter((ar) => ar.cle.endsWith('|0'));
    expect(rez.filter((ar) => ar.piece === 'porte-fermee').map((ar) => ar.cle)).toEqual(['emprise|a|0|2|0', 'emprise|a|1|1|0', 'emprise|a|2|2|0', 'emprise|a|3|1|0']);
    expect(new Set(aretes.filter((ar) => ar.piece !== 'porte-fermee').map((ar) => ar.piece))).toEqual(new Set(['fenetre', 'mur']));
    expect(rez[0]).toMatchObject({ famille: 'moellons', apparence: REZ, pied: 0, position: 'seule', hauteurM: etages[0].hauteurM });
    expect(JSON.stringify(aretesDesEmprises(scene([{ ...a }, b]), CAT))).toBe(JSON.stringify(aretesDesEmprises(s, CAT)));
  });

  it('ne pose rien sur un côté aveugle', () => {
    const [a, b] = [emprise('a', rectangle(5, 5, 4, 4)), emprise('b', rectangle(9, 5, 4, 4))];
    expect(aretesDesEmprises(scene([a, b]), CAT).filter((ar) => ar.cle.startsWith('emprise|a|1|'))).toEqual([]);
  });
});

/** Les côtés aveugles (1) de chaque emprise du témoin, par la règle `shared` copiée de `pieces-du-bati.mjs`
 *  (mesures/7142-ville), rejouée sur ces 18 emprises seules. */
const AVEUGLES_DU_TEMOIN = {
  3092: '111001001', 3093: '000000000000', 3094: '0000000', 3140: '01001111111', 3142: '1011011', 3144: '00100010000',
  3154: '00000000', 3159: '1110001', 3163: '0111000', 3197: '00000101', 3201: '0110001', 3212: '011001000',
  3222: '01110010', 3234: '0010011', 3235: '01100010000', 3254: '11000001', 3302: '00000', lieu48: '0000',
};

/** Les cases couvertes de chaque emprise du témoin, rendues par `cases-couvertes.mjs 1121 930 20 avecLieux
 *  seulesImportees` dans sa fenêtre de 20 × 20 cases. */
const COUVERTES_DU_TEMOIN = {
  3092: [[7, 3], [8, 3], [6, 4], [7, 4], [6, 5], [7, 5], [6, 6], [6, 7], [6, 8]],
  3093: [[2, 1], [3, 1], [4, 1], [5, 1], [6, 1], [7, 1], [2, 2], [3, 2], [4, 2], [5, 2], [6, 2], [7, 2], [2, 3], [3, 3], [5, 3], [6, 3]],
  3094: [[15, 1], [15, 2], [14, 3], [15, 3], [14, 4], [15, 4], [14, 5], [15, 5]],
  3140: [[8, 4], [8, 5], [7, 6], [8, 6], [7, 7], [7, 8], [7, 9]],
  3142: [[9, 4], [9, 5], [9, 6], [8, 7], [9, 7], [8, 8], [9, 8]],
  3144: [[3, 4], [4, 4], [5, 4], [3, 5], [4, 5], [5, 5], [3, 6], [4, 6], [5, 6], [2, 7], [3, 7], [4, 7], [5, 7], [2, 8], [3, 8], [4, 8]],
  3154: [[19, 7], [19, 8]],
  3159: [[10, 6], [10, 7], [10, 8]],
  3163: [[15, 6], [15, 7], [15, 8], [14, 9], [15, 9]],
  3197: [[8, 9], [9, 9], [10, 9], [8, 10], [9, 10], [8, 11], [9, 11], [8, 12], [9, 12], [7, 13], [8, 13], [8, 14]],
  3201: [[2, 9], [1, 10], [2, 10]],
  3212: [[6, 9], [5, 10], [6, 10], [7, 10], [5, 11], [6, 11], [7, 11], [6, 12]],
  3222: [[14, 10], [15, 10], [14, 11], [15, 11], [16, 11], [14, 12], [15, 12], [16, 12], [14, 13], [15, 13], [16, 13], [14, 14], [15, 14]],
  3234: [[1, 11], [2, 11], [2, 12], [3, 12]],
  3235: [[4, 12], [5, 12], [4, 13], [5, 13], [6, 13], [4, 14], [5, 14], [6, 14], [7, 14], [6, 15], [7, 15]],
  3254: [[13, 13], [13, 14], [16, 14], [17, 14], [18, 14], [13, 15], [14, 15], [15, 15], [16, 15], [17, 15], [13, 16], [14, 16], [15, 16], [16, 16]],
  3302: [[6, 18], [7, 18], [8, 18], [8, 19]],
  lieu48: [[9, 0], [10, 0], [11, 0], [12, 0], [9, 1], [10, 1], [11, 1], [12, 1], [9, 2], [10, 2]],
};
