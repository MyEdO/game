/**
 * Migration #7554 — les phénomènes arcaniques (VDM 14), les modificateurs de Vent (VDM 04, 05, 06, 11), le Domaine de la
 * Sorcellerie (LDB 49), les facteurs environnementaux (ADE II 08) et la météo (EDOC 08) ADRESSENT leur bloc ou leur case du
 * livre (`desc` → `descRef`), et les champs `CHAMPS` d'un phénomène ou d'un palier de Saturation, dont aucun lecteur ne
 * lit la prose, la PERDENT : le passage se lit à la fiche qui les porte, leur `source` reste.
 *
 * ENTRÉES :
 *   - les documents de `ADRESSES`  (les SEULS écrits)
 *   - `Source/**`                 (les chapitres cités)
 *   - `src/data/books.json`       (id de livre → dossier d'extraction)
 *
 * 1. RETRAIT : chaque prose retirée est PROUVÉE contenue (`aligner`) dans ce que rend l'adresse de sa fiche, celle de
 *    `MONTAGES` ou d'`ADRESSES`, à défaut la sienne. `MONTAGES` ajoute à l'adresse d'une fiche, dans l'ordre du livre, le
 *    bloc qu'elle n'avait pas. Une preuve qui échoue, ou un document à écrire hors de son formatage : RIEN n'est écrit.
 * 2. ADRESSES : TABLE FIGÉE, mesurée le 2026-12-24. `mots` nomme ce que le livre porte en plus, `[ancien, nouveau]` : le
 *    rendu est PROUVÉ égal à la prose entière, sans perte ni ajout (`jouerParLecture`,
 *    `scripts/migrations/lib/adressesFigees.mjs`). Une preuve qui échoue : aucune adresse n'est écrite.
 *
 * Sortie 1 nominative à la première panne. IDEMPOTENT : une fiche adressée n'a plus de `desc`, un champ retiré plus de prose.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';
import { aligner, unitesDuTexte } from '../../src/data/schemas/source/decoupe/unites.ts';
import { estErreur, fragmentBlocs, unitesDeLAdresse } from '../../src/data/schemas/source/decoupe/chapitre.ts';
import { lireChapitre } from '../source/lecteur-fs.mjs';
import { resoudreProse } from '../source/resoudre.mjs';
import { jouerParLecture } from './lib/adressesFigees.mjs';

/** Le bloc `b` d'une section, et ce qu'il porte de plus que la copie. */
const bloc = (ch, sec, b, ...mots) => ({ ch, sec, secOcc: 1, b0: b, b1: b, mots });

/** La case d'un facteur environnemental, à la clé `row` de sa ligne. */
const facteur = (row, ...mots) => ({ ch: '08', sec: 'option-facteurs-environnementaux', secOcc: 1, row, col: 'Facteur environnemental', mots });

const PHENOMENES = 'src/data/arcane-phenomena.json';

export const ADRESSES = Object.freeze({
  [PHENOMENES]: {
    'arcane-phenomena.phenomena.ligne-de-force-naturelle': bloc('14', 'lignes-de-force-naturelles-et-artificielles', 2, ["Test d'Incantation.", "Test d'Incantation. **Règles environnementales :** les effets environnementaux varient selon que la ligne de force est naturelle ou artificielle. Les premières augmentent la Saturation environnementale de +1 niveau par an dans les régions par lesquelles elle passe. Les secondes réduisent la Saturation environnementale selon les règles du Grand Vortex (voir page 196). La saturation magique des lignes naturelles peut être annulée par les lignes artificielles qui traversent la même zone."]),
    'arcane-phenomena.phenomena.ligne-de-force-artificielle': bloc('14', 'lignes-de-force-naturelles-et-artificielles', 2, ["Test d'Incantation.", "Test d'Incantation. **Règles environnementales :** les effets environnementaux varient selon que la ligne de force est naturelle ou artificielle. Les premières augmentent la Saturation environnementale de +1 niveau par an dans les régions par lesquelles elle passe. Les secondes réduisent la Saturation environnementale selon les règles du Grand Vortex (voir page 196). La saturation magique des lignes naturelles peut être annulée par les lignes artificielles qui traversent la même zone."]),
    'arcane-phenomena.phenomena.pierre-gardienne-attraction': bloc('14', 'attraction', 1),
    'arcane-phenomena.phenomena.pierre-gardienne-refraction': bloc('14', 'refraction', 1, ['−1 DR.', "−1 DR. **Vents distincts :** Lorsqu'une pierre réfracte un ou plusieurs vent(s) précis dans une direction donnée, le bonus aux Tests de Focalisation ne s'applique qu'aux Domaines liés à ceux-ci."]),
    'arcane-phenomena.phenomena.pierre-gardienne-attenuation': bloc('14', 'attenuation', 1),
    'arcane-phenomena.phenomena.pierre-gardienne-isolation': bloc('14', 'isolation', 1),
    'arcane-phenomena.phenomena.pierre-gardienne-amplification': bloc('14', 'amplification', 1),
    'arcane-phenomena.phenomena.cercle-d-oghams': bloc('14', 'cercles-d-oghams', 1, ["à d'autres.", "à d'autres. **Propriété de pierre gardienne :** Autrement, il est possible de donner à une pierre d'ogham une seule propriété de pierre gardienne. Les cercles d'oghams dotés de l'Isolation sont souvent disposés autour d'une source de corruption."]),
    'arcane-phenomena.phenomena.grand-vortex': bloc('14', 'le-grand-vortex', 2),
    'arcane-phenomena.phenomena.ligne-de-dhar': bloc('14', 'corruption-des-lignes-de-force-et-des-pierres-gardiennes', 2),
    'arcane-phenomena.phenomena.jonction-tellurique': bloc('14', 'jonctions-telluriques', 2),
    'arcane-phenomena.phenomena.nexus-toile-geomantique': bloc('14', 'la-toile-geomantique', 1),
    'arcane-phenomena.phenomena.jonction-saturee': bloc('14', 'jonctions-saturees', 1),
    'arcane-phenomena.phenomena.faille-du-warp': bloc('14', 'failles-du-warp', 1),
    'arcane-phenomena.phenomena.portail-magique': bloc('14', 'portails-magiques', 1),
    'arcane-phenomena.phenomena.reserve-de-dhar': bloc('14', 'corruption-des-nexus-de-puissance-et-des-appuis-arcaniques', 1, ['page 236).', 'page 236). **Appuis arcaniques :** Lorsque Morrslieb est pleine, les failles du Warp peuvent se transformer en portails du Chaos et des démons éventuellement apparaître.']),
    'arcane-phenomena.phenomena.forge-d-henoth': bloc('14', 'la-chambre-des-travaux', 2, ['manière imprévisible.', 'manière imprévisible. Indépendamment du Domaine habituel du lanceur de sorts, toutes les Incantations Imparfaites mineures se font sur le Tableau des **Marques arcaniques de** *Chamon* (page 70).']),
    'arcane-phenomena.phenomena.taverne-d-uli': bloc('14', 'le-feu-de-l-ame-ranime-le-feu-de-l-atre', 2, ['des échanges).', "des échanges). Les épées créées dans la forge ne sont pas magiques, même si de légères traces d'*Aqshy* luisent sur leurs lames. Le NI du Sort *L'Épée ardente de Rhuin* est réduit de 2 quand il est lancé sur elles."]),
  },
  'src/data/domains.json': {
    'lumiere.windModifiers.0': bloc('04', 'un-vent-difficile', 0, ['Les Tests', 'Des Huit Vents, *Hysh* est considéré à juste titre comme le plus difficile à utiliser et à maîtriser. Les Tests'], ['des cas.', 'des cas. Les Tests effectués pour percevoir *Hysh* avec le Talent *Seconde vue*, comme Perception, Intuition et Pistage, subissent un malus de −2 DR.']),
    'lumiere.windModifiers.1': bloc('04', 'un-vent-difficile', 0, ['Les Tests', "Des Huit Vents, *Hysh* est considéré à juste titre comme le plus difficile à utiliser et à maîtriser. Les Tests d'Incantation et de Focalisation qui se servent du Domaine de la Lumière subissent un malus de −1 DR dans la plupart des cas. Les Tests"]),
    'vie.windModifiers.0': bloc('06', 'variations-saisonnieres', 0, ['Les Tests', "Les énergies magiques de *Ghyran* tombent à la surface du sol comme de la pluie et forment des étangs que seuls ceux capables de détecter les Vents de Magie peuvent voir. Ces réservoirs magiques s'écoulent dans des cours d'eau naturels. C'est pour cela qu'ils sont étroitement liés au pouvoir de *Ghyran*, à l'instar de toute végétation et chose vivante. Les Tests"]),
    'vie.windModifiers.1': bloc('06', 'variations-saisonnieres', 0, ['Les Tests', "Les énergies magiques de *Ghyran* tombent à la surface du sol comme de la pluie et forment des étangs que seuls ceux capables de détecter les Vents de Magie peuvent voir. Ces réservoirs magiques s'écoulent dans des cours d'eau naturels. C'est pour cela qu'ils sont étroitement liés au pouvoir de *Ghyran*, à l'instar de toute végétation et chose vivante. Les Tests"]),
    'vie.windModifiers.2': bloc('06', 'variations-saisonnieres', 1, ['Les Tests', "Les pouvoirs des sorciers de Jade ont tendance à croître et à décroître selon les saisons, étant intimement liés à celui de la nature : ils sont vigoureux au printemps, puissants pendant l'été, diminués en automne et affaiblis durant l'hiver. Les Tests"]),
    'vie.windModifiers.3': bloc('06', 'variations-saisonnieres', 1, ['Les Tests', "Les pouvoirs des sorciers de Jade ont tendance à croître et à décroître selon les saisons, étant intimement liés à celui de la nature : ils sont vigoureux au printemps, puissants pendant l'été, diminués en automne et affaiblis durant l'hiver. Les Tests"]),
    'metal.windModifiers.0': bloc('05', 'magnetisme-magique', 1, ['Ainsi, les', "Dans le Vieux Monde, les sorciers Dorés ont accès à *Chamon* la plupart du temps. Comme c'est un vent lourd, il a tendance à se déposer près des pôles. Ainsi, les"]),
    'bete.windModifiers.4': bloc('11', 'car-sauvage-est-le-vent', 2, ['+2 DR.', "+2 DR. Pour plus d'informations, consultez **Middenheim - La Cité du Loup Blanc**."]),
    sorcellerie: bloc('49', 'le-domaine-de-la-sorcellerie', 0, ["d'argent habituelles.", "d'argent habituelles. Sinon, un Sorcier dissident peut chercher les différents composants lui-même, en utilisant la Compétence Survie en extérieur : un jet réussi permet de recevoir 1+ DR composants, comme décrit sous Trouver de la nourriture et des herbes, page 131."]),
  },
  'src/data/mass-battle.json': {
    'mass-battle.hazards.entries.tempete': facteur('1', ['une violente', 'Tempête : une violente'], ["d'Incantation et de Focalisation", "d'Incantation et de Focalisation."]),
    'mass-battle.hazards.entries.pieges': facteur('2', ["l'ennemi a", "Pièges : l'ennemi a"]),
    'mass-battle.hazards.entries.armes-de-siege': facteur('3', ["l'ennemi attaque", "Armes de siège : l'ennemi attaque"]),
    'mass-battle.hazards.entries.influence-corruptrice': facteur('4', ["l'armée ennemie", "Influence corruptrice : l'armée ennemie"]),
    'mass-battle.hazards.entries.nuage-toxique': facteur('5', ['que ce', 'Nuage toxique : que ce']),
    'mass-battle.hazards.entries.broussailles-genantes': facteur('6', ["l'herbe et", "Broussailles gênantes : l'herbe et"], ['un Test de Corps à corps', 'un Test de Corps à corps.']),
    'mass-battle.hazards.entries.riviere': facteur('7', ['une rivière', 'Rivière : une rivière']),
    'mass-battle.hazards.entries.brasier': facteur('8', ['un terrible', 'Brasier : un terrible']),
    'mass-battle.hazards.entries.retour-a-la-vie': facteur('9', ['un puissant', 'Retour à la vie : un puissant']),
    'mass-battle.hazards.entries.peur': facteur('10', ["l'ennemi transporte", "Peur : l'ennemi transporte"]),
  },
  'src/data/weather.json': {
    'weather.conditions.pluie': bloc('08', 'pluie', 0, ['La pluie', "La pluie peut durer de quelques heures à quelques jours. Les « averses de printemps » tant appréciées des poètes peuvent parfois durer jusqu'à une semaine, ce qui prouve que les poètes passent bien peu de temps à l'extérieur, mais demeurent proches du vin et de la chaleur. La pluie"]),
    'weather.conditions.neige': bloc('08', 'neige', 0, ['La neige', "Un doux manteau de neige recouvre le monde de sa blancheur, donnant l'impression que tout y est neuf et propre. C'est vraiment beau, jusqu'à ce que l'on soit contraint de s'y déplacer. La neige"]),
    'weather.conditions.blizzard': bloc('08', 'blizzard', 0, ['La visibilité', "La neige transforme tout en un enfer blanc sans aucune visibilité. La route disparaît sous un manteau immaculé qui s'épaissit rapidement, ne laissant que les arbres pour se diriger. La visibilité"]),
  },
});

/** Un palier de Saturation : ce qu'il est, puis ses Tests. */
const PALIER = [bloc('14', 'les-niveaux-de-saturation-environnementale', 0), bloc('14', 'regles-d-incantation', 0)];

/** Fiche déjà adressée → les blocs de son adresse, celui des champs retirés compris. */
const MONTAGES = Object.freeze({
  basse: PALIER,
  elevee: PALIER,
  extreme: PALIER,
  'tempete-de-magie': [{ ch: '14', sec: 'regles-d-incantation', secOcc: 2, b0: 0, b1: 0 }, { ch: '14', sec: 'regles-environnementales', secOcc: 1, b0: 0, b1: 1 }],
});

/** Les champs d'une fiche qui perdent leur prose. */
const CHAMPS = ['testMods', 'saturation', 'stonePropertySlots', 'refractedWindsOnly', 'controlFlux', 'overcastPerSpell'];

/** Retire la prose des `CHAMPS` du document, prouvée au rendu de leur fiche. */
function retirerLaProseDesChamps(doc) {
  const echecs = [];
  let gestes = 0;
  for (const [liste, fiche] of ['saturationLevels', 'phenomena'].flatMap((l) => doc[l].map((f) => [l, f]))) {
    const cible = MONTAGES[fiche.id] ?? [ADRESSES[PHENOMENES][`arcane-phenomena.${liste}.${fiche.id}`]].filter(Boolean);
    const porteurs = CHAMPS.flatMap((champ) => [fiche[champ] ?? []].flat()).filter((n) => n.desc !== undefined || n.descRef !== undefined);
    if (!porteurs.length) continue;
    const { ch } = cible[0] ?? fiche.descRef;
    const chapitre = lireChapitre(fiche.source.book, ch);
    const ref = cible.length ? { book: fiche.source.book, ch, parts: cible.map((c) => fragmentBlocs(chapitre, c)) } : fiche.descRef;
    const rendu = unitesDeLAdresse(chapitre, ref);
    for (const porteur of porteurs) {
      if (estErreur(rendu) || !aligner(unitesDuTexte(resoudreProse(porteur).md), rendu.unites)) echecs.push(`${fiche.id} : « ${resoudreProse(porteur).md.slice(0, 60)} » hors du rendu de sa fiche`);
      delete porteur.desc;
      delete porteur.descRef;
      gestes += 1;
    }
    if (MONTAGES[fiche.id]) fiche.descRef = ref;
  }
  return { gestes, echecs };
}

if (import.meta.main) {
  const chemin = fileURLToPath(new URL(`../../${PHENOMENES}`, import.meta.url));
  const brut = readFileSync(chemin, 'utf8');
  const doc = JSON.parse(brut);
  const canonique = brut === serializeDataset(doc);
  const { gestes, echecs } = retirerLaProseDesChamps(doc);
  if (gestes && !canonique) echecs.push(`${PHENOMENES} : forme non canonique`);
  if (echecs.length) {
    console.error(`ARRÊT — ${echecs.length} anomalie(s), AUCUNE écriture :`);
    for (const e of echecs) console.error(`  ${e}`);
    process.exit(1);
  }
  if (gestes) writeFileSync(chemin, serializeDataset(doc), 'utf8');
  console.log(`${PHENOMENES} — ${gestes} prose(s) retirée(s)`);
  jouerParLecture(ADRESSES);
}
