/** Ce que tout hôte montre de la carte du monde (`src/hote/projection.ts`) : la teinte de chaque faction, le point d'une
 *  compagnie et où se plante son pion. MyEdO/game#5858, MyEdO/game#5985 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { MONDE } from './mondeDeTest.testkit';
import { horsDesNoms, piedsDesPions, pointDeLaCompagnie, pointDeLEndroit, resteDuTrajet, teinteDeLEcu, teintesDesFactions } from './formesDeLaProjection';

const [LANCIERS, GARDE, COLONNE] = MONDE.compagnies;
const proches = (valeurs: number[]) => valeurs.map((v) => expect.closeTo(v, 9));

describe('la teinte de chaque faction (`teintesDesFactions`), la même pour ses compagnies et ses lieux (#5858, #5989)', () => {
  const ORDRE = MONDE.lieux[2].tenant!.id;

  it('le rang de la faction parmi celles des compagnies et des tenants des lieux, triées par id ; sans faction, la sienne', () => {
    const teinte = teintesDesFactions(MONDE);
    const rang = [LANCIERS.faction!.id, GARDE.faction!.id, ORDRE].sort();
    expect([LANCIERS.faction, GARDE.faction, { id: ORDRE }, null].map(teinte)).toEqual([...[LANCIERS.faction!.id, GARDE.faction!.id, ORDRE].map((id) => `carte-teinte-${rang.indexOf(id)}`), 'carte-sans-faction']);
  });

  it('douze factions, douze teintes, chacune un jeton du kit d’une couleur propre ; la treizième revient à la première (MyEdO/game#5958)', () => {
    const factions = Array.from({ length: 13 }, (_, i) => ({ id: `f${String(i).padStart(2, '0')}` }));
    const compagnies = factions.slice(0, 7).map((f, i) => ({ ...LANCIERS, id: `c${i}` as never, faction: { ...LANCIERS.faction!, id: f.id as never } }));
    const lieux = factions.slice(7).map((f, i) => ({ ...MONDE.lieux[0], id: `l${i}`, tenant: { genre: 'faction' as const, id: f.id, nom: null } }));
    const teintes = factions.map(teintesDesFactions({ compagnies, lieux }));
    expect(teintes).toEqual([...Array.from({ length: 12 }, (_, i) => `carte-teinte-${i}`), 'carte-teinte-0']);
    const jetons = readFileSync('hotes/kit/jetons.css', 'utf8');
    const couleurs = teintes.slice(0, 12).map((t) => new RegExp(`--${t}:(#[0-9a-f]{6});`).exec(jetons)?.[1]);
    expect(new Set(couleurs).size, `couleurs : ${couleurs.join(', ')}`).toBe(12);
    expect(couleurs.every((c) => c !== undefined)).toBe(true);
  });
});

describe('la teinte d’une faction à couleur (`Faction.couleur`, MyEdO/game#7563)', () => {
  it('sa couleur même, au pion de sa compagnie comme à l’écu de son lieu ; les autres se partagent les jetons entre elles, sans trou', () => {
    const [verte, a, b] = [{ id: 'a-verte', couleur: '#2f7a3f' }, { id: 'b' }, { id: 'c' }];
    const compagnies = [verte, a].map((f, i) => ({ ...LANCIERS, id: `c${i}` as never, faction: { ...LANCIERS.faction!, ...f, id: f.id as never } }));
    const lieu = (f: { id: string; couleur?: string }) => ({ ...MONDE.lieux[0], id: `l-${f.id}`, tenant: { genre: 'faction' as const, nom: null, ...f } });
    const monde = { compagnies, lieux: [lieu(verte), lieu(b)] };
    expect([verte, a, b].map(teintesDesFactions(monde))).toEqual(['#2f7a3f', 'carte-teinte-0', 'carte-teinte-1']);
    expect(monde.lieux.map((l) => teinteDeLEcu(monde, l))).toEqual(['#2f7a3f', 'carte-teinte-1']);
  });
});

describe('le point d’une compagnie et de son pion', () => {
  it('à son lieu, ou au point de sa marche, à la part faite de sa route', () => {
    expect([pointDeLaCompagnie(MONDE, LANCIERS), pointDeLaCompagnie(MONDE, COLONNE)]).toEqual([{ x: 0.2, y: 0.3 }, { x: expect.closeTo(0.275, 9), y: expect.closeTo(0.35, 9) }]);
  });

  it('une route coudée : le pion, ce qui lui reste et le milieu de la route suivent son tracé, dans les deux sens (MyEdO/game#7308)', () => {
    const coude = { x: 0.2, y: 0.5 };
    const coudee = { ...MONDE, cadre: { w: 100, h: 100 }, routes: MONDE.routes.map((r) => (r.route === 'bourg-gue' ? { ...r, trace: [r.trace[0], coude, r.trace[1]] } : r)) };
    const aLaPart = (part: number, retour = false) => {
      if (!('marche' in COLONNE.ou)) throw new Error('la Colonne marche');
      const { de, vers } = COLONNE.ou.marche;
      return { ...COLONNE, ou: { marche: { ...COLONNE.ou.marche, part, ...(retour ? { de: vers, vers: de } : {}) } } };
    };
    const [x, y] = [expect.closeTo(0.2, 9), expect.closeTo(0.4, 9)];
    expect([pointDeLaCompagnie(coudee, aLaPart(0.2)), resteDuTrajet(coudee, aLaPart(0.2))], 'à l’aller, avant le coude').toEqual([{ x, y }, [coude, { x: 0.5, y: 0.5 }]]);
    expect([pointDeLaCompagnie(coudee, aLaPart(0.8, true)), resteDuTrajet(coudee, aLaPart(0.8, true))], 'au retour, le coude passé').toEqual([{ x, y }, [{ x: 0.2, y: 0.3 }]]);
    expect(pointDeLEndroit(coudee, { entre: ['bourg', 'gue'], route: 'bourg-gue' }), 'au milieu du tracé').toEqual({ x: expect.closeTo(0.25, 9), y: expect.closeTo(0.5, 9) });
    expect(resteDuTrajet(coudee, LANCIERS)).toEqual([]);
  });

  it('sans nom qui gêne, les pions d’un même lieu côte à côte, centrés sur lui, au-dessus de son point ; celui d’une marche à son point ; plus serrés au cran plus fort', () => {
    const sansNoms = { ...MONDE, lieux: MONDE.lieux.map((l) => ({ ...l, etiquette: null, apparition: null })) };
    const pieds = (niveau: number) => [LANCIERS, GARDE, COLONNE].map((c) => piedsDesPions(sansNoms, niveau, 1).get(c.id)!);
    const [l, g, c] = pieds(0);
    expect([(l.x + g.x) / 2, l.y === g.y, l.y < 0.3 * 64, c.x, c.y]).toEqual([...proches([20]), true, true, ...proches([27.5, 22.4])]);
    const [l2, g2] = pieds(2);
    expect(g2.x - l2.x).toBeCloseTo((g.x - l.x) / 4, 9);
  });

  it('une rangée qui couvrirait un nom montré se plante dessous, à droite ou à gauche de son point, et n’en couvre aucun ; à l’échelle des noms', () => {
    const bourg = MONDE.lieux[0];
    const auDessus = { ...MONDE, lieux: [{ ...bourg, etiquette: { dx: -0.03, dy: -0.07, ancre: 'debut' as const, corps: 0.014, largeur: 0.06, pivot: { dx: -0.03, dy: -0.07 } } }, ...MONDE.lieux.slice(1)] };
    const pions = (monde: typeof MONDE, echelle: number) => {
      const pieds = piedsDesPions(monde, 0, echelle);
      const largeur = monde.symbole * monde.cadre.w * 0.62;
      return [LANCIERS, GARDE].map((c) => pieds.get(c.id)!).map((p) => ({ x: p.x - largeur / 2, y: p.y - largeur * 1.2, l: largeur, h: largeur * 1.2 }));
    };
    const couverts = (monde: typeof MONDE, echelle: number) => pions(monde, echelle).filter((p) => !horsDesNoms(monde, 0, echelle)(p)).length;
    expect([couverts(auDessus, 1), pions(auDessus, 1)[0].y > 0.3 * 64]).toEqual([0, true]);
    expect([couverts(auDessus, 0.1), pions(auDessus, 0.1)[0].y < 0.3 * 64]).toEqual([0, true]);
  });
});
