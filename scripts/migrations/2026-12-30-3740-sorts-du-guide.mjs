/**
 * Migration #3740 — les 39 Sorts du *Guide fan v4.5* de Frenchy (`guide-frenchy`, HCVM) restés hors du catalogue : 37 y
 * sont, sous leur nom officiel, depuis que leur livre est entré ; Sanctuaire et Crue Mortelle les rejoignent, et chacun se
 * pose sur les profils du guide qui l'impriment. Second chantier après `2026-11-08-3666-sorts-guide-frenchy.mjs`.
 *
 * GESTES, chacun sur sa seule forme d'avant (#3080) :
 *  1. `spells.json` : `NEUFS`, absents du catalogue — Sanctuaire adresse le bloc de MSR 54 (`prouver`), Crue Mortelle porte
 *     la cellule « Effet » du guide, p. 503, VERBATIM (extraction de `31b6c588b4^`) ;
 *  2. `gods.json` : Sanctuaire entre aux Miracles de Sigmar ;
 *  3. `spells.json` : `SANS_LE_BATON`, le NI, la Portée et la Durée que le guide imprime pour le seul lanceur de sa table (son bâton, son
 *     Bonus de Force Mentale) redeviennent ceux du Sort publié ;
 *  4. `creatures.json` : `POSES`, relevées aux tables de Sorts du guide par leur titre VO, sur un profil du guide qui ne
 *     porte pas le Sort.
 *
 * Entrées : les trois fichiers (écrits), `Source/**`, `src/data/books.json`. Sort de `POSES` ou profil absent, preuve qui
 * échoue, fichier hors de `serializeDataset` : RIEN n'est écrit, sortie 1 nominative. IDEMPOTENT.
 */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';
import { prouver } from '../source/lieux.mjs';

const donnee = (nom) => fileURLToPath(new URL(`../../src/data/${nom}.json`, import.meta.url));

const ops = (on, ...liste) => ({ kind: 'effet', effet: { type: 'ops', on, ops: liste } });
const suite = (...etapes) => ({ kind: 'sequence', etapes });
const duGroupe = (id) => ({ kind: 'has', who: 'target', what: 'group', ref: { id } });
const IMPIES = { kind: 'any', of: [duGroupe('mort-vivant'), duGroupe('demon')] };

const SANCTUAIRE = {
  id: 'sanctuaire', type: 'spells', label: 'Sanctuaire', famille: 'invocation', ecole: 'Invocation', subType: 'Sigmar', cn: null,
  range: { kind: 'self' },
  target: { kind: 'area', span: 'radius', metres: { charOf: 'sociabilite' }, maison: 'Le Miracle est centré sur qui l’invoque : sa Portée, (Sociabilité) mètres, est le rayon de sa Zone d’Effet (MSR 54 l.179).' },
  duration: { kind: 'rounds', value: { bonusOf: 'sociabilite' } },
  desc: "Vous faites appel à la juste puissance de Sigmar pour juger les personnes malfaisantes et les éloigner de votre présence. Les Personnages se trouvant dans la zone d'effet du Miracle bénéficient d'un bonus de +20 pour résister à la Peur et à la Terreur. Aucun mort-vivant ni aucune créature démoniaque ne peut entrer dans la zone ni attaquer ceux qui s'y trouvent. Les créatures qui se trouvent dans la Portée de ce Miracle au moment de l'invocation tenteront de s'en éloigner. Ce miracle est centré sur le Personnage qui l'a invoqué. Pendant sa durée, il ne peut ni bouger ni effectuer d'autres actions que de condamner vigoureusement les personnes malveillantes au nom de Sigmar.",
  effects: suite(ops('caster',
    { op: 'zone', shape: 'disc', who: { kind: 'not', of: IMPIES }, passive: [
      { op: 'testMod', amount: 20, contexte: 'psych', psychTypes: ['peur', 'terreur'] },
      { op: 'inattaquable', groupes: ['mort-vivant', 'demon'] },
    ] },
    { op: 'zone', shape: 'disc', who: IMPIES, barriere: {}, passive: [{ op: 'tourImpose', geste: 'fuir' }] },
    { op: 'restriction', gating: { action: 'none', movement: 'none' } })),
  source: { book: 'mort-sur-le-reik', page: 78, note: 'MSR 54 l.177' },
};
const ADRESSE_DU_SANCTUAIRE = { ch: '54', sec: 'nouveau-miracle-de-sigmar-sanctuaire', secOcc: 1, b0: 2, b1: 2 };

const note = (journal, ligne) => `NI et Domaine : The Enemy Within - Developer Diary #${journal}, l.${ligne} ; le guide imprime le NI bâton compris`;
const sol = (terrain, sur) => ({ op: 'zone', shape: 'disc', radiusM: 1000, sol: { terrain: { id: terrain }, sur: { id: sur } } });
const auMetre = (...liste) => ({ kind: 'si', condition: { kind: 'slThreshold', op: '>=', value: 4 }, alors: ops('caster', ...liste) });
const NOYER = ops('target', { op: 'kill' });
const etat = (id) => ({ kind: 'compare', subject: { who: 'target', etat: id }, op: '>=', value: 1 });
const CRUE = {
  id: 'crue-mortelle', type: 'spells', label: 'Crue Mortelle', famille: 'arcane', ecole: 'Magie des Arcanes', subType: 'Sorcellerie', domain: { id: 'sorcellerie' }, cn: 14,
  range: { kind: 'distance', value: { bonusOf: 'force-mentale' }, unite: 'm' }, target: { kind: 'count', n: 1 },
  duration: { kind: 'clock', value: 1, unite: 'hours' },
  desc: 'Pour lancer ce sort, le mage doit noyer une personne volontairement. Une fois le sort lancé, le niveau des eaux monte ou descend, au choix du mage, dans un rayon de 1 kilomètre. Le niveau d’eau change de 30 centimètres par DR du Test de Langue (Magick). En fonction de la topographie, la vague peut emporter des personnes, détruire des ponts de bois, endommager des moulins, détruire des récoltes…',
  effects: {
    kind: 'choix', invite: 'Que font les eaux ?', options: [
      { id: 'monter', label: 'Elles montent', flow: suite(NOYER, auMetre(sol('eau', 'eau-peu-profonde'))) },
      { id: 'champs', label: 'Elles montent sur les champs', flow: suite(NOYER, auMetre(sol('eau', 'eau-peu-profonde'), { op: 'poserLEtatDuLieu', etatDuLieu: 'pourrie', duration: { n: 0, unite: 'saisons' } })) },
      { id: 'descendre', label: 'Elles descendent', flow: suite(NOYER, auMetre(sol('eau-peu-profonde', 'eau'))) },
    ],
  },
  source: { book: 'guide-frenchy', page: 503, note: note(10, 168) }, titreVO: 'Swell River',
  conditionDeLancement: { kind: 'all', of: [{ kind: 'terrain', who: 'target', est: ['eau', 'eau-peu-profonde'] }, { kind: 'any', of: [etat('inconscient'), etat('empetre')] }] },
  maison: 'Valeur maison : le noyé est tenu dans l’eau, Inconscient ou Empêtré. À 4 DR, soit plus d’un mètre, une eau où l’on a pied devient profonde, ou l’inverse ; en deçà, la scène ne change pas. Ce que la vague emporte d’autre « peut » l’être « en fonction de la topographie » (HCVM p. 503) : l’auteur de la scène le pose.',
};
const NEUFS = [SANCTUAIRE, CRUE];

const FM = 'force-mentale';
/** Sort du guide → ses champs `[avant, après]`, relevés au Sort publié. */
const SORCIER = { subType: [null, 'Sorcellerie'], domain: [undefined, { id: 'sorcellerie' }] };
const SANS_LE_BATON = {
  'algues-cruelles': { ...SORCIER, cn: [5, 6], range: [{ kind: 'distance', value: 90, unite: 'm' }, { kind: 'distance', value: { charOf: FM }, unite: 'm' }], 'target.metres': [9, { bonusOf: FM }], source: [{ book: 'guide-frenchy', page: 503 }, { book: 'guide-frenchy', page: 503, note: note(10, 162) }] },
  'vague-scelerate': { ...SORCIER, cn: [11, 12], 'target.metres': [9, { bonusOf: FM }], source: [{ book: 'guide-frenchy', page: 503 }, { book: 'guide-frenchy', page: 503, note: note(10, 88) }] },
  'avatar-du-rat-cornu': { cn: [4, 6], duration: [{ kind: 'rounds', value: 5 }, { kind: 'rounds', value: { bonusOf: FM } }], source: [{ book: 'guide-frenchy', page: 418 }, { book: 'guide-frenchy', page: 418, note: 'NI et Durée : The Enemy Within - Developer Diary #18, l.71 ; le guide les imprime bâton et Bonus du lanceur compris' }] },
};

/** Sort → profils du guide dont la table l'imprime, sous le titre VO de son livre. */
export const POSES = {
  sanctuaire: ['pretre-de-sigmar'],
  'ecouler-le-butin': ['pretre-voleur-de-ranald-niveau-3'],
  'visage-du-pauvre': ['pretre-voleur-de-ranald-niveau-3'],
  's-en-sortir-a-la-parole': ['pretre-voleur-de-ranald-niveau-3'],
  rebouteux: ['maitre-des-taillis'],
  fertilite: ['maitre-des-taillis'],
  trankraft: ['maitre-des-taillis'],
  'abondance-de-rhya': ['grande-pretresse-de-rhya'],
  'apprivoisement-de-rhya': ['grande-pretresse-de-rhya'],
  'festin-de-la-nature': ['haut-pretre-rodeur-de-taal'],
  'paix-de-taal': ['haut-pretre-rodeur-de-taal'],
  'voie-des-terres-sauvages': ['haut-pretre-rodeur-de-taal'],
  'torpeur-soporifique': ['heraut-exalte-de-slaanesh', 'gardien-des-secrets-de-slaanesh', 'gardien-des-secrets-exalte-de-slaanesh'],
  'aura-de-consentement': ['gardien-des-secrets-exalte-de-slaanesh'],
  'trepas-invisible': ['maitre-assassin'],
  'mots-agiles': ['shaman-gobelin', 'grand-shaman-gobelin', 'fongus-de-mork'],
  demangeaisons: ['shaman-gobelin', 'grand-shaman-gobelin', 'fongus-de-mork'],
  'grande-rancune-verte': ['fongus-de-mork'],
  'cognez-les-les-gars': ['shaman-orc', 'grand-shaman-orc', 'fongus-de-gork'],
  'brise-os': ['vieille-sorciere-troll-des-marais', 'affreuse-vieille-sorciere-troll-des-marais'],
  'crue-mortelle': ['affreuse-vieille-sorciere-troll-des-marais'],
  'invitation-de-vanhel-a-la-danse-macabre': ['magister-mortis', 'seigneur-vampire'],
};

const echecs = [];
const lire = (nom) => {
  const texte = fs.readFileSync(donnee(nom), 'utf8'), doc = JSON.parse(texte);
  if (serializeDataset(doc) !== texte) echecs.push(`${nom}.json : formatage hors serializeDataset`);
  return { nom, texte, doc };
};
const [spells, gods, creatures] = ['spells', 'gods', 'creatures'].map(lire);

for (const neuf of NEUFS) {
  if (spells.doc.some((s) => s.id === neuf.id)) continue;
  if (neuf !== SANCTUAIRE) { spells.doc.push(neuf); continue; }
  const preuve = prouver(neuf, ADRESSE_DU_SANCTUAIRE);
  if (preuve.erreur) { echecs.push(preuve.erreur); continue; }
  spells.doc.push(Object.fromEntries(Object.entries(neuf).map(([k, v]) => (k === 'desc' ? ['descRef', preuve.ref] : [k, v]))));
}
const pareil = (a, b) => JSON.stringify(a) === JSON.stringify(b);
for (const [id, champs] of Object.entries(SANS_LE_BATON)) {
  const i = spells.doc.findIndex((s) => s.id === id);
  if (i < 0) { echecs.push(`${id} : absent de spells.json`); continue; }
  for (const [chemin, [avant, apres]] of Object.entries(champs)) {
    const [champ, tete] = chemin.split('.').reverse();
    const sort = tete ? spells.doc[i][tete] : spells.doc[i];
    if (pareil(sort[champ], apres)) continue;
    if (!pareil(sort[champ], avant)) { echecs.push(`${id}.${chemin} : ni la valeur d'avant, ni celle d'après`); continue; }
    if (champ in sort) sort[champ] = apres;
    else spells.doc[i] = Object.fromEntries(Object.entries(spells.doc[i]).flatMap(([k, v]) => (k === 'cn' ? [[champ, apres], [k, v]] : [[k, v]])));
  }
}
const sigmar = gods.doc.find((g) => g.id === 'sigmar');
if (!sigmar) echecs.push('gods.json : sigmar absent');
else if (!sigmar.miracles.includes(SANCTUAIRE.id)) sigmar.miracles = [...sigmar.miracles, SANCTUAIRE.id].sort();
let poses = 0;
for (const [sort, profils] of Object.entries(POSES)) {
  if (!spells.doc.some((s) => s.id === sort)) echecs.push(`${sort} : absent de spells.json`);
  for (const id of profils) {
    const profil = creatures.doc.find((c) => c.id === id && c.source?.book === 'guide-frenchy');
    if (!profil) { echecs.push(`${id} : profil du guide absent de creatures.json`); continue; }
    if (profil.spells.includes(sort)) continue;
    profil.spells.push(sort);
    poses += 1;
  }
}
if (echecs.length) {
  console.error(`#3740 — rien n'est écrit :\n  ${echecs.join('\n  ')}`);
  process.exit(1);
}
for (const { nom, texte, doc } of [spells, gods, creatures]) {
  const apres = serializeDataset(doc);
  if (apres !== texte) fs.writeFileSync(donnee(nom), apres);
}
console.log(`#3740 — ${poses} pose(s).`);
