/** Issue d'un combat : victoire, défaite, fuite, butin, vol de cargaison (#327). */
import { entreeDeSansObjet } from '../engine/journal';
import { harvestVictoryCreature } from './effets/depecage';
import {
  applyEffects,
  runFlow,
} from './effets/effets';
import { cloturer } from './effets/suites';
import { attribuerLaLigne, destinerLaLigne, livrerLeButin } from './effets/butin';
import * as massBattleFlow from './massBattleFlow';
import { reprendreLaPile, resumeSuspendedCascade } from './cascade';
import { applyLandCargoRaid, faitsDeCargaison } from './carriers';
import { t } from '../i18n';
import { avecLaPosition } from './compagnies';
import { semerAuCombat } from './sites';
import { lieuDuGroupe, placeById } from './worldMap';
import type { Get, Set } from './flowTypes';
import { releverDesMorts } from '../engine/fortune';
import type { Applique } from '../engine/faits';
import { quitterLaPartie } from './bandesDeJoueurs';
import { checkPartyWiped } from './partyWipe';
import { termeDUneBande } from './chapitreRecap';
import type { IssueDuCamp } from '../engine/combat';
import { garanti } from '../lib/garanti';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import type { SortiesDeFenetre } from './sortieDeFenetre';
import type { CorpsDesChoix } from './choixDesFenetres';
import type { FragmentDeTables } from './tablesPosees';
import { refermer } from './stateFields';

export function creerActionsDIssueDeCombat(get: Get, set: Set) {
  return {
    denouerLeVol: (outcome) => {
      const etat = get();
      if (!etat.cargoRaid) return;
      const { patch, pct, pertes } = applyLandCargoRaid(etat, outcome, etat.catalogue);
      set({ ...patch, ...refermer('cargoRaid') });
      if (pertes.length) {
        const source = { libelle: t(outcome === 'fuite' ? 'store.cargoRaidFled' : 'store.cargoRaidBroken') };
        get().ecrireAuJournal(pertes.flatMap((p) => faitsDeCargaison(get(), p.porteurId, p.pertes.map((l) => ({ ...l, enc: -l.enc })), p.reste, source)));
      } else if (outcome !== 'victoire' && pct > 0) {
        get().ecrireAuJournal(entreeDeSansObjet(t('store.leConvoi'), { motif: 'pillageSansCargaison' }));
      }
    },
  } satisfies FabriqueDuNoyau;
}

/** Les choix des fenêtres de butin (`CorpsDesChoix`) : hors combat, la ligne que prend le héros de la rangée
 *  (`attribuerLaLigne`) ; à la victoire, son destinataire (`destinerLaLigne`) et la créature que le groupe dépèce
 *  (`harvestVictoryCreature`). */
export function choixDuButin(get: Get, set: Set) {
  return {
    butin: { ligne: (uid, heroId) => attribuerLaLigne(get, set, uid, heroId) },
    victoire: { ligne: (uid, heroId) => destinerLaLigne(get, set, uid, heroId), depecer: (creatureId) => harvestVictoryCreature(get, set, creatureId) },
  } satisfies Partial<CorpsDesChoix>;
}

/** Quitte le combat que le groupe n'a pas gagné : le sort du convoi (#327), l'exploration, et le lieu du groupe, sa scène
 *  hors de celle du combat (MyEdO/game#7442), ou le repli de l'auteur du site, quitté sans poursuivant (MyEdO/game#6505) ; puis
 *  la suite de l'auteur (`EncounterDef.onDefeat`), que clôt `teardownDuRepli`. */
function quitterLeTerrain(get: Get, set: Set, issue: Exclude<IssueDuCamp, 'victoire'>): void {
  const suite = get().battle?.onDefeat;
  get().denouerLeVol(issue); // le convoi est pillé (vol-terrestre-defaite-pct, vol-terrestre-fuite-pct)
  if (issue === 'fuite') semerAuCombat(get, set);
  if (get().scene) set({ mode: 'exploration', battle: null });
  const { site, worldMap } = get();
  const lieu = lieuDuGroupe(get());
  if (site?.lieu && site.lieu === lieu?.id && worldMap) {
    const repli = lieu.site?.repli && placeById(worldMap, lieu.site.repli.id);
    if (repli) get().quitterLeSite();
    const refuge = repli && !get().site ? repli : lieu;
    if (refuge !== lieu) set(avecLaPosition(get(), { lieu: refuge.id }));
    if (get().scene?.id !== refuge.scene.id) get().quitterLaScene(refuge.scene.id, refuge.entry);
  }
  cloturer(get, set, suite && runFlow(get, set, suite), [{ verbe: 'teardownDuRepli' }]);
}

/** Les sorties des fenêtres de fin de combat : la victoire, la défaite, la fuite, le butin. */
export function sortiesDIssueDeCombat(get: Get, set: Set) {
  return {
    /** Ferme l'écran de victoire, au quorum (`sortie: 'quorum'`), et revient à l'exploration. */
    victoire: () => {
      const over = get().battle?.over?.groupe;
      if (over && over !== 'victoire') { // l'adversaire l'emporte, un joueur : son butin, puis le groupe quitte le terrain (MyEdO/game#6358)
        const { gear = [], destinataires } = garanti(get().pendingVictory, over, 'victoire de l’adversaire');
        set(refermer('pendingVictory'));
        livrerLeButin(get, set, gear, destinataires);
        return quitterLeTerrain(get, set, over);
      }
      get().denouerLeVol('victoire'); // combat gagné = le convoi est sauf (0 %), le flag s'éteint (#327)
      const pv = get().pendingVictory;
      const gear = pv?.gear ?? []; // chaque ligne à son destinataire, sinon au 1er héros (`livrerLeButin`)
      const cont = pv?.onContinue;
      // Scène de COMBAT d'une bataille de masse (ADE II 26-29) : la victoire tactique nourrit la réduction
      // de Puissance ennemie (l.139 : ennemis neutralisés), puis on reprend la vue de bataille.
      const kills = (pv?.defeated ?? []).reduce((n, d) => n + d.count, 0);
      const inMassBattleCombat = !!get().massBattle?.combatScene;
      const corps = get().battle?.combatants;
      set({ ...refermer('pendingVictory'), battle: null, mode: 'exploration' });
      livrerLeButin(get, set, gear, pv?.destinataires, corps);
      // #9 : téléport/dialogue de onVictory APRÈS la sortie de la victoire. S'il ouvre un dé (#1508), le teardown de combat
      // (couture UNIVERSELLE, noyau/cascade.ts) est la CLÔTURE qui le suit.
      const issue = cont?.length ? applyEffects(get, set, cont) : undefined;
      cloturer(get, set, issue, [{ verbe: 'teardownDeVictoire', kills, batailleDeMasse: inMassBattleCombat }]);
    },
    /** Ferme l'écran de l'ANÉANTISSEMENT hors combat (`checkPartyWiped`) : pas de bataille à reprendre, retour au menu ;
     *  dans une partie à plusieurs joueurs, la bande anéantie (`termeDUneBande`) quitte la partie (`quitterLaPartie`), ou, la
     *  dernière, la ferme (`Jeu.clotureConsommee`). MyEdO/game#5325 */
    aneantissement: () => {
      const terme = termeDUneBande(get());
      if (terme && !terme.fin) {
        set({ partyWiped: false, clotureConsommee: terme.ferme });
        return terme.ferme ? undefined : quitterLaPartie(get, set, terme.bande);
      }
      get().denouerLeVol('defaite'); // le convoi est pillé (vol-terrestre-defaite-pct, #327)
      set({ partyWiped: false, battle: null, screen: 'menu' });
    },
    /** Ferme l'écran du REPLI : dans une Scène de COMBAT de bataille de masse (ADE II 26-29), ni la défaite tactique ni la
     *  fuite ne mettent fin à la partie : les héros sont repoussés, soignés à la défaite (le combat de scène est une
     *  abstraction), tels qu'ils en sortent à la fuite (MyEdO/game#7448), l'issue
     *  `combatLost` alimente le camp allié (Duel l.223 : −20 ; Percée l.175 : Charge), et la bataille CONTINUE. */
    repli: () => {
      const issue = get().battle?.over?.groupe === 'fuite' ? 'fuite' : 'defaite';
      get().denouerLeVol(issue); // le convoi est pillé (vol-terrestre-defaite-pct, vol-terrestre-fuite-pct, #327)
      const cat = get().catalogue;
      const retraits: Applique = [];
      const heal = (c: import('../engine/types').Combatant): import('../engine/types').Combatant => {
        const soigne: import('../engine/types').Combatant = {
          ...c, wounds: { ...c.wounds, current: c.wounds.max }, criticalWounds: 0,
        };
        releverDesMorts(soigne, retraits, cat);
        return soigne;
      };
      set({ party: issue === 'defaite' ? get().party.map(heal) : get().party, battle: null, mode: 'exploration' });
      if (retraits.length) get().ecrireAuJournal(retraits);
      massBattleFlow.massBattleResumeCombat(get, set, 0, issue);
      resumeSuspendedCascade(get, set); // teardown de combat (couture universelle), comme la victoire
    },
    /** Ferme l'écran de DÉFAITE hors bataille de masse : reprise standard (retour à la scène / redémarrage). */
    defaite: () => quitterLeTerrain(get, set, 'defaite'),
    /** Ferme l'écran de FUITE hors bataille de masse. LDB 13 l.19 ; CRB 033 l.19 */
    fuite: () => quitterLeTerrain(get, set, 'fuite'),
    /** Ferme la fenêtre de loot — même contrat que la victoire : le non-attribué va au 1er héros. */
    butin: () => {
      const pl = get().pendingLoot;
      const leftover = pl?.gear ?? [];
      set(refermer('pendingLoot'));
      livrerLeButin(get, set, leftover, {}, [], pl?.title);
    },
  } satisfies Partial<SortiesDeFenetre>;
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  clotures: {
    teardownDeVictoire: (get, set, c) => {
      if (c.batailleDeMasse) massBattleFlow.massBattleResumeCombat(get, set, c.kills);
      // Teardown de combat (couture UNIVERSELLE, noyau/cascade.ts) : résume la cascade SUSPENDUE (ex. le
      // reste d'une journée de voyage interrompue par un abordage) — APRÈS l'écran de victoire, jamais devant ; un combat
      // que la victoire ouvre la garde jusqu'à sa propre sortie (`reprendreLaPile`). #4123
      reprendreLaPile(get, set);
    },
    teardownDuRepli: (get, set) => {
      reprendreLaPile(get, set);
      if (get().tourDeCampagne && get().party.every((h) => h.dead)) checkPartyWiped(get, set);
    },
  },
} satisfies FragmentDeTables;
