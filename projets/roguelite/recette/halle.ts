/** Trois points de reprise du négoce à Swamp Town et au comptoir. La recette suit les commandes du jeu et
 * charge la cogue par la halle. L'avance est réservée à cette partie de démonstration. #6506 */
import { NOM_DE_VERBE } from '../../../src/hote/verbes.generated';
import { zonesDeLEcran } from '../../../src/hote/ecran';
import type { Bouton, Jeu } from '../../../src/hote/elements';
import { fenetreADessiner } from '../../../src/hote/gestes';
import { jouerLeJeu, jouerLeResultat, type PartieDeLHote } from '../../../src/hote/jouerLeJeu';
import { projeter, PROJECTION_SANS_BORNE } from '../../../src/hote/projection';
import { effetDArgentDuGroupe, fenetreDuJeu, flowFromEffects, marcheEnVue, type ResultatDeLAppel } from '../../../src/noyau';
import { apres, cycle } from '../src/noyau/cycle';
import { garder, ouvrir } from '../src/noyau/lustrie';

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

function parcours(o: PartieDeLHote) {
  const etat = o.partie.etat;
  function zones() {
    const s = etat();
    return zonesDeLEcran(s, projeter(s, 0, o.lignes, PROJECTION_SANS_BORNE), fenetreADessiner(s), null, null, []);
  }
  function jouer(jeu: Jeu | ResultatDeLAppel) {
    const avant = etat();
    const coup = 'issue' in jeu ? jouerLeResultat(o, jeu, null) : jouerLeJeu(o, jeu, null);
    const refus = coup.resultats.find((r) => r.refus)?.refus;
    if (refus) throw new Error(refus);
    const suite = apres(o, 'issue' in jeu ? undefined : jeu, avant);
    if (suite.refus) throw new Error(suite.refus);
  }
  function avancer(jusqua?: 'marcheDeTerre' | 'port') {
    for (let i = 0; i < 100; i++) {
      const cle = fenetreDuJeu(etat())?.cle;
      if (cle === jusqua) return;
      const z = zones();
      const gestes = [...z['fenetre.gestes'], ...z['groupe.heros'].flatMap((h) => h.elements)]
        .filter((e): e is Bouton => e.type === 'bouton' && 'type' in e.jeu && !e.refus);
      const bouton = gestes.find((x) => x.focus) ?? gestes[0];
      if (!bouton) throw new Error('Aucun geste pour ' + cle);
      jouer(bouton.jeu);
    }
    throw new Error('Le voyage ne se termine pas.');
  }
  function choisir(id: string) {
    avancer();
    const c = cycle(o).commandes.find((x) => !x.refus && (x.id.startsWith(id) || x.destination === id));
    if (!c) throw new Error('Commande indisponible ' + id + ' · ' + (cycle(o).commandes.find((x) => x.id === id)?.refus ?? cycle(o).objectif));
    jouer(c.jouer());
  }
  function decision(valeur: true | 'acheter') {
    const bouton = zones()['fenetre.reglages'].flatMap((e) => e.type === 'choix' ? e.valeurs : [])
      .find((b) => !b.refus && 'type' in b.jeu && b.jeu.args[2] === valeur);
    if (!bouton) throw new Error('Décision indisponible ' + valeur);
    jouer(bouton.jeu);
  }
  return { avancer, choisir, jouer, decision };
}

function halle() {
  const o = ouvrir(2);
  const etat = o.partie.etat;
  const { avancer, choisir, jouer, decision } = parcours(o);
  try {
    for (const id of ['pyramides-des-lianes', NOM_DE_VERBE.entrerAuSite, 'fouille/', NOM_DE_VERBE.quitterLeSite, 'swamp-town']) choisir(id);
    avancer();
    jouer(o.partie.jouerLeFlowDeScene({ label: 'Avance du marchand', flow: flowFromEffects([effetDArgentDuGroupe({ gold: 100 })]) }));
    choisir(NOM_DE_VERBE.ouvrirLeMarche);
    avancer('marcheDeTerre');
    const bois = 'bois-terre';
    const offre = marcheEnVue(etat(), etat().catalogue)?.offres.find((e) => e.id === bois);
    if (!offre) throw new Error('Bois absent de la halle.');
    jouer({ type: offre.acheter.geste.verbe, args: offre.acheter.geste.args });
    jouer({ type: NOM_DE_VERBE.fenetreChoisir, args: ['marcheDeTerre', 'encombrement', 20] });
    const achat = sauvegarde(o);
    decision(true);
    decision('acheter');
    avancer('marcheDeTerre');
    const lots = marcheEnVue(etat(), etat().catalogue)?.cargaison.flatMap((c) => c.lots);
    if (!lots?.some((l) => l.cargo === offre.id && l.enc === 20 && !l.vendre.refus)) throw new Error('Lot de bois non vendable.');
    const vente = sauvegarde(o);
    return { achat, vente };
  } finally { o.partie.fermer(); }
}

/** À la fondation, la cogue est à quai et le marché maritime du comptoir est accessible. */
function port() {
  const o = ouvrir(2);
  const { avancer, choisir } = parcours(o);
  try {
    choisir(NOM_DE_VERBE.ouvrirLePort);
    avancer('port');
    return sauvegarde(o);
  } finally { o.partie.fermer(); }
}

if (import.meta.main) process.stdout.write(JSON.stringify({ ...halle(), port: port() }));
