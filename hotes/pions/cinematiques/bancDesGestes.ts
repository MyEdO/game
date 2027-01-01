/**
 * LE BANC DES GESTES : chaque geste du studio joué en boucle, en grand, par le chasseur de sorcières. Un geste neuf s'y règle avant d'entrer dans une scène ou un combat. MyEdO/game#7981
 */
import { figurineDe } from '../../../src/hote/galerieDesPions';
import { mainAuPoint, mainEnScene, peindreActeur, peindreLaMain, type Place, surLArme } from '../../kit/animation/acteur';
import {
  ASSAUTS,
  CHUTE,
  EMOIS,
  RAGE,
  RAGE_A_TERRE,
  RECEPTIONS,
  RELEVE,
  REVIENT,
  RUGIT_MS,
  seTraine,
  type NomDAssaut,
} from '../../kit/animation/assauts';
import type { Corps } from '../../kit/animation/corps';
import { RIEN } from '../../kit/animation/enScene';
import { enMarche, porter } from '../../kit/animation/gestes';
import { bourse, carreau, fleche, lanterne, torche } from '../../kit/animation/objets';
import type { Allure, Main, Objet } from '../../kit/animation/pose';
import { jouer, saisir, type Joue, type Temps } from '../../kit/animation/postures';
import type { Scene } from '../../kit/animation/scene';
import { apresLeTir, enMainAuTir, tir, type NomDeTir } from '../../kit/animation/tirs';
import type { Point } from '../../kit/animation/trace';
import { PROJECTILES as VOLS, VISUELS } from '../../kit/effets';
import { CORPS } from '../../kit/encre';
import { MARQUES } from '../../kit/etats';
import { adoucie, bosses, etoile, fenetre, hasard } from '../../kit/peinture';
import { acteurDe } from '../acteurs';
import { type Dessin } from '../../kit/encre';

type Toile = CanvasRenderingContext2D;
/** Un geste, peint à l'instant `ms` dans une toile de `l` par `h`. */
export type GesteDuBanc = (ctx: Toile, ms: number, l: number, h: number) => void;
type Arme = 'rien' | 'epee' | 'marteau-de-guerre' | 'arc' | 'arbalete' | 'pistolet';

const HUMAIN = { creature: { id: 'humain' }, appearance: { species: 'humain', sex: 'M' } } as Parameters<typeof figurineDe>[1];
const chasseurs = new Map<Arme, Corps>();
/** Le chasseur, son épée au poing, l'arme d'un autre, ou rien. */
export function chasseur(arme: Arme): Corps {
  const connu = chasseurs.get(arme);
  if (connu) return connu;
  const lui = figurineDe('chasseur', { ...HUMAIN, carrieres: { repurgateur: 1 } }), { portees } = lui.portee!;
  const poing = arme === 'epee' ? portees : arme === 'rien' ? [] : figurineDe('arme', { ...HUMAIN, inventaire: { [arme]: true } }).portee!.portees;
  const corps = acteurDe({ ...lui, portee: { ...lui.portee!, portees: [...portees.filter((p) => p.point !== 'main' && p.point !== 'main_libre'), ...poing.filter((p) => p.point === 'main')] } });
  chasseurs.set(arme, corps);
  return corps;
}

/** La largeur d'une lame du plancher, en unités de la figurine. */
const LAME = 26;
/** Peint un plancher sous `large` unités, déroulé de `chemin` ; rend l'échelle, et le sol où se tient qui y joue. */
function plancher(ctx: Toile, l: number, h: number, large: number, chemin = 0): { e: number; sol: number } {
  const e = Math.min(h / Math.max(125, large * 0.8), l / large), sol = h * 0.5 + 46 * e, pas = LAME * e, x = chemin * e;
  ctx.fillStyle = '#d8cdb8'; ctx.fillRect(0, 0, l, h); ctx.fillStyle = '#b9ab90'; ctx.fillRect(0, sol - 4 * e, l, h);
  ctx.strokeStyle = '#a19274'; ctx.lineWidth = 0.7 * e;
  for (let k = -1; k < l / pas + 2; k++) { const X = k * pas - (((x % pas) + pas) % pas); ctx.beginPath(); ctx.moveTo(X + 6 * e, sol - 4 * e); ctx.lineTo(X - 14 * e, h); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(0, sol - 4 * e); ctx.lineTo(l, sol - 4 * e); ctx.stroke();
  return { e, sol };
}

/** Le pas et la course, en unités de la figurine par seconde. */
const PAS = 46, COURSE = 190;
/** Il va à `vitesse` sur place, le sol défilant sous lui, les mains à ce que dit `occupe`. */
const va = (vitesse: number, occupe: (ms: number) => Parameters<typeof porter>[2] = () => [null, null], arme: Arme = 'rien'): GesteDuBanc => (ctx, ms, l, h) => {
  const c = chasseur(arme), chemin = (vitesse * ms) / 1000, { e, sol } = plancher(ctx, l, h, 96, chemin), a = enMarche(c, { chemin, ampleur: 1, vitesse: vitesse / 1000 }, false);
  peindreActeur(ctx, c, { x: l / 2, y: sol, echelle: e }, { ...a, mains: porter(c, a, occupe(ms)) });
};
/** `jeu`, ses places de l'unité de la figurine à l'échelle `e`. */
const alEchelle = (jeu: readonly Temps[], e: number): Temps[] => jeu.map(([t, x, ...reste]) => [t, x * e, ...reste]);
/** Ce que joue `corps` à `ms`, son `jeu` repris sans fin : son souffle ne saute pas d'une reprise à l'autre. */
const enBoucle = (corps: Corps, ms: number, jeu: readonly Temps[], options: Parameters<typeof jouer>[3]) => { const cycle = jeu[jeu.length - 1][0], de = ms - (ms % cycle); return jouer(corps, ms, depuis(jeu, de), options); };
/** Ce qui se peint autour de lui à `ms`, `au` donnant l'abscisse d'une place de son jeu. */
type Alentour = (ctx: Toile, ms: number, place: Place, au: (x: number) => number) => void;
/** Il joue `jeu` en boucle, à `a` unités du milieu d'un sol large de `large`. */
const joue = (jeu: readonly Temps[], arme: Arme = 'epee', large = 128, a = -(large - 100) / 5, devant?: Alentour, derriere?: Alentour): GesteDuBanc => (ctx, ms, l, h) => {
  const c = chasseur(arme), { e, sol } = plancher(ctx, l, h, large), { x, allure } = enBoucle(c, ms, alEchelle(jeu, e), { echelle: e, ...(arme === 'rien' ? {} : { objet: 'arme' }) });
  const place: Place = { x: l / 2 + x + a * e, y: sol, echelle: e };
  const au = (la: number) => l / 2 + (la + a) * e;
  derriere?.(ctx, ms, place, au);
  peindreActeur(ctx, c, place, allure);
  devant?.(ctx, ms, place, au);
};
const depuis = (pas: readonly Temps[], de: number): Temps[] => pas.map(([t, ...reste]) => [de + t, ...reste]);
/** Il porte l'assaut `nom`, entre deux gardes. */
const porte = (nom: NomDAssaut): Temps[] => [[0, 0, 'garde'], ...depuis(ASSAUTS[nom].porte, 1300), [2700, 0, 'garde']];
/** De combien la vue lisse le chemin de qui elle suit, en millisecondes de part et d'autre. */
const SUIVI = [-360, -240, -120, 0, 120, 240, 360] as const;
/** Il avance de `lames` lames de plancher à chaque reprise d'un jeu de `cycle` millisecondes, `ou` à la reprise partie de `de` ; la vue le suit. */
const enChemin = (cycle: number, lames: number, ou: (corps: Corps, ms: number, de: number) => Joue, large = 128): GesteDuBanc => (ctx, ms, l, h) => {
  const c = chasseur('epee'), n = Math.floor(ms / cycle), a = (quand: number): Joue => { const k = Math.floor(quand / cycle), joue = ou(c, quand, k * cycle); return { ...joue, x: joue.x + (k - n) * lames * LAME }; };
  const vue = SUIVI.reduce<number>((somme, d) => somme + a(ms + d).x, 0) / SUIVI.length, { e, sol } = plancher(ctx, l, h, large, vue), { x, allure } = a(ms);
  peindreActeur(ctx, c, { x: l / 2 + (x - vue - 9) * e, y: sol, echelle: e }, allure);
};
/** Sa course, l'épée levée, de `PART` à `ARRIVE` ; ce qu'il crie. */
const PART = 980, ARRIVE = 2055, CHARGE = 0.2, CRI = { colere: 0.9, ouvre: 0.8 } as const, D_ICI = 26, LA = D_ICI + (ARRIVE - PART) * CHARGE;
const court = (corps: Corps, t: number): Allure => { const a: Allure = { ...enMarche(corps, { chemin: (t - PART) * CHARGE, ampleur: 1, vitesse: CHARGE }, false), penche: 0.6, hoche: -0.36, visage: CRI }; return { ...a, mains: porter(corps, a, [null, ['charge', 'arme']]) }; };
/** Il s'élance, court l'arme haute et frappe dans son élan. */
const charge = enChemin(3500, 12, (corps, ms, de) => {
  const t = ms - de;
  if (t >= PART && t < ARRIVE) return { x: D_ICI + (t - PART) * CHARGE, allure: court(corps, t) };
  const avant: readonly Temps[] = [[0, 0, 'garde'], [280, 0, 'garde'], [580, -5, 'garde', 'doux', { penche: -8, bassin: [-0.26, 0.16], hoche: 2, torse: -1, arme: [136, 0.8, 20], fond: [0.44, 0, -8] }], [740, -6, 'garde', 'doux', { penche: 6, bassin: [-0.26, 0.24], hoche: -8, torse: -1, arme: [150, 0.8, 4], fond: [0.46] }], [870, 8, 'debout', 'sec', { fond: [0.52, 0.14, -10], pres: [-0.84, 0, 56], bassin: [0.12, 0.1], penche: 26, hoche: -14, torse: -0.6, arme: [80, 0.94, 2], libre: [150, 0.7] }], [PART, D_ICI, 'debout', 'vole', saisir(corps, court(corps, PART))]];
  const apres: readonly Temps[] = [[ARRIVE, LA, 'debout', 'doux', saisir(corps, court(corps, ARRIVE))], [ARRIVE + 170, LA + 38, 'elan', 'vole', { pres: [-0.06], fond: [0.62, 0.2, -12], bassin: [0.04, 0.12], penche: 12, hoche: -8 }], [ARRIVE + 330, LA + 58, 'fente', 'sec', { pres: [-0.54, 0, 42] }], [ARRIVE + 460, LA + 60, 'fente', 'doux', { pres: [-0.586, 0, 44] }], [ARRIVE + 700, LA + 62, 'suite', 'jete'], [ARRIVE + 1150, 12 * LAME, 'garde'], [3500, 12 * LAME, 'garde']];
  return jouer(corps, ms, depuis(t < PART ? avant : apres, de), { echelle: 1, objet: 'arme', ...(t > 700 && t < ARRIVE + 460 ? { visage: CRI } : {}) });
}, 156);
/** Il plonge, roule sur lui-même et se relève en garde. */
const ROULADE: readonly Temps[] = [[0, 0, 'garde'], [280, 0, 'garde'], [590, 0, 'baisse', 'doux', { fond: [0.44], pres: [-0.5, 0, 6], penche: 34, hoche: -10, bassin: [-0.14, 0.32], arme: [160, 0.7, 128], libre: [112, 0.7] }], [860, 4, 'baisse', 'tombe', { fond: [0.34], pres: [-0.5, 0, 46], penche: 98, hoche: 60, bassin: [0.3, 0.26], arme: [132, 0.62, 96], libre: [54, 0.78] }], [930, 4, 'baisse', 'vole', { fond: [0.34, 0, 26], pres: [-0.3, 0.05, 70], penche: 128, hoche: 114, bassin: [0.5, -0.1], arme: [112, 0.5, 134], libre: [26, 0.66] }], [1060, 52, 'boule', 'vole', { tour: 0.17, bassin: [-0.1, 0.28], arme: [104, 0.42, 172] }], [1125, 63, 'boule', 'vole', { tour: 0.32, arme: [104, 0.42, 172] }], [1190, 75, 'boule', 'vole', { tour: 0.48, arme: [104, 0.42, 172] }], [1270, 90, 'boule', 'vole', { tour: 0.68, hoche: 100, fond: [0.12], pres: [0.02], arme: [136, 0.6, 94] }], [1335, 99, 'baisse', 'vole', { tour: 0.85, fond: [0.24], pres: [0.04], penche: 78, hoche: 66, bassin: [-0.1, 0.46], arme: [146, 0.7, 34] }], [1430, 107.8, 'baisse', 'vole', { tour: 1, fond: [0.34], pres: [0.04, 0, 6], penche: 58, hoche: 16, bassin: [0, 0.38], arme: [150, 0.76, 40] }], [1500, 111.6, 'baisse', 'jete', { fond: [0.24], pres: [-0.06, 0, 14], penche: 46, bassin: [0.02, 0.3], arme: [150, 0.8, 44] }], [1870, 5 * LAME, 'garde', 'doux'], [2300, 5 * LAME, 'garde']];
const roule = enChemin(2300, 5, (corps, ms, de) => jouer(corps, ms, depuis(ROULADE, de), { echelle: 1, objet: 'arme' }), 140);
/** Un coup reçu à 900 ms, entre deux gardes, jusqu'à `fin`. */
const recoit = (pas: readonly Temps[], fin = 2200): Temps[] => [[0, 0, 'garde'], ...depuis(pas, 900), [fin, 0, 'garde']];
/** Un coup paré : ça étincelle où les fers se touchent. */
const pare = joue(recoit(RECEPTIONS.pare), 'epee', 128, -5.6, (ctx, ms, { x, y, echelle: e }) => {
  const t = ms % 2200 - 900, eclat = VISUELS.etincelles(x + 20 * e, y - 42 * e, { couleur: '#d8d8e0', echelle: 0.7 * e, graine: 4, sens: 1 });
  if (t >= 0 && t < eclat.dureeMs) eclat.peindre(ctx, t);
});
/** Ce que dure sa projection, relevé et revenu à sa place. */
const PROJETE_MS = 6670;
/** De combien la poussière d'un corps qui tombe retombe plus vite que celle d'un choc. */
const SE_DISSIPE = 1.9;
/** La poussière qu'il lève à chaque reprise de `cycle` : quand, où et à quelle taille, d'un pied qui dérape ou quitte le sol, puis de son dos qui le touche et rebondit. */
const poudroie = (cycle: number, ...nuages: readonly (readonly [de: number, x: number, taille: number])[]): Alentour => (ctx, ms, { y, echelle: e }, au) => {
  for (const [de, x, taille] of nuages) {
    const t = (ms % cycle - de) * SE_DISSIPE, nuage = VISUELS.poussiere(au(x), y, { couleur: '#b9a88a', echelle: taille * e, graine: de, sens: 1 });
    if (t >= 0 && t < nuage.dureeMs) nuage.peindre(ctx, t);
  }
};
/** Le coup qui l'enlève éclate sur son ventre. */
const enleve: Alentour = (ctx, ms, { y, echelle: e }, au) => {
  const t = (ms % PROJETE_MS - 900) * 1.9, choc = VISUELS.choc(au(6), y - 14 * e, { couleur: '#fff', echelle: 0.62 * e, graine: 2, sens: -1 });
  if (t >= 0 && t < choc.dureeMs) choc.peindre(ctx, t);
};
/** Ce qui part de son arme, et à quelle distance de sa main, en unités. */
const PROJECTILES: Partial<Record<NomDeTir, { objet: Objet; devant: number }>> = { arc: { objet: fleche, devant: 0 }, arbalete: { objet: carreau, devant: 13 } };
/** De combien la corde d'un arc au repos se tient de son poing. */
const BANDEE = 7;
const BRANCHES = bosses(hasard(4), 7, 0.4);
/** De combien le canon d'un pistolet passe au-dessus du poing. */
const AU_DESSUS_DU_POING = 4.6;
/** Il tire de son `arme`, ou jette un sort. */
const tire = (nom: NomDeTir, arme: Arme): GesteDuBanc => (ctx, ms, l, h) => {
  const c = chasseur(arme), { e, sol } = plancher(ctx, l, h, 128), depart = 1100, fin = depart + apresLeTir(nom) + 300, t = ms % fin;
  const jeu = [[0, 0, 'garde'], ...tir(nom, depart, { x: 0, sens: 1, echelle: e }), [fin, 0, 'garde']] as const, a = (quand: number) => enBoucle(c, quand, jeu, { echelle: e, ...enMainAuTir(nom, (quand % fin) - depart), aDeux: c.arme?.crosse ? 1 : 0 });
  const { x, allure } = a(ms), place = { x: l / 2 + x - 6 * e, y: sol, echelle: e }, vole = t - depart, projectile = PROJECTILES[nom];
  peindreActeur(ctx, c, place, allure);
  if (nom === 'poing' && vole >= 0) {
    const auCoup = a(ms - vole), [X, Y] = surLArme(c, { ...place, x: place.x - x + auCoup.x }, auCoup.allure, c.arme!.auDessus);
    VISUELS['eclair-de-bouche'](X, Y + (CORPS - AU_DESSUS_DU_POING) * e, { couleur: '#ffb050', echelle: e, graine: 3, sens: 1 }).peindre(ctx, vole);
  }
  if (nom === 'sort') {
    const [X, Y] = mainEnScene(c, place, vole < 0 ? allure : a(ms - vole).allure, 0), forme = fenetre(vole, -620, -60), lumiere = { couleur: '#9b7bff', echelle: e, graine: 5 };
    if (vole < 0 && forme > 0) etoile(ctx, X + 5 * e, Y - 5 * e, (3 + 7 * forme + 0.8 * Math.sin(ms / 40)) * e, BRANCHES, lumiere.couleur, ms / 160);
    else if (vole >= 0 && vole < 300) VOLS['trait-magique']([X + 12 * e, Y], [l + 60 * e, Y - 4 * e], { ...lumiere, dureeMs: 300, cloche: 0 }).peindre(ctx, vole);
  }
  if (!projectile || vole < 0 || vole > 260) return;
  /** Il part d'où il était tenu, dans l'axe qu'il avait. */
  const tenu = a(ms - vole - 1).allure, [X, Y] = mainEnScene(c, place, tenu, 1), arc = mainEnScene(c, place, tenu, 0), angle = nom === 'arc' ? Math.atan2(arc[0] - X, Y - arc[1]) : (tenu.mains![1].angle ?? 0) + (tenu.penche ?? 0), loin = (nom === 'arc' ? Math.hypot(arc[0] - X, arc[1] - Y) - BANDEE * e : projectile.devant * e) + 1.3 * vole * e;
  ctx.save(); ctx.translate(X + Math.sin(angle) * loin, Y - Math.cos(angle) * loin); ctx.scale(e, e); ctx.rotate(angle); projectile.objet(ctx); ctx.restore();
};

const PEND = { arme: [138, 0.76] } as const, LIBRE = { arme: [172, 0.95] } as const;
/** La main du fond de qui reçoit : ouverte devant lui, puis ramenée sous ses yeux. */
const TENDUE = { ...LIBRE, libre: [146, 0.98], hoche: 11 } as const, PRES = { ...LIBRE, libre: [140, 0.76], hoche: 14 } as const;
/** Où pend une bourse posée sur une paume ouverte. */
const SUR_LA_PAUME = [5, -7.4] as const, SOUS_LE_POING = 0.6;
const sousLePoing: Objet = (ctx) => { ctx.translate(SOUS_LE_POING, 0); bourse(ctx); };
const surLaPaume: Objet = (ctx) => { ctx.translate(...SUR_LA_PAUME); bourse(ctx); };
/** De combien chacun se tient du milieu de l'échange. */
const ECART = 21;
const RECOIT: readonly Temps[] = [[600, 0, 'debout', 'doux', LIBRE], [1250, 0, 'debout', 'doux', TENDUE], [1980, 0, 'debout', 'doux', TENDUE], [2110, 0, 'debout', 'jete', { ...TENDUE, libre: [153, 1], hoche: 17 }], [2400, 0, 'debout', 'doux', TENDUE], [2950, 0, 'debout', 'doux', PRES], [3150, 0, 'debout', 'doux', { ...PRES, libre: [134, 0.77] }], [3350, 0, 'debout', 'doux', PRES], [3900, 0, 'debout', 'doux', PRES], [4550, 0, 'debout', 'doux', TENDUE], [4930, 0, 'debout', 'doux', TENDUE], [5060, 0, 'debout', 'jete', { ...TENDUE, libre: [135, 0.96] }], [5380, 0, 'debout', 'doux', { ...TENDUE, libre: [139, 0.88], hoche: 2, penche: 4 }], [5700, 0, 'debout', 'doux', { ...LIBRE, libre: [152, 0.84], hoche: 2 }], [6200, 0, 'debout', 'doux', LIBRE]];
const TEND = { ...PEND, penche: 9, hoche: 2, torse: 0.6 } as const;
const DONNE: readonly Temps[] = [[600, 0, 'debout', 'doux', PEND], [1500, 0, 'debout', 'doux', TEND], [2150, 0, 'debout', 'doux', TEND], [2900, 0, 'debout', 'doux', PEND], [4050, 0, 'debout', 'doux', PEND], [4800, 0, 'debout', 'doux', TEND], [5250, 0, 'debout', 'doux', TEND], [6000, 0, 'debout', 'doux', PEND]];
/** L'un pose sa bourse dans la paume de l'autre, qui la soupèse et la rend : la main de qui donne vient à celle de qui reçoit. */
const donne: GesteDuBanc = (ctx, ms, l, h) => {
  const c = chasseur('rien'), { e, sol } = plancher(ctx, l, h, 112), t = ms % 6900, passe = (de: number, a: number) => adoucie(fenetre(t, de, a)), posee = t >= 1900 && t < 4950, [ici, la] = [-ECART, ECART].map((d): Place => ({ x: l / 2 + d * e, y: sol, echelle: e }));
  const joueDe = (jeu: readonly Temps[], versLaGauche: boolean): Allure => jouer(c, ms, jeu.map(([de, ...reste]) => [de + ms - t, ...reste] as Temps), { echelle: e, versLaGauche, graine: versLaGauche ? 2 : 0 }).allure, a = joueDe(DONNE, false), b = joueDe(RECOIT, true), [b0, b1] = b.mains!, [a0, a1] = a.mains!;
  const retour = passe(1980, 2700), tend = passe(700, 1500) - retour + passe(4150, 4800) - passe(5250, 6000), descend = passe(1450, 1850) - passe(5000, 5350), quitte = passe(1950, 2250) - passe(4500, 4850);
  const [px, py] = mainEnScene(c, la, b, 0), penche = b.penche ?? 0, [dx, dy] = SUR_LA_PAUME, repos: Point = [a1.ou[0], a1.ou[1] + 3 * (retour - passe(4150, 4800))];
  const { ou: vers } = mainAuPoint(c, ici, a, [px - (SOUS_LE_POING + dx * Math.cos(penche) - dy * Math.sin(penche)) * e, py + (dx * Math.sin(penche) + dy * Math.cos(penche) - 5 * (1 - descend) - 2.5 * quitte) * e]), ou: Point = [repos[0] + (vers[0] - repos[0]) * tend, repos[1] + (vers[1] - repos[1]) * tend - (posee ? 14 * tend * (1 - tend) : 0)];
  const paume: Main = t < 850 || t > 5900 ? b0 : { ...b0, doigts: t > 5200 ? 'laches' : 'offerts', angle: 0, ...(posee ? { tient: surLaPaume } : {}) }, prise: Main = !posee || quitte < 0.25 ? { ou, tient: posee ? RIEN : sousLePoing, angle: -(a.penche ?? 0) } : tend > 0.45 ? { ou, doigts: quitte < 0.6 ? 'saisis' : 'ouverts' } : { ou };
  peindreActeur(ctx, c, la, { ...b, mains: [paume, b1] });
  peindreActeur(ctx, c, ici, { ...a, mains: [a0, prise] });
};

/** Le pas en avant, les genoux souples, d'où l'on s'agenouille et d'où l'on se relève. */
const UN_PAS = { fond: [0.42], pres: [-0.6, 0, 34], bassin: [0, 0.2], penche: 12, hoche: 2, arme: [150, 0.92], libre: [150, 0.9] } as const;
/** Son pas s'arrête devant la bourse. */
const DEVANT_ELLE = { fond: [0.31] } as const;
/** Sa main libre s'appuie sur le genou levé, et l'y laisse tant qu'il n'est pas debout. */
const LE_GENOU = { libre: [154, 0.66] } as const;
const AU_SOL = { ...DEVANT_ELLE, barre: 1, arme: [106, 1.18], libre: [150, 0.42], penche: 52, hoche: -4, bassin: [0.32, 0.5] } as const;
/** De combien ce pas l'avance. */
const AVANCE = 25;
/** Où est la bourse par terre, depuis les pieds de qui la ramasse. */
const LA_BOURSE = [AVANCE + 26, -7.6] as const;
const RAMASSE: readonly Temps[] = [
  [0, 0, 'debout', 'doux', LIBRE], [300, 0, 'debout', 'doux', LIBRE], [560, 0, 'debout', 'doux', { ...LIBRE, hoche: 20, penche: 5 }], [1160, AVANCE, 'debout', 'doux', { ...UN_PAS, ...DEVANT_ELLE, hoche: 16 }],
  [1560, AVANCE, 'genou', 'doux', { ...DEVANT_ELLE, arme: [122, 0.96], ...LE_GENOU, penche: 36, hoche: 6, bassin: [0.1, 0.44] }], [1960, AVANCE, 'genou', 'doux', AU_SOL], [2180, AVANCE, 'genou', 'doux', AU_SOL], [2370, AVANCE, 'genou', 'doux', { ...AU_SOL, arme: [112, 1.02], libre: [152, 0.5], penche: 44, bassin: [0.22, 0.47] }],
  [2720, AVANCE, 'genou', 'doux', { ...DEVANT_ELLE, arme: [116, 0.7], ...LE_GENOU, hoche: 22, penche: 12 }], [2920, AVANCE, 'genou', 'doux', { ...DEVANT_ELLE, arme: [122, 0.72], ...LE_GENOU, hoche: 12, penche: 24, bassin: [0.12, 0.42] }], [3220, AVANCE, 'debout', 'doux', { ...UN_PAS, ...DEVANT_ELLE, penche: 18, arme: [140, 0.8], libre: [164, 0.7] }], [3540, 12, 'debout', 'doux', { fond: [0.62], pres: [-0.287, 0, 10], bassin: [0.1, 0.1], penche: 6, arme: [146, 0.86], libre: [160, 0.92] }], [3900, 0, 'debout', 'doux', PEND], [4120, 0, 'debout', 'doux', PEND],
  [4720, AVANCE, 'debout', 'doux', { ...UN_PAS, ...DEVANT_ELLE, arme: [140, 0.8] }], [5200, AVANCE, 'genou', 'doux', { ...DEVANT_ELLE, arme: [128, 0.84], ...LE_GENOU }], [5680, AVANCE, 'genou', 'doux', AU_SOL], [5900, AVANCE, 'genou', 'doux', AU_SOL], [6380, AVANCE, 'genou', 'doux', { ...DEVANT_ELLE, arme: [140, 0.86], ...LE_GENOU }], [6780, AVANCE, 'debout', 'doux', { ...UN_PAS, ...DEVANT_ELLE }], [7420, 0, 'debout', 'doux', LIBRE], [7620, 0, 'debout', 'doux', LIBRE],
];
/** Il met un genou à terre, prend une bourse, se relève avec, puis la repose. */
const ramasse: GesteDuBanc = (ctx, ms, l, h) => {
  const c = chasseur('rien'), { e, sol } = plancher(ctx, l, h, 100), t = ms % 7620, ici = l / 2 - 16 * e, prise = adoucie(fenetre(t, 2060, 2200)) - adoucie(fenetre(t, 5680, 5820)), tenue = prise === 1, ouverte = !tenue && t > 1660 && t < 6180;
  const { x: dx, allure } = enBoucle(c, ms, alEchelle(RAMASSE, e), { echelle: e }), x = ici + dx, [m0, m1] = allure.mains!;
  const place: Place = { x, y: sol, echelle: e }, lui: Allure = { ...allure, mains: [m0, tenue ? { ...m1, tient: bourse, angle: -(allure.penche ?? 0) } : ouverte ? { ou: m1.ou, doigts: t > 1990 && t < 5860 ? 'saisis' : 'ouverts' } : m1] };
  peindreActeur(ctx, c, place, lui);
  if (tenue) return;
  const [X, Y] = mainEnScene(c, place, lui, 1), [x0, y0] = [ici + LA_BOURSE[0] * e, sol + LA_BOURSE[1] * e];
  ctx.save(); ctx.translate(x0 + (X - x0) * prise, y0 + (Y - y0) * prise); ctx.scale(e, e); bourse(ctx); ctx.restore();
  if (ouverte) peindreLaMain(ctx, c, place, lui, 1);
};

/** Il lève son marteau à deux mains, l'abat, et le ramène. */
const aDeuxMains: GesteDuBanc = (ctx, ms, l, h) => {
  const c = chasseur('marteau-de-guerre'), { e, sol } = plancher(ctx, l, h, 164), { x, allure } = enBoucle(c, ms, alEchelle([[0, 0, 'garde'], [600, 0, 'garde'], [790, -0.5, 'garde', 'doux', { arme: [96, 0.66, 4], bassin: [-0.04, 0.12], torse: 0 }], [1020, -1, 'elanHaut'], [1200, -2, 'elanHaut'], [1420, 3, 'abat', 'sec'], [1700, 3, 'abat'], [2250, 0, 'garde'], [2700, 0, 'garde']], e), { echelle: e, objet: 'arme', aDeux: 1 });
  peindreActeur(ctx, c, { x: l / 2 + x - 6 * e, y: sol, echelle: e }, allure);
};
/** Il rugit, le visage tendu. */
const crie: GesteDuBanc = (ctx, ms, l, h) => {
  const c = chasseur('epee'), { e, sol } = plancher(ctx, l, h, 128), t = ms % 3200 - 700, bouche = adoucie(fenetre(t, RUGIT_MS[0], RUGIT_MS[0] + 90)) - adoucie(fenetre(t, RUGIT_MS[1], RUGIT_MS[1] + 160));
  peindreActeur(ctx, c, { x: l / 2 - 6 * e, y: sol, echelle: e }, enBoucle(c, ms, [[0, 0, 'garde'], ...depuis(RAGE, 700), [3200, 0, 'garde']], { echelle: e, objet: 'arme', visage: { colere: bouche, ouvre: 1.7 * bouche } }).allure);
};
/** Ce qui l'émeut le prend, puis il s'en remet : son effet, sa marque et sa garde. */
const COULEURS = { effroi: '#8a70c0', deroute: '#c060c0' } as const;
/** Il se remet de sa déroute : un pied devant lui, puis debout. */
const SE_REPREND: readonly Temps[] = [[3200, 0, 'prostre'], [3560, 0, 'genou', 'doux', { penche: 24, hoche: 6, arme: [150, 0.86, 110], libre: [140, 0.7] }], [3880, 0, 'garde', 'doux', { pres: [-0.5, 0, 30], bassin: [0.08, 0.2], penche: 20, arme: [130, 0.86, 80] }]];
const eprouve = (emoi: keyof typeof EMOIS): GesteDuBanc => (ctx, ms, l, h) => {
  const c = chasseur('epee'), { e, sol } = plancher(ctx, l, h, 196), t = ms % 4200 - 500, encre = { couleur: COULEURS[emoi], echelle: (emoi === 'effroi' ? 0.5 : 1) * e, graine: 6, sens: 1 }, x = l / 2, pas = EMOIS[emoi], fin = 500 + pas[pas.length - 1][0];
  /** Le cri qui l'effraie vient de qui est devant lui, hors de la vue. */
  const cri = emoi === 'effroi', effet: Dessin = VISUELS[emoi](cri ? l + 14 * e : x, sol, { ...encre, echelle: 1.8 * e, ...(cri ? { sens: -1, vers: [x, sol] } : {}) }), joue = t + (cri ? 480 : 0);
  const { x: dx, allure } = enBoucle(c, ms, [[0, 0, 'garde'], ...depuis(pas, 500), ...(cri ? [[Math.max(fin + 1, 3500), 0, 'garde']] as const : SE_REPREND), [4200, 0, 'garde']], { echelle: e, objet: 'arme' });
  peindreActeur(ctx, c, { x: x + dx, y: sol, echelle: e }, allure);
  if (joue >= 0 && joue < effet.dureeMs) effet.peindre(ctx, joue);
  const [vient, part] = cri ? [1000, 2200] : [1500, 3100];
  if (t < vient || t > part) return;
  ctx.save(); ctx.globalAlpha = Math.min(fenetre(t, vient, vient + 160), 1 - fenetre(t, part - 200, part));
  MARQUES[emoi]([x, sol], [cri ? x + dx + 2 * e : x, sol - (cri ? 59 : 60) * e], encre).peindre(ctx, t);
  ctx.restore();
};
/** Debout, il ramène son arme contre lui, puis la dresse vers le ciel. */
const CAMPE = { fond: [0.3], pres: [-0.34] } as const;
const LEVE: readonly Temps[] = [[0, 0, 'debout', 'doux', { ...CAMPE, arme: [128, 0.7, 20] }], [600, 0, 'debout', 'doux', { ...CAMPE, arme: [128, 0.7, 20] }], [960, 0, 'debout', 'doux', { ...CAMPE, bassin: [-0.04, 0.16], penche: 14, hoche: 4, torse: -0.4, arme: [150, 0.8, 72], libre: [150, 0.7] }], [1230, 0, 'brandit', 'jete', { arme: [-16, 1.32, -8], bassin: [0.08, -0.06], pres: [-0.3, 0, 24], penche: -14 }], [1460, 0, 'brandit', 'doux', { arme: [-6, 1.2, 5], bassin: [0.03, 0.06] }], [1760, 0, 'brandit', 'doux', { arme: [-10, 1.25, 1] }], [2300, 0, 'brandit', 'doux', { arme: [-9, 1.24, 3] }], [2900, 0, 'debout', 'doux', { ...CAMPE, arme: [128, 0.7, 20] }], [3300, 0, 'debout', 'doux', { ...CAMPE, arme: [128, 0.7, 20] }]];
/** L'arme baissée le long de lui. */
const BAISSEE = { fond: [0.3], pres: [-0.3], bassin: [0, 0.1], penche: 6, arme: [150, 0.92, 128], libre: [176, 0.95] } as const;
/** Il baisse son arme, fait demi-tour et se remet en garde. */
const seRetourne: GesteDuBanc = (ctx, ms, l, h) => {
  const c = chasseur('epee'), { e, sol } = plancher(ctx, l, h, 128), t = ms % 5200, tourne = t < 2600, de = ms - (t % 2600);
  peindreActeur(ctx, c, { x: l / 2, y: sol, echelle: e }, jouer(c, ms, depuis([[0, 0, 'garde'], [500, 0, 'garde'], [1120, 0, 'debout', 'doux', BAISSEE], [1300, 0, 'debout', 'doux', BAISSEE], [1720, 0, 'garde', 'doux', { bassin: [-0.02, 0.13], arme: [106, 0.9, 32] }], [1920, 0, 'garde'], [2600, 0, 'garde']], de), { echelle: e, objet: 'arme', versLaGauche: !tourne, demiTour: de + 1200 }).allure);
};

/** Les mains posées sur le genou levé. */
const SUR_LE_GENOU = { arme: [126, 0.88], libre: [152, 0.72] } as const;
const A_GENOUX: readonly Temps[] = [[0, 0, 'debout'], [400, 0, 'debout'], [1040, AVANCE, 'debout', 'doux', UN_PAS], [1460, AVANCE, 'genou', 'tombe', { ...SUR_LE_GENOU, bassin: [0.02, 0.5], penche: 17, hoche: 16 }], [1700, AVANCE, 'genou', 'doux', { ...SUR_LE_GENOU, hoche: 36 }], [2420, AVANCE, 'genou', 'doux', { ...SUR_LE_GENOU, hoche: 36 }], [2780, AVANCE, 'genou', 'doux', SUR_LE_GENOU], [3080, AVANCE, 'genou', 'doux', { ...SUR_LE_GENOU, penche: 24, hoche: -4, bassin: [0.12, 0.42] }], [3520, AVANCE, 'debout', 'doux', { ...UN_PAS, penche: 18 }], [4240, 0, 'debout'], [4600, 0, 'debout']];
/** Il met un genou à terre, baisse la tête et ferme les yeux, puis se relève. */
const sAgenouille: GesteDuBanc = (ctx, ms, l, h) => {
  const c = chasseur('rien'), { e, sol } = plancher(ctx, l, h, 100), t = ms % 4600, clos = adoucie(fenetre(t, 1550, 1750)) - adoucie(fenetre(t, 2450, 2650)), { x, allure } = enBoucle(c, ms, alEchelle(A_GENOUX, e), { echelle: e, visage: { clos } });
  peindreActeur(ctx, c, { x: l / 2 + x - 12 * e, y: sol, echelle: e }, allure);
};

/** Les gestes du banc, par famille. */
export const GESTES_DU_BANC: Readonly<Record<string, Readonly<Record<string, GesteDuBanc>>>> = {
  Bouger: {
    Marcher: va(PAS), Courir: va(COURSE),
    "S'agenouiller": sAgenouille, 'Se traîner à terre': joue([[0, -26, 'surLeDos'], ...depuis(seTraine(1400), 400), [2900, -26, 'surLeDos']]),
  },
  Frapper: {
    "Coup d'épée": joue([[0, 0, 'garde'], [700, 0, 'garde'], [1050, 0, 'elan', 'doux'], [1230, 0, 'fente', 'sec'], [1400, 0, 'suite', 'jete'], [1650, 0, 'suite'], [2150, 0, 'garde'], [2700, 0, 'garde']], 'epee', 156, 2),
    'Grand coup': joue(porte('grandCoup'), 'epee', 168, 0), 'Coup remontant': joue(porte('remontant'), 'epee', 190), 'Coup de pointe': joue(porte('estoc'), 'epee', 162), 'Marteau à deux mains': aDeuxMains, Bondir: joue(porte('bond'), 'epee', 184), Charger: charge,
    'Coup de pied': joue(porte('pied')), "Coup d'épaule": joue(porte('epaule'), 'epee', 172),
  },
  'Se défendre': {
    Parer: pare, Esquiver: joue(recoit(RECEPTIONS.manque)), Rouler: roule, Encaisser: joue(recoit(RECEPTIONS.touche)), 'Être projeté': joue(recoit([...RECEPTIONS.critique, ...depuis(REVIENT, 3640)], PROJETE_MS), 'epee', 240, 62, enleve, poudroie(PROJETE_MS, [1005, 2, 0.5], [1415, -84, 0.85], [1565, -110, 0.85])),
    'Tomber, se relever': joue([[0, 0, 'garde'], [230, 0, 'garde'], [500, 0, 'garde', 'doux', { bassin: [0.2, 0.13], penche: 18, hoche: -7, pres: [-0.5, 0, 14], arme: [98, 0.84, 62], libre: [138, 0.8] }], ...depuis(CHUTE.slice(1), 500), [1700, -26, 'surLeDos'], ...depuis(RELEVE, 1760), [4740, 0, 'garde']], 'epee', 138, 16, undefined, poudroie(4740, [545, 21, 0.45], [915, -10, 0.85], [1060, -36, 0.85])),
  },
  Montrer: { Crier: crie, 'Crier à terre': joue([[0, -26, 'surLeDos'], ...depuis(RAGE_A_TERRE, 500), [2900, -26, 'surLeDos']]), 'Prendre peur': eprouve('effroi'), 'Perdre courage': eprouve('deroute'), "Lever son arme": joue(LEVE, 'epee', 185, 0), 'Se retourner': seRetourne },
  Tirer: { Arc: tire('arc', 'arc'), Pistolet: tire('poing', 'pistolet'), Arbalète: tire('arbalete', 'arbalete'), 'Lancer un sort': tire('sort', 'epee') },
  Porter: { 'Donner, reprendre': donne, Ramasser: ramasse, Lanterne: va(PAS, (ms) => [['eclaire', lanterne(ms)], null]), Torche: va(PAS, (ms) => [null, ['torche', torche(ms, 1, 0.22)]]), "Épée à l'épaule": va(PAS, () => [null, ['epaule', 'arme']], 'epee') },
};

const TOUS = Object.values(GESTES_DU_BANC).flatMap((famille) => Object.entries(famille)), DUREE_MS = 4000;
/** Tous les gestes à la file, chacun sous son nom. */
export const BANC_DES_GESTES: Scene = {
  dureeMs: TOUS.length * DUREE_MS, fixe: 0, mots: TOUS.map(([texte], i) => ({ de: i * DUREE_MS, a: (i + 1) * DUREE_MS - 200, texte })),
  peindre: (ctx, ms, { largeur, hauteur }) => { const i = Math.min(TOUS.length - 1, Math.floor(ms / DUREE_MS)); TOUS[i][1](ctx, ms - i * DUREE_MS, largeur, hauteur); },
};
