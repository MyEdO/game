import { describe, expect, it } from 'vitest';
import type { Batiment } from '../../../data/schemas/grammaire/batiment';
import { aireOrientee } from '../../../geometry/contour';
import { atelierDeBati } from '../bati/atelier';
import { battantsOuverts } from '../bati/charniere';
import { appareillerLaCave, revetirLaCave } from './appareilDeCave';
import { arretsDeLAscenseur } from './ascenseur';
import { batirLeDedans, portesDuDedans } from './batir';
import { espaceLibre, pleinDe } from './espaceLibre';
import { type CorpsDuNiveau, HAUTEUR_DE_TETE_M, passagesDuPlan, planDuBatiment, tronconsDeVolee, type PlanDuBatiment } from './plan';
import { atteindre, parcoursGarde, signalementsDuBatiment } from './verifications';
import { profilDeLaVoute } from './voute';
import { accesAuxPassages, desservir } from './volees';

const rectangle = (x0: number, y0: number, x1: number, y1: number) => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
const releve = (...r: [number, number, number, number]) => rectangle(...r).map(({ x, y }) => ({ x, z: y }));
const niveau = (n: number, emprise = 'maison', contour = rectangle(0, 0, 10, 8)): CorpsDuNiveau => ({ emprise, niveau: n, sol: 3 * n, plafond: 3 * n + 3, contour });
const RUE = { id: 'porte-de-rue', x: 2.5, z: 8, largeur: 1, hauteur: 2.1 };

/** Une boutique et un logis au rez, une chambre à l'étage au bout d'une volée partie du logis. */
const MAISON: Batiment = {
  id: 'essai', emprises: ['maison'],
  locaux: [{ id: 'commerce', label: 'Commerce' }, { id: 'logis', label: 'Logis' }],
  pieces: [
    { id: 'boutique', label: 'Boutique', niveau: 0, contour: releve(0, 0, 5, 8), local: { id: 'commerce' } },
    { id: 'salle', label: 'Salle', niveau: 0, contour: releve(5, 0, 10, 8), local: { id: 'logis' } },
    { id: 'chambre', label: 'Chambre', niveau: 1, contour: releve(0, 0, 10, 8), local: { id: 'logis' } },
  ],
  passages: [
    { type: 'baie', id: 'arriere-boutique', niveau: 0, x: 5, z: 6.5, largeurM: 0.95, hauteurM: 2.05, battant: 'ferme' },
    { type: 'volee', id: 'escalier', niveau: 0, trajet: [{ x: 9.2, z: 6 }, { x: 9.2, z: 1.5 }], largeurM: 0.9 },
  ],
};
const avec = (change: Partial<Batiment>): Batiment => ({ ...MAISON, ...change });
const batir = (b: Batiment, corps = [niveau(0), niveau(1)], seuils = [RUE]) => planDuBatiment(b, corps, seuils);
const au = (plan: PlanDuBatiment, n: number) => plan.planchers.find((c) => c.niveau === n)!;
const aire = (contours: { x: number; y: number }[][]) => contours.reduce((s, c) => s + Math.abs(aireOrientee(c)), 0);

describe('planDuBatiment', () => {
  it('fait du bord commun de deux pièces une cloison, d’une façade à l’autre, percée de sa porte', () => {
    const cloisons = au(batir(MAISON), 0).parois.filter((p) => p.nature === 'cloison');
    expect(cloisons).toHaveLength(1);
    const [{ a, b, bas, haut, baies }] = cloisons;
    expect([a.x, b.x, bas, haut]).toEqual([5, 5, 0, 3]);
    expect([a.y, b.y].sort()[0]).toBeCloseTo(0.25);
    expect([a.y, b.y].sort()[1]).toBeCloseTo(7.75);
    expect(baies).toMatchObject([{ passage: 'essai|arriere-boutique', battant: 'ferme' }]);
    expect(baies[0].fin - baies[0].debut).toBeCloseTo(0.95);
  });

  it('laisse sans mur une limite ouverte, et borde d’un garde-corps celle qui en demande un', () => {
    const limitee = (forme: 'ouverte' | 'gardeCorps') => au(batir(avec({ passages: [], limites: [{ forme, entre: ['boutique', 'salle'] }] })), 0).parois.filter((p) => p.nature !== 'facade');
    expect(limitee('ouverte')).toEqual([]);
    expect(limitee('gardeCorps').map((p) => p.nature)).toEqual(['gardeCorps']);
  });

  it('perce les deux façades de deux emprises qui se touchent', () => {
    const voisines = [niveau(0), niveau(0, 'annexe', rectangle(10, 0, 16, 8))];
    const plan = batir({ id: 'essai', emprises: ['maison', 'annexe'], passages: [{ type: 'baie', id: 'percee', niveau: 0, x: 10, z: 4, largeurM: 1, hauteurM: 2 }] }, voisines, []);
    expect(plan.planchers.map((c) => c.parois.flatMap((p) => p.baies).map((o) => o.passage))).toEqual([['essai|percee'], ['essai|percee']]);
  });

  it('ouvre les deux façades de deux emprises que joint une limite en arcade ou ouverte', () => {
    const voisines = [niveau(0), niveau(0, 'annexe', rectangle(10, 0, 16, 8))];
    const percees = (limite: Partial<NonNullable<Batiment['limites']>[number]> & { forme: 'arcade' | 'ouverte' }) => batir({
      id: 'essai', emprises: ['maison', 'annexe'],
      pieces: [{ id: 'halle', label: 'Halle', niveau: 0, contour: releve(0, 0, 10, 8) }, { id: 'cuves', label: 'Cuves', niveau: 0, contour: releve(10, 0, 16, 8) }],
      limites: [{ entre: ['halle', 'cuves'], ...limite } as NonNullable<Batiment['limites']>[number]],
    }, voisines, []).planchers.map((c) => (['facade', 'cloison'] as const).map((nature) => c.parois.filter((p) => p.nature === nature).flatMap((p) => p.baies).map((o) => [o.passage, o.fin - o.debut > 1.5])));
    const deux = [['travee-0', true], ['travee-1', true]];
    expect(percees({ forme: 'arcade', traveeM: 3, matiere: 'pierreNaine', epaisseurM: 0.4 }), 'son mur habille les deux façades').toEqual([[deux, deux], [deux, []]]);
    expect(percees({ forme: 'ouverte' })).toEqual([[[['travee-0', true]], []], [[['travee-0', true]], []]]);
  });

  it('ouvre le plancher là où la tête du passant le toucherait, et le borde sauf devant l’arrivée', () => {
    const plan = batir(MAISON), etage = au(plan, 1), [{ troncons: [montee] }] = plan.volees;
    const part = 1 - (3 - HAUTEUR_DE_TETE_M) / 3;
    expect(aire(etage.trous)).toBeCloseTo(0.9 * Math.hypot(montee.b.x - montee.a.x, montee.b.y - montee.a.y) * part);
    const gardes = etage.parois.filter((p) => p.nature === 'gardeCorps');
    expect(gardes.length).toBeGreaterThan(0);
    expect(gardes.flatMap((p) => p.baies).map((o) => o.passage)).toEqual(['essai|escalier']);
  });

  it('crève le vide d’une pièce de ruine, ses planches cassées tournées vers le trou, et laisse sa rampe à l’escalier', () => {
    const troue = avec({ pieces: MAISON.pieces!.map((p) => p.id === 'chambre' ? { ...p, vides: [releve(2, 2, 4, 4)] } : p) });
    const bords = (creve?: true) => au(batir(troue, [niveau(0), { ...niveau(1), ...(creve && { creve }) }]), 1).parois.filter((p) => p.nature === 'gardeCorps');
    expect(bords().some((p) => p.creve)).toBe(false);
    const creves = bords(true).filter((p) => p.creve);
    expect(creves.length).toBeGreaterThan(0);
    for (const { a, b, creve } of creves) {
      const x = (a.x + b.x) / 2 + creve!.x * 0.5, y = (a.y + b.y) / 2 + creve!.y * 0.5;
      expect([x > 2 && x < 4, y > 2 && y < 4]).toEqual([true, true]);
    }
    expect(bords(true).filter((p) => p.baies.length).every((p) => !p.creve)).toBe(true);
  });

  describe('un plancher décalé de celui de son étage', () => {
    const decale = (id: string, releveM: number, change: Partial<Batiment> = {}) => avec({ ...change, pieces: (change.pieces ?? MAISON.pieces!).map((p) => p.id === id ? { ...p, releveM } : p) });
    const deuxChambres = MAISON.pieces!.flatMap((p) => p.id === 'chambre' ? [{ ...p, contour: releve(0, 0, 5, 8) }, { ...p, id: 'soupente', contour: releve(5, 0, 10, 8) }] : [p]);

    it('arrête sous lui la cloison du dessous, et fait partir de lui celle de l’étage', () => {
      const plan = batir(decale('chambre', -0.6, { pieces: deuxChambres, passages: [] })), cloison = (n: number) => au(plan, n).parois.find((p) => p.nature === 'cloison')!;
      expect(cloison(0).haut).toBeCloseTo(2.4);
      expect(cloison(1).bas).toBeCloseTo(2.4);
    });

    it('refuse celui qui ne laisse pas passer un homme debout dessous', () => {
      const tente = (releveM: number) => () => batir(decale('chambre', releveM, { pieces: deuxChambres, passages: [] }));
      expect(tente(-1.3)).toThrow('trop basse de plafond');
      expect(tente(-0.6)).not.toThrow();
    });

    it('s’atteint par une volée du même niveau, et pas sans elle', () => {
      const marches = { type: 'volee' as const, id: 'marches', niveau: 0, trajet: [{ x: 6.6, z: 4 }, { x: 5, z: 4 }], largeurM: 0.8 };
      const portes = [{ type: 'baie' as const, id: 'arriere-boutique', niveau: 0, x: 5, z: 4, largeurM: 0.95, hauteurM: 2.05 }];
      const atteintes = (volees: (typeof marches)[]) => {
        const b = decale('boutique', 0.8, { locaux: undefined, pieces: MAISON.pieces!.slice(0, 2).map(({ local: _, ...p }) => p), passages: [...portes, ...volees] }), plan = batir(b, [niveau(0)], [{ ...RUE, x: 7.5 }]);
        return signalementsDuBatiment(b, plan).filter((s) => s.includes('atteint'));
      };
      expect(atteintes([]).join(' ')).toContain('Boutique');
      expect(atteintes([marches]).join(' ')).not.toContain('Boutique');
    });
  });

  it('monte d’un plancher à l’autre par des marches égales, un palier à chaque coude', () => {
    const troncons = tronconsDeVolee([{ x: 0, y: 0 }, { x: 3, y: 0 }, { x: 3, y: 3 }], 1, 0, 3);
    expect(troncons.map((t) => t.marches > 0)).toEqual([true, false, true]);
    expect(troncons.reduce((s, t) => s + t.marches, 0)).toBe(15);
    expect(troncons[2].haut).toBe(3);
    for (let i = 1; i < troncons.length; i++) expect(troncons[i].bas).toBe(troncons[i - 1].haut);
  });

  it('creuse la cave à sa profondeur, entre des murs de pierre', () => {
    const plan = batir(avec({ caveM: 2.4, pieces: [...MAISON.pieces!, { id: 'cave', label: 'Cave', niveau: -1, contour: releve(1, 1, 6, 6) }] }));
    expect(au(plan, -1)).toMatchObject({ sol: -2.4, plafond: 0 });
    expect(au(plan, -1).parois.map((p) => p.matiere)).toEqual(['stone', 'stone', 'stone', 'stone']);
  });

  /** Une cave sous la boutique, d'où un souterrain voûté sort de sous la maison par une porte dérobée. */
  const souterraine = (change: Partial<Batiment> = {}) => avec({
    caveM: 2.6,
    pieces: [...MAISON.pieces!, { id: 'reserve', label: 'Réserve', niveau: -1, contour: releve(1, 1, 6, 6), commune: true },
      { id: 'tunnel', label: 'Souterrain', niveau: -1, contour: releve(6, 2, 20, 4), voute: true, commune: true }],
    passages: [...MAISON.passages!, { type: 'volee', id: 'descente', niveau: -1, trajet: [{ x: 1.8, z: 5.4 }, { x: 1.8, z: 1.8 }], largeurM: 0.8 },
      { type: 'baie', id: 'derobee', niveau: -1, x: 6, z: 3, largeurM: 1, hauteurM: 1.9, battant: 'ferme', derobee: { id: 'reserve' } }],
    ...change,
  });

  it('creuse un souterrain hors de la maison, un seul mur entre deux caves, et le mène à pied sec', () => {
    const plan = batir(souterraine()), caves = plan.planchers.filter((c) => c.niveau < 0);
    expect(caves.map((c) => [c.pieces[0].id, !!c.voute])).toEqual([['reserve', false], ['tunnel', true]]);
    const mitoyens = caves.flatMap((c) => c.parois).filter((p) => p.a.x === 6 && p.b.x === 6 && Math.min(p.a.y, p.b.y) === 2 && Math.max(p.a.y, p.b.y) === 4);
    expect(mitoyens).toHaveLength(1);
    // Aucun mur n'affleure la rue que le souterrain traverse.
    expect(caves.flatMap((c) => c.parois).filter((p) => p.haut > -0.1)).toEqual([]);
    const pas = (ouvertes: readonly string[]) => espaceLibre([plan], { ouverte: (id) => ouvertes.includes(id), dehors: () => 0 }).aller({ x: 5, y: 3 }, { x: 19, y: 3 }, -2.6);
    expect([pas([]), pas(['essai|derobee'])]).toEqual([null, -2.6]);
    expect(signalementsDuBatiment(souterraine(), plan).filter((s) => s.includes('tunnel') || s.includes('reserve'))).toEqual([]);
  });

  it('creuse une fosse à ciel ouvert, gardée au ras de la rue sauf où sa volée y monte', () => {
    const plan = batir(avec({ caveM: 2.6, pieces: [...MAISON.pieces!, { id: 'cale', label: 'Cale sèche', niveau: -1, contour: releve(12, 1, 24, 6), dehors: true }],
      passages: [...MAISON.passages!, { type: 'volee', id: 'rampe', niveau: -1, trajet: [{ x: 17, z: 3 }, { x: 12, z: 3 }], largeurM: 1.2 }] }));
    const cale = plan.planchers.find((c) => c.pieces[0]?.id === 'cale')!, gardes = cale.parois.filter((p) => p.nature === 'gardeCorps');
    expect([cale.sol, cale.aCiel, gardes.length, new Set(gardes.map((p) => p.bas))]).toEqual([-2.6, true, 4, new Set([0])]);
    expect(plan.volees.find((v) => v.passage === 'essai|rampe')!.haut).toBe(0);
    const { aller } = espaceLibre([plan], { ouverte: () => true, dehors: (p) => (p.x > 12 && p.x < 24 && p.y > 1 && p.y < 6 ? null : 0) });
    expect(aller({ x: 11, y: 3 }, { x: 22, y: 3 }, 0), 'par la volée').toBeCloseTo(-2.6);
    expect(aller({ x: 20, y: 0 }, { x: 20, y: 3 }, 0), 'par-dessus le bord').toBeNull();
    expect(atteindre(plan).pieces.has('cale'), 'de la rue').toBe(true);
    const points = (() => { const a = atelierDeBati(); batirLeDedans(a, plan, 'maison'); return a.pieces.flatMap((p) => p.faces).flatMap((f) => f.pts); })();
    expect(points.filter(([x, y, z]) => x > 13 && x < 23 && z > 4.2 && z < 5.5 && y > -2.3), 'rien ne la couvre').toEqual([]);
  });

  it('dresse des moellons au pied d’une voûte, percés aux portes, et des arcs dans les seuls couloirs', () => {
    const dresser = (largeur: number) => {
      const plan = batir(souterraine({ pieces: [...souterraine().pieces!.slice(0, -1), { id: 'tunnel', label: 'Souterrain', niveau: -1, contour: releve(6, 2, 20, 2 + largeur), voute: true }] }));
      const cave = plan.planchers.find((c) => c.voute)!, parois = plan.planchers.filter((c) => c.niveau < 0).flatMap((c) => c.parois), profil = profilDeLaVoute(cave, parois), a = atelierDeBati();
      appareillerLaCave(a, cave, parois, profil, [], 0xb9afa1);
      const points = a.pieces.flatMap((p) => p.faces).flatMap((f) => f.pts);
      return { profil, points: points.filter(([, y]) => y < profil.naissance), berceau: points.filter(([, y]) => y > profil.naissance + 0.05) };
    };
    const couloir = dresser(2), salle = dresser(6), porte = couloir.points.filter(([x]) => x < 6 + couloir.profil.nu + 0.09);
    expect(porte.length).toBeGreaterThan(0);
    expect(porte.filter(([, y, z]) => y < -0.75 && Math.abs(z - 3) < 0.45), 'la porte dérobée reste ouverte').toEqual([]);
    const auLarge = ({ profil, points }: typeof couloir) => points.filter(([x, , z]) => x > 7 && x < 19 && z > 2 + profil.nu + 0.08 && z < 3).length;
    expect(auLarge(couloir)).toBeGreaterThan(0);
    expect(auLarge(salle)).toBe(0);
    for (const { profil, berceau } of [couloir, salle]) {
      const auMilieu = profil.nu + (profil.portee - profil.nu) / 2, joue = berceau.filter(([x, , z]) => x > 11 && x < 15 && z - 2 > auMilieu && z - 2 < profil.portee), sousLaVoute = joue.map(([, y, z]) => profil.cote(z - 2) - y);
      expect(Math.max(...sousLaVoute), 'une pierre descend au plus d’un claveau sous sa voûte').toBeLessThan(0.2);
      expect(Math.max(...joue.map(([, , z]) => z - 2)), 'les moellons montent jusqu’à la clé').toBeGreaterThan(profil.portee - 0.1);
    }
  });

  it('revêt de moellons les murs de pierre d’une cave plate, et laisse ses cloisons', () => {
    const plan = batir(souterraine()), cave = plan.planchers.find((c) => c.niveau < 0 && !c.voute)!, parois = plan.planchers.filter((c) => c.niveau < 0).flatMap((c) => c.parois);
    const poses = (murs: typeof parois) => { const a = atelierDeBati(); revetirLaCave(a, cave, murs, -0.14, 0xb9afa1); return a.pieces.flatMap((p) => p.faces).flatMap((f) => f.pts); };
    const points = poses(parois);
    expect(points.length).toBeGreaterThan(0);
    expect(Math.max(...points.map(([, y]) => y))).toBeLessThan(-0.14);
    expect(poses(parois.map((p) => ({ ...p, matiere: 'mortar' as const })))).toEqual([]);
  });

  it('fait une cloison de planches de vraies planches, une image chacune à son échelle, et une de torchis d’un seul pan', () => {
    const faces = (matiere: NonNullable<Batiment['cloison']>['matiere']) => {
      const a = atelierDeBati(), plan = batir(avec({ cloison: { matiere, epaisseurM: 0.12 }, passages: [] }));
      batirLeDedans(a, plan, 'maison');
      return a.pieces.flatMap((p) => p.faces.filter((f) => f.mat === (matiere === 'worn' ? 'worn' : 'torchis') && f.pts.every(([x]) => Math.abs(x - 5) < 0.07)));
    };
    const planches = faces('worn'), teintes = new Set(planches.map((f) => f.hex));
    expect(planches.length).toBeGreaterThan(4 * faces('mortar').length);
    expect(teintes.size).toBeGreaterThan(10);
  });

  it('bande un arc sur la baie sans vantail d’un mur de pierre, et sur elle seule', () => {
    const [baie] = MAISON.passages!, sousLeLinteau = (matiere: NonNullable<Batiment['cloison']>['matiere'], battant?: 'ferme') => {
      const a = atelierDeBati(), { battant: _, ...libre } = baie as Extract<typeof baie, { type: 'baie' }>;
      batirLeDedans(a, batir(avec({ cloison: { matiere, epaisseurM: 0.3 }, passages: [{ ...libre, z: 4, largeurM: 2, hauteurM: 2.6, ...(battant && { battant }) }] })), 'maison');
      return a.pieces.flatMap((p) => p.faces.filter((f) => f.mat === 'ashlar')).flatMap((f) => f.pts).filter(([, y, z]) => Math.abs(z - 4) < 0.9 && y > 0.3 && y < 2.55);
    };
    const arc = sousLeLinteau('pierreNaine');
    expect(arc.length).toBeGreaterThan(0);
    expect(Math.min(...arc.map(([, y]) => y))).toBeGreaterThan(HAUTEUR_DE_TETE_M);
    expect(Math.min(...arc.map(([, , z]) => Math.abs(z - 4))), 'la clé est au linteau').toBeGreaterThan(0.2);
    expect([sousLeLinteau('pierreNaine', 'ferme'), sousLeLinteau('mortar')]).toEqual([[], []]);
  });

  it('ouvre deux pièces l’une sur l’autre par une arcade sur ses piliers, qu’un corps traverse sans passage nommé', () => {
    const plan = (traveeM: number) => batir(avec({ passages: [], limites: [{ forme: 'arcade', entre: ['boutique', 'salle'], traveeM, matiere: 'pierreNaine', epaisseurM: 0.4 }] }));
    const [mur] = au(plan(2), 0).parois.filter((p) => p.nature === 'cloison'), l = Math.hypot(mur.b.x - mur.a.x, mur.b.y - mur.a.y);
    expect(mur.baies.length).toBeGreaterThan(1);
    mur.baies.forEach((o, i) => expect(o.debut - (mur.baies[i - 1]?.fin ?? 0), 'un pilier').toBeCloseTo(0.4));
    expect(l - mur.baies[mur.baies.length - 1].fin).toBeCloseTo(0.4);
    expect(passagesDuPlan(plan(2), 0.3).filter((p) => p.baie?.paroi === 'cloison')).toEqual([]);
    expect(pleinDe(mur, 0, () => false)).toHaveLength(mur.baies.length + 1);
    const a = atelierDeBati();
    batirLeDedans(a, plan(2), 'maison');
    expect(a.pieces.flatMap((p) => p.faces.filter((f) => f.mat === 'ashlar')).length).toBeGreaterThan(0);
  });

  it('fait atteindre par sa cave une maison sans porte de rue, si un passage en sort', () => {
    const sortie = { type: 'baie', id: 'sortie', niveau: -1, x: 20, z: 3, largeurM: 1, hauteurM: 1.9 } as const;
    const atteintes = (...plus: NonNullable<Batiment['passages']>) => [...atteindre(batir(souterraine({ passages: [...souterraine().passages!, ...plus] }), undefined, [])).pieces].sort();
    expect(atteintes()).toEqual([]);
    expect(atteintes(sortie)).toEqual(['boutique', 'chambre', 'reserve', 'salle', 'tunnel']);
  });

  it('ouvre la porte dérobée hors de la pièce qu’elle trompe, et refuse celle qui n’y donne pas', () => {
    const porte = portesDuDedans(batir(souterraine()), 'maison').find((p) => p.id === 'essai|derobee')!;
    expect(porte.nx, 'sa bibliothèque regarde la réserve').toBeCloseTo(-1);
    expect(porte.vantail!.length).toBeGreaterThan(0);
    const [descente, derobee] = souterraine().passages!.slice(-2);
    expect(() => batir(souterraine({ passages: [descente, { ...derobee, derobee: { id: 'salle' } } as typeof derobee] }))).toThrow(/se dérobe à la pièce « salle »/);
  });

  it('bande une voûte au-dessus des portes, de la naissance au mur à la clé au milieu', () => {
    const plan = batir(souterraine()), tunnel = plan.planchers.find((c) => c.voute)!;
    const { nu, portee, naissance, cle, cote } = profilDeLaVoute(tunnel, plan.planchers.filter((c) => c.niveau < 0).flatMap((c) => c.parois));
    expect([nu, portee]).toEqual([0.2, expect.closeTo(1, 1)]);
    expect(naissance).toBeGreaterThan(tunnel.sol + 1.9);
    expect(cle).toBeLessThan(tunnel.plafond);
    expect([cote(0), cote(portee)]).toEqual([naissance, expect.closeTo(cle, 5)]);
    expect(cote(0.4)).toBeLessThan(cote(0.7));
  });

  it.each<[string, Partial<Batiment>, RegExp]>([
    ['une cave sans profondeur', { pieces: [{ id: 'cave', label: 'Cave', niveau: -1, contour: releve(1, 1, 6, 6) }], passages: [], locaux: [] }, /profondeur manque/],
    ['une pièce hors des emprises', { pieces: [{ id: 'grange', label: 'Grange', niveau: 0, contour: releve(20, 0, 25, 5) }], passages: [], locaux: [] }, /hors de ses emprises/],
    ['une porte loin de tout mur', { passages: [{ type: 'baie', id: 'perdue', niveau: 0, x: 2, z: 4, largeurM: 0.9, hauteurM: 2, battant: 'ferme' }] }, /sur aucun mur/],
    ['une porte plus large que son mur', { passages: [{ type: 'baie', id: 'large', niveau: 0, x: 5, z: 0.4, largeurM: 1.4, hauteurM: 2, battant: 'ferme' }] }, /déborde/],
    ['une porte de façade au rez', { passages: [{ type: 'baie', id: 'rue', niveau: 0, x: 5, z: 8, largeurM: 0.9, hauteurM: 2, battant: 'ferme' }], pieces: [], locaux: [] }, /se pose sur l’emprise/],
    ['un escalier sans plancher au-dessus', { passages: [{ type: 'volee', id: 'vain', niveau: 1, trajet: [{ x: 2, z: 2 }, { x: 6, z: 2 }], largeurM: 0.9 }] }, /sous aucun plancher/],
  ])('refuse %s', (_, change, faute) => {
    expect(() => batir(avec(change))).toThrow(faute);
  });
});

describe('espaceLibre', () => {
  const plan = batir(MAISON);
  const espace = (ouvertes: readonly string[]) => espaceLibre([plan], { ouverte: (id) => ouvertes.includes(id), dehors: () => 0 });
  const toutes = espace(['porte-de-rue', 'essai|arriere-boutique']);

  it('passe une porte ouverte, et s’arrête à une porte fermée', () => {
    const [rue, boutique] = [{ x: 2.5, y: 9.5 }, { x: 2.5, y: 6.5 }];
    expect(toutes.aller(rue, boutique, 0)).toBe(0);
    expect(espace([]).aller(rue, boutique, 0)).toBeNull();
    expect(toutes.aller(boutique, { x: 7, y: 6.5 }, 0)).toBe(0);
  });

  it('s’arrête à une cloison', () => {
    expect(toutes.aller({ x: 4, y: 3 }, { x: 6, y: 3 }, 0)).toBeNull();
  });

  it('monte et redescend la volée sans quitter le sol', () => {
    const [pied, tete] = [{ x: 9.2, y: 6.6 }, { x: 9.2, y: 1 }];
    expect(toutes.aller(pied, tete, 0)).toBe(3);
    expect(toutes.aller(tete, pied, 3)).toBe(0);
    expect(toutes.pieceA(tete, 3)).toEqual({ batiment: 'essai', niveau: 1, piece: 'chambre' });
  });

  it('garde sur la volée un marcheur qui pousse contre son mur, et l’arrête ailleurs', () => {
    let ici = { p: { x: 9.2, y: 6.2 }, y: 0 };
    for (let i = 0; i < 80; i++) ici = toutes.avancer(ici.p, { x: ici.p.x + 0.05, y: ici.p.y - 0.1 }, ici.y) ?? ici;
    expect([ici.y, ici.p.y < 1.5]).toEqual([3, true]);
    expect(toutes.avancer({ x: 4.5, y: 3 }, { x: 4.6, y: 3 }, 0)).toBeNull();
  });

  it('décolle du garde-corps d’en haut le marcheur qui y pousse, et le mène à l’étage', () => {
    let ici = { p: { x: 9.05, y: 3.6 }, y: toutes.sol({ x: 9.05, y: 3.6 }, 1.5)! };
    for (let i = 0; i < 80; i++) ici = toutes.avancer(ici.p, { x: ici.p.x - 0.03, y: ici.p.y - 0.1 }, ici.y) ?? ici;
    expect([ici.y, ici.p.y < 1.5]).toEqual([3, true]);
  });

  it('ne tombe pas dans la trémie, et n’entre pas dans la volée par le côté', () => {
    expect(toutes.aller({ x: 7, y: 3 }, { x: 9.2, y: 3 }, 3)).toBeNull();
    expect(toutes.aller({ x: 7, y: 4.5 }, { x: 9.2, y: 4.5 }, 0)).toBeNull();
  });
});

describe('signalementsDuBatiment', () => {
  const dits = (b: Batiment) => signalementsDuBatiment(b, batir(b));

  it('dit le logis qu’on n’atteint qu’à travers le commerce', () => {
    expect(dits(MAISON)).toEqual([expect.stringMatching(/« Logis » ne s’atteint qu’en traversant celui d’un autre : « Salle » \(salle\), « Chambre » \(chambre\)/)]);
  });

  it('se tait quand chaque logis a son chemin', () => {
    const b = avec({ locaux: undefined, pieces: MAISON.pieces!.map(({ local: _, ...p }) => p) });
    expect(dits(b)).toEqual([]);
    expect([...atteindre(batir(b)).pieces].sort()).toEqual(['boutique', 'chambre', 'salle']);
  });

  it('dit la porte qu’un meuble gêne, même si la pièce s’atteint d’ailleurs, et se tait quand il s’écarte', () => {
    const b = avec({ locaux: undefined, pieces: MAISON.pieces!.map(({ local: _, ...p }) => p) });
    const plan = batir(b, undefined, [RUE, { id: 'porte-du-logis', x: 7.5, z: 8, largeur: 1, hauteur: 2.1 }]);
    const armoire = (x: number) => [{ bas: 0, haut: 2, contour: rectangle(x, 5, x + 0.6, 7.8), nom: 'Armoire' }];
    expect(signalementsDuBatiment(b, plan, armoire(4.2))).toEqual(['Le passage « essai|arriere-boutique » est gêné, côté « Boutique », par : Armoire.']);
    expect(signalementsDuBatiment(b, plan, armoire(0.3))).toEqual([]);
  });

  it('dit la porte qui n’ouvre qu’un recoin d’une pièce coupée en deux, même si chaque part s’atteint', () => {
    const b = avec({ locaux: undefined, pieces: MAISON.pieces!.map(({ local: _, ...p }) => p) });
    const plan = batir(b, undefined, [RUE, { id: 'porte-du-logis', x: 7.5, z: 8, largeur: 1, hauteur: 2.1 }]);
    const barriere = (fin: number) => [{ bas: 0, haut: 2, contour: rectangle(0, 5, fin, 5.4) }];
    expect(signalementsDuBatiment(b, plan, barriere(5))).toEqual([
      expect.stringMatching(/« porte-de-rue » n’ouvre qu’un recoin de la pièce « Boutique »/),
      expect.stringMatching(/« essai\|arriere-boutique » n’ouvre qu’un recoin de la pièce « Boutique »/),
    ]);
    expect(signalementsDuBatiment(b, plan, barriere(3.8))).toEqual([]);
  });

  it('dit l’escalier dont le pied bute sur un mur, et se tait s’il se prend de côté', () => {
    const [boutique, salle, chambre] = MAISON.pieces!.map(({ local: _, ...p }) => p), volee = { type: 'volee' as const, id: 'escalier', niveau: 0, trajet: [{ x: 9.2, z: 7.6 }, { x: 9.2, z: 3 }], largeurM: 0.9 };
    const cage = [{ ...salle, contour: releve(5, 0, 8.6, 8) }, { id: 'cage', label: 'Cage', niveau: 0, contour: releve(8.6, 0, 10, 8) }], porte = { type: 'baie' as const, id: 'porte-de-la-cage', niveau: 0, x: 8.6, z: 1, largeurM: 0.9, hauteurM: 2 };
    expect(dits(avec({ locaux: undefined, pieces: [boutique, ...cage, chambre], passages: [MAISON.passages![0], porte, volee] }))).toEqual([expect.stringMatching(/« Chambre » \(chambre\)/), expect.stringMatching(/L’escalier « essai\|escalier »/)]);
    expect(dits(avec({ locaux: undefined, pieces: [boutique, salle, chambre], passages: [MAISON.passages![0], volee] }))).toEqual([]);
  });

  it('dit l’escalier dont la dernière marche bute sur un mur, même si un autre mène à l’étage, et se tait quand on en sort de côté', () => {
    const volee = (id: string, x: number, tete: number) => ({ type: 'volee' as const, id, niveau: 0, trajet: [{ x, z: 5.6 }, { x, z: tete }], largeurM: 0.9 });
    const chambre = { id: 'chambre', label: 'Chambre', niveau: 1, contour: releve(0, 0, 8.7, 8) };
    const b = (tete: number) => avec({ locaux: undefined, pieces: [...MAISON.pieces!.slice(0, 2).map(({ local: _, ...p }) => p), chambre], passages: [
      MAISON.passages![0], volee('escalier', 9.3, tete), volee('service', 1, 1.5),
    ] });
    expect(dits(b(0.4))[0]).toBe('On ne quitte pas la dernière marche de l’escalier « essai|escalier » : un mur la serre.');
    expect(dits(b(1.5)).filter((d) => d.includes('marche'))).toEqual([]);
  });

  it('porte la volée de pierre d’un massif plein jusqu’à son pied, qu’un corps contourne, et voûte celles d’une cage', () => {
    const volee = (niveau: number) => ({ type: 'volee' as const, id: `escalier-${niveau}`, niveau, trajet: [{ x: 9.2, z: 6 }, { x: 9.2, z: 1.5 }], largeurM: 0.9, pierre: true as const });
    const plan = batir(avec({ locaux: undefined, pieces: MAISON.pieces!.map(({ local: _, ...p }) => p), passages: [MAISON.passages![0], volee(0), volee(1)] }), [niveau(0), niveau(1), niveau(2)]);
    expect(plan.volees.map((v) => v.troncons.map((t) => t.massif))).toEqual([[undefined], [undefined]]);
    const seule = (pierre?: true) => batir(avec({ locaux: undefined, pieces: MAISON.pieces!.map(({ local: _, ...p }) => p), passages: [MAISON.passages![0], { ...volee(0), pierre }] }));
    expect(seule(true).volees[0].troncons.map((t) => t.massif)).toEqual([0]);
    const sousLaTete = (p: PlanDuBatiment) => espaceLibre([p], { ouverte: () => true }).sol({ x: 9.2, y: 1.8 }, 0);
    expect([sousLaTete(seule()), sousLaTete(seule(true))]).toEqual([0, null]);
  });

  it('dit la porte devant laquelle une échelle est posée, et se tait quand l’échelle s’écarte', () => {
    const dits = (z: number) => {
      const b = avec({ locaux: undefined, pieces: MAISON.pieces!.map(({ local: _, ...p }) => p), passages: [MAISON.passages![0], { type: 'volee', id: 'echelle', niveau: 0, trajet: [{ x: 5.7, z }, { x: 5.7, z: z - 1.2 }], largeurM: 0.75, trappe: true }] });
      return signalementsDuBatiment(b, batir(b, undefined, [RUE, { id: 'porte-du-logis', x: 7.5, z: 8, largeur: 1, hauteur: 2.1 }]));
    };
    expect(dits(6.8)).toEqual(['L’escalier ou l’échelle « essai|echelle » gêne le passage « essai|arriere-boutique » : écartez l’un de l’autre.']);
    expect(dits(4)).toEqual([]);
  });

  it('dit le niveau sans pièce, sauf un comble et un étage encore en chantier', () => {
    const b: Batiment = { id: 'essai', emprises: ['maison'], pieces: [{ id: 'salle', label: 'Salle', niveau: 0, contour: releve(0, 0, 10, 8) }] };
    const corps = (comble: boolean) => [niveau(0), { ...niveau(1), ...(comble && { comble: true as const }) }];
    expect(signalementsDuBatiment(b, batir(b, corps(false)))).toEqual(['Le niveau 1 de l’emprise « maison » n’a aucune pièce.']);
    expect(signalementsDuBatiment(b, batir(b, corps(true)))).toEqual([]);
    expect(signalementsDuBatiment({ ...b, chantier: true }, batir(b, corps(false)))).toEqual([]);
  });

  it('dit les pièces sans accès, le local vide et le sol sans pièce', () => {
    const b = avec({ passages: [], locaux: [{ id: 'commerce', label: 'Commerce' }, { id: 'logis', label: 'Logis' }, { id: 'vide', label: 'Vide' }],
      pieces: MAISON.pieces!.map((p) => p.id === 'chambre' ? { ...p, contour: releve(0, 0, 10, 6) } : p) });
    expect(dits(b)).toEqual([
      'La pièce « Salle » (salle) ne s’atteint pas depuis la rue.',
      'La pièce « Chambre » (chambre) ne s’atteint pas depuis la rue.',
      'Le local « Vide » n’a aucune pièce.',
      'Au niveau 1, 20,0 mètres carrés de sol ne sont à aucune pièce.',
    ]);
  });
});

describe('ascenseur', () => {
  const MONTE = { type: 'baie', id: 'ascenseur', niveau: 1, x: 3, z: 8, largeurM: 1.6, hauteurM: 2.4, ascenseur: true } as const;

  it('monte de la rue au plancher de son passage, hors du mur', () => {
    const [ascenseur, ...autres] = batir(avec({ passages: [...MAISON.passages!, MONTE] })).ascenseurs;
    expect(autres).toEqual([]);
    expect(ascenseur).toMatchObject({ passage: 'essai|ascenseur', haut: 3, largeur: 1.6, dehors: { x: 0, y: 1 } });
    const [bas, haut] = arretsDeLAscenseur(ascenseur);
    expect([bas.solM, haut.solM]).toEqual([0, 3]);
    expect([bas.attente.y > 8, haut.attente.y < 8, bas.cabine]).toEqual([true, true, haut.cabine]);
  });

  it('refuse un passage qui ne donne pas sur la rue', () => {
    expect(() => batir(avec({ passages: [{ ...MONTE, niveau: 0, x: 5, z: 4 }] }))).toThrow('n’est pas sur une façade libre');
  });

  it('fait atteindre par le haut une maison sans porte de rue', () => {
    const atteintes = (passages: Batiment['passages']) => [...atteindre(batir(avec({ passages }), undefined, [])).pieces].sort();
    expect(atteintes(MAISON.passages)).toEqual([]);
    expect(atteintes([...MAISON.passages!, MONTE])).toEqual(['boutique', 'chambre', 'salle']);
  });
});

describe('portesDuDedans', () => {
  it('ouvre vers le dedans une porte de façade d’étage, à la cote de son plancher', () => {
    for (const contour of [rectangle(0, 0, 10, 8), rectangle(0, 0, 10, 8).reverse()]) {
      const b: Batiment = { id: 'essai', emprises: ['maison'], passages: [{ type: 'baie', id: 'galerie', niveau: 1, x: 5, z: 0, largeurM: 0.9, hauteurM: 2, battant: 'ferme' }] };
      const [porte] = portesDuDedans(planDuBatiment(b, [niveau(0, 'maison', contour), niveau(1, 'maison', contour)]), 'maison');
      expect(porte).toMatchObject({ id: 'essai|galerie', baseM: 3, epaisseurM: 0.25, nz: -1 });
    }
  });

  it('tient la porte de deux maisons mitoyennes au milieu de leurs deux murs', () => {
    const b: Batiment = { id: 'essai', emprises: ['maison', 'voisine'], passages: [{ type: 'baie', id: 'commune', niveau: 1, x: 5, z: 8, largeurM: 0.9, hauteurM: 2, battant: 'ferme' }] };
    const etages = [0, 1].flatMap((n) => [niveau(n, 'maison', rectangle(0, 0, 10, 8)), niveau(n, 'voisine', rectangle(0, 8, 10, 16))]);
    const portes = portesDuDedans(planDuBatiment(b, etages), 'maison');
    expect(portes).toHaveLength(1);
    expect(portes[0].x).toBeCloseTo(5);
    expect(portes[0].z).toBeCloseTo(8);
    expect(portes[0].epaisseurM).toBeCloseTo(0.5);
  });

  it('pose une porte d’étage sur le plancher de sa maison, le plus haut des deux entre voisines', () => {
    const etage = (emprise: string, sol: number, y0: number) => ({ ...niveau(1, emprise, rectangle(0, y0, 10, y0 + 8)), sol, plafond: sol + 3 });
    const b: Batiment = {
      id: 'essai', emprises: ['maison', 'voisine', 'derniere'],
      pieces: [
        { id: 'ouest', label: 'Ouest', niveau: 1, contour: releve(0, 16, 5, 24) },
        { id: 'est', label: 'Est', niveau: 1, contour: releve(5, 16, 10, 24) },
      ],
      passages: [
        { type: 'baie', id: 'commune', niveau: 1, x: 5, z: 16, largeurM: 0.9, hauteurM: 2, battant: 'ferme' },
        { type: 'baie', id: 'chambre', niveau: 1, x: 5, z: 20, largeurM: 0.9, hauteurM: 2, battant: 'ferme' },
      ],
    };
    const portes = portesDuDedans(planDuBatiment(b, [etage('maison', 3.2, 0), etage('voisine', 2.9, 8), etage('derniere', 2.6, 16)]), 'maison');
    expect(portes.map((p) => [p.id, p.baseM])).toEqual(expect.arrayContaining([['essai|commune', 2.9], ['essai|chambre', 2.6]]));
  });

  it('ouvre une porte de cloison dans la pièce qui a le moins de passages, de quelque côté qu’elle soit', () => {
    const couloirA = (x: number, z: number, piece: string): Batiment => ({
      id: 'essai', emprises: ['maison'],
      pieces: [
        { id: 'ouest', label: 'Ouest', niveau: 0, contour: releve(0, 0, 5, 8) },
        { id: 'est', label: 'Est', niveau: 0, contour: releve(5, 0, 10, 4) },
        { id: 'sud', label: 'Sud', niveau: 0, contour: releve(5, 4, 10, 8) },
      ],
      passages: [
        { type: 'baie', id: 'commune', niveau: 0, x: 5, z: 2, largeurM: 0.9, hauteurM: 2, battant: 'ferme' },
        { type: 'baie', id: piece, niveau: 0, x, z, largeurM: 0.9, hauteurM: 2, battant: 'ferme' },
      ],
    });
    const commune = (b: Batiment) => portesDuDedans(planDuBatiment(b, [niveau(0)]), 'maison').find((p) => p.id === 'essai|commune')!;
    expect(commune(couloirA(5, 6, 'sud-ouest')).nx, 'l’ouest a deux portes : elle s’ouvre à l’est').toBeCloseTo(-1);
    expect(commune(couloirA(7.5, 4, 'sud-est')).nx, 'l’est a deux portes : elle s’ouvre à l’ouest').toBeCloseTo(1);
  });

  it('range une porte ouverte contre un mur de la pièce où elle s’ouvre, sans regarder ceux de l’autre côté', () => {
    const baie = (id: string, x: number, z: number) => ({ type: 'baie', id, niveau: 0, x, z, largeurM: 0.9, hauteurM: 2, battant: 'ferme' }) as const;
    const b: Batiment = {
      id: 'essai', emprises: ['maison'],
      pieces: [
        { id: 'reduit', label: 'Réduit', niveau: 0, contour: releve(0, 0, 5, 2) },
        { id: 'chambre', label: 'Chambre', niveau: 0, contour: releve(0, 2, 5, 8) },
        { id: 'couloir', label: 'Couloir', niveau: 0, contour: releve(5, 0, 10, 4.2) },
        { id: 'salle', label: 'Salle', niveau: 0, contour: releve(5, 4.2, 10, 8) },
      ],
      passages: [baie('chambre', 5, 3.3), baie('salle', 8, 4.2)],
    };
    const porte = portesDuDedans(planDuBatiment(b, [niveau(0)]), 'maison').find((p) => p.id === 'essai|chambre')!;
    const [{ contour }] = battantsOuverts([porte]);
    expect(porte.nx, 'elle s’ouvre dans la chambre').toBeCloseTo(1);
    expect(Math.max(...contour.map((q) => q.y)), 'du côté du mur du réduit, et non de celui de la salle').toBeLessThan(3.3);
  });
});

describe('desservir', () => {
  const entree = (x: number, z: number, nx: number, nz: number) => ({ id: 'entree', emprise: 'maison', cote: 0, x, z, nx, nz, largeur: 1.56, hauteur: 2.35, gondADroite: true as const });
  const monter = (l: number, p: number, porte: ReturnType<typeof entree>) => {
    const corps = [niveau(0, 'maison', rectangle(0, 0, l, p)), niveau(1, 'maison', rectangle(0, 0, l, p))], base: Batiment = { id: 'maison', emprises: ['maison'] };
    const { passages, manque } = desservir({ base, corps, balcons: [], portes: [porte], emprise: 'maison', vitres: [], aveugles: [], souches: [], tournante: false, serree: false });
    return { manque, plan: planDuBatiment({ ...base, passages }, corps, [porte]) };
  };

  it('laisse joindre le pied de l’escalier la porte grande ouverte', () => {
    for (const [l, p] of [[4.4, 6], [5, 5.4], [6, 5]]) for (const x of [1.4, l / 2, l - 1.4]) {
      const porte = entree(x, 0, 0, -1), { manque, plan } = monter(l, p, porte);
      expect([l, p, x, manque, atteindre(plan, { pleins: battantsOuverts([porte]) }).passages[0].foules[1]]).toEqual([l, p, x, [], true]);
    }
  });

  it('refuse le conduit qui barre le pied de l’escalier, et lui seul', () => {
    const porte = entree(2.2, 0, 0, -1), { plan } = monter(4.4, 6, porte), libre = accesAuxPassages(plan, [porte]);
    const conduit = (...r: [number, number, number, number]) => [{ emprise: 'maison', bas: 0, haut: 2, contour: rectangle(...r) }];
    const { a } = plan.volees[0].troncons[0];
    expect(libre(conduit(a.x - 0.3, a.y - 1, a.x + 0.3, a.y - 0.3)) && libre(conduit(a.x - 0.3, a.y + 0.3, a.x + 0.3, a.y + 1))).toBe(false);
    expect(libre([])).toBe(true);
  });

  it('refuse le conduit qui ne laisse qu’un recoin à la porte d’une pièce', () => {
    const corps = [niveau(0, 'maison', rectangle(0, 0, 4, 8))], rue = entree(1, 0, 0, -1), piece = (id: string, z0: number, z1: number) => ({ id, label: id, niveau: 0, contour: [[0, z0], [4, z0], [4, z1], [0, z1]].map(([x, z]) => ({ x, z })) });
    const plan = planDuBatiment({ id: 'maison', emprises: ['maison'], pieces: [piece('entree', 0, 4), piece('chambre', 4, 8)], passages: [{ type: 'baie', id: 'chambre', niveau: 0, x: 1, z: 4, largeurM: 0.9, hauteurM: 2, battant: 'ferme' }] }, corps, [rue]);
    const garde = parcoursGarde(plan, battantsOuverts([rue, ...portesDuDedans(plan, 'maison')])), conduit = (...r: [number, number, number, number]) => [{ emprise: 'maison', bas: 0, haut: 2, contour: rectangle(...r) }];
    expect([garde(conduit(3, 7, 3.7, 7.7)), garde(conduit(0.2, 5.6, 3.8, 6))]).toEqual([true, false]);
  });
});
