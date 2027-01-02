/**
 * GESTE qu'un effet offre à son porteur tant qu'il dure : un Flow joué à son gré pour une Action, un Mouvement ou un geste
 * gratuit (`ActiveEffect.gesteOffert`, op `gesteOffert`), offert par source. MSRC 10 l.113 ; LDB 47 l.190 ; LDB 48 l.100 ; VDM 63 l.149 ; RM 48 l.83
 */
import { EMPTY_FLOW, walkFlow, type Flow } from './flowCore';
import type { RaisonDuRefus } from './raisonsDuRefus';
import { castBlockedBy } from './canauxDeMagie';
import { TEST_DE_PRIERE } from './testDeMagie';
import type { EntreeDuJournal } from './journal';
import { nomDe } from './nom';
import { refusDuProdige } from './petitsProdiges';
import type { CodexTarget } from './ruleRefs';
import { memeSource } from './suspension';
import type { IssueDeTest } from './issueDeTest';
import { viseLeTest } from './talentsPossedes';
import { getTestPolicy } from './testPolicy';
import type { IconId } from '../data/schemas/icons';
import { extendedTestStep } from './testEtendu';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { PassiveMod } from './ops/passifs';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { passifsAvecLesTraits, passiveMods } from './trauma';
import { libelleDeLaCible } from '../data/schemas/catalogue/libelles';
import { dataLabel } from '../data/schemas/dataLabel';
import { effectRef, sourceDuCodex, type ActiveEffect, type Combatant } from './types';

/** Un geste porté : sa source (`ref`), l'id qui la désigne (`<catégorie>/<id>`), l'effet qui le porte et la minute de jeu où un
 *  geste résolu le laisse rejouer (`rouvre`) ; `de` : l'id de qui le lui offre par une zone ou une aura ;
 *  `icon` : son dessin, s'il a le sien ; `ferme` : pourquoi il ne se joue pas là où se tient son porteur ;
 *  `coque` : la coque dont l'effet l'offre à son équipage, ou la Structure qui se répare (`gesteDeReparation`). VDM 39 l.150 ; MDG 11 l.31 ; AA 77 l.38-41 */
export interface GesteOffertPorte { id: string; ref: CodexTarget; de?: string; effet: ActiveEffect & Required<Pick<ActiveEffect, 'gesteOffert'>>; rouvre?: number; coque?: Combatant; icon?: IconId; ferme?: RaisonDuRefus }

/** Le Flow `flow` d'un geste agit-il sur les cibles du Sort qui l'offre (`on: 'ciblesDuSort'`) ? LDB 49 l.43 */
export const viseLesCiblesDuSort = (flow: Flow): boolean =>
  !walkFlow(flow, (n) => (n.kind === 'effet' && n.effet.type === 'ops' && n.effet.on === 'ciblesDuSort' ? 'stop' : undefined));

/** Le temps qu'il reste à l'effet, de ses Rounds à l'horloge, puis sans fin. */
const reste = ({ duration: d }: ActiveEffect): readonly [number, number] =>
  d.scale === 'rounds' || d.scale === 'tours' ? [0, d.left] : d.scale === 'clock' ? [1, d.until] : [2, 0];
const dureAutant = (a: ActiveEffect, b: ActiveEffect): boolean => {
  const [ea, ra] = reste(a), [eb, rb] = reste(b);
  return ea === eb ? ra >= rb : ea > eb;
};

/** Les passifs de `c` d'où lui vient un geste : ceux de tous ses Traits compris (`passifsAvecLesTraits`), et ceux qu'une aura ou une zone lui projettent. */
const passifsDesGestes = (c: Combatant, cat: Catalogue): PassiveMod[] => [...passifsAvecLesTraits(c, cat), ...(c.passifsProjetes ?? [])];

/** Le geste du passif `m`, d'un objet porté, d'une zone ou d'une aura, porté comme par un effet de sa source, au nom de qui la tient. VDM 39 l.150 ; ADE I 23 l.48 */
function gesteRecu({ op, src, de, label: ecrit, duration = { scale: 'permanent' } }: PassiveMod, cat: Catalogue): GesteOffertPorte[] {
  if (op.op !== 'gesteOffert' || !src) return [];
  const label = ecrit ?? libelleDeLaCible(src, cat);
  const { op: _op, cumul: _cumul, sansEcheance: _sansEcheance, ...geste } = op, source = sourceDuCodex(src);
  return [{ id: `${src.category}/${src.id}`, ref: src, ...(de === undefined ? {} : { de }), effet: {
    label, bonus: 0, duration, gesteOffert: geste, ...(source ? { source } : {}),
    ...(src.category === 'spells' ? { sourceSpellId: src.id, ...(de === undefined ? {} : { spell: { spellId: src.id, casterId: de, label } }) } : {}),
  } }];
}

/** La tête de l'`effectId` de l'essai d'inspection que `c` a fait d'un être, dont l'id la suit. */
const ESSAI_DU_SENS = 'sens-de-la-magie:';
/** `porteur` a-t-il déjà inspecté l'être `id` dans l'heure ? */
export const dejaInspecte = (porteur: Pick<Combatant, 'activeEffects'>, id: string): boolean => !!porteur.activeEffects?.some((e) => e.effectId === `${ESSAI_DU_SENS}${id}`);
/** Consigne pour soixante minutes que `porteur` inspecte l'être `id`, à la minute `now`, par le geste d'`effet`. */
export function consignerLInspection(porteur: Combatant, id: string, { label, source }: Pick<ActiveEffect, 'label' | 'source'>, now: number): void {
  porteur.activeEffects = [...(porteur.activeEffects ?? []), { effectId: `${ESSAI_DU_SENS}${id}`, label, bonus: 0, duration: { scale: 'clock', until: now + 60 }, ...(source ? { source } : {}) }];
}

/** Le geste d'inspecter un être en vue que chaque passif `sensDeLaMagie` de `c` lui offre, un par source. LDB 46 l.5-15 ; LDB 10 l.913-919 */
const gestesDuSensDeLaMagie = (c: Combatant, cat: Catalogue): GesteOffertPorte[] => passiveMods(c, cat).flatMap(({ op, src }) => {
  if (op.op !== 'sensDeLaMagie' || !src) return [];
  const { champs: [premier, ...suite], ventsDeMagie: vents, test: { contre: _contre, talent: _talent, ...test }, seuil = 0, cout } = op, source = sourceDuCodex(src);
  const dire = (champs: typeof op.champs): Flow => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'reveler', quoi: 'personne', champs, sensMagique: true, ...(vents ? { ventsDeMagie: vents } : {}) } satisfies GameOp] } });
  return [{ id: `${src.category}/${src.id}`, ref: src, effet: {
    label: libelleDeLaCible(src, cat), bonus: 0, duration: { scale: 'permanent' }, ...(source ? { source } : {}),
    gesteOffert: { viseUnEtre: true, ...(cout ? { cout } : {}), flow: { kind: 'test', test: op.champs.includes('sorcier') ? { ...test, contexte: 'sorcier' } : test, echec: EMPTY_FLOW, reussite: suite.length
      ? { kind: 'sequence', etapes: [dire([premier]), { kind: 'si', condition: { kind: 'slThreshold', op: '>=', value: seuil }, alors: dire(suite) }] } : dire([premier]) } },
  } }];
});

/** Les gestes qu'offrent à `c` ses effets, un par source, celui de l'effet qui dure le plus longtemps, aucun d'une séquelle qu'il n'a plus
 *  (`gesteOffert.sequelle`), puis ceux de ses passifs, de ses Traits et de ceux qu'on lui projette (`passifsDesGestes`), et ceux de ses sens magiques (`gestesDuSensDeLaMagie`). */
export function gestesDesEffets(c: Combatant, cat: Catalogue = catalogueDuProcessus()): GesteOffertPorte[] {
  const parSource = new Map<string, GesteOffertPorte>();
  for (const e of c.activeEffects ?? []) {
    const ref = effectRef(e);
    if (!e.gesteOffert || !ref) continue;
    const { sequelle } = e.gesteOffert;
    if (sequelle && !c.traumas?.some((x) => x.traumaId === sequelle.id)) continue;
    const id = `${ref.category}/${ref.id}`;
    const deja = parSource.get(id);
    const rouvre = Math.max(deja?.rouvre ?? -Infinity, e.gesteOffert.rouvre ?? -Infinity);
    const retenu = deja && dureAutant(deja.effet, e) ? deja : { id, ref, effet: { ...e, gesteOffert: e.gesteOffert } };
    parSource.set(id, { ...retenu, ...(rouvre > -Infinity ? { rouvre } : {}) });
  }
  for (const geste of [...passifsDesGestes(c, cat).flatMap((m) => gesteRecu(m, cat)), ...gestesDuSensDeLaMagie(c, cat)]) if (!parSource.has(geste.id)) parSource.set(geste.id, geste);
  return [...parSource.values()];
}

/** Consigne sur `c` que le geste de `ref` est résolu : aucun autre avant la minute `rouvre` ; celui d'un passif, qu'aucun effet ne porte,
 *  en reçoit un qui le tient fermé jusque-là. MSRC 10 l.113 ; ADE3 71 l.83 */
export function fermerLeGesteOffert(c: Combatant, ref: CodexTarget, rouvre: number, cat: Catalogue): void {
  const id = `${ref.category}/${ref.id}`, porte = passifsDesGestes(c, cat).flatMap((m) => gesteRecu(m, cat)).find((g) => g.id === id);
  if (porte && !c.activeEffects?.some((e) => e.gesteOffert && memeSource(effectRef(e), ref))) (c.activeEffects ??= []).push({ ...structuredClone(porte.effet), duration: { scale: 'clock', until: rouvre } });
  for (const e of c.activeEffects ?? []) if (e.gesteOffert?.minutes !== undefined && memeSource(effectRef(e), ref)) e.gesteOffert = { ...e.gesteOffert, rouvre };
}

/** Ajoute au total des gestes à cumul de `ref` le pas du Test étendu d'issue `issue` (`extendedTestStep`), sans échec sous 0 ; un geste
 *  dont le total atteint sa cible quitte `c`, son effet gardant à jouer ce qu'il déclenche (`flowAtExpiry`). Rend le pas de chacun. RM 48 l.83 ; LDB 12 l.170-185 */
export function cumulerLeGesteOffert(c: Pick<Combatant, 'activeEffects'>, ref: CodexTarget, issue: Pick<IssueDeTest, 'reussi' | 'sl'>, cat: Catalogue): EntreeDuJournal[] {
  const { etendu, ...policy } = getTestPolicy(cat);
  const pas: EntreeDuJournal[] = [];
  c.activeEffects = c.activeEffects?.filter((e) => {
    const cumul = e.gesteOffert?.cumul;
    if (!e.gesteOffert || !cumul || !memeSource(effectRef(e), ref)) return true;
    const { total, done } = extendedTestStep(cumul.total, { success: issue.reussi, sl: issue.sl, isDouble: false }, cumul.cible, { ...policy, etendu: { ...etendu, sousZero: 'repart' } });
    e.gesteOffert = { ...e.gesteOffert, cumul: { ...cumul, total } };
    if (done) e.flowAtExpiry = cumul.atteint;
    pas.push({ sorte: 'etendu', test: 'scene', objet: dataLabel(e.label), cumul: total, cible: cumul.cible });
    return !done;
  });
  return pas;
}

/** Consigne sur `c` que le geste gratuit de `ref`, ou celui d'un équipage, est joué au Round `round` : un par Round. LDB 13 l.106 */
export function consignerLeGesteGratuit(c: Pick<Combatant, 'activeEffects'>, ref: CodexTarget, round: number): void {
  for (const e of c.activeEffects ?? []) if (e.gesteOffert && memeSource(effectRef(e), ref)) e.gesteOffert = { ...e.gesteOffert, joueAuRound: round };
}

/** Pourquoi `c` ne peut pas jouer à la minute `now`, au Round `round` d'un combat, le geste de la source `id`, parmi `portes` ; `undefined`
 *  s'il le peut. MSRC 10 l.113 ; LDB 13 l.106 ; LDB 40 l.60-65 ; ADE3 79 l.7-9 */
export function refusDuGesteOffert(c: Combatant, portes: readonly GesteOffertPorte[], id: string | undefined, now: number, cat: Catalogue, round?: number): RaisonDuRefus | undefined {
  const porte = portes.find((r) => r.id === id);
  if (!porte) return { motif: 'effetSansGesteOffert' };
  const { rouvre, ferme, effet: { gesteOffert: { flow, joueAuRound, prix } } } = porte;
  if (ferme) return ferme;
  if (rouvre !== undefined && rouvre > now) return { motif: 'gesteOffertFerme', rouvre };
  if (round !== undefined && joueAuRound === round) return { motif: 'gesteOffertJoue' };
  const refusDuPrix = prix === undefined ? null : refusDuProdige(c, prix);
  if (refusDuPrix) return refusDuPrix;
  const interdit = flow.kind === 'test' && viseLeTest(TEST_DE_PRIERE, flow.test, cat) ? castBlockedBy(c, TEST_DE_PRIERE.skill.id, cat) : null;
  return interdit === null ? undefined : { motif: 'priereBloquee', qui: nomDe(c), par: dataLabel(interdit) };
}
