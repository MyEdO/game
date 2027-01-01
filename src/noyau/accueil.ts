/** L'accueil du groupe dans l'établissement de sa scène, et ce que refusent ses gens à qui ils haïssent. GMB 33 l.19-43 ;
 *  LDB 21 l.39 ; #7489 */
import { conditionGating } from '../engine/porteeDUnTest';
import type { Combatant } from '../engine/types';
import { findEffectTableById } from '../data/schemas/catalogue/effectTables';
import { refLabel, sourceRefLabel } from '../data/schemas/catalogue/libelles';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { catalogueDu } from '../engine/catalogueDu';
import { evalCondition } from '../engine/conditionsDuFlux';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { groupesDe } from '../engine/groups';
import { nomDe } from '../engine/nom';
import { maxBy } from '../engine/pick';
import { libelleDePsy } from '../engine/psych/ciblage';
import { sourceCombattant } from '../engine/psychology';
import { TALENT_D_ETIQUETTE } from '../engine/ruleRefs';
import { oublie } from '../engine/engagement';
import { psychologieQuiInterdit } from '../engine/skills';
import { identitesDEmprunt } from '../engine/social';
import { effectiveTalents } from '../engine/talentsPossedes';
import type { NomDeDonnee, PlayerText } from '../i18n/playerText';
import { ccDuTesteur, conditionCtxDe, type EtatDesConditions } from './bourseFlow';
import { entiteInterlocutrice, sceneDeLInterlocuteur } from './dialogue';
import type { EtatDeJeu, Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { accueilDuVisiteur, estDesGensDuLieu, tableDAccueil, type AccueilDuGroupe } from './monde/accueil';
import { ficheDuPnjDeScene, type EtatDesFichesDePnj } from './monde/sceneNpc';
import { sceneOuLOnEntre } from './monde/registreDesScenes';
import { etablissementDeLaScene, regionsDe, type PlaceService } from './worldMap';

/** L'accueil du groupe dans l'établissement de la scène lue : chaque héros vivant qu'on n'y connaît pas
 *  (`PlaceService.habitue`, jugée sur lui seul). `null` quand la scène n'est pas celle du groupe, ou d'un établissement à
 *  Échelon. PUR. GMB 33 l.23-25, l.35 ; LDB 10 l.568 */
export function accueilDuGroupe(s: EtatDesConditions): AccueilDuGroupe | null {
  const lieu = etablissementDeLaScene(s.worldMap, s.scene?.id);
  if (!lieu?.echelon) return null;
  const cc = conditionCtxDe(s);
  if (cc.monde?.echelonDuLieu === undefined) return null;
  const cat = catalogueDu(s);
  const { echelon, habitue, savoirVivre } = lieu;
  const ici = regionsDe(s.worldMap, cc.monde.positionDuGroupe ?? undefined);
  return {
    echelon,
    table: tableDAccueil(lieu),
    visiteurs: s.party.filter((h) => !h.dead && !(habitue && evalCondition(habitue, ccDuTesteur(cc, h, cat), cat))).map((heros) => ({
      heros,
      sansEtiquette: savoirVivre !== undefined && !effectiveTalents(heros, cat).some((x) => x.talentId === TALENT_D_ETIQUETTE && x.spec === savoirVivre),
      emprunts: identitesDEmprunt(heros, ici, cat),
    })),
  };
}

/** L'accueil que l'établissement réserve au héros `id` : son nom, les Traits qu'il y vaut, son écart, l'étiquette du lieu
 *  quand son absence change ces Traits (`null` sinon), et la source de la table d'accueil, si elle en a une. MyEdO/game#7489 */
export interface VisiteurEnVue { id: string; nom: PlayerText; traits: PlayerText[]; ecart: number; etiquette: PlayerText | null; source: PlayerText | null }

/** Ce que l'établissement `lieu` du lieu du groupe réserve à chaque héros vivant avant qu'il n'entre : l'accueil de sa scène
 *  (`accueilDuGroupe`, `sceneOuLOnEntre`), au plus grand écart devant ses gens (`estDesGensDuLieu`) ; rien de qui n'y vaut
 *  aucun Trait. PUR. GMB 33 l.19-43 */
export function visiteursEnVue(s: Jeu & Partial<CatalogueDeLaPartie>, lieu: PlaceService): VisiteurEnVue[] {
  const scene = lieu.echelon && lieu.scene && (s.scene?.id === lieu.scene.id ? s.scene : sceneOuLOnEntre(s, lieu.scene.id));
  const sur = scene && { ...s, scene };
  const accueil = sur && accueilDuGroupe(sur);
  if (!accueil) return [];
  const cat = catalogueDu(s);
  const { source } = findEffectTableById(accueil.table, cat);
  const publics = scene.entities.flatMap((e) => {
    const c = ficheDuPnjDeScene(sur, e.id, null);
    return c && estDesGensDuLieu(c, accueil.echelon, cat) ? [groupesDe(c, cat)] : [];
  });
  return accueil.visiteurs.flatMap((v) => {
    const pire = maxBy(publics, (devant) => accueilDuVisiteur(accueil, v, devant, cat).ecart);
    if (!pire) return [];
    const traitsDe = (sansEtiquette: boolean) => accueilDuVisiteur(accueil, { ...v, sansEtiquette }, pire.item, cat).traits.map((p) => libelleDePsy(p.type, undefined, undefined, cat));
    const traits = traitsDe(v.sansEtiquette);
    return traits.length ? [{
      id: v.heros.id, nom: nomDe(v.heros), traits, ecart: pire.value,
      etiquette: traitsDe(false).join() === traits.join() ? null : refLabel('talents', { id: TALENT_D_ETIQUETTE, spec: lieu.savoirVivre }, undefined, cat),
      source: source ? sourceRefLabel(source, cat) : null,
    }] : [];
  });
}

/** Ce que lit le verdict d'un personnage de la scène sur les héros présents. */
export type EtatDesRapports = EtatDesConditions & Omit<EtatDesFichesDePnj, 'scene'>;

/** Ce qui fait que tous évitent `heros` (`GatingDeStatut.interlocuteurs`) ; `undefined` : rien. PUR. VDM 78 l.117 */
export const evitePour = (heros: Combatant, cat: Catalogue): NomDeDonnee | undefined => conditionGating(heros, cat).evite;

/** Pourquoi `qui` refuse chacun de `heros`, morts exceptés : tous l'évitent (`evitePour`) ; `null` : un au moins peut l'aborder. PUR. VDM 78 l.117 */
export function refusDesEvites(heros: readonly Combatant[], qui: NomDeDonnee, cat: Catalogue): RaisonDuRefus | null {
  const [premier, ...autres] = heros.filter((h) => !h.dead).map((h) => evitePour(h, cat));
  return premier && autres.every(Boolean) ? { motif: 'refuseDInteragir', qui, source: premier } : null;
}

/** Les héros vivants du groupe avec qui le personnage `pnj` de la scène refuse d'interagir, chacun sous ce qui le fait éviter de tous (`evitePour`), ou
 *  sous la Psychologie qui l'interdit (`psychologieQuiInterdit`), hors ceux qu'il a oubliés. PUR. LDB 21 l.39 ; VDM 78 l.117 */
export const haisDuPnj = (s: Pick<Jeu, 'party'> & Partial<CatalogueDeLaPartie>, pnj: Combatant): { heros: Combatant; cause: { source?: NomDeDonnee; psychologie?: { id: string } } }[] =>
  s.party.filter((h) => !h.dead).flatMap((heros): ReturnType<typeof haisDuPnj> => {
    const source = evitePour(heros, catalogueDu(s));
    if (source) return [{ heros, cause: { source } }];
    const psychologie = oublie(pnj, heros.id) ? undefined : psychologieQuiInterdit(pnj, sourceCombattant(heros), catalogueDu(s));
    return psychologie === undefined ? [] : [{ heros, cause: { psychologie: { id: psychologie } } }];
  });

/** Ceux de `heros` avec qui le personnage `pnj` ne refuse pas d'interagir (`haisDuPnj`), et que nul n'évite (`evitePour`). LDB 21 l.39 ; VDM 78 l.117 */
export function sansLesHais(s: Parameters<typeof haisDuPnj>[0], pnj: Combatant | undefined, heros: readonly Combatant[]): Combatant[] {
  const hais = new Set((pnj ? haisDuPnj(s, pnj) : []).map((h) => h.heros.id));
  return heros.filter((h) => !hais.has(h.id) && !evitePour(h, catalogueDu(s)));
}

/** Pourquoi le personnage `entityId` ne parle ni ne commerce : il refuse d'interagir avec chaque héros présent
 *  (`haisDuPnj`) ; `null` : un héros au moins peut l'aborder. PUR. LDB 21 l.39 */
export function refusDInteragir(s: EtatDesRapports & { scene: Jeu['scene'] }, entityId: string): RaisonDuRefus | null {
  const pnj = ficheDuPnjDeScene(s, entityId, accueilDuGroupe(s));
  const hais = pnj ? haisDuPnj(s, pnj) : [];
  return pnj && hais.length && hais.length === s.party.filter((h) => !h.dead).length
    ? { motif: 'refuseDInteragir', qui: nomDe(pnj), ...hais[0].cause } : null;
}

/** La fiche de l'interlocuteur du dialogue (`entiteInterlocutrice`), lue dans la scène d'où il parle (`sceneDeLInterlocuteur`),
 *  en vue ou non du groupe ; `undefined` hors d'un dialogue ou d'un personnage. */
export function ficheDeLInterlocuteur(s: EtatDeJeu & Partial<CatalogueDeLaPartie>): Combatant | undefined {
  const entite = entiteInterlocutrice(s);
  return entite && ficheDuPnjDeScene({ ...s, scene: sceneDeLInterlocuteur(s) ?? null }, entite.id, accueilDuGroupe(s));
}

/** Les ids des héros que l'interlocuteur du dialogue refuse (`haisDuPnj`) : ils n'y jettent ni n'y soutiennent aucun Test ;
 *  aucun hors d'un dialogue. PUR. LDB 21 l.39 */
export function haisDeLInterlocuteur(s: EtatDeJeu & Partial<CatalogueDeLaPartie>): ReadonlySet<string> {
  const pnj = ficheDeLInterlocuteur(s);
  return new Set(pnj ? haisDuPnj(s, pnj).map(({ heros }) => heros.id) : []);
}
