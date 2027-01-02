/**
 * L'EFFET D'UNE ENTRÉE EN CLAIR (MyEdO/game#7875) : une phrase courte, tirée de sa seule mécanique, pour un jeu dont le joueur ne lit
 * que du français quand le livre qui la porte n'est qu'en VO (`Composition.proseVO`). Rien n'y vient de la prose du livre.
 */
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import type { Catalogue, DireLaVO, EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import { coeurDeLaPartie } from '../../data/schemas/catalogue/catalogue';
import { armeAdverseSchema } from '../../data/schemas/grammaire/valeurs/armure';
import { libelleDeValeur } from '../../data/schemas/grammaire/meta';
import { refLabel, testSkillLabel } from '../../data/schemas/catalogue/libelles';
import { branchesDuTest, type TriggeredEffect } from '../../engine/flowCore';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { DIFFICULTE_PAR_DEFAUT, libelleDeDifficulte } from '../../engine/types';
import {
  deElide,
  listeEt,
    t,
} from '../../i18n';
import { dureePropre } from './mots/portees';
import { humanizeCondition } from './mots/conditions';
import { flowMuet, humanizeFlow, libelleDuCout } from './mots/flux';
import { humanizeFormula } from './mots/nombres';
import { humanizeOp } from './humanize';
import { momentLabel, onLabel } from './triggerLabels';

type Critique = EntreeDuDataset<'criticalsTete'>;
type NoeudDeTest = Extract<Flow, { kind: 'test' }>;
/** La mécanique qu'un nœud de la donnée peut porter ; son `test` n'est un Flow que sur une rangée de Critique. */
type Mecanique = { ops?: GameOp[]; passive?: GameOp[]; effects?: Flow | TriggeredEffect[] | null; flow?: Flow; consequence?: Flow; test?: NoeudDeTest | object | null }
  & Partial<Pick<Critique, 'lethal' | 'traumas' | 'amputation' | 'escalation'>>;
/** Ses champs : une variante qui en change un ne joue plus ce que dit la prose de son entrée de base. */
const MECANIQUE = ['ops', 'passive', 'effects', 'flow', 'consequence', 'test'] as const satisfies readonly (keyof Mecanique)[];

const minuscule = (x: string): string => `${x.charAt(0).toLocaleLowerCase('fr')}${x.slice(1)}`;
const phrase = (x: string): string => (x ? `${x.charAt(0).toLocaleUpperCase('fr')}${x.slice(1)}${/[.!?…]$/.test(x) ? '' : '.'}` : '');

const sequellesDites = (ids: readonly string[], cat: Catalogue): string =>
  (ids.length ? t('codex.enClair.sequelles', { liste: listeEt([...new Set(ids.map((id) => refLabel('traumas', { id }, undefined, cat)))]) }) : '');

/** Les opérations `ops` : les États gagnés d'un trait, puis les Blessures, le reste, et les séquelles ; ce que le livre raconte (`narrative`) se tait. */
function opsDites(ops: readonly GameOp[], cat: Catalogue): string {
  const etats: string[] = [], autres: string[] = [], sequelles: string[] = [];
  let blessures = 0;
  for (const o of ops) {
    if (o.op === 'narrative') continue;
    if (o.op === 'condition' && o.id) {
      const duree = dureePropre(o, cat), niveau = o.value ?? 1;
      etats.push([refLabel('etats', o.id, undefined, cat), niveau === 1 ? '' : humanizeFormula(niveau, cat), duree && t('codex.enClair.pendant', { duree })].filter(Boolean).join(' '));
    } else if (o.op === 'wounds' && typeof o.amount === 'number') blessures += o.amount;
    else if (o.op === 'wounds' && typeof o.amount === 'object' && 'stacks' in o.amount) autres.push(t('codex.enClair.blessuresParPion'));
    else if (o.op === 'amputer') sequelles.push(...o.sequels);
    else autres.push(humanizeOp(o, cat));
  }
  return [
    etats.length ? t('codex.enClair.gagne', { etats: listeEt(etats) }) : '',
    blessures ? t('codex.enClair.blessures', { n: blessures }) : '',
    ...autres, sequellesDites(sequelles, cat),
  ].filter(Boolean).join(', ');
}

/** Ce qu'un Test entraîne : ses effets nus, sans le Test qui le suit ni les paliers de sa marge, sauf quand il n'a qu'eux. */
const suiteDuTest = (f: Flow, cat: Catalogue): string =>
  (f.kind === 'sequence' ? f.etapes.filter((e) => e.kind === 'effet').map((e) => flowDit(e, cat)).filter(Boolean).join(', ') : f.kind === 'effet' ? flowDit(f, cat) : '') || minuscule(humanizeFlow(f, [], cat));

/** Le Test `n` : ce que coûte son échec, ou ce que rapporte sa réussite quand l'échec ne coûte rien. */
function testDit({ test, reussite, echec }: NoeudDeTest, cat: Catalogue): string {
  // lecture déclarée : la phrase dit la Difficulté que la donnée écrit, sauf l'ordinaire
  const { difficulty = DIFFICULTE_PAR_DEFAUT } = test, competence = deElide(testSkillLabel(test, cat) ?? t('codex.flow.unTest'));
  const jet = difficulty === DIFFICULTE_PAR_DEFAUT ? competence : `${competence} ${libelleDeDifficulte(difficulty, coeurDeLaPartie(cat))}`;
  return flowMuet(echec) ? t('codex.enClair.siReussi', { jet, effet: suiteDuTest(reussite, cat) })
    : [t('codex.enClair.siRate', { jet, effet: suiteDuTest(echec, cat) }), flowMuet(reussite) ? '' : t('codex.enClair.sinon', { effet: suiteDuTest(reussite, cat) })].join('');
}

function flowDit(f: Flow, cat: Catalogue): string {
  switch (f.kind) {
    case 'effet': return f.effet.type === 'ops' ? opsDites(f.effet.ops, cat) : humanizeFlow(f, [], cat);
    case 'test': return testDit(f, cat);
    case 'sequence': return f.etapes.map((e) => flowDit(e, cat)).filter(Boolean).join(' ; ');
    default: return humanizeFlow(f, [], cat);
  }
}

/** Un effet déclenché assez simple pour sa phrase : un effet nu ou un Test, sans condition ni choix. */
const estSimple = ({ flow }: TriggeredEffect): boolean => flow.kind === 'effet' || (flow.kind === 'test' && branchesDuTest(flow).every(([, f]) => f.kind === 'effet' || flowMuet(f)));
const declencheDit = (e: TriggeredEffect, cat: Catalogue): string =>
  `${momentLabel(e)}${e.on === 'soi' ? '' : ` (${onLabel(e.on, cat)})`} : ${flowDit(e.flow, cat)}`;

/** La mécanique du nœud `n` en phrases courtes, vide s'il n'en porte aucune qui se dise. */
export function effetEnClair(n: Mecanique, cat: Catalogue): string {
  const { ops = [], passive = [], effects, flow, consequence, test, lethal, traumas = [], amputation, escalation } = n;
  return [
    lethal ? t('codex.enClair.mort') : '',
    opsDites([...ops, ...(passive ?? [])], cat),
    test && 'kind' in test ? testDit(test, cat) : '',
    flow ? flowDit(flow, cat) : '',
    consequence ? flowDit(consequence, cat) : '',
    ...(Array.isArray(effects) ? effects.filter(estSimple).map((e) => declencheDit(e, cat)) : effects && 'kind' in effects ? [flowDit(effects, cat)] : []),
    amputation?.flow ? flowDit(amputation.flow, cat) : '',
    sequellesDites(traumas, cat),
    escalation?.bleedOnReinjury ? t('codex.enClair.seRouvre') : '',
    escalation?.medicalAidGate ? t('codex.enClair.inutilisable') : '',
  ].map((x) => phrase(x.replace(/\*/g, ''))).filter(Boolean).join(' ');
}

/** Ce que fait le petit prodige `p`, en clair : son geste, ce qu'il offre à la touche et le prix de chaque option, ou sa réponse à une
 *  Blessure critique. ADE3 79 l.7-15 ; ADE3 84 l.11 */
export function effetDuProdige(p: EntreeDuDataset<'petitsProdiges'>, cat: Catalogue): string {
  const offert = (e: TriggeredEffect): string => {
    const choix = e.flow.kind === 'si' ? e.flow.alors : e.flow;
    if (choix.kind !== 'choix') return '';
    const dites = choix.options.flatMap((o) => (o.flow && o.cout ? [{ dit: choix.options.filter((x) => x.flow).length > 1 ? o.label : flowDit(o.flow, cat), cout: libelleDuCout(o.cout, 'coutEnToutesLettres', cat) }] : [])).map((o) => t('codex.enClair.auPrix.option', o));
    const cond = e.flow.kind === 'si' ? e.flow.condition : undefined;
    return t('codex.enClair.auPrix', {
      moment: momentLabel(e), a: e.on === 'soi' || e.on === 'victime' ? '' : ` (${onLabel(e.on, cat)})`,
      si: !cond ? '' : cond.kind === 'armeAdverse' ? t(cond.is === 'corps' ? 'codex.enClair.parLeCorps' : 'codex.enClair.parLArme', { arme: libelleDeValeur(armeAdverseSchema, cond.is) }) : t('codex.enClair.si', { cond: humanizeCondition(cond, [], false, cat) }),
      options: dites.length > 2 ? t('codex.enClair.auPrix.plage', { premiere: dites[0], derniere: dites[dites.length - 1] }) : dites.join(', '),
    });
  };
  return [effetEnClair({ flow: p.geste?.flow }, cat), ...(p.effects ?? []).map((e) => phrase(offert(e))), p.reponse ? t('codex.enClair.severiteAuMoindre') : ''].filter(Boolean).join(' ');
}

/** Ce qui se lit à la place de la prose VO du nœud `noeud` : son effet en clair si l'édition a changé sa mécanique, sinon le texte
 *  français de son entrée de base `base`, sinon son effet. */
export const direLaVO: DireLaVO = (noeud, base, cat) => {
  const n = noeud as Mecanique, avant = base as (Mecanique & { desc?: string }) | undefined;
  const effet = effetEnClair(n, cat);
  const change = !avant || MECANIQUE.some((k) => n[k] !== avant[k]);
  return (change ? effet || avant?.desc : avant.desc || effet) || undefined;
};
