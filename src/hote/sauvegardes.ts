/**
 * LES EMPLACEMENTS DE SAUVEGARDE d'un hôte (#3041), sur le `Stockage` qu'il fournit : écrire, lire, retirer, sous
 * les clés du jeu qui les écrit (`JeuQuiSauvegarde`).
 * La forme de la save, sa validation, son export et son import, et ses décisions sont au noyau
 * (`noyau/persistance/save.ts`).
 *
 * FORMAT (#2404, MyEdO/game#7875) : la page, avant sa première lecture, fait passer au format courant les saves d'une version
 * précédente (`mettreAuFormatCourant`). Une save que la lecture REFUSE quitte son emplacement pour une clé À CÔTÉ de lui, d'où un
 * code capable de la relire la reprend ; son retrait CUMULE son TÉMOIN dans le même `Stockage` (`hote/temoin.ts`), que
 * `prendreLesRetraitsDeSauvegardes` consomme. Un stockage absent (`null`) ou qui lève : aucune save, l'écriture rend `false`.
 *
 * LA CAMPAGNE LIVRÉE (MyEdO/game#8124) : une save dont la campagne (`campaignDoc`) est celle que le jeu livre n'en garde que
 * l'`id`, et la lecture la reprend du jeu ; une autre l'emporte entière, comme le fichier que le joueur exporte.
 */
import {
  CAUSES_DE_REFUS_DE_SAVE,
  effectifDeLaCompagnie,
  exporterLaSauvegarde,
  FORMAT_SAVE,
  formatImperial,
  lireSave,
  refusDeSauvegarde,
  sauvegardeAuFormatCourant,
  type Jeu as Partie,
  type ObsoleteCause,
  type RefusDeSauvegarde,
  type SaveGame,
  hashSeed,
} from '../noyau/index';
import { t, type MsgKey } from '../i18n';
import type { Livre } from '../data/schemas/catalogue/composition';
import type { JeuOuvert } from './partie';
import { composerLeJeu } from './catalogue';
import { ecartDuPaquet, poseLue } from './memoireDesGestes';
import { ecrireLeTexte, lireLeTexte, retirerLaCle, type Stockage } from '../lib/stockage';
import { ligne, type Ligne } from './elements';
import { prendreLeTemoin, temoigner, type FormeDeTemoin } from './temoin';

/** La sauvegarde `save`, sous une graine de tirage tirée de la sienne : le même état, d'autres dés. PUR. MyEdO/game#8041 */
export const aDesDesNeufs = (save: SaveGame): SaveGame => ({ ...save, tirage: hashSeed(`rejeu/${save.tirage}`) });

export type SaveSlot = 1 | 2 | 3;
export const SAVE_SLOTS: readonly SaveSlot[] = [1, 2, 3];
/** Emplacement AUTO (écrit par l'auto-save aux checkpoints ; chargeable, jamais écrit à la main). */
export const AUTO_SLOT = 'auto' as const;
/** L'emplacement de la dernière halte : la partie telle qu'elle y arrivait, que l'emplacement AUTO reprend une fois le groupe
 *  péri. MyEdO/game#7827 */
export const HALTE_SLOT = 'halte' as const;
export type AnySlot = SaveSlot | typeof AUTO_SLOT | typeof HALTE_SLOT;

/** Le jeu qui écrit et lit ses sauvegardes, que pose l'hôte de son projet : son `id`, que portent ses clés de stockage,
 *  le format du contenu de son projet (`lireSave`) et les campagnes qu'il livre. Un jeu ne lit ni ne retire jamais les sauvegardes d'un autre.
 *  MyEdO/game#5306 */
export interface JeuQuiSauvegarde extends Pick<JeuOuvert, 'formatDuContenu' | 'campagnes'> {
  readonly id: string;
}

/** Le jeu qui relit ses sauvegardes, et sa composition, sous laquelle il les lit (`composerLeJeu`, MyEdO/game#5081). */
export type JeuQuiRelitSesSauvegardes = JeuQuiSauvegarde & Pick<JeuOuvert<Livre>, 'composition'>;

/** La clé de stockage de l'emplacement `slot` du jeu `jeu` (#898). */
export const cleDEmplacement = (jeu: JeuQuiSauvegarde, slot: AnySlot): string => `wfrp4.save.${jeu.id}.${slot}`;
/** La clé où attend la save que la lecture de l'emplacement `slot` a refusée, précédée du format qui l'a jugée. */
const cleACote = (jeu: JeuQuiSauvegarde, slot: AnySlot): string => `${cleDEmplacement(jeu, slot)}.a-cote`;
const cleDuTemoin = (jeu: JeuQuiSauvegarde): string => `wfrp4.save.${jeu.id}.temoins`;

/** Une sauvegarde retirée de son emplacement : son emplacement et la cause du retrait. */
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

type PaquetDeSave = SaveGame['data']['campaignDoc'];
/** La campagne que le jeu `jeu` livre sous l'`id` de `campaignDoc` ; `undefined` : aucune. */
const campagneLivree = (jeu: JeuQuiSauvegarde, campaignDoc: { projet?: { id: string } | null } | null) =>
  jeu.campagnes?.find((c) => c.id === campaignDoc?.projet?.id);

/** Le texte de la save `save` au stockage du jeu `jeu` : de la campagne qu'il livre, l'`id` seul. */
function texteDeLaSauvegarde(jeu: JeuQuiSauvegarde, save: SaveGame): string {
  const { campaignDoc } = save.data, livree = campagneLivree(jeu, campaignDoc);
  return JSON.stringify(livree && campaignDoc && !ecartDuPaquet(livree, campaignDoc) ? { ...save, data: { ...save.data, campaignDoc: { projet: campaignDoc.projet } } } : save);
}

/** Le texte `brut` d'un emplacement du jeu `jeu`, sa campagne reprise du jeu quand il n'en garde que l'`id`, telle qu'une partie neuve la
 *  porte (`livree`) ; vide quand le jeu ne la livre plus. */
function texteEntier(jeu: JeuQuiSauvegarde, brut: string): { texte: string; livree?: PaquetDeSave } {
  let lu: { data?: { campaignDoc?: { projet?: { id: string } | null; scenes?: unknown } | null } } | null;
  try { lu = JSON.parse(brut) as typeof lu; } catch { return { texte: brut }; }
  const campaignDoc = lu?.data?.campaignDoc;
  if (!campaignDoc?.projet || campaignDoc.scenes) return { texte: brut };
  const campagne = campagneLivree(jeu, campaignDoc);
  if (!campagne) return { texte: '' };
  const livree = poseLue(campagne).campaignDoc as PaquetDeSave;
  return { texte: JSON.stringify({ ...lu, data: { ...lu?.data, campaignDoc: livree } }), livree };
}

/** Écrit `save` à l'emplacement `slot` du jeu `jeu` dans `stockage` ; `true` si la relecture la confirme (quota plein →
 *  `false`). */
export function ecrireLaSauvegarde(stockage: Stockage | null, jeu: JeuQuiSauvegarde, slot: AnySlot, save: SaveGame): boolean {
  return ecrireLeTexte(stockage, cleDEmplacement(jeu, slot), texteDeLaSauvegarde(jeu, save));
}

/** Met `texte`, la save de l'emplacement `slot` du jeu `jeu`, à côté de lui, sous le `format` qui l'a jugée, vide quand sa forme
 *  ne l'a pas été ; son retrait, de cause `cause`, est témoigné. */
function mettreACote(stockage: Stockage | null, jeu: JeuQuiSauvegarde, slot: AnySlot, texte: string, format: string, cause: ObsoleteCause): void {
  retirerLaSauvegarde(stockage, jeu, slot);
  ecrireLeTexte(stockage, cleACote(jeu, slot), `${format}\n${texte}`);
  temoigner(stockage, cleDuTemoin(jeu), RETRAITS_DE_SAVES, [{ slot, cause }]);
}

/** La save de l'emplacement `slot` du jeu `jeu` dans `stockage`, au `FORMAT_SAVE` et au format du contenu du jeu, lue
 *  sous sa composition, ou `null`. Tout contenu d'une AUTRE forme ou illisible est mis À CÔTÉ, et son retrait témoigné. */
export function lireLaSauvegarde(stockage: Stockage | null, jeu: JeuQuiRelitSesSauvegardes, slot: AnySlot): SaveGame | null {
  const brut = lireLeTexte(stockage, cleDEmplacement(jeu, slot));
  if (brut == null) return null;
  const catalogue = composerLeJeu(jeu.composition);
  const { texte, livree } = texteEntier(jeu, brut);
  const lu = lireSave(texte, jeu.formatDuContenu, catalogue);
  if (typeof lu !== 'string') return livree ? { ...lu, data: { ...lu.data, campaignDoc: livree } } : lu;
  mettreACote(stockage, jeu, slot, brut, '', lu);
  return null;
}

const EMPLACEMENTS: readonly AnySlot[] = [AUTO_SLOT, HALTE_SLOT, ...SAVE_SLOTS];
/** Le format sous lequel le jeu `jeu` lit : celui de la save, et celui du contenu de son projet. */
const formatDe = (jeu: JeuQuiSauvegarde): string => `${FORMAT_SAVE}/${jeu.formatDuContenu ?? ''}`;

/** Le texte `brut` est-il une save au format sous lequel le jeu `jeu` lit ? */
function auFormatCourant(jeu: JeuQuiSauvegarde, brut: string): boolean {
  if (jeu.formatDuContenu === null) return brut.startsWith(`{"version":"${FORMAT_SAVE}"`);
  try {
    const { version, data } = JSON.parse(brut) as Partial<SaveGame>;
    return version === FORMAT_SAVE && (data?.contenuDuProjet?.format ?? jeu.formatDuContenu) === jeu.formatDuContenu;
  } catch { return false; }
}

/** Les saves du jeu `jeu` dans `stockage` qu'une autre version a écrites : celles de leurs emplacements, et celles mises à côté
 *  que le format courant n'a pas jugées. */
const dUneAutreVersion = (stockage: Stockage | null, jeu: JeuQuiSauvegarde): { slot: AnySlot; aCote: boolean; texte: string }[] => EMPLACEMENTS.flatMap((slot) => {
  const brut = lireLeTexte(stockage, cleDEmplacement(jeu, slot)), aCote = lireLeTexte(stockage, cleACote(jeu, slot));
  const fin = aCote?.indexOf('\n') ?? 0;
  return [
    ...(brut !== null && !auFormatCourant(jeu, brut) ? [{ slot, aCote: false, texte: brut }] : []),
    ...(aCote !== null && aCote.slice(0, fin) !== formatDe(jeu) ? [{ slot, aCote: true, texte: aCote.slice(fin + 1) }] : []),
  ];
});

/** Fait passer au format courant les saves du jeu `jeu` qu'une autre version a écrites dans `stockage`, avant toute lecture ;
 *  `null` quand il n'y en a pas. Une save à côté reprend son emplacement, sinon le premier que le joueur a libre ; une save dont
 *  la valeur ne va pas avec le jeu du jour attend à côté la version suivante. MyEdO/game#7875 */
export function mettreAuFormatCourant(stockage: Stockage | null, jeu: JeuQuiSauvegarde): Promise<void> | null {
  const aRelire = dUneAutreVersion(stockage, jeu);
  if (!aRelire.length) return null;
  const libre = (slot: AnySlot) => lireLeTexte(stockage, cleDEmplacement(jeu, slot)) === null;
  return aRelire.reduce(async (avant, { slot, aCote, texte }) => {
    await avant;
    const relue = await sauvegardeAuFormatCourant(texteEntier(jeu, texte).texte, jeu.formatDuContenu);
    if (relue === null) {
      if (aCote) ecrireLeTexte(stockage, cleACote(jeu, slot), `${formatDe(jeu)}\n${texte}`);
      else mettreACote(stockage, jeu, slot, texte, formatDe(jeu), 'autreFormat');
      return;
    }
    const place = aCote ? [slot, ...SAVE_SLOTS].find(libre) : slot;
    if (place !== undefined && ecrireLaSauvegarde(stockage, jeu, place, JSON.parse(relue) as SaveGame) && aCote) retirerLaCle(stockage, cleACote(jeu, slot));
  }, Promise.resolve());
}

/** La partie `save` reçue d'un autre joueur du jeu `jeu`, à la forme et sous la composition du jeu ; `null` : illisible. */
export function relireLaPartie(save: SaveGame, jeu: JeuQuiRelitSesSauvegardes): SaveGame | null {
  const lue = lireSave(JSON.stringify(save), jeu.formatDuContenu, composerLeJeu(jeu.composition));
  return typeof lue === 'string' ? null : lue;
}

/** Le fichier de la sauvegarde `save` que le joueur emporte : son nom, daté du moment où elle fut écrite, et son texte. */
export const fichierDeLaSauvegarde = (save: SaveGame): { nom: string; texte: string } => ({ nom: `sauvegarde-${save.savedAt.slice(0, 16).replace(/\D/g, '-')}.json`, texte: exporterLaSauvegarde(save) });

/** La sauvegarde du jeu `jeu` que porte le texte `texte` d'un fichier du joueur, mise au format courant quand une autre version
 *  l'a écrite, sinon pourquoi elle ne se reprend pas. */
export async function sauvegardeDuFichier(texte: string, jeu: JeuQuiRelitSesSauvegardes): Promise<SaveGame | { refus: string }> {
  const lire = (brut: string) => lireSave(brut, jeu.formatDuContenu, composerLeJeu(jeu.composition));
  let lue = lire(texte);
  if (lue === 'autreFormat' || lue === 'autreContenu') {
    const relue = await sauvegardeAuFormatCourant(texte, jeu.formatDuContenu);
    if (relue !== null) lue = lire(relue);
  }
  if (typeof lue !== 'string') return lue;
  return { refus: t(lue === 'illisible' ? 'saveload.error.import' : lue === 'sceneInvalide' ? 'saveload.error.import.sceneInvalide' : 'saveload.error.import.autreFormat') };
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

/** L'hôte peut-il écrire la partie `etat` maintenant ? Sa sauvegarde automatique se tait tant que le noyau refuse
 *  (`refusDeSauvegarde`) et reprend au geste suivant. */
export const sauvegardable = (etat: Partie): boolean => refusDeSauvegarde(etat) === null;

/** Pourquoi la partie `etat` ne s'écrit pas maintenant, en mots ; `null` quand elle s'écrit. */
export const refusDeGarder = (etat: Partie): string | null => {
  const refus = refusDeSauvegarde(etat);
  return refus && t(MESSAGE_DU_REFUS[refus]);
};

/** Une ligne d'alerte par sauvegarde du jeu `jeu` retirée de `stockage` depuis la dernière prise. */
export const avisDesRetraits = (stockage: Stockage | null, jeu: JeuQuiSauvegarde): Ligne[] =>
  prendreLesRetraitsDeSauvegardes(stockage, jeu).map((r) => ligne(`retrait/${r.slot}`, t(MESSAGE_DU_RETRAIT[r.cause], { emplacement: nomDEmplacement(r.slot) }), 'alerte'));

/** Une sauvegarde telle que le menu d'une partie en scène la montre : où elle fut écrite et le document de ce lieu, le meneur
 *  à la case `ou`, la semaine du monde (`null` au jour le jour) et sa date, combien de membres le groupe avait, et quand elle
 *  fut écrite, `automatique` ou par le joueur. MyEdO/game#7875 */
export interface SauvegardeEnScene {
  slot: AnySlot; lieu: string; scene: SaveGame['data']['scene']; ou: { x: number; y: number }; semaine: number | null; date: string; membres: number;
  quand: string; automatique: boolean;
}

const MINUTE_MS = 60_000, JOUR_MS = 24 * 60 * MINUTE_MS;

/** L'instant `le` tel qu'un joueur le dit à l'instant `maintenant` : à l'instant, il y a n minutes, aujourd'hui, hier, avant-hier,
 *  le jour de la semaine passée, sinon le jour du mois. */
export function momentReel(le: Date, maintenant: Date): string {
  const minutes = Math.floor((maintenant.getTime() - le.getTime()) / MINUTE_MS);
  if (minutes < 1) return t('saveload.moment.instant');
  if (minutes < 60) return t(minutes === 1 ? 'saveload.moment.uneMinute' : 'saveload.moment.minutes', { n: minutes });
  const minuit = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const jours = Math.round((minuit(maintenant) - minuit(le)) / JOUR_MS);
  const nom = le.toLocaleDateString('fr-FR', jours < 7 ? { weekday: 'long' } : { day: 'numeric', month: 'long' });
  const jour = jours === 0 ? t('saveload.moment.aujourdhui') : jours === 1 ? t('saveload.moment.hier') : jours === 2 ? t('saveload.moment.avantHier') : nom[0].toUpperCase() + nom.slice(1);
  return t('saveload.moment.jour', { jour, h: le.getHours(), min: String(le.getMinutes()).padStart(2, '0') });
}

/** Les sauvegardes du jeu `jeu` dans `stockage`, celles que le jeu écrit seul d'abord, puis la plus récente en tête ; leur semaine
 *  se tait `auJourLeJour`. */
export function sauvegardesEnScene(stockage: Stockage | null, jeu: JeuQuiRelitSesSauvegardes, { maintenant, auJourLeJour }: { maintenant: Date; auJourLeJour: boolean }): SauvegardeEnScene[] {
  const catalogue = composerLeJeu(jeu.composition);
  return EMPLACEMENTS
    .flatMap((slot) => { const save = lireLaSauvegarde(stockage, jeu, slot); return save ? [{ slot, save, automatique: slot === AUTO_SLOT || slot === HALTE_SLOT }] : []; })
    .sort((a, b) => Number(b.automatique) - Number(a.automatique) || b.save.savedAt.localeCompare(a.save.savedAt))
    .map(({ slot, save: { data, sceneLabel, savedAt, gameTime }, automatique }) => ({
      slot, automatique, lieu: sceneLabel, scene: data.scene, ou: data.partyPos, date: formatImperial(gameTime, catalogue),
      semaine: auJourLeJour ? null : data.tourDeCampagne?.numero ?? null,
      membres: effectifDeLaCompagnie(data, data.compagnieDuGroupe).filter((h) => !h.dead).length, quand: momentReel(new Date(savedAt), maintenant),
    }));
}

/** Où écrire une sauvegarde de plus du jeu `jeu` parmi celles que `gardees` montre : le premier emplacement libre du joueur, sinon
 *  la plus ancienne de ses sauvegardes, qu'elle `remplace`. */
export function ouGarder(gardees: readonly SauvegardeEnScene[]): { slot: SaveSlot; remplace: SauvegardeEnScene | null } {
  const libre = SAVE_SLOTS.find((slot) => !gardees.some((g) => g.slot === slot));
  if (libre !== undefined) return { slot: libre, remplace: null };
  const remplace = gardees[gardees.length - 1];
  return { slot: remplace.slot as SaveSlot, remplace };
}
