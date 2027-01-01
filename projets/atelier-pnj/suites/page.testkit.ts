/** Le pilotage de la page de l'atelier sous jsdom, partagé par ses suites : la page démarrée sur un stockage, ses gestes
 *  comme à la main, l'entité qu'elle garde, la preuve qu'elle montre la fiche que rend le noyau pour une entité, et une
 *  rencontre composée par la porte de l'édition. MyEdO/game#5705, MyEdO/game#6549 */
import { sansInsecables, texteDe } from '../../../src/lib/insecables.testkit';
import { expect } from 'vitest';
import { stockageWeb } from '../../../src/hote/stockageWeb';
import { tableTotale } from '../../../src/lib/tableTotale';
import { valeurOuTiret } from '../../../src/lib/valeurOuTiret';
import { emptyNarratif, fautesDeLEntite, ficheDuCombattant, ficheEditee, type FicheDuPorteur, type SceneEntity } from '../../../src/noyau';
import type { ListeDAtelier as Branche } from '../../../hotes/pions/pageDAtelier';
import { jouerDansLEdition } from '../../../src/hote/editeur/gestes';
import { catalogue, editionDeLaRencontre, personnageDuProfil, profilsDuBestiaire, sceneEditee } from '../atelier';
import { CLE_DU_STOCKAGE, chargerLePnjEnCours, garderLePnjEnCours, rencontreNeuve, type PnjGarde, type RencontreGardee, type CampDeLAtelier } from '../mesPnj';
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
  history.replaceState(null, '');
  if (document_ !== undefined) stockage().setItem(CLE_DU_STOCKAGE, document_);
  return recharger(tirer);
}

/** La même page, laissée sur un personnage neuf du premier profil du bestiaire, non gardé, comme un rechargement le
 *  rouvre. */
export function page(document_?: string, tirer: () => number = () => GRAINE): HTMLElement {
  stockage().clear();
  history.replaceState(null, '');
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
/** Coche ou décoche la case `a` (sa clé `k`), dans son dialogue s'il en a un. */
export function cocher(racine: HTMLElement, a: string, oui: boolean, k?: string): void {
  ouvrirSonDialogue(racine, a);
  const el = trouver(racine, () => racine.querySelector<HTMLInputElement>(`[data-a="${a}"]${k ? `[data-k="${k}"]` : ''}`));
  el.checked = oui;
  el.dispatchEvent(new Event('change', { bubbles: true }));
}
/** Le dialogue qui porte chaque geste de fichier ou de sortie, à ouvrir d'abord. */
const DIALOGUE_DU_GESTE: Readonly<Record<string, string>> = {
  importerFichier: 'fichiersEtTheme', exporterTout: 'fichiersEtTheme', theme: 'fichiersEtTheme',
  imprimer: 'sortirLaFiche', copier: 'sortirLaFiche', exporterLaFiche: 'sortirLaFiche', exporterPourFoundry: 'sortirLaFiche',
  apparenceDansLEncadre: 'sortirLaFiche', notesDansLEncadre: 'sortirLaFiche', bourseDansLEncadre: 'sortirLaFiche', descriptionDe: 'sortirLaFiche', longueur: 'sortirLaFiche',
};
/** Ouvre le dialogue qui porte le geste `a`, si un autre ne l'est déjà. */
function ouvrirSonDialogue(racine: HTMLElement, a: string): void {
  if (a in DIALOGUE_DU_GESTE && !racine.querySelector('[role="dialog"]')) presser(racine, DIALOGUE_DU_GESTE[a]);
}
/** Presse le bouton `a` (sa clé `k`), dans son dialogue s'il en a un. */
export function presser(racine: HTMLElement, a: string, k?: string): void {
  ouvrirSonDialogue(racine, a);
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
export function rencontreComposee(nom: string, poses: readonly (readonly [SceneEntity, CampDeLAtelier])[]): RencontreGardee {
  const r = rencontreNeuve(nom);
  let s = editionDeLaRencontre(nom, r.scene);
  const jouer = (edition: object) => { s = jouerDansLEdition(s, { edition }); };
  const rangs: Record<CampDeLAtelier, number> = { ennemis: 0, groupe: 0 };
  poses.forEach(([entite, camp]) => {
    const c = { x: rangs[camp]++, y: camp === 'ennemis' ? 0 : r.scene.dimensions.h - 1 };
    const point = { case: c, f: c };
    jouer({ geste: 'appui', point });
    jouer({ geste: 'relache', point });
    jouer({ geste: 'coller', entite });
    jouer({ geste: 'membre', patch: { rencontre: r.combat, enrole: true } });
    if (camp === 'groupe') jouer({ geste: 'membre', patch: { rencontre: r.combat, camp: 'groupe' } });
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
  return ficheDuCombattant(c!, () => undefined);
}

/** `ent` au nom que le noyau lui donne (`nomDEntite`), que la page fixe en le gardant. MyEdO/game#5815 */
export const auNomDuNoyau = (ent: SceneEntity): SceneEntity => ({ ...ent, label: ficheDuNoyau(ent).nom });

/** Le nom que la page donne au personnage ouvert, sur sa fiche comme sur ses réglages. */
export const nomMontre = (racine: HTMLElement): string | null | undefined => racine.querySelector('.gs-personnages header h1')?.textContent;

/** Lit la fiche du personnage ouvert par `lire`, puis rend la page à l'onglet de ses réglages où elle était. */
function surLaFiche<T>(racine: HTMLElement, lire: () => T): T {
  const enReglages = !!racine.querySelector('.vue [data-a="terminer"]');
  if (enReglages) presser(racine, 'terminer');
  const lu = lire();
  if (enReglages) presser(racine, 'modifier');
  return lu;
}
/** La fiche telle que « Imprimer… » la montre, hors de la page. */
export const papier = (racine: HTMLElement): Element => surLaFiche(racine, () => {
  presser(racine, 'sortirLaFiche');
  const montre = racine.querySelector('[role="dialog"] .papier')!.cloneNode(true) as Element;
  presser(racine, 'fermerDialogue');
  return montre;
});
/** Chaque page de la fiche du personnage ouvert, par son onglet. */
export const pagesDeLaFiche = (racine: HTMLElement): Record<string, Element> => surLaFiche(racine, () => tableTotale(
  [...racine.querySelectorAll<HTMLElement>('[data-onglet-de-fiche]')].map((o) => o.dataset.ongletDeFiche!), (o) => {
    racine.querySelector<HTMLElement>(`[data-onglet-de-fiche="${o}"]`)!.click();
    return racine.querySelector('.gs-lecture')!.cloneNode(true) as Element;
  },
));

/** Les Traits que disent déjà les armes et l'armure du personnage. */
const TRAITS_D_EQUIPEMENT = ['arme', 'a-distance', 'armure'];
/** La page montre la fiche que rend le noyau pour `ent`, onglet par onglet. */
export function montreLaFiche(racine: HTMLElement, ent: SceneEntity): void {
  const f = ficheDuNoyau(ent);
  const { combat, possessions, sorts } = pagesDeLaFiche(racine);
  const de = (page: Element | undefined, sel: string) => [...page?.querySelectorAll(sel) ?? []];
  const seul = (el: Element | null) => { const lu = el?.cloneNode(true) as Element | undefined; lu?.querySelectorAll('em, small').forEach((x) => x.remove()); return texteDe(lu ?? null)?.trim(); };
  const noms = (liste: readonly { libelle: string }[]) => liste.map((x) => sansInsecables(x.libelle));
  expect([nomMontre(racine), racine.querySelector('.gs-personnages .fautes')]).toEqual([f.nom, null]);
  const scores = de(combat, '.gs-scores > *').map(seul), reserves = scores.splice(1 + f.caracteristiques.length);
  expect(scores).toEqual([String(f.mouvement), ...f.caracteristiques.map((x) => valeurOuTiret(x.valeur))]);
  expect(reserves.every((x) => x === '0') && reserves.length, 'des réserves de Points toutes vides').toBeFalsy();
  expect(texteDe(combat.querySelector('.gs-mesure em'))).toBe(`${f.blessures[0]} / ${f.blessures[1]}`);
  expect(de(combat, '.gs-tuiles .gs-tuile').map((l) => [texteDe(l.querySelector('b')), seul(l.querySelector('b')!.parentElement!.nextElementSibling)]), 'chaque attaque et son Test').toEqual(f.armes.map((a) => [sansInsecables(a.libelle), String(a.valeur)]));
  // Une chose lue dit son nom, puis sa spécialité dans sa précision, avant sa Caractéristique.
  const entiere = (nom: string | undefined, specialite: string | undefined) => (specialite ? `${nom} (${specialite})` : nom);
  const precision = (l: Element) => texteDe(l.querySelector('small'))?.split(' · ') ?? [];
  expect(de(combat, '[data-id^="competence/"]').map((l) => `${entiere(texteDe(l.querySelector('b')), precision(l).slice(0, -1).join(' · '))} ${texteDe(l.querySelector('em'))}`).sort()).toEqual(f.competences.map((c) => sansInsecables(`${c.libelle} ${c.valeur}`)).sort());
  const qualites = de(combat, ':is([data-id^="talent/"], [data-id^="trait/"], [data-id^="mutation/"])').map((l) => entiere(texteDe(l.querySelector('b')), precision(l)[0]));
  expect(new Set(qualites).size, 'chacun une fois').toBe(qualites.length);
  const tus = noms([...f.talents, ...f.traits, ...f.mutations]).filter((n) => !qualites.includes(n));
  const nus = !f.possessions.some((p) => p.etat?.sorte === 'portee');
  expect(nus ? tus.filter((n) => n.startsWith('Armure')) : [], 'une armure naturelle que rien ne dit').toEqual([]);
  expect(tus, 'un Talent, un Trait ou une mutation que la fiche tait').toEqual(noms(f.traits.filter((x) => TRAITS_D_EQUIPEMENT.includes(x.renvoi?.id ?? ''))).filter((n) => tus.includes(n)));
  // Une pièce d'armure dit sa précision à part, sans parenthèses.
  const serre = (texte: string | undefined) => texte?.replace(/[\s()]+/g, '');
  for (const n of [...noms(f.possessions), ...f.mentions.map((m) => sansInsecables(m.titre))]) expect(serre(texteDe(possessions)), n).toContain(serre(n));
  expect(!!sorts).toBe(f.sorts.length + f.prieres.length > 0);
  for (const n of noms([...f.sorts, ...f.prieres])) expect(texteDe(sorts)).toContain(n);
}
