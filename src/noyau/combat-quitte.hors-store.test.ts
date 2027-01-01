/**
 * #5612 — le combat que le groupe quitte (`quitterLaScene`) se clôt sans issue (`cloreLeCombatQuitte`) : sa fin de
 * rencontre, puis le report sur le groupe (`finalizeBattle`, `REPORT_DE_COMBATTANT`). Ses Tests de fin de rencontre se
 * jouent dans la scène d'arrivée. LDB 18 l.171 ; LDB 19 l.70 ; LDB 20 l.25, l.86
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { describe, it, expect } from 'vitest';
import { ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { heroFaceAUnEnnemi } from './combatDeTest.testkit';
import { frapper } from './coupHorsBataille.testkit';
import {
  cascadeDeTest,
  draineCascade,
  tirerLesLocalisations,
} from './cascade.testkit';
import { pushStep } from './cascade';
import { avecLesTables, cleDeFixture } from './noyau.testkit';
import { t } from '../i18n';
import { tablesDuJeu } from './tablesDuJeu';
import { imposerLesD100 } from './battleRng.testkit';
import { checkBattleOver } from './combat/finDeCombat';
import { applyEffects } from './effets/effets';
import { registerScene } from './monde/registreDesScenes';
import { inBattleId } from './monde/combatants';
import { poserLEtat } from '../engine/poseDesEtats';
import { isPersistentCondition } from '../engine/persistence';
import { corruptionThreshold } from '../engine/corruption';
import { gameOpSchema } from '../data/schemas/grammaire/mecanique/declarationsRecursives';
import { testScene } from '../scenes/scene.testkit';
import { composerLeJeu } from '../hote/catalogue';
import type { Combatant } from '../engine/types';
import type { CascadeStep } from './pendings/cascade';
import { corruptionDue, reniementDu } from './corruptionDue.testkit';
import { COND } from '../engine/etatsNommes';
import { emptyScene } from './monde/sceneNeuve';

/** Le héros du duel, sous les maladies « full », frappé d'un Critique (« Subir ») par l'ennemi, au premier d100 double
 *  réussi ; la séquence du coup jouée, la bataille en cours. */
function critiqueEncaisse(): { banc: Banc; H: Combatant; E: Combatant } {
  const banc = ouvrirLeBanc({ catalogue: composerLeJeu({ regles: { 'maladie-mode': 'full', ...SANS_DEROUTE } }) });
  const { H, E } = heroFaceAUnEnnemi(banc, testScene());
  const g = banc.getState;
  frapper(banc, E, H, [11, 95, 50, 50, 50, 50], E.weapons[0]);
  tirerLesLocalisations(g);
  const deviation = g().pendingCascade!.participants.find((x) => x.kind === 'deviation')!;
  g().jetImposerLeResultat('cascadeTirage', 1, deviation.id);
  if (g().pendingCascade!.participants.find((x) => x.id === deviation.id)!.options?.length) g().jetRegler('cascade', 'choix', 'subir', deviation.id);
  g().jetValider('cascade');
  draineCascade(g);
  const b = g().battle!;
  expect([b.over, g().pendingCascade, inBattleId(b, H.id)!.tookCriticalThisFight], 'prémisse : Critique encaissé, combat en cours').toEqual([null, null, true]);
  return { banc, H, E };
}

/** Le groupe quitte la scène du combat pour la scène enregistrée `repli`. */
function quitter(banc: Banc): void {
  registerScene(emptyScene('repli', 6, 6), banc.getState().catalogue);
  banc.getState().quitterLaScene('repli');
}

describe('le combat quitté se clôt sans issue (#5612)', () => {
  it('le héros blessé garde ses Blessures et ses Blessures critiques au groupe', () => {
    const { banc, H } = critiqueEncaisse();
    const auCombat = structuredClone(inBattleId(banc.getState().battle!, H.id)!);
    expect(auCombat.wounds.current, 'prémisse : blessé').toBeLessThan(banc.getState().party[0].wounds.current);
    quitter(banc);
    const s = banc.getState();
    expect(s.battle).toBeNull();
    expect([s.party[0].wounds.current, s.party[0].criticalWounds]).toEqual([auCombat.wounds.current, auCombat.criticalWounds]);
  });

  it('l’État persistant suit le héros, l’État de rencontre reste au combat (`REPORT_DE_COMBATTANT.conditions`)', () => {
    const { banc, H } = critiqueEncaisse();
    expect([isPersistentCondition(COND.hemorragique), isPersistentCondition(COND.assourdi)], 'prémisse : un État persistant, un de rencontre').toEqual([true, false]);
    poserLEtat(inBattleId(banc.getState().battle!, H.id)!, COND.assourdi, 1, catalogueDuProcessus());
    quitter(banc);
    const etats = banc.getState().party[0].conditions.map((c) => c.id);
    expect(etats).toContain(COND.hemorragique);
    expect(etats).not.toContain(COND.assourdi);
  });

  it('le Test d’Infection Mineure du Critique est dû et se joue dans la scène d’arrivée : LDB 20 l.86', () => {
    const { banc, H } = critiqueEncaisse();
    quitter(banc);
    const g = banc.getState;
    expect(g().scene!.id).toBe('repli');
    const etape = g().pendingCascade?.participants.find((x) => x.kind === 'maladieDeFinDeCombat');
    expect(etape, 'la séquence de fin de rencontre reprend au slot de la scène d’arrivée').toMatchObject({ meta: { entry: 'infection', disease: 'infection-mineure' } });
    expect(etape!.participants!.map((p) => p.id)).toEqual([H.id]);
    imposerLesD100(99);
    g().jetLancer('cascadeEnBande', H.id);
    g().jetValider('cascade');
    expect(g().party[0].diseases?.map((d) => d.id)).toContain('infection-mineure');
  });

  it('le Test de seuil de Corruption ouvert par la fin de rencontre se joue dans la scène d’arrivée : LDB 19 l.70', () => {
    const banc = ouvrirLeBanc({ catalogue: composerLeJeu({ regles: { ...SANS_DEROUTE } }) });
    const { H, E } = heroFaceAUnEnnemi(banc, testScene());
    const g = banc.getState;
    const b = g().battle!;
    const h = inBattleId(b, H.id)!;
    inBattleId(b, E.id)!.traits = [...(inBattleId(b, E.id)!.traits ?? []), { id: 'corruption', arg: 'mineure' }];
    h.corruption = corruptionThreshold(h);
    // Hors d'action : son Test d'Exposition est résolu d'office (`routeBandByPilot`), raté ; le seuil reste à son joueur.
    poserLEtat(h, COND.inconscient, 1, catalogueDuProcessus(), { auteur: null });
    imposerLesD100(99, 99, 99, 99, 99, 99);
    quitter(banc);
    expect([g().scene!.id, g().party[0].corruption], 'prémisse : Points reportés au-delà du seuil').toEqual(['repli', corruptionThreshold(h) + 1]);
    expect(corruptionDue(g())).toMatchObject({ kind: 'seuil', heroId: H.id });
    imposerLesD100(1);
    g().jetLancer('cascadeEnBande', corruptionDue(g())!.heroId);
    g().jetValider('cascade');
    expect([corruptionDue(g()), reniementDu(g())]).toEqual([null, null]);
  });

  it('quitter après une victoire déjà reportée (`battle.over`) ne reporte pas une seconde fois', () => {
    const { banc, H, E } = critiqueEncaisse();
    const g = banc.getState;
    inBattleId(g().battle!, E.id)!.dead = true;
    checkBattleOver(g, banc.setState);
    draineCascade(g);
    expect(g().battle!.over?.groupe, 'prémisse : victoire reportée').toBe('victoire');
    applyEffects(g, banc.setState, [{ type: 'ops', on: 'heros', heroId: H.id, ops: [gameOpSchema.parse({ op: 'wounds', amount: 1, ignoreTB: true, ignoreAP: true })] }]);
    const apresLeReport = g().party[0].wounds.current;
    expect(apresLeReport, 'prémisse : l’écriture d’après le report touche le groupe').toBeLessThan(inBattleId(g().battle!, H.id)!.wounds.current);
    quitter(banc);
    expect(g().party[0].wounds.current).toBe(apresLeReport);
  });

  describe('l’étape qui survit au combat (`survitAuCombat`) passe seule à la scène d’arrivée (MyEdO/game#7318)', () => {
    const OPTIONS = [{ key: 'oui', label: t('retraite.continuer') }, { key: 'non', label: t('retraite.partir') }];
    const choix = (id: string, H: Combatant, survit?: true): CascadeStep => ({
      id, kind: 'choixDeRetraite', label: t('retraite.partir'), actorId: H.id, options: OPTIONS, defaultChoice: 'oui', meta: { ambitionIds: [] }, ...(survit ? { survitAuCombat: survit } : {}),
    });
    const sequences = (banc: Banc) => [banc.getState().pendingCascade, ...banc.getState().suspendedCascades].map((c) => c && [c.purpose, c.participants.map((p) => p.id)]);
    /** Le combat dont l'étape `depart` quitte la scène quand on la valide, `avant` joué juste avant. */
    const monter = (avant: (banc: Banc, H: Combatant) => void = () => {}) => {
      const banc = ouvrirLeBanc({ catalogue: composerLeJeu({ regles: { ...SANS_DEROUTE } }) });
      const { H } = heroFaceAUnEnnemi(banc, testScene());
      for (const c of banc.getState().battle!.combatants) c.traits = [];
      avecLesTables({ appliers: { ...tablesDuJeu().appliers, depart: () => { avant(banc, H); quitter(banc); return undefined; } } });
      return { banc, H, depart: { id: 'depart', kind: cleDeFixture('depart'), label: t('retraite.partir'), actorId: H.id, outcome: [] } satisfies CascadeStep };
    };
    const combat = (...etapes: CascadeStep[]) => cascadeDeTest(etapes, { purpose: 'combat' });
    const ATTENDU = [['affichage', ['due']]];

    it.each([false, true])('quitté hors d’une étape, sa séquence en pile : %s', (enPile) => {
      const { banc, H } = monter();
      const c = combat(choix('perdue', H), choix('due', H, true));
      banc.setState(enPile ? { suspendedCascades: [c] } : { pendingCascade: c });
      quitter(banc);
      expect(sequences(banc)).toEqual(ATTENDU);
    });

    it.each([false, true])('quitté par l’applier d’une étape, sa séquence en pile dessous : %s', (enPile) => {
      const { banc, H, depart } = monter();
      const reste = [choix('perdue', H), choix('due', H, true)];
      banc.setState(enPile ? { pendingCascade: combat(depart), suspendedCascades: [combat(...reste)] } : { pendingCascade: combat(depart, ...reste) });
      banc.getState().jetValider('cascade');
      expect([banc.getState().battle, sequences(banc)]).toEqual([null, ATTENDU]);
    });

    it('ouverte par l’étape même qui quitte la scène', () => {
      const { banc, depart } = monter((b, h) => { pushStep(b.setState, choix('perdue', h), 'combat'); pushStep(b.setState, choix('due', h, true), 'combat'); });
      banc.setState({ pendingCascade: combat(depart) });
      banc.getState().jetValider('cascade');
      expect([banc.getState().battle, sequences(banc)]).toEqual([null, ATTENDU]);
    });
  });
});
