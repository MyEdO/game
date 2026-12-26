/**
 * LES LIEUTENANTS D'UNE BANDE (`ReglageDuTour.lieutenants`, MyEdO/game#7875) : ceux des siens que le chef d'une bande nomme, et qui ne sont
 * plus ses Hommes de main (`Combatant.patron`) : PX entiers, et le premier nommé lui succède (`patronsTombes`, `noyau/transitionDuJeu.ts`).
 * L'ordinateur range ses bandes au plus expérimenté. LDB 75 l.11 ; CRB 101 l.17
 */
import { catalogueDu } from '../engine/catalogueDu';
import type { Combatant } from '../engine/types';
import { francTireur } from '../engine/gages';
import { avecLaCompagnie, compagnieDeLaPlace, compagnieParId, effectifDeLaCompagnie, membreParId, placeDuHeros, type EtatDesCompagnies } from './compagnies';
import type { IdDeCompagnie } from './designations';
import type { Compagnie, Jeu } from './etat';
import type { Get, Set as SetFn } from './flowTypes';
import { ecrireActeur } from './monde/combatants';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';

type EnJeu = Jeu & Partial<CatalogueDeLaPartie>;

/** Les règles des lieutenants d'un jeu : combien au plus, combien dès la fondation, et les batailles à avoir survécu pour l'être ensuite. */
export interface ReglageDesLieutenants { readonly max: number; readonly fondation: number; readonly batailles: number }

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

export type RangDuMembre = 'chef' | 'lieutenant';

/** Le rang de chaque membre de la compagnie `id`, `undefined` sans rang ; aucun sans `ReglageDuTour.lieutenants`. PUR. */
export function rangsDeLaBande(s: Jeu, id: IdDeCompagnie): (membre: string) => RangDuMembre | undefined {
  if (!s.reglageDuTour?.lieutenants) return () => undefined;
  const chef = chefDeBande(s, id)?.id;
  const lieutenants = new Set(lieutenantsDe(s, id).map((h) => h.id));
  return (membre) => (membre === chef ? 'chef' : lieutenants.has(membre) ? 'lieutenant' : undefined);
}

/** La partie en est-elle à la fondation des bandes : son premier tour. PUR. */
export const aLaFondation = (s: Jeu): boolean => (s.tourDeCampagne?.numero ?? 1) === 1;

/** Écrit les lieutenants `lieutenants` de la compagnie `id`, dans l'ordre où elle les a nommés. */
export const ecrireLesLieutenants = (set: SetFn, id: IdDeCompagnie, lieutenants: readonly string[]): void => set((s: Jeu) => ({
  compagnies: avecLaCompagnie(s.compagnies, id, ({ lieutenants: _avant, ...c }) => (lieutenants.length ? { ...c, lieutenants } : c)),
}));

/** Un des premiers engagés d'une bande de joueur à la fondation, après son chef, en devient lieutenant (`ReglageDesLieutenants.fondation`). MyEdO/game#7875 */
export function nommerALaFondation(get: Get, set: SetFn, heros: string): void {
  const s: EnJeu = get();
  const place = placeDuHeros(s, heros);
  const id = place && compagnieDeLaPlace(s, place);
  const c = id === undefined ? undefined : compagnieParId(s, id);
  const regle = s.reglageDuTour?.lieutenants;
  if (!regle || !c || c.pilotage || c.candidats || !aLaFondation(s) || francTireur(place!.heros, catalogueDu(s))) return;
  if (chefDeBande(s, c.id)?.id === heros || effectifDeLaCompagnie(s, c.id).length > regle.fondation + 1) return;
  ecrireLesLieutenants(set, c.id, [...lieutenantsDe(s, c.id).map((h) => h.id), heros]);
}

/** Le chef d'une bande que mène l'ordinateur et ses lieutenants, les plus expérimentés (`Combatant.xpGagnes`), à rang égal le premier engagé. PUR. */
function rangsDeLIA(s: EnJeu, c: Compagnie, max: number): { chef: Combatant; lieutenants: string[] } | undefined {
  const vivants = c.reserve.map((m) => m.heros).filter((h) => !h.dead);
  const chef = meneurParmi(vivants, c.lieutenants) ?? vivants[0];
  if (!chef) return undefined;
  const cat = catalogueDu(s);
  const autres = vivants.filter((h) => h.id !== chef.id && !francTireur(h, cat));
  return { chef, lieutenants: [...autres].sort((a, b) => (b.xpGagnes ?? 0) - (a.xpGagnes ?? 0)).slice(0, max).map((h) => h.id) };
}

/** Chaque bande que mène l'ordinateur range les siens (`rangsDeLIA`), ses autres membres Hommes de main de son chef. MyEdO/game#7875 */
export function rangerLesBandes(get: Get, set: SetFn): void {
  const regle = get().reglageDuTour?.lieutenants;
  if (!regle) return;
  set((s: Jeu) => ({
    compagnies: s.compagnies.map((c) => {
      const rangs = c.pilotage && !c.garde && !c.candidats ? rangsDeLIA(s, c, regle.max) : undefined;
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

/** Les membres `survivants` d'une rencontre en comptent une de plus (`Combatant.batailles`), sous `ReglageDuTour.lieutenants`. */
export function compterLaBataille(get: Get, set: SetFn, survivants: readonly string[]): void {
  if (!get().reglageDuTour?.lieutenants) return;
  const vivants = survivants.filter((id) => membreParId(get(), id)?.dead !== true);
  set((s: Jeu) => ecrireActeur(s, vivants, (h) => ({ ...h, batailles: (h.batailles ?? 0) + 1 })));
}
