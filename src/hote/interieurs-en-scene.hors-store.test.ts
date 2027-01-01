/**
 * LES INTÉRIEURS ET LES PASSANTS EN SCÈNE (MyEdO/game#7827) : la porte d'un établissement mène à sa scène et en ramène, ce
 * que l'on y fait se dit à qui le tient ou à ce qui le montre, une réplique prend l'offre d'un établissement au prix et au
 * refus de celle-ci, une compagnie de passage attend dans la rue. Scènes et cartes CONSTRUITES.
 */
import { describe, expect, it } from 'vitest';
import { defricheurs, jeuAccompagne, lancer, poserLeBancDeLExpedition } from '../bancDeLExpedition.testkit';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { chebyshev } from '../engine/grid';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { fromBrass, toBrass } from '../engine/money';
import { ouvrirLeBanc, type Banc } from '../noyau/banc.testkit';
import { draineCascade } from '../noyau/cascade.testkit';
import { interlocuteursEnScene } from '../noyau/interlocuteursEnScene';
import { engage } from '../noyau/creation/engagement.testkit';
import type { Jeu } from '../noyau/etat';
import { emptyNarratif } from '../noyau/monde/campaignNarratif';
import { ecrireActeur } from '../noyau/monde/combatants';
import { type Scene, type SceneEntity } from '../noyau/monde/scene';
import { RANGEES, carteAuSite } from '../noyau/sites.testkit';
import { aLInterieur, versLaPersonne } from '../noyau/sortiesDeLaScene';
import { SERVICE_CITE, type WorldMap } from '../noyau/worldMap';
import { t } from '../i18n';
import { departEnScene, enScene, jourDeRoute, offresDuLieu } from './enScene';
import { emptyScene } from '../noyau/monde/sceneNeuve';

const [BOURG, FORT, ILE] = ['bourg-aux-portes', 'fort-aux-portes', 'ile-aux-portes'].map((id) => lieuDeTest(id));
const [ATELIER, PANNEAU] = ['atelier-aux-portes', 'panneau-aux-portes'].map((id) => etablissementDeTest(id));
const graver = { id: 'graver', label: 'Faire graver', price: { montant: { brass: 24 }, payeur: 'groupe' }, flow: { kind: 'effet', effet: { type: 'setFlag', flag: 'grave' } }, when: { kind: 'flag', expr: '!grave' }, refus: { texte: 'C’est déjà gravé.' } };
const carte = {
  id: 'carte', label: 'Carte', routes: [{ id: 'piste', a: { id: BOURG }, b: { id: FORT }, km: 60, modes: ['pied'] }],
  places: [
    {
      id: BOURG, label: 'Le Bourg', pos: { x: 0, y: 0 }, scene: { id: 'rue' }, services: [
        { id: ATELIER, label: 'L’atelier', kind: { id: 'forgeron' }, scene: { id: 'atelier' }, offres: [graver] },
        { id: PANNEAU, label: 'Le panneau', kind: { id: 'forgeron' }, offres: [graver] },
      ],
    },
    { id: FORT, label: 'Le Fort', pos: { x: 50, y: 0 }, scene: { id: 'fort' } },
  ],
} as unknown as WorldMap;

const depart = (x: number, y: number) => ({ id: 'hs', kind: 'heroStart', pos: { x, y } }) as SceneEntity;
const chose = (id: string, x: number, y: number, etablissement: string) => ({ id, kind: 'prop', pos: { x, y }, decor: { id: 'panneau' }, label: id, etablissement: { id: etablissement } }) as unknown as SceneEntity;
const forgeron = { id: 'berthe', kind: 'personnage', pos: { x: 3, y: 1 }, label: 'Berthe', dialogueId: { id: 'forge' }, creature: { id: 'humain' }, carrieres: { soldat: 1 }, appearance: { sex: 'femme' } } as unknown as SceneEntity;

/** Le groupe d'un héros dans la rue du Bourg, la bourse pleine ; Berthe tient l'atelier derrière la porte. */
function dansLaRue(worldMap = carte, ...enPlus: SceneEntity[]): Banc {
  const banc = ouvrirLeBanc();
  const rue: Scene = { ...emptyScene('rue', 10, 10), zoneJouable: { x: 1, y: 1, w: 8, h: 8 }, entities: [depart(2, 7), chose('porte', 5, 2, ATELIER), chose('affiche', 2, 5, PANNEAU), ...enPlus] };
  const atelier: Scene = { ...emptyScene('atelier', 6, 6), label: 'Chez Berthe', entities: [depart(3, 4), forgeron], dialogues: [{
    id: 'forge', start: { id: 'n' }, nodes: [{ id: 'n', desc: 'Oui ?', choix: [{ id: 'graver', label: 'Gravez ceci.', offre: { etablissement: { id: ATELIER }, offre: 'graver' } }, { id: 'partir', label: 'Non.' }] }],
  }] as unknown as Scene['dialogues'] };
  banc.getState().chargerLeProjet({ scenes: [rue, atelier, emptyScene('fort', 6, 6)], entryId: 'rue', worldMap, narratif: emptyNarratif(), projet: null });
  banc.getState().recruterLeHeros(engage('h1'));
  banc.setState((s) => ({ partyPos: { x: 2, y: 7 }, ...ecrireActeur(s, ['h1'], (h) => withBourseMoney(h, fromBrass(100), idsDeTest, s.catalogue)) }));
  return banc;
}
const partie = (banc: Banc) => banc.getState() as unknown as Jeu;
const cliquer = (banc: Banc, id: string) => {
  const { pos } = enScene(partie(banc))!.porteurs.find((p) => p.id === id)!;
  banc.getState().cliquerLaCase(pos, id);
  draineCascade(banc.getState);
};
const bourse = (banc: Banc) => toBrass(bourseOf(banc.getState().party[0]));

const sortir = (banc: Banc) => {
  const { jeu } = departEnScene(partie(banc), BOURG)!;
  for (const { type, args } of (jeu as { suite: { type: 'ouvrirLeLieu' | 'fenetreChoisir'; args: never }[] }).suite) (banc.getState()[type] as (...a: unknown[]) => void)(...(args as unknown[]));
};

describe('le métier d’une personne en scène', () => {
  it('est sa Carrière ; son habit n’en dit rien (MyEdO/game#7967)', () => {
    const banc = dansLaRue();
    const { carrieres: _, ...sansMetier } = forgeron as SceneEntity & { carrieres: unknown };
    const passants = [forgeron, { ...sansMetier, id: 'captive', pos: { x: 4, y: 4 }, appearance: { sex: 'femme', tenue: 'soldat' } } as unknown as SceneEntity];
    banc.setState((s) => ({ scene: { ...s.scene!, entities: [...s.scene!.entities, ...passants] } }));
    const roles = Object.fromEntries(enScene(partie(banc))!.porteurs.map((p) => [p.id, p.role]));
    expect([roles.berthe === null, roles.captive]).toEqual([false, null]);
  });
});

describe('la porte d’un établissement', () => {
  it('se dit « entrer » quand elle a un intérieur, « s’approcher » sans lui', () => {
    expect(enScene(partie(dansLaRue()))!.porteurs.map((p) => [p.id, p.role])).toEqual([['porte', t('ecran.enScene.entrer')], ['affiche', t('ecran.enScene.approcherDe')]]);
  });

  it('mène à la scène de l’intérieur, d’où la seule sortie ramène devant elle', () => {
    const banc = dansLaRue();
    expect(aLInterieur(partie(banc))).toBe(false);
    cliquer(banc, 'porte');
    const dedans = enScene(partie(banc))!;
    expect([banc.getState().scene!.id, aLInterieur(partie(banc)), dedans.lieu]).toEqual(['atelier', true, 'Chez Berthe']);
    expect(dedans.sorties).toMatchObject([{ pos: { x: 3, y: 4 }, nom: 'Le Bourg', depart: { lieu: BOURG, geste: t('ecran.enScene.sortir'), surLeChamp: true } }]);
    sortir(banc);
    expect([banc.getState().scene!.id, chebyshev(banc.getState().partyPos, { x: 5, y: 2 })], 'une case devant la porte').toEqual(['rue', 1]);
  });

  it('une route de mer sort au quai, une route de terre dans sa direction sur la carte (MyEdO/game#7984)', () => {
    const enMer = { ...carte, routes: [...carte.routes, { ...carte.routes[0], id: 'traversee', b: { id: ILE }, modes: ['mer'], voie: { id: 'maritime' } }], places: [...carte.places, { id: ILE, label: 'L’Île', pos: { x: 0, y: -50 }, scene: { id: 'fort' } }] } as unknown as WorldMap;
    const quai = chose('quai', 2, 8, SERVICE_CITE.port);
    const cases = (banc: Banc) => Object.fromEntries(enScene(partie(banc))!.sorties.map((s) => [s.nom, s.pos]));
    const [sans, avec] = [cases(dansLaRue(enMer)), cases(dansLaRue(enMer, quai))];
    expect(sans['L’Île'].y, 'sans quai, au nord comme sur la carte').toBe(1);
    expect(chebyshev(avec['L’Île'], quai.pos)).toBe(1);
    expect(avec['Le Fort']).toEqual(sans['Le Fort']);
  });

  it('laisser qui l’on aborde à l’intérieur ne met personne à la rue (MyEdO/game#7875)', () => {
    const banc = dansLaRue();
    cliquer(banc, 'porte');
    banc.getState().ouvrirLeLieu();
    banc.getState().fenetreFermer('ecranDuLieu');
    expect([banc.getState().scene!.id, banc.getState().lieuOuvert]).toEqual(['atelier', false]);
  });

  it('est ce qui mène, de la rue, à la personne qui se tient derrière', () => {
    const banc = dansLaRue();
    expect([versLaPersonne(partie(banc), 'berthe'), versLaPersonne(partie(banc), 'personne')]).toEqual([{ entite: 'porte' }, null]);
    cliquer(banc, 'porte');
    expect(versLaPersonne(partie(banc), 'berthe')).toEqual({ entite: 'berthe' });
  });
});

describe('l’offre d’un établissement', () => {
  it('qui n’a qu’un geste en porte le nom, sauf quand un autre établissement offre le même (MyEdO/game#7801)', () => {
    const noms = (nombre: number) => {
      const banc = dansLaRue(), [bourg, ...autres] = carte.places as WorldMap['places'];
      const services = Array.from({ length: nombre }, (_, i) => ({ id: etablissementDeTest(`autel-${i}-aux-portes`), label: `L’autel ${i}`, kind: { id: 'guilde' }, offres: [graver] }));
      banc.setState({ worldMap: { ...carte, places: [{ ...bourg, services } as unknown as typeof bourg, ...autres] } as WorldMap });
      return offresDuLieu(partie(banc)).map((o) => o.nom);
    };
    expect(noms(1)).toEqual(['Faire graver']);
    expect(noms(2)).toEqual(['L’autel 0', 'L’autel 1']);
  });

  it('se prend d’une réplique, à son prix et à son refus', () => {
    const banc = dansLaRue();
    cliquer(banc, 'porte');
    cliquer(banc, 'berthe');
    const [reponse] = enScene(partie(banc))!.conversation!.reponses;
    expect([reponse.marques.map((m) => m.genre), reponse.refus]).toEqual([['prix'], null]);
    banc.getState().fenetreChoisir('dialogue', 'reponse', 'graver');
    draineCascade(banc.getState);
    expect([bourse(banc), banc.getState().flags.grave]).toEqual([76, true]);
    cliquer(banc, 'berthe');
    expect(enScene(partie(banc))!.conversation!.reponses[0].refus).toBe('C’est déjà gravé.');
  });

  it('se lit sur ce qui montre l’établissement, sans personne pour parler', () => {
    const banc = dansLaRue();
    cliquer(banc, 'affiche');
    const { orateur, reponses } = enScene(partie(banc), 'affiche')!.conversation!;
    expect(orateur).toBeNull();
    expect(reponses.map((r) => r.texte)).toEqual(expect.arrayContaining(['Faire graver', t('ecran.enScene.laisser')]));
  });
});

describe('la route', () => {
  it('compte ses jours, du premier à celui de l’arrivée', () => {
    const jour = 24 * 60;
    const voyage = { depart: 600, arrivee: 600 + 3 * jour };
    expect([600, 600 + jour, 600 + 3 * jour].map((gameTime) => jourDeRoute({ gameTime }, voyage))).toEqual(['Jour 1 · encore 3 jours', 'Jour 2 · encore 2 jours', 'Jour 4 · bientôt arrivés']);
  });
});

describe('la compagnie de passage', () => {
  poserLeBancDeLExpedition();

  it('attend dans la scène du lieu, son meneur debout à une case, ses gestes à qui l’aborde', () => {
    const o = lancer(carteAuSite({ rangee: RANGEES.profanee }), jeuAccompagne());
    try {
      const c = defricheurs(o, false);
      o.partie.etat().recruterLeHeros(engage('r1'));
      const s = () => o.partie.etat() as unknown as Jeu;
      const [passante] = interlocuteursEnScene(s());
      expect([passante.id, chebyshev(passante.pos, passante.devant)]).toEqual([c, 1]);
      expect(enScene(s())!.porteurs).toContainEqual(expect.objectContaining({ id: passante.heros.id, personne: true, role: passante.nom }));
      o.partie.etat().ouvrirLeLieu();
      const { orateur, reponses } = enScene(s(), passante.heros.id)!.conversation!;
      expect(orateur?.id).toBe(passante.heros.id);
      expect(reponses.length).toBe(passante.gestes.length + 1);
    } finally {
      o.partie.fermer();
    }
  });
});
