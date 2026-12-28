/**
 * LES SORTS DE FIXTURE d'un fichier de test : chacun déclare ses champs, à id de fixture, et le fichier les pose au
 * registre des sorts par le seam d'écriture pour chacun de ses tests (`poserLeDataset`), le registre livré restauré après.
 */
import type { SpellData } from '../data';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import type { EntreeVivante } from '../data/schemas/datasets';
import type { Jeu } from './etat';
import { actorIn } from './monde/combatants';
import { avanceEtapeCascade } from './cascade.testkit';
import { garanti } from '../lib/garanti';

/** Un Sort d'arcane de fixture nommé `nom` (NI 0, Instantané, sans effet) que `champs` complète. */
export const sortDeTest = (nom: string, champs: Partial<SpellData> = {}): EntreeVivante<SpellData> => ({
  id: idDeFixture('spell', nom), type: 'spells', label: nom, ecole: 'sort', subType: null, famille: 'arcane', cn: 0,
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
  range: { kind: 'distance', value: { charOf: 'force-mentale' }, unite: 'm' },
  target: { kind: 'area', span: 'diameter', metres: { bonusOf: 'force-mentale' } },
});

/** Le dé d'un Test de cible `cible` qui réussit à `dr` DR (borné aux dizaines de la cible), jamais un double. LDB 12 l.90-94 */
const deReussiA = (cible: number, dr: number): number => {
  const dizaines = Math.floor(cible / 10) - Math.min(dr, Math.floor(cible / 10));
  return dizaines ? dizaines * 10 : 2;
};

/** Joue des Rounds de Focalisation de `spellId` par `lanceurId` (`focaliserLeSort`, puis l'étape de la cascade jouée au dé
 *  qui ajoute le plus de DR sans dépasser le reste, `deReussiA`) jusqu'à une réserve d'au moins `dr` DR. LDB 46 l.128-132 */
export function focaliserJusquA(get: () => Jeu, lanceurId: string, spellId: string, dr: number): void {
  const reserve = () => actorIn(get(), lanceurId)?.focus?.dr ?? 0;
  for (let round = 0; reserve() < dr; round++) {
    if (round === 20) throw new Error(`focaliserJusquA : ${lanceurId} n’atteint pas ${dr} DR sur ${spellId}`);
    get().focaliserLeSort(lanceurId, spellId);
    if (!get().pendingCascade) throw new Error(`focaliserJusquA : ${lanceurId} ne peut focaliser ${spellId}`);
    const reste = dr - reserve();
    avanceEtapeCascade(get, (e) => deReussiA(garanti(e.target, e.id, 'cible de la Focalisation'), reste));
  }
}
