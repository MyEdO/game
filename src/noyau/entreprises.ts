/**
 * LES ENTREPRISES (MyEdO/game#5481, `docs/plans/2026-12-01-lieu-unique.md` § 3.4) : l'état joué d'un établissement dont la
 * sorte déclare du crédit (`credit` d'un niveau, `lieux-services.json`), keyé par le nœud de la carte qu'il occupe
 * (`EtatDeJeu.entreprises`, `cleDuNoeud`) : ce que chaque héros y a investi, et la dette qui court auprès de son
 * créancier. Ses lectures pures, et les écritures pures que les Effets `batir` et `developper`, l'op `rembourser` et la
 * clôture de l'interlude composent. ADE3 06 ; ADE3 07 ; ADE3 08
 */
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { IdDeHeros } from './designations';
import { cleDuNoeud, type RefDeLieu } from '../data/schemas/grammaire/lieu';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';
import type { NiveauDEtablissement } from '../data/schemas/grammaire/etablissement';

/** La dette d'une Entreprise, en sous de cuivre, le créancier qui l'a prêtée, et les intérêts manqués depuis qu'elle
 *  court. ADE3 07 l.13, l.23, l.27-29 */
export interface DetteDEntreprise { montant: number; creancier: string; impayes: number }

/** Une Entreprise : ce que chaque héros y a investi, en sous de cuivre, ses investisseurs étant ses clés (un apport nul
 *  compris) ; la dette qui court ; l'intérêt que ses investisseurs refusent de payer à la clôture de l'interlude.
 *  ADE3 06 l.22, l.24 ; ADE3 07 l.13, l.23 ; ADE3 12 l.19 */
export interface Entreprise { investi: Record<IdDeHeros, number>; dette?: DetteDEntreprise; interetRefuse?: true }

/** Ce que lisent les lectures des Entreprises. */
export type EtatDesEntreprises = Pick<Jeu, 'entreprises' | 'worldMap'> & Partial<CatalogueDeLaPartie>;

/** Ce qu'investissent des héros dans une Entreprise, en sous de cuivre, par héros, et le créancier qui prête le reste
 *  d'un coût qu'ils ne paient pas en entier. ADE3 06 l.24 ; ADE3 08 l.7 */
export interface ApportsDEntreprise { apports: Record<IdDeHeros, number>; creancier?: string }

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

/** L'intérêt que doit l'Entreprise de l'établissement `ref` à la clôture de l'interlude, en sous de cuivre : celui du
 *  niveau atteint tant qu'une dette court, 0 sans dette. PUR. ADE3 06 l.36 ; ADE3 08 l.9 ; ADE3 09 l.103 */
export function interetDu(s: EtatDesEntreprises, ref: RefDeLieu): number {
  if (!entrepriseDe(s, ref)?.dette) return 0;
  const { niveaux, atteint } = niveauxDe(s, ref);
  return niveaux[atteint - 1]?.credit?.interet ?? 0;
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

/** L'Entreprise `e` après l'intérêt de la clôture : payé par `debits` (sous de cuivre par héros), investi ; manqué
 *  (`null`), un impayé de plus ; le refus de payer levé. PUR. ADE3 07 l.19, l.23 ; ADE3 12 l.19 */
export function entrepriseApresLInteret(e: Entreprise, debits: Readonly<Record<IdDeHeros, number>> | null): Entreprise {
  const { interetRefuse: _, ...sans } = e;
  if (debits) return { ...sans, investi: investiAccru(e.investi, debits) };
  return sans.dette ? { ...sans, dette: { ...sans.dette, impayes: sans.dette.impayes + 1 } } : sans;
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

/** L'Entreprise `e` dont les investisseurs refusent (`refuse`), ou non, de payer l'intérêt à la clôture. PUR. ADE3 07 l.23 */
export function entrepriseQuiRefuse(e: Entreprise, refuse: boolean): Entreprise {
  const { interetRefuse: _, ...sans } = e;
  return refuse ? { ...sans, interetRefuse: true } : sans;
}
