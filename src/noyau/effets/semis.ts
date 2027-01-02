import { labelEmplacement, herosALEmplacement } from '../monde/acteurDeScene';
import type { ActeurDeScene } from '../../data/schemas/defs-scenes/communs';
import { viseUnGibier } from '../../engine/postesDEtape';
import { GENRE_DU_HEROS } from '../../lib/idDeHerosDuRoster';
import { collectionDuCatalogue, entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { Effect } from '../../data/schemas/defs-scenes/effets';
import type { Jeu } from '../etat';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import type { Get, Set as SetFn } from '../flowTypes';
import { recruterLeHeros } from '../compositionDuGroupe';
import type { OptionsDeRecrutement } from '../compositionDuGroupe';
import { engagementDeLExpert } from '../creation/engagement';
import type { PersonneAEngager } from '../creation/engagement';
import { accueilDuGroupe } from '../accueil';
import type { Combatant } from '../../engine/types';
import { catalogueDu } from '../../engine/catalogueDu';
import { bordQuiSepare } from '../monde/shipPostes';
import { verdictApprentissage } from '../../engine/grimoire';
import { acteurOuPnjDeScene } from '../monde/sceneNpc';
import { peutTenter, refusNePeutTenter } from '../../engine/skills';
import type { IdDeCompagnie } from '../designations';
import { combatantsWithinRadius } from '../monde/combatGeometry';
import { stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { premierOffert } from '../../data/schemas/catalogue/semences';
import { actorIn, ecrireActeur } from '../monde/combatants';
import { garanti } from '../../lib/garanti';
import { dataLabel } from '../../data/schemas/dataLabel';
import { nomDe } from '../../engine/nom';
import { membreParId } from '../compagnies';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import type { EffectHandler, SpellData } from './contratDesEffets';
import { choisirHeros } from './environnement';

export const creatureSemee = (cat: Catalogue) =>
  premierOffert(collectionDuCatalogue('creatures', cat), 'Créature semée par un effet neuf');

export const personneSemee = (cat: Catalogue): PersonneAEngager =>
  ({ profil: { id: creatureSemee(cat) }, carriere: { id: premierOffert(collectionDuCatalogue('careers', cat), 'Carrière semée par un effet neuf') }, niveau: 1 });

/** Un engagé l'est à gages. LDB 75 l.5 ; CRB 101 l.13 */
export const A_GAGES: OptionsDeRecrutement = { aGages: true };
/** Le personnage de la scène s'engage à gages, ou sans eux (`sansGages`). PUR. MyEdO/game#7939 */
export const auxConditionsDe = ({ sansGages }: { sansGages?: true }): OptionsDeRecrutement => (sansGages ? {} : A_GAGES);

/** Engage à gages, dans la compagnie `compagnie`, l'expert que connaît le héros `heroId`, sous l'id qu'il garde d'un
 *  engagement à l'autre (`ExpertConnu.engage`). LDB 75 l.5-7 ; CRB 101 l.13 */
export function engagerLExpert(get: Get, set: SetFn, heroId: string, compagnie: IdDeCompagnie | undefined): void {
  const s = get();
  const connu = garanti(membreParId(s, heroId)?.expertConnu, heroId, 'expert connu');
  const expert = { ...connu, engage: connu.engage ?? s.forgerUnId(GENRE_DU_HEROS) };
  if (recruterLeHeros(get, set, engagementDeLExpert(expert, s.catalogue), compagnie, A_GAGES)) set(ecrireActeur(get(), heroId, (h) => ({ ...h, expertConnu: expert })));
}

export const gabaritSeme = (cat: Catalogue) =>
  premierOffert(collectionDuCatalogue('creatureTemplates', cat), 'Gabarit de créature semé par un effet neuf');

export const sequelleSemee = (cat: Catalogue) =>
  premierOffert(collectionDuCatalogue('traumas', cat), 'Séquelle semée par un effet neuf');

export const gardeSemee = (cat: Catalogue) =>
  premierOffert(collectionDuCatalogue('activities', cat).filter((a) => a.defense || a.poursuite), 'Garde semée par un effet neuf');

export const chasseSemee = (cat: Catalogue) =>
  premierOffert(collectionDuCatalogue('activities', cat).filter(viseUnGibier), 'Chasse semée par un effet neuf');

export const enjeuDuTestEtendu = (cat: Catalogue) => ({ key: stakeRef('flux', 'test-etendu', undefined, cat).key });

/** Mappe chaque `type` d'Effet à son handler narrowé — garantit l'EXHAUSTIVITÉ (tsc échoue si un type
 *  manque) ET le typage par variante de `apply`/`make`/`refs`. */
export type EffectHandlerMap = {
  [K in Effect['type']]: EffectHandler<Extract<Effect, { type: K }>>;
};

/** L'apprenti du sort de l'effet `learnSpell` (`verdictApprentissage`), ou la raison qu'il n'y en ait pas ; `null` sans
 *  sort au catalogue. LDB 46 l.14-20 ; PUR. */
export function apprentiDuSort(s: Jeu & Partial<CatalogueDeLaPartie>, porteurId: string | undefined, e: Extract<Effect, { type: 'learnSpell' }>): { sp: SpellData; who: Combatant } | { refus: RaisonDuRefus } | null {
  const cat = catalogueDu(s);
  const sp = entreeDe('spells', e.spell.id, cat);
  if (!sp) return null;
  const who = choisirHeros(s, porteurId, e.heroId, (heros) => heros.findIndex((h) => verdictApprentissage(h, sp, cat) === 'eligible'));
  if (!who) return { refus: e.heroId ? { motif: 'herosInconnu', id: e.heroId } : { motif: 'sansApprenti', sort: { id: sp.id } } };
  const verdict = verdictApprentissage(who, sp, cat);
  if (verdict === 'eligible') return { sp, who };
  return { refus: { motif: verdict === 'dejaConnu' ? 'sortDejaConnu' : 'sortInapprenable', qui: nomDe(who), sort: { id: sp.id } } };
}

/** Les cibles du souffle `e` dans le disque (`combatantsWithinRadius`) : en combat par position de chaque
 *  combattant ; hors combat, le groupe entier est à partyPos. PUR. */
export function ciblesDuSouffle(s: Jeu & Partial<CatalogueDeLaPartie>, e: Extract<Effect, { type: 'zoneBlast' }>): Combatant[] {
  const pp = s.partyPos;
  // Hors combat : on positionne virtuellement les héros à partyPos pour la géométrie d'aire partagée.
  const pool: Combatant[] = s.battle ? s.battle.combatants : s.party.filter((c) => c.camp === 'groupe').map((c) => ({ ...c, pos: pp }));
  // `Effect.zoneBlast.center` n'authore que `{x,y}` (pas d'étage éditable) — hors combat, le pool
  // entier est virtuellement à `pp` (ligne ci-dessus) : le centre du souffle DOIT porter le même
  // étage que `pp`, sinon le défaut z-aware de `combatantsWithinRadius` (`center.z ?? 0`) exclut
  // le groupe dès que `pp.z` n'est pas 0 (bombe posée à l'étage, #opera). En combat, le centre
  // reste tel qu'authoré (les combattants réels portent chacun leur propre étage).
  const center = s.battle ? e.center : { ...e.center, z: pp.z };
  return combatantsWithinRadius(s.scene, center, 0, e.radius, pool, (c) => !c.dead && !bordQuiSepare(pool, undefined, c, catalogueDu(s)), undefined, catalogueDu(s));
}

/** Le héros de l'effet `inflictDisease` porte-t-il déjà la maladie ? */
export const porteLaMaladie = (h: Combatant, disease: string): boolean => (h.diseases ?? []).some((d) => d.id === disease);

/** Le lanceur — le héros de son rang, un acteur en jeu ou le PNJ de scène hors rencontre (`acteurOuPnjDeScene`) —, le sort et la cible de
 *  l'effet `castSpell`, ou la raison qui l'empêche. PUR. */
export function lancerDeLEffet(s: Jeu & Partial<CatalogueDeLaPartie>, e: Extract<Effect, { type: 'castSpell' }>): { caster: Combatant; spell: SpellData; target: Combatant } | { refus: RaisonDuRefus } {
  const nomme = (a: ActeurDeScene): string => (a.kind === 'groupe' ? labelEmplacement(a.rang) : a.entityId.id);
  const caster = e.caster.kind === 'groupe' ? herosALEmplacement(s.party, e.caster) : acteurOuPnjDeScene(s, e.caster.entityId.id, accueilDuGroupe(s));
  if (!caster) return { refus: { motif: 'lanceurAbsent', id: nomme(e.caster) } };
  const { target: vise = e.caster } = e;
  const target = vise.kind === 'groupe' ? herosALEmplacement(s.party, vise) : vise.entityId.id === caster.id ? caster : actorIn(s, vise.entityId.id);
  if (!target) return { refus: { motif: 'cibleAbsente', id: nomme(vise) } };
  const cat = catalogueDu(s);
  const spell = entreeDe('spells', e.spell.id, cat);
  if (!spell) return { refus: { motif: 'sortAbsent', id: e.spell.id } };
  if (!peutTenter(caster, {}, cat)) return { refus: refusNePeutTenter(caster, { action: dataLabel(spell.label) }, cat) };
  return { caster, spell, target };
}
