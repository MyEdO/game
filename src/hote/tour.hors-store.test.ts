/**
 * LE TOUR DE CAMPAGNE JOUÉ PAR L'HÔTE, À ZÉRO SIÈGE (MyEdO/game#5753 ; plan `docs/plans/2026-12-03-tour-de-campagne.md`
 * § 3.8, § 3.12) : trois compagnies de l'IA de cinq membres, de deux factions hostiles, jouent deux tours ; au premier, la
 * ligue seule prend E sans combat ; au second, la guilde et la ligue se rencontrent en D, rencontre jouée en `auto` dans
 * sa partie dérivée et rendue au monde : les morts et les Blessures reviennent aux réserves, le vainqueur prend le lieu, la
 * compagnie du groupe et la scène du monde ne bougent pas ; l'ordre, le départ, la rencontre, l'issue, la prise et la clôture
 * s'écrivent au journal du tour, chaque ligne des appels du monde une fois (plan § 3.16). Une sauvegarde prise rencontre en attente, rouverte,
 * rejoue la rencontre à l'identique ; la même graine rejoue le même tour ; un rapport faux (autre lieu, membre ajouté,
 * passé d'une compagnie à l'autre ou dans deux réserves) est refusé, l'état inchangé. Deux compagnies qui se croisent en
 * chemin se battent sur la scène de route du réglage (plan § 3.13). Une séquence qu'un membre d'une compagnie de l'IA
 * possède, ouverte avant le tour, se joue d'abord, et le tour se résout ; une prise de lieu vaut l'offrande des porteurs
 * d'une carrière d'ascension des compagnies qui la font (MyEdO/game#6002). Le groupe, réserve comprise,
 * rencontre une compagnie de l'IA dans sa partie dérivée, groupe engagé, monture et Blessures rendus ; une rencontre à
 * zéro siège reste en `auto` ; une table à room refuse la rencontre d'un siège distant (MyEdO/game#5221, plan du lot B).
 *
 * Carte et scènes CONSTRUITES ; factions de fixture posées par la bibliothèque de l'hôte (`factionsDeTest.testkit.ts`), la
 * guilde hostile à la ligue. Compagnies posées et ralliées par les ops du monde d'un Flow de scène (plan § 3.2).
 */
import { jusquAuBout } from '../lib/jusquAuBout';
import { afterAll, beforeAll, describe, expect, it, onTestFinished } from 'vitest';
import { ouvrirLeLancement, rouvrirLaSauvegarde, type EntreesDeLEntete, type JeuOuvert, type PartieAuGroupe, type PartieOuverte } from './partie';
import { bibliothequeDeLHote, remplacerLaBibliotheque } from './catalogue';
import { CARRIERE_DE_LA_RECRUE, ESPECE_DE_LA_RECRUE, LIVRE_D_UNE_RECRUE } from './catalogue.testkit';
import {
  affaireEnAttente,
  jouerLeTourDeCampagne,
  ouvrirLaRencontre,
  rendreLaRencontreJouee,
  rendreLeRapport,
  type BatailleAuLoin,
  type RencontreJouee,
} from './tour';
import { jouerLeCombat } from './combat';
import { bataillesEnFond, repondreEnFond, type BataillesEnFond, type DemandeEnFond, type FilDeFond } from './bataillesEnFond';
import { ouvrirLaPartieJoueur } from './joueurDeCampagne';
import type { PartieDeCampagne } from './partieDeCampagne';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { GUILDE, LIGUE, LIVRE_DES_FACTIONS } from '../engine/factionsDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { tenantDe } from '../engine/factions';
import { buildScene } from '../noyau/mapSpec';
import { lancementDuProjet } from '../noyau/lancementDeScenario';
import { engage } from '../noyau/creation/engagement.testkit';
import { newDraft, withCareer, withSpecies } from '../noyau/creation/tiragesDuBrouillon';
import { brouillonAuxJets } from '../noyau/creation/remplir.testkit';
import { emptyNarratif } from '../noyau/monde/campaignNarratif';
import { lireSave, snapshotSave } from '../noyau/persistance/save';
import { auxDesDeLaCompagnie, compagnieParId, placeDuHeros } from '../noyau/compagnies';
import { battleRng, graineDuTirage } from '../noyau/battleRng';
import { draineCascade } from '../noyau/cascade.testkit';
import { heros } from '../noyau/herosDeRencontre.testkit';
import { BETE_DE_FIXTURE, LIVRE_DE_LA_BETE } from '../noyau/betesDeFixture.testkit';
import { bus, EVT } from '../noyau/bus';
import { jeuBranche } from '../noyau/branchement';
import { runFlow } from '../noyau/effets/effets';
import { garanti } from '../lib/garanti';
import type { EntreeDuJournal } from '../engine/journal';
import { initialNet } from '../noyau/etat';
import { preferenceDef } from '../noyau/preferences';
import { t } from '../i18n';
import { partieDeLaRencontre, rapportDeLaRencontre, type RapportDeRencontre } from '../noyau/tourDeCampagne/rencontre';
import { type ReglageDuTour } from '../noyau/tourDeCampagne/etat';
import { sceneAuteurDuRegistre } from '../noyau';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { toBrass } from '../engine/money';
import { flowFromEffects } from '../noyau/monde/flow';
import { totalDesBourses } from '../noyau/bourseFlow';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import type { WorldMap } from '../noyau/worldMap';
import type { Scene } from '../noyau/monde/scene';
import type { Livre } from '../data/schemas/catalogue/composition';
import { coeurDeLaPartie, livreAugmente, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { A, B, COMBAT_DE_ROUTE, CONQUERANTS, D, E, ENTREES, JEU, LIEUX, REGLAGE, poserSous } from '../noyau/tourDeCampagne.testkit';
import { avecSesReprises, resoudreAuSiege } from '../tourAuSiege.testkit';
import { reniementAPoser } from '../noyau/corruptionDue.testkit';
import { COND } from '../engine/etatsNommes';

/** La scène du lieu `lieu` : la rencontre du réglage, son adversaire ancré au point d'entrée `adverse` ; `cote` cases de
 *  côté. */
const sceneDu = (lieu: string, cote = 12): Scene => buildScene({
  id: `scene-${lieu}`, label: lieu, size: [cote, cote], terrain: 'herbe', heroStart: [2, 2], ambientLight: 'jour', entryPoints: { adverse: [9, 9] },
  encounters: [{ id: REGLAGE.rencontre, adversaire: { id: 'adverse' } }],
});

/** La chaîne A-B-C-D-E, 4 km à pied d'un lieu au suivant ; A à C tenus par la guilde, D et E par personne. */
const carte = (): WorldMap => ({
  id: 'carte-du-tour', label: 'Carte du tour',
  places: LIEUX.map((id, i) => ({ id, label: `Lieu ${i}`, pos: { x: i * 10, y: 0 }, scene: { id: `scene-${id}` }, ...(id === D || id === E ? {} : { tenant: { faction: { id: GUILDE } } }) })),
  routes: LIEUX.slice(1).map((id, i) => ({ id: `route-${i}`, a: { id: LIEUX[i] }, b: { id }, km: 4, modes: ['pied'], ambush: COMBAT_DE_ROUTE })),
});

let bibliotheque: ReturnType<typeof bibliothequeDeLHote>;
beforeAll(() => {
  bibliotheque = bibliothequeDeLHote();
  remplacerLaBibliotheque({ ...BIBLIOTHEQUE, ...livreAugmente(BIBLIOTHEQUE, LIVRE_DES_FACTIONS) });
});
afterAll(() => remplacerLaBibliotheque(bibliotheque));

/** Crée la compagnie `label` pilotée sous le profil `profil`, les conquérants par défaut, ou non pilotée (`null`), y
 *  recrute `n` membres `<prefixe>1` à `<prefixe>n`, cinq par défaut, tirés sous `sous` (`engage`), la pose à `lieu` et la rallie à `faction`, par les ops
 *  du monde d'un Flow de la scène courante. */
function poser(o: PartieOuverte, label: string, prefixe: string, lieu: string, faction: string, profil: string | null = 'conquerants', n = 5, sous?: Catalogue): string {
  return poserSous(o, label, Array.from({ length: n }, (_, i) => `${prefixe}${i + 1}`), lieu, faction, profil ?? undefined, sous);
}

/** La partie du jeu `jeu` lancée sur la carte à la cadence `cadence`, sous l'entrée de cœur `coeur`, qui tire ses recrues, le groupe vide : G1 (guilde) en B, G2 (guilde) en
 *  A, L1 (ligue) en E. */
function partieDuTour(graine: number = ENTREES.graine, jeu: JeuOuvert<Livre> = JEU, cadence: 'auto' | 'manuel' = ENTREES.cadence, coeur?: EntreesDeLEntete['coeur']) {
  const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
  const o = ouvrirLeLancement({ ...ENTREES, graine, cadence, ...(coeur ? { coeur } : {}) }, jeu, () => lancementDuProjet({ scenes, worldMap: carte(), narratif: emptyNarratif() }, [], scenes[0].id, null), () => {});
  const sous = coeur && o.partie.etat().catalogue;
  return { o, g1: poser(o, 'Guilde 1', 'g', B, GUILDE, undefined, undefined, sous), g2: poser(o, 'Guilde 2', 'h', A, GUILDE, undefined, undefined, sous), l1: poser(o, 'Ligue 1', 'l', E, LIGUE, undefined, undefined, sous) };
}

/** Ce que le monde de `o` garde d'un tour : compagnies, possessions, tenants, tour, scène et prochain id. */
const etatDuMonde = (o: PartieAuGroupe) => {
  const { compagnies, possessions, tenants, tourDeCampagne, scene, prochainId } = o.partie.etat();
  return structuredClone({ compagnies, possessions, tenants, tourDeCampagne, scene: scene?.id, prochainId });
};
/** La rencontre jouée sans les pas de son combat (`RencontreJouee`) : ce qui se compare d'un rejeu à l'autre. */
const sansPas = ({ combat: { pas: _, ...combat }, ...r }: RencontreJouee) => ({ ...r, combat });

describe('le tour de campagne joué par l’hôte à zéro siège (MyEdO/game#5753)', () => {
  it('deux tours : la ligue prend E sans combat, puis sa rencontre avec la guilde en D se joue dans sa partie dérivée et revient au monde', () => {
    const { o, g1, l1 } = partieDuTour();
    try {
      const groupeAvant = structuredClone(compagnieParId(o.partie.etat(), o.partie.etat().compagnieDuGroupe));
      const sceneAvant = o.partie.etat().scene?.id;
      expect(jouerLeTourDeCampagne(o, JEU).rencontres, 'tour 1').toEqual([]);
      expect(tenantDe(o.partie.etat(), { lieu: E }), 'la ligue, seule en E, le prend').toEqual({ faction: { id: LIGUE } });
      const reserves = (ids: string[]) => ids.map((id) => compagnieParId(o.partie.etat(), id)!.reserve);
      const avant = structuredClone(reserves([g1, l1]));
      const lignesAvant = o.partie.etat().lignesAuJournal;
      const { rencontres: jouees, journal } = jouerLeTourDeCampagne(o, JEU);
      expect(journal.length, 'chaque ligne écrite au monde pendant le tour, une fois').toBe(o.partie.etat().lignesAuJournal - lignesAvant);
      const genres = journal.flatMap((e) => (e.sorte === 'tour' ? [e.fait.genre] : []));
      for (const genre of ['ordre', 'depart', 'rencontre', 'issue', 'cloture']) expect(genres, `le fait ${genre} au journal du tour`).toContain(genre);
      expect(genres[genres.length - 1], 'la clôture en dernier').toBe('cloture');
      expect(jouees.map((r) => ['lieu' in r && r.lieu, r.rapport.compagnies.map((c) => c.id)]), 'tour 2').toEqual([[{ lieu: D }, [g1, l1]]]);
      const [{ combat: { issue, pas }, rapport }] = jouees;
      expect(issue, `issue ${issue}`).not.toBe('impasse');
      expect(pas.length, 'le combat se rejoue pas à pas').toBeGreaterThan(0);
      const apres = reserves([g1, l1]);
      // Le tour reprend après la bataille : les États, la faim et une hémorragie y suivent leur cours.
      const ramene = ({ heros: h }: (typeof apres)[number][number]) => [h.id, h.xp, h.criticalWounds];
      expect(apres.map((r) => r.map(ramene)), 'les réserves du monde sont celles du rapport').toEqual(rapport.compagnies.map((c) => c.reserve.map(ramene)));
      expect(apres.flat().filter(({ heros: h }) => !h.dead && h.conditions.some((x) => x.id === COND.brise)), 'rentrés cachés de tout ennemi (CRB 042 l.69)').toEqual([]);
      const blessures = (r: typeof apres) => r.flat().map((m) => [m.heros.id, m.heros.wounds.current, !!m.heros.dead]);
      expect(blessures(apres), 'morts et Blessures reviennent au monde').not.toEqual(blessures(avant));
      const engagesAvant = avant.flat().map((m) => m.heros);
      const apresDe = (id: string) => jouees[0].combat.combattants.find((h) => h.id === id)!;
      expect(jouees[0].combat.morts, 'les morts du combat').toEqual(engagesAvant.filter((h) => !h.dead && apresDe(h.id).dead).map((h) => h.id));
      expect(jouees[0].combat.destinDepense, 'le Destin dépensé au combat').toEqual(Object.fromEntries(engagesAvant.map((h) => [h.id, (h.fate ?? 0) - (apresDe(h.id).fate ?? 0)])));
      const vainqueur = issue === 'victoire' ? GUILDE : LIGUE;
      expect(tenantDe(o.partie.etat(), { lieu: D }), 'le vainqueur prend D, tenu par personne').toEqual({ faction: { id: vainqueur } });
      expect(compagnieParId(o.partie.etat(), o.partie.etat().compagnieDuGroupe), 'la compagnie du groupe').toEqual(groupeAvant);
      expect([o.partie.etat().scene?.id, o.partie.etat().party], 'la scène et le groupe du monde').toEqual([sceneAvant, []]);
      expect(o.partie.etat().tourDeCampagne, 'le tour est clos').toMatchObject({ numero: 3, rencontres: [] });
      const faits = journal.flatMap((e) => (e.sorte === 'tour' ? [e.fait] : []));
      expect(faits.slice(-3).map((f) => f.genre), 'l’issue, la prise puis la clôture au journal').toEqual(['issue', 'prise', 'cloture']);
      expect(faits[faits.length - 2], 'la prise de D').toMatchObject({ genre: 'prise', numero: 2, lieu: { id: D }, tenant: { id: vainqueur } });
    } finally {
      o.partie.fermer();
    }
  });

  it('une sauvegarde prise rencontre en attente, rouverte, rejoue le tour à l’identique ; la même graine rejoue le même tour ; un rapport faux est refusé', () => {
    const { o } = partieDuTour();
    const autre = partieDuTour();
    let rouverte: PartieAuGroupe | null = null;
    try {
      jouerLeTourDeCampagne(o, JEU);
      resoudreAuSiege(o);
      expect(o.partie.etat().tourDeCampagne?.rencontres, 'la rencontre attend').toHaveLength(1);
      const save = lireSave(JSON.stringify(snapshotSave(o.partie.etat(), '2026-12-03T00:00:00.000Z')), null);
      if (typeof save === 'string') throw new Error(`save refusée : ${save}`);
      rouverte = rouvrirLaSauvegarde(save, JEU, () => {});
      const r = rouverte;

      const enAttente = etatDuMonde(r);
      const refuse = (rapport: RapportDeRencontre, quoi: string) => {
        expect(avecSesReprises(r, r.partie.rendreLaRencontre(rapport)).issue, quoi).toBe('refusee');
        expect(etatDuMonde(r), quoi).toEqual(enAttente);
      };
      const vrai = rapportDeLaRencontre(r.partie.etat(), 'victoire');
      refuse({ ...vrai, lieu: { lieu: A } }, 'un rapport d’un autre lieu');
      const [premiere, ...suite] = vrai.compagnies;
      const intrus = { ...premiere.reserve[0], heros: { ...premiere.reserve[0].heros, id: 'intrus' } };
      refuse({ ...vrai, compagnies: [{ ...premiere, reserve: [...premiere.reserve, intrus] }, ...suite] }, 'un membre ajouté');
      const [seconde, ...reste] = suite;
      const [passe, ...restants] = premiere.reserve;
      refuse({ ...vrai, compagnies: [{ ...premiere, reserve: restants }, { ...seconde, reserve: [...seconde.reserve, passe] }, ...reste] }, 'un membre passé d’une compagnie à l’autre');
      refuse({ ...vrai, compagnies: [premiere, { ...seconde, reserve: [...seconde.reserve, passe] }, ...reste] }, 'un membre dans deux réserves');

      const deO = jouerLeTourDeCampagne(o, JEU).rencontres.map(sansPas);
      expect(jouerLeTourDeCampagne(r, JEU).rencontres.map(sansPas), 'la save rouverte rejoue le même rapport').toEqual(deO);
      expect(etatDuMonde(r), 'et le même état').toEqual(etatDuMonde(o));
      jouerLeTourDeCampagne(autre.o, JEU);
      expect(jouerLeTourDeCampagne(autre.o, JEU).rencontres.map(sansPas), 'la même graine rejoue le même tour').toEqual(deO);
      expect(etatDuMonde(autre.o)).toEqual(etatDuMonde(o));
    } finally {
      o.partie.fermer();
      autre.o.partie.fermer();
      rouverte?.partie.fermer();
    }
  }, 120_000);
});

describe('un membre quitte sa compagnie pendant la rencontre (MyEdO/game#5215)', () => {
  it('damné à sa sortie, il n’est pas au rapport : le monde le laisse partir aussi, damné, son legs au légataire ; la file se vide', () => {
    const { o, g1 } = partieDuTour();
    try {
      jouerLeTourDeCampagne(o, JEU);
      resoudreAuSiege(o);
      const vrai = rapportDeLaRencontre(o.partie.etat(), 'victoire');
      const [damne, ...restants] = compagnieParId(o.partie.etat(), g1)!.reserve.map((m) => m.heros.id);
      const biens = vrai.possessions.map((p) => (p.ownerId === damne ? { ...p, ownerId: restants[0] } : p));
      const rapport = { ...vrai, compagnies: vrai.compagnies.map((c) => (c.id === g1 ? { ...c, reserve: c.reserve.slice(1) } : c)), possessions: biens, retires: { [damne]: { sortie: 'damne' as const } } };
      expect(avecSesReprises(o, o.partie.rendreLaRencontre({ ...rapport, retires: {}, compagnies: vrai.compagnies.map((c) => (c.id === g1 ? { ...c, reserve: [...c.reserve, c.reserve[0]] } : c)) })).refus, 'un membre en double').toEqual({ motif: 'autresMembres' });
      expect(avecSesReprises(o, o.partie.rendreLaRencontre(rapport)).issue).toBe('appliquee');
      const s = o.partie.etat();
      expect([compagnieParId(s, g1)!.reserve.map((m) => m.heros.id), s.possessions, s.tourDeCampagne!.rencontres, s.succession.retires]).toEqual([restants, biens, [], { [damne]: { sortie: 'damne' } }]);
    } finally {
      o.partie.fermer();
    }
  });
});

describe('le tour franchit la mutation d’un membre que personne ne tient (#7452 ; MyEdO/game#5215)', () => {
  it('le lieu tenu corrompt sa compagnie de l’IA : ses mutations se tirent et s’attachent, le tour se clôt', () => {
    const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
    const map = carte();
    map.places = map.places.map((p) => (p.id === B ? { ...p, rapporte: flowFromEffects([{ type: 'ops', on: 'heros', ops: [{ op: 'corruption', amount: 60 }] }]) } : p));
    const o = ouvrirLeLancement(ENTREES, JEU, () => lancementDuProjet({ scenes, worldMap: map, narratif: emptyNarratif() }, [], scenes[0].id, null), () => {});
    const g1 = poser(o, 'Guilde 1', 'g', B, GUILDE);
    try {
      const { numero } = o.partie.etat().tourDeCampagne!;
      const mutations = () => compagnieParId(o.partie.etat(), g1)!.reserve.flatMap((m) => m.heros.mutations ?? []).length;
      for (let n = 1; n <= 4; n++) {
        jouerLeTourDeCampagne(o, JEU);
        expect([o.partie.etat().tourDeCampagne!.numero, o.partie.etat().pendingCascade], `le tour ${n} clos, aucune fenêtre`).toEqual([numero + n, null]);
      }
      expect(mutations(), 'témoin : au moins une mutation attachée').toBeGreaterThan(0);
    } finally {
      o.partie.fermer();
    }
  });
});

describe('la partie dérivée d’une rencontre (#6167)', () => {
  it('d’un monde ouvert sous le cœur 5e, s’ouvre sous le cœur 5e', () => {
    const { o } = partieDuTour(ENTREES.graine, JEU, ENTREES.cadence, '5e');
    let derivee: PartieOuverte | null = null;
    try {
      jouerLeTourDeCampagne(o, JEU);
      resoudreAuSiege(o);
      expect(o.partie.etat().tourDeCampagne?.rencontres, 'témoin : la rencontre attend').toHaveLength(1);
      derivee = ouvrirLaRencontre(o, JEU);
      expect(coeurDeLaPartie(derivee.partie.etat().catalogue)).toBe('5e');
    } finally {
      derivee?.partie.fermer();
      o.partie.fermer();
    }
  });
});

describe('la rencontre de lieu qui se dénoue, jouée par l’hôte (MyEdO/game#6081)', () => {
  it('seuls les membres debout entrent au plateau ; la rencontre se dit par ses camps', () => {
    const { o, g1, l1 } = partieDuTour();
    let rouverte: PartieAuGroupe | null = null;
    try {
      jouerLeTourDeCampagne(o, JEU);
      resoudreAuSiege(o);
      expect(o.partie.etat().tourDeCampagne?.rencontres, 'la rencontre attend en D').toEqual([{ lieu: { lieu: D }, camps: [[g1], [l1]], fait: expect.any(Number) }]);
      const save = snapshotSave(o.partie.etat(), '2026-12-03T00:00:00.000Z');
      const tombes = ['l1', 'l2'];
      const compagnies = save.data.compagnies!.map((c) => ({ ...c, reserve: c.reserve.map((m) => (tombes.includes(m.heros.id)
        ? { ...m, heros: { ...m.heros, wounds: { ...m.heros.wounds, current: 0 }, conditions: [{ id: 'inconscient', value: 1 }] } } : m)) }));
      const lue = lireSave(JSON.stringify({ ...save, data: { ...save.data, compagnies } }), null);
      if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
      rouverte = rouvrirLaSauvegarde(lue, JEU, () => {});
      const [jouee] = jouerLeTourDeCampagne(rouverte, JEU).rencontres;
      const presents = new Set(jouee.combat.combattants.map((c) => c.id));
      expect(['g1', 'g2', 'g3', 'g4', 'g5', 'l3', 'l4', 'l5'].every((id) => presents.has(id)), 'les debout').toBe(true);
      expect(tombes.filter((id) => presents.has(id)), 'les Inconscients restent hors du plateau').toEqual([]);
    } finally {
      o.partie.fermer();
      rouverte?.partie.fermer();
    }
  });
});

describe('la rencontre en chemin jouée par l’hôte (MyEdO/game#5585 ; plan § 3.13)', () => {
  /** La graine où la compagnie vaincue sur la route reste en état de combattre au lieu d'où elle venait : mesurée, la
   *  première de 1 à 40. */
  const GRAINE_DE_LA_ROUTE = 2;
  it('deux compagnies de l’IA qui se croisent sur la route se battent au combat de cette route, sa scène et sa rencontre, et l’issue désigne la route (MyEdO/game#6082)', () => {
    const [X, Y] = ['x', 'y'].map((id) => lieuDeTest(`chemin-${id}`));
    const carteDuChemin: WorldMap = {
      id: 'carte-du-chemin', label: 'Carte du chemin',
      places: [
        { id: X, label: 'Lieu X', pos: { x: 0, y: 0 }, scene: { id: `scene-${X}` }, tenant: { faction: { id: LIGUE } } },
        { id: Y, label: 'Lieu Y', pos: { x: 10, y: 0 }, scene: { id: `scene-${Y}` }, tenant: { faction: { id: GUILDE } } },
      ],
      routes: [{ id: 'route-xy', a: { id: X }, b: { id: Y }, km: 8, modes: ['pied'], ambush: { scene: { id: 'scene-foret' }, encounter: 'embuscade' } }],
    };
    const foret = sceneDu('foret', 14);
    const scenes = [sceneDu(X), sceneDu(Y), sceneDu('route'), { ...foret, encounters: foret.encounters!.map((e) => ({ ...e, id: 'embuscade' })) }];
    const o = ouvrirLeLancement({ ...ENTREES, graine: GRAINE_DE_LA_ROUTE }, JEU, () => lancementDuProjet({ scenes, worldMap: carteDuChemin, narratif: emptyNarratif() }, [], scenes[0].id, null), () => {});
    try {
      const g = poser(o, 'Guilde', 'g', Y, GUILDE);
      const l = poser(o, 'Ligue', 'l', X, LIGUE);
      const { rencontres: [jouee, ...autres], journal } = jouerLeTourDeCampagne(o, JEU);
      const origineDuVaincu = jouee.rapport.issues[0] === 'victoire' ? X : Y;
      expect(jouee.rapport.issues).not.toContain('impasse');
      expect(autres.map((r) => ['lieu' in r && r.lieu.lieu, r.camps]), 'le pas repris, vainqueur et vaincu se retrouvent d’où venait le vaincu, à la clôture du même tour').toEqual([[origineDuVaincu, [[g], [l]]]]);
      expect(jouee.rapport.compagnies.map((c) => c.id)).toEqual([g, l]);
      expect('route' in jouee && jouee.route, 'la rencontre en chemin').toBe('route-xy');
      expect(jouee.combat.pas[0].terrain.w, 'jouée sur la scène du combat de sa route').toBe(14);
      const faits = journal.flatMap((e) => (e.sorte === 'tour' ? [e.fait] : []));
      expect(faits.find((f) => f.genre === 'issue'), 'l’issue désigne la route').toMatchObject({ route: [{ id: X }, { id: Y }] });
      expect(faits.filter((f, i) => f.genre === 'prise' && faits[i - 1]?.genre === 'issue' && 'route' in faits[i - 1]), 'aucune prise sur une route').toEqual([]);
    } finally {
      o.partie.fermer();
    }
  });
});

/** Le livre de la recrue, sa carrière déclarant une mutation à l'entrée de chacun de ses Niveaux. EDOC 095 l.13 */
const LIVRE_DE_LA_RECRUE_MUTANTE = {
  ...LIVRE_D_UNE_RECRUE,
  'careers.json': LIVRE_D_UNE_RECRUE['careers.json'].map((c) => ({ ...c, mutationALEntreeDeNiveau: { chance: 50 } })),
};

/** Le jeu des recrues mutantes. */
const JEU_DE_LA_RECRUE_MUTANTE: JeuOuvert<Livre> = { ...JEU, composition: { regles: {}, livre: LIVRE_DE_LA_RECRUE_MUTANTE } };

/** Recrute la mutante dans la `compagnie` de `o`, celle du groupe par défaut. */
function recruterLaMutante(o: PartieAuGroupe, compagnie?: string): void {
  const cat = o.partie.etat().catalogue;
  o.partie.etat().recruterLeHeros({ brouillon: brouillonAuxJets(withCareer(withSpecies(newDraft(1, cat), ESPECE_DE_LA_RECRUE), CARRIERE_DE_LA_RECRUE), 'presentation', cat), id: 'mutant' }, compagnie);
}

describe('le tour joue d’abord les fenêtres en attente (MyEdO/game#6002)', () => {
  it('le dé de mutation d’une recrue d’une compagnie de l’IA, ouvert avant le tour, se joue, et le tour se résout', () => {
    const { o, g1 } = partieDuTour(ENTREES.graine, JEU_DE_LA_RECRUE_MUTANTE);
    try {
      recruterLaMutante(o, g1);
      const enAttente = o.partie.etat().pendingCascade;
      expect(enAttente?.participants.map((e) => [e.kind, e.actorId]), 'le dé du Niveau 1 de la recrue attend').toEqual([['mutationDeCarriere', 'mutant']]);
      jouerLeTourDeCampagne(o, JEU_DE_LA_RECRUE_MUTANTE);
      expect([o.partie.etat().pendingCascade, o.partie.etat().tourDeCampagne?.numero], 'la séquence jouée, le tour résolu').toEqual([null, 2]);
    } finally {
      o.partie.fermer();
    }
  });
});

/** La partie du tour au jeu des recrues mutantes, sa rencontre du tour 2 en attente en D, et la recrue mutante `id` posée
 *  par son recrutement dans la compagnie `G2`, en A, hors de la rencontre : le dé de son Niveau 1 attend
 *  (MyEdO/game#6002). */
function rencontreEtRecrueMutante() {
  const { o, g2 } = partieDuTour(ENTREES.graine, JEU_DE_LA_RECRUE_MUTANTE);
  jouerLeTourDeCampagne(o, JEU_DE_LA_RECRUE_MUTANTE);
  resoudreAuSiege(o);
  return { o, g2, recruter: () => recruterLaMutante(o, g2) };
}

/** Le dé du Niveau 1 de la recrue mutante en attente au monde de `o`, ses participants. */
const deDeLaRecrue = (o: PartieAuGroupe) => o.partie.etat().pendingCascade?.participants.map((e) => [e.kind, e.actorId]) ?? null;

describe('l’affaire qui attend l’hôte (MyEdO/game#7230)', () => {
  it('la rencontre en tête de file, le monde au repos ; rien quand une cascade attend ou que le groupe a péri', () => {
    const { o, recruter } = rencontreEtRecrueMutante();
    try {
      const [tete] = o.partie.etat().tourDeCampagne!.rencontres;
      expect(affaireEnAttente(o.partie.etat()), 'au repos').toBe(tete);
      expect(affaireEnAttente({ ...o.partie.etat(), partyWiped: true }), 'le groupe péri, la fenêtre de la défaite tient la main').toBeUndefined();
      expect(affaireEnAttente({ ...o.partie.etat(), ...reniementAPoser('x') }), 'une mutation à renier tient la main : le monde refuserait le rapport').toBeUndefined();
      expect(affaireEnAttente({ ...o.partie.etat(), screen: 'menu' }), 'la défaite lue, la partie est au menu').toBeUndefined();
      recruter();
      expect(deDeLaRecrue(o), 'le dé de la recrue attend').toEqual([['mutationDeCarriere', 'mutant']]);
      expect([o.partie.etat().tourDeCampagne!.rencontres[0], affaireEnAttente(o.partie.etat())], 'la rencontre en tête, une cascade en attente').toEqual([tete, undefined]);
    } finally {
      o.partie.fermer();
    }
  });
});

describe('les fenêtres que personne ne tient, à la partie joueur (MyEdO/game#7392)', () => {
  /** La partie joueur ouverte sur `rencontreEtRecrueMutante`, la mutante recrutée au groupe ou
   *  dans `G2`, de l'IA, et le compte des lignes du monde d'avant ce recrutement (`lignes`). */
  const avecLaRecrue = (duGroupe: boolean) => {
    const { o, g2 } = rencontreEtRecrueMutante();
    const save = snapshotSave(o.partie.etat(), '2026-12-22T00:00:00.000Z');
    o.partie.fermer();
    const campagne = { recharger: (s) => rouvrirLaSauvegarde(s, JEU_DE_LA_RECRUE_MUTANTE, () => {}) } satisfies Partial<PartieDeCampagne> as Partial<PartieDeCampagne> as PartieDeCampagne;
    const joueur = ouvrirLaPartieJoueur(campagne, { depart: A, reprise: save });
    const lignes = joueur.o.partie.etat().lignesAuJournal;
    recruterLaMutante(joueur.o, duGroupe ? undefined : g2);
    expect(deDeLaRecrue(joueur.o), 'le dé de la recrue attend').toEqual([['mutationDeCarriere', 'mutant']]);
    return { joueur, lignes };
  };

  it('le dé d’une recrue de l’IA se joue sans joueur, du jet au bilan, ses lignes écrites une fois et gardées loin du joueur ; rien d’autre ne se joue ensuite', () => {
    const { joueur, lignes } = avecLaRecrue(false);
    const etat = () => joueur.o.partie.etat();
    try {
      const rang = joueur.o.lignes;
      const coup = joueur.sansJoueur(null);
      expect([deDeLaRecrue(joueur.o), affaireEnAttente(etat())], 'le dé joué, la rencontre du tour attend toujours').toEqual([null, etat().tourDeCampagne!.rencontres[0]]);
      const ecrites = etat().lignesAuJournal - lignes;
      expect(ecrites, 'témoin : le dé écrit au journal').toBeGreaterThan(0);
      const recues = coup.resultats.flatMap((r) => r.journal);
      expect(recues.filter((l) => l.de === 'journal').length, 'chaque entrée du monde une fois').toBe(ecrites);
      expect(joueur.o.lignes - rang, 'le rang avancé d’autant').toBe(recues.length);
      expect(coup.journal, 'la recrue se tient loin du groupe : rien à montrer (MyEdO/game#7574)').toEqual([]);
      expect(joueur.sansJoueur(null), 'au repos, un coup vide').toEqual({ panneau: null, journal: [], resultats: [] });
    } finally {
      joueur.o.partie.fermer();
    }
  });

  it('les dés d’un membre de l’IA en flammes tombent et se valident sans joueur (MyEdO/game#7763)', () => {
    const { o, g2 } = partieDuTour(ENTREES.graine, JEU, 'manuel');
    const save = snapshotSave(o.partie.etat(), '2026-12-24T00:00:00.000Z');
    o.partie.fermer();
    save.data.derniereAubeDeLaReserve--; // une aube reste à dormir : elle rend au blessé les Blessures que les flammes prennent
    const { heros: brule } = save.data.compagnies.find((c) => c.id === g2)!.reserve[0];
    Object.assign(brule, { wounds: { ...brule.wounds, current: 1 }, conditions: [{ id: 'en-flammes', value: 1 }, { id: 'inconscient', value: 1 }], fate: 0 });
    const campagne = { recharger: (x) => rouvrirLaSauvegarde(x, JEU, () => {}) } satisfies Partial<PartieDeCampagne> as Partial<PartieDeCampagne> as PartieDeCampagne;
    const joueur = ouvrirLaPartieJoueur(campagne, { depart: A, reprise: save });
    const etat = () => joueur.o.partie.etat();
    const lignes: EntreeDuJournal[] = [];
    const finir = bus.on(EVT.LIGNE_AU_JOURNAL, ({ entree }) => lignes.push(entree));
    try {
      jusquAuBout(joueur.tourSuivant(null));
      joueur.sansJoueur(null);
      expect(etat().pendingCascade, 'aucune fenêtre laissée au joueur').toBeNull();
      expect(lignes, 'témoin : les flammes l’ont brûlé').toContainEqual(expect.objectContaining({
        fait: expect.objectContaining({ genre: 'blessures', cible: brule.id }), source: { entite: { kind: 'etat', id: 'en-flammes' } },
      }));
    } finally {
      finir();
      joueur.o.partie.fermer();
    }
  });

  it('le dé d’un héros du groupe reste à son joueur', () => {
    const { joueur } = avecLaRecrue(true);
    try {
      const avant = structuredClone(joueur.o.partie.etat().pendingCascade);
      expect(joueur.sansJoueur(null).resultats).toEqual([]);
      expect(joueur.o.partie.etat().pendingCascade, 'la fenêtre intacte').toEqual(avant);
    } finally {
      joueur.o.partie.fermer();
    }
  });
});

describe('les batailles que personne ne voit, jouées en fond (MyEdO/game#7989)', () => {
  const DATE = '2026-12-29T00:00:00.000Z';
  const campagne = { contenu: JEU, recharger: (s) => rouvrirLaSauvegarde(s, JEU, () => {}) } satisfies Partial<PartieDeCampagne> as Partial<PartieDeCampagne> as PartieDeCampagne;
  /** Le monde de la graine `graine` à son second tour, où la guilde et la ligue se rencontrent en D, et où une ligue neuve attend en C l'autre guilde. */
  const deuxBatailles = (graine: number) => {
    const { o } = partieDuTour(graine);
    jouerLeTourDeCampagne(o, JEU);
    poser(o, 'Ligue 2', 'm', LIEUX[2], LIGUE);
    const save = snapshotSave(o.partie.etat(), DATE);
    o.partie.fermer();
    return save;
  };
  /** Un fil qui répond dans celui du test, ses demandes et ses réponses passées par clonage comme entre deux fils ; `demandes` les garde. */
  const filDuTest = (demandes: DemandeEnFond[]): FilDeFond => ({
    demander: async (demande) => {
      demandes.push(demande);
      return structuredClone(repondreEnFond(campagne, structuredClone(demande)));
    },
    couper: () => {},
  });

  it.each([1, 2])('jouées d’avance, elles laissent au monde l’état qu’il aurait eu en les jouant lui-même (graine %i)', async (graine) => {
    const save = deuxBatailles(graine);
    const tourDe = async (fond?: BataillesEnFond) => {
      const joueur = ouvrirLaPartieJoueur(campagne, { reprise: structuredClone(save) }, undefined, fond);
      const etat = joueur.o.partie.etat;
      joueur.ouvrirLeLieu(null);
      joueur.tenirLesAutres(null);
      jusquAuBout(joueur.tourSuivant(null));
      joueur.sansJoueur(null);
      const file = etat().tourDeCampagne!.rencontres.length;
      for (let r = joueur.affaire(null); r; r = joueur.affaire(null)) {
        if (!('sansJoueur' in r)) throw new Error('chaque rencontre est aux dés du monde');
        for (let pas = r.sansJoueur.next(); !pas.done; pas = r.sansJoueur.next()) await pas.value;
        joueur.sansJoueur(null);
      }
      const fin = snapshotSave(etat(), DATE);
      joueur.o.partie.fermer();
      return { file, fin };
    };
    const seule = await tourDe();
    expect(seule.file, 'prémisse : deux rencontres au même tour').toBe(2);
    const demandes: DemandeEnFond[] = [];
    const fond = bataillesEnFond(() => filDuTest(demandes), 2);
    fond.devancer(structuredClone(save), false);
    const enFond = await tourDe(fond);
    expect(enFond.fin).toEqual(seule.fin);
    expect(demandes.map((d) => ('bataille' in d ? d.bataille.partie.sceneLabel : 'devancer')), 'la première, annoncée, sert ; elle change l’entente des deux factions, et la seconde se rejoue').toEqual(['devancer', 'Lieu 2', 'Lieu 3', 'Lieu 3']);
  });

  /** Des fils que le test mène : chaque demande reste ouverte jusqu'à `finir` ou `rompre`. */
  const filsTenus = () => {
    const ouverts: { cle: string; finir(): void; rompre(): void; coupe: boolean }[] = [];
    return {
      ouverts,
      ouvrir: (): FilDeFond => {
        const fil = { cle: '', finir: () => {}, rompre: () => {}, coupe: false };
        ouverts.push(fil);
        return {
          demander: (demande) => new Promise((rendre, casser) => {
            const cle = 'bataille' in demande ? demande.bataille.partie.sceneLabel : 'devancer';
            Object.assign(fil, { cle, finir: () => rendre({ rapport: cle } as never), rompre: () => casser(new Error('rompu')) });
          }),
          couper: () => { fil.coupe = true; },
        };
      },
    };
  };
  const bataille = (nom: string, combattants: number) => ({ partie: { sceneLabel: nom, data: { compagnies: [{ reserve: Array.from({ length: combattants }) }] } }, net: {} }) as unknown as BatailleAuLoin;

  it('la plus grande part la première ; de celles que le tour ne révèle pas, celle en attente ne se joue plus, celle en cours finit sans servir', async () => {
    const { ouverts, ouvrir } = filsTenus();
    const fond = bataillesEnFond(ouvrir, 1);
    const [petite, grande, autre] = [bataille('petite', 2), bataille('grande', 9), bataille('autre', 4)];
    fond.jouer([petite, grande]);
    expect(ouverts.map((f) => f.cle)).toEqual(['grande']);
    fond.jouer([autre]);
    expect(await Promise.all([fond.rapportDe(petite), fond.rapportDe(grande)]), 'plus demandées : à la page de les jouer').toEqual([null, null]);
    ouverts[0].finir();
    expect(await Promise.race([fond.rapportDe(autre), Promise.resolve('en cours')])).toBe('en cours');
    expect(ouverts.map((f) => [f.cle, f.coupe]), 'le même fil prend la suivante').toEqual([['autre', false]]);
    ouverts[0].finir();
    expect(await fond.rapportDe(autre)).toBe('autre');
  });

  it('au camp, la sortie et la semaine passée au camp se devancent, et leurs batailles s’attendent ensemble ; un engagement les annonce de nouveau (MyEdO/game#8184)', async () => {
    const recues: string[] = [];
    const fond = bataillesEnFond(() => ({
      demander: async (demande) => {
        if ('bataille' in demande) return recues.push(demande.bataille.partie.sceneLabel), { rapport: demande.bataille.partie.sceneLabel } as never;
        const lieu = `${demande.auCamp ? 'camp' : 'sortie'} à ${demande.devancer.data.party.length}`;
        recues.push(lieu);
        return { batailles: [bataille(`bataille, ${lieu}`, 3)] };
      },
      couper: () => {},
    }), 1);
    const save = deuxBatailles(1);
    const attendre = () => new Promise((fini) => setTimeout(fini));
    fond.devancer(save, true);
    fond.devancer(save, true);
    await attendre();
    expect(recues).toEqual(['sortie à 0', 'camp à 0', 'bataille, sortie à 0', 'bataille, camp à 0']);
    expect(await fond.rapportDe(bataille('bataille, sortie à 0', 3)), 'l’annonce du camp garde celle de la sortie').toBe('bataille, sortie à 0');
    fond.devancer({ ...save, data: { ...save.data, party: [{} as never] } }, true);
    await attendre();
    expect(recues.slice(4)).toEqual(['sortie à 1', 'camp à 1', 'bataille, sortie à 1', 'bataille, camp à 1']);
  });

  it('sous un tour de campagne, l’affaire d’une compagnie pilotée se joue à ses dés, que ceux du monde ne décalent pas ; celle d’une autre, à ceux du monde (MyEdO/game#8184)', () => {
    const { o } = partieDuTour();
    try {
      const s = o.partie.etat(), pilotee = s.compagnies.find((c) => c.pilotage)!.id;
      const tirer = (id: string, affaire = 'camp', date = 3) => {
        const avant = graineDuTirage();
        let de = 0;
        auxDesDeLaCompagnie(s, id as typeof pilotee, affaire, date, () => { de = battleRng().int(1, 1_000_000); });
        return { de, duMonde: graineDuTirage() !== avant };
      };
      const premier = tirer(pilotee);
      battleRng().int(1, 100);
      expect(tirer(pilotee)).toEqual(premier);
      expect(premier.duMonde).toBe(false);
      expect(tirer(pilotee, 'camp', 4).de).not.toBe(premier.de);
      expect(tirer(pilotee, 'exposition').de).not.toBe(premier.de);
      expect(tirer('personne').duMonde).toBe(true);
    } finally {
      o.partie.fermer();
    }
  });

  it('préparés, les fils s’ouvrent sans travail, puis servent', () => {
    const { ouverts, ouvrir } = filsTenus();
    const fond = bataillesEnFond(ouvrir, 2);
    fond.preparer();
    fond.preparer();
    expect(ouverts.map((f) => f.cle)).toEqual(['', '']);
    fond.jouer([bataille('une', 1)]);
    expect(ouverts.map((f) => f.cle)).toEqual(['une', '']);
  });

  it('une bataille dont seul le compteur des objets a bougé garde son rapport, rendu aux objets du monde', async () => {
    const dOu = (epee: string, dague: string) => ({ partie: { sceneLabel: 'D', data: { compagnies: [{ reserve: [{ items: [{ uid: epee }, { uid: dague }] }] }] } }, net: {} }) as unknown as BatailleAuLoin;
    let jouees = 0;
    const fond = bataillesEnFond(() => ({ demander: async () => { jouees++; return { rapport: { pris: 'it-7', garde: { 'it-9': 1 }, forge: 'it-1000000000003' } } as never; }, couper: () => {} }), 1);
    fond.jouer([dOu('it-7', 'it-9')]);
    fond.jouer([dOu('it-12', 'it-14')]);
    expect(await fond.rapportDe(dOu('it-12', 'it-14'))).toEqual({ pris: 'it-12', garde: { 'it-14': 1 }, forge: 'it-1000000000003' });
    expect(await fond.rapportDe(dOu('it-14', 'it-12')), 'les mêmes objets, échangés : une autre bataille').toBeNull();
    expect(jouees).toBe(1);
  });

  it('un fil qui casse rend chaque bataille à la page, sans en laisser une en attente', async () => {
    const { ouverts, ouvrir } = filsTenus();
    const fond = bataillesEnFond(ouvrir, 1);
    const [une, deux] = [bataille('une', 2), bataille('deux', 1)];
    fond.jouer([une, deux]);
    const rapports = [fond.rapportDe(une), fond.rapportDe(deux)];
    ouverts[0].rompre();
    expect(await Promise.all(rapports)).toEqual([null, null]);
    fond.jouer([une]);
    expect([await fond.rapportDe(une), ouverts.length], 'aucun fil ne se rouvre').toEqual([null, 1]);
    const refuse = bataillesEnFond(() => { throw new Error('SecurityError'); }, 1);
    refuse.jouer([une]);
    expect(await refuse.rapportDe(une), 'un hôte qui refuse les fils').toBeNull();
  });
});

describe('le rendu du rapport au monde, sans ses fenêtres (MyEdO/game#7230)', () => {
  it('`rendreLeRapport` rend le rapport par le seul appel `rendreLaRencontre` du monde, dont il rend le résultat : aucun geste joué, aucun jeton repris', () => {
    const { o } = partieDuTour();
    try {
      jouerLeTourDeCampagne(o, JEU);
      resoudreAuSiege(o);
      const derivee = ouvrirLaRencontre(o, JEU);
      const { issue } = jouerLeCombat(derivee, [derivee.lancement]);
      const appels: string[] = [];
      const rendus: unknown[] = [];
      const ecoute = <T extends object>(cible: T, quoi: string): T => new Proxy(cible, {
        get: (c, cle, r) => {
          const v = Reflect.get(c, cle, r);
          if (typeof v !== 'function' || cle === 'etat') return v;
          return (...args: unknown[]) => {
            appels.push(`${quoi}.${String(cle)}`);
            const rendu = v.apply(c, args);
            rendus.push(rendu);
            return rendu;
          };
        },
      });
      const { resultat } = rendreLeRapport({ partie: ecoute(o.partie, 'partie'), jetons: ecoute(o.jetons, 'jetons') }, derivee, issue);
      expect(appels, 'les appels au monde').toEqual(['partie.rendreLaRencontre']);
      expect(resultat, 'le résultat de ce seul appel').toBe(rendus[0]);
      expect(o.partie.etat().tourDeCampagne!.rencontres, 'le rapport rendu').toEqual([]);
    } finally {
      o.partie.fermer();
    }
  });
});

/** Le profil des teneurs : sans ordres, la compagnie de l'IA tient son lieu. */
const { ordres: _ordres, ...TENEURS } = CONQUERANTS;
/** Le jeu de la rencontre du groupe : un groupe engagé d'un héros, une réserve, les teneurs et la bête de fixture. */
const JEU_DU_GROUPE: JeuOuvert<Livre> = {
  ...JEU, tailleDuGroupe: 1, profilsDeCompagnie: { conquerants: CONQUERANTS, teneurs: TENEURS },
  composition: { regles: {}, livre: LIVRE_DE_LA_BETE },
};

/** La partie de la rencontre du groupe, lancée en A : le groupe engagé, le
 *  meneur, et sa réserve, la recrue, ralliés à la ligue ; les Gardes de la guilde, `teneurs` teneurs de l'IA, en A, sous la graine
 *  `graine` ; l'écran du lieu ouvert. */
function partieDuGroupe(teneurs = 5, graine: number = ENTREES.graine) {
  const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
  const o = ouvrirLeLancement({ ...ENTREES, graine }, JEU_DU_GROUPE, () => lancementDuProjet({ scenes, worldMap: carte(), narratif: emptyNarratif() }, [heros('meneur', 40, [])], scenes[0].id, null), () => {});
  o.partie.etat().recruterLeHeros(engage('recrue'), o.partie.etat().compagnieDuGroupe);
  o.partie.jouerLeFlowDeScene({ flow: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'changerDeFaction', faction: { id: LIGUE } } as GameOp] } } });
  const gardes = poser(o, 'Gardes', 'g', A, GUILDE, 'teneurs', teneurs);
  o.partie.etat().ouvrirLeLieu();
  return { o, gardes };
}

/** Le tour résolu jusqu'à la rencontre, le camp d'une aube encore à dormir joué à ses fenêtres. LDB 09 l.552 */
function resoudreJusquAuCamp(o: PartieAuGroupe) {
  resoudreAuSiege(o);
  draineCascade(o.partie.etat);
}

describe('la rencontre du groupe, jouée par l’hôte (MyEdO/game#5221, plan du lot B § « Rencontre du groupe (G3) »)', () => {
  it('le groupe, réserve comprise, rencontre une compagnie de l’IA : la partie dérivée garde sa position et le groupe engagé ; ses Blessures reviennent au groupe engagé et à sa réserve, la scène du monde ne bouge pas (test 8)', () => {
    const { o, gardes } = partieDuGroupe(1, 5);
    try {
      const groupe = o.partie.etat().compagnieDuGroupe;
      expect([o.partie.etat().party.map((h) => h.id), compagnieParId(o.partie.etat(), groupe)!.reserve.map((m) => m.heros.id)], 'le meneur engagé, la recrue en réserve').toEqual([['meneur'], ['recrue']]);
      resoudreJusquAuCamp(o);
      expect(o.partie.etat().tourDeCampagne!.rencontres, 'le groupe au premier camp').toEqual([{ lieu: { lieu: A }, camps: [[groupe], [gardes]], fait: expect.any(Number) }]);
      const { data } = partieDeLaRencontre(snapshotSave(o.partie.etat(), '2026-12-06T00:00:00.000Z'));
      const derive = compagnieParId(data, groupe)!;
      expect([data.party.map((h) => h.id), derive.position, derive.reserve.map((m) => m.heros.id)], 'la partie dérivée').toEqual([['meneur'], { lieu: A }, ['recrue']]);
      const sceneAvant = o.partie.etat().scene?.id;
      const corps = () => [...o.partie.etat().party, ...compagnieParId(o.partie.etat(), groupe)!.reserve.map((m) => m.heros)].map((h) => [h.id, h.wounds.current, !!h.dead]);
      const avant = corps();
      const [jouee] = jouerLeTourDeCampagne(o, JEU_DU_GROUPE).rencontres;
      const presents = new Set(jouee.combat.combattants.map((c) => c.id));
      expect(['meneur', 'recrue', 'g1'].every((id) => presents.has(id)), 'le groupe engagé et sa réserve combattent').toBe(true);
      expect(o.partie.etat().party, 'le groupe engagé est celui du rapport').toEqual(jouee.rapport.party);
      expect(compagnieParId(o.partie.etat(), groupe)!.reserve, 'la réserve est celle du rapport').toEqual(jouee.rapport.compagnies.find((c) => c.id === groupe)!.reserve);
      expect(corps(), 'les Blessures reviennent au monde').not.toEqual(avant);
      expect([o.partie.etat().scene?.id, compagnieParId(o.partie.etat(), groupe)!.position], 'la scène du monde et le lieu du groupe').toEqual([sceneAvant, { lieu: A }]);
    } finally {
      o.partie.fermer();
    }
  });

  it('à la partie joueur, « Tour suivant » s’arrête sur la rencontre du groupe, qui s’ouvre dans sa partie dérivée ; son issue rendue, le tour se clôt (MyEdO/game#7024)', () => {
    const { o } = partieDuGroupe();
    const save = snapshotSave(o.partie.etat(), '2026-12-21T00:00:00.000Z');
    o.partie.fermer();
    preferenceDef('combat-cadence')!.set('auto');
    onTestFinished(() => preferenceDef('combat-cadence')!.set('manuel'));
    const campagne = { contenu: JEU_DU_GROUPE, recharger: (s) => rouvrirLaSauvegarde(s, JEU_DU_GROUPE, () => {}) } satisfies Partial<PartieDeCampagne> as Partial<PartieDeCampagne> as PartieDeCampagne;
    const joueur = ouvrirLaPartieJoueur(campagne, { depart: A, reprise: save });
    const etat = () => joueur.o.partie.etat();
    try {
      const { numero } = etat().tourDeCampagne!;
      if (!etat().lieuOuvert) etat().ouvrirLeLieu();
      expect(joueur.affaire(null), 'aucune avant le tour').toBeNull();
      jusquAuBout(joueur.tourSuivant(null));
      expect(etat().pendingCascade, 'aucune aube ne passe avant la rencontre').toBeNull();
      const r = joueur.affaire(null);
      if (!r || 'siege' in r || 'sansJoueur' in r || r.visite !== null) throw new Error('le groupe tenu par son siège se bat à l’écran');
      expect(etat().tourDeCampagne!.numero, 'le tour attend l’issue').toBe(numero);
      expect(() => jusquAuBout(joueur.tourSuivant(null))).toThrow(t('refus.tourRevele'));
      const { issue } = jouerLeCombat(r.derivee, r.recus);
      if (issue === 'impasse') throw new Error('le combat finit');
      expect(r.rendre(issue, null).resultats.map((x) => x.issue)).not.toContain('refusee');
      draineCascade(etat);
      expect([joueur.affaire(null), etat().tourDeCampagne!.numero]).toEqual([null, numero + 1]);
    } finally {
      joueur.o.partie.fermer();
    }
  });

  it('« rejouer » rouvre la rencontre du groupe telle qu’à son ouverture, à d’autres dés, sans rien rendre au monde ; l’issue de la dernière clôt le tour (MyEdO/game#8041)', () => {
    const { o } = partieDuGroupe();
    const save = snapshotSave(o.partie.etat(), '2026-12-30T00:00:00.000Z');
    o.partie.fermer();
    const campagne = { contenu: JEU_DU_GROUPE, recharger: (s) => rouvrirLaSauvegarde(s, JEU_DU_GROUPE, () => {}) } satisfies Partial<PartieDeCampagne> as Partial<PartieDeCampagne> as PartieDeCampagne;
    const joueur = ouvrirLaPartieJoueur(campagne, { depart: A, reprise: save });
    const etat = () => joueur.o.partie.etat();
    try {
      const { numero } = etat().tourDeCampagne!;
      if (!etat().lieuOuvert) etat().ouvrirLeLieu();
      jusquAuBout(joueur.tourSuivant(null));
      const r = joueur.affaire(null);
      if (!r || 'siege' in r || 'sansJoueur' in r || r.visite !== null) throw new Error('le groupe tenu par son siège se bat à l’écran');
      const corps = ({ derivee }: typeof r) => structuredClone(derivee.partie.etat().battle!.combatants.map((c) => [c.id, c.wounds.current, c.conditions, c.pos]));
      const [avant, monde, tirage] = [corps(r), structuredClone(etat().party), snapshotSave(r.derivee.partie.etat(), '').tirage];
      const finir = ({ derivee, recus }: typeof r) => {
        preferenceDef('combat-cadence')!.set('auto');
        const { issue } = jouerLeCombat(derivee, recus);
        preferenceDef('combat-cadence')!.set('manuel');
        if (issue === 'impasse') throw new Error('le combat finit');
        return issue;
      };
      finir(r);
      const seconde = r.rejouer();
      expect([corps(seconde), seconde.joueurs, etat().party, etat().tourDeCampagne!.numero], 'le même combat, le monde intact').toEqual([avant, r.joueurs, monde, numero]);
      expect(snapshotSave(seconde.derivee.partie.etat(), '').tirage, 'd’autres dés').not.toEqual(tirage);
      expect(seconde.rendre(finir(seconde), null).resultats.map((x) => x.issue)).not.toContain('refusee');
      draineCascade(etat);
      expect([joueur.affaire(null), etat().tourDeCampagne!.numero]).toEqual([null, numero + 1]);
    } finally {
      joueur.o.partie.fermer();
    }
  });

  it('un membre du groupe engagé mort à la rencontre du groupe a son fait `mort` au journal du tour, à la compagnie du groupe', () => {
    const { o } = partieDuGroupe();
    try {
      const groupe = o.partie.etat().compagnieDuGroupe;
      resoudreJusquAuCamp(o);
      const rapport = rapportDeLaRencontre(o.partie.etat(), 'defaite');
      const tue = { ...rapport, party: rapport.party.map((h) => (h.id === 'meneur' ? { ...h, dead: true } : h)) };
      expect(avecSesReprises(o, o.partie.rendreLaRencontre(tue)).issue).toBe('appliquee');
      const morts = o.partie.etat().journal.flatMap((e) => (e.sorte === 'tour' && e.fait.genre === 'mort' ? [e.fait] : []));
      expect(morts.map((f) => [f.compagnie.id, f.heros.id]), 'le meneur, du groupe').toEqual([[groupe, 'meneur']]);
    } finally {
      o.partie.fermer();
    }
  });

  /** MUTATIONS (`rendreLaRencontre`, `noyau/tourDeCampagne/rendu.ts`) : `flags: rapport.flags`, puis les `flags` des compagnies
   *  rendues, non écrits — rouges. */
  it('un drapeau posé pendant la rencontre du groupe revient à la partie, celui d’un Garde à sa compagnie (#7122)', () => {
    const { o, gardes } = partieDuGroupe();
    try {
      resoudreJusquAuCamp(o);
      const derivee = ouvrirLaRencontre(o, JEU_DU_GROUPE);
      const { get, set } = garanti(jeuBranche(), gardes, 'partie dérivée branchée');
      const poserLeDrapeau = (flag: string, heroId: string) => runFlow(get, set, { kind: 'effet', effet: { type: 'setFlag', flag, value: true } }, 'drapeau', { heroId });
      poserLeDrapeau('vu-par-le-groupe', 'meneur');
      poserLeDrapeau('vu-par-les-gardes', 'g1');
      const avant = o.partie.etat().flags;
      rendreLaRencontreJouee(o, derivee, 'impasse');
      const s = o.partie.etat();
      expect(s.flags).toEqual({ ...avant, 'vu-par-le-groupe': true });
      expect(compagnieParId(s, gardes)!.flags).toEqual({ 'vu-par-les-gardes': true });
    } finally {
      o.partie.fermer();
    }
  });

  it('un membre que la rencontre damne quitte la partie au monde, sa sortie sans retour gardée', () => {
    const { o } = partieDuGroupe();
    try {
      resoudreJusquAuCamp(o);
      const rapport = rapportDeLaRencontre(o.partie.etat(), 'victoire');
      const [perdu, ...restent] = rapport.party;
      const retires = { [perdu.id]: { sortie: 'damne' as const } };
      const sansLui = { ...rapport, party: restent, possessions: rapport.possessions.filter((p) => p.ownerId !== perdu.id) };
      expect(avecSesReprises(o, o.partie.rendreLaRencontre({ ...sansLui, retires, bande: { ...rapport.bande!, succession: { ...rapport.bande!.succession, retires } } })).issue).toBe('appliquee');
      const s = o.partie.etat();
      expect([s.party.map((h) => h.id), s.succession.retires?.[perdu.id]]).toEqual([restent.map((h) => h.id), { sortie: 'damne' }]);
    } finally {
      o.partie.fermer();
    }
  });

  it('les adversaires abattus à la rencontre du groupe entrent aux abattus du monde, dont le combat est lu puis oublié', () => {
    const { o } = partieDuGroupe();
    try {
      resoudreJusquAuCamp(o);
      const rapport = rapportDeLaRencontre(o.partie.etat(), 'victoire');
      expect(avecSesReprises(o, o.partie.rendreLaRencontre({ ...rapport, bande: { ...rapport.bande!, abattus: ['g1'], combatsRapportes: [[{ id: 'g1', groupes: [] }]] } })).issue).toBe('appliquee');
      expect([o.partie.etat().abattus, o.partie.etat().combatsRapportes]).toEqual([['g1'], []]);
    } finally {
      o.partie.fermer();
    }
  });

  it('une monture du groupe engagé fait l’aller-retour par la partie dérivée : présente, son État et ses Blessures rendus au monde (test 9)', () => {
    const { o } = partieDuGroupe(1);
    try {
      const uid = o.partie.etat().ajouterLaPossession({ ownerId: 'meneur', nature: 'bete', ref: { id: BETE_DE_FIXTURE }, label: 'Bai', location: { kind: 'avec-son-proprietaire' }, items: [], blessures: 3 });
      resoudreJusquAuCamp(o);
      const { data } = partieDeLaRencontre(snapshotSave(o.partie.etat(), '2026-12-06T00:00:00.000Z'));
      expect(data.possessions.map((p) => p.uid), 'présente dans la partie dérivée').toContain(uid);
      const [jouee] = jouerLeTourDeCampagne(o, JEU_DU_GROUPE).rencontres;
      expect(jouee.combat.combattants.map((c) => c.id), 'elle combat').toContain(uid);
      const rendue = jouee.rapport.possessions.filter((p) => p.uid === uid);
      expect(rendue, 'le rapport la porte').toHaveLength(1);
      expect(o.partie.etat().possessions.filter((p) => p.uid === uid), 'le monde la porte une fois, telle que le rapport').toEqual(rendue);
    } finally {
      o.partie.fermer();
    }
  });

  it('une rencontre à zéro siège reste en `auto` aux dés du monde, sous une table en cadence manuelle (test 10)', () => {
    const { o } = partieDuTour(ENTREES.graine, JEU, 'manuel');
    const cadence = () => preferenceDef('combat-cadence')!.get();
    try {
      expect(cadence(), 'la table').toBe('manuel');
      jouerLeTourDeCampagne(o, JEU);
      resoudreJusquAuCamp(o);
      expect(o.partie.etat().tourDeCampagne?.rencontres, 'la rencontre de l’IA attend').toHaveLength(1);
      const derivee = ouvrirLaRencontre(o, JEU);
      try {
        expect(cadence(), 'la partie dérivée').toBe('auto');
      } finally {
        derivee.partie.fermer();
      }
    } finally {
      o.partie.fermer();
    }
  });

  it('une table à room refuse la rencontre d’une compagnie d’un siège distant, en le nommant (plan du lot B § « Siège distant (G6) »)', () => {
    const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
    const o = ouvrirLeLancement(ENTREES, JEU_DU_GROUPE, () => lancementDuProjet({ scenes, worldMap: carte(), narratif: emptyNarratif() }, [], scenes[0].id, null), () => {});
    try {
      const anna = poser(o, 'Bande d’Anna', 'a', A, LIGUE, null, 1);
      poser(o, 'Gardes', 'g', A, GUILDE, 'teneurs');
      o.partie.etat().poserLeReseau({ ...initialNet(), mode: 'hote', roomCode: 'ABC234', seatNames: { 0: 'Hôte', 1: 'Anna' } });
      o.partie.etat().affecterLaCompagnieAuSiege(anna, 1);
      expect(o.partie.envoyer({ type: 'ordonner', args: [anna, { verbe: 'tenir' }], siege: 1 } as never).issue).toBe('appliquee');
      resoudreJusquAuCamp(o);
      expect(o.partie.etat().tourDeCampagne?.rencontres, 'la bande d’Anna attend sa rencontre').toHaveLength(1);
      expect(() => ouvrirLaRencontre(o, JEU_DU_GROUPE)).toThrow(t('refus.siegeDistant', { sieges: 'Anna' }));
    } finally {
      o.partie.fermer();
    }
  });
});

describe('le scénario d’une rencontre, à l’ouverture de sa partie dérivée (MyEdO/game#5215)', () => {
  const PERCEE: NonNullable<ReglageDuTour['scenarios']>[number] = {
    id: 'percee', label: 'Percée de fixture', annonce: { attaque: 'Vous passez.', defense: 'Vous barrez.' }, situations: ['tenu', 'libre'], poids: 1, fin: { genre: 'bords', pour: 'attaquant', count: 2 },
  };
  /** Une graine où la bataille s'achève à l'arrivée, sans déroute. */
  const GRAINE_DE_LA_PERCEE = 2;
  /** La première rencontre du monde du tour à la graine `graine`, ouverte sous les scénarios `scenarios` : `voir` lit sa partie dérivée ;
   *  `revenu`, le monde une fois la partie dérivée fermée. */
  const ouverte = (scenarios: ReglageDuTour['scenarios'], voir: (derivee: PartieOuverte) => void, revenu: (scene: string) => void = () => {}, graine: number = ENTREES.graine) => {
    const jeu: JeuOuvert<Livre> = { ...JEU, reglageDuTour: { ...REGLAGE, ...(scenarios ? { scenarios } : {}) } };
    const { o } = partieDuTour(graine, jeu);
    try {
      jouerLeTourDeCampagne(o, jeu);
      resoudreAuSiege(o);
      const derivee = ouvrirLaRencontre(o, jeu);
      const plateau = derivee.partie.etat().scene!.id;
      try { voir(derivee); } finally { derivee.partie.fermer(); }
      o.partie.envoyer({ type: 'ouvrirLeLieu', args: [] });
      revenu(plateau);
    } finally {
      o.partie.fermer();
    }
  };

  it('le plateau porte l’objectif du scénario et son annonce, la scène du lieu reste celle de l’auteur', () => {
    ouverte([PERCEE], (derivee) => {
      const { battle, scene } = derivee.partie.etat();
      const { victoryCondition: vc } = battle!;
      if (vc?.type !== 'reachZone') throw new Error('la percée pose une arrivée');
      expect(vc.arrivees.map((a) => a.count)).toEqual([2]);
      expect(scene!.startMessage?.texte).toBe(`Percée de fixture. ${vc.arrivees[0].camp === 'groupe' ? 'Vous passez.' : 'Vous barrez.'}`);
      const { issue, bilan, pas } = jouerLeCombat(derivee, [derivee.lancement]);
      expect(issue).not.toBe('impasse');
      expect(bilan, 'ce qui a fini la bataille').not.toEqual([]);
      expect(pas[0]['combat.tour'].map((l) => l.id), 'l’état de l’objectif sous le round').toContain('objectif');
      expect(pas[0].terrain.buts.map((b) => b.camp), 'l’arrivée au sol').toEqual([vc.arrivees[0].camp]);
    }, (id) => {
      const auteur = sceneAuteurDuRegistre(id)!;
      expect([auteur.startMessage, auteur.encounters[0].victoryCondition], 'la scène de l’auteur').toEqual([undefined, undefined]);
    }, GRAINE_DE_LA_PERCEE);
  });

  it('la réserve de l’attaque surprise reste hors du plateau au Round 1, entre au Round 2, et le camp du groupe s’y dit', () => {
    ouverte([{ id: 'surprise', label: 'Surprise de fixture', annonce: { attaque: 'Vous frappez.', defense: 'Vous tenez.' }, situations: ['tenu', 'libre'], poids: 1, reserve: { auRound: 2 } }], (derivee) => {
      const { scenario, combatants, bandes } = derivee.partie.etat().battle!;
      const { camp, compagnies: [{ membres }] } = scenario!.reserve!;
      expect([membres.length, combatants.length, bandes![camp === 'groupe' ? 'groupe' : 'ennemis']!.effectif.length]).toEqual([2, 8, 5]);
      expect(combatants.some((c) => membres.includes(c.id))).toBe(false);
      const { issue, pas } = jouerLeCombat(derivee, [derivee.lancement]);
      expect(issue).not.toBe('impasse');
      const lignes = pas.flatMap((p) => p['combat.tour']);
      expect(lignes.find((l) => l.id === 'objectif')?.texte).toBe('Surprise de fixture');
      expect(lignes.find((l) => l.id === 'objectif/reserve')?.reste, 'elle entre au Round suivant').toBe(1);
    });
  });

  it('sans scénario au réglage, le plateau est la scène de l’auteur', () => {
    ouverte(undefined, (derivee) => {
      const { battle, scene } = derivee.partie.etat();
      expect([battle!.victoryCondition, scene!.startMessage]).toEqual([undefined, undefined]);
    });
  });
});

describe('le lieu tenu qui paie le groupe, au tour joué par l’hôte (MyEdO/game#5215)', () => {
  const PAIES: [string, Effect[]][] = [
    ['de l’argent', [{ type: 'ops', on: 'heros', ops: [{ op: 'money', montant: { brass: 240 } }] }]],
    ['un objet', [{ type: 'giveTrapping', objet: { id: 'dague' } }]],
  ];
  it.each(PAIES)('%s : le tour se clôt, la paie au groupe', (_quoi, effets) => {
    const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
    const map = carte();
    map.places = map.places.map((p) => (p.id === A ? { ...p, tenant: { faction: { id: LIGUE } }, rapporte: flowFromEffects(effets) } : p));
    const o = ouvrirLeLancement(ENTREES, JEU_DU_GROUPE, () => lancementDuProjet({ scenes, worldMap: map, narratif: emptyNarratif() }, [heros('meneur', 40, [])], scenes[0].id, null), () => {});
    try {
      o.partie.jouerLeFlowDeScene({ flow: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'changerDeFaction', faction: { id: LIGUE } } as GameOp] } } });
      o.partie.etat().ouvrirLeLieu();
      const avoir = () => { const { party } = o.partie.etat(); return { bourse: toBrass(totalDesBourses(party)), dagues: party.flatMap((h) => h.items ?? []).filter((i) => i.trappingId === 'dague').length }; };
      const avant = avoir();
      const { numero } = o.partie.etat().tourDeCampagne!;
      jouerLeTourDeCampagne(o, JEU_DU_GROUPE);
      expect(o.partie.etat().tourDeCampagne!.numero, 'le tour est clos').toBe(numero + 1);
      expect(o.partie.etat().pendingLoot, 'aucun butin en attente').toBeNull();
      const apres = avoir();
      expect(apres.bourse + apres.dagues - avant.bourse - avant.dagues, 'la paie, une fois').toBe(effets[0].type === 'ops' ? 240 : 1);
    } finally {
      o.partie.fermer();
    }
  });
});

/** Le livre de la recrue, sa carrière d'ascension. MSRC 61 l.177 */
const LIVRE_DE_L_ASCENSION = {
  ...LIVRE_D_UNE_RECRUE,
  'careers.json': LIVRE_D_UNE_RECRUE['careers.json'].map((c) => ({ ...c, ascension: true as const })),
};

describe('la prise d’un lieu vaut l’offrande des compagnies qui la font (MyEdO/game#6002 ; MSRC 61 l.177)', () => {
  it('la ligue prend E sans combat, puis la guilde, victorieuse en D, le prend : chaque prise pose l’offrande des seuls porteurs de ses preneuses', () => {
    const jeu: JeuOuvert<Livre> = { ...JEU, composition: { regles: {}, livre: LIVRE_DE_L_ASCENSION } };
    const { o, g1, l1 } = partieDuTour(ENTREES.graine, jeu);
    try {
      const cat = o.partie.etat().catalogue;
      const brouillon = brouillonAuxJets(withCareer(withSpecies(newDraft(1, cat), ESPECE_DE_LA_RECRUE), CARRIERE_DE_LA_RECRUE), 'presentation', cat);
      o.partie.etat().recruterLeHeros({ brouillon, id: 'elu-de-la-guilde' }, g1);
      o.partie.etat().recruterLeHeros({ brouillon, id: 'elu-de-la-ligue' }, l1);
      const offrandes = () => ['elu-de-la-guilde', 'elu-de-la-ligue'].map((id) => placeDuHeros(o.partie.etat(), id)?.heros.offrandeAuNiveau ?? null);
      expect(offrandes(), 'recrues dernières de leur compagnie').toEqual([null, null]);
      jouerLeTourDeCampagne(o, jeu);
      expect(tenantDe(o.partie.etat(), { lieu: E }), 'la ligue, seule en E, le prend').toEqual({ faction: { id: LIGUE } });
      expect(offrandes(), 'la prise de E').toEqual([null, true]);
      resoudreAuSiege(o);
      expect(o.partie.etat().tourDeCampagne?.rencontres.map((r) => ['lieu' in r && r.lieu, 'camps' in r && r.camps]), 'la rencontre de D').toEqual([[{ lieu: D }, [[g1], [l1]]]]);
      expect(avecSesReprises(o, o.partie.rendreLaRencontre(rapportDeLaRencontre(o.partie.etat(), 'victoire'))).issue).toBe('appliquee');
      expect(tenantDe(o.partie.etat(), { lieu: D }), 'la guilde victorieuse prend D').toEqual({ faction: { id: GUILDE } });
      expect(offrandes(), 'la prise de D').toEqual([true, true]);
    } finally {
      o.partie.fermer();
    }
  });
});
