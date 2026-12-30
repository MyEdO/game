/**
 * LES INFORMATIONS D'UNE AUBERGE : le Test de Ragot de l'Activité `recueillir-informations`, que le groupe tente par l'offre
 * de son établissement (`recueillirLesRumeurs`), et que tentent à la clôture du tour les compagnies de l'IA qui explorent
 * (`allerAuxNouvelles`, MyEdO/game#7128). EDOC 08 l.133, l.149-153 ; MSRC 13 l.180
 */
import { dataLabel } from '../data/schemas/dataLabel';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { activityById } from '../engine/activities';
import { DIFFICULTE_PAR_DEFAUT, type Difficulty } from '../engine/types';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { cloturer, comptePorteursDeSuite } from './effets/suites';
import { MAIN_RENDUE } from './effets/marche';
import { touchActors } from './combatOrParty';
import { compagnieParId, enLice, membresDebout } from './compagnies';
import type { IdDeCompagnie } from './designations';
import type { Compagnie, Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import { hebergementsDuLieu, refusDuService, refusDuServiceFerme } from './lieuFlow';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { CascadeStepMeta } from './pendings/etape';
import { refuserGeste } from './refusVisible';
import { openPartyTest } from './rollSeam';
import { aQuoiApprendre, entendreUneRumeur } from './rumeursFlow';
import type { RaisonDuRefus } from '../engine/journal';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { type Applique } from '../engine/faits';
import { lieuDuGroupe } from './worldMap';
import { entrepris } from './gardesDuTest';

const ACTIVITY_ID = 'recueillir-informations';
const INN_GOSSIP_KIND = 'rumeurDAuberge';

/** Refus de `recueillirLesRumeurs` : à un lieu de la carte, l'établissement d'hébergement `hebergementId` inconnu
 *  (`hebergementsDuLieu`) ou fermé (`refusDuServiceFerme`) ; `null` : les rumeurs se recueillent. PUR. */
export function refusDesRumeurs(s: Jeu, hebergementId: string): RaisonDuRefus | null {
  if (lieuDuGroupe(s) && !hebergementsDuLieu(s).some((svc) => svc.id === hebergementId)) return { motif: 'etablissementInconnu', id: hebergementId };
  return refusDuServiceFerme(s, hebergementId);
}

/** Ouvre le Test de Ragot d'une auberge (`ACTIVITY_ID`), à la Difficulté `difficulty`, par défaut celle de l'Activité : au
 *  groupe, ou aux membres debout de la compagnie que nomme `meta`. EDOC 08 l.149-153 */
function ouvrirLeRagot(get: Get, set: Set, difficulty: Difficulty | undefined, meta: CascadeStepMeta): void {
  const cat = get().catalogue;
  const def = activityById(ACTIVITY_ID, cat);
  const test = def?.tests?.[0];
  if (!def || !test?.skill) return;
  openPartyTest(get, set, {
    skill: test.skill, sansSoutien: true,
    ...(typeof meta.compagnie === 'string' ? { membres: membresDebout(get(), meta.compagnie) } : {}),
    actionLabel: dataLabel(def.label),
    difficulty: difficulty ?? test.difficulty ?? DIFFICULTE_PAR_DEFAUT,
    stake: stakeRef('activite', ACTIVITY_ID, undefined, cat),
  }, INN_GOSSIP_KIND, meta);
}

/** Ouvre le Test de Ragot de l'auberge (`ouvrirLeRagot`) à son établissement
 *  d'hébergement `hebergementId`, refusé par `refusDesRumeurs` : l'écran `rumeurs` de l'effet `ouvrirLEtablissement`, que
 *  l'offre `informations` joue et dont elle porte le temps (#5477), à la Difficulté `difficulty` (TAV 21-23). Silence attendu si aucun
 *  héros n'a la Compétence (`openRoll` : garde de la porte sans candidat, D3). */
export function recueillirLesRumeurs(get: Get, set: Set, hebergementId: string, difficulty?: Difficulty): void {
  const refus = refusDesRumeurs(get(), hebergementId);
  if (refus) return void refuserGeste(get, set, refus);
  ouvrirLeRagot(get, set, difficulty, {});
}

/** La compagnie `c` de l'IA va-t-elle aux nouvelles : en lice, son profil explore (`ordres.buts.explorer`), elle est arrivée
 *  à ce tour en un lieu qui l'héberge (`hebergementsDuLieu`, ouvert par `refusDuService`), et a de quoi apprendre
 *  (`aQuoiApprendre`). Valeur maison du tour. PUR. MyEdO/game#7128 */
function vaAuxNouvelles(s: Jeu & CatalogueDeLaPartie, c: Compagnie): boolean {
  const lieu = c.position?.lieu;
  if (!c.pilotage || lieu === undefined || !(s.profilsDeCompagnie[c.pilotage.profil]?.ordres?.buts.explorer) || !enLice(s, c)) return false;
  const numero = s.tourDeCampagne?.numero;
  return s.faitsDuTour.some(({ fait }) => fait.genre === 'arrivee' && fait.numero === numero && fait.compagnie.id === c.id && fait.lieu.id === lieu)
    && hebergementsDuLieu(s, c.id).some((svc) => refusDuService(s, svc, c.id) === null)
    && aQuoiApprendre(s, c.id, lieu);
}

/** Les compagnies `compagnies` de l'IA vont aux nouvelles, l'une après l'autre, toutes celles qui y vont par défaut
 *  (`vaAuxNouvelles`) : chacune le Test de Ragot de son auberge (`ouvrirLeRagot`), les suivantes confiées à sa suite
 *  (`cloturer`). EDOC 08 l.149-153 ; MyEdO/game#7128 */
export function allerAuxNouvelles(get: Get, set: Set, compagnies: readonly IdDeCompagnie[] = get().compagnies.filter((c) => vaAuxNouvelles(get(), c)).map((c) => c.id)): void {
  const [compagnie, ...reste] = compagnies;
  if (compagnie === undefined) return;
  const avant = comptePorteursDeSuite(get());
  ouvrirLeRagot(get, set, undefined, { compagnie, differeLaSuite: true });
  cloturer(get, set, comptePorteursDeSuite(get()) > avant ? MAIN_RENDUE : undefined, [{ verbe: 'prendreLesNouvelles', compagnies: reste }]);
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [INN_GOSSIP_KIND] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    [INN_GOSSIP_KIND]: entrepris((get, set, step, hero) => {
      const cat = get().catalogue;
      const porteur = typeof step.meta?.compagnie === 'string' ? step.meta.compagnie : get().compagnieDuGroupe;
      if (step.result?.success && hero) {
        return { applique: entendreUneRumeur(get, set, { auteur: hero, porteur }, compagnieParId(get(), porteur)?.position?.lieu) };
      }
      const def = activityById(ACTIVITY_ID, cat);
      // EDOC 08 l.153
      const applique: Applique = [];
      if (def?.failExtenue && hero) {
        const op: GameOp = { op: 'condition', id: { id: 'extenue' }, value: 1 }; // EDOC 08 l.133
        applique.push(...applyOps(hero, [op], {
          idNeuf: get().forgerUnId, auteurId: null, catalogue: cat, source: { kind: 'activite', id: ACTIVITY_ID },
        }));
        set(touchActors(get(), [hero.id]));
      }
      return { applique };
    }),
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
