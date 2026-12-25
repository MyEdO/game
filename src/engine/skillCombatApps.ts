/**
 * Applications de COMBAT des Compétences (Livre de base, Compétences, LDB 09 l.60) — « De nombreuses
 * Compétences peuvent également avoir certaines applications en combat. » Deux familles data-driven
 * (métadonnées `SkillData.combatAdvantage` / `SkillData.combatSubstitute`, aucune Compétence nommée en
 * dur) :
 *
 *  A) CUMULER l'AVANTAGE (l.305-308) : passer son tour à réussir un Test de la Compétence donne +1
 *     Avantage, jusqu'à un maximum = Bonus de la Caractéristique `cap` — Intuition/Savoir/Survie en
 *     extérieur (Int, l.308/493/556), Prière (Soc, l.419). `skillAdvantageCap` renvoie ce plafond.
 *
 *  B) SUBSTITUER une Compétence sociale à la Compétence de COMBAT (l.207, l.287), selon son `combatSubstitute`.
 *
 * PUR : lit la Compétence dans le catalogue + `bonusDe` ; ne mute rien. La couche combat/UI consomme
 * ces primitives (surface d'attaque/défense) — cette FEUILLE ne connaît ni le store ni le rendu.
 */
import type { Combatant } from './types';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { bonusDe } from './characteristics';
import { competencesTenues } from './competencesTenues';
import { skillBaseValue, possesses, sujetEmploye } from './skills';
import { sousPeur } from './psychology';
import { passiveMods } from './trauma';


// ── A) Cumuler l'Avantage ────────────────────────────────────────────────────

/** Plafond d'Avantage cumulable via cette Compétence en combat (LDB 09 l.305-308) = Bonus de la
 *  Caractéristique `cap` déclarée. 0 si la Compétence n'a pas d'application « Avantage » ou n'est pas possédée. */
export function skillAdvantageCap(c: Combatant, skillId: string, cat: Catalogue = catalogueDuProcessus()): number {
  const sd = entreeDe('skills', skillId, cat);
  if (!sd?.combatAdvantage || !possesses(c, { id: skillId }, cat)) return 0;
  return Math.max(0, bonusDe(c, sd.combatAdvantage.cap, undefined, cat));
}

/** Compétences dont `c` peut se servir en combat pour cumuler l'Avantage, avec leur plafond : toute Compétence du
 *  catalogue qui en déclare l'application et qu'il possède (`possesses`, Compétence de base comprise). */
export function combatAdvantageSkills(c: Combatant, cat: Catalogue = catalogueDuProcessus()): { skillId: string; cap: number }[] {
  return collectionDuCatalogue('skills', cat).filter((sd) => sd.combatAdvantage)
    .map((sd) => ({ skillId: sd.id, cap: skillAdvantageCap(c, sd.id, cat) }))
    .filter((s) => s.cap > 0);
}

// ── B) Substitution sociale en combat ───────────────────────────────────────

/** `foe` est-il sous une Peur SOURCÉE par `self` (`sousPeur`), celle que l'action `cause` de `self` a causée quand elle est
 *  nommée ? LDB 09 l.204-207, l.287 */
export function fearsBy(foe: Combatant, self: Combatant, cause?: string): boolean {
  return (foe.psychState ?? []).some((p) => p.sourceId === self.id && sousPeur(p) && (cause === undefined || p.cause === cause));
}

/** Compétence sociale que `self` peut SUBSTITUER à sa Compétence de combat contre `foe`, pour un `role`
 *  (défense/attaque), avec sa valeur de Test — ou `null` si aucune (pas la Compétence, ou gate non rempli).
 *  LDB 09 l.204-207, l.287 */
export function combatSubstitute(self: Combatant, foe: Combatant, role: 'defense' | 'attaque', cat: Catalogue = catalogueDuProcessus()): { skillId: string; value: number } | null {
  let best: { skillId: string; value: number } | null = null;
  const remplacees = passiveMods(self, cat).flatMap(({ op }) => (op.op === 'competenceALaPlace' ? op.tests.flatMap((x) => x.skill ?? []) : [])); // VDM 13 l.481
  for (const inst of [...competencesTenues(self), ...remplacees]) {
    const sub = entreeDe('skills', inst.id, cat)?.combatSubstitute;
    if (!sub || (sub.role !== 'lesDeux' && sub.role !== role)) continue;
    if (!possesses(self, { id: inst.id }, cat)) continue;
    if (!fearsBy(foe, self, sub.peurDeLAction?.id)) continue;
    const value = skillBaseValue(self, sujetEmploye(self, { skill: inst }, cat), cat); // même valeur que la défense sociale résolue
    if (!best || value > best.value) best = { skillId: inst.id, value };
  }
  return best;
}
