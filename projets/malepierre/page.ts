/** Les données et gestes de la page de compagnie de Malepierre. MyEdO/game#5236, #5742, #5201 */
import { pageDeGestion, zoneDeLaBande, type GestionDeCompagnie } from '../../hotes/pions/partieDeGestion';
import { t } from '../../src/i18n';
import { NOM_DE_VERBE } from '../../src/hote/verbes.generated';
import {
  candidatsOfferts, compagnieParId, creationDuSiege, formatMoney, gesteDuRepos, membresDeLaCompagnieDuGroupe, partieEnCours, totalDesBourses, type Jeu, humanizeRefus,
} from '../../src/noyau';
import { constaterLaBandeAneantie, entrerEnBataille, solderLaBataille } from './bataille';
import { sceneDuPaquet } from './contenu';
import {
  JEU, entrerALaBande, garder, leverLaBande, leverLaBandeAdverse, leverLesCandidats, lierAuChef, MEMBRES_POUR_LIVRER, optionsDuMembre,
  ouvrir, ouvrirLInterlude, peutSeBattre, refusDeLivrer, refusDuJeu, renvoyerLaBandeAdverse, reprendre,
} from './partie';

/** Hommes de main à louer à l'ouverture, valeur d'adaptation. MyEdO/game#5201 § 7 */
const CANDIDATS = 9;
const sansMembre = (etat: Jeu) => (membresDeLaCompagnieDuGroupe(etat).some((h) => !h.dead) ? null : t('malepierre.refus.bandeVide'));

/** La compagnie de Malepierre à la page de gestion. */
export const gestion: GestionDeCompagnie = {
  ouvrir, reprendre, garder, jeu: JEU, refusDuJeu,
  accueil: { sur: 'Warhammer Fantasy', nom: 'Malepierre', campagne: 'La bande', decor: ['accueil-couchant'] },
  candidats: (o) => leverLesCandidats(o, CANDIDATS),
  fondation: (etat) => !partieEnCours(etat) && (sansMembre(etat) !== null
    || (etat.party.length < MEMBRES_POUR_LIVRER && candidatsOfferts(etat).length > 0)),
  composer: { id: 'composer', titre: 'malepierre.fonder.prete', desc: () => t('malepierre.fonder.desc', { n: MEMBRES_POUR_LIVRER - 1 }), jouer: (o) => leverLaBande(o, MEMBRES_POUR_LIVRER) },
  onglets: { partie: 'malepierre.onglet.partie', bande: 'malepierre.onglet.bande' },
  bande: (etat) => zoneDeLaBande(membresDeLaCompagnieDuGroupe(etat), (c) => formatMoney(totalDesBourses([c]))),
  bataille: {
    id: 'bataille', titre: 'malepierre.geste.bataille', refus: refusDeLivrer,
    ouvrir(o) {
      const etat = o.partie.etat();
      const effectif = etat.party.filter((h) => peutSeBattre(etat, h)).length;
      const adversaire = leverLaBandeAdverse(o, effectif);
      const { entree, chefAdverse } = entrerEnBataille(o, adversaire);
      return {
        entree,
        terminer(resoudre) {
          const { party } = o.partie.etat();
          const morts = party.filter((h) => h.dead).map((h) => h.id);
          if (morts.length < party.length) {
            resoudre(solderLaBataille(o, chefAdverse));
            if (morts.length) resoudre(o.partie.renvoyerLesHeros(morts, 'compagnie'));
          }
          resoudre(renvoyerLaBandeAdverse(o, adversaire));
          if (morts.length === party.length) resoudre(constaterLaBandeAneantie(o));
        },
      };
    },
  },
  gestes: [
    {
      id: 'dormir', titre: 'usable.dormir', refus: (etat) => humanizeRefus(gesteDuRepos(etat).refus, etat.catalogue) ?? sansMembre(etat),
      jouer(o) {
        const { geste } = gesteDuRepos(o.partie.etat());
        return { type: geste.verbe, args: geste.args };
      },
    },
    { id: 'bourg', titre: 'malepierre.geste.bourg', refus: sansMembre, jouer: (o) => o.partie.entrer({ scene: sceneDuPaquet('bourg') }) },
    { id: 'interlude', titre: 'malepierre.interlude', refus: (etat) => sansMembre(etat) ?? (etat.scene ? null : t('malepierre.refus.interlude')), jouer: ouvrirLInterlude },
  ],
  avantCreation(o) {
    if (creationDuSiege(o.partie.etat())) return null;
    const compagnie = o.partie.etat().compagnieDuGroupe;
    return { type: NOM_DE_VERBE.ouvrirLaCreation, args: [{ compagnie, options: optionsDuMembre(o, compagnie) }] };
  },
  // Le dé d'un engagé tombe à sa fenêtre : il entre à la bande une fois qu'elle est fermée.
  apres(o) {
    const etat = o.partie.etat();
    if (etat.pendingCascade) return { journal: [] };
    const arrives = compagnieParId(etat, etat.compagnieDuGroupe)!.reserve.map((r) => r.heros).filter((h) => h.gages && h.patron === undefined && !h.dead);
    const entrees = arrives.map((h) => entrerALaBande(o, h.id));
    return {
      journal: [...entrees.flatMap((e) => ('refus' in e ? [] : e.journal)), ...lierAuChef(o)],
      refus: entrees.flatMap((e) => ('refus' in e ? [e.refus] : []))[0],
    };
  },
};

export const demarrer = pageDeGestion(gestion);
if (import.meta.main) await demarrer();
