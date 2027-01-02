/** Les ouvrages du bâti : arches, ponts, tours, courtines, rives, clôtures. */
import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { hash32 } from '../../../lib/hash';
import { aireOrientee, dansLeContour } from '../../../geometry/contour';
import { altitudeDeLaScene } from '../altitude';
import type { Scene } from '../scene';
import type { Emprise } from '../scene';
import { jugerSousCatalogue } from '../../../data/schemas/catalogue/references';
import { empriseSchema } from '../../../data/schemas/grammaire/bati';
import { decorsDuBati } from '../volume/passagesDuCorps';
import { emprisesDuBati, normaleDehors } from './angles';
import { atelierDeBati, type FaceDeBati, type LotDeBati, type PieceDeBati } from './atelier';
import { atelierDuMonde, atelierDuMorceau, ebaucheDuMorceau, reunirLeBati, type BatiDUnMorceau } from './atelierDuMonde';
import { facesAuLoin, facesALHorizon } from './auLoin';
import { poserArchesFluviales } from './archesFluviales';
import { coteDuPalier, sortieDe, tourellesAGravir } from './escaliersDuBati';
import { tourellesDePlainPied } from './tourelles';
import { ecrireLeDessin, lireLeDessin } from './dessinsServis';
import {
  ecrireLeMorceau,
  lireLeReleve,
  preparerEmpreinteDuBati,
} from './releve';
import { morceauxDuBati } from './morceaux';
import type { TraveeDeRonde } from './ronde';
import { espaceLibre } from '../batiment/espaceLibre';
import { poserOuvragesFluviaux } from './ouvragesFluviaux';
import { creuserUnParement } from './creux';
import { creerEmprise } from './tracerEmprise';
import { type Ajout, batir, cat, enCases, m, maison, type Maison, rectangle, rep, sceneDe } from '../../../bati.testkit';

describe('une tour sur un toit', () => {
  const coiffee = (coiffe: 'poivriere' | 'cheminee', couleurDeCoiffe?: string) => {
    const nue = maison('forge', rectangle(10, 10, 20, 18));
    if (nue.batisseur?.type !== 'maisonMarchande') throw new Error('maison attendue');
    return { ...nue, batisseur: { ...nue.batisseur, tourelles: [{ x: 15 / m, y: 14 / m, radiusM: 2.4, coiffe, futM: 4.4, flecheM: 5, ...(couleurDeCoiffe && { couleurDeCoiffe }) }] } };
  };
  it('se gravit en poivrière ; en cheminée elle fume à sa bouche et n’a pas de vis', () => {
    const scene = sceneDe(30, [coiffee('poivriere')]);
    expect(tourellesAGravir(coiffee('poivriere'), scene)).toBe(1);
    expect(tourellesAGravir(coiffee('cheminee'), scene)).toBe(0);
    expect(batir(30, [coiffee('poivriere')]).cheminees).toEqual([]);
    const [bouche, ...autres] = batir(30, [coiffee('cheminee')]).cheminees;
    expect(autres).toEqual([]);
    expect(bouche[0]).toBeCloseTo(15);
    expect(bouche[1]).toBeCloseTo(6.72 + 4.4 + 5);
    expect(bouche[2]).toBeCloseTo(14);
  });
  it('porte au pied de sa cheminée une jupe de métal de la couleur choisie, plus large que le conduit', () => {
    const largeur = (couleur?: string) => {
      const xs = batir(30, [coiffee('cheminee', couleur)]).lots.filter((l) => l.mat === 'iron')
        .flatMap(({ positions }) => Array.from({ length: positions.length / 3 }, (_, i) => positions.subarray(3 * i, 3 * i + 3))).filter(([, y]) => y > 6.72 + 4).map(([x]) => x);
      return Math.max(...xs) - Math.min(...xs);
    };
    expect(largeur()).toBe(-Infinity);
    expect(largeur('#b5653c')).toBeGreaterThan(2 * 2.4);
  });
});

describe('poserArchesFluviales', () => {
  const hauteurs = (sol: number, matiere: string) => {
    const travee: TraveeDeRonde = {
      emprise: 'tour', centre: { x: 0, z: 0 }, angle: 0, sol, type: 'chenal', coupes: [-2.2, 2.2], gauche: () => 0, droite: () => 14, l: 0.85, r: 13.15, pierre: '#9d968b',
    };
    const atelier = atelierDeBati();
    poserArchesFluviales(atelier, { travees: [travee], baies: [] });
    return atelier.pieces.flatMap((p) => p.faces).filter((f) => f.mat === matiere && f.pts.every(([x]) => Math.abs(x - 7) < 2)).flatMap((f) => f.pts.map(([, y]) => y));
  };

  it.each([8.5, 10.2, 17])('tient l’arche et la herse du chenal sous une ronde à %d m', (sol) => {
    const herse = hauteurs(sol, 'oak');
    expect(Math.max(...herse)).toBeLessThan(sol - 2);
    expect(Math.min(...herse)).toBeGreaterThan(1);
    expect(Math.max(...hauteurs(sol, 'stone'))).toBeLessThan(sol + 1.7);
  });
});

describe('les rives du fleuve', () => {
  it('sont maçonnées sur toute leur longueur, face à l’eau, quai ou pas', () => {
    const scene = { ...sceneDe(20, []), fleuve: [{ x: 0, nord: 10, sud: 30 }, { x: 50, nord: 14, sud: 36 }, { x: 90, nord: 12, sud: 30 }] };
    const atelier = atelierDeBati();
    poserOuvragesFluviaux(atelier, scene, { travees: [], baies: [], tabliers: [] });
    const murs = atelier.pieces.flatMap((p) => p.faces).filter((f) => f.mat === 'fieldstone');
    const rives = murs.map(({ pts: [a, b, c] }) => ({
      xs: [a[0], b[0]].sort((p, q) => p - q).map(Math.round), auSud: a[2] > 20,
      versLeSud: (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0,
    }));
    expect(rives.filter((r) => !r.auSud)).toEqual([{ xs: [0, 50], auSud: false, versLeSud: true }, { xs: [50, 90], auSud: false, versLeSud: true }]);
    expect(rives.filter((r) => r.auSud)).toEqual([{ xs: [0, 50], auSud: true, versLeSud: false }, { xs: [50, 90], auSud: true, versLeSud: false }]);
  });
});

describe('un pont de pierre', () => {
  it('dit où brûlent les lanternes et les feux de ses parapets, chacun dans son verre ou sa vasque', () => {
    const atelier = atelierDeBati();
    poserOuvragesFluviaux(atelier, { ...sceneDe(40, []), pontons: [{ id: 'p', passerelle: [{ x: 60, z: 10 }, { x: 60, z: 175 }], largeurM: 17, hauteurM: 15.8, pont: true }] }, { travees: [], baies: [], tabliers: [] });
    const faces = atelier.pieces.flatMap((p) => p.faces), verres = faces.filter((f) => f.mat === 'verreDeLanterne').flatMap((f) => f.pts), pierres = faces.flatMap((f) => f.pts);
    expect(new Set(atelier.feux.map((f) => f.ton))).toEqual(new Set(['lanterne', 'flamme']));
    for (const { ton, foyer: [x, y, z] } of atelier.feux) expect((ton === 'lanterne' ? verres : pierres).some(([a, b, c]) => Math.hypot(a - x, b - y, c - z) < 0.45)).toBe(true);
  });
});

describe('une estacade', () => {
  const longue = { id: 'p', passerelle: [{ x: 10, z: 2 }, { x: 10, z: 22 }], largeurM: 2, hauteurM: 2.2, estacade: 'legere' as const, marches: 'depart' as const };
  const poser = (...pontons: NonNullable<Scene['pontons']>) => {
    const atelier = atelierDeBati(), { solsFluviaux } = poserOuvragesFluviaux(atelier, { ...sceneDe(40, []), pontons }, { travees: [], baies: [], tabliers: [] });
    return { solsFluviaux, pts: atelier.pieces.filter((p) => p.emprise === 'p').flatMap((p) => p.faces).flatMap((f) => f.pts) };
  };
  /** Un bois du garde-corps, au-dessus du bord est du tablier, entre `z0` et `z1`. */
  const garde = ({ pts }: ReturnType<typeof poser>, z0: number, z1: number) => pts.some(([x, y, z]) => y > 2.7 && x > 10.7 && z > z0 && z < z1);

  it('monte de la rue à son tablier par son escalier, et pose ses pieux au sol', () => {
    const { solsFluviaux: [tablier, escalier], pts } = poser(longue);
    expect([tablier.hauteur, escalier.hauteur, escalier.rampe]).toEqual([2.2, 0, { de: { x: 10, y: 2 }, a: { x: 10, y: expect.closeTo(4.86) }, hauteur: 2.2 }]);
    expect(Math.min(...pts.map(([, y]) => y))).toBeLessThan(0);
  });

  it('ouvre son garde-corps où elle rejoint une autre estacade de plain-pied, et là seulement', () => {
    const autre = (hauteurM: number) => ({ ...longue, id: 'q', marches: undefined, hauteurM, passerelle: [{ x: 11, z: 14 }, { x: 20, z: 14 }] });
    expect(garde(poser(longue), 13.3, 14.7)).toBe(true);
    expect(garde(poser(longue, autre(2.2)), 13.3, 14.7)).toBe(false);
    expect(garde(poser(longue, autre(2.2)), 17, 20)).toBe(true);
    expect(garde(poser(longue, autre(0.8)), 13.3, 14.7)).toBe(true);
  });
});

describe('l’abri d’un ponton', () => {
  const ponton = (abriM?: number) => {
    const atelier = atelierDeBati();
    poserOuvragesFluviaux(atelier, { ...sceneDe(40, []), pontons: [{ id: 'p', passerelle: [{ x: 10, z: 2 }, { x: 10, z: 16 }], largeurM: 3.7, ...(abriM && { abriM }) }] }, { travees: [], baies: [], tabliers: [] });
    return atelier.pieces.flatMap((p) => p.faces);
  };

  it('couvre son bout libre d’un toit tourné vers le ciel, au-dessus des têtes', () => {
    expect(ponton().filter((f) => f.mat === 'roof')).toEqual([]);
    const toit = ponton(6).filter((f) => f.mat === 'roof');
    const versLeCiel = toit.map(({ pts: [a, b, c] }) => (b[2] - a[2]) * (c[0] - b[0]) - (b[0] - a[0]) * (c[2] - b[2]) > 0);
    expect([toit.length > 0, new Set(versLeCiel)]).toEqual([true, new Set([true])]);
    const zs = toit.flatMap((f) => f.pts.map(([, , z]) => z)), ys = toit.flatMap((f) => f.pts.map(([, y]) => y));
    expect([Math.min(...zs) > 8, Math.max(...zs) < 17, Math.min(...ys) > 2]).toEqual([true, true, true]);
  });
});

describe('les morceaux du bâti', () => {
  const empreinteDuBati = (...lus: Parameters<typeof preparerEmpreinteDuBati>) => preparerEmpreinteDuBati(...lus).lire();
  const partage = (...essai: Parameters<typeof sceneDe>) => {
    const scene = sceneDe(...essai);
    return morceauxDuBati(scene, decorsDuBati(scene, cat)).map(([{ emprises }]) => emprises!.map((e) => e.id));
  };
  const rangee = (...jours: number[]) => [0, ...jours].map((_, i) => {
    const x = 4 + i * 8 + jours.slice(0, i).reduce((a, b) => a + b, 0);
    return maison(`m${i}`, rectangle(x, 4, x + 8, 12));
  });

  const memeBati = ({ lots, portes, ...bati }: BatiDUnMorceau, { lots: attendus, portes: attendues, ...reste }: BatiDUnMorceau) => {
    const rangees = (l: typeof portes) => [...l].sort((p, q) => (p.id < q.id ? -1 : 1));
    expect({ ...bati, portes: rangees(portes) }).toEqual({ ...reste, portes: rangees(attendues) });
    const triangles = (l: typeof lots) => l.flatMap(({ tranche, portee, mat, positions, normales, couleurs, uv, indices }) => Array.from({ length: indices.length / 3 }, (_, i) =>
      [tranche, portee, mat, ...[...indices.subarray(3 * i, 3 * i + 3)].flatMap((k) =>
        ([[positions, 3], [normales, 4], [couleurs, 3], [uv, 2]] as const).flatMap(([c, n]) => [...c.subarray(n * k, n * (k + 1))]))].join())).sort();
    expect(triangles(lots)).toEqual(triangles(attendus));
  };

  it('gardent ensemble ce qu’une ruelle sépare, et coupent aux rues', () => {
    expect(partage(60, rangee(0, 2.5, 5))).toEqual([['m0', 'm1', 'm2'], ['m3']]);
  });

  it('ne coupent pas un bâtiment, et joignent les tours que l’enceinte relie', () => {
    expect(partage(60, rangee(5, 5), [], [{ id: 'logis', emprises: ['m2', 'm0'] }])).toEqual([['m0', 'm2'], ['m1']]);
    const [a, b, c] = rangee(5, 5);
    if (a.batisseur?.type !== 'maisonMarchande') throw new Error('maison attendue');
    expect(partage(60, [{ ...a, batisseur: { ...a.batisseur, courtines: [{ vers: 'm2' }] } }, b, c])).toEqual([['m0', 'm2'], ['m1']]);
  });

  it('bâtissent ensemble la scène bâtie d’un coup', () => {
    const cheminee = (e: Emprise): Emprise => e.batisseur?.type === 'maisonMarchande' ? { ...e, batisseur: { ...e.batisseur, cheminee: true } } : e;
    const scene = sceneDe(60, rangee(0, 5, 2.5).map(cheminee), [{ id: 'four', kind: 'prop', decor: { id: 'four-a-pain' }, pos: { x: 8 / m, y: 8 / m } }]);
    const decors = decorsDuBati(scene, cat);
    memeBati(atelierDuMonde(scene, decors), atelierDuMorceau([scene, decors]));
  });

  it('portent les foyers posés sous les retraits de leurs étages', () => {
    const [etroite, voisine] = rangee(20);
    const large: Emprise = { ...etroite, batisseur: { ...(etroite.batisseur as Maison), retraitsDeNiveau: [{ niveau: 0, cote: 1, retraitM: -8 }] } };
    const scene = sceneDe(60, [large, voisine], [{ id: 'four', kind: 'prop', decor: { id: 'four-a-pain' }, pos: { x: 17 / m, y: 8 / m } }]);
    expect(morceauxDuBati(scene, decorsDuBati(scene, cat)).map(([, { foyers }]) => foyers.length)).toEqual([1, 0]);
  });

  it('coupent un îlot trop grand dans ses ruelles, chaque part portant ses voisines et chaque maison bâtie une fois', () => {
    const scene = sceneDe(4000, rangee(...Array.from({ length: 199 }, (_, i) => (i + 1) % 20 ? 0 : 1))), morceaux = morceauxDuBati(scene, decorsDuBati(scene, cat));
    const baties = morceaux.map(([{ emprises }, , , voisines]) => emprises!.map((e) => e.id).filter((id) => !voisines!.has(id)));
    expect(baties.map((ids) => ids.length)).toEqual([40, 20, 40, 40, 20, 40]);
    expect(baties.flat()).toEqual(scene.emprises!.map((e) => e.id));
    expect(morceaux.map(([, , , voisines]) => [...voisines!])).toEqual([['m40'], ['m39', 'm60'], ['m59', 'm100'], ['m99', 'm140'], ['m139', 'm160'], ['m159']]);
  });

  it('se relèvent sans leur dessin, relus au centième de millimètre', () => {
    const scene = sceneDe(60, rangee(0, 5)), decors = decorsDuBati(scene, cat), { lots: _lots, vitres, ...bati } = atelierDuMonde(scene, decors);
    const arrondi = (v: unknown): unknown => JSON.parse(JSON.stringify(v, (cle, x: unknown) => cle === 'vantail' ? undefined : typeof x === 'number' ? Number.isFinite(x) ? Math.round(x * 1e4) : String(x) : x));
    const lu = lireLeReleve({ morceaux: morceauxDuBati(scene, decors).map((m) => JSON.parse(ecrireLeMorceau(m).releve)) });
    expect(lu.lots).toEqual([]);
    expect(arrondi({ ...bati, vitres: [...vitres] })).toEqual(arrondi({ ...bati, ...lu, lots: undefined, vitres: [...lu.vitres] }));
    expect(bati.portes.length).toBeGreaterThan(0);
  });

  it('changent d’empreinte avec leur tracé et leurs décors, jamais avec le reste de la scène', () => {
    const scene = sceneDe(60, rangee(0, 5)), decors = decorsDuBati(scene, cat), empreinte = empreinteDuBati(scene, decors);
    expect(empreinteDuBati({ ...scene, flags: { ouverte: true } }, decors)).toBe(empreinte);
    expect(empreinteDuBati({ ...scene, emprises: scene.emprises!.slice(1) }, decors)).not.toBe(empreinte);
    const biais = (ecart: number) => empreinteDuBati(scene, { ...decors, auSol: [[{ x: Math.cos(-44.99 * Math.PI / 180) + ecart, y: 0 }]] });
    expect(biais(2 * Number.EPSILON)).toBe(biais(0));
    expect(empreinteDuBati(scene, { ...decors, auSol: [[{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }]] })).not.toBe(empreinte);
  });

  const litDuFleuve = (taille: number) => Array.from({ length: taille }, (_, x) => ({ x, nord: 10, sud: 12 }));
  it('gardent l’empreinte du relevé servi, même si la lecture termine une préparation interrompue', () => {
    const base = { ...sceneDe(60, []), emprises: [], batiments: undefined, quais: [], pontons: undefined,
      courbesDeNiveau: [], terrasses: undefined, montees: [], origineDuReleve: undefined, metresPerTile: 1.123456789 };
    for (const taille of [0, 1, 259]) {
      const fleuve = litDuFleuve(taille);
      const auSol = fleuve.map(({ x }) => [{ y: 1, x, relief: x }]);
      const foyers = auSol.map((points) => Object.assign([...points], { decor: 'four', solM: 0, sommetM: 2 }));
      const decors = { foyers, absent: undefined, auSol, decoupes: {} };
      const scene = { ...base, fleuve };
      const attendu = hash32(JSON.stringify([[], null, [], null, fleuve, [], null, [], null, 1.12345679, { foyers: auSol, auSol, decoupes: {} }]));
      const calcul = preparerEmpreinteDuBati(scene, decors);
      const parcours = calcul.preparer();
      if (taille) expect(parcours.next().done).toBe(false);
      expect(calcul.lire()).toBe(attendu);
      expect(parcours.next().done).toBe(true);
      expect(empreinteDuBati(scene, decors)).toBe(attendu);
    }
  });

  it('rendent la main davantage quand un seul tableau du relevé grandit', () => {
    const base = sceneDe(60, []);
    const pauses = (taille: number) => {
      const fleuve = litDuFleuve(taille);
      const scene = { ...base, fleuve }, decors = { auSol: [], foyers: [], decoupes: {} };
      const calcul = preparerEmpreinteDuBati(scene, decors);
      const nombre = [...calcul.preparer()].length;
      expect(calcul.lire()).toBe(empreinteDuBati(scene, decors));
      return nombre;
    };
    expect(pauses(259)).toBeGreaterThan(pauses(1));
  });

  it('ne lisent d’un décor au sol que son contour, sans la hauteur d’un sommet que deux moteurs ne choisissent pas pareil', () => {
    const { auSol } = decorsDuBati(sceneDe(60, [], [{ id: 'tonneau', kind: 'prop', decor: { id: 'tonneau' }, facing: 'N', pos: { x: 4, y: 4 } }]), cat);
    expect(auSol.flat().length).toBeGreaterThan(3);
    for (const point of auSol.flat()) expect(Object.keys(point).sort()).toEqual(['x', 'y']);
  });

  it('s’ébauchent en place et de loin : les murs et les toits de leur détail, sans ceux de leurs voisines', () => {
    const scene = sceneDe(60, rangee(0, 5)), decors = decorsDuBati(scene, cat), etendue = (lots: BatiDUnMorceau['lots']) => {
      const p = lots.filter((l) => l.portee === 'loin').flatMap((l) => Array.from(l.positions)), axe = (n: number) => p.filter((_, i) => i % 3 === n);
      return [0, 1, 2].flatMap((n) => [Math.min(...axe(n)), Math.max(...axe(n))]);
    };
    const detail = atelierDuMorceau([scene, decors]), { ebauche, horizon } = ebaucheDuMorceau([scene, decors], detail.portes);
    expect(ebauche.every((l) => l.portee === 'loin' && l.mat !== 'baie')).toBe(true);
    etendue(ebauche).forEach((v, i) => expect(Math.abs(v - etendue(detail.lots)[i])).toBeLessThan(1));
    const triangles = (lots: BatiDUnMorceau['lots']) => lots.reduce((n, l) => n + l.indices.length / 3, 0);
    expect(triangles(horizon)).toBeLessThan(triangles(ebauche) * 2 / 3);
    etendue(horizon).forEach((v, i) => expect(Math.abs(v - etendue(ebauche)[i])).toBeLessThan(0.5));
    const { ebauche: seule } = ebaucheDuMorceau([scene, decors, [], new Set(['m1', 'm2'])], detail.portes);
    expect(etendue(seule)[1]).toBeLessThan(etendue(ebauche)[1] - 5);
  });

  it.each(['bastion', 'dawi'] as const)('%s : ne peignent de loin que la porte qui s’ouvre', (genre) => {
    const e = maison('logis', rectangle(10, 10, 20, 18), []), scene = sceneDe(40, [{ ...e, batisseur: { ...e.batisseur as Maison, genre }, devantsLibres: { baie: [0, 1, 2, 3], etroite: [] } }]), decors = decorsDuBati(scene, cat), { portes } = atelierDuMorceau([scene, decors]);
    const peintes = (celles: typeof portes) => ebaucheDuMorceau([scene, decors], celles).ebauche.filter((l) => l.mat === 'door').reduce((n, l) => n + l.indices.length / 6, 0);
    expect([peintes(portes), peintes([])]).toEqual([1, 0]);
  });

  it('ne montrent de loin que la face du dehors d’un bois plaqué au mur, et toutes celles d’une saillie', () => {
    const [e] = emprisesDuBati(sceneDe(40, [maison('logis', rectangle(10, 10, 20, 18))])).values();
    const pave = (x0: number, x1: number, z0: number, z1: number) => {
      const quad = (...pts: FaceDeBati['pts']) => ({ pts, mat: 'oak' }) as FaceDeBati;
      const faces = [
        quad([x0, 1, z0], [x1, 1, z0], [x1, 2, z0], [x0, 2, z0]),
        quad([x0, 1, z1], [x1, 1, z1], [x1, 2, z1], [x0, 2, z1]),
        quad([x0, 1, z0], [x0, 1, z1], [x0, 2, z1], [x0, 2, z0]),
        quad([x1, 1, z0], [x1, 1, z1], [x1, 2, z1], [x1, 2, z0]),
        quad([x0, 2, z0], [x1, 2, z0], [x1, 2, z1], [x0, 2, z1]),
      ];
      return { emprise: e.id, cote: null, prim: 'box', faces } as unknown as PieceDeBati;
    };
    const [ax, az] = e.anneau[0], [bx, bz] = e.anneau[1], n = normaleDehors(e, 0), mx = (ax + bx) / 2, mz = (az + bz) / 2;
    expect(n[0]).toBeCloseTo(0);
    const poutre = pave(mx - 0.1, mx + 0.1, mz - 0.05, mz + 0.05), dehors = facesAuLoin(poutre, e);
    expect(dehors).toHaveLength(1);
    expect(dehors[0].pts.every((p) => Math.abs(p[2] - (mz + 0.05 * n[2])) < 1e-9)).toBe(true);
    expect(facesAuLoin(pave(mx - 0.1, mx + 0.1, mz - 0.5, mz + 0.5), e)).toHaveLength(5);
    expect(facesAuLoin(poutre, undefined)).toHaveLength(5);
  });

  it('ne gardent à l’horizon que les faces larges, et d’un bloc une colonne, ni fil ni relief posé sur un mur', () => {
    const face = (l: number, h: number): FaceDeBati => ({ mat: 'oak', hex: 0, lin: [0, 0, 0], pts: [[0, 0, 0], [l, 0, 0], [l, h, 0], [0, h, 0]], uv: [] });
    const [mur, latte] = [face(4, 3), face(4, 0.1)], facette = (x: number): FaceDeBati => ({ ...latte, pts: latte.pts.map(([l, h]) => [x + h, l, x]) });
    expect(facesALHorizon({ prim: 'box', faces: [mur, latte] })).toEqual([mur]);
    expect(facesALHorizon({ prim: 'cyl', faces: [facette(0), facette(3)] })).toHaveLength(2);
    expect(facesALHorizon({ prim: 'cyl', faces: [facette(0), facette(0.05)] })).toEqual([]);
    expect(facesALHorizon({ prim: 'sculpture', faces: [latte, { ...latte, pts: latte.pts.map(([l, h]) => [l, h + 2, 0.04]) }] })).toEqual([]);
    expect(facesALHorizon({ prim: 'sculpture', faces: [mur, latte] })).toEqual([mur]);
  });

  it('se servent en octets, relus à deux millimètres et au même dessin, bien plus courts que leurs sommets', () => {
    const scene = sceneDe(60, rangee(0, 5)), { lots: [vantail, ...lots] } = atelierDuMorceau([scene, decorsDuBati(scene, cat)]);
    const vantaux: [string, LotDeBati[]][] = [['porte', [vantail]], ['poterne', []]], octets = ecrireLeDessin({ lots, vantaux }), lu = lireLeDessin(octets.buffer);
    expect(lu.vantaux.map(([id, siens]) => [id, siens.length])).toEqual(vantaux.map(([id, siens]) => [id, siens.length]));
    const tous = (d: typeof lu) => [...d.lots, ...d.vantaux.flatMap(([, siens]) => siens)], ecrits = tous({ lots, vantaux });
    const ecart = (a: ArrayLike<number>, b: ArrayLike<number>) => {
      expect(a).toHaveLength(b.length);
      return Array.from(a).reduce((m, v, j) => Math.max(m, Math.abs(v - b[j])), 0);
    };
    tous(lu).forEach(({ positions, uv, normales, ...exact }, i) => {
      const { positions: p, uv: t, normales: n, ...attendu } = ecrits[i];
      expect(exact).toEqual(attendu);
      expect(ecart(positions, p)).toBeLessThan(2e-3);
      expect(ecart(uv, t)).toBeLessThan(3e-3);
      expect(ecart(normales, n)).toBeLessThan(7);
    });
    const sommets = ecrits.reduce((somme, l) => somme + l.positions.length / 3, 0);
    expect(gzipSync(octets, { level: 9 }).length / sommets).toBeLessThan(2);
  });

  it('montrent de loin les volets clos d’une fenêtre, et jamais sa vitre', () => {
    const matieres = (volets?: 'clos') => {
      const logis = maison('logis', rectangle(10, 10, 20, 18), [3, 5, 7].map((x, graine) => ({ type: 'fenetre', cote: 0, x: x - 5, y: 1.5, z: 0.1, w: 0.9, h: 1.2, couleur: '#584333', graine, volets })));
      Object.assign(logis.batisseur!, { fenetresManuelles: true });
      const scene = sceneDe(40, [logis]);
      return new Set(ebaucheDuMorceau([scene, decorsDuBati(scene, cat)], []).ebauche.map((l) => l.mat).filter((mat) => ['iron', 'worn'].includes(mat)));
    };
    expect(matieres().has('worn')).toBe(false);
    expect([...matieres('clos')]).toEqual(['worn']);
  });

  it('bâtissent par parts l’îlot bâti d’un coup', () => {
    const scene = sceneDe(60, rangee(0, 1, 0)), decors = decorsDuBati(scene, cat);
    const [m0, m1, m2, m3] = scene.emprises!;
    const parts = [{ emprises: [m0, m1, m2], voisine: 'm2' }, { emprises: [m1, m2, m3], voisine: 'm1' }]
      .map(({ emprises, voisine }) => atelierDuMorceau([{ ...scene, emprises }, decors, [], new Set([voisine])]));
    memeBati(reunirLeBati(parts), atelierDuMorceau([scene, decors]));
  });

  it('rangent leurs lots par portée : la masse se voit de loin, les baguettes de près, le dedans à part', () => {
    const { lots } = batir(40, [maison('logis', rectangle(10, 10, 20, 18))]);
    const sommets = (portee: (typeof lots)[number]['portee']) => lots.filter((l) => l.portee === portee).reduce((n, l) => n + l.positions.length / 3, 0);
    expect(lots.filter((l) => l.portee === 'loin').map((l) => l.mat)).toEqual(expect.arrayContaining(['roof', 'mortar']));
    expect(sommets('pres')).toBeGreaterThan(sommets('loin'));
    expect(sommets('dedans')).toBeGreaterThan(0);
  });
});


describe('une bannière murale', () => {
  it('partie, porte une couleur de chaque côté de son milieu', () => {
    const teintes = (parti?: string) => {
      const drap: Ajout = { type: 'banniereMurale', cote: 0, x: 0, y: 5, z: 0.3, w: 2, h: 3, embleme: { id: 'crane-couronne' }, tailleDeLEmbleme: 1, decoupe: 'pointe', couleur: '#0000ff', parti };
      const { lots } = batir(40, [maison('logis', rectangle(10, 10, 20, 18), [drap])]);
      return new Set(lots.filter((l) => l.mat === 'linge').flatMap(({ positions: p, couleurs: c }) => Array.from({ length: p.length / 3 }, (_, i) => i)
        .filter((i) => Math.abs(p[3 * i] - 15) > 0.1 && Math.max(c[3 * i], c[3 * i + 2]) > 4 * c[3 * i + 1]).map((i) => `${p[3 * i] < 15} ${c[3 * i] > c[3 * i + 2]}`)));
    };
    expect(teintes()).toEqual(new Set(['true false', 'false false']));
    expect(teintes('#ff0000')).toEqual(new Set(['true true', 'false false']));
  });
});

describe('les piliers nobles d’une clôture', () => {
  const pilier = (id: string, x: number, extra: object = {}): Emprise => {
    const e = creerEmprise(id, enCases(rectangle(x, 10, x + 0.8, 10.8)), rep, { style: { id: 'maison' }, batisseur: { type: 'cloture', nature: 'pilierDeCloture', h: 3, pierre: '#d8ccb2' } });
    return { ...e, batisseur: { ...e.batisseur!, ...extra } as Emprise['batisseur'] };
  };
  const sommetDes = (lots: LotDeBati[]) => Math.max(...lots.flatMap(({ positions: p }) => Array.from({ length: p.length / 3 }, (_, i) => p[3 * i + 1])));
  const hauteDe = (...emprises: Emprise[]) => sommetDes(batir(40, emprises).lots);

  it('portent une boule, un griffon plus haut qu’elle, ou un écu qui ne dépasse pas leur tête', () => {
    const nu = hauteDe(pilier('p', 10)), boule = hauteDe(pilier('p', 10, { couronnement: 'boule' })), griffon = hauteDe(pilier('p', 10, { couronnement: 'griffon' }));
    expect(boule).toBeGreaterThan(nu + 0.5);
    expect(griffon).toBeGreaterThan(boule + 0.3);
    expect(hauteDe(pilier('p', 10, { blason: '#33476b' }))).toBeCloseTo(nu, 5);
  });

  it('tiennent une grille droite, ou en arc qui monte plus haut', () => {
    const [droite, arquee] = (['droite', 'arquee'] as const).map((grille) => {
      const { portes } = batir(40, [pilier('p', 10, { portailVers: { pilier: 'q', hauteurM: 4, teinte: '#a98240', grille } }), pilier('q', 14)]);
      return sommetDes(portes[0].vantail!);
    });
    expect(arquee - droite).toBeCloseTo(0.32 * 4, 1);
  });

  it('refusent un écu ou un couronnement ailleurs que sur un pilier de pierre', () => {
    const { batisseur, ...reste } = pilier('p', 10);
    for (const nature of ['mur', 'pilierDeCloture'] as const)
      expect(jugerSousCatalogue(cat, () => empriseSchema.safeParse({ ...reste, batisseur: { ...batisseur, nature, blason: '#33476b' } })).success).toBe(nature === 'pilierDeCloture');
  });
});

describe('le bâti sur la pente', () => {
  /** Une rampe régulière : 0 m au bord ouest, 6 m à 60 m de là. */
  const etage = (emprises: Emprise[], terrasses: NonNullable<Scene['terrasses']> = [], fleuve?: Scene['fleuve']) => {
    const scene = { ...sceneDe(80, emprises), terrasses, ...(fleuve && { fleuve }), courbesDeNiveau: [
      { id: 'pied', altitudeM: 0, contour: enCases(rectangle(0, 0, 80, 80)) }, { id: 'haut', altitudeM: 6, contour: enCases(rectangle(60, 1, 79, 79)) },
    ] };
    const { lots } = atelierDuMonde(scene, decorsDuBati(scene, cat)), sommets = lots.flatMap(({ positions: p }) => Array.from({ length: p.length / 3 }, (_, i) => [p[3 * i], p[3 * i + 1], p[3 * i + 2]]));
    return { sommets, altitude: altitudeDeLaScene(scene, [])! };
  };
  const cotes = (sommets: number[][]) => [Math.min(...sommets.map((p) => p[1])), Math.max(...sommets.map((p) => p[1]))];

  it('lève une maison d’un bloc et ferme jusqu’à la rue la plus basse le jour qu’elle laisse', () => {
    const m1 = maison('m', rectangle(20, 36, 32, 44)), plat = cotes(batir(80, [m1]).lots.flatMap(({ positions: p }) => Array.from({ length: p.length / 3 }, (_, i) => [0, p[3 * i + 1]])));
    const { sommets, altitude } = etage([m1]), [bas, haut] = cotes(sommets), niveau = altitude.deLEmprise('m')!;
    expect(niveau).toBeGreaterThan(1);
    expect(haut).toBeCloseTo(plat[1] + niveau, 4);
    expect(bas, 'le soubassement passe sous la rue').toBeLessThan(altitude.rue(20, 40));
  });

  it('descend jusqu’à la rue le talus d’une tour que la pente déchausse', () => {
    const m = maison('m', rectangle(20, 36, 32, 44)), b = m.batisseur as Maison;
    const { sommets, altitude } = etage([{ ...m, batisseur: { ...b, genre: 'bastion', floors: 3, story: 3, h: 9.3, rise: 0, couronne: 'parapet', talus: { saillieM: 3, hauteurM: 6, cotes: [0, 1, 2, 3] } } }]);
    const coin = sommets.filter(([x, , z]) => x < 17.5 && z < 33.5);
    expect(coin.length).toBeGreaterThan(0);
    for (const [x, y, z] of coin) expect(y).toBeLessThan(altitude.rue(x, z));
  });

  it('fait suivre la pente à une clôture, de la même hauteur partout', () => {
    const mur = creerEmprise('mur', enCases(rectangle(10, 40, 50, 40.4)), rep, { style: { id: 'maison' }, batisseur: { type: 'cloture', nature: 'mur', h: 2, pierre: '#999183' } });
    const { sommets, altitude } = etage([mur]);
    const crete = (x: number) => Math.max(...sommets.filter((p) => Math.abs(p[0] - x) < 1.5).map((p) => p[1])) - altitude.rue(x, 40);
    expect(crete(48)).toBeCloseTo(crete(12), 0);
    expect(altitude.rue(48, 40) - altitude.rue(12, 40)).toBeGreaterThan(2);
  });

  it('plante des merlons réguliers sur les deux nus d’un mur crénelé, et les refuse à un muret', () => {
    const mur = (champs: object) => creerEmprise('mur', enCases(rectangle(10, 40, 50, 43)), rep, { style: { id: 'maison' }, batisseur: { type: 'cloture', nature: 'mur', h: 6, pierre: '#999183', ...champs } });
    const hauts = (e: Emprise) => batir(80, [e]).lots.flatMap(({ positions: p }) => Array.from({ length: p.length / 3 }, (_, i) => [p[3 * i], p[3 * i + 1], p[3 * i + 2]])).filter(([, y]) => y > 6.5);
    expect(hauts(mur({}))).toEqual([]);
    const merlons = hauts(mur({ creneaux: true }));
    expect(cotes(merlons)[1]).toBeCloseTo(6.85);
    for (const nord of [true, false]) {
      const xs = [...new Set(merlons.filter(([x, , z]) => x > 11 && x < 49 && z < 41 === nord).map(([x]) => x.toFixed(2)))];
      expect(xs.length).toBeGreaterThan(40);
    }
    expect(merlons.every(([, , z]) => z > 39.95 && z < 43.05), 'à l’aplomb du mur').toBe(true);
    const admis = (e: Emprise) => jugerSousCatalogue(cat, () => empriseSchema.safeParse(e).success);
    expect(admis(mur({ creneaux: true }))).toBe(true);
    expect(admis(mur({ nature: 'muret', h: 1, creneaux: true }))).toBe(false);
  });

  it('monte le mur d’une rive jusqu’à la rue qui la borde', () => {
    const { sommets, altitude } = etage([], [], [{ x: 10, nord: 20, sud: 50 }, { x: 50, nord: 20, sud: 50 }]);
    for (const x of [12, 30, 48]) for (const rive of [20, 50]) {
      const haut = Math.max(...sommets.filter((p) => Math.abs(p[0] - x) < 1.1 && Math.abs(p[2] - rive) < 0.05).map((p) => p[1]));
      expect(Math.abs(haut - altitude.rue(x, rive)), `${x} ${rive}`).toBeLessThan(0.2);
    }
  });

  it('fait franchir à une clôture le mur d’une terrasse par une marche, d’un bloc', () => {
    const mur = creerEmprise('mur', enCases(rectangle(10, 40, 50, 40.4)), rep, { style: { id: 'maison' }, batisseur: { type: 'cloture', nature: 'mur', h: 2, pierre: '#999183' } });
    const { sommets, altitude } = etage([mur], [{ id: 't', altitudeM: 9, contour: enCases(rectangle(29, 30, 60, 50)) }]);
    const cretes = (x0: number, x1: number) => cotes(sommets.filter((p) => p[0] > x0 && p[0] < x1))[1];
    expect(cretes(32, 48) - 9).toBeCloseTo(cretes(10, 14) - altitude.rue(12, 40), 0);
    expect(cretes(24, 26)).toBeLessThan(altitude.rue(26, 40) + 3);
  });

  it('tend une courtine droite d’une tour à l’autre, par-dessus les bosses du terrain, et la fonde sur lui', () => {
    const [a, b] = [maison('a', rectangle(10, 36, 18, 44)), maison('b', rectangle(50, 36, 58, 44))];
    if (a.batisseur?.type !== 'maisonMarchande') throw new Error('maison attendue');
    const tours = [{ ...a, batisseur: { ...a.batisseur, courtines: [{ vers: 'b' }] } }, b], butte = [{ id: 't', altitudeM: 5, contour: enCases(rectangle(24, 30, 32, 50)) }];
    const crete = (x: number, { sommets }: ReturnType<typeof etage>) => Math.max(...sommets.filter((p) => Math.abs(p[0] - x) < 3).map((p) => p[1]));
    const nue = etage(tours), bossue = etage(tours, butte);
    expect(crete(28, bossue)).toBeCloseTo(crete(28, nue), 1);
    expect(crete(40, bossue) - crete(28, bossue), 'la pente d’une tour à l’autre').toBeCloseTo((nue.altitude.deLEmprise('b')! - nue.altitude.deLEmprise('a')!) * 12 / 32, 0);
  });
});

describe('un parement creusé', () => {
  it('perd sa pierre au droit de ses trous, et la retrouve à leur fond', () => {
    const atelier = atelierDeBati(), aire = (cote: number) => atelier.pieces.flatMap((p) => p.faces).filter(({ pts }) => pts.every((p) => Math.abs(p[2] - cote) < 1e-6))
      .reduce((somme, { pts }) => somme + Math.abs(aireOrientee(pts.map(([x, y]) => ({ x, y })))), 0);
    creuserUnParement(atelier, 'stone', 0x999183, { u: 0, v: 4, bas: 0, haut: 3, z: 2, s: 1 }, [{ x: 1, y: 1, w: 0.3, h: 0.4 }, { x: 3, y: 2, w: 0.3, h: 0.4 }], 0.45);
    expect(aire(2)).toBeCloseTo(12 - 0.24, 6);
    expect(aire(1.55)).toBeCloseTo(0.24, 6);
  });
});

describe('la terrasse d’une tour', () => {
  const rampart = (plus: Partial<Maison> = {}) => {
    const e = maison('tour', rectangle(10, 10, 19, 19), []);
    return { ...e, batisseur: { ...(e.batisseur as Maison), genre: 'bastion' as const, floors: 3, story: 3, h: 9.3, rise: 0, escalier: 'vis' as const, couronne: 'parapet' as const, fenetresManuelles: true,
      tourelles: [{ x: enCases([[18, 18]])[0].x, y: enCases([[18, 18]])[0].y, radiusM: 1.25, futM: 5.2, flecheM: 6.4 }], ...plus } };
  };
  it('a son plan, et laisse le sien au bâtiment d’un autre morceau', () => {
    const { batiments, plans } = batir(100, [rampart(), maison('loin', rectangle(60, 60, 72, 70))]);
    expect(plans).toHaveLength(2);
    expect(batiments.map((b) => [b.id, Math.min(...b.plan.planchers[0].contour.map((p) => p.x))])).toEqual([['loin', 60]]);
  });
  it('se gagne par la vis, qui en perce la dalle, et mène de plain-pied dans sa tourelle', () => {
    const { plans, escaliers, lots } = batir(30, [rampart()]), vis = escaliers.find((v) => v.emprise === 'tour')!, terrasse = plans[0].planchers.find((c) => c.aCiel)!;
    expect([terrasse.sol, coteDuPalier(vis, vis.niveaux - 1)]).toEqual([9.3, 9.3]);
    const dalle = lots.filter((l) => l.mat === 'stone').flatMap((l) => Array.from({ length: l.indices.length / 3 }, (_, t) => [0, 1, 2].map((k) => [0, 1, 2].map((d) => l.positions[3 * l.indices[3 * t + k] + d])))).filter((t) => t.every((p) => Math.abs(p[1] - 9.3) < 1e-3));
    const couverte = (x: number, y: number) => dalle.some((t) => dansLeContour({ x, y }, t.map(([u, , v]) => ({ x: u, y: v }))));
    const dansLaVolee = { x: vis.x - 0.6 * vis.rayon * Math.cos(vis.angle), y: vis.z - 0.6 * vis.rayon * Math.sin(vis.angle) }, depart = sortieDe(vis);
    expect([couverte(depart.x, depart.y), couverte(dansLaVolee.x, dansLaVolee.y)]).toEqual([true, false]);
    const espace = espaceLibre(plans, { ouverte: () => true }), [tourelle] = tourellesDePlainPied(rampart(), sceneDe(30, [rampart()]));
    const seuil = [tourelle.contour[tourelle.porte], tourelle.contour[(tourelle.porte + 1) % 8]].reduce((m, p) => ({ x: m.x + p.x / 2, y: m.y + p.y / 2 }), { x: 0, y: 0 });
    const vers = (p: number) => ({ x: 18 + p * (seuil.x - 18), y: 18 + p * (seuil.y - 18) });
    expect(espace.aller(vers(1.8), vers(0.1), 9.3)).toBe(9.3);
    expect(espace.passe({ x: 18, y: 18 }, { x: 18, y: 21 }, 9.3)).toBe(false);
  });
  it.each([['sans couronne', { couronne: undefined }], ['sous une cheminée', { cheminee: true }]] as const)('se refuse %s', (_nom, plus) => {
    const juger = (e: Emprise) => jugerSousCatalogue(cat, () => empriseSchema.safeParse(e)).success;
    expect([juger(rampart()), juger(rampart(plus))]).toEqual([true, false]);
  });
});
