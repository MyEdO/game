/**
 * LE FLUX DU LOT DE DÉS D'UN ÉTAL (#1426) — la couture entre les générateurs d'étal (halle terrestre,
 * étal portuaire) et la fenêtre de lot. Les générateurs ne connaissent pas la fenêtre : ils se déclarent
 * sous un id (`TablesDuJeu.generateursDEtal`), et le flux décide s'il les exécute d'un trait ou s'il
 * offre d'abord leurs dés à la pose.
 *
 * DEUX CHEMINS, UN SEUL GÉNÉRATEUR — et c'est la SURFACE qui tranche, le même prédicat que tout jet
 * (`rollSeam.surfaceOf` sur le porteur MONDE, #1426) :
 *  - aucun siège humain ne tient le monde (cadence déférée à un automate) : le générateur tourne UNE
 *    fois, sur le rng vivant — l'écran s'ouvre dans la foulée ;
 *  - un siège tient le monde : il tourne une fois sur un rng ENREGISTREUR (même flux d'aléa, même
 *    ordre), la fenêtre montre ses dés, et la validation le REJOUE avec les dés du lot — sans
 *    consommer d'aléa. L'option « Dés fixés » n'entre pas dans l'ouverture de la fenêtre : elle ne
 *    gate que la POSE d'un dé, au site unique de la pose (`canFixDie`).
 *
 * L'invariant que ce flux ne paie jamais : la fenêtre ne change rien par sa seule existence. Valider
 * sans rien poser rejoue les dés enregistrés et rend l'étal identique.
 */
import type { IdDeCompagnie } from './designations';
import type { Get, Set } from './flowTypes';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { PortState } from './portFlow';
import type { LandMarketState } from './landMarketFlow';
import type { EtalLotRow } from './pendings';
import type { RNG } from '../engine/dice';
import { dayIndex } from '../engine/clock';
import { garanti } from '../lib/garanti';
import type { IdDeLieu } from '../lib/idDeLieu';
import { battleRng } from './battleRng';
import { surfaceOf } from './rollSeam';
import { WORLD_STEP_OWNER } from './pendings';
import { lotEnregistreur, lotRejoueur, type EtalDraw } from './monde/etalLot';
import type { CloturesDuJet } from './rollFlowSpecs';
import { tablesPosees } from './tablesPosees';

/** L'état qu'un générateur lit. */
export type EtatDeLEtal = Jeu & CatalogueDeLaPartie;
/** L'écran d'étal qu'un générateur pose. */
export type EtalPose = Partial<Pick<Jeu, 'port' | 'landMarket'>>;

/** Un générateur d'étal : il TIRE (via le rng qu'on lui donne), il POSE son état, il ne rend rien.
 *  `phase` lui sert à NOMMER ce que chaque dé décide — sans nom, un dé n'est pas posable. `compagnie` : celle à qui
 *  l'étal s'ouvre. */
export type EtalGenerateur = (get: () => EtatDeLEtal, set: (pose: EtalPose) => void, rng: RNG, phase: (label: string) => void, compagnie: IdDeCompagnie) => void;

/** Les étals du jeu. Leur entrée porte le générateur et `apres`, ce qui suit l'étal une fois posé (le
 *  Test de Ragot de la halle, la rumeur du milieu) — il ne doit PAS s'ouvrir avant la validation du lot. */
export type CibleDEtal = 'land' | 'milieu' | 'port';

/**
 * Ouvre un étal à la compagnie `compagnie`, celle du groupe par défaut : soit d'un trait, soit par la fenêtre de lot. `label` titre la fenêtre.
 *
 * `surfaceOf` porte DÉJÀ la cadence (auto → aucun siège à la manœuvre) : une fenêtre n'a pas de sens
 * quand le joueur a demandé qu'on joue à sa place.
 *
 * L'étal du lieu `placeId` déjà vu ce jour-là (`rangerLEtal`) se rouvre tel que la compagnie l'a laissé, sans dé.
 * MSRC 13 l.26
 */
export function ouvrirEtal(get: Get, set: Set, cible: CibleDEtal, placeId: IdDeLieu, label: string, compagnie: IdDeCompagnie = get().compagnieDuGroupe): void {
  const range = etalsDuJour(get()).find((e) => estLEtal(e, cible, placeId));
  if (range) return void set(range.cible === 'port' ? { port: range.etal } : { landMarket: range.etal });
  const entree = tablesPosees().generateursDEtal[cible];
  if (!surfaceOf(get, WORLD_STEP_OWNER)) {
    entree.gen(get, set, battleRng(), () => {}, compagnie);
    entree.apres?.(get, set, compagnie);
    return;
  }
  // Un siège tient le monde : on tire pour de vrai (le flux d'aléa est celui d'avant), on montre les dés, et
  // l'état d'étal produit par ce passage sera REMPLACÉ par le rejeu de la validation.
  const lot = lotEnregistreur(battleRng());
  entree.gen(get, set, lot.rng, lot.phase, compagnie);
  if (!lot.draws.length) { entree.apres?.(get, set, compagnie); return; } // aucun dé à poser : rien à demander
  set({ pendingEtalLot: { label, cible, compagnie, participants: lot.draws.map(enRangee) } });
}

/** L'étal d'un lieu et le jour (`dayIndex`) où ses dés sont tombés. */
export type EtalDuJour = { jour: number } & ({ cible: 'port'; etal: PortState } | { cible: 'land'; etal: LandMarketState });

const etalsDuJour = (s: Pick<Jeu, 'etalsDuJour' | 'gameTime'>): EtalDuJour[] => s.etalsDuJour.filter((e) => e.jour === dayIndex(s.gameTime));
const estLEtal = (e: EtalDuJour, cible: CibleDEtal, placeId: IdDeLieu): boolean => e.cible === cible && e.etal.placeId === placeId;

/** Les étals du jour sur `s`, celui que la compagnie quitte (`quitte`) à la place du même lieu. */
export function rangerLEtal(s: Pick<Jeu, 'etalsDuJour' | 'gameTime'>, quitte: { cible: 'port'; etal: PortState } | { cible: 'land'; etal: LandMarketState }): EtalDuJour[] {
  return [...etalsDuJour(s).filter((e) => !estLEtal(e, quitte.cible, quitte.etal.placeId)), { ...quitte, jour: dayIndex(s.gameTime) }];
}

/** Ce que les dés du lot ouvert ajoutent à l'étal, relu du générateur sur ces dés-là ; `null` quand un dé posé en
 *  appelle un que le lot n'a pas. PUR. */
export function offresDuLot(s: EtatDeLEtal): readonly { label: string; enc: number; basePrice: number }[] | null {
  const p = garanti(s.pendingEtalLot, 'etalLot', 'lot de dés de la fenêtre');
  let etal: EtalPose = {};
  const rejeu = lotRejoueur(p.participants, { int: (min) => min });
  tablesPosees().generateursDEtal[p.cible].gen(() => s, (pose) => { etal = pose; }, rejeu.rng, () => {}, p.compagnie);
  const deja: readonly unknown[] = s.landMarket?.offers ?? [];
  return rejeu.deborde() ? null : (etal.port ?? etal.landMarket)?.offers.filter((o) => !deja.includes(o)) ?? null;
}

/** Un dé du lot devient une RANGÉE : posable, sans acteur, déjà tombée (aucun jet à lancer). */
const enRangee = (d: EtalDraw): EtalLotRow => ({
  id: d.id, label: d.label, min: d.min, max: d.max, value: d.value, interactive: true, result: null,
});

/**
 * DÉNOUEMENT du lot (`jetValider('etalLot')`) : rejoue le générateur avec les dés du lot,
 * ferme la fenêtre, puis laisse venir ce qui suit l'étal. Le rejeu ne consomme AUCUN aléa vivant —
 * sauf débordement DIT (`lotRejoueur`) quand un dé posé ouvre une branche que le lot n'avait pas vue.
 */
function appliquerLotEtal(get: Get, set: Set): void {
  const p = get().pendingEtalLot;
  if (!p) return;
  const entree = tablesPosees().generateursDEtal[p.cible];
  set({ pendingEtalLot: null });
  const rejeu = lotRejoueur(p.participants.map((r) => ({ id: r.id, label: r.label, min: r.min, max: r.max, value: r.value })), battleRng());
  entree.gen(get, set, rejeu.rng, () => {}, p.compagnie);
  entree.apres?.(get, set, p.compagnie);
}

export function cloturesDuLotDEtal(get: Get, set: Set) {
  return { etalLot: () => appliquerLotEtal(get, set) } satisfies Partial<CloturesDuJet>;
}
