import { touchActors } from '../combatOrParty';
import { porteurParId } from '../monde/combatants';
import { entreeDeFait } from '../../engine/faits';
import { garanti } from '../../lib/garanti';
import { ciblesDeDressage } from '../dressageDInterlude';
import { ouvrirLEvasion } from '../evasionFlow';
import { payerLAmende } from '../justiceFlow';
import { chantierDe, depenserDesActivites, ecrireLOuvrage, regionOuSeTientLeGroupe } from '../opsDIntermede';
import { conditionCtxDe } from '../bourseFlow';
import { lieuDuGroupe, tailleDuLieu } from '../worldMap';
import { noterLeCout } from '../developpement';
import { ouvrirLeRituel } from '../rituelFlow';
import { chantierVise, creeUnArtefact } from '../verdictsDInterlude/ouvrages';
import { cibleDeLaComposition, prixDeLaComposition, ouvrageACommander } from '../verdictsDInterlude/composition';
import { optionDEntrainement } from '../verdictsDInterlude/apprentissage';
import { benedictionDeLaComposition, etablissementDeLaComposition, sorteARejoindre } from '../verdictsDInterlude/benedictions';
import { flowDeLActivite, viseDuTrait, clienteleVisee } from '../verdictsDInterlude/cibles';
import { etablissementADevelopper, niveauAFinancer, apportsDeLaComposition, competenceDeLaComposition } from '../verdictsDInterlude/entreprises';
import { objetAComposer, objetsAuNoir, objetCompose } from '../verdictsDInterlude/objetCompose';
import { specialisationChoisie } from '../verdictsDInterlude/specialisations';
import { attendusEnCommun } from '../verdictsDInterlude/ouverture';
import { activiteALaPeriode, periodeDuFlow } from '../verdictsDInterlude/periode';
import type { CompositionDActivite } from '../verdictsDInterlude/composition';
import { composantsACommander, activityById, activityRolls } from '../../engine/activities';
import type { ActivityDef } from '../../engine/activities';
import { brasse } from '../../engine/brassage';
import { ouvrageFixeDe, ouvrageDeRuneDe } from '../../engine/ouvrages';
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
import { verserLesComposants, graver, engagerLOuvrage, ouvrirLaSeance, construireLInvention, commencerLeBrassage, commencerLOuvrageFixe } from './ouvrages';
import { prendreLeTuteur, prendreApresLeTirage } from './entrainement';
import { reputationSansTest, dressageSansTest } from './reputation';
import { openCatalogActivity } from './catalogue';

/** Ce qu'accomplirait `heros` à pratiquer l'Activité composée `c` : elle, et l'Augmentation qu'elle lui donne. LDB 40 l.25-31 */
export function faitsDeLaPratique(heros: Combatant, c: CompositionDActivite, cat: Catalogue): FaitAccompli[] {
  const augmente = c.entrainement === undefined ? undefined : optionDEntrainement(heros, c.entrainement, cat);
  return [{ trigger: 'onActivite', activite: c.activite }, ...(augmente?.kind === 'caracteristique' ? [{ trigger: 'onAugmentation', caracteristique: augmente.id } as const] : [])];
}

/** Pratique l'Activité `c` que compose le héros `heroId`, que le choix `pratiquer` a jugée (`refusDeLaComposition`) :
 *  la dépense seule d'une Activité prise en commun qui en attend d'autres (`attendusEnCommun`), engage ou poursuit un ouvrage (`pratiquerLOuvrage`), suit l'Entraînement, accomplit le Rituel (VDM 02 l.777), sinon ouvre l'Activité sur ses cibles.
 *  LDB 23 l.5 */
export function pratiquer(get: Get, set: Set, heroId: string, c: CompositionDActivite): void {
  const def = activiteALaPeriode(get(), heroId, garanti(activityById(c.activite, get().catalogue), c.activite, 'Activité composée'));
  const heros = garanti(porteurParId(get(), heroId), heroId, 'participant de l’interlude');
  const attendus = attendusEnCommun(get(), heroId, def);
  if (attendus.length) {
    depenserDesActivites(get, set, heroId, def);
    get().ecrireAuJournal(entreeDeDonnee({ category: 'activities', id: def.id }, { nature: 'activiteEnAttente', nom: nomDe(heros), autres: attendus.map((h) => nomDe(h)) }));
    return;
  }
  if (!franchirLaPorte(get, set, heros, faitsDeLaPratique(heros, c, get().catalogue), { verbe: 'fenetreChoisir', args: ['interlude', 'pratiquer', true, heroId] })) return;
  if (def.flow) {
    // L'entrée d'offre se prend par le cœur de l'offre, qui paie le prix de la composition, portée par le héros qui la
    // pratique ; puis elle se décompte de son budget. LDB 23 l.5, l.197 ; `docs/plans/2026-12-01-lieu-unique.md` § 7.4
    const cat = get().catalogue;
    const ici = lieuDuGroupe(get());
    const taille = ici && tailleDuLieu(ici, conditionCtxDe(get()));
    const benediction = benedictionDeLaComposition(get(), heroId, def, c);
    const rejoint = sorteARejoindre(def) === undefined ? undefined : etablissementDeLaComposition(get(), heroId, def, c)?.ref;
    const ouvrage = ouvrageACommander(def, c, cat);
    const designee = def.designe && garanti(cibleDeLaComposition(get(), heroId, def, c), def.id, 'cible désignée');
    const prix = prixDeLaComposition(get(), heroId, def, c);
    if (ouvrage) get().ecrireAuJournal(verserLesComposants(get, set, heroId, composantsACommander(garanti(entreeDe('trappings', ouvrage.id, cat), ouvrage.id, 'ouvrage commandé')), { entite: { kind: 'activite', id: def.id } }).faits);
    const finance = niveauAFinancer(get(), heroId, def, c);
    const competence = finance?.atelier && competenceDeLaComposition(c);
    const developpe = etablissementADevelopper(get(), heroId, def);
    const aComposer = objetAComposer(def);
    const auNoir = objetsAuNoir(aComposer, cat).find((o) => o.id === c.ouvrage);
    const objet = aComposer && !auNoir && c.ouvrage !== undefined ? garanti(objetCompose(heros, c.ouvrage, c.atouts, cat), c.ouvrage, 'objet composé') : undefined;
    const clientele = clienteleVisee(heros, def, c, cat);
    const region = regionOuSeTientLeGroupe(get())?.id;
    if (developpe && prix && 'montant' in prix) noterLeCout(get, set, developpe, garanti(typeof prix.montant.brass === 'number' ? prix.montant.brass : undefined, def.id, 'coût littéral d’un niveau'));
    conclureLaPrise(get, set, {
      offre: { ...def, price: prix && !('debits' in prix) ? prix : undefined },
      ...(prix && 'debits' in prix ? { debits: prix.debits } : {}),
      flow: flowDeLActivite(def, viseDuTrait(heros, c.cibles.traitPsy), specialisationChoisie(def, c.ouvrage, cat), {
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
        periode: periodeDuFlow(get(), heroId, def.id),
      }),
      nom: undefined, libelle: def.label, clotures: [],
      preneur: { heroId, activite: def.id, ...(def.armeAuChoix ? { objet: { uid: garanti(c.cibles.itemUid, def.id, 'arme choisie') } } : {}) },
    }, 0);
    depenserDesActivites(get, set, heroId, def);
  } else if (def.resolver === 'evasion') {
    ouvrirLEvasion(get, heroId, def);
  } else if (def.resolver === 'amende') {
    depenserDesActivites(get, set, heroId, def);
    payerLAmende(get, set, heroId);
  } else if (def.ouvrage) {
    pratiquerLOuvrage(get, set, heros, def, c);
  } else if (def.resolver === 'entrainement') {
    prendreLeTuteur(get, set, heroId, def, { entrainement: garanti(c.entrainement, heroId, 'Entraînement composé') });
  } else if (def.resolver === 'learnTalent') {
    prendreLeTuteur(get, set, heroId, def, { talent: garanti(c.cibles.talentId, heroId, 'Talent composé') });
  } else if (def.resolver === 'reputation' && !activityRolls(def)) {
    reputationSansTest(get, set, heroId, def);
  } else if (def.resolver === 'dressageAnimal' && ciblesDeDressage(get(), heros, def).some((x) => x.dOffice && x.bete.uid === c.cibles.animalUid && x.voie?.discipline.id === c.cibles.disciplineId)) {
    dressageSansTest(get, set, heros, def, c.cibles);
  } else if (def.resolver === 'ritualFocus') {
    ouvrirLeRituel(get, set, heros, garanti(entreeDe('spells', c.cibles.spellId, get().catalogue), heroId, 'Rituel composé'), { activite: def.id, cibleId: c.cibles.animalUid });
  } else {
    const avant = def.resolver === 'income' && !def.tests?.length && c.cibles.sourceId === undefined && heros.career
      ? entreeDe('careers', heros.career, get().catalogue)?.avantLesRevenus : undefined;
    if (avant) prendreApresLeTirage(get, set, heroId, def, avant);
    else openCatalogActivity(get, set, heroId, def, c.cibles);
  }
}

/** Engage ou poursuit l'ouvrage de `def` que compose `c` (`chantierVise`) : un objet du catalogue ou une rune s'engage avant ses Tests, sans
 *  en jeter ; un travail à DR fixe ou un brassage se commence avec le premier ; un artefact se travaille à deux Tests (`ouvrirLaSeance`), et une
 *  invention planifiée se construit d'abord. LDB 23 l.76, l.102 ; CRB 048 l.169 ; ADE II 04 l.98 ; LSS 42 l.17, l.50 */
function pratiquerLOuvrage(get: Get, set: Set, h: Combatant, def: ActivityDef, c: CompositionDActivite): void {
  const source = { entite: { kind: 'activite', id: def.id } } as const;
  const chantier = chantierVise(get(), h, def, c.cibles);
  const fixe = ouvrageFixeDe(def);
  const objet = chantier?.ouvrage.objet;
  const rune = ouvrageDeRuneDe(def);
  if (!chantier && brasse(def)) return openCatalogActivity(get, set, h.id, def, { ...c.cibles, chantier: commencerLeBrassage(get, set, h, def, c).uid });
  if (!chantier && rune) return graver(get, set, h.id, def, rune, c, source);
  if (!chantier && !fixe) return engagerLOuvrage(get, set, h.id, def, c, source);
  if (chantier && objet && !objet.aConstruire && creeUnArtefact(objet, get().catalogue)) return ouvrirLaSeance(get, set, h, def, chantier.ouvrage, c);
  if (chantier && objet?.aConstruire) construireLInvention(get, set, h.id, def, chantier.ouvrage.uid, source);
  const { uid } = chantier?.ouvrage ?? commencerLOuvrageFixe(get, set, h, def, garanti(fixe, def.id, 'travail à DR fixe'), c);
  openCatalogActivity(get, set, h.id, def, { ...c.cibles, chantier: uid });
}

/** Le héros `pid` abandonne son ouvrage `uid` : ses matériaux sont perdus. LDB 23 l.102 */
export function abandonnerLOuvrage(get: Get, set: Set, pid: string, uid: string): void {
  const { proprietaire: h, ouvrage } = chantierDe(get, { heroId: pid, uid });
  ecrireLOuvrage(h, uid, undefined);
  set(touchActors(get()));
  const { rune } = ouvrage;
  get().ecrireAuJournal(entreeDeFait(h, {
    genre: 'ouvrage', cible: h.id, camp: campOf(h), ...(rune ? { ouvrage: { type: rune.objet.type, id: rune.objet.id, rune: { id: rune.id, ...(rune.spec === undefined ? {} : { spec: rune.spec }) } } } : ouvrage.objet ? { ouvrage: { id: ouvrage.objet.id } } : { activite: { id: ouvrage.activite } }), etape: 'abandonne', valeur: -1,
  }));
}
