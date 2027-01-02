/**
 * LES LIEUTENANTS D'UNE BANDE (`ReglageDuTour.lieutenants`, MyEdO/game#7875) : ceux des siens que le chef d'une bande nomme, et qui ne sont
 * plus ses Hommes de main (`Combatant.patron`) : PX entiers, et le premier nommé lui succède (`patronsTombes`, `noyau/transitionDuJeu.ts`).
 * L'ordinateur range ses bandes au plus expérimenté. LDB 75 l.11 ; CRB 101 l.17
 */
import { catalogueDu } from '../engine/catalogueDu';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { regle } from '../data/schemas/catalogue/catalogue';
import type { Combatant, ItemInstance } from '../engine/types';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { francTireur } from '../engine/gages';
import { groupesDe, groupMatch } from '../engine/groups';
import { BANDAGES, estUnAnimal } from '../engine/healing';
import { ficheDObjetPorte } from '../engine/items/naissance';
import { isRation } from '../engine/items/inventaire';
import { nomDe } from '../engine/nom';
import { isMindless, isStupid } from '../engine/traits/dispatch';
import { dataLabel } from '../data/schemas/dataLabel';
import { planDesigne } from '../data/schemas/catalogue/libelles';
import {
  avecLaCompagnie,
  compagnieDeLaPlace,
  compagnieParId,
  effectifDeLaCompagnie,
  estDUnJoueur,
  placeDuHeros,
  type EtatDesCompagnies,
  type EtatDesCompagniesEtPlaces,
} from './compagnies';
import type { IdDeCompagnie } from './designations';
import type { Compagnie, Jeu } from './etat';
import type { Get, Set as SetFn } from './flowTypes';
import { planDe } from './monde/planDuNiveau';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { piloteIAAgit } from './netOwnership';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';

type EnJeu = Jeu & Partial<CatalogueDeLaPartie>;

/** Les lieutenants vivants de la compagnie `id`, dans l'ordre où elle les a nommés ; lié à un patron, un nommé n'en est plus un. PUR. */
export function lieutenantsDe(s: EtatDesCompagnies, id: IdDeCompagnie): Combatant[] {
  const membres = effectifDeLaCompagnie(s, id);
  return (compagnieParId(s, id)?.lieutenants ?? []).flatMap((l) => membres.find((h) => h.id === l && !h.dead && h.patron === undefined) ?? []);
}

/** Celui qui mène parmi les membres `membres`, dont les lieutenants sont `lieutenants` : le premier vivant sans patron qui n'en est pas un,
 *  sinon le premier d'eux nommé ; `undefined` : aucun. PUR. */
export function meneurParmi(membres: readonly Combatant[], lieutenants: readonly string[] = []): Combatant | undefined {
  const libres = membres.filter((h) => !h.dead && h.patron === undefined);
  return libres.find((h) => !lieutenants.includes(h.id)) ?? lieutenants.flatMap((l) => libres.find((h) => h.id === l) ?? [])[0];
}

/** Le chef de la compagnie `id` (`meneurParmi`). PUR. */
export const chefDeBande = (s: EtatDesCompagnies, id: IdDeCompagnie): Combatant | undefined => meneurParmi(effectifDeLaCompagnie(s, id), compagnieParId(s, id)?.lieutenants);

/** Le Destin que le jeu garde à `id`, chef ou lieutenant d'une bande de joueur (`ReglageDesLieutenants.destin`) : il l'écarte de la mort, et aucun jet ne
 *  s'achète avec lui ; 0 à tout autre. PUR. MyEdO/game#5215 */
export function destinGarde(s: EtatDesCompagnies & Partial<Pick<Jeu, 'reglageDuTour'>>, id: string): number {
  const garde = s.reglageDuTour?.lieutenants?.destin;
  return garde && s.compagnies.some((c) => estDUnJoueur(c) && (chefDeBande(s, c.id)?.id === id || lieutenantsDe(s, c.id).some((h) => h.id === id))) ? garde : 0;
}

export type RangDuMembre = 'chef' | 'lieutenant';

/** Le rang de chaque membre de la compagnie `id`, `undefined` sans rang ; aucun sans `ReglageDuTour.lieutenants`. PUR. */
export function rangsDeLaBande(s: EtatDesCompagnies & Partial<Pick<Jeu, 'reglageDuTour'>>, id: IdDeCompagnie): (membre: string) => RangDuMembre | undefined {
  if (!s.reglageDuTour?.lieutenants) return () => undefined;
  const chef = chefDeBande(s, id)?.id;
  const lieutenants = new Set(lieutenantsDe(s, id).map((h) => h.id));
  return (membre) => (membre === chef ? 'chef' : lieutenants.has(membre) ? 'lieutenant' : undefined);
}

/** `h` est-il sans raison : un animal (`estUnAnimal`), une créature du Groupe `sans-raison`, ou un porteur du Trait Fabriqué. PUR.
 *  LDB 09 l.533 ; LDB 85 l.59, l.142 */
export const sansRaison = (h: Combatant, cat: Catalogue): boolean =>
  estUnAnimal(h, cat) || groupMatch('sans-raison', groupesDe(h, cat), cat) || isMindless(h, cat);

/** `h` ne commande personne : un franc-tireur, qui est sans raison (`sansRaison`), ou un porteur du Trait Stupide. LDB 85 l.335 */
export const sansCommandement = (h: Combatant, cat: Catalogue): boolean =>
  francTireur(h, cat) !== undefined || sansRaison(h, cat) || isStupid(h, cat);

/** Ce qu'il faut de la partie pour savoir qui y a un rang et qui y tient sa bourse (`estHommeDeMain`, `tientSaBourse`). */
export type EtatDesRangs = EtatDesCompagniesEtPlaces & Partial<Pick<Jeu, 'reglageDuTour'>> & Partial<CatalogueDeLaPartie>;

/** Le membre `h` est-il à la solde de sa bande, sous la règle `solde-des-hommes-de-main` : vivant, à gages (`Combatant.gages`), non détaché d'une
 *  autre compagnie. PUR. CRB 101 l.17, l.22 ; MyEdO/game#7875 */
export const estALaSolde = (s: EtatDesRangs, h: Combatant): boolean =>
  !h.dead && h.gages !== undefined && h.gages.detacheDe === undefined && regle('solde-des-hommes-de-main', catalogueDu(s));

/** Le membre `h` tient-il sa propre bourse : à la solde de sa bande (`estALaSolde`) et capable de commander (`sansCommandement`), quel que soit son
 *  rang. PUR. MyEdO/game#7875 */
export const tientSaBourse = (s: EtatDesRangs, h: Combatant): boolean => estALaSolde(s, h) && !sansCommandement(h, catalogueDu(s));

/** Le membre `h` tient-il sa bourse (`tientSaBourse`) sans rang dans sa bande (`rangsDeLaBande`) : ce qu'il porte est alors à lui.
 *  PUR. CRB 101 l.17 ; MyEdO/game#7875 */
export function estHommeDeMain(s: EtatDesRangs, h: Combatant): boolean {
  const place = tientSaBourse(s, h) ? placeDuHeros(s, h.id) : undefined;
  return !!place && rangsDeLaBande(s, compagnieDeLaPlace(s, place))(h.id) === undefined;
}

/** L'homme de main `h` (`estHommeDeMain`) s'équipe-t-il seul : sa carrière a un plan (`planDe`), que suivent ses achats
 *  (`sEquiperDeSaBourse`). PUR. MyEdO/game#7875 */
export const sEquipeSeul = (s: EtatDesRangs, h: Combatant): boolean => estHommeDeMain(s, h) && planDe(h, catalogueDu(s)) !== undefined;

/** Ceux de `bande` qui portent le pot, hors les francs-tireurs (`francTireur`) tant qu'un autre vit : qui n'y tient pas sa bourse (`tientSaBourse`) ; sans aucun d'eux qui vive et commande, aussi les
 *  gradés (`estHommeDeMain`), à défaut tous. PUR. MyEdO/game#7875 ; MyEdO/game#5215 */
export function porteursDuPot(s: EtatDesRangs, bande: readonly Combatant[]): Combatant[] {
  const cat = catalogueDu(s), autres = bande.filter((h) => !francTireur(h, cat)), membres = autres.some((h) => !h.dead) ? autres : bande;
  const aGages = membres.filter((h) => tientSaBourse(s, h));
  if (!aGages.length || membres.some((h) => !h.dead && !aGages.includes(h) && !sansCommandement(h, cat))) return membres.filter((h) => !aGages.includes(h));
  const grades = aGages.filter((h) => !estHommeDeMain(s, h));
  const relais = grades.length ? grades : aGages;
  return membres.filter((h) => !aGages.includes(h) || relais.includes(h));
}

/** Ce qu'un verdict de remise lit d'un lot : la sorte de chaque objet, qui l'a lâché, et si la réserve de la bande l'a payé (`duCoffre`). */
export type LotAPrendre = readonly (Pick<ItemInstance, 'kind'> & Partial<Pick<ItemInstance, 'lachePar'>> & { readonly duCoffre?: true })[];

const EQUIPEMENT: ReadonlySet<ItemInstance['kind']> = new Set(['melee', 'distance', 'armor', 'ammo']);

/** Ce qui empêche de remettre le lot `lot` à `h`, ou de le lui faire porter : l'arme, l'armure et les munitions de qui s'équipe
 *  seul (`sEquipeSeul`), sans `lot` sa panoplie, hors d'un geste du pilote (`piloteIAAgit`) et de ce qu'il a lui-même lâché
 *  (`ItemInstance.lachePar`) ou que la réserve de la bande lui paie ; `null` : rien. PUR. MyEdO/game#7875 ; MyEdO/game#5215 */
export const refusDEquiperLHomme = (s: EtatDesRangs, h: Combatant, lot?: LotAPrendre): RaisonDuRefus | null =>
  ((!lot || lot.some((i) => EQUIPEMENT.has(i.kind) && !i.duCoffre && i.lachePar !== h.id)) && !piloteIAAgit(h.id) && sEquipeSeul(s, h) ? { motif: 'hommeDeMainSEquipe', qui: nomDe(h) } : null);

/** Ce qui empêche de destiner une ligne de butin à `h` : un homme de main (`estHommeDeMain`) n'en reçoit aucune, hors d'un geste du
 *  pilote (`piloteIAAgit`) ; `null` : rien. PUR. MyEdO/game#7875 */
export const refusDeLuiDestinerLeButin = (s: EtatDesRangs, h: Combatant): RaisonDuRefus | null =>
  (!piloteIAAgit(h.id) && estHommeDeMain(s, h) ? { motif: 'hommeDeMainSEquipe', qui: nomDe(h) } : null);

/** Ceux de `membres` qui reçoivent un butin : les vivants sans les hommes de main (`estHommeDeMain`), sans aucun d'eux qui commande
 *  (`sansCommandement`), les porteurs du pot (`porteursDuPot`) de `bande`. PUR. MyEdO/game#7875 */
export function receveursDuButin(s: EtatDesRangs, membres: readonly Combatant[], bande: readonly Combatant[]): Combatant[] {
  const cat = catalogueDu(s);
  const grades = membres.filter((h) => !h.dead && !estHommeDeMain(s, h) && !sansCommandement(h, cat));
  return grades.length ? grades : porteursDuPot(s, bande).filter((h) => !h.dead);
}

/** Le premier de `membres` à qui se remet le lot `lot` (`refusDEquiperLHomme`), à défaut le premier. PUR. MyEdO/game#7875 */
export const receveurDuLot = (s: EtatDesRangs, membres: readonly Combatant[], lot: LotAPrendre): Combatant | undefined =>
  membres.find((h) => !refusDEquiperLHomme(s, h, lot)) ?? membres[0];

type EtatDesBiens = EtatDesRangs & Partial<Pick<Jeu, 'campaignNarratif'>>;

/** L'objet `i` est-il le bien de `h` : ce que porte un homme de main (`estHommeDeMain`), hors des prises à revendre (`valeurDeRevente`), des objets à
 *  grief, des Rations et des Bandages. PUR. CRB 101 l.17 ; MyEdO/game#7875 */
export const estLeBienDeLHomme = (s: EtatDesBiens, h: Combatant, i: ItemInstance): boolean =>
  !i.grief && !isRation(i, catalogueDu(s)) && i.trappingId !== BANDAGES && !ficheDObjetPorte(i, objetDuNarratif(s.campaignNarratif ?? null, catalogueDu(s)))?.valeurDeRevente && estHommeDeMain(s, h);

/** Ce qui empêche de prendre le lot `lot` à `h`, ou de le faire travailler à ses frais : un bien de l'homme (`estLeBienDeLHomme`), hors d'un geste du
 *  pilote (`piloteIAAgit`) ; `null` : rien. PUR. MyEdO/game#7875 */
export function refusDePrendreALHomme(s: EtatDesBiens, h: Combatant, lot: readonly ItemInstance[]): RaisonDuRefus | null {
  const aLui = piloteIAAgit(h.id) ? undefined : lot.find((i) => estLeBienDeLHomme(s, h, i));
  return aLui ? { motif: 'bienDeLHomme', qui: nomDe(h), objet: dataLabel(aLui.label) } : null;
}

/** Les règles des lieutenants d'un jeu (`reglageDesLieutenantsSchema`). */
type ReglageDesLieutenants = NonNullable<NonNullable<Jeu['reglageDuTour']>['lieutenants']>;

/** `h` n'a jamais de rang : il ne commande personne (`sansCommandement`), ou son plan le lui interdit (`commandement`, `plans-de-carriere.json`).
 *  PUR. MyEdO/game#5215 */
export const horsDesRangs = (h: Combatant, cat: Catalogue): boolean => sansCommandement(h, cat) || planDesigne(h, cat)?.commandement === 'jamais';

/** `h` peut-il commander sous la règle `regle` : pas hors des rangs (`horsDesRangs`), au niveau de carrière qu'elle demande, ou sous un plan
 *  qui l'en dispense (`commandement`). PUR. MyEdO/game#5215 */
export const peutCommander = (h: Combatant, regle: ReglageDesLieutenants, cat: Catalogue): boolean =>
  !horsDesRangs(h, cat) && ((h.careerLevel ?? 1) >= regle.niveau || planDesigne(h, cat)?.commandement === 'engagement');

/** Écrit les lieutenants `lieutenants` de la compagnie `id`, dans l'ordre où elle les a nommés. */
export const ecrireLesLieutenants = (set: SetFn, id: IdDeCompagnie, lieutenants: readonly string[]): void => set((s: Jeu) => ({
  compagnies: avecLaCompagnie(s.compagnies, id, ({ lieutenants: _avant, ...c }) => (lieutenants.length ? { ...c, lieutenants } : c)),
}));

/** `h`, qui s'engage ou vient de s'engager dans la bande de joueur `id`, en devient-il lieutenant : sous un chef, tant
 *  qu'une place y est libre (`ReglageDesLieutenants.max`), s'il peut commander (`peutCommander`). PUR. MyEdO/game#7875 */
export function arriveLieutenant(s: EnJeu, id: IdDeCompagnie, h: Combatant): boolean {
  const c = compagnieParId(s, id), regle = s.reglageDuTour?.lieutenants, chef = chefDeBande(s, id);
  return !!regle && !!c && !c.pilotage && !c.candidats && !!chef && chef.id !== h.id && peutCommander(h, regle, catalogueDu(s))
    && lieutenantsDe(s, id).length < regle.max;
}

/** Un engagé prend sa place de lieutenant (`arriveLieutenant`). MyEdO/game#7875 */
export function nommerALEngagement(get: Get, set: SetFn, heros: string): void {
  const s: EnJeu = get();
  const place = placeDuHeros(s, heros);
  if (!place) return;
  const id = compagnieDeLaPlace(s, place);
  if (arriveLieutenant(s, id, place.heros)) ecrireLesLieutenants(set, id, [...lieutenantsDe(s, id).map((h) => h.id), heros]);
}

/** Le chef d'une bande que mène l'ordinateur et ses lieutenants, les plus expérimentés (`Combatant.xpGagnes`), à rang égal le premier engagé. PUR. */
function rangsDeLIA(s: EnJeu, c: Compagnie, regle: ReglageDesLieutenants): { chef: Combatant; lieutenants: string[] } | undefined {
  const cat = catalogueDu(s);
  const vivants = c.reserve.map((m) => m.heros).filter((h) => !h.dead);
  const chef = meneurParmi(vivants, c.lieutenants) ?? vivants.find((h) => !horsDesRangs(h, cat)) ?? vivants[0];
  if (!chef) return undefined;
  const autres = vivants.filter((h) => h.id !== chef.id && peutCommander(h, regle, cat));
  return { chef, lieutenants: [...autres].sort((a, b) => (b.xpGagnes ?? 0) - (a.xpGagnes ?? 0)).slice(0, regle.max).map((h) => h.id) };
}

/** Chaque bande que mène l'ordinateur range les siens (`rangsDeLIA`), ses autres membres Hommes de main de son chef. MyEdO/game#7875 */
export function rangerLesBandes(get: Get, set: SetFn): void {
  const regle = get().reglageDuTour?.lieutenants;
  if (!regle) return;
  set((s: Jeu) => ({
    compagnies: s.compagnies.map((c) => {
      const rangs = c.pilotage && !c.garde && !c.candidats ? rangsDeLIA(s, c, regle) : undefined;
      if (!rangs) return c;
      const { chef, lieutenants } = rangs;
      const libres = new Set([chef.id, ...lieutenants]);
      return {
        ...c, lieutenants,
        reserve: c.reserve.map((m) => {
          const { patron: _ancien, ...h } = m.heros;
          return { ...m, heros: libres.has(h.id) || h.dead ? h : { ...h, patron: chef.id } };
        }),
      };
    }),
  }));
}
