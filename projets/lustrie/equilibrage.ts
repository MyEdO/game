/** Premier départ de la compagnie de Lustrie (#6507). Les parcours repartent chacun de la même
 * graine, sans sauvegarde. Commande et limites de mesure dans EQUILIBRAGE.md. */
import { NOM_DE_VERBE } from '../../src/hote/verbes.generated';
import type { PartieDeLHote } from '../../src/hote/jouerLeJeu';
import {
  domainesEnVue, isOutOfAction, lieuDuGroupe, marchandEnVue, MINUTES_PER_DAY, poursuitesEnVue,
  preferenceDef, toBrass, totalDesBourses,
} from '../../src/noyau';
import { RATION } from './colons';
import { COLONIE } from './cote';
import { ouvrir } from './partie';
import { pilote } from './pilote.testkit';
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
  const { agir, passer, commande } = pilote(o);
  /** Passe jusqu'à l'immobilisation, au retour à la semaine si `retour`, ou au repos, en reprenant un voyage interrompu. */
  function avancer(retour = false) {
    const arret = () => etat().travelRecap?.status === 'stalled' || (retour && !!etat().interlude);
    passer(arret);
    while (!arret() && etat().travelPlan?.interrupted) {
      agir(commande(NOM_DE_VERBE.reprendreLeVoyage));
      passer(arret);
    }
  }
  function choisir(id: string) {
    agir(commande(id));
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
    agir(commande('boutique/'));
    const marchand = () => marchandEnVue(etat(), etat().catalogue)!;
    const avant = bourse(etat());
    const trouvailles = (auLot: boolean) => marchand().vente.heros.flatMap((h) => h.possessions)
      .filter((p) => p.auLot === auLot && !equipement.has(p.uid) && (p.objet === 'ornements-d-or' || p.objet === 'pierre-de-stele'));
    for (let p = trouvailles(false)[0]; p; p = trouvailles(false)[0]) agir({ type: p.basculer.verbe, args: p.basculer.args });
    const butin = trouvailles(true);
    if (butin.length) {
      const vente = marchand().vente.vendre.geste;
      agir({ type: vente.verbe, args: vente.args });
    }
    const vendu = bourse(etat()) - avant;
    if (vendu !== butin.reduce((n, p) => n + p.nombre * toBrass(p.gain), 0)) throw new Error('Écart sur le prix de vente');
    agir({ type: NOM_DE_VERBE.fenetreFermer, args: ['marchand'] });
    avancer();
    agir(commande(COLONIE));
    avancer(true);
    if (etat().travelRecap?.status === 'stalled') return { ...immobilise('retour'), arrivee, trajet, vendu };
    if (lieuDuGroupe(etat())?.id !== COLONIE) throw new Error('Retour interrompu');
    return { ...base, issue: 'retour', vendu, jours: (etat().gameTime - debut) / MINUTES_PER_DAY, fin: bilan(etat()) };
  } finally { o.partie.fermer(); }
}

/** Imprime le parcours de chaque site sous `nombre` graines à partir de `premiere`, une ligne JSON par partie. */
export function equilibrer(premiere: number, nombre: number) {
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
