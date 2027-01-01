import type { CibleNommee } from '../../data/schemas/grammaire/cibleDesignee';
import { avecLaCible } from '../cibleDesignee';
import { lieuDuHeros, atteintLaColonne } from '../worldMap';
import { avecLaBenediction } from '../../engine/croissances';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue, EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../../engine/catalogueDu';
import {
  poserEnjeu,
  walkFlow,
  opsRetenues,
} from '../../engine/flowCore';
import { reecrireFlow } from '../../engine/marcheDuFlux';
import type { Condition, FlowTest } from '../../engine/flowCore';
import type { Flow, FlowDeScene, TestDeScene, TestEtendu } from '../../data/schemas/defs-scenes/effets';
import { activityStakeRef } from '../../data';
import type { VoiesComposees } from './voiesDuTest';
import { garanti } from '../../lib/garanti';
import type { SpellData } from '../../data';
import type {
  CleDeCible,
  IdDeDepot,
  IdDeChantier,
  IdDeTalentAApprendre,
  IdDeSort,
  IdDeSortAApprendre,
  IdDeTraitPsyPorte,
  IdDeTravail,
  IdDObjet,
  IdDeSorteDEtablissement,
  IdDeSorteDeContact,
  IdDeNiveauDeCarriere,
  IdDeTalent,
  IdDePossession,
  IdDeDisciplineDeDressage,
  IdDeHeros,
  IdDePossessionDuCatalogue,
  IdDeGroupe,
} from '../designations';
import type { ApportsDEntreprise, IdDeSource } from '../entreprises';
import type { RefDeLieu } from '../../data/schemas/grammaire/lieu';
import { objetsAPrix } from '../../engine/items/inventaire';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import type { Combatant, Difficulty, EffectSourceKind, ItemInstance } from '../../engine/types';
import { reussiteSansObjet } from '../../engine/ops/sansObjet';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import type { PsychTrait } from '../../engine/psychology';
import { identiteDeCiblage, refDeCible } from '../../engine/psych/ciblage';
import type { RefDeCible } from '../../engine/psych/ciblage';
import { parsePsychTraits } from '../../engine/psych/registry';
import type { SensDuStatut } from '../../engine/social';
import type { IdDeRegion } from '../../lib/idDeLieu';
import type { Status } from '../../engine/money';
import type { ActivityDef } from '../../engine/equipageDEtape';
import type { Id } from '../../data/schemas/grammaire/ref';
import { conditionCtxDe } from '../bourseFlow';
import { dataLabel } from '../../data/schemas/dataLabel';
import { nomDe } from '../../engine/nom';
import type { CompositionDActivite } from './composition';
import type { EtatDInterlude } from './etat';
import type { ObjetCompose, objetsAuNoir } from './objetCompose';

/** Les cibles reçues par l'ouverture d'une Activité du catalogue : objet, sort, dépôt, Talent, instance de
 *  Trait psychologique, Source de revenu de l'Entreprise du héros (ADE3 06 l.40, l.46). */
export interface CiblesChoisies { itemUid?: IdDObjet | IdDeTravail; spellId?: IdDeSortAApprendre; groupId?: IdDeGroupe; depotId?: IdDeDepot; talentId?: IdDeTalentAApprendre; traitPsy?: IdDeTraitPsyPorte; animalUid?: IdDePossession; disciplineId?: IdDeDisciplineDeDressage; sourceId?: IdDeSource; identite?: IdDeNiveauDeCarriere; parTalent?: IdDeTalent; chantier?: IdDeChantier; cible?: CleDeCible }

/** Une instance de Trait psychologique visée : son type, et sa Cible si elle en porte une. */
export interface TraitPsyVise { type: string; cible?: RefDeCible }

/** Un Trait psychologique PORTÉ que le joueur peut choisir : sa clé d'instance (`identiteDeCiblage`), le Trait,
 *  et sa visée. */
export interface TraitPsyChoisissable { cle: string; trait: PsychTrait; vise: TraitPsyVise }

/** Les cibles qu'une Activité du catalogue offre au héros : armes inhabituelles non maîtrisées
 *  (ACE 93 l.17-21) ou armes du sac d'une entrée `armeAuChoix` (ADE II 21 l.289), objets non identifiés (ADE II 21 l.41, ACE 93 l.33-42), armures abîmées
 *  qu'un héros sait réparer, ou qu'il sait s'ajuster (`pour`), chacune sous la clé de son travail, `cleDuTravail` (ADE3 24 l.26-30 ; ADE3 22 l.27), sorts payants à mémoriser (ACE 93 l.55), sinon Rituels appris ou qu'un grimoire
 *  porté rend jouables (VDM 12 l.11, VDM 13 l.13),
 *  Traits psychologiques portés quand la réussite en retire un au choix (ADE II 34 l.11). Les objets que teste une bête
 *  possédée sont ceux de son propriétaire. Listes UNIQUES du volet et du geste, vides hors de leur Activité. */
export interface CiblesDActivite {
  armes: ItemInstance[];
  artefacts: ItemInstance[];
  armures: { cle: string; item: ItemInstance; pour?: Combatant }[];
  sorts: { spell: SpellData; domaine?: string; cost?: number }[];
  traitsPsy: TraitPsyChoisissable[];
  /** Les objets à écouler. DSLF 040 l.11 */
  aEcouler: ItemInstance[];
  /** Les objets à graver (`objetsAGraver`). DPG 33 l.7 */
  aGraver: ItemInstance[];
}

/** La réussite de `def` retire-t-elle un Trait psychologique au choix du joueur ? ADE II 34 l.11 */
export const retireUnTraitAuChoix = (def: ActivityDef): boolean =>
  (opsDeReussite(def) ?? []).some((o) => o.op === 'removePsychTrait' && !o.psychType);

/** Les ops de scène du Flow de `def`, toutes branches confondues. */
export function opsDuFlow(def: Pick<ActivityDef, 'flow'>): GameOp[] {
  const ops: GameOp[] = [];
  if (def.flow) walkFlow(def.flow, (n) => { if (n.kind === 'effet' && n.effet.type === 'ops') ops.push(...n.effet.ops); });
  return ops;
}
/** L'op par laquelle le Flow de `def` écoule un objet du preneur, que la composition choisit (`objet`). DSLF 040 l.11 ; VDM 21 l.60 */
export const opQuiEcoule = (def: Pick<ActivityDef, 'flow'>): Extract<GameOp, { op: 'ecouler' }> | undefined => opsDuFlow(def).flatMap((o) => (o.op === 'ecouler' ? [o] : []))[0];
/** La clientèle de l'objet que la composition `c` de `def` vend à `h`, quand elle se cherche (`ecouler.clientele`). VDM 21 l.62 */
export function clienteleVisee(h: Combatant, def: Pick<ActivityDef, 'flow'>, c: Pick<CompositionDActivite, 'cibles'>, cat: Catalogue): EntreeDuDataset<'trappings'>['clientele'] {
  return opQuiEcoule(def)?.clientele ? entreeDe('trappings', (h.items ?? []).find((i) => i.uid === c.cibles.itemUid)?.trappingId, cat)?.clientele : undefined;
}
/** Les objets de `h` que `def` peut écouler : tous ceux qui ont un prix, ou les seuls dont la clientèle (`clientele`) se trouve là
 *  où il se tient, à la Taille qu'elle demande ou n'importe où (`partout`). DSLF 040 l.11 ; VDM 21 l.60-62 */
export function objetsAEcouler(s: EtatDInterlude, h: Combatant, def: ActivityDef): ItemInstance[] {
  const o = opQuiEcoule(def);
  if (!o) return [];
  const cat = catalogueDu(s);
  const objets = objetsAPrix(h, cat);
  if (!o.clientele) return objets;
  const lieu = lieuDuHeros(s, h.id);
  const grand = lieu !== undefined && atteintLaColonne(lieu, conditionCtxDe(s), o.clientele, cat);
  return objets.filter((i) => { const c = entreeDe('trappings', i.trappingId, cat)?.clientele; return c !== undefined && (grand || c.partout === true); });
}
/** Le Flow de `def` joue-t-il une mise, que la composition choisit (`montant`) ? DSLF 040 l.17-19 */
export const joueUneMise = (def: Pick<ActivityDef, 'flow'>): boolean => opsDuFlow(def).some((o) => litLeTerme(o, 'mise'));
/** Le Flow de `def` change-t-il le Statut d'un héros au choix (`vise`), dans un sens au choix (`sens`) ? DSLF 040 l.37 */
export const viseUnStatut = (def: Pick<ActivityDef, 'flow'>): boolean => opsDuFlow(def).some((o) => o.op === 'statusMod' && o.aComposer);
/** Le Flow de `def` établit-il une identité d'emprunt, que la composition choisit (`identite`) ? DSLF 040 l.29 */
export const etablitUneIdentite = (def: Pick<ActivityDef, 'flow'>): boolean => opsDuFlow(def).some((o) => o.op === 'identiteDEmprunt');

/** Les Traits psychologiques portés par `h`, un par INSTANCE (type et Cible). */
export function traitsPsyChoisissables(h: Combatant): TraitPsyChoisissable[] {
  const vus = new Map<string, PsychTrait>();
  for (const p of h.psychTraits ?? []) vus.set(identiteDeCiblage(p.type, p.cible), p);
  return [...vus].map(([cle, trait]) => ({ cle, trait, vise: { type: trait.type, ...(trait.cible !== undefined ? { cible: refDeCible(trait.cible) } : {}) } }));
}

/** Ce qui donne un Trait à qui s'engage, avant toute aventure. */
const DU_PROFIL: ReadonlySet<EffectSourceKind> = new Set(['planDeCarriere', 'talent', 'optionDeCreation']);

/** `x`, un Trait psychologique porté par `h`, est-il acquis : ni de son espèce ni de son profil (`Combatant.traits` sans provenance, `DU_PROFIL`) ? ADE II 30 l.5 */
function estAcquis(h: Combatant, { cle, trait }: TraitPsyChoisissable, cat: Catalogue): boolean {
  if (trait.src && DU_PROFIL.has(trait.src.kind)) return false;
  const natifs = parsePsychTraits((h.traits ?? []).filter((x) => !x.src), cat).psychTraits ?? [];
  return trait.src !== undefined || !natifs.some((p) => identiteDeCiblage(p.type, p.cible) === cle);
}
/** Les Traits psychologiques portés par `h`, les acquis (`estAcquis`) les premiers. */
export const acquisDAbord = (h: Combatant, cat: Catalogue): TraitPsyChoisissable[] =>
  traitsPsyChoisissables(h).map((x) => ({ x, natif: !estAcquis(h, x, cat) })).sort((a, b) => Number(a.natif) - Number(b.natif)).map(({ x }) => x);
/** L'Activité `def` se donne-t-elle d'office à `h` : celle qui retire un Trait psychologique au choix attend un Trait acquis. ADE II 34 l.11 ; MyEdO/game#7875 */
export const seDonneDOffice = (h: Combatant, def: ActivityDef, cat: Catalogue): boolean =>
  !retireUnTraitAuChoix(def) || traitsPsyChoisissables(h).some((x) => estAcquis(h, x, cat));

/** La visée du Trait psychologique porté par `h` de clé `cle` (`traitsPsyChoisissables`), ou `undefined`. */
export const viseDuTrait = (h: Combatant, cle: IdDeTraitPsyPorte | undefined): TraitPsyVise | undefined =>
  (cle === undefined ? undefined : traitsPsyChoisissables(h).find((x) => x.cle === cle)?.vise);

/** La spécialisation choisie à la composition : l'objet que donne le Flow (`objetASpecialiser`), sa spécialisation, et l'ouvrage
 *  qu'elle désigne quand c'est un objet, dont la Difficulté des ingrédients modifie les Tests du Flow. VDM 75 l.42, l.255 ;
 *  CRB 031 l.33-35 */
export interface SpecialisationChoisie {
  objet: string;
  spec: string;
  ouvrage?: Pick<EntreeDuDataset<'trappings'>, 'label' | 'difficulteDesIngredients'>;
}

/** Les ops d'issue sous les cibles choisies : le retrait d'un Trait psychologique « de votre choix » vise
 *  l'INSTANCE choisie `vise`, portée ou non (`opSansObjet` juge une instance disparue) ; l'objet à spécialiser, donné sans
 *  spécialisation, reçoit la spécialisation choisie. Lu par le verdict et par le Flow de l'Activité
 *  (`flowDeLActivite`). ADE II 34 l.11 ; VDM 75 l.255 */
export function opsCiblees<O extends GameOp>(ops: readonly O[], vise: TraitPsyVise | undefined, specialisation?: SpecialisationChoisie): O[] {
  return ops.map((o): O => {
    if (o.op === 'removePsychTrait' && !o.psychType && vise) return { ...o, psychType: { id: vise.type }, ...(vise.cible ? { target: vise.cible } : {}) };
    return o.op === 'giveTrapping' && o.objet && !o.objet.spec && o.objet.id === specialisation?.objet
      ? { ...o, objet: { ...o.objet, spec: specialisation.spec } } : o;
  });
}

/** Ce que la composition choisit hors des cibles et pose dans le Flow d'une entrée d'offre (`flowDeLActivite`) : la sorte
 *  bâtie, sa Bénédiction et sa divinité, l'ouvrage commandé, son Sort ou son Groupe et ses capacités magiques, le navire construit, le montant (mise, Timber ou dette remboursée), la Taille du lieu du groupe,
 *  l'objet trouvé au noir et ce qu'il coûte, l'objet écoulé, la cible désignée, le héros dont le Statut change et dans quel sens, le Statut et la région de l'identité d'emprunt,
 *  ce que des héros investissent dans l'Entreprise fondée ou développée, l'établissement que l'Activité développe, celui qu'elle fait rejoindre, l'objet composé, et ce que
 *  la période ajoute à ses Tests (`periodeDuFlow`). */
export interface ChoixDuFlow {
  batiment?: IdDeSorteDEtablissement; ouvrage?: { id: Id<'trapping'>; spec?: IdDeSort | IdDeGroupe; capacites: readonly Id<'quality'>[] }; benediction?: Id<'spell'>; dieu?: Id<'god'>; possession?: IdDePossessionDuCatalogue; montant?: number; taille?: number;
  entreprise?: ApportsDEntreprise; cible?: RefDeLieu; rejoint?: RefDeLieu; releve?: IdDeSource; contact?: IdDeSorteDeContact; objet?: ObjetCompose;
  auNoir?: Pick<ReturnType<typeof objetsAuNoir>[number], 'id' | 'prix'>; ecoule?: IdDObjet; clientele?: Difficulty; designee?: CibleNommee; vise?: IdDeHeros; sens?: SensDuStatut; identite?: { statut: Status; region?: IdDeRegion };
  periode?: { mods: readonly { label: string; mod: number }[]; dr: number };
  /** Les voies de son Test à composer (`voiesDuTest`). LDB 23 l.5 */
  voies?: VoiesComposees;
}

/** Un terme de Formula que la composition fige en littéral. */
type TermeFige = 'tailleDuLieu' | 'mise' | 'presents';
/** `v` où chaque terme `terme` vaut `valeur`, ou ce qu'elle rend du contenu du terme. Immuable. */
export const figerLeTerme = <T>(v: T, terme: TermeFige, valeur: number | ((contenu: never) => number)): T => {
  if (Array.isArray(v)) return v.map((x) => figerLeTerme(x, terme, valeur)) as T;
  if (!v || typeof v !== 'object') return v;
  if (terme in v) return (typeof valeur === 'number' ? valeur : valeur((v as Record<string, unknown>)[terme] as never)) as T;
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, figerLeTerme(x, terme, valeur)])) as T;
};
/** `v` lit-il le terme `terme` ? */
export const litLeTerme = (v: unknown, terme: TermeFige): boolean =>
  Array.isArray(v) ? v.some((x) => litLeTerme(x, terme)) : !!v && typeof v === 'object' && (terme in v || Object.values(v).some((x) => litLeTerme(x, terme)));

/** `v` où chaque Condition `soutien` ne lit que les Contacts de la sorte `contact`. Immuable. DSLF 066 l.32 */
const avecLeContactChoisi = <T>(v: T, contact: IdDeSorteDeContact): T => {
  if (Array.isArray(v)) return v.map((x) => avecLeContactChoisi(x, contact)) as T;
  if (!v || typeof v !== 'object') return v;
  const { kind, contacts } = v as Partial<Extract<Condition, { kind: 'soutien' }>>;
  if (kind === 'soutien' && contacts) return { ...v, contacts: contacts.filter((x) => x === contact) };
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, avecLeContactChoisi(x, contact)])) as T;
};

/** Le Test à composer `test` à ses voies composées : la première, les autres au choix (`ou`), chacune à sa Difficulté, et
 *  leur contexte ; `undefined` sans voie : il se réussit d'office. LDB 23 l.5 ; ADE3 70 l.5 */
function avecSesVoies({ aComposer: _, ...test }: TestDeScene, { voies: [premiere, ...autres], contexte }: VoiesComposees): TestDeScene | undefined {
  if (!premiere) return undefined;
  const { difficulty } = test; // lecture déclarée : chaque voie composée reprend la Difficulté que la donnée écrit
  return {
    ...test, ...premiere.test, ...(premiere.difficulty ? { difficulty: premiere.difficulty } : {}),
    ...(autres.length ? { ou: autres.map((v) => ({ ...v.test, difficulty: v.difficulty ?? difficulty })) } : {}),
    ...(contexte ? { contexte } : {}),
  };
}

/** Le Flow de l'entrée d'offre `def`, joué sous les cibles choisies `vise`, `specialisation` et les choix `choix` :
 *  chaque feuille d'ops et chaque Test étendu passés par `opsCiblees`, le Test à composer jeté sur ses voies (`avecSesVoies`), la Bénédiction et sa divinité nommant le sort qu'elle laisse à
 *  l'établissement (`avecLaBenediction`), l'établissement rejoint, l'expédition financée de la mise choisie, l'artefact commandé à ses capacités choisies, la dette remboursée du montant choisi,
 *  chaque Effet `batir` écrit sur la sorte choisie avec sa Bénédiction, sa divinité et les apports de l'Entreprise, le Contact établi de la seule sorte choisie (`etablirUnContact`, Condition `soutien`), chaque Effet `developper` sans
 *  cible écrit sur l'établissement du preneur, ses apports et la Source qu'il relève au choix, le navire donné sur le navire choisi, chacun de ses Tests enjeué à l'Activité (`activityStakeRef`) quand
 *  elle a un enjeu et que le Test ne porte pas déjà le sien, modifié par la Difficulté des ingrédients de l'ouvrage quand
 *  elle n'est pas nulle, ses modificateurs qui lisent la Taille du lieu figés sur elle, retirés sans elle, l'objet à
 *  composer et son prix écrits de l'objet composé, payé à sa remise quand il est introuvable au marché, l'objet écoulé, la
 *  mise figée sur le montant, le héros dont le Statut change et son sens, l'identité d'emprunt. Immuable. AA 85 l.54-58 ; ADE II 34 l.11 ; #1117 ; VDM 75 l.255 ; Lustria 86 l.82 ; Lustria 88 l.9, l.27, l.33, l.39-41, l.76 ; LDB 23 l.116 ; DSLF 040 l.11-37 */
export function flowDeLActivite(
  def: Pick<ActivityDef, 'id' | 'stake'> & { flow: FlowDeScene }, vise: TraitPsyVise | undefined, specialisation?: SpecialisationChoisie, choix: ChoixDuFlow = {},
): FlowDeScene {
  const { batiment, ouvrage: commande, benediction, dieu, possession, montant, taille, entreprise, cible, rejoint, releve, objet, periode, contact, auNoir, ecoule, clientele, designee, vise: heroVise, sens, identite, voies } = choix;
  const enjeu = def.stake ? activityStakeRef(def.id) : undefined;
  const ouvrage = specialisation?.ouvrage;
  const situation = [...(ouvrage?.difficulteDesIngredients ? [{ mod: ouvrage.difficulteDesIngredients, label: ouvrage.label }] : []), ...(periode?.mods ?? [])];
  const testDeLActivite = <T extends FlowTest | TestEtendu>(pose: T): T => {
    const enjeue = poserEnjeu(pose, enjeu);
    const visee = clientele === undefined ? enjeue : { ...enjeue, difficulty: clientele };
    const { modificateurs: lignes, drAjoutes, ...test } = contact === undefined ? visee : avecLeContactChoisi(visee, contact);
    const lus = (lignes ?? []).flatMap((m) => (!litLeTerme(m.mod, 'tailleDuLieu') ? [m] : taille === undefined ? [] : [figerLeTerme(m, 'tailleDuLieu', taille)]));
    const modificateurs = [...lus, ...situation];
    const bonusSL = [...(drAjoutes ?? []), ...(periode?.dr ? [{ dr: periode.dr }] : [])];
    return { ...test, ...(modificateurs.length ? { modificateurs } : {}), ...(bonusSL.length ? { drAjoutes: bonusSL } : {}) } as T;
  };
  return reecrireFlow(designee ? avecLaCible(def.flow, designee) : def.flow, (n): FlowDeScene => {
    if (n.kind === 'test') {
      const compose = n.test.aComposer ? avecSesVoies(n.test, garanti(voies, def.id, 'voies du Test à composer')) : n.test;
      return compose ? { ...n, test: testDeLActivite(compose) } : n.reussite;
    }
    if (n.kind === 'effet' && n.effet.type === 'extendedTest') {
      const { reussite, ...test } = testDeLActivite(n.effet);
      return { ...n, effet: { ...test, ...(reussite ? { reussite: opsCiblees(reussite, vise, specialisation) } : {}) } };
    }
    const sorte = n.kind === 'effet' && n.effet.type === 'batir' ? n.effet.sortes?.find((x) => x === batiment) : undefined;
    if (n.kind === 'effet' && sorte !== undefined) return { ...n, effet: { type: 'batir', sorte: { id: sorte }, ...(benediction === undefined ? {} : { benediction: { id: benediction } }), ...(dieu === undefined ? {} : { dieu: { id: dieu } }), ...(entreprise ? { entreprise } : {}) } };
    if (n.kind === 'effet' && n.effet.type === 'developper' && !n.effet.target && cible?.etablissement !== undefined) {
      return { ...n, effet: { type: 'developper', target: { lieu: { id: cible.lieu }, etablissement: { id: cible.etablissement } }, ...(entreprise ? { entreprise } : {}), ...(releve === undefined ? {} : { releve: { source: releve } }) } };
    }
    if (n.kind === 'effet' && n.effet.type === 'givePossession' && !n.effet.auHasard) {
      const { parmi, fretEnRabais: _, ...don } = n.effet;
      const choisie = parmi?.find((x) => x.id === possession);
      return choisie ? { ...n, effet: { ...don, possession: choisie } } : n;
    }
    if (n.kind !== 'effet' || n.effet.type !== 'ops') return n;
    const change = n.effet.ops.some((o) => o.op === 'statusMod' && o.aComposer);
    const ops = opsCiblees(montant === undefined ? n.effet.ops : figerLeTerme(n.effet.ops, 'mise', montant), vise, specialisation).flatMap((o): GameOp | GameOp[] => {
      if (o.op === 'giveTrapping' && o.aComposer && objet) { const { aComposer: _, ...don } = o; return { ...don, objet: { id: objet.id }, ...(objet.atouts.length ? { qualities: [...objet.atouts] } : {}) }; }
      if (o.op === 'giveTrapping' && o.aComposer && auNoir) { const { aComposer: _, ...don } = o; return [{ ...don, objet: { id: auNoir.id } }, { op: 'money', montant: { brass: -auNoir.prix } }]; }
      if (o.op === 'ecouler' && ecoule !== undefined) return { ...o, objet: ecoule };
      if (o.op === 'statusMod' && o.aComposer && sens !== undefined) { const { aComposer: _, ...mod } = o; return sens === 'relever' ? mod : { ...mod, amount: { times: { of: mod.amount, facteur: -1 } }, ...(mod.parDR ? { parDR: { ...mod.parDR, amount: -mod.parDR.amount } } : {}) }; }
      if (o.op === 'identiteDEmprunt' && identite) return { ...o, ...identite };
      if (o.op === 'blessureCritique' && o.severite === 'prixDeLObjet' && objet) return { ...o, severite: objet.prix };
      if (o.op === 'rembourser' && o.montant === undefined && montant !== undefined) return { ...o, montant };
      if (o.op === 'adherer' && !o.etablissement && rejoint?.etablissement !== undefined) return { ...o, etablissement: { lieu: { id: rejoint.lieu }, etablissement: { id: rejoint.etablissement } } };
      if (o.op === 'commanderUnOuvrage' && o.qualities && commande) {
        const { qualities: qualites, ...termes } = o;
        return { ...termes, ouvrage: { id: commande.id, ...(commande.spec === undefined ? {} : { spec: commande.spec }), qualities: [...commande.capacites.map((id) => ({ id })), ...qualites] } };
      }
      if (o.op === 'etablirUnContact' && contact !== undefined) return { ...o, sortes: o.sortes.filter((x) => x === contact) };
      if (o.op !== 'financerUneExpedition' || !o.bornes || montant === undefined) return o;
      const { bornes: _, ...financement } = o;
      return { ...financement, mise: montant };
    });
    return { ...n, effet: { ...n.effet, ...(change && heroVise !== undefined ? { heroId: heroVise } : {}), ops: benediction === undefined ? ops : avecLaBenediction(ops, benediction, dieu) } };
  });
}

/** Refus d'une cible : liste vide (`vide`), ou, la cible choisie (`choisie`), cible hors de la liste (`horsListe`). */
export function refusDeCible(ids: string[], id: string | undefined, vide: RaisonDuRefus, horsListe: RaisonDuRefus, choisie: boolean): RaisonDuRefus | null {
  if (!ids.length) return vide;
  return !choisie || (id != null && ids.includes(id)) ? null : horsListe;
}

/** Ops que pose une RÉUSSITE de l'Activité : celles de son Flow hors des branches d'échec (entrée d'offre), sinon
 *  `reussite` et ses bandes de succès ou sans `on` qu'un succès peut atteindre ; `null` si un résolveur, un fourrage, un ouvrage ou une issue de bataille la résout : son effet ne se lit pas en ops. Lu par le verdict et par l'Activité que la
 *  période compte aux Revenus. CRB 046 l.49 */
export function opsDeReussite(def: ActivityDef): GameOp[] | null {
  if (def.flow) return opsHorsDeLEchec(def.flow);
  const bandes = (def.issues ?? []).filter((b) => b.on === 'reussite' || (b.on == null && (b.drMax == null || b.drMax >= 0)));
  const horsOps = bandes.some((b) => b.battle?.length);
  if (horsOps || ((def.resolver || def.fourrage || def.ouvrage) && !def.issues?.length && !def.reussite?.length)) return null;
  return [...(def.reussite ?? []), ...bandes.flatMap((b) => b.ops ?? [])];
}

/** Les ops des feuilles de `flow` qu'aucune branche d'échec d'un Test ne porte, et celles d'un Test étendu réussi : ce qu'une
 *  réussite peut poser. */
export function opsHorsDeLEchec(flow: Flow): GameOp[] {
  const ops: GameOp[] = [];
  walkFlow(flow, (n, chemin) => {
    if (chemin[chemin.length - 1] === 'echec') return 'ignorer';
    if (n.kind === 'effet' && n.effet.type === 'ops') ops.push(...n.effet.ops);
    if (n.kind === 'effet' && n.effet.type === 'extendedTest') ops.push(...n.effet.reussite ?? []);
  });
  return ops;
}

/** Refus d'une Activité dont la RÉUSSITE, sous la cible choisie, n'aurait rien à changer au héros, ou dont le soin de Blessure
 *  critique, tiré ou non, n'en trouverait aucune (`reussiteSansObjet`, jugée avant le jet). ACE 93 l.15, ADE II 34 l.11 */
export function refusDeReussiteSansObjet(h: Combatant, def: ActivityDef, opts: CiblesChoisies): RaisonDuRefus | null {
  const ctx = { avantLeJet: true, source: { kind: 'activite', id: def.id } } as const;
  const raison = reussiteSansObjet(h, opsCiblees(opsDeReussite(def) ?? [], viseDuTrait(h, opts.traitPsy)), ctx)
    ?? reussiteSansObjet(h, [...opsRetenues(def.flow, (n) => n.op === 'cureCriticalWound')] as unknown as GameOp[], ctx);
  return raison ? { motif: 'reussiteSansObjet', qui: nomDe(h), activite: dataLabel(def.label), sansObjet: raison } : null;
}
