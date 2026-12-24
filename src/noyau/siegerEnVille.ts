/**
 * PESER ET SIÉGER DANS UNE VILLE (MyEdO/game#7769) : un héros gagne une voix par le Charme ou l'Intimidation, brigue un siège de son
 * conseil, y vote et y propose une affaire ; il perd son siège quand il meurt, quitte la partie, ou que la rue se soulève. Le seigneur du
 * lieu, s'il est de la partie, tranche seul. EERC 100 l.63 ; EERC 102 l.17 ; EDO 10 l.27-34 ; MSR 04 l.303
 */
import type { EtatDeVille } from './etat';
import type { Get, Set } from './flowTypes';
import type { IdDAffaireDeVille, IdDeCompagnie, IdDeDeliberation, IdDeHerosPlace, IdDeSiege, IdDeVoix, IdDIssue } from './designations';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import type { CascadeStep } from './pendings';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import type { RaisonDuRefus } from '../engine/journal';
import type { Combatant, EffectSource } from '../engine/types';
import { SEIGNEUR, type Gouvernement, type Siege } from '../data/schemas/grammaire/gouvernement';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { derivedStake } from '../data/schemas/catalogue/enjeuDeCascade';
import { dataLabel } from '../data/schemas/dataLabel';
import { catalogueDu } from '../engine/catalogueDu';
import { MINUTES_PER_DAY } from '../engine/clock';
import { jaugesDuPorteur } from '../engine/jauges';
import { nomDe } from '../engine/nom';
import { testDeRegle } from '../engine/reglesChiffrees';
import { statusMeets, statutTenu } from '../engine/social';
import { easeDifficulty } from '../engine/tests';
import type { Status } from '../engine/money';
import { garanti } from '../lib/garanti';
import { compagnieParId, effectifDeLaCompagnie, placeDuHeros } from './compagnies';
import { refuserGeste } from './refusVisible';
import { monoStep, openSequence } from './rollSeam';
import {
  deliberationDe,
  ecrireLaVille,
  gouvernementEnPlace,
  gouvernementJoue,
  siegeDeLElection,
  siegeDuHeros,
  siegesTenus,
  tenueParLaPartie,
  villeDe,
  type VilleEnJeu,
} from './villes';
import { designeLeLieu, placeById } from './worldMap';

/** La règle qui pèse sur une voix, enjeu de son Test. EERC 100 l.63 */
export const REGLE_DES_VOIX = { kind: 'regle', id: 'peser-sur-un-conseil' } as const satisfies EffectSource;
/** Les façons de peser sur une voix : les Tests de la règle. EERC 100 l.63 */
export const FACONS_DE_PESER = ['charme', 'intimidation'] as const;
export type FaconDePeser = (typeof FACONS_DE_PESER)[number];

/** Les tentatives au bout desquelles une voix est hostile, et n'écoute plus. Valeur maison. EERC 100 l.63 */
export const TENTATIVES_AVANT_L_HOSTILITE = 4;
/** Le Statut qu'exige un siège, le délai de son élection et celui entre deux propositions d'un même élu, en jours. Valeurs maison.
 *  EDO 10 l.27 ; MSR 04 l.303 */
export const STATUT_D_UN_CONSEILLER: Status = { tier: 'argent', standing: 3 };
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

/** Ce qui refuse au héros `herosId` de peser sur la voix `voix` (un siège, ou `SEIGNEUR`) pour l'issue `issue` de la délibération `cle` ;
 *  `null` : il s'y essaie. PUR. EERC 100 l.63 */
export function refusDePeser(s: VilleEnJeu, id: IdDeCompagnie, herosId: string, cle: string, voix: string, issue: string): RaisonDuRefus | null {
  const la = auConseil(s, id, herosId);
  if ('refus' in la) return la.refus;
  const d = deliberationDe(s, la.lieu, la.g, cle);
  if (!d || !d.issues.some((i) => i.id === issue)) return { motif: 'sansAffaire' };
  const joue = gouvernementJoue(s, la.lieu, la.g);
  const tenue = voix === SEIGNEUR ? !joue.seigneur || tenueParLaPartie(s, la.lieu) : !la.g.sieges.some((x) => x.id === voix) || !joue.sieges.some((x) => x.id === voix);
  if (tenue) return { motif: 'voixSansPrise' };
  if ((voix === SEIGNEUR ? d.duSeigneur : d.positions[voix]) === issue) return { motif: 'voixAcquise' };
  return (villeDe(s, la.lieu, la.g).tentatives?.[voix] ?? 0) >= TENTATIVES_AVANT_L_HOSTILITE ? { motif: 'voixHostile' } : null;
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

/** Les places du siège `siege` que des héros peuvent encore prendre : il se pourvoit par un choix, et vote. PUR. MSR 04 l.303 */
export const placesLibres = (s: VilleEnJeu, lieu: IdDeLieu, siege: Siege): number =>
  (siege.sansVote || siege.pourvu === 'fonction' || siege.pourvu === undefined ? 0 : (siege.poids ?? 1) - siegesTenus(s, lieu, siege.id).length);

/** Ce qui refuse au héros `herosId` de briguer le siège `siege` ; `null` : l'élection s'ouvre. PUR. MSR 04 l.303 ; EDO 10 l.27-31 */
export function refusDeBriguer(s: VilleEnJeu, id: IdDeCompagnie, herosId: string, siege: string): RaisonDuRefus | null {
  const la = auConseil(s, id, herosId);
  if ('refus' in la) return la.refus;
  const vise = la.g.sieges.find((x) => x.id === siege);
  if (siegeDuHeros(s, la.lieu, herosId) !== undefined) return { motif: 'dejaAuConseil' };
  if (!vise || placesLibres(s, la.lieu, vise) <= 0) return { motif: 'siegeFerme' };
  const { scrutins = {} } = villeDe(s, la.lieu, la.g);
  if (scrutins[siege] || Object.values(scrutins).some((x) => x.candidat.id === herosId)) return { motif: 'electionOuverte' };
  const { ouvertA } = vise;
  const classe = entreeDe('careers', la.heros.career, catalogueDu(s))?.class.id;
  if (ouvertA && !ouvertA.some((c) => c.id === classe)) return { motif: 'siegeDUneAutreClasse', classes: ouvertA.map((c) => c.id) };
  return statusMeets(statutTenu(la.heros, catalogueDu(s)), STATUT_D_UN_CONSEILLER) ? null : { motif: 'statutTropBas', statut: STATUT_D_UN_CONSEILLER };
}

/** Ce qui refuse au héros `herosId` de proposer l'affaire `affaire`, dont il défend l'issue `issue` ; `null` : le conseil l'aura à trancher. Seule une affaire qui ne naît pas
 *  d'elle-même se propose. PUR. EDO 10 l.27 */
export function refusDeProposer(s: VilleEnJeu, id: IdDeCompagnie, herosId: string, affaire: string, issue: string): RaisonDuRefus | null {
  const la = auConseil(s, id, herosId);
  if ('refus' in la) return la.refus;
  const seigneur = tenueParLaPartie(s, la.lieu, id);
  if (!seigneur && siegeDuHeros(s, la.lieu, herosId) === undefined) return { motif: 'sansVoixAuConseil' };
  const visee = entreeDe('affairesDeVille', affaire, catalogueDu(s));
  const { affaires, proposition = -Infinity } = villeDe(s, la.lieu, la.g);
  if (!visee || visee.quand || affaires?.[affaire] || !visee.issues.some((i) => i.id === issue)) return { motif: 'sansAffaire' };
  return !seigneur && s.gameTime < proposition + DELAI_ENTRE_PROPOSITIONS * MINUTES_PER_DAY ? { motif: 'propositionRecente' } : null;
}

/** Écrit la position `issue` de la voix `voix` à la délibération `cle` du lieu `lieu`. */
function direLaVoix(get: Get, set: Set, lieu: IdDeLieu, g: Gouvernement, cle: string, voix: string, issue: string): void {
  ecrireLaVille(get, set, lieu, g, (v) => {
    const avec = <D extends { readonly dites?: Readonly<Record<string, string>> }>(d: D): D => ({ ...d, dites: { ...d.dites, [voix]: issue } });
    const siege = siegeDeLElection(cle);
    const affaire = v.affaires?.[cle], scrutin = siege === undefined ? undefined : v.scrutins?.[siege];
    return affaire ? { ...v, affaires: { ...v.affaires, [cle]: avec(affaire) } } : scrutin ? { ...v, scrutins: { ...v.scrutins, [siege!]: avec(scrutin) } } : v;
  });
}

/** Le Test du héros `heros` sur la voix `voix`, à la façon `facon` : un cran plus dur à chaque tentative que la voix a essuyée. EERC 100 l.63 */
export function etapeDeLaVoix(s: VilleEnJeu, lieu: IdDeLieu, g: Gouvernement, heros: Combatant, { deliberation, voix, issue, facon }: { deliberation: string; voix: string; issue: string; facon: FaconDePeser }) {
  const cat = catalogueDu(s);
  const test = testDeRegle(REGLE_DES_VOIX.id, facon, cat);
  const nom = voix === SEIGNEUR ? g.seigneur?.label : g.sieges.find((x) => x.id === voix)?.label;
  return garanti(monoStep({
    id: `voix-${lieu}-${voix}`, kind: 'voix', label: dataLabel(nom ?? g.label), actor: heros, difficulty: easeDifficulty(test.difficulty, -(villeDe(s, lieu, g).tentatives?.[voix] ?? 0)),
    ligne: { test: { skill: test.skill } }, stake: derivedStake(REGLE_DES_VOIX, cat), meta: { lieu, deliberation, voix, decision: issue },
  }, cat), voix, 'Test sur la voix');
}

/** Les verbes d'un héros au conseil d'une ville. */
export function creerActionsDuConseil(get: Get, set: Set) {
  return {
    peserSurUneVoix: (compagnie: IdDeCompagnie, herosPlaceId: IdDeHerosPlace, deliberation: IdDeDeliberation, voix: IdDeVoix, issue: IdDIssue, facon: FaconDePeser) => {
      const s = get();
      const refus = refusDePeser(s, compagnie, herosPlaceId, deliberation, voix, issue);
      if (refus) return void refuserGeste(get, set, refus);
      const { lieu, g, heros } = auConseil(s, compagnie, herosPlaceId) as Extract<AuConseil, { lieu: unknown }>;
      const step = etapeDeLaVoix(s, lieu, g, heros, { deliberation, voix, issue, facon });
      openSequence(get, set, { title: dataLabel(g.label), purpose: 'test', steps: [step] });
    },
    voterAuConseil: (compagnie: IdDeCompagnie, herosPlaceId: IdDeHerosPlace, deliberation: IdDeDeliberation, issue: IdDIssue) => {
      const s = get();
      const refus = refusDeVoter(s, compagnie, herosPlaceId, deliberation, issue);
      if (refus) return void refuserGeste(get, set, refus);
      const { lieu, g } = auConseil(s, compagnie, herosPlaceId) as Extract<AuConseil, { lieu: unknown }>;
      direLaVoix(get, set, lieu, g, deliberation, tenueParLaPartie(s, lieu, compagnie) ? SEIGNEUR : herosPlaceId, issue);
    },
    briguerUnSiege: (compagnie: IdDeCompagnie, herosPlaceId: IdDeHerosPlace, placeVisee: IdDeSiege) => {
      const s = get();
      const refus = refusDeBriguer(s, compagnie, herosPlaceId, placeVisee);
      if (refus) return void refuserGeste(get, set, refus);
      const { lieu, g } = auConseil(s, compagnie, herosPlaceId) as Extract<AuConseil, { lieu: unknown }>;
      ouvrirLeScrutin(get, set, lieu, g, placeVisee, herosPlaceId);
    },
    proposerUneAffaire: (compagnie: IdDeCompagnie, herosPlaceId: IdDeHerosPlace, affaire: IdDAffaireDeVille, issue: IdDIssue) => {
      const s = get();
      const refus = refusDeProposer(s, compagnie, herosPlaceId, affaire, issue);
      if (refus) return void refuserGeste(get, set, refus);
      const { lieu, g } = auConseil(s, compagnie, herosPlaceId) as Extract<AuConseil, { lieu: unknown }>;
      const { delai } = garanti(entreeDe('affairesDeVille', affaire, catalogueDu(s)), affaire, 'affaire proposée');
      ecrireLaVille(get, set, lieu, g, (v) => ({ ...v, proposition: s.gameTime, affaires: { ...v.affaires, [affaire]: { echeance: s.gameTime + delai * MINUTES_PER_DAY, dites: { [tenueParLaPartie(s, lieu, compagnie) ? SEIGNEUR : herosPlaceId]: issue } } } }));
    },
  } satisfies FabriqueDuNoyau;
}

/** Ouvre l'élection au siège `siege` du lieu `lieu`, le héros `heros` pour candidat. */
const ouvrirLeScrutin = (get: Get, set: Set, lieu: IdDeLieu, g: Gouvernement, siege: string, heros: string): void =>
  ecrireLaVille(get, set, lieu, g, (v) => ({ ...v, scrutins: { ...v.scrutins, [siege]: { echeance: get().gameTime + DELAI_D_UNE_ELECTION * MINUTES_PER_DAY, candidat: { id: heros } } } }));

/** Le Test sur une voix tombé : réussi, elle soutient l'issue ; raté ou non, elle écoutera moins la prochaine fois. EERC 100 l.63 */
function gagnerLaVoix(get: Get, set: Set, step: CascadeStep): void {
  const place = garanti(get().worldMap!.places.find((p) => p.id === step.meta?.lieu), step.id, 'lieu du conseil');
  const g = gouvernementEnPlace(get(), place);
  const { success } = garanti(step.result, step.id, 'jet sur la voix');
  const [deliberation, voix, issue] = (['deliberation', 'voix', 'decision'] as const).map((k) => garanti(step.meta?.[k], step.id, k) as string);
  if (!g) return;
  ecrireLaVille(get, set, place.id, g, (v) => ({ ...v, tentatives: { ...v.tentatives, [voix]: (v.tentatives?.[voix] ?? 0) + 1 } }));
  if (success) direLaVoix(get, set, place.id, g, deliberation, voix, issue);
}

/** Les sièges des héros d'une ville au terme d'un tour, avant ses délibérations : un héros mort ou sorti de la partie perd le sien, son
 *  élection avec ; quand la rue se soulève (`HUMEUR_QUI_DESTITUE`), un élu remet le sien en jeu ; et chaque voix se lasse d'une
 *  tentative de moins. Valeurs maison. EERC 100 l.63 ; EERC 108 l.17-23 */
export function tenirLesSieges(get: Get, set: Set, lieu: IdDeLieu, g: Gouvernement): void {
  const s = get();
  const la = (id: string) => {
    const place = placeDuHeros(s, id);
    return place !== undefined && !place.heros.dead;
  };
  const soulevee = jaugesDuPorteur('lieu', catalogueDu(s)).some((j) => (s.postesDesLieux[lieu]?.jauges?.[j.id]?.score ?? j.base) <= HUMEUR_QUI_DESTITUE);
  const { tenus = {}, scrutins = {}, tentatives = {} } = villeDe(s, lieu, g);
  const restent = Object.fromEntries(Object.entries(tenus).map(([k, l]) => [k, l.filter((h) => la(h.id))] as const).filter(([, l]) => l.length > 0));
  const ouverts = Object.fromEntries(Object.entries(scrutins).filter(([, x]) => la(x.candidat.id)));
  const lasses = Object.fromEntries(Object.entries(tentatives).map(([k, n]) => [k, n - 1] as const).filter(([, n]) => n > 0));
  if (s.villes[lieu]) ecrireLaVille(get, set, lieu, g, ({ tenus: _t, scrutins: _s, tentatives: _n, ...v }: EtatDeVille) => ({
    ...v, ...(Object.keys(restent).length ? { tenus: restent } : {}), ...(Object.keys(ouverts).length ? { scrutins: ouverts } : {}), ...(Object.keys(lasses).length ? { tentatives: lasses } : {}),
  }));
  if (soulevee) for (const [siege, [premier]] of Object.entries(restent)) if (!ouverts[siege]) ouvrirLeScrutin(get, set, lieu, g, siege, premier.id);
}

/** Le résultat de l'élection au siège `siege` : élu, le candidat y siège ; écarté, il n'y siège pas, ou plus. Fait `siege-de-ville`. */
export function pourvoirLeSiege(get: Get, set: Set, lieu: IdDeLieu, g: Gouvernement, siege: string, candidat: string, elu: boolean): void {
  const s = get();
  ecrireLaVille(get, set, lieu, g, ({ scrutins: { [siege]: _clos, ...scrutins } = {}, tenus: { [siege]: assis = [], ...tenus } = {}, ...v }) => {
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
export const GENRES_D_ETAPE = ['voix'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** Le Test qui pèse sur une voix d'un conseil. EERC 100 l.63 */
    voix: (get, set, step) => gagnerLaVoix(get, set, step),
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
