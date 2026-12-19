/** La page d'un jeu de campagne (MyEdO/game#5651, MyEdO/game#5585, MyEdO/game#5858, MyEdO/game#5906, MyEdO/game#5994) :
 *  une partie ouverte à la graine 1, sur l'écran de la carte du monde (`ouvrirLEcranDeLaCarte`) : ses compagnies en pions,
 *  leurs trajets, les rencontres du dernier tour marquées sur la carte, que l'on revoit dans l'écran de combat (`ouvrirLeCombat`) ; son cartouche
 *  dit la date impériale, l'heure et le tour, que « Tour suivant » joue, les pions glissant vers leur nouvelle place ; ses
 *  panneaux, la chronique de chaque tour joué dans la session (`dansLaChronique`), ses faits rédigés (`redigerLEntree`),
 *  et les rencontres jouées. Feuille : `pageDeCampagne.css`. */
import { domainesDeLaPartie } from '../../src/hote/domaines';
import { ouvrirLEcranDeLaCarte, type EcranDeLaCarte, type EcranDeLaCarteOuvert, type RencontreDeLaCarte } from './ecranDeLaCarte';
import { ouvrirLeCombat } from './ecranDeCombat';
import { joueurDeCampagne } from './joueurDeCampagne';
import type { JeuQuiRelitSesSauvegardes } from '../../src/hote/sauvegardes';
import type { Stockage } from '../../src/lib/stockage';
import type { IdDeRegion } from '../../src/lib/idDeLieu';
import { garanti } from '../../src/lib/garanti';
import { installerLaPage, racineDeLaPage, STOCKAGE_DE_LA_PAGE } from './page';
import { cadre, esc, plaque } from '../kit/kit';
import { glose } from '../kit/textes';
import { ligneDeListe, puce } from '../kit/listes';
import type { PartieAuGroupe } from '../../src/hote/partie';
import { compagniesDeLaRencontre, dansLaChronique, endroitDeLaRencontre, type PartieDeCampagne } from '../../src/hote/partieDeCampagne';
import { redigerLEntree } from '../../src/hote/journal';
import { quandDuMonde } from '../../src/hote/projection';
import type { RencontreJouee, TourJoue } from '../../src/hote/tour';
import type { IssueDuCombat } from '../../src/hote/combat';
import { motifsDesPlans } from '../../src/hote/elements';
import { dessinDeLIcone } from '../../src/hote/icones';

/** Une rencontre jouée dans la session, au tour `numero`. */
interface RencontreDuTour { numero: number; jouee: RencontreJouee }
/** Les faits du tour `numero` joué dans la session que la chronique garde (`dansLaChronique`), pris au journal de ses
 *  appels au monde. */
interface ChroniqueDuTour { numero: number; faits: TourJoue['journal'] }

/** La rencontre `i` de la session, `r`, à marquer et à revoir. */
function rencontreDeLaCarte(o: PartieAuGroupe, { numero, jouee }: RencontreDuTour, i: number): RencontreDeLaCarte {
  const { ou, nom } = endroitDeLaRencontre(o, jouee);
  return { ou, apercu: { nom: `Rencontre à ${nom}`, nature: `Tour ${numero}`, texte: compagniesDeLaRencontre(jouee) }, attrs: `data-revoir="${i}"`, geste: 'Revoir le combat' };
}

/** La liste des rencontres `rencontres` de la partie `o`, la dernière en tête, chacune que l'on revoit par son rang. */
const listeDesRencontres = (o: PartieAuGroupe, rencontres: readonly RencontreDuTour[]): string =>
  `<div class="rencontres">${rencontres.length
    ? rencontres.map((r, i) => {
      const x = rencontreDeLaCarte(o, r, i);
      return ligneDeListe({ marque: puce(), nom: esc(`${x.apercu.nature} · ${endroitDeLaRencontre(o, r.jouee).nom}`), precision: esc(x.apercu.texte ?? ''), fin: plaque(x.geste, x.attrs, { taille: 'petite' }) });
    }).reverse().join('')
    : '<p class="aucune">Aucune rencontre jouée.</p>'}</div>`;

/** La chronique des tours `tours`, le dernier en tête, chacun ses faits rédigés (`redigerLEntree`). */
const chronique = (tours: readonly ChroniqueDuTour[]): string =>
  `<div class="chronique">${tours.length
    ? tours.map(({ numero, faits }) => `<section class="tour-de-la-chronique"><p class="numero">Tour ${numero}</p><ol>${
      faits.flatMap((e) => { const texte = redigerLEntree(e); return texte === null ? [] : [`<li>${esc(texte)}</li>`]; }).join('')
    }</ol></section>`).reverse().join('')
    : '<p class="aucune">Aucun tour joué.</p>'}</div>`;

/** Ce que la partie d'une page de campagne rend à sa page : l'écran de la carte à montrer, son appel ouvert, et les
 *  combats des rencontres jouées depuis le rendu précédent, dans l'ordre, que la page garde pour les revoir. Il passe
 *  d'un fil à l'autre par clonage (`postMessage`). */
interface RenduDeLaPartie { modele: EcranDeLaCarte; combats: IssueDuCombat[] }
/** Ce que la page demande à sa partie : l'ouvrir, sous le titre de la page, puis jouer le tour suivant, ou montrer sa
 *  carte au cadre d'une ville (son id) ou du monde (`null`), sans déplacer personne. MyEdO/game#4277 */
type DemandeALaPartie = { ouvrir: string } | 'tour' | { cadre: string | null };

/** Ouvre une partie du jeu de campagne `partie` à la graine 1, montrée sur l'écran de la carte de `titre` : son premier
 *  rendu, `tourSuivant`, qui joue le tour, garde ses rencontres jouées et les faits de sa chronique et rend le rendu
 *  qui suit, et `voir`, qui montre la carte au cadre de la ville à plan `id` (`null` : la carte du monde) jusqu'au
 *  suivant ; un tour refusé se dit sous le cartouche. Le choix et la vue sont à la page. */
function ouvrirLaPartieDeLaPage({ ouvrir, jouerLeTour, projeterLaPartie }: PartieDeCampagne, titre: string): { rendu: RenduDeLaPartie; tourSuivant(): RenduDeLaPartie; voir(id: string | null): RenduDeLaPartie } {
  const o = ouvrir(1);
  let cadre: IdDeRegion | null | undefined;
  const rencontres: RencontreDuTour[] = [];
  const tours: ChroniqueDuTour[] = [];
  let refus: string | null = null;
  const modele = (): EcranDeLaCarte => {
    const p = projeterLaPartie(o, cadre);
    const domaines = domainesDeLaPartie(o.partie.etat());
    const numero = o.partie.etat().tourDeCampagne!.numero;
    return {
      titre: { nom: titre, sous: quandDuMonde(o.partie.etat().gameTime), marque: `Tour ${numero}`, icone: dessinDeLIcone('expedition/cartographie') },
      monde: p.monde!,
      motifs: motifsDesPlans(),
      rencontres: rencontres.flatMap((r, i) => (r.numero === numero - 1 ? [rencontreDeLaCarte(o, r, i)] : [])),
      panneaux: [
        { id: 'lieux', nom: 'Lieux et colonies', icone: dessinDeLIcone('scenario/port'), contenu: { domaines, entree: 'lieux' } },
        { id: 'etablissements', nom: 'Établissements et entreprises', icone: dessinDeLIcone('ressource/bourse'), contenu: { domaines, entree: 'etablissements' } },
        { id: 'chronique', nom: 'Chronique', icone: dessinDeLIcone('navigation/journal'), contenu: chronique(tours) },
        { id: 'rencontres', nom: 'Rencontres', icone: dessinDeLIcone('action/attaquer'), contenu: listeDesRencontres(o, rencontres) },
      ],
      appel: { libelle: 'Tour suivant', attrs: 'data-tour', icone: dessinDeLIcone('interface/fin-du-tour'), fermee: false },
      avertissement: refus,
      icones: { fermer: dessinDeLIcone('interface/fermer'), zoomAvant: dessinDeLIcone('interface/zoom-avant'), zoomArriere: dessinDeLIcone('interface/zoom-arriere'), centrer: dessinDeLIcone('interface/oeil') },
    };
  };
  return {
    rendu: { modele: modele(), combats: [] },
    tourSuivant: () => {
      const numero = o.partie.etat().tourDeCampagne!.numero;
      let jouees: RencontreJouee[] = [];
      refus = null;
      try {
        const tour = jouerLeTour(o);
        jouees = tour.rencontres;
        tours.push({ numero, faits: tour.journal.filter(dansLaChronique) });
      } catch (e) {
        refus = e instanceof Error ? e.message : String(e);
      }
      for (const jouee of jouees) rencontres.push({ numero, jouee });
      return { modele: modele(), combats: jouees.map((j) => j.combat) };
    },
    voir: (id) => {
      cadre = id === null ? null : garanti(o.partie.etat().worldMap?.regions?.find((r) => r.id === id && r.plan), id, 'ville à plan').id;
      return { modele: modele(), combats: [] };
    },
  };
}

/** La partie du jeu de campagne `partie` au service de sa page : chaque demande (`DemandeALaPartie`) rend son rendu. */
export function servirLaPartie(partie: PartieDeCampagne): (demande: DemandeALaPartie) => RenduDeLaPartie {
  let ouverte: ReturnType<typeof ouvrirLaPartieDeLaPage>;
  return (demande) => {
    if (demande === 'tour') return ouverte.tourSuivant();
    if ('cadre' in demande) return ouverte.voir(demande.cadre);
    ouverte = ouvrirLaPartieDeLaPage(partie, demande.ouvrir);
    return ouverte.rendu;
  };
}

interface Campagne {
  partie: PartieDeCampagne;
  titre: string;
  adresse: string;
  joueur?: JeuQuiRelitSesSauvegardes;
}

/** Le module de la campagne se charge dans les deux fils. Le même lancement monte la page dans le navigateur
 *  et sert les demandes de la partie dans le fil de fond. Importer la configuration ne lance aucun des deux. */
export function pageDeCampagne(config: Campagne) {
  return (page?: HTMLElement, stockage: Stockage | null = STOCKAGE_DE_LA_PAGE) => {
    if (typeof document !== 'undefined') return demarrerLaPageDeCampagne(page ?? racineDeLaPage(), config, stockage);
    const servir = servirLaPartie(config.partie);
    addEventListener('message', ({ data }: MessageEvent<DemandeALaPartie>) => postMessage(servir(data)));
  };
}

/** Ouvre une partie du jeu de campagne `partie` à la graine 1 et la montre sous `page`, sur l'écran de la carte de
 *  `titre`, redessiné à chaque tour, les pions en marche ; la vue et le choix survivent au tour, et se perdent au
 *  rechargement, comme les rencontres jouées et la chronique. La partie se joue hors du fil de l'image, dans un fil de
 *  fond lancé depuis le module `adresse` (`pageDeCampagne`), l'appel du coin fermé pendant le tour ; sans
 *  `Worker`, sur-le-champ. MyEdO/game#6757 */
function demarrerLaPageDeCampagne(page: HTMLElement, { partie, titre, adresse, joueur }: Campagne, stockage: Stockage | null): void {
  page.classList.add('page-de-campagne');
  page.innerHTML = '<div class="monde"></div><div class="combat" hidden></div>';
  const poser = installerLaPage();
  const racine = page.querySelector<HTMLElement>('.monde')!;
  const combat = page.querySelector<HTMLElement>('.combat')!;
  const combats: IssueDuCombat[] = [];
  let dernier: EcranDeLaCarte;
  let ecran: EcranDeLaCarteOuvert | null = null;
  let enCours = false;
  let interrompue = false;
  const modele = (): EcranDeLaCarte => interrompue ? {
    ...dernier,
    avertissement: 'La partie a été interrompue. Recommencer effacera la chronique de cette session.',
    appel: { ...dernier.appel, libelle: 'Recommencer', attrs: 'data-recommencer', fermee: false },
  } : { ...dernier, appel: { ...dernier.appel, fermee: enCours } };
  const rendre = (rendu: RenduDeLaPartie): void => {
    if (interrompue) return;
    racine.removeAttribute('aria-busy');
    combats.push(...rendu.combats);
    dernier = rendu.modele;
    if (joueur) for (const p of dernier.panneaux) {
      if (typeof p.contenu !== 'string') p.contenu.joueur = true;
    }
    if (!ecran) {
      ecran = ouvrirLEcranDeLaCarte(racine, modele);
      return;
    }
    enCours = false;
    ecran.redessiner({ anime: true });
  };
  const attendre = (echec: boolean) => {
    const texte = echec ? 'La campagne n’a pas pu démarrer.' : 'Ouverture de la campagne…';
    racine.innerHTML = cadre(glose({ texte, variante: echec ? 'avertissement' : 'courante' })
      + (echec ? plaque('Réessayer', 'data-recommencer', { armee: true }) : ''), {
      ruban: esc(titre), fond: 'parchemin', classe: 'attente-de-campagne', attrs: echec ? 'role="alert"' : 'role="status"',
    });
  };
  const interrompre = () => {
    interrompue = true;
    racine.removeAttribute('aria-busy');
    if (ecran) ecran.redessiner();
    else attendre(true);
  };
  attendre(false);
  let envoyer: (demande: DemandeALaPartie) => void;
  const demander = (demande: DemandeALaPartie) => {
    racine.setAttribute('aria-busy', 'true');
    try {
      if (typeof demande === 'object' && 'ouvrir' in demande) envoyer = enFond(partie, adresse, rendre, interrompre);
      envoyer(demande);
    } catch {
      interrompre();
    }
  };
  demander({ ouvrir: titre });
  const jouer = joueur && joueurDeCampagne(partie, joueur, stockage, poser);
  racine.addEventListener('click', (e) => {
    const cible = e.target as Element;
    const ici = cible.closest<HTMLElement>('[data-jouer-ici]');
    if (ici && jouer && !enCours && !racine.hidden) {
      const theme = page.dataset.theme;
      const section = document.createElement('section');
      section.className = 'joueur-de-campagne';
      page.append(section);
      page.dataset.theme = 'gestion';
      racine.hidden = true;
      return jouer(section, ici.dataset.jouerIci!, ici.dataset.nomDepart!, () => {
        section.remove();
        if (theme) page.dataset.theme = theme;
        else delete page.dataset.theme;
        racine.hidden = false;
        ecran?.redessiner();
        racine.querySelector<HTMLElement>('[data-jouer-ici]')?.focus();
      });
    }
    if (cible.closest('[data-recommencer]')) {
      if (ecran) return location.reload();
      interrompue = false;
      attendre(false);
      return demander({ ouvrir: titre });
    }
    if (cible.closest('[data-tour]')) {
      if (enCours) return;
      enCours = true;
      demander('tour');
      if (enCours) ecran!.redessiner();
      return;
    }
    const ville = cible.closest<HTMLElement | SVGElement>('[data-entrer], [data-sortir]');
    if (ville) {
      if (enCours) return;
      enCours = true;
      return demander({ cadre: ville.dataset.entrer ?? (ville.dataset.sortir || null) });
    }
    const revoir = cible.closest<HTMLElement | SVGElement>('[data-revoir]');
    if (!revoir) return;
    ouvrirLeCombat(combat, { issue: combats[Number(revoir.dataset.revoir)], suite: '', fin: () => {} });
  });
}

/** La partie du jeu de campagne `partie` jouée dans un fil de fond, lancé depuis le module `adresse` : chaque demande
 *  lui part, et `rendre` reçoit chaque rendu, dans l'ordre ; sans `Worker` (jsdom), servie sur-le-champ. */
function enFond(partie: PartieDeCampagne, adresse: string, rendre: (rendu: RenduDeLaPartie) => void, interrompre: () => void): (demande: DemandeALaPartie) => void {
  if (typeof Worker === 'undefined') {
    const servir = servirLaPartie(partie);
    return (demande) => rendre(servir(demande));
  }
  const fil = new Worker(adresse, { type: 'module' });
  const couper = () => {
    fil.terminate();
    interrompre();
  };
  fil.addEventListener('message', ({ data }: MessageEvent<RenduDeLaPartie>) => rendre(data));
  fil.onerror = (e) => { e.preventDefault(); couper(); };
  fil.onmessageerror = couper;
  return (demande) => {
    try { fil.postMessage(demande); } catch { couper(); }
  };
}
