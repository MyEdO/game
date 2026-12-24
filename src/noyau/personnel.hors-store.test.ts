/**
 * LE PERSONNEL D'UNE ENTREPRISE (MyEdO/game#5481) : les gens que chaque niveau engage, promeut et congédie, à la fondation, à
 * l'Expansion et à la perte d'un niveau ; leur Conscience professionnelle ; ceux qu'un Événement fait partir, absenter ou
 * ajoute ; leur remplacement à la clôture ; le niveau que perd une Entreprise dépeuplée ; l'aide qu'ils donnent aux Tests
 * dans leur ville ; l'ordre de se mettre au travail ; ce qu'en voit chaque siège, et la sauvegarde. Sortes, Activité et
 * héros DÉCLARÉS par la suite. ADE3 06 l.42 ; ADE3 09 l.11, l.27, l.59, l.75 ; ADE3 11 l.21-23 ; AA 09 l.450-471
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { mettreLeMJ, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade, type PoseDe } from './cascade.testkit';
import { applyEffects, runFlow } from './combatEffects';
import { avecLaPosition } from './compagnies';
import { developper } from './developpement';
import { domainesEnVue } from './domainesEnVue';
import { niveauxEffectifs } from './entreprises';
import { clore, tirerSansEffet } from './interlude.testkit';
import { refusDePrendreLOffre } from './lieuFlow';
import { testFlow } from './monde/flow';
import { resetSceneRegistry } from './monde/registreDesScenes';
import { lireSave } from './persistance/save';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { OFFRE_QUI_MET_AU_TRAVAIL } from './worldMap';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { EMPTY_FLOW } from '../engine/flowCore';
import { CONSCIENCE_PROFESSIONNELLE } from '../engine/gages';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { ligneDe } from '../engine/modLine.testkit';
import { refDeRegle } from '../engine/reglesChiffrees';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { cleDuNoeud } from '../data/schemas/grammaire/lieu';

const [FORGE, CLAN] = ['forge-de-fixture', 'clan-de-fixture'];
const [PATRON, ASSOCIE] = ['patron', 'associe'];
const [VILLE, AILLEURS] = [lieuDeTest('ville'), lieuDeTest('ailleurs')];
const BIEN = etablissementDeTest('forge-du-patron');
const REF = { lieu: VILLE, etablissement: BIEN };
const source = { book: 'archives-de-l-empire-3', page: 6 };
const RAGOT = { skill: { id: 'ragot' } };
const niveau = (plus: object) => ({ cout: { montant: { brass: 100 }, payeur: 'heros' }, credit: { minimum: 0, interet: 1 }, source, ...plus });

const LIVRE = {
  'lieux-services.json': [{
    id: FORGE, type: 'lieux-services', label: 'Forge de fixture', icon: 'objet/dague', source, creanciers: ['Prêteur de fixture'],
    niveaux: [
      niveau({}),
      niveau({ personnel: [{ id: 'arpetes', nombre: 1, parInvestisseur: true }, { id: 'veilleurs', nombre: 2 }], apporte: { assistance: { poste: 'arpetes', tests: [RAGOT] } } }),
      niveau({ personnel: [{ id: 'maitres', nombre: 1, parInvestisseur: true }, { id: 'arpetes', nombre: 1 }, { id: 'veilleurs', nombre: 2 }], apporte: { assistance: { poste: 'maitres', tests: [RAGOT], bonus: 20 } } }),
    ],
    marques: [
      { id: 'arpetes', label: 'Arpètes', poste: { conscience: true } },
      { id: 'maitres', label: 'Maîtres', poste: { conscience: true, promu: 'arpetes' } },
      { id: 'veilleurs', label: 'Veilleurs', poste: {} },
    ],
  }, {
    id: CLAN, type: 'lieux-services', label: 'Clan de fixture', icon: 'objet/dague', source, creanciers: ['Prêteur de fixture'],
    niveaux: [niveau({ personnel: [{ id: 'novices', nombre: 6 }], apporte: { assistance: { poste: 'novices', aidants: 1, tests: [RAGOT] } } }), niveau({ personnel: [{ id: 'freres', nombre: 6 }, { id: 'novices', nombre: 6 }] })],
    marques: [{ id: 'novices', label: 'Novices', poste: {} }, { id: 'freres', label: 'Frères', poste: { promu: 'novices' } }],
  }] as never, // ids de fixture hors de l'index des ids (`catalogueAvec`)
};
const CATALOGUE = catalogueAvec(LIVRE);

const ESCROC = refLabel('effectTableRows', { id: 'conscience-escroc' }, undefined, CATALOGUE);

/** La Conscience professionnelle que tire chaque dé, par son nom. */
const DE = { honnete: 1, rancunier: 31, escroc: 56, exigeant: 61, paresseux: 73, improductif: 96 };
type Humeur = keyof typeof DE;

interface Monte { periode?: object[]; catalogue?: typeof CATALOGUE; sorte?: string; niveau?: number; marques?: object[]; investisseurs?: string[]; ici?: typeof VILLE; dette?: object }
/** Le banc : l'Entreprise de la sorte `sorte` au niveau `niveau`, ses gens `marques`, où investissent `investisseurs`, le
 *  groupe au lieu `ici` ; le MJ siège, ses dés tombent en étapes. */
function monter({ catalogue = CATALOGUE, sorte = FORGE, niveau: n = 1, marques = [], investisseurs = [PATRON], ici = VILLE, dette, periode }: Monte = {}): Banc {
  const heros = (id: string) => combattantDeTest({ id, label: id, kind: 'heros', skills: [{ id: 'ragot', advances: 5, characteristic: 'sociabilite' }] });
  const banc = ouvrirLeBanc({ catalogue, graine: 3, desFixes: true, etat: { party: [PATRON, ASSOCIE].map(heros) } });
  const lieu = (id: typeof VILLE) => ({ id, label: id, pos: { x: 0, y: 0 }, scene: { id } });
  banc.setState((s) => ({
    worldMap: { id: 'w', label: 'W', routes: [], places: [{ ...lieu(VILLE), services: [{ id: BIEN, kind: { id: sorte }, niveau: n, ...(marques.length ? { marques } : {}) }] }, lieu(AILLEURS)] } as never,
    tenants: { [cleDuNoeud(REF)]: { heros: { id: PATRON } } } as never,
    entreprises: { [cleDuNoeud(REF)]: { investi: Object.fromEntries(investisseurs.map((id) => [id, 100])), ...(dette ? { dette } : {}), ...(periode ? { periode } : {}) } } as never,
    ...avecLaPosition(s, { lieu: ici }),
  }));
  mettreLeMJ(banc);
  return banc;
}
const service = (banc: Banc) => banc.getState().worldMap!.places[0].services?.[0];
/** Les gens de l'établissement, par poste, ou par poste et Conscience professionnelle (`humeurs`). */
const gens = (banc: Banc) => (service(banc)?.marques ?? []).reduce<Record<string, number>>((n, m) => ({ ...n, [m.id]: (n[m.id] ?? 0) + (m.compte ?? 1) }), {});
const humeurs = (banc: Banc, id: string) => (service(banc)?.marques ?? []).filter((m) => m.id === id).map((m) => [m.conscience?.replace('conscience-', ''), m.compte ?? 1, ...(m.attente ? ['absent'] : [])]);
/** Joue `geste`, les dés des Consciences aux humeurs `tirees` dans l'ordre, honnêtes au-delà, tout autre dé sur `puis`. */
function jouer(banc: Banc, geste: () => void, tirees: Humeur[] = [], puis = 1): Banc {
  const reste = [...tirees];
  geste();
  const pose: PoseDe = (e) => (e.kind === 'conscienceDUnEmploye' ? DE[reste.shift() ?? 'honnete'] : puis);
  draineCascade(banc.getState, 200, pose);
  return banc;
}
const monte = (banc: Banc, tirees?: Humeur[]) => jouer(banc, () => developper(banc.getState, banc.setState, REF), tirees);
const jouerOps = (banc: Banc, ops: object[], tirees?: Humeur[], puis?: number) =>
  jouer(banc, () => applyEffects(banc.getState, banc.setState, [{ type: 'ops', on: 'heros', heroId: PATRON, ops } as never], undefined, undefined, { heroId: PATRON } as never), tirees, puis);
const niveauAtteint = (banc: Banc) => niveauxEffectifs(banc.getState())[cleDuNoeud(REF)];
const honnetes = (id: string, compte: number) => ({ id, compte, conscience: 'conscience-honnete' });
const PLEINE = [honnetes('arpetes', 1), { id: 'veilleurs', compte: 2 }];

beforeEach(resetSceneRegistry);

describe('l’Expansion (ADE3 06 l.42 ; ADE3 11 l.21)', () => {
  it('un niveau engage ses gens, un apprenti par investisseur', () => {
    expect([gens(monte(monter())), gens(monte(monter({ investisseurs: [PATRON, ASSOCIE] })))]).toEqual([{ arpetes: 1, veilleurs: 2 }, { arpetes: 2, veilleurs: 2 }]);
  });
  it('le niveau suivant promeut l’apprenti, qui garde sa Conscience, et en engage un neuf', () => {
    const banc = monte(monte(monter(), ['exigeant']), ['paresseux']);
    expect([gens(banc), humeurs(banc, 'maitres'), humeurs(banc, 'arpetes')]).toEqual([{ maitres: 1, arpetes: 1, veilleurs: 2 }, [['exigeant', 1]], [['tire-au-flanc', 1]]]);
  });
  it('les recrues deviennent membres, d’autres recrues prennent leur place ; les disparus ne reviennent pas', () => {
    expect([gens(monte(monter({ sorte: CLAN, marques: [{ id: 'novices', compte: 6 }] }))), gens(monte(monter({ sorte: CLAN, marques: [{ id: 'novices', compte: 4 }] })))])
      .toEqual([{ freres: 6, novices: 6 }, { freres: 6, novices: 4 }]);
  });
  it('un établissement bâti engage les gens de son niveau', () => {
    const banc = monter({ ici: AILLEURS });
    applyEffects(banc.getState, banc.setState, [{ type: 'batir', sorte: { id: CLAN }, entreprise: { apports: { [PATRON]: 100 } } } as never], undefined, undefined, { heroId: PATRON } as never);
    expect(banc.getState().worldMap!.places[1].services?.[0].marques).toEqual([{ id: 'novices', compte: 6 }]);
  });
});

describe('la perte d’un niveau (ADE3 09 l.11)', () => {
  it('le maître redevient apprenti, les gens de trop sont congédiés', () => {
    const banc = jouerOps(monter({ niveau: 3, marques: [honnetes('maitres', 1), { ...honnetes('arpetes', 1), conscience: 'conscience-exigeant' }, { id: 'veilleurs', compte: 2 }] }), [{ op: 'niveauPerdu' }]);
    expect([service(banc)?.niveau, gens(banc)]).toEqual([2, { arpetes: 1, veilleurs: 2 }]);
  });
  it('ne congédie que ceux de trop, et n’engage personne', () => {
    const apres = (marques: object[]) => gens(jouerOps(monter({ niveau: 3, marques }), [{ op: 'niveauPerdu' }]));
    expect([apres([{ id: 'veilleurs', compte: 1 }]), apres([honnetes('arpetes', 4), { id: 'veilleurs', compte: 2 }])]).toEqual([{ veilleurs: 1 }, { arpetes: 4, veilleurs: 2 }]);
  });
  it('le rancunier congédié, niveau perdu ou boutique fermée, ternit la réputation de chaque investisseur (AA 09 l.462)', () => {
    const banc = jouerOps(monter({ niveau: 2, investisseurs: [PATRON, ASSOCIE], marques: [{ id: 'arpetes', compte: 1, conscience: 'conscience-rancunier' }, honnetes('arpetes', 1), { id: 'veilleurs', compte: 2 }] }), [{ op: 'niveauPerdu' }]);
    expect(gens(banc)).toEqual({});
    const temoin = monter();
    const fiche = (b: Banc, id: string) => b.getState().party.find((h) => h.id === id);
    const faillite = jouerOps(monter({ investisseurs: [PATRON, ASSOCIE], marques: [{ id: 'arpetes', compte: 1, conscience: 'conscience-rancunier' }] }), [{ op: 'niveauPerdu' }]);
    expect([service(faillite)?.niveau, gens(faillite)]).toEqual([undefined, {}]);
    for (const id of [PATRON, ASSOCIE]) expect([fiche(banc, id), fiche(faillite, id)]).toEqual([expect.not.objectContaining(fiche(temoin, id)!), expect.not.objectContaining(fiche(temoin, id)!)]);
  });
});

describe('les Événements', () => {
  it('l’un s’absente et revient à l’interlude suivant (ADE3 09 l.27)', () => {
    const banc = jouerOps(monter({ niveau: 2, marques: PLEINE }), [{ op: 'demarquer', auHasard: true, absents: true }]);
    expect(humeurs(banc, 'arpetes')).toEqual([['honnete', 1, 'absent']]);
    banc.setState({ screen: 'interlude' });
    banc.actions.ouvrirLInterlude(1);
    tirerSansEffet(banc.getState);
    expect(humeurs(banc, 'arpetes')).toEqual([['honnete', 1]]);
  });
  it('l’un s’en va, au dé (ADE3 09 l.59)', () => {
    const parti = (de: number) => gens(jouerOps(monter({ niveau: 2, marques: PLEINE }), [{ op: 'demarquer', auHasard: true }], [], de));
    expect([parti(1), parti(3)]).toEqual([{ veilleurs: 2 }, { arpetes: 1, veilleurs: 1 }]);
  });
  it('un de plus au premier poste, sa Conscience tirée (ADE3 09 l.75)', () => {
    expect(humeurs(jouerOps(monter({ niveau: 2, marques: PLEINE }), [{ op: 'marquer', compte: 1 }], ['exigeant']), 'arpetes')).toEqual([['honnete', 1], ['exigeant', 1]]);
  });
});

describe('la clôture de l’interlude (ADE3 09 l.59)', () => {
  /** Les gens après une clôture d'interlude. */
  const apresCloture = (marques: object[]) => {
    const banc = monter({ niveau: 2, marques });
    banc.setState({ screen: 'interlude' });
    banc.actions.ouvrirLInterlude(1);
    tirerSansEffet(banc.getState);
    jouerOps(banc, [{ op: 'demarquer', marques: ['veilleurs'], sorte: { id: FORGE }, n: 1, absents: true }]);
    clore(banc);
    return gens(banc);
  };
  it('remplace les partis, ni les absents ni ceux de trop', () => {
    expect([apresCloture([{ id: 'veilleurs', compte: 2 }]), apresCloture([honnetes('arpetes', 3), { id: 'veilleurs', compte: 2 }])]).toEqual([{ arpetes: 1, veilleurs: 2 }, { arpetes: 3, veilleurs: 2 }]);
  });
});

describe('l’Entreprise dépeuplée (ADE3 09 l.11)', () => {
  it('perd les avantages du niveau dont plus de la moitié des gens manquent, et les retrouve avec eux', () => {
    const marques = (n: number) => [{ id: 'novices', compte: n }];
    expect([12, 6, 5, 2].map((n) => niveauAtteint(monter({ sorte: CLAN, niveau: 2, marques: marques(n) })))).toEqual([2, 2, 1, 1]);
  });
});

describe('leur aide (ADE3 11 l.21-23)', () => {
  /** Le bonus de Soutien du Test de Ragot, l'autre héros compris, et le nombre des aidants. */
  const soutien = (banc: Banc) => {
    runFlow(banc.getState, banc.setState, testFlow({ skill: { id: 'ragot' }, difficulty: 'intermediaire' }, EMPTY_FLOW, EMPTY_FLOW));
    const ligne = ligneDe(banc.getState().pendingTest?.mods, refDeRegle('soutien'));
    return ligne && [ligne.value, ligne.by?.length];
  };
  const maitres = [honnetes('maitres', 1), ...PLEINE];
  it('dans leur ville, 10 par l’apprenti, 20 par le maître ; nulle part ailleurs', () => {
    expect([soutien(monter({ niveau: 2, marques: PLEINE })), soutien(monter({ niveau: 3, marques: maitres })), soutien(monter({ niveau: 3, marques: maitres, ici: AILLEURS })), soutien(monter())])
      .toEqual([[20, 2], [40, 3], [10, 1], [10, 1]]);
  });
  it('le groupe qui part les laisse, celui qui revient les retrouve', () => {
    const banc = monter({ niveau: 2, marques: PLEINE });
    const aller = (lieu: typeof VILLE) => { banc.setState((s) => avecLaPosition(s, { lieu })); };
    const aides = () => banc.getState().party.find((h) => h.id === PATRON)?.passifsProjetes?.length ?? 0;
    const releve = [aides()];
    for (const lieu of [AILLEURS, VILLE]) { aller(lieu); releve.push(aides()); }
    expect(releve).toEqual([1, 0, 1]);
  });
  it('un par personne à l’œuvre, sous le Bonus de qui jette le dé, ou autant qu’en dit le niveau (LDB 12 l.198 ; ADE3 14 l.27)', () => {
    const groupe = (n: number) => soutien(monter({ niveau: 2, marques: [honnetes('arpetes', n), { id: 'veilleurs', compte: 2 }] }));
    expect([groupe(1), groupe(2), groupe(9), soutien(monter({ sorte: CLAN, niveau: 2, marques: [{ id: 'novices', compte: 6 }, { id: 'freres', compte: 6 }] }))]).toEqual([[20, 2], [30, 3], [30, 3], [20, 2]]);
  });
  it('un maître sous un niveau suspendu aide en apprenti ; l’apprenti aide seul quand le maître manque ; l’Expansion passagère prête les siens (ADE3 09 l.11, l.115)', () => {
    const dette = { montant: 10, creancier: 'Prêteur de fixture', impayes: 0, niveauSuspendu: true };
    const periode = [{ op: { op: 'niveauProvisoire', pourLaProchaineAventure: 'jusquALaFin' }, rangee: 'fixture' }];
    expect([
      soutien(monter({ niveau: 3, dette, marques: [honnetes('maitres', 1), { id: 'veilleurs', compte: 2 }] })),
      soutien(monter({ niveau: 3, marques: [{ ...honnetes('maitres', 1), attente: true }, ...PLEINE] })),
      soutien(monter({ niveau: 2, periode, marques: PLEINE })), soutien(monter({ periode })),
    ]).toEqual([[20, 2], [20, 2], [40, 3], [20, 2]]);
  });
});

describe('l’ordre de se mettre au travail (AA 09 l.467)', () => {
  it('s’offre à qui tient l’Entreprise tant qu’un employé n’y est pas tenu, une fois', () => {
    const banc = monter({ niveau: 2, marques: PLEINE });
    expect(refusDePrendreLOffre(banc.getState(), BIEN, OFFRE_QUI_MET_AU_TRAVAIL)).toBeNull();
    jouerOps(banc, [{ op: 'mettreAuTravail', etablissement: { lieu: { id: VILLE }, etablissement: { id: BIEN } } }]);
    expect(service(banc)?.ordre).toBe(true);
    expect(refusDePrendreLOffre(banc.getState(), BIEN, OFFRE_QUI_MET_AU_TRAVAIL)).not.toBeNull();
  });
});

describe('ce qu’en voit chaque siège, et la sauvegarde', () => {
  const marques = [honnetes('arpetes', 1), { id: 'arpetes', compte: 1, conscience: 'conscience-escroc', attente: true }, { id: 'veilleurs', compte: 2 }];
  it('la sauvegarde rend les mêmes gens, et refuse un poste ou une Conscience inconnus, ou deux lignes de même Conscience', () => {
    const banc = monter({ niveau: 2, marques });
    const texte = sauverLeBanc(banc);
    const rouvert = monter();
    chargerSurLeBanc(rouvert, texte);
    expect(service(rouvert)?.marques).toEqual(marques);
    const relue = (gens: object[]) => {
      const save = JSON.parse(texte) as { data: { worldMap: { places: { services: { marques: object[] }[] }[] } } };
      save.data.worldMap.places[0].services[0].marques = gens;
      return typeof lireSave(JSON.stringify(save), null, CATALOGUE);
    };
    expect([marques, [{ id: 'inconnu', compte: 1 }], [marques[0], marques[0]], [{ ...marques[0], conscience: 'inconnue' }], [{ ...marques[0], id: 'veilleurs' }]].map(relue)).toEqual(['object', 'string', 'string', 'string', 'string']);
  });
  it('le MJ lit les Consciences, le joueur les nombres', () => {
    const banc = monter({ niveau: 2, marques });
    const vue = JSON.stringify(domainesEnVue(banc.getState()));
    mettreLeMJ(banc, false);
    const joueur = JSON.stringify(domainesEnVue(banc.getState()));
    expect([vue.includes(ESCROC), joueur.includes(ESCROC), joueur.includes('Veilleurs')]).toEqual([true, false, true]);
  });
});

it('règle éteinte, personne ne tire de Conscience', () => {
  const banc = monter({ catalogue: catalogueAvec(LIVRE, { ...CATALOGUE.composition, regles: { [CONSCIENCE_PROFESSIONNELLE]: false } }) });
  expect(humeurs(monte(banc), 'arpetes')).toEqual([[undefined, 1]]);
});
