import { dessinDuCorpsPorte } from '../../src/hote/figurinesEnVue';
import { describe, expect, it } from 'vitest';
import { pionDeCarriere } from '../../src/hote/galerieDesPions';
import { gardeRobe } from '../../src/noyau/index';
import type { Id } from '../../src/data/schemas/grammaire/ref';
import { aplati, boite, pointsDe } from './aplat';
import { figurine, hauteurDeLaFigurine } from './figures';
import { housse } from './enSelle';
import { figureTournee } from './tourner';

type Apparence = Parameters<typeof figurine>[0];
const MONTURES = gardeRobe.filter((l) => l.kind === 'corps' && l.montee).map(({ id }) => id as Id<'gardeRobe', 'corps'>);
const sur = (id: Id<'gardeRobe', 'corps'>): NonNullable<Apparence['monture']> => ({ corps: { id }, echelle: 1 } as never);
const cavalier = (carriere: string, monture = sur(MONTURES[0]!)): Apparence => ({ ...pionDeCarriere(carriere).apparence!, id: 'porteur', monture });
const montee = (a: Apparence) => dessinDuCorpsPorte(a.monture)!.montee!;
const tournee = (a: Apparence) => figureTournee(figurine(a, 'groupe'), montee(a));
const pieces = (svg: string) => [...svg.matchAll(/data-piece="([^"]+)"/g)].map(([, nom]) => nom!);
/** Les bords de la pièce `nom` de `svg`, au repère de la figurine. */
const bords = (svg: string, nom: string) => {
  const de = svg.indexOf(`<g data-piece="${nom}"`);
  let creux = 0, a = de;
  for (const m of svg.slice(de).matchAll(/<(\/?)g\b[^>]*>/g)) { creux += m[1] ? -1 : 1; if (!creux) { a = de + m.index + m[0].length; break; } }
  const { h, haut, g, d } = boite([...aplati(svg.slice(de, a), 3).matchAll(/ d="([^"]*)"/g)].flatMap(([, trace]) => pointsDe(trace!)));
  return { haut: h, bas: h + haut, g, d };
};
const apres = (svg: string, nom: string, autre: string) => expect(pieces(svg).indexOf(nom), `${nom} par-dessus ${autre}`).toBeGreaterThan(pieces(svg).indexOf(autre));

describe('un cavalier en selle', () => {
  it.each(MONTURES)('s’assoit entre l’arrière-train et l’encolure de sa monture : %s', (id) => {
    const a = cavalier('soldat', sur(id)), face = figurine(a, 'groupe'), biais = tournee(a);
    for (const svg of [face, biais]) {
      apres(svg, 'monture', 'monture-fond'); apres(svg, 'jambe-gauche', 'monture'); apres(svg, 'monture-devant', 'buste'); apres(svg, 'main-gauche', 'monture-devant');
    }
    apres(face, 'jambe-droite', 'monture');
    apres(face, 'main-droite', 'monture-devant');
    apres(biais, 'monture', 'jambe-droite');
    expect(pieces(biais).sort()).toEqual(pieces(face).sort());
    for (const [vue, svg] of [['face', face], ['tournee', biais]] as const) for (const couche of ['fond', 'tronc', 'devant'] as const) expect(svg).toContain(montee(a)[vue][couche].replace(/<\/?svg[^>]*>/g, ''));
  });

  it('a les pieds au-dessus du sol, de part et d’autre de sa monture', () => {
    for (const carriere of ['soldat', 'maitre-du-savoir-de-hoeth', 'chevaucheur-de-blaireau']) {
      const a = cavalier(carriere), svg = figurine(a, 'groupe'), [gauche, droite] = [bords(svg, 'jambe-gauche'), bords(svg, 'jambe-droite')];
      for (const { bas } of [gauche, droite]) expect(bas, carriere).toBeLessThan(-4);
      expect(gauche.g, carriere).toBeLessThan(0);
      expect(droite.d, carriere).toBeGreaterThan(0);
    }
  });

  it('s’assoit à la hauteur de la selle, à l’échelle de sa monture', () => {
    const a = cavalier('soldat'), grande = { ...a, monture: { ...a.monture!, echelle: 1.5 } }, hanche = montee(a).selle;
    expect(hauteurDeLaFigurine(grande) - hauteurDeLaFigurine(a)).toBeCloseTo(0.5 * hanche);
    expect(hauteurDeLaFigurine(a)).toBeGreaterThan(hauteurDeLaFigurine({ ...a, monture: undefined, deFace: true }));
  });

  it('un manteau long ne s’étale pas plus loin que ses genoux', () => {
    const a = cavalier('cocher'), { g, d } = bords(figurine(a, 'groupe'), 'bassin');
    expect(d - g).toBeLessThan(2 * (montee(a).ecart + 14));
  });

  /** Où `svg` pose la pièce `nom`. */
  const pivot = (svg: string, nom: string) => new RegExp(`data-piece="${nom}"[^>]*data-pivot="([^"]*)"`).exec(svg)![1];
  it.each(['soldat', 'martelier', 'joueur-d-epee'])('tient ses deux rênes de la main qui ne porte pas l’arme, tenue à pied des deux ou non, de face comme de biais : %s', (carriere) => {
    const a = cavalier(carriere);
    for (const svg of [figurine(a, 'groupe'), tournee(a)]) for (const cote of ['gauche', 'droite']) expect(pivot(svg, `renes-${cote}`)).toBe(pivot(svg, 'main-gauche'));
  });

  it('laisse ses rênes sur l’encolure quand ses deux mains sont prises', () => {
    const svg = figurine(cavalier('pretre-guerrier'), 'groupe');
    expect(pivot(svg, 'renes-gauche')).toBe(pivot(svg, 'renes-droite'));
    for (const main of ['main-gauche', 'main-droite']) expect(pivot(svg, 'renes-gauche')).not.toBe(pivot(svg, main));
  });

  it('a une housse qui tranche sur son étoffe', () => {
    for (const etoffe of ['#1d1b1a', '#d8cbb0', '#2c4a8c']) expect(housse(etoffe)).not.toBe(etoffe);
    expect(housse('#2c4a8c')).toBe('#203565');
  });

  it('garde sa hotte, vue de biais', () => {
    const a = cavalier('apothicaire'), hotte = (svg: string) => bords(svg, 'dos');
    expect(hotte(tournee(a)).haut).toBeCloseTo(hotte(figurine(a, 'groupe')).haut, -1);
  });

  it('un halfelin a l’étrier plus haut qu’un homme', () => {
    const pied = (carriere: string) => bords(figurine(cavalier(carriere), 'groupe'), 'jambe-gauche').bas;
    expect(pied('chevaucheur-de-blaireau')).toBeLessThan(pied('soldat') - 5);
  });

  it('étale sa robe sur sa monture, ses pieds en sortent', () => {
    const a = cavalier('nonne'), noms = pieces(figurine(a, 'groupe')), debout = pieces(figurine({ ...a, monture: undefined, deFace: true }, 'groupe'));
    expect(debout).toContain('jambes');
    expect(noms).not.toContain('jambes');
    for (const nom of ['bassin', 'jambe-gauche', 'jambe-droite']) expect(noms, nom).toContain(nom);
  });

  it('monte la bête qu’il chevauche, et non celle que dessine sa tenue', () => {
    const a = cavalier('chevaucheur-de-blaireau'), seul = figurine({ ...a, monture: undefined, deFace: true }, 'groupe');
    expect(pieces(seul)).toContain('monture');
    expect(pieces(figurine(a, 'groupe')).filter((nom) => nom === 'monture')).toHaveLength(1);
    expect(pieces(figurine(a, 'groupe'))).toContain('jambe-gauche');
  });

  it('va à pied sur une bête sans selle', () => {
    const a = { ...cavalier('soldat', sur('loup' as Id<'gardeRobe', 'corps'>)), deFace: true };
    expect(figurine(a, 'groupe')).toBe(figurine({ ...a, monture: undefined }, 'groupe'));
  });
});
