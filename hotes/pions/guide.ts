/** LE GUIDE DEVANT LA PAGE (MyEdO/game#5215) : la première bulle non lue dont la cible se voit se pose à côté d'elle, une fois. Elle est lue quand le joueur touche ce qu'elle
 *  montre, la ferme, ou qu'elle l'a eu sous les yeux et que sa cible s'en va. Ce qui est lu se garde sur cette machine. */
import { reglerUnePreference, tutorielAllume } from '../../src/hote/preferences';
import { choixGarde } from '../../src/hote/stockageWeb';
import { apparenceDuGuide, type Bulle, type Guide } from '../../src/hote/guide';
import { t } from '../../src/i18n';
import { ecrireLeTexte, lireTableau, type Stockage } from '../../src/lib/stockage';
import { monterLeGabarit } from '../kit/gabarits';
import type { DessinsDeLHote } from '../kit/elements';
import type { VueDuGuide } from '../kit/guide';
import { poserLEcran } from '../kit/pose';
import { mettreEnForme } from '../kit/survols';
import { portraitDePnj } from './page';

const CLE = 'wfrp4.guide';
/** La semaine 0 déjà vécue ou passée sur cette machine : une autre partie commence au choix du niveau, d'où elle se rejoue. */
export const vecue = choixGarde('wfrp4.semaineZero', ['due', 'faite'], 'due');
/** Oublie, le tutoriel éteint, ce que le joueur en a lu et vécu : rallumé, il se redit entier. */
export function oublierLeTutoriel(stockage: Stockage | null): void {
  if (tutorielAllume()) return;
  if (lireTableau(stockage, CLE)?.length) ecrireLeTexte(stockage, CLE, '[]');
  if (vecue.lire() === 'faite') vecue.choisir('due');
}
/** La semaine 0 attend-elle le joueur ? */
export const semaineZeroDue = (): boolean => tutorielAllume() && vecue.lire() === 'due';
/** Combien de temps (ms) après qu'elle a changé la page est relue, et depuis quand une bulle posée passe pour lue si sa cible s'en va. */
const CADENCE_MS = 200, LECTURE_MS = 2500;

type Boite = Pick<DOMRect, 'left' | 'top' | 'right' | 'bottom' | 'width' | 'height'>;
/** Où poser une bulle de `largeur` sur `hauteur` autour de `cible`, dans une fenêtre `fenetre` : dessous, dessus, à droite ou à gauche, là où
 *  la place est la plus grande parmi celles où elle tient, et sa pointe au bord de la cible. PUR. */
export function placerLaBulle(cible: Boite, { largeur, hauteur }: { largeur: number; hauteur: number }, fenetre: { largeur: number; hauteur: number }, ecart = 22): { x: number; y: number; pointe: { x: number; y: number } } {
  const cote = { x: cible.left + cible.width / 2, y: cible.top + cible.height / 2 };
  const borner = (v: number, taille: number, total: number) => Math.max(12, Math.min(v, total - taille - 12));
  const x = borner(cote.x - largeur / 2, largeur, fenetre.largeur), y = borner(cote.y - hauteur / 2, hauteur, fenetre.hauteur);
  const [place] = [
    { reste: cible.top - ecart - hauteur, x, y: cible.top - ecart - hauteur, pointe: { x: cote.x, y: cible.top - ecart } },
    { reste: fenetre.hauteur - cible.bottom - ecart - hauteur, x, y: cible.bottom + ecart, pointe: { x: cote.x, y: cible.bottom + ecart } },
    { reste: cible.left - ecart - largeur, x: cible.left - ecart - largeur, y, pointe: { x: cible.left - ecart, y: cote.y } },
    { reste: fenetre.largeur - cible.right - ecart - largeur, x: cible.right + ecart, y, pointe: { x: cible.right + ecart, y: cote.y } },
  ].sort((a, b) => b.reste - a.reste);
  return { x: borner(place.x, largeur, fenetre.largeur), y: borner(place.y, hauteur, fenetre.hauteur), pointe: place.pointe };
}

/** La cible de `bulle` si le joueur la voit : à l'écran, sans rien devant. */
function cibleVue({ cible }: Bulle): Boite | null {
  for (const el of document.querySelectorAll(cible)) {
    const boite = el.getBoundingClientRect();
    if (!boite.width || !boite.height) continue;
    const seVoit = [.5, .25, .75].some((part) => el.contains(document.elementFromPoint(boite.left + boite.width * part, boite.top + boite.height / 2)));
    if (seVoit) return boite;
  }
  return null;
}

/** Suit la page pour y dire les bulles de `guide` ; `semaineZero` : la semaine 0 est en cours, que `passer` arrête, une seconde fois demandé si elle est `enCombat` ;
 *  quand elle commence, toutes se redisent ; il se tait tant que `tu` le dit. */
export function suivreLeGuide(guide: Guide, { stockage, dessins, vie, tu = () => false, semaineZero, enCombat, passer }: { stockage: Stockage | null; dessins: DessinsDeLHote; vie: AbortSignal; tu?: () => boolean; semaineZero: () => boolean; enCombat: () => boolean; passer: () => void }): void {
  let lues = new Set(lireTableau(stockage, CLE)?.map(String));
  let enSemaineZero = false;
  /** Passer quitterait un combat : le joueur doit encore le confirmer. */
  let aConfirmer = false;
  let montree: { bulle: Bulle; depuis: number; boite: string } | null = null;
  const racine = document.createElement('div');
  racine.className = 'gs-devant gs-chrome gs-guide';
  racine.hidden = true;
  document.body.append(racine);
  vie.addEventListener('abort', () => racine.remove());
  const portrait = portraitDePnj(apparenceDuGuide(guide));
  const lire = (id: string) => {
    lues.add(id);
    ecrireLeTexte(stockage, CLE, JSON.stringify([...lues]));
    montree = null;
  };
  /** Le guide tel qu'il est posé : la bulle dite, ou ses seuls gestes. */
  let pose: string | null = null;
  const poserLeGuide = (id: string, vue: VueDuGuide, placer?: () => void) => {
    if (pose === id) return placer?.();
    pose = id;
    poserLEcran(racine, monterLeGabarit('guideDevantLaPage', vue, dessins), { apres: (r) => { mettreEnForme(r); placer?.(); } });
  };
  const gestesPourPasser = () => (aConfirmer ? [{ nom: t('ecran.guide.quitterLeCombat'), attrs: 'data-guide="passer"' }, { nom: t('ecran.guide.rester'), attrs: 'data-guide="rester"' }]
    : [{ nom: t(semaineZero() ? 'ecran.guide.passer' : 'ecran.guide.taire'), attrs: 'data-guide="passer"' }]);
  const poser = (bulle: Bulle, boite: Boite) => {
    const marge = 6, serie = guide.bulles.filter((b) => b.serie && b.serie === bulle.serie);
    const cle = [bulle.id, boite.left, boite.top, boite.width, boite.height, innerWidth, innerHeight, String(aConfirmer)].map((v) => (typeof v === 'number' ? Math.round(v) : v)).join();
    if (montree?.boite === cle) return;
    montree = { bulle, depuis: montree?.bulle.id === bulle.id ? montree.depuis : performance.now(), boite: cle };
    racine.hidden = false;
    poserLeGuide(`${bulle.id} ${semaineZero()} ${aConfirmer}`, {
      parole: {
        nom: guide.qui.label, portrait, texte: bulle.texte, ...(serie.length > 1 ? { rang: { n: serie.filter((b) => lues.has(b.id)).length + 1, sur: serie.length } } : {}),
        gestes: [...gestesPourPasser(), ...(aConfirmer ? [] : [{ nom: t('ecran.guide.compris'), attrs: 'data-guide="compris"' }])],
      },
    }, () => {
      const parole = racine.querySelector<HTMLElement>('.gs-parole')!, { x, y, pointe } = placerLaBulle(boite, { largeur: parole.offsetWidth, hauteur: parole.offsetHeight }, { largeur: innerWidth, hauteur: innerHeight });
      Object.assign(racine.querySelector<HTMLElement>('.gs-projecteur')!.style, { left: `${boite.left - marge}px`, top: `${boite.top - marge}px`, width: `${boite.width + 2 * marge}px`, height: `${boite.height + 2 * marge}px` });
      Object.assign(parole.style, { left: `${x}px`, top: `${y}px` });
      Object.assign(racine.querySelector<HTMLElement>('.gs-pointe')!.style, { left: `${pointe.x}px`, top: `${pointe.y}px` });
    });
  };
  /** Sans bulle, la semaine 0 garde de quoi la passer, sauf devant le bilan de la semaine, une fenêtre du combat et ce que le joueur a ouvert pour lire. */
  const seule = () => {
    montree = null;
    racine.hidden = !semaineZero() || [...document.querySelectorAll('.gs-pause, .gs-fiche, .gs-bilan, .gs-fenetre, .gs-combat > :is(.gs-liste, .gs-chronique)')].some((e) => e.getClientRects().length);
    if (!racine.hidden) poserLeGuide(String(aConfirmer), { gestes: gestesPourPasser() });
  };
  const suivre = () => {
    if (document.hidden) return;
    if (tu()) {
      montree = null;
      racine.hidden = true;
      return;
    }
    if (!enCombat()) aConfirmer = false;
    if (semaineZero() && !enSemaineZero) lues = new Set();
    enSemaineZero = semaineZero();
    if (!tutorielAllume()) {
      lues = new Set();
      oublierLeTutoriel(stockage);
    }
    const dues = !tutorielAllume() ? [] : guide.bulles.filter((b) => !lues.has(b.id) && (!b.quand || (b.quand === 'semaineZero') === semaineZero()));
    if (montree && dues.includes(montree.bulle)) {
      const { bulle, depuis } = montree, vue = cibleVue(bulle);
      if (vue) return poser(bulle, vue);
      if (performance.now() - depuis > LECTURE_MS) lire(bulle.id);
    }
    for (const bulle of dues) {
      const vue = lues.has(bulle.id) ? null : cibleVue(bulle);
      if (vue) return poser(bulle, vue);
    }
    seule();
  };
  document.addEventListener('click', (e) => {
    const cible = e.target as Element, geste = racine.contains(cible) ? cible.closest<HTMLElement>('[data-guide]')?.dataset.guide : undefined;
    if (tu()) return;
    if (geste === 'passer' && semaineZero() && enCombat() && !aConfirmer) aConfirmer = true;
    else if (geste === 'rester') aConfirmer = false;
    else if (geste === 'passer' && semaineZero()) { montree = null; aConfirmer = false; passer(); }
    else if (geste === 'passer') reglerUnePreference(stockage, 'tutoriel', false);
    else if (montree && (geste === 'compris' || cible.closest(montree.bulle.cible))) lire(montree.bulle.id);
    else return;
    suivre();
  }, { capture: true, signal: vie });
  let due = 0;
  const relire = () => { due ||= window.setTimeout(() => { due = 0; suivre(); }, CADENCE_MS); };
  const temoin = new MutationObserver((vus) => { if (vus.some(({ target }) => !racine.contains(target))) relire(); });
  temoin.observe(document.body, { subtree: true, childList: true, attributes: true });
  for (const type of ['resize', 'scroll', 'transitionend', 'animationend', 'visibilitychange']) window.addEventListener(type, relire, { capture: true, signal: vie });
  vie.addEventListener('abort', () => { temoin.disconnect(); clearTimeout(due); });
}
