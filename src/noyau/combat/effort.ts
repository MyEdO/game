/** L'Effort supplémentaire : l'Avantage de la réserve du camp, dépensé avant un Test pour le rendre plus facile. AA 84 l.35 */
import type { Get, Set } from '../flowTypes';
import type { Jeu } from '../etat';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import type { Cible } from '../../engine/tests';
import type { Combatant, LigneDeSource } from '../../engine/types';
import type { FermetureDuJet } from '../../engine/journal';
import type { CascadeStep } from '../pendings/cascade';
import type { ChoixNomme } from '../reglages';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { groupAdvantage } from '../../engine/advantagePool';
import { entreeDeFait } from '../../engine/faits';
import { rangeeDeRegle } from '../../engine/reglesChiffrees';
import { t } from '../../i18n';
import { garanti } from '../../lib/garanti';
import { catalogueDu } from '../../engine/catalogueDu';
import { stepInteraction } from '../interactionDEtape';
import { activeCombatant } from './arme';
import { journaliser } from '../combatLog';
import { libelleDuReglage } from '../libelles';
import { gesteDuReglage } from '../reglages';
import { campSpend, spendableAdvantage } from './advantagePool';

const REGLE = 'depenses-d-avantage';
const RANGEE = 'effort-supplementaire';
const CAUSE = `regles/${REGLE}/${RANGEE}`;

const rangeeDeLEffort = (cat: Catalogue) => garanti(rangeeDeRegle(REGLE, RANGEE, cat), CAUSE, 'rangée de l’Effort supplémentaire');

/** Les dépenses qu'une réserve de `avantage` offre à un Effort : du seuil de sa rangée à toute la réserve. AA 84 l.35 */
export function effortsOfferts(avantage: number, cat: Catalogue): number[] {
  const premier = garanti(rangeeDeLEffort(cat).seuil, CAUSE, 'prix du premier bonus');
  return Array.from({ length: Math.max(0, avantage - premier + 1) }, (_, k) => k + premier);
}

/** Le bonus de cible d'un Effort de `avantage` Avantages. AA 84 l.35 */
export const bonusDeLEffort = (avantage: number, cat: Catalogue): number =>
  effortsOfferts(avantage, cat).length * garanti(rangeeDeLEffort(cat).value, CAUSE, 'bonus de l’Effort supplémentaire');

/** La source d'un Effort de `avantage` Avantages, sur la cible du Test qu'il aide. AA 84 l.35 */
export const sourceDeLEffort = (avantage: number, cat: Catalogue): LigneDeSource => ({
  label: rangeeDeLEffort(cat).label, famille: 'jet', ref: { category: 'regles', id: REGLE },
  sens: 'modificateur', cause: CAUSE, leve: { valeur: -bonusDeLEffort(avantage, cat), dr: 0 },
});

/** La cible `cible` porte-t-elle un Effort supplémentaire ? */
export const sousEffort = (cible: Pick<Cible, 'sources'>): boolean => cible.sources.some((x) => x.cause === CAUSE);

/** Paie l'Effort de `avantage` Avantages de `porteur` à son Test lancé, qui ne lui en rapporte pas. AA 84 l.35 */
export function payerLEffort(get: Get, set: Set, porteur: Combatant, avantage: number): void {
  const prix = campSpend(get, porteur, avantage);
  porteur.sansGainDElan ??= 'test';
  if (prix) journaliser(get, set, [entreeDeFait(porteur, prix, { entite: { kind: 'regle', id: REGLE } })], 'detail', { actorId: porteur.id });
}

/** L'étape courante que l'actif peut aider d'un Effort, et ce que sa réserve lui offre : son propre Test, à son Tour, dé non jeté, en mode
 *  groupe. AA 84 l.29, l.35 */
function effortOuvert(s: Jeu & Partial<CatalogueDeLaPartie>): { etape: CascadeStep; avantage: number } | null {
  const { pendingCascade: pc, battle } = s;
  const etape = pc?.participants[pc.cursor];
  const actif = battle && !battle.over ? activeCombatant(battle) : undefined;
  if (!etape || !actif || etape.result || etape.actorId !== actif.id || stepInteraction(etape) !== 'jet' || !groupAdvantage(catalogueDu(s))) return null;
  const avantage = spendableAdvantage(battle, actif);
  return effortsOfferts(avantage, catalogueDu(s)).length ? { etape, avantage } : null;
}

/** Ce qui ferme le réglage de l'Effort ; `null` : il s'offre. */
export const offreDeLEffort = (s: Jeu & Partial<CatalogueDeLaPartie>): FermetureDuJet | null => (effortOuvert(s) ? null : 'nonOffert');

/** Les Efforts que la réserve offre au Test de l'étape courante : aucun, puis chaque dépense et son bonus ; `null` : il n'en offre pas. */
export function fenetreDeLEffort(s: Jeu & Partial<CatalogueDeLaPartie>): { effort: ChoixNomme<number> } | null {
  const ouvert = effortOuvert(s);
  if (!ouvert) return null;
  const cat = catalogueDu(s);
  return {
    effort: {
      geste: gesteDuReglage('cascade', 'effort'), libelle: libelleDuReglage('cascade', 'effort', cat), choisie: ouvert.etape.effort ?? 0,
      options: [{ valeur: 0, libelle: t('valeur.effort.aucun') }, ...effortsOfferts(ouvert.avantage, cat).map((n) => ({ valeur: n, libelle: t('valeur.effort', { bonus: bonusDeLEffort(n, cat), n }) }))],
    },
  };
}

/** Règle l'Effort de l'étape courante sur `avantage` Avantages, que son Test paiera ; hors de ce que la réserve offre, aucun. */
export function effortRegle(s: Jeu & Partial<CatalogueDeLaPartie>, avantage: number): CascadeStep | null {
  const ouvert = effortOuvert(s);
  if (!ouvert) return null;
  const { effort: _avant, ...etape } = ouvert.etape;
  return effortsOfferts(ouvert.avantage, catalogueDu(s)).includes(avantage) ? { ...etape, effort: avantage } : etape;
}
