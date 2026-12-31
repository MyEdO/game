import { describe, expect, it } from 'vitest';
import { RETOUR_DE_POSE_M } from '../../../data/schemas/piecesDArete';
import { dansLeContour } from '../../../geometry/contour';
import { jugerSousCatalogue } from '../../../data/schemas/catalogue/references';
import { empriseSchema } from '../../../data/schemas/grammaire/bati';
import { atelierDeBati, PERCEE } from './atelier';
import { poserAbri } from './abri';
import { baiesDeTaudis, type BaieDeTaudis } from './baiesDeTaudis';
import { poseDesPignons } from './pignonsEnRuine';
import { porteEnRuine } from './fenetresEnRuine';
import { couvrirDeBardeaux } from './tuilesBranlantes';
import { escaliersEnRuine } from './escaliersEnRuine';
import { piedEnRuine } from './piedEnRuine';
import { lucarneEnRuine, soucheEcroulee } from './toitEnRuine';
import { vantailEnRuine } from '../batiment/porteEnRuine';
import { panEnRuine, sousPenteEnRuine, trousDuPlancher } from './plafondsEnRuine';
import { cat, rectangle, maison, batir, aireDes, type Maison, type Ajout } from '../../../bati.testkit';

describe('une maison délabrée', () => {
  it('jettent une passerelle dans la maison d’en face, si l’un de ses étages est de plain-pied', () => {
    const passerelle = { type: 'passerelle' as const, cote: 2, x: 0, niveau: 1, portee: 5, largeurM: 1.4, escalier: 'gauche' as const, graine: 3 };
    const [sud, loin] = [maison('sud', rectangle(4, 4, 18, 12), [passerelle]), maison('loin', rectangle(4, 40, 18, 48), [])];
    const nord = (story: number) => { const e = maison('nord', rectangle(4, 17, 18, 25), []); return { ...e, batisseur: { ...(e.batisseur as Maison), story } }; };
    const portes = (story: number) => {
      const { plans } = batir(60, [sud, nord(story), loin]);
      return { baies: plans.flatMap((p) => p.planchers.flatMap((c) => c.parois.flatMap((q) => q.baies.filter((b) => b.passage.includes('balcon')).map((b) => `${c.emprise ?? 'tablier'} ${b.passage}`)))), volees: plans.flatMap((p) => p.volees.filter((v) => v.bois).map((v) => [v.bas, v.haut])) };
    };
    const { baies, volees } = portes(3.1);
    expect(baies).toEqual(expect.arrayContaining(['sud sud|balcon-0', 'nord sud|balcon-0-en-face']));
    expect(volees).toEqual([[0, 3.2]]);
    expect(portes(2.8).baies).not.toContain('nord sud|balcon-0-en-face');
    const refusee = (niveau: number) => jugerSousCatalogue(cat, () => empriseSchema.safeParse(maison('sud', rectangle(4, 4, 18, 12), [{ ...passerelle, niveau }]))).success;
    expect([refusee(1), refusee(2)]).toEqual([true, false]);
  });
  it('creusent d’autant de plaies la peau d’un mur qu’il est délabré, jamais celle de son dedans, et n’en font aucune à une brique', () => {
    /** Les m² de `mat` au mur de la rue, à `z`, sous le pignon. */
    const mur = (champs: Partial<Maison>, mat: string, z: number) => {
      const e = maison('taudis', rectangle(10, 10, 26, 20), []), pan = { indices: [] as number[], positions: [] as number[] };
      for (const l of batir(40, [{ ...e, batisseur: { ...(e.batisseur as Maison), genre: 'taudis', sansFenetres: true, soubassementM: 0.5, ...champs } }], [], [{ id: 'taudis', emprises: ['taudis'] }]).lots) {
        if (l.mat !== mat) continue;
        for (let i = 0; i < l.indices.length; i += 3) {
          const tri = [0, 1, 2].map((k) => [0, 1, 2].map((d) => l.positions[3 * l.indices[i + k] + d]));
          if (tri.every((q) => Math.abs(q[2] - z) < 0.001 && q[1] < (e.batisseur as Maison).h + 0.001)) tri.forEach((q) => { pan.indices.push(pan.indices.length); pan.positions.push(...q); });
        }
      }
      return aireDes({ lots: [{ mat, ...pan }] } as never, mat);
    };
    for (const [ossatureBois, mat] of [['worn', 'worn'], ['mortar', 'torchis']] as const) {
      const [saine, legere, forte] = ([undefined, 'legere', 'forte'] as const).map((delabrement) => mur({ ossatureBois, delabrement }, mat, 10));
      expect([legere < saine - 1, forte < legere - 3, forte > 0.6 * saine], `${mat} ${saine} ${legere} ${forte}`).toEqual([true, true, true]);
      // Le dedans d'un taudis n'a pas de soubassement : son enduit entier descend au plancher.
      expect(mur({ ossatureBois, delabrement: 'forte' }, mat, 10 + RETOUR_DE_POSE_M)).toBeCloseTo(mur({ ossatureBois, soubassementM: 0.001 }, mat, 10 + RETOUR_DE_POSE_M), 1);
    }
    expect(mur({ ossatureBois: 'clay', delabrement: 'forte' }, 'clay', 10)).toBeCloseTo(mur({ ossatureBois: 'clay' }, 'clay', 10), 3);
  });
  it('ruinent les fenêtres et les portes que la façade tire, et rien d’une maison saine', () => {
    const rue = (delabrement?: 'legere' | 'forte') => Array.from({ length: 6 }, (_, i) => { const e = maison('taudis' + i, rectangle(10 + 16 * i, 10, 22 + 16 * i, 20), []); return { ...e, batisseur: { ...(e.batisseur as Maison), genre: 'taudis' as const, delabrement } }; });
    const [saine, ruinee] = [undefined, 'forte' as const].map((d) => batir(110, rue(d)));
    expect(aireDes(ruinee, 'lattice')).toBeLessThan(0.7 * aireDes(saine, 'lattice'));
    expect(aireDes(saine, 'linge')).toBe(0);
    expect(aireDes(ruinee, 'linge')).toBeGreaterThan(0);
    const tirees = Array.from({ length: 200 }, (_, i) => porteEnRuine('forte', 'cintree', i));
    expect(new Set(tirees)).toEqual(new Set(['defoncee', 'fortune', 'linteau']));
    expect(new Set(Array.from({ length: 200 }, (_, i) => porteEnRuine('legere', 'cintree', i)))).toEqual(new Set(['fortune', 'cintree']));
  });
  it('dressent une maison délabrée dont un étage recule, quelle que soit sa hauteur d’étage', () => {
    for (const story of [2.8, 2.9, 3.1]) {
      const e = maison('recule', rectangle(10, 10, 20, 18), []), batisseur = { ...(e.batisseur as Maison), genre: 'taudis' as const, floors: 4, story, h: 4 * story, ossatureBois: 'mortar' as const, soubassementM: 0.6, delabrement: 'forte' as const, retraitsDeNiveau: [{ niveau: 0, cote: 0, retraitM: 0.5 }] };
      expect(aireDes(batir(40, [{ ...e, batisseur }]), 'torchis'), String(story)).toBeGreaterThan(50);
    }
  });
  it('donnent à chaque fenêtre d’un taudis délabré sa taille et sa hauteur, hors des ajouts et des poteaux', () => {
    const plan = { floors: 3, story: 3, h: 9.3 }, trou = { type: 'applique' as const, modele: 'trou' as const, cote: 0, x: 0, y: 4.5, z: 0, w: 1.6, h: 1.6, graine: 1 };
    const baies = Array.from({ length: 8 }, (_, i) => baiesDeTaudis(plan, 14, 0, i, [trou])).flat();
    expect(baies.length).toBeGreaterThan(40);
    for (const lue of [(b: BaieDeTaudis) => b.demi, (b: BaieDeTaudis) => b.haut - b.bas, (b: BaieDeTaudis) => b.bas - b.etage * plan.story]) {
      const mesures = baies.map(lue);
      expect(Math.max(...mesures)).toBeGreaterThan(1.35 * Math.min(...mesures));
    }
    for (const b of baies) {
      const panneau = ((7 - b.x) % 1.4) / 1.4;
      expect([b.demi >= 0.25, b.bas > b.etage * 3, b.haut < (b.etage + 1) * 3 - 0.3, panneau * 1.4 - b.demi > 0.15, (1 - panneau) * 1.4 - b.demi > 0.15, Math.abs(b.x) > 0.8 + b.demi || b.etage !== 1], JSON.stringify(b)).toEqual([true, true, true, true, true, true]);
    }
    const grille = { ...trou, modele: 'barreaux' as const, w: 1.25, h: 1.2 };
    expect(baiesDeTaudis(plan, 14, 0, 3, [grille]).find((b) => b.x === 0 && b.etage === 1)!.demi).toBeCloseTo(0.475);
  });
  it('ferment le pignon d’une maison délabrée de planches qui restent sous le toit, manquent et laissent passer le jour', () => {
    const points: [number, number][] = [[-4, 9], [-0.5, 13], [4, 9]], sous = (x: number) => x < -0.5 ? 13 + (8 / 7) * (x + 0.5) : 13 - (8 / 9) * (x + 0.5);
    const pignon = (degre: 'legere' | 'forte', graine: number, baie?: { x: number; bas: number; largeur: number; hauteur: number }) => { const a = atelierDeBati(); a.base(0, 0); poseDesPignons(a).bardage(points, 9, degre, graine, baie); return a.pieces; };
    const aire = (degre: 'legere' | 'forte') => Array.from({ length: 12 }, (_, i) => pignon(degre, i)).flat().filter((p) => p.prim === 'sculpture').reduce((t, { faces: [{ pts }] }) => t + Math.abs(pts.reduce((d, [x, y], i) => d + x * pts[(i + 1) % pts.length][1] - pts[(i + 1) % pts.length][0] * y, 0)) / 2, 0) / 12;
    expect(aire('legere')).toBeLessThan(16.5);
    expect(aire('legere')).toBeGreaterThan(aire('forte'));
    expect(aire('forte')).toBeGreaterThan(11);
    const baie = { x: -0.5, bas: 9.8, largeur: 0.8, hauteur: 1 };
    for (let i = 0; i < 12; i++) for (const { faces: [{ pts }] } of pignon('forte', i, baie).filter((p) => p.prim === 'sculpture')) {
      for (const [x, y] of pts) expect([x >= -4.05 && x <= 4.05, y > 8.7 && y <= sous(x) + 0.03], `${i} ${x} ${y}`).toEqual([true, true]);
      expect(Math.max(...pts.map(([x]) => x)) < -0.9 || Math.min(...pts.map(([x]) => x)) > -0.1 || Math.max(...pts.map(([, y]) => y)) < 9.8 || Math.min(...pts.map(([, y]) => y)) > 10.8, `${i} ${pts}`).toBe(true);
    }
    expect(Array.from({ length: 12 }, (_, i) => pignon('forte', i)).flat().some((p) => p.faces[0].mat === PERCEE)).toBe(true);
  });
  it('percent les cloisons d’une maison délabrée sans en déborder', () => {
    const pan = (degre: 'legere' | 'forte') => { const a = atelierDeBati(); a.base(0, 0); panEnRuine(a, degre, 7, [1, 9, 0, 2.8], 0.12, 'mortar', 0xc4bba6); return a.pieces.flatMap((p) => p.faces); };
    const aire = (degre: 'legere' | 'forte') => pan(degre).filter((f) => f.mat === 'mortar').reduce((s, { pts }) => s + Math.abs(pts.reduce((d, [x, y], i) => d + x * pts[(i + 1) % pts.length][1] - pts[(i + 1) % pts.length][0] * y, 0)) / 2, 0);
    expect(aire('legere')).toBeLessThan(2 * 8 * 2.8 - 0.1);
    expect(aire('forte')).toBeLessThan(aire('legere'));
    for (const [x, y] of pan('forte').filter((f) => f.mat === 'mortar').flatMap((f) => f.pts)) expect([x >= 1 && x <= 9, y >= 0 && y <= 2.8], `${x} ${y}`).toEqual([true, true]);
  });
  it('trouent les planchers loin des murs, et rien d’un plancher trop petit', () => {
    const contour = [{ x: 0, y: 0 }, { x: 9, y: 0 }, { x: 9, y: 7 }, { x: 0, y: 7 }], { contours } = trousDuPlancher(contour, [], 'forte', 3);
    expect(contours.length).toBeGreaterThan(3);
    for (const { x, y } of contours.flat()) expect(Math.min(x, y, 9 - x, 7 - y)).toBeGreaterThan(0.4);
    expect(trousDuPlancher(contour, [contour], 'forte', 3).contours).toEqual([]);
    expect(trousDuPlancher([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }], [], 'forte', 3).contours).toEqual([]);
  });
  it('doublent un versant délabré de voliges disjointes qui regardent la pièce, les mêmes d’un morceau à l’autre', () => {
    const voliges = (...morceaux: [number, number][]) => {
      const a = atelierDeBati(); a.base(0, 0);
      for (const [x0, x1] of morceaux) expect(sousPenteEnRuine(a, [[x0, 5, 0], [x1, 5, 0], [x1, 9, 4], [x0, 9, 4]], [0, 0], 3)).toBe(true);
      return a.pieces.flatMap((p) => p.faces).filter(({ pts }) => pts.every(([, y, z]) => y - z > 4.979 && y - z < 5.001) && Math.max(...pts.map(([x]) => x)) - Math.min(...pts.map(([x]) => x)) > 0.16);
    };
    const normale = ({ pts: [[x0, , z0], [x1, , z1], [x2, , z2]] }: { pts: number[][] }) => (z1 - z0) * (x2 - x0) - (x1 - x0) * (z2 - z0);
    const aire = (faces: ReturnType<typeof voliges>) => faces.reduce((t, { pts }) => t + Math.abs(pts.reduce((d, [x, , z], i) => d + x * pts[(i + 1) % pts.length][2] - pts[(i + 1) % pts.length][0] * z, 0)) / 2, 0);
    const entier = voliges([0, 8]);
    expect(entier.every((f) => normale(f) < 0)).toBe(true);
    expect(aire(entier) / 32).toBeCloseTo(0.9, 1);
    expect(aire(voliges([0, 3], [3, 8]))).toBeCloseTo(aire(entier), 0);
    expect(sousPenteEnRuine(atelierDeBati(), [[0, 5, 0], [4, 5, 0], [4, 5, 4]], [0, 0], 3)).toBe(false);
  });
  describe('taillent dans des bois inégaux', () => {
    const poser = (geste: (a: ReturnType<typeof atelierDeBati>) => void) => { const a = atelierDeBati(); a.base(0, 0); geste(a); return a.pieces.flatMap((p) => p.faces); };
    const couvre = (faces: { pts: number[][] }[], x: number, z: number, bas: number, haut: number) => faces.some(({ pts }) => pts.every(([, y]) => y > bas && y < haut) && dansLeContour({ x, y: z }, pts.map(([X, , Z]) => ({ x: X, y: Z }))));
    const bornes = (faces: { pts: number[][] }[], axe: number) => { const v = faces.flatMap(({ pts }) => pts.map((p) => p[axe])); return [Math.min(...v), Math.max(...v)]; };
    it('des marches qui portent encore toutes le pied, rompues ou non', () => {
      const volee = { longueur: 3, marches: 12, bas: 0, haut: 3, largeur: 1 };
      for (let graine = 0; graine < 12; graine++) {
        const faces = poser((a) => escaliersEnRuine(a, 'forte', graine).marches(volee));
        for (let i = 0; i < 12; i++) for (const z of [-0.4, 0, 0.4]) expect(couvre(faces, (i + 0.24) * 0.25, z, (i + 1) * 0.25 - 0.1, (i + 1) * 0.25 + 0.06), `${graine} ${i} ${z}`).toBe(true);
      }
    });
    it('des bardeaux inégaux qui couvrent le versant, dont manquent plus en ruine', () => {
      const pan = { pts: [[0, 5, 0], [8, 5, 0], [8, 9, 4], [0, 9, 4]] as [number, number, number][], uv: [[0, 0], [8 / 3.3, 0], [8 / 3.3, 5.66 / 3.3], [0, 5.66 / 3.3]] as [number, number][] };
      const couvert = (degre: 'legere' | 'forte') => {
        const faces = poser((a) => couvrirDeBardeaux(a, [pan], 0x806040, degre, 3));
        let pris = 0;
        for (let i = 0; i < 40; i++) for (let j = 0; j < 20; j++) if (couvre(faces, 0.1 + 0.2 * i, 0.1 + 0.195 * j, 4.5, 9.5)) pris++;
        expect(new Set(faces.map((f) => f.hex)).size).toBeGreaterThan(100);
        return pris / 800;
      };
      expect(couvert('legere')).toBeGreaterThan(0.93);
      expect(couvert('forte')).toBeGreaterThan(0.85);
      expect(couvert('forte')).toBeLessThan(couvert('legere'));
    });
    it('des lucarnes au verre tantôt gardé, tantôt perdu, et une souche dont un angle est tombé', () => {
      const lucarne = { demi: 0.8, rive: 0.95, avance: 0.2, egout: 10, faite: 10.7, fond: 2, fondDeRive: 1.2, rampe: 0, largeur: 0.7, bas: 9.2, haut: 9.9 };
      const gardes = Array.from({ length: 40 }, (_, i) => { let garde = false; poser((a) => { garde = lucarneEnRuine(a, lucarne, 'forte', i); }); return garde; });
      expect(new Set(gardes)).toEqual(new Set([true, false]));
      const briques = poser((a) => soucheEcroulee(a, { x: 0, z: 0, w: 0.9, d: 0.7, bas: 12, haut: 13 }, 'clay', 0x8a5040, 3)).filter((f) => f.mat === 'clay');
      const cime = (sx: number, sz: number) => bornes(briques.filter(({ pts }) => pts.every(([x, , z]) => x * sx > 0 && z * sz > 0)), 1)[1], angles = [cime(1, 1), cime(1, -1), cime(-1, 1), cime(-1, -1)];
      expect(Math.max(...angles)).toBeGreaterThan(Math.min(...angles) + 0.3);
      expect(bornes(briques, 1)[1]).toBeLessThanOrEqual(13.001);
    });
    it('un pied de mur et un battant qui tiennent dans leur largeur', () => {
      const pied = poser((a) => piedEnRuine(a, 6, 0, 0.6, 0x999183, 'forte'));
      expect(bornes(pied, 0)[0]).toBeGreaterThan(0);
      expect(bornes(pied, 0)[1]).toBeLessThan(6);
      expect(bornes(pied, 1)[1]).toBeGreaterThan(0.6);
      for (let graine = 0; graine < 12; graine++) {
        const lots = vantailEnRuine(0.9, 2, { suie: 0.5, mousse: 0.5, delabrement: 1, h: 2 }, graine), axe = (k: number) => lots.flatMap((l) => [...l.positions].filter((_, i) => i % 3 === k));
        expect([Math.min(...axe(0)) > -0.47, Math.max(...axe(0)) < 0.47, Math.min(...axe(1)) > -0.05, Math.max(...axe(1)) < 2.01], String(graine)).toEqual([true, true, true, true]);
      }
    });
  });
  it('couchent en travers de la façade un étai dont le pied s’écarte le long du mur', () => {
    const etai = (glissement?: number) => batir(30, [maison('m', rectangle(10, 10, 20, 18), [{ type: 'etai', cote: 0, x: 3, z: 0, hauteurM: 4, portee: 1, ...(glissement && { glissement }) }])]);
    const fers = etai(-4).lots.filter((l) => l.mat === 'iron').flatMap(({ positions: p }) => Array.from({ length: p.length / 3 }, (_, i) => p[3 * i]));
    expect(Math.max(...fers) - Math.min(...fers)).toBeGreaterThan(2.5);
    expect(aireDes(etai(-4), 'iron')).toBeGreaterThan(aireDes(etai(), 'iron') + 1);
  });
  it('dressent contre un mur un logis sous un drap, dont un côté reste ouvert', () => {
    const abri: Ajout = { type: 'abri', cote: 0, x: 0, largeurM: 3, profondeur: 1.8, hauteurM: 2.1, drap: 'gauche', graine: 4 };
    const toile = (drap: 'gauche' | 'droite') => { const a = atelierDeBati(); poserAbri(a, { ...abri, drap } as never); return a.pieces.flatMap((p) => p.faces); };
    const centre = (drap: 'gauche' | 'droite') => { const xs = toile(drap).filter((f) => f.mat === 'linge').flatMap((f) => f.pts.map(([x]) => x)); return xs.reduce((s, x) => s + x, 0) / xs.length; };
    expect(centre('gauche')).toBeLessThan(-0.2);
    expect(new Set(toile('gauche').flatMap((f) => (f.mat === 'linge' ? [f.pts.length] : [])))).toEqual(new Set([3]));
    expect(centre('droite')).toBeGreaterThan(0.2);
    expect(Math.max(...toile('gauche').flatMap((f) => f.pts.map(([, , z]) => z)))).toBeLessThan(2.6);
    expect(aireDes(batir(30, [maison('logis', rectangle(10, 10, 20, 18), [abri])]), 'linge')).toBeGreaterThan(1);
  });
  it('disent à chaque porte le délabrement de sa maison', () => {
    const saine = maison('saine', rectangle(10, 10, 20, 18), []), ruine = maison('ruine', rectangle(30, 10, 40, 18), []);
    const { portes } = batir(60, [saine, { ...ruine, batisseur: { ...(ruine.batisseur as Maison), delabrement: 'forte' } }]);
    expect(new Map(portes.map((p) => [p.emprise, p.delabrement]))).toEqual(new Map([['saine', undefined], ['ruine', 1]]));
  });
});
