/**
 * LE LOT DE DÉS DU MARCHÉ (#1426, #7588) : la porte des tirages du monde qui tombent ensemble, à l'ouverture d'un étal,
 * d'une échoppe ou d'une transaction. Un générateur déclaré sous un id (`TablesDuJeu.generateursDEtal`) nomme chaque dé
 * qu'il demande (`DeDuLot`) et rend ce qu'ils décident (`RenduDuLot`) ; il ne reçoit ni aléa ni fenêtre.
 *
 * La surface tranche : un lot dont un dé au moins est public s'ouvre à la pose quand un siège tient le monde
 * (`surfaceOf`), un lot tout au MJ quand ses dés se montrent (`desDuMJMontres`) ; sinon il s'applique sans fenêtre.
 * La validation rejoue le générateur sur les dés du lot : un dé posé qui en appelle de neufs les fait tomber dans la
 * fenêtre, qui reste ouverte. Le lot appliqué dit ses dés au journal.
 */
import type { IdDeCompagnie } from './designations';
import type { Get, Set } from './flowTypes';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { AchatAuPort, PortState } from './portFlow';
import type { AchatALaHalle, LandMarketState, VenteALaHalle } from './landMarketFlow';
import type { ReassortATirer } from './merchantFlow';
import type { IdentiteDeLaPrise } from './lieuFlow';
import type { ContrepartieDeMarchandage, EtalLotRow, OpposantDeMarchandage } from './pendings';
import type { IdDeCargaison } from './designations';
import type { EntreeDuJournal } from '../engine/journal';
import type { PlayerText } from '../i18n/playerText';
import { hashSeed, makeRNG, roll, rollDice, totalDuDe, type DiceSpec, type RNG } from '../engine/dice';
import { dayIndex } from '../engine/clock';
import { desFixes } from '../engine/fixedDie';
import { garanti } from '../lib/garanti';
import type { IdDeLieu } from '../lib/idDeLieu';
import { battleRng } from './battleRng';
import { piloteIAAgit, tirageVisible } from './netOwnership';
import { surfaceOf } from './rollSeam';
import { WORLD_STEP_OWNER } from './pendings';
import type { CloturesDuJet } from './rollFlowSpecs';
import { tablesPosees } from './tablesPosees';

/** L'état qu'un générateur lit. */
export type EtatDeLEtal = Jeu & CatalogueDeLaPartie;

/** Un dé que demande un générateur : son id, unique dans le lot, ce qu'il décide en clair, ses faces, et `auMJ`, que
 *  seul le siège MJ lit. */
export interface DeDuLot { id: string; label: PlayerText; spec: DiceSpec; auMJ?: true }
/** Le total du dé demandé. */
export type TirerAuLot = (de: DeDuLot) => number;

/** Une offre que les dés mettent à l'étal. */
export interface OffreTiree { label: string; enc: number; basePrice: number }
/** Ce que les dés d'un lot décident : les `offres` qu'ils mettent à l'étal, lues par la fenêtre, et leur application. */
export interface RenduDuLot { offres?: readonly OffreTiree[]; poser: (get: Get, set: Set) => void }

/** Ce que chaque lot du jeu porte, sérialisable. */
export interface ContextesDeLot {
  land: { compagnie: IdDeCompagnie };
  milieu: object;
  port: object;
  reassort: ReassortATirer;
  achatALaHalle: AchatALaHalle;
  venteALaHalle: VenteALaHalle;
  achatAuPort: AchatAuPort;
  venteAuPort: { lotId: IdDeCargaison; sellEnc: number };
  offreDuLieu: IdentiteDeLaPrise;
  dotations: object;
  marchandage: { contrepartie: ContrepartieDeMarchandage; opposant: OpposantDeMarchandage; negociateurs: string[] };
}
export type CibleDEtal = keyof ContextesDeLot;
type LotDe<K extends CibleDEtal> = { cible: K } & ContextesDeLot[K];
/** Un lot de dés du marché : sa cible et ce qu'elle porte. */
export type LotDuMarche = { [K in CibleDEtal]: LotDe<K> }[CibleDEtal];

/** L'entrée d'un lot : son générateur, PUR (`null` : rien à tirer ni à poser), et la `graine` de ses dés quand le même
 *  tirage se lit avant de s'ouvrir (`tirerALaGraine`). */
export interface EntreeDEtal<K extends CibleDEtal> {
  gen: (s: EtatDeLEtal, lot: ContextesDeLot[K], tirer: TirerAuLot) => RenduDuLot | null;
  graine?: (lot: ContextesDeLot[K]) => string;
}

const entreeDuLot = <K extends CibleDEtal>(cible: K): EntreeDEtal<K> => tablesPosees().generateursDEtal[cible];

const rngDeLaGraine = (graine: string): RNG => makeRNG(hashSeed(graine));

/** Les dés neufs du lot : à sa graine, sinon au flux de la partie. */
function rngDuLot<K extends CibleDEtal>(lot: LotDe<K>): RNG {
  const graine = entreeDuLot(lot.cible).graine?.(lot);
  return graine === undefined ? battleRng() : rngDeLaGraine(graine);
}

/** Les dés que le lot à la graine `graine` fera tomber à son ouverture, dans l'ordre où son générateur les demande. */
export function tirerALaGraine(graine: string): TirerAuLot {
  const rng = rngDeLaGraine(graine);
  return ({ spec }) => rollDice(spec, rng);
}

/** Joue le générateur de `lot` sur les dés `tombes`, ceux qui manquent lancés à `rng` : ce qu'il rend, tous ses dés dans
 *  l'ordre où il les demande, et le nombre de ceux qui viennent de tomber. */
function jouerLeLot<K extends CibleDEtal>(s: EtatDeLEtal, lot: LotDe<K>, tombes: readonly EtalLotRow[], rng: RNG): { rendu: RenduDuLot | null; des: EtalLotRow[]; neufs: number } {
  const des: EtalLotRow[] = [];
  let neufs = 0;
  const rendu = entreeDuLot(lot.cible).gen(s, lot, ({ id, label, spec, auMJ }) => {
    if (des.some((d) => d.id === id)) throw new Error(`[lot de dés] le lot « ${lot.cible} » demande deux fois le dé « ${id} »`);
    const tombe = tombes.find((d) => d.id === id);
    if (!tombe) neufs += 1;
    const value = tombe ? tombe.value : roll(spec.n, spec.sides, rng);
    des.push({ id, label, spec: { ...spec }, value, interactive: true, result: null, ...(auMJ ? { auMJ } : {}) });
    return totalDuDe(spec, value);
  });
  return { rendu, des, neufs };
}

/** Les dés du MJ d'un lot se montrent-ils avant de s'appliquer ? À lui quand il siège (`tirageVisible`), à une table sans MJ
 *  sous l'option « Dés fixés ». */
export const desDuMJMontres = (s: Pick<Jeu, 'net'>): boolean => tirageVisible(s) || (desFixes() && !piloteIAAgit());

/** Les dés du lot dits au journal, ceux du MJ à lui seul, sauf quand la fenêtre les a montrés à une table sans MJ (`ouverts`). */
const entreesDuLot = (label: PlayerText, des: readonly EtalLotRow[], ouverts: boolean): EntreeDuJournal[] =>
  [des.filter((d) => ouverts || !d.auMJ), des.filter((d) => !ouverts && d.auMJ)].flatMap((part, k): EntreeDuJournal[] => (part.length ? [{
    sorte: 'lotDeDes', libelle: label,
    des: part.map((d) => ({ libelle: d.label, roll: d.value, total: totalDuDe(d.spec, d.value) })),
    ...(k ? { auMJ: true } : {}),
  }] : []));

function appliquerLeLot(get: Get, set: Set, label: PlayerText, des: readonly EtalLotRow[], rendu: RenduDuLot | null): void {
  const dites = entreesDuLot(label, des, get().net.gmSeat == null && desDuMJMontres(get()));
  if (dites.length) get().ecrireAuJournal(dites);
  rendu?.poser(get, set);
}

/** Ouvre le lot `lot`, titré `label` : ses dés tombent, puis la fenêtre les offre à la pose, ou ils s'appliquent. */
export function ouvrirLeLot(get: Get, set: Set, lot: LotDuMarche, label: PlayerText): void {
  const { rendu, des } = jouerLeLot(get(), lot, [], rngDuLot(lot));
  const montre = des.some((d) => !d.auMJ) ? surfaceOf(get, WORLD_STEP_OWNER) : des.length > 0 && desDuMJMontres(get());
  if (montre) set({ pendingEtalLot: { label, lot, participants: des } });
  else appliquerLeLot(get, set, label, des, rendu);
}

/** L'étal d'un lieu et le jour (`dayIndex`) où ses dés sont tombés. */
export type EtalDuJour = { jour: number } & ({ cible: 'port'; etal: PortState } | { cible: 'land'; etal: LandMarketState });

/** Ouvre l'étal du lieu `placeId` par son lot `lot`, titré `label` ; déjà vu ce jour-là (`rangerLEtal`), tel qu'il a été
 *  laissé, sans dé, à la compagnie du lot. MSRC 13 l.26 */
export function ouvrirEtal(get: Get, set: Set, lot: Extract<LotDuMarche, { cible: EtalDuJour['cible'] }>, placeId: IdDeLieu, label: PlayerText): void {
  const range = etalsDuJour(get()).find((e) => estLEtal(e, lot.cible, placeId));
  if (range) return void set(range.cible === 'port' ? { port: range.etal } : { landMarket: { ...range.etal, ...(lot.cible === 'land' && { compagnie: lot.compagnie }) } });
  ouvrirLeLot(get, set, lot, label);
}

const etalsDuJour = (s: Pick<Jeu, 'etalsDuJour' | 'gameTime'>): EtalDuJour[] => s.etalsDuJour.filter((e) => e.jour === dayIndex(s.gameTime));
const estLEtal = (e: EtalDuJour, cible: EtalDuJour['cible'], placeId: IdDeLieu): boolean => e.cible === cible && e.etal.placeId === placeId;

/** Les étals du jour sur `s`, celui que la compagnie quitte (`quitte`) à la place du même lieu. */
export function rangerLEtal(s: Pick<Jeu, 'etalsDuJour' | 'gameTime'>, quitte: { cible: 'port'; etal: PortState } | { cible: 'land'; etal: LandMarketState }): EtalDuJour[] {
  return [...etalsDuJour(s).filter((e) => !estLEtal(e, quitte.cible, quitte.etal.placeId)), { ...quitte, jour: dayIndex(s.gameTime) }];
}

/** Ce que les dés du lot ouvert mettent à l'étal ; `null` pour un lot sans étal, ou quand un dé posé en appelle un que le
 *  lot n'a pas. PUR. */
export function offresDuLot(s: EtatDeLEtal): readonly OffreTiree[] | null {
  const p = garanti(s.pendingEtalLot, 'etalLot', 'lot de dés de la fenêtre');
  const { rendu, neufs } = jouerLeLot(s, p.lot, p.participants, { int: (min) => min });
  return neufs ? null : rendu?.offres ?? null;
}

/** La validation du lot (`jetValider('etalLot')`) : la fenêtre reste ouverte sur les dés qu'un dé posé fait tomber,
 *  sinon le lot s'applique. */
function validerLeLot(get: Get, set: Set): void {
  const p = get().pendingEtalLot;
  if (!p) return;
  const { rendu, des, neufs } = jouerLeLot(get(), p.lot, p.participants, battleRng());
  if (neufs) return void set({ pendingEtalLot: { ...p, participants: des } });
  set({ pendingEtalLot: null });
  appliquerLeLot(get, set, p.label, des, rendu);
}

export function cloturesDuLotDEtal(get: Get, set: Set) {
  return { etalLot: () => validerLeLot(get, set) } satisfies Partial<CloturesDuJet>;
}
