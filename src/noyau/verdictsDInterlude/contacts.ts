import { levelsForCareer } from '../../data/schemas/catalogue/porteurs';
import type { NiveauDeCarriere } from '../../data/schemas/catalogue/porteurs';
import { collectionDuCatalogue, entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { walkFlow } from '../../engine/flowCore';
import type { IdDeSorteDEtablissement, IdDeSorteDeContact, IdDeNiveauDeCarriere } from '../designations';
import type { Combatant } from '../../engine/types';
import { actorStatus, standingsAGravir } from '../../engine/social';
import { carriereOfferte } from '../../data/schemas/catalogue/carrieresAleatoires';
import { toBrass, statusBudgetBrass } from '../../engine/money';
import { statusIncomeMax } from '../../engine/activities';
import type { ActivityDef } from '../../engine/equipageDEtape';
import { garanti } from '../../lib/garanti';
import { opsDuFlow } from './cibles';

/** Les sortes d'établissement que bâtit le Flow de `def` (Effet `batir`, `sortes`) : la composition en choisit une
 *  (`batiment`). Lustria 88 l.39-41 */
export function sortesABatir(def: Pick<ActivityDef, 'flow'>): IdDeSorteDEtablissement[] {
  const sortes: IdDeSorteDEtablissement[] = [];
  if (def.flow) walkFlow(def.flow, (n) => { if (n.kind === 'effet' && n.effet.type === 'batir') sortes.push(...(n.effet.sortes ?? [])); });
  return sortes;
}

/** Les sortes de Contact qu'établit le Flow de `def` (op `etablirUnContact`) : la composition en choisit une (`contact`).
 *  DSLF 050 l.7 */
export function contactsAEtablir(def: Pick<ActivityDef, 'flow'>): IdDeSorteDeContact[] {
  return [...new Set(opsDuFlow(def).flatMap((o) => (o.op === 'etablirUnContact' ? o.sortes : [])))];
}

/** Ce que coûte d'établir un Contact de la sorte `sorte`, en sous de cuivre : son Statut. DSLF 050 l.9 */
export const coutDuContact = (sorte: IdDeSorteDeContact, cat: Catalogue): number => {
  const { statut } = garanti(entreeDe('contacts', sorte, cat), sorte, 'sorte de Contact');
  return statusBudgetBrass(statut.tier, statut.standing);
};

/** Les identités qui s'empruntent sous `cat` : les Niveaux des Carrières offertes (`carriereOfferte`). DSLF 040 l.29 ; LDB 10 l.568 */
export const identitesAEmprunter = (cat: Catalogue): NiveauDeCarriere[] =>
  collectionDuCatalogue('careers', cat).filter((c) => carriereOfferte(c, cat)).flatMap((c) => levelsForCareer(c.id, cat));

/** Ce que coûte à `h` de s'établir sous l'identité `niveau`, en sous de cuivre : le maximum de ses Revenus par Standing qui
 *  sépare son Statut de celui de l'identité, plus haut. DSLF 040 l.29 */
export const coutDeLIdentite = (h: Combatant, niveau: IdDeNiveauDeCarriere, cat: Catalogue): number => {
  const sien = actorStatus(h, cat);
  return standingsAGravir(sien, garanti(entreeDe('careerLevels', niveau, cat), niveau, 'identité').statut) * toBrass(statusIncomeMax(sien.tier, sien.standing));
};
