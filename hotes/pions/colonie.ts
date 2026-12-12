/** Gestion d'un comptoir et de ses expéditions avec l'hôte local. MyEdO/game#6497, #5236 */
import { domainesDeLaPartie, planDesDomaines } from '../../src/hote/domaines';
import { bouton as commande, type Jeu, type Ligne, type PanneauDeLHote } from '../../src/hote/elements';
import { graineDEntropie } from '../../src/hote/entropie';
import { chargerLesPreferences } from '../../src/hote/preferences';
import { fenetreADessiner } from '../../src/hote/gestes';
import { jouerLeJeu, jouerLeResultat, type PartieDeLHote } from '../../src/hote/jouerLeJeu';
import { zonesDesSauvegardes, type AnySlot } from '../../src/hote/sauvegardes';
import { t } from '../../src/i18n';
import type { Stockage } from '../../src/lib/stockage';
import { bouton } from '../kit/elements';
import { ACCES_AU_MENU_DU_LIEU } from '../kit/menuDePartie';
import { enTeteDuComptoir, outilsDuComptoir, tableauDuComptoir } from '../kit/comptoir';
import { combatOuvert, ouvrirLeCombat } from './ecranDeCombat';
import { dessinsDeLaPage } from './page';
import { monterLaGestion } from './pageDeGestion';
import type { GestionDeCompagnie, vueDeGestion } from './partieDeGestion';

type Etat = ReturnType<PartieDeLHote['partie']['etat']>;
type Resultat = Parameters<typeof jouerLeResultat>[1];
interface Commande {
  id: string;
  titre: string;
  destination?: string;
  choix?: { activite: string; membre: string };
  refus: string | null;
  jouer: () => Jeu | Resultat;
}
export interface Colonie extends Pick<GestionDeCompagnie, 'ouvrir' | 'reprendre' | 'garder' | 'jeu'> {
  titre: string;
  introduction: string;
  anciennePartie: { page: string; titre: string };
  cycle(o: PartieDeLHote): { objectif: string; aide: string; issue: 'victoire' | 'defaite' | null; commandes: Commande[] };
  apres(o: PartieDeLHote, jeu?: Jeu, avant?: Etat): { journal: Ligne[]; refus?: string };
}

export function demarrerLaColonie(racine: HTMLElement, stockage: Stockage | null, graine: number, config: Colonie, vue: typeof vueDeGestion) {
  chargerLesPreferences(stockage);
  const reprise = config.reprendre(stockage);
  let o = reprise ?? config.ouvrir(graine);
  let fondee = !!reprise;
  let depart = graine;
  let panneau: PanneauDeLHote = null;
  let lignes: Ligne[] = [];
  let page = 'jeu';
  let journal = false;
  let sauvegardes = false;
  let destination: string | undefined;
  let batiment: string | undefined;
  let refus: string | null = null;
  let confirmation = '';
  const dessins = dessinsDeLaPage(() => o.partie.etat());
  const { afficher, brancher, combat } = monterLaGestion(racine, dessins);
  const barre = document.createElement('header');
  barre.className = 'navigation-colonie';
  const tableau = document.createElement('section');
  tableau.className = 'tableau-colonie';
  racine.prepend(barre, tableau);
  const menu = bouton(commande('sauvegardes', t('ecran.partie.sauvegardes'), { sauvegardes: true }), dessins, 'petite');

  function rendre() {
    racine.querySelector(':scope > .outils-colonie')?.remove();
    const etat = o.partie.etat();
    const { objectif, aide, issue, commandes } = config.cycle(o);
    const fin = issue === 'defaite';
    const fenetre = fenetreADessiner(etat);
    const jouer = !!(fenetre || panneau || etat.creation);
    const vueDuJeu = jouer && page === 'jeu' && fondee && !fin && !journal;
    const accueil = !fondee || page === 'nouvelle';
    const projection = vueDuJeu && !sauvegardes ? vue(o, panneau, () => null) : null;
    barre.innerHTML = sauvegardes ? '' : enTeteDuComptoir({
      titre: config.titre, anciennePartie: config.anciennePartie, menu: projection?.lieu ? menu + outilsDuComptoir() : menu,
      fondee, accueil, journal, objectif, vueDuJeu, aide, lieu: !!projection?.lieu,
    }, dessins);
    if (sauvegardes || vueDuJeu) tableau.replaceChildren();
    tableau.hidden = sauvegardes || vueDuJeu;
    if (sauvegardes) return afficher({ type: 'sauvegardes', zones: zonesDesSauvegardes(stockage, config.jeu, fondee ? etat : null), confirmation, refus });
    if (projection) {
      const { lieu, zones, disposition } = projection;
      if (!lieu) racine.querySelector('.vue')!.insertAdjacentHTML('afterend', outilsDuComptoir());
      const contenu = { ...zones, 'journal.lignes': lieu ? lignes : [], 'groupe.gestes': [] };
      const fond = etat.interlude && !panneau ? domainesDeLaPartie(etat).find((d) => d.ici && d.colonie) : undefined;
      return lieu ? afficher({ type: 'lieu', zones: contenu, colonie: fond, consigne: { objectif, aide }, retour: ACCES_AU_MENU_DU_LIEU, refus })
        : afficher({ type: 'panneau', disposition, zones: contenu, refus, etape: { fond } });
    }
    const { zones } = vue(o, panneau, () => null, true);
    afficher({ type: 'repos', refus: null });
    const domaines = domainesDeLaPartie(etat);
    const base = domaines.find((d) => d.colonie);
    const ici = domaines.find((d) => d.ici);
    const carte = !accueil && (page === 'carte' || (page === 'jeu' && ici && ici !== base));
    const plan = carte && planDesDomaines(etat);
    const lieu = carte ? domaines.find((d) => d.id === destination) ?? ici : base;
    tableau.innerHTML = tableauDuComptoir({
      nom: config.titre, introduction: config.introduction, aide, accueil, fondee, fin, jouer, page: journal ? 'journal' : page, depart,
      plan: plan || undefined, domaines, base, ici, lieu, carte: !!carte, batiment, commandes, lignes, heros: zones['groupe.heros'], refus,
    }, dessins);
  }

  function enregistrer(slot?: AnySlot) {
    if (!config.garder(o, stockage, new Date().toISOString(), slot)) refus = t('saveload.error.save');
  }

  function agir(commande: () => Jeu | Resultat) {
    const avant = o.partie.etat();
    const r = commande();
    const jeu = 'issue' in r ? undefined : r;
    const coup = 'issue' in r ? jouerLeResultat(o, r, panneau) : jouerLeJeu(o, r, panneau);
    panneau = coup.panneau;
    lignes.push(...coup.journal);
    refus = coup.resultats.find((x) => x.refus)?.refus ?? null;
    page = 'jeu';
    journal = false;
    destination = batiment = undefined;
    if (refus) return;
    const suite = config.apres(o, jeu, avant);
    lignes.push(...suite.journal);
    refus = suite.refus ?? null;
    if (o.partie.etat().battle) {
      ouvrirLeCombat(combat, { partie: o, dessins, stockage, recus: [], fin: () => tenter(() => enregistrer()) });
    } else enregistrer();
  }

  function tenter(faire: () => void) {
    if (combatOuvert()) return;
    refus = null;
    confirmation = '';
    try { faire(); } catch (e) { refus = e instanceof Error ? e.message : String(e); }
    rendre();
  }

  brancher((jeu) => tenter(() => {
    if ('sauvegardes' in jeu) { sauvegardes = jeu.sauvegardes; return; }
    if ('sauvegarder' in jeu) {
      enregistrer(jeu.sauvegarder);
      if (!refus) confirmation = t('store.saveOk', { slot: jeu.sauvegarder });
      return;
    }
    if ('charger' in jeu) {
      const chargee = config.reprendre(stockage, jeu.charger);
      if (!chargee) throw new Error(t('ecran.accueil.reprendre.aucune'));
      remplacer(chargee);
      return;
    }
    if (fondee && page !== 'nouvelle') agir(() => jeu);
  }));

  function remplacer(nouvelle: PartieDeLHote) {
    o.partie.fermer();
    o = nouvelle;
    panneau = null;
    lignes = [];
    journal = sauvegardes = false;
    destination = batiment = undefined;
    page = 'jeu';
    fondee = true;
    enregistrer();
  }

  racine.addEventListener('click', (e) => {
    const el = (e.target as Element).closest<HTMLElement>('[data-colonie],[data-commande],[data-batiment],[data-lieu-cotier]');
    if (!el || el.matches(':disabled')) return;
    const saisie = tableau.querySelector<HTMLInputElement>('[data-graine]');
    if (saisie?.validity.valid) depart = saisie.valueAsNumber;
    const { colonie, commande, lieuCotier, batiment: id } = el.dataset;
    if (colonie === 'fonder' && !saisie!.reportValidity()) return;
    tenter(() => {
      if (commande) {
        const c = config.cycle(o).commandes.find((x) => x.id === commande);
        if (!c || c.refus) { refus = c?.refus ?? null; return; }
        agir(c.jouer);
      } else if (colonie === 'fonder') {
        if (fondee || depart !== graine) remplacer(config.ouvrir(depart));
        else { fondee = true; enregistrer(); }
      } else if (colonie === 'journal' || (journal && colonie === 'jeu')) {
        journal = !journal;
      } else if (lieuCotier) {
        destination = lieuCotier;
        page = 'carte';
      } else if (id || colonie === 'retour') {
        batiment = id;
        if (colonie === 'colonie') page = colonie;
      }
      else if (colonie) { if (colonie === 'nouvelle') depart = graineDEntropie(); journal = false; page = colonie; destination = batiment = undefined; }
    });
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape' || ev.defaultPrevented || !racine.isConnected || combatOuvert()) return;
    if ('showPopover' in barre && document.querySelector(':popover-open')) return;
    if (sauvegardes) sauvegardes = false;
    else if (journal) journal = false;
    else if (batiment) batiment = undefined;
    else if (page !== 'jeu') { page = 'jeu'; destination = undefined; }
    else return;
    rendre();
  });
  rendre();
}
