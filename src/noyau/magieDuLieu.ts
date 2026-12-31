/**
 * LA MAGIE DU LIEU : l'état magique là où se tient le groupe, que lisent l'Incantation, la Focalisation et la
 * Dissipation. C'est celui que déclare la scène où il se tient, sur la Saturation et les Vents de sa région, axe par axe, la scène
 * l'emportant (MyEdO/game#5492). VDM 84 l.7-11, VDM 85 l.3-14 ; EER 084 l.7
 */
import type { Jeu } from './etat';
import { saturationDeLaRegion, type MagicEnvironment } from '../engine/magicEnvironment';
import type { Combatant } from '../engine/types';
import { effetsAgissants } from '../engine/suspension';
import { findArcanePhenomenonById } from '../data/schemas/catalogue/arcanePhenomena';
import { catalogueDu } from '../engine/catalogueDu';
import { valeurSansTirage } from '../engine/formule';
import { porteeEnCases } from '../engine/grid';
import { echelleDe } from '../geometry/grid';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { combatantsWithinRadius } from './monde/combatGeometry';
import { sceneDuLieu as sceneDeLaPlace } from './monde/registreDesScenes';
import { lieuxALaRonde } from './milieuxDeLaCarte';
import { lieuDuGroupe, lignee, nomDuLieu, ouSeTient, regionDe, regionsDe } from './worldMap';
import type { IdDeLieu } from '../lib/idDeLieu';
import { acteursEnJeu } from './monde/combatants';

/** `lanceur` se tient-il dans le rayon du phénomène `occ`, que rien ne borne sans `radiusM`. TT 11 l.444 */
function dansSonRayon(etat: Pick<Jeu, 'scene' | 'battle' | 'partyPos'> & { readonly catalogue?: Catalogue }, occ: NonNullable<MagicEnvironment['phenomena']>[number], lanceur: Combatant): boolean {
  const cat = catalogueDu(etat);
  const rayon = findArcanePhenomenonById(occ.id, cat)?.radiusM;
  if (rayon === undefined) return true;
  const ici = etat.battle ? lanceur.pos : etat.partyPos;
  return !!ici && !!occ.case && combatantsWithinRadius(etat.scene, occ.case, undefined, porteeEnCases(valeurSansTirage(rayon, lanceur, cat), echelleDe(etat.scene)), [{ ...lanceur, pos: ici }], () => true).length > 0;
}

/** Les autres lieux de la carte où se dresse l'un des phénomènes `ids`, quand le lieu du groupe en a un, hors combat. HEPG 42 l.231 */
export function lieuxAuPhenomene(s: Pick<Jeu, 'scene' | 'battle' | 'worldMap'> & Parameters<typeof lieuDuGroupe>[0], ids: readonly string[]): { id: IdDeLieu; label: string }[] {
  const ici = lieuDuGroupe(s)?.id;
  const la = s.battle ? [] : (s.worldMap?.places ?? []).filter((p) => sceneDeLaPlace(s.scene, p)?.magie?.phenomena?.some((x) => ids.includes(x.id)));
  return la.some((p) => p.id === ici) ? la.filter((p) => p.id !== ici).map((p) => ({ id: p.id, label: nomDuLieu(s.worldMap, p.id) })) : [];
}

/** Les phénomènes que déclarent les scènes des lieux à `km` au plus de celui du groupe (`lieuxALaRonde`). Lustria 53 l.136 */
export function phenomenesALaRonde(s: Pick<Jeu, 'scene' | 'worldMap'> & Parameters<typeof lieuDuGroupe>[0], km: number): string[] {
  const ici = lieuDuGroupe(s)?.id;
  return s.worldMap && ici ? lieuxALaRonde(s.worldMap, ici, km).flatMap((p) => sceneDeLaPlace(s.scene, p)?.magie?.phenomena?.map((x) => x.id) ?? []) : [];
}

type EtatDuLieu = Pick<Jeu, 'scene' | 'interlude' | 'enSceneDepuis' | 'travelPlan' | 'travelRecap'>;

/**
 * La scène où se tient le groupe de `etat`, `null` en intermède (LDB 23 l.5) et hors de toute scène. La scène quittée reste en état
 * pendant le trajet et jusqu'à l'écran du lieu d'arrivée (`enSceneDepuis` nul) : elle n'y vaut pas. La scène d'une
 * péripétie s'ouvre en plein voyage (`TravelPlan.interrupted`), une fois son récit acquitté (`travelRecap`).
 */
export function sceneDuLieu(etat: EtatDuLieu): Jeu['scene'] {
  const enScene = etat.enSceneDepuis !== null || (etat.travelPlan?.interrupted === true && !etat.travelRecap);
  return enScene && !etat.interlude ? etat.scene : null;
}

type EtatDeLaRegion = Parameters<typeof ouSeTient>[0] & Pick<Jeu, 'worldMap' | 'scene' | 'gameTime'> & { readonly catalogue?: Catalogue };

/** La magie de la plus proche région qui en déclare une (`Region.magie`), là où se tient le groupe : ses Vents, et sa Saturation du moment, que font
 *  évoluer ses phénomènes et ceux des scènes de ses lieux (`saturationDeLaRegion`). VDM 85 l.3-14 */
export function magieDeLaRegion(etat: EtatDeLaRegion): Pick<MagicEnvironment, 'saturationLevelId' | 'dominantWinds'> {
  const region = lignee(etat.worldMap, regionDe(etat.worldMap, ouSeTient(etat))).find((r) => r.magie);
  if (!region?.magie) return {};
  const { saturationLevelId, dominantWinds, phenomena = [] } = region.magie;
  const lieux = (etat.worldMap?.places ?? []).filter((p) => regionsDe(etat.worldMap, { lieu: p.id }).includes(region.id));
  const presents = new Set<string>([...phenomena, ...lieux.flatMap((p) => sceneDeLaPlace(etat.scene, p)?.magie?.phenomena?.map((x) => x.id) ?? [])]);
  return { saturationLevelId: saturationDeLaRegion(saturationLevelId, presents, etat.gameTime, catalogueDu(etat)), ...(dominantWinds && { dominantWinds }) };
}

/**
 * L'état magique du lieu de `etat` : celui de la scène où il se tient (`sceneDuLieu`), sur celui de sa région (`magieDeLaRegion`). S'y ajoutent les phénomènes que l'op `phenomene` a posés ou
 * neutralisés pour `lanceur`, ou pour tout le lieu sur l'un des présents ; un phénomène à `radiusM` n'y vaut que pour un lanceur qui se
 * tient dans ce rayon de sa case. TT 11 l.444
 */
export function magieDuLieu(etat: EtatDuLieu & EtatDeLaRegion & Pick<Jeu, 'battle' | 'party' | 'partyPos'>, lanceur: Combatant): MagicEnvironment {
  const declare = { ...magieDeLaRegion(etat), ...sceneDuLieu(etat)?.magie };
  const lieu = declare.phenomena ? { ...declare, phenomena: declare.phenomena.filter((o) => dansSonRayon(etat, o, lanceur)) } : declare;
  const presents = acteursEnJeu(etat);
  const effets = [
    ...effetsAgissants(lanceur).filter((e) => !e.phenomene?.auLieu),
    ...presents.flatMap((c) => effetsAgissants(c).filter((e) => e.phenomene?.auLieu)),
  ].flatMap((e) => e.phenomene ?? []);
  const flux = etat.battle?.fluxMagique, des = etat.battle?.desDuLieu;
  if (!effets.length && flux === undefined && !des) return lieu;
  return {
    ...lieu,
    ...(flux === undefined ? {} : { flux }),
    ...(des ? { des } : {}),
    ...(effets.some((x) => x.fluxSansMaitre) ? { fluxSansMaitre: true as const } : {}),
    poses: effets.flatMap(({ pose }) => pose ?? []),
    neutralises: effets.flatMap(({ neutralise }) => neutralise ?? []),
  };
}
