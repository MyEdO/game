import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { StakeRef } from '../../data';
import { findCargoById, removeCargo } from '../../engine/cargo';
import type { CargoLot } from '../../engine/cargo';
import { piecesDeLaReparation, blessuresPayeesParLesPieces } from '../../engine/shipBuild';
import type { Tirage } from '../../engine/dice';
import { RULE_REF } from '../../engine/ruleRefs';
import { peutTenter, refusPersonneNePeutTenter } from '../../engine/skills';
import type { TestDesigne, VoieDuTest } from '../../engine/skills';
import { consommerLaCapacite, encDeLaCapacite } from '../../engine/items/usure';
import { reparationMaritime } from '../../engine/seaNavigation';
import { difficulteDeReparation, facteurDeReparation, vesselNavalTraits } from '../../engine/navalTraits';
import { navigationFluviale } from '../../engine/riverNavigation';
import { DIFFICULTE_PAR_DEFAUT } from '../../engine/types';
import type { Combatant } from '../../engine/types';
import type { CascadeStep } from '../pendings/cascade';
import type { CascadeStepMeta } from '../pendings/metaDEtape';
import type { Get, Set } from '../flowTypes';
import type { CampaignVessel } from '../etat';
import type { PorteurDeCoque } from '../coqueTenue';
import { composeRollLabel } from '../libellesDeJet';
import { monoStep } from '../rollSeam';
import { dieStep } from '../etapesSansTest';
import type { GroupeDuTest } from '../jetDeGroupe';
import type { RollRequest } from '../jetMonte';
import type { BuiltCascadeStep } from '../stepBrand';
import { t } from '../../i18n';
import { garanti } from '../../lib/garanti';
import { appliquerAuNavire } from '../navireOps';
import type { PlayerText } from '../../i18n/playerText';
import type { GenreDEtape } from '../tablesPosees';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import type { SourceDuFait } from '../../engine/journal';
import { nomDe } from '../../engine/nom';
import { sertLeMetier } from '../../engine/items/gabarit';
import { refCouvre, type RefDesignee } from '../../data/schemas/grammaire/ref';
import { designeGaranti } from '../ligneDeJet';
import { equipageApte } from '../monde/combatants';
import type { Applique } from '../../engine/faits';
import { blessuresDeCoqueARestaurer } from './croisiere';
import { leverLaReparationTemporaire } from './reparationTemporaire';

/** Le lot de cale `l` est-il des pièces détachées de navire : sa marchandise déclare `shipParts`.
 *  MDG 81 l.110, l.126 ; MDG 76 l.49 */
const lotDePieces = (lot: CargoLot, cat: Catalogue): boolean => findCargoById(lot.cargoId, cat)?.shipParts === true;

/** Enc de pièces détachées de navire du groupe : en cale (`CargoLot.enc`) et sur les héros (`shipParts`).
 *  MDG 76 l.49 ; MDG 81 l.110, l.126 */
export function encDePiecesDetachees(
  vessel: Pick<CampaignVessel, 'cargo'>, party: readonly Combatant[], cat: Catalogue = catalogueDuProcessus(),
): number {
  return (vessel.cargo ?? []).filter((lot) => lotDePieces(lot, cat)).reduce((s, l) => s + l.enc, 0) + encDeLaCapacite(party, 'shipParts');
}

/** Débite `enc` Enc de pièces détachées, la cale d'abord, puis les héros (`consommerLaCapacite`) ; rend le navire, le groupe
 *  et le fait de ce que chaque héros perd, sous `source`, ou `null` si le groupe ne les a pas. MDG 80 l.43 */
export function debiterPiecesDetachees(
  vessel: CampaignVessel, party: readonly Combatant[], enc: number, source: SourceDuFait, cat: Catalogue = catalogueDuProcessus(),
): { vessel: CampaignVessel; party: Combatant[]; faits: Applique } | null {
  if (enc > encDePiecesDetachees(vessel, party, cat)) return null;
  let cargo = vessel.cargo ?? [];
  let reste = enc;
  for (const id of new Set(cargo.filter((lot) => lotDePieces(lot, cat)).map((l) => l.cargoId))) {
    if (reste <= 0) break;
    const retrait = removeCargo(cargo, id, reste);
    cargo = retrait.lots;
    reste -= retrait.removed;
  }
  const porteurs = reste > 0 ? structuredClone([...party]) : [...party];
  const faits: Applique = [];
  consommerLaCapacite(porteurs, 'shipParts', reste, faits, source, cat);
  return { party: porteurs, vessel: reste < enc ? { ...vessel, cargo } : vessel, faits };
}

/** Blessures que la réparation par le groupe peut restaurer à `vessel` : au plus les manquantes et ce que paient les
 *  pièces détachées du groupe (`encDePiecesDetachees`). MDG 80 l.43 ; MDG 56 l.99 */
export function plafondDeLaReparationDuGroupe(vessel: CampaignVessel, party: readonly Combatant[], cat: Catalogue): number {
  const facteur = facteurDeReparation(vesselNavalTraits(vessel, cat), cat);
  return Math.min(blessuresDeCoqueARestaurer(vessel, cat).missing, blessuresPayeesParLesPieces(encDePiecesDetachees(vessel, party, cat), facteur, cat));
}

export const CONSTRUCTION_DE_BATEAUX = 'construction-de-bateaux';

/** Les Tests de Métier au choix de qui répare un bateau, de fleuve ou de mer. LDB 12 l.187-200 ; MDG 69 l.5 ; MSRC 30 l.5 */
export function voiesDuConstructeur(fluvial: boolean, cat: Catalogue): VoieDuTest[] {
  const malus = fluvial ? navigationFluviale(cat).permanentRepairCarpenterPenalty : reparationMaritime(cat).charpentierMalus;
  return [
    { test: { skill: { id: 'metier', spec: fluvial ? CONSTRUCTION_DE_BATEAUX : 'constructeur-de-navires' } } },
    { test: { skill: { id: 'metier', spec: 'charpentier' } }, ...(malus ? { surLaCible: [{
      label: t(fluvial ? 'fleuve.malusDuCharpentier' : 'sv.malusDuCharpentier'), famille: 'circonstance', value: malus,
      ref: RULE_REF[fluvial ? 'reparer-des-bateaux' : 'reparer-les-navires'],
    }] } : {}) },
  ];
}

/** Le Métier : le seul Test de réparation qui veut des outils, et que l'équipage remplace à perte. MDG 70 l.41 ; MDG 73 l.65 */
export const METIER: RefDesignee = { id: 'metier' };

/** `c` sait-il le Test `test`, avec ses outils quand c'est un Métier ? MDG 70 l.41 */
export const repare = (c: Combatant, test: Pick<TestDesigne, 'skill' | 'characteristic'>, cat: Catalogue): boolean => {
  const { skill } = test;
  return peutTenter(c, test, cat) && (!skill || !refCouvre(METIER, skill) || (c.items ?? []).some((i) => sertLeMetier({ id: i.trappingId, spec: i.spec }, 'outils', skill, cat)));
};

/** Les membres du groupe `party` qui portent les outils du Métier de `test` et peuvent le tenter. EER 014 l.115 ; DPG 28 l.25 ; EW 19 l.135 */
export const reparateurs = (party: readonly Combatant[], test: Pick<TestDesigne, 'skill' | 'characteristic'>, cat: Catalogue): Combatant[] =>
  equipageApte(party).filter((h) => repare(h, test, cat));

/** Pourquoi nul du groupe `party` ne répare par `test` : ses outils manquent, ou nul ne le sait. EER 014 l.115 */
export function refusDuReparateur(party: readonly Combatant[], test: Pick<TestDesigne, 'skill' | 'characteristic'>, cat: Catalogue): RaisonDuRefus | undefined {
  if (reparateurs(party, test, cat).length) return undefined;
  const savant = equipageApte(party).find((h) => peutTenter(h, test, cat));
  return savant && test.skill ? { motif: 'sansOutils', qui: nomDe(savant), metier: { ...test.skill } } : refusPersonneNePeutTenter(designeGaranti(test, 'refusDuReparateur'));
}

/** Le groupe qui répare par l'un des Tests `voies` ; `null` : personne ne peut le tenter. */
export const reparateurParmi = (party: readonly Combatant[], voies: VoieDuTest[], cat: Catalogue): ReparationDuGroupe | null =>
  (party.some((h) => voies.some((v) => peutTenter(h, { ...v.test, contexte: 'reparation' }, cat))) ? { groupe: { membres: party }, test: voies } : null);

/** Le groupe qui répare un navire de mer. MDG 69 l.5 */
export const reparateurDuGroupe = (party: readonly Combatant[], cat: Catalogue = catalogueDuProcessus()): ReparationDuGroupe | null =>
  reparateurParmi(party, voiesDuConstructeur(false, cat), cat);

/** La réparation par le groupe : ses membres, et les Tests de Métier au choix. */
type ReparationDuGroupe = { groupe: GroupeDuTest; test: VoieDuTest[]; monde?: never };

export type PorteurDeReparation =
  | ReparationDuGroupe
  | { monde: string; groupe?: never; ligne: { test: RollRequest['test']; valeur: number } };

/** Le Test de réparation `id`, de genre `kind`, de la coque que garde `garde`, tenu par `porteur`, sous le titre `titre` de son chantier.
 *  MSRC 39 l.37 */
export function etapeDeReparation(
  get: Get, id: string, titre: PlayerText, kind: GenreDEtape, garde: PorteurDeCoque, porteur: PorteurDeReparation, stake: StakeRef, meta?: CascadeStepMeta,
): BuiltCascadeStep | undefined {
  const { catalogue: cat } = get();
  return monoStep({
    ...porteur, id, kind, icon: 'voyage/reparer', contexte: 'reparation',
    label: composeRollLabel(undefined, titre, porteur.monde ? porteur.ligne.test : {}, cat),
    difficulty: difficulteDeReparation(DIFFICULTE_PAR_DEFAUT, vesselNavalTraits(garde, cat), cat), stake, meta,
  }, cat);
}

type DeDeReparation = { kind: GenreDEtape; tirage: Tirage; mod?: number };

/** MDG 69 l.7 ; MSRC 30 l.7 ; EDOC 047 l.44 */
export function desDeReparation(
  step: CascadeStep, duree?: DeDeReparation, degats?: DeDeReparation & { label: PlayerText },
): BuiltCascadeStep[] {
  const de = ({ kind, tirage, mod }: DeDeReparation, label: PlayerText, unite?: string) => dieStep({
    id: `${step.id}-${kind}`, kind, worldOwner: true, icon: 'voyage/reparer', label, spec: { ...tirage.dice }, mod, unite, meta: step.meta,
  });
  return [
    ...(degats ? [de(degats, degats.label)] : []),
    ...(duree ? [de(duree, t('sv.reparationDuGroupeDuree'), 'h')] : []),
  ].filter((x): x is BuiltCascadeStep => !!x);
}

/** Blessures `tirees` de la réparation par le groupe, au plus les manquantes et ce que paient les pièces détachées du
 *  groupe (`encDePiecesDetachees`), qu'elle consomme, la cale d'abord, puis les héros dans l'ordre du groupe ; la
 *  réparation temporaire est levée, les Critiques restent. Rend les faits des pièces prises aux héros, des Blessures
 *  restaurées et de la levée.
 *  MDG 69 l.5-7 ; MDG 80 l.43, MDG 81 l.110 ; MDG 56 l.99 */
export function reparerLaCoqueParLeGroupe(get: Get, set: Set, tirees: number): Applique {
  const vessel = garanti(get().vessel, 'navire', 'navire réparé au chantier');
  const cat = get().catalogue;
  const facteur = facteurDeReparation(vesselNavalTraits(vessel, cat), cat);
  const party = get().party;
  const n = Math.min(tirees, plafondDeLaReparationDuGroupe(vessel, party, get().catalogue));
  const enc = piecesDeLaReparation(n, facteur, get().catalogue);
  const libelle = t('sv.reparationDuGroupeBlessures');
  const debit = garanti(debiterPiecesDetachees(vessel, party, enc, { libelle }, cat), enc, 'pièces de la réparation plafonnée');
  set({ party: debit.party, vessel: debit.vessel });
  const soin = n > 0 ? appliquerAuNavire(get, set, { type: 'ops', on: 'navire', ops: [{ op: 'heal', amount: n }] }, {
    idNeuf: get().forgerUnId, auteurId: null, label: libelle,
  }) : [];
  return [...debit.faits, ...soin, ...leverLaReparationTemporaire(get, set, { libelle })];
}
