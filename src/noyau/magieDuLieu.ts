/**
 * LA MAGIE DU LIEU : l'état magique là où se tient le groupe, que lisent l'Incantation, la Focalisation et la
 * Dissipation. C'est celui que déclare la scène où il se tient, sur la Saturation et les Vents de sa région, axe par axe, la scène
 * l'emportant (MyEdO/game#5492). VDM 84 l.7-11, VDM 85 l.3-14 ; EER 084 l.7
 */
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import { campaignStart } from '../engine/clock';
import { lieuChange, palierDuLieu, phenomeneEnCours, type ChangementDuLieu, type MagicEnvironment } from '../engine/magicEnvironment';
import { entreeDeRefus } from '../engine/journal';
import type { OpsCtx } from '../engine/ops/contexte';
import type { Combatant } from '../engine/types';
import { effetsAgissants } from '../engine/suspension';
import { findArcanePhenomenonById } from '../data/schemas/catalogue/arcanePhenomena';
import { catalogueDu } from '../engine/catalogueDu';
import { valeurSansTirage } from '../engine/formule';
import { porteeEnCases } from '../engine/grid';
import { echelleDe } from '../geometry/grid';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { combatantsWithinRadius } from './monde/combatGeometry';
import type { Scene } from './monde/scene';
import { magieDeLaScene } from './monde/registreDesScenes';
import { lieuxALaRonde } from './milieuxDeLaCarte';
import { cadreDe, lieuDuGroupe, lignee, noeudsDuCadre, nomDuLieu, ouSeTient, regionDe, regionsDe } from './worldMap';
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

type EtatDesScenes = Pick<Jeu, 'scene' | 'sceneInstances' | 'gameTime'>;

/** Les phénomènes en cours (`phenomeneEnCours`) de la scène `sceneId`, telle que le jeu l'a changée (`magieDeLaScene`). VDM 87 l.20-26 */
export const phenomenesDeLaScene = (s: EtatDesScenes, sceneId: string): NonNullable<MagicEnvironment['phenomena']> =>
  (magieDeLaScene(s, sceneId)?.phenomena ?? []).filter((o) => phenomeneEnCours(o, s.gameTime));

/** Les autres lieux de la carte où se dresse l'un des phénomènes `ids`, quand le lieu du groupe en a un, hors combat. HEPG 42 l.231 */
export function lieuxAuPhenomene(s: EtatDesScenes & Pick<Jeu, 'battle' | 'worldMap'> & Parameters<typeof lieuDuGroupe>[0], ids: readonly string[]): { id: IdDeLieu; label: string }[] {
  const ici = lieuDuGroupe(s)?.id;
  const la = s.battle ? [] : (s.worldMap?.places ?? []).filter((p) => phenomenesDeLaScene(s, p.scene.id).some((x) => ids.includes(x.id)));
  return la.some((p) => p.id === ici) ? la.filter((p) => p.id !== ici).map((p) => ({ id: p.id, label: nomDuLieu(s.worldMap, p.id) })) : [];
}

/** Les phénomènes des scènes des lieux à `km` au plus de celui du groupe (`lieuxALaRonde`). Lustria 53 l.136 */
export function phenomenesALaRonde(s: EtatDesScenes & Pick<Jeu, 'worldMap'> & Parameters<typeof lieuDuGroupe>[0], km: number): string[] {
  const ici = lieuDuGroupe(s)?.id;
  return s.worldMap && ici ? lieuxALaRonde(s.worldMap, ici, km).flatMap((p) => phenomenesDeLaScene(s, p.scene.id).map((x) => x.id)) : [];
}

/** La scène dont le groupe change la magie : celle où il se tient (`sceneDuLieu`), en intermède celle du lieu où il séjourne. LDB 23 l.5 */
const sceneAChanger = (s: Jeu): string | undefined => (s.interlude ? lieuDuGroupe(s)?.scene.id ?? s.scene?.id : sceneDuLieu(s)?.id);

/** Écrit la magie `magie` de la scène `id`, jouée ou non. */
function ecrireLaMagie(set: Set, s: Jeu, id: string, magie: Scene['magie']): void {
  if (s.scene?.id === id) set({ scene: { ...s.scene, magie } });
  else set({ sceneInstances: { ...s.sceneInstances, [id]: { ...(s.sceneInstances[id] ?? { removedEntityIds: [], flags: {} }), magie } } });
}

/** La scène de la pierre gardienne la plus proche du lieu du groupe sur la ligne de force `ligne`, en amont ou en aval : la magie coule vers
 *  l'ouest de la carte, où est le Grand Vortex (valeur maison, #6925). En amont, aucune quand elle est de celles qui retiennent la Saturation d'une
 *  ligne de force (`saufAvec`). VDM 12 l.68 ; VDM 86 l.37, l.52, l.58, l.89 */
function megalitheVoisin(s: Jeu & { readonly catalogue: Catalogue }, { ligne, sens }: NonNullable<ChangementDuLieu['voisin']>): string | undefined {
  const { worldMap: carte, catalogue: cat } = s, ici = lieuDuGroupe(s);
  if (!carte || !ici) return undefined;
  const retiennent = (cat['arcane-phenomena.json']?.phenomena ?? []).flatMap((p) => (p.kind === 'ligne-de-force' ? p.saturation?.saufAvec ?? [] : []));
  const noeuds = noeudsDuCadre(carte, cadreDe(carte, { lieu: ici.id })), x = noeuds.get(ici.id)?.pos.x ?? 0;
  const la = lieuxALaRonde(carte, ici.id, Infinity).flatMap((p) => {
    const vers = (noeuds.get(p.id)?.pos.x ?? x) - x;
    if (p.scene.id === ici.scene.id || (sens === 'amont' ? vers <= 0 : vers >= 0)) return [];
    const phenomenes = phenomenesDeLaScene(s, p.scene.id), fiches = phenomenes.flatMap((o) => findArcanePhenomenonById(o.id, cat) ?? []);
    return phenomenes.some((o) => o.id === ligne.id) && fiches.some((f) => f.kind === 'pierre-gardienne') ? [{ scene: p.scene.id, tempere: fiches.some((f) => f.kind === 'pierre-gardienne' && retiennent.some((x) => x === f.id)) }] : [];
  })[0];
  return la && !(sens === 'amont' && la.tempere) ? la.scene : undefined;
}

/** Le crochet d'`applyOps` qui JOUE l'op `phenomene` `aDemeure` (`OpsCtx.onPhenomeneADemeure`) : écrit `Scene.magie` de la scène où se tient son porteur, celle du
 *  groupe à défaut, un phénomène à rayon sur sa case, les phénomènes hors de portée laissés là, ou sa mutation gardée quand une autre est en état. VDM 12 l.56-68 */
export function crochetDuPhenomene(get: Get, set: Set): Required<Pick<OpsCtx, 'onPhenomeneADemeure'>> {
  return {
    onPhenomeneADemeure: (change, minutes, porteur) => {
      const s = get();
      if (change.voisin) {
        const voisine = megalitheVoisin(s, change.voisin), magie = voisine === undefined ? undefined : magieDeLaScene(s, voisine);
        if (voisine !== undefined) ecrireLaMagie(set, s, voisine, { ...magie, phenomena: lieuChange(structuredClone(magie?.phenomena ?? []), change, s.gameTime, s.gameTime + minutes, s.catalogue) } as Scene['magie']);
        return [];
      }
      const id = (s.battle ? undefined : s.fichesDesPnj.find(({ fiche }) => fiche.id === porteur.id)?.sceneId) ?? sceneAChanger(s);
      if (id === undefined) return [entreeDeRefus({ motif: 'horsDesLieux' })];
      const avant = magieDeLaScene(s, id);
      const presents = avant?.phenomena ?? [];
      const loin = s.scene?.id === id ? presents.filter((o) => !dansSonRayon(s, o, porteur)) : [];
      const ici = s.battle ? porteur.pos : s.scene?.entities.find((e) => e.id === porteur.id)?.pos ?? porteur.pos ?? s.partyPos;
      const { pose } = change, situe = pose && !pose.case && findArcanePhenomenonById(pose.id, s.catalogue)?.radiusM !== undefined && ici ? { ...change, pose: { ...pose, case: { x: ici.x, y: ici.y } } } : change;
      const magie = { ...avant, phenomena: [...loin, ...lieuChange(presents.filter((o) => !loin.includes(o)), situe, s.gameTime, s.gameTime + minutes, s.catalogue)] } as Scene['magie'];
      ecrireLaMagie(set, s, id, magie);
      return [];
    },
  };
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

/** L'état magique du site où `lanceur` accomplit son Rituel entre deux aventures (`InterludeHeroState.site`). VDM 13 l.11 */
function siteDeLActivite(etat: Pick<Jeu, 'interlude'> & { readonly catalogue?: Catalogue }, lanceur: Combatant): MagicEnvironment | undefined {
  const site = etat.interlude?.perHero[lanceur.id]?.site;
  return site && entreeDe('activities', site.activite, catalogueDu(etat))?.sites?.find((x) => x.id === site.id)?.etatMagique;
}

type EtatDeLaRegion = Parameters<typeof ouSeTient>[0] & EtatDesScenes & EtatDuLieu & Pick<Jeu, 'worldMap'> & { readonly catalogue?: Catalogue };

/** La magie de la plus proche région qui en déclare une (`Region.magie`), là où se tient le groupe : ses Vents, et sa Saturation du moment (`palierDuLieu`),
 *  qui monte d'un niveau par an et que font évoluer ses phénomènes, ceux des scènes de ses lieux et ceux de la scène du groupe. VDM 85 l.3-14 */
export function magieDeLaRegion(etat: EtatDeLaRegion): Pick<MagicEnvironment, 'saturationLevelId' | 'dominantWinds'> {
  const region = lignee(etat.worldMap, regionDe(etat.worldMap, ouSeTient(etat))).find((r) => r.magie);
  if (!region?.magie) return {};
  const { saturationLevelId, dominantWinds, phenomena = [] } = region.magie, cat = catalogueDu(etat), debut = campaignStart(cat);
  const lieux = (etat.worldMap?.places ?? []).filter((p) => regionsDe(etat.worldMap, { lieu: p.id }).includes(region.id));
  const scenes = new Set([...lieux.map((p) => p.scene.id), ...(sceneDuLieu(etat)?.id === undefined ? [] : [etat.scene!.id])]);
  const env = { saturationLevelId, phenomena: [...phenomena.map((id) => ({ id })), ...[...scenes].flatMap((id) => magieDeLaScene(etat, id)?.phenomena ?? []).map((o) => ({ des: debut, ...o }))] };
  return { saturationLevelId: palierDuLieu(env, etat.gameTime, cat, 1), ...(dominantWinds && { dominantWinds }) };
}

/**
 * L'état magique du lieu de `etat` : celui de la scène où il se tient (`sceneDuLieu`), au palier de Saturation où l'a mené le temps (`palierDuLieu`), ou du site de son
 * Activité (`siteDeLActivite`), sur celui de sa région (`magieDeLaRegion`). S'y ajoutent les phénomènes que l'op `phenomene` a posés ou
 * neutralisés pour `lanceur`, ou pour tout le lieu sur l'un des présents ; un phénomène à `radiusM` n'y vaut que pour un lanceur qui se
 * tient dans ce rayon de sa case. TT 11 l.444
 */
export function magieDuLieu(etat: EtatDeLaRegion & Pick<Jeu, 'battle' | 'party' | 'partyPos'>, lanceur: Combatant): MagicEnvironment {
  const scene = sceneDuLieu(etat)?.magie, region = magieDeLaRegion(etat), declare: MagicEnvironment = { ...region, ...(scene ?? siteDeLActivite(etat, lanceur)) };
  const saturationLevelId = scene && (scene.saturationLevelId !== undefined || region.saturationLevelId === undefined) ? palierDuLieu(scene, etat.gameTime, catalogueDu(etat)) : declare.saturationLevelId;
  const lieu = { ...declare, ...(saturationLevelId === undefined ? {} : { saturationLevelId }), ...(declare.phenomena && { phenomena: declare.phenomena.filter((o) => phenomeneEnCours(o, etat.gameTime) && dansSonRayon(etat, o, lanceur)) }) };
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
