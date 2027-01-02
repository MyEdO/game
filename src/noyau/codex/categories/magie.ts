/** Les catégories du Codex : la magie et ses surcharges. */

import type { ArcanePhenomenon, ArcaneTable, PhenomenonTestMod } from '../../../data/schemas/catalogue/arcanePhenomena';
import { voiesDuTestAuChoix } from '../../../engine/voiesDuTest';
import { lierLesTirages } from '../../../engine/tiragesDeFlow';
import { type Catalogue, type EntreeDuDataset, coeurDeLaPartie, collectionDuCatalogue, entreeDe } from '../../../data/schemas/catalogue/catalogue';
import {
  type CodexCategorySpec,
  type CodexFact,
  type FicheDeSpec,
  type CodexRow,
  type CodexSection,
  ETATS_DU_CODEX,
  chips,
  depuisEnveloppe,
  fact,
  factNomme,
  facts,
  intitule,
  ficheDeTableDeRefs,
  idRefRow,
  join,
  reverseSections,
  sections,
} from '../fiche';
import { t as tr } from '../../../i18n';
import { type RangeeDe, deDeTirageDe, rangeesDe } from '../../../data/schemas/rangees';
import type * as miscastDef from '../../../data/schemas/defs/magie/miscast';
import { type DiceSpec, formatDice } from '../../../engine/dice';
import type { GameOp } from '../../../data/schemas/grammaire/mecanique/typesDesOps';
import { LIBELLE_DE_GRAVITE, type OpAuPeche, contrecoupALier } from '../../../engine/miscast';
import { effetDeContrecoup, humanizeCastBonus, humanizeNiMod, humanizeScopeDeMagie } from '../mots/flux';
import { humanizeCondition } from '../mots/conditions';
import { humanizeFormula, humanizePerSL } from '../mots/nombres';
import { humanizeOp } from '../humanize';
import { mentionDeLObjetVise } from '../mots/noms';
import {
  libelleDAuteur,
  natureDuSort,
  refLabel as refLabelAuCatalogue,
  testSkillLabel as testSkillLabelAuCatalogue,
} from '../../../data/schemas/catalogue/libelles';
import type { Formula } from '../../../engine/ops/formules';
import { libelleDeDifficulte, locationLabel, montantAffiche } from '../../../engine/types';
import { bandeAuDe, deDeLaTableTiree, facesDuDe, fourchette } from '../../../engine/tables';
import { findArcanePhenomenonById } from '../../../data/schemas/catalogue/arcanePhenomena';
import { libelleDeValeur } from '../../../data/schemas/grammaire/meta';
import { file as fichierPhenomenes, phenomenonKindSchema, phenomenonTestSchema, saturationTierSchema } from '../../../data/schemas/defs/magie/arcane-phenomena';
import { avecSigne } from '../../../lib/avecSigne';
import type { CastingNumberMod } from '../../../engine/castingNumber';
import { libelleDesPAIgnores } from '../../../engine/armourBypass';
import { degatsContreDits, effectsSection, passiveSection, spellFlowSection, surincantationSection } from '../describe';
import { sectionsDesFlows } from '../flowsDesChamps';
import { file as fichierDomaines } from '../../../data/schemas/defs/magie/domains';
import { file as fichierSorts } from '../../../data/schemas/defs/magie/spells';
import { graviteDuTirageSchema } from '../../../data/schemas/grammaire/valeurs/plages';
import { garanti } from '../../../lib/garanti';
import { matiereDArmureSchema } from '../../../data/schemas/grammaire/valeurs/armure';
import { formatSpellDuration, formatSpellRange, formatSpellTarget } from '../../../engine/spellRangeFormat';
import { commandementsDe, penitencesDe } from '../../../engine/magic';
import * as vents from '../../../data/schemas/defs/magie/vents-tourbillonnants';
import type { CleCodex } from '../../../data/schemas/_cles-de-dataset.generated';
import { enTexte } from '../../../lib/enTexte';
import { presagesDuSort } from '../../../engine/optionsDuLancement';


/** Rubriques d'ANATOMIE D'UN RITUEL (`VDM 12 l.19-35`) portées par `ritual` : rendues
 *  dans l'ORDRE imprimé, en lignes `text` (Markdown verbatim passé à `<Prose>`). `NI`, `PX
 *  d'apprentissage` et `Description` n'y figurent pas : ils vivent dans les faits d'en-tête et la
 *  prose de la fiche. */
const ritualSection = (r: EntreeDuDataset<'spells'>['ritual']): CodexSection | null =>
  r
    ? {
        title: tr('codex.fiche.rituel'),
        layout: 'list',
        // Un sous-en-tête SYNTHÉTISÉ (nu) par rubrique, puis le CHAMP seul — le texte rendu est
        // alors le verbatim du champ, adressable (`ritual.<champ>`). Un `**Composants :** …` inline
        // mêlait libellé fabriqué et verbatim : pas un champ, donc pas un porteur.
        rows: ([
          ['type', 'codex.fiche.type'], ['components', 'codex.fiche.composants'], ['conditions', 'codex.fiche.conditions'],
          ['sacrifices', 'codex.fiche.sacrifices'], ['consequences', 'codex.fiche.consequences'],
        ] as const).flatMap(([champ, libelle]): CodexRow[] => {
          const text = r[champ];
          return text === undefined ? [] : [{ t: 'sub', label: tr(libelle) }, { t: 'text', text }];
        }),
      }
    : null;

/** Fait de Rituel imprimé avec sa PARENTHÈSE de difficulté réduite (`VDM 12 l.40` : « **NI :** 50
 *  (25) », `VDM 12 l.42` : « **PX d'apprentissage :** 200 (100) ») — la rubrique **Type** du Rituel dit
 *  à qui elle s'ouvre, `ritualReduction` (`src/engine/grimoire.ts`) l'applique au lanceur. */
const withReduced = (value: unknown, reduced: number | undefined): unknown =>
  value == null || reduced == null ? value : `${enTexte(value)} (${reduced})`;

/** Ce qu'il faut savoir du Sort `s` pour le lancer : les faits de sa fiche, dans son ordre. MyEdO/game#7945 */
export const faitsDeLancement = (s: EntreeDuDataset<'spells'>, cat: Catalogue): Record<'ni' | 'portee' | 'cible' | 'duree', CodexFact | null> => ({
  ni: fact('codex.fiche.ni', s.parts ? s.parts.map((p) => `${p.cn} (${refLabelAuCatalogue('domains', p, undefined, cat)})`).join(', ') : withReduced(s.cn ?? (s.ritual?.cnFrom === undefined ? null : tr('codex.fiche.niDeLaCreature', { formule: humanizeFormula(s.ritual.cnFrom, cat) })), s.ritual?.reduced?.cn)),
  portee: fact('codex.fiche.portee', s.range ? formatSpellRange(s.range) : null),
  cible: fact('codex.fiche.cible', s.target ? formatSpellTarget(s.target) : null),
  duree: fact('codex.fiche.duree', s.duration ? formatSpellDuration(s.duration, cat) : null),
});

type MiscastRowEntry = RangeeDe<typeof miscastDef>;

/** Libellé lisible d'un montant au dialecte du Péché (nombre / dé / terme de Péché / somme —
 *  `FormuleAuPeche`, `grammaire/valeurs/formules.ts`). Le terme de Péché n'est résolu qu'à l'exécution (Points de
 *  Péché du lanceur) : ici, affichage d'AUTEUR (« 1d10 + Points de Péché »), jamais une valeur bakée. */
function miscastAmountLabel(a: unknown): string {
  if (typeof a === 'number') return String(a);
  if (a && typeof a === 'object') {
    if ('sinPoints' in a) return tr('codex.miscast.sinPoints');
    if ('sum' in a) return (a as { sum: unknown[] }).sum.map(miscastAmountLabel).join(' + ');
    if ('dice' in a) return formatDice((a as { dice: DiceSpec }).dice);
  }
  return String(a);
}

/** Une op d'une rangée ou de son Test imbriqué ; `formuleEnMots` dit le terme de Péché de celles qu'`humanizeOp` rend. */
function miscastOpRow(o: GameOp | OpAuPeche, cat: Catalogue): CodexRow {
  switch (o.op) {
    case 'condition': {
      if (o.valueParDR) return { t: 'text', text: humanizeOp(o as GameOp, cat) };
      const { id } = o.id as { id: string };
      const label = refLabelAuCatalogue('etats', { id }, undefined, cat);
      const value = o.value != null ? miscastAmountLabel(o.value) : null;
      const dur = o.durationRounds != null ? tr('codex.fiche.roundS', { v: miscastAmountLabel(o.durationRounds), compte: Number(o.durationRounds) }) : undefined;
      const show = value && value !== '1' ? `${value} × ${label}` : label;
      return { t: 'ref', category: 'etats', id, label, show, ...(dur ? { badge: dur } : {}) };
    }
    case 'wounds': {
      // LDB 46 l.66, l.72 ; LDB 40 l.66.
      const ignore = [o.ignoreTB ? tr('codex.fiche.leBonusDEndurance') : null, o.ignoreAP ? tr('codex.fiche.lesPa') : null].filter(Boolean);
      // CRB 042 l.41, l.53
      const drapeaux = `${o.jusquAZero ? tr('codex.fiche.jusquAZero') : ''}${o.critiqueAZero ? tr('codex.fiche.critiqueAZero') : ''}`;
      return { t: 'kv', ...intitule('codex.fiche.blessures'), v: `${miscastAmountLabel(o.amount)}${ignore.length ? tr('codex.fiche.ignorant', { v: ignore.join(tr('codex.fiche.et')) }) : ''}${o.localisationAuHasard ? tr('codex.op.blessures.localisationAuHasard') : ''}${drapeaux}` };
    }
    case 'corruption':
      return { t: 'kv', ...intitule('codex.fiche.corruption'), v: tr('codex.fiche.pointS', { v: humanizeFormula(o.amount as Formula, cat), compte: Number(o.amount) }) };
    case 'reduceToZero':
      return { t: 'text', text: tr('codex.fiche.pointsDeBlessureReduitsA0') };
    case 'castPenalty': {
      const skill = o.skill as { id: string } | undefined;
      const skillId = skill?.id;
      const dur = o.rounds != null ? tr('codex.fiche.roundS', { v: miscastAmountLabel(o.rounds), compte: Number(o.rounds) })
        : o.heures != null ? tr('codex.fiche.heureS', { v: miscastAmountLabel(o.heures), compte: Number(o.heures) })
        : o.minutes != null ? tr('codex.fiche.minuteS', { v: miscastAmountLabel(o.minutes), compte: Number(o.minutes) })
        : o.jours != null ? tr('codex.fiche.jourS', { v: miscastAmountLabel(o.jours), compte: Number(o.jours) }) : undefined;
      const eff = effetDeContrecoup({ blocked: !!o.blocked, dissipation: !!o.dissipation, maxZeroDR: !!o.maxZeroDR, mod: o.mod as number | undefined, skill }, cat);
      return skillId
        ? { t: 'ref', category: 'skills', id: skillId, label: refLabelAuCatalogue('skills', skill!, undefined, cat), show: `${eff}${dur ? ` (${dur})` : ''}` }
        : { t: 'kv', ...intitule('codex.fiche.magie'), v: `${eff}${dur ? ` (${dur})` : ''}` };
    }
    case 'deitySkillMod': {
      const dur = 'durationHours' in o ? tr('codex.fiche.heureS', { v: miscastAmountLabel(o.durationHours), compte: Number(o.durationHours) }) : tr('codex.fiche.jourS', { v: miscastAmountLabel(o.durationDays), compte: Number(o.durationDays) });
      const qui = o.pick === 'all' ? tr('codex.fiche.toutes') : tr('codex.fiche.uneTireeAuHasard');
      return { t: 'kv', ...intitule('codex.fiche.competencesAssocieesAuDieu'), v: `${o.unite === 'dr' ? montantAffiche({ dr: o.mod as number }) : (o.mod as number)} (${qui} ; ${dur})` };
    }
    case 'deityBan':
      return { t: 'kv', ...intitule('codex.fiche.benedictionsEtMiraclesDuDieu'), v: tr('codex.fiche.echouentJourS', { v: miscastAmountLabel(o.durationDays), compte: Number(o.durationDays) }) };
    case 'prayerForAction':
      return { t: 'kv', ...intitule('codex.fiche.action'), v: tr('codex.fiche.testDePriereImposeRoundS', { v: miscastAmountLabel(o.durationRounds), compte: Number(o.durationRounds) }) };
    default:
      return { t: 'text', text: humanizeOp(o as GameOp, cat) };
  }
}

/** Section « Test imbriqué » d'une entrée miscast (« Résistance Accessible ou Sonné »), palier
 *  `onFailHard` inclus (« si vous échouez avec DR ≤ N → EN PLUS »). */
function miscastTestSection(t: NonNullable<MiscastRowEntry['test']>, cat: Catalogue): CodexSection {
  const who = testSkillLabelAuCatalogue(t.test, cat) ?? tr('codex.fiche.test');
  const rows: CodexRow[] = [
    { t: 'kv', ...intitule('codex.fiche.test'), v: `${who} ${libelleDeDifficulte(t.test.difficulty!, coeurDeLaPartie(cat))}` },
    { t: 'sub', label: tr('codex.fiche.echec') },
    ...t.echec.map((op) => miscastOpRow(op, cat)),
  ];
  if (t.onFailHard) rows.push({ t: 'sub', label: tr(t.onFailHard.remplace ? 'codex.fiche.echecDrRemplace' : 'codex.fiche.echecDr', { dr: t.onFailHard.dr }) }, ...t.onFailHard.ops.map((op) => miscastOpRow(op, cat)));
  return { title: tr('codex.fiche.testImbrique'), layout: 'list', rows };
}

/** La durée commune des effets d'une rangée, dans son unité. CRB 070 l.177 */
function dureeDeRangee(d: NonNullable<MiscastRowEntry['duration']>): string {
  if (d.durationRounds != null) return tr('codex.fiche.roundS', { v: miscastAmountLabel(d.durationRounds), compte: Number(d.durationRounds) });
  if (d.durationMinutes != null) return tr('codex.fiche.minuteS', { v: miscastAmountLabel(d.durationMinutes), compte: Number(d.durationMinutes) });
  return tr('codex.fiche.heureS', { v: miscastAmountLabel(d.durationHours), compte: Number(d.durationHours) });
}

/** Item Codex d'une entrée de table miscast (Incantation Imparfaite / Colère des dieux) — plage d100 →
 *  nom, effet immédiat (`ops`, dialecte) + Test imbriqué éventuel + relance : ses jets sur la table de sa gravité, celle
 *  de la table à défaut (`gravite`) ; celle d'une rangée à table du Domaine ne se joue qu'à défaut de cette table. */
function miscastRowItem(rangee: MiscastRowEntry, table: EntreeDuDataset<'imparfaites'>, cat: Catalogue): FicheDeSpec {
  const e = lierLesTirages(contrecoupALier(rangee), (de) => de);
  const relance = e.domainTable ? undefined : e.relance;
  const visee = relance?.gravite ?? table.gravite;
  return depuisEnveloppe(e, {
    group: libelleDAuteur(table, cat),
    sub: bandeAuDe(deDeLaTableTiree(table), e.min, e.max),
    meta: facts(relance ? fact('codex.fiche.relance', `${relance.fois ?? 1} × ${tr(visee ? LIBELLE_DE_GRAVITE[visee] : 'step.incantationImparfaite')}`) : null),
    sections: () => sections(
      e.autour ? { title: tr('codex.fiche.autourDuLanceur'), layout: 'list', rows: [
        { t: 'text', text: tr(e.autour.centreCompris ? 'codex.fiche.rayonAutourCompris' : 'codex.fiche.rayonAutour', { m: humanizeFormula(e.autour.radiusM as Formula, cat) }) },
        ...(e.autour.onlyGroups?.length ? [{ t: 'kv', ...intitule('codex.fiche.groupesConcernes'), v: e.autour.onlyGroups.map((id) => refLabelAuCatalogue('groups', { id }, undefined, cat)).join(', ') } as CodexRow] : []),
        ...(e.autour.parmi ? [{ t: 'kv', ...intitule('codex.fiche.parmi'), v: humanizeCondition(e.autour.parmi, ETATS_DU_CODEX, false, cat) } as CodexRow] : []),
        ...(e.autour.auLanceur?.length ? [{ t: 'sub', label: tr('codex.fiche.auLanceur') } as CodexRow, ...e.autour.auLanceur.map((op) => miscastOpRow(op, cat))] : []),
        ...(e.autour.siPersonne?.length ? [{ t: 'sub', label: tr('codex.fiche.siPersonneAPortee') } as CodexRow, ...e.autour.siPersonne.map((op) => miscastOpRow(op, cat))] : []),
      ] } : null,
      e.sortAuHasard ? { title: tr('codex.fiche.sortAuHasard'), layout: 'list', rows: [{ t: 'text', text: tr('codex.fiche.cibleTireeAutour', { m: humanizeFormula(e.sortAuHasard.radiusM, cat) }) }] } : null,
      e.duration ? { title: tr('codex.fiche.dureeDesEffets'), layout: 'list', rows: [{ t: 'text', text: dureeDeRangee(e.duration) }] } : null,
      e.ops?.length ? { title: tr('codex.fiche.effetImmediat'), layout: 'list', rows: e.ops.map((op) => miscastOpRow(op, cat)) } : null,
      e.targetOps?.length ? { title: tr('codex.fiche.effetSurLesCibles'), layout: 'list', rows: e.targetOps.map((op) => miscastOpRow(op, cat)) } : null,
      e.test ? miscastTestSection(e.test, cat) : null,
    ),
  }, cat);
}

/** Une rangée de Test (`PhenomenonTestMod`) → ligne Codex (Incantation/Focalisation +N DR, portée). */
function testModRow(m: PhenomenonTestMod, cat: Catalogue): CodexRow {
  const tests = m.tests.map((t) => libelleDeValeur(phenomenonTestSchema, t)).join(' / ');
  const drText = m.drMax != null && m.dr != null && m.drMax !== m.dr
    ? tr('difficulty.montantDR', { mod: `${avecSigne(m.dr)}…${avecSigne(m.drMax)}` })
    : montantAffiche(m.mod === undefined ? { dr: m.dr ?? 0 } : { value: m.mod });
  const v = [
    drText,
    m.drDie ? `1d${m.drDie.faces}/${m.drDie.divide}${tr('codex.fiche.parRound')}` : undefined,
    humanizeScopeDeMagie(m.scope, cat),
    m.windRestricted ? tr('codex.fiche.ventSDuSite') : undefined,
    m.surReussite ? tr('codex.fiche.siLeTestReussit') : undefined,
    m.siLeDe ? tr('codex.fiche.siLeDeMontre', { chiffre: m.siLeDe.contient, de: formatDice(m.siLeDe.dr) }) : undefined,
  ].filter(Boolean).join(' · ');
  return { t: 'kv', k: tests, v };
}

/** Une rangée de modificateur de Niveau d'Incantation (`CastingNumberMod`) → ligne Codex. */
const niModRow = (m: CastingNumberMod, cat: Catalogue): CodexRow =>
  ({ t: 'kv', ...intitule('codex.fiche.niveauDIncantation'), v: humanizeNiMod(m, cat) });

/** La section des modificateurs de Niveau d'Incantation `mods`, `null` sans aucun. */
const niModsSection = (mods: readonly CastingNumberMod[] | undefined, cat: Catalogue): CodexSection | null =>
  (mods?.length ? { title: tr('codex.fiche.modificateursDeNiveauDIncantation'), layout: 'list', rows: mods.map((m) => niModRow(m, cat)) } : null);

/** Fait « Saturation environnementale » portée par un phénomène (`ArcanePhenomenon.saturation`). */
function phenomenonSaturationFact(s: ArcanePhenomenon['saturation'], cat: Catalogue): CodexFact | null {
  if (!s) return null;
  const value = [
    s.levelsPerYear ? tr('codex.fiche.niveauAn', { levelsPerYear: avecSigne(s.levelsPerYear) }) : undefined,
    s.levelsPerMonth ? tr('codex.fiche.niveauMois', { levelsPerMonth: avecSigne(s.levelsPerMonth) }) : undefined,
    s.niveaux ? tr('codex.fiche.niveauX', { levels: avecSigne(s.niveaux) }) : undefined,
    s.saufAvec ? tr('codex.fiche.saufAvec', { noms: s.saufAvec.map((id) => findArcanePhenomenonById(id, cat)?.label ?? id).join(', ') }) : undefined,
  ].filter(Boolean).join(' · ');
  return fact('codex.fiche.saturationEnvironnementale', value || null);
}

/** Rangées d'une table du chapitre (`ArcaneTable.entries`, plage d100/d10 → libellé), Domaine(s) liés
 *  quand la rangée en désigne (Flux magique). */
function arcaneTableRows(t: ArcaneTable, cat: Catalogue): CodexRow[] {
  return t.entries.map((r) => ({
    t: 'kv',
    k: fourchette(r.min, r.max, facesDuDe(deDeLaTableTiree(t))),
    v: [r.label, r.domains?.length ? `(${r.domains.map((d) => refLabelAuCatalogue('domains', { id: d }, undefined, cat)).join(', ')})` : undefined].filter(Boolean).join(' '),
  } as CodexRow));
}

type SortDuCodex = EntreeDuDataset<'spells'>;
/** Les PA qu'une touche de Projectile magique ignore, à la suite de ses Dégâts. */
const mentionDesPAIgnores = (bypass: SortDuCodex['bypass']): string =>
  bypass === 'all' ? tr('codex.fiche.ignorePa') : bypass === undefined ? '' : tr('codex.fiche.ignorePaDe', { pa: libelleDesPAIgnores(bypass) });

/** Ce qui règle la touche d'un Sort : qui son Projectile frappe, où, quand, et son Souffle. LDB 47 l.505 ; LDB 48 l.147-149,
 *  l.582 ; CRB 070 l.441-453 ; CRB 071 l.65, l.87, l.127, l.207, l.237-239, l.444 */
function faitsDeLaTouche(s: SortDuCodex, cat: Catalogue): (CodexFact | null)[] {
  const { missileContre, voisins, impactDiffere: impact, breathAttack: souffle } = s;
  return [
    fact('codex.fiche.projectileContre', missileContre ? humanizeCondition(missileContre, ETATS_DU_CODEX, false, cat) : null),
    fact('codex.fiche.degatsContre', s.degatsContre ? degatsContreDits(s.degatsContre, ETATS_DU_CODEX, cat) : null),
    fact('codex.fiche.autresCiblesDeLaZone', voisins?.damage !== undefined ? tr('codex.fiche.degatsDrBfm', { v: `${voisins.damage} + `, v2: mentionDesPAIgnores(voisins.bypass), v3: '' }) : null),
    fact('codex.fiche.autresCiblesTouchees', voisins?.parmi ? humanizeCondition(voisins.parmi, ETATS_DU_CODEX, false, cat) : null),
    fact('codex.fiche.localisationFrappee', s.localisation ? locationLabel(s.localisation) : s.localisationAuChoix ? tr('codex.fiche.auChoixDuLanceur') : null),
    fact('codex.fiche.objetVise', s.cibleObjet ? mentionDeLObjetVise(s.cibleObjet, cat) : null),
    fact('codex.fiche.contactDuSort', s.contactALaMain ? tr('codex.fiche.aLaMain') : null),
    fact('codex.fiche.imparfaite', s.imparfaite ? tr('codex.fiche.imparfaite.detail', { sort: refLabelAuCatalogue('spells', s.imparfaite, undefined, cat) }) : null),
    fact('codex.fiche.impactDiffere', impact ? tr('codex.fiche.impactDiffere.detail', {
      rounds: impact.rounds,
      tests: voiesDuTestAuChoix(impact.test).map(({ test, difficulty }) => tr('codex.fiche.impactDiffere.test', { sujet: testSkillLabelAuCatalogue(test, cat) ?? tr('codex.fiche.jet'), difficulte: libelleDeDifficulte(difficulty, coeurDeLaPartie(cat)) })).join(' / '),
      choix: humanizeFormula(impact.metresParDR, cat),
      hasard: typeof impact.metresParDRNegatif === 'object' && 'sides' in impact.metresParDRNegatif ? formatDice(impact.metresParDRNegatif) : humanizeFormula(impact.metresParDRNegatif, cat),
    }) : null),
    fact('codex.fiche.degatsDuSouffle', souffle ? humanizeFormula(souffle.indice, cat) : null),
    ...(souffle?.types ?? []).map((l) => factNomme(refLabelAuCatalogue('breathTypes', l.type, undefined, cat), join(
      l.damage === undefined ? tr('codex.fiche.sansDegats') : avecSigne(l.damage),
      [...l.domains.map((id) => refLabelAuCatalogue('domains', { id }, undefined, cat)), ...(l.dieux ?? []).map((id) => refLabelAuCatalogue('gods', { id }, undefined, cat))].join(', '),
    ))),
  ];
}

export const CATEGORIES_MAGIE = {
  arcanePhenomena: {
    ordre: 'livre', label: 'codex.fiche.magieEnvironnementale', group: 'magie', sourceRef: 'VDM 85',
    build: (_bibliotheque, cat) => {
      const d = cat[fichierPhenomenes];
      if (!d) return [];
      return [
        ...[...d.saturationLevels].sort((a, b) => a.ordre - b.ordre).map((l) => depuisEnveloppe(l, {
          group: tr('codex.fiche.paliersDeSaturation'),
          meta: facts(
            fact('codex.fiche.effetsDeSaturation', fourchette(l.effectsMin, l.effectsMax)),
            fact('codex.fiche.peutSeCorrompre', l.corruption ? tr('codex.fiche.chanceDeCorruption', { v: l.corruption.chance, astre: refLabelAuCatalogue('astres', l.corruption.astre, undefined, cat) }) : null),
            l.gatedByRule ? { label: tr('codex.fiche.regleRequise'), value: refLabelAuCatalogue('reglesOptionnelles', l.gatedByRule, undefined, cat), kref: { category: 'reglesOptionnelles', id: l.gatedByRule.id, label: refLabelAuCatalogue('reglesOptionnelles', l.gatedByRule, undefined, cat) } } : null,
          ),
          sections: () => sections({ title: tr('codex.fiche.modificateursDeTest'), layout: 'list', rows: (l.testMods ?? []).map((m) => testModRow(m, cat)) }),
        }, cat)),
        ...d.windSaturationEffects.map((w) => depuisEnveloppe({ ...w, label: `${w.ventDeMagie} — ${refLabelAuCatalogue('domains', w.domain, undefined, cat)}` }, {
          group: tr('codex.fiche.effetsDeSaturationParVent'),
          sub: w.environments.join(', '),
          sections: () => sections(
            { title: tr('codex.fiche.effetsDeSaturation'), layout: 'list', rows: w.effects.map((e) => ({ t: 'kv', k: libelleDeValeur(saturationTierSchema, e.tier), v: e.label } as CodexRow)) },
            // Surnoms : des ÉTIQUETTES (un surnom par rangée), aucune entité désignée → pastille nue.
            w.surnoms.length ? { title: tr('codex.fiche.surnoms'), layout: 'chips', rows: w.surnoms.map((s) => ({ t: 'chip', label: s } as CodexRow)) } : null,
          ),
        }, cat)),
        ...d.phenomena.map((p) => depuisEnveloppe(p, {
          group: tr('codex.fiche.phenomenesArcaniques'), sub: libelleDeValeur(phenomenonKindSchema, p.kind),
          meta: facts(
            phenomenonSaturationFact(p.saturation, cat),
            fact('codex.fiche.influenceMalfaisante', p.influenceMalveillante ? 'oui (WFJDR 236)' : null),
            fact('codex.fiche.incantationCritique', p.critOnTens ? tr('codex.fiche.deuxFoisPlusProbableDoubleOu') : null),
            p.doubleLesInvocationsDe ? { label: tr('codex.fiche.invocationsDoublees'), value: refLabelAuCatalogue('traits', p.doubleLesInvocationsDe, undefined, cat), kref: { category: 'traits', id: p.doubleLesInvocationsDe.id, label: refLabelAuCatalogue('traits', p.doubleLesInvocationsDe, undefined, cat) } } : null,
            p.cancelsTraitId ? { label: tr('codex.fiche.annuleLeTrait'), value: refLabelAuCatalogue('traits', p.cancelsTraitId, undefined, cat), kref: { category: 'traits', id: p.cancelsTraitId.id, label: refLabelAuCatalogue('traits', p.cancelsTraitId, undefined, cat) } } : null,
            p.controlFlux ? fact('codex.fiche.controleDuFlux', tr('codex.fiche.testDeFocalisation', { v: libelleDeDifficulte(p.controlFlux.difficulty, coeurDeLaPartie(cat)) ?? p.controlFlux.difficulty })) : null,
            p.overcastPerSpell ? fact('codex.fiche.surincantationParSort', formatDice(p.overcastPerSpell.dice)) : null,
            p.stonePropertySlots ? fact('codex.fiche.proprietesDePierreGardienne', String(p.stonePropertySlots.max)) : null,
            p.draws ? fact('codex.fiche.tirages', String(p.draws)) : null,
            p.gatedByRule ? { label: tr('codex.fiche.regleRequise'), value: refLabelAuCatalogue('reglesOptionnelles', p.gatedByRule, undefined, cat), kref: { category: 'reglesOptionnelles', id: p.gatedByRule.id, label: refLabelAuCatalogue('reglesOptionnelles', p.gatedByRule, undefined, cat) } } : null,
          ),
          sections: () => sections(
            p.testMods?.length ? { title: tr('codex.fiche.modificateursDeTest'), layout: 'list', rows: p.testMods.map((m) => testModRow(m, cat)) } : null,
            niModsSection(p.niMods, cat),
            passiveSection(p.passive, undefined, cat),
            effectsSection(p.effects, ETATS_DU_CODEX, tr('codex.fiche.effetsDeclenches'), cat),
            ...sectionsDesFlows(fichierPhenomenes, p, ['offres'], cat, ['phenomena']),
            p.tableId || p.fluxTableId
              ? {
                title: tr('codex.fiche.tableAssociee'), layout: 'list',
                rows: [p.tableId, p.fluxTableId].flatMap((r) => (r ? [r.id] : [])).map((id) => {
                  const { label } = garanti(d.tables.find((x) => x.id === id), id, 'table de phénomène arcanique');
                  return { t: 'ref', category: 'arcanePhenomena', id, label, show: label } as CodexRow;
                }),
              }
              : null,
          ),
        }, cat)),
        ...d.tables.map((t) => depuisEnveloppe(t, {
          group: tr('codex.fiche.rubriqueTables'), sub: tr('codex.fiche.rangeeS', { length: t.entries.length, die: formatDice(t.die) }),
          sections: () => sections({ title: tr('codex.fiche.tirage', { die: formatDice(t.die) }), layout: 'list', rows: arcaneTableRows(t, cat) }),
        }, cat)),
      ];
    },
  },
  imparfaites: {
    ordre: 'livre', label: 'codex.fiche.imparfaites', group: 'magie',
    build: (_bibliotheque, cat) => collectionDuCatalogue('imparfaites', cat).map((table) => {
      const fiche = ficheDeTableDeRefs(table, table, 'imparfaiteRows', cat);
      return {
        ...fiche,
        meta: facts(fact('codex.fiche.graviteDeLaTable', table.gravite && libelleDeValeur(graviteDuTirageSchema, table.gravite))),
        sections: () => sections(
          table.remplace ? {
            title: tr('codex.fiche.tablesRemplacees'), layout: 'list',
            rows: [
              ...table.remplace.tables.map((id): CodexRow => {
                const remplacee = garanti(entreeDe('imparfaites', id, cat), id, 'table d’Incantation Imparfaite remplacée');
                return { t: 'ref', category: 'imparfaites', id, label: remplacee.label, show: libelleDAuteur(remplacee, cat) };
              }),
              { t: 'kv', ...intitule('codex.fiche.quand'), v: humanizeCondition(table.remplace.when, ETATS_DU_CODEX, false, cat) },
            ],
          } : null,
          ...(fiche.sections?.() ?? []),
        ),
      };
    }),
  },
  imparfaiteRows: {
    ordre: 'livre', label: 'codex.fiche.imparfaiteRows', group: 'magie',
    // Vue en LECTURE des rangées de toutes les tables, une fiche chacune, groupées par leur table. Édition = catégorie
    // « Tables d’Incantations Imparfaites » (source unique).
    build: (_bibliotheque, cat) => collectionDuCatalogue('imparfaites', cat).flatMap((table) => table.entries.map((e) => miscastRowItem(e, table, cat))),
  },
  domains: {
    label: 'codex.fiche.domaines', genre: 'codex.genre.domaines', group: 'magie',
    build: (bibliotheque, cat) => collectionDuCatalogue('domains', cat).map((d) => depuisEnveloppe(d, {
      meta: facts(
        fact('codex.fiche.focalisation', d.focalisation?.map((spec) => refLabelAuCatalogue('skills', { id: 'focalisation', spec }, undefined, cat)).join(', ')),
        fact('codex.fiche.armureIgnoree', d.armureIgnoree?.map((m) => libelleDeValeur(matiereDArmureSchema, m)).join(', ')),
        fact('codex.fiche.projectile', d.missile ? tr('codex.fiche.ignoreLesPa', { v: d.missile.bypass === 'metal' ? tr('codex.fiche.metalliques') : tr('codex.fiche.nonMagiques'), v2: d.missile.bonusFromBypass ? tr('codex.fiche.degats2') : '' }) : null),
        fact('codex.fiche.bonusDIncantation', d.castBonus ? humanizeCastBonus(d.castBonus, cat) : null),
        fact('codex.fiche.postIncantation', d.casterOps?.length ? tr('codex.fiche.opSAuLanceur', { length: d.casterOps.length }) : null),
      ),
      sections: () => sections(
        chips(tr('codex.fiche.tableDesImparfaites'), d.contrecoup?.imparfaites ? [idRefRow('imparfaites', d.contrecoup.imparfaites.table.id, undefined, undefined, cat)] : []),
        effectsSection(d.effects, ETATS_DU_CODEX, tr('codex.fiche.ridersALaTouche'), cat),
        surincantationSection(d.surincantation, ETATS_DU_CODEX, cat),
        ...sectionsDesFlows(fichierDomaines, d, ['surmenage'], cat),
        ...reverseSections('domains', d.id, bibliotheque, cat),
      ),
    }, cat)),
  },
  petitsProdiges: {
    label: 'codex.fiche.petitsProdiges', genre: 'codex.genre.petitsProdiges', group: 'magie',
    // ADE3 79 l.7-15
    build: (bibliotheque, cat) => collectionDuCatalogue('petitsProdiges', cat).map((p) => depuisEnveloppe(p, {
      group: refLabelAuCatalogue('domains', p.domain, undefined, cat),
      meta: facts(
        fact('codex.fiche.prixEnDr', p.geste || p.reponse ? String(p.geste?.dr ?? p.reponse) : tr('codex.fiche.prixEnDr.auChoix')),
        fact('codex.fiche.coutDuGeste', p.geste ? tr(`codex.op.gesteOffert.${p.geste.cout ?? 'action'}`) : null),
      ),
      sections: () => sections(
        spellFlowSection(p.geste?.flow, ETATS_DU_CODEX, undefined, cat),
        effectsSection(p.effects, ETATS_DU_CODEX, tr('codex.fiche.effetsDeclenches'), cat),
        ...reverseSections('petitsProdiges', p.id, bibliotheque, cat),
      ),
    }, cat)),
  },
  spells: {
    label: 'codex.fiche.sorts', genre: 'codex.genre.sorts', group: 'magie',
    build: (bibliotheque, cat) => collectionDuCatalogue('spells', cat).map((s) => {
      const lancement = faitsDeLancement(s, cat);
      return depuisEnveloppe(s, {
      sub: join(...natureDuSort(s, cat)),
      meta: facts(
        lancement.ni,
        fact('codex.fiche.vents', s.ventsDeMagie?.map((id) => refLabelAuCatalogue('domains', { id }, undefined, cat)).join(', ')),
        fact('codex.fiche.pxDApprentissage', withReduced(s.ritual?.xp, s.ritual?.reduced?.xp)),
        lancement.portee,
        lancement.cible,
        lancement.duree,
        fact('codex.fiche.avecUnBienDeLaCible', s.avecUnBienDeLaCible ? join(formatSpellRange(s.avecUnBienDeLaCible.range), formatSpellDuration(s.avecUnBienDeLaCible.duration, cat)) : null),
        fact('codex.fiche.conditionDeLancement', s.conditionDeLancement ? humanizeCondition(s.conditionDeLancement, [], false, cat) : null),
        fact('codex.fiche.usageUnique', s.once ? tr(`codex.fiche.usageUnique.${s.once}`) : null),
        fact('codex.fiche.origineVO', s.titreVO ? join(s.titreVO, s.livreVO ? refLabelAuCatalogue('books', s.livreVO, undefined, cat) : null) : null),
        fact('codex.fiche.projectile', s.missile ? tr('codex.fiche.degatsDrBfm', { v: s.damage ? `${humanizeFormula(s.damage, cat)} + ` : '', v2: mentionDesPAIgnores(s.bypass), v3: `${s.bonusFromBypass ? tr('codex.fiche.paAjoutes') : ''}${s.ignoreBE ? tr('codex.fiche.ignoreBe') : ''}${s.damageParDR ? ` · ${humanizePerSL(s.damageParDR)}` : ''}${s.severiteDesCritiques ? ` · ${tr('codex.op.armeAugmentee.severite', { n: s.severiteDesCritiques })}` : ''}` }) : null),
        ...faitsDeLaTouche(s, cat),
      ),
      sections: () => sections(
        // VDM 12 l.19-35
        ritualSection(s.ritual),
        spellFlowSection(s.effects, ETATS_DU_CODEX, undefined, cat),
        effectsSection(s.declenches, ETATS_DU_CODEX, tr('codex.fiche.aLaSuiteDuSort'), cat),
        spellFlowSection(s.voisins?.effects, ETATS_DU_CODEX, tr('codex.fiche.autresCiblesDeLaZone'), cat),
        spellFlowSection(s.echec, ETATS_DU_CODEX, tr('codex.fiche.effetsDeLEchec'), cat),
        ...sectionsDesFlows(fichierSorts, s, ['ritual', 'target'], cat),
        surincantationSection([...(s.surincantation ?? []), ...(presagesDuSort(s.id, cat)?.groupes ?? [])], ETATS_DU_CODEX, cat),
        ...reverseSections('spells', s.id, bibliotheque, cat),
      ),
    }, cat);
    }),
  },
  gods: {
    label: 'codex.fiche.dieux', genre: 'codex.genre.dieux', group: 'magie',
    build: (_bibliotheque, cat) => collectionDuCatalogue('gods', cat).map((c) => depuisEnveloppe(c, {
      sub: c.titre,
      meta: facts(
        fact('codex.fiche.commandements', commandementsDe(c.id, cat).map((k) => `${k.label} (${tr('codex.fiche.peche', { n: k.peche })})`).join(' ; ')),
        fact('codex.fiche.penitences', penitencesDe(c.id, cat).map((p) => p.label).join(' ; ')),
      ),
      sections: () => sections(
        chips(tr('codex.fiche.aspectDe'), c.aspectDe ? [idRefRow('gods', c.aspectDe.id, undefined, undefined, cat)] : []),
        chips(tr('codex.fiche.serviteurDivin'), c.serviteur ? [idRefRow('creatures', c.serviteur.id, undefined, undefined, cat)] : []),
        chips(tr('codex.fiche.cadenceDesActesDeFoi'), commandementsDe(c.id, cat).length || penitencesDe(c.id, cat).length ? [idRefRow('regles', 'actes-de-foi', undefined, undefined, cat)] : []),
        chips(tr('codex.fiche.benedictions'), c.blessings.map((id) => idRefRow('spells', id, undefined, undefined, cat))),
        chips(tr('codex.fiche.benedictionsAuChoix'), c.prieresAuChoix ? [{ t: 'text', text: tr('codex.fiche.parTalentDePriere', c.prieresAuChoix) }] : []),
        chips(tr('codex.fiche.miracles'), c.miracles.map((id) => idRefRow('spells', id, undefined, undefined, cat))),
        chips(tr('codex.fiche.miraclesFacultatifs'), (c.miraclesFacultatifs ?? []).map((id) => idRefRow('spells', id, undefined, undefined, cat))),
        chips(tr('codex.fiche.sortsDuChaos'), (c.chaosSpells ?? []).map((id) => idRefRow('spells', id, undefined, undefined, cat))),
        chips(tr('codex.fiche.competencesAssociees'), c.associatedSkills.map((id) => idRefRow('skills', id, undefined, undefined, cat))),
      ),
    }, cat)),
  },
  ventsTourbillonnants: {
    ordre: 'livre', label: 'codex.fiche.ventsTourbillonnants', group: 'magie',
    // LDB 46 l.182-192
    build: (_bibliotheque, cat) => {
      const tableau = cat[vents.file];
      if (!tableau) return [];
      const de = deDeTirageDe<typeof vents>(tableau);
      return rangeesDe<typeof vents>(tableau).map((e) => ({
        id: e.id, label: e.label, sub: bandeAuDe(de, e.min, e.max),
        meta: facts(fact('codex.fiche.modificateur', avecSigne(e.mod))),
      }));
    },
  },
} satisfies Partial<Record<CleCodex, CodexCategorySpec>>;
