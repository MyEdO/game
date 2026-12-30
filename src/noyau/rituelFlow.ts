/**
 * RITUEL hors combat — `ouvrirLeRituel` pose ses choix, que `commencerLeRituel` paie (Activité, composants, réceptacle,
 * sacrifice), puis joue sa boucle en étapes de cascade : focaliser (`etapeDeFocalisation`), incanter (`castSpell`), ou
 * renoncer. L'Incantation aboutie joue les effets du Sort (`applyCast`) ; toute autre fin, ses conséquences
 * (`SpellData.echec`). VDM 12 l.3-35, l.137-173, VDM 13 l.13
 */
import { objetsAuMonde } from '../engine/capabilities';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import type { SpellData } from '../data';
import { dataLabel } from '../data/schemas/dataLabel';
import { dureeEnJours } from '../engine/clock';
import { groupMatch } from '../engine/groups';
import { politiqueDIncantation } from '../engine/politiqueDIncantation';
import { sortsConnus } from '../engine/sortsDuPnj';
import { ACTIVITE_NI_MODS, arcaneDomainsOf, canCastFromGrimoire, carriedGrimoire, casterTalents, rituelJouable } from '../engine/grimoire';
import { itemLabel } from '../engine/items/don';
import { retirerLesUnites, unitesDeLObjet, valeurDeLObjet } from '../engine/items/inventaire';
import { entreeDIncantation } from '../engine/testDeMagie';
import { niSansFocalisation } from '../engine/magic';
import { isOutOfAction } from '../engine/poseDesEtats';
import { effectiveCastingNumber, type CastingNumberMod } from '../engine/castingNumber';
import { effetsDesAttributs } from '../engine/domainAttributes';
import { spellOps, type Flow } from '../engine/flowCore';
import { entreeDeRefus, type EntreeDuJournal } from '../engine/journal';
import { type RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { IssueDeTest } from '../engine/issueDeTest';
import { nomDe } from '../engine/nom';
import { idDuCatalogue, possessionLabel, profilDeLaBete, type Possession } from '../engine/possession';
import { sansEffetEnJeu, traitLisible } from '../engine/traits/dispatch';
import type { Combatant, ItemInstance } from '../engine/types';
import { catalogueDu } from '../engine/catalogueDu';
import { garanti } from '../lib/garanti';
import { t } from '../i18n';
import { refusDeFocalisation } from './refusDeFocalisation';
import { magieDuLieu } from './magieDuLieu';
import { payerLePrix, refusDuPrix, resoudreLePrix, type PrixResolu } from './bourseFlow';
import { cloturer, comptePorteursDeSuite } from './effets/suites';
import { drainPendingLog } from './effets/journal';
import { MAIN_RENDUE } from './effets/marche';
import { refusDeLaBranche } from './effets/branches';
import { castSpell, refusDuLancer } from './combat/incantation';
import { etapeDeFocalisation } from './combat/etapesDuMage';
import { effectiveSpellOf } from './combat/surincantation';
import { runCombatFlow } from './combat/triggeredTest';
import { emitCombatEvent } from './combatEvents';
import { journaliser } from './combatLog';
import { alliesDuHeros } from './compagnies';
import type { Jeu } from './etat';
import { animauxDuHeros } from './dressage';
import type { Get, Set } from './flowTypes';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { actorIn, ecrireLePorteur, porteurParId, possessionEnJeu } from './monde/combatants';
import { laBeteHorsRencontre } from './monde/spawn';
import { depenserDesActivites } from './opsDIntermede';
import type { CascadeStep } from './pendings/cascade';
import type { Cloture, Suite } from './pendings/cloture';
import type { FamilierDuRituel, RituelEnCours } from './pendings/incantation';
import { roundsDeFocalisationAttendus } from './progresEtendu';
import { choiceStep, idDansLaSequence, openSequence, type ChoiceSpec } from './rollSeam';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { objetASpecialiser } from './verdictsDInterlude/specialisations';
import { refusDeLActivite } from './verdictsDInterlude/apprentissage';

type EtatDuRituel = Jeu & Partial<CatalogueDeLaPartie>;

/** Les composants du Rituel `sort`, en prix que paie son lanceur `lanceur`. VDM 12 l.27 */
const composantsDuRituel = (s: Jeu, lanceur: Combatant, sort: SpellData): PrixResolu =>
  resoudreLePrix(s, { montant: { brass: 0 }, objets: sort.ritual?.composants ?? [], payeur: 'heros' }, lanceur.id);

/** Le Trait dont le Rituel `sort` lie la bête qu'il vise (op `lierLaBete`). ADE3 70 l.23 */
const traitDuLien = (sort: SpellData): string | undefined =>
  spellOps(sort.effects, 'target').flatMap((o) => (o.op === 'lierLaBete' ? [o.trait.id] : []))[0];

/** Les bêtes de `lanceur` du Groupe que vise le Rituel `sort`, là où il se tient, chacune avec ce qui la lui refuse.
 *  ADE3 70 l.7, l.17 */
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

/** La cible du Rituel `sort` de `lanceur` : le héros `cibleId`, ou `lanceur` ; quand il vise une bête, la bête `cibleId`, ou la
 *  seule que rien ne refuse. ADE3 70 l.17 */
export function cibleDuRituel(s: EtatDuRituel, lanceur: Combatant, sort: SpellData, cibleId?: string): { cible: Combatant } | { refus: RaisonDuRefus } {
  if (!sort.ritual?.beteEnHarmonie) {
    const cible = cibleId === undefined || cibleId === lanceur.id ? lanceur : s.party.find((c) => c.id === cibleId);
    return cible ? { cible } : { refus: { motif: 'cibleAbsente', id: cibleId! } };
  }
  const betes = betesDuRituel(s, lanceur, sort);
  if (!betes.length) return { refus: { motif: 'rituelSansBete', sort: { id: sort.id }, qui: nomDe(lanceur) } };
  const libres = betes.filter((b) => !b.refus);
  const choisie = cibleId !== undefined ? betes.find((b) => b.bete.uid === cibleId) : libres.length > 1 ? undefined : libres[0] ?? betes[0];
  if (!choisie) return { refus: cibleId === undefined ? { motif: 'choixAFaire', choix: 'animal' } : { motif: 'cibleAbsente', id: cibleId } };
  return choisie.refus ? { refus: choisie.refus } : { cible: laBeteHorsRencontre(choisie.bete, catalogueDu(s)) };
}

/** Le tarif du familier que crée le Rituel `sort` quand `lanceur` en a déjà un, créé (`DomainData.familiers`) et en vie ;
 *  `undefined` pour son premier. VDM 12 l.153 */
function tarifSupplementaire(s: EtatDuRituel, lanceur: Pick<Combatant, 'id'>, sort: SpellData) {
  const cat = catalogueDu(s);
  const cree = (p: Possession) => collectionDuCatalogue('domains', cat).some((d) => d.familiers?.some((f) => f === idDuCatalogue(p)));
  return s.possessions.some((p) => p.nature === 'bete' && !p.destroyed && p.ownerId === lanceur.id && cree(p)) ? sort.ritual?.familier?.supplementaire : undefined;
}

/** Les modificateurs du NI que donnent les choix du `familier` : son tarif, ses Traits, puis l'idée. Le grimoire, que le NI
 *  imprimé porte déjà, multiplie aussi leurs ajouts. VDM 12 l.11, l.141, l.153-173 */
function niModsDuFamilier(s: EtatDuRituel, lanceur: Pick<Combatant, 'id'>, sort: SpellData, { familier, grimoire }: Pick<RituelEnCours, 'familier' | 'grimoire'>): CastingNumberMod[] {
  const regle = sort.ritual?.familier;
  if (!familier || !regle) return [];
  const supplement = tarifSupplementaire(s, lanceur, sort);
  const lecture = grimoire ? effectiveCastingNumber(1, { kind: 'rituel' }, politiqueDIncantation('niDuGrimoire', catalogueDu(s))) : 1;
  const mods = [
    ...(supplement ? [supplement.ni] : []),
    ...regle.traits.filter((x) => familier.traits.some((y) => cleDuTrait(x.trait) === cleDuTrait(y))).map((x) => x.ni),
    ...(familier.receptacle === null ? [regle.idee] : []),
  ];
  return mods.map((m) => (m.delta === undefined ? m : { ...m, delta: m.delta * lecture }));
}

/** Les modificateurs du NI du Rituel `sort` de `lanceur` : ceux de ses `choix` (`niModsDuFamilier`) ; entre deux aventures,
 *  celui de l'Activité ; puis, par bête vivante qui lui est liée, où qu'elle soit, celui que le Rituel déclare
 *  (`niParBeteLiee`). VDM 12 l.141-173, VDM 13 l.13 ; ADE3 70 l.23 */
export function niModsDuRituel(s: EtatDuRituel, lanceur: Pick<Combatant, 'id'>, sort: SpellData, entreDeuxAventures = false, choix: Pick<RituelEnCours, 'familier' | 'grimoire'> = {}): CastingNumberMod[] {
  const parBete = sort.ritual?.niParBeteLiee;
  const lien = traitDuLien(sort);
  const liees = parBete && lien ? s.possessions.filter((p) =>
    p.nature === 'bete' && !p.destroyed && p.ownerId === lanceur.id && profilDeLaBete(p, catalogueDu(s)).traits.some((x) => x.id === lien)) : [];
  return structuredClone([...niModsDuFamilier(s, lanceur, sort, choix), ...(entreDeuxAventures ? ACTIVITE_NI_MODS : []), ...liees.map(() => parBete!)]);
}

/** Refus d'accomplir le Rituel `sort` de `lanceur` sur la cible `cibleId` (`cibleDuRituel`), `null` s'il s'ouvre : verdict UNIQUE des verbes de magie hors
 *  combat et de l'Activité, lu avant toute dépense. VDM 12 l.3-35, VDM 13 l.13 ; combat : `4e/magie#rituels-liste-vdm` */
export function refusDuRituel(s: EtatDuRituel, lanceur: Combatant, sort: SpellData, cibleId?: string): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  const nomme = { sort: { id: sort.id } };
  if (s.battle) return { motif: 'rituelEnCombat', ...nomme };
  if (isOutOfAction(lanceur, cat)) return { motif: 'unableToAct' };
  if (sort.cn == null) return { motif: 'rituelNoFormula', ...nomme };
  if (!canCastFromGrimoire(lanceur, sort, cat) && !sortsConnus(lanceur, cat).includes(sort.id)) return { motif: 'rituelNonAppris', ...nomme };
  if (!rituelJouable(sort)) return { motif: 'rituelNonJouable', ...nomme };
  if ((sort.ritual?.familier || sort.ritual?.beteEnHarmonie) && possessionEnJeu(s, lanceur.id)) return { motif: 'rituelDUnFamilier', ...nomme, qui: nomDe(lanceur) };
  const visee = cibleDuRituel(s, lanceur, sort, cibleId);
  if ('refus' in visee) return visee.refus;
  if (sort.ritual?.familier && !domainesDuRituel(lanceur, sort, cat).length) return { motif: 'rituelSansFamilier', ...nomme, qui: nomDe(lanceur) };
  return refusDuLancer({ ...s, catalogue: cat }, lanceur, visee.cible, sort)
    ?? refusDuPrix(s, composantsDuRituel(s, lanceur, sort))
    ?? refusDeLaBranche(sort.ritual?.sacrifice, lanceur, alliesDuHeros(s, lanceur.id), cat, tarifSupplementaire(s, lanceur, sort)?.sacrifices);
}

type Domaine = NonNullable<RituelEnCours['domaine']>;
type Categorie = NonNullable<FamilierDuRituel['creature']>;

/** Les Domaines de `lanceur` que le Rituel `sort` admet, dans l'ordre de ses Talents : ceux qui créent un familier, un lanceur
 *  de Magie du Chaos sous `domaineDuChaos`, ou ceux auxquels se lie l'objet qu'il donne ; vide quand il ne donne ni l'un ni
 *  l'autre. VDM 12 l.23 ; VDM 73 l.11 ; VDM 82 l.23-30, VDM 83 l.25 */
function domainesDuRituel(lanceur: Combatant, sort: SpellData, cat: Catalogue): Domaine[] {
  const familier = sort.ritual?.familier;
  if (!familier && (!sort.effects || objetASpecialiser(sort.effects, cat)?.specsSource !== 'arcaneDomains')) return [];
  const admis = arcaneDomainsOf(sort, cat);
  const domaines = casterTalents(lanceur, cat).flatMap((x) => {
    if (x.kind === 'chaos') return familier ? [familier.domaineDuChaos.id] : [];
    return x.kind === 'arcane' && x.spec && (!admis || admis.includes(x.spec)) ? [x.spec as Domaine] : [];
  });
  return [...new Set(domaines)].filter((d) => !familier || categoriesDuDomaine(d, cat).length);
}

/** Les fiches de familier que crée le Domaine `id`. VDM 82 l.23-30 */
const categoriesDuDomaine = (id: Domaine, cat: Catalogue): Categorie[] => entreeDe('domains', id, cat)?.familiers ?? [];

type TraitDuRituel = FamilierDuRituel['traits'][number];
/** La clé d'option d'un Trait de familier : son id, et son argument. */
const cleDuTrait = (x: TraitDuRituel): string => (x.arg === undefined ? x.id : `${x.id}-${x.arg}`);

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

/** Ouvre le Rituel `sort` de `lanceur`, que `refusDuRituel` a jugé, sur ses choix (`choisirAvantDePayer`). `activite` :
 *  l'Activité qui l'accomplit, dont il prend le NI (`niModsDuRituel`). VDM 12 l.27-31, VDM 13 l.13 */
export function ouvrirLeRituel(get: Get, set: Set, lanceur: Combatant, sort: SpellData, opts: { activite?: string; cibleId?: string } = {}): void {
  const visee = cibleDuRituel(get(), lanceur, sort, opts.cibleId);
  if ('refus' in visee) throw new Error(`Rituel « ${sort.id} » ouvert sans cible : ${visee.refus.motif}`);
  choisirAvantDePayer(get, set, lanceur, sort, {
    lanceurId: lanceur.id, sort: sort.id, cibleId: visee.cible.id, niMods: [],
    ...(canCastFromGrimoire(lanceur, sort, get().catalogue) ? { grimoire: true } : {}),
    ...(opts.activite !== undefined ? { activite: opts.activite } : {}),
    ...(sort.ritual?.familier ? { familier: { traits: [] } } : {}),
  });
}

/** Le NI du Rituel `sort` de `lanceur` sous les choix déjà faits de `rituel`. VDM 12 l.141-173, VDM 13 l.13 */
const niDesChoix = (s: EtatDuRituel, lanceur: Combatant, sort: SpellData, rituel: RituelEnCours): number =>
  garanti(niSansFocalisation(garanti(effectiveSpellOf({ spellId: sort.id, ...(rituel.grimoire ? { support: { uid: carriedGrimoire(lanceur, sort.id)?.uid ?? '', grimoire: true as const } } : {}) }, lanceur, catalogueDu(s)), sort.id, 'Rituel'), lanceur, magieDuLieu(s, lanceur), catalogueDu(s), niModsDuRituel(s, lanceur, sort, rituel.activite !== undefined, rituel)), sort.id, 'NI du Rituel');

/** Pose le prochain choix du Rituel `rituel` : la catégorie de son familier, son Domaine, son réceptacle, puis ses Traits. Un
 *  choix à une seule issue se fait sans se poser ; sans choix, le Rituel commence. Y renoncer ne coûte rien.
 *  VDM 12 l.137-173 ; VDM 82 l.23-30, VDM 83 l.25 */
function choisirAvantDePayer(get: Get, set: Set, lanceur: Combatant, sort: SpellData, rituel: RituelEnCours): void {
  const { catalogue: cat } = get();
  const pris = structuredClone(rituel);
  const { familier } = pris;
  const ni = (f?: Partial<FamilierDuRituel>): number => niDesChoix(get(), lanceur, sort, f && familier ? { ...pris, familier: { ...familier, ...f } } : pris);
  const poser = (kind: 'categorieDuRituel' | 'domaineDuRituel' | 'receptacleDuRituel' | 'traitsDuRituel', options: ChoiceSpec['options']): void => ouvrirLeChoix(get, set, pris, {
    kind, label: t(`step.${kind}`, { sort: dataLabel(sort.label), ni: ni() }), defaultChoice: options[0].key,
    options: [...options, { key: 'renoncer', label: t('opt.renoncer') }],
  });

  const domaines = domainesDuRituel(lanceur, sort, cat);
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
  if (!familier) return commencerLeRituel(get, set, lanceur, sort, pris);

  if (familier.receptacle === undefined || (familier.receptacle !== null && !lanceur.items?.some((i) => i.uid === familier.receptacle && !i.destroyed))) {
    familier.receptacle = undefined;
    const sac = receptaclesDe(lanceur, cat);
    if (sac.length) return poser('receptacleDuRituel', [
      ...sac.map(({ objet, n }) => {
        const sansLui = { ...lanceur, items: lanceur.items?.filter((i) => i.uid !== objet.uid || unitesDeLObjet(i) > 1) };
        return {
          key: objet.uid, label: dataLabel(itemLabel(objet, cat)),
          detail: objet.equipped ? t('opt.rituel.objet.porte', { ni: ni() }) : t('opt.rituel.objet', { ni: ni(), n }),
          ...(pris.grimoire && !canCastFromGrimoire(sansLui, sort, cat) ? { refus: { motif: 'grimoireRefuse' as const, qui: nomDe(lanceur), sort: { id: sort.id } } } : {}),
        };
      }),
      { key: IDEE, label: t('opt.rituel.idee'), detail: t('opt.rituel.ni', { ni: ni({ receptacle: null }) }) },
    ]);
    familier.receptacle = null;
  }

  const lisible = (x: TraitDuRituel): string => traitLisible(x, undefined, cat);
  poser('traitsDuRituel', [
    { key: 'commencer', label: t('opt.rituel.commencer'), detail: t('opt.rituel.traits', { ni: ni(), traits: familier.traits.map(lisible).join(', ') || t('opt.rituel.sansTrait') }) },
    ...garanti(sort.ritual?.familier, sort.id, 'familier du Rituel').traits.map(({ trait }) => {
      const porte = familier.traits.some((x) => cleDuTrait(x) === cleDuTrait(trait));
      const refus = refusDuTrait(trait, familier.creature, cat);
      return {
        key: cleDuTrait(trait), label: t(porte ? 'opt.rituel.retirer' : 'opt.rituel.ajouter', { trait: lisible(trait) }),
        detail: [t('opt.rituel.ni', { ni: ni({ traits: avecLeTrait(familier.traits, trait) }) }), ...(sansEffetEnJeu(trait.id, cat) ? [t('ecran.progression.sansEffet')] : [])].join(' · '),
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

/** Paie le début du Rituel `rituel`, ses choix faits : son Activité, sa réserve de Focalisation vidée, ses composants, son
 *  réceptacle, puis chacun de ses sacrifices ; sa boucle suit. VDM 12 l.27-31, l.147-153, VDM 13 l.13 */
function commencerLeRituel(get: Get, set: Set, lanceur: Combatant, sort: SpellData, choisi: RituelEnCours): void {
  const { catalogue: cat } = get();
  const rituel = { ...choisi, niMods: niModsDuRituel(get(), lanceur, sort, choisi.activite !== undefined, choisi) };
  const { sacrifice } = sort.ritual ?? {};
  const n = tarifSupplementaire(get(), lanceur, sort)?.sacrifices ?? 1;
  const source = { entite: { kind: 'sort' as const, id: sort.id } };
  if (rituel.activite !== undefined) depenserDesActivites(get, set, lanceur.id, garanti(entreeDe('activities', rituel.activite, cat), rituel.activite, 'Activité du Rituel'));
  viderLaFocalisation(set, lanceur);
  payerLePrix(get, set, composantsDuRituel(get(), lanceur, sort), source);
  const receptacle = rituel.familier?.receptacle;
  if (receptacle) {
    const payeur = structuredClone(garanti(actorIn(get(), lanceur.id), lanceur.id, 'lanceur du Rituel'));
    const faits: EntreeDuJournal[] = [];
    retirerLesUnites(payeur, { [receptacle]: 1 }, faits, source, cat);
    set((s) => ecrireLePorteur(s, payeur.id, () => payeur));
    get().ecrireAuJournal(faits);
  }
  jouerPuis(get, set, garanti(actorIn(get(), lanceur.id), lanceur.id, 'lanceur du Rituel'), sort,
    sacrifice && { kind: 'sequence', etapes: Array<Flow>(n).fill(sacrifice) }, [{ verbe: 'poursuivreLeRituel', rituel, etape: 'tour' }]);
}

/** Joue le Flow `flow` d'un temps du Rituel `sort` de `lanceur` sur `cible`, puis `suite`, du bon côté de ce qu'il a ouvert (`cloturer`). */
function jouerPuis(get: Get, set: Set, lanceur: Combatant, sort: SpellData, flow: Flow | undefined, suite: Suite, cible: Combatant = lanceur, issue?: IssueDeTest): void {
  const avant = comptePorteursDeSuite(get());
  if (flow) runCombatFlow({ get, set, target: cible, caster: lanceur, label: sort.label, ...(issue ? { opsCtx: { issue } } : {}) }, flow);
  journaliser(get, set, drainPendingLog(get, set).map((e) => e.entree), 'sort', { actorId: lanceur.id });
  cloturer(get, set, comptePorteursDeSuite(get()) > avant ? MAIN_RENDUE : undefined, suite);
}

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
    ? { motif: 'grimoireRefuse', qui: nomDe(lanceur), sort: { id: sort.id } } : refusDuLancer(get(), lanceur, cible, sort);
  const [ni, dr] = [garanti(niSansFocalisation(lu, lanceur, env, cat, rituel.niMods), sort.id, 'NI du Rituel'), lanceur.focus?.dr ?? 0];
  const avance = !focaliser && dr < ni && roundsDeFocalisationAttendus(lanceur, lu, { env, niMods: rituel.niMods }, cat) !== null;
  ouvrirLeChoix(get, set, rituel, {
    kind: 'tourDuRituel',
    label: t('step.tourDuRituel', { sort: dataLabel(sort.label), ni, dr }),
    options: [
      { key: 'focaliser', label: t('opt.rituel.focaliser'), ...(focaliser ? { refus: focaliser } : {}) },
      { key: 'incanter', label: t('opt.rituel.incanter'), ...(incanter ? { refus: incanter } : {}) },
      { key: 'renoncer', label: t('opt.renoncer') },
    ],
    defaultChoice: avance ? 'focaliser' : incanter ? 'renoncer' : 'incanter',
  });
}

/** Le Rituel reprend à l'étape `c.etape` ; son lanceur hors d'état (`isOutOfAction` : valeur maison, #6925) ou sa cible
 *  perdue le fait échouer, une Focalisation refusée rouvre son tour. L'échec vide sa Focalisation et joue ses
 *  conséquences. VDM 10 l.129-141, VDM 12 l.33 */
function poursuivreLeRituel(get: Get, set: Set, c: Extract<Cloture, { verbe: 'poursuivreLeRituel' }>): void {
  const { rituel } = c;
  const { catalogue: cat } = get();
  const lanceur = actorIn(get(), rituel.lanceurId);
  if (!lanceur) return;
  const sort = garanti(entreeDe('spells', rituel.sort, cat), rituel.sort, 'Rituel');
  const cible = porteurParId(get(), rituel.cibleId);
  if (c.etape === 'echec' || !cible || isOutOfAction(lanceur, cat)) {
    const attributs = effetsDesAttributs(lanceur, { ...sort, ...(rituel.domaine ? { domain: { id: rituel.domaine } } : {}) }, cat);
    viderLaFocalisation(set, lanceur);
    journaliser(get, set, [entreeDIncantation(lanceur, sort, { genre: 'rituelEchoue' })], 'sort', { actorId: lanceur.id });
    emitCombatEvent('onRituelRompu', { get, set, battle: get().battle, self: garanti(actorIn(get(), lanceur.id), lanceur.id, 'lanceur du Rituel'), attributs, sink: (entree) => journaliser(get, set, [entree], 'sort', { actorId: lanceur.id }) });
    return jouerPuis(get, set, garanti(actorIn(get(), lanceur.id), lanceur.id, 'lanceur du Rituel'), sort, sort.echec, [], cible, c.issue);
  }
  const lu = garanti(effectiveSpellOf({ spellId: sort.id, ...(rituel.grimoire ? { support: { uid: carriedGrimoire(lanceur, sort.id)?.uid ?? '', grimoire: true as const } } : {}) }, lanceur, cat), sort.id, 'Rituel');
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
  const { trait } = garanti(sort.ritual?.familier?.traits.find((x) => cleDuTrait(x.trait) === cle), cle, 'Trait de familier');
  return choisirLeFamilier(rituel, { traits: avecLeTrait(rituel.familier?.traits ?? [], trait) });
});

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['tourDuRituel', 'categorieDuRituel', 'domaineDuRituel', 'receptacleDuRituel', 'traitsDuRituel'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** Un geste que l'état refuse depuis l'ouverture du tour le rouvre. Focaliser joue d'abord l'épreuve du Round
     *  (`ritual.chaqueRound`). VDM 12 l.33, l.60 */
    tourDuRituel: (get, set, step, lanceur) => {
      if (!lanceur) return {};
      const { rituel, sort } = rituelDeLEtape(get, step);
      const { catalogue: cat } = get();
      const cible = porteurParId(get(), rituel.cibleId);
      const reprendre = (etape: 'tour' | 'echec') => poursuivreLeRituel(get, set, { verbe: 'poursuivreLeRituel', rituel, etape });
      if (step.chosen === 'renoncer' || !cible) reprendre('echec');
      else if (isOutOfAction(lanceur, cat) || (step.chosen === 'incanter' ? (rituel.grimoire && !canCastFromGrimoire(lanceur, sort, cat)) || refusDuLancer(get(), lanceur, cible, sort) : refusDeFocalisation(lanceur, sort, cat))) reprendre('tour');
      else if (step.chosen === 'incanter') castSpell(get, set, lanceur, cible, rituel.sort, null, undefined, rituel);
      else jouerPuis(get, set, lanceur, sort, sort.ritual?.chaqueRound, [{ verbe: 'poursuivreLeRituel', rituel, etape: 'focalisation' }]);
      return {};
    },
    categorieDuRituel: surUnChoix((rituel, cle) => choisirLeFamilier(rituel, { creature: cle as Categorie })),
    domaineDuRituel: surUnChoix((rituel, cle) => ({ ...rituel, domaine: cle as Domaine })),
    receptacleDuRituel: surUnChoix((rituel, cle) => choisirLeFamilier(rituel, { receptacle: cle === IDEE ? null : cle })),
    /** « Commencer » rejuge le Rituel sur l'état du moment : refusé, il se clôt sans rien coûter ; son réceptacle parti, il se
     *  rechoisit. VDM 12 l.137-173 */
    traitsDuRituel: (get, set, step, lanceur) => {
      if (step.chosen !== 'commencer' || !lanceur) return changerDeTrait(get, set, step, lanceur);
      const { rituel, sort } = rituelDeLEtape(get, step);
      const { catalogue: cat } = get();
      const refus = (rituel.activite === undefined ? null : refusDeLActivite(get(), lanceur.id, garanti(entreeDe('activities', rituel.activite, cat), rituel.activite, 'Activité du Rituel')))
        ?? refusDuRituel(get(), lanceur, sort, rituel.cibleId);
      if (refus) return { applique: [entreeDeRefus(refus)] };
      const receptacle = rituel.familier?.receptacle;
      if (receptacle && !lanceur.items?.some((i) => i.uid === receptacle && !i.destroyed)) choisirAvantDePayer(get, set, lanceur, sort, rituel);
      else commencerLeRituel(get, set, lanceur, sort, rituel);
      return {};
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  clotures: { poursuivreLeRituel },
} satisfies FragmentDeTables;
