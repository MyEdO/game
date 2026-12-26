/** La consultation des colonies et des Entreprises, commune à la carte, au lieu et à l'interlude.
 * MyEdO/game#5236, #5481, #6503 */
import {
  catalogueDu,
  humanizeRefus,
  type Catalogue,
  domainesEnVue,
  formatMoney,
  fromBrass,
  libelleDuStatut,
  tientSonPoste,
  type EmploiEnArmes,
  type IconId,
  type Jeu,
} from '../noyau/index';

interface FaitDuDomaine { libelle: string; valeur: string }
/** `duGroupe` : le bien d'un héros du groupe (`biensDesHeros`). */
export interface EtablissementEnVue { id: string; nom: string; sorte: string; icone?: IconId; vacant?: boolean; entreprise: boolean; duGroupe?: true; faits: FaitDuDomaine[] }
export interface DomaineEnVue { id: string; nom: string; colonie: boolean; ici: boolean; faits: FaitDuDomaine[]; etablissements: EtablissementEnVue[] }

const fait = (libelle: string, valeur: string | number): FaitDuDomaine => ({ libelle, valeur: String(valeur) });
const somme = (n: number) => formatMoney(fromBrass(n));
type MarqueEnVue = ReturnType<typeof domainesEnVue>[number]['etablissements'][number]['marques'][number];
const UNITES: Record<NonNullable<MarqueEnVue['borne']>, readonly [string, string]> = {
  cloture: ['interlude', 'interludes'], aventure: ['aventure', 'aventures'], semaine: ['semaine', 'semaines'], mois: ['mois', 'mois'],
};
const etatDeLaMarque = ({ nom, conscience, compte, reste, borne, absents }: MarqueEnVue): FaitDuDomaine => fait(nom, [
  ...(conscience === undefined ? [] : [conscience]),
  ...(absents ? [`${compte ?? 1} en absence`] : compte === undefined ? [] : [compte]),
  ...(reste === undefined || !borne ? [] : [`encore ${reste} ${UNITES[borne][reste > 1 ? 1 : 0]}`]),
].join(', ') || 'Oui');
const occupation = ({ tenant, factions }: { tenant: string | null; factions: string[] }): FaitDuDomaine[] => [
  ...(tenant ? [fait('Tenu par', tenant)] : []),
  ...(factions.length ? [fait('Présences', factions.join(', '))] : []),
];

type GardeEnVue = ReturnType<typeof domainesEnVue>[number]['garde'];
const POSTES: Record<GardeEnVue['postes'][number]['poste'], string> = { garnison: 'Garnison', guet: 'Guet', milice: 'Milice' };
/** Ce que le groupe sait d'une garde qu'il ne compte pas de ses yeux. MyEdO/game#7710 */
const gardeSue = ({ hommes, jours, notoire }: NonNullable<GardeEnVue['sue']>): string => [
  hommes ? `environ ${hommes} ${hommes > 1 ? 'hommes' : 'homme'}, dit-on` : 'personne, dit-on',
  ...(notoire || !jours ? [] : [`il y a ${jours} ${jours > 1 ? 'jours' : 'jour'}`]),
].join(', ');
/** Les hommes d'un lieu, ses travaux et l'humeur de ses habitants. MyEdO/game#7672 */
const garde = ({ sue, postes, travaux, jauges }: GardeEnVue): FaitDuDomaine[] => [
  ...(sue ? [fait('Gardé par', gardeSue(sue))] : []),
  ...postes.map(({ poste, hommes, auTravail, morts, refuse, chef }) => fait(POSTES[poste], [
    `${hommes} ${hommes > 1 ? 'hommes' : 'homme'}`,
    ...(auTravail ? [`${auTravail} aux travaux`] : []), ...(morts ? [`${morts} à remplacer`] : []), ...(refuse ? ['refuse de servir'] : []),
    ...(chef === undefined ? [] : [chef === null ? 'sans chef' : `chef : ${chef}`]),
  ].join(', '))),
  ...travaux.map(({ nom, faites, journees }) => fait(nom, `${faites} / ${journees} journées`)),
  ...jauges.map(({ nom, palier }) => fait(nom, palier ?? '')),
];

export function domainesDeLaPartie(etat: Jeu & { readonly catalogue?: Catalogue }): DomaineEnVue[] {
  const cat = catalogueDu(etat);
  return domainesEnVue(etat).map((lieu) => {
    const { colonie, taille, richesse } = lieu;
    const faits = [...occupation(lieu), ...garde(lieu.garde)];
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
      id: lieu.id, nom: lieu.nom, ici: lieu.ici, colonie: !!colonie, faits,
      etablissements: lieu.etablissements.map(({ id, nom, sorte, icone, tenue, niveau, effectif, places, marques, vacant, refus, duGroupe, desc, entreprise, offres }) => {
        const lignes = tenue ? occupation(tenue) : [];
        if (desc) lignes.push(fait('Description', desc));
        if (refus) lignes.push(fait('Accès', humanizeRefus(refus, cat)));
        if (niveau !== undefined) lignes.push(fait('Niveau', niveau));
        if (effectif !== undefined && effectif !== niveau) lignes.push(fait('Niveau effectif', effectif));
        if (places !== undefined) lignes.push(fait('Places libres', places));
        lignes.push(...marques.map(etatDeLaMarque));
        if (colonie || vacant) lignes.push(fait('Structure', vacant ? 'Vacante' : 'En fonction'));
        for (const offre of offres) lignes.push(fait(offre.sens === 'achat' ? 'Importation' : offre.sens === 'vente' ? 'Exportation' : 'Prestation', offre.nom));
        if (entreprise) {
          const { dette, associes, atelier, revenus } = entreprise;
          for (const a of associes) lignes.push(fait(a.nom ?? 'Associé', somme(a.apport)));
          if (dette) {
            lignes.push(fait('Créancier', dette.creancier), fait('Dette', somme(dette.montant)),
              fait('Intérêts', somme(dette.interet)), fait('Impayés', dette.impayes));
          } else lignes.push(fait('Dette', 'Aucune'));
          if (atelier) lignes.push(fait('Atelier', atelier));
          for (const r of revenus) lignes.push(fait(r.nom, libelleDuStatut(r.statut)));
        }
        if (!lignes.length) lignes.push(fait('Prestations', 'Aucune offre disponible'));
        return { id, nom, sorte, icone, vacant, entreprise: !!entreprise, ...(duGroupe ? { duGroupe } : {}), faits: lignes };
      }),
    };
  });
}

/** Ce que les rues d'une ville demandent à la partie `etat` : l'habitant en armes y tient-il encore son poste. MyEdO/game#7672 */
export const presenceAuPoste = (etat: () => Jeu) => (emploi: EmploiEnArmes, rang: number): boolean => tientSonPoste(etat(), emploi, rang);
