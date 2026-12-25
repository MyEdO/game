/**
 * LES EMPLACEMENTS DE SAUVEGARDE d'un hôte (#3041), sur le `Stockage` qu'il fournit : écrire, lire, retirer, sous
 * les clés du jeu qui les écrit (`JeuQuiSauvegarde`).
 * La forme de la save, sa validation, son export et son import, et ses décisions sont au noyau
 * (`noyau/persistance/save.ts`).
 *
 * FORMAT (#2404, `.claude/memory/user-arbitrage-saves-reset-pas-migration.md`) : une save d'un autre format, ou
 * illisible, est REJETÉE et RETIRÉE du stockage à la lecture ; son retrait CUMULE son TÉMOIN dans le même `Stockage`
 * (`hote/temoin.ts`), que `prendreLesRetraitsDeSauvegardes` consomme. Un stockage absent (`null`) ou qui lève : aucune save,
 * l'écriture rend `false`.
 *
 * LES ZONES (#3009, `zonesDesSauvegardes`) : chaque emplacement en entité, avec le bouton qui le charge
 * (`{ charger }`) et celui qui y écrit la partie ouverte (`{ sauvegarder }`), que le noyau refuse (`refusDeSauvegarde`).
 */
import {
  CAUSES_DE_REFUS_DE_SAVE,
  formatImperial,
  heureImperiale,
  lireSave,
  refusDeSauvegarde,
  toDate,
  type Jeu as Partie,
  type ObsoleteCause,
  type RefusDeSauvegarde,
  type SaveGame,
} from '../noyau/index';
import { t, type MsgKey } from '../i18n';
import type { Livre } from '../data/schemas/catalogue/composition';
import type { JeuOuvert } from './partie';
import { composerLeJeu } from './catalogue';
import { ecrireLeTexte, lireLeTexte, retirerLaCle, type Stockage } from '../lib/stockage';
import { instantDeJeu, ligne, type Bouton, type Entite, type Ligne, type ZoneDuKit } from './elements';
import { prendreLeTemoin, temoigner, type FormeDeTemoin } from './temoin';

export type SaveSlot = 1 | 2 | 3;
export const SAVE_SLOTS: readonly SaveSlot[] = [1, 2, 3];
/** Emplacement AUTO (écrit par l'auto-save aux checkpoints ; chargeable, jamais écrit à la main). */
export const AUTO_SLOT = 'auto' as const;
/** L'emplacement de la dernière halte : la partie telle qu'elle y arrivait, que l'emplacement AUTO reprend une fois le groupe
 *  péri. MyEdO/game#7827 */
export const HALTE_SLOT = 'halte' as const;
export type AnySlot = SaveSlot | typeof AUTO_SLOT | typeof HALTE_SLOT;

/** Le jeu qui écrit et lit ses sauvegardes, que pose l'hôte de son projet : son `id`, que portent ses clés de stockage,
 *  et le format du contenu de son projet (`lireSave`). Un jeu ne lit ni ne retire jamais les sauvegardes d'un autre.
 *  MyEdO/game#5306 */
export interface JeuQuiSauvegarde extends Pick<JeuOuvert, 'formatDuContenu'> {
  readonly id: string;
}

/** Le jeu qui relit ses sauvegardes, et sa composition, sous laquelle il les lit (`composerLeJeu`, MyEdO/game#5081). */
export type JeuQuiRelitSesSauvegardes = JeuQuiSauvegarde & Pick<JeuOuvert<Livre>, 'composition'>;

/** La clé de stockage de l'emplacement `slot` du jeu `jeu` (#898). */
export const cleDEmplacement = (jeu: JeuQuiSauvegarde, slot: AnySlot): string => `wfrp4.save.${jeu.id}.${slot}`;
const cleDuTemoin = (jeu: JeuQuiSauvegarde): string => `wfrp4.save.${jeu.id}.temoins`;

/** Une sauvegarde retirée du stockage : son emplacement et la cause du retrait. */
export type RetraitDeSave = { slot: AnySlot; cause: ObsoleteCause };

const estEmplacement = (v: unknown): v is AnySlot => v === AUTO_SLOT || v === HALTE_SLOT || SAVE_SLOTS.includes(v as SaveSlot);
const estCause = (v: unknown): v is ObsoleteCause => (CAUSES_DE_REFUS_DE_SAVE as readonly unknown[]).includes(v);

/** Le témoin des saves retirées, dans l'ordre des lectures : un emplacement n'y figure qu'une fois. */
const RETRAITS_DE_SAVES: FormeDeTemoin<RetraitDeSave[]> = {
  lire: (v) => {
    if (!Array.isArray(v)) return null;
    return v.flatMap((r: unknown) => {
      const { slot, cause } = (r ?? {}) as Partial<Record<keyof RetraitDeSave, unknown>>;
      return estEmplacement(slot) && estCause(cause) ? [{ slot, cause }] : [];
    });
  },
  cumuler: (avant, nouveau) => [...(avant ?? []), ...nouveau.filter((n) => !avant?.some((r) => r.slot === n.slot))],
};

/** Les saves du jeu `jeu` retirées par les lectures de `stockage` depuis la dernière prise, RETIRÉES du témoin : `[]`
 *  sans retrait. */
export function prendreLesRetraitsDeSauvegardes(stockage: Stockage | null, jeu: JeuQuiSauvegarde): readonly RetraitDeSave[] {
  return prendreLeTemoin(stockage, cleDuTemoin(jeu), RETRAITS_DE_SAVES) ?? [];
}

/** Écrit `save` à l'emplacement `slot` du jeu `jeu` dans `stockage` ; `true` si la relecture la confirme (quota plein →
 *  `false`). */
export function ecrireLaSauvegarde(stockage: Stockage | null, jeu: JeuQuiSauvegarde, slot: AnySlot, save: SaveGame): boolean {
  return ecrireLeTexte(stockage, cleDEmplacement(jeu, slot), JSON.stringify(save));
}

/** La save de l'emplacement `slot` du jeu `jeu` dans `stockage`, au `FORMAT_SAVE` et au format du contenu du jeu, lue
 *  sous sa composition, ou `null`. Tout contenu d'une AUTRE forme ou illisible est RETIRÉ, et son retrait témoigné. */
export function lireLaSauvegarde(stockage: Stockage | null, jeu: JeuQuiRelitSesSauvegardes, slot: AnySlot): SaveGame | null {
  const brut = lireLeTexte(stockage, cleDEmplacement(jeu, slot));
  if (brut == null) return null;
  const catalogue = composerLeJeu(jeu.composition);
  const lu = lireSave(brut, jeu.formatDuContenu, catalogue);
  if (typeof lu !== 'string') return lu;
  retirerLaSauvegarde(stockage, jeu, slot);
  temoigner(stockage, cleDuTemoin(jeu), RETRAITS_DE_SAVES, [{ slot, cause: lu }]);
  return null;
}

/** La partie `save` reçue d'un autre joueur du jeu `jeu`, à la forme et sous la composition du jeu ; `null` : illisible. */
export function relireLaPartie(save: SaveGame, jeu: JeuQuiRelitSesSauvegardes): SaveGame | null {
  const lue = lireSave(JSON.stringify(save), jeu.formatDuContenu, composerLeJeu(jeu.composition));
  return typeof lue === 'string' ? null : lue;
}

/** Ce qu'une partie neuve du jeu `jeu` annonce avant son premier geste : la sauvegarde automatique de `stockage` qu'il
 *  remplacera (`texte`) et le geste qui l'accepte (`remplacer`), `null` sans elle. */
export const avisDeRemplacement = (stockage: Stockage | null, jeu: JeuQuiRelitSesSauvegardes) => (lireLaSauvegarde(stockage, jeu, AUTO_SLOT)
  ? { texte: t('saveload.slot.auto.remplacee'), remplacer: t('saveload.slot.auto.remplacer') } : null);

/** Vide l'emplacement `slot` du jeu `jeu` dans `stockage`. */
export function retirerLaSauvegarde(stockage: Stockage | null, jeu: JeuQuiSauvegarde, slot: AnySlot): void {
  retirerLaCle(stockage, cleDEmplacement(jeu, slot));
}

/** Le nom, dans un message, d'un emplacement de sauvegarde. */
export const nomDEmplacement = (slot: AnySlot): string => (slot === AUTO_SLOT ? t('saveload.slot.auto.nom') : slot === HALTE_SLOT ? t('saveload.slot.halte.nom') : t('saveload.slot.label', { n: slot }));

/** Le message d'une sauvegarde refusée, par raison. */
export const MESSAGE_DU_REFUS = { combat: 'store.saveInBattle', aneanti: 'store.saveAneanti', invite: 'store.saveInvite' } as const satisfies Record<RefusDeSauvegarde, MsgKey>;

/** Le message d'une sauvegarde retirée à la lecture, par cause : l'autre format et le contenu illisible ne se disent
 *  pas d'un même mot. */
export const MESSAGE_DU_RETRAIT = {
  autreFormat: 'saveload.error.autreFormat',
  autreContenu: 'saveload.error.autreContenu',
  illisible: 'saveload.error.unreadable',
  sceneInvalide: 'saveload.error.sceneInvalide',
} as const satisfies Record<ObsoleteCause, MsgKey>;

/**
 * @contrat Vue
 * Les zones des sauvegardes, que la méthode `sauvegardes` rend avec ou sans partie ouverte.
 */
export interface ZonesDesSauvegardes {
  /**
   * chaque emplacement en entité, l'automatique d'abord : son nom, puis la scène, la date de jeu et l'heure réelle de
   * sa sauvegarde, ou « vide » ; en `page`, la sauvegarde qu'il porte : une entité nommée de sa scène, sa date (`date`)
   * et son heure (`heure`) de jeu, le moment réel où elle fut écrite (`le`) ; « Charger » s'il porte une sauvegarde, dont le `jeu` `{ charger }` porte
   * l'emplacement que la méthode `charger` reçoit, au focus sur la sauvegarde la plus récente ; « Sauvegarder » sur un emplacement manuel quand une partie est
   * ouverte, dont le `jeu` `{ sauvegarder }` porte l'emplacement que la méthode `sauvegarder` reçoit, refusé avec la
   * raison du noyau (`refusDeSauvegarde` : en combat, groupe anéanti, siège invité).
   */
  'sauvegardes.emplacements': Entite[];
  /** une ligne par sauvegarde retirée du stockage à cette lecture (autre format, contenu du jeu d'un autre format, illisible, scène invalide), dite une fois. */
  'sauvegardes.avis': Ligne[];
  /** « Fermer », dont le `jeu` `{ sauvegardes: false }` ferme le panneau que `{ sauvegardes: true }` ouvre. */
  'sauvegardes.gestes': Bouton[];
}

/** Le bouton `id` de libellé `libelle`, qui joue `jeu`. */
const bouton = (id: string, libelle: string, jeu: Bouton['jeu'], refus: string | null = null): Bouton => ({ type: 'bouton', id, libelle, jeu, presse: false, focus: false, detail: null, touche: null, refus });

/** L'hôte peut-il écrire la partie `etat` maintenant ? Sa sauvegarde automatique se tait tant que le noyau refuse
 *  (`refusDeSauvegarde`) et reprend au geste suivant. */
export const sauvegardable = (etat: Partie): boolean => refusDeSauvegarde(etat) === null;

/** Une ligne d'alerte par sauvegarde du jeu `jeu` retirée de `stockage` depuis la dernière prise. */
export const avisDesRetraits = (stockage: Stockage | null, jeu: JeuQuiSauvegarde): Ligne[] =>
  prendreLesRetraitsDeSauvegardes(stockage, jeu).map((r) => ligne(`retrait/${r.slot}`, t(MESSAGE_DU_RETRAIT[r.cause], { emplacement: nomDEmplacement(r.slot) }), 'alerte'));

/** Les zones des sauvegardes du jeu `jeu` dans `stockage` ; `etat` : la partie ouverte, `null` sans partie. */
export function zonesDesSauvegardes(stockage: Stockage | null, jeu: JeuQuiRelitSesSauvegardes, etat: Partie | null): ZonesDesSauvegardes {
  const catalogue = composerLeJeu(jeu.composition);
  const refus = etat ? refusDeSauvegarde(etat) : null;
  const lues = [AUTO_SLOT, ...SAVE_SLOTS].map((slot) => ({ slot, save: lireLaSauvegarde(stockage, jeu, slot) }));
  const recente = lues.reduce<string | null>((max, { save }) => (save && (max === null || save.savedAt > max) ? save.savedAt : max), null);
  const emplacements = lues.map(({ slot, save }): Entite => {
    const le = save && new Date(save.savedAt).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
    const fiche = save && le ? [save.sceneLabel, formatImperial(save.gameTime, catalogue), le].join(t('ecran.separateur')) : t('saveload.slot.empty');
    const instant = save && le ? instantDeJeu(`sauvegarde/${slot}`, save.sceneLabel, save.gameTime, catalogue) : null;
    return {
      type: 'entite', id: `emplacement/${slot}`, ton: 'neutre', nom: nomDEmplacement(slot),
      elements: [
        ligne('fiche', fiche),
        ...(save ? [{ ...bouton(`charger/${slot}`, t('saveload.btn.load'), { charger: slot }), focus: save.savedAt === recente }] : []),
        ...(etat && slot !== AUTO_SLOT ? [bouton(`sauvegarder/${slot}`, t('saveload.btn.save'), { sauvegarder: slot }, refus && t(MESSAGE_DU_REFUS[refus]))] : []),
      ],
      ...(instant && le ? { page: { ...instant, elements: [...instant.elements, ligne('le', t('saveload.slot.le', { quand: le }))] } } : {}),
    };
  });
  return {
    'sauvegardes.emplacements': emplacements,
    'sauvegardes.avis': avisDesRetraits(stockage, jeu),
    'sauvegardes.gestes': [bouton('fermer', t('saveload.btn.close'), { sauvegardes: false })],
  };
}

/** La zone de la pause, que le menu de la partie lit hors des zones de la partie (`zonesDeLaPartie`, sans stockage). */
export interface ZonesDeLaPause {
  /** ce que le menu de la partie dit hors de ses gestes : son sur-titre (`sur`) puis, quand l'emplacement automatique
   *  porte une sauvegarde, l'heure de jeu de celle-ci (`auto`). */
  'partie.pause': ZoneDuKit<Ligne[]>;
}

/** La zone de la pause du jeu `jeu` sur `stockage` ; `jeu` vaut `null` là où aucune sauvegarde ne se lit (un combat). */
export function zonesDeLaPause(stockage: Stockage | null, jeu: JeuQuiRelitSesSauvegardes | null): ZonesDeLaPause {
  const auto = jeu && lireLaSauvegarde(stockage, jeu, AUTO_SLOT);
  return {
    'partie.pause': [
      ligne('sur', t('ecran.partie.pause')),
      ...(jeu && auto ? [ligne('auto', t('ecran.partie.derniereAuto', { heure: heureImperiale(toDate(auto.gameTime, composerLeJeu(jeu.composition))) }))] : []),
    ],
  };
}
