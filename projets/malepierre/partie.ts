/** Le point d'entrée du projet malepierre : sa partie du noyau, dont la sauvegarde (`SaveGame`) est le seul état durable,
 *  tenue comme un hôte web la tient (`PartieDeLHote`), et la levée de ses bandes (MyEdO/game#5202) ; la façade du noyau de
 *  sa page (`construire.mjs`). */
import type { Ligne } from '../../src/hote/elements';
import { jouerLeJeu, type PartieDeLHote } from '../../src/hote/jouerLeJeu';
import { nouvellesEntrees, ouvrirAuGroupe, rouvrirLaSauvegarde, type JeuOuvert } from '../../src/hote/partie';
import {
  apresLeGeste, brouillonDeLaPartie, pagesDeCreation, refusDeLaPage, rubriquesDeLaPage, snapshotSave,
  type AdversaireDuCombat, type CreatorDraft, type GesteDuBrouillon, type Jeu, type PageDeCreation, type SaveGame,
} from '../../src/noyau';

/** Ce que le projet déclare à l'ouverture de sa partie : les héros qu'engage son groupe, une bande de 5 à 15 membres
 *  (MyEdO/game#5197, MyEdO/game#5250), aucun contenu de projet, la succession d'un patron mort, son meilleur Homme
 *  de main en Commandement, valeur d'adaptation (MyEdO/game#5276), une réserve (MyEdO/game#5474), et la richesse de
 *  départ d'une bande, 100 CO au premier membre de chaque compagnie, valeur d'adaptation (MyEdO/game#5201 § 7). Sa
 *  composition : création, carrières et PX de la 5e, combat de la 4e. MyEdO/game#5201. CRB 005 l.13 */
const JEU: JeuOuvert = {
  tailleDuGroupe: 15, formatDuContenu: null, successionDuPatron: { skill: { id: 'commandement' } }, tientUneReserve: true,
  richesseDeDepartDeCompagnie: { gold: 100, silver: 0, brass: 0 }, composition: { regles: { 'creation-5e': true } },
};
/** La V1 se joue en cadence automatique, sans dés fixés : « pions en automatique. Le combat manuel sera géré plus
 *  tard » (MyEdO/game#5197, point 8). */
const PILOTAGE = { cadence: 'auto', desFixes: false } as const;
/** Le projet ne garde aucun héros hors de sa sauvegarde. */
const sansPersistance = (): void => {};
/** Le nom de la compagnie de chaque bande adverse ; valeur d'adaptation (MyEdO/game#5203). */
const BANDE_ADVERSE = 'Bande adverse';

/** La partie au groupe `o` tenue par l'hôte : aux brouillons de la graine `graine`, sans ligne de journal écrite. */
const tenue = (o: Pick<PartieDeLHote, 'partie' | 'jetons'>, graine: number): PartieDeLHote => ({ partie: o.partie, jetons: o.jetons, graine, brouillons: 0, lignes: 0, jour: null });

/** Une partie neuve aux dés de la graine `graine`, sous le pilotage du projet. */
export const ouvrir = (graine: number): PartieDeLHote => tenue(ouvrirAuGroupe(nouvellesEntrees({ graine, regles: JEU.composition.regles, ...PILOTAGE }), JEU, sansPersistance), graine);

/** La sauvegarde de la partie `o`, datée de `date`. */
export const sauver = (o: PartieDeLHote, date: string): SaveGame => snapshotSave(o.partie.etat(), date);

/** La partie de la sauvegarde `save`, rouverte aux dés que la sauvegarde a gardés, sous le pilotage du projet. */
export function recharger(save: SaveGame): PartieDeLHote {
  const o = rouvrirLaSauvegarde(save, JEU, sansPersistance, 0, PILOTAGE);
  return tenue(o, o.graine);
}

/** Les gestes que la page `p` du brouillon `d` offre : ses boutons non refusés et non pressés, puis les options non
 *  refusées et non choisies de ses choix. */
function gestesOfferts(d: CreatorDraft, p: PageDeCreation): GesteDuBrouillon[] {
  const rubriques = rubriquesDeLaPage(d, p);
  return [
    ...rubriques.flatMap((r) => (r.genre === 'geste' && !r.refus && !r.presse ? [r.geste] : [])),
    ...rubriques.flatMap((r) => (r.genre === 'choix' ? r.options.filter((o) => !o.refus && !o.choisie).map((o) => o.geste) : [])),
  ];
}

/** Le brouillon `d` mené page après page, chacune par le premier geste offert qu'elle n'a pas encore joué, jusqu'à ce
 *  qu'elle se quitte : la création d'un membre d'une bande adverse. */
export function brouillonMene(d: CreatorDraft): CreatorDraft {
  let mene = d;
  for (const p of pagesDeCreation(mene)) {
    const joues = new Set<string>();
    while (refusDeLaPage(mene, p) !== null) {
      const geste = gestesOfferts(mene, p).find((g) => !joues.has(JSON.stringify(g)));
      if (!geste) throw new Error(`page ${p} : ${refusDeLaPage(mene, p)}`);
      joues.add(JSON.stringify(geste));
      mene = apresLeGeste(mene, geste);
    }
  }
  return mene;
}

/** Les membres de la compagnie `compagnie` de `etat` : le groupe et sa réserve pour la compagnie du groupe. */
const membresDe = (etat: Jeu, compagnie: string) => [
  ...(compagnie === etat.compagnieDuGroupe ? etat.party : []),
  ...etat.compagnies.find((c) => c.id === compagnie)!.reserve.map((m) => m.heros),
];

/** Lève dans la compagnie `compagnie` de `o`, celle du groupe par défaut, le héros du brouillon `brouillon` : le premier
 *  en chef, chaque suivant à gages lié à son chef, le membre vivant sans patron (`affecterAuPatron`). Rend les lignes
 *  que le journal écrit. */
export function leverLeMembre(o: PartieDeLHote, brouillon: CreatorDraft, compagnie = o.partie.etat().compagnieDuGroupe): Ligne[] {
  const avant = membresDe(o.partie.etat(), compagnie);
  const chef = avant.find((h) => h.patron === undefined && !h.dead);
  const connus = new Set(avant.map((h) => h.id));
  const recrue = jouerLeJeu(o, { type: 'recruterLeHeros', args: [{ brouillon }, compagnie, chef ? { aGages: true } : {}] }, null).journal;
  if (!chef) return recrue;
  const id = membresDe(o.partie.etat(), compagnie).find((h) => !connus.has(h.id))!.id;
  return [...recrue, ...jouerLeJeu(o, { type: 'affecterAuPatron', args: [id, chef.id] }, null).journal];
}

/** Lève une bande adverse de `taille` membres dans une compagnie neuve de `o`, chacun créé par le brouillon suivant de la
 *  partie mené (`brouillonMene`) : la bande telle qu'une rencontre la nomme, et les lignes que le journal écrit. */
export function leverLaBandeAdverse(o: PartieDeLHote, taille: number): { adversaire: AdversaireDuCombat; journal: Ligne[] } {
  const connues = new Set(o.partie.etat().compagnies.map((c) => c.id));
  const journal = [...jouerLeJeu(o, { type: 'creerLaCompagnie', args: [BANDE_ADVERSE] }, null).journal];
  const compagnie = o.partie.etat().compagnies.find((c) => !connues.has(c.id))!.id;
  for (let i = 0; i < taille; i++) journal.push(...leverLeMembre(o, brouillonMene(brouillonDeLaPartie(o.graine, o.brouillons++)), compagnie));
  return { adversaire: { compagnie, membres: membresDe(o.partie.etat(), compagnie).map((h) => h.id) }, journal };
}
