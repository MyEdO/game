/**
 * LES RUMEURS (MyEdO/game#7128) : ce qu'une compagnie a entendu dire du monde (`EtatDeJeu.rumeurs`), chaque rumeur chez son
 * porteur, datée : un prix (`RumeurDePrix`), un site à fouiller, celui qui détient un objet à grief. Ce module en est la
 * seule lecture : celles qui ont encore cours, les lieux qu'elles font connaître, celles qu'une neuve remplace. Leur
 * naissance : `rumeursFlow.ts` ; leur passage : `passageDesRumeurs.ts`. Lustria 84 l.9-11 ; EDOC 08 l.149-151
 */
import { dayIndex } from '../engine/clock';
import { catalogueDu } from '../engine/catalogueDu';
import type { Designe } from '../engine/journal';
import type { RumeurDePrix } from '../engine/landCargo';
import { regleActive } from '../data/schemas/catalogue/catalogue';
import type { IdDeLieu } from '../lib/idDeLieu';
import { compagnieParId } from './compagnies';
import type { IdDeCompagnie } from './designations';
import type { Jeu, EtatObserve } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';

/** Ce que portent les rumeurs qui voyagent : la compagnie qui l'a entendue, le lieu où la rumeur est née (absent : en
 *  chemin) et le jour de campagne (`dayIndex`) de ce qu'elle rapporte, que son passage ne change pas. */
interface Voyageuse { porteur: IdDeCompagnie; neeA?: IdDeLieu; jour: number }

/** On dit qu'un site attend au lieu `lieu`. `fausse` : il n'y reste rien. `vue` : son porteur s'y est tenu, elle ne vieillit
 *  plus. Lustria 84 l.9-11 */
export interface RumeurDeSite extends Voyageuse { genre: 'site'; lieu: IdDeLieu; fausse?: true; vue?: true }

/** On dit que la compagnie `compagnie` détient l'objet à grief `objet`, au lieu `lieu` ; vrai ou non, `griefsDuMonde` le sait. */
export interface RumeurDeDetenteur extends Voyageuse { genre: 'detenteur'; objet: Designe; compagnie: Designe; lieu: IdDeLieu }

/** On dit que `hommes` hommes en armes gardent le lieu `lieu`, au jour `jour`. `vue` : son porteur les a comptés. MyEdO/game#7710 */
export interface RumeurDeGarnison extends Voyageuse { genre: 'garnison'; lieu: IdDeLieu; hommes: number; vue?: true }

/** Une rumeur qui passe d'une compagnie à une autre ; celle de prix ne le fait pas. MSRC 13 l.180 */
export type RumeurQuiVoyage = RumeurDeSite | RumeurDeDetenteur | RumeurDeGarnison;
export type Rumeur = RumeurDePrix | RumeurQuiVoyage;

export type EtatDesRumeurs = Pick<Jeu, 'rumeurs' | 'gameTime' | 'compagnies' | 'compagnieDuGroupe'> & Partial<Pick<EtatObserve, 'travelPlan' | 'tourDeCampagne' | 'worldMap'>> & Partial<CatalogueDeLaPartie>;

/** La règle optionnelle qui dit combien de jours une rumeur de chaque genre a cours. Valeurs maison MyEdO/game#7128 ; MyEdO/game#7710 */
const DUREES = { site: 'rumeur-de-site-duree', detenteur: 'rumeur-de-detenteur-duree', garnison: 'rumeur-de-garnison-duree' } as const satisfies Record<RumeurQuiVoyage['genre'], string>;

/** La compagnie `id` se tient-elle au lieu `lieu`, ou y va-t-elle : en trajet, ou en expédition. PUR. */
function yVa(s: EtatDesRumeurs, id: IdDeCompagnie, lieu: IdDeLieu): boolean {
  const c = compagnieParId(s, id);
  return [c?.position?.lieu, c?.pilotage?.expedition?.site, s.tourDeCampagne?.trajets[id]?.vers.lieu, id === s.compagnieDuGroupe ? s.travelPlan?.toPlaceId : undefined].includes(lieu);
}

/** La rumeur `r` a-t-elle encore cours : de prix, toujours (MSRC 13 l.180) ; de site, vue de son porteur ou tant qu'il y va
 *  (`yVa`) ; toute autre, avant la fin de sa durée (`DUREES`), sans fin règle éteinte. PUR. */
export function aCours(s: EtatDesRumeurs, r: Rumeur): boolean {
  if (r.genre === 'prix' || (r.genre === 'site' && (r.vue || yVa(s, r.porteur, r.lieu)))) return true;
  const duree = regleActive(DUREES[r.genre], catalogueDu(s));
  return duree === undefined || dayIndex(s.gameTime) < r.jour + duree;
}

/** Les deux rumeurs parlent-elles du même sujet : le lieu d'un site ou d'une garnison, l'objet d'un détenteur. PUR. */
export const memeSujet = (a: RumeurQuiVoyage, b: Rumeur): boolean =>
  (a.genre === 'detenteur' ? b.genre === 'detenteur' && a.objet.id === b.objet.id : b.genre === a.genre && a.lieu === b.lieu);

/** L'id de la rumeur `r` chez son porteur : son genre et son sujet. PUR. */
export const cleDeLaRumeur = (r: RumeurQuiVoyage): string => `${r.genre}/${r.genre === 'detenteur' ? r.objet.id : r.lieu}`;

/** Les rumeurs de prix de l'état. PUR. */
export const rumeursDePrix = (s: Pick<Jeu, 'rumeurs'>): RumeurDePrix[] => s.rumeurs.filter((r): r is RumeurDePrix => r.genre === 'prix');

/** Les rumeurs qui ont cours (`aCours`) chez la compagnie `compagnie`. PUR. */
export const rumeursDe = (s: EtatDesRumeurs, compagnie: IdDeCompagnie): Rumeur[] => s.rumeurs.filter((r) => r.porteur === compagnie && aCours(s, r));

/** Les lieux que ses rumeurs de site font connaître à la compagnie `compagnie`, lus par son brouillard (`visiblePlaces`). PUR. */
export const lieuxDits = (s: EtatDesRumeurs, compagnie: IdDeCompagnie): IdDeLieu[] => rumeursDe(s, compagnie).flatMap((r) => (r.genre === 'site' ? [r.lieu] : []));

/** La rumeur de site qui court sur le lieu `lieu`, chez qui que ce soit ; `undefined` : aucune. Toutes celles d'un lieu ont la
 *  même vérité. PUR. */
export const rumeurSurLeSite = (s: EtatDesRumeurs, lieu: IdDeLieu): RumeurDeSite | undefined =>
  s.rumeurs.find((r): r is RumeurDeSite => r.genre === 'site' && r.lieu === lieu && aCours(s, r));

/** Les rumeurs de l'état et les rumeurs `neuves`, une par sujet, dont chacune remplace celle de son porteur sur le même sujet (`memeSujet`) ;
 *  celles qui n'ont plus cours (`aCours`) s'effacent. PUR. */
export function avecLesRumeurs(s: EtatDesRumeurs, neuves: readonly RumeurQuiVoyage[]): Rumeur[] {
  const cle = (r: RumeurQuiVoyage) => `${r.porteur}/${cleDeLaRumeur(r)}`;
  const remplacees = new Set(neuves.map(cle));
  return [...s.rumeurs.filter((r) => aCours(s, r) && (r.genre === 'prix' || !remplacees.has(cle(r)))), ...neuves];
}

/** Les rumeurs de l'état et la rumeur `neuve` (`avecLesRumeurs`). PUR. */
export const avecLaRumeur = (s: EtatDesRumeurs, neuve: RumeurQuiVoyage): Rumeur[] => avecLesRumeurs(s, [neuve]);

/** Les rumeurs de l'état quand la compagnie `compagnie` se tient au lieu `lieu` : un site qui se cache (`MapPlace.when`) lui
 *  reste connu, vu de ses yeux. PUR. EDOC 08 l.163 */
export function avecLeSiteVu(s: EtatDesRumeurs, compagnie: IdDeCompagnie, lieu: IdDeLieu): Rumeur[] {
  const place = s.worldMap?.places.find((p) => p.id === lieu);
  if (!place?.site || place.when === undefined) return s.rumeurs;
  const fausse = rumeurSurLeSite(s, lieu)?.fausse;
  return avecLaRumeur(s, { genre: 'site', porteur: compagnie, neeA: lieu, jour: dayIndex(s.gameTime), lieu, vue: true, ...(fausse ? { fausse } : {}) });
}
