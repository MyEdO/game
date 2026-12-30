/**
 * Le CAMP d'un trajet hors des routes, ce que le soir y laisse : la nuit que l'Activité du camp a déjà jouée, les rations qui s'y
 * gâtent et le cru qui s'y mange, les pièges relevés au matin, l'ouvrage d'un seul Test rendu à la fin, et le jour de repos. Le
 * groupe et une compagnie du tour y passent par les mêmes fonctions. DSLF 117 l.13-16 ; DSLF 119 l.7-57
 */
import {
  activityById, aggregateActivityOutcomes, fourrageDe, pireConsequence, type ActivityDef, type TravelActivityResult,
} from '../engine/activities';
import { aubeApresNuits, dayIndex } from '../engine/clock';
import { difficulteDeContraction } from '../engine/disease';
import { expositionDue } from '../engine/expositionDeMaladie';
import type { Applique } from '../engine/faits';
import { retirerLesUnites, isRation, unitesDeLObjet } from '../engine/items/inventaire';
import { entreeDeJalon, type SourceDuFait } from '../engine/journal';
import { estRationCrue } from '../engine/provisions';
import { cloreLEtapeDeRepos } from '../engine/rest';
import { forageYield } from '../engine/travelStages';
import type { Combatant } from '../engine/types';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Flow } from '../engine/flowCore';
import { garanti } from '../lib/garanti';
import { avecLaMinuterie } from './bandesDeJoueurs';
import { touchActors } from './combatOrParty';
import { effectifDesVoyageurs, type VoyageursDuTrajet } from './compagnies';
import type { ContagionSpec } from './contagion';
import { jouerLeFlowDeLaCompagnie } from './effets/effets';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import { porteurParId } from './monde/combatants';
import { referentDesVoyageurs } from './rencontresDeVoyage';
import { activitesDuCamp, appliquerLAchevement, carteDuCamp, resultatsJuges } from './travelPostes';
import { ecrireLEtatDEtape, enPleineNature, retarderLeTrajetDuTour, trajetDEtape, voyageursDuHeros, type TrajetDEtape } from './voyageursDuTrajet';

type JeuAuCatalogue = Jeu & { catalogue: Catalogue };

/** Les vivants des `voyageurs` qui ne sont pas hors de la rencontre. */
const enRoute = (s: Jeu, voyageurs: VoyageursDuTrajet): Combatant[] => effectifDesVoyageurs(s, voyageurs).filter((h) => !h.dead && !h.outOfRencontre);

/** Le voyage hors des routes du trajet du héros `heroId`, quand ses Étapes finissent par un camp. DSLF 116 l.5 */
function natureAuCamp(s: JeuAuCatalogue, heroId: string): { plan: TrajetDEtape; nature: NonNullable<ReturnType<typeof enPleineNature>> } | undefined {
  const plan = trajetDEtape(s, voyageursDuHeros(s, heroId));
  const nature = plan && enPleineNature(s.worldMap, plan.routeId, plan.contourne, s.catalogue);
  return plan && nature?.activites?.camp ? { plan, nature } : undefined;
}

/** Les voyageurs du héros `heroId` ont-ils joué le camp de leur Étape : la nuit s'y juge, sans autre Test du camp. DSLF 119 l.33 */
export const aCampeParActivite = (s: JeuAuCatalogue, heroId: string): boolean => natureAuCamp(s, heroId)?.plan.stage?.auCamp !== undefined;

/** Ce que doit le héros `h` à manger cru le jour `jour` : l'exposition à la maladie du cru de son trajet (`maladieDuCru`) ; rien
 *  là où le camp n'offre pas de cuire. DSLF 117 l.13 ; DSLF 119 l.9 */
export function expositionAuCru(s: JeuAuCatalogue, h: Combatant, jour: number): ContagionSpec | undefined {
  const maladie = natureAuCamp(s, h.id)?.nature.maladieDuCru?.id;
  return maladie !== undefined && expositionDue(h, maladie, jour, s.catalogue)
    ? { porteurId: h.id, diseaseName: maladie, difficulty: difficulteDeContraction(maladie, h, s.catalogue), nombre: 1, jour } : undefined;
}

/** Les `voyageurs` perdent `n` rations, les crues d'abord et une à une à qui en porte le plus, ou les seules crues sous `toutLeCru`.
 *  DSLF 119 l.13-19 */
export function perdreDesRations(get: Get, set: Set, voyageurs: VoyageursDuTrajet, { n, toutLeCru }: { n: number; toutLeCru: boolean }, source: SourceDuFait | undefined): Applique {
  const { catalogue: cat } = get();
  const pertes: Applique = [];
  const porteurs = enRoute(get(), voyageurs);
  let reste = n;
  for (const crues of toutLeCru ? [true] : [true, false]) {
    const rations = (h: Combatant) => (h.items ?? []).filter((i) => isRation(i, cat) && estRationCrue(i, cat) === crues);
    const portees = (h: Combatant) => rations(h).reduce((k, i) => k + unitesDeLObjet(i), 0);
    const prises = new Map<Combatant, number>();
    const disponibles = (h: Combatant) => portees(h) - (prises.get(h) ?? 0);
    for (; reste > 0; reste--) {
      const h = porteurs.reduce<Combatant | undefined>((plus, x) => (disponibles(x) > (plus ? disponibles(plus) : 0) ? x : plus), undefined);
      if (!h) break;
      prises.set(h, (prises.get(h) ?? 0) + 1);
    }
    for (const [h, k] of prises) {
      let dues = k;
      retirerLesUnites(h, Object.fromEntries(rations(h).flatMap((i) => {
        const pris = Math.min(dues, unitesDeLObjet(i));
        dues -= pris;
        return pris ? [[i.uid, pris]] : [];
      })), pertes, source, cat);
    }
  }
  set(touchActors(get()));
  return pertes;
}

/** Les prises des pièges tendus au camp des `voyageurs` (`resolver: 'forage'`), que chaque piégeur relève à l'aube. DSLF 119 l.55 */
export function tendreLesPieges(get: Get, set: Set, voyageurs: VoyageursDuTrajet): void {
  const { catalogue: cat, gameTime, compagnieDuGroupe } = get();
  const { results, auCamp } = garanti(trajetDEtape(get(), voyageurs)?.stage, 'auCamp', 'Étape en cours');
  for (const r of results.slice(auCamp)) {
    if (r.resolver !== 'forage') continue;
    const def = garanti(activityById(r.activityId, cat), r.activityId, 'Activité de fourrage');
    const count = forageYield(r, fourrageDe(def), cat);
    if (!count) continue;
    const flow: Flow = { kind: 'effet', effet: { type: 'ops', on: 'heros', heroId: r.actorId, label: def.label, ops: [{ op: 'giveTrapping', objet: { id: 'ration' }, count, provenance: 'nature' }] } };
    set((s: Jeu) => avecLaMinuterie(s, { executeAt: aubeApresNuits(gameTime, 1, cat), flow }, voyageurs === 'groupe' ? compagnieDuGroupe : voyageurs.compagnie));
  }
}

/** Les `offertes` au camp du trajet `plan`, sans celles d'un seul Test par trajet (`extended.parTrajet`) déjà jouées ou déjà
 *  prises ce soir (`prises`). DSLF 119 l.25-27 */
export const sansOuvrageEcrit = (offertes: readonly ActivityDef[], plan: Pick<TrajetDEtape, 'extendedProgress'>, prises: readonly string[] = []): ActivityDef[] =>
  offertes.filter(({ id, extended }) => !extended?.parTrajet || (!plan.extendedProgress?.[id] && !prises.includes(id)));

/** À la dernière Étape des `voyageurs`, chaque ouvrage d'un seul Test (`EtatDEtape.auteurs`) s'achève, à son auteur ou, s'il n'est
 *  plus, à leur référent. DSLF 119 l.25-27 */
export function acheverLesOuvrages(get: Get, set: Set, voyageurs: VoyageursDuTrajet): Applique {
  const plan = garanti(trajetDEtape(get(), voyageurs), 'auteurs', 'trajet en cours');
  const { auteurs, stage, etapes, moindreDR } = plan;
  if (!auteurs || !stage || etapes === undefined || stage.index + 1 < etapes) return [];
  ecrireLEtatDEtape(set, voyageurs, (e) => ({ ...e, auteurs: undefined }));
  const vivants = enRoute(get(), voyageurs);
  return Object.entries(auteurs).flatMap(([activityId, auteur]) => {
    const actorId = vivants.some((h) => h.id === auteur) ? auteur : referentDesVoyageurs(get(), voyageurs)?.id;
    return actorId === undefined ? [] : appliquerLAchevement(get, set, { activityId, actorId }, etapes, garanti(moindreDR?.[activityId], activityId, 'DR de l’ouvrage'));
  });
}

/** Ceux des `voyageurs` qui récupèrent au camp de l'Étape entament leur jour de repos (`etapeDeRepos`). DSLF 119 l.39-41 */
function entamerLeRepos(get: Get, voyageurs: VoyageursDuTrajet): void {
  const { results, auCamp } = garanti(trajetDEtape(get(), voyageurs)?.stage, 'reposAuCamp', 'Étape en cours');
  const reposes = new Set(results.slice(auCamp).flatMap((r) => (r.success && r.stageOutcome === 'reposAuCamp' ? [r.actorId] : [])));
  for (const h of enRoute(get(), voyageurs)) if (reposes.has(h.id)) h.etapeDeRepos = { du: dayIndex(get().gameTime) };
}

/** Ce que le soir a donné au groupe et qui tient encore après un jour passé au camp : la nuit du camp retenu, la pire si nul n'a campé, et
 *  l'avantage de l'Étape cartographiée, que l'Étape suivante attend. DSLF 118 l.55 ; DSLF 119 l.33, l.39-41 */
function acquisDeLaVeille(s: JeuAuCatalogue): { flow: Flow; label: ActivityDef['label']; porteur: Combatant | undefined }[] {
  const plan = garanti(trajetDEtape(s, 'groupe'), 'reposAuCamp', 'trajet en cours');
  const stage = garanti(plan.stage, 'reposAuCamp', 'Étape en cours');
  const juges = resultatsJuges(stage);
  const camp = aggregateActivityOutcomes(juges).retenus.campMonte;
  const carte = carteDuCamp(s, plan, juges);
  const de = (r: Pick<TravelActivityResult, 'actorId'> | undefined) => (r && porteurParId(s, r.actorId)) ?? referentDesVoyageurs(s, 'groupe');
  const nuits = activitesDuCamp(s, plan, stage.weather).filter((def) => def.stageOutcome === 'campMonte').flatMap((def) => {
    const pire = pireConsequence(def);
    return (camp?.success ? camp.consequences ?? [] : pire ? [pire] : []).map((flow) => ({ flow, label: def.label, porteur: de(camp) }));
  });
  const cartes = carte ? (carte.consequences ?? []).map((flow) => ({ flow, label: garanti(activityById(carte.activityId, s.catalogue), carte.activityId, 'Activité de la carte').label, porteur: de(carte) })) : [];
  return [...nuits, ...cartes];
}

/** Le jour que l'Étape des `voyageurs` passe au camp quand l'un d'eux y récupère : dû au matin pour le groupe, un jour de retard sur le
 *  trajet d'une compagnie au tour. DSLF 119 l.39-41 */
export function deciderDuRepos(get: Get, set: Set, voyageurs: VoyageursDuTrajet): Applique {
  const { results, auCamp } = garanti(trajetDEtape(get(), voyageurs)?.stage, 'reposAuCamp', 'Étape en cours');
  if (!aggregateActivityOutcomes(results.slice(auCamp)).gates.includes('reposAuCamp')) return [];
  ecrireLEtatDEtape(set, voyageurs, (e) => (e.stage ? { ...e, stage: { ...e.stage, reposAuCamp: voyageurs === 'groupe' ? 'du' : 'pris' } } : e));
  if (voyageurs === 'groupe') return [];
  entamerLeRepos(get, voyageurs);
  retarderLeTrajetDuTour(set, voyageurs.compagnie);
  return [entreeDeJalon({ flux: 'voyage', moment: 'retard' })];
}

/** Le groupe passe au camp le jour de repos dû (`reposAuCamp`) : ceux qui récupèrent l'entament, et l'acquis de la veille
 *  (`acquisDeLaVeille`) vaut pour ce jour et sa nuit. DSLF 119 l.33, l.39-41 */
export function passerLeJourAuCamp(get: Get, set: Set): Applique {
  entamerLeRepos(get, 'groupe');
  ecrireLEtatDEtape(set, 'groupe', (e) => ({ ...e, stage: { ...garanti(e.stage, 'reposAuCamp', 'Étape en cours'), reposAuCamp: 'pris' } }));
  const acquis = acquisDeLaVeille(get()).flatMap(({ flow, label, porteur }) => jouerLeFlowDeLaCompagnie(get, set, porteur, flow, label).applique);
  set(touchActors(get()));
  return [entreeDeJalon({ flux: 'voyage', moment: 'retard' }), ...acquis];
}

/** Le jour de repos passé (`reposAuCamp`) finit au matin (`cloreLEtapeDeRepos`). DSLF 119 l.39-41 */
export function finirLeJourAuCamp(get: Get, set: Set): void {
  for (const h of enRoute(get(), 'groupe')) cloreLEtapeDeRepos(h, dayIndex(get().gameTime) - 1);
  ecrireLEtatDEtape(set, 'groupe', (e) => {
    const { reposAuCamp: _pris, ...stage } = garanti(e.stage, 'reposAuCamp', 'Étape en cours');
    return { ...e, stage };
  });
  set(touchActors(get()));
}
