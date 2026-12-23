/**
 * Migration #7554 — les RANGÉES dont le texte est un passage (ADE II, EDOC, MDG, VDM) et sept entrées ADRESSENT leur prose (`desc` → `descRef`) : le
 * livre en garde la seule copie.
 *
 * ENTRÉES :
 *   - les documents de `ADRESSES`  (les SEULS écrits)
 *   - `Source/**`                 (les chapitres cités)
 *   - `src/data/books.json`       (id de livre → dossier d'extraction)
 *
 * TABLE FIGÉE, mesurée le 2026-12-23. Le rendu de chaque adresse est PROUVÉ égal à la prose entière, sans perte ni
 * ajout (`jouerParLecture`, `scripts/migrations/lib/adressesFigees.mjs`). Une preuve qui échoue : RIEN n'est écrit,
 * sortie 1 nominative. IDEMPOTENT : un nœud adressé n'a plus de `desc`.
 */
import { jouerParLecture } from './lib/adressesFigees.mjs';

/** Les blocs `b0` à `b1` d'une section. */
const bloc = (ch, sec, b0, b1 = b0, secOcc = 1) => ({ ch, sec, secOcc, b0, b1 });

export const ADRESSES = Object.freeze({
  'src/data/arcane-phenomena.json': {
    'arcane-phenomena.phenomena.caverne-de-l-attache': bloc('14', 'l-attache', 3),
    'arcane-phenomena.phenomena.caverne-de-l-attache.niMods.0': bloc('14', 'l-attache', 3),
    'arcane-phenomena.phenomena.complexe-cairnapan': bloc('14', 'des-sites-interessants', 6),
    'arcane-phenomena.phenomena.complexe-cairnapan.niMods.0': bloc('14', 'des-sites-interessants', 6),
    'arcane-phenomena.phenomena.corruption-chaotique': bloc('14', 'effets-de-la-corruption-chaotique', 0),
    'arcane-phenomena.phenomena.corruption-chaotique.testMods.0': bloc('14', 'effets-de-la-corruption-chaotique', 0),
    'arcane-phenomena.phenomena.corruption-necromantique': bloc('14', 'effets-de-la-corruption-necromantique', 0),
    'arcane-phenomena.phenomena.corruption-necromantique.testMods.0': bloc('14', 'effets-de-la-corruption-necromantique', 0),
    'arcane-phenomena.phenomena.haute-loge': bloc('14', 'l-attache', 3),
    'arcane-phenomena.phenomena.haute-loge.testMods.0': bloc('14', 'l-attache', 3),
    'arcane-phenomena.phenomena.pierres-de-barbaneagra': bloc('14', 'les-mysteres-des-pierres', 1),
    'arcane-phenomena.phenomena.pierres-de-barbaneagra.testMods.0': bloc('14', 'les-mysteres-des-pierres', 1),
    'arcane-phenomena.phenomena.tempete-de-magie': bloc('14', 'regles-d-incantation', 0, 0, 2),
    'arcane-phenomena.phenomena.tempete-de-magie.controlFlux': bloc('14', 'regles-d-incantation', 0, 0, 2),
    'arcane-phenomena.phenomena.tempete-de-magie.overcastPerSpell': bloc('14', 'regles-environnementales', 1),
    'arcane-phenomena.phenomena.tempete-de-magie.saturation': bloc('14', 'regles-environnementales', 0),
    'arcane-phenomena.phenomena.tempete-de-magie.testMods.0': bloc('14', 'regles-d-incantation', 0, 0, 2),
    'arcane-phenomena.saturationLevels.basse': bloc('14', 'les-niveaux-de-saturation-environnementale', 0),
    'arcane-phenomena.saturationLevels.basse.testMods.0': bloc('14', 'regles-d-incantation', 0),
    'arcane-phenomena.saturationLevels.corrompue': bloc('14', 'la-corruption-environnementale', 0),
    'arcane-phenomena.saturationLevels.elevee': bloc('14', 'les-niveaux-de-saturation-environnementale', 0),
    'arcane-phenomena.saturationLevels.elevee.testMods.0': bloc('14', 'regles-d-incantation', 0),
    'arcane-phenomena.saturationLevels.extreme': bloc('14', 'les-niveaux-de-saturation-environnementale', 0),
    'arcane-phenomena.saturationLevels.extreme.testMods.0': bloc('14', 'regles-d-incantation', 0),
    'arcane-phenomena.saturationLevels.extreme.testMods.1': bloc('14', 'regles-d-incantation', 0),
    'arcane-phenomena.saturationLevels.normale': bloc('14', 'les-niveaux-de-saturation-environnementale', 0),
    'arcane-phenomena.tables.vdm-corruption-chaotique': bloc('14', 'effets-de-la-corruption-chaotique', 0),
    'arcane-phenomena.tables.vdm-corruption-necromantique': bloc('14', 'effets-de-la-corruption-necromantique', 0),
    'arcane-phenomena.tables.vdm-flux-magique': bloc('14', 'regles-d-incantation', 0, 0, 2),
  },
  'src/data/spells.json': {
    'lumiere-de-guerison.variants.magie-vdm-incantation': bloc('04', 'lumiere-de-guerison', 4),
    'creuset-de-chamon.variants.magie-vdm-incantation': bloc('05', 'creuset-de-chamon', 3),
    'metal-changeant.variants.magie-vdm-incantation': bloc('05', 'metal-changeant', 4),
    'sang-de-la-terre.variants.magie-vdm-incantation': bloc('06', 'sang-de-la-terre', 2),
    'bouclier-ceruleen.variants.magie-vdm-incantation': bloc('07', 'bouclier-ceruleen', 2),
    'destrier-d-ombre.variants.magie-vdm-incantation': bloc('08', 'destrier-d-ombre', 4, 6),
    'illusion.variants.magie-vdm-incantation': bloc('08', 'illusion', 2),
    'jumeau-malefique.variants.magie-vdm-incantation': bloc('08', 'jumeau-malefique', 2),
    'caresse-de-laniph.variants.magie-vdm-incantation': bloc('09', 'caresse-de-laniph', 2),
    'la-faux-de-shyish.variants.magie-vdm-incantation': bloc('09', 'la-faux-de-shyish', 3),
    'coeurs-ardents.variants.magie-vdm-incantation': bloc('10', 'c-urs-ardents', 3),
    'grands-feux-d-u-zhul.variants.magie-vdm-incantation': bloc('10', 'grands-feux-d-u-zhul', 3, 4),
    'l-egide-d-aqshy.variants.magie-vdm-incantation': bloc('10', 'l-egide-d-aqshy', 3),
    'l-epee-ardente-de-rhuin.variants.magie-vdm-incantation': bloc('10', 'l-epee-ardente-de-rhuin', 4),
    'mur-de-feu.variants.magie-vdm-incantation': bloc('10', 'mur-de-feu', 4),
    'forme-bestiale.variants.magie-vdm-incantation': bloc('11', 'forme-bestiale', 3, 4),
    'maitre-de-la-bete.variants.magie-vdm-incantation': bloc('11', 'maitre-de-la-bete', 4),
    'serres-d-ambre.variants.magie-vdm-incantation': bloc('11', 'serres-d-ambre', 2),
  },
  'src/data/domains.json': {
    'lumiere.windModifiers.0.cancelledBy': bloc('04', 'un-vent-difficile', 1),
    'lumiere.windModifiers.1.cancelledBy': bloc('04', 'un-vent-difficile', 1),
    'metal.windModifiers.1': bloc('05', 'magnetisme-magique', 2),
    'cieux.windModifiers.0': bloc('07', 'un-vent-celeste', 2),
    'cieux.windModifiers.1': bloc('07', 'un-vent-celeste', 2),
    'ombres.windModifiers.0': bloc('08', 'courir-apres-son-ombre', 1),
    'ombres.windModifiers.1': bloc('08', 'courir-apres-son-ombre', 1),
    'mort.windModifiers.0': bloc('09', 'un-vent-mourant', 1),
    'mort.windModifiers.1': bloc('09', 'un-vent-mourant', 1),
    'feu.windModifiers.0': bloc('10', 'quand-souffle-le-sirocco', 1),
    'feu.windModifiers.1': bloc('10', 'quand-souffle-le-sirocco', 1),
    'bete.windModifiers.0': bloc('11', 'car-sauvage-est-le-vent', 1),
    'bete.windModifiers.1': bloc('11', 'car-sauvage-est-le-vent', 1),
    'bete.windModifiers.2': bloc('11', 'car-sauvage-est-le-vent', 1),
    'bete.windModifiers.3': bloc('11', 'car-sauvage-est-le-vent', 1),
  },
  'src/data/stars.json': {
    'signes-astrologiques.entries.cackelfax-le-coq': bloc('03', 'cackelfax-le-coq', 6),
    'signes-astrologiques.entries.dragomas-le-dragon': bloc('03', 'dragomas-le-dragon', 5),
    'signes-astrologiques.entries.gnuthus-le-buffle': bloc('03', 'gnuthus-le-buffle', 6),
    'signes-astrologiques.entries.l-etoile-du-sorcier': bloc('03', 'l-etoile-du-sorcier', 6),
    'signes-astrologiques.entries.la-charrette-brisee': bloc('03', 'la-charrette-brisee', 7, 8),
    'signes-astrologiques.entries.la-chevre-sauvage': bloc('03', 'la-chevre-sauvage', 6, 7),
    'signes-astrologiques.entries.la-grande-croix': bloc('03', 'la-grande-croix', 5, 6),
    'signes-astrologiques.entries.la-scie-a-os': bloc('03', 'la-scie-a-os', 5),
    'signes-astrologiques.entries.le-chaudron-de-rhya': bloc('03', 'le-chaudron-de-rhya', 6),
    'signes-astrologiques.entries.le-crepuscule': bloc('03', 'le-crepuscule', 8),
    'signes-astrologiques.entries.le-danseur': bloc('03', 'le-danseur', 6),
    'signes-astrologiques.entries.le-flutiste': bloc('03', 'le-flutiste', 5),
    'signes-astrologiques.entries.le-fourreau-de-grungni': bloc('03', 'le-fourreau-de-grungni', 9),
    'signes-astrologiques.entries.le-tambour': bloc('03', 'le-tambour', 7),
    'signes-astrologiques.entries.le-trait-du-peintre': bloc('03', 'l-e-trait-d-u-peintre', 5),
    'signes-astrologiques.entries.les-deux-boeufs': bloc('03', 'les-deux-b-ufs', 7),
    'signes-astrologiques.entries.mammit-le-sage': bloc('03', 'mammit-le-sage', 6),
    'signes-astrologiques.entries.vobist-le-pale': bloc('03', 'vobist-le-pale', 6),
    'signes-astrologiques.entries.wymund-l-anachorete': bloc('03', 'wymund-l-anachorete', 4, 5),
  },
  'src/data/incidents-monture.json': {
    'incidents-monte.entries.boiteux': bloc('07', 'boiteux', 0),
    'incidents-monte.entries.patte-brisee': bloc('07', 'patte-jambe-brisee', 0),
    'incidents-monte.entries.perte-d-un-fer': bloc('07', 'perte-d-un-fer', 0),
    'incidents-monte.entries.sangle-cassee': bloc('07', 'sangle-cassee', 0, 1),
  },
  'src/data/problemes-vehicule.json': {
    'problemes-vehicule.entries.accident': bloc('07', 'accident', 0),
    'problemes-vehicule.entries.casse': bloc('07', 'casse', 0, 2),
    'problemes-vehicule.entries.endommage': bloc('07', 'endommage', 0),
    'problemes-vehicule.entries.incontrolable': bloc('07', 'incontrolable', 0, 1),
  },
  'src/data/weather.json': {
    'weather.conditions.pluie-diluvienne': bloc('08', 'pluie-diluvienne', 0),
  },
  'src/data/skills.json': {
    intimidation: { ch: '09', parts: [{ sec: 'intimidation-f-de-base', secOcc: 1, b0: 0, b1: 0 }, { sec: 'le-vieux-monde-est-une-scene', secOcc: 1, b0: 5, b1: 5 }] },
  },
  'src/data/naval-traits.json': {
    'blindage-fer': { ch: '12', parts: [{ sec: 'blindage', secOcc: 1, b0: 2, b1: 3 }, { sec: 'blindage', secOcc: 1, b0: 5, b1: 5 }] },
  },
  'src/data/gods.json': {
    stromfels: { ch: '11', parts: [{ sec: 'le-culte-de-stromfels-l-adoration-proscrite-et-sanglante-du-dieu-des-predateurs', secOcc: 1, b0: 0, b1: 7 }, { sec: 'le-culte-de-stromfels-l-adoration-proscrite-et-sanglante-du-dieu-des-predateurs', secOcc: 1, b0: 9, finSec: 'penitences', finSecOcc: 1, b1: 0 }] },
  },
  'src/data/sea-perils.json': {
    'sea-perils.hazards.bas-fonds': bloc('13', 'rochers-et-bas-fonds', 2),
    'sea-perils.hazards.iceberg': bloc('13', 'icebergs', 1),
    'sea-perils.hazards.rocher': bloc('13', 'rochers-et-bas-fonds', 1),
  },
  'src/data/species.json': {
    'elfes-sylvains': { ch: '05', sec: 'elfes-sylvains', secOcc: 1, b0: 0, finSec: 'cousins-sylvains', finSecOcc: 1, b1: 2 },
  },
  'src/data/traits.json': {
    'feu-de-tzeentch': bloc('13', 'nouveau-trait-de-creature-le-feu-de-tzeentch', 0),
  },
});

if (import.meta.main) jouerParLecture(ADRESSES);
