/** LES MISES À JOUR DE LA FORCE DU VENT d'une journée de mer ou de fleuve, à la porte. MDG 63 l.108 ; MSRC 28 l.5 */
import { basculesDeForce } from '../engine/forceDuVent';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import type { CascadeStep } from './pendings/cascade';
import { dieStep } from './etapesSansTest';
import type { BuiltCascadeStep } from './stepBrand';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['vent-variable', 'vent-variable-direction'] as const;
const [VENT_VARIABLE, SENS_DU_VENT] = GENRES_D_ETAPE;

const FACES = 10;
const FACES_QUI_FORCISSENT = 5;

/** Les `tirages` mises à jour du jour, un d10 chacune, qui changent la force sous `seuil`. MDG 63 l.108 ; MSRC 28 l.5 */
export const etapeDuVentVariable = (seuil: number, tirages: number): BuiltCascadeStep => garanti(dieStep({
  id: VENT_VARIABLE, kind: VENT_VARIABLE, worldOwner: true, icon: 'voyage/vague', label: t('step.windChange', { seuil }),
  spec: { n: tirages, sides: FACES }, chacunSous: seuil, unite: t('step.windChange.unite'),
}), VENT_VARIABLE, 'mises à jour de la force du vent');

/** La force de l'échelle `forces` au terme des mises à jour jouées dans `steps`, partie de `veille`. */
export function forceDuJour<F extends string>(forces: readonly F[], veille: F, steps: readonly CascadeStep[]): F {
  const total = garanti(steps.find((s) => s.kind === VENT_VARIABLE)?.de?.result, VENT_VARIABLE, 'mises à jour jouées').total;
  const forcit = steps.find((s) => s.kind === SENS_DU_VENT)?.de?.result?.rangs ?? [];
  return basculesDeForce(forces, veille, Array.from({ length: total }, (_, rang) => forcit.includes(rang)));
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    [VENT_VARIABLE]: (_get, _set, step) => {
      const n = step.de?.result?.total;
      return n ? { insert: [garanti(dieStep({
        id: SENS_DU_VENT, kind: SENS_DU_VENT, worldOwner: true, icon: 'voyage/vague', label: t('step.windRise', { seuil: FACES_QUI_FORCISSENT }),
        spec: { n, sides: FACES }, chacunSous: FACES_QUI_FORCISSENT, unite: t('step.windRise.unite'),
      }), step.id, 'sens des changements du vent')] } : undefined;
    },
    [SENS_DU_VENT]: () => {},
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
