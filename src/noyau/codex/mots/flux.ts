/** Les effets et leurs tests en mots. */
import type { PhenomenonScope } from '../../../data/schemas/catalogue/arcanePhenomena';
import {
  type CoutDuChoix,
  type PartDeLEntreprise,
  type PrixDuChoix,
  type SujetDuJet,
  payeurSchema,
} from '../../../data/schemas/grammaire/mecanique/valeursDOp';
import { type Catalogue, type EntreeDuDataset, coeurDeLaPartie } from '../../../data/schemas/catalogue/catalogue';
import type { PlayerText } from '../../../i18n/playerText';
import { INDICE_TEMPLATE } from '../../../engine/indiceDeLInstance';
import { deElide, enTete, t } from '../../../i18n';
import { libelleDElan } from '../../../engine/elan';
import { type Flow, libelleEffet } from '../../../data/schemas/defs-scenes/effets';
import { type EffectOp, type FlowTest, optionDOffice } from '../../../engine/flowCore';
import { avecLArgument } from '../../../engine/marcheDuFlux';
import { catalogueDuProcessus } from '../../../data/catalogueDuProcessus';
import { groupesLabel, refLabel, testSkillLabel, type TestDeclare } from '../../../data/schemas/catalogue/libelles';
import { avecSigne } from '../../../lib/avecSigne';
import { CHAR_LABELS, DIFFICULTE_PAR_DEFAUT, type Difficulty, libelleDeDifficulte } from '../../../engine/types';
import type { PassifDInversion } from '../../../data/schemas/grammaire/mecanique/typesDesOps';
import { libelleDeValeur } from '../../../data/schemas/grammaire/meta';
import { contexteDeTestSchema } from '../../../data/schemas/grammaire/valeurs/enums';
import type { CastingNumberMod, CastingNumberScope } from '../../../engine/castingNumber';
import { assertNever, deFormule, humanizeFormula, montantEnMonnaie } from './nombres';
import type { EtatDeclare } from '../../../data/schemas/defs-scenes/formes-d-etat';
import { humanizeCondition, repartitionDite } from './conditions';
import { humanizeOp } from '../humanize';
import { type FlowADire, estDeBoucle, feuilleDeBoucleDite } from './feuilleDeBoucle';
import type { Formula } from '../../../engine/ops/formules';
import { donneDuTalentSchema } from '../../../data/schemas/defs/personnages/talents';
import { testDeFouleSchema } from '../../../data/schemas/grammaire/sort';
import { findEffectTableById } from '../../../data/schemas/catalogue/effectTables';
import { domaineDuChaosSchema } from '../../../data/schemas/grammaire/mecanique/conditions';

/** Libellé du coût d'un nœud `choix`, commun à la fenêtre du choix, à la phrase joueur et au détail technique ; `sorte`
 *  celui de l'élan. AA 49 l.11 */
export function libelleDuCout(cout: CoutDuChoix, sorte: 'cout' | 'coutEnToutesLettres', cat: Catalogue): PlayerText {
  const points = cout.points === INDICE_TEMPLATE ? 'X' : cout.points;
  if (cout.en === 'determination') return t('determination.cout', { cout: points });
  if (cout.en === 'fate') return t('destin.cout', { cout: points });
  if (cout.en === 'focalisation') return t('codex.flow.choix.coutEnFocalisation', { cout: points });
  return cout.en === 'fortune' ? t('chance.cout', { cout: points }) : libelleDElan(sorte, { cout: points }, cat);
}

/** Les options d'un `choix` qui se disent : la dernière se tait quand elle ne joue rien (renoncer) ; celle qui propose les
 *  entrées d'une source se dit « au choix », sans les effets que l'entrée remplit. Lecture PARTAGÉE par tous les lecteurs. */
export const optionsDites = <O extends { label: string; parmi?: unknown; flow?: FlowADire }>(options: readonly O[]): readonly O[] =>
  (optionDOffice(options).flow ? options : options.slice(0, -1)).map((o) => (o.parmi
    ? { ...o, label: t('opt.parmi', { option: o.label, entree: t('codex.flow.choix.parmi') }), ...(o.flow ? { flow: avecLArgument(o.flow, {}) } : {}) } : o));

/** L'effet d'une pénalité d'incantation, phrase du Codex : SOURCE UNIQUE de l'op `castPenalty` et de la
 *  rangée du dialecte miscast (`categories/magie.ts`). */
export function effetDeContrecoup(o: { blocked?: boolean; dissipation?: boolean; maxZeroDR?: boolean; mod?: number; skill?: { id: string }; doublesImparfaits?: 'mineure' | 'majeure'; doublesRates?: 'dissipation' | 'horsMagie' }, cat: Catalogue = catalogueDuProcessus()): string {
  const quoi = o.skill ? deElide(refLabel('skills', o.skill, undefined, cat)) : t('codex.op.malusDIncantation.magie');
  if (o.blocked) return t('codex.op.malusDIncantation.bloque', { quoi }) + (o.dissipation ? t('codex.op.malusDIncantation.dissipation') : '');
  if (o.maxZeroDR) return t('codex.op.malusDIncantation.priere');
  const doubles = [...(o.doublesImparfaits ? [t(`codex.op.malusDIncantation.doublesImparfaits.${o.doublesImparfaits}`)] : []), ...(o.doublesRates ? [t(`codex.op.malusDIncantation.doublesRates.${o.doublesRates}`)] : [])];
  if (doubles.length) return doubles.join(' ; ');
  return t('codex.op.malusDIncantation', { mod: avecSigne(o.mod ?? 0), quoi });
}

/** Le Test que nomme une inversion par sa Compétence ou sa Caractéristique. */
export const sujetInverse = (o: SujetDuJet & { competenceDeGain?: true; competenceDuTest?: true }, cat: Catalogue): string | undefined =>
  (o.skill ? refLabel('skills', o.skill, undefined, cat) : o.competenceDeGain ? t('codex.op.jetonDInversion.gain') : o.competenceDuTest ? t('codex.op.jetonDInversion.duTest') : o.characteristic ? t('codex.op.jetonDInversion.car', { car: deElide(CHAR_LABELS[o.characteristic]) }) : undefined);

/** Rendu joueur d'une inversion portée en passif. DPG 34 l.237, l.249, l.337, l.349 */
export function humanizeInversionPassive(o: PassifDInversion, cat: Catalogue): string {
  if (o.incantationAdverse) return t(o.incantationAdverse === 'enVue' ? 'codex.op.inversion.vue' : 'codex.op.inversion.incantation');
  const quoi = sujetInverse(o, cat) ?? (o.menace ? t('codex.op.inversion.contre', { menace: refLabel('talents', { id: 'resistance', spec: o.menace }, undefined, cat) }) : t('codex.op.inversion.tout'));
  const envers = o.groupes ? t('codex.op.modificateurDeTest.contre', { traits: o.groupes.map((id) => refLabel('groups', { id }, undefined, cat)).join(t('codex.ou')) }) : '';
  return `${t('codex.op.inversion', { quoi })}${o.contexte ? ` ${libelleDeValeur(contexteDeTestSchema, o.contexte)}` : ''}${envers}`;
}

/** Portée d'un modificateur de Test/NI environnemental (Domaines/Vent dominant/Magie du Chaos/Sorts
 *  nommés…) → texte compact, liens Domaine/Sort résolus par `refLabel`. */
export function humanizeScopeDeMagie(scope: PhenomenonScope | CastingNumberScope | undefined, cat: Catalogue): string | undefined {
  if (!scope) return undefined;
  const parts: (string | undefined)[] = [
    scope.domains?.length ? scope.domains.map((d) => refLabel('domains', { id: d }, undefined, cat)).join(', ') : undefined,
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

// ---------------------------------------------------------------------------
// Flow
// ---------------------------------------------------------------------------

/** La durée TIRÉE d'une feuille `ops` (`pendantJours`), en suffixe ; vide sans elle. */
export const dureeDeLaFeuille = (e: EffectOp, cat: Catalogue = catalogueDuProcessus()): string =>
  (e.pendantJours === undefined ? '' : ` (${t('codex.op.pendantJours', { n: humanizeFormula(e.pendantJours, cat), compte: Number(e.pendantJours) })})`);

/** La Difficulté posée d'un Test (`difficulty`, celle de chacune de ses voies `ou`, `difficultyBy`), à la suite de son nom ; vide sans elle. */
// lecture déclarée : la fiche du Codex dit la Difficulté que la donnée écrit
export function difficulteDuJet({ difficulty, difficultyBy, ou }: Pick<FlowTest, 'difficulty' | 'difficultyBy' | 'ou'>, etats: readonly EtatDeclare[], cat: Catalogue): string {
  const dite = (d: Difficulty): string => libelleDeDifficulte(d, coeurDeLaPartie(cat));
  return [
    difficulty ? ` ${dite(difficulty)}` : '',
    ...(ou ?? []).map((voie) => (voie.difficulty && voie.difficulty !== difficulty ? t('codex.flow.difficulte.voie', { voie: testSkillLabel(voie, cat) ?? t('codex.flow.unTest'), difficulte: dite(voie.difficulty) }) : '')),
    ...(difficultyBy ?? []).map((ligne) => {
      const cond = humanizeCondition(ligne.when, etats, false, cat);
      if ('difficulty' in ligne) return t('codex.flow.difficulte.si', { difficulte: dite(ligne.difficulty), cond });
      const n = Math.abs(ligne.crans);
      return t(ligne.crans > 0 ? 'codex.flow.difficulte.plusFacileSi' : 'codex.flow.difficulte.plusDifficileSi', { n, cond });
    }),
  ].join('');
}

/** Ce qu'un nœud `test` ajoute au nom de son Test : sa Difficulté (`difficulteDuJet`), l'auteur qui le jette (`jeteur`) et la valeur
 *  qu'il compte (`valeur`), la monture qui le peut (`parLaMonture`), ceux du bord qui le font (`parLeBord`), la valeur de son adversaire, qui s'oppose (`face`) et ce que porte son opposition, le DR
 *  exigé (`requireSL`), l'Incantation à battre (`contre`), le dé qu'il vaut sans jet (`deImpose`) et l'État dont
 *  chaque pion le refait (`parPion`). #7491 ; TOS 28 l.107 */
export const precisionsDuJet = (test: Pick<FlowTest, 'difficulty' | 'difficultyBy' | 'ou' | 'jeteur' | 'parLaMonture' | 'parLeBord' | 'value' | 'opposed' | 'drRequis' | 'contre' | 'deImpose' | 'parPion'>, etats: readonly EtatDeclare[], cat: Catalogue): string => {
  const { jeteur, parLaMonture, parLeBord, value: valeur, opposed, drRequis: requireSL, contre, deImpose, parPion } = test;
  return [
    difficulteDuJet(test, etats, cat),
    jeteur ? t('codex.flow.jetDeLAuteur') : '',
    parLaMonture ? t('codex.flow.jetDeLaMonture') : '',
    parLeBord ? t('codex.flow.jetDuBord') : '',
    valeur ? t('codex.flow.jetDeValeur', { n: valeur }) : '',
    opposed?.value ? t('codex.flow.jetContreValeur', { n: opposed.value }) : '',
    opposed?.face ? t(`codex.flow.jetFace.${opposed.face}`) : '',
    requireSL ? t('codex.flow.jetAuDR', { n: requireSL }) : '',
    contre ? t('codex.flow.contreLIncantation') : '',
    opposed?.drDeLAttaquant !== undefined ? t('codex.flow.drDeLAttaquant', { n: humanizeFormula(opposed.drDeLAttaquant, cat) }) : '',
    opposed?.drCible ? t('codex.flow.opposeEtendu', { n: opposed.drCible }) : '',
    deImpose ? t('codex.flow.deImpose', { de: deImpose.de, cond: humanizeCondition(deImpose.when, etats, false, cat) }) : '',
    parPion ? t('codex.flow.jetParPion', { etat: refLabel('etats', parPion, undefined, cat) }) : '',
  ].join('');
};

/** Les adversaires qu'un nœud `pourChaque` laisse au choix de l'auteur. HEPG 30 ; TOS 29 */
export const adversairesAuChoixDits = ({ count: nombre, range: portee, engages, enVue, autourDeLaCible }: Extract<Extract<Flow, { kind: 'pourChaque' }>['who'], { auChoix: unknown }>['auChoix'], cat: Catalogue): string =>
  [t(autourDeLaCible ? 'codex.flow.auChoix.autourDeLaCible' : 'codex.flow.auChoix', { n: humanizeFormula(nombre, cat), compte: Number(nombre) }), engages ? t('codex.flow.auChoix.engages') : '', portee === undefined ? '' : t(autourDeLaCible ? 'codex.flow.auChoix.portee.autourDeLaCible' : 'codex.flow.auChoix.portee', { n: humanizeFormula(portee, cat) }), enVue ? t('codex.flow.auChoix.enVue') : ''].join('');

/** Un Flow absent, ou une `sequence` sans étape, qui n'a rien à dire. */
export const flowMuet = (f: FlowADire | undefined): boolean => !f || (f.kind === 'sequence' && f.etapes.length === 0);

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

/** Les étapes qui tirent toutes de même sur une table, une par Domaine du Chaos du lanceur : la formule une fois, puis la table de chaque
 *  Domaine ; `undefined` si elles disent autre chose. EDOC 103 l.9-15 */
function tablesParDomaineDuChaos(etapes: readonly FlowADire[], cat: Catalogue): string | undefined {
  const branches = etapes.flatMap((s) => {
    if (s.kind !== 'si' || s.sinon || s.condition.kind !== 'casterChaosDomain' || s.alors.kind !== 'effet' || s.alors.effet.type !== 'ops') return [];
    const [op, ...autres] = s.alors.effet.ops;
    if (autres.length || op?.op !== 'rollTable' || !op.table) return [];
    const { label: table } = findEffectTableById(op.table.id, cat);
    return [{
      formule: humanizeFlow(s.alors, [], cat).replace(t('codex.op.jetSurTable.table', { table }), t('codex.op.jetSurTable.tableDuDomaine')),
      branche: t('codex.flow.parDomaineDuChaos.branche', { table, dieu: libelleDeValeur(domaineDuChaosSchema, s.condition.is) }),
    }];
  });
  if (branches.length < 2 || branches.length < etapes.length || new Set(branches.map((b) => b.formule)).size > 1) return undefined;
  return t('codex.flow.parDomaineDuChaos', { formule: branches[0].formule, branches: branches.map((b) => b.branche).join(', ') });
}

/** Les deux Compétences du Test combiné `noeud`, et ce que `dit` chacune de ses branches, celle d'une réussite partielle
 *  absente disant l'échec ; `undefined` d'un Test simple. LDB 12 l.206 */
export function combineDit<F>({ test, echec, premiereSeule = echec, secondeSeule = echec }: { test: TestDeclare; echec: F; premiereSeule?: F; secondeSeule?: F }, dit: (f: F) => string, cat: Catalogue) {
  if (!test.combined) return undefined;
  const nom = (v: NonNullable<typeof test.combined>) => testSkillLabel(v, cat) ?? t('codex.flow.unTest');
  return { premiere: nom({ skill: test.skill, characteristic: test.characteristic }), seule: dit(premiereSeule), seconde: nom(test.combined), autre: dit(secondeSeule) };
}

/** Effet MÉCANIQUE d'un Flow en prose JOUEUR — « Si {condition}, {conséquence}. » / « Jet de … : en cas
 *  de réussite … ». Switch EXHAUSTIF sur les kinds de Flow (never en default). SOURCE UNIQUE joueur. */
export function humanizeFlow(f: FlowADire, etats: readonly EtatDeclare[], cat: Catalogue = catalogueDuProcessus()): string {
  switch (f.kind) {
    case 'effet': {
      const e = f.effet;
      if (e.type === 'ops') return `${e.ops.map((op) => humanizeOp(op, cat)).filter(Boolean).join(' ; ')}${dureeDeLaFeuille(e, cat)}`;
      return estDeBoucle(e) ? feuilleDeBoucleDite(e, cat) : e.type === 'setFlag' ? '' : libelleEffet(e.type);
    }
    case 'sequence': return tablesParDomaineDuChaos(f.etapes, cat) ?? f.etapes.map((s) => humanizeFlow(s, etats, cat)).filter(Boolean).join(' ; ');
    case 'si': {
      const base = t('codex.flow.si', { cond: humanizeCondition(f.condition, etats, false, cat), alors: humanizeFlow(f.alors, etats, cat) });
      return flowMuet(f.sinon) ? base : `${base}${t('codex.flow.sinon', { sinon: humanizeFlow(f.sinon!, etats, cat) })}`;
    }
    case 'test': {
      const who = testSkillLabel(f.test, cat) ?? t('codex.flow.unTest');
      // lecture déclarée : la fiche Codex dit la Condition d'accès authorée
      const { when: gate } = f.test;
      const sujet = `${deElide(who)}${precisionsDuJet(f.test, etats, cat)}${gate ? t('codex.flow.jetGate', { cond: humanizeCondition(gate, etats, false, cat) }) : ''}`;
      const dit = (branche: FlowADire): string => humanizeFlow(branche, etats, cat) || t('codex.flow.rien');
      const combine = combineDit(f, dit, cat);
      if (combine) return t(f.test.opposed ? 'codex.flow.jetCombineOppose' : 'codex.flow.jetCombine', { ...combine, sujet, ok: dit(f.reussite), ko: dit(f.echec) });
      if (f.test.tiers) return t('codex.flow.jetDuTiers', { creature: refLabel('creatures', f.test.tiers, undefined, cat), sujet, ok: dit(f.reussite), ko: dit(f.echec) });
      return t(f.test.chacun ? `codex.flow.jetChacun.${f.test.chacun}` as const : f.test.opposed ? 'codex.flow.jetOppose' : f.test.interlocuteur ? 'codex.flow.jetDeLInterlocuteur' : 'codex.flow.jet', { oppose: f.test.opposed ? t('codex.flow.jetChacun.oppose') : '', sujet, ok: dit(f.reussite), ko: dit(f.echec) });
    }
    case 'choix': {
      return t(f.par ? 'codex.flow.choixDeLaCible' : 'codex.flow.choix', { chacun: f.chacunParmi ? t('codex.flow.choix.chacun', { groupes: groupesLabel(f.chacunParmi, cat) }) : '', invite: f.invite, options: optionsDites(f.options).map((o) => {
        const effet = o.flow ? humanizeFlow(o.flow, etats, cat) : '';
        return t(effet ? 'codex.flow.choix.option' : 'codex.flow.choix.option.muette', {
          label: o.label, effet,
          cout: o.cout ? t('codex.flow.choix.cout', { cout: libelleDuCout(o.cout, 'coutEnToutesLettres', cat) }) : '',
          prix: o.price ? prixLisible(o.price, cat) : '',
          quand: o.when ? t('codex.flow.choix.quand', { cond: humanizeCondition(o.when, etats, false, cat) }) : '',
        });
      }).join(' ; ') });
    }
    case 'repartition': return t('codex.flow.repartition', { ...repartitionDite(f, etats, cat), effet: f.effects ? humanizeFlow(f.effects, etats, cat) : t('codex.flow.repartition.effetsDuSort') });
    case 'pourChaque': {
      const faire = humanizeFlow(f.faire, etats, cat) || t('codex.flow.rien');
      return typeof f.who === 'object' && 'autourDe' in f.who ? t(`codex.flow.pourChaque.autourDe.${f.who.autourDe}`, { m: f.who.radiusM, faire }) : typeof f.who === 'object' && 'near' in f.who ? t('codex.flow.pourChaque.near', { m: f.who.radiusM, faire }) : typeof f.who === 'object' ? t('codex.flow.pourChaque.auChoix', { qui: adversairesAuChoixDits(f.who.auChoix, cat), faire }) : t(f.aPortee ? 'codex.flow.pourChaque.aPortee' : 'codex.flow.pourChaque', { faire });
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

/** Le prix d'un nœud `choix` en toutes lettres : son montant, ou la part de la base de l'Entreprise du
 *  payeur, et son payeur. MyEdO/game#5489 ; ADE3 09 l.39 ; ADE3 10 l.31 */
function prixLisible(prix: PrixDuChoix, cat: Catalogue): string {
  const payeur = libelleDeValeur(payeurSchema, prix.payeur);
  if (!prix.montant) return t('codex.flow.choix.prix', { montant: (prix.objets ?? []).flatMap((o) => ('objet' in o ? [t('opt.auCout.objet', { nombre: o.count, objet: refLabel('trappings', o.objet, undefined, cat) })] : [])).join(', '), payeur });
  if ('deLEntreprise' in prix.montant) return t('codex.flow.choix.prix', { montant: partDeLEtablissement(prix.montant.deLEntreprise, cat), payeur });
  const { valeur, note } = montantEnMonnaie(sansLeNomLie(prix.montant.brass) as Formula, cat);
  return t('codex.flow.choix.prix', { montant: `${valeur}${note}`, payeur });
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

/** Wrapper : effet de Flow rendu comme UNE phrase (majuscule initiale). Utilisé par `describe`. */
export function humanizeFlowSentence(f: FlowADire, etats: readonly EtatDeclare[], cat: Catalogue = catalogueDuProcessus()): string {
  return enTete(humanizeFlow(f, etats, cat));
}

/** Ce qu'un Domaine compte autour du lanceur (`castBonus`), en français de joueur et en texte plat. */
export function humanizeCastBonus({ compte, radiusM: rayon, tests, mod, dr, donne, isole }: NonNullable<EntreeDuDataset<'domains'>['castBonus']>, cat: Catalogue = catalogueDuProcessus()): string {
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
