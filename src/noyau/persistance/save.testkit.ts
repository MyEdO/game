/**
 * LA SAUVEGARDE SUR LE BANC DU NOYAU (#3058) : l'écriture d'un emplacement (`snapshotSave`, règles maison du catalogue
 * comprises), sa relecture (`lireSave`) et son chargement (`chargerLaSave` ; le catalogue recomposé sous le cœur du banc
 * et ses règles maison, comme l'hôte le compose, et la graine de reprise des dés posée), sans stockage d'hôte.
 */
import { catalogueDu } from '../../engine/catalogueDu';
import { BIBLIOTHEQUE } from '../../data/_racines-vivantes.generated';
import { composer, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDuBanc, type Banc } from '../banc.testkit';
import { reposerPaquetDeCampagne } from '../monde/registreDesScenes';
import { seedBattleRng } from '../battleRng';
import type { EtatDeJeu } from '../etat';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import { chargerLaSave, exporterLaSauvegarde, lireSave, snapshotSave } from './save';

/** `etat`, un état de jeu hors partie, sous le catalogue du banc sans règle maison (`catalogueDuBanc`) : ce que
 *  `snapshotSave` sauve. */
export const sousLeBanc = <E extends EtatDeJeu>(etat: E): E & CatalogueDeLaPartie => ({ ...etat, catalogue: catalogueDuBanc() });

/** Le texte de la save de l'état du banc. */
export function sauverLeBanc(banc: Banc): string {
  return exporterLaSauvegarde(snapshotSave(banc.getState(), '2026-11-03T00:00:00.000Z'));
}

/** Charge la save `texte` sur le banc ouvert, qui en enregistre le paquet de campagne (`reposerPaquetDeCampagne`) ;
 *  lève si elle est refusée. `catalogue`, celui d'une partie de fixture que la bibliothèque ne recompose pas. */
export function chargerSurLeBanc(banc: Banc, texte: string, catalogue?: Catalogue): void {
  const cat = catalogueDu(banc.getState());
  const lue = lireSave(texte, null, cat);
  if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
  const { etat, regles, graine } = chargerLaSave(lue, cat);
  banc.setState(etat);
  reposerPaquetDeCampagne(etat.campaignDoc);
  banc.recomposer(catalogue ?? composer(BIBLIOTHEQUE, { ...cat.composition, regles }));
  seedBattleRng(graine);
}

/** Le texte de la save `texte`, la clé `cle` retirée de son `data` : une save au format courant que la clé n'a pas atteinte. */
export function sansLaCleDeJeu(texte: string, cle: string): string {
  const save = JSON.parse(texte) as { data: Record<string, unknown> };
  delete save.data[cle];
  return JSON.stringify(save);
}
