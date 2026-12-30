// @vitest-environment jsdom
/** Le mode statbloc de l'atelier écrit le statbloc du personnage, copié d'un profil du bestiaire
 *  (`statblockDeLaCreature`), le profil gardé, son `label` posé, et chaque champ édité ; sans retouche, sa fiche est
 *  celle du profil, hors son nom et sa source ; une aide de création de chaque sorte écrit le
 *  statbloc qu'elle dit ; un PNJ de carrière ne se voit offrir aucune aide, et l'écran dit pourquoi. La fiche montrée
 *  est celle que rend le noyau pour l'entité écrite. MyEdO/game#5705 */
import { beforeEach, describe, expect, it } from 'vitest';
import { bonusDe, entreeDe, fautesDeLEntite, ficheEditee, emptyNarratif, statblockDeLaCreature, type CharKey, type SceneEntity } from '../../../src/noyau';
import { aidesDeCreation, caracteristiqueDeLaCompetence, personnageDuProfil, profilsDuBestiaire, type Statbloc } from '../atelier';
import type { Aide } from '../aides';
import { cat, choisir, cles, ecrite, ficheDuNoyau, montreLaFiche, page, papier, POS, presser } from './page.testkit';
import { sourceDeLaGraine } from '../../../src/noyau/rollSeam';

/** Le personnage `id` du profil `profil` au statbloc `statblock`, nommé de son libellé. */
const auStatbloc = (profil: string, statblock: Statbloc, id = 'pnj-0'): SceneEntity => ({ id, kind: 'personnage', pos: POS, creature: { id: profil }, statblock, label: statblock.label });
/** Le statbloc copié du profil `profil`. */
const copie = (profil: string): Statbloc => statblockDeLaCreature(entreeDe('creatures', profil, cat)!, 'pnj-0', sourceDeLaGraine);
/** Les profils dont le statbloc copié est un personnage sans faute. */
const profils = profilsDuBestiaire().filter((p) => !fautesDeLEntite(auStatbloc(p.id, copie(p.id)), cat).length);
/** Un profil sans faute dont le statbloc a des Compétences et un Trait Arme chiffré sans argument. */
const arme = profils.find((p) => copie(p.id).skills?.length && copie(p.id).traits?.some((t) => t.id === 'arme' && t.arg === undefined && typeof t.value === 'number'))!;
/** La valeur de `k` au profil de `sb`. */
const v = (sb: Statbloc, k: CharKey): number => sb.char[k] ?? 0;
/** Le Bonus de la Caractéristique `k` du personnage `ent`, lu par le noyau. */
const bonus = (ent: SceneEntity, k: CharKey): number => bonusDe(ficheEditee(ent, emptyNarratif(), cat)!, k, undefined, cat);
/** Le Maxi du Talent `id` pour `ent`, tel que l'aide le lit au catalogue. */
function maxi(ent: SceneEntity, id: string): number | undefined {
  const max = entreeDe('talents', id, cat)?.max;
  return typeof max === 'number' ? max : max && typeof max === 'object' && 'bonusOf' in max ? bonus(ent, max.bonusOf) : undefined;
}
/** Les avances de chaque Compétence de `sb` sur sa Caractéristique, par id et spécialisation. */
const avances = (sb: Statbloc): Record<string, number> => {
  const t: Record<string, number> = {};
  for (const x of sb.skills ?? []) t[`${x.id}|${x.spec ?? ''}`] = x.value - v(sb, caracteristiqueDeLaCompetence(x.id));
  return t;
};
/** Combien de fois `sb` prend le Talent `id` sans spécialisation, 0 s'il ne le prend pas. */
const fois = (sb: Statbloc, id: string): number => {
  const t = sb.talents?.find((x) => x.id === id && x.spec === undefined);
  return t ? t.times ?? 1 : 0;
};

beforeEach(() => localStorage.clear());

describe('mode statbloc', () => {
  it('copie le profil du bestiaire, pose le label, et écrit chaque champ édité', () => {
    const racine = page();
    choisir(racine, 'profil', arme.id);
    presser(racine, 'mode', 'statbloc');
    let sb = copie(arme.id);
    montreLaFiche(racine, auStatbloc(arme.id, sb));
    expect(ecrite(racine)).toEqual(auStatbloc(arme.id, sb));

    choisir(racine, 'car', String(v(sb, 'force') + 7), { rang: 3 });
    sb = { ...sb, char: { ...sb.char, force: v(sb, 'force') + 7 } };
    const competence = cles(racine, 'ajouterAuStatbloc', 'skills')
      .find((id) => id && !sb.skills!.some((s) => s.id === id) && !entreeDe('skills', id, cat)!.specsSource)!;
    choisir(racine, 'ajouterAuStatbloc', competence, { sorte: 'skills' });
    sb = { ...sb, skills: [...sb.skills!, { id: competence, value: v(sb, caracteristiqueDeLaCompetence(competence)) }] };
    const rang = sb.skills!.length - 1;
    const ligne = racine.querySelector(`.entree-du-statbloc[data-sorte="skills"][data-rang="${rang}"] [data-champ="value"]`) as HTMLInputElement;
    ligne.value = '63';
    ligne.dispatchEvent(new Event('change', { bubbles: true }));
    sb = { ...sb, skills: sb.skills!.map((s, i) => (i === rang ? { ...s, value: 63 } : s)) };
    const talent = cles(racine, 'ajouterAuStatbloc', 'talents')
      .find((id) => id && !(sb.talents ?? []).some((t) => t.id === id) && !entreeDe('talents', id, cat)!.specsSource)!;
    choisir(racine, 'ajouterAuStatbloc', talent, { sorte: 'talents' });
    sb = { ...sb, talents: [...(sb.talents ?? []), { id: talent }] };
    presser(racine, 'onglet', 'caracteristiques');
    presser(racine, 'retirerDuStatbloc');
    sb = { ...sb, skills: sb.skills!.slice(1) };
    montreLaFiche(racine, auStatbloc(arme.id, sb));
    expect(ecrite(racine)).toEqual(auStatbloc(arme.id, sb));
  });

  it.each(profils.filter((_, i) => i % 60 === 0).map((p) => [p.id]))('montre, sans retouche, la fiche du profil %s, hors son nom et sa source', (id) => {
    const source = ficheDuNoyau(personnageDuProfil(id, 'pnj-0')).source!.libelle;
    /** La fiche montrée par `racine`, sans son nom ni la ligne qui cite la source du profil. */
    const montree = (racine: HTMLElement): string => {
      const [fiche] = papier(racine).children;
      fiche.querySelector('h3')!.remove();
      for (const x of [...fiche.children]) if (x.textContent!.includes(source)) x.remove();
      return fiche.textContent!;
    };
    const racine = page();
    choisir(racine, 'profil', id);
    const duProfil = montree(racine);
    presser(racine, 'mode', 'statbloc');
    expect(montree(racine)).toBe(duProfil);
    expect(ecrite(racine).creature).toEqual({ id });
  });
});

describe('aides de création', () => {
  /** L'aide `aide` choisie et appliquée sur la page `racine`, au Niveau `niveau` pour un modèle de carrière. */
  function appliquer(racine: HTMLElement, aide: Aide, niveau = 1): void {
    choisir(racine, 'aide', `${aide.sorte}:${aide.id}`);
    if (aide.sorte === 'modele') choisir(racine, 'niveauDAide', String(niveau));
    presser(racine, 'appliquerAide');
  }
  /** La Caractéristique imprimée `depart`, montée de `mod` ; « – » le reste. LDB 77 l.107 */
  const plus = (depart: number | null | undefined, mod: number) => (typeof depart === 'number' ? depart + mod : depart);
  /** La page sur le profil `arme`. */
  function surLeProfil(): HTMLElement {
    const racine = page();
    choisir(racine, 'profil', arme.id);
    return racine;
  }

  it('un modèle de carrière au Niveau 2, appliqué après le Niveau 1 : +10 à ses 4 Caractéristiques, au moins 10 avances à ses Compétences, ses Talents à min(2, Maxi), ses Traits facultatifs, ses possessions, sa bourse aux notes', () => {
    const aide = aidesDeCreation().find((a) => a.sorte === 'modele')!;
    if (aide.sorte !== 'modele') throw new Error('modèle attendu');
    const racine = surLeProfil();
    appliquer(racine, aide, 1);
    appliquer(racine, aide, 2);
    presser(racine, 'onglet', 'identite');
    const notes = racine.querySelector<HTMLTextAreaElement>('[data-a="notes"]')!.value;
    const ent = ecrite(racine);
    const depart = copie(arme.id);
    const sb = ent.statblock!;
    for (const k of Object.keys(depart.char) as CharKey[]) expect(sb.char[k], k).toBe(plus(depart.char[k], aide.caracteristiques.includes(k) ? 10 : 0));
    const avant = avances(depart);
    const apres = avances(sb);
    for (const c of aide.competences) expect(apres[`${c.id}|${c.spec ?? ''}`], c.id).toBe(Math.max(avant[`${c.id}|${c.spec ?? ''}`] ?? 0, 10));
    for (const id of aide.talents) expect(fois(sb, id), id).toBe(Math.max(fois(depart, id), Math.max(1, Math.min(2, maxi(ent, id) ?? 2))));
    expect(ent.creature).toEqual({ id: arme.id });
    expect(ent.combat?.optionals).toEqual(aide.traitsFacultatifs.map((id) => ({ id })));
    expect(Object.keys(ent.inventaire ?? {}).sort()).toEqual([...aide.possessions].sort());
    expect(notes.split('\n').filter((l) => l.startsWith('Modèle de carrière'))).toHaveLength(1);
    expect(notes).toContain(`${aide.bourse.des}d10`);
    for (const x of aide.horsCatalogue) expect(notes).toContain(x);
    montreLaFiche(racine, ent);
  });

  it('un renfort, appliqué deux fois : son profil ajouté une fois, Arme et Armure augmentées, ses Traits et Talents, les avances gardées', () => {
    const aide = aidesDeCreation().filter((a) => a.sorte === 'renfort').reverse()[0];
    if (aide.sorte !== 'renfort') throw new Error('renfort attendu');
    const racine = surLeProfil();
    appliquer(racine, aide);
    appliquer(racine, aide);
    const ent = ecrite(racine);
    const depart = copie(arme.id);
    const sb = ent.statblock!;
    for (const k of Object.keys(depart.char) as CharKey[]) expect(sb.char[k], k).toBe(plus(depart.char[k], (aide.profil as Partial<Record<string, number>>)[k] ?? 0));
    expect(ent.creature).toEqual({ id: arme.id });
    expect(avances(sb)).toEqual(avances(depart));
    const indice = (x: Statbloc, id: string) => x.traits?.find((t) => t.id === id && t.arg === undefined)?.value as number | undefined;
    expect(indice(sb, 'arme')).toBe(indice(depart, 'arme')! + aide.arme!);
    expect(indice(sb, 'armure')).toBe((indice(depart, 'armure') ?? 0) + aide.armure!);
    for (const id of aide.traits ?? []) expect(sb.traits!.some((t) => t.id === id), id).toBe(true);
    for (const id of aide.talents ?? []) expect(fois(sb, id), id).toBe(Math.max(1, fois(depart, id)));
    montreLaFiche(racine, ent);
  });

  it('un rôle de bête : sa Compétence à 20 avances de plus, son Talent à son Maxi', () => {
    const aide = aidesDeCreation().find((a) => a.sorte === 'role')!;
    if (aide.sorte !== 'role') throw new Error('rôle attendu');
    const racine = surLeProfil();
    appliquer(racine, aide);
    const ent = ecrite(racine);
    const depart = copie(arme.id);
    const cle = `${aide.competence.id}|${aide.competence.spec ?? ''}`;
    expect(ent.creature).toEqual({ id: arme.id });
    expect(avances(ent.statblock!)[cle]).toBe((avances(depart)[cle] ?? 0) + 20);
    expect(fois(ent.statblock!, aide.talent)).toBe(Math.max(fois(depart, aide.talent), maxi(ent, aide.talent) ?? 1));
    montreLaFiche(racine, ent);
  });

  it('un PNJ de carrière : aucune aide offerte, ni leur bloc (MyEdO/game#6541)', () => {
    const racine = page();
    const profil = profilsDuBestiaire().find((p) => {
      choisir(racine, 'profil', p.id);
      presser(racine, 'mode', 'carriere');
      const ouverte = !!racine.querySelector('.carriere');
      presser(racine, 'mode', 'profil');
      return ouverte;
    })!;
    choisir(racine, 'profil', profil.id);
    presser(racine, 'mode', 'carriere');
    const ent = ecrite(racine);
    expect(ent.carrieres).toBeDefined();
    expect(racine.querySelector('.bloc.aides')).toBeNull();
  });
});
