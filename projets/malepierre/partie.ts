/** Le point d'entrée du projet malepierre : sa campagne (`partie`), façade du noyau de sa page (`construire.mjs`), et deux
 *  bandes levées hors de toute carte, celles du banc de bataille (MyEdO/game#5202). */
import type { Ligne } from '../../src/hote/elements';
import { jouerLeJeu, type PartieDeLHote } from '../../src/hote/jouerLeJeu';
import { lierAuChef, optionsDuMembre } from '../../src/hote/joueurDeCampagne';
import type { ContenuDUnJeu } from '../../src/hote/contenu';
import { entreesDuJeu, ouvrirAuGroupe } from '../../src/hote/partie';
import { partieDeCampagne } from '../../src/hote/partieDeCampagne';
import { t } from '../../src/i18n';
import {
  effectifDeLaCompagnie, humanizeRefus, intentionDEngagement, intentionDeCreationDeCompagnie,
  type AdversaireDuCombat, type Coeur, type CreatorDraft,
} from '../../src/noyau';
import { malepierre, OUVERTURE, PROFILS, REGLAGE_DU_TOUR } from './contenu';
import { COMPOSITION, type LIVRE } from './livre';

/** Ce que le projet déclare à l'ouverture de sa partie : les héros qu'engage son groupe, l'effectif de la plus grande bande
 *  (`effectifMax`, MyEdO/game#5215), sa campagne sur la carte de Mordheim, ses profils, son réglage du tour et son livre
 *  (MyEdO/game#5215), la succession d'un patron mort, son meilleur Homme
 *  de main en Commandement, valeur d'adaptation (MyEdO/game#5276), une réserve (MyEdO/game#5474), et la richesse de
 *  départ d'une bande, 100 CO au premier membre de chaque compagnie, valeur d'adaptation (MyEdO/game#5201 § 7), sous sa
 *  composition (`COMPOSITION`). */
export const JEU: ContenuDUnJeu<typeof LIVRE> = {
  id: 'malepierre',
  tailleDuGroupe: 20, formatDuContenu: null, successionDuPatron: { skill: { id: 'commandement' } }, offreLesPretires: false, tientUneReserve: true,
  richesseDeDepartDeCompagnie: { gold: 100, silver: 0, brass: 0 }, profilsDeCompagnie: PROFILS, reglageDuTour: REGLAGE_DU_TOUR,
  composition: COMPOSITION,
  campagnes: [malepierre], scenarios: [], dossiers: [],
};

/** Une partie neuve hors de toute carte, aux dés de la graine `graine`, sous le cœur de règles `coeur` (absent : celui du
 *  jeu), à la cadence et aux dés fixés des préférences (`entreesDuJeu`). */
export const ouvrir = (graine: number, coeur?: Coeur): PartieDeLHote => ({ ...ouvrirAuGroupe(entreesDuJeu(graine, JEU.composition.regles, coeur), JEU, () => {}), lignes: 0, jour: null });

/** La campagne du projet, sa carte et ses compagnies de départ, que sa page joue et observe. */
export const partie = partieDeCampagne(malepierre, JEU, OUVERTURE);

/** Le brouillon `d` levé dans la partie de `o` jusqu'à sa présentation, chaque tirage par la porte des jets
 *  (`Partie.leverLeBrouillon`). #6118 */
export function brouillonLeve(o: PartieDeLHote, d: CreatorDraft): CreatorDraft {
  const leve = o.partie.leverLeBrouillon(d, 'presentation');
  if ('refus' in leve) throw new Error(humanizeRefus(leve.refus, o.partie.etat().catalogue));
  return leve;
}

/** Lève dans la compagnie `compagnie` de `o`, celle du groupe par défaut, le héros du brouillon `brouillon` : le premier
 *  en chef, chaque suivant à gages lié à son chef (`lierAuChef`). Rend les lignes que le journal écrit. */
export function leverLeMembre(o: PartieDeLHote, brouillon: CreatorDraft, compagnie = o.partie.etat().compagnieDuGroupe): Ligne[] {
  const recrue = jouerLeJeu(o, intentionDEngagement(brouillon, { compagnie, options: optionsDuMembre(o, compagnie) }), null).journal;
  return [...recrue, ...lierAuChef(o, compagnie, null).flatMap((c) => c.journal)];
}

/** Lève `taille` membres dans la compagnie `compagnie` de `o`, celle du groupe par défaut (`leverLeMembre`), chacun
 *  créé par le brouillon suivant de la partie levé (`brouillonLeve`) ; rend les lignes que le journal écrit. */
export function leverLaBande(o: PartieDeLHote, taille: number, compagnie = o.partie.etat().compagnieDuGroupe): Ligne[] {
  const journal: Ligne[] = [];
  for (let i = 0; i < taille; i++) journal.push(...leverLeMembre(o, brouillonLeve(o, o.partie.tirerUnBrouillon()), compagnie));
  return journal;
}

/** Lève une bande adverse de `taille` membres dans une compagnie neuve de `o` (`leverLaBande`) : la bande telle qu'une
 *  rencontre la nomme, et les lignes que le journal écrit. */
export function leverLaBandeAdverse(o: PartieDeLHote, taille: number): { adversaire: AdversaireDuCombat; journal: Ligne[] } {
  const connues = new Set(o.partie.etat().compagnies.map((c) => c.id));
  const journal = jouerLeJeu(o, intentionDeCreationDeCompagnie(t('malepierre.bandeAdverse')), null).journal;
  const compagnie = o.partie.etat().compagnies.find((c) => !connues.has(c.id))!.id;
  journal.push(...leverLaBande(o, taille, compagnie));
  return { adversaire: { compagnie, membres: effectifDeLaCompagnie(o.partie.etat(), compagnie).map((h) => h.id) }, journal };
}
