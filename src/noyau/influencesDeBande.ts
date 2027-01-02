/**
 * LES INFLUENCES DUES D'UNE BANDE PARTAGÉE : la fenêtre que plusieurs sièges tiennent ne se clôt pas tant qu'un autre
 * siège peut encore payer sur un jet tombé ; la valider vaut, pour un siège, renoncer aux siennes. #1055
 */
import type { Jeu } from './etat';
import type { FermeturesDuJet } from './fluxDeJet/fermetures';
import type { RollVerb } from './flowVerbs';
import type { Get, Set } from './flowTypes';
import { stepInteraction } from './interactionDEtape';
import { influencesLocally } from './netOwnership';
import type { BatchParticipant, CascadeStep } from './pendings/cascade';
import { payeurDuFlux } from './relanceImposee';
import { tenuParUnHumain } from './sieges';
import type { FermetureDuJet } from '../engine/raisonsDuRefus';

/** Ce que le porteur d'un jet tombé paie encore sur lui, le Pacte d'un échec en plus. LDB 19 l.17 */
const PAYEES_PAR_LE_PORTEUR = ['relancer', 'ajouterUnDR', 'forcerLaReussite', 'inverser', 'deciderLIssue'] as const satisfies readonly RollVerb[];

/** Ce qui ferme chaque verbe sur la rangée `id` de la bande ouverte de `s`. */
type LectureDesRangees = (s: Jeu, id: string) => FermeturesDuJet;

/** Qui, tenu par un humain, peut encore influencer la rangée `r` sans y avoir renoncé : son porteur, et le lanceur d'un Sort
 *  qui la ferait relancer. LDB 48 l.195 */
function influencentEncore(s: Jeu, r: BatchParticipant, lire: LectureDesRangees): string[] {
  if (r.interactive === false || !r.result) return [];
  const fermetures = lire(s, r.id);
  const porteur = PAYEES_PAR_LE_PORTEUR.some((v) => !fermetures[v]) || (!r.result.success && !fermetures.pactiser) ? r.id : undefined;
  const lanceur = fermetures.imposerLaRelance ? undefined : payeurDuFlux(s, 'cascadeEnBande', r.id)?.id;
  return [porteur, lanceur].flatMap((id) => (id !== undefined && !r.renoncements?.includes(id) && tenuParUnHumain(s, id) ? [id] : []));
}

/** Ceux qui influencent encore la bande `etape`, au siège qui décide (`siens`) et aux autres ; `null` : aucun autre siège n'est dû. */
function partageDesInfluences(s: Jeu, etape: CascadeStep, lire: LectureDesRangees): { siens: Map<string, string[]> } | null {
  if (!etape.groupOwner || stepInteraction(etape) !== 'batch') return null;
  const parRangee = new Map(etape.participants!.map((r) => [r.id, influencentEncore(s, r, lire)]));
  const auSiege = (id: string): boolean => influencesLocally(s, id);
  if ([...parRangee.values()].flat().every(auSiege)) return null;
  return { siens: new Map([...parRangee].map(([rangee, ids]) => [rangee, ids.filter(auSiege)])) };
}

/** Ce que les influences d'autrui ferment à la clôture de la bande `etape`, pour un siège qui n'a plus à renoncer aux siennes. */
export function fermetureDesInfluencesDues(s: Jeu, etape: CascadeStep, lire: LectureDesRangees): FermetureDuJet | null {
  const partage = partageDesInfluences(s, etape, lire);
  return partage && [...partage.siens.values()].every((ids) => !ids.length) ? 'influencesDues' : null;
}

/** Le siège qui valide la bande ouverte renonce à ce qu'il pouvait encore y payer. Rend `true` tant que d'autres sièges la retiennent. */
export function renoncerAuxInfluences(get: Get, set: Set, lire: LectureDesRangees): boolean {
  const s = get();
  const p = s.pendingCascade;
  const etape = p?.participants[p.cursor];
  const partage = etape && partageDesInfluences(s, etape, lire);
  if (!p || !etape || !partage) return false;
  const participants = etape.participants!.map((r) => {
    const siens = partage.siens.get(r.id)!;
    return siens.length ? { ...r, renoncements: [...(r.renoncements ?? []), ...siens] } : r;
  });
  set({ pendingCascade: { ...p, participants: p.participants.map((st) => (st === etape ? { ...st, participants } : st)) } });
  return true;
}
