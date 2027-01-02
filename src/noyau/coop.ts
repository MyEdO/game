/**
 * LA COOP sans hôte (#3041, L5-c) : le `build` comparé au `hello`, l'instantané qu'un hôte diffuse et son
 * application à l'état de jeu d'un invité. Le protocole, la session, le relay et la politique de session (salon) :
 * `hote/coop/` ; les implémentations de leurs ports et le store : la couture de chaque hôte.
 */
import { CADENCE_DEFAULT, CADENCE_MODES, cadence } from '../engine/cadence';
import { OPTIONAL_RULES } from '../engine/policy';
import { etatIdsConnus } from '../engine/pionsDEtat';
import { ecartDeJson, rendreLEcart } from '../lib/ecartDeJson';
import { hash32 } from '../lib/hash';
import { tableTotale } from '../lib/tableTotale';
import { type EtatDeJeu } from './etat';
import { type BattleState } from './etatDeBataille';
import { activeCombatant } from './combat/arme';
import { teleportationEnTete } from './combat/crochets';
import { laFuiteCourt, mountOf, tourDeCourse } from './mount';
import { preparerPoussee } from './pousseeDeCombat';
import { moveEnv } from './monde/combatGeometry';
import { servantsALeurPiece } from './monde/shipPostes';
import { enCourant, reachable, fleeReachable, PorteeLibre, type Pt } from './monde/path';
import { reposerPaquetDeCampagne } from './monde/registreDesScenes';
import { reposerLaSceneDuBord } from './voyageEnMer/bord';
import { catalogueDu } from '../engine/catalogueDu';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { coeurDeLaPartie, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { snapshotSave, packHouseRules, unpackHouseRules } from './persistance/save';
import { FORMAT_SAVE } from './persistance/formats.generated';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { etatInitialDuJeu } from './etatInitial';

/** Le `build` comparé au `hello` (#1463 LD.1) : le FORMAT de l'état (`FORMAT_SAVE`) et l'empreinte des registres
 *  nommés par l'instantané (règles optionnelles, États connus, cadence de table). Deux clients qui divergent
 *  sont refusés par `format-mismatch` (`hote/coop/session.ts`). */
export function buildDeLaCoop(): string {
  const regles = OPTIONAL_RULES.flatMap((r) => [r.id, r.kind, r.kind === 'mode' ? r.options.join('|') : '', r.kind === 'param' ? r.min : '', r.kind === 'param' ? r.max : '']);
  return `${FORMAT_SAVE}.${hash32(...regles, '§', ...etatIdsConnus(catalogueDuProcessus('bibliotheque')), 'cadenceHote', ...CADENCE_MODES).toString(36)}`;
}

/** Les clés de `EtatDeJeu` LOCALES au client, hors instantané (spec HUD zone 4, spec HUD §1d, `refusVisible.ts`, et la
 *  taille du groupe, le format du contenu, la succession du patron, la tenue d'une réserve, la richesse de départ d'une compagnie, les profils de compagnie et le réglage du tour que son jeu déclare) :
 *  l'invité garde les siennes. La suite des brouillons et la création en cours sont à la partie de l'hôte, où
 *  s'ouvre toute création (#6048). */
export const LOCALES_AU_CLIENT = ['localIntent', 'dispelCarrierId', 'refus', 'tailleDuGroupe', 'formatDuContenu', 'successionDuPatron', 'offreLesPretires', 'richesseDeDepartDeCompagnie', 'profilsDeCompagnie', 'reglageDuTour'] as const satisfies readonly (keyof EtatDeJeu)[];

/** L'instantané coop de `etat` (spec coop §3, spec v2 §5) : les clés de la sauvegarde (`snapshotSave`), le paquet de
 *  campagne réduit à son stub (`campaignDoc` porte ses scènes), les règles maison et le cœur de règles de son catalogue et la cadence de table de l'hôte.
 *  Les clés `LOCALES_AU_CLIENT` restent au client. `buildDeLaCoop` porte la compatibilité de l'instantané. */
export function instantaneDeLaCoop(etat: EtatDeJeu & CatalogueDeLaPartie): Record<string, unknown> {
  const data = snapshotSave(etat, 'net').data as unknown as Record<string, unknown>;
  const pc = data.pendingCampaign as EtatDeJeu['pendingCampaign'];
  const stub: EtatDeJeu['pendingCampaign'] = pc
    ? { id: pc.id, label: pc.label, scenes: [], startSceneId: pc.startSceneId, worldMap: null, projet: pc.projet }
    : null;
  data.pendingCampaign = stub;
  for (const k of LOCALES_AU_CLIENT) delete data[k];
  if (etat.battle) data.battle = { ...data.battle as object, reachable: porteeEnvoyee(etat.battle.reachable) };
  return packHouseRules({ ...data, cadenceHote: cadence() }, etat.catalogue.composition.regles, coeurDeLaPartie(etat.catalogue));
}

/** La portée posée (`BattleState.reachable`) telle qu'elle part à l'invité : ses entrées, et au déplacement libre ce dont
 *  sa condition se relit (`PorteeLibre`). */
interface PorteeEnvoyee { entrees: [string, number][]; range?: number; fuiDevant?: Pt }
const porteeEnvoyee = (portee: BattleState['reachable']): PorteeEnvoyee =>
  ({ entrees: [...portee], ...(portee instanceof PorteeLibre && { range: portee.range, fuiDevant: portee.fuiDevant }) });

/** La portée posée d'un invité, depuis celle qu'il reçoit : ses entrées ; au déplacement libre, celle de la
 *  téléportation ou de la poussée en cours, d'une Fuite ou d'une marche, relue à son état. */
function porteeRecue(etat: EtatDeJeu & { battle: BattleState }, { entrees, range, fuiDevant }: PorteeEnvoyee, cat: Catalogue): BattleState['reachable'] {
  const { battle, scene } = etat;
  const actif = activeCombatant(battle);
  if (!entrees.length || !scene || scene.deplacement !== 'libre' || !actif?.pos) return new Map(entrees);
  if (battle.action === 'teleportation') return teleportationEnTete({ ...etat, scene, catalogue: cat }, cat).reachable;
  if (battle.action === 'poussee') return preparerPoussee(battle, scene, actif, cat)?.reachable ?? new Map();
  if (range === undefined) return new Map(entrees);
  const corps = mountOf(battle, actif) ?? actif, milieu = moveEnv(scene, battle, corps, cat);
  const env = (fuiDevant ? laFuiteCourt(cat) : tourDeCourse(battle)) ? enCourant(milieu) : milieu;
  return fuiDevant ? fleeReachable(scene, actif.pos, fuiDevant, range, env, cat) : reachable(scene, actif.pos, range, env, cat);
}

/** Un instantané appliqué : l'état de jeu de l'invité, et ce que sa couture en tire pour son interface. */
export interface InstantaneApplique {
  etat: EtatDeJeu;
  /** `gameTime` recule : une autre partie (une partie n'avance que vers l'avant, `horloge.ts`). */
  neuve: boolean;
  /** La scène de l'hôte n'est plus celle de l'invité. */
  autreScene: boolean;
}

/** Applique l'instantané `data` à l'état `mien` d'un invité : l'état de jeu de l'hôte est posé sur l'état initial du
 *  jeu, sans ses règles maison ni son cœur de règles, que l'hôte de l'invité compose dans son catalogue (`unpackHouseRules`), le paquet de campagne
 *  re-dérivé (`reposerPaquetDeCampagne`), la scène de son navire (`reposerLaSceneDuBord`) avec lui, ce que la carte reçue a de
 *  pareil à la sienne gardé par référence (MyEdO/game#7314), et l'invité garde son identité réseau (mode, siège, liaison),
 *  `LOCALES_AU_CLIENT`, et son écran « créateur » pendant la composition d'équipe de l'hôte. La cadence reçue décrit le pilotage décidé par l'hôte. La préférence du joueur conserve
 *  sa valeur. */
export function appliquerLInstantane(data: Record<string, unknown>, mien: EtatDeJeu & Partial<CatalogueDeLaPartie>): InstantaneApplique {
  const { game } = unpackHouseRules(data);
  const { cadenceHote, ...donnees } = game;
  const entrant = donnees as Partial<EtatDeJeu>;
  const locales = tableTotale(LOCALES_AU_CLIENT, (k) => mien[k]) as Pick<EtatDeJeu, (typeof LOCALES_AU_CLIENT)[number]>;
  const recu: EtatDeJeu = { ...etatInitialDuJeu(entrant.gameTime ?? mien.gameTime, catalogueDu(mien)), ...entrant };
  const etat: EtatDeJeu = {
    ...recu,
    worldMap: rendreLEcart(mien.worldMap, ecartDeJson(mien.worldMap, entrant.worldMap ?? null)) as EtatDeJeu['worldMap'],
    battle: recu.battle ? { ...servantsALeurPiece(recu.battle), reachable: porteeRecue({ ...recu, battle: recu.battle }, recu.battle.reachable as unknown as PorteeEnvoyee, catalogueDu(mien)) } : null,
    cadenceHote: CADENCE_MODES.find((mode) => mode === cadenceHote) ?? CADENCE_DEFAULT,
    ...reposerPaquetDeCampagne(entrant.campaignDoc, catalogueDu(mien)),
    ...locales,
    ...(mien.screen === 'creator' && entrant.screen === 'party' ? { screen: 'creator' as const } : null),
    net: {
      ...(entrant.net ?? mien.net),
      mode: 'invite',
      mySeat: mien.net.mySeat,
      connection: mien.net.connection,
      hoteAbsent: mien.net.hoteAbsent,
    },
  };
  reposerLaSceneDuBord(etat, catalogueDu(mien));
  return {
    etat,
    neuve: (entrant.gameTime ?? mien.gameTime) < mien.gameTime,
    autreScene: (entrant.scene?.id ?? null) !== (mien.scene?.id ?? null),
  };
}
