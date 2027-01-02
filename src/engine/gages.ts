/** LDB 75 l.5 ; CRB 101 l.13 ; AA 74 l.186-206 ; MyEdO/game#5222 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Id } from '../data/schemas/grammaire/ref';
import type { FrancTireur } from '../data/schemas/grammaire/reference';
import { garanti } from '../lib/garanti';
import { BOURSE_TRAPPING_ID } from './bourse';
import { rangeeNommee } from '../data/schemas/catalogue/effectTables';
import { catalogueDu } from './catalogueDu';
import { dayIndex, semainesCompletes } from './clock';
import { valeurDeLEquipement } from './items/inventaire';
import { fromBrass, statusBudgetBrass, toBrass, type Money, type Status } from './money';
import type {
  Combatant,
  ItemInstance,
} from './types';

/** Combien de fois son Statut un engagé reçoit chaque semaine. CRB 101 l.13 */
const travauxParSemaine = (cat: Catalogue): number => garanti(entreeDe('regles', 'mercenaires', cat)?.travauxParSemaine, 'mercenaires', 'travaux rapides par semaine');

/** L'id commun de la table et de la règle optionnelle de la Conscience professionnelle. AA 74 l.186-206 */
export const CONSCIENCE_PROFESSIONNELLE = 'conscience-professionnelle';

/** Ce que la Conscience professionnelle `rangee` d'un employé change à son travail ; rien sans rangée, ou règle éteinte.
 *  AA 74 l.186-206 */
export function conscienceDe(rangee: string | undefined, cat: Catalogue = catalogueDuProcessus()) {
  if (rangee === undefined || !regle(CONSCIENCE_PROFESSIONNELLE, cat)) return undefined;
  return rangeeNommee(CONSCIENCE_PROFESSIONNELLE, rangee, cat)?.conscience;
}

/** La semaine de gages d'un engagé au Statut `statut`, à la part `gages-taux-pct` du barème et à celle que demande sa
 *  Conscience professionnelle (la rangée `conscience`). LDB 75 l.5 ; CRB 101 l.13 ; AA 74 l.200, l.202 */
export function gagesHebdo({ tier, standing }: Status, cat: Catalogue = catalogueDuProcessus(), conscience?: string): Money {
  const part = (conscienceDe(conscience, cat)?.paiePct ?? 100) / 100;
  return fromBrass(Math.round(travauxParSemaine(cat) * statusBudgetBrass(tier, standing) * part * regle('gages-taux-pct', cat) / 100));
}

/** La semaine de gages d'un engagé au Statut `statut` à qui l'on a promis `promis` sous de cuivre : la plus haute des deux.
 *  LDB 75 l.5 ; valeur maison MyEdO/game#5602 */
const gagesConvenus = (statut: Status, promis = 0, cat: Catalogue = catalogueDuProcessus(), conscience?: string): Money =>
  fromBrass(Math.max(toBrass(gagesHebdo(statut, cat, conscience)), promis));
/** `h`, à la tête de sa compagnie, sans contrat (`Combatant.gages`) ; un détaché garde le sien. LDB 75 l.5 ; MyEdO/game#7018 */
export function sansSesGages(h: Combatant): Combatant {
  if (!h.gages || h.gages.detacheDe !== undefined) return h;
  const { gages: _fini, ...libre } = h;
  return libre;
}

/** La semaine en cours à l'horloge `gameTime` (`semainesCompletes`). */
export const semaineCourante = (s: { gameTime: number; catalogue?: Catalogue }): number => semainesCompletes(dayIndex(s.gameTime), catalogueDu(s));

/** Le franc-tireur qu'est `h` : l'embauche de la créature dont il est né (`Combatant.creatureId`) ; `undefined` : il n'en
 *  est pas un. Seul lecteur de ce statut. MyEdO/game#5215 */
export function francTireur(h: Pick<Combatant, 'creatureId'>, cat: Catalogue): FrancTireur | undefined {
  const embauche = entreeDe('creatures', h.creatureId, cat)?.embauche;
  return embauche && 'refuse' in embauche ? embauche : undefined;
}

/** Ce que mange en une semaine `h` né d'une créature à prix fixe, que sa compagnie paie et que nul ne reçoit ; `undefined` : rien
 *  de plus que les siens. MyEdO/game#5215 */
export function rationDe(h: Pick<Combatant, 'creatureId'>, cat: Catalogue): Money | undefined {
  const embauche = entreeDe('creatures', h.creatureId, cat)?.embauche;
  return embauche && 'price' in embauche ? embauche.ration : undefined;
}

/** Chaque mutation que propose le plan de carrière de `h`, son prix en sous de cuivre, le double dès la deuxième qu'il en porte, et s'il la porte ; aucune d'un
 *  plan qui n'en propose pas. MyEdO/game#5215 */
export function mutationsDuPlan(h: Pick<Combatant, 'planDeCarriere' | 'mutations'>, cat: Catalogue): { id: Id<'mutation'>; prix: number; portee: boolean }[] {
  const offertes = entreeDe('plansDeCarriere', h.planDeCarriere, cat)?.mutations ?? [];
  const portees = (h.mutations ?? []).filter((m) => offertes.some((o) => o.mutation.id === m.id)).map((m) => m.id);
  return offertes.map(({ mutation, price }) => {
    const rang = portees.indexOf(mutation.id);
    return { id: mutation.id, prix: toBrass(price) * ((rang < 0 ? portees.length : rang) > 0 ? 2 : 1), portee: rang >= 0 };
  });
}

/** Ce que coûte l'engagé `h` au Statut `statut` : sa semaine, celle que fixe sa fiche de franc-tireur, ce qu'il mange (`rationDe`) ou celle de son Statut
 *  et de ce qu'on lui a promis, `promis` sous de cuivre (`gagesConvenus`) ; sa prime, due une fois, à son engagement, absente
 *  s'il est déjà à gages : les semaines que demande un franc-tireur, ou le prix de sa créature ou de son plan de carrière, celui de ses mutations (`mutationsDuPlan`), et la part
 *  `gages-equipement-pct` de la valeur de son équipement, Bourse exclue (`valeurDeLEquipement`) ; et son avance, sa première semaine et cette prime. LDB 75 l.5 ;
 *  MyEdO/game#5215 ; MyEdO/game#7875 */
export function contratDe(h: Pick<Combatant, 'creatureId' | 'conscience' | 'items' | 'gages' | 'planDeCarriere' | 'mutations'>, statut: Status, cat: Catalogue, promis?: number): { semaine: Money; prime?: Money; avance: Money } {
  const semaine = francTireur(h, cat)?.weekly ?? rationDe(h, cat) ?? gagesConvenus(statut, promis, cat, h.conscience);
  const embauche = entreeDe('creatures', h.creatureId, cat)?.embauche;
  const prix = embauche && 'price' in embauche ? embauche.price : entreeDe('plansDeCarriere', h.planDeCarriere, cat)?.price;
  const equipement = { items: h.items?.filter((i) => i.trappingId !== BOURSE_TRAPPING_ID) };
  const prime = h.gages ? 0
    : embauche && 'refuse' in embauche ? toBrass(semaine) * (embauche.semaines ?? 0)
      : (prix ? toBrass(prix) : 0) + mutationsDuPlan(h, cat).reduce((somme, m) => somme + (m.portee ? m.prix : 0), 0) + Math.round(valeurDeLEquipement(equipement, cat) * regle('gages-equipement-pct', cat) / 100);
  return { semaine, ...(prime && { prime: fromBrass(prime) }), avance: fromBrass(toBrass(semaine) + prime) };
}

/** L'objet `item` est-il au franc-tireur `h` qui le porte, et ne le quitte pas : son équipement propre
 *  (`ItemInstance.propreAuFranc`) ou sa Bourse ; faux pour ce qu'on lui a confié ou qu'il a ramassé, et pour tout autre
 *  porteur. MyEdO/game#5215 */
export const estIncessible = (h: Combatant, item: Pick<ItemInstance, 'trappingId' | 'propreAuFranc'>, cat: Catalogue): boolean =>
  !!francTireur(h, cat) && (!!item.propreAuFranc || item.trappingId === BOURSE_TRAPPING_ID);
