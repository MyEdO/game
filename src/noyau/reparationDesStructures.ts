/**
 * RÉPARER UNE STRUCTURE au calme : le Test du Métier de sa matière, ses heures de travail, réussi ou non, puis les Blessures que la réussite
 * lui rend, chaque dé à la porte. Dans le feu du combat, le geste qu'elle offre (`gesteDeReparation`). AA 77 l.38-41
 */
import { jouerFlowEntier } from './effets/marche';
import { groupeDUnSeul } from './jetDeGroupe';
import { dieStep } from './etapesSansTest';
import { accueilDuMonde } from './sequenceOuverte';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { formatDice } from '../engine/dice';
import { entreeDeCompte } from '../engine/journal';
import { nomDe } from '../engine/nom';
import { applyOps } from '../engine/ops';
import { travauxSur } from '../engine/reparationDesStructures';
import type { Combatant } from '../engine/types';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { pushStep } from './cascade';
import type { Get, Set } from './flowTypes';
import { usurerLesStructures } from './monde/scene';
import { structuresDressees } from './monde/structuresDeLaScene';
import type { CascadeStep } from './pendings/cascade';
import { idDansLaSequence, monoStep, ouvrirLEtape } from './rollSeam';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['reparationDeStructure', 'heuresDeReparation', 'blessuresDeStructure'] as const;

/** Le Test par lequel `porteur` répare `structure` au calme. AA 77 l.39 */
export function ouvrirLaReparation(get: Get, set: Set, porteur: Combatant, structure: Combatant): void {
  const { catalogue } = get();
  const { test: { skill, difficulty }, auCalme } = garanti(travauxSur(structure, false, catalogue), structure.id, 'travaux de la Structure');
  const etape = monoStep({
    id: idDansLaSequence(get, 'reparation-de-structure'), kind: 'reparationDeStructure', icon: 'voyage/reparer', label: t('step.reparationDeStructure', { structure: nomDe(structure) }),
    groupe: groupeDUnSeul(porteur), test: { skill }, difficulty, annulable: { par: porteur.id }, meta: { structureAReparer: structure.id },
    stake: stakeRef('flux', 'reparation-de-structure', { values: { heures: formatDice(auCalme.heures.dice), degats: formatDice(auCalme.blessures.dice) } }, catalogue),
  }, catalogue);
  if (etape) ouvrirLEtape(get, set, etape, t('step.reparationDeStructure', { structure: nomDe(structure) }));
}

/** La Structure que répare l'`etape`, à ses Blessures, et ses travaux. */
function chantierDe(get: Get, etape: CascadeStep) {
  const { scene, catalogue } = get();
  const structure = scene && structuresDressees(scene, catalogue).find((s) => s.id === etape.meta?.structureAReparer);
  const travaux = structure && travauxSur(structure, false, catalogue);
  return garanti(travaux && { structure, travaux: travaux.auCalme }, etape.id, 'Structure à réparer');
}

export const TABLES = {
  appliers: {
    reparationDeStructure: (get, set, etape) => {
      const { structure, travaux: { heures } } = chantierDe(get, etape);
      const de = dieStep({
        id: idDansLaSequence(get, 'heures-de-reparation'), kind: 'heuresDeReparation', icon: 'voyage/reparer', actorId: etape.actorId, label: t('step.heuresDeReparation', { structure: nomDe(structure) }),
        spec: heures.dice, meta: { structureAReparer: structure.id, ...(etape.result?.success ? { reussie: true as const } : {}) },
      });
      if (de) pushStep(set, de, accueilDuMonde);
    },
    heuresDeReparation: (get, set, etape) => {
      const { structure, travaux: { blessures } } = chantierDe(get, etape);
      const minutes = garanti(etape.de?.result, etape.id, 'dé des heures de travail').total * 60;
      jouerFlowEntier(get().avancerLeTemps(minutes));
      const de = etape.meta?.reussie && dieStep({
        id: idDansLaSequence(get, 'blessures-de-structure'), kind: 'blessuresDeStructure', icon: 'voyage/reparer', actorId: etape.actorId, label: t('step.blessuresDeStructure', { structure: nomDe(structure) }),
        spec: blessures.dice, meta: { structureAReparer: structure.id },
      });
      if (de) pushStep(set, de, accueilDuMonde);
      return { applique: [entreeDeCompte({ flux: 'voyage', quoi: 'travaux', minutes })] };
    },
    blessuresDeStructure: (get, set, etape) => {
      const { structure } = chantierDe(get, etape);
      const amount = garanti(etape.de?.result, etape.id, 'dé des Blessures rendues').total;
      const applique = applyOps(structure, [{ op: 'heal', amount, ouvrage: true }], { idNeuf: get().forgerUnId, auteurId: etape.actorId ?? null, catalogue: get().catalogue });
      const { scene } = get();
      if (scene && structure.structureEdge) set({ scene: usurerLesStructures(scene, [{ arete: structure.structureEdge, perdues: structure.wounds.max - structure.wounds.current }]) });
      return { applique };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
