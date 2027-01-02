/** Les jeux d'équipe : la bande, le torchon, la manche. */
import { libelleDeDifficulte, type Combatant } from '../../engine/types';
import { nomDe } from '../../engine/nom';
import type { JetFixe } from '../../engine/flowCore';
import type { Get, Set } from '../flowTypes';
import {
  findTavernGameById,
  difficulteDeBase,
  TAVERN_TEST_DIFFICULTY,
  type CampDeTaverne,
  type TavernGame,
  type TavernGameResult,
} from '../../engine/tavernGame';
import { resolveOpposed } from '../../engine/testOppose';
import { estJete, type JetPose, type EchecSansJet } from '../../engine/tests';
import { isDrunk } from '../../engine/drunkenness';
import { jouerDesOps } from '../effets/ops';
import { issueDeTest } from '../../engine/issueDeTest';
import { ELAN_NUL } from '../../engine/elan';
import { estUnVerre, fireBoisson } from '../declenchement';
import { coeurDeLaPartie, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { monoStep, choiceStep } from '../rollSeam';
import { bandStep, asTest } from '../bandes';
import { rollStep } from '../jetMonte';
import { composeRollLabel } from '../libellesDeJet';
import { surfaceDuChoix, surfaceDuJet, surfaceRow } from '../surfaceDesJets';
import { dieStep } from '../etapesSansTest';
import { type BuiltCascadeStep } from '../stepBrand';
import type { CascadeStepMeta } from '../pendings/metaDEtape';
import type { BatchParticipant } from '../pendings/cascade';
import { rangeeJetee, traceDeLaRangee } from '../jetDeLEtape';
import { pushStep } from '../cascade';
import { sequencePhaseOf, sequenceScoreOf, sequenceTableRow, activeSequence, setSequenceCumuls, sequenceDrBonus } from '../sequenceCore';
import { SEQUENCE_PURPOSE, type SequenceCloseCtx, type SequenceRound, type SequenceState, type SequenceVerdict } from '../sequenceContract';
import { type SequenceThrowerPenalty } from '../../engine/sequenceVocab';
import { actorIn } from '../monde/combatants';
import { garanti } from '../../lib/garanti';
import { t } from '../../i18n';
import { dataLabel } from '../../data/schemas/dataLabel';
import { testSkillLabel } from '../../data/schemas/catalogue/libelles';
import { stepDetail } from '../libellesDeJet';
import { idDansLaSequence } from '../rollSeam';
import { entreeDeCompte, type EntreeDuJournal } from '../../engine/journal';
import {
  avantageSurLaCible,
  CAMP_OPPONENT,
  CAMP_PLAYER,
  campsSansFiche,
  corpsACorpsRates,
  difficulteDuSiege,
  equipiers,
  figurantRow,
  idAdverse,
  optionOf,
  type TavernPayload,
  tavernTestSpec,
  testDeSequence,
} from './partie';
import { TAVERN_CHOICE_KIND, TAVERN_DANCER_KIND, TAVERN_DRINK_KIND, TAVERN_ROUND_KIND } from './genres';
import { enjeuDeLaPartie } from './pot';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { getTestPolicy } from '../../engine/testPolicy';

/** Valeur des COÉQUIPIERS figurants d'un jeu d'équipe, posée à l'ouverture depuis `allyProfil`. */
function valeurDesCoequipiers(p: TavernPayload): number {
  if (p.allyValue === undefined) throw new Error(`[taverne] jeu d'équipe « ${p.gameId} » ouvert sans profil de coéquipier (#1882)`);
  return p.allyValue;
}

/** RANGÉE d'un héros d'équipe, sur l'option qu'il a RETENUE (Test et Difficulté de cette option) —
 *  son Avantage propre entre dans la cible quand ce Test est un Test de Combat. */
function equipierRow(get: Get, p: TavernPayload, h: Combatant, game: TavernGame, choix: number | undefined): BatchParticipant {
  const cat = get().catalogue;
  const opt = optionOf(game, choix);
  const test = testDeSequence(opt.test);
  const surLaCible = avantageSurLaCible(opt, h, cat);
  const difficulty = difficulteDuSiege(p, difficulteDeBase(game, choix), h.id);
  return surfaceRow(get, h.id, {
    id: h.id,
    label: testSkillLabel(test, cat) ?? game.label,
    teste: test,
    difficulty,
    result: null,
    interactive: true,
    ...rollStep({ actor: h, test, difficulty, ...(surLaCible.length ? { surLaCible } : {}) }, cat),
  });
}

/** LA BANDE d'un tour d'équipe : les héros (rangées à jouer), puis les figurants des DEUX camps
 *  (témoins auto) — l'effectif de chaque camp est complété à `team.size` (NADJ 65 l.9). Les camps sont
 *  mémorisés PAR ID DE RANGÉE dans la charge utile : la clôture somme sur eux. */
export function equipeBande(get: Get, seq: SequenceState<TavernPayload>): { band: BuiltCascadeStep; teams: Record<CampDeTaverne, string[]> } | undefined {
  const cat = get().catalogue;
  const p = seq.chargeUtile;
  const game = findTavernGameById(p.gameId, cat);
  if (game?.roundShape !== 'team' || !game.team) return undefined;
  const heros = equipiers(get);
  if (!heros.length) return undefined;
  const rows: BatchParticipant[] = heros.map((h) => equipierRow(get, p, h, game, p.choices?.[h.id]));
  const optionDuFigurant = optionOf(game, 0);
  const optFigurant = { ...optionDuFigurant, test: { ...optionDuFigurant.test, difficulty: difficulteDeBase(game, 0) } };
  const mien = [...heros.map((h) => h.id)];
  const sien: string[] = [];
  // Les coéquipiers du groupe ont LEUR valeur (`allyValue`), distincte de celle du camp d'en face :
  // sans elle, vos figurants joueraient sur la valeur de l'ADVERSAIRE.
  for (let i = heros.length; i < game.team.size; i++) {
    const id = `figurant-p-${seq.manche}-${i}`;
    rows.push(figurantRow(get, id, t('tavern.equipier', { rang: i + 1 }), valeurDesCoequipiers(p), optFigurant, p.advantage?.joueur ?? ELAN_NUL));
    mien.push(id);
  }
  for (let i = 0; i < game.team.size; i++) {
    const id = `figurant-o-${seq.manche}-${i}`;
    rows.push(figurantRow(get, id, `${p.opponentName} ${i + 1}`, p.opponentValue, optFigurant, p.advantage?.adversaire ?? ELAN_NUL));
    sien.push(id);
  }
  const ph = sequencePhaseOf(seq.parametres, seq.manche);
  const band = bandStep({
    id: idDansLaSequence(get, TAVERN_ROUND_KIND), // id = ADRESSE ; la MANCHE voyage sur `meta.round` (#1852)
    kind: TAVERN_ROUND_KIND,
    icon: 'navigation/des',
    label: stepDetail(dataLabel(game.label), t('step.tavernMiTemps', { n: ph.roundInPhase, phase: ph.phase })),
    stake: enjeuDeLaPartie(game, p, cat),
    meta: { gameId: game.id, opponentName: p.opponentName, stakeBrass: p.stakeBrass, round: seq.manche },
  }, rows);
  return band ? { band, teams: { joueur: mien, adversaire: sien } } : undefined;
}

/* ── LE TORCHON TREMPÉ (NADJ 64 l.5-7) ──────────────────────────────────────────────────────
 * « Il fait intervenir deux équipes de 12 personnes, placées en deux cercles de 11 joueurs qui dansent
 * main dans la main autour d'un membre de l'équipe adverse » (NADJ 64 l.5) — d'où `team.size` 12 et
 * `dancers` 11, tous deux en donnée. « lorsque vous balancez le torchon, faites un Test opposé
 * Projectiles (Lancer) / Esquive d'un joueur choisi aléatoirement parmi les 11 danseurs » (NADJ 64 l.7).
 *
 * UN TOUR = UN LANCEUR, et « le jeu se termine lorsque tous les joueurs ont lancé la serviette »
 * (NADJ 64 l.7) : la borne de la séquence EST l'effectif des deux camps. L'ORDRE de passage n'est pas dit
 * par la source ; il est ici l'ordre des camps en alternance — et c'est sans conséquence mesurable :
 * chaque lancer est indépendant (cible tirée au sort, points additifs, un lancer par personne), donc
 * aucune décision de jeu n'en dépend. Seuls les lancers des HÉROS ouvrent une fenêtre ; les lancers de
 * figurants se résolvent sans en montrer aucune. */

/** L'ORDRE de passage, figé à l'ouverture : les héros et les figurants de votre camp, puis ceux d'en
 *  face, en ALTERNANCE (NADJ 64 l.5 : deux équipes qui se font face). */
function torchonThrowers(get: Get, p: TavernPayload, game: TavernGame): TavernPayload['throwers'] {
  const taille = game.team?.size ?? 1;
  const heros = equipiers(get);
  const mien: NonNullable<TavernPayload['throwers']> = heros.map((h) => ({ id: h.id, label: nomDe(h), camp: 'joueur' as const }));
  for (let i = heros.length; i < taille; i++) {
    mien.push({ id: `figurant-p-${i}`, label: t('tavern.equipier', { rang: i + 1 }), camp: 'joueur', value: valeurDesCoequipiers(p) });
  }
  const sien: NonNullable<TavernPayload['throwers']> = [];
  for (let i = 0; i < taille; i++) {
    sien.push({ id: `figurant-o-${i}`, label: `${p.opponentName} ${i + 1}`, camp: 'adversaire', value: p.opponentValue });
  }
  const ordre: NonNullable<TavernPayload['throwers']> = [];
  for (let i = 0; i < taille; i++) {
    if (mien[i]) ordre.push(mien[i]);
    if (sien[i]) ordre.push(sien[i]);
  }
  return ordre;
}

/** FABRIQUE d'un tour de Torchon : le dé du DANSEUR visé dans le cercle d'en face (NADJ 64 l.7), puis le
 *  lanceur du rang et ce danseur dans la MÊME bande, le danseur en témoin (son Esquive est roulée côté
 *  monde). La comparaison est faite à la clôture, comme toute bande. */
export function torchonRound(get: Get, seq: SequenceState<TavernPayload>): SequenceRound<TavernPayload> | undefined {
  const cat = get().catalogue;
  const game = findTavernGameById(seq.chargeUtile.gameId, cat);
  if (game?.roundShape !== 'thrower' || !game.dancers) return undefined;
  const throwers = seq.chargeUtile.throwers?.length ? seq.chargeUtile.throwers : torchonThrowers(get, seq.chargeUtile, game);
  const lanceur = throwers?.[seq.manche - 1];
  if (!lanceur) return undefined;
  const p: TavernPayload = { ...seq.chargeUtile, throwers };
  const test = tavernTestSpec(game);
  const heros = lanceur.camp === 'joueur' ? get().party.find((h) => h.id === lanceur.id) : undefined;
  const difficulty = difficulteDuSiege(p, difficulteDeBase(game), lanceur.id);
  const lanceurRow: BatchParticipant = heros
    ? {
      id: lanceur.id, label: testSkillLabel(test, cat) ?? game.label, teste: test,
      difficulty, result: null, interactive: true,
      ...rollStep({ actor: heros, test, difficulty }, cat),
    }
    : figurantRow(get, lanceur.id, lanceur.label, lanceur.value ?? p.opponentValue, { test: { ...test, difficulty } }, ELAN_NUL);
  // Un héros qu'aucun siège ne tient reste monté sur SA fiche : seule sa rangée devient témoin. Il ne passe jamais par la
  // porte des figurants, dont la fiche ne suit pas la séquence.
  const rows: BatchParticipant[] = [surfaceRow(get, heros?.id, lanceurRow)];
  // LE DANSEUR du cercle d'en face esquive en témoin, à la valeur du camp. NADJ 64 l.7
  const camp = lanceur.camp === 'joueur' ? p.opponentName : t('tavern.campMien');
  const valeur = lanceur.camp === 'joueur' ? p.opponentValue : valeurDesCoequipiers(p);
  rows.push(figurantRow(get, `danseur-${seq.manche}`, t('tavern.danseur', { camp }), valeur, { test: { skill: { id: 'esquive' } } }, ELAN_NUL));
  const band = bandStep({
    id: idDansLaSequence(get, TAVERN_ROUND_KIND), // id = ADRESSE ; la MANCHE voyage sur `meta.round` (#1852)
    kind: TAVERN_ROUND_KIND,
    icon: 'navigation/des',
    label: stepDetail(dataLabel(game.label), t('step.tavernTorchon', { lanceur: lanceur.label })),
    stake: enjeuDeLaPartie(game, p, cat),
    meta: { gameId: game.id, opponentName: p.opponentName, stakeBrass: p.stakeBrass, round: seq.manche },
  }, rows);
  const vise = dieStep({
    id: `${TAVERN_DANCER_KIND}-${seq.manche}`, kind: TAVERN_DANCER_KIND, icon: 'navigation/des',
    label: t('tavern.danseurVise', { lanceur: lanceur.label, camp }), spec: { n: 1, sides: game.dancers },
    ...(heros ? { actorId: heros.id } : { worldOwner: true }),
  });
  if (!band || !vise) return undefined;
  return {
    title: t('tavern.volleyLancer', { jeu: game.label, n: seq.manche, total: throwers!.length }),
    icon: 'navigation/des',
    steps: [vise, band],
    immediate: !rows.some((r) => r.interactive),
    chargeUtile: p,
  };
}

/** NADJ 64 l.7 */
interface PinteDuLanceur { camp: CampDeTaverne; who: string }

/** Lit les données du lanceur posées par `torchonRate`. */
export function lirePinte(meta: CascadeStepMeta | undefined): PinteDuLanceur {
  const camp = meta?.camp;
  if (camp === undefined || meta?.who === undefined)
    throw new Error('[taverneBoisson] étape sans lanceur alors que `torchonRate` le pose (#1906)');
  return { camp, who: meta.who };
}

/** NADJ 61 l.9 et NADJ 64 l.7 */
export function sanctionDeTaverneStep(
  seq: SequenceState<TavernPayload>,
  game: TavernGame,
  acteur: Combatant,
  regles: { test: JetFixe; label?: string },
  meta: PinteDuLanceur | undefined,
  cat: Catalogue,
): BuiltCascadeStep | undefined {
  const p = seq.chargeUtile;
  const test = testDeSequence(regles.test);
  return monoStep({
    id: `${TAVERN_DRINK_KIND}-${seq.manche}`,
    kind: TAVERN_DRINK_KIND,
    icon: 'navigation/des',
    label: composeRollLabel(acteur, regles.label ?? game.label, test, cat),
    actor: acteur,
    difficulty: regles.test.difficulty ?? TAVERN_TEST_DIFFICULTY,
    ligne: { test },
    stake: enjeuDeLaPartie(game, p, cat),
    ...(meta ? { meta: { camp: meta.camp, who: meta.who } } : {}),
  }, cat);
}

/** Le verre que la sanction `regles` fait boire à `buveur`, avant son Test. DPG 21 l.127 */
export const verreDeLaSanction = (get: Get, buveur: Combatant, regles: Pick<SequenceThrowerPenalty, 'ops' | 'opsSurReussite'>): EntreeDuJournal[] =>
  (estUnVerre(regles.ops) || estUnVerre(regles.opsSurReussite) ? fireBoisson(get, buveur) : []);

/** Les ops `ops` du Test jeté `jet` qu'a passé `acteur` au jeu `gameId`, à l'heure de la partie. */
export function effetsDeLaSanction(
  get: Get, set: Set, gameId: string, acteur: Combatant | undefined, ops: SequenceThrowerPenalty['ops'], jet: JetPose | EchecSansJet,
): EntreeDuJournal[] {
  if (!acteur || !ops?.length) return [];
  return jouerDesOps(get, set, acteur, ops, { idNeuf: get().forgerUnId, auteurId: null, catalogue: get().catalogue, issue: issueDeTest(jet, { requis: 0 }, get().catalogue), source: { kind: 'jeuDeTaverne', id: gameId } });
}

/**
 * LE RATÉ d'un lancer — la SANCTION est DÉCLARÉE (famille 10, `SequenceParams.throwerPenalty`) :
 * le Test imposé, sa Difficulté, ce que l'échec applique au lanceur et ce qu'il coûte à son camp
 * viennent tous de l'entrée du jeu. Un HÉROS tenu par un siège reçoit
 * son étape, APPENDÉE à la fenêtre du lancer (patron du choix d'option) ; tout autre lanceur
 * (figurant, héros sans siège) le passe d'office, sans fenêtre. Aucune sanction déclarée : le raté ne
 * coûte rien. Rendu : la trace du dé sans siège, puis le compte de la sanction.
 */
export function torchonRate(get: Get, set: Set, rows: readonly BatchParticipant[]): EntreeDuJournal[] {
  const cat = get().catalogue;
  const seq = activeSequence<TavernPayload>(get);
  const p = seq?.chargeUtile;
  const game = p ? findTavernGameById(p.gameId, cat) : undefined;
  const regles = seq?.parametres.throwerPenalty;
  if (!seq || !p || !game || !regles || game.roundShape !== 'thrower') return [];
  const test = testDeSequence(regles.test);
  const difficulty = regles.test.difficulty ?? TAVERN_TEST_DIFFICULTY;
  const lanceur = p.throwers?.[seq.manche - 1];
  const jet = rows.find((r) => r.id === lanceur?.id);
  const danseur = rows.find((r) => r.id.startsWith('danseur-'));
  if (!lanceur || !jet || !danseur || !estJete(jet.result) || !estJete(danseur.result)) return [];
  if (resolveOpposed(asTest(jet.result, jet.base, cat), asTest(danseur.result, danseur.base, cat), getTestPolicy(cat)).attackerWins) return [];
  const heros = actorIn(get(), lanceur.id);
  const id = `${TAVERN_DRINK_KIND}-${seq.manche}`;
  const verre = heros ? verreDeLaSanction(get, heros, regles) : [];
  const etape = heros && surfaceDuJet(get, heros.id)
    ? sanctionDeTaverneStep(seq, game, heros, regles, { camp: lanceur.camp, who: lanceur.label }, cat)
    : undefined;
  if (etape) {
    pushStep(set, etape, SEQUENCE_PURPOSE);
    return verre;
  }
  // Aucun siège : le Test se joue d'office, monté par le MÊME monteur que partout — sur la FICHE du
  // héros quand il y en a une (chemin acteur, patron `equipierRow`), en valeur de table pour un
  // figurant, dont la fiche ne suit pas la séquence (valeur dérivée à l'ouverture). Jamais un jet forgé à la main.
  const pinte: BatchParticipant = heros
    ? {
      id, label: testSkillLabel(test, cat) ?? lanceur.label, teste: test,
      difficulty, result: null, interactive: false,
      ...rollStep({ actor: heros, test, difficulty }, cat),
    }
    : figurantRow(get, id, lanceur.label, lanceur.value ?? p.opponentValue, { test: { ...regles.test, difficulty } }, ELAN_NUL);
  const jete = pinte.result ?? rangeeJetee(pinte, undefined, cat);
  const trace = traceDeLaRangee(get(), { ...pinte, id: lanceur.id, result: jete }, dataLabel(regles.label ?? game.label), undefined, cat);
  return [...verre, ...(trace ? [trace] : []), ...torchonBoit(get, set, lanceur.id, lanceur.camp, lanceur.label, jete)];
}

/** CE QUE FAIT le Test de la sanction : réussi, ses `opsSurReussite` au lanceur ; raté, ses `ops` au lanceur et ses
 *  `points` à son camp — retirés de l'ACCUMULATEUR du socle EN COURS DE MANCHE (`setSequenceCumuls`), la clôture les
 *  relit là. Le récit est le compte `sanction`, que l'hôte rédige depuis le jeu. */
export function torchonBoit(get: Get, set: Set, lanceurId: string, camp: CampDeTaverne, label: string, jet: JetPose | EchecSansJet): EntreeDuJournal[] {
  const seq = activeSequence<TavernPayload>(get);
  const regles = seq?.parametres.throwerPenalty;
  if (!seq || !regles) return [];
  const acteur = actorIn(get(), lanceurId);
  if (jet.success) return effetsDeLaSanction(get, set, seq.chargeUtile.gameId, acteur, regles.opsSurReussite, jet);
  const perte = regles.points ?? 0;
  const lignes: EntreeDuJournal[] = perte
    ? [entreeDeCompte({ flux: 'jeuDeTaverne', quoi: 'sanction', jeu: { category: 'tavernGames', id: seq.chargeUtile.gameId }, lanceur: { id: lanceurId, nom: label } })]
    : [];
  lignes.push(...effetsDeLaSanction(get, set, seq.chargeUtile.gameId, acteur, regles.ops, jet));
  if (perte) setSequenceCumuls(get, set, { ...seq.cumuls, [camp]: (seq.cumuls[camp] ?? 0) - perte });
  return lignes;
}

/** FABRIQUE d'un TOUR d'équipe : les CHOIX d'option des héros surfacés (la bande suivra, appendée par
 *  le dernier choix) ; sans aucun siège humain, la bande se monte d'office sur la politique déclarée
 *  et se résout sans fenêtre. */
export function tavernTeamRound(get: Get, seq: SequenceState<TavernPayload>): SequenceRound<TavernPayload> | undefined {
  const p = seq.chargeUtile;
  const game = findTavernGameById(p.gameId, get().catalogue);
  if (!game?.team) return undefined;
  const ph = sequencePhaseOf(seq.parametres, seq.manche);
  const titre = t('tavern.miTempsTitre', { jeu: game.label, phase: ph.phase, n: ph.roundInPhase, total: ph.rounds });
  const aChoisir = (game.options?.length ?? 0) > 1
    ? equipiers(get).filter((h) => surfaceDuChoix(get, h.id))
    : [];
  if (!aChoisir.length) {
    const monte = equipeBande(get, { ...seq, chargeUtile: { ...p, choices: {} } });
    if (!monte) return undefined;
    return { title: titre, icon: 'navigation/des', steps: [monte.band], immediate: true, chargeUtile: { ...p, teams: monte.teams, choices: {} } };
  }
  const steps = aChoisir.map((h) => choiceStep({
    id: `${TAVERN_CHOICE_KIND}-${seq.manche}-${h.id}`,
    kind: TAVERN_CHOICE_KIND,
    label: t('step.tavernCommentJouer'),
    icon: 'navigation/des',
    actorId: h.id,
    options: (game.options ?? []).map((o, i) => ({
      key: String(i),
      label: testSkillLabel(testDeSequence(o.test), get().catalogue) ?? dataLabel(game.label),
      detail: libelleDeDifficulte(difficulteDuSiege(p, o.test.difficulty, h.id), coeurDeLaPartie(get().catalogue)),
    })),
    defaultChoice: '0',
  })).filter((s): s is BuiltCascadeStep => !!s);
  if (!steps.length) return undefined;
  return { title: titre, icon: 'navigation/des', steps, chargeUtile: { ...p, choices: {} } };
}

/** La partie et son challenger, validés par `jouerALaTaverne` à l'ouverture : leur absence en cours de
 *  séquence est un défaut, jamais un retour muet (#1906). */
export function partieEnCours(get: Get, p: TavernPayload, site: string): { game: TavernGame; challenger: Combatant } {
  return {
    game: garanti(findTavernGameById(p.gameId, get().catalogue), p.gameId, `${site} — jeu`),
    challenger: garanti(actorIn(get(), p.challengerId), p.challengerId, `${site} — challenger`),
  };
}

/**
 * RÉDUCTEUR DE CLÔTURE d'un lancer de TORCHON (`NADJ 64 l.7` — la règle vit à l'Atlas et dans
 * la `desc` de l'entrée, ici ce qu'en fait le code) :
 *  · Test OPPOSÉ lanceur / danseur, barème de points par la TABLE déclarée en donnée, lue par le socle
 *    (`sequenceTableRow`, famille 2) sur le DR NET de l'opposition ;
 *  · lancer manqué : la SANCTION DÉCLARÉE (famille 10, `throwerPenalty`) — étape APPENDÉE à la même
 *    fenêtre pour un héros, résolue d'office sinon ; ce qu'elle coûte est compté par son applier ;
 *  · dernier lanceur : BALAYAGE final sur les lanceurs de CHAQUE camp, au prix DÉCLARÉ
 *    (`throwerPenalty.sobrietyPoints`) par lanceur qui n'a pas roulé sur le Tableau Ivre.
 * Les points d'un camp sont l'ACCUMULATEUR du socle (`seq.cumuls`) — aucun compteur jumeau.
 */
export function torchonClose(ctx: SequenceCloseCtx<TavernPayload>): SequenceVerdict<TavernPayload> {
  const { get, seq, mancheClose } = ctx;
  const p = seq.chargeUtile;
  const band = mancheClose.participants.find((s) => s.kind === TAVERN_ROUND_KIND);
  const lanceur = p.throwers?.[seq.manche - 1];
  if (!band?.participants || !lanceur) return { suite: 'fin', issue: 'egalite' };
  const jet = band.participants.find((r) => r.id === lanceur.id);
  const danseur = band.participants.find((r) => r.id.startsWith('danseur-'));
  const cumuls = { ...seq.cumuls };
  const log: EntreeDuJournal[] = [];
  if (jet && danseur && estJete(jet.result) && estJete(danseur.result)) {
    const opp = resolveOpposed(asTest(jet.result, jet.base, get().catalogue), asTest(danseur.result, danseur.base, get().catalogue), getTestPolicy(get().catalogue));
    if (opp.attackerWins) {
      const ligne = sequenceTableRow(seq.parametres, opp.netSL);
      const touche = garanti(ligne, opp.netSL, 'ligne de touche');
      const gain = touche.points;
      cumuls[lanceur.camp] = (cumuls[lanceur.camp] ?? 0) + gain;
      log.push(entreeDeCompte({ flux: 'jeuDeTaverne', quoi: 'touche', lanceur: { id: lanceur.id, nom: lanceur.label }, rangee: dataLabel(touche.label), points: gain, dr: opp.netSL }));
    }
  }
  // La perte du pot non vidé (NADJ 64 l.7) est comptée par l'applier de la sanction, qui la pose dans
  // l'accumulateur : elle est donc DÉJÀ dans `seq.cumuls` quand la clôture le relit.
  const dernier = seq.manche >= (p.throwers?.length ?? 0);
  const marque = (): TavernPayload => ({ ...p, last: { dr: { joueur: cumuls[CAMP_PLAYER] ?? 0, adversaire: cumuls[CAMP_OPPONENT] ?? 0 } } });
  if (!dernier) return { suite: 'poursuivre', cumuls, chargeUtile: marque(), log };

  // BALAYAGE FINAL (`NADJ 64 l.7`) : le critère porte sur le jet du Tableau d'Ivresse, sans borne
  // de partie — c'est donc l'ÉTAT du personnage qui répond (`isDrunk`, `engine/drunkenness` : un
  // résultat du Tableau a été tiré), y compris pour un lanceur arrivé ivre à la taverne. Un figurant
  // n'a pas de fiche dans la séquence : il n'a jamais bu, il compte — pour les DEUX camps (symétrie). Le PRIX du
  // lanceur trop sobre est DÉCLARÉ ; sans déclaration, aucun balayage.
  const prix = seq.parametres.throwerPenalty?.sobrietyPoints ?? 0;
  if (prix) {
    const sobres = { [CAMP_PLAYER]: 0, [CAMP_OPPONENT]: 0 };
    for (const lanceurDuBalayage of p.throwers ?? []) {
      const fiche = actorIn(get(), lanceurDuBalayage.id);
      if (!fiche || !isDrunk(fiche)) sobres[lanceurDuBalayage.camp] += 1;
    }
    cumuls[CAMP_PLAYER] = (cumuls[CAMP_PLAYER] ?? 0) - sobres[CAMP_PLAYER] * prix;
    cumuls[CAMP_OPPONENT] = (cumuls[CAMP_OPPONENT] ?? 0) - sobres[CAMP_OPPONENT] * prix;
    log.push(entreeDeCompte({ flux: 'jeuDeTaverne', quoi: 'balayage', jeu: { category: 'tavernGames', id: p.gameId }, sobres }));
  }
  const mien = cumuls[CAMP_PLAYER] ?? 0;
  const sien = cumuls[CAMP_OPPONENT] ?? 0;
  const issue: TavernGameResult['winner'] = mien > sien ? 'joueur' : sien > mien ? 'adversaire' : 'egalite';
  return { suite: 'fin', issue, cumuls, chargeUtile: marque(), log };
}

/**
 * RÉDUCTEUR DE CLÔTURE d'un TOUR D'ÉQUIPE (Middenball NADJ 65 l.9, verbatim) : « On additionne le
 * nombre de DR obtenus pour chaque équipe. L'équipe qui obtient le total le plus élevé gagne +1
 * Avantage pour le tour suivant […], et marquera un but si son total est de +25 ou plus. Une partie
 * dure deux mi-temps de trois tours chacune. »
 *  · la SOMME par camp est la formule DÉCLARÉE en donnée (`campScore: 'sum'`, famille 3 du socle) ;
 *  · le +1 Avantage est l'op de manche DÉCLARÉE, appliquée par le socle aux héros du camp vainqueur ;
 *  · le BUT est le seuil DÉCLARÉ (`scoreThreshold`), et il n'est marqué que par le camp qui l'emporte ;
 *  · la partie s'achève à la DERNIÈRE manche des phases déclarées, sur le compte des buts.
 * Les figurants n'ont aucun Combatant : leur camp porte son Avantage (`campsSansFiche`).
 */
export function tavernTeamClose(ctx: SequenceCloseCtx<TavernPayload>, game: TavernGame, cat: Catalogue = catalogueDuProcessus()): SequenceVerdict<TavernPayload> {
  const { seq, mancheClose } = ctx;
  const p = seq.chargeUtile;
  const band = mancheClose.participants.find((s) => s.kind === TAVERN_ROUND_KIND);
  const teams = p.teams;
  if (!band?.participants || !teams) return { suite: 'fin', issue: 'egalite' };
  const drOf = (ids: readonly string[]): number[] => ids
    .map((id) => band.participants!.find((r) => r.id === id))
    .filter((r): r is BatchParticipant => !!r)
    .map((r) => (r.result?.sl ?? 0) + sequenceDrBonus(seq.parametres, actorIn(ctx.get(), r.id), r.base, cat));
  const total = {
    [CAMP_PLAYER]: sequenceScoreOf(seq.parametres.score?.[CAMP_PLAYER], drOf(teams.joueur)),
    [CAMP_OPPONENT]: sequenceScoreOf(seq.parametres.score?.[CAMP_OPPONENT], drOf(teams.adversaire)),
  };
  const tp = total[CAMP_PLAYER];
  const to = total[CAMP_OPPONENT];
  const gagnant: TavernGameResult['winner'] = tp > to ? 'joueur' : to > tp ? 'adversaire' : 'egalite';
  const seuil = seq.parametres.scoreThreshold;
  const but = seuil != null && gagnant !== 'egalite' && Math.max(tp, to) >= seuil;
  // L'accumulateur du socle (`seq.cumuls`) compte un but par tour gagné au seuil ; sans seuil, le total de l'équipe. EDO 43 l.159
  const buts = {
    ...seq.cumuls,
    [CAMP_PLAYER]: (seq.cumuls[CAMP_PLAYER] ?? 0) + (seuil == null ? tp : but && gagnant === 'joueur' ? 1 : 0),
    [CAMP_OPPONENT]: (seq.cumuls[CAMP_OPPONENT] ?? 0) + (seuil == null ? to : but && gagnant === 'adversaire' ? 1 : 0),
  };
  const ph = sequencePhaseOf(seq.parametres, seq.manche);
  const heros = new Set(equipiers(ctx.get).map((h) => h.id));
  const herosDuCamp = teams.joueur.filter((id) => heros.has(id));
  const porteurs = {
    vainqueurs: gagnant === 'joueur' ? herosDuCamp : [],
    perdants: gagnant === 'adversaire' ? herosDuCamp : [],
    tous: herosDuCamp,
    corpsACorpsRates: corpsACorpsRates(mancheClose, gagnant, p),
  };
  const tour = { flux: 'jeuDeTaverne', quoi: 'tour', jeu: { category: 'tavernGames', id: game.id }, tour: seq.manche, dr: { joueur: tp, adversaire: to } } as const;
  const log = [entreeDeCompte(!but ? tour
    : gagnant === 'joueur' ? { ...tour, but: 'joueur' }
      : { ...tour, but: 'adversaire', adversaire: { id: idAdverse(p), nom: p.opponentName } })];
  const chargeUtile: TavernPayload = { ...campsSansFiche(ctx, gagnant, porteurs.corpsACorpsRates), last: { dr: { joueur: tp, adversaire: to } } };
  if (!ph.last) return { suite: 'poursuivre', cumuls: buts, chargeUtile, log, porteurs };
  const bp = buts[CAMP_PLAYER] ?? 0;
  const bo = buts[CAMP_OPPONENT] ?? 0;
  const issue: TavernGameResult['winner'] = bp > bo ? 'joueur' : bo > bp ? 'adversaire' : 'egalite';
  return { suite: 'fin', issue, cumuls: buts, chargeUtile, log, porteurs };
}
