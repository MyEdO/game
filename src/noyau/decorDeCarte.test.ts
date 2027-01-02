import { describe, expect, it } from 'vitest';
import { DESSINS_DES_MOTIFS, SEMIS_DES_MOTIFS } from '../data/schemas/motifs';
import { DECOR_DU_PLAN_VIDE, decorDuPlan, joignableParLaMer, merDuDecor, semerLaZone, traceDansLaMer, type ZoneSemee } from './decorDeCarte';
import type { DecorDeCarte } from '../data/schemas/grammaire/decor';
import { CADRE } from './routesDuPlan';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';

/** Le catalogue d'une carte sans région tenue. */
const CAT = catalogueDeTest({});
/** Aucun lieu n'est tenu. */
const PERSONNE = () => undefined;

/** Le sol d'une carte, premier fragment de son décor : le cadre entier à la teinte de la terre. */
const SOL = `<rect x="0" y="0" width="${CADRE.w}" height="${CADRE.h}" fill="var(--carte-terre)"/>`;
/** Une forêt de sapins sur un losange du plan, de sommets haut (20, 10), droit (60, 40), bas (20, 70) et gauche (5, 40). */
const FORET: ZoneSemee = { id: 'foret', motif: 'vegetation/sapin', contour: [{ x: 20, y: 10 }, { x: 60, y: 40 }, { x: 20, y: 70 }, { x: 5, y: 40 }], graine: 1234 };
/** Le point `(x, y)` du plan est-il dans le losange de `FORET` : sous chacun de ses quatre côtés, en unités du plan ? */
const dansLeLosange = (x: number, y: number) => Math.abs(y - 40) / 30 + (x >= 20 ? (x - 20) / 40 : (20 - x) / 15) <= 1 + 1e-9;
/** Ce qu'une pose semée du motif `motif` garde d'un motif à l'autre : sa position, son échelle en tailles de son motif
 *  (`SEMIS_DES_MOTIFS`, au milliardième), son miroir, le rang de sa variante. */
const tenue = (motif: ZoneSemee['motif']) => (p: { x: number; y: number; symbole: string; echelle: number; miroir: boolean }) =>
  ({ x: p.x, y: p.y, echelle: Math.round((p.echelle / SEMIS_DES_MOTIFS[motif].taille) * 1e9), miroir: p.miroir, rang: p.symbole.split('/').pop() });

describe('le semis d’une zone du décor (`semerLaZone`)', () => {
  it('sème dans le contour des poses aux variantes du motif, chacune à une échelle de 0,85 à 1,15 fois la taille du motif', () => {
    const poses = semerLaZone(FORET);
    const { taille } = SEMIS_DES_MOTIFS['vegetation/sapin'];
    expect(poses.length).toBeGreaterThan(10);
    for (const p of poses) {
      expect(p.symbole in DESSINS_DES_MOTIFS && p.symbole.startsWith('vegetation/sapin/'), p.symbole).toBe(true);
      expect(dansLeLosange(p.x * 100, p.y * 100), `${p.x * 100} ${p.y * 100}`).toBe(true);
      expect(p.echelle / taille, p.symbole).toBeGreaterThanOrEqual(0.85);
      expect(p.echelle / taille, p.symbole).toBeLessThanOrEqual(1.15);
    }
  });

  it('change de motif sans changer de graine : chaque pose garde sa position, son échelle en tailles du motif, son miroir et le rang de sa variante', () => {
    const montagnes = semerLaZone({ ...FORET, motif: 'relief/montagne' });
    expect(montagnes.map(tenue('relief/montagne'))).toEqual(semerLaZone(FORET).map(tenue('vegetation/sapin')));
    expect(montagnes.every((p) => p.symbole.startsWith('relief/montagne/'))).toBe(true);
  });

  it('une autre graine sème autrement ; la même zone redonne le même semis', () => {
    expect(semerLaZone({ ...FORET, graine: 99 }).map(tenue(FORET.motif))).not.toEqual(semerLaZone(FORET).map(tenue(FORET.motif)));
    expect(semerLaZone({ ...FORET })).toEqual(semerLaZone(FORET));
  });

  it('sème plus serré à une densité plus forte', () => {
    expect(semerLaZone({ ...FORET, densite: 40 }).length).toBeGreaterThan(semerLaZone(FORET).length * 2);
  });
});

describe('le décor sur le plan (`decorDuPlan`)', () => {
  it('compose un aplat par zone d’aplat, un tracé par tracé, aux attributs de leur motif, au cadre de la carte ; une pose posée au centre de sa position', () => {
    const decor = decorDuPlan({
      places: [],
      decor: {
        poses: [{ id: 'chene', motif: 'vegetation/feuillu', pos: { x: 50, y: 50 } }],
        zones: [{ id: 'lac', motif: 'eau/lac', contour: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }], graine: 1 }],
        traces: [{ id: 'riviere', motif: 'eau/riviere', points: [{ x: 0, y: 0 }, { x: 100, y: 100 }], largeur: 1.2 }],
      },
    }, CAT, PERSONNE);
    expect(decor.fragments).toEqual([
      SOL,
      `<path d="M5 3.2Q0 0 5 0Q10 0 10 3.2Q10 6.4 5 3.2Z" fill="var(--carte-eau-clair)" stroke="var(--carte-encre)" stroke-width="0.3" stroke-linejoin="round"/>`,
      `<path d="M0 0L${CADRE.w} ${CADRE.h}" fill="none" stroke="var(--carte-eau-sombre)" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.2"/>`,
    ]);
    expect(decor.poses).toEqual([{ x: 0.5, y: 0.5, symbole: expect.stringMatching(/^vegetation\/feuillu\/\d$/), echelle: 1, miroir: false }]);
  });

  it('peint d’abord le sol, puis le fond de chaque zone semée, son contour lissé aux attributs de son motif, sous les aplats et les tracés ; ses poses sont celles de son semis', () => {
    const lac = { id: 'lac', motif: 'eau/lac' as const, contour: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }], graine: 1 };
    const decor = decorDuPlan({ places: [], decor: { poses: [], zones: [lac, { ...lac, id: 'marais', motif: 'eau/marais' }], traces: [] } }, CAT, PERSONNE);
    expect(decor.fragments).toEqual([
      SOL,
      `<path d="M5 3.2Q0 0 5 0Q10 0 10 3.2Q10 6.4 5 3.2Z" ${SEMIS_DES_MOTIFS['eau/marais'].fond}/>`,
      `<path d="M5 3.2Q0 0 5 0Q10 0 10 3.2Q10 6.4 5 3.2Z" fill="var(--carte-eau-clair)" stroke="var(--carte-encre)" stroke-width="0.3" stroke-linejoin="round"/>`,
    ]);
    expect(decorDuPlan({ places: [], decor: { poses: [], zones: [FORET], traces: [] } }, CAT, PERSONNE).poses).toEqual([...semerLaZone(FORET)].sort((a, b) => a.y - b.y || a.x - b.x));
  });

  it('trace la palissade au bois sombre et le quai au bois clair, à la largeur par défaut d’un tracé ; peint le bâti de bois au bois sombre, le fond des champs et du récif, et y sème les variantes de leur motif', () => {
    const triangle = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }];
    const points = [{ x: 0, y: 0 }, { x: 100, y: 100 }];
    const decor = decorDuPlan({
      places: [],
      decor: {
        poses: [],
        zones: [{ id: 'champs', motif: 'ville/champs', contour: triangle, graine: 1 }, { id: 'recif', motif: 'eau/recif', contour: triangle, graine: 1 }, { id: 'maisons', motif: 'ville/bati-de-bois', contour: triangle, graine: 1 }],
        traces: [{ id: 'palissade', motif: 'ville/palissade', points }, { id: 'quai', motif: 'ville/quai', points }],
      },
    }, CAT, PERSONNE);
    expect(decor.fragments).toEqual([
      SOL,
      `<path d="M5 3.2Q0 0 5 0Q10 0 10 3.2Q10 6.4 5 3.2Z" ${SEMIS_DES_MOTIFS['ville/champs'].fond}/>`,
      `<path d="M5 3.2Q0 0 5 0Q10 0 10 3.2Q10 6.4 5 3.2Z" ${SEMIS_DES_MOTIFS['eau/recif'].fond}/>`,
      expect.stringMatching(/^<path d="M5 3\.2Q0 0 5 0Q10 0 10 3\.2Q10 6\.4 5 3\.2Z" fill="var\(--carte-bois-sombre\)"/),
      expect.stringMatching(/^<path d="M0 0L100 64" fill="none" stroke="var\(--carte-bois-sombre\)" .*stroke-width="0\.5"\/>$/),
      expect.stringMatching(/^<path d="M0 0L100 64" fill="none" stroke="var\(--carte-bois-clair\)" .*stroke-width="0\.5"\/>$/),
    ]);
    for (const motif of ['ville/champs', 'eau/recif'] as const) {
      const poses = semerLaZone({ ...FORET, motif });
      expect(poses.length, motif).toBeGreaterThan(10);
      for (const p of poses) expect(p.symbole in DESSINS_DES_MOTIFS && p.symbole.startsWith(`${motif}/`), p.symbole).toBe(true);
    }
  });

  it('sème une jungle : le fond de son motif sous des poses aux variantes dessinées de `vegetation/jungle`, d’un autre dessin que le feuillu', () => {
    const decor = decorDuPlan({ places: [], decor: { poses: [], zones: [{ ...FORET, id: 'jungle', motif: 'vegetation/jungle' }], traces: [] } }, CAT, PERSONNE);
    expect(decor.fragments).toEqual([SOL, expect.stringContaining(` ${SEMIS_DES_MOTIFS['vegetation/jungle'].fond}/>`)]);
    expect(decor.poses.length).toBeGreaterThan(10);
    for (const p of decor.poses) expect(p.symbole in DESSINS_DES_MOTIFS && p.symbole.startsWith('vegetation/jungle/'), p.symbole).toBe(true);
    const dessins = (motif: string) => Object.entries(DESSINS_DES_MOTIFS).filter(([cle]) => cle.startsWith(`${motif}/`)).map(([, svg]) => svg);
    expect(dessins('vegetation/jungle')).toHaveLength(4);
    expect(new Set([...dessins('vegetation/jungle'), ...dessins('vegetation/feuillu')]).size).toBe(8);
  });

  it('range ses poses du haut vers le bas du plan, posées et semées ensemble', () => {
    const { poses } = decorDuPlan({ places: [], decor: { poses: [{ id: 'p', motif: 'relief/colline', pos: { x: 30, y: 40 } }], zones: [FORET], traces: [] } }, CAT, PERSONNE);
    expect(poses.map((p) => p.y)).toEqual(poses.map((p) => p.y).sort((a, b) => a - b));
    expect(poses.filter((p) => p.symbole.startsWith('relief/colline/'))).toHaveLength(1);
  });

  it('une carte sans décor a son sol seul ; un plan qui n’est pas une carte, ni sol ni rien', () => {
    expect(decorDuPlan({ places: [] }, CAT, PERSONNE)).toEqual({ fragments: [SOL], poses: [] });
    expect(DECOR_DU_PLAN_VIDE).toEqual({ fragments: [], poses: [] });
  });
});

describe('la route de mer tracée dans la mer (`traceDansLaMer`)', () => {
  /** Une mer à la côte découpée autour d'une île de sapins, en unités du plan, et trois bouts dans cette mer, au cadre. */
  const MER: DecorDeCarte = {
    poses: [], traces: [],
    zones: [
      {
        id: 'mer', motif: 'eau/mer', graine: 1, contour: [
          { x: 87, y: 50 }, { x: 78, y: 64 }, { x: 78, y: 84 }, { x: 58, y: 84 }, { x: 43, y: 82 }, { x: 25, y: 81 }, { x: 22, y: 64 },
          { x: 27, y: 50 }, { x: 17, y: 34 }, { x: 29, y: 24 }, { x: 40, y: 7 }, { x: 56, y: 24 }, { x: 74, y: 20 }, { x: 85, y: 33 },
        ],
      },
      { id: 'ile', motif: 'vegetation/sapin', graine: 2, contour: [{ x: 67, y: 50 }, { x: 60, y: 58 }, { x: 51, y: 58 }, { x: 45, y: 50 }, { x: 52, y: 45 }, { x: 59, y: 43 }] },
    ],
  };
  const [A, B, C] = [{ x: 29, y: 27 }, { x: 66, y: 33 }, { x: 90, y: 7 }];

  it('ne dépend que de ses bouts et du décor, pas des tracés calculés avant lui (MyEdO/game#7300)', () => {
    const frais = traceDansLaMer(structuredClone(MER), A, B);
    const apres = structuredClone(MER);
    traceDansLaMer(apres, B, C);
    expect(traceDansLaMer(apres, A, B)).toEqual(frais);
  });

  it('deux points se joignent dans une même mer, pas d’un bassin à l’autre ; d’un port hors de toute mer, tout point se joint (MyEdO/game#7026)', () => {
    const bassin = (id: string, x: number) => ({ id, motif: 'eau/mer' as const, graine: 1, contour: [{ x, y: 10 }, { x: x + 20, y: 10 }, { x: x + 20, y: 60 }, { x, y: 60 }] });
    const mer = merDuDecor({ poses: [], traces: [], zones: [bassin('ouest', 5), bassin('est', 75)] });
    const au = (x: number, y: number) => ({ x: (x / 100) * CADRE.w, y: (y / 100) * CADRE.h });
    expect([joignableParLaMer(mer, au(15, 20), au(15, 50)), joignableParLaMer(mer, au(15, 20), au(85, 50)), joignableParLaMer(mer, au(50, 95), au(85, 50))]).toEqual([true, false, true]);
  });
});
