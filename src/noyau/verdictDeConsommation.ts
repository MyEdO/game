/**
 * LE VERDICT D'USAGE d'un consommable : ce qu'il poserait à qui le prend ou le reçoit, sa Dose, la Compétence de sa
 * préparation. PUR : le consommable pris (`utiliserLObjet`) et l'acte de soin `remede` le lisent ; `consumableFlow` le joue.
 */
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { Combatant, ItemInstance, EffectSource } from '../engine/types';
import {
  USAGE_D_UNE_QUALITE,
  cleDeDose,
  doseDejaPrise,
  minutesDeLUsage,
  seDepece,
  usagePayeDuMouvement,
  type PeriodeDeDose,
  refusDUsage,
  preparationVisee,
  usageBrutDe,
  dosesRestantes,
  usageDeLObjet,
  type UsageVise,
} from '../engine/consumables';
import { catalogueDu } from '../engine/catalogueDu';
import { ficheDObjetPorte } from '../engine/items/naissance';
import { unitesDeLObjet } from '../engine/items/inventaire';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { evalCondition, type ConditionCtx } from '../engine/conditionsDuFlux';
import { type Condition, type FlowTest } from '../engine/flowCore';
import { resoudreFlowTest } from '../engine/decisionDuTest';
import { conditionCtxDe } from './bourseFlow';
import { preparationSchema, type PreparationId } from '../data/schemas/grammaire/valeurs/enums';
import { libelleDeValeur } from '../data/schemas/grammaire/meta';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { refusHorsDAction } from './refusDuTour';
import { buildActorView } from '../engine/actorView';
import { reussiteSansObjet } from '../engine/ops/sansObjet';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { refusMouvementEntame, refusSansMouvement } from './refusDuTour';
import { nomDe } from '../engine/nom';
import { dataLabel } from '../data/schemas/dataLabel';
import { dayIndex, MINUTES_PER_DAY } from '../engine/clock';
import { formeDePreparation } from '../engine/activities';
import type { Jeu } from './etat';
import { acteursEnJeu } from './monde/combatants';
import { faitsDuLieu, type EtatDuLieu } from './faitsDuLieu';
import { tuSi } from '../engine/ruleRefs';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

/** ConditionCtx de SCÈNE augmenté du BUVEUR comme acteur (`target` ET `caster`) — les Conditions
 *  d'acteur (`has group elfe` de la Fleur de lune, `compare woundsCurrent` de la Potion de guérison)
 *  s'évaluent sur LUI, les Conditions de scène (flags/horloge/bourse) restent celles du monde. */
export function drinkerCtx(s: EtatDuLieu, hero: Combatant): ConditionCtx {
  const view = buildActorView(hero, catalogueDu(s));
  return { ...conditionCtxDe(s), target: view, caster: view, faitsDuLieu: () => faitsDuLieu(() => s).duCorps(hero) };
}

/** Les ops que le Flow d'un consommable pose à son buveur, chaque `si` jugé sur lui (`cc`), chaque Test qu'il ne joue pas
 *  (`joue`) sauté et chaque `choix` par toutes ses options : à la réussite de ses Tests (`issues: 'reussite'`), ou à l'une quelconque de leurs issues
 *  (`'toutes'`) ; `null` si une feuille atteinte n'est pas une op : son effet ne se lit pas en ops. */
function opsAtteintes(f: Flow, cc: ConditionCtx, issues: 'reussite' | 'toutes', joue: (test: FlowTest) => boolean, cat: Catalogue = catalogueDuProcessus()): GameOp[] | null {
  const de = (fs: (Flow | undefined)[]): GameOp[] | null => {
    const parts = fs.filter((x): x is Flow => !!x).map((x) => opsAtteintes(x, cc, issues, joue, cat));
    return parts.some((p) => p == null) ? null : parts.flatMap((p) => p!);
  };
  switch (f.kind) {
    case 'effet': return f.effet.type === 'ops' ? f.effet.ops : null;
    case 'sequence': return de(f.etapes);
    case 'si': return de([evalCondition(f.condition, cc, cat) ? f.alors : f.sinon]);
    case 'test': return !joue(f.test) ? [] : de(issues === 'reussite' ? [f.reussite] : [f.reussite, f.echec]);
    case 'choix': return de(f.options.map((o) => o.flow));
    case 'repartition': return de([f.effects]);
    case 'pourChaque':
    case 'repeter': case 'quantite': return null;
  }
}

/** Les ops que le Flow `flow` d'un consommable poserait à `patient` (`opsAtteintes`), selon l'issue de ses Tests. */
export function opsDeLUsage(s: EtatDeConsommation, patient: Combatant, flow: Flow, issues: 'reussite' | 'toutes'): GameOp[] | null {
  const cc = drinkerCtx(s, patient);
  return opsAtteintes(flow, cc, issues, (test) => resoudreFlowTest(test, { cc, sujet: patient, catalogue: catalogueDu(s) }).joue, catalogueDu(s));
}

/** État que lit le verdict de consommation : les conditions du monde, l'horloge, la fiche courante de l'objet et les
 *  héros en jeu (`acteursEnJeu`). */
export type EtatDeConsommation = EtatDuLieu & Pick<Jeu, 'campaignNarratif'>;

/** L'objet et la préparation dont `item` donne l'usage `vise` : les siens, ou ceux qu'une pièce récoltée donne telle quelle
 *  (`usageBrutDe`) ; `undefined` hors catalogue. MSRC 09 l.7-23 ; ZI 47 l.27-30 */
function objetDeLUsage(item: ItemInstance, vise: UsageVise | undefined, cat: Catalogue): { trappingId: string; spec?: string; preparation?: PreparationId } | undefined {
  const brut = usageBrutDe(item, cat, vise);
  if (brut) return { trappingId: brut.produit, preparation: brut.preparation };
  const preparation = preparationVisee(vise);
  return item.trappingId ? { trappingId: item.trappingId, ...(item.spec !== undefined ? { spec: item.spec } : {}), ...(preparation ? { preparation } : {}) } : undefined;
}

/** La provenance de ce que pose l'usage `vise` de l'objet `item` (`objetDeLUsage`), `undefined` hors catalogue. MSRC 09 l.7-23 */
export function sourceDeLUsage(item: ItemInstance, vise: UsageVise | undefined, cat: Catalogue): EffectSource | undefined {
  const objet = objetDeLUsage(item, vise, cat);
  return objet && tuSi(item.nomTu !== undefined, { kind: 'objet' as const, id: objet.trappingId, ...(objet.preparation ? { preparation: objet.preparation } : {}) });
}

/** Clé (`cleDeDose`), période de la Dose de l'usage `vise` de `item` et jour de jeu qui la date, lus de sa fiche
 *  courante (`usageDeLObjet`) ; `null` sans Dose à période. */
export function doseDe(s: EtatDeConsommation, item: ItemInstance, vise: UsageVise | undefined): { cle: string; periode: PeriodeDeDose; jour: number } | null {
  const cat = catalogueDu(s);
  const periode = usageDeLObjet(item, objetDuNarratif(s.campaignNarratif, cat), cat, vise)?.usage.dose;
  const objet = objetDeLUsage(item, vise, cat);
  return periode && periode !== 'comptee' && objet ? { cle: cleDeDose(objet, objet.preparation), periode, jour: dayIndex(s.gameTime) } : null;
}

/** Refus d'utiliser un objet, geste du groupe engagé, par `hero` hors des héros en jeu (`acteursEnJeu`) : hors de la
 *  rencontre, ou en réserve d'une compagnie ; `null` s'il est en jeu. MyEdO/game#5251 */
export function refusHorsDuJeu(s: Pick<Jeu, 'battle' | 'party'>, hero: Combatant): RaisonDuRefus | null {
  if (acteursEnJeu(s).some((c) => c.id === hero.id)) return null;
  return s.party.some((h) => h.id === hero.id) ? { motif: 'consommableHorsRencontre', qui: nomDe(hero) } : { motif: 'objetHorsDesHeros' };
}

/** La Compétence qu'exige la première branche de `f` que `cc` ferme sans rien poser à la place, `undefined` sans elle.
 *  MSRC 09 l.11, l.15, l.19 */
function competenceManquante(f: Flow, cc: ConditionCtx, cat: Catalogue = catalogueDuProcessus()): Extract<Condition, { kind: 'skill' }> | undefined {
  if (f.kind === 'sequence') return f.etapes.map((x) => competenceManquante(x, cc, cat)).find((x) => x);
  if (f.kind !== 'si') return undefined;
  if (evalCondition(f.condition, cc, cat)) return competenceManquante(f.alors, cc, cat);
  return f.sinon ? competenceManquante(f.sinon, cc, cat) : f.condition.kind === 'skill' ? f.condition : undefined;
}

/** Refus d'user de `item` dans son usage `vise`, sinon la première forme de sa fiche : au-delà de ses jours de garde, une forme
 *  que l'état de son composant ne donne pas, ou qui s'est gardée trop longtemps ; de `item` qu'aucun composant ne date, celle
 *  qu'aucun Métier ne prépare. ZI 47 l.15-33 ; CRB 031 l.50, l.54 */
function refusDeLaForme(s: EtatDeConsommation, item: ItemInstance, vise: UsageVise | undefined): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  const fiche = ficheDObjetPorte(item, objetDuNarratif(s.campaignNarratif, cat));
  const seGarde = (jours: number, le: number): boolean => jours * MINUTES_PER_DAY > s.gameTime - le;
  if (fiche?.joursDeGarde !== undefined && item.preparee && !seGarde(fiche.joursDeGarde, item.preparee.le)) return { motif: 'objetPerime', objet: dataLabel(item.label), jours: fiche.joursDeGarde };
  const visee = preparationVisee(vise);
  const forme = visee && formeDePreparation(visee, cat) ? visee : fiche?.preparation;
  const regle = forme && fiche?.fabrication?.composant ? formeDePreparation(forme, cat) : undefined;
  if (!forme || !regle) return null;
  const garde = item.preparee?.etat ? seGarde(regle.jours[item.preparee.etat] ?? 0, item.preparee.le) : regle.voies !== undefined;
  return garde ? null : { motif: 'preparationPerimee', objet: dataLabel(item.label), preparation: forme };
}

/** Refus d'user de `item` sur `patient`, qui le prend ou le reçoit, dans son usage `vise` : périmé (`refusDeLaForme`), quand il en a déjà pris sa dose dans
 *  la période en cours (LDB 72 l.22-30), quand la Compétence de sa préparation manque
 *  (`competenceManquante`), quand son Flow ne lui poserait rien (ses conditions jugées sur lui), ou quand
 *  son effet réussi n'aurait rien à lui changer (`reussiteSansObjet`, jugée avant le Test) : l'objet n'est pas
 *  perdu pour rien. LDB 72 l.24 */
export function refusDUsageSur(s: EtatDeConsommation, patient: Combatant, item: ItemInstance, flow: Flow, vise?: UsageVise): RaisonDuRefus | null {
  const perime = refusDeLaForme(s, item, vise);
  if (perime) return perime;
  const dose = doseDe(s, item, vise);
  if (dose && doseDejaPrise(patient, dose.cle, dose.periode, dose.jour)) return { motif: 'doseDejaPrise', qui: nomDe(patient), objet: dataLabel(item.label), periode: dose.periode };
  const competence = competenceManquante(flow, drinkerCtx(s, patient), catalogueDu(s));
  if (competence) return { motif: 'preparationSansCompetence', objet: dataLabel(item.label), competence: { id: competence.id, ...(competence.spec ? { spec: competence.spec } : {}) } };
  if (flow === USAGE_D_UNE_QUALITE) return s.battle ? null : { motif: 'consommableSansEffet', qui: nomDe(patient), objet: dataLabel(item.label) };
  if (opsDeLUsage(s, patient, flow, 'toutes')?.length === 0) return { motif: 'consommableSansEffet', qui: nomDe(patient), objet: dataLabel(item.label) };
  const ops = opsDeLUsage(s, patient, flow, 'reussite');
  const source = sourceDeLUsage(item, vise, catalogueDu(s));
  const sansObjet = ops ? reussiteSansObjet(patient, ops, { catalogue: catalogueDu(s), avantLeJet: true, ...(source ? { source } : {}) }) : null;
  return sansObjet && { motif: 'consommableSansObjet', qui: nomDe(patient), objet: dataLabel(item.label), sansObjet };
}

/** Le nom de l'usage `vise` de l'objet `item` : sa préparation, ou l'objet dont la pièce récoltée tient lieu (`UsageVise`). */
export const libelleDeLUsage = (vise: UsageVise, cat: Catalogue): string =>
  preparationVisee(vise) ? libelleDeValeur(preparationSchema, vise) : refLabel('trappings', { id: vise }, undefined, cat);

/** Refus de prendre `item` par son porteur `hero` : hors du jeu (`refusHorsDuJeu`), hors combat son porteur mort ou Inconscient (`refusHorsDAction`), un gibier à dépecer (`seDepece`) ou un usage de plusieurs minutes (`minutesDeLUsage`) en plein combat, trop peu de pièces récoltées (`usageBrutDe`),
 *  un usage payé du Mouvement (`usagePayeDuMouvement`) hors combat ou sans le Mouvement entier,
 *  un objet ni porté, ni tenu, ni chargé (`refusDUsage`), périmé ou sans usage sur lui (`refusDUsageSur`). Verdict UNIQUE d'`utiliserLObjet` et de son offre (`gestesDeLObjet`), avant toute consommation. */
export function refusDeConsommer(s: EtatDeConsommation & Pick<Jeu, 'scene'>, hero: Combatant, item: ItemInstance, flow: Flow, vise?: UsageVise): RaisonDuRefus | null {
  const horsDuJeu = refusHorsDuJeu(s, hero);
  if (horsDuJeu) return horsDuJeu;
  const resoudre = objetDuNarratif(s.campaignNarratif, catalogueDu(s));
  const horsDEtat = s.battle ? null : refusHorsDAction(hero, catalogueDu(s));
  if (horsDEtat) return horsDEtat;
  if (s.battle && seDepece(item, resoudre)) return { motif: 'depecageEnCombat' };
  const minutes = s.battle ? minutesDeLUsage(item, resoudre) : undefined;
  if (minutes !== undefined) return { motif: 'usageTropLongEnCombat', objet: dataLabel(item.label), minutes };
  const brut = usageBrutDe(item, catalogueDu(s), vise);
  if (brut && item.spec && unitesDeLObjet(item) < brut.unites) return { motif: 'composantManquant', qui: nomDe(hero), objet: { id: brut.produit }, creatures: [item.spec], unites: brut.unites };
  if (usagePayeDuMouvement(item, resoudre)) {
    const refus = s.battle ? refusSansMouvement(s.scene, s.battle, hero, catalogueDu(s)) ?? refusMouvementEntame(s.battle) : { motif: 'usageHorsCombat' as const };
    if (refus) return refus;
  }
  const demande = usageDeLObjet(item, resoudre, catalogueDu(s), vise)?.usage.dosesParUsage ?? 1;
  const restent = dosesRestantes(item, resoudre);
  if (restent < demande) return { motif: 'dosesInsuffisantes', objet: dataLabel(item.label), restent, demande };
  return refusDUsage(hero, item, s.gameTime, resoudre, catalogueDu(s)) ?? refusDUsageSur(s, hero, item, flow, vise);
}
