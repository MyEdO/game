/**
 * LE BANC DES GESTES : chaque geste du studio joué en boucle, en grand, par le chasseur de sorcières, premier corps dessiné de
 * trois quarts vêtement par vêtement (`chasseur.json`). Un geste neuf s'y règle avant d'entrer dans une scène ou un combat. MyEdO/game#7981
 */
import { figurineDe } from '../../../src/hote/galerieDesPions';
import { mainAuPoint, mainEnScene, peindreActeur, peindreLaMain, type Place } from '../../kit/animation/acteur';
import { ASSAUTS, CHUTE, EMOIS, GARDE_DE, RAGE, RECEPTIONS, RELEVE, RUGIT_MS, type NomDAssaut } from '../../kit/animation/assauts';
import type { Corps } from '../../kit/animation/corps';
import { RIEN } from '../../kit/animation/enScene';
import { enMarche, porter } from '../../kit/animation/gestes';
import { bourse, carreau, fleche, lanterne, torche } from '../../kit/animation/objets';
import type { Allure, Main, Objet } from '../../kit/animation/pose';
import { jouer, saisir, type Joue, type Temps } from '../../kit/animation/postures';
import type { Scene } from '../../kit/animation/scene';
import { apresLeTir, enMainAuTir, tir, type NomDeTir } from '../../kit/animation/tirs';
import type { Point } from '../../kit/animation/trace';
import { type Dessin, PROJECTILES as VOLS, VISUELS } from '../../kit/effets';
import { MARQUES } from '../../kit/etats';
import { adoucie, bosses, etoile, fenetre, hasard } from '../../kit/peinture';
import { acteurDeTroisQuarts } from '../acteurs';
import dessin from './chasseur.json';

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
  const corps = acteurDeTroisQuarts({ ...lui, portee: { ...lui.portee!, portees: [...portees.filter((p) => p.point !== 'main' && p.point !== 'main_libre'), ...poing.filter((p) => p.point === 'main')] } }, dessin);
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
/** Il joue `jeu` en boucle, à `a` unités du milieu d'un sol large de `large`. */
const joue = (jeu: readonly Temps[], arme: Arme = 'epee', large = 128, a = -(large - 100) / 5, devant?: (ctx: Toile, ms: number, place: Place) => void): GesteDuBanc => (ctx, ms, l, h) => {
  const c = chasseur(arme), { e, sol } = plancher(ctx, l, h, large), { x, allure } = enBoucle(c, ms, alEchelle(jeu, e), { echelle: e, ...(arme === 'rien' ? {} : { objet: 'arme' }) });
  const place: Place = { x: l / 2 + x + a * e, y: sol, echelle: e };
  peindreActeur(ctx, c, place, allure);
  devant?.(ctx, ms, place);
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
const PART = 860, ARRIVE = 1935, CHARGE = 0.2, CRI = { colere: 0.9, ouvre: 0.8 } as const, D_ICI = 26, LA = D_ICI + (ARRIVE - PART) * CHARGE;
const court = (corps: Corps, t: number): Allure => { const a: Allure = { ...enMarche(corps, { chemin: (t - PART) * CHARGE, ampleur: 1, vitesse: CHARGE }, false), penche: 0.6, hoche: -0.36, visage: CRI }; return { ...a, mains: porter(corps, a, [null, ['charge', 'arme']]) }; };
/** Il s'élance, court l'arme haute et frappe dans son élan. */
const charge = enChemin(3500, 12, (corps, ms, de) => {
  const t = ms - de;
  if (t >= PART && t < ARRIVE) return { x: D_ICI + (t - PART) * CHARGE, allure: court(corps, t) };
  const avant: readonly Temps[] = [[0, 0, 'garde'], [380, 0, 'garde'], [600, 3, 'garde', 'doux', { penche: 20, bassin: [0.08, 0.16], hoche: -10 }], [PART, D_ICI, 'debout', 'sec', saisir(corps, court(corps, PART))]];
  const apres: readonly Temps[] = [[ARRIVE, LA, 'debout', 'doux', saisir(corps, court(corps, ARRIVE))], [ARRIVE + 170, LA + 38, 'elan', 'vole', { pres: [-0.06], fond: [0.62, 0.2, -12], bassin: [0.04, 0.12], penche: 12, hoche: -8 }], [ARRIVE + 330, LA + 58, 'fente', 'sec'], [ARRIVE + 460, LA + 60, 'fente'], [ARRIVE + 700, LA + 62, 'suite', 'jete'], [ARRIVE + 1150, 12 * LAME, 'garde'], [3500, 12 * LAME, 'garde']];
  return jouer(corps, ms, depuis(t < PART ? avant : apres, de), { echelle: 1, objet: 'arme', ...(t > 600 && t < ARRIVE + 460 ? { visage: CRI } : {}) });
}, 156);
/** Il plonge, roule sur lui-même et se relève en garde. */
const ROULADE: readonly Temps[] = [[0, 0, 'garde'], [600, 0, 'garde'], [800, 8, 'baisse', 'doux', { penche: 48, bassin: [0.06, 0.4], arme: [150, 0.8, 44] }], [900, 22, 'boule', 'doux', { tour: 0.13, bassin: [-0.1, 0.54], libre: [96, 0.86] }], [1020, 45, 'boule', 'doux', { tour: 0.45 }], [1165, 72, 'boule', 'doux', { tour: 0.75, fond: [0.1], pres: [0.02], arme: [150, 0.62, 120] }], [1270, 85, 'baisse', 'doux', { tour: 1, fond: [0.16], pres: [-0.2, 0, 20], penche: 48, bassin: [0, 0.42], arme: [150, 0.8, 44] }], [1420, 97, 'baisse', 'doux', { penche: 40, bassin: [0, 0.4], arme: [150, 0.8, 44] }], [1640, 112, 'garde', 'doux', { fond: [0.26], pres: [-0.24, 0, 10], bassin: [0, 0.22], penche: 24, arme: [140, 0.76, 40] }], [1900, 5 * LAME, 'garde'], [2600, 5 * LAME, 'garde']];
const roule = enChemin(2600, 5, (corps, ms, de) => jouer(corps, ms, depuis(ROULADE, de), { echelle: 1, objet: 'arme' }), 140);
/** Un coup reçu à 900 ms, entre deux gardes, jusqu'à `fin`. */
const recoit = (pas: readonly Temps[], fin = 2200): Temps[] => [[0, 0, 'garde'], ...depuis(pas, 900), [fin, 0, 'garde']];
/** Un coup paré : ça étincelle où les fers se touchent. */
const pare = joue(recoit(RECEPTIONS.pare), 'epee', 128, -5.6, (ctx, ms, { x, y, echelle: e }) => {
  const t = ms % 2200 - 900, eclat = VISUELS.etincelles(x - e, y - 40 * e, { couleur: '#d8d8e0', echelle: 0.7 * e, graine: 4, sens: 1 });
  if (t >= 0 && t < eclat.dureeMs) eclat.peindre(ctx, t);
});
/** Ce qui part de son arme, et à quelle distance de sa main, en unités. */
const PROJECTILES: Partial<Record<NomDeTir, { objet: Objet; devant: number }>> = { arc: { objet: fleche, devant: 0 }, arbalete: { objet: carreau, devant: 13 } };
/** De combien la corde d'un arc au repos se tient de son poing. */
const BANDEE = 7;
const BRANCHES = bosses(hasard(4), 7, 0.4);
/** Il tire de son `arme`, ou jette un sort. */
const tire = (nom: NomDeTir, arme: Arme): GesteDuBanc => (ctx, ms, l, h) => {
  const c = chasseur(arme), { e, sol } = plancher(ctx, l, h, 128), depart = 1100, fin = depart + apresLeTir(nom) + 300, t = ms % fin;
  const jeu = [[0, 0, 'garde'], ...tir(nom, depart, { x: 0, sens: 1, echelle: e }), [fin, 0, 'garde']] as const, a = (quand: number) => enBoucle(c, quand, jeu, { echelle: e, ...enMainAuTir(nom, (quand % fin) - depart), aDeux: c.arme?.crosse ? 1 : 0 });
  const { x, allure } = a(ms), place = { x: l / 2 + x - 6 * e, y: sol, echelle: e }, vole = t - depart, projectile = PROJECTILES[nom];
  peindreActeur(ctx, c, place, allure);
  if (nom === 'poing' && vole >= 0) {
    const [X, Y] = mainEnScene(c, place, a(ms - vole).allure, 1);
    VISUELS['eclair-de-bouche'](X + 20 * e, Y + 21.4 * e, { couleur: '#ffb050', echelle: e, graine: 3, sens: 1 }).peindre(ctx, vole);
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
const RECOIT: readonly Temps[] = [[600, 0, 'debout', 'doux', LIBRE], [1250, 0, 'debout', 'doux', TENDUE], [2300, 0, 'debout', 'doux', TENDUE], [2950, 0, 'debout', 'doux', PRES], [3150, 0, 'debout', 'doux', { ...PRES, libre: [134, 0.77] }], [3350, 0, 'debout', 'doux', PRES], [3900, 0, 'debout', 'doux', PRES], [4550, 0, 'debout', 'doux', TENDUE], [5500, 0, 'debout', 'doux', TENDUE], [6200, 0, 'debout', 'doux', LIBRE]];
const TEND = { ...PEND, penche: 9, hoche: 2, torse: 0.6 } as const;
const DONNE: readonly Temps[] = [[600, 0, 'debout', 'doux', PEND], [1500, 0, 'debout', 'doux', TEND], [2150, 0, 'debout', 'doux', TEND], [2900, 0, 'debout', 'doux', PEND], [4050, 0, 'debout', 'doux', PEND], [4800, 0, 'debout', 'doux', TEND], [5250, 0, 'debout', 'doux', TEND], [6000, 0, 'debout', 'doux', PEND]];
/** L'un pose sa bourse dans la paume de l'autre, qui la soupèse et la rend : la main de qui donne vient à celle de qui reçoit. */
const donne: GesteDuBanc = (ctx, ms, l, h) => {
  const c = chasseur('rien'), { e, sol } = plancher(ctx, l, h, 112), t = ms % 6900, passe = (de: number, a: number) => adoucie(fenetre(t, de, a)), posee = t >= 1900 && t < 4950, [ici, la] = [-ECART, ECART].map((d): Place => ({ x: l / 2 + d * e, y: sol, echelle: e }));
  const joueDe = (jeu: readonly Temps[], versLaGauche: boolean): Allure => jouer(c, ms, jeu.map(([de, ...reste]) => [de + ms - t, ...reste] as Temps), { echelle: e, versLaGauche, graine: versLaGauche ? 2 : 0 }).allure, a = joueDe(DONNE, false), b = joueDe(RECOIT, true), [b0, b1] = b.mains!, [a0, a1] = a.mains!;
  const retour = passe(1980, 2700), tend = passe(700, 1500) - retour + passe(4150, 4800) - passe(5250, 6000), descend = passe(1450, 1850) - passe(5000, 5350), quitte = passe(1950, 2250) - passe(4500, 4850);
  const [px, py] = mainEnScene(c, la, b, 0), penche = b.penche ?? 0, [dx, dy] = SUR_LA_PAUME, repos: Point = [a1.ou[0], a1.ou[1] + 3 * (retour - passe(4150, 4800))];
  const { ou: vers } = mainAuPoint(c, ici, a, [px - (SOUS_LE_POING + dx * Math.cos(penche) - dy * Math.sin(penche)) * e, py + (dx * Math.sin(penche) + dy * Math.cos(penche) - 5 * (1 - descend) - 2.5 * quitte) * e]), ou: Point = [repos[0] + (vers[0] - repos[0]) * tend, repos[1] + (vers[1] - repos[1]) * tend - (posee ? 14 * tend * (1 - tend) : 0)];
  const paume: Main = t < 850 || t > 5900 ? b0 : { ...b0, doigts: 'offerts', angle: 0, ...(posee ? { tient: surLaPaume } : {}) }, prise: Main = !posee || quitte < 0.25 ? { ou, tient: posee ? RIEN : sousLePoing, angle: -(a.penche ?? 0) } : tend > 0.45 ? { ou, doigts: quitte < 0.6 ? 'saisis' : 'ouverts' } : { ou };
  peindreActeur(ctx, c, la, { ...b, mains: [paume, b1] });
  peindreActeur(ctx, c, ici, { ...a, mains: [a0, prise] });
};

/** Le pas en avant, les genoux souples, d'où l'on s'agenouille et d'où l'on se relève. */
const UN_PAS = { fond: [0.42], pres: [-0.6, 0, 34], bassin: [0, 0.2], penche: 12, hoche: 2, arme: [150, 0.92], libre: [150, 0.9] } as const;
const AU_SOL = { fond: [0.32], arme: [124, 1.02], libre: [128, 0.8], penche: 57, hoche: -8, bassin: [0.06, 0.47] } as const;
/** De combien ce pas l'avance. */
const AVANCE = 25;
/** Où est la bourse par terre, depuis les pieds de qui la ramasse. */
const LA_BOURSE = [AVANCE + 13.5, -7.8] as const;
const RAMASSE: readonly Temps[] = [[0, 0, 'debout', 'doux', LIBRE], [500, 0, 'debout', 'doux', LIBRE], [860, AVANCE, 'debout', 'doux', UN_PAS], [1400, AVANCE, 'genou', 'doux', { arme: [150, 0.9] }], [1900, AVANCE, 'genou', 'doux', AU_SOL], [2100, AVANCE, 'genou', 'doux', AU_SOL], [2600, AVANCE, 'genou', 'doux', { arme: [112, 0.7], hoche: 14 }], [3100, AVANCE, 'debout', 'doux', { ...UN_PAS, arme: [140, 0.8] }], [3700, 0, 'debout', 'doux', PEND], [4300, 0, 'debout', 'doux', PEND], [4760, AVANCE, 'debout', 'doux', { ...UN_PAS, arme: [140, 0.8] }], [5300, AVANCE, 'genou', 'doux', { arme: [128, 0.84] }], [5800, AVANCE, 'genou', 'doux', AU_SOL], [6000, AVANCE, 'genou', 'doux', AU_SOL], [6500, AVANCE, 'genou', 'doux', { arme: [140, 0.86] }], [6900, AVANCE, 'debout', 'doux', UN_PAS], [7500, 0, 'debout', 'doux', LIBRE], [7700, 0, 'debout', 'doux', LIBRE]];
/** Il met un genou à terre, prend une bourse, se relève avec, puis la repose. */
const ramasse: GesteDuBanc = (ctx, ms, l, h) => {
  const c = chasseur('rien'), { e, sol } = plancher(ctx, l, h, 100), t = ms % 7700, ici = l / 2 - 16 * e, tenue = t >= 2000 && t < 5900, ouverte = (t > 1600 && t < 2000) || (t >= 5900 && t < 6300);
  const { x: dx, allure } = enBoucle(c, ms, alEchelle(RAMASSE, e), { echelle: e }), x = ici + dx, [m0, m1] = allure.mains!;
  const place: Place = { x, y: sol, echelle: e }, lui: Allure = { ...allure, mains: [m0, tenue ? { ...m1, tient: bourse, angle: -(allure.penche ?? 0) } : ouverte ? { ou: m1.ou, doigts: t > 1920 && t < 5980 ? 'saisis' : 'ouverts' } : m1] };
  peindreActeur(ctx, c, place, lui);
  if (tenue) return;
  ctx.save(); ctx.translate(ici + LA_BOURSE[0] * e, sol + LA_BOURSE[1] * e); ctx.scale(e, e); bourse(ctx); ctx.restore();
  if (ouverte) peindreLaMain(ctx, c, place, lui, 1);
};

/** Il lève son marteau à deux mains, l'abat, et le ramène. */
const aDeuxMains: GesteDuBanc = (ctx, ms, l, h) => {
  const c = chasseur('marteau-de-guerre'), { e, sol } = plancher(ctx, l, h, 164), { x, allure } = enBoucle(c, ms, alEchelle([[0, 0, 'garde'], [600, 0, 'garde'], [790, -0.5, 'garde', 'doux', { arme: [96, 0.66, 4], bassin: [-0.04, 0.12], torse: 0 }], [1020, -1, 'elanHaut'], [1200, -2, 'elanHaut'], [1420, 3, 'abat', 'sec'], [1700, 3, 'abat'], [2250, 0, 'garde'], [2700, 0, 'garde']], e), { echelle: e, objet: 'arme', aDeux: 1 });
  peindreActeur(ctx, c, { x: l / 2 + x - 6 * e, y: sol, echelle: e }, allure);
};
/** Il rugit, le visage tendu. */
const crie: GesteDuBanc = (ctx, ms, l, h) => {
  const c = chasseur('epee'), { e, sol } = plancher(ctx, l, h, 128), t = ms % 2900 - 700, bouche = adoucie(fenetre(t, RUGIT_MS[0], RUGIT_MS[0] + 90)) - adoucie(fenetre(t, RUGIT_MS[1], RUGIT_MS[1] + 160));
  peindreActeur(ctx, c, { x: l / 2 - 6 * e, y: sol, echelle: e }, enBoucle(c, ms, [[0, 0, 'garde'], ...depuis(RAGE, 700), [2900, 0, 'garde']], { echelle: e, objet: 'arme', visage: { colere: bouche, ouvre: bouche } }).allure);
};
/** Ce qui l'émeut le prend, puis il s'en remet : son effet, sa marque et sa garde. */
const COULEURS = { effroi: '#8a70c0', deroute: '#c060c0' } as const;
const eprouve = (emoi: keyof typeof EMOIS): GesteDuBanc => (ctx, ms, l, h) => {
  const c = chasseur('epee'), { e, sol } = plancher(ctx, l, h, 222), t = ms % 4200 - 500, encre = { couleur: COULEURS[emoi], echelle: e, graine: 6, sens: 1 }, x = l / 2, pas = EMOIS[emoi], fin = 500 + pas[pas.length - 1][0];
  const { x: dx, allure } = enBoucle(c, ms, [[0, 0, 'garde'], ...depuis(pas, 500), [Math.max(fin + 1, 3500), 0, GARDE_DE[emoi]], [4200, 0, 'garde']], { echelle: e, objet: 'arme' }), effet: Dessin = VISUELS[emoi](x, sol, { ...encre, echelle: 1.8 * e });
  const joue = t >= 0 && t < effet.dureeMs;
  if (joue) effet.derriere?.(ctx, t);
  peindreActeur(ctx, c, { x: x + dx, y: sol, echelle: e }, allure);
  if (joue) effet.peindre(ctx, t);
  if (t > 1500 && t < 3100) MARQUES[emoi]([x, sol], [x - (emoi === 'effroi' ? 30 * e : 0), sol - (emoi === 'deroute' ? 60 : 52) * e], encre).peindre(ctx, t);
};
/** Debout, il ramène son arme contre lui, puis la dresse vers le ciel. */
const CAMPE = { fond: [0.3], pres: [-0.34] } as const;
const LEVE: readonly Temps[] = [[0, 0, 'debout', 'doux', { ...CAMPE, arme: [128, 0.7, 20] }], [600, 0, 'debout', 'doux', { ...CAMPE, arme: [128, 0.7, 20] }], [960, 0, 'debout', 'doux', { ...CAMPE, bassin: [-0.04, 0.16], penche: 14, hoche: 4, torse: -0.4, arme: [150, 0.8, 72], libre: [150, 0.7] }], [1260, 0, 'brandit', 'jete'], [1700, 0, 'brandit', 'doux', { arme: [-22, 1.2, 6], hoche: 5 }], [2300, 0, 'brandit'], [2900, 0, 'debout', 'doux', { ...CAMPE, arme: [128, 0.7, 20] }], [3300, 0, 'debout', 'doux', { ...CAMPE, arme: [128, 0.7, 20] }]];
/** L'arme baissée le long de lui. */
const BAISSEE = { arme: [150, 0.92, 128], libre: [176, 0.95] } as const;
/** Il baisse son arme, fait demi-tour et se remet en garde. */
const seRetourne: GesteDuBanc = (ctx, ms, l, h) => {
  const c = chasseur('epee'), { e, sol } = plancher(ctx, l, h, 128), t = ms % 5200, tourne = t < 2600, de = ms - (t % 2600);
  peindreActeur(ctx, c, { x: l / 2, y: sol, echelle: e }, jouer(c, ms, depuis([[0, 0, 'garde'], [500, 0, 'garde'], [1000, 0, 'debout', 'doux', BAISSEE], [1400, 0, 'debout', 'doux', BAISSEE], [1950, 0, 'garde'], [2600, 0, 'garde']], de), { echelle: e, objet: 'arme', versLaGauche: !tourne, demiTour: de + 1200 }).allure);
};

/** Les mains posées sur le genou levé. */
const SUR_LE_GENOU = { arme: [126, 0.88], libre: [128, 0.8] } as const;

/** Les gestes du banc, par famille. */
export const GESTES_DU_BANC: Readonly<Record<string, Readonly<Record<string, GesteDuBanc>>>> = {
  Bouger: {
    Marcher: va(PAS), Courir: va(COURSE),
    "S'agenouiller": joue([[0, 0, 'debout'], [500, 0, 'debout'], [960, AVANCE, 'debout', 'doux', UN_PAS], [1500, AVANCE, 'genou', 'doux', SUR_LE_GENOU], [3000, AVANCE, 'genou', 'doux', SUR_LE_GENOU], [3560, AVANCE, 'debout', 'doux', UN_PAS], [4160, 0, 'debout'], [4600, 0, 'debout']], 'rien', 100, -12),
  },
  Frapper: {
    "Coup d'épée": joue([[0, 0, 'garde'], [700, 0, 'garde'], [1050, 0, 'elan', 'doux'], [1230, 0, 'fente', 'sec'], [1400, 0, 'suite', 'jete'], [1650, 0, 'suite'], [2150, 0, 'garde'], [2700, 0, 'garde']]),
    'Grand coup': joue(porte('grandCoup'), 'epee', 150, -8), 'Coup remontant': joue(porte('remontant')), 'Marteau à deux mains': aDeuxMains, Bondir: joue(porte('bond'), 'epee', 140), Charger: charge,
    'Coup de pied': joue(porte('pied')), "Coup d'épaule": joue(porte('epaule')),
  },
  'Se défendre': {
    Parer: pare, Esquiver: joue(recoit(RECEPTIONS.manque)), Rouler: roule, Encaisser: joue(recoit(RECEPTIONS.touche)), 'Être projeté': joue(recoit(RECEPTIONS.critique, 3600), 'epee', 140, 12),
    'Tomber, se relever': joue([[0, 0, 'garde'], ...depuis(CHUTE, 500), [1240, -14, 'surLeDos', 'tombe'], [2000, -13, 'surLeDos'], ...depuis(RELEVE, 2100), [4200, 0, 'garde']], 'epee', 150, 14),
  },
  Montrer: { Crier: crie, 'Prendre peur': eprouve('effroi'), 'Perdre courage': eprouve('deroute'), "Lever son arme": joue(LEVE, 'epee', 185, 0), 'Se retourner': seRetourne },
  Tirer: { Arc: tire('arc', 'arc'), Pistolet: tire('poing', 'pistolet'), Arbalète: tire('arbalete', 'arbalete'), 'Lancer un sort': tire('sort', 'epee') },
  Porter: { 'Donner, reprendre': donne, Ramasser: ramasse, Lanterne: va(PAS, (ms) => [['eclaire', lanterne(ms)], null]), Torche: va(PAS, (ms) => [null, ['torche', torche(ms)]]), "Épée à l'épaule": va(PAS, () => [null, ['epaule', 'arme']], 'epee') },
};

const TOUS = Object.values(GESTES_DU_BANC).flatMap((famille) => Object.entries(famille)), DUREE_MS = 4000;
/** Tous les gestes à la file, chacun sous son nom. */
export const BANC_DES_GESTES: Scene = {
  dureeMs: TOUS.length * DUREE_MS, fixe: 0, mots: TOUS.map(([texte], i) => ({ de: i * DUREE_MS, a: (i + 1) * DUREE_MS - 200, texte })),
  peindre: (ctx, ms, { largeur, hauteur }) => { const i = Math.min(TOUS.length - 1, Math.floor(ms / DUREE_MS)); TOUS[i][1](ctx, ms - i * DUREE_MS, largeur, hauteur); },
};
