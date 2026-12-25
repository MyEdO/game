/**
 * LA PRISE D'UN LIEU (MyEdO/game#7672) : ce qu'un lieu qui change de tenant devient, qu'une bataille, une marche sans combat ou la
 * défection de son chef le livre (`noyau/tourDeCampagne.ts`, `noyau/chefs.ts`).
 */
import type { Get, Set } from './flowTypes';
import type { IdDeCompagnie } from './designations';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { RefDeLieu } from '../data/schemas/grammaire/lieu';
import type { Id } from '../data/schemas/grammaire/ref';
import { catalogueDu } from '../engine/catalogueDu';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { effectifDeLaCompagnie } from './compagnies';
import { factionDuTenant, viderLePoste } from './garde';
import { noterLEntente, partiesDe } from './ententes';
import { poserLOffrande } from './partyFlow';
import { jouerLOpDeLaTenue } from './tenueFlow';
import { changerDeMaitre } from './viesDesChefs';
import { designeLeLieu } from './worldMap';

/** Le lieu `lieu` a un nouveau tenant : le chef de sa garnison la quitte, ou y est mort au combat de sa garde sur pied, ceux qui restent servent un nouveau maître (`changerDeMaitre`). MSRC 17 l.303 */
export function changerDeSeigneur(get: Get, set: Set, lieu: IdDeLieu): void {
  const garde = get().compagnies.find((c) => c.garde && c.position?.lieu === lieu);
  viderLePoste(get, set, lieu, 'garnison', garde?.reserve.some((m) => m.chef === 'garnison' && m.heros.dead) === true);
  for (const poste of ['guet', 'milice'] as const) changerDeMaitre(get, set, { lieu, poste });
}

/** Le lieu `ref`, pris par les compagnies `preneuses`, passe à la faction `faction` (op `changerDeTenant`), fait `prise`
 *  au journal, et leur vaut l'offrande (`poserLOffrande`) ; ses hommes changent de seigneur (`changerDeSeigneur`). MSRC 17 l.303 */
export function passerALaFaction(get: Get, set: Set, ref: RefDeLieu, faction: Id<'faction'>, preneuses: readonly IdDeCompagnie[]): void {
  const lieu = { lieu: { id: ref.lieu }, ...(ref.etablissement ? { etablissement: { id: ref.etablissement } } : {}) };
  if (!ref.etablissement) noterLEntente(get, set, [factionDuTenant(get(), ref.lieu)], preneuses.length ? partiesDe(get(), preneuses) : [{ faction }], 'lieuPris');
  jouerLOpDeLaTenue(get, set, { op: 'changerDeTenant', lieu, tenant: { faction: { id: faction } } });
  const nom = entreeDe('factions', faction, catalogueDu(get()))?.label ?? faction;
  get().ecrireAuJournal({ sorte: 'tour', fait: { genre: 'prise', numero: get().tourDeCampagne!.numero, lieu: designeLeLieu(get().worldMap, ref.lieu), tenant: { id: faction, nom } } });
  if (!ref.etablissement) changerDeSeigneur(get, set, ref.lieu);
  poserLOffrande(get, set, preneuses.flatMap((id) => effectifDeLaCompagnie(get(), id)));
}
