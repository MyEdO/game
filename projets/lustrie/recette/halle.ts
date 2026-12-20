/** Trois points de reprise du négoce à Swamp Town et au comptoir. La recette suit les commandes du jeu et
 * charge la cogue par la halle. L'avance est réservée à cette partie de démonstration. #6506 */
import { NOM_DE_VERBE } from '../../../src/hote/verbes.generated';
import type { PartieDeLHote } from '../../../src/hote/jouerLeJeu';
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
  const o = ouvrir(2);
  const etat = o.partie.etat;
  const { passer, choisir, agir, decider } = pilote(o);
  const jusqua = (cle: string) => () => fenetreDuJeu(etat())?.cle === cle;
  try {
    for (const id of ['pyramides-des-lianes', NOM_DE_VERBE.entrerAuSite, 'fouille/', NOM_DE_VERBE.quitterLeSite, 'swamp-town']) choisir(id);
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
    passer(jusqua('marcheDeTerre'));
    const lots = marcheEnVue(etat(), etat().catalogue)?.cargaison.flatMap((c) => c.lots);
    if (!lots?.some((l) => l.cargo === offre.id && l.enc === 20 && !l.vendre.refus)) throw new Error('Lot de bois non vendable.');
    const vente = sauvegarde(o);
    return { achat, vente };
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

if (import.meta.main) process.stdout.write(JSON.stringify({ ...halle(), port: port() }));
