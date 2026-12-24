/** Le point d'entrée du projet malepierre : sa partie du noyau, dont la sauvegarde (`SaveGame`) est le seul état durable,
 *  tenue comme un hôte web la tient (`PartieDeLHote`), et la levée de ses bandes (MyEdO/game#5202) ; la façade du noyau de
 *  sa page (`construire.mjs`). */
import type { Jeu, Ligne } from '../../src/hote/elements';
import { jouerLeJeu, type PartieDeLHote } from '../../src/hote/jouerLeJeu';
import { entreesDuJeu, ouvrirAuGroupe, rouvrirLaSauvegarde, type JeuOuvert } from '../../src/hote/partie';
import { AUTO_SLOT, ecrireLaSauvegarde, lireLaSauvegarde, type AnySlot, type JeuQuiSauvegarde } from '../../src/hote/sauvegardes';
import type { Stockage } from '../../src/lib/stockage';
import { t } from '../../src/i18n';
import { NOM_DE_VERBE } from '../../src/hote/verbes.generated';
import {
  effectifDeLaCompagnie, emptyNarratif, flowFromEffects, intentionDAffectationAuPatron, intentionDEngagement,
  intentionDeCreationDeCompagnie, isOutOfAction, refusDEngager, snapshotSave,
  type AdversaireDuCombat, type Coeur, type Combatant, type JeuDuNoyau, type Jeu as Partie, type CreatorDraft, type EntreeDeLEngagement, type ResultatDeLAppel, type SaveGame,
  humanizeRefus,
} from '../../src/noyau';
import { sceneDuPaquet } from './contenu';

/** Ce que le projet déclare à l'ouverture de sa partie : les héros qu'engage son groupe, une bande de 5 à 15 membres
 *  (MyEdO/game#5197, MyEdO/game#5250), aucun contenu de projet, la succession d'un patron mort, son meilleur Homme
 *  de main en Commandement, valeur d'adaptation (MyEdO/game#5276), une réserve (MyEdO/game#5474), et la richesse de
 *  départ d'une bande, 100 CO au premier membre de chaque compagnie, valeur d'adaptation (MyEdO/game#5201 § 7). Sa
 *  composition : le cœur de règles de la 5e, que le joueur change à la nouvelle partie (MyEdO/game#7000), et les espèces du livre fan
 *  Peuples du bestiaire, celles de ses bandes (MyEdO/game#5216, MyEdO/game#5998), et leurs variantes (#6003). CRB 005 l.13 ;
 *  CRB 102 l.19 ; LDB 76 l.45 */
export const JEU: JeuOuvert & JeuQuiSauvegarde = {
  id: 'malepierre',
  tailleDuGroupe: 15, formatDuContenu: null, successionDuPatron: { skill: { id: 'commandement' } }, offreLesPretires: false, tientUneReserve: true,
  richesseDeDepartDeCompagnie: { gold: 100, silver: 0, brass: 0 }, profilsDeCompagnie: {}, reglageDuTour: null, composition: { coeur: '5e', regles: { 'creation-peuples-du-bestiaire': true, 'facultatifs-a-la-creation': true } },
};
/** Le projet ne garde aucun héros hors de sa sauvegarde. */
const sansPersistance = (): void => {};

/** La partie au groupe `o` tenue par l'hôte, sans ligne de journal écrite. */
const tenue = (o: Pick<PartieDeLHote, 'partie' | 'jetons'>): PartieDeLHote => ({ partie: o.partie, jetons: o.jetons, lignes: 0, jour: null });

/** Une partie neuve sur les scènes du paquet, dont l'état se garde d'une visite à l'autre, aux dés de la graine
 *  `graine`, sous le cœur de règles `coeur` (absent : celui du jeu), à la cadence et aux dés fixés des préférences
 *  (`entreesDuJeu`). */
export const ouvrir = (graine: number, coeur?: Coeur): PartieDeLHote => tenue(ouvrirAuGroupe(entreesDuJeu(graine, JEU.composition.regles, coeur), JEU, sansPersistance, 0, {
  campaignDoc: { scenes: [sceneDuPaquet('bourg'), sceneDuPaquet('ruines')], startSceneId: 'bourg', narratif: emptyNarratif(), projet: null },
}));

/** La sauvegarde de la partie `o`, datée de `date`. */
export const sauver = (o: PartieDeLHote, date: string): SaveGame => snapshotSave(o.partie.etat(), date);

/** La partie de la sauvegarde `save`, rouverte aux dés que la sauvegarde a gardés, à la cadence et aux dés fixés des
 *  préférences. */
export const recharger = (save: SaveGame): PartieDeLHote => tenue(rouvrirLaSauvegarde(save, JEU, sansPersistance));

/** Garde dans `stockage` la sauvegarde de la partie `o`, datée de `date` ; `true` si sa relecture la confirme. */
export const garder = (o: PartieDeLHote, stockage: Stockage | null, date: string, slot: AnySlot = AUTO_SLOT): boolean => ecrireLaSauvegarde(stockage, JEU, slot, sauver(o, date));

/** La partie que `stockage` garde, rechargée (`recharger`), `null` sans sauvegarde lisible. */
export function reprendre(stockage: Stockage | null, slot?: AnySlot): PartieDeLHote | null {
  // Avant l'ouverture du menu, la page écrivait sa partie au premier emplacement.
  const save = slot === undefined
    ? lireLaSauvegarde(stockage, JEU, AUTO_SLOT) ?? lireLaSauvegarde(stockage, JEU, 1)
    : lireLaSauvegarde(stockage, JEU, slot);
  return save && recharger(save);
}

/** Le nombre de membres en état de se battre (`peutSeBattre`) que la bande aligne pour livrer bataille. MyEdO/game#5201 § 1, § 2 */
export const MEMBRES_POUR_LIVRER = 5;

/** Le refus d'un geste qui changerait l'effectif de la bande pendant la création d'un membre de la partie `etat`, dont
 *  l'entrée, en chef ou à gages, se fixe à l'ouverture (`optionsDuMembre`) ; `null` sans création en cours. #6048 */
const refusPendantLaCreation = (etat: Partie): string | null => (etat.creation ? t('malepierre.refus.creationEnCours') : null);

/** Les verbes des boutons de l'écran qui changent l'effectif de la bande : renvoyer un membre, engager un candidat. #6048 */
const VERBES_DE_L_EFFECTIF: ReadonlySet<string> = new Set([NOM_DE_VERBE.renvoyerLeHeros, NOM_DE_VERBE.changerDeCompagnie]);

/** Le refus du jeu `jeu` dans la partie `etat` : celui d'un verbe qui change l'effectif de la bande
 *  (`VERBES_DE_L_EFFECTIF`) pendant une création (`refusPendantLaCreation`) ; `null` sinon. #6048 */
export const refusDuJeu = (etat: Partie, jeu: Jeu): string | null =>
  ('type' in jeu && VERBES_DE_L_EFFECTIF.has(jeu.type) ? refusPendantLaCreation(etat) : null);

/** Le membre `h` de la partie `etat` en état de se battre : ni hors de combat (`isOutOfAction`) ni à 0 Blessure. #5742 */
export const peutSeBattre = (etat: JeuDuNoyau, h: Combatant): boolean => !isOutOfAction(h, etat.catalogue) && h.wounds.current > 0;

/** Le refus de livrer bataille de la partie `etat`, où le chef peut tomber : une création en cours
 *  (`refusPendantLaCreation`), ou sa bande, la compagnie du groupe, qui aligne moins de `MEMBRES_POUR_LIVRER` membres
 *  en état de se battre (`peutSeBattre`) ; `null` si elle se livre. #5742 */
export function refusDeLivrer(etat: JeuDuNoyau): string | null {
  const valides = effectifDeLaCompagnie(etat, etat.compagnieDuGroupe).filter((h) => peutSeBattre(etat, h)).length;
  return refusPendantLaCreation(etat) ?? (valides < MEMBRES_POUR_LIVRER ? t('malepierre.refus.bataille', { n: MEMBRES_POUR_LIVRER }) : null);
}

/** L'interlude d'une semaine qui suit la bataille (MyEdO/game#5673). */
const INTERLUDE = flowFromEffects([{ type: 'interlude', weeks: 1 }]);

/** Ouvre l'interlude de la bande de `o` ; ses fenêtres le mènent jusqu'à sa clôture. */
export const ouvrirLInterlude = (o: PartieDeLHote): ResultatDeLAppel => o.partie.jouerLeFlowDeScene({ flow: INTERLUDE, label: t('malepierre.interlude') });

/** Le brouillon `d` levé dans la partie de `o` jusqu'à sa présentation, chaque tirage par la porte des jets
 *  (`Partie.leverLeBrouillon`). #6118 */
export function brouillonLeve(o: PartieDeLHote, d: CreatorDraft): CreatorDraft {
  const leve = o.partie.leverLeBrouillon(d, 'presentation');
  if ('refus' in leve) throw new Error(humanizeRefus(leve.refus, o.partie.etat().catalogue));
  return leve;
}

/** Lie au chef de la compagnie `compagnie` de `o`, celle du groupe par défaut, son premier membre vivant sans patron,
 *  chacun de ses autres membres vivants sans patron (`affecterAuPatron`). Rend les lignes que le journal écrit.
 *  MyEdO/game#5201 § 1 */
export function lierAuChef(o: PartieDeLHote, compagnie = o.partie.etat().compagnieDuGroupe): Ligne[] {
  const [chef, ...suivants] = effectifDeLaCompagnie(o.partie.etat(), compagnie).filter((h) => h.patron === undefined && !h.dead);
  return chef ? suivants.flatMap((h) => jouerLeJeu(o, intentionDAffectationAuPatron(h.id, chef.id), null).journal) : [];
}

/** Fait entrer à la bande, au groupe (`engagerLeHeros`), le réserviste `heroId` de la compagnie du groupe de `o` : rend
 *  les lignes que le journal écrit ; au groupe plein (`tailleDuGroupe`), il reste en réserve et rend le refus
 *  (`refusDEngager`). MyEdO/game#5201 § 1 */
export function entrerALaBande(o: PartieDeLHote, heroId: string): { journal: Ligne[] } | { refus: string } {
  const refus = refusDEngager(o.partie.etat(), heroId);
  return refus ? { refus: humanizeRefus(refus, o.partie.etat().catalogue) } : { journal: jouerLeJeu(o, { type: NOM_DE_VERBE.engagerLeHeros, args: [heroId] }, null).journal };
}

/** Les options d'un membre levé dans la compagnie `compagnie` de `o` : à gages quand elle a déjà son chef. */
export function optionsDuMembre(o: PartieDeLHote, compagnie: string): Extract<EntreeDeLEngagement, { compagnie: string }>['options'] {
  return effectifDeLaCompagnie(o.partie.etat(), compagnie).some((h) => h.patron === undefined && !h.dead) ? { aGages: true } : {};
}

/** Lève dans la compagnie `compagnie` de `o`, celle du groupe par défaut, le héros du brouillon `brouillon` : le premier
 *  en chef, chaque suivant à gages, son dé du monde joué (`jouerLesDes`), lié à son chef (`lierAuChef`). Rend les lignes
 *  que le journal écrit. */
export function leverLeMembre(o: PartieDeLHote, brouillon: CreatorDraft, compagnie = o.partie.etat().compagnieDuGroupe): Ligne[] {
  const recrue = jouerLeJeu(o, intentionDEngagement(brouillon, { compagnie, options: optionsDuMembre(o, compagnie) }), null).journal;
  return [...recrue, ...jouerLesDes(o), ...lierAuChef(o, compagnie)];
}

/** Joue les dés de la séquence ouverte de `o`, comme les tirages d'un brouillon levé (`brouillonLeve`) ; rend les lignes que
 *  le journal écrit. */
function jouerLesDes(o: PartieDeLHote): Ligne[] {
  const journal: Ligne[] = [];
  for (let p = o.partie.etat().pendingCascade; p; p = o.partie.etat().pendingCascade) {
    const etape = p.participants[p.cursor];
    if (!etape.de?.result) journal.push(...jouerLeJeu(o, { type: NOM_DE_VERBE.jetLancer, args: ['cascadeTirage', etape.id] }, null).journal);
    journal.push(...jouerLeJeu(o, { type: NOM_DE_VERBE.jetValider, args: ['cascade'] }, null).journal);
  }
  return journal;
}

/** Lève une compagnie neuve de `o`, nommée par la clé `cle`, aux options `options`, son journal versé à `journal` ;
 *  rend son id. */
function leverUneCompagnie(
  o: PartieDeLHote, cle: 'malepierre.candidats' | 'malepierre.bandeAdverse', journal: Ligne[], options?: Parameters<typeof intentionDeCreationDeCompagnie>[1],
): AdversaireDuCombat['compagnie'] {
  const connues = new Set(o.partie.etat().compagnies.map((c) => c.id));
  journal.push(...jouerLeJeu(o, intentionDeCreationDeCompagnie(t(cle), options), null).journal);
  return o.partie.etat().compagnies.find((c) => !connues.has(c.id))!.id;
}

/** Lève `n` candidats hommes de main dans une compagnie neuve de `o`, sans richesse de départ, au lieu du groupe, chacun
 *  créé par le brouillon suivant de la partie levé (`brouillonLeve`), ni à gages ni lié : la bande les engage
 *  (`candidatsOfferts`). Rend les lignes que le journal écrit. MyEdO/game#5201 § 7 */
export function leverLesCandidats(o: PartieDeLHote, n: number): Ligne[] {
  const journal: Ligne[] = [];
  const compagnie = leverUneCompagnie(o, 'malepierre.candidats', journal, { sansRichesseDeDepart: true });
  for (let i = 0; i < n; i++) {
    journal.push(...jouerLeJeu(o, intentionDEngagement(brouillonLeve(o, o.partie.tirerUnBrouillon()), { compagnie, options: {} }), null).journal);
  }
  return journal;
}

/** Lève des membres jusqu'à en compter `taille` de plus dans la compagnie `compagnie` de `o`, celle du groupe par défaut
 *  (`leverLeMembre`), un engagement refusé arrêtant la levée, chacun créé par le brouillon suivant de la partie levé
 *  (`brouillonLeve`) ; rend les lignes que le journal écrit. */
export function leverLaBande(o: PartieDeLHote, taille: number, compagnie = o.partie.etat().compagnieDuGroupe): Ligne[] {
  const journal: Ligne[] = [];
  const effectif = () => effectifDeLaCompagnie(o.partie.etat(), compagnie).length;
  for (const voulu = effectif() + taille; effectif() < voulu;) {
    const lignes = leverLeMembre(o, brouillonLeve(o, o.partie.tirerUnBrouillon()), compagnie);
    if (!lignes.length) break;
    journal.push(...lignes);
  }
  return journal;
}

/** Lève une bande adverse de `taille` membres dans une compagnie neuve de `o` (`leverLaBande`) : la bande telle qu'une
 *  rencontre la nomme, et les lignes que le journal écrit. */
export function leverLaBandeAdverse(o: PartieDeLHote, taille: number): { adversaire: AdversaireDuCombat; journal: Ligne[] } {
  const journal: Ligne[] = [];
  const compagnie = leverUneCompagnie(o, 'malepierre.bandeAdverse', journal);
  journal.push(...leverLaBande(o, taille, compagnie));
  return { adversaire: { compagnie, membres: effectifDeLaCompagnie(o.partie.etat(), compagnie).map((h) => h.id) }, journal };
}

/** Renvoie de la partie `o` les membres de la bande `adversaire` (`renvoyerLesHeros`) : la bande quitte le monde. */
export const renvoyerLaBandeAdverse = (o: PartieDeLHote, adversaire: AdversaireDuCombat): ResultatDeLAppel =>
  o.partie.renvoyerLesHeros(adversaire.membres, 'compagnie');
