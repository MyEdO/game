/** La consultation des colonies et des Entreprises, commune à la carte, au lieu et à l'interlude.
 * MyEdO/game#5236, #5481, #6503 */
import {
  catalogueDu,
  humanizeRefus,
  type Catalogue,
  domainesEnVue,
  formatMoney,
  fromBrass,
  jourImperial,
  libelleDuStatut,
  MINUTES_PER_DAY,
  ecartsDesHabitants,
  tientSonPoste,
  toDate,
  type EmploiEnArmes,
  type IconId,
  type Jeu,
} from '../noyau/index';
import { ligne, type Ligne } from './elements';

interface FaitDuDomaine { libelle: string; valeur: string }
/** `duGroupe` : le bien d'un héros du groupe (`biensDesHeros`). */
export interface EtablissementEnVue { id: string; nom: string; sorte: string; icone?: IconId; vacant?: boolean; entreprise: boolean; duGroupe?: true; faits: FaitDuDomaine[] }
/** Ce que demande la croissance suivante d'une colonie, et où elle en est si elle se compte. */
export interface PalierEnVue extends FaitDuDomaine { mesure: [batis: number, min: number] | null }
/** `stocks` : son fret, par marchandise ; `paliers` : ce que demandent ses croissances à venir ; `menaces` : la ruine annoncée, et ce que la campagne en dit, et le siège que le groupe n'y tient plus. Lustria 86 l.40, l.64, l.100 ; Lustria 87 l.15 */
export interface ColonieEnVue { ravitaillement: number; stocks: FaitDuDomaine[]; paliers: PalierEnVue[]; menaces: string[] }
/** Ce qui menace la colonie, une ligne d'alerte chacun ; hors d'une colonie, rien. */
export const lignesDesMenaces = (colonie: Pick<ColonieEnVue, 'menaces'> | null): Ligne[] => (colonie?.menaces ?? []).map((m, i) => ligne(`menace/${i}`, m, 'alerte'));
export interface DomaineEnVue { id: string; nom: string; colonie: ColonieEnVue | null; ici: boolean; faits: FaitDuDomaine[]; etablissements: EtablissementEnVue[] }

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

type Palier = NonNullable<ReturnType<typeof domainesEnVue>[number]['colonie']>['paliers'][number];
const demande = (d: Palier['demande']): string => {
  switch (d.genre) {
    case 'structures': return `${d.min} structures${d.sortes.length > 3 ? '' : ` parmi ${d.sortes.join(', ')}`} (${d.batis} ${d.batis > 1 ? 'bâties' : 'bâtie'})`;
    case 'mecene': return 'un mécène';
    case 'condition': return d.texte;
    default: return d.de.map(demande).join(d.genre === 'tous' ? ' et ' : ', ou ');
  }
};
/** Ce que demande la croissance `p`. */
const palier = ({ taille, richesse, demande: d }: Palier): PalierEnVue => ({
  ...fait(taille === undefined ? `Pour une Richesse de ${richesse}` : `Pour une Taille de ${taille}`, demande(d)), mesure: d.genre === 'structures' ? [d.batis, d.min] : null,
});
/** La ruine annoncée : à partir de quand elle tombe, et ce que la campagne en dit. */
const menaceDe = ({ jour, recit }: { jour?: number; recit?: string }, cat: Catalogue): string => [
  recit ?? 'La ruine de la colonie est annoncée.', ...(jour === undefined ? [] : [`Vous avez jusqu’au ${jourImperial(toDate((jour - 1) * MINUTES_PER_DAY, cat))}.`]),
].join(' ');

/** Le siège que le groupe ne tient plus : qui vient, et ce qui les arrête. */
const SIEGE_PERDU = 'Votre Capitole ne gouverne plus la colonie : sa réputation est tombée. Des rivaux viendront la prendre tant que vous n’aurez pas rebâti ce qui lui manque.';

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
      faits.push(...colonie.paliers.map(palier));
      if (!lieu.fret.length) faits.push(fait('Fret', 'Aucun stock'));
    }
    const stocks = lieu.fret.map((lot) => fait(lot.nom, lot.enc + ' Enc.'));
    faits.push(...stocks);
    return {
      id: lieu.id, nom: lieu.nom, ici: lieu.ici, faits,
      colonie: colonie ? { ravitaillement: colonie.ravitaillement, stocks, paliers: colonie.paliers.map(palier), menaces: [...(colonie.ruine ? [menaceDe(colonie.ruine, cat)] : []), ...(colonie.dechue ? [SIEGE_PERDU] : [])] } : null,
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

/** Ce que les rues d'une ville demandent à la partie `etat` : l'habitant en armes y tient-il encore son poste, et ce qui a changé à chacun. MyEdO/game#7672, MyEdO/game#8169 */
export const ruesDeLaPartie = (etat: () => Jeu) => ({
  auPoste: (emploi: EmploiEnArmes, rang: number): boolean => tientSonPoste(etat(), emploi, rang),
  ecarts: () => ecartsDesHabitants(etat()),
});
