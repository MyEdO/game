/**
 * LE BANC DES GESTES : chaque geste du studio joué en boucle, en grand, par le chasseur de sorcières, premier corps dessiné de
 * trois quarts vêtement par vêtement (`chasseur.json`). Un geste neuf s'y règle avant d'entrer dans une scène ou un combat. MyEdO/game#7981
 */
import { figurineDe } from '../../../src/hote/galerieDesPions';
import { mainAuPoint, mainEnScene, peindreActeur, peindreLaMain, type Place } from '../../kit/animation/acteur';
import { CHUTE, RECEPTIONS, RELEVE } from '../../kit/animation/assauts';
import type { Corps } from '../../kit/animation/corps';
import { RIEN } from '../../kit/animation/enScene';
import { enMarche, porter } from '../../kit/animation/gestes';
import { bourse, carreau, fleche, lanterne, torche } from '../../kit/animation/objets';
import type { Allure, Main, Objet } from '../../kit/animation/pose';
import { jouer, type Temps } from '../../kit/animation/postures';
import type { Scene } from '../../kit/animation/scene';
import { apresLeTir, enMainAuTir, tir, type NomDeTir } from '../../kit/animation/tirs';
import type { Point } from '../../kit/animation/trace';
import { adoucie, fenetre } from '../../kit/peinture';
import { acteurDeTroisQuarts } from '../acteurs';
import dessin from './chasseur.json';

type Toile = CanvasRenderingContext2D;
/** Un geste, peint à l'instant `ms` dans une toile de `l` par `h`. */
export type GesteDuBanc = (ctx: Toile, ms: number, l: number, h: number) => void;
type Arme = 'rien' | 'epee' | 'arc' | 'arbalete' | 'pistolet';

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

/** Peint un plancher sous `large` unités, déroulé de `chemin` ; rend l'échelle, et le sol où se tient qui y joue. */
function plancher(ctx: Toile, l: number, h: number, large: number, chemin = 0): { e: number; sol: number } {
  const e = Math.min(h / 125, l / large), sol = h * 0.5 + 46 * e, pas = 26 * e, x = chemin * e;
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
/** Ce que joue `corps` à `ms`, son `jeu` repris sans fin : son souffle ne saute pas d'une reprise à l'autre. */
const enBoucle = (corps: Corps, ms: number, jeu: readonly Temps[], options: Parameters<typeof jouer>[3]) => { const cycle = jeu[jeu.length - 1][0], de = ms - (ms % cycle); return jouer(corps, ms, depuis(jeu, de), options); };
/** Il joue `jeu` en boucle, à `a` unités du milieu d'un sol large de `large`. */
const joue = (jeu: readonly Temps[], arme: Arme = 'epee', large = 128, a = -(large - 100) / 5): GesteDuBanc => (ctx, ms, l, h) => {
  const c = chasseur(arme), { e, sol } = plancher(ctx, l, h, large), { x, allure } = enBoucle(c, ms, jeu, { echelle: e, ...(arme === 'rien' ? {} : { objet: 'arme' }) });
  peindreActeur(ctx, c, { x: l / 2 + x + a * e, y: sol, echelle: e }, allure);
};
const depuis = (pas: readonly Temps[], de: number): Temps[] => pas.map(([t, ...reste]) => [de + t, ...reste]);
/** Un coup reçu à 900 ms, entre deux gardes, jusqu'à `fin`. */
const recoit = (pas: readonly Temps[], fin = 2200): Temps[] => [[0, 0, 'garde'], ...depuis(pas, 900), [fin, 0, 'garde']];
/** Ce qui part de son arme, et à quelle distance de sa main, en unités. */
const PROJECTILES: Partial<Record<NomDeTir, { objet: Objet; devant: number }>> = { arc: { objet: fleche, devant: 0 }, arbalete: { objet: carreau, devant: 14.5 } };
/** Il tire de son `arme`, ou jette un sort. */
const tire = (nom: NomDeTir, arme: Arme): GesteDuBanc => (ctx, ms, l, h) => {
  const c = chasseur(arme), { e, sol } = plancher(ctx, l, h, 128), depart = 1100, fin = depart + apresLeTir(nom) + 300, t = ms % fin;
  const jeu = [[0, 0, 'garde'], ...tir(nom, depart, { x: 0, sens: 1, echelle: e }), [fin, 0, 'garde']] as const, a = (quand: number) => enBoucle(c, quand, jeu, { echelle: e, ...enMainAuTir(nom, (quand % fin) - depart), aDeux: c.arme?.crosse ? 1 : 0 });
  const { x, allure } = a(ms), place = { x: l / 2 + x - 6 * e, y: sol, echelle: e }, vole = t - depart, projectile = PROJECTILES[nom];
  peindreActeur(ctx, c, place, allure);
  if (!projectile || vole < 0 || vole > 260) return;
  /** Il part d'où il était tenu, dans l'axe qu'il avait. */
  const tenu = a(ms - vole - 1).allure, [X, Y] = mainEnScene(c, place, tenu, 1), arc = mainEnScene(c, place, tenu, 0), angle = nom === 'arc' ? Math.atan2(arc[0] - X, Y - arc[1]) : (tenu.mains![1].angle ?? 0) + (tenu.penche ?? 0), loin = (projectile.devant + 0.55 * vole) * e;
  ctx.save(); ctx.translate(X + Math.sin(angle) * loin, Y - Math.cos(angle) * loin); ctx.scale(e, e); ctx.rotate(angle); projectile.objet(ctx); ctx.restore();
};

const PEND = { arme: [150, 0.84] } as const, LIBRE = { arme: [172, 0.95] } as const;
/** La main du fond de qui reçoit : ouverte devant lui, puis ramenée sous ses yeux. */
const TENDUE = { ...LIBRE, libre: [136, 0.97], hoche: 9 } as const, PRES = { ...LIBRE, libre: [140, 0.76], hoche: 14 } as const;
/** Où pend une bourse posée sur une paume ouverte. */
const SUR_LA_PAUME = [1.8, -9.2] as const;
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
  const { ou: vers } = mainAuPoint(c, ici, a, [px - (dx * Math.cos(penche) - dy * Math.sin(penche)) * e, py + (dx * Math.sin(penche) + dy * Math.cos(penche) - 5 * (1 - descend) - 2.5 * quitte) * e]), ou: Point = [repos[0] + (vers[0] - repos[0]) * tend, repos[1] + (vers[1] - repos[1]) * tend - (posee ? 14 * tend * (1 - tend) : 0)];
  const paume: Main = t < 850 || t > 5900 ? b0 : { ...b0, doigts: 'offerts', angle: 0, ...(posee ? { tient: surLaPaume } : {}) }, prise: Main = !posee || quitte < 0.25 ? { ou, tient: posee ? RIEN : bourse, angle: -(a.penche ?? 0) } : tend > 0.45 ? { ou, doigts: quitte < 0.6 ? 'saisis' : 'ouverts' } : { ou };
  peindreActeur(ctx, c, la, { ...b, mains: [paume, b1] });
  peindreActeur(ctx, c, ici, { ...a, mains: [a0, prise] });
};

const AU_SOL = { arme: [128, 1.02], penche: 56, hoche: -8, bassin: [0.06, 0.47] } as const;
/** Où est la bourse par terre, depuis les pieds de qui la ramasse. */
const LA_BOURSE = [11.1, -10] as const;
const RAMASSE: readonly Temps[] = [[0, 0, 'debout', 'doux', LIBRE], [500, 0, 'debout', 'doux', LIBRE], [1400, 0, 'genou', 'doux', { arme: [150, 0.9] }], [1900, 0, 'genou', 'doux', AU_SOL], [2100, 0, 'genou', 'doux', AU_SOL], [2600, 0, 'genou', 'doux', { arme: [112, 0.7], hoche: 14 }], [3500, 0, 'debout', 'doux', PEND], [4400, 0, 'debout', 'doux', PEND], [5300, 0, 'genou', 'doux', { arme: [128, 0.84] }], [5800, 0, 'genou', 'doux', AU_SOL], [6000, 0, 'genou', 'doux', AU_SOL], [6500, 0, 'genou', 'doux', { arme: [140, 0.86] }], [7400, 0, 'debout', 'doux', LIBRE], [7700, 0, 'debout', 'doux', LIBRE]];
/** Il met un genou à terre, prend une bourse, se relève avec, puis la repose. */
const ramasse: GesteDuBanc = (ctx, ms, l, h) => {
  const c = chasseur('rien'), { e, sol } = plancher(ctx, l, h, 100), t = ms % 7700, x = l / 2 - 6 * e, tenue = t >= 2000 && t < 5900, ouverte = (t > 1600 && t < 2000) || (t >= 5900 && t < 6300);
  const { allure } = enBoucle(c, ms, RAMASSE, { echelle: e }), [m0, m1] = allure.mains!;
  const place: Place = { x, y: sol, echelle: e }, lui: Allure = { ...allure, mains: [m0, tenue ? { ...m1, tient: bourse, angle: -(allure.penche ?? 0) } : ouverte ? { ou: m1.ou, doigts: t > 1920 && t < 5980 ? 'saisis' : 'ouverts' } : m1] };
  peindreActeur(ctx, c, place, lui);
  if (tenue) return;
  ctx.save(); ctx.translate(x + LA_BOURSE[0] * e, sol + LA_BOURSE[1] * e); ctx.scale(e, e); bourse(ctx); ctx.restore();
  if (ouverte) peindreLaMain(ctx, c, place, lui, 1);
};

/** Les gestes du banc, par famille. */
export const GESTES_DU_BANC: Readonly<Record<string, Readonly<Record<string, GesteDuBanc>>>> = {
  Bouger: {
    Marcher: va(PAS), Courir: va(COURSE),
    "S'agenouiller": joue([[0, 0, 'debout'], [500, 0, 'debout'], [1500, 0, 'genou'], [3000, 0, 'genou'], [4000, 0, 'debout'], [4600, 0, 'debout']], 'rien', 100),
  },
  'Se battre': {
    Frapper: joue([[0, 0, 'garde'], [700, 0, 'garde'], [1050, 0, 'elan', 'doux'], [1230, 0, 'fente', 'sec'], [1400, 0, 'suite', 'jete'], [1650, 0, 'suite'], [2150, 0, 'garde'], [2700, 0, 'garde']]),
    Parer: joue(recoit(RECEPTIONS.pare)), Esquiver: joue(recoit(RECEPTIONS.manque)), Encaisser: joue(recoit(RECEPTIONS.touche)), 'Être projeté': joue(recoit(RECEPTIONS.critique, 3600), 'epee', 140, 12),
    'Tomber, se relever': joue([[0, 0, 'garde'], ...depuis(CHUTE, 500), [2000, -10, 'surLeDos'], ...depuis(RELEVE, 2100), [4200, 0, 'garde']], 'epee', 150, 14),
  },
  Tirer: { Arc: tire('arc', 'arc'), Pistolet: tire('poing', 'pistolet'), Arbalète: tire('arbalete', 'arbalete'), 'Lancer un sort': tire('sort', 'epee') },
  Porter: { 'Donner, reprendre': donne, Ramasser: ramasse, Lanterne: va(PAS, (ms) => [['eclaire', lanterne(ms)], null]), Torche: va(PAS, (ms) => [null, ['torche', torche(ms)]]), "Épée à l'épaule": va(PAS, () => [null, ['epaule', 'arme']], 'epee') },
};

const TOUS = Object.values(GESTES_DU_BANC).flatMap((famille) => Object.entries(famille)), DUREE_MS = 4000;
/** Tous les gestes à la file, chacun sous son nom. */
export const BANC_DES_GESTES: Scene = {
  dureeMs: TOUS.length * DUREE_MS, fixe: 0, mots: TOUS.map(([texte], i) => ({ de: i * DUREE_MS, a: (i + 1) * DUREE_MS - 200, texte })),
  peindre: (ctx, ms, { largeur, hauteur }) => { const i = Math.min(TOUS.length - 1, Math.floor(ms / DUREE_MS)); TOUS[i][1](ctx, ms - i * DUREE_MS, largeur, hauteur); },
};
