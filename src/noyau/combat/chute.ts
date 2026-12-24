/**
 * LA CHUTE D'UNE ZONE : une zone de combat qui attend (`BattleZone.chute`), puis touche ce qu'elle couvre à la fin d'un Round
 * (`toucherLesCouverts`). Test, déplacement du point, direction tirée : une étape chacun, au siège du lanceur.
 * LDB 48 l.137 ; VDM 07 l.285
 */
import { casesDansLaPortee, enUnites } from '../../engine/grid';
import { DIR8_ORDER, type Dir8 } from '../../geometry/dir8';
import { echelleDe, estContinue } from '../../geometry/grid';
import { valeurSansTirage } from '../../engine/formule';
import { isOutOfAction } from '../../engine/conditions';
import { scatter } from '../../engine/scatter';
import type { Combatant } from '../../engine/types';
import { nomDe } from '../../engine/nom';
import { campDuJet, type EntreeDuJournal } from '../../engine/journal';
import { getTestPolicy } from '../../engine/testPolicy';
import { testValue } from '../../engine/skills';
import { combatStakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { libelleDeValeur } from '../../data/schemas/grammaire/meta';
import { dir8Schema } from '../../data/schemas/grammaire/valeurs';
import { dataLabel } from '../../data/schemas/dataLabel';
import { garanti } from '../../lib/garanti';
import { t } from '../../i18n';
import { bus, EVT } from '../bus';
import { battleRng } from '../battleRng';
import { revealPurpose } from '../combatEffects';
import { directionsQuiDecalent, toucherLesCouverts } from '../combatFlow';
import { touchActors } from '../combatOrParty';
import { designeGaranti } from '../ligneDeJet';
import { pushStep } from '../cascade';
import { tenuParUnHumain } from '../sieges';
import { coutureStep, openSequence, pushChoice, pushDie, pushMono, quantityStep, rollSansPilote, surfaceOf } from '../rollSeam';
import type { Get, Set as SetFn } from '../flowTypes';
import type { CascadeStep, EtapeDeChute } from '../pendings';
import type { FragmentDeTables, PartDeTable } from '../tablesPosees';
import { inBattleId } from '../monde/combatants';
import type { Pt } from '../monde/path';
import { bornesDeLaScene } from '../monde/espaceDeLaScene';
import {
  aPasVers,
  balayes,
  clampZoneTiles,
  discTiles,
  entreeDeDeplacement,
  entreeDeZone,
  inMapBounds,
  semisDeLaPart,
  type BattleZone,
  type ChuteDeZone,
  type PartDeZone,
} from '../monde/zones';
import { meilleurPoint } from '../monde/vortex';
import { changerLaZone } from './vortex';

type ZoneQuiTombe = BattleZone & { id: string; chute: ChuteDeZone };
const estUneChute = (z: BattleZone): z is ZoneQuiTombe => z.chute !== undefined && z.id !== undefined;

const ENJEU = 'comete-point-cible';

/** La zone `id` qui attend et son lanceur. */
function chuteDe(get: Get, id: string): { zone: ZoneQuiTombe; lanceur: Combatant } | undefined {
  const { battle } = get();
  const zone = battle?.zones?.filter(estUneChute).find((z) => z.id === id);
  const lanceur = zone?.casterId ? inBattleId(battle, zone.casterId) : undefined;
  return zone && lanceur ? { zone, lanceur } : undefined;
}

/** Les parts de la carte que couvre un disque de `rayon` en `centre`. */
const partsDuPoint = (get: Get, centre: Pt, rayon: number): PartDeZone[] =>
  clampZoneTiles(discTiles(centre, rayon, centre.z, echelleDe(get().scene)), get().scene?.dimensions);

/** Le pas dont le lanceur déplace le point, une case, ou un mètre sur une scène sans cases : en mètres et dans l'unité du
 *  plan. LDB 15 l.12 ; LDB 48 l.137 */
function pasDuPoint(get: Get): { metres: number; unites: number } {
  const echelle = echelleDe(get().scene);
  const metres = estContinue(echelle) ? 1 : echelle;
  return { metres, unites: enUnites(metres, echelle, (n) => n) };
}

/** Pose la zone `zone`, qui attend sa chute `chute`. LDB 48 l.137 */
export function poserLaChute(get: Get, set: SetFn, zone: BattleZone, chute: ChuteDeZone): EntreeDuJournal[] {
  const battle = garanti(get().battle, chute.lancer.spell.id, 'combat de la zone');
  const neuve: ZoneQuiTombe = { ...zone, id: get().forgerUnId('zone'), tiles: partsDuPoint(get, chute.centre, chute.rayon), chute };
  set({ battle: { ...battle, zones: [...(battle.zones ?? []), neuve] } });
  return [entreeDeZone(neuve, 'posee')];
}

/** Ouvre, à la fin du Round, la chute des zones qui l'attendent ; `false` : aucune n'est due. La séquence reprend le passage de
 *  tour. LDB 48 l.137 */
export function ouvrirLesChutes(get: Get, set: SetFn): boolean {
  const { battle } = get();
  if (!battle || battle.over) return false;
  for (const z of battle.zones?.filter(estUneChute) ?? []) if (!chuteDe(get, z.id)) get().ecrireAuJournal(changerLaZone(get, set, z, null));
  const steps = (get().battle?.zones ?? []).filter(estUneChute).filter((z) => battle.round >= z.chute.auRound).map((z) => coutureStep({
    id: `chuteDeZone-${z.id}`, kind: 'chuteDeZone', icon: 'navigation/des', label: t('step.chute.test', { sort: dataLabel(z.label) }), meta: { differeLaSuite: true, chuteDeZone: { zoneId: z.id } },
  }));
  if (!steps.length) return false;
  openSequence(get, set, { title: t('fenetre.chute'), icon: 'navigation/des', purpose: 'combat', steps, borne: 'turnBoundary' });
  return true;
}

/** Le Test du lanceur avant la chute de la zone `zoneId` ; hors de combat, il n'en fait pas et elle tombe au point choisi. LDB 48 l.137 */
function commencer(get: Get, set: SetFn, zoneId: string): EntreeDuJournal[] {
  const c = chuteDe(get, zoneId);
  if (!c) return [];
  const { zone, lanceur } = c;
  const { catalogue: cat } = get();
  if (isOutOfAction(lanceur, cat)) return tomber(get, set, zoneId);
  const { test } = zone.chute.declaree;
  const difficulty = test.difficulty ?? 'intermediaire';
  if (surfaceOf(get, lanceur.id)) {
    pushMono(set, (i) => ({
      id: `chuteTest-${zoneId}-${i}`, kind: 'chuteTest', icon: 'navigation/des', label: t('step.chute.test', { sort: dataLabel(zone.label) }),
      actor: lanceur, ligne: { test, combat: { kind: 'test' } }, difficulty, stake: combatStakeRef(ENJEU, undefined, cat), meta: { differeLaSuite: true, chuteDeZone: { zoneId } },
    }), cat);
    return [];
  }
  const teste = designeGaranti(test, zoneId);
  const jet = rollSansPilote(get, lanceur, teste, testValue(lanceur, test, undefined, cat), difficulty, battleRng(), 0, getTestPolicy(cat));
  return [{ sorte: 'jet', camp: campDuJet(nomDe(lanceur), { teste, difficulte: difficulty }, jet), reussi: jet.success }, ...suivreLeTest(get, set, zoneId, jet.sl)];
}

/** Les mètres dont `sl` DR déplacent le point de la zone. LDB 48 l.137 */
const metresDuTest = (get: Get, { zone, lanceur }: { zone: ZoneQuiTombe; lanceur: Combatant }, sl: number): number =>
  Math.abs(sl) * valeurSansTirage(zone.chute.declaree.metresParDR, lanceur, get().catalogue);

/** Le DR `sl` du Test : positif, le lanceur déplace le point ; négatif, une direction tirée l'emporte ; nul, il ne bouge pas. LDB 48 l.137 */
function suivreLeTest(get: Get, set: SetFn, zoneId: string, sl: number): EntreeDuJournal[] {
  const c = chuteDe(get, zoneId);
  if (!c) return [];
  if (sl < 0) {
    pushDie(set, {
      id: `chuteDirection-${zoneId}`, kind: 'chuteDirection', icon: 'navigation/des', label: t('step.chute.direction', { sort: dataLabel(c.zone.label) }),
      spec: { n: 1, sides: directionsQuiDecalent(get().catalogue).length }, actorId: c.lanceur.id, meta: { differeLaSuite: true, chuteDeZone: { zoneId, metres: metresDuTest(get, c, sl) } },
    }, revealPurpose('combat', false));
    return [];
  }
  return deplacerAuPlus(get, set, zoneId, casesDansLaPortee(metresDuTest(get, c, sl), pasDuPoint(get).metres));
}

/** Le point à `n` pas (`pasDuPoint`) de `centre` vers `cap`. */
const avancer = (get: Get, centre: Pt, cap: Dir8, n: number): Pt => aPasVers(centre, cap, n * pasDuPoint(get).unites, echelleDe(get().scene));

/** Les pas dont le point `centre` peut avancer vers `cap` sans quitter la carte, `pas` au plus. */
function pasVers(get: Get, centre: Pt, cap: Dir8, pas: number): number {
  let n = 0;
  while (n < pas && inMapBounds(get().scene?.dimensions, avancer(get, centre, cap, n + 1))) n++;
  return n;
}

/** Laisse le lanceur déplacer le point de `pas` pas au plus : le siège qui le tient à une étape, sinon au meilleur point
 *  (`meilleurPoint`) ; puis la zone tombe. LDB 48 l.137 */
function deplacerAuPlus(get: Get, set: SetFn, zoneId: string, pas: number): EntreeDuJournal[] {
  const c = chuteDe(get, zoneId);
  if (!c) return [];
  const { zone, lanceur } = c;
  const { catalogue: cat, battle, scene } = get();
  const { centre, rayon, lancer } = zone.chute;
  const caps = DIR8_ORDER.filter((cap) => pasVers(get, centre, cap, pas) > 0);
  if (!caps.length) return tomber(get, set, zoneId);
  if (tenuParUnHumain(get(), lanceur.id)) {
    pushChoice(set, (i) => ({
      id: `chuteCap-${zoneId}-${i}`, kind: 'chuteCap', actorId: lanceur.id, icon: 'navigation/des', label: t('step.chute.cap', { sort: dataLabel(zone.label) }),
      options: [{ key: 'laisser', label: t('step.chute.cap.laisser') }, ...caps.map((cap) => ({ key: cap, label: dataLabel(libelleDeValeur(dir8Schema, cap)) }))],
      defaultChoice: 'laisser', meta: { differeLaSuite: true, chuteDeZone: { zoneId, pas } },
    }));
    return [];
  }
  const points = [centre, ...partsDuPoint(get, centre, pas * pasDuPoint(get).unites).flatMap(semisDeLaPart).filter((p) => inMapBounds(scene?.dimensions, p))];
  const presents = (battle?.combatants ?? []).filter((x) => !isOutOfAction(x, cat));
  const point = garanti(meilleurPoint(lanceur, lancer.spell, rayon, presents, points, scene, { landProb: 1, refEnemy: null, horizon: 1, catalogue: cat }, cat), zoneId, 'point de chute');
  deplacerLePoint(get, set, zone, { ...centre, x: point.x, y: point.y });
  return tomber(get, set, zoneId);
}

/** Porte en `centre` le point de la zone `zone`. */
const deplacerLePoint = (get: Get, set: SetFn, zone: ZoneQuiTombe, centre: Pt): EntreeDuJournal[] =>
  changerLaZone(get, set, zone, { ...zone, tiles: partsDuPoint(get, centre, zone.chute.rayon), chute: { ...zone.chute, centre } });

/** Fait tomber la zone `zoneId` : retirée du combat, elle touche une fois chacun de ceux qu'elle couvre. LDB 48 l.137 ; VDM 07 l.285 */
function tomber(get: Get, set: SetFn, zoneId: string): EntreeDuJournal[] {
  const c = chuteDe(get, zoneId);
  if (!c) return [];
  const { zone, lanceur } = c;
  const { centre, rayon, lancer } = zone.chute;
  const { battle, catalogue: cat, scene } = get();
  const couverts = balayes(scene, (battle?.combatants ?? []).filter((x) => !isOutOfAction(x, cat)), [centre], rayon, cat);
  changerLaZone(get, set, zone, null);
  bus.emit(EVT.ANIM_AOE, { de: lanceur.id, centre, tiles: zone.tiles, sort: lancer.spell.id });
  const lignes = [entreeDeZone(zone, 'tombee'), ...toucherLesCouverts(get, set, lanceur, lancer, couverts)];
  set(touchActors(get()));
  return lignes;
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['chuteCap', 'chuteCases', 'chuteDeZone', 'chuteDirection', 'chuteTest'] as const;

const etapeDe = (step: CascadeStep): EtapeDeChute => garanti(step.meta?.chuteDeZone, step.id, 'chute de l’étape');

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    chuteDeZone: (get, set, step) => ({ applique: commencer(get, set, etapeDe(step).zoneId) }),
    chuteTest: (get, set, step) => (step.result ? { applique: suivreLeTest(get, set, etapeDe(step).zoneId, step.result.sl) } : {}),
    chuteCap: (get, set, step) => {
      const { zoneId, pas = 0 } = etapeDe(step);
      const c = chuteDe(get, zoneId);
      const cap = DIR8_ORDER.find((d) => d === step.chosen);
      if (!c || !cap) return { applique: tomber(get, set, zoneId) };
      const max = pasVers(get, c.zone.chute.centre, cap, pas);
      pushStep(set, (i) => quantityStep({
        id: `chuteCases-${zoneId}-${i}`, kind: 'chuteCases', actorId: c.lanceur.id, icon: 'navigation/des', label: t('step.chute.cases', { sort: dataLabel(c.zone.label) }),
        min: 1, max, value: max, unit: estContinue(echelleDe(get().scene)) ? 'm' : t('step.chute.cases.unite'), meta: { differeLaSuite: true, chuteDeZone: { zoneId, pas, cap } },
      }), revealPurpose('combat', false));
      return {};
    },
    chuteCases: (get, set, step) => {
      const { zoneId, pas = 0, cap } = etapeDe(step);
      const c = chuteDe(get, zoneId);
      const n = step.amount ?? 0;
      if (!c || !cap) return {};
      deplacerLePoint(get, set, c.zone, avancer(get, c.zone.chute.centre, cap, n));
      return { applique: [entreeDeDeplacement(c.zone, cap, n * pasDuPoint(get).metres), ...deplacerAuPlus(get, set, zoneId, pas - n)] };
    },
    chuteDirection: (get, set, step) => {
      const { zoneId, metres = 0 } = etapeDe(step);
      const c = chuteDe(get, zoneId);
      if (!c || !step.de?.result) return {};
      const { catalogue: cat, scene } = get();
      const { centre } = c.zone.chute;
      const direction = directionsQuiDecalent(cat)[step.de.result.total - 1];
      const { x, y } = scatter(centre, centre, direction, metres, echelleDe(scene), scene ? bornesDeLaScene(scene, cat) : undefined, cat);
      deplacerLePoint(get, set, c.zone, { ...centre, x, y });
      return { applique: tomber(get, set, zoneId) };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
