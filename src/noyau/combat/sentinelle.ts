/**
 * LA SENTINELLE (op passive `sentinelle`) : un objet en usage veille contre qui se faufile vers le camp de son porteur.
 * ADE II 04 l.500
 */
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { dataLabel } from '../../data/schemas/dataLabel';
import { groupMatch, groupesDe } from '../../engine/groups';
import { campDuJet, entreeDeSansObjet, type EntreeDuJournal } from '../../engine/journal';
import { itemLabel } from '../../engine/items/don';
import { nomDe } from '../../engine/nom';
import { qualitesQuiServent } from '../../engine/pieceDArmure';
import { effectiveSize, SIZE_ORDER } from '../../engine/size';
import type { TestDesigne } from '../../engine/skills';
import { effectiveTalents } from '../../engine/talentEffects';
import { opposedBranchSuccess, type TestResult } from '../../engine/tests';
import { passiveMods, passivePartLine } from '../../engine/trauma';
import type { Combatant, Difficulty } from '../../engine/types';
import { battleRng } from '../battleRng';
import { resoudreOppositionDeCascade } from '../cascade';
import type { Get } from '../flowTypes';
import { entreeDOppositionFigee } from '../rollSeam';
import { jetSansPorteur } from '../testSansFenetre';

/** Les `gardes` qui voient un des `rodeurs` : il porte une Qualité que leur Talent voit (`vuParLeTalent`). Chacun, et l'entrée
 *  qui le dit. ADE II 04 l.171 */
export function gardesQuiVoient(gardes: readonly Combatant[], rodeurs: readonly Combatant[], cat: Catalogue): { garde: Combatant; entree: EntreeDuJournal }[] {
  const phares = rodeurs.flatMap((c) => (c.items ?? []).flatMap((it) => qualitesQuiServent(c, it, cat).flatMap(({ caps }) =>
    (caps?.vuParLeTalent ? [{ talent: caps.vuParLeTalent.id, objet: dataLabel(itemLabel(it, cat)) }] : []))));
  return gardes.flatMap((garde) => {
    const vu = phares.find((p) => effectiveTalents(garde, cat).some((t) => t.talentId === p.talent && (t.times ?? 1) >= 1));
    return vu ? [{ garde, entree: entreeDeSansObjet(nomDe(garde), { motif: 'surpriseDejouee', objet: vu.objet }) }] : [];
  });
}

/** Les entrées de l'alerte qu'une sentinelle de `gardes` donne contre `rodeur`, dont la Discrétion `aT` est figée ;
 *  `alerte` dit si l'une l'a repéré, et empêche alors la Surprise. ADE II 04 l.500 ; LDB 13 l.77 */
export function sentinelleQuiAlerte(
  get: Get, gardes: readonly Combatant[], rodeur: Combatant, discretion: { aT: TestResult; test: TestDesigne }, difficulty: Difficulty, cat: Catalogue,
): { alerte: boolean; entrees: EntreeDuJournal[] } {
  const entrees: EntreeDuJournal[] = [];
  if (!groupMatch('vivant', groupesDe(rodeur, cat), cat)) return { alerte: false, entrees };
  for (const garde of gardes) for (const m of passiveMods(garde, cat)) {
    const { op } = m;
    if (op.op !== 'sentinelle' || !op.skill || op.valeur === undefined || SIZE_ORDER[effectiveSize(rodeur.size)] < SIZE_ORDER[op.tailleMin]) continue;
    const teste = { skill: { id: op.skill.id } };
    const jet = jetSansPorteur(get, teste, op.valeur, difficulty, battleRng());
    const o = resoudreOppositionDeCascade(jet, { aT: discretion.aT }, op.valeur);
    const objet = dataLabel(passivePartLine(m, op.valeur, cat).label);
    entrees.push(entreeDOppositionFigee({ aT: discretion.aT, attackerName: nomDe(rodeur), test: discretion.test }, campDuJet(objet, { teste, difficulte: difficulty }, jet), o.winner, cat));
    if (!opposedBranchSuccess(o)) continue;
    entrees.push(entreeDeSansObjet(nomDe(garde), { motif: 'surpriseDejouee', objet }));
    return { alerte: true, entrees };
  }
  return { alerte: false, entrees };
}
