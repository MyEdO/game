import { describe, expect, it } from 'vitest';
import { scenario as rueDu48 } from '../../scenes/test-scenarios/rue-du-48';
import batimentsDuReikland from '../../scenes/villes/batiments-du-reikland.json';
import { lireVille, scenarioDeVille } from '../../scenes/villes/ville';
import { batiDeLaScene, deposerLeBati, espaceDeLaScene, preparerLeSocle } from './espaceDeLaScene';
import type { Emprise, Scene } from './scene';
import { RAYON_DE_L_OEIL_M as HOMME_M } from './relief';
import { cat, en, espace, M, maison, monter, villeDe } from '../../scenes/fixtures/villeDEssai.testkit';

it('termine le socle interrompu avant le premier pas, quel que soit l’état des portes', () => {
  const rue = villeDe([maison('m', [10, 10, 26, 20], [0])]);
  const tables = [14, 17, 20].map((x) => ({ id: String(x), kind: 'prop' as const, pos: { x: x / M, y: 15 / M }, z: 1, decor: { id: 'table' } }));
  const scene = { ...rue, entities: [...rue.entities, ...tables] };
  const debut = preparerLeSocle(scene, cat);
  expect(debut.next().done).toBe(false);
  debut.return(undefined);
  const suite = preparerLeSocle(scene, cat);
  expect(suite.next().done).toBe(false);
  const clos = espace(scene, () => false).pour(HOMME_M);
  expect(suite.next().done).toBe(true);
  const ouvert = espace(scene).pour(HOMME_M);
  for (const marche of [clos, ouvert]) {
    expect(tables.map(({ pos }) => marche.tient({ ...pos, z: 1 }))).toEqual([false, false, false]);
    expect(marche.tient(en(16, 15))).toBe(true);
  }
  expect([...preparerLeSocle(scene, cat)]).toEqual([]);
});

describe('la préparation du regard', () => {
  const rue = () => villeDe([maison('m', [10, 10, 22, 20], [0])]);
  const voir = (lieu: ReturnType<typeof espace>) => lieu.regard({ ...en(16, 8), h: 1.5 }, { ...en(16, 12), cotes: [1.5] });

  it('reprend le calcul interrompu sur le même socle et lit la porte à chaque visée', () => {
    const temoin = rue(), direct = espace(temoin), ferme = espace(temoin, () => false);
    const vus = [voir(direct), voir(ferme)];
    expect(vus.map((v) => v.blocked)).toEqual([false, true]);
    const complet = [...espace(rue()).preparerLeRegard()].length;
    const scene = rue(), ouvert = espace(scene), clos = espace(scene, () => false);
    const debut = clos.preparerLeRegard();
    expect(debut.next().done).toBe(false);
    debut.return(undefined);
    const suite = [...ouvert.preparerLeRegard()];
    expect(suite.length).toBeGreaterThan(0);
    expect(suite).toHaveLength(complet - 1);
    expect([...clos.preparerLeRegard()]).toEqual([]);
    expect([voir(ouvert), voir(clos), voir(ouvert)]).toEqual([...vus, vus[0]]);
  });

  it('termine la préparation partagée dès la première lecture synchrone', () => {
    const scene = rue(), ouvert = espace(scene), clos = espace(scene, () => false);
    const enCours = ouvert.preparerLeRegard();
    expect(enCours.next().done).toBe(false);
    expect(voir(clos).blocked).toBe(true);
    expect(enCours.next().done).toBe(true);
    expect(voir(ouvert).blocked).toBe(false);
  });
});

describe('les chemins', () => {
  it('monte de la rue au deuxième étage d’une maison, et n’y monte plus la porte close', () => {
    const scene = monter(rueDu48), rue = { x: 29.7, y: 41, z: 0 };
    // Relevé au plan, en cases : la porte, puis le pied et la tête de chaque volée, et la porte de la pièce qui y mène.
    const jalons = [[29.7, 41], [29.932, 39.117], [29.724, 38.025], [30.516, 35.472], [32.166, 35.472], [30.483, 36.08], [28.888, 38.566], [30.095, 38.707]];
    const chambre = { x: 30.313, y: 38.733, z: 2 };
    const aVol = [...jalons, [chambre.x, chambre.y]].slice(1).reduce((s, [x, y], i) => s + M * Math.hypot(x - jalons[i][0], y - jalons[i][1]), 0);
    expect(aVol).toBeCloseTo(27.02, 1);
    const chemins = espace(scene).pour(HOMME_M).cheminsDepuis(rue), points = chemins.vers(chambre)!;
    const longueur = points.slice(1).reduce((s, p, i) => s + M * Math.hypot(p.x - points[i].x, p.y - points[i].y), 0);
    expect(chemins.cout(chambre)).toBeCloseTo(longueur, 6);
    expect(longueur).toBeGreaterThan(aVol);
    expect(longueur).toBeLessThan(aVol * 1.1);
    expect([...new Set(points.map((p) => Math.floor(p.z ?? 0)))]).toEqual([0, 1, 2]);
    expect(espace(scene, (id) => !id.startsWith('emprise|greffe-sud|')).pour(HOMME_M).cheminsDepuis(rue).vers(chambre)).toBeNull();
  }, 60_000);

  it('prend l’autre porte quand la première est fermée, aucune quand les deux le sont', () => {
    const scene = villeDe([maison('m', [10, 10, 22, 20], [0, 2])]);
    const cout = (...ouvertes: string[]) => espace(scene, (id) => ['m|baie-', ...ouvertes].some((o) => id.includes(o))).pour(HOMME_M).cheminsDepuis(en(16, 6)).cout(en(16, 13));
    expect(cout('m|0|', 'm|2|')).toBeCloseTo(7, 6);
    // Par les coins ouest (écart 0,37), puis le montant de la porte du sud : 7,33 + 10,74 + 6,13 + 7,37.
    expect(cout('m|2|')).toBeCloseTo(31.57, 1);
    expect(cout()).toBeNull();
  });

  it('fait le tour des maisons quand un corps barre la ruelle, et le tour du corps en terrain nu', () => {
    const m = espace(villeDe([maison('ouest', [10, 10, 20, 14]), maison('est', [22, 10, 32, 14])])).pour(HOMME_M);
    const de = en(21, 7), a = en(21, 17), corps = (x: number, y: number) => [{ p: en(x, y), rayonM: HOMME_M }];
    expect(m.cheminsDepuis(de).cout(a)).toBeCloseTo(10, 6);
    expect(m.cheminsDepuis(de, { corps: corps(21, 12) }).cout(a)).toBeCloseTo(2 * Math.hypot(11.37, 2.63) + 4.74, 1);
    expect(m.cheminsDepuis(de, { corps: corps(21, 12), budget: 28 }).cout(a)).toBeNull();
    expect(m.cheminsDepuis(en(40, 30), { corps: corps(45, 30) }).cout(en(50, 30))).toBeCloseTo(2 * Math.hypot(5, 0.8), 6);
  });

  it('gagne une terrasse par son escalier, et non par le mur qui la tient', () => {
    const contour = [en(20, 10), en(40, 10), en(40, 30), en(20, 30)].map(({ x, y }) => ({ x, y }));
    const montee = [en(15, 21), en(15, 19), en(20, 19), en(20, 21)].map(({ x, y }) => ({ x, y }));
    const scene = (altitudeM: number, escalier: boolean) => ({ ...villeDe([]), terrasses: [{ id: 't', altitudeM, contour }], ...(escalier && { montees: [{ id: 'm', marches: true as const, contour: montee }] }) });
    const cout = (s: ReturnType<typeof scene>) => espace(s).pour(HOMME_M).cheminsDepuis(en(10, 12)).cout(en(24, 12));
    expect(cout(scene(0.3, false)), 'un muret s’enjambe').toBeCloseTo(14, 6);
    expect(cout(scene(3, false))).toBeNull();
    expect(cout(scene(3, true))).toBeGreaterThan(2 * Math.hypot(5, 7));
  });

  it('contourne un sol tracé qui ne se marche pas, et le franchit au dernier sol qui le couvre', () => {
    const rect = ([x0, y0, x1, y1]: number[]) => [en(x0, y0), en(x1, y0), en(x1, y1), en(x0, y1)].map(({ x, y }) => ({ x, y }));
    const sol = (id: string, terrain: NonNullable<Scene['sols']>[number]['terrain']['id'], boite: number[]) => ({ id, terrain: { id: terrain }, usure: 0, contour: rect(boite) });
    const canal = sol('canal', 'eau', [10, 20, 50, 26]), pont = sol('pont', 'planches', [40, 18, 43, 28]);
    const marche = (...sols: ReturnType<typeof sol>[]) => espace({ ...villeDe([]), sols }).pour(HOMME_M);
    const [de, a, large] = [en(30, 15), en(30, 31), en(30, 23)];
    const cout = (...sols: ReturnType<typeof sol>[]) => marche(...sols).cheminsDepuis(de).cout(a);
    expect(cout()).toBeCloseTo(16, 6);
    expect(cout(sol('gue', 'eau-peu-profonde', [10, 20, 50, 26])), 'un gué').toBeCloseTo(16, 6);
    const parLeBout = 2 * Math.hypot(20, 5) + 6, parLePont = 2 * Math.hypot(10, 5) + 6;
    expect(cout(canal)).toBeGreaterThan(parLeBout);
    expect(cout(canal)).toBeLessThan(parLeBout + 2);
    expect(cout(canal, pont)).toBeGreaterThan(parLePont);
    expect(cout(canal, pont)).toBeLessThan(parLePont + 3);
    expect(cout(pont, canal), 'le canal couvre le pont').toBeCloseTo(cout(canal)!, 6);
    expect([marche(canal).tient(large), marche(canal, pont).tient(en(41.5, 23)), marche(canal).trajet(de, a)]).toEqual([false, true, null]);
    expect(marche(canal).tient(en(30, 20 - HOMME_M / 2)), 'le corps mord sur l’eau').toBe(false);
  });

  it('contourne un meuble de l’étage, et lui seul de cet étage', () => {
    const nue = villeDe([maison('m', [10, 10, 26, 20], [0])]), pos = en(16, 15), [de, a] = [en(14, 15, 1), en(18, 15, 1)];
    const meublee = { ...nue, entities: [...nue.entities, { id: 'table', kind: 'prop' as const, label: 'Table', pos: { x: pos.x, y: pos.y }, z: 1, decor: { id: 'table' } }] };
    const [vide, plein] = [nue, meublee].map((s) => espace(s).pour(HOMME_M)), dessus = en(16, 15, 1);
    expect([vide.tient(dessus), plein.tient(dessus), plein.tient(en(16, 15))]).toEqual([true, false, true]);
    expect(vide.cheminsDepuis(de).cout(a)).toBeCloseTo(4, 6);
    expect(plein.cheminsDepuis(de).cout(a)).toBeGreaterThan(4.05);
  });

  it('refuse la porte trop étroite au corps large', () => {
    const e = espace(villeDe([maison('m', [10, 10, 22, 20], [0])]));
    expect([HOMME_M, 0.8].map((r) => e.pour(r).cheminsDepuis(en(16, 6)).cout(en(16, 13)))).toEqual([7, null]);
    expect(e.pour(0.8).trajet(en(16, 13), en(16, 13))).toEqual(en(16, 13));
  });

  it('rend sa portée : chaque point dans le budget, le but au même coût que seul', () => {
    const m = espace(villeDe([maison('ouest', [10, 10, 20, 14]), maison('est', [22, 10, 32, 14])])).pour(HOMME_M);
    const depart = en(21, 7), court = m.cheminsDepuis(depart, { budget: 20 }), portee = court.portee();
    expect(portee.length).toBeGreaterThan(4);
    for (const { p, cout } of portee) {
      expect(cout).toBeLessThanOrEqual(20);
      expect(court.cout(p)).toBeCloseTo(cout, 6);
      expect(m.cheminsDepuis(depart).cout(p)).toBeCloseTo(cout, 1);
    }
    expect(court.cout(en(21, 17))).toBeCloseTo(10, 6);
    expect(court.cout(en(21, 30))).toBeNull();
  });

  it('cherche par à-coups', () => {
    const recherche = espace(villeDe([maison('ouest', [10, 10, 20, 14])])).pour(HOMME_M).cheminsDepuis(en(15, 7)).chercher(en(15, 17));
    expect(recherche.next()).toEqual({ done: false, value: undefined });
  });
});

describe('les tours à vis', () => {
  /** Une tour de trois étages de 3,4 m, sa porte au sud. */
  const tour = (id: string, contour: number[], plus: object = {}): Emprise => {
    const e = maison(id, contour, [2]);
    return { ...e, batisseur: { ...e.batisseur!, floors: 3, story: 3.4, h: 10.2, ...plus } as Emprise['batisseur'] };
  };
  const enceinte = villeDe([tour('ouest', [10, 10, 17, 17], { courtines: [{ vers: 'est' }] }), tour('est', [35, 10, 42, 17])]);
  const rue = en(13.5, 20), tablier = en(26, 13.5, 2);
  /** De palier à palier, vis de rayon 1,12 : foulée à 0,683, arc au sol de 3,254, deux quarts de palier de 0,519 + 0,857. */
  const VIS_M = 6.006;

  it('monte de la rue à la ronde par la vis, et redescend par la tour voisine', () => {
    const e = espace(enceinte, (id) => id.includes('ouest')), chemins = e.pour(HOMME_M).cheminsDepuis(rue), points = chemins.vers(tablier)!;
    // Au relevé : le palier, puis l'ouest de la vis, et le jambage de la baie.
    const pied = [[13.5, 20], [13.489, 16.104]], ronde = [[13.489, 16.104], [13.43, 15.51], [13.628, 14.77], [14.17, 14.228], [16.38, 13.45], [26, 13.5]];
    const long = (l: number[][]) => l.slice(1).reduce((s, [x, y], i) => s + Math.hypot(x - l[i][0], y - l[i][1]), 0);
    expect(chemins.cout(tablier)).toBeCloseTo(long(pied) + 2 * VIS_M + long(ronde), 1);
    expect(points.map((p) => p.z)).toEqual([0, 0, 1, 2, 2, 2, 2, 2, 2]);
    expect(e.coteDe(tablier)).toBe(6.8);
    expect(e.pieceA(tablier)).toEqual({ batiment: 'ouest', niveau: 2, piece: undefined });
    expect(chemins.vers(en(38.5, 13))!.map((p) => p.z)).toEqual(expect.arrayContaining([0, 1, 2]));
    expect(espace(enceinte, () => false).pour(HOMME_M).cheminsDepuis(rue).vers(tablier)).toBeNull();
    const fermee = villeDe([tour('ouest', [10, 10, 17, 17], { courtines: [{ vers: 'est', sansRonde: true }] }), tour('est', [35, 10, 42, 17])]);
    expect(espace(fermee, () => true).pour(HOMME_M).cheminsDepuis(rue).vers(tablier), 'une courtine sans ronde').toBeNull();
  });

  it('arrête le corps au parapet de la ronde et aux murs de la tour', () => {
    const m = espace(enceinte).pour(HOMME_M);
    expect([12.4, 12.1].map((y) => m.trajet(tablier, en(26, y))?.z ?? null)).toEqual([2, null]);
    expect([11, 9].map((y) => m.trajet(en(12, 12, 1), en(12, y))?.z ?? null)).toEqual([1, null]);
  });

  it('ne pose aucun arrêt sur la vis, et repart d’un palier sans détour', () => {
    const m = espace(enceinte).pour(HOMME_M), portee = m.cheminsDepuis(rue, { budget: 22 }).portee();
    expect([...new Set(portee.map(({ p }) => p.z))].sort()).toEqual([0, 1, 2]);
    const paliers = portee.filter(({ p }) => Math.hypot(p.x * M - 13.489, p.y * M - 16.104) < 0.01).sort((a, b) => a.cout - b.cout);
    expect(paliers.map(({ p }) => p.z)).toEqual([0, 1, 2]);
    expect(m.cheminsDepuis(paliers[1].p).cout(paliers[2].p)).toBeCloseTo(VIS_M, 2);
  });

  it('refuse la vis au corps plus large qu’elle', () => {
    const [homme, geant] = [HOMME_M, 0.8].map((r) => espace(enceinte).pour(r)), dessous = en(12.5, 12.5, 1);
    expect([tablier, dessous].map((p) => geant.trajet(p, p))).toEqual([tablier, dessous]);
    expect([homme, geant].map((m) => m.cheminsDepuis(tablier).vers(dessous) !== null)).toEqual([true, false]);
  });

  it('gravit une vis extérieure la porte close, au corps qu’elle porte', () => {
    const coins = [[-4, -4], [4, -4], [4, 4], [-4, 4]].map(([u, v]) => ({ u, v, t: 0 }));
    const toit = { pans: coins.map((c, i) => ({ sommets: [c, coins[(i + 1) % 4], { u: 0, v: 0, t: 1 }] })) };
    const beffroi = (largeurM: number) => espace(villeDe([tour('beffroi', [16, 16, 24, 24],
      { genre: 'roc', toit, visExterieure: { rapportSommet: 0.9, cote: 0, niveau: 2, departDeg: 0, toursComplets: 0, largeurM } })]), () => false);
    const pied = en(24.8, 19.3), rue = en(27, 17), salle = en(20, 17.6, 2);
    // Trois quarts de tour à 0,8 m d'un fût de 8 m, mesurés au sol.
    expect(beffroi(1.6).pour(HOMME_M).cheminsDepuis(pied).cout(salle)).toBeCloseTo(29.38, 1);
    expect([1.6, 1.5].map((l) => beffroi(l).pour(0.8).cheminsDepuis(rue).cout(salle) !== null)).toEqual([true, false]);
  });
});

describe('le sol', () => {
  it('s’arrête au rayon du corps de la rive', () => {
    // La rive nord est à 22 m au droit de x = 30.
    const e = espace(villeDe([], [{ x: 0, nord: 20, sud: 30 }, { x: 60, nord: 24, sud: 34 }]));
    const jusqua = (rayon: number, y: number) => e.pour(rayon).trajet(en(30, 15), en(30, y))?.z ?? null;
    expect([21.6, 21.7].map((y) => jusqua(HOMME_M, y))).toEqual([0, null]);
    expect([21.1, 21.3].map((y) => jusqua(0.8, y))).toEqual([0, null]);
    expect(e.pour(HOMME_M).trajet(en(30, 15), en(30, 40))).toBeNull();
  });

  /** Des points le long de chaque volée du bâtiment `id`, leur cote, et ses planchers. */
  const reikland = monter(scenarioDeVille(lireVille(batimentsDuReikland, cat), 'exemplaires')), sonE = espace(reikland);
  const auLongDe = (id: string) => sonE.bati.plans.find((p) => p.id === id)!.volees.flatMap((v) => v.troncons.filter((t) => t.marches).flatMap((t) => [0.1, 0.3, 0.5, 0.7, 0.9].map((k) => (
    { volee: v.passage, p: en(t.a.x + (t.b.x - t.a.x) * k, t.a.y + (t.b.y - t.a.y) * k), h: t.bas + (t.haut - t.bas) * k }))));

  it('rend la cote de l’étage, et l’étage de la cote, sur une volée et dans une cave', () => {
    const points = auLongDe('maison-d-harzert');
    expect(new Set(points.map(({ volee }) => volee)).size).toBe(4);
    for (const { volee, p, h } of points) {
      const pose = sonE.pointA(p, h), z = pose.z!;
      expect(sonE.coteDe(pose)).toBeCloseTo(h, 6);
      expect(Number.isInteger(z)).toBe(false);
      if (volee.endsWith('trappe-de-cave')) expect(Math.floor(z)).toBe(-1);
    }
    const cave = en(23, 35, -1);
    expect(sonE.coteDe(cave)).toBe(-2.4);
    expect(sonE.pointA(cave, -2.4)).toEqual(cave);
    expect(sonE.pieceA(cave)).toEqual({ batiment: 'maison-d-harzert', niveau: -1, piece: 'cave' });
  });

  it('ne donne à aucun point de volée l’étage d’un plancher', () => {
    const points = auLongDe('entrepot-oldenhaller');
    expect(points.length).toBeGreaterThan(0);
    for (const { p, h } of points) {
      expect(Number.isInteger(sonE.pointA(p, h).z)).toBe(false);
      expect(sonE.pointA(p, h).z).not.toBe(sonE.pointA(p, h + 0.2).z);
    }
    expect(sonE.coteDe(en(42, 38, 1))).toBe(4.5);
  });

  it('rend le plancher sous un lustre, si haut qu’il pende', () => {
    const p = en(42, 38);
    expect([1, 4.4, 4.6, 8].map((h) => sonE.solSous(p, h))).toEqual([0, 0, 4.5, 4.5]);
  });
});

describe('un pont de pierre', () => {
  // Un pont droit au sud, de 10 à 175 m, sur un fleuve de 60 à 125 m.
  const pont = { id: 'pont', passerelle: [{ x: 60, z: 10 }, { x: 60, z: 175 }], largeurM: 15.4, hauteurM: 15.8, pont: true as const };
  const scene = { ...villeDe([maison('dessous', [55, 52, 65, 56], [])]), fleuve: [{ x: -200, nord: 60, sud: 125 }, { x: 300, nord: 60, sud: 125 }], pontons: [pont] };
  const { coteDe, pointA } = espace(scene), marche = espace(scene).pour(HOMME_M);

  it('se franchit d’une rive à l’autre, par-dessus la maison qu’il couvre', () => {
    expect(marche.cheminsDepuis(en(60, 6)).cout(en(60, 179))).toBeCloseTo(173, 6);
    expect(coteDe(en(60, 92))).toBeCloseTo(15.8, 6);
    // Sans pont, par le bout du fleuve.
    expect(espace({ ...scene, pontons: [] }).pour(HOMME_M).cheminsDepuis(en(60, 6)).cout(en(60, 179))).toBeGreaterThan(500);
  });

  it('laisse passer sous sa petite arche, sans monter ; ses parapets et sa culée arrêtent', () => {
    const [ouest, est] = [en(50, 37.4), en(70, 37.4)];
    expect([marche.trajet(ouest, est)?.z, marche.cheminsDepuis(ouest).cout(est)]).toEqual([0, 20]);
    const dessus = en(60, 37.4, 1), cote = coteDe(dessus)!;
    expect(cote).toBeGreaterThan(4);
    expect([coteDe(en(60, 37.4)), pointA(en(60, 37.4), cote)]).toEqual([0, dessus]);
    const bord = marche.glisser(dessus, est).p;
    expect(M * bord.x).toBeLessThan(60 + 7.7 - HOMME_M);
    expect(coteDe(bord)).toBeCloseTo(cote, 6);
    expect(marche.trajet(en(50, 18), en(70, 18))).toBeNull();
  });

  it('porte aussi le corps qui grimpe, par-dessus ce qui est posé sous son arche, et non le vide à côté', () => {
    const meublee = { ...scene, entities: [...scene.entities, { id: 'table', kind: 'prop' as const, label: 'Table', pos: { x: 30, y: 19 }, z: 0, decor: { id: 'table' } }] };
    const grimpeur = espace(meublee).pour(HOMME_M, undefined, { climb: true, climbFullSpeed: true }), dessus = en(60, 34, 1);
    expect(grimpeur.trajet(en(55, 38), en(65, 38)), 'la table arrête au sol').toBeNull();
    expect(grimpeur.trajet(dessus, en(60, 42))?.z).toBe(1);
    expect(grimpeur.trajet(dessus, en(75, 34))).toBeNull();
  });
});

it('lit le bâti déposé au lieu de le calculer', () => {
  const scene = villeDe([maison('m', [10, 10, 22, 20], [0])]), depose = { ...batiDeLaScene(villeDe([]), cat) };
  deposerLeBati(scene, cat, depose);
  expect(espaceDeLaScene(scene, cat, { portesOuvertes: new Set() }).bati).toBe(depose);
});
