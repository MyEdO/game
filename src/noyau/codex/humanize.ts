/**
 * REGISTRE JOUEUR — traduit les structures de LOGIQUE authorée (`Flow`/`Condition`/`GameOp`/`Formula`)
 * en phrases FRANÇAISES NATURELLES lisibles par un joueur qui ne connaît PAS le moteur. Pendant JOUEUR du
 * registre d'ATELIER (`flowSummary`/`condSummary`/`opSummary`, éditeur) : là où l'atelier crache la forme
 * technique (« si … → … », « NON( … ) », ids bruts), ce module rend « Les ennemis touchés s'embrasent,
 * sauf les lanceurs du Domaine du Feu ».
 *
 * Le vocabulaire des 4 algèbres est FINI (`Flow` 5 kinds, `Condition` ~24 kinds, `GameOp` ~96 kinds,
 * `Formula` 10 formes) → le renderer est MÉCANIQUE : chaque switch est EXHAUSTIF (garde `assertNever` en
 * default — un kind futur force une phrase humaine à la compilation, jamais de repli silencieux vers
 * l'atelier). Les références lisent leurs libellés sous le catalogue reçu, via `refLabel` ou le
 * lecteur du domaine. Les vocabulaires fermés gardent leurs libellés déclarés (`CHAR_LABELS`,
 * `libelleDeValeur`).
 *
 * Il rend aussi la raison pour laquelle une op est restée sans objet (`humanizeSansObjet`) : une phrase nommée, sujet
 * compris, et non un fragment de logique authorée.
 */
import { jaugeDuCatalogue, palierDeLaJauge } from '../../engine/jauges';
import { ARG_TEMPLATE, INDICE_TEMPLATE } from '../../engine/indiceDeLInstance';
import { dureeEnJours } from '../../engine/clock';
import { acquisDesigne, libelleDAcquis } from '../../engine/acquisPerdus';
import { avecSigne } from '../../lib/avecSigne';
import { estContinue, sceneMetresPerTile, type Echelle } from '../../geometry/grid';
import { libelleEffet, type Flow } from '../../data/schemas/defs-scenes/effets';
import { rangeeChoisie } from '../../engine/faitsDOp';
import type { Condition, EffectOp, NoeudDeRepartition, PartySelector } from '../../engine/flowCore';
import type { CastingNumberMod, CastingNumberScope } from '../../engine/castingNumber';
import type { PhenomenonScope } from '../../data/arcanePhenomena';
import { libelleDeValeur } from '../../data/schemas/grammaire/meta';
import { testDeFouleSchema } from '../../data/schemas/grammaire/sort';
import { graviteSchema } from '../../data/schemas/grammaire/justice';
import { relationDuContactSchema, serviceDuContactSchema } from '../../data/schemas/grammaire/contacts';
import { donneDuTalentSchema } from '../../data/schemas/defs/talents';
import {
  settlementSchema,
  armeAdverseSchema,
  magieDeLArmeSchema,
  porteeDAssautSchema,
  attaqueAIssueSchema,
  difficultySchema,
  palierDuJetSchema,
  marqueurDeGroupeSchema,
  attackKindSchema,
  mutationKindSchema,
  contexteDeTestSchema,
  momentDeLUsageSchema,
  effetDurableSchema,
  hitLocationSchema,
  lesionEnConvalescenceSchema,
  familleDEnginSchema,
  ouvrageSchema,
  favorLevelSchema,
  genreDArmeSchema,
  matiereDObjetSchema,
  acteDeRisqueSchema,
  posteDeRecompenseSchema,
  symptomSeveritySchema,
  armourBypassCategorieSchema,
  type EnvironnementDeScene,
  sizeCategorySchema,
  environnementDeSceneSchema,
  periodeDuPremierEviteSchema,
  familleDuSortTireSchema,
  castingKindSchema,
  blessureNommeeSchema,
  tablesDeCiblesSchema,
  matiereViseeSchema,
  chaosAlignSchema,
  exposureLevelSchema,
  trappingCategorieSchema,
  axeDuCielSchema,
} from '../../data/schemas/grammaire/valeurs';
import type { RefDesignee } from '../../data/schemas/grammaire/ref';
import { capaciteDeCombatSchema, domaineDuChaosSchema, type EcartDeStatut } from '../../data/schemas/grammaire/mecanique/conditions';
import {
  cibleObjetSchema,
  loseTurnWhatSchema,
  reserveVarieeSchema,
  cibleSelonLePorteurSchema,
  type EnversDuPassifDArme,
  type TirageDeCible,
  zoneShapeSchema,
  champsRevelesSchema,
  natureDesLieuxSchema,
  stageOutcomeSchema,
} from '../../data/schemas/grammaire/mecanique/valeursDOp';
import {
  avecLArgument,
  optionDOffice,
  type ActorRef,
  type CompareOp,
  type CompareSubject,
  type FlowTest,
  designeLArgument,
} from '../../engine/flowCore';
import {
  type GameOp,
  type Formula,
  type PerSL,
  type FormuleSansTirage,
  type RaisonSansObjet,
  type ResolveWindow,
  SERVITEUR_DIVIN,
} from '../../engine/ops';
import type { FaitDeDureeDeMaladie, OpAppliquee, OpLevable } from '../../engine/faits';
import type { Camp, Relation } from '../../engine/relations';
import type { CodexTarget } from '../../engine/ruleRefs';
import {
  CATEGORY_BY_SOURCE_KIND,
  CHAR_LABELS,
  type CharKey,
  DIFFICULTE_PAR_DEFAUT,
  libelleDeDifficulte,
  HIT_LOCATION_LABELS,
  montantAffiche,
  type Difficulty,
  type ArmourBypass,
  type EffectSource,
  type SommeilDeRune,
  locationLabel,
} from '../../engine/types';
import type { MotifDeRefusDeRecuperation } from '../../engine/rest';
import { D10_AU_MOINS, formatWardSave, traitLisible } from '../../engine/traits/dispatch';
import type { TraitPose } from '../../data/schemas/grammaire/reference';
import { giveTrappingLabel } from '../../engine/items';
import { SIZE_LABEL } from '../../engine/size';
import { retraitsDits } from '../../engine/weaponDamage';
import { libelleDesPAIgnores } from '../../engine/armourBypass';
import { getTestPolicy } from '../../engine/testPolicy';
import { seuilDuPalier } from '../../engine/tests';
import { cibleDeRef, libelleDeCible, libelleDePsy } from '../../engine/psych/ciblage';
import { libelleDuTraitOctroye, traitsPsyAuChoix } from '../../engine/psych/opsPsy';
import { estAuDR } from '../../engine/formule';
import { formatMoney, fromBrass, libelleDEchelon, libelleDuStatut, toMoney } from '../../engine/money';
import { formatDice, formatEffetSigne } from '../../engine/dice';
import { formatSpellDuration } from '../../engine/spellRangeFormat';
import { formatDiseaseTime } from '../../engine/disease';
import { axesImposes, seaWeatherLabel } from '../../engine/seaWeather';
import { findSeaHazard, findWhirlpool } from '../../engine/seaPerils';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { coeurDeLaPartie, collectionDuCatalogue, entreeDe, regle, type Catalogue, type EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import { marqueDeLaSorte, sourcesDuCatalogue } from '../../engine/croissances';
import {
  qualityRefLabel,
  refLabel,
  specLabel,
  testSkillLabel,
  groupesLabel,
  careerLabelFor,
} from '../../data/schemas/catalogue/libelles';
import { findFallTable } from '../../data/schemas/catalogue/shipCriticals';
import { deplacementDuVortex, effectTableDie, findEffectTableById, rangeesNommees } from '../../data/schemas/catalogue/effectTables';
import { deDeTirageDe } from '../../data/schemas/rangees';
import { facesDuDe, fourchette } from '../../engine/tables';
import {
  deElide,
  enTete,
  listeEt,
  pluriel,
  t,
  type MsgKey,
  accorder,
} from '../../i18n';
import type { PlayerText } from '../../i18n/playerText';
import { garanti } from '../../lib/garanti';
import type { EtatDeclare } from '../../data/schemas/defs-scenes/formes-d-etat';
import { libelleDEtat } from './libellesNarratifs';
import { enteteDEffetDeclenche } from './triggerLabels';
import { attitudeSchema, type Relation as RelationDeFaction } from '../../data/schemas/grammaire/faction';
import {
  jetRelanceSchema,
  payeurSchema,
  senseSchema,
  sourceDeLaPosePsy,
  type DimensionAuDR,
  type FormuleParDR,
  type PartDeLEntreprise,
  type PrixDuChoix,
  type TenantDesigne,
  type CoutDuChoix,
  usageDeTestModSchema,
  type SujetDuJet,
} from '../../data/schemas/grammaire/mecanique/valeursDOp';
import { type PassifDInversion } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import type { RefDeLieuEcrite } from '../../data/schemas/grammaire/lieu';
import { libelleDElan } from '../../engine/elan';

/** Ce qu'une op `restriction` ôte à son porteur, un acte par champ. */
function actesInterdits(g: Extract<GameOp, { op: 'restriction' }>['gating'], cat: Catalogue): string[] {
  const noms = (refs: readonly RefDesignee[]) => refs.map((r) => refLabel('skills', r, undefined, cat)).join(', ');
  return [
    ...(g.action ? [t('codex.op.restriction.action')] : []),
    ...(g.movement ? [t(`codex.op.restriction.mouvement.${g.movement}`)] : []),
    ...(g.cannotDefend ? [g.cannotDefend === true ? t('codex.op.restriction.defense') : t('codex.op.restriction.defense.par', { noms: noms(g.cannotDefend) })] : []),
    ...(g.sansCouvertDeStructure ? [t('codex.op.restriction.couvert')] : []),
    ...(g.interdit ?? []).map((p) => t('codex.op.restriction.interdit', { portee: libelleDeValeur(porteeDAssautSchema, p) })),
    ...(g.competences ? [t('codex.op.restriction.competences', { noms: noms(g.competences) })] : []),
    ...(g.augmentations ? [t('codex.op.restriction.augmentations')] : []),
    ...(g.determination ? [t('codex.op.restriction.determination')] : []),
    ...(g.vol ? [t('codex.op.restriction.vol')] : []),
    ...(g.ambitions ? [t('codex.op.restriction.ambition', { noms: g.ambitions.map((id) => refLabel('sortesDAmbition', { id }, undefined, cat)).join(', ') })] : []),
    ...(g.elan ? [t('codex.op.restriction.elan')] : []),
    ...(g.gratuites ? [t('codex.op.restriction.gratuites')] : []),
  ];
}

function assertNever(x: never): never {
  throw new Error(`humanize: cas non couvert — ${JSON.stringify(x)}`);
}

/** `distance`, chiffrée dans l'unité du plan, à l'échelle `echelle` de la scène : en mètres, au décimètre, sur un plan sans
 *  cases, en cases sinon. LDB 15 l.12 */
export const distanceEnMots = (distance: number, echelle?: Echelle): PlayerText => (estContinue(echelle)
  ? t('distance.metres', { m: (Math.round(distance * echelle.metresParUnite * 10) / 10).toLocaleString('fr-FR') })
  : t('distance.cases', { n: distance, s: pluriel(distance) }));

/** Le nom de l'entité `e`, le libellé de sa donnée (`CATEGORY_BY_SOURCE_KIND`). */
export const libelleDeLEntite = (e: EffectSource, cat: Catalogue = catalogueDuProcessus()): PlayerText => refLabel(CATEGORY_BY_SOURCE_KIND[e.kind], { id: e.id }, undefined, cat);

/** Pourquoi une rune dort : la règle, et l'objet qui l'éteint avec son porteur, ou son défaut. DPG 33 l.37, l.43, l.60 */
export const humanizeSommeil = (s: SommeilDeRune): PlayerText => (s.motif === 'capricieuse' ? t(s.aUsage ? 'rune.sommeil.capricieuse.usage' : 'rune.sommeil.capricieuse')
  : t(`rune.sommeil.${s.motif}`, { objet: s.porteur === undefined ? s.objet : t('rune.sommeil.objetPorte', { objet: s.objet, porteur: s.porteur }) }));

/** Nom d'affichage d'un État nommé, en *italique* (convention des desc : `*Hémorragique*`). */
const stateItal = (id: string, cat: Catalogue): string => `*${refLabel('etats', { id }, undefined, cat)}*`;
/** Le nom d'un sujet d'acteur ; `auteur` : celui qui est `caster` là où la Condition s'évalue, le lanceur à défaut. */
const whoLabel = (w: ActorRef, auteur: PlayerText = t('codex.qui.lanceur')): string => (
  w === 'caster' ? auteur : t(w === 'victime' ? 'codex.qui.victime' : 'codex.qui.cible'));

/** Libellés JOUEUR d'un camp / d'une relation (enum FERMÉ, pas un id de registre) — pendant naturel des
 *  libellés d'atelier (« adversaire (camp ≠) »). */
const REL_PLAYER: Record<Relation | Camp, string> = {
  soi: 'lui-même', allie: 'un allié', adversaire: 'un adversaire',
  groupe: 'un membre du groupe', neutre: 'un neutre', hostile: 'un ennemi',
};

// ---------------------------------------------------------------------------
// Formule
// ---------------------------------------------------------------------------

/** Quantité (`Formula`) en toutes lettres — « le Bonus de Force Mentale », « 1d10+2 », « le résultat du dé ».
 *  Une règle optionnelle NUMÉRIQUE (`kind: 'param'`) s'y lit à sa VALEUR courante, la règle nommée :
 *  le joueur lit une quantité, pas une indirection. */
export function humanizeFormula(f: Formula, cat: Catalogue = catalogueDuProcessus()): string {
  return formuleEnMots(f, null, cat);
}

/** Ce dont son lanceur dirige une zone, à défaut du hasard (`ouHasard`) ou seul. HEPG 46 l.133, l.243 */
function zoneDirigee({ metres, auxRoundsAjoutes, effets }: NonNullable<NonNullable<Extract<GameOp, { op: 'zone' }>['vortex']>['dirige']>, ouHasard: boolean, cat: Catalogue): string {
  const n = humanizeFormula(typeof metres === 'object' && 'sides' in metres ? { dice: metres } : metres, cat);
  return metres === 0 ? t('codex.op.zone.dirigee.surPlace') : t(ouHasard ? 'codex.op.zone.dirigee.ouHasard' : auxRoundsAjoutes ? 'codex.op.zone.dirigee.auxRoundsAjoutes' : 'codex.op.zone.dirigee', { n })
    + (effets ? t('codex.op.zone.dirigee.effets', { effet: humanizeFlow(effets, [], cat) }) : '');
}

/** Le temps qu'une zone change à la ronde. HEPG 46 l.135 */
const cielAlentourDit = ({ metres, ...axes }: NonNullable<Extract<GameOp, { op: 'zone' }>['cielAlentour']>): string => t('codex.op.zone.cielAlentour', {
  metres, axes: (['visibilite', 'vent'] as const).flatMap((axe) => (axes[axe] ? [t(`codex.op.zone.cielAlentour.${axe}`, { n: avecSigne(axes[axe]), s: plural(Math.abs(axes[axe]), '', 's') })] : [])).join(', '),
});

/** Le Trait OCTROYÉ (`grantTrait`) lisible : `traitLisible` de sa pose, un Indice formulé rendu par `formule`
 *  (omis sans elle), une Cible tirée par la table qui la tire. SEUL rendu d'un octroi : Codex, résumé
 *  d'éditeur, puces. */
export function traitOctroyeLisible(o: Extract<GameOp, { op: 'grantTrait' }>, formule: ((f: FormuleSansTirage, cat: Catalogue) => string) | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): string {
  const { value, ...pose } = o.trait;
  const nombre = typeof value === 'number';
  const indice = o.indice ? ` ${t('codex.f.indice')}` : value === undefined || nombre || !formule ? '' : ` ${formule(value, cat)}`;
  return `${traitLisible(nombre ? { ...pose, value } : pose, undefined, cat)}${indice}${cibleLisible(o.cible)}`;
}

/** La Cible tirée d'un octroi de Trait ou d'une pose de Qualité, par la table qui la tire ; vide sans tirage. */
function cibleLisible(cible: TirageDeCible | undefined): string {
  return cible ? ` ${t(cible.pick > 1 ? 'codex.trait.cibleTireeFois' : 'codex.trait.cibleTiree', { table: libelleDeValeur(tablesDeCiblesSchema, cible.table.id), pick: cible.pick })}` : '';
}

/** Les rangées d'une table en ligne (`rollTable.entries`) : chaque bande au dé de la table, puis ses ops. */
function rangeesLisibles(o: Extract<GameOp, { op: 'rollTable'; entries: unknown }>, cat: Catalogue): string {
  const faces = facesDuDe(deDeTirageDe(o));
  return t('codex.op.jetSurTable.rangees', {
    rangees: o.entries.map((r) => `${fourchette(r.min, r.max, faces)} : ${r.ops.length ? r.ops.map((op) => humanizeOp(op, cat)).join(', ') : t('codex.op.jetSurTable.rien')}`).join(' ; '),
  });
}

/** « de » + une formule humanisée, AVEC la contraction française : `de le` → `du`, `de les` → `des`
 *  (`de la`/`de l'` restent). Une formule se NOMME (« le Bonus de Force Mentale », « la Sociabilité ») :
 *  la coller derrière un « de » nu rendait « dans un rayon de le Bonus… ». SITE UNIQUE de cette
 *  contraction — toute phrase qui pose une quantité derrière « de » passe par ici. PURE. */
export function deFormule(f: Formula, cat: Catalogue = catalogueDuProcessus()): string {
  const mots = humanizeFormula(f, cat);
  if (mots.startsWith('le ')) return t('codex.de.le', { reste: mots.slice(3) });
  if (mots.startsWith('les ')) return t('codex.de.les', { reste: mots.slice(4) });
  return t('codex.de', { mots });
}

/** Accord d'un compte, chiffré ou écrit en chiffres, par `pluriel` ; toute autre quantité (dé, bonus…) s'accorde au pluriel,
 *  jamais garantie « un » à l'affichage. */
export const plural = (n: unknown, singular: string, pluralForm: string): string => (Number.isNaN(Number(n)) || pluriel(Number(n)) ? pluralForm : singular);

/** Les libellés des entrées `ids` du registre `categorie`, liés par « ou ». */
export const ouLesLibelles = (categorie: 'milieux' | 'trappings' | 'skills' | 'terrains', ids: readonly string[], cat: Catalogue): string =>
  ids.map((id) => refLabel(categorie, { id }, undefined, cat)).join(t('codex.ou'));

/** L'objet `id` et l'article indéfini de son `accord`. */
const nomAvecArticle = (id: string, cat: Catalogue): string =>
  t(`codex.un.${garanti(entreeDe('trappings', id, cat), id, 'objet nommé').accord}` as const, { nom: refLabel('trappings', { id }, undefined, cat) });

/** « une autre personne », « 2 autres personnes », « autant d’autres personnes que son Bonus d’Initiative ». */
function autresPersonnes(f: Formula, cat: Catalogue): string {
  if (typeof f === 'number') return t(f === 1 ? 'codex.autres.une' : 'codex.autres.nombre', { n: f });
  if ('bonusOf' in f) return t('codex.autres.bonus', { car: deElide(CHAR_LABELS[f.bonusOf]) });
  return t('codex.autres.formule', { formule: humanizeFormula(f, cat) });
}

/** DURÉE PROPRE d'une op à trois échelles exclusives (`condition`, `charMod` — `durationFromOp`,
 *  engine/ops) : « 3 heures », « 1 minute », « 2 Rounds » ; `undefined` sans durée propre (celle du
 *  contexte). SOURCE UNIQUE de la pastille (`opRows`) et du résumé d'atelier (`opSummary`). */
export function dureePropre(o: { durationRounds?: Formula; durationMinutes?: Formula; durationHours?: Formula; durationDays?: Formula; jusquALAube?: true }, cat: Catalogue = catalogueDuProcessus()): string | undefined {
  if (o.jusquALAube) return t('codex.jusquALAube');
  const echelle = (f: Formula | undefined, un: MsgKey, plusieurs: MsgKey) => (f != null ? `${humanizeFormula(f, cat)} ${plural(f, t(un), t(plusieurs))}` : undefined);
  return echelle(o.durationRounds, 'codex.unite.round', 'codex.unite.rounds') ?? echelle(o.durationMinutes, 'codex.unite.minute', 'codex.unite.minutes') ?? echelle(o.durationHours, 'codex.unite.heure', 'codex.unite.heures') ?? echelle(o.durationDays, 'codex.unite.jour', 'codex.unite.jours');
}

/** PLANCHER d'un `charMod` (EDO 11 l.190) : « min 10 », `undefined` sans plancher. SOURCE UNIQUE de la
 *  pastille (`opRows`) et du résumé d'atelier (`opSummary`). */
export const plancher = (o: { min?: number }): string | undefined => (o.min != null ? t('codex.plancher', { min: o.min }) : undefined);

/** Libellé du plafond de la valeur obtenue ; undefined sans plafond. VDM 11 l.418 */
export const plafond = (o: { max?: number }): string | undefined => (o.max != null ? t('codex.plafond', { max: o.max }) : undefined);

/** L'échéance d'un effet qui dure `n` Pénitences encore. LDB 40 l.81, l.85-86 */
export const jusquAuxPenitences = (n: number): string => t(n > 1 ? 'codex.jusquAuxPenitences' : 'codex.jusquALaPenitence', { n });

/** Fragment « pendant <durée propre> » d'une op qui en porte une (`dureePropre`), ou l'échéance de ses Pénitences. */
const pendant = (o: Parameters<typeof dureePropre>[0] & { penitences?: number }, cat: Catalogue): string => {
  if (o.penitences != null) return ` ${jusquAuxPenitences(o.penitences)}`;
  const duree = dureePropre(o, cat);
  return duree ? ` ${o.jusquALAube ? duree : t('codex.pendant', { duree })}` : '';
};

/** Fragment de l'échéance qu'une op déclare en donnée : la fin du prochain Tour de son auteur, sinon sa durée propre. */
const echeance = (o: { durationRounds?: Formula; durationMinutes?: Formula; durationHours?: Formula; penitences?: number; jusquALaFinDuProchainTour?: true }, cat: Catalogue): string =>
  (o.jusquALaFinDuProchainTour ? ` ${t('codex.op.auProchainTour')}` : pendant(o, cat));

/** Les environnements qui bornent l'op `o`, à la suite de sa phrase. */
const milieuDit = (o: { environments?: readonly EnvironnementDeScene[] }): string =>
  (o.environments ? t('codex.op.enMilieu', { milieux: o.environments.map((e) => libelleDeValeur(environnementDeSceneSchema, e)).join(', ') }) : '');

/** Les Tests que vise un passif `issueDuTest` ou `deuxJets`, à la suite de sa phrase ; `attaque` : l'attaque qui le borne. */
const porteeDuPassif = (o: Pick<Extract<GameOp, { op: 'deuxJets' }>, 'skills' | 'characteristic' | 'contexte' | 'quand'>, attaque: readonly string[], cat: Catalogue): string => {
  const noms = [...(o.skills ?? []).map((r) => deElide(refLabel('skills', r, undefined, cat))), ...(o.characteristic ? [deElide(CHAR_LABELS[o.characteristic])] : [])];
  return t('codex.op.porteeDuTest', {
    noms: noms.map((nom) => ` ${nom}`).join(t('codex.ou')), contexte: [...(o.contexte ? [libelleDeValeur(contexteDeTestSchema, o.contexte)] : []), ...attaque].map((x) => ` ${x}`).join(''),
  }) + (o.quand ? t('codex.op.modificateurDeTest.condition', { condition: humanizeCondition(o.quand, [], false, cat) }) : '');
};

/** L'usage unique du modificateur `o`, à la suite de sa phrase. */
const usageDit = (o: { usage?: 'prochain' | 'auChoix' }): string => (o.usage ? `, ${libelleDeValeur(usageDeTestModSchema, o.usage)}` : '');

/** La MÊME quantité, mais la note de règle SORTIE du nombre — pour les phrases où une UNITÉ suit le
 *  nombre (« 12 sou(s) de cuivre », « 5 minute(s) ») : la note se pose APRÈS l'unité, jamais entre. */
export function humanizeQuantite(f: Formula, cat: Catalogue = catalogueDuProcessus()): { valeur: string; note: string } {
  const regles: string[] = [];
  const valeur = formuleEnMots(f, regles, cat);
  const note = regles.length
    ? ` ${t(regles.length > 1 ? 'codex.note.regles' : 'codex.note.regle', { regles: regles.map((nom) => t('codex.guillemets', { nom })).join(', ') })}`
    : '';
  return { valeur, note };
}

/** Traversal UNIQUE des deux rendus. `regles` non nul = les règles numériques rencontrées y sont
 *  COLLECTÉES (le nombre s'imprime nu) ; nul = chacune se nomme sur place. PURE. */
function formuleEnMots(f: Formula, regles: string[] | null, cat: Catalogue): string {
  if (typeof f === 'number') return String(f);
  // Placeholder RUNTIME baké (`INDICE_TEMPLATE` — Redoutable ZI, substitué à l'attache) qui peut atteindre
  // l'affichage : jamais un objet Formula, donc gardé AVANT les `in` (mirroir de `resolveFormula`).
  if (typeof f !== 'object' || f === null) return String(f) === INDICE_TEMPLATE ? t('codex.f.indice') : String(f);
  if ('sinPoints' in f) return t('codex.miscast.sinPoints');
  if ('bonusOf' in f) return t('codex.f.bonusOf', { car: deElide(CHAR_LABELS[f.bonusOf]) });
  if ('charOf' in f) return t('codex.f.charOf', { car: CHAR_LABELS[f.charOf] });
  if ('dice' in f) return estAuDR(f.dice) ? t('codex.f.desAuDR', { faces: f.dice.sides }) : f.dice.relanceAuMax ? t('codex.f.deRelance', { de: formatDice(f.dice), max: f.dice.sides }) : formatDice(f.dice);
  if ('rolled' in f) return t('codex.f.rolled');
  if ('indiceOf' in f) return t('codex.f.indiceOf');
  if ('stacks' in f) return t('codex.f.stacks');
  if ('engagedAdvantageGap' in f) return libelleDElan('formuleEcartEngage', undefined, cat);
  if ('woundsDealt' in f) return t('codex.f.woundsDealt');
  if ('degatsDuCoup' in f) return t('codex.f.degatsDuCoup');
  if ('blessuresMax' in f) return t('codex.f.blessuresMax');
  if ('corruption' in f) return t('codex.f.corruption');
  if ('mutations' in f) return t('codex.f.mutations');
  if ('dosesDuJour' in f) return t('codex.f.dosesDuJour', { objet: refLabel('trappings', f.dosesDuJour, undefined, cat) });
  if ('paPortes' in f) return t('codex.f.paPortes');
  if ('paDuBouclier' in f) return t('codex.f.paDuBouclier');
  if ('mouvement' in f) return t('codex.f.mouvement');
  if ('cransSousLaTaille' in f) return t('codex.f.cransSousLaTaille', { taille: SIZE_LABEL[f.cransSousLaTaille] });
  if ('niveauDuTalent' in f) return t('codex.f.niveauDuTalent', { talent: refLabel('talents', f.niveauDuTalent, undefined, cat) });
  if ('tailleDuLieu' in f) return t('codex.f.tailleDuLieu');
  if ('presents' in f) return t('codex.f.presents', { rayon: formuleEnMots(f.presents.radiusMeters, regles, cat) });
  if ('mise' in f) return t('codex.f.mise');
  if ('reserve' in f) return t(`codex.f.reserve.${f.reserve}`);
  if ('standing' in f) return t('codex.f.standing');
  if ('condition' in f) return t('codex.f.condition', { etat: refLabel('etats', { id: f.condition }, undefined, cat) });
  if ('surLaCible' in f) return t('codex.f.surLaCible', { valeur: formuleEnMots(f.surLaCible, regles, cat) });
  if ('misHorsDeCombat' in f) return f.victime === undefined ? t('codex.f.misHorsDeCombat') : t('codex.f.misHorsDeCombat.victime', { victime: f.victime });
  if ('tailleDuNavire' in f) return t('codex.f.tailleDuNavire');
  if ('valeurCargaison' in f) return t(f.valeurCargaison === 'illicite' ? 'codex.f.valeurCargaison.illicite' : 'codex.f.valeurCargaison');
  if ('bareme' in f) {
    const poste = libelleDeValeur(posteDeRecompenseSchema, f.bareme);
    return f.valeur === undefined ? t('codex.f.bareme', { poste }) : t('codex.f.bareme.valeur', { poste, valeur: f.valeur });
  }
  if ('sl' in f) return t(f.sl === true ? 'codex.f.sl' : f.sl === 'auteur' ? 'codex.f.slAuteur' : f.sl === 'option' ? 'codex.f.slOption' : 'codex.f.slIncantation');
  if ('tire' in f) return f.de === undefined ? t('codex.f.tire', { nom: f.tire }) : t('codex.f.tire.de', { de: formuleEnMots(f.de, regles, cat), nom: f.tire });
  // Un brouillon peut porter un id inconnu. Seule une règle numérique a une valeur à afficher.
  if ('rule' in f) {
    const def = entreeDe('reglesOptionnelles', f.rule, cat);
    const valeur = def?.kind === 'param' ? regle(f.rule, cat) : undefined;
    if (def?.kind !== 'param' || typeof valeur !== 'number') return t('codex.f.regle', { regle: def?.label ?? f.rule });
    if (regles) {
      if (!regles.includes(def.label)) regles.push(def.label);
      return String(valeur);
    }
    return t('codex.f.regleValeur', { valeur, regle: def.label });
  }
  if ('minimum' in f) return t('codex.f.minimum', { valeur: formuleEnMots(f.of, regles, cat), min: f.minimum });
  if ('parTranche' in f) return t('codex.f.parTranche', { tranche: f.parTranche, valeur: formuleEnMots(f.of, regles, cat) });
  if ('sum' in f) return f.sum.map((t) => formuleEnMots(t, regles, cat)).join(' + ');
  // Le FACTEUR est une `Formula` comme le multiplicande (`formulaSchema`, grammaire/valeurs.ts) :
  // il s'humanise, il ne s'interpole pas — sans quoi « × {sl:true} » s'imprime « × [object Object] ».
  if ('times' in f) return `${formuleEnMots(f.times.of, regles, cat)} × ${formuleEnMots(f.times.factor, regles, cat)}`;
  return assertNever(f);
}

/** La quantité est-elle un DÉBIT ? Un littéral négatif, ou un produit dont le nombre de facteurs
 *  négatifs est impair. Sert aux ops à DOUBLE SENS (`money`) : le sens se DIT (« perd »), il ne
 *  s'imprime pas en « × -1 » à l'écran. PURE. */
function estDebit(f: Formula): boolean {
  if (typeof f === 'number') return f < 0;
  if (typeof f !== 'object' || f === null) return false;
  if ('times' in f) return estDebit(f.times.of) !== estDebit(f.times.factor);
  return false;
}

/** La MÊME quantité, privée de son signe et de ses facteurs unitaires — ce qu'on imprime une fois le
 *  sens dit par ailleurs (« perd LA RÈGLE … », jamais « perd LA RÈGLE … × -1 »). PURE. */
function sansSigne(f: Formula): Formula {
  if (typeof f === 'number') return Math.abs(f);
  if (typeof f !== 'object' || f === null || !('times' in f)) return f;
  const { of, factor } = f.times;
  if (typeof factor === 'number' && Math.abs(factor) === 1) return sansSigne(of);
  if (typeof of === 'number' && Math.abs(of) === 1) return sansSigne(factor);
  return { times: { of: sansSigne(of), factor: sansSigne(factor) } };
}

// ---------------------------------------------------------------------------
// Condition
// ---------------------------------------------------------------------------

/** Comparateur en toutes lettres (`neg` inverse l'opérateur, De Morgan pour une négation naturelle). */
function opWord(op: CompareOp, neg: boolean): string {
  const table: Record<CompareOp, string> = {
    '>=': 'est au moins', '<=': 'est au plus', '==': 'égale', '<': 'est inférieur à', '>': 'est supérieur à',
  };
  const negTable: Record<CompareOp, string> = {
    '>=': 'est inférieur à', '<=': 'est supérieur à', '==': 'ne vaut pas', '<': 'est au moins', '>': 'est au plus',
  };
  return neg ? negTable[op] : table[op];
}

/** Ce que mesure un écart de Statut, en tête de phrase. */
const libelleDeLEcart = (ecart: EcartDeStatut): PlayerText => t(ecart === 'echelon' ? 'codex.ecart.echelon' : 'codex.ecart.statut');

/** Nom du membre d'une comparaison (donnée fixe / valeur d'État / Caractéristique / Compétence) rattaché à son acteur. */
function subjectNoun(s: CompareSubject, cat: Catalogue, auteur?: PlayerText): string {
  const who = whoLabel(s.who, auteur);
  if ('condition' in s) {
    const etats = [s.condition].flat();
    return etats.length ? t('codex.sujet.etats', { etat: etats.map((id) => stateItal(id, cat)).join(' et '), qui: who }) : t('codex.sujet.tousLesEtats', { qui: who });
  }
  if ('characteristic' in s) return t(s.bonus ? 'codex.sujet.bonus' : 'codex.sujet.car', { car: CHAR_LABELS[s.characteristic], qui: who });
  if ('skill' in s) return t('codex.sujet.competence', { competence: refLabel('skills', s.skill, undefined, cat), qui: who });
  if ('dosesDuJour' in s) return t('codex.sujet.dosesDuJour', { objet: refLabel('trappings', s.dosesDuJour, undefined, cat), qui: who });
  if ('jauge' in s) return t('codex.sujet.jauge', { jauge: refLabel('jauges', s.jauge, undefined, cat), qui: who });
  if ('ecartAvecLeLieu' in s) return t('codex.sujet.ecart.lieu', { ecart: libelleDeLEcart(s.ecartAvecLeLieu), qui: who });
  if ('ecart' in s) return t('codex.sujet.ecart', { ecart: libelleDeLEcart(s.ecart), qui: who, autre: whoLabel(s.who === 'caster' ? 'target' : 'caster') });
  const FIELD: Record<typeof s.field, string> = {
    woundsCurrent: 'les PB', woundsMax: 'les PB maximum', altitude: 'la hauteur au-dessus du sol', size: 'la Taille', cranDeTaille: 'le cran de Taille', advantage: "l'Avantage", blessuresRecues: 'les Blessures reçues de la touche',
    armureDuCorps: "l'Armure portée au corps", armureDeMetal: "l'Armure de métal portée", enCourse: 'la course en cours', meilleureArme: 'les Dégâts de la meilleure arme', armesAPoudre: 'les armes à poudre portées', piecesEnEtat: 'les pièces en état de tirer', allonge: 'le rang d’Allonge de l’arme de mêlée', initiativeDeCombat: "l'Initiative de combat", joursSansManger: 'les jours sans manger', age: "l'âge", blessuresCritiques: 'les Blessures critiques portées', destin: 'les Points de Destin', mouvement: 'le Mouvement', altitudeEnPieds: "l'altitude", excesDeProfondeur: 'la profondeur au-delà de la profondeur sûre', mats: 'le nombre de mâts',
    chance: 'les Points de Chance', focalisation: 'le DR de Focalisation en cours', minutesDepuisCorruption: 'les minutes depuis le dernier gain de Corruption',
    heuresDepuisLaMort: 'les heures depuis la mort', corruption: 'les Points de Corruption', peche: 'les Points de Péché', echelonDeStatut: "l'Échelon de Statut (0 Bronze, 1 Argent, 2 Or)",
  };
  return t('codex.sujet.champ', { champ: FIELD[s.field], qui: who });
}

/** Comparaison NATURELLE — cas privilégié « porte / ne porte pas l'État X » quand le sujet est un État. */
function comparePhrase(c: Extract<Condition, { kind: 'compare' }>, neg: boolean, cat: Catalogue, auteur?: PlayerText): string {
  const who = whoLabel(c.subject.who, auteur);
  if ('condition' in c.subject && typeof c.subject.condition === 'string' && typeof c.value === 'number') {
    const holds = (c.op === '>=' || c.op === '>') && c.value >= 1;
    const absent = (c.op === '==' && c.value === 0) || (c.op === '<' && c.value <= 1);
    if (holds || absent) {
      const carries = holds !== neg; // « porte » vrai si (seuil de présence) XOR négation
      return t(carries ? 'codex.cmp.porte' : 'codex.cmp.nePortePas', { qui: who, etat: stateItal(c.subject.condition, cat) });
    }
  }
  const rhs = typeof c.value === 'number' ? String(c.value) : 'tire' in c.value ? `${c.value.factor === undefined ? '' : `${c.value.factor} × `}${t('codex.f.tire', { nom: c.value.tire })}` : subjectNoun(c.value, cat, auteur);
  return `${subjectNoun(c.subject, cat, auteur)} ${opWord(c.op, neg)} ${rhs}`;
}

/** Fenêtre horaire lisible (« entre 06:00 et 18:00 »). */
export function timePhrase(w: { afterHour?: number; afterMinute?: number; beforeHour?: number; beforeMinute?: number }): string {
  const pad = (n?: number) => String(n ?? 0).padStart(2, '0');
  const a = w.afterHour != null ? `${pad(w.afterHour)}:${pad(w.afterMinute)}` : null;
  const b = w.beforeHour != null ? `${pad(w.beforeHour)}:${pad(w.beforeMinute)}` : null;
  return a && b ? t('codex.heure.entre', { a, b }) : a ? t('codex.heure.apres', { a }) : b ? t('codex.heure.avant', { b }) : t('codex.heure.toute');
}

/** Sujets d'acteur (`whoLabel`) susceptibles de se répéter en tête de clauses conjointes. */
const clauseSubjects = (auteur?: PlayerText): string[] => [whoLabel('caster', auteur), whoLabel('target')];

/** Dédoublonne le sujet répété en tête de clauses jointes : « la cible est un adversaire ET la cible ne
 *  possède pas … » → « … ET ne possède pas … ». Ne retire le sujet que si la clause ET sa précédente
 *  partagent EXACTEMENT le même sujet en tête (sûreté grammaticale : sinon on conserve le sujet). */
function dedupSubjects(parts: string[], auteur?: PlayerText): string[] {
  return parts.map((p, i) => {
    if (i === 0) return p;
    const subj = clauseSubjects(auteur).find((s) => p.startsWith(`${s} `) && parts[i - 1].startsWith(`${s} `));
    return subj ? p.slice(subj.length + 1) : p;
  });
}

/** Le lieu, ou l'établissement d'un lieu, que désigne `r`, par ses ids. */
const lieuEcrit = (r: RefDeLieuEcrite): string =>
  (r.etablissement ? t('codex.lieu.etablissement', { etablissement: r.etablissement.id, lieu: r.lieu.id }) : t('codex.lieu', { lieu: r.lieu.id }));

/** Le lieu d'une Condition de lieu, par son id ; absent, le lieu évalué (`MondeEnLecture.lieuEvalue`). MyEdO/game#5480 */
const lieuDeLaConditionEcrit = (lieu: RefDeLieuEcrite | undefined): string => (lieu ? lieuEcrit(lieu) : t('codex.lieuEvalue'));

/** La compagnie que désigne une op du monde, par son id ; absente, celle du groupe. #5753 */
const compagnieEcrite = (c: { id: string } | undefined): string =>
  (c ? t('codex.op.compagnie', { compagnie: c.id }) : t('codex.tenant.compagnie'));

/** La nature de contrebande `id` par son libellé au catalogue `cat`. */
const natureEcrite = (id: string, cat: Catalogue): string => garanti(cat['contrebande.json'].natures.find((n) => n.id === id), id, 'nature de contrebande').label;

/** La rangée `id` de la collection `collection` d'une méthode d'intrigue, par son libellé. */
const nomDansLesMethodes = (collection: 'actes' | 'adhesions' | 'complexites', id: string, cat: Catalogue): string =>
  garanti(collectionDuCatalogue('methodesDIntrigue', cat).flatMap((m): readonly { id: string; label: string }[] => m[collection]).find((x) => x.id === id), id, 'rangée de méthode d’intrigue').label;

/** La faction `f` par son libellé au catalogue `cat` ; absente, celle de la compagnie du groupe. */
const factionEcrite = (f: { id: string } | undefined, cat: Catalogue): string => (f ? refLabel('factions', f, undefined, cat) : t('codex.tenant.factionDuGroupe'));

/** Le tenant que désigne `d`, sous `cat` ; un héros par le libellé de son état de campagne (`etat`). */
function tenantEcrit(d: TenantDesigne, etat: (id: string) => string, cat: Catalogue): string {
  if ('faction' in d) return t('codex.tenant.faction', { faction: factionEcrite(d.faction, cat) });
  if ('heros' in d) return t('codex.tenant.heros', { etat: etat(d.heros.etat) });
  if ('pnj' in d) return t('codex.tenant.pnj', { pnj: d.pnj.id });
  return t('factionDuGroupe' in d ? 'codex.tenant.factionDuGroupe' : 'codex.tenant.compagnie');
}

/** Ce que pense une faction de la faction de `r`, sous `cat`. */
const relationEcrite = (r: RelationDeFaction, cat: Catalogue): { envers: string; attitude: string } =>
  ({ envers: factionEcrite(r.faction, cat), attitude: libelleDeValeur(attitudeSchema, r.attitude) });

/** La barrière d'une zone : ses sens, sa Condition et le Test qui la franchit. */
const barriereDite = (b: NonNullable<Extract<GameOp, { op: 'zone' }>['barriere']>, cat: Catalogue): string =>
  t(b.deuxSens ? 'codex.op.zone.barriere.deuxSens' : 'codex.op.zone.barriere')
  + (b.test ? t('codex.op.zone.barriere.test', { test: testSkillLabel(b.test, cat) ?? t('codex.flow.unTest') }) : '')
  + (b.reussite ? t('codex.op.zone.barriere.reussite', { effet: humanizeFlow(b.reussite, [], cat) }) : '')
  + (b.si ? t('codex.op.zone.barriere.si', { condition: humanizeCondition(b.si, [], false, cat) }) : '');

/** Condition en clause NATURELLE. `neg` porte la négation (poussée dans la feuille — « ne possède pas … »,
 *  De Morgan sur `all`/`any` — au lieu d'un « NON( … ) » d'atelier). SOURCE UNIQUE joueur des Conditions.
 *  `auteur` : le nom de l'acteur `caster`, le lanceur à défaut (le porteur d'une manœuvre, #7491) ; sous lui, « Engagé »
 *  se dit du début de son tour (`SUJETS_DE_L_OUVERTURE`, `defs/maneuvers.ts`).
 *  `etats` : les états de campagne qui libellent `etat` et `who: { etat }` (#2539), fournis par l'appelant. */
export function humanizeCondition(c: Condition, etats: readonly EtatDeclare[], neg = false, cat: Catalogue = catalogueDuProcessus(), auteur?: PlayerText): string {
  const who = (r: ActorRef) => whoLabel(r, auteur);
  const sujetDuGroupe = (w: PartySelector | undefined): string =>
    typeof w === 'object' ? t('codex.groupe.designe', { etat: libelleDEtat(etats, w.etat) }) : t(`codex.groupe.${w ?? 'any'}`);
  switch (c.kind) {
    case 'always': return t(neg ? 'codex.c.jamais' : 'codex.c.toujours');
    case 'flag': return t(neg ? 'codex.c.flag.non' : 'codex.c.flag', { expr: c.expr });
    case 'time': return neg ? t('codex.c.time.non', { creneau: timePhrase(c.window) }) : timePhrase(c.window);
    case 'hasItem': {
      const label = c.objet ? refLabel('trappings', c.objet, undefined, cat) : '';
      if (!c.objet) return t(neg ? 'codex.c.hasItem.deLaCible.non' : 'codex.c.hasItem.deLaCible');
      if (c.provenance) return t(neg ? 'codex.c.hasItem.provenance.non' : 'codex.c.hasItem.provenance', { objet: label });
      const cle = c.duTrajet ? (neg ? 'codex.c.hasItem.duTrajet.non' : 'codex.c.hasItem.duTrajet') : neg ? 'codex.c.hasItem.non' : 'codex.c.hasItem';
      return `${t(cle, { objet: label })}${c.count && c.count > 1 ? ` (×${c.count})` : ''}`;
    }
    case 'money': {
      const montant = formatMoney({ gold: c.atLeast.gold ?? 0, silver: c.atLeast.silver ?? 0, brass: c.atLeast.brass ?? 0 });
      return t(neg ? 'codex.c.money.non' : 'codex.c.money', { montant });
    }
    case 'partyDead': {
      if (!neg) return t('codex.c.partyDead', { sujet: sujetDuGroupe(c.who) });
      return c.who === 'all' ? t('codex.c.partyDead.nonTous') : c.who === 'any' ? t('codex.c.partyDead.nonAucun') : t('codex.c.partyDead.non', { sujet: sujetDuGroupe(c.who) });
    }
    case 'etat': {
      const nom = libelleDEtat(etats, c.etat);
      return c.value === undefined
        ? t(neg ? 'codex.c.etat.defini.non' : 'codex.c.etat.defini', { nom })
        : t(neg ? 'codex.c.etat.vaut.non' : 'codex.c.etat.vaut', { nom, valeur: libelleDEtat(etats, c.etat, c.value) });
    }
    case 'compare': return comparePhrase(c, neg, cat, auteur);
    case 'slThreshold': {
      const v = c.value;
      const valeur = typeof v === 'number' ? v : typeof v === 'string' ? `${c.op.startsWith('<') ? '−' : ''}${seuilDuPalier(v, getTestPolicy(cat).paliers)}` : `${v.factor !== undefined && v.factor !== 1 ? `${v.factor} × ` : ''}${subjectNoun(v, cat, auteur)}`;
      return t(c.de ? `codex.c.slThreshold.${c.de}` : 'codex.c.slThreshold', { op: opWord(c.op, neg), valeur });
    }
    case 'maladresse': return t(neg ? 'codex.c.maladresse.non' : 'codex.c.maladresse');
    case 'touches': return t('codex.c.touches', { op: opWord(c.op, neg), valeur: c.value });
    case 'incantationCritique': return t(neg ? 'codex.c.incantationCritique.non' : 'codex.c.incantationCritique');
    case 'activitesDuGroupe':
      if (c.who) return t(neg ? 'codex.c.activitesDuHeros.non' : 'codex.c.activitesDuHeros', { sujet: sujetDuGroupe(c.who), n: c.atLeast, s: plural(c.atLeast, '', 's') });
      return t(neg ? 'codex.c.activitesDuGroupe.non' : 'codex.c.activitesDuGroupe', { n: c.atLeast });
    case 'location': return t(neg ? 'codex.c.location.non' : 'codex.c.location', { loc: HIT_LOCATION_LABELS[c.is] });
    case 'attackKind': return t(neg ? 'codex.c.attackKind.non' : 'codex.c.attackKind', { type: libelleDeValeur(attackKindSchema, c.is) });
    case 'typeDesDegats': return t(neg ? 'codex.c.typeDesDegats.non' : 'codex.c.typeDesDegats', { type: refLabel('damage-types', c.is, undefined, cat) });
    case 'armeAdverse': return t(neg ? 'codex.c.armeAdverse.non' : 'codex.c.armeAdverse', { arme: libelleDeValeur(armeAdverseSchema, c.is) });
    case 'armeDuGroupe': return t(neg ? 'codex.c.armeDuGroupe.non' : 'codex.c.armeDuGroupe', { arme: c.groupe ? t('codex.c.armeDuGroupe.groupe', { groupe: refLabel('weaponGroups', c.groupe, undefined, cat) }) : c.marqueur ? libelleDeValeur(marqueurDeGroupeSchema, c.marqueur) : '' });
    case 'startleCause': return t(neg ? 'codex.c.startleCause.non' : 'codex.c.startleCause', { cause: t(c.is === 'noise' ? 'codex.c.startleCause.bruit' : 'codex.c.startleCause.magie') });
    case 'woundsDealt': return t('codex.c.woundsDealt', { op: opWord(c.op, neg), valeur: c.value });
    case 'engagedAdvantageGap': return libelleDElan('ecartEngage', { op: opWord(c.op, neg), valeur: c.value }, cat);
    case 'engagedAdvantageLead': return libelleDElan('avanceEngagee', { op: opWord(c.op, neg), valeur: c.value }, cat);
    case 'foeInLoS': return t(neg ? 'codex.c.foeInLoS.non' : 'codex.c.foeInLoS');
    case 'cibleEnVue': return t(neg
      ? (c.hostiles ? 'codex.c.cibleEnVue.hostile.non' : 'codex.c.cibleEnVue.non')
      : (c.hostiles ? 'codex.c.cibleEnVue.hostile' : 'codex.c.cibleEnVue'));
    case 'regarde': return c.auContact && c.vers === 'caster' ? t(neg ? 'codex.c.regarde.caster.auContact.non' : 'codex.c.regarde.caster.auContact') : t(c.qui ? (neg ? `codex.c.regarde.${c.qui}.${c.vers}.non` : `codex.c.regarde.${c.qui}.${c.vers}`) : neg ? `codex.c.regarde.${c.vers}.non` : `codex.c.regarde.${c.vers}`) + (c.feuMaxM ? t('codex.c.regarde.feuMaxM', { n: c.feuMaxM }) : '') + (c.auContact ? t('codex.c.regarde.auContact') : '');
    case 'hiddenFromFoes': return t(neg ? 'codex.c.hiddenFromFoes.non' : 'codex.c.hiddenFromFoes');
    case 'eclairage': return t(neg ? 'codex.c.eclairage.non' : 'codex.c.eclairage', { qui: c.objet === undefined ? who(c.who) : t('codex.c.eclairage.objet'), est: c.est.map((e) => t(`codex.c.eclairage.${e}`)).join(t('codex.ou')) });
    case 'terrain': return t(neg ? 'codex.c.terrain.non' : 'codex.c.terrain', { qui: who(c.who), est: c.est.map((id) => refLabel('terrains', { id }, undefined, cat)).join(t('codex.ou')) });
    case 'pleinAir': return t(neg ? 'codex.c.pleinAir.non' : 'codex.c.pleinAir');
    case 'calculDHumeur': return t(neg ? 'codex.c.calculDHumeur.non' : 'codex.c.calculDHumeur');
    case 'milieu': return t(neg ? 'codex.c.milieu.non' : 'codex.c.milieu', { est: c.est.map((id) => refLabel('milieux', { id }, undefined, cat)).join(t('codex.ou')) });
    case 'phenomene': return t(neg ? 'codex.c.phenomene.non' : 'codex.c.phenomene', { est: c.est.map((id) => refLabel('arcanePhenomena', { id }, undefined, cat)).join(t('codex.ou')) }) + (c.kmALaRonde === undefined ? '' : t('codex.c.phenomene.aLaRonde', { km: humanizeFormula(c.kmALaRonde, cat) }));
    case 'enEspaceClos': return t(neg ? 'codex.c.enEspaceClos.non' : 'codex.c.enEspaceClos');
    case 'engaged':
      if (c.auDebutDuTour) return t(neg ? 'codex.c.engaged.auDebutDuTour.non' : 'codex.c.engaged.auDebutDuTour', { qui: auteur ?? t('codex.c.engaged.auDebutDuTour.sujet') });
      return auteur
      ? t(neg ? 'codex.c.engaged.auteur.non' : 'codex.c.engaged.auteur', { qui: auteur })
      : t(neg ? 'codex.c.engaged.non' : 'codex.c.engaged');
    case 'aBougeOuAgi': return t(neg ? 'codex.c.aBougeOuAgi.non' : 'codex.c.aBougeOuAgi');
    case 'elanEnJeu': return t(neg ? 'codex.c.elanEnJeu.non' : 'codex.c.elanEnJeu');
    case 'parCeSort': return c.etat
      ? t(neg ? 'codex.c.parCeSort.etat.non' : 'codex.c.parCeSort.etat', { etat: stateItal(c.etat.id, cat) })
      : t(neg ? 'codex.c.parCeSort.non' : 'codex.c.parCeSort');
    case 'sortEnJeu': return t(neg ? `codex.c.sortEnJeu.${c.est}.non` : `codex.c.sortEnJeu.${c.est}`);
    case 'astreVisible': return designeLArgument(c.astre)
      ? t(neg ? 'codex.c.astreVisible.argument.non' : 'codex.c.astreVisible.argument')
      : t(neg ? 'codex.c.astreVisible.non' : 'codex.c.astreVisible', { astre: refLabel('astres', c.astre, undefined, cat) });
    case 'objetIdentifie': return t(neg ? 'codex.c.objetIdentifie.non' : 'codex.c.objetIdentifie');
    case 'respectDesExigences': return designeLArgument(c.dieu)
      ? t(neg ? 'codex.c.respectDesExigences.argument.non' : 'codex.c.respectDesExigences.argument', { n: c.jours })
      : t(neg ? 'codex.c.respectDesExigences.non' : 'codex.c.respectDesExigences', { dieu: refLabel('gods', c.dieu, undefined, cat), n: c.jours });
    case 'interlocuteur': return c.cibleDuSort !== undefined ? t(neg ? 'codex.c.interlocuteur.cibleDuSort.non' : 'codex.c.interlocuteur.cibleDuSort') : t(neg ? 'codex.c.interlocuteur.non' : 'codex.c.interlocuteur', { groupes: groupesLabel(c.groupes ?? [], cat) });
    case 'ecartAvecLInterlocuteur': return t('codex.c.ecartAvecLInterlocuteur', { ecart: libelleDeLEcart(c.ecart), op: opWord(c.op, neg), valeur: c.value });
    case 'environnement': return t(neg ? 'codex.c.environnement.non' : 'codex.c.environnement', { est: libelleDeValeur(environnementDeSceneSchema, c.est) });
    case 'horsDeSonTerrain': return t(neg ? 'codex.c.horsDeSonTerrain.non' : 'codex.c.horsDeSonTerrain');
    case 'legitimeDefense': return t(neg ? 'codex.c.legitimeDefense.non' : 'codex.c.legitimeDefense');
    case 'etapeEnSaisonFroide': return t(neg ? 'codex.c.etapeEnSaisonFroide.non' : 'codex.c.etapeEnSaisonFroide');
    case 'issueDEtape': return t(neg ? 'codex.c.issueDEtape.non' : 'codex.c.issueDEtape', { issue: libelleDeValeur(stageOutcomeSchema, c.issue) });
    case 'allieAuContact': return t(neg ? 'codex.c.allieAuContact.non' : 'codex.c.allieAuContact', { tel: humanizeCondition(c.tel, etats, false, cat, auteur) });
    case 'testDAction': return t(neg ? 'codex.c.testDAction.non' : 'codex.c.testDAction', { action: refLabel('actions', c.action, undefined, cat) });
    case 'testDActivite': {
      const activite = refLabel('activities', c.activite, undefined, cat);
      const terrain = c.milieux ? t('codex.c.testDActivite.terrain', { milieux: ouLesLibelles('milieux', c.milieux, cat) }) : '';
      if (c.gibier === undefined) return t(neg ? 'codex.c.testDActivite.non' : 'codex.c.testDActivite', { activite, terrain });
      const gibier = c.gibier ? nomAvecArticle(c.gibier.id, cat) : t('codex.c.petitGibier');
      return t(neg ? 'codex.c.testDActivite.gibier.non' : 'codex.c.testDActivite.gibier', { activite, gibier, terrain });
    }
    case 'roundDeCombat': return t(neg ? 'codex.c.roundDeCombat.non' : 'codex.c.roundDeCombat');
    case 'surLesEaux': return t(neg ? 'codex.c.surLesEaux.non' : 'codex.c.surLesEaux', { eaux: c.voie ? t('codex.c.surLesEaux.voie', { voie: refLabel('voiesDeDeplacement', c.voie, undefined, cat).toLowerCase() }) : t('codex.c.surLesEaux.toutes'), connues: c.connues ? t('codex.c.surLesEaux.connues') : '' });
    case 'nearestFoe': return t('codex.c.nearestFoe', { op: opWord(c.op, neg), distance: distanceEnMots(c.value, { metresParUnite: sceneMetresPerTile(null) }) });
    case 'capability': return `${t(neg ? 'codex.c.capability.non' : 'codex.c.capability', { qui: who(c.who), id: libelleDeValeur(capaciteDeCombatSchema, c.id) })}${c.value != null ? ` (${c.op ?? '>='} ${c.value})` : ''}`;
    case 'relation': return t(neg ? 'codex.c.relation.non' : 'codex.c.relation', { qui: who(c.who), rel: REL_PLAYER[c.is] });
    case 'has': {
      const qui = who(c.who);
      if (c.what === 'talent') return t(neg ? 'codex.c.has.talent.non' : 'codex.c.has.talent', { qui, nom: refLabel('talents', c.ref, undefined, cat) });
      if (c.what === 'trait') return t(neg ? 'codex.c.has.trait.non' : 'codex.c.has.trait', { qui, nom: refLabel('traits', { id: c.ref.id }, undefined, cat) });
      if (c.what === 'psych') return t(neg ? 'codex.c.has.psych.non' : 'codex.c.has.psych', { qui, nom: refLabel('psychologies', { id: c.ref.id }, undefined, cat) });
      if (c.what === 'immunity') return t(neg ? 'codex.c.has.immunity.non' : 'codex.c.has.immunity', { qui, nom: refLabel('damageTypes', c.ref, undefined, cat) });
      if (c.what === 'possession') return t(neg ? 'codex.c.has.possession.non' : 'codex.c.has.possession', { qui, nom: refLabel('trappings', c.ref, undefined, cat) });
      if (c.what === 'arme') return t(neg ? 'codex.c.has.arme.non' : 'codex.c.has.arme', { qui, nom: refLabel('trappings', c.ref, undefined, cat) });
      if (c.what === 'skill') return t(neg ? 'codex.c.has.skill.non' : 'codex.c.has.skill', { qui, nom: refLabel('skills', c.ref, undefined, cat) });
      if (c.what === 'sort') return t(neg ? 'codex.c.has.sort.non' : 'codex.c.has.sort', { qui, nom: refLabel('spells', c.ref, undefined, cat) });
      if (c.what === 'objet') return t(neg ? 'codex.c.has.objet.non' : 'codex.c.has.objet', { qui, nom: refLabel('trappings', c.ref, undefined, cat) });
      if (c.what === 'sequelle') return t(neg ? 'codex.c.has.sequelle.non' : 'codex.c.has.sequelle', { qui, nom: refLabel('traumas', c.ref, undefined, cat) });
      if (c.what === 'effet') return t(neg ? 'codex.c.has.effet.non' : 'codex.c.has.effet', { qui, effet: effetDesigne(c.effet, c.surLeSort, cat, c.localisation) });
      return t(neg ? 'codex.c.has.group.non' : 'codex.c.has.group', { qui, nom: refLabel('groups', { id: c.ref.id }, undefined, cat) });
    }
    case 'casterChaosDomain': return t(neg ? 'codex.c.casterChaosDomain.non' : 'codex.c.casterChaosDomain', { dieu: libelleDeValeur(domaineDuChaosSchema, c.is) });
    case 'objetVise': return t(neg ? 'codex.c.objetVise.non' : 'codex.c.objetVise', { est: c.est.map((id) => refLabel('qualities', { id }, undefined, cat)).join(t('codex.ou')) });
    case 'domaineDeLObjet': return t(neg ? 'codex.c.domaineDeLObjet.non' : 'codex.c.domaineDeLObjet', { domaines: c.parmi.map((d) => refLabel('domains', { id: d }, undefined, cat)).join(', ') });
    case 'visiblePassive': return t(neg ? 'codex.c.visiblePassive.non' : 'codex.c.visiblePassive', { qui: who(c.who) });
    case 'navire': return t(c.voiles ? (neg ? 'codex.c.navire.voiles.non' : 'codex.c.navire.voiles') : neg ? 'codex.c.navire.non' : 'codex.c.navire', { qui: who(c.who) });
    case 'ouvrage': return t(neg ? 'codex.c.ouvrage.non' : 'codex.c.ouvrage', { qui: who(c.who), sortes: c.sortes.map((s) => libelleDeValeur(ouvrageSchema, s)).join(t('codex.ou')) });
    case 'personnageJoueur': return t(neg ? 'codex.c.personnageJoueur.non' : 'codex.c.personnageJoueur', { qui: who(c.who) });
    case 'profane': return t(neg ? 'codex.c.profane.non' : 'codex.c.profane', { qui: who(c.who) });
    case 'immunitePsychologique': return t(neg ? 'codex.c.immunitePsychologique.non' : 'codex.c.immunitePsychologique', { qui: who(c.who) });
    case 'skill': {
      const sujet = sujetDuGroupe(c.who);
      return `${t(neg ? 'codex.c.skill.non' : 'codex.c.skill', { sujet, nom: refLabel('skills', { id: c.id, spec: c.spec }, undefined, cat) })}${c.advances ? ` (≥${c.advances})` : ''}`;
    }
    case 'talent': return t(neg ? 'codex.c.talent.non' : 'codex.c.talent', { sujet: sujetDuGroupe(c.who), nom: c.rang === undefined ? refLabel('talents', { id: c.id, spec: c.spec }, undefined, cat) : t('codex.c.talent.rang', { nom: refLabel('talents', { id: c.id, spec: c.spec }, undefined, cat), rang: c.rang }) });
    case 'sorts':
      if (c.domaine) return t(neg ? 'codex.c.sorts.domaine.non' : 'codex.c.sorts.domaine', { sujet: sujetDuGroupe(c.who), min: c.min, domaine: refLabel('domains', c.domaine, undefined, cat) })
        + (c.hors ? t('codex.c.sorts.hors', { sorts: c.hors.map((id) => refLabel('spells', { id }, undefined, cat)).join(', ') }) : '');
      return t(neg ? 'codex.c.sorts.non' : 'codex.c.sorts', { sujet: sujetDuGroupe(c.who), min: c.min, sorts: (c.sorts ?? []).map((id) => refLabel('spells', { id }, undefined, cat)).join(', ') });
    case 'career':
      if (c.acheve !== undefined) return t(neg ? 'codex.c.career.acheve.non' : 'codex.c.career.acheve', { sujet: sujetDuGroupe(c.who), niveau: c.acheve, nom: refLabel('careers', { id: c.id }, undefined, cat) });
      return t(neg ? 'codex.c.career.non' : 'codex.c.career', { sujet: sujetDuGroupe(c.who), nom: refLabel('careers', { id: c.id }, undefined, cat) });
    case 'species': return t(neg ? 'codex.c.species.non' : 'codex.c.species', { sujet: sujetDuGroupe(c.who), nom: refLabel('especes', { id: c.id }, undefined, cat) });
    case 'race': return t(neg ? 'codex.c.race.non' : 'codex.c.race', { sujet: sujetDuGroupe(c.who), nom: refLabel('races', { id: c.id }, undefined, cat) });
    case 'motivation': return t(neg ? 'codex.c.motivation.non' : 'codex.c.motivation', { sujet: sujetDuGroupe(c.who), nom: refLabel('motivations', { id: c.id }, undefined, cat) });
    case 'classeDeCarriere': {
      const cle = c.depuis === 'toujours'
        ? (neg ? 'codex.c.classeDeCarriere.toujours.non' : 'codex.c.classeDeCarriere.toujours')
        : (neg ? 'codex.c.classeDeCarriere.non' : 'codex.c.classeDeCarriere');
      return t(cle, { sujet: sujetDuGroupe(undefined), classes: c.classes.map((id) => refLabel('classes', { id }, undefined, cat)).join(t('codex.ou')) });
    }
    case 'expertConnu': return t(c.trompeur ? (neg ? 'codex.c.expertConnu.trompeur.non' : 'codex.c.expertConnu.trompeur') : neg ? 'codex.c.expertConnu.non' : 'codex.c.expertConnu', { sujet: sujetDuGroupe(undefined) });
    case 'casier': return t(neg ? 'codex.c.casier.non' : 'codex.c.casier', { sujet: sujetDuGroupe(undefined), lus: [
      ...(c.gravite ? [t('codex.c.casier.gravite', { gravite: libelleDeValeur(graviteSchema, c.gravite).toLowerCase() })] : []),
      ...(c.flagrant ? [t('codex.c.casier.flagrant')] : []), ...(c.contrebande ? [t('codex.c.casier.contrebande')] : []), ...(c.condamne ? [t('codex.c.casier.condamne')] : []),
    ].join(', ') });
    case 'contact': return t(neg ? 'codex.c.contact.non' : 'codex.c.contact', { sujet: sujetDuGroupe(undefined), lus: [
      c.sortes ? c.sortes.map((id) => refLabel('contacts', { id }, undefined, cat)).join(t('codex.ou')) : t('codex.c.contact.enJeu'),
      ...(c.service ? [t('codex.c.contact.service', { service: libelleDeValeur(serviceDuContactSchema, c.service).toLowerCase() })] : []),
      ...(c.relation ? [t('codex.c.contact.relation', { relation: libelleDeValeur(relationDuContactSchema, c.relation).toLowerCase() })] : []),
      ...(c.partout ? [t('codex.c.contact.partout')] : []),
    ].join(', ') });
    case 'soutien': return c.contacts
      ? t(neg ? 'codex.c.soutien.contacts.non' : 'codex.c.soutien.contacts', { sujet: sujetDuGroupe(undefined), sortes: c.contacts.map((id) => refLabel('contacts', { id }, undefined, cat)).join(t('codex.ou')) })
      : t(neg ? 'codex.c.soutien.avocat.non' : 'codex.c.soutien.avocat', { sujet: sujetDuGroupe(undefined) });
    case 'effetDurable': return t(neg ? 'codex.c.effetDurable.non' : 'codex.c.effetDurable', { sujet: c.who ? t('codex.c.effetDurable.interlocuteur') : sujetDuGroupe(undefined), effet: c.sort ? refLabel('spells', c.sort, undefined, cat) : effetDesigne(garanti(c.id, c.kind, 'effet durable'), c.surLeSort, cat) });
    case 'status': {
      const cle = c.carriere === 'entree' ? (neg ? 'codex.c.status.entree.non' : 'codex.c.status.entree') : (neg ? 'codex.c.status.non' : 'codex.c.status');
      return t(cle, { sujet: sujetDuGroupe(c.who), statut: libelleDuStatut(c.atLeast) });
    }
    case 'tenant': return t(neg ? 'codex.c.tenant.non' : 'codex.c.tenant', { lieu: lieuDeLaConditionEcrit(c.lieu), tenant: tenantEcrit(c.tenant, (id) => libelleDEtat(etats, id), cat) });
    case 'dirigeant': return t(neg ? 'codex.c.dirigeant.non' : 'codex.c.dirigeant', { lieu: lieuDeLaConditionEcrit(c.lieu) });
    case 'presente': return t(neg ? 'codex.c.presente.non' : 'codex.c.presente', { faction: factionEcrite(c.faction, cat), lieu: lieuEcrit(c.lieu) });
    case 'attitude': return t(neg ? 'codex.c.attitude.non' : 'codex.c.attitude', { faction: factionEcrite(c.faction, cat), ...relationEcrite(c.relation, cat) });
    case 'position': return t(neg ? 'codex.c.position.non' : 'codex.c.position', { lieu: lieuEcrit(c.lieu) });
    case 'etablissements': {
      const sortes = c.sortes.map((id) => refLabel('lieuxServices', { id }, undefined, cat)).join(t('codex.ou'));
      const { marque } = c;
      const precisions = (c.deSonDieu ? t('codex.c.etablissements.deSonDieu') : '')
        + (c.niveau === undefined ? '' : t('codex.c.etablissements.niveau', { niveau: c.niveau }))
        + (c.pour ? t('codex.c.etablissements.pour', { activite: refLabel('activities', c.pour, undefined, cat) }) : '')
        + (marque ? t(marque.min === undefined ? 'codex.c.etablissements.marque' : 'codex.c.etablissements.marque.compte', { marque: marqueNommee(c.sortes, marque.id, cat), min: marque.min ?? '' }) : '');
      if (c.partout) return t(neg ? 'codex.c.etablissements.partout.non' : 'codex.c.etablissements.partout', { sortes }) + precisions;
      if (c.duHeros) return t(neg ? 'codex.c.etablissements.duHeros.non' : 'codex.c.etablissements.duHeros', { sortes }) + precisions;
      if (c.adhesion) return t(neg ? `codex.c.etablissements.${c.adhesion}.non` : `codex.c.etablissements.${c.adhesion}`, { sortes }) + precisions;
      return t(c.enFonction ? (neg ? 'codex.c.etablissements.enFonction.non' : 'codex.c.etablissements.enFonction') : (neg ? 'codex.c.etablissements.non' : 'codex.c.etablissements'), { lieu: lieuDeLaConditionEcrit(c.lieu), min: c.min, sortes }) + precisions;
    }
    case 'croissance': {
      const valeurs = { lieu: lieuDeLaConditionEcrit(c.lieu), croissance: refLabel('croissances', c.croissance, undefined, cat), palier: c.palier ?? '' };
      return c.palier === undefined
        ? t(neg ? 'codex.c.croissance.non' : 'codex.c.croissance', valeurs)
        : t(neg ? 'codex.c.croissance.palier.non' : 'codex.c.croissance.palier', valeurs);
    }
    case 'ravitaillement': return t(neg ? 'codex.c.ravitaillement.non' : 'codex.c.ravitaillement', { lieu: lieuDeLaConditionEcrit(c.lieu), min: c.min });
    case 'contenanceAFlot': return t(neg ? 'codex.c.contenanceAFlot.non' : 'codex.c.contenanceAFlot', { min: c.min });
    case 'interlude': return c.rangee === undefined ? t(neg ? 'codex.c.interlude.non' : 'codex.c.interlude')
      : t(neg ? 'codex.c.interlude.rangee.non' : 'codex.c.interlude.rangee', { evenement: refLabel('effectTableRows', { id: c.rangee }, undefined, cat) });
    case 'mecene': return t(neg ? 'codex.c.mecene.non' : 'codex.c.mecene', { lieu: lieuDeLaConditionEcrit(c.lieu) });
    case 'mouvementDuGroupe': return t('codex.c.mouvementDuGroupe', { op: opWord(c.op, neg), valeur: c.value });
    case 'groupeEnSelle': return t(neg ? 'codex.c.groupeEnSelle.non' : 'codex.c.groupeEnSelle');
    case 'beteAuTrait': return t(neg ? 'codex.c.beteAuTrait.non' : 'codex.c.beteAuTrait', { trait: refLabel('traits', c.trait, undefined, cat) });
    case 'abattu': return t(neg ? 'codex.c.abattu.non' : 'codex.c.abattu', { cible: `${c.min === undefined ? '' : `${c.min} × `}${libelleDeCible(cibleDeRef(c.cible), undefined, cat)}` });
    case 'faveurDue': {
      const niveaux = c.niveaux.map((n) => libelleDeValeur(favorLevelSchema, n)).join(t('codex.ou'));
      if (c.auHeros) return t(neg ? 'codex.c.faveurDue.auHeros.non' : 'codex.c.faveurDue.auHeros', { niveaux });
      return c.continent
        ? t(neg ? 'codex.c.faveurDue.continent.non' : 'codex.c.faveurDue.continent', { niveaux })
        : t(neg ? 'codex.c.faveurDue.non' : 'codex.c.faveurDue', { niveaux });
    }
    case 'gereUneEntreprise': return (c.niveau
      ? t(neg ? 'codex.c.gereUneEntreprise.niveau.non' : 'codex.c.gereUneEntreprise.niveau', { n: c.niveau })
      : t(neg ? 'codex.c.gereUneEntreprise.non' : 'codex.c.gereUneEntreprise'))
      + (c.developpee ? t('codex.c.gereUneEntreprise.developpee') : '')
      + (c.sorte ? t('codex.c.gereUneEntreprise.sorte', { sorte: refLabel('lieuxServices', c.sorte, undefined, cat) }) : '')
      + (c.investi ? t('codex.c.gereUneEntreprise.investi', { montant: formatMoney(fromBrass(c.investi)) }) : '')
      + (c.marque ? t('codex.c.gereUneEntreprise.marque', { marque: (c.sorte && marqueDeLaSorte(c.sorte.id, c.marque.id, cat)?.label) ?? c.marque.id }) : '')
      + (c.gagnant ? t('codex.c.gereUneEntreprise.gagnant', { source: sourceNommee(c.gagnant, cat) }) : '')
      + (c.employes ? t('codex.c.gereUneEntreprise.employes') : '')
      + (c.rival ? t(`codex.c.gereUneEntreprise.rival.${c.rival}`) : '');
    case 'penitenceAFaire': return t(neg ? 'codex.c.penitenceAFaire.non' : 'codex.c.penitenceAFaire');
    case 'intrigue': {
      const precisions = ([['acte', 'actes'], ['adhesion', 'adhesions'], ['complexite', 'complexites']] as const).flatMap(([champ, collection]) => {
        const id = c[champ]?.id;
        return id === undefined ? [] : [t(`codex.c.intrigue.${champ}`, { nom: nomDansLesMethodes(collection, id, cat) })];
      });
      return t(neg ? 'codex.c.intrigue.non' : 'codex.c.intrigue') + precisions.join('');
    }
    case 'devoirDIntermede': return t(neg ? 'codex.c.devoirDIntermede.non' : 'codex.c.devoirDIntermede');
    case 'ouvrageSansDefaut': return t(neg ? 'codex.c.ouvrageSansDefaut.non' : 'codex.c.ouvrageSansDefaut');
    case 'terreTenue': return t(neg ? 'codex.c.terreTenue.non' : 'codex.c.terreTenue', { lieu: lieuDeLaConditionEcrit(c.lieu) });
    case 'blocus': return t(neg ? 'codex.c.blocus.non' : 'codex.c.blocus', { lieu: lieuDeLaConditionEcrit(c.lieu) });
    case 'jungle': return t(neg ? 'codex.c.jungle.non' : 'codex.c.jungle', { lieu: lieuDeLaConditionEcrit(c.lieu) });
    case 'presenceDuGuet': return t(neg ? 'codex.c.presenceDuGuet.non' : 'codex.c.presenceDuGuet', { lieu: lieuDeLaConditionEcrit(c.lieu) });
    case 'lotsIllicites': return (c.nature === undefined
      ? t(neg ? 'codex.c.lotsIllicites.non' : 'codex.c.lotsIllicites')
      : t(neg ? 'codex.c.lotsIllicites.nature.non' : 'codex.c.lotsIllicites.nature', { nature: natureEcrite(c.nature.id, cat) }))
      + (c.couverts ? t('codex.c.lotsIllicites.couverts') : '');
    case 'agglomeration': return t(neg ? 'codex.c.agglomeration.non' : 'codex.c.agglomeration', { lieu: lieuDeLaConditionEcrit(c.lieu) });
    case 'grief': return c.detenu
      ? t(neg ? 'codex.c.grief.detenu.non' : 'codex.c.grief.detenu', { faction: factionEcrite(c.lese, cat) })
      : t(neg ? 'codex.c.grief.non' : 'codex.c.grief', { faction: factionEcrite(c.lese, cat) });
    case 'factionDuGroupe': return t(neg ? 'codex.c.factionDuGroupe.non' : 'codex.c.factionDuGroupe', { faction: factionEcrite(c.faction, cat) });
    case 'lieuxTenus': return c.min === undefined
      ? t(neg ? 'codex.c.lieuxTenus.enTete.non' : 'codex.c.lieuxTenus.enTete', { faction: factionEcrite(c.faction, cat) })
      : t(neg ? 'codex.c.lieuxTenus.non' : 'codex.c.lieuxTenus', { faction: factionEcrite(c.faction, cat), min: c.min });
    case 'membresVivants': return t(neg ? 'codex.c.membresVivants.non' : 'codex.c.membresVivants', { faction: c.rivales ? t('codex.factionsRivales') : factionEcrite(c.faction, cat), min: c.min });
    case 'regle': return t(neg ? 'codex.c.regle.non' : 'codex.c.regle', { regle: refLabel('reglesOptionnelles', c.regle, undefined, cat), valeur: String(c.valeur) });
    // De Morgan : NON(A ET B) = (NON A) OU (NON B) ; NON(A OU B) = (NON A) ET (NON B).
    case 'all': return c.of.length ? dedupSubjects(c.of.map((x) => humanizeCondition(x, etats, neg, cat, auteur)), auteur).join(t(neg ? 'codex.ou' : 'codex.et')) : t(neg ? 'codex.c.jamais' : 'codex.c.toujours');
    case 'any': return c.of.length ? dedupSubjects(c.of.map((x) => humanizeCondition(x, etats, neg, cat, auteur)), auteur).join(t(neg ? 'codex.et' : 'codex.ou')) : t(neg ? 'codex.c.toujours' : 'codex.c.jamais');
    case 'not': return humanizeCondition(c.of, etats, !neg, cat, auteur);
  }
  return assertNever(c);
}

// ---------------------------------------------------------------------------
// GameOp
// ---------------------------------------------------------------------------

/** Libellé JOUEUR du volet matériau d'`armourPierce.bypass` (LDB 62 l.270) — `undefined`/nombre = pas de volet matériau. */
const armourBypassCatLabel = (b: ArmourBypass | undefined): string | undefined =>
  typeof b === 'object' ? t('codex.op.perceArmure.pa', { n: b.nonMetal }) : typeof b === 'string' ? libelleDeValeur(armourBypassCategorieSchema, b) : undefined;

/** Libellé joueur de l'échelle `PerSL` avant la résolution du jet. LDB 21 l.54 */
export function humanizePerSL(p: Omit<PerSL, 'amount'> & { amount: Formula }, cat: Catalogue = catalogueDuProcessus()): string {
  const pas = p.every > 1 ? `${p.every} DR` : 'DR';
  const echelle = t(p.onFailure ? 'codex.parDR.echec' : p.de ? `codex.parDR.${p.de}` : 'codex.parDR', { n: formuleSignee(p.amount, cat), pas });
  return p.max === undefined ? echelle : t('codex.parDR.max', { echelle, max: p.max });
}

/** Les `groupes` et les porteurs des `traits` que nomment les ops `inapercu` et `percer`. */
const porteursDe = (groupes: readonly string[] | undefined, traits: readonly string[] | undefined, cat: Catalogue): string =>
  [...(groupes ?? []).map((id) => refLabel('groups', { id }, undefined, cat)), ...(traits ?? []).map((id) => refLabel('traits', { id }, undefined, cat))].join(', ');

/** Le Test des ops `inapercu` et `percer`, à qui il s'oppose et le Talent qu'il exige. */
function testDeReperageLisible(r: NonNullable<Extract<GameOp, { op: 'inapercu' }>['reperage']>, cat: Catalogue): string {
  return `${garanti(testSkillLabel(r, cat), 'inapercu', 'testDeReperage')} ${libelleDeDifficulte(r.difficulty, coeurDeLaPartie(cat))}`
    + (r.contre ? t(`codex.op.reperage.${r.contre}`) : '') + (r.talent ? t('codex.op.reperage.talent', { talent: refLabel('talents', r.talent, undefined, cat) }) : '');
}

/** Ce qu'une invocation change au profil de sa créature : les Caractéristiques et le Mouvement tirés du lanceur, les Traits ajoutés. */
function profilDInvocation(o: Extract<GameOp, { op: 'summon' }>, cat: Catalogue): string {
  const profil = [
    ...Object.entries(o.caracteristiques ?? {}).map(([k, f]) => t('codex.op.invocation.caracteristique', { nom: CHAR_LABELS[k as CharKey], valeur: typeof f === 'number' ? String(f) : t('codex.op.invocation.duLanceur', { valeur: humanizeFormula(f, cat) }) })),
    ...(o.mouvement ? [t('codex.op.invocation.mouvement')] : []),
    ...(o.perceptionDe ? [t('codex.op.invocation.perception', { nom: refLabel('skills', o.perceptionDe, undefined, cat) })] : []),
  ];
  const traits = (o.addTraits ?? []).map(({ indicePerSL, ...trait }) => `${traitOctroyeLisible({ op: 'grantTrait', trait }, humanizeFormula, cat)}${indicePerSL ? ` (${humanizePerSL(indicePerSL, cat)})` : ''}`);
  return `${profil.length ? ` ; ${profil.join(', ')}` : ''}${traits.length ? t('codex.op.invocation.traits', { traits: traits.join(', ') }) : ''}`;
}

/** Ce qui retient une créature invoquée, et ce qui lui en coûte ou l'y ramène. */
const laisseDite = ({ metres, autour, sursis, retour }: NonNullable<Extract<GameOp, { op: 'summon' }>['laisse']>, cat: Catalogue): string =>
  t(`codex.op.invocation.laisse.${autour}`, { n: humanizeFormula(metres, cat) })
  + (sursis === undefined ? '' : t('codex.op.invocation.laisse.sursis', { n: humanizeFormula(sursis, cat) })) + (retour ? t('codex.op.invocation.laisse.retour') : '');

/** Le compte que remet l'op `o`, vide d'un objet seul, et son échelle entre parenthèses : par DR (`perSL`), par tranche (`parTranche`). */
export function quantiteRemise(o: Extract<GameOp, { op: 'giveTrapping' }>, cat: Catalogue): { compte: string; echelle: string } {
  const echelle = [o.perSL && humanizePerSL(o.perSL), o.parTranche && t('codex.op.remiseDObjet.lot', { n: o.parTranche })].filter(Boolean).join(', ');
  return { compte: o.count === undefined || o.count === 1 ? '' : humanizeFormula(o.count, cat), echelle: echelle && ` (${echelle})` };
}

/** Une quantité par DR (`quantiteParDR`) après sa base : `n` met la formule signée à son unité. LDB 47 l.17 */
function quantiteParDRDite(q: FormuleParDR, cat: Catalogue, n: (signee: string) => string = (signee) => signee): string {
  return t(q.de ? `codex.parDR.${q.de}` : 'codex.parDR', { n: n(formuleSignee(q.formule, cat)), pas: q.every > 1 ? `${q.every} DR` : 'DR' });
}

const etatsNommes = (etats: readonly string[], cat: Catalogue): string => etats.map((id) => refLabel('etats', { id }, undefined, cat)).join(', ');
const traitsNommes = (traits: readonly TraitPose[], cat: Catalogue): string => traits.map((x) => traitLisible(x, undefined, cat)).join(', ');

/** Les mètres que l'op gagne par DR, en suffixe entre parenthèses ; vide sans eux. */
const metresParDR = (q: FormuleParDR | undefined, cat: Catalogue): string => (q ? ` (${quantiteParDRDite(q, cat, (n) => `${n} m`)})` : '');

/** Une dimension, ce que les DR y ajoutent et son plus. */
const dimensionDite = ({ metres, perSL, max }: DimensionAuDR, cat: Catalogue): string =>
  nombreEtParDR(metres, perSL, cat) + (max === undefined ? '' : t('codex.op.modificateurDeTrait.max', { max: humanizeFormula(max, cat) }));

/** Un nombre et ce que les DR y ajoutent : « 2, +1 par 2 DR ». */
const nombreEtParDR = (nombre: Formula | undefined, q: FormuleParDR | undefined, cat: Catalogue): string =>
  [...(nombre === undefined ? [] : [humanizeFormula(nombre, cat)]), ...(q ? [quantiteParDRDite(q, cat)] : [])].join(', ');

/** Les champs dits d'une `repartition` : le nombre de ses désignations, qui se désigne, et si la même cible se reprend. */
export const repartitionDite = (f: NoeudDeRepartition<unknown>, etats: readonly EtatDeclare[], cat: Catalogue): { n: string; reprise: string; parmi: string } => ({
  n: nombreEtParDR(f.nombre, f.parDR, cat),
  reprise: t(f.distinctes ? 'codex.flow.repartition.distinctes' : 'codex.flow.repartition.reprise') + (f.dispersion === undefined ? '' : t('codex.flow.repartition.dispersion', { n: humanizeFormula(f.dispersion, cat) })),
  parmi: (f.parmi ? t('codex.flow.repartition.parmi', { cond: humanizeCondition(f.parmi, etats, false, cat) }) : '')
    + (f.autour ? t(`codex.flow.repartition.autour.${f.autour.de}`, { n: humanizeFormula(f.autour.metres, cat) }) : ''),
});

/**
 * Phrase JOUEUR d'une CHUTE (op `fall`) — la hauteur vient de la TABLE, colonne par colonne : rien
 * n'est écrit en dur ici, une bande ou une station de plus s'y lit d'elle-même. Table inconnue de
 * l'authoring : son id RESTE visible (un libellé inventé masquerait l'erreur).
 */
function humanizeFall(tableId: string, cat: Catalogue): string {
  const table = findFallTable(tableId, cat);
  if (!table) return t('codex.chute.inconnue', { table: tableId });
  const stations = [...new Set(table.bandes.flatMap((b) => Object.keys(b.hauteurs)))];
  const colonnes = stations.map((id) => {
    const parBande = table.bandes.map((b) => {
      const hauteur = Object.entries(b.hauteurs).find(([station]) => station === id)?.[1];
      return hauteur === undefined ? '—' : humanizeFormula(hauteur, cat);
    });
    return `${refLabel('stations', { id }, undefined, cat)} ${parBande.join('/')} m`;
  });
  return t('codex.chute', { table: table.label, colonnes: colonnes.join(', ') });
}

/** Libellé du coût d'un nœud `choix`, commun à la fenêtre du choix, à la phrase joueur et au détail technique ; `sorte`
 *  celui de l'élan. AA 08 l.87 */
export function libelleDuCout(cout: CoutDuChoix, sorte: 'cout' | 'coutEnToutesLettres', cat: Catalogue): PlayerText {
  const points = cout.points === INDICE_TEMPLATE ? 'X' : cout.points;
  if (cout.en === 'determination') return t('determination.cout', { cout: points });
  if (cout.en === 'fate') return t('destin.cout', { cout: points });
  return cout.en === 'fortune' ? t('chance.cout', { cout: points }) : libelleDElan(sorte, { cout: points }, cat);
}

/** Les options d'un `choix` qui se disent : la dernière se tait quand elle ne joue rien (renoncer) ; celle qui propose les
 *  entrées d'une source se dit « au choix », sans les effets que l'entrée remplit. Lecture PARTAGÉE par tous les lecteurs. */
export const optionsDites = <O extends { label: string; parmi?: unknown; flow?: Flow }>(options: readonly O[]): readonly O[] =>
  (optionDOffice(options).flow ? options : options.slice(0, -1)).map((o) => (o.parmi
    ? { ...o, label: t('opt.parmi', { option: o.label, entree: t('codex.flow.choix.parmi') }), ...(o.flow ? { flow: avecLArgument(o.flow, {}) } : {}) } : o));

/** Le nom de ce qu'une op `summon` invoque. */
const nomDeLInvoque = (o: Extract<GameOp, { op: 'summon' }>, cat: Catalogue): PlayerText =>
  (o.creature.id === SERVITEUR_DIVIN ? t('codex.op.invocation.serviteur') : refLabel('creatures', { id: o.creature.id }, undefined, cat));

/** L'effet d'une pénalité d'incantation, phrase du Codex : SOURCE UNIQUE de l'op `castPenalty` et de la
 *  rangée du dialecte miscast (`registry.ts`). */
export function effetDeContrecoup(o: { blocked?: boolean; dissipation?: boolean; maxZeroDR?: boolean; mod?: number; skill?: { id: string }; doublesImparfaits?: 'mineure' | 'majeure'; doublesRates?: 'dissipation' | 'horsMagie' }, cat: Catalogue = catalogueDuProcessus()): string {
  const quoi = o.skill ? deElide(refLabel('skills', o.skill, undefined, cat)) : t('codex.op.malusDIncantation.magie');
  if (o.blocked) return t('codex.op.malusDIncantation.bloque', { quoi }) + (o.dissipation ? t('codex.op.malusDIncantation.dissipation') : '');
  if (o.maxZeroDR) return t('codex.op.malusDIncantation.priere');
  const doubles = [...(o.doublesImparfaits ? [t(`codex.op.malusDIncantation.doublesImparfaits.${o.doublesImparfaits}`)] : []), ...(o.doublesRates ? [t(`codex.op.malusDIncantation.doublesRates.${o.doublesRates}`)] : [])];
  if (doubles.length) return doubles.join(' ; ');
  return t('codex.op.malusDIncantation', { mod: avecSigne(o.mod ?? 0), quoi });
}

/** Un montant gagné ou perdu : `perte` pour un débit (`estDebit`), `n` sa quantité sans signe. */
function gainOuPerte(f: Formula, cat: Catalogue): { perte: boolean; n: string } {
  const perte = estDebit(f);
  return { perte, n: humanizeFormula(perte ? sansSigne(f) : f, cat) };
}

/** Une formule signée : « +2 », « -1 », « +Bonus de Force ». */
export function formuleSignee(f: Formula, cat: Catalogue = catalogueDuProcessus()): string {
  if (typeof f === 'number') return avecSigne(f);
  const { perte, n } = gainOuPerte(f, cat);
  return `${perte ? '-' : '+'}${n}`;
}

/** Libellé de la fenêtre de Détermination déclarée. LDB 17 l.61 */
export function humanizeResolveWindow(w: ResolveWindow | undefined, cat: Catalogue = catalogueDuProcessus()): string | undefined {
  if (w === undefined) return undefined;
  if (w === 'none') return t('codex.fenetre.none');
  if (w.scale === 'rounds') {
    return w.left === 1
      ? t('codex.fenetre.finDuRound')
      : t('codex.fenetre.suspend', { valeur: humanizeFormula(w.left, cat), unite: plural(w.left, t('codex.unite.round'), t('codex.unite.rounds')) });
  }
  const { valeur, note } = humanizeQuantite(w.minutes, cat);
  return `${t('codex.fenetre.suspend', { valeur, unite: plural(w.minutes, t('codex.unite.minute'), t('codex.unite.minutes')) })}${note}`;
}

/** Ce qu'un tour perdu ôte : la ressource `what`, sinon l'Action et le Mouvement. */
const quoiDuTourPerdu = (o: { what?: 'action' | 'movement' }): string => (o.what ? libelleDeValeur(loseTurnWhatSchema, o.what) : t('codex.op.tourPerdu.tout'));

/** Un montant de sous de cuivre : la monnaie s'il est fixe, sa formule et ses règles sinon. */
const montantEnMonnaie = (brass: Formula, cat: Catalogue): { valeur: string; note: string } => {
  if (typeof brass === 'number') return { valeur: formatMoney(fromBrass(brass)), note: '' };
  const { valeur, note } = humanizeQuantite(brass, cat);
  return { valeur: t('codex.op.argent.enSous', { valeur, s: plural(valeur, '', 's') }), note };
};
/** La valeur seule d'un montant (`montantEnMonnaie`). */
const montantEnSous = (brass: Formula, cat: Catalogue): string => montantEnMonnaie(brass, cat).valeur;

/** Ce que l'op `reveler` dit, et à qui. */
function revelation(o: Extract<GameOp, { op: 'reveler' }>, cat: Catalogue): string {
  const champs = listeEt((o.champs ?? []).map((c) => libelleDeValeur(champsRevelesSchema, c))), n = humanizeFormula(o.radiusMeters ?? 0, cat);
  const ou = o.radiusMeters === undefined ? t('codex.op.reveler.zone') : t('codex.op.reveler.rayon', { n });
  const complete = (fait: string, ...ajouts: ((fait: string) => string | false)[]): string => ajouts.reduce((f, ajout) => ajout(f) || f, fait);
  switch (o.quoi) {
    case 'personne': return complete(o.nombre === undefined ? t('codex.op.reveler.personne', { champs }) : t('codex.op.reveler.personne.nombre', { champs, n: humanizeFormula(o.nombre, cat) }),
      (fait) => o.a === 'cible' && t('codex.op.reveler.a.cible', { fait }), (fait) => o.a === 'groupe' && t('codex.op.reveler.a.groupe', { fait }));
    case 'presences': return complete(t(o.parmi ? 'codex.op.reveler.presences.parmi' : 'codex.op.reveler.presences', { ou, condition: o.parmi ? humanizeCondition(o.parmi, [], false, cat) : '' }),
      (fait) => o.enVue === true && t('codex.op.reveler.presences.enVue', { fait }), (fait) => o.champs !== undefined && t('codex.op.reveler.presences.champs', { fait, champs }));
    case 'direction': return t(o.vers === 'cible' ? 'codex.op.reveler.direction.cible' : o.vers === 'objetPerdu' ? 'codex.op.reveler.direction.objetPerdu' : 'codex.op.reveler.direction');
    case 'objet': return o.champs ? o.champs.map((c) => t(c === 'fabrication' ? 'codex.op.reveler.objet.fabrication' : 'codex.op.reveler.objet.danger')).join(', ') : t('codex.op.reveler.objet');
    case 'objets': return complete(t('codex.op.reveler.objets', { ou, objets: o.cibleObjet ? mentionDeLObjetVise(o.cibleObjet, cat) : '' }),
      (fait) => o.durationRounds !== undefined && t('codex.op.reveler.objets.duree', { fait, rounds: humanizeFormula(o.durationRounds, cat) }));
    case 'lieux': return t('codex.op.reveler.lieux', { n, nature: libelleDeValeur(natureDesLieuxSchema, o.nature ?? 'naturels') });
    case 'parole': case 'tempetes': return t(`codex.op.reveler.${o.quoi}`);
    case 'passages': return t('codex.op.reveler.passages', { n });
    case 'mort': return o.radiusMeters === undefined ? t('codex.op.reveler.mort', { champs }) : t('codex.op.reveler.morts', { champs, n, mois: humanizeFormula(o.nombre ?? 1, cat) });
    case 'maladies': case 'objetsMagiques': return t(`codex.op.reveler.${o.quoi}`);
    case 'meteo': return t('codex.op.reveler.meteo', { n: humanizeFormula(o.nombre ?? 1, cat) });
    case 'indice': return t('codex.op.reveler.indice', { n: humanizeFormula(o.nombre ?? 1, cat) });
  }
}

/** Les objets que vise un sort, en clair : où, puis chaque borne du filtre. */
export const mentionDeLObjetVise = ({ dans, nature, matiere, magique, deValeur, encMax, unePartie, nombre, sol, decor, groupe }: NonNullable<EntreeDuDataset<'spells'>['cibleObjet']>, cat: Catalogue): string => [
  libelleDeValeur(cibleObjetSchema.shape.dans, dans),
  nombre && libelleDeValeur(cibleObjetSchema.shape.nombre, nombre),
  nature && libelleDeValeur(cibleObjetSchema.shape.nature, nature),
  matiere && t('codex.fiche.objetVise.matiere', { matiere: libelleDeValeur(matiereViseeSchema, matiere) }),
  magique !== undefined && t(magique ? 'codex.fiche.objetVise.magique' : 'codex.fiche.objetVise.nonMagique'),
  deValeur && t('codex.fiche.objetVise.deValeur'),
  encMax !== undefined && t('codex.fiche.objetVise.encMax', { enc: humanizeFormula(encMax, cat) }),
  unePartie && t('codex.fiche.objetVise.unePartie'),
  sol && t('codex.fiche.objetVise.sol'),
  decor && t('codex.fiche.objetVise.decor'),
  groupe && t('codex.fiche.objetVise.groupe', { groupe: refLabel('weaponGroups', groupe, undefined, cat) }),
].filter(Boolean).join(', ');

/** La cible qu'exige un passif d'arme, vide pour toute cible (`viseParLePassif`). */
function enversLisible(envers: EnversDuPassifDArme | undefined, cat: Catalogue): string {
  if (envers === undefined) return '';
  return t('codex.op.contre', { cible: typeof envers === 'string' ? libelleDeValeur(cibleSelonLePorteurSchema, envers)
    : envers.id === ARG_TEMPLATE ? t('codex.op.contre.visee') : t('codex.op.contre.groupe', { groupe: refLabel('groups', envers, undefined, cat) }) });
}

/** Le Test que nomme une inversion par sa Compétence ou sa Caractéristique. */
const sujetInverse = (o: SujetDuJet & { competenceDeGain?: true }, cat: Catalogue): string | undefined =>
  (o.skill ? refLabel('skills', o.skill, undefined, cat) : o.competenceDeGain ? t('codex.op.jetonDInversion.gain') : o.characteristic ? t('codex.op.jetonDInversion.car', { car: deElide(CHAR_LABELS[o.characteristic]) }) : undefined);

/** Rendu joueur d'une inversion portée en passif. DPG 34 l.237, l.249, l.337, l.349 */
export function humanizeInversionPassive(o: PassifDInversion, cat: Catalogue): string {
  if (o.incantationAdverse) return t(o.incantationAdverse === 'enVue' ? 'codex.op.inversion.vue' : 'codex.op.inversion.incantation');
  const quoi = sujetInverse(o, cat) ?? (o.menace ? t('codex.op.inversion.contre', { menace: refLabel('talents', { id: 'resistance', spec: o.menace }, undefined, cat) }) : t('codex.op.inversion.tout'));
  const envers = o.groupes ? t('codex.op.modificateurDeTest.contre', { traits: o.groupes.map((id) => refLabel('groups', { id }, undefined, cat)).join(t('codex.ou')) }) : '';
  return `${t('codex.op.inversion', { quoi })}${o.contexte ? ` ${libelleDeValeur(contexteDeTestSchema, o.contexte)}` : ''}${envers}`;
}

/** Les temps que dit une op `contractDisease` : ce dont elle prolonge la maladie, ou l'incubation et la Durée qu'elle lui
 *  donne ; vide quand ce sont ceux de la maladie. LDB 20 l.27, l.200 */
export function tempsDeLaMaladieDite({ contraction, incubation, duration }: Extract<GameOp, { op: 'contractDisease' }>): string {
  if (contraction === false) return duration ? formatDiseaseTime(duration) : '';
  return [
    ...(incubation ? [incubation === 'instant' ? t('dz.incubationInstantanee') : t('dz.incubationDe', { n: formatDiseaseTime(incubation) })] : []),
    ...(duration ? [t('dz.dureeDe', { n: formatDiseaseTime(duration) })] : []),
  ].join(', ');
}

/** Ce contre quoi joue une atténuation, entre parenthèses ; vide sans portée. */
function porteeDeLAttenuation(contre: Extract<GameOp, { op: 'mitigateIncoming'; mode: 'degats' }>['contre'], cat: Catalogue): string {
  if (!contre) return '';
  const types = (ids: readonly string[]) => ids.map((id) => refLabel('damageTypes', { id }, undefined, cat)).join(', ');
  return t('codex.op.attenuationSubie.contre', { quoi: [
    ...(contre.types ? [types(contre.types)] : []),
    ...(contre.saufTypes ? [t('codex.op.attenuationSubie.sauf', { types: types(contre.saufTypes) })] : []),
    ...(contre.magique === undefined ? [] : [t(contre.magique ? 'codex.op.attenuationSubie.magiques' : 'codex.op.attenuationSubie.nonMagiques')]),
    ...(contre.provenance ? [t(`codex.op.attenuationSubie.${contre.provenance}`)] : []),
  ].join(' ; ') });
}

/** Rendu joueur des opérations. Chaque branche produit le texte de sa propre opération. */
export function humanizeOp(o: GameOp | OpAppliquee, cat: Catalogue = catalogueDuProcessus()): string {
  switch (o.op) {
    case 'wounds': if (o.projectile) {
      const pa = o.ignoreAP ? t('codex.fiche.ignorePa') : o.bypassArmour === undefined ? '' : t('codex.fiche.ignorePaDe', { pa: libelleDesPAIgnores(o.bypassArmour) });
      return t('codex.op.blessures.projectile', { n: humanizeFormula(o.amount, cat), pa, be: o.ignoreTB ? t('codex.fiche.ignoreBe') : '', lieu: o.localisation ? t('codex.op.blessures.aLaLocalisation', { loc: HIT_LOCATION_LABELS[o.localisation] }) : o.localisationAuHasard ? t('codex.op.blessures.localisationAuHasard') : '' });
    }
      return `${t('codex.op.blessures', { n: humanizeFormula(o.amount, cat), s: plural(o.amount, '', 's') })}${o.localisationAuHasard ? t('codex.op.blessures.localisationAuHasard') : o.apFrom === 'jambe' ? t('codex.op.blessures.uneJambe') : ''}${o.ignoreAP === false ? '' : t('codex.op.blessures.ignorerLesPA')}${o.bypassArmour === 'metal' ? t('codex.op.blessures.metal') : o.bypassArmour === 'nonMagic' ? t('codex.op.blessures.nonMagique') : ''}`;
    case 'heal': {
      const n = humanizeFormula(o.amount, cat);
      return (o.perdues ? t('codex.op.soin.exposition', { n, volet: t(`step.${o.perdues}`) }) : t('codex.op.soin', { n })) + (o.saufLeFeu ? t('codex.op.soin.horsFeu') : '');
    }
    case 'phenomene': return (o.pose
      ? t('codex.op.phenomene.pose', { phenomene: refLabel('arcanePhenomena', { id: o.pose.id }, undefined, cat) })
        + (o.pose.dr === undefined ? '' : t('codex.op.phenomene.dr', { dr: humanizeFormula(o.pose.dr, cat) }))
        + (o.pose.winds ? t('codex.op.phenomene.vents', { vents: listeEt(o.pose.winds.map((id) => refLabel('domains', { id }, undefined, cat))) }) : '')
      : o.fluxSansMaitre ? t('codex.op.phenomene.fluxSansMaitre')
      : t('codex.op.phenomene.neutralise', { phenomenes: listeEt((o.neutralise ?? []).map((id) => refLabel('arcanePhenomena', { id }, undefined, cat))) }))
      + (o.auLieu ? t('codex.op.phenomene.auLieu') : '') + pendant(o, cat);
    case 'guerisonComplete': return t(o.releve ? 'codex.op.guerisonComplete.releve' : 'codex.op.guerisonComplete') + auDebutDeLAventure(o);
    case 'healCaster': return t('codex.op.soinDuLanceur', { n: humanizeFormula(o.amount, cat) });
    case 'condition': {
      const perSL = o.valuePerSL ? ` (${humanizePerSL(o.valuePerSL)})` : '';
      const duree = pendant(o, cat);
      const fenetre = humanizeResolveWindow(o.resolveWindow, cat);
      const determination = fenetre ? ` — ${fenetre}` : '';
      return t('codex.op.condition', {
        fois: o.value != null && o.value !== 1 ? `${humanizeFormula(o.value, cat)} × ` : '',
        etat: stateItal(o.id.id, cat), perSL, duree, parRound: o.perRound ? t('codex.op.condition.parRound') : '', determination,
      }) + (o.uniqueParSource ? t('codex.op.condition.uniqueParSource') : '') + auDebutDeLAventure(o);
    }
    case 'removeCondition': return o.grapple ? t('codex.op.lachePrise') : o.desSymptomes ? t('codex.op.perd.desSymptomes', { symptomes: o.desSymptomes.map((id) => refLabel('symptoms', { id }, undefined, cat)).join(', ') }) : t('codex.op.perd', { quoi: `${o.id ? t('codex.op.etat', { etat: stateItal(o.id.id, cat) }) : t('codex.op.etatAuChoix') + (o.sauf ? t('codex.op.etatAuChoix.sauf', { etats: o.sauf.map((e) => stateItal(e, cat)).join(', ') }) : '')}${o.valuePerSL ? ` (${humanizePerSL(o.valuePerSL)})` : ''}` }) + (o.devient ? t('codex.op.perd.devient', { etat: stateItal(o.devient.id, cat) }) : '') + (o.verrouCompris ? t('codex.op.perd.verrouCompris') : '') + auDebutDeLAventure(o);
    case 'endPsych': return o.type ? t('codex.op.finDePsychologie', { nom: refLabel('psychologies', { id: o.type.id }, undefined, cat) }) : t('codex.op.finDePsychologie.instance');
    case 'beginPsych': return t('codex.op.debutDePsychologie', { psy: libelleDePsy(o.type.id, o.cible && cibleDeRef(o.cible), undefined, cat), indice: o.indice != null ? ` ${humanizeFormula(o.indice, cat)}` : '' }) + (o.source ? t('codex.op.debutDePsychologie.source', { source: libelleDeValeur(sourceDeLaPosePsy, o.source) }) : '');
    case 'charMod': return `${[t(estDebit(o.mod) ? 'codex.op.modificateur.subitEn' : 'codex.op.modificateur.gagneEn', { mod: formuleSignee(o.mod, cat), nom: CHAR_LABELS[o.characteristic] }), plancher(o), plafond(o)].filter(Boolean).join(', ')}${pendant(o, cat)}${o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : ''}`;
    case 'ap': {
      const { perte, n } = gainOuPerte(o.amount, cat);
      const pa = o.surLArmure ? t('codex.op.pa.surLArmure', { n }) : o.loc ? t(perte ? 'codex.op.pa.localisation.perd' : 'codex.op.pa.localisation', { n, loc: HIT_LOCATION_LABELS[o.loc] }) : t(perte ? 'codex.op.pa.perd' : 'codex.op.pa', { n });
      return pa + (o.attackType ? t('codex.op.pa.contre', { attaque: libelleDeValeur(genreDArmeSchema, o.attackType) }) : '')
        + (o.matiere ? t('codex.op.pa.matiere', { matiere: libelleDeValeur(matiereDObjetSchema, o.matiere) }) : '') + (o.nonCumules ? t('codex.op.pa.nonCumules') : '') + echeance(o, cat);
    }
    case 'corruption': {
      const { perte, n } = gainOuPerte(o.amount, cat);
      return t(perte ? 'codex.op.corruption.perd' : 'codex.op.corruption', { n, s: plural(n, '', 's') })
        + (o.natureDeLaMutation ? t('codex.op.corruption.nature', { nature: libelleDeValeur(mutationKindSchema, o.natureDeLaMutation) }) : '');
    }
    case 'retirerLIvresse': return t('codex.op.ivresse.retrait');
    case 'consacrerLeCorps': return o.ame ? t('codex.op.corps.ame') : o.domaine === undefined ? t(o.jours === undefined ? 'codex.op.corps.perdu' : 'codex.op.corps.perdu.jours', { n: o.jours ?? 0 }) : t('codex.op.corps.interdit', { domaine: refLabel('domains', o.domaine, undefined, cat) });
    case 'sinMod': return t(o.amount >= 0 ? 'codex.op.peche.gagne' : 'codex.op.peche.perd', { n: Math.abs(o.amount), s: plural(o.amount, '', 's') });
    case 'corruptionExposure': return o.easeSteps != null ? t('codex.op.abriDeLaCorruption', { n: o.easeSteps, s: pluriel(o.easeSteps) })
      : o.contenue ? t('codex.op.corruptionContenue', { diff: libelleDeDifficulte(garanti(o.difficulty, 'corruptionExposure', 'contenue'), coeurDeLaPartie(cat)) })
      : o.parade ? t('codex.op.paradeDeLaCorruption', {
        de: deElide(refLabel('skills', o.parade.skill, undefined, cat)), diff: libelleDeDifficulte(o.parade.difficulty, coeurDeLaPartie(cat)),
        align: o.parade.align ? t('codex.op.paradeDeLaCorruption.align', { puissance: libelleDeValeur(chaosAlignSchema, o.parade.align) }) : '',
        aggravee: o.parade.aggravee ? t('codex.op.paradeDeLaCorruption.aggravee') : '',
      })
      : (o.align ? t('codex.op.expositionALaCorruption.align', { puissance: libelleDeValeur(chaosAlignSchema, o.align) }) : t('codex.op.expositionALaCorruption')) + (o.surEchec === undefined ? '' : t('codex.op.expositionALaCorruption.surEchec', { n: o.surEchec, s: pluriel(o.surEchec) })) + (o.mutation ? t('codex.op.expositionALaCorruption.mutation', { nom: refLabel('mutations', o.mutation, undefined, cat) }) : '');
    case 'gainResource': return `${t(o.amount >= 0 ? 'codex.op.gainDeRessource.gagne' : 'codex.op.gainDeRessource.perd', { n: Math.abs(o.amount), s: plural(o.amount, '', 's'), res: libelleDeValeur(reserveVarieeSchema, o.resource) })}${o.temporary ? t('codex.op.gainDeRessource.temporaire') : o.jusquAuDebutDuProchainTour ? t('codex.op.gainDeRessource.auProchainTour') : o.finDeRencontre ? t('codex.op.gainDeRessource.finDeRencontre') : ''}` + auDebutDeLAventure(o);
    case 'gainAdvantage': return libelleDElan('gain', { n: humanizeFormula(o.amount, cat), s: plural(o.amount, '', 's') }, cat) + (o.tantQuAuPoste ? t('codex.op.gainAuPoste') : '');
    case 'gainFocus': return t('codex.op.gainFocus', { n: humanizeFormula(o.amount, cat) });
    case 'topUpAdvantage': return libelleDElan('aLaHauteur', { n: o.amount === INDICE_TEMPLATE ? t('codex.f.indice') : humanizeFormula(o.amount, cat) }, cat);
    case 'castPenalty': return effetDeContrecoup(o, cat) + (o.sort ? t(o.sort === 'ouvert' ? 'codex.op.malusDIncantation.ouvert' : 'codex.op.malusDIncantation.dissipe') : '') + (o.sorts ? t('codex.op.malusDIncantation.sorts', { noms: o.sorts.map((s) => refLabel('spells', { id: s }, undefined, cat)).join(', ') }) : '') + (o.domaine ? t('codex.op.malusDIncantation.domaine', { domaine: refLabel('domains', { id: o.domaine.id }, undefined, cat) }) : '') + (o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : '');
    case 'money': {
      const debit = estDebit(o.montant.brass);
      const montant = debit ? sansSigne(o.montant.brass) : o.montant.brass;
      const { valeur, note } = montantEnMonnaie(montant, cat);
      if (o.groupe) return `${t(debit ? 'codex.op.argent.groupe.perd' : 'codex.op.argent.groupe.gagne', { valeur })}${note}`;
      return `${t(debit ? 'codex.op.argent.perd' : 'codex.op.argent.gagne', { valeur })}${note}${o.dicePerSL ? t('codex.op.argent.parDR', { n: o.dicePerSL.amount, s: pluriel(o.dicePerSL.amount), dr: o.dicePerSL.every }) : ''}${o.jusquAuTerme ? t('codex.op.jusquAuTerme') : ''}${auDebutDeLAventure(o)}`;
    }
    case 'statusMod': {
      const duree = o.durationDays == null && o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : pendant(o, cat);
      if (o.aComposer) return t('codex.op.statut.auChoix', { n: [o.amount !== 0 && humanizeFormula(o.amount, cat), o.perSL && humanizePerSL(o.perSL)].filter(Boolean).join(', '), duree });
      const points = typeof o.amount === 'number' && o.amount < 0 ? t('codex.op.statut.perd', { n: -o.amount, duree }) : t('codex.op.statut.gagne', { n: formuleSignee(o.amount, cat), duree });
      const plancher = o.plancher && t('codex.op.statut.plancher', { statut: libelleDuStatut(o.plancher), duree });
      const fait = !plancher ? points : o.amount === 0 ? plancher : `${points}, ${plancher}`;
      return fait + (o.groupes ? t('codex.op.statut.devant', { groupes: groupesLabel(o.groupes, cat) }) : '');
    }
    case 'grantReverseToken': {
      const quoi = o.movementOnly ? t('op.sensDeTest.deplacement') : o.activite ? t('op.sensDeTest.activite', { activite: refLabel('activities', o.activite, undefined, cat) })
        : sujetInverse(o, cat) ?? t(o.contexte ? 'codex.op.jetonDInversion.tout' : 'codex.op.jetonDInversion.cible');
      const sort = o.sort ? t('codex.op.jetonDInversion.sort', { sort: refLabel('spells', o.sort, undefined, cat) }) : o.deLaBenediction ? t('codex.op.jetonDInversion.benediction') : '';
      const contexte = `${o.contexte ? ` ${libelleDeValeur(contexteDeTestSchema, o.contexte)}` : ''}${sort}${contreLaCible(o)}`;
      if (o.sens) {
        return t(o.sens === 'avantage' ? 'codex.op.avantageDeTest' : 'codex.op.desavantageDeTest', {
          quoi, contexte, fois: t(o.illimite ? 'op.inversionIllimitee' : 'op.inversionUneFois'),
          periode: o.jusquALaFinDuTourDuPorteur ? t('op.periode.tourPorteur') : o.durationRounds != null ? pendant(o, cat).trim()
            : t(o.entreDeuxAventures ? 'op.periode.intermede' : 'op.periode.aventure'),
        });
      }
      const prix = o.coutEnChance === undefined ? '' : t('codex.op.jetonDInversion.chance', { n: o.coutEnChance, s: pluriel(o.coutEnChance) });
      if (o.durationHours !== undefined || o.durationRounds !== undefined) return t(o.illimite ? 'codex.op.jetonDInversion.pendant.illimite' : 'codex.op.jetonDInversion.pendant', { quoi, contexte, duree: pendant(o, cat) }) + prix;
      if (o.comptePour !== undefined) return t('codex.op.deCompte', { de: String(o.comptePour).padStart(2, '0'), quoi, contexte }) + pendant(o, cat);
      return t(o.illimite ? 'codex.op.jetonDInversion.illimite' : 'codex.op.jetonDInversion', { quoi, contexte }) + prix + (o.cessible ? t('codex.op.jetonDInversion.cessible') : '');
    }
    case 'grantTrait': return t(o.sAjoute ? 'codex.op.octroiDeTrait.plus' : 'codex.op.octroiDeTrait', { trait: traitOctroyeLisible(o, humanizeFormula, cat), duree: o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : pendant(o, cat) }) + (o.remplace ? t('codex.op.octroiDeTrait.remplacer') : '');
    case 'indiceMod': return t('codex.op.modificateurDeTrait', { trait: refLabel('traits', o.trait, undefined, cat), n: formuleSignee(o.amount, cat), max: (o.max === undefined ? '' : t('codex.op.modificateurDeTrait.max', { max: o.max })) + (o.min === undefined ? '' : t('codex.op.modificateurDeTrait.min', { min: o.min })), duree: pendant(o, cat) });
    case 'removeTrait': return t('codex.op.retraitDeTrait', { trait: traitLisible(o.trait, undefined, cat) });
    case 'lierLaBete': return t('codex.op.lierLaBete', { trait: traitLisible(o.trait, undefined, cat) });
    case 'naitreLeFamilier': return o.creation ? t('codex.op.naitreLeFamilier.creature', {
      creature: refLabel('creatures', o.creation.creature, undefined, cat), domaine: refLabel('domains', o.creation.domaine, undefined, cat),
      traits: o.creation.traits.map((x) => ` ; ${traitLisible(x, undefined, cat)}`).join(''),
    }) : t('codex.op.naitreLeFamilier');
    case 'desapprendreLeTrait': return t('codex.op.desapprendreLeTrait', { trait: traitLisible(o.trait, undefined, cat) });
    case 'grantPsychTrait': return `${o.auChoix ? t('codex.op.octroiDeTraitPsychologique.auChoix', { noms: traitsPsyAuChoix(o, undefined, cat).map(({ octroi }) => libelleDuTraitOctroye(octroi, cat)).join(', '), duree: pendant(o, cat) }) : t('codex.op.octroiDeTraitPsychologique', { nom: libelleDuTraitOctroye(o, cat), duree: pendant(o, cat) })}${o.remplacant ? t('codex.op.octroiDeTraitPsychologique.remplacant', { nom: refLabel('psychologies', o.remplacant, undefined, cat) }) : ''}${o.resistanceSiAmis ? t('codex.op.octroiDeTraitPsychologique.amis') : ''}`;
    case 'removePsychTrait': return t('codex.op.perd', { quoi: o.psychType ? t('codex.op.psychologie', { nom: refLabel('psychologies', { id: o.psychType.id }, undefined, cat) }) : t('codex.op.psychologieAuChoix') });
    case 'grantTalent': return (o.enPlus || o.perSL ? t('codex.op.octroiDeTalent.enPlus', { n: [...(o.enPlus ? [humanizeFormula(o.enPlus, cat)] : []), ...(o.perSL ? [quantiteParDRDite(o.perSL, cat)] : [])].join(', '), nom: refLabel('talents', o.talent, undefined, cat) }) : t(o.sAjoute ? 'codex.op.octroiDeTalent.plus' : 'codex.op.octroiDeTalent', { nom: refLabel('talents', o.talent, undefined, cat), duree: o.jusquALaFinDuTourDuPorteur ? ` ${t('op.periode.tourPorteur')}` : '' })) + pendant(o, cat) + (o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : '');
    case 'deitySkillMod': return t(o.pick === 'all' ? 'codex.op.competenceDeDivinite.toutes' : 'codex.op.competenceDeDivinite.une', { mod: o.unite === 'dr' ? montantAffiche({ dr: o.mod }) : avecSigne(o.mod), duree: pendant(o, cat) });
    case 'suppressTalents': return o.talents === 'tous' ? t('codex.op.suppressionDeTalents.tous', { duree: pendant(o, cat) }) : 'talentDuSort' in o ? t('codex.op.suppressionDeTalents.duSort', { duree: pendant(o, cat) }) : t('codex.op.suppressionDeTalents', { noms: o.talents.map((x) => refLabel('talents', x, undefined, cat)).join(', '), duree: o.sansEcheance ? t('codex.sansEcheance') : pendant(o, cat) });
    case 'regainDeFortune': return t(`codex.op.regainDeFortune.${o.jusqua}`, { n: o.plafond });
    case 'fortuneCorruptrice': return t('codex.op.fortuneCorruptrice');
    case 'oublierLeSort': return (o.sort ? t('codex.op.oublierLeSort.nomme', { sort: refLabel('spells', o.sort, undefined, cat) }) : t(o.auHasard ? 'codex.op.oublierLeSort.auHasard' : 'codex.op.oublierLeSort')) + (o.ecrits ? t('codex.op.oublierLeSort.ecrits') : '') + pendant(o, cat);
    case 'deityBan': return t('codex.op.interditDivin', { duree: pendant(o, cat) });
    case 'prayerForAction': return t('codex.op.priereContreAction', { duree: pendant(o, cat) });
    case 'frappeEnDernier': return t('codex.op.frappeEnDernier', { etat: stateItal(o.tantQue.id, cat), dr: avecSigne(o.drAdverse) });
    case 'forbidFlee': return t('codex.op.interditDeFuir');
    case 'grantCareerSkill': return t('codex.op.octroiDeCompetenceDeCarriere', { nom: refLabel('skills', o.skill, undefined, cat) });
    case 'ouvrirDesTalents': return t('codex.op.ouvertureDeTalents', { noms: o.talents.map((x) => refLabel('talents', x, undefined, cat)).join(', '), premier: o.pxParConnu * o.inclus, suivant: o.pxParConnu });
    case 'grantCareerTalent': return t('codex.op.octroiDeTalentDeCarriere', { nom: refLabel('talents', o.talent, undefined, cat) });
    case 'augmentWeapon': {
      // LDB 42 l.145 ; LDB 43 l.252, l.281
      const pieces = [
        ...(o.addQualities ?? []).map((id) => qualityRefLabel({ id }, cat)),
        ...(o.damage != null ? [t('codex.op.armeAugmentee.degatsDeLArme', { n: humanizeFormula(o.damage, cat) })] : []),
        ...(o.auChoix ? [t('codex.op.armeAugmentee.auChoix', { noms: o.auChoix.map((id) => qualityRefLabel({ id }, cat)).join(', ') })] : []),
        ...(o.magie ? [libelleDeValeur(magieDeLArmeSchema, o.magie)] : []),
        ...(o.matiere ? [t('codex.fiche.objetVise.matiere', { matiere: libelleDeValeur(matiereViseeSchema, o.matiere) })] : []),
        ...(o.damageBonus != null ? [t('codex.op.armeAugmentee.degats', { n: humanizeFormula(o.damageBonus, cat) })] : []),
        ...(o.severiteDesCritiques != null ? [t('codex.op.armeAugmentee.severite', { n: humanizeFormula(o.severiteDesCritiques, cat) })] : []),
        ...(o.onHitEffects?.length ? [t('codex.op.armeAugmentee.aLaTouche')] : []),
        ...retraitsDits(o, cat),
        ...(o.suppressEnchants ? [t('op.frag.enchantementsSuspendus')] : []),
        ...(o.fragile ? [t('op.frag.fragile')] : []),
        ...(o.passive?.length ? [t('op.frag.passifDArme')] : []),
      ];
      return `${t('codex.op.armeAugmentee', { arme: o.arme ? t('codex.op.armeAugmentee.visee', { nom: refLabel('trappings', o.arme, undefined, cat) }) : '', pieces: pieces.length ? ` (${pieces.join(', ')})` : '' })}${echeance(o, cat)}`;
    }
    case 'cureDisease': return t('codex.op.guerisonDeMaladie', { n: o.count ?? 1, s: plural(o.count ?? 1, '', 's'), parDR: o.countPerSL ? ` (${humanizePerSL(o.countPerSL)})` : '' }) + (o.saufMagiques ? t('codex.op.guerisonDeMaladie.saufMagiques') : '');
    case 'reduceDiseaseDays': return t('codex.op.maladieAbregee', { maladie: o.disease ? refLabel('maladies', { id: o.disease.id }, undefined, cat) : t('codex.op.uneMaladie'), n: o.dice ? `${o.dice.n}d${o.dice.sides}` : (o.days ?? 1), s: plural(o.dice ?? o.days ?? 1, '', 's') });
    case 'preventInfection': return t('codex.op.preventionDInfection');
    case 'convalescenceAbregee': return t('codex.op.convalescenceAbregee', { lesion: o.lesions.map((l) => libelleDeValeur(lesionEnConvalescenceSchema, l)).join(t('codex.ou')), n: o.jours });
    case 'guerisonDuJour': return [
      ...(o.difficulte ? [t('codex.op.guerisonDuJour.difficulte', { difficulte: libelleDeDifficulte(o.difficulte, coeurDeLaPartie(cat)) })] : []),
      ...(o.repos ? [t('codex.op.guerisonDuJour.repos')] : []),
    ].join(', ');
    case 'aideMedicale': return t('codex.op.aideMedicale');
    case 'nourrir': return t(o.enCas ? 'codex.op.enCas' : 'codex.op.repas');
    case 'exposeDisease': return t('codex.op.expositionAUneMaladie', { nom: refLabel('maladies', { id: o.disease.id }, undefined, cat) });
    case 'contractDisease': {
      if (o.parLAuteur) return t('codex.op.maladieContractee.parLAuteur');
      const nom = o.disease && refLabel('maladies', { id: o.disease.id }, undefined, cat);
      const dit = tempsDeLaMaladieDite(o);
      if (o.contraction !== false && nom) return t('codex.op.maladieContractee', { nom, temps: dit ? ` (${dit})` : '' });
      const temps = dit ? t('dz.deTemps', { n: dit }) : '';
      return nom ? t('codex.op.maladieProlonge', { nom, temps }) : t('codex.op.duSymptomeProlonge', { temps });
    }
    case 'kill': return o.survie
      ? t('codex.op.mort.survie', { carac: CHAR_LABELS[o.survie.caracteristique], valeur: o.survie.valeur, blessures: o.survie.blessures })
      : t('codex.op.mort');
    case 'ranimer': return t('codex.op.ranimer', { minutes: o.depuis.minutes, n: humanizeFormula(o.blessures, cat) });
    case 'blessureCritique': {
      if (o.entree) return t('codex.op.blessureCritique.nommee', { blessure: libelleDeValeur(blessureNommeeSchema, o.entree) });
      const blessure = t(`codex.op.blessureCritique.${o.lieu}`) + (o.sansFracture ? t('codex.op.blessureCritique.sansFracture') : '') + (o.illusoire ? t('codex.op.blessureCritique.illusoire') : '');
      if (o.severite === undefined) return blessure;
      return t('codex.op.blessureCritique.severite', { blessure, severite: typeof o.severite === 'number' ? avecSigne(o.severite) : t('codex.op.blessureCritique.prixDeLObjet') });
    }
    case 'cureCriticalWound': return o.sequelle ? t('codex.op.guerisonDeSequelle', { sequelle: refLabel('traumas', o.sequelle, undefined, cat) }) : t('codex.op.guerisonDeCritique', { n: o.count ?? 1, s: plural(o.count ?? 1, '', 's') }) + (o.regeneration ? t('codex.op.guerisonDeCritique.horsFeu') : '');
    case 'fracturer': return t('codex.op.fracture', { gravite: t(`codex.op.fracture.${o.gravite}`) });
    case 'ouvrageEnCours': return o.rouvre ? t('codex.op.ouvrageEnCours.rouvre') : t('codex.op.ouvrageEnCours', {
      sur: t(`codex.op.ouvrageEnCours.${o.sur ?? 'ordinaire'}`),
      effets: [
        ...(o.qualites ? [t('codex.op.ouvrageEnCours.qualites', { qualites: o.qualites.map((id) => refLabel('qualities', { id }, undefined, cat)).join(', ') })] : []),
        ...(o.drDivise ? [t('codex.op.ouvrageEnCours.drDivise', { n: o.drDivise })] : []),
        ...(o.enc ? [t('codex.op.ouvrageEnCours.enc', { n: avecSigne(o.enc) })] : []),
        ...(o.sansAleas ? [t('codex.op.ouvrageEnCours.sansAleas')] : []),
      ].join(', '),
    }) + (o.categories ? t('codex.op.ouvrageEnCours.categories', { categories: o.categories.map((c) => libelleDeValeur(trappingCategorieSchema, c).toLowerCase()).join(', ') }) : '');
    case 'abregerLaFracture': return t('codex.op.fractureAbregee', { n: `${o.dice.n}d${o.dice.sides}`, parDR: o.dicePerSL ? ` (${humanizePerSL(o.dicePerSL)})` : '' });
    case 'dissiper': return t(o.essai ? 'codex.op.dissiper.essai' : 'codex.op.dissiper', {
      quoi: listeEt([...(o.sorts ? [t(`codex.op.dissiper.${o.sorts}`) + (o.domaines || o.chaos ? t('codex.op.dissiper.domaines', { noms: [...(o.domaines ?? []).map((id) => refLabel('domains', { id }, undefined, cat)), ...(o.chaos ? [t('codex.op.dissiper.chaos')] : [])].join(', ') }) : '')] : []), ...(o.prieres ? [t('codex.op.dissiper.prieres')] : [])]),
    });
    case 'poserLaSequelle': return t('codex.op.sequelle', { sequelle: refLabel('traumas', o.trauma, undefined, cat) });
    case 'amputer': {
      // LDB 18 l.75, l.180
      return t('codex.op.amputer', {
        quantite: o.unites != null ? `${humanizeFormula(o.unites, cat)} ` : '',
        sequelles: o.sequels.map((id) => refLabel('traumas', { id }, undefined, cat)).join(t('codex.et')),
        echelle: o.unitesPerSL ? t('codex.op.amputer.parDR') : '',
      }) + (o.durationDays !== undefined ? t('codex.op.amputer.jours', { n: humanizeFormula(o.durationDays, cat) }) : o.passagere ? t('codex.op.temporaire') : '');
    }
    case 'reduceToZero': return t('codex.op.reductionAZero') + (o.sol ? t('codex.op.reductionAZero.sol', { nom: refLabel('terrains', o.sol, undefined, cat) }) : '');
    case 'banish': return t('codex.op.bannissement');
    case 'ignoreStatePenalties': if (o.pensees) return t('codex.op.ignorerLesMalusDEtat.pensees');
      if (o.jauges) return t('codex.op.ignorerLesMalusDEtat.jauges', { noms: o.jauges.map((id) => refLabel('jauges', { id }, undefined, cat)).join(', ') });
      if (o.etats && (o.skills || o.contexte)) return t('codex.op.ignorerLesMalusDEtat.tests', { noms: o.etats.map((id) => refLabel('etats', { id }, undefined, cat)).join(', '), tests: o.contexte ? libelleDeValeur(contexteDeTestSchema, o.contexte) : t('codex.op.ignorerLesMalusDEtat.competences', { noms: (o.skills ?? []).map((id) => refLabel('skills', { id }, undefined, cat)).join(', ') }) });
      if (o.etats) return t(o.enCombat ? 'codex.op.ignorerLesMalusDEtat.etat.enCombat' : o.saufMagiques ? 'codex.op.ignorerLesMalusDEtat.etat.saufMagiques' : 'codex.op.ignorerLesMalusDEtat.etat', { noms: o.etats.map((id) => refLabel('etats', { id }, undefined, cat)).join(', ') });
      if (o.toutEffet) return t('codex.op.ignorerLesMalusDEtat.toutEffet');
      return o.count ? (o.count === 1 ? t('codex.op.ignorerLesMalusDEtat.pire') : t('codex.op.ignorerLesMalusDEtat.pires', { n: o.count })) : t('codex.op.ignorerLesMalusDEtat');
    case 'freeReroll': return o.tables ? t('codex.op.relanceGratuite.tables', { noms: o.tables.map((id) => refLabel('tables', { id }, undefined, cat)).join(', ') }) : o.contreLui ? t('codex.op.relanceGratuite.contreLui') : (o.competences
      ? t(o.surEchecSeulement ? 'codex.op.relanceGratuite.surEchec.competence' : 'codex.op.relanceGratuite.competence', { noms: o.competences.map((id) => refLabel('skills', { id }, undefined, cat)).join(', ') })
      : t(o.surEchecSeulement ? 'codex.op.relanceGratuite.surEchec' : 'codex.op.relanceGratuite'))
      + (o.domaines ? t('codex.op.relanceGratuite.domaines', { domaines: listeEt(o.domaines.map((id) => refLabel('domains', { id }, undefined, cat))) }) : '')
      + (o.max === undefined ? '' : t('codex.op.relanceGratuite.max', { max: deFormule(o.max, cat) }))
      + (o.aPorteeDeBras ? t('codex.op.relanceGratuite.aPorteeDeBras') : '')
      + (o.psychologies ? t('codex.op.relanceGratuite.contre', { psychologies: o.psychologies.map((id) => refLabel('psychologies', { id }, undefined, cat)).join(', ') }) : '')
      + (o.enVoyage ? t('codex.op.relanceGratuite.enVoyage') : '') + (o.nombre === undefined ? '' : t('codex.op.relanceGratuite.nombre', { n: humanizeFormula(o.nombre, cat) }))
      + (o.attaque ? t('codex.op.relanceGratuite.attaque') : '') + (o.cadence ? t(o.cadence === 'round' ? 'codex.op.relanceGratuite.round' : 'codex.op.relanceGratuite.illimite') : '')
      + (o.cout ? t('codex.op.relanceGratuite.cout', { flow: humanizeFlow(o.cout, [], cat) }) : '')
      + (o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : '');
    case 'critTwice': return t(o.auProchain ? 'codex.op.critiqueDouble.auProchain' : 'codex.op.critiqueDouble');
    case 'damageArmour': return o.loc === 'toutes' ? t('codex.op.armureEndommagee.partout') : o.bypass ? t('codex.op.armureEndommagee.brise', { armure: libelleDeValeur(armourBypassCategorieSchema, o.bypass) })
      : o.auHasard !== undefined ? t('codex.op.armureEndommagee.auHasard', { pa: humanizeFormula(o.auHasard, cat) })
      : o.objet
      ? t(o.entiere ? 'codex.op.armureEndommagee.objetEntier' : 'codex.op.armureEndommagee.objet', { objet: refLabel('trappings', o.objet, undefined, cat) }) + (o.epargne ? t('codex.op.armureEndommagee.epargne', { effet: libelleDeValeur(effetDurableSchema, o.epargne) }) : '') : o.material ? t('codex.op.armureEndommagee')
      : t(o.loc ? 'codex.op.armureEndommagee.localisation' : 'codex.op.armureEndommagee.touche', { loc: o.loc ? HIT_LOCATION_LABELS[o.loc] : '' });
    case 'echecDExposition': return o.retire ? t('codex.op.echecDExposition.retire', { volet: t(`step.${o.volet}`) }) : t(o.volet === 'froid' ? 'codex.op.echecDExposition.froid' : 'codex.op.echecDExposition.chaleur');
    case 'damageWornGear': return t('codex.op.equipementEndommage');
    case 'suppressPsych': return t('codex.op.suppressionDePsychologie');
    // LDB 43 l.145
    case 'castWard': return o.sorts
      ? t('codex.op.protectionContreLesSorts.nommes', { mod: avecSigne(o.mod), sorts: listeEt(o.sorts.map((id) => refLabel('spells', { id }, undefined, cat))) })
      : t('codex.op.protectionContreLesSorts', { mod: avecSigne(o.mod), rayon: deFormule(o.radius, cat), parDR: metresParDR(o.perSL, cat) });
    case 'suffocate': return t('codex.op.asphyxie') + pendant(o, cat);
    case 'arrowWard': return o.saufGroupes ? t('codex.op.protectionContreLesTirs', { noms: o.saufGroupes.map((id) => refLabel('weaponGroups', { id }, undefined, cat)).join(', ') }) : t('codex.op.protectionContreLesFleches');
    case 'domeWard': return t('codex.op.domeProtecteur', { trait: formatWardSave({ ...D10_AU_MOINS, source: { kind: 'trait', id: o.trait.id }, indice: o.trait.value === undefined ? '?' : humanizeFormula(o.trait.value, cat) }, cat) });
    case 'attackWardFM': {
      const difficulte = libelleDeDifficulte(o.difficulty, coeurDeLaPartie(cat));
      const test = o.skill ? refLabel('skills', o.skill, undefined, cat) : CHAR_LABELS['force-mentale'];
      return o.trait ? t('codex.op.protectionParFM.trait', { test, difficulte, trait: refLabel('traits', o.trait, undefined, cat) }) : t('codex.op.protectionParFM', { test, difficulte });
    }
    case 'actionSupplementaire':
      if (o.immediate) return t(o.avantDeMourir ? 'codex.op.actionSupplementaire.avantDeMourir' : 'codex.op.actionSupplementaire.immediate');
      if (o.metres !== undefined) return t(o.round === undefined ? 'codex.op.actionSupplementaire.mouvementAuProchainTour' : 'codex.op.actionSupplementaire.mouvement', { metres: o.metres, n: o.round ?? 0 });
      return o.round === undefined ? t('codex.op.actionSupplementaire.auProchainTour') : t('codex.op.actionSupplementaire', { n: o.round });
    case 'paliersDeCharge': return o.mod === undefined ? t('codex.op.paliersDeCharge.aucun') : t('codex.op.paliersDeCharge', { n: o.mod, s: plural(o.mod, '', 's') });
    case 'multiplieLesBlessures': return t('codex.op.multiplieLesBlessures', { n: o.facteur, plus: o.plus ? t('codex.op.multiplieLesBlessures.plus', { n: o.plus }) : '', envers: enversLisible(o.envers, cat) });
    case 'confereDesQualites': return t('codex.op.armeGagneQualite', { qualites: o.qualites.map((q) => qualityRefLabel(q, cat)).join(', '), arme: t(`codex.op.armeGagneQualite.${o.genre ?? 'arme'}`), envers: enversLisible(o.envers, cat) })
      + (o.armureSiDeja === undefined ? '' : t('codex.op.armeGagneQualite.deja', { armure: t('codex.op.perceArmure.pa', { n: o.armureSiDeja.nonMetal }) }));
    case 'plafondDActivites': return t('codex.op.plafondDActivites', { n: o.n, s: pluriel(o.n) });
    case 'remiseEnPx': return t('codex.op.remiseEnPx', {
      pct: o.pct, achats: listeEt([...(o.sorts ? [t('codex.op.remiseEnPx.sorts')] : []), ...(o.talents ?? []).map((id) => refLabel('talents', { id }, undefined, cat))]),
    });
    case 'avantageCompte': return o.attaque ? t('codex.op.avantageCompte.attaque', { n: o.amount, portee: t(`codex.op.avantageCompte.attaque.${o.attaque === 'all' ? 'tout' : o.attaque}`) }) + (o.auProchainTour ? t('codex.op.avantageCompte.auProchainTour') : '') : `${t('codex.op.avantageCompte', { n: o.amount })}${o.envers ? ',' : ''}${enversLisible(o.envers, cat)}`;
    case 'martyr': return t('codex.op.martyr', { ajout: humanizeFormula(o.ajoutAuBE, cat) });
    case 'noBreath': return t('codex.op.sansSouffle');
    case 'noHunger': return t('codex.op.sansFaim');
    case 'subsisterAvecPeu': return t('codex.op.moitieDesRations');
    case 'nourriParLeFourrage': return t('codex.op.nourriParLeFourrage');
    case 'assistance': return t('codex.op.assistance', { tests: o.tests.map((x) => refLabel('skills', x.skill, undefined, cat)).join(', '), bonus: o.bonus === undefined ? '' : t('codex.op.assistance.bonus', { mod: avecSigne(o.bonus) }) });
    case 'competenceALaPlace': return t(o.contreLePorteur ? 'codex.op.competenceALaPlace.contreLePorteur' : 'codex.op.competenceALaPlace', {
      competence: o.skill ? refLabel('skills', o.skill, undefined, cat) : CHAR_LABELS[garanti(o.characteristic, o.op, 'Caractéristique imposée')],
      tests: listeEt(o.tests.map((x) => (x.skill ? refLabel('skills', x.skill, undefined, cat) : x.characteristic ? CHAR_LABELS[x.characteristic] : '') + (x.psych ? t('codex.op.competenceALaPlace.trait', { trait: refLabel('psychologies', x.psych, undefined, cat) }) : '') + (x.etat ? t('codex.op.competenceALaPlace.etat', { etat: refLabel('etats', x.etat, undefined, cat) }) : ''))),
    });
    case 'nourrirLesSiens': return t(o.enRoute ? 'codex.op.nourrirLesSiens.enRoute' : 'codex.op.nourrirLesSiens', {
      autres: autresPersonnes(o.autres, cat),
      milieux: ouLesLibelles('milieux', o.milieux, cat),
      outils: ouLesLibelles('trappings', o.outils, cat),
    });
    case 'ignoreAnimosity': return o.psychologies
      ? t('codex.op.ignorerLaPsychologie', { psychologies: o.psychologies.map((id) => refLabel('psychologies', { id }, undefined, cat)).join(', ') })
      : t('codex.op.ignorerLAnimosite');
    case 'testMod': {
      const perte = estDebit(o.amount);
      if (o.duBras) return t('codex.op.modificateurDeTest.bras', { mod: formuleSignee(o.amount, cat) });
      if (o.unite === 'cran') {
        const { n } = gainOuPerte(o.amount, cat);
        const noms = o.skills?.map((s) => refLabel('skills', s, undefined, cat)).join(t('codex.ou'));
        return t(perte ? 'codex.op.modificateurDeTest.crans.subit' : 'codex.op.modificateurDeTest.crans.gagne', { n, s: plural(o.amount, '', 's'), tests: noms ? t('codex.op.modificateurDeTest.crans.tests', { noms }) : '' })
          + (o.jusqua ? t('codex.op.modificateurDeTest.crans.jusqua', { difficulte: libelleDeValeur(difficultySchema, o.jusqua) }) : '');
      }
      const main = o.weaponHand ? t(`codex.op.modificateurDeTest.main.${o.weaponHand}`) : '';
      const mod = o.unite === 'desavantage' ? montantAffiche({ sens: o.unite }) : o.unite === 'dr' ? t('difficulty.montantDR', { mod: formuleSignee(o.amount, cat) }) : formuleSignee(o.amount, cat);
      const phrase = o.characteristic
        ? t(perte ? 'codex.op.modificateurDeTest.car.subit' : 'codex.op.modificateurDeTest.car.gagne', { mod, car: deElide(CHAR_LABELS[o.characteristic]), main })
        : t(perte ? 'codex.op.modificateurDeTest.subit' : 'codex.op.modificateurDeTest.gagne', { mod, main });
      const deLaCompetence = (r: NonNullable<typeof o.skills>[number]) => deElide(designeLArgument(r) ? t('codex.op.modificateurDeTest.competenceChoisie') : refLabel('skills', r, undefined, cat));
      const vises = [
        ...(o.skills ? [` ${o.skills.map(deLaCompetence).join(t('codex.ou'))}`] : []),
        ...(o.movementOnly ? [t('codex.op.modificateurDeTest.mouvement')] : []),
        ...(o.attaque ? [t('codex.op.modificateurDeTest.attaque', { portee: libelleDeValeur(porteeDAssautSchema, o.attaque) })] : []),
        ...(o.sense ? [t('codex.op.modificateurDeTest.perception', { sens: libelleDeValeur(senseSchema, o.sense) })] : []),
        ...(o.diseases ? [t('codex.op.modificateurDeTest.contre', { traits: o.diseases.map((id) => refLabel('maladies', { id }, undefined, cat)).join(t('codex.ou')) })] : []),
        ...(o.exceptSkills ? [t('codex.op.modificateurDeTest.hors', { competences: o.exceptSkills.map(deLaCompetence).join(t('codex.ou')) })] : []),
      ].join('');
      const terrain = !o.terrain ? '' : 'id' in o.terrain ? t('codex.op.modificateurDeTest.terrain', { terrain: refLabel('terrainsDElection', o.terrain, undefined, cat) }) : t('codex.op.modificateurDeTest.terrainDuTrait');
      const contre = [...(o.psych ?? []).map((id) => refLabel('psychologies', { id }, undefined, cat)), ...(o.groupes ?? []).map((id) => refLabel('groups', { id }, undefined, cat)), ...(o.groupesAdverses ? [t('codex.op.modificateurDeTest.adversaires')] : [])];
      const domaines = o.domains ? t('codex.op.modificateurDeTest.domaine', { noms: o.domains.map((id) => (designeLArgument({ id }) ? t('codex.op.modificateurDeTest.domaineChoisi') : refLabel('domains', { id }, undefined, cat))).join(t('codex.ou')) }) : '';
      const contexte = o.saufContexte ? t('codex.op.modificateurDeTest.exclusion', { contexte: libelleDeValeur(contexteDeTestSchema, o.saufContexte) })
        : o.contexte && !o.psych ? ` ${libelleDeValeur(contexteDeTestSchema, o.contexte)}${domaines}${o.siVise ? t('codex.op.modificateurDeTest.siVise') : ''}` : '';
      return `${phrase}${vises}${contexte}${terrain}${contre.length ? t('codex.op.modificateurDeTest.contre', { traits: contre.join(t('codex.ou')) }) : ''}${o.menace ? t('codex.op.modificateurDeTest.menace', { menace: specLabel('talents', 'resistance', o.menace, cat) }) : ''}${o.quand ? t('codex.op.modificateurDeTest.condition', { condition: humanizeCondition(o.quand, [], false, cat) }) : ''}${o.perSL ? ` (${humanizePerSL(o.perSL)})` : ''}${o.surReussite ? t('codex.op.surReussite') : ''}${usageDit(o)}${echeance(o, cat)}${o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : ''}`;
    }
    case 'weatherWard': return t(o.volet ? `codex.op.protectionContreLaMeteo.${o.volet}` : 'codex.op.protectionContreLaMeteo');
    case 'aLAutreEnSelle': return t(`codex.op.aLAutreEnSelle.${o.qui}`, { effet: humanizeFlow(o.flow, [], cat) });
    case 'assiseFerme': return t('codex.op.assiseFerme');
    case 'deathWard': return t('codex.op.mortSuspendue');
    case 'disponibiliteAuTroc': return t(o.crans < 0 ? 'codex.op.disponibiliteAuTroc.acquis' : 'codex.op.disponibiliteAuTroc.cede');
    case 'reportDesBlessures': return t('codex.op.reportDesBlessures');
    case 'critiqueFatal': return t('codex.op.critiqueFatal');
    case 'soulever': return t('codex.op.soulever', { m: o.metres })
      + (o.max === undefined ? '' : t('codex.op.soulever.max', { m: o.max }))
      + (o.attireA === undefined ? '' : t('codex.op.soulever.lanceur', { m: o.attireA }))
      + (o.tantQueEtat ? t('codex.op.soulever.etat', { etat: refLabel('etats', o.tantQueEtat, undefined, cat) }) : '');
    case 'sansDefense': return t('codex.op.sans.defense');
    case 'conditionWard': return t('codex.op.protectionContreLEtat', { etats: etatsNommes(o.etats, cat) });
    case 'localisationAbsente': return t('codex.op.localisationAbsente', { lieux: o.localisations.map((l) => locationLabel(l)).join(', ') });
    case 'payerEnObjets': return t('codex.op.depenseDObjet', { n: o.count, objet: refLabel('trappings', o.objet, undefined, cat) });
    case 'apporterDuFret': return t('codex.op.cargaisonAuLieu', { enc: humanizeFormula(o.enc, cat), cargo: refLabel('cargoes', o.cargo, undefined, cat) });
    case 'echangerDuRavitaillement': return t(o.n > 0 ? 'codex.op.ravitaillementImporte' : 'codex.op.ravitaillementVendu', { n: Math.abs(o.n), s: plural(o.n, '', 's') });
    case 'detruireDesStructures': return t(o.substitution === 'unique' ? 'codex.op.destructions.unique' : o.substitution === 'aucune' ? 'codex.op.destructions.aucune' : 'codex.op.destructions', {
      n: o.n, s: plural(o.n, '', 's'), sortes: o.sortes.map((id) => refLabel('lieuxServices', { id }, undefined, cat)).join(t('codex.ou')),
    });
    case 'ravitaillementEnPlus': return t('codex.op.ravitaillementEnPlus', { sortes: o.sortes.map((id) => refLabel('lieuxServices', { id }, undefined, cat)).join(t('codex.ou')) });
    case 'sinistreDesCoques': return t('codex.op.sinistreDesCoques', { chance: o.chance });
    case 'annoncerLaRuine': return t('codex.op.annoncerLaRuine');
    case 'bloquerLePort': return t('codex.op.bloquerLePort');
    case 'renforcerLeGuet': return t('codex.op.renforcerLeGuet');
    case 'lotsIllicites': return t(`codex.op.lotsIllicites.${o.sort}`);
    case 'jungleQuiAvance': return t('codex.op.jungleQuiAvance', { n: o.deforestations, s: plural(o.deforestations, '', 's') });
    case 'defricher': return t('codex.op.defricher');
    case 'tirageCommun': return t(o.cible === undefined ? 'codex.op.tirageCommun' : `codex.op.tirageCommun.${o.cible}`, { table: o.table ? refLabel('effectTables', o.table, undefined, cat) : t('codex.op.tirageCommun.evenements') });
    case 'giveTrapping': {
      const terme = (o.jusquAuTerme ? t('codex.op.jusquAuTerme') : '') + (o.replique ? t('codex.op.replique') : '');
      if (o.aChoisir) return t('codex.op.objetAComposer') + terme;
      if (o.aComposer) return 'plafond' in o.aComposer ? t('codex.op.objetAComposer') : t('codex.op.objetAComposer.introuvable', { fois: o.aComposer.foisSonPrix });
      const { compte, echelle } = quantiteRemise(o, cat);
      return t('codex.op.remiseDObjet', { fois: compte && `${compte}× `, objet: giveTrappingLabel(o, (id) => entreeDe('trappings', id, cat)), echelle })
        + (!o.sortTire ? '' : 'ni' in o.sortTire
          ? t('codex.op.remiseDObjet.sortTire', { domaine: o.sortTire.domaine ? refLabel('domains', o.sortTire.domaine, undefined, cat) : libelleDeValeur(familleDuSortTireSchema, o.sortTire.famille), ni: o.sortTire.ni })
          : t('codex.op.remiseDObjet.sortDeLaTable', { table: refLabel('effectTables', o.sortTire.table, undefined, cat) }))
        + cibleLisible(o.cible && { pick: 1, table: o.cible }) + terme;
    }
    case 'confisquer': return t(o.tout ? 'codex.op.confisquer.tout' : 'codex.op.confisquer') + (o.magiquesParPenitence ? t('codex.op.confisquer.magiques') : '');
    case 'penitenceAchevee': return t('codex.op.penitenceAchevee');
    case 'augmentationsPerdues': return t('codex.op.augmentationsPerdues', { skill: refLabel('skills', o.skill, undefined, cat) });
    case 'difficulteEnversLesFideles': return t('codex.op.difficulteEnversLesFideles', { difficulte: libelleDeDifficulte(o.difficulty, coeurDeLaPartie(cat)) });
    case 'ecouler': {
      const pourcent = humanizeFormula(o.pourcent, cat);
      return o.clientele ? t('codex.op.ecouler.clientele', { pourcent, taille: libelleDeValeur(settlementSchema, o.clientele) }) : t('codex.op.ecouler', { pourcent });
    }
    case 'dette': return t('codex.op.dette', { montant: typeof o.montant === 'number' ? formatMoney(fromBrass(o.montant)) : t('codex.op.argent.enSous', { valeur: humanizeFormula(o.montant, cat), s: plural(o.montant, '', 's') }) });
    case 'identiteDEmprunt': return (o.statut ? t('codex.op.identiteDEmprunt', { statut: libelleDuStatut(o.statut) }) : t('codex.op.identiteDEmprunt.auChoix')) + (o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : '');
    case 'delit': return !o.gravite ? t('codex.op.delit.prison') : t(`codex.op.delit${o.contrebande ? '.contrebande' : ''}${o.flagrant ? '.flagrant' : ''}`, { gravite: libelleDeValeur(graviteSchema, o.gravite).toLowerCase() });
    case 'delitSolde': return t(`codex.op.delitSolde.${o.issue}`);
    case 'horsLaLoi': return t('codex.op.horsLaLoi');
    case 'etablirUnContact': return t('codex.op.etablirUnContact', { sortes: o.sortes.map((id) => refLabel('contacts', { id }, undefined, cat)).join(t('codex.ou')) });
    case 'accorderUneAmbition': return t('codex.op.accorderUneAmbition', { sortes: o.sortes.map((id) => refLabel('sortesDAmbition', { id }, undefined, cat)).join(t('codex.ou')) });
    case 'accomplirUneAmbition': return t(o.partout ? 'codex.op.accomplirUneAmbition.partout' : 'codex.op.accomplirUneAmbition', { sortes: o.sortes.map((id) => refLabel('sortesDAmbition', { id }, undefined, cat)).join(t('codex.ou')) });
    case 'contactEvolue': return t(o.auHasard ? 'codex.op.contactEvolue.auHasard' : 'codex.op.contactEvolue', { lus: [
      ...(o.service === undefined ? [] : [t('codex.op.contactEvolue.service', { crans: avecSigne(o.service) })]),
      ...(o.relation === undefined ? [] : [t('codex.op.contactEvolue.relation', { crans: avecSigne(o.relation) })]),
      ...(o.absence === undefined ? [] : [t('codex.op.contactEvolue.absence', { jours: humanizeFormula(o.absence, cat) })]),
      ...(o.depart === undefined ? [] : [t(`codex.op.contactEvolue.${o.depart}`)]),
    ].join(', ') });
    case 'liberer': return t(o.auTerme ? 'codex.op.liberer.auTerme' : 'codex.op.liberer');
    case 'mandat': return t(o.mort ? 'codex.op.mandat.mortOuVif' : 'codex.op.mandat', { vivant: montantEnSous(o.vivant.brass, cat), mort: o.mort ? montantEnSous(o.mort.brass, cat) : '' }) + (o.placarde ? t('codex.op.mandat.placarde') : '');
    case 'pister': return t('codex.op.pister');
    case 'alliePerdu': return t('codex.op.alliePerdu');
    case 'leverDesCompagnies': return t(o.countPerSL ? 'codex.op.leverDesCompagnies.parDR' : 'codex.op.leverDesCompagnies', { n: o.count, s: plural(o.count, '', 's'), faction: refLabel('factions', o.faction, undefined, cat) });
    case 'rangeeDeTable': return t('codex.op.rangeeDeTable', { valeur: o.valeur, table: refLabel('effectTables', o.table, undefined, cat) });
    case 'emprisonner': return t(`codex.op.emprisonner.${o.geole}`) + (o.terme === undefined ? '' : 'jours' in o.terme
      ? t('codex.op.emprisonner.jours', { jours: humanizeFormula(o.terme.jours, cat), s: plural(o.terme.jours, '', 's'), ops: o.terme.puis.map((op) => humanizeOp(op, cat)).join(' ; ') })
      : t('codex.op.emprisonner.amende', { montant: montantEnSous(o.terme.amende.brass, cat) }));
    case 'grantWeapon': return o.profilDeLaForme ? t('codex.op.octroiDArme.profil', { nom: o.label }) : t('codex.op.octroiDArme', { nom: o.label, bf: o.plusBF ? 'BF+' : '', degats: humanizeFormula(o.damage, cat) });
    case 'grantNaturalWeapon': return t('codex.op.octroiDArmeNaturelle', { nom: o.label, bf: o.plusBF !== false ? 'BF+' : '', degats: humanizeFormula(o.damage, cat) }) + (o.valeur ? t('codex.op.octroiDArmeNaturelle.valeur', { n: o.valeur }) : '');
    case 'grantFreeAttack': return [
      t(o.weapon === 'choc' ? 'codex.op.attaqueGratuite.choc' : o.frappeurs ? `codex.op.attaqueGratuite.${o.frappeurs}${o.sansAction ? '.sansAction' : ''}` as const : 'codex.op.attaqueGratuite'),
      typeof o.weapon === 'object' ? t('codex.op.attaqueGratuite.arme', { arme: refLabel('trappings', o.weapon.objet, undefined, cat) }) : '',
      o.versLePlusProche ? t('codex.op.attaqueGratuite.versLePlusProche', { groupe: refLabel('groups', o.versLePlusProche, undefined, cat) }) : '',
      o.contre ? t(`codex.op.attaqueGratuite.contre.${o.contre}`) : '',
      o.aLaRonde !== undefined ? t('codex.op.attaqueGratuite.aLaRonde', { m: o.aLaRonde }) : '',
      o.nue ? t('codex.op.attaqueGratuite.nue') : '',
      o.sansAction && !o.frappeurs ? t('codex.op.attaqueGratuite.sansAction') : '',
      o.bonusDegats !== undefined ? t('codex.op.attaqueGratuite.bonusDegats', { n: humanizeFormula(o.bonusDegats, cat) }) : '',
      o.enCharge ? t('codex.op.attaqueGratuite.enCharge') : '',
      o.surLeJetDeLAuteur ? t('codex.op.attaqueGratuite.surLeJetDeLAuteur') : '',
      o.qualites ? t('codex.op.attaqueGratuite.qualite', { noms: o.qualites.map((id) => qualityRefLabel({ id }, cat)).join(', ') }) : '',
    ].join('');
    case 'interruptFocus': return t(o.sansContrecoup ? 'codex.op.focalisationPerdue' : 'codex.op.focalisationInterrompue');
    case 'oups': return t('codex.op.maladresse');
    case 'incantationImparfaite': return t(`codex.op.incantationImparfaite.${o.gravite}`);
    case 'breakBlade': return t('codex.op.lameBrisee');
    case 'avancerLaCoque': return o.direction !== undefined ? t('codex.op.avancerLaCoque.direction', { rang: humanizeFormula(o.direction, cat) }) : t(o.vers ? `codex.op.avancerLaCoque.${o.vers}` as const : o.reste ? 'codex.op.avancerLaCoque.reste' : 'codex.op.avancerLaCoque');
    case 'conduire': return t(o.allure === 'changer' ? 'codex.op.conduire.changer' : 'codex.op.conduire', { choix: [
      o.virage ? t('codex.op.conduire.virage', { n: o.virage }) : '', o.allure === 'accelerer' ? t('codex.op.conduire.accelerer') : '', o.ecart ? t('codex.op.conduire.ecart') : '', o.arret ? t('codex.op.conduire.arret') : '',
    ].filter(Boolean).join(t('codex.op.conduire.ou')) });
    case 'subirUnProbleme': return o.id ? t(o.nonMaitrise ? 'codex.op.subirUnProbleme.suite' : 'codex.op.subirUnProbleme', { probleme: refLabel('problemesVehicule', o.id, undefined, cat) }) : t('codex.op.subirUnProbleme.tirage');
    case 'desarconner': return t('codex.op.desarconner');
    case 'tenirEnSelle': return t('codex.op.tenirEnSelle');
    case 'ralentirLaCharge': return t('codex.op.ralentirLaCharge');
    case 'quitterLaRencontre': return t('codex.op.quitterLaRencontre');
    case 'prendreLaSelle': return t('codex.op.prendreLaSelle');
    case 'prendreLePiedDansLEtrier': return t('codex.op.prendreLePiedDansLEtrier');
    case 'push': {
      const { impact } = o;
      const collision = impact
        ? t(`codex.op.poussee.${impact.personnages ? 'collision' : 'obstacle'}${impact.degats === 'distance' ? '.distance' : ''}` as const, {
          degats: impact.degats === 'distance' ? '' : humanizeFormula(impact.degats, cat),
        }) + (impact.attaque ? t('codex.op.poussee.attaque') : '')
        : o.renverse ? t('codex.op.poussee.renverse') : '';
      if (o.versTerrain) return t('codex.op.poussee.terrain', { terrain: refLabel('terrains', o.versTerrain, undefined, cat).toLowerCase(), n: humanizeFormula(o.meters, cat) });
      if (o.direction === 'lanceur') return t('codex.op.poussee.lanceur', { distance: deFormule(o.meters, cat), parDR: metresParDR(o.perSL, cat), collision });
      return t('codex.op.poussee', {
        distance: deFormule(o.meters, cat), parDR: metresParDR(o.perSL, cat), collision,
        direction: o.direction === undefined ? '' : o.direction === 'auChoix' || o.direction === 'auHasard' || o.direction === 'versLePlusProche' || o.direction === 'courant' || o.direction === 'auChoixAChaqueFois' ? t(`codex.op.poussee.${o.direction}`) : t('codex.op.poussee.direction', { direction: t(`incantation.direction.${o.direction}`) }),
      }) + (o.retenuPar ? t('codex.op.poussee.retenu', { car: CHAR_LABELS[o.retenuPar] }) : '');
    }
    case 'teleport': return t(o.terrain ? 'codex.op.teleportation.terrain' : 'codex.op.teleportation', { n: humanizeFormula(o.meters, cat), parDR: metresParDR(o.perSL, cat) })
      + (o.depuisLeLanceur ? t('codex.op.teleportation.lanceur') : '')
      + (o.auRoundSuivant ? t('codex.op.teleportation.round.suivant') : '')
      + (o.survolM === undefined ? '' : t('codex.op.teleportation.survol', { n: humanizeFormula(o.survolM, cat) }))
      + (o.terrainsFermes ? t('codex.op.teleportation.fermes', { terrains: ouLesLibelles('terrains', o.terrainsFermes, cat) }) : '')
      + (o.devie ? t('codex.op.teleportation.devie', { sujet: `${deElide(testSkillLabel(o.devie, cat) ?? '')}${precisionsDuJet(o.devie, [], cat)}` }) : '')
      + (o.surLOccupant ? t('codex.op.teleportation.place', { n: o.surLOccupant.recul, etats: etatsNommes(o.surLOccupant.etats, cat) }) : '')
      + (o.surLesEngages ? t(`codex.op.teleportation.engages${o.surLesEngages.depart && o.surLesEngages.arrivee ? '' : o.surLesEngages.depart ? '.depart' : '.entree'}`, { etats: etatsNommes(o.surLesEngages.etats, cat) }) : '')
      + (o.auxDeuxBouts ? t('codex.op.teleportation.autour', { n: humanizeFormula(o.auxDeuxBouts.rayon, cat), test: testSkillLabel(o.auxDeuxBouts.test, cat) ?? '', ops: o.auxDeuxBouts.echec.map((op) => humanizeOp(op, cat)).join(', ') }) : '');
    case 'chain': return t('codex.op.chaine', { n: humanizeFormula(o.maxBounces, cat), s: plural(o.maxBounces, '', 's'), m: humanizeFormula(o.hopMeters, cat), si: humanizeCondition(o.si, [], false, cat) })
      + (o.enLigne ? t('codex.op.chaine.enLigne') : '')
      + (o.dansLaPortee ? t('codex.op.chaine.dansLaPortee') : '')
      + (o.degatsParSaut ? t('codex.op.chaine.degats', { n: avecSigne(o.degatsParSaut), s: plural(o.degatsParSaut, '', 's') }) : '')
      + (o.ciblesParDR ? t('codex.op.chaine.parDR', { v: humanizePerSL(o.ciblesParDR) }) : '');
    case 'perRound': return t('codex.op.parRound', { ops: o.ops.map((op) => humanizeOp(op, cat)).join(' ; ') });
    case 'atExpiry': {
      const flow = humanizeFlow(o.flow, [], cat);
      const duree = dureePropre(o, cat);
      if (o.durationRounds === 1) return t('codex.op.finDuRound', { flow });
      return duree ? t('codex.op.finDeDuree.duree', { duree, flow }) : t(o.surDissipation ? 'codex.op.finDeDuree.dissipation' : 'codex.op.finDeDuree', { flow });
    }
    case 'manoeuvreOfferte': return t('codex.op.manoeuvreOfferte', { manoeuvre: refLabel('maneuvers', o.manoeuvre, undefined, cat), flow: humanizeFlow(o.flow, [], cat) });
    case 'fermerLeGesteOffert': return t('codex.op.fermerLeGesteOffert');
    case 'donnerUnOrdre': return t(o.nombre === undefined ? 'codex.op.donnerUnOrdre' : 'codex.op.donnerUnOrdre.nombre', { n: o.nombre === undefined ? '' : humanizeFormula(o.nombre, cat) }) + (o.uneFois ? t('codex.op.donnerUnOrdre.uneFois') : '');
    case 'deplacerLaZone': return o.entendueAM !== undefined ? t('codex.op.deplacerLaZone.entendue', { n: o.entendueAM }) : t('codex.op.deplacerLaZone');
    case 'retirerDuJeu': return t('codex.op.retirerDuJeu', {
      terme: o.jusqua ? t(`codex.op.retirerDuJeu.${o.jusqua}`) : t(o.durationRounds === undefined ? 'codex.op.retirerDuJeu.duree.autre' : 'codex.op.retirerDuJeu.duree.round', { n: humanizeFormula(o.durationRounds ?? o.durationHours ?? 0, cat) }),
      retour: (o.retour ? t('codex.op.retirerDuJeu.retour', { flow: humanizeFlow(o.retour, [], cat) }) : '') + (o.siLanceurMort ? t('codex.op.retirerDuJeu.siLanceurMort', { flow: humanizeFlow(o.siLanceurMort, [], cat) }) : ''),
    });
    case 'gesteOffert': return t('codex.op.gesteOffert', {
      cout: t(`codex.op.gesteOffert.${o.cout ?? 'action'}`), cible: o.viseUnAdversaire && !o.parmi ? t('codex.op.gesteOffert.cible') : o.parmi ? t('codex.op.gesteOffert.etre.parmi', { condition: humanizeCondition(o.parmi, [], false, cat) }) : o.viseUnEtre ? t('codex.op.gesteOffert.etre') : '',
      flow: humanizeFlow(o.flow, [], cat), delai: o.minutes === undefined ? '' : t('codex.op.gesteOffert.duree', { n: o.minutes })
        + (o.cumul ? t('codex.op.gesteOffert.cumul', { cible: humanizeFormula(o.cumul.cible, cat), atteint: humanizeFlow(o.cumul.atteint, [], cat) }) : ''),
    }) + pendant(o, cat);
    case 'gardeDesCommandements': return gardeDite(o.flow, null, cat);
    case 'effetsDeclenches': return t('codex.op.effetsDeclenches', { periode: o.penitences != null ? jusquAuxPenitences(o.penitences) : dureePropre(o, cat) ? t('codex.pendant', { duree: dureePropre(o, cat)! }) : t(o.sansEcheance ? 'codex.op.effetsDeclenches.dissipation' : o.jusquALaFinDuTourDuPorteur ? 'op.periode.tourPorteur' : 'codex.op.effetsDeclenches.duree'), effets: o.effects.map((e) => `${enteteDEffetDeclenche(e, cat)}, ${humanizeFlowSentence(e.flow, [], cat)}`).join(' ; ') }) + (o.degatsParRound ? t('codex.op.degatsParRound', { n: o.degatsParRound }) : '') + (o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : '');
    case 'aura': return t(o.affects === 'servants' ? 'codex.op.aura.servants' : 'codex.op.aura', {
      si: o.siEngage ? t('codex.op.aura.siEngage') : '', depuis: o.objet === undefined ? '' : t('codex.op.aura.depuisLObjet'),
      portee: o.affects === 'servants' ? '' : o.rangeMeters !== undefined ? t('codex.op.aura.portee', { n: humanizeFormula(o.rangeMeters, cat), s: typeof o.rangeMeters === 'number' ? pluriel(o.rangeMeters) : 's' })
        : o.rangeChar ? t('codex.op.aura.bonus', { car: deElide(CHAR_LABELS[o.rangeChar]) }) : t(o.rayonRunique === 1 ? 'codex.op.aura.objet' : 'codex.op.aura.objetFois', { n: o.rayonRunique ?? 1 }),
      cible: o.affects === 'servants' ? '' : t(`codex.op.aura.${o.affects ?? 'tous'}`),
      parmi: o.groupes ? t('codex.op.aura.groupe', { noms: o.groupes.map((id) => (id === ARG_TEMPLATE ? t('codex.op.aura.groupeVise') : refLabel('groups', { id }, undefined, cat))).join(', ') }) : '',
      lui: o.porteurCompris ? t('codex.op.aura.porteur') : '', cumul: o.sourceUnique ? t('codex.op.aura.sourceUnique') : '',
      ops: o.passive.map((op) => (op.op === 'grantReverseToken' ? humanizeInversionPassive(op, cat) : humanizeOp(op, cat))).join(' ; '),
    }) + (o.cibleVivante ? t('codex.op.aura.cibles') : '') + (o.horsDesEtats ? t('codex.op.aura.sansEtat') : '');
    case 'tantQue': return t('codex.op.tantQue', { ops: o.passive.map((op) => humanizeOp(op, cat)).join(' ; '), si: humanizeCondition(o.si, [], false, cat) });
    case 'changerDeTenant': return o.tenant === null ? t('codex.op.tenantRetire', { lieu: lieuEcrit(o.lieu) }) : t('codex.op.changerDeTenant', { lieu: lieuEcrit(o.lieu), tenant: tenantEcrit(o.tenant, (id) => id, cat) });
    case 'presenceDeFaction': return t(o.presente ? 'codex.op.presenceDeFaction' : 'codex.op.absenceDeFaction', { faction: factionEcrite(o.faction, cat), lieu: lieuEcrit(o.lieu) });
    case 'poserAttitude': return t('codex.op.poserAttitude', { faction: factionEcrite(o.faction, cat), ...relationEcrite(o.relation, cat) });
    case 'changerDeFaction': return o.faction === null ? t('codex.op.changerDeFaction.sansFaction', { compagnie: compagnieEcrite(o.compagnie) }) : t('codex.op.changerDeFaction', { compagnie: compagnieEcrite(o.compagnie), faction: factionEcrite(o.faction, cat) });
    case 'deplacerCompagnie': return o.vers === null ? t('codex.op.deplacerCompagnie.horsDesLieux', { compagnie: compagnieEcrite(o.compagnie) }) : o.vers === ARG_TEMPLATE ? t('codex.op.deplacerCompagnie.auChoix', { compagnie: compagnieEcrite(o.compagnie) }) : t('codex.op.deplacerCompagnie', { compagnie: compagnieEcrite(o.compagnie), lieu: lieuEcrit(o.vers) });
    case 'tirageDeDivinite': return t('codex.op.tirageDeDivinite', { dieux: o.dieux.map((id) => refLabel('gods', { id }, undefined, cat)).join(', '), ops: o.ops.map((op) => humanizeOp(op, cat)).join(' ; ') });
    case 'parChance': return t('codex.op.parChance', { chance: o.chance, ops: o.ops.map((op) => humanizeOp(op, cat)).join(' ; ') })
      + (o.sinon ? t('codex.op.parChance.sinon', { ops: o.sinon.map((op) => humanizeOp(op, cat)).join(' ; ') }) : '');
    case 'rollThreshold': return t('codex.op.seuilDeJet', { faces: o.sides });
    case 'rollTable': if (o.table && o.rangee !== undefined) {
      const choisie = rangeeChoisie(o, cat);
      return choisie ? choisie.ops.filter((op) => op.op !== 'leverLEffetDurable').map((op) => humanizeOp(op, cat)).join(' ; ') : t('codex.op.rangeeChoisie', { table: findEffectTableById(o.table.id, cat).label }) + (o.inverse ? t('codex.op.rangeeChoisie.inverse') : '');
    }
      return t('codex.op.jetSurTable', {
      table: o.table ? t('codex.op.jetSurTable.table', { table: findEffectTableById(o.table.id, cat).label }) : t('codex.op.jetSurTable.uneTable'),
      de: formatDice(o.table ? effectTableDie(o.table.id, cat) : o.die),
      negatifs: (o.mod ? ` + ${nombreOuPeche(o.mod)}` : '') + (o.drAjoute ? t(`codex.op.jetSurTable.${o.drAjoute}`) : ''),
      extra: o.extraRollsPerStep ? t('codex.op.jetSurTable.supplement', { n: o.extraRollsPerStep }) : '',
    }) + (o.table && o.diviseur ? t('codex.op.jetSurTable.diviseur', { n: o.diviseur }) : '') + (o.table && o.nonIdentifie ? t('codex.op.jetSurTable.aCacher') : '') + (o.entries ? rangeesLisibles(o, cat) : '') + (o.table && o.memoriser ? t('codex.op.jetSurTable.destinee') : '')
      + (o.table && o.relance && 'auChoix' in o.relance ? t('codex.op.jetSurTable.relance.auChoix') : o.table && o.relance ? t('codex.op.jetSurTable.relance', { rangees: findEffectTableById(o.table.id, cat).entries.filter((r) => r.id !== undefined && o.relance && 'rangees' in o.relance && o.relance.rangees.includes(r.id)).map((r) => r.label ?? r.id).join(', '), mod: avecSigne('mod' in o.relance ? o.relance.mod : 0) }) : '');
    case 'rollMutation': return o.table
      ? t(o.duration === 'permanent' ? 'codex.op.jetDeMutation.permanente' : 'codex.op.jetDeMutation', { table: o.table.id })
      : t(o.duration === 'permanent' ? 'codex.op.jetDeMutation.espece.permanente' : 'codex.op.jetDeMutation.espece');
    case 'chanceInterdite': return t('codex.op.chanceInterdite') + (o.characteristic ? t('codex.op.chanceInterdite.auxTests', { car: deElide(CHAR_LABELS[o.characteristic]) }) : '') + (o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : '');
    case 'maladresseIgnoree': return t('codex.op.maladresseIgnoree') + (o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : '');
    case 'premierCoupAmorti': return t('codex.op.premierCoupAmorti') + pendant(o, cat);
    case 'penalitesDeStatutIgnorees': return t('codex.op.penalitesDeStatutIgnorees') + (o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : '');
    case 'competenceDeBase': return t(o.contreLePorteur ? 'codex.op.competenceDeBase.contreLePorteur' : 'codex.op.competenceDeBase', { competence: refLabel('skills', o.skill, undefined, cat) }) + (o.contexte ? t('codex.op.competenceDeBase.usage', { contexte: libelleDeValeur(contexteDeTestSchema, o.contexte) }) : '') + (o.desSortsAppris ? t('codex.op.competenceDeBase.sorts') : '') + (o.augmentations ? t('codex.op.competenceDeBase.bonus', { n: o.augmentations }) : '') + (o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : '');
    case 'sortOuvert': return t('codex.op.sortOuvert', { sort: o.spell ? refLabel('spells', o.spell, undefined, cat) : t(o.auChoix ? 'codex.op.sortOuvert.auChoix' : 'codex.op.sortOuvert.benediction') })
      + (o.mod ? t('codex.op.sortOuvert.connu', { mod: avecSigne(o.mod) }) : '') + (o.canal ? t('codex.op.sortOuvert.canal', { vent: refLabel('domains', o.canal, undefined, cat) }) : '') + (o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : '');
    case 'piecesMaintenues': return t('codex.op.piecesMaintenues', { n: o.enc });
    case 'porteeDeVoix': return t('codex.op.porteeDeVoix', { n: o.facteur });
    case 'porteeDuLien': return t('codex.op.porteeDuLien', { n: humanizeFormula(o.metres, cat) });
    case 'sonEtouffe': return t(`codex.op.sonEtouffe.${o.sens}`);
    case 'sansVoix': return t('codex.op.sansVoix') + pendant(o, cat) + (o.finDeRencontre ? t('codex.op.effetDurable.finDeRencontre') : '');
    case 'etatRetenu': return t('codex.op.etatRetenu', { etat: refLabel('etats', o.etat, undefined, cat) }) + pendant(o, cat);
    case 'retraitParDetermination': return t('codex.op.retraitParDetermination', { etat: refLabel('etats', o.etat, undefined, cat) }) + (o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : '');
    case 'incidentDeBete': return t(`codex.op.incidentDeBete.${o.issue}`, { test: testSkillLabel({ skill: o.skill }, cat) ?? o.skill.id, difficulte: libelleDeDifficulte(o.difficulty, coeurDeLaPartie(cat)) })
      + (o.convalescence ? t('codex.op.incidentDeBete.convalescence') : '');
    case 'sequelleDeMonte': return t('codex.op.sequelleDeMonte', { incident: refLabel('incidentsMonture', o.incident, undefined, cat) });
    case 'faveurAcquise': return o.envers ? t('codex.op.faveurAcquise.carriere', { level: o.level, carriere: refLabel('careers', o.envers, undefined, cat) }) : t(o.mecene ? 'codex.op.faveurAcquise.mecene' : o.sens === 'due' ? 'codex.op.faveurAcquise.due' : 'codex.op.faveurAcquise', { level: o.level });
    case 'inversionDuJet': return t('codex.op.inversionDuJet', { table: refLabel('effectTables', o.table, undefined, cat) });
    case 'devoirsDuPouvoirLeves': return t('codex.op.devoirsDuPouvoirLeves');
    case 'financerUneExpedition': return o.mise === undefined
      ? t('codex.op.financerUneExpedition.bornes', { min: o.bornes?.min ?? 1, max: o.bornes?.max ?? 1 })
      : t('codex.op.financerUneExpedition', { mise: o.mise });
    case 'retarderLOuvrage': return t('codex.op.retarderLOuvrage', { pct: o.pct });
    case 'recommencerLOuvrage': return t(o.auxFraisDeLArtisan ? 'codex.op.recommencerLOuvrage.commande' : 'codex.op.recommencerLOuvrage');
    case 'avancerLOuvrage': return t(o.defaut ? 'codex.op.avancerLOuvrage.defaut' : 'codex.op.avancerLOuvrage', { dr: o.dr });
    case 'commanderUnOuvrage': return o.ouvrage
      ? t('codex.op.commanderUnOuvrage', { objet: refLabel('trappings', { id: o.ouvrage.id, spec: o.ouvrage.spec }, undefined, cat), qualites: o.ouvrage.qualites.map((q) => qualityRefLabel(q, cat)).join(', '), facteur: o.facteurDeDelai })
      : t('codex.op.commanderUnOuvrage.auChoix', { qualites: (o.qualites ?? []).map((q) => qualityRefLabel(q, cat)).join(', '), facteur: o.facteurDeDelai });
    case 'interetMajore': return t('codex.op.interetMajore', { facteur: o.facteur });
    case 'entrepriseSaisie': return t('codex.op.entrepriseSaisie');
    case 'faveurAuCreancier': return t('codex.op.faveurAuCreancier', { level: o.level });
    case 'interetMultiplie': return t('codex.op.interetMultiplie', { facteur: o.facteur });
    case 'niveauPerdu': return o.sorte ? t(o.tous ? 'codex.op.niveauPerdu.tous' : 'codex.op.niveauPerdu.sorte', { sorte: refLabel('lieuxServices', o.sorte, undefined, cat) }) : t(o.suspenduSousDette ? 'codex.op.niveauPerdu.suspendu' : 'codex.op.niveauPerdu');
    case 'detteReduite': return t('codex.op.detteReduite', { pct: o.pct });
    case 'entrepriseRachetee': return o.sorte ? t('codex.op.entrepriseRachetee.sorte', { sorte: refLabel('lieuxServices', o.sorte, undefined, cat) }) : t('codex.op.entrepriseRachetee');
    case 'marquer': return t(o.compte === undefined ? 'codex.op.marquer' : o.compte === 'dr' ? 'codex.op.marquer.dr' : 'codex.op.marquer.compte', { sorte: o.sorte ? refLabel('lieuxServices', o.sorte, undefined, cat) : t('codex.op.marquer.entreprise'), marque: o.sorte && o.marque !== undefined ? marqueNommee([o.sorte.id], o.marque, cat) : t('codex.op.marquer.personnel'), compte: o.compte === undefined || o.compte === 'dr' ? '' : humanizeFormula(o.compte, cat) });
    case 'demarquer': {
      const { sorte } = o;
      const params = { sorte: sorte ? refLabel('lieuxServices', sorte, undefined, cat) : t('codex.op.marquer.entreprise'), marques: sorte && o.marques ? o.marques.map((id) => marqueNommee([sorte.id], id, cat)).join(', ') : t('codex.op.marquer.personnel') };
      const perte = o.auHasard ? t('codex.op.demarquer.auHasard', params)
        : o.n !== undefined ? t('codex.op.demarquer.unites', { ...params, n: humanizeFormula(o.n, cat) })
          : t(o.chance === undefined ? 'codex.op.demarquer' : 'codex.op.demarquer.toutes', params);
      return perte + (o.chance === undefined ? '' : t('codex.op.demarquer.chance', { chance: o.chance }))
        + (['oisifs', 'renvoi'] as const).map((k) => (o[k] ? t(`codex.op.demarquer.${k}`) : '')).join('');
    }
    case 'mettreAuTravail': return t('codex.op.mettreAuTravail');
    case 'rivalite': return t(`codex.op.rivalite.${o.geste}`);
    case 'adherer': return t('codex.op.adherer', { sorte: refLabel('lieuxServices', o.sorte, undefined, cat) });
    case 'abandonnerLAmbition': return t('codex.op.abandonnerLAmbition', { sorte: refLabel('sortesDAmbition', o.sorte, undefined, cat) });
    case 'quotaAcquitte': return t('codex.op.quotaAcquitte', { sorte: refLabel('lieuxServices', o.sorte, undefined, cat) });
    case 'competenceAuChoix': return t('codex.op.competenceAuChoix', { skills: ouLesLibelles('skills', o.skills, cat) });
    case 'graceDuCulte': return t('codex.op.graceDuCulte', { skill: refLabel('skills', o.skill, undefined, cat), talent: refLabel('talents', o.talent, undefined, cat) });
    case 'bienDeLEntreprise': return t(`codex.op.bienDeLEntreprise.${o.geste}`, { qualites: (o.qualites ?? []).map((q) => refLabel('qualities', { id: q }, undefined, cat)).join(', ') });
    case 'creancierChange': return t('codex.op.creancierChange');
    case 'evenementDeLaSorte': return t('codex.op.evenementDeLaSorte', { rang: o.rang });
    case 'statutDeSource': return (o.sourceVisee === undefined ? t('codex.op.statutDeSource', { n: avecSigne(o.standing) })
      : o.sourceVisee === 'auChoix' ? t('codex.op.statutDeSource.auChoix', { n: avecSigne(o.standing) })
        : t('codex.op.statutDeSource.nommee', { source: sourceNommee(o.sourceVisee.id, cat), n: avecSigne(o.standing) }))
      + t(`codex.op.jusqua.${o.jusqua}`);
    case 'sourceInventee': return (o.source ? t('codex.op.sourceInventee.source', { source: o.source.label })
      : o.deNiveauSuivant ? t('codex.op.sourceInventee.deNiveauSuivant') : t('codex.op.sourceInventee'))
      + (o.jusqua ? t(`codex.op.jusqua.${o.jusqua}`) : '');
    case 'suiteDEvenement': return t(o.apres ? 'codex.op.suiteDEvenement.apres' : o.quand === 'chaqueInterlude' ? 'codex.op.suiteDEvenement.interlude' : o.duTireur ? 'codex.op.suiteDEvenement.duTireur' : 'codex.op.suiteDEvenement', {
      rangee: libelleDeLaRangee(o.rangee, cat),
      table: o.apres ? refLabel('effectTables', o.apres, undefined, cat) : '',
    });
    case 'suiteLevee': return t('codex.op.suiteLevee', { rangee: libelleDeLaRangee(o.rangee, cat) });
    case 'faveurRabaissee': return t('codex.op.faveurRabaissee');
    case 'modDeGain': return t('codex.op.modDeGain', { mod: avecSigne(o.mod) });
    case 'rembourser': return o.montant === undefined ? t('codex.op.rembourser.bornes') : t('codex.op.rembourser', { montant: formatMoney(fromBrass(o.montant)) });
    case 'entrerEnCarriere': return t('codex.op.entrerEnCarriere', { carriere: refLabel('careers', { id: o.carrieres[0] }, undefined, cat) })
      + (o.plusHaut ? t('codex.op.entrerEnCarriere.plusHaut', { niveau: humanizeFormula(o.plusHaut.niveau, cat), px: o.plusHaut.px }) : '');
    case 'ouvrirLePassage': return o.carrieres ? t('codex.op.ouvrirLePassage.carriere', { carriere: refLabel('careers', { id: o.carrieres[0] }, undefined, cat) })
      : o.classes ? t('codex.op.ouvrirLePassage.classes', { classes: o.classes.map((id) => refLabel('classes', { id }, undefined, cat)).join(t('codex.ou')) })
        : t('codex.op.ouvrirLePassage');
    case 'vivresAssures': return t(o.eauSeule ? 'codex.op.eauAssuree' : 'codex.op.vivresAssures')
      + (o.durationDays === undefined ? '' : pendant(o, cat))
      + (o.etapes ? t('codex.op.vivresAssures.etapes', { n: o.etapes }) : '') + (o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : '');
    case 'faveurAcquittee': return t(o.continent ? 'codex.op.faveurAcquittee.continent' : 'codex.op.faveurAcquittee', { niveaux: o.niveaux.map((n) => libelleDeValeur(favorLevelSchema, n)).join(t('codex.ou')) });
    case 'rabaisDIntermede': return t('codex.op.rabaisDIntermede');
    case 'effetDurable': {
      const effet = effetDesigne(o.effet, o.surLeSort, cat, o.localisation);
      if (o.objet) return t('codex.op.effetDurable.objet', { effet, objet: refLabel('trappings', o.objet, undefined, cat) }) + (o.remetEnEtat ? t('codex.op.effetDurable.remetEnEtat') : '');
      const borne = o.jusquALaFinDuProchainTour || o.penitences != null || o.durationRounds != null || o.durationMinutes != null || o.durationHours != null;
      return t(borne ? 'codex.op.effetDurable.pendant' : 'codex.op.effetDurable', { effet }) + contreLaCible(o) + echeance(o, cat)
        + (o.sansEcheance ? t('codex.sansEcheance') : '')
        + (o.finDeRencontre ? t('codex.op.effetDurable.finDeRencontre') : '')
        + (o.finDeScene ? t('codex.op.effetDurable.finDeScene') : '')
        + (o.surPlace ? t('codex.op.effetDurable.surPlace') : '')
        + (o.dansLAire ? t('codex.op.dansLAire') : '')
        + (o.mutation ? t('codex.op.effetDurable.mutation', { mutation: refLabel('mutations', o.mutation, undefined, cat) }) : '')
        + (o.passive?.length ? t('codex.op.effetDurable.passif', { effets: o.passive.map((op) => humanizeOp(op, cat)).join(' ; ') }) : '')
        + (o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : '');
    }
    case 'prolongerLEffet': return t('codex.op.prolongerLEffet', { objet: refLabel('trappings', o.origine, undefined, cat), n: humanizeFormula(o.heures, cat) });
    case 'leverLEffetDurable': return o.origine
      ? t('codex.op.leverLEffetDurable.objet', { objet: refLabel('trappings', o.origine, undefined, cat) })
        + (o.sauf ? t('codex.op.leverLEffetDurable.hors', { etats: o.sauf.map((e) => refLabel('etats', e, undefined, cat)).join(', ') }) : '')
      : o.sort ? t(o.unSeul ? 'codex.op.leverLEffetDurable.seul' : 'codex.op.leverLEffetDurable.sort', { sort: refLabel('spells', o.sort, undefined, cat) })
      : t('codex.op.leverLEffetDurable', { effet: effetDesigne(o.effet, o.surLeSort, cat) }) + contreLaCible(o);
    case 'renseignerSurLaCible': return t(o.faux ? 'codex.op.renseignerSurLaCible.faux' : 'codex.op.renseignerSurLaCible', { revele: t(`codex.op.renseignerSurLaCible.${o.revele}`) });
    case 'preterUnTalent': return t('codex.op.preterUnTalent', { talent: refLabel('talents', o.talent, undefined, cat) });
    case 'expertTrouve': return o.personne ? t('codex.op.expertTrouve.personne', { metier: careerLabelFor({ career: o.personne.carriere.id }, cat) }) : t('codex.op.expertTrouve');
    case 'localisationVisee': return t('codex.op.localisationVisee');
    case 'relanceTenue': return t(o.surReussiteSeulement ? 'codex.op.relanceTenue.surReussite' : 'codex.op.relanceTenue', { jets: listeEt(o.jets.map((j) => libelleDeValeur(jetRelanceSchema, j))) })
      + (o.competences ? t('codex.op.relanceTenue.competences', { noms: listeEt(o.competences.map((id) => refLabel('skills', { id }, undefined, cat))) }) : '');
    case 'fouleComptee': return !o.groupe ? t('codex.op.fouleComptee.isole')
      : t('codex.op.fouleComptee', { n: humanizeFormula(o.nombre ?? 0, cat), groupe: refLabel('groups', o.groupe, undefined, cat) }) + (o.brutAuxImparfaites ? t('codex.op.fouleComptee.brut') : '');
    case 'drDeFocalisationDouble': return t('codex.op.drDeFocalisationDouble', { vents: listeEt(o.domaines.map((id) => refLabel('domains', { id }, undefined, cat))) });
    case 'partagerLesTraitsPsy': return t('codex.op.traits.commun');
    case 'perdreUnAcquis': {
      const designe = acquisDesigne(o);
      return designe ? t(designe.sorte === 'talent' ? 'codex.op.perdreUnAcquis.talent' : o.aNu ? 'codex.op.perdreUnAcquis.nue' : 'codex.op.perdreUnAcquis.competence', { nom: libelleDAcquis(designe, cat) })
      : [t('codex.op.perdreUnAcquis', { quoi: o.parmi.map((s) => t(s === 'talent' ? 'codex.op.perdreUnAcquis.unTalent' : o.aNu ? 'codex.op.perdreUnAcquis.uneCompetence' : 'codex.op.perdreUnAcquis.uneAugmentation')).join(o.auHasard ? t('codex.ou') : t('codex.op.perdreUnAcquis.puis')), auHasard: o.auHasard ? t('codex.op.perdreUnAcquis.auHasard') : t('codex.op.perdreUnAcquis.auChoix') }),
        o.horsCarriere ? t('codex.op.perdreUnAcquis.horsCarriere') : '', o.perSL ? t('codex.op.perdreUnAcquis.parDR') : '',
        o.aDefaut ? t('codex.op.perdreUnAcquis.aDefaut', { op: humanizeOp(o.aDefaut, cat) }) : '', o.ouvreALAuteur ? t('codex.op.perdreUnAcquis.ouvre') : ''].join('');
    }
    case 'copierCaracteristique': return t(o.contre ? 'codex.op.copierCaracteristique.contre' : 'codex.op.copierCaracteristique', { cars: o.caracteristiques.map((c) => CHAR_LABELS[c]).join(', ') });
    case 'charDamage': {
      const perte = { n: humanizeFormula(o.amount, cat), car: CHAR_LABELS[o.characteristic] };
      if (!o.regain) return t('codex.op.degatsDeCaracteristique', perte);
      const { parJourDeRepos, soinDeCritique } = o.regain;
      return [t('codex.op.degatsDeCaracteristique.regagnes', perte), ...(parJourDeRepos ? [t('codex.op.degatsDeCaracteristique.parJourDeRepos', { n: parJourDeRepos })] : []),
        ...(soinDeCritique ? [t('codex.op.degatsDeCaracteristique.soinDeCritique', { n: humanizeFormula({ dice: soinDeCritique }, cat) })] : [])].join(', ');
    }
    case 'summon': return `${t('codex.op.invocation', { n: humanizeFormula(o.count, cat), nom: nomDeLInvoque(o, cat) })}${o.aDistance != null ? t('codex.op.invocation.aDistance', { n: humanizeFormula(o.aDistance, cat) }) : ''}${o.envers ? t('codex.op.invocation.envers', { psy: refLabel('psychologies', o.envers, undefined, cat) }) : ''}${o.countPerSL ? ` (${humanizePerSL(o.countPerSL, cat)})` : ''}${profilDInvocation(o, cat)}${o.camp && o.camp !== 'lanceur' ? t(`codex.op.invocation.${o.camp}`) : ''}${o.conduite === 'soi' ? t('codex.op.invocation.soi') : ''}${o.etats ? t('codex.op.invocation.etat', { etats: etatsNommes(o.etats, cat) }) : ''}${o.demeure ? t('codex.op.invocation.demeure') : ''}${o.traitsSuspendus ? t('codex.op.invocation.traitsSuspendus', { traits: o.traitsSuspendus.map((id) => refLabel('traits', { id }, undefined, cat)).join(', ') }) : ''}${o.empoigne ? t('codex.op.invocation.empoigne') : ''}${o.engage ? t('codex.op.invocation.engage') : ''}${o.poste ? t('codex.op.invocation.poste') : ''}${o.laisse ? laisseDite(o.laisse, cat) : ''}${o.ciblesDistinctes ? t('codex.op.invocation.ciblesDistinctes') : ''}`;
    case 'scheduleRespawn': {
      const delai = o.delayRounds ?? o.delayDays ?? 0;
      const { blessures, foyer } = o;
      return t(o.delayRounds === undefined ? 'codex.op.reapparition' : 'codex.op.reapparition.rounds', { nom: refLabel('creatures', { id: o.creature.id }, undefined, cat), n: humanizeFormula(delai, cat), s: plural(delai, '', 's') })
        + (blessures ? t('codex.op.reapparition.blessures', { n: humanizeFormula({ dice: blessures.de }, cat) }) : '')
        + (blessures?.desParDR ? t('codex.op.reapparition.desParDR', { n: blessures.desParDR, s: plural(blessures.desParDR, '', 's') }) : '')
        + (foyer ? t('codex.op.reapparition.foyer', { n: foyer.radiusMeters, etat: refLabel('etats', foyer.etat, undefined, cat) }) : '');
    }
    case 'zone': {
      const { mouvements, dirige, auPoint, nombre, petits, duree } = o.vortex ?? {};
      const dirigee = dirige ? zoneDirigee(dirige, !!mouvements, cat) : '';
      const ciel = o.cielAlentour ? cielAlentourDit(o.cielAlentour) : '';
      const deVue = o.quiLaVoit ? t('codex.op.zone.quiLaVoit', { effet: humanizeFlow(o.quiLaVoit, [], cat) }) : '';
      const deLoin = o.quiLEntend ? t('codex.op.zone.quiLEntend', { n: o.entendueAM!, effet: humanizeFlow(o.quiLEntend, [], cat) }) : '';
      if (mouvements) {
        const { distance, test } = deplacementDuVortex(mouvements, cat);
        return t(`codex.op.zone.vortex${auPoint ? '.auPoint' : ''}${nombre ? '.nombre' : ''}`, {
          n: nombre ?? 1, des: formatDice(distance), test: `${testSkillLabel(test, cat) ?? t('codex.flow.unTest')}${difficulteDuJet(test, [], cat)}`,
          petits: petits ? t('codex.op.zone.vortex.supplement', { n: quantiteParDRDite(petits.nombre, cat), max: petits.max, metres: petits.jusquA, degats: petits.degats }) : '',
        }) + dirigee + (duree ? t('codex.op.zone.vortex.duree', { duree: formatSpellDuration(duree) }) : '') + deVue + ciel;
      }
      return t('codex.op.zone', { forme: libelleDeValeur(zoneShapeSchema, o.shape), taille: deFormule((o.shape === 'wall' ? o.lengthMeters : o.radiusMeters) ?? 2, cat), parDR: metresParDR(o.lengthPerSL, cat) })
        + (o.largeurM === undefined ? '' : t('codex.op.zone.largeur', { n: humanizeFormula(o.largeurM, cat) })) + (o.hauteurM ? t('codex.op.zone.hauteur', { n: dimensionDite(o.hauteurM, cat) }) : '') + (o.dansLAxe ? t('codex.op.zone.dansLAxe') : '')
        + (o.courbeDeg === undefined ? '' : t('codex.op.zone.courbe', { n: humanizeFormula(o.courbeDeg, cat) })) + (o.ouvertures === undefined ? '' : t('codex.op.zone.ouvertures', { n: humanizeFormula(o.ouvertures, cat) }))
        + (o.durationHours === undefined ? '' : t('codex.op.zone.heures', { n: humanizeFormula(o.durationHours, cat) })) + (o.permanentSi ? t('codex.op.zone.permanentSi', { condition: humanizeCondition(o.permanentSi, [], false, cat) }) : '')
        + (o.structure ? t('codex.op.zone.structure', { nom: refLabel('structures', o.structure, undefined, cat) }) : '') + (o.portes ? t('codex.op.zone.portes') : '') + (o.chasse ? t('codex.op.zone.chasse') : '') + (o.abri ? t('codex.op.zone.abri') : '')
        + (o.sol?.terrain ? t('codex.op.zone.sol', { nom: refLabel('terrains', o.sol.terrain, undefined, cat) }) : '') + (o.sol?.sur ? t('codex.op.zone.sol.sur', { nom: refLabel('terrains', o.sol.sur, undefined, cat) }) : o.sol?.surEau ? t('codex.op.zone.sol.surEau') : '') + (o.sol?.apresRounds ? t('codex.op.zone.sol.apres', { n: o.sol.apresRounds }) : '') + (o.sol?.hauteurM ? t('codex.op.zone.elevation', { n: dimensionDite(o.sol.hauteurM, cat) }) : '')
        + (o.nombre === undefined ? '' : t('codex.op.zone.nombre', { n: humanizeFormula(o.nombre, cat) })) + dirigee + (o.expulse ? t('codex.op.zone.expulse') : '')
        + (o.duLanceur ? t('codex.op.zone.duLanceur', { effet: humanizeFlow(o.duLanceur, [], cat) }) : '') + deVue + deLoin + (o.jumelle ? t('codex.op.zone.jumelle') : '')
        + (o.onCross ? t(o.franchit ? `codex.op.zone.traversee.${o.franchit}` : 'codex.op.zone.traversee', { effet: humanizeFlow(o.onCross, [], cat) }) : '') + (o.franchitAuDelaDe ? t(`codex.op.zone.franchitAuDelaDe.${o.franchitAuDelaDe}`) : '')
        + (o.perRound ? t('codex.op.zone.parRound', { effet: humanizeFlow(o.perRound, [], cat) }) : '')
        + (!o.lumiere ? '' : o.lumiere === 'tenebres' ? t('codex.op.zone.tenebres') : t('codex.op.zone.lumiere', { n: humanizeFormula(o.lumiere.radiusMeters, cat) }))
        + (o.tourbillon ? t('codex.op.zone.tourbillon', { tourbillon: findWhirlpool(o.tourbillon.id, cat)?.label ?? o.tourbillon.id }) : '')
        + (o.vueMaxM === undefined ? '' : t('codex.op.zone.vueMaxM', { n: humanizeFormula(o.vueMaxM, cat) }))
        + (o.passive ? t('codex.op.zone.passif', { ops: o.passive.map((op) => humanizeOp(op, cat)).join(' ; ') }) : '')
        + (o.passiveDesPris ? t('codex.op.zone.passifDesPris', { ops: o.passiveDesPris.map((op) => humanizeOp(op, cat)).join(' ; ') }) : '')
        + (o.barriere ? barriereDite(o.barriere, cat) : '') + (o.qui ? t('codex.op.zone.qui', { condition: humanizeCondition(o.qui, [], false, cat) }) : '') + ciel;
    }
    case 'polymorph': return t('codex.op.polymorphie', {
      nom: o.creatures.map((id) => refLabel('creatures', { id }, undefined, cat)).join(' / '),
      detail: [
        [...(o.mouvement ? [t('codex.op.polymorphie.mouvement')] : []), ...o.remplace.map((c) => CHAR_LABELS[c])].join(', '),
        ...(o.entiere ? [t('codex.op.polymorphie.entiere')] : []),
        ...(o.sansTraits ? [t('codex.op.polymorphie.sans', { traits: traitsNommes(o.sansTraits, cat) })] : []),
        ...(o.facultatifs ? [t('codex.op.polymorphie.facultatifs', { dr: o.facultatifs.dr }) + (o.facultatifs.sansTraits ? t('codex.op.polymorphie.facultatifs.sans', { traits: traitsNommes(o.facultatifs.sansTraits, cat) }) : '')] : []),
      ].join(' ; '),
    });
    case 'transform': return t('codex.op.transformation', { nom: refLabel('creatures', { id: o.creature?.id ?? o.tag }, undefined, cat) });
    case 'endTransform': return t('codex.op.finDeTransformation');
    case 'lifeSteal': return t('codex.op.volDeVie', { num: o.num, den: o.den }) + (o.maximum ? t('codex.op.volDeVie.max') : '');
    case 'skillMod': return t(o.mod >= 0 ? 'codex.op.modificateur.gagneEn' : 'codex.op.modificateur.subitEn', { mod: avecSigne(o.mod), nom: refLabel('skills', o.skill, undefined, cat) }) + (o.plus === undefined ? '' : t('codex.op.modificateur.plus', { de: humanizeFormula(o.plus, cat) })) + (o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : '');
    case 'skillDRBonus': {
      const { perte, n } = gainOuPerte(o.bonus, cat);
      return (o.skill
        ? t(perte ? 'codex.op.bonusDeDRDeCompetence.perd' : 'codex.op.bonusDeDRDeCompetence', { n, quoi: deElide(refLabel('skills', o.skill, undefined, cat)) })
        : o.testType === 'tous' ? t(perte ? 'codex.op.bonusDeDRDEquipage.tous.perd' : 'codex.op.bonusDeDRDEquipage.tous', { n })
          : t(perte ? 'codex.op.bonusDeDRDEquipage.perd' : 'codex.op.bonusDeDRDEquipage', { n, quoi: garanti(testSkillLabel({ crewTestType: o.testType.id }, cat), o.testType.id, 'type de Test d’équipage') }))
      + ('domaine' in o && o.domaine ? t('codex.op.bonusDeDRDeCompetence.domaine', { domaine: refLabel('domains', { id: o.domaine.id }, undefined, cat) }) : '')
      + ('chaosMagic' in o && o.chaosMagic ? t('codex.op.bonusDeDRDeCompetence.chaos') : '')
      + ('milieux' in o && o.milieux ? t('codex.c.testDActivite.terrain', { milieux: ouLesLibelles('milieux', o.milieux, cat) }) : '')
      + ('contexte' in o && o.contexte ? ` ${libelleDeValeur(contexteDeTestSchema, o.contexte)}` : '')
      + ('surReussite' in o && o.surReussite ? t('codex.op.surReussite') : '')
      + ('skill' in o && o.skill ? pendant(o, cat) : '')
      + ('pourLaProchaineAventure' in o && o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : '');
    }
    case 'charDRBonus': {
      const { perte, n } = gainOuPerte(o.bonus, cat);
      return t(perte ? 'codex.op.bonusDeDRDeCaracteristique.perd' : 'codex.op.bonusDeDRDeCaracteristique', { n, car: deElide(CHAR_LABELS[o.characteristic]) })
        + (o.testBrut ? t('codex.op.testBrut') : '') + (o.dansLAire ? t('codex.op.dansLAire') : '') + (o.surReussite ? t('codex.op.surReussite') : '') + pendant(o, cat);
    }
    case 'crewTestMod': return t(o.mod >= 0 ? 'codex.op.modificateurDeTestDEquipage.gagne' : 'codex.op.modificateurDeTestDEquipage.subit', { mod: avecSigne(o.mod) });
    case 'fall': return 'table' in o.hauteur ? humanizeFall(o.hauteur.table.id, cat) : t('codex.chute.metres', { m: humanizeFormula(o.hauteur.metres, cat) }) + metresParDR(o.hauteur.perSL, cat) + (o.hauteur.max === undefined ? '' : t('codex.op.modificateurDeTrait.max', { max: humanizeFormula(o.hauteur.max, cat) }));
    case 'incomingAttackMod': return [
      ...(o.amount || o.unite === 'avantage' || o.unite === 'desavantage' || !(o.bouclierSansEffet || o.localisationAuChoix) ? [t('codex.op.modificateurDAttaqueSubie', { mod: montantAffiche(o.unite === 'avantage' || o.unite === 'desavantage' ? { sens: o.unite } : o.unite === 'dr' ? { dr: o.amount } : { value: o.amount }) })] : []),
      ...(o.bouclierSansEffet ? [t(o.mode === 'all' ? 'codex.op.bouclierSansEffet' : `codex.op.bouclierSansEffet.${o.mode}`)] : []), ...(o.localisationAuChoix ? [t(o.mode === 'all' ? 'codex.op.localisationAuChoix' : `codex.op.localisationAuChoix.${o.mode}`)] : []),
    ].join(', ') + (o.incantation ? t('codex.op.modificateurDAttaqueSubie.incantation') : '') + usageDit(o) + milieuDit(o);
    case 'incomingTestMod': return t(o.skills ? 'codex.op.modificateurDeTestSubi' : 'codex.op.modificateurDeTestSubi.tous', {
      mod: montantAffiche(o.unite === 'dr' ? { dr: o.amount } : { value: o.amount }), noms: (o.skills ?? []).map((s) => refLabel('skills', s, undefined, cat)).join(', '),
      contexte: o.contexte ? ` ${libelleDeValeur(contexteDeTestSchema, o.contexte)}` : '',
    }) + milieuDit(o);
    case 'sentinelle': if (!o.skill || o.valeur === undefined) return t(o.bruyante ? 'codex.op.sentinelle.signalBruyant' : 'codex.op.sentinelle.signal', { taille: libelleDeValeur(sizeCategorySchema, o.tailleMin) }) + (o.nombre ? t('codex.op.sentinelle.nombre') : '');
      return t('codex.op.sentinelle', { skill: refLabel('skills', o.skill, undefined, cat), n: o.valeur, taille: libelleDeValeur(sizeCategorySchema, o.tailleMin) });
    case 'empriseDeLOccupant': return t('codex.op.empriseDeLOccupant', { skill: refLabel('skills', o.skill, undefined, cat), n: o.valeur, difficulte: libelleDeDifficulte(o.difficulty, coeurDeLaPartie(cat)), heures: o.heures, sorts: o.sorts, bruit: o.bruit });
    case 'sortDeLOccupant': return t('codex.op.sortDeLOccupant', { n: o.valeur, sorts: o.parmi.map((p) => t(`codex.op.sortDeLOccupant.${p.cible}`, { sort: refLabel('spells', p.sort, undefined, cat) })).join(', ') });
    case 'incomingAdvantage': return libelleDElan('subi', { n: o.amount }, cat);
    case 'multiplieLesSorts': return t(o.axe === 'portee' ? 'codex.op.multiplieLesSorts.portee' : 'codex.op.multiplieLesSorts.duree', { n: o.facteur });
    case 'magieSure': return t(`codex.op.magieSure.${o.contre}` as const);
    case 'imparfaiteMineureIgnoree': return t('codex.op.imparfaiteMineureIgnoree');
    case 'dissipeParForceMentale': return t('codex.op.dissipeParForceMentale');
    case 'dissipationSansPortee': return t('codex.op.dissipationSansPortee');
    case 'imposeLeDe': return t(o.test === 'dissipation' ? 'codex.op.imposeLeDe.dissipation' : 'codex.op.imposeLeDe.tirCritique', { de: String(o.de).padStart(2, '0') });
    case 'maladresseEvitable': return t('codex.op.maladresseEvitable');
    case 'ventsSurLesSorts': return t('codex.op.ventsSurLesSorts', { n: o.radiusMeters });
    case 'blessuresContreDR': return t('codex.op.blessuresContreDR', { n: o.plafond });
    case 'castingNumberMod': return t('codex.op.modificateurDeNiveauDIncantation', { mod: humanizeNiMod(o.modificateur, cat) });
    // LDB 10 l.1026 ; LDB 85 l.302 ; CRB 115 l.174 ; CRB 021 l.394
    case 'incomingSpellDRMod': {
      if (o.auTest === 'chacune') return t('codex.op.modificateurDeDRDeSortSubi.cumul', { quantite: humanizeFormula(o.amount, cat) });
      if (o.auTest === 'nuisible') return t('codex.op.modificateurDeDRDeSortSubi.auTestNuisible', { quantite: humanizeFormula(o.amount, cat) });
      const effet = typeof o.amount === 'number' && o.amount < 0
        ? t(o.auTest ? 'codex.op.modificateurDeDRDeSortSubi.auTest' : 'codex.op.modificateurDeDRDeSortSubi.reduit', { n: -o.amount })
        : t('codex.op.modificateurDeDRDeSortSubi', { quantite: deFormule(o.amount, cat) });
      const sorts = [...(o.domaines ?? []).map((id) => refLabel('domaines', { id }, undefined, cat)), ...(o.familles ?? []).map((f) => libelleDeValeur(castingKindSchema, f))];
      return sorts.length ? t('codex.op.modificateurDeDRDeSortSubi.contre', { effet, sorts: sorts.join(', ') }) : effet;
    }
    case 'sbBonus': {
      const { perte, n } = gainOuPerte(o.amount, cat);
      return t(perte ? 'codex.op.bonusDeBF.perd' : 'codex.op.bonusDeBF', { n });
    }
    case 'attackKeyword': return t('codex.op.motCleDAttaque');
    case 'mitigateIncoming': {
      const contre = porteeDeLAttenuation('contre' in o ? o.contre : undefined, cat);
      return o.mode === 'degats' ? `${t(typeof o.amount === 'number' && o.amount < 0 ? 'codex.op.attenuationSubie.degatsEnPlus' : 'codex.op.attenuationSubie.degats', { quantite: deFormule(typeof o.amount === 'number' ? Math.abs(o.amount) : o.amount, cat), contre: contre || t('codex.op.attenuationSubie.touteAttaque') })}${o.test ? t('codex.op.percer.test', { test: testDeReperageLisible(o.test, cat) }) : ''}${o.coupNulSansBlessure ? t('codex.op.attenuationSubie.coupSansDegats') : ''}${o.renvoi ? t('codex.op.attenuationSubie.renvoi') : ''}`
        : o.mode === 'blessures' ? t('codex.op.attenuationSubie.blessures', { de: formatDice(o.dice) })
        : o.mode === 'plafond' ? t('codex.op.attenuationSubie.plafond', { n: o.blessures })
        : o.mode === 'diviser' ? t('codex.op.attenuationSubie.creature', { n: o.par, nom: refLabel('groups', { id: o.groupe.id }, undefined, cat) })
        : o.mode === 'sauvegarde' ? t('codex.op.attenuationSubie.sauvegarde', { trait: formatWardSave({ ...D10_AU_MOINS, source: { kind: 'trait', id: o.trait.id }, indice: o.trait.value === undefined ? '?' : humanizeFormula(o.trait.value, cat) }, cat), contre })
        : t(o.mode === 'drSeul' ? 'codex.op.attenuationSubie.drSeul' : 'codex.op.attenuationSubie', { contre });
    }
    case 'echecDuSortHostile': return t('codex.op.echecDuSortHostile', { n: o.chance });
    case 'briseALaPlaceDeLArmure': return t('codex.op.briseALaPlaceDeLArmure');
    case 'immunitePsy': return t('codex.op.immunitePsy', { noms: o.psych.map((id) => refLabel('psychology', { id }, undefined, cat)).join(', ') }) + (o.groupe ? t('codex.op.immunitePsy.groupe', { groupe: refLabel('groups', o.groupe, undefined, cat) }) : '');
    case 'peurInspiree': return t('codex.op.peurInspiree', { n: o.indice, creatures: ([...(o.creatures ?? []).map((id) => refLabel('creatures', { id }, undefined, cat)), ...(o.groupes ?? []).map((id) => refLabel('groups', { id }, undefined, cat))].join(', ') || t('codex.op.peurInspiree.tous')) + (o.saufTalent ? t('codex.op.peurInspiree.sauf', { talent: refLabel('talents', o.saufTalent, undefined, cat) }) : '') + (o.malgreLImmunite ? t('codex.op.peurInspiree.malgreLImmunite') : '') });
    case 'initiativeContre': return t('codex.op.initiativeContre', { n: avecSigne(o.amount), groupe: refLabel('groups', o.groupe, undefined, cat) });
    case 'tailleEnForceOpposee': return t('codex.op.tailleEnForceOpposee', { n: avecSigne(o.crans) });
    case 'inapercu': return t(`codex.op.inapercu.${o.forme}`) + (o.groupes ? t('codex.op.inapercu.groupes', { noms: o.groupes.map((g) => refLabel('groups', { id: g }, undefined, cat)).join(', ') }) : '')
      + (o.saufGroupes || o.saufTraits ? t('codex.op.inapercu.sauf', { noms: porteursDe(o.saufGroupes, o.saufTraits, cat) }) : '') + (o.reperage ? t('codex.op.inapercu.reperage', { test: testDeReperageLisible(o.reperage, cat) }) : '');
    case 'regardDepuis': return t(`codex.op.regardDepuis.${o.corps}`) + (o.exclusif ? t('codex.op.regardDepuis.exclusif') : '') + (o.viser ? t('codex.op.regardDepuis.viser') : '') + pendant(o, cat);
    case 'sensDeLaMagie': return t('codex.op.sensDeLaMagie', { champs: libelleDeValeur(champsRevelesSchema, o.champs[0]), test: testDeReperageLisible(o.test, cat) })
      + (o.seuil ? t('codex.op.sensDeLaMagie.seuil', { n: o.seuil, champs: o.champs.slice(1).map((c) => libelleDeValeur(champsRevelesSchema, c)).join(', ') }) : '')
      + (o.vents ? t('codex.op.sensDeLaMagie.vents', { vents: o.vents.map((id) => refLabel('domains', { id }, undefined, cat)).join(', ') }) : '');
    case 'percer': return t('codex.op.percer', { quoi: o.quoi.map((q) => t(`codex.op.percer.${q}`)).join(', ') })
      + (o.groupes || o.traits ? t('codex.op.percer.groupes', { noms: porteursDe(o.groupes, o.traits, cat) }) : '')
      + (o.test ? t('codex.op.percer.test', { test: testDeReperageLisible(o.test, cat) }) : '');
    case 'tempsSuspendu': return t('codex.op.tempsSuspendu');
    case 'revele': return t('codex.op.revele');
    case 'vent': return [
      ...(o.force ? [t('codex.op.vent.force', { force: seaWeatherLabel({ vent: o.force.id }, cat) })] : []),
      ...(o.cran ? [t('codex.op.vent.cran', { n: avecSigne(o.cran) })] : []),
      ...(o.favorable ? [t('codex.op.vent.favorable')] : []),
    ].join(', ');
    case 'premierEvite': {
      const periode = libelleDeValeur(periodeDuPremierEviteSchema, o.periode);
      if (o.quoi === 'etat') return t(o.periode === 'toujours' ? 'codex.op.premierEvite.etat.toujours' : 'codex.op.premierEvite.etat', { etat: refLabel('etats', o.etat, undefined, cat), periode });
      return o.quoi === 'testDePsy' ? t('codex.op.premierEvite.testDePsy', { psych: refLabel('psychologies', o.psych, undefined, cat), periode })
        : t('codex.op.premierEvite.blessureCritique', { periode });
    }
    case 'moveScale': return `${o.subi ? o.num === 0 ? t('codex.op.echelleDeMouvement.subi.aucun') : t('codex.op.echelleDeMouvement.subi', { num: o.num, den: o.den }) : o.num === 1 && o.den === 2 ? t('codex.op.echelleDeMouvement.moitie') : t('codex.op.echelleDeMouvement', { num: o.num, den: o.den })}${pendant(o, cat)}`;
    case 'moveMod': {
      const echelle = o.perSL ? ` (${humanizePerSL(o.perSL)})` : '';
      const borne = 'max' in o ? plafond(o) : undefined;
      const mod = typeof o.mod !== 'number' ? t('codex.op.modificateurDeMouvement.gagne', { mod: humanizeFormula(o.mod, cat) })
        : t(o.mod >= 0 ? 'codex.op.modificateurDeMouvement.gagne' : 'codex.op.modificateurDeMouvement.subit', { mod: avecSigne(o.mod) });
      return `${mod}${echelle}${borne ? `, ${borne}` : ''}`;
    }
    case 'offTerrainMod': return t('codex.op.malusHorsTerrain') + (o.etendueMinM === undefined ? '' : t('codex.op.malusHorsTerrain.etendue', { n: o.etendueMinM }));
    case 'etatTenace': return o.test ? t('codex.op.etatTenace.test', { etat: refLabel('etats', o.etat, undefined, cat), test: testDeReperageLisible(o.test, cat) }) : t(o.verrou ? 'codex.op.etatRetraitInterdit' : 'codex.op.etatTenace', { etat: refLabel('etats', o.etat, undefined, cat) });
    case 'marcheSousEtat': return t('codex.op.marcheSousEtat', { etat: refLabel('etats', o.etat, undefined, cat) });
    case 'esquiveInterdite': return t('codex.op.esquiveInterdite');
    case 'statutDouble': return t('codex.op.statutDouble');
    case 'reussiteDOffice': {
      const nommees = (ids: readonly string[]) => ids.map((id) => refLabel('skills', { id }, undefined, cat)).join(', ');
      if (o.prochainTest) return t('codex.op.reussiteDOffice.prochain', { competences: nommees(o.skills ?? []), dr: humanizeFormula(o.prochainTest.dr, cat) })
        + (o.prochainTest.sauf ? t('codex.op.reussiteDOffice.sauf', { competences: o.prochainTest.sauf.map((s) => refLabel('skills', s, undefined, cat)).join(', ') }) : '')
        + (o.prochainTest.ouContexte ? t('codex.op.reussiteDOffice.ouContexte', { contexte: libelleDeValeur(contexteDeTestSchema, o.prochainTest.ouContexte) }) : '');
      return (o.skills ? t('codex.op.reussiteDOffice', { competences: nommees(o.skills) }) : t('codex.op.reussiteDOffice.tout'))
        + (o.contre ? t('codex.op.reussiteDOffice.contre', { competences: nommees(o.contre) }) : '')
        + (o.quand ? t('codex.op.modificateurDeTest.condition', { condition: humanizeCondition(o.quand, [], false, cat) }) : '');
    }
    case 'decalageDeMeteo': return t('codex.op.decalageDeMeteo', { mod: avecSigne(o.mod) });
    case 'determinationAuTestEtendu': return t('codex.op.determinationAuTestEtendu');
    case 'disponibilite': return t('codex.op.disponibilite', { mod: avecSigne(o.mod) });
    case 'statutAuxTests': return t('codex.op.statutAuxTests', { echelons: o.echelons, s: plural(o.echelons, '', 's'), competences: o.competences.map((id) => refLabel('skills', { id }, undefined, cat)).join(', ') });
    case 'traitSuspendu': return t('codex.op.traitSuspendu', { trait: refLabel('traits', o.trait, undefined, cat) });
    case 'issueDuTest': return [
      ...(o.plancher === undefined ? [] : [t('codex.op.issueDuTest.plancher', { n: o.plancher })]),
      ...(o.reussite ? [t('codex.op.issueDuTest.reussite', { palier: libelleDeValeur(palierDuJetSchema, o.reussite) })] : []),
      ...(o.echec ? [t('codex.op.issueDuTest.echec', { palier: libelleDeValeur(palierDuJetSchema, o.echec) })] : []),
    ].join(', ') + porteeDuPassif(o, o.attaque ? [t('codex.op.issueDuTest.attaque', { portee: libelleDeValeur(attaqueAIssueSchema, o.attaque) })] : [], cat)
      + (o.diseases ? t('codex.op.modificateurDeTest.contre', { traits: o.diseases.map((id) => refLabel('maladies', { id }, undefined, cat)).join(', ') }) : '') + (o.saufContexte ? t('codex.op.modificateurDeTest.exclusion', { contexte: libelleDeValeur(contexteDeTestSchema, o.saufContexte) }) : '') + echeance(o, cat) + usageDit(o);
    case 'deuxJets': return t('codex.op.deuxJets') + porteeDuPassif(o, [], cat);
    case 'severiteSubie': return t('codex.op.severiteSubie', { mod: avecSigne(o.amount) });
    case 'psychDevient': return t('codex.op.psyDevient', { de: refLabel('psychologies', o.de, undefined, cat), vers: refLabel('psychologies', o.vers, undefined, cat) });
    case 'retraitDiffere': return t('codex.op.retraitDiffere', { etat: refLabel('etats', o.etat, undefined, cat) });
    case 'gainMultiplie': return o.etat ? t('codex.op.gainMultiplie', { etat: refLabel('etats', o.etat, undefined, cat), facteur: o.facteur }) : t('codex.op.gainMultiplie.soin', { facteur: o.facteur });
    case 'fuiteSansRiposte': return t('codex.op.fuiteSansRiposte');
    case 'relanceImposee': return o.jusqua === undefined ? t('codex.op.relanceImposee') : t('codex.op.relanceImposee.jusqua', { n: String(o.jusqua).padStart(2, '0') });
    case 'reserveDeChance': return t('codex.op.reserveDeChance');
    case 'jaugeSurete': return t('codex.op.jaugeSurete', { jauge: refLabel('jauges', o.jauge, undefined, cat), max: avecSigne(o.amount) });
    case 'reserveFermee': return t('codex.op.reserveFermee', { reserve: libelleDeValeur(reserveVarieeSchema, o.reserve) });
    case 'restriction': return t('codex.op.restriction', { actes: actesInterdits(o.gating, cat).join(', ') });
    case 'tourImpose': return (o.geste === 'attaquer' ? t(`codex.op.tourImpose.attaquer.${o.parmi}`) : o.geste === 'rejoindre' ? t(`codex.op.tourImpose.rejoindre.${o.qui}`) : t('codex.op.tourImpose.errer')) + ('durationRounds' in o ? pendant(o, cat) : '');
    case 'allegeance': return o.prudent ? t(`codex.op.allegeance.prudent.${o.prudent}`, { conduite: t(`codex.op.allegeance.${o.conduite}`) }) : o.portage ? t('codex.op.allegeance.portage', { conduite: t(`codex.op.allegeance.${o.conduite}`) }) : t(`codex.op.allegeance.${o.conduite}`);
    case 'detourneDeLAuteur': {
      const interdit = o.manoeuvre ? t(o.finDeRencontre ? 'codex.op.detourneDeLAuteur.manoeuvre.rencontre' : 'codex.op.detourneDeLAuteur.manoeuvre', { manoeuvre: refLabel('maneuvers', o.manoeuvre, undefined, cat) }) : t(o.jusquALaChute ? 'codex.op.detourneDeLAuteur.jusquALaChute' : o.connu ? 'codex.op.detourneDeLAuteur.connu' : 'codex.op.detourneDeLAuteur');
      const averti = o.avertit ? t('codex.op.detourneDeLAuteur.avertit', { fait: interdit }) : interdit;
      const fait = o.permises === undefined ? averti : t('codex.op.detourneDeLAuteur.attaques', { fait: averti, n: humanizeFormula(o.permises, cat) });
      return o.effet ? t('codex.op.detourneDeLAuteur.effet', { fait, effet: libelleDeValeur(effetDurableSchema, o.effet) }) : fait;
    }
    case 'issueDeSeance': return t('codex.op.issueDeSeance', {
      moment: libelleDeValeur(momentDeLUsageSchema, o.moment).toLowerCase(),
      issues: o.issues.map((i) => t(`codex.op.issueDeSeance.${i}`)).join(t('codex.ou')),
      test: 'contexte' in o ? libelleDeValeur(contexteDeTestSchema, o.contexte!) : t('codex.op.issueDeSeance.instance'),
      dr: o.dr === undefined ? '' : t('codex.op.issueDeSeance.dr', { dr: humanizeFormula(o.dr, cat) }),
    });
    case 'jetDeTraitDivise': return t('codex.op.jetDeTraitReduit', { trait: refLabel('traits', o.trait, undefined, cat), n: o.parTranche });
    case 'desertionALaRelache': return t('codex.op.desertionALaRelache', { seuil: o.seuil });
    case 'refusDeServir': return t('codex.op.refusDeServir', { postes: listeEt(o.postes.map((p) => t(`tour.poste.${p}`))) });
    case 'attrMod': {
      const { perte, n } = gainOuPerte(o.mod, cat);
      const attr = o.attr === 'wounds' ? plural(n, t('codex.ligne.blessure'), t('codex.ligne.blessures')) : o.attr === 'activites' ? t('codex.op.modificateurDAttribut.activites')
        : libelleDeValeur(reserveVarieeSchema, o.attr === 'resolve' ? 'determination' : o.attr);
      return t(perte ? 'codex.op.modificateurDAttribut.perd' : 'codex.op.modificateurDAttribut', { n, attr }) + (o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : '') + ('finDeRencontre' in o && o.finDeRencontre ? t('codex.op.effetDurable.finDeRencontre') : '');
    }
    case 'maxWeaponHands': return `${t('codex.op.mainsDArmeMax', { n: o.hands, s: pluriel(o.hands) })}${pendant(o, cat)}`;
    case 'detruireLObjet': return t(o.vise === 'objetUtilise' ? 'codex.op.objetDetruit.objetUtilise' : o.magique ? 'codex.op.objetDetruit.armeVisee.magique' : 'codex.op.objetDetruit.armeVisee');
    case 'disarm': return t(o.saisie ? 'codex.op.desarmement.saisie' : 'codex.op.desarmement');
    case 'handGate': return t('codex.op.mainRequise');
    case 'senseLoss': return t('codex.op.perd', { quoi: !o.entier && (o.sense === 'vue' || o.sense === 'ouie') ? t(`codex.sens.${o.sense}`) : libelleDeValeur(senseSchema, o.sense) });
    case 'loseTurn': return t(o.ceRound ? 'codex.op.perdDuRound' : 'codex.op.perd', { quoi: quoiDuTourPerdu(o) }) + (o.nombre === undefined ? '' : t('codex.op.perd.tours', { n: o.nombre, s: pluriel(o.nombre) }));
    case 'testDAgir': {
      const tests = o.tests.map((x) => `${garanti(testSkillLabel(x, cat), o.op, 'Test pour agir')} ${libelleDeDifficulte(x.difficulty, coeurDeLaPartie(cat))}`).join(t('codex.ou'));
      return t(o.contre === 'auteur' ? 'codex.op.testDAgir.auteur' : o.contre ? 'codex.op.testDAgir.chacun' : 'codex.op.testDAgir', { tests })
        + (o.echec ? t('codex.op.testDAgir.echec', { ops: o.echec.map((op) => humanizeOp(op, cat)).join(', ') }) : o.contre ? '' : t('codex.op.testDAgir.choix'));
    }
    case 'mouvementOuAction': return t('codex.op.mouvementOuAction');
    case 'diseaseTestMod': return t(o.amount >= 0 ? 'codex.op.modificateurDeTestDeMaladie.gagne' : 'codex.op.modificateurDeTestDeMaladie.subit', { mod: avecSigne(o.amount) })
      + (o.transmise ? t('codex.op.modificateurDeTestDeMaladie.transmise', { source: [...(o.transmise.groupe ? [refLabel('groups', o.transmise.groupe, undefined, cat)] : []), ...(o.transmise.trait ? [refLabel('traits', o.transmise.trait, undefined, cat)] : [])].join(', ') }) : '')
      + (o.diseases?.length ? t('codex.op.modificateurDeTestDeMaladie.cible', { noms: o.diseases.map((id) => refLabel('maladies', { id }, undefined, cat)).join(', ') }) : '');
    case 'suspendreLObjet': return o.origine ? t('codex.op.suspensionDeLObjet', { objet: refLabel('trappings', o.origine, undefined, cat) })
      : o.armure ? t('codex.op.suspensionDeLObjet.armure') : o.sort ? t('codex.op.suspensionDeLObjet.sort', { sort: refLabel('spells', o.sort, undefined, cat) }) : o.qualites ? t('codex.op.suspensionDeLObjet.qualites', { qualites: o.qualites.map((id) => refLabel('qualities', { id }, undefined, cat)).join(', ') }) : t(o.auChoix ? 'codex.op.suspensionDeLObjet.auChoix' : 'codex.op.suspensionDeLObjet.magiques');
    case 'suppressSymptom': return `${t('codex.op.suppressionDeSymptome', { nom: refLabel('symptoms', { id: o.symptom.id }, undefined, cat) })}${pendant(o, cat)}${o.retourParPalier ? t('codex.op.retourParPalier') : ''}`;
    case 'remedeDeMaladie': return t(`codex.op.remedeDeMaladie.${o.evite}`, { maladie: refLabel('maladies', o.disease, undefined, cat) });
    case 'muerLaMaladie': return t('codex.op.maladieMuee', { maladie: refLabel('maladies', o.disease, undefined, cat), vers: refLabel('maladies', o.into, undefined, cat) });
    case 'aggravateSymptom': return t(o.disease ? 'codex.op.symptomeAggrave' : 'codex.op.symptomeAggrave.maladieQuiLePorte', { nom: refLabel('symptoms', { id: o.symptom.id }, undefined, cat), severite: libelleDeValeur(symptomSeveritySchema, o.severity) });
    case 'attenuateSymptom': return t('codex.op.symptomeAttenue', { nom: refLabel('symptoms', { id: o.symptom.id }, undefined, cat) });
    case 'grantSymptom': {
      const nom = refLabel('symptoms', { id: o.symptom.id }, undefined, cat);
      return (o.severity ? t('codex.op.octroiDeSymptome.echelon', { nom, severite: libelleDeValeur(symptomSeveritySchema, o.severity) }) : t('codex.op.octroiDeSymptome', { nom })) + (o.sansContagion ? t('codex.op.octroiDeSymptome.sansContagion') : '') + pendant(o, cat);
    }
    case 'delayed': return t('codex.op.differe', { ops: o.ops.map((op) => humanizeOp(op, cat)).join(' ; ') }) + (o.interruptible ? t('codex.op.differe.interruptible') : '');
    case 'removeShipPoste': return t('codex.op.retraitDePoste', { familles: o.familles.map((f) => libelleDeValeur(familleDEnginSchema, f)).join(', ') });
    case 'teamCommander': return t('codex.op.commandePar');
    case 'weaponRollMod':
      if (o.inversion) return t(`codex.op.inversion.${o.phase === 'critique' || o.phase === 'attaque' ? o.phase : 'parade'}`, { envers: enversLisible(o.envers, cat) });
      if (o.reussiteANul) return t('codex.op.modificateurDeJetDArme.reussiteANul');
      if (o.phase === 'paradeAdverse' && o.flatMod) return t('codex.op.modificateurDeJetDArme.paradeAdverse', { mod: avecSigne(o.flatMod) });
      if (o.phase !== 'toutTest') return `${t('codex.op.modificateurDeJetDArme')}${enversLisible(o.envers, cat)}`;
      return t('codex.op.modificateurDeJetDArme.toutTest', { mod: montantAffiche({ dr: o.drMod ?? 0 }), presence: o.presence ? t(o.presence.seul ? 'codex.op.modificateurDeJetDArme.sansPresence' : 'codex.op.modificateurDeJetDArme.presence', { hors: o.presence.hors.map((id) => refLabel('groups', { id }, undefined, cat)).join(', ') }) : '' });
    case 'weaponDamageMod': return o.plusPA ? t(o.chargeGated ? 'codex.op.modificateurDeDegatsDArme.plusPA.charge' : 'codex.op.modificateurDeDegatsDArme.plusPA', { genre: libelleDeValeur(genreDArmeSchema, o.plusPA) }) : `${t('codex.op.modificateurDeDegatsDArme')}${enversLisible(o.envers, cat)}${o.enversTraits ? t('codex.op.contre', { cible: o.enversTraits.map((id) => refLabel('traits', { id }, undefined, cat)).join(', ') }) : ''}`;
    case 'armourPierce': {
      const categorie = armourBypassCatLabel(o.bypass);
      return (categorie ? t('codex.op.perceArmure.categorie', { n: o.amount, cat: categorie }) : t('codex.op.perceArmure', { n: o.amount })) + (o.ignoreBE ? t('codex.op.perceArmure.sansBE') : '');
    }
    case 'parerLesTirs': return t('codex.op.parade');
    case 'critOnRoll': return o.subi ? t('codex.op.critiqueSubi', { groupes: groupesLabel(o.subi, cat) }) : t('codex.op.critiqueSurJet');
    case 'spendAdvantage': return o.amount == null ? libelleDElan('depenseTotale', undefined, cat) : libelleDElan('depense', { n: o.amount, s: plural(o.amount, '', 's') }, cat);
    case 'light': return t('codex.op.lumiere', { n: humanizeFormula(o.radiusM, cat) }) + (o.feu ? t('codex.op.lumiere.feu') : '') + (o.perceLesTenebres ? t('codex.op.lumiere.perceLesTenebres') : '');
    case 'altitude': return o.m === undefined ? t('codex.op.altitude.lanceur') : t('codex.op.altitude', { n: humanizeFormula(o.m, cat) });
    case 'remonterEnSurface': return t('codex.op.remonterEnSurface');
    case 'fuiteDeCargaison': return t('codex.op.fuiteDeCargaison', { enc: o.encParRound });
    case 'plafondDeVol': return t('codex.op.plafondDeVol', { num: o.num, den: o.den });
    case 'visionLointaine': return t('codex.op.visionLointaine', { n: o.porteeM });
    case 'traverserLesObstacles': return t('codex.op.traverserLesObstacles');
    case 'ralentitLAssaut': return t('codex.op.ralentitLAssaut', { n: o.metres });
    case 'invisibleJusquAuTir': return t('codex.op.invisibleJusquAuTir');
    case 'testInterdit': return t('codex.op.testInterdit', { nom: refLabel('skills', o.skill, undefined, cat) }) + echeance(o, cat);
    case 'demasquerLeFaux': return t('codex.op.demasquerLeFaux');
    case 'chatieLesProfanateurs': return t('codex.op.chatieLesProfanateurs', { etat: stateItal(o.etat.id, cat), domaine: refLabel('domains', o.domaine, undefined, cat) });
    case 'visionNocturne': return o.facteur === undefined ? t('codex.op.visionNocturne', { portee: o.porteeM ?? 0, extension: o.extensionM ?? 0 }) : t('codex.op.visionNocturne.facteur', { facteur: o.facteur });
    case 'intoxicate': {
      const cause = t(o.ivre ? 'codex.op.ivresse.ivre' : o.reussi ? 'codex.op.ivresse.reussi' : 'codex.op.ivresse')
        + (o.boissons ? t('codex.op.ivresse.boissons', { boissons: o.boissons.map((id) => refLabel('qualities', { id }, undefined, cat)).join(', ') }) : '')
        + auDebutDeLAventure(o);
      if (o.table) return t('codex.op.ivresse.table', { cause, table: refLabel('effectTables', o.table, undefined, cat) }) + (o.tantQuIvre?.length ? ` ; ${o.tantQuIvre.map((op) => humanizeOp(op, cat)).join(' ; ')}` : '');
      return o.tantQuIvre?.length ? t('codex.op.ivresse.effet', { cause, ops: o.tantQuIvre.map((op) => humanizeOp(op, cat)).join(' ; ') }) : cause;
    }
    case 'narrative': return o.nombre === undefined && !o.perSL ? o.text : t('codex.op.nombreNarratif', {
      text: o.text,
      n: `${nombreEtParDR(o.nombre, o.perSL, cat)}${o.max === undefined ? '' : t('codex.op.modificateurDeTrait.max', { max: humanizeFormula(o.max, cat) })}`,
    });
    case 'jauge': {
      const jauge = refLabel('jauges', o.jauge, undefined, cat);
      return 'facteur' in o && o.facteur !== undefined
        ? t('codex.op.jauge.facteur', { jauge, nom: libelleDuFacteur(o.jauge.id, o.facteur.id, cat) })
        : 'score' in o && o.score !== undefined ? t(o.tenue ? 'codex.op.jauge.tenue' : 'codex.op.jauge.score', { jauge, palier: palierDuScore(o.jauge.id, o.score, cat) })
        : typeof o.delta !== 'object' || !('sign' in o.delta) ? t('codex.op.jauge', { jauge, delta: typeof o.delta === 'number' ? avecSigne(o.delta) : humanizeFormula(o.delta, cat) })
        : t('codex.op.jauge', { jauge, delta: o.delta.sign === 'versZero' ? t('codex.op.jauge.versZero', { des: formatDice(o.delta.dice) }) : formatEffetSigne({ sign: o.delta.sign, dice: o.delta.dice }) })
          + (o.delta.moins ? ` − ${nombreOuPeche(o.delta.moins)}` : '');
    }
    case 'shipCritical': return t('codex.op.critiqueDeNavire', {
      n: humanizeFormula(o.count, cat), s: plural(o.count, '', 's'),
      loc: o.location === 'aleatoire' ? t('codex.op.critiqueDeNavire.aleatoire') : refLabel('localisationsDeCoque', o.location, undefined, cat),
    }) + (o.rangee ? t('codex.op.critiqueDeNavire.rangee', { rangee: refLabel('rangeesDeCritiqueDeCoque', { id: o.rangee.par }, undefined, cat) }) : '') + (o.equipageEpargne ? t('codex.op.critiqueDeNavire.equipageEpargne') : '');
    case 'navireMod': return t('codex.op.modificateurDeNavire', {
      axes: [
        ...(o.m !== undefined ? [t('eff.modificateurDuNavireM', { m: avecSigne(o.m) })] : []),
        ...(o.manDR !== undefined ? [t('eff.modificateurDuNavireManoeuvre', { dr: avecSigne(o.manDR) })] : []),
        ...(o.intact ? [t('eff.modificateurDuNavireIntact')] : []),
        ...(o.evite ? [t('eff.modificateurDuNavireEvite', { perils: o.evite.map((id) => findSeaHazard(id, cat)?.label ?? id).join(', ') })] : []),
      ].join(', '),
      duree: o.jusqua === 'carenage' ? t('eff.jusquAuCarenage') : o.jusqua === 'evenementDeBord' ? t('eff.jusquAuProchainEvenement') : o.jusqua === 'duree' ? t('eff.pendantLaDureeDuSort') : t('codex.op.pendantJours', { n: humanizeFormula(o.jusqua.jours, cat), s: plural(o.jusqua.jours, '', 's') }),
    });
    case 'meteoImposee': return t(o.jours !== undefined ? 'codex.op.meteoImposee' : o.heures === undefined ? 'codex.op.meteoImposee.ciel.minutes' : 'codex.op.meteoImposee.ciel', {
      meteo: [
        ...(o.temps ? [refLabel('weatherConditions', o.temps, undefined, cat)] : []),
        ...(o.meteo ? [seaWeatherLabel(axesImposes(o.meteo), cat)] : []),
        ...(o.auChoix ? [t('codex.op.meteoImposee.auChoix', { axes: o.auChoix.map((axe) => libelleDeValeur(axeDuCielSchema, axe)).join(', ') })] : []),
        ...(o.ventInverse ? [t('codex.op.meteoImposee.ventInverse')] : []),
      ].join(', '),
      n: humanizeFormula(o.jours ?? o.heures ?? o.minutes ?? 0, cat), s: plural(o.jours ?? o.heures ?? o.minutes ?? 0, '', 's'),
    });
    case 'cargaison': return o.perteAuDechargement !== undefined
      ? t('codex.op.cargaison.perte', { enc: humanizeFormula(o.perteAuDechargement, cat) })
      : o.perduePct !== undefined
        ? t('codex.op.cargaison.perdueEnPourcentage', { pct: o.perduePct })
        : o.perdueEnc !== undefined
          ? t('codex.op.cargaison.perdueEnEncombrement', { enc: humanizeFormula(o.perdueEnc, cat) })
          : t('codex.op.cargaison', { enc: humanizeFormula(o.enc, cat) });
    case 'equipage': return o.perdusPct !== undefined
      ? t('codex.op.equipage.perdusEnPourcentage', { pct: o.perdusPct })
      : `${t('codex.op.equipage', { delta: humanizeFormula(o.delta, cat) })}${o.role ? t('codex.op.equipage.role', { role: refLabel('crewRoles', o.role, undefined, cat) }) : ''}${o.sansSolde ? t('codex.op.equipage.sansSolde', { terme: o.sansSolde === 'jusquAuPort' ? t('codex.op.equipage.jusquAuPort') : t('codex.op.pendantJours', { n: Math.ceil(dureeEnJours(o.sansSolde, cat)), s: plural(Math.ceil(dureeEnJours(o.sansSolde, cat)), '', 's') }) }) : ''}`;
    case 'provisions': return o.gateesPct !== undefined
      ? t('codex.op.provisions.gatees', { pct: o.gateesPct })
      : o.rations !== undefined
        ? t('codex.op.provisions.rations', { n: humanizeFormula(o.rations, cat), s: plural(o.rations, '', 's'), vivre: refLabel('trappings', o.vivre, undefined, cat) })
        : o.eauTonneaux !== undefined
          ? o.eauTonneaux === 'pleins' ? t('codex.op.provisions.eauPleine') : t('codex.op.provisions.eau', { n: humanizeFormula(o.eauTonneaux, cat) })
          : t('codex.op.provisions.jours', { n: humanizeFormula(o.jours, cat), s: plural(o.jours, '', 's'), vivre: refLabel('trappings', o.vivre, undefined, cat) });
    case 'perilDeMer': return o.collision !== undefined
      ? t('codex.op.perilDeMer.collision', { peril: findSeaHazard(o.collision.id, cat)?.label ?? o.collision.id })
      : o.apaise ? t('codex.op.perilDeMer.apaise')
      : t('codex.op.perilDeMer.tourbillon', { tourbillon: findWhirlpool(o.tourbillon.id, cat)?.label ?? o.tourbillon.id });
    case 'navireHostile': return `${t('codex.op.navireHostile', { navire: refLabel('vehicles', o.navire, undefined, cat), nombre: o.equipage.nombre, equipage: refLabel('creatures', { id: o.equipage.id }, undefined, cat) })}`
      + `${o.chef ? t('codex.op.navireHostile.chef', { chef: refLabel('creatures', { id: o.chef.id }, undefined, cat) }) : ''}`
      + `${o.grandsCanons ? t('codex.op.navireHostile.canons', { n: o.grandsCanons, s: plural(o.grandsCanons, '', 's') }) : ''}`
      + `${o.exigence === 'fouille' ? t('codex.op.navireHostile.fouille') : ''}`
      + `${o.tributLivre ? t('codex.op.navireHostile.tribut', { tribut: humanizeFlow(o.tributLivre, [], cat) }) : ''}`;
    case 'infestation': return t('codex.op.infestation', {
      test: testSkillLabel(o.test, cat) ?? o.test.crewTestType,
      difficulte: libelleDeDifficulte(o.test.difficulty, coeurDeLaPartie(cat)), dr: o.drCible,
      nuit: humanizeFlow(o.chaqueNuit, [], cat),
    }) + `${o.surDRNegatif ? t('codex.op.infestation.attaques', { assaut: humanizeFlow(o.surDRNegatif, [], cat) }) : ''}`;
    case 'combatEnMer': return t('codex.op.combatEnMer', { nombre: o.adversaire.nombre, adversaire: refLabel('creatures', { id: o.adversaire.id }, undefined, cat) })
      + `${o.adversaire.optionals ? t('codex.op.combatEnMer.facultatifs', { traits: o.adversaire.optionals.map((p) => traitLisible(p, undefined, cat)).join(', ') }) : ''}`
      + `${o.repousseAPct !== undefined ? t('codex.op.combatEnMer.repousse', { pct: o.repousseAPct, s: plural(o.adversaire.nombre, '', 's') }) : ''}`
      + `${o.victoire ? t('codex.op.combatEnMer.victoire', { victoire: humanizeFlow(o.victoire, [], cat) }) : ''}`;
    case 'attaquesSubies': return t('codex.op.attaquesSubies', { nombre: formatDice(o.nombre.dice), s: plural(o.nombre, '', 's'), assaillant: o.assaillant.statblock.label });
    case 'commission': return t('codex.op.commission', { valeur: montantEnSous(o.montant.brass, cat) });
    case 'constructeurDEscale': return t('codex.op.constructeurDEscale', { competence: o.competence, duree: humanizeFormula(o.duree, cat), s: plural(o.duree, '', 's') });
    case 'rationsDEscale': return t('codex.op.rationsDEscale', { valeur: montantEnSous(o.montant.brass, cat) });
    case 'perteDeBourse': return t('codex.op.perteDeBourse', { pct: o.pct }) + porteeDIntermede(o);
    case 'revenusDIntermede': {
      const classes = o.carrieres ? o.carrieres.map((id) => refLabel('careers', { id }, undefined, cat)).join(', ')
        : o.competences ? o.competences.map((id) => refLabel('skills', { id }, undefined, cat)).join(', ') : classesVisees(o.classes, cat);
      return [
        ...(o.pct !== undefined ? [t('codex.op.revenusDIntermede', { pct: avecSigne(o.pct), classes })] : []),
        ...(o.standing !== undefined ? [t('codex.op.revenusDIntermede.standing', { n: avecSigne(o.standing), classes })] : []),
        ...(o.meilleurDeDeux ? [t('codex.op.revenusDIntermede.meilleurDeDeux', { classes })] : []),
      ].join(', ') + (o.fois ? t('codex.op.revenusDIntermede.fois', { n: o.fois }) : '') + porteeDIntermede(o);
    }
    case 'revenusInterdits': return t('codex.op.revenusInterdits', { classes: classesVisees(o.classes, cat) }) + porteeDIntermede(o, cat) + (o.uneFois ? t('codex.op.revenusInterdits.uneFois') : '')
      + (o.horsCarrieres ? t('codex.op.revenusInterdits.hors', { epargnes: o.horsCarrieres.map((id) => refLabel('careers', { id }, undefined, cat)).join(', ') }) : '')
      + (o.horsActivites ? t('codex.op.revenusInterdits.hors', { epargnes: activitesVisees(o.horsActivites, cat) }) : '')
      + (o.auLieu ? t('codex.op.revenusInterdits.auLieu') : '');
    case 'depotsDIntermede': return t('codex.op.depotsDIntermede', { pct: avecSigne(o.pct) }) + porteeDIntermede(o);
    case 'activitesDIntermede': return t('codex.op.activitesDIntermede', { n: avecSigne(o.delta) }) + porteeDIntermede(o);
    case 'planquePillee': return t('codex.op.planquePillee') + (o.objetSousLeButin !== undefined ? t('codex.op.planquePillee.objet', { seuil: montantEnSous(o.objetSousLeButin, cat) }) : '');
    case 'prixFeint': return t('codex.op.prixFeint', { n: humanizeFormula(o.facteur, cat), duree: pendant(o, cat) }) + (o.reperage ? t('codex.op.inapercu.reperage', { test: testDeReperageLisible(o.reperage, cat) }) : '');
    case 'horsDuMonde': return o.reprendre ? t('codex.op.horsDuMonde.reprendre') : t('codex.op.horsDuMonde', { duree: pendant(o, cat) }) + (o.fin ? t('codex.op.horsDuMonde.rendu') : '') + (o.reprise ? t('codex.op.horsDuMonde.parLeSort') : '');
    case 'prendreEnMain': return o.de === 'sol' ? t('codex.op.prendreEnMain.sol', { portee: humanizeFormula(o.porteeM!, cat), enc: humanizeFormula(o.encMax!, cat) }) : t(o.de ? 'codex.op.prendreEnMain.cible' : 'codex.op.prendreEnMain');
    case 'poserLEtatDeLObjet': return t('codex.op.poserLEtatDeLObjet', { etat: refLabel('etatsDObjet', o.etat, undefined, cat) }) + (o.esprit ? t('codex.op.poserLEtatDeLObjet.esprit', { esprit: refLabel('creatures', o.esprit, undefined, cat) }) : '') + (o.nombre === undefined ? '' : t('codex.op.poserLEtatDeLObjet.nombre', { n: humanizeFormula(o.nombre, cat) }));
    case 'transformerLObjet': {
      const n = o.quantite === undefined ? '' : t('codex.op.transformerLObjet.quantite', { n: humanizeFormula(o.quantite, cat) });
      if ('memeObjet' in o.en) return t('codex.op.transformerLObjet.memeObjet') + n;
      if ('matiere' in o.en) return t('codex.op.transformerLObjet.matiere');
      return 'objet' in o.en ? t('codex.op.transformerLObjet.objet', { objet: refLabel('trappings', o.en.objet, undefined, cat) }) + n : t('codex.op.transformerLObjet.matierePremiere', { objet: refLabel('trappings', o.en.matierePremiere, undefined, cat) });
    }
    case 'porteDuDecor': return o.geste === 'fermer' ? t('codex.op.porteDuDecor.fermer')
      : t('codex.op.porteDuDecor.deverrouiller', { n: humanizeFormula(o.nombre ?? 1, cat) }) + (o.saufMagique ? t('codex.op.porteDuDecor.saufMagique') : '');
    case 'bruit': return t('codex.op.bruit');
    case 'feuDuDecor': return t(`codex.op.feuDuDecor.${o.geste}`) + (o.influence ? t('codex.op.feuDuDecor.influence', { degre: libelleDeValeur(exposureLevelSchema, o.influence) }) : '') + (o.max ? t('codex.op.feuDuDecor.max', { n: o.max }) : '') + (o.portes ? t('codex.op.feuDuDecor.portes') : '') + (o.inextinguible && o.geste !== 'consumer' ? t(`codex.op.feuDuDecor.inextinguible.${o.geste}`) : '');
    case 'agrandirLeDecor': return t('codex.op.agrandirLeDecor', { n: o.facteur });
    case 'reveler': return revelation(o, cat);
    case 'concevoir': return t('codex.op.concevoir');
    case 'poserLEtatDuLieu': return t(`codex.op.poserLEtatDuLieu.${o.etatDuLieu}`, { duree: t(`codex.op.poserLEtatDuLieu.${o.duree.unite}`, { n: humanizeFormula(o.duree.n, cat) }) });
    case 'reparerUnObjet': return o.qualite ? t('codex.op.reparerUnObjet', { qualite: refLabel('qualities', o.qualite, undefined, cat) }) : t('codex.op.reparerUnObjet.etat');
    case 'argentParEchelon': return t('codex.op.argentParEchelon', { sommes: o.parEchelon.map((p) => t('codex.op.argentParEchelon.echelon', { montant: formatMoney(toMoney(p.montant)), echelon: libelleDEchelon(p.echelon) })).join(t('codex.op.argentParEchelon.choix')) }) + (o.aLaCloture ? t('codex.op.auDebutDeLAventure') : '');
    case 'px': return t('codex.op.px', { n: humanizeFormula(o.amount, cat) });
    case 'revelerLeDefaut': return t('codex.op.defautDeRune', { issue: t(`rune.defaut.${o.issue}`) });
    case 'taillerLObjet': return o.pour ? t('codex.op.objetTaille', { taille: SIZE_LABEL[o.pour] }) : t(o.armures ? 'codex.op.objetTaille.armure' : 'codex.op.objetTaille.porteur');
    case 'poserDesQualites':
      if (o.auChoix) return t(o.auChoix === 'atout' ? 'codex.op.qualite.pose.atoutAuChoix' : 'codex.op.qualite.pose.defautAuChoix');
      return o.qualites?.length ? t('codex.op.qualite.pose', { qualites: o.qualites.map((q) => qualityRefLabel(q, cat)).join(', ') + cibleLisible(o.cible) }) + (o.jours === undefined ? '' : t('codex.op.qualite.pose.jours', { n: humanizeFormula(o.jours, cat) })) + (o.defaut ? t('codex.op.qualite.pose.defaut') : '') : t('codex.op.qualite.pose.aCacher');
    case 'objetPerdu': return o.gardes ? t('codex.op.objetPerdu.gardes') : o.enEtat ? t('codex.op.objetPerdu.enEtat', { etat: refLabel('etatsDObjet', o.enEtat, undefined, cat) }) : o.cibleObjet ? t('codex.op.objetPerdu.tous', { objets: mentionDeLObjetVise(o.cibleObjet, cat) }) : o.aLaTire ? t('codex.op.objetPerdu.aLaTire') : o.magiques ? t(o.tirage === 'auHasard' ? 'codex.op.objetPerdu.magiques.auHasard' : o.tirage === 'auChoix' ? 'codex.op.objetPerdu.magiques.auChoix' : 'codex.op.objetPerdu.magiques.plusPrecieux') : t(o.encMax === undefined ? `codex.op.objetPerdu.${o.tirage}` : 'codex.op.objetPerdu.leger', { enc: o.encGarde ?? o.encMax ?? 0, peuple: o.peuple ? refLabel('groups', o.peuple, undefined, cat) : '', valeur: o.valeurMin ? formatMoney(fromBrass(o.valeurMin)) : '' });
    case 'failliteBancaire': return t('codex.op.failliteBancaire');
    case 'coutDActivite': return t('codex.op.coutDActivite', { activites: activitesVisees(o.activites, cat), n: avecSigne(o.delta), s: plural(o.delta, '', 's') }) + porteeDIntermede(o);
    case 'modificateurDuMarche': return [
      ...(o.prixDesAlimentsPct === undefined ? [] : [t(o.aLaRegionDuTirage ? 'codex.op.prixDesAlimentsDeLaRegion' : 'codex.op.prixDesAliments', { pct: o.prixDesAlimentsPct })]),
      ...(o.prixDesMateriauxPct === undefined ? [] : [t('codex.op.prixDesMateriaux', { pct: avecSigne(o.prixDesMateriauxPct) })]),
      ...(o.disponibiliteNonExotique ? [t('codex.op.disponibiliteNonExotique')] : []),
    ].join(', ');
    case 'activiteOfferte': return (o.activites ? t('codex.op.activiteOfferte', { activites: activitesVisees(o.activites, cat) }) : t('codex.op.activiteOfferte.auFamilier')) + porteeDIntermede(o)
      + (o.malgreLaDette ? t('codex.op.malgreLaDette') : '') + (o.parTalent ? t('codex.op.parTalent') : '');
    case 'revenusObliges': return t(o.toutes ? 'codex.op.revenusObliges.toutes' : 'codex.op.revenusObliges') + (o.classes ? t('codex.op.revenusObliges.classes', { classes: classesVisees(o.classes, cat) }) : '') + porteeDIntermede(o, cat);
    case 'financementInterdit': return t('codex.op.financementInterdit') + porteeDIntermede(o);
    case 'niveauProvisoire': return t('codex.op.niveauProvisoire') + porteeDIntermede(o);
    case 'interetOffert': return t('codex.op.interetOffert');
    case 'modificateurDActivite': return t('codex.op.modificateurDActivite', {
      activites: o.activites ? activitesVisees(o.activites, cat) : t(o.uneFois ? 'codex.op.modificateurDActivite.laProchaine' : 'codex.op.modificateurDActivite.toutes'),
      effets: [
        ...(o.mod !== undefined ? [t('codex.op.modificateurDActivite.mod', { n: avecSigne(o.mod) })] : []),
        ...(o.dr !== undefined ? [t('codex.op.modificateurDActivite.dr', { n: avecSigne(o.dr) })] : []),
        ...(o.pctDuTuteur !== undefined ? [t('codex.op.modificateurDActivite.tuteur', { pct: avecSigne(o.pctDuTuteur) })] : []),
        ...(o.pctDuCout !== undefined ? [t('codex.op.modificateurDActivite.cout', { pct: avecSigne(o.pctDuCout) })] : []),
        ...(o.sansExpert ? [t('codex.op.modificateurDActivite.sansExpert')] : []),
        ...(o.sansMalusDeClasse ? [t('codex.op.modificateurDActivite.sansMalusDeClasse')] : []),
        ...(o.atelierOffert ? [t('codex.op.modificateurDActivite.atelierOffert')] : []),
      ].join(', '),
      classes: classesVisees(o.classes, cat),
    }) + porteeDIntermede(o);
    case 'depotsRestreints': return t('codex.op.depotsRestreints', { genres: o.genres.map((g) => t(`interlude.genre.${g}`)).join(', '), classes: classesVisees(o.classes, cat) }) + porteeDIntermede(o);
    case 'activitesDuGroupe': return t('codex.op.activitesDuGroupe', { n: o.n, s: plural(o.n, '', 's') });
    case 'meteoDuProchainJet': return t('codex.op.meteoDuProchainJet', { mod: formuleSignee(o.mod, cat) });
    case 'etapes': return t('codex.op.etapes', { n: avecSigne(o.n), s: plural(o.n, '', 's') });
    case 'vivresGates': return t('codex.op.vivresGates');
    case 'activiteDeVoyageSupplementaire': return t('codex.op.activiteDeVoyageSupplementaire');
    case 'poursuiteDeRoute': return t('codex.op.poursuiteDeRoute', { nombre: o.poursuivants.nombre, adversaire: refLabel('creatures', { id: o.poursuivants.id }, undefined, cat), skill: refLabel('skills', o.competence, undefined, cat), distance: o.perSL ? `${o.distance} (${humanizePerSL(o.perSL)})` : o.distance, rattrape: humanizeFlow(o.rattrape, [], cat) });
    case 'perilDuLieu': return t(o.plus === undefined ? 'codex.op.perilDuLieu' : 'codex.op.perilDuLieu.plus', { plus: o.plus ?? 0, acte: libelleDeValeur(acteDeRisqueSchema, o.acte) });
    case 'perilDuBateau': return t('codex.op.perilDuBateau', { peril: entreeDe('riverPerils', o.peril.id, cat)?.label ?? o.peril.id });
    case 'embuscadeDeRoute': return t(o.surpris ? 'codex.op.embuscadeDeRoute' : 'codex.op.embuscadeDeRoute.averti');
    case 'jourDeRetard': return t('codex.op.jourDeRetard');
    case 'montureEnFuite': return o.auTrait ? t('codex.op.montureEnFuite.auTrait', { trait: refLabel('traits', o.auTrait, undefined, cat) }) : t('codex.op.montureEnFuite');
    case 'montureRetrouvee': return t('codex.op.montureRetrouvee');
    case 'monturePerdue': return t('codex.op.monturePerdue');
    case 'testDExposition': return t('codex.op.testDExposition');
    case 'noyade': return t('codex.op.noyade', { etat: refLabel('etats', o.etat, undefined, cat) });
    case 'marcheDuPort': return o.colonnes !== undefined
      ? t(o.colonnes === 'penurie' ? 'codex.op.marcheDuPort.penurie' : 'codex.op.marcheDuPort.saturation')
      : o.offre !== undefined
        ? t('codex.op.marcheDuPort.offre', { enc: humanizeFormula(o.offre.enc, cat), pct: o.offre.remisePct })
        : t('codex.op.marcheDuPort.demande', { delta: avecSigne(o.demande), n: humanizeFormula(o.jours, cat) });
  }
  return assertNever(o);
}

/** Portée d'un modificateur de Test/NI environnemental (Domaines/Vent dominant/Magie du Chaos/Sorts
 *  nommés…) → texte compact, liens Domaine/Sort résolus par `refLabel`. */
export function humanizeScopeDeMagie(scope: PhenomenonScope | CastingNumberScope | undefined, cat: Catalogue): string | undefined {
  if (!scope) return undefined;
  const parts: (string | undefined)[] = [
    scope.domains?.length ? scope.domains.map((d) => (d === ARG_TEMPLATE ? t('codex.fiche.domaineDeLObjet') : refLabel('domains', { id: d }, undefined, cat))).join(', ') : undefined,
    scope.domainsExcept?.length ? t('codex.fiche.hors', { v: scope.domainsExcept.map((d) => refLabel('domains', { id: d }, undefined, cat)).join(', ') }) : undefined,
    scope.chaosMagic ? t('codex.fiche.magieDuChaos') : undefined,
    'dominantWinds' in scope && scope.dominantWinds ? t('codex.fiche.ventSPredominantS') : undefined,
    'nonDominantWinds' in scope && scope.nonDominantWinds ? t('codex.fiche.ventSNonPredominantS') : undefined,
    'commun' in scope && scope.commun ? t('codex.fiche.sortsDArcaneCommuns') : undefined,
    'spellIds' in scope && scope.spellIds?.length ? scope.spellIds.map((id) => refLabel('spells', { id }, undefined, cat)).join(', ') : undefined,
    'kinds' in scope && scope.kinds?.length ? scope.kinds.join('/') : undefined,
  ];
  const text = parts.filter(Boolean).join(' · ');
  return text || undefined;
}

/** Un modificateur de Niveau d'Incantation (`CastingNumberMod`) → texte compact et sa portée. */
export function humanizeNiMod(m: CastingNumberMod, cat: Catalogue): string {
  const bits = [
    m.multiply ? `×${m.multiply}` : undefined,
    m.divide ? `÷${m.divide}${m.round ? t('codex.fiche.arrondi', { round: m.round }) : ''}` : undefined,
    m.delta ? avecSigne(m.delta) : undefined,
    m.min != null ? t('codex.fiche.plancher', { min: m.min }) : undefined,
  ].filter(Boolean).join(' ');
  return [bits, humanizeScopeDeMagie(m.scope, cat)].filter(Boolean).join(' — ');
}

/** Les Classes visées par une op d'intermède, ou toutes. */
const classesVisees = (classes: readonly string[] | undefined, cat: Catalogue): string =>
  (classes ? classes.map((id) => refLabel('classes', { id }, undefined, cat)).join(', ') : t('codex.op.toutesLesClasses'));

/** Les Activités qu'une op d'intermède vise, nommées. */
const activitesVisees = (ids: readonly string[], cat: Catalogue): string => ids.map((id) => refLabel('activities', { id }, undefined, cat)).join(', ');

/** La cible contre qui vaut l'op `o`, désignée ou à désigner. */
const contreLaCible = (o: { aDesigner?: true; cible?: { nom: string } }): string =>
  (o.cible ? t('codex.op.contreLaCible', { cible: o.cible.nom }) : o.aDesigner ? t('codex.op.contreLaCible.aDesigner') : '');
/** Le suffixe d'une op jouée au début de la prochaine aventure. */
const auDebutDeLAventure = (o: { pourLaProchaineAventure?: string }): string => (o.pourLaProchaineAventure ? t('codex.op.auDebutDeLAventure') : '');

/** La portée d'une op d'intermède : tout le groupe, en suffixe ; vide pour le seul héros visé. */
const porteeDIntermede = (o: { groupe?: true; parLEntreprise?: true; investisseurs?: true; sourceVisee?: 'laPlusPrise' | { id: string }; pourLaProchaineAventure?: string }, cat: Catalogue = catalogueDuProcessus()): string => [
  o.groupe ? t('codex.op.toutLeGroupe') : '',
  !o.parLEntreprise ? ''
    : o.sourceVisee === 'laPlusPrise' ? t('codex.op.parLaSourceLaPlusPrise')
      : o.sourceVisee ? t('codex.op.parLaSource', { source: sourceNommee(o.sourceVisee.id, cat) }) : t('codex.op.parLEntreprise'),
  o.investisseurs ? t('codex.op.investisseurs') : '',
  o.pourLaProchaineAventure === 'jusquALaFin' ? t('codex.op.jusquALaFinDeLAventure') : '',
].join('');

// ---------------------------------------------------------------------------
// Flow
// ---------------------------------------------------------------------------

/** La durée TIRÉE d'une feuille `ops` (`pendantJours`), en suffixe ; vide sans elle. */
export const dureeDeLaFeuille = (e: EffectOp, cat: Catalogue = catalogueDuProcessus()): string =>
  (e.pendantJours === undefined ? '' : ` (${t('codex.op.pendantJours', { n: humanizeFormula(e.pendantJours, cat), s: plural(e.pendantJours, '', 's') })})`);

/** La Difficulté posée d'un Test (`difficulty`, celle de chacune de ses voies `ou`, `difficultyBy`), à la suite de son nom ; vide sans elle. */
// lecture déclarée : la fiche du Codex dit la Difficulté que la donnée écrit
function difficulteDuJet({ difficulty, difficultyBy, ou }: Pick<FlowTest, 'difficulty' | 'difficultyBy' | 'ou'>, etats: readonly EtatDeclare[], cat: Catalogue): string {
  const dite = (d: Difficulty): string => libelleDeDifficulte(d, coeurDeLaPartie(cat));
  return [
    difficulty ? ` ${dite(difficulty)}` : '',
    ...(ou ?? []).map((voie) => (voie.difficulty && voie.difficulty !== difficulty ? t('codex.flow.difficulte.voie', { voie: testSkillLabel(voie, cat) ?? t('codex.flow.unTest'), difficulte: dite(voie.difficulty) }) : '')),
    ...(difficultyBy ?? []).map((ligne) => {
      const cond = humanizeCondition(ligne.cond, etats, false, cat);
      if ('difficulty' in ligne) return t('codex.flow.difficulte.si', { difficulte: dite(ligne.difficulty), cond });
      const n = Math.abs(ligne.crans);
      return t(ligne.crans > 0 ? 'codex.flow.difficulte.plusFacileSi' : 'codex.flow.difficulte.plusDifficileSi', { n, s: pluriel(n), cond });
    }),
  ].join('');
}

/** Ce qu'un nœud `test` ajoute au nom de son Test : sa Difficulté (`difficulteDuJet`), l'auteur qui le jette (`jeteur`) et la valeur
 *  qu'il compte (`valeur`), la monture qui le peut (`parLaMonture`), la valeur de son adversaire et ce que porte son opposition, le DR
 *  exigé (`requireSL`), l'Incantation à battre (`contre`), le dé qu'il vaut sans jet (`deImpose`) et l'État dont
 *  chaque pion le refait (`parPion`). #7491 ; TOS 28 l.107 */
export const precisionsDuJet = (test: Pick<FlowTest, 'difficulty' | 'difficultyBy' | 'ou' | 'jeteur' | 'parLaMonture' | 'valeur' | 'opposed' | 'requireSL' | 'contre' | 'deImpose' | 'parPion'>, etats: readonly EtatDeclare[], cat: Catalogue): string => {
  const { jeteur, parLaMonture, valeur, opposed, requireSL, contre, deImpose, parPion } = test;
  return [
    difficulteDuJet(test, etats, cat),
    jeteur ? t('codex.flow.jetDeLAuteur') : '',
    parLaMonture ? t('codex.flow.jetDeLaMonture') : '',
    valeur ? t('codex.flow.jetDeValeur', { n: valeur }) : '',
    opposed?.valeur ? t('codex.flow.jetContreValeur', { n: opposed.valeur }) : '',
    requireSL ? t('codex.flow.jetAuDR', { n: requireSL }) : '',
    contre ? t('codex.flow.contreLIncantation') : '',
    opposed?.attackerSL !== undefined ? t('codex.flow.drDeLAttaquant', { n: humanizeFormula(opposed.attackerSL, cat) }) : '',
    opposed?.drCible ? t('codex.flow.opposeEtendu', { n: opposed.drCible }) : '',
    deImpose ? t('codex.flow.deImpose', { de: deImpose.de, cond: humanizeCondition(deImpose.when, etats, false, cat) }) : '',
    parPion ? t('codex.flow.jetParPion', { etat: refLabel('etats', parPion, undefined, cat) }) : '',
  ].join('');
};

/** Les adversaires qu'un nœud `pourChaque` laisse au choix de l'auteur. HEPG 30 ; TOS 29 */
export const adversairesAuChoixDits = ({ nombre, portee, engages, enVue, autourDeLaCible }: Extract<Extract<Flow, { kind: 'pourChaque' }>['qui'], object>['auChoix'], cat: Catalogue): string =>
  [t(autourDeLaCible ? 'codex.flow.auChoix.autourDeLaCible' : 'codex.flow.auChoix', { n: humanizeFormula(nombre, cat) }), engages ? t('codex.flow.auChoix.engages') : '', portee === undefined ? '' : t(autourDeLaCible ? 'codex.flow.auChoix.portee.autourDeLaCible' : 'codex.flow.auChoix.portee', { n: humanizeFormula(portee, cat) }), enVue ? t('codex.flow.auChoix.enVue') : ''].join('');

/** Un Flow absent, ou une `sequence` sans étape, qui n'a rien à dire. */
export const flowMuet = (f: Flow | undefined): boolean => !f || (f.kind === 'sequence' && f.etapes.length === 0);

/** La garde `flow` des commandements du dieu `dieu` (celui du lanceur, sans lui), le Test qu'elle demande et ce que son échec
 *  coûte. LDB 41 l.76 ; CRB 066 l.77 */
export function gardeDite(flow: Flow, dieu: string | null, cat: Catalogue): string {
  if (flow.kind !== 'test') return humanizeFlow(flow, [], cat);
  return t(flowMuet(flow.echec) ? 'codex.op.gardeDesCommandements' : 'codex.op.gardeDesCommandements.echec', {
    dieu: dieu === null ? t('codex.op.gardeDesCommandements.duLanceur') : t('codex.op.gardeDesCommandements.de', { dieu }), sujet: deElide(testSkillLabel(flow.test, cat) ?? t('codex.flow.unTest')),
    // lecture déclarée : la garde se dit telle que la donnée l'authore
    difficulte: libelleDeDifficulte(flow.test.difficulty ?? DIFFICULTE_PAR_DEFAUT, coeurDeLaPartie(cat)), echec: humanizeFlow(flow.echec, [], cat),
  });
}

/** Effet MÉCANIQUE d'un Flow en prose JOUEUR — « Si {condition}, {conséquence}. » / « Jet de … : en cas
 *  de réussite … ». Switch EXHAUSTIF sur les kinds de Flow (never en default). SOURCE UNIQUE joueur. */
export function humanizeFlow(f: Flow, etats: readonly EtatDeclare[], cat: Catalogue = catalogueDuProcessus()): string {
  switch (f.kind) {
    case 'effet': {
      const e = f.effet;
      if (e.type === 'ops') return `${e.ops.map((op) => humanizeOp(op, cat)).filter(Boolean).join(' ; ')}${dureeDeLaFeuille(e, cat)}`;
      return libelleEffet(e.type);
    }
    case 'sequence': return f.etapes.map((s) => humanizeFlow(s, etats, cat)).filter(Boolean).join(' ; ');
    case 'si': {
      const base = t('codex.flow.si', { cond: humanizeCondition(f.condition, etats, false, cat), alors: humanizeFlow(f.alors, etats, cat) });
      return f.sinon ? `${base}${t('codex.flow.sinon', { sinon: humanizeFlow(f.sinon, etats, cat) })}` : base;
    }
    case 'test': {
      const who = testSkillLabel(f.test, cat) ?? t('codex.flow.unTest');
      // lecture déclarée : la fiche Codex dit la Condition d'accès authorée
      const { gate } = f.test;
      const sujet = `${deElide(who)}${precisionsDuJet(f.test, etats, cat)}${gate ? t('codex.flow.jetGate', { cond: humanizeCondition(gate, etats, false, cat) }) : ''}`;
      return t(f.test.opposed ? 'codex.flow.jetOppose' : f.test.interlocuteur ? 'codex.flow.jetDeLInterlocuteur' : f.test.chacun ? `codex.flow.jetChacun.${f.test.chacun}` as const : 'codex.flow.jet', { sujet, ok: humanizeFlow(f.reussite, etats, cat) || t('codex.flow.rien'), ko: humanizeFlow(f.echec, etats, cat) || t('codex.flow.rien') });
    }
    case 'choix': {
      return t(f.par ? 'codex.flow.choixDeLaCible' : 'codex.flow.choix', { chacun: f.chacunParmi ? t('codex.flow.choix.chacun', { groupes: groupesLabel(f.chacunParmi, cat) }) : '', invite: f.invite, options: optionsDites(f.options).map((o) => {
        const effet = o.flow ? humanizeFlow(o.flow, etats, cat) : '';
        return t(effet ? 'codex.flow.choix.option' : 'codex.flow.choix.option.muette', {
          label: o.label, effet,
          cout: o.cout ? t('codex.flow.choix.cout', { cout: libelleDuCout(o.cout, 'coutEnToutesLettres', cat) }) : '',
          prix: o.prix ? prixLisible(o.prix, cat) : '',
          quand: o.quand ? t('codex.flow.choix.quand', { cond: humanizeCondition(o.quand, etats, false, cat) }) : '',
        });
      }).join(' ; ') });
    }
    case 'repartition': return t('codex.flow.repartition', { ...repartitionDite(f, etats, cat), effet: f.effets ? humanizeFlow(f.effets, etats, cat) : t('codex.flow.repartition.effetsDuSort') });
    case 'pourChaque': {
      const faire = humanizeFlow(f.faire, etats, cat) || t('codex.flow.rien');
      return typeof f.qui === 'object' ? t('codex.flow.pourChaque.auChoix', { qui: adversairesAuChoixDits(f.qui.auChoix, cat), faire }) : t(f.aPortee ? 'codex.flow.pourChaque.aPortee' : 'codex.flow.pourChaque', { faire });
    }
    case 'quantite': return t('codex.flow.quantite', { invite: f.invite, min: humanizeFormula(f.min, cat), max: humanizeFormula(f.max, cat), puis: humanizeFlow(f.puis, etats, cat) || t('codex.flow.rien') });
    case 'repeter': return t('codex.flow.repeter', { n: humanizeFormula(f.fois, cat), faire: humanizeFlow(f.faire, etats, cat) || t('codex.flow.rien') });
  }
  return assertNever(f);
}

/** Une valeur liée lue par sa seule définition (`{tire, de}` → `de`) : le nom qui la lie est technique. PURE. */
const sansLeNomLie = (v: unknown): unknown => {
  if (Array.isArray(v)) return v.map(sansLeNomLie);
  if (!v || typeof v !== 'object') return v;
  if ('tire' in v && 'de' in v) return sansLeNomLie(v.de);
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, sansLeNomLie(x)]));
};

/** La part lue sur l'Entreprise du payeur, ou sur son établissement de la sorte nommée. ADE3 09 l.39 ; DSLF 060 l.15 */
export const partDeLEtablissement = ({ base, pct, sorte }: PartDeLEntreprise, cat: Catalogue): string =>
  sorte && base !== 'interet' ? t(`codex.flow.choix.prix.${base}.sorte`, { pct, sorte: refLabel('lieuxServices', sorte, undefined, cat) }) : t(`codex.flow.choix.prix.${base}`, { pct });

/** Le libellé de la marque `id` que déclare l'une des `sortes`. */
const marqueNommee = (sortes: readonly string[], id: string, cat: Catalogue): string =>
  garanti(sortes.map((sorte) => marqueDeLaSorte(sorte, id, cat)).find(Boolean), id, 'marque de la sorte').label;

/** Le prix d'un nœud `choix` en toutes lettres : son montant, ou la part de la base de l'Entreprise du
 *  payeur, et son payeur. MyEdO/game#5489 ; ADE3 09 l.39 ; ADE3 10 l.31 */
function prixLisible(prix: PrixDuChoix, cat: Catalogue): string {
  const payeur = libelleDeValeur(payeurSchema, prix.payeur);
  if (!prix.montant) return t('codex.flow.choix.prix', { montant: (prix.objets ?? []).flatMap((o) => ('objet' in o ? [t('opt.auCout.objet', { nombre: o.count, objet: refLabel('trappings', o.objet, undefined, cat) })] : [])).join(', '), payeur });
  if ('deLEntreprise' in prix.montant) return t('codex.flow.choix.prix', { montant: partDeLEtablissement(prix.montant.deLEntreprise, cat), payeur });
  const { valeur, note } = montantEnMonnaie(sansLeNomLie(prix.montant.brass) as Formula, cat);
  return t('codex.flow.choix.prix', { montant: `${valeur}${note}`, payeur });
}

/** Le libellé de la rangée `id` d'une table d'effets. PURE. ADE3 18 l.31 */
const libelleDeLaRangee = (id: string, cat: Catalogue): string => rangeesNommees(cat).find((r) => r.rangee.id === id)?.rangee.label ?? id;

/** Le libellé de la Source `id` d'une sorte d'Entreprise (`apporte.sources`). PURE. ADE3 15 l.27 ; ADE3 19 l.29 */
const sourceNommee = (id: string, cat: Catalogue): string =>
  sourcesDuCatalogue(cat).find((src) => src.id === id)?.label ?? id;

/** Le nom de l'effet durable `effet`, avec le Sort ou la Localisation qu'il désigne. HEPG 47 l.59 ; CRB 072 l.114-120 */
const effetDesigne = (effet: Extract<GameOp, { op: 'effetDurable' }>['effet'], surLeSort: { id: string } | undefined, cat: Catalogue, localisation?: Extract<GameOp, { op: 'effetDurable' }>['localisation']): string => {
  const nom = libelleDeValeur(effetDurableSchema, effet);
  return surLeSort ? t('codex.effetSurLeSort', { effet: nom, sort: refLabel('spells', surLeSort, undefined, cat) }) : localisation ? t('codex.effetALaLocalisation', { effet: nom, localisation: libelleDeValeur(hitLocationSchema, localisation) }) : nom;
};

/** La levée de l'effet que l'op `o` a posé : un Trait accordé retiré, un effet durable levé, une Maladresse ignorée
 *  consommée, une commission livrée. */
export function humanizeLevee(o: OpLevable, cat: Catalogue = catalogueDuProcessus()): string {
  switch (o.op) {
    case 'grantTrait': return t('codex.op.retraitDeTrait', { trait: traitLisible(o.trait, undefined, cat) });
    case 'effetDurable': return o.objet ? t('codex.op.retraitDEffetDurable.objet', { effet: libelleDeValeur(effetDurableSchema, o.effet), objet: refLabel('trappings', o.objet, undefined, cat) }) : t('codex.op.retraitDEffetDurable', { effet: effetDesigne(o.effet, o.surLeSort, cat) });
    case 'maladresseIgnoree': return t('codex.op.retraitDeMaladresseIgnoree');
    case 'premierCoupAmorti': return t('codex.op.retraitDePremierCoupAmorti');
    case 'reportDesBlessures': return t('codex.op.blessuresRendues');
    case 'loseTurn': return t('codex.op.tourRendu', { quoi: quoiDuTourPerdu(o) });
    case 'commission': return t('codex.op.retraitDeCommission');
  }
  return assertNever(o);
}

/** Le fragment qui dit pourquoi le repos ne rend aucune Blessure (`refusDeRecuperation`) : seul lecteur de
 *  `rest.refus.*`, que lisent le journal (`humanizeSansObjet`) et l'écran du repos (`hote/ecran.ts`). */
export const fragmentDeRecuperation = (motif: MotifDeRefusDeRecuperation): PlayerText => t(`rest.refus.${motif}`);

/** La phrase qu'une rune répète, à la suite de son alerte. DPG 34 l.271 */
const phraseRetenue = (phrase: PlayerText | undefined): string => (phrase === undefined ? '' : t('sansObjet.phraseRetenue', { phrase }));

/** La phrase joueur de la raison pour laquelle une op, un Effet, un événement tiré ou une étape est resté sans objet sur
 *  son sujet `name` (`RaisonSansObjet`) : la table UNIQUE que lisent le journal de l'hôte et les verdicts du noyau, patron
 *  de `humanizeRefus` ; une Durée de maladie inchangée n'y passe qu'aux verdicts, le journal la rédigeant par son fait
 *  (`texteDeDureeDeMaladie`, `hote/journal.ts`). */
export function humanizeSansObjet(r: RaisonSansObjet | FaitDeDureeDeMaladie, name: PlayerText, cat: Catalogue = catalogueDuProcessus()): string {
  if ('genre' in r) return t('rest.diseaseUnchanged', { name, disease: refLabel('maladies', { id: r.id }, undefined, cat) });
  return 'motif' in r ? sansObjetDuFlux(r, name, cat) : sansObjetDeLOp(r, name, cat);
}

/** Ce que la ligne « Tests » `test` d'un Talent donne, une phrase par Test visé ; `null` quand elle ne donne rien
 *  d'autre que son DR. CRB 021 l.5, l.514, l.530, l.680 */
export function humanizeDonneDuTest(test: EntreeDuDataset<'talents'>['test'] | undefined, etats: readonly EtatDeclare[], cat: Catalogue): string | null {
  const phrases = (test?.matches ?? []).flatMap((m) => (m.donne ? [t('codex.donneDuTest', {
    donne: libelleDeValeur(donneDuTalentSchema, m.donne),
    quoi: testSkillLabel(m, cat) ?? (m.menaceDeLInstance ? t('codex.donneDuTest.menaceDeLInstance') : refLabel('talents', { id: 'resistance', spec: m.menace }, undefined, cat)),
    precision: [
      ...(m.sauf ? [t('codex.donneDuTest.sauf')] : []),
      ...(m.contexte ? [libelleDeValeur(contexteDeTestSchema, m.contexte)] : []),
      ...(m.when ? [humanizeCondition(m.when, etats, false, cat)] : []),
      ...(m.apresLUsage ? [t('codex.donneDuTest.apresLUsage')] : []),
      ...(m.jusqua ? [t('codex.donneDuTest.jusqua', { difficulte: libelleDeDifficulte(m.jusqua, coeurDeLaPartie(cat)) })] : []),
    ].map((p) => `, ${p}`).join(''),
  })] : []));
  return phrases.length ? phrases.join(' ; ') : null;
}

/** Le libellé de la rangée d'intermède `rangee`, sinon l'Événement générique. LDB 22 l.5 */
export const libelleDeLEvenement = (rangee?: CodexTarget, cat: Catalogue = catalogueDuProcessus()): PlayerText =>
  rangee ? refLabel(rangee.category, { id: rangee.id }, undefined, cat) : t('if.eventGeneric');

/** La phrase d'une op restée sans objet (`humanizeSansObjet`). */
function sansObjetDeLOp(r: Extract<RaisonSansObjet, { op: string }>, name: PlayerText, cat: Catalogue): string {
  const psych = (id: string) => refLabel('psychologies', { id }, undefined, cat);
  switch (r.op) {
    case 'removeCondition': return r.etat ? t('op.sansPionDEtatARetirer', { name, cond: refLabel('etats', { id: r.etat }, undefined, cat) }) : t('op.sansEtatARetirer', { name });
    case 'condition': return t(r.magieSeule ? 'op.etatReserveALaMagie' : 'op.etatImmunise', { name, cond: refLabel('etats', { id: r.etat }, undefined, cat) });
    case 'indiceMod': return t('op.sansIndiceAChanger', { name, trait: refLabel('traits', r.trait, undefined, cat) });
    case 'removeTrait': return t('op.sansTraitARetirer', { name, trait: refLabel('traits', r.trait, undefined, cat) });
    case 'endPsych': return r.psych ? t('op.sansPsychologieAFinir', { name, psych: psych(r.psych) }) : t('op.sansInstanceDePsychologie', { name });
    case 'beginPsych': return r.immunisePar ? t('op.psychologieImmunisee', { name, psych: psych(r.psych), etat: psych(r.immunisePar) }) : t('op.sansPsychologieAPoser', { name, psych: psych(r.psych) });
    case 'transform': return t('op.dejaDansLaForme', { name });
    case 'endTransform': return t('op.horsDeLaForme', { name });
    case 'removePsychTrait': return t('op.sansPsychologieARetirer', { name });
    case 'rollMutation': return t('op.sansCorpsAMuter', { name });
    case 'freeReroll': return t('op.relancesAuPlafond', { name });
    case 'sinMod': return t('op.sansPecheARetirer', { name });
    case 'penitenceAchevee': return t('op.sansPenitenceDue', { name });
    case 'retirerLIvresse': return t('op.sansIvresseARetirer', { name });
    case 'consacrerLeCorps': return t('op.corpsDejaConsacre', { name });
    case 'ranimer': return t('op.sansMortARanimer', { name });
    case 'cureDisease': return t('op.sansMaladieAGuerir', { name });
    case 'cureCriticalWound': return t('op.sansCritiqueAGuerir', { name });
    case 'ouvrageEnCours': return t(`sansObjet.ouvrageEnCours.${r.cause}`, { name });
    case 'abregerLaFracture': return t('op.sansFractureAAbreger', { name });
    case 'reduceDiseaseDays': return t('rest.noDiseaseToBless', { name, ciblee: r.ciblee ? t('rest.fragTargeted') : '', benie: r.benie ? t('rest.fragAlreadyBlessed') : '' });
    case 'aideMedicale': return t('op.sansAideMedicaleAttendue', { name });
    case 'nourrir': return t(`sansObjet.nourrir.${r.cause}`, { name });
    case 'heal': return r.perdues ? t('op.sansSoinAApporter.exposition', { name, volet: t(`step.${r.perdues}`) }) : t('op.sansSoinAApporter', { name });
    case 'suppressSymptom': return t('op.sansInfectionATraiter', { name });
    case 'preventInfection': return t('op.sansCritiqueAPanser', { name });
    case 'convalescenceAbregee': return t('op.sansLesionAAbreger', { name });
    case 'leverLEffetDurable': return 'origine' in r
      ? t('op.sansEffetDOrigine', { name, objet: refLabel('trappings', { id: r.origine }, undefined, cat) })
      : 'sort' in r ? t('op.sansEffetDOrigine', { name, objet: refLabel('spells', { id: r.sort }, undefined, cat) })
      : t('op.sansEffetDurableALever', { name, effet: libelleDeValeur(effetDurableSchema, r.effet) });
    case 'augmentWeapon': return t('op.sansArmeAEnchanter', { name });
    case 'grantTalent': return t('op.talentAccorde.maximum', { name, talent: refLabel('talents', r.talent, undefined, cat) });
    case 'entrerEnCarriere': return t('op.carriereDejaSuivie', { name });
    case 'ouvrirLePassage': return t('op.sansPassageAOuvrir', { name });
    case 'effetDurable': return t('op.sansObjetAEnduire', { name, objet: refLabel('trappings', { id: r.objet }, undefined, cat) });
    case 'echecDExposition': return t('op.sansEchecDExposition', { name, volet: t(`step.${r.volet}`) });
    case 'damageArmour': return r.loc ? t('op.sansArmureAUser.localisation', { name, loc: HIT_LOCATION_LABELS[r.loc] }) : t(r.loc === null ? 'op.paSansLocalisation' : 'op.sansArmureAUser', { name });
    case 'suspendreLObjet': return t('op.rienASuspendre', { name });
    case 'taillerLObjet': return t('op.sansArmureARajuster', { name });
    case 'objetPerdu': case 'reparerUnObjet': case 'prixFeint': case 'horsDuMonde': case 'poserLEtatDeLObjet': case 'transformerLObjet': case 'prendreEnMain': case 'inapercu': return t('op.sansObjetVise', { name });
    case 'ap': return t('op.sansArmureARenforcer', { name });
    case 'suppressPsych': return t('op.sansPsychologieASuspendre', { name });
    case 'interruptFocus': return t('op.sansFocalisationAInterrompre', { name });
    case 'deitySkillMod': return t('op.modificateurDeCompetenceDivine.sansListe', { name });
    case 'oublierLeSort': return t(r.auHasard ? 'op.sortNonOublie.auHasard' : 'op.sortNonOublie', { name });
    case 'suppressTalents': return t('op.talentDuSortAbsent', { name });
    case 'perdreUnAcquis': return t('op.acquisAbsent', { name });
    case 'disarm': return r.fixee ? t('op.desarmementImmunise', { name, item: r.fixee.nom }) : t('op.desarmementVain', { name });
    case 'deityBan': case 'gardeDesCommandements': return t('op.interditDivin.sansDivinite', { name });
    case 'martyr': return t('op.martyrSansPretre', { name });
    case 'contractDisease': return t(`sansObjet.contagion.${r.cause}`, { name, maladie: refLabel('maladies', { id: r.maladie }, undefined, cat) });
    case 'commission': return t('eff.commissionSansPort', { label: name });
    case 'provisions': return t(r.suivi === 'vivres' ? 'eff.provisionsSansSuivi' : 'eff.eauSansSuivi');
    case 'equipage': return r.role === undefined ? t('sansObjet.equipageAuComplet', { name }) : t('sansObjet.equipageComplet', { name, role: refLabel('crewRoles', { id: r.role }, undefined, cat) });
    case 'jauge': {
      const jauge = refLabel('jauges', { id: r.jauge }, undefined, cat);
      return r.cause === 'nonTenue' ? t('sansObjet.jauge.nonTenue', { name, jauge }) : t(`sansObjet.jauge.${r.cause}`, { name, jauge, facteur: libelleDuFacteur(r.jauge, r.facteur, cat) });
    }
    case 'embuscadeDeRoute': return t('sansObjet.embuscadeSansRencontre', { name });
    case 'marcheDuPort': return t(r.cause === 'horsPort' ? 'sansObjet.marcheHorsPort' : 'sansObjet.marcheSansAutrePort', { name });
    case 'perilDeMer': return t('sansObjet.perilEvite', { name, peril: garanti(findSeaHazard(r.peril, cat), r.peril, 'péril en mer').label, par: r.evitePar });
    case 'navireHostile': return t('sv.hostilePasse', { label: name });
  }
  return assertNever(r);
}

/** Le libellé du facteur `facteur` de la jauge `jauge`, sinon son id. */
const libelleDuFacteur = (jauge: string, facteur: string, cat: Catalogue): string =>
  entreeDe('jauges', jauge, cat)?.facteurs.find((f) => f.id === facteur)?.label ?? facteur;

/** La phrase d'un Effet, d'un événement tiré ou d'une étape resté sans objet (`humanizeSansObjet`). */
function sansObjetDuFlux(r: Extract<RaisonSansObjet, { motif: string }>, name: PlayerText, cat: Catalogue): string {
  switch (r.motif) {
    case 'dispenseDuTest': return t('sansObjet.dispenseDuTest', { name, talent: refLabel('talents', { id: r.talent }, undefined, cat) });
    case 'soinMagiqueSeul': return t('sansObjet.soinMagiqueSeul', { name });
    case 'guerisonReservee': return t('sansObjet.guerisonReservee', { name });
    case 'sansRecuperation': return t('sansObjet.sansRecuperation', { name, raison: fragmentDeRecuperation(r.cause) });
    case 'critiqueEcartee':
      if (r.cause === 'relance' || r.cause === 'visee') return t(r.cause === 'relance' ? 'cf.critiqueRelance' : 'cf.critiqueVise', { name, critique: refLabel('rangeesDeCritiqueDeCoque', { id: r.rangee }, undefined, cat) });
      if (r.cause === 'inapplicable') return 'rangee' in r
        ? t('cf.critiqueSansObjet', { name, critique: refLabel('rangeesDeCritiqueDeCoque', { id: r.rangee }, undefined, cat), par: refLabel('rangeesDeCritiqueDeCoque', { id: r.par }, undefined, cat) })
        : t('cf.localisationSansObjet', { name, loc: refLabel('localisationsDeCoque', { id: r.localisation }, undefined, cat), vers: refLabel('localisationsDeCoque', { id: r.vers }, undefined, cat) });
      if (r.cause === 'armure' || r.cause === 'localisationAbsente') return t(r.cause === 'armure' ? 'cf.critiqueIgnoreParLArmure' : 'cf.critiqueLocalisationAbsente', { name, loc: locationLabel(r.localisation, r.forme) });
      return t(r.cause === 'immunite' ? 'cf.critiqueImmunite' : r.cause === 'sansTable' ? 'cf.coqueSansCritique' : r.cause === 'equipageEpargne' ? 'cf.equipageEpargne' : 'cf.critiquePremiereDuJour', { name });
    case 'vapeurPercee': return t('cf.vapeurPercee', { name, etat: refLabel('etats', { id: r.etat }, undefined, cat) });
    case 'etatEcarte': return t('cf.etatEcarteParLArmure', { name, loc: locationLabel(r.localisation, r.forme), etat: refLabel('etats', { id: r.etat }, undefined, cat) });
    case 'imparfaiteAbsorbee': return r.par ? t('sansObjet.imparfaiteEvitee', { name, source: libelleDeLEntite(r.par, cat) }) : t('cf.composanteAbsorbe', { name });
    case 'immuniteAuxSorts': return t('cf.immuniteAuxSorts', { name, spell: refLabel('spells', { id: r.sort }, undefined, cat) });
    case 'priereInterdite': return t('cf.priereInterdite', { name, spell: refLabel('spells', { id: r.sort }, undefined, cat) });
    case 'sortDejoue': return t('cf.sortDejoue', { name, spell: refLabel('spells', { id: r.sort }, undefined, cat) });
    case 'sortTropCourt': return t('cf.sortTropCourt', { name, spell: refLabel('spells', { id: r.sort }, undefined, cat) });
    case 'contactManque': return t('cf.contactManque', { name, spell: refLabel('spells', { id: r.sort }, undefined, cat) });
    case 'sortResiste': return t('cf.sortResiste', { name, spell: refLabel('spells', { id: r.sort }, undefined, cat) });
    case 'sortSousLeNi': return t('cf.resistanceALaMagieNI', { name, spell: refLabel('spells', { id: r.sort }, undefined, cat), dr: r.dr, ni: r.ni });
    case 'souffleSansType': return t('cf.souffleSansGenre', { name });
    case 'meteoConjuree': return t('eff.meteoConjuree', { name, what: t(r.volet === 'froid' ? 'eff.protectionDuFroid' : 'rf.heat') });
    case 'sortRenonce': return t('cf.sortRenonce', { spell: name });
    case 'zoneSansCible': return t('cf.zoneSansCible', { spell: name });
    case 'zoneSansPlace': return t('cf.zonePersiste', { spell: name });
    case 'invocationSansCase': return t(estContinue(r.echelle) ? 'summon.noRoom.libre' : 'summon.noRoom', { name });
    case 'invocationHorsRencontre': return t('sansObjet.invocationHorsRencontre', { name });
    case 'invocationSansRenfort': return t('summon.personne', { name, label: r.invoque });
    case 'intrusSignale': case 'graveurPrevenu': return t(`sansObjet.${r.motif}`, { name, objet: r.objet }) + phraseRetenue(r.phrase);
    case 'surpriseDejouee': return t('sansObjet.surpriseDejouee', { name, objet: r.objet }) + (r.nombre === undefined ? '' : t('sansObjet.surpriseDejouee.nombre', { n: r.nombre })) + phraseRetenue(r.phrase);
    case 'sansPersonneADesigner': return t('op.personneAbsente', { name });
    case 'cibleAcquiseAbsente': return t('op.cibleAcquiseAbsente', { name });
    case 'roleSansTitulaire': return t('sansObjet.roleSansTitulaire', { name, role: refLabel('crewRoles', { id: r.role }, undefined, cat) });
    case 'sansVolontaire': return t('eff.volontairesAucun', { question: name });
    case 'pillageSansCargaison': return t('sansObjet.pillageSansCargaison', { name });
    case 'passageConnu': return t('sansObjet.passageConnu', { name, peril: r.peril });
    case 'salissuresAuPire': return t('sansObjet.salissuresAuPire', { name, niveau: r.niveau });
    case 'bourseIntacte': return t('if.noPurseEvent');
    case 'extenuePendantLEtape': return t('sansObjet.extenuePendantLEtape', { name, activite: r.activite });
    case 'sansRumeurNeuve': return t('sansObjet.sansRumeurNeuve', { name });
    case 'marinSansFiche': return t('sansObjet.marinSansFiche', { name });
    case 'chuteSansDegat': return t('fall.jumpSafe', { name });
    case 'evenementDePortEcarte': return r.cause === 'relacheRefusee' ? t('sv.relacheRefusee', { label: name }) : t('sv.portTropGrand', { label: name, taille: r.tailleMax });
  }
  return assertNever(r);
}

/** Wrapper : effet de Flow rendu comme UNE phrase (majuscule initiale). Utilisé par `describe`. */
export function humanizeFlowSentence(f: Flow, etats: readonly EtatDeclare[], cat: Catalogue = catalogueDuProcessus()): string {
  return accorder(enTete(humanizeFlow(f, etats, cat)));
}

/** Ce qu'un Domaine compte autour du lanceur (`castBonus`), en français de joueur et en texte plat. */
export function humanizeCastBonus({ compte, rayon, tests, mod, dr, donne, isole }: NonNullable<EntreeDuDataset<'domains'>['castBonus']>, cat: Catalogue = catalogueDuProcessus()): string {
  const quoi = 'etat' in compte
    ? t('codex.castBonus.etat', { etat: refLabel('etats', { id: compte.etat }, undefined, cat) })
    : compte.groupes.map(({ groupe, pour }) => {
      const nom = refLabel('groups', groupe, undefined, cat);
      return pour ? t('codex.castBonus.pour', { pour, groupe: nom }) : t('codex.castBonus.un', { groupe: nom });
    }).join(t('codex.ou'));
  const gain = donne ? t('codex.castBonus.avantage') : dr === undefined ? avecSigne(mod ?? 0) : t('codex.castBonus.dr', { dr: avecSigne(dr) });
  return [
    t(donne ? 'codex.castBonus.des' : 'codex.castBonus', { gain, quoi, rayon: deFormule(rayon, cat) }) + (tests ? t('codex.castBonus.tests', { tests: tests.map((test) => libelleDeValeur(testDeFouleSchema, test)).join(', ') }) : ''),
    ...(isole ? [t('codex.castBonus.isole', { dr: avecSigne(isole) })] : []),
  ].join(' ; ');
}

/** Un nombre, ou le nom des Points de Péché du lanceur. MDG 10 l.284 */
const nombreOuPeche = (v: number | object): string => (typeof v === 'number' ? String(v) : t('codex.miscast.sinPoints'));

/** Le libellé du palier de la jauge `jauge` au score `score`, sinon ce score. */
const palierDuScore = (jauge: string, score: number, cat: Catalogue): string =>
  palierDeLaJauge(jaugeDuCatalogue(jauge, cat), score)?.label ?? String(score);
