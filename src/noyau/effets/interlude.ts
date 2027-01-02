/** Les Effets de l'entre-deux-aventures (`EFFETS_D_INTERLUDE`) : chacun lit l'Activité que son porteur pratique et ce qu'il y a
 *  composé (`PorteurDuFlow.composition`). LDB 23 l.5 */
import { libelleEffet } from '../../data/schemas/defs-scenes/effets';
import type { Effect } from '../../data/schemas/defs-scenes/effets';
import type { EffetDInterlude } from '../../data/schemas/defs-scenes/effetsDInterlude';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { collectionDuCatalogue, entreeDe } from '../../data/schemas/catalogue/catalogue';
import { idDObjet } from '../../data/schemas/catalogue/objets';
import { graviteSchema } from '../../data/schemas/grammaire/justice';
import { activityById } from '../../engine/activities';
import { joursParSemaine } from '../../engine/clock';
import type { Combatant } from '../../engine/types';
import type { EntreeDuJournal, SourceDuFait } from '../../engine/journal';
import { garanti } from '../../lib/garanti';
import { tableTotale } from '../../lib/tableTotale';
import { touchActors } from '../combatOrParty';
import { resoudreLeDressage } from '../dressage';
import { ouvrirLEvasion } from '../evasionFlow';
import { avancerLaFaveur } from '../favorFlow';
import { payerLAmende } from '../justiceFlow';
import { commanderLArticle } from '../interlude/commande';
import { apprendreEnVain, apprendreLeTalent, maitriserLArme, sEntrainer } from '../interlude/entrainement';
import { apprendreDeLObjet, seMeprendre, subirLEnergieEtudiee } from '../interlude/etude';
import { planifierLInvention, reparerLArmure } from '../interlude/ouvrages';
import { mecenatPayout, toucherLesRevenus } from '../interlude/revenus';
import { porteurParId } from '../monde/combatants';
import { noterALInterlude } from '../opsDIntermede';
import { entrerDansLaCarriere} from '../partyFlow';
import { ouvrirLeRituel } from '../rituelFlow';
import type { CompositionDActivite } from '../verdictsDInterlude/composition';
import type { CiblesChoisies } from '../verdictsDInterlude/cibles';
import type { EffectEnv } from './environnement';
import type { EffectHandler, EffectRefIssue } from './contratDesEffets';
import { sansRefus } from './refus';
import type { EffectHandlerMap } from './semis';
import type { ActivityDef } from '../../engine/equipageDEtape';
import { accueilDuMonde } from '../sequenceOuverte';
import { ouvrirAuSlotLibre } from '../piloteDeCascade';
import { jouerAchatDeProgression } from '../progressionDuHeros';

/** Ce que lit un Effet d'interlude : le héros qui pratique l'Activité, elle, ses choix, et leur provenance au journal. */
interface Pratique { h: Combatant; def: ActivityDef; composition: CompositionDActivite; cibles: CiblesChoisies; source: SourceDuFait }

function pratiqueDe({ get, porteurId, activite, composition }: EffectEnv): Pratique {
  const def = garanti(activite === undefined ? undefined : activityById(activite, get().catalogue), 'activite', 'Activité qui joue l’Effet');
  const h = garanti(porteurId === undefined ? undefined : porteurParId(get(), porteurId), def.id, 'héros qui pratique l’Activité');
  const composee = garanti(composition, def.id, 'composition de l’Activité');
  return { h, def, composition: composee, cibles: composee.cibles, source: { entite: { kind: 'activite', id: def.id } } };
}

/** Dit au journal ce qu'un Effet vient de faire de la fiche du héros. */
function dire({ get, set }: EffectEnv, lignes: EntreeDuJournal[]): void {
  set(touchActors(get()));
  for (const l of lignes) get().ecrireAuJournal(l);
}

function horsDUneActivite(): EffectRefIssue[] {
  return [{ level: 'error', message: 'Effet d’une Activité d’interlude : une scène ne le joue pas.' }];
}

/** La facette commune des Effets d'interlude, au libellé de leur type. */
function effet<T extends EffetDInterlude>(type: T['type'], icon: EffectHandler['icon'], make: (cat: Catalogue) => T, apply: (e: T, p: Pratique, env: EffectEnv) => void): EffectHandler<T> {
  return {
    group: 'Activités', label: libelleEffet(type), icon, make, refusDOuverture: () => sansRefus(), refs: horsDUneActivite,
    apply: (e, env) => apply(e, pratiqueDe(env), env),
  };
}
type Variante<K extends EffetDInterlude['type']> = Extract<Effect, { type: K }>;

/** Les handlers des Effets d'interlude, au registre des Effets (`EFFECT_HANDLERS`). */
export function handlersDInterlude(): Pick<EffectHandlerMap, EffetDInterlude['type']> {
  return {
    revenus: effet<Variante<'revenus'>>('revenus', 'ressource/bourse', () => ({ type: 'revenus', pct: 100 }),
      (e, { h, def, cibles }, { get, set, issue }) => toucherLesRevenus(get, set, h, e, cibles, issue, def.id)),
    apprendreLeTalent: effet<Variante<'apprendreLeTalent'>>('apprendreLeTalent', 'scenario/maitre', () => ({ type: 'apprendreLeTalent' }),
      ({ enVain }, { h, cibles, source }, env) => dire(env, (enVain ? apprendreEnVain : apprendreLeTalent)(env.get, env.set, h, garanti(cibles.talentId, h.id, 'Talent composé'), source))),
    sEntrainer: effet<Variante<'sEntrainer'>>('sEntrainer', 'scenario/entrainement', () => ({ type: 'sEntrainer' }),
      (_e, { h, composition, source }, { get, set }) => sEntrainer(get, set, h, garanti(composition.entrainement, h.id, 'Entraînement composé'), source)),
    identifierLObjet: effet<Variante<'identifierLObjet'>>('identifierLObjet', 'navigation/identifier', () => ({ type: 'identifierLObjet', apprend: 'visible' }),
      ({ apprend }, { h, cibles, source }, env) => dire(env, apprendreDeLObjet(env.get, h, garanti(cibles.itemUid, h.id, 'objet étudié'), apprend, source))),
    seMeprendre: effet<Variante<'seMeprendre'>>('seMeprendre', 'navigation/identifier', () => ({ type: 'seMeprendre', soupcons: 1 }),
      ({ soupcons }, { h, def, cibles }, env) => dire(env, seMeprendre(env.get, env.set, h, { objet: garanti(cibles.itemUid, h.id, 'objet étudié'), activite: { kind: 'activite', id: def.id }, nombre: soupcons, soupcons: [] }))),
    subirLEnergieEtudiee: effet<Variante<'subirLEnergieEtudiee'>>('subirLEnergieEtudiee', 'magie/composante', () => ({ type: 'subirLEnergieEtudiee' }),
      (_e, { h, cibles }, env) => dire(env, subirLEnergieEtudiee(env.get, env.set, h, cibles))),
    maitriserLArme: effet<Variante<'maitriserLArme'>>('maitriserLArme', 'expedition/entrainement', () => ({ type: 'maitriserLArme' }),
      (_e, { h, cibles, source }, env) => dire(env, maitriserLArme(env.set, h, garanti(cibles.itemUid, h.id, 'arme à maîtriser'), source))),
    memoriserLeSort: effet<Variante<'memoriserLeSort'>>('memoriserLeSort', 'navigation/memoriser', () => ({ type: 'memoriserLeSort', remiseParDR: 100 }),
      ({ remiseParDR }, { h, cibles }, { get, set, issue }) => void jouerAchatDeProgression(get, set, { verbe: 'acheterLeSort', args: [h.id, garanti(cibles.spellId, h.id, 'Sort à mémoriser')] }, { discountXp: Math.max(0, issue?.sl ?? 0) * remiseParDR })),
    dresserLaBete: effet<Variante<'dresserLaBete'>>('dresserLaBete', 'scenario/bestiaire', () => ({ type: 'dresserLaBete' }),
      (_e, { h, cibles }, env) => {
        const cible = { animalUid: garanti(cibles.animalUid, h.id, 'animal à dresser'), disciplineId: garanti(cibles.disciplineId, h.id, 'discipline à apprendre') };
        ouvrirAuSlotLibre(env.get, env.set, () => dire(env, resoudreLeDressage(env.get, env.set, h, cible, accueilDuMonde, joursParSemaine(env.get().catalogue))));
      }),
    reparerLArmure: effet<Variante<'reparerLArmure'>>('reparerLArmure', 'objet/armure', () => ({ type: 'reparerLArmure' }),
      (_e, { h, cibles, source }, env) => dire(env, reparerLArmure(env.get, h, garanti(cibles.itemUid, h.id, 'armure à réparer'), env.issue?.sl ?? 0, source))),
    planifierLInvention: effet<Variante<'planifierLInvention'>>('planifierLInvention', 'navigation/atelier', (cat) => {
      const [trapping] = collectionDuCatalogue('trappings', cat);
      return { type: 'planifierLInvention', recettes: { [trapping.id]: [trapping.id, trapping.id] }, difficulteDeConstruction: 'intermediaire', materiaux: 1, commande: 1 };
    }, ({ difficulteDeConstruction }, { h, def, composition }, env) => dire(env, planifierLInvention(env.get, h, def.id, garanti(idDObjet(composition.ouvrage, env.get().catalogue), h.id, 'invention composée'), difficulteDeConstruction, env.issue))),
    rendreLeMecenat: effet<Variante<'rendreLeMecenat'>>('rendreLeMecenat', 'marchand/pieces', () => ({ type: 'rendreLeMecenat', pct: 100 }),
      ({ pct }, { h, cibles, source }, env) => {
        dire(env, mecenatPayout(env.get, env.set, h, garanti(cibles.depotId, h.id, 'dépôt de Mécénat'), pct, source));
        noterALInterlude(env.get, env.set, h.id, () => ({ aBanque: true }));
      }),
    accomplirLeRituel: effet<Variante<'accomplirLeRituel'>>('accomplirLeRituel', 'magie/composante', () => ({ type: 'accomplirLeRituel' }),
      (_e, { h, def, cibles }, { get, set }) => ouvrirLeRituel(get, set, h, garanti(entreeDe('spells', cibles.spellId, get().catalogue), h.id, 'Rituel composé'), { activite: def.id, cibleId: cibles.animalUid })),
    sEvader: effet<Variante<'sEvader'>>('sEvader', 'scenario/piege', () => ({
      type: 'sEvader', test: { characteristic: 'agilite', difficulty: 'intermediaire' }, table: { id: '' as Variante<'sEvader'>['table']['id'] }, captif: { id: '' as Variante<'sEvader'>['captif']['id'] }, tentativesMax: 1,
      difficulties: tableTotale(graviteSchema.options, () => 'intermediaire'), drCible: tableTotale(graviteSchema.options, () => 1),
    }),
    (_e, { h, def }, { get }) => ouvrirLEvasion(get, h.id, def)),
    payerLAmende: effet<Variante<'payerLAmende'>>('payerLAmende', 'ressource/bourse', () => ({ type: 'payerLAmende' }),
      (_e, { h }, { get, set }) => payerLAmende(get, set, h.id)),
    passerCommande: effet<Variante<'passerCommande'>>('passerCommande', 'marchand/marche-conclu', () => ({ type: 'passerCommande' }),
      (_e, { h, composition, source }, env) => dire(env, commanderLArticle(env.get, env.set, h, garanti(composition.article, h.id, 'article commandé'), source))),
    acquitterLaFaveur: effet<Variante<'acquitterLaFaveur'>>('acquitterLaFaveur', 'marchand/marche-conclu', () => ({ type: 'acquitterLaFaveur' }),
      (_e, { h, composition }, { get, set }) => avancerLaFaveur(get, set, h.id, garanti(composition.faveur, h.id, 'Faveur à acquitter'))),
    changerDeCarriere: effet<Variante<'changerDeCarriere'>>('changerDeCarriere', 'scenario/opera', () => ({ type: 'changerDeCarriere', porte: 'carriere' }),
      (_e, { h, composition }, { get, set }) => {
        const { career, level, alternatif, parActivite } = garanti(composition.carriere, h.id, 'Carrière composée');
        entrerDansLaCarriere(get, set, h.id, career, level, alternatif, parActivite);
      }),
  };
}
