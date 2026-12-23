/**
 * LES MANDATS (`Casier.mandats`, MyEdO/game#7467, plan `docs/plans/2026-12-22-chasseurs-de-primes.md`) : ceux qui courent
 * dans le monde, l'offre que chacun met au tableau d'annonces de son lieu (`lieux-services.json`, champ `affiche`), et les
 * chasses que mènent les compagnies qui l'ont prise (`Objective.mandat`). DSLF 102 ; DSLF 104
 */
import type { Jeu, Objective } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { IdDeCompagnie } from './designations';
import type { Combatant } from '../engine/types';
import type { Mandat } from '../engine/justice';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { OffreDEtablissement } from '../data/schemas/grammaire/offre';
import { graviteSchema } from '../data/schemas/grammaire/justice';
import { libelleDeValeur } from '../data/schemas/grammaire/meta';
import { formatMoney, fromBrass } from '../engine/money';
import { nomDe } from '../engine/nom';
import { garanti } from '../lib/garanti';
import { t } from '../i18n';
import { compagnieDeLaPlace, compagnieParId, designeLaCompagnie, herosPlaces, placeDuHeros } from './compagnies';
import { etablissementDuLieu } from './justiceFlow';
import { designeLeLieu, villeDuLieu } from './worldMap';
import { memeVille } from '../engine/factions';
import { etablissementsBatis } from '../engine/croissances';
import { catalogueDu } from '../engine/catalogueDu';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';

/** Le mandat `mandat` contre le héros `cible`, membre de la compagnie `compagnie`. */
export interface MandatDuMonde { cible: Combatant; compagnie: IdDeCompagnie; mandat: Mandat }

/** Une chasse : l'objectif qui la porte et le mandat qu'il vise, sa cible comprise. */
export interface Chasse { objectif: Objective & Required<Pick<Objective, 'mandat'>>; vise: MandatDuMonde }

/** Ce que lisent les mandats du monde de l'état. */
export type EtatDesMandats = Pick<Jeu, 'party' | 'compagnies' | 'detenus' | 'compagnieDuGroupe'>;

/** Les mandats du héros `cible`, avec sa compagnie ; aucun pour un détenu. */
function mandatsDuHeros(s: EtatDesMandats, cible: Combatant): MandatDuMonde[] {
  const place = cible.casier?.mandats && placeDuHeros(s, cible.id);
  return place && place.ou !== 'geole' ? cible.casier!.mandats!.map((mandat) => ({ cible, compagnie: compagnieDeLaPlace(s, place), mandat })) : [];
}

/** Les mandats ouverts du monde : ceux d'un recherché vivant et libre. DSLF 102 l.21-25 */
export const mandatsOuverts = (s: EtatDesMandats): MandatDuMonde[] => herosPlaces(s).flatMap((h) => (h.dead ? [] : mandatsDuHeros(s, h)));

/** Le mandat que vise l'objectif `o`, que sa cible vive ou non ; `undefined` clos, ou sa cible de la compagnie qui la chasse. */
function mandatVise(s: EtatDesMandats, o: Chasse['objectif']): MandatDuMonde | undefined {
  const cible = placeDuHeros(s, o.mandat.cible)?.heros;
  const vise = cible && mandatsDuHeros(s, cible).find(({ mandat }) => mandat.lieu === o.mandat.lieu);
  return vise?.compagnie === chasseurDe(s, o) ? undefined : vise;
}

/** La compagnie qui porte l'objectif `o`. */
const chasseurDe = (s: Pick<Jeu, 'compagnieDuGroupe'>, o: Objective): IdDeCompagnie =>
  (o.porteur && 'compagnie' in o.porteur ? o.porteur.compagnie : s.compagnieDuGroupe);

const estUneChasse = (o: Objective): o is Chasse['objectif'] => o.mandat !== undefined;

/** Les chasses de la compagnie `compagnie`, la prime la plus haute d'abord, morts compris. DSLF 102 */
export const chassesDe = (s: EtatDesMandats & Pick<Jeu, 'objectives'>, compagnie: IdDeCompagnie): Chasse[] =>
  s.objectives.filter(estUneChasse).filter((o) => chasseurDe(s, o) === compagnie)
    .flatMap((objectif) => { const vise = mandatVise(s, objectif); return vise ? [{ objectif, vise }] : []; })
    .sort((a, b) => b.vise.mandat.vivant - a.vise.mandat.vivant);

/** L'objectif `o` chasse-t-il encore : sans mandat, oui ; sinon le sien est ouvert et sa cible vit. */
export function chasseEncore(s: EtatDesMandats, o: Objective): boolean {
  const vise = estUneChasse(o) ? mandatVise(s, o) : undefined;
  return !estUneChasse(o) || (vise !== undefined && !vise.cible.dead);
}

/** Le lieu où la chasse `c` se joue ce tour : celui où se tient sa cible ; cachée (`Compagnie.cachee`), celui du mandat tant
 *  que le chasseur n'en a pas la piste (`Objective.mandat.piste`) ; `undefined` en route. DSLF 104 l.7-13 */
export function lieuDeLaTraque(s: Pick<Jeu, 'compagnies'>, { objectif: { mandat }, vise }: Chasse): IdDeLieu | undefined {
  const sienne = compagnieParId(s, vise.compagnie);
  return sienne?.cachee && !mandat.piste ? mandat.lieu : sienne?.position?.lieu;
}

/** Les lieux où se joue la chasse de l'objectif `o` (`lieuDeLaTraque`), et celui vers lequel marche sa cible ; `undefined`
 *  sans mandat. Lus par la conduite de l'IA (`ordreDeLIA`). */
export function lieuxDeLaCible(s: EtatDesMandats & Pick<Jeu, 'tourDeCampagne'>, o: Objective): IdDeLieu[] | undefined {
  if (!estUneChasse(o)) return undefined;
  const vise = mandatVise(s, o);
  return vise === undefined ? [] : [lieuDeLaTraque(s, { objectif: o, vise }), s.tourDeCampagne?.trajets[vise.compagnie]?.vers.lieu].filter((l) => l !== undefined);
}

/** Les compagnies que la compagnie `compagnie` tient à combattre : celles d'une cible qui a refusé de se rendre à elle
 *  (`Objective.mandat.refus`). Lues par `seBattent`. DSLF 104 l.17 */
export const compagniesQuiRefusent = (s: EtatDesMandats & Pick<Jeu, 'objectives'>, compagnie: IdDeCompagnie): IdDeCompagnie[] =>
  chassesDe(s, compagnie).filter(({ objectif, vise }) => objectif.mandat.refus && !vise.cible.dead).map(({ vise }) => vise.compagnie);

/** Les lieux de la carte dont le tableau d'annonces affiche un mandat ouvert (`mandatsOuverts`). */
export const lieuxDesMandats = (s: EtatDesAffiches): IdDeLieu[] =>
  [...new Set(mandatsOuverts(s).map(({ mandat }) => mandat.lieu))].filter((l) => etablissementDuLieu(s, l, (sorte) => sorte.affiche === true) !== undefined);

/** Le récit du mandat `m` : sa mise à prix, avec la compagnie de sa cible et le lieu où elle fut vue ; cachée
 *  (`Compagnie.cachee`), sa cachette quand le chasseur en a la `piste`, sinon rien d'elle. Lu par son avis et par
 *  l'objectif de la chasse. DSLF 102 l.9 ; MyEdO/game#7467 */
export function recitDuMandat(s: EtatDesMandats & Pick<Jeu, 'worldMap'>, { cible, compagnie, mandat }: MandatDuMonde, piste?: true): string {
  const nom = nomDe(cible);
  const [vivant, mort] = [mandat.vivant, mandat.mort ?? 0].map((prime) => formatMoney(fromBrass(prime)));
  const { cachee, position } = garanti(compagnieParId(s, compagnie), compagnie, 'compagnie du recherché');
  const ou = cachee && !piste ? undefined : position?.lieu;
  return t('mandat.recit', {
    qui: cachee ? nom : t('mandat.deLaCompagnie', { nom, compagnie: designeLaCompagnie(s, compagnie).nom }), lieu: designeLeLieu(s.worldMap, mandat.lieu).nom,
    motif: mandat.gravite ? t('mandat.motif.delit', { gravite: libelleDeValeur(graviteSchema, mandat.gravite).toLowerCase() }) : t('mandat.motif.poseur'),
    prime: mandat.mort === undefined ? t('mandat.prime.vivant', { montant: vivant }) : t('mandat.prime.mortOuVif', { montant: vivant, mort }),
  }) + (ou === undefined ? '' : t(cachee ? 'mandat.cachette' : 'mandat.vu', { lieu: designeLeLieu(s.worldMap, ou).nom }));
}

/** Ce que lit l'affiche d'un lieu : les mandats du monde, la carte et le catalogue de la partie. */
type EtatDesAffiches = EtatDesMandats & Pick<Jeu, 'worldMap'> & Partial<CatalogueDeLaPartie>;

/** L'accès réservé des avis placardés du lieu `lieu` : celui de la première sorte à `avisSous` bâtie dans sa ville
 *  (`memeVille`) ; `undefined` : ils sont à tous. DSLF 104 l.39 */
function accesDesAvis(s: EtatDesAffiches, lieu: IdDeLieu): Pick<OffreDEtablissement, 'when' | 'refus'> | undefined {
  const cat = catalogueDu(s);
  const ville = { villeDuLieu: (l: IdDeLieu) => villeDuLieu(s.worldMap, l) };
  const batie = (id: string): boolean => (s.worldMap?.places ?? []).some((p) => memeVille(ville, p.id, lieu) && etablissementsBatis(p, [id], cat).length > 0);
  const sorte = collectionDuCatalogue('lieuxServices', cat).find((x) => x.avisSous && batie(x.id));
  return sorte?.avisSous && { when: sorte.avisSous, refus: garanti(sorte.refusDesAvis, sorte.id, 'refus des avis') };
}

/** L'offre du mandat `m` : un contrat qui pose l'objectif de la chasse, son récit (`recitDuMandat`), sa prime vivant au
 *  solde, sous l'accès réservé de la ville quand il est placardé (`accesDesAvis`). DSLF 102 l.9 ; DSLF 104 l.39 */
function offreDuMandat(s: EtatDesAffiches, m: MandatDuMonde): OffreDEtablissement {
  const { cible, mandat } = m;
  const id = `mandat-${mandat.lieu}-${cible.id}`;
  const titre = t('mandat.prime', { nom: nomDe(cible) });
  return {
    id, label: titre, when: { kind: 'all', of: [] }, ...(mandat.placarde ? accesDesAvis(s, mandat.lieu) : undefined),
    flow: { kind: 'effet', effet: {
      type: 'setObjective', id, titre, desc: recitDuMandat(s, m), montantAuSolde: { brass: mandat.vivant }, mandat: { cible: cible.id, lieu: mandat.lieu },
      ...(mandat.poseur ? { poseur: { faction: { id: mandat.poseur } } } : {}),
    } },
  };
}

/** Les offres du tableau d'annonces du lieu `lieu` à la compagnie `compagnie` : une par mandat ouvert de ce lieu
 *  (`mandatsOuverts`), hors ceux de ses membres et ceux que pose sa faction. DSLF 102 l.9 */
export const offresDesMandats = (s: EtatDesAffiches, lieu: IdDeLieu, compagnie: IdDeCompagnie): OffreDEtablissement[] =>
  mandatsOuverts(s).filter((m) => m.mandat.lieu === lieu && m.compagnie !== compagnie && (m.mandat.poseur === undefined || compagnieParId(s, compagnie)?.faction !== m.mandat.poseur))
    .map((m) => offreDuMandat(s, m));
