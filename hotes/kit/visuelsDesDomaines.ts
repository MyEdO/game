/** Les impacts des Domaines : leurs silhouettes à l'encre, au pied de la cible. */
import { CORPS, type Dessin, type FaiseurDeVisuel, gicler, IVOIRE, type Point, ROND, TERRE, retomber } from './encre';
import { adoucie, anneau, bosses, cloche, ENCRE, etoile, fenetre, gerbe, hasard, LUMIERE, melange, pinceau, sortie, tache, trace } from './peinture';

export const TEINTES_DES_VENTS = {
  'gerbe-de-flammes': '#ff5a2a', eblouissement: '#fff6d0', suaires: '#a77bd6', ronces: '#5fd35f',
  foudre: '#5fb8ff', 'poussiere-d-or': '#ffd23f', 'brume-rampante': '#9a9aa8', 'griffes-d-ambre': '#b5651d',
};
const FILS = Object.values(TEINTES_DES_VENTS);

/** Un fil ourlé d'encre, luisant sur sa crête. */
function ruban(ctx: CanvasRenderingContext2D, points: Point[], largeur: number, couleur: string, reflet: string) {
  pinceau(ctx, points, largeur * 1.4, ENCRE);
  pinceau(ctx, points, largeur, couleur);
  pinceau(ctx, points.slice(1, -2), largeur * 0.32, reflet);
}

/** Les fils d’une incantation sur soi quittent la paume et sèment le sort au sol. */
export function deLaMainAuSol(main: Point | undefined, germes: readonly Point[], k: number, couleur: string, dessin: Pick<Dessin, 'dureeMs' | 'peindre'>): Dessin {
  if (!main) return dessin;
  const frappeMs = 320, reflet = melange(couleur, LUMIERE, 0.62);
  return {
    frappeMs,
    dureeMs: frappeMs + dessin.dureeMs,
    peindre(ctx, ms) {
      if (ms >= frappeMs) dessin.peindre(ctx, ms - frappeMs);
      if (ms >= frappeMs + 110) return;
      const u = fenetre(ms, 0, frappeMs), vie = 1 - fenetre(ms, frappeMs, frappeMs + 110);
      for (const [i, [x, y]] of germes.entries()) {
        const fil = Array.from({ length: 9 }, (_, j): Point => {
          const t = Math.max(0, u - (1 - j / 8) * 0.32 * vie), v = adoucie(t);
          return [main[0] + (x - main[0]) * v + (i % 2 ? 1 : -1) * 6 * k * cloche(t), main[1] + (y - main[1]) * v - 10 * k * cloche(t)];
        });
        ruban(ctx, fil, 1.65 * k * vie, couleur, reflet);
        tache(ctx, ...fil[8], 1.75 * k * vie, ROND, reflet, ENCRE);
      }
    },
  };
}

export const VISUELS_DES_DOMAINES = {
  /** Huit fils se croisent en un nœud de lumière puis se délient par les pointes. */
  'tresse-des-vents': (x, pied, { couleur, graine, echelle: k }) => {
    const r = hasard(graine), y = pied - CORPS * k, depart = r() * Math.PI, rayons = bosses(r, 8, 0.45);
    return {
      dureeMs: 1080,
      peindre(ctx, ms) {
        const noue = adoucie(fenetre(ms, 60, 440)), delie = adoucie(fenetre(ms, 530, 1060));
        const epaisseur = 6.5 * k * sortie(fenetre(ms, 0, 100)) * (1 - delie);
        for (const [i, teinte] of FILS.entries()) {
          const axe = depart + i * Math.PI / 4 + 0.65 * noue + 0.4 * delie;
          const points = Array.from({ length: 19 }, (_, j): Point => {
            const t = j / 18, avance = t * sortie(fenetre(ms, 0, 330));
            const rayon = k * (rayons[i] * (47 - 6 * noue + 11 * delie) * (1 - avance) + (1 - noue) * 9 + 20 * delie);
            const angle = axe + 1.8 * avance + (i % 2 ? -1 : 1) * (0.34 * avance + 0.25 * Math.sin(avance * Math.PI * 2 + ms / 200));
            return [x + rayon * Math.cos(angle), y + rayon * Math.sin(angle)];
          });
          ruban(ctx, points, epaisseur, teinte, couleur);
        }
        const coeur = 6 * sortie(fenetre(ms, 0, 230)) + 15 * cloche(fenetre(ms, 320, 610)) + 6 * noue;
        etoile(ctx, x, y, coeur * k * (1 - delie), rayons, couleur, depart + ms / 720);
      },
    };
  },
  /** Deux poignets percent la terre ; leurs phalanges se referment et s'enfoncent à nouveau. */
  'mains-spectrales': (x, pied, { couleur, graine, echelle: k, vers }) => {
    const r = hasard(graine), os = melange(couleur, IVOIRE, 0.63), ombre = melange(couleur, ENCRE, 0.5);
    const mains = [-1, 1].map((cote, i) => ({
      cote, retard: i * 65, haut: 21 + r() * 7, px: x + cote * (23 + r() * 4) * k,
      terre: gerbe(r, 6, { v: [44, 104], t: [1.2, 2.4], ouverture: Math.PI, axe: -Math.PI / 2 }),
    }));
    return deLaMainAuSol(vers, mains.map(({ px }) => [px, pied]), k, couleur, {
      dureeMs: 1100,
      peindre(ctx, ms) {
        for (const { cote, retard, haut, px, terre } of mains) {
          const t = ms - retard, monte = sortie(fenetre(t, 0, 370)), serre = adoucie(fenetre(t, 260, 490)), sombre = adoucie(fenetre(t, 620, 1000));
          const u = monte * (1 - sombre);
          if (u <= 0) continue;
          tache(ctx, px, pied, 13 * k * u, ROND, ombre, ENCRE, 0, 0.3);
          retomber(ctx, terre, px, pied - 3 * k, t / 1000, pied, k, TERRE, 1 - sombre);
          const au = (dx: number, h: number): Point => [px + cote * k * (dx - 0.12 * h * serre) * Math.sqrt(u), pied - k * h * u * 0.86];
          const phalange = (de: Point, a: Point, largeur: number) => {
            const l = largeur * k * Math.sqrt(u);
            trace(ctx, [de, a], l * 1.65, ENCRE);
            trace(ctx, [de, a], l, os);
            tache(ctx, ...a, l * 0.68, ROND, couleur, ENCRE);
          };
          for (const coteDuBras of [-1, 1]) phalange(au(3 * coteDuBras, 0), au(1.7 * coteDuBras, haut - 6), 3.2);
          for (const [i, longueur] of [10, 15, 17, 15, 11].entries()) {
            const base = (i - 2) * 3.6, a = au(base, haut - (i ? 0 : 6));
            const plie = serre * (i ? 1 : 0.35), b = au(base * 1.6 - 4 * plie, haut + longueur * 0.52 - (i ? 0 : 8));
            const c = au(base * 1.65 - 2 - 7 * plie, haut + longueur * 0.84 - 3 * plie - (i ? 0 : 9));
            phalange(au((i - 2) * 0.9, haut - 6), a, 2.5);
            phalange(a, b, 2.3);
            phalange(b, c, 2);
            phalange(c, au(base * 1.7 - 5 - 9 * plie, haut + longueur - 10 * plie - (i ? 0 : 9)), 1.6);
          }
        }
      },
    });
  },
  /** Une paire d'yeux se découvre dans la fumée, glisse de côté et se ferme d'un coup. */
  'yeux-dans-la-brume': (x, pied, { couleur, graine, echelle: k }) => {
    const r = hasard(graine), y = pied - CORPS * k, iris = melange(couleur, '#f8fc65', 0.88);
    const volutes = Array.from({ length: 6 }, (_, i) => ({ a: i * Math.PI / 3, rayon: 17 + r() * 10, phase: r() * 2, retard: r() * 130 }));
    return {
      dureeMs: 920,
      peindre(ctx, ms) {
        for (const { a, rayon, phase, retard } of volutes) {
          const t = fenetre(ms, retard, retard + 770), f = cloche(t);
          if (t <= 0 || t >= 1) continue;
          const points = Array.from({ length: 15 }, (_, j): Point => {
            const u = j / 14, angle = a + t * 1.7 + 2.6 * u, l = rayon * k * (1.45 - u + 0.19 * Math.sin(phase + ms / 150));
            return [x + Math.cos(angle) * l * 1.35, y + Math.sin(angle) * l * 0.75 - 18 * k * (t - 0.5)];
          });
          ruban(ctx, points, 13 * k * f, couleur, melange(couleur, '#b8a7de', 0.38));
        }
        const ouvre = sortie(fenetre(ms, 100, 230)) * (1 - adoucie(fenetre(ms, 525, 605)));
        if (!ouvre) return;
        for (const cote of [-1, 1]) {
          const cx = x + cote * 12 * k, cy = y - 2 * k, decale = 2.6 * k * (adoucie(fenetre(ms, 275, 340)) - 0.5);
          const paupiere: Point[] = [[cx - cote * 10 * k, cy + 3 * k], [cx, cy], [cx + cote * 13 * k, cy - 5 * k]];
          pinceau(ctx, paupiere, 14 * k * ouvre, ENCRE);
          pinceau(ctx, paupiere, 9.5 * k * ouvre, iris);
          tache(ctx, cx + decale, cy - 0.5 * k, 1.6 * k * ouvre, ROND, ENCRE, '', 0, 2);
        }
      },
    };
  },
  /** La lame se lève, s'enroule en crête puis retombe en écume. */
  'lame-d-eau': (x, pied, { couleur, graine, echelle: k, sens }) => {
    const r = hasard(graine), ecume = melange(couleur, '#ffffff', 0.85), fond = melange(couleur, '#05265b', 0.58);
    const gouttes = gerbe(r, 14, { v: [58, 158], t: [1, 2.5], ouverture: 2.2, axe: -Math.PI / 2 });
    const crete = Array.from({ length: 13 }, (_, i) => ({ u: i / 12, taille: 1.5 + r() * 2.7, b: bosses(r, 7, 0.45) }));
    return {
      dureeMs: 1150,
      peindre(ctx, ms) {
        const monte = sortie(fenetre(ms, 0, 400)), brise = adoucie(fenetre(ms, 330, 700)), reste = 1 - fenetre(ms, 700, 1140);
        const amplitude = monte * (1 - brise), cote = sens * k;
        const au = (t: number): Point => {
          const a = -Math.PI + t * (4.7 + 0.8 * brise), rayon = 28 - 17 * t;
          return [x + cote * (6 + 13 * brise + rayon * Math.cos(a) - 15 * (1 - t) ** 4), pied - k * amplitude * (29 + rayon * Math.sin(-a)) * (1 - (1 - t) ** 5)];
        };
        if (amplitude > 0) {
          const points = Array.from({ length: 26 }, (_, j) => au(j / 25));
          pinceau(ctx, points, 30 * k * amplitude, ENCRE);
          pinceau(ctx, points, 27 * k * amplitude, fond);
          pinceau(ctx, points, 21 * k * amplitude, couleur);
          pinceau(ctx, points.slice(2, 21), 9 * k * amplitude, ecume);
          for (const { u, taille, b } of crete) {
            const [px, py] = au(0.39 + 0.61 * u);
            tache(ctx, px, py - 11 * k * amplitude * (1 - u), taille * k * amplitude, b, ecume, ENCRE);
          }
        }
        gicler(ctx, gouttes, x + cote * 12, pied - 42 * k, (ms - 235) / 1000, pied, k, ecume, reste);
        if (ms > 450 && reste > 0) anneau(ctx, x, pied, 39 * k * sortie(fenetre(ms, 450, 975)), 0.3, [[5 * k * reste, fond], [3 * k * reste, ecume]]);
      },
    };
  },
  /** Des filaments sombres et leurs braises aspirés par un œil noir. */
  'vortex-noir': (x, pied, { couleur, graine, echelle: k }) => {
    const r = hasard(graine), y = pied - CORPS * k, bord = melange(couleur, '#ffb2fd', 0.64);
    const filaments = Array.from({ length: 5 }, (_, i) => ({ axe: i * 2 * Math.PI / 5 + r() * 0.33, rayon: 32 + r() * 12 }));
    const braises = gerbe(r, 17, { v: [25, 50], t: [1, 2.2], d: [0, 390] });
    return {
      dureeMs: 970,
      peindre(ctx, ms) {
        const ouvre = sortie(fenetre(ms, 0, 190)), avale = adoucie(fenetre(ms, 450, 940)), vie = ouvre * (1 - avale);
        if (vie <= 0) return;
        for (const { axe, rayon } of filaments) {
          const points = Array.from({ length: 19 }, (_, j): Point => {
            const t = j / 18, a = axe + t * 4.7 - ms / 210, l = k * rayon * (1 - 0.82 * t) * (1 - avale);
            return [x + Math.cos(a) * l, y + Math.sin(a) * l * 0.76];
          });
          ruban(ctx, points, 9 * k * vie, couleur, bord);
        }
        tache(ctx, x, y, 13 * k * vie, ROND, '#10091a', bord, 0, 0.76);
        for (const { a, v, t, d, b } of braises) {
          const u = fenetre(ms, d, d + 490), l = v * k * (1 - u ** 2);
          tache(ctx, x + l * Math.cos(a + 3 * u), y + l * Math.sin(a + 3 * u) * 0.76, t * k * cloche(u), b, LUMIERE, ENCRE);
        }
      },
    };
  },
} satisfies Record<string, FaiseurDeVisuel>;
