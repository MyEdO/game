/**
 * LES EMPLACEMENTS RAPIDES (variante B de #3935, 2026-11-15) : les rangs `0…RANGS_RAPIDES-1` de la zone `capacites`
 * de la barre matérialisée (`materialiserLaBarre`), résolus contre les offres de l'actif (`offresDeLActif`). Lecture
 * pure : rien ne s'écrit ici. Une case pleine sans offre reste à son rang, refusée (fiche
 * `user-arbitrage-barre-materialisee-et-sans-pages`).
 */
import type { RaisonDuRefus } from '../engine/journal';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { catalogueDu } from '../engine/catalogueDu';
import { garanti } from '../lib/garanti';
import { offreArmee, offreDeId, offresDeLActif, type Offre } from './actionRegistry';
import { CLE_DE_PARCHEMIN, CLE_DE_SORT, CLE_D_OBJET, modeleDeParchemin, parcheminDuModele, RANGS_RAPIDES } from './dispositionConsole';
import type { IconId } from '../data/schemas/icons';
import type { SelecteurDAction } from '../data/schemas/defs/actions';
import type { Combatant, EntreeBarre } from '../engine/types';
import type { GesteDuNoyau } from './actionsDuNoyau';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { TrappingResolver } from '../engine/items';
import { nomDuSort } from '../engine/grimoire';
import { objetDuNarratif } from './monde/resolveursDuNarratif';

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
}

/** Le MODÈLE qu'une case désigne, par le genre de candidat que son action déclare (`ActionDef.candidates`) : le préfixe
 *  de sa clé, le nom du modèle, le sort qu'il lance, et le modèle que désigne une offre de cette action. */
interface Modele {
  prefixe: string;
  libelle: (id: string, resolveTrapping: TrappingResolver, cat: Catalogue, heros: Combatant) => string | undefined;
  sort?: (id: string) => string;
  deLOffre: (o: Offre, heros: Combatant) => string | undefined;
}

/** L'objet du porteur `heros` que l'offre `o` désigne, au catalogue. */
const trappingDeLOffre = (o: Offre, heros: Combatant): string | undefined => heros.items?.find((i) => i.uid === o.args.itemUid)?.trappingId;

const MODELES: Partial<Record<SelecteurDAction, Modele>> = {
  'sorts-du-heros': { prefixe: CLE_DE_SORT, libelle: (id, _resolveTrapping, cat, heros) => entreeDe('spells', id, cat) && nomDuSort(heros, id, cat), sort: (id) => id, deLOffre: (o) => o.args.spellId },
  consommables: { prefixe: CLE_D_OBJET, libelle: (id, resolveTrapping) => resolveTrapping(id)?.label, deLOffre: trappingDeLOffre },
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
  },
};

/** L'offre que la case désigne : celle de son action dont le modèle fait sa clé, sinon l'offre de son action. */
function offreDe(heros: Combatant, offres: readonly Offre[], e: EntreeBarre, m: Modele | undefined): Offre | undefined {
  const deLAction = offres.filter((o) => o.actionId === e.actionId);
  return m ? deLAction.find((o) => `${m.prefixe}${m.deLOffre(o, heros)}` === e.cle) : deLAction[0];
}

/** Les emplacements rapides du héros actif `heros`, rang par rang : `null` pour une case libre ou vidée. */
export function emplacementsRapides(etat: Jeu & Partial<CatalogueDeLaPartie>, heros: Combatant): (EmplacementRapide | null)[] {
  const battle = garanti(etat.battle, heros.id, 'combat des emplacements rapides');
  const catalogue = catalogueDu(etat);
  const offres = offresDeLActif({ active: heros, battle, scene: etat.scene, netMode: etat.net.mode, gameTime: etat.gameTime, state: etat, catalogue });
  const posees = heros.barre?.capacites ?? {};
  const resolveTrapping = objetDuNarratif(etat.campaignNarratif, catalogue);
  return Array.from({ length: RANGS_RAPIDES }, (_, i): EmplacementRapide | null => {
    const e = posees[i];
    if (!e) return null;
    const action = offreDeId(e.actionId, catalogue);
    if (!action) return { entree: e, label: e.actionId, sort: null, icon: 'interface/interdit', geste: null, refus: { motif: 'plusEnMain' }, armee: false };
    const modele = action.candidates ? MODELES[action.candidates] : undefined;
    const modeleDeLaCase = e.cle.slice(modele?.prefixe.length);
    const o = offreDe(heros, offres, e, modele);
    return {
      entree: e,
      label: modele?.libelle(modeleDeLaCase, resolveTrapping, catalogue, heros) ?? action.label,
      sort: modele?.sort?.(modeleDeLaCase) ?? null,
      icon: action.icon,
      geste: o?.geste ?? null,
      refus: o ? (o.gate.ok ? null : garanti(o.gate.reason, o.actionId, 'raison du refus de l’offre')) : { motif: 'plusEnMain' },
      armee: o ? offreArmee(etat, o.def, o.args) : false,
    };
  });
}
