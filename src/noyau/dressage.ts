import { dataLabel } from '../data/schemas/dataLabel';
import { derivedStake } from '../data/schemas/catalogue/enjeuDeCascade';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { ActivityDef } from '../engine/equipageDEtape';
import { isPrayerFamily } from '../engine/combatFeatures/types';
import { catalogueDu } from '../engine/catalogueDu';
import { casterTalents } from '../engine/grimoire';
import { dureeEnJours } from '../engine/clock';
import { groupMatch } from '../engine/groups';
import { entreeDeDonnee, type EntreeDuJournal } from '../engine/journal';
import { hasTalent } from '../engine/canauxDeMagie';
import { estNeeEnPersonnage, possessionLabel, profilDeLaBete, type Possession } from '../engine/possession';
import { peutTenter } from '../engine/skills';
import type { Combatant } from '../engine/types';
import type { CascadeApplier } from './cascade';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import { laBeteHorsRencontre } from './monde/spawn';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { compagnieDeLaPlace, hoteDe, placeDuHeros, possessionLaOuEstLeGroupe } from './compagnies';
import { pushDie } from './etapesSansTest';
import { stepDetail } from './libellesDeJet';
import type { CibleDeDressage } from './verdictsDInterlude/confirmation';
import { effetDeLActivite } from '../engine/effetsDActivite';

export type EtatDesBetes = Pick<Jeu, 'party' | 'compagnies' | 'detenus' | 'compagnieDuGroupe' | 'possessions'>;

type BetePossedee = Extract<Possession, { nature: 'bete' }>;

export const disciplinesDeDressage = (catalogue: Catalogue = catalogueDuProcessus()) =>
  collectionDuCatalogue('traits', catalogue).filter((t) => t.disciplineDeDressage);

/** Une bête aux Traits `acquis` peut-elle apprendre `discipline` : elle ne l'a pas, et a le dressage préalable. AA 68 l.21 */
const sApprend = (discipline: ReturnType<typeof disciplinesDeDressage>[number], acquis: ReadonlySet<string>): boolean =>
  !acquis.has(discipline.id) && (!discipline.prerequisDeDressage || acquis.has(discipline.prerequisDeDressage.id));

/** LDB 09 l.200-204 ; CRB 020 l.61-65 */
export const specialisationDeLaBete = (bete: BetePossedee, catalogue: Catalogue = catalogueDuProcessus()) =>
  'id' in bete.ref
    ? entreeDe('creatures', bete.ref.id, catalogue)?.specialisationDeDressage
    : bete.ref.custom.specialisationDeDressage;

/** Les bêtes du héros `h` là où est le groupe ; sous `auFamilier`, celles dont l'espèce entreprend des Activités
 *  (`activitesDuFamilier`), les familiers créés. VDM 13 l.23-26 ; VDM 83 l.169 */
export function animauxDuHeros(s: EtatDesBetes & Partial<CatalogueDeLaPartie>, h: Pick<Combatant, 'id'>, { auFamilier = false } = {}): BetePossedee[] {
  return s.possessions.filter((p): p is BetePossedee =>
    p.nature === 'bete' && p.ownerId === h.id && possessionLaOuEstLeGroupe(s, p)
    && (!auFamilier || entreeDe('species', p.corps?.species, catalogueDu(s))?.activitesDuFamilier !== undefined));
}

/** Les disciplines que la bête `bete` peut apprendre, outre la discipline `propre` : aucune sans Spécialisation, une discipline
 *  de chasse à ses seules Spécialisations. LDB 85 l.100-118 ; DSLF 126 l.45 */
export function disciplinesLibres(bete: BetePossedee, cat: Catalogue, propre?: string) {
  const spec = specialisationDeLaBete(bete, cat);
  const acquis = new Set(profilDeLaBete(bete, cat).traits.map((t) => t.id));
  return disciplinesDeDressage(cat).filter((t) => sApprend(t, acquis) && (t.id === propre
    || (spec !== undefined && (t.disciplineDeChasse?.specialisations.includes(spec) ?? true))));
}

/** Les bêtes que l'Activité `def` dresse : la Spécialisation de chacune, la voie que son Groupe lui ouvre
 *  (`dresserLaBete.voiesParGroupe`), si le héros y réussit d'office (`dOffice`), et les disciplines qui lui restent, la seule de cette
 *  voie sans Spécialisation, une discipline de chasse à ses seules Spécialisations. LDB 23 l.128 ; LDB 85 l.100-118 ;
 *  CRB 048 l.49 ; CRB 115 l.334-354 ; ADE3 70 l.5 ; DSLF 126 l.45 ; DSLF 127 l.33 */
export function ciblesDeDressage(s: EtatDesBetes, h: Combatant, def: Pick<ActivityDef, 'flow'>, cat: Catalogue = catalogueDuProcessus()) {
  const voiesParGroupe = effetDeLActivite(def, 'dresserLaBete')?.voiesParGroupe;
  return animauxDuHeros(s, h).flatMap((bete) => {
    const spec = specialisationDeLaBete(bete, cat);
    const { groups = [] } = laBeteHorsRencontre(bete, cat);
    const voie = voiesParGroupe?.find((v) => groupMatch(v.groupe.id, groups, cat));
    const libres = disciplinesLibres(bete, cat, voie?.discipline.id);
    const dOffice = !!voie && hasTalent(h, voie.talent.id, cat) && peutTenter(h, { skill: voie.skill }, cat);
    return libres.length === 0 ? [] : [{ bete, spec, voie, dOffice, disciplines: libres }];
  });
}

function disciplineDisponible(s: EtatDesBetes, h: Combatant, { animalUid, disciplineId }: CibleDeDressage, cat: Catalogue = catalogueDuProcessus()) {
  const bete = s.possessions.find((p): p is BetePossedee => p.uid === animalUid && p.nature === 'bete' && !p.destroyed && p.ownerId === h.id);
  const discipline = disciplinesDeDressage(cat).find((d) => d.id === disciplineId);
  return bete && discipline && sApprend(discipline, new Set(profilDeLaBete(bete, cat).traits.map((t) => t.id))) ? { bete, discipline } : undefined;
}

function accorderLaDiscipline(get: Get, bete: BetePossedee, disciplineId: string, valeur?: number): EntreeDuJournal {
  get().apprendreLeTrait(bete.uid, disciplineId, valeur);
  return entreeDeDonnee({ category: 'traits', id: disciplineId }, { nature: 'disciplineApprise', animal: dataLabel(possessionLabel(bete, get().catalogue)) });
}

/** L'harmonie de la bête `uid` avec `avec` recommence après la semaine d'Activité de `jours` jours, encore due (jours
 *  négatifs, `harmoniserLesBetes`). ADE3 70 l.7, l.17 */
export function devoirLaSemaine(set: Set, uid: string, avec: string, jours: number): void {
  set((s) => ({ possessions: s.possessions.map((p) => (p.uid === uid && p.nature === 'bete' ? { ...p, harmonie: { avec, jours: -jours } } : p)) }));
}

/** La discipline que la bête du héros apprend, son dé de bonus ouvert dans la fenêtre `purpose`. LDB 23 l.128 ; LDB 85 l.106 ;
 *  CRB 048 l.49 ; CRB 115 l.338 ; ADE3 69 l.13. `duree` : les jours de l'Activité qui l'apprend, dus avant l'harmonie
 *  dont la discipline est le prérequis (`harmoniserLesBetes`). ADE3 70 l.7 */
export function resoudreLeDressage(get: Get, set: Set, heros: Combatant, cible: CibleDeDressage, purpose: Parameters<typeof pushDie>[2], duree = 0): EntreeDuJournal[] {
  const choix = disciplineDisponible(get(), heros, cible, get().catalogue);
  if (!choix) return [];
  const { bete, discipline } = choix;
  const cat = get().catalogue;
  const { groups = [] } = laBeteHorsRencontre(bete, cat);
  if (duree > 0 && collectionDuCatalogue('traits', cat).some(({ harmonie }) => harmonie?.prerequis.id === discipline.id && groupMatch(harmonie.groupe.id, groups, cat))) {
    devoirLaSemaine(set, bete.uid, heros.id, duree);
  }
  const bonus = discipline.bonusDeCaracteristiqueAppris;
  if (!bonus) return [accorderLaDiscipline(get, bete, discipline.id)];
  pushDie(set, {
    id: 'bonus-de-dressage', kind: 'bonusDeDressage', actorId: heros.id,
    label: stepDetail(dataLabel(discipline.label), dataLabel(possessionLabel(bete, cat))),
    spec: Object.values(bonus)[0],
    stake: derivedStake({ kind: 'trait', id: discipline.id }, cat),
    meta: { apprentissageDeDressage: cible },
  }, purpose);
  return [];
}

export const appliquerLeBonusDeDressage: CascadeApplier = (get, _set, step, heros) => {
  const cible = step.meta?.apprentissageDeDressage;
  const valeur = step.de?.result?.total;
  if (!heros || heros.dead || !cible || valeur === undefined) return;
  const choix = disciplineDisponible(get(), heros, cible, get().catalogue);
  if (!choix?.discipline.bonusDeCaracteristiqueAppris) return;
  return { applique: [accorderLaDiscipline(get, choix.bete, choix.discipline.id, valeur)] };
};

/** La bête est-elle remisée à un lieu, elle ou l'hôte qui la porte ? */
function remisee(s: Parameters<typeof hoteDe>[1], p: Possession): boolean {
  const hote = hoteDe(p, s);
  return hote ? remisee(s, hote) : p.location.kind === 'au-lieu';
}

/** Un jour de plus passé par chaque bête auprès de son propriétaire lanceur de Sorts, pour le Trait que l'harmonie lui
 *  apprend (`harmonie` du Trait) : au dernier jour elle l'apprend, et son harmonie reste acquise à ce propriétaire ;
 *  avant, une séparation l'efface, et un autre propriétaire la recommence. La semaine de l'Activité (jours négatifs,
 *  `devoirLaSemaine`) passe d'abord, bête séparée ou non. Une bête née en Personnage n'en compte plus. Rend ce qui
 *  s'écrit au journal, par propriétaire. ADE3 70 l.7, l.17, l.21 */
export function harmoniserLesBetes(get: Get, set: Set): { entree: EntreeDuJournal; actorId: string }[] {
  const s = get();
  const cat = s.catalogue;
  const betes = s.possessions.filter((p): p is BetePossedee => p.nature === 'bete' && !p.destroyed && !estNeeEnPersonnage(p));
  if (!betes.length) return [];
  const parHarmonie = collectionDuCatalogue('traits', cat).flatMap((t) => (t.harmonie ? [{ id: t.id, ...t.harmonie, jours: dureeEnJours(t.harmonie.duration, cat) }] : []));
  return betes.flatMap((bete) => {
    const { groups = [] } = laBeteHorsRencontre(bete, cat);
    const trait = parHarmonie.find((t) => groupMatch(t.groupe.id, groups, cat));
    if (!trait) return [];
    const traits = profilDeLaBete(bete, cat).traits;
    const due = Math.min(0, bete.harmonie?.jours ?? 0);
    const acquise = due || (bete.harmonie?.avec === bete.ownerId ? bete.harmonie.jours : 0);
    if (acquise >= trait.jours) return [];
    const place = placeDuHeros(s, bete.ownerId);
    const ensemble = !!place && !place.heros.dead
      && possessionLaOuEstLeGroupe(s, bete, compagnieDeLaPlace(s, place)) && !remisee(s, bete)
      && casterTalents(place.heros, cat).some((c) => !isPrayerFamily(c.kind))
      && traits.some((t) => t.id === trait.prerequis.id);
    if (!ensemble && !bete.harmonie) return [];
    const harmonie = ensemble || due < 0 ? { avec: bete.ownerId, jours: acquise + 1 } : undefined;
    set((avant) => ({ possessions: avant.possessions.map((p) => (p.uid === bete.uid && p.nature === 'bete' ? { ...p, harmonie } : p)) }));
    if (harmonie?.jours !== trait.jours || traits.some((t) => t.id === trait.id)) return [];
    return [{ entree: accorderLaDiscipline(get, bete, trait.id), actorId: bete.ownerId }];
  });
}
