/**
 * L'interface de Grisefosse : l'état de l'interface (l'écran ouvert, le héros servi, le carton), le routage des gestes
 * par délégation des clics (`data-a`), et un rendu complet par geste. Un carton ouvert ne laisse passer que ses gestes. Les écrans vivent sous `./ui` : les lieux
 * (hameau, expédition), les services du hameau, la fiche du héros, l'écran du combat d'une salle, tous au gabarit d'écran du kit
 * (`hotes/kit/ecran`, habillé par `./ui/ecran`) et montés sur les pièces du kit (`./ui/pieces`).
 */
import * as J from './jeu';
import { suivreLePlan, voiesTentables, type CharKey, type SujetDuJet } from './noyau';
import { charger, effacer, sauver } from './sauvegarde';
import type { Vignette } from './vignettes';
import { DEGRADES_DES_FIGURINES } from '../../../hotes/pions/figures';
import { installerLaPage, STOCKAGE_DE_LA_PAGE } from '../../../hotes/pions/page';
import { brancherLeSon } from '../../../hotes/pions/son';
import { ajusterLaScene } from '../../../hotes/kit/ecran';
import { choisirLaTaille, hauteurDeVue, type Taille } from './ui/ecran';
import { panneauDeService, type Emplacement } from './ui/services';
import {
  ajusterLeFond,
  ecranDeLExpedition,
  ecranDuHameau,
  NOM_DE_SALLE,
  recitEnCarton,
  recommencerEnCarton,
  reglagesEnCarton,
  routeDeLaSalle,
  VIGNETTE_DE_SALLE,
  type ChoixDeSalle,
} from './ui/lieux';
import { ecranDuHeros, type Onglet } from './ui/fiche';
import { texteDuLivre } from './ui/bulles';
import { ouvrirLeCombatDeSalle, revoirLeCombat } from './ui/combat';
import { combatOuvert, fermerLeCombat, mettreALEchelle } from '../../../hotes/pions/ecranDeCombat';

const $ = <T extends HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector(sel) as T;
type Panneau = { type: 'batiment'; id: J.IdEtablissement } | { type: 'heros'; id: string; onglet: Onglet | null } | { type: 'depart'; dest: string; choix: Set<string> } | { type: 'chronique' };
let etat: J.PartieDuRoguelite;
let panneau: Panneau | null = null;
type Recit = { type: 'recit'; recit: J.RecitDeSalle; ruban: string; vignette: Vignette; surTitre: string; destination: string };
let ouvert: Recit | { type: 'reset' } | { type: 'reglages' } | null = null;
/** Le récit de la dernière salle de l'expédition en cours, qu'on rouvre pour relire ses lignes et revoir son combat. */
let derniereSalle: Recit | null = null;
/** Le héros que servent la forge, l'hospice et la salle d'armes. */
let client: string | null = null;
/** L'emplacement ouvert à la forge. */
let emplacement: Emplacement = 'main';
let congediement: string | null = null;
/** L'action de la salle ouverte qui attend son héros (son soigneur, puis son blessé) au socle. */
let choixDAction: ChoixDeSalle | null = null;
let panoramaCentre = false;
/** Ce qui pose chaque vue rendue de la page (`installerLaPage`). */
let poserLaVue: ReturnType<typeof installerLaPage>;

function toast(msg: string | null) {
  if (!msg) return;
  const t = $('#toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(Number(t.dataset.h));
  t.dataset.h = String(window.setTimeout(() => (t.hidden = true), Math.max(2800, msg.length * 40)));
}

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
const ficheOuverte = (): string => (panneau?.type === 'heros' ? ecranDuHeros({ e: etat, congediement }, panneau.id, panneau.onglet) : '');
function serviceOuvert() {
  if (!panneau || panneau.type === 'heros') return null;
  const ctx = { e: etat, client, emplacement, dest: panneau.type === 'depart' ? panneau.dest : null, choix: panneau.type === 'depart' ? panneau.choix : new Set<string>(), congediement };
  return panneauDeService(ctx, panneau.type === 'batiment' ? panneau.id : panneau.type);
}

// ─── Écrans ─────────────────────────────────────────────────────────────────────────────────────────────────

const vueDuCarton = (): string => (!ouvert ? '' : ouvert.type === 'reset' ? recommencerEnCarton() : ouvert.type === 'reglages' ? reglagesEnCarton(etat) : recitEnCarton(ouvert.recit, ouvert, J.herosDuGroupe(etat)));

function rendre() {
  const avant = document.querySelector<HTMLElement>('.panorama')?.scrollLeft;
  $('#jeu').innerHTML = etat.expedition ? ecranDeLExpedition(etat, ficheOuverte(), serviceOuvert(), vueDuCarton(), choixDAction, !!derniereSalle) : ecranDuHameau(etat, ficheOuverte(), serviceOuvert(), vueDuCarton());
  const pano = document.querySelector<HTMLElement>('.panorama');
  if (pano) {
    if (avant != null && panoramaCentre) pano.scrollLeft = avant;
    else { pano.scrollLeft = (pano.scrollWidth - pano.clientWidth) * 0.42; panoramaCentre = true; }
  }
  poserLaVue($('#jeu'), hauteurDeVue());
  ajusterLeFond();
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

/** Rouvre la partie sauvegardée ou ouvre une partie neuve, puis branche les gestes de l’hôte ; une partie rouverte en
 *  plein combat rouvre l'écran de ce combat (`J.combatRepris`). */
function demarrer(): void {
  etat = charger() ?? J.nouvellePartie(Date.now() % 100000);
  document.addEventListener('click', (ev) => {
    const el = (ev.target as Element).closest<HTMLElement>('[data-a]');
    if (!el || (el as HTMLButtonElement).disabled || (ouvert && !el.closest('.carton'))) return;
    const { a, id = '', i, k } = el.dataset;
    switch (a) {
      case 'batiment': if (el.dataset.client) client = el.dataset.client; panneau = { type: 'batiment', id: id as J.IdEtablissement }; congediement = null; return voir(id as J.IdEtablissement);
      case 'heros': return basculer({ type: 'heros', id, onglet: (k as Onglet | undefined) ?? null });
      case 'onglet': if (panneau?.type === 'heros') panneau = { ...panneau, onglet: k as Onglet }; return rendre();
      case 'chronique': panneau = { type: 'chronique' }; return rendre();
      case 'ouvrir-depart': panneau = { type: 'batiment', id: 'cartographe' }; return voir('cartographe');
      case 'fermer-panneau': panneau = null; congediement = null; return rendre();
      case 'ameliorer': return agir(() => J.ameliorer(etat, id as J.IdEtablissement));
      case 'recruter': return agir(() => J.recruter(etat, Number(i)));
      case 'larmes': client = id; return agir(() => J.prierLesLarmes(etat, id));
      case 'hospice': client = id; return agir(() => J.confierALHospice(etat, id, k as J.ActeDeLHospice));
      case 'client': client = id; return rendre();
      case 'emplacement': emplacement = k as Emplacement; return rendre();
      case 'arme': return agir(() => J.acheterUneArme(etat, id, k!));
      case 'armure': return agir(() => J.acheterUneArmure(etat, id, k!));
      case 'provision': client = id; return agir(() => J.acheterUneProvision(etat, id, k!));
      case 'pas': {
        const { g, s } = el.dataset;
        const cible: J.CibleDuPas = g === 'carac' ? { genre: 'carac', id: k as CharKey } : { genre: 'competence', ref: { id: k!, ...(s ? { spec: s } : {}) } };
        return agir(() => { const r = J.acheterUnPas(etat, id, cible); return [r.fois ? `+${r.fois} Augmentation${r.fois > 1 ? 's' : ''} pour ${r.cout} PX.` : '', r.refus ?? ''].filter(Boolean).join(' '); });
      }
      case 'plan': return agir(() => {
        const h = etat.roster.find((x) => x.c.id === id);
        if (!h) return 'Héros introuvable.';
        const r = suivreLePlan(J.canalDAchat(etat, id), id, J.selectionDuRoguelite(etat, h));
        const pris = r.achats.map((x) => (x.genre === 'carac' || x.genre === 'competence' ? `${x.label} +${x.points}` : x.label));
        return [pris.length ? `Pris : ${pris.join(', ')} (${r.cout} PX).` : '', r.refusDObjet ?? '', r.refus ?? ''].filter(Boolean).join(' ');
      });
      case 'sort': return agir(() => J.acheter(etat, id, { genre: 'sort', id: k! }));
      case 'niveau': return agir(() => J.acheter(etat, id, { genre: 'niveau' }));
      case 'talent': {
        const h = etat.roster.find((x) => x.c.id === id);
        const ref = h && J.offresDeCarriere(h).talents[Number(i)]?.ref;
        return ref ? agir(() => J.acheter(etat, id, { genre: 'talent', ref })) : undefined;
      }
      case 'utiliser': { const ligne = J.utiliserUneProvision(etat, id, k!); sauver(etat); rendre(); return toast(ligne); }
      case 'relever': { const ligne = J.seRelever(etat, id); sauver(etat); rendre(); return toast(ligne); }
      case 'prier': { const ligne = J.prier(etat, id, k!); sauver(etat); rendre(); return toast(ligne); }
      case 'congedier': congediement = id; return rendre();
      case 'congedier-non': congediement = null; return rendre();
      case 'congedier-ok': congediement = null; if (panneau?.type === 'heros') panneau = null; if (client === id) client = null; return agir(() => J.congedier(etat, id));
      case 'preparer': {
        // Le groupe proposé : les quatre héros disponibles les moins blessés.
        const etat_ = (h: J.Heros) => h.c.wounds.current / Math.max(1, h.c.wounds.max);
        const proposes = etat.roster.filter(J.disponible).sort((a, b) => etat_(b) - etat_(a)).slice(0, J.TAILLE_DU_GROUPE);
        panneau = { type: 'depart', dest: id, choix: new Set(proposes.map((h) => h.c.id)) };
        return voir('depart');
      }
      case 'choisir': {
        if (panneau?.type !== 'depart') return;
        if (panneau.choix.has(id)) panneau.choix.delete(id);
        else if (panneau.choix.size >= J.TAILLE_DU_GROUPE) return toast('Quatre héros au plus : laissez d’abord quelqu’un au hameau.');
        else panneau.choix.add(id);
        return rendre();
      }
      case 'rang': J.placer(etat, id, k as J.Rang); sauver(etat); return rendre();
      case 'consigne': J.consigner(etat, id, k || null); sauver(etat); return rendre();
      case 'partir': {
        if (panneau?.type !== 'depart') return;
        const p = panneau;
        panneau = null;
        derniereSalle = null;
        return agir(() => J.partir(etat, p.dest, [...p.choix]));
      }
      case 'avancer': {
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
      }
      case 'action': {
        const action = k as J.ActionDeSalle;
        if (action === 'passer' || action === 'reposer') return raconterLAction(action);
        choixDAction = choixDAction?.action === action ? null : { action };
        return rendre();
      }
      case 'soigneur': {
        choixDAction = choixDAction?.action === 'soigner' && choixDAction.soigneur === id ? null : { action: 'soigner', soigneur: id };
        return rendre();
      }
      case 'tenter': {
        if (!choixDAction || !id) return;
        if (choixDAction.action !== 'soigner') {
          const { action } = choixDAction;
          const h = J.herosDuGroupe(etat).find((g) => g.c.id === id);
          if (!h || J.refusDAction(h, action) || voiesTentables(h.c, J.ACTIONS_A_JET[action].epreuve.flux).length < 2) return raconterLAction(action, id);
          choixDAction = { action, heros: id };
          return rendre();
        }
        const r = J.soignerEnRoute(etat, choixDAction.soigneur, id);
        if (typeof r === 'string') return toast(r);
        choixDAction = null;
        sauver(etat);
        ouvert = { type: 'recit', recit: r, ruban: J.SOIN_EN_ROUTE.libelle, vignette: VIGNETTE_DE_SALLE.camp, surTitre: J.destinationCourante(etat)!.nom, destination: etat.expedition!.destination };
        return rendre();
      }
      case 'voie': {
        const h = J.herosDuGroupe(etat).find((g) => g.c.id === id);
        if (!choixDAction || choixDAction.action === 'soigner' || !h) return;
        return raconterLAction(choixDAction.action, id, voiesTentables(h.c, J.ACTIONS_A_JET[choixDAction.action].epreuve.flux)[Number(k)]);
      }
      case 'revoir': {
        if (ouvert?.type !== 'recit' || !ouvert.recit.combat) return;
        const m = ouvert;
        const { combat } = ouvert.recit;
        ouvert = null; rendre();
        return revoirLeCombat(combat, () => { ouvert = m; rendre(); });
      }
      case 'rentrer': {
        if (!etat.expedition) return;
        panneau = null;
        choixDAction = null;
        const destination = etat.expedition.destination;
        const surTitre = J.destinationCourante(etat)!.nom;
        const lignes = J.rentrer(etat, false);
        sauver(etat);
        ouvert = { type: 'recit', recit: { titre: 'Retour au hameau', lignes }, ruban: 'Retour', vignette: 'retour', surTitre, destination };
        return rendre();
      }
      case 'attendre': return agir(() => J.attendreUneSemaine(etat));
      case 'fermer': ouvert = null; return rendre();
      case 'relire': if (derniereSalle) ouvert = derniereSalle; return rendre();
      case 'reset': ouvert = { type: 'reset' }; return rendre();
      case 'reglages': ouvert = { type: 'reglages' }; return rendre();
      case 'passer-tutoriel': J.passerLeTutoriel(etat); ouvert = null; sauver(etat); return rendre();
      case 'taille': choisirLaTaille(k as Taille); mettreALEchelle(); return rendre();
      case 'reset-ok': etat.session.partie.fermer(); effacer(); etat = J.nouvellePartie(Date.now() % 100000); ouvert = null; panneau = null; congediement = null; return agir(() => null);
    }
  });

  document.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape') return;
    if (combatOuvert()) return fermerLeCombat();
    if (ouvert?.type === 'reset' || ouvert?.type === 'reglages') { ouvert = null; return rendre(); }
    if (panneau) { panneau = null; rendre(); }
  });

  window.addEventListener('resize', () => {
    ajusterLaScene(hauteurDeVue());
    ajusterLeFond();
    const pano = document.querySelector<HTMLElement>('.panorama');
    if (pano) pano.scrollLeft = (pano.scrollWidth - pano.clientWidth) * 0.42;
  });

  poserLaVue = installerLaPage(texteDuLivre);
  brancherLeSon($('#jeu'), STOCKAGE_DE_LA_PAGE, rendre);
  document.body.insertAdjacentHTML('beforeend', DEGRADES_DES_FIGURINES);
  const repris = J.combatRepris(etat);
  if (repris) {
    rendre();
    return combattreDansLaSalle(repris, salleCourante());
  }
  sauver(etat);
  rendre();
}

if (import.meta.main) demarrer();
