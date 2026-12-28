/**
 * LA VISION DU GROUPE PAR LE PONT (#3950, tranche A) : ce que la vue montre est ce que le groupe connaît
 * (`src/noyau/visionDuGroupe.ts`), ce que le noyau laisse viser ne change pas. `siege-enceinte` pose des ennemis visibles
 * par la herse et d'autres cachés derrière la courtine ; `opera-plan`, une scène à deux couches explorée pas à pas ;
 * `poursuite-terrestre`, 3 brigands embusqués ; `rue-ornee`, des structures de siège dont une face est vue et
 * l'ancrage non ; `melee-dans-le-noir`, deux gobelins au contact du groupe dans les ténèbres, hors de vue et qui se battent
 * (`docs/raw/4e/combat.md`, « Combat rapproché dans le noir »).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { corpsDe, drainer, enFocus, gestesDessines, erreurDe, mondeDe, suiteDe, table, type Reponse } from './pont.testkit';
import { type Suite, type VueDuPont } from './pont';
import { casesDesCiblesDe, clicDuCombattant, PROJECTION_SANS_BORNE, projeter } from '../../../src/hote/projection';
import { TETE_DU_ROUND_SUIVANT } from '../../../src/hote/ecran/tour';
import { catalogueDuBanc, ouvrirLeBanc } from '../../../src/noyau/banc.testkit';
import { horlogeVirtuelle } from '../../../src/noyau/index';
import { jeuBranche } from '../../../src/noyau/branchement';
import { combattantEnVue } from '../../../src/noyau/visionDuGroupe';
import { lancerLeScenario } from '../../../src/noyau/lancementDeScenario';
import { lancementDuScenario } from '../../../src/scenes/test-scenarios/_shared';
import type { Combatant, Jeu } from '../../../src/noyau/index';
import { positionPosee } from '../../../src/noyau/monde/spawn';
import { testScenarios } from '../../../src/scenes/test-scenarios/index';
import { idsDeTest } from '../../../src/engine/idsDeTest.testkit';
import { depuisBase64 } from '../../../src/lib/base64';
import { hash32AuMillieme } from '../../../src/lib/hash';
import { t } from '../../../src/i18n';
import type { VisionDuMonde } from '../../../src/noyau/index';
import type { Ligne } from '../../../src/hote/elements';
import { draineEtapes } from '../../../src/noyau/cascade.testkit';

const CAT = catalogueDuBanc();

const INCONNU = t('vision.horsDeVue');

/** Les entités de la scène du scénario `id`, telles que son lancement les construit. */
const entitesDe = (id: string) => testScenarios.find((s) => s.id === id)!.construire(idsDeTest, CAT).scene.entities;

/** La vision du monde que rend `vision`. */
const visionDe = (r: Reponse): VisionDuMonde => {
  expect(r.ok, JSON.stringify(r).slice(0, 300)).toBe(true);
  return r as unknown as VisionDuMonde;
};

const marqueDuPlan = (appel: ReturnType<typeof table>['appel'], x: number, y: number, z: number): string => {
  const reponse = appel('plan', { z });
  if (!reponse.ok || typeof reponse.plan !== 'string') throw new Error(`réponse sans plan : ${JSON.stringify(reponse)}`);
  return [...reponse.plan.split('\n')[2 * y + 1]][2 * x + 1];
};

describe('siege-enceinte — les ennemis vus par la herse ou masqués par la courtine', () => {
  const { appel } = table();
  let suite: Suite;
  const vue = (): VueDuPont => suite.vue;
  const enVue = () => vue().projection.combat!.voisins.liste.map((c) => c.id);
  /** Les combattants posés que la vue ne dessine pas. */
  const horsDeVue = () => Object.values(vue().occupants).filter((id) => !enVue().includes(id));
  const GOBELIN_CACHE = 'personnage-5';
  const GOBELIN_PAR_LA_HERSE = 'personnage-7';

  beforeAll(() => {
    suite = drainer(appel, appel('demarrer', { scenario: 'siege-enceinte', graine: 1 })).suite;
  });
  afterAll(() => { appel('quitter'); });

  it('les occupants cachés gardent leur case, sans corps, marque ni rang dans l’ordre du tour', () => {
    expect(horsDeVue(), 'le gobelin que masque la courtine').toContain(GOBELIN_CACHE);
    expect(enVue(), 'le gobelin visible par la herse').toContain(GOBELIN_PAR_LA_HERSE);
    expect(Object.keys(vue().corps.combattants).sort(), 'les corps : ceux des combattants en vue').toEqual([...enVue()].sort());
    expect(Object.keys(vue().marques).sort(), 'les marques : celles des combattants en vue').toEqual([...enVue()].sort());
    const rangs = vue().zones['combat.ordre'].filter((p) => p.type === 'entite').map((p) => p.id);
    const nommes = rangs.map((id) => id.slice(id.indexOf('/') + 1));
    expect(nommes.every((id) => enVue().includes(id)), `l’ordre du tour ne nomme que des combattants en vue : ${rangs.join(', ')}`).toBe(true);
    expect(rangs.filter((id) => id.startsWith('suite/')).length, 'la tête du round suivant : ses premiers en vue, au plus `TETE_DU_ROUND_SUIVANT`')
      .toBe(Math.min(vue().projection.combat!.tours, TETE_DU_ROUND_SUIVANT));
  });

  it('le plan marque le gobelin visible par la herse mais ne situe pas celui derrière la courtine', () => {
    const marqueDe = (id: string) => {
      const caseOccupee = Object.keys(vue().occupants).find((cle) => vue().occupants[cle] === id);
      expect(caseOccupee, `le combattant ${id} occupe une case`).toBeDefined();
      const [x, y, z] = caseOccupee!.split(',').map(Number);
      return marqueDuPlan(appel, x, y, z);
    };
    expect(enVue()).toContain(GOBELIN_PAR_LA_HERSE);
    expect(horsDeVue()).toContain(GOBELIN_CACHE);
    expect(marqueDe(GOBELIN_PAR_LA_HERSE)).toBe('&');
    expect(marqueDe(GOBELIN_CACHE)).not.toBe('&');
  });

  it('la fiche d’un ennemi hors de vue se refuse en `validation`, en mots du joueur ; celle d’un héros s’ouvre', () => {
    expect(erreurDe(appel('fiche', { fiche: { porteur: GOBELIN_CACHE } }))).toEqual({ categorie: 'validation', message: `fiche : porteur, ${t('vision.ficheHorsDeVue')}` });
    const heros = enVue()[0];
    expect(appel('fiche', { fiche: { porteur: heros } })).toMatchObject({ ok: true });
    expect(appel('fiche', { fiche: null })).toMatchObject({ ok: true });
  });

  it('`vue.vision` est l’empreinte du masque de `vision`, la même à la relecture', () => {
    const vision = visionDe(appel('vision'));
    expect(vue().vision, 'la clé de la vue : l’empreinte des octets du masque').toBe(hash32AuMillieme(depuisBase64(vision.masque)).toString(36));
    expect((appel('vue') as { vue: VueDuPont }).vue.vision, 'une relecture ne change pas la clé').toBe(vue().vision);
    expect(vision.rangees, 'un plan `sol` puis un plan `toit` de `rangeesParPlan` rangées par couche').toBe(2 * vision.rangeesParPlan * mondeDe(appel).monde!.hauteurs.length);
  });
});

describe('melee-dans-le-noir — les gobelins au contact, hors de la vue du groupe', () => {
  const { appel } = table();
  let suite: Suite;
  const jouer = (geste: object) => (suite = drainer(appel, appel('jouer', geste)).suite);
  const vue = (): VueDuPont => suite.vue;
  const enVue = () => vue().projection.combat!.voisins.liste.map((c) => c.id);
  /** Les combattants posés que la vue ne dessine pas. */
  const horsDeVue = () => Object.values(vue().occupants).filter((id) => !enVue().includes(id));
  const ENNEMIS = ['enemy-enc-noir-0', 'enemy-enc-noir-1'];

  beforeAll(() => {
    suite = drainer(appel, appel('demarrer', { scenario: 'melee-dans-le-noir', graine: 1 })).suite;
  });
  afterAll(() => { appel('quitter'); });

  it('l’ennemi que le noyau laisse viser se vise par le clic de sa case ; ni l’aperçu ni la fenêtre d’attaque ne disent son nom', () => {
    jouer({ type: 'fenetreValider', args: ['debutDuRound'] });
    const combat = vue().projection.combat!;
    const vise = combat.cibles.liste.find((id) => horsDeVue().includes(id));
    expect(vise, `une cible hors de vue parmi ${combat.cibles.liste.join(', ')}`).toBeDefined();
    const clic = clicDuCombattant(vue(), vise!);
    expect(clic, 'sa case aux occupants : le champ la clique').not.toBeNull();
    jouer(clic!);
    expect(vue().projection.combat!.apercu?.cible, 'le premier clic vise l’ennemi').toBe(vise);
    const [apercu] = vue().zones['combat.apercu'] as Ligne[];
    expect(apercu, 'l’aperçu ne dit pas son nom').toMatchObject({ type: 'ligne', id: 'apercu', texte: t('ecran.apercu.cible', { cible: INCONNU }), page: { nom: INCONNU } });
    expect(apercu.page?.elements.filter((e) => e.type === 'jauge'), 'ni ses Blessures (la jauge de la cible en vue : `ecran.hors-store.test.ts`)').toEqual([]);
    jouer(clic!);
    expect(vue().projection.fenetre, 'le second clic ouvre la fenêtre d’attaque').toMatchObject({ cle: 'cascade', etape: { genre: 'jetDAttaque' } });
    expect((corpsDe(vue(), 'cible') as Ligne).texte, 'la fenêtre ne nomme pas sa cible').toBe(t('ecran.attaque.cible', { cible: INCONNU }));
    const defense = vue().projection.jets.find((j) => j.flux === 'cascade')?.lignes.find((l) => l.id === 'defenseur');
    expect(defense, 'un porteur invisible sans identifiant projeté').toMatchObject({ qui: null, porteurHorsDeVue: true });
    expect(JSON.stringify(defense)).not.toContain(vise!);
    expect(corpsDe(vue(), 'defense'), 'le jet de la cible conserve le nom neutre').toMatchObject({ type: 'jet', qui: INCONNU, combattant: null });
    const ecran = JSON.stringify(vue().zones);
    const noms = entitesDe('melee-dans-le-noir').filter((e) => ENNEMIS.includes(e.id) && e.label).map((e) => e.label!);
    expect(noms, 'témoin : les deux gobelins portent leur nom').toHaveLength(ENNEMIS.length);
    expect(noms.filter((n) => ecran.includes(n)), `aucun nom d’ennemi à l’écran (${noms.join(', ')})`).toEqual([]);
  });

  it('au tour d’un ennemi hors de vue, ni actif ni rang ; la Défense ne nomme pas l’attaquant', () => {
    jouer({ type: 'jetLancer', args: ['cascade', vue().projection.fenetre!.etape!.id] });
    jouer({ type: 'jetValider', args: ['cascade'] });
    for (let n = 0; n < 40 && vue().projection.fenetre?.etape?.genre !== 'jetDeDefense'; n++) {
      const focus = vue().zones['fenetre.gestes'].find((g) => 'focus' in g && g.focus);
      if (focus?.type === 'bouton') jouer(focus.jeu);
      else jouer({ type: 'terminerLeTour', args: [] });
    }
    const combat = vue().projection.combat!;
    expect(vue().projection.fenetre, 'un ennemi attaque un héros').toMatchObject({ cle: 'cascade', etape: { genre: 'jetDeDefense' } });
    expect([combat.actif, combat.tour], 'l’actif hors de vue : aucun actif, aucun rang').toEqual([null, null]);
    expect(vue().zones['combat.actif'], 'le panneau ne montre aucun actif').toEqual([]);
    expect(vue().zones['combat.tour'].map((l) => l.texte), 'le round seul').toEqual([t('ecran.round', { round: combat.round })]);
    expect(vue().zones['combat.ordre'].filter((p) => p.ton === 'alerte'), 'l’ordre ne met personne en avant').toEqual([]);
    expect((corpsDe(vue(), 'defense/qui') as Ligne).texte, 'la Défense ne nomme pas l’attaquant (`ecran.defense.qui`)').toMatch(new RegExp(`^${INCONNU} `));
    expect(combat.barre.raison, 'la barre ne nomme pas l’actif (`barre.nonPilote`)').toEqual({ motif: 'nonPilote', qui: INCONNU });
  });
});

describe('opera-plan — la vision par couche et pas à pas', () => {
  const { appel } = table();
  let suite: Suite;
  beforeAll(() => {
    suite = drainer(appel, appel('demarrer', { scenario: 'opera-plan', graine: 1 })).suite;
  });
  afterAll(() => { appel('quitter'); });

  it('le plan `i` du masque est la couche `hauteurs[i]` du monde : celle du groupe a des cases vues, la sienne comprise, une autre ne voit que par sa colonne', () => {
    const { hauteurs } = mondeDe(appel).monde!;
    const vision = visionDe(appel('vision'));
    const octets = depuisBase64(vision.masque);
    const { groupe, etage } = suite.vue.projection.exploration!;
    const z = etage ?? 0;
    const plan = (i: number) => octets.subarray(i * vision.largeur * vision.rangeesParPlan, (i + 1) * vision.largeur * vision.rangeesParPlan);
    expect(hauteurs.length, 'une scène à deux couches').toBe(2);
    const i = hauteurs.findIndex((h) => h.z === z);
    expect(plan(i)[groupe[1] * vision.largeur + groupe[0]], 'la case du groupe, vue, au plan de sa couche').toBe(255);
    hauteurs.forEach((h, j) => {
      if (j === i) return;
      const sansColonne = [...plan(j).keys()].filter((k) => plan(j)[k] === 255 && plan(i)[k] !== 255);
      expect(sansColonne, `couche ${h.z} : une case vue sans sa colonne vue à la couche du groupe`).toEqual([]);
    });
  });

  it('un pas change `vue.vision` ; chaque case vue que le pas quitte vaut 128, explorée', () => {
    const avant = depuisBase64(visionDe(appel('vision')).masque);
    const cle = suite.vue.vision;
    const [x, y] = suite.vue.projection.exploration!.groupe;
    suite = drainer(appel, appel('jouer', { type: suite.vue.champ, args: [{ x, y: y - 1 }] })).suite;
    expect(suite.vue.projection.exploration!.groupe, 'le groupe a fait son pas').toEqual([x, y - 1]);
    expect(suite.vue.vision, 'le pas change la clé').not.toBe(cle);
    const apres = depuisBase64(visionDe(appel('vision')).masque);
    const quittees = [...avant.keys()].filter((k) => avant[k] === 255 && apres[k] !== 255);
    expect(quittees.length, 'le pas quitte des cases vues').toBeGreaterThan(0);
    expect(new Set(quittees.map((k) => apres[k])), 'chacune explorée').toEqual(new Set([128]));
  });
});

describe('poursuite-terrestre — les embusqués', () => {
  it('ses 3 brigands embusqués sont absents des entités de l’exploration et du plan', { timeout: 60_000 }, () => {
    const { appel } = table();
    try {
      const { vue } = drainer(appel, appel('demarrer', { scenario: 'poursuite-terrestre', graine: 1 })).suite;
      const embusques = entitesDe('poursuite-terrestre').filter((e) => e.combat?.hiddenUntilCombat);
      expect(embusques, 'témoin : 3 embusqués à la scène').toHaveLength(3);
      const entites = vue.projection.exploration!.entites.liste.map((e) => e.id);
      expect(embusques.filter((e) => entites.includes(e.id)), `les entités de l’exploration : ${entites.join(', ')}`).toEqual([]);
      const { masque, largeur } = visionDe(appel('vision'));
      const octets = depuisBase64(masque);
      expect(embusques.some(({ pos }) => octets[pos.y * largeur + pos.x] === 255), 'un brigand embusqué sur une case vue').toBe(true);
      for (const { id, pos, z } of embusques) expect(marqueDuPlan(appel, pos.x, pos.y, z ?? 0), id).not.toBe('&');
    } finally {
      appel('quitter');
    }
  });
});

describe('rue-ornee — une structure de siège en vue par sa face', () => {
  it('une structure dont l’ancrage n’est pas vu et dont une face l’est est aux voisins', { timeout: 60_000 }, () => {
    const { appel } = table();
    try {
      const { vue } = drainer(appel, appel('demarrer', { scenario: 'rue-ornee', graine: 1 })).suite;
      const { masque, largeur, rangeesParPlan } = visionDe(appel('vision'));
      const octets = depuisBase64(masque);
      const { hauteurs } = mondeDe(appel).monde!;
      const octetDe = ([x, y, z]: [number, number, number]) => octets[(hauteurs.findIndex((h) => h.z === z) * rangeesParPlan + y) * largeur + x];
      const ancresNonVues = vue.projection.combat!.voisins.liste.filter((c) => c.camp !== 'heros' && c.pos && octetDe(c.pos) !== 255).map((c) => c.id);
      expect(ancresNonVues.length, `les voisins hors du groupe à l’ancrage non vu : ${ancresNonVues.join(', ')}`).toBeGreaterThan(0);
    } finally {
      appel('quitter');
    }
  });
});

describe('casesDesCibles — un couple monté partage sa case', () => {
  it('le cavalier et sa monture, au contact du chasseur, cibles tous deux, ont chacun leur case', () => {
    const banc = ouvrirLeBanc();
    lancerLeScenario(banc.getState, banc.setState, lancementDuScenario(testScenarios.find((s) => s.id === 'embuscade-fluviale')!, idsDeTest, banc.getState().catalogue));
    draineEtapes(banc.getState);
    const etat = () => banc.getState() as unknown as Jeu;
    banc.getState().fenetreValider('debutDuRound');
    const [cavalier, monture] = ['pirate-1', 'pirate-2'];
    const battle = etat().battle!;
    const chasseur = battle.combatants.find((c) => c.id === 'chasseur-de-test')!.pos!;
    const pos = [[1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0]].map(([x, y]) => positionPosee(etat().scene, { ...chasseur, x: chasseur.x + x, y: chasseur.y + y }))
      .find((p) => p.h === chasseur.h && !battle.combatants.some((c) => c.pos?.x === p.x && c.pos.y === p.y && c.pos.z === p.z))!;
    const couple: Record<string, Partial<Combatant>> = { [cavalier]: { mountId: monture, pos }, [monture]: { riderId: cavalier, pos } };
    banc.setState({ battle: { ...battle, turn: battle.order.indexOf('chasseur-de-test'), combatants: battle.combatants.map((c) => ({ ...c, ...couple[c.id] })) } });
    const { combat } = projeter(etat(), 0, 0, PROJECTION_SANS_BORNE);
    expect(combat!.cibles.liste, 'témoin : le cavalier et sa monture sont des cibles').toEqual(expect.arrayContaining([cavalier, monture]));
    const cases = casesDesCiblesDe(etat(), combat);
    const caseDuCouple = [pos.x, pos.y, pos.z ?? 0];
    expect([cases[cavalier], cases[monture]]).toEqual([caseDuCouple, caseDuCouple]);
  });
});

/** Le geste de la première valeur du premier choix que la fenêtre dessine (un choix sans focus : le Destin). */
const premierChoix = (v: VueDuPont) => gestesDessines(v).flatMap((g) => (g.type === 'choix' ? g.valeurs.map((b) => b.jeu) : []))[0];

/** Les noms que la vue `v` dessine : les combattants en vue, les héros hors combat. */
const nomsDessines = (v: VueDuPont) => [...(v.projection.combat?.voisins.liste ?? []), ...(v.projection.exploration?.heros ?? [])].map((c) => c.nom);

describe('le texte du jeu ne nomme pas un combattant hors de vue (#4017)', () => {
  it.each(['embuscade-fluviale', 'melee-dans-le-noir'])('%s : 150 gestes, ni le journal ni les zones de l’écran ne nomment un combattant hors de vue', { timeout: 120_000 }, (scenario) => {
    const { appel } = table();
    /** Chaque `Suite` de la réponse `r`, celles des programmes repris comprises. */
    const suitesDe = (r: Reponse): Suite[] => {
      let suite = suiteDe(r);
      const toutes = [suite];
      horlogeVirtuelle((jeton) => {
        suite = suiteDe(appel('reprendre', { jeton }));
        toutes.push(suite);
        return suite.programmes;
      }, suite.programmes).vider();
      return toutes;
    };
    try {
      const depart = suitesDe(appel('demarrer', { scenario, graine: 1 }));
      let vue = depart[depart.length - 1].vue;
      const etat = () => jeuBranche()!.get() as unknown as Jeu;
      const fuites: string[] = [];
      let neutres = 0;
      for (let n = 0; n < 150 && !vue.projection.combat?.fin; n++) {
        const geste = enFocus(vue)?.jeu ?? premierChoix(vue) ?? { type: 'terminerLeTour', args: [] };
        const suites = suitesDe(appel('jouer', geste));
        const caches = (etat().battle?.combatants ?? []).filter((c) => !combattantEnVue(etat(), c)).map((c) => c.label);
        for (const s of suites) {
          const nommables = new Set([...nomsDessines(vue), ...nomsDessines(s.vue)]);
          const texte = JSON.stringify([s.vue.zones, s.journal]);
          neutres += JSON.stringify(s.vue.zones).split(INCONNU).length - 1;
          fuites.push(...caches.filter((nom) => !nommables.has(nom) && texte.includes(nom)).map((nom) => `geste ${n} : ${nom}`));
          vue = s.vue;
        }
      }
      expect(neutres, 'témoin : un combattant hors de vue agit, les zones de l’écran le disent du nom neutre').toBeGreaterThan(0);
      expect(fuites).toEqual([]);
    } finally {
      appel('quitter');
    }
  });
});
