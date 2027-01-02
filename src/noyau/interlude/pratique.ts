import { toBrass } from '../../engine/money';
import { touchActors } from '../combatOrParty';
import { ecrireActeur, porteurParId } from '../monde/combatants';
import { entreeDeFait } from '../../engine/faits';
import { garanti } from '../../lib/garanti';
import { chantierDe, depenserDesActivites, ecrireLOuvrage, regionOuSeTientLeGroupe } from '../opsDIntermede';
import { conditionCtxDe, refusDuPrix, resoudreLePrix } from '../bourseFlow';
import { lieuDuGroupe, tailleDuLieu } from '../worldMap';
import { noterLeCout } from '../developpement';
import { herosDeLInterlude } from '../compagnies';
import { activiteDeLEdition } from '../verdictsDInterlude/accueil';
import { chantierVise, creeUnArtefact } from '../verdictsDInterlude/ouvrages';
import { brouillonDe, cibleDeLaComposition, prixDeLaComposition, ouvrageACommander } from '../verdictsDInterlude/composition';
import { optionDEntrainement } from '../verdictsDInterlude/apprentissage';
import { benedictionDeLaComposition, etablissementDeLaComposition, sorteARejoindre } from '../verdictsDInterlude/benedictions';
import { flowDeLActivite, viseDuTrait, clienteleVisee } from '../verdictsDInterlude/cibles';
import { etablissementADevelopper, niveauAFinancer, apportsDeLaComposition, competenceDeLaComposition } from '../verdictsDInterlude/entreprises';
import { objetAComposer, objetsAuNoir, objetCompose } from '../verdictsDInterlude/objetCompose';
import { specialisationChoisie } from '../verdictsDInterlude/specialisations';
import { attendusEnCommun } from '../verdictsDInterlude/ouverture';
import { activiteALaPeriode, periodeDuFlow } from '../verdictsDInterlude/periode';
import type { CompositionDActivite } from '../verdictsDInterlude/composition';
import { composantsACommander, activityById} from '../../engine/activities';
import type { ActivityDef } from '../../engine/equipageDEtape';
import { depenseAPart, gagneDesRevenus, prendLesRevenus, seJoueParSonFlow } from '../../engine/effetsDActivite';
import type { PrixSansTirage } from '../../data/schemas/grammaire/mecanique/valeursDOp';
import { runFlow } from '../effets/effets';
import { MAIN_RENDUE } from '../effets/marche';
import { lierLaSuite } from '../effets/ops';
import { cloturer, jouerLesClotures } from '../effets/suites';
import type { Cloture } from '../pendings/cloture';
import { refuseSi } from '../verrousDeFiche';
import { refusDeRevenus } from '../verdictsDInterlude/revenus';
import { prixDuTuteurALaPeriode } from '../verdictsDInterlude/tuteur';
import { voiesDuTest } from '../verdictsDInterlude/voiesDuTest';
import { brasse } from '../../engine/brassage';
import { ouvrirLeTestDeLOuvrage } from './catalogue';
import { devoirUneFaveurAuTuteur } from './entrainement';
import { ouvrageFixeDe, ouvrageDePoseDe } from '../../engine/ouvrages';
import { campOf } from '../../engine/relations';
import { franchirLaPorte } from '../infraction';
import type { FaitAccompli } from '../../engine/actesReconnus';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { Combatant } from '../../engine/types';
import type { Get, Set } from '../flowTypes';
import { nomDe } from '../../engine/nom';
import { conclureLaPrise } from '../interactionsDExploration';
import { entreeDeDonnee } from '../../engine/journal';
import {
  verserLesComposants,
  commencerLaPose,
  engagerLOuvrage,
  ouvrirLaSeance,
  construireLInvention,
  commencerLeBrassage,
  commencerLOuvrageFixe,
} from './ouvrages';
import { learnOptionOf, type EntrainementOption, type LearnOption } from '../../engine/apprentissage';

/** Ce qu'accomplirait `heros` à pratiquer l'Activité composée `c` : elle, et l'Augmentation qu'elle lui donne. LDB 40 l.25-31 */
export function faitsDeLaPratique(heros: Combatant, c: CompositionDActivite, cat: Catalogue): FaitAccompli[] {
  const augmente = c.entrainement === undefined ? undefined : optionDEntrainement(heros, c.entrainement, cat);
  return [{ trigger: 'onActivite', activite: c.activite }, ...(augmente?.kind === 'caracteristique' ? [{ trigger: 'onAugmentation', caracteristique: augmente.id } as const] : [])];
}

/** Pratique l'Activité `c` que compose le héros `heroId`, que le choix `pratiquer` a jugée (`refusDeLaComposition`) :
 *  la dépense seule d'une Activité prise en commun qui en attend d'autres (`attendusEnCommun`), l'ouvrage engagé ou poursuivi (`pratiquerLOuvrage`), sinon son Flow (`conclureLaPratique`), une fois lié le prix de son tuteur
 *  ou joué ce que la carrière du héros place avant ses Revenus (`careers.avantLesRevenus`).
 *  LDB 23 l.5, l.64-70, l.130-134 ; CRB 048 l.214-226 ; Salzenmund 71 l.69 */
export function pratiquer(get: Get, set: Set, heroId: string, c: CompositionDActivite): void {
  const cat = get().catalogue;
  const def = garanti(activityById(c.activite, cat), c.activite, 'Activité composée');
  const heros = garanti(porteurParId(get(), heroId), heroId, 'participant de l’interlude');
  const attendus = attendusEnCommun(get(), heroId, def);
  if (attendus.length) {
    depenserDesActivites(get, set, heroId, def);
    get().ecrireAuJournal(entreeDeDonnee({ category: 'activities', id: def.id }, { nature: 'activiteEnAttente', nom: nomDe(heros), autres: attendus.map((h) => nomDe(h)) }));
    return;
  }
  if (!franchirLaPorte(get, set, heros, faitsDeLaPratique(heros, c, cat), { verbe: 'fenetreChoisir', args: ['interlude', 'pratiquer', true, heroId] })) return;
  if (def.ouvrage) return pratiquerLOuvrage(get, set, heros, def, c);
  const reprise = { verbe: 'reprendreLaPratique', heroId, composition: structuredClone(c), label: def.label } as const;
  const tuteur = optionDuTuteur(heros, c, cat);
  if (tuteur) {
    const lie = lierLaSuite(get, set, { ...reprise, prix: prixDuTuteurALaPeriode(get(), heroId, def.id, tuteur) });
    return lie === MAIN_RENDUE ? undefined : jouerLesClotures(get, set, [lie]);
  }
  const avant = prendLesRevenus(def) && c.cibles.sourceId === undefined && heros.career ? entreeDe('careers', heros.career, cat)?.avantLesRevenus : undefined;
  if (avant) return cloturer(get, set, runFlow(get, set, avant, def.label, { heroId, activite: def.id }), [reprise]);
  conclureLaPratique(get, set, heroId, c);
}

/** Ce qu'enseigne au héros `h` le tuteur de l'Activité que compose `c` : un Talent, ou une option d'Entraînement ; `undefined` sans tuteur. */
const optionDuTuteur = (h: Combatant, { cibles: { talentId }, entrainement }: CompositionDActivite, cat: Catalogue): LearnOption | EntrainementOption | undefined =>
  (talentId !== undefined ? learnOptionOf(h, talentId, cat) : entrainement === undefined ? undefined : optionDEntrainement(h, entrainement, cat));

/** Reprend l'Activité que compose `c.composition`, le prix de son tuteur lié : hors de la bourse du héros, il la refuse sans
 *  l'user ; les Revenus se rejugent sans l'interdit de ville que leur tirage vient de poser, qui ne vaut que pour les
 *  suivants. LDB 23 l.64-70, l.130-134 ; Salzenmund 71 l.69, l.96 */
export function reprendreLaPratique(get: Get, set: Set, { heroId, composition, prix }: Extract<Cloture, { verbe: 'reprendreLaPratique' }>): void {
  const def = garanti(activityById(composition.activite, get().catalogue), composition.activite, 'Activité composée');
  const paye = prix && resoudreLePrix(get(), prix, heroId);
  const refuse = refuseSi(get, set, (s) => (paye ? refusDuPrix(s, paye)
    : gagneDesRevenus(def) ? refusDeRevenus({ ...s, ...ecrireActeur(s, heroId, (h) => ({ ...h, revenusInterditsAux: undefined })) }, heroId, def, composition.cibles) : null));
  if (!refuse) conclureLaPratique(get, set, heroId, composition, prix && paye && { ...prix, montant: { brass: toBrass(paye.montant) } });
}

/** Joue le Flow de l'Activité que compose `c`, que son verdict a ouverte : l'entrée d'offre se prend par le cœur de l'offre, au prix
 *  de la composition ou à celui de son tuteur `tuteur`, qu'un détenu doit en Faveur, portée par le héros qui la pratique ; puis
 *  elle se décompte de son budget, sauf à se dépenser à part (`depenseAPart`). LDB 23 l.5, l.195 ; DSLF 094 l.9-11 ;
 *  `docs/plans/2026-12-01-lieu-unique.md` § 7.4 */
export function conclureLaPratique(get: Get, set: Set, heroId: string, c: CompositionDActivite, tuteur?: PrixSansTirage): void {
  const cat = get().catalogue;
  const pratiquee = activiteALaPeriode(get(), heroId, garanti(activityById(c.activite, cat), c.activite, 'Activité composée'));
  const entree = garanti(seJoueParSonFlow(pratiquee) ? pratiquee : undefined, pratiquee.id, 'Flow de l’Activité');
  const heros = garanti(porteurParId(get(), heroId), heroId, 'participant de l’interlude');
  const ici = lieuDuGroupe(get());
  const taille = ici && tailleDuLieu(ici, conditionCtxDe(get()));
  const benediction = benedictionDeLaComposition(get(), heroId, entree, c);
  const rejoint = sorteARejoindre(entree) === undefined ? undefined : etablissementDeLaComposition(get(), heroId, entree, c)?.ref;
  const ouvrage = ouvrageACommander(entree, c, cat);
  const designee = entree.designe && garanti(cibleDeLaComposition(get(), heroId, entree, c), entree.id, 'cible désignée');
  const prix = tuteur && !devoirUneFaveurAuTuteur(get, heroId, entree) ? tuteur : prixDeLaComposition(get(), heroId, entree, c);
  if (ouvrage) get().ecrireAuJournal(verserLesComposants(get, set, heroId, composantsACommander(garanti(entreeDe('trappings', ouvrage.id, cat), ouvrage.id, 'ouvrage commandé')), { entite: { kind: 'activite', id: entree.id } }).faits);
  const finance = niveauAFinancer(get(), heroId, entree, c);
  const competence = finance?.atelier && competenceDeLaComposition(c);
  const developpe = etablissementADevelopper(get(), heroId, entree);
  const aComposer = objetAComposer(entree);
  const auNoir = objetsAuNoir(aComposer, cat).find((o) => o.id === c.ouvrage);
  const objet = aComposer && !auNoir && c.ouvrage !== undefined ? garanti(objetCompose(heros, c.ouvrage, c.atouts, cat), c.ouvrage, 'objet composé') : undefined;
  const clientele = clienteleVisee(heros, entree, c, cat);
  const region = regionOuSeTientLeGroupe(get())?.id;
  const voies = voiesDuTest(get(), heros, entree, c.cibles);
  if (developpe && prix && 'montant' in prix) noterLeCout(get, set, developpe, garanti(typeof prix.montant.brass === 'number' ? prix.montant.brass : undefined, entree.id, 'coût littéral d’un niveau'));
  conclureLaPrise(get, set, {
    offre: { ...entree, price: prix && !('debits' in prix) ? prix : undefined },
    ...(prix && 'debits' in prix ? { debits: prix.debits } : {}),
    flow: flowDeLActivite(entree, viseDuTrait(heros, c.cibles.traitPsy), specialisationChoisie(entree, c.ouvrage, cat), {
      ...(c.batiment === undefined ? {} : { batiment: c.batiment }),
      ...(c.contact === undefined ? {} : { contact: c.contact }),
      ...(designee ? { designee } : {}),
      ...(c.possession === undefined ? {} : { possession: c.possession }),
      ...(ouvrage ? { ouvrage } : {}),
      ...(c.montant === undefined ? {} : { montant: c.montant }),
      ...benediction,
      ...(taille === undefined ? {} : { taille }),
      ...(finance ? { entreprise: { apports: apportsDeLaComposition(heroId, c), ...(c.creancier === undefined ? {} : { creancier: c.creancier }), ...(competence ? { competence } : {}) } } : {}),
      ...(developpe ? { cible: developpe } : {}),
      ...(rejoint ? { rejoint } : {}),
      ...(objet ? { objet } : {}),
      ...(auNoir ? { auNoir } : {}),
      ...(c.cibles.itemUid === undefined ? {} : { ecoule: c.cibles.itemUid }),
      ...(clientele ? { clientele: clientele.difficulty } : {}),
      ...(c.vise === undefined ? {} : { vise: c.vise }),
      ...(c.sens === undefined ? {} : { sens: c.sens }),
      ...(c.cibles.identite === undefined ? {} : { identite: { statut: garanti(entreeDe('careerLevels', c.cibles.identite, cat), c.cibles.identite, 'identité').statut, ...(region === undefined ? {} : { region }) } }),
      ...(finance?.entreprise && c.cibles.sourceId !== undefined ? { releve: c.cibles.sourceId } : {}),
      periode: periodeDuFlow(get(), heroId, entree.id),
      ...(voies ? { voies } : {}),
    }),
    nom: undefined, libelle: entree.label, clotures: [],
    preneur: { heroId, activite: entree.id, composition: structuredClone(c), ...(entree.armeAuChoix ? { objet: { uid: garanti(c.cibles.itemUid, entree.id, 'arme choisie') } } : {}) },
  }, 0);
  if (!depenseAPart(entree)) depenserDesActivites(get, set, heroId, entree, {}, c.cibles);
}

/** Engage ou poursuit l'ouvrage de `def` que compose `c` (`chantierVise`) : un objet du catalogue ou une Qualité à poser s'engage avant ses Tests, sans
 *  en jeter ; un travail à DR fixe ou un brassage se commence avec le premier ; un artefact se travaille à deux Tests (`ouvrirLaSeance`), et une
 *  invention planifiée se construit d'abord. LDB 23 l.74, l.100 ; CRB 048 l.169 ; ADE II 21 l.98 ; LSS 42 l.17, l.50 */
function pratiquerLOuvrage(get: Get, set: Set, h: Combatant, def: ActivityDef, c: CompositionDActivite): void {
  const source = { entite: { kind: 'activite', id: def.id } } as const;
  const chantier = chantierVise(get(), h, def, c.cibles);
  const fixe = ouvrageFixeDe(def);
  const objet = chantier?.ouvrage.objet;
  const pose = ouvrageDePoseDe(def);
  if (!chantier && brasse(def)) return ouvrirLeTestDeLOuvrage(get, set, h.id, def, { ...c.cibles, chantier: commencerLeBrassage(get, set, h, def, c).uid });
  if (!chantier && pose) return commencerLaPose(get, set, h.id, def, pose, c, source);
  if (!chantier && !fixe) return engagerLOuvrage(get, set, h.id, def, c, source);
  if (chantier && objet && !objet.aConstruire && creeUnArtefact(objet, get().catalogue)) return ouvrirLaSeance(get, set, h, def, chantier.ouvrage, c);
  if (chantier && objet?.aConstruire) construireLInvention(get, set, h.id, def, chantier.ouvrage.uid, source);
  const { uid } = chantier?.ouvrage ?? commencerLOuvrageFixe(get, set, h, def, garanti(fixe, def.id, 'travail à DR fixe'), c);
  ouvrirLeTestDeLOuvrage(get, set, h.id, def, { ...c.cibles, chantier: uid });
}

/** Le héros `pid` abandonne son ouvrage `uid` : ses matériaux sont perdus. LDB 23 l.100 */
export function abandonnerLOuvrage(get: Get, set: Set, pid: string, uid: string): void {
  const { proprietaire: h, ouvrage } = chantierDe(get, { heroId: pid, uid });
  ecrireLOuvrage(h, uid, undefined);
  set(touchActors(get()));
  const { pose } = ouvrage;
  get().ecrireAuJournal(entreeDeFait(h, {
    genre: 'ouvrage', cible: h.id, camp: campOf(h), ...(pose ? { ouvrage: { type: pose.objet.type, id: pose.objet.id, pose: { id: pose.id, ...(pose.spec === undefined ? {} : { spec: pose.spec }) } } } : ouvrage.objet ? { ouvrage: { id: ouvrage.objet.id } } : { activite: { id: ouvrage.activite } }), etape: 'abandonne', valeur: -1,
  }));
}

/** Le héros `heroId` de l'interlude pratique l'Activité de son édition qui porte l'Effet `genre`, composée de `choix`. */
export function conclureLActiviteDeLEdition(get: Get, set: Set, heroId: string, genre: Parameters<typeof activiteDeLEdition>[1], choix: Partial<CompositionDActivite>): void {
  const h = garanti(herosDeLInterlude(get()).find((x) => x.id === heroId), heroId, 'héros de l’interlude');
  conclureLaPratique(get, set, heroId, { ...brouillonDe(undefined, activiteDeLEdition(h, genre, get().catalogue).id), ...choix });
}
