/**
 * Couche `describe` du Codex — projette les données MÉCANIQUES d'une fiche (modificateurs passifs,
 * profil de manœuvre, effets déclenchés) en `CodexSection` lisibles. SOURCE UNIQUE réutilisée par
 * toutes les catégories porteuses (traits, mutations, qualités…) : enrichir une fiche = composer ces
 * sections, pas réécrire un rendu. Réutilise `opRows` et `humanizeCondition`. #495
 */
import type { CodexRow, CodexSection } from './fiche';
import { opRows } from './opRows';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { dataLabel } from '../../data/schemas/dataLabel';
import type { OptionDuLancement } from '../../engine/optionsDuLancement';
import type { EtatDeclare } from '../../data/schemas/defs-scenes/formes-d-etat';
import {
  walkFlow,
  type TriggeredEffect,
  flowFromEffects,
} from '../../engine/flowCore';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { coeurDeLaPartie, type Catalogue, type EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import { DIFFICULTE_PAR_DEFAUT, libelleDeDifficulte } from '../../engine/types';
import { formatSpellDuration, formatSpellRange, formatSpellTarget } from '../../engine/spellRangeFormat';
import { refLabel, testSkillLabel } from '../../data/schemas/catalogue/libelles';
import { statName } from '../../engine/statEntry';
import { enteteDEffetDeclenche } from './triggerLabels';
import type { FlowADire } from './mots/feuilleDeBoucle';
import { t } from '../../i18n';
import {
  humanizeFlow,
  humanizeFlowSentence,
  dureeDeLaFeuille,
  humanizeInversionPassive,
  libelleDuCout,
  precisionsDuJet,
  adversairesAuChoixDits,
  optionsDites,
  combineDit,
} from './mots/flux';
import { humanizeFormula, formuleSignee } from './mots/nombres';
import { humanizeOp } from './humanize';
import { humanizeCondition, repartitionDite } from './mots/conditions';

/** Octrois de carrière (`grantCareerSkill`/`grantCareerTalent`) — affichés à part (cross-réf cliquable),
 *  jamais comme « modificateur continu ». Filtrés ici pour ne pas doublonner avec `careerGrantSection`. */
const CAREER_GRANT_OPS = new Set<GameOp['op']>(['grantCareerSkill', 'grantCareerTalent']);

/** Modificateurs PASSIFS continus (`GameOp[]`) → section lisible (« +5 F », « −20 aux Tests de Soc »…).
 *  Les octrois de carrière (compétence/talent ajouté à toute carrière) sont EXCLUS → `careerGrantSection`. */
export function passiveSection(ops: GameOp[] | undefined, title: string = t('codex.describe.modificateursPassifs'), cat: Catalogue = catalogueDuProcessus()): CodexSection | null {
  const mods = (ops ?? []).filter((o) => !CAREER_GRANT_OPS.has(o.op));
  if (!mods.length) return null;
  return { title, layout: 'list', rows: mods.flatMap((o): CodexRow[] => (o.op === 'grantReverseToken' ? [{ t: 'text', text: humanizeInversionPassive(o, cat) }] : opRows([o], undefined, cat))) };
}

/** Références du Codex aux Compétences et Talents octroyés. LDB 10 l.465, l.741 */
export function careerGrantSection(ops: GameOp[] | undefined, title: string = t('codex.describe.ajouteAVosCarrieres'), cat: Catalogue = catalogueDuProcessus()): CodexSection | null {
  const rows: CodexRow[] = (ops ?? []).flatMap((o): CodexRow[] => {
    if (o.op === 'grantCareerSkill') { const l = refLabel('skills', o.skill, undefined, cat); return [{ t: 'ref', category: 'skills', id: o.skill.id, label: statName(l), show: l }]; }
    if (o.op === 'grantCareerTalent') { const l = refLabel('talents', o.talent, undefined, cat); return [{ t: 'ref', category: 'talents', id: o.talent.id, label: statName(l), show: l }]; }
    return [];
  });
  return rows.length ? { title, layout: 'chips', rows } : null;
}

/** Résumé du détail technique d'un Flow d'effet. */
function flowSummary(f: FlowADire, etats: readonly EtatDeclare[], cat: Catalogue): string {
  switch (f.kind) {
    case 'effet': return f.effet.type === 'ops' ? `${f.effet.ops.map((op) => humanizeOp(op, cat)).join(', ')}${dureeDeLaFeuille(f.effet, cat)}` : f.effet.type;
    case 'sequence': return f.etapes.map((s) => flowSummary(s, etats, cat)).filter(Boolean).join(' ; ');
    case 'si': {
      const base = t('codex.tech.si', { cond: humanizeCondition(f.condition, etats, false, cat), alors: flowSummary(f.alors, etats, cat) });
      return f.sinon ? `${base}${t('codex.tech.sinon', { sinon: flowSummary(f.sinon, etats, cat) })}` : base;
    }
    case 'test': {
      const sujet = `${testSkillLabel(f.test, cat) ?? ''}${precisionsDuJet(f.test, etats, cat)}`;
      const oppose = f.test.opposed ? t('codex.tech.oppose', { attaquant: f.test.opposed.attackerLabel ?? f.test.opposed.attacker }) : '';
      const combine = combineDit(f, (branche) => flowSummary(branche, etats, cat), cat);
      if (combine) return t('codex.tech.jetCombine', { ...combine, oppose, sujet, ok: flowSummary(f.reussite, etats, cat), ko: flowSummary(f.echec, etats, cat) });
      if (f.test.tiers) return t('codex.tech.jetDuTiers', { creature: refLabel('creatures', f.test.tiers, undefined, cat), sujet, ok: flowSummary(f.reussite, etats, cat), ko: flowSummary(f.echec, etats, cat) });
      return t(f.test.interlocuteur ? 'codex.tech.jetDeLInterlocuteur' : f.test.chacun ? `codex.tech.jetChacun.${f.test.chacun}` as const : 'codex.tech.jet', { oppose, sujet, ok: flowSummary(f.reussite, etats, cat), ko: flowSummary(f.echec, etats, cat) });
    }
    case 'choix': {
      return t(f.par ? 'codex.tech.choixDeLaCible' : 'codex.tech.choix', { invite: f.invite, options: optionsDites(f.options).map((o) => {
        return t('codex.tech.choix.option', {
          label: o.label, cout: o.cout ? t('codex.tech.choix.cout', { cout: libelleDuCout(o.cout, 'cout', cat) }) : '',
          effet: o.flow ? flowSummary(o.flow, etats, cat) : t('codex.flow.rien'),
        });
      }).join(' / ') });
    }
    case 'repartition': return t('codex.tech.repartition', { ...repartitionDite(f, etats, cat), effet: f.effects ? flowSummary(f.effects, etats, cat) : t('codex.flow.repartition.effetsDuSort') });
    case 'pourChaque': {
      const faire = flowSummary(f.faire, etats, cat);
      return typeof f.who === 'object' && 'autourDe' in f.who ? t(`codex.tech.pourChaque.autourDe.${f.who.autourDe}`, { m: f.who.radiusM, faire }) : typeof f.who === 'object' && 'near' in f.who ? t('codex.tech.pourChaque.near', { m: f.who.radiusM, faire }) : typeof f.who === 'object' ? t('codex.tech.pourChaque.auChoix', { qui: adversairesAuChoixDits(f.who.auChoix, cat), faire }) : t(f.aPortee ? 'codex.tech.pourChaque.aPortee' : 'codex.tech.pourChaque', { faire });
    }
    case 'quantite': return t('codex.tech.quantite', { tire: f.tire, min: humanizeFormula(f.min, cat), max: humanizeFormula(f.max, cat), puis: flowSummary(f.puis, etats, cat) });
    case 'repeter': return t('codex.tech.repeter', { n: humanizeFormula(f.fois, cat), faire: flowSummary(f.faire, etats, cat) });
  }
}

/** Le pli « Détail technique » : la forme d'atelier `tech`, quand elle dit autre chose que la phrase du joueur. */
const detailTechnique = (human: string, tech: string): CodexRow[] =>
  (tech && tech.toLocaleLowerCase('fr') !== human.toLocaleLowerCase('fr') ? [{ t: 'fold', summary: t('codex.describe.detailTechnique'), text: tech }] : []);

/** Effets DÉCLENCHÉS (`TriggeredEffect[]`) → déclencheur + cible, PUIS la phrase JOUEUR (`humanize`) de ce
 *  que l'effet fait, avec la forme TECHNIQUE d'atelier (`flowSummary`) repliée dans « Détail technique ». */
const effectRows = (effects: TriggeredEffect[] | undefined, etats: readonly EtatDeclare[], cat: Catalogue): CodexRow[] =>
  (effects ?? []).flatMap((e) => {
    const head = enteteDEffetDeclenche(e, cat);
    const human = humanizeFlowSentence(e.flow, etats, cat);
    const tech = flowSummary(e.flow, etats, cat);
    const rows: CodexRow[] = [
      { t: 'sub', label: head },
      { t: 'text', text: human || t('codex.describe.aucunEffet') },
    ];
    rows.push(...detailTechnique(human, tech));
    return rows;
  });

export function effectsSection(effects: TriggeredEffect[] | undefined, etats: readonly EtatDeclare[], title: string = t('codex.describe.effetsDeclenches'), cat: Catalogue = catalogueDuProcessus()): CodexSection | null {
  const rows = effectRows(effects, etats, cat);
  return rows.length ? { title, layout: 'list', rows } : null;
}

/** Un `rollTable` se cache-t-il quelque part dans le Flow (n'importe quelle branche `effet`) ? Réutilise le
 *  walker générique `walkFlow` (ref #540) — jauge s'il y a une table à EXPANSER en rangées lisibles. */
const flowHasRollTable = (f: FlowADire): boolean => {
  let found = false;
  walkFlow(f, (n) => {
    if (n.kind === 'effet' && n.effet.type === 'ops' && n.effet.ops.some((o) => o.op === 'rollTable')) found = true;
  });
  return found;
};

/** Rangées structurées (chips codex-liées, tables `rollTable` EXPANSÉES) d'un Flow, branche par branche —
 *  ref #540 : seul canal de rendu Flow qui expose le CONTENU d'une table (le reste tient déjà dans la
 *  phrase humanisée `humanizeFlowSentence`, jamais dupliqué en chips pour les branches sans table). */
function flowOpRows(f: FlowADire, etats: readonly EtatDeclare[], cat: Catalogue): CodexRow[] {
  switch (f.kind) {
    case 'effet':
      return f.effet.type === 'ops' ? opRows(f.effet.ops, undefined, cat) : [];
    case 'sequence':
      return f.etapes.flatMap((s) => flowOpRows(s, etats, cat));
    case 'si': {
      const rows: CodexRow[] = [];
      const then = flowOpRows(f.alors, etats, cat);
      if (then.length) rows.push({ t: 'sub', label: t('codex.describe.si', { v: humanizeCondition(f.condition, etats, false, cat) }) }, ...then);
      if (f.sinon) {
        const els = flowOpRows(f.sinon, etats, cat);
        if (els.length) rows.push({ t: 'sub', label: t('codex.describe.sinon') }, ...els);
      }
      return rows;
    }
    case 'test': {
      const rows: CodexRow[] = [];
      const succ = flowOpRows(f.reussite, etats, cat);
      if (succ.length) rows.push({ t: 'sub', label: t('codex.describe.reussite') }, ...succ);
      for (const [voie, branche] of [[f.test, f.premiereSeule], [f.test.combined, f.secondeSeule]] as const) {
        const seule = branche ? flowOpRows(branche, etats, cat) : [];
        if (voie && seule.length) rows.push({ t: 'sub', label: t('codex.describe.seule', { competence: testSkillLabel({ skill: voie.skill, characteristic: voie.characteristic }, cat) ?? '' }) }, ...seule);
      }
      const fail = flowOpRows(f.echec, etats, cat);
      if (fail.length) rows.push({ t: 'sub', label: t('codex.describe.echec') }, ...fail);
      return rows;
    }
    case 'choix': {
      return optionsDites(f.options).flatMap((o) => {
        const rows = o.flow ? flowOpRows(o.flow, etats, cat) : [];
        return rows.length ? [{ t: 'sub', label: dataLabel(o.label) }, ...rows] : [];
      });
    }
    case 'repartition': return f.effects ? flowOpRows(f.effects, etats, cat) : [];
    case 'pourChaque':
    case 'repeter': return flowOpRows(f.faire, etats, cat);
    case 'quantite': return flowOpRows(f.puis, etats, cat);
  }
}

/** Effet MÉCANIQUE d'un Sort (`Flow` éditable : effet/si/test) → section lisible (réutilise `flowSummary`).
 *  Source unique de la projection des effets de sort au Codex (≠ desc narrative). Vide → null. */
export function spellFlowSection(flow: FlowADire | undefined, etats: readonly EtatDeclare[], title: string = t('codex.describe.effetMecanique'), cat: Catalogue = catalogueDuProcessus()): CodexSection | null {
  if (!flow) return null;
  const human = humanizeFlowSentence(flow, etats, cat);
  const tech = flowSummary(flow, etats, cat);
  const rows: CodexRow[] = [];
  if (human) rows.push({ t: 'text', text: human });
  rows.push(...detailTechnique(human, tech));
  if (flowHasRollTable(flow)) rows.push(...flowOpRows(flow, etats, cat));
  return rows.length ? { title, layout: 'list', rows } : null;
}

/** Une option de Surincantation nommée avec son coût, « pour chaque » et son maximum si elle se prend plusieurs fois.
 *  LDB 47 l.17 ; TOS 28 l.5 */
export const nomDeLOption = ({ label, dr, chaque, max }: Pick<OptionDuLancement, 'label' | 'dr' | 'chaque' | 'max'>, cat: Catalogue): string =>
  (!dr ? label : !chaque ? t('codex.surincantation.option', { label, dr })
    : max === undefined ? t('codex.surincantation.optionChaque', { label, dr })
      : t('codex.surincantation.optionChaqueAuPlus', { label, dr, max: humanizeFormula(max, cat) }));

/** Les Dégâts d'un projectile magique contre certaines cibles, par rangée. HEPG 42 l.151 */
export const degatsContreDits = (rangees: NonNullable<EntreeDuDataset<'spells'>['degatsContre']>, etats: readonly EtatDeclare[], cat: Catalogue): string =>
  rangees.map((r) => `${r.damage} (${humanizeCondition(r.contre, etats, false, cat)})`).join(', ');

/** Ce qu'une option de Surincantation change et joue, sur une ligne, puis ce qu'elle ajoute sous son Test. LDB 47 l.17 ; HEPG 42 l.69 */
export const effetDeLOption = ({ remplace, valeursDuSort: sort, ajoute, effects, epargne, attribut, epreuve }: Pick<OptionDuLancement, 'remplace' | 'valeursDuSort' | 'ajoute' | 'effects' | 'epargne' | 'attribut' | 'epreuve'>, etats: readonly EtatDeclare[], cat: Catalogue): string => [
  remplace && t('codex.surincantation.remplace'),
  sort?.range && t('codex.surincantation.portee', { v: formatSpellRange(sort.range) }),
  sort?.target && t('codex.surincantation.cible', { v: formatSpellTarget(sort.target) }),
  sort?.target && 'structures' in sort.target && sort.target.structures && t('codex.surincantation.structures', { v: humanizeFlow(sort.target.structures, etats, cat) }),
  sort?.duration && t('codex.surincantation.duree', { v: formatSpellDuration(sort.duration, cat) }),
  sort?.damage !== undefined && t('codex.surincantation.degats', { v: sort.damage }),
  sort?.degatsContre && t('codex.surincantation.degats', { v: degatsContreDits(sort.degatsContre, etats, cat) }),
  ajoute?.zone !== undefined && t('codex.surincantation.ajoutDeZone', { v: formuleSignee(ajoute.zone, cat) }),
  ajoute?.targets !== undefined && t('codex.surincantation.ajoutDeCibles', { v: formuleSignee(ajoute.targets, cat) }),
  ajoute?.longueurM !== undefined && t('codex.surincantation.ajoutDeLongueur', { v: formuleSignee(ajoute.longueurM, cat) }),
  ajoute?.largeurM !== undefined && t('codex.surincantation.ajoutDeLargeur', { v: formuleSignee(ajoute.largeurM, cat) }),
  ajoute?.hauteurM !== undefined && t('codex.surincantation.ajoutDeHauteur', { v: formuleSignee(ajoute.hauteurM, cat) }),
  ajoute?.courbeDeg !== undefined && t('codex.surincantation.ajoutDeCourbure', { v: formuleSignee(ajoute.courbeDeg, cat) }),
  ajoute?.ouvertures !== undefined && t('codex.surincantation.ajoutDOuvertures', { v: formuleSignee(ajoute.ouvertures, cat) }),
  ajoute?.duration !== undefined && t('codex.surincantation.duree', { v: formuleSignee(ajoute.duration, cat) }),
  effects && humanizeFlow(effects, etats, cat),
  epargne && (epargne === 'tout' ? t('codex.surincantation.epargneTout') : t('codex.surincantation.epargne', { n: epargne })),
  ...(attribut ?? []).map((e) => humanizeFlow(e.flow, etats, cat)),
  epreuve && t('codex.surincantation.epreuve', {
    // lecture déclarée : la fiche Codex dit la Difficulté authorée
    test: [testSkillLabel(epreuve.test, cat), libelleDeDifficulte(epreuve.test.difficulty ?? DIFFICULTE_PAR_DEFAUT, coeurDeLaPartie(cat))].join(' '),
    effet: effetDeLOption(epreuve, etats, cat),
  }),
  epreuve?.echec && t('codex.surincantation.epreuve.echec', { effet: humanizeFlow(epreuve.echec, etats, cat) }),
].filter(Boolean).join(' ; ');

/** Le prix d'un groupe d'options, subi par le lanceur. LDB 47 l.17 */
export const prixDeLOption = (prix: GameOp[], etats: readonly EtatDeclare[], cat: Catalogue): string =>
  humanizeFlowSentence(flowFromEffects([{ type: 'ops', on: 'caster', ops: prix }]), etats, cat);

/** Options de Surincantation d'un Sort ou d'un Talent : par groupe, sa condition et son prix, puis chaque option, son coût en
 *  DR, ce qu'elle change et ce qu'elle joue. LDB 47 l.17 */
export function surincantationSection(groupes: EntreeDuDataset<'spells'>['surincantation'], etats: readonly EtatDeclare[], cat: Catalogue = catalogueDuProcessus()): CodexSection | null {
  if (!groupes?.length) return null;
  const rows = groupes.flatMap(({ when: condition, price: prix, echelle, marge, siDegats, exclusif, options }): CodexRow[] => [
    ...(condition ? [{ t: 'sub', label: t('codex.describe.si', { v: humanizeCondition(condition, etats, false, cat) }) } as const] : []),
    ...(marge ? [{ t: 'text', text: t(siDegats ? 'codex.surincantation.margeEtDegats' : 'codex.surincantation.marge', { dr: marge }) } as const] : []),
    ...(exclusif ? [{ t: 'text', text: t(`codex.surincantation.exclusif.${exclusif}`) } as const] : []),
    ...(prix ? [{ t: 'kv', k: t('codex.surincantation.prix'), v: prixDeLOption(prix, etats, cat) } as const] : []),
    ...(echelle ? [{ t: 'text', text: t('codex.surincantation.echelle') } as const] : []),
    ...(options ?? []).map((option) => ({
      t: 'kv', k: nomDeLOption(option, cat), v: effetDeLOption(option, etats, cat),
    } as const)),
  ]);
  return { title: t('codex.surincantation.titre'), layout: 'list', rows };
}
