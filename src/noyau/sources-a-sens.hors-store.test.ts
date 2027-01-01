/**
 * Les sources d'Avantage et de Désavantage d'un Test (#6163, C4c1) : la rangée de règle à `sens` émet une source
 * (`LigneDeSource`), rangée dans sa colonne (`verser`), portée par la cible jusqu'à la porte des jets (`avantageDuTest`),
 * où les sources s'annulent une pour une ; le tir figé de l'IA porte les siennes par la porte de l'attaque
 * (`jeterLAttaque`) ; le rejeu « sans cette ligne » est une seule primitive (`rejeuSansLaLigne`). CRB 024 l.50-54 ;
 * LDB 14 l.104, l.114
 */
import { rollRangedAttacker } from '../engine/toucheResolue.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { describe, it, expect } from 'vitest';
import { ouvrirLeBanc, catalogueDuBanc, catalogueDuJeu5e } from './banc.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { initialNet } from './etat';
import { battleRng, poserBattleRng } from './battleRng';
import { resolveAttack, victimeEnVue } from './combat/resolution';
import type { JeuDuNoyau } from './machinerieDuNoyau';
import { ligneDeRegle, ligneDeValeur } from '../engine/reglesChiffrees';
import { montantAffiche, verser, type LigneDeSource, type ModificateursDuTest, type ModLine, type Weapon } from '../engine/types';
import {
  avecModificateur, avecSource, bumpSL, cibleBrute, cibleDuJetDeCombat, cibleDuTest, evaluateTest, jeterLeDe, jetPose, rejeuSansLaLigne, type JetDeTest,
} from '../engine/tests';
import { getTestPolicy } from '../engine/testPolicy';
import { coeurDeLaPartie, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { soutienDe } from '../engine/skills';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { desEnSuite } from '../engine/dice.testkit';
import { t } from '../i18n';
import { d100 } from '../engine/dice';
import { jeterLeD100 } from './battleRng.testkit';
import { emptyScene } from './monde/sceneNeuve';

const CAT_5E = catalogueDuJeu5e();
const CAT_4E = catalogueDuBanc();
const JET: JetDeTest = { porteur: null, teste: { characteristic: 'force' } };

/** Un catalogue dont la rangée `aide` de `soutien` est une source de Désavantage : une rangée à `sens` quelconque. */
const CAT_DESAVANTAGE = catalogueDeTest({
  'regles.json': [{
    id: 'soutien', type: 'regles', label: 'Soutien', desc: '', source: { book: 'livre-de-base', page: 155 },
    rangees: [{ id: 'aide', label: 'Gêne', famille: 'circonstance', sens: 'desavantage' }],
  }],
});
const desavantage = (): LigneDeSource & { sens: 'desavantage' } => {
  const l = ligneDeRegle('soutien', 'aide', undefined, CAT_DESAVANTAGE);
  if (!l || !('sens' in l) || l.sens !== 'desavantage') throw new Error('la rangée à sens rend une source de Désavantage');
  return { ...l, sens: l.sens };
};
/** Le Momentum d'un camp sans fiche, d'une autre cause. CRB 037 l.13 */
const MOMENTUM: LigneDeSource = { label: 'Momentum du camp', famille: 'jet', sens: 'avantage', cause: 'regles/avantage' };

/** Le d100 `de` jeté par la porte des jets du banc 5e contre 50, la cible portant `sources`. */
function jete(de: number, sources: readonly LigneDeSource[]) {
  ouvrirLeBanc({ catalogue: CAT_5E });
  const policy = getTestPolicy(CAT_5E);
  return jeterLeDe(JET, de, sources.reduce(avecSource, cibleDuTest(50, 'intermediaire', 0, policy)), undefined, policy, CAT_5E);
}

describe('la rangée à sens est une source (CRB 024 l.50-54)', () => {
  it('rend une source sans montant, rangée dans la colonne des sources, affichée par son sens', () => {
    const l = desavantage();
    expect(l).toEqual({ label: 'Gêne', famille: 'circonstance', ref: { category: 'regles', id: 'soutien' }, sens: 'desavantage', cause: 'regles/soutien/aide' });
    const m: ModificateursDuTest = { mods: [], modsDR: [], sources: [] };
    verser(m, l);
    expect(m).toEqual({ mods: [], modsDR: [], sources: [l] });
    expect(montantAffiche(l)).toBe(t('ecran.jet.desavantage'));
    expect(() => ligneDeValeur('soutien', 'aide', undefined, CAT_DESAVANTAGE)).toThrow(/soutien.*aide/);
  });

  it('le Soutien refuse une rangée `aide` en vigueur qui n’est pas une source (CRB 024 l.144)', () => {
    const cat = catalogueDeTest({
      'regles.json': [{
        id: 'soutien', type: 'regles', label: 'Soutien', desc: '', source: { book: 'livre-de-base', page: 155 },
        rangees: [{ id: 'aide', label: 'Aide', famille: 'jet', value: 10 }],
      }],
    });
    const meneur = combattantDeTest({ id: 'meneur', label: 'Meneur', camp: 'groupe' });
    expect(() => soutienDe(meneur, { characteristic: 'force' }, ['aidant'], cat)).toThrow(/soutien.*aide/);
  });

  it('une source de Désavantage inverse le d100 quand l’issue empire, et annule une source d’Avantage', () => {
    expect(jete(19, []).roll, 'témoin').toBe(19);
    expect(jete(19, [desavantage()]).roll, '19 réussi devient 91 raté').toBe(91);
    expect(jete(19, [desavantage(), MOMENTUM]).roll, 'Avantage et Désavantage s’annulent').toBe(19);
    const deuxFois = jete(19, [desavantage(), desavantage()]);
    expect([deuxFois.roll, deuxFois.soldeDAvantage], 'une cause ne compte qu’une source').toEqual([91, -1]);
  });
});

describe('le tir figé de l’IA passe par la porte de l’attaque', () => {
  const ARC: Weapon = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 4 }, range: 50, qualities: [] };
  it('il porte les sources de ses modificateurs et le drapeau du Test de combat', () => {
    ouvrirLeBanc({ catalogue: CAT_5E });
    const tireur = combattantDeTest({ id: 'tireur', label: 'Tireur', camp: 'ennemis', weapons: [ARC] });
    const cible = combattantDeTest({ id: 'cible', label: 'Cible', camp: 'groupe' });
    const tir = rollRangedAttacker(() => undefined, tireur, cible, ARC, d100(desEnSuite([1])), undefined, undefined, [desavantage()], 2, CAT_5E);
    expect(tir.sources?.map((s) => s.cause)).toEqual(['regles/soutien/aide']);
    expect(tir.combat).toBe(true);
    expect([tir.deNaturel, tir.roll, tir.soldeDAvantage], 'le Désavantage a inversé 01 en 10').toEqual([1, 10, -1]);
  });
});

describe('le rejeu « sans cette ligne » (`rejeuSansLaLigne`)', () => {
  const ARC_4E: Weapon = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 4 }, range: 50, qualities: [] };
  const PENALITE: ModLine = { label: 'Tir dans la mêlée', famille: 'circonstance', value: -20 };

  it('au 4e, il rend l’issue que les rejeux rendaient : la valeur de la ligne retirée de la cible', () => {
    const policy = getTestPolicy(CAT_4E);
    for (const cible of [-15, 5, 30, 85, 110]) {
      for (let de = 1; de <= 100; de++) {
        const pose = jetPose(evaluateTest(de, cibleDuJetDeCombat(cible, 'intermediaire', 0, policy), undefined, policy));
        expect(rejeuSansLaLigne(pose, PENALITE, policy), `${de} contre ${cible}`)
          .toEqual(evaluateTest(de, avecModificateur(cibleBrute(pose), -PENALITE.value), undefined, policy));
      }
    }
  });

  it('au 5e, la source retirée, l’Avantage et le Désavantage se rejouent sur le dé naturel', () => {
    const pose = jetPose(jete(19, [desavantage()]));
    expect([pose.roll, pose.success, pose.deNaturel, pose.soldeDAvantage]).toEqual([91, false, 19, -1]);
    const rejoue = rejeuSansLaLigne(pose, desavantage(), getTestPolicy(CAT_5E));
    expect([rejoue.roll, rejoue.success, rejoue.sources]).toEqual([19, true, undefined]);
  });

  const LIGNE_DR = { label: 'Voile', famille: 'circonstance', dr: -1 } as const;
  const issue = (r: { success: boolean; sl: number }) => [r.success, r.sl];

  it('sa ligne de DR se retire du DR seul au 4e, que le DR soit dans la cible ou ajouté au jet posé (LDB 12 l.119-121)', () => {
    const policy = getTestPolicy(CAT_4E);
    for (let de = 1; de <= 100; de++) {
      const sans = issue(evaluateTest(de, cibleDuJetDeCombat(45, 'intermediaire', 0, policy), undefined, policy));
      const dansLaCible = jetPose(evaluateTest(de, cibleDuJetDeCombat(45, 'intermediaire', 0, policy, -1), undefined, policy));
      expect(issue(rejeuSansLaLigne(dansLaCible, LIGNE_DR, policy)), `${de}, DR dans la cible`).toEqual(sans);
      const ajoute = bumpSL(jetPose(evaluateTest(de, cibleDuJetDeCombat(45, 'intermediaire', 0, policy), undefined, policy)), -1, policy);
      expect(issue(rejeuSansLaLigne(ajoute, LIGNE_DR, policy)), `${de}, DR ajouté au jet`).toEqual(sans);
    }
  });

  it('sa ligne de DR se retire de la cible au 5e, verdict compris (CRB 024 l.58-63)', () => {
    const policy = getTestPolicy(CAT_5E);
    for (let de = 1; de <= 100; de++) {
      const avec = bumpSL(jetPose(evaluateTest(de, cibleDuJetDeCombat(45, 'intermediaire', 0, policy), undefined, policy)), -1, policy);
      expect(issue(rejeuSansLaLigne(avec, LIGNE_DR, policy)), `${de}`)
        .toEqual(issue(evaluateTest(de, cibleDuJetDeCombat(45, 'intermediaire', 0, policy), undefined, policy)));
    }
  });

  it('au 4e, le tir dévié part de la cible non écrêtée (LDB 14 l.114)', () => {
    const policy = getTestPolicy(CAT_4E);
    const pose = jetPose(evaluateTest(6, cibleDuJetDeCombat(-14, 'intermediaire', 0, policy), undefined, policy));
    expect([pose.target, pose.success], 'la cible −14 s’écrête à 1').toEqual([1, false]);
    const devie = rejeuSansLaLigne(pose, PENALITE, policy);
    expect([devie.target, devie.success, devie.sl]).toEqual([6, true, 0]);
  });

  it('au 4e, le tir dévié dans la mêlée garde les lignes de DR du tir d’origine (LDB 14 l.114)', () => {
    const cat = catalogueDeTest({
      ...livreDe(CAT_4E),
      'weather.json': { ...livreDe(CAT_4E)['weather.json']!, visibilites: [{ id: idDeFixture('visibilite', 'voile-de-test'), label: 'Voile', drPenalty: -1, beyondM: 1, source: { book: 'livre-de-base', page: 1 } }] },
    });
    const tireur = combattantDeTest({ id: 'tireur', label: 'Tireur', camp: 'groupe', pos: { x: 0, y: 0 }, weapons: [ARC_4E] });
    tireur.characteristics['capacite-de-tir'] = 55;
    const cible = combattantDeTest({ id: 'cible', label: 'Cible', camp: 'ennemis', pos: { x: 4, y: 0 }, engagedWith: ['allie'] });
    const allie = combattantDeTest({ id: 'allie', label: 'Allié', camp: 'groupe', pos: { x: 5, y: 0 }, engagedWith: ['cible'] });
    const scene = { ...emptyScene('scene-test'), meteo: { visibilite: { id: idDeFixture('visibilite', 'voile-de-test') } } };
    const get = (() => ({ scene, battle: { combatants: [tireur, cible, allie] }, catalogue: cat, facing: {}, net: initialNet(), suspendedCascades: [], ecrireAuJournal: () => {} })) as unknown as () => JeuDuNoyau;
    const rng = battleRng();
    poserBattleRng({ ...desEnSuite([55], { borne: true, ensuite: 1 }), graine: () => 0 });
    let tir: ReturnType<typeof resolveAttack>;
    try { tir = resolveAttack(get, tireur, cible, ARC_4E, jeterLeD100)!; } finally { poserBattleRng(rng); }
    const vue = victimeEnVue(get(), tireur, cible, ARC_4E, {}, tir!.res);
    if (vue.eligibles) throw new Error('un seul engagé, aucun dé');
    expect(vue.victime.id).toBe('allie');
    expect(vue.lance.attackerDetail, 'cible 45 + 20 : 55 touche à +1 DR, −1 DR du Voile').toMatchObject({ roll: 55, target: 65, success: true, sl: 0 });
  });
});

describe('le rejeu « sans cette ligne » rend le jet neuf sans elle, sous les deux cœurs', () => {
  const S = (cause: string, sens: 'avantage' | 'desavantage'): LigneDeSource => ({ label: cause, famille: 'jet', sens, cause });
  const SOURCES: LigneDeSource[][] = [[], [S('a1', 'avantage')], [S('d1', 'desavantage')], [S('d1', 'desavantage'), S('d2', 'desavantage')], [S('a1', 'avantage'), S('d1', 'desavantage')], [S('a1', 'avantage'), S('a2', 'avantage'), S('d1', 'desavantage')]];
  const issue = (r: { success: boolean; sl: number }) => `${r.success}/${r.sl}`;

  /** Les écarts entre le rejeu sans une ligne (valeur, DR de la cible, DR ajouté au jet posé, source de Désavantage) et le
   *  jet neuf sans elle, sur un échantillon de cibles, de Difficultés et de sources (deux jeux par cas, en rotation), chaque
   *  d100. */
  function ecarts(cat: Catalogue): string[] {
    ouvrirLeBanc({ catalogue: cat });
    const policy = getTestPolicy(cat);
    const out: string[] = [];
    let k = 0;
    const sets = () => (coeurDeLaPartie(cat) === '5e' ? [SOURCES[k++ % SOURCES.length], SOURCES[(k + 2) % SOURCES.length]] : [[]]);
    for (const combat of [true, false]) for (const diff of ['facile', 'intermediaire', 'difficile'] as const) for (const drC of combat ? [0, -1, 1] : [0])
    for (const w of [10, -20]) for (const v of [-20, 25, 75, 125]) for (const mdr of [0, 1, -1, 2]) for (const src of sets()) {
      const fab = (vv: number, dd: number, s: readonly LigneDeSource[]) => s.reduce(avecSource, combat ? cibleDuJetDeCombat(vv, diff, 0, policy, dd) : cibleDuTest(vv, diff, 0, policy));
      const jete = (de: number, c: ReturnType<typeof fab>, m: number) => bumpSL(jeterLeDe(JET, de, c, undefined, policy, cat), m, policy);
      const valeur: ModLine = { label: 'L', famille: 'circonstance', value: w };
      const cible = fab(v, drC, src);
      const sansValeur = avecModificateur(cible, -w);
      const sansDrC = fab(v, 0, src);
      const sansSource = src.map((s) => fab(v, drC, src.filter((x) => x.cause !== s.cause)));
      for (let de = 1; de <= 100; de++) {
        const pose = jetPose(jete(de, cible, mdr));
        const comparer = (cas: string, rejeu: { success: boolean; sl: number }, neuf: { success: boolean; sl: number }) => {
          if (issue(rejeu) !== issue(neuf)) out.push(`${cas} v${v} w${w} ${diff} drC${drC} mdr${mdr} [${src.map((s) => s.cause)}] d${de}`);
        };
        comparer('valeur', rejeuSansLaLigne(pose, valeur, policy), jete(de, sansValeur, mdr));
        if (drC) comparer('dr-cible', rejeuSansLaLigne(pose, { label: 'D', famille: 'circonstance', dr: drC }, policy), jete(de, sansDrC, mdr));
        if (mdr) comparer('dr-jet', rejeuSansLaLigne(pose, { label: 'D', famille: 'circonstance', dr: mdr }, policy), jete(de, cible, 0));
        src.forEach((s, i) => { if (s.sens === 'desavantage') comparer('desavantage', rejeuSansLaLigne(pose, { ...s, sens: s.sens }, policy), jete(de, sansSource[i], mdr)); });
      }
    }
    return out;
  }

  it('au 4e', () => { expect(ecarts(CAT_4E)).toEqual([]); });
  it('au 5e, sources comprises', () => { expect(ecarts(CAT_5E)).toEqual([]); });

  it('son type refuse le retrait d’une source d’Avantage, ou d’une source de sens indéterminé', () => {
    const policy = getTestPolicy(CAT_5E);
    const pose = jetPose(jete(19, [desavantage(), MOMENTUM]));
    const indetermine: LigneDeSource = MOMENTUM;
    // @ts-expect-error une source d'Avantage
    rejeuSansLaLigne(pose, { ...MOMENTUM, sens: 'avantage' as const }, policy);
    // @ts-expect-error une source dont le sens n'est pas resserré
    rejeuSansLaLigne(pose, indetermine, policy);
    expect(rejeuSansLaLigne(pose, desavantage(), policy).roll, 'le Désavantage retiré, l’Avantage reste').toBe(19);
  });
});
