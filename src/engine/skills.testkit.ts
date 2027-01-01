import { modificateursSociauxPsy } from './skills';
import type { SourcePsy } from './psychology';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { Combatant, montantAffiche } from './types';

/** Libellé lisible du malus psy social (pour la modale de Test), ou undefined si aucun. Ex. « Animosité −20 ». */
export function socialPsychLabel(tester: Combatant, envers: SourcePsy, cat: Catalogue = catalogueDuProcessus()): string | undefined {
  const m = modificateursSociauxPsy(tester, envers, cat);
  const parts = [...m.mods, ...m.modsDR, ...m.sources].map((l) => `${l.label} ${montantAffiche(l)}`);
  return parts.length ? parts.join(' · ') : undefined;
}
