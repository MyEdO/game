import type { Combatant, ItemInstance } from '../types';
import { passifsPosesSur } from '../suspension';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue, EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import type { TrappingData } from '../../data/schemas/trappings.types';
import { matieresEmployees, prixDeLaFiche } from '../qualities/craftEconomy';
import { facteurDePrixDeLObjet } from '../size';
import { estMagique } from '../qualities/dispatch';
import { estIntacte, valeurDInstance } from '../harvest';
import { fromBrass, toBrass } from '../money';
import { garanti } from '../../lib/garanti';
import { itemCapability, objetsAuMonde } from '../capabilities';
import type { FabriqueDId } from '../fabriqueDId';
import type { SourceDuFait } from '../journal';
import { faitsParBien } from '../faits';
import type { Applique } from '../faits';
import { prixDeFicheDeLObjet, unitesDuLot } from './gabarit';
import { refusDOter } from './mecanisme';
import { encombrementPorte, totalEncumbrance } from './charge';
import { recomputeLoadout } from './armesDuPorteur';
import { armuresSansLeurDoublure } from './port';
import { poserLInventaire } from './pose';
import { rangerLesObjets } from './reception';
import { enEtatDeServir } from './etat';
import { matiereDuGroupe } from '../../data/schemas/catalogue/objets';

/** La part qui reste au lot `i`, son unité entamée comptée à ses doses restantes (`TrappingData.doses`). HEPG 09 l.150 */
export function partRestante(i: Pick<ItemInstance, 'trappingId' | 'dosesPrises' | 'qty'>, cat: Catalogue): number {
  const doses = i.dosesPrises && entreeDe('trappings', i.trappingId, cat)?.doses;
  return doses ? 1 - (i.dosesPrises ?? 0) / doses / unitesDeLObjet(i) : 1;
}

/** Le prix listé de l'objet `i` en sous de cuivre, pour son lot : son prix d'instance (`valeurDInstance`), sinon le prix de
 *  sa fiche `t` sous sa Fabrication et à sa Taille (`prixDeLaFiche`, `facteurDePrixDeLObjet`) et celui de ses matières ; 0 sans prix. LDB 60 l.11,
 *  l.42 ; ADE II 12 l.106 ; CRB 087 l.56 */
export function prixListeDeLObjet(i: Pick<ItemInstance, 'valeurDeMarche' | 'recolte' | 'qualities' | 'trappingId' | 'sizeFor' | 'spec' | 'dosesPrises' | 'qty'> & { enc?: number }, t: Pick<TrappingData, 'id' | 'price'> | undefined, cat: Catalogue = catalogueDuProcessus()): number {
  const propre = valeurDInstance(i, cat);
  if (propre) return toBrass(propre);
  const prix = t && prixDeLaFiche({ price: prixDeFicheDeLObjet(i, t, cat), qualities: i.qualities }, partRestante(i, cat) * facteurDePrixDeLObjet(i, cat), cat);
  return prix ? toBrass(prix) + matieresEmployees(i, cat).reduce((n, m) => n + m.prix, 0) : 0;
}

/** Unités que compte l'objet `it` : la quantité d'un paquet, sinon une. */
export const unitesDeLObjet = (it: Pick<ItemInstance, 'qty'>): number => it.qty ?? 1;

/** Unités en état de servir du trapping `trappingId` dans les inventaires de `porteurs`. */
export function unitesDuTrapping(porteurs: readonly { items?: readonly Pick<ItemInstance, 'trappingId' | 'qty' | 'destroyed' | 'horsDuMonde' | 'etat'>[] }[], trappingId: string | undefined, cat: Catalogue = catalogueDuProcessus()): number {
  return porteurs.reduce((n, c) => n + objetsAuMonde(c).filter((i) => (trappingId === undefined || i.trappingId === trappingId) && enEtatDeServir(i, cat)).reduce((u, i) => u + unitesDeLObjet(i), 0), 0);
}

/** L'objet `it` est-il de la nature `visee` : ce que dit sa fiche, `sauvage`, un aliment cueilli ou chassé (`ItemInstance.sauvage`), `cru`,
 *  celui-là que nul état n'assainit ni n'altère (`etatsDObjet`), ou `alimentOuVetement` ? DSLF 079 l.25 ; DSLF 119 l.9 ; LRCC 23 l.397 */
export function deLaNatureVisee(it: Pick<ItemInstance, 'trappingId' | 'sauvage' | 'etat' | 'subType'>, visee: NonNullable<NonNullable<EntreeDuDataset<'spells'>['cibleObjet']>['nature']>, cat: Catalogue): boolean {
  const fiche = entreeDe('trappings', it.trappingId, cat);
  if (visee === 'alimentOuVetement') return !!fiche?.aliment || it.subType === 'vetements-et-accessoires';
  if (visee !== 'sauvage' && visee !== 'cru') return !!fiche?.[visee];
  const etat = visee === 'cru' && it.etat ? entreeDe('etatsDObjet', it.etat.id, cat) : undefined;
  return !!fiche?.aliment && !!it.sauvage && !etat?.sansMaladie && !etat?.repas;
}

/** Unités prises à chaque porteur, par uid d'objet. */
export type PrisesDObjets = Record<string, Record<string, number>>;

/** Jusqu'à `n` unités intactes des objets que retient `convient`, tirées des inventaires de `porteurs`, dans leur ordre, chacun
 *  jusqu'à son stock. */
export function prisesDesObjets(porteurs: readonly Pick<Combatant, 'id' | 'items'>[], convient: (i: ItemInstance) => boolean, n: number): PrisesDObjets {
  let reste = n;
  const prises: PrisesDObjets = {};
  for (const c of porteurs) {
    for (const i of objetsAuMonde(c)) {
      if (reste <= 0) return prises;
      if (i.destroyed || !convient(i)) continue;
      const m = Math.min(reste, unitesDeLObjet(i));
      (prises[c.id] ??= {})[i.uid] = m;
      reste -= m;
    }
  }
  return prises;
}

/** Les objets de `c` où se prennent les unités `prises`, par uid d'objet. */
export const objetsPris = (c: Pick<Combatant, 'items'>, prises: Readonly<Record<string, number>>): ItemInstance[] => (c.items ?? []).filter((i) => i.uid in prises);

/** Les lots de sa fiche `t` que compte l'objet `i`, à la vente comme à l'estimation : ses unités par paquet vendu. LDB 62 l.113 */
export const lotsDeLObjet = (i: Pick<ItemInstance, 'qty'>, t: Pick<TrappingData, 'categorie' | 'packSize'>): number => unitesDeLObjet(i) / unitesDuLot(t);

/** La valeur d'un objet en sous de cuivre : son prix listé (`prixListeDeLObjet`), pour ses lots (`lotsDeLObjet`) ;
 *  0 sans prix. LDB 62 l.113 */
export const valeurDeLObjet = (i: ItemInstance, cat: Catalogue): number => {
  const fiche = entreeDe('trappings', i.trappingId, cat);
  if (i.valeurDeMarche || !fiche) return prixListeDeLObjet(i, fiche, cat);
  return prixListeDeLObjet(i, fiche, cat) * lotsDeLObjet(i, fiche);
};

/** Les unités d'un seul achat de l'objet `i` : le lot de sa fiche (`unitesDuLot`), au plus ce que compte la pile ; toutes sous son
 *  prix d'instance (`valeurDInstance`), qui vaut pour elle entière. LDB 62 l.113 */
export const unitesDUnAchat = (i: ItemInstance, cat: Catalogue): number => {
  const fiche = entreeDe('trappings', i.trappingId, cat);
  return !fiche || valeurDInstance(i, cat) ? unitesDeLObjet(i) : Math.min(unitesDeLObjet(i), unitesDuLot(fiche));
};

/** La valeur en sous de cuivre d'un seul achat de l'objet `i` (`unitesDUnAchat`). LDB 62 l.113 */
export const valeurDUnAchat = (i: ItemInstance, cat: Catalogue): number =>
  Math.min(valeurDeLObjet(i, cat), prixListeDeLObjet(i, entreeDe('trappings', i.trappingId, cat), cat));

/** Les uids des objets de `c`, et les ids des décors, que nul ne perçoit : ceux des ops `inapercu` d'un effet qu'il porte, ou d'un `tantQue` tenu. LDB 42 l.201 ; VDM 51 l.296 */
export const objetsInapercus = (c: Combatant): Set<string> => new Set(passifsPosesSur(c).flatMap((o) => (o.op === 'inapercu' && o.objet !== undefined ? [o.objet] : [])));

/** L'objet `i` a-t-il un prix ? Faux pour celui qui porte la monnaie de son porteur (`money`). CRB 047 l.69 */
const aUnPrix = (i: ItemInstance, cat: Catalogue): boolean => !i.destroyed && i.money === undefined && !refusDOter(i, cat) && valeurDeLObjet(i, cat) > 0;

/** Les objets de `c` qui ont un prix (`aUnPrix`), hors celui que nul ne perçoit (`objetsInapercus`). LDB 42 l.201 */
export function objetsAPrix(c: Combatant, cat: Catalogue, encMax = Infinity): ItemInstance[] {
  const caches = objetsInapercus(c);
  return (c.items ?? []).filter((i) => i.enc <= encMax && !caches.has(i.uid) && aUnPrix(i, cat));
}

/** La valeur de l'équipement de `c` en sous de cuivre (`aUnPrix`, `valeurDeLObjet`). */
export const valeurDeLEquipement = (c: Pick<Combatant, 'items'>, cat: Catalogue): number =>
  (c.items ?? []).filter((i) => aUnPrix(i, cat)).reduce((somme, i) => somme + valeurDeLObjet(i, cat), 0);

/** Les objets de `c` qui portent une magie (`estMagique`). HEPG 42 l.31, l.95 */
export const objetsMagiques = (c: Combatant, cat: Catalogue): ItemInstance[] => {
  const caches = objetsInapercus(c);
  return (c.items ?? []).filter((i) => !i.destroyed && !caches.has(i.uid) && estMagique(i, cat));
};

/** Les objets que `c` a sur lui sans les tenir ni les revêtir, sa bourse comprise : ce qu'une main lui prend sans l'ôter. TT 11 l.248 */
export const objetsDesPoches = (c: Combatant): ItemInstance[] =>
  (c.items ?? []).filter((i) => !i.destroyed && !i.equipped && !i.conjured && !(c.weapons ?? []).some((w) => w.uid === i.uid));

/** Les objets de `c` entre lesquels tire l'op `objetPerdu` `o` : ceux de ses poches (`aLaTire`), ceux de prix qu'un sort garde hors du monde pour les lui rendre (`gardes`), ses objets magiques, sinon ceux qui ont un prix ; sous
 *  `valeurMin`, ceux de ces derniers qui la valent et qu'il ne porte pas. HEPG 45 l.55 ; DSLF 018 l.49 */
export const objetsAPerdre = (c: Combatant, o: { magiques?: true; gardes?: true; aLaTire?: true; encMax?: number; valeurMin?: number }, cat: Catalogue): ItemInstance[] => {
  if (o.aLaTire) return objetsDesPoches(c);
  if (o.gardes) return (c.items ?? []).filter((i) => i.horsDuMonde?.rendu && !i.inside && valeurDeLObjet(i, cat) > 0);
  if (o.magiques) return objetsMagiques(c, cat).filter((i) => !refusDOter(i, cat));
  const { valeurMin } = o;
  const aPrix = objetsAPrix(c, cat, o.encMax);
  return valeurMin === undefined ? aPrix : aPrix.filter((i) => !i.equipped && valeurDeLObjet(i, cat) >= valeurMin);
};

/** L'objet est-il en métal : sa fiche, sinon la matière de son Groupe d'armure ? */
export const enMetal = (i: ItemInstance, cat: Catalogue): boolean => (entreeDe('trappings', i.trappingId, cat)?.matiere ?? matiereDuGroupe(i.subType, cat)) === 'metal';

/** L'objet le plus précieux de `c` parmi `parmi`, ceux qui ont un prix par défaut (le premier à valeur égale), ou `undefined` : une pile compte pour
 *  un seul de ses achats, dix jours de vivres pour un jour. LDB 22 l.107 ; Lustria 83 l.116 ; MyEdO/game#7967 */
export function objetLePlusPrecieux(c: Combatant, cat: Catalogue = catalogueDuProcessus(), parmi: readonly ItemInstance[] = objetsAPrix(c, cat)): ItemInstance | undefined {
  return parmi.reduce<ItemInstance | undefined>((m, i) => (!m || valeurDUnAchat(i, cat) > valeurDUnAchat(m, cat) ? i : m), undefined);
}

/** L'objet est-il une ration de voyage : capacité `isRations` de l'objet, non gatée sur le port, lue par id au catalogue, que rien n'a
 *  gâtée ni épicée ; altérée, elle ne se mange que d'elle-même (`usageDeLObjet`). LDB 66 l.20 ; RM 48 l.179 ; VDM 63 l.214 */
export const isRation = (it: Pick<ItemInstance, 'capabilities' | 'horsDuMonde' | 'etat'>, cat: Catalogue = catalogueDuProcessus()): boolean =>
  itemCapability(it, 'isRations') && !(it.etat && entreeDe('etatsDObjet', it.etat.id, cat)?.repas);

/** Les objets que `c` abandonne pour ne garder que `encGarde` d'Encombrement (`totalEncumbrance`) : les plus lourds
 *  d'abord, ceux qu'il ne porte pas équipés avant les autres, un contenant avec ce qu'il contient. Lustria 83 l.120 */
export function objetsADelester(c: Combatant, encGarde: number, cat: Catalogue): ItemInstance[] {
  let gardes = c.items ?? [];
  const quittables = gardes
    .filter((i) => encombrementPorte(i, c, cat) > 0 && !refusDOter(i, cat))
    .sort((a, b) => Number(!!a.equipped) - Number(!!b.equipped) || encombrementPorte(b, c, cat) - encombrementPorte(a, c, cat));
  for (const { uid } of quittables) {
    if (totalEncumbrance({ ...c, items: gardes }, cat) <= encGarde) break;
    gardes = gardes.filter((i) => i.uid !== uid && i.inside !== uid);
  }
  return (c.items ?? []).filter((i) => !gardes.includes(i));
}

/** Les unités de chacun des `objets` de `c` et de ce qu'ils contiennent, à prendre en entier (`retirerLesUnites`). LDB 64 l.5 */
export const prisesEntieres = (c: Combatant, objets: readonly ItemInstance[]): Record<string, number> => {
  const uids = new Set(objets.map((i) => i.uid));
  return Object.fromEntries((c.items ?? []).filter((i) => uids.has(i.uid) || (i.inside !== undefined && uids.has(i.inside))).map((i) => [i.uid, unitesDeLObjet(i)]));
};

/** Les unités de `i` qu'un seul achat de la liste des prix donne (`unitesDuLot`), et ce qu'un objet pris en entier contient : l'un des Biens
 *  de `c`, là où le livre en prend un. CRB 047 l.69 ; LDB 22 l.107 ; LDB 62 l.113 */
export function prisesDUnAchat(c: Combatant, i: ItemInstance, cat: Catalogue): Record<string, number> {
  const fiche = entreeDe('trappings', i.trappingId, cat);
  const n = fiche ? unitesDuLot(fiche) : 1;
  return n < unitesDeLObjet(i) ? { [i.uid]: n } : prisesEntieres(c, [i]);
}

/** `n` unités du lot `i`, à leur part de sa valeur de marché. */
const partDuLot = (i: ItemInstance, n: number): ItemInstance =>
  ({ ...i, qty: n, ...(i.valeurDeMarche ? { valeurDeMarche: fromBrass(Math.round((toBrass(i.valeurDeMarche) * n) / unitesDeLObjet(i))) } : {}) });

/** `items`, le paquet `uid` partagé en deux : `n` de ses unités à part, libres, sous l'uid `neuf`. */
export const partagerLeLot = (items: readonly ItemInstance[], uid: string, n: number, neuf: string): ItemInstance[] =>
  items.flatMap((i) => (i.uid === uid ? [partDuLot(i, unitesDeLObjet(i) - n), { ...partDuLot(i, n), uid: neuf, equipped: false }] : [i]));

/** Maintient à jamais des pièces récoltées de `c` encore intactes (`estIntacte`), les plus précieuses d'abord, jusqu'à ce
 *  qu'il en garde `enc` unités ainsi ; un lot qui les dépasse se partage. Rend les unités nouvellement maintenues ; leur état suit
 *  (`synchroniserLesPiecesRecoltees`). ZI 46 l.140 */
export function maintenirLesPieces(c: Combatant, enc: number, idNeuf: FabriqueDId, cat: Catalogue): number {
  const parUnite = (i: ItemInstance): number => (i.valeurDeMarche ? toBrass(i.valeurDeMarche) / unitesDeLObjet(i) : 0);
  const libre = enc - (c.items ?? []).filter((i) => i.recolte?.maintenue).reduce((n, i) => n + unitesDeLObjet(i), 0);
  let reste = libre;
  const lots = (c.items ?? []).filter((i) => i.recolte && !i.recolte.maintenue && !i.destroyed && estIntacte(i.recolte.etat, cat)).sort((a, b) => parUnite(b) - parUnite(a));
  for (const lot of lots) {
    if (reste <= 0) break;
    const n = Math.min(reste, unitesDeLObjet(lot));
    const garde = partDuLot(lot, n);
    garde.recolte = { ...lot.recolte!, maintenue: true };
    const laisse = unitesDeLObjet(lot) - n;
    poserLInventaire(c, c.items!.flatMap((i) => (i !== lot ? [i] : laisse > 0 ? [partDuLot(lot, laisse), { ...garde, uid: idNeuf('it') }] : [garde])));
    reste -= n;
  }
  recomputeLoadout(c, cat);
  return Math.max(0, libre - reste);
}

/** Ôte de `c`, sans fait, les unités `prises` (uid → unités) : un paquet décroît, et la valeur de marché de son lot avec lui, un objet épuisé sort, ce qu'il contenait et que
 *  `prises` laisse n'est plus rangé, l'armure qui exigeait la doublure sortie s'ôte (`armuresSansLeurDoublure`), puis l'équipement se re-dérive. Rend les objets pris, chacun à ses unités prises. Mute `c`. */
function oterLesUnites(c: Combatant, prises: Readonly<Record<string, number>>, cat: Catalogue): { it: ItemInstance; n: number }[] {
  const avant = c.items ?? [];
  const pris = avant.flatMap((it) => (prises[it.uid] ? [{ it, n: prises[it.uid] }] : []));
  const restants = avant.flatMap((i) => {
    const reste = unitesDeLObjet(i) - (prises[i.uid] ?? 0);
    return !prises[i.uid] ? [i] : reste > 0 ? [partDuLot(i, reste)] : [];
  });
  poserLInventaire(c, restants);
  const uids = new Set(restants.map((i) => i.uid));
  for (const i of restants) if (i.inside !== undefined && i.inside in prises && !uids.has(i.inside)) i.inside = undefined;
  for (const i of armuresSansLeurDoublure(avant, restants, cat)) i.equipped = false;
  recomputeLoadout(c, cat);
  return pris;
}

/** Retire de `c` les unités `prises` (`oterLesUnites`) ; dit dans `a`, sous `source`, un fait `possession` par bien retiré (son trapping et sa spécialisation, sinon son instance), ses
 *  unités sommées. Mute `c`. */
export function retirerLesUnites(
  c: Combatant, prises: Readonly<Record<string, number>>, a: Applique, source: SourceDuFait | undefined, cat: Catalogue,
): void {
  a.push(...faitsParBien(c, oterLesUnites(c, prises, cat).map(({ it, n }) => ({ it, n: -n })), source, cat));
}

/** Change les unités `prises` de `c` en `neuf`, sans fait : ce qu'il avait déjà a changé de forme. Mute `c`. ZI 47 l.113 */
export function changerLesUnites(c: Combatant, prises: Readonly<Record<string, number>>, neuf: ItemInstance, cat: Catalogue): void {
  oterLesUnites(c, prises, cat);
  rangerLesObjets(c, [neuf], cat);
}

/** `n` unités de l'objet `uid` de `c` seules de leur lot : d'un paquet plus gros, elles sortent, déposées, sous un `uid` neuf. Mute `c`.
 *  DPG 33 l.7 ; LDB 47 l.97 */
export function isolerDuLot(c: Combatant, uid: string, idNeuf: FabriqueDId, cat: Catalogue, n = 1): ItemInstance {
  const lot = garanti(c.items?.find((i) => i.uid === uid), uid, 'objet du lot');
  if (unitesDeLObjet(lot) <= n) return lot;
  const part = { ...partDuLot(lot, n), uid: idNeuf('it'), equipped: false };
  oterLesUnites(c, { [uid]: n }, cat);
  return rangerLesObjets(c, [part], cat)[0];
}

/** Pose l'état `etat` (`ItemInstance.etat`) sur `nombre` unités au plus des objets `uids` de `c`, isolées de leur lot, hors celles qui le
 *  portent à demeure ou dont l'état l'`empeche`. Rend les objets touchés. Mute `c`. LDB 47 l.97 ; ISS 14 l.19 ; RM 48 l.179 */
export function poserLEtatDeLObjet(c: Combatant, uids: readonly string[], etat: NonNullable<ItemInstance['etat']>, nombre: number, idNeuf: FabriqueDId, cat: Catalogue): ItemInstance[] {
  let reste = nombre;
  return uids.flatMap((uid) => {
    const lot = c.items?.find((i) => i.uid === uid);
    const porte = lot?.etat;
    if (!lot || reste <= 0 || (porte?.id === etat.id && porte.jusquA === undefined)
      || (porte && entreeDe('etatsDObjet', porte.id, cat)?.empeche?.some((id) => id === etat.id))) return [];
    const objet = isolerDuLot(c, uid, idNeuf, cat, reste);
    reste -= unitesDeLObjet(objet);
    objet.etat = { ...etat };
    return [objet];
  });
}

/** Multiplie par `facteur` le lot `uid` de `c`, un vivre compté à la pièce par autant de pièces. Mute `c`. ADE3 64 l.11 */
export function multiplierLeLot(c: Combatant, uid: string, facteur: number, idNeuf: FabriqueDId, cat: Catalogue): void {
  const lot = garanti(c.items?.find((i) => i.uid === uid), uid, 'objet du lot');
  if (lot.qty !== undefined) Object.assign(lot, partDuLot(lot, Math.floor(lot.qty * facteur)));
  else rangerLesObjets(c, Array.from({ length: Math.max(0, Math.ceil(facteur) - 1) }, () => ({ ...structuredClone(lot), uid: idNeuf('it'), equipped: false })), cat);
}

/** CONSOMME les `unites` tirées d'une munition LÀ OÙ ELLE VIT : le stock du poste servi (`mannedPoste.ammo`), décrémenté et vidé à 0, ou
 *  l'inventaire du tireur, par `retirerLesUnites`, son fait dit dans `a` sous `source` — source unique du décrément (tir
 *  individuel ET bordée). */
export function consumeAmmo(c: Combatant, used: ItemInstance, a: Applique, source: SourceDuFait, cat: Catalogue, unites = 1): void {
  if ((used.qty ?? 0) <= 0) return;
  const poste = c.mannedPoste;
  if (!poste?.ammo?.some((i) => i.uid === used.uid)) return void retirerLesUnites(c, { [used.uid]: unites }, a, source, cat);
  used.qty = (used.qty ?? 0) - unites;
  if (used.qty <= 0) poste.ammo = poste.ammo.filter((i) => i.uid !== used.uid);
}

/** Les artefacts (`TrappingData.artefact`) que porte `c`. */
export const artefactsDe = (c: Pick<Combatant, 'items'>, cat: Catalogue): ItemInstance[] =>
  (c.items ?? []).filter((i) => entreeDe('trappings', i.trappingId, cat)?.artefact);
