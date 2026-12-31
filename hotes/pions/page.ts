/**
 * LA PAGE DE L'HÔTE 2D (#5236) : ce que toute page web d'un jeu Warhammer partage par défaut, et qu'un projet surcharge
 * ou n'emploie pas. Les dessins des éléments (`dessinsDeLaPage`) : l'icône du catalogue, le portrait d'un combattant au
 * buste de son pion, les symboles des plans et le cadre de leur décor ; le glossaire des abréviations du livre, en bulle
 * au survol (`gloserLeLivre`) ; son stockage, le stockage local du navigateur (`STOCKAGE_DE_LA_PAGE`) ; et l'installation
 * de la page (`installerLaPage`) : ses préférences, les textures du kit, ses survols, son signalement
 * (`installerLeSignalement`), puis, à chaque vue rendue, son glossaire et sa scène posée à l'écran.
 */
import {
  apparenceDuCombattant,
  combattantDeLEcran,
  dessinDuPaysage,
  apparenceEnVue,
  armesAuPoing,
} from '../../src/hote/projection';
import { banniereDuCombattant, campEnVue, chevronsDuCombattant, type Banniere, type CampEnVue } from '../../src/hote/campDuCombattant';
import { motifsDesPlans } from '../../src/hote/elements';
import { dessinDeLIcone } from '../../src/hote/icones';
import { chargerLesPreferences } from '../../src/hote/preferences';
import { choixGarde, stockageWeb } from '../../src/hote/stockageWeb';
import { quiComprime } from '../../src/lib/stockage';
import { tableDuLivre } from '../../src/hote/texteDuLivre';
import { garanti } from '../../src/lib/garanti';
import { ajusterLaScene } from '../kit/ecran';
import type { DessinsDeLHote } from '../kit/elements';
import { defilerAuBesoin, defilerAuPied, montrerLesCochees, plierLesLignes } from '../kit/listes';
import { portrait, poserLesTextures } from '../kit/kit';
import { gloserAvec, installerLesSurvols } from '../kit/survols';
import { installerLesListesAChoisir, type ReglageDePage } from '../kit/saisies';
import { poserLeTheme, themePose, THEMES_DU_KIT, type ThemeDuKit } from '../kit/themes';
import { pionDeCarriere } from '../../src/hote/galerieDesPions';
import { armeEnMain, buste, DEGRADES_DES_FIGURINES, figurine } from './figures';
import { objetPeint } from './objetsPeints';
import { installerLeSignalement } from './signalement';

/** Le conteneur monté par `construireUnePage`, commun aux thèmes ordinaires et au jeu en plein écran. */
export function racineDeLaPage(): HTMLElement {
  const cible = 'main[data-theme], #jeu';
  return garanti(document.querySelector<HTMLElement>(cible), cible, 'racine de la page');
}

// Seuls les figurants anonymes sont stables. Un héros relit toujours son équipement courant.
const figurants = new Map<string, string>();
/** Le portrait d'un personnage hors de la partie, à son apparence `a`. */
export const portraitDePnj = (a: Parameters<typeof buste>[0]): string => portrait(buste(a, 'groupe'), 'neutre');
const figurant: NonNullable<DessinsDeLHote['pnj']> = (role, enPied) => {
  const cle = role + (enPied ? '/pied' : '/buste');
  const connu = figurants.get(cle);
  if (connu) return connu;
  const a = garanti(pionDeCarriere(role).apparence, role, 'figurant du décor');
  const dessin = enPied ? figurine(a, 'groupe') : portraitDePnj(a);
  figurants.set(cle, dessin);
  return dessin;
};

/** Les dessins des éléments d'une page : l'icône du catalogue (`dessinDeLIcone`), ni fond ni paysage, le portrait du
 *  combattant de la partie que lit `etat` (`combattantDeLEcran`), ou que l'écran montre hors d'elle (`horsPartie`), au
 *  buste de son pion, les symboles des plans
 *  (`motifsDesPlans`), le cadre de leur décor et la lecture des tables du livre (`tableDuLivre`). */
export const dessinsDeLaPage = (etat: () => Parameters<typeof combattantDeLEcran>[0], horsPartie: (id: string) => ReturnType<typeof combattantDeLEcran> = () => undefined): DessinsDeLHote => ({
  icone: dessinDeLIcone,
  fond: () => '',
  paysage: dessinDuPaysage,
  portrait: (id, taille, choisi) => {
    const c = garanti(horsPartie(id) ?? combattantDeLEcran(etat(), id), id, 'combattant d’un portrait');
    const camp = campEnVue(etat(), c);
    return portrait(buste(apparenceEnVue(etat(), c), camp), camp, { taille, choisi, sien: banniereDuCombattant(etat(), c)?.camp });
  },
  figurine: (id, versLaGauche) => {
    const c = garanti(horsPartie(id) ?? combattantDeLEcran(etat(), id), id, 'combattant d’une figurine');
    return figurine({ ...apparenceEnVue(etat(), c), deFace: versLaGauche !== undefined }, versLaGauche ?? campEnVue(etat(), c) !== 'groupe' ? 'ennemis' : 'groupe');
  },
  chevrons: (id) => chevronsDuCombattant(etat(), garanti(horsPartie(id) ?? combattantDeLEcran(etat(), id), id, 'combattant aux chevrons')),
  objet: objetPeint,
  arme: (id) => {
    const c = combattantDeLEcran(etat(), id);
    return c && armeEnMain(apparenceDuCombattant(c, undefined, armesAuPoing(etat())));
  },
  pnj: figurant,
  get motifs() { return motifsDesPlans(); },
  decor: { largeur: 100, hauteur: 64 },
  table: tableDuLivre,
});

/** Les dessins d'une page qui n'a pas de partie à lire. */
export const dessinsSansPartie = (): DessinsDeLHote => dessinsDeLaPage(() => { throw new Error('écran hors de la partie : aucun combattant à dessiner'); });

/** Ce que montre un personnage hors d'une partie, sous un id que lui seul porte sur la page. */
export interface FigureDAtelier extends Pick<ReturnType<typeof apparenceDuCombattant>, 'portee' | 'forme'> { id: string; camp: CampEnVue; sien?: Banniere['camp'] }
/** Les dessins `dessins`, chaque personnage à sa figure parmi `figures` ; rien de celui qui n'en a pas. */
export function dessinsAuxFigures(figures: readonly FigureDAtelier[], dessins: DessinsDeLHote): DessinsDeLHote {
  const parId = new Map(figures.map((f) => [f.id, f]));
  return {
    ...dessins,
    portrait: (id, taille) => { const f = parId.get(id); return f ? portrait(buste(f, f.camp), f.camp, { taille, sien: f.sien }) : ''; },
    figurine: (id, versLaGauche) => { const f = parId.get(id); return f ? figurine(f, versLaGauche ? 'ennemis' : 'groupe') : ''; },
    chevrons: () => undefined,
  };
}

/** Le stockage d'une page : le stockage local du navigateur, où persistent ses préférences (#6000) et ses sauvegardes,
 *  comprimées (`quiComprime`). */
export const STOCKAGE_DE_LA_PAGE = quiComprime(stockageWeb('localStorage'));

/** La vie d'un écran que rien ne ferme avant la page. */
export const VIE_DE_LA_PAGE: AbortSignal = new AbortController().signal;

const TOUS_LES_THEMES = Object.keys(THEMES_DU_KIT) as ThemeDuKit[];
/** Les thèmes que la page installée offre : `bois`, que la grande scène ne lit pas, n'y est que s'il est celui de la page. */
let themes: readonly ThemeDuKit[] = TOUS_LES_THEMES;
/** Le thème du kit que le joueur a choisi, le même pour toutes les pages du site, `defaut` s'il n'a rien choisi que la page offre. */
const themeGarde = (defaut: ThemeDuKit) => choixGarde('wfrp4.theme', themes, defaut);
/** Le geste `data-a` qui choisit le thème, sa clé en `data-k`. */
export const CHOISIR_LE_THEME = 'theme';
/** Le thème posé à la page, en réglage que ses menus offrent. */
export const reglageDuTheme = (): ReglageDePage => ({ nom: 'Thème', a: CHOISIR_LE_THEME, valeurs: themes.map((k) => [k, THEMES_DU_KIT[k]]), tenue: themePose() });
/** Pose le thème `cle` du réglage et le garde pour toutes les pages. */
export function choisirLeTheme(cle: string): void {
  const garde = themeGarde(themePose());
  garde.choisir(cle as ThemeDuKit);
  poserLeTheme(garde.lire());
}

/** Le sens des abréviations du livre que l'interface affiche, en bulle au survol. */
const GLOSSAIRE: Record<string, string> = {
  BF: 'Bonus de Force', BE: 'Bonus d’Endurance', PA: 'Points d’Armure', PB: 'Points de Blessures',
  'DR net': 'Les Degrés de Réussite d’un camp moins ceux de l’autre : ce qui les sépare', DR: 'Degrés de Réussite : plus il y en a, mieux c’est réussi ; sous zéro, c’est raté',
  CC: 'Capacité de Combat', CT: 'Capacité de Tir', Ag: 'Agilité', Dex: 'Dextérité', Int: 'Intelligence', FM: 'Force Mentale',
  Soc: 'Sociabilité', PX: 'Points d’Expérience', CO: 'Couronnes d’or', 'Enc.': 'Encombrement',
};

/** Pose sa bulle sur chaque abréviation du livre dans les textes d'une racine. */
export const gloserLeLivre = gloserAvec(GLOSSAIRE);

/** Pose le thème choisi, `theme` par défaut (`themeGarde`), les préférences que garde le stockage de la page (`chargerLesPreferences`) et les textures du kit
 *  (`poserLesTextures`), installe le temps de `vie` les survols de la page (`installerLesSurvols`), les tables du livre lues dans leur texte
 *  (`tableDuLivre`), son signalement (`installerLeSignalement`) et ses listes à choisir (`installerLesListesAChoisir`) ; rend ce qui pose une vue rendue sous `racine` : sa scène posée à l'écran à la hauteur
 *  `hauteur` d'un gabarit (`ajusterLaScene`), puis ses abréviations du livre glosées (`gloserLeLivre`), ses lignes de liste
 *  pliées (`plierLesLignes`), ce qui ne défile qu'au besoin défilant s'il déborde (`defilerAuBesoin`), la ligne cochée de
 *  chaque liste défilante en vue (`montrerLesCochees`) et ce qui se lit de son pied à sa fin (`defilerAuPied`). */
export function installerLaPage(theme: ThemeDuKit = 'bois', vie = VIE_DE_LA_PAGE): (racine: ParentNode, hauteur?: number) => void {
  themes = theme === 'bois' ? TOUS_LES_THEMES : TOUS_LES_THEMES.filter((k) => k !== 'bois');
  poserLeTheme(themeGarde(theme).lire());
  chargerLesPreferences(STOCKAGE_DE_LA_PAGE);
  poserLesTextures();
  document.body.insertAdjacentHTML('beforeend', DEGRADES_DES_FIGURINES);
  installerLesSurvols({ table: tableDuLivre, vie });
  installerLeSignalement(dessinsSansPartie());
  installerLesListesAChoisir();
  return (racine, hauteur) => {
    if (hauteur !== undefined) ajusterLaScene(hauteur);
    gloserLeLivre(racine);
    plierLesLignes(racine);
    defilerAuBesoin(racine);
    montrerLesCochees(racine);
    defilerAuPied(racine);
  };
}

/** Joue `calcul` une fois peint ce que la page montre, ou aussitôt d'une page cachée, que le navigateur ne peint pas ; sans `Worker` (jsdom), sur-le-champ. Son échec rejette la promesse,
 *  qu'une page attend à son démarrage pour dire qu'elle n'a pas pu ouvrir. MyEdO/game#7392, #7810 */
export async function apresLaPeinture(calcul: () => void): Promise<void> {
  if (typeof Worker !== 'undefined') await new Promise<void>((peinte) => {
    if (document.visibilityState === 'hidden') setTimeout(peinte);
    else requestAnimationFrame(() => setTimeout(peinte));
  });
  calcul();
}

/** Joue `faire` au premier appel, puis plus rien ; un échec laisse l'appel suivant le rejouer. La partie neuve s'ouvre
 *  ainsi derrière l'écran titre une fois peint (`apresLaPeinture`), ou au premier geste s'il le devance. #7810 */
export function uneFois(faire: () => void): () => void {
  let fait = false;
  return () => {
    if (fait) return;
    faire();
    fait = true;
  };
}
