/**
 * LES ENTREPRISES (MyEdO/game#5481, `docs/plans/2026-12-01-lieu-unique.md` § 3.4) : l'état joué d'un établissement dont la
 * sorte déclare du crédit (`credit` d'un niveau, `lieux-services.json`), keyé par le nœud de la carte qu'il occupe
 * (`EtatDeJeu.entreprises`, `cleDuNoeud`) : ce que chaque héros y a investi, et la dette qui court auprès de son
 * créancier, les Sources de revenu que ses niveaux ouvrent et relèvent, et ce que ses Événements posent sur elle. Ses
 * lectures pures, et les écritures pures que les Effets `batir` et `developper`, les ops de l'Entreprise et la clôture de
 * l'interlude composent. ADE3 06 ; ADE3 07 ; ADE3 08 ; ADE3 09
 */
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { IdDeHeros } from './designations';
import { cleDuNoeud, type RefDeLieu } from '../data/schemas/grammaire/lieu';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';
import { niveauQuiSuit } from './worldMap';
import type { NiveauDEtablissement } from '../data/schemas/grammaire/etablissement';
import type { Combatant, EntrepriseDeDepart } from '../engine/types';
import { formatMoney, fromBrass } from '../engine/money';
import { sourcesAtteintes, type SourceAtteinte } from '../engine/croissances';
import { actorStatus, statusMeets } from '../engine/social';
import { refLabel } from '../data/schemas/catalogue/libelles';
import type { ModificateurDIntermede } from './opsDIntermede';
import { t } from '../i18n';

/** La dette d'une Entreprise, en sous de cuivre, le créancier qui l'a prêtée, les intérêts manqués depuis qu'elle
 *  court, le facteur qui majore l'intérêt dû jusqu'au premier payé (`majoration`), celui qui le multiplie tant qu'elle
 *  court (`facteur`), et les avantages de son dernier niveau suspendus jusqu'à ce qu'elle soit soldée (`niveauSuspendu`) :
 *  ces champs meurent avec elle. ADE3 07 l.13, l.23, l.27-29 ; ADE3 09 l.11, l.23 */
export interface DetteDEntreprise { montant: number; creancier: string; impayes: number; majoration?: number; facteur?: number; niveauSuspendu?: true }

/** Ce que refusent les investisseurs d'une Entreprise à la clôture de l'interlude : l'intérêt (`interet`), ou la dette
 *  qu'ils renient (`dette`). ADE3 07 l.23, l.29 */
export type RefusDeLaDette = 'interet' | 'dette';

/** Une Source de revenu d'une sorte d'établissement, par son id (`apporte.sources`, `lieux-services.json`). ADE3 06 l.40 */
export type IdDeSource = string;

/** Jusqu'où vaut ce qu'un Événement pose sur une Entreprise : la clôture de l'interlude (`cloture`), ou l'ouverture de
 *  l'interlude suivant, au bout de la prochaine aventure (`aventure`). ADE3 09 l.15, l.35, l.107 */
export type BorneDeLaPeriode = 'cloture' | 'aventure';

/** Un modificateur de la période posé sur l'Entreprise (`ModificateurDIntermede`), et sa borne. ADE3 09 l.15 */
export interface EffetDePeriode { op: ModificateurDIntermede; jusqua: BorneDeLaPeriode }

/** Le Standing d'une Source de l'Entreprise (`source`), ou de toutes, changé de `standing` jusqu'à `jusqua`.
 *  ADE3 09 l.43, l.107, l.127 */
export interface ReleveDeStatut { source?: IdDeSource; standing: number; jusqua: BorneDeLaPeriode | 'durable' }

/** Une Source de revenu inventée par l'Entreprise : ses Tests de gain et son Statut. ADE3 09 l.123 */
export interface SourceInventee { id: IdDeSource; tests: SourceAtteinte['tests']; statut: SourceAtteinte['statut'] }

/** Une Entreprise : ce que chaque héros y a investi, en sous de cuivre, ses investisseurs étant ses clés (un apport nul
 *  compris) ; la dette qui court ; ce que ses investisseurs refusent à la clôture de l'interlude ; la Source que relève
 *  au choix chaque niveau atteint qui en relève une (`relevesChoisis[niveau]`) ; ce que ses Événements posent pour la
 *  période (`periode`) et sur le Statut de ses Sources (`relevesDeStatut`) ; les Sources que ses investisseurs ont prises
 *  à l'interlude précédent, une par Revenus pris (`dernieresPrises`) ; ses Sources inventées ; le modificateur de ses
 *  Tests de gain (`modDeGain`). ADE3 06 l.22, l.24, l.46 ; ADE3 07 l.13, l.23, l.29 ; ADE3 09 ; ADE3 12 l.19 ;
 *  ADE3 18 l.27 ; ADE3 19 l.25 */
export interface Entreprise {
  investi: Record<IdDeHeros, number>;
  dette?: DetteDEntreprise;
  refus?: RefusDeLaDette;
  relevesChoisis?: Partial<Record<number, IdDeSource>>;
  periode?: EffetDePeriode[];
  relevesDeStatut?: ReleveDeStatut[];
  dernieresPrises?: IdDeSource[];
  sourcesInventees?: SourceInventee[];
  modDeGain?: number;
}

/** La table des intérêts manqués, lue par le compte des impayés d'une Entreprise. ADE3 07 l.27-29 */
export const TABLE_DES_IMPAYES = 'impayes-d-entreprise';

/** Ce que lisent les lectures des Entreprises. */
export type EtatDesEntreprises = Pick<Jeu, 'entreprises' | 'worldMap'> & Partial<CatalogueDeLaPartie>;

/** Ce qu'investissent des héros dans une Entreprise, en sous de cuivre, par héros, et le créancier qui prête le reste
 *  d'un coût qu'ils ne paient pas en entier. ADE3 06 l.24 ; ADE3 08 l.7 */
export interface ApportsDEntreprise { apports: Record<IdDeHeros, number>; creancier?: string }

/** Un niveau à crédit : son coût et son crédit, en sous de cuivre, et les créanciers que suggère sa sorte.
 *  ADE3 06 l.24 ; ADE3 07 l.7 */
export interface NiveauACredit { cout: number; credit: NonNullable<NiveauDEtablissement['credit']>; creanciers: readonly string[] }

/** Le niveau `niveau` de la sorte `sorte` à crédit (`NiveauACredit`) ; `undefined` sans crédit ou sans coût littéral. PUR. */
export function niveauACredit(sorte: EntreeDuDataset<'lieuxServices'>, niveau: NiveauDEtablissement | undefined): NiveauACredit | undefined {
  const cout = niveau?.cout.montant.brass;
  return niveau?.credit && typeof cout === 'number' ? { cout, credit: niveau.credit, creanciers: sorte.creanciers ?? [] } : undefined;
}

/** Refus des apports `somme`, en sous de cuivre, au niveau à crédit `niveau`, sous le créancier `creancier` : au-delà du
 *  coût ; puis, les apports conclus (`conclus`), sous l'apport minimal, ou un créancier hors de ceux de la sorte quand ils
 *  ne couvrent pas le coût ; `null` : ils financent le niveau. PUR. ADE3 06 l.24 ; ADE3 07 l.7 */
export function refusDesApports(niveau: NiveauACredit, somme: number, creancier: string | undefined, conclus = true): string | null {
  if (somme > niveau.cout) return t('entreprise.apportAuDela', { cout: formatMoney(fromBrass(niveau.cout)) });
  if (!conclus) return null;
  if (somme < niveau.credit.minimum) return t('entreprise.apportMinimal', { minimum: formatMoney(fromBrass(niveau.credit.minimum)) });
  return somme < niveau.cout && !niveau.creanciers.some((x) => x === creancier) ? t('interlude.choisir.creancier') : null;
}

/** Refus de l'Entreprise de départ `e` sous `cat` : un apport qui n'est pas un entier positif ou nul, une sorte dont le
 *  niveau 1 ne porte pas de crédit, ou son apport refusé (`refusDesApports`) ; `null` : elle se fonde. PUR.
 *  ADE3 06 l.20, l.24 */
export function refusDeLEntrepriseDeDepart(e: EntrepriseDeDepart, cat: Catalogue): string | null {
  if (!Number.isInteger(e.apport) || e.apport < 0) return t('entreprise.apportInvalide');
  const sorte = entreeDe('lieuxServices', e.sorte, cat);
  const niveau = sorte && niveauACredit(sorte, niveauQuiSuit({}, sorte.niveaux));
  return niveau ? refusDesApports(niveau, e.apport, e.creancier) : t('entreprise.sansCredit', { sorte: sorte?.label ?? e.sorte });
}

/** L'Entreprise de l'établissement `ref` ; `undefined` : il n'en porte aucune. PUR. */
export const entrepriseDe = (s: Pick<Jeu, 'entreprises'>, ref: RefDeLieu): Entreprise | undefined => s.entreprises[cleDuNoeud(ref)];

/** Les investisseurs de l'Entreprise de l'établissement `ref`. PUR. ADE3 06 l.22 */
export const investisseurs = (s: Pick<Jeu, 'entreprises'>, ref: RefDeLieu): IdDeHeros[] => Object.keys(entrepriseDe(s, ref)?.investi ?? {});

/** Les établissements de la carte de l'état qui portent une Entreprise. PUR. */
export const etablissementsDEntreprise = (s: EtatDesEntreprises): RefDeLieu[] =>
  (s.worldMap?.places ?? []).flatMap((p) => (p.services ?? []).map((sv) => ({ lieu: p.id, etablissement: sv.id })).filter((ref) => entrepriseDe(s, ref) !== undefined));

/** L'établissement dont le héros `heroId` est investisseur ; `undefined` : aucun. Un héros n'en gère qu'une. PUR.
 *  ADE3 06 l.22 */
export const entrepriseDuHeros = (s: EtatDesEntreprises, heroId: IdDeHeros): RefDeLieu | undefined =>
  etablissementsDEntreprise(s).find((ref) => entrepriseDe(s, ref)!.investi[heroId] !== undefined);

/** Les niveaux de la sorte de l'établissement `ref`, son niveau réel (`reel`), et le niveau dont son Entreprise a les
 *  avantages (`atteint`) : le réel, un de moins quand sa dette le suspend, un de plus pour la période qui le lui prête,
 *  dans les niveaux de sa sorte. SEULE lecture du niveau effectif d'une Entreprise. PUR. ADE3 09 l.11, l.115 */
function niveauxDe(s: EtatDesEntreprises, ref: RefDeLieu): { niveaux: readonly NiveauDEtablissement[]; atteint: number; reel: number } {
  const service = s.worldMap?.places.find((p) => p.id === ref.lieu)?.services?.find((sv) => sv.id === ref.etablissement);
  const niveaux = (service && entreeDe('lieuxServices', service.kind.id, catalogueDu(s))?.niveaux) ?? [];
  const reel = service?.niveau ?? 0;
  const e = entrepriseDe(s, ref);
  const ecart = (e?.periode ?? []).filter((x) => x.op.op === 'niveauProvisoire').length > 0 ? 1 : 0;
  return { niveaux, reel, atteint: Math.max(0, Math.min(niveaux.length, reel - (e?.dette?.niveauSuspendu ? 1 : 0) + ecart)) };
}

/** Le niveau dont chaque établissement d'Entreprise a les avantages (`niveauxDe`), par clé de nœud : ce que lisent les
 *  apports de niveau (`VueDuRavitaillement.niveauxEffectifs`). PUR. ADE3 09 l.11, l.115 */
export const niveauxEffectifs = (s: EtatDesEntreprises): Record<string, number> =>
  Object.fromEntries(etablissementsDEntreprise(s).map((ref) => [cleDuNoeud(ref), niveauxDe(s, ref).atteint]));

/** Les Sources de revenu de l'Entreprise de l'établissement `ref` : celles de son niveau effectif (`sourcesAtteintes`,
 *  `niveauxDe`), puis celles qu'elle a inventées, chacune au Standing que ses relevés de Statut changent (jamais sous 0),
 *  avec le modificateur de ses Tests de gain. SEULE lecture des Sources d'une Entreprise. PUR. ADE3 06 l.40, l.46 ;
 *  ADE3 09 l.43, l.67, l.107, l.123, l.127 ; valeur maison (M28, #5481) */
export function sourcesDeLEntreprise(s: EtatDesEntreprises, ref: RefDeLieu): SourceAtteinte[] {
  const { niveaux, atteint } = niveauxDe(s, ref);
  const e = entrepriseDe(s, ref);
  const inventees = (e?.sourcesInventees ?? []).map((x): SourceAtteinte => {
    const skill = x.tests.find((test) => test.skill)?.skill;
    return { ...x, label: t('entreprise.innovation', { competence: skill ? refLabel('skills', skill, undefined, catalogueDu(s)) : '' }) };
  });
  return [...sourcesAtteintes(niveaux, atteint, e?.relevesChoisis), ...inventees].map((x) => {
    const delta = (e?.relevesDeStatut ?? []).filter((r) => r.source === undefined || r.source === x.id).reduce((n, r) => n + r.standing, 0);
    return { ...x, ...(delta ? { statut: { ...x.statut, standing: Math.max(0, x.statut.standing + delta) } } : {}), ...(e?.modDeGain ? { mod: e.modDeGain } : {}) };
  });
}

/** Les Sources de revenu de l'Entreprise de l'établissement `ref` au niveau suivant son niveau réel : celles dont la
 *  sienne relève une au choix (`releveAuChoix`), avec le Statut de ce relevé ; `undefined` : ce niveau n'en relève aucune.
 *  PUR. ADE3 06 l.46 */
export function sourcesARelever(s: EtatDesEntreprises, ref: RefDeLieu): { sources: SourceAtteinte[]; niveau: number } | undefined {
  const { niveaux, reel } = niveauxDe(s, ref);
  return niveaux[reel]?.apporte?.releveAuChoix ? { sources: sourcesAtteintes(niveaux, reel + 1, entrepriseDe(s, ref)?.relevesChoisis), niveau: reel + 1 } : undefined;
}

/** La Source `sourceId` de l'Entreprise du héros `heroId` (`entrepriseDuHeros`) ; `undefined` : il n'en gère aucune, ou
 *  elle n'en a pas. PUR. ADE3 09 l.47 */
export function sourceDuHeros(s: EtatDesEntreprises, heroId: IdDeHeros, sourceId: IdDeSource | undefined): SourceAtteinte | undefined {
  const ref = sourceId === undefined ? undefined : entrepriseDuHeros(s, heroId);
  return ref && sourcesDeLEntreprise(s, ref).find((x) => x.id === sourceId);
}

/** Les Sources de l'Entreprise de l'établissement `ref` qui se reposent : celles d'un interlude sur deux (`alterne`) que
 *  ses investisseurs ont prises à l'interlude précédent (`dernieresPrises`). PUR. ADE3 18 l.27 ; ADE3 19 l.25 ; valeur
 *  maison (M20, #5481) */
export function sourcesEnRepos(s: EtatDesEntreprises, ref: RefDeLieu): IdDeSource[] {
  const prises = new Set(entrepriseDe(s, ref)?.dernieresPrises ?? []);
  return sourcesDeLEntreprise(s, ref).filter((x) => x.alterne && prises.has(x.id)).map((x) => x.id);
}

/** Les modificateurs de la période posés sur l'Entreprise du héros `heroId` (`periode`), qui valent pour chacun de ses
 *  investisseurs ; aucun s'il n'en gère pas. PUR. ADE3 09 l.15, l.35, l.67 */
export function modificateursDeLEntreprise(s: EtatDesEntreprises, heroId: IdDeHeros): ModificateurDIntermede[] {
  const ref = entrepriseDuHeros(s, heroId);
  return ((ref && entrepriseDe(s, ref)?.periode) ?? []).map((x) => x.op);
}

/** Le modificateur `m` vise-t-il les Revenus pris par la Source `sourceId` (`undefined` : par la carrière) ? Une portée
 *  d'Entreprise (`parLEntreprise`) ne vise que ceux d'une Source, la sienne quand il en nomme une (`sourceId`).
 *  ADE3 09 l.15, l.31, l.35, l.67 */
export const viseLesRevenus = (m: { parLEntreprise?: true; sourceId?: IdDeSource }, sourceId: IdDeSource | undefined): boolean =>
  !m.parLEntreprise || (sourceId !== undefined && (m.sourceId === undefined || m.sourceId === sourceId));

/** Le modificateur de `mods` qui interdit les Revenus par la Source `sourceId` de l'Entreprise ; `undefined` : aucun.
 *  ADE3 09 l.15, l.35, l.67 */
export const sourceInterditeDe = (mods: readonly ModificateurDIntermede[], sourceId: IdDeSource): ModificateurDIntermede | undefined =>
  mods.find((m) => m.op === 'revenusInterdits' && m.parLEntreprise && viseLesRevenus(m, sourceId));

/** Les Sources de l'Entreprise du héros `heroId` qui servent maintenant : ni au repos (`sourcesEnRepos`), ni interdites par
 *  la période de l'Entreprise (`sourceInterditeDe`) ; aucune s'il n'en gère pas. PUR. ADE3 09 l.15, l.35, l.47, l.67 ;
 *  ADE3 18 l.27 ; ADE3 19 l.25 */
export function sourcesOuvertes(s: EtatDesEntreprises, heroId: IdDeHeros): SourceAtteinte[] {
  const ref = entrepriseDuHeros(s, heroId);
  if (!ref) return [];
  const repos = sourcesEnRepos(s, ref);
  const effets = modificateursDeLEntreprise(s, heroId);
  return sourcesDeLEntreprise(s, ref).filter((x) => !repos.includes(x.id) && !sourceInterditeDe(effets, x.id));
}

/** La Source de l'Entreprise de l'établissement `ref` que ses investisseurs ont le plus prise à l'interlude précédent
 *  (`dernieresPrises`) ; à égalité ou sans prise, la première. PUR. ADE3 09 l.35 ; valeur maison (M22, #5481) */
export function sourceLaPlusPrise(s: EtatDesEntreprises, ref: RefDeLieu): SourceAtteinte | undefined {
  const prises = entrepriseDe(s, ref)?.dernieresPrises ?? [];
  const compte = (id: IdDeSource) => prises.filter((x) => x === id).length;
  return sourcesDeLEntreprise(s, ref).reduce<SourceAtteinte | undefined>((meilleure, x) => (meilleure === undefined || compte(x.id) > compte(meilleure.id) ? x : meilleure), undefined);
}

/** La Source de revenu par laquelle le héros `h`, du groupe ou d'une compagnie, gagne sa vie (LDB 08 l.105-112) : parmi les Sources de son Entreprise
 *  qui servent (`sourcesOuvertes`), celle au plus haut Statut qui passe le sien (`statusMeets`), à égalité la
 *  première ; `undefined` : aucune ne le passe, sa Carrière vaut. PUR. ADE3 06 l.40 ; valeur maison (M21, #5481) */
export function sourceDeGain(s: EtatDesEntreprises, h: Combatant): SourceAtteinte | undefined {
  const sien = actorStatus(h, catalogueDu(s));
  return sourcesOuvertes(s, h.id).filter((x) => !statusMeets(sien, x.statut))
    .reduce<SourceAtteinte | undefined>((meilleure, x) => (meilleure === undefined || !statusMeets(meilleure.statut, x.statut) ? x : meilleure), undefined);
}

/** L'intérêt que doit l'Entreprise de l'établissement `ref` à la clôture de l'interlude, en sous de cuivre : celui de son
 *  niveau réel, au moins du premier, tant qu'une dette court, multiplié par sa majoration et son facteur ; 0 sans dette, ou
 *  quand la période l'en dispense (`interetOffert`). PUR. ADE3 06 l.36 ; ADE3 07 l.27 ; ADE3 08 l.9 ; ADE3 09 l.11, l.23,
 *  l.103, l.115, l.135 */
export function interetDu(s: EtatDesEntreprises, ref: RefDeLieu): number {
  const e = entrepriseDe(s, ref);
  const dette = e?.dette;
  if (!dette || (e.periode ?? []).some((x) => x.op.op === 'interetOffert')) return 0;
  const { niveaux, reel } = niveauxDe(s, ref);
  return (niveaux[Math.max(1, reel) - 1]?.credit?.interet ?? 0) * (dette.majoration ?? 1) * (dette.facteur ?? 1);
}

/** Le coût de référence de l'Entreprise de l'établissement `ref`, en sous de cuivre : le plus haut du coût de fondation et
 *  du coût de son dernier niveau réel. PUR. ADE3 09 l.39, l.131, l.139 */
export function coutDeReference(s: EtatDesEntreprises, ref: RefDeLieu): number {
  const { niveaux, reel } = niveauxDe(s, ref);
  const cout = (n: NiveauDEtablissement | undefined) => (typeof n?.cout.montant.brass === 'number' ? n.cout.montant.brass : 0);
  return Math.max(cout(niveaux[0]), cout(niveaux[Math.max(1, reel) - 1]));
}

/** Le héros qui reçoit le palier d'un intérêt manqué de l'Entreprise de l'établissement `ref` : l'investisseur vivant
 *  du groupe au plus grand `investi`, à égalité le premier investi ; `undefined` : aucun. PUR. ADE3 07 l.27-29 */
export function porteurDuPalier(s: Pick<Jeu, 'entreprises' | 'party'>, ref: RefDeLieu): IdDeHeros | undefined {
  const investi = entrepriseDe(s, ref)?.investi ?? {};
  const vivants = Object.keys(investi).filter((id) => s.party.some((h) => h.id === id && !h.dead));
  return vivants.reduce<IdDeHeros | undefined>((meilleur, id) => (meilleur === undefined || investi[id] > investi[meilleur] ? id : meilleur), undefined);
}

/** `investi` accru de `montants`, héros par héros, un montant nul faisant du héros un investisseur. PUR.
 *  ADE3 12 l.19 */
export const investiAccru = (investi: Readonly<Record<IdDeHeros, number>>, montants: Readonly<Record<IdDeHeros, number>>): Record<IdDeHeros, number> =>
  Object.entries(montants).reduce((acc, [id, n]) => ({ ...acc, [id]: (acc[id] ?? 0) + n }), { ...investi });

/** L'Entreprise `e` (absente : une neuve) où des héros investissent `apports` dans un niveau de coût `cout` : leurs apports
 *  investis, le reste du coût ajouté à la dette qui court, prêté par son créancier, sinon par celui des apports. PUR.
 *  ADE3 06 l.24 ; ADE3 07 l.13 ; ADE3 09 l.103 */
export function entrepriseInvestie(e: Entreprise | undefined, apports: ApportsDEntreprise, cout: number): Entreprise {
  const reste = cout - Object.values(apports.apports).reduce((n, a) => n + a, 0);
  const investie: Entreprise = { ...e, investi: investiAccru(e?.investi ?? {}, apports.apports) };
  if (reste <= 0) return investie;
  const creancier = e?.dette?.creancier ?? apports.creancier;
  if (creancier === undefined) throw new Error('entrepriseInvestie : un reste à emprunter sans créancier');
  return { ...investie, dette: { ...e?.dette, montant: (e?.dette?.montant ?? 0) + reste, creancier, impayes: e?.dette?.impayes ?? 0 } };
}

/** L'Entreprise `e` dont la dette diminue de `montant`, effacée avec tout ce qu'elle porte quand elle est soldée. PUR.
 *  ADE3 07 l.15 ; ADE3 09 l.11, l.23, l.79, l.95 */
export function entrepriseDesendettee(e: Entreprise, montant: number): Entreprise {
  const { dette, ...sans } = e;
  const reste = (dette?.montant ?? 0) - montant;
  return dette && reste > 0 ? { ...sans, dette: { ...dette, montant: reste } } : sans;
}

/** L'Entreprise `e` où le héros `heroId` rembourse `montant` de sa dette (`entrepriseDesendettee`), le remboursement
 *  investi. PUR. ADE3 07 l.15 ; ADE3 12 l.19 */
export const entrepriseRemboursee = (e: Entreprise, heroId: IdDeHeros, montant: number): Entreprise =>
  ({ ...entrepriseDesendettee(e, montant), investi: investiAccru(e.investi, { [heroId]: montant }) });

/** L'Entreprise `e` après l'intérêt de la clôture : payé par `debits` (sous de cuivre par héros), investi, sa majoration
 *  effacée ; manqué (`null`), un impayé de plus, au moins le troisième quand la dette est reniée ; le refus levé. PUR.
 *  ADE3 07 l.19, l.23, l.27, l.29 ; ADE3 12 l.19 */
export function entrepriseApresLInteret(e: Entreprise, debits: Readonly<Record<IdDeHeros, number>> | null): Entreprise {
  const { refus, ...sans } = e;
  if (!sans.dette) return sans;
  if (debits) {
    const { majoration: _, ...dette } = sans.dette;
    return { ...sans, investi: investiAccru(e.investi, debits), dette };
  }
  const impayes = refus === 'dette' ? Math.max(sans.dette.impayes + 1, 3) : sans.dette.impayes + 1;
  return { ...sans, dette: { ...sans.dette, impayes } };
}

/** Les Entreprises de l'état réécrites par `f`, en une écriture : leur écrivain hors de l'écriture de la carte
 *  (`ecrireLaCarte`, `developpement.ts`). */
export function ecrireLesEntreprises(get: Get, set: Set, f: (es: Jeu['entreprises']) => Jeu['entreprises']): void {
  set({ entreprises: f(get().entreprises) });
}

/** `es` où l'Entreprise de l'établissement `ref` est réécrite par `f`. PUR. */
export const avecLEntreprise = (es: Jeu['entreprises'], ref: RefDeLieu, f: (e: Entreprise) => Entreprise): Jeu['entreprises'] => {
  const e = es[cleDuNoeud(ref)];
  return e ? { ...es, [cleDuNoeud(ref)]: f(e) } : es;
};

/** L'Entreprise `e` dont les investisseurs refusent l'intérêt ou renient la dette (`refus`), ou paient (`undefined`) à
 *  la clôture. PUR. ADE3 07 l.23, l.29 */
export function entrepriseQuiRefuse(e: Entreprise, refus: RefusDeLaDette | undefined): Entreprise {
  const { refus: _, ...sans } = e;
  return refus ? { ...sans, refus } : sans;
}

/** L'Entreprise `e` dont l'intérêt suivant est multiplié par `facteur`, jusqu'au premier payé. PUR. ADE3 07 l.27 */
export function entrepriseMajoree(e: Entreprise, facteur: number): Entreprise {
  return e.dette ? { ...e, dette: { ...e.dette, majoration: facteur } } : e;
}

/** L'Entreprise `e` dont le niveau `niveau` relève au choix la Source `source`. PUR. ADE3 06 l.46 */
export function entrepriseReleve(e: Entreprise, niveau: number, source: IdDeSource): Entreprise {
  return { ...e, relevesChoisis: { ...e.relevesChoisis, [niveau]: source } };
}

/** L'Entreprise `e` dont la dette multiplie l'intérêt par `facteur` tant qu'elle court. PUR. ADE3 09 l.23 */
export function entrepriseMultipliee(e: Entreprise, facteur: number): Entreprise {
  return e.dette ? { ...e, dette: { ...e.dette, facteur } } : e;
}

/** L'Entreprise `e` dont la dette suspend les avantages du dernier niveau tant qu'elle court. PUR. ADE3 09 l.11 */
export function entrepriseSuspendue(e: Entreprise): Entreprise {
  return e.dette ? { ...e, dette: { ...e.dette, niveauSuspendu: true } } : e;
}

/** L'Entreprise `e` dont la dette passe au créancier `creancier`, son montant et ses impayés gardés. PUR. ADE3 09 l.63 */
export function entrepriseCedee(e: Entreprise, creancier: string): Entreprise {
  return e.dette ? { ...e, dette: { ...e.dette, creancier } } : e;
}

/** L'Entreprise `e` où un Événement pose `effet` pour la période. PUR. ADE3 09 l.15 */
export const entrepriseAvecEffet = (e: Entreprise, effet: EffetDePeriode): Entreprise => ({ ...e, periode: [...(e.periode ?? []), effet] });

/** L'Entreprise `e` où un Événement change le Statut d'une Source, ou de toutes (`releve`). PUR. ADE3 09 l.43, l.107, l.127 */
export const entrepriseAvecReleve = (e: Entreprise, releve: ReleveDeStatut): Entreprise =>
  ({ ...e, relevesDeStatut: [...(e.relevesDeStatut ?? []), releve] });

/** L'Entreprise `e` qui invente la Source `source`. PUR. ADE3 09 l.123 */
export const entrepriseInnovante = (e: Entreprise, source: SourceInventee): Entreprise =>
  ({ ...e, sourcesInventees: [...(e.sourcesInventees ?? []), source] });

/** L'Entreprise `e` dont les Tests de gain prennent le modificateur `mod`, posé et non cumulé. PUR. ADE3 09 l.67 ; valeur
 *  maison (M28, #5481) */
export const entrepriseAuModDeGain = (e: Entreprise, mod: number): Entreprise => ({ ...e, modDeGain: mod });

/** Les Entreprises de `s` à la clôture de l'interlude où chaque héros a pris ses Revenus par les Sources `prises` : chacune
 *  garde les Sources que ses investisseurs ont prises, une par Revenus pris (`dernieresPrises`). PUR. ADE3 09 l.35 ;
 *  ADE3 18 l.27 ; ADE3 19 l.25 */
export function entreprisesALaCloture(s: EtatDesEntreprises, prises: Readonly<Record<IdDeHeros, readonly IdDeSource[]>>): Jeu['entreprises'] {
  return { ...s.entreprises, ...Object.fromEntries(etablissementsDEntreprise(s).map((ref) => {
    const { dernieresPrises: _, ...e } = entrepriseDe(s, ref)!;
    const dernieres = Object.keys(e.investi).flatMap((id) => prises[id] ?? []);
    return [cleDuNoeud(ref), dernieres.length ? { ...e, dernieresPrises: dernieres } : e];
  })) };
}

/** `es` où meurt ce que les Événements ont posé jusqu'à la borne `borne` : effets de période et relevés de Statut. SEULE
 *  purge des Entreprises. PUR. ADE3 09 l.15, l.35, l.107 */
export function entreprisesPurgees(es: Jeu['entreprises'], borne: BorneDeLaPeriode): Jeu['entreprises'] {
  return Object.fromEntries(Object.entries(es).map(([cle, e]) => {
    const { periode, relevesDeStatut, ...sans } = e;
    const effets = (periode ?? []).filter((x) => x.jusqua !== borne);
    const releves = (relevesDeStatut ?? []).filter((x) => x.jusqua !== borne);
    return [cle, { ...sans, ...(effets.length ? { periode: effets } : {}), ...(releves.length ? { relevesDeStatut: releves } : {}) }];
  }));
}
