import { herosDeLInterlude } from './compagnies';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { dataLabel } from '../data/schemas/dataLabel';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { estSpecialisable } from '../data/schemas/catalogue/ids';
import { refCouvre } from '../data/schemas/grammaire/ref';
import { entreeDeDonnee, type EntreeDuJournal } from '../engine/journal';
import { betesQuiPeuventLePorter, mountProfileForCreature, type MountInjury } from '../engine/mountTravel';
import { type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';
import type { OpDeFamille } from '../engine/famillesDOps';
import { possessionLabel, type Possession } from '../engine/possession';
import { peutTenter, refusNePeutTenter } from '../engine/skills';
import { rangeeDeVoyage } from '../engine/travelTables';
import type { Combatant } from '../engine/types';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { pushStep, type CascadeApplier } from './cascade';
import { purposeDeLaCascadeEnCours } from './sequenceOuverte';
import { positionDuGroupe } from './compagnies';
import { animauxDuHeros, specialisationDeLaBete, type EtatDesBetes } from './dressage';
import type { Get, Set } from './flowTypes';
import { detruireLaPossession, sansLOrdre } from './possessionsFlow';
import { choiceStep, idDansLaSequence, monoStep } from './rollSeam';
import { stepDetail } from './libellesDeJet';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

type IncidentDeBete = Extract<OpDeFamille<'bete'>, { op: 'incidentDeBete' }>;
type SequelleDeMonte = Extract<OpDeFamille<'bete'>, { op: 'sequelleDeMonte' }>;
type Bete = Extract<Possession, { nature: 'bete' }>;

/** Les bêtes du héros que vise l'incident, restreintes à la bête liée `bete` quand la liste en porte une. LDB 22 l.24,
 *  l.103 ; LDB 09 l.200-204 */
function betesVisees(s: EtatDesBetes, heros: Combatant, incident: IncidentDeBete, bete: string | undefined, cat: Catalogue = catalogueDuProcessus()): Bete[] {
  const betes = animauxDuHeros(s, heros).filter((b) => bete === undefined || b.uid === bete);
  if (incident.target === 'animal') return betes;
  return betesQuiPeuventLePorter(heros, betes, cat).filter((b) =>
    refCouvre(incident.skill, { id: incident.skill.id, spec: specialisationDeLaBete(b, cat) }),
  );
}

/** Le Test de l'incident pour la bête `bete` : une Compétence à Spécialisations nommée sans elle prend celle de la bête.
 *  LDB 09 l.200 */
function testDeLaBete(get: Get, heros: Combatant, incident: IncidentDeBete, rangee: string, bete: Bete) {
  const cat = get().catalogue;
  const spec = incident.skill.spec ?? (estSpecialisable('skill', incident.skill.id, cat) ? specialisationDeLaBete(bete, cat) : undefined);
  const test = { skill: { id: incident.skill.id, ...(spec ? { spec } : {}) } };
  return monoStep({
    id: idDansLaSequence(get, 'test-de-bete', purposeDeLaCascadeEnCours(get())),
    kind: 'testDeBete',
    label: stepDetail(dataLabel(refLabel('effectTableRows', { id: rangee }, undefined, cat)), dataLabel(possessionLabel(bete, cat))),
    actor: heros,
    difficulty: incident.difficulty,
    ligne: { test, ...(peutTenter(heros, test, cat) ? {} : { refus: refusNePeutTenter(heros, test, cat) }) },
    stake: combatStakeRef('rangee-test', { entryId: rangee }, cat),
    meta: { incidentDeBete: [incident], rangeeDeLIncident: rangee, beteLiee: bete.uid },
  }, cat);
}

/** LDB 22 l.24, l.103. L'op de la rangée vise une bête réellement possédée et présente, la bête liée s'il en est une ;
 *  ses étapes rejoignent la séquence en cours. */
function ouvrirLIncidentDeBete(get: Get, set: Set, heros: Combatant, incident: IncidentDeBete, rangee: string, bete: string | undefined): void {
  const betes = betesVisees(get(), heros, incident, bete, get().catalogue);
  const [premiere] = betes;
  if (!premiere) return;
  if (betes.length === 1) {
    pushStep(set, () => testDeLaBete(get, heros, incident, rangee, premiere), purposeDeLaCascadeEnCours);
    return;
  }
  pushStep(set, (i) => choiceStep({
    id: 'choix-de-bete-' + heros.id + '-' + i,
    kind: 'choixDeBete',
    actorId: heros.id,
    label: t('step.choisirUneBete'),
    options: betes.map((b) => ({ key: b.uid, label: dataLabel(possessionLabel(b, get().catalogue)) })),
    defaultChoice: premiere.uid,
    stakeRule: { category: 'effectTableRows', id: rangee },
    meta: { incidentDeBete: [incident], rangeeDeLIncident: rangee },
  }), purposeDeLaCascadeEnCours);
}

/** La bête `p` porte la séquelle de l'Incident de monte `incident`, à la suite de celles qu'elle a ; rien quand elle la porte
 *  déjà. Une séquelle dont le forçage coûte fait tomber l'ordre de la forcer. EDOC 043 l.22-39 */
export function poserLaSequelle(get: Get, set: Set, p: Bete, incident: MountInjury): EntreeDuJournal[] {
  if (p.mountInjuries?.includes(incident)) return [];
  const redemande = !!rangeeDeVoyage('monte', incident, get().catalogue)?.mount?.siForcee;
  set({ possessions: get().possessions.map((x) => (x.uid === p.uid && x.nature === 'bete' ? { ...x, mountInjuries: [...(x.mountInjuries ?? []), incident], ...(redemande && { forcage: sansLOrdre(x.forcage) }) } : x)) });
  return [entreeDeDonnee({ category: 'effectTableRows', id: incident }, { nature: 'sequelleDeMonte', animal: dataLabel(possessionLabel(p, get().catalogue)) })];
}

/** La séquelle de monte `o` posée sur la bête liée `bete` quand son profil est celui d'une monture ; sinon rien. Sans bête liée, l'op n'a pas d'objet : elle crie. EDOC 043 l.22-39 */
function subirLaSequelle(get: Get, set: Set, o: SequelleDeMonte, bete: string | undefined): EntreeDuJournal[] {
  if (bete === undefined) throw new Error(t('bete.sequelleSansBete'));
  const cat = get().catalogue;
  const p = get().possessions.find((x): x is Bete => x.uid === bete && x.nature === 'bete');
  if (!p || !('id' in p.ref) || !mountProfileForCreature(p.ref.id, cat)) return [];
  return poserLaSequelle(get, set, p, o.incident.id);
}

/** Joue l'op de la bête `o` pour les héros `heroIds`, sur la bête liée `bete` quand la liste en porte une : l'incident
 *  ouvre le Test de chaque héros sous la rangée `source`, la séquelle se pose sur la bête liée. LDB 22 l.24, l.103 ;
 *  EDOC 043 l.22-39 */
export function jouerLOpDeLaBete(get: Get, set: Set, o: OpDeFamille<'bete'>, heroIds: readonly string[], source: string | undefined, bete: string | undefined): EntreeDuJournal[] {
  if (o.op === 'sequelleDeMonte') return subirLaSequelle(get, set, o, bete);
  const rangee = garanti(source, o.op, 'rangée de l’incident');
  for (const heros of herosDeLInterlude(get()).filter((h) => !h.dead && heroIds.includes(h.id))) ouvrirLIncidentDeBete(get, set, heros, o, rangee, bete);
  return [];
}

const ligneDeConvalescence = (rangee: string, bete: Bete, cat: Catalogue, guerie?: true): EntreeDuJournal =>
  entreeDeDonnee({ category: 'effectTableRows', id: rangee }, { nature: 'beteConvalescente', animal: dataLabel(possessionLabel(bete, cat)), ...(guerie && { guerie }) });

/** La bête `bete` reste au lieu du groupe, convalescente de la rangée `rangee` ; hors d'un lieu de la carte, elle suit son propriétaire. LSS 41 l.45 */
function garderLaBeteMalade(get: Get, set: Set, bete: Bete, rangee: string): EntreeDuJournal[] {
  const lieu = positionDuGroupe(get())?.lieu;
  if (!lieu) return [];
  set({ possessions: get().possessions.map((p) => (p.uid === bete.uid && p.nature === 'bete' ? { ...p, convalescente: rangee, location: { kind: 'au-lieu', ref: { lieu } } } : p)) });
  return [ligneDeConvalescence(rangee, bete, get().catalogue)];
}

/** Rend à leur propriétaire, à l'ouverture de l'intermède, les bêtes convalescentes des héros du groupe, celle d'une Entreprise où elle est. LSS 41 l.45 ; ADE3 09 l.27 */
export function rendreLesBetesGueries(get: Get, set: Set): EntreeDuJournal[] {
  const { party, possessions, catalogue } = get();
  const lignes: EntreeDuJournal[] = [];
  const rendues = possessions.map((p): Possession => {
    if (p.nature !== 'bete' || p.convalescente === undefined || p.destroyed || !party.some((h) => h.id === p.ownerId)) return p;
    const { convalescente, ...guerie } = p;
    lignes.push(ligneDeConvalescence(convalescente, p, catalogue, true));
    return p.bien ? guerie : { ...guerie, location: { kind: 'avec-son-proprietaire' } };
  });
  if (lignes.length) set({ possessions: rendues });
  return lignes;
}

export const appliquerLeChoixDeBete: CascadeApplier = (get, _set, step, heros) => {
  const incident = step.meta?.incidentDeBete?.[0];
  const rangee = step.meta?.rangeeDeLIncident;
  if (!heros || !incident || !rangee) return;
  const bete = betesVisees(get(), heros, incident, undefined, get().catalogue).find((b) => b.uid === step.chosen);
  const test = bete && testDeLaBete(get, heros, incident, rangee, bete);
  if (test) return { insert: [test] };
};

export const appliquerLeTestDeBete: CascadeApplier = (get, set, step, heros) => {
  const incident = step.meta?.incidentDeBete?.[0];
  const rangee = step.meta?.rangeeDeLIncident;
  if (!heros || !incident || !rangee || !step.result) return;
  const bete = betesVisees(get(), heros, incident, step.meta?.beteLiee, get().catalogue)[0];
  if (!bete) return;
  if (step.result.success) return incident.convalescence && { applique: garderLaBeteMalade(get, set, bete, rangee) };
  // LDB 22 l.24 ; EDOC 054 l.54
  return { applique: detruireLaPossession(get, set, bete.uid, { libelle: refLabel('effectTableRows', { id: rangee }, undefined, catalogueDu(get())) }, incident.deces && { genre: incident.deces }) };
};
