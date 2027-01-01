/**
 * LES COMPAGNIES FRANCHES (MyEdO/game#7860) : une compagnie de mercenaires se loue entière, avec son capitaine et ses hommes, pour un contrat daté
 * (`Compagnie.franche`), à une faction ou à la compagnie d'un joueur qu'elle `sert`. Ce qu'en écrivent un contrat neuf et sa fin, et ce qu'elle coûte.
 * AA 19 l.11, AA 21 l.5, l.35-39
 */
import type { Compagnie, Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { IdDeCompagnie } from './designations';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { EffectSource } from '../engine/types';
import type { SuiteDUneFranche } from '../engine/journal';
import type { Id } from '../data/schemas/grammaire/ref';
import { entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';
import { minutesParSemaine } from '../engine/clock';
import type { Troupe } from '../engine/effectifs';
import { ennemies, relationsDe } from '../engine/factions';
import { fromBrass, toBrass, type Money } from '../engine/money';
import { garanti } from '../lib/garanti';
import { avecLaCompagnie, changerLaCompagnie, compagnieParId, designeLaCompagnie } from './compagnies';
import { factionDuTenant, tenantEnPersonne } from './garde';
import { semaineDesEpees } from './soldeDesTroupes';
import { jouerLOpDeLaTenue } from './tenueFlow';
import { changerDeMaitre } from './viesDesChefs';
import { placeById } from './worldMap';

type EnJeu = Jeu & CatalogueDeLaPartie;

/** La règle des compagnies franches, enjeu de leurs Tests. */
export const REGLE_DES_FRANCHES = { kind: 'regle', id: 'compagnies-franches' } as const satisfies EffectSource;

/** Les délais d'un contrat, en semaines. Donnée maison. AA 21 l.5 ; AU2 55 l.83 */
export const delaisDuContrat = (cat: Catalogue) => garanti(entreeDe('regles', REGLE_DES_FRANCHES.id, cat)?.delaisDuContrat, REGLE_DES_FRANCHES.id, 'délais d’un contrat');

/** Qui emploie une compagnie franche : une faction, ou la compagnie d'un joueur. */
export type Employeur = { readonly faction: Id<'faction'> } | { readonly compagnie: IdDeCompagnie };

/** Des compagnies se louent-elles entières. PUR. */
export const seLouent = (s: Partial<CatalogueDeLaPartie>): boolean => regle(REGLE_DES_FRANCHES.id, catalogueDu(s)) === true;

/** La compagnie `c` est-elle à louer : franche, et sans contrat. PUR. */
export const estLibre = (c: Pick<Compagnie, 'franche'>): boolean => c.franche !== undefined && c.franche.jusqua === undefined;

/** Écrit de la compagnie franche `id` ce que `f` en fait. */
export const ecrireLaFranche = (set: Set, id: IdDeCompagnie, f: (franche: NonNullable<Compagnie['franche']>, c: Compagnie) => NonNullable<Compagnie['franche']>): void =>
  changerLaCompagnie(set, id, (c) => ({ ...c, franche: f(garanti(c.franche, id, 'compagnie franche'), c) }));

/** La compagnie `id` se loue dès le départ, avec ses `hommes` : son contrat finit dans `semaines` semaines, 0 : elle est libre. */
export function louerDesLeDepart(get: Get, set: Set, id: IdDeCompagnie, semaines: number, hommes?: readonly Troupe[]): void {
  const { gameTime, catalogue } = get();
  set((s: Jeu) => ({ compagnies: avecLaCompagnie(s.compagnies, id, (c) => ({
    ...c, ...(hommes?.length ? { effectif: { garnison: hommes.map((x) => ({ ...x })) } } : {}), franche: { depuis: gameTime, ...(semaines > 0 ? { jusqua: gameTime + semaines * minutesParSemaine(catalogue) } : {}) },
  })) }));
}

/** Dit au journal ce qu'il advient de la compagnie franche `id`. */
export const direLaFranche = (get: Get, id: IdDeCompagnie, suite: SuiteDUneFranche): void => {
  const s = get();
  s.ecrireAuJournal({ sorte: 'tour', fait: { genre: 'franche', numero: s.tourDeCampagne!.numero, compagnie: designeLaCompagnie(s, id), ...suite } });
};

/** L'employeur `e`, pour le journal. PUR. */
export const designeLEmployeur = (s: EnJeu, e: Employeur) =>
  ('compagnie' in e ? designeLaCompagnie(s, e.compagnie) : { id: e.faction, nom: garanti(entreeDe('factions', e.faction, s.catalogue), e.faction, 'faction qui emploie').label });

/** La compagnie franche `id` entre au service de `e`, absent : elle est libre. Son nouveau maître repart de la base, et ce que l'ancien lui devait s'oublie. */
export function changerDEmployeur(get: Get, set: Set, id: IdDeCompagnie, e: Employeur | undefined): void {
  const { gameTime, catalogue, compagnies } = get();
  const faction = e && ('compagnie' in e ? compagnieParId({ compagnies }, e.compagnie)?.faction : e.faction);
  changerDeMaitre(get, set, { compagnie: id });
  set((s: Jeu) => ({ compagnies: avecLaCompagnie(s.compagnies, id, ({ sert: _sert, solde: _solde, ...c }) => {
    const { jusqua: _jusqua, ...franche } = garanti(c.franche, id, 'compagnie franche');
    return {
      ...c, ...(e && 'compagnie' in e ? { sert: e.compagnie } : {}),
      franche: { ...franche, depuis: gameTime, ...(e ? { jusqua: gameTime + delaisDuContrat(catalogue).contratSemaines * minutesParSemaine(catalogue) } : {}) },
    };
  }) }));
  jouerLOpDeLaTenue(get, set, { op: 'changerDeFaction', compagnie: { id }, faction: faction === undefined ? null : { id: faction } });
}

/** La licence de lever des mercenaires au lieu où se tient la compagnie franche `c`, pour l'employeur `e` : `libre`, nul seigneur ni conseil de ville n'y règne, ou c'est lui ;
 *  `payante` ; `refusee` à un ennemi. PUR. AA 21 l.35-39 */
export function licencePour(s: EnJeu, c: Compagnie, e: Employeur): 'libre' | 'payante' | 'refusee' {
  const lieu = c.position?.lieu;
  const seigneur = lieu === undefined ? undefined : factionDuTenant(s, lieu);
  if (lieu === undefined || seigneur === undefined) return 'libre';
  const employeur = 'compagnie' in e ? compagnieParId(s, e.compagnie) : e;
  if (!employeur || employeur.faction === seigneur || ('id' in employeur && tenantEnPersonne(s, lieu, employeur))) return 'libre';
  const regne = placeById(s.worldMap!, lieu)?.gouvernement !== undefined || entreeDe('factions', seigneur, s.catalogue)?.traite === 'mariages';
  return !regne ? 'libre' : ennemies(relationsDe(s), employeur, { faction: seigneur }) ? 'refusee' : 'payante';
}

/** Ce que coûte à la compagnie `id` d'engager la franche `c` : une semaine d'avance, et autant pour la licence où il en faut une ; prolongé, le contrat n'en demande pas. PUR.
 *  Valeur maison. AA 21 l.5, l.35 */
export const prixDeLEngagement = (s: EnJeu, id: IdDeCompagnie, c: Compagnie): Money =>
  fromBrass(toBrass(semaineDesEpees(s, c.id)) * (estLibre(c) && licencePour(s, c, { compagnie: id }) === 'payante' ? 2 : 1));
