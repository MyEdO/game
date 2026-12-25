/**
 * LA MAIN DU JOUEUR DANS L'ÉCRAN DE COMBAT (#5209, #6036) : ce que le joueur peut jouer sur le dernier pas posé d'une rencontre
 * ouverte. Les cases atteignables et les combattants que le clic du champ désigne (`casesAtteignables`,
 * `clicDuCombattant`) portent leur `Jeu` ; dans la scène fixe, les zones du tour (`zonesDeLEcran`) que l'écran de combat ne montre pas
 * déjà (le chrome du combat, `poserLeChrome`), au socle du tour (`GABARITS.combat`), ou la fenêtre qui tient la main (`fenetreDuCombat`, `GABARITS.fenetreDeCombat`), ou, la fenêtre de fin du combat ouverte, son récit au gabarit du
 * kit (`recitDeLaFenetre`, `GABARITS.recit`) ; et le refus du dernier geste. L'écran de combat la pose quand sa
 * file est rattrapée et la retire tant qu'un pas reste à poser (`hotes/pions/ecranDeCombat.ts`). Aucune règle n'y entre.
 */
import { garnitureDuRapide, zonesDeLEcran } from '../../src/hote/ecran';
import type { PanneauDeLHote } from '../../src/hote/elements';
import { fenetreADessiner } from '../../src/hote/gestes';
import { clesARetenir, fenetreDuCombat } from '../../src/hote/fenetreDeCombat';
import { recitDeLaFenetre } from '../../src/hote/recit';
import type { PartieDeLHote } from '../../src/hote/jouerLeJeu';
import {
  casesAtteignables,
  casesDesCiblesDe,
  champDuClic,
  cleDeLaCase,
  clicDuCombattant,
  motsDeLaCase,
  occupantsEnVue,
  projeter,
  PROJECTION_SANS_BORNE,
} from '../../src/hote/projection';
import { avisDeLaScene } from '../kit/ecran';
import type { DessinsDeLHote } from '../kit/elements';
import { monterLeGabarit } from '../kit/gabarits';
import { esc } from '../kit/kit';

/** Les rangs de l'ordre du tour qui jouent encore ce round (`combat.ordre`). */
export const RANGS_A_JOUER = '[data-entite][data-id^="ordre/"]';
/** Le combattant du rang `el` (`RANGS_A_JOUER`). */
export const idDuRang = (el: HTMLElement): string => el.dataset.id!.slice('ordre/'.length);

/** Pose sur le plateau `plateau`, dans le `chrome` et dans la zone `main` de l'écran de combat la main du joueur sur la rencontre ouverte de `o`, sous le panneau `panneau` :
 *  chaque case atteignable (`jouable`) et chaque combattant désigné portant son jeu (`data-jeu`), la case ce qu'il en coûte d'y aller, les cibles marquées (`ciblable`),
 *  au plateau comme à leur rang de l'ordre du tour ; un héros qui n'est pas une cible laisse armée l'action qui en vise d'autres ;
 *  dans `.main` le récit de la fenêtre de fin du combat qui tient la main (`recitDeLaFenetre`), monté au gabarit du kit, ou
 *  sinon les zones de la main, dessinés par `dessins`, `refus` dit au-dessus, la valeur de clé `retenue` armée, l'onglet ou la liste que `pressee` nomme ouvert dans la barre (`tourDeCombat`), l'emplacement rapide `garnie` ouvert sur ce qu'on y range (`garnitureDuRapide`). Rend les
 *  identifiants visibles des participants au jet et les clés des valeurs à retenir avant de les jouer (`clesARetenir`). */
export function poserLaMain(plateau: HTMLElement, chrome: HTMLElement, main: HTMLElement, o: PartieDeLHote, panneau: PanneauDeLHote, refus: string | null, dessins: DessinsDeLHote, retenue: string | null, pressee?: string, garnie?: string | null): { jeteurs: string[]; aRetenir: ReadonlySet<string> } {
  const etat = o.partie.etat();
  const projection = projeter(etat, 0, o.lignes, PROJECTION_SANS_BORNE);
  const champ = champDuClic(etat, projection);
  const designation = { projection, champ, occupants: occupantsEnVue(etat, projection) };
  const cibles = casesDesCiblesDe(etat, projection.combat);
  const atteignables = new Map((champ ? casesAtteignables(etat) : []).map((c) => [cleDeLaCase(c.case.x, c.case.y, c.case.z ?? 0), c]));
  const presences = new Map(projection.presences.map((p) => [cleDeLaCase(p.pos.x, p.pos.y, p.pos.z ?? 0), p.nom]));
  for (const el of plateau.querySelectorAll<SVGElement>('.case')) {
    const c = atteignables.get(el.dataset.cle!);
    const presence = presences.get(el.dataset.cle!);
    el.classList.toggle('jouable', !!c);
    el.classList.toggle('presence', presence !== undefined);
    if (c) Object.assign(el.dataset, { jeu: JSON.stringify({ type: champ, args: [c.case, null, { confirm: true }] }), bulle: motsDeLaCase(c) });
    else { delete el.dataset.jeu; delete el.dataset.bulle; }
    if (presence !== undefined) el.dataset.bulle = [presence, el.dataset.bulle].filter(Boolean).join(' · ');
  }
  const viseur = Object.keys(cibles).length > 0;
  for (const el of plateau.querySelectorAll<HTMLElement>('.pion')) {
    const vise = el.dataset.id! in cibles;
    const jeu = viseur && !vise && el.classList.contains('camp-heros') ? null : clicDuCombattant(designation, el.dataset.id!);
    el.classList.toggle('ciblable', vise);
    if (jeu) el.dataset.jeu = JSON.stringify(jeu);
    else delete el.dataset.jeu;
  }
  for (const el of chrome.querySelectorAll<HTMLElement>(RANGS_A_JOUER)) {
    const id = idDuRang(el);
    const jeu = id in cibles ? clicDuCombattant(designation, id) : null;
    if (jeu) el.dataset.jeu = JSON.stringify(jeu);
    else delete el.dataset.jeu;
  }
  const recit = recitDeLaFenetre(etat);
  const avis = refus ? avisDeLaScene(esc(refus)) : '';
  if (recit) {
    main.innerHTML = `${monterLeGabarit('recit', recit, dessins)}${avis && `<div class="scene-fixe">${avis}</div>`}`;
    return { jeteurs: [], aRetenir: new Set() };
  }
  const fenetre = fenetreADessiner(etat);
  const zones = zonesDeLEcran(etat, projection, fenetre, panneau, null, []);
  const sansChrome = { ...zones, 'combat.tour': [], 'combat.ordre': [], 'journal.titre': [], 'journal.lignes': [] };
  const scene = fenetre ? monterLeGabarit('fenetreDeCombat', { ...sansChrome, ...fenetreDuCombat(etat, projection, fenetre, zones, retenue) }, dessins) : monterLeGabarit('combat', sansChrome, dessins, { pressee, garniture: (garnie && garnitureDuRapide(etat, garnie)) || undefined });
  main.innerHTML = `<div class="scene-fixe">${scene}${avis}</div>`;
  return { jeteurs: zones['fenetre.corps'].flatMap((e) => e.type === 'jet' && e.combattant ? [e.combattant] : []), aRetenir: fenetre ? clesARetenir(zones) : new Set() };
}

/** Retire du plateau `plateau`, du `chrome` et de la zone `main` la main du joueur : aucun jeu sur le plateau ni dans l'ordre du tour, aucune cible marquée, aucune porte offerte, les
 *  zones vidées. */
export function retirerLaMain(plateau: HTMLElement, chrome: HTMLElement, main: HTMLElement): void {
  for (const el of [...plateau.querySelectorAll<HTMLElement | SVGElement>('[data-jeu]'), ...chrome.querySelectorAll<HTMLElement>(RANGS_A_JOUER)]) delete el.dataset.jeu;
  for (const el of plateau.querySelectorAll('.porte-du-tour')) el.remove();
  for (const el of plateau.querySelectorAll<HTMLElement | SVGElement>('.jouable, .ciblable')) {
    el.classList.remove('jouable', 'ciblable');
    delete el.dataset.bulle;
  }
  main.innerHTML = '';
}
