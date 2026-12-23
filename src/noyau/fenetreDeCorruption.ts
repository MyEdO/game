/**
 * LA FENÊTRE DE L'EXPOSITION À LA CORRUPTION EN DONNÉES — la nature de l'Influence que le joueur tranche quand la
 * source ne l'impose pas (LDB 19 l.29) : chaque nature offerte avec la cible du Test qu'elle ouvre, montée par la
 * ligne que le résolveur jette (`ligneDuTestNomme`), et la raison qui la ferme. Lecteur PUR.
 */
import type { RaisonDuRefus } from '../engine/journal';
import type { Jeu } from './etat';
import { seuilDeReussite } from '../engine/tests';
import { gesteDuReglage, type ChoixNomme } from './reglages';
import { porteurParId } from './monde/combatants';
import { libelleDuReglage } from './libelles';
import { fermetureDuReglage, ligneDuTestNomme } from './rollFlowSpecs';
import { NATURES_D_INFLUENCE, type NatureDInfluence } from '../data/schemas/grammaire/valeurs';
import { testDExposition } from './corruptionFlow';
import { catalogueDu } from '../engine/catalogueDu';
import { refLabel } from '../data/schemas/catalogue/libelles';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';

/** Une nature offerte : la valeur du choix, la cible de son Test (`ligneDuTestNomme`) et la Compétence qu'il teste. */
export type OptionDeNature = { valeur: NatureDInfluence; libelle: string; refus: RaisonDuRefus | null; cible: number; competence: string };

/** Le choix de la nature de l'Influence, chaque option avec sa cible. */
export type ChoixDeNature = Omit<ChoixNomme<NatureDInfluence>, 'options'> & { options: OptionDeNature[] };

/** Pourquoi la nature de l'exposition en attente ne se règle plus, `null` si elle s'offre. La fermeture est celle que
 *  `jetRegler` applique (`fermetureDuReglage`). Le choix n'existe qu'en exposition à nature ouverte
 *  (`fenetreDeCorruption`). */
export function refusDeLaNature(s: Jeu): RaisonDuRefus | null {
  const f = fermetureDuReglage(() => s, 'corruption', 'nature');
  return f ? { motif: 'jetFerme', fermeture: f } : null;
}

/** La fenêtre de l'exposition en attente : le choix de la nature (`jetRegler('corruption', 'nature', …)`), `null` au seuil, sous une
 *  nature imposée par la source ou sans porteur ; `null` sans Corruption en attente. LDB 19 l.29, l.70 */
export function fenetreDeCorruption(s: Jeu & Partial<CatalogueDeLaPartie>): { nature: ChoixDeNature | null } | null {
  const pc = s.pendingCorruption;
  if (!pc) return null;
  const heros = porteurParId(s, pc.heroId);
  if (pc.kind === 'seuil' || pc.natureFixee || !heros) return { nature: null };
  const cat = catalogueDu(s);
  return {
    nature: {
      geste: gesteDuReglage('corruption', 'nature'),
      libelle: libelleDuReglage('corruption', 'nature', cat),
      choisie: pc.nature ?? null,
      options: NATURES_D_INFLUENCE.map((cle) => {
        const { test } = testDExposition(cle, pc.difficulteFixee, cat);
        return { valeur: cle, libelle: test.label, competence: refLabel('skills', test.skill, undefined, cat), cible: seuilDeReussite(ligneDuTestNomme(heros, test, cat), undefined, cat), refus: refusDeLaNature(s) };
      }),
    },
  };
}
