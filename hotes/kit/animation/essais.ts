/**
 * LES ESSAIS DU STUDIO : chaque mouvement joué en boucle par les figurines que lui donne une page, qu'une recherche filtre par
 * libellé ou id. MyEdO/game#7981
 */
import { densiteDeLEcran, mouvementReduit } from '../effets';
import { cadre, esc, onglets } from '../kit';
import { cloche } from '../peinture';
import { champ } from '../saisies';
import { rubrique, titre } from '../textes';
import { peindreActeur } from './acteur';
import { RAGE, RUGIT_MS } from './assauts';
import type { Corps } from './corps';
import { enMarche, porter } from './gestes';
import { lanterne, torche } from './objets';
import type { Allure } from './pose';
import { jouer, type Temps } from './postures';
import { AVANT_LE_TIR_MS, enMainAuTir, tir, type NomDeTir } from './tirs';

/** L'allure de `corps` à `ms` millisecondes de l'essai. */
type Essai = (corps: Corps, ms: number) => Allure;
/** Le pas d'une promenade, en unités de la figurine par seconde. */
const PROMENADE = 34;
/** Et sa course, en unités par milliseconde. */
const COURSE = 0.19;
const auPas = (ms: number): Allure => ({ vue: 'profil', marche: { chemin: (PROMENADE * ms) / 1000, ampleur: 0.8 } });
const souffle = (ms: number) => 0.5 + 0.5 * Math.sin(ms / 620);

/** Un `jeu` de postures repris tous les `tour`, ou le repos d'un corps sans bras. */
const enBoucle = (jeu: readonly Temps[], tour: number): Essai => (corps, ms) => (corps.bras ? jouer(corps, ms % tour, jeu, { echelle: 1, objet: 'arme' }).allure : { souffle: souffle(ms) });

/** Le tir `nom` repris sans fin. */
const auTir = (nom: NomDeTir): Essai => (corps, ms) => {
  const t = ms % 2200;
  if (!corps.bras) return { souffle: souffle(ms) };
  return jouer(corps, t, tir(nom, AVANT_LE_TIR_MS + 200, { x: 0, sens: 1, echelle: 1 }), { echelle: 1, ...enMainAuTir(nom, t - AVANT_LE_TIR_MS - 200), ...(nom === 'epaule' || nom === 'arbalete' ? { aDeux: 1 } : {}) }).allure;
};

/** Les essais, sous le nom que montre la page. */
export const ESSAIS = {
  repos: { titre: 'Au repos', allure: (_, ms) => ({ souffle: souffle(ms) }) },
  marche: { titre: 'Marche', allure: (corps, ms) => { const a = auPas(ms); return { ...a, mains: porter(corps, a, [null, null]) }; } },
  face: { titre: 'Marche vers nous', allure: (corps, ms) => { const a: Allure = { ...auPas(ms), vue: 'face' }; return { ...a, mains: porter(corps, a, [null, null]) }; } },
  dos: { titre: 'Marche de dos', allure: (corps, ms) => { const a: Allure = { ...auPas(ms), vue: 'dos' }; return { ...a, mains: porter(corps, a, [null, null]) }; } },
  lanterne: { titre: 'Marche, une lanterne à la main', allure: (corps, ms) => { const a = auPas(ms); return { ...a, mains: porter(corps, a, [['lanterne', lanterne(ms)], null]) }; } },
  deuxMains: { titre: 'Avance, son arme à deux mains', allure: (corps, ms) => { const a = auPas(ms); return { ...a, penche: 0.06, mains: porter(corps, a, ['hampe', ['garde', 'arme']]) }; } },
  torche: { titre: 'Lève une torche', allure: (corps, ms) => { const a: Allure = { quart: 0.4, souffle: souffle(ms) }; return { ...a, mains: porter(corps, a, [null, ['torche', torche(ms)]]) }; } },
  garde: { titre: 'Avance, l’arme en garde', allure: (corps, ms) => { const a = auPas(ms); return { ...a, penche: 0.06, mains: porter(corps, a, [null, ['garde', 'arme']]) }; } },
  epaule: { titre: 'Marche, l’arme sur l’épaule', allure: (corps, ms) => { const a = auPas(ms); return { ...a, mains: porter(corps, a, [null, ['epaule', 'arme']]) }; } },
  charge: { titre: 'Charge', allure: (corps, ms) => { const a = enMarche(corps, { chemin: COURSE * ms, ampleur: 1, vitesse: COURSE }, false); return { ...a, visage: { colere: 0.9, ouvre: 0.8 }, mains: porter(corps, a, [null, ['charge', 'arme']]) }; } },
  frappe: { titre: 'Frappe', allure: enBoucle([[0, 0, 'garde'], [500, -4, 'elan'], [760, 10, 'fente', 'sec'], [900, 10, 'fente'], [1100, 12, 'suite', 'jete'], [1700, 0, 'garde'], [2200, 0, 'garde']], 2200) },
  arc: { titre: 'Tire à l’arc', allure: auTir('arc') },
  arbalete: { titre: 'Tire, bande et recharge', allure: auTir('arbalete') },
  fusil: { titre: 'Épaule et tire', allure: auTir('epaule') },
  pistolet: { titre: 'Tire d’une main', allure: auTir('poing') },
  lance: { titre: 'Lance son arme', allure: auTir('jet') },
  sort: { titre: 'Jette un sort', allure: auTir('sort') },
  encaisse: { titre: 'Encaisse un coup', allure: enBoucle([[0, 0, 'garde'], [600, 0, 'garde'], [760, -10, 'recule', 'jete'], [1500, 0, 'garde'], [2000, 0, 'garde']], 2000) },
  tombe: { titre: 'Tombe', allure: enBoucle([[0, 0, 'garde'], [500, 0, 'garde'], [650, -8, 'recule', 'jete'], [1000, -10, 'cede', 'tombe'], [1400, -12, 'surLeDos', 'tombe'], [3200, -12, 'surLeDos']], 3200) },
  roulade: { titre: 'Roule sous un coup', allure: enBoucle([[0, -30, 'garde'], [400, -30, 'garde'], [560, -22, 'boule', 'jete'], [780, 2, 'boule', 'doux', { tour: 0.5 }], [1000, 24, 'boule', 'doux', { tour: 1 }], [1300, 30, 'garde', 'jete'], [2300, 30, 'garde'], [3000, -30, 'garde']], 3000) },
  leve: { titre: 'Lève haut et abat', allure: enBoucle([[0, 0, 'garde'], [320, -4, 'elanHaut'], [640, -4, 'elanHaut'], [900, 10, 'abat', 'sec'], [1250, 10, 'abat'], [1700, 0, 'garde', 'jete'], [2400, 0, 'garde']], 2400) },
  rugit: { titre: 'Rugit', allure: (corps, ms) => { const t = ms % 2200, a = enBoucle(RAGE, 2200)(corps, ms); return t > RUGIT_MS[0] && t < RUGIT_MS[1] ? { ...a, visage: { colere: 1, ouvre: 1 } } : a; } },
  pied: { titre: 'Donne un coup de pied', allure: enBoucle([[0, 0, 'garde'], [300, 2, 'genouHaut'], [500, 9, 'coupDePied', 'sec'], [650, 9, 'coupDePied'], [1100, 0, 'garde'], [1700, 0, 'garde']], 1700) },
  bond: { titre: 'Bondit et abat', allure: enBoucle([[0, -26, 'garde'], [240, -24, 'ramasse'], [490, -10, 'bond', 'jete'], [720, 7, 'abat', 'sec'], [1000, 7, 'abat'], [1560, -26, 'garde'], [2200, -26, 'garde']], 2200) },
  genou: { titre: 'Met un genou à terre', allure: enBoucle([[0, 0, 'debout'], [900, 0, 'genou'], [2400, 0, 'genou'], [3200, 0, 'debout'], [3600, 0, 'debout']], 3600) },
  parle: { titre: 'Parle', allure: (corps, ms) => {
    const dit = Math.abs(Math.sin(ms / 95) * Math.sin(ms / 410)), geste = cloche((ms % 2600) / 2600), a: Allure = { quart: 0.4, hoche: 0.03 * Math.sin(ms / 300) };
    return { ...a, visage: { ouvre: dit, regard: [0.8, 0], clos: ms % 3100 < 130 ? 1 : 0 }, mains: porter(corps, a, [null, geste > 0.4 ? ['tend', 'paume'] : null]) };
  } },
  colere: { titre: 'En colère', allure: (_, ms) => ({ hoche: 0.02 * Math.sin(ms / 60), visage: { colere: 1, clos: 0.15, sourire: -0.6 } }) },
  peur: { titre: 'A peur', allure: (_, ms) => ({ plie: 0.12, penche: 0.02 * Math.sin(ms / 45), visage: { colere: -1, clos: -0.35, ouvre: 0.4, regard: [Math.sin(ms / 400), 0] } }) },
  sourire: { titre: 'Sourit', allure: () => ({ visage: { sourire: 1, colere: -0.2 } }) },
} as const satisfies Record<string, { titre: string; allure: Essai }>;
export type NomDEssai = keyof typeof ESSAIS;

/** Une figurine de la page : son corps, lu quand elle se peint, et la place qu'elle prend, en unités de la figurine. */
export interface ActeurDEssai { id: string; libelle: string; corps: () => Corps; largeur: number; hauteur: number }
export interface GroupeDActeurs { titre: string; acteurs: readonly ActeurDEssai[] }

/** L'échelle d'un acteur sur la page, et la marge de sa toile autour de son emprise, en unités de la figurine. */
const ECHELLE = 1.6, MARGE = 16;

const onglet = (choisi: NomDEssai) => onglets(Object.entries(ESSAIS).map(([id, e]): [string, string] => [id, e.titre]), choisi, { geste: 'essai' });

/** Monte la page dans `racine` : chaque toile à l'écran se repeint à chaque image, une seule fois sous mouvement réduit. */
export function monterLesEssais(racine: HTMLElement, sections: readonly { titre: string; groupes: readonly GroupeDActeurs[] }[]): void {
  let essai: NomDEssai = 'marche';
  racine.innerHTML = `${titre({ texte: 'Studio d’animation', ecran: true })}<div data-essais>${onglet(essai)}</div>${champ('Chercher', 'data-recherche', { attente: 'libellé ou id' })}`
    + sections.map((s) => cadre(s.groupes.map((g) => `${rubrique({ texte: esc(g.titre) })}<div class="acteurs">${g.acteurs.map(({ id, libelle }) =>
      `<figure data-cherche="${esc(`${libelle} ${id}`.toLowerCase())}"><canvas data-acteur="${esc(id)}"></canvas><figcaption>${esc(libelle)}<code>${esc(id)}</code></figcaption></figure>`).join('')}</div>`).join(''), { ruban: s.titre })).join('');
  const acteurs = new Map(sections.flatMap((s) => s.groupes.flatMap((g) => g.acteurs)).map((a) => [a.id, a])), visibles = new Set<HTMLCanvasElement>(), densite = densiteDeLEcran(devicePixelRatio);
  const peindre = (toile: HTMLCanvasElement, ms: number) => {
    const ctx = toile.getContext('2d')!, k = ECHELLE * densite;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, toile.width, toile.height);
    const corps = acteurs.get(toile.dataset.acteur!)!.corps();
    peindreActeur(ctx, corps, { x: toile.width / 2, y: toile.height - MARGE * k, echelle: k }, ESSAIS[essai].allure(corps, ms));
  };
  const image = (ms: number) => { for (const toile of visibles) peindre(toile, ms); if (!mouvementReduit()) requestAnimationFrame(image); };
  const guet = new IntersectionObserver((vues) => { for (const { target, isIntersecting } of vues) visibles[isIntersecting ? 'add' : 'delete'](target as HTMLCanvasElement); if (mouvementReduit()) requestAnimationFrame(image); });
  racine.querySelectorAll<HTMLCanvasElement>('[data-acteur]').forEach((toile) => {
    const { largeur, hauteur } = acteurs.get(toile.dataset.acteur!)!, [l, h] = [largeur + 2 * MARGE, hauteur + 2 * MARGE];
    [toile.width, toile.height] = [l * ECHELLE * densite, h * ECHELLE * densite];
    toile.style.width = `${l * ECHELLE}px`;
    guet.observe(toile);
  });
  racine.addEventListener('click', (ev) => {
    const id = (ev.target as Element).closest<HTMLElement>('[data-a="essai"]')?.dataset.k;
    if (!id) return;
    essai = id as NomDEssai;
    racine.querySelector('[data-essais]')!.innerHTML = onglet(essai);
    if (mouvementReduit()) requestAnimationFrame(image);
  });
  racine.querySelector<HTMLInputElement>('[data-recherche]')!.addEventListener('input', (ev) => {
    const cherche = (ev.target as HTMLInputElement).value.trim().toLowerCase();
    racine.querySelectorAll<HTMLElement>('[data-cherche]').forEach((el) => { el.hidden = !el.dataset.cherche!.includes(cherche); });
  });
  requestAnimationFrame(image);
}
