/**
 * LE GAIN DES REVENUS (#7588) : le dé du Statut du héros, à la porte des jets, puis son crédit. Une étape pour les Revenus
 * d'une Activité d'interlude, crédités à sa clôture, et pour ceux d'une semaine de travail, crédités à la bourse.
 * LDB 08 l.105-120 ; CRB 048 l.143-155
 */
import type { Get, Set } from './flowTypes';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import type { BuiltCascadeStep } from './stepBrand';
import type { DiceSpec } from '../engine/dice';
import type { Combatant } from '../engine/types';
import { entreeDeFait, faitDArgent, type Applique } from '../engine/faits';
import { fromBrass } from '../engine/money';
import { nomDe } from '../engine/nom';
import { garanti } from '../lib/garanti';
import { t } from '../i18n';
import { creditBourse } from './bourseFlow';
import { dieStep, type DieStepSpec } from './etapesSansTest';
import { gardeDeDeuxJets, plusHaut } from './etapesATable';
import { idDansLaSequence } from './rollSeam';
import { deDuGain, gainAuTotal, type RevenusAPrendre } from './verdictsDInterlude/revenus';

/** Le gain `gain` que l'étape tire pour son porteur, et où il va : à la clôture de l'interlude, après le gaspillage, ou à la
 *  bourse. LDB 08 l.110-118 ; MyEdO/game#7009 */
export interface GainATirer { gain: RevenusAPrendre['gain']; credit: 'cloture' | 'bourse' }

const GAIN_DES_REVENUS = 'gainDesRevenus';

/** Prend les Revenus `r` de `h` : un gain certain se crédite, un gain à dé s'ouvre à la porte par `pousser`, deux dés jetés et
 *  le plus haut gardé quand la période le dit ; puis de même, sans doubler leur dé, ses gains illégaux. Rend ce qui s'écrit
 *  tout de suite. Salzenmund 71 l.95 ; LDB 10 l.289-296 */
export function prendreLeGain(
  get: Get, set: Set, h: Combatant, { gain, deuxFois, illegaux }: Pick<RevenusAPrendre, 'gain' | 'deuxFois' | 'illegaux'>, credit: GainATirer['credit'], pousser: (etape: BuiltCascadeStep) => void,
): Applique {
  return [gain, ...illegaux].flatMap((g, rang) => {
    const spec = deDuGain(g);
    if (!spec) return crediterLeGain(get, set, h, { gain: g, credit });
    const etape = etapeDuGain(get, h, spec, { gain: g, credit }, rang);
    pousser(garanti(deuxFois && !rang ? gardeDeDeuxJets(get, etape, h.id, { impose: plusHaut }) : dieStep(etape), h.id, 'dé des Revenus'));
    return [];
  });
}

const etapeDuGain = (get: Get, h: Combatant, spec: DiceSpec, revenusATirer: GainATirer, rang: number): DieStepSpec => ({
  id: `${idDansLaSequence(get, GAIN_DES_REVENUS)}-${rang}-${h.id}`, kind: GAIN_DES_REVENUS, label: t(rang ? 'if.deDesGainsIllegaux' : 'if.deDesRevenus', { name: nomDe(h) }), icon: 'ressource/bourse',
  spec, actorId: h.id, meta: { revenusATirer },
});

function crediterLeGain(get: Get, set: Set, h: Combatant, { gain, credit }: GainATirer, total?: number): Applique {
  const brass = gainAuTotal(h, gain, get().catalogue, total);
  const fait = faitDArgent(h, brass);
  if (credit === 'cloture') {
    const interlude = garanti(get().interlude, h.id, 'interlude des Revenus');
    const st = garanti(interlude.perHero[h.id], h.id, 'participant de l’interlude');
    set({ interlude: { ...interlude, perHero: { ...interlude.perHero, [h.id]: { ...st, revenueBrass: st.revenueBrass + brass } } } });
    return [{ sorte: 'differe', echeance: 'cloture', fait, nom: nomDe(h) }];
  }
  if (!brass) return [];
  creditBourse(get, set, h.id, fromBrass(brass));
  return [entreeDeFait(h, fait, { entite: { kind: 'activite', id: 'revenus' } })];
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [GAIN_DES_REVENUS] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    [GAIN_DES_REVENUS]: (get, set, step, hero) => {
      const charge = step.meta?.revenusATirer;
      return charge && hero && step.de?.result ? { applique: crediterLeGain(get, set, hero, charge, step.de.result.total) } : {};
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
