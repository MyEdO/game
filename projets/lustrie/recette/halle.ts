/** Quatre points de reprise du négoce à Swamp Town et au comptoir. La recette suit les commandes du jeu et
 * charge la cogue par la halle. L'avance et le butin sont réservés à ces parties de démonstration. #6506, #6509 */
import { NOM_DE_VERBE } from '../../../src/hote/verbes.generated';
import type { PartieDeLHote } from '../../../src/hote/jouerLeJeu';
import { effetDArgentDuGroupe, fenetreDuJeu, flowFromEffects, marcheEnVue } from '../../../src/noyau';
import { garder } from '../partie';
import { pilote, premierePartie } from '../pilote.testkit';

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

/** La sauvegarde de la première partie que `parcours` mène à son terme. MyEdO/game#7188 */
function gardee(parcours: (o: PartieDeLHote) => boolean): Record<string, string> {
  const { o } = premierePartie(parcours);
  try { return sauvegarde(o); } finally { o.partie.fermer(); }
}

function halle() {
  let achat: Record<string, string> = {};
  /** Le marché de Swamp Town vend une cargaison, et le lot acheté s'y revend. */
  function cargaisonRevendable(o: PartieDeLHote): boolean {
    const etat = o.partie.etat;
    const { passer, choisir, agir, decider } = pilote(o);
    const jusqua = (cle: string) => () => fenetreDuJeu(etat())?.cle === cle;
    choisir('swamp-town');
    passer();
    agir(o.partie.jouerLeFlowDeScene({ label: 'Avance du marchand', flow: flowFromEffects([effetDArgentDuGroupe({ gold: 100 })]) }));
    choisir(NOM_DE_VERBE.ouvrirLeMarche);
    passer(jusqua('marcheDeTerre'));
    const offre = marcheEnVue(etat(), etat().catalogue)?.offres.find((e) => e.acheter.refus === null);
    if (!offre) return false;
    agir({ type: offre.acheter.geste.verbe, args: offre.acheter.geste.args });
    agir({ type: NOM_DE_VERBE.fenetreChoisir, args: ['marcheDeTerre', 'encombrement', 20] });
    achat = sauvegarde(o);
    decider(true);
    decider('acheter');
    passer(jusqua('marcheDeTerre'));
    const lots = marcheEnVue(etat(), etat().catalogue)?.cargaison.flatMap((c) => c.lots);
    return !!lots?.some((l) => l.cargo === offre.id && l.enc === 20 && !l.vendre.refus);
  }
  const vente = gardee(cargaisonRevendable);
  return { achat, vente };
}

/** L'échoppe de Swamp Town ouverte à une compagnie qui rapporte les ornements d'une pyramide, le lot à 7 CO, au
 *  premier héros, que l'échoppe montre d'abord. Lustria 84 l.45 */
function butin(o: PartieDeLHote): boolean {
  const { passer, choisir, agir } = pilote(o);
  const objet = { id: 'ornements-d-or' };
  choisir('swamp-town');
  passer();
  agir(o.partie.jouerLeFlowDeScene({
    label: 'Butin de la pyramide',
    flow: flowFromEffects([{ type: 'ops', on: 'membreAuHasard', ops: [{ op: 'giveTrapping', objet, price: { gold: 7, silver: 0, brass: 0 } }] }]),
  }));
  choisir('boutique/');
  return !!o.partie.etat().party[0]?.items?.some((it) => it.trappingId === objet.id);
}

/** À la fondation, la cogue est à quai et le marché maritime du comptoir est accessible. */
function port(o: PartieDeLHote): boolean {
  const { passer, choisir } = pilote(o);
  choisir(NOM_DE_VERBE.ouvrirLePort);
  passer(() => fenetreDuJeu(o.partie.etat())?.cle === 'port');
  return true;
}

if (import.meta.main) process.stdout.write(JSON.stringify({ ...halle(), butin: gardee(butin), port: gardee(port) }));
