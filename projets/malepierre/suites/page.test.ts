// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  passer,
  avancerJusquALaMain,
  basculer,
  jouerAuClic,
  mainPosee,
  PLAQUE_DE_LA_FENETRE,
  presserLaFenetre,
} from '../../../hotes/pions/ecranDeCombat.testkit';
import {
  candidatsOfferts, effectifDeLaCompagnie, entreeDe, flowFromEffects, gesteDuRepos, interludeEnVue, marchandEnVue, membresDeLaCompagnieDuGroupe, totalDesBourses, toBrass, type Jeu as Partie,
} from '../../../src/noyau';
import { AUTO_SLOT, cleDEmplacement } from '../../../src/hote/sauvegardes';
import type { Stockage } from '../../../src/lib/stockage';
import type { Jeu, Puce } from '../../../src/hote/elements';
import { jouerLeJeu, journalRelu, type PartieDeLHote } from '../../../src/hote/jouerLeJeu';
import {
  JEU, refusDuJeu, garder, leverLaBande, leverLaBandeAdverse, leverLesCandidats, MEMBRES_POUR_LIVRER, optionsDuMembre, ouvrir, ouvrirLInterlude, refusDeLivrer, reprendre, sauver,
} from '../partie';
import { livrerBataille } from '../bataille';
import { NOM_DE_VERBE } from '../../../src/hote/verbes.generated';
import { sceneDuPaquet } from '../contenu';
import { SIGNALEMENT } from '../../../hotes/kit/signalement';
import { pageDeGestion, vueDeGestion } from '../../../hotes/pions/partieDeGestion';
import { demarrer, gestion } from '../page';
import { entreeDeLAccueil, quitterLAccueil } from '../../../hotes/pions/accueil.testkit';
import { menerLaCreation } from '../../../hotes/pions/creation.testkit';
import { poserLEcranDeJsdom } from '../../../hotes/pions/ecranDeJsdom.testkit';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import { t } from '../../../src/i18n';
import { brouillonComplet } from '../../../src/noyau/creation/engagement.testkit';
import { humanizeRefus } from '../../../src/noyau';
import { fenetreDuJeu } from '../../../src/noyau/index';
import { jouerLeCombat } from '../../../src/hote/combat';
import { DES_FIXES_DEFAULT, setDesFixes } from '../../../src/engine/fixedDie';
import { reglerUnePreference } from '../../../src/hote/preferences';

const DATE = '2026-01-01T00:00:00.000Z';

/** Un stockage en mémoire, comme celui du navigateur ; `contenu`, ce qu'il garde. */
function stockageEnMemoire(): Stockage & { contenu: () => string } {
  const cles = new Map<string, string>();
  return {
    getItem: (k) => cles.get(k) ?? null, setItem: (k, v) => void cles.set(k, v), removeItem: (k) => void cles.delete(k),
    contenu: () => JSON.stringify([...cles]),
  };
}

/** La page démarrée sous un conteneur du document, sur `stockage`, et ses gestes au clic. */
function page(stockage: Stockage, graine = 1) {
  const racine = document.createElement('main');
  document.body.replaceChildren(racine);
  demarrer(racine, stockage, graine);
  quitterLAccueil(racine);
  const $ = (sel: string) => racine.querySelector<HTMLElement>(sel);
  /** Clique `cible`, puis exige qu'aucun refus ne s'affiche. */
  const cliquer = (cible: HTMLElement | null) => {
    expect(cible, 'élément rendu').toBeTruthy();
    cible!.click();
    expect($('.refus')?.textContent ?? null, 'un refus s’affiche').toBeNull();
  };
  const geste = (k: string) => cliquer($(`[data-geste="${k}"]`));
  const onglet = (k: string) => cliquer($(`[data-a="onglet"][data-k="${k}"]`));
  /** Les éléments rendus qui jouent un jeu que vérifie `quoi`. */
  const jouant = (quoi: (jeu: Jeu) => boolean) => [...racine.querySelectorAll<HTMLElement>('.vue [data-jeu]')].filter((e) => quoi(JSON.parse(e.dataset.jeu!) as Jeu));
  /** Les fenêtres menées par leur plaque armée ou le geste de fin du lieu, jusqu'au geste attendu ou à la sortie. */
  const mener = (jusqua?: string) => {
    for (let n = 0; n < 40; n++) {
      if (jusqua && $(jusqua)) return;
      const armee = $('.vue [data-zone="fenetre.gestes"] .plaque.armee, .vue [data-zone="fenetre.corps"] .plaque.armee, .vue .ecran-plein.lieu [data-zone="fenetre.gestes"] [data-jeu], .vue .ecran-plein.lieu [data-place$="/geste"] .plaque.armee[data-jeu]');
      if (!armee) return;
      cliquer(armee);
    }
    throw new Error('une fenêtre tient toujours la main');
  };
  /** La partie telle que la page la garde après son dernier geste, reprise du stockage. */
  const gardee = (): Partie => {
    const o = reprendre(stockage)!;
    const etat = o.partie.etat();
    o.partie.fermer();
    return etat;
  };
  /** La création ouverte menée de sa page courante jusqu'à « Engager » (`menerLaCreation`), chaque fenêtre qu'un geste
   *  ouvre menée (`mener`). */
  const achever = () => menerLaCreation(racine, cliquer, gardee, () => mener());
  /** Un membre créé par la création générique, ouverte par `ouvrir`, menée jusqu'à « Engager » (`achever`). */
  const creer = (ouvrir: HTMLElement | null) => {
    cliquer(ouvrir);
    achever();
  };
  /** La bataille livrée dans l'écran de combat, en cadence auto, chaque file passée et chaque fenêtre de la main pressée jusqu'à
   *  sa fin ; rend les noms des adverses posés sur le plateau. */
  const bataille = (): string[] => {
    geste('bataille');
    const combat = $('.combat')!;
    expect(combat.hidden, 'l’écran de combat posé').toBe(false);
    const adverses = [...combat.querySelectorAll<HTMLElement>('.camp-ennemi')].map((e) => e.dataset.bulle!);
    for (let n = 0; n < 10 && !combat.hidden; n++) {
      passer(combat);
      if (!combat.hidden) cliquer(combat.querySelector<HTMLElement>(PLAQUE_DE_LA_FENETRE));
    }
    expect(combat.hidden, 'l’écran de combat fermé').toBe(true);
    return adverses;
  };
  return { racine, $, cliquer, geste, onglet, jouant, mener, gardee, achever, creer, bataille };
}

/** Rend chaque membre de la bande que `stockage` garde à ses Blessures pleines (`heal`), chacun de ses États retiré
 *  (`removeCondition`), pour qu'elle livre de nouveau bataille (`refusDeLivrer`), et garde la partie. #5742 */
function soignerLaBande(stockage: Stockage) {
  const o = reprendre(stockage)!;
  for (const h of o.partie.etat().party) {
    const etats = h.conditions.map((c) => ({ op: 'removeCondition' as const, id: { id: c.id }, all: true }));
    o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'ops', on: 'heros', heroId: h.id, ops: [{ op: 'heal', amount: h.wounds.max }, ...etats] }]) });
  }
  expect(refusDeLivrer(o.partie.etat()), 'la bande soignée livre bataille').toBeNull();
  expect(garder(o, stockage, DATE)).toBe(true);
  o.partie.fermer();
}

/** Une partie de `membres` membres levés par la façade, `avant` jouée sur elle, gardée dans un stockage neuf. */
function stockageDUneBande(graine: number, membres: number, avant: (o: PartieDeLHote) => void = () => {}) {
  const o: PartieDeLHote = ouvrir(graine);
  leverLaBande(o, membres);
  avant(o);
  const stockage = stockageEnMemoire();
  expect(garder(o, stockage, DATE)).toBe(true);
  o.partie.fermer();
  return stockage;
}

describe('la page du projet malepierre jouée au clic (#5205)', () => {
  poserLEcranDeJsdom();
  sousLaCadence('auto');

  it('la page s’ouvre sur l’écran titre : « Jouer » ouvre la fondation ; une bande gardée, « Continuer » la charge (MyEdO/game#7160)', () => {
    const stockage = stockageEnMemoire();
    let racine = document.createElement('main');
    document.body.replaceChildren(racine);
    demarrer(racine, stockage, 1);
    const titre = racine.querySelector('[data-piece="titre-libre"]')!;
    expect([titre.querySelector('.sur')!.textContent, titre.querySelector('.nom')!.textContent, titre.querySelector('.campagne')!.textContent]).toEqual(['Warhammer Fantasy', 'Malepierre', 'La bande']);
    const entrees = () => [...racine.querySelectorAll<HTMLButtonElement>('[data-piece="entrees"] button')].map((b) => [b.dataset.id, b.disabled]);
    expect(entrees(), 'sans sauvegarde, rien à continuer').toEqual([['jouer', false], ['sauvegardes', false]]);
    expect(stockage.contenu(), 'le titre n’écrit aucune sauvegarde').toBe('[]');
    entreeDeLAccueil(racine, 'jouer')!.click();
    expect(racine.querySelector('.compagnie-a-composer'), '« Jouer » ouvre la fondation').not.toBeNull();
    racine.querySelector<HTMLElement>('[data-geste="composer"]')!.click();
    racine = document.createElement('main');
    document.body.replaceChildren(racine);
    demarrer(racine, stockage, 2);
    expect(entrees(), 'la bande gardée s’offre à continuer').toEqual([['continuer', false], ['jouer', false], ['sauvegardes', false]]);
    entreeDeLAccueil(racine, 'continuer')!.click();
    expect(racine.querySelector('[data-piece="titre-libre"]'), 'le titre quitté').toBeNull();
    expect(racine.querySelectorAll('[data-zone="groupe.heros"] > *').length, 'la bande composée, rechargée').toBeGreaterThan(0);
  });

  it('une bande gardée, un réglage à l’écran titre n’y touche pas ; « Jouer » avertit que la partie neuve la remplacera, le choix des règles l’épargne, et le premier geste la remplace (MyEdO/game#7160)', () => {
    const stockage = stockageDUneBande(1, MEMBRES_POUR_LIVRER);
    const gardee = () => stockage.getItem(cleDEmplacement(JEU, AUTO_SLOT));
    const bande = gardee();
    const racine = document.createElement('main');
    document.body.replaceChildren(racine);
    demarrer(racine, stockage, 2);
    const presser = (sel: string) => racine.querySelector<HTMLElement>(sel)!.click();
    entreeDeLAccueil(racine, 'reglages')!.click();
    presser('.vue [data-id^="preference/"][aria-pressed="false"]:enabled');
    presser('.vue [data-piece="fermer"]');
    expect(gardee(), 'le réglage ne garde pas la partie que le titre couvre').toBe(bande);
    entreeDeLAccueil(racine, 'jouer')!.click();
    const avertie = () => racine.querySelector('.vue')!.textContent!.includes(t('saveload.slot.auto.remplacee'));
    expect(avertie()).toBe(true);
    presser('.vue [data-jeu*="coeur"][aria-pressed="false"]');
    expect([gardee() === bande, avertie()], 'les règles choisies, rien n’est encore remplacé').toEqual([true, true]);
    presser('[data-geste="annuler"]');
    expect([gardee() === bande, !!entreeDeLAccueil(racine, 'continuer')], 'annuler rend l’écran titre').toEqual([true, true]);
    entreeDeLAccueil(racine, 'jouer')!.click();
    expect([avertie(), !!racine.querySelector('.vue [data-geste="composer"], .vue [data-jeu*="creation"]')], 'rien ne se compose avant la réponse').toEqual([true, false]);
    presser('[data-geste="remplacer"]');
    expect([gardee() === bande, avertie()], 'accepter ne remplace encore rien').toEqual([true, false]);
    presser('[data-geste="composer"]');
    expect([gardee() === bande, avertie()], 'la bande levée prend l’emplacement').toEqual([false, false]);
  });

  it('les options ouvertes depuis la fiche d’un membre ou la création la couvrent, et la rendent en se refermant (MyEdO/game#7160)', () => {
    const p = page(stockageDUneBande(1, MEMBRES_POUR_LIVRER));
    const options = () => p.$('.vue [data-piece="registre"]');
    const depuisLeMenu = (dessous: string) => {
      expect(p.$(dessous), 'l’écran d’où le menu s’ouvre').not.toBeNull();
      p.cliquer(p.$('.vue [data-geste="menu"]'));
      p.cliquer(p.$('.pause [data-id="reglages"]'));
      expect([!!options(), !!p.$(dessous)], 'les options à la place de l’écran').toEqual([true, false]);
      p.cliquer(p.$('.vue [data-piece="fermer"]'));
      expect([!!options(), !!p.$(dessous)], 'l’écran revenu').toEqual([false, true]);
    };
    p.cliquer(p.jouant((jeu) => 'fiche' in jeu && jeu.fiche !== null)[0]);
    depuisLeMenu('.vue [data-piece="sections-du-heros"]');
    p.cliquer(p.jouant((jeu) => 'fiche' in jeu && jeu.fiche === null)[0]);
    p.cliquer(p.$('.vue .renforts button'));
    depuisLeMenu('.vue .parcours-par-etapes');
  });

  it('le rang de chaque membre, devant tant que rien n’est choisi, se prépare sans changer le meneur et se retrouve après rechargement (#4990, MyEdO/game#7160)', () => {
    const stockage = stockageDUneBande(12, MEMBRES_POUR_LIVRER);
    const p = page(stockage);
    const ids = p.gardee().party.map((h) => h.id);
    const rang = (i: number, choix: string) => `.vue [data-id="rang/${ids[i]}/${choix}"]`;
    const aLaTete = [...p.racine.querySelectorAll<HTMLElement>('.vue [data-id="meneur"]')];
    expect(aLaTete.map((e) => [e.closest<HTMLElement>('[data-id^="heros/"]')?.dataset.id, e.textContent!.trim()]), 'une seule plaque dit qui mène la bande (MyEdO/game#6891)').toEqual([[`heros/${ids[0]}`, t('exploration.mene')]]);
    const presses = (q: typeof p, i: number) => (['devant', 'derriere'] as const).filter((r) => q.$(rang(i, r))?.getAttribute('aria-pressed') === 'true');
    expect([0, 1].map((i) => presses(p, i)), 'le rang que la bataille prend se lit avant tout choix').toEqual([['devant'], ['devant']]);
    p.cliquer(p.$(rang(0, 'derriere')));
    p.cliquer(p.$(rang(1, 'devant')));
    const reprise = page(stockage);
    expect(reprise.gardee().party.map((h) => h.id)).toEqual(ids);
    expect(reprise.gardee().party.slice(0, 2).map((h) => h.rangDeCombat)).toEqual(['derriere', 'devant']);
    expect(presses(reprise, 0)).toEqual(['derriere']);
    reprise.cliquer(reprise.$(rang(0, 'devant')));
    expect([presses(reprise, 0), reprise.gardee().party[0].rangDeCombat]).toEqual([['devant'], 'devant']);
  });

  it('« Quitter la partie » rend l’écran titre et garde la bande ; « Continuer » la rouvre (MyEdO/game#7160)', () => {
    const stockage = stockageDUneBande(1, MEMBRES_POUR_LIVRER);
    const bande = () => stockage.getItem(cleDEmplacement(JEU, AUTO_SLOT));
    const p = page(stockage);
    const avant = bande();
    p.cliquer(p.$('.vue [data-geste="menu"]'));
    p.cliquer(p.$('.pause [data-id="quitter"]'));
    expect([!!p.$('[data-piece="titre-libre"]'), bande() === avant]).toEqual([true, true]);
    entreeDeLAccueil(p.racine, 'continuer')!.click();
    expect(p.racine.querySelectorAll('[data-zone="groupe.heros"] > *')).toHaveLength(MEMBRES_POUR_LIVRER);
  });

  it('Échap ferme la fiche ouverte, puis les options, et ne fait rien d’un champ en saisie (MyEdO/game#7160)', () => {
    const p = page(stockageDUneBande(1, MEMBRES_POUR_LIVRER));
    const echap = (de: Element = document.body) => de.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    const ouvrirLesOptions = () => {
      p.cliquer(p.$('.vue [data-geste="menu"]'));
      p.cliquer(p.$('.pause [data-id="reglages"]'));
    };
    const options = () => !!p.$('.vue [data-piece="registre"]');
    const fiche = () => !!p.$('.vue [data-piece="sections-du-heros"]');
    p.cliquer(p.jouant((jeu) => 'fiche' in jeu && jeu.fiche !== null)[0]);
    ouvrirLesOptions();
    const champ = p.$('.vue')!.appendChild(document.createElement('input'));
    echap(champ);
    expect(options(), 'une saisie garde son écran').toBe(true);
    echap();
    expect([options(), fiche()], 'les options d’abord').toEqual([false, true]);
    echap();
    expect([options(), fiche()], 'puis la fiche').toEqual([false, false]);
  });

  it('la bande se crée par la création générique, chef puis membres à gages liés à lui ; rouverte, un membre ouvre sa fiche', () => {
    const stockage = stockageEnMemoire();
    const fondation = page(stockage);
    for (let membre = 0; membre < 5; membre++) fondation.creer(fondation.$('.vue [data-element="bouton"][data-id="creation"]'));
    const [chef, ...membres] = fondation.gardee().party;
    expect(membres).toHaveLength(4);
    expect([chef!.gages, chef!.patron], 'le chef, ni à gages ni lié').toEqual([undefined, undefined]);
    for (const h of membres) expect([!!h.gages, h.patron], `${h.label}, à gages et lié au chef`).toEqual([true, chef!.id]);


    const p = page(stockage);
    expect(!!p.$('.vue [data-a="onglet"]'), 'la bande rouverte, hors de la fondation').toBe(true);
    p.cliquer(p.$(`.vue [data-id="fiche/${chef!.id}"]`));
    expect(p.$('.vue [data-piece="identite-du-heros"]')?.textContent).toContain(chef!.label);
    p.cliquer(p.$('.vue [data-piece="fermer"]'));
    p.onglet('bande');
    expect([...p.racine.querySelectorAll<HTMLElement>('.membre')].map((m) => m.dataset.id)).toEqual([chef!.id, ...membres.map((h) => h.id)]);
    p.cliquer(p.$(`.membre[data-id="${membres[0]!.id}"]`));
    expect(p.$('.vue [data-piece="identite-du-heros"]')?.textContent).toContain(membres[0]!.label);
    p.cliquer(p.$('.vue [data-piece="sections-du-heros"] [data-a="onglet"][data-k="section/possessions"]'));
    expect(p.$('.vue [data-piece="sections-du-heros"] .armure')?.textContent, 'son onglet ouvre les Possessions, l’armure portée en tête').toContain('Armure portée');
  }, 60_000);

  it('au parcours de la création, une Caractéristique pressée ouvre son détail et le nom écrit au champ nomme le héros engagé (#6916)', () => {
    const p = page(stockageEnMemoire());
    const faits = { carac: false, nom: false };
    p.cliquer(p.$('.vue [data-element="bouton"][data-id="creation"]'));
    menerLaCreation(p.racine, p.cliquer, p.gardee, () => {
      p.mener();
      const etape = p.$('[data-piece="etapes"] .en-cours')?.dataset.id;
      const derniere = [...p.racine.querySelectorAll<HTMLElement>('[data-piece="detail"] .carac[data-a="presse"]')].pop();
      if (etape === 'chars' && !faits.carac && derniere) {
        faits.carac = true;
        expect(derniere.getAttribute('aria-pressed'), 'témoin : la dernière case n’est pas ouverte').toBe('false');
        p.cliquer(derniere);
        const pressee = p.$('[data-piece="detail"] .carac[aria-pressed="true"]')!;
        expect([pressee.dataset.id, pressee.classList.contains('marquee')], 'la case pressée, cernée').toEqual([derniere.dataset.id, true]);
      }
      const nom = p.$('[data-piece="choix"] .ligne-ecrite input') as HTMLInputElement | null;
      if (etape === 'details' && !faits.nom && nom) {
        faits.nom = true;
        nom.value = 'Gunther le Juste';
        nom.dispatchEvent(new Event('change', { bubbles: true }));
        expect(p.gardee().creation!.brouillon.label, 'le nom écrit, gardé au brouillon').toBe('Gunther le Juste');
      }
    });
    expect(faits, 'les deux gestes joués').toEqual({ carac: true, nom: true });
    expect(p.gardee().party.map((h) => h.label)).toEqual(['Gunther le Juste']);
  }, 60_000);

  it('recruter depuis la bande rend la création visible sans devoir changer d’onglet', () => {
    const p = page(stockageDUneBande(12, MEMBRES_POUR_LIVRER));
    p.onglet('bande');
    p.cliquer(p.$('.renforts [data-id="recruter"]'));
    expect(p.$('.vue [data-piece="etapes"] .etape.en-cours'), 'la création au gabarit `parcours`, sa frise à la page en cours').not.toBeNull();
  });

  it('la bataille contre une bande adverse levée se joue dans l’écran de combat et se solde ; le mort du groupe renvoyé, son bien à la compagnie ; puis une nuit', () => {
    let mort = '';
    // La graine 3 : le chef, qui prend le butin, survit à la bataille.
    const stockage = stockageDUneBande(3, MEMBRES_POUR_LIVRER + 1, (o) => {
      expect(o.partie.entrer({ scene: sceneDuPaquet('bourg') }).issue).toBe('appliquee');
      const h = o.partie.etat().party[1]!;
      mort = h.id;
      o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'ops', on: 'heros', heroId: h.id, ops: [{ op: 'kill' }] }]) });
      if (o.partie.etat().pendingFateSave) o.partie.envoyer({ type: 'fenetreChoisir', args: ['destin', 'issue', 'accepter'] });
      expect(o.partie.etat().party.find((x) => x.id === mort)?.dead, 'le membre mort, son Destin refusé').toBe(true);
    });
    const p = page(stockage);
    const avant = p.gardee();
    expect(toBrass(totalDesBourses(avant.party.filter((h) => h.id === mort))), 'le mort a une bourse à léguer').toBeGreaterThan(0);
    p.bataille();
    const apres = p.gardee();
    expect(membresDeLaCompagnieDuGroupe(apres).map((h) => h.id), 'le mort renvoyé de la compagnie').not.toContain(mort);
    expect(apres.party.filter((h) => h.dead), 'un mort reste au groupe').toEqual([]);
    const bourseDe = (etat: Partie, id: string) => toBrass(totalDesBourses(etat.party.filter((h) => h.id === id)));
    const vivants = membresDeLaCompagnieDuGroupe(apres);
    const morts = avant.party.filter((h) => !vivants.some((v) => v.id === h.id)).map((h) => h.id);
    expect(morts, 'le mort parmi les renvoyés, avec ceux que la bataille a tués').toContain(mort);
    const [preneur, ...autres] = apres.party;
    const parts = autres.map((h) => bourseDe(apres, h.id) - bourseDe(avant, h.id));
    const legs = morts.reduce((n, id) => n + bourseDe(avant, id), 0);
    expect(parts, `les bourses des morts partagées par tête aux vivants de la compagnie, le reste à ${preneur!.label} qui prend aussi le butin`)
      .toEqual(autres.map(() => Math.floor(legs / vivants.length)));
    const xp = (etat: Partie, id: string) => etat.party.find((h) => h.id === id)?.xp ?? 0;
    expect(apres.party.map((h) => xp(apres, h.id) > xp(avant, h.id)), 'le solde de la bataille aux survivants').toEqual(apres.party.map(() => true));

    p.geste('dormir');
    expect(p.$('.vue .ecran-plein.lieu #dortoir'), 'la nuit s’ouvre').toBeTruthy();
    const refus = gesteDuRepos(p.gardee()).refus;
    expect(refus, 'le repos ouvert se refuse').not.toBeNull();
    expect(p.$('[data-geste="dormir"]'), 'la fenêtre remplace les commandes du camp').toBeNull();
    p.mener();
    const nuit = p.gardee();
    expect(nuit.lastNightDay, 'la nuit dormie').toBe(Math.floor(nuit.gameTime / (24 * 60)));
  }, 60_000);

  it('au bourg la bande vend, livre deux batailles ; chaque bande adverse quitte le monde, l’interlude mené jusqu’à sa clôture n’en nomme aucun', () => {
    // La graine 16 : les deux batailles ne laissent aucun mort au groupe.
    const stockage = stockageDUneBande(16, 5);
    let p = page(stockage);
    p.geste('bourg');
    p.cliquer(p.jouant((j) => 'suite' in j && j.suite.some((a) => a.type === 'jouerAction' && a.args[1] === 'commercer'))[0] ?? null);
    const bourse = () => toBrass(totalDesBourses(p.gardee().party));
    const avant = bourse();
    p.cliquer(p.$('[data-commerce-choisi^="vente/"]'));
    p.cliquer(p.jouant((j) => 'type' in j && j.type === 'fenetreChoisir' && j.args[1] === 'ajouterALaVente')[0] ?? null);
    p.cliquer(p.$('.vue [data-element="bouton"][data-id="vendre"]'));
    expect(bourse(), 'la vente paie la bande').toBeGreaterThan(avant);
    p.cliquer(p.jouant((j) => 'type' in j && j.type === 'fenetreFermer' && j.args[0] === 'marchand')[0] ?? null);

    const groupe = new Set(p.gardee().party.map((h) => h.label));
    const adverses = p.bataille();
    soignerLaBande(stockage);
    p = page(stockage);
    adverses.push(...p.bataille());
    expect(adverses.length, 'des adverses affrontés').toBeGreaterThan(0);
    expect(adverses.filter((n) => groupe.has(n)), 'aucun adverse ne porte le nom d’un membre du groupe (#5717)').toEqual([]);
    const etat = p.gardee();
    const lignes = () => [...p.racine.querySelectorAll('[data-zone="journal.lignes"] [data-element="ligne"]')].map((l) => l.textContent ?? '');
    expect(lignes().filter((l) => /^Combat (gagné|perdu|rompu) contre /.test(l)).length, 'le bilan des deux batailles au journal de la page, le premier relu de la sauvegarde (MyEdO/game#7558)').toBe(2);
    const deja = lignes().length;
    p.geste('interlude');
    expect(p.gardee().interlude, 'l’interlude ouvert').not.toBeNull();
    p.mener();
    expect(p.gardee().interlude, 'l’interlude clos').toBeNull();
    expect(p.$('.vue [data-a="onglet"]'), 'la partie rend ses onglets').not.toBeNull();
    const interlude = lignes().slice(deja);
    expect(interlude.length, 'l’interlude écrit au journal').toBeGreaterThan(0);
    expect(interlude.filter((l) => adverses.some((n) => l.includes(n))), 'aucun adverse au journal de l’interlude').toEqual([]);
    expect(etat.compagnies.flatMap((c) => c.reserve).map((m) => m.heros.label), 'aucun adverse gardé').toEqual([]);
    // #2349 : 52 à 54 s en file à main le 2026-12-07, 61 s avec l'Activité Récolter de #5491 (44 et 46 s au poste).
  }, 60_000);

  it('l’interlude tient seul le lieu, reprend l’Activité du chef et rend la main à la partie à la clôture (#5742)', () => {
    const stockage = stockageDUneBande(3, 6);
    const p = page(stockage);
    const chef = p.gardee().party[0]!.id;
    const valider = '.vue .ecran-plein.lieu [data-zone="fenetre.gestes"] [data-id="fenetreValider@interlude"]';
    const revenus = (q: ReturnType<typeof page>) => q.jouant((j) => 'type' in j && j.type === 'fenetreChoisir'
      && j.args[0] === 'interlude' && j.args[1] === 'activite' && j.args[2] === 'revenus-5e' && j.args[3] === chef)[0];
    const fin = (q: ReturnType<typeof page>, libelle: string) => {
      expect(q.$('.vue [data-a="onglet"]')).toBeNull();
      expect(q.$(':scope > .tete, .vue .cadence, .etapes')).toBeNull();
      const geste = q.$(valider);
      expect(geste?.textContent).toContain(libelle);
      expect(q.jouant((j) => 'type' in j && j.type === 'fenetreValider' && j.args[0] === 'interlude')).toContain(geste);
      return geste;
    };
    p.geste('bourg');
    p.geste('interlude');
    expect(p.$('.vue [data-a="onglet"]'), 'aucun onglet pendant les jets').toBeNull();
    p.mener(valider);
    expect(p.gardee().interlude?.phase).toBe('achats');
    expect(revenus(p)).toBeUndefined();
    p.cliquer(p.$('.vue .ecran-plein.lieu [data-id^="repit/achats/"]'));
    expect(p.gardee().merchant).not.toBeNull();
    expect(p.$('.vue [data-a="onglet"], .vue [data-id^="repit/achats/"], .vue [data-id="creation"]'), 'l’échoppe seule tient la main').toBeNull();
    p.cliquer(p.jouant((j) => 'type' in j && j.type === 'fenetreFermer' && j.args[0] === 'marchand')[0] ?? null);
    p.cliquer(fin(p, 'Passer aux Activités'));
    expect(p.gardee().interlude?.phase).toBe('activities');
    expect(p.$('.vue [data-primitive="planDeVille"]')).not.toBeNull();
    expect(toBrass(totalDesBourses(p.gardee().party)), 'des pièces hors de la banque').toBeGreaterThan(0);
    expect([interludeEnVue(p.gardee())?.gaspille, p.$('.vue .perte')], 'sans la règle `argent-a-gaspiller`, la clôture ne perd aucune bourse et le lieu ne l’annonce pas (MyEdO/game#7129)').toEqual([null, null]);
    const second = p.gardee().party[1]!.id;
    p.cliquer(p.$(`.vue .case-du-heros[data-membre-du-lieu="repit/${second}"]`));
    expect(revenus(p)).toBeUndefined();
    p.cliquer(p.$('.vue [data-service="banque"]'));
    expect(p.$(`.vue [data-id="depot/${second}"]`)).not.toBeNull();
    p.cliquer(p.$(`.vue .case-du-heros[data-id="heros/${second}"]`));
    expect(p.$('.vue .ecran-plein.lieu')).toBeNull();
    p.cliquer(p.$('.vue [data-piece="fermer"]'));
    expect(p.$(`.vue [data-id="depot/${second}"]`)).not.toBeNull();
    p.cliquer(p.$(`.vue .habitant[data-membre-du-lieu="repit/${chef}"]`));
    p.cliquer(p.$('.vue [data-service="port"]'));
    const nomDesRevenus = revenus(p)!.querySelector('.nom-propre')!.textContent!;
    p.cliquer(revenus(p) ?? null);
    const reprise = page(stockage);
    expect(reprise.gardee().interlude?.perHero[chef]?.composition?.activite).toBe('revenus-5e');
    expect(reprise.$('.vue .activite.prise .nom-propre')?.textContent, 'l’Activité prise, au lieu où elle se mène').toBe(nomDesRevenus);
    reprise.cliquer(fin(reprise, 'Clore l’interlude'));
    expect([reprise.gardee().interlude?.phase, fin(reprise, 'Clore l’interlude')?.dataset.bulle], 'des Activités restent : la clôture dit d’abord ce qu’elle perd').toEqual(['activities', expect.stringContaining('perdues')]);
    reprise.cliquer(fin(reprise, 'Clore l’interlude'));
    expect(reprise.gardee().interlude).toBeNull();
    expect(reprise.$('.vue .ecran-plein.lieu')).toBeNull();
    expect(reprise.$('.etapes [data-geste="interlude"]')).not.toBeNull();
    reprise.onglet('bande');
    expect(reprise.$(`.membre[data-id="${chef}"]`)).not.toBeNull();
  }, 60_000);

  it('la page rouvre la bande que le stockage garde ; chaque geste joué la garde, la page rouverte égale à celle qu’on a quittée', () => {
    let ids: string[] = [];
    const stockage = stockageDUneBande(12, 5, (o) => void (ids = o.partie.etat().party.map((h) => h.id)));
    const ecrite = stockage.contenu();
    const p = page(stockage);
    const bande = (q: ReturnType<typeof page>) => {
      q.onglet('bande');
      const ecran = q.$('.vue')!.innerHTML;
      q.onglet('partie');
      return ecran;
    };
    expect([p.$('.compagnie-a-composer'), !!p.$('.etapes [data-geste="bourg"]')], 'la bande reprise, hors de la fondation').toEqual([null, true]);
    p.onglet('bande');
    expect([...p.racine.querySelectorAll<HTMLElement>('.membre')].map((m) => m.dataset.id), 'la bande que le stockage garde').toEqual(ids);
    p.onglet('partie');
    const reprise = bande(p);

    const interlude = p.$('.etapes [data-geste="interlude"]') as HTMLButtonElement;
    expect([interlude.disabled, interlude.dataset.bulle], 'hors de toute halte, l’interlude se refuse et le dit').toEqual([true, t('malepierre.refus.interlude')]);
    p.geste('bourg');
    p.geste('interlude');
    p.mener();
    const quittee = bande(p);
    expect(quittee, 'l’interlude change la bande').not.toBe(reprise);
    expect(stockage.contenu(), 'les gestes joués gardés au stockage').not.toBe(ecrite);
    expect(bande(page(stockage)), 'la page rouverte égale').toBe(quittee);
  }, 60_000);
});

describe('une création hors du groupe à la page du projet (#7426)', () => {
  poserLEcranDeJsdom();
  sousLaCadence('auto');

  it('gardée puis reprise, « Recruter » rouvre son parcours, sans la bande du groupe ; la croix l’abandonne et la bande de cinq est intacte', () => {
    const stockage = stockageDUneBande(1, 5, (o) => void jouerLeJeu(o, { type: 'ouvrirLaCreation', args: [{ horsGroupe: true }, brouillonComplet('Garde')] }, null));
    const p = page(stockage);
    const avant = p.gardee();
    expect([avant.party.length, avant.creation?.entree], 'témoin').toEqual([5, { horsGroupe: true }]);
    p.cliquer(p.$('.vue [data-id="recruter"]'));
    expect([!!p.$('.parcours-par-etapes'), p.$('#groupe-en-bande')]).toEqual([true, null]);
    expect(p.$('.vue [data-a="onglet"]'), 'aucune page de l’hôte au coin du parcours').toBeNull();
    p.cliquer(p.$('#etapes [data-id="creation"]'));
    expect([p.$('.parcours-par-etapes'), p.gardee().creation, p.gardee().party]).toEqual([null, null, avant.party]);
  }, 60_000);
});

describe('la fondation de la bande malepierre au gabarit de la gestion (MyEdO/game#5742)', () => {
  poserLEcranDeJsdom();
  sousLaCadence('auto');

  /** L'action de coin de la page et sa plaque « Livrer la bataille ». */
  const livrer = (p: ReturnType<typeof page>) => p.$('.affiche-de-campagne [data-geste="bataille"]') as HTMLButtonElement | null;

  /** La recrue `id` visée dans la salle, dont la page fait le tour. */
  const viser = (p: ReturnType<typeof page>, id: string) => {
    for (let n = 0; n < 9 && !p.$(`[data-recrue="${id}"]`); n++) p.cliquer(p.$('.tourne [data-tour-de-salle]:last-child'));
    p.cliquer(p.$(`[data-recrue="${id}"]`));
  };
  /** Le bouton « Engager » du candidat `id`, visé. */
  const engager = (p: ReturnType<typeof page>, id: string) => {
    viser(p, `candidat/${id}`);
    return p.$(`.vue [data-element="bouton"][data-id="engager/${id}"]`);
  };
  const enSalle = (p: ReturnType<typeof page>) => p.$('.recruter .glose')!.textContent;

  it('une partie neuve ouvre la fondation : la bande et sa bourse au cartouche, neuf candidats dans la salle et « Nouveau héros », ni pré-tiré ni import, au départ ce qu’il faut et « Livrer la bataille » refusé', () => {
    const stockage = stockageEnMemoire();
    const p = page(stockage);
    expect(p.$('.vue [data-a="onglet"]'), 'aucun onglet de la partie').toBeNull();
    expect(p.$(':scope > .tete, .vue .cadence, .etapes'), 'ni tête ni cadence').toBeNull();
    expect(stockage.contenu(), 'aucun geste joué, rien de gardé').toBe('[]');
    const cartouche = p.$('.vue [data-primitive="cartouche"]')!.textContent;
    expect(cartouche).toContain(t('malepierre.onglet.bande'));
    expect(p.$('.affiche-de-campagne')!.textContent, 'ce qu’il faut pour partir').toContain(t('malepierre.fonder.desc', { n: MEMBRES_POUR_LIVRER - 1 }));
    expect(cartouche).toContain(t('ecran.bourse'));
    expect(enSalle(p), 'les candidats').toBe('5 voyageurs dans la salle, sur 9');
    expect(p.$('.vue [data-element="bouton"][data-id="creation"]')?.textContent).toContain(t('ecran.creation.creer'));
    expect([p.racine.querySelectorAll('.vue [data-id^="pretire/"]').length, p.$('.vue [data-id="importer"]')], 'ni pré-tiré ni import').toEqual([0, null]);
    const geste = livrer(p)!;
    expect([geste.textContent, geste.disabled, geste.dataset.bulle]).toEqual([t('malepierre.geste.bataille'), true, t('malepierre.refus.bataille', { n: MEMBRES_POUR_LIVRER })]);
  });

  it('Bande prête compose une bande modifiable et le menu recharge sa sauvegarde après un renvoi (#5742)', () => {
    const stockage = stockageEnMemoire();
    const p = page(stockage);
    expect(p.$('.vue [data-geste="composer"]')?.textContent).toContain(t('malepierre.fonder.prete'));
    p.geste('composer');
    const [chef, ...suite] = p.gardee().party;
    expect(suite).toHaveLength(MEMBRES_POUR_LIVRER - 1);
    expect(suite.every((c) => c.patron === chef!.id && !!c.gages)).toBe(true);
    expect(p.$('.vue [data-geste="composer"]')).toBeNull();
    expect(livrer(p)?.disabled).toBe(false);
    expect(p.$('.pause [data-piece="entrees"]'), 'le menu de la partie reste fermé').toBeNull();
    p.cliquer(p.$('.vue .coin-de-partie [data-geste="menu"]'));
    expect([...p.racine.querySelectorAll('.pause [data-piece="entrees"] button')].map((b) => b.textContent), 'le menu de la partie voile la page : reprendre, puis ce que la page sert').toEqual([t('ecran.partie.reprendre'), t('ecran.partie.sauvegardes'), t('ecran.partie.reglages'), SIGNALEMENT.cadres[0].ruban, t('ecran.partie.quitter')]);
    p.cliquer(p.$('.pause [data-id="sauvegardes"]'));
    expect(p.$('.pause [data-piece="entrees"]'), 'un geste joué referme le menu').toBeNull();
    p.cliquer(p.$('.vue [data-id="sauvegarder/2"]'));
    expect(p.$('.vue [role="status"]')?.textContent).toBe(t('store.saveOk', { slot: 2 }));
    p.cliquer(p.$('.vue [data-id="fermer"]'));
    p.cliquer(p.$(`.vue [data-id="renvoyer/${suite[0]!.id}"]`));
    expect(p.gardee().party).toHaveLength(MEMBRES_POUR_LIVRER - 1);
    const q = page(stockage);
    expect(livrer(q)?.disabled).toBe(true);
    q.cliquer(q.$('.vue .coin-de-partie [data-geste="menu"]'));
    q.cliquer(q.$('.pause [data-geste="reprendre"]'));
    expect(q.$('.pause [data-piece="entrees"]'), '« Reprendre » referme le menu').toBeNull();
    q.cliquer(q.$('.vue .coin-de-partie [data-geste="menu"]'));
    q.cliquer(q.$('.pause [data-id="sauvegardes"]'));
    q.cliquer(q.$('.vue [data-id="charger/2"]'));
    expect(q.gardee().party.map((h) => h.id)).toEqual([chef!.id, ...suite.map((h) => h.id)]);
    expect(q.$('.preparation [data-geste="bataille"]')?.hasAttribute('disabled')).toBe(false);
    expect(q.racine.querySelector('[data-zone="journal.lignes"]')?.textContent, 'la chronique relue de la sauvegarde').toContain(chef!.label);
  }, 60_000);

  it('le chef créé puis quatre candidats engagés : leurs gages versés par la bande à chacun, lié au chef ; « Livrer la bataille » se livre et la page quitte la fondation', () => {
    // La graine 3 : aucun des quatre engagés ne se tire escroc (AA 09 l.450-471).
    const p = page(stockageEnMemoire(), 3);
    p.creer(p.$('.vue [data-element="bouton"][data-id="creation"]'));
    const avant = p.gardee();
    const [chef] = avant.party;
    const offerts = candidatsOfferts(avant).slice(0, 4);
    for (const c of offerts) p.cliquer(engager(p, c.id));
    const apres = p.gardee();
    const bande = effectifDeLaCompagnie(apres, apres.compagnieDuGroupe);
    expect(bande.map((h) => h.id), 'la bande : le chef et ses engagés').toEqual([chef!.id, ...offerts.map((c) => c.id)]);
    expect(apres.party.map((h) => h.id), 'tous au groupe').toEqual([chef!.id, ...offerts.map((c) => c.id)]);
    expect(bande.slice(1).map((h) => [!!h.gages, h.patron]), 'à gages et liés au chef').toEqual(offerts.map(() => [true, chef!.id]));
    const engages = avant.compagnies.flatMap((c) => c.reserve).map((m) => m.heros).filter((h) => offerts.some((c) => c.id === h.id));
    expect(toBrass(totalDesBourses(bande)), 'la première semaine versée à chaque engagé : l’or reste à la bande').toBe(toBrass(totalDesBourses([...avant.party, ...engages])));
    expect(toBrass(totalDesBourses([chef!])) - toBrass(totalDesBourses([bande[0]!])), 'le chef, seul au groupe au premier engagement, paie au moins sa semaine')
      .toBeGreaterThanOrEqual(toBrass(offerts[0]!.gages));
    expect(livrer(p)?.disabled, '« Livrer la bataille » jouable').toBe(false);
    p.bataille();
    expect([p.$('.compagnie-a-composer'), !!p.$('.vue [data-a="onglet"]')], 'la page quitte la fondation').toEqual([null, true]);
  }, 60_000);

  it('le chef créé, sa carte au gabarit montre le buste du pion de son combattant (MyEdO/game#5236)', () => {
    const p = page(stockageEnMemoire());
    p.creer(p.$('.vue [data-element="bouton"][data-id="creation"]'));
    const [chef] = p.gardee().party;
    const buste = p.$(`#bandeau [data-id="heros/${chef!.id}"] [data-primitive="portrait"] svg`);
    expect(buste?.childElementCount, 'le buste du pion du chef').toBeGreaterThan(0);
  }, 60_000);

  it('une partie neuve, chaque candidat de la salle montre le buste du pion de son combattant (MyEdO/game#5236)', () => {
    const p = page(stockageEnMemoire());
    const cartes = [...p.racine.querySelectorAll('.salle-des-recrues .recrue')];
    expect(cartes.map((c) => c.querySelector('[data-primitive="portrait"] svg')?.childElementCount ?? 0).filter((n) => n > 0).length, 'un buste par candidat')
      .toBe(cartes.length);
    expect(cartes.length, 'les candidats').toBeGreaterThan(0);
  }, 60_000);

  it('refusDeLivrer refuse une bande de moins de MEMBRES_POUR_LIVRER membres vivants', () => {
    const o = ouvrir(3);
    leverLaBande(o, MEMBRES_POUR_LIVRER - 1);
    expect(refusDeLivrer(o.partie.etat())).toBe(t('malepierre.refus.bataille', { n: MEMBRES_POUR_LIVRER }));
    leverLaBande(o, 1);
    expect(refusDeLivrer(o.partie.etat())).toBeNull();
    o.partie.fermer();
  });

  it('refusDeLivrer ne compte pas un membre vivant à 0 Blessure : la bande vaincue ne livre plus bataille (#5742)', () => {
    const o = ouvrir(3);
    leverLaBande(o, MEMBRES_POUR_LIVRER);
    expect(refusDeLivrer(o.partie.etat()), 'cinq membres valides').toBeNull();
    expect(o.partie.entrer({ scene: sceneDuPaquet('bourg') }).issue).toBe('appliquee');
    const h = o.partie.etat().party[1]!;
    o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'ops', on: 'heros', heroId: h.id, ops: [{ op: 'wounds', amount: 999, ignoreTB: true, ignoreAP: true, jusquAZero: true }] }]) });
    const touche = o.partie.etat().party.find((x) => x.id === h.id)!;
    expect([!!touche.dead, touche.wounds.current], 'témoin : le membre vivant, à 0 Blessure').toEqual([false, 0]);
    expect(refusDeLivrer(o.partie.etat())).toBe(t('malepierre.refus.bataille', { n: MEMBRES_POUR_LIVRER }));
    o.partie.fermer();
  });

  it('un objet posé au bourg y est encore quand la bande revient des ruines (#7589)', () => {
    const o = ouvrir(3);
    leverLaBande(o, MEMBRES_POUR_LIVRER);
    expect(o.partie.entrer({ scene: sceneDuPaquet('bourg') }).issue).toBe('appliquee');
    const porteur = o.partie.etat().party.find((h) => h.items?.length)!;
    const { uid } = porteur.items![0];
    const auSol = () => Object.values(o.partie.etat().objetsAuSol).flat().map((i) => i.uid);
    jouerLeJeu(o, { type: 'poserLObjet', args: [uid] }, null);
    expect(auSol()).toEqual([uid]);
    for (const id of ['ruines', 'bourg'] as const) expect(o.partie.entrer({ scene: sceneDuPaquet(id) }).issue).toBe('appliquee');
    expect([auSol(), Object.keys(o.partie.etat().objetsAuSol).every((id) => o.partie.etat().scene?.entities.some((e) => e.id === id))]).toEqual([[uid], true]);
    o.partie.fermer();
  });

  it('au bourg, la tavernière vend une ration à la bande (#5742)', () => {
    const o = ouvrir(3);
    leverLaBande(o, MEMBRES_POUR_LIVRER);
    expect(o.partie.entrer({ scene: sceneDuPaquet('bourg') }).issue).toBe('appliquee');
    jouerLeJeu(o, { type: 'jouerAction', args: ['taverniere', 'commercer'] }, null);
    const etal = marchandEnVue(o.partie.etat())!;
    expect(etal.marchand, 'l’échoppe de la tavernière').toBe('taverniere');
    const rations = () => o.partie.etat().party.flatMap((h) => h.items ?? []).filter((i) => i.trappingId === 'ration').length;
    const avant = rations();
    jouerLeJeu(o, { type: 'fenetreChoisir', args: ['marchand', 'ajouterAuPanier', 'ration'] }, null);
    jouerLeJeu(o, { type: 'fenetreChoisir', args: ['marchand', 'payer', true] }, null);
    jouerLeJeu(o, { type: 'fenetreFermer', args: ['marchand'] }, null);
    expect(rations(), 'la ration achetée, portée par un membre').toBe(avant + 1);
    o.partie.fermer();
  });

  it('une création ouverte à gages, la bataille, où le chef peut tomber, est refusée et dite ; abandonnée, elle se livre (#6048)', () => {
    const o = ouvrir(3);
    leverLaBande(o, MEMBRES_POUR_LIVRER);
    const compagnie = o.partie.etat().compagnieDuGroupe;
    const options = optionsDuMembre(o, compagnie);
    expect(options, 'témoin : la bande a son chef, le membre suivant est à gages').toEqual({ aGages: true });
    const { panneau } = jouerLeJeu(o, { type: NOM_DE_VERBE.ouvrirLaCreation, args: [{ compagnie, options }] }, null);
    expect(refusDeLivrer(o.partie.etat())).toBe(t('malepierre.refus.creationEnCours'));
    jouerLeJeu(o, { creation: null }, panneau);
    expect([o.partie.etat().creation, refusDeLivrer(o.partie.etat())]).toEqual([null, null]);
    o.partie.fermer();
  });

  /** Les boutons `boutons` rendus : fermés, et leur raison ; un bouton fermé ne porte aucun geste. */
  const fermes = (boutons: (HTMLElement | null)[]) => boutons.map((b) => {
    const { disabled, dataset } = b as HTMLButtonElement;
    if (disabled) expect(dataset.jeu).toBeUndefined();
    return [disabled, dataset.bulle];
  });

  it('le chef seul et une création ouverte, la page rouverte, « Renvoyer » le chef est fermé, la raison dite ; abandonnée puis engagée, « Renvoyer » et « Engager » se rouvrent (#6048)', () => {
    const stockage = stockageEnMemoire();
    let p = page(stockage);
    const creation = () => p.$('.vue [data-element="bouton"][data-id="creation"]');
    p.creer(creation());
    const [chef] = p.gardee().party;
    const candidat = candidatsOfferts(p.gardee())[0]!;
    const renvoyer = () => p.$(`.vue [data-element="bouton"][data-id="renvoyer/${chef!.id}"]`);
    const offre = () => engager(p, candidat.id);
    const raison = t('malepierre.refus.creationEnCours');
    const ouverts = fermes([renvoyer(), offre()]);
    expect(ouverts.map(([ferme]) => ferme), 'témoin : sans création, les deux ouverts').toEqual([false, false]);

    p.cliquer(creation());
    expect(renvoyer(), 'la création montrée tient l’écran au gabarit `parcours`').toBeNull();
    p = page(stockage);
    expect(fermes([renvoyer()]), 'la création en cours, « Renvoyer » fermé, la raison dite').toEqual([[true, raison]]);
    expect(p.gardee().party.map((h) => h.id), 'le chef gardé').toEqual([chef!.id]);

    p.cliquer(creation());
    p.cliquer(creation());
    expect([p.gardee().creation, fermes([renvoyer(), offre()])], 'abandonnée, les deux rouverts').toEqual([null, ouverts]);
    p.creer(creation());
    expect([p.gardee().creation, fermes([renvoyer(), offre()]).map(([ferme]) => ferme)], 'engagée, les deux rouverts').toEqual([null, [false, false]]);
  }, 60_000);

  it('la création du chef en cours, rouverte à la fondation, « Engager » un candidat et « Livrer la bataille » sont fermés, la raison dite ; abandonnée, chacun revient au refus de sa règle (#6048)', () => {
    const stockage = stockageDUneBande(3, 0, (o) => {
      leverLesCandidats(o, 2);
      const compagnie = o.partie.etat().compagnieDuGroupe;
      jouerLeJeu(o, { type: NOM_DE_VERBE.ouvrirLaCreation, args: [{ compagnie, options: optionsDuMembre(o, compagnie) }] }, null);
    });
    const p = page(stockage);
    const creation = () => p.$('.vue [data-element="bouton"][data-id="creation"]');
    const candidat = candidatsOfferts(p.gardee())[0]!;
    const offre = () => engager(p, candidat.id);
    const raison = t('malepierre.refus.creationEnCours');
    expect(fermes([offre(), livrer(p)]), 'la création en cours, les deux fermés, la raison dite').toEqual([[true, raison], [true, raison]]);
    expect(effectifDeLaCompagnie(p.gardee(), p.gardee().compagnieDuGroupe), 'la bande vide').toEqual([]);

    p.cliquer(creation());
    p.cliquer(creation());
    const { refus } = candidatsOfferts(p.gardee())[0]!;
    expect([p.gardee().creation, fermes([offre(), livrer(p)])], 'abandonnée, chacun au seul refus de sa règle : la bourse du candidat, l’effectif de la bande')
      .toEqual([null, [[refus !== null, refus ? humanizeRefus(refus) : ''], [true, t('malepierre.refus.bataille', { n: MEMBRES_POUR_LIVRER })]]]);
  }, 60_000);

  it('le choix des règles au bout du cartouche : la 5e du jeu tenue, sa création en procédure 5e ; la 4e rouvre la partie neuve à sa graine sous la 4e, sa création en procédure 4e, puis la 5e sous la 5e ; un membre à la bande, chaque valeur fermée, la raison dite (#7000)', () => {
    const regles = (p: ReturnType<typeof page>) => [...p.racine.querySelectorAll<HTMLButtonElement>('.vue .cadre.de-titre [data-primitive="choixDesRegles"] .plaque')];
    const tenues = (p: ReturnType<typeof page>) => regles(p).map((b) => [b.textContent, b.classList.contains('armee')]);
    const valeur = (p: ReturnType<typeof page>, coeur: string) => regles(p).find((b) => b.textContent === coeur) ?? null;
    const coeur = (stockage: Stockage) => {
      const o = reprendre(stockage)!;
      const { coeur: tenu } = sauver(o, DATE);
      o.partie.fermer();
      return tenu;
    };
    const procedure = (p: ReturnType<typeof page>) => {
      p.cliquer(p.$('.vue [data-element="bouton"][data-id="creation"]'));
      return p.gardee().creation?.brouillon.procedure;
    };

    const neuve = page(stockageEnMemoire());
    expect(tenues(neuve), 'la partie neuve sous le cœur du jeu').toEqual([['4e', false], ['5e', true]]);
    expect(procedure(neuve)).toBe('5e');

    const s4 = stockageEnMemoire();
    const p = page(s4);
    p.cliquer(valeur(p, '4e'));
    expect(tenues(p), 'rouverte sous la 4e').toEqual([['4e', true], ['5e', false]]);
    expect(enSalle(p), 'ses candidats levés').toBe('5 voyageurs dans la salle, sur 9');
    expect([procedure(p), coeur(s4), p.gardee().suiteDesBrouillons.graine], 'à la graine de la page').toEqual(['4e', '4e', 1]);
    const s5 = stockageEnMemoire();
    const q = page(s5);
    q.cliquer(valeur(q, '4e'));
    q.cliquer(valeur(q, '5e'));
    expect([tenues(q), procedure(q), coeur(s5)], 'rouverte sous la 5e').toEqual([[['4e', false], ['5e', true]], '5e', '5e']);

    const sb = stockageDUneBande(3, 1, (o) => leverLesCandidats(o, 2));
    const bande = page(sb);
    const raison = t('ecran.groupe.coeur.refus.groupe');
    expect(fermes(regles(bande)), 'un membre à la bande, chaque valeur fermée, la raison dite').toEqual([[true, raison], [true, raison]]);
    const membres = bande.gardee().party.map((h) => h.id);
    expect([coeur(sb), bande.gardee().party.map((h) => h.id)], 'la partie inchangée').toEqual(['5e', membres]);
  }, 60_000);
});

it('le journal d’une bande reprise garde la date de chaque jour (MyEdO/game#7160)', () => {
  const stockage = stockageDUneBande(1, MEMBRES_POUR_LIVRER, (o) => {
    expect(o.partie.entrer({ scene: sceneDuPaquet('bourg') }).issue).toBe('appliquee');
    for (let jour = 0; jour < 2; jour++) {
      o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'setTime', hour: 23 }, { type: 'setTime', hour: 1 }]) });
      o.partie.etat().ecrireAuJournal({ sorte: 'de', nom: null, roll: 5, total: jour });
    }
  });
  const o = reprendre(stockage)!;
  const jours = journalRelu(o).filter((l) => l.id.startsWith('journal/jour/'));
  expect(new Set(jours.map((l) => l.texte)).size).toBe(2);
  o.partie.fermer();
});

/** De quoi tuer chaque membre du groupe, à bout de Points de Destin. LDB 17 l.29-32 */
const MORT_DU_GROUPE = { type: 'ops' as const, on: 'groupe' as const, ops: [{ op: 'kill' as const }] };
/** Répond à chaque prédiction que la mort d'un membre ouvre : elle ne s'est pas accomplie. LDB 10 l.315 ; CRB 021 l.203 */
const ecarterLesPredictions = (partie: PartieDeLHote['partie']) => {
  for (let n = 0; n < 20; n++) {
    const { pendingCascade: c } = partie.etat();
    const etape = c?.participants[c.cursor];
    if (etape?.kind !== 'choixDeDestinee') return;
    partie.envoyer({ type: 'jetRegler', args: ['cascade', 'choix', 'ecartee', etape.id] });
    partie.envoyer({ type: 'jetValider', args: ['cascade'] });
  }
};

describe('la bande qui ne s’ouvre pas (MyEdO/game#7810)', () => {
  it('le démarrage échoue, que la page construite dit au joueur', async () => {
    const ouvrirEnEchec = () => { throw new Error('coupure'); };
    await expect(pageDeGestion({ ...gestion, ouvrir: ouvrirEnEchec })(document.createElement('main'), stockageEnMemoire(), 1)).rejects.toThrow('coupure');
  });
});

describe('la bande anéantie hors combat (MyEdO/game#7160)', () => {
  it('la bannière « Le groupe a péri » tient l’écran ; « Retour au menu » rend l’écran titre, la sauvegarde reste celle d’avant la mort', () => {
    const stockage = stockageDUneBande(1, MEMBRES_POUR_LIVRER, (o) => {
      expect(o.partie.entrer({ scene: sceneDuPaquet('bourg') }).issue).toBe('appliquee');
      for (const h of o.partie.etat().party) h.fate = 0;
    });
    let reprise: PartieDeLHote | null = null;
    const racine = document.createElement('main');
    document.body.replaceChildren(racine);
    pageDeGestion({ ...gestion, reprendre: (...entrees) => (reprise = gestion.reprendre(...entrees)) })(racine, stockage, 1);
    entreeDeLAccueil(racine, 'continuer')!.click();
    const { partie } = reprise!;
    const clic = (sel: string) => racine.querySelector<HTMLElement>(sel)!.click();
    const avant = stockage.getItem(cleDEmplacement(JEU, AUTO_SLOT));
    partie.jouerLeFlowDeScene({ flow: flowFromEffects([MORT_DU_GROUPE, { type: 'setTime', hour: (Math.floor(partie.etat().gameTime / 60) + 1) % 24 }]) });
    ecarterLesPredictions(partie);
    expect(partie.etat().partyWiped, 'témoin : la bande anéantie').toBe(true);
    clic('[data-a="onglet"][data-k="bande"]');
    expect(racine.querySelector('.vue')!.textContent).toContain('Le groupe a péri');
    clic('.vue [data-jeu*="aneantissement"]:enabled');
    expect(entreeDeLAccueil(racine, 'jouer'), 'l’écran titre').toBeTruthy();
    expect(stockage.getItem(cleDEmplacement(JEU, AUTO_SLOT)), 'la sauvegarde d’avant la mort').toBe(avant);
  }, 60_000);
});

describe('la bande tuée jusqu’au dernier en bataille (MyEdO/game#6891)', () => {
  sousLaCadence('auto');

  it('la bataille soldée, la bande est constatée anéantie, ses morts au groupe : « Le groupe a péri » prend la main, jamais une bande vide', () => {
    const o = ouvrir(12);
    leverLaBande(o, MEMBRES_POUR_LIVRER);
    for (const h of o.partie.etat().party) h.fate = 0;
    const { entree, terminer } = gestion.bataille.ouvrir(o);
    jouerLeCombat(o, [entree]);
    for (const h of o.partie.etat().party) h.fate = 0;
    o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([MORT_DU_GROUPE]) });
    expect(o.partie.etat().partyWiped, 'témoin : rien n’a encore constaté la bande').toBeFalsy();
    terminer(() => {});
    ecarterLesPredictions(o.partie);
    const etat = o.partie.etat();
    expect([etat.party.map((h) => !!h.dead), fenetreDuJeu(etat)?.cle]).toEqual([Array(MEMBRES_POUR_LIVRER).fill(true), 'aneantissement']);
    o.partie.fermer();
  }, 60_000);
});

describe('le seul survivant d’une bataille, un homme de main Inconscient (#7160)', () => {
  sousLaCadence('auto');

  it('prend la tête de la bande : l’interlude ne le congédie pas, faute de paie, et s’ouvre sur lui', () => {
    const o = ouvrir(1);
    leverLaBande(o, MEMBRES_POUR_LIVRER);
    const party = o.partie.etat().party;
    const seul = party[party.length - 1].id;
    expect(party[party.length - 1].gages).toBeDefined();
    expect(o.partie.entrer({ scene: sceneDuPaquet('bourg') }).issue).toBe('appliquee');
    o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'ops', on: 'heros', heroId: seul, ops: [{ op: 'condition', id: { id: 'inconscient' }, value: 1 }] }]) });
    o.partie.renvoyerLesHeros(party.slice(0, -1).map((h) => h.id), 'compagnie');
    expect(o.partie.etat().party.map((h) => [h.id, h.gages, h.patron, h.conditions.map((c) => c.id)])).toEqual([[seul, undefined, undefined, ['inconscient']]]);
    ouvrirLInterlude(o);
    expect(o.partie.etat().interlude).toBeTruthy();
    expect(o.partie.etat().party.map((h) => h.id)).toEqual([seul]);
    o.partie.fermer();
  });

  /** La bande gardée au bourg, réduite à son dernier membre, évanoui. */
  const evanouiSeul = () => stockageDUneBande(12, MEMBRES_POUR_LIVRER, (o) => {
    const party = o.partie.etat().party;
    expect(o.partie.entrer({ scene: sceneDuPaquet('bourg') }).issue).toBe('appliquee');
    o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'ops', on: 'heros', heroId: party[party.length - 1].id, ops: [{ op: 'condition', id: { id: 'inconscient' }, value: 1 }] }]) });
    o.partie.renvoyerLesHeros(party.slice(0, -1).map((h) => h.id), 'compagnie');
  });
  const evanouis = (etat: Partie) => etat.party.map((h) => !h.dead && h.conditions.some((c) => c.id === 'inconscient'));

  it('évanoui, il passe la nuit et l’interlude au clic sans que la partie soit perdue, et s’y réveille (CRB 042 l.135)', () => {
    for (const geste of ['dormir', 'interlude']) {
      const p = page(evanouiSeul());
      expect(evanouis(p.gardee()), 'témoin : seul, évanoui').toEqual([true]);
      p.geste(geste);
      p.mener();
      expect([geste, p.gardee().partyWiped, evanouis(p.gardee())]).toEqual([geste, false, [false]]);
    }
  }, 60_000);

  it('évanoui, il recrute au clic : les dés de la création ne perdent pas la partie', () => {
    const p = page(evanouiSeul());
    p.creer(p.$('.vue [data-id="recruter"]'));
    p.mener();
    expect([p.gardee().partyWiped, evanouis(p.gardee())]).toEqual([false, [true, false]]);
  }, 60_000);
});

describe('la bataille de la page malepierre jouée au clic dans l’écran de combat, en cadence manuel (#5209, #6036)', () => {
  sousLaCadence('manuel');
  poserLEcranDeJsdom();
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  /** Une graine où la bataille menée au clic est courte. */
  const GRAINE_COURTE = 14;
  /** Une graine où la bataille basculée en auto ne laisse aucun mort au groupe. */
  const GRAINE_SANS_MORT = 16;

  /** La page d'une bande prête à la graine `graine`, la bataille livrée ; `remontes`, les clics de l'écran de combat que la page a reçus. */
  function livree(graine: number) {
    const stockage = stockageDUneBande(graine, MEMBRES_POUR_LIVRER);
    const p = page(stockage);
    const avant = p.gardee();
    p.geste('bataille');
    const combat = p.$('.combat')!;
    let remontes = 0;
    p.racine.addEventListener('click', (ev) => { if (combat.contains(ev.target as Node)) remontes++; });
    const racine = combat.firstElementChild as HTMLElement;
    return { p, avant, combat, racine, remontes: () => remontes, stockage };
  }

  /** Le solde de la bataille : l'Expérience de chaque survivant a crû depuis `avant`. */
  const solde = (avant: Partie, apres: Partie) => {
    const xp = (etat: Partie, id: string) => etat.party.find((h) => h.id === id)?.xp ?? 0;
    expect(apres.party.map((h) => xp(apres, h.id) > xp(avant, h.id)), 'le solde de la bataille aux survivants').toEqual(apres.party.map(() => true));
  };

  it('la bataille s’ouvre dans l’écran de combat, la main posée ; chaque geste pressé la mène à son issue sans qu’aucun clic ne remonte à la page ; puis elle se solde aux survivants et la bande adverse quitte le monde', () => {
    const { p, avant, combat, racine, remontes } = livree(GRAINE_COURTE);
    vi.runAllTimers();
    expect([combat.hidden, mainPosee(racine)], 'l’écran de combat ouvert, la main posée').toEqual([false, true]);
    const compte = jouerAuClic(combat, () => combat.hidden === true);
    expect(combat.hidden, `la bataille sans issue : ${JSON.stringify(compte)}`).toBe(true);
    expect(compte.cible, 'aucune cible pressée').toBeGreaterThan(0);
    expect(remontes(), 'un clic de l’écran de combat remonte à la page').toBe(0);
    const apres = p.gardee();
    solde(avant, apres);
    expect(apres.party.filter((h) => h.dead), 'un mort reste au groupe').toEqual([]);
    const adverses = apres.compagnies.filter((c) => c.id !== apres.compagnieDuGroupe);
    expect(adverses.length, 'aucune bande adverse levée').toBeGreaterThan(0);
    expect(adverses.flatMap((c) => effectifDeLaCompagnie(apres, c.id)), 'la bande adverse quitte le monde').toEqual([]);
  }, 180_000);

  it('pendant la bataille, Au bourg est inaccessible : la bataille va à son issue et se solde', () => {
    const { p, avant, combat, racine } = livree(GRAINE_COURTE);
    expect(p.$('[data-geste="bourg"]')).toBeNull();
    vi.runAllTimers();
    expect([combat.hidden, mainPosee(racine)], 'l’écran de combat reste ouvert').toEqual([false, true]);
    const compte = jouerAuClic(combat, () => combat.hidden === true);
    expect(combat.hidden, `la bataille sans issue : ${JSON.stringify(compte)}`).toBe(true);
    solde(avant, p.gardee());
  }, 180_000);

  it('la cadence « Auto » choisie avant la bataille la mène dès son ouverture : l’Initiative jetée sans main, la pause de Round que rien n’occupe passée seule, jusqu’à la fenêtre de fin', () => {
    const p = page(stockageDUneBande(GRAINE_SANS_MORT, MEMBRES_POUR_LIVRER));
    p.cliquer(p.$('.vue .coin-de-partie [data-geste="menu"]'));
    p.cliquer(p.$('.pause [data-id="reglages"]'));
    p.cliquer(p.$('.vue [data-id="preference/combat-cadence/auto"]'));
    p.cliquer(p.$('.vue [data-piece="fermer"]'));
    p.geste('bataille');
    vi.runAllTimers();
    const combat = p.$('.combat')!;
    expect(combat.querySelector('.main [data-id$="@cascade"]'), 'une fenêtre de l’Initiative attend la main').toBeNull();
    expect(combat.querySelector('.main [data-id="fenetreValider@debutDuRound"]'), 'la pause du premier Round attend la main').toBeNull();
    for (let n = 0; n < 5 && !combat.hidden; n++) {
      presserLaFenetre(combat.firstElementChild as HTMLElement);
      vi.runAllTimers();
    }
    expect(combat.hidden, 'la bataille finie').toBe(true);
  }, 60_000);

  it('basculée en auto en plein combat, la bataille pose ses pas un à un jusqu’à la fenêtre de fin, puis se solde ; les options de la page offrent le choix de la cadence, et repassée en manuel, la bataille suivante s’ouvre la main posée', () => {
    const { p, avant, combat, racine, remontes, stockage } = livree(GRAINE_SANS_MORT);
    vi.runAllTimers();
    jouerAuClic(combat, () => !!racine.querySelector('.pion.actif.camp-heros'));
    basculer(racine, 'auto');
    expect(avancerJusquALaMain(combat, racine), 'les pas ne se posent pas un à un').toBeGreaterThanOrEqual(3);
    expect(combat.hidden, 'la bataille saute à sa fin').toBe(false);
    for (let n = 0; n < 5 && !combat.hidden; n++) {
      presserLaFenetre(racine);
      vi.runAllTimers();
    }
    expect([combat.hidden, remontes()], 'la bataille finie, aucun clic remonté à la page').toEqual([true, 0]);
    expect(p.$('.vue [data-id^="preference/"]'), 'la cadence ne se choisit qu’aux options').toBeNull();
    p.cliquer(p.$('.vue .coin-de-partie [data-geste="menu"]'));
    p.cliquer(p.$('.pause [data-id="reglages"]'));
    const choix = () => p.racine.querySelector<HTMLElement>('.vue [data-piece="colonne-gestion"] [data-id="preference/combat-cadence/manuel"]');
    expect(choix()?.getAttribute('aria-pressed'), 'les options n’offrent pas le choix de la cadence').toBe('false');
    p.cliquer(choix());
    expect(choix()?.getAttribute('aria-pressed'), 'manuel non tenu').toBe('true');
    p.cliquer(p.$('.vue [data-piece="fermer"]'));
    expect(p.$('.vue [data-piece="registre"]'), 'la croix referme les options').toBeNull();
    soignerLaBande(stockage);
    const suivante = page(stockage);
    suivante.geste('bataille');
    vi.runAllTimers();
    const ecran = suivante.$('.combat')!;
    expect([ecran.hidden, mainPosee(ecran.firstElementChild as HTMLElement)], 'la bataille suivante s’ouvre la main posée').toEqual([false, true]);
    solde(avant, suivante.gardee());
  }, 180_000);
});

describe('les variantes d’espèce de la page malepierre, sous la règle de sa composition (#6003)', () => {
  poserLEcranDeJsdom();
  sousLaCadence('auto');

  /** La création ouverte sur la page `p`, l'espèce `espece` choisie, menée à la page suivante, celle de la variante. */
  function aLaVariante(p: ReturnType<typeof page>, espece: string): void {
    p.cliquer(p.$('.vue [data-element="bouton"][data-id="creation"]'));
    p.cliquer(p.jouant((j) => 'creation' in j && j.creation?.geste === 'espece' && j.creation.args[0] === espece)[0] ?? null);
    p.cliquer(p.$('[data-piece="pas-du-parcours"] [data-id="suivante"]'));
  }

  it('sous la création 5e, la page « Variante » d’un orc offre les Optional Traits de son profil CRB, aucune autre que la sienne', () => {
    const stockage = stockageEnMemoire();
    const p = page(stockage);
    aLaVariante(p, 'orcs');
    const lue = reprendre(stockage)!;
    const painless = entreeDe('traits', 'insensible-a-la-douleur', lue.partie.etat().catalogue)!.label;
    lue.partie.fermer();
    const options = [...p.racine.querySelectorAll<HTMLElement>('[data-piece="choix"] .ligne-de-liste[data-jeu]')]
      .filter((b) => (JSON.parse(b.dataset.jeu!) as Jeu & { creation?: { args: unknown[] } }).creation?.args[0] !== null)
      .map((b) => b.textContent?.trim());
    expect(options, 'CRB 107 l.99').toEqual([painless]);
  }, 60_000);

  it('la page « Variante » d’un gobelin lance le dé de la variante d’un clic, sans fenêtre, jusqu’à la variante tranchée', () => {
    const p = page(stockageEnMemoire());
    aLaVariante(p, 'gobelins');
    p.cliquer(p.$('[data-piece="choix"] [data-element="bouton"][data-id="tirage"]'));
    expect(p.$('.vue [data-zone="fenetre.gestes"]'), 'aucune fenêtre du dé').toBeNull();
    const menee = p.gardee();
    expect([menee.pendingCascade, menee.creation!.brouillon.variante !== undefined], 'la variante tranchée par le dé').toEqual([null, true]);
  }, 60_000);

  it('le dé de la variante que le joueur fixe s’écrit à la place de sa valeur, sans fenêtre, et rien d’autre ne se presse. MyEdO/game#7883', () => {
    const p = page(stockageEnMemoire());
    aLaVariante(p, 'gobelins');
    reglerUnePreference(null, 'combat-cadence', 'manuel');
    setDesFixes(true);
    try {
      p.cliquer(p.$('[data-piece="choix"] [data-element="bouton"][data-id="tirage"]'));
      expect(p.gardee().pendingCascade, 'le dé attend').not.toBeNull();
      expect([p.$('.vue [data-piece="fenetre"]'), !!p.$('.vue #choix form.de-en-main input')], 'le dé en main, sans fenêtre').toEqual([null, true]);
      expect(p.$('.vue #pas')!.hasAttribute('inert')).toBe(true);
    } finally {
      setDesFixes(DES_FIXES_DEFAULT);
    }
  }, 60_000);

  it('un gobelin choisi Venimeux à sa création, seul contre un adversaire, l’empoisonne en bataille du coup qui le blesse, et sa fiche montre le Venin', () => {
    // Chaque essai est une page à sa graine : le premier combat où le gobelin blesse est retenu.
    for (let graine = 1; graine <= 10; graine++) {
      const stockage = stockageEnMemoire();
      const p = page(stockage, graine);
      aLaVariante(p, 'gobelins');
      const lue = reprendre(stockage)!;
      const venin = entreeDe('traits', 'venin', lue.partie.etat().catalogue)!.label;
      lue.partie.fermer();
      const options = [...p.racine.querySelectorAll<HTMLElement>('[data-piece="choix"] .ligne-de-liste[data-jeu]')];
      p.cliquer(options.find((b) => b.textContent?.trim() === venin) ?? null);
      p.cliquer(p.$('[data-piece="pas-du-parcours"] [data-id="suivante"]'));
      try { p.achever(); } catch (e) { console.log('SONDE1', String(e), p.gardee().partyWiped, p.racine.textContent!.slice(0, 400)); }
      const o = reprendre(stockage)!;
      try {
        const [gobelin, ...autres] = o.partie.etat().party;
        expect([gobelin!.species, autres], 'le gobelin seul au groupe : tout coup du groupe est le sien').toEqual(['gobelins', []]);
        const fiche = vueDeGestion(o, { fiche: { porteur: gobelin!.id } }, refusDuJeu).zones['fiche.sections'];
        expect(fiche.flatMap((e) => e.elements).filter((x): x is Puce => x.type === 'puce').map((x) => x.libelle), 'le Venin à la fiche').toContain(venin);
      } finally {
        o.partie.fermer();
      }
      const partie = reprendre(stockage)!;
      try {
        const [gobelin] = partie.partie.etat().party;
        const adversaire = leverLaBandeAdverse(partie, 1);
        const issue = livrerBataille(partie, adversaire);
        const blessants = issue.pas.flatMap((pas) => pas.coups.filter((c) => c.de === gobelin!.id && c.touche && c.blessures > 0).map((c) => ({ c, pas })));
        if (!blessants.length) continue;
        const empoisonnes = blessants.filter(({ c, pas }) => pas.etats.some((e) => e.porteur === c.vers && e.etat === 'empoisonne'));
        expect(empoisonnes.length, 'aucun coup blessant du gobelin n’a empoisonné sa cible').toBeGreaterThan(0);
        return;
      } finally {
        partie.partie.fermer();
      }
    }
    throw new Error('aucune des dix graines ne donne un adversaire blessé par le gobelin');
  }, 60_000);
});
