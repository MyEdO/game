/**
 * LA MAIN DU JOUEUR DANS L'ÉCRAN DE COMBAT (#5209, #6036) : ce que le joueur peut jouer sur le dernier pas posé d'une rencontre
 * ouverte. Les cases atteignables et les combattants que le clic du champ désigne (`casesAtteignables`,
 * `clicDuCombattant`) portent leur `Jeu` ; les zones de la fenêtre et du tour (`zonesDeLEcran`) que l'écran de combat ne montre pas
 * déjà, au socle du tour (`GABARITS.combat`) ou en panneau (`dessinerLesZones`), ou, la fenêtre de fin du combat ouverte, son récit au gabarit du
 * kit (`recitDeLaFenetre`, `GABARITS.recit`) ; et le refus du dernier geste. L'écran de combat la pose quand sa
 * file est rattrapée et la retire tant qu'un pas reste à poser (`hotes/pions/ecranDeCombat.ts`). Aucune règle n'y entre.
 */
import type { ZonesDeLEcran } from '../../src/hote/ecran';
import { zonesDeLEcran } from '../../src/hote/ecran';
import type { PanneauDeLHote } from '../../src/hote/elements';
import { fenetreADessiner } from '../../src/hote/gestes';
import { recitDeLaFenetre } from '../../src/hote/recit';
import type { PartieDeLHote } from '../../src/hote/jouerLeJeu';
import {
  casesAtteignables,
  casesDesCiblesDe,
  champDuClic,
  cleDeLaCase,
  clicDuCombattant,
  occupantsEnVue,
  projeter,
  PROJECTION_SANS_BORNE,
} from '../../src/hote/projection';
import type { DessinsDeLHote } from '../kit/elements';
import { monterLeGabarit } from '../kit/gabarits';
import { esc } from '../kit/kit';
import { glose } from '../kit/textes';
import { dessinerLesZones } from './elements';

/** Les zones de l'écran que la main dessine : la fenêtre et les gestes du tour ; le round, l'ordre, l'actif et le journal
 *  sont ceux de l'écran de combat, tirés du pas. MyEdO/game#6036 (N2) */
const ZONES_DE_LA_MAIN = (zone: string): boolean => zone.startsWith('fenetre.') || ['combat.offres', 'combat.rapides', 'combat.avis', 'combat.apercu'].includes(zone);

/** Les zones `zones` de l'écran que la main dessine (`ZONES_DE_LA_MAIN`), les autres vides. */
const zonesDeLaMain = (zones: ZonesDeLEcran): ZonesDeLEcran =>
  Object.fromEntries(Object.entries(zones).map(([zone, els]) => [zone, ZONES_DE_LA_MAIN(zone) ? els : []])) as ZonesDeLEcran;

/** Pose sur le plateau `plateau` et dans la zone `main` de l'écran de combat la main du joueur sur la rencontre ouverte de `o`, sous le panneau `panneau` :
 *  chaque case atteignable (`jouable`) et chaque combattant désigné portant son jeu (`data-jeu`), les cibles marquées (`ciblable`),
 *  dans `.main` le récit de la fenêtre de fin du combat qui tient la main (`recitDeLaFenetre`), monté au gabarit du kit, ou
 *  sinon les zones de la main, dessinés par `dessins`, `refus` dit au-dessus. */
export function poserLaMain(plateau: HTMLElement, main: HTMLElement, o: PartieDeLHote, panneau: PanneauDeLHote, refus: string | null, dessins: DessinsDeLHote): void {
  const etat = o.partie.etat();
  const projection = projeter(etat, 0, o.lignes, PROJECTION_SANS_BORNE);
  const champ = champDuClic(etat, projection);
  const designation = { projection, champ, occupants: occupantsEnVue(etat, projection) };
  const cibles = casesDesCiblesDe(etat, projection.combat);
  const atteignables = new Map((champ ? casesAtteignables(etat) : []).map((c) => [cleDeLaCase(c.case.x, c.case.y, c.case.z ?? 0), c.case]));
  for (const el of plateau.querySelectorAll<SVGElement>('.case')) {
    const c = atteignables.get(el.dataset.cle!);
    el.classList.toggle('jouable', !!c);
    if (c) el.dataset.jeu = JSON.stringify({ type: champ, args: [c] });
    else delete el.dataset.jeu;
  }
  for (const el of plateau.querySelectorAll<HTMLElement>('.pion')) {
    const jeu = clicDuCombattant(designation, el.dataset.id!);
    el.classList.toggle('ciblable', el.dataset.id! in cibles);
    if (jeu) el.dataset.jeu = JSON.stringify(jeu);
    else delete el.dataset.jeu;
  }
  const recit = recitDeLaFenetre(etat);
  const avis = refus ? `<div class="refus">${glose({ texte: esc(refus), variante: 'avertissement' })}</div>` : '';
  if (recit) {
    main.innerHTML = avis + monterLeGabarit('recit', recit, dessins);
    return;
  }
  const fenetre = fenetreADessiner(etat);
  const zones = zonesDeLEcran(etat, projection, fenetre, panneau, null, []);
  const tour = !fenetre && !panneau && zones['combat.actif'].length && zones['combat.offres'].some((c) => c.valeurs.some((b) => b.id === 'fin-de-tour' && b.refus === null));
  main.innerHTML = avis + (tour ? monterLeGabarit('combat', zones, dessins) : dessinerLesZones(zonesDeLaMain(zones), dessins));
}

/** Retire du plateau `plateau` et de la zone `main` la main du joueur : aucun jeu sur le plateau, aucune cible marquée, les
 *  zones vidées. */
export function retirerLaMain(plateau: HTMLElement, main: HTMLElement): void {
  for (const el of plateau.querySelectorAll<HTMLElement | SVGElement>('[data-jeu]')) delete el.dataset.jeu;
  for (const el of plateau.querySelectorAll('.jouable, .ciblable')) el.classList.remove('jouable', 'ciblable');
  main.innerHTML = '';
}
