/** Les zones jouées par une suite sans séquence : ce que chacune fait à qui elle prend, ses dés tombés sur `rng`. */
import type { RNG } from '../../engine/dice';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { entreeDeSansObjet, type EntreeDuJournal } from '../../engine/journal';
import { nomDe } from '../../engine/nom';
import { EMPTY_FLOW, spellEffectOps, type Flow, type FlowTest } from '../../engine/flowCore';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { opsAuxDes } from '../../engine/opsAuxDes.testkit';
import type { Combatant } from '../../engine/types';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { TIME_COST } from '../../engine/timeCost';
import type { Pt } from './path';
import { priseDeLaTraversee, prisesDuRound, type BattleZone, type PriseDeZone } from './zones';

/** Le `perRound` qui joue `ops` sur l'occupant. */
export const surLOccupant = (...ops: GameOp[]): Flow => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops } });

/** Le `onCross` qui joue `ops` à l'échec du Test `test`. */
export const traverseeGardee = (test: FlowTest, ...ops: GameOp[]): Flow => ({ kind: 'test', test, reussite: EMPTY_FLOW, echec: surLOccupant(...ops) });

function jouerLaPrise({ zone, cible, caster, flow, ctx, sansEffet }: PriseDeZone, rng: RNG, cat?: Catalogue): EntreeDuJournal[] {
  if (sansEffet) return [entreeDeSansObjet(nomDe(cible), sansEffet)];
  return opsAuxDes(cible, spellEffectOps(flow), { idNeuf: idsDeTest, caster, auteurId: zone.casterId ?? null, ...ctx, catalogue: cat }, rng);
}

/** `mover` traverse les zones sans Test de traversée de `zones` par `path`. */
export const traverserLesZones = (zones: BattleZone[], mover: Combatant, path: Pt[], resolveCaster: () => Combatant | undefined, rng: RNG, cat?: Catalogue): EntreeDuJournal[] =>
  zones.flatMap((z) => {
    const prise = priseDeLaTraversee(z, mover, path, resolveCaster, null, cat);
    return prise && prise.flow.kind !== 'test' ? jouerLaPrise(prise, rng, cat) : [];
  });

/** Un Round passe sur les occupants de `zones`. */
export const passerUnRoundDansLesZones = (zones: BattleZone[], combatants: Combatant[], rng: RNG, cat?: Catalogue): { entree: EntreeDuJournal; combatant: Combatant }[] =>
  zones.flatMap((z) => prisesDuRound(z, combatants, null, cat).flatMap((p) => jouerLaPrise(p, rng, cat).map((entree) => ({ entree, combatant: p.cible }))));

/** Les minutes que la zone `z` tient encore à l'heure `now`, sans fin pour une zone permanente. */
export const dureeEnMinutes = ({ duration: d }: Pick<BattleZone, 'duration'>, now: number): number =>
  (d.scale === 'rounds' ? d.left * TIME_COST.combatRound : d.scale === 'clock' ? d.until - now : Infinity);
