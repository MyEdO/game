/** Le pilote d’une séquence : avancer, résoudre, jouer pour l’automate. */
import { type EntreeDuJournal, entreeDeConsequencePerdue } from '../engine/journal';
import { dataLabel } from '../data/schemas/dataLabel';
import { traverseeCommandee } from './voyageCadence';
import { t } from '../i18n';
import { stepInteraction } from './interactionDEtape';
import { type RaisonDuRefus } from '../engine/raisonsDuRefus';
import { nomOuAbsence } from '../engine/nom';
import { nomDeLAidant } from './entreprises';
import { avecSigne } from '../lib/avecSigne';
import type { PlayerText } from '../i18n/playerText';
import { catalogueDu } from '../engine/catalogueDu';
import type { Get, PatchDeFlux, Set } from './flowTypes';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { ActionsDuNoyau } from './actionsDuNoyau';
import { testeDeLaCle } from '../engine/skills';
import type { IdDeVoie } from './designations';
import type { CascadeStep, PendingCascade, ReprisePilote, SequenceDuPilote, RowSurface } from './pendings/cascade';
import { libelleDuReglage } from './libelles';
import { gesteDuReglage, type ChoixNomme, type SelectionNommee } from './reglages';
import type { BuiltCascadeStep } from './stepBrand';
import { candidatsDeLEtape, composerLeJet, participantsDuJet } from './jetDeGroupe';
import { libelleDuTeste } from './rollSeam';
import { surfaceDesEtapes, surfaceDeLEtapeA, surfaceDuChoix, deNuDOffice } from './surfaceDesJets';
import { defautInterne } from '../lib/defautInterne';
import { garanti } from '../lib/garanti';
import { canFixDie, influencesLocally, withActingSeat } from './netOwnership';
import { modaleActive } from './modalArbiter';
import { porteurParId } from './monde/combatants';
import { laisserPartirLesSortants, piloteInterrompu } from './partyWipe';
import { confierAuGeste, confierLaSuite } from './effets/suites';
import { gesteOuvert } from './effets/gesteHorsCascade';
import { siegeDe, tenuParUnHumain } from './sieges';
import { jouerLeJetDeLEtape } from './combatAuto';
import { fermetureDuReglage } from './rollFlowSpecs';
import { SEQUENCE_HARD_MAX_ROUNDS } from './sequenceContract';
import { infirmerieDuRound, testDeSortie } from './sortieDeLEtat';
import {
  commitStep,
  curseurPose,
  enValidation,
  franchieDOffice,
  libererLesPnjsHeberges,
  parqueeHorsDeSaScene,
  porteurDe,
  porteurDuJetDeGroupe,
  porteursDeLEtape,
  poserLeCurseur,
  pushStep,
  reconcileSuspended,
  sansLesEtapesDUneAutreScene,
  sequenceDuPiloteAContexteHorsCombat,
  slotLibre,
  type SuiteDeLaCloture,
  suspendActiveCascade,
} from './cascade';
import { clotureDeCascade, deNuJete, liveTableDecl, tableStepResolved, tirageDeTable } from './tableDEtape';
import { type BornesDuFragment, fenetreInsertion, fenetrePour, fusionnerLesBornes, poserLaFenetreDInsertion } from './sequenceOuverte';
import {
  deStepResolved,
  etapeJetee,
  rollBatchParticipants,
  stepReady,
  cadreRange,
} from './jetDeLEtape';
import { refermer } from './stateFields';
import { devancerDesDes, revientDeSesDes } from './desDeLigne';
import { type CandidatDuTest } from './pendings/test';
import { apportsDuPorteur } from './soldeDuJet';
import { cadenceEssentielle } from '../engine/cadence';
import { perteRattrapable } from './arretsDeLEssentiel';
import {
  contexteDuJet,
  cibleDe,
  refusSansJet,
} from '../engine/tests';
import { seuilDeReussite } from '../engine/probabilitesDeTest';

/** RÉSUME la tête de pile (`suspendedCascades`, LIFO) dans le slot `pendingCascade` — SEULEMENT si le
 *  slot est LIBRE (jamais un écrasement). Déclenchée par la couture universelle de teardown de combat
 *  (les sorties de la victoire et de la défaite, `sortiesDIssueDeCombat`) et, hors combat, par la reprise
 *  partagée (`reprendreLaPile`). Une séquence du pilote immédiat (`piloteImmediat`)
 *  ne revient pas au slot : son pilote la reprend (`piloterDepuisLeCurseur`). Renvoie `true` si une
 *  cascade a été résumée. Les damnés et les retraités quittent d'abord le groupe (`laisserPartirLesSortants`). */
export function resumeSuspendedCascade(get: Get, set: Set): boolean {
  if (get().pendingCascade) return false;
  laisserPartirLesSortants(get, set);
  const stack = get().suspendedCascades;
  if (!stack.length) return false;
  const parquee = stack[stack.length - 1];
  // Parquée derrière une étape dont le groupe a quitté la scène : ses étapes restantes tombent, elle se dénoue au curseur. #4115
  const restantes = parqueeHorsDeSaScene(get(), parquee) ? parquee.participants.slice(0, parquee.cursor) : sansLesEtapesDUneAutreScene(get(), parquee.participants);
  const top = restantes === parquee.participants ? parquee : { ...parquee, participants: restantes };
  // Parquée par le pilote IMMÉDIAT (combat ou séquence ouverts par un applier) : CE pilote la reprend
  // depuis son curseur, et son dénouement passe par la clôture de cascade (`dispatchCascadeDone`, injectée par `combat/clotureDeLaCascade`).
  if (top.piloteImmediat) {
    reconcileSuspended(get, set, parquee, null);
    reprendreLePilote(get, set, { ...top, piloteImmediat: top.piloteImmediat });
    return true;
  }
  // La REPRISE est une porte du curseur : la séquence parquée revient peut-être SUR une table (son
  // applier a ouvert un combat en plein vol) — elle passe par le même seam que l'ouverture.
  set({ pendingCascade: poserLeCurseur(get, top), suspendedCascades: stack.slice(0, -1) });
  return true;
}

/** Le pilote immédiat reprend la séquence qu'il a parquée, depuis son curseur ; allée au bout, son dénouement passe par
 *  la clôture de cascade (`dispatchCascadeDone`, injectée par `combat/clotureDeLaCascade`). */
export function reprendreLePilote(get: Get, set: Set, p: SequenceDuPilote): void {
  const done = piloterDepuisLeCurseur(get, set, p, p.piloteImmediat);
  if (done) clotureDeCascade(done);
}

/** La séquence que l'applier d'un pilote immédiat laisse au slot, ou qu'une révélation ouvre hors combat (`pushReveal`),
 *  qu’aucun siège ne tient jusqu’à son terme (`surfaceDesEtapes`), se joue par ce même pilote, sous la loi de son
 *  ouverture (`rollSeam.openSequence`) ; tenue, elle garde le slot, comme celle dont une étape est en cours de validation
 *  (`enValidation`), que son propre pilote mène. MyEdO/game#6612 ; MyEdO/game#7472 */
export function conduireLaSequenceSansSiege(get: Get, set: Set): void {
  const p = get().pendingCascade;
  const restantes = p?.participants.slice(p.cursor) ?? [];
  if (!p || !restantes.length || enValidation(p) || surfaceDesEtapes(get, restantes) !== 'I') return;
  set(refermer('pendingCascade'));
  reprendreLePilote(get, set, { ...p, piloteImmediat: { arret: 'tenues' } });
}

/** Pousse des étapes par `pousser`, dont le rendu est le sien ; la séquence qu'elles OUVRENT (`slotLibre`), et qu'aucun
 *  siège ne tient se joue d'office (`conduireLaSequenceSansSiege`). MyEdO/game#6612 */
export function ouvrirAuSlotLibre<T>(get: Get, set: Set, pousser: () => T): T {
  const ouvre = slotLibre(get);
  const rendu = pousser();
  if (ouvre) conduireLaSequenceSansSiege(get, set);
  return rendu;
}

/** `ouvrirAuSlotLibre` d'un travail qui cède avant sa fin (`parReprise`) : la séquence se joue à sa fin. MyEdO/game#5982 */
export function* ouvertureAuSlotLibre(get: Get, set: Set, travail: Iterable<void>): Generator<void, void> {
  const ouvre = slotLibre(get);
  yield* travail;
  if (ouvre) conduireLaSequenceSansSiege(get, set);
}

/** LA REPRISE PARTAGÉE de la pile (#942 L1, #4006) : hors combat et slot libre, la tête de `suspendedCascades`
 *  revient (`resumeSuspendedCascade`), puis les PNJ hébergés que plus rien ne porte sortent (`libererLesPnjsHeberges`). Une
 *  séquence parquée par `lancerLeCombat` reste au teardown du combat (`sortiesDIssueDeCombat`), celle que l'infirmerie
 *  d'un Round a mise de côté, à sa fermeture (`infirmerieDuRound`). Lue par la clôture de
 *  cascade (`dispatchCascadeDone`), par l'arrivée dans une scène (`reprendreLaPileALArrivee`), par le passage de l'étape courante (`passerLEtapeCourante`) et par le pilote immédiat qui vient de
 *  parquer sa séquence sous ce qu'un applier a ouvert (`piloteImmediat`). */
export function reprendreLaPile(get: Get, set: Set): void {
  if (!get().battle && !get().pendingCascade && !infirmerieDuRound(get())) resumeSuspendedCascade(get, set);
  libererLesPnjsHeberges(get, set);
}

/** L'arrivée dans une scène rend au joueur la séquence que la sortie de la précédente a parquée (`changerDeScene`), par la
 *  reprise partagée ; celle dont une étape est en cours de validation revient par son commit (`commitStep`). #4115 #4123 */
export function reprendreLaPileALArrivee(get: Get, set: Set): void {
  const pile = get().suspendedCascades;
  if (pile.length && !enValidation(pile[pile.length - 1])) reprendreLaPile(get, set);
}

/**
 * L'ÉTAPE COURANTE SE PASSE, son jet joué par son geste ou sans jet : elle se marque validée (`committed`) dans le même état
 * que `libere`, sa `suite` se joue dans la fenêtre d'insertion de son commit (`avancerDepuis`), puis la séquence continue ou
 * se dénoue (`clotureDeCascade`) et la pile reprend (`reprendreLaPile`).
 */
export function passerLEtapeCourante(get: Get, set: Set, suite?: SuiteDeLaCloture, libere: PatchDeFlux = {}): void {
  set((s) => {
    const casc = garanti(s.pendingCascade, 'cascade', 'séquence de l’étape passée');
    return { ...libere, pendingCascade: { ...casc, participants: casc.participants.map((st, i) => (i === casc.cursor ? { ...st, committed: true } : st)) } };
  });
  clotureDeCascade(avancerDepuis(get, set, suite));
  reprendreLaPile(get, set);
}

/** Les étapes que `pousser` ouvre se jouent AVANT l'étape courante, dans l'ordre où il les pousse : elle les suit, telle qu'elles la
 *  laissent. RENVOIE si une étape est passée devant. */
export function passerDevant(get: Get, set: Set, pousser: () => void): boolean {
  const { purpose, participants, cursor, seq } = garanti(get().pendingCascade, 'cascade', 'séquence de l’étape devancée');
  const englobante = fenetreInsertion;
  const fenetre: NonNullable<typeof fenetreInsertion> = {
    apres: garanti(participants[cursor], cursor, 'étape devancée').id, inseres: [], retires: [], seqBase: seq, purpose, dernier: null, bornes: null, englobante,
    pile: get().suspendedCascades.length, immediat: false,
  };
  poserLaFenetreDInsertion(fenetre);
  try { pousser(); } finally { poserLaFenetreDInsertion(englobante); }
  const devant = fenetre.inseres;
  if (!devant.length) return false;
  set((s) => {
    const casc = garanti(s.pendingCascade, 'cascade', 'séquence de l’étape devancée');
    return { pendingCascade: poserLeCurseur(get, { ...casc, participants: [...casc.participants.slice(0, cursor), ...devant, ...casc.participants.slice(cursor)], seq: seq + devant.length }) };
  });
  const posee = garanti(get().pendingCascade, 'cascade', 'séquence devancée').participants[cursor];
  if (surfaceDesEtapes(get, [...devant, participants[cursor]]) === 'I' || franchieDOffice(get, devant[0], posee)) franchirLEtape(get, set);
  return true;
}

/** L'État quitté, son Test de sortie est sans objet : il se passe sans jet, sa suite se joue. MyEdO/game#7415 */
export function passerLeTestSansObjet(get: Get, set: Set): void {
  if (testDeSortie(get())?.porte === false) passerLEtapeCourante(get, set);
}

/** L'annulation de l'étape courante avant son dé (`CascadeStep.annulable`, l'`onCancel` du flux `cascade`) :
 *  `passerLEtapeCourante`, ses étapes de remplacement derrière elle. */
export function annulerLEtapeCourante(get: Get, set: Set): void {
  const p = garanti(get().pendingCascade, 'cascade', 'séquence de l’étape annulée');
  const { remplacement } = garanti(p.participants[p.cursor]?.annulable, p.cursor, 'étape annulable');
  passerLEtapeCourante(get, set, remplacement?.length ? () => remplacement.forEach((st) => pushStep(set, st, p.purpose)) : undefined);
}

/** Les étapes `ids`, à jouer, tombent sans jet, dans le même état que `libere` : sorties de la séquence ouverte et du tableau d'une
 *  application en cours (`retires`), leur suite confiée à ce qui attend encore (`confierLaSuite`) ; l'étape courante se saute
 *  (`passerLEtapeCourante`). */
export function laisserTomberLesEtapes(get: Get, set: Set, ids: readonly string[], libere: PatchDeFlux = {}): void {
  const p = get().pendingCascade;
  if (!p) return;
  const courante = p.participants[p.cursor];
  const tombees = p.participants.filter((st) => st !== courante && ids.includes(st.id));
  if (tombees.length) {
    fenetrePour(p, p.purpose)?.retires.push(...tombees.map((st) => st.id));
    set({ ...libere, pendingCascade: { ...p, participants: p.participants.filter((st) => !tombees.includes(st)) } });
  }
  confierLaSuite(set, tombees.flatMap((st) => st.meta?.apresSuite ?? []));
  if (courante && ids.includes(courante.id)) passerLEtapeCourante(get, set, undefined, libere);
}

/** Les réglages du Test de groupe de l'étape courante (réglages `participants` et `voie`), chacun là où il s'offre (`fermetureDuReglage`) : la sélection de ceux qui le jettent, et pour chaque
 *  membre qui peut y participer, l'équipe que son clic pose — sans lui s'il en est, avec lui sinon, lui seul quand il ne
 *  peut que jeter seul —, refusée avec sa raison, et ce qu'il apporte au jet (`detail`) ; la voie retenue parmi celles du Test. `null` là où aucun ne s'offre.
 *  PUR. LDB 12 l.187-200 ; LDB 12 l.195 ; #6561 */
export function fenetreDesParticipants(s: Jeu & Partial<CatalogueDeLaPartie>): { participants?: SelectionNommee; voie?: ChoixNomme<IdDeVoie> } | null {
  const pc = s.pendingCascade;
  const etape = pc?.participants[pc.cursor];
  const candidats = candidatsDeLEtape(etape);
  if (!etape || !candidats) return null;
  const offert = (reglage: 'participants' | 'voie'): boolean =>
    !fermetureDuReglage(() => s, 'cascade', reglage, etape.id);
  const voie = etape.voies && etape.voie !== undefined && offert('voie') ? {
    voie: {
      geste: gesteDuReglage('cascade', 'voie'), libelle: libelleDuReglage('cascade', 'voie', catalogueDu(s)), choisie: etape.voie,
      options: Object.keys(etape.voies).map((cle) => ({ valeur: cle, libelle: libelleDuTeste(testeDeLaCle(cle), catalogueDu(s)) })),
    },
  } : null;
  if (!offert('participants')) return voie;
  const refus = (ids: readonly string[]): RaisonDuRefus | null => {
    const jet = composerLeJet(candidats, ids, (id) => porteurParId(s, id));
    return 'refus' in jet ? jet.refus : null;
  };
  const choisies = participantsDuJet(porteurDuJetDeGroupe(etape));
  const membres = [...new Set(candidats.flatMap((c) => [c.id, ...c.eligibles.map((a) => a.id)]))];
  const optionDe = (x: string): { valeur: string[]; refus: RaisonDuRefus | null } => {
    if (choisies.includes(x)) {
      const sans = choisies.filter((id) => id !== x);
      return { valeur: sans, refus: refus(sans) };
    }
    const avec = [...choisies, x];
    const refusAvec = refus(avec);
    return refusAvec === null || refus([x]) !== null ? { valeur: avec, refus: refusAvec } : { valeur: [x], refus: null };
  };
  const cat = catalogueDu(s);
  // La cible de `c` s'il jette seul, les DR de sa fiche comptés comme à son dé (`apportsDuPorteur`). CRB 024 l.58-63
  const cibleSeul = (c: CandidatDuTest): number => {
    const [seul] = c.lignes;
    const teste = c.teste ?? etape.teste;
    const dr = teste && !('puissance' in teste) ? apportsDuPorteur(s, { ...contexteDuJet(etape), ...cadreRange(etape), teste }, porteurParId(s, c.id) ?? null, cibleDe(seul)).dr : 0;
    return seuilDeReussite({ target: seul.target, drComptes: (seul.drComptes ?? 0) + dr }, undefined, cat);
  };
  // Ce que chacun apporte au jet : sa cible seul, le Soutien qu'il donnerait au jeteur retenu. LDB 12 l.189 ; CRB 024 l.144
  const jeteur = candidats.find((c) => c.id === choisies[0]);
  const apportDe = (x: string): string => {
    const seul = candidats.find((c) => c.id === x);
    const soutien = jeteur?.eligibles.some((a) => a.id === x) ? jeteur.lignes[1]?.support : undefined;
    return [
      ...(seul ? [t('jet.participant.cible', { cible: cibleSeul(seul) })] : []),
      ...(soutien ? [soutien.avantage ? t('jet.participant.avantage') : t('jet.participant.soutien', { bonus: avecSigne(soutien.bonus) })] : []),
    ].join(' · ');
  };
  return {
    ...voie,
    participants: {
      geste: gesteDuReglage('cascade', 'participants'), libelle: libelleDuReglage('cascade', 'participants', catalogueDu(s)), choisies,
      options: membres.map((x) => ({ ...optionDe(x), libelle: nomDeLAidant(s, x) ?? nomOuAbsence(porteurParId(s, x), 'heros', x), detail: apportDe(x) })),
    },
  };
}

/**
 * Pilote INTERACTIF : valide l'étape courante (conséquence + insertions), avance le curseur. À la
 * fin, ferme le pending et RENVOIE la cascade finalisée (pour la suite propre au `purpose` — reprise
 * de voyage, bilan… — gérée par le store). Renvoie `null` tant qu'on avance encore. L'étape courante
 * influençable doit être lancée (sinon no-op : la modale force d'abord le jet).
 */
export function advanceCascade(get: Get, set: Set): PendingCascade | null {
  return avancerDepuis(get, set, undefined);
}

/** La séquence au slot dont le curseur ouvre sur un tirage qu'aucun siège ne tient, posé d'office (`poserLeCurseur`), le
 *  franchit comme celle qui y arrive (`avanceUnPas`) ; allée au bout, son dénouement passe par la clôture de cascade. */
export function franchirLeTirageDOuverture(get: Get, set: Set): void {
  const p = get().pendingCascade;
  const cur = p?.participants[p.cursor];
  if (!cur || !(cur.result || cur.de?.result) || surfaceDeLEtapeA(get, cur, porteurDe(cur))) return;
  franchirLEtape(get, set);
}

/** Valide l'étape de couture (`CascadeStep.couture`) où se tient le curseur, puis celle qui la suit, tant qu'il s'y tient.
 *  MyEdO/game#7557 */
function franchirLesCoutures(get: Get, set: Set): void {
  const surUneCouture = () => {
    const p = get().pendingCascade;
    return !!p?.participants[p.cursor]?.couture && !gesteOuvert(get());
  };
  while (surUneCouture()) franchirLEtape(get, set);
}

/** Valide l'étape au curseur ; allée au bout, le dénouement de la séquence passe par la clôture de cascade. */
function franchirLEtape(get: Get, set: Set): void {
  const done = advanceCascade(get, set);
  if (done) clotureDeCascade(done);
}

/** `advanceCascade`, la première étape validée portant la suite de son geste (`passerLEtapeCourante`). */
function avancerDepuis(get: Get, set: Set, suiteDeLaCloture: SuiteDeLaCloture | undefined): PendingCascade | null {
  // BOUCLE, jamais récursion : une séquence enchaîne autant d'étapes résolues d'office que sa donnée
  // en déclare (cadence déférée, périls d'auteur, journée de voyage) — une récursion y épuise la pile
  // (`RangeError`) et laisse la cascade OUVERTE sur son curseur, sans dénouement.
  for (let suite = suiteDeLaCloture; ; suite = undefined) {
    const rendu = avanceUnPas(get, set, suite);
    if (rendu !== ENCORE) return rendu;
  }
}

/** Le dé nu ou de table de l'étape `st`, parmi `steps`, est-il tombé sans qu'aucune fenêtre le montre ? Le jet gardé de deux est déjà dit par
 *  l'étape qui l'a fait garder. MSRC 61 l.181 ; #6925 */
const deTombeSansTemoin = (get: Get, steps: readonly CascadeStep[], st: CascadeStep): boolean =>
  !!(st.de?.result ?? st.table?.result) && (deNuDOffice(get(), st) || !surfaceDeLEtapeA(get, st, porteurDe(st)))
  && !steps.some((x) => x.deuxJets?.etape.id === st.id);

/** Sentinelle « le socle a franchi l'étape lui-même, il reste du chemin » — distincte de `null` (on
 *  rend la main à la fenêtre) et d'une cascade finalisée. */
const ENCORE = Symbol('cascade.encore');

function avanceUnPas(get: Get, set: Set, suiteDeLaCloture: SuiteDeLaCloture | undefined): PendingCascade | null | typeof ENCORE {
  const p = get().pendingCascade;
  if (!p) return null;
  const cur = p.participants[p.cursor];
  if (cur && !stepReady(cur, get())) return null; // jet non lancé / choix non tranché → la modale force d'abord
  let steps = p.participants;
  let suspended = false;
  let parked = false;
  const duPilote = sequenceDuPiloteAContexteHorsCombat(get()); // lu À L'ENTRÉE : l'applier peut ouvrir un combat
  let fondu: PendingCascade = p; // la séquence ET les bornes des fragments collectés par l'applier
  // Le COMPTEUR d'identité (#1508) voyage avec le tableau : `commitStep` le rend augmenté de ce que
  // l'applier a poussé, et TOUTE écriture du slot le repose — sinon la prochaine poussée re-servirait
  // un id déjà porté.
  let seq = p.seq;
  // La conséquence d'une étape vit sur l'ÉTAPE (`outcome`, affichée dans la pile) et au journal, écrite une
  // fois : par le goulot (`commitStep` → `journaliser`), ou par l'applier qui le déclare (`dejaDites`).
  // PARITÉ DE TRACE (#1479) : un dé POSÉ D'OFFICE par le curseur (`poserLeCurseur`, aucun siège ne
  // tient l'étape) n'a été montré par AUCUNE fenêtre — il reçoit donc sa ligne de journal, comme celui
  // du pilote immédiat (`runCascadeImmediate`). Le fait se RE-DÉRIVE du prédicat qui a fait poser le dé
  // (`surfaceOf(porteurDe)`), jamais d'un champ d'étape : rien n'entre dans la sauvegarde.
  // Un DÉ NU (#1508) posé d'office se lit à la MÊME condition, mais pas à la même interaction : une
  // fois tiré il n'est plus `'de'` (son `result` est là), donc c'est le PORTEUR DE DÉ qui le dit.
  const dOffice = !!cur && (deTombeSansTemoin(get, steps, cur) || (stepInteraction(cur) === 'jet' && !surfaceDeLEtapeA(get, cur, porteurDe(cur))));
  const devancee = cur && !suiteDeLaCloture ? devancerDesDes(steps, p.cursor, seq) : null;
  if (devancee) {
    const posee = poserLeCurseur(get, { ...p, participants: devancee.steps, seq: devancee.seq });
    set({ pendingCascade: posee });
    return franchieDOffice(get, devancee.steps[p.cursor], posee.participants[p.cursor]) ? ENCORE : null;
  }
  if (cur) {
    // Une séquence que le pilote immédiat a parquée garde la surface de rangées DÉCLARÉE à son lancement.
    const r = commitStep(get, set, steps, p.cursor, { seq, purpose: p.purpose, liveMerge: true, unwitnessed: dOffice, rowSurface: p.piloteImmediat?.rowSurface, suiteDeLaCloture }); // liveMerge : préserve les appends d'une conséquence foldée
    steps = r.steps; suspended = r.suspended; parked = r.parked; seq = r.seq;
    if (r.bornes) fondu = { ...p, ...fusionnerLesBornes(p, r.bornes) };
  }
  const next = p.cursor + 1;
  // SUSPENDUE en plein vol (`lancerLeCombat`/`quitterLaScene` déclenché par l'applier de l'étape courante) :
  // le slot ne nous appartient plus — jamais de ressuscite ici.
  //  - séquence d'un pilote à contexte hors combat (`sequenceDuPiloteAContexteHorsCombat`) que l'applier a PARQUÉE :
  //    la règle de son pilote (`piloteImmediat`), dernière étape comprise — l'entrée de pile est mise à jour,
  //    puis la reprise partagée ; son dénouement se joue à sa reprise, par son pilote (`resumeSuspendedCascade`) ;
  //  - sinon, étapes RESTANTES (curseur avant la fin) : met à jour l'entrée de pile (étapes/curseur À JOUR),
  //    la séquence reprendra où elle en est (couture de reprise) ;
  //  - sinon, suspendue à la DERNIÈRE étape : plus rien à préserver — la séquence est FINIE. On la RETIRE de
  //    la pile et on rend la cascade FINALISÉE, pour que l'appelant joue son dénouement (`purpose`).
  //    Sans ça, la couture de reprise la ressusciterait EN BILAN par-dessus le contexte qui a pris le
  //    slot, et le dénouement ne serait jamais joué.
  if (suspended) {
    const selonSonPilote = duPilote && parked;
    if (next >= steps.length && !selonSonPilote) { reconcileSuspended(get, set, p, null); return { ...fondu, participants: steps, seq }; }
    reconcileSuspended(get, set, p, { ...fondu, participants: steps, seq, cursor: Math.min(next, steps.length) });
    if (selonSonPilote) reprendreLaPile(get, set);
    return null;
  }
  // Séquence parquée par le pilote IMMÉDIAT sur une décision : la décision validée, la suite revient à
  // CE pilote, avec le contexte de son lancement — l'appelant l'avait lancée sans fenêtre. Parquée
  // derrière ce qu'un applier a ouvert (séquence ou combat), elle revient par `resumeSuspendedCascade`.
  const reprise = next < steps.length ? p.piloteImmediat : undefined;
  if (next >= steps.length || reprise) {
    set(refermer('pendingCascade'));
    if (!reprise) return { ...fondu, participants: steps, seq };
    return piloterDepuisLeCurseur(get, set, { ...fondu, participants: steps, seq, cursor: next }, reprise);
  }
  const suite = poserLeCurseur(get, { ...fondu, participants: steps, seq, cursor: next });
  set({ pendingCascade: suite });
  // Tirage résolu D'OFFICE par le seam — aucun siège humain ne le tient (`tirageSansSiege` : cadence
  // déférée, héros conduit par l'IA, ennemi sans siège MJ, porteur introuvable), donc aucune fenêtre ne
  // le joue : la séquence le FRANCHIT au même geste, comme le « Suivant » du joueur l'aurait fait. Une
  // étape d'affichage que le seam annonce (`annoncerALArrivee`) change sans être résolue : elle attend ; ce qui reste à la
  // fenêtre (`resteALaFenetre`), aussi.
  if (franchieDOffice(get, steps[next], suite.participants[next]) || (revientDeSesDes(steps[next]) && !surfaceDeLEtapeA(get, steps[next], porteurDe(steps[next])))) return ENCORE;
  return null;
}

/**
 * LA REPRISE du pilote immédiat, depuis le `cursor` d'une séquence qu'il a parquée — UNE pour ses quatre
 * parcages : la décision validée (`avanceUnPas`), puis, clos, ce que l'applier d'une étape a ouvert
 * (séquence) et le combat (`resumeSuspendedCascade`), et le geste hors cascade refermé (`reprendreLePilote`). Jamais de
 * fenêtre : l'appelant l'avait lancée sans. Le pilote repart des bornes de la séquence ; ce qu'il
 * collecte, la séquence finalisée le porte au dénouement (`dispatchCascadeDone`) — c'est le porteur
 * qu'un pilote LANCÉ n'a pas, en combat comme hors combat. `null` : reparquée, ou interrompue (`piloteInterrompu`).
 */
function piloterDepuisLeCurseur(get: Get, set: Set, p: PendingCascade, reprise: ReprisePilote): PendingCascade | null {
  const ctx = reprise.sansContexte ? undefined : { title: p.title, purpose: p.purpose, rowSurface: reprise.rowSurface, arret: reprise.arret };
  const r = piloteImmediat(get, set, p.participants, ctx, p.cursor, p.seq, fusionnerLesBornes({}, p));
  if (!r) return null;
  if (!r.clos) { assertBornesPortees(r.collectees); return null; }
  return { ...p, ...fusionnerLesBornes(p, r.collectees), participants: r.steps, seq: r.seq, cursor: r.steps.length };
}

/** « Tout résoudre » roule-t-il au siège qui décide (`decidingSeat`) ? La rangée qu'aucun humain ne tient
 *  (`tenuParUnHumain`), à tout siège ; une rangée tenue, au seul siège qui l'influence (`influencesLocally`). #1273 #5287 */
export function resoutLaRangeeIci(s: Jeu, id: string): boolean {
  return !tenuParUnHumain(s, id) || influencesLocally(s, id);
}

/** La validation de l'étape courante est-elle retenue par d'autres sièges (`influencesDeBande.ts`) ? #1055 */
type RetenueDeLEtape = (get: Get, set: Set) => boolean;

/** « Tout lancer » : RÉSOUT d'office les étapes restantes (RNG, sans influence ; d'une bande, les rangées du siège qui
 *  décide, `resoutLaRangeeIci`, la bande dont une rangée attend, ou que `retenue` garde, arrêtant la résolution) — on ne peut pas
 *  « dé-dormir », les conséquences subies s'appliquent quand même — puis place le curseur EN FIN
 *  (`cursor === participants.length`) = état BILAN. La modale RESTE ouverte pour montrer TOUTES les
 *  conséquences ; c'est `finalizeCascade` (« Terminer ») qui ferme et enchaîne la suite — on rend alors
 *  `null`. Une étape qui SUSPEND la séquence en plein vol (`lancerLeCombat`/`quitterLaScene` depuis son
 *  applier) arrête la boucle, en deux cas (même distinction qu'`advanceCascade`) :
 *  - séquence d'un pilote à contexte hors combat (`sequenceDuPiloteAContexteHorsCombat`) que l'applier a PARQUÉE :
 *    la règle de son pilote, dernière étape comprise — l'entrée de pile est mise à jour, la reprise partagée
 *    est jouée, et son dénouement vient à sa reprise, par son pilote ; on rend `null` ;
 *  - sinon, à la DERNIÈRE étape, aucun BILAN n'est montrable (le slot appartient au nouveau contexte) et il
 *    ne reste AUCUNE étape à préserver : on retire l'entrée de la pile et on rend la cascade FINALISÉE pour
 *    que l'appelant joue son dénouement ; avant elle, l'entrée de pile est mise à jour et on rend `null`. */
export function resolveRemainingCascade(get: Get, set: Set, retenue?: RetenueDeLEtape): PendingCascade | null {
  const p = get().pendingCascade;
  if (!p) return null;
  const duPilote = sequenceDuPiloteAContexteHorsCombat(get()); // lu À L'ENTRÉE : un applier peut ouvrir un combat
  let steps = p.participants;
  let seq = p.seq;
  let fondu: PendingCascade = p; // les bornes des fragments collectés par les appliers
  for (let i = p.cursor; i < steps.length; i++) {
    const st = steps[i];
    // Le jet du coup se règle avant d'être lancé (sa réaction, son arme) : il attend son tour de main. L'incantation se lance et se
    // clôt à sa fenêtre.
    if (st.meta?.incantation || (i > p.cursor && (st.meta?.defense || st.meta?.coup))) {
      set({ pendingCascade: curseurPose(get, { ...fondu, participants: steps, seq }, i) });
      return null;
    }
    const interaction = stepInteraction(st);
    if (interaction === 'jet' || interaction === 'table' || interaction === 'de') {
      const porteur = porteurDe(st);
      if (surfaceDeLEtapeA(get, st, porteur) && !resoutLaRangeeIci(get(), porteur)) {
        set({ pendingCascade: curseurPose(get, { ...fondu, participants: steps, seq }, i) });
        return null;
      }
    }
    if (st.target != null && !st.result) {
      const result = etapeJetee(st);
      steps = steps.map((x, k) => (k === i ? { ...x, result } : x));
    }
    // SÉQUENTIELS, jamais exclusifs : une étape porte une table ET un choix (la sévérité d'un Critique
    // se tire DANS la fenêtre de Déviation) — `stepInteraction` est une chaîne de PRIORITÉ, donc la
    // même étape se présente en `'table'` puis, une fois le dé tombé, en `'choix'`. Un `else if` la
    // laisserait avec son choix non tranché.
    if (stepInteraction(steps[i]) === 'table') {
      // TIRAGE SUR TABLE sans influence (« Tout lancer ») : mêmes résolveur ET composition de
      // déclaration que la modale (`liveTableDecl` — modificateur vivant au moment du jet).
      const table = liveTableDecl(get(), steps[i]);
      const rolled = tirageDeTable(table, get);
      steps = steps.map((x, k) => (k === i ? tableStepResolved(x, table, rolled, get) : x));
    }
    // DÉ NU sans influence (#1508) : même résolveur ET même composition de déclaration que la modale.
    if (stepInteraction(steps[i]) === 'de') {
      const de = steps[i].de!;
      steps = steps.map((x, k) => (k === i ? deStepResolved(x, de, deNuJete(de)) : x));
    }
    if (stepInteraction(steps[i]) === 'batch') {
      const attendues = steps[i].participants!;
      const jetees = rollBatchParticipants(steps[i], false, (id) => resoutLaRangeeIci(get(), id));
      if (jetees.some((r, k) => r !== attendues[k])) steps = steps.map((x, k) => (k === i ? { ...x, participants: jetees } : x));
    }
    if (!stepReady(steps[i], get())) {
      // « Tout résoudre » ne TRANCHE pas un CHOIX du joueur (dévier/subir, piéger…) et ne joue pas une
      // jet que son geste seul joue (#1765) : on s'arrête dessus, sans rien écrire quand rien n'a changé.
      if (steps !== p.participants || i !== p.cursor) set({ pendingCascade: { ...fondu, participants: steps, seq, cursor: i } });
      return null;
    }
    const devancee = devancerDesDes(steps, i, seq);
    if (devancee) {
      steps = devancee.steps;
      seq = devancee.seq;
      i--;
      continue;
    }
    // Le slot EN PHASE avec ce pilote, curseur sur l'étape validée : une suite ou une étape que l'applier confie à la
    // séquence se lit au même curseur que sous la fenêtre (`avanceUnPas`).
    const enCours: PendingCascade = { ...fondu, participants: steps, seq, cursor: i };
    set({ pendingCascade: enCours });
    if (retenue?.(get, set)) return null;
    const r = commitStep(get, set, steps, i, { seq, purpose: p.purpose, liveMerge: true, rowSurface: p.piloteImmediat?.rowSurface });
    steps = r.steps;
    seq = r.seq;
    if (r.bornes) fondu = { ...fondu, ...fusionnerLesBornes(fondu, r.bornes) };
    // SUSPENDUE en plein vol (l'applier a déclenché `lancerLeCombat`/`quitterLaScene`) : le slot ne nous
    // appartient plus — jamais de ressuscite/écrase du slot actif.
    if (r.suspended) {
      const selonSonPilote = duPilote && r.parked;
      if (i + 1 >= steps.length && !selonSonPilote) { reconcileSuspended(get, set, enCours, null); return { ...fondu, participants: steps, seq }; }
      reconcileSuspended(get, set, enCours, { ...fondu, participants: steps, seq, cursor: Math.min(i + 1, steps.length) });
      if (selonSonPilote) reprendreLaPile(get, set);
      return null;
    }
  }
  set({ pendingCascade: { ...fondu, participants: steps, seq, cursor: steps.length } });
  return null;
}

/** Les bandes de la fin de combat ouverte (`combatEndBoundary`) dont le siège qui décide a encore des rangées à jeter. */
export const bandesDeLaFinAJeter = (s: Jeu): CascadeStep[] => (s.pendingCascade?.combatEndBoundary ? s.pendingCascade.participants : [])
  .filter((st) => !st.committed && st.participants?.some((r) => !r.result && refusSansJet(r) == null && resoutLaRangeeIci(s, r.id)));

/** « Tout résoudre », la rangée omise de `jetLancer('cascade')` (`RollFlowSpec.multi.sansRangee`) : les étapes restantes
 *  (`resolveRemainingCascade`), puis le dénouement de la séquence qu'elles finalisent (`clotureDeCascade`). */
export function toutResoudre(get: Get, set: Set, retenue?: RetenueDeLEtape): void {
  const bandes = cadenceEssentielle() ? bandesDeLaFinAJeter(get()) : [];
  if (bandes.length) {
    const p = get().pendingCascade!;
    set({ pendingCascade: { ...p, participants: p.participants.map((st) => (bandes.includes(st) ? { ...st, participants: rollBatchParticipants(st, false, (id) => resoutLaRangeeIci(get(), id)) } : st)) } });
    return;
  }
  const done = resolveRemainingCascade(get, set, retenue);
  if (done) clotureDeCascade(done);
}

/** « Terminer » du BILAN (curseur en fin) : ferme la cascade et RENVOIE la cascade finalisée (suite
 *  propre au `purpose` — reprise de voyage… — gérée par le store). */
export function finalizeCascade(get: Get, set: Set): PendingCascade | null {
  const p = get().pendingCascade;
  if (!p) return null;
  set(refermer('pendingCascade'));
  return p;
}

/**
 * Pilote IMMÉDIAT (sans modale) : lance chaque étape (RNG) et applique sa conséquence dans l'ordre,
 * insertions comprises. Pour les repos de plusieurs jours, la reprise automatique et la triche de
 * recette. Renvoie les étapes RÉSOLUES (pour un éventuel bilan en lecture seule), ou `undefined` quand
 * le pilote est INTERROMPU — combat ouvert en plein vol, séquence ouverte ou étendue par un applier,
 * geste hors cascade (document, désignation) ouvert par une étape, choix sans défaut authoré, slot de cascade que CE pilote a écrit (un slot déjà vivant à l'entrée n'en est
 * pas un), groupe anéanti : sa sortie est `piloteInterrompu`, qui constate la
 * non-viabilité du groupe AVANT tout dénouement. `undefined` : l'appelant n'enchaîne rien ; le dénouement
 * de la séquence parquée passe par la clôture de cascade (`dispatchCascadeDone`). Allé au bout, il rend au registre
 * les PNJ hébergés que plus rien ne porte (`libererLesPnjsHeberges`). #5350
 *
 * `ctx` (optionnel) : titre/`purpose` du fragment — nécessaire pour un appelant qui résout un tableau DE
 * PLUSIEURS étapes dont un applier peut ouvrir un combat (`lancerLeCombat`) ou une séquence (Test, choix,
 * révélation) : lancé hors combat, si l'applier d'une étape ouvre ou étend une séquence qui lui survit (`commitStep`,
 * `aOuvertOuEtendu`) ou un combat, la séquence ENTIÈRE est parquée (`suspendedCascades`) au rang où le slot l'aurait
 * mise (`rangDeParcage`), curseur derrière cette étape, marquée `piloteImmediat` — jamais perdue ni résolue
 * par-dessus la séquence ouverte ou étendue ; hors combat, la reprise partagée (`reprendreLaPile`) rend ensuite le
 * slot à la tête de pile s'il est libre. À la clôture de cette séquence, CE pilote reprend depuis le curseur
 * (`resumeSuspendedCascade`) et le dénouement de la séquence (`dispatchCascadeDone`) joue la clôture de
 * l'appelant. `finSurArret` seul, sans `ctx`, la fait parquer de même devant une séquence ouverte ou étendue. Sans
 * l'un ni l'autre, rien n'est parqué : une ouverture ou un append n'arrête pas la boucle. Sans `ctx`, un combat ouvert
 * l'arrête. Lancé en combat, ni l'un ni l'autre ne l'arrête. Un geste hors cascade qu'une étape ouvre l'arrête,
 * avec ou sans `ctx`, en combat comme hors combat : la séquence se confie à sa fermeture, qui la rend à CE pilote
 * (`reprendreLePilote`).
 *
 * CHOIX sans `defaultChoice` authoré : jamais tranché en silence (`options[0]`) — la cascade s'arrête
 * PENDANTE, surfacée via `pendingCascade` (patron `resolveRemainingCascade`, #351), marquée
 * `piloteImmediat` du contexte de lancement (`ReprisePilote`) : la décision validée, la suite reprend par CE
 * pilote (`avanceUnPas`) avec CE contexte, `rowSurface` comprise.
 *
 * `ctx.rowSurface` : l'appelant DÉCLARE que les rangées de ses BANDES se montrent ailleurs qu'au
 * journal (procès-verbal structuré de traversée) — le socle n'en trace alors pas les dés (#1291) et écrit
 * chaque bande au compte rendu du trajet à son commit (`noterAuProcesVerbal`). Les étapes MONO du même
 * tableau gardent leur ligne au journal, et aux lignes du jour de mer : elles n'ont pas de rangée au PV.
 *
 * `ctx.arret` : l'étape où le pilote rend la main, parquée au curseur (`curseurPose`) avant tout jet ou défaut —
 * `'vraisChoix'` (`attendUnVraiChoix`, #3534), `'tenues'` : la surface de CETTE étape n'est pas `'I'`
 * (`surfaceDesJets.surfaceDesEtapes`, #5042), la loi qui a jugé l'ouverture, rejouée à chaque étape de la séquence ;
 * `'horsOrdres'` : la même loi, sur les seules étapes qu'aucun ordre ne commande (`meta.horsOrdres`). Un jet de fond perdu l'arrête aussi, tombé (`perteDeFond`).
 */
export function runCascadeImmediate(
  get: Get, set: Set, steps: CascadeStep[], ctx?: ContexteDuPilote, finSurArret?: BuiltCascadeStep,
): CascadeStep[] | undefined {
  const r = piloteImmediat(get, set, steps, ctx, 0, steps.length, {}, finSurArret); // un tableau à LUI : son compteur part de sa longueur
  if (!r) return undefined;
  assertBornesPortees(r.collectees);
  if (!r.clos) return undefined;
  libererLesPnjsHeberges(get, set);
  return r.steps;
}

type ContexteDuPilote = { title: PlayerText; purpose: PendingCascade['purpose']; rowSurface?: RowSurface; arret?: ReprisePilote['arret'] };

/** Le contexte de lancement que la séquence parquée emporte (`ReprisePilote`). */
function repriseDe(ctx: ContexteDuPilote | undefined): ReprisePilote {
  if (!ctx) return { sansContexte: true };
  return { ...(ctx.rowSurface ? { rowSurface: ctx.rowSurface } : {}), ...(ctx.arret ? { arret: ctx.arret } : {}) };
}

/**
 * L'étape attend-elle un VRAI CHOIX d'un siège humain (#3534) ? Le jet qu'un siège lance (puis sa Chance, son
 * Pacte, sa Résilience), la rangée d'une bande qu'un siège tient, le tirage qu'un siège peut fixer (`canFixDie`)
 * ou qu'un siège distant tient, le choix, la quantité et l'objet à engager (`aEngager`) que son porteur tranche
 * (`surfaceDuChoix`). Une étape d'affichage, un tirage que le siège local tient sans le fixer n'en sont pas : ils
 * s'appliquent et vont au journal. Jugé au porteur (`porteurDe`), comme toute surface.
 */
export function attendUnVraiChoix(get: Get, st: CascadeStep): boolean {
  const p = porteurDe(st);
  const tirage = (tire: boolean) => !tire && surfaceDeLEtapeA(get, st, p) && (canFixDie(get(), p) || !influencesLocally(get(), p));
  switch (stepInteraction(st)) {
    case 'jet': return !stepReady(st, get()) && surfaceDeLEtapeA(get, st, p);
    case 'batch': return st.participants!.some((r) => r.interactive !== false && !r.result);
    case 'table': return tirage(!!st.table!.result);
    case 'de': return tirage(!!st.de!.result);
    case 'choix': case 'quantite': return surfaceDuChoix(get, p);
    case 'affichage': return !!st.aEngager && surfaceDuChoix(get, p);
  }
}

/** En cadence « L'essentiel », la séquence `p` que joue le pilote s'ouvre-t-elle sur le jet de fond qui vient de tomber à son curseur
 *  (`ReglageDuTour.fondSelonLaCadence`) : perdu, d'un porteur qu'un joueur tient, et rattrapable (`perteRattrapable`) ? MyEdO/game#7875 */
function perteDeFond(get: Get, p: PendingCascade): boolean {
  const s = get(), step = p.participants[p.cursor];
  return !!s.reglageDuTour?.fondSelonLaCadence && cadenceEssentielle() && (!!step.result || !!step.participants)
    && porteursDeLEtape(step).some((id) => tenuParUnHumain(s, id)) && perteRattrapable({ ...s, pendingCascade: p }, step);
}

/** Le pilote rend-il la main à l'étape `st`, sous son `arret` ? */
function arreteLePilote(get: Get, st: CascadeStep, arret: NonNullable<ReprisePilote['arret']>): boolean {
  if (arret === 'vraisChoix' || (arret === 'ordres' && !traverseeCommandee(get()))) return attendUnVraiChoix(get, st);
  return (arret === 'tenues' || st.meta?.horsOrdres === true) && surfaceDesEtapes(get, [st]) !== 'I';
}

/**
 * LA JOURNÉE DE ROUTE (#3534) — terre, fleuve et mer : ses étapes se jouent d'un trait par le pilote immédiat,
 * qui ne s'arrête qu'aux vrais choix (`attendUnVraiChoix`) ; `commandable` : selon les ordres du trajet, qui changent en
 * cours de journée (arrêt `'ordres'`, `travelFlow.suivreLesOrdres`). Le
 * jour allé au bout, son dénouement est la clôture de la cascade (`clotureDeCascade`), la même que celle d'une
 * journée reprise après un arrêt.
 */
export function jouerLaJournee(get: Get, set: Set, steps: CascadeStep[], ctx: ContexteDuPilote, commandable: boolean): void {
  const c: ContexteDuPilote = { ...ctx, arret: commandable ? 'ordres' : 'vraisChoix' };
  const r = piloteImmediat(get, set, steps, c, 0, steps.length, {});
  if (!r?.clos) return;
  clotureDeCascade({ title: ctx.title, purpose: ctx.purpose, ...r.collectees, participants: r.steps, seq: r.seq, cursor: r.steps.length, piloteImmediat: repriseDe(c) });
}

/** Le pilote immédiat ALLÉ AU BOUT de son tableau : ses étapes, son compteur, les bornes que SES appliers
 *  ont collectées, et `clos` — faux quand il a été interrompu (`piloteInterrompu`). */
interface PiloteFini { steps: CascadeStep[]; seq: number; collectees: BornesDuFragment; clos: boolean }

/** Le pilote immédiat, à partir de l'étape `depuis` — `0` à son lancement, l'étape qui suit la décision
 *  ou le combat à sa reprise (`avanceUnPas`, séquence `piloteImmediat`). `bornesInitiales` : celles de
 *  la séquence qu'il prolonge, portées par toute séquence qu'il parque. `undefined` : il l'a parquée,
 *  ou le groupe est anéanti en vol. */
function piloteImmediat(
  get: Get, set: Set, steps: CascadeStep[], ctx: ContexteDuPilote | undefined, depuis: number, seqInitial: number,
  bornesInitiales: BornesDuFragment, finSurArret?: BuiltCascadeStep,
): PiloteFini | undefined {
  let cur = steps;
  let seq = seqInitial;
  let collectees: BornesDuFragment = {}; // celles des fragments collectés par les appliers
  const purpose = ctx?.purpose ?? 'test';
  const parquee = (cursor: number, title: PlayerText): SequenceDuPilote => ({
    title, purpose, ...fusionnerLesBornes(bornesInitiales, collectees),
    participants: finSurArret ? [...cur, finSurArret] : cur,
    seq: seq + (finSurArret ? 1 : 0), cursor, piloteImmediat: repriseDe(ctx),
  });
  // PARQUER, c'est OUVRIR le slot : la cascade qui le tient se suspend, comme à `startCascade` (#3892).
  const parquer = (casc: PendingCascade): void => { suspendActiveCascade(get, set); set({ pendingCascade: casc }); };
  // La séquence insérée dans la pile au `rang` que `commitStep` a lu.
  const parquerAuRang = (rang: number, casc: PendingCascade): void => {
    const pile = get().suspendedCascades;
    set({ suspendedCascades: [...pile.slice(0, rang), casc, ...pile.slice(rang)] });
  };
  const slotALEntree = get().pendingCascade; // un slot DÉJÀ vivant n'est pas une interruption de CE pilote
  const combatALEntree = get().battle; // un combat DÉJÀ ouvert n'est pas une interruption de CE pilote
  const gesteALEntree = gesteOuvert(get()); // un geste hors cascade DÉJÀ ouvert non plus
  const aneantiALEntree = get().partyWiped; // un groupe DÉJÀ anéanti non plus : la levée d'une recrue de secours va au bout

  for (let i = depuis; i < cur.length; i++) {
    const st = cur[i];
    if (ctx?.arret && arreteLePilote(get, st, ctx.arret)) {
      parquer(curseurPose(get, parquee(i, ctx.title), i));
      return undefined;
    }
    // Jet POSÉ PAR CE PILOTE : aucune fenêtre ne s'ouvrira dessus — le goulot (`commitStep`) en dérive
    // sa ligne de dé. Une étape qui ARRIVE déjà résolue (jet montré ailleurs) n'en reçoit pas, sauf une bande : ses rangées
    // nées roulées (`surfaceRow`) n'ont que la fenêtre de leur bande, et un dé posé d'office n'en a eu aucune.
    let unwitnessed = !!st.participants || revientDeSesDes(st) || deTombeSansTemoin(get, cur, st);
    if (st.target != null && !st.result) {
      const result = etapeJetee(st);
      cur = cur.map((x, k) => (k === i ? { ...x, result } : x));
      unwitnessed = true;
    }
    // SÉQUENTIELS, jamais exclusifs (même raison qu'à `resolveRemainingCascade`) : table PUIS choix
    // sur la MÊME étape, sinon la table résolue partirait au commit avec son choix non tranché.
    if (stepInteraction(cur[i]) === 'table') {
      const table = liveTableDecl(get(), cur[i]); // même composition de déclaration que la modale
      const rolled = tirageDeTable(table, get);
      cur = cur.map((x, k) => (k === i ? tableStepResolved(x, table, rolled, get) : x));
      unwitnessed = true;
    }
    // DÉ NU posé PAR CE PILOTE (#1508) : aucune fenêtre ne s'ouvrira dessus — comme pour un jet, le
    // goulot (`commitStep`) en dérive sa ligne de dé.
    if (stepInteraction(cur[i]) === 'de') {
      const de = cur[i].de!;
      cur = cur.map((x, k) => (k === i ? deStepResolved(x, de, deNuJete(de)) : x));
      unwitnessed = true;
    }
    if (stepInteraction(cur[i]) === 'batch') {
      cur = cur.map((x, k) => (k === i ? { ...x, participants: rollBatchParticipants(cur[i], true) } : x)); // résolue d'office → étampe de trace (#1281)
    }
    if (!st.result && ctx && perteDeFond(get, parquee(i, ctx.title))) {
      parquer(parquee(i, ctx.title));
      return undefined;
    }
    const choix = cur[i];
    if (stepInteraction(choix) === 'choix' && choix.chosen == null && choix.defaultChoice != null) {
      cur = cur.map((x, k) => (k === i ? { ...x, chosen: choix.defaultChoice! } : x));
    }
    // Prédicat UNIQUE de `resolveRemainingCascade` : un choix sans défaut AUTEURISÉ, un jet que son geste seul joue
    // (attaque, incantation, #1765). On ne tranche PAS en silence — la cascade s'arrête PENDANTE, surfacée
    // (`pendingCascade`) pour que l'appelant/la modale la reprenne (devtools `advanceRiverDay`/
    // `skipToArrival`, cadence commandée, tout futur appelant immédiat) ; une telle étape qu'aucun humain
    // ne tient s'y joue ensuite d'office (`jouerLeJetDOffice`, #3892). Affichage / quantité : rien
    // à résoudre avant la conséquence (`quantityStep` naît avec son nombre d'ouverture). Une incantation au jet tombé, que
    // son Contre-sort a devancée, se clôt aussi par son geste.
    if (!stepReady(cur[i], get()) || (cur[i].meta?.incantation && !cur[i].committed)) {
      parquer(parquee(i, ctx?.title ?? choix.label ?? t('fenetre.choix')));
      jouerLeJetDOffice(get, cur[i]);
      return undefined;
    }
    const devancee = devancerDesDes(cur, i, seq);
    if (devancee) {
      cur = devancee.steps;
      seq = devancee.seq;
      i--;
      continue;
    }
    const r = commitStep(get, set, cur, i, { seq, purpose, unwitnessed, rowSurface: ctx?.rowSurface });
    cur = r.steps;
    seq = r.seq;
    if (r.bornes) collectees = fusionnerLesBornes(collectees, r.bornes);
    // Un combat s'est ouvert PENDANT cette résolution immédiate (l'applier a appelé `lancerLeCombat` —
    // no-op de suspension ici puisque CE tableau n'était PAS dans le slot actif) : le reste du tableau
    // ne se résout pas pendant que le combat tourne. Avec un contexte, la séquence ENTIÈRE est parquée
    // (`suspendedCascades`) au rang où le slot l'aurait mise (`rangDeParcage`), sous ce que l'applier a
    // ouvert avant le combat — étapes déjà jouées comprises — et sa
    // reprise revient à CE pilote, dernière étape comprise : la clôture de l'appelant se joue alors au
    // dénouement de la séquence.
    if (!combatALEntree && get().battle) {
      if (ctx) parquerAuRang(r.rangDeParcage, parquee(i + 1, ctx.title));
      return undefined;
    }
    if (!aneantiALEntree && get().partyWiped) return undefined; // l'applier a constaté l'anéantissement : plus personne à qui appliquer la suite
    // Un geste hors cascade (document, désignation) que l'étape a ouvert tient la main : la séquence, curseur derrière
    // cette étape, se confie à sa fermeture, qui la rend à CE pilote (`reprendreLePilote`). Sans contexte, la reprise ne
    // lit pas le titre (`piloterDepuisLeCurseur`). #6173
    if (!gesteALEntree && gesteOuvert(get())) {
      confierAuGeste(set, [{ verbe: 'reprendreLePilote', sequence: parquee(i + 1, ctx?.title ?? t('fenetre.consequences')) }]);
      return undefined;
    }
    // La séquence ouverte ou étendue par l'applier passe avant la suite du pilote. La reprise partagée
    // lui rend le slot s'il est libre ; à sa clôture, le pilote reprend au curseur qu'il a parqué.
    if ((ctx || finSurArret) && !combatALEntree && r.aOuvertOuEtendu) {
      parquerAuRang(r.rangDeParcage, parquee(i + 1, ctx?.title ?? t('fenetre.consequences')));
      conduireLaSequenceSansSiege(get, set);
      reprendreLaPile(get, set);
      return undefined;
    }
  }
  return { steps: cur, seq, collectees, clos: !piloteInterrompu(get, set, slotALEntree, aneantiALEntree) };
}

/**
 * L'ÉTAPE D'ATTAQUE OU D'INCANTATION QU'AUCUN HUMAIN NE TIENT, parquée dans le slot (#3892) : elle se joue par les MÊMES verbes qu'un
 * humain sur sa fenêtre (`combatAuto.jouerLeJetDeLEtape`), sur ce slot — `sieges.tenuParUnHumain` : « leur étape se
 * résout d'office et se montre au bilan », les réglages que la décision de l'IA a posés d'abord (#5042). Une paire par manche, tant
 * qu'elle fait bouger la séquence et que le curseur reste sur une telle étape de cet id, non validée ; rien ne bouge : l'étape
 * reste parquée. Borne : `SEQUENCE_HARD_MAX_ROUNDS` manches.
 */
function jouerLeJetDOffice(get: Get, st: CascadeStep): void {
  jouerTantQueCaBouge(() => {
    const avant = get().pendingCascade;
    const courante = avant?.participants[avant.cursor];
    if (courante?.id !== st.id || courante.committed || !(courante.meta?.coup || courante.meta?.incantation) || porteursDeLEtape(courante).some((id) => tenuParUnHumain(get(), id))) return false;
    jouerLeJetDeLEtape(get, st.id);
    return get().pendingCascade !== avant;
  });
}

/** Joue `geste` au nom de l'IA qui conduit `acteurId` (#5042), en combat comme hors combat : au siège qui le tient
 *  (`siegeDe`), sous le PILOTE IA. Le geste ne tient que les verbes du joueur (`ActionsDuNoyau`). Rend le premier refus dit au pilote, sinon `null`. */
export function jouerPourLIA(get: Get, acteurId: string, geste: (actions: ActionsDuNoyau) => void): RaisonDuRefus | null {
  let refus: RaisonDuRefus | null = null;
  withActingSeat(siegeDe(get(), acteurId), () => geste(get()), { get, refuser: (raison) => { refus ??= raison; }, pilote: acteurId });
  return refus;
}

/**
 * L'ÉTAPE RÉSOLUE QU'AUCUN SIÈGE NE TIENT, à la fin de chaque appel de la partie (`Partie`) : le curseur l'a tirée ou
 * tranchée d'office (`poserLeCurseur`) à l'ouverture de sa séquence, et sa validation, celle de la fenêtre, la franchit
 * hors combat jusqu'à l'étape qu'un siège tient (`surfaceDesEtapes`), les étapes de couture avec elle
 * (`franchirLesCoutures`). Une révélation garde la loi de `pushReveal` ; rien sous un geste hors cascade ouvert, dont la
 * fermeture finit un autre appel. #7452 ; MyEdO/game#5215 ; #4987
 */
export function franchirLesEtapesSansSiege(get: Get, set: Set): void {
  jouerTantQueCaBouge(() => {
    if (gesteOuvert(get())) return false;
    franchirLesCoutures(get, set);
    const avant = get();
    const pc = !avant.battle && modaleActive(avant)?.key === 'cascade' ? avant.pendingCascade : null;
    const st = pc?.participants[pc.cursor];
    if (!st || st.reveal || (st.chosen ?? st.table?.result ?? st.de?.result ?? st.result) == null) return false;
    if (!stepReady(st, avant) || surfaceDesEtapes(get, [st]) !== 'I') return false;
    avant.jetValider('cascade');
    return get().pendingCascade !== pc;
  });
}

/** Rejoue `manche` tant qu'elle le demande, au plus `SEQUENCE_HARD_MAX_ROUNDS` fois : la boucle du jeu d'office. */
function jouerTantQueCaBouge(manche: () => boolean): void {
  for (let i = 0; i < SEQUENCE_HARD_MAX_ROUNDS && manche(); i++);
}

/**
 * INVARIANT DU PILOTE IMMÉDIAT ALLÉ AU BOUT (#1508) : il n'écrit aucun slot — une BORNE qu'un fragment
 * collecté lui a confiée (`startCascade` sous fenêtre : fin de Round, fin de combat, halte de voyage,
 * nuits de repos) n'a donc personne pour la dénouer. Elle se DIT, nommément, au lieu de se perdre.
 * MÊME POLITIQUE que `assertDejaDitesPorteSesLignes` : DEV throw, PROD journalise et poursuit.
 */
function assertBornesPortees(bornes: BornesDuFragment): void {
  const perdues = (Object.keys(bornes) as (keyof BornesDuFragment)[]).filter((k) => !!bornes[k]);
  if (!perdues.length) return;
  defautInterne(`[cascade] pilote immédiat allé au bout avec des bornes collectées (${perdues.join(', ')}) — `
    + 'aucun slot ne les porte, leur dénouement serait perdu (ouvrir ce fragment hors application, ou '
    + 'arrêter le pilote sur une étape qui écrit le slot).');
}

/** L'issue d'un applier dont l'`absent` a disparu depuis l'étape `step` : sa conséquence est perdue, et se dit. */
export const consequencePerdue = (step: Pick<CascadeStep, 'label'>, absent: 'cible' | 'navire'): { applique: EntreeDuJournal[] } =>
  ({ applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, absent)] });
