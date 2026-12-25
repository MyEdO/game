/**
 * UN PAYS QUI SOUFFRE (MyEdO/game#7713) : la guerre appauvrit un lieu et la paix le relève ; ses habitants se réfugient ailleurs, puis rentrent ; ses soldats
 * sans maître se font brigands. MSRC 13 l.52-60 ; EERC 100 l.73 ; EERC 107 l.13-27 ; AA 02 l.103
 */
import { describe, expect, it } from 'vitest';
import type { PartieAuGroupe } from '../hote/partie';
import { domainesDeLaPartie } from '../hote/domaines';
import { BELLIGERANTE, FACTIONS_DES_CRANS, GUILDE, LIGUE, LIVRE_DES_FACTIONS } from '../engine/factionsDeTest.testkit';
import type { Gouvernement } from '../data/schemas/grammaire/gouvernement';
import {
  SEMAINE,
  auLieu,
  deJours,
  faits,
  fermer,
  garnison,
  guet,
  milice,
  partie,
  rouverte,
  sousLesFactionsDeTest,
  tenantEn,
  tour,
  veille,
} from '../bancDeLaGarde.testkit';
import { conditionCtxDe } from './bourseFlow';
import type { EtatDesPostes, Jeu } from './etat';
import { bouchesDuLieu, hommesANourrir } from './placeAssiegee';
import { paysDuLieu } from './paysDuLieu';
import { refugiesDuLieu } from './refugies';
import { REGLAGE, jeu, A, B, C, D, poserSous } from './tourDeCampagne.testkit';
import { impotLeve, recettes, villeDe } from './villes';
import { richesseDuLieu } from './worldMap';

const [LA_GUILDE, LA_LIGUE] = LIVRE_DES_FACTIONS['factions.json'];
sousLesFactionsDeTest([LA_GUILDE, { ...LA_LIGUE, sac: true }, ...FACTIONS_DES_CRANS]);

const JOUR = deJours(1);
const etat = (o: PartieAuGroupe) => o.partie.etat();
const place = (o: PartieAuGroupe, lieu: string) => etat(o).worldMap!.places.find((p) => p.id === lieu)!;
const score = (o: PartieAuGroupe, lieu: string) => etat(o).postesDesLieux[lieu as never]?.jauges?.prosperite;
/** Les postes de `s`, le pays de chaque lieu de `scores` à son score, compté depuis maintenant. */
const auPays = (s: Jeu, scores: Record<string, number>): Partial<Jeu> => ({ postesDesLieux: { ...s.postesDesLieux, ...Object.fromEntries(Object.entries(scores).map(([lieu, n]) => {
  const { jauges, ...e }: EtatDesPostes = s.postesDesLieux[lieu as never] ?? {};
  return [lieu, { ...e, jauges: { ...jauges, prosperite: { score: n, depuis: s.gameTime } } }];
})) } });
const abrites = (o: PartieAuGroupe, lieu: string) => refugiesDuLieu(etat(o), lieu as never).map(([origine, e]) => [origine, e.milice?.[0].nombre]);
const milices = (o: PartieAuGroupe) => [A, B, C, D].map((l) => auLieu(o, l, 'milice'));
type Sous = NonNullable<Parameters<typeof partie>[1]>;

describe('la guerre appauvrit un lieu', () => {
  it('à chaque palier, sa Richesse, ses prix, son impôt et ses recrues baissent ; règle éteinte, rien', () => {
    const G: Gouvernement = { label: 'Conseil', habitants: 8000, sieges: [{ id: 'temple', label: 'Le temple' }] };
    const lu = (regles: Sous['regles'], n?: number) => {
      const neuve = partie({ [A]: garnison(100) }, { sous: SEMAINE, tenants: { [A]: GUILDE }, gouvernements: { [A]: G }, regles });
      const o = rouverte(neuve, (s) => ({ ...(n === undefined ? {} : auPays(s, { [A]: n })), worldMap: { ...s.worldMap!, places: s.worldMap!.places.map((p) => (p.id === A ? { ...p, taille: 3, richesse: 3 } : p)) } }));
      return fermer(o, () => [richesseDuLieu(place(o, A), conditionCtxDe(etat(o))), paysDuLieu(etat(o), A as never).prix, impotLeve(etat(o), A as never, G) / recettes(etat(o), G)]);
    };
    expect([undefined, 76, 60, 30, 5].map((n) => lu({}, n))).toEqual([[3, 0, 1], [3, 0, 1], [2, 10, expect.closeTo(0.85, 3)], [1, 25, expect.closeTo(0.6, 3)], [1, 50, expect.closeTo(0.3, 3)]]);
    expect(lu({ 'pays-qui-souffre': false }, 5)).toEqual([3, 0, 1]);
  });

  it('sa relève ralentit avec les habitants partis, et sa caisse lève moins d’impôt', () => {
    const G: Gouvernement = { label: 'Conseil', habitants: 8000, sieges: [{ id: 'temple', label: 'Le temple' }] };
    const semaine = (n: number) => {
      const neuve = partie({ [A]: garnison(100) }, { sous: SEMAINE, tenants: { [A]: GUILDE }, gouvernements: { [A]: G } });
      const o = rouverte(neuve, (s) => { const p = auPays(s, { [A]: n }).postesDesLieux!; return { postesDesLieux: { ...p, [A]: { ...p[A as never], manquants: garnison(100) } }, villes: { [A]: { caisse: 0, rues: 'laissees' } } }; });
      return fermer(o, () => { tour(o); return [auLieu(o, A), villeDe(etat(o), A as never, G).caisse / recettes(etat(o), G)]; });
    };
    expect([semaine(100), semaine(5)]).toEqual([[110, expect.closeTo(1, 2)], [103, expect.closeTo(0.3, 2)]]);
  });

  it('une semaine de paix rend trois points, cinq si nul ne manque à sa garde ; revenu à cent, il s’oublie, et la fiche du lieu dit son état', () => {
    const o = rouverte(partie({ [B]: garnison(5) }, { sous: SEMAINE }), (s) => auPays(s, { [A]: 74, [B]: 95 }));
    fermer(o, () => {
      expect(domainesDeLaPartie(etat(o)).find((d) => d.id === A)!.faits).toContainEqual({ libelle: 'Prospérité du pays', valeur: 'Éprouvé' });
      tour(o);
      expect([score(o, A)?.score, score(o, B)]).toEqual([77, undefined]);
      expect(faits(o, 'pays-du-lieu').map((f) => [f.lieu.id, f.palier.id])).toEqual([[A, 'prospere'], [B, 'prospere']].slice(0, 1));
    });
  });

  it('pris de force par qui met à sac, un lieu est pillé ; pris par d’autres, non', () => {
    const pris = (faction: string) => {
      const o = partie({}, { sous: JOUR });
      poserSous(o, 'Preneurs', ['p'], A, faction, 'conquerants');
      return fermer(o, () => { tour(o); return [tenantEn(o, A), score(o, A)?.notes]; });
    };
    expect(pris(LIGUE)).toEqual([{ faction: { id: LIGUE } }, ['pays-pille']]);
    expect(pris(BELLIGERANTE)).toEqual([{ faction: { id: BELLIGERANTE } }, undefined]);
  });

  it('une bataille au lieu et un siège qui ferme ses routes se notent', () => {
    const neuve = partie({ [A]: garnison(10), [B]: garnison(1) }, { sous: JOUR, enceintes: [A] });
    const ligue = poserSous(neuve, 'Ligue', ['l'], A, LIGUE, undefined);
    const o = rouverte(neuve, (s) => ({ compagnies: s.compagnies.map((c) => (c.id === ligue ? { ...c, effectif: garnison(30) as never } : c)) }), JOUR);
    fermer(o, () => { tour(o); expect(score(o, A)?.notes).toEqual(['pays-assiege']); });
    const b = partie({ [B]: garnison(3) }, { sous: JOUR });
    poserSous(b, 'Ligue', ['l'], B, LIGUE, undefined);
    fermer(b, () => { tour(b); expect(score(b, B)?.notes).toContain('pays-en-guerre'); });
  });
});

describe('ses habitants se réfugient', () => {
  const quatre = (sous: Sous = {}) => partie({ [A]: milice(100), [B]: milice(50, garnison(10)), [C]: milice(60), [D]: garnison(4) }, { sous: JOUR, ...sous });

  it('au plus proche qui les accueille, la part perdue et pas un de plus ; le pays relevé, ils rentrent ; nul ne se perd', () => {
    const o = rouverte(quatre(), (s) => auPays(s, { [A]: 30 }), JOUR);
    tour(o);
    expect([milices(o), abrites(o, B)]).toEqual([[60, 90, 60, 0], [[A, 40]]]);
    expect(faits(o, 'refugies').map((f) => [f.lieu.id, f.depuis.id, f.vers.id, f.hommes])).toEqual([[A, A, B, 40]]);
    tour(o);
    expect(milices(o), 'le compte tient au tour suivant').toEqual([60, 90, 60, 0]);
    const mieux = rouverte(o, (s) => auPays(s, { [A]: 60 }), JOUR);
    tour(mieux);
    expect([milices(mieux), abrites(mieux, B)]).toEqual([[85, 65, 60, 0], [[A, 15]]]);
    const releve = rouverte(mieux, (s) => auPays(s, { [A]: 90 }), JOUR);
    fermer(releve, () => {
      tour(releve);
      expect([milices(releve), etat(releve).postesDesLieux[B as never]?.refugies]).toEqual([[100, 50, 60, 0], undefined]);
    });
  });

  it('règle éteinte en cours de partie, tous rentrent', () => {
    const o = rouverte(quatre({ regles: { 'pays-qui-souffre': false } }), (s) => ({
      ...auPays(s, { [A]: 5 }), worldMap: { ...s.worldMap!, places: s.worldMap!.places.map((p) => (p.id === B ? { ...p, effectif: milice(120) } : p)) },
      postesDesLieux: { ...auPays(s, { [A]: 5 }).postesDesLieux, [B]: { refugies: { origines: { [A]: milice(70) } } } },
    }), JOUR);
    fermer(o, () => { tour(o); expect(milices(o)).toEqual([170, 50, 60, 0]); });
  });

  it('un hôte dont le pays souffre à son tour les voit partir plus loin, sous leur origine ; sans autre lieu, ils restent', () => {
    const o = rouverte(quatre(), (s) => auPays(s, { [A]: 30 }), JOUR);
    tour(o);
    const p = rouverte(o, (s) => auPays(s, { [B]: 60 }), JOUR);
    tour(p);
    expect([milices(p), abrites(p, B), abrites(p, C)]).toEqual([[60, 43, 107, 0], [], [[A, 40], [B, 7]]]);
    const q = rouverte(p, (s) => auPays(s, { [C]: 5 }), JOUR);
    fermer(q, () => { tour(q); expect(milices(q)).toEqual([60, 43, 107, 0]); });
  });

  it('le registre ne dépasse pas la milice qui reste à l’hôte', () => {
    const o = rouverte(quatre(), (s) => ({ ...auPays(s, { [A]: 30 }), postesDesLieux: { ...auPays(s, { [A]: 30 }).postesDesLieux, [B]: { refugies: { origines: { [A]: milice(80), [C]: milice(5) } } } } }), JOUR);
    fermer(o, () => {
      expect(abrites(o, B)).toEqual([[A, 50]]);
      tour(o);
      expect([milices(o).reduce((a, b) => a + b, 0), etat(o).postesDesLieux[B as never]?.refugies?.origines[C as never]]).toEqual([210, undefined]);
    });
  });

  it('nul lieu ennemi du leur, ni enfermé, ne les reçoit', () => {
    const o = rouverte(quatre({ tenants: { [B]: LIGUE } }), (s) => auPays(s, { [A]: 30 }), JOUR);
    fermer(o, () => { tour(o); expect([abrites(o, B), abrites(o, C)]).toEqual([[], [[A, 40]]]); });
  });

  it('ils mangent sans grossir les réserves, et engorgent leur hôte, dont l’humeur s’en ressent', () => {
    const o = rouverte(quatre(), (s) => auPays(s, { [A]: 30 }), JOUR);
    fermer(o, () => {
      tour(o);
      expect([hommesANourrir(etat(o), B as never), bouchesDuLieu(etat(o), B as never, [])]).toEqual([60, 100]);
      expect(etat(o).postesDesLieux[B as never]?.jauges?.popularite?.notes).toEqual(['refugies-en-ville']);
    });
  });

  it('la ville qui les abrite en décide ; renvoyés, ils gagnent un autre lieu', () => {
    const G: Gouvernement = { label: 'Conseil', habitants: 8000, sieges: [{ id: 'guet', label: 'Le guet', penchants: { ordre: 2 } }] };
    const o = rouverte(partie({ [A]: milice(100), [B]: milice(50, guet(5)), [C]: milice(60) }, { sous: deJours(4), gouvernements: { [B]: G }, guets: { [B]: veille(5) } }), (s) => auPays(s, { [A]: 30 }), deJours(4));
    fermer(o, () => {
      for (let i = 0; i < 3; i++) tour(o);
      expect(faits(o, 'affaire-tranchee').map((f) => [f.lieu.id, f.issue.id])).toContainEqual([B, 'les-renvoyer']);
      expect([milices(o), abrites(o, B), abrites(o, C)]).toEqual([[60, 50, 100, 0], [], [[A, 40]]]);
    });
  });
});

describe('ses soldats sans maître se font brigands', () => {
  const bande = { faction: BELLIGERANTE as never, profil: 'recruteurs', label: 'Déserteurs', de: [GUILDE as never] };
  const sous = (de = bande.de) => jeu({ ...REGLAGE, duree: 24 * 60, rencontres: 'resumees', deserteurs: { ...bande, de } });
  /** Dix soldats de la guilde sans lieu où rentrer, que leur compagnie sans membre dissout. */
  const sansMaitre = (n: number, de?: typeof bande.de) => {
    const o = partie({}, { sous: sous(de) });
    const id = poserSous(o, 'Perdus', ['p'], B, GUILDE, 'conquerants');
    return rouverte(o, (s) => ({ compagnies: s.compagnies.map((c) => (c.id === id ? { ...c, effectif: garnison(n) as never, reserve: c.reserve.map((m) => ({ ...m, heros: { ...m.heros, dead: true } })) } : c)) }), sous(de));
  };
  const bandes = (o: PartieAuGroupe) => etat(o).compagnies.filter((c) => c.faction === BELLIGERANTE).map((c) => [c.reserve.length, c.effectif?.garnison?.[0].nombre ?? 0]);

  it('ils forment une bande où ils se sont dispersés, ses membres pris parmi eux ; les suivants la rejoignent', () => {
    const o = sansMaitre(10);
    tour(o);
    expect([bandes(o), faits(o, 'deserteurs').map((f) => [f.hommes, f.neuve])]).toEqual([[[2, 8]], [[10, true]]]);
    const p = rouverte(o, (s) => ({ tourDeCampagne: { ...s.tourDeCampagne!, disperses: [{ lieu: B as never, hommes: garnison(4) }] } }), sous());
    fermer(p, () => { tour(p); expect([bandes(p), etat(p).tourDeCampagne!.disperses]).toEqual([[[2, 12]], undefined]); });
  });

  it('trop peu pour une bande, ou d’une faction dont les hommes ne désertent pas, ils quittent le jeu', () => {
    const peu = sansMaitre(1), autres = sansMaitre(10, [LIGUE as never]);
    fermer(peu, () => fermer(autres, () => {
      tour(peu); tour(autres);
      expect([bandes(peu), bandes(autres)]).toEqual([[], []]);
    }));
  });

  it('la bande vit de ce qu’elle prend : nulle solde ne lui manque', () => {
    const reglage = { ...sous(), composition: { regles: { 'cout-de-la-guerre': true } } };
    const o = partie({}, { sous: reglage as never, regles: { 'cout-de-la-guerre': true } });
    const id = poserSous(o, 'Bande', ['p'], D, BELLIGERANTE, 'conquerants');
    const p = rouverte(o, (s) => ({ compagnies: s.compagnies.map((c) => (c.id === id ? { ...c, effectif: garnison(10) as never } : c)) }), reglage as never);
    fermer(p, () => {
      for (let i = 0; i < 4; i++) tour(p);
      expect([faits(p, 'solde'), faits(p, 'troupe-partie')]).toEqual([[], []]);
    });
  });
});
