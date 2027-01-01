/** L’apparence d’une maison du bâti : suie, ossature, retraits, lucarnes. */
import { describe, expect, it } from 'vitest';
import type { Emprise } from '../scene';
import { jugerSousCatalogue } from '../../../data/schemas/catalogue/references';
import { empriseSchema } from '../../../data/schemas/grammaire/bati';
import { batir, cat, maison, type Maison, rectangle } from '../../../bati.testkit';

describe('l’apparence d’une maison', () => {
  const habillee = (id: string, x: number, champs: Partial<Maison>) => {
    const e = maison(id, rectangle(x, 4, x + 9, 16), []);
    return { ...e, batisseur: { ...(e.batisseur as Maison), h: 6.4, rise: 5.4, ...champs } };
  };
  const admise = (e: Emprise) => jugerSousCatalogue(cat, () => empriseSchema.safeParse(e).success);
  const toits = (e: Emprise) => batir(40, [e]).lots.filter((l) => l.mat === 'roof').reduce((n, l) => n + l.indices.length, 0);
  const bois = (e: Emprise) => batir(40, [e]).lots.filter((l) => l.mat === 'oak').reduce((n, l) => n + l.indices.length, 0);

  it('noircit de suie le dehors de la maison qui la porte, plus haut que bas, et rien d’autre', () => {
    const suies = (champs: Partial<Maison>) => {
      const par = new Map<number, number>(), { lots } = batir(40, [habillee('usee', 4, champs), habillee('propre', 26, {})]);
      for (const { positions, usures } of lots) if (usures) for (let i = 0; i < usures.length / 4; i++) {
        if (positions[3 * i] > 20) expect([...usures.slice(4 * i, 4 * i + 3)]).toEqual([0, 0, 0]);
        else par.set(Math.round(positions[3 * i + 1]), Math.max(par.get(Math.round(positions[3 * i + 1])) ?? 0, usures[4 * i]));
      }
      return par;
    };
    const forte = suies({ suie: 'forte' }), legere = suies({ suie: 'legere' });
    expect(forte.get(6)).toBeGreaterThan(2 * forte.get(0)!);
    expect(forte.get(6)).toBeGreaterThan(legere.get(6)!);
    expect(suies({}).size).toBe(0);
  });

  it('croise son ossature du motif choisi, et refuse le motif sans ossature', () => {
    const montants = habillee('m', 4, { ossatureBois: 'mortar' }), croix = habillee('m', 4, { ossatureBois: 'mortar', motifDOssature: 'croixDeSaintAndre' });
    expect(bois(croix)).toBeGreaterThan(bois(montants));
    expect(admise(croix)).toBe(true);
    expect(admise(habillee('m', 4, { motifDOssature: 'croixDeSaintAndre' }))).toBe(false);
  });

  it('ouvre au rez-de-chaussée d’une maison à ossature le devant que la rue laisse libre, et n’y touche pas l’étage', () => {
    const mur = (e: Emprise) => batir(40, [e]).lots.flatMap((l) => Array.from({ length: l.positions.length / 3 }, (_, i) => [l.positions[3 * i], l.positions[3 * i + 1], l.positions[3 * i + 2]]))
      .filter(([x, , z]) => x > 5 && x < 12 && Math.abs(z - 4) < 0.35);
    const nue = habillee('m', 4, { ossatureBois: 'mortar', floors: 2 }), libre = { ...nue, devantsLibres: { baie: [0], etroite: [] } };
    const en = (e: Emprise, bas: number, haut: number) => mur(e).filter(([, y]) => y >= bas && y < haut).length;
    expect(en(libre, 0.05, 0.9)).toBeGreaterThan(en(nue, 0.05, 0.9));
    expect(en(libre, 4.8, 6)).toBe(en(nue, 4.8, 6));
    const sansFenetres = habillee('m', 4, { ossatureBois: 'mortar', floors: 2, sansFenetres: true });
    expect(en({ ...sansFenetres, devantsLibres: libre.devantsLibres }, 0, 2.2)).toBe(en(sansFenetres, 0, 2.2));
  });

  it('donne à un étage des murs qui lui sont propres, de bois sur une tour de pierre, et les refuse au-delà de ses niveaux ou deux fois', () => {
    const etage = { niveau: 1, remplissage: 'worn' as const, teinte: '#7d5f45' };
    const planches = (champs: Partial<Maison>) => batir(40, [habillee('m', 4, { ossatureBois: 'mortar', ...champs })]).lots.filter((l) => l.mat === 'worn').reduce((n, l) => n + l.indices.length, 0);
    for (const ossatureBois of ['mortar', undefined] as const) expect(planches({ ossatureBois, mursDeNiveau: [etage] })).toBeGreaterThan(planches({ ossatureBois }));
    expect(admise(habillee('m', 4, { ossatureBois: 'mortar', mursDeNiveau: [etage] }))).toBe(true);
    expect(admise(habillee('m', 4, { mursDeNiveau: [etage] }))).toBe(true);
    expect(admise(habillee('m', 4, { ossatureBois: 'mortar', mursDeNiveau: [{ ...etage, niveau: 9 }] }))).toBe(false);
    expect(admise(habillee('m', 4, { ossatureBois: 'mortar', mursDeNiveau: [etage, etage] }))).toBe(false);
  });

  it('joint un étage de travers au niveau du dessous d’un bout à l’autre du mur, en avant comme en retrait', () => {
    const bords = (retraitM: number, biaisM?: number) => {
      const p = batir(40, [habillee('m', 4, { floors: 3, h: 9.6, story: 3.2, ossatureBois: 'mortar', retraitsDeNiveau: [{ niveau: 1, cote: 0, retraitM, ...(biaisM && { biaisM }) }] })])
        .lots.filter((l) => l.mat === (retraitM > 0 ? 'roof' : 'oak')).flatMap((l) => Array.from(l.positions));
      const pres = p.flatMap((x, i) => i % 3 === 0 && p[i + 1] > 2.6 && p[i + 1] < 3.9 && p[i + 2] < 6 ? [[x, p[i + 2]]] : []);
      return [4, 13].map((bout) => pres.filter(([x]) => Math.abs(x - bout) < 0.7).map(([, z]) => z));
    };
    const [g, d] = bords(-0.5, -0.5), [gd, dd] = bords(-0.5);
    expect(Math.min(...g) - Math.min(...gd)).toBeCloseTo(0, 1);
    expect(Math.min(...dd) - Math.min(...d)).toBeCloseTo(0.5, 1);
    const [r, s] = bords(0.5, 0.5);
    expect(Math.max(...s) - Math.max(...r)).toBeCloseTo(0.5, 1);
  });

  it('couvre le retrait d’un niveau d’un toit de la hauteur voulue, sous le mur qui le domine', () => {
    const e = (hauteurM?: number, niveau = 0) => habillee('m', 4, {
      floors: 3, h: 9.6, story: 3.2, retraitsDeNiveau: [{ niveau: 0, cote: 0, retraitM: -2 }], ...(hauteurM && { toitsDeRetrait: [{ niveau, hauteurM }] }),
    });
    const points = (m: Emprise) => batir(40, [m]).lots.filter((l) => l.mat === 'roof').flatMap((l) => Array.from({ length: l.positions.length / 3 }, (_, i) => [0, 1, 2].map((k) => l.positions[3 * i + k].toFixed(2)).join()));
    const plat = points(e()), haut = points(e(2.8)).filter((p) => !plat.includes(p)).map((p) => Number(p.split(',')[1]) - 3.2);
    expect(Math.max(...haut)).toBeCloseTo(2.8, 0);
    expect(admise(e(2.8))).toBe(true);
    expect(admise(e(2.8, 2)), 'le dernier niveau porte le toit de la maison').toBe(false);
    expect(admise(e(8)), 'un toit plus haut que le mur qui le domine').toBe(false);
  });

  it.each(['hautesPointues', 'rampantes'] as const)('porte des lucarnes %s sur chaque pan qui s’y prête, quel que soit le tirage, et les refuse sans fenêtres', (lucarnes) => {
    const e = (champs: Partial<Maison>) => ({ ...habillee('l', 4, champs), graine: 4 });
    expect(toits(e({ lucarnes }))).toBeGreaterThan(toits(e({})));
    expect(admise(e({ lucarnes }))).toBe(true);
    expect(admise(e({ lucarnes, sansFenetres: true }))).toBe(false);
  });
});
