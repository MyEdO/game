import { describe, expect, it } from 'vitest';
import type { Emprise } from '../scene';
import { jugerSousCatalogue } from '../../../data/schemas/catalogue/references';
import { empriseSchema } from '../../../data/schemas/grammaire/bati';
import { decorsDuBati } from '../volume/passagesDuCorps';
import { atelierDuMonde, atelierDuMorceau, ebaucheDuMorceau } from './atelierDuMonde';
import { morceauxDuBati } from './morceaux';
import { espaceLibre } from '../batiment/espaceLibre';
import { cat, rectangle, maison, sceneDe, batir, type Maison, type Ajout } from '../../../bati.testkit';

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
    const peintes = (lots: ReturnType<typeof ebaucheDuMorceau>['ebauche']) => new Set(lots.filter((l) => l.mat === 'door').flatMap(({ positions: p }) => Array.from({ length: p.length / 3 }, (_, i) => Math.round(p[3 * i + 2]))));
    const { lots, portes } = atelierDuMorceau([scene, decors]);
    expect(peintes(lots)).toEqual(new Set());
    expect(peintes(ebaucheDuMorceau([scene, decors], portes).ebauche)).toEqual(new Set([27]));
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
      const draps = sommets(bati, 'linge').filter(([x, y, z]) => Math.abs(x - 38.5) < 1.1 && y > 2 && Math.abs(z - 8.5) > 2.05 && Math.abs(z - 8.5) < 3).map(([, , z]) => Math.sign(z - 8.5));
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

  it('dressent la tour et le mur d’une maison dans la pierre de son parement', () => {
    const dressees = (matiere: string, parement?: Maison['parement']) => sommets(batir(80, [tour('ouest', 5, 5, [vers('est')], { parement, couronne: 'parapet' }), tour('est', 65, 5, undefined, { parement })]), matiere)
      .filter(([x, y]) => (x > 14 && x < 62) || y > 10.9).length;
    expect(dressees('stone')).toBeGreaterThan(100);
    for (const [parement, matiere] of [['lisse', 'platre'], ['dalles', 'pierreNaine']] as const) {
      expect(dressees('stone', parement)).toBe(0);
      expect(dressees(matiere, parement)).toBeGreaterThan(100);
    }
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
