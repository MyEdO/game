/**
 * « Mort sur le Reik Compagnon », les gens du fleuve : la rive (MSRC 35, 36, 42 et 44), les pirates de Vieth (MSRC 43)
 * et le Seigneur des tombes (MSRC 69 à 71), sur le paquet RÉEL. Aucune donnée de fixture. #7704
 */
import { SOURCE_DE_TEST } from '../../../src/noyau/bourse.testkit';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetDesFixes } from '../../../src/engine/fixedDie';
import { moralDeTest } from '../../../src/engine/moralDeTest.testkit';
import { tableTotale } from '../../../src/lib/tableTotale';
import { creditBourse } from '../../../src/noyau/bourseFlow';
import { applyEffects } from '../../../src/noyau/effets/effets';
import { positionDuGroupe } from '../../../src/noyau/compagnies';
import { draineCascade } from '../../../src/noyau/cascade.testkit';
import {
  apprend,
  banc,
  cachee,
  dialogue,
  depuis,
  duo,
  entite,
  gagner,
  gagnes,
  get,
  jouerLaCampagne,
  lancer,
  lire,
  objectifs,
  offertes,
  passerLaNuit,
  px,
  repondre,
  sous,
  suivre,
  tomber,
  toucher,
  unPas,
  voir,
} from '../../../src/noyau/campagneJouee.testkit';
import { diligenceCampaign } from '../campagnes';

jouerLaCampagne(diligenceCampaign);
afterEach(() => { resetDesFixes(); vi.restoreAllMocks(); });
const RATE = 99, BORD = 'msrc-au-bord-du-reik', VIETH = 'msrc-les-pirates-de-vieth', FLEUVE = 'msrc-au-milieu-du-reik', PORT = 'altdorf-le-port';
/** Le tome joué jusqu'au Reik : Altdorf réglée, la barge libre de partir. */
const EN_ROUTE = { 'msr-port-denonces': true, 'msr-ch1-peage-paye': true, 'msr-ch1-clos': true, 'msr-ch2-clos': true };
const su = (id: string) => get().flags[`msrc-${id}`] === true;
const ou = () => get().scene?.id;
const tous = (n: number) => get().party.map(() => n);
/** Les pages du tome que l'arrivée ouvre se referment, puis celle du Compagnon. */
function arriver(): void {
  unPas();
  for (let i = 0; i < 6 && dialogue()?.startsWith('msr-'); i++) { lire(); unPas(); }
}
const dormir = () => { passerLaNuit(); for (let i = 0; i < 8 && get().pendingRest; i++) get().fenetreFermer('repos'); };
/** `scene`, le groupe et sa barge, les drapeaux `ids` posés, `or` couronnes en poche ; un pas ouvre ce qui attend. */
function a(scene: string, ids: string[] = [], or = 0, autres: Record<string, boolean> = {}): void {
  lancer(duo(), scene, { 'edo-ch9-clos': true, 'msr-ch1-bateau': true, ...autres, ...Object.fromEntries(ids.map((i) => [`msrc-${i}`, true])) });
  banc.setState({ vessel: { uid: 'la-barge', vehicleId: 'barge-fluviale', label: 'Le Bérébéli', jauges: moralDeTest() } });
  depuis('kemperbad');
  if (or) creditBourse(get, banc.setState, get().party[0].id, { gold: or, silver: 0, brass: 0 }, SOURCE_DE_TEST);
  arriver();
}

describe('une marchande, puis la patrouille (MSRC, chapitres 35 et 44)', () => {
  const sophie = (...suite: string[]) => { a(BORD, ['sophie-croisee'], 5); expect(dialogue()).toBe('msrc-bord-sophie'); suivre('fleuve', 'famille', ...suite, 'suite'); expect([dialogue(), su('controle'), cachee('hauser')]).toEqual(['msrc-bord-patrouille', true, false]); };

  it('les caisses prises, l’esquif rejoint : Gertrud et Hauser se battent avec vous, et gardent leurs comptes', () => {
    sophie('faveur', 'accepter'); expect([su('fret'), objectifs().includes('msrc-hilma')]).toEqual([true, true]);
    suivre('causer', 'suite', 'suite'); apprend('voile', 'chaland'); repondre('suivre', 1); expect(dialogue()).toBe('msrc-bord-rejoints'); const xp = px(); repondre('main');
    expect(get().battle!.combatants.filter((c) => c.camp === 'groupe').map((c) => c.id)).toEqual(expect.arrayContaining(['gertrud', 'hauser']));
    gagner(); expect(dialogue()).toBe('msrc-bord-le-rapport'); suivre('complices', 'fin'); expect([gagnes(xp), su('controle'), entite('gertrud')]).toEqual([tous(25), false, undefined]);
    toucher('les-amarres', 'partir'); expect(get().worldMapOpen).toBe(true);
  });

  it('on dit tout, ou l’on paie, ou l’on ouvre les caisses', () => {
    sophie('faveur', 'accepter'); suivre('dire', 'suite'); expect([su('fret'), su('sophie-trahie'), objectifs().includes('msrc-hilma')]).toEqual([false, true, false]); suivre('suite', 'rester', 'rien', 'suite', 'fin'); expect(su('controle')).toBe(false);
    sophie('faveur', 'accepter'); suivre('connue', 'suite', 'suite', 'rester', 'payer', 'suite', 'fin'); expect([su('fret'), su('controle')]).toEqual([true, false]);
    sophie('faveur', 'accepter'); suivre('causer', 'suite', 'suite', 'rester', 'ouvrir'); expect([dialogue(), su('fret')]).toEqual(['msrc-bord-l-amende', false]);
  });

  it('l’amulette de Hauser : ce qu’il ne dit pas, à qui regarde bien', () => {
    sophie('faveur', 'refuser'); expect(su('fret')).toBe(false); suivre('causer', 'suite', 'suite', 'rester', 'amulette'); repondre('regarder', 1); expect(dialogue()).toBe('msrc-bord-le-pere'); suivre('dire', 'fin'); expect(su('controle')).toBe(false);
    sophie('faveur', 'refuser'); suivre('causer', 'suite', 'suite'); repondre('suivre', RATE); expect(dialogue()).toBe('msrc-bord-semes'); repondre('fin'); expect(entite('bateau-de-patrouille')).toBeUndefined();
  });
});

describe('les naufrageurs (MSRC, chapitre 42)', () => {
  const bathilda = () => { a(BORD, ['naufrageurs-croises'], 5); expect(dialogue()).toBe('msrc-bord-bathilda'); };

  it('un détail trahit Bathilda ; le coude, Ritter, puis elle', () => {
    bathilda(); repondre('detail'); repondre('observer', 1); expect([dialogue(), su('bathilda-percee')]).toEqual(['msrc-bord-percee', true]); suivre('attaquer', 'attaquer'); gagner('ritter'); expect(dialogue()).toBe('msrc-bord-la-place');
    const xp = px(); repondre('dents'); expect(get().battle!.combatants.map((c) => c.id)).not.toContain('naufrageur-3'); gagner('bathilda'); expect([dialogue(), gagnes(xp)]).toEqual(['msrc-bord-le-coffre', tous(30)]);
  });

  it('le faux pilote mène au banc de sable, et l’on y perd sa bourse', () => {
    bathilda(); suivre('merci', 'fleuve'); repondre('jauger', RATE); expect(dialogue()).toBe('msrc-bord-le-banc'); repondre('attaquer'); tomber(); expect(dialogue()).toBe('msrc-bord-pilles'); repondre('fin'); expect(get().dialogue).toBeFalsy();
  });

  it('on le démasque et l’on passe, ou l’on fait le tour', () => {
    bathilda(); suivre('merci', 'fleuve'); repondre('jauger', 1); expect(dialogue()).toBe('msrc-bord-demasque'); apprend('voile', 'chaland'); const xp = px(); repondre('passer', 1); expect([dialogue(), gagnes(xp), entite('ritter')]).toEqual(['msrc-bord-passes', tous(10), undefined]);
    bathilda(); suivre('merci', 'tour'); expect(dialogue()).toBe('msrc-bord-le-tour'); lire(); toucher('les-amarres', 'partir'); expect(get().worldMapOpen).toBe(true);
  });
});

describe('Isabelle, Klaus et le graf (MSRC, chapitre 36)', () => {
  it('une dame et trois cochons montent à bord', () => {
    a(BORD, ['isabelle-croisee'], 5); suivre('boris', 'aider', 'emmener'); expect([dialogue(), su('isabelle-a-bord')]).toEqual(['msrc-bord-les-cochons', true]); repondre('conseil'); expect([su('isabelle-prevenue'), entite('cochon-1')]).toEqual([true, undefined]);
    a(BORD, ['isabelle-croisee'], 5); suivre('aider', 'refuser'); expect([dialogue(), su('isabelle-a-bord')]).toEqual(['msrc-bord-sans-isabelle', false]);
  });

  it('Klaus soigné montre le camp, et le graf est délivré', () => {
    a(BORD, ['klaus-croise', 'klaus-connu']); repondre('reconnaitre'); apprend('guerison'); repondre('soigner', 1); expect([dialogue(), su('klaus-debout')]).toEqual(['msrc-bord-klaus-parle', true]); repondre('aller'); gagner(); expect([dialogue(), su('graf-delivre')]).toEqual(['msrc-bord-le-graf', true]); suivre('basilic', 'fin'); expect(entite('graf-wilhelm')).toBeUndefined();
  });

  it('on le porte en ville, ou l’on perd au camp', () => {
    a(BORD, ['klaus-croise']); repondre('soigner', RATE); repondre('ville'); expect(dialogue()).toBe('msrc-bord-klaus-en-ville');
    a(BORD, ['klaus-croise']); repondre('soigner', RATE); repondre('aller'); tomber(); expect([dialogue(), su('graf-delivre')]).toEqual(['msrc-bord-manques', false]);
  });
});

describe('les pirates de Vieth (MSRC, chapitre 43)', () => {
  const derive = (ids: string[] = []) => { a(VIETH, ids, 30); expect(dialogue()).toBe('msrc-pirates-la-barge'); };

  it('on les voit sous la bâche, on les surprend, et le fleuve est à vous', () => {
    derive(); repondre('regarder', 1); expect(dialogue()).toBe('msrc-pirates-vus-d-avance'); const xp = px(); repondre('surprendre'); gagner('vieth'); expect([dialogue(), su('pirates-finis'), gagnes(xp)]).toEqual(['msrc-pirates-a-l-eau', true, tous(30)]); repondre('fin'); expect(get().worldMapOpen).toBe(true);
  });

  it('on file à la voile, ou l’on paie', () => {
    derive(); apprend('voile', 'chaland'); repondre('filer', 1); expect([dialogue(), su('pirates-finis')]).toEqual(['msrc-pirates-semes', true]);
    derive(); repondre('filer', RATE); expect(dialogue()).toBe('msrc-pirates-bonjour'); const avant = sous(); suivre('payer', 'fin'); expect([sous() < avant, su('pirates-finis')]).toEqual([true, true]);
  });

  it('Marisella a des principes : on la raisonne, ou l’on se bat et l’on perd', () => {
    derive(); suivre('approcher', 'chapeau', 'voir'); repondre('raison', 1); expect([dialogue(), su('pirates-finis')]).toEqual(['msrc-pirates-un-pirate-honnete', true]);
    derive(); suivre('approcher', 'chapeau', 'voir'); repondre('dogme', RATE); expect(dialogue()).toBe('msrc-pirates-le-chapeau'); repondre('battre'); tomber(); expect([dialogue(), su('pirates-finis')]).toEqual(['msrc-pirates-pilles', true]);
  });

  it('Boris revoit Isabelle : il rentre, et se bat pour elle', () => {
    derive(['isabelle-a-bord']); suivre('approcher', 'boris'); repondre('couper', 1); expect(dialogue()).toBe('msrc-pirates-boris-rentre'); repondre('battre'); expect(get().battle!.combatants.find((c) => c.id === 'vieth-boris')!.camp).toBe('groupe'); gagner('vieth'); expect(su('pirates-finis')).toBe(true);
    derive(['isabelle-a-bord', 'isabelle-prevenue']); suivre('approcher', 'boris', 'attendre'); expect(dialogue()).toBe('msrc-pirates-boris-rentre');
    derive(['isabelle-a-bord']); suivre('approcher', 'boris', 'attendre'); expect(dialogue()).toBe('msrc-pirates-les-cochons');
  });

  it('Sigfrida tire la première', () => { derive(['sigfrida-amie']); suivre('approcher', 'sigfrida'); expect(dialogue()).toBe('msrc-pirates-sigfrida'); repondre('battre'); expect(get().battle).toBeTruthy(); });
});

describe('le Seigneur des tombes (MSRC, chapitres 69 à 71)', () => {
  const ciel = (...des: number[]) => { suivre('ciel', 'attendre'); repondre('savoir', ...des); if (dialogue() === 'msrc-tombes-les-charognards') repondre('suite'); repondre('tenir', 1); };

  it('une belle journée, trois points dans le ciel, et un ruban rouge', () => {
    a(FLEUVE, ['moines-a-bord', 'moines-en-route']); expect(dialogue()).toBe('msrc-tombes-belle-journee'); repondre('fin');
    apprend('savoir', 'theologie'); apprend('savoir', 'necromancie'); voir('marcus'); repondre('qui', 1); suivre('suite', 'synode', 'altdorf', 'fin'); expect([su('marcus-connu'), su('heresie')]).toEqual([true, true]); voir('martin'); suivre('jamais', 'pere');
    ciel(1); gagner(); expect([dialogue(), su('tombes-attaque')]).toEqual(['msrc-tombes-l-egratignure', true]); suivre('soigner', 'suite'); repondre('attraper', 1); expect(dialogue()).toBe('msrc-tombes-le-ruban'); repondre('fin'); expect([su('marcus-mort'), su('seigneur-des-tombes')]).toEqual([true, true]);
    expect(get().worldMapOpen).toBe(true);
  });

  it('les charognards gagnent, et emportent le père Marcus', () => {
    a(FLEUVE, ['moines-a-bord', 'moines-en-route']); suivre('ciel', 'attendre', 'abri'); repondre('tenir', RATE); tomber(); expect([dialogue(), entite('marcus')]).toEqual(['msrc-tombes-emporte', undefined]); repondre('barre', RATE); expect(dialogue()).toBe('msrc-tombes-la-rive'); repondre('suite'); repondre('laisser'); expect(dialogue()).toBe('msrc-tombes-le-ruban');
  });

  it('partis du quai numéro sept, on rentre à Altdorf d’une traite', () => {
    a(FLEUVE, ['tombes-au-quai-sept', 'tombes-au-fleuve', 'tombes-attaque']); applyEffects(banc.getState, banc.setState, [{ type: 'startDialogue', dialogue: { id: 'msrc-tombes-le-ruban' } }]); repondre('fin'); expect(dialogue()).toBe('msrc-tombes-vers-altdorf'); repondre('fin'); dormir(); expect(ou()).toBe(PORT); arriver(); expect(su('civiere')).toBe(true);
  });

  const auPort = () => { a(PORT, ['marcus-mort', 'seigneur-des-tombes'], 2); expect([dialogue(), su('civiere'), cachee('martin-au-port')]).toEqual(['msrc-tombes-le-quai', true, false]); };

  it('le mort parle sur le quai ; on le couche, et l’on remonte la piste', () => {
    auPort(); apprend('savoir', 'magie'); suivre('porter'); repondre('regarder', 1); expect(dialogue()).toBe('msrc-tombes-le-mort-parle'); repondre('plaquer', 1); expect(dialogue()).toBe('msrc-tombes-coupe-court'); repondre('suite'); repondre('sorts', 1); expect(dialogue()).toBe('msrc-tombes-trois-sorts'); suivre('partir', 'courir', 'marcher');
    expect(offertes()).toEqual(['porte']); suivre('porte', 'traquer', 'finir', 'boire', 'fin', 'fin'); expect([su('ch17-clos'), entite('marcus-au-port')]).toEqual([true, undefined]);
  });

  it('on l’écoute jusqu’au bout, ou l’on cherche une manche dans la foule', () => {
    auPort(); suivre('suivre'); repondre('regarder', RATE); suivre('ecouter', 'suite', 'partir', 'marcher'); expect(offertes()).toEqual(['suite']); suivre('suite', 'finir', 'fin', 'fin'); expect(su('ch17-clos')).toBe(true);
    auPort(); suivre('suivre'); repondre('regarder', 1); repondre('foule', 1); expect(dialogue()).toBe('msrc-tombes-la-manche'); repondre('suite'); expect(dialogue()).toBe('msrc-tombes-le-bouquet');
  });
});

describe('les rencontres de la carte, et le voyage qui reprend', () => {
  /** La route descend jour après jour, jusqu'à une scène ou au bout. */
  function voguer(): void {
    const depart = ou();
    for (let i = 0; i < 30 && get().travelPlan && ou() === depart; i++) { draineCascade(banc.getState); if (get().pendingRest) get().fenetreValider('repos'); get().fenetreFermer('recitDeVoyage'); }
    draineCascade(banc.getState);
  }
  const TOUR = 'chantier-de-la-tour', QUAIS = 'kemperbad-les-quais', WITTGENSTEIN = 'le-reik-sous-wittgenstein', GRISSENWALD = 'grissenwald';

  it.each([
    ['route-altdorf-tour', PORT, [], BORD, 'msrc-bord-sophie'],
    ['route-tour-kemperbad', TOUR, ['msr-tour-arretes'], 'msrc-repos-du-haleur', 'msrc-haleur-le-soir'],
    ['route-tour-kemperbad-retour', QUAIS, ['msrc-moines-a-bord'], FLEUVE, 'msrc-tombes-belle-journee'],
    ['route-kemperbad-wittgenstein', QUAIS, [], BORD, 'msrc-bord-bathilda'],
    ['route-kemperbad-wittgenstein', QUAIS, ['msrc-naufrageurs-croises', 'msr-ch4-clos'], VIETH, 'msrc-pirates-la-barge'],
    ['route-kemperbad-wittgenstein-retour', WITTGENSTEIN, ['msr-ch3-clos'], BORD, 'msrc-bord-klaus'],
    ['route-wittgenstein-grissenwald', WITTGENSTEIN, [], 'maria-borger', undefined],
    ['route-wittgenstein-grissenwald-retour', GRISSENWALD, [], BORD, 'msrc-bord-isabelle'],
  ] as const)('%s depuis %s, %s : on accoste en %s', (route, lieu, flags, scene, page) => {
    a(lieu, [], 20, { ...EN_ROUTE, ...tableTotale(flags, () => true) });
    lire(); depuis(lieu); get().partirEnVoyage(route, 'barge-fluviale', { classeId: 'pont' }); voguer(); expect(ou()).toBe(scene); unPas(); expect(dialogue()).toBe(page);
  });

  it('une marchande d’abord, puis la tour', () => {
    a(PORT, [], 20, EN_ROUTE); lire(); depuis(PORT); get().partirEnVoyage('route-altdorf-tour', 'barge-fluviale', { classeId: 'pont' }); voguer(); unPas(); suivre('faveur', 'refuser', 'suite', 'causer', 'suite', 'suite', 'rester', 'rien', 'suite', 'fin');
    toucher('les-amarres', 'partir'); get().fenetreFermer('carteDuMonde'); get().reprendreLeVoyage(); voguer(); expect(positionDuGroupe(get())?.lieu).toBe(TOUR);
  });

  it('la Maria Borger repart sans vous', () => {
    a('maria-borger', [], 5); voir('bernhardt'); suivre('conge', 'partir'); expect(get().flags['maria-borger-reglee']).toBe(true); toucher('bitte', 'partir'); expect(get().worldMapOpen).toBe(true);
  });
});
