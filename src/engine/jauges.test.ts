import { describe, expect, it } from 'vitest';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { schema } from '../data/schemas/defs/sante/jauges';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { minutesParSemaine } from './clock';
import {
  compterLeFacteur, echeancesDeLaJauge, etatDeLaJauge, jaugesNeuves, noterLeFacteur, palierAtteint, palierDeLaJauge, passifsDesJauges, recalculer,
  reglerLesJauges, tomberAuRecalcul, varier, type EtatDeJauge, type FacteurDeJauge, type Jauge,
} from './jauges';

const source = { book: 'mer-des-griffes', page: 130 };
const facteur = (id: string, plus: number, n: number, sign: 1 | -1 = 1, groupe?: string) =>
  ({ id, label: id, effect: { sign, dice: { n, sides: 10, plus } }, ...(groupe ? { groupe } : {}), source });
const JAUGE = {
  id: 'jauge-du-banc', type: 'jauges', label: 'Jauge du banc', porteur: 'navire', base: 3, uneFois: true, source,
  facteurs: [facteur('petit', 5, 0, 1, 'offrande'), facteur('moyen', 5, 1, 1, 'offrande'), facteur('grand', 5, 2, 1, 'offrande'), facteur('faute', 0, 1, -1), facteur('faveur', 0, 1)],
} as unknown as Jauge;

/** Compte les facteurs `ids` dans l'ordre, chaque dé tombant sur `face` ; rend l'état et l'issue de chacun. */
function compter(ids: readonly string[], face: (id: string) => number, jauge = JAUGE): { etat: EtatDeJauge; issues: (number | string)[] } {
  let etat = etatDeLaJauge(undefined, jauge);
  const issues = ids.map((id) => {
    const compte = compterLeFacteur(etat, jauge, jauge.facteurs.find((f) => f.id === id)!, ({ n, plus = 0 }) => n * face(id) + plus);
    etat = compte.etat;
    return 'sansObjet' in compte ? compte.sansObjet : 'delta' in compte ? compte.delta : 'note';
  });
  return { etat, issues };
}

describe('le compte d’un facteur (MDG 15 l.85)', () => {
  it('petit, moyen puis grand sacrifice : le grand seul', () => {
    const { etat, issues } = compter(['petit', 'moyen', 'grand'], () => 4);
    expect(issues).toEqual([5, 4, 4]);
    expect(etat.score).toBe(JAUGE.base + 13);
  });

  it('grand puis petit : le grand seul, et le petit le dit', () => {
    const { etat, issues } = compter(['grand', 'petit'], () => 4);
    expect(issues).toEqual([13, 'depasse']);
    expect(etat.score).toBe(JAUGE.base + 13);
  });

  it('c’est l’effet obtenu qui départage, jamais le rang du facteur', () => {
    const { etat, issues } = compter(['moyen', 'grand'], (id) => (id === 'moyen' ? 10 : 1));
    expect(issues).toEqual([15, 'depasse']);
    expect(etat.score).toBe(JAUGE.base + 15);
  });

  it('les facteurs hors groupe s’additionnent au meilleur du groupe, une fois chacun', () => {
    const { etat, issues } = compter(['petit', 'faveur', 'faute', 'faveur', 'petit'], (id) => (id === 'faute' ? 6 : 2));
    expect(issues).toEqual([5, 2, -6, 'dejaCompte', 'dejaCompte']);
    expect(etat).toEqual({ score: JAUGE.base + 1, appliques: { petit: 5, faveur: 2, faute: -6 } });
  });

  it('sans `uneFois`, un facteur se recompte', () => {
    const { uneFois: _uneFois, ...libre } = JAUGE;
    expect(compter(['faveur', 'faveur'], () => 2, libre as Jauge)).toEqual({ etat: { score: JAUGE.base + 4 }, issues: [2, 2] });
  });
});

/** La jauge du banc, recalculée chaque semaine sur trois paliers à bouts ouverts. MDG 14 l.143, l.187-202 */
const palier = (id: string, min: number | null, max: number | null, bonus: number) =>
  ({ id, label: id, desc: id, min, max, ...(bonus ? { passive: [{ op: 'skillDRBonus', testType: 'tous', bonus }] } : {}), source });
const { uneFois: _uneFoisDuBanc, ...sansUneFois } = JAUGE;
const CADENCEE = { ...sansUneFois, cadence: { semaines: 1 }, paliers: [palier('haut', 11, null, 1), palier('milieu', 0, 10, 0), palier('bas', null, -1, -1)] } as unknown as Jauge;
const facteurDuBanc = (id: string) => CADENCEE.facteurs.find((f) => f.id === id)!;
const SEMAINE = minutesParSemaine();

describe('les paliers d’une jauge (MDG 14 l.187-202)', () => {
  const cat = catalogueDeTest({ 'jauges.json': [CADENCEE as never] });

  it('le palier se lit au score courant, bornes incluses, bouts ouverts', () => {
    expect([1000, 11, 10, 0, -1, -1000].map((score) => palierDeLaJauge(CADENCEE, score)?.id)).toEqual(['haut', 'haut', 'milieu', 'milieu', 'bas', 'bas']);
    expect(palierDeLaJauge(JAUGE, 3)).toBeUndefined();
  });

  it('un palier n’est atteint que s’il change', () => {
    expect(palierAtteint(CADENCEE, 10, 11)?.id).toBe('haut');
    expect(palierAtteint(CADENCEE, 3, 9)).toBeUndefined();
  });

  it('les passifs suivent le score ; une jauge non tenue vaut sa base et joue son palier', () => {
    const bonus = (score?: number) => passifsDesJauges('navire', score === undefined ? {} : { [CADENCEE.id]: { score } }, cat).map((o) => (o as { bonus?: number }).bonus);
    expect([bonus(), bonus(11), bonus(-1)]).toEqual([[], [1], [-1]]);
    const haute = catalogueDeTest({ 'jauges.json': [{ ...CADENCEE, base: 50 } as never] });
    expect(passifsDesJauges('navire', undefined, haute)).toHaveLength(1);
  });

  it('une borne extrême chiffrée arrête le score, un bout ouvert non', () => {
    const fermee = { ...CADENCEE, paliers: [palier('haut', 5, 10, 0), palier('bas', 0, 4, 0)] } as unknown as Jauge;
    expect([varier({ score: 3 }, fermee, 50), varier({ score: 3 }, fermee, -50)]).toEqual([{ etat: { score: 10 }, delta: 7 }, { etat: { score: 0 }, delta: -3 }]);
    expect(varier({ score: 3 }, CADENCEE, -50)).toEqual({ etat: { score: -47 }, delta: -50 });
  });
});

describe('le recalcul périodique d’une jauge (MDG 14 l.143)', () => {
  it('un facteur compté se note sans rien tirer, une fois', () => {
    const refus = () => { throw new Error('dé lancé'); };
    const { etat, ...compte } = compterLeFacteur({ score: 3 }, CADENCEE, facteurDuBanc('faute'), refus);
    expect([etat, compte]).toEqual([{ score: 3, notes: ['faute'] }, { note: true }]);
    expect(compterLeFacteur(etat, CADENCEE, facteurDuBanc('faute'), refus)).toEqual({ etat, sansObjet: 'dejaCompte' });
  });

  it('dans un groupe, le dernier noté compte seul', () => {
    const notes = ['petit', 'faute', 'grand', 'moyen'].reduce<EtatDeJauge>((etat, id) => noterLeFacteur(etat, CADENCEE, facteurDuBanc(id)), { score: 3 }).notes;
    expect(notes).toEqual(['faute', 'moyen']);
  });

  it('le recalcul doit les facteurs suscités puis les notés, chacun une fois, ignore un id inconnu, vide les notes et compte les effets sans dé', () => {
    const { etat, comptes, dus } = recalculer({ score: 3, depuis: 0, notes: ['faute', 'faveur'] }, CADENCEE, ['faveur', 'inexistant'], SEMAINE);
    expect([dus.map((f) => f.id), comptes]).toEqual([['faveur', 'faute'], []]);
    expect(etat).toEqual({ score: 3, depuis: SEMAINE });
    const constant = { ...facteurDuBanc('faute'), effect: { sign: -1, dice: { n: 0, sides: 10, plus: 5 } } } as FacteurDeJauge;
    const sansDe = recalculer({ score: 3, notes: ['faute', 'faveur'] }, { ...CADENCEE, facteurs: [constant, facteurDuBanc('faveur')] } as Jauge, [], SEMAINE);
    expect(sansDe).toEqual({ etat: { score: 3, depuis: SEMAINE }, comptes: [{ facteur: constant, delta: -5, score: -2 }], acquis: -5, dus: [facteurDuBanc('faveur')] });
  });

  it('des facteurs de sens contraire se somment avant la borne : leur ordre ne change pas l’issue', () => {
    const bornee = { ...CADENCEE, base: 9, paliers: [palier('haut', 5, 10, 0), palier('bas', 0, 4, 0)] } as unknown as Jauge;
    const { etat, dus } = recalculer({ score: 9, depuis: 0, notes: ['faveur', 'faute'] }, bornee, [], SEMAINE);
    expect([etat.score, dus.length]).toEqual([9, 2]);
    const jouer = (...effets: number[]) => effets.map((_, i) => tomberAuRecalcul(etat, bornee, effets.slice(0, i + 1).reduce((a, b) => a + b), i === effets.length - 1))
      .map((r) => [r.score, r.etat.score]);
    expect([jouer(6, -4), jouer(-4, 6), jouer(4, -10)]).toEqual([[[10, 9], [10, 10]], [[5, 9], [10, 10]], [[10, 9], [3, 3]]]);
  });

  it('une jauge neuve ouvre sa première période à sa naissance ; ses échéances sont celles de la période', () => {
    const cat = catalogueDeTest({ ...livreDe(catalogueDuProcessus()), 'jauges.json': [CADENCEE as never, { ...JAUGE, id: 'sans-cadence' } as never] });
    const naissance = 40 * SEMAINE + 5;
    const neuves = jaugesNeuves('navire', naissance, cat);
    expect(neuves).toEqual({ [CADENCEE.id]: { score: 3, depuis: naissance } });
    const echeances = (now: number) => echeancesDeLaJauge(neuves[CADENCEE.id], CADENCEE, now, cat).length;
    expect([naissance, 41 * SEMAINE, 43 * SEMAINE].map(echeances)).toEqual([0, 1, 3]);
    const { portees, recalculs } = reglerLesJauges([CADENCEE], { [CADENCEE.id]: { score: 3, depuis: naissance, notes: ['faute'] } }, 43 * SEMAINE, cat);
    expect(recalculs.map((r) => [r.avant, r.dus.map((f) => f.id)])).toEqual([[3, ['faute']], [3, []], [3, []]]);
    expect(portees).toEqual({ [CADENCEE.id]: { score: 3, depuis: 43 * SEMAINE } });
  });
});

describe('le schéma d’une jauge', () => {
  const juger = (jauge: object) => parserSousCatalogue(schema, [jauge], catalogueDuProcessus()).error?.issues.map((i) => [i.path.join('.'), i.message]) ?? [];

  it('admet la jauge du banc, et refuse un groupe sans `uneFois`', () => {
    expect(juger(JAUGE)).toEqual([]);
    const { uneFois: _uneFois, ...libre } = JAUGE;
    expect(juger(libre)[0]).toEqual(['0.facteurs.0.groupe', expect.stringContaining('une seule fois')]);
  });

  it('admet la jauge à recalcul et à paliers, et refuse qu’un facteur y compte une seule fois', () => {
    expect(juger(CADENCEE)).toEqual([]);
    expect(juger({ ...CADENCEE, uneFois: true }).map(([champ]) => champ)).toEqual(['0.uneFois']);
  });

  it('refuse des paliers troués, en les nommant, ou une base hors d’eux', () => {
    const [haut, milieu, bas] = CADENCEE.paliers!;
    expect(juger({ ...CADENCEE, paliers: [haut, { ...milieu, max: 8 }, bas] })).toEqual([['0.paliers', expect.stringContaining(haut.id)]]);
    expect(juger({ ...CADENCEE, base: 99, paliers: [{ ...haut, max: 20 }, milieu, bas] })).toEqual([['0.paliers', expect.stringContaining('hors des paliers')]]);
  });

  it('sur un personnage, refuse un palier qui joue par rôle', () => {
    const passive = [{ op: 'charMod', characteristic: 'force', mod: 1 }];
    const sur = (paliers: object) => juger({ ...CADENCEE, porteur: 'personnage', paliers: CADENCEE.paliers!.map(({ passive: _passive, ...p }) => ({ ...p, ...paliers })) }).map(([champ]) => champ);
    expect(sur({ passive })).toEqual([]);
    expect(sur({ parRole: [{ role: { id: 'capitaine' }, passive }] })).toEqual([0, 1, 2].map((i) => `0.paliers.${i}.parRole`));
  });

  it('refuse à un navire ce que seul un personnage tient', () => {
    const effects = [{ trigger: 'onRoundEnd', on: 'soi', flow: { kind: 'sequence', etapes: [] } }];
    const porte = { gatedByRule: { id: 'interlude-devoir-elfique' }, onlyGroups: ['nain'], revueA: 'aventure', effects };
    expect(juger({ ...CADENCEE, ...porte }).map(([champ]) => champ)).toEqual(['0.gatedByRule', '0.onlyGroups', '0.revueA', '0.effects']);
    expect(juger({ ...CADENCEE, porteur: 'personnage', ...porte })).toEqual([]);
  });

  it('refuse une revue sans recalcul périodique', () => {
    const { cadence: _cadence, ...libre } = CADENCEE;
    expect(juger({ ...libre, porteur: 'personnage', facteurs: [facteur('faveur', 0, 1)], revueA: 'aventure' }).map(([champ]) => champ)).toEqual(['0.revueA']);
  });

  it('refuse des tranches d’âge trouées, doublées d’un passif de tout âge, ou sur un navire', () => {
    const passive = [{ op: 'charMod', characteristic: 'force', mod: 1 }];
    const sur = (reste: object, porteur = 'personnage') => juger({ ...CADENCEE, porteur, paliers: CADENCEE.paliers!.map(({ passive: _passive, ...p }) => (p.id === 'haut' ? { ...p, ...reste } : p)) }).map(([champ]) => champ);
    const tranches = (depuis: number) => [{ min: null, max: 50, passive }, { min: depuis, max: null, passive }];
    expect(sur({ parAge: tranches(51) })).toEqual([]);
    for (const refusee of [sur({ parAge: tranches(52) }), sur({ parAge: tranches(51), passive }), sur({ parAge: tranches(51) }, 'navire')]) expect(refusee).toEqual(['0.paliers.0.parAge']);
  });

  it('un catalogue sans jauge portée rend la base', () => {
    const cat = catalogueDeTest({ 'jauges.json': [JAUGE as never] });
    expect(etatDeLaJauge(undefined, cat['jauges.json']![0]).score).toBe(3);
  });
});
