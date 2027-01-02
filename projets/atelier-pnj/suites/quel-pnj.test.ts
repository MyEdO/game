// @vitest-environment jsdom
/** « Quel PNJ ? » : chaque PNJ que le champ offre se prend sans faute, au clavier comme au clic, sans toucher les gardés ;
 *  un modèle pris change de Niveau comme à l'onglet Origine ; le filtre de Mes personnages ignore les accents. MyEdO/game#6554 */
import { beforeEach, describe, expect, it } from 'vitest';
import { entreeDe, newDraft, parseRefKey, recrueDeLaCarriere } from '../../../src/noyau';
import { replier } from '../../../src/lib/ordre.mjs';
import {
  aidesDeCreation,
  carrieresOuvertes,
  entreesDuCodex,
  especesDeCreation,
  especesDuProfil,
  fautesDuPersonnage,
  ficheDIndividuNomme,
  leve,
  niveauxDeLaCarriere,
  personnageDuProfil,
  profilDeLEspece,
  profilsDuBestiaire,
} from '../atelier';
import { tirageDuHasard } from '../magie';
import { arbreDesPnj, cleDAide, ficheDuCodex } from '../listes';
import { projetDeLAtelier } from '../page';
import { chargerLePnjEnCours } from '../mesPnj';
import { cat, choisir, cles, galerie, garder, garderEnTroupe, gardes, GRAINE, montreLaFiche, nomMontre, page, presser } from './page.testkit';

beforeEach(() => localStorage.clear());

/** Le PNJ affiché, tel que la page le mémorise à chaque dessin. */
const enCours = () => chargerLePnjEnCours().pnj!;
const champ = (racine: HTMLElement) => racine.querySelector<HTMLInputElement>('.liste-a-choisir[data-attrs*="quelPnj"] [data-filtre]')!;
/** Tape `texte` dans « Quel PNJ ? », au milieu de tous. */
function taper(racine: HTMLElement, texte: string): void {
  galerie(racine);
  champ(racine).focus();
  champ(racine).value = texte;
  champ(racine).dispatchEvent(new Event('input', { bubbles: true }));
}
const entree = (racine: HTMLElement) => champ(racine).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
/** Le premier résultat montré sous le champ. */
const premier = (racine: HTMLElement) => racine.querySelector<HTMLElement>('.deroulant:not([hidden]) .entree')!;

describe('« Quel PNJ ? »', () => {
  it('chaque entrée de l’arbre se prend sans faute, à la base qu’elle nomme', () => {
    const toutes = cles(page(), 'quelPnj');
    localStorage.clear();
    let graine = GRAINE;
    const projet = projetDeLAtelier(() => graine++);
    const saisie = { rang: 0, i: 0, cochee: false, nombre: false };
    const fautifs = toutes.flatMap((valeur) => {
      projet.saisir('quelPnj', { ...saisie, valeur });
      projet.memoriser();
      const { entite } = enCours();
      const { id: source, spec: id } = parseRefKey(valeur);
      const base = id === undefined ? !!entite.statblock : source === 'profil' ? entite.creature?.id === id && !entite.carrieres
        : entite.carrieres?.[id] === Number(source) && especesDuProfil(personnageDuProfil(entite.creature!.id)).some((s) => s.id === entite.appearance?.species);
      const fautes = fautesDuPersonnage(entite);
      return base && !fautes.length ? [] : [{ valeur, base, fautes }];
    });
    expect(fautifs).toEqual([]);
    expect(new Set(toutes).size, 'chaque clé est unique').toBe(toutes.length);
  }, 60_000);

  it('un Niveau dont l’espèce tirée n’a aucun profil au bestiaire prend une espèce qui en a un et offre la carrière', () => {
    const cle = cles(page(), 'quelPnj').find((k) => {
      const { id: source, spec: id } = parseRefKey(k);
      return id !== undefined && source !== 'profil' && especesDeCreation().some((s) => !profilDeLEspece(s.id) && carrieresOuvertes(s.id, false).some((c) => c.id === id));
    })!;
    const carriere = parseRefKey(cle).spec!;
    let graine = GRAINE;
    while (profilDeLEspece(leve(recrueDeLaCarriere(newDraft(graine, cat), carriere), 'career').speciesId)) graine++;
    choisir(page(undefined, () => graine), 'quelPnj', cle);
    const { entite } = enCours();
    expect(especesDuProfil(personnageDuProfil(entite.creature!.id)).map((s) => s.id)).toContain(entite.appearance!.species);
    expect(carrieresOuvertes(entite.appearance!.species, false).map((c) => c.id)).toContain(carriere);
  });

  it('« PNJ au hasard » dont l’espèce tirée n’a aucun profil au bestiaire en prend une qui en a un, ouverte à la carrière', () => {
    let graine = GRAINE;
    while (profilDeLEspece(tirageDuHasard(graine, {}).espece)) graine++;
    presser(page(undefined, () => graine), 'auHasard');
    const { entite } = enCours();
    const [carriere] = Object.keys(entite.carrieres!);
    expect(especesDuProfil(personnageDuProfil(entite.creature!.id)).map((s) => s.id)).toContain(entite.appearance!.species);
    expect(carrieresOuvertes(entite.appearance!.species, false).map((c) => c.id)).toContain(carriere);
  });

  it.each(['garde', 'capitaine', 'gobelin', 'pretre'])('« %s » puis Entrée : le premier résultat, qui commence par la saisie, s’ouvre, non gardé ; de retour parmi tous, le champ vidé', (mot) => {
    const racine = page();
    garder(racine);
    const avant = gardes();
    taper(racine, mot);
    const { textContent: nom } = premier(racine).querySelector('.n > span') ?? premier(racine).querySelector('.n')!;
    expect(replier(nom!).startsWith(mot), nom!).toBe(true);
    const cle = premier(racine).dataset.k!;
    entree(racine);
    const { entite } = enCours();
    const { id: source, spec: id } = parseRefKey(cle);
    expect(source === 'profil' ? entite.creature?.id : entite.carrieres).toEqual(source === 'profil' ? id : { [id!]: Number(source) });
    montreLaFiche(racine, entite);
    expect(gardes()).toEqual(avant);
    expect(avant.map((p) => p.entite.id)).not.toContain(entite.id);
    const montre = galerie(racine).filter((b) => b.getAttribute('aria-current') === 'true');
    expect([champ(racine).value, montre.length, montre[0].textContent!.includes('Pas encore gardé')]).toEqual(['', 1, true]);
  });

  it('range les profils par livre puis par chapitre, sans chapitre unique à traverser, et les Niveaux par classe puis carrière', () => {
    const [bestiaire, carrieres] = arbreDesPnj().groupes!;
    const profils = profilsDuBestiaire();
    const parLivre = [...new Set(profils.map((p) => p.source?.book))].map((b) => profils.filter((p) => p.source?.book === b));
    const livres = bestiaire.groupes!;
    expect(livres).toHaveLength(parLivre.length);
    for (const [i, duLivre] of parLivre.entries()) {
      const chapitres = new Set(duLivre.map((p) => p.group));
      if (chapitres.size === 1) expect(livres[i].entrees, livres[i].nom).toHaveLength(duLivre.length);
      else expect([livres[i].groupes!.map((g) => g.nom), livres[i].entrees], livres[i].nom).toEqual([[...chapitres], undefined]);
    }
    expect([carrieres.entrees, carrieres.groupes!.flatMap((c) => c.entrees ?? [])]).toEqual([undefined, []]);
    expect(carrieres.groupes!.every((c) => c.groupes!.every((g) => g.entrees!.length === niveauxDeLaCarriere(parseRefKey(g.entrees![0].cle).spec!).length && g.entrees!.every((e) => e.precision!.startsWith(g.nom))))).toBe(true);
    const precision = (cle: string) => carrieres.groupes!.flatMap((c) => c.groupes!.flatMap((g) => g.entrees!)).find((e) => e.cle === cle)!.precision;
    expect(['1|pyromancien', '1|sorcier', '1|soldat'].map(precision)).toEqual(['Pyromancien, Niveau 1 · Sorcier, Magie des Arcanes (Feu)', 'Sorcier, Niveau 1', 'Soldat, Niveau 1']);
  });

  it('la fiche de l’entrée tenue se lit à côté : profil, Niveau de carrière, modèle', () => {
    const racine = page();
    const [profils, niveaux, modeles] = arbreDesPnj().groupes!;
    const premiereDe = (b: NonNullable<typeof profils.groupes>[number]): { cle: string; nom: string } => b.entrees?.[0] ?? premiereDe(b.groupes![0]);
    for (const { cle, nom } of [profils, niveaux, modeles].map(premiereDe)) {
      taper(racine, nom);
      const ligne = racine.querySelector(`.deroulant [data-k="${cle}"]`)!;
      ligne.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
      ligne.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
      const fiche = racine.querySelector('.fiche-de-liste')!.textContent!;
      const { id: source, spec: id } = parseRefKey(cle);
      expect(fiche, cle).toContain(id !== undefined && source !== 'profil' ? entreeDe('careers', id, cat)!.label : nom);
      if (id !== undefined && source !== 'profil') expect(fiche, cle).toContain(niveauxDeLaCarriere(id)[Number(source) - 1].label);
    }
  });

  it('un modèle pris au clavier, puis appliqué au Niveau 2, a la fiche que l’onglet Origine donne d’un seul geste', () => {
    const modele = aidesDeCreation().find((a) => a.sorte === 'modele')!;
    const racine = page();
    taper(racine, `${modele.label} modeles`);
    expect(premier(racine).dataset.k).toBe(cleDAide(modele));
    entree(racine);
    const niveau1 = enCours();
    montreLaFiche(racine, niveau1.entite);
    expect(niveau1.notes).toContain(modele.label);
    choisir(racine, 'niveauDAide', '2');
    presser(racine, 'appliquerAide');
    const pris = enCours();
    expect(pris.entite.statblock!.char).not.toEqual(niveau1.entite.statblock!.char);

    const parLaBase = page();
    choisir(parLaBase, 'profil', pris.entite.creature!.id);
    choisir(parLaBase, 'aide', cleDAide(modele));
    choisir(parLaBase, 'niveauDAide', '2');
    presser(parLaBase, 'appliquerAide');
    const { statblock, inventaire, combat } = enCours().entite;
    expect([pris.entite.statblock, pris.entite.inventaire, pris.entite.combat, pris.notes]).toEqual([statblock, inventaire, combat, enCours().notes]);
  });

  it('un profil d’une espèce reçoit un nom et un sexe tirés ; un profil sans espèce et un individu nommé gardent leur libellé', () => {
    const racine = page();
    const profils = profilsDuBestiaire().map((p) => ({ ...p, ent: personnageDuProfil(p.id) }));
    const anonyme = profils.find((p) => especesDuProfil(p.ent).length && !ficheDIndividuNomme(p.ent))!;
    const nomme = profils.find((p) => especesDuProfil(p.ent).length && ficheDIndividuNomme(p.ent))!;
    const bete = profils.find((p) => !especesDuProfil(p.ent).length)!;
    const prendre = (id: string) => {
      choisir(racine, 'quelPnj', `profil|${id}`);
      return { nom: nomMontre(racine), sexe: enCours().entite.appearance?.sex };
    };
    const tire = prendre(anonyme.id);
    expect([tire.nom === anonyme.label, ['M', 'F'].includes(tire.sexe!)]).toEqual([false, true]);
    for (const p of [nomme, bete]) expect(prendre(p.id)).toEqual({ nom: p.label, sexe: undefined });
  });

  it('« sorcière du feu » trouve la carrière de Sorcier de ce domaine', () => {
    const racine = page();
    taper(racine, 'sorcière du feu');
    expect(premier(racine).textContent).toMatch(/Sorcier, .*\(Feu\)/);
  });

  it('une carrière d’un livre non traduit n’en montre pas le texte anglais', () => {
    const anglais = entreesDuCodex('books').filter((b) => entreeDe('books', b.id, cat)?.langue === 'VO').map((b) => b.sub);
    const { id } = entreesDuCodex('careers').find((c) => c.desc && anglais.includes(c.source?.book))!;
    expect(ficheDuCodex('careers', id)!.texte).toBeUndefined();
  });

  it('« Mes personnages » se filtre sans accents, d’un côté comme de l’autre', () => {
    const racine = page();
    choisir(racine, 'nom', 'Prêtre Ælfric');
    garderEnTroupe(racine, 7);
    garder(racine);
    presser(racine, 'choisirPlusieurs');
    for (const [mot, n] of [['pretre', 1], ['PRÊTRE aelfric', 1], ['licorne', 0]] as const) {
      const recherche = racine.querySelector<HTMLInputElement>('[data-a="recherche"]')!;
      recherche.value = mot;
      recherche.dispatchEvent(new Event('input', { bubbles: true }));
      expect(racine.querySelectorAll('[data-a="choisir"]').length, mot).toBe(n);
    }
  });
});
