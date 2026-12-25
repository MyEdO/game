/**
 * LA DÉLÉGATION DU PLAN (MyEdO/game#5214 D2, #5601) : le canal d'achat du noyau (`canalDuNoyau`), qui achète par les seuls
 * verbes du joueur, et le verbe qui fait suivre au héros son plan conseillé par ce canal (`suivreLePlanDuHeros`), geste du
 * joueur qui délègue comme du pilote IA (`jouerPourLIA`). Module feuille sous `fabriquesDuNoyau` : il compose le plan
 * (`monde/planDuNiveau`), l'étal (`merchantFlow`, `lieuFlow`) et les gestes de l'objet sans qu'aucun d'eux ne le lise.
 */
import type { RaisonDuRefus } from '../engine/journal';
import type { ActionsDuNoyau } from './actionsDuNoyau';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import type { IdDeMembre } from './designations';
import { offreDAchat, suivreLePlan, type AchatDObjet, type CanalDAchat, type SelectionDuJeu } from './monde/planDuNiveau';
import { selectionDuLieu } from './merchantFlow';
import { echoppesAchetables, refusDeLOffreDuService } from './lieuFlow';
import { compagnieDeLaPlace, membreParId, placeDuHeros } from './compagnies';
import { gestesDeLObjet } from './gestesDeLObjet';
import { refusDuChoixNomme } from './choixDeFenetre';
import { refusDeDecisionDeGroupe } from './netOwnership';
import { surfaceTientLaMain } from './modalArbiter';
import { refuserGeste } from './refusVisible';
import { bourseOf } from '../engine/bourse';
import { nomDe } from '../engine/nom';
import { refKey } from '../engine/careerSlots';
import { garanti } from '../lib/garanti';
import { memoByDeps } from '../lib/memoParIdentite';

/** Ce qu'un achat change au héros `heroId` de l'état `s` : ses PX, ses sorts, ses objets et sa bourse. */
function empreinteDAchat(s: Jeu, heroId: string): string {
  const c = garanti(membreParId(s, heroId), heroId, 'héros du plan');
  return JSON.stringify([c.xp ?? 0, c.spells ?? [], (c.items ?? []).map((i) => [i.uid, !!i.equipped]), bourseOf(c)]);
}

/** Ferme l'échoppe restée ouverte. */
function fermerLEtal(actions: ActionsDuNoyau, get: Get): void {
  if (get().merchant) actions.fenetreFermer('marchand');
}

/** L'objet `id` à l'étal ouvert, payé de la bourse du héros `heroId`, rangé chez lui, l'étal fermé, puis porté s'il se porte
 *  (`gestesDeLObjet`). L'article ou le héros que son choix refuse (`refusDuChoixNomme`) rend ce refus, rien de payé. */
function payerALEtal(actions: ActionsDuNoyau, get: Get, heroId: string, id: string): RaisonDuRefus | null {
  const article = refusDuChoixNomme(get(), 'marchand', 'ajouterAuPanier', id);
  if (article) return article;
  actions.fenetreChoisir('marchand', 'ajouterAuPanier', id);
  const payeur = refusDuChoixNomme(get(), 'marchand', 'payeur', heroId);
  if (payeur) return payeur;
  actions.fenetreChoisir('marchand', 'payeur', heroId);
  actions.fenetreChoisir('marchand', 'payer', true);
  const lignes = get().merchant?.pendingDistribution ?? [];
  for (const d of lignes) actions.fenetreChoisir('marchand', 'repartition', d.uid, heroId);
  fermerLEtal(actions, get);
  for (const d of lignes) {
    if (!('item' in d)) continue;
    const porter = gestesDeLObjet(get(), heroId, d.item.uid)?.porter;
    if (porter && !porter.porte && porter.refus === null) actions.equiperLObjet(d.item.uid, true);
  }
  return null;
}

/** L'achat de l'objet `a` par le héros `heroId`, à la première échoppe du lieu de sa compagnie dont l'offre d'achat se
 *  prend (`echoppesAchetables`, `refusDeLOffreDuService`, `prendreLOffre`) et dont l'étal le porte. L'étal est une
 *  décision de groupe (`refusDeDecisionDeGroupe`), refusée avant de l'ouvrir ; l'étal dont le tirage pose son jet au lieu
 *  de s'ouvrir (#273) rend `tirageEnAttente`. */
function acheterLObjet(actions: ActionsDuNoyau, get: Get, heroId: string, a: AchatDObjet): RaisonDuRefus | null {
  const duGroupe = refusDeDecisionDeGroupe(get());
  if (duGroupe) return duGroupe;
  const compagnie = compagnieDeLaPlace(get(), garanti(placeDuHeros(get(), heroId), heroId, 'héros placé'));
  for (const { echoppe: svc, offre } of echoppesAchetables(get(), compagnie).filter((x) => refusDeLOffreDuService(get(), x.echoppe.id, x.offre.id, compagnie) === null)) {
    actions.prendreLOffre(svc.id, offre.id, compagnie);
    if (!get().merchant && (get().pendingCascade || get().pendingEtalLot)) return { motif: 'tirageEnAttente' };
    const article = refKey(a.ref.id, a.ref.spec);
    if (get().merchant?.stock.some((l) => l.id === article && l.qty > 0)) return payerALEtal(actions, get, heroId, article);
    fermerLEtal(actions, get);
  }
  return null;
}

/** Le canal d'achat du noyau (`CanalDAchat`) au héros `heroId` : l'achat de PX joue le geste de son offre (`offreDAchat`),
 *  l'objet la suite de l'étal du lieu (`acheterLObjet`), par les seuls verbes `actions`. Le refus de l'offre se rend ; un
 *  verbe joué qui ne change ni PX, ni objets, ni bourse au héros (`empreinteDAchat`) rend un refus, son propre refus allant
 *  au siège qui le capte (`refuserGeste`). L'étal ne reste jamais ouvert. MyEdO/game#5214 */
export function canalDuNoyau(actions: ActionsDuNoyau, get: Get, heroId: string): CanalDAchat {
  return {
    etat: get,
    acheter: (a) => {
      const nom = nomDe(garanti(membreParId(get(), heroId), heroId, 'héros du plan'));
      const offre = a.genre === 'objet' ? null : offreDAchat(get(), heroId, a);
      if (a.genre !== 'objet' && !offre) return { motif: 'achatNonOffert', qui: nom };
      if (offre?.refus) return offre.refus;
      const avant = empreinteDAchat(get(), heroId);
      let refus: RaisonDuRefus | null = null;
      if (offre) (actions[offre.geste.verbe] as (...x: unknown[]) => void)(...offre.geste.args);
      else if (a.genre === 'objet') refus = acheterLObjet(actions, get, heroId, a);
      fermerLEtal(actions, get);
      if (refus) return refus;
      return empreinteDAchat(get(), heroId) === avant ? { motif: 'achatSansEffet', qui: nom } : null;
    },
  };
}

/** Refus du verbe `suivreLePlanDuHeros` au membre `membreId` : membre inconnu, en combat, ou sous une fenêtre qui tient la
 *  main (`surfaceTientLaMain`, l'étal ouvert compris, son panier intact) ; `null` : il suit son plan. Verdict UNIQUE du
 *  verbe et de son offre (`planEnVue`). PUR. MyEdO/game#5214 */
export function refusDeSuivreLePlan(s: Jeu, membreId: string): RaisonDuRefus | null {
  if (!membreParId(s, membreId)) return { motif: 'horsDesPlaces' };
  if (s.battle) return { motif: 'planEnCombat' };
  return surfaceTientLaMain(s) ? { motif: 'mainTenue' } : null;
}

/** Le verbe de la délégation : le membre `membreId` suit son plan (`suivreLePlan`) par le canal du noyau, sous la
 *  sélection du lieu relue à chaque état (`selectionDuLieu`). Le refus de l'objet (`refusDObjet`) se dit
 *  (`refuserGeste`) ; rien d'acheté, celui qui arrête le plan aussi. MyEdO/game#5601 ; MyEdO/game#5214 */
export function creerActionsDuPlan(get: Get, set: Set) {
  return {
    suivreLePlanDuHeros: (membreId: IdDeMembre) => {
      const refusDuVerbe = refusDeSuivreLePlan(get(), membreId);
      if (refusDuVerbe) return void refuserGeste(get, set, refusDuVerbe);
      const selection = memoByDeps<SelectionDuJeu>();
      const r = suivreLePlan(canalDuNoyau(get(), get, membreId), membreId, (a) => selection([get()], () => selectionDuLieu(get(), membreId))(a));
      const refus = r.achats.length ? r.refusDObjet : r.refus ?? r.refusDObjet;
      if (refus) refuserGeste(get, set, refus);
    },
  } satisfies FabriqueDuNoyau;
}
