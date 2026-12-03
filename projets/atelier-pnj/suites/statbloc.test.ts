// @vitest-environment jsdom
/** Le mode statbloc de l'atelier écrit le statbloc du personnage, copié d'un profil du bestiaire
 *  (`statblockDeLaCreature`), son `label` posé, et chaque champ édité ; une aide de création de chaque sorte écrit le
 *  statbloc qu'elle dit ; un PNJ de carrière ne se voit offrir aucune aide, et l'écran dit pourquoi. La fiche montrée
 *  est celle que rend le noyau pour l'entité écrite. MyEdO/game#5705 */
import { beforeEach, describe, expect, it } from 'vitest';
import { bonusDe, entreeDe, fautesDeLEntite, ficheEditee, emptyNarratif, statblockDeLaCreature, type CharKey, type SceneEntity } from '../../../src/noyau';
import { aidesDeCreation, caracteristiqueDeLaCompetence, profilsDuBestiaire, refusDesAides, type Statbloc } from '../atelier';
import type { Aide } from '../aides';
import { cat, choisir, ecrite, montreLaFiche, page, POS, presser } from './page.testkit';

/** Le personnage `id` au statbloc `statblock`, nommé de son libellé. */
const auStatbloc = (statblock: Statbloc, id = 'pnj-0'): SceneEntity => ({ id, kind: 'personnage', pos: POS, statblock, label: statblock.label });
/** Le statbloc copié du profil `profil`. */
const copie = (profil: string): Statbloc => statblockDeLaCreature(entreeDe('creatures', profil, cat)!);
/** Les profils dont le statbloc copié est un personnage sans faute. */
const profils = profilsDuBestiaire().filter((p) => !fautesDeLEntite(auStatbloc(copie(p.id)), cat).length);
/** Un profil sans faute dont le statbloc a des Compétences et un Trait Arme chiffré sans argument. */
const arme = profils.find((p) => copie(p.id).skills?.length && copie(p.id).traits?.some((t) => t.id === 'arme' && t.arg === undefined && typeof t.value === 'number'))!;
/** La valeur de `k` au profil de `sb`. */
const v = (sb: Statbloc, k: CharKey): number => sb.char[k] ?? 0;
/** Le Bonus de la Caractéristique `k` du personnage `ent`, lu par le noyau. */
const bonus = (ent: SceneEntity, k: CharKey): number => bonusDe(ficheEditee(ent, emptyNarratif(), cat)!, k, undefined, cat);
/** Le Maxi du Talent `id` pour `ent`, tel que l'aide le lit au catalogue. */
function maxi(ent: SceneEntity, id: string): number | undefined {
  const max = entreeDe('talents', id, cat)?.max;
  return typeof max === 'number' ? max : max && typeof max === 'object' ? bonus(ent, max.bonusOf) : undefined;
}
/** `sb` dont chaque Compétence garde ses avances quand son profil devient `char`. */
const gardeLesAvances = (sb: Statbloc, char: Statbloc['char']): Statbloc => ({
  ...sb, char, skills: sb.skills?.map((s) => ({ ...s, value: s.value - v(sb, caracteristiqueDeLaCompetence(s.id)) + (char[caracteristiqueDeLaCompetence(s.id)] ?? 0) })),
});

/** `sb` où le Talent `id` est pris `fois` fois au moins, à sa place s'il y est, ajouté sinon. */
function auTalentAttendu(sb: Statbloc, id: string, fois: number): Statbloc {
  const talents = [...(sb.talents ?? [])];
  const i = talents.findIndex((x) => x.id === id && x.spec === undefined);
  const times = Math.max(fois, i >= 0 ? talents[i].times ?? 1 : 1);
  const talent = { id, ...(times > 1 ? { times } : {}) };
  if (i >= 0) talents[i] = { ...talents[i], ...talent };
  else talents.push(talent);
  return { ...sb, talents };
}

beforeEach(() => localStorage.clear());

describe('mode statbloc', () => {
  it('copie le profil du bestiaire, pose le label, et écrit chaque champ édité', () => {
    const racine = page();
    choisir(racine, 'profil', arme.id);
    presser(racine, 'mode', 'statbloc');
    let sb = copie(arme.id);
    montreLaFiche(racine, auStatbloc(sb));
    expect(ecrite(racine)).toEqual(auStatbloc(sb));

    choisir(racine, 'car', String(v(sb, 'force') + 7), 3);
    sb = { ...sb, char: { ...sb.char, force: v(sb, 'force') + 7 } };
    const competence = [...racine.querySelector<HTMLSelectElement>('[data-a="ajouterAuStatbloc"][data-sorte="skills"]')!.options].map((o) => o.value)
      .find((id) => id && !sb.skills!.some((s) => s.id === id) && !entreeDe('skills', id, cat)!.specsSource)!;
    choisir(racine, 'ajouterAuStatbloc', competence, 0);
    sb = { ...sb, skills: [...sb.skills!, { id: competence, value: v(sb, caracteristiqueDeLaCompetence(competence)) }] };
    const rang = sb.skills!.length - 1;
    const ligne = racine.querySelector(`.entree-du-statbloc[data-sorte="skills"][data-rang="${rang}"] [data-champ="value"]`) as HTMLInputElement;
    ligne.value = '63';
    ligne.dispatchEvent(new Event('change', { bubbles: true }));
    sb = { ...sb, skills: sb.skills!.map((s, i) => (i === rang ? { ...s, value: 63 } : s)) };
    const talent = [...racine.querySelector<HTMLSelectElement>('[data-a="ajouterAuStatbloc"][data-sorte="talents"]')!.options].map((o) => o.value)
      .find((id) => id && !(sb.talents ?? []).some((t) => t.id === id) && !entreeDe('talents', id, cat)!.specsSource)!;
    choisir(racine, 'ajouterAuStatbloc', talent, 1);
    sb = { ...sb, talents: [...(sb.talents ?? []), { id: talent }] };
    presser(racine, 'retirerDuStatbloc');
    sb = { ...sb, skills: sb.skills!.slice(1) };
    montreLaFiche(racine, auStatbloc(sb));
    expect(ecrite(racine)).toEqual(auStatbloc(sb));
  });
});

describe('aides de création', () => {
  /** La page en statbloc du profil `arme`, l'aide `aide` appliquée au Niveau `niveau`. */
  function applique(aide: Aide, niveau = 1): HTMLElement {
    const racine = page();
    choisir(racine, 'profil', arme.id);
    choisir(racine, 'aide', `${aide.sorte}:${aide.id}`);
    if (aide.sorte === 'modele') choisir(racine, 'niveauDAide', String(niveau));
    presser(racine, 'appliquerAide');
    return racine;
  }

  it('un modèle de carrière : 5 avances par Niveau à ses Caractéristiques et Compétences, ses Talents, ses possessions', () => {
    const aide = aidesDeCreation().find((a) => a.sorte === 'modele')!;
    if (aide.sorte !== 'modele') throw new Error('modèle attendu');
    const racine = applique(aide, 2);
    expect(racine.querySelector('.message[role="status"]')!.textContent).toBe(`${aide.label} appliqué.${aide.horsCatalogue.length ? ` Hors du catalogue, non écrit : ${aide.horsCatalogue.join(', ')}.` : ''}`);
    const depart = copie(arme.id);
    const char = { ...depart.char };
    for (const k of aide.caracteristiques) if (char[k] !== undefined) char[k] = char[k]! + 10;
    let sb = gardeLesAvances(depart, char);
    for (const c of aide.competences) {
      const k = caracteristiqueDeLaCompetence(c.id);
      const i = sb.skills!.findIndex((s) => s.id === c.id && s.spec === c.spec);
      const value = v(sb, k) + Math.max(i >= 0 ? sb.skills![i].value - v(sb, k) : 0, 10);
      sb = { ...sb, skills: i >= 0 ? sb.skills!.map((s, j) => (j === i ? { ...s, value } : s)) : [...sb.skills!, { id: c.id, ...(c.spec ? { spec: c.spec } : {}), value }] };
    }
    const avant = auStatbloc(sb);
    for (const id of aide.talents) sb = auTalentAttendu(sb, id, Math.max(1, Math.min(2, maxi(avant, id) ?? 2)));
    const inventaire: Record<string, boolean> = {};
    for (const id of aide.possessions) inventaire[id] = true;
    const ent = ecrite(racine);
    expect(ent).toEqual({ ...auStatbloc(sb), inventaire });
    montreLaFiche(racine, ent);
  });

  it('un renfort : son profil ajouté, Arme et Armure augmentées, ses Traits et Talents', () => {
    const aide = aidesDeCreation().filter((a) => a.sorte === 'renfort').reverse()[0];
    if (aide.sorte !== 'renfort') throw new Error('renfort attendu');
    const racine = applique(aide);
    const depart = copie(arme.id);
    const char = { ...depart.char };
    for (const [k, plus] of Object.entries(aide.profil) as [CharKey, number][]) if (char[k] !== undefined) char[k] = char[k]! + plus;
    let sb = gardeLesAvances(depart, char);
    const traits = sb.traits!.map((t) => (t.id === 'arme' && t.arg === undefined && typeof t.value === 'number' ? { ...t, value: t.value + aide.arme! } : t));
    const armure = traits.findIndex((t) => t.id === 'armure' && t.arg === undefined);
    if (armure >= 0) traits[armure] = { ...traits[armure], value: (traits[armure].value as number) + aide.armure! };
    else traits.push({ id: 'armure', value: aide.armure! });
    for (const id of aide.traits ?? []) if (!traits.some((t) => t.id === id && t.arg === undefined)) traits.push({ id });
    sb = { ...sb, traits };
    for (const id of aide.talents ?? []) sb = auTalentAttendu(sb, id, 1);
    const ent = ecrite(racine);
    expect(ent).toEqual(auStatbloc(sb));
    montreLaFiche(racine, ent);
  });

  it('un rôle de bête : sa Compétence à +20, son Talent à son Maxi', () => {
    const aide = aidesDeCreation().find((a) => a.sorte === 'role')!;
    if (aide.sorte !== 'role') throw new Error('rôle attendu');
    const racine = applique(aide);
    let sb = copie(arme.id);
    const k = caracteristiqueDeLaCompetence(aide.competence.id);
    const i = sb.skills!.findIndex((s) => s.id === aide.competence.id && s.spec === aide.competence.spec);
    sb = { ...sb, skills: i >= 0 ? sb.skills!.map((s, j) => (j === i ? { ...s, value: s.value + 20 } : s)) : [...sb.skills!, { ...aide.competence, value: v(sb, k) + 20 }] };
    sb = auTalentAttendu(sb, aide.talent, maxi(auStatbloc(sb), aide.talent) ?? 1);
    const ent = ecrite(racine);
    expect(ent).toEqual(auStatbloc(sb));
    montreLaFiche(racine, ent);
  });

  it('un PNJ de carrière : aucune aide offerte, et l’écran dit pourquoi', () => {
    const racine = page();
    const profil = profilsDuBestiaire().find((p) => {
      choisir(racine, 'profil', p.id);
      presser(racine, 'mode', 'carriere');
      const ouverte = !!racine.querySelector('[data-a="carriere"]');
      presser(racine, 'mode', 'profil');
      return ouverte;
    })!;
    choisir(racine, 'profil', profil.id);
    presser(racine, 'mode', 'carriere');
    const ent = ecrite(racine);
    expect(ent.carrieres).toBeDefined();
    expect(racine.querySelector('[data-a="appliquerAide"]')).toBeNull();
    expect(racine.querySelector('.aides .message')!.textContent).toBe(refusDesAides(ent));
  });
});
