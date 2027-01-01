// @vitest-environment jsdom
/** La page de l'atelier écrit, à chaque geste, l'entité personnage du PNJ, et montre la fiche que rend le noyau pour
 *  elle (`ficheEditee` puis `ficheDuCombattant`), ou ses fautes (`fautesDeLEntite`) : dans chaque mode de création et
 *  pour chaque option ; personnages gardés, rechargés, une entité fautive écartée, un document v1 refusé, une troupe aux
 *  ids distincts, l'export réimporté à l'identique. MyEdO/game#5705 */
import { careersForSpecies } from '../../../src/data/schemas/catalogue/carrieresAleatoires';
import { texteDe } from '../../../src/lib/insecables.testkit';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  emptyNarratif,
  entreeDe,
  especesOffertes,
  fauteLisible,
  fautesDeLEntite,
  ficheDeHerosDuBrouillon,
  ficheEditee,
  listesDeSorts,
  newDraft,
  sortsImprimes,
  type SceneEntity,
} from '../../../src/noyau';
import { brouillonDuPJ, especesDuProfil, ficheDIndividuNomme, personnageDuProfil, profilsDuBestiaire, sousTitreDeCarriere } from '../atelier';
import { composerLeJeu } from '../../../src/hote/catalogue';
import { lireLeSignalement } from '../../../src/hote/signalement';
import { SIGNALER } from '../../../hotes/pions/signalement';
import { t } from '../../../src/i18n';
import { CLE_DU_STOCKAGE } from '../mesPnj';
import {
  auNomDuNoyau,
  cat,
  choisir,
  cles,
  cocher,
  ecrite,
  ficheDuNoyau,
  garder,
  garderEnTroupe,
  gardes,
  GRAINE,
  montreLaFiche,
  ouvrir,
  page,
  pageSansPersonnage,
  POS,
  presser,
} from './page.testkit';

const profils = profilsDuBestiaire();
/** Un profil du bestiaire dont l'apparence désigne une espèce du catalogue ouverte à des carrières, et cette espèce. */
const [profilDEspece, especeDuProfil] = profils.flatMap((p) => {
  const cle = entreeDe('creatures', p.id, cat)?.appearance?.species;
  const sp = especesOffertes(newDraft(0), cat).find((s) => s.id === cle || s.refChar.id === cle);
  return sp && careersForSpecies(sp, false, cat).length > 1 ? [[p.id, sp] as const] : [];
})[0];
const [premiere, suivante] = careersForSpecies(especeDuProfil, false, cat);
/** Celles de `carrieres` qui ouvrent un parcours : aucune n'en prolonge une autre. #7492 */
const premieres = (carrieres: ReturnType<typeof careersForSpecies>) => carrieres.filter((c) => !c.prolonge);
/** Les espèces que l'atelier offre au-delà de celles qu'offre une composition sans règle maison. */
const sansRegle = new Set(especesOffertes(newDraft(0), composerLeJeu({ regles: {} })).map((sp) => sp.id));
const peuplesDuBestiaire = especesOffertes(newDraft(0), cat).filter((sp) => !sansRegle.has(sp.id));

beforeEach(() => localStorage.clear());

describe('la page de l’atelier écrit l’entité et montre la fiche du noyau', () => {
  it.each([profils[0], profils[Math.floor(profils.length / 2)], profils[profils.length - 1]].map((p) => [p.id]))('profil du bestiaire %s', (id) => {
    const racine = page();
    choisir(racine, 'profil', id);
    const ent: SceneEntity = { id: 'pnj-0', kind: 'personnage', pos: POS, creature: { id } };
    montreLaFiche(racine, ent);
    expect(ecrite(racine)).toEqual(auNomDuNoyau(ent));
  });

  it('montre les fautes d’un personnage hors schéma, et aucune fiche', () => {
    const racine = page();
    const id = `${profils[0].id}-hors-du-bestiaire`;
    choisir(racine, 'profil', id);
    const fautes = fautesDeLEntite({ id: 'pnj-0', kind: 'personnage', pos: POS, creature: { id } }, cat);
    expect(fautes.length).toBeGreaterThan(0);
    presser(racine, 'terminer');
    const fiche = racine.querySelector('.gs-fiche')!;
    expect([...fiche.querySelectorAll('.fautes li')].map(texteDe)).toEqual(fautes.map(fauteLisible));
    expect(fiche.querySelector('.gs-lecture')).toBeNull();
    garder(racine);
    expect([localStorage.getItem(CLE_DU_STOCKAGE), racine.querySelector('.message[role="status"]')!.textContent]).toEqual([null, `pnj-0 n’est pas gardé : ${fautes.map(fauteLisible).join(' ; ')}`]);
    presser(racine, 'imprimer');
    expect(racine.querySelector('.impression article')).toBeNull();
    expect(racine.querySelector('[role="status"]')!.textContent).toContain('Corrigez-la');
  });

  it('PNJ de carrière : carrière de départ, Niveau, carrière suivante, menus des carrières de l’espèce', () => {
    const racine = page();
    choisir(racine, 'profil', profilDEspece);
    presser(racine, 'mode', 'carriere');
    choisir(racine, 'espece', especeDuProfil.id);
    expect(new Set(cles(racine, 'carriere'))).toEqual(new Set(careersForSpecies(especeDuProfil, false, cat).map((c) => c.id)));
    choisir(racine, 'carriere', premiere.id);
    choisir(racine, 'niveau', '2');
    presser(racine, 'ajouterCarriere');
    choisir(racine, 'carriere', suivante.id, { rang: 1 });
    const ent: SceneEntity = { id: 'pnj-0', kind: 'personnage', pos: POS, creature: { id: profilDEspece }, appearance: { species: especeDuProfil.id }, carrieres: { [premiere.id]: 2, [suivante.id]: 1 } };
    montreLaFiche(racine, ent);
    expect(ecrite(racine)).toEqual(auNomDuNoyau(ent));
    cocher(racine, 'ignorer', true);
    expect(cles(racine, 'carriere')).toHaveLength(premieres(careersForSpecies(especeDuProfil, true, cat)).length);
  });

  it('un Niveau qui porte le nom de sa carrière ne le dit qu’une fois', () => {
    const de = (id: string, niveau: number) => sousTitreDeCarriere({ id: 'pnj-0', kind: 'personnage', pos: POS, carrieres: { [id]: niveau } });
    expect([de('pretre', 2), de('pretre', 1)]).toEqual(['Prêtre 2', 'Initié (Prêtre 1)']);
  });

  it('PNJ de carrière d’un profil sans espèce : les restrictions de race ignorées, toutes les premières carrières ouvertes (#6619)', () => {
    const sansEspece = profils.find((p) => !especesDuProfil(personnageDuProfil(p.id)).length)!.id;
    const toutes = premieres(careersForSpecies(undefined, true, cat));
    const racine = page();
    choisir(racine, 'profil', sansEspece);
    presser(racine, 'mode', 'carriere');
    cocher(racine, 'ignorer', true);
    presser(racine, 'ajouterCarriere');
    expect(new Set(cles(racine, 'carriere'))).toEqual(new Set(toutes.map((c) => c.id)));
    choisir(racine, 'carriere', toutes[1].id);
    const ent: SceneEntity = { id: 'pnj-0', kind: 'personnage', pos: POS, creature: { id: sansEspece }, carrieres: { [toutes[1].id]: 1 } };
    montreLaFiche(racine, ent);
    expect(ecrite(racine)).toEqual(auNomDuNoyau(ent));
  });

  it('façon PJ, la troupe aux profils variés : chaque membre la fiche d’un brouillon neuf tiré sur sa graine, portée au Niveau du parcours (#6606)', () => {
    let graine = 10;
    const racine = page(undefined, () => graine++);
    presser(racine, 'mode', 'heros');
    choisir(racine, 'espece', especeDuProfil.id);
    choisir(racine, 'carriere', premiere.id);
    choisir(racine, 'niveau', '2');
    const premiereGraine = graine;
    garderEnTroupe(racine, 3);
    const graines = [premiereGraine, premiereGraine + 1, premiereGraine + 2];
    const fiches = graines.map((g) => ficheDeHerosDuBrouillon(brouillonDuPJ(especeDuProfil.id, premiere.id, g), { [premiere.id]: 2 }, cat));
    expect(new Set(fiches.map((f) => JSON.stringify(f))).size, 'trois graines, trois fiches').toBe(3);
    expect(gardes().map((p) => [p.entite.heros, p.brouillon?.seed])).toEqual(fiches.map((f, k) => [f, graines[k]]));
  });

  it('façon PJ, l’atelier offre au-delà des espèces sans règle maison exactement les peuples du bestiaire (#6606)', () => {
    expect(peuplesDuBestiaire.length).toBeGreaterThan(0);
    expect(peuplesDuBestiaire.map((sp) => sp.gatedByRule?.id)).toEqual(peuplesDuBestiaire.map(() => 'creation-peuples-du-bestiaire'));
  });

  it.each(peuplesDuBestiaire.map((sp) => [sp.id]))(
    'façon PJ, le peuple du bestiaire %s : offert, sa fiche celle de son brouillon au Niveau 1 de sa première carrière (#6606)', (id) => {
      const racine = page();
      presser(racine, 'mode', 'heros');
      expect(cles(racine, 'espece')).toEqual(especesOffertes(newDraft(0), cat).map((sp) => sp.id));
      choisir(racine, 'espece', id);
      const carriere = cles(racine, 'carriere')[0];
      choisir(racine, 'carriere', carriere);
      const ent: SceneEntity = { id: 'pnj-0', kind: 'personnage', pos: POS, important: true, heros: ficheDeHerosDuBrouillon(brouillonDuPJ(id, carriere, 0), { [carriere]: 1 }, cat) };
      montreLaFiche(racine, ent);
      expect(ecrite(racine)).toEqual(auNomDuNoyau(ent));
    });

  it('façon PJ, les options que le profil portait restent au profil : un Trait posé, une variation, un Talent', () => {
    const racine = page();
    choisir(racine, 'profil', profilDEspece);
    presser(racine, 'varier');
    choisir(racine, 'ajouterTrait', cles(racine, 'ajouterTrait')[0]);
    choisir(racine, 'ajouterTalent', cles(racine, 'ajouterTalent')[0]);
    expect(Object.keys(ecrite(racine).combat!).sort()).toEqual(['graineDuTirage', 'optionals', 'randomChars', 'talents']);
    presser(racine, 'mode', 'heros');
    expect([ecrite(racine).combat, racine.querySelector('.gs-personnages .fautes')]).toEqual([undefined, null]);
  });

  it('façon PJ : la fiche du brouillon de création, re-tirée sur une graine neuve sous un nom neuf, à la place de la gardée', () => {
    const racine = page();
    presser(racine, 'mode', 'heros');
    choisir(racine, 'espece', especeDuProfil.id);
    choisir(racine, 'carriere', premiere.id);
    const heros = (graine: number) => ficheDeHerosDuBrouillon(brouillonDuPJ(especeDuProfil.id, premiere.id, graine), { [premiere.id]: 1 }, cat);
    const ent: SceneEntity = { id: 'pnj-0', kind: 'personnage', pos: POS, important: true, heros: heros(0) };
    montreLaFiche(racine, ent);
    const garde = ecrite(racine);
    expect(garde).toEqual(auNomDuNoyau(ent));
    presser(racine, 'retirer');
    const retire: SceneEntity = { id: 'pnj-0', kind: 'personnage', pos: POS, important: true, heros: heros(1) };
    montreLaFiche(racine, retire);
    expect(ecrite(racine)).toEqual(auNomDuNoyau(retire));
    expect(gardes()).toHaveLength(1);
  });

  it('« Varier au hasard » se ferme, sa raison dite, sur la fiche d’un individu nommé ; s’offre sur une autre (LDB 77 l.83, MyEdO/game#5883)', () => {
    const pose = (id: string): SceneEntity => ({ id: 'pnj-0', kind: 'personnage', pos: POS, creature: { id } });
    const varier = (id: string) => {
      const racine = page();
      choisir(racine, 'profil', id);
      presser(racine, 'onglet', 'origine');
      const b = racine.querySelector<HTMLElement>('.base-du-pnj ~ .bloc:has(> .barre > .gs-outil:only-child, > .barre > .gs-outil + .gs-outil) .gs-outil')!;
      return [b.getAttribute('aria-disabled') === 'true', b.dataset.bulle ?? null];
    };
    const nomme = profils.find((p) => ficheDIndividuNomme(pose(p.id)))!;
    const anonyme = profils.find((p) => !ficheDIndividuNomme(pose(p.id)))!;
    expect(varier(nomme.id)).toEqual([true, t('ecran.editeur.combat.tirageDuNomme')]);
    expect(varier(anonyme.id)).toEqual([false, null]);
  });

  it('options : nom fixé, variation, mutation, possession, sorts d’un lanceur ; un gardé qu’on règle garde son id', () => {
    const lanceur = profils.find((p) => {
      const pose: SceneEntity = { id: 'pnj-0', kind: 'personnage', pos: POS, creature: { id: p.id } };
      const c = ficheEditee(pose, emptyNarratif(), cat);
      return c && !ficheDIndividuNomme(pose) && !sortsImprimes(c.porteurDeFiche, cat) && listesDeSorts(c, cat).length;
    })!;
    const racine = page();
    choisir(racine, 'profil', lanceur.id);
    presser(racine, 'onglet', 'magie');
    const sort = racine.querySelector<HTMLElement>('.reserve [data-a="ajouterSort"]')!.dataset.k!;
    presser(racine, 'ajouterSort', sort);
    const mutation = cles(racine, 'ajouterTenu', 'mutation')[0];
    choisir(racine, 'ajouterTenu', mutation, { sorte: 'mutation' });
    const possession = cles(racine, 'ajouterPossession')[0];
    choisir(racine, 'ajouterPossession', possession);
    presser(racine, 'varier');
    const anonyme: SceneEntity = { id: 'pnj-0', kind: 'personnage', pos: POS, creature: { id: lanceur.id }, combat: { spells: [sort], randomChars: true, graineDuTirage: GRAINE }, mutations: [mutation], inventaire: { [possession]: true } };
    montreLaFiche(racine, anonyme);
    expect(ecrite(racine)).toEqual(auNomDuNoyau(anonyme));
    choisir(racine, 'nom', 'Nom de test');
    montreLaFiche(racine, { ...anonyme, label: 'Nom de test' });
    expect(ecrite(racine)).toEqual({ ...anonyme, label: 'Nom de test' });
  });
});

describe('Mes personnages', () => {
  it('garde chaque PNJ neuf à part, sous un id libre ; un réglage du gardé ne touche que lui', () => {
    const racine = page();
    choisir(racine, 'quelPnj', `profil|${profils[0].id}`);
    garder(racine);
    choisir(racine, 'quelPnj', `profil|${profils[1].id}`);
    garder(racine);
    const noms = gardes().map((p) => p.entite.label);
    expect(gardes().map((p) => p.entite.creature?.id)).toEqual([profils[0].id, profils[1].id]);
    expect(new Set(gardes().map((p) => p.entite.id)).size).toBe(2);
    ouvrir(racine);
    choisir(racine, 'nom', 'Nom de test');
    expect(gardes().map((p) => p.entite.label)).toEqual(['Nom de test', noms[1]]);
  });

  it.each([['statbloc'], ['nom fixé']])('garde une troupe de N PNJ en %s', (cas) => {
    const racine = page();
    choisir(racine, 'profil', profils[0].id);
    if (cas === 'statbloc') presser(racine, 'mode', 'statbloc');
    else choisir(racine, 'nom', 'Nom de test');
    garderEnTroupe(racine, 4);
    expect(new Set(gardes().map((p) => p.entite.id)).size).toBe(4);
    expect(racine.querySelector('.message[role="status"]')!.textContent).toBe('Troupe de 4 gardée.');
  });

  it('garde, recharge du stockage, ouvre et supprime', () => {
    let racine = page();
    choisir(racine, 'profil', profils[1].id);
    choisir(racine, 'notes', 'Note de test');
    garder(racine);
    const garde = gardes();
    racine = pageSansPersonnage(localStorage.getItem(CLE_DU_STOCKAGE)!);
    expect(gardes()).toEqual(garde);
    ouvrir(racine);
    montreLaFiche(racine, garde[0].entite);
    presser(racine, 'onglet', 'identite');
    expect(racine.querySelector<HTMLTextAreaElement>('[data-a="notes"]')!.value).toBe('Note de test');
    presser(racine, 'supprimer');
    expect(racine.querySelector('[role="dialog"]')!.getAttribute('aria-label')).toContain(garde[0].entite.label);
    presser(racine, 'fermerDialogue');
    expect(gardes()).toEqual(garde);
    presser(racine, 'supprimer');
    presser(racine, 'confirmerSuppression');
    expect([gardes(), racine.querySelector('[role="dialog"]'), racine.querySelector('.gs-fiche'), racine.querySelectorAll('.gs-galerie [data-a="ouvrir"]').length]).toEqual([[], null, null, 0]);
  });

  it('écarte au chargement une entité fautive, et dit sa faute', () => {
    const bonne: SceneEntity = { id: 'a', kind: 'personnage', pos: POS, creature: { id: profils[0].id } };
    const fautive = { id: 'b', kind: 'personnage', pos: POS, creature: { id: `${profils[0].id}-hors-du-bestiaire` } };
    const racine = pageSansPersonnage(JSON.stringify({ format: 'atelier-des-pnj', version: 7, pnj: [{ entite: bonne }, { entite: fautive }], rencontres: [] }));
    expect(racine.querySelectorAll('.gs-galerie [data-a="ouvrir"]')).toHaveLength(1);
    const [faute] = fautesDeLEntite(fautive, cat);
    expect(racine.querySelector('.message[role="status"]')!.textContent).toBe(`PNJ 2 : ${fauteLisible(faute)}`);
  });

  it('garde une troupe de N entités aux ids distincts, variées', () => {
    const racine = page();
    choisir(racine, 'profil', profils[0].id);
    garderEnTroupe(racine, 4);
    const troupe = gardes();
    expect(new Set(troupe.map((p) => p.entite.id)).size).toBe(4);
    for (const p of troupe) {
      expect(p.entite.combat?.randomChars).toBe(true);
    }
    expect(racine.querySelectorAll('.gs-galerie [data-a="choisir"][aria-pressed="true"]'), 'la troupe est choisie dans la liste').toHaveLength(4);
  });

  it('exporte la sélection, que l’import rend à l’identique, comme l’ouvrage d’un problème signalé', async () => {
    let exporte = '';
    const lienDeFichier = URL.createObjectURL;
    URL.createObjectURL = (b: Blob | MediaSource) => { void (b as Blob).text().then((t) => { exporte = t; }); return 'blob:'; };
    let racine = page();
    choisir(racine, 'profil', profils[2].id);
    garderEnTroupe(racine, 5);
    const avant = gardes();
    presser(racine, 'exporterLaSelection');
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
    exporte = '';
    racine.querySelector<HTMLElement>(`[data-geste="${SIGNALER}"]`)!.click();
    document.querySelector<HTMLElement>('[data-signalement="enregistrer"]')!.click();
    document.querySelector<HTMLElement>('[data-signalement="fermer"]')!.click();
    await expect.poll(() => exporte).not.toBe('');
    const { ouvrage } = await lireLeSignalement(exporte);
    localStorage.clear();
    racine = page();
    await importer(ouvrage!.contenu);
    expect(gardes(), 'l’ouvrage d’un problème signalé').toEqual(avant);
    URL.createObjectURL = lienDeFichier;
  });

  it('une copie que le navigateur refuse montre le texte sélectionné', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => { throw new Error('refus'); } }, configurable: true });
    const racine = page();
    choisir(racine, 'profil', profils[0].id);
    presser(racine, 'copier');
    await expect.poll(() => racine.querySelector('[role="dialog"]')?.getAttribute('aria-label')).toBe('Copier');
    const texte = racine.querySelector<HTMLTextAreaElement>('[role="dialog"] textarea')!;
    const f = ficheDuNoyau({ id: 'pnj-0', kind: 'personnage', pos: POS, creature: { id: profils[0].id } });
    expect([texte.value.split('\n')[0], texte.selectionEnd]).toEqual([f.nom.toUpperCase(), texte.value.length]);
  });

  it('copie le texte de la fiche du noyau', async () => {
    const copies: string[] = [];
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t: string) => { copies.push(t); } }, configurable: true });
    const racine = page();
    choisir(racine, 'profil', profils[0].id);
    presser(racine, 'copier');
    await expect.poll(() => copies.length).toBe(1);
    const f = ficheDuNoyau({ id: 'pnj-0', kind: 'personnage', pos: POS, creature: { id: profils[0].id } });
    expect(copies[0].split('\n')[0]).toBe(f.nom.toUpperCase());
    for (const x of f.caracteristiques) expect(copies[0]).toContain(`${x.valeur}`);
  });
});
