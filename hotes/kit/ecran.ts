/**
 * La scène du kit (MyEdO/game#5805) : ses rectangles (`CADRES`, 1280 × 720), son échelle à l'écran (`ajusterLaScene`), le
 * titre serré à sa place et le cadre posé près de ce qu'il montre (`ancrerLeCadre`).
 */
/** Un rectangle de la scène fixe : x, y, largeur, hauteur. */
export type Rect = [number, number, number, number];

/** La table rôle → rectangle de la scène fixe (`Rect`) : chaque cadre récurrent
 *  y a sa ligne, la même dans tous les états et sur tous les écrans, et son contenu s'y adapte (fiche
 *  `user-doctrine-boites-fixes-d-un-ecran-a-l-autre`). Ce qui suit ce
 *  qu'il désigne n'y figure pas (`data-mobile`). */
export const CADRES = {
  /* l'aventure : le bâtiment au-dessus du socle, le carnet sous le cartouche et les gestes en haut à droite */
  batiment: [24, 20, 1232, 524], 'coins-du-hameau': [1150, 18, 108, 52], 'carnet-du-hameau': [30, 124, 360, 112],
  /* le bas : le socle (bandeau, barre de l'actif), la fenêtre qui le remplace, le carton et l'issue au-dessus ; les coins */
  socle: [160, 560, 960, 152], fenetre: [160, 500, 960, 212], carton: [160, 222, 960, 278], issue: [360, 190, 560, 150],
  /* la fenêtre d'un signalement, au milieu de la vue */
  signalement: [240, 110, 800, 460],
  retour: [30, 592, 124, 94], coins: [1198, 579, 52, 118], 'action-de-coin': [1120, 603, 136, 89],
  /* le lieu et la route : le cartouche, le récit, les colonnes, la page, les écrans à ouvrir, le journal */
  cartouche: [24, 20, 372, 96], recit: [32, 136, 340, 112], 'colonne-gauche': [24, 136, 372, 304], note: [24, 456, 372, 100],
  hotes: [412, 20, 340, 480], praticien: [400, 236, 340, 129], 'hotes-en-deux': [412, 20, 468, 480], page: [776, 20, 480, 480],
  'colonne-droite': [896, 20, 360, 420], vignette: [896, 20, 360, 180], 'colonne-droite-basse': [896, 220, 360, 220],
  'ouvrir-1': [1120, 460, 136, 44], 'ouvrir-2': [1120, 512, 136, 44], journal: [956, 316, 300, 132],
  regard: [823, 20, 433, 58], 'gestes-du-groupe': [30, 376, 188, 180], frise: [180, 508, 920, 44],
  'carte-du-monde': [24, 136, 852, 364], 'carte-de-la-ville': [412, 20, 468, 420],
  /* le combat */
  round: [22, 16, 214, 66], objectif: [250, 16, 420, 66], ordre: [22, 96, 134, 616], systeme: [1214, 18, 44, 44], 'fin-du-tour': [1133, 582, 104, 116],
  'journal-entier': [856, 70, 400, 236],
  /* la fiche : l'identité, le profil, ses panneaux ; celle du héros, son identité et ses sections sous leurs onglets,
     que la croix borde ; le parcours par étapes : sa frise, le choix de l'étape ouverte, son détail, le registre des
     étapes, le groupe en bande sous ses panneaux, les gestes de pas au coin, à côté des ronds du système */
  identite: [26, 20, 340, 536], profil: [384, 20, 800, 96], figure: [384, 136, 180, 420], sections: [582, 136, 674, 420],
  'identite-du-heros': [26, 20, 300, 536], 'sections-du-heros': [344, 38, 862, 518],
  'progression-gauche': [384, 136, 470, 420], 'progression-droite': [872, 136, 384, 420],
  etapes: [26, 12, 1228, 74], choix: [26, 96, 484, 532], detail: [527, 96, 370, 532], 'registre-des-etapes': [914, 96, 340, 472],
  'groupe-en-bande': [26, 640, 871, 68], 'pas-du-parcours': [914, 580, 272, 128],
  /* la gestion et l'ouverture */
  fermer: [1214, 18, 44, 44], 'colonne-gestion': [24, 136, 372, 560], affaire: [420, 76, 836, 620],
  'titre-libre': [84, 32, 980, 182],
  /* la consultation : la barre, la liste, la fiche ; l'Index posé par-dessus la liste et la fiche */
  /* l'outil d'édition */
  'barre-d-outils': [12, 10, 1256, 66], volets: [12, 92, 240, 616], plan: [264, 84, 692, 576], pied: [264, 672, 692, 36], inspecteur: [968, 84, 300, 624],
} satisfies Record<string, Rect>;

/** Ce qu'un cadre étiré gagne au plus en largeur sur son rectangle. */
const ETIREMENT_EN_LARGEUR = 240;

/** Comment un cadre prend la place que la vue gagne (`ajusterLaScene`) : en largeur et en hauteur, ou en hauteur seule. */
export type Etirement = true | 'hauteur';

/** L'échelle de la scène fixe sur l'écran, à la `hauteur` de vue (1 sous 900 px de large, où les cadres s'empilent). */
export const echelleDeLaScene = (hauteur: number): number => (window.innerWidth < 900 ? 1 : Math.min(window.innerWidth / 1280, window.innerHeight / 720, window.innerHeight / hauteur));

/** Pose la scène fixe sur l'écran, à l'échelle où il montre `hauteur` pixels logiques (720 par défaut), sans
 *  jamais dépasser la vue de référence 1280 × 720. La scène prend toute la vue ; chaque pièce à `data-rect` s'ancre en
 *  hauteur au bord le plus proche de son centre (le socle en bas partout). En largeur, un lieu ancre chaque pièce au
 *  bord le plus proche, ou la centre si elle l'est, et le décor prend la place gagnée (`dispositions.md`, « Vue de
 *  référence et ancrages » ; `placeDe` de `rendu.js`) ; un autre écran garde ses cadres groupés au centre. Une pièce à
 *  `data-etire` garde son haut et prend la hauteur, et la largeur sauf à `hauteur`, que la vue gagne sur 1280 × 720 ;
 *  `--gain-de-hauteur` la dit aux places de son intérieur (`PARTS_DU_GAIN`). Sous 900 px de large, les
 *  cadres s'empilent. */
export function ajusterLaScene(hauteur: number): void {
  const k = echelleDeLaScene(hauteur);
  const scenes = [...document.querySelectorAll<HTMLElement>('.scene-fixe')];
  scenes.forEach((s) => ajuster(s, k));
  scenes.forEach(serrerLesTitres);
  // Le décor des lieux s'arrête au haut du socle (`--bas`, en pixels de l'écran).
  document.documentElement.style.setProperty('--bas', `${window.innerWidth < 900 ? 0 : Math.round((720 - CADRES.socle[1]) * k)}px`);
  // Les survols de bois, posés hors de la scène, se lisent à l'échelle de celle qu'on voit, à la leur sans elle (`--echelle`).
  document.documentElement.style.setProperty('--echelle', String(scenes.some((s) => !s.closest('[hidden]')) ? k : 1));
}

/** Le corps sous lequel le nom d'un cartouche ne se serre plus, en pixels. */
const PLUS_PETIT_NOM = 20;

/** Le nom de chaque cartouche de titre de `racine` tient sur sa ligne : son corps se réduit, jamais sa place ne croît ; repris
 *  quand les polices arrivent. */
export function serrerLesTitres(racine: ParentNode): void {
  for (const n of racine.querySelectorAll<HTMLElement>('.cadre.de-titre .n')) {
    n.style.fontSize = '';
    for (let t = parseFloat(getComputedStyle(n).fontSize); n.scrollWidth > n.clientWidth && t > PLUS_PETIT_NOM; t -= 1) n.style.fontSize = `${t - 1}px`;
  }
  if (document.fonts?.status === 'loading') void document.fonts.ready.then(() => serrerLesTitres(racine));
}

function ajuster(s: HTMLElement, k: number): void {
  if (window.innerWidth < 900) return void Object.assign(s.style, { transform: '', width: '', height: '' });
  const largeur = window.innerWidth / k;
  const hauteur = window.innerHeight / k;
  const ancreLaLargeur = !!s.closest('.lieu');
  Object.assign(s.style, { transform: `scale(${k})`, width: `${largeur}px`, height: `${hauteur}px` });
  s.style.setProperty('--gain-de-hauteur', `${hauteur - 720}px`);
  s.querySelectorAll<HTMLElement>('[data-rect]').forEach((el) => {
    const [x, y, l = 0, h = 0] = (el.dataset.rect ?? '').split(' ').map(Number);
    const extension = el.dataset.extension;
    if (extension) {
      const dx = largeur - 1280;
      const dy = hauteur - 720;
      const etendX = extension.includes('x');
      const etendY = extension.includes('y');
      Object.assign(el.style, {
        left: `${!etendX && x + l / 2 > 640 ? x + dx : x}px`, top: `${!etendY && y + h / 2 > 360 ? y + dy : y}px`,
        width: `${etendX ? l + dx : l}px`, height: `${etendY ? h + dy : h}px`,
      });
      return;
    }
    const etire = el.dataset.etire === 'hauteur' ? 'hauteur' : el.dataset.etire != null || undefined;
    const [gauche, haut, w, hEtiree] = ancrerLeCadre([x, y, l, h], largeur, hauteur, ancreLaLargeur, etire);
    if (etire) Object.assign(el.style, { width: `${w}px`, height: `${hEtiree}px` });
    el.style.left = `${gauche}px`;
    el.style.top = `${haut}px`;
  });
}

/** Le rectangle logique après l'ancrage de la scène fixe, y compris pour le plan d'une surface sœur. */
export function ancrerLeCadre([x, y, l, h]: Rect, largeur: number, hauteur: number, lieu: boolean, etire?: Etirement): Rect {
  const cx = x + l / 2;
  const gain = etire === true ? Math.min(largeur - 1280, ETIREMENT_EN_LARGEUR) : 0;
  return [
    !lieu || cx === 640 ? x + (largeur - 1280 - gain) / 2 : cx > 640 ? x + largeur - 1280 : x,
    !etire && y + h / 2 > 360 ? y + hauteur - 720 : y,
    l + gain, etire ? h + hauteur - 720 : h,
  ];
}
