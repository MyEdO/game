/** La page d'un jeu de campagne (MyEdO/game#5651, MyEdO/game#5585, MyEdO/game#5858, MyEdO/game#5906, MyEdO/game#5994) :
 *  une partie ouverte à la graine 1, sur l'écran de la carte du monde (`ouvrirLEcranDeLaCarte`) : ses compagnies en pions,
 *  leurs trajets, les rencontres du dernier tour marquées sur la carte, que l'on rejoue (`ouvrirLeRejeu`) ; son cartouche
 *  dit la date impériale, l'heure et le tour, que « Tour suivant » joue, les pions glissant vers leur nouvelle place ; ses
 *  panneaux, la chronique de chaque tour joué dans la session (`dansLaChronique`), ses faits rédigés (`redigerLEntree`),
 *  et les rencontres jouées. Feuille : `pageDeCampagne.css`. */
import { ouvrirLEcranDeLaCarte, type EcranDeLaCarte, type RencontreDeLaCarte } from './ecranDeLaCarte';
import { cliquerDansLeRejeu, ouvrirLeRejeu, rejeuOuvert } from './rejeu';
import { installerLaPage } from './page';
import { esc, plaque } from '../kit/kit';
import { ligneDeListe, puce } from '../kit/listes';
import type { PartieAuGroupe } from '../../src/hote/partie';
import { compagniesDeLaRencontre, dansLaChronique, endroitDeLaRencontre, type PartieDeCampagne } from '../../src/hote/partieDeCampagne';
import { redigerLEntree } from '../../src/hote/journal';
import { quandDuMonde } from '../../src/hote/projection';
import type { RencontreJouee, TourJoue } from '../../src/hote/tour';
import { motifsDesPlans, traceDeLIcone } from '../../src/hote/elements';

/** Une rencontre jouée dans la session, au tour `numero`. */
interface RencontreDuTour { numero: number; jouee: RencontreJouee }
/** Les faits du tour `numero` joué dans la session que la chronique garde (`dansLaChronique`), pris au journal de ses
 *  appels au monde. */
interface ChroniqueDuTour { numero: number; faits: TourJoue['journal'] }

/** La rencontre `i` de la session, `r`, à marquer et à revoir. */
function rencontreDeLaCarte(o: PartieAuGroupe, { numero, jouee }: RencontreDuTour, i: number): RencontreDeLaCarte {
  const { ou, nom } = endroitDeLaRencontre(o, jouee);
  return { ou, apercu: { nom: `Rencontre à ${nom}`, nature: `Tour ${numero}`, texte: compagniesDeLaRencontre(o, jouee) }, attrs: `data-revoir="${i}"`, geste: 'Revoir le combat' };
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

/** Ouvre une partie du jeu de campagne `partie` à la graine 1 et la montre sous `page`, sur l'écran de la carte de `titre`, redessiné à chaque
 *  tour ; la vue et le choix survivent au tour, et se perdent au rechargement, comme les rencontres jouées et la
 *  chronique. */
export function demarrerLaPageDeCampagne(page: HTMLElement, { ouvrir, jouerLeTour, projeterLaPartie }: PartieDeCampagne, titre: string): void {
  page.classList.add('page-de-campagne');
  page.innerHTML = '<div class="monde"></div><div class="combat" hidden></div>';
  installerLaPage();
  const racine = page.querySelector<HTMLElement>('.monde')!;
  const combat = page.querySelector<HTMLElement>('.combat')!;
  const o = ouvrir(1);
  const rencontres: RencontreDuTour[] = [];
  const tours: ChroniqueDuTour[] = [];
  let refus: string | null = null;
  const modele = (): EcranDeLaCarte => {
    const p = projeterLaPartie(o);
    const numero = o.partie.etat().tourDeCampagne!.numero;
    return {
      titre: { nom: titre, sous: quandDuMonde(o.partie.etat().gameTime), marque: `Tour ${numero}`, icone: traceDeLIcone('expedition/cartographie') },
      monde: p.monde!,
      motifs: motifsDesPlans(),
      rencontres: rencontres.flatMap((r, i) => (r.numero === numero - 1 ? [rencontreDeLaCarte(o, r, i)] : [])),
      panneaux: [
        { id: 'chronique', nom: 'Chronique', icone: traceDeLIcone('navigation/compendium'), contenu: chronique(tours) },
        { id: 'rencontres', nom: 'Rencontres', icone: traceDeLIcone('action/attaquer'), contenu: listeDesRencontres(o, rencontres) },
      ],
      appel: { libelle: 'Tour suivant', attrs: 'data-tour', icone: traceDeLIcone('interface/fin-du-tour') },
      avertissement: refus,
      icones: { fermer: traceDeLIcone('interface/fermer'), zoomAvant: traceDeLIcone('interface/zoom-avant'), zoomArriere: traceDeLIcone('interface/zoom-arriere'), centrer: traceDeLIcone('interface/oeil') },
    };
  };
  const ecran = ouvrirLEcranDeLaCarte(racine, modele);
  /** Joue le tour, garde ses rencontres jouées et les faits de sa chronique, puis redessine, les pions en marche ; un tour
   *  refusé se dit sous le cartouche. */
  const tourSuivant = (): void => {
    const numero = o.partie.etat().tourDeCampagne!.numero;
    refus = null;
    try {
      const { rencontres: jouees, journal } = jouerLeTour(o);
      for (const jouee of jouees) rencontres.push({ numero, jouee });
      tours.push({ numero, faits: journal.filter(dansLaChronique) });
    } catch (e) {
      refus = e instanceof Error ? e.message : String(e);
    }
    ecran.redessiner({ anime: true });
  };
  combat.addEventListener('click', (e) => {
    if (rejeuOuvert()) cliquerDansLeRejeu(e.target as Element);
  });
  racine.addEventListener('click', (e) => {
    const cible = e.target as Element;
    if (cible.closest('[data-tour]')) return tourSuivant();
    const revoir = cible.closest<HTMLElement | SVGElement>('[data-revoir]');
    if (!revoir) return;
    ouvrirLeRejeu(combat, {
      issue: rencontres[Number(revoir.dataset.revoir)].jouee.combat, suite: '', fin: () => {},
    });
  });
}
