/** Les données et gestes de la page de compagnie de Malepierre. MyEdO/game#5236, #5742, #5201 */
import { demarrerLaGestion, type GestionDeCompagnie } from '../../hotes/pions/partieDeGestion';
import { racineDeLaPage } from '../../hotes/pions/page';
import { graineDEntropie } from '../../src/hote/entropie';
import { jouerLeJeu, jouerLeResultat } from '../../src/hote/jouerLeJeu';
import { stockageWeb } from '../../src/hote/stockageWeb';
import { NOM_DE_VERBE } from '../../src/hote/verbes.generated';
import type { Stockage } from '../../src/lib/stockage';
import {
  candidatsOfferts, creationDuSiege, fenetreDuJeu, formatMoney, gesteDuRepos, membresDeLaCompagnieDuGroupe, partieEnCours, totalDesBourses, type Jeu,
} from '../../src/noyau';
import { entrerEnBataille, solderLaBataille } from './bataille';
import { bourg } from './bourg';
import {
  ecranDe, entrerALaBande, garder, leverLaBande, leverLaBandeAdverse, leverLesCandidats, lierAuChef, MEMBRES_POUR_LIVRER, optionsDuMembre,
  ouvrir, ouvrirLInterlude, refusDeLivrer, refusDuJeu, renvoyerLaBandeAdverse, reprendre, sauvegardes, titreDeLaFondation,
} from './partie';

/** Hommes de main à louer à l'ouverture, valeur d'adaptation. MyEdO/game#5201 § 7 */
const CANDIDATS = 9;
const sansMembre = (etat: Jeu) => (membresDeLaCompagnieDuGroupe(etat).some((h) => !h.dead) ? null : '');

const gestion: GestionDeCompagnie = {
  ouvrir, reprendre, garder, sauvegardes, zones: ecranDe, titre: titreDeLaFondation,
  candidats: (o) => leverLesCandidats(o, CANDIDATS),
  fondation: (etat) => !partieEnCours(etat) && (sansMembre(etat) !== null
    || (etat.party.length < MEMBRES_POUR_LIVRER && candidatsOfferts(etat).length > 0)),
  composer: { id: 'composer', titre: 'malepierre.fonder.prete', jouer: (o) => leverLaBande(o, MEMBRES_POUR_LIVRER) },
  onglets: { partie: 'malepierre.onglet.partie', bande: 'malepierre.onglet.bande' },
  bande: (etat) => ({ membres: membresDeLaCompagnieDuGroupe(etat), bourseDe: (c) => formatMoney(totalDesBourses([c])) }),
  lieu: (etat) => etat.interlude ? (fenetreDuJeu(etat)?.cle === 'interlude' ? 'lieu' : 'panneau') : null,
  bataille: {
    id: 'bataille', titre: 'malepierre.geste.bataille', refus: refusDeLivrer,
    ouvrir(o) {
      const effectif = o.partie.etat().party.filter((h) => !h.dead).length;
      const { adversaire, journal } = leverLaBandeAdverse(o, effectif);
      const { entree, chefAdverse } = entrerEnBataille(o, adversaire);
      return {
        journal, entree,
        terminer(resoudre) {
          resoudre(solderLaBataille(o, chefAdverse));
          const morts = o.partie.etat().party.filter((h) => h.dead).map((h) => h.id);
          if (morts.length) resoudre(o.partie.renvoyerLesHeros(morts, 'compagnie'));
          resoudre(renvoyerLaBandeAdverse(o, adversaire));
        },
      };
    },
  },
  gestes: [
    {
      id: 'dormir', titre: 'usable.dormir', refus: (etat) => gesteDuRepos(etat).refus ?? sansMembre(etat),
      jouer(o, panneau) {
        const { geste } = gesteDuRepos(o.partie.etat());
        return jouerLeJeu(o, { type: geste.verbe, args: geste.args }, panneau);
      },
    },
    { id: 'bourg', titre: 'malepierre.geste.bourg', refus: sansMembre, jouer: (o, p) => jouerLeResultat(o, o.partie.entrer({ scene: bourg() }), p) },
    { id: 'interlude', titre: 'malepierre.interlude', refus: sansMembre, jouer: (o, p) => jouerLeResultat(o, ouvrirLInterlude(o), p) },
  ],
  jouer(o, jeu, panneau) {
    const refus = refusDuJeu(o.partie.etat(), jeu);
    if (refus) throw new Error(refus);
    const journal = [];
    if ('creation' in jeu && jeu.creation?.geste === 'ouvrir' && !creationDuSiege(o.partie.etat())) {
      const compagnie = o.partie.etat().compagnieDuGroupe;
      const ouverture = jouerLeJeu(o, { type: NOM_DE_VERBE.ouvrirLaCreation, args: [{ compagnie, options: optionsDuMembre(o, compagnie) }] }, panneau);
      panneau = ouverture.panneau;
      journal.push(...ouverture.journal);
    }
    const coup = jouerLeJeu(o, jeu, panneau);
    journal.push(...coup.journal);
    const candidat = 'type' in jeu && jeu.type === NOM_DE_VERBE.changerDeCompagnie ? jeu.args[0] : undefined;
    let raison;
    if (typeof candidat === 'string') {
      const entree = entrerALaBande(o, candidat);
      if ('refus' in entree) raison = entree.refus;
      else journal.push(...entree.journal);
    }
    journal.push(...lierAuChef(o));
    return { ...coup, journal, refus: raison };
  },
};

export const demarrer = (racine: HTMLElement, stockage: Stockage | null, graine: number): void => demarrerLaGestion(racine, stockage, graine, gestion);
if (import.meta.main) demarrer(racineDeLaPage(), stockageWeb('localStorage'), graineDEntropie());
