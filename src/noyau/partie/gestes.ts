/** Les gestes qu'un hôte joue sur la partie, chacun rendant son refus. */
import type { FlowDeScene } from '../../data/schemas/defs-scenes/effets';
import { parserSousCatalogue } from '../../data/schemas/catalogue/references';
import { dataLabel } from '../../data/schemas/dataLabel';
import type { NomDeDonnee } from '../../i18n/playerText';
import type { Prix } from '../../data/schemas/grammaire/mecanique/valeursDOp';
import { objetDeCatalogueSchema } from '../../data/schemas/grammaire/reference';
import { type DotationResolue } from '../../engine/items/dotations';
import { gabaritDObjet } from '../../engine/items/gabarit';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import type { Combatant } from '../../engine/types';
import { t } from '../../i18n';
import { payerLePrix, prixHorsChoix, refusDuPrix } from '../bourseFlow';
import { membresDeLaCompagnieDuGroupe } from '../compagnies';
import { refusDOuvrirLeFlow, runFlow } from '../effets/effets';
import { jouerFlowEntier } from '../effets/marche';
import { cloturer } from '../effets/suites';
import type { Get, SetDesClesReservees } from '../flowTypes';
import { patchAvecIdsNeufs } from '../idsDuMonde';
import type { JeuDuNoyau } from '../machinerieDuNoyau';
import { surfaceTientLaMain } from '../modalArbiter';
import { ecrireActeur } from '../monde/combatants';
import { detientLAutoriteDuJeu } from '../netOwnership';
import { refusComposition, refusDEntretienDu } from '../compositionDuGroupe';
import type { Suite } from '../pendings/cloture';
import { recevoirLesObjetsDuCatalogue } from '../remiseDObjets';

export type DemandeDeDotation = Omit<DotationResolue, 'ref'> & {
  ref: Omit<DotationResolue['ref'], 'id'> & { id: string };
};

/** Un Flow fourni par l'hôte : ce qu'il coûte et dure, et `commun`, ce qu'il pose l'est à toute la partie. */
export interface FlowFourni { flow: FlowDeScene; label?: string; minutes?: number; prix?: Prix; commun?: true }

const HORS_SIEGE: RaisonDuRefus = { motif: 'jetFerme', fermeture: 'horsSiege' };

/** Joue `agir` sous l'autorité du jeu, ou la refuse. */
export const sousLAutorite = (get: Get, agir: () => RaisonDuRefus | null): RaisonDuRefus | null => (detientLAutoriteDuJeu(get()) ? agir() : HORS_SIEGE);

/** Le refus d'un geste dont le siège n'a pas l'autorité, ou qu'une surface devance. */
function refusDeLaMain(s: JeuDuNoyau): RaisonDuRefus | null {
  if (!detientLAutoriteDuJeu(s)) return HORS_SIEGE;
  return surfaceTientLaMain(s) ? { motif: 'mainTenue' } : null;
}

export const refusDeGererUnLieuDeReserve = (s: JeuDuNoyau): RaisonDuRefus | null => refusDeLaMain(s) ?? refusComposition(s) ?? refusDEntretienDu(s);

function refusDuFlowDeScene(s: JeuDuNoyau, { flow, prix }: FlowFourni, titre: NomDeDonnee): RaisonDuRefus | null {
  const main = refusDeLaMain(s);
  if (main) return main;
  if (s.battle || s.mode !== 'exploration') return { motif: 'actionDExploration' };
  if (!s.scene || s.dialogue) return { motif: 'offreAbsente', action: titre };
  return refusDOuvrirLeFlow(s, flow) ?? (prix ? refusDuPrix(s, prixHorsChoix(s, prix)) : null);
}

/** Joue le Flow `fourni` dans la scène d'exploration courante, son prix payé avant lui, ou rend son refus. */
export function jouerLeFlowDeScene(get: Get, set: SetDesClesReservees, fourni: FlowFourni): RaisonDuRefus | null {
  const { flow, label, minutes, prix, commun } = fourni;
  const s = get(), titre = dataLabel(label, t('eff.titreDeFlux'));
  const refus = refusDuFlowDeScene(s, fourni, titre);
  if (refus) return refus;
  if (prix) payerLePrix(get, set, prixHorsChoix(s, prix), { libelle: titre });
  const { flags, scheduledEffects } = get();
  const clotures: Suite = [
    ...(commun ? [{ verbe: 'donnerAuxAutresBandes' as const, avant: { flags, scheduledEffects } }] : []),
    ...(minutes === undefined ? [] : [{ verbe: 'avancerHorloge' as const, minutes }]),
  ];
  const suite = runFlow(get, set, flow, label);
  if (clotures.length) cloturer(get, set, suite, clotures);
  else jouerFlowEntier(suite);
  return null;
}

/** Les dotations `demandes` résolues au catalogue de la partie ; `null`, l'une n'y est pas. */
function dotationsAuCatalogue(s: JeuDuNoyau, demandes: readonly DemandeDeDotation[]): DotationResolue[] | null {
  const resolues: DotationResolue[] = [];
  for (const { ref, ...dotation } of demandes) {
    const objet = parserSousCatalogue(objetDeCatalogueSchema, ref, s.catalogue);
    if (!objet.success || !gabaritDObjet(objet.data.id, undefined, undefined, s.catalogue)) return null;
    resolues.push({ ...dotation, ref: objet.data });
  }
  return resolues;
}

/** Remet à chaque héros nommé de `remises` ses dotations, toutes ou aucune : rend le refus de la première qui ne se remet pas. */
export function remettreLesDotations(get: Get, set: SetDesClesReservees, remises: Readonly<Record<string, readonly DemandeDeDotation[]>>): RaisonDuRefus | null {
  const s = get();
  const refus = refusDeLaMain(s) ?? refusComposition(s);
  if (refus) return refus;
  if (!s.scene || s.mode !== 'exploration') return HORS_SIEGE;
  const destinataires = new Map(membresDeLaCompagnieDuGroupe(s).filter((h) => !h.dead).map((h) => [h.id, h]));
  const demandes = new Map<Combatant, readonly DotationResolue[]>();
  for (const [id, dotations] of Object.entries(remises)) {
    const heros = destinataires.get(id);
    if (!heros) return { motif: 'herosAbsentDuGroupe' };
    const resolues = dotationsAuCatalogue(s, dotations);
    if (!resolues) return HORS_SIEGE;
    if (resolues.length) demandes.set(heros, resolues);
  }
  if (demandes.size) set(patchAvecIdsNeufs(s, (idNeuf) => {
    const porteurs = new Map(Array.from(demandes, ([heros, dotations]) =>
      [heros.id, recevoirLesObjetsDuCatalogue(heros, dotations, idNeuf, s.catalogue).heros] as const));
    return ecrireActeur(s, [...porteurs.keys()], (heros) => porteurs.get(heros.id)!);
  }));
  return null;
}
