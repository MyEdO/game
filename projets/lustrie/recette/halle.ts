/** Quatre points de reprise du négoce à Swamp Town et au comptoir. La recette suit les commandes du jeu et
 * charge la cogue par la halle. L'avance et le butin sont réservés à ces parties de démonstration, chacune à la première graine
 * où son parcours aboutit. #6506, #6509 */
import { NOM_DE_VERBE } from '../../../src/hote/verbes.generated';
import type { PartieDeLHote } from '../../../src/hote/jouerLeJeu';
import { effetDArgentDuGroupe, fenetreDuJeu, flowFromEffects, marcheEnVue } from '../../../src/noyau';
import { garder } from '../garde.testkit';
import { pilote } from '../pilote.testkit';
import { premiere } from './graines';

function sauvegarde(o: PartieDeLHote): Record<string, string> {
  const contenu = new Map<string, string>();
  const ok = garder(o, {
    getItem: (cle) => contenu.get(cle) ?? null,
    setItem: (cle, valeur) => { contenu.set(cle, valeur); },
    removeItem: (cle) => { contenu.delete(cle); },
  }, '2026-12-12T00:00:00.000Z');
  if (!ok) throw new Error('Impossible de garder la partie.');
  return Object.fromEntries(contenu);
}

/** Les jours passés au plus à Swamp Town, à chaque recherche. */
const SEJOUR = 60;

function halle(o: PartieDeLHote) {
  const etat = o.partie.etat;
  const { passer, choisir, agir, decider } = pilote(o);
  const jusqua = (cle: string) => () => fenetreDuJeu(etat())?.cle === cle;
  choisir('swamp-town');
  passer();
  agir(o.partie.jouerLeFlowDeScene({ label: 'Avance du marchand', flow: flowFromEffects([effetDArgentDuGroupe({ gold: 100 })]) }));
  /** Ouvre la halle chaque jour jusqu'à celui où `cherche` y trouve. MSRC 13 l.143 */
  const enHalle = <T>(cherche: (marche: NonNullable<ReturnType<typeof marcheEnVue>>) => T | undefined): T => {
    for (let jour = 0; jour < SEJOUR; jour++) {
      choisir(NOM_DE_VERBE.ouvrirLeMarche);
      passer(jusqua('marcheDeTerre'));
      const trouve = cherche(marcheEnVue(etat(), etat().catalogue)!);
      if (trouve) return trouve;
      passer();
      agir(o.partie.jouerLeFlowDeScene({ label: 'Un jour à Swamp Town', flow: flowFromEffects([{ type: 'rest', jours: 1 }]) }));
    }
    throw new Error(`Rien à la halle de Swamp Town en ${SEJOUR} jours.`);
  };
  const offre = enHalle((m) => m.offres.find((e) => e.dispo >= 20 && !e.acheter.refus));
  agir({ type: offre.acheter.geste.verbe, args: offre.acheter.geste.args });
  agir({ type: NOM_DE_VERBE.fenetreChoisir, args: ['marcheDeTerre', 'encombrement', 20] });
  const achat = sauvegarde(o);
  decider(true);
  decider('acheter');
  enHalle((m) => m.offres.length > 0 && m.cargaison.some((c) => c.lots.some((l) => l.cargo === offre.id && l.enc === 20 && !l.vendre.refus)));
  const vente = sauvegarde(o);
  return { achat, vente };
}

/** L'échoppe de Swamp Town ouverte à une compagnie qui rapporte les ornements d'une pyramide, le lot à 7 CO, au
 *  premier héros, que l'échoppe montre d'abord. Lustria 84 l.45 */
function butin(o: PartieDeLHote) {
  const { passer, choisir, agir } = pilote(o);
  choisir('swamp-town');
  passer();
  agir(o.partie.jouerLeFlowDeScene({
    label: 'Butin de la pyramide',
    flow: flowFromEffects([{ type: 'ops', on: 'heros', heroId: o.partie.etat().party[0]!.id, ops: [{ op: 'giveTrapping', objet: { id: 'ornements-d-or' }, price: { gold: 7, silver: 0, brass: 0 } }] }]),
  }));
  choisir('boutique/boutique');
  return sauvegarde(o);
}

/** À la fondation, la cogue est à quai et le marché maritime du comptoir est accessible. */
function port(o: PartieDeLHote) {
  const { passer, choisir } = pilote(o);
  choisir(NOM_DE_VERBE.ouvrirLePort);
  passer(() => fenetreDuJeu(o.partie.etat())?.cle === 'port');
  return sauvegarde(o);
}

export const parties = () => ({ ...premiere(halle).rendu, butin: premiere(butin).rendu, port: premiere(port).rendu });
