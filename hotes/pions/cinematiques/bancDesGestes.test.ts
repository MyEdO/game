// MyEdO/game#7981
import { describe, expect, it } from 'vitest';
import { surLArme } from '../../kit/animation/acteur';
import { ASSAUTS, CHUTE, RECEPTIONS, RELEVE } from '../../kit/animation/assauts';
import { enMarche, porter } from '../../kit/animation/gestes';
import { bourse, fleche, lanterne, pelle, torche } from '../../kit/animation/objets';
import { appuisDe, bassinPose, brasPoses, jambesDeProfil, jambesJouees, longueurDuBras } from '../../kit/animation/pose';
import { jouer, POSTURES, type NomDePosture, type Temps } from '../../kit/animation/postures';
import type { Objet } from '../../kit/animation/pose';
import { enMainAuTir, tir, type NomDeTir } from '../../kit/animation/tirs';
import { chasseur } from './bancDesGestes';

/** Une toile qui retient les traits et les ellipses tracés, sans rien peindre : `haut`, l'étendue de ce qui est dessiné. */
function toile() {
  let echelle = 1; const Y: number[] = [];
  const ctx = new Proxy({} as Record<string, unknown>, {
    get: (_, nom) => nom === 'getTransform' ? () => ({ a: echelle, b: 0, c: 0, d: echelle, e: 0, f: 0 })
      : nom === 'scale' ? (k: number) => { echelle *= k; }
        : nom === 'moveTo' || nom === 'lineTo' ? (_x: number, y: number) => { Y.push(y * echelle); }
          : () => ({ addColorStop() {} }),
    set: () => true,
  });
  return { ctx: ctx as unknown as CanvasRenderingContext2D, haut: () => Math.max(...Y) - Math.min(...Y) };
}
const HOMME_CM = 175, corps = chasseur('epee');
/** La taille d'un objet tenu, en centimètres, à l'échelle du chasseur haut de 1,75 m sans son chapeau. */
const cm = (objet: Objet) => { const t = toile(); objet(t.ctx); return t.haut() * HOMME_CM / -corps.deCote!.visage!.yeux[0][1] * 0.93; };

describe('les objets que tient une main', () => {
  it.each<[string, Objet, number, number]>([['une torche, sans sa flamme', torche(0, 0), 40, 65], ['une lanterne', lanterne(0, 0), 20, 35], ['une bourse', bourse, 12, 25], ['une flèche', fleche, 60, 90], ['une pelle', pelle, 120, 165]])('%s a sa vraie taille à côté de qui la tient', (_nom, objet, min, max) => {
    expect(cm(objet)).toBeGreaterThan(min);
    expect(cm(objet)).toBeLessThan(max);
  });
});

describe('le chasseur de trois quarts', () => {
  const postures = Object.keys(POSTURES) as NomDePosture[];
  it('n’allonge aucun bras, quelle que soit la posture', () => {
    expect(postures.filter((nom) => {
      const { allure } = jouer(corps, 0, [[0, 0, nom]], { echelle: 1, objet: 'arme' });
      return brasPoses(corps, allure)!.some((b, i) => Math.hypot(b.main[0] - b.epaule[0], b.main[1] - b.epaule[1]) > longueurDuBras(corps.deCote!.bras![i]) + 1e-6);
    })).toEqual([]);
  });

  it('garde le bout de son arme au-dessus du sol, quelle que soit la posture', () => {
    const place = { x: 0, y: 0, echelle: 1 };
    expect(postures.filter((nom) => surLArme(corps, place, jouer(corps, 0, [[0, 0, nom]], { echelle: 1, objet: 'arme' }).allure, corps.arme!.auDessus)[1] > 0)).toEqual([]);
  });

  it.each([46, 190])('va, à %i unités par seconde, chaque bras à l’opposé de la jambe de son côté', (vitesse) => {
    const pas = Array.from({ length: 48 }, (_, i) => {
      const a = enMarche(corps, { chemin: i * 5, ampleur: 1, vitesse: vitesse / 1000 }, false);
      return [porter(corps, a, [null, null])![1].ou[0], jambesDeProfil(corps, a)![1].ou(jambesJouees(corps.deCote!)[1].genou)[0]];
    }), [main, genou] = [0, 1].map((k) => pas.reduce((somme, q) => somme + q[k], 0) / pas.length);
    expect(pas.reduce((somme, [x, X]) => somme + (x - main) * (X - genou), 0)).toBeLessThan(0);
  });

  it.each([46, 190])('va, à %i unités par seconde, sans que son bassin ni ses genoux ne tressaillent', (vitesse) => {
    const PAS_MS = 8, suivis = Array.from({ length: 120 }, (_, i) => {
      const a = enMarche(corps, { chemin: vitesse * i * PAS_MS / 1000, ampleur: 1, vitesse: vitesse / 1000 }, false), J = jambesJouees(corps);
      return [bassinPose(corps, a)[1], ...jambesDeProfil(corps, a)!.flatMap((j, k) => j.ou(J[k].genou))];
    });
    /** Le plus fort à-coup d'une courbe : de combien sa vitesse change en un pas. */
    const aCoup = (k: number) => Math.max(...suivis.slice(2).map((q, i) => Math.abs(q[k] - 2 * suivis[i + 1][k] + suivis[i][k])));
    expect(aCoup(0)).toBeLessThan(0.25);
    expect(Math.max(...[1, 2, 3, 4].map(aCoup))).toBeLessThan(0.6);
  });

  it('ne fait sauter ni main ni coude d’une image à l’autre, dans aucun coup ni aucun tir', () => {
    const PAS_MS = 5, saute = (qui: typeof corps, jeu: readonly Temps[], options: (ms: number) => Partial<Parameters<typeof jouer>[3]>) => {
      let avant: number[] | null = null;
      for (let ms = jeu[0][0]; ms <= jeu[jeu.length - 1][0]; ms += PAS_MS) {
        const points = brasPoses(qui, jouer(qui, ms, jeu, { echelle: 1, ...options(ms) }).allure)!.flatMap((b) => [...b.coude, ...b.main]);
        if (avant && points.some((v, i) => Math.abs(v - avant![i]) > 20)) return true;
        avant = points;
      }
      return false;
    };
    const coups: Record<string, readonly Temps[]> = { ...RECEPTIONS, CHUTE, RELEVE, ...Object.fromEntries(Object.entries(ASSAUTS).flatMap(([nom, { porte, recoit }]) => [[`${nom} porté`, porte], [`${nom} reçu`, recoit]])) };
    expect(Object.keys(coups).filter((nom) => saute(corps, coups[nom], () => ({ objet: 'arme' })))).toEqual([]);
    const TIREURS = { arc: 'arc', poing: 'pistolet', epaule: 'arbalete', arbalete: 'arbalete', sort: 'epee' } as const;
    expect((Object.keys(TIREURS) as (keyof typeof TIREURS & NomDeTir)[]).filter((nom) => saute(chasseur(TIREURS[nom]), tir(nom, 800, { x: 0, sens: 1, echelle: 1 }), (ms) => ({ ...enMainAuTir(nom, ms - 800), aDeux: TIREURS[nom as keyof typeof TIREURS] === 'arbalete' ? 1 : 0 })))).toEqual([]);
  });

  it('se relève en passant assis puis accroupi, les pieds au sol', () => {
    for (const nom of ['assis', 'accroupi'] as const) expect(appuisDe(corps, jouer(corps, 0, [[0, 0, nom]], { echelle: 1 }).allure)!.map((pied) => pied.leve ?? 0).every((leve) => Math.abs(leve) < 1e-9)).toBe(true);
  });

  it('vise du canon de son pistolet, et tient son arbalète par la tranche de ses branches', () => {
    const { arme, pieces } = chasseur('pistolet'), traces = (qui: typeof pieces) => qui.find((q) => q.nom === 'arme-droite')!.traces;
    const { points } = traces(pieces).find((t) => t.arme === 'canon')!.lignes[0], bords = points.map(([x, y], i) => { const [X, Y] = points[(i + 1) % points.length]; return [X - x, Y - y]; }).sort((a, b) => Math.hypot(...b) - Math.hypot(...a));
    expect(Math.abs(bords[0][0] * Math.cos(arme!.angle) + bords[0][1] * Math.sin(arme!.angle))).toBeLessThan(1e-6);
    expect(traces(chasseur('arbalete').pieces).some((t) => t.arme === 'branches')).toBe(true);
  });
});
