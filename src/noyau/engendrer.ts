/**
 * LE GÉNÉRATEUR JOUÉ EN PARTIE (Effet `engendrer`) : une étape de table par étape du générateur qu'il tire et que l'Effet
 * n'impose pas (`etapesSansDe`), à la porte des jets, chacune ouverte par la précédente, ses dés relus de ses sœurs
 * (`desDeLaGrappe`) ; la dernière écrit la sortie, un personnage de la scène réécrit (`avecLePnj`), dont les dés de fiche
 * tombent alors (`faireNaitre`), une affaire posée en objectif, un tirage gardé sur la fiche du porteur
 * (`Combatant.tirages`) ou un établissement de la carte (`etablissementTire`), chacun gardant son tirage.
 * MyEdO/game#7489
 */
import type { Effect } from '../data/schemas/defs-scenes/effets';
import { entreeDe, regle, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { dataLabel } from '../data/schemas/dataLabel';
import type { TirageDePersonnage, TirageDuGenerateur } from '../data/schemas/grammaire/generateur';
import type { Combatant } from '../engine/types';
import type { CodexTarget } from '../engine/ruleRefs';
import { entreeDeConsequencePerdue, entreeDeDonnee, type EntreeDuJournal } from '../engine/journal';
import { type RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { PlayerText } from '../i18n/playerText';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { bus, EVT } from './bus';
import { ancreDeLaCascade } from './sequenceOuverte';
import { pushStep } from './cascade';
import { tableSpec, tableStepDef } from './tableDEtape';
import { desDeLaGrappe } from './effets/ops';
import { poserLObjectif } from './effets/objectifs';
import { revealPurpose } from './effets/journal';
import { journaliser } from './combatLog';
import { sansLesFichesGardees } from './combatPlacement';
import { membreParId, placeDuHeros, porteurDuFlow } from './compagnies';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import { avecLePnj, desGardes, etablissementTire, etapesSansDe, tirageDeLEtape, auxDes } from './generateur';
import { ecrireActeur, rencontreEngagee } from './monde/combatants';
import { faireNaitre } from './naissances';
import type { CascadeStepMeta } from './pendings/metaDEtape';
import type { PendingCascade } from './pendings/cascade';
import { persisterLeHeros } from './plateforme';
import { deEnSilence } from './etapesSansTest';
import { idDansLaSequence, openSequence } from './rollSeam';
import { tableStep } from './etapesATable';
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
type Rangees = ReturnType<typeof auxDes>['rangees'];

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

/** L'établissement de la carte au nœud `ref` ; `undefined` : aucun n'est désigné, ou il n'y est pas. */
const etablissementDe = (s: Jeu, ref: RefDeLieu): PlaceService | undefined =>
  s.worldMap && ref.etablissement !== undefined ? placeById(s.worldMap, ref.lieu)?.services?.find((sv) => sv.id === ref.etablissement) : undefined;

/** Le tirage de l'établissement que relance l'Effet `effet` ; `undefined` : il n'en garde aucun de ce générateur. */
function tirageRelance(s: Jeu, effet: Engendrer): TirageDuGenerateur | undefined {
  const ref = noeudVise(s, effet);
  const tirage = ref && etablissementDe(s, ref)?.tirage;
  return tirage?.generateur.id === effet.generateur.id ? tirage : undefined;
}

/** Le refus d'écrire l'établissement de la sorte `sorte` : aucun lieu désigné, un nœud absent de la carte, un
 *  établissement d'une autre sorte, ou une relance sans tirage à relancer. PUR. */
function refusDeLEtablissement(s: Jeu, effet: Engendrer, sorte: PlaceService['kind']): RaisonDuRefus | null {
  const ref = noeudVise(s, effet);
  if (!ref) return { motif: 'horsDesLieux' };
  const deLAuteur = etablissementDe(s, ref);
  return refusDuNoeud(s, ref)
    ?? (deLAuteur && deLAuteur.kind.id !== sorte.id ? { motif: 'autreSorte', sorte: { id: sorte.id } } : null)
    ?? (effet.relance && !tirageRelance(s, effet) ? { motif: 'offreAbsente', action: null } : null);
}

/** Le refus d'écrire la sortie de l'Effet `effet` : d'un établissement, `refusDeLEtablissement` ; de la
 *  fiche d'un héros, sa règle optionnelle éteinte ; d'un personnage, une
 *  rencontre engagée, un personnage absent de la scène, ou hébergé parmi les acteurs en jeu (`pnjsHeberges`), dont des
 *  étapes restent dues ; `null` : elle s'écrit. PUR. MyEdO/game#7489 */
export function refusDEngendrer(s: Jeu & Partial<CatalogueDeLaPartie>, effet: Engendrer): RaisonDuRefus | null {
  const { sortie } = generateurDe(effet, catalogueDu(s));
  if (sortie.genre === 'etablissement') return refusDeLEtablissement(s, effet, sortie.sorte);
  if (sortie.genre === 'heros') return regle(sortie.rule.id, catalogueDu(s)) ? null : { motif: 'regleEteinte', regle: sortie.rule };
  const { entityId } = effet;
  if (!entityId) return null;
  if (rencontreEngagee(s)) return { motif: 'batailleEnCours' };
  if (!s.scene?.entities.some((e) => e.id === entityId.id && e.kind === 'personnage')) return { motif: 'entiteAbsente', id: entityId.id };
  return s.pnjsHeberges.some((h) => h.sceneId === s.scene?.id && h.fiche.id === entityId.id) ? { motif: 'jetFerme', fermeture: 'etapesDues' } : null;
}

/** L'entrée du journal qui dit la rangée que l'étape `etape` a tirée au dé `des[etape.id]`, au seul MJ quand la sortie la
 *  tait (`etapeTue`). GMI 01 l.38-64 */
function rangeeDite(gen: Generateur, etape: Generateur['etapes'][number], des: Des, cat: Catalogue): EntreeDuJournal {
  const { cible, libelle } = rangeeDeLEtape(etape, auxDes(gen, des, cat).rangees, cat);
  const dite = entreeDeDonnee(cible, { nature: 'rangeeCommune', jet: garanti(des[etape.id], etape.id, 'dé de l’étape'), libelle });
  return etapeTue(gen.sortie, etape.id) ? { ...dite, auMJ: true } : dite;
}

/** Tire la suite de `gen` aux dés `des` : l'étape de table de la première étape qu'ils laissent à tirer (`etapesSansDe`), sa
 *  table et son modificateur lus aux rangées antérieures (`tirageDeLEtape`), ou les dés, quand aucune ne reste. Une étape que
 *  la sortie tait (`etapeTue`) se tire au seul MJ, en silence sans lui (`deEnSilence`), son dé gardé à l'Effet.
 *  LDB 04 l.93-101 ; LDB 05 l.214-299 ; GMI 01 l.38-64 */
function tirerLaSuite(get: Get, set: Set, gen: Generateur, des: Des, effet: Engendrer, meta: CascadeStepMeta): { etape: BuiltCascadeStep } | { des: Des } {
  const cat = get().catalogue;
  const [etape] = etapesSansDe(gen, des, cat);
  if (!etape) return { des };
  const table = tirageDeLEtape(etape, auxDes(gen, des, cat).rangees, cat);
  const tue = etapeTue(gen.sortie, etape.id);
  const enSilence = tue ? deEnSilence(get, tableSpec(table, cat)) : undefined;
  if (enSilence !== undefined) {
    const lus = { ...des, [etape.id]: enSilence };
    journaliser(get, set, [rangeeDite(gen, etape, lus, cat)]);
    return tirerLaSuite(get, set, gen, lus, { ...effet, des: { ...effet.des, [etape.id]: enSilence } }, meta);
  }
  return { etape: garanti(tableStep({
    id: idDansLaSequence(get, `${ETAPE_DU_TIRAGE}-${etape.id}`, sequenceDAccueil(get())),
    kind: ETAPE_DU_TIRAGE, label: dataLabel(etape.label), icon: 'navigation/des', worldOwner: true,
    table: { ...table, ...(tue ? { auMJ: true } : {}) },
    stake: stakeRef('flux', 'tirage-de-generateur', undefined, cat),
    meta: { ...meta, engendrer: effet, differeLaSuite: true, opsDeCle: etape.id },
  }), table.tableId, 'table de l’étape') };
}

/** Ouvre le tirage de l'Effet `ecrit`, porté par le héros `porteurId`, à la première étape qu'il laisse à tirer ; sans
 *  aucune, en écrit la sortie. Une relance impose les dés gardés du tirage de l'établissement (`tirageRelance`).
 *  MyEdO/game#7489 */
export function engendrer(get: Get, set: Set, ecrit: Engendrer, porteurId: string | undefined): void {
  const gen = generateurDe(ecrit, get().catalogue);
  const relance = ecrit.relance && tirageRelance(get(), ecrit);
  const effet: Engendrer = relance ? { ...ecrit, des: { ...desGardes(relance.des, ecrit.relance!), ...ecrit.des } } : ecrit;
  const suite = tirerLaSuite(get, set, gen, effet.des ?? {}, effet, porteurId === undefined ? {} : { flowPorteur: { heroId: porteurId } });
  if ('des' in suite) return journaliser(get, set, ecrireLaSortie(get, set, gen, suite.des, effet, porteurId));
  openSequence(get, set, { title: dataLabel(gen.label), icon: 'navigation/des', purpose: sequenceDAccueil(get()), steps: [suite.etape] });
}

/** La rangée que l'étape `etape` a tirée parmi `rangees` : sa cible au Codex et son libellé. */
export function rangeeDeLEtape(etape: Generateur['etapes'][number], rangees: Rangees, cat: Catalogue): { cible: CodexTarget; libelle: PlayerText } {
  const { tableId } = tirageDeLEtape(etape, rangees, cat);
  const category = garanti(tableStepDef(tableId, cat)?.entryCategory, tableId, 'catégorie des rangées de la table');
  const id = rangees[etape.id];
  return { cible: { category, id }, libelle: refLabel<string>(category, { id }, undefined, cat) };
}

/** Une rangée tirée d'un générateur : l'étape, son libellé, et la rangée, sa cible au Codex et son libellé. */
export interface RangeeDuTirage { etape: { id: string; label: string }; cible: CodexTarget; libelle: PlayerText }

/** Les rangées du tirage `tirage` de `gen`, relues de ses dés sous `cat`, des seules étapes que `montree` retient et dont il
 *  garde le dé. PUR. */
export function rangeesDuTirage(gen: Generateur, { des }: TirageDuGenerateur, montree: (etape: string) => boolean, cat: Catalogue): RangeeDuTirage[] {
  const { rangees } = auxDes(gen, des, cat);
  return gen.etapes.filter((e) => montree(e.id) && des[e.id] !== undefined && rangees[e.id] !== undefined)
    .map((e) => ({ etape: { id: e.id, label: e.label }, ...rangeeDeLEtape(e, rangees, cat) }));
}

/** Les étapes que la sortie d'un PNJ lit dans son profil ; aucune pour une autre sortie. */
export const etapesLues = (sortie: Generateur['sortie']): ReadonlySet<string> =>
  new Set(sortie.genre === 'pnj' ? [sortie.race.id, sortie.carriere.id, sortie.niveau.etape.id, sortie.sex.etape.id] : []);

/** La sortie tait-elle l'étape `etape` aux joueurs : d'un PNJ, celle que son profil ne lit pas et qu'elle ne déclare pas
 *  vue ; d'un héros, celle que ses étapes vues, s'il en déclare, ne nomment pas ? GMI 01 l.38-64 ; AA 74 l.97 */
export const etapeTue = (sortie: Generateur['sortie'], etape: string): boolean => {
  if (sortie.genre === 'heros') return sortie.vues?.includes(etape) === false;
  return sortie.genre === 'pnj' && !etapesLues(sortie).has(etape) && !sortie.vues?.includes(etape);
};

/** Écrit sur la carte l'établissement que `tirage` tire de `gen` : celui que l'Effet désigne, ou un neuf du lieu ; `false` :
 *  il ne s'écrit pas. */
function ecrireLEtablissement(get: Get, set: Set, gen: Parameters<typeof etablissementTire>[1], tirage: TirageDuGenerateur, effet: Engendrer): boolean {
  const s = get();
  const ref = refusDEngendrer(s, effet) === null ? noeudVise(s, effet) : undefined;
  const lieu = s.worldMap && ref && placeById(s.worldMap, ref.lieu);
  if (!lieu) return false;
  const deLAuteur = lieu.services?.find((sv) => sv.id === ref.etablissement);
  const parties = effet.relance ? (deLAuteur?.tirage?.parties ?? []).filter((id) => !effet.relance!.includes(id)) : [];
  const tire = etablissementTire(deLAuteur ?? etablissementNeuf(lieu, gen.sortie.sorte.id, s.catalogue), gen, { ...tirage, ...(parties.length ? { parties } : {}) }, s.catalogue);
  if ('fautes' in tire) return false;
  ecrireLaCarte(get, set, (carte) => majLieu(carte, lieu.id, deLAuteur
    ? { services: lieu.services?.map((sv) => (sv === deLAuteur ? tire.service : sv)) }
    : etablissementAjoute(lieu, tire.service)));
  return true;
}

/** Écrit la sortie de `gen` aux dés `lus`, imposés et tombés ; rend ce qui s'en perd. Un lien nouveau entre deux héros
 *  remplace le leur, porté par l'un ou l'autre. MyEdO/game#7489 ; GMB 36 l.154-156 */
function ecrireLaSortie(get: Get, set: Set, gen: Generateur, lus: Des, effet: Engendrer, porteurId: string | undefined): EntreeDuJournal[] {
  const { scene, catalogue: cat } = get();
  const { sortie } = gen;
  const { des, rangees } = auxDes(gen, lus, cat);
  const tirage: TirageDuGenerateur = { generateur: effet.generateur, des };
  if (sortie.genre === 'affaire') {
    const text = gen.etapes.filter((etape) => rangees[etape.id] !== undefined).map((etape) => t('engendrer.affaire.etape', { etape: dataLabel(etape.label), resultat: rangeeDeLEtape(etape, rangees, cat).libelle })).join(' ');
    const porteur = porteurDuFlow(get(), porteurId);
    poserLObjectif(get, set, { id: gen.id, titre: gen.label, texte: text, tirage, ...(porteur ? { porteur } : {}) });
    return [];
  }
  const perdue = [entreeDeConsequencePerdue({ libelle: dataLabel(gen.label) }, 'cible')];
  if (sortie.genre === 'heros') {
    const { avec } = effet;
    if (porteurId === undefined || !placeDuHeros(get(), porteurId) || (avec !== undefined && !placeDuHeros(get(), avec)) || refusDEngendrer(get(), effet)) return perdue;
    const neuf: TirageDePersonnage = { ...tirage, ...(avec === undefined ? {} : { avec }) };
    const sansLui = (h: Combatant, lie: string | undefined): TirageDePersonnage[] => (h.tirages ?? []).filter((x) => x.generateur.id !== gen.id || x.avec !== lie);
    if (avec !== undefined) set((s) => ecrireActeur(s, avec, (h) => (h.tirages ? { ...h, tirages: sansLui(h, porteurId) } : h)));
    set((s) => ecrireActeur(s, porteurId, (h) => ({ ...h, tirages: [...sansLui(h, avec), neuf] })));
    for (const id of [porteurId, ...(avec === undefined ? [] : [avec])]) persisterLeHeros(garanti(membreParId(get(), id), id, 'héros'), cat);
    return [];
  }
  if (sortie.genre === 'etablissement') return ecrireLEtablissement(get, set, { ...gen, sortie }, tirage, effet) ? [] : perdue;
  if (sortie.genre === 'grimoire') return perdue;
  const ent = refusDEngendrer(get(), effet) === null ? scene?.entities.find((e) => e.id === effet.entityId?.id) : undefined;
  const pnj = ent && avecLePnj(ent, { ...gen, sortie }, tirage, cat);
  if (!scene || !pnj || 'fautes' in pnj) return perdue;
  set((s: Jeu) => ({ scene: { ...scene, entities: scene.entities.map((e) => (e === ent ? pnj.ent : e)) }, ...sansLesFichesGardees(s, scene.id, [ent.id]) }));
  bus.emit(EVT.SCENE_DIRTY);
  faireNaitre(get, set, scene.id, [ent.id]);
  return [];
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** La rangée tirée dite avant sa suite (`tirerLaSuite`) : l'étape suivante, ouverte dans la même séquence, ou la sortie
     *  du générateur. MyEdO/game#7489 */
    [ETAPE_DU_TIRAGE]: (get, set, step, _hero, sctx) => {
      const effet = step.meta?.engendrer;
      if (!effet || !step.table?.result) return;
      const cat = get().catalogue;
      const gen = generateurDe(effet, cat);
      const etape = garanti(gen.etapes.find((e) => e.id === step.meta?.opsDeCle), step.meta?.opsDeCle, 'étape du générateur');
      const des = { ...effet.des, ...Object.fromEntries(desDeLaGrappe(step, sctx)) };
      const dite = [rangeeDite(gen, etape, des, cat)];
      journaliser(get, set, dite);
      const porteur = step.meta?.flowPorteur;
      const suite = tirerLaSuite(get, set, gen, des, effet, { opsDeGroupe: step.meta?.opsDeGroupe ?? step.id, ...(porteur ? { flowPorteur: porteur } : {}) });
      if ('etape' in suite) {
        pushStep(set, suite.etape, sequenceDAccueil);
        return { applique: dite, dejaDites: true };
      }
      const perdue = ecrireLaSortie(get, set, gen, suite.des, effet, porteur?.heroId);
      journaliser(get, set, perdue);
      return { applique: [...dite, ...perdue], dejaDites: true };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
