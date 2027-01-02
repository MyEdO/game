import { poserGalerie } from './galerie';
import { poserOriel } from './oriel';
import { dansLeContour } from '../../../geometry/contour';
import { enPierreNaine } from './pierreNaine';
import { describe, expect, it } from 'vitest';
import { lotDe } from './lot';
import { RETOUR_DE_POSE_M } from '../../../data/schemas/piecesDArete';
import { solDEtage } from '../poseDuDecor';
import { EYE_H } from '../relief';
import type { Emprise } from '../scene';
import { jugerSousCatalogue } from '../../../data/schemas/catalogue/references';
import {
  empriseSchema,
  MODELES_D_APPLIQUE,
  type ModeleDApplique,
  MODELES_DE_FENETRE,
  MODELES_DE_VITRAIL,
  MODELES_DE_PORTAIL,
  MODELES_DE_PORTE,
  type ModeleDeFenetre,
  type ModeleDeVitrail,
  type ModeleDePortail,
  type ModeleDePorte,
} from '../../../data/schemas/grammaire/bati';
import { encombrementDHabillage, encombrementDePorte, type HabillageDeMur } from '../../../data/schemas/grammaire/encombrementDesAjouts';
import type { Batiment } from '../../../data/schemas/grammaire/batiment';
import { decorsDuBati, obstaclesDesDecors } from '../volume/passagesDuCorps';
import { posesDesDecors } from '../volume/volume';
import { poseDesAppliques } from './appliques';
import { atelierDeBati, estUneVitre } from './atelier';
import { atelierDuMonde, type BatiDUnMorceau, atelierDuMorceau } from './atelierDuMonde';
import { poseDesAuvents, poseDesEnseignesPeintes, poseDesLanternes } from './garnitures';
import { poseDesFenetres } from './modelesDeFenetre';
import { poseDesPortes } from './modelesDePorte';
import { signalementsDesMeubles } from '../batiment/meubles';
import { boucheLaVitre } from './vitres';
import { couperEmprise, modifierContour, segmentsDeToit, tracerToit, creerEmprise } from './tracerEmprise';
import { poserPorteDeCharge, type PorteDeCharge } from './porteDeCharge';
import { poserGuichet, type Guichet } from './guichet';
import { type Ajout, batir, cat, enCases, m, maison, type Maison, rectangle, rep, sceneDe, type Secteur } from '../../../bati.testkit';

/** L'aire (m²) des triangles d'une matière. */
const aireDes = ({ lots }: Pick<BatiDUnMorceau, 'lots'>, mat: string) => lots.filter((l) => l.mat === mat).reduce((aire, { positions: p, indices }) => {
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => [0, 1, 2].map((d) => p[3 * indices[i + k] + d])), [u, v] = [b, c].map((q) => q.map((x, d) => x - a[d]));
    aire += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
  }
  return aire;
}, 0);

describe('les meubles d’étage', () => {
  it('tiennent au plancher de la maison où ils tombent, et s’y contournent ; hors d’une maison, rien ne les porte', () => {
    const lit = (id: string, xM: number) => ({ id, kind: 'prop' as const, decor: { id: 'lit' as const }, z: 1, pos: { x: xM / m, y: 14 / m } });
    const scene = sceneDe(30, [maison('auberge', rectangle(10, 10, 20, 18))], [lit('dedans', 14), lit('dehors', 24)]);
    expect(posesDesDecors(scene, cat).map((p) => [p.entId, p.piedM])).toEqual([['dedans', 3.2]]);
    const corps = obstaclesDesDecors(scene, cat, EYE_H);
    expect(corps.length).toBeGreaterThan(0);
    for (const { bas, haut, contour } of corps) {
      expect(bas).toBe(3.2);
      expect(haut).toBeGreaterThan(3.3);
      for (const p of contour) expect([p.x > 10, p.x < 20, p.y > 10, p.y < 18]).toEqual([true, true, true, true]);
    }
  });
});

describe('les meubles de cave', () => {
  it('tiennent au sol de la cave de leur bâtiment, et s’y contournent ; sans cave, ils ne sont à aucun étage', () => {
    const lit = (id: string, xM: number) => ({ id, kind: 'prop' as const, decor: { id: 'lit' as const }, z: -1, pos: { x: xM / m, y: 14 / m } });
    const scene = sceneDe(30, [maison('auberge', rectangle(4, 10, 14, 18)), maison('grange', rectangle(18, 10, 28, 18))], [lit('dedans', 9), lit('sans-cave', 23)],
      [{ id: 'auberge', emprises: ['auberge'], caveM: 2.6 }]);
    expect(scene.entities.slice(0, 2).map((e) => solDEtage(scene, e, cat))).toEqual([-2.6, undefined]);
    expect(posesDesDecors(scene, cat).find((p) => p.entId === scene.entities[0].id)?.piedM).toBe(-2.6);
    const corps = obstaclesDesDecors(scene, cat, EYE_H);
    expect(corps.length).toBeGreaterThan(0);
    for (const { bas, haut } of corps) expect([bas, haut > -2.5, haut < 0]).toEqual([-2.6, true, true]);
  });

  it('tiennent aussi au sol d’un souterrain qui sort de sous la maison', () => {
    const caisse = (id: string, xM: number) => ({ id, kind: 'prop' as const, decor: { id: 'coffre' as const }, z: -1, pos: { x: xM / m, y: 14 / m } });
    const tunnel = { id: 'tunnel', label: 'Souterrain', niveau: -1, contour: rectangle(12, 12, 26, 16).map(([x, z]) => ({ x, z })) };
    const scene = sceneDe(30, [maison('auberge', rectangle(4, 10, 14, 18))], [caisse('au-bout', 23), caisse('plus-loin', 28)], [{ id: 'auberge', emprises: ['auberge'], caveM: 2.6, pieces: [tunnel] }]);
    expect(scene.entities.slice(0, 2).map((e) => solDEtage(scene, e, cat))).toEqual([-2.6, undefined]);
    // Dans une ville, la scène d'un secteur a son origine au relevé.
    const contour = tunnel.contour.map(({ x, z }) => ({ x: x + 100, z: z - 40 })), ailleurs = { ...scene, origineDuReleve: { x: 100, z: -40 }, batiments: [{ id: 'auberge', emprises: ['auberge'], caveM: 2.6, pieces: [{ ...tunnel, contour }] }] };
    expect(posesDesDecors(ailleurs, cat).find((p) => p.entId === 'au-bout')?.piedM).toBe(-2.6);
  });

  it('courent en frise au-dedans de deux maisons jointes, quel que soit le nombre de murs de chacune', () => {
    const halle: [number, number][] = [[4, 10], [14, 10], [14, 18], [9, 20], [4, 18]], cuves: [number, number][] = [[14, 10], [20, 10], [20, 18], [14, 18]], enPoints = (c: readonly (readonly [number, number])[]) => c.map(([x, z]) => ({ x, z }));
    const pierres = (matiere: 'pierreNaine' | 'stone') => {
      const scene = sceneDe(30, [maison('halle', halle), maison('cuves', cuves)], [], [{
        id: 'halle', emprises: ['halle', 'cuves'], cloison: { matiere, epaisseurM: 0.3 }, limites: [{ entre: ['nef', 'chai'], forme: 'arcade', traveeM: 3, matiere, epaisseurM: 0.4 }],
        pieces: [{ id: 'nef', label: 'Nef', niveau: 0, contour: enPoints(halle) }, { id: 'chai', label: 'Chai', niveau: 0, contour: enPoints(cuves) }],
      }]);
      return atelierDuMonde(scene, decorsDuBati(scene, cat)).lots.reduce((n, { positions }) => n + positions.length, 0);
    };
    expect(pierres('pierreNaine')).toBeGreaterThan(pierres('stone'));
  });

  it('n’ont pas de frise au-dessus des murs, dans le comble', () => {
    const contour: [number, number][] = [[4, 10], [14, 10], [14, 18], [4, 18]], e = maison('halle', contour), b = e.batisseur as Maison;
    const { lots, plans } = batir(30, [{ ...e, batisseur: { ...b, rise: 4 } }], [], [{ id: 'halle', emprises: ['halle'], cloison: { matiere: 'pierreNaine', epaisseurM: 0.3 }, pieces: [{ id: 'nef', label: 'Nef', niveau: 0, contour: contour.map(([x, z]) => ({ x, z })) }] }]);
    expect(plans[0].planchers.map((p) => !!p.comble)).toEqual([false, false, true]);
    const cotes = lots.filter((l) => l.mat === 'pierreNaine').flatMap((l) => Array.from({ length: l.positions.length / 3 }, (_, i) => l.positions[3 * i + 1]));
    expect(cotes.length).toBeGreaterThan(0);
    expect(Math.max(...cotes)).toBeLessThan(b.h + 0.1);
  });

  it('se signalent quand ils percent le plancher du rez, sauf sous un vide', () => {
    const armoire = { id: 'armoire', kind: 'prop' as const, decor: { id: 'armoire-de-maitrise' as const }, z: -1, pos: { x: 9 / m, y: 14 / m } };
    const dits = (caveM: number, vides: { x: number; z: number }[][] = []) => {
      const rez = { id: 'salle', label: 'Salle', niveau: 0, contour: rectangle(4, 10, 14, 18).map(([x, z]) => ({ x, z })), vides };
      const scene = sceneDe(30, [maison('auberge', rectangle(4, 10, 14, 18))], [armoire], [{ id: 'auberge', emprises: ['auberge'], caveM, pieces: [rez] }]);
      return signalementsDesMeubles(scene, cat, atelierDuMonde(scene, decorsDuBati(scene, cat)), (id) => id).map((s) => s.decor);
    };
    expect(dits(2.4)).toEqual(['armoire']);
    expect(dits(3.4)).toEqual([]);
    expect(dits(2.4, [rectangle(6, 12, 12, 16).map(([x, z]) => ({ x, z }))])).toEqual([]);
  });
});

describe('les meubles d’une maison à retraits', () => {
  it('tiennent au contour de leur propre niveau, celui du rez en cave', () => {
    const large = maison('large', rectangle(10, 10, 20, 18)), coffre = (id: string, z: number, xM: number) => ({ id, kind: 'prop' as const, decor: { id: 'coffre' as const }, z, pos: { x: xM / m, y: 14 / m } });
    const e: Emprise = { ...large, batisseur: { ...(large.batisseur as Maison), floors: 3, h: 9.6, retraitsDeNiveau: [{ niveau: 0, cote: 1, retraitM: -4 }, { niveau: 1, cote: 1, retraitM: -2 }] } };
    const scene = sceneDe(30, [e], [coffre('cave', -1, 23), coffre('premier', 1, 21), coffre('hors', 1, 23), coffre('dernier', 2, 21)], [{ id: 'large', emprises: ['large'], caveM: 2.6 }]);
    expect(scene.entities.slice(0, 4).map((d) => solDEtage(scene, d, cat))).toEqual([-2.6, 3.2, undefined, undefined]);
    const combles = sceneDe(30, [e], [coffre('comble', 3, 19), coffre('trop-haut', 4, 19)]);
    expect(combles.entities.slice(0, 2).map((d) => solDEtage(combles, d, cat))).toEqual([9.6, undefined]);
  });
});

describe('les escaliers des maisons', () => {
  it('monte par des volées là où elles tiennent, et nomme les étages qu’aucune n’atteint', () => {
    const { batiments, sansAcces, escaliers, lots } = batir(40, [maison('etroite', rectangle(4, 4, 5.6, 5.6)), maison('large', rectangle(15, 15, 27, 25))]);
    expect(batiments.map((b) => b.id)).toEqual(['large']);
    expect(sansAcces.map((s) => s.emprise)).toEqual(['etroite']);
    expect(escaliers).toEqual([]);
    expect(lots.length).toBeGreaterThan(0);
  });

  it('laissent au plan d’un bâtiment l’escalier des maisons que ses baies d’étage joignent', () => {
    const volee = { type: 'volee' as const, id: 'montee', niveau: 0, trajet: [{ x: 6, z: 11 }, { x: 10, z: 11 }], largeurM: 1 };
    const baie = { type: 'baie' as const, id: 'joint', niveau: 1, x: 14, z: 7, largeurM: 1, hauteurM: 2 };
    const porte: Ajout = { type: 'porteDeFacade', modele: 'cloutee', cote: 0, x: 0, z: 0.1, largeurM: 1.2, hauteurM: 2.2, couleur: '#8a7358', teinte: '#5a3f29' };
    const montees = (...passages: Batiment['passages'] & {}) => batir(40, [maison('ouest', rectangle(4, 4, 14, 12), [porte]), maison('est', rectangle(14, 4, 24, 12), [porte])], [],
      [{ id: 'jumelles', emprises: ['ouest', 'est'], passages }]).plans[0].volees.filter((v) => v.bas === 0).map((v) => v.passage);
    expect(montees(volee)).toEqual(['jumelles|montee', 'jumelles|est-escalier-0']);
    expect(montees(volee, baie)).toEqual(['jumelles|montee']);
  });
  it('garde une vis dans la tour qui la demande', () => {
    const tour = maison('tour', rectangle(4, 4, 10, 10));
    if (tour.batisseur?.type === 'maisonMarchande') tour.batisseur.escalier = 'vis';
    const { batiments, escaliers } = batir(40, [tour]);
    expect(batiments).toEqual([]);
    expect(escaliers.map((s) => s.emprise)).toEqual(['tour']);
  });
});

describe('le dedans des façades', () => {
  it('prend la matière des cloisons du bâtiment, et de pierre, ses sols aussi', () => {
    const aire = (matiere: NonNullable<Batiment['cloison']>['matiere'], lot: string) => batir(30, [maison('salle', rectangle(10, 10, 20, 18))], [],
      [{ id: 'salle', emprises: ['salle'], cloison: { matiere, epaisseurM: 0.3 }, pieces: [{ id: 'salle', label: 'Salle', niveau: 0, contour: rectangle(10, 10, 20, 18).map(([x, z]) => ({ x, z })) }] }])
      .lots.filter((l) => l.mat === lot).reduce((s, l) => s + l.positions.length, 0);
    expect(aire('mortar', 'torchis')).toBeGreaterThan(aire('stone', 'torchis'));
    for (const lot of ['worn', 'oak', 'ash']) expect(aire('mortar', lot), lot).toBeGreaterThan(aire('stone', lot));
    expect(aire('stone', 'stone')).toBeGreaterThan(aire('mortar', 'stone'));
    for (const lisse of ['platre', 'lambris'] as const) expect(aire(lisse, 'platre'), lisse).toBeGreaterThan(aire('mortar', 'platre'));
    expect(aire('lambris', 'oak')).toBeGreaterThan(aire('platre', 'oak'));
  });
  const salle = (champs: Partial<Batiment>, ossatureBois?: Maison['ossatureBois']) => {
    const e = maison('salle', rectangle(10, 10, 20, 18));
    return batir(30, [{ ...e, batisseur: { ...(e.batisseur as Maison), ossatureBois } }], [],
      [{ id: 'salle', emprises: ['salle'], pieces: [{ id: 'salle', label: 'Salle', niveau: 0, contour: rectangle(10, 10, 20, 18).map(([x, z]) => ({ x, z })) }], ...champs }]).lots;
  };
  const surface = (lots: BatiDUnMorceau['lots'], mat: string) => lots.filter((l) => l.mat === mat).reduce((s, l) => s + l.positions.length, 0);
  it('garde la pierre nue au pied du mur, sous le plafond et dans les retours des fenêtres', () => {
    const sallePercee = (matiere: NonNullable<Batiment['cloison']>['matiere'], baie: boolean) => {
      const e = maison('salle', rectangle(10, 10, 20, 18), baie ? [{ type: 'fenetre', cote: 0, x: 0, y: 2, z: 0, w: 0.8, h: 1.2, couleur: '#584333', graine: 1 }] : []);
      if (e.batisseur?.type === 'maisonMarchande') e.batisseur.fenetresManuelles = true;
      return batir(30, [e], [], [{ id: 'salle', emprises: ['salle'], cloison: { matiere, epaisseurM: 0.3 }, dallage: true,
        pieces: [{ id: 'salle', label: 'Salle', niveau: 0, contour: rectangle(10, 10, 20, 18).map(([x, z]) => ({ x, z })) }] }]).lots;
    };
    const ordinaire = sallePercee('mortar', false), vitree = sallePercee('mortar', true);
    for (const matiere of ['stone', 'ashlar', 'pierreNaine'] as const) {
      const nue = sallePercee(matiere, false), percee = sallePercee(matiere, true);
      for (const bois of ['oak', 'ash']) expect(surface(nue, bois), matiere).toBeLessThan(surface(ordinaire, bois));
      expect(surface(percee, 'ash') - surface(nue, 'ash'), matiere).toBeLessThan(surface(vitree, 'ash') - surface(ordinaire, 'ash'));
      expect(surface(percee, 'stone') - surface(nue, 'stone'), matiere).toBeGreaterThan(surface(vitree, 'stone') - surface(ordinaire, 'stone'));
    }
  });
  it('bâtit une maison naine et ses clôtures de sa pierre, et couvre ses salles de dalles nervurées', () => {
    const logis = (genre: Maison['genre'], ...cloisons: Batiment[]) => { const e = maison('salle', rectangle(10, 10, 20, 18)); return batir(30, [{ ...e, batisseur: { ...(e.batisseur as Maison), genre } }], [], cloisons).lots; };
    const naine = logis('dawi');
    for (const mat of ['stone', 'fieldstone', 'brick']) expect(surface(naine, mat), mat).toBe(0);
    expect([surface(naine, 'pierreNaine') > 0, surface(logis('marchand'), 'pierreNaine')]).toEqual([true, 0]);
    const plafond = (matiere: NonNullable<Batiment['cloison']>['matiere']) => surface(salle({ cloison: { matiere, epaisseurM: 0.3 } }), 'oak');
    expect(plafond('pierreNaine')).toBeLessThan(plafond('stone'));
    const mur = (champs: object) => batir(80, [creerEmprise('mur', enCases(rectangle(10, 40, 50, 41)), rep, { style: { id: 'maison' }, batisseur: { type: 'cloture', nature: 'mur', h: 2, pierre: '#999183', ...champs } })]).lots;
    expect([surface(mur({ appareil: 'pierreNaine' }), 'pierreNaine') > 0, surface(mur({ appareil: 'pierreNaine' }), 'fieldstone'), surface(mur({}), 'pierreNaine')]).toEqual([true, 0, 0]);
  });
  it('fonce la pierre d’une maison naine et garde la teinte de son bois', () => {
    const vive = [0.5, 0.5, 0.5], faces = ['stone', 'brick', 'oak'].map((mat) => ({ mat, lin: vive, pts: [], uv: [] }));
    const peindre = (genre: Maison['genre']) => { const e = maison('salle', rectangle(10, 10, 20, 18)); return enPierreNaine({ emprises: [{ ...e, batisseur: { ...(e.batisseur as Maison), genre } }] })({ emprise: 'salle', cote: null, faces } as never).faces; };
    const [pierre, brique, bois] = peindre('dawi').map(({ lin }) => Math.max(...lin));
    expect([pierre < 0.4, brique < 0.4, bois]).toEqual([true, true, 0.5]);
    expect(peindre('marchand')).toEqual(faces);
  });
  it('suit la cloison dite du bâtiment plutôt que son pan de bois, qu’il garde sans elle', () => {
    expect(surface(salle({}, 'fieldstone'), 'platre')).toBe(0);
    expect(surface(salle({ cloison: { matiere: 'platre', epaisseurM: 0.3 } }, 'fieldstone'), 'platre')).toBeGreaterThan(0);
  });
  it('lisse le torchis entre les bois, dehors et dedans, et laisse à la maçonnerie son enduit troué de pierres', () => {
    const nu = salle({}), ossature = salle({}, 'mortar'), dit = salle({ cloison: { matiere: 'mortar', epaisseurM: 0.3 } }, 'mortar');
    expect(surface(nu, 'mortar')).toBeGreaterThan(surface(ossature, 'mortar'));
    expect(surface(ossature, 'torchis')).toBeGreaterThan(surface(salle({}, 'fieldstone'), 'torchis'));
    expect(surface(dit, 'oak'), 'ses bois se voient aussi du dedans, cloison dite ou non').toBe(surface(ossature, 'oak'));
  });
  it('monte jusqu’au toit quand sa charpente se voit : ni plafond, ni comble, des bois au-dessus des murs', () => {
    const halle = (charpente?: Maison['charpente']) => {
      const e = maison('salle', rectangle(10, 10, 20, 22)), bati = batir(30, [{ ...e, batisseur: { ...(e.batisseur as Maison), charpente } }]), { h } = e.batisseur as Maison;
      const cotes = (mat: string) => bati.lots.filter((l) => l.mat === mat).flatMap((l) => Array.from({ length: l.positions.length / 3 }, (_, i) => l.positions[3 * i + 1]));
      return { plafond: cotes('worn').filter((y) => Math.abs(y - h) < 1e-3).length, bois: cotes('oak').filter((y) => y > h + 0.5).length };
    };
    expect(halle().plafond).toBeGreaterThan(0);
    for (const charpente of ['fermes', 'berceau'] as const) {
      expect(halle(charpente).plafond).toBe(0);
      expect(halle(charpente).bois).toBeGreaterThan(halle().bois);
    }
  });
  it('cintre son berceau de mur à mur quand le faîte descend vers un bout', () => {
    const e = maison('halle', [[14, 15], [26, 15.2], [26, 24.8], [14, 25]]);
    const [a, b, c, d] = lotDe(e, { metresPerTile: m, origineDuReleve: rep.origineDuReleve }).ring.map(([u, v]) => ({ u, v, t: 0 }));
    const faite = [{ u: (a.u + d.u) / 2, v: (a.v + d.v) / 2, t: 1 }, { u: (b.u + c.u) / 2, v: (b.v + c.v) / 2, t: 0.96 }];
    const { lots } = batir(30, [{ ...e, batisseur: { ...(e.batisseur as Maison), charpente: 'berceau', toit: { pans: [{ sommets: [a, b, faite[1], faite[0]] }, { sommets: [c, d, faite[0], faite[1]] }] } } }]);
    const lambris = lots.filter((l) => l.mat === 'worn').flatMap((l) => [...l.positions]);
    expect(lambris.length).toBeGreaterThan(0);
    expect(lambris.every(Number.isFinite)).toBe(true);
  });
  it('a un rez-de-chaussée de dalles quand le bâtiment est dallé', () => {
    expect(surface(salle({ dallage: true }), 'dallage')).toBeGreaterThan(surface(salle({}), 'dallage'));
  });
});

describe('une maison enclavée', () => {
  it('s’ouvre chez la voisine dont le mur couvre le sien, fût-il plus long', () => {
    const autour = [rectangle(4, 4, 26, 10), rectangle(4, 18, 26, 24), rectangle(4, 10, 10, 14), rectangle(4, 14, 10, 18), rectangle(16, 10, 26, 14), rectangle(16, 14, 26, 18)].map((c, i) => maison(`voisine-${i}`, c));
    const { portes, sansAcces } = batir(40, [maison('enclavee', rectangle(10, 10, 16, 18)), ...autour]);
    expect(portes.filter((p) => p.emprise === 'enclavee' && p.cote >= 0).map((p) => p.voisine?.emprise)).toEqual([expect.stringMatching(/^voisine-[01]$/)]);
    expect(sansAcces).toEqual([]);
  });
});

describe('une maison qu’on ne rejoint que par sa cave', () => {
  it('garde ses murs sans porte', () => {
    const cave = { id: 'cave', label: 'Cave', niveau: -1, contour: [[10, 10], [16, 10], [16, 18], [10, 18]].map(([x, z]) => ({ x, z })) };
    const entrees = (x: number) => batir(40, [maison('tour', rectangle(10, 10, 16, 18))], [], [{
      id: 'tour', caveM: 2.6, emprises: ['tour'], pieces: [cave, { ...cave, id: 'caveau', contour: cave.contour.map((p) => ({ ...p, x: p.x - 6 })) }],
      passages: [{ type: 'baie', id: 'souterrain', niveau: -1, x, z: 14, largeurM: 1, hauteurM: 1.9 }],
    }]).portes.filter((p) => !p.baseM).length;
    expect([entrees(16), entrees(10)]).toEqual([0, 1]);
  });
});

describe('le fil de l’enduit', () => {
  it('court d’un pan à l’autre d’un angle arrondi, dehors et dedans : une seule couture par tour de mur', () => {
    const arrondi = Array.from({ length: 9 }, (_, i) => [18 + 2 * Math.sin((i * Math.PI) / 16), 12 - 2 * Math.cos((i * Math.PI) / 16)]);
    const fils = new Map<string, number[]>();
    for (const { mat, positions, uv } of batir(30, [maison('salle', [[10, 10], ...arrondi, [20, 18], [10, 18]])], [], [{ id: 'salle', emprises: ['salle'] }]).lots) {
      if (mat !== 'mortar' && mat !== 'torchis') continue;
      for (let i = 0; i < uv.length / 2; i++) {
        if (positions[3 * i + 1] !== 0) continue;
        const pied = `${positions[3 * i].toFixed(2)},${positions[3 * i + 2].toFixed(2)}`, u = uv[2 * i], vus = fils.get(pied) ?? [];
        if (!vus.some((v) => Math.abs(v - u - Math.round(v - u)) < 1e-3)) vus.push(u);
        fils.set(pied, vus);
      }
    }
    expect(fils.size).toBeGreaterThan(20);
    expect([...fils.values()].filter((us) => us.length > 1)).toHaveLength(2);
  });
});

describe('poserLesCheminees', () => {
  const aCheminee = () => {
    const e = maison('fournil', rectangle(10, 10, 20, 18));
    if (e.batisseur?.type === 'maisonMarchande') Object.assign(e.batisseur, { cheminee: true, floors: 1, h: 3.52 });
    return e;
  };
  const four = (id: string, x: number, y: number) => ({ id, kind: 'prop' as const, decor: { id: 'four-a-pain' as const }, facing: 'N' as const, pos: { x: x / m, y: y / m } });

  it('relie à une seule cheminée les foyers à conduit posés dans la maison, sans bâtir d’âtre', () => {
    const { conduits, cheminees } = batir(30, [aCheminee()], [four('ouest', 13, 13), four('est', 15, 13)]);
    const pieds = conduits.filter((c) => c.bas === 2.8), tetes = new Set(conduits.filter((c) => c.haut === Math.max(...conduits.map((q) => q.haut))).map((c) => JSON.stringify(c.contour)));
    expect(cheminees).toHaveLength(1);
    expect(pieds).toHaveLength(2);
    expect(tetes.size).toBe(1);
    expect(Math.min(...conduits.map((c) => c.bas))).toBe(2.8);
  });

  it('donne une souche à chaque groupe de foyers trop éloignés pour en partager une', () => {
    const longue = maison('fournil', rectangle(10, 10, 44, 18));
    if (longue.batisseur?.type === 'maisonMarchande') Object.assign(longue.batisseur, { cheminee: true, floors: 1, h: 3.52 });
    const { conduits, cheminees } = batir(60, [longue], [four('ouest', 13, 13), four('voisin', 15, 13), four('est', 40, 13)]);
    expect(conduits.filter((c) => c.bas === 2.8)).toHaveLength(3);
    expect(cheminees.map(([x]) => x < 27).sort()).toEqual([false, true]);
  });

  it('monte le conduit d’un foyer posé de biais à l’équerre de ce foyer', () => {
    const largeurs = [0, 25].map((biaisDeg) => {
      const pied = batir(30, [aCheminee()], [{ ...four('biais', 15, 14), biaisDeg }]).conduits.find((c) => c.bas === 2.8)!.contour;
      return pied.map((p, i) => Math.hypot(pied[(i + 1) % 4].x - p.x, pied[(i + 1) % 4].y - p.y)).sort((a, b) => a - b);
    });
    largeurs[1].forEach((l, i) => expect(l).toBeCloseTo(largeurs[0][i], 6));
  });

  it('serre sous une hotte la fumée d’un large foyer posé, en une gaine étroite', () => {
    const { conduits } = batir(30, [aCheminee()], [{ ...four('large', 15, 14), decor: { id: 'cheminee-interieure' } }]);
    const cotes = conduits.map(({ bas, contour }) => ({ bas, cotes: contour.map((p, i) => Math.hypot(contour[(i + 1) % contour.length].x - p.x, contour[(i + 1) % contour.length].y - p.y)) }));
    const [hotte, gaine] = cotes.sort((x, y) => x.bas - y.bas);
    expect([hotte.bas, gaine.bas].map((b) => +b.toFixed(2))).toEqual([1.46, 2.76]);
    expect([Math.max(...hotte.cotes), Math.max(...gaine.cotes)].map((c) => +c.toFixed(2))).toEqual([2, 0.74]);
  });

  it('relie aussi un foyer posé à l’étage, depuis le plancher qui le porte', () => {
    const e = maison('logis', rectangle(10, 10, 20, 18));
    if (e.batisseur?.type === 'maisonMarchande') Object.assign(e.batisseur, { cheminee: true, floors: 2, story: 3, h: 6 });
    const { conduits, cheminees } = batir(30, [e], [{ ...four('haut', 15, 13), z: 1 }]);
    expect(cheminees).toHaveLength(1);
    expect(Math.min(...conduits.map((c) => c.bas))).toBeCloseTo(3 + 2.8, 6);
  });

  it('prend dans le mur d’une forteresse la fumée du foyer qui s’y adosse, à chaque étage', () => {
    const donjon = maison('donjon', rectangle(10, 10, 22, 22));
    if (donjon.batisseur?.type === 'maisonMarchande') Object.assign(donjon.batisseur, { genre: 'bastion', floors: 3, story: 5, h: 15 });
    const { conduits, cheminees } = batir(40, [donjon], [four('au-mur', 13, 11.4), four('au-milieu', 16, 16), { ...four('au-second', 13, 11.4), z: 2 }]);
    expect(conduits.map((c) => c.bas).sort((a, b) => a - b)).toEqual([2.8, 12.8]);
    for (const { haut, bas, contour } of conduits) {
      expect(haut).toBeLessThan(5 * Math.ceil(bas / 5));
      expect(Math.min(...contour.map((p) => p.y))).toBeGreaterThan(10);
    }
    expect(cheminees).toEqual([]);
  });

  it('monte la hotte bloc à bloc, chaque pierre en saillie sur le mortier, et plaque la brique du conduit à la même maille partout', () => {
    const { lots } = batir(30, [aCheminee()], [{ ...four('large', 15, 14), decor: { id: 'cheminee-interieure' } }]);
    const hotte = lots.find((l) => l.mat === 'moellon')!, brique = lots.find((l) => l.mat === 'brick')!;
    const saillies = new Set(Array.from({ length: hotte.positions.length / 3 }, (_, i) => Math.round(1000 * (hotte.positions[3 * i] + hotte.positions[3 * i + 2]))));
    expect(hotte.indices.length / 3).toBeGreaterThan(200);
    expect(saillies.size).toBeGreaterThan(100);
    const longueurs: number[] = [];
    for (let i = 0; i < brique.indices.length; i += 3) {
      const [a, b, c] = [...brique.indices.slice(i, i + 3)];
      const ecart = (tableau: Float32Array, n: number, p: number, q: number) => Math.hypot(...Array.from({ length: n }, (_, k) => tableau[n * p + k] - tableau[n * q + k]));
      for (const [p, q] of [[a, b], [b, c], [c, a]]) if (Math.min(...[p, q].map((k) => brique.positions[3 * k + 1])) < 3) longueurs.push(ecart(brique.positions, 3, p, q) / ecart(brique.uv, 2, p, q));
    }
    expect(longueurs.length).toBeGreaterThan(5);
    for (const l of longueurs) expect(l).toBeCloseTo(1.63, 2);
  });

  it('bâtit un âtre au pied de la cheminée d’une maison sans foyer, et y allume son feu', () => {
    const { conduits, feux } = batir(30, [aCheminee()]), [pied] = conduits.filter((c) => c.bas === 0);
    expect(pied).toBeDefined();
    const [feu] = feux.filter(({ ton }) => ton === 'flamme');
    expect(dansLeContour({ x: feu.foyer[0], y: feu.foyer[2] }, pied.contour)).toBe(true);
    expect(feu.foyer[1]).toBeLessThan(pied.haut);
  });

  it('monte ses conduits entre les fenêtres, à chaque étage', () => {
    const e = maison('logis', rectangle(10, 10, 16, 16), []);
    if (e.batisseur?.type === 'maisonMarchande') Object.assign(e.batisseur, { cheminee: true, floors: 3, h: 9.92 });
    const { conduits, vitres } = batir(30, [e]), siennes = vitres.get('logis')!;
    expect([siennes.length > 0, conduits.some((c) => c.bas === 0)]).toEqual([true, true]);
    expect(conduits.filter((c) => siennes.some((v) => boucheLaVitre(v, c)))).toEqual([]);
  });
});

describe('les signalements des décors', () => {
  const decor = (id: string, prop: 'four-a-pain' | 'grande-bibliotheque', x: number, y: number, facing: 'N' | 'S' = 'N') => ({ id, kind: 'prop' as const, decor: { id: prop }, facing, pos: { x: x / m, y: y / m } });
  const signaler = (...essai: Parameters<typeof sceneDe>) => {
    const scene = sceneDe(...essai);
    return signalementsDesMeubles(scene, cat, atelierDuMonde(scene, decorsDuBati(scene, cat)), (id) => id).map((s) => s.decor);
  };

  it('disent le foyer sans conduit, même à la hauteur de celui d’un voisin', () => {
    const chauffee = maison('chauffee', rectangle(4, 4, 14, 12)), froide = maison('froide', rectangle(24, 4, 34, 12));
    if (chauffee.batisseur?.type === 'maisonMarchande') chauffee.batisseur.cheminee = true;
    expect(signaler(60, [chauffee, froide], [decor('chaud', 'four-a-pain', 8, 8), decor('froid', 'four-a-pain', 28, 8)])).toEqual(['froid']);
  });

  it('disent le décor posé sur son pareil', () => {
    const e = maison('logis', rectangle(10, 10, 20, 18)), livres = (id: string, x: number) => decor(id, 'grande-bibliotheque', x, 14);
    expect(signaler(30, [e], [livres('un', 14), livres('deux', 14), livres('trois', 17)])).toEqual(['deux']);
  });

  it('disent le meuble haut dressé devant une fenêtre', () => {
    const e = maison('logis', rectangle(10, 10, 20, 18), []), scene = sceneDe(30, [e]), { vitres } = atelierDuMonde(scene, decorsDuBati(scene, cat));
    const v = vitres.get('logis')!.find((q) => q.a.y < 10.5 && q.bas < 2)!;
    const livres = decor('livres', 'grande-bibliotheque', (v.a.x + v.b.x) / 2, v.a.y + 0.45, 'S');
    expect(signaler(30, [e], [livres])).toContain('livres');
    expect(signaler(30, [{ ...e, batisseur: { ...e.batisseur as Maison, sansFenetres: true } }], [livres])).not.toContain('livres');
  });

  it('disent le meuble du comble qui passe la couverture, non celui qui tient sous le faîte', () => {
    const nue = maison('logis', rectangle(10, 10, 20, 18)), e = { ...nue, batisseur: { ...nue.batisseur as Maison, rise: 5 } };
    const auComble = (id: string, y: number) => ({ ...decor(id, 'grande-bibliotheque', 15, y), z: 2 });
    expect(signaler(30, [e], [auComble('sous-le-faite', 14), auComble('a-l-egout', 11)])).toEqual(['a-l-egout']);
  });
});

describe('les entrées d’un bâtiment', () => {
  const corps = () => maison('corps', rectangle(10, 10, 20, 18), [{ type: 'porteDeFacade', modele: 'cloutee', cote: 2, x: 0, z: 0.1, largeurM: 1.2, hauteurM: 2.2, couleur: '#8a7358', teinte: '#5a3f29' }]);
  const essai = (batiments?: Secteur['batiments']) =>
    batir(40, [corps(), maison('tour', rectangle(20, 10, 26, 16))], [], batiments).portes.filter((p) => p.emprise === 'tour');

  it('ne perce pas de porte à la tour d’un bâtiment qui a la sienne, et en perce une à la tour seule', () => {
    expect(essai()).toHaveLength(1);
    expect(essai([{ id: 'chateau', label: 'Château', emprises: ['corps', 'tour'] }])).toEqual([]);
  });
});

describe('la silhouette d’une maison', () => {
  const [x0, z0, x1, z1] = [10, 10, 20, 18];
  const batie = (champs: Partial<Maison>) => {
    const e = maison('logis', rectangle(x0, z0, x1, z1));
    if (e.batisseur?.type === 'maisonMarchande') Object.assign(e.batisseur, { rise: 4 }, champs);
    return batir(30, [e]);
  };
  const sommets = ({ lots }: ReturnType<typeof batir>, mat?: string) => lots.filter((l) => !mat || l.mat === mat)
    .flatMap((l) => Array.from({ length: l.positions.length / 3 }, (_, i) => [...l.positions.subarray(3 * i, 3 * i + 3)]));
  const sousLEgout = (b: ReturnType<typeof batir>) => sommets(b).filter(([, y]) => y < 6.72 - 0.56).map((p) => p.map((v) => v.toFixed(3)).join()).sort();
  /** La plus grande cote du toit entre deux abscisses et deux ordonnées. */
  const toit = (b: ReturnType<typeof batir>, x: [number, number], z: [number, number]) =>
    Math.max(...sommets(b, 'roof').filter((p) => p[0] >= x[0] && p[0] <= x[1] && p[2] >= z[0] && p[2] <= z[1]).map((p) => p[1]));

  it('garde ses murs : seul ce qui est au-dessus de l’égout se plie', () => {
    const droite = sousLEgout(batie({}));
    expect(droite.length).toBeGreaterThan(50);
    expect(sousLEgout(batie({ rives: 'coyau', affaissement: 'forte' }))).toEqual(droite);
  });
  it('creuse ses pans et relève ses rives en coyau, sans baisser son faîte', () => {
    const droite = batie({}), coyau = batie({ rives: 'coyau' });
    const haut = (b: ReturnType<typeof batir>) => toit(b, [x0, x1], [z0, z1]);
    expect(haut(coyau)).toBeCloseTo(haut(droite), 2);
    const rive = (b: ReturnType<typeof batir>) => Math.min(...sommets(b, 'roof').filter((p) => p[0] < x0 - 0.2 || p[0] > x1 + 0.2 || p[2] < z0 - 0.2 || p[2] > z1 + 0.2).map((p) => p[1]));
    expect(rive(coyau)).toBeGreaterThan(rive(droite) + 0.1);
  });
  it('affaisse son faîte au milieu, pas à ses bouts, et plus sous l’usure forte', () => {
    const profil = (affaissement?: Maison['affaissement']) => {
      const b = batie({ affaissement }), cotes = sommets(b, 'roof').filter(([, y]) => y > 8);
      const longs = [0, 2].map((k) => Math.max(...cotes.map((p) => p[k])) - Math.min(...cotes.map((p) => p[k]))), axe = longs[0] > longs[1] ? 0 : 2;
      const milieu = axe ? (z0 + z1) / 2 : (x0 + x1) / 2;
      return Math.max(...cotes.filter((p) => Math.abs(p[axe] - milieu) < 0.9).map((p) => p[1]));
    };
    expect(profil('legere')).toBeLessThan(profil() - 0.05);
    expect(profil('forte')).toBeLessThan(profil('legere') - 0.05);
  });
  it('penche d’un bloc vers son lacet : son pied reste en place, et tout ce que porte sa ronde', () => {
    const penchee = { devers: { lacet: 90, auFaiteM: 1 } }, faite = (b: ReturnType<typeof batir>) => sommets(b, 'roof').reduce((p, q) => (q[1] > p[1] ? q : p));
    const pied = (b: ReturnType<typeof batir>) => sommets(b).filter(([, y]) => y < 0.001).map((p) => p.map((v) => v.toFixed(2)).join()).sort();
    const droite = batie({}), b = batie(penchee), [x, y, z] = faite(droite), [X, Y, Z] = faite(b);
    expect(X - x).toBeGreaterThan(0.95);
    expect([Y, Z].map((v) => v.toFixed(2))).toEqual([y, z].map((v) => v.toFixed(2)));
    expect(pied(b)).toEqual(expect.arrayContaining(pied(droite)));
    expect(sousLEgout(batie({ ...penchee, niveauDeRonde: 1 }))).toEqual(expect.arrayContaining(sousLEgout(droite)));
    expect(sommets(batie({ ...penchee, rise: 0, couronne: 'parapet' })).flat().every(Number.isFinite)).toBe(true);
  });
  it('n’ouvre pas de comble au-dessus d’une salle haute comme une nef', () => {
    const niveaux = (story: number) => batie({ floors: 1, story, h: story + 0.32, rise: 4 }).plans.flatMap((p) => p.planchers.map((c) => c.niveau));
    expect([niveaux(3), niveaux(9)]).toEqual([[0, 1], [0]]);
  });
  it('coude sa cheminée au-dessus du toit : la fumée sort de côté, le conduit ne bouge pas', () => {
    const droite = batie({ cheminee: true }), coudee = batie({ cheminee: true, cheminees: 'coudees' });
    expect(coudee.conduits).toEqual(droite.conduits);
    const [[x, y, z]] = droite.cheminees, [[X, Y, Z]] = coudee.cheminees;
    expect(Math.hypot(X - x, Z - z)).toBeGreaterThan(0.1);
    expect(Y).toBeCloseTo(y, 6);
  });
  it('dit où brûlent ses lanternes, de chaque modèle, devant leur mur', () => {
    const lanternes = (['ronde', 'cage', 'fleuron', 'falot'] as const).map((modele, i) => ({ type: 'lanterne' as const, cote: 2, x: 2 * i - 2, y: 2.4, z: 0.1, modele }));
    const { feux: tous } = batir(30, [maison('logis', rectangle(x0, z0, x1, z1), lanternes)]);
    const feux = tous.filter(({ ton }) => ton === 'lanterne');
    expect(feux.map((f) => f.ton)).toEqual(lanternes.map(() => 'lanterne'));
    for (const { foyer: [x, y, z] } of feux) {
      expect(y).toBeCloseTo(2.35, 6);
      expect(x > x0 && x < x1).toBe(true);
      expect(z > z0 && z < z1).toBe(false);
    }
  });
  it('recourbe la pointe d’une tourelle sans toucher son fût', () => {
    const tour = (recourbee: boolean) => batie({ tourelles: [{ x: 15 / m, y: 14 / m, radiusM: 1.6, futM: 3, flecheM: 5, recourbee }] });
    const pointe = (b: ReturnType<typeof batir>) => sommets(b).reduce((p, q) => (q[1] > p[1] ? q : p));
    const fut = (b: ReturnType<typeof batir>) => sommets(b).filter(([, y]) => y < 6.72 + 2.9).length;
    const [x, , z] = pointe(tour(true));
    expect(Math.hypot(x - 15, z - 14)).toBeGreaterThan(1);
    expect(fut(tour(true))).toBe(fut(tour(false)));
  });
  it('fait serpenter un fût tortueux au-dessus du faîte, son pied et sa coiffe d’une pièce', () => {
    const tour = (tortueuse: boolean) => sommets(batie({ tourelles: [{ x: 15 / m, y: 14 / m, radiusM: 1.6, futM: 16, flecheM: 5, tortueuse }] }));
    const ecart = (bas: number, haut: number) => Math.max(...tour(true).filter(([, y]) => y >= bas && y <= haut).map(([x, , z]) => Math.hypot(x - 15, z - 14)));
    const cime = tour(true).reduce((p, q) => (q[1] > p[1] ? q : p));
    expect(cime[1]).toBeCloseTo(Math.max(...tour(false).map(([, y]) => y)), 3);
    expect(Math.hypot(cime[0] - 15, cime[2] - 14)).toBeGreaterThan(0.7);
    expect(ecart(14, 22.7)).toBeGreaterThan(2.1);
  });
  it('bâtit la tourelle d’une maison de pierre en pierre, celle d’une maison à pans de bois en bois', () => {
    const fut = (plus: Partial<Maison>, mat: string) => sommets(batie({ tourelles: [{ x: 15 / m, y: 14 / m, radiusM: 1.6, futM: 6, flecheM: 5 }], ...plus }), mat)
      .filter(([, y]) => y > 6.72 + 4 && y < 6.72 + 5.9).length;
    expect(fut({ genre: 'roc' }, 'ashlar')).toBeGreaterThan(fut({}, 'ashlar'));
    expect(fut({}, 'mortar')).toBeGreaterThan(fut({ genre: 'roc' }, 'mortar'));
  });
  it('tourne la figure dorée d’une coupole vers son lacet, au-dessus d’elle', () => {
    const coupole = (plus = {}) => batie({ tourelles: [{ x: 15 / m, y: 14 / m, radiusM: 2, futM: 3, flecheM: 4, coiffe: 'coupole', ...plus }] });
    const cime = Math.max(...sommets(coupole()).map((p) => p[1]));
    const bec = (lacetDeLaFigure: number) => sommets(coupole({ couronnement: 'griffon', lacetDeLaFigure }), 'iron').filter(([, y]) => y > cime + 0.2);
    expect(Math.max(...bec(90).map(([x]) => x)) - 15).toBeCloseTo(15 - Math.min(...bec(270).map(([x]) => x)), 2);
    expect(Math.max(...bec(90).map(([x]) => x))).toBeGreaterThan(Math.max(...bec(270).map(([x]) => x)));
  });
  it('ouvre une coupole sur la salle, sans plafond ni comble dessous', () => {
    const coupole = (plus = {}) => batie({ tourelles: [{ x: 15 / m, y: 14 / m, radiusM: 2, futM: 3, flecheM: 4, coiffe: 'coupole', ...plus }] });
    const fermee = coupole(), ouverte = coupole({ ouverte: true }), octogone = 2 * Math.SQRT2 * 1.8 ** 2;
    expect(aireDes(fermee, 'worn') - aireDes(ouverte, 'worn')).toBeGreaterThan(octogone);
    expect(aireDes(ouverte, 'torchis') - aireDes(fermee, 'torchis')).toBeGreaterThan(octogone);
  });
  it('dresse une croix à chaque bout de son faîte', () => {
    const cime = Math.max(...sommets(batie({}), 'iron').map(([, y]) => y));
    const croix = sommets(batie({ faitage: 'epis' }), 'iron').filter(([, y]) => y > cime + 0.02);
    expect(Math.max(...[0, 2].map((k) => Math.max(...croix.map((p) => p[k])) - Math.min(...croix.map((p) => p[k]))))).toBeGreaterThan(5);
  });
  it('rapièce ses pans de planches, davantage sous l’usure forte', () => {
    const planches = (toitRapiece?: Maison['toitRapiece']) => sommets(batie({ toitRapiece }), 'worn').filter(([, y]) => y > 6.8).length;
    expect(planches('legere')).toBeGreaterThan(planches());
    expect(planches('forte')).toBeGreaterThan(planches('legere'));
  });
  it('ôte vraiment sa couverture aux trous de l’usure forte', () => {
    const couverte = (toitRapiece?: Maison['toitRapiece']) => aireDes(batie({ toitRapiece }), 'roof');
    expect(couverte('legere')).toBeCloseTo(couverte(), 3);
    expect(couverte('forte')).toBeLessThan(couverte() - 0.3);
  });
  it('se perce là où la maison le déclare, la pluie tombant du trou au plancher du comble', () => {
    const percee = (...trousDuToit: NonNullable<Maison['trousDuToit']>) => batie(trousDuToit.length ? { trousDuToit } : {}), saine = percee(), trou = { u: 2, v: 0, longM: 1.6, largeM: 1.2 };
    expect(aireDes(saine, 'roof') - aireDes(percee(trou), 'roof')).toBeGreaterThan(0.4);
    expect(aireDes(percee(trou), 'filet')).toBe(0);
    const eau = sommets(percee({ ...trou, fuite: true }), 'filet').map(([, y]) => y);
    expect(Math.max(...eau) - Math.min(...eau)).toBeGreaterThan(0.5);
    expect(aireDes(percee({ ...trou, u: 90 }), 'roof')).toBeCloseTo(aireDes(saine, 'roof'), 6);
  });
});

describe('les détails d’une façade', () => {
  const pose = { x: 0, y: 2, z: 0, w: 0.8, h: 1.2, graine: 3 };
  /** Ce que les ouvrages en saillie avancent du mur (m), au plus. */
  const SAILLIES: Partial<Record<ModeleDApplique, number>> = { levage: 1.6, contrefort: 1.1, pinacle: 1.1, colonne: 1, fronton: 1.1, frontonAuBlason: 0.6, ailes: 1, voile: 0.9, corne: 1.2, arcade: 0.5, echauguette: 1, tourelle: 1.2, pignonNain: 0.8 };
  /** Ce qui s'enfonce dans la peau du mur, à l'abri de son dedans. */
  const CREUSES: readonly ModeleDApplique[] = ['breche', 'clayonnage', 'fissure'];
  it('tiennent chacun dans la place qu’ils prennent au mur', () => {
    for (const modele of Object.keys(MODELES_D_APPLIQUE) as ModeleDApplique[]) for (let graine = 0; graine < 15; graine++) {
      const atelier = atelierDeBati();
      poseDesAppliques(atelier).applique(modele, { ...pose, graine, pierre: 0xa89a82, toit: 0x44474d, enduit: 0xb89f78 });
      const pts = atelier.pieces.flatMap((p) => p.faces.flatMap((f) => f.pts));
      expect(pts.length, modele).toBeGreaterThan(3);
      for (const [x, y, z] of pts) expect([Math.abs(x) < 0.75, Math.abs(y - 2) < 0.95, (CREUSES.includes(modele) ? -RETOUR_DE_POSE_M : -0.03) < z && z < (SAILLIES[modele] ?? 0.5)], `${modele} ${graine} ${x} ${y} ${z}`).toEqual([true, true, true]);
    }
  });
  const tour = (...ajouts: Ajout[]) => {
    const e = maison('tour', rectangle(10, 10, 18, 18), ajouts);
    return { ...e, batisseur: { ...(e.batisseur as Maison), genre: 'bastion' as const, floors: 3, story: 3, h: 9.3, escalier: 'vis' as const, fenetresManuelles: true } };
  };
  /** Les triangles que traverse la droite d’équation x = `x`, y = `y`, avec leur matière et leur cote en z. */
  const traverses = ({ lots }: Pick<BatiDUnMorceau, 'lots'>, x: number, y: number) => lots.flatMap((l) => Array.from({ length: l.indices.length / 3 }, (_, t) => {
    const [a, b, c] = [0, 1, 2].map((k) => [0, 1, 2].map((d) => l.positions[3 * l.indices[3 * t + k] + d]));
    const aire = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
    const v = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / aire, w = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / aire;
    return Math.abs(aire) > 1e-9 && v > 0 && w > 0 && v + w < 1 ? [{ mat: l.mat, z: a[2] + v * (b[2] - a[2]) + w * (c[2] - a[2]) }] : [];
  }).flat());
  it('percent le mur de part en part d’une meurtrière', () => {
    const fente = { type: 'applique' as const, modele: 'meurtriere' as const, cote: 0, x: 0, y: 4.4, z: 0.02, w: 0.24, h: 1.1, graine: 1 };
    const bati = batir(30, [tour(fente)]), auMur = (y: number) => traverses(bati, 14.02, y).filter(({ z }) => z < 11).map(({ mat }) => mat);
    expect(auMur(4.45)).toEqual([]);
    expect(auMur(6.1).length).toBeGreaterThan(1);
    expect(auMur(6.1)).not.toContain('fente');
    expect(bati.vitres.get('tour')).toHaveLength(1);
  });
  it('percent le mur de part en part d’un trou, sans vitre ni volet', () => {
    const trou = { type: 'applique' as const, modele: 'trou' as const, cote: 0, x: 0, y: 4.4, z: 0, w: 1, h: 1.1, graine: 1 };
    const bati = batir(30, [tour(trou)]), auMur = (y: number) => traverses(bati, 14.02, y).filter(({ z }) => z < 11);
    expect(auMur(4.4)).toEqual([]);
    expect(auMur(6.1).length).toBeGreaterThan(1);
    expect(bati.lots.map((l) => l.mat)).not.toContain('percee');
  });
  it('ôtent son verre à une vitre brisée', () => {
    const fenetre: Ajout = { type: 'fenetre', cote: 0, x: 3, y: 2, z: 0, w: 0.8, h: 1.2, couleur: '#584333', graine: 1 };
    const verre = (...brisee: Ajout[]) => batir(30, [maison('logis', rectangle(10, 10, 20, 18), [fenetre, ...brisee])]);
    const saine = verre(), brisee = verre({ type: 'applique', modele: 'vitreBrisee', cote: 0, ...pose, x: 3 });
    /** Les points d'un quadrillage de la fenêtre qu'une vitre couvre. */
    const vitrage = (bati: typeof saine) => Array.from({ length: 77 }, (_, i) => [12 + 0.1 * (i % 7 - 3) + 0.013, 2 + 0.1 * (Math.floor(i / 7) - 5) + 0.017])
      .filter(([x, y]) => traverses(bati, x, y).some(({ mat, z }) => z < 11 && estUneVitre(mat))).length;
    expect(vitrage(saine)).toBe(77);
    expect(vitrage(brisee)).toBeLessThan(vitrage(saine));
    expect(vitrage(brisee)).toBeGreaterThan(0);
    expect(brisee.lots.map((l) => l.mat)).not.toContain('bris');
  });
  it('font d’une échauguette une pièce de plain-pied avec son étage, et refusent celle dont le sol n’y affleure pas', () => {
    const echauguette = (y: number): Ajout => ({ type: 'applique', modele: 'echauguette', cote: 0, x: 0, y, z: 0, w: 3, h: 9, graine: 1 }), sol = 3 + 0.33 * 9;
    const { floors: _, ...reste } = tour(echauguette(sol)).batisseur, donjon = { ...tour(echauguette(sol)), batisseur: { ...reste, floors: 3, escalier: undefined } };
    const guerite = batir(30, [donjon]).plans.flatMap((p) => p.planchers).find((c) => c.balcon)!;
    expect([guerite.niveau, guerite.sol, guerite.contour.length]).toEqual([1, 3, 6]);
    expect(Math.min(...guerite.contour.map((p) => p.y))).toBeLessThan(9);
    const jugement = (y: number) => jugerSousCatalogue(cat, () => empriseSchema.safeParse(tour(echauguette(y)))).success;
    expect([jugement(sol), jugement(sol + 0.4)]).toEqual([true, false]);
  });
  it('font d’une tourelle de bois et d’une cabane des pièces de plain-pied, vitrées et éclairées d’une chandelle, et refusent celles dont le sol n’affleure aucun étage', () => {
    const tourelle = (y: number): Ajout => ({ type: 'applique', modele: 'tourelle', cote: 0, x: 0, y, z: 0, w: 2.4, h: 5.5, graine: 1 }), cabane = (y: number): Ajout => ({ type: 'cabane', cote: 0, x: 0, y, z: 0, w: 2.4, h: 2, d: 1.2, graine: 1 });
    for (const [ajout, sol] of [[tourelle, 3 + 0.33 * 5.5], [cabane, 3.1]] as const) {
      const { floors: _, ...reste } = tour(ajout(sol)).batisseur, bati = batir(30, [{ ...tour(ajout(sol)), batisseur: { ...reste, floors: 3, escalier: undefined } }]);
      const piece = bati.plans.flatMap((p) => p.planchers).find((c) => c.balcon)!;
      expect([piece.niveau, piece.sol]).toEqual([1, 3]);
      expect(Math.min(...piece.contour.map((p) => p.y))).toBeLessThan(9.1);
      expect(bati.feux.map(({ ton }) => ton)).toEqual(['chandelle']);
      expect(aireDes(bati, 'lattice')).toBeGreaterThan(0.1);
      const jugement = (y: number) => jugerSousCatalogue(cat, () => empriseSchema.safeParse(tour(ajout(y)))).success;
      expect([jugement(sol), jugement(sol + 0.4)]).toEqual([true, false]);
    }
  });
  it('ouvrent un oriel à chacun de ses étages, sous le toit de sa maison', () => {
    const oriel = (niveaux: number): Ajout => ({ type: 'oriel', cote: 0, x: 0, niveau: 1, niveaux, w: 2.5, d: 0.95, couleur: '#2f4a40' });
    const { floors: _, ...reste } = tour(oriel(2)).batisseur, haute = (niveaux: number) => ({ ...tour(oriel(niveaux)), batisseur: { ...reste, floors: 3, escalier: undefined } });
    const loges = batir(30, [haute(2)]).plans.flatMap((p) => p.planchers).filter((c) => c.balcon);
    expect(loges.map(({ niveau, sol }) => [niveau, sol])).toEqual([[1, 3], [2, 6]]);
    expect([2, 3].map((n) => jugerSousCatalogue(cat, () => empriseSchema.safeParse(haute(n))).success)).toEqual([true, false]);
  });
  it('ouvrent une galerie sur le dehors à chacun de ses niveaux, derrière son garde-corps', () => {
    const galerie = (niveaux: number) => tour({ type: 'galerie', cote: 0, x: 0, niveau: 1, niveaux, w: 4, couleur: '#6d5038' });
    const bati = batir(30, [galerie(2)]), auMur = (y: number) => traverses(bati, 13.7, y).filter(({ z }) => z < 11).map(({ mat }) => mat);
    for (const sol of [3, 6]) {
      expect(auMur(sol + 1.6)).toEqual([]);
      expect(new Set(auMur(sol + 0.6))).toEqual(new Set(['worn']));
    }
    expect(auMur(1.6).length).toBeGreaterThan(1);
    expect([2, 3].map((n) => jugerSousCatalogue(cat, () => empriseSchema.safeParse(galerie(n))).success)).toEqual([true, false]);
  });
  it('font passer la veillée par une vitre que l’on traverse du regard, où brûle une chandelle', () => {
    const rue = (delabrement?: 'forte') => Array.from({ length: 6 }, (_, i) => { const e = maison('rue' + i, rectangle(10 + 16 * i, 10, 22 + 16 * i, 20), []); return { ...e, batisseur: { ...(e.batisseur as Maison), delabrement } }; });
    for (const degre of [undefined, 'forte'] as const) {
      const scene = sceneDe(110, rue(degre)), decors = decorsDuBati(scene, cat), pres = atelierDuMorceau([scene, decors]);
      expect(pres.feux.filter(({ ton }) => ton === 'chandelle').length).toBeGreaterThan(3);
      expect(pres.lots.some(({ mat }) => mat === 'lattice')).toBe(true);
    }
  });
  it('ouvrent la maison entre les planches d’une porte condamnée', () => {
    const porte = { type: 'applique' as const, modele: 'porteCondamnee' as const, cote: 0, x: 0, y: 1.05, z: 0, w: 1, h: 2.1, graine: 1 };
    const bati = batir(30, [tour(porte)]), auMur = (y: number) => traverses(bati, 14.02, y).filter(({ z }) => z < 11).map(({ mat }) => mat);
    expect(auMur(1.31).filter((mat) => mat !== 'worn')).toEqual([]);
    expect(auMur(2.6).length).toBeGreaterThan(0);
  });
  it('taillent le lierre dans son image, qui ne se répète pas', () => {
    const atelier = atelierDeBati();
    poseDesAppliques(atelier).applique('lierre', { ...pose, x: 9.4, pierre: 0xa89a82, toit: 0x44474d, enduit: 0xb89f78 });
    for (const [u, v] of atelier.pieces.flatMap((p) => p.faces.flatMap((f) => f.uv))) expect([u > 0 && u < 1, v > 0 && v < 1], `${u} ${v}`).toEqual([true, true]);
  });
  const jugee = (...ajouts: NonNullable<Emprise['ajouts']>) => jugerSousCatalogue(cat, () => empriseSchema.safeParse(maison('logis', rectangle(10, 10, 20, 18), ajouts))).success;
  it('condamnent ou usent une fenêtre, mais une ancre ne la couvre pas', () => {
    const fenetre = { type: 'fenetre' as const, cote: 0, x: 0, y: 2, z: 0, w: 0.8, h: 1.2, couleur: '#584333', graine: 1 };
    for (const modele of ['planches', 'barreaux', 'vitreBrisee', 'lierre', 'breche', 'clayonnage', 'trou', 'fissure', 'colonne', 'arcade', 'ailes', 'voile', 'corne', 'pignonNain'] as const) expect(jugee(fenetre, { type: 'applique', modele, cote: 0, ...pose }), modele).toBe(true);
    for (const modele of ['ancre', 'crane', 'toile', 'cordage', 'levage', 'feuillage', 'lys', 'tronc', 'guirlande', 'chaine', 'soubassement', 'contrefort', 'pinacle', 'arcature', 'fronton', 'frontonAuBlason', 'comete', 'medaillon', 'echauguette', 'meurtriere'] as const) expect(jugee(fenetre, { type: 'applique', modele, cote: 0, ...pose }), modele).toBe(false);
  });
  it('portent les étages sur des solives ou des consoles, hors des portes', () => {
    const chenes = (appuis?: Maison['appuis'], ajouts: NonNullable<Emprise['ajouts']> = []) => {
      const e = maison('logis', rectangle(10, 10, 20, 18), ajouts);
      if (e.batisseur?.type === 'maisonMarchande') Object.assign(e.batisseur, { appuis, fenetresManuelles: true });
      return batir(30, [e]).lots.filter((l) => l.mat === 'oak').reduce((n, l) => n + l.positions.length, 0);
    };
    const porte = { type: 'porteDeFacade' as const, modele: 'linteau' as const, cote: 0, x: 0, z: 0, largeurM: 3, hauteurM: 2.4, couleur: '#999183', teinte: '#68462e' };
    expect(chenes('solives')).toBeGreaterThan(chenes());
    expect(chenes('consoles')).toBeGreaterThan(chenes('solives'));
    expect(chenes('consoles', [porte]) - chenes(undefined, [porte])).toBeLessThan(chenes('consoles') - chenes());
  });
  it('dressent un échafaudage : ses planchers jusqu’à sa hauteur, sa travée du milieu libre au sol', () => {
    const echafaudage = { type: 'echafaudage' as const, cote: 0, x: 0, largeurM: 6.9, hauteurM: 6.6, graine: 3 };
    const [avec, sans] = [[echafaudage], []].map((ajouts) => batir(30, [maison('logis', rectangle(10, 10, 20, 18), ajouts)]).lots.flatMap((l) =>
      Array.from({ length: l.positions.length / 3 }, (_, i) => [0, 1, 2].map((k) => l.positions[3 * i + k]))));
    const devant = (points: number[][], garde: (dx: number, y: number, fond: number) => boolean) => points.filter(([x, y, z]) => garde(Math.abs(x - 15), y, 10 - z)).length;
    for (const y of [2.2, 4.4, 6.6]) {
      const plancher = (dx: number, h: number, fond: number) => dx < 3.4 && Math.abs(h - y) < 0.06 && fond > 0.3 && fond < 1.6;
      expect(devant(avec, plancher) - devant(sans, plancher), `plancher à ${y} m`).toBeGreaterThan(40);
    }
    const passage = (dx: number, y: number, fond: number) => dx < 0.9 && y > 0.1 && y < 1.9 && fond > 0.25 && fond < 1.8;
    expect(devant(avec, passage)).toBe(devant(sans, passage));
  });
  it.each([['une porte de charge à l’étage, ses vantaux rabattus de chaque côté', 'porteDeCharge', 3.4, 2, 5, 0.95], ['un guichet de vente, ses montants de chaque côté', 'guichet', 1, 1.4, 1.9, 0.67]] as const)('percent de part en part %s', (_, type, y, hauteur, regard, ecart) => {
    const charge = { type, cote: 0, x: 3, y, largeurM: 1.2, hauteurM: hauteur, teinte: '#6a4930' };
    const faces = (ajouts: NonNullable<Emprise['ajouts']>) => batir(30, [maison('logis', rectangle(10, 10, 20, 18), ajouts)]).lots.flatMap(({ positions, indices }) => Array.from({ length: indices.length / 3 }, (_, i) =>
      [0, 1, 2].map((k) => positions.slice(3 * indices[3 * i + k], 3 * indices[3 * i + k] + 3))));
    /** Les triangles que traverse la droite qui entre par (`x`, `y`) au nu de la façade, du dehors au dedans. */
    const traverses = (tris: ArrayLike<number>[][], x: number, y: number) => tris.filter((t) => {
      const cotes = t.map((a, i) => { const b = t[(i + 1) % 3]; return (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]); });
      return (cotes.every((c) => c > 0) || cotes.every((c) => c < 0)) && t.every((p) => p[2] > 9.5 && p[2] < 10.5);
    }).length;
    const [avec, sans] = [faces([charge]), faces([])], axe = [12, 18].find((x) => traverses(avec, x, regard) === 0)!;
    expect(axe).toBeDefined();
    expect(traverses(sans, axe, regard)).toBeGreaterThan(0);
    for (const x of [axe - ecart, axe + ecart]) expect(traverses(avec, x, regard)).toBeGreaterThan(traverses(sans, x, regard));
  });
  it('suivent le fût d’une tour qui se resserre : les vantaux et la potence d’une porte de charge touchent le mur à leur hauteur', () => {
    const base = maison('tour', rectangle(10, 10, 20, 20), []), [y, floors, story, h, rapportSommet] = [9.7, 4, 3.2, 13.3, 0.76];
    const coins = [[-5, -5], [5, -5], [5, 5], [-5, 5]], toit = { pans: coins.map(([u, v], i) => { const [U, V] = coins[(i + 1) % 4]; return { sommets: [{ u, v, t: 0 }, { u: U, v: V, t: 0 }, { u: 0, v: 0, t: 1 }] }; }) };
    const tour = (ajouts: NonNullable<Emprise['ajouts']>): Emprise => ({ ...base, ajouts, batisseur: { ...base.batisseur!, genre: 'roc', floors, h, sansFenetres: true, toit, visExterieure: { rapportSommet, cote: 2, niveau: 3, departDeg: 0, toursComplets: 0, largeurM: 1.2 } } as Emprise['batisseur'] });
    const mur = 15 - 5 * (1 - (1 - rapportSommet) * (y - story) / (h - story));
    const points = (ajouts: NonNullable<Emprise['ajouts']>) => batir(30, [tour(ajouts)]).lots.flatMap(({ positions }) => Array.from({ length: positions.length / 3 }, (_, i) => positions.slice(3 * i, 3 * i + 3)));
    const devant = (nuage: ArrayLike<number>[], bas: number, haut: number, saillie: number) => nuage.filter((p) => Math.abs(p[0] - 15) < 1.4 && p[1] > bas && p[1] < haut && p[2] < mur - 0.1 && p[2] > mur - saillie).length;
    const nu = points([]), charge = points([{ type: 'porteDeCharge', cote: 0, x: 0, y, largeurM: 1.2, hauteurM: 2, teinte: '#6a4930' }, { type: 'applique', modele: 'levage', cote: 0, x: 0, y: y + 2.3, z: 0.02, w: 0.34, h: 2.1, graine: 0 }]);
    expect(devant(charge, y, y + 2, 0.4) - devant(nu, y, y + 2, 0.4)).toBeGreaterThan(100);
    expect(devant(charge, y + 2.6, y + 3.4, 1.2) - devant(nu, y + 2.6, y + 3.4, 1.2)).toBeGreaterThan(8);
  });
  it('franchissent la rue par un logis sur passage voûté, l’arche libre', () => {
    const passage = { type: 'passageCouvert' as const, cote: 0, x: 1, portee: 4, profondeur: 3, hauteurM: 3.6, logis: 2.6, graine: 5 };
    const [avec, sans] = [[passage], []].map((ajouts) => batir(30, [maison('logis', rectangle(10, 10, 20, 18), ajouts)]).lots.flatMap((l) => Array.from({ length: l.positions.length / 3 }, (_, i) => [0, 1, 2].map((k) => l.positions[3 * i + k])).map(([x, y, z]) => [x, y, z])));
    // La rue est au nord du mur y = 10 ; le passage la franchit de z = 10 à z = 6.
    const dansLaRue = (points: number[][], garde: (axe: number, y: number, fond: number) => boolean) => points.filter(([x, y, z]) => garde(Math.min(Math.abs(x - 14), Math.abs(x - 16)), y, 10 - z)).length;
    const arche = (axe: number, y: number, fond: number) => axe < 1.6 && y > 0 && y < 1.7 && fond > 0.5 && fond < 3.5;
    const logis = (axe: number, y: number, fond: number) => axe < 2 && y > 4 && y < 7 && fond > 3.5 && fond < 4.2;
    expect([dansLaRue(avec, arche), dansLaRue(sans, logis)]).toEqual([0, 0]);
    expect(dansLaRue(avec, logis)).toBeGreaterThan(20);
  });
});

describe('portesDuBati', () => {
  /** `fond` est enclavée dans l'échancrure de `cour` ; seule `rue`, à `ecartM` de son mur, peut la desservir. */
  const enclave = (ecartM: number) => batir(40, [
    maison('cour', [[10, 10], [28.4, 10], [28.4, 22], [22.4, 22], [22.4, 14], [16, 14], [16, 22], [10, 22]]),
    maison('fond', rectangle(16.2, 14.2, 22.2, 19)),
    maison('rue', rectangle(16.2, 19 + ecartM, 22.2, 30)),
  ]).portes.filter((p) => p.emprise === 'fond').map((p) => p.voisine?.emprise);

  it.each([0, 0.05, 0.1])('ouvre une communication entre deux murs en regard écartés de %d m', (ecartM) => {
    expect(enclave(ecartM)).toEqual(['rue']);
  });

  it('n’en ouvre pas entre deux murs écartés d’un mètre', () => {
    expect(enclave(1)).not.toContain('rue');
  });

  it('ouvre les maisons sur la rue, même plus petite que la cour qu’elles ferment', () => {
    const { portes } = batir(46, [
      maison('nord', rectangle(2, 2, 42, 8)), maison('sud', rectangle(2, 36, 42, 42)),
      maison('ouest', rectangle(2, 8, 8, 36)), maison('est', rectangle(36, 8, 42, 36)),
    ]);
    const dehors = Object.fromEntries(portes.filter((p) => p.cote >= 0).map((p) => [p.emprise, [Math.round(p.nx), Math.round(p.nz)].map((v) => v + 0)]));
    expect(dehors).toEqual({ nord: [0, -1], sud: [0, 1], ouest: [-1, 0], est: [1, 0] });
  });

  const PORTE: Ajout = { type: 'porteDeFacade', modele: 'cloutee', cote: 1, x: 0, z: 0.1, largeurM: 1.2, hauteurM: 2.2, couleur: '#8a7358', teinte: '#5a3f29' };
  /** Une maison dont chaque mur recevrait une porte du genre `genre`. */
  const ouverte = (id: string, points: number[][], genre: Maison['genre'], ajouts: Emprise['ajouts'] = []): Emprise => {
    const e = maison(id, points, ajouts), { couronne: _, ...b } = e.batisseur as Maison;
    return { ...e, batisseur: { ...b, genre }, devantsLibres: { baie: [0, 1, 2, 3], etroite: [] } };
  };
  const coteDesPortes = (...essai: Parameters<typeof batir>) => batir(...essai).portes.filter((p) => p.baseM === undefined).map((p) => [p.emprise, p.cote]);
  const GENRES = ['marchand', 'artisan', 'villas', 'bastion', 'dawi', 'quais', 'taudis'] as const;

  it.each(GENRES)('%s : aux quatre côtés libres, la maison n’a qu’une porte, sur son plus long mur', (genre) => {
    expect(coteDesPortes(40, [ouverte('logis', rectangle(10, 10, 24, 20), genre)])).toEqual([['logis', 0]]);
  });

  it.each(GENRES)('%s : une porte tracée sur la rue est la seule de la maison, et chaque porte tracée se garde', (genre) => {
    const portes = (...ajouts: Ajout[]) => coteDesPortes(40, [ouverte('logis', rectangle(10, 10, 24, 20), genre, ajouts)]);
    expect(portes(PORTE)).toEqual([['logis', 1]]);
    expect(portes(PORTE, { ...PORTE, cote: 2 })).toEqual([['logis', 1], ['logis', 2]]);
  });

  it('un portail tracé vaut une porte', () => {
    const portail: Ajout = { type: 'portail', cote: 3, x: 0, largeurM: 2.6, hauteurM: 2.7, teinte: '#6a4930' };
    expect(coteDesPortes(40, [ouverte('logis', rectangle(10, 10, 24, 20), 'marchand', [portail])])).toEqual([['logis', 3]]);
  });

  it('un bâtiment de trois maisons n’a qu’une porte, et chacune la sienne quand rien ne les réunit', () => {
    const corps = [['ouest', 4, 14], ['milieu', 14, 30], ['est', 30, 40]].map(([id, x0, x1]) => ouverte(id as string, rectangle(x0 as number, 10, x1 as number, 20), 'marchand'));
    expect(coteDesPortes(50, corps).map(([id]) => id)).toEqual(['ouest', 'milieu', 'est']);
    expect(coteDesPortes(50, corps, [], [{ id: 'etat-major', emprises: ['ouest', 'milieu', 'est'] }])).toEqual([['milieu', 0]]);
  });

  it('une porte tracée sur une cour close laisse à la maison sa porte sur la rue', () => {
    const cour = [maison('sud', rectangle(2, 36, 42, 42)), maison('ouest', rectangle(2, 8, 8, 36)), maison('est', rectangle(36, 8, 42, 36))];
    const nord = ouverte('nord', rectangle(2, 2, 42, 8), 'marchand', [{ ...PORTE, cote: 2 }]);
    expect(coteDesPortes(46, [nord, ...cour]).filter(([id]) => id === 'nord')).toEqual([['nord', 0], ['nord', 2]]);
  });
});

const refus = (...ajouts: NonNullable<Emprise['ajouts']>) => refusDe(maison('logis', rectangle(4, 4, 14, 12), ajouts));
const refusDe = (e: Emprise) => jugerSousCatalogue(cat, () => empriseSchema.safeParse(e)).error?.issues.map((i) => i.path.join('.')) ?? [];

describe('les modèles de porte', () => {
  const modeles = Object.keys(MODELES_DE_PORTE) as ModeleDePorte[];
  const porte = (modele: ModeleDePorte, cote = 0) => ({ type: 'porteDeFacade', modele, cote, x: 0, z: 0.1, largeurM: 1.2, hauteurM: 2, couleur: '#999183', teinte: '#68462e' } as const);
  const auvent = (y: number, x = 0) => ({ type: 'auvent', cote: 0, x, y, z: 0.12, w: 2, couleur: '#942e21' } as const);

  it.each(modeles)('%s : le dormant et le battant tiennent dans l’encombrement annoncé, et laissent le passage au dormant près', (modele) => {
    const a = atelierDeBati(), { x, z, largeurM: largeur, hauteurM: hauteur } = porte(modele), { demi, haut } = encombrementDePorte(porte(modele));
    poseDesPortes(a)(modele, { x, z, largeur, hauteur, pierre: 0x999183, bois: 0x68462e });
    const etendue = (battant: boolean) => a.pieces.filter((p) => !!p.vantail === battant).flatMap((p) => p.faces).flatMap((f) => f.pts);
    for (const [u, y] of etendue(false).filter(([, y]) => y > 0.3)) expect([Math.abs(u) <= demi + 1e-6, y <= haut + 1e-6]).toEqual([true, true]);
    for (const [u, y] of etendue(true)) expect([Math.abs(u) <= largeur / 2 + 0.03, y >= 0 && y <= hauteur + 1e-6]).toEqual([true, true]);
  });

  it.each(modeles)('%s : la maison l’ouvre sur la rue, à ses cotes, le battant sur ses gonds', (modele) => {
    const [p] = batir(30, [maison('logis', rectangle(10, 10, 20, 18), [porte(modele)])]).portes;
    expect(p).toMatchObject({ emprise: 'logis', cote: 0, largeur: 1.2, hauteur: 2 });
    const points = p.vantail!.flatMap((l) => Array.from({ length: l.positions.length / 3 }, (_, i) => l.positions.slice(i * 3, i * 3 + 3)));
    expect(Math.max(...points.map(([, y]) => y))).toBeCloseTo(2, 1);
    expect(points.some(([, , z]) => z > 0.03) && points.some(([, , z]) => z < -0.03)).toBe(true);
  });

  it.each(modeles)('%s : ouverte au départ ou fermée, selon sa fiche', (modele) => {
    const ouverteAuDepart = (p: object) => batir(30, [maison('logis', rectangle(10, 10, 20, 18), [{ ...porte(modele), ...p }])]).portes[0].ouverteAuDepart;
    expect([ouverteAuDepart({}), ouverteAuDepart({ ouverteAuDepart: true })]).toEqual([undefined, true]);
  });

  it.each(Object.keys(MODELES_DE_PORTAIL) as ModeleDePortail[])('grande porte %s : deux vantaux plaqués de part et d’autre de leur âme', (modele) => {
    const [p] = batir(30, [maison('grange', rectangle(10, 10, 20, 18), [{ type: 'portail', modele, cote: 0, x: 0, largeurM: 2.6, hauteurM: 2.7, teinte: '#6a4930' }])]).portes;
    expect(p).toMatchObject({ largeur: 2.6, hauteur: 2.7 });
    const points = p.vantail!.flatMap((l) => Array.from({ length: l.positions.length / 3 }, (_, i) => l.positions.slice(i * 3, i * 3 + 3)));
    expect(Math.max(...points.map(([x]) => Math.abs(x)))).toBeLessThan(1.3 / 2 + 0.06);
    expect(points.some(([, , z]) => z > 0.03) && points.some(([, , z]) => z < -0.03)).toBe(true);
  });

  it('refuse l’auvent dont la toile traverse une porte, et l’admet plus haut, à côté ou sur un autre mur', () => {
    expect(refus(porte('linteau'), auvent(2.4))).toEqual(['ajouts.1']);
    expect(refus(porte('linteau'), auvent(2.6))).toEqual([]);
    expect(refus(porte('linteau'), auvent(2.4, 3))).toEqual([]);
    expect(refus(porte('linteau', 1), auvent(2.4))).toEqual([]);
  });

  it('refuse l’arc de pierre plus large que haut', () => {
    const trapue = { ...porte('cintree'), largeurM: 3, hauteurM: 1.4 };
    expect(refus(trapue)).toContain('ajouts.0.hauteurM');
    expect(refus({ ...trapue, modele: 'linteau' })).not.toContain('ajouts.0.hauteurM');
  });
});

describe('les habillages d’un mur', () => {
  const fenetre = { type: 'fenetre', cote: 0, x: 0, y: 1.7, z: 0.1, w: 1.1, h: 1.4, couleur: '#584333', graine: 3, volets: 'ouverts' } as const;
  const lanterne = { type: 'lanterne', cote: 0, x: 0, y: 2.2, z: 0.1 } as const;
  const enseigne = { type: 'enseignePeinte', cote: 0, x: 0, y: 3, z: 0.1, w: 2.4, h: 0.5, texte: 'ESSAI', couleur: '#583522' } as const;
  type Atelier = ReturnType<typeof atelierDeBati>;
  const charge: PorteDeCharge = { type: 'porteDeCharge', cote: 0, x: 0, y: 3.4, largeurM: 1.2, hauteurM: 2, teinte: '#6a4930' };
  const guichet: Guichet = { type: 'guichet', cote: 0, x: 0, y: 1, largeurM: 1.6, hauteurM: 1.2, teinte: '#6a4930' };
  const etages = { floors: 4, story: 3.1, h: 12.7 }, galerie = { type: 'galerie', cote: 0, x: 0, niveau: 1, niveaux: 2, w: 4, couleur: '#6d5038' } as const, oriel = { type: 'oriel', cote: 0, x: 0, niveau: 1, niveaux: 2, w: 2.5, d: 0.95, couleur: '#2f4a40' } as const;
  const poses: [string, HabillageDeMur, Omit<Parameters<typeof encombrementDHabillage>[1], keyof typeof etages>, (a: Atelier) => void][] = [
    ...[undefined, ...Object.keys(MODELES_DE_FENETRE) as ModeleDeFenetre[]].flatMap((fenetres) => ([false, true] as const).flatMap((cintree) => (['ouverts', 'clos'] as const).map((volets): (typeof poses)[number] =>
      [`fenêtre ${fenetres ?? 'nue'}${cintree ? ' cintrée' : ''} aux volets ${volets}`, { ...fenetre, cintree, volets }, { fenetres }, (a) => {
        const { x, y, z, w, h, graine } = fenetre;
        poseDesFenetres(a, () => undefined)[cintree ? 'fenetreCintree' : 'windowAt'](x, y, z, w, h, 0x584333, graine, volets, fenetres);
      }]))),
    ...(Object.keys(MODELES_DE_VITRAIL) as ModeleDeVitrail[]).map((vitrail): (typeof poses)[number] =>
      [`vitrail en ${vitrail}`, { ...fenetre, volets: undefined, vitrail }, {}, (a) => poseDesFenetres(a, () => undefined).vitrail(vitrail, fenetre.x, fenetre.y, fenetre.z, fenetre.w, fenetre.h)]),
    ...(['ronde', 'cage', 'fleuron', 'falot'] as const).map((modele): (typeof poses)[number] =>
      [`lanterne ${modele}`, { ...lanterne, modele }, {}, (a) => poseDesLanternes(a)(0, 2.2, 0.1, modele)]),
    ...(['moulure', 'fronton', 'volutes'] as const).map((cadre): (typeof poses)[number] =>
      [`enseigne ${cadre}`, { ...enseigne, cadre }, {}, (a) => poseDesEnseignesPeintes(a)(0, 3, 0.1, 2.4, 0.5, 'ESSAI', 0x583522, cadre)]),
    ['porte de charge', charge, {}, (a) => poserPorteDeCharge(a, charge)],
    ['guichet', guichet, {}, (a) => poserGuichet(a, guichet)],
    ['oriel de deux étages', oriel, {}, (a) => poserOriel(a, oriel, { ...etages, toit: 0x454b55 }, 0x2f4a40)],
    ['galerie de deux niveaux', galerie, {}, (a) => poserGalerie(a, galerie, etages, 0x6d5038)],
    ['auvent de bardeaux', { type: 'auvent', cote: 0, x: 0, y: 2.9, z: 0.1, w: 3, couleur: '#674131' }, { auvents: 'bardeaux' }, (a) => poseDesAuvents(a)(0, 2.9, 0.1, 3, 0.55, 1.4)],
  ];

  it.each(poses)('%s : tient dans la place annoncée, et l’occupe', (_nom, ajout, maison, poser) => {
    const a = atelierDeBati(), { bas, haut, demi } = encombrementDHabillage(ajout, { ...etages, ...maison });
    poser(a);
    const points = a.pieces.flatMap((p) => p.faces).flatMap((f) => f.pts);
    const etendue = { demi: Math.max(...points.map(([u]) => Math.abs(u))), bas: Math.min(...points.map(([, y]) => y)), haut: Math.max(...points.map(([, y]) => y)) };
    for (const [annonce, bati] of [[demi, etendue.demi], [-bas, -etendue.bas], [haut, etendue.haut]]) {
      expect(bati).toBeLessThanOrEqual(annonce + 0.02);
      expect(bati).toBeGreaterThan(annonce - 0.12);
    }
  });

  it('refuse deux habillages l’un sur l’autre, et les admet côte à côte, l’un au-dessus de l’autre ou sur deux murs', () => {
    expect(refus(fenetre, lanterne)).toEqual(['ajouts.1']);
    expect(refus(fenetre, { ...lanterne, x: 2 })).toEqual([]);
    expect(refus(fenetre, { ...enseigne, y: 3.4 })).toEqual([]);
    expect(refus(fenetre, { ...lanterne, cote: 1 })).toEqual([]);
  });

  it('compte la bretèche et le petit toit que la maison donne à ses fenêtres', () => {
    const e = maison('logis', rectangle(4, 4, 14, 12), [fenetre, { ...enseigne, y: 2.95 }]);
    if (e.batisseur?.type !== 'maisonMarchande') throw new Error('maison attendue');
    expect(refusDe(e)).toEqual([]);
    expect(refusDe({ ...e, batisseur: { ...e.batisseur, fenetres: 'abritee' } })).toEqual(['ajouts.1']);
  });

  it.each(['piques', 'crete'] as const)('dresse au-dessus du faîtage : %s', (faitage) => {
    const e = maison('logis', rectangle(4, 4, 14, 12));
    if (e.batisseur?.type !== 'maisonMarchande') throw new Error('maison attendue');
    const sommet = (emprise: Emprise) => Math.max(...batir(20, [emprise]).lots.flatMap((l) => Array.from({ length: l.positions.length / 3 }, (_, i) => l.positions[i * 3 + 1])));
    expect(sommet({ ...e, batisseur: { ...e.batisseur, faitage } })).toBeGreaterThan(sommet(e) + 0.5);
  });
});

describe('les enseignes suspendues', () => {
  it.each([['potence', 2], ['applique', 1]] as const)('montée en %s, l’image se lit de %d côté(s), jamais à l’envers', (montage, cotes) => {
    const enseigne = { type: 'enseigneSuspendue', cote: 0, x: 0, y: 2.7, z: 0.3, w: 1.2, h: 1.2, image: 'enseigne40.webp', montage } as const;
    const lot = batir(30, [maison('auberge', rectangle(10, 10, 20, 18), [enseigne])]).lots.find((l) => l.mat === 'enseigne-image:enseignes/enseigne40.webp')!;
    // D'un triangle direct vu de sa normale, les UV tournent dans le même sens : l'image est à l'endroit.
    const sommet = (i: number) => [...lot.positions.slice(i * 3, i * 3 + 3)], normales = new Set<string>();
    for (let i = 0; i < lot.indices.length; i += 3) {
      const [a, b, c] = lot.indices.slice(i, i + 3), [p, q, r] = [a, b, c].map(sommet), [u, v, w] = [a, b, c].map((k) => lot.uv.slice(k * 2, k * 2 + 2));
      expect((v[0] - u[0]) * (w[1] - u[1]) - (w[0] - u[0]) * (v[1] - u[1])).toBeGreaterThan(0);
      normales.add([0, 2].map((k) => Math.sign(Math.round(1e3 * ((q[(k + 1) % 3] - p[(k + 1) % 3]) * (r[(k + 2) % 3] - p[(k + 2) % 3]) - (q[(k + 2) % 3] - p[(k + 2) % 3]) * (r[(k + 1) % 3] - p[(k + 1) % 3]))))).join());
    }
    expect(normales.size).toBe(cotes);
  });
});

describe('modifierContour', () => {
  const etage = { type: 'fenetre', cote: 0, y: 4.5, z: 0.1, w: 1, h: 1.26, couleur: '#584333', graine: 1 } as const;
  const enseigne = { type: 'enseignePeinte', cote: 0, x: -3.5, y: 3, z: 0.1, w: 1.32, h: 0.54, texte: 'AUX ESSAIS', couleur: '#583522' } as const;
  const retoucher = (ajouts: Emprise['ajouts'], points: number[][]) => modifierContour(maison('m', rectangle(0, 0, 10, 8), ajouts), enCases(points), rep);

  it.each([['fenêtre', { ...etage, x: 3.5 }], ['enseigne', enseigne]] as const)('refuse de raccourcir le mur sous une %s', (_nom, ajout) => {
    expect(() => retoucher([ajout], rectangle(0, 0, 7, 8))).toThrow('Le mur est trop court');
    expect(retoucher([ajout], rectangle(0, 0, 9.5, 8)).ajouts).toEqual([ajout]);
  });

  it('accepte une retouche qui n’aggrave pas un débord déjà tracé', () => {
    const debordante = { ...etage, x: 4.8 };
    expect(retoucher([debordante], rectangle(0, 0, 10, 6)).ajouts).toEqual([debordante]);
    expect(retoucher([debordante], rectangle(0, 0, 10.2, 8)).ajouts).toEqual([debordante]);
    expect(() => retoucher([debordante], rectangle(0, 0, 9.9, 8))).toThrow('Le mur est trop court');
  });

  it('refuse de diviser un mur de travers à un étage, et divise les autres', () => {
    const droite = maison('m', rectangle(0, 0, 10, 8), []);
    const e = { ...droite, batisseur: { ...(droite.batisseur as Maison), retraitsDeNiveau: [{ niveau: 1, cote: 0, retraitM: -0.4, biaisM: 0.3 }] } };
    expect(() => modifierContour(e, enCases([[0, 0], [5, 0], [10, 0], [10, 8], [0, 8]]), rep)).toThrow('Retirez le biais');
    expect(modifierContour(e, enCases([[0, 0], [10, 0], [10, 4], [10, 8], [0, 8]]), rep).contour).toHaveLength(5);
  });
});

describe('un toit à faîte sous un contour retouché', () => {
  it.each([['pignon', [5, 0], [5, 8]], ['croupes', [5, 2], [5, 6]]] as const)('garde sa forme %s quand un coin de la maison bouge', (forme, a, b) => {
    const [p, q] = enCases([[...a], [...b]]), couverte = tracerToit(maison('m', rectangle(0, 0, 10, 8)), p, q, rep, forme);
    const retouchee = modifierContour(couverte, enCases([[0, 0], [11, 0], [10, 8], [0, 8]]), rep);
    expect(segmentsDeToit(retouchee, rep)).toHaveLength(segmentsDeToit(couverte, rep).length);
  });
});

describe('couperEmprise', () => {
  const ilot = maison('ilot', rectangle(0, 0, 30, 10));
  const couper = (e: Emprise, a: number[], b: number[]) => { const [p, q] = enCases([a, b]); return couperEmprise(e, 'neuve', p, q, rep); };
  const enMetres = (e: Emprise) => e.contour.map(({ x, y }) => [+(x * m).toFixed(6), +(y * m).toFixed(6)]);

  it('fait deux mitoyennes qui partagent leur mur ; la part à gauche du trait prend l’id neuf', () => {
    const [gardee, neuve] = couper({ ...ilot, label: 'Îlot' }, [12, 10], [12, 0]);
    expect([gardee.id, gardee.label, neuve.id, neuve.label]).toEqual(['ilot', 'Îlot', 'neuve', undefined]);
    expect(new Set(enMetres(neuve).map(String))).toEqual(new Set(rectangle(0, 0, 12, 10).map(String)));
    expect(new Set(enMetres(gardee).map(String))).toEqual(new Set(rectangle(12, 0, 30, 10).map(String)));
    expect(neuve.batisseur).toEqual(ilot.batisseur);
  });

  it('coupe d’un angle à un mur sans sommet confondu', () => {
    expect(couper(ilot, [0, 0], [10, 10]).map((e) => e.contour.length)).toEqual([3, 4]);
  });

  it('refuse un trait qui quitte la maison ou ne joint pas deux murs, et une maison ornée', () => {
    const enU = maison('u', [[0, 0], [10, 0], [10, 20], [20, 20], [20, 0], [30, 0], [30, 30], [0, 30]]);
    expect(() => couper(enU, [10, 5], [20, 5])).toThrow('à l’intérieur');
    expect(() => couper(enU, [0, 5], [30, 5])).toThrow();
    expect(() => couper(ilot, [5, 5], [12, 0])).toThrow('d’un mur');
    expect(() => couper(ilot, [5, 0], [12, 0])).toThrow();
    expect(() => couper({ ...ilot, cotesAveugles: [0] }, [12, 0], [12, 10])).toThrow('avant de l’orner');
  });
});
