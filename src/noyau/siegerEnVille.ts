/**
 * PESER ET SIÉGER DANS UNE VILLE (MyEdO/game#7769, MyEdO/game#7791) : un héros gagne une voix par le Charme, l'Intimidation, un
 * pot-de-vin ou un mensonge, ou plusieurs d'un discours ; il brigue un siège de son conseil, y vote et y propose une affaire ; il perd son siège quand il meurt, quitte la partie, ou que la rue se soulève. Le seigneur du
 * lieu, s'il est de la partie, tranche seul. EERC 100 l.63 ; LDB 09 l.91-93, l.539 ; CRB 028 l.36-38 ; EERC 102 l.17 ; EDO 74 l.9-16 ; MSR 22 l.21
 */
import type { EtatDeVille } from './etatDesCompagnies';
import type { Get, Set } from './flowTypes';
import type { IdDAffaireDeVille, IdDeCompagnie, IdDeDeliberation, IdDeHerosPlace, IdDeSiege, IdDeVoix, IdDIssue } from './designations';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import type { CascadeStep } from './pendings/cascade';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { TestResult, CeQueTeste } from '../engine/tests';
import { DIFFICULTE_PAR_DEFAUT, type Combatant, type EffectSource } from '../engine/types';
import { SEIGNEUR, type Gouvernement, type Siege } from '../data/schemas/grammaire/gouvernement';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { effectTableDie, findEffectTableById } from '../data/schemas/catalogue/effectTables';
import { derivedStake, stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { deDeReactionAuStatut } from '../data/schemas/catalogue/social';
import { dataLabel } from '../data/schemas/dataLabel';
import { catalogueDu } from '../engine/catalogueDu';
import { MINUTES_PER_DAY } from '../engine/clock';
import { accord, issuePreferee, personnesAGagner, poidsDuSiege, STATUT_D_UN_CONSEILLER, STATUT_D_UN_SEIGNEUR } from '../engine/gouvernement';
import { jaugesDuPorteur } from '../engine/jauges';
import { nomDe } from '../engine/nom';
import { incomingTestLines } from '../engine/ops/passifs';
import { auditoireGagne, foisLeRevenu, INTEGRITE, integriteDe } from '../engine/persuasion';
import { testDeRegle } from '../engine/reglesChiffrees';
import { entreeDeSansObjet } from '../engine/journal';
import { reactionAuStatutDe, statusMeets, statutTenu, type IssueDeReaction } from '../engine/social';
import { findTableEntry } from '../engine/tables';
import { talentQuiDispense, testSansOpposition } from '../engine/talentsPossedes';
import { cibleBrute, easeDifficulty, estJete, evaluateTest } from '../engine/tests';
import { palierDuJet } from '../engine/paliersDeTest';
import { enPieces, gainDeStatut, toBrass, type Status } from '../engine/money';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { tableTotale } from '../lib/tableTotale';
import { payerLePrix, prixDeLEtape, refusDuPrix, resoudreLePrix, type PrixResolu } from './bourseFlow';
import { oppositionDeLEtape } from './jetDeLEtape';
import { lignesDuStatut, reactionAuStatutActive } from './effets/feuille';
import { compagnieParId, effectifDeLaCompagnie, placeDuHeros } from './compagnies';
import { refuserGeste } from './refusVisible';
import { deEnSilence, dieStep } from './etapesSansTest';
import { idDansLaSequence, monoStep, openChoice, openSequence } from './rollSeam';
import { entrepris } from './gardesDuTest';
import { offreDesOptions, optionPrise, ouiOuNon } from './noeudDeChoix';
import { conditionsTenues } from './soldeDuJet';
import { jetSansPorteur } from './testSansFenetre';
import {
  affairesAProposer,
  deliberationDe,
  ecrireLaVille,
  gouvernementEnPlace,
  gouvernementJoue,
  siegeDeLElection,
  siegeDuHeros,
  siegesTenus,
  tenueParLaPartie,
  villeDe,
  type Deliberation,
  type VilleEnJeu,
} from './villes';
import { designeLeLieu, placeById } from './worldMap';
import type { GestesDe } from './classesDesActions';

/** La règle qui pèse sur une voix, enjeu de son Test. EERC 100 l.63 */
export const REGLE_DES_VOIX = { kind: 'regle', id: 'peser-sur-un-conseil' } as const satisfies EffectSource;
/** La règle du discours, qui s'adresse à toutes les voix. LDB 09 l.91-93 */
const REGLE_DU_DISCOURS = { kind: 'regle', id: 'parler-en-public' } as const satisfies EffectSource;
/** Les façons de peser sur une voix : les Tests de la règle. EERC 100 l.63 ; LDB 09 l.539 ; CRB 028 l.38 */
export const FACONS_DE_PESER = ['charme', 'intimidation', 'subornation', 'mensonge'] as const;
export type FaconDePeser = (typeof FACONS_DE_PESER)[number];
/** Les façons que chaque tentative essuyée durcit. EERC 100 l.63 */
const FACONS_QUI_LASSENT: readonly (FaconDePeser | 'discours')[] = ['charme', 'intimidation', 'discours'];
/** Ce que valent une Caractéristique et une Compétence d'un notable. Valeurs maison ; LDB 09 l.91 */
const VALEURS_D_UN_NOTABLE = { caracteristique: 35, competence: 45 } as const;

/** Les tentatives au bout desquelles une voix est hostile, et n'écoute plus. Valeur maison. EERC 100 l.63 */
export const TENTATIVES_AVANT_L_HOSTILITE = 4;
/** Le délai de l'élection d'un siège et celui entre deux propositions d'un même élu, en jours. Valeurs maison.
 *  EDO 74 l.9 ; MSR 22 l.21 */
const DELAI_D_UNE_ELECTION = 16;
const DELAI_ENTRE_PROPOSITIONS = 32;
/** L'humeur des habitants au-dessous de laquelle un élu de la partie remet son siège en jeu. Valeur maison. EERC 108 l.17-23 */
const HUMEUR_QUI_DESTITUE = 25;

/** Où un héros de la partie agit dans une ville : son lieu et son gouvernement, ou ce qui le lui refuse. */
type AuConseil = { lieu: IdDeLieu; g: Gouvernement; heros: Combatant } | { refus: RaisonDuRefus };

/** Le héros `herosId` de la compagnie `id` au conseil du lieu où elle se tient. PUR. */
function auConseil(s: VilleEnJeu, id: IdDeCompagnie, herosId: string): AuConseil {
  if (s.battle) return { refus: { motif: 'tourApresLeCombat' } };
  if (s.tourDeCampagne?.rencontres.length) return { refus: { motif: 'tourRevele' } };
  const c = compagnieParId(s, id);
  if (!c) return { refus: { motif: 'compagnieHorsDeLaPartie' } };
  if (!c.position || !s.worldMap) return { refus: { motif: 'compagnieHorsCarte', compagnie: dataLabel(c.label) } };
  const heros = effectifDeLaCompagnie(s, id).find((h) => h.id === herosId && !h.dead);
  if (!heros) return { refus: { motif: 'chefAbsent', compagnie: dataLabel(c.label) } };
  const place = garanti(placeById(s.worldMap, c.position.lieu), c.position.lieu, 'lieu du conseil');
  const g = gouvernementEnPlace(s, place);
  return g ? { lieu: place.id, g, heros } : { refus: { motif: 'sansConseil' } };
}

/** Qui a l'intégrité `rangee` se laisse-t-il acheter ? DSLF 096 l.16-18 */
const sAchete = (rangee: string, cat: Catalogue): boolean => integriteDe(rangee, cat).foisLeRevenu !== undefined;

/** Ce qui refuse au héros `herosId` de peser sur la voix `voix` (un siège, ou `SEIGNEUR`) pour l'issue `issue` de la délibération `cle`,
 *  à la façon `facon` ; `null` : il s'y essaie. Une voix hostile ne prend que l'argent du prix qu'elle a dit. PUR. EERC 100 l.63 ; DSLF 096 l.13-18 */
export function refusDePeser(s: VilleEnJeu, id: IdDeCompagnie, herosId: string, cle: string, voix: string, issue: string, facon: FaconDePeser): RaisonDuRefus | null {
  const la = auConseil(s, id, herosId);
  if ('refus' in la) return la.refus;
  const d = deliberationDe(s, la.lieu, la.g, cle);
  if (!d || !d.issues.some((i) => i.id === issue)) return { motif: 'sansAffaire' };
  const joue = gouvernementJoue(s, la.lieu, la.g);
  const tenue = voix === SEIGNEUR ? !joue.seigneur || tenueParLaPartie(s, la.lieu) : !la.g.sieges.some((x) => x.id === voix) || !joue.sieges.some((x) => x.id === voix);
  if (tenue) return { motif: 'voixSansPrise' };
  if ((voix === SEIGNEUR ? d.duSeigneur : d.positions[voix]) === issue) return { motif: 'voixAcquise' };
  const { tentatives, percees } = villeDe(s, la.lieu);
  const percee = facon === 'subornation' ? percees?.[voix] : undefined;
  if (percee && !sAchete(percee.integrite, catalogueDu(s))) return { motif: 'voixIncorruptible' };
  if (percee?.revenu !== undefined) return null;
  return (tentatives?.[voix] ?? 0) >= TENTATIVES_AVANT_L_HOSTILITE ? { motif: 'voixHostile' } : null;
}

/** Les voix qui écoutent un discours pour l'issue `issue` de la délibération `d` : celles qui pèsent et n'en sont pas encore, ni héros de la
 *  partie, ni hostiles, et combien de `personnes` il faut en gagner ; les moins lasses d'abord, puis celles que l'issue contrarie le moins. PUR. LDB 09 l.91 */
export function auditoireDe(s: VilleEnJeu, lieu: IdDeLieu, g: Gouvernement, d: Deliberation, issue: string): { id: string; lassitude: number; penche: string | undefined; personnes: number }[] {
  const { sieges, seigneur } = gouvernementJoue(s, lieu, g);
  const { tentatives = {} } = villeDe(s, lieu);
  const visee = garanti(d.issues.find((i) => i.id === issue), issue, 'issue défendue');
  return [
    ...(seigneur && !seigneur.absent && seigneur.seuil === undefined && !tenueParLaPartie(s, lieu) ? [{ id: SEIGNEUR, personnes: 1, penchants: seigneur.penchants, penche: d.duSeigneur ?? issuePreferee(seigneur.penchants, d.issues) }] : []),
    ...sieges.filter((x) => poidsDuSiege(x) > 0 && g.sieges.some((y) => y.id === x.id)).map((x) => ({ id: x.id, personnes: personnesAGagner(x), penchants: x.penchants, penche: d.positions[x.id] })),
  ].map(({ penchants, ...x }) => ({ ...x, accord: accord(penchants, visee), lassitude: tentatives[x.id] ?? 0 }))
    .filter((x) => x.penche !== issue && x.lassitude < TENTATIVES_AVANT_L_HOSTILITE)
    .sort((a, b) => a.lassitude - b.lassitude || b.accord - a.accord)
    .map(({ accord: _a, ...x }) => x);
}

/** Ce qui refuse au héros `herosId` de parler devant tout le conseil pour l'issue `issue` de la délibération `cle` ; `null` : il parle. PUR. LDB 09 l.91 */
export function refusDeParler(s: VilleEnJeu, id: IdDeCompagnie, herosId: string, cle: string, issue: string): RaisonDuRefus | null {
  const la = auConseil(s, id, herosId);
  if ('refus' in la) return la.refus;
  const d = deliberationDe(s, la.lieu, la.g, cle);
  if (!d || !d.issues.some((i) => i.id === issue)) return { motif: 'sansAffaire' };
  return auditoireDe(s, la.lieu, la.g, d, issue).length ? null : { motif: 'salleAcquise' };
}

/** Ce qui refuse au héros `herosId` de voter l'issue `issue` de la délibération `cle` ; `null` : il vote, de son siège, ou tranche en
 *  seigneur du lieu. PUR. EERC 102 l.17 */
export function refusDeVoter(s: VilleEnJeu, id: IdDeCompagnie, herosId: string, cle: string, issue: string): RaisonDuRefus | null {
  const la = auConseil(s, id, herosId);
  if ('refus' in la) return la.refus;
  const d = deliberationDe(s, la.lieu, la.g, cle);
  if (!d || !d.issues.some((i) => i.id === issue)) return { motif: 'sansAffaire' };
  const siege = siegeDuHeros(s, la.lieu, herosId);
  if (tenueParLaPartie(s, la.lieu, id)) return null;
  return siege === undefined || d.candidat === herosId ? { motif: 'sansVoixAuConseil' } : null;
}

/** Les places du siège `siege` que des héros peuvent encore prendre : il se pourvoit par un choix, et vote. PUR. MSR 22 l.21 */
export const placesLibres = (s: VilleEnJeu, lieu: IdDeLieu, siege: Siege): number =>
  (siege.sansVote || siege.pourvu === 'fonction' || siege.pourvu === undefined ? 0 : (siege.poids ?? 1) - siegesTenus(s, lieu, siege.id).length);

/** Ce qui refuse au héros `herosId` de briguer le siège `siege` ; `null` : l'élection s'ouvre. PUR. MSR 22 l.21 ; EDO 74 l.9-13 */
export function refusDeBriguer(s: VilleEnJeu, id: IdDeCompagnie, herosId: string, siege: string): RaisonDuRefus | null {
  const la = auConseil(s, id, herosId);
  if ('refus' in la) return la.refus;
  const vise = la.g.sieges.find((x) => x.id === siege);
  if (siegeDuHeros(s, la.lieu, herosId) !== undefined) return { motif: 'dejaAuConseil' };
  if (!vise || placesLibres(s, la.lieu, vise) <= 0) return { motif: 'siegeFerme' };
  const { scrutins = {} } = villeDe(s, la.lieu);
  if (scrutins[siege] || Object.values(scrutins).some((x) => x.candidat.id === herosId)) return { motif: 'electionOuverte' };
  const { ouvertA } = vise;
  const classe = entreeDe('careers', la.heros.career, catalogueDu(s))?.class.id;
  if (ouvertA && !ouvertA.some((c) => c.id === classe)) return { motif: 'siegeDUneAutreClasse', classes: ouvertA.map((c) => c.id) };
  return statusMeets(statutTenu(la.heros, catalogueDu(s)), STATUT_D_UN_CONSEILLER) ? null : { motif: 'statutTropBas', statut: STATUT_D_UN_CONSEILLER };
}

/** Ce qui refuse au héros `herosId` de proposer l'affaire `affaire`, dont il défend l'issue `issue` ; `null` : le conseil l'aura à trancher. Seule une affaire qui ne naît pas
 *  d'elle-même se propose. PUR. EDO 74 l.9 */
export function refusDeProposer(s: VilleEnJeu, id: IdDeCompagnie, herosId: string, affaire: string, issue: string): RaisonDuRefus | null {
  const la = auConseil(s, id, herosId);
  if ('refus' in la) return la.refus;
  const seigneur = tenueParLaPartie(s, la.lieu, id);
  if (!seigneur && siegeDuHeros(s, la.lieu, herosId) === undefined) return { motif: 'sansVoixAuConseil' };
  const visee = affairesAProposer(s).find((a) => a.id === affaire);
  const { affaires, proposition = -Infinity } = villeDe(s, la.lieu);
  if (!visee || affaires?.[affaire] || !visee.issues.some((i) => i.id === issue)) return { motif: 'sansAffaire' };
  return !seigneur && s.gameTime < proposition + DELAI_ENTRE_PROPOSITIONS * MINUTES_PER_DAY ? { motif: 'propositionRecente' } : null;
}

/** Écrit la position `issue` de la voix `voix` à la délibération `cle` du lieu `lieu`. */
function direLaVoix(get: Get, set: Set, lieu: IdDeLieu, cle: string, voix: string, issue: string): void {
  ecrireLaVille(get, set, lieu, (v) => {
    const avec = <D extends { readonly dites?: Readonly<Record<string, string>> }>(d: D): D => ({ ...d, dites: { ...d.dites, [voix]: issue } });
    const siege = siegeDeLElection(cle);
    const affaire = v.affaires?.[cle], scrutin = siege === undefined ? undefined : v.scrutins?.[siege];
    return affaire ? { ...v, affaires: { ...v.affaires, [cle]: avec(affaire) } } : scrutin ? { ...v, scrutins: { ...v.scrutins, [siege!]: avec(scrutin) } } : v;
  });
}

/** Ce que tente un héros au conseil : l'issue qu'il défend, la façon, et la voix visée, `null` : toute la salle. */
type Persuasion = { deliberation: string; issue: string } & ({ voix: string; facon: FaconDePeser } | { voix: null; facon: 'discours' });

/** Le nom de la voix `voix` au gouvernement `g`, sinon le sien. */
const nomDeLaVoix = (g: Gouvernement, voix: string | null) => dataLabel((voix === SEIGNEUR ? g.seigneur?.label : g.sieges.find((x) => x.id === voix)?.label) ?? g.label);

/** Le Statut de la voix `voix`, d'un conseiller sans elle. */
const statutDeLaVoix = (voix: string | null): Status => (voix === SEIGNEUR ? STATUT_D_UN_SEIGNEUR : STATUT_D_UN_CONSEILLER);

/** Le Test de la façon `facon`. EERC 100 l.63 ; LDB 09 l.91 */
const testDeLaFacon = (facon: Persuasion['facon'], cat: Catalogue) =>
  (facon === 'discours' ? testDeRegle(REGLE_DU_DISCOURS.id, 'conseil', cat) : testDeRegle(REGLE_DES_VOIX.id, facon, cat));

/** Ce que rencontre la persuasion `p` : le Test de sa façon, qui l'écoute quand elle vise la salle, et le Test face au Statut de la voix, ou du
 *  plus haut placé de la salle. LDB 08 l.57 ; LDB 09 l.91 */
function rencontre(s: VilleEnJeu, lieu: IdDeLieu, g: Gouvernement, { deliberation, voix, issue, facon }: Persuasion) {
  const d = voix === null ? deliberationDe(s, lieu, g, deliberation) : undefined;
  const salle = d ? auditoireDe(s, lieu, g, d, issue) : [];
  const test = testDeLaFacon(facon, catalogueDu(s));
  const enFace = voix ?? salle.find((x) => x.id === SEIGNEUR)?.id ?? null;
  return { salle, test, face: { skill: test.skill, vsStatus: statutDeLaVoix(enFace) } };
}

/** Ce qui s'oppose au Test de la persuasion `p` : l'Intuition de qui l'on trompe, la Force Mentale d'une salle où une voix défend une autre
 *  issue, le Calme de toute salle au cœur 5e ; `null` : rien. CRB 028 l.36-38 ; LDB 09 l.91 ; LDB 10 l.792 */
export function oppositionAuConseil(s: VilleEnJeu, lieu: IdDeLieu, g: Gouvernement, heros: Combatant, p: Persuasion): { valeur: number; test: CeQueTeste } | null {
  const { salle, test: { opposed, siReticente, skill, contexte } } = rencontre(s, lieu, g, p);
  if (!opposed || (siReticente && !salle.some((x) => x.penche !== undefined))) return null;
  if (testSansOpposition(heros, { skill, contexte }, conditionsTenues(s), catalogueDu(s))) return null;
  const teste: CeQueTeste = opposed.attackerSkill ? { skill: opposed.attackerSkill } : { characteristic: opposed.attacker };
  const { surLaCible } = incomingTestLines(heros, { ...teste, contexte }, s.scene?.environment, catalogueDu(s));
  return { valeur: Math.max(0, VALEURS_D_UN_NOTABLE[opposed.attackerSkill ? 'competence' : 'caracteristique'] + surLaCible.reduce((n, l) => n + l.value, 0)), test: teste };
}

/** Le Test du héros `heros` pour la persuasion `p`, contre le jet `aT` de `oppose` : d'un cran plus dur à chaque tentative qu'a essuyée la voix,
 *  ou la moins lasse de la salle, quand la façon lasse, et sous l'écart de leurs Statuts. EERC 100 l.63 ; LDB 09 l.91 ; LDB 08 l.57-73 */
export function etapeDeLaVoix(s: VilleEnJeu, lieu: IdDeLieu, g: Gouvernement, heros: Combatant, p: Persuasion, contre?: { aT: TestResult; test: CeQueTeste }, reaction?: IssueDeReaction) {
  const cat = catalogueDu(s);
  const { deliberation, voix, issue, facon } = p;
  const { salle, test, face } = rencontre(s, lieu, g, p);
  const lassitude = !FACONS_QUI_LASSENT.includes(facon) ? 0 : (voix === null ? salle[0]?.lassitude : villeDe(s, lieu).tentatives?.[voix]) ?? 0;
  const { mods, modsDR, sources } = lignesDuStatut(s, { lieu }, heros, { ...face, monde: undefined, reaction }, cat);
  return garanti(monoStep({
    id: `voix-${lieu}-${voix ?? facon}`, kind: 'voix', label: nomDeLaVoix(g, voix), actor: heros, difficulty: easeDifficulty(test.difficulty, -lassitude),
    ligne: { test: face, surLaCible: mods, surLeDR: modsDR, sources, whenHolds: conditionsTenues(s) }, ...(test.contexte ? { contexte: test.contexte } : {}), stake: derivedStake(voix === null ? REGLE_DU_DISCOURS : REGLE_DES_VOIX, cat),
    meta: {
      lieu, deliberation, decision: issue, facon, ...(voix === null ? {} : { voix }),
      ...(contre ? { opposed: { ...contre, attackerName: nomDeLaVoix(g, voix), difficulty: DIFFICULTE_PAR_DEFAUT, defenderMustWin: test.opposed?.defenderMustWin } } : {}),
    },
  }, cat), facon, 'Test au conseil');
}

/** Le Talent qui dispense `heros` du Test de la façon `facon`. CRB 021 l.93 */
export function dispenseAuConseil(s: VilleEnJeu, heros: Combatant, facon: Persuasion['facon']): string | undefined {
  const cat = catalogueDu(s);
  const { skill, contexte, difficulty } = testDeLaFacon(facon, cat);
  return talentQuiDispense(heros, { skill, contexte }, difficulty, conditionsTenues(s), cat);
}

/** Ouvre le Test de la persuasion `p`, le jet qui s'y oppose déjà tombé ; un prix déjà dit s'offre sans Test, comme à qui en est dispensé.
 *  LDB 12 l.160 ; CRB 021 l.93 */
function tenterDeConvaincre(get: Get, set: Set, la: Extract<AuConseil, { lieu: unknown }>, p: Persuasion): void {
  const s = get();
  const { lieu, g, heros } = la;
  if (p.facon === 'subornation') {
    const talent = dispenseAuConseil(s, heros, p.facon);
    const dit = villeDe(s, lieu).percees?.[p.voix]?.revenu !== undefined;
    if (talent && !dit) s.ecrireAuJournal([entreeDeSansObjet(nomDe(heros), { motif: 'dispenseDuTest', talent })]);
    if (talent || dit) return percerLaVoix(get, set, { ...la, ...p }, true);
  }
  const cat = catalogueDu(s);
  const deLaReaction = reactionAuStatutActive(rencontre(s, lieu, g, p).face, cat) ? dieStep({
    id: idDansLaSequence(get, `voix-reaction-${lieu}-${p.voix ?? p.facon}`, 'test'), kind: 'voix-reaction', worldOwner: true, icon: 'navigation/des',
    label: t('step.reactionAuStatut'), spec: deDeReactionAuStatut(cat), stake: stakeRef('flux', 'reaction-de-l-interlocuteur', undefined, cat),
    meta: { lieu, deliberation: p.deliberation, decision: p.issue, facon: p.facon, heroId: heros.id, ...(p.voix === null ? {} : { voix: p.voix }) },
  }) : undefined;
  openSequence(get, set, { title: dataLabel(g.label), purpose: 'test', steps: [deLaReaction ?? etapeOpposee(get, la, p)] });
}

/** Le Test de la persuasion `p`, le jet qui s'y oppose tombé. LDB 12 l.160 */
function etapeOpposee(get: Get, { lieu, g, heros }: Pick<Approche, 'lieu' | 'g' | 'heros'>, p: Persuasion, reaction?: IssueDeReaction) {
  const s = get();
  const oppose = oppositionAuConseil(s, lieu, g, heros, p);
  const contre = oppose ? { test: oppose.test, aT: { ...jetSansPorteur(get, oppose.test, oppose.valeur, DIFFICULTE_PAR_DEFAUT), base: oppose.valeur } } : undefined;
  return etapeDeLaVoix(s, lieu, g, heros, p, contre, reaction);
}

/** Les actions que `creerActionsDuConseil` joue. */
export interface ActionsDuConseil {
  /** Le héros `herosPlaceId` de la compagnie `compagnie` tente de gagner la voix `voix` (un siège, ou le seigneur) à l'issue `issue` de la
   *  délibération `deliberation` du lieu où elle se tient, par un Test de Charme ou d'Intimidation (noyau/siegerEnVille). Refus DIT
   *  (`refusDePeser`). EERC 100 l.63 ; MyEdO/game#7769 */
  peserSurUneVoix: (compagnie: IdDeCompagnie, herosPlaceId: IdDeHerosPlace, deliberation: IdDeDeliberation, voix: IdDeVoix, issue: IdDIssue, facon: FaconDePeser) => void;
  parlerAuConseil: (compagnie: IdDeCompagnie, herosPlaceId: IdDeHerosPlace, deliberation: IdDeDeliberation, issue: IdDIssue) => void;
  /** Le héros vote l'issue `issue` de la délibération `deliberation`, de son siège, ou en seigneur du lieu. Refus DIT (`refusDeVoter`). EERC 102 l.17 ;
   *  MyEdO/game#7769 */
  voterAuConseil: (compagnie: IdDeCompagnie, herosPlaceId: IdDeHerosPlace, deliberation: IdDeDeliberation, issue: IdDIssue) => void;
  /** Le héros se présente au siège `placeVisee` : l'élection s'ouvre. Refus DIT (`refusDeBriguer`). MSR 22 l.21 ; MyEdO/game#7769 */
  briguerUnSiege: (compagnie: IdDeCompagnie, herosPlaceId: IdDeHerosPlace, placeVisee: IdDeSiege) => void;
  /** Le héros qui siège, ou le seigneur du lieu, propose au conseil l'affaire `affaire` du catalogue, et y défend l'issue `issue`. Refus DIT (`refusDeProposer`). EDO 74 l.9 ;
   *  MyEdO/game#7769 */
  proposerUneAffaire: (compagnie: IdDeCompagnie, herosPlaceId: IdDeHerosPlace, affaire: IdDAffaireDeVille, issue: IdDIssue) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  peserSurUneVoix: { classe: 'invité', qui: 'herosArg1' },
  parlerAuConseil: { classe: 'invité', qui: 'herosArg1' },
  voterAuConseil: { classe: 'invité', qui: 'herosArg1' },
  briguerUnSiege: { classe: 'invité', qui: 'herosArg1' },
  proposerUneAffaire: { classe: 'invité', qui: 'herosArg1' },
} as const satisfies GestesDe<ActionsDuConseil>;

/** Les verbes d'un héros au conseil d'une ville. */
export function creerActionsDuConseil(get: Get, set: Set) {
  return {
    peserSurUneVoix: (compagnie: IdDeCompagnie, herosPlaceId: IdDeHerosPlace, deliberation: IdDeDeliberation, voix: IdDeVoix, issue: IdDIssue, facon: FaconDePeser) => {
      const s = get();
      const refus = refusDePeser(s, compagnie, herosPlaceId, deliberation, voix, issue, facon);
      if (refus) return void refuserGeste(get, set, refus);
      tenterDeConvaincre(get, set, auConseil(s, compagnie, herosPlaceId) as Extract<AuConseil, { lieu: unknown }>, { deliberation, voix, issue, facon });
    },
    parlerAuConseil: (compagnie: IdDeCompagnie, herosPlaceId: IdDeHerosPlace, deliberation: IdDeDeliberation, issue: IdDIssue) => {
      const s = get();
      const refus = refusDeParler(s, compagnie, herosPlaceId, deliberation, issue);
      if (refus) return void refuserGeste(get, set, refus);
      tenterDeConvaincre(get, set, auConseil(s, compagnie, herosPlaceId) as Extract<AuConseil, { lieu: unknown }>, { deliberation, voix: null, issue, facon: 'discours' });
    },
    voterAuConseil: (compagnie: IdDeCompagnie, herosPlaceId: IdDeHerosPlace, deliberation: IdDeDeliberation, issue: IdDIssue) => {
      const s = get();
      const refus = refusDeVoter(s, compagnie, herosPlaceId, deliberation, issue);
      if (refus) return void refuserGeste(get, set, refus);
      const { lieu } = auConseil(s, compagnie, herosPlaceId) as Extract<AuConseil, { lieu: unknown }>;
      direLaVoix(get, set, lieu, deliberation, tenueParLaPartie(s, lieu, compagnie) ? SEIGNEUR : herosPlaceId, issue);
    },
    briguerUnSiege: (compagnie: IdDeCompagnie, herosPlaceId: IdDeHerosPlace, placeVisee: IdDeSiege) => {
      const s = get();
      const refus = refusDeBriguer(s, compagnie, herosPlaceId, placeVisee);
      if (refus) return void refuserGeste(get, set, refus);
      const { lieu } = auConseil(s, compagnie, herosPlaceId) as Extract<AuConseil, { lieu: unknown }>;
      ouvrirLeScrutin(get, set, lieu, placeVisee, herosPlaceId);
    },
    proposerUneAffaire: (compagnie: IdDeCompagnie, herosPlaceId: IdDeHerosPlace, affaire: IdDAffaireDeVille, issue: IdDIssue) => {
      const s = get();
      const refus = refusDeProposer(s, compagnie, herosPlaceId, affaire, issue);
      if (refus) return void refuserGeste(get, set, refus);
      const { lieu } = auConseil(s, compagnie, herosPlaceId) as Extract<AuConseil, { lieu: unknown }>;
      const { delai } = garanti(entreeDe('affairesDeVille', affaire, catalogueDu(s)), affaire, 'affaire proposée');
      ecrireLaVille(get, set, lieu, (v) => ({ ...v, proposition: s.gameTime, affaires: { ...v.affaires, [affaire]: { echeance: s.gameTime + delai * MINUTES_PER_DAY, dites: { [tenueParLaPartie(s, lieu, compagnie) ? SEIGNEUR : herosPlaceId]: issue } } } }));
    },
  } satisfies FabriqueDuNoyau;
}

/** Ouvre l'élection au siège `siege` du lieu `lieu`, le héros `heros` pour candidat. */
const ouvrirLeScrutin = (get: Get, set: Set, lieu: IdDeLieu, siege: string, heros: string): void =>
  ecrireLaVille(get, set, lieu, (v) => ({ ...v, scrutins: { ...v.scrutins, [siege]: { echeance: get().gameTime + DELAI_D_UNE_ELECTION * MINUTES_PER_DAY, candidat: { id: heros } } } }));

/** Les voix `voix` essuient une tentative de plus ; `hostiles` : elles n'écoutent plus. EERC 100 l.63 */
const lasser = (get: Get, set: Set, lieu: IdDeLieu, voix: readonly string[], hostiles = false): void =>
  ecrireLaVille(get, set, lieu, (v) => ({ ...v, tentatives: { ...v.tentatives,
    ...tableTotale(voix, (x) => hostiles ? TENTATIVES_AVANT_L_HOSTILITE : Math.min(TENTATIVES_AVANT_L_HOSTILITE, (v.tentatives?.[x] ?? 0) + 1)) } }));

/** Un héros devant la voix `voix`, absente devant toute la salle, et ce qu'il y défend. */
interface Approche { lieu: IdDeLieu; g: Gouvernement; heros: Combatant; deliberation: string; issue: string; voix?: string | undefined }

/** Ce que porte l'étape `step` d'une persuasion ; `undefined` : le lieu n'a plus de conseil. */
function persuasionDe(get: Get, step: CascadeStep): Approche | undefined {
  const place = garanti(get().worldMap!.places.find((p) => p.id === step.meta?.lieu), step.id, 'lieu du conseil');
  const g = gouvernementEnPlace(get(), place);
  const deliberation = garanti(step.meta?.deliberation, step.id, 'délibération'), issue = garanti(step.meta?.decision, step.id, 'issue défendue');
  const heros = garanti(placeDuHeros(get(), garanti(step.actorId ?? step.meta?.heroId, step.id, 'héros au conseil')), step.id, 'héros au conseil').heros;
  return g ? { lieu: place.id, g, deliberation, issue, heros, voix: step.meta?.voix } : undefined;
}

/** Le Test au conseil tombé : réussi, la voix soutient l'issue, ou se laisse percer, et un discours en gagne autant qu'il porte ; raté ou non,
 *  qui l'écoutait se lasse. Un mensonge démasqué, ou un discours stupéfiant de maladresse, rend hostile ; cru, il ne lasse pas ; un
 *  pot-de-vin deviné lasse ; une égalité parfaite ne fait rien. LDB 12 l.160 ;
 *  EERC 100 l.63 ; LDB 09 l.91-93, l.539 ; CRB 028 l.36-38 ; DSLF 096 l.22-28 */
function gagnerLaVoix(get: Get, set: Set, step: CascadeStep): void {
  const la = persuasionDe(get, step);
  if (!la) return;
  const { lieu, g, deliberation, issue, heros, voix } = la;
  const { catalogue } = get();
  const jet = garanti(step.result, step.id, 'jet au conseil');
  if (estJete(jet) && jet.statuQuo) return;
  if (voix === undefined) {
    const d = deliberationDe(get(), lieu, g, deliberation);
    const salle = d ? auditoireDe(get(), lieu, g, d, issue) : [];
    const jete = estJete(jet) ? jet : undefined;
    const maladroit = jete !== undefined && !evaluateTest(jete.roll, cibleBrute(jete), undefined, undefined, catalogue).success && palierDuJet(jete.sl, jete.roll, catalogue) === 'stupefiant';
    lasser(get, set, lieu, salle.map((x) => x.id), maladroit);
    let gagnees = jet.success && jete ? auditoireGagne(heros, oppositionDeLEtape(step, jete, catalogue)?.netSL ?? jete.sl, catalogue) : 0;
    for (const { id, personnes } of salle) {
      if (personnes > gagnees) continue;
      gagnees -= personnes;
      direLaVoix(get, set, lieu, deliberation, id, issue);
    }
    return;
  }
  if (step.meta?.facon === 'subornation') {
    if (jet.success) percerLaVoix(get, set, { ...la, voix }, jet.sl >= 1);
    else if (jet.sl <= -1) lasser(get, set, lieu, [voix]);
    return;
  }
  const mensonge = step.meta?.facon === 'mensonge';
  if (!mensonge || !jet.success) lasser(get, set, lieu, [voix], mensonge);
  if (jet.success) direLaVoix(get, set, lieu, deliberation, voix, issue);
}

type FaceAUneVoix = Approche & { voix: string };

/** Le prix de la voix percée que `la` approche, celui de la majorité d'un siège à plusieurs, tel que son héros le négocie ; `null` : elle ne l'a pas dit. PUR. LDB 09 l.539 ; DSLF 096 l.7-18 */
export function prixDeLaVoix(s: VilleEnJeu, { lieu, g, deliberation, issue, heros, voix }: FaceAUneVoix): PrixResolu | null {
  const { integrite, revenu } = villeDe(s, lieu).percees?.[voix] ?? {};
  if (integrite === undefined || revenu === undefined) return null;
  const visee = deliberationDe(s, lieu, g, deliberation)?.issues.find((i) => i.id === issue);
  const siege = gouvernementJoue(s, lieu, g).sieges.find((x) => x.id === voix);
  const penchants = voix === SEIGNEUR ? g.seigneur?.penchants : siege?.penchants;
  const brass = revenu * (siege ? personnesAGagner(siege) : 1) * foisLeRevenu(integrite, visee && accord(penchants, visee) < 0 ? 'grave' : 'modere', catalogueDu(s));
  return resoudreLePrix(s, { montant: { brass }, payeur: 'heros', potDeVin: true }, heros.id);
}

/** Perce la voix que `la` approche : son intégrité, puis, `prixDit`, son revenu, chacun tiré une fois pour toutes, en silence ou par le MJ
 *  (`deEnSilence`) ; à vendre et son prix dit, elle l'offre au héros. DSLF 096 l.7-26 */
function percerLaVoix(get: Get, set: Set, la: FaceAUneVoix, prixDit: boolean): void {
  const s = get(), cat = catalogueDu(s);
  const { lieu, g, heros, voix, deliberation, issue } = la;
  const percee = villeDe(s, lieu).percees?.[voix];
  if (percee && (!prixDit || !sAchete(percee.integrite, cat))) return;
  if (percee?.revenu !== undefined) return offrirLePrix(get, set, la);
  const { tier, standing } = statutDeLaVoix(voix);
  const spec = percee ? gainDeStatut(tier, standing).de : effectTableDie(INTEGRITE, cat);
  const total = spec.n > 0 ? deEnSilence(get, spec) : spec.plus ?? 0;
  if (total !== undefined) return apprendreDeLaVoix(get, set, la, prixDit, total);
  const label = t(percee ? 'ville.potDeVin.revenu' : 'ville.potDeVin.integrite', { voix: nomDeLaVoix(g, voix) });
  const etape = dieStep({
    id: idDansLaSequence(get, `voix-percee-${lieu}-${voix}`, 'test'), kind: 'voix-percee', icon: 'navigation/des', worldOwner: true, auMJ: true, label, spec,
    meta: { lieu, deliberation, voix, decision: issue, heroId: heros.id, prixDit },
  });
  if (etape) openSequence(get, set, { title: dataLabel(g.label), purpose: 'test', steps: [etape] });
}

/** Écrit ce que le dé `total` apprend de la voix que `la` approche, son intégrité d'abord, puis son revenu, et la perce plus avant. DSLF 096 l.7-18 */
function apprendreDeLaVoix(get: Get, set: Set, la: FaceAUneVoix, prixDit: boolean, total: number): void {
  const cat = catalogueDu(get());
  const { tier, standing } = statutDeLaVoix(la.voix);
  ecrireLaVille(get, set, la.lieu, (v) => {
    const percee = v.percees?.[la.voix];
    const apprise = percee ? { ...percee, revenu: toBrass(enPieces(gainDeStatut(tier, standing).unite, total)) }
      : { integrite: garanti(findTableEntry(findEffectTableById(INTEGRITE, cat).entries, total).id, INTEGRITE, 'id de rangée') };
    return { ...v, percees: { ...v.percees, [la.voix]: apprise } };
  });
  percerLaVoix(get, set, la, prixDit);
}

/** La voix que `la` approche dit son prix, que son héros paie ou non. LDB 09 l.539 */
function offrirLePrix(get: Get, set: Set, la: FaceAUneVoix): void {
  const s = get();
  const { lieu, g, deliberation, issue, heros, voix } = la;
  const prix = garanti(prixDeLaVoix(s, la), voix, 'prix de la voix');
  const [accepter, decliner] = ouiOuNon(undefined);
  const { options: [oui, non], optionsDuChoix } = offreDesOptions([{ option: accepter, prix }, { option: decliner }], s.catalogue);
  const refus = refusDuPrix(s, prix);
  openChoice(get, set, {
    title: dataLabel(g.label), purpose: 'test', id: idDansLaSequence(get, `voix-a-vendre-${lieu}-${voix}`, 'test'), kind: 'voix-a-vendre', actorId: heros.id, label: t('ville.potDeVin.verser', { voix: nomDeLaVoix(g, voix) }),
    options: [{ ...oui, ...(refus ? { refus } : {}) }, non], defaultChoice: 'non', meta: { lieu, deliberation, voix, decision: issue, optionsDuChoix },
  });
}

/** Le pot-de-vin offert à une voix : versé, elle soutient l'issue. LDB 09 l.539 */
function acheterLaVoix(get: Get, set: Set, step: CascadeStep): void {
  const la = persuasionDe(get, step);
  const prix = prixDeLEtape(get(), optionPrise(step), step.actorId);
  if (!la || !prix) return;
  const refus = payerLePrix(get, set, prix, { libelle: t('ville.potDeVin.source') });
  if (refus) return void refuserGeste(get, set, refus);
  direLaVoix(get, set, la.lieu, la.deliberation, garanti(la.voix, step.id, 'voix achetée'), la.issue);
}

/** Les sièges des héros d'une ville au terme d'un tour, avant ses délibérations : un héros mort ou sorti de la partie perd le sien, son
 *  élection avec ; quand la rue se soulève (`HUMEUR_QUI_DESTITUE`), un élu remet le sien en jeu ; et chaque voix se lasse d'une
 *  tentative de moins. Valeurs maison. EERC 100 l.63 ; EERC 108 l.17-23 */
export function tenirLesSieges(get: Get, set: Set, lieu: IdDeLieu): void {
  const s = get();
  const la = (id: string) => {
    const place = placeDuHeros(s, id);
    return place !== undefined && !place.heros.dead;
  };
  const soulevee = jaugesDuPorteur('lieu', catalogueDu(s)).some((j) => (s.postesDesLieux[lieu]?.jauges?.[j.id]?.score ?? j.base) <= HUMEUR_QUI_DESTITUE);
  const { tenus = {}, scrutins = {}, tentatives = {} } = villeDe(s, lieu);
  const restent = Object.fromEntries(Object.entries(tenus).map(([k, l]) => [k, l.filter((h) => la(h.id))] as const).filter(([, l]) => l.length > 0));
  const ouverts = Object.fromEntries(Object.entries(scrutins).filter(([, x]) => la(x.candidat.id)));
  const lasses = Object.fromEntries(Object.entries(tentatives).map(([k, n]) => [k, n - 1] as const).filter(([, n]) => n > 0));
  if (s.villes[lieu]) ecrireLaVille(get, set, lieu, ({ tenus: _t, scrutins: _s, tentatives: _n, ...v }: EtatDeVille) => ({
    ...v, ...(Object.keys(restent).length ? { tenus: restent } : {}), ...(Object.keys(ouverts).length ? { scrutins: ouverts } : {}), ...(Object.keys(lasses).length ? { tentatives: lasses } : {}),
  }));
  if (soulevee) for (const [siege, [premier]] of Object.entries(restent)) if (!ouverts[siege]) ouvrirLeScrutin(get, set, lieu, siege, premier.id);
}

/** Le résultat de l'élection au siège `siege` : élu, le candidat y siège ; écarté, il n'y siège pas, ou plus. Fait `siege-de-ville`. */
export function pourvoirLeSiege(get: Get, set: Set, lieu: IdDeLieu, g: Gouvernement, siege: string, candidat: string, elu: boolean): void {
  const s = get();
  ecrireLaVille(get, set, lieu, ({ scrutins: { [siege]: _clos, ...scrutins } = {}, tenus: { [siege]: assis = [], ...tenus } = {}, ...v }) => {
    const autres = assis.filter((h) => h.id !== candidat);
    const apres = elu ? [...autres, { id: candidat }] : autres;
    const sieges = apres.length ? { ...tenus, [siege]: apres } : tenus;
    return { ...v, ...(Object.keys(scrutins).length ? { scrutins } : {}), ...(Object.keys(sieges).length ? { tenus: sieges } : {}) };
  });
  s.ecrireAuJournal({ sorte: 'tour', fait: {
    genre: 'siege-de-ville', numero: s.tourDeCampagne!.numero, lieu: designeLeLieu(s.worldMap, lieu), elu,
    heros: { id: candidat, nom: nomDe(garanti(placeDuHeros(s, candidat), candidat, 'candidat').heros) }, siege: { id: siege, nom: garanti(g.sieges.find((x) => x.id === siege), siege, 'siège').label },
  } });
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['voix', 'voix-reaction', 'voix-percee', 'voix-a-vendre'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** Le Test qui pèse sur une voix d'un conseil, ou sur toutes. EERC 100 l.63 ; LDB 09 l.91-93, l.539 */
    voix: entrepris((get, set, step) => gagnerLaVoix(get, set, step)),
    /** La Réaction au Statut de la voix ou de la salle, puis le Test qui s'y mesure. LDB 08 l.38-46 */
    'voix-reaction': (get, _set, step) => {
      const la = persuasionDe(get, step);
      if (!la) return;
      const { deliberation, issue, voix } = la;
      const facon = step.meta?.facon;
      const reaction = reactionAuStatutDe(garanti(step.de?.result, step.id, 'dé tombé').total, get().catalogue);
      return { insert: [etapeOpposee(get, la, voix === undefined ? { deliberation, issue, voix: null, facon: 'discours' } : { deliberation, issue, voix, facon: garanti(facon === 'discours' ? undefined : facon, step.id, 'façon de peser') }, reaction)] };
    },
    /** Le dé de l'intégrité ou du revenu d'une voix, jeté par le MJ. DSLF 096 l.7-18 */
    'voix-percee': (get, set, { id, de, meta, ...step }) => {
      const la = persuasionDe(get, { id, meta, ...step });
      if (la) apprendreDeLaVoix(get, set, { ...la, voix: garanti(la.voix, id, 'voix percée') }, meta?.prixDit === true, garanti(de?.result, id, 'dé tombé').total);
    },
    /** Le prix que demande une voix. LDB 09 l.539 */
    'voix-a-vendre': (get, set, step) => acheterLaVoix(get, set, step),
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
