import { atelierDuHeros, materielDuBrassage, voieDeBrassage } from '../../engine/brassage';
import { testsDeLActivite } from '../../engine/equipageDEtape';
import type { PorteurDuFlow } from '../pendings/dialogue';
import { aggregateBatchRolls } from '../agregatDeBande';
import { herosDeLInterlude } from '../compagnies';
import { touchActors } from '../combatOrParty';
import { garanti } from '../../lib/garanti';
import { ECHEC_SANS_JET, estJete } from '../../engine/tests';
import { drainPendingLog } from '../effets/journal';
import { jouerDesOps } from '../effets/ops';
import { chantierDe, cumulerLOuvrage, depenserDesActivites} from '../opsDIntermede';
import type { Cloture} from '../pendings/cloture';
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import type { CascadeApplier } from '../cascade';
import { modDeLAtelier} from '../entreprises';
import { refuseSi } from '../verrousDeFiche';
import { progresDeLaSeance } from '../progresEtendu';
import { refusDeConfirmerLActivite } from '../verdictsDInterlude/confirmation';
import { soutienDInterlude} from '../verdictsDInterlude/voiesDuTest';
import { activityById, matchOutcomes} from '../../engine/activities';
import type { ActivityDef} from '../../engine/equipageDEtape';
import { entreeSansObjet, reussiteSansObjet } from '../../engine/ops/sansObjet';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { issueDeTest } from '../../engine/issueDeTest';
import type { IssueDeTest } from '../../engine/issueDeTest';
import type { Combatant, EffectSource } from '../../engine/types';
import type { Get, Set } from '../flowTypes';
import { dataLabel } from '../../data/schemas/dataLabel';
import { bandRowOfStep } from '../bandes';
import { entreeDeNarration} from '../../engine/journal';
import type { EntreeDuJournal } from '../../engine/journal';
import { paireDeLArtefact, etapesDuProduitFini, seanceDeLOuvrage } from './ouvrages';
import type { ActiviteJetee } from './activite';

/** Verse à l'artefact le DR le plus faible des deux Tests de sa séance, puis joue la conséquence de la bande de son Activité ;
 *  à sa cible, les deux Tests du produit fini la suivent, au Savoir et au Métier des mêmes créateurs. ADE II 21 l.94-104 ;
 *  DPG 33 l.49 */
export const appliquerLaSeance: CascadeApplier = (get, set, step, _hero, sctx) => {
  const paire = paireDeLArtefact(step, sctx);
  if (!paire) return {};
  const cat = get().catalogue;
  const vise = { ouvrageDe: garanti(step.meta?.ouvrageDe, step.id, 'héros de l’artefact'), chantier: garanti(step.meta?.chantier, step.id, 'artefact en cours') };
  const chantier = chantierDe(get, { heroId: vise.ouvrageDe, uid: vise.chantier });
  const { fait, cible } = chantier.ouvrage;
  const jet = aggregateBatchRolls(paire.map(bandRowOfStep), 'tous');
  const { total, done, echoue } = progresDeLaSeance(jet, paire.map(({ result }) => result), fait, cible, cat);
  const applique = [cumulerLOuvrage(chantier, total, echoue, cat)];
  set(touchActors(get()));
  if (!done) {
    const def = garanti(activityById(chantier.ouvrage.activite, cat), chantier.ouvrage.activite, 'Activité de l’artefact');
    const issue = issueDeTest(ECHEC_SANS_JET, { gagne: jet.success, net: jet.sl }, cat);
    const suites = matchOutcomes(def, { issue, roll: null }, cat).flatMap(({ consequence }) => consequence ?? []);
    return { applique, ...(suites.length ? { suite: [suiteDeLIssue(suites, def, vise.ouvrageDe, issue, vise.chantier === undefined ? {} : { ouvrage: vise.chantier })] } : {}) };
  }
  const insert = etapesDuProduitFini(vise, step.icon, (role, { label }) => {
    const jete = garanti(paire[role === 'savant' ? 0 : 1], role, 'Test du créateur');
    const actor = garanti(herosDeLInterlude(get()).find((x) => x.id === jete.actorId), role, 'créateur de l’artefact');
    const test = garanti(jete.teste, role, 'Test du créateur');
    return { actor, test, titre: dataLabel(label), mods: [...[modDeLAtelier(get(), actor.id, test) ?? []].flat(), ...soutienDInterlude(get(), actor, test)] };
  }, cat);
  return { applique, insert };
};

/** Joue sur `h` les ops d'issue `ops` de l'Activité `def` sous l'issue `issue` : une issue sans objet se DIT (`applyOps` la tait),
 *  le reste suit le chemin d'une feuille (`jouerDesOps`). Rend les lignes du journal. ACE 93 l.15 */
export function jouerLesOpsDIssue(get: Get, set: Set, h: Combatant, ops: GameOp[], def: ActivityDef, issue: IssueDeTest): EntreeDuJournal[] {
  const source: EffectSource = { kind: 'activite', id: def.id };
  const lines: EntreeDuJournal[] = [];
  const sansObjet = reussiteSansObjet(h, ops, { issue, source });
  if (sansObjet) lines.push(entreeSansObjet(h, sansObjet));
  lines.push(...jouerDesOps(get, set, h, ops, { idNeuf: get().forgerUnId, auteurId: null, label: def.label, source, issue, catalogue: get().catalogue }));
  return lines;
}

/** La clôture qui joue les `suites` de l'issue `issue` de l'Activité `def`, portées par le héros `heroId`, sur ce que la séance met en jeu (`enJeu`). DPG 33 l.49 ; VDM 75 l.280-282 */
const suiteDeLIssue = (suites: Flow[], def: ActivityDef, heroId: string, issue: IssueDeTest, enJeu: Pick<PorteurDuFlow, 'ouvrage' | 'cuvee' | 'objet'>): Cloture =>
  ({ verbe: 'reprendreFlow', flow: { kind: 'sequence', etapes: suites }, label: def.label, porteur: { heroId, activite: def.id, ...enJeu }, issue });

/** Applique le Test jeté d'un ouvrage, qui consomme l'Activité : l'ouvrage avance ou s'achève (`seanceDeLOuvrage`), puis jouent les
 *  bandes de son issue (`matchOutcomes`), dont les Flows suivent les lignes (`suite`). LDB 23 l.74-100 */
export const appliquerLActivite: CascadeApplier = (get, set, { id, result, teste, meta }, h) => {
  if (!estJete(result) || !teste || 'puissance' in teste) return;
  const enCours = garanti(meta?.activiteEnCours, id, 'Activité du Test');
  const pa: ActiviteJetee = { ...enCours, teste, jet: result, sl: result.sl, success: result.success };
  if (refuseSi(get, set, (s) => refusDeConfirmerLActivite(s, pa)) || !h) return;
  const cat = get().catalogue;
  const def = garanti(activityById(pa.activityId, cat), pa.activityId, 'Activité de l’ouvrage');
  // LDB 12 l.127 ; ACE 93 l.15
  const issue = issueDeTest(result, { requis: 0 }, cat);
  const { lines: lignes, flows, cuvee } = seanceDeLOuvrage(get, set, pa, h, def);
  const bandes = matchOutcomes(def, { issue, roll: result.roll }, cat);
  for (const { note, ops = [] } of bandes) {
    if (note) lignes.push(entreeDeNarration(dataLabel(note)));
    lignes.push(...jouerLesOpsDIssue(get, set, h, ops, def, issue));
  }
  lignes.push(...drainPendingLog(get, set).map((e) => e.entree));
  depenserDesActivites(get, set, pa.heroId, def, {}, pa);
  set(touchActors(get()));
  const suites = bandes.flatMap(({ consequence }) => consequence ?? []);
  // VDM 21 l.17 ; VDM 75 l.282
  const voie = cuvee?.preparee.voie;
  const materiel = voie === undefined ? testsDeLActivite(def).flatMap(({ skill }) => (skill && atelierDuHeros(h, skill, cat)) ?? [])[0] : materielDuBrassage(h, voieDeBrassage(voie, cat), cat);
  return {
    applique: lignes,
    suite: [
      ...flows.map((flow): Cloture => ({ verbe: 'reprendreFlow', flow, label: def.label, porteur: { heroId: pa.chantier.heroId, activite: def.id } })),
      ...(suites.length ? [suiteDeLIssue(suites, def, h.id, issue, { ...(cuvee ? { cuvee } : { ouvrage: pa.chantier.uid }), ...(materiel ? { objet: { uid: materiel.uid } } : {}) })] : []),
    ],
  };
};
