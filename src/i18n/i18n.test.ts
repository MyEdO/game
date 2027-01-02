import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { groupLabel } from '../data/schemas/catalogue/libelles';
import { describe, it, expect } from 'vitest';
import { t, interpolate, compteEnLettres, contracter, deElide, dire, enTete, pluriel } from './index';
import { fr } from './messages/fr';
import { CHAR_LABELS, libelleDeDifficulte, DIFFICULTY_NAMES, HIT_LOCATION_LABELS, BODY_SHAPE_LOC_LABELS } from '../engine/types';
import { DEFENSE_LABEL } from '../engine/modificateursDAttaque';
import { cibleLabel } from '../engine/psychology';
import { groups, psychologies, refLabel } from '../data';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';

describe('i18n — primitive t() + catalogue FR (seam, plan → #320)', () => {
  it('résout une clé en texte FR', () => {
    expect(t('char.capacite-de-combat')).toBe('Capacité de Combat');
    expect(t('difficulty.difficile')).toBe('Difficile');
    expect(t('difficulty.cran', { nom: 'Difficile', mod: '−20' })).toBe('Difficile (−20)');
  });

  it('interpolate remplace {param} et laisse {x} intact si absent', () => {
    expect(interpolate('{actor} réussit (DR {sl}).', { actor: 'Bob', sl: 2 })).toBe('Bob réussit (DR 2).');
    expect(interpolate('{a} et {b}', { a: 'X' })).toBe('X et {b}');
    expect(interpolate('aucun param')).toBe('aucun param');
  });

  it('le point du patron tombe après une valeur qui finit sa phrase, jamais des points de suspension (#7160)', () => {
    expect(interpolate('{a} : {b}.', { a: 'Mira', b: '« Ma pinte !' })).toBe('Mira : « Ma pinte !');
    expect([interpolate('{a}.', { a: 'Fin' }), interpolate('{a}.', { a: 'Fin.' }), interpolate('{a}...', { a: 'Quoi ?' })]).toEqual(['Fin.', 'Fin.', 'Quoi ?...']);
  });

  it('« à » et « de » se contractent avec l’article en tête du nom qu’ils introduisent (#7525)', () => {
    expect(interpolate('Se rend à {a}. À {a}, loin de {de}.', { a: 'Le Stockade', de: 'Les Dalles' })).toBe('Se rend au Stockade. Au Stockade, loin des Dalles.');
    expect(interpolate('à {a} de {de}', { a: 'La Playa', de: 'Lestat' })).toBe('à La Playa de Lestat');
    expect(interpolate('Pas de chemin vers {a}, ni pour {de}.', { a: 'Le Stockade', de: 'Les Dalles' })).toBe('Pas de chemin vers le Stockade, ni pour les Dalles.');
    expect(interpolate('delà {a}, {a}', { a: 'Le Stockade' })).toBe('delà Le Stockade, Le Stockade');
    expect([deElide('Le Stockade'), deElide('Les Dalles'), deElide('La Playa'), deElide('Altdorf')]).toEqual(['du Stockade', 'des Dalles', 'de La Playa', 'd’Altdorf']);
    expect([contracter('À', 'Le Stockade'), contracter('à', 'Skeggi')]).toEqual(['Au Stockade', 'à Skeggi']);
    expect([contracter('à', 'Un homme sans bottes'), contracter('à', 'Une vieille femme')]).toEqual(['à un homme sans bottes', 'à une vieille femme']);
    expect([contracter('à', 'La tour d’Eriksson'), contracter('à', 'L’Escarpe'), contracter('à', 'La Playa')]).toEqual(['à la tour d’Eriksson', 'à l’Escarpe', 'à La Playa']);
  });

  it('un nombre s’écrit à la virgule ; « de » s’élide devant une voyelle, jamais devant « onze » (#7160)', () => {
    expect(interpolate('{n} CO, {v}', { n: 1.5, v: '1.5' })).toBe('1,5 CO, 1.5');
    expect(interpolate('Loin de {a}, près de {b}.', { a: 'Altdorf', b: 'onze lieues' })).toBe('Loin d’Altdorf, près de onze lieues.');
  });

  it('un verbe s’accorde au nom qu’il suit, « Les » ou un compte au pluriel ; sans valeur, le trou reste (MyEdO/game#7875)', () => {
    const accorde = (qui?: string | number) => interpolate('{qui} {qui:tient|tiennent}', qui === undefined ? {} : { qui });
    expect(['Le clan Eshin', 'Les Peaux-vertes', 'les forçats', 'vos gens', 1, 3].map(accorde)).toEqual(['Le clan Eshin tient', 'Les Peaux-vertes tiennent', 'les forçats tiennent', 'vos gens tiennent', '1 tient', '3 tiennent']);
    expect(accorde()).toBe('{qui} {qui:tient|tiennent}');
  });

  it('une phrase met ses noms au fil du texte, sa tête en capitale, et garde un titre entre guillemets (MyEdO/game#7875)', () => {
    expect(dire('tour.journal.arrivee', { compagnie: 'Les choses du Bois mort', lieu: 'L’Amphithéâtre' })).toBe('Les choses du Bois mort arrivent à l’Amphithéâtre.');
    expect(dire('tour.journal.mort', { heros: 'Olaf', compagnie: 'Les mercenaires de Marienburg' })).toBe('Olaf, des mercenaires de Marienburg, meurt.');
    expect(dire('tour.journal.objectifRempli', { porteur: 'Les forçats', objectif: 'Le trésor' })).toBe('Les forçats remplissent l’objectif « Le trésor ».');
  });

  it('un mot s’accorde au pluriel dès deux en valeur absolue, et à toute quantité qui n’est pas un nombre (#588)', () => {
    const accorde = (n: string | number) => interpolate('{n:Round|Rounds}', { n });
    expect([0, 1, -1, 1.5, -1.5, '1', '+1', '−1', '1,5'].map(accorde)).toEqual(Array(9).fill('Round'));
    expect([2, -2, 2.5, NaN, '2', '+3', '−2', '1d10', '1-3'].map(accorde)).toEqual(Array(9).fill('Rounds'));
    expect([1, 1.5, 2].map(pluriel)).toEqual(['', '', 's']);
  });

  it('aucun texte du catalogue ni gabarit d’enjeu n’écrit un pluriel entre parenthèses (#588)', () => {
    const cat = catalogueDuProcessus();
    const gabarits = ['stakes', 'psychologies', 'activities', 'etats'] as const;
    const textes = [...Object.entries(fr), ...gabarits.flatMap((d) => collectionDuCatalogue(d, cat).map((e) => [`${d}/${e.id}`, JSON.stringify(e)] as const))];
    expect(textes.filter(([, texte]) => /\p{L}\((?:s|x|es|nt)\)/u.test(texte))).toEqual([]);
  });

  it('aucun texte du catalogue n’écrit un genre entre parenthèses (#588)', () => {
    expect(Object.entries(fr).filter(([, texte]) => /\p{L}\((?:e|ne|le|te|se|ve|trice)\)/u.test(texte))).toEqual([]);
  });

  it('un trou du catalogue n’est jamais suivi d’un pluriel figé : le mot s’accorde à son nombre (#588)', () => {
    const invariables = new Set(['fois', 'mois', 'voix', 'pas', 'px', 'héros', 'acquis', 'pris', 'après', 'aux', 'dans', 'depuis', 'des', 'dès', 'désormais', 'envers', 'hors', 'les', 'mais', 'moins', 'plus', 'sans', 'sous', 'tous', 'toutes', 'vers', 'vous']);
    const trousDeNom = new Set(['objet', 'compagnie', 'gravite', 'metier', 'oubli']);
    const figes = ([cle, texte]: readonly [string, string]) =>
      [...texte.matchAll(/\{(\w+)(?::[^}]*)?\}[ \u00a0]+(?:(?:PB|PA|PX|DR|Enc|m|km|min|h)[ \u00a0]+)?(\p{L}+[sx])(?![\p{L}’'])/gu)].filter(([, trou, mot]) => !trousDeNom.has(trou) && !invariables.has(mot)).map(([lu]) => `${cle} : ${lu}`);
    expect(figes(['x', '{n} jours, {n} PB perdus, {n:autre|autres} personnes, {n} fois, {n} {n:jour|jours}'])).toEqual(['x : {n} jours', 'x : {n} PB perdus', 'x : {n:autre|autres} personnes']);
    expect(Object.entries(fr).flatMap(figes)).toEqual([]);
  });

  it('les maps de labels DÉRIVENT du catalogue (source unique, parité verbatim)', () => {
    expect(CHAR_LABELS['capacite-de-combat']).toBe(t('char.capacite-de-combat'));
    expect(CHAR_LABELS.sociabilite).toBe('Sociabilité');
    expect(DIFFICULTY_NAMES.tresFacile).toBe(t('difficulty.tresFacile'));
    expect(libelleDeDifficulte('tresFacile', '4e')).toBe('Très Facile (+60)'); // LDB 12 l.145
    expect(DIFFICULTY_NAMES.tresDifficile).toBe('Très Difficile'); // LDB 12 l.151
    expect(libelleDeDifficulte('intermediaire', '4e')).toBe('Intermédiaire (+0)');
    // Difficultés extrêmes EDO (App.2) : noms dérivés du catalogue comme les autres, modificateur de la table.
    expect(DIFFICULTY_NAMES.presqueImpossible).toBe(t('difficulty.presqueImpossible'));
    expect(libelleDeDifficulte('presqueImpossible', '4e')).toBe('Presque Impossible (−40)');
    expect(libelleDeDifficulte('impossible', '4e')).toBe('Impossible (−50)');
    expect(HIT_LOCATION_LABELS.tete).toBe(t('hitloc.tete'));
    expect(HIT_LOCATION_LABELS.jambeD).toBe('Jambe droite');
    expect(DEFENSE_LABEL.parade).toBe('Parade');
    expect(BODY_SHAPE_LOC_LABELS.quadrupede.brasG).toBe('Membre antérieur gauche');
    expect(BODY_SHAPE_LOC_LABELS.oiseau.brasG).toBe(t('hitloc.oiseau.brasG'));
    // Le libellé d'un type psy CIBLÉ DÉRIVE de psychology.json (donnée app-owned, comme etats.json),
    // pas du catalogue t().
    expect(cibleLabel('animosite')!.label).toBe(refLabel('psychologies', { id: 'animosite' }));
    expect(cibleLabel('haine')!.icon).toBe('drapeau/hostilite'); // icône du registre <Icon>, portée par la donnée
  });

  it('garde `out.*` : aucune clé ne re-imprime le jet (roll/sl/drow, ou {target} en paire avec {roll}) — #295 Lot 0 Décision 1b/ceinture', () => {
    const offenders = Object.entries(fr)
      .filter(([k]) => k.startsWith('out.'))
      .filter(([, v]) => /\{(roll|sl|drow)\}/.test(v) || (/\{target\}/.test(v) && /\{roll\}/.test(v)));
    expect(offenders).toEqual([]);
  });

  it('chute (#700) : une longueur ne se sépare jamais de son unité — espace INSÉCABLE entre la valeur et « m »', () => {
    // Juge-vision de #700, modale « Chute volontaire » à 360px : « (chute de 2 » / « m) ». Chaque clé
    // de chute est RENDUE (tous ses trous remplis par une longueur) : aucune valeur suivie d'une espace
    // ordinaire puis de « m », et celles qui disent une longueur la collent par U+00A0.
    const cles = (Object.keys(fr) as (keyof typeof fr)[]).filter((k) => /^fall\.(modale|situation|option)\.|^journal\.chute(\.table)?$|^ecran\.chute$/.test(k));
    const rendus = cles.map((k) => [k, interpolate(fr[k], new Proxy({}, { get: () => 2, has: () => true }) as Record<string, number>)] as const);
    expect(rendus.filter(([, v]) => /\d[ \t]m\b/.test(v)).map(([k]) => k), 'unité orpheline possible : espace ordinaire avant « m »').toEqual([]);
    const colles = rendus.filter(([, v]) => /\d\u00a0m\b/.test(v)).map(([k]) => k);
    expect(colles).toEqual(expect.arrayContaining(['fall.option.sauter', 'fall.option.suspendreSauter', 'fall.option.suspendreTenter', 'fall.modale.denivele', 'journal.chute', 'journal.chute.table', 'ecran.chute']));
  });

  it('un paramètre qui nomme une entrée de donnée n’accepte que son libellé minté, jamais l’id (#3045)', () => {
    const psy: string = psychologies[0].id;
    const groupe: string = groups[0].id;
    // @ts-expect-error — un id de psychologie n'est pas un libellé
    void t('op.sansPsychologieAFinir', { name: 'n', psych: psy });
    // @ts-expect-error — un id de Groupe n'est pas un libellé
    void t('ref.armeDuGroupeAuChoix', { groupe });
    // @ts-expect-error — un nom de Talent écrit en dur n'est pas un libellé
    void t('step.sansPeur', { skill: refLabel('psychologies', { id: psy }), talent: 'Sans Peur' });
    expect(t('op.sansPsychologieAFinir', { name: 'n', psych: refLabel('psychologies', { id: psy }) })).toContain(refLabel('psychologies', { id: psy }));
    expect(t('ref.armeDuGroupeAuChoix', { groupe: groupLabel(groupe, catalogueDuProcessus()) })).toContain(groupLabel(groupe, catalogueDuProcessus()));
  });
});

describe('les comptes en lettres et la tête de phrase', () => {
  it('qui reste hors de vue se nomme en minuscule au fil de la phrase, en capitale à sa tête', () => {
    const inconnu = t('vision.horsDeVue');
    expect(interpolate('{a} touche {b}. {b} tombe aux pieds de {a}.', { a: inconnu, b: inconnu })).toBe('Quelqu’un touche quelqu’un. Quelqu’un tombe aux pieds de quelqu’un.');
  });

  it('un compte de 0 à 20 s’écrit en lettres, accordé au féminin quand il s’en distingue ; au-delà, en chiffres', () => {
    expect([0, 1, 6, 7, 12, 17, 20].map((n) => compteEnLettres(n))).toEqual(['zéro', 'un', 'six', 'sept', 'douze', 'dix-sept', 'vingt']);
    expect([compteEnLettres(1, 'f'), compteEnLettres(6, 'f')]).toEqual(['une', 'six']);
    expect([compteEnLettres(21), compteEnLettres(-1), compteEnLettres(2.5)]).toEqual(['21', '-1', '2.5']);
  });

  it('en tête de phrase, la première lettre en capitale, accentuée comprise', () => {
    expect([enTete(compteEnLettres(12, 'f')), enTete('éclaireuse'), enTete('')]).toEqual(['Douze', 'Éclaireuse', '']);
  });
});
