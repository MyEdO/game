/**
 * LE BRAS DE FER EN VILLE (MyEdO/game#7191) : en ville, à un lieu, une fois ses combats réglés, deux camps de compagnies
 * en lice de cran `rival` ou `hostile`, dont l'un compte une compagnie arrivée au tour, s'opposent : l'initiateur jette
 * Intimidation, l'autre Calme, par la porte du Test de groupe ; le perdant est vaincu à son lieu, sans mort ni prise.
 * DSLF 060 l.49 ; LDB 09 l.273 ; LDB 12 l.160 ; CRB 024 l.83.
 *
 * Carte et scènes CONSTRUITES (`tourDeCampagne.testkit.ts`), mises en ville (`enVilleSur`) ; factions de fixture
 * (`factionsDeTest.testkit.ts`) ; l'issue des Tests posée par le modulateur des jets, qui fixe le d100 de chaque Test
 * d'Intimidation et de Calme.
 */
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { applyOps } from '../engine/ops';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ouvrirLeLancement, type JeuOuvert, type PartieAuGroupe } from '../hote/partie';
import { bibliothequeDeLHote, remplacerLaBibliotheque } from '../hote/catalogue';
import { redigerLEntree } from '../hote/journal';
import { ouvrirLaRencontre, rendreLaRencontreJouee } from '../hote/tour';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { BELLIGERANTE, FACTIONS_DES_CRANS, factionDeTest, GUILDE, JALOUSE, LIGUE, LIVRE_DES_FACTIONS } from '../engine/factionsDeTest.testkit';
import { poserLeModulateurDesJets, type ModulateurDesJets } from '../engine/tests';
import { tenantDe } from '../engine/factions';
import { lancementDuProjet } from './lancementDeScenario';
import { emptyNarratif } from './monde/campaignNarratif';
import { draineCascade } from './cascade.testkit';
import { effectifDeLaCompagnie } from './compagnies';
import { heros } from './herosDeRencontre.testkit';
import type { FaitDuTour } from '../engine/journal';
import type { Status } from '../engine/money';
import type { WorldMap } from './worldMap';
import type { OrdreDeCampagne } from './tourDeCampagne/etat';
import { forcesHostiles } from './tourDeCampagne/forces';
import {
  A,
  B,
  BATAILLE_DE_FIXTURE,
  C,
  D,
  ENTREES,
  LIEUX,
  REGLAGE,
  carte,
  enVilleSur,
  faitsDuTour,
  jeu,
  jouerLesOps,
  ordonnerAuSiege,
  poserSous,
  sceneDu,
} from './tourDeCampagne.testkit';
import { resoudreAuSiege } from '../tourAuSiege.testkit';

const RESUMEES = jeu({ ...REGLAGE, rencontres: 'resumees' });
const JOUEES = jeu(REGLAGE);

/** Une faction hostile à la guilde et à la ligue. */
const TIERCE = factionDeTest('tierce-de-fixture');
const LA_TIERCE = { type: 'factions', id: TIERCE, label: 'La tierce', source: { book: 'livre-de-base', page: 1 }, relations: [GUILDE, LIGUE].map((id) => ({ faction: { id }, attitude: 'hostile' })) } as const;

let bibliotheque: ReturnType<typeof bibliothequeDeLHote>;
beforeAll(() => {
  bibliotheque = bibliothequeDeLHote();
  remplacerLaBibliotheque({ ...BIBLIOTHEQUE, 'factions.json': [...LIVRE_DES_FACTIONS['factions.json'], ...FACTIONS_DES_CRANS, LA_TIERCE], 'mass-battle.json': BATAILLE_DE_FIXTURE } as never);
});
afterAll(() => remplacerLaBibliotheque(bibliotheque));

/** Le d100 de chaque Test du bras de fer : celui d'Intimidation et celui de Calme ; `'cible'` : le dé égal à la cible,
 *  une réussite à DR 0. */
type DesDuBrasDeFer = { intimidation: number | 'cible'; calme: number | 'cible' };

/** La partie lancée sur `carteDuTour`, sans péril du jour, sous le jeu `jeuOuvert`, la cadence `cadence`, le cœur `coeur` et le groupe `party`,
 *  le modulateur du jeu doublé de celui qui pose les dés `des` aux Tests d'Intimidation et de Calme, dont il relève
 *  chaque jet dans `jets`. */
function partie(carteDuTour: WorldMap, des: DesDuBrasDeFer, options: { jeuOuvert?: JeuOuvert; cadence?: 'auto' | 'manuel'; coeur?: '4e' | '5e'; party?: Parameters<typeof lancementDuProjet>[1] } = {}) {
  const { jeuOuvert = JOUEES, cadence = 'manuel', coeur, party = [] } = options;
  const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
  const o = ouvrirLeLancement({ ...ENTREES, cadence, ...(coeur ? { coeur } : {}) }, jeuOuvert, () => lancementDuProjet({ scenes, worldMap: { ...carteDuTour, params: { ...carteDuTour.params, perilDie: 0 } }, narratif: emptyNarratif() }, party, scenes[0].id, null), () => {});
  const jets: { competence: string; porteur: string | null; vsStatus?: Status }[] = [];
  const precedent: ModulateurDesJets | undefined = poserLeModulateurDesJets((jet, roll, cible, origine) => {
    const competence = 'skill' in jet.teste ? jet.teste.skill?.id : undefined;
    if (competence !== 'intimidation' && competence !== 'calme') return precedent?.(jet, roll, cible, origine);
    jets.push({ competence, porteur: jet.porteur, ...(jet.vsStatus ? { vsStatus: jet.vsStatus } : {}) });
    const de = des[competence];
    return { roll: de === 'cible' ? cible.valeur : de, dr: 0, solde: 0 };
  });
  return { o, jets, fermer: () => { poserLeModulateurDesJets(precedent); o.partie.fermer(); } };
}

const ordonner = (o: PartieAuGroupe, id: string, ordre: OrdreDeCampagne) => expect(ordonnerAuSiege(o, id, ordre).issue).toBe('appliquee');
const vers = (de: (typeof LIEUX)[number], a: (typeof LIEUX)[number]): OrdreDeCampagne => ({ verbe: 'deplacer', route: `route-${Math.min(LIEUX.indexOf(de), LIEUX.indexOf(a))}`, vers: { lieu: a }, mode: 'pied' });
const genre = <G extends FaitDuTour['genre']>(o: PartieAuGroupe, g: G) => faitsDuTour(o).filter((f): f is Extract<FaitDuTour, { genre: G }> => f.genre === g);
const vaincue = (o: PartieAuGroupe, id: string) => o.partie.etat().compagnies.find((c) => c.id === id)?.vaincue ?? false;
const morts = (o: PartieAuGroupe, ids: readonly string[]) => ids.flatMap((id) => effectifDeLaCompagnie(o.partie.etat(), id).filter((h) => h.dead).map((h) => h.id));

/** Le camp qui tient D (la faction `tenante`) et celui de la faction `arrivante` qui y marche de C, d'un membre chacun,
 *  engagé sous le catalogue de la partie, `ops` jouées sur chacun ; le tour résolu. */
function arriveeAD(o: PartieAuGroupe, tenante: string, arrivante: string, ops: GameOp[] = []) {
  const sous = o.partie.etat().catalogue;
  const tient = poserSous(o, 'Tenante', ['t1'], D, tenante, undefined, sous);
  const arrive = poserSous(o, 'Arrivante', ['a1'], C, arrivante, undefined, sous);
  for (const id of [tient, arrive]) for (const h of effectifDeLaCompagnie(o.partie.etat(), id)) applyOps(h, ops, { idNeuf: idsDeTest, auteurId: null });
  ordonner(o, tient, { verbe: 'tenir' });
  ordonner(o, arrive, vers(C, D));
  resoudreAuSiege(o);
  return { tient, arrive };
}

describe('le bras de fer en ville (DSLF 060 l.49 ; LDB 09 l.273 ; MyEdO/game#7191)', () => {
  it('entre hostiles, l’arrivante initie par Intimidation contre le Calme de la tenante ; l’IA seule joue d’office, la clôture attend l’issue : la tenante vaincue, aucun mort, aucune prise, hors de la file des rencontres, au journal', () => {
    const { o, jets, fermer } = partie(enVilleSur(carte()), { intimidation: 5, calme: 95 });
    try {
      const { tient, arrive } = arriveeAD(o, GUILDE, LIGUE);
      const etat = o.partie.etat();
      expect(etat.pendingCascade, 'les Tests de l’IA joués d’office, cadence manuelle').toBeNull();
      expect(jets.map((j) => j.competence), 'l’initiatrice jette Intimidation, puis l’autre Calme').toEqual(['intimidation', 'calme']);
      expect(jets.map((j) => j.vsStatus !== undefined), 'l’Intimidation se jette face au Statut d’en face, le Calme non (LDB 08 l.77 ; LDB 10 l.822)').toEqual([true, false]);
      expect(etat.tourDeCampagne, 'aucune rencontre ; le tour clos après le bras de fer').toMatchObject({ numero: 2, rencontres: [] });
      expect(genre(o, 'rencontre'), 'aucune rencontre au journal').toEqual([]);
      const [fait] = genre(o, 'bras-de-fer');
      expect(fait, 'le bras de fer, l’arrivante au premier camp, vainqueure').toMatchObject({ numero: 1, lieu: { id: D }, camps: [[{ id: arrive }], [{ id: tient }]], vainqueurs: [{ id: arrive }] });
      const rangs = faitsDuTour(o).map((f) => f.genre);
      expect(rangs.indexOf('bras-de-fer'), 'le bras de fer avant la clôture').toBeLessThan(rangs.indexOf('cloture'));
      expect([vaincue(o, tient), vaincue(o, arrive)], 'la tenante vaincue, l’arrivante non').toEqual([true, false]);
      expect(morts(o, [tient, arrive]), 'aucun mort').toEqual([]);
      expect(effectifDeLaCompagnie(etat, tient).map((h) => h.wounds.current), 'aucune blessure').toEqual(effectifDeLaCompagnie(etat, tient).map((h) => h.wounds.max));
      expect([genre(o, 'prise'), tenantDe(etat, { lieu: D })], 'aucune prise : D reste à la guilde').toEqual([[], { faction: { id: GUILDE } }]);
      const entree = etat.journal.find((e) => e.sorte === 'tour' && e.fait.genre === 'bras-de-fer')!;
      expect(redigerLEntree(entree), 'le journal dit le bras de fer').toMatch(/^À Lieu 3, Arrivante toise Tenante \(DR -?\d+ contre DR -?\d+\) : Tenante cède la place\.$/);
    } finally {
      fermer();
    }
  });

  /** MUTATION : `entrepris` ôté de `brasDeFer` (`tourDeCampagne/actions.ts`), ou `subi` de l'étape du second camp (`deroule.ts`) : rouge. */
  it('aux Vapeurs, l’arrivante passe un Calme avant son Intimidation, la tenante aucun avant sa réponse (VDM 75 l.211)', () => {
    const { o, jets, fermer } = partie(enVilleSur(carte()), { intimidation: 5, calme: 5 });
    try {
      arriveeAD(o, GUILDE, LIGUE, [{ op: 'testDAgir', test: { skill: { id: 'calme' }, difficulty: 'accessible' }, avantUnTest: {} } as unknown as GameOp]);
      expect(jets.map((j) => [j.competence, j.porteur])).toEqual([['intimidation', 'a1'], ['calme', 'a1'], ['calme', 't1']]);
    } finally {
      fermer();
    }
  });

  it('entre rivales, de même ; la tenante qui tient tête l’emporte et l’arrivante est vaincue', () => {
    const { o, fermer } = partie(enVilleSur(carte()), { intimidation: 95, calme: 5 });
    try {
      const { tient, arrive } = arriveeAD(o, GUILDE, JALOUSE);
      expect(genre(o, 'bras-de-fer'), 'la jalouse initie, la guilde l’emporte').toMatchObject([{ camps: [[{ id: arrive }], [{ id: tient }]], vainqueurs: [{ id: tient }] }]);
      expect([vaincue(o, tient), vaincue(o, arrive)]).toEqual([false, true]);
      expect(morts(o, [tient, arrive])).toEqual([]);
    } finally {
      fermer();
    }
  });

  /** Une bande de la guilde de `tenantes` membres et une de la jalouse tiennent D, où la ligue arrive avec `arrivantes`, toutes hostiles ou rivales. */
  const aTrois = (des: DesDuBrasDeFer, [guilde, jalouse, ligue]: readonly [number, number, number] = [1, 1, 1]) => {
    const p = partie(enVilleSur(carte()), des);
    const bande = (nom: string, n: number, lieu: string, faction: string) => poserSous(p.o, nom, Array.from({ length: n }, (_, i) => `${nom}${i}`), lieu, faction, undefined, p.o.partie.etat().catalogue);
    const ids = { g: bande('guilde', guilde, D, GUILDE), j: bande('tierce', jalouse, D, TIERCE), l: bande('ligue', ligue, C, LIGUE) };
    ordonner(p.o, ids.g, { verbe: 'tenir' });
    ordonner(p.o, ids.j, { verbe: 'tenir' });
    ordonner(p.o, ids.l, vers(C, D));
    resoudreAuSiege(p.o);
    return { ...p, ...ids };
  };

  it('à trois camps, l’arrivante initie contre chacun : l’emportant, elle seule reste ; battue par les deux, elle seule cède, et le plus nombreux de ceux d’en face compte (MyEdO/game#5210)', () => {
    const gagne = aTrois({ intimidation: 5, calme: 95 });
    try {
      const { o, g, j, l, jets } = gagne;
      expect(jets.map((x) => x.competence)).toEqual(['intimidation', 'calme', 'calme']);
      expect(genre(o, 'bras-de-fer')).toMatchObject([{ camps: [[{ id: l }], [{ id: g }], [{ id: j }]], vainqueurs: [{ id: l }] }]);
      expect([g, j, l].map((id) => vaincue(o, id))).toEqual([true, true, false]);
      const entree = o.partie.etat().journal.find((e) => e.sorte === 'tour' && e.fait.genre === 'bras-de-fer')!;
      expect(redigerLEntree(entree)).toMatch(/^À .*, ligue toise guilde et tierce \(DR \d+ contre DR -\d+ et -\d+\) : guilde et tierce cèdent la place\.$/);
    } finally {
      gagne.fermer();
    }
    const perd = aTrois({ intimidation: 95, calme: 'cible' });
    try {
      const { o, g, j, l } = perd;
      expect(genre(o, 'bras-de-fer'), 'les deux autres, à égalité entière, restent').toMatchObject([{ vainqueurs: [{ id: g }, { id: j }] }]);
      expect([g, j, l].map((id) => vaincue(o, id))).toEqual([false, false, true]);
    } finally {
      perd.fermer();
    }
    const nombreux = aTrois({ intimidation: 'cible', calme: 'cible' }, [3, 1, 2]);
    try {
      expect(genre(nombreux.o, 'bras-de-fer')[0].dr, 'la ligue à deux, la guilde à trois, la tierce seule').toEqual([0, 1, 0]);
    } finally {
      nombreux.fermer();
    }
  });

  it('sans arrivante au tour, le statu quo tient : aucun bras de fer', () => {
    const { o, jets, fermer } = partie(enVilleSur(carte()), { intimidation: 5, calme: 95 });
    try {
      const g = poserSous(o, 'Guilde', ['g1'], D, GUILDE, undefined);
      const l = poserSous(o, 'Ligue', ['l1'], D, LIGUE, undefined);
      for (const id of [g, l]) ordonner(o, id, { verbe: 'tenir' });
      resoudreAuSiege(o);
      expect([genre(o, 'bras-de-fer'), jets, o.partie.etat().tourDeCampagne!.numero]).toEqual([[], [], 2]);
    } finally {
      fermer();
    }
  });

  it('hors de la ville, aucun bras de fer : l’hostile qui arrive se bat (rencontre en attente), la rivale non', () => {
    const hostile = partie(carte(), { intimidation: 5, calme: 95 });
    try {
      const { tient, arrive } = arriveeAD(hostile.o, GUILDE, LIGUE);
      expect(hostile.o.partie.etat().tourDeCampagne!.rencontres, 'la rencontre jouée attend').toMatchObject([{ lieu: { lieu: D }, camps: [[tient], [arrive]] }]);
      expect([genre(hostile.o, 'bras-de-fer'), hostile.jets]).toEqual([[], []]);
    } finally {
      hostile.fermer();
    }
    const rivale = partie(carte(), { intimidation: 5, calme: 95 });
    try {
      arriveeAD(rivale.o, GUILDE, JALOUSE);
      expect([rivale.o.partie.etat().tourDeCampagne!.rencontres, genre(rivale.o, 'bras-de-fer'), rivale.jets]).toEqual([[], [], []]);
    } finally {
      rivale.fermer();
    }
  });

  it('la compagnie vaincue au combat du même lieu, au même tour, n’entre pas au bras de fer', () => {
    const { o, jets, fermer } = partie(enVilleSur(carte()), { intimidation: 5, calme: 95 }, { jeuOuvert: RESUMEES });
    try {
      const b = poserSous(o, 'Belligérante', ['b1', 'b2'], D, BELLIGERANTE, undefined);
      ordonner(o, b, { verbe: 'tenir' });
      const { tient } = arriveeAD(o, GUILDE, LIGUE);
      draineCascade(() => o.partie.etat());
      expect(genre(o, 'issue'), 'la belligérante, deux contre un, l’emporte sans dé').toMatchObject([{ lieu: { id: D }, vainqueurs: [{ id: b }] }]);
      expect(vaincue(o, tient) || morts(o, [tient]).length > 0, 'la guilde vaincue ou tombée').toBe(true);
      expect([genre(o, 'bras-de-fer'), jets, o.partie.etat().tourDeCampagne!.numero]).toEqual([[], [], 2]);
    } finally {
      fermer();
    }
  });

  it('le groupe du joueur dans un camp : son Test est surfacé, il le jette, et la clôture du tour attend son issue', () => {
    const { o, fermer } = partie(enVilleSur(carte()), { intimidation: 5, calme: 95 }, { party: [heros('meneur', 40, [])] });
    try {
      const groupe = o.partie.etat().compagnieDuGroupe;
      jouerLesOps(o, { op: 'changerDeFaction', compagnie: { id: groupe }, faction: { id: LIGUE } } as never);
      const g = poserSous(o, 'Guilde', ['g1'], B, GUILDE, undefined);
      ordonner(o, g, { verbe: 'tenir' });
      ordonner(o, groupe, vers(A, B));
      o.partie.etat().ouvrirLeLieu();
      resoudreAuSiege(o);
      const p = o.partie.etat().pendingCascade;
      expect(p?.participants.map((x) => x.actorId), 'le meneur jette l’Intimidation, la guilde le Calme').toEqual(['meneur', 'g1']);
      expect([o.partie.etat().tourDeCampagne!.numero, genre(o, 'cloture')], 'le tour attend').toEqual([1, []]);
      draineCascade(() => o.partie.etat());
      expect(genre(o, 'bras-de-fer'), 'le groupe initie et l’emporte').toMatchObject([{ lieu: { id: B }, camps: [[{ id: groupe }], [{ id: g }]], vainqueurs: [{ id: groupe }] }]);
      expect([vaincue(o, g), o.partie.etat().tourDeCampagne!.numero], 'la guilde vaincue, le tour clos').toEqual([true, 2]);
    } finally {
      fermer();
    }
  });

  it('le combat résumé d’un autre lieu réglé, le bras de fer du groupe surfacé attend encore son Test : la clôture du tour suit son issue', () => {
    const { o, fermer } = partie(enVilleSur(carte()), { intimidation: 5, calme: 95 }, { jeuOuvert: RESUMEES, party: [heros('meneur', 40, [])] });
    try {
      const sous = o.partie.etat().catalogue;
      const groupe = o.partie.etat().compagnieDuGroupe;
      jouerLesOps(o, { op: 'changerDeFaction', compagnie: { id: groupe }, faction: { id: LIGUE } } as never);
      const gB = poserSous(o, 'GuildeB', ['gb'], B, GUILDE, undefined, sous);
      const gD = poserSous(o, 'GuildeD', ['gd'], D, GUILDE, undefined, sous);
      const bel = poserSous(o, 'Belligérante', ['b1', 'b2'], C, BELLIGERANTE, undefined, sous);
      ordonner(o, gB, { verbe: 'tenir' });
      ordonner(o, gD, { verbe: 'tenir' });
      ordonner(o, groupe, vers(A, B));
      ordonner(o, bel, vers(C, D));
      o.partie.etat().ouvrirLeLieu();
      resoudreAuSiege(o);
      expect(o.partie.etat().pendingCascade?.participants.map((x) => x.actorId), 'le meneur jette l’Intimidation, la guilde de B le Calme').toEqual(['meneur', 'gb']);
      expect([o.partie.etat().tourDeCampagne!.numero, genre(o, 'cloture')], 'le tour attend').toEqual([1, []]);
      draineCascade(() => o.partie.etat());
      const rangs = faitsDuTour(o).map((f) => f.genre);
      expect(rangs.includes('bras-de-fer') && rangs.indexOf('bras-de-fer') < rangs.indexOf('cloture'), 'le bras de fer avant la clôture').toBe(true);
      expect(o.partie.etat().tourDeCampagne!.numero, 'le tour clos').toBe(2);
    } finally {
      fermer();
    }
  });

  it('à égalité de DR et d’issue, au cœur 5e l’initiateur l’emporte (CRB 024 l.83)', () => {
    const { o, fermer } = partie(enVilleSur(carte()), { intimidation: 'cible', calme: 'cible' }, { coeur: '5e' });
    try {
      const { tient, arrive } = arriveeAD(o, GUILDE, LIGUE);
      expect(genre(o, 'bras-de-fer'), 'DR 0 contre DR 0, l’arrivante l’emporte').toMatchObject([{ dr: [0, 0], vainqueurs: [{ id: arrive }] }]);
      expect(vaincue(o, tient)).toBe(true);
    } finally {
      fermer();
    }
  });

  /** Le groupe, sous la ligue, arrive en B où la guilde tient tête, à DR égal ; le tour résolu, les Tests jetés. */
  const enRixe = (jeuOuvert: JeuOuvert, f: (o: PartieAuGroupe, groupe: string, g: string, t?: string) => void, tierce = false) => {
    const { o, fermer } = partie(enVilleSur(carte()), { intimidation: 'cible', calme: 'cible' }, { jeuOuvert, party: [heros('meneur', 40, [])] });
    try {
      const groupe = o.partie.etat().compagnieDuGroupe;
      jouerLesOps(o, { op: 'changerDeFaction', compagnie: { id: groupe }, faction: { id: LIGUE } } as never);
      const g = poserSous(o, 'Guilde', ['g1'], B, GUILDE, undefined);
      const troisieme = tierce ? poserSous(o, 'Tierce', ['t1'], B, TIERCE, undefined) : undefined;
      for (const id of [g, ...(troisieme ? [troisieme] : [])]) ordonner(o, id, { verbe: 'tenir' });
      ordonner(o, groupe, vers(A, B));
      o.partie.etat().ouvrirLeLieu();
      resoudreAuSiege(o);
      draineCascade(() => o.partie.etat());
      f(o, groupe, g, troisieme);
    } finally {
      fermer();
    }
  };

  it('à DR égal, la compagnie d’un joueur et son vis-à-vis en viennent à une rixe, à coups retenus et sans arme à distance ; le vaincu cède la place, sans prise (LDB 18 l.30)', () => {
    enRixe(JOUEES, (o, groupe, g) => {
      expect(genre(o, 'bras-de-fer')).toMatchObject([{ vainqueurs: null }]);
      expect(o.partie.etat().tourDeCampagne, 'la rixe attend, le tour avec elle').toMatchObject({ numero: 1, rencontres: [{ rixe: true, lieu: { lieu: B }, camps: [[groupe], [g]] }] });
      expect(redigerLEntree(o.partie.etat().journal.find((e) => e.sorte === 'tour' && e.fait.genre === 'rencontre')!)).toMatch(/nul ne cède/);
      const derivee = ouvrirLaRencontre(o, JOUEES as never);
      expect(derivee.partie.etat().battle).toMatchObject({ coupsRetenus: true, banRanged: true });
      rendreLaRencontreJouee(o, derivee, 'victoire');
      expect([vaincue(o, g), vaincue(o, groupe), genre(o, 'prise'), o.partie.etat().tourDeCampagne!.numero]).toEqual([true, false, [], 2]);
      expect(genre(o, 'bras-de-fer'), 'un seul bras de fer').toHaveLength(1);
    });
  });

  it('à trois camps au même DR, la rixe les oppose tous, résumée ou jouée : un joueur en est (MyEdO/game#5210)', () => {
    for (const j of [JOUEES, RESUMEES]) enRixe(j, (o, groupe, g, t) => {
      expect(o.partie.etat().tourDeCampagne!.rencontres).toMatchObject([{ rixe: true, camps: [[groupe], [g], [t]] }]);
      const derivee = ouvrirLaRencontre(o, j as never);
      expect(derivee.partie.etat().battle).toMatchObject({ coupsRetenus: true });
      expect(new Set(derivee.partie.etat().battle!.combatants.map((c) => c.camp))).toEqual(new Set(['groupe', 'ennemis', 'camp-3']));
      rendreLaRencontreJouee(o, derivee, 'defaite');
      expect(vaincue(o, groupe)).toBe(true);
    }, true);
  });

  it('résumée, la rixe ne tue personne', () => {
    enRixe(RESUMEES, (o, groupe, g) => {
      draineCascade(() => o.partie.etat());
      if (o.partie.etat().tourDeCampagne!.rencontres.length) return;
      expect(morts(o, [groupe, g])).toEqual([]);
    });
  });

  it('le camp le plus nombreux a +1 DR, +2 au double de l’autre (DSLF 060 l.51)', () => {
    const dr = (nombre: number) => {
      const { o, fermer } = partie(enVilleSur(carte()), { intimidation: 'cible', calme: 'cible' });
      try {
        const tient = poserSous(o, 'Tenante', ['t1', 't2'], D, GUILDE, undefined, o.partie.etat().catalogue);
        const arrive = poserSous(o, 'Arrivante', Array.from({ length: nombre }, (_, i) => `a${i}`), C, LIGUE, undefined, o.partie.etat().catalogue);
        ordonner(o, tient, { verbe: 'tenir' });
        ordonner(o, arrive, vers(C, D));
        resoudreAuSiege(o);
        return genre(o, 'bras-de-fer')[0].dr;
      } finally {
        fermer();
      }
    };
    expect([dr(2), dr(3), dr(4), dr(1)]).toEqual([[0, 0], [1, 0], [2, 0], [0, 2]]);
  });
});

describe('l’union d’une ville attaquée (Lustria 17 l.35 ; Lustria 18 l.25 ; MyEdO/game#7194)', () => {
  /** La carte du tour en une ville à plan, ses lieux `ids` (tous sans), B à la ligue, les autres à la guilde sauf E. */
  const villeDeDeux = (ids?: readonly string[]): WorldMap => {
    const c = enVilleSur(carte(), ids);
    return { ...c, regions: c.regions!.map((r) => ({ ...r, plan: { pos: { x: 0, y: 50 } } })), places: c.places.map((p) => (p.id === B ? { ...p, tenant: { faction: { id: LIGUE } } } : p)) } as WorldMap;
  };
  /** Une compagnie de la guilde, une de la ligue et une de la faction `venue` se tiennent en D, la ligue y arrivant de C. */
  const auMemeLieu = (venue: string) => {
    const { o, fermer } = partie(villeDeDeux(), { intimidation: 5, calme: 95 });
    try {
      const { catalogue } = o.partie.etat();
      const [g, x] = [['Guilde', 'g1', GUILDE], ['Venue', 'x1', venue]].map(([nom, membre, faction]) => poserSous(o, nom, [membre], D, faction, undefined, catalogue));
      const l = poserSous(o, 'Ligue', ['l1'], C, LIGUE, undefined, catalogue);
      for (const id of [g, x]) ordonner(o, id, { verbe: 'tenir' });
      ordonner(o, l, vers(C, D));
      resoudreAuSiege(o);
      const noms = new Map([[g, 'guilde'], [x, 'venue'], [l, 'ligue']]);
      const camps = (r: { camps: readonly (readonly string[])[] }) => r.camps.map((camp) => camp.map((id) => noms.get(id)).sort()).sort();
      return { rencontres: o.partie.etat().tourDeCampagne!.rencontres.flatMap((r) => ('camps' in r ? [camps(r)] : [])), brasDeFer: genre(o, 'bras-de-fer').length };
    } finally {
      fermer();
    }
  };

  it('contre qui l’attaque du dehors, deux hostiles de la ville se battent du même côté, sans bras de fer', () => {
    expect(auMemeLieu(BELLIGERANTE)).toEqual({ rencontres: [[['guilde', 'ligue'], ['venue']]], brasDeFer: 0 });
  });

  it('du dehors, qui l’attaquerait compte d’avance toute la ville contre elle ; en paix avec elle, personne (MyEdO/game#8005)', () => {
    const dehors = LIEUX[LIEUX.length - 1];
    const { o, fermer } = partie(villeDeDeux(LIEUX.slice(0, -1)), { intimidation: 5, calme: 95 });
    try {
      const { catalogue } = o.partie.etat();
      poserSous(o, 'Guilde', ['g1'], D, GUILDE, undefined, catalogue);
      poserSous(o, 'Ligue', ['l1', 'l2'], D, LIGUE, undefined, catalogue);
      const forces = ([['Belligérante', 'b1', BELLIGERANTE], ['Jalouse', 'j1', JALOUSE]] as const).map(([nom, membre, faction]) => {
        const id = poserSous(o, nom, [membre], dehors, faction, undefined, catalogue);
        const s = o.partie.etat();
        return forcesHostiles(s, s.compagnies.find((c) => c.id === id)!).compagnies.get(D);
      });
      expect(forces).toEqual([3, undefined]);
    } finally {
      fermer();
    }
  });

  it('sans guerre, chacun pour soi', () => {
    expect(auMemeLieu(JALOUSE)).toEqual({ rencontres: [], brasDeFer: 1 });
  });
});
