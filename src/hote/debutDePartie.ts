/**
 * LE DÉBUT D'UNE PARTIE DE CAMPAGNE (MyEdO/game#7827) : ce que la page dit du jeu avant tout héros, et les héros prêts à
 * jouer que le projet offre à qui n'en crée pas un. Un héros prêt est un brouillon de création levé dans la partie, aux
 * mêmes règles que celui que le joueur compose.
 */
import { brouillonDeLaPartie, humanizeRefus, withCareer, withSpecies, type CreatorDraft, type Partie } from '../noyau/index';

/** Un héros prêt : son nom, son Espèce et sa Carrière, et qui il est (`desc`). */
export interface HerosPret { readonly id: string; readonly nom: string; readonly sexe: 'M' | 'F'; readonly espece: string; readonly carriere: string; readonly desc: string }

/** Ce qu'annonce la page avant tout héros, et ses héros prêts. */
export interface DebutDePartie { readonly titre: string; readonly desc: string; readonly prets: readonly HerosPret[] }

/** Le brouillon du héros prêt `p`, levé dans la partie jusqu'à sa présentation, de graine `graine` et de rang `rang` ;
 *  lève le refus de la création. */
export function brouillonDuHerosPret(partie: Pick<Partie, 'leverLeBrouillon' | 'etat'>, p: HerosPret, graine: number, rang: number): CreatorDraft {
  const cat = partie.etat().catalogue;
  const depart = withCareer(withSpecies(brouillonDeLaPartie(graine, rang, cat), p.espece, cat), p.carriere);
  const leve = partie.leverLeBrouillon({ ...depart, label: p.nom, apparence: { ...depart.apparence, sex: p.sexe } }, 'presentation');
  if ('refus' in leve) throw new Error(humanizeRefus(leve.refus, cat));
  return leve;
}
