/**
 * LES OFFRES DU CHAMP (MyEdO/game#7930) : ce que l'actif, ou le groupe en exploration, peut faire d'une porte, d'une paroi, d'un vide ou d'une entité, posé dans le calque des pions, là où il se tient.
 */
import type { PartieDeLHote } from '../../src/hote/jouerLeJeu';
import { gestesDAreteOfferts, portesOffertes, type GesteDArete } from '../../src/hote/gestesDuChamp';
import type { CombattantProjete } from '../../src/hote/formesDeLaProjection';
import { joue, type DessinsDeLHote } from '../kit/elements';
import { esc, rond } from '../kit/kit';
import { poserLeDessin } from '../kit/pose';
import { hauteurDeLaFigurine } from './figures';
import { ECHELLE_DES_FIGURINES } from './piecesDuPlateau';
import { placeDuPion, type SolDuCombat } from './plateau';

/** Ce qu'une porte offerte couvre de part et d'autre de son mur (m). */
const EPAISSEUR_DE_PORTE_M = 0.9;

/** Offre au clic, dans le calque `calque` du plateau `sol`, chaque porte du bâti que le mobile touche (`portesOffertes`). */
export function offrirLesPortes(calque: HTMLElement, sol: SolDuCombat, etat: Parameters<typeof portesOffertes>[0]): void {
  for (const { libelle, geste: { verbe, args }, x, y, largeurM, angle } of portesOffertes(etat)) {
    const [px, py] = sol.centre(x, y, 1, 0);
    const auMetre = (sol.centre(x + 1, y, 1, 0)[0] - px) / sol.terrain.metresParCase;
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'porte-du-tour';
    el.dataset.jeu = JSON.stringify({ type: verbe, args });
    el.title = libelle;
    el.setAttribute('aria-label', libelle);
    Object.assign(el.style, { left: `${px}px`, top: `${py}px`, width: `${largeurM * auMetre}px`, height: `${EPAISSEUR_DE_PORTE_M * auMetre}px`, rotate: `${angle}rad` });
    calque.append(el);
  }
}

/** Le dessin de chaque moyen d'ouvrir une porte verrouillée. */
const DESSIN_DU_MOYEN: Record<string, string> = { crochetage: 'interface/verrou', dexterite: 'objet/main', force: 'action/enfoncer' };

/** Le dessin d'un geste d'arête : la porte ou le moyen qui l'ouvre, ou le franchissement qu'il joue. */
const dessinDuGeste = ({ verbe, args }: GesteDArete['geste']): string =>
  verbe === 'actionnerLaPorte' ? DESSIN_DU_MOYEN[String(args[1])] ?? 'outil-de-carte/porte' : args[1] === 'escalade' ? 'action/escalader' : args[1] === 'chute' ? 'action/sauter-en-bas' : 'ressource/mouvement';

/** Offre au clic, dans le calque `calque` du plateau `sol`, chaque geste que le mobile joue sur une arête de la grille
 *  (`gestesDAreteOfferts`) : ses ronds sur la case d'en face, à la hauteur du mobile, chacun nommé en bulle. */
export function offrirLesAretes(calque: HTMLElement, sol: SolDuCombat, etat: Parameters<typeof gestesDAreteOfferts>[0], dessins: Pick<DessinsDeLHote, 'icone'>): void {
  const parArete = new Map<string, GesteDArete[]>();
  for (const g of gestesDAreteOfferts(etat)) {
    const cle = `${g.vers.x},${g.vers.y}`;
    parArete.set(cle, [...parArete.get(cle) ?? [], g]);
  }
  for (const gestes of parArete.values()) {
    const [{ de, vers }] = gestes;
    const el = document.createElement('div');
    el.className = 'pastilles-entite gestes-d-arete';
    poserLeDessin(el, gestes.map(({ libelle, geste, refus }) =>
      rond(dessins.icone(dessinDuGeste(geste)), esc(libelle), refus === null ? joue({ type: geste.verbe, args: geste.args }) : '', 'petit', { ferme: refus !== null, bulle: esc(refus ?? libelle) })).join(''));
    const [px, py] = sol.centre(de.x, de.y, 1, de.z ?? 0), [ax, ay] = sol.pied(de.x, de.y, 1), [bx, by] = sol.pied(vers.x, vers.y, 1);
    Object.assign(el.style, { left: `${px + bx - ax}px`, top: `${py + by - ay}px` });
    calque.append(el);
  }
}

/** Ce dont les offres d'une entité du champ se posent au-dessus d'elle, dans le repère d'une figure : de la tête de sa figure et de sa jauge, ou de sa case
 *  quand elle n'a pas de pion. */
const AU_DESSUS = { figure: 16, sansPion: 40 };

/** Retire du plateau `plateau` les portes et les offres posées dans son calque. */
export const retirerLesOffres = (plateau: HTMLElement): void => plateau.querySelectorAll('.porte-du-tour, .pastilles-entite').forEach((el) => el.remove());

/** Porte de la zone `main` au calque `calque` du plateau `sol` les offres de chaque entité de la scène (`tourDeCombat`, `data-sur`), au-dessus de sa figure parmi les
 *  `pions`, sinon de sa case : elles la suivent quand le champ défile ou se rapproche, à la taille du tour de l'actif (`.pastilles-entite`, `pions.css`). */
export function porterLesOffresDuChamp(main: HTMLElement, calque: HTMLElement, sol: SolDuCombat, { scene }: Pick<ReturnType<PartieDeLHote['partie']['etat']>, 'scene'>, pions: readonly CombattantProjete[]): void {
  for (const el of main.querySelectorAll<HTMLElement>('.pastilles-entite')) {
    const id = el.dataset.sur!, pion = pions.find((c) => c.id === id);
    const [x, y, z] = pion?.pos ?? (({ pos, z: etage }) => [pos.x, pos.y, etage ?? 0] as const)(scene!.entities.find((e) => e.id === id)!);
    const { px, py, echelle } = placeDuPion(sol, x, y, pion?.empreinte ?? 1, z, pion?.rayonM, pion?.avance);
    const haut = pion ? hauteurDeLaFigurine(pion) + AU_DESSUS.figure : AU_DESSUS.sansPion;
    Object.assign(el.style, { left: `${px}px`, top: `${py - haut * (pion?.vue ? ECHELLE_DES_FIGURINES : echelle)}px` });
    calque.append(el);
  }
}
