/**
 * Les Événements de karak et l'hospitalité naine : la table qui remplace celles d'intermède où une faction qui réserve son
 * accueil tient le lieu (`tenant`, `accueil`), sans effet ni Activité pour le héros qu'elle n'accueille pas ; les ops
 * neuves de ses rangées (Revenus obligés d'une Classe, Revenus de remplacement, prix des matériaux, objet remis en état ou
 * amélioré, impôt de chacun, coup de la prochaine aventure). LSS 40 l.7-11 ; LSS 41 l.7-133
 *
 * Les rangées se lisent dans la donnée par la FORME de leurs ops ou de leur conséquence, jamais par leur id.
 */
import { effetDeLActivite, gagneDesRevenus, prendLesRevenus } from '../engine/effetsDActivite';
import { describe, expect, it } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { avecLaPosition } from './compagnies';
import { draineEtapes, type ChoisitCle } from './cascade.testkit';
import { pratiquer, ouvrageDObjet, idDeLActivite } from './interlude.testkit';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { createHero } from '../engine/character';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { withBourseMoney, bourseOf } from '../engine/bourse';
import { toBrass } from '../engine/money';
import { actorStatus } from '../engine/social';
import { degatsSubis } from '../engine/repair';
import { activityById } from '../engine/activities';
import { ouvrageDeRuneDe } from '../engine/ouvrages';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { cleDuNoeud } from '../data/schemas/grammaire/lieu';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { resetInterruptedFavorProgress } from './favorFlow';
import { accueilliAuLieu, evenementDuJet, tableDIntermede } from './verdictsDInterlude/tirage';
import { blocageDeRevenus, refusDActivite, refusDeRevenus } from './verdictsDInterlude/revenus';
import { refusDeLaComposition, type CompositionDActivite } from './verdictsDInterlude/composition';
import { refusDeLActivite } from './verdictsDInterlude/apprentissage';
import { coutDesMateriaux } from './opsDIntermede';
import { refusGestePossession } from './possessionsFlow';
import type { Combatant } from '../engine/types';
import { poserLInventaire } from '../engine/items/pose';

type Rangee = ReturnType<typeof evenementDuJet>;
type OpDeRangee = Rangee['ops'][number];

const FACTION = collectionDuCatalogue('factions', catalogueDuProcessus()).find((f) => f.accueil)!;
const KARAK = collectionDuCatalogue('effectTables', catalogueDuProcessus()).find((t) => t.kind === 'tiree' && t.remplace?.when.kind === 'tenant')!.id;
const RANGEES = tableDIntermede(KARAK).entries as Rangee[];
const rangee = (forme: (r: Rangee) => boolean): Rangee => {
  const r = RANGEES.find(forme);
  if (!r) throw new Error('aucune rangée de cette forme');
  return r;
};
const aLOp = <K extends OpDeRangee['op']>(op: K, forme: (o: Extract<OpDeRangee, { op: K }>) => boolean = () => true) =>
  rangee((r) => r.ops.some((o) => o.op === op && forme(o as Extract<OpDeRangee, { op: K }>)));
const jetDe = (r: Rangee): number => (r as unknown as { min: number }).min;
/** L'Activité que la rangée `r` ouvre (Condition `interlude` de son `when`). */
const activiteDe = (r: Rangee) => collectionDuCatalogue('activities', catalogueDuProcessus()).find((a) => JSON.stringify(a.when ?? null).includes(`"rangee":"${r.id}"`))!;

const heros = (id: string, speciesId = 'nains', careerId = 'soldat'): Combatant =>
  withBourseMoney(createHero({ idNeuf: idsDeTest, speciesId, careerId, label: id, seed: 5, id }), { gold: 20, silver: 0, brass: 0 }, idsDeTest);

const ICI = lieuDeTest('karak');
/** L'interlude de trois semaines ouvert au karak pour `party`, chaque héros tirant `r`, ou la rangée que `r` lui donne. */
function auKarak(r: Rangee | ((heros: string | undefined) => Rangee), party: Combatant[], choisir?: ChoisitCle, de = 50, prepare: (banc: Banc) => void = () => undefined, catalogue = catalogueDuBanc()): Banc {
  const banc = ouvrirLeBanc({ catalogue, graine: 11, desFixes: true, etat: { party, screen: 'interlude', bank: [] } });
  banc.setState((s) => ({
    worldMap: { id: 'w', label: 'W', routes: [], places: [{ id: ICI, label: 'Karak', pos: { x: 0, y: 0 }, scene: { id: ICI }, services: [], tenant: { faction: { id: FACTION.id } } }] },
    ...avecLaPosition(s, { lieu: ICI }),
  }));
  prepare(banc);
  banc.actions.ouvrirLInterlude(3);
  draineEtapes(banc.getState, 60, (e) => (e.table && !e.table.result ? (e.table.tableId === KARAK ? jetDe(typeof r === 'function' ? r(e.actorId) : r) : 1) : e.kind === 'testDeBete' || (e.de && !e.de.result) ? de : undefined), choisir);
  return banc;
}
const h = (banc: Banc, id: string) => banc.getState().party.find((x) => x.id === id)!;
const reste = (banc: Banc, id: string) => banc.getState().interlude!.perHero[id].left;

/** Le Test de l'Activité ouverte, au dé `de`, confirmé, et ce qui le suit. */
function jeter(banc: Banc, de: number): void {
  banc.actions.jetLancer('cascade', idDeLActivite(banc.getState()));
  banc.actions.jetImposerLeResultat('cascade', de, idDeLActivite(banc.getState()));
  banc.actions.jetValider('cascade');
  draineEtapes(banc.getState, 20);
}

describe('la table et l’accueil du karak (LSS 40 l.7-11 ; LSS 41 l.7)', () => {
  it('chaque héros y tire la table de karak ; le Nain garde ses Activités, l’humain n’en a aucune et n’est pas affecté', () => {
    const r = aLOp('attrMod');
    const banc = auKarak(r, [heros('Nain'), heros('Humain', 'humains-reiklander')]);
    expect(banc.getState().interlude!.perHero.Nain.evenement).toEqual({ tableId: KARAK, roll: jetDe(r) });
    expect(banc.getState().interlude!.perHero.Humain.evenement).toEqual({ tableId: KARAK, roll: jetDe(r) });
    expect([accueilliAuLieu(h(banc, 'Nain'), banc.getState()), accueilliAuLieu(h(banc, 'Humain'), banc.getState())]).toEqual([true, false]);
    expect([reste(banc, 'Nain'), reste(banc, 'Humain')]).toEqual([3, 0]);
    const reporte = (id: string) => JSON.stringify(h(banc, id)).includes('"fortune"') && (h(banc, id).activeEffects ?? []).length;
    expect(reporte('Humain')).toBeFalsy();
  });

  it('l’humain que garde la geôle du karak relève d’elle seule : l’accueil ne lui retire ni Activité ni Événement (DSLF 093 l.5)', () => {
    const detenu = heros('Detenu', 'humains-reiklander');
    const banc = auKarak(aLOp('attrMod'), [heros('Nain')], undefined, 50, ({ setState }) => setState((s) => ({
      detenus: [{ heros: detenu, compagnie: s.compagnieDuGroupe!, lieu: { lieu: ICI }, geole: 'prison', gravite: 'mineur', depuis: 0 }],
    })));
    const s = banc.getState();
    const { evenement, left, activitesPermises } = s.interlude!.perHero.Detenu;
    expect(accueilliAuLieu(detenu, s)).toBe(true);
    expect([evenement?.tableId, left, activitesPermises]).toEqual([KARAK, 3, undefined]);
  });

  it('sous la règle des exceptions, l’humain garde son budget pour les Activités qu’elle ouvre, et elles seules', () => {
    const exceptions = FACTION.accueil!.exceptions!;
    const banc = auKarak(aLOp('attrMod'), [heros('Humain', 'humains-reiklander')], undefined, 50, undefined, catalogueDuBanc({ [exceptions.rule.id]: true }));
    const s = banc.getState();
    expect(reste(banc, 'Humain')).toBe(3);
    const refusees = collectionDuCatalogue('activities', catalogueDuProcessus()).filter((a) => a.contexts.includes('interlude') && refusDeLActivite(s, 'Humain', a)?.motif === 'activiteHorsAccueil');
    expect(refusees.some(prendLesRevenus)).toBe(true);
    expect(exceptions.activites.filter((id) => refusees.some((a) => a.id === id))).toEqual([]);
    expect(refusDActivite(s, 'Humain')?.motif).toBe('activiteHorsAccueil');
    expect(refusDActivite(s, 'Humain', exceptions.activites[0])).toBeNull();
    const inconscient = { ...s, party: s.party.map((h) => ({ ...h, conditions: [{ id: 'inconscient', value: 1 }] })) };
    expect(refusDActivite(inconscient, 'Humain', exceptions.activites[0]), 'hors d’état d’agir (LDB 16 l.113)').toEqual({ motif: 'unableToAct' });
  });

  it('sous la règle des exceptions, l’humain construit son invention et garde la progression de sa Faveur (LDB 23 l.147)', () => {
    const { rule: regle } = FACTION.accueil!.exceptions!;
    const banc = auKarak(aLOp('attrMod'), [heros('Humain', 'humains-reiklander')], undefined, 50, ({ setState }) => setState({
      favors: [{ id: 'f', heroId: 'Humain', niveau: 'majeure', sens: 'due', owedTo: 'X', desc: '', progress: 1 }],
    }), catalogueDuBanc({ [regle.id]: true }));
    const s = banc.getState();
    const invention = s.party.map((x) => ({ ...x, ouvrages: [ouvrageDObjet('dague', { aConstruire: true })] }));
    expect(refusDeLaComposition({ ...s, party: invention }, 'Humain', { activite: 'craft', cibles: {} } as CompositionDActivite)?.motif).toBe('inventionNonPlanifiee');
    resetInterruptedFavorProgress(banc.getState, banc.setState);
    expect(banc.getState().favors!.map((f) => f.progress)).toEqual([1]);
  });

  it('le bien qu’un héros tient ailleurs ne sort pas le suivant de la table du karak', () => {
    const sorte = collectionDuCatalogue('lieuxServices', catalogueDuProcessus()).find((x) => x.evenementDInterlude)!;
    const [ailleurs, bien] = [lieuDeTest('ailleurs'), etablissementDeTest('bien')];
    const banc = auKarak(rangee((x) => x.ops.length === 0 && !x.consequence), [heros('A'), heros('B')], undefined, 50, ({ setState }) => setState((s) => ({
      worldMap: { ...s.worldMap!, places: [...s.worldMap!.places, { id: ailleurs, label: 'Ailleurs', pos: { x: 1, y: 0 }, scene: { id: ailleurs }, services: [{ id: bien, kind: { id: sorte.id }, niveau: 1 }] }] },
      tenants: { [cleDuNoeud({ lieu: ailleurs, etablissement: bien })]: { heros: { id: 'A' } } },
    })));
    expect(banc.getState().interlude!.biensTires).toHaveLength(1);
    expect(['A', 'B'].map((id) => banc.getState().interlude!.perHero[id].evenement?.tableId)).toEqual([KARAK, KARAK]);
  });

  it('une rangée couvre chaque face du dé', () => {
    const faces = (tableDIntermede(KARAK).entries as { min: number; max: number }[]).flatMap((e) => Array.from({ length: e.max - e.min + 1 }, (_, i) => e.min + i));
    expect(faces).toEqual(Array.from({ length: 100 }, (_, i) => i + 1));
  });
});

describe('les Revenus de la période (LSS 41 l.9, l.33, l.53, l.97, l.101)', () => {
  it('l’assaut oblige le guerrier aux Revenus, les ferme aux autres et leur ouvre le combat, compté au Statut du livre', () => {
    const r = aLOp('revenusObliges');
    const banc = auKarak(r, [heros('Guerrier'), heros('Forgeron', 'nains', 'artisan')]);
    const combat = activiteDe(r);
    const s = banc.getState();
    expect(blocageDeRevenus(s, 'Guerrier')).toBeNull();
    expect(blocageDeRevenus(s, 'Forgeron')).not.toBeNull();
    expect(refusDeLActivite(s, 'Forgeron', activityById(combat.id)!)).toBeNull();
    expect(refusDeLActivite(s, 'Guerrier', activityById(combat.id)!)).not.toBeNull();
    expect(refusDeRevenus(s, 'Forgeron', activityById(combat.id)!)).toBeNull();
    pratiquer(banc.getState, 'Forgeron', combat.id);
    jeter(banc, 1);
    expect(reste(banc, 'Forgeron')).toBe(2);
    const gagne = banc.getState().interlude!.perHero.Forgeron.revenueBrass;
    expect([gagne > 0, gagne % toBrass({ gold: 0, silver: 1, brass: 0 })]).toEqual([true, 0]);
  });

  it('les cors appellent les seuls guerriers, qui gagnent la moitié de plus et une Faveur Majeure sur une Réussite', () => {
    const r = rangee((x) => x.ops.length === 0 && !!activiteDe(x) && gagneDesRevenus(activiteDe(x)));
    const banc = auKarak(r, [heros('Guerrier'), heros('Forgeron', 'nains', 'artisan')]);
    const ost = activityById(activiteDe(r).id)!;
    expect(refusDeLActivite(banc.getState(), 'Guerrier', ost)).toBeNull();
    expect(refusDeLActivite(banc.getState(), 'Forgeron', ost)).not.toBeNull();
    expect(effetDeLActivite(ost, 'revenus')?.pct).toBe(150);
    for (const [de, sens] of [[1, 'acquise'], [99, 'due']] as const) {
      const joue = auKarak(r, [heros('Guerrier')]);
      pratiquer(joue.getState, 'Guerrier', ost.id);
      jeter(joue, de);
      expect(joue.getState().favors!.map((f) => [f.heroId, f.niveau, f.sens])).toEqual([['Guerrier', 'majeure', sens]]);
    }
  });

  it('un filon halve le prix des matériaux jusqu’à la prochaine aventure', () => {
    const banc = auKarak(aLOp('modificateurDuMarche', (o) => o.prixDesMateriauxPct !== undefined), [heros('Nain')]);
    expect(coutDesMateriaux(banc.getState(), 100)).toBe(50);
    expect(coutDesMateriaux(banc.getState(), 1)).toBe(1);
  });
});

describe('l’objet repris par un ancien (LSS 41 l.113)', () => {
  const r = () => aLOp('reparerUnObjet');
  const arme = (degats: number) => ({ ...itemFromTrappingById('dague', idsDeTest)!, ...(degats ? { damageTaken: degats } : {}) });
  it('intact, il gagne l’Atout de la rangée ; endommagé, il est remis en état', () => {
    for (const degats of [0, 1]) {
      const nain = heros('Nain');
      const dague = arme(degats);
      poserLInventaire(nain, [...(nain.items ?? []), dague]);
      expect(degatsSubis(dague)).toBe(degats);
      const banc = auKarak(r(), [nain], (e) => (e.kind === 'choixDUnObjet' ? dague.uid : undefined));
      const it = h(banc, 'Nain').items!.find((i) => i.uid === dague.uid)!;
      expect(degatsSubis(it)).toBe(0);
      expect(it.qualities.some((q) => q.id === 'solide')).toBe(degats === 0);
    }
  });
});

describe('l’impôt de chacun (LSS 41 l.41)', () => {
  it('tiré par un seul héros, il frappe chaque participant accueilli à la mesure de son Standing ; qui refuse doit une Faveur', () => {
    const r = rangee((x) => !!x.pourTous);
    const party = [heros('A'), heros('B')];
    const du = { bronze: 10, argent: 60, or: 240 };
    const banc = auKarak(r, party, (e) => (e.actorId === 'B' && e.options?.some((o) => o.key === 'non') ? 'non' : e.options?.some((o) => o.key === 'oui') ? 'oui' : undefined));
    const st = actorStatus(party[0]);
    expect(toBrass(bourseOf(party[0])) - toBrass(bourseOf(h(banc, 'A')))).toBe(du[st.tier] * st.standing);
    expect(toBrass(bourseOf(h(banc, 'B')))).toBe(toBrass(bourseOf(party[1])));
  });
});

it('des runes propices tirées par un seul héros offrent à chaque participant d’inverser ses Tests de gravure, sans limite (LSS 41 l.125)', () => {
  const r = rangee((x) => !!x.pourTous && JSON.stringify(x.consequence).includes('"grantReverseToken"'));
  const calme = rangee((x) => !x.ops.length && !x.consequence);
  const banc = auKarak((id) => (id === 'A' ? r : calme), [heros('A'), heros('B')]);
  const jetons = ['A', 'B'].map((id) => (h(banc, id).activeEffects ?? []).flatMap((e) => (e.reverseToken ? [e.reverseToken] : [])));
  expect(jetons.map((x) => x.map((j) => [!!ouvrageDeRuneDe(activityById(j.activite!, catalogueDuProcessus())!), j.illimite]))).toEqual([[[true, true]], [[true, true]]]);
});

describe('la bête malade (LSS 41 l.45)', () => {
  const r = () => aLOp('incidentDeBete');
  const mule = (banc: Banc) => banc.getState().possessions.find((p) => p.uid === 'mule')!;
  const soigneur = () => {
    const nain = heros('Nain');
    return { ...nain, skills: [...nain.skills.filter((s) => s.id !== 'soin-aux-animaux'), { id: 'soin-aux-animaux', characteristic: 'intelligence' as const, advances: 5 }] };
  };
  const soignee = (de: number) => auKarak(r(), [soigneur()], undefined, de, ({ setState }) => setState({
    possessions: [{ uid: 'mule', ownerId: 'Nain', nature: 'bete', ref: { id: 'mule' }, location: { kind: 'avec-son-proprietaire' }, items: [] }],
  }));

  it('soignée, elle reste au karak et revient guérie à l’interlude suivant ; sinon elle meurt', () => {
    const banc = soignee(1);
    expect(mule(banc)).toMatchObject({ location: { kind: 'au-lieu', ref: { lieu: ICI } }, convalescente: r().id });
    expect(refusGestePossession(banc.getState(), 'mule', { kind: 'reprendre' })).toEqual({ motif: 'beteConvalescente' });
    banc.setState({ interlude: null });
    banc.actions.ouvrirLInterlude(1);
    expect(mule(banc)).toMatchObject({ location: { kind: 'avec-son-proprietaire' } });
    expect(mule(banc)).not.toHaveProperty('convalescente');
    expect(mule(soignee(99)).destroyed).toBe(true);
  });
});

describe('la chasse aux gobelins perdue (LSS 41 l.69)', () => {
  const r = () => rangee((x) => JSON.stringify(x.consequence ?? null).includes('"arbalete"'));
  it.each([[20, 19, 0], [0, 0, 1]])('%i CO en bourse : il en reste %i, et %i Faveur due', (avant, apres, faveurs) => {
    const nain = withBourseMoney(heros('Nain'), { gold: avant, silver: 0, brass: 0 }, idsDeTest);
    const banc = auKarak(r(), [nain], undefined, 99);
    expect([toBrass(bourseOf(h(banc, 'Nain'))), (banc.getState().favors ?? []).filter((f) => f.sens === 'due' && f.niveau === 'mineure').length]).toEqual([apres * 240, faveurs]);
  });
});
