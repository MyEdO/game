/** La campagne du comptoir (MyEdO/game#6497, #6504, #6506, #6509). Les choix du trajet,
 * du marché et de la fouille restent ceux de la partie. Aucune progression parallèle à la sauvegarde. */
import { libelleDuMode } from '../../src/hote/ecran/carte';
import type { Jeu, Ligne } from '../../src/hote/elements';
import { jouerLeJeu, jouerLeResultat, refusDesResultats, type PartieDeLHote } from '../../src/hote/jouerLeJeu';
import { NOM_DE_VERBE } from '../../src/hote/verbes.generated';
import {
  COND,
  devisDeTrajet,
  encumbrancePenalties,
  flowFromEffects,
  gesteDuRepos,
  hasCondition,
  refusDeSoins,
  domainesEnVue,
  echoppesAchetables,
  echoppesDuLieu,
  fenetreDuJeu,
  formatMoney,
  interludeEnVue,
  isOutOfAction,
  lieuDuGroupe,
  marchandEnVue,
  nomEnVue,
  poursuitesEnVue,
  refusDeLaBoutique,
  refusDuMarche,
  refusDuPort,
  trajetsDepuis,
  vehiculeAuPas,
  vivresAssuresParmi,
  type ResultatDeLAppel,
  humanizeRefus,
} from '../../src/noyau';
import { COLONIE, RELAIS_DU_COMPTOIR, SALLE_DU_COMPTOIR } from './cote';
import { recrues } from './colons';
import { ouvrirLInterlude, RUINE } from './partie';
import { DEFI_DU_MAITRE, pillage } from './pillage';

/** Ce qui nourrit la compagnie en route, tant que rien ne l'assure. Lustria 88 l.62-68 */
const conseilDeVivres = (s: Etat): string => (vivresAssuresParmi(s.party) ? ''
  : ' Avant une expédition, l’activité « Rationnement » nourrit toute la compagnie en route. Sinon, achetez des rations au Relais.');

const enConvalescence = (s: Etat) => s.party.every((h) => isOutOfAction(h, s.catalogue));

type Etat = ReturnType<PartieDeLHote['partie']['etat']>;
interface Commande {
  id: string;
  titre: string;
  destination?: string;
  refus: string | null;
  jouer: () => Jeu | ResultatDeLAppel;
}
type Issue = 'victoire' | 'defaite' | null;
interface Cycle {
  objectif: string;
  aide: string;
  issue: Issue;
  commandes: Commande[];
}

/** Reprendre à vitesse nulle relance le même récit d’immobilisation (LDB 51 l.193).
 * Le devis et le voyage lisent tous deux la marche du groupe. Les soins, la nuit et la fiche
 * (donner ou poser un objet, LDB 61 l.35-40) gardent les refus de leurs gestes respectifs. */
function halte(s: Etat): Commande[] {
  const plan = s.travelPlan;
  if (!plan?.interrupted) return [];
  const route = s.worldMap?.routes.find((r) => r.id === plan.routeId);
  const bloque = route && !plan.sea && !plan.river && !plan.air &&
    devisDeTrajet(s, 'groupe', route, plan.fromPlaceId, plan.mode, { allure: vehiculeAuPas(plan, s.catalogue) ? undefined : plan.allure }).kmh <= 0;
  const reprise: Commande = {
    id: NOM_DE_VERBE.reprendreLeVoyage, titre: 'Reprendre le voyage',
    refus: bloque ? 'Le groupe ne peut pas encore avancer.' : null,
    jouer: () => ({ type: NOM_DE_VERBE.reprendreLeVoyage, args: [] }),
  };
  if (!bloque) return [reprise];
  const repos = gesteDuRepos(s);
  return [
    { id: repos.geste.verbe, titre: 'Faire halte pour la nuit', refus: humanizeRefus(repos.refus, s.catalogue), jouer: () => ({ type: repos.geste.verbe, args: repos.geste.args }) },
    { id: NOM_DE_VERBE.ouvrirLeMedecin, titre: 'Soigner les blessés', refus: humanizeRefus(refusDeSoins(s)), jouer: () => ({ type: NOM_DE_VERBE.ouvrirLeMedecin, args: [] }) },
    ...s.party.filter((h) => !h.dead).map((h) => ({
      id: 'inventaire/' + h.id, titre: 'Inventaire · ' + (nomEnVue(s, h.id) ?? h.id), refus: null,
      jouer: () => ({ fiche: { porteur: h.id } }),
    })),
    reprise,
  ];
}

function commandes(o: PartieDeLHote, s: Etat, comptoir?: ReturnType<typeof domainesEnVue>[number]): Commande[] {
  const appel = (type: string, titre: string, refus: string | null = null): Commande =>
    ({ id: type, titre, refus, jouer: () => ({ type, args: [] }) });
  if (s.travelPlan) return halte(s);
  const ici = lieuDuGroupe(s);
  if (!ici || !s.worldMap) return [];
  const offres: Commande[] = pillage(o);
  if (s.site || poursuitesEnVue(s).length) return offres;
  if (ici.id === COLONIE) {
    offres.push(...recrues(o));
    if (s.party.every((h) => h.dead)) return offres;
    if (enConvalescence(s)) {
      offres.push({ id: 'convalescence', titre: 'Semaine de convalescence', refus: null, jouer: () => ouvrirLInterlude(o) });
      return offres;
    }
    const sorte: string = SALLE_DU_COMPTOIR;
    const bati = ici.services?.find((sv) => sv.kind.id === sorte);
    const salle = bati && comptoir?.etablissements.find((e) => e.id === bati.id);
    if (salle) for (const h of s.party.filter((m) => !m.dead)) {
      offres.push({
        id: 'progression/' + h.id, titre: salle.nom + ' · ' + (nomEnVue(s, h.id) ?? h.id),
        refus: salle.vacant ? 'La salle d’armes est vacante.' : humanizeRefus(salle.refus, s.catalogue),
        jouer: () => ({ fiche: { porteur: h.id } }),
      });
    }
  }
  const rayons = new Map(echoppesAchetables(s).map(({ echoppe, offre }) => [echoppe.id, offre.label]));
  for (const e of echoppesDuLieu(s)) {
    const rayon = rayons.get(e.id);
    offres.push({
      id: 'boutique/' + e.id, titre: rayon ? `${e.label} · ${rayon}` : ici.id === COLONIE ? e.label : 'Vendre le butin · ' + e.label,
      refus: humanizeRefus(refusDeLaBoutique(s, e.id)), jouer: () => ({ type: NOM_DE_VERBE.ouvrirLaBoutique, args: [e.id] }),
    });
  }
  if (ici.market) offres.push(appel(NOM_DE_VERBE.ouvrirLeMarche, 'Marché de terre', humanizeRefus(refusDuMarche(s))));
  if (ici.port) offres.push(appel(NOM_DE_VERBE.ouvrirLePort, 'Marché du port', humanizeRefus(refusDuPort(s))));
  if (ici.services?.length) offres.push(appel(NOM_DE_VERBE.ouvrirLeLieu, 'Services du lieu'));
  for (const trajet of trajetsDepuis(s, s.worldMap, ici)) {
    for (const m of trajet.modes) {
      offres.push({
        id: 'depart/' + trajet.route + '/' + m.mode.id + (m.allure ? '/' + m.allure : '') + (m.rythme ? '/' + m.rythme : ''), destination: trajet.destination,
        titre: trajet.vers + ' · ' + libelleDuMode(m, s.catalogue),
        refus: humanizeRefus(m.refus, s.catalogue), jouer: () => ({ type: m.geste.verbe, args: m.geste.args }),
      });
    }
  }
  return offres;
}

/** Les quêtes du comptoir (#6509) suivent les décisions encore ouvertes, y compris à la reprise.
 * Le montant gaspillé et les possibilités de dépôt viennent du devis de clôture (LDB 23 l.168, l.189). */
function queteDeSemaine(s: Etat): [string, string] {
  const retour = Object.keys(s.sitesVisites).length > 0;
  if (s.interlude?.phase === 'tirage') return [
    retour ? 'De retour au comptoir' : 'La première semaine',
    'Résolvez les événements de la région et de chaque héros. Vous pourrez ensuite employer la semaine à bâtir ou à préparer une expédition.',
  ];
  if (s.interlude?.phase === 'achats') return [
    'Préparer les provisions', 'Consultez les échoppes pour ravitailler la compagnie, puis passez aux activités.',
  ];
  const vue = interludeEnVue(s);
  if (!vue) return [
    'Terminer l’activité en cours',
    'Résolvez les choix et les jets de cette activité. Vous retrouverez ensuite la liste des héros et leurs activités restantes.',
  ];
  const or = vue.gaspille;
  const perte = or ? ' À la clôture, la compagnie perdra ' + formatMoney(or) + '.' : '';
  const planque = vue.heros.find(({ depot }) => depot && !depot.refus && depot.max >= depot.pas &&
    depot.genres.some((g) => g.valeur === 'planque' && !g.refus));
  const actif = vue.heros.find((h) => h.restantes && h.pratiquer);
  if (actif?.pratiquer) return [
    'Confier une activité à ' + actif.nom,
    (humanizeRefus(actif.pratiquer.refus, s.catalogue) ?? 'Validez avec « ' + actif.pratiquer.libelle + ' », puis passez au héros suivant.') + perte,
  ];
  if (or && planque) return [
    'Mettre l’or à l’abri',
    'À la clôture, la compagnie perdra ' + formatMoney(or) + '. Pour ' + planque.nom + ', choisissez « Planquer » dans Dépôt, indiquez le montant en sous de cuivre et validez. Une cache peut être découverte.',
  ];
  const prochain = vue.heros.find((h) => h.restantes > 0);
  if (!prochain) return ['Clore la semaine', 'Les activités sont terminées. Clôturez l’interlude pour retrouver la carte.' + perte];
  const relais: string = RELAIS_DU_COMPTOIR;
  const bati = lieuDuGroupe(s)?.services?.some((sv) => sv.kind.id === relais);
  const construire = prochain.composition.find((c) => c.axe === 'activite')?.valeurs.some((v) =>
    v.geste.args[2] === 'batir-au-comptoir' && !v.refus);
  const conseil = retour || bati || !construire ? 'Utilisez Construction pour agrandir la colonie ou Déforestation pour refaire le stock de bois.'
    : 'Bâtissez un relais avec « Bâtir un établissement » pour recruter et acheter des rations.';
  return ['Développer la colonie', 'Choisissez une activité pour ' + prochain.nom + '. ' + conseil + conseilDeVivres(s) + perte];
}

/** Lustria 86 l.64, Lustria 87 l.15. Les paliers appliqués viennent de la croissance du lieu, y compris le mécénat.
 * La perte d'une structure, même la dernière, n'est pas la ruine de la colonie. */
export function cycle(o: PartieDeLHote): Cycle {
  const s = o.partie.etat();
  if (s.flags[RUINE]) return {
    issue: 'defaite', objectif: 'Défaite · La colonie est détruite',
    aide: 'La ruine annoncée a emporté tous les établissements. Fondez une nouvelle colonie.', commandes: [],
  };
  const comptoir = domainesEnVue(s).find((d) => d.id === COLONIE);
  const etablie = (comptoir?.taille ?? 0) >= 2 && (comptoir?.richesse ?? 0) >= 2;
  const fenetre = fenetreDuJeu(s)?.cle;
  const libres = !fenetre && !s.battle && s.mode === 'exploration';
  const actions = libres ? commandes(o, s, comptoir) : [];
  const ici = lieuDuGroupe(s);
  // L’établissement dure au-delà de la victoire. En expédition, le titre guide de nouveau le joueur.
  const annoncer = etablie && ici?.id === COLONIE && !s.travelPlan && !s.travelRecap &&
    (libres || fenetre === 'interlude');
  const etape = (objectif: string, aide: string): Cycle => ({
    objectif: annoncer ? 'Victoire · Colonie établie' : objectif,
    aide: (comptoir?.colonie?.ruine ? 'La colonie sera détruite au prochain interlude si la menace subsiste. ' : '') + aide,
    issue: etablie ? 'victoire' : null, commandes: actions,
  });
  if (s.partyWiped) return ici ? etape('Déroute', 'Plus personne ne tient debout. Continuez pour reprendre sur place.')
    : etape('Déroute sur la route', 'La compagnie ne peut plus avancer. Continuez pour rapatrier les colons au comptoir.');
  if (s.interlude) return etape(...queteDeSemaine(s));
  if (s.travelRecap?.status === 'arrived') return etape('Arrivée à destination', s.travelRecap.arrivee === COLONIE
    ? 'Lisez le récit du retour puis continuez pour ouvrir une semaine au comptoir.'
    : 'Lisez le récit du voyage puis continuez pour explorer les lieux.');
  if (s.travelPlan?.interrupted) {
    if (fenetre) return etape('Voyage interrompu', 'Répondez à la fenêtre ouverte. La route reprend ensuite.');
    if (s.travelRecap?.status === 'stalled' || actions.some((a) => a.id === NOM_DE_VERBE.reprendreLeVoyage && a.refus)) {
      const surcharge = s.party.find((h) => !h.dead && encumbrancePenalties(h, s.catalogue).immobile);
      if (surcharge) return etape('Alléger la charge', 'Ouvrez l’inventaire de ' + nomEnVue(s, surcharge.id) + ' et choisissez un objet à donner ou à poser au sol.');
      const tombe = s.party.find((h) => !h.dead && hasCondition(h, COND.inconscient, s.catalogue));
      const cause = tombe ? nomEnVue(s, tombe.id) + ' est inconscient. ' : '';
      return etape('Groupe immobilisé', cause + 'Faites halte pour la nuit ou soignez les blessés. Reprenez la route quand le groupe peut marcher.');
    }
    return etape('Reprendre le voyage', 'La route est libre. Sélectionnez « Reprendre le voyage » pour continuer.');
  }
  if (s.travelPlan || s.travelRecap) return etape('Traverser la côte', 'Suivez les étapes du trajet. Vérifiez les provisions et choisissez votre marche avant de poursuivre.');
  if (poursuitesEnVue(s).length) return etape('Repousser les poursuivants', 'Choisissez un héros pour protéger la compagnie avant de repartir.');
  if (s.site) {
    const offre = actions.find((a) => a.id.startsWith('fouille/') && !a.refus);
    if (actions.some((a) => a.id === DEFI_DU_MAITRE && !a.refus)) {
      const choix = offre ? 'Essayez « ' + offre.titre + ' » ou affrontez le maître du site.' : 'Affrontez le maître du site ou quittez les lieux.';
      return etape('Franchir les défenses', choix + ' Une fois la voie libre, choisissez un héros pour fouiller.');
    }
    if (!offre && libres) return etape('Quitter le site', 'Aucune fouille disponible. Quittez le site pour rallier un port ou rentrer à la colonie.');
    return etape('Fouiller les ruines', 'Choisissez une fouille et le héros qui la tentera. Quittez ensuite le site pour vendre vos trouvailles dans un port.');
  }
  if (ici?.site) {
    const port = s.worldMap?.places.find((p) => p.port && p.id !== COLONIE && actions.some((a) => a.destination === p.id && !a.refus));
    if (s.sitesVisites[ici.id] && port) return etape('Rejoindre un port', 'Sélectionnez ' + port.label + ' sur la carte pour y vendre le butin ou rentrez directement au comptoir.');
    return etape('Explorer le site', 'Entrez sur le site pour découvrir ses défenses et les fouilles possibles.');
  }
  if (fenetre === 'marchand') {
    const vente = marchandEnVue(s, s.catalogue)?.vente;
    if (vente && !vente.vendre.refus) return etape('Vendre le lot', 'Confirmez la vente pour recevoir ' + formatMoney(vente.total) + '.');
    return etape('Choisir le butin à vendre', 'Sélectionnez les objets d’un héros pour connaître le prix du lot, puis confirmez la vente.');
  }
  if (fenetre === 'marcheDeTerre' || fenetre === 'port') return etape('Négocier la cargaison', 'Comparez les prix du fret. Les objets des héros se vendent en boutique.');
  if (ici && ici.id !== COLONIE) return etape('Faire commerce', 'Vendez vos objets en boutique ou votre cargaison au marché. Sélectionnez ensuite le comptoir sur la carte pour y passer une semaine.');
  if (s.party.every((h) => h.dead)) return etape('Déroute de la compagnie', 'Choisissez une recrue de secours pour prendre la relève au comptoir, même sans relais.');
  if (libres && ici?.id === COLONIE && enConvalescence(s)) return etape('Soigner la compagnie', 'Les survivants sont hors de combat. Passez une semaine au comptoir pour leur permettre de récupérer.');
  if (s.party.some((h) => h.dead)) {
    const releve = actions.find((a) => a.id.startsWith('recruter/'));
    return etape('Reconstituer la compagnie', releve?.refus ?? 'Au relais, choisissez un rôle pour remplacer un compagnon mort.');
  }
  if (etablie) return etape('Poursuivre les expéditions', 'Taille 2 et Richesse 2 atteintes. Ouvrez la carte pour poursuivre les expéditions avec cette compagnie.');
  const site = s.worldMap?.places.find((p) => p.site && actions.some((a) => a.destination === p.id && !a.refus));
  if (site && !Object.keys(s.sitesVisites).length) return etape('Partir en expédition', 'Ouvrez la carte et choisissez un site, par exemple ' + site.label + '. Sélectionnez un trajet pour partir.' + conseilDeVivres(s));
  const taille = (comptoir?.taille ?? 0) < 2 ? ' Il faut cinq structures au total pour atteindre Taille 2.' : '';
  const richesse = (comptoir?.richesse ?? 0) < 2
    ? ' Pour atteindre Richesse 2, comptez trois ports, monuments ou lieux de divertissement au total, ou deux avec un mécène.' : '';
  return etape('Partir en expédition', 'Choisissez un site sur la carte.' + taille + richesse);
}

/** Une seule semaine au retour (#6504). Le récit d'arrivée est acquitté par le joueur avant
 * d'entrer en scène par « Explorer ». La simple consultation des services n'ouvre pas de semaine. */
export function apres(o: PartieDeLHote, _jeu?: Jeu, avant?: Etat): { journal: Ligne[]; refus?: string } {
  const trajet = avant?.travelRecap;
  const etat = o.partie.etat();
  // Déroute hors combat (#4947). Le noyau a purgé le trajet et fermé la campagne.
  // Après acquittement seulement, rentrer dans la scène et déplacer la compagnie sans la recréer.
  if (avant?.partyWiped && !etat.partyWiped && etat.screen === 'menu' && etat.scene && !lieuDuGroupe(etat)) {
    const scene = etat.scene;
    const journal: Ligne[] = [];
    for (const jouer of [
      () => jouerLeResultat(o, o.partie.entrer({ scene }), null),
      () => jouerLeResultat(o, o.partie.jouerLeFlowDeScene({
        label: 'Rapatrier la compagnie au comptoir',
        flow: flowFromEffects([{ type: 'ops', on: 'groupe', ops: [{ op: 'deplacerCompagnie', vers: { lieu: { id: COLONIE } } }] }]),
      }), null),
      () => jouerLeJeu(o, { type: NOM_DE_VERBE.fenetreFermer, args: ['ecranDuLieu'] }, null),
    ]) {
      const coup = jouer();
      journal.push(...coup.journal);
      const refus = refusDesResultats(o, coup.resultats);
      if (refus) return { journal, refus };
    }
    return { journal };
  }
  if (trajet?.status !== 'arrived' || etat.travelRecap || fenetreDuJeu(etat)?.cle !== 'ecranDuLieu') return { journal: [] };
  const entree = jouerLeJeu(o, { type: NOM_DE_VERBE.fenetreFermer, args: ['ecranDuLieu'] }, null);
  const refus = refusDesResultats(o, entree.resultats);
  if (refus) return { journal: entree.journal, refus };
  if (trajet.arrivee !== COLONIE || lieuDuGroupe(o.partie.etat())?.id !== COLONIE) return { journal: entree.journal };
  const semaine = jouerLeResultat(o, ouvrirLInterlude(o), null);
  return { journal: [...entree.journal, ...semaine.journal], refus: refusDesResultats(o, semaine.resultats) ?? undefined };
}
