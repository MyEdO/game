/**
 * LE COUP COINCÉ DANS SA PIÈCE (`ShipPoste.minuterie`) : les Rounds qu'il y reste, l'éclat à leur terme, et le Test par lequel un
 * servant l'éjecte ou en arrête la minuterie. DPG 30 l.165-167 ; #7491
 */
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { dataLabel } from '../data/schemas/dataLabel';
import { forceDuPorteur } from '../engine/characteristics';
import { coupSansJet } from '../engine/combat';
import type { Applique } from '../engine/faits';
import { consumeAmmo } from '../engine/items/inventaire';
import { loadedAmmo, unloadWeapon, weaponWithAmmo } from '../engine/items/munitions';
import { mannedPosteWeapon } from '../engine/items/postes';
import { entreeDeNarration, entreeDeRefus } from '../engine/journal';
import { nomDe } from '../engine/nom';
import { tireSesMunitions } from '../engine/relations';
import { estJete } from '../engine/tests';
import type { Combatant, ItemInstance, ShipPoste, Weapon } from '../engine/types';
import { effectiveWeaponDamage } from '../engine/weaponDamage';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { bus, EVT } from './bus';
import { crochetsDeBlessure } from './combat/perteHorsCoup';
import { payerLesActions } from './combat/etapes';
import { entiteDAction } from './combatLog';
import type { Get, Set as SetFn } from './flowTypes';
import { inBattleId } from './monde/combatants';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { DESAMORCAGE, posteDeLaBataille } from './monde/shipPostes';
import type { CascadeStep } from './pendings/cascade';
import { choiceStep, idDansLaSequence, monoStep, ouvrirLEtape } from './rollSeam';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['desamorcage', 'choixDuDesamorcage'] as const;

/** La pièce `poste` de `porteur`, fusionnée au coup qu'elle garde, et la munition de ce coup. */
function coupCoince(get: Get, porteur: Combatant, poste: ShipPoste): { servie: Combatant; arme: Weapon; munition: ItemInstance | undefined } {
  const { catalogue: cat, campaignNarratif } = get();
  const resoudre = objetDuNarratif(campaignNarratif, cat), servie = { ...porteur, mannedPoste: poste };
  const nue = garanti(mannedPosteWeapon(servie, poste, cat), poste.item.uid, 'arme de la pièce coincée');
  const munition = loadedAmmo(resoudre, servie, nue, cat);
  return { servie, arme: munition ? weaponWithAmmo(nue, munition, cat) : nue, munition };
}

/** Le coup coincé quitte sa pièce, perdu pour qui tire ses munitions : elle se recharge. */
function perdreLeCoup(get: Get, porteur: Combatant, poste: ShipPoste): Applique {
  const { servie, arme, munition } = coupCoince(get, porteur, poste), perdu: Applique = [];
  if (munition && tireSesMunitions(porteur)) consumeAmmo(servie, munition, perdu, { libelle: dataLabel(poste.item.label) }, get().catalogue);
  unloadWeapon(servie, arme, poste);
  return perdu;
}

/** Le coup coincé éclate dans la pièce `poste` de `porteur`, qui en prend la touche là où sa munition frappe. DPG 30 l.151, l.167 */
function eclaterDansSaPiece(get: Get, set: SetFn, porteur: Combatant, poste: ShipPoste, dr: number, sortie: Applique): void {
  const { catalogue: cat } = get();
  const { arme, munition } = coupCoince(get, porteur, poste);
  const degats = effectiveWeaponDamage(arme, forceDuPorteur(porteur, cat), cat) + dr;
  const { entree, blessures } = coupSansJet(arme, porteur, porteur, 'corps', degats, { roll: 0, critical: false }, cat);
  sortie.push(entreeDeNarration(t('piece.eclate', { arme: poste.item.label })), ...perdreLeCoup(get, porteur, poste), entree);
  const emplacement = entreeDe('trappings', munition?.trappingId, cat)?.sousLaFlottaison;
  crochetsDeBlessure(get, set).onPerteHorsCoup(porteur, { blessures, lieu: 'corps', auteur: null, mitigation: null, ...(emplacement ? { emplacement: { id: emplacement.id } } : {}) }, sortie);
}

/** Un Round de moins à la minuterie de chaque pièce ; à son terme le coup repart au tir suivant, ou éclate. DPG 30 l.165, l.167 */
function compterLesMinuteries(get: Get, set: SetFn, porteur: Combatant, sortie: Applique): void {
  for (const poste of porteur.postes ?? []) {
    const { minuterie } = poste;
    if (!minuterie || porteur.dead) continue;
    const rounds = minuterie.rounds - 1;
    if (rounds > 0) {
      poste.minuterie = { ...minuterie, rounds };
      sortie.push(entreeDeRefus({ motif: 'pieceCoincee', arme: dataLabel(poste.item.label), rounds }));
      continue;
    }
    if (minuterie.explosion) { eclaterDansSaPiece(get, set, porteur, poste, minuterie.explosion.dr, sortie); continue; }
    delete poste.minuterie;
    sortie.push(entreeDeNarration(t('piece.degagee', { arme: poste.item.label })));
  }
}

/** Ouvre le Test par lequel `servant` tente, de son Action, de désamorcer le coup coincé dans la pièce `poste`. DPG 30 l.167 */
export function ouvrirLeDesamorcage(get: Get, set: SetFn, servant: Combatant, poste: ShipPoste): void {
  const { catalogue } = get();
  const step = monoStep({
    id: idDansLaSequence(get, 'desamorcage'), kind: 'desamorcage', label: dataLabel(poste.item.label), actor: servant, difficulty: 'intermediaire', ligne: { test: DESAMORCAGE },
    stake: stakeRef('flux', 'desamorcage-test', { values: { rounds: garanti(poste.minuterie, poste.item.uid, 'minuterie de la pièce').rounds } }, catalogue),
    meta: { arme: poste.item.uid, source: entiteDAction('desamorcage-piece') }, annulable: {},
  }, catalogue);
  if (step) ouvrirLEtape(get, set, step, t('fenetre.desamorcage'));
}

/** La pièce de l'étape `step`, son coup encore coincé. */
function pieceDeLEtape(get: Get, step: CascadeStep): { porteur: Combatant; poste: ShipPoste } | undefined {
  const piece = posteDeLaBataille(String(step.meta?.arme), get().battle?.combatants ?? []);
  return piece?.poste.minuterie ? piece : undefined;
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    desamorcage: (get, set, step) => {
      if (!estJete(step.result)) return {};
      const qui = garanti(step.actorId, step.id, 'servant du désamorçage'), piece = pieceDeLEtape(get, step);
      const applique = payerLesActions(get, set, [qui], step.meta?.source);
      if (!step.result.success || !piece) return { applique };
      const suite = choiceStep({
        id: idDansLaSequence(get, 'choixDuDesamorcage'), kind: 'choixDuDesamorcage', actorId: qui, label: dataLabel(piece.poste.item.label),
        options: [
          { key: 'arreter', label: t('piece.arreter'), detail: t('piece.arreter.detail') },
          { key: 'ejecter', label: t('piece.ejecter'), detail: t('piece.ejecter.detail') },
        ],
        defaultChoice: 'arreter', meta: { arme: piece.poste.item.uid },
      });
      return { applique, ...(suite ? { insert: [suite] } : {}) };
    },
    choixDuDesamorcage: (get, _set, step) => {
      const piece = pieceDeLEtape(get, step);
      if (!piece || !step.chosen) return;
      const { porteur, poste } = piece, nom = nomDe(garanti(inBattleId(get().battle, step.actorId), step.id, 'servant du désamorçage')), arme = poste.item.label;
      bus.emit(EVT.SCENE_DIRTY);
      if (step.chosen === 'ejecter') return { applique: [entreeDeNarration(t('piece.ejectee', { nom, arme })), ...perdreLeCoup(get, porteur, poste)] };
      delete poste.minuterie;
      return { applique: [entreeDeNarration(t('piece.arretee', { nom, arme }))] };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  crochetsDeCombat: [{
    // DPG 30 l.165-167
    id: 'coups-coinces', phase: 'onRoundEnd', order: 22,
    run: ({ get, set, battle, sink }) => {
      for (const porteur of battle.combatants) {
        const sortie: Applique = [];
        compterLesMinuteries(get, set, porteur, sortie);
        for (const e of sortie) sink(e, porteur);
      }
    },
  }],
} satisfies FragmentDeTables;
