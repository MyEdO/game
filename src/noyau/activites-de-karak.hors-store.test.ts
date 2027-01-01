/**
 * Les Activités naines jouées par le noyau : entrer dans une Carrière sans PX, ajouter des niveaux à un Talent possédé,
 * fabriquer une munition comptée à l'unité, au risque d'une explosion. LSS 42 l.75-79, l.122-128 ; LSS 50 l.31-47
 *
 * Les entrées se lisent dans la donnée par la FORME de leurs ops, jamais par leur id.
 */
import { describe, expect, it } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { confirmerLeTestDuFlow, offreALOp, pratiquer, tirerSansEffet } from './interlude.testkit';
import { draineCascade } from './cascade.testkit';
import { refusDeLActivite } from './verdictsDInterlude/apprentissage';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { createHero } from '../engine/character';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { unitesDuTrapping } from '../engine/items/inventaire';
import { bourseBrass, withBourseMoney } from '../engine/bourse';
import { effectiveTalents } from '../engine/talentsPossedes';
import { walkFlow } from '../engine/flowCore';
import type { ActivityDef } from '../engine/equipageDEtape';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { Combatant } from '../engine/types';
import { ACTIVITIES } from '../data';
import { testOuvert } from './testDeScene.testkit';
import { poserLInventaire } from '../engine/items/pose';

const entree = (op: GameOp['op'], champ?: string): ActivityDef =>
  ACTIVITIES.find((a) => offreALOp(a, op) && (!champ || JSON.stringify(a.flow).includes(`"${champ}"`)))!;
const opDe = <K extends GameOp['op']>(a: ActivityDef, op: K): Extract<GameOp, { op: K }> => {
  let trouvee: GameOp | undefined;
  walkFlow(a.flow!, (n) => { if (n.kind === 'effet' && n.effet.type === 'ops') trouvee ??= n.effet.ops.find((o) => o.op === op); return undefined; });
  return trouvee as Extract<GameOp, { op: K }>;
};
const SERMENT = entree('entrerEnCarriere');
const TATOUAGES = entree('grantTalent', 'enPlus');
const FEU = entree('giveTrapping', 'aLUnite');
const CARRIERE = opDe(SERMENT, 'entrerEnCarriere').carrieres[0];
const TALENT = opDe(TATOUAGES, 'grantTalent').talent.id;
const MUNITION = opDe(FEU, 'giveTrapping').objet!.id;

function interlude(careerId: string, prepare: (h: Combatant) => void = () => undefined, speciesId = 'nains', catalogue = catalogueDuBanc()) {
  const h = withBourseMoney(createHero({ idNeuf: idsDeTest, speciesId, careerId, label: 'Nain', seed: 5 }), { gold: 10, silver: 0, brass: 0 }, idsDeTest);
  prepare(h);
  const banc = ouvrirLeBanc({ catalogue, graine: 7, desFixes: true, etat: { party: [h], screen: 'interlude', bank: [] } });
  banc.actions.ouvrirLInterlude(3);
  tirerSansEffet(banc.getState);
  return { banc, id: h.id };
}
const lui = (banc: Banc) => banc.getState().party[0];
const reste = (banc: Banc) => banc.getState().interlude!.perHero[lui(banc).id].left;
const niveau = (h: Combatant, talentId: string) => effectiveTalents(h).filter((t) => t.talentId === talentId).reduce((n, t) => n + (t.times ?? 1), 0);

describe('le Serment de Tueur (LSS 42 l.122-128)', () => {
  it('un Nain d’une autre Classe entre au premier Niveau, sans PX, pour une Activité ; il ne peut le redire', () => {
    const { banc, id } = interlude('artisan', (h) => { h.careerLevel = 2; h.xp = 40; });
    pratiquer(banc.getState, id, SERMENT.id);
    expect([lui(banc).career, lui(banc).careerLevel, lui(banc).xp, reste(banc)]).toEqual([CARRIERE, 1, 40, 2]);
    expect(refusDeLActivite(banc.getState(), id, SERMENT)).not.toBeNull();
  });

  it.each([[150, 3, 50], [40, 1, 40]])('la règle ouvre le Niveau 3 : %i PX → Niveau %i, %i PX', (xp, niveau, restants) => {
    const { banc, id } = interlude('artisan', (h) => { h.xp = xp; }, 'nains', catalogueDuBanc({ 'interlude-serment-de-tueur-niveau': 3 }));
    pratiquer(banc.getState, id, SERMENT.id);
    expect([lui(banc).career, lui(banc).careerLevel, lui(banc).xp]).toEqual([CARRIERE, niveau, restants]);
  });

  it('un humain ne peut le prononcer', () => {
    const { banc, id } = interlude('artisan', undefined, 'humains-reiklander');
    expect(refusDeLActivite(banc.getState(), id, SERMENT)).not.toBeNull();
  });
});

describe('les Gardes de Grimnir (LSS 50 l.31-47)', () => {
  const tueur = (possede: boolean) => (h: Combatant) => {
    h.skills.push(...['theologie', 'runes'].map((spec) => ({ id: 'savoir', spec, characteristic: 'intelligence' as const, advances: 10 })));
    h.talents = possede ? [{ talentId: TALENT, times: 1 }] : [];
  };
  const tatouer = (banc: Banc, issues: boolean[]) => {
    pratiquer(banc.getState, lui(banc).id, TATOUAGES.id);
    for (const reussi of issues) confirmerLeTestDuFlow(banc, reussi, reussi ? 1 : -1);
    expect(testOuvert(banc.getState())).toBeNull();
  };

  it.each([
    { cas: 'les trois Tests réussis', issues: [true, true, true], niveaux: 3 },
    { cas: 'Théologie ratée', issues: [false], niveaux: 1 },
    { cas: 'Runes ratées', issues: [true, false], niveaux: 1 },
    { cas: 'Tatouage raté', issues: [true, true, false], niveaux: 1 },
  ])('$cas : Résistance à la magie au niveau $niveaux', ({ issues, niveaux }) => {
    const { banc } = interlude(CARRIERE, tueur(true));
    tatouer(banc, issues);
    expect([niveau(lui(banc), TALENT), reste(banc)]).toEqual([niveaux, 2]);
  });

  it('refaits, ils n’ajoutent rien ; sans le Talent, ils n’en donnent aucun', () => {
    const { banc } = interlude(CARRIERE, tueur(true));
    tatouer(banc, [true, true, true]);
    tatouer(banc, [true, true, true]);
    expect(niveau(lui(banc), TALENT)).toBe(3);
    const sans = interlude(CARRIERE, tueur(false)).banc;
    tatouer(sans, [true, true, true]);
    expect(niveau(lui(sans), TALENT)).toBe(0);
  });

  it('il y faut un Tueur, et les deux Savoirs', () => {
    const autre = interlude('artisan', tueur(true));
    expect(refusDeLActivite(autre.banc.getState(), autre.id, TATOUAGES)).not.toBeNull();
    const ignorant = interlude(CARRIERE);
    expect(refusDeLActivite(ignorant.banc.getState(), ignorant.id, TATOUAGES)).not.toBeNull();
  });
});

describe('le feu-dragon (LSS 42 l.75-79)', () => {
  const METIER = { id: 'metier', spec: 'ingenieur', characteristic: 'dexterite', advances: 10 } as const;
  const alchimiste = (h: Combatant) => {
    h.skills.push({ ...METIER });
    poserLInventaire(h, [...(h.items ?? []), itemFromTrappingById('laboratoire-alchimique-portatif', idsDeTest)!]);
  };
  it('réussi à +3 DR, il donne 15 tirs pour 2 pistoles', () => {
    const { banc, id } = interlude('artisan', alchimiste);
    const avant = bourseBrass(lui(banc));
    pratiquer(banc.getState, id, FEU.id);
    confirmerLeTestDuFlow(banc, true, 3);
    expect([unitesDuTrapping([lui(banc)], MUNITION), avant - bourseBrass(lui(banc))]).toEqual([15, 24]);
  });

  it('un échec perd les ingrédients ; une Maladresse explose et blesse', () => {
    for (const [de, blesse] of [[95, false], [99, true]] as const) {
      const { banc, id } = interlude('artisan', alchimiste);
      pratiquer(banc.getState, id, FEU.id);
      confirmerLeTestDuFlow(banc, false, -3, de);
      draineCascade(banc.getState, 20);
      expect([unitesDuTrapping([lui(banc)], MUNITION), lui(banc).wounds.current < lui(banc).wounds.max]).toEqual([0, blesse]);
    }
  });

  it('sans laboratoire ni Talent Concocter, il est refusé', () => {
    const sansLaboratoire = (talents: Combatant['talents']) => {
      const { banc, id } = interlude('artisan', (h) => { h.skills.push({ ...METIER }); h.talents = talents; });
      return refusDeLActivite(banc.getState(), id, FEU);
    };
    expect(sansLaboratoire([])).toMatchObject({ motif: 'accesReserve' });
    expect(sansLaboratoire([{ talentId: 'concocter', times: 1 }])).toBeNull();
  });
});
