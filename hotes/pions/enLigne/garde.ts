/** La campagne en ligne que ce joueur garde, et peut rouvrir en hôte. */
import type { MondeGarde, PartieEnvoyee } from '../../../src/hote/coop/protocol';
import { AUTO_SLOT, type JeuQuiRelitSesSauvegardes, ecrireLaSauvegarde, lireLaSauvegarde } from '../../../src/hote/sauvegardes';
import { type Stockage, ecrireLeTexte, lireDictionnaire } from '../../../src/lib/stockage';
import { t } from '../../../src/i18n';
import { enListe } from '../../../src/lib/enListe';
import { garanti } from '../../../src/lib/garanti';

export type Sauvegarde = PartieEnvoyee['save'];

/** L'emplacement de la campagne en ligne du jeu `jeu`, distinct de celui de la partie seule. */
export const enLigneDe = (jeu: JeuQuiRelitSesSauvegardes): JeuQuiRelitSesSauvegardes => ({ ...jeu, id: jeu.id + '-en-ligne' });
/** La clé du participant que ce joueur est dans la campagne en ligne gardée, à la date de sa sauvegarde. */
const cleDuParticipant = (jeu: JeuQuiRelitSesSauvegardes): string => `wfrp4.en-ligne.${jeu.id}.participant`;
/** Garde le monde `monde` de la campagne en ligne du jeu `jeu`, à la place du précédent. */
export function garderLaCampagne(stockage: Stockage, jeu: JeuQuiRelitSesSauvegardes, { save, participant }: MondeGarde): void {
  ecrireLaSauvegarde(stockage, enLigneDe(jeu), AUTO_SLOT, save);
  ecrireLeTexte(stockage, cleDuParticipant(jeu), JSON.stringify({ date: save.savedAt, participant }));
}
/** Le monde de la dernière campagne en ligne du jeu `jeu`, que son joueur peut rouvrir en hôte, et ce que l'écran titre en
 *  dit : ses joueurs, le sien d'abord, et sa semaine ; `null` : aucun. MyEdO/game#5325 */
export function campagneAReprendre(stockage: Stockage, jeu: JeuQuiRelitSesSauvegardes): { monde: MondeGarde; noms: string; semaine: number } | null {
  const save = lireLaSauvegarde(stockage, enLigneDe(jeu), AUTO_SLOT);
  const { date, participant } = lireDictionnaire(stockage, cleDuParticipant(jeu)) ?? {};
  if (!save || date !== save.savedAt || typeof participant !== 'number') return null;
  const { joueurLocal, participantsDeCampagne, tourDeCampagne } = save.data;
  const joueurs = [{ id: 0, nom: joueurLocal ?? t('coop.participant.local') }, ...participantsDeCampagne];
  return { monde: { save, participant }, noms: enListe([...joueurs.filter((p) => p.id === participant), ...joueurs.filter((p) => p.id !== participant)].map((p) => p.nom)), semaine: garanti(tourDeCampagne, 'tourDeCampagne', 'tour de la campagne gardée').numero };
}
