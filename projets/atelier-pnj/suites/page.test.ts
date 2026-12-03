// @vitest-environment jsdom
/** La page de l'atelier écrit, à chaque geste, l'entité personnage du PNJ, et montre la fiche que rend le noyau pour
 *  elle (`ficheEditee` puis `ficheDuCombattant`), ou ses fautes (`fautesDeLEntite`) : dans chaque mode de création et
 *  pour chaque option ; Mes PNJ gardés, rechargés, une entité fautive écartée, un document v1 refusé, une troupe aux
 *  ids distincts, l'export réimporté à l'identique. MyEdO/game#5705 */
import { beforeEach, describe, expect, it } from 'vitest';
import { composerLeJeu } from '../../../src/hote/catalogue';
import {
  careersForSpecies,
  cheminLisible,
  emptyNarratif,
  entreeDe,
  especesOffertes,
  fautesDeLEntite,
  ficheDeHerosDuBrouillon,
  ficheDuCombattant,
  ficheEditee,
  fillDraftDefaults,
  listesDeSorts,
  newDraft,
  sortsImprimes,
  withCareer,
  withSpecies,
  type FicheDuPorteur,
  type SceneEntity,
} from '../../../src/noyau';
import { profilsDuBestiaire } from '../atelier';
import { CLE_DU_STOCKAGE, REFUS_DE_LA_VERSION_1 } from '../mesPnj';
import { demarrer } from '../page';

const cat = composerLeJeu({ regles: {} });
const POS = { x: 0, y: 0 };

/** La page démarrée sur un stockage qui porte `document`, ou vide. */
function page(document_?: string): HTMLElement {
  localStorage.clear();
  if (document_ !== undefined) localStorage.setItem(CLE_DU_STOCKAGE, document_);
  const racine = document.createElement('main');
  document.body.replaceChildren(racine);
  demarrer(racine);
  return racine;
}

/** Choisit `valeur` dans le champ `a` de la page, comme à la main. */
function choisir(racine: HTMLElement, a: string, valeur: string, rang = 0): void {
  const el = racine.querySelectorAll<HTMLSelectElement | HTMLInputElement>(`[data-a="${a}"]`)[rang];
  if (el instanceof HTMLSelectElement && ![...el.options].some((o) => o.value === valeur)) el.add(new Option(valeur, valeur));
  el.value = valeur;
  el.dispatchEvent(new Event('change', { bubbles: true }));
}
/** Coche ou décoche la case `a`. */
function cocher(racine: HTMLElement, a: string, oui: boolean): void {
  const el = racine.querySelector<HTMLInputElement>(`[data-a="${a}"]`)!;
  el.checked = oui;
  el.dispatchEvent(new Event('change', { bubbles: true }));
}
/** Presse le bouton `a` (sa clé `k`). */
function presser(racine: HTMLElement, a: string, k?: string): void {
  racine.querySelector<HTMLElement>(`button[data-a="${a}"]${k ? `[data-k="${k}"]` : ''}`)!.click();
}
/** Les PNJ du document gardé au stockage. */
const gardes = (): { entite: SceneEntity; notes?: string; rencontre?: string }[] => JSON.parse(localStorage.getItem(CLE_DU_STOCKAGE)!).pnj;
/** L'entité que la page a écrite : celle qu'elle garde. */
function ecrite(racine: HTMLElement): SceneEntity {
  presser(racine, 'garder');
  const tous = gardes();
  return tous[tous.length - 1].entite;
}

/** La fiche que rend le noyau pour `ent`. */
function ficheDuNoyau(ent: SceneEntity): FicheDuPorteur {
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
function montreLaFiche(racine: HTMLElement, ent: SceneEntity): void {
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

const profils = profilsDuBestiaire();
/** Un profil du bestiaire dont l'apparence désigne une espèce du catalogue ouverte à des carrières, et cette espèce. */
const [profilDEspece, especeDuProfil] = profils.flatMap((p) => {
  const cle = entreeDe('creatures', p.id, cat)?.appearance?.species;
  const sp = especesOffertes(newDraft(0)).find((s) => s.id === cle || s.refChar === cle);
  return sp && careersForSpecies(sp, false, cat).length > 1 ? [[p.id, sp] as const] : [];
})[0];
const [premiere, suivante] = careersForSpecies(especeDuProfil, false, cat);

beforeEach(() => localStorage.clear());

describe('la page de l’atelier écrit l’entité et montre la fiche du noyau', () => {
  it.each([profils[0], profils[Math.floor(profils.length / 2)], profils[profils.length - 1]].map((p) => [p.id]))('profil du bestiaire %s', (id) => {
    const racine = page();
    choisir(racine, 'profil', id);
    const ent: SceneEntity = { id: 'pnj-0', kind: 'personnage', pos: POS, creature: { id } };
    montreLaFiche(racine, ent);
    expect(ecrite(racine)).toEqual(ent);
  });

  it('montre les fautes d’un personnage hors schéma, et aucune fiche', () => {
    const racine = page();
    const id = `${profils[0].id}-hors-du-bestiaire`;
    choisir(racine, 'profil', id);
    const fautes = fautesDeLEntite({ id: 'pnj-0', kind: 'personnage', pos: POS, creature: { id } }, cat);
    expect(fautes.length).toBeGreaterThan(0);
    const fiche = racine.querySelector('.atelier-corps .fiche')!;
    expect([...fiche.querySelectorAll('.fautes li')].map((li) => li.textContent)).toEqual(fautes.map((x) => `${cheminLisible(x.lieu)} : ${x.message}`));
    expect(fiche.querySelector('[data-section]')).toBeNull();
  });

  it('PNJ de carrière : carrière de départ, Niveau, carrière suivante, menus des carrières de l’espèce', () => {
    const racine = page();
    choisir(racine, 'profil', profilDEspece);
    presser(racine, 'mode', 'carriere');
    choisir(racine, 'espece', especeDuProfil.id);
    const offertes = [...racine.querySelector<HTMLSelectElement>('[data-a="carriere"]')!.options].map((o) => o.value);
    expect(offertes).toEqual(careersForSpecies(especeDuProfil, false, cat).map((c) => c.id));
    choisir(racine, 'carriere', premiere.id);
    choisir(racine, 'niveau', '2');
    presser(racine, 'ajouterCarriere');
    choisir(racine, 'carriere', suivante.id, 1);
    const ent: SceneEntity = { id: 'pnj-0', kind: 'personnage', pos: POS, creature: { id: profilDEspece }, appearance: { species: especeDuProfil.id }, carrieres: { [premiere.id]: 2, [suivante.id]: 1 } };
    montreLaFiche(racine, ent);
    expect(ecrite(racine)).toEqual(ent);
    cocher(racine, 'ignorer', true);
    expect(racine.querySelector<HTMLSelectElement>('[data-a="carriere"]')!.options.length).toBe(careersForSpecies(especeDuProfil, true, cat).length);
  });

  it('façon PJ : la fiche du brouillon de création, re-tirée sur une graine neuve', () => {
    const racine = page();
    presser(racine, 'mode', 'heros');
    choisir(racine, 'espece', especeDuProfil.id);
    choisir(racine, 'carriere', premiere.id);
    const heros = (graine: number) => ficheDeHerosDuBrouillon(fillDraftDefaults(withCareer(withSpecies(newDraft(graine), especeDuProfil.id), premiere.id), 'presentation'), { [premiere.id]: 1 }, cat);
    const ent: SceneEntity = { id: 'pnj-0', kind: 'personnage', pos: POS, heros: heros(0) };
    montreLaFiche(racine, ent);
    expect(ecrite(racine)).toEqual(ent);
    presser(racine, 'retirer');
    const retire: SceneEntity = { id: 'pnj-1', kind: 'personnage', pos: POS, heros: heros(1) };
    montreLaFiche(racine, retire);
    expect(ecrite(racine)).toEqual(retire);
  });

  it('options : nom fixé, variation, mutation, possession, sorts d’un lanceur ; re-tirer change l’id', () => {
    const lanceur = profils.find((p) => {
      const c = ficheEditee({ id: 'pnj-0', kind: 'personnage', pos: POS, creature: { id: p.id } }, emptyNarratif(), cat);
      return c && !sortsImprimes(c.porteurDeFiche, cat) && listesDeSorts(c, cat).length;
    })!;
    const racine = page();
    choisir(racine, 'profil', lanceur.id);
    const sort = racine.querySelector<HTMLSelectElement>('[data-a="ajouterTenu"][data-sorte="sort"]')!.options[1].value;
    const mutation = racine.querySelector<HTMLSelectElement>('[data-a="ajouterTenu"][data-sorte="mutation"]')!.options[1].value;
    const possession = racine.querySelector<HTMLSelectElement>('[data-a="ajouterTenu"][data-sorte="possession"]')!.options[1].value;
    choisir(racine, 'ajouterTenu', sort, 0);
    choisir(racine, 'ajouterTenu', mutation, 1);
    choisir(racine, 'ajouterTenu', possession, 2);
    cocher(racine, 'variation', true);
    presser(racine, 'retirer');
    const anonyme: SceneEntity = { id: 'pnj-1', kind: 'personnage', pos: POS, creature: { id: lanceur.id }, combat: { spells: [sort], randomChars: true }, mutations: [mutation], inventaire: { [possession]: true } };
    montreLaFiche(racine, anonyme);
    expect(ecrite(racine)).toEqual(anonyme);
    choisir(racine, 'nom', 'Nom de test');
    montreLaFiche(racine, { ...anonyme, label: 'Nom de test' });
    expect(ecrite(racine)).toEqual({ ...anonyme, label: 'Nom de test' });
  });
});

describe('Mes PNJ', () => {
  it('garde, recharge du stockage, ouvre et supprime', () => {
    let racine = page();
    choisir(racine, 'profil', profils[1].id);
    choisir(racine, 'rencontre', 'Rencontre de test');
    choisir(racine, 'notes', 'Note de test');
    presser(racine, 'garder');
    const garde = gardes();
    racine = page(localStorage.getItem(CLE_DU_STOCKAGE)!);
    expect(gardes()).toEqual(garde);
    expect(racine.querySelector('.mes-pnj [data-rencontre="Rencontre de test"] .garde')).not.toBeNull();
    presser(racine, 'ouvrir');
    montreLaFiche(racine, garde[0].entite);
    expect(racine.querySelector<HTMLTextAreaElement>('[data-a="notes"]')!.value).toBe('Note de test');
    presser(racine, 'supprimer');
    expect(gardes()).toEqual([]);
  });

  it('écarte au chargement une entité fautive, et dit sa faute', () => {
    const bonne: SceneEntity = { id: 'a', kind: 'personnage', pos: POS, creature: { id: profils[0].id } };
    const fautive = { id: 'b', kind: 'personnage', pos: POS, creature: { id: `${profils[0].id}-hors-du-bestiaire` } };
    const racine = page(JSON.stringify({ format: 'atelier-des-pnj', version: 2, pnj: [{ entite: bonne }, { entite: fautive }] }));
    expect(racine.querySelectorAll('.mes-pnj .garde')).toHaveLength(1);
    const [faute] = fautesDeLEntite(fautive, cat);
    expect(racine.querySelector('.message[role="status"]')!.textContent).toBe(`PNJ 2 : ${cheminLisible(faute.lieu)} : ${faute.message}`);
  });

  it('garde une troupe de N entités aux ids distincts, variées, rangées dans sa rencontre', () => {
    const racine = page();
    choisir(racine, 'profil', profils[0].id);
    choisir(racine, 'rencontre', 'Embuscade de test');
    racine.querySelector<HTMLInputElement>('[data-a="nombre"]')!.value = '4';
    presser(racine, 'troupe');
    const troupe = gardes();
    expect(new Set(troupe.map((p) => p.entite.id)).size).toBe(4);
    for (const p of troupe) {
      expect(p.rencontre).toBe('Embuscade de test');
      expect(p.entite.combat?.randomChars).toBe(true);
    }
    expect(racine.querySelectorAll('.mes-pnj [data-rencontre="Embuscade de test"] .garde')).toHaveLength(4);
  });

  it('exporte le document, que l’import rend à l’identique ; refuse un document v1', async () => {
    let exporte = '';
    window.claude = { use: async () => ({ save: async ({ data }) => { exporte = data; } }) };
    let racine = page();
    choisir(racine, 'profil', profils[2].id);
    choisir(racine, 'rencontre', 'Rencontre de test');
    presser(racine, 'troupe');
    const avant = gardes();
    presser(racine, 'exporter');
    await expect.poll(() => exporte).not.toBe('');
    racine = page();
    const importer = async (texte: string) => {
      const input = racine.querySelector<HTMLInputElement>('[data-a="importer"]')!;
      Object.defineProperty(input, 'files', { value: [new File([texte], 'pnj.json')], configurable: true });
      input.dispatchEvent(new Event('change', { bubbles: true }));
      await expect.poll(() => racine.querySelector('.message[role="status"]')!.textContent).not.toBe('');
    };
    await importer(exporte);
    expect(gardes()).toEqual(avant);
    await importer(JSON.stringify({ format: 'atelier-des-pnj', version: 1, pnj: [] }));
    expect(racine.querySelector('.message[role="status"]')!.textContent).toBe(REFUS_DE_LA_VERSION_1);
    delete window.claude;
  });

  it('copie le texte et le Markdown de la fiche du noyau', async () => {
    const copies: string[] = [];
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t: string) => { copies.push(t); } }, configurable: true });
    const racine = page();
    choisir(racine, 'profil', profils[0].id);
    presser(racine, 'copierTexte');
    presser(racine, 'copierMarkdown');
    await expect.poll(() => copies.length).toBe(2);
    const f = ficheDuNoyau({ id: 'pnj-0', kind: 'personnage', pos: POS, creature: { id: profils[0].id } });
    expect(copies[0].split('\n')[0]).toBe(f.nom.toUpperCase());
    expect(copies[1].split('\n')[0]).toBe(`## ${f.nom}`);
    for (const c of copies) for (const x of f.caracteristiques) expect(c).toContain(`${x.valeur}`);
  });
});
