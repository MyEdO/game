import { lieuDuGroupe } from '../worldMap';
import { fretDuLieu } from '../etatsDesLieux';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../../engine/catalogueDu';
import type { PrixSansTirage } from '../../data/schemas/grammaire/mecanique/valeursDOp';
import type { IdDeHeros } from '../designations';
import { toBrass, toMoney, priceToMoney } from '../../engine/money';
import type { ActivityDef } from '../../engine/equipageDEtape';
import { resoudreLePrix } from '../bourseFlow';
import { bourseOf } from '../../engine/bourse';
import { garanti } from '../../lib/garanti';
import type { EtatDInterlude } from './etat';
import type { CompositionDActivite } from './composition';
import { bornesDeLaMise, possessionAuChoix } from './objetCompose';
import { joueUneMise } from './cibles';
import { herosDe } from './etat';
import { coutDeReputation } from './periode';
import { rembourseLaDette, detteDuPreneur } from './entreprises';

/** Le prix, en sous de cuivre, du navire `vehicule` du catalogue. Lustria 88 l.33 */
export const prixDuNavire = (vehicule: string, cat: Catalogue): number =>
  toBrass(priceToMoney(garanti(entreeDe('vehicles', vehicule, cat)?.purchase?.price, vehicule, 'prix du navire à construire')));

/** Les bornes du montant de la composition `c` de `def` prise par `heroId` : la mise de l'expédition (`bornesDeLaMise`),
 *  la dette de l'Entreprise du preneur qu'elle rembourse, d'un sou à toute la dette, ou le fret qui rabat le prix du navire
 *  choisi, de 0 au fret du lieu du groupe et au plus que le prix du navire n'en couvre ; `undefined` sans montant à
 *  choisir ; la mise du jeu, d'un sou à toute sa bourse. Lustria 88 l.33, l.76 ; ADE3 07 l.15 ; DSLF 040 l.17 */
export function bornesDuMontant(s: EtatDInterlude, heroId: string, def: ActivityDef, c: Pick<CompositionDActivite, 'possession'>): { min: number; max: number } | undefined {
  const mise = bornesDeLaMise(def);
  if (mise) return mise;
  if (joueUneMise(def)) return { min: 1, max: toBrass(bourseOf(garanti(herosDe(s, heroId), heroId, 'preneur'))) };
  if (rembourseLaDette(def)) {
    const dette = detteDuPreneur(s, heroId);
    return dette ? { min: 1, max: dette.montant } : undefined;
  }
  const rabais = possessionAuChoix(def)?.fretEnRabais;
  const ici = lieuDuGroupe(s);
  if (!rabais || c.possession === undefined) return undefined;
  const parUnite = toBrass(toMoney(rabais.parUnite));
  return { min: 0, max: Math.min(ici ? fretDuLieu(s, ici.id, rabais.cargo.id) : 0, Math.floor(prixDuNavire(c.possession, catalogueDu(s)) / parUnite)) };
}

/** Les apports, en sous de cuivre, que paient leurs héros à la prise d'une entrée composée qui finance une Entreprise
 *  (`conclureLaPrise`, `payWithAllocation`). ADE3 06 l.24 ; ADE3 08 l.7 */
export interface AllocationDeLaComposition { debits: Record<IdDeHeros, number> }

/** Le prix de l'entrée d'offre `def` que paie le héros `heroId`, une part de son établissement (`deLEntreprise`) et le maximum de ses
 *  revenus (`revenuMax`) lus à l'état. LDB 23 l.226-232 ; CRB 048 l.188 ; DSLF 059 l.17-25 */
export function prixDeLActivite(s: EtatDInterlude, heroId: string, { id, price }: Pick<ActivityDef, 'id'> & { price: NonNullable<ActivityDef['price']> }): PrixSansTirage {
  const { montant } = price;
  if ('revenuMax' in montant) return { ...price, montant: { brass: coutDeReputation(s, garanti(herosDe(s, heroId), heroId, 'preneur'), id) } };
  return { ...price, montant: 'deLEntreprise' in montant ? { brass: toBrass(resoudreLePrix(s, { ...price, montant }, heroId).montant) } : montant };
}
