/**
 * LA CORRUPTION DES RÉGIONS : chaque nuit où Morrslieb est pleine, une région à la Saturation Extrême risque de se corrompre, et tire
 * ce que la corruption lui fait. VDM 85 l.29-35, l.52 ; EDO 84 l.9 ; MyEdO/game#8084
 */
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { findArcanePhenomenonById } from '../data/schemas/catalogue/arcanePhenomena';
import { dataLabel } from '../data/schemas/dataLabel';
import { catalogueDu } from '../engine/catalogueDu';
import { nuitsDePleineLune } from '../engine/clock';
import { palierCorrompu, peutSeCorrompre, rollArcaneTable } from '../engine/magicEnvironment';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import type { IdDeRegion } from '../lib/idDeLieu';
import { pushStep } from './cascade';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { saturationDeRegion } from './magieDuLieu';
import type { CascadeStep } from './pendings/cascade';
import type { BuiltCascadeStep } from './stepBrand';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import type { Region } from './worldMap';
import { accueilDuMonde } from './sequenceOuverte';
import { ouvrirAuSlotLibre } from './piloteDeCascade';
import { stepPrecision } from './libellesDeJet';
import { tableStep } from './etapesATable';
import { worldStep } from './etapesSansTest';

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['corruptionDeRegion', 'effetDeLaCorruption'] as const;

/** La région éprouvée, la nuit de son dé, et la minute où l'horloge s'arrête. */
export interface RegionEprouvee { region: IdDeRegion; nuit: number; jusqua: number }

const ICONE = 'magie/puissance';

/** Le dé de la première nuit de ]`depuis`, `jusqua`] où la région `region` peut se corrompre ; `undefined` sans une telle nuit. VDM 85 l.29 */
function epreuveDeLaRegion(s: Jeu & Partial<CatalogueDeLaPartie>, region: Region, depuis: number, jusqua: number): BuiltCascadeStep | undefined {
  const cat = catalogueDu(s), corruption = palierCorrompu(cat)?.corruption;
  if (!corruption || !region.magie || s.regionsCorrompues[region.id]) return undefined;
  const nuit = nuitsDePleineLune(corruption.astre.id, depuis, jusqua, cat).find((n) => peutSeCorrompre(garanti(saturationDeRegion(s, region, n), region.id, 'Saturation de la région'), cat));
  return nuit === undefined ? undefined : worldStep({
    id: `corruptionDeRegion-${region.id}-${nuit}`, kind: 'corruptionDeRegion', worldOwner: true, icon: ICONE, label: stepPrecision(t('step.corruptionDeRegion'), dataLabel(region.label)),
    cible: corruption.chance, verdict: { reussite: t('seuil.survient'), echec: t('seuil.evite') },
    stake: stakeRef('flux', 'corruption-de-region', { values: { chance: corruption.chance } }, cat), meta: { regionEprouvee: { region: region.id, nuit, jusqua }, differeLaSuite: true },
  });
}

/** Ouvre au monde les dés des nuits que l'horloge vient de passer depuis la minute `depuis`, région par région. VDM 85 l.29 */
export function eprouverLesRegions(get: Get, set: Set, depuis: number): void {
  const s = get();
  const des = (s.worldMap?.regions ?? []).flatMap((r) => epreuveDeLaRegion(s, r, depuis, s.gameTime) ?? []);
  if (des.length) ouvrirAuSlotLibre(get, set, () => { for (const de of des) pushStep(set, de, accueilDuMonde); });
}

/** La région dont l'étape `step` joue la corruption, son nom et ce que son dé attend encore. */
function regionDeLEtape(s: Jeu, step: CascadeStep) {
  const { region: id, ...reste } = garanti(step.meta?.regionEprouvee, step.id, 'région éprouvée');
  const region = garanti(s.worldMap?.regions?.find((r) => r.id === id), id, 'région de la carte');
  return { region, nom: dataLabel(region.label), ...reste };
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** VDM 85 l.29-35, l.52 */
    corruptionDeRegion: (get, set, step) => {
      const s = get(), cat = catalogueDu(s);
      const { region, nom, nuit, jusqua } = regionDeLEtape(s, step);
      if (!step.result?.success) {
        const suivante = epreuveDeLaRegion(s, region, nuit, jusqua);
        if (suivante) pushStep(set, suivante, accueilDuMonde);
        return undefined;
      }
      const id = region.magie?.corruption?.id ?? garanti(palierCorrompu(cat), region.id, 'palier corrompu').corruption.nature.id;
      const nature = garanti(findArcanePhenomenonById(id, cat), id, 'nature de la corruption');
      set({ regionsCorrompues: { ...s.regionsCorrompues, [region.id]: id } });
      for (let i = 1; nature.tableId && i <= (nature.draws ?? 0); i++) {
        const effet = tableStep({
          id: `${step.id}-effet-${i}`, kind: 'effetDeLaCorruption', worldOwner: true, icon: ICONE, label: stepPrecision(dataLabel(nature.label), nom),
          table: { tableId: nature.tableId.id }, stake: stakeRef('flux', 'effet-de-la-corruption-de-region', undefined, cat), meta: { regionEprouvee: step.meta?.regionEprouvee, differeLaSuite: true },
        });
        if (effet) pushStep(set, effet, accueilDuMonde);
      }
      return { applique: [{ sorte: 'corruptionDeRegion', region: nom, nature: dataLabel(nature.label) }] };
    },
    /** VDM 85 l.35, l.52 */
    effetDeLaCorruption: (get, _set, step) => {
      const s = get(), cat = catalogueDu(s), jet = step.table?.result?.roll;
      const { region, nom } = regionDeLEtape(s, step);
      const nature = findArcanePhenomenonById(s.regionsCorrompues[region.id], cat);
      if (jet === undefined || !nature?.tableId) return undefined;
      return { applique: [{ sorte: 'corruptionDeRegion', region: nom, nature: dataLabel(nature.label), effet: dataLabel(rollArcaneTable(nature.tableId.id, jet, cat).label) }] };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
