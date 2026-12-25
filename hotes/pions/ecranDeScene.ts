/**
 * L'ÉCRAN DE LA GRANDE SCÈNE (MyEdO/game#7827) : le plateau du lieu en plein écran, la vue sur le meneur, ce que le groupe
 * peut aborder à son nom, puis ce que le kit pose autour (`grandeScene`, `origines`). Un clic marche ou aborde, un glisser
 * déplace la vue, la molette la rapproche, une touche joue le geste qui la porte (`data-touche`).
 */
import { plateauEnVue, terrainDeLaScene, terrainEnVue } from '../../src/hote/projection';
import type { Appel, Jeu } from '../../src/hote/elements';
import type { PartieDeLHote } from '../../src/hote/jouerLeJeu';
import { garanti } from '../../src/lib/garanti';
import type { DessinsDeLHote } from '../kit/elements';
import { monterLeGabarit } from '../kit/gabarits';
import { reconnaitreLesGestes } from '../kit/gestes';
import type { VueDeLaGrandeScene } from '../kit/grandeScene';
import type { VueDesOrigines, VueDesPersonnages } from '../kit/origines';
import { poserLEcran } from '../kit/pose';
import { hauteurDeLaFigurine } from './figures';
import { poserLePas } from './ecranDeCombat';
import { caseSousLePoint, ECHELLE_DES_FIGURINES, placeDuPion, type SolDuCombat } from './plateau';

type Etat = ReturnType<PartieDeLHote['partie']['etat']>;

/** La hauteur de vue des maquettes, et l'échelle du plateau à cette hauteur : à l'ouverture, au plus loin, au plus près. */
const VUE = { hauteur: 1080, ouverture: 2.1, loin: 0.9, pres: 3.4 };
/** Le rapport d'un cran de molette. */
const CRAN = 1.18;
/** Où se tient le meneur dans la hauteur de l'écran : au milieu, remonté quand la conversation en prend le pied. */
const HAUTEUR_DU_MENEUR = { libre: 0.54, parle: 0.33 };

/** Le verbe qu'un clic du champ joue, sur une case ou sur une chose. */
export type ClicDeScene = (cible: { x: number; y: number; z: number }, id?: string) => void;

export function monterLEcranDeScene(racine: HTMLElement, dessins: DessinsDeLHote, { cliquer }: { cliquer: ClicDeScene }) {
  racine.className = 'grande-scene';
  racine.hidden = true;
  const boite = (classe: string) => Object.assign(document.createElement('div'), { className: classe });
  const [champ, plateau, pose] = [boite('gs-champ'), boite('plateau'), boite('gs-pose')];
  champ.append(plateau);
  racine.replaceChildren(champ, boite('gs-lumiere'), boite('gs-ombre'), pose);
  const noms = boite('gs-noms');
  let sol: SolDuCombat | null = null;
  let cran = 1;
  // Où regarde la vue, dans le repère du plateau ; le joueur l'a glissée jusqu'à ce que le meneur bouge.
  let regard: [number, number] = [0, 0];
  let meneur = '';
  let parle = false;
  let porteurs = new Map<string, VueDeLaGrandeScene['scene']['porteurs'][number]>();
  const zoom = () => Math.min(VUE.pres, Math.max(VUE.loin, VUE.ouverture * cran)) * (racine.clientHeight / VUE.hauteur || 1);
  const viser = () => {
    const k = zoom();
    const [x, y] = [racine.clientWidth / 2 - regard[0] * k, racine.clientHeight * HAUTEUR_DU_MENEUR[parle ? 'parle' : 'libre'] - regard[1] * k];
    plateau.style.setProperty('--k', String(k));
    plateau.style.transform = `translate(${x}px, ${y}px) scale(${k})`;
  };
  addEventListener('resize', () => { if (!racine.hidden) viser(); });
  addEventListener('keydown', (e) => {
    if (racine.hidden || e.ctrlKey || e.metaKey || e.altKey || (e.target as Element | null)?.closest?.('input, textarea, select, dialog')) return;
    const touche = e.key === 'Enter' ? 'Entrée' : e.key.toUpperCase();
    // Le bouton qui tient le focus répond lui-même à Entrée, hors le début déjà choisi.
    if (touche === 'Entrée' && pose.contains(document.activeElement) && document.activeElement!.getAttribute('aria-pressed') !== 'true') return;
    const reponses = pose.querySelectorAll<HTMLElement>('.gs-reponse');
    const bouton = [...pose.querySelectorAll<HTMLElement>('[data-touche]')].find((b) => b.dataset.touche === touche)
      ?? (touche === 'Entrée' && reponses.length === 1 ? reponses[0] : undefined);
    if (!bouton || bouton.closest('[aria-disabled="true"], :disabled')) return;
    e.preventDefault();
    bouton.click();
  });
  /** Le point du plateau sous le point (x, y) de l'écran. */
  const auPlateau = (x: number, y: number): [number, number] => {
    const k = zoom(), r = racine.getBoundingClientRect();
    return [regard[0] + (x - r.left - racine.clientWidth / 2) / k, regard[1] + (y - r.top - racine.clientHeight * HAUTEUR_DU_MENEUR[parle ? 'parle' : 'libre']) / k];
  };
  reconnaitreLesGestes(champ, {
    glisser: (dx, dy) => {
      const k = zoom();
      regard = [regard[0] - dx / k, regard[1] - dy / k];
      viser();
    },
    zoomer: (pas) => {
      cran = Math.min(VUE.pres, Math.max(VUE.loin, VUE.ouverture * cran * CRAN ** pas)) / VUE.ouverture;
      viser();
    },
  });
  const porteurSous = (cible: EventTarget | null) => porteurs.get((cible as Element | null)?.closest<HTMLElement>('.pion[data-id]')?.dataset.id ?? '');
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
    const { case: c, id } = viseeA(ev);
    cliquer(c, id);
  });
  champ.addEventListener('pointermove', (ev) => {
    if (!sol || !meneur) return;
    const { id } = viseeA(ev);
    for (const el of racine.querySelectorAll<HTMLElement>('.gs-nom, .pion')) el.classList.toggle('vise', !!id && el.dataset.id === id);
  });
  const montrer = (ecran: Parameters<typeof poserLEcran>[1], { moment, au }: { moment: string; au: 'depart' | 'jeu' }) => {
    racine.hidden = false;
    racine.dataset.moment = moment;
    racine.classList.toggle('au-depart', au === 'depart');
    racine.classList.toggle('parle', parle);
    poserLEcran(pose, ecran);
  };
  return {
    cacher: () => { racine.hidden = true; },
    /** Montre la scène de `etat` et ce que la vue `v` en dit. */
    montrer(etat: Etat, v: VueDeLaGrandeScene): void {
      const arrivee = racine.hidden !== false || racine.classList.contains('au-depart');
      const vus = plateauEnVue(etat);
      const [chef] = vus;
      sol = poserLePas(plateau, { plateau: vus, marques: {}, terrain: terrainEnVue(etat), actif: null });
      porteurs = new Map(v.scene.porteurs.map((p) => [p.id, p]));
      for (const el of plateau.querySelectorAll<HTMLElement>('.pion')) {
        el.classList.toggle('abordable', porteurs.has(el.dataset.id!));
        el.classList.toggle('cle', !!porteurs.get(el.dataset.id!)?.cle);
        delete el.dataset.bulle;
      }
      noms.replaceChildren(...v.scene.porteurs.map((p) => {
        // `cle` : c'est vers elle que mène le but.
        const el = boite(`gs-nom${p.cle ? ' cle' : ''}${p.personne ? '' : ' chose'}`);
        el.dataset.id = p.id;
        const ecrit = (balise: 'b' | 'small', textContent: string) => Object.assign(document.createElement(balise), { textContent });
        el.append(...(p.cle ? [Object.assign(document.createElement('i'), { className: 'gs-marque' })] : []), ecrit('b', p.nom), ...(p.role ? [ecrit('small', p.role)] : []));
        const { px, py, rang } = placeDuPion(sol!, p.pos.x, p.pos.y, 1, p.pos.z);
        const pion = vus.find((c) => c.id === p.id);
        el.style.left = `${px}px`;
        el.style.top = `${py - (pion ? hauteurDeLaFigurine(pion) + 16 : 40) * ECHELLE_DES_FIGURINES}px`;
        el.style.zIndex = String(rang);
        return el;
      }));
      plateau.append(noms);
      const change = parle !== !!v.scene.conversation;
      parle = !!v.scene.conversation;
      const place = chef?.pos && placeDuPion(sol, chef.pos[0], chef.pos[1], chef.empreinte, chef.pos[2]);
      const ou = chef?.pos ? `${etat.scene!.id}/${chef.pos.join()}` : '';
      if (place && (arrivee || change || ou !== meneur)) regard = [place.px, place.py];
      champ.classList.toggle('tout-de-suite', arrivee || !ou.startsWith(`${meneur.split('/')[0]}/`));
      meneur = ou;
      montrer(monterLeGabarit('grandeScene', v, dessins), { moment: v.scene.moment, au: 'jeu' });
      viser();
    },
    /** Montre le choix d'un personnage ou d'une origine, devant la scène `scene` où l'histoire commence. */
    montrerLeDepart(etat: Etat, ecran: { personnages: VueDesPersonnages } | { origines: VueDesOrigines }, scene: string): void {
      const document = garanti(etat.campaignDoc?.scenes.find((s) => s.id === scene), scene, 'scène d’une origine');
      const terrain = terrainDeLaScene(document, etat.catalogue);
      parle = false;
      meneur = '';
      porteurs = new Map();
      noms.replaceChildren();
      sol = poserLePas(plateau, { plateau: [], marques: {}, terrain, actif: null });
      const { x, y, largeur, hauteur } = sol.cadrage;
      regard = [x + largeur / 2, y + hauteur / 2];
      champ.classList.add('tout-de-suite');
      montrer('origines' in ecran ? monterLeGabarit('origines', ecran.origines, dessins) : monterLeGabarit('personnages', ecran.personnages, dessins), { moment: 'soir', au: 'depart' });
      viser();
    },
  };
}

/** Le jeu d'un clic du champ `verbe` sur la case ou la chose visée. */
export const jeuDuClicDeScene = (verbe: Appel['type']) => (cible: { x: number; y: number; z: number }, id?: string): Jeu => ({ type: verbe, args: id === undefined ? [cible] : [cible, id] });
