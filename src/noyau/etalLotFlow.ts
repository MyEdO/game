/**
 * LE LOT DE DÉS DU MARCHÉ (#1426, #7588) : la porte des tirages du monde qui tombent ensemble, à l'ouverture d'un étal,
 * d'une échoppe ou d'une transaction. Un générateur déclaré sous un id (`TablesDuJeu.generateursDEtal`) nomme chaque dé
 * qu'il demande (`DeDuLot`) et rend ce qu'ils décident (`RenduDuLot`) ; il ne reçoit ni aléa ni fenêtre.
 *
 * La surface tranche : un lot dont un dé au moins est public s'ouvre à la pose quand un siège tient le monde
 * (`surfaceDuMonde`), un lot tout au MJ quand ses dés se montrent (`desDuMJMontres`) ; sinon il s'applique sans fenêtre.
 * La fenêtre est une étape de la cascade, au monde, qui porte ses dés (`CascadeStep.lot`). Sa validation rejoue le générateur
 * sur eux : un dé posé qui en appelle de neufs les fait tomber dans une étape à la suite. Le lot appliqué dit ses dés au journal.
 */
import type { IdDeCompagnie } from './designations';
import type { Get, Set } from './flowTypes';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { AchatAuPort, PortState } from './portFlow';
import type { AchatALaHalle } from './marcheTerrestre/achat';
import type { LandMarketState } from './marcheTerrestre/etat';
import type { VenteALaHalle } from './marcheTerrestre/vente';
import type { ReassortATirer } from './etalDuMarchand';
import type { IdentiteDeLaPrise } from './lieuFlow';
import type { ContrepartieDeMarchandage, OpposantDeMarchandage } from './pendings/test';
import type { DeTombe, LotDeDes } from './pendings/lotDeDes';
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
import { displayStep } from './etapesSansTest';
import { idDansLaSequence } from './rollSeam';
import { surfaceDuMonde } from './surfaceDesJets';
import { tablesPosees, type PartDeTable } from './tablesPosees';
import { purposeDeLaCascadeEnCours } from './sequenceOuverte';
import { pushStep, startCascade, type CascadeApplier } from './cascade';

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
  dotations: { heros: readonly string[] };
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
function jouerLeLot<K extends CibleDEtal>(s: EtatDeLEtal, lot: LotDe<K>, tombes: readonly DeTombe[], rng: RNG): { rendu: RenduDuLot | null; des: DeTombe[]; neufs: number } {
  const des: DeTombe[] = [];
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
const entreesDuLot = (label: PlayerText, des: readonly DeTombe[], ouverts: boolean): EntreeDuJournal[] =>
  [des.filter((d) => ouverts || !d.auMJ), des.filter((d) => !ouverts && d.auMJ)].flatMap((part, k): EntreeDuJournal[] => (part.length ? [{
    sorte: 'lotDeDes', libelle: label,
    des: part.map((d) => ({ libelle: d.label, roll: d.value, total: totalDuDe(d.spec, d.value) })),
    ...(k ? { auMJ: true } : {}),
  }] : []));

function appliquerLeLot(get: Get, set: Set, label: PlayerText, des: readonly DeTombe[], rendu: RenduDuLot | null): void {
  const dites = entreesDuLot(label, des, get().net.gmSeat == null && desDuMJMontres(get()));
  if (dites.length) get().ecrireAuJournal(dites);
  rendu?.poser(get, set);
}

const LOT_DE_DES = 'lotDeDes' as const;
const etapeDuLot = (id: string, label: PlayerText, lot: LotDeDes) => displayStep({ id, kind: LOT_DE_DES, label, worldOwner: true, lot });

/** Ouvre le lot `lot`, titré `label` : ses dés tombent, puis la fenêtre les offre à la pose, ou ils s'appliquent. */
export function ouvrirLeLot(get: Get, set: Set, lot: LotDuMarche, label: PlayerText): void {
  const { rendu, des } = jouerLeLot(get(), lot, [], rngDuLot(lot));
  const montre = des.some((d) => !d.auMJ) ? surfaceDuMonde(get) : des.length > 0 && desDuMJMontres(get());
  if (montre) startCascade(get, set, { title: label, purpose: 'test', steps: [etapeDuLot(idDansLaSequence(get, LOT_DE_DES), label, { lot, participants: des })] });
  else appliquerLeLot(get, set, label, des, rendu);
}

/** L'étal d'un lieu et le jour (`dayIndex`) où ses dés sont tombés. */
export type EtalDuJour = { jour: number } & ({ cible: 'port'; etal: PortState } | { cible: 'land'; etal: LandMarketState });

/** Ouvre l'étal du lieu `placeId` par son lot `lot`, titré `label` ; déjà vu ce jour-là (`rangerLEtal`), tel qu'il a été
 *  laissé, sans dé, à la compagnie du lot. MSRC 40 l.25 */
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

/** Ce que les dés du lot ouvert mettent à l'étal ; `null` hors d'un lot, pour un lot sans étal, ou quand un dé posé en appelle
 *  un que le lot n'a pas. PUR. */
export function offresDuLot(s: EtatDeLEtal): readonly OffreTiree[] | null {
  const ouvert = s.pendingCascade?.participants[s.pendingCascade.cursor]?.lot;
  if (!ouvert) return null;
  const { rendu, neufs } = jouerLeLot(s, ouvert.lot, ouvert.participants, { int: (min) => min });
  return neufs ? null : rendu?.offres ?? null;
}

/** La validation de l'étape du lot : les dés qu'un dé posé fait tomber s'ouvrent à la suite, sinon le lot s'applique. */
const validerLeLot: CascadeApplier = (get, set, step) => {
  const ouvert = garanti(step.lot, step.id, 'lot de dés de l’étape');
  const label = garanti(step.label, step.id, 'titre du lot de dés');
  const { rendu, des, neufs } = jouerLeLot(get(), ouvert.lot, ouvert.participants, battleRng());
  if (neufs) pushStep(set, (n) => etapeDuLot(`${LOT_DE_DES}-${n}`, label, { ...ouvert, participants: des }), purposeDeLaCascadeEnCours);
  else appliquerLeLot(get, set, label, des, rendu);
};

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const GENRES_D_ETAPE = [LOT_DE_DES] as const;
export const TABLES = { appliers: { [LOT_DE_DES]: validerLeLot } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE> };
