import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { combineAuPlusHaut, echangeDeLecture } from '../engine/combatFeatures/dispatch';
import { maxBy } from '../engine/pick';
import type { IssueDeTest } from '../engine/issueDeTest';
import type { TestDesigne } from '../engine/skills';
import { auDRRequis, cibleMesuree, estJete, type CeQueTeste } from '../engine/tests';
import type { Combatant, ContexteDeTest, Difficulty, ModLine } from '../engine/types';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { libelleDuTeste } from './rollSeam';
import type { CascadeSecondRead, CascadeStep } from './pendings/cascade';
import type { CandidatDuTest, JetDuGroupe } from './pendings/test';
import { composerLeJet } from './jetDeGroupe';
import { rollStep, type LigneMontee } from './jetMonte';
import { issueDeLEtape, secondeOpposee } from './combat/jetDuTestDeclenche';
import { secondReadOf, stepOpposedFreeze } from './jetDeLEtape';

/** La seconde lecture de ce que teste `teste`, à la Difficulté `difficulty`, sur sa ligne montée `ligne`. LDB 12 l.202-208 */
const lectureDeLaLigne = (teste: TestDesigne, difficulty: Difficulty, ligne: Pick<LigneMontee, 'base'> & Parameters<typeof cibleMesuree>[0], cat: Catalogue): CascadeSecondRead =>
  ({ label: libelleDuTeste(teste, cat), teste: structuredClone(teste), base: ligne.base, difficulty, ...cibleMesuree(ligne) });

/** La seconde lecture, par `actor`, du dé d'un Test combiné à la Difficulté `difficulty` : ce que teste `teste`, dans son
 *  `contexte` et sous les modificateurs `surLaCible` du Test. LDB 12 l.202-208 */
export function secondeLecture(
  { actor, teste, difficulty, contexte, surLaCible }: { actor: Combatant; teste: TestDesigne; difficulty: Difficulty; contexte?: ContexteDeTest; surLaCible?: ModLine[] }, cat: Catalogue,
): CascadeSecondRead {
  return lectureDeLaLigne(teste, difficulty, rollStep({ actor, test: { ...teste, ...(contexte ? { contexte } : {}) }, difficulty, surLaCible }, cat), cat);
}

/** Le jeu d'un Test de groupe (`candidatsDuTest`) sur une seule voie. */
type JeuDUneLecture = { candidats: readonly CandidatDuTest[] };

/** Le jeu du Test combiné de `contexte` : chaque candidat des deux lectures, la seconde posée sur chaque cran de Soutien de la
 *  première, à la plus faible des deux chances, aidé de ceux qui savent l'une et l'autre ; celui que son Talent en dispense
 *  (`combineAuPlusHaut`) jette la plus haute des deux en Test simple. `undefined` : personne ne peut tenter.
 *  LDB 12 l.187-208 ; LDB 10 l.354 */
export function jeuDuCombine(
  premiere: JeuDUneLecture | undefined, seconde: JeuDUneLecture | undefined, contexte: ContexteDeTest | undefined, qui: (id: string) => Combatant, cat: Catalogue,
): { acteur: Combatant; candidats: CandidatDuTest[]; propose: JetDuGroupe } | undefined {
  const de = (jeu: JeuDUneLecture | undefined, id: string) => jeu?.candidats.find((c) => c.id === id);
  const ids = [...new Set([premiere, seconde].flatMap((jeu) => jeu?.candidats.map((c) => c.id) ?? []))];
  const candidats = ids.flatMap((id): CandidatDuTest[] => {
    const a = de(premiere, id), b = de(seconde, id);
    if (combineAuPlusHaut(qui(id), contexte, cat)) {
      const haute = garanti(maxBy([a, b].flatMap((c) => c ?? []), (c) => c.valeur), id, 'lecture du Test combiné').item;
      return [{ ...haute, lignes: haute.lignes.map((l) => ({ ...l, second: null })) }];
    }
    if (!a || !b) return [];
    const teste = garanti(b.teste, id, 'seconde Compétence du Test combiné');
    return [{
      ...a, chance: Math.min(a.chance, b.chance), eligibles: a.eligibles.filter((x) => b.eligibles.some((y) => y.id === x.id)),
      lignes: a.lignes.slice(0, b.lignes.length).map((l, k) => ({ ...l, second: lectureDeLaLigne(teste, b.difficulty, b.lignes[k], cat) })),
    }];
  });
  const meilleur = maxBy(candidats, (c) => c.chance)?.item;
  if (!meilleur) return undefined;
  const aidants = meilleur.eligibles.filter((x) => x.valeur <= meilleur.valeur).slice(0, meilleur.lignes.length - 1).map((x) => x.id);
  const acteur = qui(meilleur.id);
  const propose = composerLeJet(candidats.filter((c) => c === meilleur), [acteur.id, ...aidants], qui);
  if ('refus' in propose) throw new Error(`Test combiné : l'équipe du proposé ${acteur.id} se refuse (${JSON.stringify(propose.refus)})`);
  return { acteur, candidats, propose };
}

/** Celle des deux lectures du Test combiné `step`, manqué, qui réussit au DR exigé ou contre le jet adverse, et ce que teste
 *  l'autre ; `undefined` : aucune, ou le Test n'est pas combiné. LDB 12 l.206 ; LDB 09 l.190 */
function lectureSeule({ second, teste, requireSL = 0, ...step }: CascadeStep, jet: NonNullable<CascadeStep['result']>, cat: Catalogue) {
  const lue = estJete(jet) ? secondReadOf(second, jet) : undefined;
  if (!second || !lue || !estJete(jet)) return undefined;
  const fige = stepOpposedFreeze(step);
  if (fige ? jet.success : auDRRequis(jet, requireSL)) return { cle: 'premiereSeule', ratee: second.teste, reussie: teste } as const;
  if (fige ? secondeOpposee(second, jet, fige, cat).gagne : auDRRequis(lue, requireSL)) return { cle: 'secondeSeule', ratee: teste, reussie: second.teste } as const;
  return undefined;
}

/** L'issue du Test de l'étape jetée `step` de `jeteur` et la branche de `noeud` qu'elle joue : la réussite quand ses deux lectures
 *  réussissent, la partielle quand une seule, à défaut l'échec ; le jeteur qui échange la Compétence ratée contre l'autre
 *  (`echangeDeLecture`) en décide. LDB 12 l.206 ; LDB 09 l.190-192 ; CRB 021 l.580 */
export function suiteDuTest(
  jeteur: Combatant | undefined, step: CascadeStep, jet: NonNullable<CascadeStep['result']>, noeud: Pick<Extract<Flow, { kind: 'test' }>, 'reussite' | 'echec' | 'premiereSeule' | 'secondeSeule'>, cat: Catalogue,
): { issue: IssueDeTest; flow: Flow; echange?: true } {
  const issue = issueDeLEtape(step, jet, cat);
  if (issue.reussi) return { issue, flow: noeud.reussite };
  const seule = lectureSeule(step, jet, cat);
  if (!seule) return { issue, flow: noeud.echec };
  const flow = noeud[seule.cle] ?? noeud.echec;
  const { ratee, reussie } = seule;
  if (!jeteur || !ratee || !reussie || 'puissance' in ratee || !echangeDeLecture(jeteur, step.contexte, ratee.skill, cat)) return { issue, flow };
  const option = (id: string, teste: CeQueTeste, branche: Flow) => ({ id, label: t('eff.echangeDeLecture.seule', { competence: libelleDuTeste(teste, cat) }), flow: branche });
  const autre = seule.cle === 'premiereSeule' ? 'secondeSeule' : 'premiereSeule';
  return { issue, echange: true, flow: { kind: 'choix', invite: t('eff.echangeDeLecture'), options: [option(seule.cle, reussie, flow), option(autre, ratee, noeud[autre] ?? noeud.echec)] } };
}
