/**
 * Le hameau : bâtir, engager, loger, renvoyer.
 */
import {
  entreeDe, etablissementDuHameau, humanizeRefus, nomDeCarriere, OFFRE_QUI_DEVELOPPE, PA_PER_CO, placeById, placeServices, refLabel, SORTES_DU_HAMEAU,
  TROPHEE, type IdEtablissement,
} from '../noyau';

import { ETABLISSEMENTS, phraseDuPalier, type Apport, type Etablissement } from './valeurs';
import { PartieDuRoguelite, Heros, renouvelerLesCandidats } from './etat';
import { armerLaRecrue } from './boutiques';
import { installerLesResidents } from './sejours';
import { heros, noter } from './outils';
import { etapesQueSoldeLePalier, flowDuSolde, jouerLeFait } from './quete';

/** Les établissements qui servent dès le premier jour ; les autres sont en ruine tant qu'on ne les a pas relevés. */
const SERVENT_DES_LE_DEBUT: ReadonlySet<IdEtablissement> = new Set(['relais', 'forge', 'cartographe']);
export const enRuine = (niveaux: PartieDuRoguelite['niveaux'], id: IdEtablissement): boolean => niveaux[id] === 0 && !SERVENT_DES_LE_DEBUT.has(id);

/** La présentation de l'établissement `id` (`ETABLISSEMENTS`). */
const etablissementDe = (id: IdEtablissement): Etablissement => ETABLISSEMENTS.find((b) => b.id === id)!;

/** Un palier d'un établissement tel que le hameau le montre : son coût en CO et en trophées, le prix du niveau de sa sorte
 *  au catalogue de la partie (rien au niveau 0), et ce qu'il apporte. */
export interface PalierDuHameau { cout: number; trophees: number; apports: readonly Apport[] }

/** Les paliers de l'établissement `b`, du niveau 0 au dernier niveau de sa sorte au catalogue de la partie, dont le hameau
 *  ne montre que des coûts fixes : un coût formulé lève. */
export function paliersDe(e: PartieDuRoguelite, b: Etablissement): PalierDuHameau[] {
  const sorte = SORTES_DU_HAMEAU[b.id].id;
  const niveaux = entreeDe('lieuxServices', sorte, e.etat.catalogue)?.niveaux ?? [];
  return [undefined, ...niveaux].map((n, i) => {
    const brass = n?.price.montant.brass ?? 0;
    if (typeof brass !== 'number') throw new Error(`Le niveau ${i} de la sorte ${sorte} coûte une formule : le hameau ne montre que des coûts fixes.`);
    return { cout: brass / PA_PER_CO, trophees: n?.price.objets?.flatMap((o) => ('objet' in o && o.objet.id === TROPHEE ? [o.count] : []))[0] ?? 0, apports: b.apports[i] ?? [] };
  });
}

/** Le palier suivant de l'établissement `id` ; `undefined` au plus haut. */
export const palierSuivant = (e: PartieDuRoguelite, id: IdEtablissement): PalierDuHameau | undefined => paliersDe(e, etablissementDe(id))[e.niveaux[id] + 1];

/** L'établissement `id` du hameau, résolu sur la carte de l'état (`placeServices`) : son niveau, son repos, ses offres. */
export function etablissementResolu(e: PartieDuRoguelite, id: IdEtablissement) {
  const ref = etablissementDuHameau(id);
  return placeServices(placeById(e.etat.worldMap!, ref.lieu)!, undefined, e.etat.catalogue).find((sv) => sv.id === ref.etablissement)!;
}

/** Bâtit le palier suivant de l'établissement `id` : l'offre qui le développe, jouée seule à son prix au comptoir, pour
 *  que son refus passe avant tout paiement, puis le solde des étapes de quête que le palier atteint ; rend le refus du
 *  noyau. */
export function ameliorer(e: PartieDuRoguelite, id: IdEtablissement): string | null {
  const b = etablissementDe(id);
  const offre = etablissementResolu(e, id).offres.find((o) => o.id === OFFRE_QUI_DEVELOPPE);
  if (!offre) return humanizeRefus({ motif: 'etablissementAcheve', qui: refLabel('lieuxServices', { id: SORTES_DU_HAMEAU[id].id }, b.nom) });
  const atteint = e.niveaux[id] + 1;
  const refus = jouerLeFait(e, offre.flow, offre.label, offre.price) ?? jouerLeFait(e, flowDuSolde(etapesQueSoldeLePalier(e, id, atteint)));
  if (refus) return refus;
  noter(e, `${b.nom} : ${phraseDuPalier(b.apports[atteint])}.`);
  if (id === 'relais') renouvelerLesCandidats(e);
  return null;
}

/** Engage le candidat `i`, sans frais. */
export function recruter(e: PartieDuRoguelite, i: number): string | null {
  const h = e.candidats[i];
  if (!h) return 'Candidat parti.';
  const compagnie = e.etat.compagnieDuGroupe;
  const retour = e.transfererLeReservisteSurPlace(h.c.id, compagnie);
  if (retour.refus) return humanizeRefus(retour.refus, e.etat.catalogue);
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
  if (resultat.refus) return humanizeRefus(resultat.refus, e.etat.catalogue);
  e.modifierContenu((contenu) => { delete contenu.heros[id]; });
  noter(e, `${h.c.label} quitte la compagnie.`);
  return null;
}
