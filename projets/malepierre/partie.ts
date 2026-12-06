/** Le point d'entrée du projet malepierre : sa partie du noyau, dont la sauvegarde (`SaveGame`) est le seul état durable,
 *  tenue comme un hôte web la tient (`PartieDeLHote`), et la levée de ses bandes (MyEdO/game#5202) ; la façade du noyau de
 *  sa page (`construire.mjs`). */
import { refaireLesZones, zonesDeLEcran, type ZonesDeLEcran } from '../../src/hote/ecran';
import { ligne, type Entite, type Jeu, type Ligne, type PanneauDeLHote } from '../../src/hote/elements';
import { fenetreADessiner } from '../../src/hote/gestes';
import { jouerLeJeu, type PartieDeLHote } from '../../src/hote/jouerLeJeu';
import { entreesDuJeu, ouvrirAuGroupe, rouvrirLaSauvegarde, type JeuOuvert } from '../../src/hote/partie';
import { PROJECTION_SANS_BORNE, projeter } from '../../src/hote/projection';
import { ecrireLaSauvegarde, lireLaSauvegarde, type JeuQuiSauvegarde } from '../../src/hote/sauvegardes';
import type { Stockage } from '../../src/lib/stockage';
import { t } from '../../src/i18n';
import { NOM_DE_VERBE } from '../../src/hote/verbes.generated';
import {
  apresLeGeste, effectifDeLaCompagnie, flowFromEffects, intentionDAffectationAuPatron, intentionDEngagement,
  intentionDeCreationDeCompagnie, pagesDeCreation, refusDEngager, refusDeLaPage, rubriquesDeLaPage, snapshotSave,
  type AdversaireDuCombat, type Catalogue, type Jeu as Partie, type CreatorDraft, type EntreeDeLEngagement, type GesteDuBrouillon, type PageDeCreation, type ResultatDeLAppel, type SaveGame,
} from '../../src/noyau';

/** Ce que le projet déclare à l'ouverture de sa partie : les héros qu'engage son groupe, une bande de 5 à 15 membres
 *  (MyEdO/game#5197, MyEdO/game#5250), aucun contenu de projet, la succession d'un patron mort, son meilleur Homme
 *  de main en Commandement, valeur d'adaptation (MyEdO/game#5276), une réserve (MyEdO/game#5474), et la richesse de
 *  départ d'une bande, 100 CO au premier membre de chaque compagnie, valeur d'adaptation (MyEdO/game#5201 § 7). Sa
 *  composition : création, carrières et PX de la 5e, combat de la 4e (MyEdO/game#5201), et les espèces du livre fan
 *  Peuples du bestiaire, celles de ses bandes (MyEdO/game#5216, MyEdO/game#5998), et leurs variantes (#6003). CRB 005 l.13 ;
 *  CRB 102 l.19 ; LDB 76 l.45 */
const JEU: JeuOuvert & JeuQuiSauvegarde = {
  id: 'malepierre',
  tailleDuGroupe: 15, formatDuContenu: null, successionDuPatron: { skill: { id: 'commandement' } }, offreLesPretires: false, tientUneReserve: true,
  richesseDeDepartDeCompagnie: { gold: 100, silver: 0, brass: 0 }, profilsDeCompagnie: {}, reglageDuTour: null, composition: { regles: { 'creation-5e': true, 'creation-peuples-du-bestiaire': true, 'facultatifs-a-la-creation': true } },
};
/** Le projet ne garde aucun héros hors de sa sauvegarde. */
const sansPersistance = (): void => {};

/** La partie au groupe `o` tenue par l'hôte, sans ligne de journal écrite. */
const tenue = (o: Pick<PartieDeLHote, 'partie' | 'jetons'>): PartieDeLHote => ({ partie: o.partie, jetons: o.jetons, lignes: 0, jour: null });

/** Une partie neuve aux dés de la graine `graine`, à la cadence et aux dés fixés des préférences (`entreesDuJeu`). */
export const ouvrir = (graine: number): PartieDeLHote => tenue(ouvrirAuGroupe(entreesDuJeu(graine, JEU.composition.regles), JEU, sansPersistance));

/** La sauvegarde de la partie `o`, datée de `date`. */
export const sauver = (o: PartieDeLHote, date: string): SaveGame => snapshotSave(o.partie.etat(), date);

/** La partie de la sauvegarde `save`, rouverte aux dés que la sauvegarde a gardés, à la cadence et aux dés fixés des
 *  préférences. */
export const recharger = (save: SaveGame): PartieDeLHote => tenue(rouvrirLaSauvegarde(save, JEU, sansPersistance));

/** L'emplacement où la page garde sa partie. */
const EMPLACEMENT = 1;

/** Garde dans `stockage` la sauvegarde de la partie `o`, datée de `date` ; `true` si sa relecture la confirme. */
export const garder = (o: PartieDeLHote, stockage: Stockage | null, date: string): boolean => ecrireLaSauvegarde(stockage, JEU, EMPLACEMENT, sauver(o, date));

/** La partie que `stockage` garde, rechargée (`recharger`), `null` sans sauvegarde lisible. */
export function reprendre(stockage: Stockage | null): PartieDeLHote | null {
  const save = lireLaSauvegarde(stockage, JEU, EMPLACEMENT);
  return save && recharger(save);
}

/** Les zones de l'écran de la partie `o` (`zonesDeLEcran`), le panneau `panneau` ouvert, sans borne, chaque bouton refusé
 *  d'abord du refus de son jeu (`refusDuJeu`) ; le projet n'a pas de roster. */
export function ecranDe(o: PartieDeLHote, panneau: PanneauDeLHote): ZonesDeLEcran {
  const etat = o.partie.etat();
  const zones = zonesDeLEcran(etat, projeter(etat, 0, o.lignes, PROJECTION_SANS_BORNE), fenetreADessiner(etat), panneau, null, []);
  return refaireLesZones(zones, (e) => (e.type === 'bouton' ? { ...e, refus: refusDuJeu(etat, e.jeu) ?? e.refus } : e));
}

/** Le nombre de membres vivants que la bande aligne pour livrer bataille. MyEdO/game#5201 § 1, § 2 */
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

/** Le refus de livrer bataille de la partie `etat`, où le chef peut tomber : une création en cours
 *  (`refusPendantLaCreation`), ou sa bande, la compagnie du groupe, qui aligne moins de `MEMBRES_POUR_LIVRER` membres
 *  vivants ; `null` si elle se livre. */
export function refusDeLivrer(etat: Partie): string | null {
  const vivants = effectifDeLaCompagnie(etat, etat.compagnieDuGroupe).filter((h) => !h.dead).length;
  return refusPendantLaCreation(etat) ?? (vivants < MEMBRES_POUR_LIVRER ? t('malepierre.refus.bataille', { n: MEMBRES_POUR_LIVRER }) : null);
}

/** L'entité `e` du titre du groupe (`groupe.titre`) à la fondation de la bande : nommée de sa phase, sa ligne `sous` à
 *  l'aide de la phase, qui compte les hommes de main que `MEMBRES_POUR_LIVRER` demande avec le chef. MyEdO/game#5742 */
export const titreDeLaFondation = (e: Entite): Entite => ({
  ...e,
  nom: t('malepierre.fonder.titre'),
  elements: e.elements.map((x) => (x.type === 'ligne' && x.id === 'sous' ? ligne('sous', t('malepierre.fonder.aide', { n: MEMBRES_POUR_LIVRER - 1 })) : x)),
});

/** L'interlude d'une semaine qui suit la bataille (MyEdO/game#5673). */
const INTERLUDE = flowFromEffects([{ type: 'interlude', weeks: 1 }]);

/** Ouvre l'interlude de la bande de `o` ; ses fenêtres le mènent jusqu'à sa clôture. */
export const ouvrirLInterlude = (o: PartieDeLHote): ResultatDeLAppel => o.partie.jouerLeFlowDeScene({ flow: INTERLUDE, label: t('malepierre.interlude') });

/** Les gestes que la page `p` du brouillon `d` offre sous le catalogue `cat` : ses boutons non refusés et non pressés,
 *  puis les options non refusées et non choisies de ses choix. */
function gestesOfferts(d: CreatorDraft, p: PageDeCreation, cat: Catalogue): GesteDuBrouillon[] {
  const rubriques = rubriquesDeLaPage(d, p, {}, cat);
  return [
    ...rubriques.flatMap((r) => (r.genre === 'geste' && !r.refus && !r.presse ? [r.geste] : [])),
    ...rubriques.flatMap((r) => (r.genre === 'choix' ? r.options.filter((o) => !o.refus && !o.choisie).map((o) => o.geste) : [])),
  ];
}

/** Le brouillon `d` mené sous le catalogue `cat` de sa partie page après page, chacune par le premier geste offert
 *  qu'elle n'a pas encore joué, jusqu'à ce qu'elle se quitte ; les pages se relisent après chacune, celle qu'un choix
 *  fait naître comprise. MyEdO/game#5218 ; #6003 */
export function brouillonMene(d: CreatorDraft, cat: Catalogue): CreatorDraft {
  let mene = d;
  for (let i = 0, p = pagesDeCreation(mene, cat)[i]; p; p = pagesDeCreation(mene, cat)[++i]) {
    const joues = new Set<string>();
    while (refusDeLaPage(mene, p, cat) !== null) {
      const geste = gestesOfferts(mene, p, cat).find((g) => !joues.has(JSON.stringify(g)));
      if (!geste) throw new Error(`page ${p} : ${refusDeLaPage(mene, p, cat)}`);
      joues.add(JSON.stringify(geste));
      mene = apresLeGeste(mene, geste, cat);
    }
  }
  return mene;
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
  return refus ? { refus } : { journal: jouerLeJeu(o, { type: NOM_DE_VERBE.engagerLeHeros, args: [heroId] }, null).journal };
}

/** Les options d'un membre levé dans la compagnie `compagnie` de `o` : à gages quand elle a déjà son chef. */
export function optionsDuMembre(o: PartieDeLHote, compagnie: string): Extract<EntreeDeLEngagement, { compagnie: string }>['options'] {
  return effectifDeLaCompagnie(o.partie.etat(), compagnie).some((h) => h.patron === undefined && !h.dead) ? { aGages: true } : {};
}

/** Lève dans la compagnie `compagnie` de `o`, celle du groupe par défaut, le héros du brouillon `brouillon` : le premier
 *  en chef, chaque suivant à gages lié à son chef (`lierAuChef`). Rend les lignes que le journal écrit. */
export function leverLeMembre(o: PartieDeLHote, brouillon: CreatorDraft, compagnie = o.partie.etat().compagnieDuGroupe): Ligne[] {
  const recrue = jouerLeJeu(o, intentionDEngagement(brouillon, { compagnie, options: optionsDuMembre(o, compagnie) }), null).journal;
  return [...recrue, ...lierAuChef(o, compagnie)];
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
 *  créé par le brouillon suivant de la partie mené (`brouillonMene`), ni à gages ni lié : la bande les engage
 *  (`candidatsOfferts`). Rend les lignes que le journal écrit. MyEdO/game#5201 § 7 */
export function leverLesCandidats(o: PartieDeLHote, n: number): Ligne[] {
  const journal: Ligne[] = [];
  const compagnie = leverUneCompagnie(o, 'malepierre.candidats', journal, { sansRichesseDeDepart: true });
  for (let i = 0; i < n; i++) {
    journal.push(...jouerLeJeu(o, intentionDEngagement(brouillonMene(o.partie.tirerUnBrouillon(), o.partie.etat().catalogue), { compagnie, options: {} }), null).journal);
  }
  return journal;
}

/** Lève `taille` membres dans la compagnie `compagnie` de `o`, celle du groupe par défaut (`leverLeMembre`), chacun
 *  créé par le brouillon suivant de la partie mené (`brouillonMene`) ; rend les lignes que le journal écrit. */
export function leverLaBande(o: PartieDeLHote, taille: number, compagnie = o.partie.etat().compagnieDuGroupe): Ligne[] {
  const journal: Ligne[] = [];
  for (let i = 0; i < taille; i++) journal.push(...leverLeMembre(o, brouillonMene(o.partie.tirerUnBrouillon(), o.partie.etat().catalogue), compagnie));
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
