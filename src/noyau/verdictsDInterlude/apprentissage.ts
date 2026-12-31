import { collecteDeLaFiche } from '../../engine/fichesFigees';
import { positionDuGroupe, estDetenu } from '../compagnies';
import { refusDeLaMarque } from '../marques';
import { cleDeProgression } from '../../engine/modeleDeProgression';
import { secretFerme } from '../../engine/advancement';
import { parseRefKey } from '../../engine/careerSlots';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe, offertASonEdition as offertSousLeCatalogue, ouvertParSaRegle, regle } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../../engine/catalogueDu';
import { refusDAccesDuPreneur, refusDeLOffre } from '../interactionsDExploration';
import type { IdDeDepot, IdDEntrainement, IdDeTalentAApprendre } from '../designations';
import { possessionEnJeu } from '../monde/combatants';
import type { RaisonDuRefus } from '../../engine/journal';
import type { Combatant } from '../../engine/types';
import { activityAvailableAt, activityRolls, cleDEntrainement, enseignementDeLaGeole, entrainementOptions, learnOptionOf } from '../../engine/activities';
import type { ActivityDef, EntrainementOption } from '../../engine/activities';
import { refusDAcquerirLeTalent, refusDePx } from '../depenseDePx';
import { dataLabel } from '../../data/schemas/dataLabel';
import { nomDe } from '../../engine/nom';
import type { EtatDInterlude } from './etat';
import { refusDeLaGeole, refusAvantLesActivites, activiteDeLEdition } from './accueil';
import { activiteDeMecenat, refusDInvestir, offreDe, coutDeLActivite } from './offre';
import { refusDActivite, refusDeRevenus, evadeursPossibles, voieAvantLeChoix } from './revenus';
import type { CompositionDActivite } from './composition';
import { refusDesRoles, refusDeCibleDActivite } from './artefact';
import { ingredientsDeLaSeance, activiteDeLAssocie, chantierVise } from './ouvrages';
import { herosDe, nomDuHeros } from './etat';
import { refusDuTuteurAuPlusBas, modificateursDeLActivite } from './periode';
import { prixDuTuteurALaPeriode } from './tuteur';
import type { VoieDesRevenus } from './revenus';
import type { VoieDeLOffre } from './offre';
import { ouvertureDe, refusDeLAmende } from './ouverture';
import { prixDeLActivite } from './prix';
import type { CiblesChoisies } from './cibles';
import { cibleAChoisir, preJetDActivite } from './voiesDuTest';
import { refusDeReussiteSansObjet } from './cibles';

/** Refus de retirer le dépôt `depotId` : la planque n'attend que le tirage, l'investissement consomme une
 *  Activité de son dépositaire et ne se retire pas au Nouveau Monde (`refusDInvestir`), le Mécénat s'ouvre comme son
 *  Activité (`refusDOuvertureDActivite` : lieu et Test d'Évaluation tentable compris). Verdict UNIQUE de `bankWithdraw`
 *  et de l'écran ; `null` pour un dépôt absent, que le geste ignore. LDB 23 l.166-168, ACE 93 l.47-49 ; LDB 09 l.30 ;
 *  Lustria 88 l.9 */
export function refusDeRetrait(s: EtatDInterlude, depotId: IdDeDepot): RaisonDuRefus | null {
  const dep = (s.bank ?? []).find((d) => d.uid === depotId);
  if (!dep) return null;
  const geole = refusDeLaGeole(s, dep.heroId);
  if (geole) return geole;
  const mecenat = dep.kind === 'mecenat' ? activiteDeMecenat(catalogueDu(s)) : undefined;
  if (mecenat) return refusDOuvertureDActivite(s, dep.heroId, mecenat, { depotId });
  if (dep.kind === 'planque') return refusAvantLesActivites(s, dep.heroId);
  return refusDActivite(s, dep.heroId) ?? refusDInvestir(s);
}

/** Refus d'une séance de l'artefact en cours `ouvrage` de `h` : l'Activité `def`, ses rôles (`refusDesRoles`), l'ingrédient choisi que
 *  `h` ne porte plus (`ingredientsDeLaSeance`), puis l'Activité que l'associé y dépense, de son propre
 *  catalogue. ADE II 21 l.98 */
export function refusDeLaSeance(s: EtatDInterlude, h: Combatant, def: ActivityDef, ouvrage: string, c: Pick<CompositionDActivite, 'associe' | 'ingredient'>, conclue: boolean): RaisonDuRefus | null {
  const refus = refusDeLActivite(s, h.id, def) ?? refusDesRoles(s, h, def, ouvrage, c, conclue)
    ?? (c.ingredient !== undefined && !ingredientsDeLaSeance(h, catalogueDu(s)).some(({ uid }) => uid === c.ingredient) ? { motif: 'choixAFaire' as const, choix: 'ingredient' as const } : null);
  const associe = c.associe === undefined || c.associe === h.id ? undefined : herosDe(s, c.associe);
  return refus ?? (associe ? refusDeLActivite(s, associe.id, activiteDeLAssocie(associe, def, catalogueDu(s))) : null);
}

/** Refus d'un Talent qu'Apprentissage particulier ne peut pas enseigner au héros : inconnu, ou hors de
 *  `learnableTalents`. LDB 23 l.66 */
export function refusDuTalentAApprendre(h: Combatant, cle: IdDeTalentAApprendre, cat: Catalogue): RaisonDuRefus | null {
  const talent = parseRefKey(cle);
  if (!entreeDe('talents', talent.id, cat)) return { motif: 'talentInconnu' };
  if (learnOptionOf(h, cle, cat)) return null;
  const ferme = refusDAcquerirLeTalent(h, talent.id, talent.spec, cat);
  if (ferme) return ferme;
  if (secretFerme(h, 'talent', talent.id, cat)) return { motif: 'progressionRefusee', qui: nomDe(h), quoi: { talent }, raison: { motif: 'secretDuMetier' } };
  return { motif: 'talentNonApprenable', qui: nomDe(h), talent };
}

/** Refus de l'Apprentissage particulier `activiteId`, ouvert (`refusDeLActivite`), AVANT le tirage du tuteur : Talent à apprendre, PX, puis
 *  une bourse sous le tuteur le MOINS cher (`refusDuTuteurAuPlusBas`). Le tirage se juge après. Verdict UNIQUE du geste
 *  et du volet. LDB 23 l.64-70 */
export function refusDApprentissage(s: EtatDInterlude, heroId: string, activiteId: string, talent: IdDeTalentAApprendre): RaisonDuRefus | null {
  const h = herosDe(s, heroId);
  if (!h) return null;
  const cat = catalogueDu(s);
  const opt = learnOptionOf(h, talent, cat);
  if (!opt) return refusDuTalentAApprendre(h, talent, cat);
  if (estDetenu(s, heroId) && !enseignementDeLaGeole(cat)(opt)) return { motif: 'tuteurAbsentDeLaGeole', qui: nomDe(h) };
  return refusDePx(h, opt.xpCost) ?? refusDuTuteurAuPlusBas(s, h, prixDuTuteurALaPeriode(s, heroId, activiteId, opt));
}

/** L'option d'Entraînement (`entrainementOptions`) de clé `cle` (`cleDEntrainement`), ou `undefined` : hors carrière
 *  seulement. */
export function optionDEntrainement(h: Combatant, cle: IdDEntrainement, cat: Catalogue = catalogueDuProcessus()): EntrainementOption | undefined {
  return collecteDeLaFiche(h, 'entrainement', cat, () => entrainementOptions(h, cat)).find((o) => cleDEntrainement(o) === cle);
}

/** Refus de l'Activité `def` qui exige l'expert (`ActivityDef.expert`, `pourAvancee` pour une Compétence `avancee`) au
 *  héros qui n'en connaît pas, sans modificateur de la période qui l'en dispense (`sansExpert`) ni offre de la période qui
 *  la lui ouvre chez l'artisan (`offreDe`), ni commande chez un artisan connu (`commande-au-comptoir`, MyEdO/game#7875). LDB 23 l.182 ; CRB 048 l.80, l.216 ; CRB 046 l.21 ;
 *  CRB 047 l.49 */
export function refusDExpert(s: EtatDInterlude, h: Combatant, def: ActivityDef, avancee: boolean): RaisonDuRefus | null {
  if (h.expertConnu || (def.resolver === 'commande' && regle('commande-au-comptoir', catalogueDu(s))) || !(def.expert === 'requis' || (def.expert === 'pourAvancee' && avancee))) return null;
  const dispense = offreDe(s, h.id, def.id) >= 0 || modificateursDeLActivite(s, h.id, def.id).some((m) => m.sansExpert);
  return dispense ? null : { motif: 'expertRequis', qui: nomDe(h), activite: dataLabel(def.label) };
}

/** Refus de l'Entraînement `activiteId`, ouvert (`refusDeLActivite`), AVANT le tirage du tuteur : option hors carrière, expert, PX, puis une
 *  bourse sous le tuteur le MOINS cher (`refusDuTuteurAuPlusBas`). Verdict UNIQUE du geste et du volet. LDB 23 l.130-134 */
export function refusDEntrainement(s: EtatDInterlude, heroId: string, activiteId: string, cle: IdDEntrainement): RaisonDuRefus | null {
  const h = herosDe(s, heroId);
  if (!h) return null;
  const opt = optionDEntrainement(h, cle, catalogueDu(s));
  if (!opt) return { motif: 'entrainementUnknown', qui: nomDe(h) };
  if (estDetenu(s, heroId) && !enseignementDeLaGeole(catalogueDu(s))(opt)) return { motif: 'tuteurAbsentDeLaGeole', qui: nomDe(h) };
  return refusDExpert(s, h, activiteDeLEdition(h, 'entrainement', catalogueDu(s)), opt.advanced)
    ?? refusDePx(h, opt.xpCost) ?? refusDuTuteurAuPlusBas(s, h, prixDuTuteurALaPeriode(s, heroId, activiteId, opt));
}

/** Refus de l'Activité `def` du catalogue quelle que soit sa cible : celui de toute Activité à son coût (Revenus a le sien),
 *  une marque de son établissement qui l'interdit (`refusDeLaMarque`), Activité fermée, d'un livre d'une autre édition que celle du héros ; puis, de l'entrée d'offre, l'expert qu'elle exige (`refusDExpert`) et le refus de l'offre
 *  prise par le héros (`refusDeLOffre`) ; de l'entrée à résolveur, hors catalogue ou sans compétence, hors de ce lieu,
 *  préalable de la Dissension. D'une bête, d'abord, hors des Activités de son espèce (`activitesDuFamilier`). L'offre de la
 *  période (`offreDe`) ouvre l'Activité où que soit le groupe. LDB 09 l.30, LDB 23 l.5, l.195 ; CRB 116 l.3-35 ;
 *  VDM 13 l.17-26 */
export function refusDeLActivite(s: EtatDInterlude, heroId: string, def: ActivityDef, voie: VoieDesRevenus & VoieDeLOffre = {}): RaisonDuRefus | null {
  const h = herosDe(s, heroId);
  const possession = possessionEnJeu(s, heroId);
  if (possession && !entreeDe('species', h?.species, catalogueDu(s))?.activitesDuFamilier?.some((id) => id === def.id)) return { motif: 'activiteHorsDuFamilier', qui: nomDuHeros(s, heroId), activite: dataLabel(def.label) };
  const refus = def.resolver === 'income' ? refusDeRevenus(s, heroId, def, voie)
    : refusDeLaGeole(s, heroId, def) ?? (def.evasion && evadeursPossibles(s, heroId, def).length ? null : refusDActivite(s, heroId, def.id, coutDeLActivite(s, heroId, def, voie))) ?? refusDeLaMarque(s, heroId, def.id);
  if (refus) return refus;
  if (!h) return { motif: 'herosAbsentDuGroupe' };
  const ouverture = ouvertureDe(def);
  if (!def.contexts.includes('interlude') || def.blocked || !ouvertParSaRegle(def, catalogueDu(s)) || !offertSousLeCatalogue(def, cleDeProgression(h), catalogueDu(s))) {
    return { motif: 'activiteFermee', activite: dataLabel(def.label) };
  }
  if (def.pasApresLaBanque && s.interlude?.perHero[heroId]?.aBanque) return { motif: 'apresLaBanque', activite: dataLabel(def.label) };
  if (def.uneFois && s.interlude?.perHero[heroId]?.activitesPrises?.includes(def.id)) return { motif: 'activiteDejaPrise', activite: dataLabel(def.label) };
  if (def.flow) return refusDExpert(s, h, def, false) ?? refusDeLOffre(s, { ...def, price: def.price && prixDeLActivite(s, heroId, def.price) }, def.flow, h);
  const acces = refusDAccesDuPreneur(s, def, h);
  if (acces) return acces;
  if (ouverture === 'horsCatalogue') return { motif: 'activiteHorsCatalogue', activite: dataLabel(def.label) };
  if (ouverture === 'voie' && !def.tests?.length) return { motif: 'activiteSansCompetence', activite: dataLabel(def.label) };
  if (offreDe(s, heroId, def.id, voie) < 0 && !activityAvailableAt(def, positionDuGroupe(s)?.lieu ?? null)) return { motif: 'activiteDUnAutreLieu', activite: dataLabel(def.label) };
  if (def.resolver === 'amende') return refusDeLAmende(s, h);
  if (def.resolver === 'dissensionEmeute' && !s.interlude?.perHero[heroId]?.dissensionReady) return { motif: 'dissensionNotReady', qui: nomDe(h) };
  return null;
}

/** Refus d'ouvrir l'Activité `def` du catalogue : celui de l'Activité (`refusDeLActivite`), et de l'Apprentissage, la
 *  cible (`ciblesDActivite`), aucune voie que le héros puisse tenter (`preJetDActivite`), puis une réussite sans objet.
 *  Avant le choix de sa cible (`choisie` faux), seule une cible qui manque au héros la ferme, et ce qui suit la cible
 *  attend qu'elle soit choisie. Verdict UNIQUE de l'Activité composée (`refusDeLaComposition`), du retrait de Mécénat et
 *  des volets : une Activité que le verdict ouvre, le geste l'ouvre. LDB 09 l.30, LDB 23 l.5, ACE 93, ADE II 4,
 *  ADE II 34 l.11 */
export function refusDOuvertureDActivite(s: EtatDInterlude, heroId: string, def: ActivityDef, opts: CiblesChoisies = {}, choisie = true): RaisonDuRefus | null {
  const voie = def.resolver === 'income' && !choisie && opts.sourceId === undefined && opts.identite === undefined ? voieAvantLeChoix(s, heroId, def) : opts;
  const h = herosDe(s, heroId);
  const concoction = h && chantierVise(s, h, def, opts)?.ouvrage.objet?.concoction;
  const refus = refusDeLActivite(s, heroId, def, { ...voie, concoction }) ?? (def.resolver === 'learnTalent' ? refusDApprentissage(s, heroId, def.id, opts.talentId ?? '') : null);
  if (refus || !h) return refus;
  if (!choisie && cibleAChoisir(s, h, def, opts)) return refusDeCibleDActivite(s, h, def, opts, choisie);
  const cible = refusDeCibleDActivite(s, h, def, opts, choisie);
  if (cible || def.flow) return cible ?? refusDeReussiteSansObjet(h, def, opts);
  const preJet = preJetDActivite(s, heroId, def, opts);
  return preJet || !activityRolls(def) ? (preJet && 'refus' in preJet ? preJet.refus : refusDeReussiteSansObjet(h, def, opts)) : { motif: 'activiteSansVoie', activite: dataLabel(def.label) };
}
