/** LES MISES À JOUR DE LA FORCE DU VENT d'une journée de mer ou de fleuve, à la porte. MDG 63 l.108 ; MSRC 28 l.5 */
import { basculesDeForce } from '../engine/forceDuVent';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import type { CascadeStep } from './pendings/cascade';
import { dieStep } from './etapesSansTest';
import type { BuiltCascadeStep } from './stepBrand';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['vent-variable', 'vent-variable-direction'] as const;
const [VENT_VARIABLE, SENS_DU_VENT] = GENRES_D_ETAPE;

/** Les mises à jour d'un jour de navigation : leur dé, le résultat qui change la force et leur nombre. MDG 63 l.108 ; MSRC 28 l.5 */
type MisesAJourDuVent = Pick<Catalogue['river-navigation.json'], 'windTickDie' | 'windTickThreshold' | 'windTicksPerDay'>;

/** Les mises à jour du jour, un dé chacune, qui changent la force jusqu'au seuil. MDG 63 l.108 ; MSRC 28 l.5 */
export const etapeDuVentVariable = ({ windTickDie: de, windTickThreshold: seuil, windTicksPerDay: tirages }: MisesAJourDuVent): BuiltCascadeStep => garanti(dieStep({
  id: VENT_VARIABLE, kind: VENT_VARIABLE, worldOwner: true, icon: 'voyage/vague', label: t('step.windChange', { seuil }),
  spec: { ...de, n: de.n * tirages }, chacunSous: seuil, unite: t('step.windChange.unite'),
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
      if (!n) return undefined;
      // Autant de chances de forcir que de faiblir. MDG 63 l.108 ; MSRC 28 l.5
      const { sides } = garanti(step.de, step.id, 'dé des mises à jour').spec, seuil = sides / 2;
      return { insert: [garanti(dieStep({
        id: SENS_DU_VENT, kind: SENS_DU_VENT, worldOwner: true, icon: 'voyage/vague', label: t('step.windRise', { seuil }),
        spec: { n, sides }, chacunSous: seuil, unite: t('step.windRise.unite'),
      }), step.id, 'sens des changements du vent')] };
    },
    [SENS_DU_VENT]: () => {},
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
