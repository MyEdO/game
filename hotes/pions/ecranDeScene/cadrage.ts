/** La vue sur la scène : ce qu'elle montre du plateau, où s'y tiennent les noms et les sorties. */
import { CORPS } from '../citeVivante';
import { DEVANT_LA_SCENE, type Cadre, type SceneMontee } from './scene';

/** La hauteur de vue logique, la largeur en deçà de laquelle un écran étroit recule la vue, et l'échelle du plateau à
 *  cette hauteur : à l'ouverture, au plus loin, au plus près. */
const VUE = { hauteur: 1080, largeur: 720, ouverture: 2.1, loin: 0.9, pres: 3.4 };
/** Le rapport d'un cran de molette. */
const CRAN = 1.18;
/** Où se tient le meneur dans la hauteur de l'écran : au milieu, remonté quand la conversation en prend le pied. */
const HAUTEUR_DU_MENEUR = { libre: 0.54, parle: 0.33 };
/** Ce qui reste, en cotes d'un écran de 1920, entre les pieds du meneur et ce qui se lit dessous. */
const SOUS_LES_PIEDS = 24;
/** Ce que la vue, une fois tenue, met à se redessiner nette à son échelle (ms). */
const NETTE_MS = 220;
/** Ce que les sorties laissent libre, en cotes d'un écran de 1920 : aux bords de l'écran, et d'elles à ce qui se lit devant la scène. */
const BORDS_DES_SORTIES = { bord: 60, cotes: 40, devant: 36 };
/** Du milieu d'une sortie au sol (`.gs-seuil`) à son bord, en cotes du plateau, puis de ce bord au milieu de son nom, en
 *  cotes d'un écran de 1920. */
const SEUIL = { demi: 13.5, nom: 30 };
/** La part de l'écran que la vue montre au plus hors de la carte, de chaque côté ; au pied, ce que la conversation couvre en plus. */
const HORS_CARTE = { haut: 0.16, bas: 0.26, cotes: 0.12, parle: 0.3 };
/** Ce qu'un nom gêné monte au plus pour se dégager, et l'air gardé autour de lui, en cotes. */
const NOM = { monte: 76, air: 4 };

const seCroisent = (a: Cadre, b: Cadre): boolean => a.x < b.x + b.l && b.x < a.x + a.l && a.y < b.y + b.h && b.y < a.y + a.h;

/** Ce qui se lit devant la scène tient au pied de l'écran quand son milieu est sous celui de l'écran. */
const auPied = (c: Cadre, h: number): boolean => c.y + c.h / 2 >= h / 2;

const mesurer = (s: SceneMontee) => {
  s.taille = { l: s.racine.clientWidth, h: s.racine.clientHeight, u: (parseFloat(getComputedStyle(s.racine).fontSize) || 0) / CORPS };
  for (const x of s.seuils) x.large = x.bouton.offsetWidth / 2;
  for (const x of s.etiquettes) [x.l, x.h] = [x.el.offsetWidth, x.el.offsetHeight];
  const bord = s.racine.getBoundingClientRect();
  s.devant = [...s.pose.querySelectorAll(DEVANT_LA_SCENE)].map((el) => el.getBoundingClientRect()).filter((c) => c.width && c.height)
    .map((c) => ({ x: c.left - bord.left, y: c.top - bord.top, l: c.width, h: c.height }));
};

/** Où se tient le meneur dans la hauteur de l'écran (`HAUTEUR_DU_MENEUR`), au-dessus de ce qui, devant la scène, en couvre le milieu sous lui. */
const hauteurDuMeneur = ({ parle, devant, taille: { l, h, u } }: SceneMontee): number => {
  if (parle) return HAUTEUR_DU_MENEUR.parle;
  const dessous = devant.filter((c) => c.x < l / 2 && c.x + c.l > l / 2 && auPied(c, h)).map((c) => (c.y - SOUS_LES_PIEDS * u) / h);
  return Math.max(HAUTEUR_DU_MENEUR.parle, Math.min(HAUTEUR_DU_MENEUR.libre, ...dessous));
};

export const zoom = (s: SceneMontee) => Math.min(VUE.pres, Math.max(VUE.loin, VUE.ouverture * s.cran)) * (Math.min(s.taille.h / VUE.hauteur, s.taille.l / VUE.largeur) || 1);

/** Pose chaque sortie à sa case, au bord de l'écran quand la vue ne la montre pas, à l'écart des autres et sous les pieds du
 *  meneur, au-dessus de sa tête faute de place ; rend ce qu'elles occupent. */
const poserLesSorties = (s: SceneMontee, x: number, y: number, k: number): Cadre[] => {
  const { u } = s.taille;
  const pieds = s.figures.get(s.enTete), chef = pieds && [x + pieds[0] * k, y + pieds[1] * k];
  const posees: { x: number; y: number; large: number }[] = [];
  for (const { bouton, px, py, large, seulementAuBord } of [...s.seuils].sort((a, b) => a.py - b.py)) {
    const vrai = [x + px * k, y + (py + SEUIL.demi) * k + SEUIL.nom * u];
    const demi = large + BORDS_DES_SORTIES.cotes * u;
    const dansLEcran = (cx: number) => Math.min(s.taille.l - demi, Math.max(demi, cx));
    const auPlusPres = (x0: number) => {
      const dessus = s.devant.filter((c) => c.x < x0 + demi && x0 - demi < c.x + c.l);
      const haut = Math.max(BORDS_DES_SORTIES.bord * u, ...dessus.filter((c) => !auPied(c, s.taille.h)).map((c) => c.y + c.h + BORDS_DES_SORTIES.devant * u));
      const bas = Math.min(s.taille.h - BORDS_DES_SORTIES.bord * u, ...dessus.filter((c) => auPied(c, s.taille.h)).map((c) => c.y - BORDS_DES_SORTIES.devant * u));
      const ou = { x: x0, y: Math.min(bas, Math.max(haut, vrai[1])) };
      let sens = 1;
      if (chef && Math.abs(chef[0] - ou.x) < large + 20 * k) {
        const [tete, pied] = [chef[1] - s.stature * k - 24 * u, chef[1] + 44 * u];
        if (ou.y > tete && ou.y < pied) [ou.y, sens] = pied <= bas ? [pied, 1] : [tete, -1];
      }
      // À l'écart d'une voisine : dessous, sinon, le pied atteint, au-dessus.
      const voisine = () => posees.find((p) => Math.abs(p.x - ou.x) < p.large + large + 12 * u && Math.abs(p.y - ou.y) < 55 * u);
      for (let p = voisine(); p; p = voisine()) {
        ou.y = p.y + sens * 56 * u;
        if (ou.y <= bas) continue;
        ou.y = bas;
        sens = -1;
      }
      return { ...ou, tient: ou.y >= haut, aCote: dansLEcran(Math.max(...dessus.map((c) => c.x + c.l)) + demi) };
    };
    // Sans place sous ce qui tient l'écran, à sa droite.
    const auPlusDroit = auPlusPres(dansLEcran(vrai[0])), aCote = auPlusDroit.tient ? auPlusDroit : auPlusPres(auPlusDroit.aCote);
    const ou = aCote.tient ? aCote : auPlusDroit;
    const [dx, dy] = [vrai[0] - ou.x, vrai[1] - ou.y], auBord = Math.hypot(dx, dy) > 60 * u, tait = !!seulementAuBord && !auBord;
    bouton.classList.toggle('au-bord', auBord);
    bouton.classList.toggle('vers-la-droite', dx > 0);
    bouton.classList.toggle('tait', tait);
    if (!tait) posees.push({ x: ou.x, y: ou.y, large });
    bouton.style.setProperty('--vers', `${Math.atan2(dy, dx)}rad`);
    // Une sortie sans place encore prend la sienne d'un coup, au lieu d'y glisser depuis le coin de l'écran.
    bouton.style.transition = bouton.style.transform ? '' : 'none';
    bouton.style.transform = `translate(${ou.x}px, ${ou.y}px) translate(-50%, -50%)`;
  }
  return posees.map((p) => ({ x: p.x - p.large, y: p.y - 28 * u, l: 2 * p.large, h: 56 * u }));
};

/** Tient chaque nom dans la largeur de l'écran quand ce qu'il nomme s'y voit, le tait sinon, et le monte au-dessus de ce qui le couvrirait (`prises`, puis les noms déjà posés) ; trop loin, il se tait, hors celui du but ou celui qu'on vise. */
const degagerLesNoms = (s: SceneMontee, x: number, y: number, k: number, prises: Cadre[]) => {
  const { u } = s.taille;
  for (const { el, px, py, l, h } of s.etiquettes) {
    if (!l) continue;
    const milieu = x + px * k, bord = l / 2 + BORDS_DES_SORTIES.devant * u / 2, enVue = milieu >= 0 && milieu <= s.taille.l, tenu = Math.max(bord, Math.min(s.taille.l - bord, milieu));
    const c = { x: tenu - l / 2, y: y + py * k - h, l, h }, haut = c.y;
    for (let sur = prises.find((p) => seCroisent(p, c)); sur && haut - c.y <= NOM.monte * u; sur = prises.find((p) => seCroisent(p, c))) c.y = sur.y - h - NOM.air * u;
    const degage = haut - c.y <= NOM.monte * u, tait = !enVue || (!degage && !el.matches('.cle, .vise'));
    el.classList.toggle('tait', tait);
    el.style.setProperty('--glisse', `${(tenu - milieu) / k}px`);
    el.style.setProperty('--monte', `${degage ? (c.y - haut) / k : 0}px`);
    if (!tait) prises.push(degage ? c : { ...c, y: haut });
  }
};

/** Le point `r` du plateau où la vue regarde, tenue près de la carte (`HORS_CARTE`), au milieu d'une carte plus petite qu'elle. */
const surLaCarte = (s: SceneMontee, r: [number, number]): [number, number] => {
  if (!s.sol) return r;
  const { x, y, largeur, hauteur } = s.sol.cadrage, k = zoom(s);
  const [vw, vh] = [s.taille.l / k, s.taille.h / k], part = hauteurDuMeneur(s);
  const tenir = (v: number, bas: number, haut: number) => (bas > haut ? (bas + haut) / 2 : Math.min(haut, Math.max(bas, v)));
  return [
    tenir(r[0], x + vw * (0.5 - HORS_CARTE.cotes), x + largeur - vw * (0.5 - HORS_CARTE.cotes)),
    tenir(r[1], y + vh * (part - HORS_CARTE.haut), y + hauteur - vh * (1 - part - HORS_CARTE.bas - (s.parle ? HORS_CARTE.parle : 0))),
  ];
};

export const viser = (s: SceneMontee) => {
  const k = zoom(s), vu = surLaCarte(s, s.regard);
  const [x, y] = [s.taille.l / 2 - vu[0] * k, s.taille.h * hauteurDuMeneur(s) - vu[1] * k];
  if (s.plateau.style.getPropertyValue('--k') !== String(k)) {
    s.plateau.style.setProperty('--k', String(k));
    // Le navigateur garde le dessin d'un calque à l'échelle où il l'a peint : une fois la vue tenue, il le repeint, si elle est encore là.
    clearTimeout(s.nette);
    s.nette = setTimeout(() => {
      if (!s.champ.isConnected) return;
      s.champ.classList.add('a-repeindre');
      requestAnimationFrame(() => requestAnimationFrame(() => s.champ.classList.remove('a-repeindre')));
    }, NETTE_MS);
  }
  s.plateau.style.transform = `translate(${x}px, ${y}px) scale(${k})`;
  const prises = poserLesSorties(s, x, y, k);
  if (!s.marche) degagerLesNoms(s, x, y, k, [...s.devant, ...prises]);
};

export const recadrer = (s: SceneMontee) => { mesurer(s); viser(s); };

/** Le point du plateau sous le point (x, y) de l'écran. */
export const auPlateau = (s: SceneMontee, x: number, y: number): [number, number] => {
  const k = zoom(s), r = s.racine.getBoundingClientRect(), vu = surLaCarte(s, s.regard);
  return [vu[0] + (x - r.left - s.taille.l / 2) / k, vu[1] + (y - r.top - s.taille.h * hauteurDuMeneur(s)) / k];
};

/** Déplace la vue de (`dx`, `dy`) à l'écran. */
export function glisserLaVue(s: SceneMontee, dx: number, dy: number): void {
  const k = zoom(s);
  s.regard = surLaCarte(s, s.regard);
  s.regard = surLaCarte(s, [s.regard[0] - dx / k, s.regard[1] - dy / k]);
  viser(s);
}

/** Rapproche la vue de `pas` crans. */
export function zoomerLaVue(s: SceneMontee, pas: number): void {
  s.cran = Math.min(VUE.pres, Math.max(VUE.loin, VUE.ouverture * s.cran * CRAN ** pas)) / VUE.ouverture;
  viser(s);
}
