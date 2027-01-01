import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { JeuDeCritique } from './critical';
import { poserLesSequelles } from './trauma';
import { traumaById } from './evolutionDesTraumas';
import type { Applique } from './faits';
import type { Combatant, ConditionInstance } from './types';

/** Une occurrence reste ouverte tant qu’un de ses pions est porté, ou mis de côté (`ActiveEffect.etatMisDeCote`). CRB 042 l.137 */
export function porteUnPionDuCritique(c: Combatant, critiqueId: string): boolean {
  const lie = (x: ConditionInstance) => x.critiquesLies?.includes(critiqueId) || x.pionsLies?.some((p) => p.critiqueId === critiqueId);
  return c.conditions.some(lie) || !!c.activeEffects?.some((e) => e.etatMisDeCote && lie(e.etatMisDeCote));
}

/** CRB 038 l.76+92. L'historique à vie distingue deux tirages de la même rangée.
 * Le jeu de la rangée décide du suivi, même quand Sauvagerie revient au cœur sous AA.
 * Les anciennes blessures sans attribution ne sont jamais reconstruites. */
export function ouvrirLeCritique(c: Combatant, rangeeId: string, jeu: JeuDeCritique): string | undefined {
  if (jeu !== 'crb') return;
  const enCours = c.critiquesEnCours ??= [];
  let rang = c.critEntriesSuffered?.length ?? 0;
  while (enCours.some((x) => x.id === rangeeId + '#' + rang)) rang++;
  const id = rangeeId + '#' + rang;
  enCours.push({ id, enResolution: true });
  c.criticalWounds = (c.criticalWounds ?? 0) + 1;
  return id;
}

/** LDB 18 l.302, CRB 038 l.92. Même si le solde dépasse toujours le BE. */
export function decompterUnCritiqueGueri(c: Combatant): void {
  if (!c.criticalWounds) return;
  c.criticalWounds--;
  delete c.roundsAvantMortParCritiques;
}

/** CRB 038 l.76+202+252. La lésion, ses États et ses malus temporaires
 * forment une seule blessure. Une séquelle définitive survit au décompte. Rend les cicatrices que laissent les blessures
 * guéries. */
export function solderLesCritiques(c: Combatant, cat: Catalogue): Applique {
  if (!c.critiquesEnCours?.length) return [];
  const cicatrices: Applique = [];
  const restants = c.critiquesEnCours.filter(({ id, enResolution }) => {
    if (enResolution || porteUnPionDuCritique(c, id)
      || c.activeEffects?.some((e) => e.critiqueId === id)
      || c.amputationsDues?.some((a) => a.critiqueId === id)
      || c.traumas?.some((t) => t.critiqueId === id && !t.onHealGrant)) return true;
    const marque = c.traumas?.find((t) => t.critiqueId === id && t.onHealGrant);
    if (marque?.onHealGrant) {
      const { scar } = marque.onHealGrant;
      c.traumas = c.traumas?.filter((t) => t !== marque);
      if (!c.traumas?.some((t) => t.traumaId === scar)) {
        cicatrices.push(...poserLesSequelles(c, [traumaById(scar, marque.location, cat, true)], cat));
      }
    }
    decompterUnCritiqueGueri(c);
    return false;
  });
  if (!restants.length) delete c.critiquesEnCours;
  else if (restants.length !== c.critiquesEnCours.length) c.critiquesEnCours = restants;
  return cicatrices;
}

/** À la fin des conséquences immédiates, y compris les épreuves différées. */
export function cloreLeCritique(c: Combatant, critiqueId: string | undefined, cat: Catalogue): Applique {
  const occurrence = c.critiquesEnCours?.find((x) => x.id === critiqueId);
  if (!occurrence) return [];
  delete occurrence.enResolution;
  return solderLesCritiques(c, cat);
}
