/**
 * LES POLITIQUES DES FACTIONS (`ReglageDuTour.politiques`) : ce que chacune poursuit, choisi à la clôture du tour où un premier du mois
 * passe, gardé dans un état de campagne que lisent les annonces, et les buts qu'il donne à ses compagnies (`butsDe`). MyEdO/game#8011
 */
import { evalCondition } from '../engine/conditionsDuFlux';
import { catalogueDu } from '../engine/catalogueDu';
import { echeancesFranchies } from '../engine/clock';
import { garanti } from '../lib/garanti';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { etatDePolitique, valeurDEtat } from '../data/schemas/defs-scenes/formes-d-etat';
import type { Id } from '../data/schemas/grammaire/ref';
import { conditionCtxDe } from './bourseFlow';
import { enLice } from './compagnies';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { forcesHostiles } from './tourDeCampagne/forces';
import { journaliser } from './tourDeCampagne/journal';
import { aSaPlaceAuLieu } from './tourDeCampagne/presence';
import { politiquesDu } from './tourDeCampagne/reglage';

/** Un premier du mois est-il passé depuis le début du tour de `s`. PUR. */
export const moisPasse = (s: Jeu & Partial<CatalogueDeLaPartie>): boolean => {
  const { debut } = garanti(s.tourDeCampagne, 'tour', 'tour de campagne');
  return echeancesFranchies(debut, s.gameTime, { mois: 1 }, debut, catalogueDu(s)).length > 0;
};

/** Un hostile est-il à une place de l'une des compagnies en lice de la faction `faction`, ou y marche-t-il, à ce qu'elle voit
 *  (`forcesHostiles`, `aSaPlaceAuLieu`) ? PUR. */
const estMenacee = (s: Jeu & CatalogueDeLaPartie, faction: Id<'faction'>): boolean =>
  s.compagnies.some((c) => c.faction === faction && enLice(s, c) && [...forcesHostiles(s, c).compagnies.keys()].some((lieu) => aSaPlaceAuLieu(s, c, lieu)));

/** Chaque faction à politique qui a une compagnie en lice, ou dont la levée attend une Condition (`LeveeDeFaction.when`), prend le premier choix recevable de la sienne quand elle n'en a pas, qu'un
 *  premier du mois est passé depuis le début du tour, que le sien ne l'est plus, ou qu'un choix `urgent` qui le précède le devient ;
 *  un choix qui change relâche le motif gardé de ses compagnies, et s'écrit au journal, sauf ceux du premier tour. Valeur maison.
 *  MyEdO/game#8011 ; MyEdO/game#8124 */
export function suivreLesPolitiques(get: Get, set: Set): void {
  const { reglageDuTour, tourDeCampagne } = get();
  if (!reglageDuTour?.politiques) return;
  const cat = catalogueDu(get());
  const { numero } = garanti(tourDeCampagne, 'tour', 'tour de campagne');
  const nouveauMois = moisPasse(get());
  for (const [faction, choix] of politiquesDu(reglageDuTour)) {
    const s = get();
    if (!reglageDuTour.levees?.[faction]?.when && !s.compagnies.some((c) => c.faction === faction && enLice(s, c))) continue;
    const { id: etat } = garanti(etatDePolitique(s.campaignNarratif?.etats, faction), faction, 'état de la politique');
    const ctx = conditionCtxDe(s);
    const menacee = choix.some((c) => c.siMenacee) && estMenacee(s, faction);
    const recevables = choix.filter((c) => (!c.siMenacee || menacee) && (!c.when || evalCondition(c.when, ctx, cat)));
    const actuelle = s.etats[etat];
    const rang = recevables.findIndex((c) => c.valeur === actuelle);
    if (rang >= 0 && !nouveauMois && !recevables.slice(0, rang).some((c) => c.urgent)) continue;
    const { valeur } = garanti(recevables[0], etat, 'choix de politique');
    if (valeur === actuelle) continue;
    set((x: Jeu) => ({
      etats: { ...x.etats, [etat]: valeur },
      compagnies: x.compagnies.map((c) => {
        if (c.faction !== faction || !c.pilotage?.motif) return c;
        const { motif: _relache, ...pilotage } = c.pilotage;
        return { ...c, pilotage };
      }),
    }));
    if (numero === 1) continue;
    const nom = garanti(valeurDEtat(s.campaignNarratif?.etats, etat, valeur), valeur, 'valeur d’état').label;
    journaliser(get, { genre: 'politique', numero, faction: { id: faction, nom: refLabel('factions', { id: faction }, undefined, cat) }, choix: { id: valeur, nom } });
  }
}
