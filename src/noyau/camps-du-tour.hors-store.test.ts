/**
 * UNE RENCONTRE DU TOUR À PLUS DE DEUX CAMPS (MyEdO/game#5210) : le partage des compagnies d'un lieu (`campsDe`), un camp par
 * faction qui se bat avec toutes les autres ; la bataille jouée sur un plateau, chaque camp avec son issue ; deux vainqueurs qui se
 * la disputent encore, le dernier prenant le lieu et les vaincus de tous. Banc du tour, trois factions hostiles l'une à l'autre.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { factionDeTest, GUILDE, LIGUE, LIVRE_DES_FACTIONS } from '../engine/factionsDeTest.testkit';
import { tenantDe } from '../engine/factions';
import { bibliothequeDeLHote, remplacerLaBibliotheque } from '../hote/catalogue';
import { redigerLEntree } from '../hote/journal';
import { ouvrirLeLancement, type PartieAuGroupe } from '../hote/partie';
import { rencontresDuTour } from '../hote/partieDeCampagne';
import { jouerLeTourDeCampagne, ouvrirLaRencontre } from '../hote/tour';
import { RIVALE, aTerre } from '../tourDeCampagneAuBanc.testkit';
import { avecSesReprises, resoudreAuSiege } from '../tourAuSiege.testkit';
import type { Combatant } from '../engine/types';
import { compagnieParId } from './compagnies';
import { draineCascade } from './cascade.testkit';
import type { Compagnie } from './etat';
import { heros } from './herosDeRencontre.testkit';
import { lancementDuProjet } from './lancementDeScenario';
import { emptyNarratif } from './monde/campaignNarratif';
import { lireSave, snapshotSave } from './persistance/save';
import { campsDe, laPlaceDevant, rencontresDuMonde } from './tourDeCampagne/croisements';
import { rapportDeLaRencontre } from './tourDeCampagne/rencontre';
import type { IssuesDuTour, ReglageDuTour } from './tourDeCampagne/etat';
import { D, ENTREES, LIEUX, REGLAGE, carte, faitsDuTour, jeu, jouerLesOps, ordonnerAuSiege, poserSous, sceneDu } from './tourDeCampagne.testkit';

const [LA_GUILDE, LA_LIGUE] = LIVRE_DES_FACTIONS['factions.json'];
const LA_RIVALE = { type: 'factions', id: RIVALE, label: 'La rivale', source: { book: 'livre-de-base', page: 1 }, relations: [GUILDE, LIGUE].map((id) => ({ faction: { id }, attitude: 'hostile' })) };
const QUARTE = factionDeTest('quarte-de-fixture');
const LA_QUARTE = { ...LA_RIVALE, id: QUARTE, label: 'La quarte', relations: [GUILDE, LIGUE, RIVALE].map((id) => ({ faction: { id }, attitude: 'hostile' })) };
let bibliotheque: ReturnType<typeof bibliothequeDeLHote>;
beforeAll(() => {
  bibliotheque = bibliothequeDeLHote();
  remplacerLaBibliotheque({ ...BIBLIOTHEQUE, 'factions.json': [LA_GUILDE, LA_LIGUE, LA_RIVALE, LA_QUARTE].map((f) => ({ ...f, captifs: 'rancon' })) } as never);
});
afterAll(() => remplacerLaBibliotheque(bibliotheque));

let ouverte: PartieAuGroupe | undefined;
afterEach(() => { ouverte?.partie.fermer(); ouverte = undefined; });

/** Trois bandes de `n` membres en D, sans pilote, que nul ne tient, sous le réglage `reglage` ; chacune reste sur place. */
function troisBandes(n = 1, reglage: ReglageDuTour = REGLAGE) {
  const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
  const monde = { ...carte(), places: carte().places.map(({ tenant: _tenant, ...p }) => p) };
  const o = ouverte = ouvrirLeLancement(ENTREES, jeu(reglage), () => lancementDuProjet({ scenes, worldMap: monde, narratif: emptyNarratif() }, [], scenes[0].id, null), () => {});
  const [g, l, r] = ([['Guilde', GUILDE], ['Ligue', LIGUE], ['Rivale', RIVALE]] as const).map(([nom, faction]) =>
    poserSous(o, nom, Array.from({ length: n }, (_, i) => `${nom.toLowerCase()}${i}`), D, faction, undefined));
  for (const id of [g, l, r]) expect(ordonnerAuSiege(o, id, { verbe: 'tenir' }).issue).toBe('appliquee');
  return { o, g, l, r };
}
/** Quatre bandes d'un membre en D, hostiles l'une à l'autre, la première celle du groupe, que tient un joueur, sous un réglage aux dés ; le tour résolu. */
function quatreBandes() {
  const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
  const monde = { ...carte(), places: carte().places.map(({ tenant: _tenant, ...p }) => p) };
  const o = ouverte = ouvrirLeLancement(ENTREES, jeu({ ...REGLAGE, rencontres: 'resumees' }), () => lancementDuProjet({ scenes, worldMap: monde, narratif: emptyNarratif() }, [heros('meneur', 40, [])], scenes[0].id, null), () => {});
  const groupe = o.partie.etat().compagnieDuGroupe;
  jouerLesOps(o, { op: 'deplacerCompagnie', compagnie: { id: groupe }, vers: { lieu: { id: D } } } as never, { op: 'changerDeFaction', compagnie: { id: groupe }, faction: { id: QUARTE } } as never);
  const ids = [groupe, ...([['Guilde', GUILDE], ['Ligue', LIGUE], ['Rivale', RIVALE]] as const).map(([nom, faction]) => poserSous(o, nom, [nom.toLowerCase()], D, faction, undefined))];
  for (const id of ids) expect(ordonnerAuSiege(o, id, { verbe: 'tenir' }).issue).toBe('appliquee');
  o.partie.etat().ouvrirLeLieu();
  resoudreAuSiege(o);
  return { o, ids };
}
const etat = () => ouverte!.partie.etat();
const enAttente = () => etat().tourDeCampagne!.rencontres;

/** Rend au monde la rencontre en tête, chaque camp à son issue d'`issues`, chaque membre d'un camp défait à terre, et ceux de `saignent` Inconscients et en sang. */
function rendre(issues: IssuesDuTour, saignent: readonly string[] = []): void {
  const { journal: _, ...rapport } = structuredClone(rapportDeLaRencontre(etat(), 'impasse'));
  const [rencontre] = enAttente();
  const defaits = 'camps' in rencontre ? rencontre.camps.filter((_, rang) => issues[rang] === 'defaite').flat() : [];
  const enSang = (h: Combatant): Combatant => (saignent.includes(h.id) ? { ...h, wounds: { ...h.wounds, current: 0 }, conditions: [{ id: 'inconscient', value: 1 }, { id: 'hemorragique', value: 2 }] } : h);
  const compagnies = rapport.compagnies.map((c) => ({ ...c, reserve: c.reserve.map((m) => ({ ...m, heros: enSang(defaits.includes(c.id) ? aTerre(m.heros) : m.heros) })) }));
  expect(avecSesReprises(ouverte!, ouverte!.partie.rendreLaRencontre({ ...rapport, compagnies, issues, journal: [] })).issue).toBe('appliquee');
}

describe('le partage des compagnies en camps (`campsDe`)', () => {
  /** Les camps de compagnies nommées par leur faction, `a1` et `a2` de la faction `a` ; `paix` : les paires qui ne se battent pas. */
  const partage = (noms: readonly string[], paix: readonly string[] = []) => {
    const { o } = troisBandes();
    const s = o.partie.etat();
    const presentes = noms.map((id) => ({ ...compagnieParId(s, s.compagnieDuGroupe)!, id })) as Compagnie[];
    return campsDe(s, presentes, (a, b) => a.id[0] !== b.id[0] && !paix.includes(a.id[0] + b.id[0]) && !paix.includes(b.id[0] + a.id[0]));
  };

  it.each<[string, readonly string[], readonly string[], readonly (readonly string[])[] | null]>([
    ['trois factions, un camp chacune', ['a1', 'b1', 'c1', 'a2', 'b2'], [], [['a1', 'a2'], ['b1', 'b2'], ['c1']]],
    ['sept factions, six camps, la dernière attend', ['a1', 'b1', 'c1', 'd1', 'e1', 'f1', 'g1'], [], [['a1'], ['b1'], ['c1'], ['d1'], ['e1'], ['f1']]],
    ['deux qui ne se battent pas entre elles tiennent le même camp', ['a1', 'b1', 'c1'], ['bc'], [['a1'], ['b1', 'c1']]],
    ['nul ne se bat', ['a1', 'a2'], [], null],
  ])('%s', (_cas, noms, paix, attendu) => {
    expect(partage(noms, paix)).toEqual(attendu);
  });
});

describe('une rencontre à trois bandes', () => {
  it('résolue aux dés, deux camps se battent, puis le vainqueur affronte le troisième au même tour : un seul reste (ADE II 27 l.5)', () => {
    const { o, g, l, r } = troisBandes(2, { ...REGLAGE, rencontres: 'resumees' });
    expect(rencontresDuMonde(etat())).toEqual([{ lieu: { lieu: D }, camps: [[g], [l], [r]] }]);
    resoudreAuSiege(o);
    draineCascade(etat);
    const issues = faitsDuTour(o).filter((f) => f.genre === 'issue');
    expect(issues).toHaveLength(2);
    const [premier] = issues[0].vainqueurs ?? [];
    expect([g, l]).toContain(premier?.id);
    expect(issues[0].vaincus?.map((c) => c.id)).toEqual([premier?.id === g ? l : g]);
    expect([issues[0].attendent?.map((c) => c.id), issues[1].attendent], 'le troisième attend son tour').toEqual([[r], undefined]);
    const [dernier] = issues[1].vainqueurs ?? [];
    const { journal } = etat();
    expect(rencontresDuTour({ rencontres: [], journal } as never).map((x) => x.camps)).toEqual(['Guilde contre Ligue contre Rivale', `${premier!.nom} contre Rivale`]);
    expect(journal.filter((e) => e.sorte === 'tour' && e.fait.genre === 'issue').map((e) => redigerLEntree(e))[0]).toContain(`${premier!.nom} et Rivale se battent encore`);
    expect([premier?.id, r]).toContain(dernier?.id);
    expect(tenantDe(etat(), { lieu: D })).toEqual({ faction: { id: compagnieParId(etat(), dernier!.id)!.faction } });
    expect([etat().tourDeCampagne!.numero, enAttente()]).toEqual([2, []]);
  });

  it('le camp de la place passe aux deux premiers rangs, ceux des départs d’une enceinte', () => {
    const { o, g, l, r } = troisBandes();
    jouerLesOps(o, { op: 'changerDeTenant', lieu: { lieu: { id: D } }, tenant: { faction: { id: RIVALE } } } as never);
    expect([laPlaceDevant(etat(), { lieu: { lieu: D } }, [[g], [l], [r]]), laPlaceDevant(etat(), { lieu: { lieu: D } }, [[r], [g], [l]])]).toEqual([[[g], [r], [l]], [[r], [g], [l]]]);
  });

  it('au plateau, le camp d’un joueur battu, les trois autres finissent aux dés, deux à deux', () => {
    const { o, ids } = quatreBandes();
    expect(enAttente(), 'un joueur en est : au plateau, à quatre camps').toMatchObject([{ camps: ids.map((id) => [id]) }]);
    rendre(['defaite', 'victoire', 'victoire', 'victoire']);
    draineCascade(etat);
    const issues = faitsDuTour(o).filter((f) => f.genre === 'issue');
    expect(issues.map((f) => f.vainqueurs?.length), 'trois restent, puis deux, puis un').toEqual([3, 1, 1]);
    expect([etat().tourDeCampagne!.numero, enAttente()]).toEqual([2, []]);
  }, 60_000);

  it('elle se joue jusqu’à son issue, chaque camp la sienne : un seul vainqueur prend le lieu, le tour se clôt', () => {
    const { o, g, l, r } = troisBandes(2);
    const { rencontres, journal } = jouerLeTourDeCampagne(o, jeu(REGLAGE));
    expect(rencontres[0].camps).toEqual([[g], [l], [r]]);
    const issues = rencontres.map((x) => x.rapport.issues);
    expect(issues[0], JSON.stringify(issues)).toHaveLength(3);
    const derniere = rencontres[rencontres.length - 1];
    expect(derniere.rapport.issues.filter((x) => x === 'victoire'), JSON.stringify(issues)).toHaveLength(1);
    const vainqueur = derniere.camps[derniere.rapport.issues.indexOf('victoire')][0];
    expect(tenantDe(etat(), { lieu: D })).toEqual({ faction: { id: compagnieParId(etat(), vainqueur)!.faction } });
    expect([etat().tourDeCampagne!.numero, enAttente()]).toEqual([2, []]);
    const dites = journal.filter((e) => e.sorte === 'tour' && ['rencontre', 'issue'].includes(e.fait.genre)).map((e) => redigerLEntree(e));
    expect(dites[0]).toMatch(/Guilde.*Ligue.*Rivale/);
  }, 120_000);

  it('deux vainqueurs se la disputent encore sur la même place : le dernier la prend, et les vaincus des deux batailles', () => {
    const { o, g, l, r } = troisBandes();
    resoudreAuSiege(o);
    rendre(['defaite', 'victoire', 'victoire']);
    expect(enAttente(), 'la rencontre reste en tête, entre les vainqueurs').toMatchObject([{ lieu: { lieu: D }, camps: [[l], [r]], vaincus: [[g]] }]);
    expect([tenantDe(etat(), { lieu: D }) ?? null, etat().detenus], 'ni prise, ni captif avant la fin').toEqual([null, []]);
    expect(typeof lireSave(JSON.stringify(snapshotSave(etat(), '2026-12-30T00:00:00Z')), null), 'la save se relit').toBe('object');
    const derivee = ouvrirLaRencontre(o, jeu(REGLAGE))!;
    expect(new Set(derivee.partie.etat().battle!.combatants.map((c) => c.id)), 'le vaincu ne rentre pas en lice').toEqual(new Set(['ligue0', 'rivale0']));
    derivee.partie.fermer();
    rendre(['defaite', 'victoire']);
    expect(tenantDe(etat(), { lieu: D })).toEqual({ faction: { id: RIVALE } });
    expect(etat().detenus.map((d) => [d.heros.id, 'captif' in d && d.captif?.gardien]).sort()).toEqual([['guilde0', r], ['ligue0', r]]);
    expect(faitsDuTour(o).filter((f) => f.genre === 'issue')).toMatchObject([
      { vainqueurs: [{ id: l }, { id: r }], vaincus: [{ id: g }] }, { vainqueurs: [{ id: r }] },
    ]);
    expect([etat().tourDeCampagne!.numero, enAttente()]).toEqual([2, []]);
  }, 60_000);

  it('aucun vainqueur : l’impasse close, nul ne prend le lieu', () => {
    const { o } = troisBandes();
    resoudreAuSiege(o);
    rendre(['impasse', 'impasse', 'impasse']);
    expect([tenantDe(etat(), { lieu: D }) ?? null, enAttente(), etat().tourDeCampagne!.numero]).toEqual([null, [], 2]);
  }, 60_000);

  it('la bataille finie, qui tient debout donne aux siens les premiers soins du jeu ; une bande à terre n’en a pas', () => {
    const { o, g, l } = troisBandes(2, { ...REGLAGE, premiersSoins: [{ op: 'removeCondition', id: { id: 'hemorragique' }, all: true }] });
    resoudreAuSiege(o);
    rendre(['impasse', 'impasse', 'impasse'], ['guilde0', 'ligue0', 'ligue1']);
    const enSang = (id: string) => compagnieParId(etat(), id)!.reserve.filter((m) => m.heros.conditions.some((c) => c.id === 'hemorragique')).map((m) => m.heros.id);
    expect([enSang(g), enSang(l)]).toEqual([[], ['ligue0', 'ligue1']]);
  }, 60_000);
});
