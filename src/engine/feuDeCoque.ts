/**
 * LE FEU D'UNE COQUE, lu de ses pions et de sa table (`tables-de-coque.json › feu`) : ses foyers, ce qui les éteint et le
 * matériel de bord qui reste. PUR. MDG 13 l.586-601 ; EER 014 l.68-79, l.95-105 ; #7421
 */
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Id } from '../data/schemas/grammaire/ref';
import type { TrappingData } from '../data/schemas/trappings.types';
import { garanti } from '../lib/garanti';
import { tableDeLaCoque } from './shipBuild';
import { peutTenter } from './skills';
import type { Combatant } from './types';

/** La partie de la coque de chaque pion de feu. MDG 13 l.588 */
const lieuxEnFeu = (coque: Pick<Combatant, 'conditions'>): string[] =>
  coque.conditions.flatMap((c) => c.pionsLies?.flatMap((p) => p.emplacement ?? []) ?? []);

/** L'intensité du foyer `lieu` : ses pions. MDG 13 l.590 */
export const intensiteDuFoyer = (coque: Pick<Combatant, 'conditions'>, lieu: string): number => lieuxEnFeu(coque).filter((l) => l === lieu).length;

/** Les parties de `coque` qui brûlent. MDG 13 l.588 */
export const foyersDeLaCoque = (coque: Pick<Combatant, 'conditions'>): string[] => [...new Set(lieuxEnFeu(coque))];

/** Le feu que dit la table de `coque` ; `undefined` : elle ne prend pas feu. */
export const feuDeLaCoque = (coque: Combatant, cat: Catalogue) => tableDeLaCoque(coque, cat)?.feu;

/** Ce que la table de `coque` dit du foyer `lieu`. EER 014 l.68, l.95, l.105 */
export const particularitesDuFoyer = (coque: Combatant, lieu: string, cat: Catalogue) => feuDeLaCoque(coque, cat)?.foyers?.find((f) => f.localisation.id === lieu);

/** Un objet de bord, ce qu'il éteint, et les usages qui lui restent, un par pièce hors du feu. EER 014 l.79, l.115 */
export interface MaterielDeBord { objet: Id<'trapping'>; extinction?: TrappingData['extinction']; usages: number; total: number; restants: number }

/** Le matériel de bord de `coque` (`vehicles.json › materiel`), à l'usure `materielUse`. EER 014 l.79, l.115 */
export const materielDeBord = ({ creatureId, materielUse }: Pick<Combatant, 'creatureId' | 'materielUse'>, cat: Catalogue): MaterielDeBord[] =>
  (entreeDe('vehicles', creatureId, cat)?.materiel ?? []).map(({ objet, count: nombre }) => {
    const { extinction } = garanti(entreeDe('trappings', objet.id, cat), objet.id, 'matériel de bord');
    const usages = extinction?.usages ?? 1;
    const total = nombre * usages;
    return { objet: objet.id, extinction, usages, total, restants: Math.max(0, total - (materielUse?.[objet.id] ?? 0)) };
  });

/** Un geste contre le foyer `lieu` : avec l'`objet` de bord, ou à mains nues, après le Test qui y mène (`acces`). */
export interface GesteDExtinction {
  cle: string;
  lieu: string;
  objet?: Id<'trapping'>;
  test: NonNullable<NonNullable<ReturnType<typeof feuDeLaCoque>>['aMainsNues']>;
  acces?: GesteDExtinction['test'];
}

/** Les gestes d'extinction que `acteur` peut tenter à bord de `coque`, le foyer le plus vif d'abord. EER 014 l.79, l.105 ;
 *  MDG 13 l.588 */
export function gestesDExtinction(coque: Combatant, acteur: Combatant, cat: Catalogue): GesteDExtinction[] {
  const mains = feuDeLaCoque(coque, cat)?.aMainsNues;
  const moyens: Pick<GesteDExtinction, 'objet' | 'test'>[] = [
    ...materielDeBord(coque, cat).flatMap(({ objet, extinction, restants }) => (extinction && restants ? [{ objet, test: { skill: extinction.skill, characteristic: extinction.characteristic, difficulty: extinction.difficulty } }] : [])),
    ...(mains ? [{ test: mains }] : []),
  ];
  return foyersDeLaCoque(coque).sort((a, b) => intensiteDuFoyer(coque, b) - intensiteDuFoyer(coque, a)).flatMap((lieu) => {
    const acces = particularitesDuFoyer(coque, lieu, cat)?.acces;
    if (acces && !peutTenter(acteur, acces, cat)) return [];
    return moyens.filter(({ test }) => peutTenter(acteur, test, cat))
      .map((m) => ({ ...m, cle: `${lieu}/${m.objet ?? 'mains'}`, lieu, ...(acces ? { acces } : {}) }));
  });
}
