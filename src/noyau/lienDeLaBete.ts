/**
 * LE LIEN d'une bête possédée à son maître — l'op `lierLaBete` : les choix de sa naissance, posés à son maître, puis sa
 * naissance en Personnage (`naitreEnPersonnage`) et le Trait du lien ; l'op `desapprendreLeTrait` : un Trait appris perdu.
 * ADE3 68 l.5-41 ; ADE3 70 l.11-23 ; #7465
 */
import { dataLabel } from '../data/schemas/dataLabel';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import { parseRefKey } from '../engine/careerSlots';
import { joursParSemaine } from '../engine/clock';
import { entreeDeConsequencePerdue, entreeDeDonnee, type EntreeDuJournal } from '../engine/journal';
import { choixDesEmplacements, choixProposes, emplacementDeNaissance, naitreEnPersonnage, type ChoixDeNaissance } from '../engine/naissanceDuFamilier';
import { nomOuAbsence } from '../engine/nom';
import type { OpsCtx } from '../engine/ops';
import { possessionLabel, type Possession } from '../engine/possession';
import { SIZE_LABEL, type SizeCategory } from '../engine/size';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { battleRng } from './battleRng';
import { pushStep, type CascadeApplier } from './cascade';
import { revealPurpose } from './combatEffects';
import { devoirLaSemaine } from './dressageDInterlude';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import { membreParId } from './compagnies';
import type { CascadeStep, NaissanceEnCours } from './pendings';
import { apprendreLeTrait, desapprendreLeTrait } from './possessionsFlow';
import { choiceStep, type ChoiceSpec } from './rollSeam';
import { tenuParUnHumain } from './sieges';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';

type Bete = Possession & { nature: 'bete' };

const beteVivante = (s: Pick<Jeu, 'possessions'>, uid: string): Bete | undefined =>
  s.possessions.find((p): p is Bete => p.uid === uid && p.nature === 'bete' && !p.destroyed);

/** La bête `bete` naît en Personnage aux `choix` et apprend `trait`, son harmonie accomplie ; rend l'entrée qui le dit. */
function lier(get: Get, set: Set, bete: Bete, trait: string, choix: ChoixDeNaissance): EntreeDuJournal[] {
  const cat = get().catalogue;
  const { harmonie: _accomplie, ...nee } = naitreEnPersonnage(bete, choix, battleRng(), cat);
  set((s) => ({ possessions: s.possessions.map((p) => (p.uid === bete.uid ? nee : p)) }));
  apprendreLeTrait(get, set, bete.uid, trait);
  return [entreeDeDonnee({ category: 'traits', id: trait }, {
    nature: 'beteLiee', animal: dataLabel(possessionLabel(bete, cat)), maitre: nomOuAbsence(membreParId(get(), bete.ownerId), 'heros', bete.ownerId),
    caracteristiques: garanti(nee.charsRolled, bete.uid, 'Caractéristiques de naissance'),
  })];
}

/** Pose au maître de `bete` un choix de sa naissance. */
function poserLeChoix(set: Set, bete: Bete, naissance: NaissanceEnCours, spec: Pick<ChoiceSpec, 'kind' | 'label' | 'options' | 'defaultChoice'>): void {
  pushStep(set, (i) => choiceStep({
    ...spec, id: `${spec.kind}-${bete.uid}-${i}`, actorId: bete.ownerId, icon: 'mecanique/invocation',
    stakeRule: { category: 'traits', id: naissance.trait }, meta: { naissance, differeLaSuite: true },
  }), revealPurpose('sequence', false));
}

const nommer = (categorie: 'skills' | 'talents', refs: readonly RefDesignee[], cat: Catalogue): string =>
  refs.map((r) => refLabel(categorie, r, undefined, cat)).join(', ');

/** Le premier choix : garder ce que propose `choixProposes`, ou choisir. ADE3 68 l.41 */
function proposerLaNaissance(set: Set, bete: Bete, trait: string, cat: Catalogue): void {
  const { plus5, plus3, talents } = choixProposes(bete, cat);
  poserLeChoix(set, bete, { bete: bete.uid, trait, pris: [] }, {
    kind: 'naissanceDuFamilier', label: t('step.naissanceDuFamilier', { animal: dataLabel(possessionLabel(bete, cat)) }), defaultChoice: 'garder',
    options: [
      {
        key: 'garder', label: t('opt.naissance.garder'),
        detail: t('opt.naissance.garder.detail', { plus5: nommer('skills', plus5, cat), plus3: nommer('skills', plus3, cat), talents: nommer('talents', talents, cat) }),
      },
      { key: 'choisir', label: t('opt.naissance.choisir') },
    ],
  });
}

/** Le choix du prochain emplacement de `naissance`, ou, tous pris, le lien. ADE3 68 l.33-41 */
function choisirOuLier(get: Get, set: Set, bete: Bete, naissance: NaissanceEnCours): EntreeDuJournal[] {
  const cat = get().catalogue;
  const suivant = emplacementDeNaissance(bete, naissance.pris, cat);
  if (!suivant) return lier(get, set, bete, naissance.trait, choixDesEmplacements(naissance.pris));
  const { emplacement, options, defaut } = suivant;
  const libelle = (cle: string): string => (emplacement === 'taille' ? SIZE_LABEL[cle as SizeCategory]
    : refLabel(emplacement === 'talents' ? 'talents' : 'skills', parseRefKey(cle), undefined, cat));
  poserLeChoix(set, bete, naissance, {
    kind: 'choixDeNaissance', label: t(`step.choixDeNaissance.${emplacement}`, { animal: dataLabel(possessionLabel(bete, cat)) }),
    options: options.map((key) => ({ key, label: dataLabel(libelle(key)) })), defaultChoice: defaut,
  });
  return [];
}

/** Branche les ops de la bête visée (`OpsCtx.onTraitDeBete`) : un maître que tient un siège choisit sa naissance, un autre
 *  garde les choix proposés. Un Trait que l'harmonie apprend, perdu entre deux aventures, attend la semaine de l'Activité
 *  (`devoirLaSemaine`). ADE3 70 l.19 */
export function crochetDuLien(get: Get, set: Set): Required<Pick<OpsCtx, 'onTraitDeBete'>> {
  return {
    onTraitDeBete: (cible, op) => {
      const bete = beteVivante(get(), cible.id);
      if (!bete) return [];
      const { catalogue } = get();
      if (op.op === 'desapprendreLeTrait') {
        if (!bete.learnedTraits?.includes(op.trait.id)) return [];
        desapprendreLeTrait(get, set, bete.uid, op.trait.id);
        if (get().interlude && entreeDe('traits', op.trait.id, catalogue)?.harmonie) devoirLaSemaine(set, bete.uid, bete.ownerId, joursParSemaine(catalogue));
        return [entreeDeDonnee({ category: 'traits', id: op.trait.id }, { nature: 'disciplinePerdue', animal: dataLabel(possessionLabel(bete, catalogue)) })];
      }
      if (!tenuParUnHumain(get(), bete.ownerId)) return lier(get, set, bete, op.trait.id, choixProposes(bete, catalogue));
      proposerLaNaissance(set, bete, op.trait.id, catalogue);
      return [];
    },
  };
}

/** Joue un choix de naissance sur sa bête, si elle et son maître vivent encore. ADE3 70 l.49 */
const surLaBete = (jouer: (get: Get, set: Set, bete: Bete, naissance: NaissanceEnCours, step: CascadeStep) => EntreeDuJournal[]): CascadeApplier => (get, set, step) => {
  const naissance = garanti(step.meta?.naissance, step.id, 'naissance en cours');
  const bete = beteVivante(get(), naissance.bete);
  const maitre = bete && membreParId(get(), bete.ownerId);
  return { applique: bete && maitre && !maitre.dead ? jouer(get, set, bete, naissance, step) : [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
};

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['naissanceDuFamilier', 'choixDeNaissance'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    naissanceDuFamilier: surLaBete((get, set, bete, naissance, step) => (step.chosen === 'choisir'
      ? choisirOuLier(get, set, bete, naissance)
      : lier(get, set, bete, naissance.trait, choixProposes(bete, get().catalogue)))),
    choixDeNaissance: surLaBete((get, set, bete, naissance, step) =>
      choisirOuLier(get, set, bete, { ...naissance, pris: [...naissance.pris, garanti(step.chosen, step.id, 'choix de naissance')] })),
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
