/**
 * Applications de combat des Compétences, lues au catalogue (`SkillData.combatAdvantage`, `SkillData.combatSubstitute`) :
 * le plafond d'Avantage d'une Compétence (`skillAdvantageCap`) et les Compétences qui se substituent à celle de combat.
 * PUR. LDB 09 l.60, l.103-108, l.207, l.287, l.305-308, l.419, l.493, l.556 ; EDOC 07 l.314
 */
import type { Combatant } from './types';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { bonusDe } from './characteristics';
import { seDeplace } from './coque';
import { influenceOuverte, sensibleAuCharme } from './influence';
import { possesses } from './skills';
import { elanDe } from './elan';
import { groupAdvantage } from './advantagePool';
import { sousPeur } from './psychology';
import { opsDuPorteur } from './trauma';
import type { OpDe } from './ops/application';

// ── A) Cumuler l'Avantage ────────────────────────────────────────────────────

/** Plafond d'Avantage cumulable via cette Compétence en combat (LDB 09 l.305-308) = Bonus de la
 *  Caractéristique `cap` déclarée. 0 si la Compétence n'a pas d'application « Avantage » ou n'est pas possédée. */
export function skillAdvantageCap(c: Combatant, skillId: string, cat: Catalogue = catalogueDuProcessus()): number {
  const sd = entreeDe('skills', skillId, cat);
  if (!sd?.combatAdvantage || !possesses(c, { id: skillId }, cat)) return 0;
  return Math.max(0, bonusDe(c, sd.combatAdvantage.cap, undefined, cat));
}

/** L'élan de `c` est-il au plafond `cap` de sa Compétence ; la réserve d'un camp n'en a pas. LDB 09 l.308 ; AA 11 l.11 */
export const elanAuPlafond = (c: Combatant, cap: number, cat: Catalogue): boolean => !groupAdvantage(cat) && elanDe(c) >= cap;

/** L'Avantage d'une Compétence réussie de `dr` DR pour se placer mieux que l'adversaire. LDB 14 l.206 ; AA 11 l.22 */
export const gainDeLaCompetence = (dr: number, cat: Catalogue): number => (groupAdvantage(cat) ? (dr >= 6 ? 3 : 2) : 1);

/** Compétences dont `c` peut se servir en combat pour cumuler l'Avantage, avec leur plafond : toute Compétence du
 *  catalogue qui en déclare l'application et qu'il possède (`possesses`, Compétence de base comprise). */
export function combatAdvantageSkills(c: Combatant, cat: Catalogue = catalogueDuProcessus()): { skillId: string; cap: number }[] {
  return collectionDuCatalogue('skills', cat).filter((sd) => sd.combatAdvantage)
    .map((sd) => ({ skillId: sd.id, cap: skillAdvantageCap(c, sd.id, cat) }))
    .filter((s) => s.cap > 0);
}

// ── B) Substitution en combat ────────────────────────────────────────────────

/** `foe` est-il sous une Peur SOURCÉE par `self` (`sousPeur`), celle que l'action `cause` de `self` a causée quand elle est
 *  nommée ? LDB 09 l.204-207, l.287 */
export function fearsBy(foe: Combatant, self: Combatant, cause?: string): boolean {
  return (foe.psychState ?? []).some((p) => p.sourceId === self.id && sousPeur(p) && (cause === undefined || p.cause === cause));
}

/** Les Compétences que `self` peut SUBSTITUER à sa Compétence de combat, pour un `role` (défense/attaque), chacune avec la
 *  condition qui l'ouvre : toute Compétence du catalogue qui en déclare l'application et qu'il possède (`possesses`,
 *  Compétence de base comprise). `peur` et `sensible` se lisent sur `foe` ; `enMarche` sur `vehicule`, celui à bord duquel
 *  `self` tient une station. LDB 09 l.25, l.103-108, l.204-207, l.287  ; EDOC 07 l.314 ; VDM 13 l.481 */
export function combatSubstitute(self: Combatant, foe: Combatant | null, role: 'defense' | 'attaque', cat: Catalogue = catalogueDuProcessus(), vehicule?: Combatant): { skillId: string; gate: 'peur' | 'sensible' | 'enMarche' }[] {
  return collectionDuCatalogue('skills', cat).flatMap(({ id, combatSubstitute: sub }) => {
    if (!sub || (sub.role !== 'lesDeux' && sub.role !== role) || !possesses(self, { id }, cat, undefined, foe ?? undefined)) return [];
    if (sub.joueLAction && !influenceOuverte(self, sub.joueLAction.id)) return [];
    const ouverte = sub.gate === 'enMarche' ? seDeplace(vehicule) && self.station === sub.station?.id
      : !!foe && (sub.gate === 'peur' ? fearsBy(foe, self, sub.peurDeLAction?.id) : sensibleAuCharme(self, foe, cat));
    return ouverte ? [{ skillId: id, gate: sub.gate }] : [];
  });
}

/** Les Caractéristiques en lesquelles `self` peut défendre une attaque de `foe`, et ce qu'une défense Critique y ajoute (op
 *  `defenseParCaracteristique`). VDM 11 l.146 */
export const caracteristiquesDeDefense = (self: Combatant, foe: Pick<Combatant, 'creatureId'>, cat: Catalogue = catalogueDuProcessus()): OpDe<'defenseParCaracteristique'>[] =>
  opsDuPorteur(self, 'defenseParCaracteristique', cat).filter((o) => o.contre.some((c) => c.id === foe.creatureId));
