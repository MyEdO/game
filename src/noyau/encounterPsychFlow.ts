/**
 * Psychologie À LA RENCONTRE, hors combat (couture C, LDB 21). À l'entrée d'une scène, chaque héros
 * porteur d'un Trait psy CIBLÉ dont la Cible est présente fait un Test de Calme — Test propre pour
 * Animosité/Haine/Préjugé/Amour/Camaraderie, bande du régime CAUSÉ pour la Phobie (Peur, LDB 21 l.87).
 * La Peur/Terreur d'une CRÉATURE croisée reste exclue hors combat (cf. `engine/encounterPsych`). Les gens d'un établissement
 * font le leur pour chaque Trait d'accueil (`estDeLAccueil`, GMB 33 l.23).
 *
 * « Une situation = une modale » (#1117 L1) : une BANDE par entrée de règle mise en jeu — une fenêtre
 * « Animosité (Elfes) », une « Terreur »… — dont la DÉCLARATION (type psy, source, cible, Indice) vit
 * sur l'ÉTAPE et dont les héros concernés sont les RANGÉES (`BatchParticipant`, jets INDÉPENDANTS
 * `aggregate:'none'`). Le jet est le Test de Calme GÉNÉRIQUE de la bande (`FLOWS.cascadeEnBande` →
 * `rollTest(Calme)`, kind-agnostique) ; la CONSÉQUENCE (psychState, Brisé de Terreur dérivé du DR)
 * vit dans l'applier `'psychologieDeRencontre'`, appliquée RANGÉE PAR RANGÉE. La Détermination (immunité,
 * LDB 17 l.59) est offerte dans la fenêtre de la bande (`fenetreDeDetermination`), jouée par `depenserLaDetermination`.
 */
import { t } from '../i18n';
import type { IconId } from '../data/schemas/icons';
import type { Effect, Flow } from '../data/schemas/defs-scenes/effets';
import type { PlayerText } from '../i18n/playerText';
import type { Get, Set } from './flowTypes';
import { Combatant } from '../engine/types';
import type { CascadeStep, BatchParticipant } from './pendings/cascade';
import { ficheExigeeDuPnjDeScene, nomDIndividu, type EtatDesFichesDePnj } from './monde/sceneNpc';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { enEmbuscade } from './visionDuGroupe';
import { etiquetteDeScene, etiquettesDesObjetsPortes } from './monde/porteurs';
import { encounterPsych } from '../engine/encounterPsych';
import { estCibleType, identiteDeCiblage, libelleDePsy } from '../engine/psych/ciblage';
import {
  cibleLabel,
  groupesDeSource,
  groupesDesVises,
  idDeSource,
  libelleDeSource,
  sourceCombattant,
  type SourceEnVue,
  PSY,
  psychTest,
  psychResolution,
  psychBranchOps,
  psychBranchFlow,
  type PsychStake,
  pasDePeur,
  isPsychImmune,
  refreshAllDefendedPsych,
  endEncounterPsych,
  sansPeurFace,
  targetedTriggers,
  isAfflictionActive,
  vise,
} from '../engine/psychology';
import { isOutOfAction } from '../engine/poseDesEtats';
import { nomDe } from '../engine/nom';
import { entreeDeGeste } from '../engine/journal';
import { garanti } from '../lib/garanti';
import { estDuBord } from './registresDuBord';
import { idDEtiquetteDObjet } from '../lib/entityId';
import { accueilDuGroupe } from './accueil';
import { campDe } from './camps';
import { compagnieParId, placeDuHeros, reserveDuHeros, reserveSoumiseALEntretien } from './compagnies';
import type { Jeu } from './etat';
import { garderLesFichesDesPnj, hebergerLePnjGarde } from './combatPlacement';
import { estDeLAccueil, type AccueilDuGroupe } from './monde/accueil';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { horsDeLaScene } from '../engine/persistence';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { dataLabel } from '../data/schemas/dataLabel';
import { applyOps } from '../engine/ops';
import { eviterLePremier } from '../engine/premierEvite';
import { issueDeTest, type IssueDeTest } from '../engine/issueDeTest';
import { isDoubleRoll, type EchecSansJet, type JetPose } from '../engine/tests';
import { startCascade, denouerLaRangee, libererLesPnjsHeberges } from './cascade';
import { makeBandFactory } from './bandes';
import { openSequence } from './rollSeam';
import { rollStep } from './jetMonte';
import { surfaceRow } from './surfaceDesJets';
import { stepDetail, stepPsych, stepSansPeur } from './libellesDeJet';
import { ecrireActeur, porteurParId } from './monde/combatants';
import { subirLaTerreur } from './cibleAcquise';
import { touchActors } from './combatOrParty';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { type Applique } from '../engine/faits';

/** Les fiches des PNJ « personnage » présents dans la scène (`ficheDuPnjDeScene` : groups/causesPeur/Terreur/size), sous
 *  l'`accueil` du groupe, hors des gens de son bord, avec qui il vit. Un embusqueur caché n'inspire pas la Peur avant le combat. */
export function sceneFearSources(s: EtatDesFichesDePnj, accueil: AccueilDuGroupe | null): Combatant[] {
  return (s.scene?.entities ?? [])
    .filter((e) => e.kind === 'personnage' && !enEmbuscade(e) && !estDuBord(e.id))
    .map((e) => ficheExigeeDuPnjDeScene(s, e, accueil));
}

/** DÉCLARATION COMMUNE d'une bande — telle qu'elle vit sur l'ÉTAPE (`CascadeStep.psychologieDeRencontre`). */
type PsychBandDecl = NonNullable<CascadeStep['psychologieDeRencontre']>;

/** Un Test DÛ, avant regroupement : son porteur, héros ou personnage de la scène, la déclaration de règle qui l'appelle, la
 *  présentation qui en découle (icône/libellé — communes à toute la bande), les Groupes de sa source, et Sans Peur
 *  (Ennemi), qui diverge par porteur (`sansPeurFace`). */
interface PsychDue { porteur: Combatant; decl: PsychBandDecl; groupes: readonly string[]; icon: IconId; label: PlayerText; sansPeur?: boolean }

const duGroupe = (get: Get, c: Combatant): boolean => get().party.some((h) => h.id === c.id);

/** RANGÉE d'une bande : le Test de CE porteur, `psychTest` (mêmes données que le combat), monté par le
 *  monteur canonique (`rollStep`) : base nue, pénalité d'États nommée (LDB 16 l.90, l.125), cible bornée. */
function psychRow({ porteur, decl: { kind, indice, difficulty: dite }, groupes, sansPeur = false }: PsychDue, cat: Catalogue): BatchParticipant {
  const { skill, difficulty: deLaRegle } = psychTest(kind, sansPeur, cat);
  const difficulty = dite ?? deLaRegle;
  const label = refLabel('skills', skill, undefined, cat);
  const etendu = psychResolution(kind, cat).mode === 'etendu'; // LDB 21 l.25 ; LDB 12 l.174
  return {
    id: porteur.id, interactive: true, result: null,
    label: sansPeur ? stepSansPeur(label, cat) : label, teste: { skill: structuredClone(skill) }, difficulty, // #2097
    ...rollStep({ actor: porteur, test: { skill, contexte: 'psych', psych: kind, psychGroups: groupes }, difficulty }, cat), // LDB 21 l.9 ; CRB 028 l.218
    ...(etendu ? { extendedDrTarget: indice, extendedDrDone: 0 } : {}),
    ...(sansPeur ? { meta: { sansPeur: true } } : {}),
  };
}

/**
 * BANDES de Psychologie de rencontre (#1117 L1) — la CLÉ d'une bande EST l'entrée de règle mise en
 * jeu : type psy + source + cible + Indice font UNE fenêtre, dont la déclaration vit sur l'ÉTAPE et
 * dont les porteurs appelés sont les RANGÉES (jets INDÉPENDANTS, `aggregate:'none'`), celle d'un personnage de la scène
 * surfacée à qui le tient, sinon née roulée (`surfaceRow`). L'ordre des bandes
 * est celui de leur première rencontre en parcourant le groupe.
 *
 * DÉCLARATION au socle (`makeBandFactory`, #1262 V2) : la POSSESSION est posée par le mint
 * (`bandStep`) — plusieurs héros appelés → `groupOwner`, un seul → SON `actorId`. Sans elle, l'arbitre
 * (`modalArbiter`) rend la fenêtre au siège du monde et le siège qui tient le héros ne voit jamais la
 * rangée où se joue SON Test de Calme (classe #1268).
 */
const psychBands = (get: Get, cat: Catalogue) => makeBandFactory<PsychDue>({
  cle: ({ decl: d }) => `${d.sourceId}|${identiteDeCiblage(d.kind, d.cible)}|${d.indice}`,
  rangee: (due) => {
    const row = psychRow(due, cat);
    return duGroupe(get, due.porteur) ? row : surfaceRow(get, due.porteur.id, row);
  },
  situation: ({ decl: d, icon, label }, { index }) => ({
    id: `psych-${d.kind}-${index}`, kind: 'psychologieDeRencontre', icon, label,
    psychologieDeRencontre: d,
    contexte: 'psych', // ADE II 34 l.11 ; LDB 21 l.9
    stake: combatStakeRef('rencontre-psychologie', { entryId: d.kind, values: { indice: d.indice } }, cat),
    // Les deux issues annoncent les ops du catalogue d’ouverture. La validation dérive la
    // branche réalisée avec le catalogue alors courant de la partie (#1117).
    meta: { onSuccess: psychBranchFlow(d, true, cat), onFail: enPlus(psychBranchFlow(d, false, cat), d.echec) },
  }),
});

/** La branche `flow`, puis les ops `ops`. */
const enPlus = (flow: Flow, ops: PsychBandDecl['echec']): Flow =>
  ops?.length ? { kind: 'sequence', etapes: [flow, { kind: 'effet', effet: { type: 'ops', on: 'target', ops } }] } : flow;

/** Le groupe est-il au lieu où il vit (`campDe`) : ses gens ne s'y rencontrent pas à chaque retour. LDB 21 l.19 ; MyEdO/game#7875 */
const aSonCamp = (s: Jeu): boolean => { const c = compagnieParId(s, s.compagnieDuGroupe); return !!c?.position && campDe(s, c) === c.position.lieu; };

/** Ouvre la CASCADE des Tests de Psychologie de rencontre dus (hors combat) — une BANDE par entrée de
 *  règle, une RANGÉE par héros concerné. No-op en combat, si une cascade est déjà ouverte, ou sans
 *  scène ni source (PNJ, étiquette de la scène). Auto-appelé à l'entrée de scène. */
export function openEncounterPsych(get: Get, set: Set): void {
  if (get().battle) return;
  // BORNE DE RENCONTRE (LDB 21 l.9) : entrer dans une scène CLÔT la rencontre précédente — les afflictions
  // NÉES D'UN TEST expirent (l'affliction subie comme le marqueur de Test réussi), donc la même source
  // re-croisée plus tard se re-teste. Survivent : les Traits POSSÉDÉS, les poses AUTHORÉES, et la Peur
  // héritée d'une Terreur (mémoire « déjà affrontée », l.54). En combat, la borne équivalente est déjà
  // tenue par `carryOverState` (qui ne reporte pas `psychState`).
  const avant = get().party;
  const party = avant.map((h) => ({ ...h }));
  const sorties = party.flatMap((h) => endEncounterPsych(h, get().catalogue));
  if (party.some((h, i) => h.psychState !== avant[i].psychState)) set({ party });
  get().ecrireAuJournal(sorties);
  if (!get().scene) return;
  const npcs = sceneFearSources(get(), accueilDuGroupe(get()));
  const etats = npcs.map((n) => n.psychState);
  const sortiesDesPnj = npcs.flatMap((n) => endEncounterPsych(n, get().catalogue));
  const bornes = npcs.filter((n, i) => n.psychState !== etats[i]);
  if (bornes.length) garderLesFichesDesPnj(get, set, bornes);
  get().ecrireAuJournal(sortiesDesPnj);
  const s = get();
  if (s.pendingCascade || !s.scene) return;
  const cat = s.catalogue;
  const rencontres = aSonCamp(s) ? [] : npcs;
  const resolveTrapping = objetDuNarratif(s.campaignNarratif, cat);
  const sourcesDeRencontre: SourceEnVue[] = [
    ...rencontres.map(sourceCombattant),
    ...etiquetteDeScene(s.scene),
    ...rencontres.flatMap((pnj) => etiquettesDesObjetsPortes(pnj, resolveTrapping, cat)),
  ];
  const objetsDesHeros = s.party.map((h) => ({ porteur: h.id, sources: etiquettesDesObjetsPortes(h, resolveTrapping, cat) }));
  if (!sourcesDeRencontre.length && !objetsDesHeros.some(({ sources }) => sources.length > 0)) return;
  // …PUIS le verdict « tant que vous défendez les êtres aimés » (l.75) sur ce qui a SURVÉCU à la borne
  // (pose authorée d'un Amour, Peur héritée) : le roster de la rencontre est le groupe + les PNJ présents.
  // Ordre imposé : après la borne, sinon le refresh ne verrait que ce qu'elle vient d'effacer.
  const refreshed = get().party.map((h) => ({ ...h }));
  if (refreshAllDefendedPsych([...refreshed, ...npcs], cat)) set({ party: refreshed });
  const dues = get().party.flatMap((hero) => calmeDu(s, hero, [...sourcesDeRencontre, ...objetsDesHeros.flatMap((h) => h.porteur === hero.id ? [] : h.sources)]));
  dues.push(...calmesDesGensDuLieu(get, set, s.scene.id, rencontres));
  if (ouvrirLesCalmes(get, set, dues)) libererLesPnjsHeberges(get, set);
}

/** Le Test de Calme que `hero` doit face aux `sources` hors combat (`encounterPsych`), aucun ou un. */
function calmeDu(s: ReturnType<Get>, hero: Combatant, sources: readonly SourceEnVue[]): PsychDue[] {
  const cat = s.catalogue;
  const trig = hero.dead ? null : encounterPsych(hero, sources, cat);
  if (!trig) return [];
  const src = garanti(sources.find((n) => idDeSource(n) === trig.sourceId), trig.sourceId, 'source présente');
  const cl = estCibleType(trig.kind, cat) ? cibleLabel(trig.kind, cat) : null;
  return [{
    porteur: hero, sansPeur: sansPeurFace(hero, trig.kind, src, cat), groupes: trig.cible ? groupesDesVises(trig.cible, sources, hero, cat) : groupesDeSource(src, cat),
    decl: { kind: trig.kind, sourceId: trig.sourceId, sourceName: libelleDeSource(src), indice: trig.indice, cible: trig.cible },
    icon: cl?.icon ?? (trig.kind === PSY.terreur ? 'creature/hurlement' : 'drapeau/peur'),
    label: cl
      ? libelleDePsy(trig.kind, trig.cible, nomDIndividu(s), cat)
      : stepDetail(stepPsych(trig.kind, trig.indice), libelleDeSource(src) || dataLabel(undefined, '?')),
  }];
}

/** Ouvre la séquence des Tests de Calme `dues` qui restent à jouer (`aJouer`), ceux d'une rencontre ou de l'entretien ; `false`
 *  sans aucun. */
function ouvrirLesCalmes(get: Get, set: Set, dues: readonly PsychDue[], purpose: 'test' | 'upkeep' = 'test'): boolean {
  const steps = psychBands(get, get().catalogue)(aJouer(get, set, dues));
  if (!steps.length) return false;
  openSequence(get, set, { title: t('fenetre.sangFroid'), icon: 'drapeau/peur', purpose, steps });
  return true;
}

/** `hero` que la source `source` confronte à neuf : un Test déjà joué contre elle ne clôt rien. ADE II 08 l.168 */
const confronteANeuf = (hero: Combatant, source: SourceEnVue, cat: Catalogue): Combatant =>
  ({ ...hero, psychState: hero.psychState?.filter((p) => !p.cible || isAfflictionActive(p, cat) || !vise(p.cible, source, 'percu', hero, cat)) });

/** Le héros `heroId` affronte, hors combat, les Groupes de l'objet `objet` dont il vient d'user : la Cible de son Vice. Chaque
 *  usage est une confrontation neuve, que ne clôt pas un Test déjà joué dans la scène.
 *  ADE II 08 l.168 */
export function affronterLObjetUtilise(get: Get, set: Set, heroId: string, objet: string): void {
  const s = get();
  const hero = s.party.find((h) => h.id === heroId);
  const fiche = objetDuNarratif(s.campaignNarratif, s.catalogue)(objet);
  if (s.battle || !hero || !fiche?.groupes?.length) return;
  const source: SourceEnVue = { genre: 'etiquette', id: idDEtiquetteDObjet(heroId, objet), label: fiche.label, groups: fiche.groupes };
  const confronte = confronteANeuf(hero, source, s.catalogue);
  set({ party: s.party.map((h) => h === hero ? confronte : h) });
  ouvrirLesCalmes(get, set, calmeDu(get(), confronte, [source]));
}

/** Chaque héros en réserve affronte d'office la Cible dont il est en manque (`psychology.manque`) : le besoin l'y mène de
 *  lui-même. ADE II 08 l.168 ; MyEdO/game#8136 */
export function affronterLesManques(get: Get, set: Set): void {
  const s = get(), cat = s.catalogue;
  if (s.battle) return;
  const manques = new Set<string>(collectionDuCatalogue('psychologies', cat).flatMap((p) => p.manque ?? []));
  const dus = reserveSoumiseALEntretien(s).filter(({ heros }) => !heros.dead).flatMap(({ heros }) => {
    const groupes = new Set(heros.activeEffects?.flatMap((e) => (e.groupe && e.effectId && manques.has(e.effectId) ? [e.groupe] : [])));
    return [...groupes].map((id) => ({ heros: heros.id, source: { genre: 'etiquette', id, label: garanti(entreeDe('groups', id, cat), id, 'Groupe du manque').label, groups: [id] } satisfies SourceEnVue }));
  });
  if (!dus.length) return;
  set(ecrireActeur(s, dus.map((d) => d.heros), (h) => dus.filter((d) => d.heros === h.id).reduce((c, d) => confronteANeuf(c, d.source, cat), h)));
  ouvrirLesCalmes(get, set, dus.flatMap((d) => calmeDu(get(), porteurParId(get(), d.heros)!, [d.source])), 'upkeep');
}

/** Les Tests de Calme que doivent les personnages `npcs` de la scène `sceneId` pour leurs Traits d'accueil
 *  (`estDeLAccueil`), un par héros visé, chacun hébergé jusqu'à leur dénouement (`hebergerLePnjGarde`). GMB 33 l.23 ;
 *  LDB 21 l.9, l.19, l.45 */
function calmesDesGensDuLieu(get: Get, set: Set, sceneId: string, npcs: readonly Combatant[]): PsychDue[] {
  const { party, catalogue: cat } = get();
  const visiteurs = party.filter((h) => !h.dead).map(sourceCombattant);
  return npcs.flatMap((pnj) => {
    if (isOutOfAction(pnj, cat) || isPsychImmune(pnj, undefined, cat)) return [];
    const accueil = new Set((pnj.psychTraits ?? []).filter(estDeLAccueil).map((p) => identiteDeCiblage(p.type, p.cible)));
    const dus = accueil.size ? targetedTriggers(pnj, visiteurs, cat).filter((d) => accueil.has(identiteDeCiblage(d.type, d.cible))) : [];
    if (!dus.length) return [];
    const porteur = hebergerLePnjGarde(get, set, sceneId, pnj);
    return dus.map((d): PsychDue => {
      const visiteur = garanti(party.find((h) => h.id === d.sourceId), d.sourceId, 'visiteur visé');
      return {
        porteur, groupes: groupesDeSource(sourceCombattant(visiteur), cat),
        decl: { kind: d.type, sourceId: d.sourceId, sourceName: nomDe(visiteur), indice: d.indice ?? 0, cible: d.cible },
        icon: cibleLabel(d.type, cat)?.icon ?? 'drapeau/peur',
        label: libelleDePsy(d.type, d.cible, nomDIndividu(get()), cat),
      };
    });
  });
}

/** Les héros que Peur ou Terreur peut atteindre : vivants, non immunisés (`isPsychImmune`). */
export const exposesALaPsychologie = (heroes: readonly Combatant[], cat: Catalogue = catalogueDuProcessus()): Combatant[] =>
  heroes.filter((h) => !h.dead && !isPsychImmune(h, undefined, cat));

/** Ouvre la bande des Tests de Calme pour une source de PEUR/TERREUR SCÉNIQUE (Effet d'auteur
 *  `inflictPsychology` — apparition, présage, vision d'horreur), sur la MÊME machinerie que
 *  `openEncounterPsych` (applier `'psychologieDeRencontre'` partagé) — `sceneFearSources`/`psychologieDeRencontre` restent
 *  réservés aux PNJ de la scène (Peur/Terreur EXCLUES hors combat par design, cf. `engine/encounterPsych` :
 *  cet Effet est le seul déclencheur volontaire de l'auteur, pas une ré-activation automatique). `propre` : la Difficulté
 *  que dit l'auteur, et ce qu'il ajoute à l'échec. No-op en
 *  combat ou si une cascade est déjà ouverte. */
export function openScriptedPsych(get: Get, set: Set, kind: Extract<Effect, { type: 'inflictPsychology' }>['kind'], indice: number, label: string, heroes: Combatant[], propre: Pick<PsychBandDecl, 'difficulty' | 'echec'> = {}): void {
  const s = get();
  if (s.battle || s.pendingCascade) return;
  const sourceId = `scripted:${label}`;
  const decl: PsychBandDecl = { kind, sourceId, sourceName: dataLabel(label), indice, ...propre };
  const dues: PsychDue[] = [];
  for (const hero of exposesALaPsychologie(heroes, s.catalogue)) {
    dues.push({
      porteur: hero, decl, groupes: [],
      icon: kind === PSY.terreur ? 'creature/hurlement' : 'drapeau/peur',
      label: stepDetail(stepPsych(kind, indice), dataLabel(label)),
    });
  }
  const steps = psychBands(get, s.catalogue)(aJouer(get, set, dues));
  if (!steps.length) return;
  startCascade(get, set, { title: t('fenetre.sangFroid'), icon: 'drapeau/peur', purpose: 'test', steps });
}

/** Applique à `hero` les conséquences de la branche `outcome` du Test de Psychologie `stake` (`psychBranchOps`), sous
 *  l'issue `issue` du jet (absente sans jet), la source nommée `sourceName` ; rend ce que l'application a fait. SEUL contexte d'application des
 *  résolveurs de combat et de rencontre. LDB 21 l.9 */
export function appliquerLaBrancheDePsychologie(get: Get, hero: Combatant, stake: PsychStake, outcome: Parameters<typeof psychBranchOps>[1], issue: IssueDeTest | undefined, sourceName: PlayerText): Applique {
  const { catalogue, forgerUnId } = get();
  return applyOps(hero, psychBranchOps(stake, outcome, catalogue), { idNeuf: forgerUnId, auteurId: null, issue, source: { kind: 'psychologie', id: stake.kind }, label: sourceName, catalogue });
}

/** Le Test de Psychologie `stake` que `hero` réussit sans le jouer, premier de sa période (`eviterLePremier`), et ce que la
 *  réussite a fait ; `null`, le Test se joue. RM 48 l.153 */
export function reussirLePremierTest(get: Get, hero: Combatant, stake: PsychStake & { indice: number; sourceName: PlayerText }, round?: number): Applique | null {
  if (!eviterLePremier(hero, { quoi: 'testDePsy', id: stake.kind }, get().catalogue)) return null;
  return appliquerLaBrancheDePsychologie(get, hero, stake, { success: true, calmeDR: stake.indice, surmontee: true, round }, undefined, stake.sourceName);
}

/** Les Tests de `dues` qui restent à jouer : chaque premier évité (`reussirLePremierTest`) est réussi sur-le-champ. */
function aJouer(get: Get, set: Set, dues: readonly PsychDue[]): PsychDue[] {
  const restent = dues.filter(({ porteur, decl }) => {
    const reussi = reussirLePremierTest(get, porteur, decl);
    if (reussi) get().ecrireAuJournal(reussi);
    return !reussi;
  });
  if (restent.length !== dues.length) set(touchActors(get()));
  return restent;
}

/**
 * Conséquence d'un Test de Calme de rencontre POUR UNE RANGÉE : applique les `GameOp` de la branche
 * réalisée (`appliquerLaBrancheDePsychologie`) dans le catalogue courant et rend ce qu'elles ont fait. La résolution kind-agnostique (`rollTest(Calme)`) est faite par `FLOWS.cascadeEnBande` ; ici on
 * ne décide que du cumul. SOURCE UNIQUE de la résolution par héros — l'applier de bande l'appelle pour
 * CHACUNE de ses rangées. La Terreur subie se mémorise par `subirLaTerreur`, sa cause lue parmi les sources
 * de la scène (`sceneFearSources`) ; elle peut ajouter son étape `cibleAcquise`.
 */
function resolvePsychRow(get: Get, set: Set, hero: Combatant, ep: PsychBandDecl, r: JetPose | EchecSansJet, immune: boolean, sansPeur: boolean): Applique {
  const cat = get().catalogue;
  const { mode } = psychResolution(ep.kind, cat);
  // LDB 17 l.59 ; LDB 21 l.56
  if (immune) return appliquerLaBrancheDePsychologie(get, hero, ep, { success: mode !== 'etendu', calmeDR: 0, surmontee: false }, undefined, ep.sourceName);
  // LDB 21 l.25 ; LDB 10 l.1047
  const pas = mode === 'etendu' ? pasDePeur(0, { ...r, isDouble: r.roll != null && isDoubleRoll(r.roll) }, ep.indice, sansPeur, cat) : undefined;
  const applique = appliquerLaBrancheDePsychologie(get, hero, ep, { success: r.success, calmeDR: pas?.calmeDR, surmontee: pas?.surmontee, sansPeur }, issueDeTest(r, { requis: 0 }, cat), ep.sourceName);
  const phobie = mode === 'terreur' ? subirLaTerreur(get, set, hero, applique, sceneFearSources(get(), null).find((n) => n.id === ep.sourceId)) : null;
  const propre = !r.success && ep.echec ? applyOps(hero, ep.echec, { idNeuf: get().forgerUnId, auteurId: null, issue: issueDeTest(r, { requis: 0 }, cat), source: { kind: 'psychologie', id: ep.kind }, label: ep.sourceName, catalogue: cat }) : [];
  return [...applique, ...propre, ...(phobie ? [phobie] : []), ...gesteDAccueil(get, hero, ep, r.success)];
}

/** Ce que fait au visiteur un personnage du lieu, son Calme `contenu` ou non : il le toise et se tait, ou l'insulte ; rien
 *  d'un héros, engagé ou en réserve. LDB 21 l.9, l.21, l.50 */
function gesteDAccueil(get: Get, porteur: Combatant, ep: PsychBandDecl, contenu: boolean): Applique {
  if (placeDuHeros(get(), porteur.id)) return [];
  const visiteur = garanti(get().party.find((h) => h.id === ep.sourceId), ep.sourceId, 'visiteur visé');
  return [entreeDeGeste({ id: porteur.id, nom: nomDe(porteur) }, { verbe: contenu ? 'toiser' : 'insulter', cible: { id: visiteur.id, nom: nomDe(visiteur) } })];
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['psychologieDeRencontre'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** Applier de BANDE : la déclaration de règle est celle de l'ÉTAPE, la conséquence se joue RANGÉE PAR
     *  RANGÉE (résultat + Détermination du porteur), et chaque verdict reste SUR SA rangée (le portrait
     *  attribue) — jamais un agrégat (`aggregate:'none'`). */
    psychologieDeRencontre: (get, set, step) => {
      const ep = step.psychologieDeRencontre;
      if (!ep || !step.participants) return;
      for (const part of step.participants) {
        const hero = porteurParId(get(), part.id);
        if (!hero || !part.result) { part.outcome = []; continue; }
        for (const l of denouerLaRangee(part, resolvePsychRow(get, set, hero, ep, part.result, !!part.immune, !!part.meta?.sansPeur))) get().ecrireAuJournal(l.entree);
        if (reserveDuHeros(get(), hero.id)) {
          const sortis: Applique = [];
          set(ecrireActeur(get(), [hero.id], (h) => horsDeLaScene(h, sortis, get().catalogue)));
          get().ecrireAuJournal(sortis);
        }
      }
      set(touchActors(get()));
      return {};
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  clotures: { affronterLObjetUtilise: (get, set, { heroId, objet }) => affronterLObjetUtilise(get, set, heroId, objet) },
} satisfies FragmentDeTables;
