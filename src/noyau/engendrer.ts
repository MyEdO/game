/**
 * LE GÉNÉRATEUR JOUÉ EN PARTIE (Effet `engendrer`) : une étape de table par étape du générateur, à la porte des jets,
 * chacune ouverte par la précédente, ses dés relus de ses sœurs (`desDeLaGrappe`) ; la dernière écrit la sortie, un
 * personnage de la scène réécrit (`avecLePnj`) ou une affaire posée en objectif, chacun gardant son tirage.
 * MyEdO/game#7489
 */
import type { Effect } from '../data/schemas/defs-scenes/effets';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { dataLabel } from '../data/schemas/dataLabel';
import type { TirageDuGenerateur } from '../data/schemas/grammaire/generateur';
import { makeRNG } from '../engine/dice';
import type { CodexTarget } from '../engine/ruleRefs';
import { entreeDeConsequencePerdue, entreeDeDonnee, type EntreeDuJournal, type RaisonDuRefus } from '../engine/journal';
import type { PlayerText } from '../i18n/playerText';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { bus, EVT } from './bus';
import { ancreDeLaCascade, pushStep, tableStepDef } from './cascade';
import { desDeLaGrappe, poserLObjectif, revealPurpose } from './combatEffects';
import { journaliser } from './combatLog';
import { sansLesFichesGardees } from './combatPlacement';
import { porteurDuFlow } from './compagnies';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import { avecLePnj, tirageDeLEtape, tirer } from './generateur';
import { rencontreEngagee } from './monde/combatants';
import type { CascadeStepMeta, PendingCascade } from './pendings';
import { idDansLaSequence, openSequence, tableStep } from './rollSeam';
import type { BuiltCascadeStep } from './stepBrand';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';

type Engendrer = Extract<Effect, { type: 'engendrer' }>;
type Generateur = EntreeDuDataset<'generateurs'>;
type Des = TirageDuGenerateur['des'];
type Rangees = ReturnType<typeof tirer>['rangees'];

/** La séquence qui reçoit les étapes : celle en vol, sinon la sienne. */
const sequenceDAccueil = (s: Jeu): PendingCascade['purpose'] => ancreDeLaCascade(s) ?? revealPurpose('sequence', false)(s);

const ETAPE_DU_TIRAGE = 'etapeDuTirage';
/** Les genres d'étape que ce module déclare (`GenreDEtape`, `tablesPosees.ts`). */
export const GENRES_D_ETAPE = [ETAPE_DU_TIRAGE] as const;

const generateurDe = ({ generateur }: Engendrer, cat: Catalogue): Generateur => garanti(entreeDe('generateurs', generateur.id, cat), generateur.id, 'générateur');

/** Le refus de réécrire le personnage de l'Effet `e` : une rencontre engagée, un personnage absent de la scène, ou
 *  hébergé parmi les acteurs en jeu (`pnjsHeberges`), dont des étapes restent dues ; `null` : il se réécrit, ou l'Effet n'en
 *  réécrit aucun. PUR. MyEdO/game#7489 */
export function refusDEngendrer(s: Jeu, { entityId }: Engendrer): RaisonDuRefus | null {
  if (!entityId) return null;
  if (rencontreEngagee(s)) return { motif: 'batailleEnCours' };
  if (!s.scene?.entities.some((e) => e.id === entityId.id && e.kind === 'personnage')) return { motif: 'entiteAbsente', id: entityId.id };
  return s.pnjsHeberges.some((h) => h.sceneId === s.scene?.id && h.fiche.id === entityId.id) ? { motif: 'jetFerme', fermeture: 'etapesDues' } : null;
}

/** L'étape de table de l'étape `rang` de `gen`, sa table et son modificateur lus aux dés `des` des étapes antérieures
 *  (`tirageDeLEtape`). LDB 04 l.93-101 ; LDB 05 l.214-299 */
function etapeDeTable(get: Get, gen: Generateur, rang: number, des: Des, meta: CascadeStepMeta): BuiltCascadeStep {
  const cat = get().catalogue;
  const etape = gen.etapes[rang];
  const { rangees } = tirer({ ...gen, etapes: gen.etapes.slice(0, rang) }, makeRNG(0), cat, des);
  const table = tirageDeLEtape(etape, rangees, cat);
  return garanti(tableStep({
    id: idDansLaSequence(get, `${ETAPE_DU_TIRAGE}-${etape.id}`, sequenceDAccueil(get())),
    kind: ETAPE_DU_TIRAGE, label: dataLabel(etape.label), icon: 'navigation/des', worldOwner: true,
    table,
    stake: stakeRef('flux', 'tirage-de-generateur', undefined, cat),
    meta: { ...meta, differeLaSuite: true, opsDeCle: etape.id },
  }), table.tableId, 'table de l’étape');
}

/** Ouvre le tirage de l'Effet `effet`, porté par le héros `porteurId`, à sa première étape. MyEdO/game#7489 */
export function engendrer(get: Get, set: Set, effet: Engendrer, porteurId: string | undefined): void {
  const gen = generateurDe(effet, get().catalogue);
  const etape = etapeDeTable(get, gen, 0, {}, { engendrer: effet, ...(porteurId === undefined ? {} : { flowPorteur: { heroId: porteurId } }) });
  openSequence(get, set, { title: gen.label, icon: 'navigation/des', purpose: sequenceDAccueil(get()), steps: [etape] });
}

/** La rangée que l'étape `etape` a tirée parmi `rangees` : sa cible au Codex et son libellé. */
function rangeeDeLEtape(etape: Generateur['etapes'][number], rangees: Rangees, cat: Catalogue): { cible: CodexTarget; libelle: PlayerText } {
  const { tableId } = tirageDeLEtape(etape, rangees, cat);
  const category = garanti(tableStepDef(tableId, cat)?.entryCategory, tableId, 'catégorie des rangées de la table');
  const id = rangees[etape.id];
  return { cible: { category, id }, libelle: refLabel(category, { id }, undefined, cat) };
}

/** Écrit la sortie de `gen` au tirage `des` et à ses rangées ; rend ce qui s'en perd. MyEdO/game#7489 */
function ecrireLaSortie(get: Get, set: Set, gen: Generateur, des: Des, rangees: Rangees, effet: Engendrer, porteurId: string | undefined): EntreeDuJournal[] {
  const { scene, catalogue: cat } = get();
  const { sortie } = gen;
  const tirage: TirageDuGenerateur = { generateur: effet.generateur, des };
  if (sortie.genre === 'affaire') {
    const text = gen.etapes.map((etape) => t('engendrer.affaire.etape', { etape: dataLabel(etape.label), resultat: rangeeDeLEtape(etape, rangees, cat).libelle })).join(' ');
    const porteur = porteurDuFlow(get(), porteurId);
    poserLObjectif(get, set, { id: gen.id, titre: gen.label, text, tirage, ...(porteur ? { porteur } : {}) });
    return [];
  }
  const ent = refusDEngendrer(get(), effet) === null ? scene?.entities.find((e) => e.id === effet.entityId?.id) : undefined;
  const pnj = sortie.genre === 'pnj' && ent && avecLePnj(ent, { ...gen, sortie }, tirage, cat);
  if (!scene || !pnj || 'fautes' in pnj) return [entreeDeConsequencePerdue({ libelle: dataLabel(gen.label) }, 'cible')];
  set((s: Jeu) => ({ scene: { ...scene, entities: scene.entities.map((e) => (e === ent ? pnj.ent : e)) }, ...sansLesFichesGardees(s, scene.id, [ent.id]) }));
  bus.emit(EVT.SCENE_DIRTY);
  return [];
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** La rangée tirée dite avant sa suite : l'étape suivante, ouverte dans la même séquence, ou la sortie du générateur.
     *  MyEdO/game#7489 */
    [ETAPE_DU_TIRAGE]: (get, set, step, _hero, sctx) => {
      const effet = step.meta?.engendrer;
      const tire = step.table?.result;
      if (!effet || !tire) return;
      const cat = get().catalogue;
      const gen = generateurDe(effet, cat);
      const rang = gen.etapes.findIndex((e) => e.id === step.meta?.opsDeCle);
      const des = Object.fromEntries(desDeLaGrappe(step, sctx));
      const { rangees } = tirer({ ...gen, etapes: gen.etapes.slice(0, rang + 1) }, makeRNG(0), cat, des);
      const { cible, libelle } = rangeeDeLEtape(gen.etapes[rang], rangees, cat);
      const dite = [entreeDeDonnee(cible, { nature: 'rangeeCommune', jet: tire.roll, libelle })];
      journaliser(get, set, dite);
      const porteur = step.meta?.flowPorteur;
      if (rang + 1 < gen.etapes.length) {
        pushStep(set, etapeDeTable(get, gen, rang + 1, des, { engendrer: effet, opsDeGroupe: step.meta?.opsDeGroupe ?? step.id, ...(porteur ? { flowPorteur: porteur } : {}) }), sequenceDAccueil);
        return { applique: dite, dejaDites: true };
      }
      const perdue = ecrireLaSortie(get, set, gen, des, rangees, effet, porteur?.heroId);
      journaliser(get, set, perdue);
      return { applique: [...dite, ...perdue], dejaDites: true };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
