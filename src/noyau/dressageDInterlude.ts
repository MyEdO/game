import { dataLabel, derivedStake } from '../data';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { entreeDeDonnee, type EntreeDuJournal } from '../engine/journal';
import { possessionLabel, profilDeLaBete, type Possession } from '../engine/possession';
import type { Combatant } from '../engine/types';
import type { CascadeApplier } from './cascade';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import { possessionLaOuEstLeGroupe } from './compagnies';
import { pushDie, stepDetail } from './rollSeam';
import type { CibleDeDressage } from './verdictsDInterlude';

export type EtatDesBetesDInterlude = Pick<Jeu, 'party' | 'compagnies' | 'detenus' | 'compagnieDuGroupe' | 'possessions'>;

type BetePossedee = Extract<Possession, { nature: 'bete' }>;

export const disciplinesDeDressage = (catalogue: Catalogue = catalogueDuProcessus()) =>
  collectionDuCatalogue('traits', catalogue).filter((t) => t.disciplineDeDressage);

/** LDB 09 l.200-204 ; CRB 020 l.61-65 */
export const specialisationDeLaBete = (bete: BetePossedee, catalogue: Catalogue = catalogueDuProcessus()) =>
  'id' in bete.ref
    ? entreeDe('creatures', bete.ref.id, catalogue)?.specialisationDeDressage
    : bete.ref.custom.specialisationDeDressage;

export function animauxDuHeros(s: EtatDesBetesDInterlude, h: Pick<Combatant, 'id'>): BetePossedee[] {
  return s.possessions.filter((p): p is BetePossedee =>
    p.nature === 'bete' && p.ownerId === h.id && possessionLaOuEstLeGroupe(s, p));
}

/** LDB 23 l.130 ; LDB 85 l.100-118 ; CRB 048 l.49 ; CRB 115 l.334-354 */
export function ciblesDeDressage(s: EtatDesBetesDInterlude, h: Pick<Combatant, 'id'>) {
  const cat = catalogueDuProcessus();
  const disciplines = disciplinesDeDressage(cat);
  return animauxDuHeros(s, h).flatMap((bete) => {
    const spec = specialisationDeLaBete(bete, cat);
    if (!spec) return [];
    const acquis = new Set(profilDeLaBete(bete, cat).traits.map((t) => t.id));
    const libres = disciplines.filter((t) => !acquis.has(t.id));
    return libres.length === 0 ? [] : [{ bete, spec, disciplines: libres }];
  });
}

function disciplineDisponible(s: EtatDesBetesDInterlude, h: Combatant, { animalUid, disciplineId }: CibleDeDressage) {
  const animal = ciblesDeDressage(s, h).find((x) => x.bete.uid === animalUid);
  const discipline = animal?.disciplines.find((d) => d.id === disciplineId);
  return animal && discipline ? { bete: animal.bete, discipline } : undefined;
}

function accorderLaDiscipline(get: Get, bete: BetePossedee, disciplineId: string, valeur?: number): EntreeDuJournal {
  get().apprendreLeTrait(bete.uid, disciplineId, valeur);
  return entreeDeDonnee({ category: 'traits', id: disciplineId }, { nature: 'disciplineApprise', animal: dataLabel(possessionLabel(bete)) });
}

/** LDB 23 l.130 ; LDB 85 l.106 ; CRB 048 l.49 ; CRB 115 l.338 */
export function resoudreLeDressage(get: Get, set: Set, heros: Combatant, cible: CibleDeDressage): EntreeDuJournal[] {
  const choix = disciplineDisponible(get(), heros, cible);
  if (!choix) return [];
  const { bete, discipline } = choix;
  const bonus = discipline.bonusDeCaracteristiqueAppris;
  if (!bonus) return [accorderLaDiscipline(get, bete, discipline.id)];
  pushDie(set, {
    id: 'bonus-de-dressage', kind: 'bonusDeDressage', actorId: heros.id,
    label: stepDetail(dataLabel(discipline.label), dataLabel(possessionLabel(bete))),
    spec: Object.values(bonus)[0],
    stake: derivedStake({ kind: 'trait', id: discipline.id }),
    meta: { apprentissageDeDressage: cible },
  }, 'interlude');
  return [];
}

export const appliquerLeBonusDeDressage: CascadeApplier = (get, _set, step, heros) => {
  const cible = step.meta?.apprentissageDeDressage;
  const valeur = step.de?.result?.total;
  if (!heros || heros.dead || !cible || valeur === undefined) return;
  const choix = disciplineDisponible(get(), heros, cible);
  if (!choix?.discipline.bonusDeCaracteristiqueAppris) return;
  return { applique: [accorderLaDiscipline(get, choix.bete, choix.discipline.id, valeur)] };
};
