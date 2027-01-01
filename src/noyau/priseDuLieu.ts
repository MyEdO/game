/**
 * LA PRISE D'UN LIEU (MyEdO/game#7672) : ce qu'un lieu qui change de tenant devient, qu'une bataille, une marche sans combat ou la
 * défection de son chef le livre (`noyau/tourDeCampagne/`, `noyau/chefs.ts`).
 */
import type { Get, Set } from './flowTypes';
import type { IdDeCompagnie } from './designations';
import type { Jeu } from './etat';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { RefDeLieu } from '../data/schemas/grammaire/lieu';
import type { Id } from '../data/schemas/grammaire/ref';
import { catalogueDu } from '../engine/catalogueDu';
import { entreeDe, libelleDe } from '../data/schemas/catalogue/catalogue';
import { changerLaCompagnie, designeLaCompagnie, effectifDeLaCompagnie } from './compagnies';
import { factionDuTenant, tenantEnPersonne, viderLePoste } from './garde';
import { noterLEntente, partiesDe } from './ententes';
import { constaterAuLieu } from './humeurDesLieux';
import { logerLaCompagnieASonLieu } from './lieuDeLaReserve';
import { poserLOffrande } from './compositionDuGroupe';
import { recompenserLaCompagnie } from './piloteDesCompagnies';
import type { PreneurDuLieu } from './pretentions';
import { apresLeChangement } from './tenueFlow';
import { changerDeMaitre } from './viesDesChefs';
import { designeLeLieu } from './worldMap';

/** Le lieu `lieu` a un nouveau tenant : le chef de sa garnison la quitte, ou y est mort au combat de sa garde sur pied, ceux qui restent servent un nouveau maître (`changerDeMaitre`), et chaque
 *  compagnie qui s'y tient y loge ou n'y loge plus (`logerLaCompagnieASonLieu`). MSRC 61 l.177 ; MyEdO/game#6364 */
export function changerDeSeigneur(get: Get, set: Set, lieu: IdDeLieu): void {
  const garde = get().compagnies.find((c) => c.garde && c.position?.lieu === lieu);
  viderLePoste(get, set, lieu, 'garnison', garde?.reserve.some((m) => m.chef === 'garnison' && m.heros.dead) === true);
  for (const poste of ['guet', 'milice'] as const) changerDeMaitre(get, set, { lieu, poste });
  for (const { id, position } of get().compagnies) if (position?.lieu === lieu) logerLaCompagnieASonLieu(get, set, id);
}

/** Le lieu `ref`, pris par les compagnies `preneuses`, passe à `preneur` (`apresLeChangement`), une faction ou une compagnie en son nom, fait `prise`
 *  au journal, qui nomme aussi qui le perd, la compagnie qui le tenait en personne s'en souvient (`Compagnie.lieuxPerdus`), leur vaut les PX de la prise (`ReglageDuTour.prise`), sauf d'un établissement, et l'offrande (`poserLOffrande`) ; ses hommes changent de seigneur (`changerDeSeigneur`). MSRC 61 l.177 */
export function passerAuPreneur(get: Get, set: Set, ref: RefDeLieu, preneur: PreneurDuLieu, preneuses: readonly IdDeCompagnie[]): void {
  const ancienne = ref.etablissement ? undefined : factionDuTenant(get(), ref.lieu);
  const privee = ref.etablissement ? undefined : get().compagnies.find((c) => tenantEnPersonne(get(), ref.lieu, c));
  if (!ref.etablissement) noterLEntente(get, set, [ancienne], preneuses.length || !('faction' in preneur) ? partiesDe(get(), preneuses) : [{ faction: preneur.faction.id }], 'lieuPris');
  set((s: Jeu) => apresLeChangement(s, ref, preneur));
  if (privee) changerLaCompagnie(set, privee.id, (c) => ({ ...c, lieuxPerdus: [...c.lieuxPerdus ?? [], ref.lieu] }));
  const designe = (id: Id<'faction'>) => ({ id, nom: libelleDe('factions', id, catalogueDu(get())) });
  const tenant = 'faction' in preneur ? designe(preneur.faction.id) : designeLaCompagnie(get(), preneur.compagnie.id);
  const ancien = privee ? designeLaCompagnie(get(), privee.id) : ancienne === undefined ? undefined : designe(ancienne);
  get().ecrireAuJournal({ sorte: 'tour', fait: { genre: 'prise', numero: get().tourDeCampagne!.numero, lieu: designeLeLieu(get().worldMap, ref.lieu), tenant, ...(ancien && ancien.id !== tenant.id ? { ancien } : {}) } });
  if (!ref.etablissement) {
    const px = get().reglageDuTour?.prise;
    if (px) for (const id of preneuses) recompenserLaCompagnie(get, set, id, px);
    changerDeSeigneur(get, set, ref.lieu);
  }
  poserLOffrande(get, set, preneuses.flatMap((id) => effectifDeLaCompagnie(get(), id)));
}

/** Le lieu `ref` est pris de force par les compagnies `preneuses` au nom de `preneur` (`passerAuPreneur`), une faction qui le met à sac si c'est dans ses mœurs (`factions.sac`,
 *  constat `pille`). EER 068 l.51 ; MyEdO/game#7713 */
export function prendreDeForce(get: Get, set: Set, ref: RefDeLieu, preneur: PreneurDuLieu, preneuses: readonly IdDeCompagnie[]): void {
  if (!ref.etablissement && 'faction' in preneur && entreeDe('factions', preneur.faction.id, catalogueDu(get()))?.sac) constaterAuLieu(get, set, ref.lieu, 'pille');
  passerAuPreneur(get, set, ref, preneur, preneuses);
}
