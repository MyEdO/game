/**
 * LES SORTS DE FIXTURE d'un fichier de test : chacun déclare ses champs, à id de fixture, et le fichier les pose au
 * registre des sorts par le seam d'écriture pour chacun de ses tests (`poserLeDataset`), le registre livré restauré après.
 */
import type { SpellData } from '../data';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import type { EntreeVivante } from '../data/schemas/datasets';

/** Un Sort d'arcane de fixture nommé `nom` (NI 0, Instantané, sans effet) que `champs` complète. */
export const sortDeTest = (nom: string, champs: Partial<SpellData> = {}): EntreeVivante<SpellData> => ({
  id: idDeFixture('spell', nom), type: 'spells', label: nom, ecole: 'sort', subType: null, family: 'arcane', cn: 0,
  range: null, target: null, duration: { kind: 'instant' }, desc: '', source: { book: 'livre-de-base', page: 1 }, ...champs,
} as EntreeVivante<SpellData>);

/** Pose `sorts` au registre des sorts, à côté des sorts livrés, pour chaque test du fichier. À appeler avant l'ouverture
 *  du banc, qui compose son catalogue sur le registre. */
export function poserLesSorts(...sorts: readonly EntreeVivante<SpellData>[]): void {
  poserLeDataset('spells', (livre) => [...livre, ...sorts]);
}

/** Un Projectile magique à Zone d'Effet : NI 4, (Force Mentale) mètres de portée, (Bonus de Force Mentale) mètres de
 *  diamètre. LDB 47 l.28 */
export const PROJECTILE_DE_ZONE = sortDeTest('projectile-de-zone', {
  label: 'Projectile de zone', cn: 4, missile: true,
  range: { kind: 'distance', value: { charOf: 'force-mentale' }, unit: 'm' },
  target: { kind: 'area', span: 'diameter', meters: { bonusOf: 'force-mentale' } },
});
