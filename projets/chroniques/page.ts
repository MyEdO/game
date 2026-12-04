/** La page du projet chroniques : une partie ouverte à la graine 1, sur l'écran de la carte du monde des pions
 *  (`ouvrirLEcranDeLaCarte`) : ses compagnies en pions, leurs trajets, les rencontres du dernier tour marquées sur la
 *  carte, que l'on rejoue (`ouvrirLeRejeu`) ; son cartouche dit la date impériale, l'heure et le tour, que « Tour
 *  suivant » joue (`jouerLeTour`), les pions glissant vers leur nouvelle place ; ses panneaux, la chronique de chaque
 *  tour joué dans la session, ses faits du tour et les faits de la vie matérielle de ses membres rédigés (`redigerLEntree`), et les rencontres
 *  jouées. MyEdO/game#5651, MyEdO/game#5585, MyEdO/game#5858, MyEdO/game#5906 */
import { ouvrirLEcranDeLaCarte, type EcranDeLaCarte, type RencontreDeLaCarte } from '../../hotes/pions/ecranDeLaCarte';
import { cliquerDansLeRejeu, ouvrirLeRejeu, rejeuOuvert } from '../../hotes/pions/rejeu';
import { esc, plaque } from '../../hotes/kit/kit';
import { ligneDeListe, puce } from '../../hotes/kit/listes';
import { installerLesSurvols } from '../../hotes/kit/survols';
import type { PartieAuGroupe } from '../../src/hote/partie';
import { redigerLEntree } from '../../src/hote/journal';
import { quandDuMonde } from '../../src/hote/projection';
import type { RencontreJouee } from '../../src/hote/tour';
import { CADRE_DES_MOTIFS, DESSINS_DES_MOTIFS, gardeRobe, ICON_DEFS, placeById, type EntreeDuJournal, type FaitApplique } from '../../src/noyau';
import { jouerLeTour, ouvrir, projeterLaPartie } from './partie';

/** Une rencontre jouée dans la session, au tour `numero`. */
interface RencontreDuTour { numero: number; jouee: RencontreJouee }
/** Les faits du tour `numero` joué dans la session que la chronique garde (`dansLaChronique`), pris au journal de ses
 *  appels au monde. */
interface ChroniqueDuTour { numero: number; faits: EntreeDuJournal[] }

/** Les genres des faits de la vie matérielle d'un membre : son logement payé ou quitté, ce qu'il reçoit, l'argent qu'il
 *  gagne ou perd, la faim et la soif où il tombe ou dont il sort. */
const GENRES_DE_LA_VIE_MATERIELLE: ReadonlySet<FaitApplique['genre']> = new Set(['logement', 'acquisition', 'argent', 'privation']);

/** L'entrée `e` du journal d'un tour va-t-elle à la chronique : un fait du tour, ou un fait de la vie matérielle. */
export const dansLaChronique = (e: EntreeDuJournal): boolean => e.sorte === 'tour' || (e.sorte === 'fait' && GENRES_DE_LA_VIE_MATERIELLE.has(e.fait.genre));

/** Les dessins des symboles, du registre des motifs, et ceux des emblèmes de la garde-robe. */
const MOTIFS = { ...CADRE_DES_MOTIFS, dessins: DESSINS_DES_MOTIFS, emblemes: Object.fromEntries(gardeRobe.flatMap((e) => (e.kind === 'embleme' ? [[e.id, e.svg]] : []))) };
/** Le dessin d'une icône du catalogue. */
const icone = (id: string) => ICON_DEFS[id].svg;

/** Où se tient la rencontre `r` de la partie `o` : son lieu, ou les deux bouts de sa route, et son nom. */
function endroit(o: PartieAuGroupe, r: RencontreJouee): { ou: RencontreDeLaCarte['ou']; nom: string } {
  const carte = o.partie.etat().worldMap!;
  if ('lieu' in r) return { ou: { lieu: r.lieu.lieu }, nom: placeById(carte, r.lieu.lieu)!.label };
  const route = carte.routes.find((x) => x.id === r.route)!;
  return { ou: { entre: [route.a.id, route.b.id] }, nom: `${placeById(carte, route.a.id)!.label} – ${placeById(carte, route.b.id)!.label}` };
}

/** Les compagnies de la rencontre `r` de la partie `o`, par leur nom. */
const compagniesDe = (o: PartieAuGroupe, r: RencontreJouee): string =>
  r.rapport.compagnies.map(({ id }) => o.partie.etat().compagnies.find((c) => c.id === id)!.label).join(' contre ');

/** La rencontre `i` de la session, `r`, à marquer et à revoir. */
function rencontreDeLaCarte(o: PartieAuGroupe, { numero, jouee }: RencontreDuTour, i: number): RencontreDeLaCarte {
  const { ou, nom } = endroit(o, jouee);
  return { ou, apercu: { nom: `Rencontre à ${nom}`, nature: `Tour ${numero}`, texte: compagniesDe(o, jouee) }, attrs: `data-revoir="${i}"`, geste: 'Revoir le combat' };
}

/** La liste des rencontres `rencontres` de la partie `o`, la dernière en tête, chacune que l'on revoit par son rang. */
const listeDesRencontres = (o: PartieAuGroupe, rencontres: readonly RencontreDuTour[]): string =>
  `<div class="rencontres">${rencontres.length
    ? rencontres.map((r, i) => {
      const x = rencontreDeLaCarte(o, r, i);
      return ligneDeListe({ marque: puce(), nom: esc(`${x.apercu.nature} · ${endroit(o, r.jouee).nom}`), precision: esc(x.apercu.texte ?? ''), fin: plaque(x.geste, x.attrs, { taille: 'petite' }) });
    }).reverse().join('')
    : '<p class="aucune">Aucune rencontre jouée.</p>'}</div>`;

/** La chronique des tours `tours`, le dernier en tête, chacun ses faits rédigés (`redigerLEntree`). */
const chronique = (tours: readonly ChroniqueDuTour[]): string =>
  `<div class="chronique">${tours.length
    ? tours.map(({ numero, faits }) => `<section class="tour-de-la-chronique"><p class="numero">Tour ${numero}</p><ol>${
      faits.flatMap((e) => { const texte = redigerLEntree(e); return texte === null ? [] : [`<li>${esc(texte)}</li>`]; }).join('')
    }</ol></section>`).reverse().join('')
    : '<p class="aucune">Aucun tour joué.</p>'}</div>`;

/** Ouvre la partie et la montre sous `page`, sur l'écran de la carte du monde, redessiné à chaque tour ; la vue et le
 *  choix survivent au tour, et se perdent au rechargement, comme les rencontres jouées et la chronique. */
export function demarrer(page: HTMLElement): void {
  page.innerHTML = '<div class="monde"></div><div class="combat" hidden></div>';
  installerLesSurvols((texte) => [document.createTextNode(texte)]);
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
      titre: { nom: 'Le Reikland', sous: quandDuMonde(o.partie.etat().gameTime), marque: `Tour ${numero}`, icone: icone('expedition/cartographie') },
      monde: p.monde!,
      motifs: MOTIFS,
      rencontres: rencontres.flatMap((r, i) => (r.numero === numero - 1 ? [rencontreDeLaCarte(o, r, i)] : [])),
      panneaux: [
        { id: 'chronique', nom: 'Chronique', icone: icone('navigation/compendium'), contenu: chronique(tours) },
        { id: 'rencontres', nom: 'Rencontres', icone: icone('action/attaquer'), contenu: listeDesRencontres(o, rencontres) },
      ],
      appel: { libelle: 'Tour suivant', attrs: 'data-tour', icone: icone('interface/fin-du-tour') },
      avertissement: refus,
      icones: { fermer: icone('interface/fermer'), zoomAvant: icone('interface/zoom-avant'), zoomArriere: icone('interface/zoom-arriere'), centrer: icone('interface/oeil') },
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
      issue: rencontres[Number(revoir.dataset.revoir)].jouee.combat, suite: '', fin: () => {}, habillage: {},
      icones: { combat: icone('action/attaquer'), journal: icone('navigation/compendium') },
      gloser: () => {},
    });
  });
}

if (import.meta.main) demarrer(document.getElementById('chroniques')!);
