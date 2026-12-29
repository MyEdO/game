/**
 * L'ÉCRAN DE LA GRANDE SCÈNE (MyEdO/game#7827) : le plateau du lieu en plein écran, la vue sur le meneur, ce que le groupe
 * peut aborder à son nom, ses sorties, puis ce que le kit pose autour (`grandeScene`, `origines`). Un clic marche ou
 * aborde, un glisser déplace la vue, la molette la rapproche, une touche joue le geste qui la porte (`data-touche`). Le
 * groupe marche le long de son chemin, la vue avec lui ; ce qui l'attend s'ouvre quand il arrive.
 */
import { precisionsDuDepart } from '../../src/hote/enScene';
import { plateauEnVue, terrainDeLaScene, terrainEnVue } from '../../src/hote/projection';
import type { Appel, Jeu } from '../../src/hote/elements';
import type { PartieDeLHote } from '../../src/hote/jouerLeJeu';
import { garanti } from '../../src/lib/garanti';
import type { DessinsDeLHote } from '../kit/elements';
import type { VueDeLaCite } from '../kit/citeDeScene';
import type { VueDeLaCompagnie } from '../kit/compagnieDeScene';
import type { VueDeLaFiche } from '../kit/ficheDeScene';
import { monterLeGabarit } from '../kit/gabarits';
import { reconnaitreLesGestes } from '../kit/gestes';
import type { VueDeLaGrandeScene } from '../kit/grandeScene';
import type { VueDeLaCreation } from '../kit/creationDeScene';
import type { VueDeLaFondation } from '../kit/fondationDeScene';
import type { VueDeLaComposition, VueDesOrigines, VueDesPersonnages } from '../kit/origines';
import { poserLEcran } from '../kit/pose';
import { poserLesInsecables } from '../kit/survols';
import type { VueDuBilan } from '../kit/bilanDeScene';
import type { VueDuMoment } from '../kit/momentDeScene';
import type { VueDuComptoirDeScene } from '../kit/comptoirDeScene';
import type { VueDuDepart } from '../kit/departDeScene';
import type { VueDuRecrutement } from '../kit/recrutementDeScene';
import type { VueDeLaSemaine } from '../kit/semaineDeScene';
import { hauteurDeLaFigurine } from './figures';
import { CORPS, monterLeFondDeLaCite } from './citeVivante';
import type { MondeAMontrer } from './carte';
import { poserLePas } from './ecranDeCombat';
import { retirerLeSolEnImage, solEnDessin, solEnImage } from './solEnImage';
import { gesteALaTouche, lacherALaSouris, nomDeLaTouche, repondAEntree } from './touches';
import { caseSousLePoint, ECHELLE_DES_FIGURINES, PIED_DU_PION, placeDuPion, type Plateau, type SolDuCombat } from './plateau';

type Etat = ReturnType<PartieDeLHote['partie']['etat']>;
type Decor = Parameters<typeof terrainDeLaScene>[0];

/** La hauteur de vue des maquettes, la largeur en deçà de laquelle un écran étroit recule la vue, et l'échelle du plateau à
 *  cette hauteur : à l'ouverture, au plus loin, au plus près. */
const VUE = { hauteur: 1080, largeur: 720, ouverture: 2.1, loin: 0.9, pres: 3.4 };
/** Le rapport d'un cran de molette. */
const CRAN = 1.18;
/** Où se tient le meneur dans la hauteur de l'écran : au milieu, remonté quand la conversation en prend le pied. */
const HAUTEUR_DU_MENEUR = { libre: 0.54, parle: 0.33 };

/** La marche du groupe à l'écran : ce que dure une case, une marche au plus court et au plus long, et ce que la vue met à
 *  rejoindre le meneur (ms). */
const MARCHE = { parCase: 165, auMoins: 260, auPlus: 2600, suivi: 190 };
/** Ce que la vue, une fois tenue, met à se redessiner nette à son échelle (ms). */
const NETTE_MS = 220;
/** Ce que les sorties laissent libre, en cotes de la maquette : aux bords de l'écran, et d'elles à ce qui se lit devant la scène. */
const BORDS_DES_SORTIES = { bord: 60, cotes: 40, devant: 36 };
/** Du milieu d'une sortie au sol (`.gs-seuil`) à son bord, en cotes du plateau, puis de ce bord au milieu de son nom, en
 *  cotes de la maquette ; `auDessus` : ce dont le nom d'une porte se tient au-dessus d'elle, en cotes du plateau. */
const SEUIL = { demi: 13.5, nom: 30, auDessus: 88 };
/** La part de l'écran que la vue montre au plus hors de la carte, de chaque côté ; au pied, ce que la conversation couvre en plus. */
const HORS_CARTE = { haut: 0.16, bas: 0.26, cotes: 0.12, parle: 0.3 };

/** Le nom d'une chose ou d'une personne se dit de lui-même quand le meneur s'en tient à ce nombre de cases, au plus. */
const TOUT_PRES = 2;

/** Ce qu'un nom gêné monte au plus pour se dégager, et l'air gardé autour de lui, en cotes. */
const NOM = { monte: 76, air: 4 };
/** Ce qui se lit de l'histoire, du groupe et du lieu, par-dessus la scène. */
const DEVANT_LA_SCENE = '.gs-but, .gs-pourquoi, .gs-appel, .gs-bourse, .gs-outils, .gs-equipe, .gs-lieu, .gs-nouvelles';

/** Un rectangle de l'écran. */
interface Cadre { x: number; y: number; l: number; h: number }
const seCroisent = (a: Cadre, b: Cadre): boolean => a.x < b.x + b.l && b.x < a.x + a.l && a.y < b.y + b.h && b.y < a.y + a.h;

/** Vrai d'un sol dessiné d'un `<svg>` : la ville vue de haut se peint elle-même. */
const estDessine = (sol: SolDuCombat): sol is Plateau => 'svg' in sol;

/** Un point du plateau et son rang de profondeur. */
type Pas = readonly [px: number, py: number, rang: number];
interface Marcheur { el: HTMLElement; pas: Pas[] }

/** Où en est la marche `pas` à la part `f` de sa durée : le point, et le rang du pas qui se fait. */
function pointDeLaMarche(pas: readonly Pas[], f: number): { ou: Pas; k: number } {
  const k = Math.min(pas.length - 2, Math.floor(f * (pas.length - 1))), part = f * (pas.length - 1) - k;
  const [a, b] = [pas[k], pas[k + 1]];
  return { ou: [a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part, part < 0.5 ? a[2] : b[2]], k };
}

/** Une chose où l'on entre, ou dont on s'approche : son nom se tient aux bords comme celui d'une sortie. */
const estUnePorte = (p: VueDeLaGrandeScene['scene']['porteurs'][number]): boolean => !p.personne && p.role !== null;

/** Le verbe qu'un clic du champ joue, sur une case ou sur une chose. */
export type ClicDeScene = (cible: { x: number; y: number; z: number }, id?: string) => void;

export function monterLEcranDeScene(racine: HTMLElement, dessins: DessinsDeLHote, { cliquer, vie }: { cliquer: ClicDeScene; vie: AbortSignal }) {
  racine.className = 'grande-scene noms';
  racine.hidden = true;
  const boite = (classe: string) => Object.assign(document.createElement('div'), { className: classe });
  const [champ, plateau, pose] = [boite('gs-champ'), boite('plateau'), boite('gs-pose')];
  champ.append(plateau);
  const [noms, sorties] = [boite('gs-noms'), boite('gs-sorties')];
  racine.replaceChildren(champ, boite('gs-lumiere'), boite('gs-ombre'), sorties, pose);
  const fondDeLaCite = monterLeFondDeLaCite(racine, pose, `${DEVANT_LA_SCENE}, .gs-panneau`, dessins);
  let sol: SolDuCombat | null = null;
  let cran = 1;
  // Où regarde la vue, dans le repère du plateau ; le joueur l'a glissée jusqu'à ce que le meneur bouge.
  let regard: [number, number] = [0, 0];
  let meneur = '', enTete = '';
  let parle = false;
  let porteurs = new Map<string, VueDeLaGrandeScene['scene']['porteurs'][number]>();
  let seuils: { bouton: HTMLButtonElement; pos: { x: number; y: number }; px: number; py: number; large: number }[] = [];
  // Les noms, le plus attendu d'abord, à leur point du plateau, chacun à sa taille ; et ce qui se tient devant la scène.
  let etiquettes: { el: HTMLElement; px: number; py: number; l: number; h: number }[] = [];
  let devant: Cadre[] = [];
  // Ce que le meneur occupe au-dessus de ses pieds, en cotes du plateau.
  let stature = 0;
  // Où chaque héros se montre, pas après pas.
  let figures = new Map<string, Pas>();
  // La marche en cours : ce qui la finit d'un coup, ce qui reste au meneur à parcourir, et ce qui attend son arrivée.
  let marche: { finir: () => void; arreter: () => Pas[]; attendue: boolean; puis: (() => void) | null } | null = null;
  let nette: ReturnType<typeof setTimeout> | undefined;
  // Un doigt n'a pas de survol : ce qu'il touche dit d'abord son nom, puis agit.
  let auDoigt = false;
  // Le sol dont l'image est posée, la scène qu'elle montre, et vrai pendant qu'une autre se peint.
  let peint: SolDuCombat | null = null;
  let scenePeinte = '';
  let sePeint = false;
  // Le terrain du dernier décor montré hors de la scène jouée.
  let horsScene: { decor: Decor; catalogue: Etat['catalogue']; terrain: ReturnType<typeof terrainDeLaScene> } | null = null;
  addEventListener('pointerdown', (ev) => { auDoigt = ev.pointerType === 'touch'; }, { capture: true, signal: vie });
  // La taille de l'écran, l'unité de ses cotes et la largeur de chaque sortie : relues quand l'un d'eux change, jamais pendant la marche.
  let taille = { l: 0, h: 0, u: 0 };
  const mesurer = () => {
    taille = { l: racine.clientWidth, h: racine.clientHeight, u: (parseFloat(getComputedStyle(racine).fontSize) || 0) / CORPS };
    for (const x of seuils) x.large = x.bouton.offsetWidth / 2;
    for (const x of etiquettes) [x.l, x.h] = [x.el.offsetWidth, x.el.offsetHeight];
    const bord = racine.getBoundingClientRect();
    devant = [...pose.querySelectorAll(DEVANT_LA_SCENE)].map((el) => el.getBoundingClientRect()).filter((c) => c.width && c.height)
      .map((c) => ({ x: c.left - bord.left, y: c.top - bord.top, l: c.width, h: c.height }));
  };
  const zoom = () => Math.min(VUE.pres, Math.max(VUE.loin, VUE.ouverture * cran)) * (Math.min(taille.h / VUE.hauteur, taille.l / VUE.largeur) || 1);
  /** Pose chaque sortie à sa case, au bord de l'écran quand la vue ne la montre pas, à l'écart des autres et sous les pieds du
   *  meneur ; rend ce qu'elles occupent. */
  const poserLesSorties = (x: number, y: number, k: number): Cadre[] => {
    const { u } = taille;
    const pieds = figures.get(enTete), chef = pieds && [x + pieds[0] * k, y + pieds[1] * k];
    const posees: { x: number; y: number; large: number }[] = [];
    for (const { bouton, px, py, large } of [...seuils].sort((a, b) => a.py - b.py)) {
      const vrai = [x + px * k, y + (py + SEUIL.demi) * k + SEUIL.nom * u];
      const demi = large + BORDS_DES_SORTIES.cotes * u;
      const x0 = Math.min(taille.l - demi, Math.max(demi, vrai[0]));
      const dessus = devant.filter((c) => c.x < x0 + demi && x0 - demi < c.x + c.l), milieu = taille.h / 2;
      const haut = Math.max(BORDS_DES_SORTIES.bord * u, ...dessus.filter((c) => c.y < milieu).map((c) => c.y + c.h + BORDS_DES_SORTIES.devant * u));
      const bas = Math.min(taille.h - BORDS_DES_SORTIES.bord * u, ...dessus.filter((c) => c.y >= milieu).map((c) => c.y - BORDS_DES_SORTIES.devant * u));
      const ou = { x: x0, y: Math.min(bas, Math.max(haut, vrai[1])) };
      if (chef && Math.abs(chef[0] - ou.x) < large + 20 * k && ou.y > chef[1] - stature * k - 24 * u && ou.y < chef[1] + 44 * u) ou.y = chef[1] + 44 * u;
      // À l'écart d'une voisine : dessous, sinon, le pied atteint, au-dessus.
      const voisine = () => posees.find((p) => Math.abs(p.x - ou.x) < p.large + large + 12 * u && Math.abs(p.y - ou.y) < 55 * u);
      for (let p = voisine(), sens = 1; p; p = voisine()) {
        ou.y = p.y + sens * 56 * u;
        if (ou.y <= bas) continue;
        ou.y = bas;
        sens = -1;
      }
      posees.push({ ...ou, large });
      const [dx, dy] = [vrai[0] - ou.x, vrai[1] - ou.y];
      bouton.classList.toggle('au-bord', Math.hypot(dx, dy) > 60 * u);
      bouton.style.setProperty('--vers', `${Math.atan2(dy, dx)}rad`);
      // Une sortie sans place encore prend la sienne d'un coup, au lieu d'y glisser depuis le coin de l'écran.
      bouton.style.transition = bouton.style.transform ? '' : 'none';
      bouton.style.transform = `translate(${ou.x}px, ${ou.y}px) translate(-50%, -50%)`;
    }
    return posees.map((p) => ({ x: p.x - p.large, y: p.y - 28 * u, l: 2 * p.large, h: 56 * u }));
  };
  /** Monte chaque nom au-dessus de ce qui le couvrirait (`prises`, puis les noms déjà posés) ; trop loin, il se tait, hors celui du but ou celui qu'on vise. */
  const degagerLesNoms = (x: number, y: number, k: number, prises: Cadre[]) => {
    const { u } = taille;
    for (const { el, px, py, l, h } of etiquettes) {
      if (!l) continue;
      const c = { x: x + px * k - l / 2, y: y + py * k - h, l, h }, haut = c.y;
      for (let sur = prises.find((p) => seCroisent(p, c)); sur && haut - c.y <= NOM.monte * u; sur = prises.find((p) => seCroisent(p, c))) c.y = sur.y - h - NOM.air * u;
      const degage = haut - c.y <= NOM.monte * u, tait = !degage && !el.matches('.cle, .vise');
      el.classList.toggle('tait', tait);
      el.style.setProperty('--monte', `${degage ? (c.y - haut) / k : 0}px`);
      if (!tait) prises.push(degage ? c : { ...c, y: haut });
    }
  };
  /** Le point `r` du plateau où la vue regarde, tenue près de la carte (`HORS_CARTE`), au milieu d'une carte plus petite qu'elle. */
  const surLaCarte = (r: [number, number]): [number, number] => {
    if (!sol) return r;
    const { x, y, largeur, hauteur } = sol.cadrage, k = zoom();
    const [vw, vh] = [taille.l / k, taille.h / k], part = HAUTEUR_DU_MENEUR[parle ? 'parle' : 'libre'];
    const tenir = (v: number, bas: number, haut: number) => (bas > haut ? (bas + haut) / 2 : Math.min(haut, Math.max(bas, v)));
    return [
      tenir(r[0], x + vw * (0.5 - HORS_CARTE.cotes), x + largeur - vw * (0.5 - HORS_CARTE.cotes)),
      tenir(r[1], y + vh * (part - HORS_CARTE.haut), y + hauteur - vh * (1 - part - HORS_CARTE.bas - (parle ? HORS_CARTE.parle : 0))),
    ];
  };
  const viser = () => {
    const k = zoom(), vu = surLaCarte(regard);
    const [x, y] = [taille.l / 2 - vu[0] * k, taille.h * HAUTEUR_DU_MENEUR[parle ? 'parle' : 'libre'] - vu[1] * k];
    if (plateau.style.getPropertyValue('--k') !== String(k)) {
      plateau.style.setProperty('--k', String(k));
      // Le navigateur garde le dessin d'un calque à l'échelle où il l'a peint : une fois la vue tenue, il le repeint.
      clearTimeout(nette);
      nette = setTimeout(() => {
        champ.classList.add('a-repeindre');
        requestAnimationFrame(() => requestAnimationFrame(() => champ.classList.remove('a-repeindre')));
      }, NETTE_MS);
    }
    plateau.style.transform = `translate(${x}px, ${y}px) scale(${k})`;
    const prises = poserLesSorties(x, y, k);
    if (!marche) degagerLesNoms(x, y, k, [...devant, ...prises]);
  };
  /** L'id de la chose, de la personne ou du lieu que montre `el`. */
  const idDe = (el: HTMLElement) => el.dataset.id ?? el.dataset.partir;
  let dite = '';
  /** Dit le nom de la chose, de la personne ou du lieu `id`, et tait celui d'avant. */
  const dire = (id: string) => {
    if (id === dite) return;
    dite = id;
    for (const el of racine.querySelectorAll<HTMLElement>('.gs-nom, .gs-sortie, .pion')) el.classList.toggle('vise', id !== '' && idDe(el) === id);
    recadrer();
  };
  /** Vrai quand un doigt touche ce dont le nom est caché : ce toucher le dit, et rien d'autre. */
  const ditDAbord = (el: HTMLElement | null | undefined): boolean => {
    if (!auDoigt || !el || racine.matches('.noms') || el.matches('.vise, .pres, .cle')) return false;
    dire(garanti(idDe(el), el.className, 'nom de la scène'));
    return true;
  };
  const sortieDe = (cible: EventTarget | null) => (cible as Element | null)?.closest<HTMLElement>('.gs-sortie');
  sorties.addEventListener('click', (ev) => { if (ditDAbord(sortieDe(ev.target))) ev.stopImmediatePropagation(); }, true);
  sorties.addEventListener('pointerover', (ev) => {
    const el = sortieDe(ev.target);
    if (el && ev.pointerType !== 'touch') dire(garanti(idDe(el), el.className, 'nom de la scène'));
  });
  sorties.addEventListener('pointerout', (ev) => { if (ev.pointerType !== 'touch' && !sortieDe(ev.relatedTarget)) dire(''); });
  const marquerLesNoms = () => pose.querySelector('[data-noms]')?.setAttribute('aria-pressed', String(racine.classList.contains('noms')));
  lacherALaSouris(pose);
  pose.addEventListener('click', (ev) => {
    if (!(ev.target as Element).closest('[data-noms]')) return;
    racine.classList.toggle('noms');
    marquerLesNoms();
    recadrer();
  });
  const recadrer = () => { mesurer(); viser(); };
  /** Peint le sol montré, celui de la scène `scene`, une image à la fois, et la pose à la place de la précédente ; celle d'une
   *  autre scène se retire d'abord, et le plateau attend la sienne. Un navigateur qui n'en peint pas reçoit le dessin. */
  const peindreLeSol = async (scene: string) => {
    if (!('decode' in HTMLImageElement.prototype)) return;
    const quitter = () => {
      for (const toile of plateau.querySelectorAll<HTMLCanvasElement>(':scope > .sol-en-image')) retirerLeSolEnImage(toile);
      plateau.querySelector(':scope > .plateau-sol')?.remove();
    };
    if (scene !== scenePeinte) {
      quitter();
      champ.classList.add('se-peint');
      scenePeinte = scene;
    }
    if (sePeint) return;
    sePeint = true;
    while (peint !== sol) {
      const voulu = sol;
      if (!voulu || !estDessine(voulu)) break;
      const image = await solEnImage(voulu, zoom() * devicePixelRatio).catch(() => null);
      if (sol !== voulu) continue;
      quitter();
      plateau.prepend(image ?? solEnDessin(voulu));
      peint = voulu;
    }
    sePeint = false;
    champ.classList.remove('se-peint');
  };
  /** Pose le décor `decor` sans personne ni nom, la vue en son milieu. */
  const poserUnDecor = (decor: Decor, catalogue: Etat['catalogue']): void => {
    if (horsScene?.decor !== decor || horsScene.catalogue !== catalogue) horsScene = { decor, catalogue, terrain: terrainDeLaScene(decor, catalogue) };
    const { terrain } = horsScene;
    parle = false;
    meneur = '';
    porteurs = new Map();
    marche?.arreter();
    figures = new Map();
    seuils = [];
    etiquettes = [];
    noms.replaceChildren();
    sorties.replaceChildren();
    sol = poserLePas(plateau, { plateau: [], marques: {}, terrain, actif: null }, { dessine: false });
    const { x, y, largeur, hauteur } = sol.cadrage;
    regard = [x + largeur / 2, y + hauteur / 2];
    champ.classList.add('tout-de-suite');
  };
  /** Mène chaque marcheur le long de ses pas, le meneur en tête, la vue avec lui, puis joue `arriver`. */
  const marcher = (marcheurs: readonly Marcheur[], attendue: boolean, arriver: () => void) => {
    const [{ pas }] = marcheurs;
    const duree = Math.min(MARCHE.auPlus, Math.max(MARCHE.auMoins, (pas.length - 1) * MARCHE.parCase));
    let image = 0, debut: number | null = null, avant = 0, k = 0;
    const poser = (f: number) => {
      for (const m of marcheurs) {
        const { ou } = pointDeLaMarche(m.pas, f);
        figures.set(m.el.dataset.id!, ou);
        Object.assign(m.el.style, { left: `${ou[0] - PIED_DU_PION[0]}px`, top: `${ou[1] - PIED_DU_PION[1]}px`, zIndex: String(ou[2]) });
      }
    };
    const cesser = () => {
      cancelAnimationFrame(image);
      champ.classList.remove('marche');
      sorties.classList.remove('marche');
      for (const { el } of marcheurs) el.classList.remove('marche');
      marche = null;
    };
    const finir = () => {
      const { puis } = marche!;
      poser(1);
      cesser();
      arriver();
      puis?.();
    };
    const avancer = (instant: number) => {
      debut ??= avant = instant;
      const f = (instant - debut) / duree;
      if (f >= 1) return finir();
      poser(f);
      ({ k } = pointDeLaMarche(pas, f));
      const [px, py] = figures.get(marcheurs[0].el.dataset.id!)!;
      const part = 1 - Math.exp((avant - instant) / MARCHE.suivi);
      regard = [regard[0] + (px - regard[0]) * part, regard[1] + (py - regard[1]) * part];
      avant = instant;
      viser();
      image = requestAnimationFrame(avancer);
    };
    for (const { el } of marcheurs) {
      el.style.transition = 'none';
      el.classList.add('marche');
    }
    champ.classList.add('marche');
    sorties.classList.add('marche');
    marche = { finir, attendue, puis: null, arreter: () => { cesser(); return pas.slice(k + 1); } };
    poser(0);
    image = requestAnimationFrame(avancer);
  };
  addEventListener('resize', () => { if (!racine.hidden) (racine.matches('.en-cite') ? fondDeLaCite.mesurer : recadrer)(); }, { signal: vie });
  addEventListener('keydown', (e) => {
    if (racine.hidden || !racine.isConnected) return;
    if (marche?.attendue) return void (e.preventDefault(), marche.finir());
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || (e.target as Element | null)?.closest?.(`input, textarea, select, dialog, .pause${e.key !== 'Escape' && racine.matches('.en-fond, .sous-fenetre') ? ', .vue:not(:empty)' : ''}`)) return;
    const touche = nomDeLaTouche(e);
    if (touche === 'Entrée' && repondAEntree(pose)) return;
    const reponses = pose.querySelectorAll<HTMLElement>('[data-reponse]');
    const bouton = gesteALaTouche(pose, touche)
      ?? (touche === 'Entrée' ? pose.querySelector<HTMLElement>('[data-entree]') ?? (reponses.length === 1 ? reponses[0] : undefined) : undefined)
      ?? (touche === 'Échap' ? document.querySelector<HTMLElement>('.en-scene .retour') : null);
    if (!bouton || bouton.closest('[aria-disabled="true"], :disabled')) return;
    e.preventDefault();
    bouton.click();
  }, { signal: vie });
  /** Le point du plateau sous le point (x, y) de l'écran. */
  const auPlateau = (x: number, y: number): [number, number] => {
    const k = zoom(), r = racine.getBoundingClientRect(), vu = surLaCarte(regard);
    return [vu[0] + (x - r.left - taille.l / 2) / k, vu[1] + (y - r.top - taille.h * HAUTEUR_DU_MENEUR[parle ? 'parle' : 'libre']) / k];
  };
  reconnaitreLesGestes(champ, {
    glisser: (dx, dy) => {
      const k = zoom();
      regard = surLaCarte(regard);
      regard = surLaCarte([regard[0] - dx / k, regard[1] - dy / k]);
      viser();
    },
    zoomer: (pas) => {
      cran = Math.min(VUE.pres, Math.max(VUE.loin, VUE.ouverture * cran * CRAN ** pas)) / VUE.ouverture;
      viser();
    },
  });
  const porteurSous = (cible: EventTarget | null) => porteurs.get((cible as Element | null)?.closest<HTMLElement>('.pion[data-id], .gs-nom[data-id]')?.dataset.id ?? '');
  /** La chose que montre la case sous le point : un décor ne prend pas le pointeur, sa case si. */
  const viseeA = (ev: MouseEvent) => {
    const debout = porteurSous(ev.target);
    if (debout) return { case: debout.pos, id: debout.id };
    const c = caseSousLePoint(sol!, ...auPlateau(ev.clientX, ev.clientY), 0);
    const pose = [...porteurs.values()].find((p) => !p.personne && p.pos.x === c.x && p.pos.y === c.y);
    return pose ? { case: pose.pos, id: pose.id } : { case: { ...c, z: 0 }, id: undefined };
  };
  champ.addEventListener('click', (ev) => {
    if (!sol || parle || !meneur) return;
    if (marche?.attendue) return marche.finir();
    const { case: c, id } = viseeA(ev);
    const seuil = id === undefined && seuils.find((x) => x.pos.x === c.x && x.pos.y === c.y);
    if (seuil) return seuil.bouton.click();
    if (id !== undefined && ditDAbord([...noms.children].find((el): el is HTMLElement => (el as HTMLElement).dataset.id === id))) return;
    cliquer(c, id);
  });
  champ.addEventListener('pointermove', (ev) => {
    if (!sol || !meneur || ev.pointerType === 'touch') return;
    const { id, case: c } = viseeA(ev);
    dire(id ?? seuils.find((x) => x.pos.x === c.x && x.pos.y === c.y)?.bouton.dataset.partir ?? '');
  });
  const montrer = (ecran: Parameters<typeof poserLEcran>[1], { moment, au }: { moment: string; au: 'depart' | 'jeu' | 'fond' | 'cite' }) => {
    racine.hidden = false;
    racine.dataset.moment = moment;
    racine.classList.toggle('au-depart', au === 'depart');
    racine.classList.toggle('en-fond', au === 'fond' || au === 'cite');
    racine.classList.toggle('parle', parle);
    racine.classList.toggle('en-cite', au === 'cite');
    if (au !== 'cite') fondDeLaCite.cacher();
    poserLEcran(pose, ecran, { apres: poserLesInsecables });
    marquerLesNoms();
  };
  return {
    cacher: () => { racine.hidden = true; },
    /** Montre la cité vue du camp, sur le plan `plan`. MyEdO/game#7875 */
    montrerLaCite(plan: MondeAMontrer, vue: VueDeLaCite): void {
      montrer(monterLeGabarit('citeDeScene', vue, dessins), { moment: racine.dataset.moment ?? 'jour', au: 'cite' });
      fondDeLaCite.montrer(plan, { cite: vue.cite, chef: (vue.equipe.find((m) => m.rang === 'chef') ?? vue.equipe[0])?.id });
      fondDeLaCite.mesurer();
    },
    /** Assombrit la scène montrée derrière la page du groupe, celle de son recrutement, de son départ ou de sa semaine, un moment de celle-ci, son bilan, le comptoir d'une
     *  échoppe, la fiche d'un membre, la création de son personnage, ou une fenêtre (`null`), qui n'attend pas que la scène soit montrée : une partie reprise s'ouvre sur sa page. */
    enFond(ecran: { fiche: VueDeLaFiche } | { compagnie: VueDeLaCompagnie } | { recrutement: VueDuRecrutement } | { depart: VueDuDepart } | { fondation: VueDeLaFondation } | { semaine: VueDeLaSemaine } | { moment: VueDuMoment } | { bilan: VueDuBilan } | { comptoir: VueDuComptoirDeScene } | { creation: VueDeLaCreation } | null): void {
      if (!sol && !ecran) return;
      const page = !ecran ? monterLeGabarit('fondDeScene', null, dessins) : 'fiche' in ecran ? monterLeGabarit('ficheDeScene', ecran.fiche, dessins)
        : 'compagnie' in ecran ? monterLeGabarit('compagnieDeScene', ecran.compagnie, dessins) : 'semaine' in ecran ? monterLeGabarit('semaineDeScene', ecran.semaine, dessins)
        : 'moment' in ecran ? monterLeGabarit('momentDeScene', ecran.moment, dessins) : 'bilan' in ecran ? monterLeGabarit('bilanDeScene', ecran.bilan, dessins) : 'comptoir' in ecran ? monterLeGabarit('comptoirDeScene', ecran.comptoir, dessins)
          : 'fondation' in ecran ? monterLeGabarit('fondationDeScene', ecran.fondation, dessins) : 'creation' in ecran ? monterLeGabarit('creationDeScene', ecran.creation, dessins) : 'depart' in ecran ? monterLeGabarit('departDeScene', ecran.depart, dessins) : monterLeGabarit('recrutementDeScene', ecran.recrutement, dessins);
      montrer(page, { moment: racine.dataset.moment ?? 'jour', au: 'fond' });
    },
    /** Joue `suite` quand la marche en cours arrive, sur-le-champ sans elle ; jamais si un autre geste l'interrompt. */
    aLArrivee: (suite: () => void) => { if (marche) marche.puis = suite; else suite(); },
    /** Montre la scène de `etat` et ce que la vue `v` en dit, le groupe marchant d'abord le long des cases `chemin` ; `ailleurs` : le décor d'un
     *  autre lieu, où cela se passe. */
    montrer(etat: Etat, v: VueDeLaGrandeScene, chemin: readonly { x: number; y: number; z: number }[] = [], ailleurs: Decor | null = null): void {
      if (ailleurs) {
        poserUnDecor(ailleurs, etat.catalogue);
        montrer(monterLeGabarit('grandeScene', v, dessins), { moment: v.scene.moment, au: 'jeu' });
        racine.classList.toggle('sous-fenetre', v.fenetre);
        recadrer();
        void peindreLeSol(ailleurs.id);
        return;
      }
      const reste = marche?.arreter() ?? [];
      const arrivee = racine.hidden !== false || racine.classList.contains('au-depart');
      const vus = plateauEnVue(etat);
      const [chef] = vus;
      sol = poserLePas(plateau, { plateau: vus, marques: {}, terrain: terrainEnVue(etat), actif: null }, { dessine: false });
      porteurs = new Map(v.scene.porteurs.map((p) => [p.id, p]));
      dite = '';
      const presDuMeneur = ({ x, y }: { x: number; y: number }) => (chef?.pos && Math.hypot(x - chef.pos[0], y - chef.pos[1]) <= TOUT_PRES ? ' pres' : '');
      for (const el of plateau.querySelectorAll<HTMLElement>('.pion')) {
        el.classList.toggle('abordable', porteurs.has(el.dataset.id!));
        el.classList.toggle('cle', !!porteurs.get(el.dataset.id!)?.cle);
        delete el.dataset.bulle;
      }
      const rangDuNom = (el: HTMLElement) => ['.cle', '.pres', ':not(.chose)'].findIndex((x) => el.matches(x)) >>> 0;
      etiquettes = v.scene.porteurs.filter((p) => !estUnePorte(p)).map((p) => {
        // `cle` : c'est vers elle que mène le but.
        const el = boite(`gs-nom${p.cle ? ' cle' : ''}${p.personne ? '' : ' chose'}${presDuMeneur(p.pos)}`);
        el.dataset.id = p.id;
        const ecrit = (balise: 'b' | 'small', textContent: string) => Object.assign(document.createElement(balise), { textContent });
        el.append(...(p.cle ? [Object.assign(document.createElement('i'), { className: 'gs-marque' })] : []), ecrit('b', p.nom), ...(p.role ? [ecrit('small', p.role)] : []));
        const { px, py, rang } = placeDuPion(sol!, p.pos.x, p.pos.y, 1, p.pos.z);
        const pion = vus.find((c) => c.id === p.id);
        const haut = py - (pion ? hauteurDeLaFigurine(pion) + 16 : 40) * ECHELLE_DES_FIGURINES;
        el.style.left = `${px}px`;
        el.style.top = `${haut}px`;
        el.style.zIndex = String(rang);
        return { el, px, py: haut, l: 0, h: 0 };
      }).sort((a, b) => rangDuNom(a.el) - rangDuNom(b.el));
      noms.replaceChildren(...etiquettes.map((x) => x.el));
      enTete = chef?.id ?? '';
      stature = chef ? hauteurDeLaFigurine(chef) * ECHELLE_DES_FIGURINES : 0;
      plateau.append(noms);
      const [offertes, portes] = v.scene.conversation || v.fenetre ? [[], []] : [v.scene.sorties, v.scene.porteurs.filter(estUnePorte)];
      const pastille = (nom: string, dessous: string | null, classes: string): HTMLButtonElement => {
        const bouton = Object.assign(document.createElement('button'), { type: 'button', className: `gs-sortie${classes}` });
        const ecrit = (balise: 'b' | 'small' | 'i', textContent = '') => Object.assign(document.createElement(balise), { textContent });
        bouton.append(ecrit('i'), ecrit('b', nom), ...(dessous ? [ecrit('small', dessous)] : []));
        bouton.setAttribute('aria-label', nom);
        return bouton;
      };
      seuils = [
        ...offertes.map(({ nom, pos, depart }) => {
          const bouton = pastille(nom, precisionsDuDepart({ ...depart, vivres: null }).join(' · '), `${depart.lieu === v.scene.but?.depart?.lieu ? ' cle' : ''}${presDuMeneur(pos)}`);
          bouton.dataset.partir = depart.lieu;
          if (depart.refus !== null) {
            bouton.setAttribute('aria-disabled', 'true');
            bouton.dataset.bulle = depart.refus;
          }
          const { px, py } = placeDuPion(sol!, pos.x, pos.y, 1, pos.z);
          const seuil = boite('gs-seuil');
          Object.assign(seuil.style, { left: `${px}px`, top: `${py}px` });
          noms.append(seuil);
          return { bouton, pos, px, py, large: 0 };
        }),
        ...portes.map(({ id, nom, role, pos, cle }) => {
          const bouton = pastille(nom, role, ` porte${cle ? ' cle' : ''}${presDuMeneur(pos)}`);
          bouton.dataset.id = id;
          bouton.onclick = () => meneur && !marche?.attendue && cliquer(pos, id);
          const { px, py } = placeDuPion(sol!, pos.x, pos.y, 1, pos.z);
          return { bouton, pos, px, py: py - SEUIL.auDessus, large: 0 };
        }),
      ];
      // Une sortie déjà montrée part d'où elle est.
      const posees = new Map([...sorties.children].map((el) => [idDe(el as HTMLElement), getComputedStyle(el).transform]));
      for (const { bouton } of seuils) bouton.style.transform = posees.get(idDe(bouton)) ?? '';
      sorties.replaceChildren(...seuils.map((x) => x.bouton));
      const parti = figures;
      const groupe = new Set(etat.party.map((h) => h.id));
      figures = new Map(vus.flatMap((c) => {
        if (!groupe.has(c.id) || !c.pos) return [];
        const { px, py, rang } = placeDuPion(sol!, c.pos[0], c.pos[1], c.empreinte, c.pos[2]);
        return [[c.id, [px, py, rang] as Pas]];
      }));
      const ou = chef?.pos ? `${etat.scene!.id}/${chef.pos.join()}` : '';
      const memeScene = ou.startsWith(`${meneur.split('/')[0]}/`);
      const poser = () => {
        const change = parle !== !!v.scene.conversation;
        parle = !!v.scene.conversation;
        const place = figures.get(chef?.id ?? '');
        if (place && (arrivee || change || ou !== meneur)) regard = [place[0], place[1]];
        champ.classList.toggle('tout-de-suite', arrivee || !memeScene);
        meneur = ou;
        montrer(monterLeGabarit('grandeScene', v, dessins), { moment: v.scene.moment, au: 'jeu' });
        racine.classList.toggle('sous-fenetre', v.fenetre);
        recadrer();
        void peindreLeSol(etat.scene!.id);
      };
      const cases = chemin.map((c): Pas => { const { px, py, rang } = placeDuPion(sol!, c.x, c.y, 1, c.z); return [px, py, rang]; });
      const depuis = parti.get(chef?.id ?? '');
      if (arrivee || !memeScene || cases.length < 2 || !depuis || typeof Worker === 'undefined' || matchMedia('(prefers-reduced-motion: reduce)').matches) return poser();
      const duMeneur = [depuis, ...reste, ...cases.slice(1)];
      // Les autres suivent la trace du meneur, chacun un peu plus loin derrière, puis prennent leur place autour de lui.
      const marcheurs = vus.filter((c) => figures.has(c.id)).map((c, i): Marcheur => ({
        el: garanti(plateau.querySelector<HTMLElement>(`.pion[data-id="${CSS.escape(c.id)}"]`), c.id, 'pion du groupe'),
        pas: i === 0 ? duMeneur : [parti.get(c.id) ?? depuis, ...duMeneur.slice(0, Math.max(1, duMeneur.length + 1 - 2 * i)), figures.get(c.id)!],
      }));
      recadrer();
      marcher(marcheurs, !!v.scene.conversation || v.fenetre, poser);
    },
    /** Montre le choix d'un personnage ou d'une origine, ou la bande qui se fonde, devant la scène `scene` où l'histoire commence. */
    montrerLeDepart(etat: Etat, ecran: { personnages: VueDesPersonnages } | { origines: VueDesOrigines } | { composition: VueDeLaComposition } | { fondation: VueDeLaFondation } | { creation: VueDeLaCreation }, scene: string): void {
      const document = garanti(etat.campaignDoc?.scenes.find((s) => s.id === scene), scene, 'scène d’une origine');
      poserUnDecor(document, etat.catalogue);
      montrer('origines' in ecran ? monterLeGabarit('origines', ecran.origines, dessins) : 'composition' in ecran ? monterLeGabarit('composition', ecran.composition, dessins)
        : 'fondation' in ecran ? monterLeGabarit('fondationDeScene', ecran.fondation, dessins) : 'creation' in ecran ? monterLeGabarit('creationDeScene', ecran.creation, dessins)
        : monterLeGabarit('personnages', ecran.personnages, dessins), { moment: 'soir', au: 'fondation' in ecran || 'creation' in ecran ? 'fond' : 'depart' });
      recadrer();
      void peindreLeSol(scene);
    },
  };
}

/** Le jeu d'un clic du champ `verbe` sur la case ou la chose visée. */
export const jeuDuClicDeScene = (verbe: Appel['type']) => (cible: { x: number; y: number; z: number }, id?: string): Jeu => ({ type: verbe, args: id === undefined ? [cible] : [cible, id] });
