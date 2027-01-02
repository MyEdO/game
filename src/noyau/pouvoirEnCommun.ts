/** Le pouvoir que des créatures du même type mettent en commun (`pouvoirEnCommun` d'un Trait) : chaque autre porteur à
 *  portée ajoute au Sort du focaliseur, seul d'entre eux à incanter ce Round. EDOC 105 l.17 */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { echelleDe } from '../geometry/grid';
import { porteeEnCases } from '../engine/grid';
import { valeurSansTirage } from '../engine/formule';
import { nomDe } from '../engine/nom';
import { traitALaCapacite } from '../engine/traits/dispatch';
import type { Combatant, LigneDeDR } from '../engine/types';
import { t } from '../i18n';
import type { Jeu } from './etat';
import { distanceDeCombat } from './monde/lineOfSight';
import { isOutOfAction } from '../engine/poseDesEtats';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { SpellLike } from '../engine/canauxDeMagie';

/** Le Trait de `c` qui met `spell` en commun, et ses semblables à portée ; `undefined` sans ce Trait ou pour un autre Sort. */
function misEnCommun(s: Pick<Jeu, 'battle' | 'scene'>, c: Combatant, spell: SpellLike, cat: Catalogue) {
  const trait = traitALaCapacite(c, 'pouvoirEnCommun', cat)?.id;
  const def = entreeDe('traits', trait, cat)?.capabilities?.pouvoirEnCommun;
  if (!trait || !def || !spell.id || !entreeDe('gods', def.dieu.id, cat)?.chaosSpells?.some((id) => id === spell.id)) return undefined;
  const portee = porteeEnCases(valeurSansTirage(def.radiusM, c, cat), echelleDe(s.scene));
  const semblables = (s.battle?.combatants ?? []).filter((x) => x.id !== c.id && x.creatureId === c.creatureId && !isOutOfAction(x, cat)
    && distanceDeCombat(s.scene, c, x, cat) <= portee);
  return { trait, max: def.max, semblables };
}

/** Ce que ses semblables ajoutent au Sort `spell` de `lanceur`. */
export function drDuPouvoirEnCommun(s: Pick<Jeu, 'battle' | 'scene'>, lanceur: Combatant, spell: SpellLike, cat: Catalogue): LigneDeDR[] {
  const commun = misEnCommun(s, lanceur, spell, cat);
  if (!commun?.semblables.length) return [];
  return [{ label: t('incantation.dr.pouvoirEnCommun', { n: commun.semblables.length }), dr: Math.min(commun.semblables.length, commun.max), famille: 'circonstance', ref: { category: 'traits', id: commun.trait } }];
}

/** Refus de `spell` à qui a prêté son pouvoir au focaliseur de ce Round. */
export function refusDuPouvoirPrete(s: Pick<Jeu, 'battle' | 'scene'>, lanceur: Combatant, spell: SpellLike, cat: Catalogue): RaisonDuRefus | null {
  const focaliseur = misEnCommun(s, lanceur, spell, cat)?.semblables.find((c) => c.incanteCeRound);
  return focaliseur ? { motif: 'pouvoirPrete', qui: nomDe(lanceur), a: nomDe(focaliseur) } : null;
}
