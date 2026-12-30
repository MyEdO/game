/** Se remettre et jouer un geste offert : leurs refus, leurs offres et leurs corps. */
import type { BattleState, Jeu } from '../../etat';
import type { CatalogueDeLaPartie } from '../../machinerieDuNoyau';
import type { Combatant } from '../../../engine/types';
import { type EntreeDuDataset, collectionDuCatalogue, entreeDe } from '../../../data/schemas/catalogue/catalogue';
import { type ContexteDOffre, actionGate } from '../../actionRegistry';
import { type RaisonDuRefus, entreeDeGeste } from '../../../engine/journal';
import { refusDuTourDe } from './porte';
import { nomDe } from '../../../engine/nom';
import { catalogueDu } from '../../../engine/catalogueDu';
import { garanti } from '../../../lib/garanti';
import { actorIn, inBattleId } from '../../monde/combatants';
import { pnjsEnVue } from '../../visionDuGroupe';
import { ciblesDuGesteOffert, gestesAuGreDe } from '../../visee';
import { caseDuRegard } from '../../visionState';
import { refusHorsDEtatDAgir } from '../../refusDuTour';
import { type GesteOffertPorte, refusDuGesteOffert } from '../../../engine/gesteOffert';
import { voileDuLieu } from '../../meteoDuLieu';
import type { GesteFermable } from '../../actionsDuNoyau';
import { t } from '../../../i18n';
import type { Get, Set } from '../../flowTypes';
import { etapeDeLiberation, etapeDeRecuperation } from '../recover';
import { idDansLaSequence, ouvrirLEtape } from '../../rollSeam';
import { entiteDAction, journaliser } from '../../combatLog';
import { etapeDeLOuvrage } from '../../reparationEnRoute';
import { payerLesActions } from '../etapes';
import { touchActors } from '../../combatOrParty';

/** Refus de `porteur` de jouer en combat l'entrée `entree` du registre sur les arguments `args` : le tour (`refusDuTourDe`), le sien ou celui de
 *  `auTour`, puis
 *  la porte de l'entrée. */
function refusDeLEntree(s: Jeu & Partial<CatalogueDeLaPartie> & { battle: BattleState }, porteur: Combatant, entree: EntreeDuDataset<'actions'> | undefined, args: ContexteDOffre, auTour: Combatant = porteur): RaisonDuRefus | null {
  const horsDuTour = refusDuTourDe(s, auTour.id, { motif: 'horsDuTour', qui: nomDe(porteur) });
  if (horsDuTour) return horsDuTour;
  if (!entree) return { motif: 'sansEntree' };
  const verdict = actionGate(entree.id, { active: auTour, battle: s.battle, scene: s.scene, netMode: s.net.mode, gameTime: s.gameTime, state: s, catalogue: catalogueDu(s), campaignNarratif: s.campaignNarratif, args });
  return verdict.ok ? null : garanti(verdict.reason, entree.id, 'raison du refus de l’entrée');
}

/** Refus de `porteur` de se remettre de `affliction` (`seRemettre`), hors de l'entrée du registre qui la traite, l'une de ses deux voies
 *  (`autrement`). `coqueId` : le véhicule qui la porte, au tour de `porteur` ou à celui du véhicule quand il n'en a pas. LDB 16 l.66,
 *  l.84 ; MDG 13 l.489, l.586, l.674 */
export function refusDeSeRemettre(s: Jeu & Partial<CatalogueDeLaPartie>, porteur: Combatant, affliction: string, coqueId?: string, autrement = false): RaisonDuRefus | null {
  const { battle } = s;
  if (!battle) return { motif: 'personneNAgit' };
  const remises = collectionDuCatalogue('actions', catalogueDu(s)).filter((a) => a.run === 'seRemettre');
  if (coqueId === undefined) return refusDeLEntree({ ...s, battle }, porteur, remises.find((a) => a.rule?.id === affliction && !!a.autrement === autrement), {});
  const auTour = battle.order.includes(porteur.id) ? porteur : garanti(actorIn(s, coqueId), coqueId, 'véhicule secouru');
  return refusDeLEntree({ ...s, battle }, porteur, remises.find((a) => a.candidates === 'etats-de-la-coque'), { crewId: porteur.id, afflictionId: affliction, shipId: coqueId }, auTour);
}

/** `c` à sa case : hors combat, celle du groupe (`caseDuRegard`). */
const situe = (s: Jeu, c: Combatant): Combatant => (c.pos ? c : { ...c, pos: caseDuRegard(s, c) });

/** Ceux qu'un geste offert peut viser hors combat : le groupe et les PNJ en vue de la scène. */
const presentsHorsCombat = (s: Jeu): readonly Combatant[] => (s.battle ? s.party : [...s.party.map((h) => situe(s, h)), ...pnjsEnVue(s).filter((c) => !s.party.some((h) => h.id === c.id))]);

/** Refus de `porteur` de jouer le geste offert `id` sur `cibleId` : en combat, l'entrée du registre de sa part du tour ; hors combat,
 *  son porteur en état d'agir ; un geste à cumul qui prend ses minutes, seulement hors combat (RM 48 l.83) ; puis une cible hors de celles qu'il choisit (`ciblesDuGesteOffert`). Verdict UNIQUE du verbe
 *  `jouerLeGesteOffert` et de son offre (`offresDesGestesOfferts`). MSRC 04 l.211 */
export function refusDeJouerLeGesteOffert(s: Jeu & Partial<CatalogueDeLaPartie>, porteur: Combatant, id: string, cibleId: string | undefined): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  const { battle } = s;
  const portes = gestesAuGreDe(battle?.combatants ?? [], porteur, cat);
  const offert = portes.find((g) => g.id === id);
  if (!offert) return { motif: 'effetSansGesteOffert' };
  const cout = offert.effet.gesteOffert.cout ?? 'action';
  if (battle && offert.effet.gesteOffert.cumul && offert.effet.gesteOffert.minutes !== undefined) return { motif: 'gesteHorsCombat' };
  const refus = battle
    ? refusDeLEntree({ ...s, battle }, porteur, collectionDuCatalogue('actions', cat).find((a) => a.run === 'jouerLeGesteOffert' && a.coutAction === cout), { gesteOffertId: id })
    : refusHorsDEtatDAgir(porteur, cat) ?? refusDuGesteOffert(porteur, portes, id, s.gameTime, cat) ?? null;
  return refus ?? (ciblesDuGesteOffert(battle, s.scene, voileDuLieu(s, porteur), situe(s, porteur), offert, cat, s.gameTime, presentsHorsCombat(s)).some((c) => c?.id === cibleId) ? null : { motif: 'sansCandidatDuContexte' });
}

/** Les gestes que les effets de `porteurId` et de la coque qui le porte lui offrent (`gestesAuGreDe`), sur chacune de leurs cibles, chacun nommé, son verbe et son refus. */
export function offresDesGestesOfferts(s: Jeu & Partial<CatalogueDeLaPartie>, porteurId: string): (Pick<GesteOffertPorte, 'id' | 'ref'> & { libelle: string } & GesteFermable)[] {
  const porteur = actorIn(s, porteurId);
  return porteur ? gestesAuGreDe(s.battle?.combatants ?? [], porteur, catalogueDu(s)).flatMap((offert) => ciblesDuGesteOffert(s.battle, s.scene, voileDuLieu(s, porteur), situe(s, porteur), offert, catalogueDu(s), s.gameTime, presentsHorsCombat(s)).map((cible) => ({
    id: offert.id, ref: offert.ref, libelle: cible ? t('offre.gesteSurCible', { geste: offert.effet.label, cible: nomDe(cible) }) : offert.effet.label,
    geste: { verbe: 'jouerLeGesteOffert' as const, args: [porteurId, offert.id, ...(cible ? [cible.id] : [])] }, refus: refusDeJouerLeGesteOffert(s, porteur, offert.id, cible?.id),
  }))) : [];
}

/** Ouvre l'étape du Test, ou de l'`autrement`, qui retire l'État `etat` de l'actif `active` (`etapeDeLiberation`).
 *  LDB 16 l.66, l.84 ; EDOC 07 l.180-182 */
export function ouvrirLaRecuperation(get: Get, set: Set, active: Combatant, etat: string, autrement: boolean): void {
  const step = etapeDeLiberation(get, active, etat, { id: idDansLaSequence(get, 'liberation'), annulable: { par: active.id } }, autrement);
  if (step) ouvrirLEtape(get, set, step, t('fenetre.recuperation'));
}

/** `marin` avance l'ouvrage d'un Critique du véhicule `coque` (`etapeDeLOuvrage`), ou combat son État `etat` : une Action de plus au compte des Rounds que l'État demande (`tache`), le
 *  dernier ouvrant son Test (`etapeDeRecuperation`). MDG 13 l.489, l.586, l.674, l.690 */
export function secourirLaCoque(get: Get, set: Set, marin: Combatant, etat: string, coque: Combatant): void {
  const { catalogue } = get();
  const entite = garanti(entiteDAction(collectionDuCatalogue('actions', catalogue).find((a) => a.candidates === 'etats-de-la-coque')?.id), etat, 'action de secours');
  if (coque.critEntriesSuffered?.includes(etat)) {
    const ouvrage = etapeDeLOuvrage(get, coque, etat, [marin], { annulable: { par: marin.id }, meta: { source: entite } });
    if (ouvrage) ouvrirLEtape(get, set, ouvrage, t('fenetre.recuperation'));
    return;
  }
  const rounds = (marin.tache?.etat === etat ? marin.tache.rounds : 0) + 1;
  if (rounds < (entreeDe('etats', etat, catalogue)?.recover?.rounds ?? 1)) {
    const faits = payerLesActions(get, set, [marin.id], entite);
    garanti(inBattleId(get().battle, marin.id), marin.id, 'marin à la tâche').tache = { etat, rounds };
    set(touchActors(get()));
    journaliser(get, set, [entreeDeGeste({ id: marin.id, nom: nomDe(marin) }, { verbe: 'joue', entite }), ...faits], 'detail', { actorId: marin.id, entite });
    return;
  }
  const step = etapeDeRecuperation(get, coque, etat, {
    id: idDansLaSequence(get, 'liberation'), kind: 'liberation', label: t('fenetre.recuperation'), meta: { source: entite }, annulable: { par: marin.id },
  }, { equipage: { membres: [marin] } });
  if (step) ouvrirLEtape(get, set, step, t('fenetre.recuperation'));
}
