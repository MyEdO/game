/**
 * Les zones des régions sur le plan de la carte (`decorDuPlan`, MyEdO/game#5490, plan `docs/plans/2026-12-01-lieu-unique.md`
 * § 3.8) : chaque région dessinée par son contour, sinon par l'enveloppe des lieux qu'elle contient avec ses sous-régions,
 * aux couleurs de la faction qui la tient, entre les aplats et les tracés du décor, chaque parente avant ses sous-régions.
 */
import { describe, expect, it } from 'vitest';
import { STYLES_DES_MOTIFS } from '../data/schemas/motifs';
import { COULEURS_DES_FACTIONS, GUILDE, LIGUE, catalogueDesFactions, catalogueDesFactionsEnCouleur } from '../engine/factionsDeTest.testkit';
import { dansLeContour } from '../geometry/contour';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { decorDuPlan } from './decorDeCarte';
import { CADRE, RAYON_DU_LIEU, auCadre } from './routesDuPlan';
import { carteEcrite, type WorldMap } from './worldMap';

/** Les lieux de la carte : deux au duché, un au fief, un au comté. */
const LIEUX = [
  { id: 'bourg', pos: { x: 20, y: 20 }, region: 'duche' },
  { id: 'hameau', pos: { x: 40, y: 30 }, region: 'duche' },
  { id: 'manoir', pos: { x: 30, y: 60 }, region: 'fief' },
  { id: 'gue', pos: { x: 80, y: 80 }, region: 'comte' },
] as const;

/** Le contour du fief, en unités du plan. */
const CONTOUR_DU_FIEF = [{ x: 25, y: 55 }, { x: 35, y: 55 }, { x: 35, y: 65 }, { x: 25, y: 65 }];

/** Une carte au duché sans contour tenu par la guilde, au fief à contour sous lui tenu par la ligue (écrit avant son
 *  parent), à la marche tenue par la guilde sans lieu ni contour, au comté sans tenant ; son décor `decor`. */
const carte = (decor?: WorldMap['decor']): WorldMap => carteEcrite({
  id: 'carte', label: 'Carte', routes: [],
  places: LIEUX.map(({ id, pos, region }) => ({ id, label: id, pos, scene: { id }, region: { id: region } })),
  regions: [
    { id: 'fief', label: 'Fief', parent: { id: 'duche' }, tenant: { faction: { id: LIGUE } }, contour: CONTOUR_DU_FIEF },
    { id: 'duche', label: 'Duché', tenant: { faction: { id: GUILDE } } },
    { id: 'marche', label: 'Marche', tenant: { faction: { id: GUILDE } } },
    { id: 'comte', label: 'Comté' },
  ],
  ...(decor ? { decor } : {}),
});

/** Aucun lieu n'est tenu. */
const PERSONNE = () => undefined;

/** Les zones de régions parmi les fragments `fragments` : les chemins remplis d'une couleur de faction, ou vides au trait
 *  d'encre. */
const zones = (fragments: readonly string[]) => fragments.filter((f) => /^<path d="[^"]*" fill="(#[0-9a-f]{6}|none" stroke="var\(--carte-encre\))"/.test(f));
/** Le tracé `d` d'un fragment. */
const traceDe = (fragment: string) => /d="([^"]*)"/.exec(fragment)![1];
/** Les bouts des segments et des arcs du tracé `d` (après `M`, `L`, et les deux derniers nombres d'un `A`). */
const bouts = (d: string) => [...d.matchAll(/([MLA])([^MLAQZ]*)/g)].map(([, , args]) => {
  const v = args.trim().split(/\s+/).map(Number);
  return { x: v[v.length - 2], y: v[v.length - 1] };
});

describe('les zones des régions sur le plan (`decorDuPlan`)', () => {
  const tenue = (couleur: string) => `fill="${couleur}" fill-opacity="0.2" stroke="${couleur}" stroke-width="0.3" stroke-linejoin="round"`;
  const NEUTRE = 'fill="none" stroke="var(--carte-encre)" stroke-width="0.3" stroke-linejoin="round"';

  it('une zone par région à dessiner, chaque parente avant ses sous-régions, aux couleurs de son tenant ; rien pour la région sans lieu ni contour', () => {
    const dessinees = zones(decorDuPlan(carte(), catalogueDesFactionsEnCouleur(), PERSONNE).fragments);
    expect(dessinees).toHaveLength(3);
    const [duche, comte, fief] = dessinees;
    expect(duche).toContain(tenue(COULEURS_DES_FACTIONS[GUILDE]));
    expect(comte).toContain(NEUTRE);
    expect(fief).toContain(tenue(COULEURS_DES_FACTIONS[LIGUE]));
  });

  it('la région à contour se dessine par son contour lissé, chaque sommet en point de contrôle', () => {
    const [, , fief] = zones(decorDuPlan(carte(), catalogueDesFactionsEnCouleur(), PERSONNE).fragments);
    const d = traceDe(fief);
    for (const s of CONTOUR_DU_FIEF.map(auCadre)) expect(d).toContain(`Q${s.x} ${s.y}`);
  });

  it('la région sans contour se dessine par l’enveloppe des lieux qu’elle contient avec ses sous-régions, élargie d’un rayon de lieu', () => {
    const [duche] = zones(decorDuPlan(carte(), catalogueDesFactionsEnCouleur(), PERSONNE).fragments);
    const sommets = bouts(traceDe(duche));
    for (const lieu of LIEUX.filter((l) => l.region !== 'comte')) expect(dansLeContour(auCadre(lieu.pos), sommets), lieu.id).toBe(true);
    expect(dansLeContour(auCadre(LIEUX[3].pos), sommets), 'le lieu du comté').toBe(false);
    const ecartMin = Math.min(...sommets.map((s) => Math.min(...LIEUX.slice(0, 3).map((l) => Math.hypot(s.x - auCadre(l.pos).x, s.y - auCadre(l.pos).y)))));
    expect(Math.abs(ecartMin - RAYON_DU_LIEU)).toBeLessThan(0.1);
  });

  it('la région d’un seul lieu se dessine en disque d’un rayon de lieu autour de lui', () => {
    const [, comte] = zones(decorDuPlan(carte(), catalogueDesFactionsEnCouleur(), PERSONNE).fragments);
    const c = auCadre(LIEUX[3].pos);
    for (const s of bouts(traceDe(comte))) expect(Math.abs(Math.hypot(s.x - c.x, s.y - c.y) - RAYON_DU_LIEU)).toBeLessThan(0.1);
  });

  it('une région à chef-lieu prend la couleur de qui tient ce lieu, quel que soit le tenant de ses autres lieux ; personne ne le tient, d’un trait seul à l’encre (MyEdO/game#7563)', () => {
    const monde = carte();
    const aChefLieu = { ...monde, regions: monde.regions!.map(({ tenant, ...r }) => (r.id === 'fief' ? { ...r, chefLieu: { id: lieuDeTest('manoir') } } : { ...r, ...(tenant && { tenant }) })) };
    const fief = (qui: Parameters<typeof decorDuPlan>[2]) => zones(decorDuPlan(aChefLieu, catalogueDesFactionsEnCouleur(), qui).fragments)[2];
    expect(fief((lieu) => (lieu === 'manoir' ? GUILDE : LIGUE))).toContain(tenue(COULEURS_DES_FACTIONS[GUILDE]));
    expect(fief((lieu) => (lieu === 'manoir' ? LIGUE : GUILDE))).toContain(tenue(COULEURS_DES_FACTIONS[LIGUE]));
    expect(fief(PERSONNE)).toContain(NEUTRE);
  });

  it('un tenant sans couleur au catalogue : la zone d’un trait seul à l’encre', () => {
    expect(zones(decorDuPlan(carte(), catalogueDesFactions(), PERSONNE).fragments)).toEqual([
      expect.stringContaining(NEUTRE), expect.stringContaining(NEUTRE), expect.stringContaining(NEUTRE),
    ]);
  });

  it('les zones des régions se peignent sur le sol et les aplats, sous les tracés', () => {
    const { fragments } = decorDuPlan(carte({
      poses: [],
      zones: [{ id: 'lac', motif: 'eau/lac', contour: [{ x: 60, y: 10 }, { x: 70, y: 10 }, { x: 65, y: 20 }], graine: 1 }],
      traces: [{ id: 'riviere', motif: 'eau/riviere', points: [{ x: 0, y: 90 }, { x: 50, y: 95 }, { x: 100, y: 90 }] }],
    }), catalogueDesFactionsEnCouleur(), PERSONNE);
    const rangs = zones(fragments).map((z) => fragments.indexOf(z));
    expect(fragments[0]).toBe(`<rect x="0" y="0" width="${CADRE.w}" height="${CADRE.h}" fill="var(--carte-terre)"/>`);
    expect(fragments.findIndex((f) => f.includes(STYLES_DES_MOTIFS['eau/lac']))).toBeLessThan(Math.min(...rangs));
    expect(fragments.findIndex((f) => f.includes(STYLES_DES_MOTIFS['eau/riviere']))).toBeGreaterThan(Math.max(...rangs));
  });
});
