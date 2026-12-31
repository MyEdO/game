/** Une aventure du jeu de rôle jouée par ses parcours : le banc, ses gestes de joueur et ses lectures. */
import { expect, vi } from 'vitest';
import { blessuresPosees } from '../../../src/engine/characteristics';
import { withBourseMoney } from '../../../src/engine/bourse';
import type { Combatant, Weapon } from '../../../src/engine/types';
import { garanti } from '../../../src/lib/garanti';
import { ouvrirLeBanc, type Banc } from '../../../src/noyau/banc.testkit';
import { poserLaCampagne } from '../../../src/noyau/campagne.testkit';
import { campagneDuJeu, paquetDuJeu } from '../../../src/noyau/campagneLivree';
import { avanceEtapeCascade, draineCascade, naitreDOffice } from '../../../src/noyau/cascade.testkit';
import { MELEE } from '../../../src/noyau/combatDeTest.testkit';
import { frapper } from '../../../src/noyau/coupHorsBataille.testkit';
import { reponsesDuNoeud } from '../../../src/noyau/dialogue';
import { applyEffects } from '../../../src/noyau/effets/effets';
import type { BuiltinCampaign } from '../../../src/noyau/index';
import { poserLeGroupe } from '../../../src/noyau/marcheDuGroupe';
import { createHero, idsDeTest } from '../../../src/noyau/moteur.testkit';
import { franchirLeRound, lancerLeRoundDu } from '../../../src/noyau/ouvertureDuTour.testkit';
import { lieuDuGroupe } from '../../../src/noyau/worldMap';

export const MASSUE: Weapon = { ...MELEE, damage: { plusBF: false, flat: 60 } };

/** Un héros que la suite ne perd pas : ses dés de combat sont tirés. */
export const heros = (label: string, seed: number, careerId: string): Combatant => {
  const ne = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId, label, seed });
  return withBourseMoney({ ...ne, id: `h-${seed}`, wounds: blessuresPosees(ne, 500, 500) }, { gold: 1, silver: 0, brass: 0 }, idsDeTest);
};

/** Le groupe `groupe` à l'entrée de l'aventure `campagne`, son ouverture fermée. */
export function ouvrirLAventure(campagne: BuiltinCampaign, groupe: Combatant[]) {
  const banc: Banc = ouvrirLeBanc({ desFixes: false });
  const get = () => banc.getState();
  get().fixerLeGroupe(groupe);
  expect(poserLaCampagne(banc.getState, campagneDuJeu(campagne), paquetDuJeu(campagne).scenes[0].id)).toBeNull();
  get().fenetreValider('ouverture');

  const dialogue = () => get().dialogue?.dialogue.id;
  const jouerLesDes = (de: number) => { for (let i = 0; i < 40 && get().pendingCascade; i++) avanceEtapeCascade(banc.getState, () => de); };
  /** Choisit la réponse `id` ; chaque Test qu'elle ouvre reçoit `de`. */
  const repondre = (id: string, de = 1): void => {
    expect(reponsesDuNoeud(get()).map((r) => r.id as string), `« ${dialogue()} »`).toContain(id);
    get().fenetreChoisir('dialogue', 'reponse', id);
    jouerLesDes(de);
  };
  const combattant = (id: string): Combatant => garanti(get().battle!.combatants.find((c) => c.id === id), id, 'combattant');
  return {
    banc, get, dialogue, repondre, combattant,
    suivre: (...ids: string[]) => ids.forEach((id) => repondre(id)),
    aller: (x: number, y: number, z?: number, de = 1) => { expect(poserLeGroupe(banc.getState, banc.setState, { x, y, ...(z ? { z } : {}) }), `case ${x},${y},${z ?? 0}`).toBe(true); jouerLesDes(de); },
    agir: (id: string, action: string, de = 1) => {
      get().jouerAction(id, action);
      const ouvert = () => Object.entries(get()).filter(([k, v]) => /^(pending|dialogue$|fenetre|revel|journalOuvert|butin)/.test(k) && v != null && typeof v !== 'function').map(([k, v]) => k + JSON.stringify(v).slice(0, 200)).join(' | ');
      expect(get().refus, `${id} › ${action} ; ${JSON.stringify(get().refus)} ; ouvert : ${ouvert()}`).toBeFalsy();
      jouerLesDes(de);
    },
    /** Aborde le personnage `id` de la scène. */
    parler: (id: string) => applyEffects(banc.getState, banc.setState, [{ type: 'startDialogue', dialogue: garanti(get().scene!.entities.find((e) => e.id === id)?.dialogueId, id, 'dialogue'), speakerId: { id } }]),
    entite: (id: string) => get().scene!.entities.find((e) => e.id === id),
    /** Le lieu de la carte où se tient le groupe. */
    lieu: () => lieuDuGroupe(get())?.id,
    drapeau: (f: string) => get().flags[f] === true,
    px: () => get().party.map((h) => h.xp ?? 0),
    /** Un coup mortel sur chacun des adversaires debout, puis les Rounds passent jusqu'à la victoire. */
    vaincre: (): void => {
      naitreDOffice(banc.getState);
      lancerLeRoundDu(banc);
      for (let tour = 0; tour < 20 && !get().battle!.over; tour++) {
        for (const c of get().battle!.combatants.filter((x) => x.camp === 'ennemis' && !x.dead && (x.wounds?.current ?? 0) > 0)) {
          if (get().battle!.over) break;
          frapper(banc, combattant(get().party[1].id), combattant(c.id), [1, 99], MASSUE);
          draineCascade(banc.getState);
          vi.restoreAllMocks();
        }
        franchirLeRound(banc, []);
        lancerLeRoundDu(banc);
      }
      expect(get().battle!.over?.groupe).toBe('victoire');
      get().fenetreFermer('victoire');
    },
  };
}
