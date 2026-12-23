/**
 * Migration #738 — chaque créature du bestiaire dit si elle se récolte, et à quelle rareté.
 *
 *   fichier            champ                                       avant    après
 *   `creatures.json`   `harvest` { rarity, maison }                absent   les espèces de `COTES`
 *   `creatures.json`   `genre`, après `folder`                     absent   les variantes de `VARIANTES`
 *   `creatures.json`   `grantGroups` de ces variantes              posé     sans les Groupes que le genre accorde
 *   `creatures.json`   `sansRecolte`                               absent   les créatures de `SANS_RECOLTE`
 *   `groups.json`      `sansRecolte`                               absent   les Groupes de `GROUPES_SANS_RECOLTE`
 *   `recolte.json`     `seuilParDangerosite` et sa provenance      absent   posés
 *
 * Les cotes imprimées (ZI 13 l.319-385) restent telles quelles.
 *
 * Entrées : src/data/creatures.json, src/data/groups.json, src/data/recolte.json (lus et écrits). `MIGRATION_738_RACINE`
 * substitue la racine du dépôt (preuve sur copie). Une variante garde ses Groupes et reçoit ceux de son genre. Un fichier
 * hors de son formatage : ARRÊT nominatif (exit 1), AUCUNE écriture. Rejouée sur l'arbre migré : no-op byte-identique.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';

const RACINE = process.env.MIGRATION_738_RACINE ?? fileURLToPath(new URL('../../', import.meta.url));

/** [rareté, raison, ids] */
const COTES = [
  ['commune', 'Bête commune des forêts, comme le Chat sauvage (ZI 13 l.333).', 'loup sanglier renard'],
  ['commune', 'Petit gibier que chacun piège, plus répandu encore que le Chat sauvage (ZI 13 l.333).', 'lapin ecureuil hermine loutre'],
  ['commune', 'Bête des haies et des mares, aussi répandue que le Chat sauvage (ZI 13 l.333).', 'serpent grenouille'],
  ['commune', 'Vermine de toutes les caves, aussi répandue que le Chat sauvage (ZI 13 l.333).', 'rat-geant chauves-souris-ordinaire nuees'],
  ['commune', 'Oiseau commun des campagnes, loin du Faucon des Montagnes Grises (ZI 13 l.345).', 'corneille hiboux-ordinaire'],
  ['commune', 'Poisson des rivières, comme le Brochet du Stir (ZI 13 l.329).', 'anguille-du-reik'],
  ['limitee', 'Grande bête sauvage que le chasseur rencontre peu, comme le Rhinox (ZI 13 l.373).', 'ours bison'],
  ['limitee', 'Rapace de nos contrées, moins rare que le Faucon des Montagnes Grises (ZI 13 l.345).', 'aigle faucon vautours'],
  ['limitee', 'Araignée géante des bois, comme la Mangeuse d’hommes de la Drakwald (ZI 13 l.360).', 'araignee-geante'],
  ['limitee', 'Squig, à la cote du livre (ZI 13 l.378).', 'squig-des-cavernes'],
  ['limitee', 'Sangsue géante, comme la Sangsue caméléon (ZI 13 l.374).', 'sangsue-geante'],
  ['limitee', 'Petite bête devenue géante, comme l’Arachnarok parmi les araignées (ZI 13 l.326).', 'chauve-souris-geantes grenouilles-geantes castors-geants escargots-geants crabes-geants grignoteurs'],
  ['limitee', 'Prise que les pêcheurs ramènent parfois, plus rare que le Brochet du Stir (ZI 13 l.329).', 'stylet requins vivaneau-carnivore'],
  ['limitee', 'Mort relevé en nombre, moins rare que le Revenant (ZI 13 l.372).', 'zombie squelette goule-de-crypte'],
  ['limitee', 'Horreur rampante des sous-bois, comme l’Amibe (ZI 13 l.323).', 'ronce-de-sang vers-vegetaux'],
  ['rare', 'Troll, comme le Troll des rivières (ZI 13 l.381).', 'troll'],
  ['rare', 'Géant à deux têtes, comme le Géant (ZI 13 l.346).', 'ettin-maudit'],
  ['rare', 'Monstre des marais, comme le Ver des marais (ZI 13 l.381).', 'bete-des-marais pieuvre-des-tourbieres fimir'],
  ['rare', 'Bête ailée des montagnes, comme le Griffon (ZI 13 l.350).', 'demigriffon hyppogriffe pegase manticore harpies'],
  ['rare', 'Monstre à écailles redouté, comme la Vouivre (ZI 13 l.385).', 'basilic hydre'],
  ['rare', 'Bête de guerre des ogres, plus rare que le Rhinox (ZI 13 l.373).', 'mournfang'],
  ['rare', 'Mort relevé par une nécromancie peu commune, comme le Revenant (ZI 13 l.372).', 'loup-funeste charognard monture-decharne crane-volant'],
  ['rare', 'Bête marine que peu de marins ramènent, comme la Sirène (ZI 13 l.376).', 'crabe-boxeur anguille-macheprise baudroye palourde-des-sables'],
  ['rare', 'Rapace géant de nos contrées, comme le Faucon des Montagnes Grises (ZI 13 l.345).', 'hiboux-geants'],
  ['rare', 'Vermine géante des lieux reculés, comme le Ver des marais (ZI 13 l.381).', 'scorpions-geants scarabees-geants vers-lanternes'],
  ['rare', 'Monstre des profondeurs, comme le Trégara (ZI 13 l.380).', 'corail-des-cavernes charogneur ambull ostrix geckomandre troglodytes gargouilles'],
  ['rare', 'Monstre que peu ont vu et ramené, comme le Cornu (ZI 13 l.338).', 'monstres-de-la-pourriture cauchemars predateur-sanglant'],
  ['rare', 'Fauve des contrées lointaines, comme le Trégara (ZI 13 l.380).', 'gorilles crocodiles jaguars tigres-a-dents-de-sabre'],
  ['exotique', 'Dragon ou parent des dragons, comme le Dragon de la forêt (ZI 13 l.342).', 'dragon dragon-ogres dragons-zombies'],
  ['exotique', 'Monstre du Chaos que peu ont vu vivant, comme la Chimère (ZI 13 l.334).', 'jabberslythe molosse-du-chaos-a-trois-tetes taureaux-centaures'],
  ['exotique', 'Créature des forêts enchantées, comme le Preyton (ZI 13 l.366).', 'licornes zoats'],
  ['exotique', 'Esprit des bois fait d’écorce, comme les Choses du Bois mort (ZI 13 l.336).', 'homme-arbre treekin dryades farfadets'],
  ['exotique', 'Changeur de forme que l’on démasque rarement, comme le Peau-de-loup (ZI 13 l.357).', 'doppelgangers'],
  ['exotique', 'Monstre du grand large, comme le Léviathan (ZI 13 l.354).', 'tortues-dragon serpents-de-mer kharibde hydre-d-os sangsue-des-abysses leviathan-phare leviathan-noir crabe-prometheen'],
  ['exotique', 'Mort-vivant puissant dont il reste peu de pièces, plus rare que le Revenant (ZI 13 l.372).', 'vampire momies chauve-souris-vampire-varghulf colosse-necrofex terreur-abyssale'],
  ['exotique', 'Horreur des étendues glacées, ni vivante ni morte, comme les Choses du Bois mort (ZI 13 l.336).', 'mourngul'],
  ['exotique', 'Reptile de Lustrie, comme le Stégadon (ZI 13 l.379).', 'molosses-a-sang-froid salamandres terradons lezard-piranha reptilion-a-criniere-d-ecailles tiguana razordon ripperdactyle arcanadon bastiladon pliodon troglodon saurien-de-l-effroi'],
  ['exotique', 'Serpent de Lustrie, comme l’Amphisbaena (ZI 13 l.324).', 'coatl python-des-marais-d-amaxon aspic-a-anneaux-bleus serpent-foreur serpents-de-sotek'],
  ['exotique', 'Bête de Lustrie, qu’il faut rapporter d’outre-mer comme le Carnosaure (ZI 13 l.331).', 'culchans roc-vifplume chauve-souris-sanguinaire hyenadon crapaud-tache rainette-lustrienne'],
  ['exotique', 'Plante carnivore de Lustrie, qu’il faut rapporter d’outre-mer comme le Stégadon (ZI 13 l.379).', 'nuage-de-spores-avide-de-sang liane-vipere liane-etrangleuse epineuse-empaleuse'],
  ['exotique', 'Vermine de Lustrie, qu’il faut rapporter d’outre-mer comme le Stégadon (ZI 13 l.379).', 'larve-d-itxi douve-cerebrale sangsue-de-feu asticot-sanguin ver-aveugle-blafard fourmi-necrophage guepe-sanguine mille-pattes-chasseur'],
  ['unique', 'Monstre nommé, seul de son espèce, comme le Fantasma (ZI 13 l.343).', 'gargantuan triton tlat-l'],
];

/** [espèce, ids de ses variantes] */
const VARIANTES = [
  ['loup', 'jeune-loup loup-adulte chef-de-meute traqueur-impitoyable'],
  ['ours', 'jeune-ours ours-adulte vieil-ours-mal-leche terreur-des-cavernes'],
  ['sanglier', 'nuee-de-marcassins jeune-sanglier sanglier-adulte sanglier-feroce grand-sanglier-ombrageux sanglier-de-guerre'],
  ['rat-geant', 'nuee-de-rats jeune-rat-geant rat-geant-hcvm maitre-des-egouts horreur-des-profondeurs'],
  ['araignee-geante', 'jeune-araignee-geante araignee-geante-adulte araignee-geante-impitoyable nuee-d-araignees-infantiles chasseresse-des-ombres araignee-geante-tt'],
  ['troll', 'jeune-troll troll-hcvm troll-veteran grand-troll-sanguinaire sorciere-troll-des-marais vieille-sorciere-troll-des-marais affreuse-vieille-sorciere-troll-des-marais'],
  ['squig-des-cavernes', 'jeune-squig nuee-de-jeunes-squigs squig grand-squig squig-monstrueux squig-colossal squig-bondissant squig-geant'],
  ['goule-de-crypte', 'jeune-goule goule necrophage reine-des-cryptes'],
  ['zombie', 'zombie-faible zombie-hcvm horde-de-zombies zombie-gardien zombie-fongique'],
  ['squelette', 'squelette-hcvm squelette-vigoureux destrier-squelettique chevalier-des-tombes'],
  ['grand-loup', 'loup-geant'],
  ['chauve-souris-vampire-varghulf', 'vhargulf'],
  ['vampire', 'vampire-hcvm comte-vampire seigneur-vampire'],
  ['colosse-necrofex', 'colosse-necrofex-hcvm'],
  ['grand-aigle', 'aigle-geant'],
  ['serpent', 'nuee-de-serpents-arcs-en-ciel'],
];

/** [raison, ids] */
const SANS_RECOLTE = [
  ['Corps de matière élémentaire, sans chair ni organe.', 'elementaire-de-mer elementaire-incarne-du-feu elementaire-incarne-de-la-mort elementaire-monstrueuse elementaire-enorme elementaire-grande elementaire-moyenne elementaire-petite'],
  ['Esprit de la rivière, dont il ne reste aucun corps.', 'naiade'],
  ['Être éthéré, sans chair ni organe.', 'grain-d-achillee spectre-invoque'],
  ['Objet animé par la magie, sans chair ni organe.', 'fabrique-par-magie armure-animee gardiens-runiques diligence-animee grand-meuble-anime meuble-anime-moyen petit-meuble-anime'],
  ['Carcasse de boucherie animée par la magie : elle se vend comme viande, pas comme pièce de monstre.', 'carcasse-de-vache carcasse-de-mouton carcasse-de-porc'],
  ['Bête domestique : elle se vend comme viande ou comme monture, pas comme pièce de monstre.', 'boeuf ane blaireau'],
  ['Ver de terre, sans pièce à vendre.', 'vers'],
  ['Chien ou faucon dressé pour la chasse : aucun acheteur n’en cherche les pièces.', 'lockhund-du-hochland bamse-du-nordland chien-des-marais-de-grootsch faucon-colombier faucon-rouge-d-arabie'],
  ['Familier lié à un sorcier : aucun acheteur n’en cherche les pièces.', 'familier-de-combat familier-de-pouvoir familier-de-sorts blaireau-familier chat-familier corbeau-familier renard-familier hibou-familier hermine-familiere'],
];

const DU_PEUPLE = 'Personne douée de raison : ses restes ne se vendent pas.';
const GROUPES_SANS_RECOLTE = {
  humain: DU_PEUPLE,
  nain: DU_PEUPLE,
  elfe: DU_PEUPLE,
  halfling: DU_PEUPLE,
  gnome: DU_PEUPLE,
  ogre: DU_PEUPLE,
  'peau-verte': 'Peuple doué de raison : ses restes ne trouvent aucun acheteur.',
  'homme-bete': 'Peuple doué de raison : ses restes ne trouvent aucun acheteur.',
  'hommes-lezards': 'Peuple doué de raison : ses restes ne trouvent aucun acheteur.',
  skaven: 'Personne n’a le courage de s’intéresser à ses organes (ZI 13 l.280).',
  demon: 'Son corps retourne aux Royaumes du Chaos : il n’en reste rien à vendre.',
  'morts-vivants-etheres': 'Être éthéré, sans chair ni organe.',
  'animaux-domestiques': 'Bête domestique : elle se vend comme viande ou comme monture, pas comme pièce de monstre.',
  'animal-doue': 'Petit animal destiné à servir de familier : aucun acheteur n’en cherche les pièces.',
};

const SEUILS = {
  seuilParDangerosite: { inoffensive: 0, inquietante: 1200, menacante: 8000, mortelle: 16000 },
  provenanceDesSeuils: { maison: 'Seuils calés sur les créatures dont le livre imprime la dangerosité (ZI 13 l.319-385).' },
};

const parId = (lignes) => new Map(lignes.flatMap(([valeur, ids]) => ids.split(' ').map((id) => [id, valeur])));
const cotes = parId(COTES.map(([rarity, maison, ids]) => [{ rarity, maison }, ids]));
const genres = parId(VARIANTES);
const raisons = parId(SANS_RECOLTE);

const arrets = [];
let gestes = 0;

/** Lit `nom` ; son formatage est celui de `serializeDataset`. */
function lire(nom) {
  const brut = readFileSync(join(RACINE, 'src/data', nom), 'utf8');
  const doc = JSON.parse(brut);
  if (brut !== serializeDataset(doc)) arrets.push(`${nom} : forme non canonique`);
  return doc;
}

/** Les Groupes que la créature `id` accorde à ses variantes, ceux de son genre compris. */
const groupesDuGenre = (id) => { const c = parCreature.get(id); return [...(c.grantGroups ?? []), ...(c.genre ? groupesDuGenre(c.genre.id) : [])]; };

/** `entree` avec `genre` après `folder`, sans les Groupes que `accordes` lui donne. */
function varianteDe(entree, genre, accordes) {
  const { grantGroups = [], ...reste } = entree;
  const propres = grantGroups.filter((g) => !accordes.includes(g));
  const champs = Object.entries(reste);
  champs.splice(champs.findIndex(([k]) => k === 'folder') + 1, 0, ['genre', { id: genre }]);
  return Object.fromEntries(propres.length ? [...champs, ['grantGroups', propres]] : champs);
}

const creatures = lire('creatures.json');
const groupes = lire('groups.json');
const recolte = lire('recolte.json');
const parCreature = new Map(creatures.map((c) => [c.id, c]));

const bestiaire = creatures.map((c) => {
  if (c.harvest || c.genre || c.sansRecolte) return c;
  const [cote, genre, sansRecolte] = [cotes.get(c.id), genres.get(c.id), raisons.get(c.id)];
  if (!cote && !genre && !sansRecolte) return c;
  gestes += 1;
  if (genre) return varianteDe(c, genre, groupesDuGenre(genre));
  return cote ? { ...c, harvest: cote } : { ...c, sansRecolte };
});
const registre = groupes.map((g) => {
  const sansRecolte = GROUPES_SANS_RECOLTE[g.id];
  if (!sansRecolte || g.sansRecolte) return g;
  gestes += 1;
  return { ...g, sansRecolte };
});
const bareme = recolte.seuilParDangerosite ? recolte : (gestes += 1, { ...recolte, ...SEUILS });

if (arrets.length) {
  console.error(`ARRÊT — ${arrets.length} anomalie(s), AUCUNE écriture :`);
  for (const a of arrets) console.error(`  ${a}`);
  process.exit(1);
}
if (gestes) {
  for (const [nom, doc] of [['creatures.json', bestiaire], ['groups.json', registre], ['recolte.json', bareme]])
    writeFileSync(join(RACINE, 'src/data', nom), serializeDataset(doc), 'utf8');
}
console.log(`migration 738 (récolte du bestiaire) : ${gestes} geste(s).`);
