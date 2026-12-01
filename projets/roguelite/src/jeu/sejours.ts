import {
  dawnMinute, dayIndex, ID_DE_L_AUBERGE, ID_DE_L_HOSPICE, NOM_DE_VERBE, redigerLEntree, refusDeMettreEnReserve,
  reserveDuGroupe, sceneDeLAuberge, sceneDeLHospice,
} from '../noyau';
import type { PartieDuRoguelite } from './etat';
import { CHAMBRE_DU_RELAIS, GUERISON_DE_L_HOSPICE } from './valeurs';

export const SCENES_DE_SEJOUR = [sceneDeLAuberge(CHAMBRE_DU_RELAIS[0]), sceneDeLHospice(GUERISON_DE_L_HOSPICE)];

function installerAuLieu(e: PartieDuRoguelite, id: string, sceneId: string): string | null {
  const lieu = () => reserveDuGroupe(e.etat).find((membre) => membre.heros.id === id)?.lieu;
  if (lieu()?.scene.id === sceneId) return null;
  const resultat = e.envoyer({ type: NOM_DE_VERBE.installerLeMembre, args: [id, sceneId] });
  if (lieu()?.scene.id === sceneId) return null;
  const derniereLigne = resultat.journal[resultat.journal.length - 1];
  const motif = derniereLigne && redigerLEntree(derniereLigne.de === 'journal' ? derniereLigne.entree : derniereLigne.evenement.entree);
  return resultat.refus ?? motif ?? `${e.heros(id)?.c.label ?? id} n’a pas pu rejoindre son lieu de séjour.`;
}

/** MyEdO/game#5251 */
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
    const sceneId = e.heros(heros.id)?.sejour?.ou === 'temple' ? ID_DE_L_HOSPICE : ID_DE_L_AUBERGE;
    const refus = installerAuLieu(e, heros.id, sceneId);
    if (refus) return refus;
  }
  return null;
}

/** LDB 18 l.296 ; LDB 09 l.265 ; MyEdO/game#5122 */
export function suivreLesSejours(e: PartieDuRoguelite, avant: number, apres: number): string | null {
  const aube = dawnMinute();
  const nuits = dayIndex(apres - aube) - dayIndex(avant - aube);
  const restes = new Map<string, number | null>();
  let refus: string | null = null;
  for (const [id, { sejour }] of Object.entries(e.contenu.heros)) {
    if (sejour?.ou !== 'temple' || (nuits <= 0 && sejour.reste > 0) || e.heros(id)?.c.dead) continue;
    const reste = Math.max(0, sejour.reste - nuits);
    if (reste > 0) {
      restes.set(id, reste);
      continue;
    }
    const motif = installerAuLieu(e, id, ID_DE_L_AUBERGE);
    restes.set(id, motif ? 0 : null);
    refus ??= motif;
  }
  if (restes.size) e.modifierContenu((c) => {
    for (const [id, reste] of restes) {
      if (reste === null) delete c.heros[id].sejour;
      else c.heros[id].sejour!.reste = reste;
    }
  });
  return refus;
}
