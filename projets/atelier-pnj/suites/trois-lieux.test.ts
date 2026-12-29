// @vitest-environment jsdom
/** Les lieux de l'atelier et la vie d'un personnage : rien d'ouvert à l'arrivée ; neuf, il n'entre dans la liste que par
 *  « Garder » ; gardé, chaque réglage admis s'enregistre seul, un réglage fautif laisse la dernière version admise,
 *  « Annuler les changements » rend celle d'avant les réglages ; la sélection et ses gestes ; chaque geste de l'atelier à
 *  sa seule place. MyEdO/game#7507 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { personnageDuProfil, profilsDuBestiaire } from '../atelier';
import { chargerLePnjEnCours, CLE_DU_PNJ_EN_COURS, CLE_DU_STOCKAGE, ecrireLeDocument, lireLeDocument, rencontreNeuve, type PnjGarde } from '../mesPnj';
import {
  choisir,
  cocher,
  galerie as lignes,
  garder,
  gardes,
  garderEnTroupe,
  ouvrir,
  page,
  pageSansPersonnage,
  presser,
  recharger,
  ongletOuvert,
} from './page.testkit';

const profils = profilsDuBestiaire();
const HORS = `${profils[0].id}-hors-du-bestiaire`;
beforeEach(() => localStorage.clear());

/** `n` personnages gardés, nommés « Tenu <rang> ». */
const tenus = (n: number): PnjGarde[] => Array.from({ length: n }, (_, k) => ({ entite: { ...personnageDuProfil(profils[k].id, `tenu-${k}`), label: `Tenu ${k}` } }));
const $ = (racine: HTMLElement, sel: string) => racine.querySelector<HTMLElement>(sel);
const nomDeLaFiche = (racine: HTMLElement) => $(racine, '.gs-fiche header h1')?.textContent;
const champNom = (racine: HTMLElement) => $(racine, '[data-a="nom"]') as HTMLInputElement;
/** Les gestes que porte `zone` : ses boutons et ses champs, la création par sa sorte, une liste à choisir par la sienne. */
const gestes = (zone: Element) => new Set([
  ...[...zone.querySelectorAll<HTMLElement>('[data-a]')].map((x) => (x.dataset.a === 'creer' ? `creer ${x.dataset.k}` : x.dataset.a!)),
  ...[...zone.querySelectorAll<HTMLElement>('.liste-a-choisir')].map((l) => [.../data-(?:a|sorte)="([^"]*)"/g[Symbol.matchAll](l.dataset.attrs!)].map((x) => x[1]).join(' ')),
]);

describe('l’ouverture', () => {
  it('sans personnage : de quoi en créer un et une consigne, aucune fiche, rien au document', () => {
    const racine = pageSansPersonnage();
    expect([$(racine, '.gs-fiche'), lignes(racine).length, chargerLePnjEnCours().pnj, gardes()]).toEqual([null, 0, undefined, []]);
    expect($(racine, '[data-attrs*="quelPnj"]')).not.toBeNull();
    expect($(racine, '.gs-galerie')!.textContent).toContain('navigateur');
    expect($(racine, '[data-a="modifier"], [data-a="garder"], [data-a="choisirPlusieurs"]')).toBeNull();
  });

  it('des personnages gardés et rien d’ouvert au dernier passage : leurs lignes, aucune fiche', () => {
    const racine = pageSansPersonnage(ecrireLeDocument(tenus(2), []));
    expect([lignes(racine).length, $(racine, '[aria-current]'), $(racine, '.gs-fiche')]).toEqual([2, null, null]);
  });

  it('un PNJ en cours laissé sous l’id d’un gardé qui n’est pas lui prend un id libre : le gardé reste', () => {
    const [tenu] = tenus(1);
    localStorage.setItem(CLE_DU_STOCKAGE, ecrireLeDocument([tenu], []));
    localStorage.setItem(CLE_DU_PNJ_EN_COURS, ecrireLeDocument([{ entite: { ...personnageDuProfil(profils[1].id, 'tenu-0'), label: 'Autre' } }], []));
    const racine = recharger();
    presser(racine, 'modifier');
    choisir(racine, 'nom', 'Autre encore');
    expect(gardes()).toEqual([tenu]);
    garder(racine);
    expect(gardes().map((p) => p.entite.label)).toEqual(['Tenu 0', 'Autre encore']);
  });
});

describe('le thème', () => {
  it('Vieux Monde d’office ; le choix s’applique aussitôt et revient au rechargement', () => {
    const racine = pageSansPersonnage();
    const pose = () => document.documentElement.dataset.themeDuKit;
    expect(pose()).toBe('empire');
    presser(racine, 'theme', 'sombre');
    expect(pose()).toBe('sombre');
    expect($(racine, '[role="dialog"] [data-a="theme"][data-k="clair"]'), 'un pas laisse le dialogue ouvert').not.toBeNull();
    const relue = recharger();
    presser(relue, 'fichiersEtTheme');
    expect([pose(), ...[...relue.querySelectorAll<HTMLElement>('[data-a="theme"][aria-pressed="true"]')].map((b) => b.dataset.k)]).toEqual(['sombre', 'sombre']);
  });
});

describe('neuf, puis gardé', () => {
  it('un neuf se lit en tête de la liste, « Pas encore gardé », revient au rechargement et cède la place au suivant', () => {
    let racine = pageSansPersonnage(ecrireLeDocument(tenus(1), []));
    presser(racine, 'auHasard');
    const nom = nomDeLaFiche(racine)!;
    expect([lignes(racine)[0].textContent!.includes(nom), lignes(racine)[0].textContent!.includes('Pas encore gardé'), gardes().length]).toEqual([true, true, 1]);
    racine = recharger();
    expect([nomDeLaFiche(racine), !!$(racine, '[data-a="unAutre"]'), gardes().length]).toEqual([nom, true, 1]);
    ouvrir(racine);
    expect([nomDeLaFiche(racine), lignes(racine).length]).toEqual(['Tenu 0', 1]);
  });

  it('gardé, un réglage s’enregistre seul et sans message ; au rechargement la page rouvre ce personnage', () => {
    let racine = pageSansPersonnage(ecrireLeDocument(tenus(2), []));
    ouvrir(racine, 1);
    choisir(racine, 'nom', 'Réglé');
    choisir(racine, 'notes', 'Note');
    cocher(racine, 'bourseDansLEncadre', true);
    expect($(racine, '#toast')!.textContent).toBe('');
    expect(gardes().map((p) => [p.entite.label, p.notes, p.bourseDansLEncadre])).toEqual([['Tenu 0', undefined, undefined], ['Réglé', 'Note', true]]);
    racine = recharger();
    expect([nomDeLaFiche(racine), $(racine, '[data-a="garder"]')]).toEqual(['Réglé', null]);
    expect(lignes(racine).map((l) => l.getAttribute('aria-current'))).toEqual([null, 'true']);
  });

  it('un réglage fautif montre ses fautes, et le document garde la dernière version admise, qui revient au rechargement', () => {
    let racine = pageSansPersonnage(ecrireLeDocument(tenus(1), []));
    ouvrir(racine);
    choisir(racine, 'nom', 'Admis');
    choisir(racine, 'profil', HORS);
    expect(racine.querySelectorAll('.gs-personnages .fautes li').length).toBeGreaterThan(0);
    expect($(racine, '#toast')!.textContent).toContain('Réglage non enregistré');
    expect(gardes()).toEqual([{ entite: { ...tenus(1)[0].entite, label: 'Admis' } }]);
    racine = recharger();
    expect(nomDeLaFiche(racine)).toBe('Admis');
  });

  it('« Annuler les changements » : fermé tant que rien n’a changé, il rend le personnage d’avant les réglages', () => {
    const racine = pageSansPersonnage(ecrireLeDocument(tenus(1), []));
    const annuler = () => $(racine, '[data-a="annulerLesChangements"]');
    const avant = gardes();
    ouvrir(racine);
    presser(racine, 'modifier');
    expect(annuler()).toBeNull();
    champNom(racine).value = 'Changé';
    champNom(racine).dispatchEvent(new Event('change', { bubbles: true }));
    expect([!!annuler(), $(racine, '.en-reglage h1')!.textContent, gardes()[0].entite.label]).toEqual([true, 'Changé', 'Changé']);
    presser(racine, 'onglet', 'origine');
    presser(racine, 'mode', 'heros');
    annuler()!.click();
    expect([gardes(), $(racine, '.en-reglage h1')!.textContent, annuler()]).toEqual([avant, 'Tenu 0', null]);
  });

  it('un import laisse ouvert le personnage de même id : un réglage suivant le change seul', async () => {
    const racine = pageSansPersonnage(ecrireLeDocument(tenus(1), []));
    ouvrir(racine);
    const [tenu] = tenus(1);
    const input = $(racine, '[data-a="importer"]')!;
    Object.defineProperty(input, 'files', { value: [new File([ecrireLeDocument([{ ...tenu, notes: 'Importée' }], [])], 'pnj.json')] });
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await expect.poll(() => $(racine, '#toast')!.textContent).toContain('importé');
    choisir(racine, 'nom', 'Réglé');
    expect(gardes().map((p) => [p.entite.label, p.notes])).toEqual([['Réglé', undefined], ['Tenu 0', 'Importée']]);
  });

  it('les réglages rouvrent l’onglet quitté du même personnage, et Identité pour un autre', () => {
    const racine = pageSansPersonnage(ecrireLeDocument(tenus(2), []));
    const onglet = () => ongletOuvert(racine);
    ouvrir(racine);
    presser(racine, 'modifier');
    presser(racine, 'onglet', 'magie');
    presser(racine, 'terminer');
    presser(racine, 'modifier');
    expect(onglet()).toBe('magie');
    ouvrir(racine, 1);
    presser(racine, 'modifier');
    expect(onglet()).toBe('identite');
  });
});

describe('« Retour » du navigateur (MyEdO/game#7800)', () => {
  const retour = async () => {
    const venu = new Promise((oui) => addEventListener('popstate', oui, { once: true }));
    history.back();
    await venu;
  };

  it('quitte les réglages, puis les rencontres, sans quitter la page', async () => {
    const racine = pageSansPersonnage(ecrireLeDocument(tenus(2), [rencontreNeuve('Duel')]));
    const chezLesPersonnages = () => !$(racine, '.vue')!.hidden;
    ouvrir(racine);
    presser(racine, 'lieu', 'rencontres');
    expect(chezLesPersonnages()).toBe(false);
    await retour();
    expect([chezLesPersonnages(), lignes(racine).length]).toEqual([true, 2]);
    presser(racine, 'modifier');
    expect(ongletOuvert(racine)).toBe('identite');
    await retour();
    expect([$(racine, '[data-a="terminer"]'), nomDeLaFiche(racine)]).toEqual([null, 'Tenu 0']);
  });

  it('rechargée, la page se rouvre à la rencontre où elle était', () => {
    const racine = pageSansPersonnage(ecrireLeDocument([], [rencontreNeuve('Duel'), rencontreNeuve('Siège')]));
    presser(racine, 'lieu', 'rencontres');
    presser(racine, 'voirLaRencontre', 'Siège');
    const rechargee = recharger();
    expect($(rechargee, 'input.gs-titre')?.getAttribute('value')).toBe('Siège');
  });

  it('ferme le dialogue ouvert et reste où il était', async () => {
    const racine = pageSansPersonnage(ecrireLeDocument(tenus(2), []));
    ouvrir(racine);
    presser(racine, 'modifier');
    presser(racine, 'terminer');
    presser(racine, 'troupe');
    expect($(racine, '[data-a="garderLaTroupe"]')).not.toBeNull();
    await retour();
    expect([$(racine, '[data-a="garderLaTroupe"]'), nomDeLaFiche(racine)]).toEqual([null, 'Tenu 0']);
  });
});

describe('la liste et sa sélection', () => {
  it('chacun s’y tient debout, sa figurine à lui, et s’ouvre d’un clic', () => {
    const racine = pageSansPersonnage(ecrireLeDocument(tenus(2), []));
    expect(lignes(racine).map((l) => l.querySelectorAll('.gs-pied svg.figurine').length)).toEqual([1, 1]);
    lignes(racine)[1].click();
    expect([nomDeLaFiche(racine), racine.querySelectorAll('.gs-fiche .gs-pied svg.figurine').length]).toEqual(['Tenu 1', 1]);
  });

  it('un choix se prend et se rend d’un clic', () => {
    const racine = pageSansPersonnage(ecrireLeDocument(tenus(2), []));
    presser(racine, 'choisirPlusieurs');
    const choisis = () => lignes(racine).map((l) => l.getAttribute('aria-pressed'));
    lignes(racine)[1].click();
    expect(choisis()).toEqual(['false', 'true']);
    lignes(racine)[1].click();
    expect(choisis()).toEqual(['false', 'false']);
  });

  it('se filtre à partir de huit personnages', () => {
    const filtre = (n: number) => !!$(pageSansPersonnage(ecrireLeDocument(tenus(n), [])), '[data-a="recherche"]');
    expect([filtre(7), filtre(8)]).toEqual([false, true]);
  });

  it('la recherche passe les mots de liaison et l’ordre des mots (MyEdO/game#7800)', () => {
    const [sergent, ...autres] = tenus(8);
    const racine = pageSansPersonnage(ecrireLeDocument([{ entite: { ...sergent.entite, label: 'Sergent du guet, Garde de nuit' } }, ...autres], []));
    const champ = $(racine, '[data-a="recherche"]') as HTMLInputElement;
    champ.value = 'garde de l’ sergent';
    champ.dispatchEvent(new Event('input', { bubbles: true }));
    expect(lignes(racine).map((l) => l.dataset.i)).toEqual(['0']);
  });

  it('« Choisir plusieurs » : imprimer, exporter et supprimer ne touchent que les choisis', async () => {
    const racine = pageSansPersonnage(ecrireLeDocument(tenus(3), [rencontreNeuve('Duel')]));
    vi.stubGlobal('print', () => dispatchEvent(new Event('beforeprint')));
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    let exporte: Promise<string> | undefined;
    const creer = URL.createObjectURL;
    URL.createObjectURL = (b: Blob | MediaSource) => { exporte = (b as Blob).text(); return 'blob:'; };
    try {
      expect($(racine, '[data-a="choisir"]')).toBeNull();
      presser(racine, 'choisirPlusieurs');
      expect($(racine, '[data-a="exporterLaSelection"]'), 'fermé tant que rien n’est choisi').toBeNull();
      for (const i of [0, 2]) $(racine, `[data-a="choisir"][data-i="${i}"]`)!.click();
      expect($(racine, '.gs-gardes > footer > p')!.textContent).toBe('2 choisis');
      presser(racine, 'imprimerLaSelection');
      expect(racine.querySelectorAll('.impression article')).toHaveLength(2);
      vi.advanceTimersByTime(400);
      expect($(racine, '[role="dialog"]'), 'le navigateur a ouvert sa boîte d’impression : rien à expliquer').toBeNull();
      presser(racine, 'exporterLaSelection');
      expect(lireLeDocument(await exporte!)).toMatchObject({ pnj: [{ entite: { id: 'tenu-0' } }, { entite: { id: 'tenu-2' } }], rencontres: [] });
      presser(racine, 'supprimerLaSelection');
      expect($(racine, '[role="dialog"]')!.textContent).toContain('Tenu 0, Tenu 2');
      expect(gardes()).toHaveLength(3);
      presser(racine, 'confirmerSuppression');
      expect([gardes().map((p) => p.entite.id), $(racine, '[data-a="choisir"]')]).toEqual([['tenu-1'], null]);
    } finally {
      URL.createObjectURL = creer;
      vi.unstubAllGlobals();
      vi.useRealTimers();
    }
  });

  it('« Exporter tout » emporte le document entier, « Envoyer à quelqu’un » la seule fiche ouverte', async () => {
    const racine = pageSansPersonnage(ecrireLeDocument(tenus(2), [rencontreNeuve('Duel')]));
    let exporte: Promise<string> | undefined;
    const creer = URL.createObjectURL;
    URL.createObjectURL = (b: Blob | MediaSource) => { exporte = (b as Blob).text(); return 'blob:'; };
    try {
      presser(racine, 'exporterTout');
      expect(lireLeDocument(await exporte!)).toMatchObject({ pnj: [{ entite: { id: 'tenu-0' } }, { entite: { id: 'tenu-1' } }], rencontres: [{ nom: 'Duel' }] });
      presser(racine, 'fermerDialogue');
      ouvrir(racine, 1);
      presser(racine, 'exporterLaFiche');
      expect(lireLeDocument(await exporte!)).toMatchObject({ pnj: [{ entite: { id: 'tenu-1' } }], rencontres: [] });
    } finally {
      URL.createObjectURL = creer;
    }
  });
});

describe('chaque geste à sa seule place', () => {
  it('tous, la fiche neuve ou gardée, ses réglages et les deux dialogues se partagent les gestes sans doublon', () => {
    const racine = page();
    presser(racine, 'auHasard');
    const zone = (sel: string) => [...gestes($(racine, sel)!)];
    const dialogue = (a: string) => {
      presser(racine, a);
      const portes = zone('[role="dialog"]').filter((x) => x !== 'fermerDialogue');
      presser(racine, 'fermerDialogue');
      return portes;
    };
    expect(new Set(zone('.gs-fiche'))).toEqual(new Set(['liste', 'modifier', 'unAutre', 'troupe', 'sortirLaFiche', 'garder']));
    garder(racine);
    const fiche = zone('.gs-fiche');
    const sortie = dialogue('sortirLaFiche');
    presser(racine, 'liste');
    const [liste, fichiers] = [zone('.gs-tous'), dialogue('fichiersEtTheme')];
    expect(new Set(liste)).toEqual(new Set(['lieu', 'fichiersEtTheme', 'quelPnj', 'creer pnj', 'creer pj', 'partirDeRien', 'auHasard', 'choisirPlusieurs', 'ouvrir']));
    expect(fichiers).toEqual(['importerFichier', 'exporterTout', 'theme']);
    expect(new Set(fiche)).toEqual(new Set(['liste', 'supprimer', 'modifier', 'troupe', 'sortirLaFiche', 'dansUneRencontre']));
    expect(sortie).toEqual(['imprimer', 'copier', 'exporterLaFiche', 'exporterPourFoundry', 'bourseDansLEncadre', 'descriptionDe', 'longueur']);
    const vus = [...liste, ...fichiers, ...fiche, ...sortie];
    presser(racine, 'modifier');
    presser(racine, 'mode', 'heros');
    for (const k of ['identite', 'caracteristiques', 'talents', 'equipement', 'magie', 'origine']) {
      presser(racine, 'onglet', k);
      vus.push(...zone('.gs-saisie .gs-corps'));
    }
    expect(vus.filter((a, i) => vus.indexOf(a) !== i)).toEqual([]);
    expect(vus).toEqual(expect.arrayContaining(['creer reprise', 'mode', 'espece', 'carriere', 'niveau', 'retirer', 'nom', 'sexe', 'augmCar', 'augmComp', 'rangTalent', 'ajouterPossession', 'bourse', 'domaine']));
  });

  it('aucun texte de la page ne dit « encadré »', () => {
    const racine = page();
    garderEnTroupe(racine, 2);
    const textes = [racine.innerHTML];
    presser(racine, 'modifier');
    for (const mode of ['profil', 'carriere', 'heros', 'statbloc']) {
      presser(racine, 'mode', mode);
      for (const k of ['identite', 'equipement', 'magie', 'origine']) {
        presser(racine, 'onglet', k);
        textes.push(racine.innerHTML);
      }
    }
    expect(textes.join('')).not.toMatch(/encadré/i);
  });
});
