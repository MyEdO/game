import type { Effect } from '../../data/schemas/defs-scenes/effets';
import type { SujetDuJet } from '../../data/schemas/grammaire/mecanique/valeursDOp';
import type { EtatDeJeu, Jeu } from '../etat';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import type { Get } from '../flowTypes';
import type { CandidatDuTest, JetDuGroupe } from '../pendings/test';
import type { TestDeChacun, TestEtendu } from '../pendings/testEtendu';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { haisDeLInterlocuteur } from '../accueil';
import type { Combatant, ContexteDeTest, Difficulty } from '../../engine/types';
import { catalogueDu } from '../../engine/catalogueDu';
import { assistantsDe, employesQuiAssistent, refusPersonneNePeutTenter } from '../../engine/skills';
import { resoudreFlowTest } from '../../engine/decisionDuTest';
import { surLeDRDuJeteur, lieuDuJeteur } from '../combat/jetDuTestDeclenche';
import { ccDuTesteur, conditionCtxDe } from '../bourseFlow';
import { candidatsDuTest, groupeDUnSeul } from '../jetDeGroupe';
import { campOf } from '../../engine/relations';
import { acteursEnJeu, groupeEnJeu, betesSuivies, porteurParId, possessionEnJeu } from '../monde/combatants';
import { garanti } from '../../lib/garanti';
import { estNeeEnPersonnage } from '../../engine/possession';
import { dataLabel } from '../../data/schemas/dataLabel';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import { adjacentAuMeneur } from './environnement';

/** Les soutiens possibles du meneur `a` sur `sujet` : en bataille non terminée, son camp (`campOf`) ; après le report et
 *  hors combat, le `groupe` du Test, par défaut le groupe engagé (`groupeEnJeu`), les bêtes nées en Personnage de ses
 *  membres qui agissent avec lui (`acteursEnJeu`), et celles qui l'assistent (`assistantsDe`), les employés de son
 *  Entreprise n'étant aucun acteur (`employesQuiAssistent`). LDB 12 l.187-196 ;
 *  ADE3 68 l.5 ; ADE3 71 l.11 ; VDM 12 l.151 ; PUR. */
export function soutiensPossibles(s: EtatDeJeu, a: Combatant, sujet: SujetDuJet, groupe: readonly Combatant[] = groupeEnJeu(s)): readonly Combatant[] {
  if (s.battle && !s.battle.over) return acteursEnJeu(s).filter((c) => campOf(c) === campOf(a) && !c.dead);
  const nees = acteursEnJeu(s).filter((c) => {
    const p = possessionEnJeu(s, c.id);
    return p?.nature === 'bete' && estNeeEnPersonnage(p) && !c.dead && groupe.some((h) => h.id === p.ownerId);
  });
  const presents = [...groupe, ...nees];
  const employes = employesQuiAssistent(a, sujet);
  const assistants = assistantsDe(a, sujet).filter((id) => !employes.includes(id) && !presents.some((c) => c.id === id));
  if (!assistants.length) return presents;
  const betes = betesSuivies(s);
  return [...presents, ...assistants.map((id) => garanti(betes.find((b) => b.id === id), id, 'bête qui assiste'))];
}

/** Les candidats du Test étendu `e`, au contexte `contexte`, dans le `groupe` du Test, par défaut le groupe engagé (`groupeEnJeu`), soutenus par `soutiensPossibles`, chacun à sa
 *  Difficulté et ses DR ajoutés (`bonusSL`), et le meneur proposé, ou la raison qu'il ne se joue pas : personne ne peut le tenter, ou son `when` le
 *  ferme au proposé (`resoudreFlowTest`). `reussite` n'y admet que le porteur du Flow `porteurId`, `parmi` que ceux qu'il nomme. L'interlocuteur du dialogue en écarte ceux qu'il refuse (`haisDeLInterlocuteur`).
 *  LDB 12 l.170-200 ; LDB 21 l.39 ; PUR. */
export function candidatsDuTestEtendu(s: Jeu & Partial<CatalogueDeLaPartie>, e: Extract<Effect, { type: 'extendedTest' }>, { porteurId, contexte, parmi, groupe: tentent = groupeEnJeu(s) }: { porteurId?: string; contexte?: ContexteDeTest; parmi?: readonly string[]; groupe?: readonly Combatant[] } = {}): { propose: JetDuGroupe; candidats: CandidatDuTest[] } | { refus: RaisonDuRefus } {
  const cat = catalogueDu(s);
  const decisionDe = (sujet: Combatant) => resoudreFlowTest(e, { cc: conditionCtxDe(s), sujet, groupe: s.party, catalogue: cat });
  const hais = haisDeLInterlocuteur(s);
  const groupe = candidatsDuTest({
    membres: tentent.filter((h) => !hais.has(h.id) && (!e.reussite || h.id === porteurId) && (parmi?.includes(h.id) ?? true)),
    soutiens: (jeteur, sujet) => soutiensPossibles(s, jeteur, sujet, tentent),
    eligible: (aidant, jeteur, sujet) => (adjacentAuMeneur(s, jeteur, sujet, cat)?.(aidant) ?? true) && !hais.has(aidant.id),
    etendu: true,
  }, e, { difficulty: (acteur) => decisionDe(acteur).difficulty, surLeDR: (acteur: Combatant) => { const cc = ccDuTesteur(conditionCtxDe(s), acteur, cat); return [...(surLeDRDuJeteur(e, cc, cat).surLeDR ?? []), ...lieuDuJeteur(e, acteur, cc, cat)]; }, modificateurs: e.modificateurs, contexte }, cat);
  if (!groupe) return { refus: refusPersonneNePeutTenter(e.skill ? { skill: e.skill } : { characteristic: garanti(e.characteristic, e.type, 'Caractéristique du Test étendu') }) };
  if (!decisionDe(groupe.acteur).joue) return { refus: { motif: 'testFerme', qui: dataLabel(e.label) } };
  return { propose: groupe.propose, candidats: groupe.candidats.filter((c) => decisionDe(garanti(porteurParId(s, c.id), c.id, 'candidat du Test étendu')).joue) };
}

/** Ouvre le Test étendu `effet` sur ses candidats (`candidatsDuTestEtendu`), avec l'issue de domaine et le temps par Round
 *  que son appelant lui donne, `parmi` ceux qui le mènent et depuis le `total` acquis ; rend la raison quand il ne se joue pas. LDB 12 l.170-200 ; CRB 076 l.115 */
export function ouvrirLeTestEtenduDuGroupe(get: Get, effet: Extract<Effect, { type: 'extendedTest' }>, reglages: Pick<TestEtendu, 'outcome' | 'tentativesMax' | 'minutesParRound' | 'maladresse'> & { contexte?: ContexteDeTest } & Partial<Pick<TestEtendu, 'total'>> & { parmi?: readonly string[]; groupe?: readonly Combatant[] } = {}, porteurId?: string): RaisonDuRefus | null {
  const e = structuredClone(effet); // #2097
  const { parmi, groupe: tentent, ...suite } = reglages;
  const groupe = candidatsDuTestEtendu(get(), e, { porteurId, contexte: suite.contexte, parmi, groupe: tentent });
  if ('refus' in groupe) return groupe.refus;
  const { propose, candidats } = groupe;
  get().ouvrirLeTestEtendu({
    jet: propose, label: e.label, drCible: e.drCible, flag: e.flag, stake: e.stake, candidats,
    ...(e.reussite ? { outcome: { kind: 'opsDuPorteur' as const, meta: { heroId: propose.id, operationsDe: e.reussite } } } : {}), ...suite,
  });
  return null;
}

/** Le jet que `porteur` compose seul au Test étendu de `sujet`, que son geste lui impose. LDB 12 l.170-185 */
export const jetDuPorteurSeul = (porteur: Combatant, { difficulty, ...sujet }: SujetDuJet & { difficulty: Difficulty }, cat: Catalogue): JetDuGroupe =>
  garanti(candidatsDuTest({ ...groupeDUnSeul(porteur), etendu: true }, sujet, { difficulty }, cat), porteur.id, 'jet du Test étendu').propose;

/** Les héros vivants qui enfoncent la porte de l'effet `forceDoor`. EDO Append. 2 */
export const enfonceursDeLaPorte = (s: Pick<Jeu, 'party'>): string[] => s.party.filter((h) => !h.dead).map((h) => h.id);

/** Ouvre le Test étendu `op` du premier des héros `ids` encore en vie ; les suivants jettent le leur à sa clôture (issue
 *  `testDeChacun`), `echoue` nommant le premier de ceux qui l'ont manqué ; rend vrai quand il ne reste personne.
 *  DSLF 113 l.54 ; LRC 093 l.61 */
export function ouvrirLeTestDeChacun(get: Get, op: TestDeChacun['op'], ids: readonly string[], echoue?: string): boolean {
  const vivants = ids.flatMap((id) => { const h = porteurParId(get(), id); return h && !h.dead ? [h] : []; });
  const [heros, ...reste] = vivants;
  if (!heros) return true;
  const { label, drCible, stake, difficulty, skill, characteristic, maladresse, tentativesMax } = structuredClone(op);
  get().ouvrirLeTestEtendu({
    jet: jetDuPorteurSeul(heros, { skill, characteristic, difficulty }, catalogueDu(get())), label, drCible, stake, tentativesMax, sansRenoncement: true,
    ...(maladresse ? { maladresse: { ops: maladresse, remetAZero: true as const } } : {}),
    outcome: { kind: 'testDeChacun', meta: { testDeChacun: { op: structuredClone(op), heros: heros.id, reste: reste.map((h) => h.id), ...(echoue ? { echoue } : {}) } } },
  });
  return false;
}
