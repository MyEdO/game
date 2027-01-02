/** Les fenêtres d'influence d'un jet, prédicats purs : ce qui ferme chaque verbe, `null` quand il est ouvert. */
import type { RefDesignee } from '../../data/schemas/grammaire/ref';
import type { ChampDeReserve } from '../../engine/faits';
import type { FermetureDuJet } from '../../engine/raisonsDuRefus';
import type { RollVerb } from '../flowVerbs';
import { type Catalogue, type DepenseDeReserve, depenseOfferteDe, entreeDe, entreeOfferteDe } from '../../data/schemas/catalogue/catalogue';
import type { CeQueTeste, JetDeTest, RelanceOfferte } from '../../engine/tests';
import type { JeuLu, PendingBase } from './contrat';
import { type JetARelancer, relanceGratuite, relanceVautApres } from '../../engine/activeFlags';
import type { ActiveEffect, Combatant } from '../../engine/types';
import { catalogueDu } from '../../engine/catalogueDu';
import { compagnieDeLaPlace, effectifDeLaCompagnie, placeDuHeros } from '../compagnies';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { estUnHeros } from '../../engine/relations';
import { recoitLaCorruption } from '../../engine/corruption';
import { champVarie, valeurDeLaReserve } from '../../engine/talentEffects';
import { chanceInterdite } from '../../engine/skills';


// FENÊTRES D'INFLUENCE — prédicats PURS, écrits UNE fois, à côté des ops qui les exécutent
// (`opReroll`, `opBonusSL`, `opDarkPact`, `opForceSuccess`) et qui les appellent pour se garder. Ils rendent
// ce qui FERME le verbe (`FermetureDuJet`), `null` quand il est ouvert. La coquille d'affichage les consomme
// (rangée, influence, Chance), et la fabrique les compose en `fermetures` pour le
// lecteur des verbes ouverts (`verbesOuverts.ts`) : une modale ne déclare que les FAITS de son jet, jamais une
// éligibilité.
//
// Ce qu'ils NE disent PAS : si le flux OFFRE le verbe. Cela se lit à la PRÉSENCE du handler
// (`onReroll`/`onDarkPact`/`onForce`) — un flux qui n'offre pas la Résilience ne passe pas `onForce`,
// et aucun booléen ne peut le rallumer.


/** Les fermetures dont la fenêtre affiche le geste refusé avec sa raison. */
export const FERMETURES_DITES: ReadonlySet<FermetureDuJet> = new Set<FermetureDuJet>([
  'choixCritiqueDu', 'actionEngagee', 'etapeHoteEnAttente', 'horsSiege', 'noteNonCouverte', 'revenusObliges', 'choixAReprendre', 'influencesDues',
]);

/** Ce qui ferme chaque verbe de jet (`null` : ouvert), clôture (`valider`) comprise, lu par `RollFlowHandlers.fermetures`. */
export type FermeturesDuJet = Record<RollVerb, FermetureDuJet | null>;

/** Ce que dit le forçage d'une réserve vide, par le champ qu'il débite. LDB 17 l.68 ; CRB 025 l.30 ; CRB 116 l.35 */
const SANS_LA_RESERVE = { resilience: 'sansResilience', fate: 'sansDestin', fortuneDeBase: 'sansBaseDeChance' } as const satisfies Partial<Record<ChampDeReserve, FermetureDuJet>>;
type ReserveDuForcage = keyof typeof SANS_LA_RESERVE;

/** Ressources d'influence du jeteur — dérivées du `Combatant`, ou fournies en primitives par une
 *  vue pure (rangée sans objet `Combatant`). Construite par `actorInfluenceView`, jamais à la main. */
export interface RollActorView {
  peutPactiser: boolean;
  fortune: number;
  /** Ce que porte la réserve que débite le forçage (`forcerLaReussite.reserve`). LDB 17 l.68 ; CRB 025 l.30 ; CRB 116 l.35 ;
   *  #6017 */
  resilience: number;
  /** Le champ de cette réserve chez l'acteur. */
  reserveDuForcage?: ReserveDuForcage;
  /** Les dépenses de Chance et de Résilience que jouent les verbes de même nom, telles que l'édition de la partie les
   *  offre (`characteristics.options`), absentes sinon. LDB 17 l.23-24, l.68 ; CRB 025 l.9-10, l.32 */
  relancer?: DepenseDeReserve;
  ajouterUnDR?: DepenseDeReserve;
  gagnerUnAvantage?: DepenseDeReserve;
  forcerLaReussite?: DepenseDeReserve;
  /** Un Test relancé ne se relance plus : la règle de cadre `relance`, offerte à l'édition de la partie. LDB 12 l.40 */
  relanceUnique: boolean;
  /** Relance GRATUITE armée, après un échec ou une réussite seulement si sa source la restreint (`freeRerollAvailable`).
   *  LDB 41 l.64 ; CRB 048 l.76, l.96 ; CRB 066 l.101 ; HEPG 09 l.156 ; TT 11 l.96 */
  freeReroll?: Pick<RelanceOfferte, 'apres'>;
  /** Aucun point de Chance à ce Test (`chanceInterdite`, CRB 047 l.77). */
  chanceInterdite: boolean;
}

/** État du jet de la rangée. `failed` se juge sur le jet PROPRE, jamais sur l'issue d'une opposition, qui a son propre
 *  champ, `lost`. LDB 12 l.13 */
export interface RollInfluenceView {
  rolled: boolean;
  failed: boolean;
  rerolled?: boolean;
  /** Son résultat tient, d'une relance qui le dit (`PendingBase.relanceTenue`). TT 11 l.96 */
  relanceTenue?: boolean;
  /** L'Avantage de la Chance est déjà acheté pour ce Test (`PendingBase.avantageAchete`). CRB 025 l.9 */
  avantageAchete?: boolean;
  /** Test OPPOSÉ : cette rangée PERD l'opposition, jet propre réussi compris. LDB 17 l.68 ; LDB 12 l.13 */
  lost?: boolean;
  /** Résultat choisi par une réussite forcée (`PendingBase.forcee`) : aucun dé à relancer. CRB 025 l.32 ; CRB 076 l.97 */
  forcee?: boolean;
}

/** Le joueur a-t-il acheté la réussite de ce jet, dont il choisit alors le dé ? LDB 17 l.68 */
export const reussiteAchetee = (slot: PendingBase): boolean => !!slot.forcee && !slot.sansDe;

/** La Compétence (id) d'un Test, ou `undefined`. */
export const competenceDuTest = (teste: CeQueTeste | undefined): RefDesignee | undefined => (teste && 'skill' in teste ? teste.skill : undefined);

/** Ce que la relance lit d'un jet : ce qu'il teste, ce qu'en lit une relance gratuite, et celle que lui offre l'adversaire
 *  (`relanceContreLui`) ou son porteur (`relanceTenueDe`). */
export type JetLuParLaRelance = Partial<Pick<JetDeTest, 'teste' | 'relanceOfferte'>> & JetARelancer & { readonly compagnons?: readonly Combatant[] };

/** La relance gratuite de `actor` pour `jet`, à défaut celle que porte un de ses `compagnons`. DSLF 079 l.69 */
export function relanceDuJet(actor: Combatant, jet: JetLuParLaRelance | null | undefined, echec: boolean, cat: Catalogue): { porteur: Combatant; effet: ActiveEffect } | undefined {
  for (const porteur of [actor, ...(jet?.compagnons ?? [])]) {
    const effet = relanceGratuite(porteur, competenceDuTest(jet?.teste)?.id, echec, { ...jet, dAutrui: porteur !== actor }, cat);
    if (effet) return { porteur, effet };
  }
  return undefined;
}

/** Ce que la relance du porteur `id` lit du cadre de `jet` : un Test d'Activité de voyage ou d'avant le départ, et les compagnons qui l'y aident. DSLF 079 l.69 */
export function voyageDuJet(s: JeuLu, id: string | null | undefined, jet: Pick<JetDeTest, 'cadre'> | null | undefined): Pick<JetLuParLaRelance, 'enVoyage' | 'compagnons'> {
  const activite = jet?.cadre?.activite && entreeDe('activities', jet.cadre.activite.id, catalogueDu(s));
  const place = id == null ? undefined : placeDuHeros(s, id);
  if (!place || !activite?.contexts?.some((c) => c === 'voyage' || c === 'depart')) return {};
  return { enVoyage: true, compagnons: effectifDeLaCompagnie(s, compagnieDeLaPlace(s, place)).filter((h) => h.id !== id && !h.dead) };
}

/** Relance GRATUITE du jet `jet` de l'acteur, qu'elle soit armée sur lui ou offerte au jet : après quelle issue elle vaut,
 *  les deux sans `apres`. LDB 41 l.64 ; CRB 048 l.76, l.96 ; CRB 066 l.101 ; HEPG 09 l.156 ; TT 11 l.96 */
export function freeRerollAvailable(actor: Combatant | null | undefined, jet: JetLuParLaRelance | null | undefined, cat: Catalogue): RollActorView['freeReroll'] {
  const vaut = (echec: boolean): boolean => (!!actor && !!relanceDuJet(actor, jet, echec, cat)) || relanceVautApres(jet?.relanceOfferte, echec);
  const [echec, reussite] = [vaut(true), vaut(false)];
  if (!echec && !reussite) return undefined;
  return echec && reussite ? {} : { apres: echec ? 'echec' : 'reussite' };
}

/** Construit la vue de ressources — CONSTRUCTEUR UNIQUE : l'acteur fait foi, les primitives ne
 *  servent qu'aux vues sans `Combatant` et priment quand elles sont fournies. */
export function actorInfluenceView(
  actor?: Combatant | null,
  over?: { fortune?: number; resilience?: number },
  jet?: JetLuParLaRelance | null,
  cat: Catalogue = catalogueDuProcessus(),
): RollActorView {
  const teste = jet?.teste;
  const forcerLaReussite = depenseOfferteDe('resilience', 'je-ne-faillirai-pas', cat);
  const reserve = forcerLaReussite?.reserve;
  return {
    peutPactiser: !!entreeOfferteDe('regles', 'sombre-pacte', cat) && !!actor && estUnHeros(actor) && recoitLaCorruption(actor),
    fortune: over?.fortune ?? actor?.fortune ?? 0,
    resilience: over?.resilience ?? (actor && reserve ? valeurDeLaReserve(actor, reserve) : 0),
    ...(actor && reserve ? { reserveDuForcage: champVarie(actor, reserve) as ReserveDuForcage } : {}),
    relancer: depenseOfferteDe('chance', 'relancer', cat),
    ajouterUnDR: depenseOfferteDe('chance', 'ajouterUnDR', cat),
    gagnerUnAvantage: depenseOfferteDe('chance', 'gagnerUnAvantage', cat),
    forcerLaReussite,
    relanceUnique: !!entreeOfferteDe('regles', 'relance', cat),
    freeReroll: freeRerollAvailable(actor, jet, cat),
    chanceInterdite: !!actor && chanceInterdite(actor, teste && !('puissance' in teste) ? teste : undefined, cat),
  };
}

/** Chance, ou relance gratuite. `failed` se juge sur le jet propre. Fenêtre de `opReroll`. LDB 17 l.23 ; LDB 12 l.13,
 *  l.40 ; CRB 025 l.10 ; CRB 076 l.97 ; LDB 41 */
export function fermetureDeLaRelance(a: RollActorView, v: RollInfluenceView): FermetureDuJet | null {
  if (!v.rolled) return 'jetNonLance';
  if (v.relanceTenue || (a.relanceUnique && v.rerolled)) return 'dejaRelance';
  if (relanceVautApres(a.freeReroll, v.failed)) return null;
  if (!a.relancer) return !a.freeReroll ? 'nonOffert' : v.failed ? 'jetRate' : 'jetReussi';
  if (a.relancer.surEchecSeulement && !v.failed) return 'jetReussi';
  if (v.forcee) return 'jetImpose';
  if (a.chanceInterdite) return 'chanceInterdite';
  return a.fortune > 0 ? null : 'sansChance';
}

/** Chance « +1 DR » : LDB 17 l.24 ; #1816. Fenêtre de `opBonusSL`. */
export function fermetureDuBonus(a: RollActorView, v: RollInfluenceView): FermetureDuJet | null {
  if (!a.ajouterUnDR) return 'nonOffert';
  if (!v.rolled) return 'jetNonLance';
  if (a.chanceInterdite) return 'chanceInterdite';
  return a.fortune > 0 ? null : 'sansChance';
}

/** Chance « Gagner un Avantage », avant le jet, une fois par Test : CRB 025 l.9. Fenêtre de `gagnerUnAvantage`. */
export function fermetureDeLAvantage(a: RollActorView, v: RollInfluenceView): FermetureDuJet | null {
  if (!a.gagnerUnAvantage) return 'nonOffert';
  if (v.rolled) return 'jetLance';
  if (v.avantageAchete) return 'dejaPris';
  if (a.chanceInterdite) return 'chanceInterdite';
  return a.fortune > 0 ? null : 'sansChance';
}

/** Sombre Pacte : LDB 19 l.17 ; #1816. Fenêtre de `opDarkPact`. */
export function fermetureDuPacte(a: RollActorView, v: RollInfluenceView): FermetureDuJet | null {
  if (!v.rolled) return 'jetNonLance';
  return a.peutPactiser ? null : 'reserveAuxHeros';
}

/** « Je ne faillirai pas ! » : LDB 17 l.68 ; CRB 025 l.30-32. Composée par `fermetureDuForcage`, fenêtre de
 *  `forcerLaReussite`. */
export function fermetureDeLaResilience(a: RollActorView, v: RollInfluenceView): FermetureDuJet | null {
  if (!a.forcerLaReussite || (v.rolled && !a.forcerLaReussite.apresLeJet)) return 'nonOffert';
  if (v.rolled && !v.failed && !v.lost) return 'jetReussi';
  return a.resilience > 0 ? null : SANS_LA_RESERVE[a.reserveDuForcage ?? 'resilience'];
}

/** Lancer : le slot n'est pas encore lancé. Fenêtre de `opRoll`. */
export const fermetureDuLancer = (rolled: boolean): FermetureDuJet | null => (rolled ? 'jetLance' : null);
