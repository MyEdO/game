/** Le pilotage de la page de l'atelier sous jsdom, partagé par ses suites : la page démarrée sur un stockage, ses gestes
 *  comme à la main, l'entité qu'elle garde, la preuve qu'elle montre la fiche que rend le noyau pour une entité, et une
 *  rencontre composée par la porte de l'édition. MyEdO/game#5705, MyEdO/game#6549 */
import { texteDe } from '../../../src/lib/insecables.testkit';
import { expect } from 'vitest';
import { stockageWeb } from '../../../src/hote/stockageWeb';
import { emptyNarratif, fautesDeLEntite, ficheDuCombattant, ficheEditee, type FicheDuPorteur, type SceneEntity } from '../../../src/noyau';
import type { ListeDAtelier as Branche } from '../../../hotes/pions/pageDAtelier';
import { jouerDansLEdition } from '../../../src/hote/editeur/gestes';
import { bonusDEndurance, catalogue, editionDeLaRencontre, personnageDuProfil, profilsDuBestiaire, sceneEditee, type Equipe } from '../atelier';
import { piecesDArmure } from '../listes';
import { CLE_DU_STOCKAGE, chargerLePnjEnCours, garderLePnjEnCours, rencontreNeuve, type PnjGarde, type RencontreGardee } from '../mesPnj';
import { demarrer } from '../page';

/** Le catalogue de l'atelier, celui que lit sa page. */
export const cat = catalogue();
export const POS = { x: 0, y: 0 };
/** La graine que la page tire pour chaque rencontre lancée. */
export const GRAINE = 1;

/** Le stockage du navigateur de la page (`stockageWeb`). */
const stockage = (): Storage => stockageWeb('localStorage')!;

/** La page démarrée sur un stockage qui porte `document`, ou vide, chaque graine tirée par `tirer` (`GRAINE`), rien
 *  d'ouvert. MyEdO/game#7507 */
export function pageSansPersonnage(document_?: string, tirer: () => number = () => GRAINE): HTMLElement {
  stockage().clear();
  if (document_ !== undefined) stockage().setItem(CLE_DU_STOCKAGE, document_);
  return recharger(tirer);
}

/** La même page, laissée sur un personnage neuf du premier profil du bestiaire, non gardé, comme un rechargement le
 *  rouvre. */
export function page(document_?: string, tirer: () => number = () => GRAINE): HTMLElement {
  stockage().clear();
  if (document_ !== undefined) stockage().setItem(CLE_DU_STOCKAGE, document_);
  garderLePnjEnCours({ entite: personnageDuProfil(profilsDuBestiaire()[0].id, 'pnj-0') });
  return recharger(tirer);
}

/** La page redémarrée sur le stockage tel que la précédente l'a laissé, comme un rechargement du navigateur
 *  (MyEdO/game#5817). */
export function recharger(tirer: () => number = () => GRAINE): HTMLElement {
  const racine = document.createElement('main');
  document.body.replaceChildren(racine);
  demarrer(racine, tirer);
  return racine;
}

/** Le premier élément que `chercher` trouve sur la page : dans la vue courante ou, comme à la main, chez le personnage ouvert, parmi tous, ou sous
 *  l'onglet de ses réglages qui le montre. MyEdO/game#5814, MyEdO/game#7507, MyEdO/game#7945 */
function trouver<T extends Element>(racine: HTMLElement, chercher: () => T | null | undefined): T {
  const bouton = (a: string) => racine.querySelector<HTMLElement>(`.vue button[data-a="${a}"]`);
  const ouvert = () => racine.querySelector<HTMLElement>('.gs-galerie [aria-current="true"]');
  for (const aller of [() => null, () => bouton('terminer'), () => bouton('liste'), () => bouton('finirDeChoisir'), ouvert, () => bouton('modifier')]) {
    aller()?.click();
    const el = chercher();
    if (el) return el;
  }
  for (const k of [...racine.querySelectorAll<HTMLElement>('.gs-onglets button[data-a="onglet"]')].map((b) => b.dataset.k!)) {
    racine.querySelector<HTMLElement>(`.gs-onglets button[data-a="onglet"][data-k="${k}"]`)?.click();
    const el = chercher();
    if (el) return el;
  }
  throw new Error('introuvable dans la page et sous chaque onglet des réglages');
}

/** La liste à choisir de geste `a` (de la sorte `sorte`), sa `rang`-ième. */
const listeDe = (racine: HTMLElement, a: string, rang: number, sorte?: string) => [...racine.querySelectorAll<HTMLElement>('.liste-a-choisir')]
  .filter((l) => l.dataset.attrs!.includes(`data-a="${a}"`) && (!sorte || l.dataset.attrs!.includes(`data-sorte="${sorte}"`)))[rang];
/** Les entrées de l'arbre `b` d'une liste à choisir, dans l'ordre. */
const entreesDe = (b: Branche): { cle: string; nom: string }[] => [...(b.groupes ?? []).flatMap(entreesDe), ...(b.entrees ?? [])];

/** Les clés qu'offre la liste à choisir de geste `a` (de la sorte `sorte`). */
export const cles = (racine: HTMLElement, a: string, sorte?: string): string[] =>
  entreesDe(JSON.parse(trouver(racine, () => listeDe(racine, a, 0, sorte)).dataset.arbre!) as Branche).map((x) => x.cle);

/** Choisit `valeur` dans le champ `a` de la page (sa `rang`-ième, de la sorte `sorte`), comme à la main : une liste à
 *  choisir filtrée par son nom puis son entrée cliquée, une clé hors de sa liste choisie par son bouton ; un champ saisi
 *  et quitté. */
export function choisir(racine: HTMLElement, a: string, valeur: string, { rang = 0, sorte }: { rang?: number; sorte?: string } = {}): void {
  const el = trouver(racine, () => listeDe(racine, a, rang, sorte) ?? racine.querySelectorAll<HTMLInputElement>(`[data-a="${a}"]`)[rang]);
  if (!el.matches('.liste-a-choisir')) {
    (el as HTMLInputElement).value = valeur;
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return;
  }
  const nom = entreesDe(JSON.parse((el as HTMLElement).dataset.arbre!) as Branche).find((x) => x.cle === valeur)?.nom;
  if (nom === undefined) {
    el.insertAdjacentHTML('beforeend', `<button type="button" hidden ${(el as HTMLElement).dataset.attrs} data-k="${valeur}"></button>`);
    return (el.lastElementChild as HTMLElement).click();
  }
  const champ = el.querySelector<HTMLInputElement>('[data-filtre]')!;
  champ.focus();
  champ.value = nom;
  champ.dispatchEvent(new Event('input', { bubbles: true }));
  el.querySelector<HTMLElement>(`.deroulant button[data-k="${valeur}"]`)!.click();
}
/** Coche ou décoche la case `a`. */
export function cocher(racine: HTMLElement, a: string, oui: boolean): void {
  const el = trouver(racine, () => racine.querySelector<HTMLInputElement>(`[data-a="${a}"]`));
  el.checked = oui;
  el.dispatchEvent(new Event('change', { bubbles: true }));
}
/** Le dialogue qui porte chaque geste de fichier ou de sortie, à ouvrir d'abord. */
const DIALOGUE_DU_GESTE: Readonly<Record<string, string>> = {
  importerFichier: 'fichiersEtTheme', convertirFichier: 'fichiersEtTheme', exporterTout: 'fichiersEtTheme', theme: 'fichiersEtTheme',
  imprimer: 'sortirLaFiche', copierTexte: 'sortirLaFiche', copierMarkdown: 'sortirLaFiche', copierPourWord: 'sortirLaFiche', exporterPourFoundry: 'sortirLaFiche',
};
/** Presse le bouton `a` (sa clé `k`), dans son dialogue s'il en a un. */
export function presser(racine: HTMLElement, a: string, k?: string): void {
  if (a in DIALOGUE_DU_GESTE && !racine.querySelector('[role="dialog"]')) presser(racine, DIALOGUE_DU_GESTE[a]);
  trouver(racine, () => racine.querySelector<HTMLElement>(`:is(button, [role="button"])[data-a="${a}"]${k ? `[data-k="${k}"]` : ''}`)).click();
}
/** Garde le PNJ affiché en troupe de `nombre` par son dialogue (MyEdO/game#5817), « Noms différents » et « Profils variés »
 *  tels que `options` les dit, d'office cochés. */
export function garderEnTroupe(racine: HTMLElement, nombre: number, { nomsDifferents = true, varies = true } = {}): void {
  presser(racine, 'troupe');
  choisir(racine, 'troupeNombre', String(nombre));
  cocher(racine, 'troupeNoms', nomsDifferents);
  cocher(racine, 'troupeVaries', varies);
  presser(racine, 'garderLaTroupe');
}
/** Les PNJ du document gardé au stockage. */
export const gardes = (): PnjGarde[] => JSON.parse(stockage().getItem(CLE_DU_STOCKAGE)!)?.pnj ?? [];
/** Garde le personnage ouvert : « Garder » s'il est neuf ; gardé, il s'enregistre seul. */
export function garder(racine: HTMLElement): void {
  if (!gardes().some((p) => p.entite.id === chargerLePnjEnCours().pnj!.entite.id)) presser(racine, 'garder');
}
/** Ouvre le personnage gardé de rang `rang` par sa ligne de Mes personnages. */
export function ouvrir(racine: HTMLElement, rang = 0): void {
  trouver(racine, () => racine.querySelector<HTMLElement>(`.gs-galerie [data-a="ouvrir"][data-i="${rang}"]`)).click();
}
/** Les personnages montrés, la page rendue à eux tous. */
export function galerie(racine: HTMLElement): HTMLElement[] {
  for (const a of ['terminer', 'liste']) racine.querySelector<HTMLElement>(`.vue button[data-a="${a}"]`)?.click();
  return [...racine.querySelectorAll<HTMLElement>('.gs-galerie > button')];
}
/** Les rencontres du document gardé au stockage. MyEdO/game#6549 */
export const rencontresGardees = (): RencontreGardee[] => JSON.parse(stockage().getItem(CLE_DU_STOCKAGE)!).rencontres;

/** La rencontre neuve `nom` (`rencontreNeuve`) composée par la porte de l'édition (`jouerDansLEdition`) : chacune des
 *  `poses` collée sur sa case de l'arène, les ennemis sur la rangée du nord, les alliés sur la rangée du sud,
 *  et enrôlée à son camp (`membre`). MyEdO/game#6549 */
export function rencontreComposee(nom: string, poses: readonly (readonly [SceneEntity, Equipe])[]): RencontreGardee {
  const r = rencontreNeuve(nom);
  let s = editionDeLaRencontre(nom, r.scene);
  const jouer = (edition: object) => { s = jouerDansLEdition(s, { edition }); };
  const rangs: Record<Equipe, number> = { ennemi: 0, allie: 0 };
  poses.forEach(([entite, camp]) => {
    const c = { x: rangs[camp]++, y: camp === 'ennemi' ? 0 : r.scene.dimensions.h - 1 };
    const point = { case: c, f: c };
    jouer({ geste: 'appui', point });
    jouer({ geste: 'relache', point });
    jouer({ geste: 'coller', entite });
    jouer({ geste: 'membre', patch: { rencontre: r.combat, enrole: true } });
    if (camp === 'allie') jouer({ geste: 'membre', patch: { rencontre: r.combat, camp: 'allie' } });
  });
  return { ...r, scene: sceneEditee(s) };
}
/** L'onglet ouvert des réglages, que nomme l'identité de leur corps ; aucun hors d'eux. */
export const ongletOuvert = (racine: HTMLElement): string | undefined => racine.querySelector<HTMLElement>('.gs-saisie .gs-corps')?.dataset.cle!.split(' ')[1];
/** L'entité que la page a écrite : celle du personnage ouvert, gardé, la page rendue à l'onglet où elle était. */
export function ecrite(racine: HTMLElement): SceneEntity {
  const onglet = ongletOuvert(racine);
  garder(racine);
  if (onglet && !racine.querySelector('[data-a="terminer"]')) presser(racine, 'modifier');
  const { id } = chargerLePnjEnCours().pnj!.entite;
  return gardes().find((p) => p.entite.id === id)!.entite;
}

/** La fiche que rend le noyau pour `ent`. */
export function ficheDuNoyau(ent: SceneEntity): FicheDuPorteur {
  const c = ficheEditee(ent, emptyNarratif(), catalogue());
  expect(c, `fiche de ${JSON.stringify(ent)} : ${JSON.stringify(fautesDeLEntite(ent, catalogue()))}`).toBeDefined();
  return ficheDuCombattant(c!, () => undefined)!;
}

/** `ent` au nom que le noyau lui donne (`nomDEntite`), que la page fixe en le gardant. MyEdO/game#5815 */
export const auNomDuNoyau = (ent: SceneEntity): SceneEntity => ({ ...ent, label: ficheDuNoyau(ent).nom });

const parNom = <T extends { libelle: string }>(liste: readonly T[]): T[] => [...liste].sort((a, b) => a.libelle.localeCompare(b.libelle, 'fr'));
/** Ce que chaque section de la fiche `f` de `ent` nomme, et la valeur chiffrée de ses entrées qui en ont une : l'armure
 *  par son Bonus d'Endurance, ses pièces portées et son Total (MyEdO/game#5817). */
const attendu = (f: FicheDuPorteur, ent: SceneEntity): Record<string, { noms: string[]; valeurs?: string[] }> => ({
  attaques: { noms: f.armes.map((a) => a.libelle) },
  armure: {
    noms: ['Bonus d’Endurance', ...piecesDArmure(f.possessions).map((a) => a.libelle), ...(f.armure.length ? ['Total'] : [])],
    valeurs: [String(bonusDEndurance(ent)), ...piecesDArmure(f.possessions).map((a) => `+${a.pa}`)],
  },
  traits: { noms: f.traits.map((x) => x.libelle) },
  mutations: { noms: f.mutations.map((x) => x.libelle) },
  competences: { noms: parNom(f.competences).map((c) => c.libelle), valeurs: parNom(f.competences).map((c) => String(c.valeur)) },
  talents: { noms: parNom(f.talents).map((x) => x.libelle) },
  possessions: { noms: [...f.possessions.map((p) => p.libelle), ...f.mentions.map((m) => m.titre)] },
});

/** La page montre la fiche que rend le noyau pour `ent`, section par section. */
export function montreLaFiche(racine: HTMLElement, ent: SceneEntity): void {
  const f = ficheDuNoyau(ent);
  const fiche = racine.querySelector('.gs-sa-fiche .fiche')!;
  expect(fiche.querySelector('.fautes')).toBeNull();
  expect(fiche.querySelector('[data-primitive="nom"]')!.textContent).toBe(f.nom);
  expect([...fiche.querySelectorAll('.profil td')].map((td) => td.textContent))
    .toEqual([f.mouvement, ...f.caracteristiques.map((x) => x.valeur), f.blessures[1]].map(String));
  if (fiche.querySelector('[data-section="bourse"]')) {
    expect([...fiche.querySelectorAll('[data-section="bourse"] .monnaie')].map((p) => `${p.className}:${p.textContent}`))
      .toEqual(([['or', f.bourse.gold], ['argent', f.bourse.silver], ['cuivre', f.bourse.brass]] as const).filter(([, n]) => n > 0).map(([s, n]) => `monnaie ${s}:${n}`).concat(f.bourse.gold + f.bourse.silver + f.bourse.brass ? [] : ['monnaie cuivre:0']));
  }
  const sections = attendu(f, ent);
  expect([...fiche.querySelectorAll('[data-section="attaques"] [data-primitive="ligneDeListe"]')].map((l) => texteDe(l)?.match(/Test (\d+)/)?.[1]), 'Test de chaque attaque').toEqual(f.armes.map((a) => String(a.valeur)));
  const groupees = { sorts: f.sorts, prieres: f.prieres };
  expect([...fiche.querySelectorAll<HTMLElement>('section[data-section]')].map((s) => s.dataset.section)).toEqual([...(f.chargeSurLAgilite || f.chargeSurLeMouvement ? ['charge'] : []), ...['attaques', 'armure', 'traits', 'mutations', 'competences', 'talents', 'sorts', 'prieres', 'possessions']
    .filter((k) => (k in groupees ? groupees[k as keyof typeof groupees].length : sections[k].noms.length))]);
  for (const [cle, liste] of Object.entries(groupees)) {
    expect([...fiche.querySelectorAll(`[data-section="${cle}"] .groupe-de-termes [data-renvoi]`)].map(texteDe).sort(), cle).toEqual(liste.map((x) => x.libelle).sort());
  }
  for (const [cle, { noms, valeurs }] of Object.entries(sections)) {
    const lignes = [...fiche.querySelectorAll(`[data-section="${cle}"] [data-primitive="ligneDeListe"]`)];
    const nomDe = (l: Element) => texteDe(l.querySelector('.n > span') ?? l.querySelector('.n'));
    expect(lignes.map(nomDe), cle).toEqual(noms);
    if (valeurs) expect(lignes.slice(0, valeurs.length).map((l) => l.querySelector('[data-primitive="etiquette"]')?.textContent), cle).toEqual(valeurs);
  }
}
