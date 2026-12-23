/** Issue d'un combat : victoire, défaite, butin, vol de cargaison (#327). */
import { entreeDeSansObjet } from '../engine/journal';
import {
  applyEffects,
  confierLaSuite,
  cloturer,
  jouerFlowEntier,
  attribuerLaLigne,
  destinerLaLigne,
  livrerLeButin,
  harvestVictoryCreature,
} from './combatEffects';
import * as massBattleFlow from './massBattleFlow';
import { resumeSuspendedCascade } from './cascade';
import { applyLandCargoRaid, faitsDeCargaison } from './carriers';
import { t } from '../i18n';
import { avecLaPosition } from './compagnies';
import { lieuDuGroupe, placeById } from './worldMap';
import { flowFromEffects } from './monde/flow';
import type { Get, Set } from './flowTypes';
import { purgerLesEtats } from '../engine/conditions';
import type { Applique } from '../engine/faits';
import { bandesDesJoueurs } from './sieges';
import { quitterLaPartie } from './tableAuMemeEcran';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import type { SortiesDeFenetre } from './sortieDeFenetre';
import type { CorpsDesChoix } from './choixDesFenetres';
import type { FragmentDeTables } from './tablesPosees';

export function creerActionsDIssueDeCombat(get: Get, set: Set) {
  return {
    denouerLeVol: (outcome) => {
      const etat = get();
      if (!etat.cargoRaid) return;
      const { patch, pct, pertes } = applyLandCargoRaid(etat, outcome, etat.catalogue);
      set({ ...patch, cargoRaid: false });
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

/** Les sorties des fenêtres de fin de combat : la victoire, la défaite, le butin. */
export function sortiesDIssueDeCombat(get: Get, set: Set) {
  return {
    /** Ferme l'écran de victoire, au quorum (`sortie: 'quorum'`), et revient à l'exploration. */
    victoire: () => {
      get().denouerLeVol('victoire'); // combat gagné = le convoi est sauf (0 %), le flag s'éteint (#327)
      const pv = get().pendingVictory;
      const gear = pv?.gear ?? []; // chaque ligne à son destinataire, sinon au 1er héros (`livrerLeButin`)
      const cont = pv?.onContinue;
      // Scène de COMBAT d'une bataille de masse (ADE II 08) : la victoire tactique nourrit la réduction
      // de Puissance ennemie (l.139 : ennemis neutralisés), puis on reprend la vue de bataille.
      const kills = (pv?.defeated ?? []).reduce((n, d) => n + d.count, 0);
      const inMassBattleCombat = !!get().massBattle?.combatScene;
      set({ pendingVictory: null, battle: null, mode: 'exploration' });
      // DEUX lots à la suite : si le premier ouvre un dé à la porte (#1508), le second est SA suite et
      // ne doit pas passer devant — il part alors dans la continuation de l'étape ouverte, et le teardown
      // de combat (couture UNIVERSELLE, noyau/cascade.ts) est la CLÔTURE qui les suit tous les deux.
      let issue = gear.length ? livrerLeButin(get, set, gear, pv?.destinataires) : undefined;
      if (cont?.length) {
        // #9 : téléport/dialogue de onVictory APRÈS la sortie de la victoire. Si le butin a différé, ce lot-ci est SA
        // suite — confié en APPEND derrière le reste du butin (`confierLaSuite`).
        if (issue) confierLaSuite(set, [{ verbe: 'reprendreFlow', flow: flowFromEffects(cont) }]);
        else issue = applyEffects(get, set, cont);
      }
      cloturer(get, set, issue, [{ verbe: 'teardownDeVictoire', kills, batailleDeMasse: inMassBattleCombat }]);
    },
    /** Ferme l'écran de l'ANÉANTISSEMENT hors combat (`checkPartyWiped`) : pas de bataille à reprendre, retour au menu ;
     *  parmi d'autres bandes, la sienne quitte la partie (`quitterLaPartie`, MyEdO/game#5325). */
    aneantissement: () => {
      if (bandesDesJoueurs(get()).length > 1) {
        set({ partyWiped: false });
        return quitterLaPartie(get, set);
      }
      get().denouerLeVol('defaite'); // le convoi est pillé (vol-terrestre-defaite-pct, #327)
      set({ partyWiped: false, battle: null, screen: 'menu' });
    },
    /** Ferme l'écran du REPLI : dans une Scène de COMBAT de bataille de masse (ADE II 08), la défaite tactique ne met
     *  PAS fin à la partie : les héros sont repoussés (soignés, le combat de scène est une abstraction), l'issue
     *  `combatLost` alimente le camp allié (Duel l.223 : −20 ; Percée l.175 : Charge), et la bataille CONTINUE. */
    repli: () => {
      get().denouerLeVol('defaite'); // combat perdu = le convoi est pillé (vol-terrestre-defaite-pct, #327)
      const cat = get().catalogue;
      const retraits: Applique = [];
      const heal = (c: import('../engine/types').Combatant): import('../engine/types').Combatant => {
        const soigne = {
          ...c, wounds: { ...c.wounds, current: c.wounds.max }, criticalWounds: 0, dead: false, deces: undefined, outOfRencontre: false,
        };
        retraits.push(...purgerLesEtats(soigne, () => true, cat));
        return soigne;
      };
      set({ party: get().party.map(heal), battle: null, mode: 'exploration' });
      if (retraits.length) get().ecrireAuJournal(retraits);
      massBattleFlow.massBattleResumeCombat(get, set, 0, 'defaite');
      resumeSuspendedCascade(get, set); // teardown de combat (couture universelle), comme la victoire
    },
    /** Ferme l'écran de DÉFAITE hors bataille de masse : reprise standard (retour à la scène / redémarrage). */
    defaite: () => {
      get().denouerLeVol('defaite'); // combat perdu = le convoi est pillé (vol-terrestre-defaite-pct, #327)
      if (get().scene) set({ mode: 'exploration', battle: null });
      // Le repli de l'auteur du site (MyEdO/game#6505), quitté sans poursuivant ; sinon la scène du lieu, hors de celle du
      // combat (MyEdO/game#7442).
      const { site, worldMap } = get();
      const lieu = lieuDuGroupe(get());
      if (site?.lieu && site.lieu === lieu?.id && worldMap) {
        const repli = lieu.site?.repli && placeById(worldMap, lieu.site.repli.id);
        if (repli) get().quitterLeSite();
        const refuge = repli && !get().site ? repli : lieu;
        if (refuge !== lieu) set(avecLaPosition(get(), { lieu: refuge.id }));
        if (get().scene?.id !== refuge.scene.id) get().quitterLaScene(refuge.scene.id, refuge.entry);
      }
      resumeSuspendedCascade(get, set); // teardown de combat (couture universelle), comme la victoire
    },
    /** Ferme la fenêtre de loot — même contrat que la victoire : le non-attribué va au 1er héros. */
    butin: () => {
      const pl = get().pendingLoot;
      const leftover = pl?.gear ?? [];
      set({ pendingLoot: null });
      if (leftover.length) jouerFlowEntier(livrerLeButin(get, set, leftover));
    },
  } satisfies Partial<SortiesDeFenetre>;
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  clotures: {
    teardownDeVictoire: (get, set, c) => {
      if (c.batailleDeMasse) massBattleFlow.massBattleResumeCombat(get, set, c.kills);
      // Teardown de combat (couture UNIVERSELLE, noyau/cascade.ts) : résume la cascade SUSPENDUE (ex. le
      // reste d'une journée de voyage interrompue par un abordage) — APRÈS l'écran de victoire, jamais devant.
      resumeSuspendedCascade(get, set);
    },
  },
} satisfies FragmentDeTables;
