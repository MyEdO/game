/**
 * Les verbes hors scène d'un membre en réserve (MyEdO/game#5251) : un héros de la réserve de la compagnie du groupe
 * s'équipe, dépense ses PX, écrit son historique et se fait soigner ; un verbe de scène le refuse.
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc } from './banc.testkit';
import { engage } from './creation/engagement.testkit';
import { placeDuHeros } from './compagnies';
import { ecrireActeur } from './monde/combatants';
import { availableChars } from '../engine/careerSlots';
import { levelsForCareer } from '../data/index';
import { isWearable } from '../engine/items';
import { seedBattleRng } from './battleRng';
import type { Combatant } from '../engine/types';
import { DESIGNATIONS } from './designations';

/** Un banc à deux engagés et deux compagnies ; `r` passe à la réserve de la compagnie du groupe. */
function unMembreEnReserve() {
  const persistes: Combatant[] = [];
  const banc = ouvrirLeBanc({ etat: { tailleDuGroupe: 2 }, persisterLeHeros: (h) => void persistes.push(h) });
  banc.getState().creerLaCompagnie('Bande');
  banc.getState().creerLaCompagnie('Candidats');
  banc.getState().recruterLeHeros(engage('g'));
  banc.getState().recruterLeHeros(engage('r'));
  banc.getState().mettreEnReserve('r');
  const enReserve = (): Combatant => {
    const place = placeDuHeros(banc.getState(), 'r');
    expect(place?.ou, 'r reste en réserve').toBe('reserve');
    return place!.heros;
  };
  return { banc, enReserve, persistes };
}

describe('les verbes hors scène d’un membre en réserve', () => {
  it('il s’équipe d’un objet qu’il porte', () => {
    const { banc, enReserve } = unMembreEnReserve();
    const objet = (enReserve().items ?? []).find((i) => isWearable(i) && !i.inside)!;
    banc.getState().equiperLObjet(objet.uid, !objet.equipped);
    expect(enReserve().items!.find((i) => i.uid === objet.uid)!.equipped).toBe(!objet.equipped);
  });

  it('il crée une panoplie ; prendre une panoplie, verbe de scène, le refuse', () => {
    const { banc, enReserve } = unMembreEnReserve();
    const avant = enReserve().loadouts ?? [];
    banc.getState().creerLaPanoplie('r');
    const neuve = enReserve().loadouts!.find((l) => !avant.some((a) => a.id === l.id))!;
    const garnie = (enReserve().items ?? []).find((i) => i.kind === 'melee')!;
    banc.getState().garnirLaPanoplie('r', neuve.id, 'main', garnie.uid);
    expect(enReserve().loadouts!.find((l) => l.id === neuve.id)!.main).toBe(garnie.uid);
    const active = enReserve().activeLoadoutId;
    banc.getState().prendreLaPanoplie('r', neuve.id);
    expect(enReserve().activeLoadoutId).toBe(active);
  });

  it('il dépense ses PX en une Augmentation de Caractéristique de sa carrière', () => {
    const { banc, enReserve } = unMembreEnReserve();
    banc.getState().accorderLesPx('r', 1000);
    const char = availableChars(levelsForCareer(enReserve().career ?? ''), enReserve().careerLevel ?? 1)[0];
    const avant = enReserve();
    banc.getState().acheterLaCaracteristique('r', char);
    const apres = enReserve();
    expect(apres.xp).toBeLessThan(avant.xp!);
    expect(apres.charAdvances?.[char] ?? 0).toBe((avant.charAdvances?.[char] ?? 0) + 1);
  });

  it('il écrit son historique, qui se persiste', () => {
    const { banc, enReserve, persistes } = unMembreEnReserve();
    banc.getState().ecrireLHistorique('r', { motivation: 'Venger son frère' });
    expect(enReserve().motivation).toBe('Venger son frère');
    expect(persistes[persistes.length - 1]).toBe(enReserve());
  });

  it('il se fait soigner à l’infirmerie, par un soigneur du groupe engagé', () => {
    const { banc, enReserve } = unMembreEnReserve();
    banc.setState((s) => ecrireActeur(s, ['g', 'r'], (h) => (h.id === 'g'
      ? { ...h, skills: [...h.skills.filter((sk) => sk.id !== 'guerison'), { id: 'guerison', advances: 60, characteristic: 'intelligence' }] }
      : { ...h, wounds: { ...h.wounds, current: 1 } })));
    banc.getState().ouvrirLeMedecin('r');
    expect(banc.getState().medic?.patientId).toBe('r');
    const soin = banc.getState().pendingHeal!;
    expect([soin.targetId, soin.healerId]).toEqual(['r', 'g']);
    seedBattleRng(1);
    banc.getState().jetLancer('soins');
    const reserves = banc.getState().compagnies;
    banc.getState().jetValider('soins');
    expect(enReserve().wounds.current).toBeGreaterThan(1);
    expect(banc.getState().compagnies, 'le soin en place se notifie (`touchActors`)').not.toBe(reserves);
  });

  it('ses objets, ses panoplies et lui-même comme porteur se désignent hors combat', () => {
    const { banc, enReserve } = unMembreEnReserve();
    const s = banc.getState();
    const heros = enReserve();
    expect(DESIGNATIONS.IdDObjet.lire(s)).toEqual(expect.arrayContaining((heros.items ?? []).map((i) => i.uid)));
    expect(DESIGNATIONS.IdDePanoplie.lire(s)).toEqual(expect.arrayContaining((heros.loadouts ?? []).map((l) => l.id)));
    expect(DESIGNATIONS.IdDePorteur.lire(s)).toContain('r');
  });
});
