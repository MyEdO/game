/**
 * L'écran de la partie `etat` lu comme un hôte le reçoit (`zonesDeLEcran`), et ses éléments à toute profondeur, pour les
 * tests qui jugent ce qu'un siège voit (#5298).
 */
import { refaire } from './ecran/siege';
import { zonesDeLEcran } from './ecran/ensemble';
import { type ZonesDeLEcran } from './ecran/zones';
import { fenetreADessiner } from './gestes';
import { projeter } from './projection';
import type { Bouton, Choix, Element, Formulaire, PanneauDeLHote } from './elements';
import type { Jeu } from '../noyau/index';

/** Les zones de l'écran de `etat`, le panneau `panneau` ouvert, chaque borne de la projection large. */
export const zonesDeLEtat = (etat: Jeu, panneau: PanneauDeLHote = null): ZonesDeLEcran =>
  zonesDeLEcran(etat, projeter(etat, 0, 0, { autres: 99, offres: 99, cibles: 99, gestes: 99, entites: 99 }), fenetreADessiner(etat), panneau, null, []);

/** Chaque élément des zones `zones`, à toute profondeur (`refaire`). */
export function elementsDesZones<Z extends { [K in keyof Z]: Element[] }>(zones: Z): Element[] {
  const out: Element[] = [];
  Object.values<Element[]>(zones).forEach((els) => els.forEach((e) => refaire(e, (x) => {
    out.push(x);
    return x;
  })));
  return out;
}

/** Les boutons de l'écran de `etat` qui jouent le verbe `verbe`. */
export const boutonsDuVerbe = (etat: Jeu, verbe: string, panneau: PanneauDeLHote = null): Bouton[] =>
  elementsDesZones(zonesDeLEtat(etat, panneau)).filter((e): e is Bouton => e.type === 'bouton' && 'type' in e.jeu && e.jeu.type === verbe);

/** Le choix ou le formulaire d'id `id` de l'écran de `etat`. */
export const choixOuFormulaire = (etat: Jeu, id: string, panneau: PanneauDeLHote = null): Choix | Formulaire | undefined =>
  elementsDesZones(zonesDeLEtat(etat, panneau)).find((e): e is Choix | Formulaire => (e.type === 'choix' || e.type === 'liste' || e.type === 'formulaire') && e.id === id);

/** Le refus de chaque geste d'exploration de l'écran de `etat` (`exploration.gestes`) dont la suite joue le verbe `verbe`. */
export const refusDesGestesDExploration = (etat: Jeu, verbe: string): (string | null)[] =>
  zonesDeLEtat(etat)['exploration.gestes'].flatMap((b) => ('suite' in b.jeu && b.jeu.suite.some((a) => a.type === verbe) ? [b.refus] : []));
