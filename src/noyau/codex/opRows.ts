/**
 * Renderer JOUEUR de `GameOp[]` → `CodexRow[]` (ref #495, doctrine #295 — affichage = STRUCTURE +
 * renderer, jamais une chaîne de flux). Un `GameOp` dont le payload porte l'ID d'une entité d'une
 * catégorie Codex EXISTANTE devient une chip codex-liée (`{t:'ref', category, id, label, show, badge?}`).
 * Couverture = ANCRES NOMINATIVES (les kinds ci-dessous, à id résoluble dans une catégorie du Codex) +
 * REPLI EXHAUSTIF `humanizeOp` (compile-time, table totale de humanize.ts) pour tout le reste — un
 * kind SANS id stable (invocation d'arme nommée, marqueur d'atelier…) ou pointant une catégorie hors
 * Codex tombe en `{t:'text'}`.
 */
import { avecSigne } from '../../lib/avecSigne';
import { SERVITEUR_DIVIN } from '../../engine/ops/contexte';
import { ARG_TEMPLATE } from '../../engine/indiceDeLInstance';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import type { IdsParEspace } from '../../data/schemas/_ids.generated';
import type { Formula, PerSL } from '../../engine/ops/formules';
import type { OpAppliquee } from '../../engine/faits';
import { CHAMP_DU_DR, slBonus, type DrsDuCtx } from '../../engine/formule';
import type { DiceSpec } from '../../engine/dice';
import type { CodexRow } from './fiche';
import { humanizeOp } from './humanize';
import { humanizeFormula, humanizePerSL, quantiteRemise, plural, formuleSignee } from './mots/nombres';
import { dureePropre, plafond, plancher, tempsDeLaMaladieDite } from './mots/portees';
import { ouLesLibelles, traitOctroyeLisible } from './mots/noms';
import { CHAR_LABELS, HIT_LOCATION_LABELS, montantAffiche } from '../../engine/types';
import { lignesSocialesDeLaPsy } from '../../engine/skills';
import { giveTrappingLabel } from '../../engine/items/don';
import { deDeLaTableTiree, facesDuDe, fourchette } from '../../engine/tables';
import { statName } from '../../engine/statEntry';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { findEffectTableById } from '../../data/schemas/catalogue/effectTables';
import { refLabel } from '../../data/schemas/catalogue/libelles';
import { seulementNommee } from '../../data/schemas/grammaire/valeurs/plages';
import { cibleDeRef, libelleDeCible } from '../../engine/psych/ciblage';
import { traitOctroye } from '../../engine/psych/opsPsy';
import { t } from '../../i18n';
import { libelleDeValeur } from '../../data/schemas/grammaire/meta';
import { contexteDeTestSchema, genreDArmeSchema } from '../../data/schemas/grammaire/valeurs/enums';

/** La rangée Codex d'une op : un lien vers sa fiche, ou sa phrase. */
type RangeeDOp = Extract<CodexRow, { t: 'ref' | 'text' }>;

const textRow = (o: GameOp | OpAppliquee, cat: Catalogue): RangeeDOp => ({ t: 'text', text: humanizeOp(o, cat) });

/** La fiche des Points d'Armure. LDB 13 l.159 ; CRB 036 l.46 */
const PA = 'points-d-armure' satisfies IdsParEspace['regles.json'];

/**
 * CONTEXTE DE RÉSOLUTION d'un rendu d'ops : ce que le jet a TRANCHÉ et que l'op seule ne dit pas.
 * `issue` = celle du jet réalisé (verdict). Absent = AVANT le jet (ou hors jet : fiche de Codex, passif) —
 * la ligne annonce alors la RÈGLE (base + échelle par DR), jamais un nombre qui deviendra faux.
 */
export type OpRowCtx = DrsDuCtx;

/** Quantité d'État telle qu'`applyOps` l'appliquera une fois le DR connu (`ops.ts` : `Math.max(1,
 *  value + slBonus(ctx, valueParDR))`) — MÊME arithmétique, jamais une seconde. `undefined` quand
 *  le DR est inconnu ou que la base n'est pas un littéral (dé, Bonus de Caractéristique). */
function resolvedCount(value: Formula | undefined, parDR: PerSL | undefined, ctx: OpRowCtx | undefined): number | undefined {
  if (parDR == null || !ctx || (parDR.de === 'auteur' ? ctx?.jetDeLAuteur?.sl : parDR.de ? ctx[CHAMP_DU_DR[parDR.de]] : ctx.issue) == null) return undefined;
  const base = value ?? 1;
  if (typeof base !== 'number') return undefined;
  return Math.max(1, base + slBonus(ctx, parDR));
}

/** Une op → SA ligne Codex. Ancre nominative quand un id résout dans une catégorie EXISTANTE, sinon
 *  repli `humanizeOp`. `ctx` : le DR du jet réalisé, quand la ligne est un VERDICT. */
export function opRow(o: GameOp | OpAppliquee, ctx: OpRowCtx | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): RangeeDOp {
  switch (o.op) {
    case 'charMod':
      return { t: 'ref', category: 'characteristics', id: o.characteristic, label: CHAR_LABELS[o.characteristic], show: CHAR_LABELS[o.characteristic], badge: [formuleSignee(o.mod, cat), plancher(o), plafond(o), dureePropre(o, cat)].filter((s): s is string => !!s).join(' · ') };
    case 'charDRBonus':
      return { t: 'ref', category: 'characteristics', id: o.characteristic, label: CHAR_LABELS[o.characteristic], show: CHAR_LABELS[o.characteristic], badge: t('difficulty.montantDR', { mod: formuleSignee(o.bonus, cat) }) };
    // Mouvement voyage par sa propre famille d'ops (`moveMod`/`moveScale`, hors `CharKey`) mais
    // s'affiche COMME une Caractéristique (même entrée codex `characteristics/mouvement`, arbitrage
    // user 2026-07-17) — la sémantique moteur ne change pas, seul l'affichage converge.
    case 'moveMod':
      return {
        t: 'ref', category: 'characteristics', id: 'mouvement', label: t('codex.ligne.mouvement'), show: t('codex.ligne.mouvement'),
        badge: [typeof o.mod === 'number' ? avecSigne(o.mod) : `+${humanizeFormula(o.mod, cat)}`, o.parDR ? humanizePerSL(o.parDR) : undefined, plafond(o), 'sansHausse' in o && o.sansHausse ? t('codex.op.modificateurDeMouvement.sansHausse.badge') : undefined].filter((s): s is string => !!s).join(' · '),
      };
    case 'moveScale':
      if (o.subi) return textRow(o, cat);
      return { t: 'ref', category: 'characteristics', id: 'mouvement', label: t('codex.ligne.mouvement'), show: t('codex.ligne.mouvement'), badge: o.num === 1 && o.den === 2 ? '½' : `×${o.num}/${o.den}` };
    case 'wounds': {
      const badge = [
        o.ignoreAP === false ? undefined : t('codex.ligne.ignoreLesPa'),
        o.bypassArmour === 'metal' ? t('codex.ligne.perceArmureMetallique') : o.bypassArmour === 'nonMagic' ? t('codex.ligne.perceArmureNonMagique') : undefined,
      ].filter((s) => !!s).join(' · ') || undefined;
      return { t: 'ref', category: 'characteristics', id: 'blessure', label: t('codex.ligne.blessure'), show: `${humanizeFormula(o.amount, cat)} ${plural(o.amount, t('codex.ligne.blessure'), t('codex.ligne.blessures'))}`, badge };
    }
    case 'ap':
      return {
        t: 'ref', category: 'regles', id: PA, label: refLabel('regles', { id: PA }, undefined, cat),
        show: `${formuleSignee(o.amount, cat)} PA${o.localisation ? ` (${HIT_LOCATION_LABELS[o.localisation]})` : t('codex.ligne.toutesLocalisations')}${o.attackType ? t('codex.op.pa.contre', { attaque: libelleDeValeur(genreDArmeSchema, o.attackType) }) : ''}`,
      };
    case 'grantTalent':
    case 'grantCareerTalent': {
      const l = refLabel('talents', o.talent, undefined, cat);
      return { t: 'ref', category: 'talents', id: o.talent.id, label: refLabel('talents', { id: o.talent.id }, undefined, cat), show: l };
    }
    case 'grantCareerSkill': {
      const l = refLabel('skills', o.skill, undefined, cat);
      return { t: 'ref', category: 'skills', id: o.skill.id, label: statName(l), show: l };
    }
    case 'skillMod': {
      const l = refLabel('skills', o.skill, undefined, cat);
      return { t: 'ref', category: 'skills', id: o.skill.id, label: statName(l), show: l, badge: avecSigne(o.mod) };
    }
    case 'skillDRBonus': {
      if (!o.skill) return textRow(o, cat); // ancré sur un `crewTestType` naval (hors catégorie Codex) → repli
      const terrain = o.milieux ? t('codex.c.testDActivite.terrain', { milieux: ouLesLibelles('milieux', o.milieux, cat) }) : '';
      const sorts = (o.domain ? t('codex.op.bonusDeDRDeCompetence.domaine', { domaine: refLabel('domains', { id: o.domain.id }, undefined, cat) }) : '') + (o.chaosMagic ? t('codex.op.bonusDeDRDeCompetence.chaos') : '');
      const l = refLabel('skills', o.skill, undefined, cat);
      return { t: 'ref', category: 'skills', id: o.skill.id, label: statName(l), show: l, badge: t('difficulty.montantDR', { mod: formuleSignee(o.bonus, cat) }) + sorts + terrain + (o.contexte ? ` ${libelleDeValeur(contexteDeTestSchema, o.contexte)}` : '') };
    }
    case 'grantTrait': {
      const label = refLabel('traits', { id: o.trait.id }, undefined, cat);
      const indice = o.trait.value;
      return { t: 'ref', category: 'traits', id: o.trait.id, label, show: traitOctroyeLisible(o, undefined, cat), badge: indice != null && typeof indice !== 'number' ? humanizeFormula(indice, cat) : undefined };
    }
    case 'grantPsychTrait': {
      if (o.auChoix) return textRow(o, cat); // au choix : pas d'ancre
      const { type, cible } = traitOctroye(o);
      const label = refLabel('psychologies', { id: type }, undefined, cat);
      const badge = o.envers ? t(o.envers === 'porteur' ? 'cible.porteur' : 'cible.personneChoisie') : cible !== undefined ? libelleDeCible(cible, undefined, cat) : undefined;
      return { t: 'ref', category: 'psychologies', id: type, label, show: label, badge };
    }
    case 'removePsychTrait': {
      if (!o.psychType) return textRow(o, cat); // « au choix » : pas d'ancre
      const label = refLabel('psychologies', { id: o.psychType.id }, undefined, cat);
      return { t: 'ref', category: 'psychologies', id: o.psychType.id, label, show: label };
    }
    case 'endPsych': {
      if (!o.psychType) return textRow(o, cat); // l'instance de l'effet : pas d'ancre
      const label = refLabel('psychologies', { id: o.psychType.id }, undefined, cat);
      return { t: 'ref', category: 'psychologies', id: o.psychType.id, label, show: label };
    }
    case 'beginPsych': {
      const label = refLabel('psychologies', { id: o.psychType.id }, undefined, cat);
      // LDB 21 l.19, l.25, l.48 ; CRB 041 l.17 ; CRB 115 l.15
      const entree = o.active != null ? entreeDe('psychologies', o.psychType.id, cat) : undefined;
      const sociales = entree ? lignesSocialesDeLaPsy(entree, o.active === true) : [];
      const badge = [
        (o.target ? libelleDeCible(cibleDeRef(o.target), undefined, cat) : undefined) ?? (o.indice != null ? humanizeFormula(o.indice, cat) : undefined),
        ...sociales.map((l) => t('codex.ligne.sociabilite', { mod: montantAffiche(l) })),
      ].filter((s) => !!s).join(' · ') || undefined;
      return { t: 'ref', category: 'psychologies', id: o.psychType.id, label, show: label, badge };
    }
    case 'condition': {
      const label = refLabel('etats', { id: o.id.id }, undefined, cat);
      // Quantité : le nombre RÉSOLU dès que le DR du jet est connu (verdict) — sinon la base, et la
      // progression par DR passe en badge, pour que l'annonce dise la règle ENTIÈRE et jamais un
      // nombre que la résolution démentira.
      const n = resolvedCount(o.value, o.valueParDR, ctx);
      const show = n != null ? `${n} × ${label}`
        : o.value != null && o.value !== 1 ? `${humanizeFormula(o.value, cat)} × ${label}` : label;
      const duree = dureePropre(o, cat);
      const badge = [
        duree ?? (o.perRound ? t('codex.ligne.parRound') : undefined),
        n == null && o.valueParDR ? humanizePerSL(o.valueParDR) : undefined,
      ].filter((s) => !!s).join(' · ') || undefined;
      return { t: 'ref', category: 'etats', id: o.id.id, label, show, badge };
    }
    case 'removeCondition': {
      if (!o.id) return textRow(o, cat); // « au choix » : pas d'ancre
      const label = refLabel('etats', { id: o.id.id }, undefined, cat);
      const n = resolvedCount(o.value, o.valueParDR, ctx); // même contrat de quantité que `condition`
      const show = n != null ? `${n} × ${label}` : label;
      const badge = n == null && o.valueParDR ? humanizePerSL(o.valueParDR) : undefined;
      return { t: 'ref', category: 'etats', id: o.id.id, label, show, badge };
    }
    case 'giveTrapping': {
      if (!o.objet) return textRow(o, cat);
      const label = giveTrappingLabel(o, (id) => entreeDe('trappings', id, cat));
      const { compte, echelle } = quantiteRemise(o, cat);
      return { t: 'ref', category: 'trappings', id: o.objet.id, label, show: label, badge: compte || echelle ? `×${compte || 1}${echelle}` : undefined };
    }
    case 'contractDisease': {
      if (!o.disease) return textRow(o, cat);
      const label = refLabel('maladies', { id: o.disease.id }, undefined, cat);
      const temps = tempsDeLaMaladieDite(o);
      return { t: 'ref', category: 'maladies', id: o.disease.id, label, show: label, ...(temps ? { badge: o.contraction === false ? `+${temps}` : temps } : {}) };
    }
    case 'exposeDisease': {
      const label = refLabel('maladies', { id: o.disease.id }, undefined, cat);
      return { t: 'ref', category: 'maladies', id: o.disease.id, label, show: label };
    }
    case 'reduceDiseaseDays': {
      if (!o.disease) return textRow(o, cat); // « une maladie » au choix : pas d'ancre
      const label = refLabel('maladies', { id: o.disease.id }, undefined, cat);
      const days = o.dice ? `${o.dice.n}d${o.dice.sides}` : String(o.jours ?? 1);
      return { t: 'ref', category: 'maladies', id: o.disease.id, label, show: label, badge: `−${days} j` };
    }
    case 'suppressSymptom': {
      const label = refLabel('symptoms', { id: o.symptom.id }, undefined, cat);
      return { t: 'ref', category: 'symptoms', id: o.symptom.id, label, show: label };
    }
    case 'summon': {
      if (o.creature.id === SERVITEUR_DIVIN || o.creature.id === ARG_TEMPLATE) return textRow(o, cat); // le dieu du lanceur, ou son choix, la désigne : pas d'ancre
      const label = refLabel('creatures', { id: o.creature.id }, undefined, cat);
      return { t: 'ref', category: 'creatures', id: o.creature.id, label, show: label, badge: `×${humanizeFormula(o.count, cat)}${o.countParDR ? ` · ${humanizePerSL(o.countParDR, cat)}` : ''}${o.aDistance != null ? t('codex.op.invocation.aDistance', { n: humanizeFormula(o.aDistance, cat) }) : ''}${o.camp && o.camp !== 'lanceur' ? t(`codex.op.invocation.${o.camp}`) : ''}` };
    }
    case 'scheduleRespawn': {
      const label = refLabel('creatures', { id: o.creature.id }, undefined, cat);
      return { t: 'ref', category: 'creatures', id: o.creature.id, label, show: label, badge: o.delayRounds === undefined ? `${humanizeFormula(o.delayDays ?? 0, cat)} j` : `${humanizeFormula(o.delayRounds, cat)} Rounds` };
    }
    case 'polymorph': {
      if (o.creatures.length > 1) return textRow(o, cat);
      const [id] = o.creatures;
      const label = refLabel('creatures', { id }, undefined, cat);
      return { t: 'ref', category: 'creatures', id, label, show: label };
    }
    case 'transform': {
      if (!o.creature) return textRow(o, cat); // deltas purs sans forme visuelle référencée
      const label = refLabel('creatures', { id: o.creature.id }, undefined, cat);
      return { t: 'ref', category: 'creatures', id: o.creature.id, label, show: label, badge: o.tag };
    }
    case 'rollMutation': {
      if (!o.table) return textRow(o, cat);
      const label = refLabel('mutationTables', { id: o.table.id }, undefined, cat);
      return { t: 'ref', category: 'mutationTables', id: o.table.id, label, show: label };
    }
    default:
      return textRow(o, cat);
  }
}

/** La fourchette d'une rangée au dé à `faces` ; vide pour une rangée seulement nommée. SWC 05 l.95, l.171-174 */
export const bandeDeLaRangee = (r: { min: number | null; max: number | null }, faces: number): string | undefined =>
  seulementNommee(r) ? undefined : fourchette(r.min, r.max, faces);

/** Fourchette et nom d'une rangée de table (« 1–2 · Perte d'Initiative », « 8 · Mutation »). */
const tableRowRange = (r: { min: number | null; max: number | null; label?: string }, faces: number): string =>
  [bandeDeLaRangee(r, faces), r.label].filter(Boolean).join(' · ');

/** Les faces du dé d'une table, que ses bandes cadrent (`fourchette`) ; 0 pour une table lue par une valeur, sans dé. */
export const facesDeLaTable = (table: { die?: DiceSpec }): number => (table.die ? facesDuDe(deDeLaTableTiree({ die: table.die })) : 0);

/** Profondeur d'expansion des tables IMBRIQUÉES (une rangée de table portant elle-même `rollTable`) —
 *  1 niveau : la table de tête s'expanse en rangées, une table trouvée DANS une rangée déjà expansée
 *  se rend par son libellé + lien codex (`opRowsForOp`), jamais ré-expansée (borne l'imbrication). */
const MAX_TABLE_DEPTH = 1;

/** Rangées `[min,max] → ops` d'une table d'effets → lignes Codex (sous-titre de fourchette + ops de la
 *  rangée passées par la MÊME humanisation récursive). SOURCE UNIQUE, composée par la catégorie Codex
 *  « Tables d'effets » (`categories/effets.ts`) ET par l'expansion générique de l'op `rollTable` ci-dessous. */
export function tableRows(table: { die?: DiceSpec; entries: { min: number | null; max: number | null; label?: string; ops: GameOp[] }[] }, depth = 0, ctx: OpRowCtx | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): CodexRow[] {
  const faces = facesDeLaTable(table);
  return table.entries.flatMap((r): CodexRow[] => [
    { t: 'sub', label: tableRowRange(r, faces) },
    ...r.ops.flatMap((o) => opRowsForOp(o, depth, ctx, cat)),
  ]);
}

/** Une op → SES lignes Codex — 1 pour la plupart des kinds, N pour un `rollTable` (rangées EXPANSÉES,
 *  bornées par `MAX_TABLE_DEPTH`). Réutilisée par `opRows` (liste plate) ET la catégorie « Tables
 *  d'effets » — jamais une 2e implémentation de la projection table → rangées lisibles. */
function opRowsForOp(o: GameOp, depth: number, ctx: OpRowCtx | undefined, cat: Catalogue): CodexRow[] {
  if (o.op === 'rollTable') {
    if (depth >= MAX_TABLE_DEPTH) {
      // Table imbriquée déjà sous une rangée expansée : libellé + lien codex, sinon repli texte
      // (rangées inline sans id à lier) — jamais de ré-expansion (borne l'imbrication).
      if (o.table) {
        const t = findEffectTableById(o.table.id, cat);
        return [{ t: 'ref', category: 'effectTables', id: t.id, label: t.label, show: t.label }];
      }
      return [textRow(o, cat)];
    }
    const table = o.table ? findEffectTableById(o.table.id, cat) : o;
    return tableRows(table, depth + 1, ctx, cat);
  }
  return [opRow(o, ctx, cat)];
}

/** Une liste d'ops → SES lignes Codex, dans l'ordre (un `rollTable` s'expanse en ses rangées).
 *  `ctx` : le DR du jet réalisé quand ces lignes sont un VERDICT (cf. `OpRowCtx`). */
export function opRows(ops: GameOp[], ctx: OpRowCtx | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): CodexRow[] {
  return ops.flatMap((o) => opRowsForOp(o, 0, ctx, cat));
}
