/**
 * LE GROUPE EN SCÈNE (MyEdO/game#7827, `src/hote/enScene.ts`) : le fil de l'histoire, qui l'on peut aborder, la
 * conversation et ce que chaque réponse vaut ; les origines que le groupe ouvre (`originesDuGroupe`), la personne de la
 * scène engagée à gages, la reprise d'une conversation, l'Ambition quittée pour une autre. Scène et carte CONSTRUITES.
 */
import { describe, expect, it } from 'vitest';
import { totalDesBourses } from '../noyau/bourseFlow';
import { ouvrirLeBanc, type Banc } from '../noyau/banc.testkit';
import { draineCascade } from '../noyau/cascade.testkit';
import { engage } from '../noyau/creation/engagement.testkit';
import { lieuDeTest, regionDeTest } from '../engine/lieuDeTest.testkit';
import { registerScene, resetSceneRegistry } from '../noyau/monde/registreDesScenes';
import { type Scene, type SceneEntity } from '../noyau/monde/scene';
import { emptyNarratif } from '../noyau/monde/campaignNarratif';
import { applyEffects, relireLesConditionsDEtat } from '../noyau/effets/effets';
import { originesDuGroupe } from '../noyau/origines';
import { porteursEnVue } from '../noyau/interactionsDExploration';
import { departVers } from '../noyau/tourDeCampagne/gestes';
import { jetsEnVue } from '../noyau/jetsEnVue';
import type { CatalogueDeLaPartie } from '../noyau/machinerieDuNoyau';
import { avecLaPosition } from '../noyau/compagnies';
import { ecrireActeur } from '../noyau/monde/combatants';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { chebyshev } from '../engine/grid';
import { argentEnMots, fromBrass, toBrass } from '../engine/money';
import { joursParSemaine } from '../engine/clock';
import { coutDUnJour } from '../engine/trainDeVie';
import { REGLAGE } from '../noyau/tourDeCampagne.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { plateauEnVue } from './figurinesEnVue';
import { projeter } from './projection';
import { composerLeJeu } from './catalogue';
import { mondeEnVue } from '../noyau/carteEnVue';
import { carteEnScene, lieuxVoisins } from './carteEnScene';
import { enScene, groupeEnScene } from './enScene';
import { preparatifsEnScene } from './preparatifsEnScene';
import { departEnVue } from '../noyau/preparerLeDepart';
import { gagesAVenir } from '../noyau/gages';
import { semaineCourante } from '../engine/gages';
import type { Ambition, Origine } from '../data/schemas/defs-scenes/narratif';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import type { WorldMap } from '../noyau/worldMap';
import { lieuxServices } from '../data';
import { t } from '../i18n';
import { fixtureText } from '../i18n/fixtureText';
import { zonesDeLEcran } from './ecran/ensemble';
import { fenetreADessiner } from './gestes';
import type { Jeu } from '../noyau/index';
import { emptyScene } from '../noyau/monde/sceneNeuve';

const [PORT, VILLE_HAUTE, RUINE] = ['port-de-fixture', 'haut-de-fixture', 'ruine-de-fixture'].map((id) => lieuDeTest(id));
const [CITE, BOURG] = [regionDeTest('cite-en-scene'), regionDeTest('bourg-en-scene')];
const CARTE = {
  id: 'carte', label: 'Carte',
  regions: [{ id: CITE, label: 'Cité', milieux: ['ville' as never], provenanceDesMilieux: { maison: 'cité de la fixture' } }],
  places: [
    { id: PORT, label: 'Le Port', pos: { x: 0, y: 0 }, scene: { id: 'port' }, region: { id: CITE } },
    { id: VILLE_HAUTE, label: 'La Ville haute', pos: { x: 5, y: 0 }, scene: { id: 'haut' }, region: { id: CITE } },
    { id: RUINE, label: 'La Ruine', pos: { x: 50, y: 0 }, scene: { id: 'ruine' } },
  ],
  routes: [{ id: 'piste', a: { id: PORT }, b: { id: RUINE }, km: 60, modes: ['pied'] }],
} as unknown as WorldMap;

const effet = (e: Effect) => ({ kind: 'effet' as const, effet: e });
const drapeau = (flag: string): Effect => ({ type: 'setFlag', flag, value: true });
const DIALOGUE = {
  id: 'causer', start: { id: 'bonjour' },
  reprises: [{ when: { kind: 'flag', expr: 'deja-vue' }, noeud: { id: 'encore' } }],
  nodes: [
    { id: 'bonjour', desc: 'Que voulez-vous ?', choix: [
      { id: 'payer', label: 'Payer.', price: { montant: { brass: 24 }, payeur: 'groupe' }, next: { id: 'encore' } },
      { id: 'mentir', label: 'Mentir.', flow: { kind: 'test', test: { skill: { id: 'charme' }, difficulty: 'intermediaire', label: 'Mentir' }, reussite: effet(drapeau('cru')), echec: effet(drapeau('demasque')) } },
      { id: 'engager', label: 'Venez avec moi.', flow: effet({ type: 'engagerAGages', personne: { entite: { id: 'ada' } } } as Effect), next: { id: 'encore' } },
      { id: 'partir', label: 'Au revoir.' },
    ] },
    { id: 'encore', desc: 'Encore vous.', choix: [{ id: 'partir', label: 'Au revoir.' }] },
  ],
};
const PERSONNE = { id: 'ada', kind: 'personnage', pos: { x: 4, y: 2 }, label: 'Ada', dialogueId: { id: 'causer' }, creature: { id: 'humain' }, carrieres: { soldat: 1 }, appearance: { sex: 'femme' } } as unknown as SceneEntity;

const AMBITION = (id: string): Ambition => ({
  id, titre: `Titre de ${id}`, desc: 'Le récit.', sorte: { id: 'ambition-longue' },
  etapes: [{ id: `${id}-fin`, desc: 'La fin.', when: { kind: 'flag', expr: `${id}-fin` } }],
});
const ORIGINES = [
  { id: 'ouverte', titre: 'Ouverte', desc: 'Le récit.', selonLePersonnage: [{ when: { kind: 'flag', expr: 'jamais' }, desc: 'Non.' }, { when: { kind: 'flag', expr: '!jamais' }, desc: 'Pour vous.' }] },
  { id: 'reservee', titre: 'Réservée', desc: 'Le récit.', when: { kind: 'flag', expr: 'initie' }, refus: { texte: 'Il faut être initié.' } },
] as unknown as Origine[];

/** Le groupe de `heros` au port, face à Ada ; la scène sans mur ni autre porteur. */
function auPort(heros: readonly string[] = ['h1'], changer: (scene: Scene) => void = () => {}, etat: Partial<CatalogueDeLaPartie> = {}, worldMap = CARTE): Banc {
  resetSceneRegistry();
  const banc = ouvrirLeBanc({ etat: { tailleDuGroupe: 4, ...etat } });
  const port = emptyScene('port', 8, 8);
  port.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 2, y: 2 } }, PERSONNE);
  port.dialogues = [DIALOGUE] as unknown as Scene['dialogues'];
  changer(port);
  banc.getState().chargerLeProjet({
    scenes: [port, emptyScene('haut', 6, 6), emptyScene('ruine', 6, 6)], entryId: 'port', worldMap,
    narratif: { ...emptyNarratif(), ambitions: ['envie', 'projet'].map(AMBITION), origines: ORIGINES }, projet: null,
  });
  for (const id of heros) banc.getState().recruterLeHeros(engage(id));
  banc.setState((s) => ({ partyPos: { x: 2, y: 2 }, ...ecrireActeur(s, [...heros], (h) => withBourseMoney(h, fromBrass(2400), idsDeTest, s.catalogue)) }));
  return banc;
}
const partie = (banc: Banc) => banc.getState() as unknown as Parameters<typeof departVers>[0];
const jouer = (banc: Banc, ...effets: Effect[]) => { applyEffects(banc.getState, banc.setState, effets); relireLesConditionsDEtat(banc.getState, banc.setState); };
const causer = (banc: Banc) => banc.getState().cliquerLaCase({ x: 4, y: 2 }, 'ada');
/** Le groupe à côté d'Ada, sa conversation ouverte. */
function enConversation(banc: Banc): Banc {
  banc.setState({ partyPos: { x: 3, y: 2 } });
  causer(banc);
  return banc;
}
const repondre = (banc: Banc, id: string) => banc.getState().fenetreChoisir('dialogue', 'reponse', id);

describe('ce que le groupe voit et peut aborder', () => {
  it('la personne connue de la scène, sa Carrière sous son nom, la clé de l’objectif qui y mène ; un combat, rien', () => {
    const banc = auPort();
    jouer(banc, { type: 'setObjective', id: 'la-voir', titre: 'Voir Ada', desc: 'Elle attend.', vers: { lieu: { id: PORT }, who: 'ada' } } as Effect);
    expect(porteursEnVue(partie(banc)).map((p) => [p.id, p.genre, p.nom])).toEqual([['ada', 'personnage', 'Ada']]);
    const vue = enScene(partie(banc))!;
    expect(vue.porteurs.map((p) => [p.id, p.nom, p.role !== null, p.cle])).toEqual([['ada', 'Ada', true, true]]);
    expect([vue.lieu, vue.enVille, vue.conversation]).toEqual(['Le Port', true, null]);
    expect(vue.but).toMatchObject({ titre: 'Voir Ada', texte: 'Elle attend.', ou: 'Le Port', depart: null, aborder: { geste: t('ecran.enScene.parler', { nom: 'Ada' }), jeu: { args: [{ x: 4, y: 2, z: 0 }, 'ada'] } } });
    banc.setState({ battle: { combatants: [] } as never });
    expect([porteursEnVue(partie(banc)), enScene(partie(banc))]).toEqual([[], null]);
  });

  it('une chose à plusieurs gestes, abordée à portée, les offre au choix ; un seul se joue sans demander ; hors de portée, rien', () => {
    const MALLE = (y: number, ids: readonly string[]) => (port: Scene) => {
      port.entities.push({ id: 'malle', kind: 'prop', pos: { x: 2, y }, label: 'La malle', usable: { actions: ids.map((id) => ({
        id, label: `Geste ${id}`, ...(id === 'forcer' ? { when: { kind: 'flag', expr: 'jamais' }, refus: { texte: 'Le bois tient bon.' } } : {}), flow: effet(drapeau(id)),
      })) } } as unknown as SceneEntity);
    };
    const abordee = (y: number, ids: readonly string[]) => enScene(partie(auPort(['h1'], MALLE(y, ids))), 'malle')!.conversation;
    expect(abordee(3, ['ouvrir', 'forcer'])).toEqual({
      orateur: { id: 'malle', nom: 'La malle', visage: false }, replique: t('ecran.enScene.queFaire'),
      reponses: [
        { id: 'ouvrir', texte: 'Geste ouvrir', marques: [], note: null, refus: null, jeu: { type: 'jouerAction', args: ['malle', 'ouvrir'] } },
        { id: 'forcer', texte: 'Geste forcer', marques: [], note: null, refus: 'Le bois tient bon.', jeu: { type: 'jouerAction', args: ['malle', 'forcer'] } },
        { id: 'laisser', texte: t('ecran.enScene.laisser'), marques: [], note: null, refus: null, jeu: { suite: [] } },
      ],
    });
    expect([abordee(3, ['ouvrir']), abordee(7, ['ouvrir', 'forcer']), enScene(partie(auPort(['h1'], MALLE(3, ['ouvrir', 'forcer']))))!.conversation]).toEqual([null, null, null]);
  });

  it('on parle à quelqu’un ; une voiture et une bête s’approchent', () => {
    const gesteVers = (qui: object) => {
      const banc = auPort(['h1'], (port) => { port.entities[1] = { id: 'ada', kind: 'personnage', pos: { x: 4, y: 2 }, label: 'Ada', dialogueId: { id: 'causer' }, ...qui } as unknown as SceneEntity; });
      jouer(banc, { type: 'setObjective', id: 'la-voir', titre: 'Voir Ada', desc: 'Elle attend.', vers: { lieu: { id: PORT }, who: 'ada' } } as Effect);
      return enScene(partie(banc))!.but!.aborder!.geste;
    };
    for (const vue of [{}, { combat: { hiddenUntilCombat: true } }]) {
      expect([{ creature: { id: 'humain' } }, { vehicule: { id: 'diligence' } }, { creature: { id: 'cheval-de-trait' } }].map((qui) => gesteVers({ ...qui, ...vue })))
        .toEqual([t('ecran.enScene.parler', { nom: 'Ada' }), t('ecran.enScene.approcher', { nom: 'Ada' }), t('ecran.enScene.approcher', { nom: 'Ada' })]);
    }
  });

  it('le plateau pose le meneur à la case du groupe et chaque compagnon à une case libre voisine', () => {
    const banc = auPort(['h1', 'h2', 'h3']);
    const places = plateauEnVue(partie(banc) as never).map((c) => [c.id, c.pos]);
    expect(places.map(([id]) => id)).toEqual(['h1', 'ada', 'h2', 'h3']);
    expect(places[0][1]).toEqual([2, 2, 0]);
    expect(new Set(places.map(([, pos]) => String(pos))).size, 'une case chacun').toBe(4);
  });

  it('un habitant n’est l’ennemi de personne ; seul l’adversaire d’une rencontre de la scène l’est', () => {
    const campDAda = (members: { entityId: { id: string }; camp?: 'groupe' }[]) =>
      plateauEnVue(partie(auPort(['h1'], (port) => { port.encounters = [{ id: 'rixe', members }] as never; })) as never).find((c) => c.id === 'ada')!.camp;
    expect([campDAda([]), campDAda([{ entityId: { id: 'ada' }, camp: 'groupe' }]), campDAda([{ entityId: { id: 'ada' } }])]).toEqual(['neutre', 'neutre', 'ennemis']);
  });
});

describe('les sorties de la scène', () => {
  const DEHORS = { x: 1, y: 1, w: 6, h: 6 };
  const sorties = (banc: Banc) => enScene(partie(banc))!.sorties;

  it('une par lieu voisin sur la carte, au bord jouable de son côté, avec le départ vers lui ; aucune sans dehors', () => {
    const banc = auPort(['h1'], (port) => { port.zoneJouable = DEHORS; });
    expect(sorties(banc)).toMatchObject([{ nom: 'La Ruine', pos: { x: 6, z: 0 }, depart: { lieu: RUINE, par: RUINE, surLeChamp: false } }]);
    expect(sorties(auPort()), 'une scène que rien n’entoure').toEqual([]);
  });

  it('à l’écart de ce qui encombre le bord', () => {
    const banc = auPort(['h1'], (port) => {
      port.zoneJouable = DEHORS;
      for (const y of [1, 2, 3, 4]) port.entities.push({ id: `tonneau-${y}`, kind: 'prop', pos: { x: 6, y }, decor: { id: 'tonneau' } } as SceneEntity);
    });
    const [{ pos }] = sorties(banc);
    expect(banc.getState().scene!.entities.some((e) => chebyshev(e.pos, pos) <= 1 && e.kind === 'prop'), JSON.stringify(pos)).toBe(false);
  });

  it('le groupe qui rejoint la scène d’un lieu y entre du côté du lieu dont il vient', () => {
    const banc = auPort(['h1'], (port) => { port.zoneJouable = DEHORS; });
    registerScene({ ...emptyScene('ruine', 12, 12), zoneJouable: { x: 1, y: 1, w: 10, h: 10 }, entities: [{ id: 'hs', kind: 'heroStart', pos: { x: 9, y: 9 } }] } as Scene, banc.getState().catalogue);
    banc.setState((s) => ({ ...avecLaPosition(s, { lieu: RUINE }), lieuOuvert: true }));
    banc.getState().fenetreFermer('ecranDuLieu');
    expect(banc.getState().scene!.id).toBe('ruine');
    const [{ pos }] = sorties(banc);
    expect([pos.x, banc.getState().partyPos.x], 'la sortie vers l’ouest, et trois pas au-delà').toEqual([1, 4]);
  });
});

describe('la carte vue du lieu du groupe (MyEdO/game#7801)', () => {
  const carte = (banc: Banc, choisi?: string) => carteEnScene(partie(banc), mondeEnVue(partie(banc))!, choisi)!;
  const gestes = (vue: ReturnType<typeof carte>) => vue.choisi.gestes.map((g) => g.id);

  it('marque le lieu du groupe et celui qu’une route y relie, ses jours dessous ; les autres restent au loin', () => {
    const banc = auPort();
    expect([...lieuxVoisins(partie(banc))]).toEqual([RUINE]);
    const etats = Object.fromEntries(carte(banc).lieux.map((l) => [l.nom, [l.etat, l.dessous]]));
    const { jours } = departVers(partie(banc), RUINE)!;
    expect(etats['Le Port']).toEqual(['camp', t('ecran.voyage.ici')]);
    expect(etats['La Ruine']).toEqual(['offert', t('ecran.carte.jours', { n: jours, s: 's' })]);
    expect(etats['La Ville haute']?.[0] ?? 'loin').toBe('loin');
  });

  it('s’ouvre au lieu du groupe, sinon à celui de l’objectif voisin ; un lieu choisi se rejoint une fois, au plus court', () => {
    const banc = auPort();
    expect([carte(banc).choisi.titre, gestes(carte(banc))], 'de son lieu, que la carte marque, on choisit où aller').toEqual([t('ecran.voyage.ouAller'), []]);
    const ruine = carte(banc).lieux.find((l) => l.nom === 'La Ruine')!.id;
    expect([carte(banc, ruine).choisi.titre, gestes(carte(banc, ruine))]).toEqual(['La Ruine', ['partir']]);
    jouer(banc, { type: 'setObjective', id: 'y-aller', titre: 'Y aller', desc: 'Loin.', vers: { lieu: { id: RUINE } } } as Effect);
    expect(carte(banc).choisi.titre).toBe('La Ruine');
  });

  it('une ville au loin s’offre par son symbole quand une route mène à l’un de ses lieux, et s’y rejoint sans ouvrir son plan', () => {
    const banc = auPort(['h1'], undefined, undefined, {
      ...CARTE,
      regions: [...CARTE.regions!, { id: BOURG, label: 'Le Bourg', plan: { pos: { x: 50, y: 0 } } }],
      places: CARTE.places.map((p) => (p.id === RUINE ? { ...p, region: { id: BOURG } } : p)),
    } as unknown as WorldMap);
    const bourg = carte(banc).lieux.find((l) => l.nom === 'Le Bourg')!;
    expect([bourg.etat, bourg.dessous]).toEqual(['offert', t('ecran.carte.jours', { n: departVers(partie(banc), RUINE)!.jours, s: 's' })]);
    expect(carte(banc, bourg.id).choisi.gestes).toMatchObject([{ partir: RUINE, nom: t('ecran.enScene.partir', { lieu: 'La Ruine' }) }, { id: 'ville' }]);
    jouer(banc, { type: 'setObjective', id: 'y-aller', titre: 'Y aller', desc: 'Loin.', vers: { lieu: { id: RUINE } } } as Effect);
    expect(carte(banc).choisi.titre).toBe('Le Bourg');
  });
});

describe('où mène l’objectif', () => {
  const vers = (lieu: string): Effect => ({ type: 'setObjective', id: 'y-aller', titre: 'Y aller', desc: 'Loin.', vers: { lieu: { id: lieu } } }) as Effect;

  it('le départ vers son lieu : ses jours, ce que tiennent les vivres, et ses préparatifs quand il passe la nuit dehors ; aucun au lieu même, ni sans route', () => {
    const banc = auPort();
    jouer(banc, vers(RUINE));
    const depart = departVers(partie(banc), RUINE)!;
    expect(depart.jours).toBeGreaterThan(1);
    expect(depart.geste.verbe).toBe('ouvrirLesPreparatifs');
    expect(enScene(partie(banc))!.but!.depart).toMatchObject({ lieu: RUINE, geste: t('ecran.enScene.partir', { lieu: 'La Ruine' }), jours: depart.jours, vivres: 0, surLeChamp: false });
    expect([departVers(partie(banc), PORT), departVers(partie(banc), VILLE_HAUTE)]).toEqual([null, null]);
  });

  it.each([['avec', 2400, null, 'ecran.depart.gages.oui'], ['sans', 0, 'ecran.depart.manque.gages', 'ecran.depart.gages.non']] as const)('le départ dit les gages dus d’ici au retour, %s de quoi les payer (MyEdO/game#7976)', (_cas, sous, manque, dit) => {
    const banc = auPort(['h1', 'h2']);
    banc.setState((s) => ecrireActeur(s, ['h2'], (h) => ({ ...h, gages: { payeeJusqua: semaineCourante(s) - 1 } })));
    banc.setState((s) => ecrireActeur(s, ['h1', 'h2'], (h) => withBourseMoney(h, fromBrass(sous), idsDeTest, s.catalogue)));
    const { args } = departVers(partie(banc), RUINE)!.geste;
    banc.getState().ouvrirLesPreparatifs(...args as Parameters<ReturnType<typeof banc.getState>['ouvrirLesPreparatifs']>);
    const s = banc.getState(), { besoins } = preparatifsEnScene(s)!;
    const { noms, semaine, total } = gagesAVenir(s, departEnVue(s)!.jours);
    expect(noms).toEqual([s.party[1].label]);
    expect(toBrass(total)).toBeGreaterThanOrEqual(toBrass(semaine));
    expect(besoins.find((b) => b.id === 'gages')).toMatchObject({
      couvert: manque === null, manque: t('ecran.depart.manque.gages'), dit: t(dit, { qui: noms[0], semaine: argentEnMots(semaine), total: argentEnMots(total) }),
    });
  });

  it('sans personne à gages, le départ n’en dit rien', () => {
    const banc = auPort(['h1', 'h2']);
    const { args } = departVers(partie(banc), RUINE)!.geste;
    banc.getState().ouvrirLesPreparatifs(...args as Parameters<ReturnType<typeof banc.getState>['ouvrirLesPreparatifs']>);
    expect(preparatifsEnScene(banc.getState())!.besoins.filter((b) => b.id === 'gages')).toEqual([]);
  });

  it('quand le tour paie les repas, nul chemin ne se compte en vivres et la bourse dit ce que coûte la semaine, repas et gages. LDB 57 l.36 (MyEdO/game#7875)', () => {
    const banc = auPort();
    jouer(banc, vers(RUINE));
    const lire = () => { const s = partie(banc); return [enScene(s)!.but!.depart!.vivres, groupeEnScene(s).vivres, groupeEnScene(s).bourse]; };
    const bourse = argentEnMots(fromBrass(2400));
    expect(lire()).toEqual([0, 0, bourse]);
    banc.setState({ reglageDuTour: { ...REGLAGE, giteEtCouvert: 'payes' } });
    const { party: [heros], catalogue } = banc.getState();
    const semaine = `${bourse} · ${t('ecran.enScene.parSemaine', { prix: argentEnMots(fromBrass(joursParSemaine(catalogue) * coutDUnJour(heros, catalogue))) })}`;
    expect(lire()).toEqual([null, null, semaine]);
  });

  it('l’Ambition du meneur est le fil au-dessus : ses étapes ne prennent jamais la place de l’objectif', () => {
    const banc = auPort();
    jouer(banc, vers(RUINE), { type: 'poserAmbition', ambitionId: 'envie', heroId: 'h1' } as Effect);
    expect([enScene(partie(banc))!.ambition, enScene(partie(banc))!.but!.titre]).toEqual(['Titre de envie', 'Y aller']);
    jouer(banc, { type: 'poserAmbition', ambitionId: 'projet', ambitionQuittee: 'envie', heroId: 'h1' } as Effect);
    expect(enScene(partie(banc))!.ambition).toBe('Titre de projet');
    expect(banc.getState().objectives.map((o) => o.id)).toEqual(['y-aller', 'projet-fin']);
  });
});

describe('la conversation', () => {
  it('une chose de la scène parle sous son nom, sans visage ; une personne montre le sien', () => {
    const BARQUE = { id: 'ada', kind: 'prop', pos: { x: 4, y: 2 }, decor: { id: 'barque' }, label: 'La barque', dialogueId: { id: 'causer' } } as unknown as SceneEntity;
    const chose = auPort(['h1'], (port) => { port.entities = port.entities.map((e) => (e.kind === 'personnage' ? BARQUE : e)); });
    expect([auPort(), chose].map((banc) => enScene(partie(enConversation(banc)))!.conversation!.orateur)).toEqual([{ id: 'ada', nom: 'Ada', visage: true }, { id: 'ada', nom: 'La barque', visage: false }]);
  });

  it('dit le prix, le Test et ses chances ; la réponse payante se paie', () => {
    const banc = enConversation(auPort());
    const { conversation } = enScene(partie(banc))!;
    expect(conversation).toMatchObject({ orateur: { id: 'ada', nom: 'Ada' }, replique: 'Que voulez-vous ?' });
    expect(conversation!.reponses.map((r) => [r.id, r.marques.map((m) => m.genre), r.refus])).toEqual([['payer', ['prix'], null], ['mentir', ['test'], null], ['engager', ['prix'], null], ['partir', [], null]]);
    expect(conversation!.reponses[1].marques[0].texte).toMatch(/\d+ %$/);
    repondre(banc, 'payer');
    expect(toBrass(bourseOf(banc.getState().party[0]))).toBe(2400 - 24);
    expect(enScene(partie(banc))!.conversation!.replique).toBe('Encore vous.');
  });

  it('la réponse qui mène au combat dit ce qu’il vaut, à la force des adversaires en vue ; un guetteur caché ne se compte pas (MyEdO/game#8041)', () => {
    const avis = (heros: number, brutes: number, cachees = 0, note?: string) => {
      const ids = Array.from({ length: brutes + cachees }, (_, i) => `brute${i}`);
      const banc = enConversation(auPort(Array.from({ length: heros }, (_, i) => `h${i}`), (port) => {
        const menacer = structuredClone(DIALOGUE);
        menacer.nodes[0].choix = [{ id: 'frapper', label: 'Frapper.', ...(note ? { note } : {}), flow: effet({ type: 'startCombat', encounter: { id: 'rixe' } } as unknown as Effect) }] as never;
        port.dialogues = [menacer] as unknown as Scene['dialogues'];
        port.entities.push(...ids.map((id, i) => ({ id, kind: 'personnage', pos: { x: i, y: 6 }, creature: { id: 'humain' }, ...(i < brutes ? {} : { combat: { hiddenUntilCombat: true } }) }) as unknown as SceneEntity));
        port.encounters = [{ id: 'rixe', members: ids.map((id) => ({ entityId: { id } })) }] as unknown as Scene['encounters'];
      }));
      const [reponse] = enScene(partie(banc))!.conversation!.reponses;
      expect(reponse.marques.map((m) => m.genre)).toEqual(['combat']);
      return reponse.note;
    };
    expect([avis(4, 1), avis(1, 4), avis(1, 0, 4)]).toEqual([t('prevision.largement'), t('prevision.perdu'), null]);
    expect([avis(4, 1, 0, 'Une brute'), avis(1, 0, 4, 'Personne')]).toEqual([`Une brute. ${t('prevision.largement')}`, 'Personne']);
  });

  it.each(['4e', '5e'] as const)('annonce le seuil du dé qui tombera, sa Difficulté comptée (%s)', (coeur) => {
    const facile = structuredClone(DIALOGUE);
    Object.assign(facile.nodes[0].choix[1].flow!, { test: { skill: { id: 'charme' }, difficulty: 'accessible', label: 'Mentir' } });
    const banc = enConversation(auPort(['h1'], (scene) => { scene.dialogues = [facile] as unknown as Scene['dialogues']; }, { catalogue: composerLeJeu({ regles: {}, coeur }) }));
    const annonce = enScene(partie(banc))!.conversation!.reponses[1].marques[0].texte;
    repondre(banc, 'mentir');
    const [ligne] = jetsEnVue(banc.getState())[0].lignes;
    expect(annonce).toContain(t('ecran.enScene.chances', { chances: ligne.genre === 'test' ? ligne.cible! : -1 }));
  });

  it('la fenêtre des dés dit l’enjeu écrit et les chances', () => {
    const risque = structuredClone(DIALOGUE);
    const enjeu = fixtureText('Le garde entend.');
    Object.assign(risque.nodes[0].choix[1].flow!, { test: { skill: { id: 'charme' }, difficulty: 'accessible', stake: { authored: enjeu } } });
    const banc = enConversation(auPort(['h1'], (scene) => { scene.dialogues = [risque] as unknown as Scene['dialogues']; }, { catalogue: composerLeJeu({ regles: {}, coeur: '5e' }) }));
    repondre(banc, 'mentir');
    const etat = banc.getState() as unknown as Jeu;
    const corps = zonesDeLEcran(etat, projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(etat), null, null, [])['fenetre.corps'];
    expect(corps).toEqual(expect.arrayContaining([
      expect.objectContaining({ type: 'ligne', texte: enjeu, ton: 'alerte' }),
      expect.objectContaining({ type: 'jet', chances: { pourcent: expect.any(Number), dit: expect.stringMatching(/^\d+ % de chances/) } }),
    ]));
  });

  it('se reprend au nœud de la première reprise vraie', () => {
    const banc = auPort();
    jouer(banc, drapeau('deja-vue'));
    expect(enScene(partie(enConversation(banc)))!.conversation!.replique).toBe('Encore vous.');
  });

  it('la personne engagée quitte la scène, entre au groupe sous son nom et finit sa phrase', () => {
    const banc = enConversation(auPort());
    repondre(banc, 'engager');
    draineCascade(banc.getState);
    const { party, scene, dialogue } = banc.getState();
    expect(party.map((h) => h.label)).toEqual([party[0].label, 'Ada']);
    expect(scene!.entities.some((e) => e.id === 'ada')).toBe(false);
    expect([dialogue?.speakerId, enScene(partie(banc))!.conversation?.orateur?.nom]).toEqual([party[1].id, 'Ada']);
  });

  it('qui vient pour sa part du butin ne demande ni avance ni gages (MyEdO/game#7939)', () => {
    const banc = enConversation(auPort(['h1'], (port) => {
      port.dialogues = JSON.parse(JSON.stringify(port.dialogues).replace('"entite":{"id":"ada"}', '"entite":{"id":"ada"},"sansGages":true'));
    }));
    const bourse = totalDesBourses(banc.getState().party);
    expect(enScene(partie(banc))!.conversation!.reponses.find((r) => r.id === 'engager')!.marques).toEqual([]);
    repondre(banc, 'engager');
    draineCascade(banc.getState);
    const { party } = banc.getState();
    expect([party.map((h) => h.gages), toBrass(totalDesBourses(banc.getState().party)) >= toBrass(bourse)]).toEqual([[undefined, undefined], true]);
  });

  it('un groupe complet n’engage personne : la réponse se voit, fermée', () => {
    const banc = enConversation(auPort(['h1', 'h2', 'h3', 'h4']));
    expect(enScene(partie(banc))!.conversation!.reponses.find((r) => r.id === 'engager')!.refus).toBeTruthy();
    repondre(banc, 'engager');
    expect(banc.getState().party).toHaveLength(4);
  });
});

it('un panneau dit l’accueil de sa sorte d’établissement, ce qui se joue avant ce qui est fermé', () => {
  const sorte = lieuxServices.find((x) => x.affiche)!;
  const offre = (id: string, when?: object) => ({ id, label: fixtureText(id), flow: effet(drapeau(id)), ...(when && { when, refus: { texte: fixtureText('Pas encore.') } }) });
  const carte = structuredClone(CARTE);
  Object.assign(carte.places[0], { services: [{ id: 'mur', kind: { id: sorte.id }, offres: [offre('fermee', { kind: 'flag', expr: 'jamais' }), offre('ouverte')] }] });
  const banc = auPort(['h1'], (port) => {
    port.entities.push({ id: 'panneau', kind: 'prop', pos: { x: 3, y: 3 }, decor: { id: 'panneau' }, etablissement: { id: 'mur' } } as unknown as SceneEntity);
  }, {}, carte);
  banc.getState().ouvrirLeLieu();
  const vue = enScene(partie(banc), 'panneau')!.conversation!;
  expect([vue.orateur, vue.replique]).toEqual([null, sorte.hostLine ?? t('ecran.enScene.etablissement')]);
  expect(vue.reponses.map((r) => [r.texte, r.refus !== null])).toEqual([['ouverte', false], ['fermee', true], [t('ecran.enScene.laisser'), false]]);
});

it('les origines de la campagne, chacune à ce qui la ferme et à la première variante vraie du personnage', () => {
  const banc = auPort();
  const vues = () => originesDuGroupe(partie(banc)).map((o) => [o.origine.id, o.refus !== null, o.selonLui]);
  expect(vues()).toEqual([['ouverte', false, 'Pour vous.'], ['reservee', true, null]]);
  jouer(banc, drapeau('initie'));
  expect(vues()).toEqual([['ouverte', false, 'Pour vous.'], ['reservee', false, null]]);
});

it('une origine devant un candidat : elle le juge seul, sans personne au groupe', () => {
  const banc = auPort([]);
  jouer(banc, drapeau('initie'));
  expect(originesDuGroupe(partie(banc), { species: 'nain', career: 'soldat' }).map((o) => o.refus)).toEqual([null, null]);
});
