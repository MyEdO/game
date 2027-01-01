/**
 * Les seize canailles de la route et de la ville (EDOC, pages 43 à 65) sur le paquet RÉEL, dans les lieux des chapitres 1 à 9.
 * Aucune donnée de fixture. #694
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetDesFixes } from '../../../src/engine/fixedDie';
import { creditBourse } from '../../../src/noyau/bourseFlow';
import {
  abattre,
  aller,
  banc,
  dialogue,
  duo,
  entite,
  ferme,
  gagnes,
  get,
  jouerLaCampagne,
  lancer,
  objectifs,
  offertes,
  parler,
  px,
  repondre,
  sonner,
  sous,
  suivre,
  tomber,
  unPas,
  voir,
  lire,
} from '../../../src/noyau/campagneJouee.testkit';
import { poserLeGroupe } from '../../../src/noyau/marcheDuGroupe';
import { diligenceCampaign } from '../campagnes';
import { SOURCE_DE_TEST } from '../../../src/noyau/bourse.testkit';

jouerLaCampagne(diligenceCampaign);
afterEach(() => { resetDesFixes(); vi.restoreAllMocks(); });
const RATE = 99, FOIRE = 'schaffenfest', PLACE = 'bogenhafen-dreieckeplatz', RUE = 'fin-du-voyage', FORT = 'bogenhafen-les-piques', QUAIS = 'bogenhafen-quais';
const su = (id: string) => get().flags[`edoc-${id}`] === true;
const possede = (id: string) => get().party.flatMap((h) => h.items ?? []).filter((i) => i.trappingId === id).length;
/** `scene`, une partie avancée jusqu'aux drapeaux `flags`, dix couronnes en poche. */
function a(scene: string, flags: Record<string, boolean> = {}): void {
  lancer(duo(), scene, flags);
  creditBourse(get, banc.setState, get().party[0].id, { gold: 10, silver: 0, brass: 0 }, SOURCE_DE_TEST);
}
const DEDANS = { 'edo-ch5-clos': true, 'edo-ch6-clos': true, 'edo-ch6-egouts': true, 'edo-ch7-demon-vu': true, 'edo-ch7-clos': true };
/** Bögenhafen au jour `jour` de l'enquête, `heure` sonnée. */
function enquete(scene: string, jour: 1 | 2 | 3 | 4, heure: number, flags: Record<string, boolean> = {}): void {
  a(scene, { ...DEDANS, ...Object.fromEntries([2, 3, 4].filter((j) => j <= jour).map((j) => [`edo-ch8-jour-${j}`, true])), ...flags });
  sonner(heure);
}
/** Dans la foule : contre `id`, les pages du chemin lues jusqu'à leur dernière réponse, puis la conversation. */
function chez(id: string): void {
  const { x, y } = entite(id)!.pos;
  expect([[0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]].some(([dx, dy]) => poserLeGroupe(banc.getState, banc.setState, { x: x + dx, y: y + dy })), `contre ${id}`).toBe(true);
  lire(); parler(id);
}

describe('Pois Pochégarée (EDOC, page 45)', () => {
  /** Le portail passé, dans la salle du relais. */
  const auRelais = () => { a('la-diligence'); if (!get().dialogue) unPas(); suivre('ecarter', 'fin'); };
  it('reconnue, elle passe par la lucarne ; la foire l’accuse, et une amie entre chez les Steinhäger', () => {
    auRelais(); chez('pois-au-relais'); suivre('vieux', 'fin');
    expect(offertes()).toEqual(['mentir', 'lucarne', 'vendre', 'fin']);
    const avant = px(); repondre('lucarne'); expect([dialogue(), gagnes(avant), entite('pois-au-relais')]).toEqual(['edoc-pois-par-la-lucarne', [10, 10], undefined]); ferme();
    get().quitterLaScene(FOIRE); chez('pois-a-la-foire'); repondre('parler'); expect([dialogue(), su('pois-foire-amie')]).toEqual(['edoc-pois-foire-tournee', true]);
  });

  it('deux ratés ouvrent le cocher de nuit ; vendue, elle n’est pas à la foire', () => {
    auRelais(); chez('pois-au-relais'); suivre('vieux', 'fin');
    repondre('mentir', RATE); ferme(); voir('pois-au-relais'); repondre('lucarne', RATE); ferme(); voir('pois-au-relais'); expect(offertes()).toEqual(['cocher', 'vendre', 'fin']);
    const argent = sous(); repondre('vendre'); expect([sous() - argent, entite('theodoricus')]).toEqual([480, undefined]); ferme();
    get().quitterLaScene(FOIRE); unPas(); lire(); expect(entite('pois-a-la-foire')).toBeUndefined();
  });
});

describe('Trötte et le Grand baronnet (EDOC, pages 47 à 50)', () => {
  const RAYONS = 'auberge-des-sept-rayons';
  it('le colporteur paie dix pistoles pour un délai ; ses sacoches, elles, se paient en Corruption', () => {
    a(RAYONS); unPas(); lire(); voir('sept-rayons-colporteur'); suivre('ennuis', 'accepter');
    const argent = sous(), avant = px(); repondre('delai'); expect([dialogue(), sous() - argent, gagnes(avant)]).toEqual(['edoc-trotte-paye', 120, [10, 10]]);
    repondre('voir'); expect([dialogue(), entite('sept-rayons-colporteur')]).toEqual(['edoc-trotte-fouille', undefined]); repondre('lire'); suivre('bruler'); expect(dialogue()).toBe('edoc-trotte-au-poele');
  });

  it('le porteur d’eau tiré par le col vit ; sinon le garde encaisse', () => {
    a('altdorf-cent-tavernes', { 'edo-ch3-josef-rencontre': true }); aller(12, 27); expect(dialogue()).toBe('edoc-eberhart-ballade'); repondre('retenir'); expect(dialogue()).toBe('edoc-eberhart-manque'); ferme();
    a('altdorf-cent-tavernes', { 'edo-ch3-josef-rencontre': true }); aller(12, 27); suivre('applaudir', 'crier'); const argent = sous(); repondre('payer'); expect([argent - sous(), entite('critique-de-la-ballade')]).toEqual([12, undefined]);
  });
});

describe('Maria Braund (EDOC, pages 47 et 48)', () => {
  const ABORDEE = () => { a('la-bogen-au-soir', { 'edo-ch4-clos': true }); aller(16, 11); suivre('foire', 'fin'); expect(dialogue()).toBe('edoc-braund-peage'); };
  it('huit pistoles, un salut, et trois sabots dans l’eau', () => {
    ABORDEE(); const argent = sous(); repondre('payer'); expect([argent - sous(), dialogue(), entite('maria-braund')]).toEqual([96, 'edoc-braund-payee', undefined]);
  });
  it('désarmée puis épargnée, elle mange une saucisse à la foire', () => {
    ABORDEE(); repondre('sauter'); abattre('maria-braund'); expect(dialogue()).toBe('edoc-braund-desarmee'); repondre('partir');
    get().quitterLaScene(FOIRE); chez('maria-braund-a-la-foire'); expect(get().dialogue?.nodeId).toBe('a-pied');
  });
  it('perdant, on garde ses lettres ; livrée, elle n’est pas à la foire', () => {
    ABORDEE(); repondre('sauter'); tomber(); expect([dialogue(), su('braund-lettres')]).toEqual(['edoc-braund-sinon', true]);
    a(FOIRE, { 'edoc-braund-passee': true, 'edoc-braund-livree': true }); unPas(); lire(); expect(entite('maria-braund-a-la-foire')).toBeUndefined();
  });
});

describe('la foire (EDOC, pages 50 à 61)', () => {
  it('la corde de Grand Rudi : trois façons de la lâcher', () => {
    for (const [issue, page] of [['livrer', 'rendu'], ['parler', 'passions'], ['filer', 'lent']]) {
      a(FOIRE, { 'edo-ch5-clos': true }); chez('wilhelm-kind-a-la-foire'); repondre('aider'); expect(dialogue()).toBe('edoc-kind-fermier'); repondre(issue);
      expect([dialogue(), entite('wilhelm-kind-a-la-foire')]).toEqual([`edoc-kind-${page}`, undefined]);
    }
  });

  it('une promesse au nain vaut une épée à moitié prix', () => {
    a(FOIRE, { 'edo-ch5-clos': true }); chez('brokur-zindrisson'); suivre('promettre', 'jurer'); const argent = sous(); repondre('epee');
    expect([argent - sous(), possede('epee')]).toEqual([480, 1]); repondre('fin'); expect(offertes()).not.toContain('epee');
  });

  it('la guide a plusieurs fiancés ; le Grincheux a connu l’autre', () => {
    a(FOIRE, { 'edo-ch5-clos': true }); chez('pompai-ricolma'); suivre('ring', 'fin'); lire(); chez('pompai-ricolma'); suivre('tribunal', 'fin'); lire();
    chez('pompai-ricolma'); expect(offertes()).toContain('fiance'); ferme();
    chez('heinrich-marken'); repondre('suivre'); expect(offertes()).toEqual(['secte', 'lui', 'freres', 'payer', 'fin']);
  });

  it('le ka-feh marchandé ouvre la porte de Steinhäger', () => {
    a(FOIRE, { 'edo-ch5-clos': true }); chez('keiti-ouala'); suivre('gouter', 'marchander', 'sac'); expect(possede('ka-feh')).toBe(1); ferme();
    banc.setState((s) => ({ flags: { ...s.flags, ...DEDANS } })); get().quitterLaScene('bureaux-de-steinhager'); sonner(10); unPas(); lire(); chez('gerhardt-schutz');
    suivre('ka-feh', 'fin'); expect([su('ka-feh-steinhager'), dialogue()?.startsWith('edo-ch8-')]).toEqual([true, true]);
  });

  it('le léopard mange des rats : rendu à son valet, il vaut une porte de service', () => {
    a(FOIRE, { 'edo-ch5-clos': true }); chez('reynald-verstand'); suivre('leopard', 'accepter'); ferme(); expect(objectifs()).toContain('edoc-leopard');
    get().quitterLaScene('egouts-de-bogenhafen'); unPas(); lire(); chez('tsarovich-tchaikatsky'); repondre('prendre'); expect(su('verstand-trouve')).toBe(true); ferme();
    get().quitterLaScene(PLACE); unPas(); lire(); chez('reynald-verstand-en-ville'); expect(get().dialogue?.nodeId).toBe('rendu'); const avant = px(); repondre(offertes()[0]);
    expect([gagnes(avant), objectifs().includes('edoc-leopard')]).toEqual([[20, 20], false]);
  });
});

describe('Bögenhafen (EDOC, pages 43 à 65)', () => {
  it('trois tas de linge, un seul nez', () => {
    enquete(PLACE, 1, 10); chez(`sonny-guenilles-${PLACE}`); const argent = sous(); repondre('donner'); expect([argent - sous(), su('sonny-paye')]).toEqual([12, true]); ferme();
    get().quitterLaScene('bogenhafen-gottenplatz'); unPas(); lire(); chez('sonny-guenilles-bogenhafen-gottenplatz'); expect(offertes()).not.toContain('craie'); repondre('fin');
    chez('sonny-guenilles-bogenhafen-gottenplatz'); expect(offertes()).toContain('craie');
  });

  it('en cellule : Zimmermann ouvre, et Baumann vend', () => {
    enquete(FORT, 3, 22, { 'edo-ch8-recherche': true }); aller(20, 9); expect(dialogue()).toBe('edo-ch8-cellule');
    suivre('zimmermann', 'serrure', 'sortir'); expect([dialogue(), get().flags['edo-ch8-en-cellule'], get().flags['edo-ch8-baumann-vend'], entite('alette-zimmermann')]).toEqual(['edoc-cellule-dehors', false, true, undefined]);
  });

  const TRAQUE = { 'edo-ch8-suivis': true, 'edo-ch8-accules': true, 'edo-ch9-visite': true };
  it('Pförtner a un prix ; le linge a une dette ; Anke et Haube ont des poings', () => {
    enquete(PLACE, 4, 14, TRAQUE); aller(16, 18); expect(dialogue()).toBe('edo-ch8-accules'); const argent = sous(); repondre('prix'); expect([argent - sous(), dialogue()]).toEqual([1200, 'edoc-pfortner-paye']);
    enquete(PLACE, 4, 14, { ...TRAQUE, 'edoc-sonny-paye': true }); aller(16, 18); repondre('linge'); expect(su('sonny-quitte')).toBe(true);
    enquete(PLACE, 4, 14, { ...TRAQUE, 'edoc-anke-alliee': true, 'edoc-haube-ami': true }); aller(16, 18); repondre(offertes().find((id) => !['prix', 'linge', 'courir'].includes(id))!);
    expect(get().battle?.combatants.map((c) => c.id)).toEqual(expect.arrayContaining([`anke-dorflinger-${PLACE}`, `rembrandt-haube-${PLACE}`]));
  });

  it('il n’y a pas de Mordeur : percée, Anke change de camp ; crue, elle remplit un tapis', () => {
    enquete(RUE, 2, 12); unPas(); lire(); chez('anke-dorflinger'); suivre('douter', 'croire'); expect([dialogue(), su('anke-alliee')]).toEqual(['edoc-anke-alliee', true]);
    enquete(RUE, 2, 12); unPas(); lire(); chez('anke-dorflinger'); suivre('plan', 'accepter'); if (!get().dialogue) unPas(); expect(dialogue()).toBe('edoc-anke-pas-de-sifflet');
    repondre('sauter'); tomber(); expect(dialogue()).toBe('edoc-anke-relaches');
  });

  it('Konrad la matraque, assis dans la boue', () => {
    enquete('bogenhafen-la-fosse', 1, 12); unPas(); lire(); chez('konrad-brecht'); repondre('refuser'); abattre('konrad-brecht', 'homme-de-brecht-1', 'homme-de-brecht-2');
    expect([dialogue(), entite('konrad-brecht')]).toEqual(['edoc-brecht-battu', undefined]);
  });

  it('Rotte cherche un magister, et trouve un visage', () => {
    enquete(QUAIS, 2, 12); aller(28, 25); lire(); chez('wolmar-rotte'); repondre('oui'); expect(dialogue()).toBe('edoc-rotte-dupe');
    enquete(QUAIS, 2, 12); aller(28, 25); lire(); chez('wolmar-rotte'); suivre('non', 'battre'); abattre('wolmar-rotte'); expect(dialogue()).toBe('edoc-rotte-ramasse');
  });
});
