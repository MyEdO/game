import type { ItemInstance, MentionDuPorteur } from '../types';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { estDotationDObjet, estDotationDArgent, estMention } from '../../data/schemas/catalogue/objets';
import type { TrappingRef, ObjetDeCatalogue } from '../../data/schemas/grammaire/reference';
import { rollDice } from '../dice';
import type { DiceSpec, RNG } from '../dice';
import { compteDeLaDotation, sommeTiree } from '../possessionGrants';
import { resolveTrappingChoices } from '../trappingChoices';
import type { ChoixDeDotation } from '../trappingChoices';
import type { Money } from '../money';
import { itemCapability } from '../capabilities';

/** Prépare les choix, quantités et valeurs des objets du profil avant leur remise. */
export function preparerLesObjetsDuCatalogue(
  dotations: readonly TrappingRef[],
  choix: ChoixDeDotation,
  rng: RNG,
  cat: Catalogue = catalogueDuProcessus(),
): DotationResolue[] {
  return resoudreLesDotations(resolveTrappingChoices(dotations, choix, cat).map(({ ref }) => ref).filter(estDotationDObjet), (de) => rollDice(de, rng)).objets;
}

/** Les dotations RÉSOLUES de `refs` (`resolveTrappingChoices`), `jet` rendant le total des dés d'une ref, dans cet ordre : le
 *  nombre de chaque objet, puis sa valeur ; les sommes d'argent ; le nombre de chaque mention, avec sa sorte
 *  d'établissement. LDB 06 l.256 ; EDO 79 l.15, l.38 */
export function resoudreLesDotations(refs: readonly TrappingRef[], jet: (de: DiceSpec, ref: TrappingRef) => number): { objets: DotationResolue[]; sommes: Money[]; mentions: MentionDuPorteur[] } {
  // Une spécialisation au choix laissée sans choix ne fait naître aucun objet. CRB 018 l.1385
  const comptes = refs.filter(estDotationDObjet).filter((dotation) => !dotation.choix).map((dotation) => ({
    dotation,
    ...(dotation.count === undefined ? {} : { n: compteDeLaDotation(dotation, (de) => jet(de, dotation)) }),
  }));
  const objets = comptes.map(({ dotation, ...compte }) => {
    const { id, spec, qualities, value: valeur, appearance: apparence, place } = dotation;
    return {
      ref: { id, ...(spec === undefined ? {} : { spec }), ...(qualities === undefined ? {} : { qualities }), ...(apparence === undefined ? {} : { appearance: apparence }), ...(place === undefined ? {} : { place }) },
      ...compte,
      ...(valeur === undefined ? {} : { valeur: sommeTiree(valeur, (de) => jet(de, dotation)) }),
    };
  });
  const sommes = refs.filter(estDotationDArgent).map((s) => sommeTiree(s, (de) => jet(de, s)));
  const mentions = refs.filter(estMention).map((m): MentionDuPorteur => ({ nature: m.nature, label: m.label, ...(m.sorte ? { sorte: { id: m.sorte.id } } : {}), ...(m.contact ? { contact: { id: m.contact.id } } : {}), nombre: compteDeLaDotation(m, (de) => jet(de, m)) }));
  return { objets, sommes, mentions };
}

/** Une dotation d'objet à compte RÉSOLU : `n` absent, un objet, la munition à la taille de son paquet ; `valeur`, la
 *  valeur tirée de chaque objet (`ItemInstance.valeurDeMarche`). */
export interface DotationResolue {
  ref: Pick<ObjetDeCatalogue, 'id' | 'spec' | 'qualities' | 'appearance' | 'place'>;
  n?: number;
  valeur?: Money;
}

/** Armure portée sur soi, hors armure de monture. */
export const estUneArmureDuPorteur = (i: ItemInstance): boolean => i.kind === 'armor' && !itemCapability(i, 'armureDeMonture');
