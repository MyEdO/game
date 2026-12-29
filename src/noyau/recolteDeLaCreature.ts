/** La récolte d'une créature du bestiaire. ZI 13 l.278-383 ; MyEdO/game#738 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { rareteDeLaCreature } from '../data/schemas/catalogue/porteurs';
import { harvestDangerSchema } from '../data/schemas/grammaire/valeurs/recolte';
import type { Dangerosite, HarvestProfile } from '../engine/harvest';
import { findTierEntry } from '../engine/tables';
import { garanti } from '../lib/garanti';
import { memoParIdentite } from '../lib/memoParIdentite';
import { spawnEnemy } from './monde/spawn';
import { sourceDeLaGraine } from './rollSeam';
import { valeurDuCombattant } from './valeurDuCombattant';

/** La dangerosité de la créature `id` par la valeur de son profil. */
function dangerositeParLaValeur(id: string, cat: Catalogue): Dangerosite {
  const valeur = garanti(valeurDuCombattant(spawnEnemy({ ref: id }, id, undefined, sourceDeLaGraine, undefined, cat), cat), id, 'valeur de la créature');
  const { seuilParDangerosite } = cat['recolte.json'];
  const paliers = harvestDangerSchema.options.map((danger) => ({ danger, seuil: seuilParDangerosite[danger] }));
  return garanti(findTierEntry(paliers, Math.max(0, valeur)), valeur, 'seuil de dangerosité').danger;
}

const profils = memoParIdentite((cat: Catalogue) =>
  memoParIdentite((creature: EntreeDuDataset<'creatures'>): HarvestProfile | undefined => {
    const rarity = rareteDeLaCreature(creature, cat);
    return rarity ? { rarity, danger: creature.harvest?.danger ?? dangerositeParLaValeur(creature.id, cat) } : undefined;
  }));

/** La rareté et la dangerosité de la créature `creatureId`, sa dangerosité imprimée d'abord ; `undefined` : elle ne se
 *  récolte pas. ZI 13 l.278-383 ; MyEdO/game#738 */
export function harvestProfileFor(creatureId: string | undefined, cat: Catalogue = catalogueDuProcessus()): HarvestProfile | undefined {
  const creature = entreeDe('creatures', creatureId, cat);
  return creature && profils(cat)(creature);
}
