/** Les graines dont les dés mènent la recette de l'expédition à son retour, à un arrêt en route, à la victoire et à la
 *  ruine : les premières où le parcours de la recette, joué au pilote, y arrive (`premierePartie`).
 *  MyEdO/game#6509, MyEdO/game#7188 */
import type { PartieDeLHote } from '../../../src/hote/jouerLeJeu';
import { NOM_DE_VERBE } from '../../../src/hote/verbes.generated';
import { COLONIE } from '../cote';
import { cycle } from '../cycle';
import { pilote, premierePartie } from '../pilote.testkit';

/** Les commandes de la compagnie qui pille les pyramides. */
const PILLAGE = ['pyramides-des-lianes', NOM_DE_VERBE.entrerAuSite, 'fouille/', NOM_DE_VERBE.quitterLeSite];

/** La compagnie pille les pyramides, passe au marché de Swamp Town et rentre assez valide pour ouvrir l'interlude. */
function expedition(o: PartieDeLHote): boolean {
  const { passer, choisir } = pilote(o);
  for (const id of [...PILLAGE, 'swamp-town', NOM_DE_VERBE.ouvrirLeMarche, COLONIE]) choisir(id);
  passer(() => !!o.partie.etat().interlude);
  return !!o.partie.etat().interlude;
}

/** Des pyramides pillées à Swamp Town, la compagnie s'arrête en route : l'écran tient le récit de son voyage. */
function arret(o: PartieDeLHote): boolean {
  const { passer, choisir } = pilote(o);
  for (const id of [...PILLAGE, 'swamp-town']) choisir(id);
  const arretee = () => o.partie.etat().travelRecap?.status === 'stalled';
  passer(arretee);
  return arretee();
}

/** Deux coupes de bois financent la fortification et le lieu de divertissement, entre deux retours de Swamp Town ; la colonie
 *  établie, la compagnie y retourne faire commerce. */
function victoire(o: PartieDeLHote): true | undefined {
  const { passer, choisir, pratiquer } = pilote(o);
  const activites = () => passer(() => o.partie.etat().interlude?.phase === 'activities' && !o.partie.etat().pendingActivity && !o.partie.etat().pendingCascade);
  const travailler = (rang: number, activite: string, batiment?: string) => {
    pratiquer(o.partie.etat().party[rang]!.id, activite, batiment);
    activites();
  };
  activites();
  travailler(0, 'deforestation');
  travailler(1, 'courtiser-un-mecene');
  choisir('swamp-town');
  choisir(COLONIE);
  activites();
  travailler(2, 'deforestation');
  travailler(0, 'construction', 'fortification');
  travailler(1, 'construction', 'lieu-de-divertissement');
  if (cycle(o).issue !== 'victoire') return undefined;
  passer();
  choisir('swamp-town');
  passer();
  return cycle(o).objectif === 'Faire commerce' || undefined;
}

/** La ruine s'annonce à la première semaine et frappe au retour de Swamp Town. Lustria 87 l.15 */
function ruine(o: PartieDeLHote): true | undefined {
  const { passer, choisir } = pilote(o);
  passer();
  if (!o.partie.etat().ruinesAnnoncees[COLONIE]) return undefined;
  choisir('swamp-town');
  choisir(COLONIE);
  passer(() => cycle(o).issue === 'defaite');
  return cycle(o).issue === 'defaite' || undefined;
}

/** La première graine où `parcours` aboutit, et ce qu'il y rend (`premierePartie`). */
export function premiere<T>(parcours: (o: PartieDeLHote) => T | false | undefined): { graine: number; rendu: T } {
  const { graine, o, rendu } = premierePartie(parcours);
  o.partie.fermer();
  return { graine, rendu };
}

export const parties = () => ({ expedition: premiere(expedition).graine, arret: premiere(arret).graine, victoire: premiere(victoire).graine, ruine: premiere(ruine).graine });
