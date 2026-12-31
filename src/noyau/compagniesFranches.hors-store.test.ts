/**
 * LES COMPAGNIES DE MERCENAIRES (MyEdO/game#7860) : ce que coûte de les louer, pour qui elles se battent, ce qui les fait changer de camp, et comment un
 * héros en prend la tête. AA 19 l.11, AA 21 l.5, l.35-39 ; AU2 55 l.83
 */
import { describe, expect, it } from 'vitest';
import type { PartieAuGroupe } from '../hote/partie';
import { auSiege } from '../hote/geste.testkit';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { minutesParSemaine } from '../engine/clock';
import { GUILDE, LIGUE, LIVRE_DES_FACTIONS } from '../engine/factionsDeTest.testkit';
import { nombreDHommes } from '../engine/effectifs';
import { fromBrass, toBrass } from '../engine/money';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { poserLesDes } from '../engine/desDesTests.testkit';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { fermer, faits, garnison, groupeDe, noms, partie, rouverteAuLieu, SEMAINE, sousLesFactionsDeTest, tour } from '../bancDeLaGarde.testkit';
import { heros } from './herosDeRencontre.testkit';
import { accordEntre, deLaCompagnie, deLaFaction } from './accords';
import { lesDesA } from './battleRng.testkit';
import { draineCascade } from './cascade.testkit';
import { prixDuChef, refusDeTraiter } from './chefs';
import { refusEnversUneFranche, type GesteEnversUneFranche } from './compagniesFranches';
import { compagnieParId, employeurDuGroupe } from './compagnies';
import type { Compagnie, Jeu } from './etat';
import { prixDeLEngagement } from './franches';
import { lieuEnVue } from './lieuEnVue';
import { semaineDesEpees } from './soldeDesTroupes';
import { ordreDeLIA } from './tourDeCampagne/forces';
import { A, B, CONQUERANTS, D, E, jouerLesOps, ordonnerAuSiege, poserSous, REGLES } from './tourDeCampagne.testkit';
import { catalogueDu } from '../engine/catalogueDu';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

const [LA_GUILDE, LA_LIGUE] = LIVRE_DES_FACTIONS['factions.json'];
sousLesFactionsDeTest([{ ...LA_GUILDE, traite: 'mariages', captifs: 'rancon' }, { ...LA_LIGUE, traite: 'accords', captifs: 'enrolement' }]);

/** Un tour d'une semaine, et une compagnie qui prend un apothicaire en plus de ses soldats. */
const TOURS = { ...SEMAINE, profilsDeCompagnie: { ...SEMAINE.profilsDeCompagnie, chiens: { ...CONQUERANTS, effectif: 3, accueille: ['apothicaire' as never], recrues: Array.from({ length: 3 }, () => CONQUERANTS.recrues[0]) } } };
const etat = (o: PartieAuGroupe) => { const s = o.partie.etat(); return { ...s, catalogue: catalogueDu(s) }; };

interface Chiens {
  /** Qui les paie ; absente : ils sont libres. */
  chez?: string; lieu?: string; hommes?: number; or?: number; semaines?: number; loyaute?: number; faction?: string; tenants?: Record<string, string | null>; patch?: (c: Compagnie, s: Jeu) => Partial<Compagnie>;
  profil?: string; regles?: Record<string, boolean>; garnisons?: Record<string, ReturnType<typeof garnison>>;
}
/** Le groupe en A, le meneur riche de `or` couronnes et d'un mois de vivres, et des mercenaires, `c0` à leur tête, à son lieu ou à `lieu`. */
function avecDesChiens({ chez, lieu = A, hommes = 10, or = 200, semaines = 4, loyaute, faction, tenants = {}, patch, regles, profil = 'chiens', garnisons = { [D]: garnison(5) } }: Chiens = {}) {
  const o = partie(garnisons, { sous: TOURS, tenants: tenants as never, regles: { ...REGLES, ...regles }, party: [withBourseMoney(heros('meneur', 40, Array.from({ length: 30 }, () => 'ration'), { career: 'apothicaire' as never, careerLevel: 1 }), fromBrass(or * 240), idsDeTest)] });
  jouerLesOps(o, { op: 'deplacerCompagnie', compagnie: { id: groupeDe(o) }, vers: { lieu: { id: A } } } as never, ...(faction ? [{ op: 'changerDeFaction', compagnie: { id: groupeDe(o) }, faction: { id: faction } } as never] : []));
  const id = poserSous(o, 'Chiens', noms(3, 'c'), lieu, chez ?? null, profil);
  const r = rouverteAuLieu(o, (s) => {
    const semaine = minutesParSemaine(catalogueDuProcessus());
    return { compagnies: s.compagnies.map((c) => (c.id !== id ? c : {
      ...c, effectif: garnison(hommes), franche: { capitaine: 'c0', depuis: s.gameTime, ...(chez ? { jusqua: s.gameTime + semaines * semaine } : {}) },
      ...(loyaute === undefined ? {} : { chef: { membre: 'c0', vie: { caractere: 'interet', jauges: { 'loyaute-d-un-chef': { score: loyaute, depuis: s.gameTime } } } } as never }),
      ...patch?.(c, s),
    })) };
  }, TOURS);
  return { o: r, id };
}
const chiens = (o: PartieAuGroupe, id: string) => compagnieParId(etat(o), id)!;
const suites = (o: PartieAuGroupe) => faits(o, 'franche').map((f) => f.suite);
const refus = (o: PartieAuGroupe, id: string, geste: GesteEnversUneFranche) => refusEnversUneFranche(etat(o), groupeDe(o), id, geste)?.motif ?? null;
const traiter = (o: PartieAuGroupe, id: string, geste: GesteEnversUneFranche) => auSiege(o, 'traiterAvecUneFranche', [groupeDe(o), id, geste]).issue;
const bourse = (o: PartieAuGroupe) => etat(o).party.reduce((n, h) => n + toBrass(bourseOf(h)), 0);
const rejoindre = (o: PartieAuGroupe, id: string) => auSiege(o, 'fenetreChoisir', ['ecranDuLieu', 'rejoindre', id]);
const duChef = (o: PartieAuGroupe, id: string) => lieuEnVue(o.partie.etat())!.compagnies.find((c) => c.id === id)?.gestes.map((g) => g.id) ?? [];

describe('louer une compagnie entière', () => {
  it('elle vient avec son capitaine et ses hommes, une semaine d’avance, puis se paie de la bourse de qui l’emploie', () => {
    const { o, id } = avecDesChiens();
    fermer(o, () => {
      const [avant, semaine] = [bourse(o), toBrass(semaineDesEpees(etat(o), id))];
      expect([refus(o, id, 'engager'), toBrass(prixDeLEngagement(etat(o), groupeDe(o), chiens(o, id))) >= semaine, duChef(o, id)]).toEqual([null, true, expect.arrayContaining(['engager'])]);
      const prix = toBrass(prixDeLEngagement(etat(o), groupeDe(o), chiens(o, id)));
      expect(traiter(o, id, 'engager')).toBe('appliquee');
      expect([chiens(o, id).sert, nombreDHommes(chiens(o, id).effectif), avant - bourse(o), suites(o), refus(o, id, 'engager')]).toEqual([groupeDe(o), 10, prix, ['engagee'], 'contratEnCours']);
      const signe = bourse(o);
      tour(o, groupeDe(o));
      expect(signe - bourse(o)).toBeGreaterThanOrEqual(semaine);
      expect(chiens(o, id).solde).toBeUndefined();
    });
  });

  it('la licence double l’avance chez un seigneur, et il la refuse à ses ennemis', () => {
    const [chezLui, ennemi] = [avecDesChiens(), avecDesChiens({ faction: LIGUE })];
    fermer(chezLui.o, () => fermer(ennemi.o, () => {
      const s = etat(chezLui.o);
      expect(toBrass(prixDeLEngagement(s, groupeDe(chezLui.o), chiens(chezLui.o, chezLui.id)))).toBe(2 * toBrass(semaineDesEpees(s, chezLui.id)));
      expect([refus(chezLui.o, chezLui.id, 'engager'), refus(ennemi.o, ennemi.id, 'engager')]).toEqual([null, 'licenceRefusee']);
    }));
  });

  it('ni sans argent, ni ailleurs, ni sous la règle éteinte, ni déjà louée', () => {
    const cas = [avecDesChiens({ or: 0 }), avecDesChiens({ lieu: B }), avecDesChiens({ regles: { 'compagnies-franches': false } }), avecDesChiens({ chez: GUILDE })];
    const vus = cas.map(({ o, id }) => fermer(o, () => refus(o, id, 'engager')));
    expect(vus.slice(1)).toEqual(['sansInterlocuteur', 'regleEteinte', 'dejaLouee']);
    expect(vus[0]).not.toBeNull();
  });

  it('elle marche avec son employeur', () => {
    const { o, id } = avecDesChiens();
    fermer(o, () => {
      traiter(o, id, 'engager');
      expect(ordonnerAuSiege(o, groupeDe(o), { verbe: 'deplacer', route: 'route-0', vers: { lieu: B }, mode: 'pied' } as never).issue).toBe('appliquee');
      expect(ordreDeLIA(etat(o), id).ordre).toMatchObject({ verbe: 'deplacer', vers: { lieu: B } });
      tour(o);
      expect(chiens(o, id).position).toEqual({ lieu: B });
    });
  });
});

describe('la bourse la plus remplie', () => {
  it('sans solde, elle ne se disperse pas : elle passe à l’ennemi avec ses hommes', () => {
    const { o, id } = avecDesChiens({ faction: GUILDE, tenants: { [E]: LIGUE }, garnisons: { [E]: garnison(6) } });
    traiter(o, id, 'engager');
    const vide = rouverteAuLieu(o, (s) => ({ party: s.party.map((h) => withBourseMoney({ ...h, items: [] }, fromBrass(0), idsDeTest)) }), TOURS);
    fermer(vide, () => {
      lesDesA(5, 100, () => { tour(vide, groupeDe(vide)); tour(vide, groupeDe(vide)); });
      const c = chiens(vide, id);
      expect([c.sert, c.faction, nombreDHommes(c.effectif), faits(vide, 'troupe-partie')]).toEqual([undefined, LIGUE, 10, []]);
    });
  });

  it('un joueur l’enlève à qui la paie, si son capitaine est à vendre, sans être d’aucun camp', () => {
    const [aVendre, loyal] = [avecDesChiens({ chez: LIGUE, loyaute: 25 }), avecDesChiens({ chez: LIGUE, loyaute: 60 })];
    fermer(aVendre.o, () => fermer(loyal.o, () => {
      const { o, id } = aVendre;
      expect([refusDeTraiter(etat(o), groupeDe(o), id, 'debaucher')?.motif ?? null, refusDeTraiter(etat(loyal.o), groupeDe(loyal.o), loyal.id, 'debaucher')?.motif]).toEqual([null, 'chefLoyal']);
      expect([duChef(o, id).includes('debaucher'), duChef(loyal.o, loyal.id).includes('debaucher')]).toEqual([true, false]);
      const [avant, prix] = [bourse(o), toBrass(prixDuChef(etat(o), { compagnie: id }))];
      expect(auSiege(o, 'traiterAvecLeChef', [groupeDe(o), id, 'debaucher']).issue).toBe('appliquee');
      const c = chiens(o, id);
      expect([c.sert, c.faction, nombreDHommes(c.effectif), avant - bourse(o), c.chef?.vie.jauges]).toEqual([groupeDe(o), undefined, 10, prix, undefined]);
      expect(c.franche?.jusqua).toBeGreaterThan(etat(o).gameTime);
    }));
  });

  it('une faction qui a une rivale engage celle qui reste libre deux semaines', () => {
    const { o, id } = avecDesChiens({ tenants: { [E]: LIGUE }, garnisons: { [B]: garnison(5), [E]: garnison(6) } });
    fermer(o, () => {
      tour(o, groupeDe(o));
      expect(chiens(o, id).faction).toBeUndefined();
      tour(o, groupeDe(o)); tour(o, groupeDe(o));
      expect([chiens(o, id).faction, chiens(o, id).sert, suites(o)]).toEqual([GUILDE, undefined, ['engagee']]);
    });
  });

  it('un contrat fini, qui a une rivale le reprend ; sinon elle est libre, et reste où elle est', () => {
    const [guerre, paix] = [LIGUE, undefined].map((voisin) => avecDesChiens({ chez: GUILDE, semaines: 1, garnisons: { [B]: garnison(5), ...(voisin ? { [E]: garnison(6) } : {}) }, tenants: { [E]: voisin ?? null } }));
    fermer(guerre.o, () => fermer(paix.o, () => {
      for (const { o } of [guerre, paix]) tour(o, groupeDe(o));
      expect([guerre, paix].map(({ o, id }) => [chiens(o, id).faction, chiens(o, id).franche!.jusqua !== undefined])).toEqual([[GUILDE, true], [undefined, false]]);
    }));
  });
});

describe('prendre la tête', () => {
  /** Le groupe dans la compagnie, louée à la guilde, depuis `semaines`. */
  const enService = (semaines: number, patch: (c: Compagnie, s: Jeu) => Partial<Compagnie> = () => ({})) => {
    const { o, id } = avecDesChiens({ chez: GUILDE });
    rejoindre(o, id);
    return { id, o: rouverteAuLieu(o, (s) => ({ compagnies: s.compagnies.map((c) => {
      if (c.id !== id) return c;
      const franche = { ...c.franche!, depuis: c.franche!.depuis - semaines * minutesParSemaine(catalogueDuProcessus()), rejointe: s.gameTime - semaines * minutesParSemaine(catalogueDuProcessus()) };
      return { ...c, franche, ...patch({ ...c, franche }, s) };
    }) }), TOURS) };
  };
  const sansCapitaine = (c: Compagnie): Partial<Compagnie> => ({ reserve: c.reserve.map((m) => ({ ...m, heros: { ...m.heros, ...(m.heros.id === 'c0' ? { dead: true } : { important: false }) } })) });

  it('le capitaine mort, un Test de Commandement donne la compagnie au groupe : ses hommes, son nom et son contrat', () => {
    const { o, id } = enService(1, sansCapitaine);
    fermer(o, () => {
      expect([employeurDuGroupe(etat(o))?.id, refus(o, id, 'succeder'), refus(o, id, 'defier')]).toEqual([id, null, 'sansInterlocuteur']);
      expect(duChef(o, id)).toContain('succeder');
      lesDesA(5, 1, () => { traiter(o, id, 'succeder'); draineCascade(() => o.partie.etat()); });
      const s = etat(o);
      const moi = compagnieParId(s, groupeDe(o))!;
      expect([compagnieParId(s, id), moi.label, nombreDHommes(moi.effectif), moi.reserve.map((m) => m.heros.id).sort(), s.party.map((h) => h.id), employeurDuGroupe(s)]).toEqual([undefined, 'Chiens', 10, ['c1', 'c2'], ['meneur'], undefined]);
      expect(moi.reserve.filter((m) => m.heros.important === false), 'les hommes du joueur ne sont pas des figurants (MyEdO/game#5979)').toEqual([]);
      expect(accordEntre(s, deLaCompagnie(groupeDe(o)), deLaFaction(GUILDE as never))?.nature.id).toBe('contrat');
    });
  });

  it('raté, les anciens nomment l’un d’eux', () => {
    const { o, id } = enService(1, sansCapitaine);
    fermer(o, () => {
      lesDesA(5, 100, () => { traiter(o, id, 'succeder'); draineCascade(() => o.partie.etat()); });
      expect([chiens(o, id).franche?.capitaine, refus(o, id, 'succeder'), employeurDuGroupe(etat(o))?.id]).toEqual(['c1', 'capitaineEnPlace', id]);
    });
  });

  it('on défie le capitaine après quatre semaines ; on gagne tout, ou elle vous chasse', () => {
    const [jeune, ancien] = [enService(3), enService(4)];
    fermer(jeune.o, () => fermer(ancien.o, () => {
      expect([refus(jeune.o, jeune.id, 'defier'), refus(ancien.o, ancien.id, 'defier')]).toEqual(['serviceTropCourt', null]);
      const { o, id } = ancien;
      traiter(o, id, 'defier');
      draineCascade(() => o.partie.etat());
      const pris = compagnieParId(etat(o), id) === undefined;
      expect([employeurDuGroupe(etat(o)), etat(o).party.map((h) => h.id), suites(o)]).toEqual([undefined, ['meneur'], [pris ? 'tete' : 'chasse']]);
      expect(nombreDHommes(compagnieParId(etat(o), pris ? groupeDe(o) : id)!.effectif)).toBe(10);
    }));
  });

  it.each([[1, 'tete'], [99, 'chasse']] as const)('sous les Vapeurs, le défiant passe un Calme au dé %i, le capitaine aucun : %s (VDM 75 l.211)', (calme, suite) => {
    const { o: enPaix, id } = enService(4);
    const o = rouverteAuLieu(enPaix, ({ compagnies }) => {
      for (const { heros: h } of compagnies.flatMap((c) => c.reserve)) applyOps(h, [{ op: 'testDAgir', tests: [{ skill: { id: 'calme' }, difficulty: 'accessible' }], avantUnTest: { sauf: ['calme'] } } as GameOp], { idNeuf: idsDeTest, auteurId: null });
      return { compagnies };
    }, TOURS);
    fermer(o, () => {
      const jets = poserLesDes({ 'corps-a-corps': [1, 11], calme });
      traiter(o, id, 'defier');
      draineCascade(() => o.partie.etat());
      expect([jets, suites(o)]).toEqual([['corps-a-corps', 'calme', 'corps-a-corps'], [suite]]);
    });
  });
});
