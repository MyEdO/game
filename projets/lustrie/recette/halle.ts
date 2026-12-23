/** Quatre points de reprise du négoce à Swamp Town et au comptoir. La recette suit les commandes du jeu et
 * charge la cogue par la halle. L'avance et le butin sont réservés à ces parties de démonstration. #6506, #6509 */
import { NOM_DE_VERBE } from '../../../src/hote/verbes.generated';
import type { PartieDeLHote } from '../../../src/hote/jouerLeJeu';
import { joursParSemaine } from '../../../src/engine/clock';
import { effetDArgentDuGroupe, fenetreDuJeu, flowFromEffects, marcheEnVue } from '../../../src/noyau';
import { garder, ouvrir } from '../partie';
import { pilote } from '../pilote.testkit';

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

function halle() {
  const o = ouvrir(3);
  const etat = o.partie.etat;
  const { passer, choisir, agir, decider } = pilote(o);
  const jusqua = (cle: string) => () => fenetreDuJeu(etat())?.cle === cle;
  try {
    choisir('swamp-town');
    passer();
    agir(o.partie.jouerLeFlowDeScene({ label: 'Avance du marchand', flow: flowFromEffects([effetDArgentDuGroupe({ gold: 100 })]) }));
    choisir(NOM_DE_VERBE.ouvrirLeMarche);
    passer(jusqua('marcheDeTerre'));
    const bois = 'bois-terre';
    const offre = marcheEnVue(etat(), etat().catalogue)?.offres.find((e) => e.id === bois);
    if (!offre) throw new Error('Bois absent de la halle.');
    agir({ type: offre.acheter.geste.verbe, args: offre.acheter.geste.args });
    agir({ type: NOM_DE_VERBE.fenetreChoisir, args: ['marcheDeTerre', 'encombrement', 20] });
    const achat = sauvegarde(o);
    decider(true);
    decider('acheter');
    // Une semaine sur place, puis jusqu'au jour où la halle offre aussi une cargaison. MSRC 13 l.143
    let marche = marcheEnVue(etat(), etat().catalogue);
    for (let days = joursParSemaine(etat().catalogue); days > 0; days = marche?.offres.length ? 0 : 1) {
      passer();
      agir(o.partie.jouerLeFlowDeScene({ label: 'Séjour à Swamp Town', flow: flowFromEffects([{ type: 'rest', days }]) }));
      choisir(NOM_DE_VERBE.ouvrirLeMarche);
      passer(jusqua('marcheDeTerre'));
      marche = marcheEnVue(etat(), etat().catalogue);
    }
    const lots = marche?.cargaison.flatMap((c) => c.lots);
    if (!lots?.some((l) => l.cargo === offre.id && l.enc === 20 && !l.vendre.refus)) throw new Error('Lot de bois non vendable.');
    const vente = sauvegarde(o);
    return { achat, vente };
  } finally { o.partie.fermer(); }
}

/** L'échoppe de Swamp Town ouverte à une compagnie qui rapporte les ornements d'une pyramide, le lot à 7 CO, au
 *  premier héros, que l'échoppe montre d'abord. Lustria 84 l.45 */
function butin() {
  const o = ouvrir(3);
  const { passer, choisir, agir } = pilote(o);
  try {
    choisir('swamp-town');
    passer();
    agir(o.partie.jouerLeFlowDeScene({
      label: 'Butin de la pyramide',
      flow: flowFromEffects([{ type: 'ops', on: 'heros', heroId: o.partie.etat().party[0].id, ops: [{ op: 'giveTrapping', objet: { id: 'ornements-d-or' }, price: { gold: 7, silver: 0, brass: 0 } }] }]),
    }));
    choisir('boutique/');
    return sauvegarde(o);
  } finally { o.partie.fermer(); }
}

/** À la fondation, la cogue est à quai et le marché maritime du comptoir est accessible. */
function port() {
  const o = ouvrir(2);
  const { passer, choisir } = pilote(o);
  try {
    choisir(NOM_DE_VERBE.ouvrirLePort);
    passer(() => fenetreDuJeu(o.partie.etat())?.cle === 'port');
    return sauvegarde(o);
  } finally { o.partie.fermer(); }
}

if (import.meta.main) process.stdout.write(JSON.stringify({ ...halle(), butin: butin(), port: port() }));
