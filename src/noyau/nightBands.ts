/**
 * BANDES de la NUIT (#1117 L3) — fabrique UNIQUE des fenêtres de jets de nuit.
 *
 * « Une situation = une fenêtre » : les Tests de nuit qui répondent à la MÊME entrée de règle le MÊME
 * jour ne sont plus N étapes MONO qui défilent, mais UNE bande dont les héros appelés sont les RANGÉES
 * (`BatchParticipant`, jets INDÉPENDANTS `aggregate:'none'`) — calque exact des bandes de Psychologie
 * (L1/L2, `encounterPsychFlow`/`combat/`).
 *
 * CLÉ d'une bande = (entrée de RÈGLE, JOUR). Le jour EN FAIT PARTIE : `runDailyUpkeep` boucle sur les
 * journées franchies (`upkeep.ts`), donc un saut de 3 jours émet 3 Tests de Dessoûlage pour le MÊME
 * héros — trois rangées de même id dans une seule bande seraient INJOIGNABLES (les surfaces de rangée
 * keyent par id nu : `fluxDeJet`, `CascadeModal`). Filet de dernier recours au même endroit :
 * une rangée dont l'id est DÉJÀ pris ouvre une bande de plus (deux Convalescences échéant le même jour
 * chez le même héros), jamais un doublon.
 *
 * EAGER partout comme avant, SAUF deux endroits où l'état lu doit être POSTÉRIEUR :
 *  - abri → Exposition (l'abri décide du nombre de jets, `restFlow`) ;
 *  - vague N → vague N+1 d'Exposition (`nextExposureWave`) : la fabrique rappelée sur l'état d'après la vague N. LDB 18 l.326, l.330
 */
import type { CascadeStep, BatchParticipant } from './pendings/cascade';
import { easeDifficulty } from '../engine/tests';
import type { Combatant, Difficulty } from '../engine/types';
import type { Get, Set } from './flowTypes';
import type { Id } from '../data/schemas/grammaire/ref';
import { isNightTestKind } from '../engine/types';
import { denouerLaRangee, type CascadeApplier } from './cascade';
import { estMembreHorsGroupe, porteurParId } from './monde/combatants';
import { attendSonDestin } from './combat/hitModifiers';
import { touchActors } from './combatOrParty';
import { bandStep, bandRowOfStep, bandCommonMeta, makeBandFactory, type BandSpec } from './bandes';
import { monoStep } from './rollSeam';
import { refusePorte } from './jetMonte';
import { stepPrecision } from './libellesDeJet';
import { surfaceOf, surfaceRow } from './surfaceDesJets';
import { type BuiltCascadeStep } from './stepBrand';
import { EXPOSURE_BAND_KINDS } from './bandesDExposition';
import { drDExposition, exposureCoatMods, isWeatherWarded, malVetuSansMalus, type ExposureKind } from '../engine/exposure';
import { hasCapability } from '../engine/capabilities';
import { encumbrancePenalties } from '../engine/encumbrance';
import { ligneDeRegle } from '../engine/reglesChiffrees';
import { degreDuCiel, type Ciel } from '../engine/ciel';
import { entreeDeSansObjet } from '../engine/journal';
import { nomDe } from '../engine/nom';
import { t } from '../i18n';
import type { StakeRef } from '../data';
import { garanti } from '../lib/garanti';
import { ouvertParSaRegle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { type Applique } from '../engine/faits';

/** Discriminant d'ENTRÉE DE RÈGLE d'une étape de nuit, lu dans son `meta` : la maladie (ou l'origine `source` d'un symptôme
 *  octroyé) et son symptôme
 *  (`maladie-test-quotidien`/`maladie-perte-localisee`/`maladie-persistance`/`maladie-fin-de-duree`/`contagion` sont des entrées DIFFÉRENTES), le volet
 *  froid/chaleur de l'Exposition (LDB 18 l.328 vs l.332) et sa VAGUE. */
function bandEntry(step: CascadeStep): string {
  const m = step.meta ?? {};
  const origine = m.source && `${m.source.kind}:${m.source.id}`;
  return [m.diseaseName ?? origine, m.symptom, m.kind, m.wave].map((v) => (v === undefined ? '' : String(v))).join('|');
}

/** Les étapes dont l'issue tient une maladie, ou la fin d'un symptôme, en suspens : elles se jouent même au porteur qui attend
 *  le choix de son Destin (`attendSonDestin`), que son choix fasse vivre ou non. LDB 20 l.12-14, l.194 ; LDB 17 l.29-32 */
export const ISSUES_DUES: ReadonlySet<string> = new Set([
  'temps-de-maladie', 'destin-de-maladie', 'epreuve-de-maladie', 'maladie-persistance', 'maladie-fin-de-duree', 'maladie-epreuve-tiree', 'maladie-fin-de-symptome',
]);

/** CLÉ de bande d'une étape de nuit : (`kind`, entrée de règle, JOUR). */
export function nightBandKey(step: CascadeStep): string {
  return `${step.kind}|${bandEntry(step)}|${step.meta?.day ?? ''}`;
}

/** Une étape MONO peut-elle rejoindre une bande ? Test de nuit à JET porté par un acteur — un CHOIX
 *  (`exposition-delestage`) reste MONO (`stepReady` exige `result` sur les rangées d'une bande, et le
 *  choix se pose au niveau ÉTAPE : `setCascadeChoice`), un pourcentage pur (`evaluation:'seuil'`) n'est pas un Test, et
 *  une étape déjà en bande passe telle quelle. */
function bandable(step: CascadeStep): boolean {
  return isNightTestKind(step.kind) && step.evaluation !== 'seuil' && !step.participants && !step.options
    && typeof step.actorId === 'string' && step.target != null;
}

/**
 * FABRIQUE : regroupe des étapes MONO de nuit en BANDES, dans l'ordre de leur PREMIÈRE émission. Les
 * étapes hors périmètre (kind hors vocabulaire de nuit, choix, bande déjà formée) traversent INTACTES,
 * à leur place. Ajouter un `kind` de nuit ne coûte rien ici : la clé se dérive de l'étape.
 *
 * DÉCLARATION au socle (`makeBandFactory`, #1262 V2) : la Map keyée, le dédoublement de clé
 * (`bandStepId` — deux jets de MÊME entrée le MÊME jour chez le MÊME héros, deux Convalescences
 * échéant ensemble, ouvrent une bande de PLUS), la place réservée et le mint (`bandStep`, qui pose la
 * POSSESSION : plusieurs dormeurs → `groupOwner`, un seul → SON `actorId`) sont ceux du socle. Le
 * `meta` COMMUN (l'entrée de règle mise en jeu, que porte la clé d'enjeu de l'étape) remonte par
 * `bandCommonMeta` ; ce qui DIVERGE d'un héros à l'autre (Bonus d'Endurance d'une `perteLocalisee`, siège
 * d'une Convalescence) reste sur la rangée.
 *
 * ENTRE et SORT en étapes MINTÉES (#1262 V2) : ce qu'elle regroupe repasse par `bandStep`, ce qu'elle
 * laisse passer garde la marque de son propre mint — la fabrique n'est donc pas une porte dérobée par
 * où une étape manuscrite rejoindrait une séquence.
 */
const grouperLesJetsDeNuit = makeBandFactory<BuiltCascadeStep>({
  passe: (step) => (bandable(step) ? null : step),
  cle: nightBandKey,
  rangee: bandRowOfStep,
  situation: (step, { rang }) => ({
    // L'id de bande porte les DEUX discriminants de sa clé, dans des ESPACES DE NOMS SÉPARÉS (#1277) :
    //  - le JOUR (préfixé `j`), car deux insertions issues du MÊME `step.id` à des jours différents
    //    viennent de DEUX appels distincts à la fabrique, qui ne peut pas les dédoublonner entre eux ;
    //  - le RANG de dédoublement, car deux bandes séparées sous la MÊME clé (deux Convalescences du
    //    même héros) sortiraient sinon avec le même id.
    // Le préfixe est ce qui les sépare : sans lui, un rang `2` et un jour `2` se confondent (une étape
    // de nuit peut n'avoir aucun jour — la file de fin de combat en porte). Le seul lookup-par-id de
    // prod (`meta.nextWaveOf`) viserait la mauvaise fenêtre. Ids RUNTIME-ONLY : aucune sauvegarde ne les rejoue (elle restaure la séquence telle
    // quelle).
    id: step.meta?.day !== undefined ? `bande-${step.id}-j${step.meta.day}${rang > 1 ? `#${rang}` : ''}` : `bande-${step.id}-${rang}`,
    kind: step.kind,
    ...(step.label !== undefined ? { label: step.label } : {}),
    ...(step.icon ? { icon: step.icon } : {}),
    stake: garanti(step.stake, step.id, 'enjeu du jet'),
    ...(step.menace ? { menace: step.menace } : {}),
    ...(step.contexte ? { contexte: step.contexte } : {}),
  }),
  meta: (steps) => bandCommonMeta(steps.map((s) => s.meta)),
});

/** LDB 18 l.294 */
export function nightBands(steps: readonly BuiltCascadeStep[], get?: Get): BuiltCascadeStep[] {
  const bandes = grouperLesJetsDeNuit(steps);
  if (!get || get().battle) return bandes;
  const etat = get();
  const entrantes = new Set(steps);
  return bandes.map((bande) => {
    const rangs = bande.participants;
    if (entrantes.has(bande) || !rangs?.some((r) => r.interactive && surfaceOf(get, r.id))) return bande;
    const estTemoin = (r: BatchParticipant) => r.interactive && estMembreHorsGroupe(etat, r.id);
    if (!rangs.some(estTemoin)) return bande;
    return bandStep(bandSpecOf(bande), rangs.map((r) => (estTemoin(r) ? surfaceRow(get, r.id, r) : r))) ?? bande;
  });
}

/** Conséquence d'UNE RANGÉE de bande de nuit — calque de `CascadeApplier`, joué par porteur : `row`
 *  porte le jet ET la charge utile propre au héros (`row.meta`), la bande porte l'entrée de règle. `dejaDites` : la
 *  rangée a déjà écrit son `applique` au journal, même canal que `CascadeApplier` (`cascade.ts`). */
export type NightRowApplier = (
  get: Get,
  set: Set,
  band: CascadeStep,
  row: BatchParticipant,
  hero: Combatant,
  ctx: { steps: CascadeStep[]; index: number },
) => { applique?: Applique; dejaDites?: true; insert?: readonly BuiltCascadeStep[] } | void;

/** DÉNOUEMENT de BANDE : décide de la liste FINALE d'étapes insérées, à partir de ce que les rangées
 *  ont demandé. Un `kind` qui n'en fournit pas fait passer les insertions par la fabrique (défaut).
 *  Seule l'Exposition en a besoin : ses délestages restent MONO et sa vague suivante ne se construit
 *  qu'APRÈS eux. */
export type NightBandApplier = (
  get: Get,
  set: Set,
  band: CascadeStep,
  ctx: { steps: CascadeStep[]; index: number },
  rowInserts: readonly BuiltCascadeStep[],
) => BuiltCascadeStep[];

/**
 * La conséquence d'un `kind` de nuit SOUS FORME DE BANDE : la boucle par rangée (verdict sur SA rangée,
 * portrait attributeur) est écrite ICI une fois pour toutes, et les étapes INSÉRÉES par les rangées
 * repassent par la fabrique — c'est ainsi que le second Test du dessoûlage (LDB 09 l.483) fait UNE
 * bande de gueule de bois et non N étapes. Une étape sans rangées RENONCE (fail-closed) : aucun
 * `kind` de nuit ne s'applique en MONO.
 */
export function bandeDeNuit(rowFn: NightRowApplier, bandFn?: NightBandApplier): CascadeApplier {
  return (get, set, step, _hero, ctx) => {
    if (!step.participants) return;
    const insert: BuiltCascadeStep[] = [];
    for (const row of step.participants) {
      const hero = porteurParId(get(), row.id);
      if (!hero || !row.result || (attendSonDestin(get(), hero) && !ISSUES_DUES.has(step.kind))) { row.outcome = []; continue; }
      const out = rowFn(get, set, step, row, hero, ctx);
      const lines = denouerLaRangee(row, out?.applique ?? []);
      if (!out?.dejaDites) for (const l of lines) get().ecrireAuJournal(l.entree, row.id);
      if (out?.insert?.length) insert.push(...out.insert);
    }
    set(touchActors(get(), step.participants.map((r) => r.id)));
    const bandeEnCours = get().pendingCascade?.participants === ctx.steps;
    return { insert: bandFn ? bandFn(get, set, step, ctx, insert) : nightBands(insert, bandeEnCours ? get : undefined) };
  };
}

/** DÉCLARATION d'une bande DÉJÀ MONTÉE, relue pour la RE-FABRIQUER (scission, vague suivante) : les
 *  champs de la déclaration, jamais ceux du jeu (`result`, `committed`, `outcome`, `chosen` — une
 *  bande re-fabriquée est une bande NEUVE). C'est ce que le mint (`bandStep`) attend, et c'est lui qui
 *  re-DÉRIVE la possession sur les rangées données. */
function bandSpecOf(band: CascadeStep): BandSpec {
  return {
    id: String(band.id), kind: band.kind,
    ...(band.label !== undefined ? { label: band.label } : {}),
    ...(band.icon ? { icon: band.icon } : {}),
    ...(band.aggregate ? { aggregate: band.aggregate } : {}),
    stake: garanti(band.stake, band.id, 'enjeu de la bande'),
    ...(band.menace ? { menace: band.menace } : {}),
    ...(band.psychologieDeCombat ? { psychologieDeCombat: band.psychologieDeCombat } : {}),
    ...(band.meta ? { meta: band.meta } : {}),
  };
}

/**
 * SCINDE une bande en deux selon un prédicat sur le PORTEUR de chaque rangée — la fenêtre reste UNE
 * par entrée de règle, mais ses rangées peuvent relever de DEUX pilotes (fin de combat : un héros
 * piloté-humain-manuel joue son jet, un témoin est résolu d'office). Chaque moitié est une bande
 * ENTIÈRE, jamais une rangée `interactive:false` glissée dans la bande interactive : le pilote
 * interactif n'auto-roule pas les témoins (`rollBatchParticipants` n'est appelé que par
 * `resolveRemainingCascade`/`runCascadeImmediate`) et la conséquence d'un témoin y serait perdue.
 *
 * Chaque moitié est RE-MINTÉE (`bandStep`, #1262 murage) au lieu d'être recopiée : la possession se
 * re-dérive de SES rangées — une moitié à un seul porteur le NOMME (`actorId`) au lieu de garder le
 * `groupOwner` de la bande d'origine.
 *
 * L'étampe de TRACE (`meta.autoResolved`, #1281) ne se pose PAS ici : mesuré, les
 * rangées de la moitié `others` naissent TOUTES non roulées (33/33) — c'est `runCascadeImmediate` qui
 * les jette, et c'est donc lui qui les étampe (`cascade.rollBatchParticipants`).
 */
export function splitBandRows(band: CascadeStep, keep: (rowId: string) => boolean): { kept?: BuiltCascadeStep; others?: BuiltCascadeStep } {
  const rows = band.participants ?? [];
  const spec = bandSpecOf(band);
  const kept = bandStep(spec, rows.filter((r) => keep(r.id)));
  const others = bandStep({ ...spec, id: `${spec.id}#auto` }, rows.filter((r) => !keep(r.id)));
  return { ...(kept ? { kept } : {}), ...(others ? { others } : {}) };
}

/** Les campeurs vivants d'ids `ids`, relus dans l'état courant ; ni qui attend son Destin (`attendSonDestin`). */
export const campeursVivants = (get: Get, ids: readonly string[]): Combatant[] => ids.flatMap((id) => {
  const h = porteurParId(get(), id);
  return h && !h.dead && !attendSonDestin(get(), h) ? [h] : [];
});

/**
 * VAGUE SUIVANTE d'Exposition, matérialisée quand la précédente est tranchée (délestages compris) : la fabrique
 * `exposureWaveBand` rappelée, sur les porteurs vivants des rangées de la vague courante relus dans l'état courant, avec
 * les entrées que la bande garde dans son `meta` ; ce que la fabrique dit sans jet va au journal. `[]` quand la dernière
 * vague vient d'être jouée. La bande est re-mintée à l'adresse de sa vague (`bandStep`, #1262). LDB 18 l.326, l.330
 */
export function nextExposureWave(get: Get, band: CascadeStep): BuiltCascadeStep[] {
  const m = band.meta ?? {};
  const wave = (m.wave ?? 0) + 1;
  const vagues = m.waves ?? 1;
  if (wave >= vagues || !band.stake) return [];
  const heros = campeursVivants(get, (band.participants ?? []).map((r) => r.id));
  const { bande, applique } = exposureWaveBand(heros, {
    route: band.kind as (typeof EXPOSURE_BAND_KINDS)[number], id: garanti(m.id, band.id, 'bande d’Exposition'), volet: garanti(m.kind === 'froid' || m.kind === 'chaleur' ? m.kind : undefined, band.id, 'volet de l’Exposition'),
    difficulte: garanti(m.difficulte, band.id, 'Difficulté de l’Exposition'), vagues, stake: band.stake,
    etape: m.abrites ? { abrites: m.abrites } : null,
    ...(m.ciel ? { ciel: m.ciel } : {}),
    ...(m.temperature === undefined ? {} : { temperature: m.temperature }),
    ...(m.differeLaSuite ? { differeLaSuite: true } : {}),
    ...(m.auRepos === undefined ? {} : { auRepos: m.auRepos }),
  }, get().catalogue);
  for (const l of applique) get().ecrireAuJournal(l);
  const id = `${String(band.id).split('#w')[0]}#w${wave}`;
  return bande.flatMap((b) => {
    const suivante = bandStep({ ...bandSpecOf(b), id, meta: { ...b.meta, wave } }, b.participants ?? []);
    return suivante ? [suivante] : [];
  });
}

/**
 * FABRIQUE UNIQUE du Test d'Exposition, toutes routes : la première vague de la bande `route` des `heros`, à l'adresse
 * `id` (la route par défaut), au volet et à la Difficulté donnés, `vagues` vagues que `nextExposureWave` déroule ; la
 * `temperature` qui l'impose, quand une température l'impose, passe au `meta` de la bande pour la suite d'un échec
 * (`appliquerLEchecDExposition`). Sur une route d'Étape (`etape`, ceux que l'Étape abrite ; `null` ailleurs),
 * l'équipement qui protège de cette température (`equipement`, sous sa règle optionnelle) fixe, héros par héros, la
 * dispense et la Difficulté ; la pénalité sans manteau du froid ne cède qu'à l'équipement qui chiffre déjà la pièce
 * manquante en crans. Un héros sous protection magique ne jette pas : sa ligne de journal sort dans `applique`. La bande
 * est re-mintée avec son `meta` de vague (#1262).
 * LDB 18 l.324-332 ; LDB 65 l.44 ; MDG 63 l.26 ; EDOC 052 l.41
 */
export function exposureWaveBand(
  heros: readonly Combatant[],
  { route, id = route, volet, difficulte, vagues, stake, ciel, temperature, etape, differeLaSuite, auRepos }: {
    route: (typeof EXPOSURE_BAND_KINDS)[number]; id?: string; volet: ExposureKind; difficulte: Difficulty; vagues: number; stake: StakeRef; ciel?: Ciel;
    temperature?: Id<'temperature'>; etape: { abrites: readonly string[] } | null; differeLaSuite?: true;
    /** La scène peut emprunter la bande de nuit sans que le groupe se repose. CRB 100 l.46 */
    auRepos?: boolean;
  },
  cat: Catalogue,
): { bande: BuiltCascadeStep[]; applique: Applique } {
  const def = temperature === undefined ? undefined : degreDuCiel('temperature', temperature, cat);
  const equipement = etape && def && ouvertParSaRegle(def, cat) ? def.equipement : undefined;
  const applique: Applique = [];
  const steps: BuiltCascadeStep[] = [];
  for (const h of heros) {
    if (isWeatherWarded(h, volet, cat)) {
      applique.push(entreeDeSansObjet(nomDe(h), { motif: 'meteoConjuree', volet }));
      continue;
    }
    const vetements = equipement?.capabilities.filter((c) => !hasCapability(h, c, cat)).length ?? 0;
    const abri = equipement?.abri && !etape?.abrites.includes(h.id) ? 1 : 0;
    if (equipement?.dispenseSiComplet && !vetements && !abri) continue;
    const manquantes = abri + (malVetuSansMalus(h, volet, cat) ? 0 : vetements);
    // CRB 085 l.34 ; CRB 037 l.59
    const surcharge = volet === 'chaleur' && encumbrancePenalties(h, cat).tier > 0 ? ligneDeRegle('encombrement', 'resister-a-l-extenue', undefined, cat) : null;
    if (surcharge && !('sens' in surcharge)) throw new Error('Règle « encombrement » : la rangée « resister-a-l-extenue » en vigueur n’est pas une source de Désavantage.');
    const st = monoStep({
      id: `${id}-${h.id}`, kind: route, actor: h, icon: 'repos/froid',
      label: stepPrecision(t('step.exposition'), t(volet === 'froid' ? 'step.froid' : 'step.chaleur')),
      difficulty: equipement ? easeDifficulty(difficulte, -manquantes * equipement.cransParPieceManquante) : difficulte,
      stake, contexte: volet,
      ligne: {
        test: { skill: { id: 'resistance' }, ...(volet === 'chaleur' ? { contexte: 'etat' as const } : {}) }, surLaCible: equipement?.cransParPieceManquante ? [] : exposureCoatMods(h, volet, cat),
        surLeDR: drDExposition(h, volet, cat, auRepos), ciel, sources: surcharge ? [surcharge] : [],
      },
      meta: { kind: volet },
    }, cat);
    if (st) steps.push(st);
  }
  if (!steps.length || vagues <= 0) return { bande: [], applique };
  const bande = nightBands(steps).flatMap((b) => {
    if (!b.participants?.length) {
      refusePorte(`Exposition « ${b.id} » (${b.kind}) : étape non bandable — ni rangée, ni vague à dérouler. Étape écartée.`);
      return [];
    }
    const band = bandStep({ ...bandSpecOf(b), meta: {
      ...b.meta, kind: volet, wave: 0, waves: vagues, id, difficulte, ...(etape ? { abrites: [...etape.abrites] } : {}), ...(ciel ? { ciel } : {}),
      ...(auRepos === undefined ? {} : { auRepos }), ...(differeLaSuite ? { differeLaSuite } : {}), ...(temperature ? { temperature } : {}),
    } }, b.participants);
    return band ? [band] : [];
  });
  return { bande, applique };
}
