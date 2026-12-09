/**
 * LES ENTREPRISES (MyEdO/game#5481, `docs/plans/2026-12-01-lieu-unique.md` § 3.4) : l'état joué d'un établissement dont la
 * sorte déclare du crédit (`credit` d'un niveau, `lieux-services.json`), keyé par le nœud de la carte qu'il occupe
 * (`EtatDeJeu.entreprises`, `cleDuNoeud`) : ce que chaque héros y a investi, et la dette qui court auprès de son
 * créancier, les Sources de revenu que ses niveaux ouvrent et relèvent. Ses lectures pures, et les écritures pures que les
 * Effets `batir` et `developper`, les ops `rembourser`, `interetMajore` et `entrepriseSaisie` et la clôture de l'interlude
 * composent. ADE3 06 ; ADE3 07 ; ADE3 08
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
import { t } from '../i18n';

/** La dette d'une Entreprise, en sous de cuivre, le créancier qui l'a prêtée, les intérêts manqués depuis qu'elle
 *  court, et le facteur qui majore l'intérêt dû jusqu'au premier payé (`majoration`). ADE3 07 l.13, l.23, l.27-29 */
export interface DetteDEntreprise { montant: number; creancier: string; impayes: number; majoration?: number }

/** Ce que refusent les investisseurs d'une Entreprise à la clôture de l'interlude : l'intérêt (`interet`), ou la dette
 *  qu'ils renient (`dette`). ADE3 07 l.23, l.29 */
export type RefusDeLaDette = 'interet' | 'dette';

/** Une Source de revenu d'une sorte d'établissement, par son id (`apporte.sources`, `lieux-services.json`). ADE3 06 l.40 */
export type IdDeSource = string;

/** Une Entreprise : ce que chaque héros y a investi, en sous de cuivre, ses investisseurs étant ses clés (un apport nul
 *  compris) ; la dette qui court ; ce que ses investisseurs refusent à la clôture de l'interlude ; la Source que relève
 *  au choix chaque niveau atteint qui en relève une (`relevesChoisis[niveau]`) ; les Sources qui se reposent cet
 *  interlude (`enRepos`). ADE3 06 l.22, l.24, l.46 ; ADE3 07 l.13, l.23, l.29 ; ADE3 12 l.19 ; ADE3 18 l.27 ; ADE3 19 l.25 */
export interface Entreprise {
  investi: Record<IdDeHeros, number>;
  dette?: DetteDEntreprise;
  refus?: RefusDeLaDette;
  relevesChoisis?: Partial<Record<number, IdDeSource>>;
  enRepos?: IdDeSource[];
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

/** Les niveaux de la sorte de l'établissement `ref`, et son niveau atteint. PUR. */
function niveauxDe(s: EtatDesEntreprises, ref: RefDeLieu): { niveaux: readonly NiveauDEtablissement[]; atteint: number } {
  const service = s.worldMap?.places.find((p) => p.id === ref.lieu)?.services?.find((sv) => sv.id === ref.etablissement);
  return { niveaux: (service && entreeDe('lieuxServices', service.kind.id, catalogueDu(s))?.niveaux) ?? [], atteint: service?.niveau ?? 0 };
}

/** Les Sources de revenu de l'Entreprise de l'établissement `ref` au niveau qu'il atteint (`sourcesAtteintes`). PUR.
 *  ADE3 06 l.40, l.46 */
export function sourcesDeLEntreprise(s: EtatDesEntreprises, ref: RefDeLieu): SourceAtteinte[] {
  const { niveaux, atteint } = niveauxDe(s, ref);
  return sourcesAtteintes(niveaux, atteint, entrepriseDe(s, ref)?.relevesChoisis);
}

/** Les Sources de revenu de l'Entreprise de l'établissement `ref` au niveau suivant celui qu'il atteint : celles dont la
 *  sienne relève une au choix (`releveAuChoix`), avec le Statut de ce relevé ; `undefined` : ce niveau n'en relève aucune.
 *  PUR. ADE3 06 l.46 */
export function sourcesARelever(s: EtatDesEntreprises, ref: RefDeLieu): { sources: SourceAtteinte[]; niveau: number } | undefined {
  const { niveaux, atteint } = niveauxDe(s, ref);
  return niveaux[atteint]?.apporte?.releveAuChoix ? { sources: sourcesAtteintes(niveaux, atteint + 1, entrepriseDe(s, ref)?.relevesChoisis), niveau: atteint + 1 } : undefined;
}

/** La Source `sourceId` de l'Entreprise du héros `heroId` (`entrepriseDuHeros`) ; `undefined` : il n'en gère aucune, ou
 *  elle n'en a pas. PUR. ADE3 09 l.47 */
export function sourceDuHeros(s: EtatDesEntreprises, heroId: IdDeHeros, sourceId: IdDeSource | undefined): SourceAtteinte | undefined {
  const ref = sourceId === undefined ? undefined : entrepriseDuHeros(s, heroId);
  return ref && sourcesDeLEntreprise(s, ref).find((x) => x.id === sourceId);
}

/** Les Sources de l'Entreprise du héros `heroId` qui ne se reposent pas cet interlude (`enRepos`) ; aucune s'il n'en gère
 *  pas. PUR. ADE3 09 l.47 ; ADE3 18 l.27 ; ADE3 19 l.25 */
export function sourcesOuvertes(s: EtatDesEntreprises, heroId: IdDeHeros): SourceAtteinte[] {
  const ref = entrepriseDuHeros(s, heroId);
  const enRepos = (ref && entrepriseDe(s, ref)?.enRepos) ?? [];
  return ref ? sourcesDeLEntreprise(s, ref).filter((x) => !enRepos.includes(x.id)) : [];
}

/** La Source de revenu par laquelle le héros `h`, du groupe ou d'une compagnie, gagne sa vie (LDB 08 l.105-112) : parmi les Sources de son Entreprise
 *  qui ne se reposent pas (`sourcesOuvertes`), celle au plus haut Statut qui passe le sien (`statusMeets`), à égalité la
 *  première ; `undefined` : aucune ne le passe, sa Carrière vaut. PUR. ADE3 06 l.40 ; valeur maison (M21, #5481) */
export function sourceDeGain(s: EtatDesEntreprises, h: Combatant): SourceAtteinte | undefined {
  const sien = actorStatus(h, catalogueDu(s));
  return sourcesOuvertes(s, h.id).filter((x) => !statusMeets(sien, x.statut))
    .reduce<SourceAtteinte | undefined>((meilleure, x) => (meilleure === undefined || !statusMeets(meilleure.statut, x.statut) ? x : meilleure), undefined);
}

/** L'intérêt que doit l'Entreprise de l'établissement `ref` à la clôture de l'interlude, en sous de cuivre : celui du
 *  niveau atteint tant qu'une dette court, majoré du facteur de sa dette, 0 sans dette. PUR. ADE3 06 l.36 ; ADE3 07 l.27 ;
 *  ADE3 08 l.9 ; ADE3 09 l.103 */
export function interetDu(s: EtatDesEntreprises, ref: RefDeLieu): number {
  const dette = entrepriseDe(s, ref)?.dette;
  if (!dette) return 0;
  const { niveaux, atteint } = niveauxDe(s, ref);
  return (niveaux[atteint - 1]?.credit?.interet ?? 0) * (dette.majoration ?? 1);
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
  return { ...investie, dette: { montant: (e?.dette?.montant ?? 0) + reste, creancier, impayes: e?.dette?.impayes ?? 0 } };
}

/** L'Entreprise `e` où le héros `heroId` rembourse `montant` de sa dette : la dette diminuée, effacée avec ses impayés
 *  quand elle est soldée, et le remboursement investi. PUR. ADE3 07 l.15 ; ADE3 12 l.19 */
export function entrepriseRemboursee(e: Entreprise, heroId: IdDeHeros, montant: number): Entreprise {
  const { dette, ...sans } = e;
  const reste = (dette?.montant ?? 0) - montant;
  return { ...sans, investi: investiAccru(e.investi, { [heroId]: montant }), ...(dette && reste > 0 ? { dette: { ...dette, montant: reste } } : {}) };
}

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

/** Les Entreprises de `s` à la clôture de l'interlude où chaque héros a pris ses Revenus par les Sources `prises` : chacune
 *  se repose, jusqu'à la clôture suivante, des Sources d'un interlude sur deux (`alterne`) que ses investisseurs ont prises,
 *  et d'aucune autre. Le repos vaut pour toute l'Entreprise. PUR. ADE3 18 l.27 ; ADE3 19 l.25 ; valeur maison (M20, #5481) */
export function entreprisesAuRepos(s: EtatDesEntreprises, prises: Readonly<Record<IdDeHeros, readonly IdDeSource[]>>): Jeu['entreprises'] {
  return { ...s.entreprises, ...Object.fromEntries(etablissementsDEntreprise(s).map((ref) => {
    const { enRepos: _, ...e } = entrepriseDe(s, ref)!;
    const prisesIci = Object.keys(e.investi).flatMap((id) => prises[id] ?? []);
    const enRepos = sourcesDeLEntreprise(s, ref).filter((x) => x.alterne && prisesIci.includes(x.id)).map((x) => x.id);
    return [cleDuNoeud(ref), enRepos.length ? { ...e, enRepos } : e];
  })) };
}
