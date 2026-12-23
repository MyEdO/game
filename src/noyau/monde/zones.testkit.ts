/** Les zones jouées par une suite sans séquence : ce que chacune fait à qui elle prend, ses dés tombés sur `rng`. */
import type { RNG } from '../../engine/dice';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { entreeDeSansObjet, type EntreeDuJournal } from '../../engine/journal';
import { nomDe } from '../../engine/nom';
import { opsAuxDes } from '../../engine/opsAuxDes.testkit';
import type { Combatant } from '../../engine/types';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { Pt } from './path';
import { priseDeLaTraversee, prisesDuRound, type BattleZone, type PriseDeZone } from './zones';

function jouerLaPrise({ zone, cible, caster, ops, drDIncantation, sansEffet }: PriseDeZone, rng: RNG, cat?: Catalogue): EntreeDuJournal[] {
  if (sansEffet) return [entreeDeSansObjet(nomDe(cible), sansEffet)];
  return opsAuxDes(cible, ops, { idNeuf: idsDeTest, caster, auteurId: zone.casterId ?? null, drDIncantation, label: zone.label, source: zone.source, catalogue: cat }, rng);
}

/** `mover` traverse les zones sans Test de traversée de `zones` par `path`. */
export const traverserLesZones = (zones: BattleZone[], mover: Combatant, path: Pt[], resolveCaster: () => Combatant | undefined, rng: RNG, cat?: Catalogue): EntreeDuJournal[] =>
  zones.flatMap((z) => {
    const prise = priseDeLaTraversee(z, mover, path, resolveCaster, null, cat);
    return prise && !prise.test ? jouerLaPrise(prise, rng, cat) : [];
  });

/** Un Round passe sur les occupants de `zones`. */
export const passerUnRoundDansLesZones = (zones: BattleZone[], combatants: Combatant[], rng: RNG, cat?: Catalogue): { entree: EntreeDuJournal; combatant: Combatant }[] =>
  zones.flatMap((z) => prisesDuRound(z, combatants, null, cat).flatMap((p) => jouerLaPrise(p, rng, cat).map((entree) => ({ entree, combatant: p.cible }))));
