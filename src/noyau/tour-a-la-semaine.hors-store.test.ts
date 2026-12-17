/**
 * L'ENTRE-DEUX D'UNE COMPAGNIE À SON POSTE (MyEdO/game#7009, MyEdO/game#7147), sous les cœurs 4e et 5e : une compagnie
 * au travail est payée chaque semaine (`payerLeTravail`), dans le budget d'Activités de chaque membre (`budgetDActivites`) ;
 * la semaine qui finit sa période (`RYTHME_DES_ACTIVITES`, comptée de `travail.debut`), elle clôt l'entre-deux de ses
 * membres par le devis de l'interlude (`entreDeuxALaPaie`, `devisDeCloture`, `appliquerLeDevis`), puis en joue les suites
 * (`jouerLesSuitesDeCloture`, MyEdO/game#7060). La paie de la période vaut Revenus pris : elle échappe à la dépense, jamais
 * plus qu'il n'en reste (CRB 044 l.25), et garde le rang (LDB 23 l.33 ; CRB 048 l.19) ; rien n'est lu de l'interlude du
 * groupe (Lustria 86 l.100). La paie de la période survit à la sauvegarde (`travailSchema`). Au tour de campagne, le groupe
 * prend ses Revenus par l'ordre `travailler`, comme l'IA (MyEdO/game#7147) : même gain (`gainDesRevenus`), période close
 * au départ, à tout autre ordre et à la rencontre (`quitterLeTravail`).
 *
 * Banc DÉCLARÉ : carrière et espèce de fixture posées au seam du registre (`poserLaCarriereDeTest`, `poserLeDataset`) ;
 * compagnies créées et peuplées par les gestes du noyau ; carte, lieux et routes construits par le test ; le membre tardif
 * recruté par le verbe du noyau une fois la compagnie au travail.
 */
import { describe, expect, it } from 'vitest';
import { capterLesEntrees, ditParLeGeste, ouvrirLeBanc, type Banc } from './banc.testkit';
import { engage } from './creation/engagement.testkit';
import { poserLaCarriereDeTest } from '../data/carriereDeTest.testkit';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { composer, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { avecLaCompagnie, avecLaPosition, compagnieParId, placeDuHeros } from './compagnies';
import { etatInitialDuJeu } from './etat';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { ecrireActeur } from './monde/combatants';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { fromBrass, toBrass } from '../engine/money';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { dayIndex, joursParSemaine, MINUTES_PER_DAY } from '../engine/clock';
import { semaineCourante } from '../engine/gages';
import { entreDeuxALaPaie, payerLeTravail, retenueAuTravail } from './travailDesCompagnies';
import { devisDeCloture, testDeGain } from './verdictsDInterlude';
import { debitBourse } from './bourseFlow';
import { lireSave, snapshotSave } from './persistance/save';
import { jouerLOpDIntermede } from './opsDIntermede';
import { actorStatus, perdreUnStanding, standingsPerdus } from '../engine/social';
import { avanceEtapeCascade, draineCascade, draineEtapes } from './cascade.testkit';
import { poseSansEffet, pratiquer, tirerSansEffet } from './interlude.testkit';
import { garanti } from '../lib/garanti';
import { lesDesA } from './battleRng.testkit';
import { RYTHME_DES_ACTIVITES } from './interludeFlow';
import { nomDe } from '../engine/nom';
import type { Combatant } from '../engine/types';
import type { IdDeCompagnie } from './designations';
import type { GameOp } from '../engine/ops';
import type { WorldMap } from './worldMap';
import { premierTour, type OrdreDeCampagne } from './tourDeCampagne';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { catalogueDeTest, idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { GUILDE, LIGUE, LIVRE_DES_FACTIONS } from '../engine/factionsDeTest.testkit';
import { applyEffects } from './combatEffects';
import { registerScene } from './monde/registreDesScenes';
import { startOf } from './monde/scene';
import { testScene } from '../scenes/test-fixture';
import { tomberLesRuines } from './developpement';
import { humanizeRefus } from './codex/humanize';
import { t } from '../i18n';

/** La période d'entre-deux d'une compagnie au travail, en semaines (`RYTHME_DES_ACTIVITES`). CRB 048 l.5 */
const PERIODE = RYTHME_DES_ACTIVITES.plafond / RYTHME_DES_ACTIVITES.parSemaine;
/** La carrière de fixture de la suite, à quatre niveaux, Bronze 1 à 4. */
const CARRIERE = poserLaCarriereDeTest('poste', [1, 2, 3, 4].map((standing) => ({ tier: 'bronze' as const, standing }))).carriere;
/** Les cœurs, chacun au Niveau de la carrière qui oblige aux devoirs du rang : 4e, les deux meilleurs Niveaux
 *  (LDB 23 l.33) ; 5e, le dernier (CRB 048 l.19). */
const COEURS = [
  { coeur: '4e', niveau: 3, progression: undefined },
  { coeur: '5e', niveau: 4, progression: '5e' },
] as const;
type Coeur = (typeof COEURS)[number];

/** Le membre payé et le membre entré après la dernière semaine payée de la période. */
const PAYE = 'paye';
const TARD = 'tard';

/** Le lieu de la suite. */
const POSTE = lieuDeTest('poste');
/** L'état neuf posé au lieu de la suite, sur sa carte, où se tient la compagnie créée. */
const auLieu = () => ({
  ...avecLaPosition(etatInitialDuJeu(), { lieu: POSTE }),
  worldMap: { id: 'carte-du-poste', label: 'Carte', routes: [], places: [{ id: POSTE, label: 'Poste', pos: { x: 0, y: 0 }, scene: { id: 'scene-du-poste' } }] },
});

/** Le catalogue du cœur `c`. */
const catalogueDu = (c: Coeur): Catalogue => composer(BIBLIOTHEQUE, { coeur: c.coeur, regles: {} });

/** Le banc du cœur `c` : la compagnie pilotée `Poste`, `PAYE` et `TARD` recrutés à la carrière et au Niveau du cœur,
 *  chacun `brass` sous de cuivre en bourse ; au travail dès la semaine courante pour `PAYE` ; `TARD` recruté une fois la
 *  compagnie au travail (`recruterLeHeros`), donc jamais payé. */
function auPoste(c: Coeur, brass = 0): { banc: Banc; id: IdDeCompagnie } {
  const catalogue = catalogueDu(c);
  const banc = ouvrirLeBanc({
    catalogue, graine: 7009,
    etat: { ...auLieu(), tientUneReserve: true, profilsDeCompagnie: { poste: { effectif: 2, recrues: [], periode: 60, recompense: { bareme: 'seance/bonne' } } } },
  });
  const g = banc.getState;
  g().creerLaCompagnie('Poste', 'poste');
  const id = g().compagnies[g().compagnies.length - 1].id;
  g().recruterLeHeros(engage(PAYE, PAYE, catalogue), id);
  const S = semaineCourante(g());
  banc.setState((s) => ({ compagnies: avecLaCompagnie(s.compagnies, id, (x) => ({ ...x, travail: { semaine: S, debut: S, depuis: { [PAYE]: S } } })) }));
  g().recruterLeHeros(engage(TARD, TARD, catalogue), id);
  banc.setState((s) => ecrireActeur(s, [PAYE, TARD], (h) => withBourseMoney({ ...h, career: CARRIERE, careerLevel: c.niveau, progression: c.progression }, fromBrass(brass), idsDeTest)));
  return { banc, id };
}

/** Le membre `id` du banc. */
const membre = (banc: Banc, id: string): Combatant => garanti(placeDuHeros(banc.getState(), id), id, 'membre de la compagnie').heros;
const bourse = (banc: Banc, id: string): number => toBrass(bourseOf(membre(banc, id)));

/** Une semaine passe au banc, puis le travail est payé (`payerLeTravail`) ; rend la paie de la période que la compagnie
 *  `id` gardait avant la clôture, s'il y en a une. */
function uneSemaine(banc: Banc, id: IdDeCompagnie): Record<string, number> {
  let paie: Record<string, number> = {};
  const fin = banc.subscribe((e) => { paie = compagnieParId(e, id)?.travail?.paie ?? paie; });
  banc.setState((s) => ({ gameTime: s.gameTime + joursParSemaine(s.catalogue) * MINUTES_PER_DAY }));
  payerLeTravail(banc.getState, banc.setState);
  fin();
  return paie;
}

/** Les semaines de la période de la compagnie `id` avant celle qui la clôt (`uneSemaine`) ; rend la paie de la
 *  dernière. */
function jusquALaVeille(banc: Banc, id: IdDeCompagnie): Record<string, number> {
  let paie: Record<string, number> = {};
  for (let k = 1; k < PERIODE; k++) paie = uneSemaine(banc, id);
  return paie;
}

describe.each(COEURS)('l’entre-deux d’une compagnie à son poste, cœur $coeur (MyEdO/game#7009)', (c) => {
  it('sonde : la paie d’un membre se résout sur place, avant la clôture de la semaine qui finit la période', () => {
    const { banc, id } = auPoste(c);
    uneSemaine(banc, id);
    expect([banc.getState().pendingCascade, compagnieParId(banc.getState(), id)?.travail?.paie], 'aucune fenêtre, la paie gardée').toEqual([null, { [PAYE]: expect.any(Number) }]);
  });

  it('CRB 044 l.25 : l’argent hors paie est dépensé, la paie de la période reste ; la paie retirée à la clôture ; sans paie, la seule pièce de son Échelon sous un modèle qui la porte (CRB 048 l.176)', () => {
    const { banc, id } = auPoste(c, 500);
    jusquALaVeille(banc, id);
    const { membres, itl } = entreDeuxALaPaie(banc.getState(), id);
    const piece = devisDeCloture(banc.getState(), membres, itl).revenus.find((r) => r.heroId === TARD)?.brass ?? 0;
    expect(piece > 0, 'témoin : la pièce sous le seul modèle 5e').toBe(c.coeur === '5e');
    const paie = uneSemaine(banc, id)[PAYE];
    expect(paie, 'témoin : payé dans la période').toBeGreaterThan(0);
    expect([bourse(banc, PAYE), bourse(banc, TARD), compagnieParId(banc.getState(), id)?.travail?.paie]).toEqual([paie, piece, undefined]);
  });

  it('CRB 044 l.25 : la paie en partie dépensée, il ne garde que ce qu’il en reste, jamais plus', () => {
    const { banc, id } = auPoste(c);
    const premiere = jusquALaVeille(banc, id)[PAYE];
    expect(premiere, 'témoin : payé la première semaine').toBeGreaterThan(1);
    debitBourse(banc.getState, banc.setState, PAYE, fromBrass(Math.floor(premiere / 2)), { motif: 'achat' });
    const avant = { bourse: bourse(banc, PAYE) };
    const paie = uneSemaine(banc, id)[PAYE];
    const reste = avant.bourse + (paie - premiere);
    expect(reste, 'témoin : la bourse sous la paie de la période').toBeLessThan(paie);
    expect(bourse(banc, PAYE)).toBe(reste);
  });

  it('LDB 23 l.33 ; CRB 048 l.19 : payé, il n’est ni rétrogradé ni soumis au Test de gain ; recruté au travail, sans paie, il est rétrogradé (4e) ou passe sur place son Test de gain, qui raté lui coûte un Standing (5e) (MyEdO/game#7060)', () => {
    const { banc, id } = auPoste(c);
    expect(compagnieParId(banc.getState(), id)?.travail?.depuis, 'témoin : le recruté au travail n’y est pas compté').toEqual({ [PAYE]: expect.any(Number) });
    jusquALaVeille(banc, id);
    const { membres, itl } = entreDeuxALaPaie(banc.getState(), id);
    const devis = devisDeCloture(banc.getState(), membres, itl);
    expect([devis.retrogradations, devis.testsDeGain]).toEqual(c.coeur === '4e' ? [[{ heroId: TARD, niveau: c.niveau - 1 }], []] : [[], [TARD]]);
    const entrees = capterLesEntrees(banc);
    const vus: [unknown, number][] = [];
    const fin = banc.subscribe((e) => { vus.push([e.compagnies, standingsPerdus(garanti(placeDuHeros(e, TARD), TARD, 'membre').heros)]); });
    lesDesA(10, 99, () => uneSemaine(banc, id));
    fin();
    const tard = membre(banc, TARD);
    const jetsDeTard = entrees.flatMap((e) => (e.sorte === 'jet' && JSON.stringify(e.camp.nom) === JSON.stringify(nomDe(tard)) ? [e.reussi] : []));
    const pertes = entrees.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'standing' && e.fait.cible === TARD ? [[e.fait.valeur, e.fait.raison]] : []));
    expect(entrees.some((e) => e.sorte === 'jet' && JSON.stringify(e.camp.nom) === JSON.stringify(nomDe(membre(banc, PAYE)))), 'témoin du détecteur : le jet de paie').toBe(true);
    expect({ pending: banc.getState().pendingCascade, niveaux: [membre(banc, PAYE).careerLevel, tard.careerLevel], jetsDeTard, pertes, perdus: standingsPerdus(tard) }).toEqual(c.coeur === '4e'
      ? { pending: null, niveaux: [c.niveau, c.niveau - 1], jetsDeTard: [], pertes: [], perdus: 0 }
      : { pending: null, niveaux: [c.niveau, c.niveau], jetsDeTard: [false], pertes: [[-1, 'chargesDuPouvoir']], perdus: 1 });
    expect(vus.some(([compagnies, perdus], i) => i > 0 && compagnies === vus[i - 1][0] && perdus !== vus[i - 1][1]), 'un Standing perdu est une compagnie neuve, jamais une fiche mutée').toBe(false);
  });

  it('le devis d’une compagnie égale celui d’un groupe de mêmes membres dont l’interlude porte les Revenus pris de sa paie', () => {
    const { banc, id } = auPoste(c, 300);
    uneSemaine(banc, id);
    const { membres, itl } = entreDeuxALaPaie(banc.getState(), id);
    const aPoste = devisDeCloture(banc.getState(), membres, itl);
    const groupe = ouvrirLeBanc({ catalogue: catalogueDu(c), graine: 7009, etat: { ...auLieu(), party: structuredClone(membres) } });
    groupe.actions.ouvrirLInterlude(PERIODE);
    draineEtapes(groupe.getState, 20, poseSansEffet);
    const ouvert = garanti(groupe.getState().interlude, 'interlude', 'interlude du groupe');
    const paie = garanti(compagnieParId(banc.getState(), id)?.travail?.paie?.[PAYE], PAYE, 'paie de la période');
    groupe.setState({ interlude: { ...ouvert, perHero: { ...ouvert.perHero, [PAYE]: { ...ouvert.perHero[PAYE], didRevenus: true, revenueBrass: Math.min(bourse(banc, PAYE), paie) } } } });
    const s = groupe.getState();
    const duGroupe = devisDeCloture(s, s.party, garanti(s.interlude, 'interlude', 'interlude du groupe'));
    const ce = (d: typeof aPoste) => ({ gaspillages: d.gaspillages, revenus: d.revenus, retrogradations: d.retrogradations, testsDeGain: d.testsDeGain });
    expect(ce(aPoste)).toEqual(ce(duGroupe));
  });

  it('Lustria 86 l.100 : les devoirs du rang levés à l’interlude du groupe ne valent pas pour les membres de la compagnie', () => {
    const { banc, id } = auPoste(c);
    banc.getState().recruterLeHeros(engage('meneur', 'meneur', catalogueDu(c)));
    banc.actions.ouvrirLInterlude(PERIODE);
    draineEtapes(banc.getState, 20, poseSansEffet);
    jouerLOpDIntermede(banc.getState, banc.setState, { op: 'devoirsDuPouvoirLeves' }, ['meneur']);
    expect(banc.getState().interlude?.perHero.meneur.modificateurs, 'témoin : le meneur a ses devoirs levés').toEqual([expect.objectContaining({ op: 'devoirsDuPouvoirLeves' })]);
    jusquALaVeille(banc, id);
    uneSemaine(banc, id);
    expect([membre(banc, PAYE).careerLevel, membre(banc, TARD).careerLevel]).toEqual([c.niveau, c.coeur === '4e' ? c.niveau - 1 : c.niveau]);
  });

  it('la sauvegarde en pleine période relit la paie gardée ; une paie négative est refusée', () => {
    const { banc, id } = auPoste(c, 200);
    uneSemaine(banc, id);
    const travail = compagnieParId(banc.getState(), id)?.travail;
    const save = snapshotSave(banc.getState(), '2026-12-15T00:00:00.000Z');
    const lue = lireSave(JSON.stringify(save), null);
    if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
    expect(lue.data.compagnies?.find((x) => x.id === id)?.travail, 'la paie de la période relue').toEqual(travail);
    const negative = save.data.compagnies!.map((x) => (x.id === id ? { ...x, travail: { ...x.travail!, paie: { [PAYE]: -1 } } } : x));
    expect(lireSave(JSON.stringify({ ...save, data: { ...save.data, compagnies: negative } }), null), 'une paie négative refusée').toBe('sceneInvalide');
  });
});

describe('CRB 048 l.19 : la paie à poste vaut Revenus pris, et rend un Standing perdu aux devoirs du rang (MyEdO/game#7009)', () => {
  it('à la clôture de la période, le membre payé regagne le Standing perdu ; le membre sans paie, non', () => {
    const { banc, id } = auPoste(COEURS[1]);
    banc.setState((s) => ecrireActeur(s, [PAYE, TARD], (h) => {
      const perdu = { ...h };
      perdreUnStanding(perdu, 'charges-du-pouvoir');
      return perdu;
    }));
    const avant = actorStatus(membre(banc, PAYE));
    expect([standingsPerdus(membre(banc, PAYE)), standingsPerdus(membre(banc, TARD))], 'témoin : un Standing perdu chacun').toEqual([1, 1]);
    jusquALaVeille(banc, id);
    expect(standingsPerdus(membre(banc, PAYE)), 'rien avant la clôture').toBe(1);
    uneSemaine(banc, id);
    expect([standingsPerdus(membre(banc, PAYE)), actorStatus(membre(banc, PAYE)).standing, standingsPerdus(membre(banc, TARD))]).toEqual([0, avant.standing + 1, 1]);
  });
});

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
const COCHE_DE_FIXTURE = { id: COCHE, type: 'vehicles' as const, label: 'Coche du poste', source: { book: 'livre-de-base', page: 306 }, travel: { movement: 6, classes: [{ id: 'place-du-coche', label: 'Place', brassPerKm: 1 }] } };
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
/** L'espèce de fixture du groupe `elfe`, posée au seam du registre sur le gabarit de la première espèce livrée. */
const ELFE = idDeFixture('species', 'elfe-du-poste');
poserLeDataset('species', (livre) => [...livre, { ...livre[0], id: ELFE, label: 'Elfe du poste', grantGroups: ['elfe'] }]);
/** Le jour de la semaine où s'ouvre le premier tour : décalé du premier jour (P3 de MyEdO/game#7147). */
const DECALAGE = 3;
const TRAVAILLER: OrdreDeCampagne = { verbe: 'travailler' };
const TENIR: OrdreDeCampagne = { verbe: 'tenir' };

/** Le banc du tour d'une semaine du cœur `c` : `HEROS` engagé au groupe, `PNJ` dans la compagnie pilotée `Poste`, posés à
 *  `lieu`, chacun `brass` sous de cuivre en bourse, à la carrière et au Niveau du cœur, `HEROS` d'espèce `espece` s'il est donné ;
 *  la guilde et la ligue, hostiles, posées à `factions` s'il est donné ; le premier tour ouvert au jour `DECALAGE` de la
 *  semaine, et, si `alignee`, à la dernière semaine d'une période comptée du calendrier. */
function auTour(c: Coeur, o: { lieu?: typeof POSTE; brass?: number; espece?: string; factions?: true; alignee?: true } = {}): { banc: Banc; ia: IdDeCompagnie; groupe: IdDeCompagnie } {
  const catalogue = catalogueAvec({ 'vehicles.json': [COCHE_DE_FIXTURE], ...LIVRE_DES_FACTIONS }, { coeur: c.coeur, regles: {} });
  const lieu = o.lieu ?? POSTE;
  const banc = ouvrirLeBanc({
    catalogue, graine: 7147,
    etat: {
      ...avecLaPosition(etatInitialDuJeu(), { lieu }), worldMap: CARTE, lieuOuvert: true, tientUneReserve: true,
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
  banc.setState((s) => ecrireActeur(s, [HEROS, PNJ], (h) => withBourseMoney({ ...h, career: CARRIERE, careerLevel: c.niveau, progression: c.progression, ...(o.espece && h.id === HEROS ? { species: o.espece } : {}) }, fromBrass(o.brass ?? 0), idsDeTest)));
  banc.setState((s) => {
    const J = joursParSemaine(s.catalogue);
    let t = s.gameTime + ((DECALAGE - (dayIndex(s.gameTime) % J) + J) % J) * MINUTES_PER_DAY;
    while (o.alignee && semaineCourante({ ...s, gameTime: t }) % PERIODE !== PERIODE - 1) t += J * MINUTES_PER_DAY;
    return { gameTime: t, tourDeCampagne: premierTour(t, 1) };
  });
  return { banc, ia, groupe };
}

/** Suit, sur le banc, chaque gain qu'ajoute la paie d'une compagnie (`Compagnie.travail.paie`) : rend, par membre, ses
 *  gains dans l'ordre. */
function suivreLesPaies(banc: Banc): Map<string, number[]> {
  const vus = new Map<string, number[]>();
  banc.subscribe((e, prev) => {
    for (const c of e.compagnies) {
      const avant = prev.compagnies.find((x) => x.id === c.id)?.travail?.paie ?? {};
      for (const [id, n] of Object.entries(c.travail?.paie ?? {})) if (avant[id] === undefined || n !== avant[id]) vus.set(id, [...(vus.get(id) ?? []), n - (avant[id] ?? 0)]);
    }
  });
  return vus;
}

/** Un tour aux dés `d10` et `d100` : chaque ordre de `ordres` donné (`ordonner`), le tour résolu (`resoudreLeTour`), puis
 *  ses fenêtres drainées. */
function unTour(banc: Banc, ordres: Record<string, OrdreDeCampagne>, d10 = 5, d100 = 1): void {
  lesDesA(d10, d100, () => {
    for (const [c, ordre] of Object.entries(ordres)) banc.actions.ordonner(c, ordre);
    banc.actions.resoudreLeTour();
    draineCascade(banc.getState);
  });
}

/** Le travail de la compagnie `id` du banc. */
const travailDe = (banc: Banc, id: IdDeCompagnie) => compagnieParId(banc.getState(), id)?.travail;

describe.each(COEURS)('le groupe prend ses Revenus au tour par l’ordre `travailler`, comme l’IA, cœur $coeur (MyEdO/game#7147)', (c) => {
  it('CRB 048 l.5 ; CRB 047 l.93 : le héros engagé et le membre de l’IA, mêmes carrière, Niveau et dés, gagnent autant chaque semaine ; trois Revenus, puis la clôture ne leur laisse que leur paie', () => {
    const { banc, ia, groupe } = auTour(c, { brass: 500 });
    const vus = suivreLesPaies(banc);
    for (let k = 0; k < PERIODE; k++) unTour(banc, { [groupe]: TRAVAILLER, [ia]: TRAVAILLER });
    const [heros, pnj] = [vus.get(HEROS) ?? [], vus.get(PNJ) ?? []];
    expect(heros, 'témoin : trois Revenus, chacun un gain').toHaveLength(PERIODE);
    expect(heros.every((n) => n > 0), 'témoin : des gains').toBe(true);
    expect(heros, 'même gain, semaine par semaine').toEqual(pnj);
    const paie = heros.reduce((n, x) => n + x, 0);
    expect([bourse(banc, HEROS), bourse(banc, PNJ), travailDe(banc, groupe)?.paie, travailDe(banc, ia)?.paie]).toEqual([paie, paie, undefined, undefined]);
  });

  it('CRB 048 l.5 : le Test du héros engagé tient la main (surface M) à la semaine qui clôt sa période, et la clôture attend sa paie', () => {
    const { banc, ia, groupe } = auTour(c, { brass: 500 });
    const vus = suivreLesPaies(banc);
    for (let k = 1; k < PERIODE; k++) unTour(banc, { [groupe]: TRAVAILLER, [ia]: TRAVAILLER });
    lesDesA(5, 1, () => {
      banc.actions.ordonner(groupe, TRAVAILLER);
      banc.actions.ordonner(ia, TRAVAILLER);
      banc.actions.resoudreLeTour();
      // L'entretien quotidien du cœur 5e (CRB 038 l.13) révèle sa journée avant la semaine payée.
      const enTete = () => banc.getState().pendingCascade?.participants[banc.getState().pendingCascade!.cursor];
      for (let i = 0; i < 20 && enTete() && enTete()!.kind !== 'revenusDuTravail'; i++) avanceEtapeCascade(banc.getState);
      const p = banc.getState().pendingCascade;
      expect([p?.participants[p.cursor]?.kind, p?.participants[p.cursor]?.actorId, travailDe(banc, groupe)?.paie?.[HEROS] !== undefined], 'le Test du héros en fenêtre, la période pas encore close')
        .toEqual(['revenusDuTravail', HEROS, true]);
      draineCascade(banc.getState);
    });
    const paie = (vus.get(HEROS) ?? []).reduce((n, x) => n + x, 0);
    expect(vus.get(HEROS), 'témoin : trois Revenus').toHaveLength(PERIODE);
    expect([bourse(banc, HEROS), travailDe(banc, groupe)?.paie]).toEqual([paie, undefined]);
  });

  it('CRB 048 l.5 : une période entrée à la dernière semaine d’une période comptée du calendrier dure ses trois semaines, et la suivante s’ouvre à son terme', () => {
    const { banc, ia, groupe } = auTour(c, { brass: 500, alignee: true });
    const vus = suivreLesPaies(banc);
    unTour(banc, { [groupe]: TRAVAILLER, [ia]: TRAVAILLER });
    expect([vus.get(HEROS)?.length, travailDe(banc, groupe)?.paie?.[HEROS] !== undefined, bourse(banc, HEROS) > 500], 'un Revenus, aucune clôture').toEqual([1, true, true]);
    for (let k = 1; k <= PERIODE; k++) unTour(banc, { [groupe]: TRAVAILLER, [ia]: TRAVAILLER });
    const gains = vus.get(HEROS) ?? [];
    expect(gains, 'témoin : quatre Revenus, sur deux périodes').toHaveLength(PERIODE + 1);
    expect([travailDe(banc, groupe)?.debut, travailDe(banc, groupe)?.paie]).toEqual([travailDe(banc, groupe)!.semaine - 1, { [HEROS]: gains[PERIODE] }]);
  });

  it('CRB 048 l.53 : au départ, la période se clôt avant le passage ; la marche que la seule paie ne paie pas est refusée, l’autre part, sa bourse à la paie moins le passage', () => {
    const { banc, ia, groupe } = auTour(c, { brass: 500 });
    const vus = suivreLesPaies(banc);
    unTour(banc, { [groupe]: TRAVAILLER, [ia]: TRAVAILLER });
    const [paie] = vus.get(HEROS) ?? [];
    expect([paie > 0, paie < 200, bourse(banc, HEROS) >= 200], 'témoin : la paie sous le prix de la route chère, la bourse au-dessus').toEqual([true, true, true]);
    const chere: OrdreDeCampagne = { verbe: 'deplacer', route: CHERE, vers: { lieu: HAMEAU }, mode: COCHE };
    expect(ditParLeGeste(banc, () => banc.actions.ordonner(groupe, chere)).refus).toBe(humanizeRefus({ motif: 'bourseInsuffisante', cout: fromBrass(200) }));
    unTour(banc, { [groupe]: { verbe: 'deplacer', route: DOUCE, vers: { lieu: HAMEAU }, mode: COCHE }, [ia]: TRAVAILLER });
    expect([bourse(banc, HEROS), travailDe(banc, groupe)]).toEqual([paie - 1, undefined]);
  });

  it('CRB 048 l.5 : à tout autre ordre, la période se clôt et le travail cesse', () => {
    const { banc, ia, groupe } = auTour(c, { brass: 500 });
    const vus = suivreLesPaies(banc);
    unTour(banc, { [groupe]: TRAVAILLER, [ia]: TRAVAILLER });
    unTour(banc, { [groupe]: TENIR, [ia]: TRAVAILLER });
    expect(vus.get(HEROS), 'témoin : un Revenus').toHaveLength(1);
    expect([bourse(banc, HEROS), travailDe(banc, groupe)]).toEqual([vus.get(HEROS)![0], undefined]);
  });

  it('CRB 048 l.5 : une rencontre révélée clôt la période de ses deux camps, la semaine entamée sans paie', () => {
    const { banc, ia, groupe } = auTour(c, { brass: 500, factions: true });
    const vus = suivreLesPaies(banc);
    unTour(banc, { [groupe]: TRAVAILLER, [ia]: TRAVAILLER });
    expect(banc.getState().tourDeCampagne?.rencontres, 'témoin : la rencontre du poste révélée').toHaveLength(1);
    expect([vus.get(HEROS)?.length, vus.get(PNJ)?.length], 'la semaine payée avant la rencontre, rien de la semaine entamée').toEqual([1, 1]);
    expect([bourse(banc, HEROS), bourse(banc, PNJ), travailDe(banc, groupe), travailDe(banc, ia)]).toEqual([vus.get(HEROS)![0], vus.get(PNJ)![0], undefined, undefined]);
  });

  it('CRB 048 l.5 : le combat de scène du groupe au travail (`lancerLeCombat`) clôt sa période entamée et retire son travail', () => {
    const { banc, ia, groupe } = auTour(c, { brass: 500 });
    const vus = suivreLesPaies(banc);
    unTour(banc, { [groupe]: TRAVAILLER, [ia]: TRAVAILLER });
    expect(vus.get(HEROS), 'témoin : une semaine payée').toHaveLength(1);
    const scene = registerScene(testScene(), banc.getState().catalogue);
    banc.setState({ scene, partyPos: garanti(startOf(scene), 'enc-mutants', 'départ de la scène de fixture') });
    banc.getState().lancerLeCombat('enc-mutants', undefined, { noSurprise: true });
    expect(banc.getState().battle, 'témoin : le combat ouvert').not.toBeNull();
    expect([bourse(banc, HEROS), travailDe(banc, groupe), travailDe(banc, ia)?.paie?.[PNJ]]).toEqual([vus.get(HEROS)![0], undefined, vus.get(PNJ)![0]]);
  });

  it('CRB 048 l.5 : déplacée par l’op `deplacerCompagnie`, la compagnie au travail clôt sa période entamée et quitte le travail ; un déplacement refusé n’y touche pas', () => {
    const { banc, ia, groupe } = auTour(c, { brass: 500 });
    const vus = suivreLesPaies(banc);
    unTour(banc, { [groupe]: TRAVAILLER, [ia]: TRAVAILLER });
    const deplacer = (lieu: string) => applyEffects(banc.getState, banc.setState, [{ type: 'ops', on: 'groupe', ops: [{ op: 'deplacerCompagnie', compagnie: { id: ia }, vers: { lieu: { id: lieu } } }] as GameOp[] }]);
    const avant = { bourse: bourse(banc, PNJ), travail: travailDe(banc, ia) };
    expect(avant.travail?.paie?.[PNJ], 'témoin : une semaine payée').toBe(vus.get(PNJ)![0]);
    deplacer(lieuDeTest('lieu-hors-carte'));
    expect([bourse(banc, PNJ), travailDe(banc, ia), compagnieParId(banc.getState(), ia)?.position], 'refusé : rien ne bouge').toEqual([avant.bourse, avant.travail, { lieu: POSTE }]);
    deplacer(HAMEAU);
    expect([bourse(banc, PNJ), travailDe(banc, ia), compagnieParId(banc.getState(), ia)?.position]).toEqual([vus.get(PNJ)![0], undefined, { lieu: HAMEAU }]);
  });

  it('Lustria 87 l.15 ; CRB 048 l.5 : la ruine qui tombe (`tomberLesRuines`) clôt la période entamée de la compagnie pilotée au travail avant de la chasser', () => {
    const { banc, ia, groupe } = auTour(c, { brass: 500 });
    const vus = suivreLesPaies(banc);
    unTour(banc, { [groupe]: TRAVAILLER, [ia]: TRAVAILLER });
    expect(travailDe(banc, ia)?.paie?.[PNJ], 'témoin : une semaine payée').toBe(vus.get(PNJ)![0]);
    applyEffects(banc.getState, banc.setState, [{ type: 'ops', on: 'groupe', ops: [{ op: 'annoncerLaRuine' }] as GameOp[] }]);
    expect(banc.getState().ruinesAnnoncees, 'témoin : la ruine du poste annoncée').toEqual({ [POSTE]: true });
    tomberLesRuines(banc.getState, banc.setState);
    expect([bourse(banc, PNJ), travailDe(banc, ia), compagnieParId(banc.getState(), ia)?.position]).toEqual([vus.get(PNJ)![0], undefined, null]);
  });

  it('P3 : sur un tour décalé du premier jour de la semaine, la compagnie payée de sa semaine n’est plus retenue et part', () => {
    const { banc, ia, groupe } = auTour(c, { brass: 500 });
    expect(dayIndex(banc.getState().gameTime) % joursParSemaine(banc.getState().catalogue), 'témoin : le tour décalé').toBe(DECALAGE);
    unTour(banc, { [groupe]: TRAVAILLER, [ia]: TRAVAILLER });
    expect(travailDe(banc, ia)?.paie?.[PNJ], 'témoin : payée').toBeGreaterThanOrEqual(0);
    expect([retenueAuTravail(banc.getState(), groupe), retenueAuTravail(banc.getState(), ia)]).toEqual([false, false]);
    expect(ditParLeGeste(banc, () => banc.actions.ordonner(groupe, TENIR)).refus).toBeNull();
  });

  it('Lustria 83 l.100 : `travailler` est refusé hors d’une agglomération', () => {
    const { banc, groupe } = auTour(c, { lieu: HAMEAU });
    const label = garanti(compagnieParId(banc.getState(), groupe), groupe, 'compagnie du groupe').label;
    expect(ditParLeGeste(banc, () => banc.actions.ordonner(groupe, TRAVAILLER)).refus).toBe(t('tour.refus.horsAgglomeration', { compagnie: label }));
    expect(banc.getState().tourDeCampagne?.ordres[groupe]).toBeUndefined();
  });

  it('CRB 048 l.143-153 : les Revenus de l’interlude et ceux du travail, mêmes héros et dés, valent le même gain (`gainDesRevenus`)', () => {
    const { banc, ia, groupe } = auTour(c);
    const vus = suivreLesPaies(banc);
    unTour(banc, { [groupe]: TRAVAILLER, [ia]: TRAVAILLER });
    const interlude = ouvrirLeBanc({ catalogue: banc.getState().catalogue, graine: 7147, etat: { party: [structuredClone(membre(banc, HEROS))], screen: 'interlude' } });
    interlude.actions.ouvrirLInterlude(1);
    tirerSansEffet(interlude.getState);
    lesDesA(5, 1, () => {
      pratiquer(interlude.getState, HEROS, garanti(testDeGain(membre(banc, HEROS), banc.getState().catalogue), HEROS, 'Revenus du héros').revenus.id);
      interlude.actions.jetLancer('activite');
      interlude.actions.jetValider('activite');
    });
    expect(vus.get(HEROS)?.[0], 'témoin : un gain').toBeGreaterThan(0);
    expect(interlude.getState().interlude?.perHero[HEROS].revenueBrass).toBe(vus.get(HEROS)?.[0]);
  });
});

describe('CRB 048 l.35 : un elfe doit une Activité à sa période de travail (MyEdO/game#7147)', () => {
  it('sous le cœur 5e, l’elfe prend deux Revenus de sa période, l’humain trois', () => {
    const { banc, ia, groupe } = auTour(COEURS[1], { espece: ELFE });
    const vus = suivreLesPaies(banc);
    for (let k = 0; k < PERIODE; k++) unTour(banc, { [groupe]: TRAVAILLER, [ia]: TRAVAILLER });
    expect([vus.get(HEROS)?.length, vus.get(PNJ)?.length]).toEqual([PERIODE - 1, PERIODE]);
  });
});
