import { jouerFlowEntier } from '../effets/marche';
import type { Effect } from '../../data/schemas/defs-scenes/effets';
import { entreeDeFait } from '../../engine/faits';
import { activityById } from '../../engine/activities';
import { issueDeMarge } from '../../engine/issueDeTest';
import type { IssueDeTest } from '../../engine/issueDeTest';
import { garanti } from '../../lib/garanti';
import { accueilDuMonde, ouvrirAuSlotLibre, pushStep } from '../cascade';
import { touchActors } from '../combatOrParty';
import { runFlow } from '../effets/effets';
import { jouerDesOps } from '../effets/ops';
import { sourceDuHeros } from '../entreprises';
import { prendreLeGain } from '../gainDesRevenus';
import { jouerLesSuitesDuGain } from '../gainsDEntreprise';
import { fromBrass } from '../../engine/money';
import { soloPayer, creditBourse, faitsDuMouvement } from '../bourseFlow';
import type { IdDActivite, IdDeDepot } from '../designations';
import { noterALInterlude } from '../opsDIntermede';
import { lieuDuGroupe } from '../worldMap';
import { opsDeReussite } from '../verdictsDInterlude/cibles';
import type { CiblesChoisies } from '../verdictsDInterlude/cibles';
import { interditsIci } from '../verdictsDInterlude/periode';
import { dansLaCarriere, revenusAPrendre, revenusDeLaPeriode, sansLeTirageDesRevenus } from '../verdictsDInterlude/revenus';
import { entreeDuModificateur } from '../verdictsDInterlude/tirage';
import type { PriseDesRevenus } from '../verdictsDInterlude/revenus';
import { carriereDesRevenus } from '../verdictsDInterlude/voiesDuTest';
import { actorStatus, regagnerUnStanding } from '../../engine/social';
import { campOf } from '../../engine/relations';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { Combatant, EffectSource } from '../../engine/types';
import type { ActivityDef } from '../../engine/activities';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { entreeSansObjet, reussiteSansObjet } from '../../engine/ops/sansObjet';
import type { Get, Set } from '../flowTypes';
import type { EntreeDuJournal, SourceDuFait } from '../../engine/journal';

/** Retrait d'un dépôt de Mécénat (ACE 93 l.57-65) : le dépôt est SOLDÉ, le rendu suit la bande du Test
 *  d'Évaluation (« profit de 20 % » / investissement / moitié / perte). */
export function mecenatPayout(get: Get, set: Set, h: Combatant, depotId: IdDeDepot, payoutPct: number, source: SourceDuFait): EntreeDuJournal[] {
  const dep = (get().bank ?? []).find((d) => d.uid === depotId);
  if (dep?.kind !== 'mecenat') return [];
  set({ bank: (get().bank ?? []).filter((d) => d.uid !== depotId) });
  const payout = Math.floor((dep.brass * payoutPct) / 100);
  const depot = { genre: 'depot', cible: h.id, camp: campOf(h), depot: 'mecenat', montant: dep.brass } as const;
  if (payout <= 0) return [entreeDeFait(h, { ...depot, valeur: -1 }, source)];
  const credit = soloPayer(dep.heroId, fromBrass(payout));
  creditBourse(get, set, dep.heroId, credit[dep.heroId]);
  return [entreeDeFait(h, { ...depot, valeur: 0 }, source), ...faitsDuMouvement(get(), credit, 1, source)];
}

/** Prend le gain des Revenus de `h`, comme le dit `prise` (`revenusAPrendre`), crédité après le gaspillage (`prendreLeGain`), et
 *  dit les modificateurs de la période qui y pèsent. LDB 08 l.110-118 ; LDB 22 ; LDB 23 l.189 ; CRB 048 l.143-155 ;
 *  Lustria 88 l.52 ; ADE3 09 l.31 */
function gagnerLesRevenus(get: Get, set: Set, h: Combatant, pct: number, prise: PriseDesRevenus): EntreeDuJournal[] {
  const revenus = revenusAPrendre(get(), h, pct, prise);
  return [
    ...revenus.effets.flatMap(({ pct: part, meilleurDeDeux, ...m }) => [
      ...(part === undefined ? [] : [entreeDuModificateur({ ...m, pct: part }, 'revenus', get().catalogue)]),
      ...(meilleurDeDeux ? [entreeDuModificateur({ ...m, meilleurDeDeux }, 'revenus', get().catalogue)] : []),
    ]),
    ...prendreLeGain(get, set, h, revenus, 'cloture', (etape) => ouvrirAuSlotLibre(get, set, () => pushStep(set, etape, accueilDuMonde))),
  ];
}

/** `h` regagne aux Revenus un des Standings perdus aux devoirs du rang (`regagnerUnStanding`) ; rend l'entrée du journal
 *  qui le dit, ou rien. Mute `h`. CRB 048 l.19 */
export function regagnerUnStandingAuxRevenus(h: Combatant, cat: Catalogue): EntreeDuJournal[] {
  return regagnerUnStanding(h)
    ? [entreeDeFait(h, { genre: 'standing', cible: h.id, camp: campOf(h), valeur: 1, statut: actorStatus(h, cat), raison: 'revenus' })]
    : [];
}

/** Joue sur `h` les ops d'issue `ops` de l'Activité `def` sous l'issue `issue` : une issue sans objet se DIT (`applyOps` la tait),
 *  le reste suit le chemin d'une feuille (`jouerDesOps`). Rend les lignes du journal. ACE 93 l.15 */
function jouerLesOpsDIssue(get: Get, set: Set, h: Combatant, ops: GameOp[], def: ActivityDef, issue: IssueDeTest): EntreeDuJournal[] {
  const source: EffectSource = { kind: 'activite', id: def.id };
  const lines: EntreeDuJournal[] = [];
  const sansObjet = reussiteSansObjet(h, ops, { issue, source });
  if (sansObjet) lines.push(entreeSansObjet(h, sansObjet));
  lines.push(...jouerDesOps(get, set, h, ops, { idNeuf: get().forgerUnId, auteurId: null, label: def.label, source, issue, catalogue: get().catalogue }));
  return lines;
}

/** Les Revenus de `h` (`gagnerLesRevenus`) : ils maintiennent le rang (`didRevenus`), rendent un Standing perdu aux devoirs du
 *  rang, lèvent l'interdit d'une autre ville (`Combatant.revenusInterditsAux`) et le tirage qui ne pesait que sur eux
 *  (`sansLeTirageDesRevenus`), et acquièrent les Activités que la période leur fait valoir. LDB 23 l.189-191 ; CRB 048 l.19 ;
 *  CRB 046 l.49 ; ADE3 06 l.40 ; ADE3 09 l.31 ; Salzenmund 71 l.69, l.96 */
function prendreLesRevenus(get: Get, set: Set, h: Combatant, pct: number, prise: PriseDesRevenus): EntreeDuJournal[] {
  const cat = get().catalogue;
  const lignes = gagnerLesRevenus(get, set, h, pct, prise);
  const parEvenement = revenusDeLaPeriode(get(), dansLaCarriere(h, prise.gain?.carriere), prise.sourceId);
  lignes.push(...regagnerUnStandingAuxRevenus(h, cat));
  if (h.revenusInterditsAux && lieuDuGroupe(get())) h.revenusInterditsAux = interditsIci(get(), h);
  for (const id of parEvenement.effets.flatMap((m) => m.activitesComptees ?? [])) {
    const comptee = garanti(activityById(id, cat), id, 'Activité comptée aux Revenus');
    lignes.push(...jouerLesOpsDIssue(get, set, h, opsDeReussite(comptee), comptee, issueDeMarge(0)));
  }
  noterALInterlude(get, set, h.id, ({ modificateurs }) => ({ didRevenus: true, ...(modificateurs ? { modificateurs: sansLeTirageDesRevenus(modificateurs, h, cat) } : {}) }));
  return lignes;
}

/** Le gain que vaut à `h` l'Effet `e` sous l'issue `issue`, par la voie que choisit `cibles` : le Statut de la Source de son
 *  Entreprise, notée pour son repos, celui de l'identité d'emprunt, ou le sien ; hors du rang, le gain seul. Pris par sa
 *  Carrière, elle joue ce qu'elle place après eux (`careers.suiteDesRevenus`). LDB 08 l.110-118 ; LDB 23 l.189 ; CRB 048 l.131,
 *  l.143-155 ; Lustria 88 l.49-52 ; ADE3 06 l.40 ; ADE3 18 l.27 ; ADE3 19 l.25 ; DSLF 099 l.23-41 ; LSS 41 l.9 */
export function toucherLesRevenus(get: Get, set: Set, h: Combatant, e: Extract<Effect, { type: 'revenus' }>, { sourceId, identite, parTalent }: CiblesChoisies, issue: IssueDeTest | undefined, activite: IdDActivite): void {
  const cat = get().catalogue;
  if (e.carrieres && !e.carrieres.some((id) => id === h.career)) return;
  const dire = (lignes: EntreeDuJournal[]) => { set(touchActors(get())); for (const l of lignes) get().ecrireAuJournal(l); };
  if (e.horsDuRang) return dire(gagnerLesRevenus(get, set, h, e.pct, { statut: e.statut }));
  const gain = { carriere: carriereDesRevenus(h, identite, cat), reussi: issue?.reussi ?? true, parTalent };
  const source = e.statut ? undefined : sourceDuHeros(get(), h.id, sourceId);
  if (source) {
    const lignes = [...prendreLesRevenus(get, set, h, e.pct, { statut: source.statut, sourceId: source.id }), ...jouerLesSuitesDuGain(get, set, h, source.id)];
    noterALInterlude(get, set, h.id, ({ sourcesDeRevenus = [] }) => ({ sourcesDeRevenus: [...sourcesDeRevenus, source.id] }));
    return dire(lignes);
  }
  const emprunt = identite === undefined ? undefined : { ...garanti(entreeDe('careerLevels', identite, cat), identite, 'identité').statut, impose: true } as const;
  dire(prendreLesRevenus(get, set, h, e.pct, { statut: e.statut ?? emprunt, gain }));
  const suite = h.career ? entreeDe('careers', h.career, cat)?.suiteDesRevenus : undefined;
  if (suite) jouerFlowEntier(runFlow(get, set, suite, garanti(activityById(activite, cat), activite, 'Activité des Revenus').label, { heroId: h.id, activite }, issue));
}
