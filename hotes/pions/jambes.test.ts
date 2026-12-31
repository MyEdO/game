import { describe, expect, it } from 'vitest';
import { jambesSeparees } from './jambes';

const HANCHE = -36;
const DEUX_JAMBES = '<path d="M-9,-36L-11,0H-2L-1,-34ZM1,-34L2,0H11L9,-36Z" fill="#a87" stroke="#111"/>';
const CHAUSSES = '<path d="M-10,-37H10L11,-12H3L0,-30L-3,-12H-11Z" fill="#345" stroke="#111"/>';
const PAGNE = '<path d="M-10,-37H10L12,-22H-12Z" fill="#642" stroke="#111"/>';
const ROBE = '<path d="M-10,-37H10L16,-2H-16Z" fill="#802" stroke="#111"/>';
const pieces = (dessin: string) => new Map(jambesSeparees(dessin, HANCHE).map((p) => [p.nom, p.dessin]));
const abscisses = (dessin: string) => [...dessin.matchAll(/(-?[\d.]+),-?[\d.]+/g)].map(([, x]) => +x);

describe('les jambes d’une figurine de face', () => {
  it('se séparent chacune de son côté', () => {
    const deux = pieces(DEUX_JAMBES);
    expect([...deux.keys()]).toEqual(['jambe-droite', 'jambe-gauche']);
    expect(Math.max(...abscisses(deux.get('jambe-gauche')!))).toBeLessThan(0);
    expect(Math.min(...abscisses(deux.get('jambe-droite')!))).toBeGreaterThan(0);
  });

  it('coupent leurs chausses sur l’axe, sans y tracer de trait', () => {
    const gauche = pieces(DEUX_JAMBES + CHAUSSES).get('jambe-gauche')!;
    expect(Math.max(...abscisses(gauche))).toBeCloseTo(0);
    const trait = /<path d="([^"]*)" stroke="#111"[^>]* fill="none"/.exec(gauche)![1]!;
    expect(trait).not.toContain('Z');
    expect(trait.match(/M/g)).toHaveLength(1);
    expect(gauche).toMatch(/<path d="[^"]*Z" fill="#345"[^>]* stroke="none"/);
  });

  it('laissent un pagne au bassin, par-dessus elles, ou dessous s’il passe sous leurs chausses', () => {
    expect([...pieces(DEUX_JAMBES + PAGNE).keys()]).toEqual(['jambe-droite', 'jambe-gauche', 'bassin']);
    expect([...pieces(DEUX_JAMBES + PAGNE + CHAUSSES).keys()]).toEqual(['bassin', 'jambe-droite', 'jambe-gauche']);
  });

  it('restent d’un bloc sous une robe', () => {
    expect(jambesSeparees(DEUX_JAMBES + ROBE, HANCHE)).toEqual([{ nom: 'jambes', dessin: DEUX_JAMBES + ROBE }]);
  });

  it('en selle, restent chacune de son côté sous leur robe', () => {
    const noms = jambesSeparees(DEUX_JAMBES + ROBE, HANCHE, true);
    expect(noms.map(({ nom }) => nom)).toEqual(['jambe-droite', 'jambe-gauche', 'bassin']);
    expect(noms[2]!.dessin).toContain('#802');
  });
});
