/**
 * NOMMER ET RÉVOQUER UN LIEUTENANT (`noyau/lieutenants.ts`, MyEdO/game#7875) : les deux verbes du siège d'une bande, au camp, par la porte
 * du lien au patron (`affecterAuPatron`). LDB 75 l.11 ; CRB 101 l.17
 */
import { dataLabel } from '../data/schemas/dataLabel';
import { catalogueDu } from '../engine/catalogueDu';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { garanti } from '../lib/garanti';
import { compagnieDeLaPlace, placeDuHeros } from './compagnies';
import type { IdDeHerosPlace } from './designations';
import type { Jeu } from './etat';
import type { Get, Set as SetFn } from './flowTypes';
import { chefDeBande, ecrireLesLieutenants, horsDesRangs, lieutenantsDe, peutCommander, rangsDeLaBande } from './lieutenants';
import type { CatalogueDeLaPartie, FabriqueDuNoyau } from './machinerieDuNoyau';
import { refuserGeste } from './refusVisible';
import { affecterAuPatron, refusDAffecterAuPatron } from './affectationAuPatron';
import type { GestesDe } from './classesDesActions';

type EnJeu = Jeu & Partial<CatalogueDeLaPartie>;

/** Ce qui empêche le héros `heros` de devenir lieutenant de sa compagnie ; `null` : il le devient. PUR. MyEdO/game#7875 */
export function refusDeNommer(s: EnJeu, heros: string): RaisonDuRefus | null {
  const regle = s.reglageDuTour?.lieutenants;
  if (!regle) return { motif: 'aucunTour' };
  const place = placeDuHeros(s, heros);
  if (!place || place.ou === 'geole') return { motif: 'horsDesPlaces' };
  const id = compagnieDeLaPlace(s, place);
  const qui = dataLabel(place.heros.label);
  const rang = rangsDeLaBande(s, id)(heros);
  if (rang) return { motif: rang === 'chef' ? 'dejaChef' : 'dejaLieutenant', qui };
  const composition = refusDAffecterAuPatron(s, heros, null);
  if (composition && composition.motif !== 'sansPatron') return composition;
  if (place.heros.dead || horsDesRangs(place.heros, catalogueDu(s))) return { motif: 'sansRang', qui };
  if (lieutenantsDe(s, id).length >= regle.max) return { motif: 'lieutenantsAuComplet', max: regle.max };
  return peutCommander(place.heros, regle, catalogueDu(s)) ? null : { motif: 'niveauTropBas', qui, niveau: regle.niveau };
}

/** Ce qui empêche le héros `heros` de redevenir Homme de main du chef ; `null` : il le redevient. PUR. MyEdO/game#7875 */
export function refusDeRevoquer(s: EnJeu, heros: string): RaisonDuRefus | null {
  if (!s.reglageDuTour?.lieutenants) return { motif: 'aucunTour' };
  const place = placeDuHeros(s, heros);
  if (!place || place.ou === 'geole') return { motif: 'horsDesPlaces' };
  const id = compagnieDeLaPlace(s, place);
  if (rangsDeLaBande(s, id)(heros) !== 'lieutenant') return { motif: 'sansRang', qui: dataLabel(place.heros.label) };
  return refusDAffecterAuPatron(s, heros, garanti(chefDeBande(s, id), id, 'chef de la bande').id);
}

/** Le héros `heros` devient le dernier lieutenant de sa compagnie, délié de son patron. */
function nommer(get: Get, set: SetFn, heros: string): void {
  const place = garanti(placeDuHeros(get(), heros), heros, 'lieutenant nommé');
  const id = compagnieDeLaPlace(get(), place);
  ecrireLesLieutenants(set, id, [...lieutenantsDe(get(), id).map((h) => h.id), heros]);
  if (place.heros.patron !== undefined) affecterAuPatron(get, set, heros, null);
}

/** Les actions que `creerActionsDesLieutenants` joue. */
export interface ActionsDesLieutenants {
  /** Nomme un membre lieutenant de sa compagnie, ou l'en révoque ; refusé et dit par `refusDeNommer`, `refusDeRevoquer`
   *  (`noyau/lieutenantsFlow.ts`). MyEdO/game#7875 */
  designerLeLieutenant: (herosPlaceId: IdDeHerosPlace) => void;
  retirerLeLieutenant: (herosPlaceId: IdDeHerosPlace) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  designerLeLieutenant: { classe: 'invité', qui: 'arg0' },
  retirerLeLieutenant: { classe: 'invité', qui: 'arg0' },
} as const satisfies GestesDe<ActionsDesLieutenants>;

export function creerActionsDesLieutenants(get: Get, set: SetFn) {
  return {
    designerLeLieutenant: (herosPlaceId: IdDeHerosPlace) => {
      const refus = refusDeNommer(get(), herosPlaceId);
      if (refus) return void refuserGeste(get, set, refus);
      nommer(get, set, herosPlaceId);
    },
    retirerLeLieutenant: (herosPlaceId: IdDeHerosPlace) => {
      const refus = refusDeRevoquer(get(), herosPlaceId);
      if (refus) return void refuserGeste(get, set, refus);
      const s = get();
      const id = compagnieDeLaPlace(s, garanti(placeDuHeros(s, herosPlaceId), herosPlaceId, 'lieutenant révoqué'));
      const chef = garanti(chefDeBande(s, id), id, 'chef de la bande').id;
      ecrireLesLieutenants(set, id, lieutenantsDe(s, id).flatMap((h) => (h.id === herosPlaceId ? [] : [h.id])));
      affecterAuPatron(get, set, herosPlaceId, chef);
    },
  } satisfies FabriqueDuNoyau;
}
