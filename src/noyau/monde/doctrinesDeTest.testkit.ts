/**
 * Les doctrines d'une fixture (MyEdO/game#5599) : une entrée de `doctrines.json` déclarée par le test, ses poids
 * complets posés par lui, son id frappé par `idDeFixture` ; le test la pose au seam du registre (`poserLeDataset`).
 */
import type { DoctrineData } from '../../data';
import type { PoidsDeDoctrine } from '../../data/schemas/defs/combat/doctrines';
import { idDeFixture } from '../../data/idDeFixture.testkit';

/** Les poids d'une fixture qui n'en dévie aucun. */
export const POIDS_DE_TEST: PoidsDeDoctrine = {
  damageDealt: 1, threat: 1, killSecure: 12, overkill: 100, flankRear: 4, coverGain: 3, highGround: 4, preferredRange: 5, approachDist: 0.2, dangerAvoid: 0.5, cohesion: 1.5, objectif: 3,
};

/** La doctrine de fixture `nom` : `POIDS_DE_TEST` déviés par `poids`, et son seuil de repli s'il est donné. */
export function doctrineDeTest(nom: string, poids: Partial<PoidsDeDoctrine> = {}, retreatBelow?: number): DoctrineData {
  return {
    id: idDeFixture('doctrine', nom), type: 'doctrines', label: nom, maison: 'Fixture de test.',
    poids: { ...POIDS_DE_TEST, ...poids }, ...(retreatBelow === undefined ? {} : { retreatBelow }),
  };
}
