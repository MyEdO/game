/** Premier départ de la compagnie de Lustrie (#6507). Les parcours repartent chacun de la même
 * graine, sans sauvegarde. Commande et limites de mesure dans EQUILIBRAGE.md. */
import { NOM_DE_VERBE } from '../../src/hote/verbes.generated';
import { zonesDeLEcran } from '../../src/hote/ecran';
import type { Bouton, Jeu } from '../../src/hote/elements';
import { fenetreADessiner } from '../../src/hote/gestes';
import { jouerLeJeu, jouerLeResultat, type PartieDeLHote } from '../../src/hote/jouerLeJeu';
import { projeter, PROJECTION_SANS_BORNE } from '../../src/hote/projection';
import {
  domainesEnVue, fenetreDuJeu, isOutOfAction, lieuDuGroupe, marchandEnVue, MINUTES_PER_DAY, poursuitesEnVue,
  preferenceDef, toBrass, totalDesBourses, type ResultatDeLAppel,
} from '../../src/noyau';
import { RATION } from './colons';
import { COLONIE } from './cote';
import { apres, cycle } from './cycle';
import { ouvrir } from './partie';
import { jouerLeCombat } from '../../src/hote/combat';
import { choisirSansJoueur } from '../../src/hote/rencontre';

const sites = ['pyramides-des-lianes', 'bassins-de-jade', 'terres-des-cendres'] as const;
type Site = typeof sites[number];
type Etat = ReturnType<PartieDeLHote['partie']['etat']>;
const bourse = (s: Etat) => toBrass(totalDesBourses(s.party));

function bilan(s: Etat) {
  const colonie = domainesEnVue(s).find((d) => d.id === COLONIE);
  return {
    effectif: s.party.length,
    valides: s.party.filter((h) => !isOutOfAction(h, s.catalogue)).length,
    blessures: s.party.reduce((n, h) => n + (h.dead ? 0 : h.wounds.current), 0),
    maximum: s.party.reduce((n, h) => n + h.wounds.max, 0),
    rations: s.party.flatMap((h) => h.items ?? []).filter((i) => i.trappingId === RATION).length,
    bourse: bourse(s), taille: colonie?.taille, richesse: colonie?.richesse,
    structures: colonie?.etablissements.filter((e) => e.niveau !== undefined && !e.vacant).length,
  };
}

function mesurer(graine: number, site: Site) {
  const o = ouvrir(graine);
  const etat = o.partie.etat;
  function jouer(jeu: Jeu | ResultatDeLAppel) {
    const avant = etat();
    const coup = 'issue' in jeu ? jouerLeResultat(o, jeu, null) : jouerLeJeu(o, jeu, null);
    const suite = apres(o, 'issue' in jeu ? undefined : jeu, avant);
    const refus = coup.resultats.find((r) => r.refus)?.refus ?? suite.refus;
    if (refus) throw new Error(refus);
  }
  function avancer(retour = false) {
    for (let i = 0; i < 180; i++) {
      const s = etat();
      if (s.travelRecap?.status === 'stalled' || (retour && s.interlude)) return;
      const fen = fenetreADessiner(s);
      if (!fen) {
        if (!s.travelPlan?.interrupted) return;
        jouer(commande(NOM_DE_VERBE.reprendreLeVoyage));
        continue;
      }
      const z = zonesDeLEcran(s, projeter(s, 0, o.lignes, PROJECTION_SANS_BORNE), fen, null, null, []);
      const boutons = [...z['fenetre.gestes'], ...z['groupe.heros'].flatMap((h) => h.elements)]
        .filter((e): e is Bouton => e.type === 'bouton' && 'type' in e.jeu && !e.refus);
      const reglage = z['fenetre.reglages'].flatMap((e) => e.type === 'choix' || e.type === 'liste' ? e.valeurs : [])
        .find((b) => !b.refus && !b.presse);
      const b = boutons.find((x) => x.focus) ?? boutons[0] ?? reglage;
      if (!b) throw new Error('Choix manuel requis dans ' + fenetreDuJeu(s)?.cle);
      jouer(b.jeu);
    }
    throw new Error('Limite de 180 gestes atteinte dans ' + fenetreDuJeu(etat())?.cle);
  }
  function commande(id: string) {
    const choix = cycle(o).commandes.find((c) => !c.refus && (c.id.startsWith(id) || c.destination === id && c.id.endsWith('/pied')));
    if (!choix) throw new Error('Commande indisponible ' + id);
    return choix.jouer();
  }
  function choisir(id: string) {
    jouer(commande(id));
    avancer();
  }
  try {
    const groupe = etat().party.map((h) => h.career);
    const fondation = bilan(etat());
    avancer();
    const debut = etat().gameTime;
    const depart = bilan(etat());
    const immobilise = (etape: string) => ({
      graine, site, groupe, fondation, depart, issue: 'immobilisation', etape, fin: bilan(etat()),
      jours: (etat().gameTime - debut) / MINUTES_PER_DAY,
    });
    choisir(site);
    if (etat().travelRecap?.status === 'stalled') return immobilise('aller');
    if (lieuDuGroupe(etat())?.id !== site) throw new Error('Voyage interrompu');
    choisir(NOM_DE_VERBE.entrerAuSite);
    const arrivee = bilan(etat());
    const trajet = (etat().gameTime - debut) / MINUTES_PER_DAY;
    const base = { graine, site, groupe, fondation, depart, arrivee, trajet };
    if (site !== 'pyramides-des-lianes') {
      const entree = commande('affronterLeMaitre');
      if (!('issue' in entree)) throw new Error('Rencontre non engagée');
      const { issue, morts, destinDepense } = jouerLeCombat(o, [entree], { choisir: choisirSansJoueur });
      const destin = Object.values(destinDepense).reduce((n, d) => n + d, 0);
      return { ...base, issue, morts: morts.length, destin, fin: bilan(etat()) };
    }
    const equipement = new Set(etat().party.flatMap((h) => h.items ?? []).map((i) => i.uid));
    choisir('fouille/excaver-la-pyramide/');
    if (poursuitesEnVue(etat()).length) choisir('fouille/fuir-la-patrouille/');
    choisir(NOM_DE_VERBE.quitterLeSite);
    choisir('swamp-town');
    if (etat().travelRecap?.status === 'stalled') return { ...immobilise('port'), arrivee, trajet };
    jouer(commande('boutique/'));
    const marchand = () => marchandEnVue(etat(), etat().catalogue)!;
    const avant = bourse(etat());
    const butin = marchand().vente.heros.flatMap((h) => h.possessions)
      .filter((p) => !equipement.has(p.uid) && (p.objet === 'ornements-d-or' || p.objet === 'pierre-de-stele'));
    for (const p of butin) jouer({ type: p.basculer.verbe, args: p.basculer.args });
    if (butin.length) {
      const vente = marchand().vente.vendre.geste;
      jouer({ type: vente.verbe, args: vente.args });
    }
    const vendu = bourse(etat()) - avant;
    if (vendu !== butin.reduce((n, p) => n + toBrass(p.gain), 0)) throw new Error('Écart sur le prix de vente');
    jouer({ type: NOM_DE_VERBE.fenetreFermer, args: ['marchand'] });
    avancer();
    jouer(commande(COLONIE));
    avancer(true);
    if (etat().travelRecap?.status === 'stalled') return { ...immobilise('retour'), arrivee, trajet, vendu };
    if (lieuDuGroupe(etat())?.id !== COLONIE) throw new Error('Retour interrompu');
    return { ...base, issue: 'retour', vendu, jours: (etat().gameTime - debut) / MINUTES_PER_DAY, fin: bilan(etat()) };
  } finally { o.partie.fermer(); }
}

if (import.meta.main) {
  const premiere = Number(process.argv[2] ?? 1);
  const nombre = Number(process.argv[3] ?? 16);
  if (!Number.isSafeInteger(premiere) || !Number.isSafeInteger(nombre) || nombre < 1) throw new Error('Graine et nombre de parties entiers attendus');
  const cadence = preferenceDef('combat-cadence')!;
  const ancienne = cadence.get();
  try {
    cadence.set('auto');
    for (let i = 0; i < nombre; i++) for (const site of sites) {
      const graine = premiere + i;
      try {
        console.log(JSON.stringify(mesurer(graine, site)));
      } catch (e) {
        console.log(JSON.stringify({ graine, site, erreur: e instanceof Error ? e.message : String(e) }));
        process.exitCode = 1;
      }
    }
  } finally { cadence.set(ancienne); }
}
