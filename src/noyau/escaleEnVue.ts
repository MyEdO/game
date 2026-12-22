/** Les services du port ouvert. Les devis et les refus sont ceux des gestes à quai. MDG 12 à 15, MyEdO/game#6506 */
import { refLabel } from '../data/schemas/catalogue/libelles';
import { catalogueDu } from '../engine/catalogueDu';
import { weeklyCrewWageBrass } from '../engine/crewMorale';
import { fromBrass, toBrass, toMoney } from '../engine/money';
import { LITRES_PAR_TONNEAU, rationsDeCale, type QuantitesDeVivres } from '../engine/provisions';
import { t } from '../i18n';
import { nomDuNavire, postesRecrutables, recruesSansSurcharge, surchargeDuNavireDeCampagne } from './carriers';
import { refusDit } from './codex/refus';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { devisDAvitaillement, refusAQuai, refusDeDebarquement, refusDEmbauche, refusDeGesteAQuai, rolesRecrutables } from './portFlow';
import { ameliorationsAuChantier, devisDeChantier } from './seaVoyageFlow';

/** Ce que le joueur compose à quai avant de le jouer : les recrues d'un rôle, les vivres et les tonneaux à embarquer. */
export interface CompositionAQuai { embauche?: { role: string; recrues: number }; vivres?: QuantitesDeVivres; tonneaux?: number }

/** Les services du port ouvert, et le devis de ce que `compose` y prépare ; `null` hors d'un port ou sans navire. */
export function escaleEnVue(s: Jeu & Partial<CatalogueDeLaPartie>, { embauche, vivres: quantites = {}, tonneaux = 0 }: CompositionAQuai = {}) {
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
  const solde = weeklyCrewWageBrass(vessel.crew, cat);
  const ajoutee = embauche ? weeklyCrewWageBrass([{ roleId: embauche.role, count: embauche.recrues }], cat) : 0;
  const devis = devisDAvitaillement(s, quantites, tonneaux);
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
      places, sansSurcharge: recruesSansSurcharge(s, cat), solde: fromBrass(solde),
      embauche: { ajoutee: fromBrass(ajoutee), total: fromBrass(solde + ajoutee) },
      roles: rolesRecrutables(cat).map(({ id, label }) => ({
        id, nom: label, inscrits: (vessel.crew ?? []).filter((c) => c.roleId === id).reduce((n, c) => n + c.count, 0),
        prix: fromBrass(weeklyCrewWageBrass([{ roleId: id, count: 1 }], cat)),
        embaucher: refusDEmbauche(id, refus, cat) ?? (places ? null : t('eff.equipageComplet')),
        debarquer: refusDeDebarquement(vessel, id, refus, cat),
      })),
    },
    avitaillement: {
      eau, vivres, rations: vessel.provisions == null ? null : rationsDeCale(vessel.provisions),
      devis: {
        lignes: devis.vivres.flatMap(({ id, prix }) => (quantites[id] ? [{ id, nombre: quantites[id], prix, montant: fromBrass(quantites[id] * toBrass(prix)) }] : [])),
        eau: tonneaux ? { nombre: tonneaux, prix: devis.tonneau, montant: fromBrass(tonneaux * toBrass(devis.tonneau)) } : null,
        total: devis.total, refus: devis.refus,
      },
      refus: refus ?? (!eau && !vivres.length ? t('port.vivresSansSuivi') : null),
    },
  };
}
