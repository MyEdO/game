/**
 * L'ouverture (#4411, MyEdO/game#7160) : le grand titre libre en gothique dorée et la colonne des entrées, que portent
 * les écrans posés hors du jeu ; l'écran titre (`ecranTitre`), devant toute partie, sur les zones `accueil.*` de l'hôte
 * (`zonesDeLEcranTitre`, `zonesDeLAccueil` de `src/hote/accueil.ts`) ; le menu de la partie (`menuDeLaPartie`), la pause par-dessus le jeu, sur les zones
 * `partie.*` de l'hôte (`zonesDeLaPartie` de `src/hote/groupe.ts`, `zonesDeLaPause` de `src/hote/sauvegardes.ts`).
 * Chaînes HTML que dessine `ouverture.css`.
 */
import type { ZonesDeLAccueil, ZonesDeLEcranTitre } from '../../src/hote/accueil';
import type { ZonesDeLEcran } from '../../src/hote/ecran/zones';
import type { Entite, Ligne, Paysage } from '../../src/hote/elements';
import type { ZonesDeLaPause } from '../../src/hote/sauvegardes';
import { CADRES, auxPlaces, ecran, place } from './ecran';
import { bouton, gesteDuBouton, texteSurvole, type DessinsDeLHote, type GesteDePage } from './elements';
import type { Gabarit } from './gabarits';
import { coins, esc, gesteEnRond, outil, plaque, rond, type GesteEnRond } from './kit';
import { filet, separateur } from './listes';
import { releve } from './textes';

/** Le gabarit du menu de la partie : au grand titre libre, le nom du menu sous ce que la pause en dit ; la colonne des
 *  entrées, les gestes de la partie et ce que la pause dit de la dernière sauvegarde. Son icône est celle du rond qui
 *  l'ouvre et le referme. */
export const MENU = {
  titre: { icone: 'interface/reglages', zone: 'partie.menu', au: 'libre' },
  cadres: [
    { role: 'titre-libre', ruban: '', zones: ['partie.pause'] },
    { role: 'entrees', ruban: '', zones: ['partie.gestes', 'partie.pause'] },
  ],
  socle: [],
} as const satisfies Gabarit;

/** Le gabarit de l'écran titre : au grand titre libre, le jeu sous son sur-titre, sa campagne dessous ; la colonne des
 *  entrées, « Continuer » et la sauvegarde qu'il charge, les entrées de jeu, puis les gestes de la partie offerts sans
 *  partie ouverte (les sauvegardes) ; la rangée des outils. */
export const ACCUEIL = {
  titre: { icone: '', zone: 'accueil.titre', au: 'libre' },
  cadres: [
    { role: 'titre-libre', ruban: '', zones: ['accueil.titre'] },
    { role: 'entrees', ruban: '', zones: ['accueil.reprise', 'accueil.gestes', 'partie.gestes'] },
    { role: 'outils', ruban: '', zones: ['accueil.gestes'] },
  ],
  socle: [],
} as const satisfies Gabarit;

/** Le geste local qui ouvre le menu de la partie, que la page écoute. */
export const OUVRIR_LE_MENU = 'menu';

/** Les dessins `d`, l'objet peint devant l'icône au trait ; ceux que l'hôte tire à la demande ne se lisent pas ici. */
const enPeinture = <D extends Pick<DessinsDeLHote, 'icone' | 'objet'>>(d: D): D =>
  Object.create(d, { icone: { value: (id: string) => { const svg = d.objet?.(id); return svg ? { svg } : d.icone(id); } } }) as D;

/** Le rond qui ouvre le menu de la partie (`partie.menu` : son nom, son dessin), au coin de la page : le geste local
 *  `OUVRIR_LE_MENU` ; à sa gauche, les `pages` que l'écran ouvre. */
export const rondDuMenu = (z: Partial<Pick<ZonesDeLEcran, 'partie.menu'>>, d: Pick<DessinsDeLHote, 'icone' | 'objet'>, pages: readonly GesteEnRond[] = []): string => (z['partie.menu'] ?? []).map((m) => {
  const icone = m.elements.find((x) => x.type === 'icone')?.icone ?? MENU.titre.icone;
  return `<div class="coin-de-partie">${pages.map((g) => gesteEnRond(g)).join('')}${rond(enPeinture(d).icone(icone), esc(m.nom), `data-geste="${OUVRIR_LE_MENU}"`)}</div>`;
}).join('');

/** Le grand titre libre, chaque part à sa place (`titre-libre/*`) : son sur-titre, son nom en gothique dorée, le filet,
 *  ce qui le suit ; sous le cadre, la toile et le corps ; `attrs`, ceux du cadre, qui le nomment. */
export const titreLibre = ({ sur, nom, filet: trait = false, suite = '', toile = '', corps = '', attrs = '' }: { sur: string; nom: string; filet?: boolean; suite?: string; toile?: string; corps?: string; attrs?: string }): string =>
  `<div class="titre-libre"${attrs ? ` ${attrs}` : ''} data-piece="titre-libre" ${place(CADRES['titre-libre'])} data-primitive="titreLibre">${auxPlaces('titre-libre', {
    sur: `<div class="sur rubrique ombre">${sur}</div>`, nom: `<div class="nom gothique"${releve('titre')}>${nom}</div>`,
    filet: trait && filet({ losange: true, or: true }), suite, toile, corps,
  }, 'titreLibre')}</div>`;

/** La colonne des entrées, chacune à sa place (`entrees/*`) : la principale, sous elle ce qu'elle reprend, les autres et
 *  ce qui les suit. */
export const entrees = ({ principale, reprise = '', autres }: { principale: string; reprise?: string; autres: string }): string =>
  `<div data-piece="entrees" ${place(CADRES.entrees)} data-primitive="entrees">${auxPlaces('entrees', {
    principale, reprise: reprise && `<div class="reprise ombre">${reprise}</div>`, autres,
  }, 'entrees')}</div>`;

/** Les lignes de l'entité `e`, par leur id. */
const ligneDe = (e: Entite, id: string): Ligne | undefined => e.elements.find((x): x is Ligne => x.type === 'ligne' && x.id === id);

/** Un instant de jeu (`instantDeJeu`, une entité nommée de son lieu) sous l'entrée qui le reprend : son lieu en petites
 *  capitales, sa date, son heure ; le lieu absent se tait. */
export const instantRepris = (i: Entite): string =>
  [i.nom && `<span class="rubrique">${esc(i.nom)}</span>`, ...['date', 'heure'].map((id) => { const l = ligneDe(i, id); return l && texteSurvole(l); })].filter(Boolean).join(separateur());

/** L'écran titre sur les zones `accueil.*` : le grand titre, le nom du jeu sous son sur-titre, sa campagne sous le
 *  filet, son décor derrière ; la colonne des entrées : « Continuer » armé et, sous lui, l'instant qu'il reprend (sa `page`), puis les
 *  entrées de jeu et les gestes de la partie, puis ceux que la page y ajoute (`o.raccourcis`), le premier armé quand rien n'est à
 *  continuer ; la rangée des outils (la `place` `outils`). */
export function ecranTitre(z: Partial<ZonesDeLEcranTitre & ZonesDeLAccueil & Pick<ZonesDeLEcran, 'partie.gestes'>>, dessins: DessinsDeLHote, o: { raccourcis?: readonly GesteDePage[] } = {}): string {
  const d = enPeinture(dessins);
  const titre = z['accueil.titre']?.[0];
  if (!titre) return '';
  const gestes = z['accueil.gestes'] ?? [];
  const outils = gestes.filter((b) => b.place === 'outils');
  const [principale, ...autres] = [...(z['accueil.reprise'] ?? []), ...gestes.filter((b) => !outils.includes(b)), ...(z['partie.gestes'] ?? [])];
  const colonne = [principale, ...autres].filter((b) => !!b).map((b, k) => bouton({ ...b, focus: k === 0 }, d, 'appel'))
    .concat((o.raccourcis ?? []).map((g, k) => entreeLocale(g, d, !principale && k === 0)));
  const cadres = [
    titreLibre({ sur: esc(ligneDe(titre, 'sur')?.texte ?? ''), nom: esc(titre.nom), filet: true, suite: `<div class="campagne gothique ombre">${esc(ligneDe(titre, 'campagne')?.texte ?? '')}</div>` }),
    entrees({
      principale: colonne[0] ?? '',
      reprise: principale?.page ? instantRepris(principale.page) : '',
      autres: colonne.slice(1).join(''),
    }),
    outils.length ? `<div data-piece="outils" ${place(CADRES.outils)}>${outils.map((b) => outil(d.icone(b.icone ?? ''), esc(b.libelle), gesteDuBouton(b), { taille: 'grand', ferme: b.refus !== null })).join('')}</div>` : '',
  ].join('');
  const decor = titre.elements.find((e): e is Paysage => e.type === 'paysage');
  return ecran({ nom: titre.nom, decor: decor && d.paysage(decor.paysage), cadres });
}

/** Un geste local de la page en entrée : sa plaque d'appel à son dessin, armée quand elle est la principale. */
const entreeLocale = (g: GesteDePage, d: DessinsDeLHote, armee = false): string =>
  plaque(esc(g.libelle), `data-geste="${esc(g.id)}"`, { armee, fermee: g.refus !== null, titre: esc(g.refus ?? ''), icone: g.icone ? d.icone(g.icone) : undefined, taille: 'appel' });

/** Le menu de la partie sur les zones `partie.*` : le grand titre, le nom du menu sous le sur-titre de la pause ; la
 *  colonne des entrées : `o.geste`, le geste local qui reprend la partie, armé, et sous lui l'instant de la partie (la
 *  `page` du menu) ; les gestes de la partie, puis ceux que la page y ajoute (`o.raccourcis`) ; `o.aide`, le geste local
 *  hors du jeu, à côté du rond du menu, ou après eux sur un écran étroit ; sous un trait, le geste
 *  qui la quitte ; ce que la pause dit de la dernière sauvegarde automatique ; au coin, le rond du menu, armé, qui le
 *  referme. Posé sur le jeu, qu'il voile. */
export function menuDeLaPartie(z: Partial<Pick<ZonesDeLEcran, 'partie.menu' | 'partie.gestes'> & ZonesDeLaPause>, d: DessinsDeLHote, o: { geste?: GesteDePage; raccourcis?: readonly GesteDePage[]; aide?: GesteDePage } = {}): string {
  const menu = z['partie.menu']?.[0];
  if (!menu) return '';
  const dit = (id: string): string => z['partie.pause']?.find((l) => l.id === id)?.texte ?? '';
  const gestes = z['partie.gestes'] ?? [];
  const sorties = gestes.filter((b) => 'quitter' in b.jeu);
  const auto = dit('auto');
  const cadres = [
    titreLibre({ sur: esc(dit('sur')), nom: esc(menu.nom), filet: true }),
    entrees({
      principale: o.geste ? entreeLocale(o.geste, d, true) : '',
      reprise: menu.page ? instantRepris(menu.page) : '',
      autres: `${gestes.filter((b) => !sorties.includes(b)).map((b) => bouton(b, d, 'appel')).join('')}${(o.raccourcis ?? []).map((g) => entreeLocale(g, d)).join('')}${
        o.aide ? `<div class="au-coin">${entreeLocale(o.aide, d)}</div>` : ''}${
        sorties.length ? `${filet({ fondu: true, or: true })}${sorties.map((b) => bouton(b, d, 'appel')).join('')}` : ''}${auto ? `<div class="dernier ombre">${esc(auto)}</div>` : ''}`,
    }),
    o.geste ? coins(rond(d.icone(menu.elements.find((x) => x.type === 'icone')?.icone ?? MENU.titre.icone), esc(menu.nom), `data-geste="${esc(o.geste.id)}"`, 'grand', { arme: true }), `data-piece="coins" ${place(CADRES.coins)}`) : '',
  ].join('');
  return ecran({ nom: menu.nom, cadres, classe: 'sur-le-jeu' });
}
