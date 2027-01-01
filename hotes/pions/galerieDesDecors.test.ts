// @vitest-environment jsdom
// MyEdO/game#6457
import { catalogueDuProcessus } from '../../src/data/catalogueDuProcessus';
import { collectionDuCatalogue } from '../../src/data/schemas/catalogue/catalogue';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { props, terrains, vehicles } from '../../src/data';
import { coqueDesPonts, grilleDesPonts } from '../../src/data/schemas/grammaire/carte-ascii';
import { cadreDeLaCoque, cadreDeLEmpreinte } from '../../src/data/schemas/grammaire/svg';
import { sectionsDesDecors } from '../../src/hote/galerieDesDecors';
import { PAGES } from '../../scripts/web/accueil/accueil';
import { monterLaGalerie } from './galerieDesDecors';

const sections = sectionsDesDecors();
const racine = document.createElement('main');
/** Ce que chaque place dessine à son approche : ses plateaux, et ses corps posés dessus. */
const dessins = new Map<Element, { plateaux: number; corps: number }>();
// Chaque place s'approche, se lit et s'éloigne : la galerie entière ne tient pas dans le tas d'un worker.
vi.stubGlobal('IntersectionObserver', class {
  constructor(readonly voir: (vues: { target: Element; isIntersecting: boolean }[]) => void) {}
  observe(target: Element) {
    this.voir([{ target, isIntersecting: true }]);
    dessins.set(target, { plateaux: target.querySelectorAll('svg.plateau-sol').length, corps: target.querySelectorAll('svg.plateau-sol .coque').length });
    this.voir([{ target, isIntersecting: false }]);
  }
});
monterLaGalerie(racine, sections);
afterAll(() => { vi.unstubAllGlobals(); });

/** Ce qu'a dessiné la place de la vignette `v`. */
const dessinDe = (v: Element) => dessins.get(v.querySelector('.plateaux')!);

/** Les ids des vignettes de la section `id`, et ceux qui y sont marqués sans dessin. */
const ids = (id: string) => [...racine.querySelectorAll(`[data-section="${id}"] .decor-de-galerie`)].map((v) => v.querySelector('code')!.textContent);
const sansDessin = (id: string) => [...racine.querySelectorAll(`[data-section="${id}"] .decor-de-galerie`)]
  .filter((v) => v.textContent!.includes('Sans dessin')).map((v) => v.querySelector('code')!.textContent);

/** Les cases du plan des ponts `ponts` se retrouvent-elles après un demi-tour ? Ses caps S et N montrent alors les mêmes couches. */
const symetriqueAuDemiTour = (ponts: readonly string[]): boolean => {
  const { w, h, cases } = grilleDesPonts(ponts);
  const cles = new Set(cases.map((c) => `${c.x},${c.y},${c.z}`));
  return cases.every((c) => cles.has(`${w - 1 - c.x},${h - 1 - c.y},${c.z}`));
};

const structureAppearances = catalogueDuProcessus()['structureAppearance.json'];

describe('la galerie des décors', () => {
  it('montre chaque décor au cap S et au cap E, et marque ceux qui n’ont pas de dessin', () => {
    expect(ids('decors').sort()).toEqual(props.map((p) => p.id).sort());
    expect(sansDessin('decors').sort()).toEqual(props.filter((p) => !p.svg).map((p) => p.id).sort());
    expect([...racine.querySelectorAll('[data-section="decors"] .decor-de-galerie')].every((v) => dessinDe(v)?.plateaux === 2)).toBe(true);
    for (const v of sections.find((s) => s.id === 'decors')!.groupes.flatMap((g) => g.vignettes).filter((v) => !v.sansDessin)) {
      expect(v.plateaux.map((p) => p.decors.map((d) => d.dessin?.miroir)), `${v.id} : tel quel au cap S, retourné au cap E`).toEqual([[false], [true]]);
    }
  });

  it('montre les deux états de chaque porte, le mur, la croisée et la brèche de chaque autre apparence, et l’échelle de celle qui en dessine une, chacun dessiné sur son arête', () => {
    const pieces = (a: (typeof structureAppearances)[number]) => [...(a.door ? ['porte-fermee', 'porte-ouverte'] : ['mur', ...(a.window ? ['fenetre', 'fenetre-close'] : []), 'breche']), ...(a.dessins?.echelle ? ['echelle'] : [])];
    const attendus = structureAppearances.flatMap((a) => pieces(a).flatMap((p) => [`${a.id}--${p}`, ...(a.dessins?.[`${p}--milieu` as 'mur'] ? [`${a.id}--${p}--large`] : [])]));
    expect(ids('aretes')).toEqual(attendus);
    expect(sansDessin('aretes')).toEqual(attendus.filter((cle) => { const [a, p] = cle.split('--'); return !structureAppearances.find((x) => x.id === a)!.dessins?.[p as 'mur']; }));
    for (const v of sections.find((s) => s.id === 'aretes')!.groupes.flatMap((g) => g.vignettes).filter((v) => !v.sansDessin && !v.id.endsWith('--large'))) {
      const [app, piece] = v.id.split('--');
      const dessin = structureAppearances.find((x) => x.id === app)!.dessins![piece as 'mur'];
      const posees = v.plateaux[0].aretes.filter((a) => a.piece === piece);
      expect(posees.length, v.id).toBeGreaterThanOrEqual(2);
      expect(posees.every((a) => a.dessin?.piece === dessin), v.id).toBe(true);
    }
  });

  it('pose une grande porte sur trois arêtes par ses dessins de gauche, du milieu et de droite, le long de chaque axe', () => {
    const larges = sections.find((s) => s.id === 'aretes')!.groupes.flatMap((g) => g.vignettes).filter((v) => v.id.endsWith('--large'));
    expect(larges.length).toBeGreaterThan(0);
    for (const v of larges) {
      const [app, piece] = v.id.split('--');
      const dessins = structureAppearances.find((x) => x.id === app)!.dessins!;
      const places = ['gauche', 'milieu', 'droite'].map((place) => dessins[`${piece}--${place}` as 'mur']);
      const portes = v.plateaux[0].aretes.filter((a) => a.piece === piece);
      expect(portes.filter((a) => a.sens.x !== 0).sort((a, b) => a.milieu.x - b.milieu.x).map((a) => a.dessin?.piece), v.id).toEqual(places);
      expect(portes.filter((a) => a.sens.y !== 0).sort((a, b) => a.milieu.y - b.milieu.y).map((a) => a.dessin?.piece), v.id).toEqual(places);
    }
  });

  it('montre chaque terrain, et marque ceux qui gardent le tracé du plateau', () => {
    expect(ids('terrains').sort()).toEqual(terrains.map((t) => t.id).sort());
    expect(sansDessin('terrains').sort()).toEqual(terrains.filter((t) => !t.motif).map((t) => t.id).sort());
  });

  it('montre chaque navire à plan des ponts aux caps S et N, en blocs, puis sous sa coque dessinée s’il en a une, le cadre exact de ce dessin à son libellé (MyEdO/game#6461)', () => {
    const navires = vehicles.flatMap((v) => { const coque = v.ponts && coqueDesPonts(v.ponts); return coque ? [{ v, coque }] : []; });
    expect(navires.length).toBeGreaterThan(0);
    expect(ids('navires').sort()).toEqual(navires.map(({ v }) => v.id).sort());
    expect(sansDessin('navires').sort()).toEqual(navires.filter(({ v }) => !v.dessins).map(({ v }) => v.id).sort());
    for (const { v, coque } of navires) {
      const vignette = sections.find((s) => s.id === 'navires')!.groupes.flatMap((g) => g.vignettes).find((x) => x.id === v.id)!;
      const { x, y, largeur, hauteur } = cadreDeLaCoque(coque);
      expect(vignette.libelle, v.id).toContain(`« ${x} ${y} ${largeur} ${hauteur} »`);
      expect(vignette.plateaux, v.id).toHaveLength(v.dessins ? 4 : 2);
      const [auSud, auNord] = vignette.plateaux;
      for (const gabarit of [auSud, auNord]) {
        expect(gabarit.coques, `${v.id} : le gabarit sans coque dessinée`).toEqual([]);
        expect(gabarit.cases.some((c) => c && c.z > 0 && c.hauteurM > 0 && c.piedM === 0), `${v.id} : ses ponts en blocs`).toBe(true);
      }
      if (!symetriqueAuDemiTour(v.ponts![0])) expect(auSud.cases.map((c) => c?.z ?? null), `${v.id} : un demi-tour du cap S au cap N`).not.toEqual(auNord.cases.map((c) => c?.z ?? null));
    }
  });

  const corps = [
    { section: 'vehicules', fiches: vehicles.map((v) => ({ ...v, empreinte: v.hull?.footprint ?? 1 })) },
    { section: 'engins', fiches: collectionDuCatalogue('siegeEngines', catalogueDuProcessus()).map((e) => ({ ...e, empreinte: e.siegeFootprint ?? 1 })) },
  ];
  it.each(corps)('montre chaque corps de la section $section entier dessiné aux caps S, E, N et O, retourné aux caps E et O, posé sur le plateau, le cadre de son empreinte à son libellé (MyEdO/game#6491, MyEdO/game#6522)', ({ section, fiches }) => {
    expect(ids(section).sort()).toEqual(fiches.map((v) => v.id).sort());
    expect(sansDessin(section).sort()).toEqual(fiches.filter((v) => !v.vues).map((v) => v.id).sort());
    for (const v of fiches.filter((x) => x.vues)) {
      const vignette = sections.find((s) => s.id === section)!.groupes.flatMap((g) => g.vignettes).find((x) => x.id === v.id)!;
      const { x, y, largeur, hauteur } = cadreDeLEmpreinte(v.empreinte);
      expect(vignette.libelle, v.id).toContain(`« ${x} ${y} ${largeur} ${hauteur} »`);
      expect(vignette.plateaux.map((p) => p.coques.map((c) => [c.dessin.svg, c.dessin.miroir])), v.id)
        .toEqual([[[v.vues!.S, false]], [[v.vues!.S, true]], [[v.vues!.N, false]], [[v.vues!.N, true]]]);
      const figure = [...racine.querySelectorAll(`[data-section="${section}"] .decor-de-galerie`)].find((f) => f.querySelector('code')!.textContent === v.id)!;
      expect(dessinDe(figure)?.corps, v.id).toBe(4);
    }
  });

  it('filtre ses vignettes par libellé ou id', () => {
    const champ = racine.querySelector<HTMLInputElement>('[data-recherche]')!;
    champ.value = props[0].id.toUpperCase();
    champ.dispatchEvent(new Event('input'));
    const visibles = [...racine.querySelectorAll<HTMLElement>('.decor-de-galerie:not([hidden])')];
    expect(visibles.map((v) => v.querySelector('code')!.textContent)).toContain(props[0].id);
    expect(visibles.length).toBeLessThan(racine.querySelectorAll('.decor-de-galerie').length);
  });

  it('se publie au site des pages', () => {
    expect(PAGES).toContainEqual(expect.objectContaining({ dossier: 'decors', construire: 'hotes/pions/decors/construire.mjs' }));
  });
});
