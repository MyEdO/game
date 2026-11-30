/**
 * Les actes hors combat, joués par le noyau dans une partie d'exploration : achats aux PX, niveau de carrière, objet
 * équipé ou utilisé, prière, nuit de repos, jour qui passe, repas du village.
 */
import {
  arena, gestesDExploration, gestesDeLObjet, gesteDeLaPanoplie, gesteDIncantation, gesteDuRepos, gesteDeLaisserPasserLeTemps, MINUTES_PER_DAY,
  fenetreDuJeu, fermeturesDeLaFenetre, cleDuGeste, libelleDeLaFermeture, marchandEnVue, VERBE_DE_SORTIE,
  type GesteDuJeu, type GesteFermable, type Jeu, type Combatant, type Main, type Scene,
} from '../../../../src/noyau';
import { lignesDuJournal, ouvrirEnAuto } from './partie';

/** Un geste du noyau : l'offre du noyau sur l'état de la partie au moment de la jouer, et son refus ; rien s'il n'y en
 *  a pas. */
export type Geste = (s: Jeu) => GesteFermable | null | undefined;
/** Le geste `quoi` de l'objet `uid` du porteur `porteurId`, lu de la vue du noyau (`gestesDeLObjet`) au moment de le
 *  jouer. */
export const gesteDeLObjet = (porteurId: string, uid: string, quoi: 'porter' | 'utiliser'): Geste => (s) => gestesDeLObjet(s, porteurId, uid)?.[quoi];
/** Le geste qui met l'objet `uid` dans la main `main` du set `setId` du porteur `porteurId`, lu de la vue du noyau
 *  (`gestesDeLObjet`) au moment de le jouer. */
export const gesteDeLaMain = (porteurId: string, setId: string, main: Main, uid: string): Geste => (s) => gestesDeLObjet(s, porteurId, uid, setId)?.mains?.[main];
/** Le geste qui fait prendre au héros `heroId` son set d'armes `loadoutId`, lu du noyau (`gesteDeLaPanoplie`) au
 *  moment de le jouer. */
export const gesteDePrendreLaPanoplie = (heroId: string, loadoutId: string): Geste => (s) => gesteDeLaPanoplie(s, heroId, loadoutId);
/** Le geste qui fait incanter à `lanceurId` le sort `spellId` sur `cibleId`, lu du noyau (`gesteDIncantation`) au
 *  moment de le jouer. */
export const gesteDIncanter = (lanceurId: string, spellId: string, cibleId: string): Geste => (s) => gesteDIncantation(s, lanceurId, spellId, cibleId);
/** Le geste qui fait dormir le groupe une nuit là où il se tient (`gesteDuRepos`). LDB 18 l.296 */
export const gesteDeDormir: Geste = (s) => gesteDuRepos(s);
/** Le geste qui laisse passer un jour sans nuit de repos (`gesteDeLaisserPasserLeTemps`). LDB 20 */
export const gesteDUnJour: Geste = (s) => gesteDeLaisserPasserLeTemps(s, MINUTES_PER_DAY);

/** Où le groupe se tient sur la place. */
const DEPART = { x: 2, y: 4 };
/** La table commune du village, au contact du groupe, et son repas (`mealParty`) : le village nourrit chaque héros
 *  présent pour la journée. Valeur d'adaptation, MyEdO/game#5121. */
const TABLE_COMMUNE = {
  id: 'table-commune', kind: 'prop', decor: { id: 'table' }, pos: { x: DEPART.x + 1, y: DEPART.y },
  usable: { actions: [{ id: 'manger', label: 'Manger', flow: { kind: 'effet', effet: { type: 'mealParty' } }, minutes: 60 }] },
} satisfies Scene['entities'][number];
const REPAS = TABLE_COMMUNE.usable.actions[0];
/** Le geste d'exploration du noyau (`gestesDExploration`) que l'entité `entite` offre seul : son action `action`, ou
 *  sans `action` sa capacité (`commercer` d'un marchand). */
const gesteSur = (entite: string, action?: string): Geste => (s) => {
  const g = gestesDExploration(s).find((x) => x.gestes.length === 1 && x.gestes[0].args[0] === entite && (action === undefined || x.gestes[0].args[1] === action));
  return g && { geste: g.gestes[0], refus: g.refus ?? null };
};
/** Le geste qui fait manger le groupe à la table commune. */
export const gesteDuRepas: Geste = gesteSur(TABLE_COMMUNE.id, REPAS.id);
/** Une journée au village : le repas à la table commune, puis le reste du jour sans nuit de repos. LDB 18 l.337-343 */
export const JOURNEE_AU_VILLAGE: readonly Geste[] = [gesteDuRepas, (s) => gesteDeLaisserPasserLeTemps(s, MINUTES_PER_DAY - REPAS.minutes)];

/** Le Flow d'une action d'entité de lieu. */
type FlowDAction = NonNullable<NonNullable<Scene['entities'][number]['usable']>['actions']>[number]['flow'];
/** Les ops d'un Effet `ops` d'action de lieu. */
type OpsDUnEffet = Extract<Extract<FlowDAction, { kind: 'effet' }>['effet'], { type: 'ops' }>['ops'];
/** Ce que le lieu pose pour un geste de la bourse : ses entités, au contact du groupe, et les gestes qui s'y jouent. */
export interface AuComptoir { entites: Scene['entities']; gestes: Geste[] }

/** Le comptoir du lieu, au contact du groupe : son action joue le `flow` sur le groupe présent, sur l'instant (le temps
 *  du voyage passe par `gesteDUnJour`), et le geste qui la joue. Valeur d'adaptation, MyEdO/game#5200. */
function comptoir(flow: FlowDAction): AuComptoir {
  const entite = {
    id: 'comptoir', kind: 'prop', decor: { id: 'table' }, pos: { x: DEPART.x - 1, y: DEPART.y },
    usable: { actions: [{ id: 'regler', label: 'Régler', flow, minutes: 0 }] },
  } satisfies Scene['entities'][number];
  return { entites: [entite], gestes: [gesteSur(entite.id, 'regler')] };
}

/** Le comptoir du lieu : son action fait passer `brass` sous de cuivre par la bourse du groupe (op `money` au groupe),
 *  un gain réparti par tête, un paiement tiré des bourses seulement si le groupe le couvre (`si` `money atLeast`), tout
 *  ou rien. Valeur d'adaptation, MyEdO/game#5219. */
export function mouvementDeBourse(brass: number): AuComptoir {
  const effet: FlowDAction = { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'money', montant: { brass }, groupe: true }] } };
  return comptoir(brass < 0 ? { kind: 'si', condition: { kind: 'money', atLeast: { brass: -brass } }, alors: effet } : effet);
}

/** Le comptoir qui octroie `px` PX au groupe présent (Effet `giveXp`). MyEdO/game#5200 */
export const gainDePX = (px: number): AuComptoir => comptoir({ kind: 'effet', effet: { type: 'giveXp', amount: px } });

/** Le comptoir qui pose les `ops` sur chaque héros du groupe présent (Effet `ops` au groupe). MyEdO/game#5200 */
export const opsSurLeGroupe = (ops: OpsDUnEffet): AuComptoir => comptoir({ kind: 'effet', effet: { type: 'ops', on: 'groupe', ops } });

/** L'échoppe du lieu, ce qu'elle vend : l'archétype du marchand (`merchants.json`), les seuls objets qu'il vend,
 *  toujours en stock (`rayon`), et la majoration de leur prix (`prixDAchat`). */
export interface Echoppe { archetype: string; rayon: readonly string[]; majoration: number }
const ECHOPPE = 'echoppe';
/** Le geste de l'échoppe ouverte que `choisi` lit de sa vue (`marchandEnVue`). */
const gesteDeLEchoppe = (choisi: (v: NonNullable<ReturnType<typeof marchandEnVue>>) => GesteFermable | undefined): Geste => (s) => {
  const v = marchandEnVue(s);
  return v ? choisi(v) : null;
};
/** Le geste qui ferme la fenêtre `fenetre` (`VERBE_DE_SORTIE`), et ce qui la tient ouverte (`fermeturesDeLaFenetre`). */
const gesteDeSortie = (fenetre: GesteDuJeu['fenetre']): Geste => (s) => {
  const g = fenetreDuJeu(s as never)?.gestes.find((x) => x.verbe === VERBE_DE_SORTIE && x.fenetre === fenetre);
  const ferme = g && fermeturesDeLaFenetre(s, fenetreDuJeu(s as never)).get(cleDuGeste(g));
  return g && { geste: { verbe: VERBE_DE_SORTIE, args: [fenetre] }, refus: ferme ? libelleDeLaFermeture(ferme) : null };
};
/** L'achat de l'objet `id` à l'échoppe `echoppe` posée dans le lieu, sans marchandage ni disponibilité : l'ouvrir
 *  (`commercer`), mettre l'objet au panier, le payer par la cotisation du groupe, puis la quitter, ce qui range l'achat
 *  chez le premier héros du groupe. Valeur d'adaptation, MyEdO/game#5219. */
export function achatALEchoppe(echoppe: Echoppe, id: string): AuComptoir {
  const marchand = {
    id: ECHOPPE, kind: 'prop', decor: { id: 'table' }, pos: { x: DEPART.x, y: DEPART.y + 1 },
    merchant: {
      archetype: { id: echoppe.archetype }, settlement: 'village', rayon: [...echoppe.rayon], buyMarkup: echoppe.majoration,
      marketMode: 'sans-disponibilite', tenirComptes: false,
    },
  } satisfies Scene['entities'][number];
  return {
    entites: [marchand],
    gestes: [
      gesteSur(ECHOPPE),
      gesteDeLEchoppe((v) => v.etal.flatMap((f) => f.articles).find((a) => a.id === id)?.ajouter),
      gesteDeLEchoppe((v) => v.panier.payer),
      gesteDeSortie('marchand'),
    ],
  };
}

export interface IssueAuHameau { groupe: Combatant[]; journal: string[] }
/** Où la partie se tient : le nom de la place, le repos qu'elle offre (`Scene.rest`, le camp s'il est absent), et les
 *  entités qui s'y tiennent avec le groupe (`Scene.entities`). */
export interface Place { label: string; rest?: Scene['rest']; entites?: Scene['entities'] }
/** Le hameau, la place dégagée. */
export const HAMEAU: Place = { label: 'Grisefosse' };
/** Le hameau, la table commune mise : où le héros passe ses jours hors séjour (`JOURNEE_AU_VILLAGE`). */
export const VILLAGE: Place = { ...HAMEAU, entites: [TABLE_COMMUNE] };

/** Joue `gestes` sur le `groupe` dans une partie du noyau ouverte hors combat sur la `place` (dégagée, en
 *  exploration) : achats aux PX, changement de niveau de carrière, objet utilisé, prière ou sort lancé, nuit de repos,
 *  jour qui passe. Une offre refusée ne se joue pas : son refus va au journal. Rend le groupe tel que le noyau le
 *  laisse, et les lignes que son journal a écrites. */
export function auHameau(groupe: readonly Combatant[], gestes: readonly Geste[], graine: number, place: Place = HAMEAU): IssueAuHameau {
  const journal: string[] = [];
  const place0 = arena({ id: 'hameau', label: place.label, w: 8, h: 8, heroStart: DEPART });
  const scene = { ...place0, ...(place.rest ? { rest: place.rest } : {}), ...(place.entites ? { entities: [...place0.entities, ...structuredClone(place.entites)] } : {}) };
  const { partie, envoyer, pomper, jouerDansLaFenetre } = ouvrirEnAuto(
    graine,
    () => ({ party: groupe.map((h) => structuredClone(h)), scene, projet: null }),
    (r) => { journal.push(...lignesDuJournal(r)); },
  );
  pomper();
  for (const g of gestes) {
    const offre = g(partie.etat() as Jeu);
    if (offre?.refus) journal.push(offre.refus);
    else if (offre) envoyer(offre.geste.verbe, offre.geste.args);
    pomper();
    fermerLeBilan(() => partie.etat() as Jeu, jouerDansLaFenetre, pomper);
  }
  const rendu = partie.etat().party.map((c) => structuredClone(c));
  partie.fermer();
  return { groupe: rendu, journal };
}

/** Plafond des bilans de cascade que `fermerLeBilan` ferme à la suite. */
const PLAFOND_DE_BILANS = 10;

/** Ferme le bilan de la cascade que le geste laisse au joueur, ses étapes résolues par la pompe (`combatAuto.ts`) : le
 *  geste de sa fenêtre, sa sortie, en dénoue la suite (la nuit, le réveil). */
function fermerLeBilan(etat: () => Jeu, jouerDansLaFenetre: (choisi: (g: GesteDuJeu) => boolean) => void, pomper: () => void): void {
  for (let n = 0; n < PLAFOND_DE_BILANS && fenetreDuJeu(etat() as never)?.cle === 'cascade'; n++) {
    jouerDansLaFenetre((g) => g.fenetre === 'cascade');
    pomper();
  }
}
