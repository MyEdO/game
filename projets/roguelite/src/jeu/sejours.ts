import {
  ID_DE_L_AUBERGE, ID_DE_L_HOSPICE, NOM_DE_VERBE, redigerLEntree, refusDeMettreEnReserve, reserveDuGroupe, sceneDeLAuberge,
  sceneDeLHospice, soeurDeShallya,
} from '../noyau';
import type { PartieDuRoguelite } from './etat';
import { CHAMBRE_DU_RELAIS, SOEUR_DE_L_HOSPICE } from './valeurs';

export const SCENES_DE_SEJOUR = [sceneDeLAuberge(CHAMBRE_DU_RELAIS[0]), sceneDeLHospice(soeurDeShallya(SOEUR_DE_L_HOSPICE))];

function installerAuLieu(e: PartieDuRoguelite, id: string, sceneId: string): string | null {
  const lieu = () => reserveDuGroupe(e.etat).find((membre) => membre.heros.id === id)?.lieu;
  if (lieu()?.scene.id === sceneId) return null;
  const resultat = e.envoyer({ type: NOM_DE_VERBE.installerLeMembre, args: [id, sceneId] });
  if (lieu()?.scene.id === sceneId) return null;
  const derniereLigne = resultat.journal[resultat.journal.length - 1];
  const motif = derniereLigne && redigerLEntree(derniereLigne.de === 'journal' ? derniereLigne.entree : derniereLigne.evenement.entree);
  return resultat.refus ?? motif ?? `${e.heros(id)?.c.label ?? id} n’a pas pu rejoindre son lieu de séjour.`;
}

/** Installe chaque membre de la réserve à son lieu : à l'hospice tant que son séjour court, sinon à l'auberge ; hors
 *  expédition, le groupe rentre d'abord à la réserve. MyEdO/game#5251 ; MyEdO/game#5122 */
export function installerLesResidents(e: PartieDuRoguelite): string | null {
  if (!e.expedition) {
    const engages = e.etat.party.map((h) => h.id);
    for (const id of engages) {
      const refus = refusDeMettreEnReserve(e.etat, id);
      if (refus) return refus;
    }
    for (const id of engages) e.envoyer({ type: NOM_DE_VERBE.mettreEnReserve, args: [id] });
  }
  for (const { heros } of reserveDuGroupe(e.etat)) {
    if (heros.dead) continue;
    const sceneId = e.heros(heros.id)?.sejour ? ID_DE_L_HOSPICE : ID_DE_L_AUBERGE;
    const refus = installerAuLieu(e, heros.id, sceneId);
    if (refus) return refus;
  }
  return null;
}

/** Installe le membre `id` à l'hospice : son séjour y court depuis son arrivée. LDB 09 l.265 ; MyEdO/game#5122 */
export const installerALHospice = (e: PartieDuRoguelite, id: string): string | null => installerAuLieu(e, id, ID_DE_L_HOSPICE);
