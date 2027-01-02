/**
 * RITUEL hors combat — `ouvrirLeRituel` pose ses choix, que `commencerLeRituel` paie (Activité, composants, réceptacle,
 * sacrifice), puis joue sa boucle en étapes de cascade : focaliser (`etapeDeFocalisation`), incanter (`castSpell`), ou
 * renoncer. L'Incantation aboutie joue les effets du Sort (`applyCast`) ; toute autre fin, ses conséquences
 * (`SpellData.echec`). VDM 12 l.3-35, l.137-173, VDM 13 l.13
 */
import { dieStep } from './etapesSansTest';
import { reecrireFlow } from '../engine/marcheDuFlux';
import { objetsAuMonde } from '../engine/capabilities';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import type { SpellData } from '../data';
import { dataLabel } from '../data/schemas/dataLabel';
import { dureeEnJours } from '../engine/clock';
import { groupMatch } from '../engine/groups';
import { politiqueDIncantation } from '../engine/politiqueDIncantation';
import { sortsConnus, sortsOuverts } from '../engine/sortsDuPnj';
import {
  ACTIVITE_NI_MODS,
  arcaneDomainsOf,
  canCastFromGrimoire,
  casterTalents,
  eligibleTalent,
  rituelJouable,
  refusDeLireAuGrimoire,
  talentSuspenduDuSort,
} from '../engine/grimoire';
import { itemLabel } from '../engine/items/don';
import { retirerLesUnites, unitesDeLObjet, valeurDeLObjet } from '../engine/items/inventaire';
import { entreeDIncantation } from '../engine/testDeMagie';
import { niSansFocalisation } from '../engine/magic';
import { isOutOfAction } from '../engine/poseDesEtats';
import { effectiveCastingNumber, type CastingNumberMod } from '../engine/castingNumber';
import { effetsDesAttributs } from '../engine/domainAttributes';
import { opsRetenues, spellOps, type Flow } from '../engine/flowCore';
import { entreeDeRefus, type EntreeDuJournal } from '../engine/journal';
import { type RaisonDuRefus } from '../engine/raisonsDuRefus';
import { nomDe } from '../engine/nom';
import { isOptionalNote } from '../engine/statEntry';
import { idDuCatalogue, possessionLabel, profilDeLaBete, type Possession } from '../engine/possession';
import { sansEffetEnJeu, traitLisible } from '../engine/traits/dispatch';
import type { CharKey, Combatant, ItemInstance } from '../engine/types';
import type { RituelEcrit } from '../engine/objetPossede';
import { catalogueDu } from '../engine/catalogueDu';
import { garanti } from '../lib/garanti';
import { t } from '../i18n';
import type { PlayerText } from '../i18n/playerText';
import { refusDeFocalisation } from './refusDeFocalisation';
import { magieDuLieu, sceneDuLieu } from './magieDuLieu';
import { payerLePrix, refusDuPrix, resoudreLePrix, type ObjetsDuPrix, type PrixResolu } from './bourseFlow';
import { cloturer, comptePorteursDeSuite } from './effets/suites';
import { drainPendingLog } from './effets/journal';
import { MAIN_RENDUE } from './effets/marche';
import { refusDeLaBranche } from './effets/branches';
import {
  castSpell,
  refusDuLancer,
  conditionTenue,
} from './combat/incantation';
import { etapeDeFocalisation } from './combat/etapesDuMage';
import { conclureLInscription } from './combat/lancer';
import { refusDInventaire } from './verrousDeFiche';
import { rituelAuxChoix, sorteDuRituel, sortLu, sousLeRituel } from './combat/surincantation';
import type { JeuAvecCatalogue } from './combat/arme';
import { hebergerLePnjGarde, retirerDeSaScene } from './combatPlacement';
import { detruireLaPossession } from './possessionsFlow';
import { tenirLaZone, zoneDuSort } from './summonFlow';
import { jetDuPorteurSeul } from './effets/testEtendu';
import { caseDuCorps, creaturesPresentes } from './faitsDuLieu';
import { accesVers, type AccesVers } from './marcheDuGroupe';
import { facingToward } from '../geometry/dir8';
import { echelleDe } from '../geometry/grid';
import { nomDejaVu, presentsConnus } from './visionDuGroupe';
import { accueilDuGroupe } from './accueil';
import { pnjDeSceneHorsRencontre } from './monde/sceneNpc';
import { objetsVisables } from '../engine/items/usure';
import { fichesDuGroupe } from '../engine/optionsDuChoix';
import { caracDuCombattant, lectureDuProfil, valeurSansTirage, type Referent } from '../engine/formule';
import { peutTenter, refusNePeutTenter } from '../engine/skills';
import { runCombatFlow } from './combat/triggeredTest';
import type { ContexteDOps } from '../engine/ops/contexte';
import { emitCombatEvent } from './combatEvents';
import { journaliser } from './combatLog';
import { alliesDuHeros } from './compagnies';
import type { Jeu } from './etat';
import { animauxDuHeros } from './dressage';
import type { Get, Set } from './flowTypes';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { actorIn, ecrireLePorteur, porteurParId, possessionEnJeu } from './monde/combatants';
import { laBeteHorsRencontre, spawnEnemy } from './monde/spawn';
import { depenserDesActivites } from './opsDIntermede';
import type { CascadeStep } from './pendings/cascade';
import type { TestEtendu } from './pendings/testEtendu';
import type { Cloture, Suite } from './pendings/cloture';
import type { FamilierDuRituel, RituelEnCours } from './pendings/incantation';
import { roundsDeFocalisationAttendus } from './progresEtendu';
import { choiceStep, idDansLaSequence, openSequence, sourceDeLaGraine, type ChoiceSpec } from './rollSeam';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { objetASpecialiser } from './verdictsDInterlude/specialisations';
import { refusDeLActivite } from './verdictsDInterlude/apprentissage';

type EtatDuRituel = Jeu & Partial<CatalogueDeLaPartie>;

/** Le Rituel se lit-il sur un écrit, au lieu de s'accomplir ? VDM 74 l.9-17 */
const seLit = ({ support }: Pick<RituelEnCours, 'support'>): boolean => support !== undefined && !support.inscription;

/** L'écrit `uid` de `lanceur` qui porte le Rituel `sort`, lu ou à achever. VDM 74 l.52-56 */
const ecritDuRituel = (lanceur: Combatant, sort: Pick<SpellData, 'id'>, uid: string | undefined): ItemInstance | undefined =>
  (uid === undefined ? undefined : lanceur.items?.find((i) => i.uid === uid && i.spec === sort.id && !i.destroyed));

/** La zone de Sort où paraît ce qu'appelle le Rituel `sort` (`summon.dansLaZone`). VDM 12 l.266 */
const zoneDuRituel = (sort: SpellData): string | undefined => spellOps(sort.effects, 'caster').flatMap((o) => (o.op === 'summon' && o.dansLaZone ? [o.dansLaZone.id] : []))[0];

/** Ce qui manque à la zone du Rituel `sort` de `lanceur` : posée par lui dans la scène ou, pour une Activité, un Sort qu'il
 *  connaît. VDM 12 l.266, VDM 13 l.5-13 ; valeur maison, #6925 */
function refusDeLaZone(s: EtatDuRituel, lanceur: Combatant, sort: SpellData, activite?: string): RaisonDuRefus | null {
  const zone = zoneDuRituel(sort);
  const prete = zone === undefined || (activite === undefined ? !!zoneDuSort(s, lanceur, zone) : sortsConnus(lanceur, catalogueDu(s)).includes(zone));
  return prete ? null : { motif: 'rituelSansZone', sort: { id: sort.id }, zone: { id: zone! }, qui: nomDe(lanceur) };
}

/** Les bêtes que `lanceur` peut mettre à mort pour le Rituel `sort`, chacune avec ses Blessures. VDM 12 l.27, l.264 ; valeur maison, #6925 */
const viesDuRituel = (s: EtatDuRituel, lanceur: Combatant, sort: SpellData): { id: string; label: PlayerText; blessures: number }[] =>
  (sort.ritual?.carnage ? animauxDuHeros(s, lanceur) : []).map((p) => {
    const bete = laBeteHorsRencontre(p, catalogueDu(s));
    return { id: p.uid, label: dataLabel(possessionLabel(p, catalogueDu(s))), blessures: bete.wounds.current };
  });
const blessuresDe = (vies: readonly { blessures: number }[]): number => vies.reduce((n, v) => n + v.blessures, 0);

/** Les composants du Rituel `sort`, ou ceux de sa sorte, en prix que paie son lanceur `lanceur` ; les pièces d'une créature sont celles de
 *  l'espèce `espece`. VDM 12 l.27, l.76, l.90, l.352 */
function composantsDuRituel(s: EtatDuRituel, lanceur: Combatant, sort: SpellData, { creature: espece, sorte }: Pick<RituelEnCours, 'creature' | 'sorte'> = {}): PrixResolu {
  const prix = resoudreLePrix(s, { montant: { brass: 0 }, objets: rituelAuxChoix(sort, { sorte }).ritual?.composants ?? [], payeur: 'heros' }, lanceur.id);
  const deLEspece = (o: ObjetsDuPrix): boolean => espece !== undefined && o.spec === undefined && entreeDe('trappings', o.objet, catalogueDu(s))?.specsSource === 'creatures';
  return { ...prix, objets: prix.objets.map((o) => (deLEspece(o) ? { ...o, spec: espece } : o)) };
}

/** Le NI que la créature de référent `ref` donne au Rituel `sort` : sa Force tient lieu de toute Caractéristique qu'elle n'a pas.
 *  VDM 12 l.207, l.260, l.350 ; LDB 85 l.142 */
function niDeLaCreature(sort: SpellData, ref: Referent, cat: Catalogue): number | undefined {
  const formule = sort.ritual?.cnFrom;
  const porte = (k: CharKey): CharKey => (ref.carac(k) ? k : 'force');
  return formule === undefined ? undefined : valeurSansTirage(formule, { ...ref, carac: (k) => ref.carac(porte(k)), bonusDe: (k) => ref.bonusDe(porte(k)) }, cat);
}

/** Une créature qu'un Rituel peut prendre : sa clé, son nom, son `espece` (`creatures.json`) et le NI qu'elle lui donne. */
interface CreatureOfferte { id: string; label: string; espece?: string; cn?: number }

/** Les créatures du Groupe du Rituel `sort` que `lanceur` a devant lui, et, au-delà d'un accès, celles qu'il ne voit pas. VDM 12 l.211 */
const presentesDuRituel = (s: EtatDuRituel, lanceur: Combatant, { ritual }: SpellData): Combatant[] =>
  (ritual?.creature?.presentes ? creaturesPresentes(s, ritual.creature, lanceur, ritual.portail === true) : []);

/** Le nom que le groupe donne à la créature présente `c` : le sien quand il la voit ou l'a vue. VDM 12 l.211 ; valeur maison, #6925 */
const nomDeLaPresente = (s: EtatDuRituel, c: Combatant): string =>
  (presentsConnus(s).some((p) => p.id === c.id) ? nomDe(c) : nomDejaVu(s, c.id) ?? t('opt.rituel.creature.inconnue'));

/** Les accès que le Rituel `sort` peut prendre (`ritual.portail`) : ceux qui séparent `lanceur` d'une de ses créatures. VDM 12 l.211 */
const portailsDuRituel = (s: EtatDuRituel, lanceur: Combatant, sort: SpellData): AccesVers[] =>
  (sort.ritual?.portail ? accesVers(s, presentesDuRituel(s, lanceur, sort).flatMap((c) => { const pos = caseDuCorps(s, c); return pos ? [{ id: c.id, pos }] : []; })) : []);

/** Les créatures parmi lesquelles `lanceur` choisit celle du Rituel `sort` (`ritual.creature`) : des fiches du bestiaire, ou celles
 *  qu'il a devant lui, au-delà de l'accès `choisi`, ou d'un seul à défaut, quand le Rituel en prend un. VDM 12 l.211, l.260, l.354 */
function creaturesDuRituel(s: EtatDuRituel, lanceur: Combatant, sort: SpellData, choisi?: RituelEnCours['portail']): CreatureOfferte[] {
  const portail = choisi && portailsDuRituel(s, lanceur, sort).find((p) => p.id === choisi.id);
  const cat = catalogueDu(s), source = sort.ritual?.creature;
  if (!source) return [];
  if (source.presentes) return presentesDuRituel(s, lanceur, sort).filter((c) => !sort.ritual?.portail || (portail ? [portail] : portailsDuRituel(s, lanceur, sort)).some((p) => p.audela.includes(c.id))).map((c) => ({ id: c.id, label: nomDeLaPresente(s, c), espece: c.creatureId, cn: niDeLaCreature(sort, caracDuCombattant(c, cat), cat) }));
  return fichesDuGroupe(source.groupe.id, cat).map(({ id, label, char }) =>
    ({ id, label, espece: id, cn: niDeLaCreature(sort, { ...lectureDuProfil((k) => char[k] ?? 0), blessuresMax: () => char.B ?? 0 }, cat) }));
}

/** Les créatures qu'offre le Rituel `rituel` (`creaturesDuRituel`) ; d'un écrit qui n'en nomme pas, celles que son NI soumet. VDM 74 l.52-56 ; valeur maison, #890 */
const creaturesOffertes = (s: EtatDuRituel, lanceur: Combatant, sort: SpellData, rituel: RituelEnCours): CreatureOfferte[] =>
  creaturesDuRituel(s, lanceur, sort, rituel.portail).filter((c) => !seLit(rituel) || c.cn === undefined || c.cn <= (rituel.cn ?? Infinity));

/** Le Rituel `rituel` sur la créature `c` : une présente en est la cible, une fiche l'argument de ses effets. VDM 12 l.211, l.260 */
const surLaCreature = (rituel: RituelEnCours, sort: SpellData, { id, espece, cn }: CreatureOfferte): RituelEnCours =>
  ({ ...rituel, ...(sort.ritual?.creature?.presentes ? { cibleId: id } : {}), creature: espece ?? id, ...(cn === undefined ? {} : { cn }) });

/** Le corps que vise le Rituel `rituel` : un porteur en jeu, ou la créature présente qu'il a choisie, hébergée tant qu'il en joue un
 *  temps. VDM 12 l.211, l.354 */
function corpsDuRituel(get: Get, set: Set, rituel: RituelEnCours): Combatant | undefined {
  const present = porteurParId(get(), rituel.cibleId) ?? (rituel.portail ? pnjDeSceneHorsRencontre(get(), rituel.cibleId, accueilDuGroupe(get())) : presentsConnus(get()).find((c) => c.id === rituel.cibleId));
  if (!present || rituel.creature === undefined || rituel.cibleId === rituel.lanceurId || get().battle?.combatants.includes(present)) return present;
  return present.dead ? undefined : hebergerLePnjGarde(get, set, get().scene?.id, present);
}

const idDeLOffensee = ({ lanceurId }: RituelEnCours): string => `offensee-${lanceurId}`;

/** La créature que le Rituel manqué `rituel` a nommée au bestiaire, qui en subit les conséquences sans paraître : hébergée le temps
 *  qu'elles se jouent. VDM 12 l.270 */
function creatureOffensee(get: Get, set: Set, rituel: RituelEnCours, sort: SpellData): Combatant | undefined {
  if (rituel.creature === undefined || sort.ritual?.creature?.presentes) return undefined;
  return hebergerLePnjGarde(get, set, get().scene?.id ?? '', spawnEnemy({ ref: rituel.creature }, idDeLOffensee(rituel), undefined, sourceDeLaGraine, undefined, get().catalogue));
}

/** Les objets de `lanceur` que le Rituel `sort` peut viser (`cibleObjet`). VDM 12 l.366-374 */
const objetsDuRituel = (lanceur: Combatant, sort: SpellData, cat: Catalogue) => (sort.cibleObjet ? objetsVisables(lanceur, sort.cibleObjet, cat) : []);

/** L'objet que vise le Rituel `rituel` est-il encore à `lanceur` ? */
const objetPerdu = (lanceur: Combatant, sort: SpellData, { objet }: RituelEnCours, cat: Catalogue): boolean =>
  objet !== undefined && !objetsDuRituel(lanceur, sort, cat).some((o) => o.uid === objet);

/** Le Trait dont le Rituel `sort` lie la bête qu'il vise (op `lierLaBete`). ADE3 70 l.21 */
const traitDuLien = (sort: SpellData): string | undefined =>
  spellOps(sort.effects, 'target').flatMap((o) => (o.op === 'lierLaBete' ? [o.trait.id] : []))[0];

/** Les bêtes de `lanceur` du Groupe que vise le Rituel `sort`, là où il se tient, chacune avec ce qui la lui refuse.
 *  ADE3 70 l.7, l.15 */
export function betesDuRituel(s: EtatDuRituel, lanceur: Combatant, sort: SpellData): { bete: Possession & { nature: 'bete' }; refus?: RaisonDuRefus }[] {
  const cat = catalogueDu(s);
  const appris = sort.ritual?.beteEnHarmonie?.id;
  const harmonie = appris && entreeDe('traits', appris, cat)?.harmonie;
  if (!harmonie) return [];
  const lien = traitDuLien(sort);
  return animauxDuHeros(s, lanceur).filter((bete) => groupMatch(harmonie.groupe.id, laBeteHorsRencontre(bete, cat).groups ?? [], cat)).map((bete) => {
    const animal = dataLabel(possessionLabel(bete, cat));
    const portes = new Set(profilDeLaBete(bete, cat).traits.map((x) => x.id));
    if (lien && portes.has(lien)) return { bete, refus: { motif: 'rituelBeteDejaLiee', animal, trait: { id: lien } } };
    const manque = [harmonie.prerequis.id, appris].find((id) => !portes.has(id));
    if (manque) return { bete, refus: { motif: 'rituelBeteSansTrait', animal, trait: { id: manque } } };
    const enHarmonie = bete.harmonie?.avec === lanceur.id && bete.harmonie.jours >= dureeEnJours(harmonie.duration, cat);
    return enHarmonie ? { bete } : { bete, refus: { motif: 'rituelBeteSansHarmonie', animal, qui: nomDe(lanceur) } };
  });
}

/** La cible du Rituel `sort` de `lanceur` : le héros `visee`, ou `lanceur` ; quand il vise une bête, la bête `visee`, ou la
 *  seule que rien ne refuse. ADE3 70 l.15 */
export function cibleDuRituel(s: EtatDuRituel, lanceur: Combatant, sort: SpellData, visee?: string): { cible: Combatant } | { refus: RaisonDuRefus } {
  const cibleId = visee === lanceur.id ? undefined : visee;
  if (!sort.ritual?.beteEnHarmonie) {
    const cible = cibleId === undefined ? lanceur : (s.battle?.combatants ?? s.party).find((c) => c.id === cibleId);
    return cible ? { cible } : { refus: { motif: 'cibleAbsente', id: cibleId! } };
  }
  const betes = betesDuRituel(s, lanceur, sort);
  if (!betes.length) return { refus: { motif: 'rituelSansBete', sort: { id: sort.id }, qui: nomDe(lanceur) } };
  const libres = betes.filter((b) => !b.refus);
  const choisie = cibleId !== undefined ? betes.find((b) => b.bete.uid === cibleId) : libres.length > 1 ? undefined : libres[0] ?? betes[0];
  if (!choisie) return { refus: cibleId === undefined ? { motif: 'choixAFaire', choix: 'animal' } : { motif: 'cibleAbsente', id: cibleId } };
  return choisie.refus ? { refus: choisie.refus } : { cible: laBeteHorsRencontre(choisie.bete, catalogueDu(s)) };
}

/** Le tarif du familier que crée le Rituel `sort` quand `lanceur` en a déjà un, créé (`DomainData.formesDeFamilier`) et en vie ;
 *  `undefined` pour son premier. VDM 12 l.153 */
function tarifSupplementaire(s: EtatDuRituel, lanceur: Pick<Combatant, 'id'>, sort: SpellData) {
  const cat = catalogueDu(s);
  const cree = (p: Possession) => collectionDuCatalogue('domains', cat).some((d) => d.formesDeFamilier?.some((f) => f.creature.id === idDuCatalogue(p)));
  return s.possessions.some((p) => p.nature === 'bete' && !p.destroyed && p.ownerId === lanceur.id && cree(p)) ? sort.ritual?.familier?.supplementaire : undefined;
}

type ChoixDuNi = Pick<RituelEnCours, 'familier' | 'grimoire' | 'sorte' | 'traits' | 'support'>;

/** Les modificateurs du NI que donnent les choix d'un Rituel : le tarif du familier, les Traits, l'idée, puis la sorte. Le grimoire, que le NI
 *  imprimé porte déjà, multiplie aussi leurs ajouts. VDM 12 l.11, l.90, l.112-133, l.141, l.153-173 */
function niModsDesChoix(s: EtatDuRituel, lanceur: Pick<Combatant, 'id'>, sort: SpellData, rituel: ChoixDuNi): CastingNumberMod[] {
  const { familier, grimoire, traits = [] } = rituel;
  const supplement = tarifSupplementaire(s, lanceur, sort);
  const lecture = grimoire ? effectiveCastingNumber(1, { kind: 'rituel' }, politiqueDIncantation('niDuGrimoire', catalogueDu(s))) : 1;
  const mods = [
    ...(supplement ? [supplement.ni] : []),
    ...(sort.ritual?.traits ?? []).filter((x) => traits.some((y) => cleDuTrait(x.trait) === cleDuTrait(y))).map((x) => x.ni),
    ...(familier?.receptacle === null && sort.ritual?.familier ? [sort.ritual.familier.idee] : []),
    ...[sorteDuRituel(sort, rituel)?.ni ?? []].flat(),
  ];
  return mods.map((m) => (m.delta === undefined ? m : { ...m, delta: m.delta * lecture }));
}

/** Les modificateurs du NI du Rituel `sort` de `lanceur` : ceux de ses `choix` (`niModsDesChoix`) ; entre deux aventures,
 *  celui de l'Activité ; ceux que donne le lieu (`ritual.niMods`) ; puis, par bête vivante qui lui est liée, où qu'elle soit, celui que le Rituel déclare
 *  (`niParBeteLiee`) ; enfin celui de l'écrit où il s'inscrit (`ecriture.rituel`). VDM 12 l.141-181, l.370, VDM 13 l.13 ; ADE3 70 l.21 ; VDM 74 l.56 */
export function niModsDuRituel(s: EtatDuRituel, lanceur: Combatant, sort: SpellData, entreDeuxAventures = false, choix: ChoixDuNi = {}): CastingNumberMod[] {
  const parBete = sort.ritual?.niParBeteLiee;
  const lien = traitDuLien(sort);
  const liees = parBete && lien ? s.possessions.filter((p) =>
    p.nature === 'bete' && !p.destroyed && p.ownerId === lanceur.id && profilDeLaBete(p, catalogueDu(s)).traits.some((x) => x.id === lien)) : [];
  const duLieu = (sort.ritual?.niMods ?? []).filter((x) => conditionTenue({ ...s, catalogue: catalogueDu(s) }, lanceur, x.when)).map((x) => x.modificateur);
  const ecrit = choix.support?.inscription && ecritDuRituel(lanceur, sort, choix.support.uid);
  const aLEcriture = (ecrit && entreeDe('trappings', ecrit.trappingId, catalogueDu(s))?.ecriture?.rituel?.ni) ?? [];
  return structuredClone([...niModsDesChoix(s, lanceur, sort, choix), ...(entreDeuxAventures ? ACTIVITE_NI_MODS : []), ...duLieu, ...liees.map(() => parBete!), ...[aLEcriture].flat()]);
}

/** Le site `id` de l'Activité du Rituel `rituel` (`ActivityDef.sites`). VDM 13 l.11 */
const siteDuRituel = (rituel: Pick<RituelEnCours, 'activite' | 'site'>, cat: Catalogue) =>
  entreeDe('activities', rituel.activite, cat)?.sites?.find((x) => x.id === rituel.site);

/** L'état `s`, le lanceur du Rituel `rituel` à son site quand une Activité l'accomplit. VDM 13 l.11 */
function auSite(s: EtatDuRituel, { lanceurId, activite, site }: Pick<RituelEnCours, 'lanceurId' | 'activite' | 'site'>): EtatDuRituel {
  const st = s.interlude?.perHero[lanceurId];
  if (activite === undefined || !s.interlude || !st) return s;
  return { ...s, interlude: { ...s.interlude, perHero: { ...s.interlude.perHero, [lanceurId]: { ...st, site: site === undefined ? undefined : { activite, id: site } } } } };
}

/** L'état `s` où se juge le lancement du Rituel `rituel` : hors d'une Activité, aucun interlude ne l'aide ni ne lui prête de lieu.
 *  VDM 12 l.179, VDM 13 l.5-13 */
const pourLeLancement = (s: EtatDuRituel, rituel: Pick<RituelEnCours, 'lanceurId' | 'activite' | 'site'>): JeuAvecCatalogue =>
  ({ ...(rituel.activite === undefined ? { ...s, scene: sceneDuLieu(s), interlude: null } : auSite(s, rituel)), catalogue: catalogueDu(s) });

/** Écrit à l'interlude le site où le lanceur accomplit le Rituel `rituel`, ou l'en retire (`fini`). VDM 13 l.11 */
const tenirLeSite = (set: Set, rituel: RituelEnCours, fini?: true): void => set((s) => (rituel.site === undefined ? {} : { interlude: auSite(s, fini ? { ...rituel, site: undefined } : rituel).interlude }));

/** Les sites utiles au Rituel `rituel` de `lanceur`, le NI le plus bas d'abord : ceux qui remplissent sa Condition ; quand elle tient
 *  partout, ceux qui changent son NI. VDM 12 l.181, VDM 13 l.11 */
function sitesUtiles(s: EtatDuRituel, lanceur: Combatant, cible: Combatant, sort: SpellData, rituel: RituelEnCours) {
  const { conditionDeLancement: condition } = sort;
  const cat = catalogueDu(s);
  const tient = (site?: string): boolean => !condition || conditionTenue({ ...auSite(s, { ...rituel, site }), catalogue: cat }, lanceur, condition, cible);
  const ni = (site?: string): number => niDesChoix(s, lanceur, sort, { ...rituel, site });
  const partout = tient();
  return (entreeDe('activities', rituel.activite, cat)?.sites ?? [])
    .filter(({ id }) => tient(id) && (!partout || ni(id) !== ni()))
    .map((site) => ({ site, ni: ni(site.id) })).sort((a, b) => a.ni - b.ni);
}

/** Refus de lire le Rituel `sort` sur l'écrit `ecrit` de `lanceur`, à la cible `visee` ; `null` s'il se lit : ses Composants ont
 *  servi à l'écrire, la condition de son lancement vaut aussi à sa lecture. VDM 74 l.9-17, l.52-56 ; valeur maison, #890 */
function refusDeLireLeRituel(s: EtatDuRituel, lanceur: Combatant, sort: SpellData, ecrit: ItemInstance, visee: Combatant): RaisonDuRefus | null {
  const rituel = rituelNeuf(lanceur, visee, sort, undefined, catalogueDu(s), ecrit);
  if (sort.ritual?.creature && rituel.creature === undefined && !creaturesOffertes(s, lanceur, sort, rituel).length) return { motif: 'rituelSansCreature', sort: { id: sort.id }, qui: nomDe(lanceur) };
  return refusDuLancer(pourLeLancement(s, rituel), lanceur, visee, rituelAuxChoix(sort, rituel), ecrit.uid) ?? refusDeLaZone(s, lanceur, sort);
}

/** Refus d'accomplir le Rituel `sort` de `lanceur` sur la cible `cibleId` (`cibleDuRituel`), `null` s'il s'ouvre : verdict UNIQUE des verbes de magie hors
 *  combat et de l'Activité `activite`, jugée au premier site utile (`sitesUtiles`), lu avant toute dépense ; sur l'écrit `supportUid`, de l'y lire (`refusDeLireLeRituel`),
 *  ou de l'y inscrire. VDM 12 l.3-35, VDM 13 l.11-13 ; VDM 74 l.9-17, l.52-56 ; combat : `4e/magie#rituels-liste-vdm` */
export function refusDuRituel(s: EtatDuRituel, lanceur: Combatant, sort: SpellData, cibleId?: string, activite?: string, supportUid?: string): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  const nomme = { sort: { id: sort.id } };
  const ecrit = ecritDuRituel(lanceur, sort, supportUid);
  const lu = ecrit && !ecrit.ebauche;
  if (s.battle && !lu) return { motif: 'rituelEnCombat', ...nomme };
  if (isOutOfAction(lanceur, cat)) return { motif: 'unableToAct' };
  if (supportUid !== undefined && !ecrit) return { motif: 'supportSansCeSort', qui: nomDe(lanceur), ...nomme };
  if (sort.cn == null && sort.ritual?.cnFrom === undefined) return { motif: 'rituelNoFormula', ...nomme };
  if (!lu && !canCastFromGrimoire(lanceur, sort, cat) && !sortsConnus(lanceur, cat).includes(sort.id)) return { motif: 'rituelNonAppris', ...nomme };
  if (!rituelJouable(sort)) return { motif: 'rituelNonJouable', ...nomme };
  const mains = lu ? null : refusDeLireAuGrimoire(lanceur, sort, false, () => magieDuLieu(s, lanceur), cat); // VDM 12 l.11
  if (mains) return mains;
  if ((sort.ritual?.familier || sort.ritual?.beteEnHarmonie) && possessionEnJeu(s, lanceur.id)) return { motif: 'rituelDUnFamilier', ...nomme, qui: nomDe(lanceur) };
  const visee = cibleDuRituel(s, lanceur, sort, cibleId);
  if ('refus' in visee) return visee.refus;
  if (lu) return refusDeLireLeRituel(s, lanceur, sort, ecrit, visee.cible);
  if (sort.ritual?.familier && !domainesDuRituel(lanceur, sort, cat).length) return { motif: 'rituelSansFamilier', ...nomme, qui: nomDe(lanceur) };
  if (!eligibleTalent(lanceur, sort, cat) && !talentSuspenduDuSort(lanceur, sort, cat) && !sortsOuverts(lanceur, cat).some((o) => o.spell === sort.id)) return { motif: 'rituelHorsDomaine', ...nomme, qui: nomDe(lanceur) };
  const creatures = creaturesDuRituel(s, lanceur, sort);
  if (sort.ritual?.creature && !creatures.length) return { motif: sort.ritual.portail && creaturesPresentes(s, sort.ritual.creature, lanceur).length ? 'rituelSansPortail' : 'rituelSansCreature', ...nomme, qui: nomDe(lanceur) };
  const rituel = { ...rituelNeuf(lanceur, visee.cible, sort, activite, cat, ecrit), ...(creatures[0]?.cn === undefined ? {} : { cn: creatures[0].cn }) };
  const site = sitesUtiles(s, lanceur, visee.cible, sort, rituel)[0]?.site.id;
  if (sort.ritual?.carnage && blessuresDe(viesDuRituel(s, lanceur, sort)) < Math.min(...(creatures.length ? creatures : [undefined]).map((c) => niDesChoix(s, lanceur, sort, { ...rituel, site, ...(c?.cn === undefined ? {} : { cn: c.cn }) })))) return { motif: 'rituelSansVies', ...nomme, qui: nomDe(lanceur) };
  const impossible = sort.ritual?.prealables?.find(({ test }) => !peutTenter(lanceur, { skill: test.skill }, cat));
  if (impossible) return refusNePeutTenter(lanceur, { skill: impossible.test.skill });
  const composants = (creatures.length ? creatures : [undefined]).flatMap((c) => (sort.ritual?.sortes ?? [undefined]).map((x) => refusDuPrix(s, composantsDuRituel(s, lanceur, sort, { creature: c?.espece, sorte: x?.id }))));
  return (ecrit ? refusDInventaire(s) : null)
    ?? refusDuLancer(pourLeLancement(s, { ...rituel, site }), lanceur, visee.cible, rituelAuxChoix(sort, rituel))
    ?? refusDeLaZone(s, lanceur, sort, activite)
    ?? (composants.includes(null) ? null : composants[0])
    ?? refusDeLaBranche(sort.ritual?.sacrifice, lanceur, alliesDuHeros(s, lanceur.id), cat, tarifSupplementaire(s, lanceur, sort)?.sacrifices);
}

type Domaine = NonNullable<RituelEnCours['domaine']>;
type Categorie = NonNullable<FamilierDuRituel['creature']>;

/** Les Domaines de `lanceur` que le Rituel `sort` admet, dans l'ordre de ses Talents : ceux qui créent un familier, un lanceur
 *  de Magie du Chaos sous `domaineDuChaos`, ou ceux auxquels se lie l'objet qu'il donne, que ses effets lisent (`domaineDeLObjet`) ; vide sinon.
 *  D'un écrit (`lu`), à qui n'en pratique aucun, tous ceux que le Rituel admet. VDM 12 l.23 ; VDM 73 l.11, VDM 77 l.7-16 ; VDM 82 l.23-30, VDM 83 l.25 ; valeur maison, #890 */
function domainesDuRituel(lanceur: Combatant, sort: SpellData, cat: Catalogue, lu = false): Domaine[] {
  const familier = sort.ritual?.familier;
  if (!familier && (!sort.effects || (objetASpecialiser(sort.effects, cat)?.specsSource !== 'arcaneDomains' && opsRetenues(sort.effects, (n) => n.kind === 'domaineDeLObjet').next().done))) return [];
  const admis = arcaneDomainsOf(sort, cat);
  const domaines = casterTalents(lanceur, cat).flatMap((x) => {
    if (x.kind === 'chaos') return familier ? [familier.domaineDuChaos.id] : [];
    return x.kind === 'arcane' && x.spec && (!admis || admis.includes(x.spec)) ? [x.spec as Domaine] : [];
  });
  const offerts = lu && !domaines.length ? admis ?? collectionDuCatalogue('domains', cat).map((d) => d.id) : domaines;
  return ([...new Set(offerts)] as Domaine[]).filter((d) => !familier || categoriesDuDomaine(d, cat).length);
}

/** Les fiches de familier que crée le Domaine `id`. VDM 82 l.23-30 */
const categoriesDuDomaine = (id: Domaine, cat: Catalogue): Categorie[] => entreeDe('domains', id, cat)?.formesDeFamilier?.map((f) => f.creature.id) ?? [];

type TraitDuRituel = NonNullable<RituelEnCours['traits']>[number];
/** La clé d'option d'un Trait au choix : son id, et son argument. */
const cleDuTrait = (x: TraitDuRituel): string => (x.arg === undefined ? x.id : `${x.id}-${x.arg}`);

/** Les Traits que le Rituel `sort` offre sous les choix de `rituel` : à l'invoqué, ceux que sa fiche admet. VDM 12 l.108-133, l.160-173 */
function traitsOfferts(sort: SpellData, rituel: RituelEnCours, cat: Catalogue) {
  const traits = sort.ritual?.traits ?? [];
  const [invoque] = spellOps(rituelAuxChoix(sort, rituel).effects, 'caster').flatMap((o) => (o.op === 'summon' ? entreeDe('creatures', o.creature.id, cat) ?? [] : []));
  return invoque ? traits.filter(({ trait }) => invoque.optionals.some((o) => !isOptionalNote(o) && cleDuTrait(trait) === cleDuTrait(o))) : traits;
}

/** La clé d'option du réceptacle qui n'est pas un objet. VDM 12 l.141 */
const IDEE = 'idee';

/** Les réceptacles que `lanceur` porte, un par sorte d'objet : son exemplaire non porté, et les moins chers d'abord ; sa
 *  Bourse n'en est pas un. VDM 12 l.141 */
function receptaclesDe(lanceur: Combatant, cat: Catalogue): { objet: ItemInstance; n: number }[] {
  const sortes = new Map<string, { objet: ItemInstance; n: number }>();
  const objets = objetsAuMonde(lanceur).filter((i) => !i.destroyed && i.money === undefined);
  const rang = (i: ItemInstance): number => (i.equipped ? 1 : 0);
  const prix = (i: ItemInstance): number => valeurDeLObjet(i, cat) / unitesDeLObjet(i);
  for (const objet of objets.sort((a, b) => rang(a) - rang(b) || prix(a) - prix(b))) {
    const sorte = itemLabel(objet, cat);
    sortes.set(sorte, { objet: sortes.get(sorte)?.objet ?? objet, n: (sortes.get(sorte)?.n ?? 0) + unitesDeLObjet(objet) });
  }
  return [...sortes.values()];
}

/** Le Rituel `sort` de `lanceur` sur `cible`, aucun choix fait, sinon ceux que porte l'écrit `ecrit` où il se lit. VDM 12 l.27-31, VDM 13 l.13 ; VDM 74 l.52-56 */
const rituelNeuf = (lanceur: Combatant, cible: Combatant, sort: SpellData, activite: string | undefined, cat: Catalogue, ecrit?: ItemInstance): RituelEnCours => ({
  lanceurId: lanceur.id, sort: sort.id, cibleId: cible.id, niMods: [],
  ...((!ecrit || ecrit.ebauche) && canCastFromGrimoire(lanceur, sort, cat) ? { grimoire: true } : {}),
  ...(activite !== undefined ? { activite } : {}),
  ...(sort.ritual?.familier ? { familier: {} } : {}),
  ...(ecrit ? { ...(ecrit.ebauche ? {} : structuredClone(ecrit.rituel)), support: { uid: ecrit.uid, ...(ecrit.ebauche ? { inscription: true as const } : {}) } } : {}),
});

/** Ouvre le Rituel `sort` de `lanceur`, que `refusDuRituel` a jugé, sur ses choix (`choisirAvantDePayer`). `activite` :
 *  l'Activité qui l'accomplit, dont il prend le NI (`niModsDuRituel`) ; `supportUid` : l'écrit où il se lit ou s'inscrit. VDM 12 l.27-31, VDM 13 l.13 ; VDM 74 l.9-17, l.52-56 */
export function ouvrirLeRituel(get: Get, set: Set, lanceur: Combatant, sort: SpellData, opts: { activite?: string; cibleId?: string; supportUid?: string } = {}): void {
  const visee = cibleDuRituel(get(), lanceur, sort, opts.cibleId);
  if ('refus' in visee) throw new Error(`Rituel « ${sort.id} » ouvert sans cible : ${visee.refus.motif}`);
  choisirAvantDePayer(get, set, lanceur, sort, rituelNeuf(lanceur, visee.cible, sort, opts.activite, get().catalogue, ecritDuRituel(lanceur, sort, opts.supportUid)));
}

/** Le NI du Rituel `sort` de `lanceur` sous les choix déjà faits de `rituel`. VDM 12 l.141-181, VDM 13 l.13 */
function niDesChoix(etat: EtatDuRituel, lanceur: Combatant, sort: SpellData, rituel: RituelEnCours): number {
  const s = auSite(etat, rituel);
  return garanti(niSansFocalisation(sortLu(lanceur, sort, rituel, catalogueDu(s)), lanceur, magieDuLieu(s, lanceur), catalogueDu(s), niModsDuRituel(s, lanceur, sort, rituel.activite !== undefined, rituel)), sort.id, 'NI du Rituel');
}

/** Le nom de l'accès `p`, à son cap depuis le groupe. */
const nomDuPortail = (s: Jeu, p: AccesVers): PlayerText => (p.seuil.centre.x === s.partyPos.x && p.seuil.centre.y === s.partyPos.y
  ? t('opt.rituel.portail.ici') : t(`opt.rituel.portail.${p.kind}`, { direction: t(`incantation.direction.${facingToward(s.partyPos, p.seuil.centre, echelleDe(s.scene))}`) }));

/** Pose le prochain choix du Rituel `rituel` : sa sorte, son accès, sa créature, l'objet qu'il vise, le site de son Activité, la catégorie de son familier, son Domaine, les vies qu'il prend, la menace
 *  qu'il attire (`menaceDuRituel`), ses
 *  recherches, son réceptacle, puis ses Traits. Un choix à une seule issue se fait sans se poser ; sans choix, le Rituel commence. Y renoncer ne coûte rien.
 *  VDM 12 l.86-133, l.137-173, l.211, l.260, l.276, l.374, VDM 13 l.11 ; VDM 82 l.23-30, VDM 83 l.25 */
function choisirAvantDePayer(get: Get, set: Set, lanceur: Combatant, sort: SpellData, rituel: RituelEnCours): void {
  const { catalogue: cat } = get();
  const pris = structuredClone(rituel), lu = seLit(pris);
  const { familier } = pris;
  const ni = (choix?: Partial<RituelEnCours>): number => niDesChoix(get(), lanceur, sort, { ...pris, ...choix });
  const poser = (kind: 'sorteDuRituel' | 'portailDuRituel' | 'creatureDuRituel' | 'objetDuRituel' | 'rechercheDuRituel' | 'siteDuRituel' | 'categorieDuRituel' | 'domaineDuRituel' | 'receptacleDuRituel' | 'traitsDuRituel' | 'carnageDuRituel' | 'menaceDuRituel', options: ChoiceSpec['options']): void => ouvrirLeChoix(get, set, pris, {
    kind, label: kind === 'creatureDuRituel' || kind === 'portailDuRituel' ? t(`step.${kind}`, { sort: dataLabel(sort.label) }) : t(`step.${kind}`, { sort: dataLabel(sort.label), ni: ni() }), defaultChoice: (options.find((o) => !o.refus) ?? options[0]).key,
    options: [...options, { key: 'renoncer', label: t('opt.renoncer') }],
  });

  if (sort.ritual?.sortes && pris.sorte === undefined) return poser('sorteDuRituel', sort.ritual.sortes.map((x) => {
    const refus = lu ? null : refusDuPrix(get(), composantsDuRituel(get(), lanceur, sort, { sorte: x.id }));
    return { key: x.id, label: dataLabel(x.label), detail: t('opt.rituel.ni', { ni: ni({ sorte: x.id }) }), ...(refus ? { refus } : {}) };
  }));
  if (sort.ritual?.portail && pris.portail === undefined) {
    const portails = portailsDuRituel(get(), lanceur, sort);
    if (portails.length !== 1) return poser('portailDuRituel', portails.map((p) => ({ key: p.id, label: nomDuPortail(get(), p), detail: t('opt.rituel.portail.audela', { creatures: creaturesDuRituel(get(), lanceur, sort, p).map((c) => c.label).join(', ') }) })));
    pris.portail = { id: portails[0].id, seuil: portails[0].seuil };
  }
  if (sort.ritual?.creature && pris.creature === undefined) {
    const offertes = creaturesOffertes(get(), lanceur, sort, pris);
    if (offertes.length !== 1) return poser('creatureDuRituel', offertes.map((c) => {
      const refus = lu ? null : refusDuPrix(get(), composantsDuRituel(get(), lanceur, sort, { ...pris, creature: c.espece }));
      return { key: c.id, label: dataLabel(c.label), detail: t('opt.rituel.ni', { ni: niDesChoix(get(), lanceur, sort, surLaCreature(pris, sort, c)) }), ...(refus ? { refus } : {}) };
    }));
    Object.assign(pris, surLaCreature(pris, sort, offertes[0]));
  }
  if (sort.cibleObjet && pris.objet === undefined) {
    const objets = objetsDuRituel(lanceur, sort, cat);
    if (objets.length > 1) return poser('objetDuRituel', objets.map((o) => ({ key: o.uid, label: dataLabel(o.label) })));
    pris.objet = objets[0]?.uid;
  }
  if (pris.site === undefined && !lu) {
    const sites = sitesUtiles(get(), lanceur, porteurParId(get(), pris.cibleId) ?? lanceur, sort, pris);
    if (sites.length > 1) return poser('siteDuRituel', sites.map((x) => ({ key: x.site.id, label: dataLabel(x.site.label), detail: t('opt.rituel.ni', { ni: x.ni }) })));
    if (sites.length) pris.site = sites[0].site.id;
  }
  const domaines = domainesDuRituel(lanceur, rituelAuxChoix(sort, pris), cat, lu);
  if (familier && familier.creature === undefined) {
    const categories = [...new Set(domaines.flatMap((d) => categoriesDuDomaine(d, cat)))];
    if (categories.length > 1) return poser('categorieDuRituel', categories.map((id) => ({ key: id, label: dataLabel(refLabel('creatures', { id }, undefined, cat)) })));
    familier.creature = garanti(categories[0], sort.id, 'catégorie de familier');
  }
  if (pris.domaine === undefined) {
    const admis = familier ? domaines.filter((d) => categoriesDuDomaine(d, cat).some((id) => id === familier.creature)) : domaines;
    if (admis.length > 1) return poser('domaineDuRituel', admis.map((id) => ({ key: id, label: dataLabel(refLabel('domains', { id }, undefined, cat)) })));
    if (admis.length) pris.domaine = admis[0];
  }
  if (lu) return lireLeRituel(get, set, lanceur, sort, pris);
  if (sort.ritual?.carnage) {
    const vies = viesDuRituel(get(), lanceur, sort);
    const promises = vies.filter((v) => pris.victimes?.includes(v.id));
    const total = blessuresDe(promises);
    if (total < ni()) return poser('carnageDuRituel', vies.filter((v) => !promises.includes(v)).map((v) => ({
      key: v.id, label: v.label, detail: t('opt.rituel.vie', { pv: v.blessures, total, ni: ni() }),
      ...(blessuresDe(vies) < ni() ? { refus: { motif: 'rituelSansVies' as const, sort: { id: sort.id }, qui: nomDe(lanceur) } } : {}),
    })));
    pris.victimes = promises.map((v) => v.id);
  }
  // VDM 13 l.9 ; valeur maison, #6925
  if (pris.activite !== undefined && !pris.averti && spellOps(rituelAuxChoix(sort, pris).effects, 'caster').some((o) => o.op === 'summon' && o.camp === 'adverse'))
    return poser('menaceDuRituel', [{ key: 'commencer', label: t('opt.rituel.commencer') }]);
  const { recherches } = sort.ritual ?? {};
  if (recherches && pris.activite !== undefined) pris.recherches = recherches.drMax;
  if (recherches && (pris.recherches ?? 0) < recherches.drMax) return poser('rechercheDuRituel', [
    { key: 'commencer', label: t('opt.rituel.commencer'), detail: t('opt.rituel.dr', { dr: pris.recherches ?? 0 }) },
    { key: 'rechercher', label: t('opt.rituel.rechercher'), detail: t('opt.rituel.dr.max', { dr: recherches.drMax }), ...(peutTenter(lanceur, { skill: recherches.test.skill }, cat) ? {} : { refus: refusNePeutTenter(lanceur, { skill: recherches.test.skill }) }) },
  ]);
  if (familier && (familier.receptacle === undefined || (familier.receptacle !== null && !lanceur.items?.some((i) => i.uid === familier.receptacle && !i.destroyed)))) {
    familier.receptacle = undefined;
    const sac = receptaclesDe(lanceur, cat).filter(({ objet }) => objet.uid !== pris.support?.uid);
    if (sac.length) return poser('receptacleDuRituel', [
      ...sac.map(({ objet, n }) => {
        const sansLui = { ...lanceur, items: lanceur.items?.filter((i) => i.uid !== objet.uid || unitesDeLObjet(i) > 1) };
        return {
          key: objet.uid, label: dataLabel(itemLabel(objet, cat)),
          detail: objet.equipped ? t('opt.rituel.objet.porte', { ni: ni() }) : t('opt.rituel.objet', { ni: ni(), n }),
          ...(pris.grimoire && !canCastFromGrimoire(sansLui, sort, cat) ? { refus: { motif: 'grimoireRefuse' as const, qui: nomDe(lanceur), sort: { id: sort.id } } } : {}),
        };
      }),
      { key: IDEE, label: t('opt.rituel.idee'), detail: t('opt.rituel.ni', { ni: ni({ familier: { ...familier, receptacle: null } }) }) },
    ]);
    familier.receptacle = null;
  }

  const offerts = traitsOfferts(sort, pris, cat), choisis = pris.traits ?? [];
  if (!offerts.length) return commencerLeRituel(get, set, lanceur, sort, pris);
  const lisible = (x: TraitDuRituel): string => traitLisible(x, undefined, cat);
  poser('traitsDuRituel', [
    { key: 'commencer', label: t('opt.rituel.commencer'), detail: t('opt.rituel.traits', { ni: ni(), traits: choisis.map(lisible).join(', ') || t('opt.rituel.sansTrait') }) },
    ...offerts.map(({ trait }) => {
      const porte = choisis.some((x) => cleDuTrait(x) === cleDuTrait(trait));
      const refus = refusDuTrait(trait, familier?.creature, cat);
      return {
        key: cleDuTrait(trait), label: t(porte ? 'opt.rituel.retirer' : 'opt.rituel.ajouter', { trait: lisible(trait) }),
        detail: [t('opt.rituel.ni', { ni: ni({ traits: avecLeTrait(choisis, trait) }) }), ...(sansEffetEnJeu(trait.id, cat) ? [t('ecran.progression.sansEffet')] : [])].join(' · '),
        ...(refus ? { refus } : {}),
      };
    }),
  ]);
}

/** Ce qui refuse `trait` au familier `creature` : il lui ôte ce qui fait sa catégorie, la parole à qui apprend des Sorts
 *  (`sortsDuMaitre`), ses mains à qui choisit des armes (`armesDeNaissance`). VDM 12 l.149, l.168-170 ; valeur maison, #7465 */
function refusDuTrait(trait: TraitDuRituel, creature: FamilierDuRituel['creature'], cat: Catalogue): RaisonDuRefus | undefined {
  const espece = entreeDe('species', entreeDe('creatures', creature, cat)?.especeDeNaissance?.id, cat);
  const contraire = entreeDe('traits', trait.id, cat)?.passive?.some((o) =>
    (o.op === 'castPenalty' && o.blocked && !!espece?.sortsDuMaitre) || (o.op === 'maxWeaponHands' && o.hands === 0 && !!espece?.armesDeNaissance));
  return contraire ? { motif: 'traitContraireAuFamilier', trait: { id: trait.id }, creature: { id: garanti(creature, trait.id, 'catégorie de familier') } } : undefined;
}

/** Les Traits `pris` quand le joueur désigne `trait` : il s'ôte s'il y est, sinon il s'ajoute et chasse l'autre ligne du même
 *  Trait (les deux Tailles). VDM 12 l.160-173 */
const avecLeTrait = (pris: readonly TraitDuRituel[], trait: TraitDuRituel): TraitDuRituel[] =>
  (pris.some((x) => cleDuTrait(x) === cleDuTrait(trait)) ? pris.filter((x) => cleDuTrait(x) !== cleDuTrait(trait)) : [...pris.filter((x) => x.id !== trait.id), trait]);

/** La réserve de Focalisation de `lanceur`, héros ou bête, vidée. VDM 12 l.27-33 */
const viderLaFocalisation = (set: Set, lanceur: Combatant): void => set((s) => ecrireLePorteur(s, lanceur.id, (c) => ({ ...c, focus: undefined })));

/** Ce que l'écrit retient des choix de `rituel` : d'une créature présente, son seul NI. VDM 74 l.52-56 ; valeur maison, #890 */
const aRetenir = ({ sorte, domaine, traits, creature, cn, familier }: RituelEnCours, sort: SpellData): RituelEcrit => structuredClone({
  ...(sorte === undefined ? {} : { sorte }), ...(domaine === undefined ? {} : { domaine }), ...(traits?.length ? { traits } : {}), ...(cn === undefined ? {} : { cn }),
  ...(creature === undefined || sort.ritual?.creature?.presentes ? {} : { creature }), ...(familier?.creature === undefined ? {} : { familier: { creature: familier.creature } }),
});

/** Lance le Rituel `choisi` de son écrit, ses choix faits : sans paiement, ni boucle. VDM 74 l.9-17 */
function lireLeRituel(get: Get, set: Set, lanceur: Combatant, sort: SpellData, choisi: RituelEnCours): void {
  const rituel = { ...choisi, lancement: get().forgerUnId('lancement'), lieu: sceneDuLieu(get())?.id };
  const cible = corpsDuRituel(get, set, rituel);
  if (cible) castSpell(get, set, lanceur, cible, sort.id, null, rituel.support?.uid, rituel);
}

/** Paie le début du Rituel `rituel`, ses choix faits : son Activité, à son site, sa réserve de Focalisation vidée, ses composants, les vies
 *  promises, son réceptacle, puis chacun de ses sacrifices ; ses Tests préalables, ses heures de préparation, que l'Activité comprend, puis sa boucle suivent.
 *  VDM 12 l.27-31, l.147-153, l.183, VDM 13 l.13 */
function commencerLeRituel(get: Get, set: Set, lanceur: Combatant, sort: SpellData, choisi: RituelEnCours): void {
  const { catalogue: cat } = get();
  const { activite } = choisi;
  const rituel = { ...choisi, lancement: get().forgerUnId('lancement'), lieu: sceneDuLieu(get())?.id, niMods: niModsDuRituel(auSite(get(), choisi), lanceur, sort, activite !== undefined, choisi) };
  const { sacrifice } = sort.ritual ?? {};
  const n = tarifSupplementaire(get(), lanceur, sort)?.sacrifices ?? 1;
  const source = { entite: { kind: 'sort' as const, id: sort.id } };
  if (activite !== undefined) depenserDesActivites(get, set, lanceur.id, garanti(entreeDe('activities', activite, cat), activite, 'Activité du Rituel'));
  viderLaFocalisation(set, lanceur);
  payerLePrix(get, set, composantsDuRituel(get(), lanceur, sort, rituel), source);
  get().ecrireAuJournal((rituel.victimes ?? []).flatMap((uid) => detruireLaPossession(get, set, uid, source, { genre: 'effet', source: source.entite })));
  const receptacle = rituel.familier?.receptacle;
  if (receptacle) {
    const payeur = structuredClone(garanti(actorIn(get(), lanceur.id), lanceur.id, 'lanceur du Rituel'));
    const faits: EntreeDuJournal[] = [];
    retirerLesUnites(payeur, { [receptacle]: 1 }, faits, source, cat);
    set((s) => ecrireLePorteur(s, payeur.id, () => payeur));
    get().ecrireAuJournal(faits);
  }
  if (rituel.support) set((s) => ecrireLePorteur(s, lanceur.id, (c) => ({ ...c, items: c.items?.map((i) => (i.uid === rituel.support?.uid ? { ...i, rituel: aRetenir(rituel, sort) } : i)) })));
  jouerPuis(get, set, garanti(actorIn(get(), lanceur.id), lanceur.id, 'lanceur du Rituel'), sort,
    sacrifice && { kind: 'sequence', etapes: Array<Flow>(n).fill(sacrifice) }, [{ verbe: 'poursuivreLeRituel', rituel, etape: 'prealable' }]);
}

/** Joue le Flow `flow` d'un temps du Rituel `sort` de `lanceur` sur `cible`, puis `suite`, du bon côté de ce qu'il a ouvert (`cloturer`). */
function jouerPuis(get: Get, set: Set, lanceur: Combatant, sort: SpellData, flow: Flow | undefined, suite: Suite, cible: Combatant = lanceur, opsCtx?: ContexteDOps): void {
  const avant = comptePorteursDeSuite(get());
  if (flow) runCombatFlow({ get, set, target: cible, caster: lanceur, label: sort.label, ...(opsCtx ? { opsCtx } : {}) }, flow);
  journaliser(get, set, drainPendingLog(get, set).map((e) => e.entree), 'sort', { actorId: lanceur.id });
  cloturer(get, set, comptePorteursDeSuite(get()) > avant ? MAIN_RENDUE : undefined, suite);
}

/** Le Flow `flow` du Rituel `rituel`, les DR de ses recherches ajoutés à chacun de ses Tests. VDM 12 l.276 */
const avecLesRecherches = (flow: Flow, { recherches: dr }: RituelEnCours): Flow =>
  (dr ? reecrireFlow(flow, (n) => (n.kind === 'test' ? { ...n, test: { ...n.test, drAjoutes: [...(n.test.drAjoutes ?? []), { label: t('incantation.dr.recherches'), dr }] } } : n)) : flow);

/** Ouvre le choix `spec` du lanceur du Rituel `rituel`, dans la séquence du Rituel. */
function ouvrirLeChoix(get: Get, set: Set, rituel: RituelEnCours, spec: Pick<ChoiceSpec, 'kind' | 'label' | 'options' | 'defaultChoice'>): void {
  const step = choiceStep({ ...spec, id: idDansLaSequence(get, spec.kind, 'combat'), actorId: rituel.lanceurId, icon: 'mecanique/invocation', meta: { rituel, differeLaSuite: true } });
  if (step) openSequence(get, set, { title: t('step.rituel'), icon: 'mecanique/invocation', purpose: 'combat', steps: [step] });
}

/** Un tour de la boucle du Rituel `sort`, `lu` à son NI : focaliser, incanter, ou renoncer. Sans joueur, focaliser tant qu'il
 *  reste un NI à focaliser que son Test approche. VDM 10 l.129-141 */
function ouvrirLeTour(get: Get, set: Set, lanceur: Combatant, cible: Combatant, sort: SpellData, lu: SpellData, rituel: RituelEnCours): void {
  const cat = get().catalogue;
  const env = magieDuLieu(get(), lanceur);
  const focaliser = refusDeFocalisation(lanceur, lu, cat);
  const incanter: RaisonDuRefus | null = rituel.grimoire && !canCastFromGrimoire(lanceur, sort, cat)
    ? { motif: 'grimoireRefuse', qui: nomDe(lanceur), sort: { id: sort.id } } : refusDuLancer(pourLeLancement(get(), rituel), lanceur, cible, rituelAuxChoix(sort, rituel)) ?? refusDeLaZone(get(), lanceur, sort, rituel.activite);
  const [ni, dr] = [garanti(niSansFocalisation(lu, lanceur, env, cat, rituel.niMods), sort.id, 'NI du Rituel'), lanceur.focus?.dr ?? 0];
  const avance = !focaliser && dr < ni && roundsDeFocalisationAttendus(lanceur, lu, { env, niMods: rituel.niMods }, cat) !== null;
  const site = siteDuRituel(rituel, cat);
  ouvrirLeChoix(get, set, rituel, {
    kind: 'tourDuRituel',
    label: site ? t('step.tourDuRituel.auSite', { sort: dataLabel(sort.label), site: dataLabel(site.label), ni, dr }) : t('step.tourDuRituel', { sort: dataLabel(sort.label), ni, dr }),
    options: [
      { key: 'focaliser', label: t('opt.rituel.focaliser'), ...(focaliser ? { refus: focaliser } : {}) },
      { key: 'incanter', label: t('opt.rituel.incanter'), ...(incanter ? { refus: incanter } : {}) },
      { key: 'renoncer', label: t('opt.renoncer') },
    ],
    defaultChoice: avance ? 'focaliser' : incanter ? 'renoncer' : 'incanter',
  });
}

/** Le lanceur a-t-il quitté la scène où il a commencé le Rituel `rituel` ? Valeur maison, #6925 */
const lieuQuitte = (s: Jeu, rituel: RituelEnCours): boolean => sceneDuLieu(s)?.id !== rituel.lieu;

/** Le Rituel `rituel` n'a pas lieu : un Test préalable manqué, ou ce qu'il exige perdu avant son premier tour. VDM 12 l.234 */
function renoncerAvantLeDebut(get: Get, set: Set, lanceur: Combatant, rituel: RituelEnCours): void {
  journaliser(get, set, [entreeDeRefus({ motif: 'rituelPrealableManque', sort: { id: rituel.sort }, qui: nomDe(lanceur) })], 'sort', { actorId: lanceur.id });
}

type PrealableDuRituel = NonNullable<NonNullable<SpellData['ritual']>['prealables']>[number];

/** Ouvre au seul `lanceur` un Test d'avant le Rituel `sort`, étendu sous `drCible`, simple sans lui, que conclut l'issue `kind`. VDM 12 l.211, l.234, l.276 */
function ouvrirUnTest(get: Get, lanceur: Combatant, sort: SpellData, { test, drCible, tentativesMax }: PrealableDuRituel & Pick<TestEtendu, 'tentativesMax'>, kind: (typeof ISSUES_DE_TEST_ETENDU)[number], rituel: RituelEnCours): void {
  const { catalogue: cat, ouvrirLeTestEtendu } = get();
  ouvrirLeTestEtendu({
    jet: jetDuPorteurSeul(lanceur, test, cat), label: dataLabel(sort.label), drCible: drCible ?? 0, tentativesMax: drCible === undefined ? 1 : tentativesMax,
    outcome: { kind, meta: { rituel }, ...(kind === 'prealableDuRituel' ? { aLArret: true } : {}) },
  });
}

/** L'écrit où `lanceur` inscrit le Rituel `rituel` n'est-il plus à achever ? Lancé, il est détruit ou porte le Rituel. VDM 74 l.56 */
const ecritAbsent = (lanceur: Combatant, sort: SpellData, { support }: RituelEnCours): boolean => !!support?.inscription && !ecritDuRituel(lanceur, sort, support.uid);

/** Détruit l'écrit où `lanceur` n'a pas su inscrire le Rituel `rituel`. VDM 74 l.56 */
function detruireLEcrit(get: Get, set: Set, lanceur: Combatant, sort: SpellData, { support }: RituelEnCours): void {
  if (!support?.inscription || !ecritDuRituel(lanceur, sort, support.uid)) return;
  const auteur = structuredClone(garanti(actorIn(get(), lanceur.id), lanceur.id, 'lanceur du Rituel'));
  const faits: EntreeDuJournal[] = [];
  conclureLInscription(auteur, { uid: support.uid, sort: { id: sort.id } }, false, faits, get().catalogue);
  set((s) => ecrireLePorteur(s, auteur.id, () => auteur));
  get().ecrireAuJournal(faits);
}

/** Le Rituel reprend à l'étape `c.etape` ; son lanceur hors d'état (`isOutOfAction` : valeur maison, #6925), son lieu quitté
 *  (`lieuQuitte`) ou sa cible perdue le fait échouer, une Focalisation refusée rouvre son tour. L'échec vide sa Focalisation et joue ses
 *  conséquences. VDM 10 l.129-141, VDM 12 l.33 */
function poursuivreLeRituel(get: Get, set: Set, c: Extract<Cloture, { verbe: 'poursuivreLeRituel' }>): void {
  const { rituel } = c;
  const { catalogue: cat } = get();
  const auteur = actorIn(get(), rituel.lanceurId), lance = entreeDe('spells', rituel.sort, cat);
  // VDM 74 l.56
  if (c.etape === 'fin' && auteur && lance && ecritAbsent(auteur, lance, rituel)) return poursuivreLeRituel(get, set, { ...c, etape: 'echec' });
  if (c.etape === 'fin' || (c.etape === 'echec' && seLit(rituel))) {
    const id = idDeLOffensee(rituel);
    if (get().pnjsHeberges.some((h) => h.fiche.id === id)) set((s) => ({ pnjsHeberges: s.pnjsHeberges.filter((h) => h.fiche.id !== id) }));
    if (get().fichesDesPnj.some((g) => g.fiche.id === id)) retirerDeSaScene(get, set, get().scene?.id ?? '', [id]);
    return tenirLeSite(set, rituel, true);
  }
  const lanceur = auteur, sort = garanti(lance, rituel.sort, 'Rituel');
  if (!lanceur) return tenirLeSite(set, rituel, true);
  if (c.etape === 'choix') return choisirAvantDePayer(get, set, lanceur, sort, rituel);
  const cible = corpsDuRituel(get, set, rituel);
  const perdu = !cible || isOutOfAction(lanceur, cat) || lieuQuitte(get(), rituel) || objetPerdu(lanceur, sort, rituel, cat) || ecritAbsent(lanceur, sort, rituel);
  if (c.etape === 'prealable') {
    if (perdu) return renoncerAvantLeDebut(get, set, lanceur, rituel);
    const prealable = sort.ritual?.prealables?.[rituel.prealables ?? 0];
    if (prealable) return ouvrirUnTest(get, lanceur, sort, prealable, 'prealableDuRituel', rituel);
    return poursuivreLeRituel(get, set, { ...c, etape: sort.ritual?.heuresDePreparation && rituel.activite === undefined ? 'preparation' : 'tour' });
  }
  tenirLeSite(set, rituel);
  if (c.etape === 'echec' || perdu) {
    const attributs = effetsDesAttributs(lanceur, { ...sort, ...(rituel.domaine ? { domain: { id: rituel.domaine } } : {}) }, cat);
    viderLaFocalisation(set, lanceur);
    detruireLEcrit(get, set, lanceur, sort, rituel);
    journaliser(get, set, [entreeDIncantation(lanceur, sort, { genre: 'rituelEchoue' })], 'sort', { actorId: lanceur.id });
    emitCombatEvent('onRituelRompu', { get, set, battle: get().battle, self: garanti(actorIn(get(), lanceur.id), lanceur.id, 'lanceur du Rituel'), attributs, sink: (entree) => journaliser(get, set, [entree], 'sort', { actorId: lanceur.id }) });
    return jouerPuis(get, set, garanti(actorIn(get(), lanceur.id), lanceur.id, 'lanceur du Rituel'), sort, sort.echec && sousLeRituel(sort.echec, rituel),
      [{ verbe: 'poursuivreLeRituel', rituel: { ...rituel, support: undefined }, etape: 'fin' }], creatureOffensee(get, set, rituel, sort) ?? cible ?? lanceur, { ...(c.issue ? { issue: c.issue } : {}), ...(rituel.objet !== undefined ? { objet: rituel.objet } : {}) });
  }
  if (c.etape === 'preparation') {
    const de = dieStep({
      id: idDansLaSequence(get, 'preparationDuRituel', 'combat'), kind: 'preparationDuRituel', actorId: lanceur.id, icon: 'mecanique/invocation',
      label: t('step.preparationDuRituel', { sort: dataLabel(sort.label) }), spec: garanti(sort.ritual?.heuresDePreparation, sort.id, 'heures de préparation'),
      unite: t('step.preparationDuRituel.unite'), meta: { rituel, differeLaSuite: true },
    });
    if (de) openSequence(get, set, { title: t('step.rituel'), icon: 'mecanique/invocation', purpose: 'combat', steps: [de] });
    return;
  }
  const lu = sortLu(lanceur, sort, rituel, cat);
  if (c.etape === 'tour' || refusDeFocalisation(lanceur, lu, cat)) return ouvrirLeTour(get, set, lanceur, cible, sort, lu, rituel);
  const step = etapeDeFocalisation(get, lanceur, lu, { rituel });
  if (step) openSequence(get, set, { title: t('step.rituel'), icon: 'mecanique/invocation', purpose: 'combat', steps: [step] });
}

/** Joue un choix d'avant paiement (`choisirAvantDePayer`) : `renoncer` clôt sans rien coûter ; sinon `suite` rend le Rituel
 *  sous la clé choisie, et le choix suivant se pose. VDM 12 l.137-173 */
const surUnChoix = (suite: (rituel: RituelEnCours, cle: string, sort: SpellData) => RituelEnCours) => (get: Get, set: Set, step: CascadeStep, lanceur: Combatant | undefined) => {
  if (step.chosen === 'renoncer' || !lanceur) return {};
  const { rituel, sort } = rituelDeLEtape(get, step);
  choisirAvantDePayer(get, set, lanceur, sort, suite(rituel, garanti(step.chosen, step.id, 'choix du Rituel'), sort));
  return {};
};

/** Le Rituel dont l'étape `step` pose un choix, et son Sort. */
function rituelDeLEtape(get: Get, step: CascadeStep): { rituel: RituelEnCours; sort: SpellData } {
  const rituel = garanti(step.meta?.rituel, step.id, 'Rituel en cours');
  return { rituel, sort: garanti(entreeDe('spells', rituel.sort, get().catalogue), rituel.sort, 'Rituel') };
}

const choisirLeFamilier = (rituel: RituelEnCours, choix: Partial<FamilierDuRituel>): RituelEnCours =>
  ({ ...rituel, familier: { ...garanti(rituel.familier, rituel.sort, 'familier du Rituel'), ...choix } });

const changerDeTrait = surUnChoix((rituel, cle, sort) => {
  const { trait } = garanti(sort.ritual?.traits?.find((x) => cleDuTrait(x.trait) === cle), cle, 'Trait au choix');
  return { ...rituel, traits: avecLeTrait(rituel.traits ?? [], trait) };
});

/** « Commencer » rejuge le Rituel sur l'état du moment : refusé, il se clôt sans rien coûter ; son réceptacle parti, il se
 *  rechoisit. VDM 12 l.137-173 */
function commencerSiPermis(get: Get, set: Set, step: CascadeStep, lanceur: Combatant): { applique?: EntreeDuJournal[] } {
  const { rituel, sort } = rituelDeLEtape(get, step);
  const { catalogue: cat } = get();
  const refus = (rituel.activite === undefined ? null : refusDeLActivite(get(), lanceur.id, garanti(entreeDe('activities', rituel.activite, cat), rituel.activite, 'Activité du Rituel')))
    ?? refusDuRituel(get(), lanceur, sort, sort.ritual?.creature ? undefined : rituel.cibleId, rituel.activite, rituel.support?.uid)
    ?? refusDuPrix(get(), composantsDuRituel(get(), lanceur, sort, rituel));
  if (refus) return { applique: [entreeDeRefus(refus)] };
  const receptacle = rituel.familier?.receptacle;
  if (receptacle && !lanceur.items?.some((i) => i.uid === receptacle && !i.destroyed)) choisirAvantDePayer(get, set, lanceur, sort, rituel);
  else commencerLeRituel(get, set, lanceur, sort, rituel);
  return {};
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['tourDuRituel', 'preparationDuRituel', 'sorteDuRituel', 'portailDuRituel', 'creatureDuRituel', 'objetDuRituel', 'rechercheDuRituel', 'siteDuRituel', 'categorieDuRituel', 'domaineDuRituel', 'receptacleDuRituel', 'traitsDuRituel', 'carnageDuRituel', 'menaceDuRituel'] as const;

/** Les issues de Test étendu que ce module déclare (table `issuesDeTestEtendu`). */
export const ISSUES_DE_TEST_ETENDU = ['prealableDuRituel', 'rechercheDuRituel'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** Un geste que l'état refuse depuis l'ouverture du tour le rouvre. Focaliser joue d'abord l'épreuve du Round
     *  (`ritual.chaqueRound`). VDM 12 l.33, l.60 */
    tourDuRituel: (get, set, step, lanceur) => {
      if (!lanceur) return {};
      const { rituel, sort } = rituelDeLEtape(get, step);
      const { catalogue: cat } = get();
      const cible = corpsDuRituel(get, set, rituel);
      const reprendre = (etape: 'tour' | 'echec') => poursuivreLeRituel(get, set, { verbe: 'poursuivreLeRituel', rituel, etape });
      if (step.chosen === 'renoncer' || !cible) reprendre('echec');
      else if (isOutOfAction(lanceur, cat) || lieuQuitte(get(), rituel) || objetPerdu(lanceur, sort, rituel, cat) || ecritAbsent(lanceur, sort, rituel) || (step.chosen === 'incanter' ? (rituel.grimoire && !canCastFromGrimoire(lanceur, sort, cat)) || refusDuLancer(pourLeLancement(get(), rituel), lanceur, cible, rituelAuxChoix(sort, rituel)) || refusDeLaZone(get(), lanceur, sort, rituel.activite) : refusDeFocalisation(lanceur, sortLu(lanceur, sort, rituel, cat), cat))) reprendre('tour');
      else if (step.chosen === 'incanter') castSpell(get, set, lanceur, rituel.support ? lanceur : cible, rituel.sort, null, rituel.support?.uid, rituel);
      else jouerPuis(get, set, lanceur, sort, sort.ritual?.chaqueRound && avecLesRecherches(sort.ritual.chaqueRound, rituel), [{ verbe: 'poursuivreLeRituel', rituel, etape: 'focalisation' }]);
      return {};
    },
    /** VDM 12 l.183 */
    preparationDuRituel: (get, set, step) => {
      const { rituel } = rituelDeLEtape(get, step);
      cloturer(get, set, undefined, [{ verbe: 'avancerHorloge', minutes: (step.de?.result?.total ?? 0) * 60 }, { verbe: 'poursuivreLeRituel', rituel, etape: 'tour' }]);
      return {};
    },
    creatureDuRituel: (get, set, step, lanceur) => {
      const { rituel, sort } = rituelDeLEtape(get, step);
      const choisie = lanceur && creaturesOffertes(get(), lanceur, sort, rituel).find((c) => c.id === step.chosen);
      if (lanceur && step.chosen !== 'renoncer') choisirAvantDePayer(get, set, lanceur, sort, choisie ? surLaCreature(rituel, sort, choisie) : rituel);
      return {};
    },
    /** VDM 12 l.211 */
    portailDuRituel: (get, set, step, lanceur) => {
      const { rituel, sort } = rituelDeLEtape(get, step);
      const choisi = lanceur && portailsDuRituel(get(), lanceur, sort).find((p) => p.id === step.chosen);
      if (lanceur && step.chosen !== 'renoncer') choisirAvantDePayer(get, set, lanceur, sort, choisi ? { ...rituel, portail: { id: choisi.id, seuil: choisi.seuil } } : rituel);
      return {};
    },
    sorteDuRituel: surUnChoix((rituel, cle) => ({ ...rituel, sorte: cle })),
    objetDuRituel: surUnChoix((rituel, cle) => ({ ...rituel, objet: cle })),
    rechercheDuRituel: (get, set, step, lanceur) => {
      if (step.chosen === 'renoncer' || !lanceur) return {};
      const { rituel, sort } = rituelDeLEtape(get, step);
      if (step.chosen !== 'rechercher') return commencerSiPermis(get, set, step, lanceur);
      const { test, drMax: drCible } = garanti(sort.ritual?.recherches, sort.id, 'recherches du Rituel');
      ouvrirUnTest(get, lanceur, sort, { test, drCible, tentativesMax: 1 }, 'rechercheDuRituel', rituel);
      return {};
    },
    carnageDuRituel: surUnChoix((rituel, cle) => ({ ...rituel, victimes: [...(rituel.victimes ?? []), cle] })),
    menaceDuRituel: surUnChoix((rituel) => ({ ...rituel, averti: true })),
    siteDuRituel: surUnChoix((rituel, cle) => ({ ...rituel, site: cle })),
    categorieDuRituel: surUnChoix((rituel, cle) => choisirLeFamilier(rituel, { creature: cle as Categorie })),
    domaineDuRituel: surUnChoix((rituel, cle) => ({ ...rituel, domaine: cle as Domaine })),
    receptacleDuRituel: surUnChoix((rituel, cle) => choisirLeFamilier(rituel, { receptacle: cle === IDEE ? null : cle })),
    traitsDuRituel: (get, set, step, lanceur) => {
      if (step.chosen !== 'commencer' || !lanceur) return changerDeTrait(get, set, step, lanceur);
      return commencerSiPermis(get, set, step, lanceur);
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  issuesDeTestEtendu: {
    prealableDuRituel: (get, set, { outcome }, atteint) => {
      const rituel = garanti(outcome?.meta?.rituel, 'prealableDuRituel', 'Rituel du Test');
      const lanceur = actorIn(get(), rituel.lanceurId);
      if (!lanceur) return;
      if (atteint) poursuivreLeRituel(get, set, { verbe: 'poursuivreLeRituel', rituel: { ...rituel, prealables: (rituel.prealables ?? 0) + 1 }, etape: 'prealable' });
      else renoncerAvantLeDebut(get, set, lanceur, rituel);
    },
    rechercheDuRituel: (get, set, { outcome, total }) => {
      const rituel = garanti(outcome?.meta?.rituel, 'rechercheDuRituel', 'Rituel du Test');
      const { drMax, minutes } = garanti(entreeDe('spells', rituel.sort, get().catalogue)?.ritual?.recherches, rituel.sort, 'recherches du Rituel');
      const lanceur = actorIn(get(), rituel.lanceurId), zone = zoneDuRituel(garanti(entreeDe('spells', rituel.sort, get().catalogue), rituel.sort, 'Rituel'));
      // La zone tracée se tient le temps des recherches. Valeur maison, #6925
      const tracee = lanceur && zone !== undefined && zoneDuSort(get(), lanceur, zone);
      if (tracee && tracee.duration.scale === 'clock') tenirLaZone(get, set, lanceur, zone!, get().partyPos, tracee.duration.until + minutes);
      const recherches = Math.min(drMax, (rituel.recherches ?? 0) + Math.max(0, total));
      cloturer(get, set, undefined, [{ verbe: 'avancerHorloge', minutes }, { verbe: 'poursuivreLeRituel', rituel: { ...rituel, recherches }, etape: 'choix' }]);
    },
  } satisfies PartDeTable<'issuesDeTestEtendu', typeof ISSUES_DE_TEST_ETENDU>,
  clotures: { poursuivreLeRituel },
} satisfies FragmentDeTables;
