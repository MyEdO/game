/**
 * LA DÉLÉGATION DU PLAN (MyEdO/game#5214 D2, #5601) : le canal d'achat du noyau (`canalDuNoyau`), qui achète par les seuls
 * verbes du joueur, et le verbe qui fait suivre au héros son plan conseillé par ce canal (`suivreLePlanDuHeros`), geste du
 * joueur qui délègue comme du pilote IA (`jouerPourLIA`). Module feuille sous `fabriquesDuNoyau` : il compose le plan
 * (`monde/planDuNiveau`), l'étal (`merchantFlow`, `lieuFlow`) et les gestes de l'objet sans qu'aucun d'eux ne le lise.
 */
import type { ActionsDuNoyau } from './actionsDuNoyau';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import type { IdDeMembre } from './designations';
import { offreDAchat, suivreLePlan, type AchatDObjet, type CanalDAchat } from './monde/planDuNiveau';
import { selectionDuLieu } from './merchantFlow';
import { echoppesDuLieu, refusDuService } from './lieuFlow';
import { compagnieDeLaPlace, membreParId, placeDuHeros } from './compagnies';
import { gestesDeLObjet } from './gestesDeLObjet';
import { refuserGeste } from './refusVisible';
import { bourseOf } from '../engine/bourse';
import { nomDe } from '../engine/nom';
import { garanti } from '../lib/garanti';
import { t } from '../i18n';

/** Ce qu'un achat change au héros `heroId` de l'état `s` : ses PX, ses objets et sa bourse. */
function empreinteDAchat(s: Jeu, heroId: string): string {
  const c = garanti(membreParId(s, heroId), heroId, 'héros du plan');
  return JSON.stringify([c.xp ?? 0, (c.items ?? []).map((i) => [i.uid, !!i.equipped]), bourseOf(c)]);
}

/** Ferme l'échoppe restée ouverte. */
function fermerLEtal(actions: ActionsDuNoyau, get: Get): void {
  if (get().merchant) actions.fenetreFermer('marchand');
}

/** L'objet `id` à l'étal ouvert, payé de la bourse du héros `heroId`, rangé chez lui, l'étal fermé, puis porté s'il se porte
 *  (`gestesDeLObjet`). */
function payerALEtal(actions: ActionsDuNoyau, get: Get, heroId: string, id: string): void {
  actions.fenetreChoisir('marchand', 'ajouterAuPanier', id);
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
}

/** L'achat de l'objet `a` par le héros `heroId`, à la première échoppe ouverte du lieu de sa compagnie dont l'étal le porte. */
function acheterLObjet(actions: ActionsDuNoyau, get: Get, heroId: string, a: AchatDObjet): void {
  const compagnie = compagnieDeLaPlace(get(), garanti(placeDuHeros(get(), heroId), heroId, 'héros placé'));
  for (const svc of echoppesDuLieu(get(), compagnie).filter((x) => refusDuService(get(), x, compagnie) === null)) {
    actions.ouvrirLaBoutique(svc.id, compagnie);
    if (get().merchant?.stock.some((l) => l.id === a.ref.id && l.qty > 0)) return payerALEtal(actions, get, heroId, a.ref.id);
    fermerLEtal(actions, get);
  }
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
      if (a.genre !== 'objet' && !offre) return t('plan.achatNonOffert', { name: nom });
      if (offre?.refus) return offre.refus;
      const avant = empreinteDAchat(get(), heroId);
      if (offre) (actions[offre.geste.verbe] as (...x: unknown[]) => void)(...offre.geste.args);
      else if (a.genre === 'objet') acheterLObjet(actions, get, heroId, a);
      fermerLEtal(actions, get);
      return empreinteDAchat(get(), heroId) === avant ? t('plan.achatSansEffet', { name: nom }) : null;
    },
  };
}

/** Le verbe de la délégation : le membre `membreId` suit son plan (`suivreLePlan`) par le canal du noyau, sous la
 *  sélection du lieu relue à chaque achat (`selectionDuLieu`). Rien d'acheté, le refus qui arrête le plan se dit.
 *  MyEdO/game#5601 */
export function creerActionsDuPlan(get: Get, set: Set) {
  return {
    suivreLePlanDuHeros: (membreId: IdDeMembre) => {
      if (!membreParId(get(), membreId)) return void refuserGeste(get, set, t('if.herosInconnu', { id: membreId }));
      const r = suivreLePlan(canalDuNoyau(get(), get, membreId), membreId, (a) => selectionDuLieu(get(), membreId)(a));
      const refus = r.refus ?? r.refusDObjet;
      if (!r.achats.length && refus) refuserGeste(get, set, refus);
    },
  } satisfies FabriqueDuNoyau;
}
