/** Le point d'entrée du projet malepierre : sa campagne (`partie`), façade du noyau de sa page (`construire.mjs`), et deux
 *  bandes levées hors de toute carte, celles du banc de bataille (MyEdO/game#5202). */
import { NOM_DE_VERBE } from '../../src/hote/verbes.generated';
import type { Ligne } from '../../src/hote/elements';
import { jouerLeJeu, type PartieDeLHote } from '../../src/hote/jouerLeJeu';
import { lierAuChef } from '../../src/hote/joueurDeCampagne';
import type { ContenuDUnJeu } from '../../src/hote/contenu';
import { entreesDuJeu, ouvrirAuGroupe } from '../../src/hote/partie';
import { partieDeCampagne } from '../../src/hote/partieDeCampagne';
import { t } from '../../src/i18n';
import {
  effectifDeLaCompagnie,
  humanizeRefus,
  intentionDEngagement,
  intentionDeCreationDeCompagnie,
  optionsDuMembre,
  type AdversaireDuCombat,
  type Coeur,
  type CreatorDraft,
} from '../../src/noyau';
import {
  malepierre,
  OUVERTURE,
  PROFILS,
  REGLAGE_DU_TOUR,
} from './contenu';
import { COMPOSITION, type LIVRE } from './livre';

/** Ce que le projet déclare à l'ouverture de sa partie : les héros qu'engage son groupe, l'effectif de la plus grande bande
 *  (`effectifMax`, MyEdO/game#5215), sa campagne sur la carte de Mordheim, ses profils, son réglage du tour et son livre
 *  (MyEdO/game#5215), la succession d'un patron mort, son meilleur Homme
 *  de main en Commandement, valeur d'adaptation (MyEdO/game#5276), une réserve (MyEdO/game#5474), et la richesse de
 *  départ d'une bande, 50 CO au premier membre de chaque compagnie, valeur d'adaptation (MyEdO/game#7875), sous sa
 *  composition (`COMPOSITION`). */
export const JEU: ContenuDUnJeu<typeof LIVRE> = {
  id: 'malepierre',
  tailleDuGroupe: 20, formatDuContenu: null, successionDuPatron: { skill: { id: 'commandement' } }, offreLesPretires: false,
  richesseDeDepartDeCompagnie: { gold: 50, silver: 0, brass: 0 }, profilsDeCompagnie: PROFILS, reglageDuTour: REGLAGE_DU_TOUR,
  composition: COMPOSITION,
  campagnes: [malepierre], scenarios: [],
};

/** La richesse de départ dont une bande du banc de bataille paie l'avance de quinze membres. */
export const RICHESSE_DU_BANC = { gold: 1000, silver: 0, brass: 0 };

/** Une partie neuve hors de toute carte, aux dés de la graine `graine`, sous le cœur de règles `coeur` (absent : celui du
 *  jeu), chaque compagnie y recevant `richesse` (absente : celle du jeu), à la cadence et aux dés fixés des préférences
 *  (`entreesDuJeu`). */
export const ouvrir = (graine: number, coeur?: Coeur, richesse = JEU.richesseDeDepartDeCompagnie): PartieDeLHote =>
  ({ ...ouvrirAuGroupe(entreesDuJeu(graine, JEU.composition.regles, coeur), { ...JEU, richesseDeDepartDeCompagnie: richesse }, () => {}), lignes: 0, jour: null });

/** Ce que chaque membre fait d'office de sa semaine, dans l'ordre : guérir l'esprit qui souffre, monter de niveau, s'entraîner au
 *  combat. Valeurs d'adaptation MyEdO/game#7875 ; ADE II 04 l.219 ; CRB 048 l.43-45, l.74-76 ; LDB 23 l.205 */
const SEMAINE = ['convalescence', 'avancement-de-carriere-5e', 'entrainement-au-combat-5e', 'entrainement-au-combat'];

/** La campagne du projet sous le contenu `jeu`, sa carte et ses compagnies de départ, que sa page joue et observe. */
export const campagneDe = (jeu: typeof JEU) => partieDeCampagne(malepierre, jeu, { ouverture: OUVERTURE, semaine: SEMAINE });
export const partie = campagneDe(JEU);

/** Le brouillon `d` levé dans la partie de `o` jusqu'à sa présentation, chaque tirage par la porte des jets
 *  (`Partie.leverLeBrouillon`). #6118 */
export function brouillonLeve(o: PartieDeLHote, d: CreatorDraft): CreatorDraft {
  const leve = o.partie.leverLeBrouillon(d, 'presentation');
  if ('refus' in leve) throw new Error(humanizeRefus(leve.refus, o.partie.etat().catalogue));
  return leve;
}

/** Lève dans la compagnie `compagnie` de `o`, celle du groupe par défaut, le héros du brouillon `brouillon` : le premier
 *  en chef, chaque suivant à gages, son dé du monde joué (`jouerLesDes`), lié à son chef (`lierAuChef`). Rend les lignes
 *  que le journal écrit. */
export function leverLeMembre(o: PartieDeLHote, brouillon: CreatorDraft, compagnie = o.partie.etat().compagnieDuGroupe): Ligne[] {
  const recrue = jouerLeJeu(o, intentionDEngagement(brouillon, { compagnie, options: optionsDuMembre(o.partie.etat(), compagnie) }), null).journal;
  return [...recrue, ...jouerLesDes(o), ...lierAuChef(o, compagnie, null).flatMap((x) => x.journal)];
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

/** Lève une bande adverse de `taille` membres dans une compagnie neuve de `o` (`leverLaBande`), loin du groupe : la
 *  bande telle qu'une rencontre la nomme. */
export function leverLaBandeAdverse(o: PartieDeLHote, taille: number): AdversaireDuCombat {
  const connues = new Set(o.partie.etat().compagnies.map((c) => c.id));
  jouerLeJeu(o, intentionDeCreationDeCompagnie(t('malepierre.bandeAdverse')), null);
  const compagnie = o.partie.etat().compagnies.find((c) => !connues.has(c.id))!.id;
  leverLaBande(o, taille, compagnie);
  return { compagnie, membres: effectifDeLaCompagnie(o.partie.etat(), compagnie).map((h) => h.id) };
}
