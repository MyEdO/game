/**
 * CE QUE RAPPORTE UN LIEU TENU (`MapPlace.rapporte`, MyEdO/game#7431) : à chaque clôture du tour de campagne, chaque lieu
 * joue son Flow une fois, dans l'ordre de la carte, sous le membre debout de moindre Corruption d'une compagnie de son
 * tenant, présente ou non ; un Flow qui rend la main n'en saute aucun autre.
 *
 * Carte et scènes CONSTRUITES (`tourDeCampagne.testkit.ts`) ; factions de fixture (`factionsDeTest.testkit.ts`).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ouvrirLeLancement, type PartieAuGroupe } from '../hote/partie';
import { rouverteChangee } from '../hote/sauvegardes.testkit';
import { choisirSansJoueur, rencontreParReprise } from '../hote/rencontre';
import { rencontreDuMonde } from '../hote/tour';
import { jusquAuBout } from '../lib/jusquAuBout';
import { bibliothequeDeLHote, remplacerLaBibliotheque } from '../hote/catalogue';
import { redigerLEntree } from '../hote/journal';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { GUILDE, LIGUE, LIVRE_DES_FACTIONS } from '../engine/factionsDeTest.testkit';
import { bourseBrass } from '../engine/bourse';
import { fromBrass } from '../engine/money';
import { flowFromEffects, testFlow } from './monde/flow';
import { lancementDuProjet } from './lancementDeScenario';
import { emptyNarratif } from './monde/campaignNarratif';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { jeuBranche } from './branchement';
import { effectifDeLaCompagnie } from './compagnies';
import { tenantDe } from '../engine/factions';
import { expositionEnJeu } from './corruptionFlow';
import { jetsEnVue } from './jetsEnVue';
import { ecrireActeur } from './monde/combatants';
import { heros } from './herosDeRencontre.testkit';
import type { Effect, FlowDeScene } from '../data/schemas/defs-scenes/effets';
import type { Combatant } from '../engine/types';
import type { MapPlace } from './worldMap';
import { A, B, C, D, E, ENTREES, JEU, LIEUX, carte, faitsDuTour, jouerLesOps, ordonnerAuSiege, poserSous, sceneDu } from './tourDeCampagne.testkit';
import { resoudreAuSiege } from '../tourAuSiege.testkit';
import { corruptionDue, draineJusquALaCorruption, corruptionsDues, poserLeDeDeCorruption } from './corruptionDue.testkit';
import { testOuvert } from './testDeScene.testkit';

let bibliotheque: ReturnType<typeof bibliothequeDeLHote>;
beforeAll(() => {
  bibliotheque = bibliothequeDeLHote();
  remplacerLaBibliotheque({ ...BIBLIOTHEQUE, ...LIVRE_DES_FACTIONS } as never);
});
afterAll(() => remplacerLaBibliotheque(bibliotheque));

const SOUS = 240;
const or: Effect = { type: 'ops', on: 'heros', ops: [{ op: 'money', montant: { brass: SOUS } }] };
const MALEPIERRE = 'malepierre-brute';
const eclat: Effect = { type: 'ops', on: 'heros', ops: [{ op: 'giveTrapping', objet: { id: MALEPIERRE } }] } as never;
const exposition: Effect = { type: 'corruptionExposure', niveau: 'majeure', nature: 'physique' };
const PAIE = flowFromEffects([or]);
const EPREUVE = testFlow({ characteristic: 'force', difficulty: 'intermediaire', label: 'Relever la caisse' }, PAIE, PAIE);

type Lieu = (typeof LIEUX)[number];
/** La carte du tour, chaque lieu de `lieux` à sa faction et à ce qu'il rapporte, les autres sans tenant. */
const carteQuiRapporte = (lieux: Partial<Record<Lieu, { faction: string; rapporte: FlowDeScene }>>) => {
  const c = carte();
  return { ...c, places: c.places.map(({ tenant: _tenant, ...p }): MapPlace => {
    const tenu = lieux[p.id];
    return tenu ? { ...p, tenant: { faction: { id: tenu.faction as never } }, rapporte: tenu.rapporte } : p;
  }) };
};

const lancer = (lieux: Parameters<typeof carteQuiRapporte>[0], party: Combatant[] = []): PartieAuGroupe => {
  const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
  return ouvrirLeLancement({ ...ENTREES, cadence: 'manuel' }, JEU, () => lancementDuProjet({ scenes, worldMap: carteQuiRapporte(lieux), narratif: emptyNarratif() }, party, scenes[0].id, null), () => {});
};

const membres = (o: PartieAuGroupe, id: string) => effectifDeLaCompagnie(o.partie.etat(), id);
const membre = (o: PartieAuGroupe, id: string, qui: string) => membres(o, id).find((h) => h.id === qui)!;
const fortune = (o: PartieAuGroupe, id: string) => membres(o, id).map((h) => bourseBrass(h));
const gains = (o: PartieAuGroupe, id: string, avant: readonly number[]) => fortune(o, id).map((n, i) => n - avant[i]);
const rapports = (o: PartieAuGroupe) => faitsDuTour(o).flatMap((f) => (f.genre === 'rapport' ? [[f.numero, f.lieu.id, f.compagnie.id]] : []));
const tour = (o: PartieAuGroupe) => o.partie.etat().tourDeCampagne!.numero;
const changer = (qui: string, par: (h: Combatant) => Combatant) => jeuBranche()!.set((s) => ecrireActeur(s, qui, par));
/** Clôt le tour, les compagnies `tiennent` à leur place. */
const clore = (o: PartieAuGroupe, ...tiennent: string[]) => {
  for (const id of tiennent) expect(ordonnerAuSiege(o, id, { verbe: 'tenir' }).issue).toBe('appliquee');
  if (o.partie.etat().party.length && !o.partie.etat().lieuOuvert) o.partie.etat().ouvrirLeLieu();
  resoudreAuSiege(o);
  expect(o.partie.etat().refus ?? null, 'le tour se résout').toBeNull();
};
/** Le groupe du joueur rallié à la guilde. */
const groupeALaGuilde = (o: PartieAuGroupe): string => {
  const id = o.partie.etat().compagnieDuGroupe;
  jouerLesOps(o, { op: 'changerDeFaction', compagnie: { id }, faction: { id: GUILDE } } as never);
  return id;
};

describe('un lieu tenu rapporte à la bande qui le tient (MyEdO/game#7431)', () => {
  it('une bande de l’IA et le groupe, absents de leurs lieux, sont payés une fois par tour, avant la clôture, au journal ; la partie rouverte entre deux tours paie de même', () => {
    let o = lancer({ [B]: { faction: GUILDE, rapporte: PAIE }, [D]: { faction: LIGUE, rapporte: PAIE } }, [heros('meneur', 40, [])]);
    try {
      const groupe = groupeALaGuilde(o);
      const ligue = poserSous(o, 'Ligue', ['l1'], E, LIGUE, undefined);
      const avant = [fortune(o, groupe), fortune(o, ligue)];
      clore(o, groupe, ligue);
      expect(tour(o)).toBe(2);
      expect([gains(o, groupe, avant[0]), gains(o, ligue, avant[1])]).toEqual([[SOUS], [SOUS]]);
      expect(rapports(o), 'dans l’ordre de la carte').toEqual([[1, B, groupe], [1, D, ligue]]);
      expect(faitsDuTour(o).map((f) => f.genre).slice(-3)).toEqual(['rapport', 'rapport', 'cloture']);
      expect(redigerLEntree(o.partie.etat().journal.find((e) => e.sorte === 'tour' && e.fait.genre === 'rapport' && e.fait.lieu.id === D)!)).toBe('Lieu 3 rapporte 1 CO à Ligue.');

      expect(o.partie.etat().pendingLoot?.gold, 'le butin du groupe se montre').toEqual(fromBrass(SOUS));
      o.partie.etat().fenetreFermer('butin');
      o = rouverteChangee(o, (data) => data, JEU);
      expect([gains(o, groupe, avant[0]), gains(o, ligue, avant[1])], 'la save garde la paie').toEqual([[SOUS], [SOUS]]);
      clore(o, groupe, ligue);
      expect([tour(o), gains(o, groupe, avant[0]), gains(o, ligue, avant[1])]).toEqual([3, [2 * SOUS], [2 * SOUS]]);
    } finally {
      o.partie.fermer();
    }
  });

  it('l’objet et l’exposition vont au même héros, le membre debout de moindre Corruption, le premier à égalité ; un membre mort ne compte pas', () => {
    const o = lancer({ [C]: { faction: LIGUE, rapporte: flowFromEffects([eclat, exposition]) } }, [heros('meneur', 40, [])]);
    try {
      const groupe = o.partie.etat().compagnieDuGroupe;
      const ligue = poserSous(o, 'Ligue', ['l1', 'l2', 'l3', 'l4'], E, LIGUE, undefined);
      changer('l1', (h) => ({ ...h, corruption: 0, dead: true }));
      changer('l2', (h) => ({ ...h, corruption: 3 }));
      const eclats = () => membres(o, ligue).map((h) => (h.items ?? []).filter((i) => i.trappingId === MALEPIERRE).length);
      clore(o, groupe, ligue);
      expect(eclats(), 'l’objet à l3').toEqual([0, 0, 1, 0]);
      const { journal } = o.partie.etat();
      const exposes = journal.flatMap((e) => (e.sorte === 'jet' ? [e.camp.nom] : []));
      expect(exposes, 'le Test de l3, joué d’office').toEqual([membre(o, ligue, 'l3').label]);
      expect(corruptionDue(o.partie.etat()), 'aucun héros du joueur exposé').toBeNull();
      expect([membre(o, ligue, 'l2').corruption, membre(o, ligue, 'l4').corruption ?? 0, membre(o, groupe, 'meneur').corruption ?? 0]).toEqual([3, 0, 0]);
    } finally {
      o.partie.fermer();
    }
  });

  it('parmi les compagnies du tenant, celle qui se tient au lieu, sinon la première ; celle sans membre debout ne touche rien', () => {
    const o = lancer({ [B]: { faction: LIGUE, rapporte: PAIE }, [D]: { faction: LIGUE, rapporte: PAIE }, [A]: { faction: GUILDE, rapporte: PAIE } });
    try {
      const premiere = poserSous(o, 'Première', ['p1'], E, LIGUE, undefined);
      const surPlace = poserSous(o, 'Sur place', ['s1'], D, LIGUE, undefined);
      const tombee = poserSous(o, 'Tombée', ['t1'], A, GUILDE, undefined);
      changer('t1', (h) => ({ ...h, dead: true }));
      clore(o, premiere, surPlace);
      expect(rapports(o)).toEqual([[1, B, premiere], [1, D, surPlace]]);
      expect(fortune(o, tombee)).toEqual([bourseBrass(membre(o, tombee, 't1'))]);
      expect(tour(o)).toBe(2);
    } finally {
      o.partie.fermer();
    }
  });

  it('le Test d’un héros du joueur attend son jet : ni lieu sauté ni payé deux fois, puis le tour se clôt', () => {
    const o = lancer({ [A]: { faction: GUILDE, rapporte: EPREUVE }, [B]: { faction: LIGUE, rapporte: PAIE }, [D]: { faction: GUILDE, rapporte: EPREUVE } }, [heros('meneur', 40, [])]);
    try {
      const groupe = groupeALaGuilde(o);
      const ligue = poserSous(o, 'Ligue', ['l1'], E, LIGUE, undefined);
      const avant = [fortune(o, groupe), fortune(o, ligue)];
      clore(o, groupe, ligue);
      expect(testOuvert(o.partie.etat())?.actorId).toBe('meneur');
      expect([tour(o), rapports(o).length, gains(o, ligue, avant[1])], 'le lieu suivant attend, et rien n’est dit avant le jet').toEqual([1, 0, [0]]);
      draineCascade(() => o.partie.etat());
      expect([tour(o), gains(o, groupe, avant[0]), gains(o, ligue, avant[1])]).toEqual([2, [2 * SOUS], [SOUS]]);
      expect(rapports(o)).toEqual([[1, A, groupe], [1, B, ligue], [1, D, groupe]]);
      expect(faitsDuTour(o).filter((f) => f.genre === 'cloture')).toHaveLength(1);
    } finally {
      o.partie.fermer();
    }
  });

  it('l’exposition d’un réserviste du groupe ouvre sa fenêtre, et son jet lui donne ses Points', () => {
    const o = lancer({ [B]: { faction: GUILDE, rapporte: flowFromEffects([{ type: 'corruptionExposure', niveau: 'majeure', nature: 'physique' }]) } }, [heros('meneur', 40, [])]);
    try {
      const groupe = groupeALaGuilde(o);
      jeuBranche()!.set((s) => ({ compagnies: s.compagnies.map((c) => (c.id === groupe ? { ...c, reserve: [...c.reserve, { heros: heros('renfort', 40, []), lieu: null }] } : c)) }));
      changer('meneur', (h) => ({ ...h, corruption: 2 }));
      clore(o, groupe);
      draineJusquALaCorruption(o.partie.etat); // LDB 09 l.552 : le camp du renfort
      const etat = () => o.partie.etat();
      expect(corruptionDue(etat())).toMatchObject({ heroId: 'renfort', niveau: 'majeure' });
      expect(expositionEnJeu(etat())?.origine, 'le lieu qui expose se nomme').toBe(etat().worldMap!.places.find((p) => p.id === B)!.label);
      expect(jetsEnVue(etat()).find((j) => j.flux === 'cascadeEnBande')?.lignes, 'la cible du jet s’annonce').toMatchObject([{ genre: 'test', cible: expect.any(Number) }]);
      etat().jetLancer('cascadeEnBande', corruptionDue(etat())!.heroId);
      poserLeDeDeCorruption({ getState: etat, setState: (x) => jeuBranche()!.set(x) }, { roll: 99, target: 40, sl: -5, success: false });
      etat().jetValider('cascade');
      expect([membre(o, groupe, 'renfort').corruption, membre(o, groupe, 'meneur').corruption]).toEqual([expect.any(Number), 2]);
      expect(membre(o, groupe, 'renfort').corruption).toBeGreaterThan(0);
    } finally {
      o.partie.fermer();
    }
  });

  it('au groupe, l’exposition déjà due à un héros compte : trois lieux exposent deux héros', () => {
    const expose = flowFromEffects([exposition]);
    const o = lancer({ [A]: { faction: GUILDE, rapporte: expose }, [B]: { faction: GUILDE, rapporte: expose }, [C]: { faction: GUILDE, rapporte: expose } }, [heros('meneur', 40, []), heros('second', 40, [])]);
    try {
      const groupe = groupeALaGuilde(o);
      changer('second', (h) => ({ ...h, corruption: 1 }));
      clore(o, groupe);
      expect(corruptionsDues(o.partie.etat()).map((p) => p?.heroId), 'à 0, puis 3 contre 1, puis 3 contre 4').toEqual(['meneur', 'second', 'meneur']);
    } finally {
      o.partie.fermer();
    }
  });

  it.each([
    ['un choix', { kind: 'choix', invite: 'Vendre ?', options: [{ id: 'oui', label: 'Oui', flow: PAIE }, { id: 'non', label: 'Non', flow: PAIE }] }],
    ['des volontaires', { kind: 'effet', effet: { ...or, on: { volontaires: 'Qui garde la caisse ?' } } }],
  ] as [string, FlowDeScene][])('deux lieux à même question, %s : chacune se pose et se paie', (_nom, rapporte) => {
    const o = lancer({ [A]: { faction: GUILDE, rapporte }, [B]: { faction: GUILDE, rapporte } }, [heros('meneur', 40, [])]);
    try {
      const groupe = groupeALaGuilde(o);
      const avant = fortune(o, groupe);
      clore(o, groupe);
      for (const lieux of [0, 1]) {
        expect([tour(o), rapports(o).length]).toEqual([1, lieux]);
        avanceEtapeCascade(() => o.partie.etat(), undefined, () => 'oui');
      }
      expect([tour(o), gains(o, groupe, avant)]).toEqual([2, [2 * SOUS]]);
    } finally {
      o.partie.fermer();
    }
  });

  it('la partie sauvée et rouverte en pleine clôture, avant le premier jet puis après chaque étape, ne saute ni ne paie deux fois aucun lieu', () => {
    let o = lancer({ [A]: { faction: GUILDE, rapporte: EPREUVE }, [B]: { faction: LIGUE, rapporte: EPREUVE }, [C]: { faction: GUILDE, rapporte: PAIE }, [D]: { faction: GUILDE, rapporte: EPREUVE } }, [heros('meneur', 40, [])]);
    try {
      const groupe = groupeALaGuilde(o);
      const ligue = poserSous(o, 'Ligue', ['l1'], E, LIGUE, undefined);
      const avant = [fortune(o, groupe), fortune(o, ligue)];
      clore(o, groupe, ligue);
      const vus: number[] = [];
      while (o.partie.etat().pendingCascade) {
        o = rouverteChangee(o, (data) => data, JEU);
        expect([tour(o), testOuvert(o.partie.etat())?.actorId], 'le jet attend encore').toEqual([1, 'meneur']);
        vus.push(rapports(o).length);
        avanceEtapeCascade(() => o.partie.etat());
      }
      o = rouverteChangee(o, (data) => data, JEU);
      expect(vus, 'A attend, puis D').toEqual([0, 3]);
      expect(rapports(o)).toEqual([[1, A, groupe], [1, B, ligue], [1, C, groupe], [1, D, groupe]]);
      expect([tour(o), gains(o, groupe, avant[0]), gains(o, ligue, avant[1])]).toEqual([2, [3 * SOUS], [SOUS]]);
      expect(faitsDuTour(o).filter((f) => f.genre === 'cloture')).toHaveLength(1);
    } finally {
      o.partie.fermer();
    }
  });

  it('une rencontre de lieu jouée puis rendue avant la clôture : le nouveau tenant est payé, une fois', () => {
    const o = lancer({ [D]: { faction: LIGUE, rapporte: PAIE } });
    try {
      const guilde = poserSous(o, 'Guilde', ['g1', 'g2', 'g3', 'g4'], D, GUILDE, undefined);
      const ligue = poserSous(o, 'Ligue', ['l1'], D, LIGUE, undefined);
      const avant = [fortune(o, guilde), fortune(o, ligue)];
      clore(o, guilde, ligue);
      expect(rapports(o), 'rien avant l’issue').toEqual([]);
      jusquAuBout(rencontreDuMonde(o, JEU, (derivee, recus) => rencontreParReprise(derivee, recus, { choisir: choisirSansJoueur })));
      expect(tenantDe(o.partie.etat(), { lieu: D })).toEqual({ faction: { id: GUILDE } });
      expect(faitsDuTour(o).map((f) => f.genre).slice(-5)).toEqual(['issue', 'prisonniers', 'prise', 'rapport', 'cloture']);
      expect([tour(o), rapports(o)]).toEqual([2, [[1, D, guilde]]]);
      expect([gains(o, guilde, avant[0]).reduce((n, g) => n + g), gains(o, ligue, avant[1])], 'la ligue, prise, ne gagne rien').toEqual([SOUS, []]);
    } finally {
      o.partie.fermer();
    }
  });
});
