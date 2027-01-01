/**
 * L'INTRIGUE JOUÉE EN PARTIE (Effet `intriguer`, plan `docs/plans/2026-12-23-intrigue.md`) : l'acte d'une intrigue ouverte
 * (`Objective.intrigue`), ses Tests, ses contrecoups, la réponse de la cible, ses complications et ses rivaux, tous à la
 * porte des jets. SEUL écrivain de l'état d'une intrigue ; ses lectures sont au moteur (`engine/intrigues.ts`).
 * HEPG 51 ; HEPG 52 ; SWC 07 l.165-189 ; MyEdO/game#7489
 */
import type { Effect, Flow } from '../data/schemas/defs-scenes/effets';
import type { EffetsDIntrigue, EtatDIntrigue } from '../data/schemas/grammaire/intrigue';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { dataLabel } from '../data/schemas/dataLabel';
import { catalogueDu } from '../engine/catalogueDu';
import { formatImperial, minutesParSemaine } from '../engine/clock';
import { evalCondition } from '../engine/conditionsDuFlux';
import {
  appliquerLesEffets, issueDIntrigue, lignesDeLaTactique, nomDuLevier, ouverteALaTactique, refusDeLActe, reponseFavorable, rivauxEchus,
  type ActeDIntrigue, type ContexteDIntrigue, type LigneDIntrigue, type MethodeDIntrigue, type RefusDActe,
} from '../engine/intrigues';
import { entreeDeNarration, entreeDeRefus, type EntreeDuJournal } from '../engine/journal';
import { type RaisonDuRefus } from '../engine/raisonsDuRefus';
import { nomDe } from '../engine/nom';
import { cleDuTeste, peutTenter, refusPersonneNePeutTenter, type TestDesigne, type VoieDuTest } from '../engine/skills';
import { deDeLaTableTiree, findTableEntry } from '../engine/tables';
import { estJete } from '../engine/tests';
import type { Combatant } from '../engine/types';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { PlayerText } from '../i18n/playerText';
import { t } from '../i18n';
import { avecSigne } from '../lib/avecSigne';
import { garanti } from '../lib/garanti';
import { memoParIdentite } from '../lib/memoParIdentite';
import { conditionCtxDe } from './bourseFlow';
import { ancreDeLaCascade } from './sequenceOuverte';
import { issueEntiere, issueOpposee } from './jetDeLEtape';
import { type CascadeApplier } from './cascade';
import { type TableStepDef } from './tableDEtape';
import { cloturer, comptePorteursDeSuite } from './effets/suites';
import { contexteDuPorteur, titrePublic } from './effets/objectifs';
import { jouerFlowEntier, MAIN_RENDUE } from './effets/marche';
import { revealPurpose } from './effets/journal';
import { runFlow } from './effets/effets';
import { compagnieDeLaPlace, compagnieDeLObjectif, membreParId, membresDebout, placeDuHeros } from './compagnies';
import { memeCleDObjectif, type Objective } from './etatDeBataille';
import { type Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { objetDuNarratif, presetDuNarratif } from './monde/resolveursDuNarratif';
import { pnjAuPreset } from './monde/sceneNpc';
import { ouvrirLesNaissancesPuis } from './naissances';
import type { PendingCascade } from './pendings/cascade';
import type { CascadeStepMeta } from './pendings/metaDEtape';
import type { Cloture } from './pendings/cloture';
import { jouerLaRangee } from './rangeesDeTable';
import { choiceStep, idDansLaSequence, monoStep, openSequence, sourceAuxFaces } from './rollSeam';
import { dieStep } from './etapesSansTest';
import { stepDetail } from './libellesDeJet';
import { tableStep } from './etapesATable';
import type { BuiltCascadeStep } from './stepBrand';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { secondeLecture } from './testCombine';
import { entrepris, sansLesGardes } from './gardesDuTest';
import { voiesDuTestDeFlux } from '../engine/voiesDuTest';

type Intriguer = Extract<Effect, { type: 'intriguer' }>;
type CleDObjectif = Pick<Objective, 'id' | 'porteur'>;
type Etat = Jeu & Partial<CatalogueDeLaPartie>;

/** Un acte d'intrigue en jeu, porté d'une étape à la suivante : son objectif, qui le mène, son jet, et ce qui reste à
 *  jouer. `source` : l'issue, la complication ou le rival dont les effets attendent leurs `tirages`. */
export interface ActeEnJeu {
  objectif: CleDObjectif;
  acte: string;
  /** Le héros qui porte le Flow de l'Effet. */
  porteur?: string;
  heros?: string;
  tactique?: string;
  jet?: { sl: number; reussi: boolean };
  /** Les leviers dont le contrecoup reste à tirer. HEPG 51 l.151-160 */
  contrecoups?: { label: PlayerText; dr: number; pct: number }[];
  /** Les Tests que les rivaux jouent avant l'acte. HEPG 52 l.40-41 */
  rivaux?: number;
  source?: { de: 'acte' | 'reponse' | 'complication' | 'rival'; rang: number };
  tirages?: { levier?: number; rival?: number };
}

const [CHOIX, INTRIGANT, RIVAL, ACTE, CIBLE, CONTRECOUP, LEVIER, TESTS_DU_RIVAL, COMPLICATION] = [
  'choixDIntrigue', 'choixDIntrigant', 'testDuRival', 'acteDIntrigue', 'cibleDIntrigue', 'contrecoupDIntrigue', 'levierDIntrigue', 'testsDuRival', 'complicationDIntrigue',
] as const;
/** Les genres d'étape que ce module déclare (`GenreDEtape`, `tablesPosees.ts`). */
export const GENRES_D_ETAPE = [CHOIX, INTRIGANT, RIVAL, ACTE, CIBLE, CONTRECOUP, LEVIER, TESTS_DU_RIVAL, COMPLICATION] as const;

/** Une intrigue ouverte lue : son objectif, son état, sa méthode. */
interface IntrigueLue { readonly o: Objective; readonly etat: NonNullable<Objective['intrigue']>; readonly methode: MethodeDIntrigue }

const methodeDe = ({ methode }: EtatDIntrigue, cat: Catalogue): MethodeDIntrigue => garanti(entreeDe('methodesDIntrigue', methode.id, cat), methode.id, 'méthode d’intrigue');
const acteDe = ({ actes, id }: MethodeDIntrigue, acte: string): ActeDIntrigue => garanti(actes.find((a) => a.id === acte), `${id} ${acte}`, 'acte de la méthode');

/** L'intrigue de l'objectif `cle`, tant qu'il est ouvert. */
function intrigueDe(s: Etat, cle: CleDObjectif): IntrigueLue | undefined {
  const o = s.objectives.find((x) => memeCleDObjectif(x, cle));
  return o?.intrigue && { o, etat: o.intrigue, methode: methodeDe(o.intrigue, catalogueDu(s)) };
}

const contexteDe = (s: Jeu): ContexteDIntrigue => (s.interlude ? 'interlude' : 'jeu');

/** L'objectif `o` de l'intrigue est-il encore à atteindre : non démasquée, sa condition de solde fausse ? */
function aEncoreASolder(s: Etat, o: Objective): boolean {
  const cc = o.when && contexteDuPorteur(s, o.porteur);
  return !o.intrigue?.demasquee && !(o.when && cc && evalCondition(o.when, cc, catalogueDu(s)));
}

/** Réécrit l'état de l'intrigue `cle`. */
const reecrire = (set: Set, cle: CleDObjectif, patch: (etat: EtatDIntrigue) => EtatDIntrigue): void =>
  set((s: Jeu) => ({ objectives: s.objectives.map((o) => (o.intrigue && memeCleDObjectif(o, cle) ? { ...o, intrigue: { ...o.intrigue, ...patch(o.intrigue) } } : o)) }));

const idDeLaCible = (o: Objective): string => `${o.id}-cible`;

/** La fiche de la cible, hors de toute scène (`pnjAuPreset`), aux faces tombées de sa naissance. */
const cibleDe = (s: Etat, { o, etat }: IntrigueLue): Combatant => {
  const cat = catalogueDu(s);
  return garanti(pnjAuPreset(etat.target.presetId, idDeLaCible(o), presetDuNarratif(s.campaignNarratif), sourceAuxFaces(new Map(Object.entries(etat.target.faces ?? {}))).des, objetDuNarratif(s.campaignNarratif, cat), cat), etat.target.presetId, 'cible de l’intrigue');
};

const MOTIF_DU_REFUS = {
  contexte: 'intrigueHorsContexte', reponseAttendue: 'intrigueReponseAttendue', rienASonder: 'intrigueRienASonder', dejaALInterlude: 'intrigueDejaALInterlude',
} as const satisfies Record<Exclude<RefusDActe['motif'], 'tropTot'>, RaisonDuRefus['motif']>;

/** Le refus de jouer `acte` sur l'intrigue `etat` ; à l'interlude, la réponse attendue se dénoue avant l'acte. HEPG 51 l.170 */
function refusSur(s: Jeu, { reponse, ...etat }: EtatDIntrigue, acte: ActeDIntrigue): RaisonDuRefus | null {
  const contexte = contexteDe(s);
  const refus = refusDeLActe(contexte === 'jeu' && reponse ? { ...etat, reponse } : etat, acte, { maintenant: s.gameTime, contexte });
  return refus && (refus.motif === 'tropTot' ? { motif: 'intrigueTropTot', a: refus.a } : { motif: MOTIF_DU_REFUS[refus.motif] });
}

/** Les intrigues ouvertes de la compagnie du porteur que l'Effet vise, ou la raison qui les ferme toutes. */
function admisesPar(s: Etat, { acte, objectif }: Intriguer, porteurId: string | undefined): { admises: Objective[] } | { refus: RaisonDuRefus } {
  const place = porteurId === undefined ? undefined : placeDuHeros(s, porteurId);
  const compagnie = place ? compagnieDeLaPlace(s, place) : s.compagnieDuGroupe;
  const jugees = s.objectives.flatMap((o) => {
    if (!o.intrigue || compagnieDeLObjectif(s, o) !== compagnie || (objectif !== undefined && o.id !== objectif) || !aEncoreASolder(s, o)) return [];
    const lu = methodeDe(o.intrigue, catalogueDu(s)).actes.find((a) => a.id === acte.id);
    return lu ? [{ o, refus: refusSur(s, o.intrigue, lu) }] : [];
  });
  const admises = jugees.flatMap(({ o, refus }) => (refus ? [] : [o]));
  return admises.length ? { admises } : { refus: jugees[0]?.refus ?? { motif: 'sansIntrigue' } };
}

/** Le refus de l'Effet `effet` porté par le héros `porteurId`. PUR. */
export function refusDIntriguer(s: Etat, effet: Intriguer, porteurId: string | undefined): RaisonDuRefus | null {
  const juge = admisesPar(s, effet, porteurId);
  return 'refus' in juge ? juge.refus : null;
}

/** La séquence qui reçoit les étapes : celle en vol, sinon la sienne. */
const sequenceDAccueil = (s: Jeu): PendingCascade['purpose'] => ancreDeLaCascade(s) ?? revealPurpose('sequence', false)(s);

const enjeu = ({ methode }: IntrigueLue, cat: Catalogue) => stakeRef('flux', 'intrigue', { entryId: methode.id }, cat);

/** Ouvre les étapes `steps` de l'acte `jeu`. */
const ouvrir = (get: Get, set: Set, { o }: IntrigueLue, steps: BuiltCascadeStep[]): void =>
  void openSequence(get, set, { title: titrePublic(o), icon: 'journal/dialogue', purpose: sequenceDAccueil(get()), steps });

const metaDe = (jeu: ActeEnJeu): CascadeStepMeta => ({ intrigue: jeu, differeLaSuite: true, ...(jeu.porteur === undefined ? {} : { flowPorteur: { heroId: jeu.porteur } }) });
const idDe = (get: Get, genre: string): string => idDansLaSequence(get, genre, sequenceDAccueil(get()));

/** Le héros vivant qui a mené l'acte ; `undefined` mort ou sans place. */
const intrigantDe = (s: Jeu, id: string | undefined): Combatant | undefined => {
  const h = id === undefined ? undefined : membreParId(s, id);
  return h && !h.dead ? h : undefined;
};

/** Qui tire un dé de la suite d'un acte : son intrigant, ou le monde sans lui. */
const possesseur = (s: Jeu, id: string | undefined): { actorId: string } | { worldOwner: true } => {
  const h = intrigantDe(s, id);
  return h ? { actorId: h.id } : { worldOwner: true };
};

/** Joue l'acte de l'Effet `effet`, porté par `porteurId` : sur la seule intrigue qui l'admet, ou celle que le joueur
 *  choisit ; à l'interlude, la réponse attendue se dénoue d'abord ; les Tests dus aux rivaux, puis celui de l'acte.
 *  HEPG 51 l.170, l.187, l.210 ; HEPG 52 l.40-41 */
export function intriguer(get: Get, set: Set, effet: Intriguer, porteurId: string | undefined): void {
  const s = get();
  const juge = admisesPar(s, effet, porteurId);
  if ('refus' in juge) return void s.ecrireAuJournal(entreeDeRefus(juge.refus));
  const { admises: [o, ...autres] } = juge;
  const objectif: CleDObjectif = { id: o.id, ...(o.porteur ? { porteur: o.porteur } : {}) };
  const lue = garanti(intrigueDe(s, objectif), o.id, 'intrigue ouverte');
  const jeu: ActeEnJeu = { objectif, acte: effet.acte.id, ...(porteurId === undefined ? {} : { porteur: porteurId }) };
  if (autres.length) {
    const decideur = garanti(intrigantsDe(s, lue, porteurId)[0], o.id, 'membre debout de la compagnie');
    return ouvrir(get, set, lue, [garanti(choiceStep({
      id: idDe(get, CHOIX), kind: CHOIX, label: t('intrigue.choix'), icon: 'journal/dialogue', actorId: decideur.id,
      options: juge.admises.map((x) => ({ key: x.id, label: titrePublic(x) })), meta: metaDe(jeu),
    }), o.id, 'choix de l’intrigue')]);
  }
  if (s.interlude && lue.etat.reponse) {
    const avant = comptePorteursDeSuite(s);
    denouer(get, set, objectif, porteurId);
    return cloturer(get, set, comptePorteursDeSuite(get()) > avant ? MAIN_RENDUE : undefined, [{
      verbe: 'reprendreFlow', flow: { kind: 'effet', effet: { ...effet, objectif: o.id } }, ...(porteurId === undefined ? {} : { porteur: { heroId: porteurId } }),
    }]);
  }
  const { dus, rivaux } = rivauxEchus(lue.etat, { maintenant: s.gameTime, contexte: contexteDe(s), semaine: minutesParSemaine(catalogueDu(s)) });
  if (dus) reecrire(set, objectif, (etat) => ({ ...etat, rivaux }));
  jouerLesRivaux(get, set, { ...jeu, rivaux: dus });
}

/** Le Test suivant des rivaux, puis l'acte (`ouvrirLActe`). HEPG 52 l.40-41 ; SWC 07 l.211 */
function jouerLesRivaux(get: Get, set: Set, { rivaux = 0, source: _source, tirages: _tirages, ...jeu }: ActeEnJeu): EntreeDuJournal[] {
  const s = get();
  const lue = intrigueDe(s, jeu.objectif);
  if (!lue) return [];
  if (!rivaux) return ouvrirLActe(get, set, jeu);
  const { value: valeur, test } = lue.methode.rival;
  ouvrir(get, set, lue, [garanti(monoStep({
    id: idDe(get, RIVAL), kind: RIVAL, label: t('intrigue.rival', { cible: nomDe(cibleDe(s, lue)) }), monde: t('intrigue.leRival'), difficulty: 'intermediaire', contexte: 'intrigue',
    ligne: { valeur, test }, stake: enjeu(lue, s.catalogue), meta: metaDe({ ...jeu, rivaux: rivaux - 1 }),
  }, s.catalogue), lue.o.id, 'Test du rival')]);
  return [];
}

/** Ceux qui peuvent mener l'acte : le porteur seul à l'interlude, sinon les membres debout de la compagnie. HEPG 51 l.170 */
function intrigantsDe(s: Etat, { o }: IntrigueLue, porteurId: string | undefined): Combatant[] {
  const seul = s.interlude && porteurId !== undefined ? intrigantDe(s, porteurId) : undefined;
  return seul ? [seul] : membresDebout(s, compagnieDeLObjectif(s, o));
}

/** Les lignes de DR de `heros` par `tactique`, sous les cadres vrais. HEPG 51 l.97-168 */
function lignesDe(s: Etat, { o, etat, methode }: IntrigueLue, tactique: string, heros: string): LigneDIntrigue[] {
  const cc = conditionCtxDe(s, compagnieDeLObjectif(s, o));
  return lignesDeLaTactique(etat, methode, tactique, heros, (etat.cadres ?? []).filter((c) => evalCondition(c.when, cc, catalogueDu(s))));
}

/** Les voies d'un acte par tactique : une par voie du Test de chaque tactique, ses lignes selon le jeteur. HEPG 51 l.81-99 */
const voiesDe = (s: Etat, lue: IntrigueLue): VoieDuTest[] => lue.methode.tactiques.flatMap(({ id, test: duGeste }) => voiesDuTestDeFlux(duGeste).map(({ difficulty, ...test }): VoieDuTest => ({
  test, difficulty,
  surLeDR: (actor) => lignesDe(s, lue, id, actor.id).map(({ contrecoup: pct, ...ligne }) => (pct ? { ...ligne, label: t('intrigue.levierAuContrecoup', { label: ligne.label, pct }) } : ligne)),
})));

/** Ouvre le Test de l'acte `jeu` : par le groupe, par un seul quand il est combiné, contre la cible quand il est opposé, sa
 *  fiche née au premier de ces actes (`opposerLaCible`).
 *  HEPG 51 l.137, l.174-219 ; LDB 12 l.160, l.187-206 */
function ouvrirLActe(get: Get, set: Set, jeu: ActeEnJeu): EntreeDuJournal[] {
  const s = get();
  const lue = intrigueDe(s, jeu.objectif);
  if (!lue) return [];
  const cat = s.catalogue;
  const acte = acteDe(lue.methode, jeu.acte);
  const { second, ...test } = acte.test ?? {};
  const membres = jeu.heros === undefined ? intrigantsDe(s, lue, jeu.porteur) : [intrigantDe(s, jeu.heros)].filter((h) => h !== undefined);
  const refuser = (): EntreeDuJournal[] => {
    const refus = entreeDeRefus(refusPersonneNePeutTenter((acte.test ? test : lue.methode.tactiques[0].test) as TestDesigne));
    s.ecrireAuJournal(refus);
    return [refus];
  };
  const cible = cibleDe(s, lue);
  const commun = {
    id: idDe(get, ACTE), kind: ACTE, label: stepDetail(dataLabel(acte.label), nomDe(cible)), icon: acte.icon, difficulty: acte.difficulty, contexte: 'intrigue' as const, stake: enjeu(lue, cat), meta: metaDe(jeu),
  };
  let etape: BuiltCascadeStep | undefined;
  if (second) {
    const capables = membres.filter((h) => peutTenter(h, test, cat) && peutTenter(h, second, cat));
    if (capables.length > 1) {
      ouvrir(get, set, lue, [garanti(choiceStep({
        id: idDe(get, INTRIGANT), kind: INTRIGANT, label: t('intrigue.intrigant', { acte: dataLabel(acte.label) }), icon: acte.icon, actorId: jeu.porteur ?? capables[0].id,
        options: capables.map((h) => ({ key: h.id, label: nomDe(h) })), meta: metaDe(jeu),
      }), acte.id, 'choix de l’intrigant')]);
      return [];
    }
    const [actor] = capables;
    etape = actor && monoStep({ ...commun, actor, ligne: { test }, second: secondeLecture({ actor, teste: second as TestDesigne, difficulty: acte.difficulty, contexte: 'intrigue' }, cat) }, cat);
  } else etape = monoStep({ ...commun, groupe: { membres }, ...(acte.parTactique ? { test: voiesDe(s, lue), ligne: { adversaire: cible } } : { test }) }, cat);
  if (!etape) return refuser();
  if (acte.opposition && !lue.etat.target.faces) {
    ouvrirLesNaissancesPuis(get, set, { individus: [{ id: idDeLaCible(lue.o), preset: lue.etat.target.presetId }] }, { verbe: 'opposerLaCible', jeu });
    return [];
  }
  const opposee = acte.opposition && garanti(monoStep({
    id: idDe(get, CIBLE), kind: CIBLE, label: nomDe(cible), actor: cible, difficulty: 'intermediaire', ligne: { test: acte.opposition }, stake: enjeu(lue, cat), meta: metaDe(jeu),
  }, cat), acte.id, 'Test opposé de la cible');
  ouvrir(get, set, lue, [etape, ...(opposee ? [opposee] : [])]);
  return [];
}

/** Garde les faces de la cible sur l'intrigue, puis ouvre l'acte `jeu`. #7589 */
function opposerLaCible(get: Get, set: Set, { jeu, faces }: Extract<Cloture, { verbe: 'opposerLaCible' }>): void {
  reecrire(set, jeu.objectif, (etat) => ({ ...etat, target: { ...etat.target, faces } }));
  ouvrirLActe(get, set, jeu);
}

/** Le jet de l'acte tombé : ses contrecoups se tirent, puis il se juge (`juger`). HEPG 51 l.151-160 */
function lireLeJet(get: Get, set: Set, jeu: ActeEnJeu, heros: string, teste: TestDesigne | undefined, jet: NonNullable<ActeEnJeu['jet']>): EntreeDuJournal[] {
  const s = get();
  const lue = intrigueDe(s, jeu.objectif);
  if (!lue) return [];
  const cle = teste && cleDuTeste(teste);
  const tactique = acteDe(lue.methode, jeu.acte).parTactique
    ? garanti(lue.methode.tactiques.find((x) => voiesDuTestDeFlux(x.test).some((voie) => cleDuTeste(voie as TestDesigne) === cle)), cle ?? jeu.acte, 'tactique du Test joué').id : undefined;
  const contrecoups = tactique === undefined ? [] : lignesDe(s, lue, tactique, heros).flatMap(({ label, dr, contrecoup: pct }) => (pct ? [{ label: dataLabel(label), dr, pct }] : []));
  return tirerLesContrecoups(get, set, { ...jeu, heros, ...(tactique === undefined ? {} : { tactique }), jet, contrecoups });
}

/** Le contrecoup suivant, au d100, puis le jugement de l'acte. HEPG 51 l.151-160 */
function tirerLesContrecoups(get: Get, set: Set, jeu: ActeEnJeu): EntreeDuJournal[] {
  const s = get();
  const lue = intrigueDe(s, jeu.objectif);
  const [premier] = jeu.contrecoups ?? [];
  if (!lue) return [];
  if (!premier) return juger(get, set, jeu);
  ouvrir(get, set, lue, [garanti(dieStep({
    id: idDe(get, CONTRECOUP), kind: CONTRECOUP, label: t('intrigue.contrecoup', premier), icon: 'navigation/des', spec: { n: 1, sides: 100 }, ...possesseur(s, jeu.heros), stake: enjeu(lue, s.catalogue), meta: metaDe(jeu),
  }), lue.o.id, 'd100 du contrecoup')]);
  return [];
}

/** Juge l'acte à son DR final : daté, sa réponse attend la fin du délai en jeu, tombe aussitôt à l'interlude, ou ses effets
 *  se jouent. HEPG 51 l.170, l.187-219 */
function juger(get: Get, set: Set, { contrecoups: _contrecoups, ...jeu }: ActeEnJeu): EntreeDuJournal[] {
  const s = get();
  const lue = garanti(intrigueDe(s, jeu.objectif), jeu.objectif.id, 'intrigue ouverte');
  const acte = acteDe(lue.methode, jeu.acte);
  const jet = garanti(jeu.jet, acte.id, 'jet de l’acte');
  const { rang } = issueDIntrigue(acte, lue.etat.complexite.id, jeu.tactique, jet);
  const aLInterlude = contexteDe(s) === 'interlude';
  const tactique = jeu.tactique === undefined ? {} : { tactique: { id: jeu.tactique } };
  reecrire(set, jeu.objectif, (etat) => ({
    ...etat,
    ...(aLInterlude ? { faitsALInterlude: { ...etat.faitsALInterlude, [acte.id]: (etat.faitsALInterlude?.[acte.id] ?? 0) + 1 } } : { faits: { ...etat.faits, [acte.id]: s.gameTime } }),
    ...(acte.repond ? { reponse: { acte: { id: acte.id }, issue: rang, dr: jet.sl, heros: garanti(jeu.heros, acte.id, 'intrigant'), ...tactique } } : {}),
  }));
  if (!acte.repond) return jouerLesEffets(get, set, { ...jeu, source: { de: 'acte', rang } });
  if (aLInterlude) return denouer(get, set, jeu.objectif, jeu.porteur);
  return dire(get, t('intrigue.reponseAttendue', { cible: nomDe(cibleDe(s, lue)), date: formatImperial(s.gameTime + (acte.delai ?? 0) * 60, s.catalogue) }));
}

const dire = (get: Get, ...textes: PlayerText[]): EntreeDuJournal[] => {
  const lignes = textes.map(entreeDeNarration);
  get().ecrireAuJournal(lignes);
  return lignes;
};

/** Dénoue la réponse attendue de l'intrigue `objectif` : les effets de son issue, sur celui qui l'a provoquée. HEPG 51 l.187, l.210 */
function denouer(get: Get, set: Set, objectif: CleDObjectif, porteur: string | undefined): EntreeDuJournal[] {
  const { acte, issue, dr: sl, heros, tactique } = garanti(intrigueDe(get(), objectif)?.etat.reponse, objectif.id, 'réponse attendue');
  return jouerLesEffets(get, set, {
    objectif, acte: acte.id, heros, jet: { sl, reussi: sl > 0 }, ...(tactique ? { tactique: tactique.id } : {}), ...(porteur === undefined ? {} : { porteur }), source: { de: 'reponse', rang: issue },
  });
}

/** La minute où tombe la réponse attendue de `etat`. HEPG 51 l.187 */
function minuteDeLaReponse(etat: EtatDIntrigue, methode: MethodeDIntrigue): number | undefined {
  const acte = etat.reponse && acteDe(methode, etat.reponse.acte.id);
  return acte && garanti(etat.faits[acte.id], acte.id, 'minute de l’acte') + (acte.delai ?? 0) * 60;
}

/** Dénoue les réponses échues, l'une après l'autre, tant qu'aucune étape ni aucun combat ne tient l'écran. HEPG 51 l.187 */
export function denouerLesReponsesEchues(get: Get, set: Set): void {
  for (;;) {
    const s = get();
    if (s.battle || s.pendingCascade) return;
    const due = s.objectives.find(({ intrigue }) => intrigue?.reponse && !intrigue.demasquee && (minuteDeLaReponse(intrigue, methodeDe(intrigue, s.catalogue)) ?? Infinity) <= s.gameTime);
    if (!due) return;
    denouer(get, set, due, undefined);
  }
}

const effetsDe = (methode: MethodeDIntrigue, acte: string, { de, rang }: NonNullable<ActeEnJeu['source']>): EffetsDIntrigue | undefined =>
  (de === 'rival' ? methode.rival : de === 'complication' ? methode.complications[rang] : acteDe(methode, acte).issues[rang]).effects;

/** Joue les effets de la source de `jeu` : leurs dés d'abord, un par étape, puis l'état réécrit (`appliquerLesEffets`) et la
 *  suite de la source. HEPG 51 l.151-219 ; HEPG 52 l.17-41 */
function jouerLesEffets(get: Get, set: Set, jeu: ActeEnJeu): EntreeDuJournal[] {
  const s = get();
  const lue = intrigueDe(s, jeu.objectif);
  if (!lue) return [];
  const source = garanti(jeu.source, jeu.acte, 'source des effets');
  const effets = effetsDe(lue.methode, jeu.acte, source);
  const tests = effets?.rival?.tests;
  if (effets?.levierNeuf && jeu.tirages?.levier === undefined) {
    ouvrir(get, set, lue, [garanti(tableStep({
      id: idDe(get, LEVIER), kind: LEVIER, label: t('intrigue.levierNeuf'), icon: 'navigation/des', ...possesseur(s, jeu.heros), table: { tableId: tableDes('leviers', lue.methode) }, stake: enjeu(lue, s.catalogue), meta: metaDe(jeu),
    }), lue.o.id, 'table des leviers')]);
    return [];
  }
  if (typeof tests === 'object' && jeu.tirages?.rival === undefined) {
    ouvrir(get, set, lue, [garanti(dieStep({
      id: idDe(get, TESTS_DU_RIVAL), kind: TESTS_DU_RIVAL, label: t('intrigue.testsDuRival'), icon: 'navigation/des', spec: tests, ...possesseur(s, jeu.heros), stake: enjeu(lue, s.catalogue), meta: metaDe(jeu),
    }), lue.o.id, 'dés des Tests du rival')]);
    return [];
  }
  const ctx = { heros: jeu.heros ?? '', maintenant: s.gameTime, ...(jeu.tactique === undefined ? {} : { tactique: jeu.tactique }), ...(jeu.tirages ? { tirages: jeu.tirages } : {}) };
  reecrire(set, jeu.objectif, (etat) => {
    const sans = source.de === 'reponse' ? { ...etat, reponse: undefined } : etat;
    return effets ? appliquerLesEffets(sans, lue.methode, effets, ctx) : sans;
  });
  switch (source.de) {
    case 'rival': return [...dire(get, t('intrigue.rival.reussi', { cible: nomDe(cibleDe(s, lue)) })), ...jouerLesRivaux(get, set, jeu)];
    case 'complication': return subirLaComplication(get, set, jeu, lue, source.rang);
    case 'acte':
    case 'reponse': return recevoirLIssue(get, set, jeu, lue, source, effets);
  }
}

/** Joue sur l'intrigant de `jeu` le Flow `flow`, au nom de l'intrigue. */
const jouerSurLIntrigant = (get: Get, set: Set, jeu: ActeEnJeu, titre: string, flow: Flow): void => {
  const h = intrigantDe(get(), jeu.heros);
  jouerFlowEntier(runFlow(get, set, flow, titre, h && { heroId: h.id }));
};

const opsSurLIntrigant = (get: Get, jeu: ActeEnJeu, ops: readonly GameOp[]): Flow[] => {
  const h = intrigantDe(get(), jeu.heros);
  return h && ops.length ? [{ kind: 'effet', effet: { type: 'ops', on: 'heros', heroId: h.id, ops: [...ops] } }] : [];
};

/** La suite d'une issue reçue : dite, ses ops sur l'intrigant, ce qu'il devine ; démasqué, le Flow de l'auteur puis les ops
 *  de la méthode ; sinon, tant que l'intrigue continue, sa complication. HEPG 51 l.210 ; HEPG 52 l.11-41 */
function recevoirLIssue(get: Get, set: Set, jeu: ActeEnJeu, avant: IntrigueLue, { de, rang }: NonNullable<ActeEnJeu['source']>, effets: EffetsDIntrigue | undefined): EntreeDuJournal[] {
  const { o, etat, methode } = garanti(intrigueDe(get(), jeu.objectif), jeu.objectif.id, 'intrigue ouverte');
  const acte = acteDe(methode, jeu.acte);
  const issue = acte.issues[rang];
  const cible = nomDe(cibleDe(get(), avant));
  const lignes = dire(
    get,
    de === 'reponse' ? t('intrigue.reponse', { cible, issue: dataLabel(issue.label) }) : t('intrigue.issue', { acte: dataLabel(acte.label), cible, issue: dataLabel(issue.label) }),
    ...(effets?.devine && etat.reponse ? [devination(etat.reponse, methode, cible)] : []),
  );
  const suites = [...opsSurLIntrigant(get, jeu, issue.ops ?? []), ...(effets?.demasque ? [...(etat.demasque ? [etat.demasque] : []), ...opsSurLIntrigant(get, jeu, methode.demasque)] : [])];
  if (suites.length) jouerSurLIntrigant(get, set, jeu, titrePublic(o), { kind: 'sequence', etapes: suites });
  if (!acte.complique || effets?.conclut || !aEncoreASolder(get(), o)) return lignes;
  ouvrir(get, set, avant, [garanti(tableStep({
    id: idDe(get, COMPLICATION), kind: COMPLICATION, label: t('intrigue.complications'), icon: 'navigation/des', ...possesseur(get(), jeu.heros), table: { tableId: tableDes('complications', methode) },
    stake: enjeu(avant, get().catalogue), meta: metaDe({ ...jeu, source: undefined, tirages: undefined }),
  }), o.id, 'table des complications')]);
  return lignes;
}

/** Ce que l'intrigant devine de la réponse `reponse`. HEPG 51 l.210-219 */
function devination(reponse: NonNullable<EtatDIntrigue['reponse']>, methode: MethodeDIntrigue, cible: string): PlayerText {
  if (reponse.devinee === 'tout') return t('intrigue.devine.tout', { cible, issue: dataLabel(acteDe(methode, reponse.acte.id).issues[reponse.issue].label) });
  return t(reponseFavorable(reponse, methode) ? 'intrigue.devine.favorable' : 'intrigue.devine.defavorable', { cible });
}

/** La complication `rang` : dite, puis sa conséquence pour l'intrigant. HEPG 52 l.17-41 */
function subirLaComplication(get: Get, set: Set, jeu: ActeEnJeu, { methode }: IntrigueLue, rang: number): EntreeDuJournal[] {
  const { id, label, consequence } = methode.complications[rang];
  const lignes = dire(get, t('intrigue.complication', { label: dataLabel(label) }));
  const h = intrigantDe(get(), jeu.heros);
  if (consequence && h) jouerLaRangee(get, set, { id, label, ops: [], consequence }, [h], 'chaqueHeros');
  return lignes;
}

/** Les passages de l'interlude s'oublient à sa clôture. SWC 07 l.177 */
export function oublierLInterlude(set: Set): void {
  set((s: Jeu) => ({ objectives: s.objectives.map((o) => {
    if (!o.intrigue?.faitsALInterlude) return o;
    const { faitsALInterlude: _faits, ...intrigue } = o.intrigue;
    return { ...o, intrigue };
  }) }));
}

/** Une intrigue au carnet : sa cible, où elle en est, ce que l'intrigant sait des leviers, jamais plus, ses modificateurs, la
 *  réponse attendue, et chaque acte en cours de jeu avec ce qui le ferme. HEPG 51 l.151-160, l.210 */
export function intrigueEnVue(s: Etat, o: Objective) {
  const lue = intrigueDe(s, o);
  if (!lue) return undefined;
  const { etat, methode } = lue;
  const cat = catalogueDu(s);
  const nomParmi = (rangees: readonly { id: string; label: string }[], id: string): PlayerText => dataLabel(garanti(rangees.find((x) => x.id === id), id, 'rangée de la méthode').label);
  const cible = nomDe(cibleDe(s, lue));
  const le = minuteDeLaReponse(etat, methode);
  return {
    cible,
    complexite: nomParmi(methode.complexites, etat.complexite.id),
    ...(etat.adhesion ? { adhesion: nomParmi(methode.adhesions, etat.adhesion.id) } : {}),
    leviers: etat.leviers.flatMap(({ id, inverse }) => {
      const su = etat.connus[id];
      const rangee = methode.leviers.find((l) => l.id === id);
      return su && rangee ? [{
        nom: dataLabel(nomDuLevier(rangee, !!inverse, su)), tactique: nomParmi(methode.tactiques, rangee.tactique.id), sourd: !inverse && etat.sourdes.includes(rangee.tactique.id),
        ...(su.precision === 'degre' ? { dr: inverse ? -rangee.dr : rangee.dr } : {}), ...(!inverse && su.contrecoup ? { contrecoup: su.contrecoup } : {}),
      }] : [];
    }),
    modificateurs: etat.modificateurs.map(({ label, dr, tactique, heros }) => ({
      nom: dataLabel(label), dr, ...(tactique ? { tactique: nomParmi(methode.tactiques, tactique.id) } : {}), ...(heros === undefined ? {} : { heros: dataLabel(nomDuHeros(s, heros)) }),
    })),
    rivaux: etat.rivaux.length,
    ...(etat.reponse && le !== undefined ? { reponse: { date: formatImperial(le, cat), ...(etat.reponse.devinee ? { devinee: devination(etat.reponse, methode, cible) } : {}) } } : {}),
    actes: methode.actes.filter((a) => a.contextes.includes(contexteDe(s))).map((a) => ({ acte: { id: a.id, nom: dataLabel(a.label) }, refus: refusSur(s, etat, a) })),
  };
}

export type IntrigueEnVue = NonNullable<ReturnType<typeof intrigueEnVue>>;

const nomDuHeros = (s: Jeu, id: string): string => { const h = membreParId(s, id); return h ? nomDe(h) : id; };

/** L'id de la table tirable `table` de la méthode. */
const tableDes = (table: 'leviers' | 'complications', { id }: Pick<MethodeDIntrigue, 'id'>): string => `intrigue/${table}/${id}`;

/** Les tables tirables des méthodes d'intrigue du catalogue lu ; le levier neuf reste à découvrir. HEPG 51 l.107-135 ; HEPG 52 l.17-41 */
const tablesDesMethodes = memoParIdentite((cat: Catalogue) => new Map<string, TableStepDef>(collectionDuCatalogue('methodesDIntrigue', cat).flatMap((m) =>
  (['leviers', 'complications'] as const).map((table): [string, TableStepDef] => {
    const rangees: readonly { id: string; label: string; min: number; max: number }[] = m[table];
    return [tableDes(table, m), {
      label: t(`intrigue.${table}`), die: deDeLaTableTiree({ die: { n: 1, sides: 100 } }),
      rows: rangees.map(({ id, min, max }) => ({ id, min, max })),
      lines: (de) => [table === 'leviers' ? t('intrigue.levierNeuf.cache') : dataLabel(findTableEntry(rangees, de).label)],
    }];
  }))));

/** L'applier d'une étape de l'acte qu'elle porte : `jouer` le poursuit et rend ses lignes, déjà dites, s'il en a. */
const poursuivre = (jouer: (get: Get, set: Set, jeu: ActeEnJeu, step: Parameters<CascadeApplier>[2], ctx: Parameters<CascadeApplier>[4]) => EntreeDuJournal[] | void): CascadeApplier =>
  (get, set, step, _hero, ctx) => {
    const jeu = garanti(step.meta?.intrigue, step.id, 'acte d’intrigue');
    if (!intrigueDe(get(), jeu.objectif)) return undefined;
    const applique = jouer(get, set, jeu, step, ctx);
    return applique?.length ? { applique, dejaDites: true } : undefined;
  };

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    [CHOIX]: poursuivre((get, set, jeu, { chosen }) => intriguer(get, set, { type: 'intriguer', acte: { id: jeu.acte }, objectif: garanti(chosen ?? undefined, jeu.acte, 'intrigue choisie') }, jeu.porteur)),
    [INTRIGANT]: poursuivre((get, set, jeu, { chosen }) => ouvrirLActe(get, set, { ...jeu, heros: garanti(chosen ?? undefined, jeu.acte, 'intrigant choisi') })),
    [RIVAL]: poursuivre((get, set, jeu, { result }) => {
      if (result?.success) return jouerLesEffets(get, set, { ...jeu, source: { de: 'rival', rang: 0 } });
      const s = get();
      const lue = intrigueDe(s, jeu.objectif);
      return [...(lue ? dire(get, t('intrigue.rival.manque', { cible: nomDe(cibleDe(s, lue)) })) : []), ...jouerLesRivaux(get, set, jeu)];
    }),
    /** Opposé, il se juge avec la cible (`cibleDIntrigue`). */
    [ACTE]: entrepris(poursuivre((get, set, jeu, step) => {
      const lue = garanti(intrigueDe(get(), jeu.objectif), jeu.objectif.id, 'intrigue ouverte');
      if (acteDe(lue.methode, jeu.acte).opposition) return [];
      const r = issueEntiere(step);
      return r ? lireLeJet(get, set, jeu, garanti(step.actorId, step.id, 'intrigant'), step.teste as TestDesigne | undefined, { sl: estJete(r) ? r.sl : 0, reussi: r.success }) : [];
    })),
    [CIBLE]: poursuivre((get, set, jeu, step, ctx) => {
      const { steps, index } = sansLesGardes(ctx, get().catalogue);
      const menee = garanti(steps[index - 1], step.id, 'Test de l’intrigant');
      const { winner, netSL } = issueOpposee(menee, step, get().catalogue);
      const reussi = winner === 'attaquant';
      return lireLeJet(get, set, jeu, garanti(menee.actorId, menee.id, 'intrigant'), menee.teste as TestDesigne | undefined, { sl: reussi ? netSL : -netSL, reussi });
    }),
    [CONTRECOUP]: poursuivre((get, set, jeu, { id, de }) => {
      const [premier, ...contrecoups] = garanti(jeu.contrecoups, id, 'contrecoups à tirer');
      const tombe = garanti(de?.result, id, 'd100 du contrecoup').total <= premier.pct;
      const jet = garanti(jeu.jet, id, 'jet de l’acte');
      const lignes = dire(get, tombe ? t('intrigue.contrecoupTombe', { label: premier.label, de: avecSigne(premier.dr), a: avecSigne(-premier.dr) }) : t('intrigue.contrecoupEvite', { label: premier.label }));
      return [...lignes, ...tirerLesContrecoups(get, set, { ...jeu, contrecoups, jet: tombe ? { ...jet, sl: jet.sl - 2 * premier.dr } : jet })];
    }),
    [LEVIER]: poursuivre((get, set, jeu, { id, table }) => jouerLesEffets(get, set, { ...jeu, tirages: { ...jeu.tirages, levier: garanti(table?.result, id, 'levier tiré').die } })),
    [TESTS_DU_RIVAL]: poursuivre((get, set, jeu, { id, de }) => jouerLesEffets(get, set, { ...jeu, tirages: { ...jeu.tirages, rival: garanti(de?.result, id, 'Tests du rival tirés').total } })),
    [COMPLICATION]: poursuivre((get, set, jeu, { id, table }) => {
      const { complications } = garanti(intrigueDe(get(), jeu.objectif), jeu.objectif.id, 'intrigue ouverte').methode;
      const rang = complications.findIndex((c) => c.id === garanti(table?.result, id, 'complication tirée').id);
      const { label } = garanti(complications[rang], id, 'complication');
      if (!ouverteALaTactique(complications[rang], jeu.tactique)) return dire(get, t('intrigue.complication.sansEffet', { label: dataLabel(label) }));
      return jouerLesEffets(get, set, { ...jeu, source: { de: 'complication', rang } });
    }),
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  clotures: { opposerLaCible },
  famillesTirables: [tablesDesMethodes],
} satisfies FragmentDeTables;
