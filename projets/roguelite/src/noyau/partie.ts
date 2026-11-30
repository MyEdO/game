/**
 * La partie du noyau ouverte par l'hôte en cadence automatique, la pompe de ses jetons programmés, et la fenêtre qui
 * tient la main : son drive, à défaut sa validation, à défaut le choix que le roguelite tranche.
 */
import { redigerLEntree } from '../../../../src/hote/journal';
import { areneDuCombat, jouerLeCombat, RENCONTRE_DE_L_ARENE, type IssueDuCombat } from '../../../../src/hote/combat';
import type { LotAuSol } from '../../../../src/hote/rencontre';
import { ouvrirLeLancement, type PartieOuverte as PartieDuLancement } from '../../../../src/hote/partie';
import {
  cleDuGeste,
  effacerLesSurcharges,
  fenetreDuJeu,
  fermeturesDeLaFenetre,
  type Intention,
  type RegleOptionnelleId,
  type RuleValue,
  surchargerUneSaisie,
  surchargesHorsPartie,
  VERBE_DE_CHOIX,
  VERBE_DE_VALIDATION,
  type Combatant,
  type FenetreDuJeu,
  type FlowDeScene,
  type GesteDuJeu,
} from '../../../../src/noyau';

export type PartieOuverte = PartieDuLancement['partie'];
export type Resultat = PartieDuLancement['lancement'];
type Lancement = Parameters<typeof ouvrirLeLancement>[2];

/** Les lignes qu'un résultat écrit au journal, celles du journal et le texte des évènements. */
export const lignesDuJournal = (r: Resultat): string[] =>
  r.journal.flatMap((l) => { const t = redigerLEntree(l.de === 'journal' ? l.entree : l.evenement.entree); return t ? [t] : []; });

/** Une partie ouverte par `ouvrirEnAuto`. `envoyer` joue une intention et en file les jetons ; `pomper` reprend les
 *  jetons en file et joue la fenêtre qui tient la main jusqu'à ce qu'il n'y ait plus rien à jouer. */
export interface PartieEnAuto {
  partie: PartieOuverte;
  envoyer: (type: string, args: readonly unknown[]) => void;
  pomper: () => void;
  /** Joue le premier geste de la fenêtre qui tient la main que `choisi` retient (`fenetreDuJeu`), s'il y en a un. */
  jouerDansLaFenetre: (choisi: (g: GesteDuJeu) => boolean) => void;
}

/** Les règles optionnelles du noyau que le roguelite pose hors partie à son démarrage (`poserLesReglesDuRoguelite`), sous
 *  lesquelles il calcule hors partie et chacune de ses parties s'ouvre (`ouvrirLaPartieAuto`) : création, combat, hameau et épreuve. MyEdO/game#4947.
 *  `creation-5e` : CRB 005, `src/noyau/creation/procedure.ts` ; `magie-vdm-incantation` : VDM 02 l.5-7,
 *  `src/engine/magic.ts` ; `armure-regles-rapides` : LDB 63 l.95-103, MyEdO/game#4966 ; `voyage-privation-de-sommeil`
 *  écartée : un jour sans nuit de repos, une salle ou un jour au hameau, n'est pas une nuit blanche, MyEdO/game#5121 ;
 *  `interlude-avancement-par-endeavour` écartée : le roguelite n'a pas d'intermède, ses héros montent au retour.
 *  CRB 048 l.45, l.72. MyEdO/game#5277. */
export const REGLES_DU_ROGUELITE: Readonly<Record<string, RuleValue>> = {
  'creation-5e': true, 'magie-vdm-incantation': true, 'armure-regles-rapides': true, 'voyage-privation-de-sommeil': false,
  'interlude-avancement-par-endeavour': false,
};

/** Pose hors partie `REGLES_DU_ROGUELITE`, aux `ecarts` près (une mesure qui compare le jeu avec et sans une règle), à la
 *  place des règles posées avant (`surchargerUneSaisie`) : le démarrage du roguelite, avant toute recrue. */
export function poserLesReglesDuRoguelite(ecarts: Readonly<Record<string, RuleValue>> = {}): void {
  effacerLesSurcharges();
  for (const [id, valeur] of Object.entries({ ...REGLES_DU_ROGUELITE, ...ecarts })) surchargerUneSaisie(id as RegleOptionnelleId, valeur);
}

/** Le nombre de héros qu'engage chaque partie du roguelite, posé à son ouverture (`ouvrirLaPartieAuto`). MyEdO/game#4947 */
export const TAILLE_DU_GROUPE = 4;

/** Le choix sans défaut que le roguelite tranche : il laisse venir la mutation d'un « Je te renie ! » ouvert
 *  (`pendingRenounce`), faute de gérer la Résilience (MyEdO/game#4947) ; aucun autre. LDB 17 l.67 */
const choixDuRoguelite = (f: Pick<FenetreDuJeu, 'cle'>): Intention | null =>
  f.cle === 'renier' ? ({ type: VERBE_DE_CHOIX, args: ['renier', 'renier', false] } as unknown as Intention) : null;

/** Plafond de tours de `pomper` : une partie qui rend toujours la main s'arrête plutôt que de boucler. */
const PLAFOND_DE_POMPE = 200;

/** Ouvre la partie du noyau en cadence automatique à la graine `graine` sur ce que `lancement` construit
 *  (`ouvrirLeLancement`, `src/hote/partie.ts`), groupe de `TAILLE_DU_GROUPE` et sans contenu de projet, sous les règles
 *  posées hors partie (`surchargesHorsPartie`), que l'hôte compose dans son catalogue. */
function ouvrirLaPartieAuto(graine: number, lancement: Lancement): PartieDuLancement {
  return ouvrirLeLancement({ graine, regles: surchargesHorsPartie(), cadence: 'auto', desFixes: false }, { tailleDuGroupe: TAILLE_DU_GROUPE, formatDuContenu: null, successionDuPatron: null }, lancement, () => {});
}

/** Les lots que les héros ont laissés au sol pendant la rencontre (`LotAuSol` : on lâche ce qu'on tient en tombant
 *  Inconscient, l'arme de jet lancée) : le groupe vainqueur les reprend avant que la partie jetable ne se ferme, chaque
 *  pièce dans la main où elle était avant la rencontre (`avant`). MyEdO/game#5251 */
function ramasser(avant: readonly Combatant[], apres: Combatant[], auSol: readonly LotAuSol[]): Combatant[] {
  return apres.map((c) => {
    const a = avant.find((x) => x.id === c.id);
    const perdues = auSol.filter((l) => l.porteur === c.id).flatMap((l) => l.objets);
    if (!a || !perdues.length) return c;
    const revient = (uid?: string | null) => !!uid && perdues.some((i) => i.uid === uid);
    const loadouts = (c.loadouts ?? []).map((l) => {
      const la = (a.loadouts ?? []).find((x) => x.id === l.id);
      return la ? { ...l, main: l.main ?? (revient(la.main) ? la.main : l.main), secondaire: l.secondaire ?? (revient(la.secondaire) ? la.secondaire : l.secondaire) } : l;
    });
    return { ...c, items: [...(c.items ?? []), ...perdues], loadouts };
  });
}

/** Joue le combat du `groupe` contre les créatures `ennemis` (ids du Bestiaire) à la graine `graine`, par la capacité
 *  commune de combat (`areneDuCombat`, `jouerLeCombat`) dans la partie ouverte (`ouvrirLaPartieAuto`), au `lieu` : sous
 *  sa lumière (id d'un `lightLevels`, sans laquelle le premier jour de l'arène tomberait de nuit), sur son terrain (id
 *  d'un terrain ; sans lui, celui de l'arène). La `victoire` octroie ce qu'elle porte au groupe vainqueur, qui reprend ce
 *  qu'il a laissé au sol (`ramasser`). */
export function combattreEnAuto(groupe: readonly Combatant[], ennemis: readonly string[], graine: number, lieu: { lumiere: string; terrain?: string } = { lumiere: 'jour' }, victoire?: FlowDeScene): IssueDuCombat {
  const scene = areneDuCombat({ effectif: groupe.length, adversaires: ennemis.map((id) => ({ creature: { id } })), lumiere: lieu.lumiere, terrain: lieu.terrain, victoire });
  const o = ouvrirLaPartieAuto(graine, () => ({ party: groupe.map((h) => structuredClone(h)), scene, projet: null, combatDirect: RENCONTRE_DE_L_ARENE }));
  try {
    const issue = jouerLeCombat(o, [o.lancement], choixDuRoguelite);
    return issue.issue === 'victoire' ? { ...issue, groupe: ramasser(groupe, issue.groupe, issue.auSol) } : issue;
  } finally {
    o.partie.fermer();
  }
}

/** Ouvre la partie (`ouvrirLaPartieAuto`) et en file les jetons de son lancement ; chaque résultat reçu passe d'abord à
 *  `ecouter`. */
export function ouvrirEnAuto(graine: number, lancement: Lancement, ecouter: (r: Resultat) => void = () => {}): PartieEnAuto {
  const { partie, jetons, lancement: premier } = ouvrirLaPartieAuto(graine, lancement);
  const file: number[] = [];
  const recevoir = (r: Resultat) => { ecouter(r); file.push(...jetons.programmes(r).map((p) => p.id)); };
  const vider = () => { while (file.length) recevoir(jetons.reprendre(file.shift()!)); };
  const envoyer = (type: string, args: readonly unknown[]) => recevoir(partie.envoyer({ type, args } as unknown as Intention));
  const pomper = () => {
    for (let n = 0; n < PLAFOND_DE_POMPE; n++) {
      vider();
      if (!jouerLaFenetre(partie, recevoir)) return;
    }
  };
  const jouerDansLaFenetre = (choisi: (g: GesteDuJeu) => boolean) => {
    const g = fenetreDuJeu(partie.etat() as never)?.gestes.find(choisi);
    if (g) recevoir(partie.envoyer(intentionDuGeste(g)));
  };
  recevoir(premier);
  return { partie, envoyer, pomper, jouerDansLaFenetre };
}

/** L'intention qui joue le geste `g` d'une fenêtre : son verbe, sur le flux ou la fenêtre qu'il vise. */
const intentionDuGeste = (g: GesteDuJeu): Intention => ({ type: g.verbe, args: g.flux ? [g.flux] : g.fenetre ? [g.fenetre] : [] }) as unknown as Intention;

/** Joue la fenêtre qui tient la main : son drive, à défaut sa validation, si rien ne la ferme
 *  (`fermeturesDeLaFenetre`), à défaut le choix que le roguelite tranche (`choixDuRoguelite`). Faux s'il n'y a rien à
 *  jouer (aucune fenêtre, ou une fenêtre qui attend un autre choix sans défaut). */
function jouerLaFenetre(partie: PartieOuverte, recevoir: (r: Resultat) => void): boolean {
  const s = partie.etat() as never;
  const f = fenetreDuJeu(s);
  if (!f) return false;
  const suite = f.drive?.length ? f.drive : f.gestes.filter((g) => g.verbe === VERBE_DE_VALIDATION && !fermeturesDeLaFenetre(s, f).get(cleDuGeste(g)));
  if (suite.length) {
    for (const g of suite) recevoir(partie.envoyer(intentionDuGeste(g)));
    return true;
  }
  const choix = choixDuRoguelite(f);
  if (choix) recevoir(partie.envoyer(choix));
  return !!choix;
}
