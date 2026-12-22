/**
 * L'ADHÉSION D'UN HÉROS À UN ÉTABLISSEMENT QU'IL NE TIENT PAS (`EtatDeLEtablissement.membres`), d'une sorte qui fixe un quota
 * (`quotaParNiveau`) : il le rejoint et lui doit son quota chaque mois ; et le receleur qu'un de ses niveaux met au
 * service des siens (`recel`, `EtatDeLEtablissement.recels`). DSLF 061 l.11 ; DSLF 066 l.31-35
 */
import type { Get, Set } from './flowTypes';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { catalogueDu } from '../engine/catalogueDu';
import { rangDuMois } from '../engine/clock';
import { entreeDeDonnee, type EntreeDuJournal } from '../engine/journal';
import { etablissementDe, etablissementsDeLAdhesion, memeVille, tenantDe, type MondeEnLecture } from '../engine/factions';
import { niveauPour } from '../engine/croissances';
import { enPieces, fromBrass, gainDeStatut, toBrass } from '../engine/money';
import { actorStatus } from '../engine/social';
import type { Combatant } from '../engine/types';
import { nomDe } from '../engine/nom';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import type { RefDeLieu } from '../data/schemas/grammaire/lieu';
import type { IdDeLieu } from '../lib/idDeLieu';
import { garanti } from '../lib/garanti';
import { carteAvecLeNoeud, ecrireLaCarte, nomDuLieu, type PlaceService, type WorldMap } from './worldMap';
import { conditionCtxDe, debitBourse, type EtatDesConditions } from './bourseFlow';

/** Les établissements de la carte de `monde` et leur nœud. */
const poses = (monde: Pick<Jeu, 'worldMap'>): { ref: RefDeLieu; service: PlaceService }[] =>
  (monde.worldMap?.places ?? []).flatMap((p) => (p.services ?? []).map((service) => ({ ref: { lieu: p.id, etablissement: service.id }, service })));

/** Le héros `heroId` est-il membre de `service` ? */
const estMembre = (service: PlaceService, heroId: string): boolean => !!service.membres?.some((m) => m.id === heroId);

/** La carte `carte` où l'établissement `ref` a les membres `f` des siens ; une liste vide ne s'écrit pas. SEUL écrivain des
 *  membres. */
const avecLesMembres = (carte: WorldMap, ref: RefDeLieu, f: (membres: NonNullable<PlaceService['membres']>) => NonNullable<PlaceService['membres']>): WorldMap =>
  carteAvecLeNoeud(carte, ref, (noeud) => {
    const { membres, ...sans } = noeud as PlaceService;
    const neufs = f(membres ?? []);
    return (neufs.length ? { ...sans, membres: neufs } : sans) as typeof noeud;
  });

/** La carte `carte` où le héros `heroId` n'est plus membre d'aucun établissement de la sorte `sorte`. DSLF 061 l.11 */
export const carteQuittee = (carte: WorldMap, heroId: string, sorte: string): WorldMap =>
  poses({ worldMap: carte }).filter(({ service }) => service.kind.id === sorte && estMembre(service, heroId))
    .reduce((c, { ref }) => avecLesMembres(c, ref, (membres) => membres.filter((m) => m.id !== heroId)), carte);

/** Les établissements de la sorte `sorte` de la ville du groupe que le héros `heroId` peut rejoindre
 *  (`etablissementsDeLAdhesion`). PUR. */
export function etablissementsARejoindre(s: EtatDesConditions, heroId: string, sorte: string): { ref: RefDeLieu; service: PlaceService }[] {
  const { monde } = conditionCtxDe(s);
  if (monde?.lieuEvalue === undefined) return [];
  return etablissementsDeLAdhesion(monde, heroId, [sorte], monde.lieuEvalue, 'aRejoindre', moisDe(s))
    .map((ref) => ({ ref, service: garanti(etablissementDe(s.worldMap ?? null, ref), ref.lieu, 'établissement à rejoindre') }));
}

/** Le rang du mois de l'état (`rangDuMois`). */
const moisDe = (s: Pick<Jeu, 'gameTime'> & Partial<CatalogueDeLaPartie>): number => rangDuMois(s.gameTime, catalogueDu(s));

/** L'entrée du journal de l'adhésion `fait` de `hero` à l'établissement `ref`. */
const entreeDeLAdhesion = (s: Pick<Jeu, 'worldMap'>, hero: Combatant, ref: RefDeLieu, fait: 'rejoint' | 'acquitte'): EntreeDuJournal =>
  entreeDeDonnee({ category: 'lieuxServices', id: garanti(etablissementDe(s.worldMap, ref), ref.lieu, 'établissement du membre').kind.id }, { nature: 'adhesion', fait, nom: nomDe(hero), lieu: nomDuLieu(s.worldMap, ref.lieu) });

/** Le héros `heroId` devient membre de l'établissement `ref`, son quota dû à partir du mois suivant, et quitte celui de la
 *  même sorte dont il l'était ; un établissement qu'il ne peut rejoindre (`etablissementsARejoindre`) ne l'admet pas. Rend
 *  l'entrée du journal qui le dit. DSLF 061 l.11 */
export function adherer(get: Get, set: Set, heroId: string, sorte: string, ref: RefDeLieu): EntreeDuJournal[] {
  const s = get();
  const hero = s.party.find((h) => h.id === heroId);
  if (!hero || !etablissementsARejoindre(s, heroId, sorte).some((x) => x.ref.lieu === ref.lieu && x.ref.etablissement === ref.etablissement)) return [];
  ecrireLaCarte(get, set, (carte) => avecLesMembres(carteQuittee(carte, heroId, sorte), ref, (membres) => [...membres, { id: heroId, quota: moisDe(s) }]));
  return [entreeDeLAdhesion(get(), hero, ref, 'rejoint')];
}

/** Tient pour payé jusqu'au mois de l'état le quota que doit le héros `heroId` aux établissements `refs`. */
const quotaAJour = (get: Get, set: Set, heroId: string, refs: readonly RefDeLieu[]): void => {
  const quota = moisDe(get());
  ecrireLaCarte(get, set, (carte) => refs.reduce((c, ref) => avecLesMembres(c, ref, (membres) => membres.map((m) => (m.id === heroId ? { ...m, quota } : m))), carte));
};

/** Le héros `heroId` ne doit plus rien à l'établissement de la sorte `sorte` dont il est membre dans la ville du groupe ;
 *  rend l'entrée du journal qui le dit, aucune sans dette. MCLB 06 l.88 */
export function acquitterLeQuota(get: Get, set: Set, heroId: string, sorte: string): EntreeDuJournal[] {
  const s = get();
  const { monde } = conditionCtxDe(s);
  const hero = s.party.find((h) => h.id === heroId);
  if (!hero || monde?.lieuEvalue === undefined) return [];
  const dus = etablissementsDeLAdhesion(monde, heroId, [sorte], monde.lieuEvalue, 'enDette', moisDe(s));
  quotaAJour(get, set, heroId, dus);
  return dus.map((ref) => entreeDeLAdhesion(s, hero, ref, 'acquitte'));
}

/** Le quota que doit un héros à la clôture de l'interlude : son établissement, son montant en sous de cuivre, et s'il le
 *  paie. DSLF 061 l.11 */
export interface QuotaDeCloture { heroId: string; etablissement: RefDeLieu; montant: number; paye: boolean }

/** Les quotas que doivent à la clôture les héros vivants du groupe : une pièce de leur Échelon par unité du quota de la
 *  sorte (`quotaParNiveau`), par niveau de l'établissement et par mois commencé depuis le dernier payé ; payé si
 *  `disponible`, en sous de cuivre, le couvre en entier, sinon il reste dû. PUR. DSLF 061 l.11 */
export function quotasDeCloture(s: EtatDesConditions & Pick<Jeu, 'worldMap'>, disponible: (h: Combatant) => number): QuotaDeCloture[] {
  const cat = catalogueDu(s);
  const { monde } = conditionCtxDe(s);
  if (!monde) return [];
  return s.party.filter((h) => !h.dead).flatMap((h) => {
    let reste = disponible(h);
    return poses(s).flatMap(({ ref, service }): QuotaDeCloture[] => {
      const dus = moisDe(s) - (service.membres?.find((m) => m.id === h.id)?.quota ?? Infinity);
      const pieces = dus > 0 ? dus * niveauPour(monde, ref.lieu, service) * (entreeDe('lieuxServices', service.kind.id, cat)?.quotaParNiveau ?? 0) : 0;
      const montant = toBrass(enPieces(gainDeStatut(actorStatus(h, cat).tier, 1).unite, pieces));
      if (montant <= 0) return [];
      const paye = reste >= montant;
      if (paye) reste -= montant;
      return [{ heroId: h.id, etablissement: ref, montant, paye }];
    });
  });
}

/** Règle les quotas du devis de clôture (`quotasDeCloture`) : chacun débité et tenu pour payé, ou resté dû ; rend les entrées
 *  du journal qui les disent. DSLF 061 l.11 */
export function reglerLesQuotas(get: Get, set: Set, quotas: readonly QuotaDeCloture[]): EntreeDuJournal[] {
  return quotas.map(({ heroId, etablissement, montant, paye }) => {
    const hero = garanti(get().party.find((h) => h.id === heroId), heroId, 'membre qui doit son quota');
    const regle = paye && debitBourse(get, set, heroId, fromBrass(montant), { motif: 'interlude' });
    if (regle) quotaAJour(get, set, heroId, [etablissement]);
    const sorte = garanti(etablissementDe(get().worldMap, etablissement), etablissement.lieu, 'établissement du membre').kind.id;
    return entreeDeDonnee({ category: 'lieuxServices', id: sorte }, { nature: 'quota', nom: nomDe(hero), montant, paye: regle });
  });
}

/** Le receleur qui sert le héros `heroId` dans la ville du lieu `lieu` : celui d'un établissement qu'il tient ou dont il est
 *  membre sans dette, au niveau de cet établissement (`recel`), et la valeur qu'il écoule encore pour lui ce mois-ci, en
 *  sous de cuivre ; `undefined` : aucun. PUR. DSLF 061 l.5 ; DSLF 066 l.31-35 */
export function receleurDuHeros(s: Pick<Jeu, 'worldMap' | 'gameTime'> & Partial<CatalogueDeLaPartie>, monde: MondeEnLecture, heroId: string, lieu: IdDeLieu): { ref: RefDeLieu; reste: number } | undefined {
  const mois = moisDe(s);
  const siens = poses(s).filter(({ ref, service }) => {
    const tenant = tenantDe(monde, ref);
    return memeVille(monde, ref.lieu, lieu) && ((tenant !== null && 'heros' in tenant && tenant.heros.id === heroId)
      || service.membres?.some((m) => m.id === heroId && m.quota >= mois));
  });
  for (const { ref, service } of siens) {
    const plafond = entreeDe('lieuxServices', service.kind.id, catalogueDu(s))?.niveaux?.[niveauPour(monde, ref.lieu, service) - 1]?.recel;
    if (plafond === undefined) continue;
    const ecoule = service.recels?.find((r) => r.id === heroId && r.mois === mois)?.brass ?? 0;
    return { ref, reste: Math.max(0, plafond - ecoule) };
  }
  return undefined;
}

/** Compte au héros `heroId` les biens d'une valeur `brass`, en sous de cuivre, que le receleur de l'établissement `ref`
 *  vient d'écouler ; les mois passés s'oublient. SEUL écrivain des recels. DSLF 066 l.31-35 */
export function noterLeRecel(get: Get, set: Set, ref: RefDeLieu, heroId: string, brass: number): void {
  const mois = moisDe(get());
  ecrireLaCarte(get, set, (carte) => carteAvecLeNoeud(carte, ref, (noeud) => {
    const recels = ((noeud as PlaceService).recels ?? []).filter((r) => r.mois === mois);
    const ecoule = recels.find((r) => r.id === heroId)?.brass ?? 0;
    return { ...noeud, recels: [...recels.filter((r) => r.id !== heroId), { id: heroId, mois, brass: ecoule + brass }] };
  }));
}
