/**
 * UNE RENCONTRE DU TOUR À PLUS DE DEUX CAMPS (MyEdO/game#5210) : le partage des compagnies d'un lieu (`campsDe`), un camp par
 * faction qui se bat avec toutes les autres ; la bataille jouée sur un plateau, chaque camp avec son issue ; deux vainqueurs qui se
 * la disputent encore, le dernier prenant le lieu et les vaincus de tous. Banc du tour, trois factions hostiles l'une à l'autre.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { GUILDE, LIGUE, LIVRE_DES_FACTIONS } from '../engine/factionsDeTest.testkit';
import { tenantDe } from '../engine/factions';
import { bibliothequeDeLHote, remplacerLaBibliotheque } from '../hote/catalogue';
import { redigerLEntree } from '../hote/journal';
import { ouvrirLeLancement, type PartieAuGroupe } from '../hote/partie';
import { jouerLeTourDeCampagne, ouvrirLaRencontre } from '../hote/tour';
import { RIVALE, aTerre } from '../tourDeCampagneAuBanc.testkit';
import { avecSesReprises, resoudreAuSiege } from '../tourAuSiege.testkit';
import { compagnieParId } from './compagnies';
import type { Compagnie } from './etat';
import { lancementDuProjet } from './lancementDeScenario';
import { emptyNarratif } from './monde/campaignNarratif';
import { lireSave, snapshotSave } from './persistance/save';
import { campsDe, rencontresDuMonde } from './tourDeCampagne/croisements';
import { rapportDeLaRencontre } from './tourDeCampagne/rencontre';
import type { IssuesDuTour, ReglageDuTour } from './tourDeCampagne/etat';
import { D, ENTREES, LIEUX, REGLAGE, carte, faitsDuTour, jeu, ordonnerAuSiege, poserSous, sceneDu } from './tourDeCampagne.testkit';

const [LA_GUILDE, LA_LIGUE] = LIVRE_DES_FACTIONS['factions.json'];
const LA_RIVALE = { type: 'factions', id: RIVALE, label: 'La rivale', source: { book: 'livre-de-base', page: 1 }, relations: [GUILDE, LIGUE].map((id) => ({ faction: { id }, attitude: 'hostile' })) };
let bibliotheque: ReturnType<typeof bibliothequeDeLHote>;
beforeAll(() => {
  bibliotheque = bibliothequeDeLHote();
  remplacerLaBibliotheque({ ...BIBLIOTHEQUE, 'factions.json': [LA_GUILDE, LA_LIGUE, LA_RIVALE].map((f) => ({ ...f, captifs: 'rancon' })) } as never);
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
const etat = () => ouverte!.partie.etat();
const enAttente = () => etat().tourDeCampagne!.rencontres;

/** Rend au monde la rencontre en tête, chaque camp à son issue d'`issues`, chaque membre d'un camp défait à terre. */
function rendre(issues: IssuesDuTour): void {
  const { journal: _, ...rapport } = structuredClone(rapportDeLaRencontre(etat(), 'impasse'));
  const [rencontre] = enAttente();
  const defaits = 'camps' in rencontre ? rencontre.camps.filter((_, rang) => issues[rang] === 'defaite').flat() : [];
  const compagnies = rapport.compagnies.map((c) => (defaits.includes(c.id) ? { ...c, reserve: c.reserve.map((m) => ({ ...m, heros: aTerre(m.heros) })) } : c));
  expect(avecSesReprises(ouverte!, ouverte!.partie.rendreLaRencontre({ ...rapport, compagnies, issues, journal: [] })).issue).toBe('appliquee');
}

describe('le partage des compagnies en camps (`campsDe`)', () => {
  /** Les camps de compagnies nommées par leur faction, `a1` et `a2` de la faction `a` ; `paix` : les paires qui ne se battent pas. */
  const partage = (noms: readonly string[], nombre: number, paix: readonly string[] = []) => {
    const { o } = troisBandes();
    const s = o.partie.etat();
    const presentes = noms.map((id) => ({ ...compagnieParId(s, s.compagnieDuGroupe)!, id })) as Compagnie[];
    return campsDe(s, presentes, (a, b) => a.id[0] !== b.id[0] && !paix.includes(a.id[0] + b.id[0]) && !paix.includes(b.id[0] + a.id[0]), nombre);
  };

  it.each<[string, readonly string[], number, readonly string[], readonly (readonly string[])[] | null]>([
    ['trois factions, un camp chacune', ['a1', 'b1', 'c1', 'a2', 'b2'], 4, [], [['a1', 'a2'], ['b1', 'b2'], ['c1']]],
    ['à deux camps au plus, la troisième attend', ['a1', 'b1', 'c1'], 2, [], [['a1'], ['b1']]],
    ['cinq factions, quatre camps au plus', ['a1', 'b1', 'c1', 'd1', 'e1'], 4, [], [['a1'], ['b1'], ['c1'], ['d1']]],
    ['deux qui ne se battent pas entre elles tiennent le même camp', ['a1', 'b1', 'c1'], 4, ['bc'], [['a1'], ['b1', 'c1']]],
    ['nul ne se bat', ['a1', 'a2'], 4, [], null],
  ])('%s', (_cas, noms, nombre, paix, attendu) => {
    expect(partage(noms, nombre, paix)).toEqual(attendu);
  });
});

describe('une rencontre à trois bandes', () => {
  it('jouée sur un plateau, elle met trois camps en lice ; résolue aux dés, deux, la troisième attend', () => {
    const { g, l, r } = troisBandes();
    expect(rencontresDuMonde(etat())).toEqual([{ lieu: { lieu: D }, camps: [[g], [l], [r]] }]);
    ouverte!.partie.fermer();
    const aux = troisBandes(1, { ...REGLAGE, rencontres: 'resumees' });
    expect(rencontresDuMonde(etat())).toEqual([{ lieu: { lieu: D }, camps: [[aux.g], [aux.l]] }]);
  });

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
});
