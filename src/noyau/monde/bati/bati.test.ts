import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../../../data/catalogueDuProcessus';
import { lotDe } from './lot';
import { RETOUR_DE_POSE_M } from '../../../data/schemas/piecesDArete';
import { aireOrientee, dansLeContour } from '../../../geometry/contour';
import { sceneMetresPerTile } from '../../../geometry/grid';
import { scenarioDeVille } from '../../../scenes/villes/ville';
import { altitudeDeLaScene } from '../altitude';
import type { Scene } from '../scene';
import { solDEtage } from '../poseDuDecor';
import { EYE_H } from '../relief';
import type { Emprise } from '../scene';
import { jugerSousCatalogue } from '../../../data/schemas/catalogue/references';
import {
  empriseSchema,
  MODELES_D_APPLIQUE,
  type ModeleDApplique,
  MODELES_DE_FENETRE, MODELES_DE_VITRAIL,
  MODELES_DE_PORTAIL,
  MODELES_DE_PORTE,
  type ModeleDeFenetre, type ModeleDeVitrail,
  type ModeleDePortail,
  type ModeleDePorte,
} from '../../../data/schemas/grammaire/bati';
import { encombrementDHabillage, encombrementDePorte, type HabillageDeMur } from '../../../data/schemas/grammaire/encombrementDesAjouts';
import type { Batiment } from '../../../data/schemas/grammaire/batiment';
import { decorsDuBati, obstaclesDesDecors } from '../volume/passagesDuCorps';
import { posesDesDecors } from '../volume/volume';
import { poseDesAppliques } from './appliques';
import { emprisesDuBati, normaleDehors } from './angles';
import { atelierDeBati, estUneVitre, PERCEE, type FaceDeBati, type LotDeBati, type PieceDeBati } from './atelier';
import { atelierDuMonde, atelierDuMorceau, ebaucheDuMorceau, reunirLeBati, type BatiDUnMorceau } from './atelierDuMonde';
import { facesAuLoin } from './auLoin';
import { poserArchesFluviales } from './archesFluviales';
import { coteDuPalier, sortieDe, tourellesAGravir } from './escaliersDuBati';
import { tourellesDePlainPied } from './tourelles';
import { poseDesAuvents, poseDesEnseignesPeintes, poseDesLanternes } from './garnitures';
import { poseDesFenetres } from './modelesDeFenetre';
import { poseDesPortes } from './modelesDePorte';
import { ecrireLeDessin, lireLeDessin } from './dessinsServis';
import { ecrireLeMorceau, empreinteDuBati, lireLeReleve } from './releve';
import { morceauxDuBati } from './morceaux';
import type { TraveeDeRonde } from './ronde';
import { espaceLibre } from '../batiment/espaceLibre';
import { signalementsDesMeubles } from '../batiment/meubles';
import { boucheLaVitre } from './vitres';
import { poserOuvragesFluviaux } from './ouvragesFluviaux';
import { creuserUnParement } from './creux';
import { couperEmprise, creerEmprise, modifierContour, segmentsDeToit, tracerToit } from './tracerEmprise';
import { poserAbri } from './abri';
import { baiesDeTaudis, type BaieDeTaudis } from './baiesDeTaudis';
import { poseDesPignons } from './pignonsEnRuine';
import { porteEnRuine } from './fenetresEnRuine';
import { couvrirDeBardeaux } from './tuilesBranlantes';
import { escaliersEnRuine } from './escaliersEnRuine';
import { piedEnRuine } from './piedEnRuine';
import { lucarneEnRuine, soucheEcroulee } from './toitEnRuine';
import { vantailEnRuine } from '../batiment/porteEnRuine';
import { panEnRuine, sousPenteEnRuine, trousDuPlancher } from './plafondsEnRuine';
import { poserPorteDeCharge, type PorteDeCharge } from './porteDeCharge';
import { poserGuichet, type Guichet } from './guichet';

const cat = catalogueDuProcessus();
const semence = cat['semences-de-scene.json'];
const m = sceneMetresPerTile(semence);
const rep = { origineDuReleve: { x: 0, z: 0 }, metresPerTile: m };
const enCases = (points: number[][]) => points.map(([x, y]) => ({ x: x / m, y: y / m }));
const rectangle = (x0: number, y0: number, x1: number, y1: number) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

type Maison = Extract<NonNullable<Emprise['batisseur']>, { type: 'maisonMarchande' }>;

/** Une maison sans fenêtres ni porte relevée, son contour en mètres. */
function maison(id: string, points: number[][], ajouts?: Emprise['ajouts']): Emprise {
  const e = creerEmprise(id, enCases(points), rep, { style: { id: 'maison' }, batisseur: {
    type: 'maisonMarchande', genre: 'marchand', floors: 2, story: 3.2, h: 6.72, rise: 1.72, couleurDuToit: '#41444b', enduit: '#afa08a', pierre: '#999183',
    style: 0, cheminee: false, sansFenetres: !ajouts,
  } });
  return ajouts ? { ...e, ajouts } : e;
}

type Ajout = NonNullable<Emprise['ajouts']>[number];
type Secteur = Parameters<typeof scenarioDeVille>[0]['secteurs'][number];
function sceneDe(coteM: number, emprises: Emprise[], decors: Secteur['decors'] = [], batiments?: Secteur['batiments']) {
  const cote = Math.ceil(coteM / m);
  const ville = { type: 'ville' as const, id: 'essai', label: 'Essai', maison: 'Ville d’essai.', scene: {
    id: 'essai', label: 'Essai', desc: 'Essai du bâti.', dimensions: { w: cote, h: cote }, terrain: semence.terrain.id, ambiance: semence.ambiance, northDeg: 0,
    origineDuReleve: rep.origineDuReleve, heroStart: { x: 0, y: 0 },
  }, secteurs: [{ id: 'essai', emprises, decors, ...(batiments && { batiments }) }] };
  let n = 0;
  return scenarioDeVille(ville).construire(() => `e${n++}`, cat).scene;
}
function batir(...essai: Parameters<typeof sceneDe>) {
  const scene = sceneDe(...essai);
  return atelierDuMonde(scene, decorsDuBati(scene, cat));
}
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

  it('se signalent quand ils percent le plancher du rez, sauf sous un vide', () => {
    const jambons = { id: 'jambons', kind: 'prop' as const, decor: { id: 'barre-a-salaisons' as const }, z: -1, pos: { x: 9 / m, y: 14 / m } };
    const dits = (caveM: number, vides: { x: number; z: number }[][] = []) => {
      const rez = { id: 'salle', label: 'Salle', niveau: 0, contour: rectangle(4, 10, 14, 18).map(([x, z]) => ({ x, z })), vides };
      const scene = sceneDe(30, [maison('auberge', rectangle(4, 10, 14, 18))], [jambons], [{ id: 'auberge', emprises: ['auberge'], caveM, pieces: [rez] }]);
      return signalementsDesMeubles(scene, cat, atelierDuMonde(scene, decorsDuBati(scene, cat)), (id) => id).map((s) => s.decor);
    };
    expect(dits(2.4)).toEqual(['jambons']);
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
    const montees = (...passages: Batiment['passages'] & {}) => batir(40, [maison('ouest', rectangle(4, 4, 14, 12)), maison('est', rectangle(14, 4, 24, 12))], [],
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
    for (const matiere of ['stone', 'ashlar'] as const) {
      const nue = sallePercee(matiere, false), percee = sallePercee(matiere, true);
      for (const bois of ['oak', 'ash']) expect(surface(nue, bois), matiere).toBeLessThan(surface(ordinaire, bois));
      expect(surface(percee, 'ash') - surface(nue, 'ash'), matiere).toBeLessThan(surface(vitree, 'ash') - surface(ordinaire, 'ash'));
      expect(surface(percee, 'stone') - surface(nue, 'stone'), matiere).toBeGreaterThan(surface(vitree, 'stone') - surface(ordinaire, 'stone'));
    }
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
    expect(surface(salle({ dallage: true }), 'ashlar')).toBeGreaterThan(surface(salle({}), 'ashlar'));
  });
});

describe('une maison enclavée', () => {
  it('s’ouvre chez la voisine dont le mur couvre le sien, fût-il plus long', () => {
    const autour = [rectangle(4, 4, 26, 10), rectangle(4, 18, 26, 24), rectangle(4, 10, 10, 14), rectangle(4, 14, 10, 18), rectangle(16, 10, 26, 14), rectangle(16, 14, 26, 18)].map((c, i) => maison(`voisine-${i}`, c));
    const { portes, sansAcces } = batir(40, [maison('enclavee', rectangle(10, 10, 16, 18)), ...autour]);
    expect(portes.filter((p) => p.emprise === 'enclavee').map((p) => p.voisine?.emprise)).toEqual([expect.stringMatching(/^voisine-[01]$/)]);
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
    for (const { mat, positions, uv } of batir(30, [maison('salle', [[10, 10], ...arrondi, [20, 18], [10, 18]])]).lots) {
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

  it('bâtit un âtre au pied de la cheminée d’une maison sans foyer', () => {
    expect(Math.min(...batir(30, [aCheminee()]).conduits.map((c) => c.bas))).toBe(0);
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

  it('disent le meuble haut dressé devant une fenêtre', () => {
    const e = maison('logis', rectangle(10, 10, 20, 18), []), scene = sceneDe(30, [e]), { vitres } = atelierDuMonde(scene, decorsDuBati(scene, cat));
    const v = vitres.get('logis')!.find((q) => q.a.y < 10.5 && q.bas < 2)!;
    const livres = decor('livres', 'grande-bibliotheque', (v.a.x + v.b.x) / 2, v.a.y + 0.45, 'S');
    expect(signaler(30, [e], [livres])).toContain('livres');
    expect(signaler(30, [{ ...e, batisseur: { ...e.batisseur as Maison, sansFenetres: true } }], [livres])).not.toContain('livres');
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

describe('une tour sur un toit', () => {
  const coiffee = (coiffe: 'poivriere' | 'cheminee') => {
    const nue = maison('forge', rectangle(10, 10, 20, 18));
    if (nue.batisseur?.type !== 'maisonMarchande') throw new Error('maison attendue');
    return { ...nue, batisseur: { ...nue.batisseur, tourelles: [{ x: 15 / m, y: 14 / m, radiusM: 2.4, coiffe, futM: 4.4, flecheM: 5 }] } };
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
    expect([niveaux(3), niveaux(9)]).toEqual([[0, 1], []]);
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
    const feux = tous.filter(({ ton }) => ton !== 'chandelle');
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
    const bec = (lacetDeLaFigure: number) => sommets(coupole({ couronnement: 'griffon', lacetDeLaFigure }), 'flat').filter(([, y]) => y > cime + 0.2);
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
  const SAILLIES: Partial<Record<ModeleDApplique, number>> = { levage: 1.6, contrefort: 1.1, colonne: 1, fronton: 1.1, ailes: 1, voile: 0.9, corne: 1.2, arcade: 0.5, echauguette: 1, tourelle: 1.2 };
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
  it('jettent une passerelle dans la maison d’en face, si l’un de ses étages est de plain-pied', () => {
    const passerelle = { type: 'passerelle' as const, cote: 2, x: 0, niveau: 1, portee: 5, largeurM: 1.4, escalier: 'gauche' as const, graine: 3 };
    const [sud, loin] = [maison('sud', rectangle(4, 4, 18, 12), [passerelle]), maison('loin', rectangle(4, 40, 18, 48), [])];
    const nord = (story: number) => { const e = maison('nord', rectangle(4, 17, 18, 25), []); return { ...e, batisseur: { ...(e.batisseur as Maison), story } }; };
    const portes = (story: number) => {
      const { plans } = batir(60, [sud, nord(story), loin]);
      return { baies: plans.flatMap((p) => p.planchers.flatMap((c) => c.parois.flatMap((q) => q.baies.filter((b) => b.passage.includes('balcon')).map((b) => `${c.emprise ?? 'tablier'} ${b.passage}`)))), volees: plans.flatMap((p) => p.volees.filter((v) => v.bois).map((v) => [v.bas, v.haut])) };
    };
    const { baies, volees } = portes(3.1);
    expect(baies).toEqual(expect.arrayContaining(['sud sud|balcon-0', 'nord sud|balcon-0-en-face']));
    expect(volees).toEqual([[0, 3.2]]);
    expect(portes(2.8).baies).not.toContain('nord sud|balcon-0-en-face');
    const refusee = (niveau: number) => jugerSousCatalogue(cat, () => empriseSchema.safeParse(maison('sud', rectangle(4, 4, 18, 12), [{ ...passerelle, niveau }]))).success;
    expect([refusee(1), refusee(2)]).toEqual([true, false]);
  });
  it('creusent d’autant de plaies la peau d’un mur qu’il est délabré, jamais celle de son dedans, et n’en font aucune à une brique', () => {
    /** Les m² de `mat` au mur de la rue, à `z`, sous le pignon. */
    const mur = (champs: Partial<Maison>, mat: string, z: number) => {
      const e = maison('taudis', rectangle(10, 10, 26, 20), []), pan = { indices: [] as number[], positions: [] as number[] };
      for (const l of batir(40, [{ ...e, batisseur: { ...(e.batisseur as Maison), genre: 'taudis', sansFenetres: true, soubassementM: 0.5, ...champs } }]).lots) {
        if (l.mat !== mat) continue;
        for (let i = 0; i < l.indices.length; i += 3) {
          const tri = [0, 1, 2].map((k) => [0, 1, 2].map((d) => l.positions[3 * l.indices[i + k] + d]));
          if (tri.every((q) => Math.abs(q[2] - z) < 0.001 && q[1] < (e.batisseur as Maison).h + 0.001)) tri.forEach((q) => { pan.indices.push(pan.indices.length); pan.positions.push(...q); });
        }
      }
      return aireDes({ lots: [{ mat, ...pan }] } as never, mat);
    };
    for (const [ossatureBois, mat] of [['worn', 'worn'], ['mortar', 'torchis']] as const) {
      const [saine, legere, forte] = ([undefined, 'legere', 'forte'] as const).map((delabrement) => mur({ ossatureBois, delabrement }, mat, 10));
      expect([legere < saine - 1, forte < legere - 3, forte > 0.6 * saine], `${mat} ${saine} ${legere} ${forte}`).toEqual([true, true, true]);
      // Le dedans d'un taudis n'a pas de soubassement : son enduit entier descend au plancher.
      expect(mur({ ossatureBois, delabrement: 'forte' }, mat, 10 + RETOUR_DE_POSE_M)).toBeCloseTo(mur({ ossatureBois, soubassementM: 0.001 }, mat, 10 + RETOUR_DE_POSE_M), 1);
    }
    expect(mur({ ossatureBois: 'clay', delabrement: 'forte' }, 'clay', 10)).toBeCloseTo(mur({ ossatureBois: 'clay' }, 'clay', 10), 3);
  });
  it('ruinent les fenêtres et les portes que la façade tire, et rien d’une maison saine', () => {
    const rue = (delabrement?: 'legere' | 'forte') => Array.from({ length: 6 }, (_, i) => { const e = maison('taudis' + i, rectangle(10 + 16 * i, 10, 22 + 16 * i, 20), []); return { ...e, batisseur: { ...(e.batisseur as Maison), genre: 'taudis' as const, delabrement } }; });
    const [saine, ruinee] = [undefined, 'forte' as const].map((d) => batir(110, rue(d)));
    expect(aireDes(ruinee, 'lattice')).toBeLessThan(0.7 * aireDes(saine, 'lattice'));
    expect(aireDes(saine, 'linge')).toBe(0);
    expect(aireDes(ruinee, 'linge')).toBeGreaterThan(0);
    const tirees = Array.from({ length: 200 }, (_, i) => porteEnRuine('forte', 'cintree', i));
    expect(new Set(tirees)).toEqual(new Set(['defoncee', 'fortune', 'linteau']));
    expect(new Set(Array.from({ length: 200 }, (_, i) => porteEnRuine('legere', 'cintree', i)))).toEqual(new Set(['fortune', 'cintree']));
  });
  it('dressent une maison délabrée dont un étage recule, quelle que soit sa hauteur d’étage', () => {
    for (const story of [2.8, 2.9, 3.1]) {
      const e = maison('recule', rectangle(10, 10, 20, 18), []), batisseur = { ...(e.batisseur as Maison), genre: 'taudis' as const, floors: 4, story, h: 4 * story, ossatureBois: 'mortar' as const, soubassementM: 0.6, delabrement: 'forte' as const, retraitsDeNiveau: [{ niveau: 0, cote: 0, retraitM: 0.5 }] };
      expect(aireDes(batir(40, [{ ...e, batisseur }]), 'torchis'), String(story)).toBeGreaterThan(50);
    }
  });
  it('donnent à chaque fenêtre d’un taudis délabré sa taille et sa hauteur, hors des ajouts et des poteaux', () => {
    const plan = { floors: 3, story: 3, h: 9.3 }, trou = { type: 'applique' as const, modele: 'trou' as const, cote: 0, x: 0, y: 4.5, z: 0, w: 1.6, h: 1.6, graine: 1 };
    const baies = Array.from({ length: 8 }, (_, i) => baiesDeTaudis(plan, 14, 0, i, [trou])).flat();
    expect(baies.length).toBeGreaterThan(40);
    for (const lue of [(b: BaieDeTaudis) => b.demi, (b: BaieDeTaudis) => b.haut - b.bas, (b: BaieDeTaudis) => b.bas - b.etage * plan.story]) {
      const mesures = baies.map(lue);
      expect(Math.max(...mesures)).toBeGreaterThan(1.35 * Math.min(...mesures));
    }
    for (const b of baies) {
      const panneau = ((7 - b.x) % 1.4) / 1.4;
      expect([b.demi >= 0.25, b.bas > b.etage * 3, b.haut < (b.etage + 1) * 3 - 0.3, panneau * 1.4 - b.demi > 0.15, (1 - panneau) * 1.4 - b.demi > 0.15, Math.abs(b.x) > 0.8 + b.demi || b.etage !== 1], JSON.stringify(b)).toEqual([true, true, true, true, true, true]);
    }
    const grille = { ...trou, modele: 'barreaux' as const, w: 1.25, h: 1.2 };
    expect(baiesDeTaudis(plan, 14, 0, 3, [grille]).find((b) => b.x === 0 && b.etage === 1)!.demi).toBeCloseTo(0.475);
  });
  it('ferment le pignon d’une maison délabrée de planches qui restent sous le toit, manquent et laissent passer le jour', () => {
    const points: [number, number][] = [[-4, 9], [-0.5, 13], [4, 9]], sous = (x: number) => x < -0.5 ? 13 + (8 / 7) * (x + 0.5) : 13 - (8 / 9) * (x + 0.5);
    const pignon = (degre: 'legere' | 'forte', graine: number, baie?: { x: number; bas: number; largeur: number; hauteur: number }) => { const a = atelierDeBati(); a.base(0, 0); poseDesPignons(a).bardage(points, 9, degre, graine, baie); return a.pieces; };
    const aire = (degre: 'legere' | 'forte') => Array.from({ length: 12 }, (_, i) => pignon(degre, i)).flat().filter((p) => p.prim === 'sculpture').reduce((t, { faces: [{ pts }] }) => t + Math.abs(pts.reduce((d, [x, y], i) => d + x * pts[(i + 1) % pts.length][1] - pts[(i + 1) % pts.length][0] * y, 0)) / 2, 0) / 12;
    expect(aire('legere')).toBeLessThan(16.5);
    expect(aire('legere')).toBeGreaterThan(aire('forte'));
    expect(aire('forte')).toBeGreaterThan(11);
    const baie = { x: -0.5, bas: 9.8, largeur: 0.8, hauteur: 1 };
    for (let i = 0; i < 12; i++) for (const { faces: [{ pts }] } of pignon('forte', i, baie).filter((p) => p.prim === 'sculpture')) {
      for (const [x, y] of pts) expect([x >= -4.05 && x <= 4.05, y > 8.7 && y <= sous(x) + 0.03], `${i} ${x} ${y}`).toEqual([true, true]);
      expect(Math.max(...pts.map(([x]) => x)) < -0.9 || Math.min(...pts.map(([x]) => x)) > -0.1 || Math.max(...pts.map(([, y]) => y)) < 9.8 || Math.min(...pts.map(([, y]) => y)) > 10.8, `${i} ${pts}`).toBe(true);
    }
    expect(Array.from({ length: 12 }, (_, i) => pignon('forte', i)).flat().some((p) => p.faces[0].mat === PERCEE)).toBe(true);
  });
  it('percent les cloisons d’une maison délabrée sans en déborder', () => {
    const pan = (degre: 'legere' | 'forte') => { const a = atelierDeBati(); a.base(0, 0); panEnRuine(a, degre, 7, [1, 9, 0, 2.8], 0.12, 'mortar', 0xc4bba6); return a.pieces.flatMap((p) => p.faces); };
    const aire = (degre: 'legere' | 'forte') => pan(degre).filter((f) => f.mat === 'mortar').reduce((s, { pts }) => s + Math.abs(pts.reduce((d, [x, y], i) => d + x * pts[(i + 1) % pts.length][1] - pts[(i + 1) % pts.length][0] * y, 0)) / 2, 0);
    expect(aire('legere')).toBeLessThan(2 * 8 * 2.8 - 0.1);
    expect(aire('forte')).toBeLessThan(aire('legere'));
    for (const [x, y] of pan('forte').filter((f) => f.mat === 'mortar').flatMap((f) => f.pts)) expect([x >= 1 && x <= 9, y >= 0 && y <= 2.8], `${x} ${y}`).toEqual([true, true]);
  });
  it('trouent les planchers loin des murs, et rien d’un plancher trop petit', () => {
    const contour = [{ x: 0, y: 0 }, { x: 9, y: 0 }, { x: 9, y: 7 }, { x: 0, y: 7 }], { contours } = trousDuPlancher(contour, [], 'forte', 3);
    expect(contours.length).toBeGreaterThan(3);
    for (const { x, y } of contours.flat()) expect(Math.min(x, y, 9 - x, 7 - y)).toBeGreaterThan(0.4);
    expect(trousDuPlancher(contour, [contour], 'forte', 3).contours).toEqual([]);
    expect(trousDuPlancher([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }], [], 'forte', 3).contours).toEqual([]);
  });
  it('doublent un versant délabré de voliges disjointes qui regardent la pièce, les mêmes d’un morceau à l’autre', () => {
    const voliges = (...morceaux: [number, number][]) => {
      const a = atelierDeBati(); a.base(0, 0);
      for (const [x0, x1] of morceaux) expect(sousPenteEnRuine(a, [[x0, 5, 0], [x1, 5, 0], [x1, 9, 4], [x0, 9, 4]], [0, 0], 3)).toBe(true);
      return a.pieces.flatMap((p) => p.faces).filter(({ pts }) => pts.every(([, y, z]) => y - z > 4.979 && y - z < 5.001) && Math.max(...pts.map(([x]) => x)) - Math.min(...pts.map(([x]) => x)) > 0.16);
    };
    const normale = ({ pts: [[x0, , z0], [x1, , z1], [x2, , z2]] }: { pts: number[][] }) => (z1 - z0) * (x2 - x0) - (x1 - x0) * (z2 - z0);
    const aire = (faces: ReturnType<typeof voliges>) => faces.reduce((t, { pts }) => t + Math.abs(pts.reduce((d, [x, , z], i) => d + x * pts[(i + 1) % pts.length][2] - pts[(i + 1) % pts.length][0] * z, 0)) / 2, 0);
    const entier = voliges([0, 8]);
    expect(entier.every((f) => normale(f) < 0)).toBe(true);
    expect(aire(entier) / 32).toBeCloseTo(0.9, 1);
    expect(aire(voliges([0, 3], [3, 8]))).toBeCloseTo(aire(entier), 0);
    expect(sousPenteEnRuine(atelierDeBati(), [[0, 5, 0], [4, 5, 0], [4, 5, 4]], [0, 0], 3)).toBe(false);
  });
  describe('taillent dans des bois inégaux', () => {
    const poser = (geste: (a: ReturnType<typeof atelierDeBati>) => void) => { const a = atelierDeBati(); a.base(0, 0); geste(a); return a.pieces.flatMap((p) => p.faces); };
    const couvre = (faces: { pts: number[][] }[], x: number, z: number, bas: number, haut: number) => faces.some(({ pts }) => pts.every(([, y]) => y > bas && y < haut) && dansLeContour({ x, y: z }, pts.map(([X, , Z]) => ({ x: X, y: Z }))));
    const bornes = (faces: { pts: number[][] }[], axe: number) => { const v = faces.flatMap(({ pts }) => pts.map((p) => p[axe])); return [Math.min(...v), Math.max(...v)]; };
    it('des marches qui portent encore toutes le pied, rompues ou non', () => {
      const volee = { longueur: 3, marches: 12, bas: 0, haut: 3, largeur: 1 };
      for (let graine = 0; graine < 12; graine++) {
        const faces = poser((a) => escaliersEnRuine(a, 'forte', graine).marches(volee));
        for (let i = 0; i < 12; i++) for (const z of [-0.4, 0, 0.4]) expect(couvre(faces, (i + 0.24) * 0.25, z, (i + 1) * 0.25 - 0.1, (i + 1) * 0.25 + 0.06), `${graine} ${i} ${z}`).toBe(true);
      }
    });
    it('des bardeaux inégaux qui couvrent le versant, dont manquent plus en ruine', () => {
      const pan = { pts: [[0, 5, 0], [8, 5, 0], [8, 9, 4], [0, 9, 4]] as [number, number, number][], uv: [[0, 0], [8 / 3.3, 0], [8 / 3.3, 5.66 / 3.3], [0, 5.66 / 3.3]] as [number, number][] };
      const couvert = (degre: 'legere' | 'forte') => {
        const faces = poser((a) => couvrirDeBardeaux(a, [pan], 0x806040, degre, 3));
        let pris = 0;
        for (let i = 0; i < 40; i++) for (let j = 0; j < 20; j++) if (couvre(faces, 0.1 + 0.2 * i, 0.1 + 0.195 * j, 4.5, 9.5)) pris++;
        expect(new Set(faces.map((f) => f.hex)).size).toBeGreaterThan(100);
        return pris / 800;
      };
      expect(couvert('legere')).toBeGreaterThan(0.93);
      expect(couvert('forte')).toBeGreaterThan(0.85);
      expect(couvert('forte')).toBeLessThan(couvert('legere'));
    });
    it('des lucarnes au verre tantôt gardé, tantôt perdu, et une souche dont un angle est tombé', () => {
      const lucarne = { demi: 0.8, rive: 0.95, avance: 0.2, egout: 10, faite: 10.7, fond: 2, fondDeRive: 1.2, rampe: 0, largeur: 0.7, bas: 9.2, haut: 9.9 };
      const gardes = Array.from({ length: 40 }, (_, i) => { let garde = false; poser((a) => { garde = lucarneEnRuine(a, lucarne, 'forte', i); }); return garde; });
      expect(new Set(gardes)).toEqual(new Set([true, false]));
      const briques = poser((a) => soucheEcroulee(a, { x: 0, z: 0, w: 0.9, d: 0.7, bas: 12, haut: 13 }, 'clay', 0x8a5040, 3)).filter((f) => f.mat === 'clay');
      const cime = (sx: number, sz: number) => bornes(briques.filter(({ pts }) => pts.every(([x, , z]) => x * sx > 0 && z * sz > 0)), 1)[1], angles = [cime(1, 1), cime(1, -1), cime(-1, 1), cime(-1, -1)];
      expect(Math.max(...angles)).toBeGreaterThan(Math.min(...angles) + 0.3);
      expect(bornes(briques, 1)[1]).toBeLessThanOrEqual(13.001);
    });
    it('un pied de mur et un battant qui tiennent dans leur largeur', () => {
      const pied = poser((a) => piedEnRuine(a, 6, 0, 0.6, 0x999183, 'forte'));
      expect(bornes(pied, 0)[0]).toBeGreaterThan(0);
      expect(bornes(pied, 0)[1]).toBeLessThan(6);
      expect(bornes(pied, 1)[1]).toBeGreaterThan(0.6);
      for (let graine = 0; graine < 12; graine++) {
        const lots = vantailEnRuine(0.9, 2, { suie: 0.5, mousse: 0.5, delabrement: 1, h: 2 }, graine), axe = (k: number) => lots.flatMap((l) => [...l.positions].filter((_, i) => i % 3 === k));
        expect([Math.min(...axe(0)) > -0.47, Math.max(...axe(0)) < 0.47, Math.min(...axe(1)) > -0.05, Math.max(...axe(1)) < 2.01], String(graine)).toEqual([true, true, true, true]);
      }
    });
  });
  it('couchent en travers de la façade un étai dont le pied s’écarte le long du mur', () => {
    const etai = (glissement?: number) => batir(30, [maison('m', rectangle(10, 10, 20, 18), [{ type: 'etai', cote: 0, x: 3, z: 0, hauteurM: 4, portee: 1, ...(glissement && { glissement }) }])]);
    const fers = etai(-4).lots.filter((l) => l.mat === 'iron').flatMap(({ positions: p }) => Array.from({ length: p.length / 3 }, (_, i) => p[3 * i]));
    expect(Math.max(...fers) - Math.min(...fers)).toBeGreaterThan(2.5);
    expect(aireDes(etai(-4), 'iron')).toBeGreaterThan(aireDes(etai(), 'iron') + 1);
  });
  it('dressent contre un mur un logis sous un drap, dont un côté reste ouvert', () => {
    const abri: Ajout = { type: 'abri', cote: 0, x: 0, largeurM: 3, profondeur: 1.8, hauteurM: 2.1, drap: 'gauche', graine: 4 };
    const toile = (drap: 'gauche' | 'droite') => { const a = atelierDeBati(); poserAbri(a, { ...abri, drap } as never); return a.pieces.flatMap((p) => p.faces); };
    const centre = (drap: 'gauche' | 'droite') => { const xs = toile(drap).filter((f) => f.mat === 'linge').flatMap((f) => f.pts.map(([x]) => x)); return xs.reduce((s, x) => s + x, 0) / xs.length; };
    expect(centre('gauche')).toBeLessThan(-0.2);
    expect(new Set(toile('gauche').flatMap((f) => (f.mat === 'linge' ? [f.pts.length] : [])))).toEqual(new Set([3]));
    expect(centre('droite')).toBeGreaterThan(0.2);
    expect(Math.max(...toile('gauche').flatMap((f) => f.pts.map(([, , z]) => z)))).toBeLessThan(2.6);
    expect(aireDes(batir(30, [maison('logis', rectangle(10, 10, 20, 18), [abri])]), 'linge')).toBeGreaterThan(1);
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
      expect(aireDes(bati, 'lueur')).toBeGreaterThan(0.1);
      const jugement = (y: number) => jugerSousCatalogue(cat, () => empriseSchema.safeParse(tour(ajout(y)))).success;
      expect([jugement(sol), jugement(sol + 0.4)]).toEqual([true, false]);
    }
  });
  it('n’éclairent une vitre, de près ou de loin, que d’une chandelle qui brûle derrière elle', () => {
    const rue = (delabrement?: 'forte') => Array.from({ length: 6 }, (_, i) => { const e = maison('rue' + i, rectangle(10 + 16 * i, 10, 22 + 16 * i, 20), []); return { ...e, batisseur: { ...(e.batisseur as Maison), delabrement } }; });
    for (const degre of [undefined, 'forte'] as const) {
      const scene = sceneDe(110, rue(degre)), decors = decorsDuBati(scene, cat), pres = atelierDuMorceau([scene, decors]), loin = ebaucheDuMorceau([scene, decors], pres.portes, pres.feux);
      const flammes = pres.feux.filter(({ ton }) => ton === 'chandelle').map(({ foyer: [x, y, z] }) => [x, y, z]);
      expect(flammes.length).toBeGreaterThan(3);
      const vitres = (lots: typeof loin, mat: string, sommets: number) => lots.filter((l) => l.mat === mat).flatMap((l) => Array.from({ length: l.positions.length / (3 * sommets) }, (_, i) =>
        [0, 1, 2].map((axe) => Array.from({ length: sommets }, (__, s) => l.positions[3 * (sommets * i + s) + axe]))));
      for (const [lots, mat, jeu] of [[pres.lots, 'lueur', 1.8], [loin, 'glow', 0.7]] as const) for (const vitre of vitres(lots, mat, 6))
        expect(flammes.some((flamme) => vitre.every((bornes, axe) => flamme[axe] > Math.min(...bornes) - jeu && flamme[axe] < Math.max(...bornes) + jeu)), `${mat} ${vitre.map((bornes) => bornes[0])}`).toBe(true);
    }
  });
  it('disent à chaque porte le délabrement de sa maison', () => {
    const saine = maison('saine', rectangle(10, 10, 20, 18), []), ruine = maison('ruine', rectangle(30, 10, 40, 18), []);
    const { portes } = batir(60, [saine, { ...ruine, batisseur: { ...(ruine.batisseur as Maison), delabrement: 'forte' } }]);
    expect(new Map(portes.map((p) => [p.emprise, p.delabrement]))).toEqual(new Map([['saine', undefined], ['ruine', 1]]));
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
    for (const modele of ['planches', 'barreaux', 'vitreBrisee', 'lierre', 'breche', 'clayonnage', 'trou', 'fissure', 'colonne', 'arcade', 'ailes', 'voile', 'corne'] as const) expect(jugee(fenetre, { type: 'applique', modele, cote: 0, ...pose }), modele).toBe(true);
    for (const modele of ['ancre', 'crane', 'toile', 'cordage', 'levage', 'feuillage', 'lys', 'tronc', 'guirlande', 'contrefort', 'arcature', 'fronton', 'comete', 'echauguette', 'meurtriere'] as const) expect(jugee(fenetre, { type: 'applique', modele, cote: 0, ...pose }), modele).toBe(false);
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
    const dehors = Object.fromEntries(portes.map((p) => [p.emprise, [Math.round(p.nx), Math.round(p.nz)].map((v) => v + 0)]));
    expect(dehors).toEqual({ nord: [0, -1], sud: [0, 1], ouest: [-1, 0], est: [1, 0] });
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
  const poses: [string, HabillageDeMur, Parameters<typeof encombrementDHabillage>[1], (a: Atelier) => void][] = [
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
    ['auvent de bardeaux', { type: 'auvent', cote: 0, x: 0, y: 2.9, z: 0.1, w: 3, couleur: '#674131' }, { auvents: 'bardeaux' }, (a) => poseDesAuvents(a)(0, 2.9, 0.1, 3, 0.55, 1.4)],
  ];

  it.each(poses)('%s : tient dans la place annoncée, et l’occupe', (_nom, ajout, maison, poser) => {
    const a = atelierDeBati(), { bas, haut, demi } = encombrementDHabillage(ajout, maison);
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

describe('l’apparence d’une maison', () => {
  const habillee = (id: string, x: number, champs: Partial<Maison>) => {
    const e = maison(id, rectangle(x, 4, x + 9, 16), []);
    return { ...e, batisseur: { ...(e.batisseur as Maison), h: 6.4, rise: 5.4, ...champs } };
  };
  const admise = (e: Emprise) => jugerSousCatalogue(cat, () => empriseSchema.safeParse(e).success);
  const toits = (e: Emprise) => batir(40, [e]).lots.filter((l) => l.mat === 'roof').reduce((n, l) => n + l.indices.length, 0);
  const bois = (e: Emprise) => batir(40, [e]).lots.filter((l) => l.mat === 'oak').reduce((n, l) => n + l.indices.length, 0);

  it('noircit de suie le dehors de la maison qui la porte, plus haut que bas, et rien d’autre', () => {
    const suies = (champs: Partial<Maison>) => {
      const par = new Map<number, number>(), { lots } = batir(40, [habillee('usee', 4, champs), habillee('propre', 26, {})]);
      for (const { positions, usures } of lots) if (usures) for (let i = 0; i < usures.length / 4; i++) {
        if (positions[3 * i] > 20) expect([...usures.slice(4 * i, 4 * i + 3)]).toEqual([0, 0, 0]);
        else par.set(Math.round(positions[3 * i + 1]), Math.max(par.get(Math.round(positions[3 * i + 1])) ?? 0, usures[4 * i]));
      }
      return par;
    };
    const forte = suies({ suie: 'forte' }), legere = suies({ suie: 'legere' });
    expect(forte.get(6)).toBeGreaterThan(2 * forte.get(0)!);
    expect(forte.get(6)).toBeGreaterThan(legere.get(6)!);
    expect(suies({}).size).toBe(0);
  });

  it('croise son ossature du motif choisi, et refuse le motif sans ossature', () => {
    const montants = habillee('m', 4, { ossatureBois: 'mortar' }), croix = habillee('m', 4, { ossatureBois: 'mortar', motifDOssature: 'croixDeSaintAndre' });
    expect(bois(croix)).toBeGreaterThan(bois(montants));
    expect(admise(croix)).toBe(true);
    expect(admise(habillee('m', 4, { motifDOssature: 'croixDeSaintAndre' }))).toBe(false);
  });

  it('ouvre au rez-de-chaussée d’une maison à ossature le devant que la rue laisse libre, et n’y touche pas l’étage', () => {
    const mur = (e: Emprise) => batir(40, [e]).lots.flatMap((l) => Array.from({ length: l.positions.length / 3 }, (_, i) => [l.positions[3 * i], l.positions[3 * i + 1], l.positions[3 * i + 2]]))
      .filter(([x, , z]) => x > 5 && x < 12 && Math.abs(z - 4) < 0.35);
    const nue = habillee('m', 4, { ossatureBois: 'mortar', floors: 2 }), libre = { ...nue, devantsLibres: { baie: [0], etroite: [] } };
    const en = (e: Emprise, bas: number, haut: number) => mur(e).filter(([, y]) => y >= bas && y < haut).length;
    expect(en(libre, 0.05, 0.9)).toBeGreaterThan(en(nue, 0.05, 0.9));
    expect(en(libre, 4.8, 6)).toBe(en(nue, 4.8, 6));
    const sansFenetres = habillee('m', 4, { ossatureBois: 'mortar', floors: 2, sansFenetres: true });
    expect(en({ ...sansFenetres, devantsLibres: libre.devantsLibres }, 0, 2.2)).toBe(en(sansFenetres, 0, 2.2));
  });

  it('donne à un étage des murs qui lui sont propres, de bois sur une tour de pierre, et les refuse au-delà de ses niveaux ou deux fois', () => {
    const etage = { niveau: 1, remplissage: 'worn' as const, teinte: '#7d5f45' };
    const planches = (champs: Partial<Maison>) => batir(40, [habillee('m', 4, { ossatureBois: 'mortar', ...champs })]).lots.filter((l) => l.mat === 'worn').reduce((n, l) => n + l.indices.length, 0);
    for (const ossatureBois of ['mortar', undefined] as const) expect(planches({ ossatureBois, mursDeNiveau: [etage] })).toBeGreaterThan(planches({ ossatureBois }));
    expect(admise(habillee('m', 4, { ossatureBois: 'mortar', mursDeNiveau: [etage] }))).toBe(true);
    expect(admise(habillee('m', 4, { mursDeNiveau: [etage] }))).toBe(true);
    expect(admise(habillee('m', 4, { ossatureBois: 'mortar', mursDeNiveau: [{ ...etage, niveau: 9 }] }))).toBe(false);
    expect(admise(habillee('m', 4, { ossatureBois: 'mortar', mursDeNiveau: [etage, etage] }))).toBe(false);
  });

  it('joint un étage de travers au niveau du dessous d’un bout à l’autre du mur, en avant comme en retrait', () => {
    const bords = (retraitM: number, biaisM?: number) => {
      const p = batir(40, [habillee('m', 4, { floors: 3, h: 9.6, story: 3.2, ossatureBois: 'mortar', retraitsDeNiveau: [{ niveau: 1, cote: 0, retraitM, ...(biaisM && { biaisM }) }] })])
        .lots.filter((l) => l.mat === (retraitM > 0 ? 'roof' : 'oak')).flatMap((l) => Array.from(l.positions));
      const pres = p.flatMap((x, i) => i % 3 === 0 && p[i + 1] > 2.6 && p[i + 1] < 3.9 && p[i + 2] < 6 ? [[x, p[i + 2]]] : []);
      return [4, 13].map((bout) => pres.filter(([x]) => Math.abs(x - bout) < 0.7).map(([, z]) => z));
    };
    const [g, d] = bords(-0.5, -0.5), [gd, dd] = bords(-0.5);
    expect(Math.min(...g) - Math.min(...gd)).toBeCloseTo(0, 1);
    expect(Math.min(...dd) - Math.min(...d)).toBeCloseTo(0.5, 1);
    const [r, s] = bords(0.5, 0.5);
    expect(Math.max(...s) - Math.max(...r)).toBeCloseTo(0.5, 1);
  });

  it('couvre le retrait d’un niveau d’un toit de la hauteur voulue, sous le mur qui le domine', () => {
    const e = (hauteurM?: number, niveau = 0) => habillee('m', 4, {
      floors: 3, h: 9.6, story: 3.2, retraitsDeNiveau: [{ niveau: 0, cote: 0, retraitM: -2 }], ...(hauteurM && { toitsDeRetrait: [{ niveau, hauteurM }] }),
    });
    const points = (m: Emprise) => batir(40, [m]).lots.filter((l) => l.mat === 'roof').flatMap((l) => Array.from({ length: l.positions.length / 3 }, (_, i) => [0, 1, 2].map((k) => l.positions[3 * i + k].toFixed(2)).join()));
    const plat = points(e()), haut = points(e(2.8)).filter((p) => !plat.includes(p)).map((p) => Number(p.split(',')[1]) - 3.2);
    expect(Math.max(...haut)).toBeCloseTo(2.8, 0);
    expect(admise(e(2.8))).toBe(true);
    expect(admise(e(2.8, 2)), 'le dernier niveau porte le toit de la maison').toBe(false);
    expect(admise(e(8)), 'un toit plus haut que le mur qui le domine').toBe(false);
  });

  it.each(['hautesPointues', 'rampantes'] as const)('porte des lucarnes %s sur chaque pan qui s’y prête, quel que soit le tirage, et les refuse sans fenêtres', (lucarnes) => {
    const e = (champs: Partial<Maison>) => ({ ...habillee('l', 4, champs), graine: 4 });
    expect(toits(e({ lucarnes }))).toBeGreaterThan(toits(e({})));
    expect(admise(e({ lucarnes }))).toBe(true);
    expect(admise(e({ lucarnes, sansFenetres: true }))).toBe(false);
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
    const verres = atelier.pieces.flatMap((p) => p.faces).filter((f) => f.mat === 'glow').flatMap((f) => f.pts);
    expect(new Set(atelier.feux.map((f) => f.ton))).toEqual(new Set(['lanterne', 'flamme']));
    for (const { foyer: [x, y, z] } of atelier.feux) expect(Math.min(...verres.map(([a, b, c]) => Math.hypot(a - x, b - y, c - z)))).toBeLessThan(0.45);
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
  const partage = (...essai: Parameters<typeof sceneDe>) => {
    const scene = sceneDe(...essai);
    return morceauxDuBati(scene, decorsDuBati(scene, cat)).map(([{ emprises }]) => emprises!.map((e) => e.id));
  };
  const rangee = (...jours: number[]) => [0, ...jours].map((_, i) => {
    const x = 4 + i * 8 + jours.slice(0, i).reduce((a, b) => a + b, 0);
    return maison(`m${i}`, rectangle(x, 4, x + 8, 12));
  });

  const memeBati = ({ lots, ...bati }: BatiDUnMorceau, { lots: attendus, ...reste }: BatiDUnMorceau) => {
    expect(bati).toEqual(reste);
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

  it('s’ébauchent en place et de loin : les murs et les toits de leur détail, sans ceux de leurs voisines', () => {
    const scene = sceneDe(60, rangee(0, 5)), decors = decorsDuBati(scene, cat), etendue = (lots: BatiDUnMorceau['lots']) => {
      const p = lots.filter((l) => l.portee === 'loin').flatMap((l) => Array.from(l.positions)), axe = (n: number) => p.filter((_, i) => i % 3 === n);
      return [0, 1, 2].flatMap((n) => [Math.min(...axe(n)), Math.max(...axe(n))]);
    };
    const detail = atelierDuMorceau([scene, decors]), ebauche = ebaucheDuMorceau([scene, decors], detail.portes, detail.feux);
    expect(ebauche.every((l) => l.portee === 'loin' && l.mat !== 'baie')).toBe(true);
    etendue(ebauche).forEach((v, i) => expect(Math.abs(v - etendue(detail.lots)[i])).toBeLessThan(1));
    const seule = ebaucheDuMorceau([scene, decors, [], new Set(['m1', 'm2'])], detail.portes, detail.feux);
    expect(etendue(seule)[1]).toBeLessThan(etendue(ebauche)[1] - 5);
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

  it('se servent en octets, relus au demi-millimètre et au même dessin', () => {
    const scene = sceneDe(60, rangee(0, 5)), { lots: [vantail, ...lots] } = atelierDuMorceau([scene, decorsDuBati(scene, cat)]);
    const vantaux: [string, LotDeBati[]][] = [['porte', [vantail]], ['poterne', []]], lu = lireLeDessin(ecrireLeDessin({ lots, vantaux }).buffer);
    expect(lu.vantaux.map(([id, siens]) => [id, siens.length])).toEqual(vantaux.map(([id, siens]) => [id, siens.length]));
    const tous = (d: typeof lu) => [...d.lots, ...d.vantaux.flatMap(([, siens]) => siens)];
    tous(lu).forEach((l, i) => {
      const { positions, uv, ...exact } = tous({ lots, vantaux })[i], ecart = (a: Float32Array, b: Float32Array) => a.reduce((m, v, j) => Math.max(m, Math.abs(v - b[j])), 0);
      expect({ ...l, positions: undefined, uv: undefined }).toEqual({ ...exact, positions: undefined, uv: undefined });
      expect(l.positions).toHaveLength(positions.length);
      expect(ecart(l.positions, positions)).toBeLessThan(5e-4);
      expect(ecart(l.uv, uv)).toBeLessThan(1e-3);
    });
  });

  it('montrent de loin les volets clos d’une fenêtre, et jamais sa vitre', () => {
    const matieres = (volets?: 'clos') => {
      const logis = maison('logis', rectangle(10, 10, 20, 18), [3, 5, 7].map((x, graine) => ({ type: 'fenetre', cote: 0, x: x - 5, y: 1.5, z: 0.1, w: 0.9, h: 1.2, couleur: '#584333', graine, volets })));
      Object.assign(logis.batisseur!, { fenetresManuelles: true });
      const scene = sceneDe(40, [logis]);
      return new Set(ebaucheDuMorceau([scene, decorsDuBati(scene, cat)], [], []).map((l) => l.mat).filter((mat) => ['flat', 'glow', 'worn'].includes(mat)));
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

describe('les courtines d’une tour', () => {
  type Courtines = NonNullable<Maison['courtines']>;
  const tour = (id: string, x: number, y: number, courtines?: Courtines, plus: Partial<Maison> = {}): Emprise => {
    const e = maison(id, rectangle(x, y, x + 7, y + 7), []);
    return { ...e, batisseur: { ...(e.batisseur as Maison), floors: 3, story: 3.4, h: 10.2, ...plus, ...(courtines && { courtines }) } };
  };
  const [ouest, est, sud, vers] = [tour('ouest', 5, 5), tour('est', 65, 5), tour('sud', 35, 35), (id: string) => ({ vers: id })];
  const jonction = (...c: Courtines) => [tour('noeud', 35, 5, c), ouest, est, sud];
  const milieux = [[23.5, 8.5], [53.5, 8.5], [38.5, 23.5]];
  const murs = ({ lots }: ReturnType<typeof batir>, [x, z]: number[]) => lots.some(({ mat, positions: p, indices }) => mat.includes('stone')
    && Array.from({ length: indices.length / 3 }, (_, i) => [0, 1, 2].map((k) => indices[3 * i + k])).some((t) => [[0, x], [2, z]].every(([a, c]) =>
      Math.min(...t.map((k) => p[3 * k + a])) - 2.5 < c && Math.max(...t.map((k) => p[3 * k + a])) + 2.5 > c)));

  it('partent en étoile vers trois voisines', () => {
    const bati = batir(80, jonction(vers('ouest'), vers('est'), vers('sud')));
    expect(milieux.map((p) => murs(bati, p))).toEqual([true, true, true]);
    expect(bati.courtines).toHaveLength(3);
  });

  it('sans ronde, dressent leur mur contre une tour bâtie à part', () => {
    const scene = sceneDe(80, jonction(vers('ouest'), vers('est'), { vers: 'sud', sansRonde: true })), decors = decorsDuBati(scene, cat);
    const morceaux = morceauxDuBati(scene, decors);
    expect(morceaux.map(([{ emprises }, , enFace]) => [emprises!.map((e) => e.id), enFace!.map((e) => e.id)])).toEqual([[['noeud', 'ouest', 'est'], ['sud']], [['sud'], []]]);
    const bati = atelierDuMonde(scene, decors);
    expect(milieux.map((p) => murs(bati, p))).toEqual([true, true, true]);
    expect(bati.courtines).toHaveLength(3);
    expect(bati.portes).toEqual(atelierDuMorceau([scene, decors]).portes);
  });

  it('prennent la pierre de leur tour', () => {
    const clarte = (pierre: string) => {
      const { lots } = batir(80, [tour('noeud', 35, 5, [vers('ouest')], { pierre }), ouest]);
      const l = lots.flatMap(({ mat, positions: p, couleurs: c }) => mat !== 'stone' ? [] : Array.from({ length: p.length / 3 }, (_, i) => i).filter((i) => p[3 * i] > 14 && p[3 * i] < 33).map((i) => c[3 * i]));
      return l.reduce((a, b) => a + b, 0) / l.length;
    };
    expect(clarte('#2b2b36')).toBeLessThan(clarte('#9d968b') / 2);
  });

  const sommets = (bati: ReturnType<typeof batir>, matiere = '') => bati.lots.filter((l) => l.mat.includes(matiere)).flatMap(({ positions: p }) => Array.from({ length: p.length / 3 }, (_, i) => [p[3 * i], p[3 * i + 1], p[3 * i + 2]]));
  const porte: Ajout = { type: 'porteDeFacade', modele: 'cloutee', cote: 2, x: 0, z: 0.1, largeurM: 1.2, hauteurM: 2.2, couleur: '#8a7358', teinte: '#5a3f29' };

  it('ne percent pas de porte au pied d’une tour que leur ronde joint à une porte tracée', () => {
    const seuils = (...c: Courtines) => {
      const [noeud, ...voisines] = jonction(...c);
      return batir(80, [{ ...noeud, batisseur: { ...noeud.batisseur as Maison, genre: 'bastion' }, ajouts: [porte] }, ...voisines]).portes.filter((p) => !p.leveeM && !p.baseM).map((p) => p.emprise);
    };
    expect(new Set(seuils(vers('ouest'), vers('est'), { vers: 'sud', sansRonde: true }))).toEqual(new Set(['noeud', 'sud']));
  });

  it('ne peignent de porte, de près comme de loin, qu’à l’entrée tracée d’une tour', () => {
    const scene = sceneDe(60, [{ ...tour('seule', 20, 20, undefined, { genre: 'bastion' }), ajouts: [porte] }]), decors = decorsDuBati(scene, cat);
    const peintes = (lots: ReturnType<typeof ebaucheDuMorceau>) => new Set(lots.filter((l) => l.mat === 'door').flatMap(({ positions: p }) => Array.from({ length: p.length / 3 }, (_, i) => Math.round(p[3 * i + 2]))));
    expect(peintes(atelierDuMorceau([scene, decors]).lots)).toEqual(new Set());
    expect(peintes(ebaucheDuMorceau([scene, decors], [], []))).toEqual(new Set([27]));
  });

  it('dressent au-dessus d’un haut passage deux tourelles sous leurs flèches, et rien sur une arche basse', () => {
    const cime = (floors: number, passageVoute?: true) => {
      const plus = { floors, story: 3.4, h: 3.4 * floors };
      const bati = batir(80, [tour('ouest', 5, 5, [{ vers: 'est', ...(passageVoute && { passageVoute }) }], plus), tour('est', 30, 5, undefined, plus)]);
      return sommets(bati).reduce((haut, [, y]) => Math.max(haut, y), 0);
    };
    expect(cime(6, true) - cime(6)).toBeGreaterThan(1);
    expect(cime(4, true)).toBeCloseTo(cime(4), 1);
  });

  it('ouvrent sur la ronde les tourelles et la bretèche d’un haut passage : on y entre, et l’on n’en sort pas par le mur', () => {
    const haute = { floors: 6, story: 3.4, h: 20.4 };
    const { plans } = batir(80, [tour('ouest', 5, 5, [{ vers: 'est', passageVoute: true, largeurDuPassageM: 7 }], haute), tour('est', 30, 5, undefined, haute)]);
    const planchers = plans.flatMap((p) => p.planchers), ronde = planchers.find((c) => !c.emprise && c.parois.some((p) => p.baies.length))!;
    const guerites = planchers.filter((c) => !c.emprise && c !== ronde), { aller } = espaceLibre(plans, { ouverte: () => true });
    expect(guerites).toHaveLength(6);
    for (const { contour, sol } of guerites) {
      const x = (contour[0].x + contour[contour.length - 1].x) / 2, sens = Math.sign(contour[1].y - 8.5), dedans = { x, y: 8.5 + sens * 2.45 };
      expect(aller({ x, y: 8.5 }, dedans, sol)).toBeCloseTo(sol, 6);
      expect(aller(dedans, { x, y: 8.5 + sens * 4 }, sol)).toBeNull();
    }
  });

  it('ferment à demi un haut passage de deux battants, entre qui l’on passe', () => {
    const haute = { floors: 6, story: 3.4, h: 20.4 }, axe = 21;
    const bois = (passageVoute?: true) => sommets(batir(80, [tour('ouest', 5, 5, [{ vers: 'est', ...(passageVoute && { passageVoute, largeurDuPassageM: 7 }) }], haute), tour('est', 30, 5, undefined, haute)]), 'oak')
      .filter(([x, y]) => Math.abs(x - axe) < 4 && y < 1).map(([x]) => x - axe);
    expect(bois()).toEqual([]);
    const pieds = bois(true), jeu = Math.min(...pieds.map(Math.abs));
    expect(new Set(pieds.map(Math.sign))).toEqual(new Set([-1, 1]));
    expect(Math.max(...pieds.map(Math.abs))).toBeLessThan(3.6);
    expect(2 * jeu).toBeGreaterThan(0.9);
  });

  it('portent l’usure de la tour qui les lance', () => {
    const sales = (usure: object) => batir(80, [tour('ouest', 5, 5, [vers('est')], usure), est]).lots
      .some((l) => l.usures?.some((u, i) => u > 0 && l.positions[3 * Math.floor(i / (l.usures!.length / (l.positions.length / 3)))] > 14));
    expect(sales({})).toBe(false);
    expect(sales({ suie: 'legere', mousse: 'legere' })).toBe(true);
  });

  it('montent leurs contreforts plus haut que leur parapet, à travées égales', () => {
    const hauts = [...new Set(sommets(batir(80, [tour('ouest', 5, 5, [vers('est')]), est])).filter(([x, y, z]) => x > 14 && x < 62 && y > 8 && Math.abs(z - 8.5) > 2.4 && Math.abs(z - 8.5) < 2.6).map(([x]) => +x.toFixed(2)))].sort((a, b) => a - b);
    const axes = hauts.filter((u, i) => !i || u - hauts[i - 1] > 1), pas = axes.slice(1).map((u, i) => u - axes[i]);
    expect(axes.length).toBeGreaterThan(8);
    expect(Math.max(...pas) - Math.min(...pas)).toBeLessThan(0.05);
  });

  it('tournent vers les champs une face lisse sur contreforts inclinés, de leur seul côté', () => {
    const avancees = (cote?: 'gauche' | 'droite', bannieres?: NonNullable<Courtines[number]['faceDesChamps']>['bannieres']) => {
      const bati = batir(80, [tour('ouest', 5, 5, [{ vers: 'est', ...(cote && { faceDesChamps: { cote, bannieres } }) }]), est]);
      const zs = sommets(bati).filter(([x, y]) => x > 14 && x < 62 && y < 0.1).map(([, , z]) => z - 8.5);
      const draps = sommets(bati, 'flat').filter(([x, y, z]) => Math.abs(x - 38.5) < 1.1 && y > 2 && Math.abs(z - 8.5) > 2.05 && Math.abs(z - 8.5) < 3).map(([, , z]) => Math.sign(z - 8.5));
      return [Math.min(...zs) < -4, Math.max(...zs) > 4, ...new Set(draps)];
    };
    const drap = { x: 0, y: 5, z: 0.35, w: 2, h: 3, embleme: { id: 'crane-couronne' as const }, tailleDeLEmbleme: 1, decoupe: 'pointe' as const, couleur: '#0000ff' };
    expect(avancees()).toEqual([false, false]);
    expect(avancees('droite', [drap])).toEqual([false, true, 1]);
    expect(avancees('gauche', [drap])).toEqual([true, false, -1]);
  });

  it('ouvrent leur passage à la largeur dite, au milieu, sa herse relevée tenant sous la ronde', () => {
    const plus = { floors: 6, h: 20.4 };
    const herse = (largeurDuPassageM?: number) => batir(80, [tour('ouest', 5, 5, [{ vers: 'est', passageVoute: true, largeurDuPassageM }], plus), tour('est', 45, 5, undefined, plus)]).portes.find((p) => p.id.endsWith('|passage'))!;
    const dite = herse(7);
    expect([dite.largeur, dite.x]).toEqual([expect.closeTo(7, 5), expect.closeTo(28.5, 5)]);
    expect(herse().largeur).toBeGreaterThan(20);
    expect(dite.leveeM! + dite.hauteur - dite.repliM!).toBeLessThan(17);
    expect(dite.leveeM!).toBeGreaterThan(3);
  });

  it('dressent en pierre lisse la tour et le mur d’une maison au parement lisse', () => {
    const appareillees = (parement?: 'lisse') => sommets(batir(80, [tour('ouest', 5, 5, [vers('est')], { parement, couronne: 'parapet' }), tour('est', 65, 5, undefined, { parement })]), 'stone')
      .filter(([x, y]) => (x > 14 && x < 62) || y > 10.9).length;
    expect(appareillees()).toBeGreaterThan(100);
    expect(appareillees('lisse')).toBe(0);
  });

  it('coiffent une tour en poivrière d’une tête en encorbellement, et l’assoient sur le talus de ses seuls côtés dits', () => {
    const large = (y0: number, y1: number, plus: Partial<Maison>) => {
      const xs = sommets(batir(60, [tour('seule', 20, 20, undefined, plus)]), 'stone').filter(([, y]) => y >= y0 && y <= y1);
      return [0, 2].flatMap((k) => [20 - Math.min(...xs.map((p) => p[k])), Math.max(...xs.map((p) => p[k])) - 27]);
    };
    for (const d of large(11.5, 11.6, { couronne: 'poivriere', rise: 5 })) expect(d).toBeCloseTo(0.5, 1);
    for (const d of large(10.9, 11, { couronne: 'parapet' })) expect(d).toBeCloseTo(0.18, 1);
    const talus = large(-0.1, 0.1, { talus: { saillieM: 2, hauteurM: 6, cotes: [0] } }).filter((d) => d > 1.9);
    expect(talus).toHaveLength(1);
    expect(talus[0]).toBeCloseTo(2, 1);
  });

  it('au schéma : un talus ne couvre pas une porte', () => {
    const admis = (cotes: number[]) => jugerSousCatalogue(cat, () => empriseSchema.safeParse({ ...tour('seule', 20, 20, undefined, { talus: { saillieM: 2, hauteurM: 6, cotes } }), ajouts: [porte] })).success;
    expect([admis([0, 1]), admis([2])]).toEqual([true, false]);
  });

  it.each([
    ['deux fois la même tour', [vers('est'), vers('est')], {}, false],
    ['un passage voûté sous une ronde trop basse', [{ vers: 'est', passageVoute: true }], {}, false],
    ['un passage voûté', [{ vers: 'est', passageVoute: true }], { story: 3.6, h: 10.8 }, true],
    ['la largeur d’un passage voûté', [{ vers: 'est', passageVoute: true, largeurDuPassageM: 7 }], { story: 3.6, h: 10.8 }, true],
    ['une largeur sans passage voûté', [{ vers: 'est', largeurDuPassageM: 7 }], {}, false],
    ['deux passages voûtés', [{ vers: 'est', passageVoute: true }, { vers: 'ouest', passageVoute: true }], { story: 3.6, h: 10.8 }, false],
    ['un passage voûté coudé', [{ vers: 'est', passageVoute: true, coude: { x: 50, z: 12 } }], { story: 3.6, h: 10.8 }, false],
  ] as const)('au schéma : %s', (_nom, courtines, plus, admis) => {
    expect(jugerSousCatalogue(cat, () => empriseSchema.safeParse(tour('noeud', 35, 5, [...courtines], plus))).success).toBe(admis);
  });
});

describe('une bannière murale', () => {
  it('partie, porte une couleur de chaque côté de son milieu', () => {
    const teintes = (parti?: string) => {
      const drap: Ajout = { type: 'banniereMurale', cote: 0, x: 0, y: 5, z: 0.3, w: 2, h: 3, embleme: { id: 'crane-couronne' }, tailleDeLEmbleme: 1, decoupe: 'pointe', couleur: '#0000ff', parti };
      const { lots } = batir(40, [maison('logis', rectangle(10, 10, 20, 18), [drap])]);
      return new Set(lots.filter((l) => l.mat === 'flat').flatMap(({ positions: p, couleurs: c }) => Array.from({ length: p.length / 3 }, (_, i) => i)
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
