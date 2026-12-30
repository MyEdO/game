import { chargeDuNavireDeCampagne } from '../carriers';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import type { ModLine } from '../../engine/combat';
import { RULE_REF } from '../../engine/ruleRefs';
import { effectiveChar } from '../../engine/characteristics';
import { strandingPenaltyLine } from '../../engine/seaPerils';
import type { Combatant } from '../../engine/types';
import type { Get } from '../flowTypes';
import { composeRollLabel } from '../libellesDeJet';
import { monoStep } from '../rollSeam';
import type { BuiltCascadeStep } from '../stepBrand';
import { t } from '../../i18n';
import { activeSeaPrecipitation } from './journal';

/** Pénalité du Test de Force de dégagement d'un ÉCHOUAGE (MDG 67 l.9), dérivée au jet de
 *  `strandingPenalty` : Encombrement du navire + de sa cargaison. */
function seaStrandingPenalty(get: Get): ModLine[] {
  const { vessel, catalogue } = get();
  const shipEnc = entreeDe('vehicles', vessel?.vehicleId, catalogue)?.enc ?? 0;
  const cargoEnc = chargeDuNavireDeCampagne(get(), catalogue);
  const line = strandingPenaltyLine(shipEnc, cargoEnc, RULE_REF['echouer-en-mer']);
  return line ? [line] : [];
}

/** Étape MONO « Dégagement » (Test de Force, #444) d'un Échouage, aux malus `seaStrandingPenalty`. `undefined` = aucun PJ
 *  éligible à la Force. MDG 67 l.7-9 */
export function etapeDeDegagement(get: Get): BuiltCascadeStep | undefined {
  const test = { characteristic: 'force' as const };
  return monoStep({
    id: 'mer-degagement', kind: 'mer-degagement', icon: 'voyage/reparer',
    label: composeRollLabel(undefined, t('sv.degagement'), test, get().catalogue),
    difficulty: 'intermediaire',
    groupe: { membres: get().party }, test, ligne: { surLaCible: seaStrandingPenalty(get), pont: activeSeaPrecipitation(get) },
    stake: stakeRef('voyage', 'mer-degagement', undefined, get().catalogue),
  }, get().catalogue);
}

/** Ligne du Test du VAISSEAU (MDG 54 l.59, MDG 62 l.15, l.38) : l'Endurance de la coque, tenue par le
 *  porteur MONDE de `monoStep`. */
export function ligneDuVaisseau(hull: Combatant, cat: Catalogue) {
  return { test: { characteristic: 'endurance' as const }, valeur: effectiveChar(hull, 'endurance', cat) };
}
