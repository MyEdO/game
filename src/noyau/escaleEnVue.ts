/** Les services du port ouvert. Les devis et les refus sont ceux des gestes à quai. MDG 12 à 15, MyEdO/game#6506 */
import { refLabel } from '../data/schemas/catalogue/libelles';
import { catalogueDu } from '../engine/catalogueDu';
import { weeklyCrewWageBrass } from '../engine/crewMorale';
import { fromBrass, toMoney } from '../engine/money';
import { LITRES_PAR_TONNEAU, rationsDeCale } from '../engine/provisions';
import { t } from '../i18n';
import { nomDuNavire, postesRecrutables, recruesSansSurcharge, surchargeDuNavireDeCampagne } from './carriers';
import { refusDit } from './codex/humanize';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { devisDAvitaillement, refusAQuai, refusDeDebarquement, refusDEmbauche, refusDeGesteAQuai, rolesRecrutables } from './portFlow';
import { ameliorationsAuChantier, devisDeChantier } from './seaVoyageFlow';

export function escaleEnVue(s: Jeu & Partial<CatalogueDeLaPartie>) {
  const { port, vessel } = s;
  if (!port || !vessel) return null;
  const cat = catalogueDu(s);
  const refus = refusDit(refusDeGesteAQuai(s), cat);
  const chantier = devisDeChantier(vessel, refus, s.party, cat);
  const places = postesRecrutables(s, cat);
  const tarifs = devisDAvitaillement(s, {}, 0);
  const vivres = vessel.provisions == null ? [] : tarifs.vivres.map(({ id, prix }) => ({
    id, prix, nom: refLabel('trappings', { id }, undefined, cat),
  }));
  const eau = vessel.waterLitres == null ? null : { prix: tarifs.tonneau, litres: LITRES_PAR_TONNEAU, reserve: vessel.waterLitres };
  return {
    nom: nomDuNavire(vessel, cat),
    cale: surchargeDuNavireDeCampagne(s, cat),
    chantier: {
      coque: chantier.current, max: chantier.max, salissures: chantier.foulLevel,
      reparation: { prix: toMoney({ gold: chantier.reparationGold }), refus: chantier.refusReparation },
      groupe: chantier.refusReparationParLeGroupe,
      carenage: { prix: toMoney({ gold: chantier.carenageGold }), refus: chantier.refusCarenage },
      ameliorations: ameliorationsAuChantier(vessel, s.party, refusDit(refusAQuai(s), cat), port.ref, cat).map(({ traitId, label, enc, gold, refus }) => ({
        id: traitId, nom: label, enc, prix: gold === null ? null : toMoney({ gold }), refus,
      })),
    },
    equipage: {
      places, sansSurcharge: recruesSansSurcharge(s, cat), solde: fromBrass(weeklyCrewWageBrass(vessel.crew, cat)),
      roles: rolesRecrutables(cat).map(({ id, label }) => ({
        id, nom: label, inscrits: (vessel.crew ?? []).filter((c) => c.roleId === id).reduce((n, c) => n + c.count, 0),
        prix: fromBrass(weeklyCrewWageBrass([{ roleId: id, count: 1 }], cat)),
        embaucher: refusDEmbauche(id, refus, cat) ?? (places ? null : t('eff.equipageComplet')),
        debarquer: refusDeDebarquement(vessel, id, refus, cat),
      })),
    },
    avitaillement: {
      eau, vivres, rations: vessel.provisions == null ? null : rationsDeCale(vessel.provisions),
      refus: refus ?? (!eau && !vivres.length ? t('port.vivresSansSuivi') : null),
    },
  };
}
