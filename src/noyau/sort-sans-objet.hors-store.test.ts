/**
 * UN SORT RÉUSSI SANS OBJET SUR SA CIBLE LE DIT, sans store (#3059 S5) : le lancer reste permis et payé ;
 * sur une réussite, la cible dont l'effet certain n'a rien à changer reçoit la raison typée de `opSansObjet` au
 * journal (entrée `sansObjet`), que l'application des ops tait. Une cible sur laquelle l'effet porte n'en reçoit aucune.
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { groupeDeScenario } from '../scenes/test-scenarios/_heros';
import { poserLEtat } from '../engine/poseDesEtats';
import type { Combatant } from '../engine/types';
import type { EntreeDuJournal } from '../engine/journal';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';

/** Un banc hors combat : un Prêtre capable de prier et son allié, la fiche de l'allié ajustée par `allie`. */
function auTemple(allie: (h: Combatant) => void = () => {}): { banc: Banc; pretre: Combatant; cible: Combatant } {
  const [pretre, cible] = groupeDeScenario(idsDeTest, ['pretre', 'soldat']);
  const priere = pretre.skills.find((s) => s.id === 'priere');
  if (priere) priere.advances = Math.max(priere.advances, 5);
  else pretre.skills.push({ id: 'priere', characteristic: 'sociabilite', advances: 5 });
  allie(cible);
  const banc = ouvrirLeBanc({ graine: 7, etat: { party: [pretre, cible] } });
  return { banc, pretre, cible };
}

/** Lance la Bénédiction de Ténacité sur la cible, réussie, et rend les entrées que le lancer a dites. */
function benir(banc: Banc, pretreId: string, cibleId: string): EntreeDuJournal[] {
  const avant = banc.getState().journal.length;
  banc.getState().incanterLeSort(pretreId, 'benediction-de-tenacite', cibleId);
  expect(incantationEnCours(banc.getState())?.targetId, 'témoin : le lancer s’ouvre sur la cible').toBe(cibleId);
  jeterLIncantation(banc.getState());
  if (!incantationEnCours(banc.getState())!.result!.cast) {
    const p = banc.getState().party.find((c) => c.id === pretreId)!;
    p.resilience = (p.resilience ?? 0) + 1;
    banc.getState().jetForcerLaReussite('cascade', idDeLIncantation(banc.getState()));
  }
  expect(incantationEnCours(banc.getState())!.result!.cast, 'témoin : la Bénédiction réussit').toBe(true);
  banc.getState().jetValider('cascade');
  return banc.getState().journal.slice(avant);
}

describe('Sort réussi sans objet sur sa cible', () => {
  it('cible sans État : la Bénédiction de Ténacité dit qu’elle n’a rien à retirer', () => {
    const { banc, pretre, cible } = auTemple();
    const dites = benir(banc, pretre.id, cible.id);
    expect(dites.filter((e) => e.sorte === 'sansObjet')).toEqual([{ sorte: 'sansObjet', nom: cible.label, raison: { op: 'removeCondition' } }]);
  });

  it('cible Exténuée : l’État part, aucune raison sans objet n’est dite', () => {
    const { banc, pretre, cible } = auTemple((h) => poserLEtat(h, 'extenue', 1, catalogueDuProcessus()));
    const lignes = benir(banc, pretre.id, cible.id);
    expect(lignes.filter((e) => e.sorte === 'sansObjet')).toEqual([]);
    expect(banc.getState().party.find((c) => c.id === cible.id)!.conditions.some((c) => c.id === 'extenue')).toBe(false);
  });
});
