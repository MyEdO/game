// MyEdO/game#7981
import { describe, expect, it } from 'vitest';
import { surLArme } from '../../kit/animation/acteur';
import { ASSAUTS, CHUTE, EMOIS, RECEPTIONS, RELEVE, REVIENT } from '../../kit/animation/assauts';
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

  it('recule ou avance d’un pas en garde sans mettre un genou à terre', () => {
    const genou = (ms: number, vers: number) => { const { allure } = jouer(corps, ms, [[0, 0, 'garde'], [400, vers, 'garde']], { echelle: 1, objet: 'arme' }), J = jambesJouees(corps); return Math.max(...jambesDeProfil(corps, allure)!.map((j, i) => j.ou(J[i].genou)[1])); };
    for (const vers of [-16, -9, 9, 16]) {
      const bas = Array.from({ length: 41 }, (_, i) => genou(i * 10, vers));
      expect(Math.max(...bas) - bas[0]).toBeLessThan(-0.15 * corps.hanche);
    }
  });

  it('tourne la tête avant son corps, d’un côté à l’autre sans revenir en arrière', () => {
    const regards = Array.from({ length: 41 }, (_, i) => { const { vue, versLaGauche, quart = 0, tete = vue === 'profil' ? 1 : quart } = jouer(corps, 800 + i * 10, [[0, 0, 'garde']], { echelle: 1, objet: 'arme', demiTour: 1000 }).allure, sens = versLaGauche ? -1 : 1; return { tete: sens * tete, corps: sens * (vue === 'profil' ? 1 : quart) }; });
    expect([regards[0], regards[40]]).toEqual([{ tete: 1, corps: 1 }, { tete: -1, corps: -1 }]);
    expect(regards.some(({ tete }, i) => i && tete > regards[i - 1].tete + 1e-9)).toBe(false);
    expect(regards.findIndex(({ tete }) => tete < 0)).toBeLessThan(regards.findIndex((r) => r.corps < 0));
  });

  it('frappe de l’épaule, qui passe devant lui sans monter à ses yeux, celle du fond cachée par son dos', () => {
    const { allure } = jouer(corps, 0, [...ASSAUTS.epaule.porte], { echelle: 1, objet: 'arme' }), [fond, pres] = brasPoses(corps, allure)!.map(({ epaule }) => epaule), debout = brasPoses(corps, jouer(corps, 0, [[0, 0, 'garde']], { echelle: 1, objet: 'arme' }).allure)!;
    expect(pres[0]).toBeGreaterThan(debout[1].epaule[0] + 8);
    expect(pres[1]).toBeGreaterThanOrEqual(debout[1].epaule[1]);
    expect(debout[0].epaule[0] - fond[0]).toBeLessThan(6);
  });

  it('bande son arbalète le nez sous la pointe de son pied, qui n’en bouge pas', () => {
    const arbaletrier = chasseur('arbalete'), jeu = tir('arbalete', 0, { x: 0, sens: 1, echelle: 1 }), pied = jambesJouees(arbaletrier)[1].semelle;
    for (const ms of [700, 760, 900, 1000, 1100]) {
      const { allure } = jouer(arbaletrier, ms, jeu, { echelle: 1, ...enMainAuTir('arbalete', ms), aDeux: 1 }), [x, y] = surLArme(arbaletrier, { x: 0, y: 0, echelle: 1 }, allure, arbaletrier.arme!.auDessus), la = appuisDe(arbaletrier, allure)![1].x;
      expect(allure.mains![1].etrier).toBe(true);
      expect(Math.abs(y)).toBeLessThan(3);
      expect(x).toBeGreaterThan(la - 2);
      expect(x).toBeLessThan(la + (pied[1] - pied[0]) / 2);
    }
  });

  it('se retourne en passant ses plumes derrière son chapeau, sans changer de largeur d’un coup', () => {
    const tour = (ms: number) => jouer(corps, ms, [[0, 0, 'debout'], [2000, 0, 'debout']], { echelle: 1, objet: 'arme', demiTour: 1000 }).allure, face = Array.from({ length: 21 }, (_, i) => tour(900 + i * 10));
    expect(face.every(({ vue }) => vue === 'face')).toBe(true);
    /** Ses plumes, vues dans la scène : d'un côté à l'autre, toujours dans le même sens. */
    const plumes = face.map(({ plume, versLaGauche }) => plume! * (versLaGauche ? -1 : 1)), sens = Math.sign(plumes[plumes.length - 1] - plumes[0]);
    expect(plumes.slice(1).every((x, i) => (x - plumes[i]) * sens >= 0)).toBe(true);
    expect(Math.max(...plumes.slice(1).map((x, i) => Math.abs(x - plumes[i])))).toBeLessThan(1);
    expect(tour(880).mince).toBeLessThan(0.85);
    expect(tour(700).mince).toBe(1);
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

/** Le corps du chasseur image par image, tous les 10 ms de `jeu`, de `de` à `a` : son bassin, ses genoux et les bouts de ses pieds, le sol à 0. */
function images(jeu: readonly Temps[], de: number, a: number) {
  const dessin = jambesJouees(corps);
  return Array.from({ length: Math.floor((a - de) / 10) + 1 }, (_, n) => {
    const ms = de + 10 * n, { x, allure } = jouer(corps, ms, jeu, { echelle: 1, objet: 'arme' }), jambes = jambesDeProfil(corps, allure)!;
    const la = (i: number, p: readonly [number, number]) => { const [X, Y] = jambes[i].ou([p[0], p[1]]); return [X + x, -Y] as const; };
    return { ms, bassin: la(1, dessin[1].hanche), genoux: [0, 1].map((i) => la(i, dessin[i].genou)), pieds: [0, 1].map((i) => la(i, [Math.max(...dessin[i].semelle), dessin[i].sol])) };
  });
}


describe('le corps entier, image par image', () => {
  it('ne passe ni un pied ni un genou sous le sol, en tombant, en se relevant, quand on l’enlève du sol ou l’effraie', () => {
    for (const [nom, jeu] of Object.entries({ CHUTE, RELEVE, effroi: EMOIS.effroi, critique: RECEPTIONS.critique })) {
      const bas = Math.min(...images(jeu, 0, jeu[jeu.length - 1][0]).flatMap(({ genoux, pieds }) => [...genoux, ...pieds].map(([, y]) => y)));
      expect(bas, nom).toBeGreaterThan(-0.5);
    }
  });

  it('assis, puis à genoux, se relève sans que son assise saute', () => {
    const [assis] = RELEVE.find(([, , posture]) => posture === 'assis')!, vus = images(RELEVE, assis, RELEVE[RELEVE.length - 1][0]);
    for (const [i, { ms, bassin: [x] }] of vus.entries()) if (i) expect(Math.abs(x - vus[i - 1].bassin[0]), `à ${ms} ms`).toBeLessThan(1);
  });

  it('enlevé par un coup, file d’un trait jusqu’à ce qu’il glisse, sans s’arrêter ni revenir', () => {
    const vus = images(RECEPTIONS.critique, 130, 1000);
    for (const [i, { ms, bassin: [x] }] of vus.entries()) if (i) expect(x, `à ${ms} ms`).toBeLessThan(vus[i - 1].bassin[0]);
  });

  it('effrayé, recule et revient un pied toujours au sol', () => {
    for (const { ms, pieds } of images(EMOIS.effroi, 200, 3000)) expect(Math.min(...pieds.map(([, y]) => y)), `à ${ms} ms`).toBeLessThan(1);
  });

  it('relevé, tient son épée sans qu’elle frétille d’un pas à l’autre, ni quand il retrouve sa garde', () => {
    const c = chasseur('epee');
    for (const [jeu, de] of [[REVIENT, 240], [RELEVE, 2420]] as const) {
      const fin = jeu[jeu.length - 1][0], angles = Array.from({ length: Math.ceil((fin + 500 - de) / 20) }, (_, i) => { const { allure } = jouer(c, de + i * 20, jeu as readonly Temps[], { echelle: 1, objet: 'arme' }); return (((allure.mains![1].angle ?? 0) + (allure.penche ?? 0)) * 180) / Math.PI; });
      let extreme = angles[0], sens = 0, retours = 0;
      for (const v of angles) {
        if (sens && sens * (v - extreme) >= 0) extreme = v;
        else if (Math.abs(v - extreme) > 4) { if (sens) retours++; sens = Math.sign(v - extreme); extreme = v; }
      }
      expect(retours, `depuis ${de} ms`).toBeLessThan(2);
    }
  });

  it('revient à sa place un pied toujours au sol', () => {
    for (const { ms, pieds } of images(REVIENT, 250, 1890)) expect(Math.min(...pieds.map(([, y]) => y)), `à ${ms} ms`).toBeLessThan(1.5);
  });
});
