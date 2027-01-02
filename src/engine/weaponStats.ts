import type { ItemInstance, Weapon, WeaponRangeSpec, AmmoRangeMod, WeaponDamageSpec, Combatant, ReachValue } from './types';
import { avecSigne } from '../lib/avecSigne';
import type { TriggeredEffect } from './flowCore';
import { damageString } from './items/arme';
import { effectiveWeaponDamage, effectiveRange, improvisedProfile } from './weaponDamage';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { qualityRefLabel, refLabel } from '../data/schemas/catalogue/libelles';
import type { TrappingData } from '../data/schemas/trappings.types';
import { resolveQualities, type QualityCarrier } from './qualities/dispatch';
import { siegeMultiplier } from './structures';
import { t } from '../i18n';

/** Les Dégâts d'une arme dont le champ `damage` imprimé n'est pas la vérité inconditionnelle (#135) : `belier` (cap
 *  `ram`, ADE II 29 l.140, `repli`) ; `siege` (cap `siege`, ADE II 29 l.183, `mult`) ; `aLaTouche` (`onHitEffects` sans
 *  `damage`) ; `contre` (une clause de l'arme ou de ses qualités contre un Groupe). */
export type DegatsConditionnels = { genre: 'belier'; repli: WeaponDamageSpec } | { genre: 'siege'; mult: number } | { genre: 'aLaTouche' }
  | { genre: 'contre'; clause: NonNullable<TrappingData['contre']> };

/** Le profil mécanique d'une arme pour son porteur (hors Atouts et Défauts) : ses Dégâts, leur formule et leur total
 *  résolu au Bonus de Force (`effectiveWeaponDamage`, « Spécial » → 0), `null` sans Dégâts ; sa Portée en mètres
 *  (`effectiveRange`) ; son Allonge, `null` pour une arme à Portée (LDB 62) ; ses
 *  Dégâts conditionnels (`degatsConditionnels`). */
export interface ProfilDArme {
  degats: { formule: WeaponDamageSpec; total: number } | null;
  portee: number | null;
  allonge: ReachValue | null;
  conditionnels: DegatsConditionnels[];
}

/** Ce que porte une arme ou une pièce dont on lit les Dégâts conditionnels. */
type PorteurDeDegats = QualityCarrier & Pick<TrappingData, 'contre'> & { damage?: WeaponDamageSpec | null; onHitEffects?: TriggeredEffect[] };

/** LDB 60 l.30-32 ; LDB 62 l.31 */
export function profilDArme(it: ItemInstance | Weapon, force: { bf: number; passif: number }, cat: Catalogue = catalogueDuProcessus()): ProfilDArme {
  const portee = effectiveRange(it.range, force.bf);
  return {
    degats: it.damage ? { formule: it.damage, total: effectiveWeaponDamage(it as Weapon, force, cat) } : null,
    portee,
    allonge: portee === null ? it.reach ?? null : null,
    conditionnels: degatsConditionnels(it as PorteurDeDegats, cat),
  };
}

/** Le profil `p` en texte, une part par stat : « Dégâts <formule> (<total>) », la Portée ou l'Allonge, puis la note
 *  de ses Dégâts conditionnels. */
export function weaponStatParts(p: ProfilDArme, cat: Catalogue = catalogueDuProcessus()): string[] {
  const note = noteDesConditionnels(p.conditionnels, cat);
  const spec = p.degats ? damageString(p.degats.formule) : '';
  return [
    ...(p.degats ? [t(spec === avecSigne(p.degats.total) ? 'ws.degatsFixes' : 'ws.degats', { spec, total: p.degats.total })] : []),
    ...(p.portee !== null ? [t('ws.portee', { m: p.portee })] : p.allonge ? [t('ws.allonge', { reach: p.allonge })] : []),
    ...(note ? [note] : []),
  ];
}

const armeDeBase: Weapon = { label: '', type: 'melee', damage: { plusBF: false, flat: 0 }, qualities: [] };

/** Cible SYNTHÉTIQUE « structure » — `siegeMultiplier` ne lit que `bodyShape` (`isStructure`) ; aucune
 *  structure réelle n'existe à l'affichage d'une fiche catalogue (Codex), hors combat. */
const SIEGE_TARGET = { bodyShape: 'structure' } satisfies Pick<Combatant, 'bodyShape'>;

/** ADE II 29 l.140/183 ; VDM 33 l.96 ; EER 010 l.539 ; EER 010 l.579 ; EER 093 l.33 */
export function degatsConditionnels(w: PorteurDeDegats, cat: Catalogue = catalogueDuProcessus()): DegatsConditionnels[] {
  const siegeMult = siegeMultiplier(w, SIEGE_TARGET, cat);
  const conditions: DegatsConditionnels[] = [];
  const qualites = resolveQualities(w, cat);
  if (qualites.some((r) => r.caps?.ram)) {
    conditions.push({ genre: 'belier', repli: improvisedProfile(armeDeBase, undefined, cat).damage });
  }
  if (siegeMult > 1) conditions.push({ genre: 'siege', mult: siegeMult });
  for (const clause of [w.contre, ...qualites.map((q) => q.data?.contre)]) if (clause) conditions.push({ genre: 'contre', clause });
  return conditions.length || w.damage || !w.onHitEffects?.length ? conditions : [{ genre: 'aLaTouche' }];
}

/** Les Dégâts conditionnels `conditions` en une note, `null` sans condition. */
export const noteDesConditionnels = (conditions: readonly DegatsConditionnels[], cat: Catalogue = catalogueDuProcessus()): string | null =>
  conditions.length
    ? conditions.map((c) => {
      switch (c.genre) {
        case 'belier': return t('ws.belier', { dmg: damageString(c.repli) });
        case 'siege': return t('ws.siege', { mult: c.mult });
        case 'aLaTouche': return t('ws.conditionnels');
        case 'contre': {
          const { onlyGroups, qualities: qualites, damageBonus } = c.clause;
          const gains = [...(qualites ?? []).map((q) => qualityRefLabel(q, cat)), ...(damageBonus ? [t('codex.fiche.degatsEnPlus', { n: avecSigne(damageBonus) })] : [])];
          return `${gains.join(', ')}${t('codex.op.modificateurDeTest.contre', { traits: onlyGroups.map((id) => refLabel('groups', { id }, undefined, cat)).join(t('codex.ou')) })}`;
        }
      }
    }).join(' · ')
    : null;

/** La note des Dégâts conditionnels de `w` (`degatsConditionnels`), `null` quand les Dégâts imprimés sont fidèles. */
export const conditionalDamageNote = (w: PorteurDeDegats, cat: Catalogue = catalogueDuProcessus()): string | null => noteDesConditionnels(degatsConditionnels(w, cat), cat);

/** Libellé d'AFFICHAGE d'une Portée NON résolue (catalogue : Codex/Marchand/Création, sans BF de porteur) :
 *  « 50 m » (mètres fixes) ou « BF×3 m » (formule de jet). null → pas de Portée. Pour les vues qui ne
 *  connaissent pas le porteur ; aux vues qui le connaissent (combat/fiche), résoudre via `effectiveRange`. */
export function rangeSpecLabel(range: WeaponRangeSpec | null | undefined): string | null {
  if (range == null) return null;
  return typeof range === 'number' ? `${range} m` : `BF×${range.bf} m`;
}

/** Libellé d'AFFICHAGE du modificateur de Portée d'une MUNITION : `{mult}` → « ×½ »/« ×¼ »/« ×k » (fraction
 *  de la Portée de l'arme) ; `{add}` → « +50 m »/« -10 m » (mètres ±). null → pas de modificateur. */
export function ammoRangeModLabel(mod: AmmoRangeMod | null | undefined): string | null {
  if (mod == null) return null;
  if ('facteur' in mod) {
    const frac: Record<number, string> = { 0.25: '¼', 0.5: '½', 0.75: '¾' };
    return `×${frac[mod.facteur] ?? mod.facteur}`;
  }
  return `${avecSigne(mod.add)} m`;
}
