import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../../src/data/catalogueDuProcessus';
import { humeurSchema } from '../../src/data/schemas/grammaire/figurine';
import { dessinDeLaCoiffure, dessinDeLaTete } from '../../src/noyau/index';
import { aLHumeur } from './humeurs';

const cat = catalogueDuProcessus();
const TETES = (['humain', 'nain', 'halfling', 'gnome', 'elfe-sylvain', 'haut-elfe'] as const).flatMap((id) => (['M', 'F'] as const).map((sexe) => {
  const { svg, visagesDeFace } = dessinDeLaTete({ id }, cat, sexe);
  return [`${id} ${sexe}`, visagesDeFace?.[0] ?? svg] as const;
}));
/** Les points de chaque trait `nom` de `svg`. */
const points = (svg: string, nom: string) => [...svg.matchAll(new RegExp(`<g data-visage="${nom}">(.*?)</g>`, 'g'))]
  .flatMap(([, s]) => [...s!.matchAll(/[MLQC ](-?[\d.]+),(-?[\d.]+)/g)]).map(([, x, y]) => [Number(x), Number(y)] as const);

describe('l’humeur d’un visage', () => {
  it.each(TETES)('ouvre la bouche de %s sous ses yeux et dans son visage, à chaque humeur', (_, svg) => {
    for (const humeur of humeurSchema.options) {
      const visage = aLHumeur(svg, humeur), bouche = points(visage, 'bouche'), yeux = points(visage, 'oeil');
      expect(visage).not.toMatch(/NaN|Infinity|undefined/);
      expect(bouche.length, humeur).toBeGreaterThan(0);
      expect(Math.min(...bouche.map(([, y]) => y)), humeur).toBeGreaterThan(Math.max(...yeux.map(([, y]) => y)));
      expect(Math.max(...bouche.map(([, y]) => y)), humeur).toBeLessThan(10);
    }
  });

  it('allonge les cils d’une femme et garde ses rides à un homme', () => {
    const traits = (svg: string) => [...svg.matchAll(/<path/g)].length;
    for (const [nom, svg] of TETES) expect(traits(aLHumeur(svg, 'sourit', true)), nom).toBe(traits(aLHumeur(svg, 'sourit')) + 2);
    expect(dessinDeLaTete({ id: 'nain' }, cat, 'M').feminin).toBeUndefined();
    expect(dessinDeLaTete({ id: 'nain' }, cat, 'F').feminin).toBe(true);
  });

  it('ouvre la bouche d’une barbe et garde le reste de son dessin', () => {
    const { svg } = dessinDeLaCoiffure({ id: 'barbe-courte' }, cat), criee = aLHumeur(svg!, 'crie');
    const sansBouche = (s: string) => s.replace(/<g data-visage="bouche">.*?<\/g>/, '');
    expect(criee).not.toBe(svg);
    expect(sansBouche(criee)).toBe(sansBouche(svg!));
  });
});
