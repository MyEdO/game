/**
 * LES EMPLACEMENTS RAPIDES (variante B de #3935, 2026-11-15) : les rangs (`RANGS_RAPIDES`)
 * de la barre matérialisée (`materialiserLaBarre`), résolus contre les offres de l'actif (`offresDeLActif`), et ce que le
 * joueur peut y ranger (`garnituresDe`). Lecture pure : rien ne s'écrit ici. Une case pleine sans offre reste à son rang,
 * refusée (fiche `user-arbitrage-barre-materialisee-et-sans-pages`).
 */
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { catalogueDu } from '../engine/catalogueDu';
import { parseRefKey, refKey } from '../engine/careerSlots';
import { garanti } from '../lib/garanti';
import { competencesDeDefense } from './combat/choixDeDefense';
import { offreArmee } from './actionRegistry';
import { ACTION_PORTEURS } from './porteursDAction';
import { offreDeId, offresDeLActif, type Offre } from './verbesDeLaBarre';
import {
  cleEntree,
  entreesPossedees,
  materialiserLaBarre,
  modeleDeParchemin,
  parcheminDuModele,
  RANGS_RAPIDES,
} from './dispositionConsole';
import { coutDeLAction } from './refusDuTour';
import type { IconId } from '../data/schemas/icons';
import type { SelecteurDAction } from '../data/schemas/defs/combat/actions';
import type { Combatant } from '../engine/types';
import {
  CLE_DE_COMPETENCE,
  CLE_DE_DEFENSE,
  CLE_DE_GESTE,
  CLE_DE_MANOEUVRE,
  CLE_DE_PARCHEMIN,
  CLE_DE_SORT,
  CLE_D_ATTAQUE,
  CLE_D_OBJET,
  type EntreeBarre,
} from '../engine/barreDeCombat';
import type { GesteDuNoyau } from './actionsDuNoyau';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { TrappingResolver } from '../data/schemas/trappings.types';
import { nomDuSort } from '../engine/grimoire';
import { modeleSu } from '../engine/items/connaissance';
import { GESTE_D_UNE_REGLE } from './visee';
import { objetDuNarratif } from './monde/resolveursDuNarratif';

type ActionDef = EntreeDuDataset<'actions'>;

/** Une case pleine : son entrée, le nom de ce qu'elle porte (le sort, l'objet, l'action), le sort qu'elle lance
 *  (`null` : un objet ou une action), le dessin de son action, le geste de son offre (`null` sans offre), son refus
 *  (`null` : elle se joue) et son état armé (`offreArmee`). */
export interface EmplacementRapide {
  entree: EntreeBarre;
  label: string;
  sort: string | null;
  icon: IconId;
  geste: GesteDuNoyau | null;
  refus: RaisonDuRefus | null;
  armee: boolean;
  /** Plusieurs candidats s'offrent à son action : sa pression les donne à choisir. */
  aChoisir: boolean;
  /** Ce qu'elle prend au Tour (`coutDeLAction`). */
  economie: ActionDef['coutAction'];
}

/** Le MODÈLE qu'une case désigne, par le genre de candidat que son action déclare (`ActionDef.candidates`) : le préfixe
 *  de sa clé, le nom du modèle, le sort qu'il lance, et le modèle que désigne une offre de cette action ; `possede` : le
 *  porteur le possède, l'offre qui en disparaît se dit perdue ; `icon` : son dessin, quand ce n'est pas celui de l'action ; `preciseLAction` : le nom de l'action, le modèle entre parenthèses ; `horsCombat` : les modèles que `heros` range hors combat sans les posséder. */
interface Modele {
  prefixe: string;
  libelle: (id: string, resolveTrapping: TrappingResolver, cat: Catalogue, heros: Combatant) => string | undefined;
  sort?: (id: string) => string;
  deLOffre: (o: Offre, heros: Combatant) => string | undefined;
  possede: boolean;
  icon?: (id: string, cat: Catalogue) => IconId | undefined;
  preciseLAction?: true;
  horsCombat?: (heros: Combatant, cat: Catalogue) => string[];
}

/** L'objet du porteur `heros` que l'offre `o` désigne, au catalogue, si le groupe l'y reconnaît (`modeleSu`). */
function trappingDeLOffre(o: Offre, heros: Combatant): string | undefined {
  const it = heros.items?.find((i) => i.uid === o.args.itemUid);
  return it && modeleSu(it);
}

const MANOEUVRE: Modele = { prefixe: CLE_DE_MANOEUVRE, libelle: (id, _resolveTrapping, cat) => entreeDe('maneuvers', id, cat)?.label, deLOffre: (o) => o.args.maneuverId, possede: false };
const MODELE_DE_SORT: Modele = { prefixe: CLE_DE_SORT, libelle: (id, _resolveTrapping, cat, heros) => entreeDe('spells', id, cat) && nomDuSort(heros, id, cat), sort: (id) => id, deLOffre: (o) => o.args.spellId, possede: true };

/** Le geste qu'une règle offre à tout combattant (`regles.geste`) ; celui d'un effet, qui passe avec lui, ne se range pas. */
const GESTE: Modele = {
  prefixe: CLE_DE_GESTE,
  libelle: (id, _resolveTrapping, cat) => entreeDe('regles', id, cat)?.label,
  deLOffre: (o) => (o.args.gesteOffertId?.startsWith(GESTE_D_UNE_REGLE) ? o.args.gesteOffertId.slice(GESTE_D_UNE_REGLE.length) : undefined), possede: false,
  icon: (id, cat) => entreeDe('regles', id, cat)?.icon,
};

const MODELES: Partial<Record<SelecteurDAction, Modele>> = {
  'sorts-du-heros': MODELE_DE_SORT,
  'sorts-en-action-gratuite': MODELE_DE_SORT,
  consommables: { prefixe: CLE_D_OBJET, libelle: (id, resolveTrapping) => resolveTrapping(id)?.label, deLOffre: trappingDeLOffre, possede: true, icon: (id, cat) => entreeDe('trappings', id, cat)?.icon },
  parchemins: {
    prefixe: CLE_DE_PARCHEMIN,
    libelle: (id, resolveTrapping, cat) => {
      const { trappingId, sort } = parcheminDuModele(id);
      const fiche = resolveTrapping(trappingId);
      return fiche && refLabel('trappings', { id: trappingId, spec: sort }, fiche.label, cat);
    },
    sort: (id) => parcheminDuModele(id).sort,
    deLOffre: (o, heros) => {
      const trappingId = trappingDeLOffre(o, heros);
      return trappingId && o.args.spellId && modeleDeParchemin(trappingId, o.args.spellId);
    },
    possede: true,
  },
  'competences-avantage': { prefixe: CLE_DE_COMPETENCE, libelle: (id, _resolveTrapping, cat) => entreeDe('skills', id, cat)?.label, deLOffre: (o) => o.args.skillId, possede: false },
  'competences-de-defense': {
    prefixe: CLE_DE_DEFENSE,
    libelle: (id, _resolveTrapping, cat) => {
      const ref = parseRefKey(id);
      return entreeDe('skills', ref.id, cat) && refLabel('skills', ref, undefined, cat);
    },
    deLOffre: (o) => o.args.competenceDeDefense,
    possede: false,
    preciseLAction: true,
    horsCombat: (heros, cat) => competencesDeDefense({ combatants: [] }, heros, cat).map((r) => refKey(r.id, r.spec)),
  },
  'attaques-de-trait': { prefixe: CLE_D_ATTAQUE, libelle: () => undefined, deLOffre: (o) => o.args.attackId, possede: false },
  'manoeuvres-sur-soi': MANOEUVRE,
  'manoeuvres-sur-soi-gratuites': MANOEUVRE,
  'gestes-offerts': GESTE,
  'gestes-offerts-de-mouvement': GESTE,
  'gestes-offerts-gratuits': GESTE,
};

/** Les surfaces dont l'action se range : celles de la barre de l'actif, ses outils et la fin du tour exceptés. */
const SURFACES_RANGEES: ReadonlySet<ActionDef['surface']> = new Set<ActionDef['surface']>(['action', 'situation', 'gestes', 'geste-secondaire']);

const modeleDeLAction = (def: ActionDef): Modele | undefined => def.candidates && MODELES[def.candidates];

/** Les sélecteurs dont l'action se range une fois : sa case joue son premier candidat ouvert, ou les donne à choisir (`EmplacementRapide.aChoisir`). */
const RANGES_UNE_FOIS: ReadonlySet<SelecteurDAction> = new Set<SelecteurDAction>(['armes-a-recharge', 'allies-a-encourager', 'allies-a-portee-de-voix']);

/** L'entrée qui range l'offre `o` : le modèle qu'elle désigne, ou son action quand elle s'offre une seule fois (`RANGES_UNE_FOIS` compris) ; `null`
 *  pour une offre qui se joue sur l'entité ou l'objet d'un instant (`ACTION_PORTEURS` sans `MODELES`), qui ne se range pas. */
function entreeDeLOffre(heros: Combatant, o: Offre): EntreeBarre | null {
  if (!SURFACES_RANGEES.has(o.def.surface)) return null;
  const m = modeleDeLAction(o.def);
  if (!m) return o.def.candidates && !RANGES_UNE_FOIS.has(o.def.candidates) && ACTION_PORTEURS[o.def.candidates] ? null : { actionId: o.def.id, cle: o.def.id };
  const modele = m.deLOffre(o, heros);
  return modele === undefined ? null : { actionId: o.def.id, cle: `${m.prefixe}${modele}` };
}

/** Les offres de l'actif `heros` qui se rangent (`entreeDeLOffre`), la première ouverte de chaque entrée, sinon sa première, par sa clé ; `aChoisir` : plusieurs candidats ouverts sous elle. */
function offresRangees(etat: Jeu & Partial<CatalogueDeLaPartie>, heros: Combatant): Map<string, { entree: EntreeBarre; offre: Offre; aChoisir: boolean }> {
  const battle = garanti(etat.battle, heros.id, 'combat des emplacements rapides');
  const parCle = new Map<string, { entree: EntreeBarre; offre: Offre; aChoisir: boolean }>();
  for (const offre of offresDeLActif({ active: heros, battle, scene: etat.scene, netMode: etat.net.mode, gameTime: etat.gameTime, state: etat, catalogue: catalogueDu(etat) })) {
    const entree = entreeDeLOffre(heros, offre);
    if (!entree) continue;
    const tenue = parCle.get(cleEntree(entree));
    if (!tenue || (!tenue.offre.gate.ok && offre.gate.ok)) parCle.set(cleEntree(entree), { entree, offre, aChoisir: false });
    else if (offre.gate.ok && offre.def.candidates && RANGES_UNE_FOIS.has(offre.def.candidates)) tenue.aChoisir = true;
  }
  return parCle;
}

/** La raison qui ferme l'offre `o`, `null` ouverte. */
const refusDeLOffre = (o: Offre): RaisonDuRefus | null => (o.gate.ok ? null : garanti(o.gate.reason, o.actionId, 'raison du refus de l’offre'));

/** Ce que le joueur peut ranger dans un emplacement de `heros`, une fois chacun : en combat, chaque modèle ou action que
 *  l'actif offre, ouvert ou fermé à cet instant (`refus`) ; hors combat, ce que `heros` possède (`entreesPossedees`),
 *  les actions de la barre qui s'offrent à tous et les modèles `horsCombat`, sans refus. `id` : la clé de son entrée (`cleEntree`) ; `sort` : celui qu'il lance. MyEdO/game#7779 */
export interface Garniture { id: string; entree: EntreeBarre; def: ActionDef; label: string; icon: IconId; sort: string | null; refus: RaisonDuRefus | null }
export function garnituresDe(etat: Jeu & Partial<CatalogueDeLaPartie>, heros: Combatant): Garniture[] {
  if (etat.battle) return [...offresRangees(etat, heros)].map(([id, { entree, offre }]) => ({ id, entree, def: offre.def, label: nomDeLEntree(etat, heros, offre.def, entree, offre), icon: iconeDeLEntree(offre.def, entree, catalogueDu(etat)), sort: sortDeLEntree(offre.def, entree), refus: refusDeLOffre(offre) }));
  const cat = catalogueDu(etat);
  const communes = collectionDuCatalogue('actions', cat).filter((a) => a.surface === 'action').flatMap((a): EntreeBarre[] => {
    if (!a.candidates) return [{ actionId: a.id, cle: a.id }];
    const m = modeleDeLAction(a);
    return m?.horsCombat ? m.horsCombat(heros, cat).map((modele) => ({ actionId: a.id, cle: `${m.prefixe}${modele}` })) : [];
  });
  return [...entreesPossedees(heros, objetDuNarratif(etat.campaignNarratif, cat)), ...communes].map((entree) => {
    const def = garanti(offreDeId(entree.actionId, cat), entree.actionId, 'action qui se range');
    return { id: cleEntree(entree), entree, def, label: nomDeLEntree(etat, heros, def, entree, undefined), icon: iconeDeLEntree(def, entree, cat), sort: sortDeLEntree(def, entree), refus: null };
  });
}

/** `heros` et la barre qu'il aura au combat : hors combat, matérialisée d'avance (`materialiserLaBarre`). */
export const aSaBarre = (etat: Jeu & Partial<CatalogueDeLaPartie>, heros: Combatant): Combatant =>
  (etat.battle ? heros : materialiserLaBarre(heros, objetDuNarratif(etat.campaignNarratif, catalogueDu(etat)), catalogueDu(etat)));

/** Le nom de ce que porte l'entrée `e` de l'action `def` pour `heros` : son modèle au catalogue, sinon le candidat de son offre `o`,
 *  sinon l'action. */
function nomDeLEntree(etat: Jeu & Partial<CatalogueDeLaPartie>, heros: Combatant, def: ActionDef, e: EntreeBarre, o: Offre | undefined): string {
  const cat = catalogueDu(etat);
  const m = modeleDeLAction(def);
  const modele = m?.libelle(e.cle.slice(m.prefixe.length), objetDuNarratif(etat.campaignNarratif, cat), cat, heros);
  return (modele && m?.preciseLAction ? `${def.label} (${modele})` : modele) ?? (def.candidates && RANGES_UNE_FOIS.has(def.candidates) ? undefined : o?.candidat) ?? def.label;
}

/** Le dessin de l'entrée `e` de l'action `def` : celui de son modèle, sinon le sien. */
function iconeDeLEntree(def: ActionDef, e: EntreeBarre, cat: Catalogue): IconId {
  const m = modeleDeLAction(def);
  return m?.icon?.(e.cle.slice(m.prefixe.length), cat) ?? def.icon;
}

/** Le sort que lance l'entrée `e` de l'action `def` ; `null` : un objet ou une action. */
function sortDeLEntree(def: ActionDef, e: EntreeBarre): string | null {
  const m = modeleDeLAction(def);
  return m?.sort?.(e.cle.slice(m.prefixe.length)) ?? null;
}

/** Les emplacements rapides de `heros`, actif du combat ou hors combat (`aSaBarre`), rang par rang : `null` pour une case
 *  libre ou vidée ; hors combat, sans geste, refusée quand il n'a plus ce qu'elle porte. */
export function emplacementsRapides(etat: Jeu & Partial<CatalogueDeLaPartie>, heros: Combatant): (EmplacementRapide | null)[] {
  const catalogue = catalogueDu(etat);
  const { barre } = aSaBarre(etat, heros);
  const offres = etat.battle ? offresRangees(etat, heros) : null;
  const possedees = offres ? null : new Set(entreesPossedees(heros, objetDuNarratif(etat.campaignNarratif, catalogue)).map(cleEntree));
  return RANGS_RAPIDES.map((rang): EmplacementRapide | null => {
    const e = barre?.rangs[rang];
    if (!e) return null;
    const action = offreDeId(e.actionId, catalogue);
    if (!action) return { entree: e, label: e.actionId, sort: null, icon: 'interface/interdit', geste: null, refus: { motif: 'plusEnMain' }, armee: false, aChoisir: false, economie: 'aucun' };
    const m = modeleDeLAction(action);
    const rangee = offres?.get(cleEntree(e)), o = rangee?.offre;
    const ouverte = possedees && (!m?.possede || possedees.has(cleEntree(e)));
    return {
      entree: e,
      label: nomDeLEntree(etat, heros, action, e, o),
      sort: sortDeLEntree(action, e),
      icon: iconeDeLEntree(action, e, catalogue),
      geste: o?.geste ?? null,
      refus: ouverte ? null : o ? refusDeLOffre(o) : m?.possede ? { motif: 'plusEnMain' } : { motif: 'offreAbsente', action: { id: action.id } },
      armee: o ? offreArmee(etat, o.def, o.args) : false,
      aChoisir: rangee?.aChoisir ?? false,
      economie: coutDeLAction(action, heros),
    };
  });
}
