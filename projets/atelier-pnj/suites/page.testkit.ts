/** Le pilotage de la page de l'atelier sous jsdom, partagé par ses suites : la page démarrée sur un stockage, ses gestes
 *  comme à la main, l'entité qu'elle garde, et la preuve qu'elle montre la fiche que rend le noyau pour une entité.
 *  MyEdO/game#5705 */
import { expect } from 'vitest';
import { composerLeJeu } from '../../../src/hote/catalogue';
import { stockageWeb } from '../../../src/hote/stockageWeb';
import { emptyNarratif, fautesDeLEntite, ficheDuCombattant, ficheEditee, type FicheDuPorteur, type SceneEntity } from '../../../src/noyau';
import type { Branche } from '../../../hotes/kit/saisies';
import { CLE_DU_STOCKAGE, type PnjGarde } from '../mesPnj';
import { demarrer } from '../page';

export const cat = composerLeJeu({ regles: {} });
export const POS = { x: 0, y: 0 };
/** La graine que la page tire pour chaque rencontre lancée. */
export const GRAINE = 1;

/** Le stockage du navigateur de la page (`stockageWeb`). */
const stockage = (): Storage => stockageWeb('localStorage')!;

/** La page démarrée sur un stockage qui porte `document`, ou vide, chaque graine tirée par `tirer` (`GRAINE`). */
export function page(document_?: string, tirer: () => number = () => GRAINE): HTMLElement {
  stockage().clear();
  if (document_ !== undefined) stockage().setItem(CLE_DU_STOCKAGE, document_);
  const racine = document.createElement('main');
  document.body.replaceChildren(racine);
  demarrer(racine, tirer);
  return racine;
}

/** Le premier élément que `chercher` trouve sur la page, sous l'onglet courant ou, comme à la main, sous l'onglet de la
 *  saisie qui le montre. MyEdO/game#5814 */
function trouver<T extends Element>(racine: HTMLElement, chercher: () => T | null | undefined): T {
  const vu = chercher();
  if (vu) return vu;
  for (const k of [...racine.querySelectorAll<HTMLElement>('.onglets button[data-a="onglet"]')].map((b) => b.dataset.k!)) {
    racine.querySelector<HTMLElement>(`.onglets button[data-a="onglet"][data-k="${k}"]`)!.click();
    const el = chercher();
    if (el) return el;
  }
  throw new Error('introuvable sous chaque onglet');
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
/** Presse le bouton `a` (sa clé `k`). */
export function presser(racine: HTMLElement, a: string, k?: string): void {
  trouver(racine, () => racine.querySelector<HTMLElement>(`button[data-a="${a}"]${k ? `[data-k="${k}"]` : ''}`)).click();
}
/** Les PNJ du document gardé au stockage. */
export const gardes = (): PnjGarde[] => JSON.parse(stockage().getItem(CLE_DU_STOCKAGE)!).pnj;
/** L'entité que la page a écrite : celle qu'elle garde. */
export function ecrite(racine: HTMLElement): SceneEntity {
  presser(racine, 'garder');
  const tous = gardes();
  return tous[tous.length - 1].entite;
}

/** La fiche que rend le noyau pour `ent`. */
export function ficheDuNoyau(ent: SceneEntity): FicheDuPorteur {
  const c = ficheEditee(ent, emptyNarratif(), cat);
  expect(c, `fiche de ${JSON.stringify(ent)} : ${JSON.stringify(fautesDeLEntite(ent, cat))}`).toBeDefined();
  return ficheDuCombattant(c!, () => undefined)!;
}

/** `ent` au nom que le noyau lui donne (`nomDEntite`), que la page fixe en le gardant. MyEdO/game#5815 */
export const auNomDuNoyau = (ent: SceneEntity): SceneEntity => ({ ...ent, label: ficheDuNoyau(ent).nom });

/** Ce que chaque section de la fiche `f` nomme, et la valeur chiffrée de ses entrées qui en ont une. */
const attendu = (f: FicheDuPorteur): Record<string, { noms: string[]; valeurs?: string[] }> => ({
  attaques: { noms: f.armes.map((a) => a.libelle), valeurs: f.armes.map((a) => String(a.valeur)) },
  armure: { noms: f.armure.map((a) => a.localisation.nom), valeurs: f.armure.map((a) => String(a.pa)) },
  traits: { noms: f.traits.map((x) => x.libelle) },
  mutations: { noms: f.mutations.map((x) => x.libelle) },
  competences: { noms: f.competences.map((c) => c.libelle), valeurs: f.competences.map((c) => String(c.valeur)) },
  talents: { noms: f.talents.map((x) => x.libelle) },
  sorts: { noms: f.sorts.map((x) => x.libelle) },
  prieres: { noms: f.prieres.map((x) => x.libelle) },
  possessions: { noms: [...f.possessions.map((p) => p.libelle), ...f.mentions.map((m) => m.titre)] },
});

/** La page montre la fiche que rend le noyau pour `ent`, section par section. */
export function montreLaFiche(racine: HTMLElement, ent: SceneEntity): void {
  const f = ficheDuNoyau(ent);
  const fiche = racine.querySelector('.atelier-corps .fiche')!;
  expect(fiche.querySelector('.fautes')).toBeNull();
  expect(fiche.querySelector('[data-primitive="nom"]')!.textContent).toBe(f.nom);
  expect([...fiche.querySelectorAll('.profil td')].map((td) => td.textContent))
    .toEqual([f.mouvement, ...f.caracteristiques.map((x) => x.valeur), f.blessures[1]].map(String));
  expect([...fiche.querySelectorAll('[data-section="bourse"] .piece')].map((p) => `${p.className}:${p.textContent}`))
    .toEqual(([['or', f.bourse.gold], ['argent', f.bourse.silver], ['cuivre', f.bourse.brass]] as const).filter(([, n]) => n > 0).map(([s, n]) => `piece ${s}:${n}`).concat(f.bourse.gold + f.bourse.silver + f.bourse.brass ? [] : ['piece cuivre:0']));
  const sections = attendu(f);
  expect([...fiche.querySelectorAll<HTMLElement>('section[data-section]')].map((s) => s.dataset.section)).toEqual(Object.keys(sections).filter((k) => sections[k].noms.length));
  for (const [cle, { noms, valeurs }] of Object.entries(sections)) {
    const lignes = [...fiche.querySelectorAll(`[data-section="${cle}"] [data-primitive="ligneDeListe"]`)];
    const nomDe = (l: Element) => (l.querySelector('.n > span') ?? l.querySelector('.n'))!.textContent;
    expect(lignes.map(nomDe), cle).toEqual(noms);
    if (valeurs) expect(lignes.slice(0, valeurs.length).map((l) => l.querySelector('[data-primitive="etiquette"]')?.textContent), cle).toEqual(valeurs);
  }
}
