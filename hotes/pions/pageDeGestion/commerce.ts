/** Le commerce d'un lieu et ses pages : ce qui s'y dessine et ce qu'un geste y retient. */
import { auService, preparerAQuai, type TenueAuCommerce } from '../../../src/hote/commerce';
import type { Appel, Jeu } from '../../../src/hote/elements';
import { clesARetenir, cleDuJeu } from '../../../src/hote/fenetreDeCombat';
import { quitteLeLieuTenu } from '../../../src/hote/lieuTenu';
import { decorDeLaBataille } from '../../kit/bataille';
import { decorDeLaSalle } from '../../kit/decorDeLaSalle';
import { decorDuMarche } from '../../kit/decorDuMarche';
import type { DessinsDeLHote } from '../../kit/elements';
import { monterLeGabarit } from '../../kit/gabarits';
import { defilementDeLaPage, defilerLaPage, surUneColonne, type Cadre } from './cadre';
import { retenirLeDecor, type Gestion, type Negoce } from './tenue';
import { alEcranDuLieu, type PageDuLieu, type Panneau } from './vue';

const DECORS_DU_LIEU: Record<PageDuLieu, (d: DessinsDeLHote) => string> = { tenir: decorDeLaBataille, gouverner: () => decorDeLaSalle([], 4), garder: decorDeLaBataille };

/** Les listes de la page, à leur titre, la première de chaque titre. */
const listesDe = (g: Gestion): Map<string, HTMLElement> => new Map([...g.vue.querySelectorAll<HTMLElement>('.fond, [data-defile]')].reverse()
  .map((e) => [e.querySelector('.nom-propre, .titre, .rub, .rubrique')?.textContent ?? '', e] as const));

/** Ne laisse que la fenêtre d'un jet sous la main. */
const tenirAuJet = (g: Gestion): void => {
  g.vue.querySelectorAll<HTMLElement>('.scene-fixe > :not([data-piece="fenetre"])').forEach((el) => { el.inert = true; });
  (g.vue.querySelector<HTMLElement>('[data-piece="fenetre"] [data-jeu].armee:enabled') ?? g.vue.querySelector<HTMLElement>('[data-piece="fenetre"] [data-jeu]:enabled'))?.focus();
};

/** Dessine le commerce, l'étal ou la page du lieu de la vue `v`, s'il s'y en ouvre un. */
export function dessinerLeCommerce(g: Gestion, v: Panneau, c: Cadre): boolean {
  if (v.page && g.pageDuLieu?.nom !== v.page) g.pageDuLieu = { nom: v.page, tenue: {} };
  const tenue = g.negoce?.tenue ?? g.pageDuLieu?.tenue ?? {};
  if (!alEcranDuLieu(v, v.disposition ?? '') && !v.zones['fenetre.titre'].length) g.pageDuLieu = undefined;
  if (g.pageDuLieu) g.pageDuLieu.tenue = tenue;
  const duCommerce = g.pageDuLieu ? v.pagesDuLieu?.[g.pageDuLieu.nom](tenue) : v.commerce?.(tenue);
  const auMarche = !!duCommerce?.['commerce.services']?.length, auJet = !!duCommerce?.['fenetre.titre']?.length;
  const etal = v.disposition === 'marchand' ? v.zones : auJet && !auMarche ? g.negoce?.etal : undefined;
  if (!duCommerce && !etal) return false;
  const auQuai = v.disposition === 'port' || (auJet && !!g.negoce?.auQuai);
  const z = { ...v.zones, 'journal.lignes': [], ...duCommerce };
  const o = { avis: c.message, decor: g.pageDuLieu ? DECORS_DU_LIEU[g.pageDuLieu.nom](g.dessins) : decorDuMarche(auQuai) };
  const montrer = auJet ? '[data-piece="fenetre"]' : g.negoce?.montrer;
  const haut = g.negoce ? defilementDeLaPage(g) : 0;
  // Une liste garde son défilement tant que ce qui l'ouvre ne change pas.
  const hauts = [...listesDe(g)].map(([cle, e]) => [cle, e.scrollTop] as const);
  g.negoce = { vue: v, auQuai, tenue, etal, aRetenir: auJet ? clesARetenir(v.zones) : new Set() };
  c.poser(etal ? monterLeGabarit('echoppe', etal, g.dessins, { ...o, choisi: tenue.choisi, jet: auJet ? monterLeGabarit('fenetreDeCombat', z, g.dessins) : '' })
    : monterLeGabarit('commerce', z, g.dessins, { ...tenue, ...o }), () => {
    retenirLeDecor(g);
    if (auJet) tenirAuJet(g);
    const suivantes = listesDe(g);
    for (const [cle, y] of hauts) if (y) suivantes.get(cle)?.scrollTo(0, y);
    if (!surUneColonne()) return;
    if (montrer) g.vue.querySelector(montrer)?.scrollIntoView({ block: 'start' });
    else defilerLaPage(g, haut);
  });
  return true;
}

/** Ce que tient la page du commerce sous sa tenue `tenue`, une pièce pressée. */
export function tenueAuClic(tenue: TenueAuCommerce, { commerceService: service, commerceChoisi: choisi, commerceVoie: voie }: DOMStringMap): TenueAuCommerce {
  if (service) return auService(tenue, service);
  return choisi ? { ...tenue, choisi, voie: undefined, recrues: undefined, hommes: undefined } : { ...tenue, voie, hommes: undefined };
}

/** Joue `jeu` au commerce `n` : ce qui se prépare à quai et la valeur à retenir d'un choix restent à la page, que
 *  `redessiner` montre ; ce que joue `jouer` les solde. */
export function jouerAuCommerce(g: Gestion, n: Negoce, jeu: Appel, jouer: (jeu: Jeu) => void, redessiner: () => void): void {
  if (quitteLeLieuTenu(jeu)) {
    g.pageDuLieu = undefined;
    return n.vue.quitterLeLieu ? n.vue.quitterLeLieu() : redessiner();
  }
  const preparee = preparerAQuai(n.tenue, jeu), cle = cleDuJeu(jeu);
  if (preparee ?? (n.aRetenir.has(cle) && n.tenue.retenue !== cle)) {
    n.tenue = preparee ?? { ...n.tenue, retenue: cle };
    return redessiner();
  }
  const { service, choisi, voie } = n.tenue;
  n.tenue = { service, choisi, voie };
  jouer(jeu);
}
