/** La consultation des colonies et des Entreprises, commune à la carte, au lieu et à l'interlude.
 * MyEdO/game#5236, #5481, #6503 */
import { domainesEnVue, mondeEnVue, formatMoney, fromBrass, libelleDuStatut, type IconId, type Jeu } from '../noyau/index';

interface FaitDuDomaine { libelle: string; valeur: string }
export interface EtablissementEnVue { id: string; nom: string; sorte: string; icone?: IconId; vacant?: boolean; entreprise: boolean; faits: FaitDuDomaine[] }
export interface DomaineEnVue { id: string; nom: string; colonie: boolean; port?: boolean; ici: boolean; faits: FaitDuDomaine[]; etablissements: EtablissementEnVue[] }

const fait = (libelle: string, valeur: string | number): FaitDuDomaine => ({ libelle, valeur: String(valeur) });
const somme = (n: number) => formatMoney(fromBrass(n));
const occupation = ({ tenant, factions }: { tenant: string | null; factions: string[] }): FaitDuDomaine[] => [
  ...(tenant ? [fait('Tenu par', tenant)] : []),
  ...(factions.length ? [fait('Présences', factions.join(', '))] : []),
];

export function domainesDeLaPartie(etat: Jeu): DomaineEnVue[] {
  return domainesEnVue(etat).map((lieu) => {
    const { colonie, taille, richesse } = lieu;
    const faits = occupation(lieu);
    if (taille !== undefined) faits.push(fait('Taille', taille));
    if (richesse !== undefined) faits.push(fait('Richesse', richesse));
    if (colonie) {
      faits.push(fait('Ravitaillement', colonie.ravitaillement), fait('Commerce', colonie.commerce ? 'Ouvert' : 'Fermé'));
      if (colonie.echange) faits.push(fait('Ravitaillement échangé', colonie.echange));
      if (colonie.mecene) faits.push(fait('Mécène', colonie.mecene));
      if (colonie.jungle) faits.push(fait('Déforestations nécessaires', colonie.jungle));
      if (colonie.blocus) faits.push(fait('Blocus', 'En cours'));
      if (colonie.ruine) faits.push(fait('Ruine', 'Annoncée'));
      if (!lieu.fret.length) faits.push(fait('Fret', 'Aucun stock'));
    }
    for (const lot of lieu.fret) faits.push(fait(lot.nom, lot.enc + ' Enc.'));
    return {
      id: lieu.id, nom: lieu.nom, ici: lieu.ici, colonie: !!colonie, port: lieu.port, faits,
      etablissements: lieu.etablissements.map(({ id, nom, sorte, icone, tenue, niveau, effectif, vacant, refus, desc, entreprise, offres }) => {
        const lignes = tenue ? occupation(tenue) : [];
        if (desc) lignes.push(fait('Description', desc));
        if (refus) lignes.push(fait('Accès', refus));
        if (niveau !== undefined) lignes.push(fait('Niveau', niveau));
        if (effectif !== undefined && effectif !== niveau) lignes.push(fait('Niveau effectif', effectif));
        if (colonie || vacant) lignes.push(fait('Structure', vacant ? 'Vacante' : 'En fonction'));
        for (const offre of offres) lignes.push(fait(offre.sens === 'achat' ? 'Importation' : offre.sens === 'vente' ? 'Exportation' : 'Prestation', offre.nom));
        if (entreprise) {
          const { dette, associes, revenus } = entreprise;
          for (const a of associes) lignes.push(fait(a.nom ?? 'Associé', somme(a.apport)));
          if (dette) {
            lignes.push(fait('Créancier', dette.creancier), fait('Dette', somme(dette.montant)),
              fait('Intérêts', somme(dette.interet)), fait('Impayés', dette.impayes));
          } else lignes.push(fait('Dette', 'Aucune'));
          for (const r of revenus) lignes.push(fait(r.nom, libelleDuStatut(r.statut)));
        }
        if (!lignes.length) lignes.push(fait('Prestations', 'Aucune offre disponible'));
        return { id, nom, sorte, icone, vacant, entreprise: !!entreprise, faits: lignes };
      }),
    };
  });
}

/** Le tracé de la carte associe les domaines aux lieux et aux trajets de la partie. */
export function planDesDomaines(etat: Jeu) {
  const plan = mondeEnVue(etat);
  if (!plan) return;
  return { lieux: plan.lieux, routes: plan.routes };
}
