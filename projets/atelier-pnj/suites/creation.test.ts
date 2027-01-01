// @vitest-environment jsdom
/** La création pas à pas de l'atelier, menée au clic par le parcours du kit : un PNJ, un Personnage Joueur, un personnage
 *  repris ; un abandon n'écrit rien, et l'atelier garde ses gestes. MyEdO/game#7427 */
import { careersForSpecies } from '../../../src/data/schemas/catalogue/carrieresAleatoires';
import { describe, expect, it } from 'vitest';
import { menerLaCreation } from '../../../hotes/pions/creation.testkit';
import { pageDAtelier } from '../../../hotes/pions/pageDAtelier';
import type { PartieDeLHote } from '../../../src/hote/jouerLeJeu';
import { apercuDuHeros, especesOffertes, newDraft, refusDuBrouillon } from '../../../src/noyau';
import { brouillonDuPJ, divinitesOffertes, faconPJ, type BrouillonSuivi } from '../atelier';
import { brouillonSuiviNeuf } from '../magie';
import { chargerLePnjEnCours, CLE_DU_STOCKAGE, ecrireLeDocument, type PnjGarde } from '../mesPnj';
import { CLE_DES_CREATIONS } from '../creationsLaissees';
import { projetDeLAtelier } from '../page';
import { cat, choisir, galerie, garder, gardes, montreLaFiche, ouvrir, POS, presser } from './page.testkit';

const COUPLES = especesOffertes(newDraft(0), cat).flatMap((sp) => careersForSpecies(sp, false, cat).map((c) => [sp.id, c.id] as const));
/** La graine des brouillons tenus, qu'aucun tirage de la page ne rend. */
const GRAINE_TENUE = 99;

/** La page démarrée sur `pnj` gardés, ou, sans eux, sur ce que le navigateur garde déjà, et ses créations menées au clic. */
function atelier(pnj: readonly PnjGarde[] | null = []) {
  if (pnj) {
    localStorage.clear();
    localStorage.setItem(CLE_DU_STOCKAGE, ecrireLeDocument(pnj, []));
  }
  const racine = document.createElement('main');
  document.body.replaceChildren(racine);
  const parties: PartieDeLHote[] = [];
  let graine = 1;
  pageDAtelier((tirer) => {
    const projet = projetDeLAtelier(tirer);
    return {
      ...projet,
      creation(sorte) {
        const c = projet.creation(sorte);
        parties.push(c.partie);
        return c;
      },
    };
  })(racine, () => graine++);
  const $ = (sel: string) => racine.querySelector<HTMLElement>(sel);
  const cliquer = (cible: HTMLElement | null) => {
    expect(cible, 'élément rendu').toBeTruthy();
    cible!.click();
    expect($(':is(.refus, .gs-refus)')?.textContent ?? null, 'un refus s’affiche').toBeNull();
  };
  /** La fenêtre d'un jet menée par sa plaque armée. */
  const mener = () => {
    for (let n = 0; n < 40; n++) {
      const armee = $('.creation :is([data-zone="fenetre.gestes"], [data-zone="fenetre.corps"]) .plaque.armee');
      if (!armee) return;
      cliquer(armee);
    }
    throw new Error('une fenêtre tient toujours la main');
  };
  return {
    racine, $, cliquer, parties,
    /** Le bouton `sorte` : à la liste, ou à l'onglet Origine des réglages pour une reprise. */
    creer: (sorte: string) => {
      const reprise = sorte === 'reprise';
      if (reprise) presser(racine, 'onglet', 'origine');
      else galerie(racine);
      cliquer($(`[data-a="creer"][data-k="${sorte}"]`));
    },
    achever: () => menerLaCreation(racine, cliquer, () => parties[parties.length - 1].partie.etat(), mener),
    /** Prend le peuple que l'écran des peuples montre d'abord. */
    prendreUnPeuple: () => {
      cliquer($('.creation .gs-cartes-de-choix [data-detail]'));
      cliquer($('.creation .gs-choix .gs-appel'));
      if ($('.creation .gs-choix')) cliquer($('.creation .gs-choix .gs-appel'));
    },
    /** Va à la page `page` par la frise. */
    aLaPage: (page: string) => cliquer($(`.gs-etapes [data-id="${page}"]`)),
    abandonner: () => cliquer($('.creation [data-jeu=\'{"creation":null}\']')),
    dit: () => $('#toast')!.textContent,
    /** L'atelier rendu, la création cachée et vide, le focus au bouton `sorte` qui l'a ouverte ou, engagée, au personnage né d'elle. */
    revenu: (sorte: string, engagee = false) => expect([$('.vue.atelier')!.hidden, $('.creation')!.hidden, $('.creation .gs-creation'), document.activeElement === $(engagee ? '[data-a="modifier"]' : `[data-a="creer"][data-k="${sorte}"]`)]).toEqual([false, true, null, true]),
  };
}
/** Ce que le navigateur garde hors des créations laissées. */
const stockage = () => JSON.stringify(Object.entries(localStorage).filter(([cle]) => cle !== CLE_DES_CREATIONS).sort());
const enCours = (): PnjGarde => chargerLePnjEnCours().pnj!;
/** Le personnage gardé du brouillon suivi `suivi`. */
const garde = (suivi: BrouillonSuivi): PnjGarde => ({ entite: { ...faconPJ({ id: 'pnj-tenu', kind: 'personnage', pos: POS }, suivi, { [suivi.brouillon.careerId]: 1 }), label: 'Tenu' }, ...suivi });

describe('créer pas à pas', () => {
  it.each([['pnj', {}], ['pj', undefined]] as const)('« Créer » un %s jusqu’au bout : un personnage neuf dans l’atelier, sa fiche complète, gardé à côté de l’autre', (sorte, pnj) => {
    const a = atelier([garde({ brouillon: brouillonDuPJ(...COUPLES[0], GRAINE_TENUE) })]);
    ouvrir(a.racine);
    choisir(a.racine, 'notes', 'Notes d’avant');
    const [tenu] = gardes();
    a.creer(sorte);
    expect([a.$('.vue.atelier')!.hidden, a.$('.creation')!.hidden]).toEqual([true, false]);
    a.achever();
    a.revenu(sorte, true);
    const p = enCours();
    const { heros, important, label } = p.entite;
    expect(a.dit()).toContain(label);
    expect([p.brouillon!.pnj, refusDuBrouillon(p.brouillon!, cat), p.entite.id === 'pnj-tenu']).toEqual([pnj, null, false]);
    expect(p.notes ?? '').not.toContain('Notes d’avant');
    expect([!!important, heros!.fate > 0, heros!.resilience > 0, (apercuDuHeros(p.brouillon!, cat).xp ?? 0) > 0]).toEqual(sorte === 'pj' ? [true, true, true, true] : [false, false, false, false]);
    montreLaFiche(a.racine, p.entite);
    expect(gardes()).toEqual([tenu, p]);
    garder(a.racine);
    expect(gardes(), '« Garder » le remplace').toEqual([tenu, p]);
  });

  it('laissée après un choix, elle n’écrit aucun personnage, le dit et se rouvre où elle en était, ou neuve ; sa partie est fermée', () => {
    const a = atelier([garde({ brouillon: brouillonDuPJ(...COUPLES[0], GRAINE_TENUE) })]);
    ouvrir(a.racine);
    const avant = stockage();
    for (const sorte of ['pnj', 'pj', 'reprise']) {
      a.creer(sorte);
      if (sorte !== 'reprise') a.prendreUnPeuple();
      a.aLaPage('career');
      a.abandonner();
      a.revenu(sorte);
      expect(a.dit()).toContain(sorte === 'reprise' ? 'Création fermée' : 'Création mise de côté');
      expect(stockage()).toBe(avant);
      expect(() => a.parties[a.parties.length - 1].partie.envoyer({ type: 'ouvrirLaCreation', args: [{ horsGroupe: true }] })).toThrow();
      if (sorte === 'reprise') continue;
      a.creer(sorte);
      expect(a.parties[a.parties.length - 1].partie.etat().creation!.brouillon.speciesId, 'reprise où elle en était').toBeTruthy();
      expect(a.$('.gs-etapes > [aria-pressed="true"]')!.dataset.id, 'à son étape').toBe('career');
      a.abandonner();
      expect(a.dit()).toContain('Création fermée');
      a.cliquer(a.$(`[data-a="recreer"][data-k="${sorte}"]`));
      expect(a.parties[a.parties.length - 1].partie.etat().creation!.brouillon.speciesId, 'neuve').toBeFalsy();
      a.abandonner();
    }
  });

  it('la page rechargée, laissée ou non, elle se reprend au même choix et à la même étape ; engagée, elle ne se reprend plus', () => {
    for (const quitter of [true, false]) {
      const a = atelier();
      a.creer('pnj');
      a.prendreUnPeuple();
      a.aLaPage('career');
      const { brouillon } = a.parties[0].partie.etat().creation!;
      if (quitter) a.abandonner();
      const b = atelier(null);
      b.creer('pnj');
      expect(b.parties[0].partie.etat().creation!.brouillon).toEqual(brouillon);
      expect(b.$('.gs-etapes > [aria-pressed="true"]')!.dataset.id).toBe('career');
      b.achever();
      galerie(b.racine);
      expect(b.$('[data-a="recreer"]')).toBeNull();
      expect(atelier(null).$('[data-a="recreer"]')).toBeNull();
    }
  });

  it('les gestes de l’atelier et ceux d’une seconde création se jouent une fois', () => {
    const a = atelier();
    a.creer('pnj');
    a.abandonner();
    for (const n of [1, 2]) {
      a.creer('pnj');
      a.achever();
      expect(gardes()).toHaveLength(n);
      expect(a.dit()).toBe(`${enCours().entite.label} est gardé.`);
    }
  });
});

describe('reprendre pas à pas', () => {
  it('offert au seul personnage qui porte un brouillon', () => {
    const a = atelier([garde({ brouillon: brouillonDuPJ(...COUPLES[0], GRAINE_TENUE) })]);
    const offert = () => a.$('[data-a="creer"][data-k="reprise"]') !== null;
    ouvrir(a.racine);
    expect(offert(), 'hors d’Origine').toBe(false);
    presser(a.racine, 'mode', 'heros');
    expect(offert()).toBe(true);
    presser(a.racine, 'mode', 'profil');
    expect(offert()).toBe(false);
  });

  it('un trait changé change seul ; la valeur, le nom et les notes de l’auteur restent, et il remplace le gardé', () => {
    const a = atelier([garde({ brouillon: brouillonDuPJ(...COUPLES[0], GRAINE_TENUE, { important: true }) })]);
    ouvrir(a.racine);
    presser(a.racine, 'onglet', 'caracteristiques');
    const champ = a.$('[data-a="augmCar"]') as HTMLInputElement;
    champ.value = String(Number(champ.value) + 7);
    champ.dispatchEvent(new Event('change', { bubbles: true }));
    choisir(a.racine, 'nom', 'Nom de l’auteur');
    choisir(a.racine, 'notes', 'Notes de l’auteur');
    const avant = enCours();
    a.creer('reprise');
    a.aLaPage('presentation');
    expect(a.$('.creation')!.textContent, 'la création s’ouvre au nom de l’atelier').toContain('Nom de l’auteur');
    a.aLaPage('details');
    const autre = a.$('.creation [data-jeu*=\'"geste":"sexe"\'][aria-pressed="false"]')!;
    const [sexe] = JSON.parse(autre.dataset.jeu!).creation.args;
    expect(sexe).not.toBe(avant.brouillon!.apparence.sex);
    a.cliquer(autre);
    a.aLaPage('presentation');
    a.cliquer(a.$('.creation [data-id="engager"]'));
    a.revenu('reprise');
    const p = enCours();
    expect({ ...p, brouillon: undefined }).toEqual({ ...avant, entite: { ...avant.entite, appearance: { ...avant.entite.appearance, sex: sexe } }, brouillon: undefined });
    expect([p.brouillon!.apparence.sex, p.brouillon!.seed]).toEqual([sexe, GRAINE_TENUE]);
    expect(gardes()).toEqual([p]);
  });

  it('neuf, il entre à la liste ; gardé, il s’y remplace, à côté des autres', () => {
    const a = atelier();
    const engager = () => {
      a.creer('reprise');
      a.aLaPage('presentation');
      a.cliquer(a.$('.creation [data-id="engager"]'));
    };
    presser(a.racine, 'auHasard');
    garder(a.racine);
    const [premier] = gardes();
    presser(a.racine, 'auHasard');
    presser(a.racine, 'mode', 'heros');
    expect(gardes()).toEqual([premier]);
    engager();
    expect([gardes().length, gardes()[0]]).toEqual([2, premier]);
    engager();
    expect([gardes().length, gardes()[0]]).toEqual([2, premier]);
  });

  it('engagé sans rien changer, il reste le même, sa divinité comprise', () => {
    const [espece, carriere] = COUPLES.find(([sp, c]) => divinitesOffertes(c, sp).length > 1 && brouillonSuiviNeuf(sp, c, GRAINE_TENUE, undefined).divinite)!;
    const tiree = brouillonSuiviNeuf(espece, carriere, GRAINE_TENUE, undefined).divinite;
    const autre = divinitesOffertes(carriere, espece).find((d) => d.id !== tiree)!.id;
    const a = atelier([garde(brouillonSuiviNeuf(espece, carriere, GRAINE_TENUE, undefined, autre))]);
    ouvrir(a.racine);
    const avant = enCours();
    expect(avant.divinite).toBe(autre);
    a.creer('reprise');
    a.aLaPage('presentation');
    a.cliquer(a.$('.creation [data-id="engager"]'));
    expect(enCours()).toEqual({ ...avant, brouillon: { ...avant.brouillon, label: 'Tenu' } });
  });
});
