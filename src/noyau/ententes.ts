/**
 * L'ENTENTE DES FACTIONS EN PARTIE (MyEdO/game#7194) : ce que leurs actes notent chez chacune envers une autre, ou envers la compagnie d'un
 * joueur, jugée pour elle-même (`EtatDeJeu.reputations`), et leur compte à la clôture du tour (`engine/entente.ts`). CRB 028 l.158 ; Lustria 17 l.35
 */
import type { Compagnie, Jeu } from './etat';
import type { Get, Set as Ecrire } from './flowTypes';
import type { IdDeCompagnie } from './designations';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { Id } from '../data/schemas/grammaire/ref';
import type { IdDeLieu, IdDeRegion } from '../lib/idDeLieu';
import type { Attitude } from '../data/schemas/grammaire/faction';
import type { ConstatDeRelation } from '../data/schemas/grammaire/jauge';
import { regle } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { catalogueDu } from '../engine/catalogueDu';
import { attitudeDuScore, ententeComptee, ententeNotee, ententePosee, estNote, pireEntente, scoreDeLAttitude } from '../engine/entente';
import { attitudeDeclaree, cranEntre, noeudsDuLieu, relationsDe, tenantDe, type Partie } from '../engine/factions';
import { jaugeDuCatalogue, palierDeLaJauge, type EtatDeJauge } from '../engine/jauges';
import { garanti } from '../lib/garanti';
import { memoParValeur } from '../lib/memoParIdentite';
import { compagnieParId, designeLaCompagnie, estDUnJoueur } from './compagnies';
import { deSansFenetre } from './testSansFenetre';
import { villeDuLieu } from './worldMap';

type EnJeu = Jeu & Partial<CatalogueDeLaPartie>;
type IdDeFaction = Id<'faction'>;

/** La partie que juge une faction : la compagnie d'un joueur, elle-même, ou une faction. */
export type Jugee = { readonly id: IdDeCompagnie; readonly faction?: IdDeFaction | undefined } | { readonly id?: undefined; readonly faction: IdDeFaction };

/** Qui répond des actes de la compagnie `c` : elle-même quand un joueur la mène, le joueur que sert une garde, sinon sa faction ; `undefined` : personne. PUR. */
function repond(c: Compagnie): Jugee | undefined {
  const id = estDUnJoueur(c) ? c.id : c.sert;
  if (id !== undefined) return { id, faction: c.faction };
  return c.faction === undefined ? undefined : { faction: c.faction };
}

/** Qui répond des actes des compagnies `ids`, chacun une fois. PUR. */
export const partiesDe = (s: EnJeu, ids: readonly IdDeCompagnie[]): Jugee[] =>
  [...new Map(ids.flatMap((id) => {
    const c = compagnieParId(s, id);
    const p = c && repond(c);
    return p ? [[p.id ?? p.faction, p] as const] : [];
  })).values()];

/** L'entente qu'a posée en partie la faction `de` envers `p`. PUR. */
const posee = (s: EnJeu, de: IdDeFaction, p: Jugee): EtatDeJauge | undefined => (p.id === undefined ? s.ententes[de]?.[p.faction] : s.reputations[p.id]?.[de]);

/** Le score où l'entente de la faction `de` envers `p` revient d'elle-même : pour une compagnie, ce que vaut sa faction ; sinon ce que `de` déclare au catalogue. PUR. */
function naturelDe(s: EnJeu, de: IdDeFaction, p: Jugee): number {
  const cat = catalogueDu(s);
  if (p.faction === undefined) return scoreDeLAttitude('neutre', cat);
  return (p.id === undefined ? undefined : s.ententes[de]?.[p.faction]?.score) ?? scoreDeLAttitude(attitudeDeclaree(cat, de, p.faction), cat);
}

/** Le score de ce que la faction `de` pense de la partie `p`, posé en partie ou naturel (`naturelDe`). PUR. */
export const ententeEnvers = (s: EnJeu, de: IdDeFaction, p: Jugee): number => posee(s, de, p)?.score ?? naturelDe(s, de, p);

/** La faction `de` a-t-elle noté cette semaine le constat `fait` de la partie `p`. PUR. */
export const aDejaNote = (s: EnJeu, de: IdDeFaction, p: Jugee, fait: ConstatDeRelation): boolean => estNote(posee(s, de, p), fait, catalogueDu(s));

/** L'entente de la faction `de` envers la partie `p` tombe à l'attitude `a`, si elle n'est déjà pire. */
export function faireTomberLEntente(get: Get, set: Ecrire, de: IdDeFaction, p: Jugee, a: Attitude): void {
  const s: EnJeu = get();
  const cat = catalogueDu(s);
  const bas = ententePosee(a, s.gameTime, cat);
  if (ententeEnvers(s, de, p) > bas.score) ecrireLEntente(set, de, p, bas);
}

/** Écrit l'entente de la faction `de` envers `p` ; absente : elle revient à son naturel (`naturelDe`). */
function ecrireLEntente(set: Ecrire, de: IdDeFaction, p: Jugee, etat: EtatDeJauge | undefined): void {
  set((s: Jeu) => {
    if (p.id === undefined) {
      const { [p.faction]: _avant, ...autres } = s.ententes[de] ?? {};
      return { ententes: { ...s.ententes, [de]: etat ? { ...autres, [p.faction]: etat } : autres } };
    }
    const { [de]: _avant, ...autres } = s.reputations[p.id] ?? {};
    return { reputations: { ...s.reputations, [p.id]: etat ? { ...autres, [de]: etat } : autres } };
  });
}

/** Note chez les factions `chez` le constat `fait` envers chacune des parties `envers` ; il se compte à la fin de la semaine. Rien envers les siens, ni sous la règle éteinte. */
export function noterLEntente(get: Get, set: Ecrire, chez: readonly (IdDeFaction | undefined)[], envers: readonly Jugee[], fait: ConstatDeRelation): void {
  const cat = catalogueDu(get());
  if (!regle('diplomatie', cat)) return;
  for (const de of new Set(chez)) for (const p of envers) {
    if (de === undefined || de === p.faction) continue;
    const s: EnJeu = get();
    ecrireLEntente(set, de, p, ententeNotee(posee(s, de, p) ?? { score: naturelDe(s, de, p), depuis: s.gameTime }, fait, cat));
  }
}

/** Note chez chaque faction des compagnies `chez` le constat `fait` envers qui répond des compagnies `envers`. */
export function noterEntreLesCamps(get: Get, set: Ecrire, chez: readonly IdDeCompagnie[], envers: readonly IdDeCompagnie[], fait: ConstatDeRelation): void {
  const s = get();
  noterLEntente(get, set, chez.map((id) => compagnieParId(s, id)?.faction), partiesDe(s, envers), fait);
}

/** Les villes où la partie `p` a une place : un lieu ou un établissement que tient elle, sa faction, ou la compagnie qu'elle sert, ou une présence déclarée de sa faction. PUR. */
export function placesEnVille(s: Pick<EnJeu, 'worldMap' | 'tenants'>, p: Partie): Set<IdDeRegion> {
  const sienne = (lieu: NonNullable<Jeu['worldMap']>['places'][number]) =>
    (p.faction !== undefined && (lieu.presences?.includes(p.faction) ?? false))
    || noeudsDuLieu(lieu).some((ref) => {
      const tenant = tenantDe(s, ref);
      return tenant !== null && ('compagnie' in tenant ? tenant.compagnie.id === (p.sert ?? p.id) : 'faction' in tenant && tenant.faction.id === p.faction);
    });
  return new Set((s.worldMap?.places ?? []).filter(sienne).flatMap((l) => villeDuLieu(s.worldMap, l.id) ?? []));
}

/** Les villes où la partie `p` a une place (`placesEnVille`) ou une compagnie. PUR. */
const villesDe = (s: EnJeu, p: Jugee): Set<IdDeRegion> => new Set([...placesEnVille(s, p),
  ...s.compagnies.flatMap((c) => ((p.id === undefined ? c.faction === p.faction : c.id === p.id) && c.position ? villeDuLieu(s.worldMap, c.position.lieu) ?? [] : []))]);

/** Les parties qui ont une place dans la ville `ville` (`placesEnVille`), chacune une fois. PUR. */
function citadinesDe(s: Pick<EnJeu, 'worldMap' | 'tenants'>, ville: IdDeRegion): Partie[] {
  const factions = new Set<IdDeFaction>();
  const compagnies = new Set<IdDeCompagnie>();
  for (const lieu of s.worldMap?.places ?? []) {
    if (villeDuLieu(s.worldMap, lieu.id) !== ville) continue;
    for (const f of lieu.presences ?? []) factions.add(f);
    for (const ref of noeudsDuLieu(lieu)) {
      const tenant = tenantDe(s, ref);
      if (tenant && 'faction' in tenant) factions.add(tenant.faction.id);
      if (tenant && 'compagnie' in tenant) compagnies.add(tenant.compagnie.id);
    }
  }
  return [...[...factions].map((faction) => ({ faction })), ...[...compagnies].map((id) => ({ id }))];
}

/** Ce qu'une partie est dans une ville attaquée : du dehors et en guerre avec elle, ou l'une des siennes. */
export type RangDansLaVille = 'assaillante' | 'citadine';

/** L'union d'une ville contre qui l'attaque : `rang`, celui de chaque partie, qu'elle y soit ou non, `undefined` quand l'attaque ne la regarde pas ;
 *  `attaquee`, une assaillante s'y tient. */
export interface UnionDUneVille { readonly rang: (p: Partie) => RangDansLaVille | undefined; readonly attaquee: boolean }

/** L'union de la ville du lieu `lieu` : l'assaillante est une compagnie qu'admet `enLice`, sans place dans la ville (`placesEnVille`) et en guerre (`cranEntre`) avec l'une de celles qui
 *  y en ont. `null` hors d'une ville. PUR. Lustria 17 l.35 ; Lustria 18 l.25 ; MyEdO/game#7194 ; MyEdO/game#8005 */
export function unionDesVilles(s: EnJeu, enLice: (c: Compagnie) => boolean): (lieu: IdDeLieu) => UnionDUneVille | null {
  if (!regle('diplomatie', catalogueDu(s))) return () => null;
  const relations = relationsDe(s);
  const unionDe = memoParValeur((ville: IdDeRegion): UnionDUneVille => {
    const citadines = citadinesDe(s, ville);
    const assaillante = (c: Compagnie) => enLice(c) && !placesEnVille(s, c).has(ville) && citadines.some((p) => cranEntre(relations, c, p) === 'guerre');
    const rangs = new Map<string, RangDansLaVille | undefined>();
    const rangDe = (p: Partie): RangDansLaVille | undefined => {
      const c = p.id === undefined ? undefined : compagnieParId(s, p.id);
      return c && assaillante(c) ? 'assaillante' : placesEnVille(s, p).has(ville) ? 'citadine' : undefined;
    };
    return {
      rang: (p) => {
        const cle = JSON.stringify([p.id, p.faction, p.sert]);
        if (!rangs.has(cle)) rangs.set(cle, rangDe(p));
        return rangs.get(cle);
      },
      attaquee: s.compagnies.some((c) => c.position && villeDuLieu(s.worldMap, c.position.lieu) === ville && assaillante(c)),
    };
  });
  return (lieu) => {
    const ville = villeDuLieu(s.worldMap, lieu);
    return ville === undefined ? null : unionDe(ville);
  };
}

/** Compte à la clôture d'un tour l'entente de toutes les factions (`ententeComptee`), dés du monde en silence, et dit au journal chaque attitude qui change ; entre deux
 *  parties d'une même ville, leurs actes ne la font pas passer sous `hostile`. DSLF 060 l.49 ; MyEdO/game#7191 */
export function compterLesEntentes(get: Get, set: Ecrire): void {
  const s: EnJeu = get();
  const cat = catalogueDu(s);
  if (!regle('diplomatie', cat)) return;
  const vivantes = Object.fromEntries(Object.entries(s.reputations).filter(([id]) => compagnieParId(s, id)));
  set({ reputations: vivantes });
  const posees = (e: Readonly<Partial<Record<IdDeFaction, EtatDeJauge>>> | undefined) => Object.entries(e ?? {}) as [IdDeFaction, EtatDeJauge][];
  const envers: [IdDeFaction, Jugee, EtatDeJauge][] = [
    ...(Object.keys(s.ententes) as IdDeFaction[]).flatMap((de) => posees(s.ententes[de]).map(([faction, etat]): [IdDeFaction, Jugee, EtatDeJauge] => [de, { faction }, etat])),
    ...Object.entries(vivantes).flatMap(([id, r]) => posees(r).map(([de, etat]): [IdDeFaction, Jugee, EtatDeJauge] => [de, { id, faction: compagnieParId(s, id)!.faction }, etat])),
  ];
  for (const [de, p, avant] of envers) {
    const naturel = naturelDe(get(), de, p);
    const chezElle = villesDe(s, { faction: de });
    const plancher = [...villesDe(s, p)].some((v) => chezElle.has(v)) ? pireEntente('hostile', cat) : 0;
    const apres = ententeComptee(avant, { naturel, plancher }, s.gameTime, deSansFenetre, cat);
    ecrireLEntente(set, de, p, apres.score === naturel && !apres.notes ? undefined : apres);
    if (attitudeDuScore(apres.score, cat) === attitudeDuScore(avant.score, cat)) continue;
    const palier = garanti(palierDeLaJauge(jaugeDuCatalogue('entente', cat), apres.score), String(apres.score), 'palier d’une entente');
    const nomme = (id: IdDeFaction) => ({ id, nom: refLabel('factions', { id }, undefined, cat) });
    get().ecrireAuJournal({ sorte: 'tour', fait: {
      genre: 'entente', numero: s.tourDeCampagne!.numero, faction: nomme(de), envers: p.id === undefined ? nomme(p.faction) : designeLaCompagnie(s, p.id), palier: { id: palier.id, nom: palier.label },
    } });
  }
}
