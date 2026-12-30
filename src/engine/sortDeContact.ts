import type { SpellData } from '../data';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Echelle } from '../geometry/grid';
import { itemCapability } from './capabilities';
import { cannotDefend } from './porteeDUnTest';
import { isOutOfAction } from './poseDesEtats';
import { reachTiles } from './engagement';
import { overcastSourceOf } from './overcast';
import { effectivelyHostile } from './relations';
import { ancreDeLaZdE } from './spellRange';
import { isInanimate } from './structures';
import type { Combatant, Weapon } from './types';
import { objetSourceDeLArme } from './weaponLoad';

/** Ce qu'un Sort dit de son contact (`SpellData`). */
export type SortDeContact = Partial<Pick<SpellData, 'range' | 'target' | 'famille' | 'contactALaMain'>>;

/** Les armes de mêlée tenues par `c` dont l'objet porte `prolongeLeContact` et par lesquelles il établit le contact de
 *  `spell` : aucune quand le Sort le veut de la main (`contactALaMain`). VDM 10 l.103 ; VDM 73 l.15 ; CRB 071 l.87 */
export function armesDuContact(c: Combatant, spell: Pick<SortDeContact, 'contactALaMain'>): Weapon[] {
  if (spell.contactALaMain) return [];
  return c.weapons.filter((w) => {
    const objet = w.type === 'melee' ? objetSourceDeLArme(c, w) : undefined;
    return !!objet && itemCapability(objet, 'prolongeLeContact');
  });
}

/** La portée, en cases, du contact que `c` établit pour `spell` : celle de sa main ou de la plus longue des
 *  `armesDuContact`. LDB 46 l.108 ; VDM 10 l.103 */
export function porteeDuContact(c: Combatant, spell: Pick<SortDeContact, 'contactALaMain'>, echelle: Echelle): number {
  return Math.max(...[null, ...armesDuContact(c, spell)].map((w) => reachTiles(w, echelle)));
}

/** Le Test que `lanceur` doit réussir en combat pour toucher `cible` de son Sort `spell` : opposé à sa défense, ou simple
 *  contre qui ne se défend pas et contre l'allié que la règle `sort-de-contact` veut touché (`contactDeLAllie`) ;
 *  `undefined` quand le contact est acquis. LDB 46 l.108 ; LDB 16 l.113, l.135 ; CRB 070 l.35-37 ; CRB 067 l.13 */
export function testDuContact(lanceur: Combatant, cible: Combatant, spell: SortDeContact, cat: Catalogue = catalogueDuProcessus()): 'oppose' | 'simple' | undefined {
  if (spell.range?.kind !== 'touch' || ancreDeLaZdE(spell) || lanceur.id === cible.id || isOutOfAction(cible, cat) || isInanimate(cible)) return undefined;
  if (effectivelyHostile(lanceur, cible)) return cannotDefend(cible, cat) ? 'simple' : 'oppose';
  return overcastSourceOf(spell) === 'arcane' && entreeDe('regles', 'sort-de-contact', cat)?.contactDeLAllie ? 'simple' : undefined;
}
