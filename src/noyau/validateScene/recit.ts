/** Ce qui se joue dans une scène : ses effets, ses jets, ses dialogues et ses rencontres. */
import { coeurDeLaPartie, entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { enjeuParleSousCatalogue } from '../../data/schemas/catalogue/enjeuDeCascade';
import type { Effect, Flow } from '../../data/schemas/defs-scenes/effets';
import { testSkillLabel } from '../../data/schemas/catalogue/libelles';
import { sitesDeLaScene } from '../../data/schemas/defs-scenes/sites-de-paquet';
import { idsDesActeurs } from '../monde/acteurDeScene';
import { allMusicDefs } from '../../data/schemas/sons/musique';
import {
  carriedFlows,
  flowHasTest,
  walkConditionLeaves,
  walkFlow,
  type CheminDeFlow,
  type Condition,
} from '../../engine/flowCore';
import { racinesDeFlow } from '../../engine/marcheDuFlux';
import { formatMoney, spellMoney } from '../../engine/money';
import { libellesDesDifficultes } from '../../engine/tests';
import { CHAR_LABELS } from '../../engine/types';
import { pluriel, t } from '../../i18n';
import type { PlayerText } from '../../i18n/playerText';
import { termeRecopie, type VocabulaireDuTag } from '../dialogueLibelle';
import type { EffectHandler } from '../effets/contratDesEffets';
import { EFFECT_HANDLERS } from '../effets/effets';
import { coteDeLEmpreinte, footprintTiles } from '../monde/footprint';
import { idDuCorps, solPraticable, type SceneEntity } from '../monde/scene';
import { vehiculeDeBord } from '../monde/shipPostes';
import { refusDesFigurants } from '../monde/spawn';
import type { Warning } from './avis';
import type { SceneValidee } from './scene';
import { PORTEE_DU_LIEU } from './schema';

type Portee = Warning['scope'];

/** Avertissement d'un dialogue qu'aucun ouvreur de sa scène ne cite — le texte est l'IDENTITÉ de la
 *  famille (la garde du corpus le relit par cette porte). */
export const avisDialogueJamaisOuvert = (dialogueId: string): PlayerText =>
  t('compo.avis.dialogueJamaisOuvert', { dialogue: dialogueId, effet: EFFECT_HANDLERS.startDialogue.label });

/** Avertissement d'un libellé de réponse qui recopie ce que la fenêtre annonce (Test, coût). */
export const avisLibelleRecopie = (dialogueId: string, label: string, terme: string): PlayerText =>
  t('compo.avis.libelleRecopie', { dialogue: dialogueId, label, terme });

/** Vocabulaire du tag dérivé d'une réponse (`termeRecopie`), lu à ses sources. */
export const vocabulaireDuTag = (cat: Catalogue): VocabulaireDuTag => ({
  competence: (id) => entreeDe('skills', id, cat)?.label,
  carac: CHAR_LABELS,
  difficultes: libellesDesDifficultes(coeurDeLaPartie(cat)),
  drCumule: (n) => t('jet.compteDR', { n }),
  monnaie: { formater: formatMoney, epeler: spellMoney },
});

export function validerLaMusique({ s, signaler }: SceneValidee): void {
  for (const [moment, id] of Object.entries(s.music ?? {}))
    if (typeof id === 'string' && !allMusicDefs().some((d) => d.id === id)) signaler('warn', 'scene', undefined, `Musique (${moment === 'ambient' ? 'ambiance' : 'combat'}) inconnue au registre « ${id} »`);
}

/** Valide un effet, et inscrit à `ouverts` les dialogues qu'il ouvre dans la scène. */
function validerLEffet({ p, refs, signaler }: SceneValidee, effet: Effect, refId: string, scope: Portee, ouverts: Set<string>): void {
  const handler = EFFECT_HANDLERS[effet.type] as EffectHandler;
  for (const faute of handler.refs?.(effet, refs) ?? []) signaler(faute.level, scope, refId, faute.message);
  for (const message of new Set(refusDesFigurants(effet, p.cat))) signaler('error', scope, refId, message);
  for (const ouvert of handler.ouvreDialogues?.(effet) ?? []) ouverts.add(ouvert);
}

/** Les effets qui ouvrent un contexte de la scène, et ceux qui la quittent. */
const OUVRE_DANS_LA_SCENE: ReadonlySet<Effect['type']> = new Set<Effect['type']>(['startCombat', 'startDialogue']);
const QUITTE_LA_SCENE: ReadonlySet<Effect['type']> = new Set<Effect['type']>(['transition', 'transitionBack']);

/** L'arbre `flow` porte-t-il un effet de `types` ? */
const porteUnEffet = (flow: Flow, types: ReadonlySet<Effect['type']>): boolean => !walkFlow(flow, (n) => (n.kind === 'effet' && types.has(n.effet.type) ? 'stop' : undefined));

/** Un combat ou un dialogue ouvert puis quitté dans la même suite d'étapes est perdu avec sa scène. #4123 */
function validerLaSuite({ signaler }: SceneValidee, etapes: readonly Flow[], refId: string, scope: Portee): void {
  const ouverture = etapes.findIndex((e) => porteUnEffet(e, OUVRE_DANS_LA_SCENE));
  if (ouverture >= 0 && etapes.slice(ouverture + 1).some((e) => porteUnEffet(e, QUITTE_LA_SCENE)))
    signaler('error', scope, refId, `Un combat ou un dialogue s’ouvre avant un changement de scène dans la même suite (« ${refId} ») : la scène quittée l’emporte. Placez le changement de scène avant.`);
}

/** Le Flow à `chemin` dans `effet` est-il celui d'un effet déclenché (`effetsDeclenches`), que joue la porte de son événement,
 *  jamais le marcheur de scène ? */
function estDeclenche(effet: Effect, chemin: CheminDeFlow): boolean {
  let noeud: unknown = effet;
  return chemin.some((cle) => {
    noeud = (noeud as Record<string | number, unknown>)[cle];
    return (noeud as { op?: unknown }).op === 'effetsDeclenches';
  });
}

/** Valide l'arbre `flow` et ceux que portent ses effets, trouvés par la forme (`carriedFlows`) : leurs références, et l'enjeu de
 *  chaque jet (`FlowTest.stake`, #1117, #1262), qu'un enjeu blanc ne dit pas plus qu'un enjeu absent. */
function validerLArbre(v: SceneValidee, flow: Flow, refId: string, scope: Portee, ouverts: Set<string>): void {
  walkFlow(flow, (node) => {
    if (node.kind === 'effet') {
      validerLEffet(v, node.effet, refId, scope, ouverts);
      for (const porte of carriedFlows(node.effet)) if (!estDeclenche(node.effet, porte.chemin)) validerLArbre(v, porte.flow, refId, scope, ouverts);
    }
    if (node.kind === 'sequence') validerLaSuite(v, node.etapes, refId, scope);
    if (node.kind !== 'test') return;
    const { test } = node;
    if (!enjeuParleSousCatalogue(test.stake, v.p.cat))
      v.signaler('error', scope, refId, `Jet « ${test.label ?? testSkillLabel(test, v.p.cat) ?? 'Test'} » sans enjeu : dites ce que ce jet met en jeu (champ Enjeu du bloc Test)`);
    if (test.interlocuteur && scope !== 'dialogue') v.signaler('error', scope, refId, `Test de l’interlocuteur hors d’une réponse de dialogue (« ${refId} ») : personne ne le jette`);
  });
}

/** Refuse à l'arbre `flow`, joué au moment `moment`, chaque effet qui n'y joue pas (`EffectHandler.moment`). MyEdO/game#5211 ;
 *  MyEdO/game#5275 */
function validerLeMoment({ signaler }: SceneValidee, moment: NonNullable<EffectHandler['moment']>, flow: Flow, refId: string, scope: Portee, porteur: string): void {
  walkFlow(flow, (node) => {
    if (node.kind !== 'effet') return;
    const { moment: sien, label } = EFFECT_HANDLERS[node.effet.type];
    if (sien && sien !== moment) signaler('error', scope, refId, `${porteur} : l’effet « ${label} » ne se joue ${moment === 'enCombat' ? 'pas en combat' : 'qu’en combat'}`);
  });
}

/** Les bornes des fenêtres horaires d'une Condition. */
function validerLesHeures({ signaler }: SceneValidee, condition: Condition, refId: string, scope: Portee): void {
  walkConditionLeaves(condition, (feuille) => {
    if (feuille.kind !== 'time') return;
    const { afterHour, beforeHour, afterMinute, beforeMinute } = feuille.window;
    const bornes = [['afterHour', afterHour, 23], ['beforeHour', beforeHour, 23], ['afterMinute', afterMinute, 59], ['beforeMinute', beforeMinute, 59]] as const;
    for (const [borne, valeur, max] of bornes)
      if (valeur != null && (valeur < 0 || valeur > max)) signaler('error', scope, refId, `Fenêtre horaire « ${refId} » : ${borne} ${valeur} hors 0-${max}`);
  });
}

/** Valide les zones et tous les arbres de la scène ; rend les dialogues qu'une entité ou un effet y ouvre. */
export function validerLesArbres(v: SceneValidee): ReadonlySet<string> {
  const { s, dedans, signaler } = v;
  const ouverts = new Set(s.entities.flatMap((e) => (e.dialogueId ? [e.dialogueId.id] : [])));
  for (const { id, rect, camp, flow } of s.triggers) {
    if (!dedans(rect.x, rect.y) || !dedans(rect.x + rect.w - 1, rect.y + rect.h - 1)) signaler('warn', 'trigger', id, `Zone « ${id} » déborde de la carte`);
    validerLeMoment(v, camp ? 'enCombat' : 'horsDuCombat', flow, id, 'trigger', `Zone « ${id} »`);
  }
  for (const r of racinesDeFlow(s)) validerLArbre(v, r.flow as Flow, r.porteur.id, r.porteur.genre, ouverts);
  for (const { condition, porteur } of sitesDeLaScene(s).conditions)
    validerLesHeures(v, condition as Condition, porteur.id, PORTEE_DU_LIEU[porteur.liste]?.([porteur.id]).scope ?? 'scene');
  return ouverts;
}

/** Les réponses des dialogues : leur libellé, et l'offre d'un établissement de la carte qu'elles prennent. Un paquet jugé hors de sa campagne n'a que les offres de son livre : une offre
 *  absente est un avis, un établissement absent une erreur. */
export function validerLesReponses({ p, s, signaler }: SceneValidee, vocabulaire: VocabulaireDuTag): void {
  for (const d of s.dialogues) for (const { choix } of d.nodes) for (const c of choix) {
    const offre = p.worldMap ? c.offre : undefined;
    const offres = offre && p.offresDe(offre.etablissement.id);
    if (offre && !offres) signaler('error', 'dialogue', d.id, `Dialogue « ${d.id} » → la réponse « ${c.label} » s’adresse à un établissement inexistant « ${offre.etablissement.id} »`);
    if (offre && offres && !offres.has(offre.offre)) signaler('warn', 'dialogue', d.id, `Dialogue « ${d.id} » → la réponse « ${c.label} » prend une offre absente « ${offre.offre} » de l’établissement « ${offre.etablissement.id} »`);
    const terme = termeRecopie(c, vocabulaire);
    if (terme) signaler('warn', 'dialogue', d.id, avisLibelleRecopie(d.id, c.label, terme));
  }
}

const cases = (tuiles: readonly { x: number; y: number }[]): string => tuiles.map((t) => `(${t.x},${t.y})`).join(' ');

/** L'empreinte du combattant `membre` (`noyau/monde/footprint`) tient sur la carte et sur des cases qui l'accueillent : il ne barre pas
 *  ses propres cases, ni le véhicule sans ponts où il tient une station (`vehiculeDeBord`). */
function validerLEmpreinte({ p, vue, echelleDuPas, dedans, signaler }: SceneValidee, membre: SceneEntity, corps: Parameters<typeof vehiculeDeBord>[0]): void {
  const cote = coteDeLEmpreinte(membre, p.cat), z = membre.z ?? 0;
  const nom = `${membre.label ?? idDuCorps(membre) ?? membre.id} : empreinte ${cote}×${cote}`;
  const tuiles = footprintTiles(membre.pos, cote);
  const dehors = tuiles.filter((t) => !dedans(t.x, t.y));
  if (dehors.length) signaler('warn', 'entity', membre.id, `${nom} débordant hors de la carte — ${cases(dehors)}.`);
  if (!echelleDuPas) return;
  const bord = vehiculeDeBord(corps, { id: membre.id, station: membre.station?.id }, p.cat);
  const sansLui = { ...vue, entities: vue.entities.filter((x) => x.id !== membre.id && x.id !== bord?.id) };
  const barrees = tuiles.filter((t) => dedans(t.x, t.y) && !solPraticable(sansLui, t.x, t.y, z, undefined, p.cat));
  if (barrees.length)
    signaler('warn', 'entity', membre.id, `${nom} posée sur ${barrees.length} case${pluriel(barrees.length)} non marchable${pluriel(barrees.length)} (mur, eau ou décor) — ${cases(barrees)} à l'étage ${z}.`);
}

export function validerLesRencontres(v: SceneValidee): void {
  const { s, signaler } = v;
  const corps = s.entities.map((e) => ({ id: e.id, crewIds: idsDesActeurs([], e.equipage), station: e.station?.id, creatureId: e.vehicule?.id, upgrades: e.upgrades }));
  const parId = new Map(s.entities.map((e) => [e.id, e] as const));
  for (const e of s.encounters) {
    // `flattenFlow` applique `onVictory` à plat à la victoire (`finishVictory`), et lève sur un nœud interactif.
    if (e.onVictory && flowHasTest(e.onVictory)) signaler('error', 'encounter', e.id, `Rencontre « ${e.id} » : onVictory ne peut pas contenir de jet interactif (Test/Choix) — il est appliqué à plat à la victoire`);
    if (e.onVictory) validerLeMoment(v, 'horsDuCombat', e.onVictory, e.id, 'encounter', `Rencontre « ${e.id} », à la victoire`);
    if (e.onDefeat) validerLeMoment(v, 'horsDuCombat', e.onDefeat, e.id, 'encounter', `Rencontre « ${e.id} », sans la victoire du groupe`);
    for (const { round, flow } of e.auRound ?? []) validerLeMoment(v, 'enCombat', flow, e.id, 'encounter', `Rencontre « ${e.id} », ${round === undefined ? 'évènement sous condition' : `Round ${round}`}`);
    for (const { entityId } of e.members ?? []) {
      const membre = parId.get(entityId.id);
      if (membre) validerLEmpreinte(v, membre, corps);
      else signaler('error', 'encounter', e.id, `Rencontre « ${e.id} » → membre inexistant « ${entityId.id} »`);
    }
  }
}
