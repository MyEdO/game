// @vitest-environment jsdom
/** La fiche et les gestes de l'atelier : les Attaques de toutes les armes du PNJ, les descriptions des termes à la
 *  longueur choisie, l'aperçu et la fiche d'un terme, le PNJ au hasard sous ses cadenas, le PNJ en cours rouvert au
 *  rechargement, la troupe aux noms différents, ses homonymes numérotés, la sélection de Mes personnages. MyEdO/game#5817 */
import { texteDe } from '../../../src/lib/insecables.testkit';
import { beforeEach, describe, expect, it } from 'vitest';
import { entreeDe } from '../../../src/noyau';
import { auProfil, ficheDuPersonnage, nomTire, personnageDuProfil } from '../atelier';
import { contenuSurPapier, coupe, ficheEnTexte, LONGUEURS, SANS_COMPLEMENT, termeDuCodex, faitsDuSort } from '../../../src/hote/ficheDePnj';
import { tableDuLivre } from '../../../src/hote/texteDuLivre';
import {
  cat,
  choisir,
  cles,
  ecrite,
  cocher,
  ficheDuNoyau,
  garder,
  garderEnTroupe,
  gardes,
  montreLaFiche,
  nomMontre,
  page,
  papier,
  presser,
  recharger,
} from './page.testkit';

beforeEach(() => localStorage.clear());

/** `md` sans ses marques de gras et d'italique, comme l'encadré l'imprime. */
const nu = (md: string) => md.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*([^*\s][^*]*)\*/g, '$1');
/** Le premier Talent offert dont le texte du catalogue a trois longueurs distinctes. */
const talentAuxTroisLongueurs = (racine: HTMLElement): { id: string; texte: string } => {
  for (const id of cles(racine, 'ajouterTalent')) {
    const texte = termeDuCodex({ categorie: 'talents', id }, cat)?.texte;
    if (texte && new Set(LONGUEURS.map(([l]) => coupe(texte, l))).size === LONGUEURS.length) return { id, texte };
  }
  throw new Error('aucun Talent offert n’a trois longueurs de texte');
};
/** Le texte de la fiche imprimée, sans ses retours à la ligne. */
const imprime = (racine: HTMLElement): string => texteDe(papier(racine))!.replace(/\s+/g, ' ');

describe('l’encadré', () => {
  it('ses Attaques : l’arme au contact tenue, puis l’arme à distance rangée dans l’autre set', () => {
    const racine = page();
    const offertes = cles(racine, 'ajouterPossession');
    const deCategorie = (c: string) => offertes.find((id) => entreeDe('trappings', id, cat)?.categorie === c)!;
    for (const id of [deCategorie('melee'), deCategorie('distance')]) choisir(racine, 'ajouterPossession', id);
    const ent = ecrite(racine);
    const f = ficheDuNoyau(ent);
    expect(f.armes.map((a) => a.renvoi?.id)).toEqual(expect.arrayContaining([deCategorie('melee'), deCategorie('distance')]));
    montreLaFiche(racine, ent);
  });

  it('la description d’un Talent à la longueur choisie, gardée avec le PNJ', () => {
    const racine = page();
    const { id, texte } = talentAuxTroisLongueurs(racine);
    choisir(racine, 'ajouterTalent', id);
    for (const [l] of LONGUEURS) {
      presser(racine, 'longueur', l);
      presser(racine, 'fermerDialogue');
      for (const bloc of nu(coupe(texte, l)).split(/\n{2,}/)) expect(imprime(racine), l).toContain(bloc.replace(/\s+/g, ' '));
    }
    cocher(racine, 'descriptionDe', false, 'talents');
    presser(racine, 'fermerDialogue');
    expect(imprime(racine)).not.toContain(nu(coupe(texte, 'phrase')).replace(/\s+/g, ' '));
    garder(racine);
    expect(gardes()[0].descriptions).toEqual({ sortes: ['traits', 'mutations'], longueur: LONGUEURS[LONGUEURS.length - 1][0] });
  });

  it('la table d’une description reste une table sur le papier, et se dit par ses têtes en texte', () => {
    const racine = page();
    choisir(racine, 'ajouterTalent', 'orateur');
    const lue = tableDuLivre(termeDuCodex({ categorie: 'talents', id: 'orateur' }, cat)!.texte!.split(/\n{2,}/)[1])!;
    const rangees = (table: Element) => [...table.querySelectorAll('tr')].map((r) => [...r.children].map(texteDe));
    presser(racine, 'longueur', 'complet');
    presser(racine, 'fermerDialogue');
    expect([...papier(racine).querySelectorAll('table')].map(rangees)).toContainEqual([lue.headers, ...lue.rows]);
    expect(imprime(racine)).not.toContain('|');
    const f = ficheDuNoyau(ecrite(racine));
    const h = { descriptions: { sortes: ['talents'], longueur: 'complet' } } as const;
    const c = { ...SANS_COMPLEMENT, lire: (r: { categorie: string; id: string }) => termeDuCodex(r, cat) };
    expect(contenuSurPapier(f, h, c).rubriques.flatMap((r) => r.lignes)).toContainEqual({ table: lue });
    expect(ficheEnTexte(f, h, c)).toContain(`${lue.headers[0]} ${lue.rows[0][0]}, ${lue.headers[1]} ${lue.rows[0][1]} ; `);
  });

  it('un sort dit son NI, sa portée, sa cible et sa durée : au volet de la fiche, en tableau sur le papier, à la suite en texte (MyEdO/game#7945)', () => {
    const racine = page();
    choisir(racine, 'domaine', 'feu');
    choisir(racine, 'ajouterSort', 'carreau');
    const faits = faitsDuSort({ categorie: 'spells', id: 'carreau' }, cat);
    expect(faits.map(({ nom }) => nom)).toEqual(['NI', 'Portée', 'Cible', 'Durée']);
    const f = ficheDuNoyau(ecrite(racine));
    const c = { ...SANS_COMPLEMENT, faitsDuSort: (r: { categorie: string; id: string }) => faitsDuSort(r, cat) };
    expect(contenuSurPapier(f, {}, c).rubriques.flatMap((r) => r.lignes)).toContainEqual({ table: { headers: ['Nom', 'NI', 'Portée', 'Cible', 'Durée'], rows: [['Carreau', ...faits.map(({ valeur }) => valeur)]] } });
    expect(ficheEnTexte(f, {}, c)).toContain(`Carreau (${faits.map(({ nom, valeur }) => `${nom} ${valeur}`).join(', ')})`);
    presser(racine, 'terminer');
    for (const o of racine.querySelectorAll<HTMLElement>('[data-onglet-de-fiche]')) if (!racine.querySelector('[data-id="sort/0"]')) racine.querySelector<HTMLElement>(`[data-onglet-de-fiche="${o.dataset.ongletDeFiche}"]`)!.click();
    racine.querySelector<HTMLElement>('[data-id="sort/0"]')!.click();
    const volet = texteDe(racine.querySelector('.gs-panneau')!)!;
    for (const { nom, valeur } of faits) expect(volet).toContain(`${nom}${valeur}`);
  });

  it('un Atout ou un défaut nomme les armes et les pièces d’armure qui le portent', () => {
    const racine = page();
    for (const id of ['rapiere', 'arc-long', 'arbalete']) choisir(racine, 'ajouterPossession', id);
    const f = ficheDuNoyau(ecrite(racine));
    const cuirasse = { libelle: 'Cuirasse', renvoi: { categorie: 'trappings', id: 'cuirasse' }, pa: '2', emplacement: 'corps', qualites: [f.armes.flatMap((a) => a.qualites)[0] as { libelle: string; renvoi: { categorie: string; id: string } }] };
    const { rubriques } = contenuSurPapier(f, { descriptions: { sortes: ['qualites'], longueur: 'phrase' } }, { ...SANS_COMPLEMENT, armures: [cuirasse] });
    const porteurs = new Map<string, string[]>();
    for (const a of [...f.armes, cuirasse]) for (const q of a.qualites) porteurs.set(q.libelle, [...(porteurs.get(q.libelle) ?? []), a.libelle]);
    expect(rubriques.map((r) => r.lignes)).toContainEqual([...porteurs].map(([libelle, ses]) => expect.objectContaining({ libelle, texte: ses.join(', ') })));
    expect(Math.max(...[...porteurs.values()].map((x) => x.length))).toBeGreaterThan(1);
  });

  it('un Talent : son aperçu au survol, et au clic ce qu’en dit le livre, à côté de la page', () => {
    const racine = page();
    const { id, texte } = talentAuxTroisLongueurs(racine);
    choisir(racine, 'ajouterTalent', id);
    presser(racine, 'terminer');
    const terme = racine.querySelector<HTMLElement>(`[data-id="talent/${id}"]`)!;
    expect(JSON.parse(terme.dataset.apercu!)).toMatchObject({ nom: terme.textContent, texte: coupe(texte, 'paragraphe') });
    terme.click();
    const volet = racine.querySelector('.gs-panneau')!;
    expect(volet.querySelector('h2')!.textContent).toBe(terme.textContent);
    for (const bloc of nu(texte).split(/\n{2,}/)) expect(texteDe(volet)!.replace(/\s+/g, ' ')).toContain(bloc.replace(/\s+/g, ' '));
  });
});

describe('le hasard et le rechargement', () => {
  it('« Un autre » garde le profil et le nom cadenassés, tire le reste ; gardé, le personnage n’a plus de cadenas', () => {
    let graine = 1;
    const racine = page(undefined, () => graine++);
    expect(racine.querySelector('[data-a="unAutre"]'), 'un personnage qui ne vient pas du hasard').toBeNull();
    presser(racine, 'modifier');
    expect(racine.querySelector('[data-a="cadenas"]')).toBeNull();
    presser(racine, 'auHasard');
    presser(racine, 'modifier');
    const profil = cles(racine, 'profil')[1];
    choisir(racine, 'profil', profil);
    choisir(racine, 'nom', 'Nom de test');
    presser(racine, 'cadenas', 'profil');
    presser(racine, 'cadenas', 'nom');
    presser(racine, 'unAutre');
    expect(nomMontre(racine)).toBe('Nom de test');
    presser(racine, 'cadenas', 'nom');
    presser(racine, 'unAutre');
    const tire = ecrite(racine);
    expect([tire.creature?.id, tire.label === 'Nom de test', !!tire.carrieres]).toEqual([profil, false, true]);
    expect([gardes().length, gardes()[0].cadenas, racine.querySelector('[data-a="cadenas"]')]).toEqual([1, undefined, null]);
    presser(racine, 'terminer');
    expect(racine.querySelector('[data-a="unAutre"]')).toBeNull();
    presser(racine, 'auHasard');
    presser(racine, 'modifier');
    for (const onglet of ['identite', 'origine']) {
      presser(racine, 'onglet', onglet);
      expect([!!racine.querySelector('.cadenas'), racine.querySelector('.cadenas.fige')], 'un tirage neuf ne tient aucun cadenas').toEqual([true, null]);
    }
  });

  it('le PNJ en cours se rouvre au rechargement, tel que laissé', () => {
    let racine = page();
    choisir(racine, 'profil', cles(racine, 'profil')[1]);
    choisir(racine, 'nom', 'Nom de test');
    choisir(racine, 'notes', 'Note de test');
    const avant = papier(racine).innerHTML;
    racine = recharger();
    presser(racine, 'onglet', 'identite');
    expect([racine.querySelector<HTMLInputElement>('[data-a="nom"]')!.value, racine.querySelector<HTMLTextAreaElement>('[data-a="notes"]')!.value]).toEqual(['Nom de test', 'Note de test']);
    expect(papier(racine).innerHTML).toBe(avant);
  });
});

describe('Mes personnages et la troupe', () => {
  it('« Noms différents » : chaque membre de la troupe son nom ; décoché, le nom du PNJ numéroté', () => {
    const racine = page();
    choisir(racine, 'nom', 'Nom de test');
    garderEnTroupe(racine, 4);
    const noms = gardes().map((p) => p.entite.label);
    expect(new Set(noms).size).toBe(4);
    expect(noms.filter((n) => n!.startsWith('Nom de test')), 'un nom tiré pour chacun, jamais celui du PNJ').toEqual([]);
    localStorage.clear();
    const autre = page();
    choisir(autre, 'nom', 'Nom de test');
    garderEnTroupe(autre, 3, { nomsDifferents: false });
    expect(gardes().map((p) => p.entite.label)).toEqual(['Nom de test 1', 'Nom de test 2', 'Nom de test 3']);
  });

  it('deux PNJ gardés sous un même nom : chacun son numéro, la troupe aux noms tirés comprise', () => {
    const racine = page();
    const sansNoms = cles(racine, 'profil').find((id) => new Set([1, 2, 3].map((g) => nomTire(personnageDuProfil(id, `t-${g}`), g))).size === 1)!;
    choisir(racine, 'profil', sansNoms);
    choisir(racine, 'nom', 'Nom de test');
    garderEnTroupe(racine, 2, { nomsDifferents: false });
    garderEnTroupe(racine, 2, { nomsDifferents: false });
    expect(gardes().map((p) => p.entite.label)).toEqual(['Nom de test 1', 'Nom de test 2', 'Nom de test 3', 'Nom de test 4']);
    garderEnTroupe(racine, 3);
    expect(gardes().slice(4).map((p) => p.entite.label), 'le seul nom tirable pris : le nom du PNJ numéroté à la suite')
      .toEqual([nomTire(personnageDuProfil(sansNoms, 'pnj-0'), 1), 'Nom de test 5', 'Nom de test 6']);
  });

  it('« Tout choisir » ne choisit que ceux que la recherche montre (#5236)', () => {
    const racine = page();
    choisir(racine, 'nom', 'Kurt');
    choisir(racine, 'description', '<em>Texte</em> & test');
    expect(papier(racine).textContent).toContain('<em>Texte</em> & test');
    garderEnTroupe(racine, 7, { nomsDifferents: false });
    expect(racine.querySelector('.gs-gardes > footer > p')!.textContent, 'la troupe gardée est choisie').toBe('7 choisis');
    garder(racine);
    const chercher = (nom: string) => {
      const champ = racine.querySelector<HTMLInputElement>('[data-a="recherche"]')!;
      champ.value = nom;
      champ.dispatchEvent(new Event('input', { bubbles: true }));
    };
    presser(racine, 'choisirPlusieurs');
    chercher('kurt 3');
    presser(racine, 'toutChoisir');
    chercher('');
    const choix = [...racine.querySelectorAll('[data-a="choisir"]')];
    expect(choix.map((c) => c.getAttribute('aria-pressed') === 'true')).toEqual([false, false, true, false, false, false, false, false]);
    expect(racine.querySelector('.gs-gardes > footer > p')!.textContent).toBe('1 choisi');
  });
});

it('un PNJ Surchargé le dit sous son profil, avec ce que sa charge en ôte ; sans surcharge, il n’en dit rien (LDB 61 l.35-44 ; #7945)', () => {
  const fiche = (niveau: number) => (ficheDuPersonnage(auProfil(personnageDuProfil('humain'), 'humain', { 'patrouilleur-routier': niveau })) as { fiche: Parameters<typeof ficheEnTexte>[0] }).fiche;
  const f = fiche(2);
  expect([f.chargeSurLAgilite, f.chargeSurLeMouvement]).toEqual([-10, -1]);
  expect(ficheEnTexte(f)).toContain('Encombrement : Surchargé (Agilité −10, Mouvement −1, déjà comptés au profil)');
  const leger = { ...f, chargeSurLAgilite: 0, chargeSurLeMouvement: 0 };
  expect(ficheEnTexte(leger)).not.toContain('Surchargé');
});
