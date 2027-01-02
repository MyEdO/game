/**
 * LES FAITS DU LIEU où se tient un corps, que lisent les Conditions du lieu et de l'arène (`FaitsDuLieu`,
 * `src/engine/conditionsDuFlux.ts`) : chacun calculé à la première Condition qui le demande, sur l'état du moment.
 */
import type { EtatDuVent } from './conseilDeBord';
import type { FaitsDuLieu, ConditionCtx } from '../engine/conditionsDuFlux';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';
import { isOutOfAction } from '../engine/poseDesEtats';
import { isEngaged } from '../engine/engagement';
import { valeurSansTirage } from '../engine/formule';
import { distanceEntre } from '../engine/grid';
import { etatDeLaJauge, jaugesDuPorteur, scoreLu } from '../engine/jauges';
import { apercoit } from '../engine/perception';
import { campOf } from '../engine/relations';
import { porteeDuContact } from '../engine/sortDeContact';
import type { Combatant } from '../engine/types';
import { echelleDe, sceneMetresPerTile } from '../geometry/grid';
import { feuxAuContact } from './feuDuDecor';
import { conditionCtxDe, type EtatDesConditions } from './bourseFlow';
import { aupresDe, compagnieDeLaPlace, placeDuHeros, porteurDuFlow } from './compagnies';
import type { EtatDeJeu, EtatObserve } from './etat';
import {
  magieDuLieu,
  lieuxAuPhenomene,
  phenomenesALaRonde,
  sceneDuLieu,
} from './magieDuLieu';
import { circonstancesDuGroupe, dansLaBrumeDuTemps, voileDuLieu } from './meteoDuLieu';
import { milieuxAuSite } from './milieuxDeLaCarte';
import { adversairesEngages } from './combat/surnombre';
import { estLeNavireDeCampagne } from './monde/coqueDeCampagne';
import { isFlankOrRear } from './monde/combatGeometry';
import { cibleDegagee, distanceDeCombat, makeLosMemo, pointDeVueDe, tileSeenByFoe } from './monde/lineOfSight';
import { estUnEspaceClos, type Pt } from './monde/path';
import { sourcesEnVue } from './monde/porteurs';
import { zoneCovers, zonesEnJeu } from './monde/zones';
import { shipOfCrew } from './monde/shipPostes';
import { terrainSousLeCorps } from './monde/spawn';
import { eclairageDeLaCase, porteUneFlamme } from './monde/vision';
import { casesDuDecor, decorDeLaScene, decorVise, largeurDeLaFlammeM, propEnFeu } from './monde/decorVise';
import { aPorteeDe } from './monde/exploreNav';
import { distanceDeContact } from './monde/footprint';
import { capEnCombat } from './planDeNavire';
import { caseDuRegard, sceneLightField, type VisionInput } from './visionState';
import { objetsPerdus } from './objetsAuSol';
import { personnesRencontrees } from './personneChoisie';
import { presentsConnus } from './visionDuGroupe';
import { accueilDuGroupe } from './accueil';
import { pnjDeSceneHorsRencontre } from './monde/sceneNpc';
import { groupMatch } from '../engine/groups';
import type { SourceDOptions } from '../data/schemas/grammaire/mecanique/fabrique';
import { chassesDe } from './mandats';
import { nomDe } from '../engine/nom';
import type { EntreesDuMonde } from '../engine/optionsDuChoix';
import { ouSeTient, profilDeVoyageDeLaRoute } from './worldMap';
import { surLeTerrain } from './monde/combatants';

/** La tranche d'état que lisent les faits du lieu : le monde, et ce qui décide de la vue. */
export type EtatDuLieu = EtatDesConditions & VisionInput & Pick<EtatObserve, 'battle' | 'enSceneDepuis' | 'travelRecap' | 'travelPlan' | 'tourDeCampagne' | 'worldMap' | 'objectives' | 'explored' | 'personnesVues' | 'pnjsHeberges' | 'campaignNarratif' | 'fichesDesPnj' | 'sceneInstances' | 'vessel' | 'regionsCorrompues' | 'serieSubie'> & Partial<Pick<EtatDeJeu, 'facing' | 'objetsAuSol'>>;

/** La case où se tient `c` : la sienne en combat ; hors combat, celle de sa scène pour un PNJ, celle du groupe pour qui y va,
 *  aucune pour un héros placé ailleurs, ni pour sa bête. */
export const caseDuCorps = (s: EtatDuLieu, c: Combatant): Pt | undefined => {
  if (s.battle) return caseDuRegard(s, c);
  const enScene = s.scene?.entities.find((e) => e.id === c.id);
  if (enScene) return { ...enScene.pos, z: enScene.z };
  const placee = placeDuHeros(s, s.possessions?.find((p) => p.uid === c.id)?.ownerId ?? c.id);
  return (placee?.ou ?? 'groupe') === 'groupe' ? caseDuRegard(s, c) : undefined;
};

/** Les créatures d'un Groupe que `lanceur` a devant lui, en vie, à la distance que la source leur donne, dans sa scène, et celles qu'il ne voit pas
 *  s'il les `cherche` ; entre deux aventures, celles qu'il a invoquées et qui le suivent. VDM 12 l.211, l.354, l.370 */
export function creaturesPresentes(s: EtatDuLieu, { groupe, rangeM }: Extract<SourceDOptions, { de: 'creatures' }>, lanceur: Combatant | undefined, cherche = false): Combatant[] {
  const cat = catalogueDu(s), scene = sceneDuLieu({ ...s, interlude: s.interlude ?? null }), ici = lanceur && caseDuCorps(s, lanceur);
  if (s.interlude) return presentsConnus(s).filter((c) => c.summon?.byId === lanceur?.id && !c.dead && campOf(c) === 'groupe' && groupMatch(groupe.id, c.groups ?? [], cat));
  if (!scene || !ici) return [];
  const portee = rangeM === undefined ? Infinity : valeurSansTirage(rangeM, lanceur, cat);
  const connus = presentsConnus(s), vus = new Set(connus.map((c) => c.id));
  const caches = cherche ? scene.entities.flatMap((e) => (e.kind === 'personnage' && !vus.has(e.id) && pnjDeSceneHorsRencontre(s, e.id, accueilDuGroupe(s))) || []) : [];
  return [...connus, ...caches].filter((c) => {
    const la = c.id !== lanceur.id && !c.dead && groupMatch(groupe.id, c.groups ?? [], cat) && caseDuCorps(s, c);
    return la && distanceEntre(echelleDe(scene), ici, la) * sceneMetresPerTile(scene) <= portee;
  });
}

/** `c` est-il à bord du navire de campagne : de l'équipage de sa coque ou sur elle quand elle combat, du groupe sinon. MDG 79 l.7 */
function aBordDuNavire(s: EtatDuLieu, c: Combatant): boolean {
  const combattants = s.battle?.combatants ?? [];
  const sienne = shipOfCrew(combattants, c.id) ?? combattants.find((h) => h.bodyShape === 'vehicule' && !!h.pos && !!c.pos && distanceDeCombat(s.scene, h, c, catalogueDu(s)) === 0);
  return sienne ? estLeNavireDeCampagne(sienne, s.vessel) : !combattants.some((h) => estLeNavireDeCampagne(h, s.vessel)) && s.party.some((h) => h.id === c.id);
}

/** Le monde (`conditionCtxDe`) et le lieu de chaque corps, lus sur l'état que rend `get`. L'éclairage est celui de la
 *  case, quel que soit le regard ; les milieux, ceux du site où se tient la compagnie du corps, et ceux de toute route sur un chemin tracé. LDB 16 l.54-56 ;
 *  LDB 21 l.35 ; LDB 10 l.19 ; ADE II 21 l.365 ; VDM 75 l.40
 *  `visee` : le lanceur et le point du sort en jeu, et le feu du camp, que lit `regarde`. */
export function faitsDuLieu(get: () => EtatDuLieu): { readonly monde: ConditionCtx['monde']; readonly compagnie: ConditionCtx['compagnie']; readonly entreesDuMonde: (lanceur: Combatant | undefined) => EntreesDuMonde; readonly duCorps: (c: Combatant, visee?: { lanceur?: Combatant; point?: Pt; auFeuDuCamp?: true }) => FaitsDuLieu; readonly voyage: Pick<EtatDuLieu, 'vessel'> & Omit<EtatDuVent, 'catalogue'> } {
  const adversaires = (s: EtatDuLieu, c: Combatant): Combatant[] =>
    (s.battle && c.pos ? s.battle.combatants.filter((e) => campOf(e) !== campOf(c) && !isOutOfAction(e, catalogueDu(s)) && e.pos) : []);
  const lieu: ReturnType<typeof faitsDuLieu> = {
    get monde() { return conditionCtxDe(get()).monde; },
    get compagnie() { return conditionCtxDe(get()).compagnie; },
    get voyage() { return get(); },
    entreesDuMonde: (lanceur) => (source) => {
      const s = get();
      if (source.de === 'objetsPerdus') return objetsPerdus(s);
      if (source.de === 'objetsPoses') {
        const cat = catalogueDu(s), ici = lanceur && caseDuRegard(s, lanceur);
        return !s.scene || !ici ? [] : s.scene.entities.filter((e) => e.kind === 'prop' && aPorteeDe(s.scene, ici, e, cat)).map((e) => ({ id: e.id, label: decorVise(s.scene, e.id, cat)?.label ?? e.id }));
      }
      if (source.de === 'navireDuGroupe') {
        const fiche = entreeDe('vehicles', s.vessel?.vehicleId, catalogueDu(s));
        return s.vessel && fiche?.ship && (fiche.hull?.footprint ?? 1) <= source.empriseMax ? [{ id: s.vessel.uid, label: s.vessel.label ?? fiche.label }] : [];
      }
      if (source.de === 'creatures') return creaturesPresentes(s, source, lanceur).map((c) => ({ id: c.id, label: nomDe(c) }));
      if (source.de === 'lieuxAuPhenomene') return lieuxAuPhenomene(s, source.phenomenes);
      const place = source.recherches && lanceur ? placeDuHeros(s, lanceur.id) : undefined;
      const proies = place ? chassesDe(s, compagnieDeLaPlace(s, place)) : [];
      return [...proies.filter(({ vise }) => !vise.cible.dead).map(({ vise }) => ({ id: vise.cible.id, label: nomDe(vise.cible) })), ...personnesRencontrees(s, source, lanceur)];
    },
    duCorps: (c, visee) => ({
      get eclairage() {
        const s = get();
        const cat = catalogueDu(s);
        const pos = s.scene && caseDuCorps(s, c);
        return pos ? eclairageDeLaCase(pos, sceneLightField(s, cat).light, null, cat) : undefined;
      },
      eclairagesDuDecor: (id) => {
        const s = get(), cat = catalogueDu(s), decor = decorDeLaScene(s.scene, id);
        return s.scene && decor ? casesDuDecor(s.scene, decor, cat).map((p) => eclairageDeLaCase(p, sceneLightField(s, cat).light, null, cat)) : [];
      },
      get terrain() {
        const s = get();
        const pos = caseDuCorps(s, c);
        return s.scene && pos ? terrainSousLeCorps(s.scene, pos, catalogueDu(s)) : undefined;
      },
      get pleinAir() { return circonstancesDuGroupe(get()).pleinAir; },
      get dansLaBrume() {
        const s = get(), pos = caseDuCorps(s, c);
        if (pos && zonesEnJeu(s, catalogueDu(s)).some((z) => z.vapeur && zoneCovers(z, { ...c, pos }, s.scene, catalogueDu(s)))) return true;
        return dansLaBrumeDuTemps(s, { ...c, ...(pos ? { pos } : {}) }, porteurDuFlow(s, c.id)?.compagnie);
      },
      get seul() {
        const s = get(), cat = catalogueDu(s);
        const autres = s.battle ? s.battle.combatants.filter((a) => campOf(a) === campOf(c) && !isOutOfAction(a, cat)) : aupresDe(s, c.id).filter((h) => !h.dead);
        return !autres.some((a) => a.id !== c.id);
      },
      get calculDHumeur() { return get().vessel?.humeurACalculer === true; },
      get milieux() {
        const s = get();
        const cat = catalogueDu(s), ou = ouSeTient(s, porteurDuFlow(s, c.id)?.compagnie);
        const route = ou && !('lieu' in ou) ? s.worldMap?.routes.find((r) => r.id === ou.route) : undefined;
        return [...milieuxAuSite(s.worldMap, ou, cat), ...(route && !route.voie && !route.horsPiste ? profilDeVoyageDeLaRoute(s.worldMap, route.id, cat).milieuxDesRoutes : [])];
      },
      phenomenes: (kmALaRonde, enJeu) => {
        const s = get(), { phenomena = [], poses = [] } = magieDuLieu({ ...s, interlude: s.interlude ?? null }, c);
        const alentour = kmALaRonde === undefined ? [] : phenomenesALaRonde(s, valeurSansTirage(kmALaRonde, c, catalogueDu(s)));
        return [...[...phenomena.filter((o) => !enJeu || o.pose), ...poses].map(({ id }) => id), ...alentour];
      },
      get saturation() {
        const s = get();
        return magieDuLieu({ ...s, interlude: s.interlude ?? null }, c).saturationLevelId;
      },
      get enEspaceClos() {
        const s = get();
        return !!s.scene && estUnEspaceClos(s.scene, c.pos ?? s.partyPos, catalogueDu(s));
      },
      get foeInLoS() {
        const s = get();
        const cat = catalogueDu(s);
        return !!s.battle && !!s.scene && !!c.pos
          && !sourcesEnVue(s.battle, s.scene, voileDuLieu(s, c), c, (f) => campOf(f) !== campOf(c) && !isOutOfAction(f, cat), cat).next().done;
      },
      get hiddenFromFoes() {
        const s = get();
        const foes = adversaires(s, c);
        return !!s.scene && foes.length > 0 && !tileSeenByFoe(s.scene, foes.filter((f) => apercoit(f, c, catalogueDu(s))), pointDeVueDe(c, c.pos!), (f) => voileDuLieu(s, f), catalogueDu(s));
      },
      get engaged() {
        const s = get();
        return !!s.battle && isEngaged(c, s.battle.combatants, catalogueDu(s));
      },
      get allieEngage() {
        const s = get(), { battle } = s;
        return !!battle?.combatants.some((a) => a.id !== c.id && campOf(a) === campOf(c) && isEngaged(a, battle.combatants, catalogueDu(s)));
      },
      get engagePar() {
        const s = get();
        return s.battle ? adversairesEngages({ active: c, battle: s.battle }, catalogueDu(s)).length : 0;
      },
      get nearestAllyDist() {
        const s = get(), cat = catalogueDu(s);
        return Math.min(...(s.battle?.combatants ?? []).filter((a) => a.id !== c.id && a.pos && c.pos && campOf(a) === campOf(c) && !isOutOfAction(a, cat)).map((a) => distanceEntre(echelleDe(s.scene), c.pos!, a.pos!)));
      },
      get nearestFoeDist() {
        const s = get();
        return Math.min(...adversaires(s, c).map((e) => distanceEntre(echelleDe(s.scene), c.pos!, e.pos!)));
      },
      regarde: ({ vers, feuMaxM = Infinity, auContact, who: qui, decors }) => {
        const s = get();
        if (qui) return !!visee?.lanceur && adversaires(s, visee.lanceur).some((f) => lieu.duCorps(f, visee).regarde({ vers, feuMaxM }));
        if (vers === 'feu' && visee?.auFeuDuCamp && feuMaxM === Infinity) return true;
        const cat = catalogueDu(s);
        const { scene } = s, de = caseDuCorps(s, c);
        if (!scene || !de) return false;
        if (auContact && vers === 'caster') {
          const lanceur = visee?.lanceur, ou = lanceur && caseDuCorps(s, lanceur);
          return !!lanceur && !!ou && distanceDeContact(scene, { ...lanceur, pos: ou }, { ...c, pos: de }, cat) <= porteeDuContact(lanceur, {}, echelleDe(scene));
        }
        if (decors) return scene.entities.some((e) => e.kind === 'prop' && !!e.decor && decors.some((id) => id === e.decor!.id) && casesDuDecor(scene, e, cat).some((p) => (p.z ?? 0) === (de.z ?? 0) && distanceEntre(echelleDe(scene), de, p) <= 1));
        if (auContact) return feuxAuContact(scene, de, cat).length > 0;
        const { clear } = makeLosMemo(scene, voileDuLieu(s, c), cat);
        const cap = capEnCombat(s, c.id);
        const vu = (but: Pt | undefined, corps?: Combatant): boolean => {
          if (!but || (corps && !apercoit(c, corps, cat))) return false;
          if (de.x === but.x && de.y === but.y) return true;
          return (corps ? cibleDegagee(scene, pointDeVueDe(c, de), { ...corps, pos: but }, clear, cat) : clear(de, but))
            && !(cap && isFlankOrRear(cap, { x: but.x - de.x, y: but.y - de.y }));
        };
        if (vers === 'feu') return scene.entities.some((e) => propEnFeu(scene, e, cat) && largeurDeLaFlammeM(e, cat) <= feuMaxM && vu({ ...e.pos, z: e.z }))
          || surLeTerrain(s).some((p) => p.id !== c.id && porteUneFlamme(p, catalogueDu(s)) && vu(caseDuCorps(s, p), p));
        return vers === 'caster' && visee?.lanceur ? vu(caseDuCorps(s, visee.lanceur), visee.lanceur) : vu(visee?.point);
      },
      get jaugesDuBord() {
        const s = get();
        const cat = catalogueDu(s);
        return s.vessel && aBordDuNavire(s, c) ? Object.fromEntries(jaugesDuPorteur('navire', cat).map((j) => [j.id, scoreLu(etatDeLaJauge(s.vessel?.jauges, j))])) : {};
      },
    }),
  };
  return lieu;
}
