/** Les termes du Marchandage visibles avant le dé et à la reprise de la fenêtre (#6674).
 * Aucun tirage. Les montants conclus d'un négoce sont les faits de prix de la réponse. */
import { garanti } from '../lib/garanti';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { type BargainOutcome, type SensDuPrix, variationDuMarchandage, variationDuNegoce } from '../engine/bargain';
import { hasBargainBonus } from '../engine/combatFeatures/dispatch';
import { type Money, fromBrass } from '../engine/money';
import { getTestPolicy } from '../engine/testPolicy';
import { prixParPassager, vehicleTravel } from '../engine/travel';
import { billetDAuteur } from './billetFlow';
import type { Jeu } from './etat';
import { devisMarchandeALaHalle } from './marcheTerrestre/vente';
import { devisMarchandeDuLieu } from './lieuFlow';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { prixDuMarchandage } from './inspectionDeLEtal';
import { porteurParId } from './monde/combatants';
import type { CascadeStep } from './pendings/cascade';
import { devisMarchandeAuPort } from './portFlow';
import { nomEnVue, porteurEnVue } from './visionDuGroupe';
import { MERCHANT_BARGAIN_KIND } from './genresDuMarchand';

type EnjeuDuPrix = { pourcent: number } & (
  | { issue: 'gagne' | 'stupefiant' | 'perdu' | 'negociateur' }
  | { issue: 'perteMajoree' | 'mefiance'; seuil: number }
);
interface PrixDuBillet {
  classe: string;
  de: Money;
  vers?: Money;
  paliers: { seuil: number; prix: Money }[];
}
export interface MarchandageEnVue {
  sens: SensDuPrix;
  lot?: string;
  enc?: number;
  estimation?: Money;
  enjeux: EnjeuDuPrix[];
  billets?: PrixDuBillet[];
  /** Marchand dont la méfiance interdira un nouveau Marchandage si le joueur conclut. */
  mefiance?: string;
}

// Le billet se marchande AVANT de choisir la classe et les passagers. Montrer les tarifs de chaque
// classe, jamais un total pour une composition encore inconnue. EDO 09 l.67
function tarifsDuBillet(s: Jeu, step: CascadeStep, issue: BargainOutcome | undefined, negotiator: boolean, cat: Catalogue) {
  const { routeId, vehicule, depuis } = step.meta ?? {};
  const route = s.worldMap?.routes.find((r) => r.id === routeId);
  if (!route || typeof vehicule !== 'string') return;
  const depart = [route.a.id, route.b.id].find((lieu) => lieu === depuis);
  const billet = depart && billetDAuteur(route, vehicule, depart);
  if (!billet) return;
  const tarif = { price: billet.price, paliers: billet.marchandage?.paliers };
  const classes = vehicleTravel(vehicule, cat)?.classes ?? [];
  return Object.keys(tarif.price).map((id) => {
    const prix = (drNet: number) => fromBrass(prixParPassager(tarif, id, { won: true, drNet, negotiator }, cat));
    const de = fromBrass(prixParPassager(tarif, id, undefined, cat));
    return {
      classe: garanti(classes.find((c) => c.id === id), id, 'classe de passage').label,
      de,
      ...(issue ? { vers: fromBrass(prixParPassager(tarif, id, issue, cat)) } : {}),
      paliers: issue ? [] : (tarif.paliers ?? []).filter((p) => p.price[id] !== undefined).map(({ seuil }) => ({ seuil, prix: prix(seuil) })),
    };
  });
}

/** Le groupe répond au jet figé. Un prix de cargaison varie dans les deux sens, une échoppe
 * garde son prix sur une défaite (LDB 59 l.43 et LDB 59 l.54). Le Talent n'est compté qu'une fois. */
export function marchandageEnVue(s: Jeu & Partial<CatalogueDeLaPartie>, step: CascadeStep, revele: boolean, cat: Catalogue): MarchandageEnVue | undefined {
  const acteur = step.actorId && porteurParId(s, step.actorId);
  if (!acteur || !porteurEnVue(s, acteur.id)) return;
  const devis = devisMarchandeALaHalle(s, step, cat) ?? devisMarchandeAuPort(s, step) ?? devisMarchandeDuLieu(s, step);
  if (!devis && step.kind !== MERCHANT_BARGAIN_KIND) return;
  const sens = devis?.sens ?? (step.meta?.mode === 'vente' ? 'vente' : 'achat');
  const talent = hasBargainBonus(acteur, cat);
  const billet = step.meta?.routeId !== undefined;
  const resultat = !devis && revele ? prixDuMarchandage(s, step, cat) : undefined;
  const opposition = step.meta?.opposed;
  const mefiance = resultat?.mefiance && opposition
    ? opposition.attackerId ? nomEnVue(s, opposition.attackerId) : opposition.attackerName
    : undefined;
  const billets = billet ? tarifsDuBillet(s, step, resultat?.issue, talent, cat) : undefined;
  const { termes, ...enVue } = { termes: undefined, ...devis };
  const variation = (won: boolean, drNet: number, negotiator = false) => devis
    ? variationDuNegoce({ winner: won ? 'attaquant' : 'defenseur', netSL: drNet }, sens, { joueur: negotiator, marchand: !!step.meta?.merchantNegotiator }, termes, cat)
    : variationDuMarchandage({ won, drNet, negotiator }, sens, cat);
  const enjeux: EnjeuDuPrix[] = [];
  if (!revele && !billets?.some((b) => b.paliers.length)) {
    const seuil = getTestPolicy(cat).paliers.stupefiant;
    const gain = variation(true, 0);
    const perte = variation(false, 0, talent);
    enjeux.push({ issue: 'gagne', pourcent: gain });
    if (variation(true, seuil) !== gain) enjeux.push({ issue: 'stupefiant', pourcent: variation(true, seuil) });
    enjeux.push({ issue: 'perdu', pourcent: perte });
    // Le DR net est absolu. Le même palier profite au marchand de cargaison qui gagne.
    // À l'échoppe, il clôt le Marchandage de la visite. Le vendeur de billet n'est pas concerné.
    if (!billet && (!devis || variation(false, seuil, talent) !== perte)) enjeux.push({ issue: devis ? 'perteMajoree' : 'mefiance', seuil, pourcent: variation(false, seuil) });
    const duTalent = variation(true, 0, true) - gain;
    if (talent && duTalent) enjeux.push({ issue: 'negociateur', pourcent: duTalent });
  }
  return { ...enVue, ...(revele ? { estimation: undefined } : {}), sens, enjeux, ...(mefiance ? { mefiance } : {}), ...(billets ? { billets } : {}) };
}
