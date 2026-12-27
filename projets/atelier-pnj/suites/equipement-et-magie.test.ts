// @vitest-environment jsdom
/** Les onglets Équipement et Magie de l'atelier : possessions en tableaux par Catégorie à leur Qté, objet libre, bourse
 *  saisie ou tirée par le noyau, Domaine et Dieu, réserves de sorts. Chaque geste écrit l'entité, et l'encadré montre la
 *  fiche que le noyau rend pour elle. MyEdO/game#5816 */
import { beforeEach, describe, expect, it } from 'vitest';
import { careersForSpecies, entreeDe, especesOffertes, levelsForCareer, newDraft, type SceneEntity } from '../../../src/noyau';
import { t } from '../../../src/i18n';
import { entreesDuCodex, personnageDuProfil, profilsDuBestiaire } from '../atelier';
import { faitsDuCodex } from '../listes';
import { cat, choisir, cles, cocher, ecrite, ficheDuNoyau, garder, gardes, montreLaFiche, ouvrir, page, presser } from './page.testkit';

beforeEach(() => localStorage.clear());

const profils = profilsDuBestiaire();
/** Un profil du bestiaire d'individu anonyme d'une espèce ouverte à des carrières. */
const profilDEspece = profils.find((p) => {
  const cle = entreeDe('creatures', p.id, cat)?.appearance?.species;
  const sp = especesOffertes(newDraft(0)).find((s) => s.id === cle || s.refChar === cle);
  return sp && careersForSpecies(sp, false, cat).length;
})!.id;
/** Le Talent de lanceur du catalogue de la famille d'incantation `kind`. */
const talentDeLanceur = (kind: string): string => entreesDuCodex('talents').find((x) => entreeDe('talents', x.id, cat)?.combat?.castingKind === kind)!.id;
/** Un Dieu aux Miracles, un autre aussi. */
const [dieu, autreDieu] = entreesDuCodex('gods').filter((g) => (entreeDe('gods', g.id, cat)?.miracles?.length ?? 0) > 0 && (entreeDe('gods', g.id, cat)?.blessings?.length ?? 0) > 0).map((g) => g.id);

/** Saisit `valeur` dans le champ de geste `a` et de clé `k`, et le quitte. */
function saisir(racine: HTMLElement, a: string, k: string, valeur: string): void {
  const el = racine.querySelector<HTMLInputElement>(`[data-a="${a}"][data-k="${k}"]`)!;
  el.value = valeur;
  el.dispatchEvent(new Event('change', { bubbles: true }));
}
/** Le texte de l'étiquette de la ligne `libelle` de la section `section` de l'encadré. */
const etiquetteDe = (racine: HTMLElement, section: string, libelle: string): string | null | undefined =>
  [...racine.querySelectorAll(`.atelier-droite .fiche [data-section="${section}"] [data-primitive="ligneDeListe"]`)]
    .find((l) => (l.querySelector('.n > span') ?? l.querySelector('.n'))!.textContent === libelle)?.querySelector('[data-primitive="etiquette"]')?.textContent;

describe('Possessions', () => {
  /** Une arme de mêlée du catalogue. */
  const arme = entreesDuCodex('trappings').find((x) => x.sub?.startsWith('Armes de mêlée'))!;

  it('une arme ajoutée par la cascade va au tableau de sa Catégorie, à ses faits ; sa Qté écrite, ou l’arme rajoutée, en compte autant à la fiche', () => {
    const racine = page();
    choisir(racine, 'ajouterPossession', arme.id);
    const ligne = racine.querySelector<HTMLElement>(`tr.possession[data-k="id:${arme.id}"]`)!;
    expect(ligne.closest('table')!.dataset.categorie).toBe('Armes de mêlée');
    expect([...ligne.querySelectorAll('td')].slice(1, 4).map((td) => td.textContent)).toEqual([arme.sub!.split(' · ')[1], faitsDuCodex('trappings', arme.id).Dégâts, faitsDuCodex('trappings', arme.id).Allonge]);
    saisir(racine, 'qte', `id:${arme.id}`, '2');
    expect(ecrite(racine).inventaire).toEqual({ [arme.id]: { porte: true, nombre: 2 } });
    expect(ficheDuNoyau(ecrite(racine)).possessions.filter((p) => p.renvoi?.id === arme.id).reduce((n, p) => n + p.nombre, 0)).toBe(2);
    choisir(racine, 'ajouterPossession', arme.id);
    expect(ecrite(racine).inventaire).toEqual({ [arme.id]: { porte: true, nombre: 3 } });
    montreLaFiche(racine, ecrite(racine));
  });

  /** Un profil du bestiaire qui tient une arme du catalogue, et cette arme. */
  const [armeDeProfil, armeTenue] = profils.flatMap(({ id }) => (entreeDe('creatures', id, cat)!.trappings.length ? ficheDuNoyau(personnageDuProfil(id)).possessions : [])
    .filter((p) => p.renvoi?.categorie === 'trappings' && entreeDe('trappings', p.renvoi.id, cat)?.categorie === 'melee').map((p) => [id, p.renvoi!.id] as const))[0];

  it('l’objet que la fiche tient sans son auteur se retire aussi, son arme avec lui, et se remet par la liste (MyEdO/game#7800)', () => {
    const racine = page();
    choisir(racine, 'profil', armeDeProfil);
    const tenue = () => ficheDuNoyau(ecrite(racine)).possessions.some((p) => p.renvoi?.id === armeTenue);
    const attaques = () => ficheDuNoyau(ecrite(racine)).armes.length;
    const avant = attaques();
    expect(tenue()).toBe(true);
    presser(racine, 'retirerPossession', `id:${armeTenue}`);
    expect([tenue(), ecrite(racine).inventaire, attaques() <= avant]).toEqual([false, { [armeTenue]: { nombre: 0 } }, true]);
    choisir(racine, 'ajouterPossession', armeTenue);
    expect([tenue(), attaques()]).toEqual([true, avant]);
    saisir(racine, 'qte', `id:${armeTenue}`, '0');
    expect(tenue(), 'une Qté à 0 le retire').toBe(false);
  });

  it('un objet d’équipement à Qté 2 se montre « ×2 » dans l’encadré', () => {
    const objet = entreesDuCodex('trappings').find((x) => x.sub?.startsWith('Équipement') && !entreeDe('trappings', x.id, cat)?.container && !faitsDuCodex('trappings', x.id).Contenance)!;
    const racine = page();
    choisir(racine, 'ajouterPossession', objet.id);
    saisir(racine, 'qte', `id:${objet.id}`, '2');
    expect(ecrite(racine).inventaire).toEqual({ [objet.id]: { porte: true, nombre: 2 } });
    expect(etiquetteDe(racine, 'possessions', objet.label)).toBe(t('ecran.fiche.nombre', { nombre: 2 }));
  });

  it('un objet libre, hors catalogue, se garde à son nombre et se rouvre avec le PNJ', () => {
    const racine = page();
    choisir(racine, 'ajouterPossession', 'Lettre de test');
    choisir(racine, 'ajouterPossession', 'Lettre de test');
    expect(ecrite(racine).objetsLibres).toEqual([{ text: 'Lettre de test', count: { fixed: 2 } }]);
    presser(racine, 'partirDeRien');
    presser(racine, 'onglet', 'equipement');
    expect(racine.querySelector('tr.possession[data-k="texte:Lettre de test"]')).toBeNull();
    ouvrir(racine);
    presser(racine, 'onglet', 'equipement');
    const ligne = racine.querySelector<HTMLElement>('tr.possession[data-k="texte:Lettre de test"]')!;
    expect(ligne.closest('table')!.dataset.categorie).toBe('Autres objets');
    expect(ligne.querySelector<HTMLInputElement>('[data-a="qte"]')!.value).toBe('2');
    expect(etiquetteDe(racine, 'possessions', 'Lettre de test')).toBe(t('ecran.fiche.nombre', { nombre: 2 }));
    presser(racine, 'retirerPossession', 'texte:Lettre de test');
    expect(ecrite(racine).objetsLibres).toBeUndefined();
  });
});

describe('Bourse', () => {
  const GRAINE_DE_LA_BOURSE = 7;

  it('la somme saisie va à la Bourse de l’entité, et à la fiche « Bourse » coché sous elle ; « Tirer » y écrit celle que le noyau tire selon le Statut et la montre, fermé sans carrière', () => {
    const racine = page(undefined, () => GRAINE_DE_LA_BOURSE);
    choisir(racine, 'profil', profilDEspece);
    presser(racine, 'onglet', 'equipement');
    expect(racine.querySelector<HTMLButtonElement>('[data-a="tirerBourse"]')!.disabled).toBe(true);
    saisir(racine, 'bourse', 'gold', '1');
    expect(racine.querySelector('.atelier-droite .fiche [data-section="bourse"]')).toBeNull();
    cocher(racine, 'bourseDansLEncadre', true);
    expect([...racine.querySelectorAll('.atelier-droite .fiche [data-section="bourse"] .monnaie')].map((p) => `${p.className}:${p.textContent}`)).toEqual(['monnaie or:1']);
    presser(racine, 'mode', 'carriere');
    presser(racine, 'onglet', 'equipement');
    cocher(racine, 'bourseDansLEncadre', false);
    presser(racine, 'tirerBourse');
    expect(racine.querySelector<HTMLInputElement>('[data-a="bourseDansLEncadre"]')!.checked).toBe(true);
    const ent = ecrite(racine);
    const { inventaire: _i, ...sansBourse } = ent;
    const tiree = ficheDuNoyau({ ...sansBourse, id: `${ent.id}~${GRAINE_DE_LA_BOURSE}` } as SceneEntity).bourse;
    expect(tiree.gold + tiree.silver + tiree.brass).toBeGreaterThan(0);
    expect(ent.inventaire).toEqual({ bourse: { money: tiree } });
    montreLaFiche(racine, ent);
  });

  it('la bourse est hors de la fiche d’office ; « Bourse » coché l’y montre, et se garde à côté de l’entité', () => {
    const racine = page();
    presser(racine, 'onglet', 'equipement');
    expect(racine.querySelector<HTMLInputElement>('[data-a="bourseDansLEncadre"]')!.checked).toBe(false);
    expect(racine.querySelector('.atelier-droite .fiche [data-section="bourse"]')).toBeNull();
    cocher(racine, 'bourseDansLEncadre', true);
    expect(racine.querySelector('.atelier-droite .fiche [data-section="bourse"]')).not.toBeNull();
    garder(racine);
    expect(gardes()[0].bourseDansLEncadre).toBe(true);
  });
});

describe('Magie', () => {
  it('le Dieu choisi pose Béni à sa spécialisation, dont la fiche donne les Bénédictions ; Invocation sans Dieu se dit « À faire » ; changer de Dieu retire ses Miracles', () => {
    const [beni, invocation] = [talentDeLanceur('beni'), talentDeLanceur('invocation')];
    const racine = page();
    presser(racine, 'onglet', 'magie');
    choisir(racine, 'dieu', dieu);
    expect(ecrite(racine).combat!.talents).toEqual([{ id: beni, spec: dieu }]);
    const benedictions = entreeDe('gods', dieu, cat)!.blessings!;
    expect(ficheDuNoyau(ecrite(racine)).prieres.length).toBe(benedictions.length);
    expect([...racine.querySelectorAll<HTMLElement>('table.sorts tr.sort')].map((r) => r.dataset.k).sort()).toEqual([...benedictions].sort());
    choisir(racine, 'ajouterTalent', invocation);
    choisir(racine, 'specialiserLAjout', '', { sorte: 'talents' });
    presser(racine, 'onglet', 'magie');
    expect(racine.querySelector('.a-faire')!.textContent).toContain('Dieu');
    choisir(racine, 'dieu', dieu);
    expect(racine.querySelector('.a-faire')).toBeNull();
    const miracle = racine.querySelector<HTMLElement>('.reserve [data-a="ajouterSort"]')!.dataset.k!;
    expect(entreeDe('gods', dieu, cat)!.miracles).toContain(miracle);
    presser(racine, 'ajouterSort', miracle);
    expect(ecrite(racine).combat!.spells).toEqual([miracle]);
    choisir(racine, 'dieu', autreDieu);
    expect(ecrite(racine).combat).toEqual({ talents: [{ id: beni, spec: autreDieu }, { id: invocation, spec: autreDieu }] });
    montreLaFiche(racine, ecrite(racine));
  });

  it('le Dieu règle aussi l’Invocation que le parcours de carrière donne sans spécialisation, tenue une fois à la sienne (MyEdO/game#5817)', () => {
    const invocation = talentDeLanceur('invocation');
    const racine = page();
    choisir(racine, 'profil', profilDEspece);
    presser(racine, 'mode', 'carriere');
    const invocations = () => ficheDuNoyau(ecrite(racine)).talents.filter((t) => t.renvoi?.id === invocation);
    const parcours = cles(racine, 'carriere').flatMap((c) => levelsForCareer(c, cat).filter((n) => n.talents.some((t) => 'id' in t && t.id === invocation)).map((n) => [c, n.niveau] as const));
    const tient = parcours.find(([c, n]) => {
      choisir(racine, 'carriere', c);
      choisir(racine, 'niveau', String(n));
      presser(racine, 'talentsDeCarriere', 'tous');
      return invocations().length > 0;
    });
    expect(tient, 'aucun parcours ne donne l’Invocation').toBeDefined();
    const nommee = (d: string) => `${entreeDe('talents', invocation, cat)!.label} (${entreeDe('gods', d, cat)!.label})`;
    const choisi = invocations()[0].libelle === nommee(dieu) ? autreDieu : dieu;
    presser(racine, 'onglet', 'magie');
    choisir(racine, 'dieu', choisi);
    expect(invocations().map((t) => t.libelle)).toEqual([nommee(choisi)]);
  });

  it('la réserve de Magie des Arcanes d’un Domaine offre exactement ses sorts, ceux qu’il liste, les communs et les Rituels qu’il ouvre (MyEdO/game#5868)', () => {
    const racine = page();
    presser(racine, 'onglet', 'magie');
    const domaine = cles(racine, 'domaine').find((k) => k !== '(aucun)')!;
    choisir(racine, 'domaine', domaine);
    const listes: readonly string[] = entreesDuCodex('domains').map((d) => entreeDe('domains', d.id, cat)!).find((d) => d.id === domaine)!.extraSpells ?? [];
    const ouverts = entreesDuCodex('spells').map((x) => entreeDe('spells', x.id, cat)!).filter((sp) => sp.family === 'arcane' && (sp.ritual
      ? !sp.ritual.domains.length || sp.ritual.domains.some((d) => d === domaine)
      : sp.commun || sp.domainId?.id === domaine || listes.includes(sp.id))).map((sp) => sp.id);
    const offerts = [...racine.querySelectorAll<HTMLElement>('details.reserve [data-a="ajouterSort"]')].map((b) => b.dataset.k!);
    expect(offerts.sort()).toEqual(ouverts.sort());
  });

  it('« Tout ajouter » d’une réserve écrit chacun de ses sorts, que la fiche tient en tableau sous sa liste', () => {
    const racine = page();
    presser(racine, 'onglet', 'magie');
    const domaine = cles(racine, 'domaine').find((k) => k !== '(aucun)')!;
    choisir(racine, 'domaine', domaine);
    expect(ecrite(racine).combat!.talents).toEqual([{ id: talentDeLanceur('arcane'), spec: domaine }]);
    const reserve = racine.querySelector<HTMLElement>('details.reserve')!;
    const offerts = [...reserve.querySelectorAll<HTMLElement>('[data-a="ajouterSort"]')].map((b) => b.dataset.k!);
    expect(offerts.length).toBeGreaterThan(0);
    presser(racine, 'toutAjouter', reserve.dataset.liste!);
    expect(ecrite(racine).combat!.spells).toEqual(offerts);
    expect(racine.querySelector('details.reserve')).toBeNull();
    expect([...racine.querySelectorAll<HTMLElement>('table.sorts tr.sort')].map((r) => r.dataset.k)).toEqual(offerts);
    montreLaFiche(racine, ecrite(racine));
  });
});
