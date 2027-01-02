/**
 * QUI NE PEUT PAS PARLER (`sansVoix`) ne lance, ne contre ni ne dissipe, et focalise. LDB 46 l.120, l.159, l.163 ;
 * LDB 40 l.17 ; LDB 48 l.25 ; LDB 18 l.342-344 ; MDG 34 l.56 ; ADE3 56 l.137 ; VDM 69 l.30-42
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { traumaById } from '../engine/evolutionDesTraumas';
import { avecSequelles } from '../engine/trauma';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { projeterLesEtats, tickDurations } from '../engine/conditions';
import { desDuTest } from '../engine/dice.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { castBlockedBy } from '../engine/canauxDeMagie';
import { sansVoix } from '../engine/voix';
import { dispellableSpellsOn, dissipateSpell } from '../engine/dispel';
import type { ActiveEffect, Combatant } from '../engine/types';
import type { Flow } from '../engine/flowCore';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { ditParLeGeste, ouvrirLeBanc, type Banc } from './banc.testkit';
import { offresDeLActif } from './verbesDeLaBarre';
import { refusDeFocalisation } from './refusDeFocalisation';
import { counterspellCandidates } from './combat/contreSort';
import { refusDuLancer } from './combat/incantation';
import { voileDuLieu } from './meteoDuLieu';
import { poserLesSorts, sortDeTest } from './sortDeTest.testkit';
import { COND } from '../engine/etatsNommes';

const SORT = sortDeTest('sort-du-muet', { cn: 2 });
poserLesSorts(SORT);

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
const cat = () => banc.getState().catalogue;

const effet = (reste: Partial<ActiveEffect>): ActiveEffect => ({ label: 'Effet témoin', bonus: 0, duration: { scale: 'rounds', left: 9 }, ...reste });
const lanceur = (id: string, camp: 'groupe' | 'ennemis', reste: Partial<Combatant> = {}): Combatant => combattantDeTest({
  id, label: id, camp, characteristics: { intelligence: 60, 'force-mentale': 60 }, spells: [SORT.id],
  skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 20 }, { id: 'focalisation', characteristic: 'force-mentale', advances: 20 }] as Combatant['skills'], ...reste,
});
/** `a` au tour, face à `e` qui porte un Sort à dissiper. */
function enCombat(etat: Partial<Combatant>): Combatant {
  const a = lanceur('a', 'groupe', { pos: { x: 1, y: 1 }, ...etat });
  const e = lanceur('e', 'ennemis', { pos: { x: 2, y: 1 }, activeEffects: [effet({ spell: { spellId: SORT.id, casterId: 'e', label: 'Sort témoin', ni: 2 } })] });
  banc.setState({ mode: 'battle', refus: null, party: [a], battle: { combatants: [a, e], order: ['a', 'e'], baseOrder: ['a', 'e'], turn: 0, round: 1, action: null, selectedSpellId: null,
    reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, loadoutSwapped: false, over: null, log: [] } as never });
  return a;
}
/** Ce que `a` peut : lancer, contrer le Sort de `e`, dissiper (offre et geste), focaliser. */
function pouvoirs(a: Combatant) {
  const s = banc.getState();
  const e = s.battle!.combatants[1];
  const sort = garanti(entreeDe('spells', SORT.id, cat()), SORT.id, 'sort de fixture');
  const offre = offresDeLActif({ state: s, active: a, battle: s.battle!, scene: s.scene, gameTime: s.gameTime }).some((o) => o.actionId === 'dissipation-sort');
  const contre = counterspellCandidates(s.battle, null, (c) => voileDuLieu(s, c), e, a, cat()).some((c) => c.id === 'a');
  const refusDeDissiper = ditParLeGeste(banc, () => s.dissiperLeSort('a', SORT.id, 'e')).refus;
  return { lancer: refusDuLancer(s, a, e, sort), contre, offre, refusDeDissiper, focaliser: refusDeFocalisation(a, sort, cat()) };
}
const libre = { lancer: null, contre: true, offre: true, refusDeDissiper: null, focaliser: null };
const muet = (par: string) => {
  const refus = { motif: 'incantationBloquee', qui: 'a', par };
  return { lancer: refus, contre: false, offre: false, refusDeDissiper: refus, focaliser: null };
};

const opsDe = (n: unknown): GameOp[] => (Array.isArray(n) ? n.flatMap(opsDe)
  : n && typeof n === 'object' ? [...('op' in n ? [n as GameOp] : []), ...Object.values(n).flatMap(opsDe)] : []);

describe('la privation de parole', () => {
  it('un lanceur qui parle peut tout', () => expect(pouvoirs(enCombat({}))).toEqual(libre));

  /** MUTATIONS : `sansVoix` rend null (`voix.ts`) ; `castBlockedBy(…, 'dissipation')` retiré de `peutDissiper` (`testDeMagie.ts`),
   *  et le motif `incantationBloquee` de `dissiperLeSort` (`combat/gestes/magie.ts`) — rouge à chacune. */
  it('l’op `sansVoix` : ni Incantation, ni Contre-sort, ni dissipation, mais la Focalisation', () => {
    expect(pouvoirs(enCombat({ activeEffects: [effet({ passive: [{ op: 'sansVoix' }] as never })] }))).toEqual(muet('Effet témoin'));
  });

  it('la suffocation rend muet, sauf qui n’a pas besoin de respirer', () => {
    expect(pouvoirs(enCombat({ activeEffects: [effet({ suffocates: true })] }))).toEqual(muet('Suffocation'));
    expect(pouvoirs(enCombat({ activeEffects: [effet({ suffocates: true }), effet({ noBreath: true })] }))).toEqual(libre);
  });

  it('la Marque de Khorne interdit la Langue (Magick) et la Focalisation, sauf pour dissiper (MDG 34 l.56)', () => {
    expect(pouvoirs(enCombat({ traits: [{ id: 'marque-de-khorne' }] as Combatant['traits'] })))
      .toMatchObject({ contre: true, offre: true, refusDeDissiper: null, lancer: { motif: 'incantationBloquee' }, focaliser: expect.objectContaining({}) });
  });

  it('l’interdit qui comprend la dissipation : ni lancer, ni focaliser, ni contrer, ni dissiper (ADE3 56 l.137)', () => {
    const interdit = (dissipation: boolean) => {
      const a = lanceur('a', 'groupe');
      applyOps(a, [{ op: 'castPenalty', blocked: true, minutes: 4, ...(dissipation ? { dissipation } : {}) }], { rng: desDuTest, idNeuf: idsDeTest, auteurId: null, now: 0, catalogue: cat(), label: 'Interdit témoin' } as never);
      return pouvoirs(enCombat({ castPenalties: a.castPenalties }));
    };
    const refus = { motif: 'incantationBloquee', qui: 'a', par: 'Interdit témoin' };
    expect(interdit(true)).toEqual({ lancer: refus, contre: false, offre: false, refusDeDissiper: refus, focaliser: expect.objectContaining({ par: 'Interdit témoin' }) });
    expect(interdit(false)).toMatchObject({ lancer: refus, contre: true, offre: true, refusDeDissiper: null });
  });

  it('l’interdit sans durée propre a celle de l’effet qui le pose, et finit avec lui (VDM 69 l.229)', () => {
    const pose = (duree: object) => {
      const c = lanceur('a', 'groupe');
      applyOps(c, [{ op: 'castPenalty', skill: { id: 'langue' }, blocked: true }], { rng: desDuTest, idNeuf: idsDeTest, auteurId: 'e', now: 0, catalogue: cat(), label: 'Forme témoin', ...duree, sourceSpell: { spellId: SORT.id, casterId: 'e', label: 'Forme témoin', ni: 2 } } as never);
      return c;
    };
    const lus = (c: Combatant) => (['langue', 'focalisation', 'priere', 'dissipation'] as const).map((s) => castBlockedBy(c, s, cat()));
    const enRounds = pose({ defaultDurationRounds: 1 });
    expect(lus(enRounds)).toEqual(['Forme témoin', null, null, null]);
    expect(refusDuLancer(banc.getState(), enCombat({ activeEffects: enRounds.activeEffects }), banc.getState().battle!.combatants[1], garanti(entreeDe('spells', SORT.id, cat()), SORT.id, 'sort'))).toMatchObject({ motif: 'incantationBloquee', par: 'Forme témoin' });
    tickDurations(enRounds, cat());
    expect(lus(enRounds)).toEqual([null, null, null, null]);
    const dissipe = pose({ defaultUntilTime: 60 });
    expect(lus(dissipe)[0]).toBe('Forme témoin');
    dissipateSpell([dissipe], SORT.id, 'e', [] as never, cat());
    expect(lus(dissipe)[0]).toBeNull();
  });

  it('de la Bête indomptée, Sort instantané, elle dure jusqu’à la dissipation (VDM 69 l.42)', () => {
    const c = lanceur('a', 'groupe');
    applyOps(c, opsDe(entreeDe('spells', 'bete-indomptee', cat())?.effects).filter((o) => o.op === 'sansVoix'), { rng: desDuTest, idNeuf: idsDeTest, auteurId: 'e', now: 0, catalogue: cat(), label: 'Malédiction témoin', sourceSpell: { spellId: SORT.id, casterId: 'e', label: 'Malédiction témoin', ni: 2 } } as never);
    expect([c.activeEffects?.[0].duration, sansVoix(c, cat()), dispellableSpellsOn([c], [], () => undefined).map((d) => d.spellId)]).toEqual([{ scale: 'permanent' }, 'Malédiction témoin', [SORT.id]]);
    dissipateSpell([c], SORT.id, 'e', [] as never, cat());
    expect(sansVoix(c, cat())).toBeNull();
  });
});

describe('ce qui prive de parole dans la donnée', () => {
  it('chacun des Sorts dont la prose prive de parole le porte', () => {
    const portent = collectionDuCatalogue('spells', cat()).filter((s) => opsDe(s.effects as Flow).some((o) => o.op === 'sansVoix' || o.op === 'suffocate')).map((s) => s.id);
    expect(portent).toEqual(expect.arrayContaining(['forme-bestiale', 'langue-bestiale', 'incarnation-de-wyssan', 'chair-de-pierre', 'charme-changeant', 'ombres-etrangleuses', 'bete-indomptee']));
  });

  it('Pas voilé, seul, interdit aussi de dissiper (ADE3 56 l.137)', () => {
    const portent = (['spells', 'traits'] as const).flatMap((c) => collectionDuCatalogue(c, cat()).filter((e) => opsDe(e).some((o) => o.op === 'castPenalty' && o.dissipation)).map((e) => e.id));
    expect(portent).toEqual(['pas-voile']);
  });

  it('la langue amputée ; l’effet temporisé, à son terme, rend la parole', () => {
    expect(sansVoix(lanceur('a', 'groupe', { traumas: avecSequelles([], [traumaById('langue-amputee', 'tete', cat())]) }), cat())).toBe('Langue amputée');
    const c = lanceur('a', 'groupe');
    applyOps(c, [{ op: 'sansVoix', durationRounds: 3 } as GameOp], { rng: desDuTest, idNeuf: idsDeTest, auteurId: null, now: 0, catalogue: cat(), label: 'Propos témoins' } as never);
    expect([c.activeEffects?.[0].duration, sansVoix(c, cat()) !== null]).toEqual([{ scale: 'rounds', left: 3 }, true]);
    c.activeEffects = [];
    projeterLesEtats(c, [{ id: COND.enFlammes, value: 1 }]);
    expect(sansVoix(c, cat())).toBeNull();
  });
});
