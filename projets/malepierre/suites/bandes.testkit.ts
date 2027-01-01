/** Les bandes du projet malepierre levées par sa façade (`leverLaBande`, `leverLaBandeAdverse`) (MyEdO/game#5202,
 *  MyEdO/game#5203) : deux bandes hors carte, et sa campagne ouverte, gardée et relue comme sa page le fait, à un joueur ou
 *  dont l'IA mène toutes les bandes (MyEdO/game#5215). */
import {
  candidatsOfferts,
  effectifDeLaCompagnie,
  entreeDe,
  flowFromEffects,
  initialNet,
  type AdversaireDuCombat,
  type Jeu,
  type ResultatDeLAppel,
  type SaveGame,
} from '../../../src/noyau';
import { expect } from 'vitest';
import { ouvrirAuDepartRetenu } from '../../../src/hote/departsRetenus.testkit';
import { auSiege } from '../../../src/hote/geste.testkit';
import { lierAuChef } from '../../../src/hote/joueurDeCampagne';
import type { PartieAuGroupe } from '../../../src/hote/partie';
import { choisirSansJoueur, jouerLesGestesAttendus } from '../../../src/hote/rencontre';
import type { PartieDeLHote } from '../../../src/hote/jouerLeJeu';
import { composerLeJeu } from '../../../src/hote/catalogue';
import { garanti } from '../../../src/lib/garanti';
import { COMPOSITION, type Bande } from '../livre';
import {
  brouillonLeve,
  leverLaBande,
  leverLaBandeAdverse,
  leverLeMembre,
  ouvrir,
  partie,
  RICHESSE_DU_BANC,
} from '../partie';

/** Les factions de Marc, d'Anna et de Carl dans une partie en ligne. */
export const MORDHEIM: Bande = 'bande-de-mordheim', SIGMAR: Bande = 'soeurs-de-sigmar', ESHIN: Bande = 'clan-eshin';
/** Ce que l'IA garde au monde d'une partie en ligne de test (`neGarderQue`) : la garde de la Fosse, et une rivale. */
export const IA_EN_LIGNE: { garde: string; rivale: Bande } = { garde: 'fosse', rivale: 'repurgateurs' };
/** Donne le quartier `lieu` à la faction `faction`, dans la campagne ouverte `o`. */
export const prendre = (o: Pick<PartieDeLHote, 'partie'>, lieu: string, faction: Bande) =>
  expect(o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'ops', on: 'groupe', ops: [{ op: 'changerDeTenant', lieu: { lieu: { id: lieu } }, tenant: { faction: { id: faction } } }] }] as Parameters<typeof flowFromEffects>[0]) }).issue).toBe('appliquee');
const CATALOGUE = composerLeJeu(COMPOSITION);
export const nomDe = (faction: Bande) => entreeDe('factions', faction, CATALOGUE)!.label;

/** La composition du jeu où chacun travaille, mendie et dépose en banque, sans le choix d'Activités du projet. LDB 21 l.108-110 */
export const ACTIVITES_OUVERTES: Parameters<typeof composerLeJeu>[0] = (() => {
  const { activities: _, ...modifications } = COMPOSITION.modifications!;
  return { ...COMPOSITION, regles: { ...COMPOSITION.regles, 'operations-bancaires': true }, modifications };
})();

/** La campagne, chaque partie neuve relue de son départ retenu (`ouvrirAuDepartRetenu`). */
export const PARTIE_RETENUE = { ...partie, ouvrir: ouvrirAuDepartRetenu(partie) };

const tenue = (o: Pick<PartieDeLHote, 'partie' | 'jetons'>): PartieDeLHote => ({ partie: o.partie, jetons: o.jetons, lignes: 0, jour: null });

/** La campagne neuve de la graine `graine`, chaque bande de `humaines` à un joueur, son ouverture jouée, le groupe sans
 *  membre dans la scène de son lieu. */
export function ouvrirLaCampagne(graine: number, humaines: readonly Bande[]): PartieDeLHote {
  const o = PARTIE_RETENUE.ouvrir(graine, { humaines });
  partie.jouerLOuverture(o);
  return tenue(o);
}
export const sauver = (o: PartieDeLHote, date: string): SaveGame => partie.sauver(o, date);
export const recharger = (save: SaveGame): PartieDeLHote => tenue(partie.recharger(save));

/** Ouvre une session en ligne, l'hôte et son invité présents, la compagnie `bande` affectée au siège de l'invité. */
export function ouvrirLaSession(o: PartieDeLHote, bande: AdversaireDuCombat['compagnie']): void {
  o.partie.etat().poserLeReseau({ ...initialNet(), mode: 'hote', roomCode: 'ABC234', seatNames: { 0: 'Marc', 1: 'Anna' }, presence: { 1: 'present' } });
  o.partie.envoyer({ type: 'affecterLaCompagnieAuSiege', args: [bande, 1] });
}

/** Ouvre un interlude d'une semaine pour la bande de `o`. MyEdO/game#5673 */
export const ouvrirLInterlude = (o: PartieDeLHote): ResultatDeLAppel =>
  o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'interlude', semaines: 1 }]), label: 'Interlude' });

/** Renvoie de la partie `o` les membres de la bande `adversaire`. */
export const renvoyerLaBandeAdverse = (o: PartieDeLHote, adversaire: AdversaireDuCombat): ResultatDeLAppel =>
  o.partie.renvoyerLesHeros(adversaire.membres, 'compagnie');

/** Un fait du journal de la partie. */
type FaitDuJournal = Extract<Jeu['journal'][number], { sorte: 'fait' }>['fait'];

/** La partie de la graine `graine` et ses deux bandes : `groupe` membres levés au groupe, puis `adverses` dans une
 *  compagnie adverse, à la richesse du banc (`RICHESSE_DU_BANC`) ; `adversaire`, la bande adverse entière telle qu'une rencontre la nomme ; `faits`, chaque fait
 *  que les levées écrivent au journal, qui ne garde que ses dernières lignes. */
export function deuxBandes(graine: number, [groupe, adverses]: readonly [number, number]): { o: PartieDeLHote; adversaire: AdversaireDuCombat; faits: FaitDuJournal[] } {
  const o = ouvrir(graine, undefined, RICHESSE_DU_BANC);
  const faits: FaitDuJournal[] = [];
  const desabonner = o.partie.abonner((etat, prev) => {
    for (const e of etat.journal) if (e.sorte === 'fait' && !prev.journal.includes(e)) faits.push(e.fait);
  });
  try {
    leverLaBande(o, groupe);
    return { o, adversaire: leverLaBandeAdverse(o, adverses), faits };
  } finally {
    desabonner();
  }
}

/** La campagne de la graine `graine` où l'IA mène les huit bandes, le groupe sans membre rallié à la faction `faction`, dont
 *  il lit les fins, et la compagnie de cette faction, `bande`. MyEdO/game#5215 */
export function campagneSansJoueur(graine: number, faction: Bande): { o: PartieDeLHote; bande: AdversaireDuCombat['compagnie'] } {
  const o = ouvrirLaCampagne(graine, []);
  const bande = o.partie.etat().compagnies.find((c) => c.faction === faction)!.id;
  o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'ops', ops: [{ op: 'changerDeFaction', faction: { id: entreeDe('factions', faction, o.partie.etat().catalogue)!.id } }] }]) });
  return { o, bande };
}

const [MARC, ANNA, CARL] = [0, 1, 2];
const etat = (o: Pick<PartieAuGroupe, 'partie'>) => o.partie.etat();
/** Les factions de Marc, l'hôte, d'Anna et de Carl, par siège. MyEdO/game#6358 */
export const TROIS_FACTIONS = ['soeurs-de-sigmar', 'peaux-vertes', 'bande-de-mordheim'] as const satisfies readonly Bande[];
/** Fonde la bande de `o` : son chef, et des recrues de son campement jusqu'à `nombre` membres. */
export const fonder = (o: PartieDeLHote, nombre = 3) => {
  leverLeMembre(o, brouillonLeve(o, o.partie.tirerUnBrouillon()));
  if (!etat(o).lieuOuvert) auSiege(o, 'ouvrirLeLieu');
  auSiege(o, 'prendreLOffre', ['campement', 'recruter']);
  const siens = () => effectifDeLaCompagnie(etat(o), etat(o).compagnieDuGroupe).map((h) => h.id);
  while (siens().length < nombre) {
    const c = garanti(candidatsOfferts(etat(o)).find((x) => !x.refus), etat(o).compagnieDuGroupe, 'candidat que la bande peut engager');
    auSiege(o, c.engagement.type, [...c.engagement.args]);
    if (siens().includes(c.id)) auSiege(o, 'engagerLeHeros', [c.id]);
  }
  lierAuChef(o, etat(o).compagnieDuGroupe, null);
};
/** Ferme le lieu que visite le groupe de `o`. */
export const quitterLeLieu = (o: PartieDeLHote): void => { if (etat(o).lieuOuvert) auSiege(o, 'fenetreFermer', ['ecranDuLieu']); };
/** La compagnie de la bande du siège `siege`. */
export const compagnieDe = (s: Jeu, siege: number) => s.compagnies.find((c) => String(c.faction) === TROIS_FACTIONS[siege])!.id;
/** Assoit à la table de `o` Marc, qui l'héberge, et ses quatre invités ; rend son réseau. */
export const attabler = (o: PartieDeLHote): Jeu['net'] => {
  etat(o).poserLeReseau({ ...initialNet(), mode: 'hote', roomCode: 'ABC234', seatNames: { 0: 'Marc', 1: 'Anna', 2: 'Carl', 3: 'Dora', 4: 'Emil' }, presence: { 1: 'present', 2: 'present', 3: 'present', 4: 'present' } });
  return etat(o).net;
};

/** Le drapeau que seule connaît la bande du siège `siege`. */
export const secretDe = (siege: number) => `secret-du-siege-${siege}`;
/** La bande du siège `siege`, au groupe de `o`, apprend son secret. */
const confier = (o: PartieDeLHote, siege: number) => {
  quitterLeLieu(o);
  o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'setFlag', flag: secretDe(siege), value: true }]) });
};

/** Le monde des trois bandes de `TROIS_FACTIONS` fondées, de `membres` membres chacune (`fonder`), chacune chez son joueur, et son secret (`secretDe`), réduit par `reduire` à elles et à
 *  `IA_EN_LIGNE`. */
export function troisBandesFondees(quand: string, reduire: (partie: PartieDeLHote['partie'], gardees: { factions: readonly string[] } & typeof IA_EN_LIGNE) => void, membres?: number): SaveGame {
  const o = ouvrirLaCampagne(3, TROIS_FACTIONS);
  reduire(o.partie, { factions: TROIS_FACTIONS, ...IA_EN_LIGNE });
  attabler(o);
  for (const siege of [ANNA, CARL]) o.partie.envoyer({ type: 'affecterLaCompagnieAuSiege', args: [compagnieDe(etat(o), siege), siege] });
  fonder(o, membres);
  for (const siege of [ANNA, CARL]) {
    const chez = recharger(o.partie.envoyerLaBande(compagnieDe(etat(o), siege)).partie!);
    fonder(chez, membres);
    confier(chez, siege);
    const { refus } = o.partie.rendreLaBande(sauver(chez, quand));
    if (refus) throw new Error(JSON.stringify(refus));
    chez.partie.fermer();
  }
  confier(o, MARC);
  jouerLesGestesAttendus(o, [], { choisir: choisirSansJoueur }, () => null);
  const fondees = sauver(o, quand);
  o.partie.fermer();
  return fondees;
}

type EffetDOps = Extract<NonNullable<Parameters<typeof flowFromEffects>[0]>[number], { type: 'ops' }>;
export const jouerLesOps = (o: PartieDeLHote, ...ops: object[]) =>
  expect(o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'ops', on: 'groupe', ops: ops as EffetDOps['ops'] }]) }).issue).toBe('appliquee');
/** La bande menée au lieu `lieu`, les `ops` jouées, son écran ouvert. */
export const auLieu = (o: PartieDeLHote, lieu: string, ...ops: object[]) => {
  jouerLesOps(o, { op: 'deplacerCompagnie', vers: { lieu: { id: lieu } } }, ...ops);
  auSiege(o, 'ouvrirLeLieu');
};
