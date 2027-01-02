/** Les dés qu'un lancement de Sort tire hors de son Test : ses Vents, ceux du lieu, ceux de la Tempête. */
import { windsModFromRoll } from '../../engine/windsOfMagic';
import { garanti } from '../../lib/garanti';
import type { FragmentDeTables, PartDeTable } from '../tablesPosees';
import { poserLIncantationRetenue } from './incantation';
import { gonflerLeSort, retenirLAxe } from './tempeteDuSort';

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['ventsDuLancement', 'deDuLieuAuLancement', 'axeDeLaTempete', 'drDeLaTempete'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    ventsDuLancement: (get, set, step) => {
      const { roll } = garanti(step.table?.result, step.id, 'Vents tirés');
      poserLIncantationRetenue(get, set, step, { vents: { roll, mod: windsModFromRoll(roll, get().catalogue) } });
      return undefined;
    },
    // VDM 87 l.63, l.69
    deDuLieuAuLancement: (get, set, step) => {
      const de = garanti(step.de?.result, step.id, 'dé du lieu').total;
      poserLIncantationRetenue(get, set, step, { desDuLieu: { [garanti(step.meta?.phenomene, step.id, 'phénomène')]: de } });
      return undefined;
    },
    // VDM 85 l.103
    axeDeLaTempete: (get, set, step) => {
      const de = step.de?.result?.total;
      return de === undefined ? undefined : void retenirLAxe(get, set, de);
    },
    drDeLaTempete: (get, set, step) => {
      const de = step.de?.result?.total;
      return de === undefined ? undefined : { applique: gonflerLeSort(get, set, de) };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
