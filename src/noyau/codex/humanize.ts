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
 * Il rend aussi la raison pour laquelle une op est restée sans objet (`humanizeSansObjet`) et celle d'un refus
 * (`humanizeRefus`) : une phrase nommée, sujet compris, et non un fragment de logique authorée.
 */
import { INDICE_TEMPLATE } from '../../engine/indiceDeLInstance';
import { dureeEnJours } from '../../engine/clock';
import { avecSigne } from '../../lib/avecSigne';
import { libelleEffet, type Flow } from '../../data/schemas/defs-scenes/effets';
import type { Condition, EffectOp, PartySelector } from '../../engine/flowCore';
import { libelleDeValeur } from '../../data/schemas/grammaire/meta';
import {
  armeAdverseSchema,
  marqueurDeGroupeSchema,
  attackKindSchema,
  contexteDeTestSchema,
  effetDurableSchema,
  familleDEnginSchema,
  favorLevelSchema,
  genreDArmeSchema,
  posteDeRecompenseSchema,
  symptomSeveritySchema,
  acteDeDeverrouillageSchema,
} from '../../data/schemas/grammaire/valeurs';
import {
  armourBypassCategorieSchema,
  capaciteDeCombatSchema,
  domaineDuChaosSchema,
  loseTurnWhatSchema,
  ressourceDeDestinSchema,
  tablesDeCiblesSchema,
  zoneShapeSchema,
} from '../../data/schemas/grammaire/mecanique';
import { type ActorRef, type CompareOp, type CompareSubject } from '../../engine/flowCore';
import {
  DIFFICULTE_DE_LA_GARDE_PAR_FM,
  type GameOp,
  type Formula,
  type PerSL,
  type FormuleSansTirage,
  type RaisonSansObjet,
  type ResolveWindow,
} from '../../engine/ops';
import type { FaitDeDureeDeMaladie, OpAppliquee, OpLevable } from '../../engine/faits';
import type { QuoiRefuse, RaisonDuRefus, RaisonDuRefusDePose } from '../../engine/journal';
import type { Camp, Relation } from '../../engine/relations';
import {
  CATEGORY_BY_SOURCE_KIND,
  CHAR_LABELS,
  libelleDeDifficulte,
  HIT_LOCATION_LABELS,
  montantAffiche,
  type CharKey,
  type ArmourBypass,
  type EffectSource,
  locationLabel,
} from '../../engine/types';
import type { MotifDeRefusDeRecuperation } from '../../engine/rest';
import { formatWardSave, traitLisible } from '../../engine/traits/dispatch';
import { giveTrappingLabel } from '../../engine/items';
import { retraitsDits } from '../../engine/weaponDamage';
import { cibleDeRef, libelleDePsy } from '../../engine/psych/ciblage';
import { libelleDuTraitOctroye } from '../../engine/psych/opsPsy';
import { formatMoney, fromBrass, libelleDEchelon, libelleDuStatut, toMoney } from '../../engine/money';
import { formatDice, formatEffetSigne } from '../../engine/dice';
import { axesImposes, seaWeatherLabel } from '../../engine/seaWeather';
import { shipLocationLabel } from '../../engine/shipCritical';
import { findSeaHazard, findWhirlpool } from '../../engine/seaPerils';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { libelleDeLaFermeture } from '../libelles';
import { coeurDeLaPartie, entreeDe, regle, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { sourcesDuCatalogue } from '../../engine/croissances';
import { careerLabelFor, qualityRefLabel, refLabel, testSkillLabel } from '../../data/schemas/catalogue/libelles';
import { findFallTable } from '../../data/schemas/catalogue/shipCriticals';
import { effectTableDie, findEffectTableById, rangeesNommees } from '../../data/schemas/catalogue/effectTables';
import { deDeTirageDe } from '../../data/schemas/rangees';
import { facesDuDe, fourchette } from '../../engine/tables';
import { deElide, enTete, pluriel, t, type MsgKey } from '../../i18n';
import type { NomDeDonnee, PlayerText } from '../../i18n/playerText';
import { garanti } from '../../lib/garanti';
import type { EtatDeclare } from '../../data/schemas/defs-scenes/formes-d-etat';
import { libelleDEtat } from './libellesNarratifs';
import { enteteDEffetDeclenche } from './triggerLabels';
import { attitudeSchema, type Relation as RelationDeFaction } from '../../data/schemas/grammaire/faction';
import { payeurSchema, type PrixDuChoix, type TenantDesigne } from '../../data/schemas/grammaire/mecanique';
import type { RefDeLieuEcrite } from '../../data/schemas/grammaire/lieu';
import { libelleDElan } from '../../engine/elan';
import { focusWindLabel } from '../../engine/magic';
import { estActeDuCorps, type ActeDuCorps } from '../../engine/healing';
import { dataLabel } from '../../data/schemas/dataLabel';

function assertNever(x: never): never {
  throw new Error(`humanize: cas non couvert — ${JSON.stringify(x)}`);
}

/** Le nom de l'entité `e`, le libellé de sa donnée (`CATEGORY_BY_SOURCE_KIND`). */
export const libelleDeLEntite = (e: EffectSource, cat: Catalogue = catalogueDuProcessus()): PlayerText => refLabel(CATEGORY_BY_SOURCE_KIND[e.kind], { id: e.id }, undefined, cat);

/** Nom d'affichage d'un État nommé, en *italique* (convention des desc : `*Hémorragique*`). */
const stateItal = (id: string, cat: Catalogue): string => `*${refLabel('etats', { id }, undefined, cat)}*`;
const whoLabel = (w: ActorRef): string => t(w === 'caster' ? 'codex.qui.lanceur' : 'codex.qui.cible');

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

/** Le Trait OCTROYÉ (`grantTrait`) lisible : `traitLisible` de sa pose, un Indice formulé rendu par `formule`
 *  (omis sans elle), une Cible tirée par la table qui la tire. SEUL rendu d'un octroi : Codex, résumé
 *  d'éditeur, puces. */
export function traitOctroyeLisible(o: Extract<GameOp, { op: 'grantTrait' }>, formule: ((f: FormuleSansTirage, cat: Catalogue) => string) | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): string {
  const { value, ...pose } = o.trait;
  const nombre = typeof value === 'number';
  const indice = value === undefined || nombre || !formule ? '' : ` ${formule(value, cat)}`;
  const table = o.cible && libelleDeValeur(tablesDeCiblesSchema, o.cible.table.id);
  const cible = o.cible ? ` ${t(o.cible.pick > 1 ? 'codex.trait.cibleTireeFois' : 'codex.trait.cibleTiree', { table: table!, pick: o.cible.pick })}` : '';
  return `${traitLisible(nombre ? { ...pose, value } : pose, undefined, cat)}${indice}${cible}`;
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

/** Accord réel singulier/pluriel d'un compte — `Formula` non littérale (dé, bonus…) accorde au
 *  pluriel (jamais garanti « un » à l'affichage). Jamais le pluriel-code « (s) ». */
export const plural = (n: unknown, singular: string, pluralForm: string): string => (n === 1 ? singular : pluralForm);

/** DURÉE PROPRE d'une op à trois échelles exclusives (`condition`, `charMod` — `durationFromOp`,
 *  engine/ops) : « 3 heures », « 1 minute », « 2 Rounds » ; `undefined` sans durée propre (celle du
 *  contexte). SOURCE UNIQUE de la pastille (`opRows`) et du résumé d'atelier (`opSummary`). */
export function dureePropre(o: { durationRounds?: Formula; durationMinutes?: Formula; durationHours?: Formula; durationDays?: Formula }, cat: Catalogue = catalogueDuProcessus()): string | undefined {
  const echelle = (f: Formula | undefined, un: MsgKey, plusieurs: MsgKey) => (f != null ? `${humanizeFormula(f, cat)} ${plural(f, t(un), t(plusieurs))}` : undefined);
  return echelle(o.durationRounds, 'codex.unite.round', 'codex.unite.rounds') ?? echelle(o.durationMinutes, 'codex.unite.minute', 'codex.unite.minutes') ?? echelle(o.durationHours, 'codex.unite.heure', 'codex.unite.heures') ?? echelle(o.durationDays, 'codex.unite.jour', 'codex.unite.jours');
}

/** PLANCHER d'un `charMod` (EDO 11 l.190) : « min 10 », `undefined` sans plancher. SOURCE UNIQUE de la
 *  pastille (`opRows`) et du résumé d'atelier (`opSummary`). */
export const plancher = (o: { min?: number }): string | undefined => (o.min != null ? t('codex.plancher', { min: o.min }) : undefined);

/** Fragment « pendant <durée propre> » d'une op qui en porte une (`dureePropre`). */
const pendant = (o: Parameters<typeof dureePropre>[0], cat: Catalogue): string => {
  const duree = dureePropre(o, cat);
  return duree ? ` ${t('codex.pendant', { duree })}` : '';
};

/** Fragment de l'échéance qu'une op déclare en donnée : la fin du prochain Tour de son auteur, sinon sa durée propre. */
const echeance = (o: { durationRounds?: Formula; jusquALaFinDuProchainTour?: true }, cat: Catalogue): string =>
  (o.jusquALaFinDuProchainTour ? ` ${t('codex.op.auProchainTour')}` : pendant(o, cat));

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
  if ('bonusOf' in f) return t('codex.f.bonusOf', { car: deElide(CHAR_LABELS[f.bonusOf]) });
  if ('charOf' in f) return t('codex.f.charOf', { car: CHAR_LABELS[f.charOf] });
  if ('dice' in f) return formatDice(f.dice);
  if ('rolled' in f) return t('codex.f.rolled');
  if ('indiceOf' in f) return t('codex.f.indiceOf');
  if ('stacks' in f) return t('codex.f.stacks');
  if ('engagedAdvantageGap' in f) return libelleDElan('formuleEcartEngage', undefined, cat);
  if ('woundsDealt' in f) return t('codex.f.woundsDealt');
  if ('blessuresMax' in f) return t('codex.f.blessuresMax');
  if ('corruption' in f) return t('codex.f.corruption');
  if ('paPortes' in f) return t('codex.f.paPortes');
  if ('paDuBouclier' in f) return t('codex.f.paDuBouclier');
  if ('tailleDuLieu' in f) return t('codex.f.tailleDuLieu');
  if ('surLaCible' in f) return t('codex.f.surLaCible', { valeur: formuleEnMots(f.surLaCible, regles, cat) });
  if ('misHorsDeCombat' in f) return f.victime === undefined ? t('codex.f.misHorsDeCombat') : t('codex.f.misHorsDeCombat.victime', { victime: f.victime });
  if ('tailleDuNavire' in f) return t('codex.f.tailleDuNavire');
  if ('valeurCargaison' in f) return t('codex.f.valeurCargaison');
  if ('bareme' in f) {
    const poste = libelleDeValeur(posteDeRecompenseSchema, f.bareme);
    return f.valeur === undefined ? t('codex.f.bareme', { poste }) : t('codex.f.bareme.valeur', { poste, valeur: f.valeur });
  }
  if ('sl' in f) return t(f.sl === 'incantation' ? 'codex.f.slIncantation' : 'codex.f.sl');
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

/** Nom du membre d'une comparaison (donnée fixe / valeur d'État / Caractéristique / Compétence) rattaché à son acteur. */
function subjectNoun(s: CompareSubject, cat: Catalogue): string {
  const who = whoLabel(s.who);
  if ('condition' in s) return t('codex.sujet.etats', { etat: stateItal(s.condition, cat), qui: who });
  if ('characteristic' in s) return t(s.bonus ? 'codex.sujet.bonus' : 'codex.sujet.car', { car: CHAR_LABELS[s.characteristic], qui: who });
  if ('skill' in s) return t('codex.sujet.competence', { competence: refLabel('skills', s.skill, undefined, cat), qui: who });
  const FIELD: Record<typeof s.field, string> = {
    woundsCurrent: 'les PB', woundsMax: 'les PB maximum', size: 'la Taille', cranDeTaille: 'le cran de Taille', advantage: "l'Avantage", blessuresRecues: 'les Blessures reçues de la touche',
    armureDuCorps: "l'Armure portée au corps", meilleureArme: 'les Dégâts de la meilleure arme', armesAPoudre: 'les armes à poudre portées', joursSansManger: 'les jours sans manger',
  };
  return t('codex.sujet.champ', { champ: FIELD[s.field], qui: who });
}

/** Comparaison NATURELLE — cas privilégié « porte / ne porte pas l'État X » quand le sujet est un État. */
function comparePhrase(c: Extract<Condition, { kind: 'compare' }>, neg: boolean, cat: Catalogue): string {
  const who = whoLabel(c.subject.who);
  if ('condition' in c.subject && typeof c.value === 'number') {
    const holds = (c.op === '>=' || c.op === '>') && c.value >= 1;
    const absent = (c.op === '==' && c.value === 0) || (c.op === '<' && c.value <= 1);
    if (holds || absent) {
      const carries = holds !== neg; // « porte » vrai si (seuil de présence) XOR négation
      return t(carries ? 'codex.cmp.porte' : 'codex.cmp.nePortePas', { qui: who, etat: stateItal(c.subject.condition, cat) });
    }
  }
  const rhs = typeof c.value === 'number' ? String(c.value) : 'tire' in c.value ? t('codex.f.tire', { nom: c.value.tire }) : subjectNoun(c.value, cat);
  return `${subjectNoun(c.subject, cat)} ${opWord(c.op, neg)} ${rhs}`;
}

/** Fenêtre horaire lisible (« entre 06:00 et 18:00 »). */
function timePhrase(w: { afterHour?: number; afterMinute?: number; beforeHour?: number; beforeMinute?: number }): string {
  const pad = (n?: number) => String(n ?? 0).padStart(2, '0');
  const a = w.afterHour != null ? `${pad(w.afterHour)}:${pad(w.afterMinute)}` : null;
  const b = w.beforeHour != null ? `${pad(w.beforeHour)}:${pad(w.beforeMinute)}` : null;
  return a && b ? t('codex.heure.entre', { a, b }) : a ? t('codex.heure.apres', { a }) : b ? t('codex.heure.avant', { b }) : t('codex.heure.toute');
}

/** Sujets d'acteur (`whoLabel`) susceptibles de se répéter en tête de clauses conjointes. */
const clauseSubjects = (): string[] => [whoLabel('caster'), whoLabel('target')];

/** Dédoublonne le sujet répété en tête de clauses jointes : « la cible est un adversaire ET la cible ne
 *  possède pas … » → « … ET ne possède pas … ». Ne retire le sujet que si la clause ET sa précédente
 *  partagent EXACTEMENT le même sujet en tête (sûreté grammaticale : sinon on conserve le sujet). */
function dedupSubjects(parts: string[]): string[] {
  return parts.map((p, i) => {
    if (i === 0) return p;
    const subj = clauseSubjects().find((s) => p.startsWith(`${s} `) && parts[i - 1].startsWith(`${s} `));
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

/** La faction `f` par son libellé au catalogue `cat`. */
const factionEcrite = (f: { id: string }, cat: Catalogue): string => refLabel('factions', f, undefined, cat);

/** Le tenant que désigne `d`, sous `cat` ; un héros par le libellé de son état de campagne (`etat`). */
function tenantEcrit(d: TenantDesigne, etat: (id: string) => string, cat: Catalogue): string {
  if ('faction' in d) return t('codex.tenant.faction', { faction: factionEcrite(d.faction, cat) });
  if ('heros' in d) return t('codex.tenant.heros', { etat: etat(d.heros.etat) });
  if ('pnj' in d) return t('codex.tenant.pnj', { pnj: d.pnj.id });
  return t('codex.tenant.compagnie');
}

/** Ce que pense une faction de la faction de `r`, sous `cat`. */
const relationEcrite = (r: RelationDeFaction, cat: Catalogue): { envers: string; attitude: string } =>
  ({ envers: factionEcrite(r.faction, cat), attitude: libelleDeValeur(attitudeSchema, r.attitude) });

/** Condition en clause NATURELLE. `neg` porte la négation (poussée dans la feuille — « ne possède pas … »,
 *  De Morgan sur `all`/`any` — au lieu d'un « NON( … ) » d'atelier). SOURCE UNIQUE joueur des Conditions.
 *  `etats` : les états de campagne qui libellent `etat` et `who: { etat }` (#2539), fournis par l'appelant. */
export function humanizeCondition(c: Condition, etats: readonly EtatDeclare[], neg = false, cat: Catalogue = catalogueDuProcessus()): string {
  const who = (r: ActorRef) => whoLabel(r);
  const sujetDuGroupe = (w: PartySelector | undefined): string =>
    w === 'all' ? t('codex.groupe.tous') : typeof w === 'object' ? t('codex.groupe.designe', { etat: libelleDEtat(etats, w.etat) }) : t('codex.groupe.un');
  switch (c.kind) {
    case 'always': return t(neg ? 'codex.c.jamais' : 'codex.c.toujours');
    case 'flag': return t(neg ? 'codex.c.flag.non' : 'codex.c.flag', { expr: c.expr });
    case 'time': return neg ? t('codex.c.time.non', { creneau: timePhrase(c.window) }) : timePhrase(c.window);
    case 'hasItem': {
      const label = refLabel('trappings', c.objet, undefined, cat);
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
    case 'compare': return comparePhrase(c, neg, cat);
    case 'slThreshold': {
      const v = c.value;
      const valeur = typeof v === 'number' ? v : `${v.factor !== undefined && v.factor !== 1 ? `${v.factor} × ` : ''}${subjectNoun(v, cat)}`;
      return t('codex.c.slThreshold', { op: opWord(c.op, neg), valeur });
    }
    case 'maladresse': return t(neg ? 'codex.c.maladresse.non' : 'codex.c.maladresse');
    case 'activitesDuGroupe':
      if (c.who) return t(neg ? 'codex.c.activitesDuHeros.non' : 'codex.c.activitesDuHeros', { sujet: sujetDuGroupe(c.who), n: c.atLeast });
      return t(neg ? 'codex.c.activitesDuGroupe.non' : 'codex.c.activitesDuGroupe', { n: c.atLeast });
    case 'location': return t(neg ? 'codex.c.location.non' : 'codex.c.location', { loc: HIT_LOCATION_LABELS[c.is] });
    case 'attackKind': return t(neg ? 'codex.c.attackKind.non' : 'codex.c.attackKind', { type: libelleDeValeur(attackKindSchema, c.is) });
    case 'armeAdverse': return t(neg ? 'codex.c.armeAdverse.non' : 'codex.c.armeAdverse', { arme: libelleDeValeur(armeAdverseSchema, c.is) });
    case 'armeDuGroupe': return t(neg ? 'codex.c.armeDuGroupe.non' : 'codex.c.armeDuGroupe', { arme: libelleDeValeur(marqueurDeGroupeSchema, c.marqueur) });
    case 'startleCause': return t(neg ? 'codex.c.startleCause.non' : 'codex.c.startleCause', { cause: t(c.is === 'noise' ? 'codex.c.startleCause.bruit' : 'codex.c.startleCause.magie') });
    case 'woundsDealt': return t('codex.c.woundsDealt', { op: opWord(c.op, neg), valeur: c.value });
    case 'engagedAdvantageGap': return libelleDElan('ecartEngage', { op: opWord(c.op, neg), valeur: c.value }, cat);
    case 'engagedAdvantageLead': return libelleDElan('avanceEngagee', { op: opWord(c.op, neg), valeur: c.value }, cat);
    case 'foeInLoS': return t(neg ? 'codex.c.foeInLoS.non' : 'codex.c.foeInLoS');
    case 'cibleEnVue': return t(neg
      ? (c.hostiles ? 'codex.c.cibleEnVue.hostile.non' : 'codex.c.cibleEnVue.non')
      : (c.hostiles ? 'codex.c.cibleEnVue.hostile' : 'codex.c.cibleEnVue'));
    case 'hiddenFromFoes': return t(neg ? 'codex.c.hiddenFromFoes.non' : 'codex.c.hiddenFromFoes');
    case 'engaged': return t(neg ? 'codex.c.engaged.non' : 'codex.c.engaged');
    case 'aBougeOuAgi': return t(neg ? 'codex.c.aBougeOuAgi.non' : 'codex.c.aBougeOuAgi');
    case 'elanEnJeu': return t(neg ? 'codex.c.elanEnJeu.non' : 'codex.c.elanEnJeu');
    case 'horsDeSonTerrain': return t(neg ? 'codex.c.horsDeSonTerrain.non' : 'codex.c.horsDeSonTerrain');
    case 'etapeEnSaisonFroide': return t(neg ? 'codex.c.etapeEnSaisonFroide.non' : 'codex.c.etapeEnSaisonFroide');
    case 'allieAuContact': return t(neg ? 'codex.c.allieAuContact.non' : 'codex.c.allieAuContact', { tel: humanizeCondition(c.tel, etats, false, cat) });
    case 'testDAction': return t(neg ? 'codex.c.testDAction.non' : 'codex.c.testDAction', { action: refLabel('actions', c.action, undefined, cat) });
    case 'crewTest': return t(neg ? 'codex.c.crewTest.non' : 'codex.c.crewTest');
    case 'roundDeCombat': return t(neg ? 'codex.c.roundDeCombat.non' : 'codex.c.roundDeCombat');
    case 'nearestFoe': return t('codex.c.nearestFoe', { op: opWord(c.op, neg), valeur: c.value });
    case 'capability': return `${t(neg ? 'codex.c.capability.non' : 'codex.c.capability', { qui: who(c.who), id: libelleDeValeur(capaciteDeCombatSchema, c.id) })}${c.value != null ? ` (${c.op ?? '>='} ${c.value})` : ''}`;
    case 'relation': return t(neg ? 'codex.c.relation.non' : 'codex.c.relation', { qui: who(c.who), rel: REL_PLAYER[c.is] });
    case 'has': {
      const qui = who(c.who);
      if (c.what === 'talent') return t(neg ? 'codex.c.has.talent.non' : 'codex.c.has.talent', { qui, nom: refLabel('talents', c.ref, undefined, cat) });
      if (c.what === 'trait') return t(neg ? 'codex.c.has.trait.non' : 'codex.c.has.trait', { qui, nom: refLabel('traits', { id: c.ref.id }, undefined, cat) });
      if (c.what === 'psych') return t(neg ? 'codex.c.has.psych.non' : 'codex.c.has.psych', { qui, nom: refLabel('psychologies', { id: c.ref.id }, undefined, cat) });
      if (c.what === 'immunity') return t(neg ? 'codex.c.has.immunity.non' : 'codex.c.has.immunity', { qui, nom: refLabel('damageTypes', c.ref, undefined, cat) });
      return t(neg ? 'codex.c.has.group.non' : 'codex.c.has.group', { qui, nom: refLabel('groups', { id: c.ref.id }, undefined, cat) });
    }
    case 'casterChaosDomain': return t(neg ? 'codex.c.casterChaosDomain.non' : 'codex.c.casterChaosDomain', { dieu: libelleDeValeur(domaineDuChaosSchema, c.is) });
    case 'visiblePassive': return t(neg ? 'codex.c.visiblePassive.non' : 'codex.c.visiblePassive', { qui: who(c.who) });
    case 'navire': return t(neg ? 'codex.c.navire.non' : 'codex.c.navire', { qui: who(c.who) });
    case 'immunitePsychologique': return t(neg ? 'codex.c.immunitePsychologique.non' : 'codex.c.immunitePsychologique', { qui: who(c.who) });
    case 'skill': {
      const sujet = sujetDuGroupe(c.who);
      return `${t(neg ? 'codex.c.skill.non' : 'codex.c.skill', { sujet, nom: refLabel('skills', { id: c.id, spec: c.spec }, undefined, cat) })}${c.advances ? ` (≥${c.advances})` : ''}`;
    }
    case 'talent': return t(neg ? 'codex.c.talent.non' : 'codex.c.talent', { sujet: sujetDuGroupe(c.who), nom: refLabel('talents', { id: c.id, spec: c.spec }, undefined, cat) });
    case 'career': return t(neg ? 'codex.c.career.non' : 'codex.c.career', { sujet: sujetDuGroupe(c.who), nom: refLabel('careers', { id: c.id }, undefined, cat) });
    case 'species': return t(neg ? 'codex.c.species.non' : 'codex.c.species', { sujet: sujetDuGroupe(c.who), nom: refLabel('especes', { id: c.id }, undefined, cat) });
    case 'classeDeCarriere': {
      const cle = c.depuis === 'toujours'
        ? (neg ? 'codex.c.classeDeCarriere.toujours.non' : 'codex.c.classeDeCarriere.toujours')
        : (neg ? 'codex.c.classeDeCarriere.non' : 'codex.c.classeDeCarriere');
      return t(cle, { sujet: sujetDuGroupe(undefined), classes: c.classes.map((id) => refLabel('classes', { id }, undefined, cat)).join(t('codex.ou')) });
    }
    case 'expertConnu': return t(neg ? 'codex.c.expertConnu.non' : 'codex.c.expertConnu', { sujet: sujetDuGroupe(undefined) });
    case 'effetDurable': return t(neg ? 'codex.c.effetDurable.non' : 'codex.c.effetDurable', { sujet: sujetDuGroupe(undefined), effet: libelleDeValeur(effetDurableSchema, c.id) });
    case 'status': {
      const cle = c.carriere === 'entree' ? (neg ? 'codex.c.status.entree.non' : 'codex.c.status.entree') : (neg ? 'codex.c.status.non' : 'codex.c.status');
      return t(cle, { sujet: sujetDuGroupe(c.who), statut: libelleDuStatut(c.atLeast) });
    }
    case 'tenant': return t(neg ? 'codex.c.tenant.non' : 'codex.c.tenant', { lieu: lieuEcrit(c.lieu), tenant: tenantEcrit(c.tenant, (id) => libelleDEtat(etats, id), cat) });
    case 'dirigeant': return t(neg ? 'codex.c.dirigeant.non' : 'codex.c.dirigeant', { lieu: lieuDeLaConditionEcrit(c.lieu) });
    case 'presente': return t(neg ? 'codex.c.presente.non' : 'codex.c.presente', { faction: factionEcrite(c.faction, cat), lieu: lieuEcrit(c.lieu) });
    case 'attitude': return t(neg ? 'codex.c.attitude.non' : 'codex.c.attitude', { faction: factionEcrite(c.faction, cat), ...relationEcrite(c.relation, cat) });
    case 'position': return t(neg ? 'codex.c.position.non' : 'codex.c.position', { lieu: lieuEcrit(c.lieu) });
    case 'etablissements': return t(c.enFonction ? (neg ? 'codex.c.etablissements.enFonction.non' : 'codex.c.etablissements.enFonction') : (neg ? 'codex.c.etablissements.non' : 'codex.c.etablissements'), { lieu: lieuDeLaConditionEcrit(c.lieu), min: c.min, sortes: c.sortes.map((id) => refLabel('lieuxServices', { id }, undefined, cat)).join(t('codex.ou')) });
    case 'croissance': {
      const valeurs = { lieu: lieuDeLaConditionEcrit(c.lieu), croissance: refLabel('croissances', c.croissance, undefined, cat), palier: c.palier ?? '' };
      return c.palier === undefined
        ? t(neg ? 'codex.c.croissance.non' : 'codex.c.croissance', valeurs)
        : t(neg ? 'codex.c.croissance.palier.non' : 'codex.c.croissance.palier', valeurs);
    }
    case 'ravitaillement': return t(neg ? 'codex.c.ravitaillement.non' : 'codex.c.ravitaillement', { lieu: lieuDeLaConditionEcrit(c.lieu), min: c.min });
    case 'contenanceAFlot': return t(neg ? 'codex.c.contenanceAFlot.non' : 'codex.c.contenanceAFlot', { min: c.min });
    case 'interlude': return t(neg ? 'codex.c.interlude.non' : 'codex.c.interlude');
    case 'mecene': return t(neg ? 'codex.c.mecene.non' : 'codex.c.mecene', { lieu: lieuDeLaConditionEcrit(c.lieu) });
    case 'mouvementDuGroupe': return t('codex.c.mouvementDuGroupe', { op: opWord(c.op, neg), valeur: c.value });
    case 'groupeEnSelle': return t(neg ? 'codex.c.groupeEnSelle.non' : 'codex.c.groupeEnSelle');
    case 'faveurDue': {
      const niveaux = c.niveaux.map((n) => libelleDeValeur(favorLevelSchema, n)).join(t('codex.ou'));
      return c.continent
        ? t(neg ? 'codex.c.faveurDue.continent.non' : 'codex.c.faveurDue.continent', { niveaux })
        : t(neg ? 'codex.c.faveurDue.non' : 'codex.c.faveurDue', { niveaux });
    }
    case 'gereUneEntreprise': return (c.expansee
      ? t(neg ? 'codex.c.gereUneEntreprise.expansee.non' : 'codex.c.gereUneEntreprise.expansee')
      : t(neg ? 'codex.c.gereUneEntreprise.non' : 'codex.c.gereUneEntreprise'))
      + (c.sorte ? t('codex.c.gereUneEntreprise.sorte', { sorte: refLabel('lieuxServices', c.sorte, undefined, cat) }) : '');
    case 'devoirDIntermede': return t(neg ? 'codex.c.devoirDIntermede.non' : 'codex.c.devoirDIntermede');
    case 'blocus': return t(neg ? 'codex.c.blocus.non' : 'codex.c.blocus', { lieu: lieuDeLaConditionEcrit(c.lieu) });
    case 'jungle': return t(neg ? 'codex.c.jungle.non' : 'codex.c.jungle', { lieu: lieuDeLaConditionEcrit(c.lieu) });
    case 'grief': return c.detenu
      ? t(neg ? 'codex.c.grief.detenu.non' : 'codex.c.grief.detenu', { faction: factionEcrite(c.lese, cat) })
      : t(neg ? 'codex.c.grief.non' : 'codex.c.grief', { faction: factionEcrite(c.lese, cat) });
    case 'regle': return t(neg ? 'codex.c.regle.non' : 'codex.c.regle', { regle: refLabel('reglesOptionnelles', c.regle, undefined, cat), valeur: String(c.valeur) });
    // De Morgan : NON(A ET B) = (NON A) OU (NON B) ; NON(A OU B) = (NON A) ET (NON B).
    case 'all': return c.of.length ? dedupSubjects(c.of.map((x) => humanizeCondition(x, etats, neg, cat))).join(t(neg ? 'codex.ou' : 'codex.et')) : t(neg ? 'codex.c.jamais' : 'codex.c.toujours');
    case 'any': return c.of.length ? dedupSubjects(c.of.map((x) => humanizeCondition(x, etats, neg, cat))).join(t(neg ? 'codex.et' : 'codex.ou')) : t(neg ? 'codex.c.toujours' : 'codex.c.jamais');
    case 'not': return humanizeCondition(c.of, etats, !neg, cat);
  }
  return assertNever(c);
}

// ---------------------------------------------------------------------------
// GameOp
// ---------------------------------------------------------------------------

const ATTR_LABEL = { wounds: 'Blessures', fortune: 'Chance', resolve: 'Détermination' } as const;
/** Libellé JOUEUR du volet matériau d'`armourPierce.bypass` (LDB 62 l.270) — `undefined`/nombre = pas de volet matériau. */
const armourBypassCatLabel = (b: ArmourBypass | undefined): string | undefined =>
  typeof b === 'string' ? libelleDeValeur(armourBypassCategorieSchema, b) : undefined;

/** Libellé joueur de l'échelle `PerSL` avant la résolution du jet. LDB 21 l.54 */
export function humanizePerSL(p: PerSL): string {
  const pas = p.every > 1 ? `${p.every} DR` : 'DR';
  return t(p.onFailure ? 'codex.parDR.echec' : p.de === 'incantation' ? 'codex.parDR.incantation' : 'codex.parDR', { n: avecSigne(p.amount), pas });
}

/** Les mètres qu'une poussée ou une téléportation gagne par DR (`perSL`), ou rien. */
function distanceParDR(o: Extract<GameOp, { op: 'push' | 'teleport' }>, cat: Catalogue): string {
  if (!o.perSL) return '';
  return t('codex.op.distanceParDR', { m: humanizeFormula(o.perSL.metersFormula, cat), pas: o.perSL.every > 1 ? `${o.perSL.every} DR` : 'DR' });
}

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
    return `${refLabel('shipStations', { id }, undefined, cat)} ${parBande.join('/')} m`;
  });
  return t('codex.chute', { table: table.label, colonnes: colonnes.join(', ') });
}

/** Libellé du coût d'Avantage commun à la phrase joueur et au détail technique. AA 08 l.87 */
export function coutAvantageTexte(cost: number | typeof INDICE_TEMPLATE | undefined): string | undefined {
  if (cost == null) return undefined;
  return cost === INDICE_TEMPLATE ? 'X' : String(cost);
}

/** Un Flow VIDE (`sequence` sans étape, ici comme en donnée) ne se dit pas : « ; sinon » suivi de rien est du
 *  bruit. Prédicat PARTAGÉ par les deux lecteurs, sur la branche `non` d'un `choix` (renoncer = ne rien
 *  faire, la forme la plus courante en donnée). */
export function flowMuet(f: Flow | undefined): boolean {
  return !f || (f.kind === 'sequence' && f.etapes.length === 0);
}

/** L'effet d'une pénalité d'incantation, phrase du Codex : SOURCE UNIQUE de l'op `castPenalty` et de la
 *  rangée du dialecte miscast (`registry.ts`). */
export function effetDeContrecoup(o: { blocked?: boolean; maxZeroDR?: boolean; mod?: number; skill?: { id: string } }, cat: Catalogue = catalogueDuProcessus()): string {
  const quoi = o.skill ? deElide(refLabel('skills', o.skill, undefined, cat)) : t('codex.op.malusDIncantation.magie');
  if (o.blocked) return t('codex.op.malusDIncantation.bloque', { quoi });
  if (o.maxZeroDR) return t('codex.op.malusDIncantation.priere');
  return t('codex.op.malusDIncantation', { mod: avecSigne(o.mod ?? 0), quoi });
}

/** Un montant gagné ou perdu : `perte` pour un nombre négatif, `n` sa valeur absolue (ou la formule). */
function gainOuPerte(f: Formula, cat: Catalogue): { perte: boolean; n: string } {
  return typeof f === 'number' ? { perte: f < 0, n: String(Math.abs(f)) } : { perte: false, n: humanizeFormula(f, cat) };
}

/** Une formule signée : « +2 », « -1 », « +Bonus de Force ». */
export function formuleSignee(f: Formula, cat: Catalogue = catalogueDuProcessus()): string {
  return typeof f === 'number' ? avecSigne(f) : `+${humanizeFormula(f, cat)}`;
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

/** Un montant d'op en sous de cuivre : la monnaie s'il est fixe, sa formule sinon. */
const montantEnSous = (brass: Formula, cat: Catalogue): string =>
  typeof brass === 'number' ? formatMoney(fromBrass(brass)) : t('codex.op.argent.enSous', { valeur: humanizeQuantite(brass, cat).valeur });

/** Rendu joueur des opérations. Chaque branche produit le texte de sa propre opération. */
export function humanizeOp(o: GameOp | OpAppliquee, cat: Catalogue = catalogueDuProcessus()): string {
  switch (o.op) {
    case 'wounds': return `${t('codex.op.blessures', { n: humanizeFormula(o.amount, cat) })}${o.ignoreAP === false ? '' : t('codex.op.blessures.ignorerLesPA')}${o.bypassArmour === 'metal' ? t('codex.op.blessures.metal') : o.bypassArmour === 'nonMagic' ? t('codex.op.blessures.nonMagique') : ''}`;
    case 'heal': return t('codex.op.soin', { n: humanizeFormula(o.amount, cat) });
    case 'guerisonComplete': return t('codex.op.guerisonComplete');
    case 'healCaster': return t('codex.op.soinDuLanceur', { n: humanizeFormula(o.amount, cat) });
    case 'condition': {
      const perSL = o.valuePerSL ? ` (${humanizePerSL(o.valuePerSL)})` : '';
      const duree = pendant(o, cat);
      const fenetre = humanizeResolveWindow(o.resolveWindow, cat);
      const determination = fenetre ? ` — ${fenetre}` : '';
      return t('codex.op.condition', {
        fois: o.value != null && o.value !== 1 ? `${humanizeFormula(o.value, cat)} × ` : '',
        etat: stateItal(o.id.id, cat), perSL, duree, parRound: o.perRound ? t('codex.op.condition.parRound') : '', determination,
      }) + (o.pourLaProchaineAventure ? t('codex.op.pendantLaProchaineAventure') : '');
    }
    case 'removeCondition': return t('codex.op.perd', { quoi: `${o.id ? t('codex.op.etat', { etat: stateItal(o.id.id, cat) }) : t('codex.op.etatAuChoix')}${o.valuePerSL ? ` (${humanizePerSL(o.valuePerSL)})` : ''}` });
    case 'endPsych': return o.type ? t('codex.op.finDePsychologie', { nom: refLabel('psychologies', { id: o.type.id }, undefined, cat) }) : t('codex.op.finDePsychologie.instance');
    case 'beginPsych': return t('codex.op.debutDePsychologie', { psy: libelleDePsy(o.type.id, o.cible && cibleDeRef(o.cible), undefined, cat), indice: o.indice != null ? ` ${humanizeFormula(o.indice, cat)}` : '' });
    case 'charMod': return `${[t(o.mod >= 0 ? 'codex.op.modificateur.gagneEn' : 'codex.op.modificateur.subitEn', { mod: avecSigne(o.mod), nom: CHAR_LABELS[o.characteristic] }), plancher(o)].filter(Boolean).join(', ')}${pendant(o, cat)}`;
    case 'ap': {
      const { perte, n } = gainOuPerte(o.amount, cat);
      const pa = o.loc ? t(perte ? 'codex.op.pa.localisation.perd' : 'codex.op.pa.localisation', { n, loc: HIT_LOCATION_LABELS[o.loc] }) : t(perte ? 'codex.op.pa.perd' : 'codex.op.pa', { n });
      return (o.attackType ? `${pa}${t('codex.op.pa.contre', { attaque: libelleDeValeur(genreDArmeSchema, o.attackType) })}` : pa) + echeance(o, cat);
    }
    case 'corruption': return t('codex.op.corruption', { n: formuleSignee(o.amount, cat) });
    case 'sinMod': return t(o.amount >= 0 ? 'codex.op.peche.gagne' : 'codex.op.peche.perd', { n: Math.abs(o.amount) });
    case 'corruptionExposure': return o.easeSteps != null ? t('codex.op.abriDeLaCorruption', { n: o.easeSteps, s: pluriel(o.easeSteps) }) : t('codex.op.expositionALaCorruption');
    case 'gainResource': return `${t(o.amount >= 0 ? 'codex.op.gainDeRessource.gagne' : 'codex.op.gainDeRessource.perd', { n: Math.abs(o.amount), res: libelleDeValeur(ressourceDeDestinSchema, o.resource) })}${o.temporary ? t('codex.op.gainDeRessource.temporaire') : ''}`;
    case 'gainAdvantage': return libelleDElan('gain', { n: humanizeFormula(o.amount, cat) }, cat);
    case 'topUpAdvantage': return libelleDElan('aLaHauteur', { n: o.amount === INDICE_TEMPLATE ? t('codex.f.indice') : humanizeFormula(o.amount, cat) }, cat);
    case 'castPenalty': return effetDeContrecoup(o, cat) + (o.sort ? t('codex.op.malusDIncantation.ouvert') : '') + (o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : '');
    case 'money': {
      const debit = estDebit(o.montant.brass);
      const montant = debit ? sansSigne(o.montant.brass) : o.montant.brass;
      if (o.groupe && typeof montant === 'number') return t(debit ? 'codex.op.argent.groupe.perd' : 'codex.op.argent.groupe.gagne', { valeur: formatMoney(fromBrass(montant)) });
      const { valeur, note } = humanizeQuantite(montant, cat);
      if (o.groupe) return `${t(debit ? 'codex.op.argent.groupe.perd' : 'codex.op.argent.groupe.gagne', { valeur: t('codex.op.argent.enSous', { valeur }) })}${note}`;
      return `${t(debit ? 'codex.op.argent.perd' : 'codex.op.argent.gagne', { valeur })}${note}`;
    }
    case 'statusMod': return typeof o.amount === 'number' && o.amount < 0 ? t('codex.op.statut.perd', { n: -o.amount }) : t('codex.op.statut.gagne', { n: formuleSignee(o.amount, cat) });
    case 'grantReverseToken': {
      const quoi = o.movementOnly ? t('op.sensDeTest.deplacement') : o.activite ? t('op.sensDeTest.activite', { activite: refLabel('activities', o.activite, undefined, cat) })
        : o.skill ? refLabel('skills', o.skill, undefined, cat) : o.characteristic ? t('codex.op.jetonDInversion.car', { car: deElide(CHAR_LABELS[o.characteristic]) }) : t('codex.op.jetonDInversion.cible');
      const sort = o.sort ? t('codex.op.jetonDInversion.sort', { sort: refLabel('spells', o.sort, undefined, cat) }) : o.deLaBenediction ? t('codex.op.jetonDInversion.benediction') : '';
      const contexte = `${o.contexte ? ` ${libelleDeValeur(contexteDeTestSchema, o.contexte)}` : ''}${sort}`;
      if (o.sens) {
        return t(o.sens === 'avantage' ? 'codex.op.avantageDeTest' : 'codex.op.desavantageDeTest', {
          quoi, contexte, fois: t(o.illimite ? 'op.inversionIllimitee' : 'op.inversionUneFois'),
          periode: o.jusquALaFinDuTourDuPorteur ? t('op.periode.tourPorteur') : o.durationRounds != null ? pendant(o, cat).trim()
            : t(o.entreDeuxAventures ? 'op.periode.intermede' : 'op.periode.aventure'),
        });
      }
      return t(o.illimite ? 'codex.op.jetonDInversion.illimite' : 'codex.op.jetonDInversion', { quoi, contexte });
    }
    case 'grantTrait': return t('codex.op.octroiDeTrait', { trait: traitOctroyeLisible(o, humanizeFormula, cat), duree: pendant(o, cat) });
    case 'removeTrait': return t('codex.op.retraitDeTrait', { trait: traitLisible(o.trait, undefined, cat) });
    case 'grantPsychTrait': return `${t('codex.op.octroiDeTraitPsychologique', { nom: libelleDuTraitOctroye(o, cat), duree: pendant(o, cat) })}${o.resistanceSiAmis ? t('codex.op.octroiDeTraitPsychologique.amis') : ''}`;
    case 'removePsychTrait': return t('codex.op.perd', { quoi: o.psychType ? t('codex.op.psychologie', { nom: refLabel('psychologies', { id: o.psychType.id }, undefined, cat) }) : t('codex.op.psychologieAuChoix') });
    case 'grantTalent': return t('codex.op.octroiDeTalent', { nom: refLabel('talents', o.talent, undefined, cat) });
    case 'deitySkillMod': return t(o.pick === 'all' ? 'codex.op.competenceDeDivinite.toutes' : 'codex.op.competenceDeDivinite.une', { mod: avecSigne(o.mod), duree: pendant(o, cat) });
    case 'suppressTalents': return t('codex.op.suppressionDeTalents', { noms: o.talents.map((x) => refLabel('talents', x, undefined, cat)).join(', '), duree: pendant(o, cat) });
    case 'deityBan': return t('codex.op.interditDivin', { duree: pendant(o, cat) });
    case 'prayerForAction': return t('codex.op.priereContreAction', { duree: pendant(o, cat) });
    case 'forbidFlee': return t('codex.op.interditDeFuir');
    case 'grantCareerSkill': return t('codex.op.octroiDeCompetenceDeCarriere', { nom: refLabel('skills', o.skill, undefined, cat) });
    case 'grantCareerTalent': return t('codex.op.octroiDeTalentDeCarriere', { nom: refLabel('talents', o.talent, undefined, cat) });
    case 'augmentWeapon': {
      // LDB 42 l.145 ; LDB 43 l.252, l.281
      const pieces = [
        ...(o.addQualities ?? []).map((id) => qualityRefLabel({ id }, cat)),
        ...(o.damageBonus != null ? [t('codex.op.armeAugmentee.degats', { n: humanizeFormula(o.damageBonus, cat) })] : []),
        ...(o.onHitEffects?.length ? [t('codex.op.armeAugmentee.aLaTouche')] : []),
        ...retraitsDits(o, cat),
        ...(o.suppressEnchants ? [t('op.frag.enchantementsSuspendus')] : []),
        ...(o.passive?.length ? [t('op.frag.passifDArme')] : []),
      ];
      return t('codex.op.armeAugmentee', { pieces: pieces.length ? ` (${pieces.join(', ')})` : '' });
    }
    case 'cureDisease': return t('codex.op.guerisonDeMaladie', { n: o.count ?? 1 });
    case 'reduceDiseaseDays': return t('codex.op.maladieAbregee', { maladie: o.disease ? refLabel('maladies', { id: o.disease.id }, undefined, cat) : t('codex.op.uneMaladie'), n: o.dice ? `${o.dice.n}d${o.dice.sides}` : (o.days ?? 1) });
    case 'preventInfection': return t('codex.op.preventionDInfection');
    case 'aideMedicale': return t('codex.op.aideMedicale');
    case 'exposeDisease': return t('codex.op.expositionAUneMaladie', { nom: refLabel('maladies', { id: o.disease.id }, undefined, cat) });
    case 'contractDisease': return t(o.contraction === false ? 'codex.op.maladieProlonge' : 'codex.op.maladieContractee', { nom: refLabel('maladies', { id: o.disease.id }, undefined, cat) });
    case 'kill': return t('codex.op.mort');
    case 'cureCriticalWound': return t('codex.op.guerisonDeCritique', { n: o.count ?? 1 });
    case 'amputer': {
      // LDB 18 l.77, l.180
      return t('codex.op.amputer', {
        quantite: o.unites != null ? `${humanizeFormula(o.unites, cat)} ` : '',
        sequelles: o.sequels.map((id) => refLabel('traumas', { id }, undefined, cat)).join(t('codex.et')),
        echelle: o.unitesPerSL ? t('codex.op.amputer.parDR') : '',
      });
    }
    case 'reduceToZero': return t('codex.op.reductionAZero');
    case 'banish': return t('codex.op.bannissement');
    case 'ignoreStatePenalties': return o.count ? (o.count === 1 ? t('codex.op.ignorerLesMalusDEtat.pire') : t('codex.op.ignorerLesMalusDEtat.pires', { n: o.count })) : t('codex.op.ignorerLesMalusDEtat');
    case 'freeReroll': return (o.competences
      ? t(o.surEchecSeulement ? 'codex.op.relanceGratuite.surEchec.competence' : 'codex.op.relanceGratuite.competence', { noms: o.competences.map((id) => refLabel('skills', { id }, undefined, cat)).join(', ') })
      : t(o.surEchecSeulement ? 'codex.op.relanceGratuite.surEchec' : 'codex.op.relanceGratuite'))
      + (o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : '');
    case 'critTwice': return t('codex.op.critiqueDouble');
    case 'damageArmour': return t('codex.op.armureEndommagee');
    case 'damageWornGear': return t('codex.op.equipementEndommage');
    case 'suppressPsych': return t('codex.op.suppressionDePsychologie');
    // LDB 43 l.145
    case 'castWard': return t('codex.op.protectionContreLesSorts', { mod: avecSigne(o.mod), rayon: deFormule(o.radius, cat) });
    case 'suffocate': return t('codex.op.asphyxie') + pendant(o, cat);
    case 'arrowWard': return t('codex.op.protectionContreLesFleches');
    case 'domeWard': return t('codex.op.domeProtecteur', { trait: formatWardSave({ kind: 'trait', id: o.trait.id }, o.trait.value === undefined ? '?' : humanizeFormula(o.trait.value, cat), cat) });
    case 'attackWardFM': return t('codex.op.protectionParFM', { difficulte: libelleDeDifficulte(DIFFICULTE_DE_LA_GARDE_PAR_FM, coeurDeLaPartie(cat)) });
    case 'martyr': return t('codex.op.martyr');
    case 'noBreath': return t('codex.op.sansSouffle');
    case 'noHunger': return t('codex.op.sansFaim');
    case 'subsisterAvecPeu': return t('codex.op.moitieDesRations');
    case 'nourriParLeFourrage': return t('codex.op.nourriParLeFourrage');
    case 'ignoreAnimosity': return t('codex.op.ignorerLAnimosite');
    case 'testMod': {
      if (o.duBras) return t('codex.op.modificateurDeTest.bras', { mod: avecSigne(o.amount) });
      const main = o.weaponHand ? t(`codex.op.modificateurDeTest.main.${o.weaponHand}`) : '';
      const mod = montantAffiche(o.unite === 'desavantage' ? { sens: o.unite } : o.unite === 'dr' ? { dr: o.amount } : { value: o.amount });
      return o.characteristic
        ? t(o.amount >= 0 ? 'codex.op.modificateurDeTest.car.gagne' : 'codex.op.modificateurDeTest.car.subit', { mod, car: deElide(CHAR_LABELS[o.characteristic]), main })
        : t(o.amount >= 0 ? 'codex.op.modificateurDeTest.gagne' : 'codex.op.modificateurDeTest.subit', { mod, main });
    }
    case 'weatherWard': return t('codex.op.protectionContreLaMeteo');
    case 'deathWard': return t('codex.op.mortSuspendue');
    case 'payerEnObjets': return t('codex.op.depenseDObjet', { n: o.count, objet: refLabel('trappings', o.objet, undefined, cat) });
    case 'apporterDuFret': return t('codex.op.cargaisonAuLieu', { enc: humanizeFormula(o.enc, cat), cargo: refLabel('cargoes', o.cargo, undefined, cat) });
    case 'echangerDuRavitaillement': return t(o.n > 0 ? 'codex.op.ravitaillementImporte' : 'codex.op.ravitaillementVendu', { n: Math.abs(o.n) });
    case 'detruireDesStructures': return t(o.substitution === 'unique' ? 'codex.op.destructions.unique' : o.substitution === 'aucune' ? 'codex.op.destructions.aucune' : 'codex.op.destructions', {
      n: o.n, sortes: o.sortes.map((id) => refLabel('lieuxServices', { id }, undefined, cat)).join(t('codex.ou')),
    });
    case 'ravitaillementEnPlus': return t('codex.op.ravitaillementEnPlus', { sortes: o.sortes.map((id) => refLabel('lieuxServices', { id }, undefined, cat)).join(t('codex.ou')) });
    case 'sinistreDesCoques': return t('codex.op.sinistreDesCoques', { chance: o.chance });
    case 'annoncerLaRuine': return t('codex.op.annoncerLaRuine');
    case 'bloquerLePort': return t('codex.op.bloquerLePort');
    case 'jungleQuiAvance': return t('codex.op.jungleQuiAvance', { n: o.deforestations });
    case 'defricher': return t('codex.op.defricher');
    case 'tirageCommun': return t(o.cible === 'heros' ? 'codex.op.tirageCommun.heros' : 'codex.op.tirageCommun', { table: refLabel('effectTables', o.table, undefined, cat) });
    case 'giveTrapping': return t('codex.op.remiseDObjet', { fois: o.count === undefined || o.count === 1 ? '' : `${humanizeFormula(o.count, cat)}× `, objet: giveTrappingLabel(o, (id) => entreeDe('trappings', id, cat)) });
    case 'grantWeapon': return t('codex.op.octroiDArme', { nom: o.label, bf: o.plusBF ? 'BF+' : '', degats: humanizeFormula(o.damage, cat) });
    case 'grantNaturalWeapon': return t('codex.op.octroiDArmeNaturelle', { nom: o.label, bf: o.plusBF !== false ? 'BF+' : '', degats: humanizeFormula(o.damage, cat) });
    case 'grantFreeAttack': return t('codex.op.attaqueGratuite');
    case 'interruptFocus': return t('codex.op.focalisationInterrompue');
    case 'breakBlade': return t('codex.op.lameBrisee');
    case 'push': {
      const { impact } = o;
      const collision = impact
        ? t(`codex.op.poussee.${impact.personnages ? 'collision' : 'obstacle'}${impact.degats === 'distance' ? '.distance' : ''}` as const, {
          degats: impact.degats === 'distance' ? '' : humanizeFormula(impact.degats, cat),
        })
        : '';
      return t('codex.op.poussee', {
        distance: deFormule(o.meters, cat), parDR: distanceParDR(o, cat), collision,
        direction: o.direction === undefined ? '' : o.direction === 'auChoix' ? t('codex.op.poussee.auChoix') : t('codex.op.poussee.direction', { direction: t(`incantation.direction.${o.direction}`) }),
      });
    }
    case 'teleport': return t('codex.op.teleportation', { n: humanizeFormula(o.meters, cat), parDR: distanceParDR(o, cat) });
    case 'chain': return t('codex.op.chaine', { n: humanizeFormula(o.maxBounces, cat), m: humanizeFormula(o.hopMeters, cat) });
    case 'perRound': return t('codex.op.parRound', { ops: o.ops.map((op) => humanizeOp(op, cat)).join(' ; ') });
    case 'atExpiry': return t('codex.op.finDeDuree', { flow: humanizeFlow(o.flow, [], cat) });
    case 'effetsDeclenches': return t('codex.op.effetsDeclenches', { effets: o.effects.map((e) => `${enteteDEffetDeclenche(e)}, ${humanizeFlowSentence(e.flow, [], cat)}`).join(' ; ') });
    case 'aura': return t(o.affects === 'ennemis' ? 'codex.op.aura.ennemis' : o.affects === 'allies' ? 'codex.op.aura.allies' : 'codex.op.aura', { car: deElide(CHAR_LABELS[o.rangeChar]), ops: o.passive.map((op) => humanizeOp(op, cat)).join(' ; ') });
    case 'changerDeTenant': return o.tenant === null ? t('codex.op.tenantRetire', { lieu: lieuEcrit(o.lieu) }) : t('codex.op.changerDeTenant', { lieu: lieuEcrit(o.lieu), tenant: tenantEcrit(o.tenant, (id) => id, cat) });
    case 'presenceDeFaction': return t(o.presente ? 'codex.op.presenceDeFaction' : 'codex.op.absenceDeFaction', { faction: factionEcrite(o.faction, cat), lieu: lieuEcrit(o.lieu) });
    case 'poserAttitude': return t('codex.op.poserAttitude', { faction: factionEcrite(o.faction, cat), ...relationEcrite(o.relation, cat) });
    case 'changerDeFaction': return o.faction === null ? t('codex.op.changerDeFaction.sansFaction', { compagnie: compagnieEcrite(o.compagnie) }) : t('codex.op.changerDeFaction', { compagnie: compagnieEcrite(o.compagnie), faction: factionEcrite(o.faction, cat) });
    case 'deplacerCompagnie': return o.vers === null ? t('codex.op.deplacerCompagnie.horsDesLieux', { compagnie: compagnieEcrite(o.compagnie) }) : t('codex.op.deplacerCompagnie', { compagnie: compagnieEcrite(o.compagnie), lieu: lieuEcrit(o.vers) });
    case 'tirageDeDivinite': return t('codex.op.tirageDeDivinite', { dieux: o.dieux.map((id) => refLabel('gods', { id }, undefined, cat)).join(', '), ops: o.ops.map((op) => humanizeOp(op, cat)).join(' ; ') });
    case 'parChance': return t('codex.op.parChance', { chance: o.chance, ops: o.ops.map((op) => humanizeOp(op, cat)).join(' ; ') });
    case 'rollThreshold': return t('codex.op.seuilDeJet', { faces: o.sides });
    case 'rollTable': return t('codex.op.jetSurTable', {
      table: o.table ? t('codex.op.jetSurTable.table', { table: findEffectTableById(o.table.id, cat).label }) : t('codex.op.jetSurTable.uneTable'),
      de: formatDice(o.table ? effectTableDie(o.table.id, cat) : o.die),
      negatifs: o.addNegativeSL ? t('codex.op.jetSurTable.negatifs') : '',
      extra: o.extraRollsPerStep ? t('codex.op.jetSurTable.supplement', { n: o.extraRollsPerStep }) : '',
    }) + (o.entries ? rangeesLisibles(o, cat) : '') + (o.table && o.memoriser ? t('codex.op.jetSurTable.destinee') : '');
    case 'rollMutation': return t(o.duration === 'permanent' ? 'codex.op.jetDeMutation.permanente' : 'codex.op.jetDeMutation', { table: o.table.id });
    case 'chanceInterdite': return t('codex.op.chanceInterdite', { car: deElide(CHAR_LABELS[o.characteristic]) }) + (o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : '');
    case 'maladresseIgnoree': return t('codex.op.maladresseIgnoree') + (o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : '');
    case 'penalitesDeStatutIgnorees': return t('codex.op.penalitesDeStatutIgnorees') + (o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : '');
    case 'competenceDeBase': return t('codex.op.competenceDeBase', { competence: refLabel('skills', o.skill, undefined, cat) }) + (o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : '');
    case 'sortOuvert': return t('codex.op.sortOuvert', { sort: o.spell ? refLabel('spells', o.spell, undefined, cat) : t('codex.op.sortOuvert.benediction') })
      + (o.mod ? t('codex.op.sortOuvert.connu', { mod: avecSigne(o.mod) }) : '') + (o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : '');
    case 'retraitParDetermination': return t('codex.op.retraitParDetermination', { etat: refLabel('etats', o.etat, undefined, cat) }) + (o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : '');
    case 'incidentDeBete': return t(`codex.op.incidentDeBete.${o.issue}`, { test: testSkillLabel({ skill: o.skill }, cat) ?? o.skill.id, difficulte: libelleDeDifficulte(o.difficulty, coeurDeLaPartie(cat)) });
    case 'sequelleDeMonte': return t('codex.op.sequelleDeMonte', { incident: refLabel('incidentsMonture', o.incident, undefined, cat) });
    case 'faveurAcquise': return t(o.mecene ? 'codex.op.faveurAcquise.mecene' : o.sens === 'due' ? 'codex.op.faveurAcquise.due' : 'codex.op.faveurAcquise', { level: o.level });
    case 'inversionDuJet': return t('codex.op.inversionDuJet', { table: refLabel('effectTables', o.table, undefined, cat) });
    case 'devoirsDuPouvoirLeves': return t('codex.op.devoirsDuPouvoirLeves');
    case 'financerUneExpedition': return o.mise === undefined
      ? t('codex.op.financerUneExpedition.bornes', { min: o.bornes?.min ?? 1, max: o.bornes?.max ?? 1 })
      : t('codex.op.financerUneExpedition', { mise: o.mise });
    case 'interetMajore': return t('codex.op.interetMajore', { facteur: o.facteur });
    case 'entrepriseSaisie': return t('codex.op.entrepriseSaisie');
    case 'faveurAuCreancier': return t('codex.op.faveurAuCreancier', { level: o.level });
    case 'interetMultiplie': return t('codex.op.interetMultiplie', { facteur: o.facteur });
    case 'niveauPerdu': return t(o.suspenduSousDette ? 'codex.op.niveauPerdu.suspendu' : 'codex.op.niveauPerdu');
    case 'detteReduite': return t('codex.op.detteReduite', { pct: o.pct });
    case 'entrepriseRachetee': return t('codex.op.entrepriseRachetee');
    case 'creancierChange': return t('codex.op.creancierChange');
    case 'evenementDeLaSorte': return t('codex.op.evenementDeLaSorte', { rang: o.rang });
    case 'statutDeSource': return (o.sourceVisee === undefined ? t('codex.op.statutDeSource', { n: avecSigne(o.standing) })
      : o.sourceVisee === 'auChoix' ? t('codex.op.statutDeSource.auChoix', { n: avecSigne(o.standing) })
        : t('codex.op.statutDeSource.nommee', { source: sourceNommee(o.sourceVisee.id, cat), n: avecSigne(o.standing) }))
      + t(`codex.op.jusqua.${o.jusqua}`);
    case 'sourceInventee': return (o.source ? t('codex.op.sourceInventee.source', { source: o.source.label })
      : o.deNiveauSuivant ? t('codex.op.sourceInventee.deNiveauSuivant') : t('codex.op.sourceInventee'))
      + (o.jusqua ? t(`codex.op.jusqua.${o.jusqua}`) : '');
    case 'suiteDEvenement': return t(o.apres ? 'codex.op.suiteDEvenement.apres' : o.duTireur ? 'codex.op.suiteDEvenement.duTireur' : 'codex.op.suiteDEvenement', {
      rangee: rangeesNommees(cat).find((r) => r.rangee.id === o.rangee)?.rangee.label ?? o.rangee,
      table: o.apres ? refLabel('effectTables', o.apres, undefined, cat) : '',
    });
    case 'suiteLevee': return t('codex.op.suiteLevee');
    case 'faveurRabaissee': return t('codex.op.faveurRabaissee');
    case 'modDeGain': return t('codex.op.modDeGain', { mod: avecSigne(o.mod) });
    case 'rembourser': return o.montant === undefined ? t('codex.op.rembourser.bornes') : t('codex.op.rembourser', { montant: formatMoney(fromBrass(o.montant)) });
    case 'vivresAssures': return t('codex.op.vivresAssures') + (o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : '');
    case 'faveurAcquittee': return t(o.continent ? 'codex.op.faveurAcquittee.continent' : 'codex.op.faveurAcquittee', { niveaux: o.niveaux.map((n) => libelleDeValeur(favorLevelSchema, n)).join(t('codex.ou')) });
    case 'rabaisDIntermede': return t('codex.op.rabaisDIntermede');
    case 'effetDurable': {
      const effet = libelleDeValeur(effetDurableSchema, o.effet);
      const borne = o.jusquALaFinDuProchainTour || o.durationRounds != null;
      return t(borne ? 'codex.op.effetDurable.pendant' : 'codex.op.effetDurable', { effet }) + echeance(o, cat)
        + (o.finDeRencontre ? t('codex.op.effetDurable.finDeRencontre') : '');
    }
    case 'leverLEffetDurable': return t('codex.op.leverLEffetDurable', { effet: libelleDeValeur(effetDurableSchema, o.effet) });
    case 'expertTrouve': return t('codex.op.expertTrouve');
    case 'charDamage': return t('codex.op.degatsDeCaracteristique', { n: humanizeFormula(o.amount, cat), car: CHAR_LABELS[o.characteristic] });
    case 'summon': return `${t('codex.op.invocation', { n: humanizeFormula(o.count, cat), nom: refLabel('creatures', { id: o.creature.id }, undefined, cat) })}${o.allyOfCaster === false ? t('codex.op.invocation.hostile') : ''}`;
    case 'scheduleRespawn': return t('codex.op.reapparition', { nom: refLabel('creatures', { id: o.creature.id }, undefined, cat), n: humanizeFormula(o.delayDays, cat) });
    case 'zone': return t('codex.op.zone', { forme: libelleDeValeur(zoneShapeSchema, o.shape), taille: deFormule((o.shape === 'wall' ? o.lengthMeters : o.radiusMeters) ?? 2, cat) });
    case 'polymorph': return t('codex.op.polymorphie', { nom: refLabel('creatures', { id: o.creature.id }, undefined, cat) });
    case 'transform': return t('codex.op.transformation', { nom: refLabel('creatures', { id: o.creature?.id ?? o.tag }, undefined, cat) });
    case 'endTransform': return t('codex.op.finDeTransformation');
    case 'lifeSteal': return t('codex.op.volDeVie', { num: o.num, den: o.den });
    case 'skillMod': return t(o.mod >= 0 ? 'codex.op.modificateur.gagneEn' : 'codex.op.modificateur.subitEn', { mod: avecSigne(o.mod), nom: refLabel('skills', o.skill, undefined, cat) });
    case 'skillDRBonus': {
      const { perte, n } = gainOuPerte(o.bonus, cat);
      return (o.skill
        ? t(perte ? 'codex.op.bonusDeDRDeCompetence.perd' : 'codex.op.bonusDeDRDeCompetence', { n, quoi: deElide(refLabel('skills', o.skill, undefined, cat)) })
        : t(perte ? 'codex.op.bonusDeDRDEquipage.perd' : 'codex.op.bonusDeDRDEquipage', { n, quoi: garanti(testSkillLabel({ crewTestType: o.testType.id }, cat), o.testType.id, 'type de Test d’équipage') }))
      + ('domaine' in o && o.domaine ? t('codex.op.bonusDeDRDeCompetence.domaine', { domaine: refLabel('domains', { id: o.domaine.id }, undefined, cat) }) : '')
      + ('pourLaProchaineAventure' in o && o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : '');
    }
    case 'charDRBonus': {
      const { perte, n } = gainOuPerte(o.bonus, cat);
      return t(perte ? 'codex.op.bonusDeDRDeCaracteristique.perd' : 'codex.op.bonusDeDRDeCaracteristique', { n, car: deElide(CHAR_LABELS[o.characteristic]) })
        + (o.testBrut ? t('codex.op.testBrut') : '') + pendant(o, cat);
    }
    case 'crewTestMod': return t(o.mod >= 0 ? 'codex.op.modificateurDeTestDEquipage.gagne' : 'codex.op.modificateurDeTestDEquipage.subit', { mod: avecSigne(o.mod) });
    case 'fall': return 'table' in o.hauteur ? humanizeFall(o.hauteur.table.id, cat) : t('codex.chute.metres', { m: humanizeFormula(o.hauteur.metres, cat) });
    case 'incomingAttackMod': return t('codex.op.modificateurDAttaqueSubie', { mod: montantAffiche(o.unite === 'avantage' ? { sens: o.unite } : o.unite === 'dr' ? { dr: o.amount } : { value: o.amount }) });
    case 'incomingAdvantage': return libelleDElan('subi', { n: o.amount }, cat);
    // LDB 10 l.1026 ; LDB 85 l.302
    case 'incomingSpellDRMod': return typeof o.amount === 'number' && o.amount < 0
      ? t('codex.op.modificateurDeDRDeSortSubi.reduit', { n: -o.amount })
      : t('codex.op.modificateurDeDRDeSortSubi', { quantite: deFormule(o.amount, cat) });
    case 'sbBonus': return t('codex.op.bonusDeBF', { n: o.amount });
    case 'attackKeyword': return t('codex.op.motCleDAttaque');
    case 'mitigateIncoming': return `${t('codex.op.attenuationSubie')}${o.unlessKeyword === 'magic' ? t('codex.op.attenuationSubie.magie') : ''}`;
    case 'moveScale': return `${o.num === 1 && o.den === 2 ? t('codex.op.echelleDeMouvement.moitie') : t('codex.op.echelleDeMouvement', { num: o.num, den: o.den })}${pendant(o, cat)}`;
    case 'moveMod': {
      const echelle = o.perSL ? ` (${humanizePerSL(o.perSL)})` : '';
      if (typeof o.mod !== 'number') return `${t('codex.op.modificateurDeMouvement.gagne', { mod: humanizeFormula(o.mod, cat) })}${echelle}`;
      return `${t(o.mod >= 0 ? 'codex.op.modificateurDeMouvement.gagne' : 'codex.op.modificateurDeMouvement.subit', { mod: avecSigne(o.mod) })}${echelle}`;
    }
    case 'offTerrainMod': return t('codex.op.malusHorsTerrain');
    case 'jetDeTraitDivise': return t('codex.op.jetDeTraitReduit', { trait: refLabel('traits', o.trait, undefined, cat), n: o.parTranche });
    case 'attrMod': return t('codex.op.modificateurDAttribut', { n: humanizeFormula(o.mod, cat), attr: ATTR_LABEL[o.attr] }) + `${o.pourLaProchaineAventure ? t('codex.op.pourLaProchaineAventure') : ''}`;
    case 'maxWeaponHands': return `${t('codex.op.mainsDArmeMax', { n: o.hands, s: pluriel(o.hands) })}${pendant(o, cat)}`;
    case 'disarm': return t(o.saisie ? 'codex.op.desarmement.saisie' : 'codex.op.desarmement');
    case 'handGate': return t('codex.op.mainRequise');
    case 'senseLoss': return t('codex.op.perd', { quoi: t(`codex.sens.${o.sense}`) });
    case 'loseTurn': return t('codex.op.perd', { quoi: quoiDuTourPerdu(o) });
    case 'testDAgir': return t('codex.op.testDAgir', { car: deElide(CHAR_LABELS[o.characteristic]) });
    case 'diseaseTestMod': return t(o.amount >= 0 ? 'codex.op.modificateurDeTestDeMaladie.gagne' : 'codex.op.modificateurDeTestDeMaladie.subit', { mod: avecSigne(o.amount) })
      + (o.diseases?.length ? t('codex.op.modificateurDeTestDeMaladie.cible', { noms: o.diseases.map((id) => refLabel('maladies', { id }, undefined, cat)).join(', ') }) : '');
    case 'suppressSymptom': return t('codex.op.suppressionDeSymptome', { nom: refLabel('symptoms', { id: o.symptom.id }, undefined, cat) });
    case 'aggravateSymptom': return t(o.disease ? 'codex.op.symptomeAggrave' : 'codex.op.symptomeAggrave.maladieQuiLePorte', { nom: refLabel('symptoms', { id: o.symptom.id }, undefined, cat), severite: libelleDeValeur(symptomSeveritySchema, o.severity) });
    case 'attenuateSymptom': return t('codex.op.symptomeAttenue', { nom: refLabel('symptoms', { id: o.symptom.id }, undefined, cat) });
    case 'grantSymptom': {
      const nom = refLabel('symptoms', { id: o.symptom.id }, undefined, cat);
      return (o.severity ? t('codex.op.octroiDeSymptome.echelon', { nom, severite: libelleDeValeur(symptomSeveritySchema, o.severity) }) : t('codex.op.octroiDeSymptome', { nom })) + pendant(o, cat);
    }
    case 'delayed': return t('codex.op.differe', { ops: o.ops.map((op) => humanizeOp(op, cat)).join(' ; ') });
    case 'removeShipPoste': return t('codex.op.retraitDePoste', { familles: o.familles.map((f) => libelleDeValeur(familleDEnginSchema, f)).join(', ') });
    case 'teamCommander': return t('codex.op.commandePar');
    case 'weaponRollMod': return t('codex.op.modificateurDeJetDArme');
    case 'weaponDamageMod': return t('codex.op.modificateurDeDegatsDArme');
    case 'armourPierce': { const categorie = armourBypassCatLabel(o.bypass); return categorie ? t('codex.op.perceArmure.categorie', { n: o.amount, cat: categorie }) : t('codex.op.perceArmure', { n: o.amount }); }
    case 'critOnRoll': return t('codex.op.critiqueSurJet');
    case 'spendAdvantage': return o.amount == null ? libelleDElan('depenseTotale', undefined, cat) : libelleDElan('depense', { n: o.amount }, cat);
    case 'light': return t('codex.op.lumiere', { n: o.radiusM });
    case 'visionNocturne': return t('codex.op.visionNocturne', { portee: o.porteeM, extension: o.extensionM });
    case 'intoxicate': return o.tantQuIvre?.length ? t('codex.op.ivresse.effet', { ops: o.tantQuIvre.map((op) => humanizeOp(op, cat)).join(' ; ') }) : t('codex.op.ivresse');
    case 'narrative': return o.nombre === undefined ? o.text : t('codex.op.nombreNarratif', { text: o.text, n: humanizeFormula(o.nombre, cat) });
    case 'shipMorale': return t('codex.op.moralDEquipage', { delta: formatEffetSigne(o.delta) });
    case 'manann': return 'facteur' in o && o.facteur !== undefined
      ? t('codex.op.manann.facteur', { nom: refLabel('seaManannFactors', o.facteur, undefined, cat) })
      : t('codex.op.manann', { delta: formatEffetSigne(o.delta) });
    case 'shipCritical': return t('codex.op.critiqueDeNavire', {
      n: humanizeFormula(o.count, cat),
      loc: o.location === 'aleatoire' ? t('codex.op.critiqueDeNavire.aleatoire') : shipLocationLabel(o.location),
    }) + (o.equipageEpargne ? t('codex.op.critiqueDeNavire.equipageEpargne') : '');
    case 'navireMod': return t('codex.op.modificateurDeNavire', {
      axes: [
        ...(o.m !== undefined ? [t('eff.modificateurDuNavireM', { m: avecSigne(o.m) })] : []),
        ...(o.manDR !== undefined ? [t('eff.modificateurDuNavireManoeuvre', { dr: avecSigne(o.manDR) })] : []),
        ...(o.evite ? [t('eff.modificateurDuNavireEvite', { perils: o.evite.map((id) => findSeaHazard(id, cat)?.label ?? id).join(', ') })] : []),
      ].join(', '),
      duree: o.jusqua === 'carenage' ? t('eff.jusquAuCarenage') : o.jusqua === 'evenementDeBord' ? t('eff.jusquAuProchainEvenement') : t('codex.op.pendantJours', { n: humanizeFormula(o.jusqua.jours, cat) }),
    });
    case 'meteoImposee': return t('codex.op.meteoImposee', {
      meteo: [...(o.meteo ? [seaWeatherLabel(axesImposes(o.meteo), cat)] : []), ...(o.ventInverse ? [t('codex.op.meteoImposee.ventInverse')] : [])].join(', '),
      n: humanizeFormula(o.jours, cat),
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
      : `${t('codex.op.equipage', { delta: humanizeFormula(o.delta, cat) })}${o.role ? t('codex.op.equipage.role', { role: refLabel('crewRoles', o.role, undefined, cat) }) : ''}${o.sansSolde ? t('codex.op.equipage.sansSolde', { terme: o.sansSolde === 'jusquAuPort' ? t('codex.op.equipage.jusquAuPort') : t('codex.op.pendantJours', { n: Math.ceil(dureeEnJours(o.sansSolde, cat)) }) }) : ''}`;
    case 'provisions': return o.gateesPct !== undefined
      ? t('codex.op.provisions.gatees', { pct: o.gateesPct })
      : o.rations !== undefined
        ? t('codex.op.provisions.rations', { n: humanizeFormula(o.rations, cat), vivre: refLabel('trappings', o.vivre, undefined, cat) })
        : o.eauTonneaux !== undefined
          ? t('codex.op.provisions.eau', { n: humanizeFormula(o.eauTonneaux, cat) })
          : t('codex.op.provisions.jours', { n: humanizeFormula(o.jours, cat), vivre: refLabel('trappings', o.vivre, undefined, cat) });
    case 'perilDeMer': return o.collision !== undefined
      ? t('codex.op.perilDeMer.collision', { peril: findSeaHazard(o.collision.id, cat)?.label ?? o.collision.id })
      : t('codex.op.perilDeMer.tourbillon', { tourbillon: findWhirlpool(o.tourbillon.id, cat)?.label ?? o.tourbillon.id });
    case 'navireHostile': return `${t('codex.op.navireHostile', { navire: refLabel('vehicles', o.navire, undefined, cat), nombre: o.equipage.nombre, equipage: refLabel('creatures', { id: o.equipage.id }, undefined, cat) })}`
      + `${o.chef ? t('codex.op.navireHostile.chef', { chef: refLabel('creatures', { id: o.chef.id }, undefined, cat) }) : ''}`
      + `${o.grandsCanons ? t('codex.op.navireHostile.canons', { n: o.grandsCanons }) : ''}`
      + `${o.exigence === 'fouille' ? t('codex.op.navireHostile.fouille') : ''}`;
    case 'infestation': return t('codex.op.infestation', {
      test: testSkillLabel(o.test, cat) ?? o.test.crewTestType,
      difficulte: libelleDeDifficulte(o.test.difficulty, coeurDeLaPartie(cat)), dr: o.drCible,
      nuit: humanizeFlow(o.chaqueNuit, [], cat),
    }) + `${o.surDRNegatif ? t('codex.op.infestation.attaques', { assaut: humanizeFlow(o.surDRNegatif, [], cat) }) : ''}`;
    case 'combatEnMer': return t('codex.op.combatEnMer', { nombre: o.adversaire.nombre, adversaire: refLabel('creatures', { id: o.adversaire.id }, undefined, cat) })
      + `${o.adversaire.optionals ? t('codex.op.combatEnMer.facultatifs', { traits: o.adversaire.optionals.map((p) => traitLisible(p, undefined, cat)).join(', ') }) : ''}`
      + `${o.repousseAPct !== undefined ? t('codex.op.combatEnMer.repousse', { pct: o.repousseAPct }) : ''}`
      + `${o.victoire ? t('codex.op.combatEnMer.victoire', { victoire: humanizeFlow(o.victoire, [], cat) }) : ''}`;
    case 'attaquesSubies': return t('codex.op.attaquesSubies', { nombre: formatDice(o.nombre.dice), assaillant: o.assaillant.statblock.label });
    case 'commission': return t('codex.op.commission', { valeur: montantEnSous(o.montant.brass, cat) });
    case 'constructeurDEscale': return t('codex.op.constructeurDEscale', { competence: o.competence, duree: humanizeFormula(o.duree, cat) });
    case 'rationsDEscale': return t('codex.op.rationsDEscale', { valeur: montantEnSous(o.montant.brass, cat) });
    case 'perteDeBourse': return t('codex.op.perteDeBourse', { pct: o.pct }) + porteeDIntermede(o);
    case 'revenusDIntermede': {
      const classes = o.carrieres ? o.carrieres.map((id) => refLabel('careers', { id }, undefined, cat)).join(', ') : classesVisees(o.classes, cat);
      return [
        ...(o.pct !== undefined ? [t('codex.op.revenusDIntermede', { pct: avecSigne(o.pct), classes })] : []),
        ...(o.standing !== undefined ? [t('codex.op.revenusDIntermede.standing', { n: avecSigne(o.standing), classes })] : []),
      ].join(', ') + porteeDIntermede(o);
    }
    case 'revenusInterdits': return t('codex.op.revenusInterdits', { classes: classesVisees(o.classes, cat) }) + porteeDIntermede(o, cat) + (o.uneFois ? t('codex.op.revenusInterdits.uneFois') : '');
    case 'depotsDIntermede': return t('codex.op.depotsDIntermede', { pct: avecSigne(o.pct) }) + porteeDIntermede(o);
    case 'activitesDIntermede': return t('codex.op.activitesDIntermede', { n: avecSigne(o.delta) }) + porteeDIntermede(o);
    case 'planquePillee': return t('codex.op.planquePillee') + (o.objetSousLeButin !== undefined ? t('codex.op.planquePillee.objet', { seuil: montantEnSous(o.objetSousLeButin, cat) }) : '');
    case 'argentParEchelon': return t('codex.op.argentParEchelon', { sommes: o.parEchelon.map((p) => t('codex.op.argentParEchelon.echelon', { montant: formatMoney(toMoney(p.montant)), echelon: libelleDEchelon(p.echelon) })).join(t('codex.op.argentParEchelon.choix')) }) + (o.aLaCloture ? t('codex.op.argentParEchelon.aLaCloture') : '');
    case 'px': return t('codex.op.px', { n: humanizeFormula(o.amount, cat) });
    case 'objetPerdu': return t(o.tirage === 'plusPrecieux' ? 'codex.op.objetPerdu.plusPrecieux' : 'codex.op.objetPerdu.auHasard');
    case 'failliteBancaire': return t('codex.op.failliteBancaire');
    case 'coutDActivite': return t('codex.op.coutDActivite', { activites: activitesVisees(o.activites, cat), n: avecSigne(o.delta) }) + porteeDIntermede(o);
    case 'modificateurDuMarche': return [
      ...(o.prixDesAlimentsPct === undefined ? [] : [t(o.aLaRegionDuTirage ? 'codex.op.prixDesAlimentsDeLaRegion' : 'codex.op.prixDesAliments', { pct: o.prixDesAlimentsPct })]),
      ...(o.disponibiliteNonExotique ? [t('codex.op.disponibiliteNonExotique')] : []),
    ].join(', ');
    case 'activiteOfferte': return t('codex.op.activiteOfferte', { activites: activitesVisees(o.activites, cat) }) + porteeDIntermede(o)
      + (o.malgreLaDette ? t('codex.op.malgreLaDette') : '');
    case 'revenusObliges': return t(o.toutes ? 'codex.op.revenusObliges.toutes' : 'codex.op.revenusObliges') + porteeDIntermede(o, cat);
    case 'financementInterdit': return t('codex.op.financementInterdit') + porteeDIntermede(o);
    case 'niveauProvisoire': return t('codex.op.niveauProvisoire') + porteeDIntermede(o);
    case 'interetOffert': return t('codex.op.interetOffert');
    case 'modificateurDActivite': return t('codex.op.modificateurDActivite', {
      activites: activitesVisees(o.activites, cat),
      effets: [
        ...(o.mod !== undefined ? [t('codex.op.modificateurDActivite.mod', { n: avecSigne(o.mod) })] : []),
        ...(o.dr !== undefined ? [t('codex.op.modificateurDActivite.dr', { n: avecSigne(o.dr) })] : []),
        ...(o.pctDuTuteur !== undefined ? [t('codex.op.modificateurDActivite.tuteur', { pct: avecSigne(o.pctDuTuteur) })] : []),
      ].join(', '),
      classes: classesVisees(o.classes, cat),
    }) + porteeDIntermede(o);
    case 'depotsRestreints': return t('codex.op.depotsRestreints', { genres: o.genres.map((g) => t(`interlude.genre.${g}`)).join(', '), classes: classesVisees(o.classes, cat) }) + porteeDIntermede(o);
    case 'activitesDuGroupe': return t('codex.op.activitesDuGroupe', { n: o.n });
    case 'meteoDuProchainJet': return t('codex.op.meteoDuProchainJet', { mod: formuleSignee(o.mod, cat) });
    case 'etapes': return t('codex.op.etapes', { n: avecSigne(o.n) });
    case 'activiteDeVoyageSupplementaire': return t('codex.op.activiteDeVoyageSupplementaire');
    case 'embuscadeDeRoute': return t(o.surpris ? 'codex.op.embuscadeDeRoute' : 'codex.op.embuscadeDeRoute.averti');
    case 'jourDeRetard': return t('codex.op.jourDeRetard');
    case 'montureEnFuite': return t('codex.op.montureEnFuite');
    case 'montureRetrouvee': return t('codex.op.montureRetrouvee');
    case 'monturePerdue': return t('codex.op.monturePerdue');
    case 'testDExposition': return t('codex.op.testDExposition');
    case 'marcheDuPort': return o.colonnes !== undefined
      ? t(o.colonnes === 'penurie' ? 'codex.op.marcheDuPort.penurie' : 'codex.op.marcheDuPort.saturation')
      : o.offre !== undefined
        ? t('codex.op.marcheDuPort.offre', { enc: humanizeFormula(o.offre.enc, cat), pct: o.offre.remisePct })
        : t('codex.op.marcheDuPort.demande', { delta: avecSigne(o.demande), n: humanizeFormula(o.jours, cat) });
  }
  return assertNever(o);
}

/** Les Classes visées par une op d'intermède, ou toutes. */
const classesVisees = (classes: readonly string[] | undefined, cat: Catalogue): string =>
  (classes ? classes.map((id) => refLabel('classes', { id }, undefined, cat)).join(', ') : t('codex.op.toutesLesClasses'));

/** Les Activités qu'une op d'intermède vise, nommées. */
const activitesVisees = (ids: readonly string[], cat: Catalogue): string => ids.map((id) => refLabel('activities', { id }, undefined, cat)).join(', ');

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
  (e.pendantJours === undefined ? '' : ` (${t('codex.op.pendantJours', { n: humanizeFormula(e.pendantJours, cat) })})`);

/** Effet MÉCANIQUE d'un Flow en prose JOUEUR — « Si {condition}, {conséquence}. » / « Jet de … : en cas
 *  de réussite … ». Switch EXHAUSTIF sur les 5 kinds de Flow (never en default). SOURCE UNIQUE joueur. */
export function humanizeFlow(f: Flow, etats: readonly EtatDeclare[], cat: Catalogue = catalogueDuProcessus()): string {
  switch (f.kind) {
    case 'effet': {
      const e = f.effet as EffectOp;
      if (e && e.type === 'ops') return `${e.ops.map((op) => humanizeOp(op, cat)).filter(Boolean).join(' ; ')}${dureeDeLaFeuille(e, cat)}`;
      return (f.effet as { type?: string }).type ?? '';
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
      const sujet = `${deElide(who)}${gate ? t('codex.flow.jetGate', { cond: humanizeCondition(gate, etats, false, cat) }) : ''}`;
      return t(f.test.opposed ? 'codex.flow.jetOppose' : f.test.chacun ? 'codex.flow.jetChacun' : 'codex.flow.jet', { sujet, ok: humanizeFlow(f.reussite, etats, cat) || t('codex.flow.rien'), ko: humanizeFlow(f.echec, etats, cat) || t('codex.flow.rien') });
    }
    case 'choix': {
      const cout = coutAvantageTexte(f.coutEnAvantage);
      return t('codex.flow.choix', {
        cout: cout ? t('codex.flow.choix.cout', { cout: libelleDElan('coutEnToutesLettres', { cout }, cat) }) : '',
        invite: f.invite,
        prix: f.prix ? prixLisible(f.prix, cat) : '',
        oui: humanizeFlow(f.oui, etats, cat) || t('codex.flow.rien'),
        non: flowMuet(f.non) ? '' : t('codex.flow.sinon', { sinon: humanizeFlow(f.non!, etats, cat) }),
      });
    }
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

/** Le prix d'un nœud `choix` en toutes lettres : son montant en sous de cuivre, ou la part de la base de l'Entreprise du
 *  payeur, et son payeur. MyEdO/game#5489 ; ADE3 09 l.39 ; ADE3 10 l.31 */
function prixLisible(prix: PrixDuChoix, cat: Catalogue): string {
  const payeur = libelleDeValeur(payeurSchema, prix.payeur);
  if ('deLEntreprise' in prix.montant) return t('codex.flow.choix.prix', { montant: t(`codex.flow.choix.prix.${prix.montant.deLEntreprise.base}`, { pct: prix.montant.deLEntreprise.pct }), payeur });
  const { valeur, note } = humanizeQuantite(sansLeNomLie(prix.montant.brass) as Formula, cat);
  return t('codex.flow.choix.prix', { montant: `${t('codex.op.argent.enSous', { valeur })}${note}`, payeur });
}

/** Le libellé de la Source `id` d'une sorte d'Entreprise (`apporte.sources`). PURE. ADE3 15 l.27 ; ADE3 19 l.29 */
const sourceNommee = (id: string, cat: Catalogue): string =>
  sourcesDuCatalogue(cat).find((src) => src.id === id)?.label ?? id;

/** La levée de l'effet que l'op `o` a posé : un Trait accordé retiré, un effet durable levé, une Maladresse ignorée
 *  consommée, une commission livrée. */
export function humanizeLevee(o: OpLevable, cat: Catalogue = catalogueDuProcessus()): string {
  switch (o.op) {
    case 'grantTrait': return t('codex.op.retraitDeTrait', { trait: traitLisible(o.trait, undefined, cat) });
    case 'effetDurable': return t('codex.op.retraitDEffetDurable', { effet: libelleDeValeur(effetDurableSchema, o.effet) });
    case 'maladresseIgnoree': return t('codex.op.retraitDeMaladresseIgnoree');
    case 'loseTurn': return t('codex.op.tourRendu', { quoi: quoiDuTourPerdu(o) });
    case 'commission': return t('codex.op.retraitDeCommission');
  }
  return assertNever(o);
}

/** Le fragment qui dit pourquoi le repos ne rend aucune Blessure (`refusDeRecuperation`) : seul lecteur de
 *  `rest.refus.*`, que lisent le journal (`humanizeSansObjet`) et l'écran du repos (`hote/ecran.ts`). */
export const fragmentDeRecuperation = (motif: MotifDeRefusDeRecuperation): PlayerText => t(`rest.refus.${motif}`);

/** La phrase joueur de la raison pour laquelle une op, un Effet, un événement tiré ou une étape est resté sans objet sur
 *  son sujet `name` (`RaisonSansObjet`) : la table UNIQUE que lisent le journal de l'hôte et les verdicts du noyau, patron
 *  de `humanizeRefus` ; une Durée de maladie inchangée n'y passe qu'aux verdicts, le journal la rédigeant par son fait
 *  (`texteDeDureeDeMaladie`, `hote/journal.ts`). */
export function humanizeSansObjet(r: RaisonSansObjet | FaitDeDureeDeMaladie, name: PlayerText, cat: Catalogue = catalogueDuProcessus()): string {
  if ('genre' in r) return t('rest.diseaseUnchanged', { name, disease: refLabel('maladies', { id: r.id }, undefined, cat) });
  return 'motif' in r ? sansObjetDuFlux(r, name, cat) : sansObjetDeLOp(r, name, cat);
}

/** La phrase d'une op restée sans objet (`humanizeSansObjet`). */
function sansObjetDeLOp(r: Extract<RaisonSansObjet, { op: string }>, name: PlayerText, cat: Catalogue): string {
  const psych = (id: string) => refLabel('psychologies', { id }, undefined, cat);
  switch (r.op) {
    case 'removeCondition': return r.etat ? t('op.sansPionDEtatARetirer', { name, cond: refLabel('etats', { id: r.etat }, undefined, cat) }) : t('op.sansEtatARetirer', { name });
    case 'removeTrait': return t('op.sansTraitARetirer', { name, trait: refLabel('traits', r.trait, undefined, cat) });
    case 'endPsych': return r.psych ? t('op.sansPsychologieAFinir', { name, psych: psych(r.psych) }) : t('op.sansInstanceDePsychologie', { name });
    case 'beginPsych': return r.immunisePar ? t('op.psychologieImmunisee', { name, psych: psych(r.psych), etat: psych(r.immunisePar) }) : t('op.sansPsychologieAPoser', { name, psych: psych(r.psych) });
    case 'transform': return t('op.dejaDansLaForme', { name });
    case 'endTransform': return t('op.horsDeLaForme', { name });
    case 'removePsychTrait': return t('op.sansPsychologieARetirer', { name });
    case 'sinMod': return t('op.sansPecheARetirer', { name });
    case 'cureDisease': return t('op.sansMaladieAGuerir', { name });
    case 'cureCriticalWound': return t('op.sansCritiqueAGuerir', { name });
    case 'reduceDiseaseDays': return t('rest.noDiseaseToBless', { name, ciblee: r.ciblee ? t('rest.fragTargeted') : '', benie: r.benie ? t('rest.fragAlreadyBlessed') : '' });
    case 'aideMedicale': return t('op.sansAideMedicaleAttendue', { name });
    case 'heal': return t('op.sansSoinAApporter', { name });
    case 'suppressSymptom': return t('op.sansInfectionATraiter', { name });
    case 'preventInfection': return t('op.sansCritiqueAPanser', { name });
    case 'augmentWeapon': return t('op.sansArmeAEnchanter', { name });
    case 'grantTalent': return t('op.talentAccorde.maximum', { name, talent: refLabel('talents', r.talent, undefined, cat) });
    case 'damageArmour': return t('op.sansCuirAPourrir', { name });
    case 'suppressPsych': return t('op.sansPsychologieASuspendre', { name });
    case 'deitySkillMod': return t('op.modificateurDeCompetenceDivine.sansListe', { name });
    case 'disarm': return r.fixee ? t('op.desarmementImmunise', { name, item: r.fixee.nom }) : t('op.desarmementVain', { name });
    case 'ap': return t('op.paSansLocalisation', { name });
    case 'deityBan': return t('op.interditDivin.sansDivinite', { name });
    case 'martyr': return t('op.martyrSansPretre', { name });
    case 'contractDisease': return t(`sansObjet.contagion.${r.cause}`, { name, maladie: refLabel('maladies', { id: r.maladie }, undefined, cat) });
    case 'commission': return t('eff.commissionSansPort', { label: name });
    case 'provisions': return t(r.suivi === 'vivres' ? 'eff.provisionsSansSuivi' : 'eff.eauSansSuivi');
    case 'equipage': return r.role === undefined ? t('sansObjet.equipageAuComplet', { name }) : t('sansObjet.equipageComplet', { name, role: refLabel('crewRoles', { id: r.role }, undefined, cat) });
    case 'manann': return t('sansObjet.manannDejaApplique', { name });
    case 'embuscadeDeRoute': return t('sansObjet.embuscadeSansRencontre', { name });
    case 'perilDeMer': return t('sansObjet.perilEvite', { name, peril: garanti(findSeaHazard(r.peril, cat), r.peril, 'péril en mer').label, par: r.evitePar });
    case 'navireHostile': return t('sv.hostilePasse', { label: name });
  }
  return assertNever(r);
}

/** La phrase d'un Effet, d'un événement tiré ou d'une étape resté sans objet (`humanizeSansObjet`). */
function sansObjetDuFlux(r: Extract<RaisonSansObjet, { motif: string }>, name: PlayerText, cat: Catalogue): string {
  switch (r.motif) {
    case 'sansRecuperation': return t('sansObjet.sansRecuperation', { name, raison: fragmentDeRecuperation(r.cause) });
    case 'critiqueEcartee': return r.cause === 'vehiculeRoutier' ? t('cf.coqueSansCritique', { name }) : t('cf.critiqueImpenetrable', { name, loc: locationLabel(r.localisation, r.forme) });
    case 'imparfaiteAbsorbee': return r.par ? t('sansObjet.imparfaiteEvitee', { name, source: libelleDeLEntite(r.par, cat) }) : t('cf.composanteAbsorbe', { name });
    case 'immuniteAuDomaine': return t('cf.immuniteAuDomaine', { name, spell: refLabel('spells', { id: r.sort }, undefined, cat) });
    case 'priereInterdite': return t('cf.priereInterdite', { name, spell: refLabel('spells', { id: r.sort }, undefined, cat) });
    case 'sortResiste': return t('cf.sortResiste', { name, spell: refLabel('spells', { id: r.sort }, undefined, cat) });
    case 'sortSousLeNi': return t('cf.resistanceALaMagieNI', { name, spell: refLabel('spells', { id: r.sort }, undefined, cat), dr: r.dr, ni: r.ni });
    case 'souffleSansType': return t('cf.souffleSansGenre', { name });
    case 'meteoConjuree': return t('eff.meteoConjuree', { name, what: t(r.volet === 'froid' ? 'eff.protectionDuFroid' : 'rf.heat') });
    case 'zoneSansCible': return t('cf.zoneSansCible', { spell: name });
    case 'zoneSansPlace': return t('cf.zonePersiste', { spell: name });
    case 'invocationSansCase': return t('summon.noRoom', { name });
    case 'sansPersonneADesigner': return t('op.personneAbsente', { name });
    case 'cibleAcquiseAbsente': return t('op.cibleAcquiseAbsente', { name });
    case 'roleSansTitulaire': return t('sansObjet.roleSansTitulaire', { name, role: refLabel('crewRoles', { id: r.role }, undefined, cat) });
    case 'sansVolontaire': return t('eff.volontairesAucun', { question: name });
    case 'pillageSansCargaison': return t('sansObjet.pillageSansCargaison', { name });
    case 'salissuresAuPire': return t('sansObjet.salissuresAuPire', { name, niveau: r.niveau });
    case 'bourseIntacte': return t('if.noPurseEvent');
    case 'marinSansFiche': return t('sansObjet.marinSansFiche', { name });
    case 'chuteSansDegat': return t('fall.jumpSafe', { name });
    case 'evenementDePortEcarte': return r.cause === 'relacheRefusee' ? t('sv.relacheRefusee', { label: name }) : t('sv.portTropGrand', { label: name, taille: r.tailleMax });
  }
  return assertNever(r);
}

/** L'union `U` des clés d'une table de refus, refusée vide : un `Extract` qui ne garde plus aucun motif ferait de
 *  `satisfies Record<U, MsgKey>` un `{}` qui accepte toute table. #6853 */
type NonVide<U> = [U] extends [never] ? 'extraction vide' : U;

const CLE_DE_LA_POSE = {
  horsDeLaZone: 'shipManv.refusHorsDeLaZone',
  echouage: 'shipManv.refusEchouage',
  occupee: 'shipManv.refusOccupee',
  collision: 'shipManv.refusCollision',
} as const satisfies Record<RaisonDuRefusDePose, MsgKey>;

/** La clé de chaque motif de refus sans paramètre. */
const CLE_DU_MOTIF = {
  prixSansPayeur: 'bourse.prixSansPayeur',
  calePleine: 'port.holdFull',
  surcharge: 'tf.surcharge',
  chantierInterrompu: 'fleuve.reparationInterrompue',
  sansNavire: 'port.sansNavire',
  pasAQuai: 'port.pasAQuai',
  gesteMaritimeIndisponible: 'port.gesteMaritimeIndisponible',
  sansConstructeur: 'fleuve.sansConstructeur',
  sansReparateur: 'fleuve.sansReparateur',
  sansMateriaux: 'fleuve.sansMateriaux',
  aucuneBlessureARestaurer: 'sv.aucuneBlessureARestaurer',
  entretienSansNavire: 'sact.entretienSansNavire',
  entretienIndisponible: 'sact.entretienIndisponible',
  aucuneCible: 'eff.aucuneCible',
  sansHerosVivant: 'refus.sansHerosVivant',
  aucunDialogue: 'eff.aucunDialogue',
  aucuneSceneDOrigine: 'eff.aucuneSceneDOrigine',
  atterrissageImpossible: 'eff.chuteAtterrissageRefuse',
  etablissementNonDesigne: 'eff.etablissementAbsent',
  interludeDejaOuvert: 'if.dejaOuvert',
  nuitARegler: 'repos.refus.nuitARegler',
  sansCarte: 'carte.refus.sansCarte',
  niLieuNiRoute: 'carte.refus.horsDesLieux',
  horsDesLieux: 'refus.horsDesLieux',
  enRoute: 'carte.refus.enRoute',
  horsDuTrajet: 'refus.horsDuTrajet',
  horsDuTrajetParEtapes: 'refus.horsDuTrajetParEtapes',
  horsDEtape: 'refus.horsDEtape',
  horsDeLaJournee: 'refus.horsDeLaJournee',
  etapeDejaOuverte: 'refus.etapeDejaOuverte',
  sansBeteEnSelle: 'refus.sansBeteEnSelle',
  sansBeteEnFuite: 'refus.sansBeteEnFuite',
  tenantIndesigne: 'op.tenue.tenantIndesigne',
  sansMarche: 'lieu.sansMarche',
  sansPort: 'lieu.sansPort',
  pasUnEtablissement: 'eff.developper.pasUnEtablissement',
  prerequisNonRempli: 'refus.prerequisNonRempli',
  sansRepos: 'repos.refus.aucunIci',
  campSansCompagnie: 'combat.refus.campSansCompagnie',
  groupeEngage: 'combat.refus.groupeEngage',
  offreRetiree: 'lm.offreAbsente',
  sansPriant: 'eff.petitePriereSansPriant',
  poursuiteSansParticipant: 'pursuit.none',
  soinsParLaBarre: 'medic.inCombat',
  personneASoigner: 'medic.personneASoigner',
  patientIntrouvable: 'medic.patientIntrouvable',
  infirmerieFermee: 'medic.fermee',
  jetDeSoinEnCours: 'medic.jetEnCours',
  operationEnCours: 'medic.operationEnCours',
  aideMedicaleRequise: 'medic.aidRequired',
  aucunChirurgien: 'medic.aucunChirurgien',
  aucunSoigneurDAnimal: 'medic.aucunSoigneurDAnimal',
  sansFournitures: 'heal.sansFournitures',
  poseSansTest: 'heal.poseSansTest',
  bandageAEngager: 'heal.bandageAEngager',
  exigeSoinAuxAnimaux: 'heal.exigeSoinAuxAnimaux',
  sansGuerison: 'heal.raisonSansGuerison',
  sansSoinAuxAnimaux: 'heal.raisonSansSoinAuxAnimaux',
  pasUnAnimal: 'heal.raisonPasUnAnimal',
  soinAuxAnimauxHorsActe: 'heal.raisonSoinAuxAnimauxHorsActe',
  dexteriteSansFiche: 'heal.raisonDexteriteSansFiche',
  bandageHorsEtatPanse: 'heal.bandageHorsEtatPanse',
  dexteriteHorsEtatPanse: 'heal.raisonDexteriteHorsEtatPanse',
  dexteriteSansBandages: 'heal.raisonDexteriteSansBandages',
  soinIncidentUtilise: 'heal.soinIncidentUtilise',
  soinDejaRecu: 'heal.raisonSoinDejaRecu',
  soinHorsCombat: 'heal.raisonHorsCombat',
  etatVerrouille: 'cond.locked',
  sansDetermination: 'agate.noResolve',
  etatNonPorte: 'agate.stateNotCarried',
  caracteristiqueInexistante: 'adv.caracteristiqueInexistante',
  tableEpuisee: 'adv.tableEpuisee',
  pxInsuffisants: 'adv.notEnoughXp',
  talentMax: 'adv.talentMax',
  unknownSkill: 'adv.unknownSkill',
  unknownLevel: 'adv.unknownLevel',
  sameLevel: 'adv.sameLevel',
  descenteFermee: 'adv.descenteFermee',
  levelNotCompleted: 'adv.levelNotCompleted',
  jumpNeedsGm: 'adv.jumpNeedsGm',
  especeFermee: 'adv.especeFermee',
  newCareerFirstLevel: 'adv.newCareerFirstLevel',
  notCovered: 'slot.notCovered',
  alreadyDesignated: 'slot.alreadyDesignated',
  takenByOther: 'slot.takenByOther',
  darkOnlyOne: 'slot.darkOnlyOne',
  darkNeedsNormal: 'slot.darkNeedsNormal',
  sortsImprimes: 'sortsDuPnj.refus.imprimes',
  sortsDuGabarit: 'sortsDuPnj.refus.gabarit',
  inventoryLocked: 'pf.inventoryLocked',
  backgroundInCombat: 'pf.backgroundInCombat',
  xpInCombat: 'pf.xpInCombat',
  breakInCombat: 'favor.breakInCombat',
  objetSansPorteur: 'pf.objetSansPorteur',
  giveNotFound: 'pf.giveNotFound',
  loadoutNotFound: 'pf.loadoutNotFound',
  loadoutConjured: 'pf.loadoutConjured',
  loadoutLast: 'pf.loadoutLast',
  loadoutItemNotFound: 'pf.loadoutItemNotFound',
  loadoutWorn: 'pf.loadoutWorn',
  mainInutilisable: 'pf.mainInutilisable',
  offHandIneligible: 'pf.offHandIneligible',
  offHandTwoHanded: 'pf.offHandTwoHanded',
  sangleIncompatible: 'pf.sangleIncompatible',
  ramasserInconnu: 'pf.ramasserInconnu',
  ramasserSansHeros: 'pf.ramasserSansHeros',
  introuvable: 'pos.introuvable',
  dejaAbandonnee: 'pos.dejaAbandonnee',
  possessionHorsDuGroupe: 'pos.horsDuGroupe',
  dejaAvecLeGroupe: 'pos.dejaAvecLeGroupe',
  reprendreEmbarquee: 'pos.reprendreEmbarquee',
  pasEmbarquee: 'pos.pasEmbarquee',
  embarkNotFound: 'pos.embarkNotFound',
  batailleEnCours: 'pos.batailleEnCours',
  pasMontable: 'pos.pasMontable',
  refuseLeCavalier: 'pos.refuseLeCavalier',
  pasMontee: 'pos.pasMontee',
  aucunNavire: 'pos.aucunNavire',
  calesPleines: 'pos.calesPleines',
  pasAvecLeGroupe: 'pos.pasAvecLeGroupe',
  heroOfAnotherSeat: 'pf.heroOfAnotherSeat',
  champFerme: 'pf.historique.champFerme',
  personnage: 'pf.destinee.personnage',
  attente: 'pf.destinee.attente',
  proposee: 'pf.destinee.proposee',
  figee: 'pf.destinee.figee',
  hoteSeul: 'coop.hoteSeul',
  siegeHoteSeul: 'coop.siegeHoteSeul',
  rienAREpartir: 'crea.vue.rienAREpartir',
  cotiersAvantLeJet: 'crea.vue.cotiersAvantLeJet',
  empty: 'party.action.start.empty',
  guestPending: 'party.action.start.guestPending',
  waiting: 'party.guest.waiting',
  niveauEtBudget: 'party.niveauEtBudget',
  sansFormat: 'contenuDuProjet.sansFormat',
  partyInCombat: 'pf.partyInCombat',
  seatSlotsSpent: 'pf.seatSlotsSpent',
  herosDecede: 'pf.herosDecede',
  horsDeLaReserve: 'pf.horsDeLaReserve',
  horsDUneReserve: 'pf.horsDUneReserve',
  sansReserve: 'pf.sansReserve',
  dejaDeLaCompagnie: 'pf.dejaDeLaCompagnie',
  lie: 'pf.hommeDeMain.lie',
  retourAGages: 'pf.retourAGages',
  horsDesPlaces: 'pf.hommeDeMain.horsDesPlaces',
  sansPatron: 'pf.hommeDeMain.sansPatron',
  soiMeme: 'pf.hommeDeMain.soiMeme',
  dejaCePatron: 'pf.hommeDeMain.dejaCePatron',
  patronMort: 'pf.hommeDeMain.patronMort',
  patronLie: 'pf.hommeDeMain.patronLie',
  aDesHommesDeMain: 'pf.hommeDeMain.aDesHommesDeMain',
  autreCompagnie: 'pf.hommeDeMain.autreCompagnie',
  autreSiege: 'pf.hommeDeMain.autreSiege',
  hommeDeMainMort: 'pf.hommeDeMain.mort',
  siegeHorsDeLaTable: 'coop.assign.seatUnknown',
  herosAbsentDuGroupe: 'coop.assign.heroAbsent',
  hommeDeMainSuitSonPatron: 'coop.assign.hommeDeMain',
  emplacementInconnu: 'coop.assign.slotUnknown',
  emplacementOccupe: 'coop.assign.slotTaken',
  compagnieHorsDeLaPartie: 'coop.assign.compagnieInconnue',
  compagnieDuGroupe: 'coop.assign.compagnieDuGroupe',
  siegeDuMonde: 'coop.assign.siegeDuMonde',
  participantInconnu: 'coop.participant.inconnu',
  siegeEnReconnexion: 'coop.participant.siegeAbsent',
  adversairesPlusGrands: 'agate.adversairesPlusGrands',
  alreadyAiming: 'agate.alreadyAiming',
  aucuneArmeADesarmer: 'agate.aucuneArmeADesarmer',
  frenzyOnly: 'agate.frenzyOnly',
  localGame: 'agate.localGame',
  noBattement: 'agate.noBattement',
  noBattementTarget: 'agate.noBattementTarget',
  noDesarmement: 'agate.noDesarmement',
  noDistraireTarget: 'agate.noDistraireTarget',
  noEntanglingWeapon: 'agate.noEntanglingWeapon',
  noFreeWeaponAttack: 'agate.noFreeWeaponAttack',
  noLoadedPostes: 'agate.noLoadedPostes',
  noMeleeSet: 'agate.noMeleeSet',
  noMoveToUndo: 'agate.noMoveToUndo',
  noPushbackWeapon: 'agate.noPushbackWeapon',
  noRangedWeapon: 'agate.noRangedWeapon',
  noShantySinger: 'agate.noShantySinger',
  nothingToReload: 'agate.nothingToReload',
  noTrample: 'agate.noTrample',
  pushUndercrew: 'agate.pushUndercrew',
  shantyQuartSung: 'agate.shantyQuartSung',
  singleLoadout: 'agate.singleLoadout',
  sousLEtat: 'agate.sousLEtat',
  spellNotFocusable: 'agate.spellNotFocusable',
  stateNoRecoverTest: 'agate.stateNoRecoverTest',
  unableToAct: 'agate.unableToAct',
  actionSpent: 'agate.actionSpent',
  movementStarted: 'agate.movementStarted',
  noDistraire: 'agate.noDistraire',
  noDressageEnCombat: 'agate.noDressageEnCombat',
  noDresserTarget: 'agate.noDresserTarget',
  noFrenzy: 'agate.noFrenzy',
  noIntimiderTarget: 'agate.noIntimiderTarget',
  noMomentum: 'agate.noMomentum',
  noPosteManned: 'agate.noPosteManned',
  noRank: 'agate.noRank',
  noReserveToVent: 'agate.noReserveToVent',
  noShieldsman: 'agate.noShieldsman',
  noTeamToAid: 'agate.noTeamToAid',
  notAVehicle: 'agate.notAVehicle',
  notAVessel: 'agate.notAVessel',
  notAtHelm: 'agate.notAtHelm',
  notEngaged: 'agate.notEngaged',
  notMounted: 'agate.notMounted',
  notRoundStart: 'agate.notRoundStart',
  mainTenue: 'barre.mainTenue',
  personneNAgit: 'barre.personneNAgit',
  bouclierUtilise: 'defense.refus.bouclierUtilise',
  sansCandidat: 'offre.sansCandidat',
  sansCandidatDuContexte: 'offre.sansCandidatDuContexte',
  sansEntree: 'offre.sansEntree',
  stanceHeroOnlyCrowd: 'agate.stanceHeroOnlyCrowd',
  stanceHeroOnlyHold: 'agate.stanceHeroOnlyHold',
  stanceNoCrowd: 'agate.stanceNoCrowd',
  stanceNoMovementToYield: 'agate.stanceNoMovementToYield',
  stanceNotAShot: 'agate.stanceNotAShot',
  approcheToiPourFrapper: 'cf.approcheToiPourFrapper',
  chargeHorsPortee: 'cf.chargeHorsPortee',
  desengageAvantDeRejoindre: 'cf.desengageAvantDeRejoindre',
  cibleHorsDePortee: 'cf.horsDePortee',
  meleeOutOfRange: 'cs.meleeOutOfRange',
  sansJeteur: 'jet.refus.participants.sansJeteur',
  sansPartenaire: 'cs.refus.sansPartenaire',
  sansLigneDeVue: 'cf.ligneDeVueMasquee',
  loadoutSwapped: 'agate.loadoutSwapped',
  hullHasNoBody: 'agate.hullHasNoBody',
  alreadyEngaged: 'agate.alreadyEngaged',
  cannotMove: 'agate.cannotMove',
  prone: 'agate.prone',
  cannotRun: 'agate.cannotRun',
  encercle: 'agate.encercle',
  grappleResolved: 'agate.grappleResolved',
  refusFrappeEnAttente: 'cs.refusFrappeEnAttente',
  refusFormationBloquee: 'cs.refusFormationBloquee',
  refusSansSortDissipable: 'cs.refusSansSortDissipable',
} as const satisfies Record<Exclude<RaisonDuRefus, { qui: unknown } | { id: unknown } | { sort: unknown } | { pose: unknown } | { cout: unknown }
  | { porteur: unknown } | { effet: unknown } | { regle: unknown } | { faction: unknown } | { role: unknown } | { sorte: unknown } | { texte: unknown } | { engages: unknown }
  | { acte: unknown } | { etat: unknown } | { fermeture: unknown } | { reparation: unknown } | { cap: unknown } | { domain: unknown }
  | { car: unknown } | { objet: unknown } | { chose: unknown } | { enfant: unknown } | { used: unknown } | { max: unknown }
  | { compagnie: unknown } | { siege: unknown } | { signe: unknown } | { px: unknown }
  | { edition: unknown } | { carriere: unknown } | { profil: unknown } | { talent: unknown } | { raison: unknown }
  | { par: unknown } | { vent: unknown } | { action: unknown } | { arme: unknown } | { bouclier: unknown } | { navire: unknown } | { geste: unknown }
  | { n: unknown }>['motif'], MsgKey>;

/** La clé de chaque motif de refus qui nomme son sujet (`qui`). */
const CLE_DU_NOMME = {
  sansMise: 'sact.tradeNoStake',
  priantBeni: 'eff.petitePriereBeni',
  sansCompetenceDeSoin: 'eff.medecinSansCompetenceDeSoin',
  sansActeDeSoin: 'eff.medecinSansActe',
  indiceSansNouveau: 'eff.indiceSansNouveau',
  testFerme: 'eff.testEtenduFerme',
  compagnieAilleurs: 'pf.autreLieu',
  meceneDejaPose: 'favor.mecene.deja',
  etablissementVacant: 'lieu.serviceVacant',
  echoppeFermee: 'lieu.echoppeFermee',
  sansCommerce: 'lieu.sansCommerce',
  etablissementAcheve: 'eff.developper.acheve',
  compagnieEnDouble: 'combat.refus.compagnieEnDouble',
  compagnieTenueParUnSiege: 'combat.refus.compagnieTenueParUnSiege',
  compagnieSansMembre: 'combat.refus.compagnieSansMembre',
  membreEnDouble: 'combat.refus.membreEnDouble',
  membreMort: 'combat.refus.membreMort',
  rienASoigner: 'medic.rienASoigner',
  soigneurSansActe: 'medic.soigneurSansActe',
  acteNonPropose: 'medic.acteNonPropose',
  poserHorsDuTour: 'cs.poserHorsDuTour',
  mainsGantelees: 'pf.mainsGantelees',
  unknownSlot: 'pf.unknownSlot',
  mainSansEntrainement: 'pf.mainSansEntrainement',
  seuilDeCorruption: 'pf.seuilDeCorruption',
  partyDuplicate: 'pf.partyDuplicate',
  prosthesisNotTrainable: 'pf.prosthesisNotTrainable',
  mouvementEpuise: 'geste.refus.mouvementEpuise',
  mouvementEntrelace: 'geste.refus.mouvementEntrelace',
  nonPilote: 'barre.nonPilote',
  montureEmportee: 'agate.montureEmportee',
  refusApprocheNonArmee: 'cs.refusApprocheNonArmee',
} as const satisfies Record<NonVide<Extract<RaisonDuRefus, { qui: NomDeDonnee; sort?: never; maladie?: never; par?: never; talent?: never; source?: never; etat?: never; objet?: never
  cout?: never; quoi?: never; competence?: never; raison?: never; arme?: never; cible?: never; attaque?: never }>['motif']>, MsgKey>;

/** La clé de chaque refus d'une attaque de `qui` à l'arme `arme` (`refusDeLArmeSansCible`). */
const CLE_DU_REFUS_D_ARME = {
  refusSousEffectif: 'cf.refusSousEffectif',
  refusAttaqueInterdite: 'cf.refusAttaqueInterdite',
  refusArmeQuiEntrave: 'cf.refusArmeQuiEntrave',
  refusHorsDeSaTaille: 'cf.refusHorsDeSaTaille',
  refusSansSpecialisation: 'cf.refusSansSpecialisation',
  refusEngagePistolet: 'cf.refusEngagePistolet',
  refusARecharger: 'cf.refusARecharger',
} as const satisfies Record<NonVide<Extract<RaisonDuRefus, { qui: NomDeDonnee; arme: NomDeDonnee }>['motif']>, MsgKey>;

/** La clé de chaque motif de refus qui nomme un objet porté (`objet`), hors `outOfTrade`, qui le dit `{label}`. */
const CLE_DE_L_OBJET = {
  apparenceNonAdmise: 'pf.apparenceNonAdmise',
  apparenceSansCatalogue: 'pf.apparenceSansCatalogue',
  poserConjure: 'pf.poserConjure',
  poserSansScene: 'pf.poserSansScene',
  ramasserHorsDePortee: 'pf.ramasserHorsDePortee',
  componentNotAComponent: 'pf.componentNotAComponent',
} as const satisfies Record<NonVide<Exclude<Extract<RaisonDuRefus, { objet: NomDeDonnee; qui?: never; porteur?: never; sort?: never }>, { motif: 'outOfTrade' }>['motif']>, MsgKey>;

/** La clé de chaque motif de refus qui désigne une entrée par son id. */
const CLE_DE_L_ID = {
  herosInconnu: 'eff.herosInconnu',
  lanceurAbsent: 'eff.lanceurAbsent',
  cibleAbsente: 'eff.cibleAbsente',
  sortAbsent: 'pf.spellNotFound',
  medecinAbsent: 'eff.medecinSansPnj',
  documentInconnu: 'eff.documentInconnu',
  entiteAbsente: 'eff.entiteAbsente',
  sceneInconnue: 'store.sceneMissing',
  marchandAbsent: 'mf.marchandAbsent',
  lieuInconnu: 'carte.refus.lieuInconnu',
  compagnieInconnue: 'combat.refus.compagnieInconnue',
  factionInconnue: 'op.tenue.factionInconnue',
  etablissementInconnu: 'lieu.serviceInconnu',
  rencontreInconnue: 'combat.refus.rencontreInconnue',
  adversaireAttendu: 'combat.refus.adversaireAttendu',
  adversaireSansEmplacement: 'combat.refus.adversaireSansEmplacement',
  regleOptionnelleInconnue: 'houseRules.refus.inconnue',
  ficheInconnue: 'party.ficheInconnue',
  pretireInconnu: 'party.pretireInconnu',
  actionInconnue: 'agate.actionInconnue',
} as const satisfies Record<NonVide<Extract<RaisonDuRefus, { id: string; compagnie?: never; valeur?: never }>['motif']>, MsgKey>;

/** Ce que dit l'acte du corps `acte` d'un patient qui ne porte rien qu'il traite (`besoinDuMode`). */
const SANS_BESOIN = {
  blessures: 'heal.raisonPleinesBlessures', traumatisme: 'heal.raisonSansDechirure',
  chirurgie: 'heal.raisonSansChirurgie', reeducation: 'heal.raisonSansMembre',
  infection: 'heal.raisonSansInfection',
  bandage: 'heal.raisonSansPlaieOuverte',
} as const satisfies Record<ActeDuCorps, MsgKey>;

/** La clé de chaque refus d'apprendre un sort à un héros nommé. LDB 46 l.14-20 */
const CLE_DU_SORT_DU_NOMME = {
  sortDejaConnu: 'pf.spellAlreadyKnown',
  sortInapprenable: 'pf.spellCannotLearn',
  grimoireRefuse: 'cf.grimoireRefuse',
  spellUnknown: 'pf.spellUnknown',
} as const satisfies Record<NonVide<Exclude<Extract<RaisonDuRefus, { qui: NomDeDonnee; sort: { id: string } }>, { motif: 'noFocusSkill' }>['motif']>, MsgKey>;

/** La clé du Talent de Prière que nomme un refus. LDB 10 l.109, l.625 */
const CLE_DU_TALENT_DE_PRIERE = {
  beni: 'cf.talentBeni',
  invocation: 'cf.talentInvocation',
} as const satisfies Record<NonVide<Extract<RaisonDuRefus, { talent: string }>['talent']>, MsgKey>;

/** La clé du geste de défense qu'une Défense non gagnée ferme (`fenetreDeDefense`). */
const SANS_DEFENSE_GAGNEE = {
  riposte: 'defense.refus.riposteSansDefenseGagnee',
  degats: 'defense.refus.degatsSansDefenseGagnee',
  repousser: 'defense.refus.pousseeSansDefenseGagnee',
} as const satisfies Record<NonVide<Extract<RaisonDuRefus, { motif: 'defenseNonGagnee' }>['geste']>, MsgKey>;

/** La clé de la réparation fluviale que personne ne peut tenter. */
const CLE_DE_LA_REPARATION = {
  greement: 'step.riverRepair',
  breche: 'step.fleuveReparationDeBreche',
} as const satisfies Record<NonVide<Extract<RaisonDuRefus, { reparation: unknown }>['reparation']>, MsgKey>;

/** Ce que nomme un refus de tentative, sous le catalogue : le Test d'une Compétence ou d'une Caractéristique, ou une
 *  action. */
function quoiRefuse(quoi: QuoiRefuse, cat: Catalogue): PlayerText {
  return 'action' in quoi ? t('refus.quoiAction', { action: quoi.action }) : t('refus.quoiTest', { de: deElide(testSkillLabel(quoi, cat)) });
}

/** Ce qu'une progression refusée visait, sous le catalogue : une Caractéristique, une Compétence ou un Talent. */
function cibleDeProgression(quoi: Extract<RaisonDuRefus, { motif: 'progressionRefusee' }>['quoi'], cat: Catalogue): string {
  if ('talent' in quoi) return refLabel('talents', quoi.talent, undefined, cat);
  return quoi.kind === 'caracteristique' ? CHAR_LABELS[quoi.char] : refLabel('skills', quoi.competence, undefined, cat);
}

/** La phrase joueur d'un refus (`RaisonDuRefus`) : la table UNIQUE que lisent le journal de l'hôte et les chaînes du
 *  canal IHM. */
export function humanizeRefus(r: RaisonDuRefus, cat: Catalogue = catalogueDuProcessus()): PlayerText {
  switch (r.motif) {
    case 'nonTentable': return r.qui === null ? t('refus.personneNePeutTenter', { quoi: quoiRefuse(r.quoi, cat) }) : t('refus.nePeutTenter', { qui: r.qui, quoi: quoiRefuse(r.quoi, cat) });
    case 'reparationNonTentable': return t('refus.personneNePeutTenter', { quoi: t('refus.quoiAction', { action: t(CLE_DE_LA_REPARATION[r.reparation]) }) });
    case 'pose': return t(CLE_DE_LA_POSE[r.pose], { ship: r.navire });
    case 'bourseInsuffisante': return t('bourse.montantRefuse', { cost: formatMoney(r.cout) });
    case 'sansMise': case 'priantBeni': case 'sansCompetenceDeSoin': case 'sansActeDeSoin': case 'indiceSansNouveau': case 'testFerme':
    case 'compagnieAilleurs': case 'meceneDejaPose': case 'etablissementVacant': case 'echoppeFermee': case 'sansCommerce':
    case 'etablissementAcheve': case 'compagnieEnDouble': case 'compagnieTenueParUnSiege': case 'compagnieSansMembre':
    case 'membreEnDouble': case 'membreMort': case 'rienASoigner': case 'soigneurSansActe': case 'acteNonPropose':
    case 'poserHorsDuTour': case 'mainsGantelees': case 'unknownSlot': case 'mainSansEntrainement': case 'seuilDeCorruption':
    case 'partyDuplicate': case 'prosthesisNotTrainable': case 'mouvementEpuise': case 'mouvementEntrelace':
    case 'nonPilote': case 'montureEmportee': case 'refusApprocheNonArmee':
      return t(CLE_DU_NOMME[r.motif], { name: r.qui });
    case 'frenzyMustAttack': case 'refusEngageAilleurs':
      return t(r.motif === 'frenzyMustAttack' ? 'cs.frenzyMustAttack' : 'cs.refusEngageAilleurs', { name: r.qui, foe: r.cible });
    case 'refusCibleGratuite': case 'refusCibleNonVivante':
      return t(r.motif === 'refusCibleGratuite' ? 'cs.refusCibleGratuite' : 'cs.refusCibleNonVivante', { name: r.qui, attaque: r.attaque });
    case 'binomeAuBouclier': return t(r.tientLeBouclier ? 'agate.binomeTientLeBouclier' : 'agate.binomeCouvert', { bouclier: r.bouclier });
    case 'bordeeNoArc': return t('cs.bordeeNoArc', { ship: r.navire, side: r.cote });
    case 'refusBordeeHorsPortee': return t('cs.refusBordeeHorsPortee', { ship: r.navire });
    case 'defenseNonGagnee': return t(SANS_DEFENSE_GAGNEE[r.geste]);
    case 'ripostesPortees': return t('defense.refus.ripostesPortees', { n: r.n, plafond: r.plafond });
    case 'elanInsuffisant': return libelleDElan('manqueALaDefense', { cout: r.cout, nom: r.qui, avantage: r.avantage }, cat);
    case 'apparenceNonAdmise': case 'apparenceSansCatalogue': case 'poserConjure': case 'poserSansScene': case 'ramasserHorsDePortee':
    case 'componentNotAComponent':
      return t(CLE_DE_L_OBJET[r.motif], { item: r.objet });
    case 'texte': return t('pf.destinee.texte', { max: r.max });
    case 'pxInsuffisantsDuHeros': return t('pf.notEnoughXp', { name: r.qui, cost: r.cout });
    case 'charNeedsMentor': return t('pf.charNeedsMentor', { name: r.qui, what: cibleDeProgression(r.quoi, cat) });
    case 'advancedSkillOutOfCareer': case 'skillNotAcquirable':
      return t(r.motif === 'skillNotAcquirable' ? 'pf.skillNotAcquirable' : 'pf.advancedSkillOutOfCareer', { name: r.qui, what: refLabel('skills', r.competence, undefined, cat) });
    case 'talentOutOfCareer': return t('pf.talentOutOfCareer', { name: r.qui, label: refLabel('talents', r.talent, undefined, cat) });
    case 'progressionRefusee': return t('pf.refused', { name: r.qui, what: cibleDeProgression(r.quoi, cat), reason: humanizeRefus(r.raison, cat) });
    case 'careerRefused': case 'designateRefused':
      return t(r.motif === 'careerRefused' ? 'pf.careerRefused' : 'pf.designateRefused', { name: r.qui, reason: humanizeRefus(r.raison, cat) });
    case 'componentArcaneOnly': return t('pf.componentArcaneOnly', { spell: refLabel('spells', r.sort, undefined, cat) });
    case 'componentAlreadyBound': return t('pf.componentAlreadyBound', { item: r.objet, spell: refLabel('spells', r.sort, undefined, cat) });
    case 'partyFull': return t('pf.partyFull', { max: r.max });
    case 'prosthesisTrained': return t('pf.prosthesisTrained', { name: r.qui, item: r.objet });
    case 'tenueParLIA': return t('compagnie.tenueParLIA', { compagnie: r.compagnie });
    case 'siege': case 'creationDejaOuverte': return t(r.motif === 'siege' ? 'groupe.refus.siege' : 'creation.refus.ouverte', { siege: r.siege });
    case 'varianteDUnAutreSigne': return t('crea.vue.variantesDUnAutreSigne', { signe: r.signe });
    case 'budgetInvalide': return t('party.budgetInvalide', { px: r.px, or: r.argent.gold, argent: r.argent.silver, cuivre: r.argent.brass });
    case 'editionHorsCoeur': return t('party.editionHorsCoeur', { edition: r.edition, coeur: r.coeur });
    case 'niveauHorsCarriere': return t('parcours.refus.niveau', { carriere: careerLabelFor({ career: r.carriere.id }, cat), niveau: r.niveau });
    case 'planHorsCarriere': return t('party.planHorsCarriere', { plan: r.plan.id, carriere: careerLabelFor({ career: r.carriere.id }, cat) });
    case 'aucuneEspece': return t('profil.aucuneEspece', { carriere: r.carriere.id });
    case 'profilInconnu': return t('compagnie.profilInconnu', { profil: r.profil.id });
    case 'maxiAtteint': return t('crea.maxiAtteint', { talent: refLabel('talents', r.talent, undefined, cat) });
    case 'repartitionDesPoints': return t('crea.repartitionDesPoints', { raison: humanizeRefus(r.raison, cat) });
    case 'noFocusSkill': {
      const sort = entreeDe('spells', r.sort.id, cat);
      const wind = sort && focusWindLabel(sort, cat);
      return wind ? t('agate.noFocusSkillWind', { name: r.qui, wind }) : t('agate.noFocusSkill', { name: r.qui });
    }
    case 'focusBlocked': return t('agate.focusBlocked', { reason: r.par });
    case 'reserveDUnAutreVent': return t('agate.reserveDUnAutreVent', { wind: r.vent });
    case 'offreAbsente': return t('jouerAction.refus.offreAbsente', { action: refLabel('actions', r.action, undefined, cat) });
    case 'stowTooBig': return t('pf.stowTooBig', { name: r.qui, item: r.objet });
    case 'giveSelf': case 'poserHorsDuGroupe': return t(r.motif === 'giveSelf' ? 'pf.giveSelf' : 'pf.poserHorsDuGroupe', { from: r.porteur, item: r.objet });
    case 'giveNotColocated': return t('pf.giveNotColocated', { from: r.porteur, to: r.destinataire, item: r.objet });
    case 'ailleurs': return t('pos.ailleurs', { chose: r.chose });
    case 'pasAvecLeGroupe': return t(r.geste === 'embarquer' ? 'pos.embarquerPasAvecLeGroupe' : CLE_DU_MOTIF.pasAvecLeGroupe);
    case 'embarquementNature': return t('pos.embarkNatureRefused', { childNature: r.enfant, hostNature: r.hote });
    case 'embarquementCapacite': return t('pos.embarkCapacityRefused', { used: r.used, capacity: r.capacity });
    case 'herosInconnu': case 'lanceurAbsent': case 'cibleAbsente': case 'sortAbsent': case 'medecinAbsent':
    case 'documentInconnu': case 'entiteAbsente': case 'sceneInconnue': case 'marchandAbsent':
    case 'lieuInconnu': case 'compagnieInconnue': case 'factionInconnue': case 'etablissementInconnu':
    case 'rencontreInconnue': case 'adversaireAttendu': case 'adversaireSansEmplacement': case 'regleOptionnelleInconnue':
    case 'ficheInconnue': case 'pretireInconnu': case 'actionInconnue':
      return t(CLE_DE_L_ID[r.motif], { id: r.id });
    case 'valeurNonConforme': return t('houseRules.refus.valeur', { valeur: r.valeur, id: r.id });
    case 'pointsManquants': return t('crea.points.manquant', { car: CHAR_LABELS[r.car] });
    case 'pointsSousLeMinimum': return t('crea.points.minimum', { car: CHAR_LABELS[r.car], min: r.min });
    case 'pointsAuDelaDuMaximum': return t('crea.points.maximum', { car: CHAR_LABELS[r.car], max: r.max });
    case 'totalDesPoints': return t('crea.points.total', { pose: r.pose, total: r.total });
    case 'stateLockFlee': return t('cs.stateLockFlee', { name: r.qui, etat: refLabel('etats', r.etat, undefined, cat) });
    case 'outOfTrade': return t('trade.outOfTrade', { label: r.objet });
    case 'horsListes': return t('sortsDuPnj.refus.horsListes', { sort: refLabel('spells', r.sort, undefined, cat) });
    case 'quota': return t('sortsDuPnj.refus.quota', { sort: refLabel('spells', r.sort, undefined, cat), liste: r.liste, n: r.n });
    case 'sansApprenti': return t('eff.sortSansApprenti', { spell: refLabel('spells', r.sort, undefined, cat) });
    case 'sortDejaConnu': case 'sortInapprenable': case 'grimoireRefuse': case 'spellUnknown': return t(CLE_DU_SORT_DU_NOMME[r.motif], { name: r.qui, spell: refLabel('spells', r.sort, undefined, cat) });
    case 'contenance': return t('lm.contenance', { porteur: r.porteur, libre: r.libre, capacite: r.capacite });
    case 'enCombat': return t('refus.enCombat', { effet: libelleEffet(r.effet) });
    case 'regleEteinte': return t('refus.regleEteinte', { regle: refLabel('reglesOptionnelles', r.regle, undefined, cat) });
    case 'poseurAbsent': return t('eff.poseurAbsent', { faction: refLabel('factions', r.faction, undefined, cat) });
    case 'roleSansTitulaire': return t('eff.roleSansTitulaire', { role: refLabel('crewRoles', r.role, undefined, cat) });
    case 'maladieDejaPortee': return t('eff.maladieDejaPortee', { name: r.qui, disease: refLabel('maladies', r.maladie, undefined, cat) });
    case 'sansNiveau': return t('eff.batir.sansNiveau', { sorte: refLabel('lieuxServices', r.sorte, undefined, cat) });
    case 'accesReserve': return r.texte;
    case 'adversaireTropNombreux': return t('combat.refus.adversaireTropNombreux', { engages: r.engages, max: r.max });
    case 'membreHorsReserve': return t('combat.refus.membreHorsReserve', { id: r.id, compagnie: r.compagnie });
    case 'projectileSansCible': return t('cs.magicMissileNeedsTarget', { spell: refLabel('spells', r.sort, undefined, cat) });
    case 'sansLigneDeVue': return r.sort ? t('cf.sansLigneDeVue', { spell: refLabel('spells', r.sort, undefined, cat) }) : t(CLE_DU_MOTIF.sansLigneDeVue);
    case 'sortHorsDePortee': case 'zoneHorsDePortee':
      return t(r.motif === 'zoneHorsDePortee' ? 'cf.zoneHorsDePortee' : 'cf.sortHorsDePortee', { spell: refLabel('spells', r.sort, undefined, cat), range: r.portee });
    case 'refusSousEffectif': case 'refusAttaqueInterdite': case 'refusArmeQuiEntrave': case 'refusHorsDeSaTaille': case 'refusSansSpecialisation':
    case 'refusEngagePistolet': case 'refusARecharger':
      return t(CLE_DU_REFUS_D_ARME[r.motif], { name: r.qui, arme: r.arme });
    case 'tirTropProche': return t('cf.refusPorteeMin', { arme: r.arme, bande: r.bande });
    case 'tirHorsArc': return t('cf.refusArc', { arme: r.arme, cote: r.cote });
    case 'armesADistanceBannies': case 'tirEmpecheParLeTemps':
      return t(r.motif === 'tirEmpecheParLeTemps' ? 'cf.tirEmpecheParLeTemps' : 'cf.refusArmeBannie', { arme: r.arme });
    case 'sansMunition': return t('cf.refusSansMunition', { munition: r.munition, arme: r.arme });
    case 'fearNoApproach': return t('cs.fearNoApproach', { name: r.qui, feared: r.source });
    case 'incantationBloquee': case 'priereBloquee': return t(r.motif === 'priereBloquee' ? 'cf.priereImpossible' : 'cf.incantationImpossible', { name: r.qui, reason: r.par });
    case 'talentDePriereManquant': return t('cf.talentDePriereManquant', { name: r.qui, talent: t(CLE_DU_TALENT_DE_PRIERE[r.talent]) });
    case 'talentRetireParLePeche':
      return t('cf.talentRetireParLePeche', { cult: refLabel('gods', r.culte, undefined, cat), name: r.qui, talent: t(CLE_DU_TALENT_DE_PRIERE[r.talent]), sin: r.peche, threshold: r.seuil });
    case 'priereImposee': return t('agate.prayerForAction', { name: r.qui, source: r.source });
    case 'rienATraiter': return estActeDuCorps(r.acte) ? t(SANS_BESOIN[r.acte]) : t('heal.raisonSansEtat', { etat: entreeDe('etats', r.acte, cat)?.label ?? r.acte });
    case 'verrouParActe': case 'verrouJusquALaFinDeLaRencontre':
      return t(r.motif === 'verrouParActe' ? 'cond.lockedByAct' : 'cond.lockedJusquALaFinDeLaRencontre', { acte: libelleDeValeur(acteDeDeverrouillageSchema, r.acte) });
    case 'verrouDeLEtat': { const raison = entreeDe('etats', r.etat.id, cat)?.lockedReason; return raison != null ? dataLabel(raison) : t('cond.locked'); }
    case 'determinationSansFenetre':
      return t('cond.refusDeterminationVerrou', { cond: refLabel('etats', r.etat, undefined, cat), src: refLabel(r.source.category, { id: r.source.id }, undefined, cat) });
    case 'jetFerme': return libelleDeLaFermeture(r.fermeture);
    case 'domainCap': return t('slot.domainCap', { cap: r.cap });
    case 'prevDomain': return t('slot.prevDomain', { domain: refLabel('domains', r.domain, undefined, cat), advances: r.advances, known: r.known });
    default: return t(CLE_DU_MOTIF[r.motif]);
  }
}

/** Le refus `r` rédigé (`humanizeRefus`) ; `null` sans refus. */
export const refusDit = (r: RaisonDuRefus | null, cat: Catalogue = catalogueDuProcessus()): PlayerText | null => r && humanizeRefus(r, cat);

/** Wrapper : effet de Flow rendu comme UNE phrase (majuscule initiale). Utilisé par `describe`. */
export function humanizeFlowSentence(f: Flow, etats: readonly EtatDeclare[], cat: Catalogue = catalogueDuProcessus()): string {
  return enTete(humanizeFlow(f, etats, cat));
}

/** Bonus d'incantation d'un Domaine (`castBonus`) en français JOUEUR — « +10 par cible affectée par En
 *  flammes dans un rayon égal à votre Bonus de Force Mentale en mètres ». Contexte PLEIN TEXTE (fact
 *  « Bonus d'incantation », `registry.ts`) : ni jargon (« ≤ BFM m »), ni Markdown — État et Caractéristique
 *  en libellé résolu, jamais l'id brut. */
export function humanizeCastBonus(cb: { bonus: number; perCondition: string; radiusStat: CharKey }, cat: Catalogue = catalogueDuProcessus()): string {
  return t('codex.castBonus', { bonus: cb.bonus, etat: refLabel('etats', { id: cb.perCondition }, undefined, cat), car: CHAR_LABELS[cb.radiusStat] });
}
