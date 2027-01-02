/**
 * LE REMÈDE : l'objet qu'un soigneur administre à un patient par l'acte de soin `remede` : l'usage que le patient reçoit,
 * les objets à portée, et les Rounds que dure son traitement. PUR, lu par l'ouverture du soin, l'infirmerie, les
 * réglages, la fenêtre et la clôture. LDB 67 l.13 ; CRB 040 l.5 ; CRB 091 l.9 ; MSRC 07 l.11
 */
import type { Flow } from '../engine/flowCore';
import type { Combatant, ItemInstance } from '../engine/types';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { flowDUsage, usagesCuratifs } from '../engine/consumables';
import { catalogueDu } from '../engine/catalogueDu';
import { refusDuTestDeSoin, TESTS_DE_SOIN } from '../engine/healing';
import { ficheDObjetPorte } from '../engine/items/naissance';
import { refKey } from '../engine/careerSlots';
import { TIME_COST } from '../engine/timeCost';
import { dataLabel } from '../data/schemas/dataLabel';
import type { PreparationId } from '../data/schemas/grammaire/valeurs/enums';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { instantDuRound, roundOuvertAuxSoins } from './sortieDeLEtat';
import { refusDUsageSur, type EtatDeConsommation } from './verdictDeConsommation';
import { aupresDe, type EtatDesPlaces } from './compagnies';
import type { Jeu } from './etat';
import type { SoinDeclare } from './pendings/soin';

/** Un objet que son porteur offre à un patient : l'usage que le patient reçoit (`preparation`, `flow`) et les Rounds que
 *  dure le traitement. */
export interface Remede { porteur: Combatant; item: ItemInstance; preparation?: PreparationId; flow: Flow; rounds: number }

/** Le remède qu'est l'objet `item` de `porteur` pour `patient` : le premier usage curatif de sa fiche (`usagesCuratifs`) que
 *  `refusDUsageSur` admet sur lui ; à défaut, le refus du premier. */
export function remedeDe(s: EtatDeConsommation, porteur: Combatant, item: ItemInstance, patient: Combatant): Remede | RaisonDuRefus {
  const cat = catalogueDu(s);
  const resoudre = objetDuNarratif(s.campaignNarratif, cat);
  const fiche = ficheDObjetPorte(item, resoudre);
  let refus: RaisonDuRefus | undefined;
  for (const { preparation } of usagesCuratifs(fiche, resoudre)) {
    const flow = flowDUsage(item, resoudre, cat, preparation);
    if (!flow) continue;
    const duPatient = refusDUsageSur(s, patient, item, flow, preparation);
    if (!duPatient) return { porteur, item, flow, rounds: fiche?.roundsDeTraitement ?? 1, ...(preparation ? { preparation } : {}) };
    refus ??= duPatient;
  }
  return refus ?? { motif: 'remedeSansEffet', objet: dataLabel(item.label) };
}

/** `r` est-il un remède, et non le refus que rend `remedeDe` ? */
export const estUnRemede = (r: Remede | RaisonDuRefus): r is Remede => 'porteur' in r && 'flow' in r;

/** Ce qui distingue deux remèdes d'un même porteur : leur objet, leur spécialisation, et l'issue de leur préparation. CRB 031 l.72-83 */
function cleDeRemede({ trappingId, spec, preparee }: ItemInstance): string | undefined {
  const { reussi, sl, critique, maladresse } = preparee?.issue ?? {};
  return trappingId && [refKey(trappingId, spec), reussi, sl, critique, maladresse].join('#');
}

/** Les remèdes de `porteurs` pour `patient`, un par clé (`cleDeRemede`) et par porteur : le premier que `remedeDe` admet. */
export function remedesPour(s: EtatDeConsommation, porteurs: readonly Combatant[], patient: Combatant): Remede[] {
  return porteurs.flatMap((porteur) => {
    const vus = new Set<string>();
    return (porteur.items ?? []).flatMap((item) => {
      const cle = cleDeRemede(item);
      if (!cle || vus.has(cle)) return [];
      const remede = remedeDe(s, porteur, item, patient);
      if (!estUnRemede(remede)) return [];
      vus.add(cle);
      return [remede];
    });
  });
}

/** Ceux qui soignent le patient `id` à l'infirmerie : au soin d'un Round ou d'office (`MedicState.soigneursDuRound`,
 *  `MedicState.retenus`), ceux qui sont auprès de lui (`aupresDe`) ; sinon le groupe, un membre en réserve compris parmi ses
 *  patients. MyEdO/game#5251 ; MyEdO/game#7854 */
export const auChevetDe = (s: EtatDesPlaces & Partial<Pick<Jeu, 'medic'>>, id: string): Combatant[] =>
  (s.medic?.soigneursDuRound || s.medic?.retenus ? aupresDe(s, id) : s.party);

/** Ceux dont les objets sont à portée du soin de `patient` : en combat, le soigneur et le patient au contact ; à
 *  l'infirmerie, le patient et ceux qui le soignent (`auChevetDe`). LDB 15 l.12 */
export const porteursDuSoin = (s: Pick<Jeu, 'battle'> & Partial<Pick<Jeu, 'medic'>> & EtatDesPlaces, soigneur: Combatant | null, patient: Combatant): Combatant[] => {
  const autres = (s.battle ? [soigneur] : auChevetDe(s, patient.id)).filter((c): c is Combatant => !!c && c.id !== patient.id);
  return [...autres, patient];
};

/** Pourquoi `soigneur` ne peut administrer `remede` à `patient`, `null` s'il le peut par l'un des Tests de soin
 *  (`refusDuTestDeSoin`). */
export function refusDAdministrer(s: EtatDeConsommation, soigneur: Combatant | null, remede: Remede, patient: Combatant): RaisonDuRefus | null {
  const refus = TESTS_DE_SOIN.map((test) => refusDuTestDeSoin(soigneur, 'remede', { test, bandages: false, remede: remede.flow }, patient, catalogueDu(s)));
  return refus.includes(null) ? null : refus.find((r) => r!.motif !== 'testHorsDuRemede' && r!.motif !== 'remedeSansTest')!;
}

/** Le Round où se joue un soin : celui du combat ; hors de lui, celui de l'horloge, ou celui que l'infirmerie d'un Round
 *  écoulé tient en suspens (`roundOuvertAuxSoins`, `instantDuRound`). */
function roundDuSoin(s: Pick<Jeu, 'battle' | 'gameTime'> & Partial<Pick<Jeu, 'medic' | 'suspendedCascades'>>): number {
  if (s.battle) return s.battle.round;
  const ouvert = s.medic?.soigneursDuRound ? roundOuvertAuxSoins(s.suspendedCascades?.[s.suspendedCascades.length - 1]) : null;
  return (ouvert ? instantDuRound(ouvert.reprise) : s.gameTime) / TIME_COST.combatRound;
}

/** Le Round du traitement que le soin `ph` joue, sur ceux que dure le remède engagé : la suite de celui que `soigneur` a
 *  mené au Round précédent (`Combatant.traitement`) sur ce patient avec cet objet, sinon le premier ; `null` sans remède
 *  engagé. LDB 67 l.13 ; CRB 091 l.9 */
export function traitementDuSoin(
  s: Pick<Jeu, 'battle' | 'gameTime'> & Partial<Pick<Jeu, 'medic' | 'suspendedCascades'>>, ph: Pick<SoinDeclare, 'targetId' | 'fourniture'>, soigneur: Combatant | undefined, remede: Remede | null,
): { n: number; sur: number; round: number } | null {
  if (!remede) return null;
  const round = roundDuSoin(s);
  const mene = soigneur?.traitement;
  const suivi = mene && mene.patientId === ph.targetId && mene.objet === ph.fourniture && round - mene.round >= 0 && round - mene.round <= 1;
  return { n: Math.min(remede.rounds, suivi ? mene.faits + (round - mene.round) : 1), sur: remede.rounds, round };
}
