/**
 * CE QUE RAPPORTENT LES GENS D'UN LIEU MIS AU TRAVAIL (`mass-battle.json#travaux`, `recolte`) : du fret pour chaque semaine de l'équipe, ou du
 * ravitaillement tant qu'elle y est. Lustria 86 l.30 ; Lustria 88 l.19 ; MyEdO/game#7005
 */
import type { EtatDesPostes, Jeu } from './etat';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { placeById, type MapPlace } from './worldMap';
import { enceinteDuLieu } from './constructionsDuLieu';
import { collectionDuCatalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';
import { croissanceDuLieu } from '../engine/croissances';
import { joursParSemaine } from '../engine/clock';
import { nombreDHommes } from '../engine/effectifs';
import { garanti } from '../lib/garanti';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';

export type TravailDuLieu = EntreeDuDataset<'massBattleTravaux'>;

/** Le travail `travail` se fait-il au lieu `place` : une récolte, là où pousse sa croissance ; une défense, dans un lieu clos (`enceinteDuLieu`). PUR. EERC 103 l.11 */
export const seFaitAuLieu = (s: Parameters<typeof enceinteDuLieu>[0], place: MapPlace, { recolte }: Pick<TravailDuLieu, 'recolte'>): boolean =>
  (recolte ? croissanceDuLieu(place, catalogueDu(s))?.id === recolte.croissance.id : enceinteDuLieu(s, place) !== undefined);

/** Ce qui refuse le travail `travail` au lieu `lieu` de la carte : il ne s'y fait pas ; `null` : il s'y fait. PUR. */
export const refusDuTravailAuLieu = (s: Parameters<typeof enceinteDuLieu>[0], lieu: IdDeLieu, travail: Pick<TravailDuLieu, 'recolte'>): RaisonDuRefus | null =>
  (seFaitAuLieu(s, garanti(placeById(s.worldMap!, lieu), lieu, 'lieu du travail'), travail) ? null : { motif: travail.recolte ? 'horsDeLaColonie' : 'lieuOuvert' });

/** Le ravitaillement que chaque lieu reçoit d'ailleurs que de ses structures : ses échanges (`EtatDeJeu.ravitaillementEchange`) et ce que lui rapportent ses gens
 *  au travail, à proportion des semaines d'équipe pleines. PUR. Lustria 86 l.30, l.37 */
export function ravitaillementApporte(s: Partial<Pick<Jeu, 'ravitaillementEchange' | 'postesDesLieux'> & CatalogueDeLaPartie>): Readonly<Partial<Record<IdDeLieu, number>>> {
  const { ravitaillementEchange = {}, postesDesLieux = {} } = s;
  let apporte: Partial<Record<IdDeLieu, number>> = ravitaillementEchange;
  for (const [lieu, poste] of Object.entries(postesDesLieux) as [keyof typeof postesDesLieux, EtatDesPostes][]) {
    if (!poste.travaux) continue;
    const cat = catalogueDu(s);
    for (const { id, journees, recolte } of collectionDuCatalogue('massBattleTravaux', cat)) {
      const n = recolte?.ravitaillement && Math.floor((nombreDHommes(poste.travaux[id]?.equipe) * joursParSemaine(cat)) / journees) * recolte.ravitaillement;
      if (n) apporte = { ...apporte, [lieu]: (apporte[lieu] ?? 0) + n };
    }
  }
  return apporte;
}
