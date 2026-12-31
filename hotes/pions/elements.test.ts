// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { idsDeTest } from '../../src/engine/idsDeTest.testkit';
import { bourseOf, withBourseMoney } from '../../src/engine/bourse';
import { toBrass } from '../../src/engine/money';
import { combattantDeTest } from '../../src/engine/combattantDeTest.testkit';
import type { Combatant } from '../../src/engine/types';
import { COND } from '../../src/engine/conditions';
import { poserLaCarriereDeTest } from '../../src/data/carriereDeTest.testkit';
import { objetDeTest } from '../../src/engine/objetsDeTest.testkit';
import { etablissementDeTest, lieuDeTest } from '../../src/engine/lieuDeTest.testkit';
import { CLIC_DU_CHAMP, codexLookupById, creerPartie, ficheDuPorteur, etatInitialDuJeu, type EtatDeJeu } from '../../src/noyau/index';
import { narratif } from '../../src/noyau/monde/clues.fixture';
import { revealClue } from '../../src/noyau/monde/clues';
import { avecLaPosition } from '../../src/noyau/compagnies';
import { sceneDuColporteur } from '../../src/noyau/marchand.testkit';
import { composerLeJeu } from '../../src/hote/catalogue';
import { catalogueDeLaPartie } from '../../src/hote/contenu';
import { zonesDeLEtat } from '../../src/hote/ecran.testkit';
import { bouton, entite, puce, type CompendiumOuvert, type Entite, type Jeu, type PanneauDeLHote } from '../../src/hote/elements';
import { jouerLeJeu, type PartieDeLHote } from '../../src/hote/jouerLeJeu';
import { t } from '../../src/i18n';
import { tenueDesJetons } from '../../src/hote/partie';
import { fenetreADessiner } from '../../src/hote/gestes';
import { nouvelEntete, ouvrirLaPartie } from '../../src/hote/partieDeTest';
import { contenu as contenuDuCommun } from '../../src/scenes/fixtures/contenuDuCommun';
import { ICON_DEFS } from '../../src/data/schemas/icons';
import { DESSINS_DES_MOTIFS } from '../../src/data/schemas/motifs';
import { brancherLesElements, type DessinsDeLHote } from '../kit/elements';
import { monterLeGabarit } from '../kit/gabarits';
import { menerLaCreation } from './creation.testkit';
import { zonesDeLaPageDesReglages, zonesDesReglages } from '../../src/hote/reglages';
import { monterLaGestion } from './pageDeGestion';
import { dessinsDeLaPage } from './page';
import { ouvrirLeBanc } from '../../src/noyau/banc.testkit';
import { lancerLeScenario } from '../../src/noyau/lancementDeScenario';
import { lancementDuScenario } from '../../src/scenes/test-scenarios/_shared';
import { scenario as voyageMaritime } from '../../src/scenes/test-scenarios/14-voyage-maritime';
import { zonesDeLEcran } from '../../src/hote/ecran/ensemble';
import { type ZonesDeLEcran } from '../../src/hote/ecran/zones';
import { projeter } from '../../src/hote/projection';

/** Les dessins de l'hôte de test : les icônes et les motifs du registre, un fond, un paysage et un portrait par id. */
const DESSINS: DessinsDeLHote = {
  icone: (id) => ICON_DEFS[id] ?? { svg: '' },
  fond: (id) => `<svg data-fond="${id}"></svg>`,
  paysage: (couches) => `<svg data-paysage="${couches.join(' ')}"></svg>`,
  portrait: (id) => `<i data-combattant="${id}"></i>`,
  motifs: { largeur: 100, hauteur: 100, dessins: DESSINS_DES_MOTIFS },
  decor: { largeur: 100, hauteur: 64 },
};

const LIEU = lieuDeTest('bourg');

/** La vie de la page d'un test : ses écouteurs du document partent avec elle. */
let vie = new AbortController();
afterEach(() => {
  vie.abort();
  vie = new AbortController();
});

/** La racine du dépôt, d'où se lisent les feuilles du kit. */
const RACINE = join(dirname(fileURLToPath(import.meta.url)), '../..');

/** La feuille `chemin` et, à la place de chacun de ses `@import`, la feuille qu'il importe, comme la page la lit. */
const feuilleAvecSesImports = (chemin: string): string => readFileSync(chemin, 'utf8')
  .replace(/@import url\(([^)]+)\);/g, (_, url: string) => feuilleAvecSesImports(join(dirname(chemin), url)));

/** La page de gestion montée sur une partie du voyage maritime dont le premier héros possède une bête : `vue(objet)`,
 *  la vue de sa fiche que l'hôte pose (`zonesDeLEcran`), ouverte sur `objet` ; `dossier`, l'objet du dossier de la bête. */
function gestionDUnBien() {
  const { getState, setState, actions } = ouvrirLeBanc();
  lancerLeScenario(getState, setState, lancementDuScenario(voyageMaritime, idsDeTest, getState().catalogue));
  const porteur = getState().party[0].id;
  const uid = actions.ajouterLaPossession({ ownerId: porteur, location: { kind: 'avec-son-proprietaire' }, items: [], nature: 'bete', ref: { id: 'chien' }, label: 'Pistache' });
  const vue = (objet?: string) => {
    const s = getState();
    const zones = zonesDeLEcran(s, projeter(s, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(s), { fiche: { porteur, ...(objet ? { objet } : {}) } }, null, []);
    return { type: 'panneau' as const, monde: null, refus: null, zones };
  };
  const racine = document.createElement('div');
  return { racine, vue, dossier: `bien/${uid}`, ...monterLaGestion(racine, DESSINS, vie.signal, () => {}) };
}

/** La partie au bourg : un héros riche (une besace, une dague, une cape) près du colporteur (`sceneDuColporteur`),
 *  l'auberge du lieu, l'écran du lieu ouvert ; `etat` complète l'état de départ, `conditions` les États du héros. */
function auBourg(etat: Partial<EtatDeJeu> = {}, conditions: Combatant['conditions'] = []): PartieDeLHote {
  const items = [objetDeTest('besace'), objetDeTest('dague'), objetDeTest('cape')];
  const hero = withBourseMoney(combattantDeTest({ id: 'porteur', label: 'Porteur', camp: 'groupe', items, conditions }), { gold: 10, silver: 0, brass: 0 }, idsDeTest);
  const scene = sceneDuColporteur();
  const partie = creerPartie({
    ...etatInitialDuJeu(), screen: 'campaign', party: [{ ...hero, pos: { x: 1, y: 1 } }], partyPos: { x: 1, y: 1 }, ...avecLaPosition(etatInitialDuJeu(), { lieu: LIEU }), scene, lieuOuvert: true,
    worldMap: { id: 'carte', label: 'Carte', routes: [], places: [{ id: LIEU, label: 'Bourg', pos: { x: 0, y: 0 }, taille: 4, scene: { id: scene.id }, services: [{ id: etablissementDeTest('auberge'), kind: { id: 'auberge' }, label: 'Auberge' }] }] },
    ...etat,
  }, { graine: 7, catalogue: composerLeJeu({ regles: {} }), cadence: 'manuel', desFixes: true, persisterLeHeros: () => {} });
  return { partie, jetons: tenueDesJetons(partie), lignes: 0, jour: null };
}

/** La page de gestion au lieu ouvert de `auBourg` : `lieu(zones)`, la vue de son écran, une ligne au journal, `zones` par-dessus. */
function pageDuLieu() {
  const zones = { ...zonesDeLEtat(auBourg().partie.etat()), 'journal.lignes': [{ type: 'ligne' as const, id: 'journal/0', ton: 'neutre' as const, texte: 'Il pleut.', detail: null, touche: null }] };
  const racine = document.createElement('div');
  return {
    racine, page: monterLaGestion(racine, DESSINS, vie.signal, () => {}),
    lieu: (autres: Partial<ZonesDeLEcran> & { 'journal.lignes'?: typeof zones['journal.lignes'] } = {}) => ({ type: 'panneau' as const, monde: null, disposition: 'ecranDuLieu', refus: null, zones: { ...zones, ...autres } }),
  };
}

/** L'écran de `o` rendu dans un conteneur, rejoué à chaque jeu de ses éléments (`jouerLeJeu`) : la fiche ouverte au
 *  gabarit du kit, sa section `pressee` ouverte, et la création au gabarit `parcours` hors d'une fenêtre, l'élément qui se
 *  presse ouvert au clic, comme la page de gestion (`monterLaGestion`) ; les autres zones en panneaux (`panneaux`). */
function ecran(o: PartieDeLHote) {
  const racine = document.createElement('div');
  let panneau: PanneauDeLHote = null;
  let erreur: unknown = null;
  let pressee = '';
  const rendre = () => {
    const z = zonesDeLEtat(o.partie.etat(), panneau);
    racine.innerHTML = z['compendium.familles'] ? monterLeGabarit('compendium', z, DESSINS)
      : z['fiche.porteur'].length ? monterLeGabarit('fiche', z, DESSINS, { pressee })
      : z['creation.corps'].length && !z['fenetre.gestes'].length ? monterLeGabarit('parcours', z, DESSINS, { pressee }) : monterLeGabarit('panneaux', { 'journal.lignes': [], ...z }, DESSINS);
  };
  racine.addEventListener('click', (ev) => {
    const cible = ev.target as HTMLElement;
    const presse = cible.closest<HTMLElement>('.parcours-par-etapes [data-a="presse"]');
    if (!presse) return;
    pressee = presse.dataset.id!;
    if (!cible.closest('[data-jeu]')) rendre();
  });
  brancherLesElements(racine, (jeu) => {
    try {
      panneau = jouerLeJeu(o, jeu, panneau).panneau;
    } catch (e) {
      erreur = e;
    }
    rendre();
  });
  rendre();
  /** Les éléments rendus qui jouent un jeu dont le JSON vérifie `quoi`. */
  const jouant = (quoi: (jeu: Jeu) => boolean) => [...racine.querySelectorAll<HTMLElement>('[data-jeu]')].filter((e) => quoi(JSON.parse(e.dataset.jeu!) as Jeu));
  /** Clique `cible`, puis lève l'erreur que son jeu a levée. */
  const cliquer = (cible: HTMLElement | null | undefined) => {
    expect(cible, 'élément rendu').toBeTruthy();
    cible!.click();
    if (erreur) throw erreur;
  };
  const appel = (verbe: string, ...args: unknown[]) => (jeu: Jeu) => 'type' in jeu && jeu.type === verbe && args.every((a, i) => jeu.args[i] === a);
  /** Clique la plaque armée de chaque fenêtre, tant qu'une fenêtre se dessine. */
  const viderLesFenetres = () => {
    for (let n = 0; fenetreADessiner(o.partie.etat()) && n < 40; n++) cliquer(racine.querySelector<HTMLElement>('[data-zone="fenetre.gestes"] .plaque.armee'));
  };
  /** Ouvre la section `id` de la fiche. */
  const presser = (id: string) => {
    pressee = id;
    rendre();
  };
  return { racine, jouant, cliquer, appel, viderLesFenetres, presser, panneau: () => panneau };
}

describe('les éléments de la vue joués aux clics dans les pions (#5205)', () => {
  it('au lieu, le journal s’ouvre et se referme ; celui de l’interlude ne l’y laisse pas ouvert, et sans ligne le lieu montre ce qu’on y fait (#7025)', () => {
    const { racine, page, lieu } = pageDuLieu();
    const zone = () => racine.querySelector<HTMLElement>('.sur-place')?.dataset.zone;
    const presser = (sel: string) => racine.querySelector<HTMLElement>(sel)!.click();
    page.afficher({ type: 'lieu', refus: null, zones: { ...lieu().zones, 'fenetre.corps': [] } });
    presser('[data-service="journal"]');
    page.afficher(lieu());
    expect(zone(), 'après le journal de l’interlude').toBe('fenetre.corps');
    presser('[data-volet="journal"]');
    expect(zone()).toBe('journal.lignes');
    page.afficher(lieu({ 'journal.lignes': [] }));
    expect(zone(), 'un journal vide').toBe('fenetre.corps');
    page.afficher(lieu());
    presser('[data-volet="journal"]');
    expect(zone(), 'refermé').toBe('fenetre.corps');
  });

  it('au lieu, une entrée neuve du carnet se dit une fois ; celles d’une autre partie ne se disent pas, et son carnet ne reste pas ouvert (#7025)', () => {
    const { racine, page, lieu } = pageDuLieu();
    const note = () => racine.querySelector('.lieu-ouvert .avis')?.textContent ?? null;
    const tenu = { 'carnet.titre': [entite('carnet', 'Carnet', [])], 'carnet.affaires': [entite('objectif/chasse', 'La chasse', [])] };
    page.afficher(lieu());
    page.afficher(lieu(tenu));
    expect(note()).toContain('La chasse');
    racine.querySelector<HTMLElement>('.avis [data-a="carnet"]')!.click();
    expect(racine.querySelector('.lieu-ouvert'), 'le carnet couvre le lieu').toBeNull();
    page.afficher({ type: 'repos', refus: null });
    page.afficher(lieu(tenu));
    expect([!!racine.querySelector('.lieu-ouvert'), note()], 'une autre partie ouverte').toEqual([true, null]);
  });

  it('au lieu, une étape franchie puis l’Ambition accomplie se disent une fois chacune, « Lire » ouvre leur page ; une vue sans lieu ni carnet, entre deux, ne les redit pas (MyEdO/game#7459)', () => {
    const { racine, page, lieu } = pageDuLieu();
    const notes = () => [...racine.querySelectorAll('.lieu-ouvert .avis')].map((e) => e.querySelector('.etiquette')!.textContent + ' ' + e.querySelector('.nom-propre')!.textContent);
    const carnet = (...elements: Entite['elements']) => lieu({ 'carnet.titre': [entite('carnet', 'Carnet', [])], 'carnet.affaires': [entite('objectif/decouvreur', 'Découvreur', elements)] });
    const etapes = [entite('etape/a', 'Trouver la cité', [puce('franchie', 'Franchie', null)]), entite('etape/b', 'La cartographier', [])];
    page.afficher(carnet(entite('etape/a', 'Trouver la cité', []), etapes[1]));
    expect(notes(), 'à l’ouverture').toEqual([]);
    page.afficher(carnet(...etapes));
    expect(notes()).toEqual(['Étape franchie Trouver la cité']);
    page.afficher({ ...lieu(), disposition: 'fenetreModale' });
    page.afficher(carnet(...etapes));
    expect(notes(), 'après un Test joué au lieu').toEqual([]);
    page.afficher(carnet(...etapes, puce('accomplie', 'Accomplie', null)));
    expect(notes()).toEqual(['Ambition accomplie Découvreur']);
    racine.querySelector<HTMLElement>('.avis [data-a="carnet"]')!.click();
    expect(racine.querySelector('[data-id="objectif/decouvreur"]')?.getAttribute('aria-pressed')).toBe('true');
  });

  it('au lieu, le panneau garde son défilement d’un dessin à l’autre ; il repart du haut à un autre volet et à un autre lieu (MyEdO/game#7392)', () => {
    const { racine, page, lieu } = pageDuLieu();
    const panneau = () => racine.querySelector<HTMLElement>('.sur-place > .fond')!;
    const haut = (dessiner: () => void) => {
      const avant = panneau();
      avant.scrollTop = 120;
      dessiner();
      expect(panneau(), 'témoin : redessiné').not.toBe(avant);
      return panneau().scrollTop;
    };
    page.afficher(lieu());
    expect(haut(() => page.afficher(lieu())), 'même lieu, même volet').toBe(120);
    expect(haut(() => racine.querySelector<HTMLElement>('[data-volet="journal"]')!.click()), 'un autre volet').toBe(0);
    expect(haut(() => page.afficher(lieu())), 'le journal, redessiné').toBe(120);
    const [titre] = lieu().zones['fenetre.titre'];
    expect(haut(() => page.afficher(lieu({ 'fenetre.titre': [{ ...titre, texte: 'Le port' }] }))), 'un autre lieu').toBe(0);
  });

  it('au lieu, la consigne de l’étape et les gestes de la page restent à l’écran (#7025)', () => {
    const { racine, page, lieu } = pageDuLieu();
    page.afficher({ ...lieu(), etape: { objectif: 'Tenir la côte', aide: 'Envoyez vos colons.' }, auLieu: { gestes: '<button data-page>Sortir</button>' } });
    expect(racine.querySelector('.lieu-ouvert')!.textContent).toContain('Tenir la côte · Envoyez vos colons.');
    expect(racine.querySelector('.lieu-ouvert [data-page]')).not.toBeNull();
  });

  it('le carnet s’ouvre par sa pastille au gabarit du kit, montre les pistes et pièces révélées, transmet les clics de lecture et d’épingle et se ferme par sa croix (#4411, #7160)', () => {
    const dossier = structuredClone(narratif);
    dossier.documents.push({ id: 'pli', titre: 'Pli du soir', prose: 'Le rendez-vous est à minuit.' });
    const [indice, cache] = dossier.indices;
    indice.stades[0].documentId = 'pli';
    const o = auBourg({ lieuOuvert: false, campaignNarratif: dossier, clues: revealClue({}, indice, 0) });
    const racine = document.createElement('div');
    const page = monterLaGestion(racine, DESSINS, vie.signal, () => {});
    const afficher = () => page.afficher({ type: 'panneau', monde: null, refus: null, zones: zonesDeLEtat(o.partie.etat(), null) });
    page.brancher((jeu) => {
      jouerLeJeu(o, jeu, null);
      afficher();
    });
    afficher();
    expect(racine.querySelector('[data-piece="affaire"]'), 'fermé, le carnet n’est que sa pastille').toBeNull();
    racine.querySelector<HTMLElement>('[data-a="carnet"]')!.click();
    expect(racine.querySelector('[data-piece="cartouche"]')?.textContent).toContain(t('pont.carnetNouveau'));
    const affaire = () => racine.querySelector<HTMLElement>('[data-piece="affaire"]')!;
    expect(affaire().textContent).toContain(indice.titre);
    expect(affaire().textContent).not.toContain(cache.titre);
    expect(affaire().textContent).not.toContain(indice.stades[1].prose);
    expect(affaire().querySelector('.lu')?.textContent).toContain('Le rendez-vous est à minuit.');
    expect(racine.querySelector('[data-piece="colonne-gestion"] .documents')?.textContent).toContain('Pli du soir');
    const z = zonesDeLEtat(o.partie.etat(), null);
    const lu = z['carnet.affaires'].flatMap((a) => a.elements).find((x) => x.type === 'entite' && x.id === `indice/${indice.id}`);
    const titre = lu?.type === 'entite' ? lu.elements.find((x) => x.type === 'ligne' && x.id.startsWith('titre/')) : undefined;
    expect(titre?.type === 'ligne' && titre.page, 'le titre du stade lu porte le document qu’il nomme').toEqual(z['carnet.documents'].find((d) => d.id === 'document/pli'));
    affaire().querySelector<HTMLElement>('[data-id="epingle"]')!.click();
    expect(o.partie.etat().clues[indice.id].épinglé).toBe(true);
    expect(racine.querySelector('[data-piece="colonne-gestion"] .rubrique-du-rail .plaque .prix')?.textContent, 'le compte des épinglés suit l’hôte').toBe('1');
    affaire().querySelector<HTMLElement>('[data-id="lecture"]')!.click();
    expect(affaire().querySelector('[data-id="lecture"]')).toBeNull();
    racine.querySelector<HTMLElement>('[data-piece="fermer"]')!.click();
    expect(racine.querySelector('[data-piece="affaire"]')).toBeNull();
    expect(racine.querySelector('[data-a="carnet"]')).not.toBeNull();
  });

  it('l’échoppe d’un marchand de la scène : acheter puis vendre, la bourse change', () => {
    const o = auBourg();
    const e = ecran(o);
    const bourse = () => toBrass(bourseOf(o.partie.etat().party[0]));
    e.cliquer(e.racine.querySelector<HTMLElement>('[data-id="fenetreFermer@ecranDuLieu"]'));
    e.cliquer(e.jouant((j) => 'suite' in j && j.suite.some((a) => a.type === 'jouerAction' && a.args[1] === 'commercer'))[0]);
    expect(o.partie.etat().merchant).not.toBeNull();
    const avant = bourse();
    e.cliquer(e.jouant(e.appel('fenetreChoisir', 'marchand', 'ajouterAuPanier'))[0]);
    e.cliquer(e.jouant(e.appel('fenetreChoisir', 'marchand', 'payer'))[0]);
    const apresAchat = bourse();
    expect(apresAchat).toBeLessThan(avant);
    const rangees = new Set(o.partie.etat().party[0].items!.filter((i) => !i.equipped).map((i) => i.uid));
    e.cliquer(e.jouant((j) => e.appel('fenetreChoisir', 'marchand', 'ajouterALaVente')(j) && 'type' in j && rangees.has(j.args[2] as string))[0]);
    e.cliquer(e.racine.querySelector<HTMLElement>('[data-element="bouton"][data-id="vendre"]'));
    expect(bourse()).toBeGreaterThan(apresAchat);
  });

  it('une nuit à l’auberge : le repos ouvert puis validé, la nuit avance', () => {
    const o = auBourg();
    const e = ecran(o);
    const nuit = o.partie.etat().lastNightDay;
    e.cliquer(e.jouant(e.appel('prendreLOffre', 'auberge', 'dormir'))[0]);
    e.cliquer(e.jouant(e.appel('fenetreValider', 'repos'))[0]);
    expect(o.partie.etat().lastNightDay).toBeGreaterThan(nuit ?? -1);
  });

  it('l’interlude ouvert, son dé fixé par le formulaire, puis clos par ses gestes', () => {
    const o = auBourg({ lieuOuvert: false });
    o.partie.etat().ouvrirLInterlude(1);
    const e = ecran(o);
    const fixer = e.racine.querySelector<HTMLFormElement>('[data-zone="fenetre.gestes"] form[data-verbe="jetImposerLeResultat"]')!;
    fixer.querySelector<HTMLInputElement>('[data-saisie="saisieNombre"] input')!.value = '42';
    e.cliquer(fixer.querySelector<HTMLElement>('[data-a="formulaire"]'));
    expect([...e.racine.querySelectorAll('[data-zone="fenetre.corps"] [data-element="jet"] [data-primitive="d10"]')].map((d) => d.getAttribute('aria-label'))).toContain('42');
    for (let n = 0; o.partie.etat().interlude && n < 20; n++) e.cliquer(e.racine.querySelector<HTMLElement>('[data-zone="fenetre.gestes"] .plaque.armee, [data-zone="fenetre.corps"] .plaque.armee'));
    expect(o.partie.etat().interlude).toBeFalsy();
  });

  it('une saisie requise du formulaire laissée vide part null, que le noyau refuse en nommant l’argument', () => {
    const o = auBourg({ lieuOuvert: false });
    o.partie.etat().ouvrirLInterlude(1);
    const e = ecran(o);
    const fixer = e.racine.querySelector<HTMLFormElement>('[data-zone="fenetre.gestes"] form[data-verbe="jetImposerLeResultat"]')!;
    fixer.querySelector<HTMLInputElement>('[data-saisie="saisieNombre"] input')!.value = '';
    expect(() => e.cliquer(fixer.querySelector<HTMLElement>('[data-a="formulaire"]'))).toThrow(/jetImposerLeResultat : roll : /);
  });

  it('la fiche d’un héros : ouverte, une possession choisie, sa nature et ses faits au Compendium, son renvoi qui l’y ouvre, ôtée puis portée, une autre rangée', () => {
    const o = auBourg({ lieuOuvert: false }, [{ id: COND.aTerre, value: 1 }]);
    const e = ecran(o);
    const id = o.partie.etat().party[0].id;
    const objet = (uid: string) => o.partie.etat().party[0].items!.find((i) => i.uid === uid)!;
    const geste = (gid: string) => e.racine.querySelector<HTMLElement>(`.chose-ouverte [data-id="${gid}"]`);
    /** Ce que la possession ouverte est, ses faits, son nom au Compendium. */
    const sous = () => e.racine.querySelector('.chose-ouverte .sous-titre')?.textContent;
    const faits = () => [...e.racine.querySelectorAll('.chose-ouverte .faits .rub')].map((x) => x.textContent);
    const renvoiAuCompendium = () => e.racine.querySelector<HTMLElement>('.chose-ouverte [data-id="renvoi"]');
    /** Où la ligne de la possession `uid` la dit. */
    const ou = (uid: string) => e.racine.querySelector(`[data-id="possession/${uid}"] .raison`)?.textContent;
    /** La première possession de la fiche dont le geste `gid` se joue, choisie ; celle qui l'est déjà le reste. */
    const choisir = (gid: string): string => {
      for (const { uid } of o.partie.etat().party[0].items!) {
        const vu = e.panneau();
        if (!(vu && 'fiche' in vu && vu.fiche?.objet === uid)) e.cliquer(e.jouant((j) => 'fiche' in j && j.fiche?.objet === uid)[0]);
        if (geste(gid) && !geste(gid)!.hasAttribute('disabled')) return uid;
      }
      throw new Error(`aucune possession à ${gid}`);
    };
    e.cliquer(e.jouant((j) => 'fiche' in j && j.fiche?.porteur === id && j.fiche.objet === undefined)[0]);
    expect(e.panneau()).toEqual({ fiche: { porteur: id } });
    const caseDuHeros = e.racine.querySelector<HTMLElement>(`#bandeau [data-id="heros/${id}"]`)!;
    const auBandeau = [caseDuHeros, ...caseDuHeros.querySelectorAll<HTMLElement>('[data-jeu]')].filter((x) => x.dataset.jeu).map((x) => JSON.parse(x.dataset.jeu!));
    expect([auBandeau, caseDuHeros.getAttribute('aria-pressed')], 'au bandeau, sa case n\'a qu\'un geste, celui de sa fiche, pressé').toEqual([[{ fiche: null }], 'true']);
    e.presser('section/possessions');
    const portee = choisir('porter');
    const avant = objet(portee).equipped;
    e.cliquer(geste('porter'));
    expect(objet(portee).equipped).toBe(!avant);
    e.cliquer(geste('porter'));
    expect(objet(portee).equipped).toBe(avant);
    const rangee = choisir('ranger/0');
    const auCodex = codexLookupById('trappings', objet(rangee).trappingId);
    expect([sous(), faits()], 'la nature et les faits de sa fiche au Compendium').toEqual([auCodex?.sub, auCodex?.meta?.map((x) => x.label)]);
    expect(JSON.parse(renvoiAuCompendium()!.dataset.jeu!), 'son renvoi ouvre le Compendium sur elle').toMatchObject({ compendium: { categorie: 'trappings', id: objet(rangee).trappingId } });
    e.cliquer(geste('ranger/0'));
    expect(e.panneau()).toEqual({ fiche: { porteur: id, objet: rangee } });
    expect(ou(rangee)).toContain(t('ecran.objet.contenant', { contenant: '' }).trim());
    const tenue = choisir('main');
    e.cliquer(geste('main'));
    expect([ficheDuPorteur(o.partie.etat(), id)!.possessions.find((p) => p.uid === tenue)?.etat, ou(tenue)], 'prise en main, sa ligne le dit')
      .toEqual([{ sorte: 'enMain' }, t('ecran.fiche.enMain')]);
    e.presser('section/attaques');
    const armes = ficheDuPorteur(o.partie.etat(), id)!.armes;
    const cartes = [...e.racine.querySelectorAll<HTMLElement>('.attaques .arme')];
    expect(armes.length, 'une arme tenue').toBeGreaterThan(0);
    expect(cartes.map((c) => [c.querySelector('.nom-propre')?.textContent, c.querySelector('.disque')?.textContent, JSON.parse(c.dataset.jeu ?? 'null')?.compendium?.id]),
      'chaque arme en carte : son nom, son Test, son renvoi au Compendium en geste de la carte').toEqual(armes.map((a) => [a.libelle, String(a.valeur), a.renvoi?.id]));
  });

  describe('une carrière de fixture', () => {
    const { carriere, talent } = poserLaCarriereDeTest('fiche-web');

    it('la fiche d’un héros : une Caractéristique pressée s’augmente au volet, une Compétence s’achète au bout de sa ligne, un Talent sous « À apprendre »', () => {
      const heros = combattantDeTest({ id: 'porteur', label: 'Porteur', camp: 'groupe', career: carriere, careerLevel: 1, xp: 10_000, progression: '5e', pos: { x: 1, y: 1 } });
      const o = auBourg({ lieuOuvert: false, party: [heros] });
      const e = ecran(o);
      e.cliquer(e.jouant((j) => 'fiche' in j && j.fiche?.porteur === heros.id && j.fiche.objet === undefined)[0]);
      const carac = e.jouant((j) => 'fiche' in j && j.fiche?.objet === 'carac/sociabilite')[0];
      e.cliquer(carac);
      expect(e.panneau(), 'la case pressée s’ouvre au volet').toEqual({ fiche: { porteur: heros.id, objet: 'carac/sociabilite' } });
      e.cliquer(e.racine.querySelector<HTMLElement>('.colonne-du-volet .chose-ouverte [data-id="augmenter"]'));
      expect([o.partie.etat().party[0].xp! < 10_000, o.partie.etat().party[0].charAdvances?.sociabilite ?? 0], 'augmentée, ses PX dépensés').toEqual([true, 5]);
      e.presser('section/competences');
      const xp = o.partie.etat().party[0].xp!;
      e.cliquer(e.racine.querySelector<HTMLElement>('.termes [data-id="acheter"]'));
      expect(o.partie.etat().party[0].xp, 'la Compétence achetée au bout de sa ligne').toBeLessThan(xp);
      e.presser('section/talents');
      expect([...e.racine.querySelectorAll('.termes > .rub')].map((r) => r.textContent), 'les Talents à apprendre sous leur intertitre').toEqual([t('ecran.progression.offertes')]);
    });

    it('la fiche d’un héros au Compendium : une puce du profil s’ouvre au volet, d’où son entrée s’ouvre, un renvoi se suit, « Fermer » rend la fiche', () => {
      const heros = combattantDeTest({ id: 'porteur', label: 'Porteur', camp: 'groupe', career: carriere, careerLevel: 1, pos: { x: 1, y: 1 } });
      const e = ecran(auBourg({ lieuOuvert: false, party: [heros] }));
      const fiche = { fiche: { porteur: heros.id } };
      /** Le renvoi au Compendium que joue l'élément `el`. */
      const renvoi = (el: HTMLElement) => (JSON.parse(el.dataset.jeu!) as { compendium: { geste: 'suivre'; categorie: string; id: string } }).compendium;
      const suivant = (dans: string, id: string) => e.jouant((j) => 'compendium' in j && j.compendium?.geste === 'suivre' && j.compendium.id === id)
        .find((el) => el.closest(dans));
      const montree = () => (e.panneau() as { compendium: CompendiumOuvert }).compendium.session.montree?.id;
      const fermer = () => e.cliquer(e.racine.querySelector<HTMLElement>('[data-piece="barre-du-compendium"] [data-id="fermer"]'));
      e.cliquer(e.jouant((j) => 'fiche' in j && j.fiche?.porteur === heros.id && j.fiche.objet === undefined)[0]);

      e.cliquer(e.racine.querySelector<HTMLElement>('[data-place="identite-du-heros/profil"] [data-jeu]'));
      const ouverte = { fiche: { ...fiche.fiche, objet: 'profil/m' } };
      expect(e.panneau(), 'la puce s’ouvre au volet').toEqual(ouverte);
      const auCodex = e.racine.querySelector<HTMLElement>('.colonne-du-volet .chose-ouverte [data-id="renvoi"]')!;
      e.cliquer(auCodex);
      expect(e.panneau()).toMatchObject({ compendium: { fiche: ouverte.fiche } });
      expect(montree(), 'l’entrée de la puce').toBe(renvoi(auCodex).id);
      expect((e.panneau() as { compendium: CompendiumOuvert }).compendium.session.edition, 'sous l’édition de la partie, sans cœur déclaré la 4e').toBe('4e');
      expect(e.racine.querySelector('[data-place="identite-du-heros/profil"]'), 'la fiche cède la place').toBeNull();
      expect(e.racine.querySelector('[data-piece="fiche-du-compendium"] .tete'), 'la fiche de l’entrée').not.toBeNull();
      fermer();
      expect(e.panneau()).toEqual(ouverte);

      e.cliquer(e.jouant((j) => 'fiche' in j && j.fiche?.objet === 'carriere')[0]);
      e.cliquer(suivant('.colonne-du-volet', carriere));
      expect(montree(), 'la carrière').toBe(carriere);
      e.cliquer(suivant('[data-piece="fiche-du-compendium"]', talent));
      expect(montree(), 'son Talent, renvoi suivi').toBe(talent);
      fermer();
      expect(e.panneau()).toEqual({ fiche: { ...fiche.fiche, objet: 'carriere' } });
      expect(e.racine.querySelector('[data-place="identite-du-heros/profil"]'), 'la fiche rouverte').not.toBeNull();
    });
  });

  it('la création d’un héros au gabarit `parcours` : la frise à sa première page, le registre de son porteur, ses gestes de pas, le groupe en bande ; menée page après page, le héros engagé au groupe', () => {
    const o = auBourg({ lieuOuvert: false, tailleDuGroupe: 2 });
    const e = ecran(o);
    e.cliquer(e.racine.querySelector<HTMLElement>('[data-zone="groupe.gestes"] [data-id="creation"]'));
    const piece = (nom: string) => e.racine.querySelector<HTMLElement>(`[data-piece="${nom}"]`);
    const etapes = [...piece('etapes')!.querySelectorAll<HTMLElement>('.etape')];
    expect(etapes.map((x) => x.className), 'la frise : la première page en cours, les autres à venir')
      .toEqual(etapes.map((_, k) => `etape ${k ? 'a-venir' : 'en-cours'}`));
    expect(piece('etapes')!.querySelector('.croix [data-id="creation"]'), 'la croix qui abandonne la création').not.toBeNull();
    expect(piece('registre-des-etapes')!.querySelectorAll('.etape-du-registre').length, 'le registre, une ligne par page').toBe(etapes.length);
    expect(piece('pas-du-parcours')!.querySelector('[data-id="suivante"]')?.hasAttribute('disabled'), 'la suivante fermée, la race à choisir').toBe(true);
    expect(piece('groupe-en-bande')!.textContent, 'le groupe en bande').toContain(o.partie.etat().party[0].label);
    menerLaCreation(e.racine, e.cliquer, () => o.partie.etat(), e.viderLesFenetres);
    expect(o.partie.etat().party).toHaveLength(2);
    expect(e.panneau()).toBeNull();
  });

  it('la création montrée par la page de gestion porte le menu de la partie que sa vue lui donne, comme la fondation (#6916)', () => {
    const o = auBourg({ lieuOuvert: false, tailleDuGroupe: 2 });
    const { panneau } = jouerLeJeu(o, { creation: { geste: 'ouvrir', args: [] } }, null);
    const racine = document.createElement('div');
    const { afficher } = monterLaGestion(racine, DESSINS, vie.signal, () => {});
    const zones = zonesDeLEtat(o.partie.etat(), panneau);
    const menu = { enScene: null, zones: { 'partie.menu': [entite('menu', t('ecran.partie.menu'), [])], 'partie.gestes': [bouton('sauvegardes', t('ecran.partie.sauvegardes'), { sauvegardes: true })], 'partie.pause': [] }, raccourcis: [], reglages: { ...zonesDesReglages(null, { id: 'essai', composition: { regles: {} } }, null), ...zonesDeLaPageDesReglages() } };
    afficher({ type: 'panneau', monde: null, refus: null, menu, zones });
    expect(racine.querySelector('[data-piece="etapes"]'), 'au gabarit `parcours`').not.toBeNull();
    const rond = racine.querySelector<HTMLElement>('[data-piece="coins"] > .coin-de-partie [data-geste="menu"]')!;
    expect(rond.getAttribute('aria-label'), 'le rond du menu de la partie au coin de l’écran').toBe(t('ecran.partie.menu'));
    expect(racine.querySelector<HTMLElement>('.pause')!.hidden, 'le menu fermé').toBe(true);
    rond.click();
    expect(racine.querySelector('.pause [data-piece="entrees"] [data-id="sauvegardes"]'), 'le rond ouvre le menu de la partie sur la vue').not.toBeNull();
    racine.querySelector<HTMLElement>('.pause [data-piece="coins"] [data-geste="reprendre"]')!.click();
    expect(racine.querySelector<HTMLElement>('.pause')!.hidden, 'son rond armé le referme').toBe(true);
    afficher({ type: 'panneau', monde: null, refus: null, zones });
    expect(racine.querySelector('.coin-de-partie'), 'sans menu, aucun coin').toBeNull();
  });

  it('une étape de la création remontrée garde le défilement de ses listes', () => {
    const o = auBourg({ lieuOuvert: false, tailleDuGroupe: 2 });
    const { panneau } = jouerLeJeu(o, { creation: { geste: 'ouvrir', args: [] } }, null);
    const racine = document.createElement('div');
    const { afficher } = monterLaGestion(racine, DESSINS, vie.signal, () => {});
    const montrer = () => afficher({ type: 'panneau', monde: null, refus: null, zones: zonesDeLEtat(o.partie.etat(), panneau) });
    const liste = () => racine.querySelector<HTMLElement>('[data-piece="choix"] [data-defile], [data-piece="choix"][data-defile]')!;
    montrer();
    liste().scrollTop = 40;
    montrer();
    expect(liste().scrollTop).toBe(40);
  });

  it('la page de gestion tient à part la section ouverte de la fiche et ce que le dossier d’un bien tient pressé : « Renommer » pressé au dossier, la fiche rouvre la section quittée (#7160)', () => {
    const { racine, afficher, vue, dossier } = gestionDUnBien();
    const ouverte = () => racine.querySelector('[data-piece="sections-du-heros"] .onglets .ruban')?.textContent?.trim();
    afficher(vue());
    racine.querySelector<HTMLElement>('[data-piece="sections-du-heros"] [data-a="onglet"][data-k="section/possessions"]')!.click();
    const quittee = ouverte();
    afficher(vue(dossier));
    racine.querySelector<HTMLElement>('[data-zone="fiche.objet"] .renommer [data-a="presse"]')!.click();
    const enSaisie = racine.querySelector('#identite .nom-propre form[data-verbe]') !== null;
    afficher(vue());
    expect([quittee, enSaisie, ouverte()]).toEqual(['Possessions', true, 'Possessions']);
    afficher(vue(dossier));
    expect(racine.querySelector('#identite .nom-propre form[data-verbe]'), 'le dossier rouvert ne tient plus rien pressé').toBeNull();
  });

  it('le dossier d’un bien de la page de gestion prend aux feuilles du kit, que toute page lit, sa tête, ses compteurs, son profil en douze colonnes et sa niche (#7160)', () => {
    const { racine, afficher, vue, dossier } = gestionDUnBien();
    const style = document.createElement('style');
    style.textContent = feuilleAvecSesImports(join(RACINE, 'hotes/kit/kit.css'));
    document.head.append(style);
    document.body.append(racine);
    afficher(vue(dossier));
    const calcule = (selecteur: string) => getComputedStyle(racine.querySelector(selecteur)!);
    expect([calcule('#bande > .fond').gridTemplateColumns, calcule('#identite .tete').display, calcule('#identite .reserves').display, calcule('#figure .niche').width])
      .toEqual(['repeat(12, minmax(0px, 1fr))', 'flex', 'grid', '100%']);
    style.remove();
    racine.remove();
  });

  it('un nom ne se coupe que dans une case serrée du bandeau : à quatre héros, à la ligne d’un lanceur, au titre du round, il se lit entier (#7160)', () => {
    const style = document.createElement('style');
    style.textContent = feuilleAvecSesImports(join(RACINE, 'hotes/kit/kit.css'));
    document.head.append(style);
    const page = document.createElement('div');
    page.innerHTML = '<div id="bandeau"><div class="case-du-heros"><div class="nom-propre">Quintus</div></div></div><div class="cases-du-bandeau"><div class="case-du-heros"><div class="nom-propre">Quintus</div></div></div>'
      + '<div id="verdict" class="tests"><button class="lanceur"><span><b></b><i>Changements du vent</i></span></button></div><div id="round"><div class="titre">Round 10</div></div>';
    document.body.append(page);
    const calcule = (selecteur: string) => getComputedStyle(page.querySelector(selecteur)!);
    expect([calcule('#bandeau .nom-propre').whiteSpace, calcule('.cases-du-bandeau .nom-propre').whiteSpace, calcule('.lanceur i').whiteSpace, calcule('#round .titre').whiteSpace])
      .toEqual(['normal', 'nowrap', 'normal', 'nowrap']);
    style.remove();
    page.remove();
  });

  it('le bandeau de la page de gestion, au dessin de la page (`dessinsDeLaPage`), allume la case ET le portrait du héros dont la fiche est ouverte, comme la maquette (#7160)', () => {
    const { getState, setState } = ouvrirLeBanc();
    lancerLeScenario(getState, setState, lancementDuScenario(voyageMaritime, idsDeTest, getState().catalogue));
    const porteur = getState().party[0].id;
    const s = getState();
    const zones = zonesDeLEcran(s, projeter(s, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(s), { fiche: { porteur } }, null, []);
    const racine = document.createElement('div');
    monterLaGestion(racine, dessinsDeLaPage(() => getState()), vie.signal, () => {}).afficher({ type: 'panneau', monde: null, refus: null, zones });
    const releve = [...racine.querySelectorAll<HTMLElement>('#bandeau .case-du-heros')]
      .map((c) => [c.dataset.id, c.classList.contains('choisi'), c.querySelector('.portrait.choisi') !== null]);
    expect(releve.filter(([, choisi, portrait]) => choisi || portrait)).toEqual([[`heros/${porteur}`, true, true]]);
  });

  it('un appel qui demande un héros (`heros_a_creer`), le groupe plein : aucune création ne se montre, le refus d’ouvrir dit au bouton « Nouveau héros » (#6048)', () => {
    const catalogue = catalogueDeLaPartie([]);
    const ouverte = ouvrirLaPartie(catalogue, contenuDuCommun, nouvelEntete(catalogue, 'effets-scriptes', { graine: 7 }), () => {});
    const o: PartieDeLHote = { ...ouverte, lignes: 0, jour: null };
    const e = ecran(o);
    e.viderLesFenetres();
    jouerLeJeu(o, { type: CLIC_DU_CHAMP, args: [{ x: 2, y: 6 }] }, null);
    const signer = zonesDeLEtat(o.partie.etat())['exploration.gestes'].find((b) => b.libelle.startsWith('Avis d’enrôlement'));
    expect(signer, 'à portée, l’avis offre son geste d’exploration').toBeDefined();
    const groupe = o.partie.etat().party.map((h) => h.id);
    expect(groupe.length, 'témoin : le groupe est plein').toBe(o.partie.etat().tailleDuGroupe);
    const refus = t('refus.partyFull', { max: o.partie.etat().tailleDuGroupe });
    const { panneau } = jouerLeJeu(o, signer!.jeu, null);
    expect([panneau, o.partie.etat().creation], 'aucune création ouverte ni montrée').toEqual([null, null]);
    expect(zonesDeLEtat(o.partie.etat())['groupe.gestes'].find((b) => b.id === 'creation')?.refus, 'le refus au bouton « Nouveau héros »').toBe(refus);
    expect(o.partie.etat().party.map((h) => h.id), 'la partie n’a pas changé de groupe').toEqual(groupe);
    o.partie.fermer();
  });
});
