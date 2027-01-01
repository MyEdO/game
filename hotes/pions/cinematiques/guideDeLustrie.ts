/**
 * « Le guide touristique de la Lustrie » : Tonio, de Belvedere Voyages, filme son groupe, un voyageur de moins à chaque étape, sans
 * jamais se retourner ; ce qu'il a filmé sans le voir finit par sortir de l'image. Idée de Clément, 2026-12-29 : « un peu trop vendeur
 * vue la menace qui s y trouve », « ou un vlog », « une fin à la projet Blair witch », « Ou à la The ring ». Lieux et peuples : le livre
 * de Lustrie (`Source/Lustria`). MyEdO/game#7981
 */
import { peindreActeur, type Lumiere } from '../../kit/animation/acteur';
import type { Corps } from '../../kit/animation/corps';
import { enMarche, porter } from '../../kit/animation/gestes';
import { chaine } from '../../kit/animation/objets';
import { portee, type Allure, type Main, type Mimique } from '../../kit/animation/pose';
import type { Cadre, Mots, Scene, Vue } from '../../kit/animation/scene';
import { clignement, suivre, trajet, type Repere } from '../../kit/animation/temps';
import type { Point } from '../../kit/animation/trace';
import { adoucie, borne, cloche, fenetre, hasard, melange } from '../../kit/peinture';
import { lueur } from './campOrc';
import { peindreSaPatte, peindreSaTete, peindreSesYeux } from './cameleonDeLustrie';
import {
  courbe,
  disque,
  HAUT_DU_TEMPLE,
  peindreLaBrume,
  peindreLaCourse,
  peindreLaJungle,
  peindreLAnse,
  peindreLeCorsaire,
  peindreLeSableDeLAnse,
  peindreLaPlage,
  peindreLaPlante,
  peindreLaTable,
  peindreLEau,
  peindreLeCap,
  peindreLeChateauNoir,
  peindreLeCoin,
  peindreLeCouloir,
  peindreLePremierPlan,
  peindreLeSable,
  peindreLIdole,
  peindrePortReaver,
  peindreSkeggi,
  peindreTlaxtlan,
  place,
  plein,
  type Toile,
} from './decorsDeLustrie';
import { chapeauDePaille, troupeDeLustrie } from './troupeDeLustrie';

const T = troupeDeLustrie(), PAILLE = chapeauDePaille(), PETITE_PAILLE = chapeauDePaille(0.66), PAILLE_DU_NAIN = chapeauDePaille(0.66, 5);

// La prise de vue -----------------------------------------------------------------------------------------------------------
/** Ce que l'image montre au moins, le milieu et le bas de la scène. */
const LARGE = 520, HAUT = 480, MILIEU = 10, BAS = 300;
/** Ce que voit la caméra dans le `cadre`, et son échelle. */
function vueDe({ largeur, hauteur }: Cadre): Vue & { k: number } {
  const k = Math.min(largeur / LARGE, hauteur / HAUT), [l, h] = [largeur / k, hauteur / k], bas = BAS + Math.min(90, (h - HAUT) * 0.3);
  return { x: MILIEU - l / 2, y: bas - h, largeur: l, hauteur: h, k };
}
/** Une caméra tenue à la main, qui bouge d'autant plus que `force`. */
const mainQuiFilme = (ctx: Toile, ms: number, force: number) => {
  const s = (a: number, b: number) => Math.sin(ms / a) * 0.6 + Math.sin(ms / b + 2) * 0.4;
  ctx.translate(MILIEU, 0); ctx.rotate(0.007 * force * s(1900, 730)); ctx.scale(1.02 + 0.004 * force, 1.02 + 0.004 * force); ctx.translate(-MILIEU + 5 * force * s(1300, 470), 4 * force * s(1010, 390));
};
/** L'image grossie `z` fois autour du point (`x`, `y`). */
const melangeDe = (a: number, b: number, u: number) => a + (b - a) * u;
const grossir = (ctx: Toile, z: number, [x, y]: Point) => { ctx.translate(x, y); ctx.scale(z, z); ctx.translate(-x, -y); };
const ecrire = (ctx: Toile, texte: string, x: number, y: number, corps: number, fond: string, bord = '', aligne: CanvasTextAlign = 'left') => {
  ctx.font = `500 ${corps}px "Grenze Gotisch", serif`; ctx.textAlign = aligne; ctx.textBaseline = 'alphabetic';
  if (bord) { ctx.lineWidth = corps * 0.2; ctx.lineJoin = 'round'; ctx.strokeStyle = bord; ctx.strokeText(texte, x, y); }
  ctx.fillStyle = fond; ctx.fillText(texte, x, y);
};
const voile = (ctx: Toile, vue: Vue, couleur: string) => { ctx.fillStyle = couleur; ctx.fillRect(vue.x - 300, vue.y - 300, vue.largeur + 600, vue.hauteur + 600); };

// Les gens ------------------------------------------------------------------------------------------------------------------
type Prise = readonly [devant: number, bas: number, ouverte?: boolean];
const bras = (c: Corps, gauche: Prise, droite: Prise): [Main, Main] => [gauche, droite].map(([d, b, ouverte], i): Main => ({ ou: portee(c, i as 0 | 1, d, b), ...(ouverte ? { tient: 'paume' as const } : {}) })) as [Main, Main];
const PENDENT: readonly [Prise, Prise] = [[-0.14, 0.93], [0.14, 0.93]];
interface Jeu { graine: number; salut?: number; allure?: Partial<Allure>; visage?: Mimique; mains?: readonly [Prise, Prise]; lumiere?: Lumiere; tetesNues?: boolean }
/** Un voyageur debout, face à nous : il respire, cligne, sourit, et salue de 0 à 1. */
function voyageur(ctx: Toile, ms: number, c: Corps, x: number, y: number, echelle: number, { graine, salut = 0, allure = {}, visage = {}, mains = PENDENT, lumiere, tetesNues }: Jeu): void {
  const s = adoucie(salut), agite = Math.sin(ms / 120 + graine) * 0.13 * s, droite: Prise = [mains[1][0] + (0.42 + agite - mains[1][0]) * s, mains[1][1] + (-0.84 - mains[1][1]) * s, mains[1][2] || s > 0.35];
  peindreActeur(ctx, c, { x, y, echelle }, {
    souffle: 0.5 + 0.5 * Math.sin(ms / 700 + graine), hoche: 0.035 * Math.sin(ms / 900 + graine * 2), penche: 0.012 * Math.sin(ms / 1300 + graine), mains: bras(c, mains[0], droite),
    visage: { sourire: 1, colere: -0.5, clos: clignement(ms, graine), ...visage }, ...(tetesNues ? {} : { coiffe: c === T.nain || c === T.nainPale ? PAILLE_DU_NAIN : c === T.pipo ? PETITE_PAILLE : PAILLE }), ...allure,
  }, lumiere);
}
interface JeuDeTonio { gestes: readonly Repere[]; mots: readonly Dit[]; x?: number; humeur?: Mimique; lumiere?: Lumiere; penche?: number; quart?: number }
/** Combien de temps une bouche met à dire `texte`. */
const DIRE_MS = 62;
const parle = (t: number, mots: readonly Dit[]): boolean => mots.some(([de, a, texte]) => t > de && t < Math.min(a, de + texte.length * DIRE_MS));
/** Tonio, au premier plan, qui nous parle ; `gestes` : ses mains, [instant, gauche devant et bas, droite devant et bas]. */
function tonio(ctx: Toile, t: number, { gestes, mots, x = -128, humeur = {}, lumiere, penche = 0, quart = 0 }: JeuDeTonio): void {
  const c = T.tonio, dit = parle(t, mots), [gd, gb, dd, db] = suivre(t, gestes), bat = dit ? 1 : 0;
  peindreActeur(ctx, c, { x: x + 3 * Math.sin(t / 1700), y: 432 + 2 * Math.sin(t / 600), echelle: 4.2 }, {
    quart, souffle: 0.5 + 0.5 * Math.sin(t / 620), hoche: 0.05 * Math.sin(t / 420) * (0.4 + bat) + 0.02 * Math.sin(t / 170) * bat, penche: penche + 0.02 * Math.sin(t / 1100),
    mains: bras(c, [gd + 0.03 * bat * Math.sin(t / 210), gb + 0.04 * bat * Math.sin(t / 260), gb < 0.62], [dd + 0.03 * bat * Math.sin(t / 240 + 1), db + 0.04 * bat * Math.sin(t / 230), db < 0.62]),
    visage: { sourire: 1, colere: -0.75, clos: -0.15 + clignement(t, 3), ouvre: dit ? 0.25 + 0.6 * Math.abs(Math.sin(t / 88)) * (0.6 + 0.4 * Math.sin(t / 233)) : 0, ...humeur },
  }, lumiere);
}
const REPOS: readonly number[] = [-0.16, 0.92, 0.16, 0.92], OFFRE = [-0.62, 0.32, 0.62, 0.3], MONTRE = [-0.16, 0.92, 0.78, 0.12], DOIGT = [-0.16, 0.92, 0.34, -0.42], COEUR = [0.3, 0.42, 0.72, 0.36];
const pose = (ms: number, p: readonly number[]): Repere => [ms, ...p];

// Les plans -----------------------------------------------------------------------------------------------------------------
type Dit = readonly [de: number, a: number, texte: string];
interface Plan { ms: number; mots: readonly Dit[]; peindre(ctx: Toile, t: number, vue: Vue): void }
/** Le jour du voyage et son étape, écrits à la main en haut de l'image. */
const etape = (ctx: Toile, vue: Vue, jour: string, lieu: string) => { ecrire(ctx, jour, vue.x + 22, vue.y + 44, 34, '#fff6dc', 'rgba(20,12,6,.75)'); ecrire(ctx, lieu, vue.x + 22, vue.y + 72, 24, '#ffd98a', 'rgba(20,12,6,.75)'); };

const coffre = (ctx: Toile, x: number, y: number) => place(ctx, x, y, () => {
  courbe(ctx, 'M-34,0V-26Q-34,-42 0,-42Q34,-42 34,-26V0Z', '#7a4a26', 2.4); courbe(ctx, 'M-34,-24H34M-20,0V-38M20,0V-38', null, 3, '#c39a45'); disque(ctx, 0, -22, 4, '#e0bb5e', 1.4);
});
const SKEGGI: Plan = {
  ms: 14600, mots: [[300, 2500, 'Salut les voyageurs !'], [2700, 5500, 'Ici Tonio, de Belvedere Voyages.'], [5700, 8300, 'Cette année, je vous emmène en Lustrie !'], [8500, 11400, 'À Skeggi, les gens sont très croyants.'], [11600, 14400, 'Et le chapeau est offert.']],
  peindre(ctx, t, vue) {
    ctx.save(); mainQuiFilme(ctx, t, 1); peindreSkeggi(ctx, vue, t);
    peindreSesYeux(ctx, t, [204, -30], 6.4, '#8a6a43', 5200);
    peindreLIdole(ctx, 148, 52, t);
    for (const [i, x] of [58, 262].entries()) peindreActeur(ctx, T.norses[i], { x, y: 70, echelle: 1.2 }, { souffle: 0.5 + 0.5 * Math.sin(t / 800 + i), hoche: 0.03 * Math.sin(t / 1000 + i) });
    for (const [i, [c, x]] of ([[T.liesel, 100], [T.franz, 160]] as const).entries()) voyageur(ctx, t, c, x, 112, 1.42, { graine: 8 + i, salut: Math.max(fenetre(t, 6100 + i * 90, 6500 + i * 90) * (1 - fenetre(t, 8200, 8600)), fenetre(t, 12300 + i * 110, 12700 + i * 110)), visage: { regard: [i ? -0.5 : 0.5, 0] } });
    const groupe = [[T.otto, 8], [T.gerda, 70], [T.erudit, 131], [T.pipo, 188], [T.nain, 241]] as const;
    groupe.forEach(([c, x], i) => voyageur(ctx, t, c, x, 142 + (i % 2) * 7, 1.56, { graine: i + 1, salut: Math.max(fenetre(t, 5900 + i * 90, 6300 + i * 90) * (1 - fenetre(t, 8200, 8600)), fenetre(t, 11900 + i * 110, 12300 + i * 110)), visage: { regard: [t > 8800 && t < 12200 ? 0.8 : -0.1, 0] } }));
    ctx.restore();
    tonio(ctx, t, { mots: SKEGGI.mots, gestes: [pose(0, [-0.5, 0.5, 0.42, -0.7]), pose(2300, [-0.5, 0.5, 0.42, -0.7]), pose(2800, COEUR), pose(5300, COEUR), pose(5900, OFFRE), pose(8200, OFFRE), pose(8700, MONTRE), pose(11200, MONTRE), pose(11800, DOIGT), pose(14600, DOIGT)] });
    etape(ctx, vue, 'Jour 1', 'Skeggi, port norse');
  },
};

const FRAPPE = 8700;
/** Une gerbe d'eau partie de (`x`, `y`) à l'instant 0. */
const gerbeDEau = (ctx: Toile, x: number, y: number, t: number, taille: number) => {
  const u = t / 1100; if (u < 0 || u > 1) return;
  const q = hasard(21); ctx.save(); ctx.globalAlpha = 1 - u ** 3;
  for (let i = 0; i < 34; i++) { const a = -Math.PI / 2 + (q() - 0.5) * 2, v = (0.5 + q()) * taille * 2.3, d = 3 + q() * 7; disque(ctx, x + Math.cos(a) * v * u, y + Math.sin(a) * v * u + taille * 2.6 * u * u, d * (1 - 0.5 * u), i % 3 ? '#e9fbfa' : '#8fdcd8', 1); }
  for (const s of [-0.7, 0, 0.7]) courbe(ctx, `M${x + s * taille * 0.7 - 18},${y}Q${x + s * taille},${y - taille * 1.5 * cloche(u * 0.9 + 0.1)} ${x + s * taille * 1.3},${y - taille * 1.1 * cloche(u)}Q${x + s * taille * 0.8 + 14},${y - taille * 0.4} ${x + s * taille * 0.7 + 20},${y}Z`, '#f4fffe', 1.6, '#6fb9bd');
  ctx.restore();
};
const PLAGE: Plan = {
  ms: 14200, mots: [[300, 2700, 'Regardez-moi cette plage !'], [2900, 4900, 'Personne !'], [5100, 7700, 'L’eau est si bonne…'], [7900, 10800, '… qu’on n’en ressort jamais.'], [11400, 14000, 'N’est-ce pas, monsieur Otto ?']],
  peindre(ctx, t, vue) {
    ctx.save(); mainQuiFilme(ctx, t + 4000, 1); peindreLaPlage(ctx, vue, t); peindreLEau(ctx, vue, t);
    courbe(ctx, 'M202,66Q206,34 230,30Q262,24 278,44Q292,54 290,66Z', '#7d7a70', 2.2); peindreSesYeux(ctx, t, [240, 46], 6.4, '#7d7a70', 2600);
    /** Le serpent monte derrière lui, attend, frappe et replonge. */
    const monte = adoucie(fenetre(t, 3300, 7000)), plonge = fenetre(t, FRAPPE - 330, FRAPPE) ** 2, X = 108, eau = 74;
    ctx.save(); ctx.beginPath(); ctx.rect(-900, -900, 1800, 900 + eau); ctx.clip();
    if (t < FRAPPE + 260 && monte > 0) place(ctx, X, eau + 262 * (1 - monte) + 6 * Math.sin(t / 500) + 190 * fenetre(t, FRAPPE, FRAPPE + 240), () => peindreActeur(ctx, T.serpent, { x: 0, y: 26, echelle: 2.05 }, { hoche: 0.05 * Math.sin(t / 420) - 0.12 * fenetre(t, 7400, 8300) * (1 - plonge), souffle: 0.5 + 0.5 * Math.sin(t / 800) }), 0.04 * Math.sin(t / 900) - 0.1 * fenetre(t, 7600, 8300) * (1 - plonge) + 0.62 * plonge);
    if (t < FRAPPE) voyageur(ctx, t, T.otto, 218, eau + 66 + 3 * Math.sin(t / 520), 1.75, { graine: 1, salut: 0.6 + 0.4 * Math.sin(t / 1400), allure: { hoche: 0.06 * Math.sin(t / 520) } });
    ctx.restore();
    if (t < FRAPPE) for (const k of [0, 1]) { const u = ((t / 1600 + k / 2) % 1); ctx.lineWidth = 2.4 * (1 - u); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.ellipse(214, eau + 1, 24 + 32 * u, 5 + 7 * u, 0, 0, 7); ctx.stroke(); }
    if (monte > 0 && t < FRAPPE + 300) { ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.ellipse(X, eau + 1, 78 * Math.min(1, monte * 2), 9, 0, 0, 7); ctx.stroke(); }
    gerbeDEau(ctx, 206, eau, t - FRAPPE + 30, 96);
    if (t > FRAPPE + 420) place(ctx, 210 - 0.006 * (t - FRAPPE), eau + 3 + 2 * Math.sin(t / 460), () => { PAILLE(ctx); }, 0.12 * Math.sin(t / 620), 1.9);
    peindreLeSable(ctx, vue, t); ctx.restore();
    tonio(ctx, t, { mots: PLAGE.mots, gestes: [pose(0, OFFRE), pose(2500, OFFRE), pose(3000, DOIGT), pose(4800, DOIGT), pose(5300, COEUR), pose(7700, COEUR), pose(8200, OFFRE), pose(10600, OFFRE), pose(11300, REPOS), pose(14200, REPOS)], humeur: { regard: [t > 11400 ? 0.75 : 0, 0] } });
    etape(ctx, vue, 'Jour 2', 'La plage');
  },
};

const BOULET = 9100;
/** Les mains d'un porteur, celle du côté du coffre à sa poignée, à `x` de l'aplomb de son corps. */
const tenirLaPoignee = ([g, d]: readonly [Main, Main], x: number): [Main, Main] => x > 0 ? [g, { ...d, ou: [x, -28] }] : [{ ...g, ou: [x, -28] }, d];
const PORT_REAVER: Plan = {
  ms: 14300, mots: [[300, 2900, 'Port Reaver, la ville des pirates !'], [3100, 5700, 'Rassurez-vous : le chef est à la retraite.'], [5900, 8400, 'Ils s’occupent de vos bagages…'], [8600, 11100, '… et de votre bateau.'], [11500, 14100, 'Du coup, on reste plus longtemps !']],
  peindre(ctx, t, vue) {
    const coule = fenetre(t, BOULET + 700, BOULET + 3800) ** 1.4;
    ctx.save(); mainQuiFilme(ctx, t + 6000, t > BOULET && t < BOULET + 900 ? 2.4 : 1); peindrePortReaver(ctx, vue, t, coule); peindreSesYeux(ctx, t, [40, -34], 6.4, '#6b4a2c', 2200);
    /** Le fort tire, le navire du groupe sombre. */
    const eclair = 1 - fenetre(t, BOULET, BOULET + 380); if (t > BOULET && eclair > 0) { lueur(ctx, 74, -92, 90, '#ffd27a', eclair); disque(ctx, 74, -92, 16 * eclair, '#fff4d0'); }
    for (let i = 0; i < 7; i++) { const u = fenetre(t, BOULET + 60 + i * 40, BOULET + 2400 + i * 60); if (u > 0 && u < 1) disque(ctx, 84 + 60 * u + i * 6, -94 - 40 * u - 5 * Math.sin(i * 2), 8 + 20 * u, `rgba(236,230,216,${0.7 * (1 - u)})`); }
    const vol = fenetre(t, BOULET + 40, BOULET + 640); if (vol > 0 && vol < 1) disque(ctx, 80 + 150 * vol, -92 + 100 * vol - 60 * cloche(vol), 5, '#1b120a');
    gerbeDEau(ctx, 232, 20, t - BOULET - 620, 70);
    ([[T.gerda, 34], [T.erudit, 104], [T.pipo, 172], [T.nain, 234]] as const).forEach(([c, x], i) => { const surpris = fenetre(t, BOULET + 100 + i * 60, BOULET + 300 + i * 60) * (1 - fenetre(t, 11400, 11900)); voyageur(ctx, t, c, x, 142 + (i % 2) * 7, 1.56, { graine: i + 2, salut: fenetre(t, 6200 + i * 110, 6600 + i * 110) * (1 - fenetre(t, 8300, 8700)), visage: { regard: [t > 5900 && t < 8600 ? Math.sin(t / 900) : 0, 0], ...(surpris > 0 ? { sourire: 1 - 1.4 * surpris, clos: -0.5 * surpris, ouvre: 0.5 * surpris, colere: -1 } : {}) } }); });
    /** Deux gaillards s'en vont avec leur coffre. */
    const [a, b] = [0, 132].map((d) => trajet(t, [[4600, -330 + d], [9400, 330 + d]], 1.66));
    if (t > 4600 && t < 9700) {
      for (const [c, p] of [[T.porteurs[0], a], [T.porteurs[1], b]] as const) {
        const allure = enMarche(c, p.marche, false);
        peindreActeur(ctx, c, { x: p.x, y: 204, echelle: 1.66 }, { ...allure, mains: tenirLaPoignee(porter(c, allure, [null, null])!, c === T.porteurs[0] ? 14 : -14) });
      }
      place(ctx, (a.x + b.x) / 2, 184 + 2 * Math.sin(t / 150), () => coffre(ctx, 0, 0), 0, 1.25);
    }
    ctx.restore();
    const sursaut = fenetre(t, BOULET, BOULET + 90) * (1 - fenetre(t, BOULET + 500, BOULET + 1000));
    tonio(ctx, t, { mots: PORT_REAVER.mots, penche: 0.05 * sursaut, gestes: [pose(0, OFFRE), pose(2800, OFFRE), pose(3300, COEUR), pose(5600, COEUR), pose(6000, MONTRE), pose(8400, MONTRE), pose(8800, OFFRE), pose(11000, OFFRE), pose(11700, DOIGT), pose(14300, DOIGT)], humeur: sursaut > 0 ? { clos: 0.8 * sursaut } : {} });
    etape(ctx, vue, 'Jour 3', 'Port Reaver');
  },
};

const FERS = 9100, DEPART = 12100;
/** Une paire de fers dont les anneaux sont à `a` et à `b`. */
const fers = (ctx: Toile, a: Point, b: Point, k: number) => { chaine(ctx, [a[0], a[1] + 3 * k], [b[0], b[1] + 3 * k], 5 * k, 4.4 * k, '#a9a6b2'); for (const [x, y] of [a, b]) { ctx.lineWidth = 4.4 * k; ctx.strokeStyle = '#1b120a'; ctx.beginPath(); ctx.ellipse(x, y, 4.6 * k, 3 * k, 0, 0, 7); ctx.stroke(); ctx.lineWidth = 2.4 * k; ctx.strokeStyle = '#b9b6c2'; ctx.stroke(); } };
const CROISIERE: Plan = {
  ms: 15600, mots: [[300, 2900, 'Un autre bateau ! Quelle chance !'], [3100, 5700, 'Des elfes. Et quelle élégance !'], [5900, 8600, 'Croisière offerte aux jeunes mariés…'], [8900, 11600, '… et les bracelets sont assortis.'], [12500, 15300, 'La croisière est prolongée. À vie.']],
  peindre(ctx, t, vue) {
    const loin = t > DEPART, ici = (c: Corps, [x, y]: Point, k: number, i: 0 | 1, [d, b]: Prise): Point => { const [px, py] = portee(c, i, d, b); return [x + px * k, y + py * k]; };
    ctx.save(); mainQuiFilme(ctx, t + 11000, 1); peindreLAnse(ctx, vue, t);
    if (loin) {
      const u = (t - DEPART) / 3500, x = 96 + 74 * u, y = 30 - 3 * u, k = 1.02 - 0.26 * u;
      /** À la poupe, ils nous saluent encore, enchaînés. */
      peindreLeCorsaire(ctx, x, y, k, t, () => {
        ctx.save(); ctx.beginPath(); ctx.rect(-160, -200, 320, 178); ctx.clip();
        for (const [i, c] of [T.liesel, T.franz].entries()) {
          const p: Point = [-94 + 42 * i, 6], d = 0.12 * Math.sin(t / 170 + i), [g, h]: readonly [Prise, Prise] = [[-0.3 + d, -0.72, true], [0.3 + d, -0.72, true]];
          peindreActeur(ctx, c, { x: p[0], y: p[1], echelle: 1.12 }, { mains: bras(c, g, h), hoche: 0.05 * Math.sin(t / 300 + i), visage: { sourire: -0.8, colere: -1.4, clos: -0.5, ouvre: 0.6 } });
          fers(ctx, ici(c, p, 1.12, 0, [g[0], -0.6]), ici(c, p, 1.12, 1, [h[0], -0.6]), 0.8);
        }
        ctx.restore();
      });
    } else peindreLeCorsaire(ctx, 158, 26, 1.12, t);
    peindreLeSableDeLAnse(ctx, vue, t); peindreSesYeux(ctx, t, [14, 24], 6.4, '#7b6e76', 1900);
    if (loin) for (const [x, y, a] of [[128, 168, 0.1], [196, 178, -0.14]]) place(ctx, x, y, () => PAILLE(ctx), a, 2.2);
    else {
      const K = 1.9, tend = adoucie(fenetre(t, 7900, 8700)), ferme = adoucie(fenetre(t, 8800, FERS)), choc = fenetre(t, FERS, FERS + 200), inquiet = fenetre(t, 9900, 10700);
      const A: Point = [22, 172], B: Point = [226, 174], [a, b] = T.corsaires, poing = (s: number): Prise => [s * (0.12 + 0.36 * tend), 0.62 - 0.06 * tend], offert: [Prise, Prise] = [[-0.14 + 0.24 * tend, 0.93 - 0.4 * tend, tend > 0.6], [0.14 - 0.06 * tend, 0.93 - 0.42 * tend, tend > 0.6]];
      peindreActeur(ctx, T.capitaine, { x: 124, y: 142, echelle: 1.95 }, { souffle: 0.5 + 0.5 * Math.sin(t / 800), hoche: 0.03 * Math.sin(t / 900) + 0.08 * cloche(fenetre(t, 3300, 4700)), penche: 0.05 * cloche(fenetre(t, 3300, 4700)), mains: bras(T.capitaine, PENDENT[0], PENDENT[1]), visage: { sourire: 0.6, colere: 0.5, clos: clignement(t, 9) } });
      const couple = [[T.liesel, [92, 176], 6], [T.franz, [156, 178], 7]] as const;
      for (const [c, p, graine] of couple) voyageur(ctx, t, c, p[0], p[1], K, { graine, salut: fenetre(t, 1300, 1700) * (1 - fenetre(t, 4400, 4800)), mains: offert, visage: { regard: [0, t > 8000 && t < 11000 ? 0.8 : 0], sourire: 1 - 1.7 * inquiet, colere: -0.5 - inquiet, clos: clignement(t, graine) - 0.4 * inquiet } });
      for (const [i, c] of [a, b].entries()) { const p = i ? B : A, s = i ? -1 : 1; peindreActeur(ctx, c, { x: p[0], y: p[1], echelle: 2.05 }, { souffle: 0.5 + 0.5 * Math.sin(t / 760 + i * 2), hoche: 0.03 * Math.sin(t / 1000 + i), penche: 0.05 * s * tend, mains: i ? bras(c, poing(s), PENDENT[1]) : bras(c, PENDENT[0], poing(s)), visage: { sourire: 0.7, colere: 0.7, regard: [s * 0.6 * fenetre(t, 5600, 6200), 0], clos: clignement(t, 4 + i) } }); }
      /** Les fers passent de la main du corsaire aux poignets, et la laisse avec eux. */
      for (const [i, [c, p]] of couple.entries()) {
        const s = i ? -1 : 1, P = ici(T.corsaires[i], i ? B : A, 2.05, i ? 0 : 1, poing(s)), pend = (d: number): Point => [P[0] + d, P[1] + 16], but = ([0, 1] as const).map((m) => ici(c, p, K, m, [offert[m][0], offert[m][1] - 0.08])), vers = (m: 0 | 1, d: number): Point => { const q = pend(d); return [melangeDe(q[0], but[m][0], ferme), melangeDe(q[1], but[m][1], ferme)]; };
        const [g, d] = [vers(0, -5), vers(1, 5)]; chaine(ctx, P, i ? [d[0] + 5, d[1]] : [g[0] - 5, g[1]], 4 + 12 * ferme, 6, '#8f8c99'); fers(ctx, g, d, 1.35);
        if (choc > 0 && choc < 1) for (let e = 0; e < 7; e++) { const q = (e / 7) * 6.28; ctx.lineWidth = 2.4; ctx.strokeStyle = `rgba(255,246,210,${1 - choc})`; ctx.beginPath(); for (const R of [10 + 14 * choc, 16 + 22 * choc]) ctx.lineTo((g[0] + d[0]) / 2 + Math.cos(q) * R, (g[1] + d[1]) / 2 + Math.sin(q) * R); ctx.stroke(); }
      }
    }
    ctx.restore();
    if (loin && t < DEPART + 90) voile(ctx, vue, 'rgba(255,255,255,.55)');
    tonio(ctx, t, { mots: CROISIERE.mots, gestes: [pose(0, OFFRE), pose(2700, OFFRE), pose(3200, COEUR), pose(5500, COEUR), pose(6000, MONTRE), pose(8600, MONTRE), pose(9200, DOIGT), pose(11500, DOIGT), pose(12100, REPOS), pose(12500, [-0.16, 0.92, 0.42, -0.7]), pose(15600, [-0.16, 0.92, 0.42, -0.7])] });
    etape(ctx, vue, 'Jour 4', 'En croisière');
  },
};

const HAPPE = 7500;
const PIED_DE_LA_PLANTE: Point = [214, 158], GROSSEUR = 2;
const JUNGLE: Plan = {
  ms: 15000, mots: [[300, 2900, 'On dit la jungle dangereuse.'], [3100, 5900, 'Des fruits partout ! Goûtez, Pipo !'], [6100, 8900, 'Ici, on mange local.'], [9500, 11800, 'Alors, Pipo ? C’est bon ?'], [12100, 14800, 'Il ne dit plus rien. C’est que c’est bon.']],
  peindre(ctx, t, vue) {
    ctx.save(); mainQuiFilme(ctx, t + 9000, 1); peindreLaJungle(ctx, vue, t); peindreSesYeux(ctx, t, [228, -112], 7, '#4f9458', 1500);
    const gobe = fenetre(t, HAPPE, HAPPE + 130), releve = adoucie(fenetre(t, HAPPE + 420, HAPPE + 1000)), avale = adoucie(fenetre(t, HAPPE + 2100, HAPPE + 2700)), rouvre = adoucie(fenetre(t, 12400, 13600));
    const ouverte = t < HAPPE ? 0.62 + 0.06 * Math.sin(t / 700) : (1 - gobe) * 0.62 + 0.03 * Math.abs(Math.sin(t / 90)) * (1 - avale) * gobe + 0.62 * rouvre, gros = 0.9 * avale * (1 - 0.35 * fenetre(t, 12000, 14600)) + 0.06 * Math.sin(t / 240) * avale;
    const angle = -0.05 + 0.03 * Math.sin(t / 900) - 0.36 * gobe * (1 - releve), avance = trajet(t, [[3500, 14], [5600, 62]], 1.85), tend = adoucie(fenetre(t, 5700, 6500));
    const plante = (dessus: boolean) => place(ctx, ...PIED_DE_LA_PLANTE, () => peindreLaPlante(ctx, borne(ouverte), gros, dessus), angle, GROSSEUR);
    plante(false);
    if (t < HAPPE + 130) voyageur(ctx, t, T.pipo, avance.x, 166, 1.85, { graine: 4, allure: { marche: avance.marche, quart: 0.7 * fenetre(t, 3300, 3700), penche: 0.16 * tend }, visage: { regard: [t > 3400 ? 0.9 : 0, -0.3 * tend], ouvre: 0.5 * tend }, mains: [[-0.14 + 0.5 * tend, 0.93 - 0.5 * tend], [0.14 + 0.76 * tend, 0.93 - 1.05 * tend, tend > 0.5]] });
    /** Deux jambes dépassent, puis plus rien. */
    if (t > HAPPE + 130 && avale < 0.98) place(ctx, ...PIED_DE_LA_PLANTE, () => { for (const [i, dx] of [[0, -74], [1, -56]]) place(ctx, dx + 60 * avale, -56, () => { courbe(ctx, 'M-6,-6L-7,24L7,24L6,-6Z', '#3e6b3c', 1.6); courbe(ctx, 'M-7,22L-8,34Q-14,42 -2,42L8,40L7,22Z', '#d9a07c', 1.6); }, 0.5 * Math.sin(t / 70 + i * 2.4) + 0.15); }, angle, GROSSEUR * 0.8);
    plante(true);
    const vol = fenetre(t, HAPPE + 60, HAPPE + 900);
    if (vol > 0) place(ctx, 62 - 26 * vol, 60 - 160 * cloche(vol) + 116 * vol, () => PETITE_PAILLE(ctx), vol < 1 ? 9 * vol : 0.08, 3);
    peindreLePremierPlan(ctx, vue, t); ctx.restore();
    tonio(ctx, t, { mots: JUNGLE.mots, gestes: [pose(0, REPOS), pose(700, OFFRE), pose(2800, OFFRE), pose(3300, MONTRE), pose(5800, MONTRE), pose(6300, COEUR), pose(8800, COEUR), pose(9500, REPOS), pose(12100, REPOS), pose(12700, DOIGT), pose(15000, DOIGT)], humeur: { regard: [t > 9400 && t < 12000 ? 0.8 : 0, 0] } });
    etape(ctx, vue, 'Jour 5', 'La jungle');
  },
};

const TIR = 10500;
const TRAITS = (() => { const q = hasard(88); return Array.from({ length: 22 }, (_, i) => ({ x: -30 + q() * 310, y: 78 + q() * 120, de: TIR + 420 + q() * 1100, a: -0.35 + q() * 0.5, l: 46 + q() * 14, i })); })();
const trait = (ctx: Toile, l: number) => { courbe(ctx, `M0,0V${-l}`, null, 3.2, '#8a5a2c'); courbe(ctx, `M0,${-l + 2}L-7,${-l - 9}V${-l + 9}L0,${-l + 18}L7,${-l + 9}V${-l - 9}Z`, '#e9eef4', 1.4); };
const CITADELLE: Plan = {
  ms: 16400, mots: [[300, 3500, 'La Citadelle du Crépuscule, joyau des Hauts Elfes !'], [4300, 7000, 'Elle est juste là. Elle est invisible.'], [7200, 9900, 'Les elfes tiennent à leur intimité.'], [10100, 12000, 'Oh ! On nous a vus !'], [13200, 16200, 'Ils nous envoient déjà des souvenirs.']],
  peindre(ctx, t, vue) {
    ctx.save(); mainQuiFilme(ctx, t + 14000, t > TIR + 400 && t < TIR + 1700 ? 3 : 1);
    const parait = adoucie(fenetre(t, 7600, 9000)) * (1 - adoucie(fenetre(t, 13000, 14800)));
    ctx.translate(0, Math.min(112, Math.max(0, vue.y + 440)) * adoucie(fenetre(t, 7600, 8900)) * (1 - adoucie(fenetre(t, TIR + 100, TIR + 750))));
    peindreLeCap(ctx, vue, t, parait); peindreSesYeux(ctx, t, [112, -36], 6.6, '#6d6a67', 1800); peindreLaBrume(ctx, t, parait);
    for (let i = 0; i < 26; i++) { const u = fenetre(t, TIR + i * 26, TIR + 560 + i * 26); if (u > 0 && u < 1) { ctx.lineWidth = 2; ctx.strokeStyle = '#2b1c10'; const x = 70 + (i % 9) * 22, X = x + (-60 + i * 7) * u, Y = -210 - 260 * cloche(u * 0.5) + 60 * u; ctx.beginPath(); ctx.moveTo(X, Y); ctx.lineTo(X - 4, Y + 16); ctx.stroke(); } }
    const touche = TIR + 900, montre = adoucie(fenetre(t, 8700, 9200));
    if (t < touche) voyageur(ctx, t, T.erudit, 92, 158, 1.9, { graine: 6, allure: { vue: 'dos' }, mains: [[-0.14 + 0.35 * (1 - montre), 0.93 - 1.2 * (1 - montre)], [0.14 + 0.4 * montre, 0.93 - 1.75 * montre, montre > 0.4]] });
    for (const { x, y, de, a, l } of [...TRAITS].sort((p, q) => p.y - q.y)) if (t > de) { const u = fenetre(t, de, de + 110), choc = fenetre(t, de + 110, de + 620); place(ctx, x + (1 - u) * 240 * Math.sin(a + 0.3), y - (1 - u) * 620, () => trait(ctx, l), a + 0.05 * Math.sin((t - de) / 26) * (1 - choc)); if (choc > 0 && choc < 1) lueur(ctx, x, y, 34 + 44 * choc, '#cfc6a2', 0.8 * (1 - choc)); }
    if (t > touche) { const c = fenetre(t, touche, touche + 900); place(ctx, 92, 156, () => { PAILLE(ctx); trait(ctx, 30); }, 0.05, 2.3); lueur(ctx, 92, 100, 110, '#d9d0ac', 1 - c); lueur(ctx, 80, 130, 90, '#d9d0ac', 1 - c); }
    ctx.restore();
    const peur = fenetre(t, TIR + 300, TIR + 600) * (1 - fenetre(t, 12600, 13100));
    tonio(ctx, t, { mots: CITADELLE.mots, penche: -0.06 * peur, gestes: [pose(0, OFFRE), pose(3300, OFFRE), pose(3800, REPOS), pose(4300, MONTRE), pose(6900, MONTRE), pose(7500, COEUR), pose(9800, COEUR), pose(10200, [-0.5, -0.3, 0.5, -0.3]), pose(12400, [-0.5, -0.3, 0.5, -0.3]), pose(13200, OFFRE), pose(16400, OFFRE)], humeur: { regard: [t > 3500 && t < 4300 ? 0.8 : 0, 0], ...(peur > 0 ? { sourire: 1 - 0.7 * peur, clos: 0.7 * peur } : {}) } });
    if (t > TIR + 1200) place(ctx, 10, 262, () => trait(ctx, 74), -0.2 + 0.08 * Math.sin((t - TIR) / 24) * (1 - fenetre(t, TIR + 1200, TIR + 1900)), 1.5);
    etape(ctx, vue, 'Jour 7', 'La Citadelle du Crépuscule');
  },
};

const MORSURE = 10900;
const COTE_DES_VAMPIRES: Plan = {
  ms: 15800, mots: [[300, 2800, 'La Côte des Vampires !'], [3000, 5600, 'Ici, la nuit vous appartient.'], [5800, 8500, 'Le personnel ne dort jamais.'], [8700, 11400, 'Et le patron salue chaque client.'], [12700, 15600, 'Snorri ? Vous êtes tout pâle !']],
  peindre(ctx, t, vue) {
    const noir = fenetre(t, MORSURE - 120, MORSURE) * (1 - fenetre(t, 12200, 12500)), nuit: Lumiere = { nuit: ['#1a1433', 0.3], lisere: ['#ffb45a', 1] }, mordu = t > MORSURE;
    ctx.save(); mainQuiFilme(ctx, t + 21000, 1); peindreLeChateauNoir(ctx, vue, t); peindreSesYeux(ctx, t, [44, -14], 6.4, '#1c1726', 3400);
    T.zombies.forEach((z, i) => peindreActeur(ctx, z, { x: [30, 262][i], y: 150, echelle: 1.75 }, { penche: 0.09 * Math.sin(t / 900 + i * 2), hoche: 0.16 * Math.sin(t / 1100 + i), mains: bras(z, [-0.34, 0.5], [0.34, 0.5, true]), visage: { ouvre: 0.3 } }, nuit));
    const vient = adoucie(fenetre(t, 7000, 9300)) * (1 - fenetre(t, 12000, 12200)), penche = adoucie(fenetre(t, 9900, MORSURE - 100));
    if (vient > 0) { ctx.save(); ctx.beginPath(); ctx.rect(-900, -900, 1800, 1060); ctx.clip(); peindreActeur(ctx, T.harkon, { x: 208 - 36 * penche, y: 196 + 210 * (1 - vient) + 34 * penche, echelle: 2.05 }, { penche: -0.2 * penche, hoche: -0.22 * penche, mains: bras(T.harkon, [-0.5 * vient - 0.1, 0.2, true], [0.4, 0.3, true]), visage: { sourire: 1, ouvre: 0.6 * penche, regard: [-0.8, 0.5] } }, nuit); ctx.restore(); }
    const boit = cloche(fenetre(t, 3600, 4700)) + cloche(fenetre(t, 6400, 7500)), nain = mordu ? T.nainPale : T.nain;
    voyageur(ctx, t, nain, 128, 204, 2.25, { graine: 5, lumiere: mordu ? { nuit: ['#1a1433', 0.12] } : nuit, allure: { hoche: -0.12 * boit + (mordu ? 0.03 * Math.sin(t / 300) : 0) }, visage: mordu ? { sourire: 1, colere: -1, clos: -0.5, ouvre: 0.25 } : { sourire: 1, ouvre: 0.4 * boit }, salut: mordu ? fenetre(t, 13200, 13700) : 0 });
    peindreLaTable(ctx, t, 1 - noir); lueur(ctx, 190, 90, 300, '#ff9a4a', 0.16 * (1 - noir)); ctx.restore();
    if (noir > 0) { voile(ctx, vue, `rgba(4,3,10,${0.93 * noir})`); for (const s of [-1, 1]) lueur(ctx, 140 + s * 9, 44, 16, '#ff2a1a', noir * fenetre(t, MORSURE + 150, MORSURE + 350) * (1 - fenetre(t, 11900, 12100))); }
    tonio(ctx, t, { mots: COTE_DES_VAMPIRES.mots, lumiere: { nuit: ['#1a1433', 0.22 + 0.6 * noir] }, gestes: [pose(0, OFFRE), pose(2700, OFFRE), pose(3300, COEUR), pose(5500, COEUR), pose(6000, MONTRE), pose(8300, MONTRE), pose(8900, DOIGT), pose(11200, DOIGT), pose(12400, REPOS), pose(15800, REPOS)], humeur: { regard: [t > 12600 ? 0.75 : 0, 0] } });
    etape(ctx, vue, 'Jour 9', 'La Côte des Vampires');
  },
};

const SACRIFICE = 15000;
const TLAXTLAN: Plan = {
  ms: 22600, mots: [[300, 2800, 'Tlaxtlan, la cité des temples !'], [3000, 5900, 'Ils n’y laissent entrer personne.'], [6100, 9400, 'Et dans tout le groupe, c’est Gerda qu’ils ont choisie !'], [9700, 12500, 'Elle va voir leur dieu de tout près.'], [12700, 15300, 'Un accueil qui vient du cœur.'], [19900, 22400, '… C’est son chapeau.']],
  peindre(ctx, t, vue) {
    const soir = adoucie(fenetre(t, 9000, 14600)), eclair = cloche(fenetre(t, SACRIFICE, SACRIFICE + 420)), [hx, hy] = HAUT_DU_TEMPLE;
    ctx.save(); mainQuiFilme(ctx, t + 30000, 1); ctx.translate(0, Math.min(210, Math.max(0, vue.y + 395)) * adoucie(fenetre(t, 10600, 13600)) * (1 - adoucie(fenetre(t, 16400, 18900)))); peindreTlaxtlan(ctx, vue, t, soir); peindreSesYeux(ctx, t, [26, -38], 6.6, melange('#cdb98c', '#8a5a52', soir), 3200);
    const monte = fenetre(t, 9900, 14300), y = 122 + (hy + 14 - 122) * monte, k = 1.42 - 1.06 * monte, pas = { chemin: monte * 420, ampleur: monte > 0 && monte < 1 ? 1 : 0 }, lumiere: Lumiere = { nuit: ['#5a1a3a', 0.3 * soir] };
    if (t < SACRIFICE + 200) {
      const garde = (s: number) => peindreActeur(ctx, T.garde, { x: hx + s * 62 * (k / 1.42), y: y + 3, echelle: k }, monte > 0 ? { vue: 'dos', marche: pas } : { souffle: 0.5 + 0.5 * Math.sin(t / 700 + s) }, lumiere);
      garde(-1); garde(1);
      if (monte > 0) voyageur(ctx, t, T.gerda, hx, y, k, { graine: 2, lumiere, allure: { vue: 'dos', marche: pas }, salut: t > 11200 && t < 12800 ? 1 : 0 });
      else { voyageur(ctx, t, T.gerda, hx, y, k, { graine: 2, salut: fenetre(t, 6400, 6900) * (1 - fenetre(t, 9200, 9600)) }); place(ctx, hx, y - 53 * k, () => { courbe(ctx, 'M-11,-4Q0,16 11,-4', null, 3.4, '#1b120a'); courbe(ctx, 'M-11,-4Q0,16 11,-4', null, 2.2, '#ffcf4a'); for (const i of [-7, 0, 7]) disque(ctx, i, 6 - Math.abs(i) * 0.5, 2.6, '#ffcf4a', 0.8); }, 0, k); }
    }
    for (const s of [-1, 1]) peindreActeur(ctx, T.skink, { x: hx + s * 112, y: 118, echelle: 1.3 }, { plie: 0.2 * Math.abs(Math.sin(t / 340 + s)), mains: bras(T.skink, [-0.4, -0.5 - 0.2 * Math.sin(t / 340)], [0.4, -0.5 - 0.2 * Math.sin(t / 340), true]), visage: { ouvre: 0.4 + 0.4 * Math.sin(t / 340) }, versLaGauche: s > 0 }, lumiere);
    if (eclair > 0) { lueur(ctx, hx, hy - 26, 90 + 200 * eclair, '#fff2c4', eclair); lueur(ctx, hx, hy - 26, 420, '#ff3a2a', 0.5 * eclair); }
    if (t > SACRIFICE + 200) { const q = hasard(6); for (let i = 0; i < 12; i++) { const u = fenetre(t, SACRIFICE + 200, SACRIFICE + 3400), a = -0.2 - q() * 2.7, d = (120 + q() * 420) * u, x = hx + Math.cos(a) * d, Y = hy - 20 + Math.sin(a) * d * 0.8, b = 6 * Math.sin(t / 60 + i * 2); if (u < 1) courbe(ctx, `M${x - 9},${Y - b}Q${x - 4},${Y - 4} ${x},${Y}Q${x + 4},${Y - 4} ${x + 9},${Y - b}`, null, 2.4, '#1b120a'); } }
    /** Son chapeau redescend les marches, jusqu'à nous. */
    const roule = fenetre(t, 16300, 19300);
    if (roule > 0) { const u = roule ** 1.6, rebond = Math.abs(Math.sin(u * 26)) * (1 - u) * 16; place(ctx, hx + 8 * Math.sin(u * 9) - 66 * fenetre(roule, 0.75, 1), hy + (208 - hy) * u - rebond, () => PAILLE(ctx), roule < 1 ? 15 * u : 15 - Math.round(15 / (2 * Math.PI)) * 2 * Math.PI, 0.5 + 1.75 * u); }
    ctx.restore();
    const compris = adoucie(fenetre(t, 19200, 20000));
    tonio(ctx, t, { mots: TLAXTLAN.mots, lumiere: { nuit: ['#5a1a3a', 0.24 * soir] }, gestes: [pose(0, OFFRE), pose(2700, OFFRE), pose(3300, DOIGT), pose(5800, DOIGT), pose(6300, MONTRE), pose(9300, MONTRE), pose(9900, COEUR), pose(12400, COEUR), pose(12900, [0.36, 0.36, 0.1, 0.4]), pose(15300, [0.36, 0.36, 0.1, 0.4]), pose(16300, REPOS), pose(22600, REPOS)], humeur: { regard: [0.7 * compris, 0.9 * compris], sourire: 1 - 1.7 * compris, colere: -0.75 - 0.4 * compris } });
    etape(ctx, vue, 'Jour 12', 'Tlaxtlan');
  },
};

// Les photos ----------------------------------------------------------------------------------------------------------------
const TIRAGE: Point = [330, 268];
/** Un tirage posé sur la table : ce que peint `f` dans son cadre, le milieu à l'origine, et sa légende au bas. */
function tirage(ctx: Toile, legende: string, f: () => void): void {
  const [l, h] = TIRAGE;
  ctx.fillStyle = 'rgba(20,10,4,.35)'; ctx.fillRect(-l / 2 - 8, -h / 2 - 6, l + 34, h + 72);
  plein(ctx, [[-l / 2 - 16, -h / 2 - 16], [l / 2 + 16, -h / 2 - 16], [l / 2 + 16, h / 2 + 52], [-l / 2 - 16, h / 2 + 52]], '#fbf5e4', 2, '#8b7752');
  ctx.save(); ctx.beginPath(); ctx.rect(-l / 2, -h / 2, l, h); ctx.clip(); f(); ctx.fillStyle = 'rgba(214,160,80,.16)'; ctx.fillRect(-l / 2, -h / 2, l, h); ctx.restore();
  ctx.lineWidth = 2; ctx.strokeStyle = '#3a2a18'; ctx.strokeRect(-l / 2, -h / 2, l, h);
  ecrire(ctx, legende, 0, h / 2 + 37, 27, '#4a2a16', '', 'center');
}
const laTable = (ctx: Toile, vue: Vue) => { voile(ctx, vue, '#5d3b22'); const q = hasard(3); for (let i = -9; i < 10; i++) { ctx.fillStyle = i % 2 ? '#694428' : '#61401f'; ctx.fillRect(-900, i * 78, 1800, 76); ctx.lineWidth = 1.3; ctx.strokeStyle = 'rgba(30,16,6,.4)'; for (let k = 0; k < 4; k++) { const x = -800 + q() * 1500, y = i * 78 + 10 + q() * 56; ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x + 60, y - 6, x + 120, y + 7, x + 200, y); ctx.stroke(); } } };
interface Cliche { legende: string; angle: number; peindre(ctx: Toile): void }
/** Un fond de cliché, clair dessus et sombre dessous. */
const fond = (ctx: Toile, haut: string, bas: string) => { ctx.fillStyle = haut; ctx.fillRect(-200, -200, 400, 400); ctx.fillStyle = bas; ctx.fillRect(-200, 76, 400, 200); };
/** Chaque cliché tombe sur la table dans un éclair, sur le précédent. */
const photos = (cliches: readonly Cliche[], chacun: number, mots: readonly Dit[] = []): Plan => ({
  ms: cliches.length * chacun + 500, mots,
  peindre(ctx, t, vue) {
    laTable(ctx, vue); const y = (vue.y + vue.y + vue.hauteur) / 2 - 24, z = Math.min(1.5, (vue.largeur - 40) / (TIRAGE[0] + 60), (vue.hauteur - 90) / (TIRAGE[1] + 70));
    cliches.forEach(({ legende, angle, peindre }, i) => { const u = fenetre(t, i * chacun, i * chacun + 230); if (u > 0) { ctx.save(); ctx.globalAlpha = Math.min(1, u * 3); place(ctx, MILIEU + Math.sin(i * 2.3) * 16, y + Math.cos(i * 1.9) * 10, () => tirage(ctx, legende, () => peindre(ctx)), angle * (1 + 2.4 * (1 - adoucie(u))), z * (1.45 - 0.45 * adoucie(u))); ctx.restore(); } });
    const e = 1 - fenetre(t % chacun, 0, 200); if (e > 0 && t < cliches.length * chacun) voile(ctx, vue, `rgba(255,250,235,${0.7 * e})`);
  },
});
const figure = (ctx: Toile, c: Corps, echelle: number, y: number, allure: Allure, x = 0) => peindreActeur(ctx, c, { x, y, echelle }, allure);
const TOUTE_L_EQUIPE = photos([{ legende: 'Skeggi, toute l’équipe !', angle: -0.05, peindre(ctx) {
  fond(ctx, '#9fd0dc', '#dcc08a'); place(ctx, 20, 78, () => courbe(ctx, 'M-150,0V-52Q-60,-104 40,-104Q100,-100 150,-52V0Z', '#b08a4c'));
  [[T.liesel, -6, 92], [T.franz, 98, 90], [T.erudit, -62, 104], [T.otto, -118, 112], [T.gerda, 62, 106], [T.nain, 122, 124], [T.pipo, 24, 126]].forEach(([c, x, y], i) => voyageur(ctx, 900 + i * 400, c as Corps, x as number, y as number, 1.5, { graine: i, salut: i % 2 }));
  peindreActeur(ctx, T.tonio, { x: -16, y: 154, echelle: 1.85 }, { mains: bras(T.tonio, [-0.7, 0.2, true], [0.7, 0.2, true]), visage: { sourire: 1, ouvre: 0.6, colere: -0.7 } });
} }], 2900);
const LES_GENS_D_ICI = photos([
  { legende: 'Un sourire franc', angle: 0.05, peindre(ctx) { fond(ctx, '#8fc9a0', '#c9b27a'); figure(ctx, T.saurus, 3.3, 236, { visage: { sourire: 1, ouvre: 0.5, clos: -0.3 } }); } },
  { legende: 'De grandes embrassades', angle: -0.06, peindre(ctx) { fond(ctx, '#7fb7c9', '#8a9a5a'); figure(ctx, T.kroxigor, 1.42, 118, {}); } },
  { legende: 'Un enthousiasme contagieux', angle: 0.04, peindre(ctx) { fond(ctx, '#a3a26a', '#5f5a34'); figure(ctx, T.peste, 2.7, 158, { visage: { sourire: 1, ouvre: 0.6 } }); for (const [x, y] of [[-110, -70], [-70, 20], [96, -88], [124, 10], [60, -40]]) disque(ctx, x, y, 2.6, '#1b120a'); } },
  { legende: 'Des femmes de caractère', angle: -0.05, peindre(ctx) { fond(ctx, '#74b06a', '#8a7a48'); T.amazones.forEach((c, i) => figure(ctx, c, 2.5, 176 + (i % 2) * 8, { visage: { colere: 0.7 } }, [-74, 66][i])); } },
  { legende: 'Et un accueil piquant', angle: -0.03, peindre(ctx) { fond(ctx, '#4f9458', '#6b8a3c'); peindreSesYeux(ctx, 1500, [112, -84], 9, '#4f9458'); for (const [i, x] of [-86, 0, 86].entries()) figure(ctx, T.skink, 2.3, 132 + (i % 2) * 14, { visage: { sourire: 1, ouvre: 0.4 } }, x); } },
], 2300, [[250, 2500, 'Et les gens d’ici ? Adorables !']]);
const EMPLOYE_DU_MOIS = photos([{ legende: 'Snorri, employé du mois', angle: 0.05, peindre(ctx) {
  fond(ctx, '#2a2148', '#1b1428'); lueur(ctx, 0, -40, 190, '#ffb45a', 0.35); T.zombies.forEach((z, i) => figure(ctx, z, 1.9, 122, { mains: bras(z, [-0.3, 0.4], [0.3, 0.4, true]) }, [-94, 94][i]));
  voyageur(ctx, 400, T.nainPale, 0, 136, 2.3, { graine: 5, visage: { sourire: 1, colere: -1, clos: -0.5, ouvre: 0.3 }, mains: [[-0.14, 0.93], [0.6, 0.1, true]] });
  place(ctx, 54, 34, () => { courbe(ctx, 'M-30,0Q0,8 30,0L26,-5H-26Z', '#b9b2a5', 2); courbe(ctx, 'M-8,-5V-24H8V-5Z', '#8e1a22', 1.8); });
} }], 3000);

// La nuit -------------------------------------------------------------------------------------------------------------------
const lanterne = (t: number) => 0.8 + 0.12 * Math.sin(t / 90) * Math.sin(t / 37) + 0.08 * Math.sin(t / 310);
const NUIT: Plan = {
  ms: 17800, mots: [[1200, 3700, 'Je voulais m’excuser.'], [4000, 6600, 'Auprès de leurs familles.'], [7000, 9800, 'Le chapeau n’était pas vraiment offert.'], [10600, 13400, 'Depuis Skeggi, quelque chose nous suit.'], [14000, 17000, 'Il est sur toutes les images.']],
  peindre(ctx, t, vue) {
    voile(ctx, vue, '#04050a'); const l = lanterne(t) * fenetre(t, 200, 900);
    ctx.save(); mainQuiFilme(ctx, t * 1.5, 1.8);
    const q = hasard(12); for (let i = 0; i < 6; i++) { const x = MILIEU + (q() - 0.5) * 460, y = -230 + q() * 250, o = borne((t - 9900 - i * 420) / 200) * (((t + i * 700) % 2900) < 140 ? 0 : 1); if (o) for (const s of [-1, 1]) { ctx.fillStyle = `rgba(240,190,60,${0.75 * o})`; ctx.beginPath(); ctx.ellipse(x + s * 8, y, 4, 2.6, 0, 0, 7); ctx.fill(); } }
    const c = T.tonioDeNuit, dit = parle(t, NUIT.mots), tremble = 1.4 * Math.sin(t / 34) * Math.sin(t / 410), echelle = 11.5;
    peindreActeur(ctx, c, { x: 26 + tremble, y: 905 + 4 * Math.sin(t / 380), echelle }, {
      souffle: 0.5 + 0.5 * Math.sin(t / 260), hoche: -0.05 + 0.02 * Math.sin(t / 300), mains: bras(c, PENDENT[0], PENDENT[1]),
      visage: { sourire: -0.9, colere: -1.4, clos: -0.7 + 1.2 * clignement(t * 1.6, 3), ouvre: dit ? 0.12 + 0.3 * Math.abs(Math.sin(t / 95)) : 0.06, regard: suivre(t, [[3700, 0, 0], [4300, 0.5, 0.6], [6500, 0, 0], [9900, 0, 0], [10200, 0.95, -0.2], [10700, -0.95, -0.1], [11300, 0, 0], [13500, 0, 0], [13800, 0, 0.9], [15000, 0, 0.2]]) as [number, number] },
    }, { nuit: ['#05060c', 0.62 - 0.32 * l] });
    const d = ctx.createRadialGradient(40, 300, 40, 40, 120, 430); d.addColorStop(0, `rgba(255,176,80,${0.34 * l})`); d.addColorStop(0.5, `rgba(120,50,10,${0.1 * l})`); d.addColorStop(1, 'rgba(2,3,8,.94)'); ctx.fillStyle = d; ctx.fillRect(-900, -900, 1800, 1800);
    ctx.restore();
    if (t > 17500) voile(ctx, vue, `rgba(0,0,0,${fenetre(t, 17500, 17750)})`);
  },
};
/** Les images déjà vues, arrêtées et grossies sur ce que personne n'y avait regardé. */
const REVUES = [[SKEGGI, 9000, [204, -30]], [PLAGE, 12600, [240, 46]], [PORT_REAVER, 7000, [40, -34]], [CROISIERE, 12900, [14, 24]], [JUNGLE, 6900, [228, -112]], [COTE_DES_VAMPIRES, 6600, [44, -14]], [TLAXTLAN, 8300, [26, -38]]] as const satisfies readonly (readonly [Plan, number, Point])[];
const CHACUNE = 1050;
const IL_ETAIT_LA: Plan = {
  ms: REVUES.length * CHACUNE, mots: [],
  peindre(ctx, t, vue) {
    const i = Math.min(REVUES.length - 1, Math.floor(t / CHACUNE)), [plan, quand, [x, y]] = REVUES[i], u = t - i * CHACUNE, z = 1 + 8.5 * adoucie(fenetre(u, 160, 620));
    ctx.save(); const cible: Point = [x, y], c = adoucie(fenetre(u, 160, 620)); ctx.translate((MILIEU - x) * c, (vue.y + vue.hauteur / 2 - y) * c); grossir(ctx, z, cible); plan.peindre(ctx, quand + u * 0.35, vue); ctx.restore();
    voile(ctx, vue, 'rgba(20,16,30,.34)'); if (u < 90) voile(ctx, vue, 'rgba(255,255,255,.7)');
  },
};
/** Tout est noir, sauf ce qu'éclaire la lanterne autour de (`x`, `y`), à `r` à la ronde ; `l` : sa clarté. */
const torche = (ctx: Toile, x: number, y: number, r: number, l: number) => {
  const d = ctx.createRadialGradient(x, y, r * 0.08, x, y, r); d.addColorStop(0, melange('#0a0a10', '#ffdca6', l)); d.addColorStop(0.45, melange('#0a0a10', '#c48c56', 0.95 * l)); d.addColorStop(1, '#050508');
  ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = d; ctx.fillRect(-900, -900, 1800, 1800); ctx.restore();
};
const COURSE: Plan = {
  ms: 8200, mots: [[500, 2300, 'Gerda !'], [5000, 7200, 'Quelqu’un ?']],
  peindre(ctx, t, vue) {
    const pas = t / 210, l = lanterne(t);
    ctx.save(); ctx.translate(MILIEU, 0); ctx.rotate(0.05 * Math.sin(pas * Math.PI / 2)); ctx.scale(1.12, 1.12); ctx.translate(-MILIEU + 13 * Math.sin(pas * Math.PI / 2), 12 * Math.abs(Math.sin(pas * Math.PI / 2)));
    if (t < 4300) peindreLaCourse(ctx, vue, t / 330); else peindreLeCouloir(ctx, vue, (t - 4300) / 420, l);
    torche(ctx, 20, 60, t < 4300 ? 620 : 360, l); ctx.restore();
    const noir = cloche(fenetre(t, 4100, 4500)) + fenetre(t, 7900, 8150); if (noir > 0) voile(ctx, vue, `rgba(0,0,0,${borne(noir)})`);
  },
};

const CHUTE = 9200;
/** La salle, où monsieur Otto attend face au mur, vue de la caméra `penchee` de 0 à 1 sur le sol. */
const LE_COIN: Plan = {
  ms: 16400, mots: [[1300, 3300, 'Monsieur Otto ?'], [4000, 6200, 'Vous étiez là !'], [7200, 8800, '… Monsieur Otto ?']],
  peindre(ctx, t, vue) {
    const l = lanterne(t) * fenetre(t, 0, 700) * (t > CHUTE ? 0.8 : 1), tombe = fenetre(t, CHUTE, CHUTE + 620), secousse = t > CHUTE + 620 ? Math.exp(-(t - CHUTE - 620) / 130) * Math.sin(t / 26) : 0, approche = adoucie(fenetre(t, 300, 8600));
    ctx.save(); ctx.translate(MILIEU, vue.y + vue.hauteur / 2); ctx.rotate(-1.45 * tombe ** 2 + 0.05 * secousse); ctx.scale(1 + 0.25 * tombe, 1 + 0.25 * tombe); ctx.translate(-MILIEU, -vue.y - vue.hauteur / 2 + 26 * secousse - 120 * tombe);
    if (t < CHUTE) mainQuiFilme(ctx, t * 1.3, 1.7);
    grossir(ctx, 1 + 0.62 * approche, [44, 60]); peindreLeCoin(ctx, vue, l);
    /** Au-dessus de lui, le mur ouvre les yeux. */
    peindreSesYeux(ctx, t, [44, -150], 15, melange('#050406', '#7b6947', l), 8300);
    lueur(ctx, 44, 130, 90, '#000000', 0.5);
    voyageur(ctx, t, T.otto, 44, 132, 1.7, { graine: 1, lumiere: { nuit: ['#07060a', 0.72 - 0.3 * l] }, allure: { vue: 'dos', souffle: 0, hoche: 0.02 * Math.sin(t / 60) * fenetre(t, 5200, 6000), penche: 0 } });
    /** Tonio, au sol, tiré dans le noir. */
    const tire = fenetre(t, CHUTE + 1500, CHUTE + 3300);
    if (t > CHUTE + 500 && tire < 1) place(ctx, 60 + 520 * tire ** 1.6, 236, () => peindreActeur(ctx, T.tonioDeNuit, { x: 0, y: 0, echelle: 1.9 }, { mains: bras(T.tonioDeNuit, [-0.2 - 0.2 * Math.sin(t / 90), -0.9], [0.2 + 0.2 * Math.sin(t / 110), -0.9, true]), visage: { ouvre: 0.9, clos: -0.6, colere: -1.4, sourire: -1 } }, { nuit: ['#07060a', 0.5] }), -1.5 + 0.06 * Math.sin(t / 120));
    ctx.restore();
    torche(ctx, MILIEU + 20, 60, 380, l);
    const ombre = fenetre(t, 14300, 15900); if (ombre > 0) voile(ctx, vue, `rgba(0,0,0,${adoucie(ombre)})`);
  },
};

const PRESENTE = 6600, SORT = 8600, OFFERT = 11400, SAUT = 14900;
/** Ce que l'image dit se déchire en bandes, d'autant plus que `force`. */
function dechirer(ctx: Toile, vue: Vue, t: number, force: number, f: () => void): void {
  f(); const q = hasard(Math.floor(t / 70) + 1);
  for (let i = 0; i < 5 * force; i++) { const y = vue.y + q() * vue.hauteur, h = 6 + q() * 46 * force; ctx.save(); ctx.beginPath(); ctx.rect(vue.x - 40, y, vue.largeur + 80, h); ctx.clip(); ctx.translate((q() - 0.5) * 90 * force, 0); f(); ctx.fillStyle = `rgba(${q() > 0.5 ? '255,240,200' : '60,20,20'},${0.16 * force})`; ctx.fillRect(vue.x - 200, y, vue.largeur + 400, h); ctx.restore(); }
}
const LA_CHOSE: Plan = {
  ms: 17200, mots: [[3900, 6300, 'Salut les voyageurs.'], [11700, 14600, 'Chapeau offert.']],
  peindre(ctx, t, vue) {
    voile(ctx, vue, '#000000');
    if (t > SAUT + 330) return;
    const [mx, my] = [MILIEU, vue.y + vue.hauteur / 2 - 44 * adoucie(fenetre(t, PRESENTE, PRESENTE + 1500))], releve = adoucie(fenetre(t, 500, 1700)), l = lanterne(t) * fenetre(t, 300, 900), fixe = adoucie(fenetre(t, 3000, 3500)), recule = adoucie(fenetre(t, PRESENTE, PRESENTE + 1500)), sort = adoucie(fenetre(t, SORT, SORT + 2200)), saute = fenetre(t, SAUT, SAUT + 300) ** 2;
    const part = 1 - 0.42 * recule, noircit = fenetre(t, SORT, SORT + 1800), peau = melange(melange('#050406', '#8a7650', 0.9 * l), '#3f5f45', noircit), encre = '#120d08';
    const taille = Math.min(vue.largeur / 520, 1.25), tete = (hors: boolean) => place(ctx, mx, my + 20 - 20 * releve + (hors ? 40 * sort : 0), () => peindreSaTete(ctx, t, { fixe, gueule: 0.22 * fenetre(t, 3900, 4300) * (parle(t, LA_CHOSE.mots) ? 0.5 + 0.5 * Math.abs(Math.sin(t / 110)) : 0.15) + 0.85 * saute, peau, trait: encre }), 0.05 * Math.sin(t / 800), taille * (0.95 + 0.06 * Math.sin(t / 1100)) * (hors ? 1 + 0.02 * sort + 5 * saute : 1));
    const [w, h] = [vue.largeur * part, vue.hauteur * part], x0 = mx - w / 2, y0 = my - h / 2;
    ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, w, h); ctx.clip();
    dechirer(ctx, vue, t, 0.25 * fenetre(t, 3300, 3500) + 0.75 * cloche(fenetre(t, PRESENTE - 500, PRESENTE + 1500)) + 0.3 * recule * (1 - sort), () => {
      ctx.save(); ctx.translate(mx, my); ctx.scale(part, part); ctx.rotate(-1.45 * (1 - releve) + 0.02 * Math.sin(t / 240) * (1 - recule)); ctx.translate(-mx, -my); peindreLeCoin(ctx, vue, l * 0.8); if (sort <= 0) tete(false); ctx.restore();
    });
    torche(ctx, mx, my, 370 * (0.4 + 0.6 * part), l); ctx.restore();
    if (recule > 0.02) { ctx.lineWidth = 3; ctx.strokeStyle = `rgba(200,190,160,${0.5 * recule})`; ctx.strokeRect(x0, y0, w, h); }
    if (sort <= 0) return;
    /** Il pose une patte, puis l'autre, sur le bord de l'image, et passe la tête dehors. */
    ctx.save(); ctx.beginPath(); ctx.rect(x0, vue.y - 300, w, y0 + h - vue.y + 300); ctx.clip(); place(ctx, mx, my, () => tete0(ctx, tete, mx, my), 0, part + (1 - part) * sort); ctx.restore();
    const patte = (s: number, de: number) => { const u = adoucie(fenetre(t, de, de + 260)); if (u > 0) place(ctx, mx + s * w * 0.36, y0 + h + 90 * (1 - u), () => peindreSaPatte(ctx, peau, encre), s * -0.06, 0.62 * taille); };
    const pousse = adoucie(fenetre(t, OFFERT, OFFERT + 1300));
    patte(-1, SORT); if (pousse <= 0) patte(1, SORT + 700);
    if (pousse > 0) { const X = mx + w * (0.36 - 0.14 * pousse), Y = y0 + h + Math.min(30, vue.y + vue.hauteur - 128 * taille - y0 - h) * pousse; place(ctx, X, Y, () => peindreSaPatte(ctx, peau, encre), 0.05, (0.62 + 0.2 * pousse) * taille); place(ctx, X - 4, Y + 52 * taille, () => PAILLE(ctx), 0.04 * Math.sin(t / 500), (2.6 + 2.4 * pousse) * taille); }
    if (saute > 0) { place(ctx, mx, my, () => tete0(ctx, tete, mx, my)); voile(ctx, vue, `rgba(0,0,0,${fenetre(t, SAUT + 230, SAUT + 330)})`); }
  },
};
/** Sa tête hors de l'image, le milieu de l'écran ramené à l'origine. */
const tete0 = (ctx: Toile, tete: (hors: boolean) => void, mx: number, my: number) => { ctx.save(); ctx.translate(-mx, -my); tete(true); ctx.restore(); };

// Le montage ----------------------------------------------------------------------------------------------------------------
const PLANS = [SKEGGI, TOUTE_L_EQUIPE, PLAGE, PORT_REAVER, CROISIERE, JUNGLE, LES_GENS_D_ICI, CITADELLE, COTE_DES_VAMPIRES, EMPLOYE_DU_MOIS, TLAXTLAN, NUIT, IL_ETAIT_LA, COURSE, LE_COIN, LA_CHOSE];
const DEBUTS = PLANS.reduce<number[]>((d, { ms }) => [...d, d[d.length - 1] + ms], [0]);
const mots: Mots[] = PLANS.flatMap((plan, i) => plan.mots.map(([de, a, texte]) => ({ de: DEBUTS[i] + de, a: DEBUTS[i] + a, texte })));

export const GUIDE_DE_LUSTRIE: Scene = {
  dureeMs: DEBUTS[PLANS.length], fixe: 6500, mots,
  peindre(ctx, ms, cadre) {
    const i = Math.max(0, DEBUTS.findIndex((d) => d > ms) - 1), plan = PLANS[ms >= DEBUTS[PLANS.length] ? PLANS.length - 1 : i], vue = vueDe(cadre);
    ctx.save(); ctx.scale(vue.k, vue.k); ctx.translate(-vue.x, -vue.y); plan.peindre(ctx, ms - DEBUTS[PLANS.indexOf(plan)], vue); ctx.restore();
  },
};
