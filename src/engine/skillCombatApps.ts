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
 *  B) SUBSTITUER une Compétence à la Compétence de COMBAT (LDB 09 l.103-108, l.207, l.287 ; EDOC 07 l.314), selon son `combatSubstitute`.
 *
 * PUR : lit la Compétence dans le catalogue + `bonusDe` ; ne mute rien. La couche combat/UI consomme
 * ces primitives (surface d'attaque/défense) — cette FEUILLE ne connaît ni le store ni le rendu.
 */
import type { Combatant } from './types';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { bonusDe } from './characteristics';
import { seDeplace } from './coque';
import { influenceOuverte, sensibleAuCharme } from './influence';
import { possesses } from './skills';
import { sousPeur } from './psychology';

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

// ── B) Substitution en combat ────────────────────────────────────────────────

/** `foe` est-il sous une Peur SOURCÉE par `self` (`sousPeur`), celle que l'action `cause` de `self` a causée quand elle est
 *  nommée ? LDB 09 l.204-207, l.287 */
export function fearsBy(foe: Combatant, self: Combatant, cause?: string): boolean {
  return (foe.psychState ?? []).some((p) => p.sourceId === self.id && sousPeur(p) && (cause === undefined || p.cause === cause));
}

/** Les Compétences que `self` peut SUBSTITUER à sa Compétence de combat, pour un `role` (défense/attaque), chacune avec la
 *  condition qui l'ouvre : toute Compétence du catalogue qui en déclare l'application et qu'il possède (`possesses`,
 *  Compétence de base comprise). `peur` et `sensible` se lisent sur `foe` ; `enMarche` sur `vehicule`, celui à bord duquel
 *  `self` tient une station. LDB 09 l.25, l.103-108, l.204-207, l.287 ; EDOC 07 l.314 */
export function combatSubstitute(self: Combatant, foe: Combatant | null, role: 'defense' | 'attaque', cat: Catalogue = catalogueDuProcessus(), vehicule?: Combatant): { skillId: string; gate: 'peur' | 'sensible' | 'enMarche' }[] {
  return collectionDuCatalogue('skills', cat).flatMap(({ id, combatSubstitute: sub }) => {
    if (!sub || (sub.role !== 'lesDeux' && sub.role !== role) || !possesses(self, { id }, cat)) return [];
    if (sub.joueLAction && !influenceOuverte(self, sub.joueLAction.id)) return [];
    const ouverte = sub.gate === 'enMarche' ? seDeplace(vehicule) && self.station === sub.station?.id
      : !!foe && (sub.gate === 'peur' ? fearsBy(foe, self, sub.peurDeLAction?.id) : sensibleAuCharme(self, foe, cat));
    return ouverte ? [{ skillId: id, gate: sub.gate }] : [];
  });
}
