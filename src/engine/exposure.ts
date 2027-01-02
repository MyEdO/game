/**
 * Exposition. LDB 18 l.324-332 ; LDB 65 l.44 ; MDG 76 l.43-45 ; MDG 63 l.43-65
 */
import type { EntreeDuJournal, SourceDuFait } from './journal';
import { ligneDeRegle, refDeRegle } from './reglesChiffrees';
import {
  estLigneDeDR,
  CHAR_LABELS,
  type ActiveEffect,
  type LigneDeDR,
  type Combatant,
  type CharKey,
  type ContexteDeTest,
  type ItemInstance,
} from './types';
import { finDEffet, perteSansCritique, poserInconscientSiAbsent, removeActiveEffects } from './conditions';
import { poserLEtat } from './poseDesEtats';
import { fateSaveOrDie } from './fortune';
import { bonusDe } from './characteristics';
import { bonusContreLesDegats } from './mitigation';
import { entreeDeFait, faitDeMartyr, type Applique } from './faits';
import { campOf } from './relations';
import { applyActiveEffect } from './effetsActifs';
import type { OpsCtx } from './ops/contexte';
import { hasCapability, itemCapability, objetsAuMonde } from './capabilities';
import { garanti } from '../lib/garanti';
import {
  blessuresDExposition,
  chuteSansCritique,
  degatsDePrivation,
  releverBlessuresDExposition,
  EFFET_D_EXPOSITION,
  penaliteDEchec,
  PREMIER_ECHEC,
} from './passifsDePrivation';
import { encombrementPorte } from './items/charge';
import { estUneArmureDuPorteur } from './items/dotations';
import { itemLabel } from './items/don';
import { prisesEntieres, retirerLesUnites, unitesDeLObjet } from './items/inventaire';
import { t } from '../i18n';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { ModLine } from './combat';
import { effetsAgissants, leverLaSuspension, suspendSource } from './suspension';
import { opsDuPorteur, passiveMods } from './trauma';
import { renvoiDeLObjet } from './items/connaissance';
import { COND } from './etatsNommes';

/** Le degré de rigueur d'un temps, froid ou chaud. LDB 18 */
export type ExposureSeverity = 'clement' | 'difficile' | 'extreme';

/** Le personnage PORTE-t-il une protection contre les intempéries (Manteau/Cape, LDB 65 l.44) ? Capacité
 *  `weatherProtection` AGRÉGÉE et GATÉE sur le port (`engine/capabilities`) — une cape doit être PORTÉE
 *  pour protéger du froid ; lue PAR ID (≠ nom de l'objet). */
export function hasCoat(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return hasCapability(c, 'weatherProtection', cat);
}

/** Les places d'abri du paquetage de `party` (`placesDAbri`, NON gaté sur le port). LDB 74 l.62 ; CRB 100 l.62 */
export const placesDAbriDe = (party: readonly Combatant[]): number =>
  party.flatMap(objetsAuMonde).reduce((n, it) => n + (it.capabilities?.placesDAbri ?? 0), 0);

/** Les ids de ceux de `party` que ses tentes abritent, dans l'ordre du groupe, une place chacun. LDB 74 l.62 ; CRB 100 l.62 */
export const abritesParLaTente = (party: readonly Combatant[]): string[] =>
  party.filter((h) => !h.dead).slice(0, placesDAbriDe(party)).map((h) => h.id);

/** Les ids de ceux de `party` que ses tentes abritent de l'Exposition du camp. Règle optionnelle maison `exposition-tente-annule`. LDB 74 l.62 */
export const abritesDeLExposition = (party: readonly Combatant[], cat: Catalogue): string[] =>
  (regle('exposition-tente-annule', cat) === false ? [] : abritesParLaTente(party));

/** Le couchage du paquetage de `c` (`couchage`, NON gaté sur le port). CRB 037 l.59 */
const couchageDe = (c: Combatant): ItemInstance | undefined => c.items?.find((i) => itemCapability(i, 'couchage') && unitesDeLObjet(i) > 0);

/** Ceux de `campeurs` qui n'ont ni tente où dormir (`abritesParLaTente`), ni couchage. CRB 030 l.31 */
export const sansMaterielDeCamp = (campeurs: readonly Combatant[]): Combatant[] =>
  campeurs.filter((c) => !abritesParLaTente(campeurs).includes(c.id) && !couchageDe(c));

/** Le DR des vêtements portés contre le froid. MDG 76 l.45 */
function drDesVetements(c: Combatant, cat: Catalogue): LigneDeDR[] {
  return (c.items ?? []).flatMap((i) => (i.equipped && i.capabilities?.drContreLeFroid
    ? [{ label: itemLabel(i, cat), famille: 'jet' as const, dr: i.capabilities.drContreLeFroid, ref: renvoiDeLObjet(i) ?? refDeRegle('exposition') }] : []));
}

/** Volet d'Exposition. LDB 18 l.328, l.332 */
export type ExposureKind = 'froid' | 'chaleur';

/** Le volet d'Exposition que nomme le contexte d'un Test, s'il en nomme un. LDB 18 l.324-332 */
export const voletDuContexte = (contexte: ContexteDeTest | undefined): ExposureKind | undefined =>
  (contexte === 'froid' || contexte === 'chaleur' ? contexte : undefined);
/** Les Caractéristiques que réduit un deuxième échec d'Exposition, par volet. LDB 18 */
export const SECOND_FAIL: Record<ExposureKind, CharKey[]> = {
  froid: ['capacite-de-combat', 'force', 'endurance', 'initiative', 'intelligence', 'force-mentale', 'sociabilite'],
  chaleur: ['capacite-de-combat', 'capacite-de-tir', 'force', 'endurance', 'initiative', 'agilite', 'dexterite', 'sociabilite'],
};

/** CRB 037 l.57-59 */
export const perilDExposition = (e: ActiveEffect): boolean => !!e.perilDExposition;

/** La mise à l'abri lève le péril mortel, le répit seul dissipe les pénalités. #6164 c.7652158286 */
export function mettreALAbri(c: Combatant, cat: Catalogue): Applique {
  const portes: Applique = [];
  const echus = removeActiveEffects(c, perilDExposition, portes, cat);
  return [...echus.map((e) => finDEffet(c, e)), ...portes];
}

/** Les lignes de DR du Test d'Exposition de volet `kind`. MDG 76 l.45 ; CRB 037 l.57-59 ; CRB 100 l.46 */
export function drDExposition(c: Combatant, kind: ExposureKind, cat: Catalogue, auRepos = false): LigneDeDR[] {
  return [...(kind === 'froid' ? drDesVetements(c, cat) : []), ...drDeRepos(c, kind, cat, auRepos)];
}

/** CRB 037 l.57-59 ; CRB 100 l.46. Un seul couchage utilisé au repos, dans le paquetage du campeur. */
function drDeRepos(c: Combatant, kind: ExposureKind, cat: Catalogue, auRepos: boolean): LigneDeDR[] {
  const couchage = kind === 'froid' && auRepos && couchageDe(c);
  if (kind === 'froid' ? !couchage : c.items?.some((i) => i.equipped && estUneArmureDuPorteur(i))) return [];
  const ligne = ligneDeRegle('exposition', couchage ? 'couchage' : 'sans-armure', {}, cat);
  if (!ligne || !estLigneDeDR(ligne)) return [];
  return [couchage ? { ...ligne, label: itemLabel(couchage, cat) } : ligne];
}

/** Rang du prochain échec d'Exposition de volet `kind` de `c` (argument `failures` d'`applyExposureFailure`), lu de
 *  ses effets d'Exposition persistés. LDB 18 l.328, l.332 */
export function exposureFailureRank(c: Combatant, kind: ExposureKind): number {
  const effets = (c.activeEffects ?? []).filter((e) => e.effectId === EFFET_D_EXPOSITION[kind]);
  // CRB 037 l.57-59 : un effet par rang de Désavantage, sans pénalité de Caractéristique.
  const posed = effets.length;
  if (posed && !effets[0].characteristic) return Math.min(3, posed + 1);
  const first = PREMIER_ECHEC[kind].length;
  if (posed >= first + SECOND_FAIL[kind].length) return 3;
  return posed >= first ? 2 : 1;
}

/** Les effets du dernier Test d'Exposition de volet `kind` que `c` a raté, vides sans échec. CRB 037 l.57-59 ; LDB 18 l.328, l.332 */
export function echecsDExpositionPoses(c: Combatant, kind: ExposureKind): ActiveEffect[] {
  const effets = (c.activeEffects ?? []).filter((e) => e.effectId === EFFET_D_EXPOSITION[kind]);
  if (effets.length && !effets[0].characteristic) return effets.slice(-1);
  const premier = PREMIER_ECHEC[kind].length;
  return effets.length > premier ? effets.slice(premier) : effets;
}

/** Retranche à `c` son dernier Test d'Exposition de volet `kind` raté ; les Blessures perdues le restent. TOS 21 l.7 */
export function retirerUnEchecDExposition(c: Combatant, kind: ExposureKind, cat: Catalogue): Applique {
  const portes: Applique = [];
  const poses = echecsDExpositionPoses(c, kind);
  const leves = removeActiveEffects(c, (e) => poses.includes(e), portes, cat);
  return [...leves.slice(0, 1).map((e) => finDEffet(c, e)), ...portes];
}

/** Nombre de Tests d'une nuit dehors selon sévérité et abri : règles maison `exposition-tests-nuit-difficile` et
 *  `exposition-tests-nuit-extreme`. LDB 18 l.326 */
export function exposureTestCount(severity: ExposureSeverity, sheltered: boolean, cat: Catalogue = catalogueDuProcessus()): number {
  if (severity === 'clement') return 0;
  const difficile = Number(regle('exposition-tests-nuit-difficile', cat));
  const extreme = Number(regle('exposition-tests-nuit-extreme', cat));
  if (severity === 'extreme') return sheltered ? difficile : extreme;
  return sheltered ? 0 : difficile;
}

/** Protection magique contre les intempéries du `volet` (op `weatherWard`), par un effet ou par un passif : aucun Test
 *  d'Exposition tant qu'elle dure. DPG 34 l.201 */
export function isWeatherWarded(c: Combatant, volet: ExposureKind, cat: Catalogue): boolean {
  return effetsAgissants(c).some((e) => e.weatherImmune) || passiveMods(c, cat).some(({ op }) => op.op === 'weatherWard' && !op.tenue && (op.volet ?? volet) === volet);
}

/** `c` ignore-t-il le malus de qui est mal vêtu contre l'Exposition de volet `kind` (`weatherWard` de `tenue`) ? VDM 67 l.23 */
export const malVetuSansMalus = (c: Combatant, kind: ExposureKind, cat: Catalogue): boolean =>
  passiveMods(c, cat).some(({ op }) => op.op === 'weatherWard' && !!op.tenue && (op.volet ?? kind) === kind);

/** Caractéristiques DU PREMIER échec d'Exposition (`PREMIER_ECHEC`), en libellés du catalogue — SOURCE
 *  du descripteur d'enjeu de l'étape (`stakes.json`, `voyage-exposition`) : chaque terme est
 *  l'effet que `applyExposureFailure` applique RÉELLEMENT, jamais une explication rédigée. PUR. */
export function exposureFirstFailChars(kind: ExposureKind = 'froid'): string {
  return PREMIER_ECHEC[kind].map((k) => CHAR_LABELS[k]).join('/');
}

/** La pénalité sans manteau ni cape d'un Test d'Exposition de volet `kind`, en ligne nommée sur la cible (#1112) ;
 *  `exposition-sans-manteau`. LDB 18 l.332 ; LDB 65 l.44 */
export function exposureCoatMods(c: Combatant, kind: ExposureKind, cat: Catalogue = catalogueDuProcessus()): ModLine[] {
  if (kind !== 'froid' || hasCoat(c, cat) || malVetuSansMalus(c, kind, cat)) return [];
  const pen = Number(regle('exposition-sans-manteau', cat));
  return pen ? [{ label: t('exp.noCoatMod'), value: -pen, famille: 'jet', ref: refDeRegle('exposition') }] : [];
}

/** L'identité de la suspension qu'un abri d'Étape pose sur l'Exposition (`abriterDeLExposition`). */
const ABRI_DE_LETAPE = 'abri-d-etape';

/** L'abri de l'Étape suspend, dès la minute `minute`, les pénalités d'Exposition de `c` (`suspendSource`), au plus le temps
 *  que durent celles qu'il porte ; ses États restent. Lustria 83 l.72 ; LDB 18 l.328 */
export function abriterDeLExposition(c: Combatant, minute: number, cat: Catalogue): void {
  suspendSource(c, refDeRegle('exposition'), { scale: 'clock', until: minute + regle('exposition-dissipation-heures', cat) * 60 + 1 }, t('exp.abri'), ABRI_DE_LETAPE);
}

/** `c` quitte l'abri de l'Étape (`abriterDeLExposition`). Lustria 83 l.72 */
export function quitterLAbriDeLEtape(c: Combatant): void {
  leverLaSuspension(c, ABRI_DE_LETAPE);
}

/** L'objet de `c` qui compte le plus dans son Encombrement (`encombrementPorte`, strictement positif), `undefined` si rien
 *  n'y compte. LDB 18 l.330 ; LDB 61 l.29 */
export function heaviestPossession(c: Combatant, cat: Catalogue = catalogueDuProcessus()): ItemInstance | undefined {
  return (c.items ?? []).reduce<{ it: ItemInstance; enc: number } | undefined>((best, it) => {
    const enc = encombrementPorte(it, c, cat);
    return enc > 0 && (!best || enc > best.enc) ? { it, enc } : best;
  }, undefined)?.it;
}

/** Retire de l'inventaire de `c` sa Possession la plus lourde et ce qu'elle contient (`prisesEntieres`), dites dans `a` sous `source` ; rien sans
 *  objet à jeter. Mute `c`. LDB 18 l.330 */
export function dropHeaviestPossession(c: Combatant, a: Applique, source: SourceDuFait, cat: Catalogue): void {
  const it = heaviestPossession(c, cat);
  if (it) retirerLesUnites(c, prisesEntieres(c, [it]), a, source, cat);
}

/**
 * Applique la `failures`-ième défaillance d'Exposition de genre `kind`, subie au Test de la minute `minuteDuTest`,
 * puis fixe l'échéance de toutes les pénalités d'Exposition de `c` (`fixerLEcheanceDExposition`). Mute `c` ;
 * renvoie le journal et les Blessures infligées, que `perdre` retire hors d'une chute sans Critique (`chuteSansCritique`), `jet` tenant le d10 qu'elle demande (`deDExposition`) ;
 * `martyr` les reçoit à la place de `c` (`OpsCtx.martyrDe`). LDB 18 l.328, l.332 ; LDB 43 l.107
 */
export function applyExposureFailure(
  c: Combatant, failures: number, jet: number | null, kind: ExposureKind, minuteDuTest: number, cat: Catalogue, perdre: NonNullable<OpsCtx['onPerteHorsCoup']>,
  minutesDejaEcoulees = 0, martyr: ReturnType<NonNullable<OpsCtx['martyrDe']>> = null,
): { log: EntreeDuJournal[]; wounds: number } {
  const log: EntreeDuJournal[] = [];
  const label = kind === 'froid' ? t('exp.labelFroid') : t('exp.labelChaleur');
  const effectId = EFFET_D_EXPOSITION[kind];
  const avant = c.wounds.current;
  const desavantage = penaliteDEchec('exposition', cat) === 'desavantage';
  const sansCritique = chuteSansCritique('exposition', cat);
  const source = { kind: 'regle', id: 'exposition' } as const;
  const facteur = opsDuPorteur(c, 'gainMultiplie', cat).reduce((n, o) => (o.exposition === kind ? n * o.facteur : n), 1); // EDOC 084 l.42
  let wounds = 0;
  if (failures <= 2) {
    const pertes: Applique = [];
    if (desavantage) {
      // CRB 037 l.57-59
      applyActiveEffect(c, { label, effectId, source, bonus: 0, duration: { scale: 'permanent' }, expiresOnRespite: true }, pertes, cat);
    } else for (const k of (failures === 1 ? PREMIER_ECHEC : SECOND_FAIL)[kind]) {
      applyActiveEffect(c, { label, effectId, source, characteristic: k, bonus: -10 * facteur, duration: { scale: 'permanent' }, expiresOnRespite: true }, pertes, cat);
    }
    const extenue = kind === 'chaleur' ? poserLEtat(c, 'extenue', facteur, cat, { source: { entite: source, libelle: label } }) : []; // LDB 18 l.328
    const penalite = entreeDeFait(c, {
      genre: 'privation', cible: c.id, camp: campOf(c), besoin: kind, valeur: 1,
      ...(failures === 2 ? { aggrave: true } : {}), ...(desavantage ? { desavantage: true } : {}),
    });
    log.push(penalite, ...pertes, ...extenue);
  } else {
    wounds = degatsDePrivation(bonusContreLesDegats(martyr?.pretre ?? c, cat) + (martyr?.ajoutAuBE ?? 0), garanti(jet, c.id, 'dé de l’Exposition')) * facteur; // LDB 18 l.328, l.332
    const consequences: Applique = martyr ? [entreeDeFait(c, faitDeMartyr(c, martyr.pretre), { entite: source, libelle: label })] : [];
    const dues = blessuresDExposition(c, kind);
    const perdues = (sansCritique ? perteSansCritique(cat) : perdre)(martyr?.pretre ?? c, { blessures: wounds, lieu: 'corps', auteur: null, mitigation: { pa: 'ignores', be: 'deduit' }, source: { entite: source, libelle: label } }, consequences);
    log.push(...consequences);
    if (c.dead) return { log, wounds };
    releverBlessuresDExposition(c, kind, dues + (martyr ? 0 : perdues)); // MSRC 10 l.115
  }
  const chute = avant > 0 && c.wounds.current <= 0;
  let echeance: EntreeDuJournal | undefined;
  if (sansCritique && chute) {
    // CRB 037 l.57-59. Un soin et une rechute ne repoussent pas l'échéance.
    log.push(...poserInconscientSiAbsent(c, null, cat));
    if (!c.activeEffects?.some(perilDExposition)) {
      const heures = bonusDe(c, 'endurance', undefined, cat);
      const reste = heures * 60 - minutesDejaEcoulees;
      if (reste <= 0) fateSaveOrDie(c, { genre: 'effet', source }, null, false, log, cat);
      else {
        applyActiveEffect(c, { perilDExposition: kind, label: t('exp.peril'), source, bonus: 0,
          duration: { scale: 'clock', until: minuteDuTest + reste } }, log, cat);
        echeance = entreeDeFait(c, { genre: 'privation', cible: c.id, camp: campOf(c), besoin: kind, valeur: 0, heuresAvantMort: reste / 60 });
      }
    }
  } else if (!sansCritique && kind === 'froid' && chute) { // LDB 18 l.332
    log.push(...poserLEtat(c, COND.inconscient, 1, cat, { auteur: null }));
  }
  if (echeance) log.push(echeance);
  fixerLEcheanceDExposition(c, minuteDuTest, cat);
  return { log, wounds };
}

/** Échéance des pénalités d'Exposition de `c` (`ActiveEffect.expiresOnRespite`), fixée par le Test d'Exposition
 *  subi à la minute `minuteDuTest` : toutes, celles qu'il vient de poser comprises, échoient d'un bloc une fois
 *  écoulées plus de `exposition-dissipation-heures` heures sans autre Test (la minute de plus fait du seuil
 *  d'`echuAHorloge` une borne stricte). LDB 18 l.328, l.332 */
export function fixerLEcheanceDExposition(c: Combatant, minuteDuTest: number, cat: Catalogue): void {
  const until = minuteDuTest + regle('exposition-dissipation-heures', cat) * 60 + 1;
  for (const e of c.activeEffects ?? []) if (e.expiresOnRespite) e.duration = { scale: 'clock', until };
}
