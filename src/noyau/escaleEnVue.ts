/** Les services du port ouvert. Les devis et les refus sont ceux des gestes à quai. MDG 54-81, MyEdO/game#6506 */
import { porteursDeLaCotisation } from './bourseFlow';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { catalogueDu } from '../engine/catalogueDu';
import { weeklyCrewWageBrass } from '../engine/crewMorale';
import { enCo, fromBrass, toBrass, toMoney } from '../engine/money';
import { litresParTonneau } from '../engine/seaNavigation';
import { rationsDeCale, type QuantitesDeCarburant, type QuantitesDeVivres } from '../engine/provisions';
import { cargoTotalEnc } from '../engine/cargo';
import { encEmbarquable, nomDuNavire, postesRecrutables, recruesSansSurcharge, surchargeDuNavireDeCampagne } from './carriers';
import type { CampaignVessel, Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { devisDAvitaillement, refusAQuai, refusDeDebarquement, refusDEmbauche, refusDeGesteAQuai, rolesRecrutables, type MaterielARemplacer } from './portFlow';
import { ameliorationsAuChantier, devisDeChantier } from './voyageEnMer/chantier';

/** Ce que le joueur compose à quai avant de le jouer : les recrues d'un rôle, les vivres, les tonneaux et le carburant à embarquer. */
export interface CompositionAQuai { embauche?: { role: string; recrues: number }; vivres?: QuantitesDeVivres; tonneaux?: number; carburants?: QuantitesDeCarburant }

/** L'avitaillement du navire de campagne `vessel` au lieu du groupe (`devisDAvitaillement`) : les vivres et l'eau là où
 *  le quai les vend, le matériel de bord et l'armement à remplacer, le carburant qu'il brûle, son Enc en cale et ce qu'elle en prend encore, et le devis de ce que
 *  `compose` y prépare. PUR. MDG 76 l.5-18 ; EER 014 l.43, l.79 */
export function avitaillementEnVue(s: Jeu & Partial<CatalogueDeLaPartie>, vessel: CampaignVessel, { vivres: quantites = {}, tonneaux = 0, carburants: pleins = {} }: Omit<CompositionAQuai, 'embauche'> = {}) {
  const cat = catalogueDu(s);
  const refus = refusDeGesteAQuai(s);
  const devis = devisDAvitaillement(s, quantites, tonneaux, pleins);
  const nomme = (id: string, categorie: MaterielARemplacer['categorie'] = 'trappings') => refLabel(categorie, { id }, undefined, cat);
  const vivres = refus || vessel.provisions == null ? [] : devis.vivres.map(({ id, prix }) => ({ id, prix, nom: nomme(id) }));
  const materiel = devis.refusDuCarburant ? [] : devis.materiel.map((m) => ({ ...m, nom: nomme(m.id, m.categorie) }));
  const eau = refus || vessel.waterLitres == null ? null : { prix: devis.tonneau, litres: litresParTonneau(cat), reserve: vessel.waterLitres };
  const carburants = devis.carburants.map(({ id, prixGold }) => ({
    id, prix: enCo(prixGold), nom: refLabel('cargoes', { id }, undefined, cat), enCale: cargoTotalEnc(vessel.cargo ?? [], id), max: encEmbarquable(s, cat),
  }));
  return {
    nom: nomDuNavire(vessel, cat), eau, vivres, materiel, carburants, rations: vessel.provisions == null ? null : rationsDeCale(vessel.provisions),
    devis: {
      lignes: [
        ...[...devis.vivres, ...devis.materiel].flatMap(({ id, prix }) => (quantites[id] ? [{ id, nombre: quantites[id], prix, montant: fromBrass(quantites[id] * toBrass(prix)) }] : [])),
        ...devis.carburants.flatMap(({ id, prixGold }) => (pleins[id] ? [{ id, nombre: pleins[id], prix: enCo(prixGold), montant: enCo(pleins[id] * prixGold) }] : [])),
      ],
      eau: tonneaux ? { nombre: tonneaux, prix: devis.tonneau, montant: fromBrass(tonneaux * toBrass(devis.tonneau)) } : null,
      total: devis.total, refus: devis.refus,
    },
    refus: eau || vivres.length || materiel.length ? null : carburants.length ? devis.refusDuCarburant : refus ?? { motif: 'vivresSansSuivi' as const },
  };
}

/** Les services du port ouvert, et le devis de ce que `compose` y prépare ; `null` hors d'un port ou sans navire. */
export function escaleEnVue(s: Jeu & Partial<CatalogueDeLaPartie>, { embauche, ...provisions }: CompositionAQuai = {}) {
  const { port, vessel } = s;
  if (!port || !vessel) return null;
  const cat = catalogueDu(s);
  const refus = refusDeGesteAQuai(s);
  const porteurs = porteursDeLaCotisation(s);
  const chantier = devisDeChantier(vessel, refus, s.party, porteurs, cat);
  const places = postesRecrutables(s, cat);
  const solde = weeklyCrewWageBrass(vessel.crew, cat);
  const ajoutee = embauche ? weeklyCrewWageBrass([{ role: embauche.role, count: embauche.recrues }], cat) : 0;
  return {
    nom: nomDuNavire(vessel, cat),
    cale: surchargeDuNavireDeCampagne(s, cat),
    chantier: {
      coque: chantier.current, max: chantier.max, salissures: chantier.foulLevel,
      reparation: { prix: toMoney({ gold: chantier.reparationGold }), refus: chantier.refusReparation },
      groupe: chantier.refusReparationParLeGroupe,
      equipage: chantier.refusReparationParLEquipage,
      carenage: { prix: toMoney({ gold: chantier.carenageGold }), refus: chantier.refusCarenage },
      ameliorations: ameliorationsAuChantier(vessel, porteurs, refusAQuai(s), port.navalPort?.id, cat).map(({ traitId, modele, label, enc, gold, refus }) => ({
        id: modele === undefined ? traitId : `${traitId}/${modele}`, args: modele === undefined ? [traitId, 1] as const : [traitId, 1, modele] as const, nom: label, enc, prix: gold === null ? null : toMoney({ gold }), refus,
      })),
    },
    equipage: {
      places, sansSurcharge: recruesSansSurcharge(s, cat), solde: fromBrass(solde),
      embauche: { ajoutee: fromBrass(ajoutee), total: fromBrass(solde + ajoutee) },
      roles: rolesRecrutables(cat).map(({ id, label }) => ({
        id, nom: label, inscrits: (vessel.crew ?? []).filter((c) => c.role === id).reduce((n, c) => n + c.count, 0),
        prix: fromBrass(weeklyCrewWageBrass([{ role: id, count: 1 }], cat)),
        embaucher: refusDEmbauche(id, refus, cat) ?? (places ? null : { motif: 'equipageComplet' as const }),
        debarquer: refusDeDebarquement(vessel, id, refus),
      })),
    },
    avitaillement: avitaillementEnVue(s, vessel, provisions),
  };
}
