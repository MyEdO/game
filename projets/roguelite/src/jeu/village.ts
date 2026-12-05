/**
 * Le hameau : bâtir, engager, loger, renvoyer.
 */
import {
  EMPTY_FLOW, LOGEMENT_DU_RELAIS, nomDeCarriere, prixALaCompagnie, refusDePoserLeReposDeLEtablissement, refusDuMontant, reposDeLAuberge, toBrass,
  TROPHEE, type FlowDeScene,
} from '../noyau';

import { BATIMENTS, IdBatiment, phraseDuPalier, qualiteDeLaChambre } from './valeurs';
import { PartieDuRoguelite, Heros, renouvelerLesCandidats } from './etat';
import { armerLaRecrue } from './boutiques';
import { installerLesResidents } from './sejours';
import { enCouronnes, heros, noter } from './outils';
import { etapesQueSoldeLePalier, flowDuSolde, jouerLeFait } from './quete';

/** Les bâtiments qui servent dès le premier jour ; les autres sont en ruine tant qu'on ne les a pas relevés. */
const SERVENT_DES_LE_DEBUT: ReadonlySet<IdBatiment> = new Set(['relais', 'forge', 'cartographe']);
export const enRuine = (batiments: PartieDuRoguelite['batiments'], id: IdBatiment): boolean => batiments[id] === 0 && !SERVENT_DES_LE_DEBUT.has(id);

export const palierSuivant = (e: PartieDuRoguelite, id: IdBatiment) => BATIMENTS.find((b) => b.id === id)!.paliers[e.batiments[id] + 1];

export function ameliorer(e: PartieDuRoguelite, id: IdBatiment): string | null {
  const p = palierSuivant(e, id);
  if (!p) return 'Déjà au plus haut.';
  const prix = enCouronnes(p.cout);
  const repos = id === 'relais' ? reposDeLAuberge(qualiteDeLaChambre({ batiments: { relais: e.batiments.relais + 1 } })) : null;
  const refus = refusDuMontant(e.etat, prix, 'compagnie')
    ?? (e.trophees < p.trophees ? `Il faut ${p.trophees} trophée(s).` : null)
    ?? (repos ? refusDePoserLeReposDeLEtablissement(e.etat, LOGEMENT_DU_RELAIS, repos) : null);
  if (refus) return refus;
  if (repos) {
    const resultat = e.poserLeReposDeLEtablissement(LOGEMENT_DU_RELAIS, repos);
    if (resultat.refus) return resultat.refus;
  }
  const paiement: FlowDeScene = p.trophees
    ? { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'payerEnObjets', objet: { id: TROPHEE }, count: p.trophees, portee: 'compagnie' }] } }
    : EMPTY_FLOW;
  const aSolder = flowDuSolde(etapesQueSoldeLePalier(e, id, e.batiments[id] + 1));
  const refusDuPaiement = jouerLeFait(e, { kind: 'sequence', etapes: [paiement, aSolder] }, undefined, prixALaCompagnie(toBrass(prix)));
  if (refusDuPaiement) return refusDuPaiement;
  e.modifierContenu((contenu) => { contenu.batiments[id]++; });
  noter(e, `${BATIMENTS.find((b) => b.id === id)!.nom} : ${phraseDuPalier(p)}.`);
  if (id === 'relais') renouvelerLesCandidats(e);
  return null;
}

/** Engage le candidat `i`, sans frais. */
export function recruter(e: PartieDuRoguelite, i: number): string | null {
  const h = e.candidats[i];
  if (!h) return 'Candidat parti.';
  const compagnie = e.etat.compagnieDuGroupe;
  const retour = e.transfererLeReservisteSurPlace(h.c.id, compagnie);
  if (retour.refus) return retour.refus;
  armerLaRecrue(e, e.heros(h.c.id)!);
  noter(e, `${h.c.label}, ${nomDeCarriere(h.c).toLowerCase()}, rejoint la compagnie.`);
  return installerLesResidents(e);
}

const enExpedition = (e: PartieDuRoguelite, h: Heros): boolean => !!e.expedition && e.etat.party.some((c) => c.id === h.c.id);

/** Pourquoi le héros ne peut pas être renvoyé (dernier de la compagnie, en expédition), `null` s'il le peut. */
export function refusDeRenvoi(e: PartieDuRoguelite, h: Heros): string | null {
  if (e.roster.length <= 1) return 'Le dernier héros de la compagnie ne se renvoie pas.';
  return enExpedition(e, h) ? `${h.c.label} est en expédition.` : null;
}

/** Renvoie le héros de la compagnie, sans rien en retour : sa bourse va par tête au reste de la compagnie. */
export function congedier(e: PartieDuRoguelite, id: string): string | null {
  const h = heros(e, id);
  if (!h) return 'Héros introuvable.';
  const refus = refusDeRenvoi(e, h);
  if (refus) return refus;
  const resultat = e.renvoyerLesHeros([id], 'compagnie');
  if (resultat.refus) return resultat.refus;
  e.modifierContenu((contenu) => { delete contenu.heros[id]; });
  noter(e, `${h.c.label} quitte la compagnie.`);
  return null;
}
