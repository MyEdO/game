/**
 * LA FICHE d'une entité de scène — projection UNIQUE `SceneEntity` → `Combatant`, lue par le spawn de
 * rencontre (`combat/ouverture.ts`), la Psychologie à la rencontre (`encounterPsychFlow`) et tous les flux qui
 * font JOUER un PNJ hors combat (table de taverne, marchandage, billet, infirmerie payante). Un PNJ a UNE
 * fiche, quelle que soit la porte par laquelle la partie le rencontre (#1882), et ce que la partie écrit sur elle se garde
 * (`ficheDuPnjDeScene`, #2333).
 */
import { liveMorphRef } from '../../engine/formeDEmprunt';
import { nomDe, nomDuCorps } from '../../engine/nom';
import { catalogueDu } from '../../engine/catalogueDu';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import { porteLesDetails } from '../../data/schemas/catalogue/creation';
import type { Combatant } from '../../engine/types';
import { memoParIdentiteEtDeps } from '../../lib/memoParIdentite';
import { memoByRef, memoByRefDeps } from './sceneMemo';
import type { TrappingResolver } from '../../data/schemas/trappings.types';
import type { EntityAppearance } from '../../engine/authoringAppearance';
import { idDuCorps, type AuMoinsUnPorteurDeFiche, type Scene, type SceneEntity } from './scene';
import { spawnEnemy } from './spawn';
import { profilDuPorteur, type PorteurDeFiche } from '../../engine/statblock';
import { parcoursDe } from '../../engine/pnjDeCarriere';
import { nomDePreset, objetDuNarratif, presetDuNarratif, resolvePresetCreature, type ResolveurDePreset } from './resolveursDuNarratif';
import type { NomDIndividu } from '../../engine/psych/ciblage';
import type { SansMarqueNonAffichable } from '../../i18n/playerText';
import type { FicheDePnjGardee } from '../etatDesCompagnies';
import type { Jeu } from '../etat';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import { poserLAccueil, type AccueilDuGroupe } from './accueil';
import { actorIn, inBattleId, rencontreEngagee } from './combatants';
import { sceneDuRegistre } from './registreDesScenes';
import { ficheSousLaGardee } from '../../engine/persistence';
import { typeNonNomme } from '../../data/schemas/defs-scenes/scene';
import { idsDesActeurs } from './acteurDeScene';
import { isNamed, profilsStandardDe } from '../../data/schemas/catalogue/porteurs';
import { sexeDuPorteur } from '../../data/schemas/catalogue/libelles';
import type { Sexe } from '../../data/schemas/grammaire/valeurs/apparence';
import { generateName } from '../../engine/names';
import { tirerLesDetails } from '../../engine/creation';
import type { SourceDeDes } from '../../engine/dice';
import { sourceDeLaGraine, sourceSousIdentite, sourceSansDe } from '../rollSeam';
import { estDuBord, membreDuBord, posteDuBord, type EtatDuBord } from '../registresDuBord';

/** Le porteur de fiche d'une entité et l'apparence qui l'accompagne — preset de PNJ nommé (#671),
 *  statbloc, sous l'espèce de sa créature s'il en porte une (#5766), fiche de héros (#5704), puis son corps : sa créature, portée à son parcours de carrière s'il en a un (`parcoursDe`, #773), sa
 *  coque ou son engin, dans cet ordre ; `undefined` si elle n'en porte aucun, ou si son preset ou son corps ne se
 *  résout pas (#1882). `presetDe` résout un preset (`nomDEntite`). */
function porteurDeFiche(ent: SceneEntity, presetDe: ResolveurDePreset, cat: Catalogue): { porteur: PorteurDeFiche; appearance?: EntityAppearance } | undefined {
  const gabarits = ent.combat?.gabarits; // CRB 113 ; MyEdO/game#6005
  if (ent.presetId) { // `''` n'est pas un porteur (`typeNonNomme`, `defs-scenes/scene.ts`)
    const preset = resolvePresetCreature(ent.presetId, presetDe, cat);
    return preset && { porteur: { presetCreature: preset.creature, presetId: ent.presetId, gabarits }, appearance: { ...preset.apparence, ...ent.appearance } };
  }
  if (ent.statblock) {
    const espece = entreeDe('creatures', ent.creature?.id, cat)?.appearance?.species;
    return { porteur: { statblock: ent.statblock, gabarits }, appearance: { ...(espece ? { species: espece } : {}), ...ent.appearance } };
  }
  if (ent.heros) return { porteur: { heros: ent.heros }, appearance: ent.appearance };
  if (ent.creature) return entreeDe('creatures', ent.creature.id, cat) ? { porteur: { ref: ent.creature.id, parcours: parcoursDe(ent), gabarits }, appearance: ent.appearance } : undefined;
  if (ent.vehicule) return entreeDe('vehicles', ent.vehicule.id, cat)?.hull ? { porteur: { vehicule: ent.vehicule.id }, appearance: ent.appearance } : undefined;
  if (ent.engin) return entreeDe('siegeEngines', ent.engin.id, cat) ? { porteur: { engin: ent.engin.id }, appearance: ent.appearance } : undefined;
  return undefined;
}

/** Les champs d'entité qui portent la fiche `p`, à l'inverse de `porteurDeFiche`. */
export function corpsDuPorteur(p: PorteurDeFiche): AuMoinsUnPorteurDeFiche {
  if (p.presetId !== undefined) return { presetId: p.presetId };
  if (p.statblock) return { statblock: p.statblock };
  if (p.heros) return { heros: p.heros };
  if (p.vehicule !== undefined) return { vehicule: { id: p.vehicule } };
  return p.engin !== undefined ? { engin: { id: p.engin } } : { creature: { id: p.ref } };
}

/** La fiche de l'entité `ent` est-elle celle d'un individu nommé (`isNamed`) : son statbloc, sa créature
 *  ou celle de son preset (`profilDuPorteur`) ; ses Caractéristiques aléatoires y sont sans objet. LDB 77 l.83,
 *  MyEdO/game#5883 */
export function ficheNommee(ent: SceneEntity, presetDe: ResolveurDePreset, cat: Catalogue = catalogueDuProcessus()): boolean {
  const profil = profilDuPorteur(porteurDeFiche(ent, presetDe, cat)?.porteur, cat);
  return profil !== undefined && isNamed(profil);
}

/** L'INDIVIDU DE RACE qu'est l'entité `ent` (#3712) : un personnage d'une fiche du bestiaire (un preset n'en porte pas),
 *  sous un statbloc comme sans (#5766), qui n'est pas un individu nommé (`isNamed`) ou d'une fiche de héros (#5704), et dont l'espèce, celle de
 *  l'auteur sinon celle de la fiche, est d'une race du catalogue ; son sexe (`sexeDuPorteur`, sinon `M`, #3253). Son nom d'auteur
 *  (`label`) n'y change rien : il ne prime que sur le nom tiré (`nomDEntite`), jamais sur les détails tirés (`fiche`, MyEdO/game#5746). */
export function individuDeRace(ent: Pick<SceneEntity, 'kind' | 'creature' | 'heros' | 'appearance'>, cat: Catalogue): { race: string; sexe: Sexe } | undefined {
  if (ent.kind !== 'personnage') return undefined;
  const creature = ent.creature && entreeDe('creatures', ent.creature.id, cat);
  if (!ent.heros && (!creature || isNamed(creature))) return undefined;
  const espece = ent.appearance?.species ?? ent.heros?.species.id ?? creature?.appearance?.species;
  const race = entreeDe('species', espece, cat)?.refChar.id ?? entreeDe('races', espece, cat)?.id;
  return race === undefined ? undefined : { race, sexe: sexeDuPorteur({ appearanceOverride: ent.appearance, creatureId: creature?.id }, cat) ?? 'M' };
}

/** Les dés de la fiche de `ent` : ceux de `des`, sous l'identité `ent.individu` à la place de son id. MyEdO/game#7945 */
const desDe = ({ id, individu }: SceneEntity, des: SourceDeDes): SourceDeDes =>
  (individu === undefined ? des : sourceSousIdentite(des, id, individu));

/**
 * Le NOM d'une entité de scène (#1463 S3, #1882) : celui que l'auteur écrit (`label`), sinon celui que l'individu
 * de race (`individuDeRace`) tire à `des` (`generateName`, #3712), sinon celui de sa fiche, dans l'ordre de
 * `porteurDeFiche` (preset, statbloc, réf). `presetDe` résout un preset : le narratif de la partie en jeu, celui du
 * projet édité dans l'éditeur (`presetDuNarratif`).
 */
export function nomDEntite(
  ent: SceneEntity, presetDe: ResolveurDePreset, des: SourceDeDes, cat: Catalogue = catalogueDuProcessus(),
): SansMarqueNonAffichable | undefined {
  if (ent.label) return ent.label;
  if (ent.kind !== 'personnage') return undefined;
  const individu = individuDeRace(ent, cat);
  const tire = individu && generateName(individu.race, individu.sexe, ent.id, desDe(ent, des), cat);
  if (tire) return tire;
  if (ent.presetId) {
    const preset = presetDe(ent.presetId);
    return preset && nomDePreset(preset, cat);
  }
  if (ent.statblock) return ent.statblock.label;
  const creature = ent.creature && entreeDe('creatures', ent.creature.id, cat);
  return creature && nomDuCorps(creature);
}

/** Ce que lit `nomDIndividu` de l'état de la partie : le groupe, la bataille, la scène et son narratif. */
export type EtatDesIndividus = Pick<Jeu, 'party' | 'battle' | 'scene' | 'campaignNarratif'> & Partial<CatalogueDeLaPartie>;

/** Le nom d'un individu par son id (Cible d'individu, `libelleDeCible`), lu sur l'état COURANT : le groupe,
 *  puis les combattants de la bataille, puis les entités de la scène (`nomDEntite`). #3045 */
export function nomDIndividu(etat: EtatDesIndividus): NomDIndividu {
  return (id) => {
    const combattant = etat.party.find((c) => c.id === id) ?? inBattleId(etat.battle, id);
    if (combattant) return nomDe(combattant);
    const ent = etat.scene?.entities.find((e) => e.id === id);
    return ent && nomDEntite(ent, presetDuNarratif(etat.campaignNarratif), sourceDeLaGraine, catalogueDu(etat));
  };
}

/** La fiche sous le NOM de l'entité (`nomDEntite`), sa faction (`SceneEntity.faction`), sa station (`SceneEntity.station`), son importance (`SceneEntity.important`, `SceneEntity.nemesis`) et l'issue de sa Mort subite (`SceneEntity.meurtSubitement`) : la fiche donne les valeurs,
 *  l'entité le nom, l'appartenance et l'importance — en combat comme hors combat. L'individu de race (`individuDeRace`), nommé par l'auteur ou non, y reçoit son âge, sa taille, ses yeux et ses cheveux, tirés à
 *  `des` (`tirerLesDetails`, #3712). */
function fiche(
  ent: SceneEntity, p: NonNullable<ReturnType<typeof porteurDeFiche>>, presetDe: ResolveurDePreset,
  des: SourceDeDes, resolveTrapping: TrappingResolver | undefined, cat: Catalogue,
): Combatant {
  const c = spawnEnemy(p.porteur, ent.id, ent.z ? { ...ent.pos, z: ent.z } : { ...ent.pos }, desDe(ent, des), {
    appearance: p.appearance, inventaire: ent.inventaire, objetsLibres: ent.objetsLibres, resolveTrapping,
    optionals: ent.combat?.optionals, spells: ent.combat?.spells, randomChars: ent.combat?.randomChars, graineDuTirage: ent.combat?.graineDuTirage, // LDB 76/78
    skills: ent.combat?.skills, // AA 78 l.9-13
    talents: ent.combat?.talents, charAdvances: ent.combat?.charAdvances, // LDB 10 l.9 ; LDB 06 l.147
    postes: ent.postes, // MDG 54-70
    upgrades: ent.upgrades, // MDG 54-58
    mutations: ent.mutations, // #5704
  }, cat);
  const nom = nomDEntite(ent, presetDe, des, cat);
  if (nom) c.label = nom;
  if (ent.faction) c.faction = ent.faction.id;
  if (ent.tirage) c.tirages = [ent.tirage];
  if (ent.station) c.station = ent.station.id;
  if (ent.altitude) c.altitude = ent.altitude;
  if (ent.important || ent.nemesis) c.important = true; // LDB 18 l.46
  if (ent.nemesis) c.nemesis = true; // LDB 14 l.205
  if (ent.meurtSubitement) c.meurtSubitement = true; // LDB 18 l.46
  if (ent.combat?.barre) c.barre = structuredClone(ent.combat.barre);
  const individu = individuDeRace(ent, cat);
  if (individu && porteLesDetails(cat)) {
    c.details = tirerLesDetails(individu.race, ent.id, desDe(ent, des), cat).details;
  }
  return c;
}

/** Une entité sans porteur de fiche résoluble a franchi la porte (`sceneEntitySchema`, #1882) : bogue du jeu. */
export class FicheAbsente extends Error {
  constructor(readonly entite: string, presetId: string | undefined, corps: string | undefined) {
    super(presetId
      ? `[fiche] personnage « ${entite} » : preset de PNJ « ${presetId} » irrésoluble (#1882)`
      : corps
        ? `[fiche] personnage « ${entite} » : réf. « ${corps} » irrésoluble (#1882)`
        : `[fiche] ${typeNonNomme({ id: entite, kind: 'personnage' })} (#1882)`);
    this.name = 'FicheAbsente';
  }
}

/** LA fiche d'une entité `personnage`, ses dés rendus par `des` ; lève `FicheAbsente` si elle n'en porte aucune de résoluble. */
export function ficheDEntite(
  ent: SceneEntity, presetDe: ResolveurDePreset, des: SourceDeDes, resolveTrapping: TrappingResolver | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): Combatant {
  const p = porteurDeFiche(ent, presetDe, cat);
  if (!p) throw new FicheAbsente(ent.id, ent.presetId, idDuCorps(ent));
  return fiche(ent, p, presetDe, des, resolveTrapping, cat);
}

/** UN PNJ SANS ENTITÉ DE SCÈNE — l'habitué d'une table : sa fiche est un profil standard (`LDB 77 l.7`,
 *  `profilsStandardDe`), sous le libellé de cette fiche. `undefined` hors des profils standard. */
export function pnjAuProfil(profil: string, id: string, cat: Catalogue = catalogueDuProcessus()): Combatant | undefined {
  return profilsStandardDe(collectionDuCatalogue('species', cat)).includes(profil) ? spawnEnemy({ ref: profil }, id, { x: 0, y: 0 }, sourceSansDe, undefined, cat) : undefined;
}

/** La créature `ref` du catalogue, montrée hors de toute scène sous l'id `id`, aux faces de la graine de ce qu'elle tire au dé. */
export const creatureMontree = (ref: string, id: string, cat: Catalogue): Combatant => spawnEnemy({ ref }, id, { x: 0, y: 0 }, sourceDeLaGraine, undefined, cat);

const formesMontrees = memoParIdentiteEtDeps<EntreeDuDataset<'creatures'>, Combatant>(memoByRef);

/** Le corps que montre `c` : celui de la créature dont une métamorphose lui donne la forme (`liveMorphRef`), sinon le sien. LDB 48 l.23 */
export const corpsMontre = (c: Combatant, cat: Catalogue): Combatant => {
  const forme = entreeDe('creatures', liveMorphRef(c), cat);
  return forme ? formesMontrees(forme, [cat], () => creatureMontree(forme.id, forme.id, cat)) : c;
};

/** UN PNJ SANS ENTITÉ DE SCÈNE, nommé par un preset du narratif (#671) — le vendeur d'un billet
 *  marchandé (`billetFlow`), la cible d'une intrigue (`intrigueFlow`) : sa fiche est celle du preset, aux dés de `des`,
 *  sous son libellé. `undefined` si le preset ne se résout pas. */
export function pnjAuPreset(
  presetId: string, id: string, presetDe: ResolveurDePreset, des: SourceDeDes, resolveTrapping: TrappingResolver | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): Combatant | undefined {
  const preset = resolvePresetCreature(presetId, presetDe, cat);
  return preset && spawnEnemy({ presetCreature: preset.creature, presetId }, id, { x: 0, y: 0 }, des, { appearance: preset.apparence, resolveTrapping }, cat);
}

/** Le vendeur de billets du preset `presetId` du narratif, sur sa fiche. EDO 09 l.65 */
export const vendeurAuPreset = (s: Pick<Jeu, 'campaignNarratif'> & CatalogueDeLaPartie, presetId: string): Combatant | undefined =>
  pnjAuPreset(presetId, `vendeur-${presetId}`, presetDuNarratif(s.campaignNarratif), sourceSansDe, objetDuNarratif(s.campaignNarratif, s.catalogue), s.catalogue);

/** La fiche que le DOCUMENT de `scene` donne au personnage `id` (`ficheDuPersonnage`), sans ce que la partie a écrit
 *  sur lui : l'éditeur, la validation et les lectures de libellé. `undefined` quand l'id ne désigne aucun `personnage`, ou
 *  un personnage sans fiche. */
export function sceneNpc(
  scene: Pick<Scene, 'entities'> | null | undefined, id: string, presetDe: ResolveurDePreset,
  des: SourceDeDes, resolveTrapping: TrappingResolver | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
): Combatant | undefined {
  const ent = scene?.entities.find((e) => e.id === id);
  return ent && ficheDuPersonnage(ent, presetDe, des, resolveTrapping, cat);
}

/** Ce que lit la fiche d'un PNJ de scène : le groupe, la scène, son narratif, les PNJ hébergés et le registre des fiches. */
export type EtatDesFichesDePnj = Pick<Jeu, 'party' | 'campaignNarratif' | 'pnjsHeberges' | 'fichesDesPnj'>
  & EtatDuBord
  & { scene: Pick<Scene, 'id' | 'entities'> | null }
  & Partial<CatalogueDeLaPartie>;

/** Les fiches gardées où se lit un PNJ de scène : les hébergés (`pnjsHeberges`) et le registre (`fichesDesPnj`). */
type FichesGardees = Pick<Jeu, 'pnjsHeberges' | 'fichesDesPnj'>;

const memeFiche = (sceneId: string, id: string) => (g: Jeu['pnjsHeberges'][number]): g is FicheDePnjGardee => g.sceneId === sceneId && g.fiche.id === id;

/** LA LECTURE UNIQUE de la fiche gardée du PNJ `id` de la scène `sceneId`, sans copie : l'hébergé tel qu'il est en jeu ;
 *  sinon la fiche du registre, que l'appelant copie avant de l'écrire. `undefined` quand rien ne la garde. #5350 */
export function ficheGardee(s: FichesGardees, sceneId: string, id: string): Readonly<Combatant> | undefined {
  return (s.pnjsHeberges.find(memeFiche(sceneId, id)) ?? s.fichesDesPnj.find(memeFiche(sceneId, id)))?.fiche;
}

/** Toutes les fiches gardées, chacune sous sa scène, lues par `ficheGardee` : celles du registre, puis les hébergés que
 *  le registre ne porte pas encore. Le temps passe sur elles (`upkeep`, `outOfCombatUpkeep`). #5350 */
export function fichesGardees(s: FichesGardees): FicheDePnjGardee[] {
  const horsRegistre = s.pnjsHeberges.flatMap((h) => (h.sceneId === undefined || s.fichesDesPnj.some(memeFiche(h.sceneId, h.fiche.id)) ? [] : [h]));
  return [...s.fichesDesPnj.map((g) => s.pnjsHeberges.find(memeFiche(g.sceneId, g.fiche.id)) ?? { sceneId: g.sceneId, fiche: structuredClone(g.fiche) }), ...horsRegistre];
}

/** `registre` où chaque fiche de `fiches` est gardée sous la scène `sceneId`, à la place de la précédente : une NOUVELLE
 *  référence. */
export function registreAvecLesFiches(registre: Jeu['fichesDesPnj'], sceneId: string, fiches: readonly Combatant[]): Jeu['fichesDesPnj'] {
  const ids = new Set(fiches.map((c) => c.id));
  return [...registre.filter((g) => g.sceneId !== sceneId || !ids.has(g.fiche.id)), ...fiches.map((c) => ({ sceneId, fiche: structuredClone(c) }))];
}

/** La fiche du membre du bord `id` à sa case dans la scène : l'hébergé tel qu'il est en jeu, sinon celle de son poste
 *  (`membreDuBord`). Une copie à chaque lecture. MDG 77 l.11-20 */
function ficheDeLEmbarque(s: EtatDesFichesDePnj, id: string): Combatant | undefined {
  const ent = s.scene?.entities.find((e) => e.id === id), poste = posteDuBord(s, id);
  const heberge = s.pnjsHeberges.find((h) => h.sceneId === undefined && h.fiche.id === id)?.fiche;
  const fiche = heberge ? structuredClone(heberge) : poste && membreDuBord(s, poste, id, sourceDeLaGraine);
  return fiche && { ...fiche, ...(ent ? { pos: ent.z ? { ...ent.pos, z: ent.z } : { ...ent.pos } } : {}) };
}

/** Pose sur `coque`, la fiche de l'entité `ent`, gardée ou non, les ids en jeu de son équipage et des servants de chacun de ses postes, les
 *  emplacements de `groupe` que nul ne tient laissés. Mute `coque`. MDG 71-77 ; #5403 */
function embarquer(coque: Combatant, ent: SceneEntity, groupe: readonly Combatant[]): Combatant {
  if (ent.equipage) coque.crewIds = idsDesActeurs(groupe, ent.equipage);
  ent.postes?.forEach(({ servants }, i) => { if (servants) coque.postes![i].crewIds = idsDesActeurs(groupe, servants); });
  return coque;
}

/** La fiche de chaque entité, aux dés de sa graine, par narratif et catalogue : chaque lecteur en prend une copie. */
const fichesDesEntites = memoByRefDeps<SceneEntity, Combatant | undefined>();

/**
 * LA FICHE DU PNJ DE SCÈNE `id`, partout où la partie le lit : la fiche dérivée de son entité (`ficheDuPersonnage`) sous
 * sa fiche gardée (`ficheGardee`, `ficheSousLaGardee`), sa place sur la grille restant celle de l'entité, son équipage
 * et ses servants ceux du groupe du moment (`embarquer`). Une copie à chaque lecture. `undefined` quand l'id ne désigne aucun `personnage` de la scène, ou un personnage sans fiche : chaque
 * lecteur le DIT. Un membre du bord se lit de son poste (`ficheDeLEmbarque`). Ses Traits d'accueil sont ceux de l'`accueil` du moment (`poserLAccueil`) : `null`, aucun. #2333 ; #7489
 */
export function ficheDuPnjDeScene(s: EtatDesFichesDePnj, id: string, accueil: AccueilDuGroupe | null): Combatant | undefined {
  const cat = catalogueDu(s);
  if (estDuBord(id)) return ficheDeLEmbarque(s, id);
  const ent = s.scene?.entities.find((e) => e.id === id);
  const retenue = ent && fichesDesEntites(ent, [s.campaignNarratif, cat], () =>
    ficheDuPersonnage(ent, presetDuNarratif(s.campaignNarratif), sourceDeLaGraine, objetDuNarratif(s.campaignNarratif, cat), cat));
  const derivee = retenue && structuredClone(retenue);
  if (!derivee) return undefined;
  const gardee = s.scene && ficheGardee(s, s.scene.id, id);
  const fiche = embarquer(gardee ? ficheSousLaGardee(derivee, gardee, cat) : derivee, ent, s.party);
  poserLAccueil(fiche, accueil, cat);
  return fiche;
}

/** L'id sous lequel un écran montre le PNJ `entite` de la scène `scene` du registre, sans y entrer. */
const PNJ_DU_REGISTRE = 'registre/';
export const idDuPnjDuRegistre = (scene: string, entite: string): string => `${PNJ_DU_REGISTRE}${scene}/${entite}`;
/** Le PNJ qu'un tel id montre (`idDuPnjDuRegistre`), `undefined` à tout autre. */
export function pnjDuRegistre(s: EtatDesFichesDePnj, id: string): Combatant | undefined {
  if (!id.startsWith(PNJ_DU_REGISTRE)) return undefined;
  const [, scene, entite] = id.split('/');
  return ficheDuPnjDeScene({ ...s, scene: sceneDuRegistre(scene) ?? null }, entite, null);
}

/** La fiche du PNJ de scène `ent` (`ficheDuPnjDeScene`) ; lève `FicheAbsente` s'il n'en porte aucune de résoluble
 *  (`ficheDEntite`). */
export function ficheExigeeDuPnjDeScene(s: EtatDesFichesDePnj, ent: SceneEntity, accueil: AccueilDuGroupe | null): Combatant {
  const dejaResolue = ficheDuPnjDeScene(s, ent.id, accueil);
  if (dejaResolue) return dejaResolue;
  const cat = catalogueDu(s);
  return embarquer(ficheDEntite(ent, presetDuNarratif(s.campaignNarratif), sourceDeLaGraine, objetDuNarratif(s.campaignNarratif, cat), cat), ent, s.party);
}

/** Le PNJ de scène `id` hors rencontre (`rencontreEngagee`), à sa fiche (`ficheDuPnjDeScene`). */
export function pnjDeSceneHorsRencontre(s: EtatDesFichesDePnj & Pick<Jeu, 'battle' | 'serieSubie'>, id: string, accueil: AccueilDuGroupe | null): Combatant | undefined {
  return rencontreEngagee(s) ? undefined : ficheDuPnjDeScene(s, id, accueil);
}

/** L'acteur `id` de la partie (`actorIn`), sinon le PNJ de scène hors rencontre (`pnjDeSceneHorsRencontre`). */
export function acteurOuPnjDeScene(s: Jeu, id: string, accueil: AccueilDuGroupe | null): Combatant | undefined {
  return actorIn(s, id) ?? pnjDeSceneHorsRencontre(s, id, accueil);
}

/** Les fiches des personnages de la scène qui veillent les malades (`SceneEntity.veilleLesMalades`,
 *  `ficheDuPnjDeScene`) ; un veilleur sans fiche n'en rend aucune (sa faute est dite par `validateScene`). LDB 09 l.265 */
export function veilleursDeLaScene(s: EtatDesFichesDePnj): Combatant[] {
  return (s.scene?.entities ?? []).flatMap((e) => {
    const veilleur = e.kind === 'personnage' && e.veilleLesMalades ? ficheDuPnjDeScene(s, e.id, null) : undefined;
    return veilleur ? [veilleur] : [];
  });
}

/** La fiche du `personnage` `ent`, la MÊME que `ficheDEntite` ; `undefined` hors d'un personnage, ou d'un personnage sans
 *  fiche. */
export function ficheDuPersonnage(
  ent: SceneEntity, presetDe: ResolveurDePreset, des: SourceDeDes, resolveTrapping: TrappingResolver | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): Combatant | undefined {
  const p = ent.kind === 'personnage' ? porteurDeFiche(ent, presetDe, cat) : undefined;
  return p && fiche(ent, p, presetDe, des, resolveTrapping, cat);
}
