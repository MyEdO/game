import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import type { Combatant } from '../engine/types';
import { maxEncumbrance, totalEncumbrance } from '../engine/items/charge';
import { mutationsComptees } from '../engine/corruption';
import { activeSymptoms } from '../engine/passifsDeMaladie';
import { afflictionsDe, isPsychAfflictionActive } from '../engine/psychology';
import { identiteDeCiblage, libelleDePsy, type NomDIndividu } from '../engine/psych/ciblage';

/** Une affliction du héros : `key` d'identité, `label` porteur du compte ou du degré. */
export interface SheetAlarm {
  key: string;
  label: string;
}

/** Afflictions qui entrent dans l'empreinte d'ouverture de la fiche. */
export function sheetAlarms(
  hero: Combatant,
  nomDIndividu: NomDIndividu | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): SheetAlarm[] {
  const out: SheetAlarm[] = [];

  const criticals = hero.criticalWounds ?? 0;
  if (criticals > 0) out.push({ key: 'critiques', label: `Critiques ${criticals}` });

  const corruption = hero.corruption ?? 0;
  if (corruption > 0) out.push({ key: 'corruption', label: `Corruption ${corruption}${hero.damned ? ' — DAMNÉ' : ''}` });

  for (const d of hero.diseases ?? []) {
    out.push({ key: `maladie-${d.id}`, label: refLabel('maladies', { id: d.id }, undefined, cat) });
  }
  for (const { inst, origine } of activeSymptoms(hero)) {
    if ('effet' in origine) out.push({ key: `symptome-${inst.symptomId}`, label: refLabel('symptoms', { id: inst.symptomId }, undefined, cat) });
  }

  const mutationList = mutationsComptees(hero);
  if (mutationList.length > 0) out.push({ key: 'mutations', label: `Mutations ${mutationList.length}` });

  const activeTraumasList = (hero.traumas ?? []).filter((t) => !t.cosmetic);
  if (activeTraumasList.length > 0) out.push({ key: 'traumas', label: `Séquelles ${activeTraumasList.length}` });

  for (const p of afflictionsDe(hero, cat)) {
    if (!isPsychAfflictionActive(p, cat)) continue;
    out.push({ key: `psych-${identiteDeCiblage(p.type, p.cible)}`, label: libelleDePsy(p.type, p.cible, nomDIndividu, cat) });
  }

  if (totalEncumbrance(hero, cat) > maxEncumbrance(hero, cat)) out.push({ key: 'surcharge', label: 'Surchargé' });

  return out;
}

/** Empreinte STABLE d'une liste d'alarmes (keys+labels joints, triés) : compare deux relevés
 *  indépendamment de l'ordre de production. */
export function alarmsFingerprint(alarms: SheetAlarm[]): string {
  return alarms
    .map((a) => `${a.key}:${a.label}`)
    .sort()
    .join('|');
}

/** L'empreinte des alarmes courantes du héros, celle que l'hôte retient comme VUE. */
export const empreinteDeFiche = (
  hero: Combatant,
  nomDIndividu: NomDIndividu | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): string => alarmsFingerprint(sheetAlarms(hero, nomDIndividu, cat));

/** La fiche s'ouvre-t-elle sur l'onglet État ? Oui ssi le héros porte une alarme et que leur empreinte
 *  diffère de l'empreinte `vue` (absente = jamais vue). */
export function atterritSurEtat(
  hero: Combatant,
  vue: string | undefined,
  nomDIndividu: NomDIndividu | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): boolean {
  const alarmes = sheetAlarms(hero, nomDIndividu, cat);
  return alarmes.length > 0 && alarmsFingerprint(alarmes) !== vue;
}
