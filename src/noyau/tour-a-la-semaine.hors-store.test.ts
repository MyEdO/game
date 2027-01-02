/**
 * LE TRAVAIL AU TOUR DE CAMPAGNE (MyEdO/game#7147, MyEdO/game#7129), sous les cœurs 4e et 5e : le groupe prend ses
 * Revenus par l'ordre `travailler`, comme l'IA, par le même gain (`gainDesRevenus`), chaque semaine travaillée
 * (`payerLeTravail`), sans entre-deux : sa bourse garde tout, semaine après semaine, et le travail cesse au départ, à tout
 * autre ordre, à la rencontre, au combat, au déplacement et à la ruine (`quitterLeTravail`). Le travail survit à la
 * sauvegarde (`travailSchema`). LDB 08 l.107-118 ; CRB 021 l.236, l.736 ; CRB 048 l.143-153
 *
 * Banc DÉCLARÉ : carrière de fixture posée au seam du registre (`poserLaCarriereDeTest`) ; compagnies créées et peuplées
 * par les gestes du noyau ; carte, lieux et routes construits par le test.
 */
import { describe, expect, it } from 'vitest';
import { ditParLeGeste, ouvrirLeBanc, type Banc } from './banc.testkit';
import { engage } from './creation/engagement.testkit';
import { poserLaCarriereDeTest } from '../data/carriereDeTest.testkit';
import { avecLaPosition, compagnieParId, placeDuHeros } from './compagnies';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { ecrireActeur } from './monde/combatants';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { fromBrass, toBrass } from '../engine/money';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { dayIndex, joursParSemaine, MINUTES_PER_DAY } from '../engine/clock';
import { semaineCourante } from '../engine/gages';
import { payerLeTravail, retenueAuTravail } from './travailDesCompagnies';
import { testDeGain } from './verdictsDInterlude/voiesDuTest';
import { lireSave, snapshotSave } from './persistance/save';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { draineLeTourDuBanc } from './equipes.testkit';
import { pratiquer, tirerSansEffet, idDeLActivite } from './interlude.testkit';
import { garanti } from '../lib/garanti';
import { lesDesA } from './battleRng.testkit';
import type { Combatant } from '../engine/types';
import type { IdDeCompagnie } from './designations';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { WorldMap } from './worldMap';
import { premierTour } from './tourDeCampagne/reglage';
import { type OrdreDeCampagne } from './tourDeCampagne/etat';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { catalogueDeTest, idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { GUILDE, LIGUE, LIVRE_DES_FACTIONS } from '../engine/factionsDeTest.testkit';
import { applyEffects } from './effets/effets';
import { registerScene } from './monde/registreDesScenes';
import { startOf } from './monde/scene';
import { tomberLesRuines } from './ruines';
import { testScene } from '../scenes/scene.testkit';
import { etatInitialDuJeu } from './etatInitial';

/** Les semaines de travail d'affilée du premier test : plus que le plafond d'Activités d'un interlude (CRB 048 l.5). */
const SEMAINES = 5;
/** La carrière de fixture de la suite, à quatre niveaux, Bronze 1 à 4. */
const CARRIERE = poserLaCarriereDeTest('poste', [1, 2, 3, 4].map((standing) => ({ tier: 'bronze' as const, standing }))).carriere;
/** Les cœurs, chacun au Niveau de la carrière qui oblige aux devoirs du rang à l'interlude : 4e, les deux meilleurs
 *  Niveaux (LDB 23 l.33) ; 5e, le dernier (CRB 048 l.19). */
const COEURS = [
  { coeur: '4e', niveau: 4, progression: undefined },
  { coeur: '5e', niveau: 4, progression: '5e' },
] as const;
type Coeur = (typeof COEURS)[number];

/** Le lieu de la suite. */
const POSTE = lieuDeTest('poste');

/** Le membre `id` du banc. */
const membre = (banc: Banc, id: string): Combatant => garanti(placeDuHeros(banc.getState(), id), id, 'membre de la compagnie').heros;
const bourse = (banc: Banc, id: string): number => toBrass(bourseOf(membre(banc, id)));

// ---------------------------------------------------------------------------
// Le groupe et l'IA au travail au tour de campagne (MyEdO/game#7147) : un seul chemin, l'ordre `travailler`.
// ---------------------------------------------------------------------------

/** Le héros engagé du groupe et le membre de la compagnie de l'IA, de même carrière, au même Niveau. */
const HEROS = 'heros';
const PNJ = 'pnj';
/** Le hameau de la carte du tour, sans Taille : pas une agglomération (Lustria 83 l.100). */
const HAMEAU = lieuDeTest('hameau-du-poste');
/** Le coche de la fixture, routier, au prix d'un sou de cuivre le km par passager (`devisDeTrajet`). */
const COCHE = idDeFixtureSousCatalogue('vehicle', 'coche-du-poste', undefined, catalogueDeTest({}));
const COCHE_DE_FIXTURE = { id: COCHE, type: 'vehicles' as const, label: 'Coche du poste', source: { book: 'livre-de-base', page: 306 }, travel: { movement: 6, classes: [{ id: 'place-du-coche', label: 'Place', brassPerKm: 1 }] }, voies: [{ voie: { id: 'terrestre' as const } }] };
/** La route douce (1 km) et la route chère (200 km) du poste au hameau, au coche seul. */
const DOUCE = 'route-douce';
const CHERE = 'route-chere';
/** La carte du tour : le poste, agglomération (Taille écrite), et le hameau. */
const CARTE: WorldMap = {
  id: 'carte-du-poste', label: 'Carte',
  places: [
    { id: POSTE, label: 'Poste', pos: { x: 0, y: 0 }, scene: { id: 'scene-du-poste' }, taille: 2 },
    { id: HAMEAU, label: 'Hameau', pos: { x: 10, y: 0 }, scene: { id: 'scene-du-hameau' } },
  ],
  routes: [
    { id: DOUCE, a: { id: POSTE }, b: { id: HAMEAU }, km: 1, modes: [COCHE] },
    { id: CHERE, a: { id: POSTE }, b: { id: HAMEAU }, km: 200, modes: [COCHE] },
  ],
};
/** Le jour de la semaine où s'ouvre le premier tour : décalé du premier jour (P3 de MyEdO/game#7147). */
const DECALAGE = 3;
const TRAVAILLER: OrdreDeCampagne = { verbe: 'travailler' };
const TENIR: OrdreDeCampagne = { verbe: 'tenir' };

/** Le Talent de fixture qui ajoute une Couronne à tout Revenus. CRB 021 l.736 */
const RENTE = { id: 'rente-du-poste', type: 'talents' as const, label: 'Rente du poste', source: { book: 'livre-de-base', page: 1 }, max: 1, combat: { revenus: { reussite: { couronnes: 1 }, echec: { couronnes: 1 } } } };

/** Le banc du tour d'une semaine du cœur `c` : `HEROS` engagé au groupe, `PNJ` dans la compagnie pilotée `Poste`, posés à
 *  `lieu`, chacun `brass` sous de cuivre en bourse, à la carrière et au Niveau du cœur ; la guilde et la ligue, hostiles,
 *  posées à `factions` s'il est donné ; le premier tour ouvert au jour `DECALAGE` de la semaine. */
function auTour(c: Coeur, o: { lieu?: typeof POSTE; brass?: number; factions?: true } = {}): { banc: Banc; ia: IdDeCompagnie; groupe: IdDeCompagnie } {
  const catalogue = catalogueAvec({ 'vehicles.json': [COCHE_DE_FIXTURE], 'talents.json': [RENTE], ...LIVRE_DES_FACTIONS }, { coeur: c.coeur, regles: {} });
  const lieu = o.lieu ?? POSTE;
  const banc = ouvrirLeBanc({
    catalogue, graine: 7147,
    etat: {
      ...avecLaPosition(etatInitialDuJeu(), { lieu }), worldMap: CARTE, lieuOuvert: true,
      profilsDeCompagnie: { poste: { effectif: 1, recrues: [], periode: 60, recompense: { bareme: 'seance/bonne' } } },
      reglageDuTour: { duree: { semaines: 1 }, rencontre: 'rencontre', rencontres: 'jouees' },
    },
  });
  const g = banc.getState;
  g().recruterLeHeros(engage(HEROS, HEROS, catalogue));
  g().creerLaCompagnie('Poste', 'poste');
  const ia = g().compagnies[g().compagnies.length - 1].id;
  g().recruterLeHeros(engage(PNJ, PNJ, catalogue), ia);
  const groupe = g().compagnieDuGroupe;
  applyEffects(g, banc.setState, [{ type: 'ops', on: 'groupe', ops: [
    { op: 'deplacerCompagnie', compagnie: { id: ia }, vers: { lieu: { id: lieu } } },
    ...(o.factions ? [{ op: 'changerDeFaction', compagnie: { id: ia }, faction: { id: GUILDE } }, { op: 'changerDeFaction', compagnie: { id: groupe }, faction: { id: LIGUE } }] : []),
  ] as GameOp[] }]);
  banc.setState((s) => ecrireActeur(s, [HEROS, PNJ], (h) => withBourseMoney({ ...h, career: CARRIERE, careerLevel: c.niveau, progression: c.progression }, fromBrass(o.brass ?? 0), idsDeTest)));
  banc.setState((s) => {
    const J = joursParSemaine(s.catalogue);
    const t = s.gameTime + ((DECALAGE - (dayIndex(s.gameTime) % J) + J) % J) * MINUTES_PER_DAY;
    return { gameTime: t, tourDeCampagne: premierTour(t, 1) };
  });
  return { banc, ia, groupe };
}

/** Suit, sur le banc, chaque somme qui entre dans la bourse de `HEROS` et de `PNJ` : rend, par membre, ses gains dans
 *  l'ordre. */
function suivreLesGains(banc: Banc): Map<string, number[]> {
  const vus = new Map<string, number[]>();
  const lue = (e: Parameters<typeof placeDuHeros>[0], id: string) => { const place = placeDuHeros(e, id); return place ? toBrass(bourseOf(place.heros)) : 0; };
  banc.subscribe((e, prev) => {
    for (const id of [HEROS, PNJ]) if (lue(e, id) > lue(prev, id)) vus.set(id, [...(vus.get(id) ?? []), lue(e, id) - lue(prev, id)]);
  });
  return vus;
}

/** La somme des gains `gains`. */
const total = (gains: readonly number[] | undefined): number => (gains ?? []).reduce((n, x) => n + x, 0);

/** Un tour aux dés `d10` et `d100` : chaque ordre de `ordres` donné (`ordonner`), le tour résolu (`resoudreLeTour`), puis
 *  ses fenêtres drainées. */
function unTour(banc: Banc, ordres: Record<string, OrdreDeCampagne>, d10 = 5, d100 = 1): void {
  lesDesA(d10, d100, () => {
    for (const [c, ordre] of Object.entries(ordres)) banc.actions.ordonner(c, ordre);
    banc.actions.resoudreLeTour();
    draineLeTourDuBanc(banc);
  });
}

/** Le travail de la compagnie `id` du banc. */
const travailDe = (banc: Banc, id: IdDeCompagnie) => compagnieParId(banc.getState(), id)?.travail;

describe.each(COEURS)('le groupe prend ses Revenus au tour par l’ordre `travailler`, comme l’IA, sans entre-deux, cœur $coeur (MyEdO/game#7147, MyEdO/game#7129)', (c) => {
  it('LDB 08 l.107-118 ; CRB 021 l.236, l.736 : le héros engagé et le membre de l’IA, mêmes carrière, Niveau et dés, gagnent autant chaque semaine travaillée, cinq semaines d’affilée, et leur bourse garde tout', () => {
    const { banc, ia, groupe } = auTour(c, { brass: 500 });
    const vus = suivreLesGains(banc);
    for (let k = 0; k < SEMAINES; k++) unTour(banc, { [groupe]: TRAVAILLER, [ia]: TRAVAILLER });
    const [heros, pnj] = [vus.get(HEROS) ?? [], vus.get(PNJ) ?? []];
    expect(heros, 'un gain par semaine travaillée').toHaveLength(SEMAINES);
    expect(heros.every((n) => n > 0), 'témoin : des gains').toBe(true);
    expect(heros, 'même gain, semaine par semaine').toEqual(pnj);
    expect([bourse(banc, HEROS), bourse(banc, PNJ), membre(banc, HEROS).careerLevel, membre(banc, PNJ).careerLevel, banc.getState().pendingCascade])
      .toEqual([500 + total(heros), 500 + total(pnj), c.niveau, c.niveau, null]);
  });

  it('CRB 048 l.143-153 : le Test du héros engagé tient la main (surface M) à sa semaine payée', () => {
    const { banc, ia, groupe } = auTour(c, { brass: 500 });
    const vus = suivreLesGains(banc);
    lesDesA(5, 1, () => {
      banc.actions.ordonner(groupe, TRAVAILLER);
      banc.actions.ordonner(ia, TRAVAILLER);
      banc.actions.resoudreLeTour();
      banc.reprendreTout();
      // L'entretien quotidien du cœur 5e (CRB 038 l.13) révèle sa journée avant la semaine payée.
      const enTete = () => banc.getState().pendingCascade?.participants[banc.getState().pendingCascade!.cursor];
      for (let i = 0; i < 20 && enTete() && enTete()!.kind !== 'revenusDuTravail'; i++) avanceEtapeCascade(banc.getState);
      const p = banc.getState().pendingCascade;
      expect([p?.participants[p.cursor]?.kind, p?.participants[p.cursor]?.actorId], 'le Test du héros en fenêtre').toEqual(['revenusDuTravail', HEROS]);
      draineLeTourDuBanc(banc);
    });
    expect(vus.get(HEROS), 'témoin : un Revenus').toHaveLength(1);
    expect(bourse(banc, HEROS)).toBe(500 + total(vus.get(HEROS)));
  });

  it('CRB 021 l.736 : une rente s’ajoute à la semaine de travail de son seul porteur, chez l’IA comme au groupe', () => {
    for (const porteur of [HEROS, PNJ]) {
      const { banc, ia, groupe } = auTour(c);
      banc.setState((s) => ecrireActeur(s, [porteur], (h) => ({ ...h, talents: [...h.talents, { talentId: RENTE.id, times: 1 }] })));
      const vus = suivreLesGains(banc);
      unTour(banc, { [groupe]: TRAVAILLER, [ia]: TRAVAILLER });
      expect(total(vus.get(porteur)) - total(vus.get(porteur === HEROS ? PNJ : HEROS)), porteur).toBe(toBrass({ gold: 1, silver: 0, brass: 0 }));
    }
  });

  it('un ordre de travail en cours de tour survit à la sauvegarde', () => {
    const { banc, ia, groupe } = auTour(c);
    banc.actions.ordonner(groupe, TRAVAILLER);
    banc.actions.ordonner(ia, TENIR);
    const lue = lireSave(JSON.stringify(snapshotSave(banc.getState(), '2026-12-22T00:00:00Z')), null, banc.getState().catalogue);
    expect(typeof lue === 'string' ? lue : lue.data.tourDeCampagne?.ordres).toEqual({ [groupe]: TRAVAILLER, [ia]: TENIR });
  });

  it('au départ, la marche se juge sur la bourse entière : la route que la bourse ne paie pas est refusée, celle qu’elle paie part, sa bourse moins le passage', () => {
    const { banc, ia, groupe } = auTour(c);
    const vus = suivreLesGains(banc);
    unTour(banc, { [groupe]: TRAVAILLER, [ia]: TRAVAILLER });
    const [gain] = vus.get(HEROS) ?? [];
    expect([gain > 0, bourse(banc, HEROS) < 200], 'témoin : un gain, la bourse sous le prix de la route chère').toEqual([true, true]);
    const chere: OrdreDeCampagne = { verbe: 'deplacer', route: CHERE, vers: { lieu: HAMEAU }, mode: COCHE };
    expect(ditParLeGeste(banc, () => banc.actions.ordonner(groupe, chere)).refus).toEqual({ motif: 'bourseInsuffisante', cout: fromBrass(200) });
    unTour(banc, { [groupe]: { verbe: 'deplacer', route: DOUCE, vers: { lieu: HAMEAU }, mode: COCHE }, [ia]: TRAVAILLER });
    expect([bourse(banc, HEROS), travailDe(banc, groupe)]).toEqual([gain - 1, undefined]);
  });

  it('à tout autre ordre, le travail cesse, la bourse gardée', () => {
    const { banc, ia, groupe } = auTour(c, { brass: 500 });
    const vus = suivreLesGains(banc);
    unTour(banc, { [groupe]: TRAVAILLER, [ia]: TRAVAILLER });
    unTour(banc, { [groupe]: TENIR, [ia]: TRAVAILLER });
    expect(vus.get(HEROS), 'témoin : un Revenus').toHaveLength(1);
    expect([bourse(banc, HEROS), travailDe(banc, groupe)]).toEqual([500 + vus.get(HEROS)![0], undefined]);
  });

  it('une rencontre révélée retire le travail de ses deux camps, la semaine entamée sans paie, les bourses gardées', () => {
    const { banc, ia, groupe } = auTour(c, { brass: 500, factions: true });
    const vus = suivreLesGains(banc);
    unTour(banc, { [groupe]: TRAVAILLER, [ia]: TRAVAILLER });
    expect(banc.getState().tourDeCampagne?.rencontres, 'témoin : la rencontre du poste révélée').toHaveLength(1);
    expect([vus.get(HEROS)?.length, vus.get(PNJ)?.length], 'la semaine payée avant la rencontre, rien de la semaine entamée').toEqual([1, 1]);
    expect([bourse(banc, HEROS), bourse(banc, PNJ), travailDe(banc, groupe), travailDe(banc, ia)]).toEqual([500 + vus.get(HEROS)![0], 500 + vus.get(PNJ)![0], undefined, undefined]);
  });

  it('le combat de scène du groupe au travail (`lancerLeCombat`) retire son travail, la bourse gardée', () => {
    const { banc, ia, groupe } = auTour(c, { brass: 500 });
    const vus = suivreLesGains(banc);
    unTour(banc, { [groupe]: TRAVAILLER, [ia]: TRAVAILLER });
    expect(vus.get(HEROS), 'témoin : une semaine payée').toHaveLength(1);
    const scene = registerScene(testScene(), banc.getState().catalogue);
    banc.setState({ scene, partyPos: garanti(startOf(scene), 'enc-mutants', 'départ de la scène de fixture') });
    banc.getState().lancerLeCombat('enc-mutants', undefined, { noSurprise: true });
    expect(banc.getState().battle, 'témoin : le combat ouvert').not.toBeNull();
    expect([bourse(banc, HEROS), travailDe(banc, groupe), travailDe(banc, ia)?.depuis]).toEqual([500 + vus.get(HEROS)![0], undefined, { [PNJ]: expect.any(Number) }]);
  });

  it('déplacée par l’op `deplacerCompagnie`, la compagnie au travail quitte le travail, la bourse gardée ; un déplacement refusé n’y touche pas', () => {
    const { banc, ia, groupe } = auTour(c, { brass: 500 });
    const vus = suivreLesGains(banc);
    unTour(banc, { [groupe]: TRAVAILLER, [ia]: TRAVAILLER });
    const deplacer = (lieu: string) => applyEffects(banc.getState, banc.setState, [{ type: 'ops', on: 'groupe', ops: [{ op: 'deplacerCompagnie', compagnie: { id: ia }, vers: { lieu: { id: lieu } } }] as GameOp[] }]);
    const avant = { bourse: bourse(banc, PNJ), travail: travailDe(banc, ia) };
    expect([avant.travail?.depuis, vus.get(PNJ)], 'témoin : au travail, une semaine payée').toEqual([{ [PNJ]: expect.any(Number) }, [expect.any(Number)]]);
    deplacer(lieuDeTest('lieu-hors-carte'));
    expect([bourse(banc, PNJ), travailDe(banc, ia), compagnieParId(banc.getState(), ia)?.position], 'refusé : rien ne bouge').toEqual([avant.bourse, avant.travail, { lieu: POSTE }]);
    deplacer(HAMEAU);
    expect([bourse(banc, PNJ), travailDe(banc, ia), compagnieParId(banc.getState(), ia)?.position]).toEqual([avant.bourse, undefined, { lieu: HAMEAU }]);
  });

  it('Lustria 87 l.15 : la ruine qui tombe (`tomberLesRuines`) chasse la compagnie pilotée au travail, son travail retiré, la bourse gardée', () => {
    const { banc, ia, groupe } = auTour(c, { brass: 500 });
    const vus = suivreLesGains(banc);
    unTour(banc, { [groupe]: TRAVAILLER, [ia]: TRAVAILLER });
    expect([travailDe(banc, ia)?.depuis, vus.get(PNJ)], 'témoin : au travail, une semaine payée').toEqual([{ [PNJ]: expect.any(Number) }, [expect.any(Number)]]);
    applyEffects(banc.getState, banc.setState, [{ type: 'ops', on: 'groupe', ops: [{ op: 'peserSurLeLieu', etatDuLieu: 'ruinesAnnoncees' }] as GameOp[] }]);
    expect(banc.getState().ruinesAnnoncees, 'témoin : la ruine du poste annoncée').toEqual({ [POSTE]: true });
    tomberLesRuines(banc.getState, banc.setState);
    expect([bourse(banc, PNJ), travailDe(banc, ia), compagnieParId(banc.getState(), ia)?.position]).toEqual([500 + vus.get(PNJ)![0], undefined, null]);
  });

  it.each([
    ['le constat encore à poser', false],
    ['le constat déjà posé', true],
  ])('le groupe anéanti hors combat, %s, arrête la paie de la compagnie pilotée : deux semaines dues, aucune erreur, la défaite reste posée', (_, partyWiped) => {
    const { banc, ia, groupe } = auTour(c, { brass: 500 });
    unTour(banc, { [groupe]: TRAVAILLER, [ia]: TRAVAILLER });
    const vus = suivreLesGains(banc);
    banc.setState((s) => ({
      ...ecrireActeur(s, [HEROS], (h) => ({ ...h, dead: true })), partyWiped,
      gameTime: s.gameTime + 2 * joursParSemaine(s.catalogue) * MINUTES_PER_DAY,
    }));
    lesDesA(5, 1, () => payerLeTravail(banc.getState, banc.setState));
    expect([banc.getState().partyWiped, banc.getState().pendingCascade, vus.get(PNJ)?.length ?? 0]).toEqual([true, null, partyWiped ? 0 : 1]);
  });

  it('P3 : sur un tour décalé du premier jour de la semaine, la compagnie payée de sa semaine n’est plus retenue et part', () => {
    const { banc, ia, groupe } = auTour(c, { brass: 500 });
    expect(dayIndex(banc.getState().gameTime) % joursParSemaine(banc.getState().catalogue), 'témoin : le tour décalé').toBe(DECALAGE);
    unTour(banc, { [groupe]: TRAVAILLER, [ia]: TRAVAILLER });
    expect(travailDe(banc, ia)?.semaine, 'témoin : payée').toBe(semaineCourante(banc.getState()));
    expect([retenueAuTravail(banc.getState(), groupe), retenueAuTravail(banc.getState(), ia)]).toEqual([false, false]);
    expect(ditParLeGeste(banc, () => banc.actions.ordonner(groupe, TENIR)).refus).toBeNull();
  });

  it('Lustria 83 l.100 : `travailler` est refusé hors d’une agglomération', () => {
    const { banc, groupe } = auTour(c, { lieu: HAMEAU });
    const label = garanti(compagnieParId(banc.getState(), groupe), groupe, 'compagnie du groupe').label;
    expect(ditParLeGeste(banc, () => banc.actions.ordonner(groupe, TRAVAILLER)).refus).toEqual({ motif: 'horsAgglomeration', compagnie: label });
    expect(banc.getState().tourDeCampagne?.ordres[groupe]).toBeUndefined();
  });

  it('CRB 048 l.143-153 : les Revenus de l’interlude et ceux du travail, mêmes héros et dés, valent le même gain (`gainDesRevenus`)', () => {
    const { banc, ia, groupe } = auTour(c);
    const vus = suivreLesGains(banc);
    unTour(banc, { [groupe]: TRAVAILLER, [ia]: TRAVAILLER });
    const interlude = ouvrirLeBanc({ catalogue: banc.getState().catalogue, graine: 7147, etat: { party: [structuredClone(membre(banc, HEROS))], screen: 'interlude' } });
    interlude.actions.ouvrirLInterlude(1);
    tirerSansEffet(interlude.getState);
    lesDesA(5, 1, () => {
      pratiquer(interlude.getState, HEROS, garanti(testDeGain(banc.getState(), membre(banc, HEROS)), HEROS, 'Revenus du héros').revenus.id);
      interlude.actions.jetLancer('cascade', idDeLActivite(interlude.getState()));
      interlude.actions.jetValider('cascade');
      draineCascade(interlude.getState);
    });
    expect(vus.get(HEROS)?.[0], 'témoin : un gain').toBeGreaterThan(0);
    expect(interlude.getState().interlude?.perHero[HEROS].revenueBrass).toBe(vus.get(HEROS)?.[0]);
  });

  it('la sauvegarde au travail relit son travail ; une semaine négative est refusée', () => {
    const { banc, ia, groupe } = auTour(c, { brass: 200 });
    unTour(banc, { [groupe]: TRAVAILLER, [ia]: TRAVAILLER });
    const travail = travailDe(banc, ia);
    expect(travail, 'témoin : au travail').toBeDefined();
    const save = snapshotSave(banc.getState(), '2026-12-15T00:00:00.000Z');
    const lue = lireSave(JSON.stringify(save), null);
    if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
    expect(lue.data.compagnies?.find((x) => x.id === ia)?.travail, 'le travail relu').toEqual(travail);
    const negative = save.data.compagnies!.map((x) => (x.id === ia ? { ...x, travail: { ...x.travail!, semaine: -1 } } : x));
    expect(lireSave(JSON.stringify({ ...save, data: { ...save.data, compagnies: negative } }), null), 'une semaine négative refusée').toBe('sceneInvalide');
    const avecVentes = (ventes: unknown) => lireSave(JSON.stringify({ ...save, data: { ...save.data, compagnies: save.data.compagnies!.map((x) => (x.id === ia ? { ...x, ventes } : x)) } }), null);
    expect(['nombres', { semaine: 1, nombres: { eclats: 0 } }, { semaine: -1, nombres: {} }].map(avecVentes), 'des ventes hors de leur forme').toEqual(Array(3).fill('sceneInvalide'));
    expect(avecVentes({ semaine: 1, nombres: { eclats: 2 } }), 'des ventes en forme').toBeTypeOf('object');
  });
});
