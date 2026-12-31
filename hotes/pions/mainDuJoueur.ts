/**
 * LA MAIN DU JOUEUR DANS L'ÉCRAN DE COMBAT (#5209, #6036) : ce que le joueur peut jouer sur le dernier pas posé d'une rencontre
 * ouverte. Les cases atteignables et les combattants que le clic du champ désigne (`casesAtteignables`,
 * `clicDuCombattant`) portent leur `Jeu` ; dans la scène fixe, les zones du tour (`zonesDeLEcran`) que l'écran de combat ne montre pas
 * déjà (le chrome du combat, `poserLeChrome`), au socle du tour (`GABARITS.combat`), ou la fenêtre qui tient la main (`fenetreDuCombat`, `GABARITS.fenetreDeCombat`), ou, la fenêtre de fin du combat ouverte, son récit au gabarit du
 * kit (`recitDeLaFenetre`, `GABARITS.recit`) ; et le refus du dernier geste, ou ce que la carte attend du joueur (`consigneDeLaCarte`). L'écran de combat la pose quand sa
 * file est rattrapée et la retire tant qu'un pas reste à poser (`hotes/pions/ecranDeCombat.ts`). Aucune règle n'y entre.
 */
import { garnitureDuRapide } from '../../src/hote/ecran/tour';
import { zonesDeLEcran } from '../../src/hote/ecran/ensemble';
import type { Bouton, Jeu, PanneauDeLHote } from '../../src/hote/elements';
import { fenetreADessiner } from '../../src/hote/gestes';
import { clesARetenir, fenetreDuCombat, fenetreSansLecture, seJoueAuTerrain } from '../../src/hote/fenetreDeCombat';
import { ficheEnScene } from '../../src/hote/ficheEnScene';
import { recitDeLaFenetre, recitEnScene } from '../../src/hote/recit';
import type { PartieDeLHote } from '../../src/hote/jouerLeJeu';
import {
  casesAtteignables,
  casesDesCiblesDe,
  champDuClic,
  clicDuCombattant,
  consigneDeLaCarte,
  consigneDuGesteArme,
  motsDeLaCase,
  motsDuCombattant,
  occupantsEnVue,
  projeter,
  zoneSurLaCase,
} from '../../src/hote/projection';
import { cleDeLaCase } from '../../src/hote/figurinesEnVue';
import { PROJECTION_SANS_BORNE } from '../../src/hote/formesDeLaProjection';
import { tourDeScene } from '../kit/combatDeScene';
import { avisDeLaScene } from '../kit/ecran';
import type { DessinsDeLHote } from '../kit/elements';
import type { VueDeLaFiche } from '../kit/ficheDeScene';
import { monterLeGabarit } from '../kit/gabarits';
import { esc } from '../kit/kit';
import { poserLEcran } from '../kit/pose';

/** Les rangs de l'ordre du tour qui jouent encore ce round (`combat.ordre`). */
export const RANGS_A_JOUER = '[data-entite][data-id^="ordre/"]';
/** Le combattant du rang `el` (`RANGS_A_JOUER`). */
export const idDuRang = (el: HTMLElement): string => el.dataset.id!.slice('ordre/'.length);

/** Ce que l'écran de combat tient de la fiche ouverte : son onglet, et le geste à choix que le joueur y a déroulé. */
export type PageDeLaFiche = Pick<VueDeLaFiche, 'onglet' | 'deroule'>;
export const FICHE_NEUVE: PageDeLaFiche = { onglet: 'progression', deroule: '' };

/** La page `page` de la fiche ouverte après un clic sur `cible` : un onglet, ou un geste à choix ; `null` hors de là. */
export function pageAuClic(cible: Element, page: PageDeLaFiche): PageDeLaFiche | null {
  const onglet = cible.closest<HTMLElement>('[data-onglet-de-fiche]')?.dataset.ongletDeFiche;
  if (onglet) return { onglet: onglet as PageDeLaFiche['onglet'], deroule: '' };
  const deroule = cible.closest<HTMLElement>('.gs-fiche [data-a="presse"]')?.dataset.id;
  return deroule ? { ...page, deroule: page.deroule === deroule ? '' : deroule } : null;
}

/** Le combattant dont un clic droit sur `cible` ouvre la fiche : celui du rang, ou du pion. */
export function porteurDuClicDroit(cible: Element): string | undefined {
  const rang = cible.closest<HTMLElement>(RANGS_A_JOUER);
  return rang ? idDuRang(rang) : cible.closest<HTMLElement>('.pion')?.dataset.id;
}

/** Pose sur le plateau `plateau`, dans le `chrome` et dans la zone `main` de l'écran de combat la main du joueur sur la rencontre ouverte de `o`, sous le panneau `panneau` :
 *  chaque case atteignable (`jouable`) et chaque combattant désigné portant son jeu (`data-jeu`), la case ce qu'il en coûte d'y aller, les cibles marquées (`ciblable`),
 *  au plateau comme à leur rang de l'ordre du tour, qui en scène ouvre sinon la fiche du combattant (#2206), montrée à sa `page` ; un héros qui n'est pas une cible laisse armée l'action qui en vise d'autres ;
 *  dans `.main` le récit de la fenêtre de fin du combat qui tient la main (`recitDeLaFenetre`, en scène `recitEnScene`), en scène la fenêtre à la pièce de `fenetreDeScene` et le tour à `tourDeScene`, monté au gabarit du kit, ou
 *  sinon les zones de la main, dessinés par `dessins`, `refus` dit au-dessus, la valeur de clé `retenue` armée, l'onglet ou la liste que `pressee` nomme ouvert dans la barre (`tourDeCombat`), l'emplacement rapide `garnie` ouvert sur ce qu'on y range (`garnitureDuRapide`), les gestes `aLaFin` à la suite de celui du récit. Rend les
 *  identifiants visibles des participants au jet et les clés des valeurs à retenir avant de les jouer (`clesARetenir`). */
export function poserLaMain(plateau: HTMLElement, chrome: HTMLElement, main: HTMLElement, o: PartieDeLHote, panneau: PanneauDeLHote, refus: string | null, dessins: DessinsDeLHote, retenue: string | null, pressee?: string, garnie?: string | null, page: PageDeLaFiche = FICHE_NEUVE, aLaFin: readonly Bouton[] = []): { jeteurs: string[]; aRetenir: ReadonlySet<string> } {
  const etat = o.partie.etat();
  montrerLaZone(plateau, etat, null);
  retirerLesOffres(plateau);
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
    if (c) Object.assign(el.dataset, { jeu: JSON.stringify({ type: champ, args: [c.case, null, { confirm: true }] }), bulle: motsDeLaCase(etat, c) });
    else { delete el.dataset.jeu; delete el.dataset.bulle; }
    if (presence !== undefined) el.dataset.bulle = [presence, el.dataset.bulle].filter(Boolean).join(' · ');
  }
  const viseur = Object.keys(cibles).length > 0;
  for (const el of plateau.querySelectorAll<HTMLElement>('.pion')) {
    const vise = el.dataset.id! in cibles;
    const jeu = viseur && !vise && el.classList.contains('camp-groupe') ? null : clicDuCombattant(designation, el.dataset.id!);
    el.classList.toggle('ciblable', vise);
    el.dataset.bulle = motsDuCombattant(etat, el.dataset.id!, vise) ?? el.dataset.bulle;
    if (jeu) el.dataset.jeu = JSON.stringify(jeu);
    else delete el.dataset.jeu;
  }
  const enScene = !!main.closest('.en-scene');
  for (const el of chrome.querySelectorAll<HTMLElement>(RANGS_A_JOUER)) {
    const id = idDuRang(el);
    const jeu: Jeu | null = id in cibles ? clicDuCombattant(designation, id) : enScene ? { fiche: { porteur: id } } : null;
    if (jeu) el.dataset.jeu = JSON.stringify(jeu);
    else delete el.dataset.jeu;
  }
  main.classList.remove('grande-scene');
  const enImages = enScene ? recitEnScene(etat) : null;
  if (enImages) {
    poserLEcran(main, monterLeGabarit('recitDeScene', { recit: { ...enImages, geste: [...enImages.geste, ...aLaFin] }, refus }, dessins));
    return { jeteurs: [], aRetenir: new Set() };
  }
  const recit = recitDeLaFenetre(etat);
  if (recit) {
    main.innerHTML = `${monterLeGabarit('recit', { ...recit, 'recit.geste': [...recit['recit.geste'], ...aLaFin] }, dessins)}${refus ? `<div class="scene-fixe">${avisDeLaScene(esc(refus))}</div>` : ''}`;
    return { jeteurs: [], aRetenir: new Set() };
  }
  const fenetre = fenetreADessiner(etat);
  const zones = zonesDeLEcran(etat, projection, fenetre, panneau, null, []);
  const sansChrome = { ...zones, 'combat.tour': [], 'combat.ordre': [], 'journal.titre': [], 'journal.lignes': [] };
  const jeteurs = zones['fenetre.corps'].flatMap((e) => (e.type === 'jet' && e.combattant ? [e.combattant] : []));
  if (enScene && fenetre) {
    poserLEcran(main, monterLeGabarit('fenetreDeScene', { zones: fenetreDuCombat(etat, projection, fenetre, zones), rencontre: null, refus, passe: fenetreSansLecture(etat), sansAttendre: true, enBandeau: seJoueAuTerrain(etat, zones) }, dessins));
    return { jeteurs, aRetenir: new Set() };
  }
  const lue = enScene && panneau && 'fiche' in panneau ? panneau.fiche : null, scene = lue && ficheEnScene(etat, lue);
  if (lue && scene) {
    main.classList.add('grande-scene');
    poserLEcran(main, monterLeGabarit('ficheDeScene', { zones, scene, ...page, objet: lue.objet, pressee: lue.objet !== undefined, refus }, dessins));
    return { jeteurs, aRetenir: new Set() };
  }
  const offertes = [...zones['combat.rapides'], ...zones['combat.offres'].flatMap((c) => c.valeurs)];
  const consigne = fenetre ? null : consigneDeLaCarte(etat) ?? consigneDuGesteArme(etat, offertes.find((e): e is Bouton => e.type === 'bouton' && e.presse), viseur);
  const garniture = (garnie && garnitureDuRapide(etat, garnie)) || undefined;
  if (enScene) {
    main.innerHTML = tourDeScene(sansChrome, dessins, { pressee, garniture, refus, consigne });
    return { jeteurs, aRetenir: new Set() };
  }
  const fixe = fenetre ? monterLeGabarit('fenetreDeCombat', { ...sansChrome, ...fenetreDuCombat(etat, projection, fenetre, zones, retenue) }, dessins) : monterLeGabarit('combat', sansChrome, dessins, { pressee, garniture });
  main.innerHTML = `<div class="scene-fixe">${fixe}${refus ? avisDeLaScene(esc(refus)) : consigne ? avisDeLaScene(esc(consigne), { consigne: true }) : ''}</div>`;
  return { jeteurs, aRetenir: fenetre ? clesARetenir(zones) : new Set() };
}

/** Montre sur le plateau `plateau` ce que couvrirait la zone en pose déposée sur la case ou le combattant `survole`
 *  (`zoneSurLaCase`) ; `null` l'efface. */
export function montrerLaZone(plateau: HTMLElement, etat: Parameters<typeof zoneSurLaCase>[0], survole: HTMLElement | SVGElement | null): void {
  plateau.querySelector('.plateau-sol > .zone-visee')?.remove();
  const zone = survole?.dataset.jeu ? zoneSurLaCase(etat, JSON.parse(survole.dataset.jeu).args[0]) : null;
  if (!zone) return;
  const dessin = document.createElementNS('http://www.w3.org/2000/svg', 'g'), cles = new Set(zone.cles);
  dessin.setAttribute('class', `zone-visee${zone.valide ? '' : ' invalide'}`);
  for (const el of plateau.querySelectorAll('.plateau-sol path.case')) {
    if (!cles.has((el as SVGPathElement).dataset.cle!)) continue;
    const part = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    for (const nom of ['d', 'transform']) if (el.hasAttribute(nom)) part.setAttribute(nom, el.getAttribute(nom)!);
    dessin.append(part);
  }
  plateau.querySelector('.plateau-sol')!.append(dessin);
}

/** Retire du plateau `plateau` les portes et les offres de ses entités que l'écran de combat y a posées. */
const retirerLesOffres = (plateau: HTMLElement): void => plateau.querySelectorAll('.porte-du-tour, .pastilles-entite').forEach((el) => el.remove());

/** Retire du plateau `plateau`, du `chrome` et de la zone `main` la main du joueur : aucun jeu sur le plateau ni dans l'ordre du tour, aucune cible marquée, aucune porte ni offre d'une entité, aucune zone montrée, les
 *  zones vidées. */
export function retirerLaMain(plateau: HTMLElement, chrome: HTMLElement, main: HTMLElement): void {
  for (const el of [...plateau.querySelectorAll<HTMLElement | SVGElement>('[data-jeu]'), ...chrome.querySelectorAll<HTMLElement>(RANGS_A_JOUER)]) delete el.dataset.jeu;
  retirerLesOffres(plateau);
  for (const el of plateau.querySelectorAll('.plateau-sol > .zone-visee, .mots-de-la-visee.de-la-case')) el.remove();
  for (const el of plateau.querySelectorAll<HTMLElement | SVGElement>('.jouable, .ciblable, .a-placer, .touchee')) {
    el.classList.remove('jouable', 'ciblable', 'a-placer', 'en-main', 'touchee');
    delete el.dataset.bulle;
  }
  main.innerHTML = '';
}
