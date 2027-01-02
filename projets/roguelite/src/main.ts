/** La partie de Grisefosse, ses vues et ses gestes de jeu. MyEdO/game#5236 */
import * as J from './jeu';
import {
  coeurDeLaPartie,
  JEU_DU_ROGUELITE,
  humanizeRefus,
  voiesTentables,
  type SujetDuJet,
  poserLesPreferences,
  reprendreLePilotage,
} from './noyau';
import { charger, effacer, mettreAJour, sauver, stockage } from './sauvegarde';
import type { Vignette } from '../../../hotes/ancien/compositionDAventure';
import { VIGNETTE_DE_SALLE } from './vignettes';
import { apresLaPeinture, monterLAventure, toast } from '../../../hotes/ancien/pageDAventure';
import { taille } from './ui/ecran';
import { EMPLACEMENTS, panneauDeService, type Emplacement } from './ui/services';
import {
  ecranDeLExpedition,
  ecranDuHameau,
  ecranDuPremierLancement,
  NOM_DE_SALLE,
  recitEnCarton,
  recommencerEnCarton,
  routeDeLaSalle,
  type ChoixDeSalle,
} from './ui/lieux';
import { CARACS_DU_PROFIL, ONGLETS, ecranDuHeros, type Onglet } from './ui/fiche';
import { ouvrirLeCombatDeSalle, revoirLeCombat } from './ui/combat';
import { pluriel } from '../../../src/i18n';

type Panneau = { type: 'batiment'; id: J.IdEtablissement } | { type: 'heros'; id: string; onglet: Onglet | null } | { type: 'depart'; dest: string; choix: Set<string> } | { type: 'chronique' };
let etat: J.PartieDuRoguelite;
/** Le premier lancement montre le carton des règles, puis ouvre derrière lui la partie `etat`. #7810 */
let avantLaPartie = false;
let panneau: Panneau | null = null;
type Recit = { type: 'recit'; recit: J.RecitDeSalle; ruban: string; vignette: Vignette; surTitre: string; destination: string };
let ouvert: Recit | { type: 'reset'; coeur: J.Coeur; aGarder: boolean } | null = null;
/** Le récit de la dernière salle de l'expédition en cours, qu'on rouvre pour relire ses lignes et revoir son combat. */
let derniereSalle: Recit | null = null;
/** Le héros que servent la forge, l'hospice et la salle d'armes. */
let client: string | null = null;
/** L'emplacement ouvert à la forge. */
let emplacement: Emplacement = 'main';
let congediement: string | null = null;
/** L'action de la salle ouverte qui attend son héros (son soigneur, puis son blessé) au socle. */
let choixDAction: ChoixDeSalle | null = null;
let rendre: ReturnType<typeof monterLAventure>;

/** Joue un geste du hameau : son refus, sinon les lignes qu'il a portées à la chronique, se disent en toast. */
function agir(f: () => string | null | void) {
  const avant = etat.journal[0];
  const err = f();
  sauver(etat);
  rendre();
  const fin = etat.journal.indexOf(avant);
  toast(err || etat.journal.slice(0, fin < 0 ? undefined : fin).reverse().join(' ') || null);
}

/** La salle courante, lue avant qu'elle se joue : l'action ou le combat peut ramener le groupe au hameau. */
function salleCourante() {
  const x = etat.expedition!;
  return { type: x.salles[x.index].type, route: routeDeLaSalle(etat), destination: x.destination };
}

/** Le carton du `recit` de la `salle` : sa route, dite franchie quand le récit l'a franchie. */
const recitDeLaSalle = (recit: J.RecitDeSalle, { type, route, destination }: ReturnType<typeof salleCourante>): Recit =>
  ({ type: 'recit', recit, ruban: NOM_DE_SALLE[type], vignette: VIGNETTE_DE_SALLE[type], surTitre: recit.franchie ? `${route} franchie` : route, destination });

/** Joue l'action choisie dans la salle ouverte (`J.agirDansLaSalle`) et raconte son récit en carton ; son refus, en
 *  toast. La salle, sa route et son rang se lisent avant l'action, qui peut ramener le groupe au hameau. Le combat
 *  qu'une épreuve ratée déclenche se livre ensuite, par « Combattre » au carton (`avancer`). */
function raconterLAction(action: J.ActionDeSalle, herosId?: string, voie?: SujetDuJet) {
  const salle = salleCourante();
  const r = J.agirDansLaSalle(etat, action, herosId, voie);
  if (typeof r === 'string') return toast(r);
  choixDAction = null;
  sauver(etat);
  derniereSalle = recitDeLaSalle(r, salle);
  ouvert = derniereSalle;
  rendre();
}

/** Sauve la partie et raconte en carton le `recit` de la `salle`, lue avant qu'elle se joue. */
function raconterLaSalle(recit: J.RecitDeSalle, salle: ReturnType<typeof salleCourante>) {
  sauver(etat);
  derniereSalle = recitDeLaSalle(recit, salle);
  ouvert = derniereSalle;
  rendre();
}

/** Ouvre l'écran du `combat` de la `salle` courante, entré ou repris (`J.combatRepris`), qui raconte la salle soldée. */
const combattreDansLaSalle = (combat: Parameters<typeof ouvrirLeCombatDeSalle>[1], salle: ReturnType<typeof salleCourante>) =>
  ouvrirLeCombatDeSalle(etat, combat, (recit) => raconterLaSalle(recit, salle));

/** La fiche ouverte, plein écran ; ou le panneau du service ouvert, posé sur le lieu (hameau, ou salle de l'expédition). */
const ficheOuverte = () => (panneau?.type === 'heros' ? ecranDuHeros({ e: etat, congediement }, panneau.id, panneau.onglet) : '');
function serviceOuvert() {
  if (!panneau || panneau.type === 'heros') return null;
  const ctx = { e: etat, client, emplacement, dest: panneau.type === 'depart' ? panneau.dest : null, choix: panneau.type === 'depart' ? panneau.choix : new Set<string>(), congediement };
  return panneauDeService(ctx, panneau.type === 'batiment' ? panneau.id : panneau.type);
}

// ─── Écrans ─────────────────────────────────────────────────────────────────────────────────────────────────

const vueDuCarton = () => (!ouvert ? '' : ouvert.type === 'reset' ? recommencerEnCarton(ouvert.coeur, ouvert.aGarder) : recitEnCarton(ouvert.recit, ouvert, J.herosDuGroupe(etat)));

function vue() {
  const carton = vueDuCarton();
  if (avantLaPartie && carton) return ecranDuPremierLancement(carton);
  return etat.expedition ? ecranDeLExpedition(etat, ficheOuverte(), serviceOuvert(), carton, choixDAction, !!derniereSalle) : ecranDuHameau(etat, ficheOuverte(), serviceOuvert(), carton);
}

// ─── Gestes ─────────────────────────────────────────────────────────────────────────────────────────────────

/** L'écran ouvert, constaté par son drapeau de fait (`J.faitDeLEcran`), puis rendu. */
function voir(ecran: J.EcranDeQuete) {
  toast(J.constater(etat, J.faitDeLEcran(ecran)));
  sauver(etat);
  rendre();
}

const basculer = (p: Panneau) => {
  const meme = !!panneau && panneau.type === p.type && (!('id' in p) || ('id' in panneau && panneau.id === p.id));
  panneau = meme ? null : p;
  congediement = null;
  rendre();
};

/** La partie neuve, sous le `coeur` choisi, à défaut celui du jeu. */
function ouvrirUnePartie(coeur?: J.Coeur) {
  etat = J.nouvellePartie(Date.now() % 100000, coeur);
  avantLaPartie = false;
}

/** Rouvre la partie sauvegardée, ou montre le carton de « Recommencer » sans partie à garder, où le joueur choisit le
 *  cœur de sa partie avant d'y jouer, rien n'étant sauvegardé avant (MyEdO/game#7000) ; la partie neuve s'ouvre derrière
 *  lui, sous le cœur de règles du jeu. Branche les gestes de l’hôte ; une partie rouverte en plein combat rouvre
 *  l'écran de ce combat (`J.combatRepris`). */
export async function demarrer(): Promise<void> {
  const miseAJour = mettreAJour();
  if (miseAJour) await miseAJour;
  const sauvee = charger();
  if (sauvee) etat = sauvee;
  else {
    avantLaPartie = true;
    ouvert = { type: 'reset', coeur: JEU_DU_ROGUELITE.composition.coeur, aGarder: false };
  }
  rendre = monterLAventure({
    taille, partie: () => etat.session.partie, tutorielEnCours: () => J.tutorielEnCours(etat), vue, cartonOuvert: () => !!ouvert,
    catalogue: {
      batiments: J.ETABLISSEMENTS.map((b) => b.id), onglets: ONGLETS, emplacements: EMPLACEMENTS,
      caracteristiques: CARACS_DU_PROFIL, soins: J.TARIFS_DE_L_HOSPICE, rangs: J.RANGS, actions: { ...J.ACTIONS_A_JET, passer: true, reposer: true },
    },
    echapper: () => {
      if (ouvert?.type === 'reset' && ouvert.aGarder) { ouvert = null; return rendre(); }
      if (panneau) { panneau = null; rendre(); }
    },
    preferences: { poser: () => poserLesPreferences(stockage()), rendre: reprendreLePilotage },
    gestes: {
      batiment(id, cible) {
        if (cible) client = cible;
        panneau = { type: 'batiment', id };
        congediement = null;
        return voir(id);
      },
      heros(id, onglet) { return basculer({ type: 'heros', id, onglet }); },
      onglet(onglet) { if (panneau?.type === 'heros') panneau = { ...panneau, onglet }; return rendre(); },
      chronique() { panneau = { type: 'chronique' }; return rendre(); },
      'ouvrir-depart'() { panneau = { type: 'batiment', id: 'cartographe' }; return voir('cartographe'); },
      'fermer-panneau'() { panneau = null; congediement = null; return rendre(); },
      ameliorer(id) { return agir(() => J.ameliorer(etat, id)); },
      recruter(indice) { return agir(() => J.recruter(etat, indice)); },
      larmes(id) { client = id; return agir(() => J.prierLesLarmes(etat, id)); },
      hospice(id, soin) { client = id; return agir(() => J.confierALHospice(etat, id, soin)); },
      client(id) { client = id; return rendre(); },
      emplacement(choix) { emplacement = choix; return rendre(); },
      arme(id, cle) { return agir(() => J.acheterUneArme(etat, id, cle)); },
      armure(id, cle) { return agir(() => J.acheterUneArmure(etat, id, cle)); },
      provision(id, cle) { client = id; return agir(() => J.acheterUneProvision(etat, id, cle)); },
      pas(id, cible) {
        return agir(() => { const r = J.acheterUnPas(etat, id, cible); return [r.fois ? `+${r.fois} Augmentation${pluriel(r.fois)} pour ${r.cout} PX.` : '', r.refus ?? ''].filter(Boolean).join(' '); });
      },
      plan(id) {
        return agir(() => {
          const h = etat.roster.find((x) => x.c.id === id);
          if (!h) return 'Héros introuvable.';
          const r = J.suivreLePlanDuHeros(etat, id);
          const pris = r.achats.map((x) => (x.genre === 'carac' || x.genre === 'competence' ? `${x.label} +${x.points}` : x.label));
          return [pris.length ? `Pris : ${pris.join(', ')} (${r.cout} PX).` : '', r.refusDObjet ?? '', typeof r.refus === 'string' ? r.refus : humanizeRefus(r.refus, etat.etat.catalogue) ?? ''].filter(Boolean).join(' ');
        });
      },
      sort(id, cle) { return agir(() => J.acheter(etat, id, { genre: 'sort', id: cle })); },
      niveau(id) { return agir(() => J.acheter(etat, id, { genre: 'niveau' })); },
      talent(id, indice) {
        const h = etat.roster.find((x) => x.c.id === id);
        const ref = h && J.offresDeCarriere(etat, h).talents[indice]?.ref;
        return ref ? agir(() => J.acheter(etat, id, { genre: 'talent', ref })) : undefined;
      },
      utiliser(id, cle) { const ligne = J.utiliserUneProvision(etat, id, cle); sauver(etat); rendre(); return toast(ligne); },
      relever(id) { const ligne = J.seRelever(etat, id); sauver(etat); rendre(); return toast(ligne); },
      prier(id, cle) { const ligne = J.prier(etat, id, cle); sauver(etat); rendre(); return toast(ligne); },
      congedier(id) { congediement = id; return rendre(); },
      'congedier-non'() { congediement = null; return rendre(); },
      'congedier-ok'(id) {
        congediement = null; if (panneau?.type === 'heros') panneau = null; if (client === id) client = null; return agir(() => J.congedier(etat, id));
      },
      preparer(id) {
        // Le groupe proposé : les quatre héros disponibles les moins blessés.
        const etat_ = (h: J.Heros) => h.c.wounds.current / Math.max(1, h.c.wounds.max);
        const proposes = etat.roster.filter(J.disponible).sort((a, b) => etat_(b) - etat_(a)).slice(0, J.TAILLE_DU_GROUPE);
        panneau = { type: 'depart', dest: id, choix: new Set(proposes.map((h) => h.c.id)) };
        return voir('depart');
      },
      choisir(id) {
        if (panneau?.type !== 'depart') return;
        if (panneau.choix.has(id)) panneau.choix.delete(id);
        else if (panneau.choix.size >= J.TAILLE_DU_GROUPE) return toast('Quatre héros au plus : laissez d’abord quelqu’un au hameau.');
        else panneau.choix.add(id);
        return rendre();
      },
      rang(id, rang) { J.placer(etat, id, rang); sauver(etat); return rendre(); },
      consigne(id, consigne) { J.consigner(etat, id, consigne); sauver(etat); return rendre(); },
      partir() {
        if (panneau?.type !== 'depart') return;
        const p = panneau;
        panneau = null;
        derniereSalle = null;
        return agir(() => J.partir(etat, p.dest, [...p.choix]));
      },
      avancer() {
        if (!etat.expedition) return;
        panneau = null;
        ouvert = null;
        choixDAction = null;
        const salle = salleCourante();
        const r = J.avancer(etat);
        if (!r) { sauver(etat); return rendre(); }
        if (!('solder' in r)) return raconterLaSalle(r, salle);
        rendre();
        return combattreDansLaSalle(r, salle);
      },
      action(action) {
        if (action === 'passer' || action === 'reposer') return raconterLAction(action);
        choixDAction = choixDAction?.action === action ? null : { action };
        return rendre();
      },
      soigneur(id) {
        choixDAction = choixDAction?.action === 'soigner' && choixDAction.soigneur === id ? null : { action: 'soigner', soigneur: id };
        return rendre();
      },
      tenter(id) {
        if (!choixDAction) return;
        if (choixDAction.action !== 'soigner') {
          const { action } = choixDAction;
          const h = J.herosDuGroupe(etat).find((g) => g.c.id === id);
          if (!h || J.refusDAction(etat, h, action) || voiesTentables(h.c, J.ACTIONS_A_JET[action].epreuve.flux).length < 2) return raconterLAction(action, id);
          choixDAction = { action, heros: id };
          return rendre();
        }
        const r = J.soignerEnRoute(etat, choixDAction.soigneur, id);
        if (typeof r === 'string') return toast(r);
        choixDAction = null;
        sauver(etat);
        ouvert = { type: 'recit', recit: r, ruban: J.SOIN_EN_ROUTE.libelle, vignette: VIGNETTE_DE_SALLE.camp, surTitre: J.destinationCourante(etat)!.nom, destination: etat.expedition!.destination };
        return rendre();
      },
      voie(id, indice) {
        const h = J.herosDuGroupe(etat).find((g) => g.c.id === id);
        if (!choixDAction || choixDAction.action === 'soigner' || !h) return;
        return raconterLAction(choixDAction.action, id, voiesTentables(h.c, J.ACTIONS_A_JET[choixDAction.action].epreuve.flux)[indice]);
      },
      revoir() {
        if (ouvert?.type !== 'recit' || !ouvert.recit.combat) return;
        const m = ouvert;
        const { combat } = ouvert.recit;
        ouvert = null; rendre();
        return revoirLeCombat(combat, () => { ouvert = m; rendre(); });
      },
      rentrer() {
        if (!etat.expedition) return;
        panneau = null;
        choixDAction = null;
        const destination = etat.expedition.destination;
        const surTitre = J.destinationCourante(etat)!.nom;
        const lignes = J.rentrer(etat, false);
        sauver(etat);
        ouvert = { type: 'recit', recit: { titre: 'Retour au hameau', lignes }, ruban: 'Retour', vignette: 'retour', surTitre, destination };
        return rendre();
      },
      attendre() { return agir(() => J.attendreUneSemaine(etat)); },
      fermer() { ouvert = null; return rendre(); },
      relire() { if (derniereSalle) ouvert = derniereSalle; return rendre(); },
      reset(coeur) { ouvert = { type: 'reset', coeur: coeur ?? coeurDeLaPartie(etat.etat.catalogue), aGarder: ouvert?.type === 'reset' ? ouvert.aGarder : true }; return rendre(); },
      'passer-tutoriel'() { J.passerLeTutoriel(etat); ouvert = null; sauver(etat); return rendre(); },
      'reset-ok'() {
        const coeur = ouvert?.type === 'reset' ? ouvert.coeur : undefined;
        if (!avantLaPartie) etat.session.partie.fermer();
        effacer(); ouvrirUnePartie(coeur); ouvert = null; panneau = null; congediement = null; return agir(() => null);
      },
    },
  });
  if (!sauvee) {
    rendre();
    return apresLaPeinture(() => {
      if (avantLaPartie) ouvrirUnePartie();
      rendre();
    });
  }
  const repris = J.combatRepris(etat);
  if (repris) {
    rendre();
    return combattreDansLaSalle(repris, salleCourante());
  }
  sauver(etat);
  rendre();
}

if (import.meta.main) await demarrer();
