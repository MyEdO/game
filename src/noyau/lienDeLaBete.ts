/**
 * LE LIEN d'une bête possédée à son maître — l'op `lierLaBete` : les choix de sa naissance, posés à son maître, puis sa
 * naissance en Personnage (`naitreEnPersonnage`) et le Trait du lien ; l'op `naitreLeFamilier` : la Possession du familier
 * créé, les Points que lui cède son maître, puis la même naissance ; l'op `desapprendreLeTrait` : un Trait appris perdu.
 * ADE3 68 l.5-41 ; ADE3 70 l.11-21 ; VDM 12 l.147-173 ; VDM 83 l.25-65 ; #7465
 */
import { dataLabel } from '../data/schemas/dataLabel';
import { libelleDeValeur } from '../data/schemas/grammaire/meta';
import { reserveVarieeSchema } from '../data/schemas/grammaire/mecanique/valeursDOp';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { effectTableDie, findEffectTableById } from '../data/schemas/catalogue/effectTables';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import { parseRefKey } from '../engine/careerSlots';
import { joursParSemaine } from '../engine/clock';
import { entreeDeConsequencePerdue, entreeDeDonnee, type EntreeDuJournal } from '../engine/journal';
import {
  AUCUNE_ARME,
  choixDesEmplacements,
  choixProposes,
  emplacementDeNaissance,
  naitreEnPersonnage,
  RESERVES_CEDEES,
  type ChoixDeNaissance,
} from '../engine/naissanceDuFamilier';
import { damageString } from '../engine/items/arme';
import { removeActiveEffects, sortirDeLaRencontre } from '../engine/conditions';
import { entreeDeFait, faitDePossession } from '../engine/faits';
import { carryOverState } from '../engine/persistence';
import { effetAgissant } from '../engine/suspension';
import { nomDe, nomOuAbsence } from '../engine/nom';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from '../engine/ops/contexte';
import { ecrireLeCorpsDeLaBete, encDePortage, idDuCatalogue, possessionLabel, type Possession } from '../engine/possession';
import { sizeFromTraits, type SizeCategory } from '../engine/size';
import { valeurDeLaReserve, varierLIndice } from '../engine/talentEffects';
import type { Combatant } from '../engine/types';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import type { CascadeApplier } from './cascade';
import { revealPurpose } from './effets/journal';
import { devoirLaSemaine } from './dressage';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import { bulkCarriers, persistCarriersCargo } from './carriers';
import { removeEntities } from './combatPlacement';
import { membreParId } from './compagnies';
import { lotDeLObjet, patchDuTransfert } from './monde/carrier';
import { ecrireActeur, inBattleId } from './monde/combatants';
import { ouvrirLesNaissancesPuis } from './naissances';
import type { CascadeStep } from './pendings/cascade';
import type { Cloture } from './pendings/cloture';
import type { NaissanceEnCours } from './pendings/incantation';
import { apprendreLeTrait, desapprendreLeTrait, detruireLaPossession, inscrireLaPossession } from './possessionsFlow';
import { choiceStep, idDansLaSequence, openSequence, sourceAuxFaces, sourceDeLaGraine, type ChoiceSpec } from './rollSeam';
import { tenuParUnHumain } from './sieges';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { sizeCategorySchema } from '../data/schemas/grammaire/valeurs/profil';

type Bete = Possession & { nature: 'bete' };

const beteVivante = (s: Pick<Jeu, 'possessions'>, uid: string): Bete | undefined =>
  s.possessions.find((p): p is Bete => p.uid === uid && p.nature === 'bete' && !p.destroyed);

const ficheDe = (bete: Bete): string => garanti(idDuCatalogue(bete), bete.uid, 'fiche de la bête');

const maitreDe = (s: Jeu, bete: Bete): Combatant => garanti(membreParId(s, bete.ownerId), bete.ownerId, 'maître de la bête');

/** Fait tomber les dés de la naissance en Personnage de `bete` aux `choix`, sous sa `naissance`, les Points de son maître
 *  reçus, puis la fait naître à leurs faces (clôture `naitreEnPersonnage`). #7589 */
function naitre(get: Get, set: Set, naissance: NaissanceEnCours, choisis: ChoixDeNaissance): EntreeDuJournal[] {
  const choix = { ...choisis, ...(naissance.recus ? { recus: naissance.recus } : {}) };
  ouvrirLesNaissancesPuis(get, set, { naissance, choix }, { verbe: 'naitreEnPersonnage', naissance, choix });
  return [];
}

/** La bête et son maître, s'ils vivent encore. ADE3 70 l.47 */
function beteEtMaitre(get: Get, uid: string): Bete | undefined {
  const bete = beteVivante(get(), uid);
  const maitre = bete && membreParId(get(), bete.ownerId);
  return maitre && !maitre.dead ? bete : undefined;
}

/** La bête née en Personnage aux dés tombés `faces` : un animal apprend le Trait de son lien, son harmonie accomplie. Rend
 *  l'entrée qui le dit. */
function poserLeNouveauNe(get: Get, set: Set, bete: Bete, { naissance: { trait, creation }, choix, faces }: Extract<Cloture, { verbe: 'naitreEnPersonnage' }>): EntreeDuJournal {
  const cat = get().catalogue;
  const { harmonie: _accomplie, ...nee } = naitreEnPersonnage(bete, choix, sourceAuxFaces(new Map(Object.entries(faces))).des, cat, creation);
  set((s) => ({ possessions: s.possessions.map((p) => (p.uid === bete.uid ? nee : p)) }));
  const animal = dataLabel(possessionLabel(bete, cat));
  const maitre = nomOuAbsence(membreParId(get(), bete.ownerId), 'heros', bete.ownerId);
  const caracteristiques = garanti(nee.charsRolled, bete.uid, 'Caractéristiques de naissance');
  if (trait === undefined) {
    return entreeDeDonnee({ category: 'creatures', id: ficheDe(bete) }, { nature: 'familierCree', animal, maitre, caracteristiques });
  }
  apprendreLeTrait(get, set, bete.uid, trait);
  return entreeDeDonnee({ category: 'traits', id: trait }, { nature: 'beteLiee', animal, maitre, caracteristiques });
}

/** La règle qui encadre les choix de `naissance` : le Trait du lien, ou la fiche du familier créé. */
const regleDe = (bete: Bete, { trait }: NaissanceEnCours): { category: string; id: string } =>
  (trait !== undefined ? { category: 'traits', id: trait } : { category: 'creatures', id: ficheDe(bete) });

/** Pose au maître de `bete` un choix de sa naissance, à la suite de la séquence en vol (`revealPurpose`), sinon dans la sienne. */
function poserLeChoix(get: Get, set: Set, bete: Bete, naissance: NaissanceEnCours, spec: Pick<ChoiceSpec, 'kind' | 'label' | 'options' | 'defaultChoice'>): void {
  const purpose = revealPurpose('sequence', false)(get());
  const step = choiceStep({
    ...spec, id: idDansLaSequence(get, `${spec.kind}-${bete.uid}`, purpose), actorId: bete.ownerId, icon: 'mecanique/invocation',
    stakeRule: regleDe(bete, naissance), meta: { naissance, differeLaSuite: true },
  });
  if (step) openSequence(get, set, { title: t('step.naissanceDuFamilier', { animal: dataLabel(possessionLabel(bete, get().catalogue)) }), icon: 'mecanique/invocation', purpose, steps: [step] });
}

const nommer = (categorie: 'skills' | 'talents', refs: readonly RefDesignee[], cat: Catalogue): string =>
  refs.map((r) => refLabel(categorie, r, undefined, cat)).join(', ');

/** Le premier choix : garder ce que propose `choixProposes`, ou choisir. ADE3 68 l.41 ; VDM 83 l.65, l.138 */
function proposerLaNaissance(get: Get, set: Set, bete: Bete, naissance: NaissanceEnCours): void {
  const cat = get().catalogue;
  const { plus5, plus3, talents, armes } = choixProposes(bete, cat, naissance.creation);
  poserLeChoix(get, set, bete, naissance, {
    kind: 'naissanceDuFamilier', label: t('step.naissanceDuFamilier', { animal: dataLabel(possessionLabel(bete, cat)) }), defaultChoice: 'garder',
    options: [
      {
        key: 'garder', label: t('opt.naissance.garder'),
        detail: t('opt.naissance.garder.detail', {
          plus5: nommer('skills', plus5, cat), plus3: nommer('skills', plus3, cat), talents: nommer('talents', talents, cat),
          armes: armes?.length ? t('opt.naissance.garder.armes', { armes: armes.map((id) => refLabel('trappings', { id }, undefined, cat)).join(', ') }) : '',
        }),
      },
      { key: 'choisir', label: t('opt.naissance.choisir') },
    ],
  });
}

/** L'option d'arme `cle` : son nom, puis son Groupe et ses Dégâts. VDM 83 l.138 */
function optionDArme(cle: string, cat: Catalogue): ChoiceSpec['options'][number] {
  if (cle === AUCUNE_ARME) return { key: cle, label: t('opt.naissance.aucuneArme') };
  const arme = garanti(entreeDe('trappings', cle, cat), cle, 'arme offerte');
  return {
    key: cle, label: dataLabel(arme.label),
    detail: t('opt.naissance.arme.detail', { groupe: refLabel('weaponGroups', garanti(arme.subType, cle, 'Groupe de l’arme'), undefined, cat), degats: damageString(garanti(arme.damage, cle, 'Dégâts de l’arme')) }),
  };
}

/** Le choix du prochain emplacement de `naissance`, ou, tous pris, la naissance. ADE3 68 l.33-41 */
function choisirOuNaitre(get: Get, set: Set, bete: Bete, naissance: NaissanceEnCours): EntreeDuJournal[] {
  const cat = get().catalogue;
  const { pris, creation } = naissance;
  const suivant = emplacementDeNaissance(bete, pris, cat, creation);
  if (!suivant) return naitre(get, set, naissance, choixDesEmplacements(bete, pris, cat, creation));
  const { emplacement, options, defaut } = suivant;
  const libelle = (cle: string): string => (emplacement === 'taille' ? libelleDeValeur(sizeCategorySchema, cle as SizeCategory)
    : refLabel(emplacement === 'talents' ? 'talents' : 'skills', parseRefKey(cle), undefined, cat));
  poserLeChoix(get, set, bete, naissance, {
    kind: 'choixDeNaissance', label: t(`step.choixDeNaissance.${emplacement}`, { animal: dataLabel(possessionLabel(bete, cat)) }),
    options: options.map((key) => (emplacement === 'armes' ? optionDArme(key, cat) : { key, label: dataLabel(libelle(key)) })), defaultChoice: defaut,
  });
  return [];
}

/** Les dons d'un Point : la réserve du maître qui le perd, celle du familier qui le reçoit. VDM 83 l.61 */
const DONS = RESERVES_CEDEES.flatMap((de) => RESERVES_CEDEES.map((vers) => ({ cle: `${de}-${vers}`, de, vers })));

/** Le maître de `bete` lui cède un Point de plus, tant qu'il lui en reste, ou s'arrête là. Après la création : un Rituel
 *  manqué n'en coûte aucun (maison). VDM 83 l.61 */
function proposerUnPoint(get: Get, set: Set, bete: Bete, naissance: NaissanceEnCours): void {
  const maitre = maitreDe(get(), bete);
  poserLeChoix(get, set, bete, naissance, {
    kind: 'cederAuFamilier', label: t('step.cederAuFamilier', { animal: dataLabel(possessionLabel(bete, get().catalogue)) }), defaultChoice: 'rien',
    options: [{ key: 'rien', label: t('opt.cederAuFamilier.rien') }, ...DONS.map(({ cle, de, vers }) => {
      const stock = valeurDeLaReserve(maitre, de);
      return {
        key: cle, label: t('opt.cederAuFamilier.ceder', { de: libelleDeValeur(reserveVarieeSchema, de), vers: libelleDeValeur(reserveVarieeSchema, vers) }),
        ...(stock < 1 ? { refus: { motif: 'reserveInsuffisante' as const, qui: nomDe(maitre), reserve: de, n: 1, stock } } : {}),
      };
    })],
  });
}

/** Le maître de `bete` perd pour toujours le Point du don `cle`, que `naissance` retient pour elle, ou ne cède plus rien
 *  (`rien`). VDM 83 l.61 */
function cederUnPoint(get: Get, set: Set, bete: Bete, naissance: NaissanceEnCours, cle: string | undefined): EntreeDuJournal[] {
  const { catalogue, forgerUnId } = get();
  const don = DONS.find((d) => d.cle === cle);
  if (!don) {
    proposerLaNaissance(get, set, bete, naissance);
    return [];
  }
  const maitre = structuredClone(maitreDe(get(), bete));
  const faits = applyOps(maitre, [{ op: 'gainResource', resource: don.de, amount: -1 }], {
    idNeuf: forgerUnId, auteurId: null, catalogue, source: { kind: 'creature', id: ficheDe(bete) },
  });
  set((s) => ecrireActeur(s, maitre.id, (c) => {
    const cedant = structuredClone(c);
    varierLIndice(cedant, don.de, -1, catalogue);
    return cedant;
  }));
  proposerUnPoint(get, set, bete, { ...naissance, recus: { ...naissance.recus, [don.vers]: (naissance.recus?.[don.vers] ?? 0) + 1 } });
  return faits;
}

/** Crée le familier de `maitre`, avec lui, sans objet offert ; sa Taille du Rituel prime sur celle de sa fiche, ses autres
 *  Traits lui sont acquis, et sa personnalité se tire à la graine de la partie. VDM 12 l.147-173 ; VDM 82 l.47-63 ; VDM 83 l.61-65 */
function creer(get: Get, set: Set, maitre: Combatant, { creation }: Extract<GameOp, { op: 'naitreLeFamilier' }>): EntreeDuJournal[] {
  const { creature, domain: domaine, traits } = garanti(creation, maitre.id, 'création du familier');
  const taille = sizeFromTraits(traits);
  const portes = traits.filter((x) => !sizeFromTraits([x]));
  const personnalite = entreeDe('domains', domaine.id, get().catalogue)?.tables?.personnaliteDuFamilier;
  const uid = inscrireLaPossession(get, set, {
    nature: 'bete', ownerId: maitre.id, location: { kind: 'avec-son-proprietaire' }, items: [], ref: { id: creature.id },
    creation: {
      domaine: domaine.id,
      ...(personnalite ? { personnalite: sourceDeLaGraine(`${personnalite}/${get().suiteDesBrouillons.graine}/${get().possessions.length}`)(effectTableDie(personnalite, get().catalogue), dataLabel(findEffectTableById(personnalite, get().catalogue).label)) } : {}),
    },
    ...(portes.length ? {
      learnedTraits: portes.map((x) => x.id),
      valeursDesTraitsAppris: Object.fromEntries(portes.flatMap((x) => (typeof x.value === 'number' ? [[x.id, x.value]] : []))),
    } : {}),
  });
  const bete = garanti(beteVivante(get(), uid), uid, 'familier créé');
  const naissance: NaissanceEnCours = { bete: uid, pris: [], creation: { domaine: domaine.id, ...(taille ? { taille } : {}) } };
  if (!tenuParUnHumain(get(), maitre.id)) return naitre(get, set, naissance, choixProposes(bete, get().catalogue, naissance.creation));
  proposerUnPoint(get, set, bete, naissance);
  return [];
}

/** Emmène avec son lanceur chaque bête de `sorties` qu'un Sort a mise à porter (op `allegeance.portage`) et qui n'est encore à
 *  personne : une possession, sous son corps au sortir de la rencontre, ou dès le Sort hors combat. Rend ses entrées et les ids emmenés. ADE3 34 l.29 */
export function emmenerLesBetesDeCharge(get: Get, set: Set, sorties: readonly Combatant[]): { emmenees: string[]; applique: EntreeDuJournal[] } {
  const emmenees: string[] = [];
  const applique: EntreeDuJournal[] = [];
  for (const c of sorties) {
    const { catalogue, scene, party, possessions } = get();
    const profil = scene?.entities.find((e) => e.id === c.id)?.statblock;
    const ref = c.creatureId ? { id: c.creatureId } : profil && { custom: profil };
    const conducteur = effetAgissant(c, 'allegeance')?.allegeance?.conducteur;
    const maitre = party.find((h) => h.id === conducteur && !h.dead);
    if (encDePortage(c) === undefined || c.dead || !ref || !maitre || possessions.some((p) => p.uid === c.id)) continue;
    const uid = inscrireLaPossession(get, set, { nature: 'bete', ownerId: maitre.id, location: { kind: 'avec-son-proprietaire' }, items: [], ref, label: nomDe(c) });
    set((s) => ({ possessions: s.possessions.map((p) => (p.uid === uid && p.nature === 'bete' ? ecrireLeCorpsDeLaBete(p, { ...c, ...carryOverState(c, [], catalogue) }, catalogue) : p)) }));
    emmenees.push(c.id);
    applique.push(entreeDeFait(maitre, faitDePossession(maitre, { possession: { id: uid, nom: nomDe(c) } }, 1)));
  }
  return { emmenees, applique };
}

/** Rend à la vie sauvage les bêtes de charge `betes` : leurs objets à leur maître, leur vrac à un autre porteur du groupe ; sans
 *  autre porteur, celle qui tient du vrac reste. ADE3 34 l.29 */
function libererLesBetesDeCharge(get: Get, set: Set, betes: readonly Possession[]): EntreeDuJournal[] {
  return betes.flatMap((p) => {
    const { catalogue } = get();
    const autre = bulkCarriers(get(), catalogue).find((x) => x.id !== p.uid);
    if (p.cargo?.length && !autre) return [];
    if (p.cargo?.length && autre) set((s) => persistCarriersCargo(s, [{ carrierId: autre.id, cargo: [...autre.cargo, ...p.cargo!] }, { carrierId: p.uid, cargo: [] }]));
    const racines = p.items.filter((i) => i.inside === undefined);
    const { patch, faits } = patchDuTransfert(get(), racines.map((i) => ({ de: p.uid, vers: p.ownerId, lot: lotDeLObjet(p.items, i.uid) })), catalogue, { libelle: t('bourse.source.chargeDeLaBete') });
    set(patch);
    const engagee = inBattleId(get().battle, p.uid);
    const sortie: EntreeDuJournal[] = [];
    if (engagee) sortirDeLaRencontre(engagee, 'finDInvocation', null, sortie, catalogue);
    return [...faits, ...sortie, ...detruireLaPossession(get, set, p.uid, { libelle: t('tf.beteRendueALaNature') })];
  });
}

const betesDeCharge = (s: Pick<Jeu, 'possessions'>, siennes: (p: Bete) => boolean): Bete[] =>
  s.possessions.filter((p): p is Bete => p.nature === 'bete' && !p.destroyed && encDePortage(p.corps) !== undefined && siennes(p));

/** Le voyage du groupe fini, ses bêtes de charge repartent (`libererLesBetesDeCharge`). ADE3 34 l.29 */
export const finirLePortage = (get: Get, set: Set): EntreeDuJournal[] =>
  libererLesBetesDeCharge(get, set, betesDeCharge(get(), (p) => get().party.some((h) => h.id === p.ownerId)));

/** Une bête à la fois : `cible` mise à porter par `lanceur`, celles qu'il tenait repartent, possédées ou de la rencontre.
 *  ADE3 34 l.29 */
function neTenirQuUneBeteDeCharge(get: Get, set: Set, cible: Combatant, lanceur: string): EntreeDuJournal[] {
  const lignes = libererLesBetesDeCharge(get, set, betesDeCharge(get(), (p) => p.ownerId === lanceur && p.uid !== cible.id));
  for (const c of get().battle?.combatants ?? []) {
    const tenue = c.id !== cible.id && encDePortage(c) !== undefined ? c.activeEffects?.find((e) => e.allegeance?.conducteur === lanceur) : undefined;
    if (tenue) removeActiveEffects(c, (e) => e.sourceSpellId === tenue.sourceSpellId && e.spell?.casterId === lanceur, lignes, get().catalogue);
  }
  return lignes;
}

/** Branche les ops de la bête possédée (`OpsCtx.onBetePossedee`) : un maître que tient un siège choisit sa naissance, un autre
 *  garde les choix proposés. Un Trait que l'harmonie apprend, perdu entre deux aventures, attend la semaine de l'Activité
 *  (`devoirLaSemaine`). ADE3 70 l.17 */
export function crochetDuLien(get: Get, set: Set): Required<Pick<OpsCtx, 'onBetePossedee'>> {
  return {
    onBetePossedee: (cible, op, ctx) => {
      if (op.op === 'allegeance') {
        const reparties = neTenirQuUneBeteDeCharge(get, set, cible, garanti(ctx.caster, cible.id, 'lanceur du portage').id);
        if (get().battle) return reparties;
        const { emmenees, applique } = emmenerLesBetesDeCharge(get, set, [cible]);
        removeEntities(get, set, emmenees);
        return [...reparties, ...applique];
      }
      if (op.op === 'naitreLeFamilier') return creer(get, set, cible, op);
      const bete = beteVivante(get(), cible.id);
      if (!bete) return [];
      const { catalogue } = get();
      if (op.op === 'desapprendreLeTrait') {
        if (!bete.learnedTraits?.includes(op.trait.id)) return [];
        desapprendreLeTrait(get, set, bete.uid, op.trait.id);
        if (get().interlude && entreeDe('traits', op.trait.id, catalogue)?.harmonie) devoirLaSemaine(set, bete.uid, bete.ownerId, joursParSemaine(catalogue));
        return [entreeDeDonnee({ category: 'traits', id: op.trait.id }, { nature: 'disciplinePerdue', animal: dataLabel(possessionLabel(bete, catalogue)) })];
      }
      const naissance: NaissanceEnCours = { bete: bete.uid, pris: [], trait: op.trait.id };
      if (!tenuParUnHumain(get(), bete.ownerId)) return naitre(get, set, naissance, choixProposes(bete, catalogue));
      proposerLaNaissance(get, set, bete, naissance);
      return [];
    },
  };
}

/** Joue un choix de naissance sur sa bête (`beteEtMaitre`). */
const surLaBete = (jouer: (get: Get, set: Set, bete: Bete, naissance: NaissanceEnCours, step: CascadeStep) => EntreeDuJournal[]): CascadeApplier => (get, set, step) => {
  const naissance = garanti(step.meta?.naissance, step.id, 'naissance en cours');
  const bete = beteEtMaitre(get, naissance.bete);
  return { applique: bete ? jouer(get, set, bete, naissance, step) : [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
};

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['cederAuFamilier', 'naissanceDuFamilier', 'choixDeNaissance'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    cederAuFamilier: surLaBete((get, set, bete, naissance, step) => cederUnPoint(get, set, bete, naissance, step.chosen)),
    naissanceDuFamilier: surLaBete((get, set, bete, naissance, step) => (step.chosen === 'choisir'
      ? choisirOuNaitre(get, set, bete, naissance)
      : naitre(get, set, naissance, choixProposes(bete, get().catalogue, naissance.creation)))),
    choixDeNaissance: surLaBete((get, set, bete, naissance, step) =>
      choisirOuNaitre(get, set, bete, { ...naissance, pris: [...naissance.pris, garanti(step.chosen, step.id, 'choix de naissance')] })),
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  clotures: {
    naitreEnPersonnage: (get, set, fin) => {
      const bete = beteEtMaitre(get, fin.naissance.bete);
      if (bete) get().ecrireAuJournal(poserLeNouveauNe(get, set, bete, fin));
    },
  },
} satisfies FragmentDeTables;
