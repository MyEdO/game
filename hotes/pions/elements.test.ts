// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { idsDeTest } from '../../src/engine/idsDeTest.testkit';
import { bourseOf, withBourseMoney } from '../../src/engine/bourse';
import { toBrass } from '../../src/engine/money';
import { combattantDeTest } from '../../src/engine/combattantDeTest.testkit';
import type { CharKey, Combatant } from '../../src/engine/types';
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
import type { CompendiumOuvert, Jeu, PanneauDeLHote } from '../../src/hote/elements';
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
import { dessinerLesZones } from './elements';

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

/** La partie au bourg : un héros riche (une besace, une dague, une cape) près du colporteur (`sceneDuColporteur`),
 *  l'auberge du lieu, l'écran du lieu ouvert ; `etat` complète l'état de départ, `conditions` les États du héros. */
function auBourg(etat: Partial<EtatDeJeu> = {}, conditions: Combatant['conditions'] = []): PartieDeLHote {
  const items = [objetDeTest('besace'), objetDeTest('dague'), objetDeTest('cape')];
  const hero = withBourseMoney(combattantDeTest({ id: 'porteur', label: 'Porteur', kind: 'heros', items, conditions }), { gold: 10, silver: 0, brass: 0 }, idsDeTest);
  const scene = sceneDuColporteur();
  const partie = creerPartie({
    ...etatInitialDuJeu(), screen: 'campaign', party: [{ ...hero, pos: { x: 1, y: 1 } }], partyPos: { x: 1, y: 1 }, ...avecLaPosition(etatInitialDuJeu(), { lieu: LIEU }), scene, lieuOuvert: true,
    worldMap: { id: 'carte', label: 'Carte', routes: [], places: [{ id: LIEU, label: 'Bourg', pos: { x: 0, y: 0 }, taille: 4, scene: { id: scene.id }, services: [{ id: etablissementDeTest('auberge'), kind: { id: 'auberge' }, label: 'Auberge' }] }] },
    ...etat,
  }, { graine: 7, catalogue: composerLeJeu({ regles: {} }), cadence: 'manuel', desFixes: true, persisterLeHeros: () => {} });
  return { partie, jetons: tenueDesJetons(partie), lignes: 0, jour: null };
}

/** L'écran de `o` rendu dans un conteneur, rejoué à chaque jeu de ses éléments (`jouerLeJeu`) : la fiche ouverte au
 *  gabarit du kit, sa section `pressee` ouverte, comme la page de gestion (`monterLaGestion`) ; les autres zones en
 *  panneaux (`dessinerLesZones`). */
function ecran(o: PartieDeLHote) {
  const racine = document.createElement('div');
  let panneau: PanneauDeLHote = null;
  let erreur: unknown = null;
  let pressee = '';
  const rendre = () => {
    const z = zonesDeLEtat(o.partie.etat(), panneau);
    racine.innerHTML = z['fiche.porteur'].length ? monterLeGabarit('fiche', z, DESSINS, { pressee }) : dessinerLesZones(z, DESSINS);
  };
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
    for (let n = 0; fenetreADessiner(o.partie.etat()) && n < 20; n++) cliquer(racine.querySelector<HTMLElement>('[data-zone="fenetre.gestes"] .plaque.armee'));
  };
  /** Ouvre la section `id` de la fiche. */
  const presser = (id: string) => {
    pressee = id;
    rendre();
  };
  return { racine, jouant, cliquer, appel, viderLesFenetres, presser, panneau: () => panneau };
}

describe('les éléments de la vue joués aux clics dans les pions (#5205)', () => {
  it('le carnet affiche les pistes et pièces révélées et transmet les clics de lecture et d’épingle (#4411)', () => {
    const dossier = structuredClone(narratif);
    dossier.documents.push({ id: 'pli', titre: 'Pli du soir', prose: 'Le rendez-vous est à minuit.' });
    const [indice, cache] = dossier.indices;
    indice.stades[0].documentId = 'pli';
    const o = auBourg({ lieuOuvert: false, campaignNarratif: dossier, clues: revealClue({}, indice, 0) });
    const e = ecran(o);
    const affaires = e.racine.querySelector('[data-zone="carnet.affaires"]')!;
    expect(affaires.closest('.cadre')?.querySelector('.ruban')?.textContent).toContain(t('pont.carnetNouveau'));
    expect(affaires.textContent).toContain(indice.titre);
    expect(affaires.textContent).not.toContain(cache.titre);
    expect(affaires.textContent).not.toContain(indice.stades[1].prose);
    expect(e.racine.querySelector('[data-zone="carnet.documents"]')?.textContent).toContain(dossier.documents[0].prose);
    e.cliquer(e.jouant(e.appel('epinglerLIndice', indice.id, true))[0]);
    expect(o.partie.etat().clues[indice.id].épinglé).toBe(true);
    e.cliquer(e.jouant(e.appel('marquerLesIndices'))[0]);
    expect(e.jouant(e.appel('marquerLesIndices'))).toHaveLength(0);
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

  it('la fiche d’un héros : ouverte, une possession choisie, sa nature et ses faits au Compendium, son nom qui l’y ouvre, ôtée puis portée, une autre rangée', () => {
    const o = auBourg({ lieuOuvert: false }, [{ id: COND.aTerre, value: 1 }]);
    const e = ecran(o);
    const id = o.partie.etat().party[0].id;
    const objet = (uid: string) => o.partie.etat().party[0].items!.find((i) => i.uid === uid)!;
    const geste = (gid: string) => e.racine.querySelector<HTMLElement>(`.ouvert [data-id="${gid}"]`);
    /** Ce que la possession ouverte est, ses faits, son nom au Compendium. */
    const sous = () => e.racine.querySelector('.ouvert .sous-titre')?.textContent;
    const faits = () => [...e.racine.querySelectorAll('.ouvert .faits .rub')].map((x) => x.textContent);
    const nomAuCompendium = () => e.racine.querySelector<HTMLElement>('.ouvert .cartouche [data-id="renvoi"]');
    /** Où la ligne de la possession `uid` la dit. */
    const ou = (uid: string) => e.racine.querySelector(`[data-id="possession/${uid}"] .raison`)?.textContent;
    /** La première possession de la fiche dont le geste `gid` se joue, choisie. */
    const choisir = (gid: string): string => {
      for (const { uid } of o.partie.etat().party[0].items!) {
        e.cliquer(e.jouant((j) => 'fiche' in j && j.fiche?.objet === uid)[0]);
        if (geste(gid) && !geste(gid)!.hasAttribute('disabled')) return uid;
      }
      throw new Error(`aucune possession à ${gid}`);
    };
    e.cliquer(e.jouant((j) => 'fiche' in j && j.fiche?.porteur === id && j.fiche.objet === undefined)[0]);
    expect(e.panneau()).toEqual({ fiche: { porteur: id } });
    const auSocle = [...e.racine.querySelectorAll<HTMLElement>(`[data-entite][data-id="heros/${id}"] [data-jeu]`)].map((x) => JSON.parse(x.dataset.jeu!));
    expect(auSocle, 'au socle, sa carte n\'a qu\'un geste : celui de sa fiche').toEqual([{ fiche: null }]);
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
    expect(JSON.parse(nomAuCompendium()!.dataset.jeu!), 'son nom ouvre le Compendium sur elle').toMatchObject({ compendium: { categorie: 'trappings', id: objet(rangee).trappingId } });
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

    it('la fiche d’un héros : sa progression montre ses offres, un clic achète', () => {
      const heros = combattantDeTest({ id: 'porteur', label: 'Porteur', kind: 'heros', career: carriere, careerLevel: 1, xp: 10_000, progression: '5e', pos: { x: 1, y: 1 } });
      const o = auBourg({ lieuOuvert: false, party: [heros] });
      const e = ecran(o);
      e.cliquer(e.jouant((j) => 'fiche' in j && j.fiche?.porteur === heros.id && j.fiche.objet === undefined)[0]);
      e.presser('section/progression');
      const section = () => e.racine.querySelector<HTMLElement>('[data-piece="sections-du-heros"]')!;
      expect(['carac/', 'competence/', 'talent/'].map((p) => section().querySelectorAll(`[data-element="entite"][data-id^="${p}"]`).length > 0), 'ses Caractéristiques, Compétences et Talents').toEqual([true, true, true]);
      const offre = section().querySelector<HTMLElement>('[data-element="entite"][data-id^="carac/"]')!;
      const carac = offre.dataset.id!.slice('carac/'.length) as CharKey;
      e.cliquer(offre.querySelector<HTMLElement>('[data-id="acheter"]'));
      const h = o.partie.etat().party[0];
      expect(h.xp).toBeLessThan(10_000);
      expect(h.charAdvances?.[carac] ?? 0).toBeGreaterThan(0);
    });

    it('la fiche d’un héros au Compendium : une puce du profil ouvre son entrée, un renvoi se suit, « Fermer » rend la fiche', () => {
      const heros = combattantDeTest({ id: 'porteur', label: 'Porteur', kind: 'heros', career: carriere, careerLevel: 1, pos: { x: 1, y: 1 } });
      const e = ecran(auBourg({ lieuOuvert: false, party: [heros] }));
      const fiche = { fiche: { porteur: heros.id } };
      /** Le renvoi au Compendium que joue l'élément `el`. */
      const renvoi = (el: HTMLElement) => (JSON.parse(el.dataset.jeu!) as { compendium: { geste: 'suivre'; categorie: string; id: string } }).compendium;
      const suivant = (dans: string, id: string) => e.jouant((j) => 'compendium' in j && j.compendium?.geste === 'suivre' && j.compendium.id === id)
        .find((el) => el.closest(dans));
      const montree = () => (e.panneau() as { compendium: CompendiumOuvert }).compendium.session.montree?.id;
      const fermer = () => e.cliquer(e.racine.querySelector<HTMLElement>('[data-zone="compendium.gestes"] [data-id="fermer"]'));
      e.cliquer(e.jouant((j) => 'fiche' in j && j.fiche?.porteur === heros.id && j.fiche.objet === undefined)[0]);

      const puce = e.racine.querySelector<HTMLElement>('[data-place="identite-du-heros/profil"] [data-jeu]')!;
      e.cliquer(puce);
      expect(e.panneau()).toMatchObject({ compendium: { fiche: fiche.fiche } });
      expect(montree(), 'l’entrée de la puce').toBe(renvoi(puce).id);
      expect(e.racine.querySelector('[data-place="identite-du-heros/profil"]'), 'la fiche cède la place').toBeNull();
      expect(e.racine.querySelector('[data-zone="compendium.fiche"] [data-id="tete"]'), 'la fiche de l’entrée').not.toBeNull();
      fermer();
      expect(e.panneau()).toEqual(fiche);

      e.cliquer(suivant('[data-piece="identite-du-heros"]', carriere));
      expect(montree(), 'la carrière').toBe(carriere);
      e.cliquer(suivant('[data-zone="compendium.fiche"]', talent));
      expect(montree(), 'son Talent, renvoi suivi').toBe(talent);
      fermer();
      expect(e.panneau()).toEqual(fiche);
      expect(e.racine.querySelector('[data-place="identite-du-heros/profil"]'), 'la fiche rouverte').not.toBeNull();
    });
  });

  it('la création d’un héros, page après page, jusqu’à son engagement au groupe', () => {
    const o = auBourg({ lieuOuvert: false, tailleDuGroupe: 2 });
    const e = ecran(o);
    /** Les éléments posés à même le corps de la page. */
    const corps = () => [...e.racine.querySelectorAll<HTMLElement>('[data-zone="creation.corps"] > [data-element]')];
    const nom = 'Eva <de la Lune> & Étoiles';
    const libre = (b: HTMLElement) => !b.hasAttribute('disabled') && b.getAttribute('aria-pressed') !== 'true';
    const valeurs = (c: HTMLElement) => [...c.querySelectorAll<HTMLElement>('button[data-jeu]')];
    const choix = () => corps().filter((c) => c.dataset.element === 'choix' || c.dataset.element === 'liste');
    const suivante = () => e.racine.querySelector<HTMLElement>('[data-zone="creation.gestes"] [data-id="suivante"]');
    /** Le premier choix sans valeur tenue, à sa première valeur libre ; à défaut, le premier bouton libre. */
    const aTrancher = () => {
      const ouvert = choix().find((c) => !valeurs(c).some((b) => b.getAttribute('aria-pressed') === 'true'));
      return ouvert ? valeurs(ouvert).find(libre) : corps().find((c) => c.dataset.element === 'bouton' && libre(c));
    };
    e.cliquer(e.racine.querySelector<HTMLElement>('[data-zone="groupe.gestes"] [data-id="creation"]'));
    for (let page = 0; page < 12 && suivante(); page++) {
      const formulaire = corps().find((c) => c.dataset.id === 'nomDuHeros');
      if (formulaire) {
        const champ = formulaire.querySelector<HTMLInputElement>('[data-saisie="saisieTexte"] input')!;
        expect(champ.value).toBe('');
        champ.value = 'Eva';
        e.cliquer(formulaire.querySelector<HTMLElement>('[data-a="formulaire"]'));
        const reprise = corps().find((c) => c.dataset.id === 'nomDuHeros')!;
        const saisie = reprise.querySelector<HTMLInputElement>('[data-saisie="saisieTexte"] input')!;
        expect(saisie.value).toBe('Eva');
        saisie.value = nom;
        expect(reprise.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))).toBe(false);
        expect(o.partie.etat().creation?.brouillon.label).toBe(nom);
      }
      for (const id of ['tirage', 'defaut', 'bourse', 'physique']) {
        const tirage = corps().find((c) => c.dataset.element === 'bouton' && c.dataset.id === id && !c.hasAttribute('disabled'));
        if (tirage) e.cliquer(tirage);
        e.viderLesFenetres();
      }
      const augmentation = choix().find((c) => c.dataset.id!.startsWith('augmentation/'));
      if (augmentation) e.cliquer(valeurs(augmentation).find((b) => b.textContent === '5'));
      const destin = choix().find((c) => c.dataset.id === 'destin');
      if (destin) e.cliquer(valeurs(destin).reverse()[0]);
      for (let n = 0; n < 40 && suivante()!.hasAttribute('disabled'); n++) e.cliquer(aTrancher());
      e.cliquer(suivante());
    }
    e.cliquer(e.racine.querySelector<HTMLElement>('[data-zone="creation.gestes"] [data-id="engager"]:not([disabled])'));
    expect(o.partie.etat().party).toHaveLength(2);
    expect(o.partie.etat().party.map(h => h.label)).toContain(nom);
    expect(e.panneau()).toBeNull();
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
    const refus = t('pf.partyFull', { max: o.partie.etat().tailleDuGroupe });
    const { panneau } = jouerLeJeu(o, signer!.jeu, null);
    expect([panneau, o.partie.etat().creation], 'aucune création ouverte ni montrée').toEqual([null, null]);
    expect(zonesDeLEtat(o.partie.etat())['groupe.gestes'].find((b) => b.id === 'creation')?.refus, 'le refus au bouton « Nouveau héros »').toBe(refus);
    expect(o.partie.etat().party.map((h) => h.id), 'la partie n’a pas changé de groupe').toEqual(groupe);
    o.partie.fermer();
  });
});
