import { type RaisonDuRefus } from '../engine/raisonsDuRefus';
import { catalogueDu } from '../engine/catalogueDu';
import { siegeDuHeros } from './sieges';
import { ecrireActeur } from './monde/combatants';
import { francTireur } from '../engine/gages';
import { type Get, type Set } from './flowTypes';
import { type Jeu } from './etat';
import { type CatalogueDeLaPartie } from './machinerieDuNoyau';
import { compagnieDeLaPlace, hommesDeMainDe, placeDuHeros } from './compagnies';
import { garanti } from '../lib/garanti';
import { compositionRefusee, refusComposition } from './compositionDuGroupe';

/** Raison du refus de lier le héros `heroId` au patron `patronId` (`null` : l'en délier) : composition close, héros ou
 *  patron qui n'est pas placé (`placeDuHeros`), le héros lui-même, un patron mort, qui a lui-même un patron ou est un franc-tireur (`francTireur`), ou un héros qui a
 *  des Hommes de main (`hommesDeMainDe`), un patron d'une autre compagnie (`compagnieDeLaPlace`) ou d'un autre siège
 *  (`siegeDuHeros`), un héros mort qu'on lierait, un lien inchangé ; `null` s'il se lie. Verdict UNIQUE de
 *  `affecterAuPatron`. LDB 75 l.11, CRB 101 l.17 */
export function refusDAffecterAuPatron(s: Pick<Jeu, 'battle' | 'net' | 'party' | 'compagnies' | 'detenus' | 'compagnieDuGroupe'> & Partial<CatalogueDeLaPartie>, heroId: string, patronId: string | null): RaisonDuRefus | null {
  const place = placeDuHeros(s, heroId);
  if (!place) return refusComposition(s) ?? { motif: 'horsDesPlaces' };
  const { heros } = place;
  if (patronId === null) return refusComposition(s) ?? (heros.patron === undefined ? { motif: 'sansPatron' } : null);
  const duPatron = placeDuHeros(s, patronId);
  return refusComposition(s)
    ?? (duPatron ? null : { motif: 'horsDesPlaces' })
    ?? (patronId === heroId ? { motif: 'soiMeme' } : null)
    ?? (heros.patron === patronId ? { motif: 'dejaCePatron' } : null)
    ?? (duPatron!.heros.dead ? { motif: 'patronMort' } : null)
    ?? (duPatron!.heros.patron !== undefined ? { motif: 'patronLie' } : null)
    ?? (francTireur(duPatron!.heros, catalogueDu(s)) ? { motif: 'patronFrancTireur' } : null)
    ?? (hommesDeMainDe(s, heroId).length ? { motif: 'aDesHommesDeMain' } : null)
    ?? (compagnieDeLaPlace(s, duPatron!) !== compagnieDeLaPlace(s, place) ? { motif: 'autreCompagnie' } : null)
    ?? (siegeDuHeros(s.net, duPatron!.heros) !== siegeDuHeros(s.net, heros) ? { motif: 'autreSiege' } : null)
    ?? (heros.dead ? { motif: 'hommeDeMainMort' } : null);
}

/** Lie le héros `heroId` au patron `patronId` dont il devient l'Homme de main, ou l'en délie (`null`) ; refusé par
 *  `refusDAffecterAuPatron`. Le siège du patron le tient (`siegeDuHeros`) : le lier retire son siège propre
 *  (`net.ownership`), l'en délier lui rend celui de son patron. LDB 75 l.11, CRB 101 l.17 */
export function affecterAuPatron(get: Get, set: Set, heroId: string, patronId: string | null): void {
  if (compositionRefusee(get, set, refusDAffecterAuPatron(get(), heroId, patronId))) return;
  const s = get();
  const heros = garanti(placeDuHeros(s, heroId), heroId, 'héros placé').heros;
  const ownership = { ...s.net.ownership };
  if (patronId === null) ownership[heroId] = siegeDuHeros(s.net, heros);
  else delete ownership[heroId];
  set({
    ...ecrireActeur(s, heroId, ({ patron: _ancien, ...h }) => (patronId === null ? h : { ...h, patron: patronId })),
    net: { ...s.net, ownership },
  });
}
