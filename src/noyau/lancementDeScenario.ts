/**
 * LE LANCEMENT D'UN SCÉNARIO (#2898) : ce qu'un hôte lance (`LancementDeScenario`, le contenu construit d'un
 * scénario de test et ses réglages de lancement) et l'UNIQUE séquence qui le joue, en deux temps, sur les actions
 * du noyau : la pose (`poserLeLancement`), puis le démarrage (`demarrerLeLancement`). La partie la joue par
 * `Partie.lancer` (`partie.ts`) ; l'entrée d'une scène construite dans la partie lancée, par `Partie.entrer`
 * (`entrerDansLaSceneConstruite`). Le noyau ne lit ni le registre des scénarios, ni leur fiche, ni le catalogue des
 * campagnes : l'hôte construit le lancement (`lancementDuScenario`, `scenes/test-scenarios/_shared.ts` ;
 * celui d'une campagne ou d'un projet par `lancementDuProjet`).
 */
import type { Combatant } from '../engine/types';
import type { MassBattleSpec } from '../engine/massBattle';
import type { Money } from '../engine/money';
import type { Scene } from './monde/scene';
import type { WorldMap } from './worldMap';
import { prendreLaMer } from './navireDeCampagne';
import type { NarratifBlock } from '../data/schemas/defs-scenes/narratif';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import type { CampaignDoc, CampaignVessel } from './etat';
import type { Get, Set } from './flowTypes';
import { garanti } from '../lib/garanti';
import type { IdDeLieu } from '../lib/idDeLieu';
import { lieuDuGroupe } from './worldMap';
import { jouerLeDeplacement } from './lieuFlow';
import {
  patchDuCredit,
  soloPayer,
} from './bourseFlow';
import { jaugesNeuves } from '../engine/jauges';
import { exigerUneSceneJouable, exigerUnProjetJouable } from './validateScene';
import { refusDeLancerLeCombat } from './effets/refus';
import { humanizeRefus } from './codex/refus';
import { refusDeLEdition } from './creation/engagement';
import { cleDeProgression } from '../engine/modeleDeProgression';
import type { CampsDeLaRencontre } from './compagnies';
import type { PoseDuScenario } from './scenariosDeBataille';

/** Ce qu'un scénario CONSTRUIT, à chaque appel de sa fabrique, sur les datasets VIVANTS (#1692). */
export interface ContenuDeScenario {
  party: Combatant[];
  scene: Scene;
  /** Scènes supplémentaires du scénario (destinations de voyage, intérieurs…) — chargées en projet. */
  extraScenes?: Scene[];
  /** Carte du monde du scénario (#T2 Voyage). */
  worldMap?: WorldMap;
  /** Bloc narratif du scénario (presets de PNJ/affaires/indices) — posé au chargement (`chargerLeProjet`)
   *  pour que les `presetId` des entités de scène résolvent (#671). */
  narratif?: NarratifBlock;
  /** Bataille de masse (ADE II 29) : amorce le sous-système de Puissance de Bataille après le chargement
   *  de la scène (les Scènes de combat démarrent les rencontres de cette scène). */
  massBattle?: MassBattleSpec;
  /** Navire de campagne (MDG 59-81) posé au lancement, APRÈS le reset de scène (comme la bourse) ; son quai suit le lieu du groupe (`prendreLaMer`). */
  vessel?: Omit<CampaignVessel, 'escale' | 'uid' | 'jauges'>;
}

/** Les scènes d'un scénario qui s'ouvre sur `depart` : la sienne, et les autres que ses transitions atteignent. */
export const scenesDepuis = (scenes: readonly Scene[], depart: string): Pick<ContenuDeScenario, 'scene' | 'extraScenes'> => {
  const [siennes, autres] = [scenes.filter((s) => s.id === depart), scenes.filter((s) => s.id !== depart)];
  return { scene: garanti(siennes[0], depart, 'scène de départ'), extraScenes: autres };
};

/** Le contenu construit, plus ce que le lancement règle : l'identité du document de projet lancé, la bourse du meneur, le combat direct et les semaines d'interlude ouvertes avant la
 *  bataille de masse (ADE II 28 l.9). */
export interface LancementDeScenario extends ContenuDeScenario {
  /** L'identité du document de projet lancé (`CampaignDoc.projet`) : celle d'une campagne, `null` pour un scénario de
   *  test ou l'essai d'une scène éditée. */
  projet: CampaignDoc['projet'];
  bourse?: Money;
  combatDirect?: string;
  semainesDInterlude?: number;
  /** Minute du jour où la partie s'ouvre (`lancerLaScene`). */
  heure?: number;
}

/** Le lancement du projet `projet` joué par le groupe `party`, sa scène `entree` à l'entrée, sous l'identité
 *  `identite` (`LancementDeScenario.projet`) : constructeur UNIQUE du lancement d'un paquet de scènes, celui d'une
 *  campagne lancée (`campagneDuJeu`, lancée par un hôte) comme celui de l'essai d'une scène éditée
 *  (`essaiDeLaScene`, `edition/enregistrement.ts`). */
export function lancementDuProjet(projet: Pick<CampaignDoc, 'scenes' | 'worldMap'> & { narratif?: NarratifBlock }, party: Combatant[], entree: string, identite: CampaignDoc['projet']): LancementDeScenario {
  const scene = projet.scenes.find((s) => s.id === entree);
  if (!scene) throw new Error(`lancementDuProjet : scène d’entrée « ${entree} » absente (${projet.scenes.map((s) => s.id).join(', ')})`);
  return {
    party, scene, extraScenes: projet.scenes.filter((s) => s !== scene),
    ...(projet.worldMap ? { worldMap: projet.worldMap } : {}),
    narratif: projet.narratif, projet: identite,
  };
}

/** Lève le refus du combat direct `rencontre`, sous les camps de compagnies `camps`, dans la scène `scene` qui l'ouvre et
 *  les compagnies de la partie de `get` (`refusDeLancerLeCombat`) : la porte du combat direct d'un lancement et d'une
 *  entrée. */
function exigerLeCombatDirect(get: Get, scene: Scene, rencontre: string | undefined, camps?: CampsDeLaRencontre): void {
  const refus = rencontre === undefined ? null : humanizeRefus(refusDeLancerLeCombat({ ...get(), scene }, rencontre, camps), get().catalogue);
  if (refus) throw new Error(refus);
}

/** POSE du lancement : la porte de l'édition de chaque membre du groupe sous le cœur de la partie
 *  (`refusDeLEdition`, sur `cleDeProgression`), celle du projet joué (`exigerUnProjetJouable`) et celle de son combat
 *  direct (`exigerLeCombatDirect`), avant toute écriture, puis groupe, projet ou scène. #6167 */
export function poserLeLancement(get: Get, l: LancementDeScenario): void {
  const scenes = [l.scene, ...(l.extraScenes ?? [])];
  const { catalogue } = get();
  for (const membre of l.party) {
    const refus = refusDeLEdition(cleDeProgression(membre), catalogue);
    if (refus) throw new Error(humanizeRefus(refus, catalogue));
  }
  exigerUnProjetJouable(scenes, l.worldMap, l.narratif, catalogue);
  exigerLeCombatDirect(get, l.scene, l.combatDirect);
  get().fixerLeGroupe(l.party);
  if (l.projet || l.extraScenes?.length || l.worldMap || l.narratif) {
    get().chargerLeProjet({ scenes, entryId: l.scene.id, worldMap: l.worldMap ?? null, narratif: l.narratif, projet: l.projet });
  }
  else get().lancerLaScene(l.scene, undefined, l.heure);
}

/** DÉMARRAGE du lancement posé : bourse, navire, combat direct, interlude, puis bataille de masse dont il est la
 *  préparation (ADE II 28 l.9) ; sans l'un ni l'autre, écran de campagne. */
export function demarrerLeLancement(get: Get, set: Set, l: LancementDeScenario): void {
  // Bourse et navire APRÈS le reset que pose le chargement de la scène.
  const lead = get().party[0];
  const { bourse } = l;
  if (bourse && lead) set((s) => patchDuCredit(s, get().forgerUnId, soloPayer(lead.id, bourse), get().catalogue));
  // Les jauges et les vivres de la cale partent du lancement. MDG 74 l.13, MDG 76 l.5
  const { gameTime: now, catalogue } = get();
  if (l.vessel) prendreLaMer(get, set, {
    ...l.vessel,
    uid: get().forgerUnId('navire'),
    jauges: jaugesNeuves('navire', now, catalogue),
    ...(l.vessel.provisions ? { provisions: l.vessel.provisions.map((lot) => ({ ...lot, entre: now })) } : {}),
  });
  if (l.combatDirect) get().lancerLeCombat(l.combatDirect);
  if (l.semainesDInterlude) get().ouvrirLInterlude(l.semainesDInterlude);
  if (l.massBattle) get().amorcerLaBataille(l.massBattle);
  else if (!l.semainesDInterlude) set({ screen: 'campaign' });
}

/** Ce qu'un hôte fait entrer dans une partie lancée : une scène qu'il a construite, et le combat direct qu'il y ouvre,
 *  sa rencontre, la suite jouée sur sa victoire, les compagnies qui en tiennent les camps (#5252, MyEdO/game#5753) et le
 *  scénario tiré pour elles (MyEdO/game#5215). `lieu` : le lieu de la carte où le groupe se trouve en y entrant. Le
 *  groupe et le monde sont ceux de la partie. */
export interface EntreeEnScene {
  scene: Scene;
  lieu?: IdDeLieu;
  combat?: { rencontre: string; onVictory?: Flow; camps?: CampsDeLaRencontre; scenario?: PoseDuScenario };
}

/** ENTRÉE dans la scène construite de `e`, le monde gardé (`entrerDansLaScene`) : la porte de la scène jouée
 *  (`exigerUneSceneJouable`, sous la carte et la couche narrative de la partie) et celle de son combat direct
 *  (`exigerLeCombatDirect`) avant toute écriture. */
export function entrerDansLaSceneConstruite(get: Get, set: Set, e: EntreeEnScene): void {
  exigerUneSceneJouable(e.scene, get().worldMap, get().campaignNarratif ?? undefined, get().catalogue);
  exigerLeCombatDirect(get, e.scene, e.combat?.rencontre, e.combat?.camps);
  if (e.lieu !== undefined && lieuDuGroupe(get())?.id !== e.lieu) jouerLeDeplacement(get, set, { op: 'deplacerCompagnie', vers: { lieu: { id: e.lieu } } });
  get().entrerDansLaScene(e.scene, e.combat && [e.combat.rencontre, e.combat.onVictory, e.combat.camps && { camps: e.combat.camps, scenario: e.combat.scenario }]);
}

/** Lancement complet : `poserLeLancement` puis `demarrerLeLancement`. */
export function lancerLeScenario(get: Get, set: Set, l: LancementDeScenario): void {
  poserLeLancement(get, l);
  demarrerLeLancement(get, set, l);
}
