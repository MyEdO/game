import { recomputeLoadout } from '../../engine/items/armesDuPorteur';
import { paARendre, remettreEnEtat } from '../../engine/repair';
import { objetTenu } from '../../engine/items/gabarit';
import { herosDeLInterlude } from '../compagnies';
import { activitesDuBrassage, brassageDe, type Cuvee, ingredientsUtilisables, prixDesIngredients, voieDeBrassage } from '../../engine/brassage';
import { brassageCompose } from '../verdictsDInterlude/brassage';
import type { ModLine } from '../../engine/combat';
import { touchActors } from '../combatOrParty';
import { ecrireActeur, porteurParId } from '../monde/combatants';
import type { Jeu } from '../etat';
import { entreeDeFait, faitDePossession, objetPossede, faitDObjet } from '../../engine/faits';
import type { Applique } from '../../engine/faits';
import { garanti } from '../../lib/garanti';
import type { SourceDeDes } from '../../engine/dice';
import { ECHEC_SANS_JET } from '../../engine/tests';
import { engagerLUsage } from '../usagesDeSeanceDuJet';
import { aggregateBatchRolls } from '../agregatDeBande';
import { jouerFlowEntier } from '../effets/marche';
import { runFlow } from '../effets/effets';
import {
  chantierDe,
  coutDesMateriaux,
  cumulerLOuvrage,
  depenserDesActivites,
  ecrireLOuvrage,
  idDeLArtisan,
  jouerLOpDIntermede,
  poserLaQualite,
} from '../opsDIntermede';
import type { CascadeStep } from '../pendings/cascade';
import type { CascadeStepMeta } from '../pendings/etape';
import type { CommandeDOuvrage } from '../pendings/dialogue';
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import type { CascadeApplier } from '../cascade';
import { fromBrass } from '../../engine/money';
import type { Money } from '../../engine/money';
import { payWithAllocation, soloPayer, faitsDuMouvement } from '../bourseFlow';
import { lieuDuHeros } from '../worldMap';
import { reecrireFlow } from '../../engine/flowCore';
import { recevoirLObjet } from '../../engine/items/reception';
import { isolerDuLot, retirerLesUnites, unitesDeLObjet } from '../../engine/items/inventaire';
import type { IdDeTalent, IdDActivite } from '../designations';
import { progresDeLEtape } from '../progresEtendu';
import { inventionsPlanifiees } from '../verdictsDInterlude/inventions';
import {
  objetDuChantier,
  optionsDuChantier,
  difficulteDuSavoir,
  activiteDeLAssocie,
  creeUnArtefact,
  sortDeLOuvrage,
  groupeDeLOuvrage,
  demandeUnePhrase,
  voieALAtelier,
} from '../verdictsDInterlude/ouvrages';
import { modsDeLaPeriode, periodeDuFlow } from '../verdictsDInterlude/periode';
import { rolesDeLArtefact, armuresAReparer } from '../verdictsDInterlude/artefact';
import { savoirDeLaMagie } from '../verdictsDInterlude/specialisations';
import { materiauxOfferts, metierDeLaPose, metierDeLOuvrage } from '../verdictsDInterlude/metier';
import { soutienDInterlude } from '../verdictsDInterlude/voiesDuTest';
import type { Chantier } from '../verdictsDInterlude/ouvrages';
import type { CompositionDActivite } from '../verdictsDInterlude/composition';
import type { RolesDArtefact } from '../verdictsDInterlude/artefact';
import { concoctionsDe, dosesEnPlusDeLOuvrage } from '../../engine/combatFeatures/dispatch';
import {
  objetDeLOuvrage,
  craftSpecOf,
  composantsDeLOuvrage,
  creationDArtefact,
  prisesDesComposants,
  ouvrageDArtisanat,
  activityById,
  matchOutcomes,
} from '../../engine/activities';
import type { ComposantEssentiel, ActivityDef, VoieDActivite } from '../../engine/activities';
import {
  donSelonLesEchecs,
  drDeLaGamme,
  coteDeLOuvrage,
  coteDeLaPose,
  nomDeLOuvrage,
  activitesDeLOuvrage,
  materiauxDeLOuvrage,
  optionsRetenues,
  ouvrageFixeDe,
  seJoueDUnTest,
  unitesRendues,
} from '../../engine/ouvrages';
import type { OuvrageDePose, OuvrageFixe } from '../../data/schemas/grammaire/ouvrage';
import { campOf } from '../../engine/relations';
import { issueDeTest, type IssueDeTest } from '../../engine/issueDeTest';
import { ecrireLeGrimoire, jetsDeLIdentite } from '../../engine/grimoire';
import { cleDuTeste } from '../../engine/skills';
import type { TestDesigne } from '../../engine/skills';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { refLabel } from '../../data/schemas/catalogue/libelles';
import { combatStakeRef, stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { testDeRegle } from '../../engine/reglesChiffrees';
import type { TestNomme } from '../../engine/reglesChiffrees';
import { conservationSchema } from '../../data/schemas/grammaire/valeurs/recolte';
import { idDObjet, objetOuvre, qualitesALaNaissance } from '../../data/schemas/catalogue/objets';
import type { Combatant, Difficulty, ItemInstance, ObjetOuvre, OuvrageEnCours, SkillInstance, EffectSource } from '../../engine/types';
import { exemplairesDuHeros } from '../monde/carrier';
import type { Get, Set } from '../flowTypes';
import type { PlayerText } from '../../i18n/playerText';
import { dataLabel } from '../../data/schemas/dataLabel';
import { bandRowOfStep, groupeDUnSeul, monoStep, openSequence, stepDetail } from '../rollSeam';
import type { BuiltCascadeStep } from '../stepBrand';
import type { Id, RefDesignee } from '../../data/schemas/grammaire/ref';
import { refCouvre } from '../../data/schemas/grammaire/ref';
import type { EntreeDuJournal, SourceDuFait } from '../../engine/journal';
import { heroState, activitySource } from './activite';
import type { ActiviteJetee } from './activite';
import { INTERLUDE_PURPOSE } from './budget';
import { executantDe } from './activiteConfiee';

/** Engage un Artisanat : la Compétence Métier du héros (`metierDeLOuvrage`), ou des créateurs d'un artefact
 *  (`rolesDeLArtefact`), matériaux payés avant l'Activité, sauf offerts (`materiauxOfferts`), composants versés (`verserLesComposants`) ; l'engagement n'en consomme aucune (verdict `refusDArtisanat`, que juge le choix `pratiquer`).
 *  Par le Talent `parTalent`, une Activité lui est offerte (`offrirLaConcoction`).
 *  LDB 23 l.74 ; ADE II 21 l.94-98 ; ADE3 11 l.19 ; ZI 48 l.9 ; CRB 021 l.149 */
export function engagerLOuvrage(get: Get, set: Set, heroId: string, def: ActivityDef, c: CompositionDActivite, source: SourceDuFait): void {
  const { atouts, defauts, cibles: { parTalent } } = c;
  const trappingId = garanti(c.ouvrage, heroId, 'ouvrage composé');
  const st = heroState(get(), heroId);
  const h = herosDeLInterlude(get()).find((x) => x.id === heroId);
  const cat = get().catalogue;
  const roles = h && creeUnArtefact(objetDuChantier(undefined, c), cat) ? rolesDeLArtefact(get(), h, herosDeLInterlude(get()).find((x) => x.id === c.associe), def, trappingId) : undefined;
  const artisan = roles ? 'artisan' in roles ? roles.artisan : undefined : h;
  const lu = artisan && metierDeLOuvrage(get(), artisan, def, trappingId, parTalent);
  const id = idDObjet(trappingId, cat);
  const t = entreeDe('trappings', trappingId, cat);
  // Cotation PARTAGÉE avec le catalogue de l'écran (`ouvrageDArtisanat`).
  const sort = sortDeLOuvrage(c, cat);
  const spec = sort ?? groupeDeLOuvrage(c, cat);
  const cote = t && h && ouvrageDArtisanat(t, { atouts, defauts, sort, offerts: materiauxOfferts(get(), h, def, trappingId) }, h.size, cat);
  if (!st || !h || !lu || 'refus' in lu || !id || !cote) return;
  const { materialsBrass: materials, dr, difficulty } = cote;
  const debits = payerLesMateriaux(get, set, heroId, garanti(materials, id, 'coût de l’ouvrage'));
  const { faits: verses, pieces } = verserLesComposants(get, set, heroId, composantsDeLOuvrage(t, [...atouts, ...defauts], cat), source);
  // `payWithAllocation` remplace l'entrée `party` du héros débité : la relire avant d'y écrire l'ouvrage.
  const h2 = garanti(herosDeLInterlude(get()).find((x) => x.id === heroId), heroId, 'héros de l’ouvrage');
  const uid = get().forgerUnId('it');
  ecrireLOuvrage(h2, uid, { uid, activite: def.id, fait: 0, cible: dr, objet: { id, ...(spec === undefined ? {} : { spec }), atouts, defauts, difficulty, ...composantVerse(pieces), ...(parTalent === undefined ? {} : { concoction: parTalent }) } });
  set(touchActors(get()));
  viserLOuvrageEngage(set, heroId, c, uid);
  if (parTalent !== undefined) offrirLaConcoction(get, set, heroId, def, parTalent);
  for (const e of [...verses, ...faitsDuMouvement(get(), debits, -1, source), ouvrageInstalle(h2, { id }, dr, lu.metier, source)]) get().ecrireAuJournal(e);
}

/** Engage le brassage que compose `c`, que le choix `pratiquer` a jugé (`refusDeBrasser`) : ses ingrédients payés ou versés, les Activités
 *  qu'il prend en plus dépensées, celle que son Talent lui offre (`offrirLaConcoction`) ; rend l'ouvrage, qu'un seul Test tranche.
 *  VDM 75 l.234-284, l.312 */
export function commencerLeBrassage(get: Get, set: Set, h: Combatant, def: ActivityDef, c: CompositionDActivite): OuvrageEnCours {
  const source = { entite: { kind: 'activite', id: def.id } } as const;
  const cat = get().catalogue;
  const id = garanti(idDObjet(c.ouvrage, cat), h.id, 'potion composée');
  const { voie, origine } = brassageCompose(get(), h, def, c);
  const { parTalent } = c.cibles;
  const faits: Applique = [];
  if (origine === 'siens') {
    const verse = structuredClone(h);
    retirerLesUnites(verse, { [garanti(ingredientsUtilisables(verse, id, voie, get().gameTime, cat)[0], id, 'ingrédients de la potion').uid]: 1 }, faits, source, cat);
    set((s) => ecrireActeur(s, h.id, () => verse));
  } else faits.push(...faitsDuMouvement(get(), payerLesMateriaux(get, set, h.id, prixDesIngredients(id, voie, cat)), -1, source));
  const enPlus = activitesDuBrassage(id, cat) - 1;
  if (enPlus) depenserDesActivites(get, set, h.id, enPlus);
  const ouvrage: OuvrageEnCours = {
    uid: get().forgerUnId('it'), activite: def.id, fait: 0, cible: 0,
    objet: { id, atouts: [], defauts: [], difficulty: voie.difficulties[garanti(brassageDe(id, cat), id, 'potion à brasser').instabilite], brassage: { voie: voie.id }, ...(parTalent === undefined ? {} : { concoction: parTalent }) },
  };
  const h2 = garanti(herosDeLInterlude(get()).find((x) => x.id === h.id), h.id, 'héros du brassage');
  ecrireLOuvrage(h2, ouvrage.uid, ouvrage);
  set(touchActors(get()));
  viserLOuvrageEngage(set, h.id, c, ouvrage.uid);
  if (parTalent !== undefined) offrirLaConcoction(get, set, h.id, def, parTalent);
  for (const e of faits) get().ecrireAuJournal(e);
  return ouvrage;
}

/** La cuvée que tranche au DR `dr` le Test du brassage `ouvrage` de `h`, testé par `teste`. VDM 75 l.280 ; CRB 021 l.149, l.482 */
function cuveeDe(get: Get, h: Combatant, { objet }: OuvrageEnCours, dr: number, teste: ActiviteJetee['teste']): Cuvee | undefined {
  if (!objet?.brassage) return undefined;
  const cat = get().catalogue;
  const talent = concoctionsDe(h, cat).find((x) => x.talent === objet.concoction);
  const enPlus = 'skill' in teste && teste.skill ? dosesEnPlusDeLOuvrage(h, teste.skill, garanti(entreeDe('trappings', objet.id, cat), objet.id, 'potion'), cat) : 0;
  return {
    potion: objet.id, preparee: { le: get().gameTime, dr, voie: objet.brassage.voie }, ...(enPlus ? { dosesEnPlus: enPlus } : {}),
    ...(voieDeBrassage(objet.brassage.voie, cat).atelier ? {} : { sansAtelier: true as const }), ...(talent?.ouvrages.dureUnInterlude ? { concoction: talent.talent } : {}),
  };
}

/** L'interlude de `s` où le héros `heroId` compose `composition`. */
function compositionEcrite(s: Pick<Jeu, 'interlude'>, heroId: string, composition: CompositionDActivite): Pick<Jeu, 'interlude'> {
  const itl = garanti(s.interlude, heroId, 'interlude ouvert');
  return { interlude: { ...itl, perHero: { ...itl.perHero, [heroId]: { ...garanti(itl.perHero[heroId], heroId, 'héros de l’interlude'), composition } } } };
}

/** Le héros `heroId` compose `c`. */
export const composerLActivite = (set: Set, heroId: string, c: CompositionDActivite): void => set((s) => compositionEcrite(s, heroId, c));

/** L'ouvrage `uid` que le héros `heroId` vient d'engager prend ce que composait `c` : son brouillon ne garde que lui à
 *  poursuivre, et ce qui sert sa séance. */
function viserLOuvrageEngage(set: Set, heroId: string, c: CompositionDActivite, uid: string): void {
  const { ouvrage: _, options: __, phrase: ___, ...seance } = c;
  composerLActivite(set, heroId, { ...seance, atouts: [], defauts: [], cibles: { chantier: uid } });
}

/** Paie de la bourse de `heroId` les matériaux d'un ouvrage au coût `brass` (`coutDesMateriaux`) ; rend ce qu'elle verse.
 *  LDB 23 l.74 ; LSS 42 l.50 */
function payerLesMateriaux(get: Get, set: Set, heroId: string, brass: number): Record<string, Money> {
  const cout = coutDesMateriaux(get(), brass);
  const debits = cout ? soloPayer(heroId, fromBrass(cout)) : {};
  payWithAllocation(get, set, { debits, motif: 'interlude' });
  return debits;
}

/** Engage par `def` l'ouvrage à DR fixe `o` de `h`, aux options que compose `c` : ses matériaux payés, les Activités que son
 *  premier Test prend en plus dépensées, ses DR comptés option par option (`coteDeLOuvrage`), le lieu noté de celui qui se mène
 *  sur place ; rend l'ouvrage. LSS 42 l.15-73 ; VDM 21 l.42-84 */
export function commencerLOuvrageFixe(get: Get, set: Set, h: Combatant, def: ActivityDef, o: OuvrageFixe, c: CompositionDActivite): OuvrageEnCours {
  const source = { entite: { kind: 'activite', id: def.id } } as const;
  const prises = optionsDuChantier(get(), h, o, c);
  const valeursPrises = prises.flatMap(({ valeurs }) => valeurs);
  const debits = payerLesMateriaux(get, set, h.id, materiauxDeLOuvrage(o, valeursPrises));
  const enPlus = activitesDeLOuvrage(valeursPrises) - 1;
  if (enPlus) depenserDesActivites(get, set, h.id, enPlus);
  const options = Object.fromEntries(prises.flatMap(({ groupe, valeurs }) => (valeurs.length ? [[groupe, valeurs.map((v) => v.id)]] : [])));
  const lieu = o.surPlace ? garanti(lieuDuHeros(get(), h.id), h.id, 'lieu de l’ouvrage').id : undefined;
  const ouvrage: OuvrageEnCours = {
    uid: get().forgerUnId('it'), activite: def.id, fait: 0, cible: o.dr === undefined ? 0 : coteDeLOuvrage(o.dr, valeursPrises), ...(o.prealable ? { aPreparer: true as const } : {}),
    ...(Object.keys(options).length ? { options } : {}), ...(lieu === undefined ? {} : { lieu }),
  };
  const h2 = garanti(herosDeLInterlude(get()).find((x) => x.id === h.id), h.id, 'héros de l’ouvrage');
  ecrireLOuvrage(h2, ouvrage.uid, ouvrage);
  set(touchActors(get()));
  viserLOuvrageEngage(set, h.id, c, ouvrage.uid);
  const commence = entreeDeFait(h2, { genre: 'ouvrage', cible: h.id, camp: campOf(h2), activite: { id: def.id }, etape: 'commence', valeur: 1, dr: ouvrage.cible }, source);
  for (const e of [...faitsDuMouvement(get(), debits, -1, source), commence]) get().ecrireAuJournal(e);
  return ouvrage;
}

/** Engage la pose que compose `c`, gravure ou retouche, que le choix `pratiquer` a jugée (`refusDEngagerLaPose`) : l'ouvrage vise l'exemplaire choisi,
 *  un objet du sac seul de son lot (`isolerDuLot`), ou un engin du héros, aux DR de la Qualité (`coteDeLaPose`) ; l'engagement ne
 *  consomme aucune Activité, et doit la Faveur de l'atelier d'autrui (`metierDeLOuvrage`). DPG 33 l.7-9 ; LSS 42 l.95 */
export function commencerLaPose(get: Get, set: Set, heroId: string, def: ActivityDef, o: OuvrageDePose, c: CompositionDActivite, source: SourceDuFait): void {
  const { catalogue: cat, forgerUnId } = get();
  const h = structuredClone(garanti(porteurParId(get(), heroId), heroId, 'héros qui pose la Qualité'));
  const choisi = garanti(c.cibles.itemUid, heroId, 'objet à travailler');
  const vise = h.items?.some((i) => i.uid === choisi) ? isolerDuLot(h, choisi, forgerUnId, cat) : garanti(exemplairesDuHeros(get(), h).find((i) => i.uid === choisi), choisi, 'engin à travailler');
  const lu = metierDeLaPose(get(), h, def, vise);
  if ('refus' in lu) throw new Error(`Pose de ${heroId} engagée sans Compétence`);
  const objet = { uid: vise.uid, ...garanti(objetOuvre(vise, cat), vise.uid, 'objet du catalogue') };
  const id = garanti(entreeDe('qualities', c.atouts[0], cat), heroId, 'Qualité à poser').id;
  const { dr } = coteDeLaPose(o, id, vise, cat);
  const { groupId: spec } = c.cibles;
  const phrase = demandeUnePhrase(def, c, cat) ? c.phrase : undefined;
  const uid = forgerUnId('it');
  const pose = { id, ...(spec === undefined ? {} : { spec }) };
  ecrireLOuvrage(h, uid, { uid, activite: def.id, fait: 0, cible: dr, pose: { ...pose, objet, ...(phrase ? { phrase } : {}) } });
  set(ecrireActeur(get(), heroId, () => h));
  viserLOuvrageEngage(set, heroId, c, uid);
  get().ecrireAuJournal(ouvrageInstalle(h, { ...objet, pose }, dr, lu.metier, source));
  if (lu.faveur) jouerLOpDIntermede(get, set, { op: 'faveurAcquise', niveau: lu.faveur, sens: 'due' }, [heroId], { label: def.label });
}

/** Le Talent `parTalent` du héros prend son usage de la séance et lui offre l'Activité `def`. CRB 021 l.149 */
function offrirLaConcoction(get: Get, set: Set, heroId: string, def: ActivityDef, parTalent: IdDeTalent): void {
  engagerLUsage(get, set, heroId, { category: 'talents', id: parTalent });
  jouerLOpDIntermede(get, set, { op: 'activiteOfferte', activites: [def.id as Id<'activity'>], parTalent: true }, [heroId], { label: refLabel('talents', { id: parTalent }, undefined, get().catalogue) });
}

/** Les ouvrages que les Talents de `h` lui ont fait mener à la hâte (`concoction`), achevés ou non, se perdent ; rend ce
 *  qui le dit. Mute `h`. CRB 021 l.149 */
export function perdreLesConcoctions(h: Combatant, cat: Catalogue): Applique {
  const faits: Applique = [];
  const passagers = new Set(concoctionsDe(h, cat).flatMap(({ talent, ouvrages }) => (ouvrages.dureUnInterlude ? [talent] : [])));
  for (const { uid, objet } of [...(h.ouvrages ?? [])]) {
    if (objet?.concoction === undefined || !passagers.has(objet.concoction)) continue;
    ecrireLOuvrage(h, uid, undefined);
    faits.push(entreeDeFait(h, { genre: 'ouvrage', cible: h.id, camp: campOf(h), ouvrage: { id: objet.id }, etape: 'perdu', valeur: -1 }, { entite: { kind: 'talent', id: objet.concoction } }));
  }
  for (const it of [...(h.items ?? [])])
    if (it.concoction !== undefined) retirerLesUnites(h, { [it.uid]: unitesDeLObjet(it) }, faits, { entite: { kind: 'talent', id: it.concoction } }, cat);
  return faits;
}

/** Ce que l'ouvrage retient des `pieces` versées : l'état de la moins bien gardée, et si l'une vient d'une dépouille. Une
 *  pièce qu'aucune récolte ne date est conservée. ZI 46 l.123-135, ZI 47 l.15-33, ZI 48 l.51 */
function composantVerse(pieces: readonly ItemInstance[]): Pick<NonNullable<OuvrageEnCours['objet']>, 'composant'> {
  if (!pieces.length) return {};
  const etats = pieces.map((p) => p.recolte?.etat ?? 'conserve');
  const etat = conservationSchema.options.filter((e) => etats.includes(e)).slice(-1)[0];
  return etat ? { composant: { etat, ...(pieces.some((p) => p.recolte) ? { prisDeForce: true as const } : {}) } } : {};
}

/** Verse les `composants` d'un ouvrage, des pièces que porte `heroId` (`prisesDesComposants`), sous `source` ; rend ces
 *  pièces et ce qui le dit. ZI 48 l.9 */
export function verserLesComposants(get: Get, set: Set, heroId: string, composants: readonly ComposantEssentiel[], source: SourceDuFait): { faits: Applique; pieces: ItemInstance[] } {
  const cat = get().catalogue;
  const faits: Applique = [];
  if (!composants.length) return { faits, pieces: [] };
  const verse = structuredClone(garanti(herosDeLInterlude(get()).find((x) => x.id === heroId), heroId, 'héros de l’ouvrage'));
  const lu = prisesDesComposants(verse, composants, cat);
  if ('manque' in lu) throw new Error(`Ouvrage de ${heroId} engagé sans ses composants`);
  const pieces = (verse.items ?? []).filter((i) => i.uid in lu.prises);
  retirerLesUnites(verse, lu.prises, faits, source, cat);
  set((s) => ecrireActeur(s, heroId, () => verse));
  return { faits, pieces };
}

/** L'ouvrage de `h` sur l'objet `objet`, ou la Qualité `pose` qu'il y pose, à `dr` DR, installé sous `source` à la Compétence `metier`. LDB 23 l.74 ; DPG 33 l.7 */
const ouvrageInstalle = (h: Combatant, { type, id, pose }: Partial<ObjetOuvre> & Pick<ObjetOuvre, 'id'> & { pose?: RefDesignee }, dr: number, metier: RefDesignee, source: SourceDuFait): EntreeDuJournal =>
  entreeDeFait(h, { genre: 'ouvrage', cible: h.id, camp: campOf(h), ouvrage: { ...(type ? { type } : {}), id, ...(pose ? { pose } : {}) }, etape: 'engage', valeur: 1, dr, metier }, source);

/** Le Plan de l'invention `id` par l'Activité `activite` sous l'issue `issue` : réussi, `h` la porte parmi ses ouvrages, à la
 *  Difficulté `difficulty` de sa Construction et aux DR que le Plan lui ajoute. CRB 048 l.165-169 */
export function planifierLInvention(get: Get, h: Combatant, activite: IdDActivite, id: Id<'trapping'>, difficulty: Difficulty, issue: IssueDeTest | undefined): EntreeDuJournal[] {
  const plan = { genre: 'ouvrage', cible: h.id, camp: campOf(h), ouvrage: { id }, etape: 'planifie' } as const;
  if (issue && !issue.reussi) return [entreeDeFait(h, { ...plan, valeur: -1 })];
  const drDuPlan = Math.max(0, issue?.sl ?? 0);
  const cat = get().catalogue;
  const { tier } = garanti(craftSpecOf(garanti(entreeDe('trappings', id, cat), id, 'invention'), 1, cat), id, 'invention fabricable');
  const uid = get().forgerUnId('it');
  ecrireLOuvrage(h, uid, {
    uid, activite, fait: 0, cible: drDeLaGamme(tier, cat),
    objet: { id, atouts: [], defauts: [], difficulty, aConstruire: true, drDuPlan },
  });
  return [entreeDeFait(h, { ...plan, valeur: 1, bonus: drDuPlan })];
}

/** `h` rend à l'armure du travail `cle` (`cleDuTravail`) un PA par DR, ou l'ajuste d'autant à son porteur. ADE3 22 l.27 ; ADE3 24 l.26-30 */
export function reparerLArmure(get: Get, h: Combatant, cle: string, sl: number, source: SourceDuFait): EntreeDuJournal[] {
  if (sl <= 0) return [];
  const cat = get().catalogue;
  const { item, pour } = garanti(armuresAReparer(h, cat).find((x) => x.cle === cle), cle, 'armure à réparer');
  const total = paARendre(item, cat, pour);
  const pointsRendus = Math.min(total, sl);
  remettreEnEtat(item, cat, pointsRendus, pour);
  recomputeLoadout(h, cat);
  return [entreeDeFait(h, pour
    ? faitDObjet(h, objetTenu(item), 'ajustee', pointsRendus, pointsRendus < total ? { reste: total - pointsRendus } : {})
    : faitDObjet(h, objetTenu(item), 'reparee', pointsRendus), source)];
}

/** Engage la Construction par l'Artisanat `def` de l'invention planifiée `uid` de `heroId` : les matériaux payés, elle devient
 *  un ouvrage ordinaire. Le choix `pratiquer` l'a jugée (`refusDeConstruction`). CRB 048 l.169 */
export function construireLInvention(get: Get, set: Set, heroId: string, def: ActivityDef, uid: string, source: SourceDuFait): void {
  const { proprietaire } = chantierDe(get, { heroId, uid });
  const { materiaux } = garanti(inventionsPlanifiees(proprietaire, get().catalogue).find((x) => x.uid === uid), heroId, 'invention planifiée');
  const debits = payerLesMateriaux(get, set, heroId, materiaux);
  const { proprietaire: h, ouvrage } = chantierDe(get, { heroId, uid });
  const { aConstruire: _, ...objet } = garanti(ouvrage.objet, uid, 'invention planifiée');
  ecrireLOuvrage(h, uid, { ...ouvrage, activite: def.id, objet });
  set(touchActors(get()));
  const lu = metierDeLOuvrage(get(), h, def, objet.id);
  if ('refus' in lu) throw new Error(`Construction de ${heroId} engagée sans Métier`);
  for (const e of [...faitsDuMouvement(get(), debits, -1, source), ouvrageInstalle(h, { id: objet.id }, ouvrage.cible, lu.metier, source)]) get().ecrireAuJournal(e);
}

/** Le héros `h` reçoit l'ouvrage `objet`, sous l'Activité `activite` ; rend la ligne qui le dit. */
export function recevoirLOuvrage(h: Combatant, objet: ItemInstance, activite: EffectSource | undefined, cat: Catalogue): EntreeDuJournal {
  recevoirLObjet(h, objet, cat);
  return entreeDeFait(h, faitDePossession(h, objetPossede(objet, cat), unitesDeLObjet(objet)), activite ? { entite: activite } : undefined);
}

/** L'artefact `uid` que `h` a commandé quitte l'attente (`pendingOrders`) et lui est remis, sous l'Activité `activite` ; rend
 *  l'objet, ses termes, et la ligne qui le dit. ADE II 21 l.83, l.102 */
function livrerLOuvrage(get: Get, set: Set, h: Combatant, uid: string, activite: EffectSource): { objet: ItemInstance; commande?: CommandeDOuvrage; ligne: EntreeDuJournal } {
  const attendu = (o: Jeu['pendingOrders'][number]) => o.genre === 'ouvrage' && o.objet.uid === uid;
  const { pendingOrders, catalogue } = get();
  const o = pendingOrders.find(attendu);
  if (o?.genre !== 'ouvrage') throw new Error(`Ouvrage commandé ${uid} de ${h.id} hors de l’attente`);
  set({ pendingOrders: pendingOrders.filter((x) => !attendu(x)) });
  return { objet: o.objet, commande: o.commande, ligne: recevoirLOuvrage(h, o.objet, activite, catalogue) };
}

/** L'objet de l'ouvrage achevé `ouvrage` de `h` naît chez lui, à ses Atouts et Défauts et à ce que lui laisse son composant, sous l'Activité `activite`, et
 *  l'ouvrage s'éteint ; de son Métier `metier`, aux doses que ses Talents y ajoutent (`dosesEnPlusDeLOuvrage`) ; rend l'objet et la ligne qui le dit.
 *  LDB 23 l.76 ; ADE II 21 l.102 ; ZI 47 l.15-33, ZI 48 l.51 ; CRB 021 l.149, l.482 */
function naitreLOuvrage(get: Get, { proprietaire: h, ouvrage }: Chantier, activite: EffectSource | undefined, metier: RefDesignee | undefined): { objet: ItemInstance; ligne: EntreeDuJournal } | undefined {
  const cat = get().catalogue;
  const { id, spec, atouts, defauts, composant, concoction, enc } = garanti(ouvrage.objet, h.id, 'objet de l’ouvrage');
  const t = entreeDe('trappings', id, cat);
  const deForce = composant?.prisDeForce ? t?.fabrication?.composant?.prisDeForce ?? [] : [];
  const ne = objetDeLOuvrage({ id, spec, qualities: qualitesALaNaissance([...atouts, ...defauts, ...deForce], cat) }, h, get().forgerUnId, cat);
  ecrireLOuvrage(h, ouvrage.uid, undefined);
  if (!ne) return undefined;
  const objet = ecrireLeGrimoire(ne, jetsDeLIdentite(ne.uid), cat);
  if (enc) objet.enc = Math.max(0, (objet.enc ?? 0) + enc);
  const doses = t && metier ? dosesEnPlusDeLOuvrage(h, metier, t, cat) : 0;
  if (doses) objet.qty = unitesDeLObjet(objet) + doses;
  if (concoction !== undefined) objet.concoction = concoction;
  if (t?.preparation && composant) objet.preparee = { le: get().gameTime, etat: composant.etat };
  return { objet, ligne: recevoirLOuvrage(h, objet, activite, cat) };
}

/** Le travail à DR fixe `ouvrage` de `h` s'achève, sous l'Activité `activite` : l'objet qu'il donne naît chez `h`, aux Qualités
 *  et à la spécialisation de ses options, ou la ligne dit l'achèvement ; rend ces lignes, et ce que jouent l'ouvrage puis ses
 *  options (`acheve`) ; `sl`, les DR du Test qui l'achève (`unitesRendues`). LSS 42 l.15-73 ; VDM 21 l.42-48 */
export function acheverLOuvrageFixe(get: Get, { proprietaire: h, ouvrage }: Chantier, def: ActivityDef, o: OuvrageFixe, sl: number): { lines: EntreeDuJournal[]; flows: Flow[] } {
  const cat = get().catalogue;
  const activite: EffectSource = { kind: 'activite', id: def.id };
  const prises = optionsRetenues(o, ouvrage);
  ecrireLOuvrage(h, ouvrage.uid, undefined);
  const flows = [o, ...prises].flatMap(({ acheve }) => acheve ?? []);
  const don = prises.find((v) => v.donne)?.donne ?? donSelonLesEchecs(o, ouvrage.echecs ?? 0);
  if (!don) return { lines: [{ sorte: 'etendu', test: 'activite', objet: dataLabel(def.label), cible: ouvrage.cible, cumul: ouvrage.cible }], flows };
  const { objet: modele } = don;
  const unites = don.unites === undefined ? undefined : unitesRendues(don.unites, o.rendement, sl);
  const spec = prises.flatMap((v) => v.specialisation ?? [])[0];
  const qualities = qualitesALaNaissance(prises.flatMap((v) => v.quality?.id ?? []), cat);
  const objet = garanti(objetDeLOuvrage({ id: modele.id, spec, qualities }, h, get().forgerUnId, cat), modele.id, 'objet du travail');
  return { lines: [recevoirLOuvrage(h, unites === undefined ? objet : { ...objet, qty: unites }, activite, cat)], flows };
}

/** Le Test de `h` avance ou achève l'ouvrage que vise `pa`, engagé par `def` : rend ce qui se dit, puis ce que joue son
 *  achèvement. D'une équipe, `h` compte parmi ceux qui le poursuivent, et tient seul le Test qu'un seul tente
 *  (`equipe.voie`) s'il l'a passé. Un ouvrage qui se joue d'un seul Test (`seJoueDUnTest`) attend sa réussite.
 *  Celui d'une potion rend sa cuvée et s'éteint (`cuveeDe`). LDB 23 l.76, l.100 ; LDB 12 l.174 ; LSS 42 l.17 ; DPG 33 l.9 ; VDM 75 l.280 ; VDM 21 l.42-58, l.113 ; #897 */
export function seanceDeLOuvrage(get: Get, set: Set, pa: ActiviteJetee, h: Combatant, def: ActivityDef): { lines: EntreeDuJournal[]; flows: Flow[]; cuvee?: Cuvee } {
  const cat = get().catalogue;
  const { proprietaire, ouvrage } = chantierDe(get, garanti(pa.chantier, h.id, 'ouvrage du Test'));
  const cuvee = cuveeDe(get, h, ouvrage, pa.sl, pa.teste);
  if (cuvee) {
    ecrireLOuvrage(proprietaire, ouvrage.uid, undefined);
    return { lines: [], flows: [], cuvee };
  }
  const fixe = ouvrageFixeDe(def);
  if (fixe && seJoueDUnTest(ouvrage)) {
    if (!pa.success) return { lines: [], flows: [] };
    const { aPreparer, ...prepare } = ouvrage;
    return aPreparer ? { lines: [cumulerLOuvrage({ proprietaire, ouvrage: prepare }, 0, false, cat)], flows: [] } : acheverLOuvrageFixe(get, { proprietaire, ouvrage }, def, fixe, pa.sl);
  }
  const { total, done, echoue } = progresDeLEtape(pa.jet, ouvrage.fait, ouvrage.cible, cat);
  const voie = fixe?.equipe?.voie;
  const juge: OuvrageEnCours = fixe?.degresDEchec ? { ...ouvrage, echecs: (ouvrage.echecs ?? 0) + Math.max(0, -pa.sl) } : ouvrage;
  const suivi: OuvrageEnCours = fixe?.equipe ? {
    ...juge, oeuvre: true, equipiers: [...new Set([...(ouvrage.equipiers ?? []), h.id])],
    ...(voie && cleDuTeste({ skill: voie.skill }) === cleDuTeste(pa.teste) ? { specialiste: h.id } : {}),
  } : juge;
  if (!done) return { lines: [cumulerLOuvrage({ proprietaire, ouvrage: suivi }, total, echoue, cat)], flows: [] };
  if (fixe) return acheverLOuvrageFixe(get, { proprietaire, ouvrage: suivi }, def, fixe, pa.sl);
  if (ouvrage.pose) return { lines: poserLaQualite(get, set, { proprietaire, ouvrage }), flows: [] };
  const ne = naitreLOuvrage(get, { proprietaire, ouvrage }, activitySource(pa), 'skill' in pa.teste ? pa.teste.skill : undefined);
  return { lines: ne ? [ne.ligne] : [], flows: [] };
}

/** Verse l'ingrédient exotique `ingredient` (uid) à la séance d'artefact de `h` : ses unités le quittent, sous
 *  l'Activité `def`, et sa composition ne le garde pas. ADE II 21 l.98 */
function verserLIngredient(get: Get, set: Set, h: Combatant, c: CompositionDActivite, ingredient: string, def: ActivityDef): void {
  const cat = get().catalogue;
  const faits: Applique = [];
  const verse = structuredClone(garanti(herosDeLInterlude(get()).find((x) => x.id === h.id), h.id, 'héros de la séance'));
  retirerLesUnites(verse, { [ingredient]: creationDArtefact(cat).ingredient.parSeance }, faits, { entite: { kind: 'activite', id: def.id } }, cat);
  set((s) => {
    const { ingredient: _, ...sansIngredient } = c;
    return { ...ecrireActeur(s, h.id, () => verse), ...compositionEcrite(s, h.id, sansIngredient) };
  });
  get().ecrireAuJournal(faits);
}

/** Une séance de l'artefact `ouvrage` de `h`, seul ou avec l'associé de `c` : chacun y dépense son Activité, l'ingrédient
 *  exotique choisi se verse (`verserLIngredient`) et allège le Savoir, puis le Savoir et le Métier se jettent, chacun par
 *  qui le tient (`rolesDeLArtefact`), en une séquence. ADE II 21 l.94-98 */
export function ouvrirLaSeance(get: Get, set: Set, h: Combatant, def: ActivityDef, ouvrage: OuvrageEnCours, c: CompositionDActivite): void {
  const cat = get().catalogue;
  const { difficulty, id: trappingId } = garanti(ouvrage.objet, h.id, 'artefact en cours');
  const roles = rolesDeLArtefact(get(), h, herosDeLInterlude(get()).find((x) => x.id === c.associe), def, trappingId);
  const lu = 'refus' in roles ? roles : metierDeLOuvrage(get(), roles.artisan, def, trappingId);
  if ('refus' in roles || 'refus' in lu) throw new Error(`Séance d’artefact de ${h.id} ouverte sans rôles`);
  const activiteDe = (x: Combatant) => (x.id === h.id ? def : activiteDeLAssocie(x, def, cat));
  const titre = (label: string) => stepDetail(dataLabel(label), dataLabel(nomDeLOuvrage(ouvrage, cat)));
  const etape = (role: keyof RolesDArtefact, label: string, voies: readonly VoieDActivite[], difficulte: Difficulty) => {
    const actor = roles[role];
    const { id } = activiteDe(actor);
    const { dr } = periodeDuFlow(get(), actor.id, id);
    return monoStep({
      id: `seance-d-artefact-${h.id}-${role}`, kind: 'seanceDArtefact', label: titre(label), icon: def.icon, difficulty: difficulte,
      groupe: groupeDUnSeul(actor), test: voies.map(({ test, surLaCible = [] }) => ({ test, surLaCible: [...surLaCible, ...soutienDInterlude(get(), actor, test)] })),
      ligne: { surLaCible: modsDeLaPeriode(get(), actor.id, id) },
      stake: combatStakeRef('seance-d-artefact', undefined, cat),
      meta: { source: { kind: 'activite', id }, ouvrageDe: h.id, chantier: ouvrage.uid, ...(dr ? { modificateurDR: dr } : {}) },
    }, cat);
  };
  const enchanter = testDeRegle('creation-d-artefact', 'enchanter', cat);
  const savoir = competenceTenue(garanti(savoirDeLaMagie(roles.savant, cat), roles.savant.id, 'Savoir du créateur'));
  const steps = [
    etape('savant', enchanter.label, [voieALAtelier(get(), roles.savant, savoir)], difficulteDuSavoir(h, c.ingredient, cat)),
    etape('artisan', def.label, lu.voies, difficulty),
  ].flatMap((x) => (x ? [x] : []));
  for (const x of c.associe === undefined || c.associe === h.id ? [h] : [h, roles.savant.id === h.id ? roles.artisan : roles.savant]) depenserDesActivites(get, set, x.id, activiteDe(x));
  if (c.ingredient !== undefined) verserLIngredient(get, set, h, c, c.ingredient, def);
  openSequence(get, set, { title: titre(def.label), icon: def.icon, purpose: INTERLUDE_PURPOSE, steps });
}

/** Le Test du produit fini que tient chaque rôle, dans l'ordre où ils se jettent. ADE II 21 l.104 */
const TESTS_DU_PRODUIT_FINI = [['savant', 'achever-la-magie'], ['artisan', 'achever-l-ouvrage']] as const;

/** Les deux Tests du produit fini d'un artefact, chacun par l'auteur de son rôle : `ouvrage` les lie au héros qui le reçoit,
 *  et à l'objet s'il l'a commandé, sous ses modificateurs `mods`. ADE II 21 l.102-104 ; ADE3 11 l.19 */
export function etapesDuProduitFini(ouvrage: Pick<CascadeStepMeta, 'ouvrageDe' | 'chantier' | 'objetCommande'>, icon: CascadeStep['icon'], auteur: (role: keyof RolesDArtefact, test: TestNomme) => { actor: Combatant; test: NonNullable<CascadeStep['teste']>; titre: PlayerText; mods?: ModLine[] }, cat: Catalogue): BuiltCascadeStep[] {
  const { produitFini } = creationDArtefact(cat);
  return TESTS_DU_PRODUIT_FINI.flatMap(([role, cle]) => {
    const regleDuTest = testDeRegle('creation-d-artefact', cle, cat);
    const { actor, test, titre, mods = [] } = auteur(role, regleDuTest);
    const etape = monoStep({
      id: `${cle}-${ouvrage.objetCommande ?? ouvrage.chantier}`, kind: 'produitFini', label: titre, icon, actor, difficulty: regleDuTest.difficulty,
      ligne: { test, surLaCible: mods }, stake: stakeRef('activite', produitFini.id, undefined, cat), meta: { source: { kind: 'activite', id: produitFini.id }, ...ouvrage },
    }, cat);
    return etape ? [etape] : [];
  });
}

/** Le produit fini de l'artefact `objet` que le héros `heroId` a commandé, jeté par les `artisans`, chacun un PNJ de carrière
 *  nommé par la sienne, né aux dés de `des`. ADE II 21 l.58, l.83, l.102 */
export function etapesDeLaCommande(heroId: string, objet: Pick<ItemInstance, 'uid'>, artisans: CommandeDOuvrage['artisans'], des: SourceDeDes, cat: Catalogue): BuiltCascadeStep[] {
  const { icon } = garanti(activityById(creationDArtefact(cat).produitFini.id, cat), heroId, 'Activité du produit fini');
  return etapesDuProduitFini({ ouvrageDe: heroId, objetCommande: objet.uid }, icon, (role, { skill, label }) => {
    const actor = executantDe(artisans[role], idDeLArtisan(objet, role), des, cat);
    const tenue = garanti(actor.skills.find((k) => (k.advances ?? 0) > 0 && !!skill && refCouvre(skill, k)), actor.id, 'Compétence de l’artisan');
    return { actor, test: competenceTenue(tenue), titre: stepDetail(dataLabel(label), dataLabel(actor.label)) };
  }, cat);
}

/** Le Test de la Compétence tenue `id`, à sa Spécialisation. */
const competenceTenue = ({ id, spec }: SkillInstance): TestDesigne => ({ skill: spec === undefined ? { id } : { id, spec } });

/** Le Savoir et le Métier d'un même artefact, dans cet ordre, quand `step` est le second à se jeter ; sinon `undefined`. */
export function paireDeLArtefact(step: CascadeStep, { steps, index }: { steps: readonly CascadeStep[]; index: number }): [CascadeStep, CascadeStep] | undefined {
  const premier = steps.slice(0, index).reverse().find((s) => s.kind === step.kind && s.meta?.chantier === step.meta?.chantier && s.meta?.objetCommande === step.meta?.objetCommande);
  return premier && [premier, step];
}

/** La feuille `n` sans les ops qui tirent une Particularité ou une Malédiction, ou posent un Défaut. HEPG 45 l.195 */
const sansLesAleas = (n: Flow): Flow => (n.kind === 'effet' && n.effet.type === 'ops'
  ? { ...n, effet: { ...n.effet, ops: n.effet.ops.filter((o) => o.op !== 'rollTable' && !(o.op === 'poserDesQualites' && o.auChoix === 'defaut')) } } : n);

/** Le total des deux Tests du produit fini dit ce que devient l'artefact, né chez le héros du projet ou livré à qui l'a
 *  commandé : la conséquence de sa bande sur l'objet, puis ses ops sur chacun des créateurs. ADE II 21 l.102-115 */
export const appliquerLeProduitFini: CascadeApplier = (get, set, step, _hero, sctx) => {
  const paire = paireDeLArtefact(step, sctx);
  if (!paire) return {};
  const cat = get().catalogue;
  const ouvrageDe = garanti(step.meta?.ouvrageDe, step.id, 'héros de l’artefact');
  const h = garanti(herosDeLInterlude(get()).find((x) => x.id === ouvrageDe), ouvrageDe, 'héros de l’artefact');
  const { produitFini } = creationDArtefact(cat);
  const def = garanti(activityById(produitFini.id, cat), produitFini.id, 'Activité du produit fini');
  const activite = { kind: 'activite', id: def.id } as const;
  const commandeDe = step.meta?.objetCommande;
  const chantier = commandeDe === undefined ? chantierDe(get, { heroId: h.id, uid: garanti(step.meta?.chantier, step.id, 'artefact achevé') }) : undefined;
  const sansAleas = chantier?.ouvrage.objet?.sansAleas;
  const ne = chantier ? { commande: undefined, ...garanti(naitreLOuvrage(get, chantier, activite, undefined), h.id, 'artefact achevé') } : livrerLOuvrage(get, set, h, garanti(commandeDe, step.id, 'artefact commandé'), activite);
  set(touchActors(get()));
  const applique = [ne.ligne];
  get().ecrireAuJournal(applique);
  const rangs = paire.map(bandRowOfStep);
  const { sl } = aggregateBatchRolls(rangs, 'summed-dr');
  const { success } = aggregateBatchRolls(rangs, 'tous');
  const createurs = [...new Set(paire.map((s) => garanti(s.actorId, s.id, 'créateur de l’artefact')))];
  const issue = issueDeTest(ECHEC_SANS_JET, { gagne: success, net: sl }, cat);
  const etapes = matchOutcomes(def, { issue, roll: null }, cat).flatMap(({ consequence, ops }): Flow[] => [
    ...(consequence ? [consequence] : []),
    ...(ops?.length ? createurs.map((heroId): Flow => ({ kind: 'effet', effet: { type: 'ops', on: 'heros', heroId, ops } })) : []),
  ]);
  const voulues = sansAleas ? etapes.map((e) => reecrireFlow(e, sansLesAleas)) : etapes;
  jouerFlowEntier(runFlow(get, set, { kind: 'sequence', etapes: voulues }, def.label, { heroId: h.id, objet: { uid: ne.objet.uid, ...(ne.commande ? { commande: ne.commande } : {}) } }, issue));
  return { applique, dejaDites: true };
};
