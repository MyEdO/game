import { kmDeLaRoute } from '../noyau/mesureDesRoutes';
import { garanti } from '../lib/garanti';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { refDeRegle } from '../engine/reglesChiffrees';
import { describe, it, expect, onTestFinished, vi } from 'vitest';
import { nouvelEntete, ouvrirLaPartie } from './partieDeTest';
import { apparenceDuCombattant, entitesConnues, combattantsTries } from './figurinesEnVue';
import { champDuClic, clicDuCombattant, occupantsEnVue, projeter, terrainEnVue} from './projection';
import { PROJECTION_SANS_BORNE, type EtatPourLaProjection } from './formesDeLaProjection';
import { type Scene } from '../noyau/monde/scene';
import { placeCombatant } from '../noyau/monde/spawn';
import { armeDeTest } from '../engine/objetsDeTest.testkit';
import { CLIC_DU_CHAMP } from '../noyau/index';
import { porteurDObjetDeCampagne } from '../scenes/fixtures/objetDeCampagne.testkit';
import { voileDuLieu } from '../noyau/meteoDuLieu';
import { cibleImposee } from '../noyau/refusDuTour';
import type { Combatant } from '../engine/types';
import { createHero } from '../engine/character';
import { applyOps } from '../engine/ops';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { testValue } from '../engine/skills';
import { poserLEtat } from '../engine/poseDesEtats';
import { catalogueDuBanc, ouvrirLeBanc } from '../noyau/banc.testkit';
import { donnerUnTourNeuf, heroDuDuel, ouvrirLeDuel } from '../noyau/combatDeTest.testkit';
import { COUR, courDeFerme } from '../scenes/fixtures/plans.testkit';
import { bibliothequeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDu } from '../engine/catalogueDu';
import { contenu as contenuDuCommun } from '../scenes/fixtures/contenuDuCommun';
import { applyEffects } from '../noyau/effets/effets';
import { imposerLesD100 } from '../noyau/battleRng.testkit';
import { voyageEnVue } from '../noyau/voyageEnVue';
import { recitEnVue } from '../noyau/recitEnVue';
import { reposEnVue } from '../noyau/reposEnVue';
import { conversationEnVue, ouvrirDialogue } from '../noyau/dialogue';
import type { Dialogue } from '../noyau/monde/scene';
import { fixtureText } from '../i18n/fixtureText';
import { carteEnVue } from '../noyau/carteEnVue';
import { interludeEnVue } from '../noyau/interludeEnVue';
import { bancDeLInterlude } from '../noyau/interlude.testkit';
import { dayPhase, toDate } from '../engine/clock';
import { scenario as fluvial } from '../scenes/test-scenarios/15-commerce-fluvial';
import { testScene } from '../scenes/scene.testkit';
import { relaisCouvert } from '../scenes/fixtures/volumes.testkit';
import { catalogueDeLaPartie } from './contenu';
import { formeDuCombattant, porteeDuCombattant } from '../noyau/apparence/combattant';
import { avecLaPosition } from '../noyau/compagnies';
import { corruptionDue } from '../noyau/corruptionDue.testkit';
import { COND } from '../engine/etatsNommes';
import { emptyScene } from '../noyau/monde/sceneNeuve';

const CAT = catalogueDuBanc();

const CATALOGUE = catalogueDeLaPartie([]);

describe('projection d’un objet de campagne', () => {
  it('publie l’apparence de naissance, tenue en main, sur l’actif et dans la liste des combattants', () => {
    const { partie } = ouvrirLaPartie(CATALOGUE, contenuDuCommun, nouvelEntete(CATALOGUE, 'dome', { graine: 7 }), () => {});
    try {
      const base = partie.etat();
      const { hero, narratif, candidats } = porteurDObjetDeCampagne(idsDeTest, 'hache_naine', {}, CAT);
      const ancien = base.battle!.combatants.find((c) => c.camp === 'groupe')!;
      hero.id = ancien.id;
      hero.pos = ancien.pos;
      const etat = {
        ...base, campaignNarratif: narratif,
        party: base.party.map((c) => c.id === hero.id ? hero : c),
        battle: {
          ...base.battle!,
          combatants: base.battle!.combatants.map((c) => c.id === hero.id ? hero : c),
          order: [hero.id, ...base.battle!.order.filter((id) => id !== hero.id)], turn: 0,
        },
      };
      const vue = projeter(etat, 0, 0, { autres: 100, offres: 100, cibles: 100, gestes: 100, entites: 100 });
      expect(candidats).toEqual(['hache_naine', 'hache']);
      const tenue = expect.objectContaining({ cle: { champ: 'apparence', id: 'hache_naine', racine: 'hache' }, point: 'main' });
      expect(vue.combat!.actif!.portee?.portees).toContainEqual(tenue);
      expect(vue.combat!.voisins.liste.find((c) => c.id === hero.id)!.portee?.portees).toContainEqual(tenue);
    } finally {
      partie.fermer();
    }
  });
});

describe('projection d’un combattant hors du combat (MyEdO/game#5203)', () => {
  it('sorti vivant de la rencontre, il est projeté hors du combat et sorti ; mort, hors du combat sans être sorti ; Inconscient, hors de combat (`horsDAction`) sans être retiré du combat (#5866)', () => {
    const banc = ouvrirLeBanc({ etat: { party: [createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'ratier', label: 'R', seed: 1 })] } });
    try {
      banc.getState().lancerLaScene(testScene());
      banc.getState().lancerLeCombat('enc-mutants');
      const [fuyard, mort] = banc.getState().battle!.combatants.filter((c) => c.camp === 'ennemis');
      const heros = banc.getState().battle!.combatants.find((c) => c.camp === 'groupe')!;
      banc.setState((s) => ({ battle: { ...s.battle!, combatants: s.battle!.combatants.map((c) => {
        if (c.id === heros.id) {
          const inconscient = structuredClone(c);
          poserLEtat(inconscient, COND.inconscient, 1, CAT, { auteur: null });
          return inconscient;
        }
        return c.id === fuyard!.id ? { ...c, outOfRencontre: true, exitReason: 'fuite' as const } : c.id === mort!.id ? { ...c, dead: true } : c;
      }) } }));
      const vue = projeter(banc.getState(), 0, 0, { autres: 100, offres: 100, cibles: 100, gestes: 100, entites: 100 });
      const pion = (id: string) => vue.combat!.voisins.liste.find((c) => c.id === id) ?? vue.combat!.actif;
      expect([pion(fuyard!.id), pion(mort!.id), pion(heros.id)]).toMatchObject([
        { horsCombat: true, horsDAction: true, sorti: true }, { horsCombat: true, horsDAction: true, sorti: false }, { id: heros.id, horsCombat: false, horsDAction: true, sorti: false },
      ]);
    } finally {
      banc.abandonner();
    }
  });
});

describe('la désignation au clic du champ (#5209)', () => {
  it('chaque combattant posé occupe sa case, hors de combat exclu ; le clic du combattant joue sa case et son id, barre ouverte seulement', () => {
    const banc = ouvrirLeBanc({ etat: { party: [createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'ratier', label: 'R', seed: 1 })] } });
    try {
      banc.getState().lancerLaScene(testScene());
      banc.getState().lancerLeCombat('enc-mutants');
      const [vivant, mort] = banc.getState().battle!.combatants.filter((c) => c.camp === 'ennemis');
      banc.setState((s) => ({ battle: { ...s.battle!, combatants: s.battle!.combatants.map((c) => (c.id === mort!.id ? { ...c, dead: true } : c)) } }));
      const etat = banc.getState();
      const projection = projeter(etat, 0, 0, { autres: 100, offres: 100, cibles: 100, gestes: 100, entites: 100 });
      const occupants = occupantsEnVue(etat, projection);
      const cle = (id: string) => Object.keys(occupants).find((k) => occupants[k] === id);
      const { x, y } = vivant!.pos!;
      expect([cle(vivant!.id), cle(mort!.id)], 'le vivant à sa case, le mort sans case').toEqual([`${x},${y},${vivant!.pos!.z ?? 0}`, undefined]);
      expect(champDuClic(etat, projection), 'le champ ne suit pas la barre de l’actif').toBe(projection.combat!.barre.forme === 'ouverte' ? CLIC_DU_CHAMP : null);
      expect(clicDuCombattant({ projection, champ: CLIC_DU_CHAMP, occupants }, vivant!.id)).toEqual({ type: CLIC_DU_CHAMP, args: [{ x, y }, vivant!.id] });
      expect(clicDuCombattant({ projection, champ: CLIC_DU_CHAMP, occupants }, mort!.id), 'un combattant sans case se clique').toBeNull();
      expect(clicDuCombattant({ projection, champ: null, occupants }, vivant!.id), 'le champ fermé se clique').toBeNull();
      expect(clicDuCombattant({ projection: { combat: null }, champ: CLIC_DU_CHAMP, occupants }, vivant!.id), 'hors combat, le clic désigne un combattant').toBeNull();
    } finally {
      banc.abandonner();
    }
  });
  it('sur la case d’un corps hors d’action, qui s’y tient debout est l’occupant que le clic désigne, quel que soit leur ordre', () => {
    const banc = ouvrirLeBanc({ etat: { party: [createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'ratier', label: 'R', seed: 1 })] } });
    try {
      banc.getState().lancerLaScene(testScene());
      banc.getState().lancerLeCombat('enc-mutants');
      const [debout, aTerre] = banc.getState().battle!.combatants.filter((c) => c.camp === 'ennemis');
      for (const ordre of [[debout!.id, aTerre!.id], [aTerre!.id, debout!.id]]) {
        banc.setState((s) => {
          const parId = new Map(s.battle!.combatants.map((c) => [c.id, c]));
          const couche = { ...parId.get(aTerre!.id)!, pos: { ...debout!.pos! } };
          poserLEtat(couche, COND.inconscient, 1, s.catalogue, { auteur: null });
          parId.set(aTerre!.id, couche);
          const autres = s.battle!.combatants.filter((c) => !ordre.includes(c.id));
          return { battle: { ...s.battle!, combatants: [...autres, ...ordre.map((id) => parId.get(id)!)] } };
        });
        const etat = banc.getState();
        const { x, y, z } = debout!.pos!;
        expect(occupantsEnVue(etat, projeter(etat, 0, 0, PROJECTION_SANS_BORNE))[`${x},${y},${z ?? 0}`], `ordre ${ordre.join(', ')}`).toBe(debout!.id);
      }
    } finally {
      banc.abandonner();
    }
  });
});

describe('projection d’une bête-compagnon (#4804)', () => {
  it('publie le pion du chien du Ratier dans la liste des combattants, dans le camp du groupe, sur sa case', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'ratier', label: 'R', seed: 1 });
    const banc = ouvrirLeBanc({ etat: { party: [hero] } });
    try {
      banc.getState().lancerLaScene(testScene());
      const chien = banc.getState().possessions.find((p) => p.ownerId === hero.id && p.nature === 'bete')!;
      banc.getState().lancerLeCombat('enc-mutants');
      const vue = projeter(banc.getState(), 0, 0, { autres: 100, offres: 100, cibles: 100, gestes: 100, entites: 100 });
      const pion = vue.combat!.voisins.liste.find((c) => c.id === chien.uid);
      const pos = banc.getState().battle!.combatants.find((c) => c.id === chien.uid)!.pos!;
      expect(pion).toMatchObject({ camp: 'groupe', horsCombat: false, pos: [pos.x, pos.y, pos.z ?? 0] });
    } finally {
      banc.abandonner();
    }
  });

  it('publie la forme du corps et la portée de chaque combattant telles que les lisent les lecteurs du noyau (#5410)', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'ratier', label: 'R', seed: 1 });
    const banc = ouvrirLeBanc({ etat: { party: [hero] } });
    try {
      banc.getState().lancerLaScene(testScene());
      banc.getState().lancerLeCombat('enc-mutants');
      const bornes = { autres: 100, offres: 100, cibles: 100, gestes: 100, entites: 100 }, vue = projeter(banc.getState(), 0, 0, bornes);
      const combattants = banc.getState().battle!.combatants.filter((c) => vue.combat!.voisins.liste.some((p) => p.id === c.id));
      expect(combattants.some((c) => formeDuCombattant(c)?.corps)).toBe(true);
      for (const c of combattants) {
        expect(vue.combat!.voisins.liste.find((p) => p.id === c.id), c.id).toMatchObject({ forme: formeDuCombattant(c), portee: porteeDuCombattant(c) });
      }
      const [cavalier, bete] = [combattants.find((c) => c.id === hero.id)!, combattants.find((c) => formeDuCombattant(c)?.corps)!];
      const etat = banc.getState(), enSelle = { ...etat, battle: { ...etat.battle!, combatants: etat.battle!.combatants.map((c) => (c.id === cavalier.id ? { ...c, mountId: bete.id } : c.id === bete.id ? { ...c, riderId: cavalier.id } : c)) } };
      const celui = (v: typeof vue, id: string) => v.combat!.voisins.liste.find((p) => p.id === id)!;
      expect(celui(projeter(enSelle, 0, 0, bornes), cavalier.id).monture, 'la bête chevauchée').toEqual(formeDuCombattant(bete));
      expect(celui(vue, cavalier.id), 'à pied').not.toHaveProperty('monture');
    } finally {
      banc.abandonner();
    }
  });
});

describe('projection des cibles du Tab (`combat.cibles`)', () => {
  it('Frénésie, deux adversaires adjacents : seule la cible imposée est publiée (LDB 21 l.33)', () => {
    const { partie } = ouvrirLaPartie(CATALOGUE, contenuDuCommun, nouvelEntete(CATALOGUE, 'dome', { graine: 7 }), () => {});
    try {
      const base = partie.etat(); // pause de début de Round ouverte : refermée ci-dessous
      const heros = { ...base.battle!.combatants.find((c) => c.camp === 'groupe')!, pos: { x: 6, y: 6 }, engagedWith: [], psychState: [{ type: 'frenesie' }] } as Combatant;
      const modele = base.battle!.combatants.find((c) => c.camp === 'ennemis')!;
      const proche = { ...modele, id: 'adverse-est', label: 'Est', pos: { x: 7, y: 6 }, engagedWith: [] } as Combatant;
      const autre = { ...modele, id: 'adverse-ouest', label: 'Ouest', pos: { x: 5, y: 6 }, engagedWith: [] } as Combatant;
      const combatants = [heros, proche, autre];
      const etat = { ...base, pendingRoundStart: null, battle: { ...base.battle!, combatants, order: combatants.map((c) => c.id), turn: 0, action: null, acted: false, movementUsed: 0, preview: null } };
      const imposee = cibleImposee(etat, () => voileDuLieu(etat, heros), heros, etat.catalogue)!;
      expect([proche.id, autre.id], 'témoin : la Frénésie impose l’un des deux').toContain(imposee.id);
      const vue = projeter(etat, 0, 0, { autres: 100, offres: 100, cibles: 100, gestes: 100, entites: 100 });
      expect(vue.combat!.barre.forme, 'témoin : la barre du tour est ouverte').toBe('ouverte');
      expect(vue.combat!.cibles.liste).toEqual([imposee.id]);
    } finally {
      partie.fermer();
    }
  });
});

describe('projection du verdict propre et de l’opposition', () => {
  const bornes = { autres: Infinity, offres: Infinity, cibles: Infinity, gestes: Infinity, entites: Infinity };

  function heros() {
    return createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Sigmund', seed: 101 });
  }

  it('la Corruption expose le Test simple, puis applique son gain au porteur à l’acquittement', () => {
    onTestFinished(() => { vi.restoreAllMocks(); });
    const h = heros();
    const banc = ouvrirLeBanc({ desFixes: true, etat: { party: [h] } });
    const get = banc.getState;
    const jet = () => projeter(get(), 0, 0, bornes).jets.find((j) => j.flux === 'cascadeEnBande');
    applyEffects(get, banc.setState, [{ type: 'corruptionExposure', niveau: 'mineure', nature: 'physique', heroId: h.id }]);
    const avant = jet()!;
    expect(avant).toMatchObject({ sorte: 'multiple', oppose: null });
    expect(avant.lignes[0]).toMatchObject({
      qui: h.id, id: expect.any(String), etat: 'aJouer', reference: { genre: 'competence', id: 'resistance' }, jet: null,
    });
    imposerLesD100(18);
    get().jetLancer('cascadeEnBande', corruptionDue(get())!.heroId);
    expect(jet()!.lignes[0]).toMatchObject({ id: avant.lignes[0].id, etat: 'revele', jet: { d100: 18 } });
    get().jetImposerLeResultat('cascadeEnBande', 99, corruptionDue(get())!.heroId);
    expect(jet()!.lignes[0]).toMatchObject({ id: avant.lignes[0].id, etat: 'revele', jet: { d100: 99, verdict: 'echec' } });
    expect(get().party[0].corruption ?? 0).toBe(0);
    get().jetValider('cascade');
    expect(get().party[0].corruption).toBe(1);
    expect(jet()).toBeUndefined();
  });

  it('les Dominos contre la salle gardent la victoire de l’opposition distincte du double échec individuel', () => {
    onTestFinished(() => { vi.restoreAllMocks(); });
    const h = heros();
    h.skills = h.skills.filter((s) => s.id !== 'pari');
    h.skills.push({ id: 'pari', characteristic: 'intelligence', advances: 70 - testValue(h, { skill: { id: 'pari' } }) });
    const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc({ 'jeux-de-taverne': true }), desFixes: true, etat: { party: [h] } });
    const get = banc.getState;
    const jet = () => projeter(get(), 0, 0, bornes).jets.find((j) => j.flux === 'cascadeEnBande');
    imposerLesD100(99);
    get().jouerALaTaverne(h.id, { gameId: 'dominos', opponent: { nature: 'profil', id: 'elfe-haut-et-sylvain' } });
    const mienne = () => get().pendingCascade!.participants[0].participants!.find((r) => r.id === h.id)!;
    expect(get().pendingCascade!.participants[0].participants!.map((r) => r.result?.roll)).toEqual([undefined, 99]);
    const avant = jet()!;
    expect(avant).toMatchObject({ sorte: 'oppose', oppose: null });
    expect(avant.lignes).toMatchObject([
      { etat: 'aJouer', qui: h.id, jet: null },
      { etat: 'revele', jet: { d100: 99, verdict: 'echec' } },
    ]);

    get().jetLancer('cascadeEnBande', h.id);
    expect(mienne().target).toBeLessThan(95);
    get().jetImposerLeResultat('cascadeEnBande', 95, h.id);
    const joue = jet()!;
    expect(joue.lignes.map((l) => l.id)).toEqual(avant.lignes.map((l) => l.id));
    expect(joue.lignes).toMatchObject([
      { etat: 'revele', qui: h.id, jet: { d100: 95, verdict: 'echec' } },
      { etat: 'revele', jet: { d100: 99, verdict: 'echec' } },
    ]);
    expect(joue.oppose).toMatchObject({ gagnante: 0, drNet: expect.any(Number) });
    get().jetValider('cascade');
    expect(jet()).toBeUndefined();
  });
});

describe('projection du temps, du voyage et de la carte', () => {
  const bornes = { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 };

  /** Un banc sur la carte du scénario fluvial, le groupe à l'un des bouts de sa route à pied, à `heure`. */
  function surLaCarte(heure: number) {
    const banc = ouvrirLeBanc();
    const carte = fluvial.construire(idsDeTest, CAT).worldMap!;
    const route = carte.routes.find((r) => r.modes.includes('pied'))!;
    banc.setState({ worldMap: carte, ...avecLaPosition(banc.getState(), { lieu: route.a.id }), gameTime: heure, mode: 'exploration', battle: null });
    return { banc, route };
  }

  it('le temps : la date impériale et le moment du jour de l’heure de la partie', () => {
    const heure = 41 * 24 * 60 + 14 * 60;
    const { banc } = surLaCarte(heure);
    const vue = projeter(banc.getState(), 0, 0, bornes);
    expect(vue.temps).toEqual({ date: toDate(heure), moment: { id: dayPhase(heure).id, nom: dayPhase(heure).label } });
    expect(vue.temps).toMatchObject({ date: { mois: { id: 'jahrdrung' }, jour: 9, semaine: { id: 'wellentag' } }, moment: { id: 'apresmidi' } });
  });

  it('en route : le voyage du lecteur, et aucune carte', () => {
    const { banc, route } = surLaCarte(8 * 60);
    banc.setState({ travelPlan: { routeId: route.id, fromPlaceId: route.a.id, toPlaceId: route.b.id, mode: 'pied', departAt: 0, hoursPerDay: 6, km: kmDeLaRoute(null, route), kmDone: 3.5, diseasesAtStart: [], interrupted: false } });
    const vue = projeter(banc.getState(), 0, 0, bornes);
    expect(vue.voyage).not.toBeNull();
    expect(vue.voyage).toEqual(voyageEnVue(banc.getState()));
    expect(vue.carte).toBeNull();
    expect(vue.recit, 'en route, aucun récit').toBeNull();
    expect(vue.repos, 'en route, aucune nuit à régler').toBeNull();
    expect([vue.marchand, vue.marche, vue.conversation, vue.interlude], 'en route, ni échoppe, ni marché, ni conversation, ni interlude').toEqual([null, null, null, null]);
  });

  it('publie le dé du catalogue de la partie pour un événement pendant le jour, au jour clos et dans le récit', () => {
    const { banc, route } = surLaCarte(8 * 60);
    const ambiant = ouvrirLeBanc();
    const cat = ambiant.getState().catalogue;
    const tables = cat['tables.json']!;
    const document = garanti(tables.filter((t) => t.kind === 'tiree').find((t) => t.nature === 'rencontre'), 'tables.json', 'table de rencontre');
    const rencontre = document.entries[0];
    const evenement = {
      source: { table: document.id, id: garanti(rencontre.id, document.id, 'id de rangée') },
      jet: { naturel: 5, effectif: 5 },
    };
    const enVue = (de: { n: number; sides: number }) => ({ rangee: { category: 'effectTableRows', id: evenement.source.id }, jet: evenement.jet, de, deBord: false });
    const jour = { kmFrom: 0, kmTo: 4, hours: 2, lines: [], events: [evenement] };
    const plan = {
      routeId: route.id, fromPlaceId: route.a.id, toPlaceId: route.b.id, mode: 'pied', departAt: 0,
      hoursPerDay: 6, km: kmDeLaRoute(null, route), kmDone: 4, diseasesAtStart: [], interrupted: false,
    } as const;
    const a = { n: 1, sides: 6 };
    const b = { n: 2, sides: 4 };
    for (const de of [a, b, a]) {
      const dansLaPlage = (rangee: typeof rencontre) => ({ ...rangee, min: de.n, max: de.n * de.sides });
      banc.recomposer(catalogueDeTest({
        ...bibliothequeDe(cat), regles: cat.composition.regles,
        'tables.json': tables.map((t) => (t === document ? { ...document, die: de, entries: [dansLaPlage(rencontre)] } : t)),
      }));
      expect(catalogueDu({})).toBe(cat);
      banc.setState({ travelRecap: null, travelPlan: { ...plan, evenements: [evenement] } });
      expect(projeter(banc.getState(), 0, 0, bornes).voyage?.evenements).toEqual([enVue(de)]);
      banc.setState({ travelPlan: { ...plan, log: [jour] } });
      expect(projeter(banc.getState(), 0, 0, bornes).voyage?.journees[0].evenements).toEqual([enVue(de)]);
      banc.setState({ travelPlan: null, travelRecap: {
        depart: route.a.id, arrivee: route.b.id, route: route.id, mode: 'pied', status: 'interrupted',
        km: kmDeLaRoute(null, route), kmDone: 4, days: [jour],
      } });
      expect(projeter(banc.getState(), 0, 0, bornes).recit?.journees[0].evenements).toEqual([enVue(de)]);
    }
  });

  it('la conversation en cours : la conversation du lecteur, en données, sans fenêtre qui tienne la main', () => {
    const { banc } = surLaCarte(8 * 60);
    const dialogue = { id: 'd', start: { id: 'n1' }, nodes: [{ id: 'n1', desc: 'Bien le bonjour.', choix: [{ id: 'r1', label: 'Bonjour' }] }] } as Dialogue;
    banc.setState({ dialogue: ouvrirDialogue(banc.getState(), dialogue) });
    const vue = projeter(banc.getState(), 0, 0, bornes);
    expect(vue.fenetre).toBeNull();
    expect(vue.conversation).toMatchObject({ orateur: null, replique: 'Bien le bonjour.', reponses: [{ id: 'r1', label: 'Bonjour' }] });
    expect(vue.conversation).toEqual(conversationEnVue(banc.getState()));
  });

  it('la nuit à régler : le repos du lecteur, en données', () => {
    const { banc } = surLaCarte(20 * 60);
    banc.getState().offrirLeRepos({ lieu: { nom: fixtureText('Ici') }, places: { camp: true } });
    const vue = projeter(banc.getState(), 0, 0, bornes);
    expect(vue.repos).toMatchObject({ lieu: { nom: 'Ici' }, toit: 'campement', nuits: 1 });
    expect(vue.repos).toEqual(reposEnVue(banc.getState()));
  });

  it('le récit d’un trajet qui tient la main : le récit du lecteur, en données', () => {
    const { banc, route } = surLaCarte(8 * 60);
    banc.setState({ travelRecap: { depart: route.a.id, arrivee: route.b.id, route: route.id, mode: 'pied', status: 'interrupted', km: kmDeLaRoute(null, route), kmDone: 3.5, days: [] } });
    const vue = projeter(banc.getState(), 0, 0, bornes);
    expect(vue.recit).toMatchObject({ issue: 'interruption', depart: route.a.id, route: route.id, reste: { valeur: kmDeLaRoute(null, route) - 3.5, unite: 'km' } });
    expect(vue.recit).toEqual(recitEnVue(banc.getState()));
  });

  it('la carte ouverte : la carte du lecteur, et aucun voyage', () => {
    const { banc } = surLaCarte(8 * 60);
    banc.setState({ worldMapOpen: true });
    const vue = projeter(banc.getState(), 0, 0, bornes);
    expect(vue.carte).not.toBeNull();
    expect(vue.carte).toEqual(carteEnVue(banc.getState()));
    expect(vue.voyage).toBeNull();
  });
});

describe('projection de l’interlude', () => {
  it('l’interlude ouvert : l’interlude du lecteur, en données', () => {
    const { banc, id } = bancDeLInterlude();
    const vue = projeter(banc.getState(), 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 });
    expect(vue.interlude).toMatchObject({ semaines: 1, heros: [{ id }] });
    expect(vue.interlude).toEqual(interludeEnVue(banc.getState()));
  });
});

describe('le terrain en vue (`terrainEnVue`)', () => {
  it('ne montre des décors connus que ceux de la couche montrée de leur case, sur une scène à étages', () => {
    const { partie } = ouvrirLaPartie(CATALOGUE, contenuDuCommun, nouvelEntete(CATALOGUE, 'fenetre-ecuries', { graine: 1 }), () => {});
    try {
      const depart = partie.etat(), { id, layers, dimensions: { w, h } } = depart.scene!;
      const toutes = layers.flatMap(({ z }) => Array.from({ length: w * h }, (_, i) => `${i % w},${Math.floor(i / w)},${z}`));
      const etat = { ...depart, partyPos: { x: 2, y: 3, z: 0 }, explored: { ...depart.explored, [id]: toutes } };
      expect(entitesConnues(etat).filter((e) => e.genre === 'prop')).toHaveLength(6);
      expect(terrainEnVue(etat).decors.map((d) => d.pos)).toEqual([[10, 1, 0], [10, 4, 0], [9, 6, 0]]);
    } finally {
      partie.fermer();
    }
  });

  it('lève tout le toit du bâtiment devant un membre du groupe, aucun quand le groupe se tient devant lui (MyEdO/game#5004)', () => {
    const { partie } = ouvrirLaPartie(CATALOGUE, contenuDuCommun, nouvelEntete(CATALOGUE, 'fenetre-ecuries', { graine: 1 }), () => {});
    try {
      const depart = partie.etat(), scene = relaisCouvert(catalogueDu(depart)), { id, layers, dimensions: { w, h } } = scene;
      const explored = { [id]: layers.flatMap(({ z }) => Array.from({ length: w * h }, (_, i) => `${i % w},${Math.floor(i / w)},${z}`)) };
      const toits = (y: number) => terrainEnVue({ ...depart, scene, explored, partyPos: { x: 13, y, z: 0 } }).toits.length;
      expect(toits(16), 'devant la façade sud').toBeGreaterThan(0);
      expect(toits(1), 'derrière, au nord').toBe(0);
    } finally {
      partie.fermer();
    }
  });

  it('étend au sol d’une scène à cases ses zones qui durent, à leur teinte, et la visée d’un adversaire', () => {
    const { partie } = ouvrirLaPartie(CATALOGUE, contenuDuCommun, nouvelEntete(CATALOGUE, 'fenetre-ecuries', { graine: 1 }), () => {});
    try {
      const depart = partie.etat(), ici = depart.partyPos!, loin = { ...ici, x: ici.x + 1 };
      const zone = { label: 'Fumée', tiles: [ici], duration: { scale: 'permanent' as const }, rendu: { id: 'souffle-de-fumee' } };
      const { nappes } = terrainEnVue({ ...depart, scene: { ...depart.scene!, zonesPosees: [zone] }, actorAoe: { casterId: 'x', cases: [loin] } } as never);
      expect(nappes).toEqual([{ cases: [[ici.x, ici.y, 1]], couleur: expect.stringMatching(/^#/) }, { cases: [[loin.x, loin.y, 1]], couleur: null }]);
      expect(terrainEnVue(depart).nappes).toEqual([]);
    } finally {
      partie.fermer();
    }
  });

  it('porte les buts au sol de l’objectif, au camp qui en a l’avantage, et change quand il change (MyEdO/game#5215)', () => {
    const { partie } = ouvrirLaPartie(CATALOGUE, contenuDuCommun, nouvelEntete(CATALOGUE, 'salle-et-reduit', { graine: 7, cadence: 'auto' }), () => {});
    try {
      const etat = partie.etat();
      expect(terrainEnVue(etat).buts).toEqual([]);
      const scene = { ...etat.scene!, effectZones: [{ id: 'table', label: 'La table', area: { kind: 'rect' as const, x: 1, y: 1, w: 2, h: 1 } }] };
      const lieu = (camp: 'groupe' | 'ennemis') => {
        const premier = etat.battle!.combatants.find((c) => c.camp === camp);
        const combatants = etat.battle!.combatants.map((c) => ({ ...c, pos: { x: c === premier ? 1 : 4, y: c === premier ? 1 : 3 } }));
        return terrainEnVue({ ...etat, scene, battle: { ...etat.battle!, combatants, victoryCondition: { type: 'tenirLesZones', zones: ['table'], auRound: 6, egalite: 'groupe' } } });
      };
      expect(lieu('groupe').buts).toEqual([{ cases: [[1, 1, 0], [2, 1, 0]], camp: 'groupe', banniere: null, nom: 'La table', objets: [] }]);
      expect(lieu('ennemis').buts.map((b) => b.camp)).toEqual(['ennemis']);
    } finally {
      partie.fermer();
    }
  });

  it('montre un objet par lot resté au fond de l’eau, à sa place quand un autre en sort, et l’enseigne de qui porte ou est le but du scénario (MyEdO/game#5215)', () => {
    const { partie } = ouvrirLaPartie(CATALOGUE, contenuDuCommun, nouvelEntete(CATALOGUE, 'salle-et-reduit', { graine: 7, cadence: 'auto' }), () => {});
    try {
      const etat = partie.etat(), { combatants } = etat.battle!;
      const heros = combatants.find((c) => c.camp === 'groupe' && c.items?.length)!, ennemi = combatants.find((c) => c.camp === 'ennemis')!;
      const [objet] = heros.items!, icone = expect.any(String);
      const scene = { ...etat.scene!, effectZones: [{ id: 'bassin', label: 'Le bassin', area: { kind: 'rect' as const, x: 1, y: 1, w: 3, h: 1 } }] };
      const sous = (scenario: object) => ({ ...etat, scene, battle: { ...etat.battle!, scenario: { label: 'x', annonce: {}, objets: [], exposes: [], ...scenario } as never } });
      const auFond = (n: number) => terrainEnVue(sous({ fond: { lieu: 'bassin', lots: Array.from({ length: n }, () => [objet]) } })).buts[0].objets;
      expect(auFond(3)).toHaveLength(3);
      expect(new Set(auFond(3).map((o) => o.pos.join())).size).toBe(3);
      expect(auFond(3).slice(1), 'en sortir un laisse les autres où ils sont').toEqual(auFond(2));
      const insigne = (scenario: object, id: string) => combattantsTries(sous(scenario)).find((c) => c.id === id)!.insigne;
      expect([insigne({ objets: [objet.uid] }, heros.id), insigne({ objets: [objet.uid] }, ennemi.id)]).toEqual([{ icone, nombre: 1, meneur: null }, null]);
      const elle = { id: ennemi.id, itineraire: [], prime: [] };
      const [libre, menee, liee] = [{}, { escorte: heros.id }, { lien: { camp: 'ennemis', autel: { x: 1, y: 1 }, auRound: 6, tient: true } }].map((p) => insigne({ personne: { ...elle, ...p } }, ennemi.id)!);
      expect([libre.meneur, menee.meneur, liee.meneur, libre.icone === menee.icone, libre.icone === liee.icone]).toEqual([null, 'groupe', null, true, false]);
      expect(terrainEnVue(sous({ personne: elle })).buts.map((b) => b.nom), 'son enseigne la dit, son nom ne se couche pas au sol').toEqual([null]);
    } finally {
      partie.fermer();
    }
  });

  it('rend le même objet tant que le groupe n’en connaît rien de neuf, un autre quand sa couche change', () => {
    const { partie } = ouvrirLaPartie(CATALOGUE, contenuDuCommun, nouvelEntete(CATALOGUE, 'fenetre-ecuries', { graine: 1 }), () => {});
    try {
      const etat = partie.etat();
      const z = etat.partyPos.z ?? 0;
      const autre = etat.scene!.layers.map((l) => l.z).find((couche) => couche !== z)!;
      const terrain = terrainEnVue(etat);
      expect(terrainEnVue({ ...etat })).toBe(terrain);
      const ailleurs = terrainEnVue({ ...etat, partyPos: { ...etat.partyPos, z: autre } });
      expect(ailleurs).not.toBe(terrain);
      expect(ailleurs.decors.filter(({ pos: [x, y, z] }) => ailleurs.cases[y * ailleurs.w + x]?.z !== z), 'chaque décor à la couche montrée de sa case').toEqual([]);
      expect(terrainEnVue(etat)).toEqual(terrain);
    } finally {
      partie.fermer();
    }
  });
});

describe('le couvert de l’aperçu (`combat.apercu.couvert`, #5217)', () => {
  it('le tir aperçu sur une cible abritée par une arête de structure porte le couvert de l’aperçu d’attaque ; sans arête, aucun', () => {
    const banc = ouvrirLeBanc({ etat: { party: [createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 1 })] } });
    try {
      banc.getState().lancerLaScene(testScene());
      banc.getState().lancerLeCombat('enc-mutants');
      banc.getState().fenetreValider('debutDuRound');
      const b = banc.getState().battle!;
      const tireur = b.combatants.find((c) => c.camp === 'groupe')!;
      tireur.weapons = [armeDeTest('arc')];
      const [cible, ...autres] = b.combatants.filter((c) => c.camp === 'ennemis');
      autres.forEach((e) => (e.dead = true));
      tireur.engagedWith = [];
      cible!.engagedWith = [];
      const abritee: Scene = { ...emptyScene('couvert-d-arete', 20, 20, CAT), walls: [{ x: 8, y: 8, side: 'N', structure: 'mur-a-ossature-en-bois' }] };
      placeCombatant(tireur, abritee, { x: 5, y: 5 });
      placeCombatant(cible!, abritee, { x: 8, y: 8 });
      banc.setState({ scene: abritee });
      donnerUnTourNeuf(banc, tireur.id, { preview: { kind: 'attaque', targetId: cible!.id } });
      const apercu = () => projeter(banc.getState() as EtatPourLaProjection, 0, 0, PROJECTION_SANS_BORNE).combat!.apercu!;
      expect(apercu().couvert, 'la Structure à ossature de bois abrite la cible (AA 76 l.15)').toMatchObject({ value: -10, ref: refDeRegle('cible-sous-couverture') });
      banc.setState({ scene: { ...abritee, walls: [] } });
      expect(apercu().couvert).toBeNull();
    } finally {
      banc.abandonner();
    }
  });

  it('le coup au contact par-dessus le muret porte le couvert de l’aperçu d’attaque ; du même côté, aucun', () => {
    const banc = ouvrirLeBanc();
    try {
      const { H, E, poser } = ouvrirLeDuel(banc, { scene: courDeFerme(banc.getState().catalogue), party: [heroDuDuel()] }, COUR.rencontre);
      const apercu = () => {
        banc.setState({ battle: { ...banc.getState().battle!, action: null, preview: { kind: 'attaque', targetId: E.id } } });
        return projeter(banc.getState() as EtatPourLaProjection, 0, 0, PROJECTION_SANS_BORNE).combat!.apercu!;
      };
      poser(H, COUR.dedans);
      poser(E, COUR.dehors);
      expect(apercu().couvert?.value).toBe(-10);
      poser(E, { ...COUR.dedans, x: COUR.dedans.x + 1 });
      expect(apercu().couvert).toBeNull();
    } finally {
      banc.abandonner();
    }
  });
});

describe('le corps que montre un combattant (`corpsMontre`, #6747)', () => {
  it('prend la forme de la bête pendant la métamorphose, et reprend la sienne à sa fin. LDB 48 l.23', () => {
    const heros = heroDuDuel();
    const sien = apparenceDuCombattant(heros);
    applyOps(heros, [{ op: 'polymorph', creatures: [idDeFixture('creature', 'loup')], remplace: ['force'] }], { idNeuf: idsDeTest, caster: heros, auteurId: heros.id, defaultDurationRounds: 6 });
    const enLoup = apparenceDuCombattant(heros);
    expect(enLoup).toMatchObject({ id: heros.id, portee: null, forme: { corps: { id: expect.any(String) } } });
    expect(enLoup).not.toEqual(sien);
    heros.activeEffects = [];
    expect(apparenceDuCombattant(heros)).toEqual(sien);
  });
});
