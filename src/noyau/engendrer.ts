/**
 * LE GÉNÉRATEUR JOUÉ EN PARTIE (Effet `engendrer`) : une étape de table par étape du générateur qu'il tire et que l'Effet
 * n'impose pas (`etapesSansDe`), à la porte des jets, chacune ouverte par la précédente, ses dés relus de ses sœurs
 * (`desDeLaGrappe`) ; la dernière écrit la sortie, un personnage de la scène réécrit (`avecLePnj`), une affaire posée en
 * objectif, un tirage gardé sur la fiche du porteur (`Combatant.tirages`) ou un établissement de la carte
 * (`etablissementTire`), chacun gardant son tirage.
 * MyEdO/game#7489
 */
import type { Effect } from '../data/schemas/defs-scenes/effets';
import { entreeDe, regle, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { dataLabel } from '../data/schemas/dataLabel';
import type { TirageDePersonnage, TirageDuGenerateur } from '../data/schemas/grammaire/generateur';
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
import { placeDuHeros, porteurDuFlow } from './compagnies';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import { avecLePnj, etablissementTire, etapesSansDe, tirageDeLEtape, tirer } from './generateur';
import { ecrireActeur, rencontreEngagee } from './monde/combatants';
import type { CascadeStepMeta, PendingCascade } from './pendings';
import { idDansLaSequence, openSequence, tableStep } from './rollSeam';
import type { BuiltCascadeStep } from './stepBrand';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { refDeLieuDe, type RefDeLieu } from '../data/schemas/grammaire/lieu';
import { catalogueDu } from '../engine/catalogueDu';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { ecrireLaCarte, lieuDuGroupe, placeById, refusDuNoeud, type PlaceService } from './worldMap';
import { etablissementAjoute, etablissementNeuf, majLieu } from './worldMapEdit';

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

/** Le nœud de la carte que l'Effet désigne : son `lieu`, sinon le lieu du groupe ; `undefined` hors de tout lieu. */
const noeudVise = (s: Jeu, { lieu }: Engendrer): RefDeLieu | undefined => {
  if (lieu) return refDeLieuDe(lieu);
  const ici = lieuDuGroupe(s);
  return ici && { lieu: ici.id };
};

/** Le refus d'écrire l'établissement de la sorte `sorte` : aucun lieu désigné, un nœud absent de la carte, ou un
 *  établissement d'une autre sorte. PUR. */
function refusDeLEtablissement(s: Jeu, effet: Engendrer, sorte: PlaceService['kind']): RaisonDuRefus | null {
  const ref = noeudVise(s, effet);
  if (!ref) return { motif: 'horsDesLieux' };
  const deLAuteur = s.worldMap && placeById(s.worldMap, ref.lieu)?.services?.find((sv) => sv.id === ref.etablissement);
  return refusDuNoeud(s, ref) ?? (deLAuteur && deLAuteur.kind.id !== sorte.id ? { motif: 'autreSorte', sorte: { id: sorte.id } } : null);
}

/** Le refus d'écrire la sortie de l'Effet `effet` : d'un établissement, `refusDeLEtablissement` ; de la
 *  fiche d'un héros, sa règle optionnelle éteinte ; d'un personnage, une
 *  rencontre engagée, un personnage absent de la scène, ou hébergé parmi les acteurs en jeu (`pnjsHeberges`), dont des
 *  étapes restent dues ; `null` : elle s'écrit. PUR. MyEdO/game#7489 */
export function refusDEngendrer(s: Jeu & Partial<CatalogueDeLaPartie>, effet: Engendrer): RaisonDuRefus | null {
  const { sortie } = generateurDe(effet, catalogueDu(s));
  if (sortie.genre === 'etablissement') return refusDeLEtablissement(s, effet, sortie.sorte);
  if (sortie.genre === 'heros') return regle(sortie.regle.id, catalogueDu(s)) ? null : { motif: 'regleEteinte', regle: sortie.regle };
  const { entityId } = effet;
  if (!entityId) return null;
  if (rencontreEngagee(s)) return { motif: 'batailleEnCours' };
  if (!s.scene?.entities.some((e) => e.id === entityId.id && e.kind === 'personnage')) return { motif: 'entiteAbsente', id: entityId.id };
  return s.pnjsHeberges.some((h) => h.sceneId === s.scene?.id && h.fiche.id === entityId.id) ? { motif: 'jetFerme', fermeture: 'etapesDues' } : null;
}

/** L'étape de table de la première étape de `gen` que les dés `des` laissent à tirer (`etapesSansDe`), sa table et son
 *  modificateur lus aux rangées antérieures (`tirageDeLEtape`) ; `undefined` : aucune. LDB 04 l.93-101 ; LDB 05 l.214-299 */
function etapeSuivante(get: Get, gen: Generateur, des: Des, meta: CascadeStepMeta): BuiltCascadeStep | undefined {
  const cat = get().catalogue;
  const [etape] = etapesSansDe(gen, des, cat);
  if (!etape) return undefined;
  const { rangees } = tirer(gen, makeRNG(0), cat, des);
  const table = tirageDeLEtape(etape, rangees, cat);
  return garanti(tableStep({
    id: idDansLaSequence(get, `${ETAPE_DU_TIRAGE}-${etape.id}`, sequenceDAccueil(get())),
    kind: ETAPE_DU_TIRAGE, label: dataLabel(etape.label), icon: 'navigation/des', worldOwner: true,
    table,
    stake: stakeRef('flux', 'tirage-de-generateur', undefined, cat),
    meta: { ...meta, differeLaSuite: true, opsDeCle: etape.id },
  }), table.tableId, 'table de l’étape');
}

/** Ouvre le tirage de l'Effet `effet`, porté par le héros `porteurId`, à la première étape qu'il laisse à tirer ; sans
 *  aucune, en écrit la sortie. MyEdO/game#7489 */
export function engendrer(get: Get, set: Set, effet: Engendrer, porteurId: string | undefined): void {
  const gen = generateurDe(effet, get().catalogue);
  const etape = etapeSuivante(get, gen, effet.des ?? {}, { engendrer: effet, ...(porteurId === undefined ? {} : { flowPorteur: { heroId: porteurId } }) });
  if (!etape) return journaliser(get, set, ecrireLaSortie(get, set, gen, effet.des ?? {}, effet, porteurId));
  openSequence(get, set, { title: gen.label, icon: 'navigation/des', purpose: sequenceDAccueil(get()), steps: [etape] });
}

/** La rangée que l'étape `etape` a tirée parmi `rangees` : sa cible au Codex et son libellé. */
export function rangeeDeLEtape(etape: Generateur['etapes'][number], rangees: Rangees, cat: Catalogue): { cible: CodexTarget; libelle: PlayerText } {
  const { tableId } = tirageDeLEtape(etape, rangees, cat);
  const category = garanti(tableStepDef(tableId, cat)?.entryCategory, tableId, 'catégorie des rangées de la table');
  const id = rangees[etape.id];
  return { cible: { category, id }, libelle: refLabel(category, { id }, undefined, cat) };
}

/** Une rangée tirée d'un générateur : l'étape, son libellé, et la rangée, sa cible au Codex et son libellé. */
export interface RangeeDuTirage { etape: { id: string; label: string }; cible: CodexTarget; libelle: PlayerText }

/** Les rangées du tirage `tirage` de `gen`, relues de ses dés sous `cat`, des seules étapes que `montree` retient et dont il
 *  garde le dé. PUR. */
export function rangeesDuTirage(gen: Generateur, { des }: TirageDuGenerateur, montree: (etape: string) => boolean, cat: Catalogue): RangeeDuTirage[] {
  const { rangees } = tirer(gen, makeRNG(0), cat, des);
  return gen.etapes.filter((e) => montree(e.id) && des[e.id] !== undefined && rangees[e.id] !== undefined)
    .map((e) => ({ etape: { id: e.id, label: e.label }, ...rangeeDeLEtape(e, rangees, cat) }));
}

/** Les étapes que la sortie d'un PNJ lit dans son profil ; aucune pour une autre sortie. */
export const etapesLues = (sortie: Generateur['sortie']): ReadonlySet<string> =>
  new Set(sortie.genre === 'pnj' ? [sortie.espece.id, sortie.carriere.id, sortie.niveau.etape.id, sortie.sexe.etape.id] : []);

/** Écrit sur la carte l'établissement que `tirage` tire de `gen` : celui que l'Effet désigne, ou un neuf du lieu ; `false` :
 *  il ne s'écrit pas. */
function ecrireLEtablissement(get: Get, set: Set, gen: Parameters<typeof etablissementTire>[1], tirage: TirageDuGenerateur, effet: Engendrer): boolean {
  const s = get();
  const ref = refusDEngendrer(s, effet) === null ? noeudVise(s, effet) : undefined;
  const lieu = s.worldMap && ref && placeById(s.worldMap, ref.lieu);
  if (!lieu) return false;
  const deLAuteur = lieu.services?.find((sv) => sv.id === ref.etablissement);
  const tire = etablissementTire(deLAuteur ?? etablissementNeuf(lieu, gen.sortie.sorte.id, s.catalogue), gen, tirage, s.catalogue);
  if ('fautes' in tire) return false;
  ecrireLaCarte(get, set, (carte) => majLieu(carte, lieu.id, deLAuteur
    ? { services: lieu.services?.map((sv) => (sv === deLAuteur ? tire.service : sv)) }
    : etablissementAjoute(lieu, tire.service)));
  return true;
}

/** Écrit la sortie de `gen` aux dés `lus`, imposés et tombés ; rend ce qui s'en perd. MyEdO/game#7489 */
function ecrireLaSortie(get: Get, set: Set, gen: Generateur, lus: Des, effet: Engendrer, porteurId: string | undefined): EntreeDuJournal[] {
  const { scene, catalogue: cat } = get();
  const { sortie } = gen;
  const { des, rangees } = tirer(gen, makeRNG(0), cat, lus);
  const tirage: TirageDuGenerateur = { generateur: effet.generateur, des };
  if (sortie.genre === 'affaire') {
    const text = gen.etapes.filter((etape) => rangees[etape.id] !== undefined).map((etape) => t('engendrer.affaire.etape', { etape: dataLabel(etape.label), resultat: rangeeDeLEtape(etape, rangees, cat).libelle })).join(' ');
    const porteur = porteurDuFlow(get(), porteurId);
    poserLObjectif(get, set, { id: gen.id, titre: gen.label, text, tirage, ...(porteur ? { porteur } : {}) });
    return [];
  }
  const perdue = [entreeDeConsequencePerdue({ libelle: dataLabel(gen.label) }, 'cible')];
  if (sortie.genre === 'heros') {
    if (porteurId === undefined || !placeDuHeros(get(), porteurId) || refusDEngendrer(get(), effet)) return perdue;
    const { avec } = effet;
    const neuf: TirageDePersonnage = { ...tirage, ...(avec === undefined ? {} : { avec }) };
    set((s) => ecrireActeur(s, porteurId, (h) => ({ ...h, tirages: [...(h.tirages ?? []).filter((x) => x.generateur.id !== gen.id || x.avec !== avec), neuf] })));
    return [];
  }
  if (sortie.genre === 'etablissement') return ecrireLEtablissement(get, set, { ...gen, sortie }, tirage, effet) ? [] : perdue;
  const ent = refusDEngendrer(get(), effet) === null ? scene?.entities.find((e) => e.id === effet.entityId?.id) : undefined;
  const pnj = ent && avecLePnj(ent, { ...gen, sortie }, tirage, cat);
  if (!scene || !pnj || 'fautes' in pnj) return perdue;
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
      const etape = garanti(gen.etapes.find((e) => e.id === step.meta?.opsDeCle), String(step.meta?.opsDeCle), 'étape du générateur');
      const des = { ...effet.des, ...Object.fromEntries(desDeLaGrappe(step, sctx)) };
      const { cible, libelle } = rangeeDeLEtape(etape, tirer(gen, makeRNG(0), cat, des).rangees, cat);
      const dite = [entreeDeDonnee(cible, { nature: 'rangeeCommune', jet: tire.roll, libelle })];
      journaliser(get, set, dite);
      const porteur = step.meta?.flowPorteur;
      const suivante = etapeSuivante(get, gen, des, { engendrer: effet, opsDeGroupe: step.meta?.opsDeGroupe ?? step.id, ...(porteur ? { flowPorteur: porteur } : {}) });
      if (suivante) {
        pushStep(set, suivante, sequenceDAccueil);
        return { applique: dite, dejaDites: true };
      }
      const perdue = ecrireLaSortie(get, set, gen, des, effet, porteur?.heroId);
      journaliser(get, set, perdue);
      return { applique: [...dite, ...perdue], dejaDites: true };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
