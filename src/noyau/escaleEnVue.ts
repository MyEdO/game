/** Les services du port ouvert. Les devis et les refus sont ceux des gestes à quai. MDG 12 à 15, MyEdO/game#6506 */
import { refLabel } from '../data/schemas/catalogue/libelles';
import { catalogueDu } from '../engine/catalogueDu';
import { weeklyCrewWageBrass } from '../engine/crewMorale';
import { fromBrass, toMoney } from '../engine/money';
import { LITRES_PAR_TONNEAU, rationsDeCale } from '../engine/provisions';
import { cargoTotalEnc } from '../engine/cargo';
import { encEmbarquable, nomDuNavire, postesRecrutables, recruesSansSurcharge, surchargeDuNavireDeCampagne } from './carriers';
import type { CampaignVessel, Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { enCo } from './marcheEnVue';
import { devisDAvitaillement, refusAQuai, refusDeDebarquement, refusDEmbauche, refusDeGesteAQuai, rolesRecrutables } from './portFlow';
import { ameliorationsAuChantier, devisDeChantier } from './seaVoyageFlow';

/** L'avitaillement du navire de campagne `vessel` au lieu du groupe (`devisDAvitaillement`) : les vivres et l'eau là où
 *  le quai les vend, le carburant qu'il brûle, son Enc en cale et ce qu'elle en prend encore. PUR.
 *  MDG 14 l.238-252 ; EER p.38 */
export function avitaillementEnVue(s: Jeu & Partial<CatalogueDeLaPartie>, vessel: CampaignVessel) {
  const cat = catalogueDu(s);
  const refus = refusDeGesteAQuai(s);
  const tarifs = devisDAvitaillement(s, {}, 0);
  const vivres = refus || vessel.provisions == null ? [] : tarifs.vivres.map(({ id, prix }) => ({
    id, prix, nom: refLabel('trappings', { id }, undefined, cat),
  }));
  const eau = refus || vessel.waterLitres == null ? null : { prix: tarifs.tonneau, litres: LITRES_PAR_TONNEAU, reserve: vessel.waterLitres };
  const carburants = tarifs.carburants.map(({ id, prixGold }) => ({
    id, prix: enCo(prixGold), nom: refLabel('cargoes', { id }, undefined, cat), enCale: cargoTotalEnc(vessel.cargo ?? [], id), max: encEmbarquable(s, cat),
  }));
  return {
    eau, vivres, carburants, rations: vessel.provisions == null ? null : rationsDeCale(vessel.provisions),
    refus: eau || vivres.length ? null : carburants.length ? tarifs.refusDuCarburant : refus ?? { motif: 'vivresSansSuivi' as const },
  };
}

export function escaleEnVue(s: Jeu & Partial<CatalogueDeLaPartie>) {
  const { port, vessel } = s;
  if (!port || !vessel) return null;
  const cat = catalogueDu(s);
  const refus = refusDeGesteAQuai(s);
  const chantier = devisDeChantier(vessel, refus, s.party, cat);
  const places = postesRecrutables(s, cat);
  return {
    nom: nomDuNavire(vessel, cat),
    cale: surchargeDuNavireDeCampagne(s, cat),
    chantier: {
      coque: chantier.current, max: chantier.max, salissures: chantier.foulLevel,
      reparation: { prix: toMoney({ gold: chantier.reparationGold }), refus: chantier.refusReparation },
      groupe: chantier.refusReparationParLeGroupe,
      carenage: { prix: toMoney({ gold: chantier.carenageGold }), refus: chantier.refusCarenage },
      ameliorations: ameliorationsAuChantier(vessel, s.party, refusAQuai(s), port.ref, cat).map(({ traitId, label, enc, gold, refus }) => ({
        id: traitId, nom: label, enc, prix: gold === null ? null : toMoney({ gold }), refus,
      })),
    },
    equipage: {
      places, sansSurcharge: recruesSansSurcharge(s, cat), solde: fromBrass(weeklyCrewWageBrass(vessel.crew, cat)),
      roles: rolesRecrutables(cat).map(({ id, label }) => ({
        id, nom: label, inscrits: (vessel.crew ?? []).filter((c) => c.roleId === id).reduce((n, c) => n + c.count, 0),
        prix: fromBrass(weeklyCrewWageBrass([{ roleId: id, count: 1 }], cat)),
        embaucher: refusDEmbauche(id, refus, cat) ?? (places ? null : { motif: 'equipageComplet' as const }),
        debarquer: refusDeDebarquement(vessel, id, refus),
      })),
    },
    avitaillement: avitaillementEnVue(s, vessel),
  };
}
