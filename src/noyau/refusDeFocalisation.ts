/** Le refus de focaliser un Sort, lu par le joueur et par l'IA. LDB 46 l.131-135 */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import { aUnNi } from '../engine/grimoire';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { auDomaineDeFocalisation, focusSkillFor, reserveDUnAutreVent } from '../engine/magic';
import { canauxDuSort, castBlockedBy, isArcaneSpell, type SpellLike } from '../engine/canauxDeMagie';
import { nomDe } from '../engine/nom';
import type { Combatant } from '../engine/types';

/** Le refus de focaliser `spell` faute de la Focalisation du Domaine où `lanceur` le lance ; `null` s'il l'a.
 *  LDB 46 l.133 ; HEPG 35 l.29 */
function refusSansFocalisation(lanceur: Combatant, spell: SpellLike & { id: string }, cat: Catalogue): RaisonDuRefus | null {
  if (focusSkillFor(lanceur, auDomaineDeFocalisation(lanceur, spell, cat), cat)) return null;
  const canaux = canauxDuSort(lanceur, spell, cat);
  return { motif: 'noFocusSkill', qui: nomDe(lanceur), sort: { id: spell.id }, ...(canaux.length ? { canaux } : {}) };
}

/** Raison pour laquelle `lanceur` ne peut pas focaliser `spell`, sinon `null`. Lue par la gate `sort-focalisable`,
 *  `focaliserLeSort` hors combat et l'offre de l'IA (`buildAiInput`). LDB 46 l.131-135 ; LDB 09 l.30 ; VDM 10 l.131, VDM 12 l.207, l.260, l.350 ; VDM 98 l.37 */
export function refusDeFocalisation(lanceur: Combatant, spell: SpellLike & { id: string }, cat: Catalogue): RaisonDuRefus | null {
  if (!isArcaneSpell(spell)) return { motif: 'spellNotFocusable' };
  if (!aUnNi(spell, cat)) return { motif: 'rituelNoFormula', sort: { id: spell.id } };
  const sansCompetence = refusSansFocalisation(lanceur, spell, cat);
  if (sansCompetence) return sansCompetence;
  const bloque = castBlockedBy(lanceur, 'focalisation', cat, spell.id);
  if (bloque) return { motif: 'focusBlocked', par: dataLabel(bloque) };
  const vent = reserveDUnAutreVent(lanceur, auDomaineDeFocalisation(lanceur, spell, cat), cat);
  return vent ? { motif: 'reserveDUnAutreVent', vent: dataLabel(vent) } : null;
}
