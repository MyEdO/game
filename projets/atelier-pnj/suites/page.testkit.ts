/** Le pilotage de la page de l'atelier sous jsdom, partagé par ses suites : la page démarrée sur un stockage, ses gestes
 *  comme à la main, l'entité qu'elle garde, et la preuve qu'elle montre la fiche que rend le noyau pour une entité.
 *  MyEdO/game#5705 */
import { expect } from 'vitest';
import { composerLeJeu } from '../../../src/hote/catalogue';
import { stockageWeb } from '../../../src/hote/stockageWeb';
import { emptyNarratif, fautesDeLEntite, ficheDuCombattant, ficheEditee, type FicheDuPorteur, type SceneEntity } from '../../../src/noyau';
import { CLE_DU_STOCKAGE } from '../mesPnj';
import { demarrer } from '../page';

export const cat = composerLeJeu({ regles: {} });
export const POS = { x: 0, y: 0 };
/** La graine que la page tire pour chaque rencontre lancée. */
export const GRAINE = 1;

/** Le stockage du navigateur de la page (`stockageWeb`). */
const stockage = (): Storage => stockageWeb('localStorage')!;

/** La page démarrée sur un stockage qui porte `document`, ou vide, chaque rencontre tirée à `GRAINE`. */
export function page(document_?: string): HTMLElement {
  stockage().clear();
  if (document_ !== undefined) stockage().setItem(CLE_DU_STOCKAGE, document_);
  const racine = document.createElement('main');
  document.body.replaceChildren(racine);
  demarrer(racine, () => GRAINE);
  return racine;
}

/** Choisit `valeur` dans le champ `a` de la page, comme à la main. */
export function choisir(racine: HTMLElement, a: string, valeur: string, rang = 0): void {
  const el = racine.querySelectorAll<HTMLSelectElement | HTMLInputElement>(`[data-a="${a}"]`)[rang];
  if (el instanceof HTMLSelectElement && ![...el.options].some((o) => o.value === valeur)) el.add(new Option(valeur, valeur));
  el.value = valeur;
  el.dispatchEvent(new Event('change', { bubbles: true }));
}
/** Coche ou décoche la case `a`. */
export function cocher(racine: HTMLElement, a: string, oui: boolean): void {
  const el = racine.querySelector<HTMLInputElement>(`[data-a="${a}"]`)!;
  el.checked = oui;
  el.dispatchEvent(new Event('change', { bubbles: true }));
}
/** Presse le bouton `a` (sa clé `k`). */
export function presser(racine: HTMLElement, a: string, k?: string): void {
  racine.querySelector<HTMLElement>(`button[data-a="${a}"]${k ? `[data-k="${k}"]` : ''}`)!.click();
}
/** Les PNJ du document gardé au stockage. */
export const gardes = (): { entite: SceneEntity; notes?: string; rencontre?: string }[] => JSON.parse(stockage().getItem(CLE_DU_STOCKAGE)!).pnj;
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
