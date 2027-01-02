/** La phrase de ce qu'un Sort révèle (op `reveler`), que rend le journal. #6255 */
import { listeEt, t } from '../i18n';
import {
  CHAR_LABELS,
  formatMoney,
  fromBrass,
  formatImperial,
  jourImperial,
  libelleDeTalent,
  libelleDeLaCible,
  refLabel,
  toDate,
  type FaitRevele,
  type IntentionRevelee,
  type LieuRevele,
  type MaleficeRevele,
  type MortRevelee,
  CHAR_KEYS,
  libelleDuCiel,
} from '../noyau/index';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { effectTriggerSchema } from '../data/schemas/grammaire/mecanique/declencheurs';
import { libelleDeValeur } from '../data/schemas/grammaire/meta';
import { dir8Schema } from '../data/schemas/grammaire/valeurs/enums';
import { effetDurableSchema } from '../data/schemas/grammaire/valeurs/enums';
import { metalOuGemmeSchema } from '../data/schemas/grammaire/valeurs/armure';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';

/** Ce que dit l'intention `i` de `nom`. */
function texteDeLIntention(nom: string, i: IntentionRevelee): string {
  if (i.nature === 'camp') return t(i.hostile ? 'journal.revelation.intention.hostile' : 'journal.revelation.intention.sansHostilite', { nom });
  if (i.nature === 'but') return t('journal.revelation.intention.but', { nom, but: t(`lieu.but.${i.but}`), lieu: i.lieu });
  return t(i.nature === 'attaque' ? 'journal.revelation.intention.attaque' : 'journal.revelation.intention.rien', { nom });
}

/** La cause d'une mort. */
export function texteDeLaCause({ genre, auteur, source }: NonNullable<MortRevelee['cause']>): string {
  const nom = source && libelleDeLaCible(source);
  if (genre === 'coup' && auteur) return t('instructionDestinee.coupAuteur', { auteur });
  if (genre === 'maladie') return t('instructionDestinee.maladie', { nom: nom ?? '' });
  return genre === 'effet' && nom ? t('instructionDestinee.effetSource', { nom }) : t(`instructionDestinee.${genre}`);
}

/** Ce qui se dit d'une mort : l'espèce du mort, la cause et la date. ADE II 13 l.73 ; VDM 57 l.228 */
const texteDeLaMort = ({ espece, cause, a }: MortRevelee, cat: Catalogue = catalogueDuProcessus()): string => [
  espece, cause && t('journal.revelation.mort.cause', { cause: texteDeLaCause(cause) }), a !== undefined && t('journal.revelation.mort.date', { date: jourImperial(toDate(a, cat)) }),
].filter(Boolean).join(', ') || t('journal.revelation.mort.muette');

/** Les noms des entrées `ids` de la catégorie `category`. */
const libellesDe = (category: string, ids: readonly string[]): string => ids.map((id) => refLabel(category, { id })).join(', ');

/** Un maléfice : son nom, ce qu'il lui reste à courir et ce qui le lève. RM 48 l.51 */
const texteDuMalefice = ({ sort, reste, levee }: MaleficeRevele, cat: Catalogue = catalogueDuProcessus()): string => `${refLabel('spells', { id: sort })} (${[
  !reste ? t('journal.revelation.malefice.sansTerme') : 'rounds' in reste ? t('journal.revelation.malefice.rounds', { n: reste.rounds }) : t('journal.revelation.malefice.jusqua', { date: jourImperial(toDate(reste.jusquA, cat)) }),
  ...(levee.length ? [t('journal.revelation.malefice.levee', { quand: levee.map((d) => libelleDeValeur(effectTriggerSchema, d)).join(', ') })] : []),
].join(' ; ')})`;

/** Un lieu révélé : ce qu'il est, et d'où il est proche. LDB 48 l.698 ; VDM 39 l.263 ; DSLF 018 l.33 */
function texteDuLieuRevele({ milieu, phenomene, etablissement, pres }: LieuRevele): string {
  const nom = milieu !== undefined ? refLabel('milieux', { id: milieu }) : phenomene !== undefined ? refLabel('arcanePhenomena', { id: phenomene }) : etablissement;
  return nom !== undefined && pres !== undefined ? t('journal.revelation.lieu.pres', { nom, pres }) : nom ?? pres ?? '';
}

/** La phrase de ce que l'op `reveler` dit. */
export function texteDeLaRevelation(r: FaitRevele, cat: Catalogue = catalogueDuProcessus()): string {
  switch (r.quoi) {
    case 'corruption': return r.trait && !r.points ? t('journal.revelation.corruption.trait', { nom: r.nom }) : t('journal.revelation.corruption', { nom: r.nom, points: r.points });
    case 'ambitions': return r.ambitions.length ? t('journal.revelation.ambitions', { nom: r.nom, ambitions: r.ambitions.map((a) => t('journal.revelation.ambition', { titre: a.titre, sorte: refLabel('sortesDAmbition', { id: a.sorte }) })).join(' ; ') })
      : t('journal.revelation.ambitions.aucune', { nom: r.nom });
    case 'sante': return t('journal.revelation.sante', { nom: r.nom, maux: [
      t('journal.revelation.sante.blessures', { n: r.blessures, max: r.max }), ...(r.critiques ? [t('journal.revelation.sante.critiques', { n: r.critiques })] : []),
      ...r.etats.map((id) => refLabel('etats', { id })), ...r.maladies.map((id) => refLabel('maladies', { id })),
    ].join(', ') });
    case 'attributPhysique': return t('journal.revelation.attributPhysique', { nom: r.nom, attribut: CHAR_LABELS[r.attribut] });
    case 'profil': return t('journal.revelation.profil', { nom: r.nom, valeurs: [`${t('journal.revelation.profil.mouvement')} ${r.mouvement}`, ...CHAR_KEYS.map((k) => `${CHAR_LABELS[k]} ${r.caracteristiques[k]}`), t('journal.revelation.profil.blessures', { n: r.blessures })].join(', ') });
    case 'competences': return r.competences.length ? t('journal.revelation.competences', { nom: r.nom, ids: r.competences.map(({ valeur, ...x }) => `${refLabel('skills', x)} ${valeur}`).join(', ') }) : t('journal.revelation.competences.aucune', { nom: r.nom });
    case 'talents': return r.talents.length ? t('journal.revelation.talents', { nom: r.nom, ids: r.talents.map(({ rang, ...x }) => `${libelleDeTalent(x, undefined, cat)}${rang > 1 ? ` ${rang}` : ''}`).join(', ') }) : t('journal.revelation.talents.aucun', { nom: r.nom });
    case 'traits': return r.ids.length ? t('journal.revelation.traits', { nom: r.nom, ids: libellesDe('traits', r.ids) }) : t('journal.revelation.traits.aucun', { nom: r.nom });
    case 'mutations': return r.ids.length ? t('journal.revelation.mutations', { nom: r.nom, ids: libellesDe('mutations', r.ids) }) : t('journal.revelation.mutations.aucune', { nom: r.nom });
    case 'sorts': return r.ids.length ? t('journal.revelation.sorts', { nom: r.nom, ids: libellesDe('spells', r.ids) }) : t('journal.revelation.sorts.aucun', { nom: r.nom });
    case 'presages': return r.effets.length ? t('journal.revelation.presages', { nom: r.nom, presages: listeEt(r.effets.map((e) => libelleDeValeur(effetDurableSchema, e as never))) }) : t('journal.revelation.presages.aucun', { nom: r.nom });
    case 'malefices': return r.malefices.length ? t('journal.revelation.malefices', { nom: r.nom, malefices: r.malefices.map((m) => texteDuMalefice(m, cat)).join(' ; ') }) : t('journal.revelation.malefices.aucun', { nom: r.nom });
    case 'apparenceFardee': return t('journal.revelation.apparenceFardee', { nom: r.nom });
    case 'mensonge': return t(r.oui ? 'journal.revelation.mensonge' : 'journal.revelation.mensonge.non', { nom: r.nom });
    case 'reticence': return t('journal.revelation.reticence', { nom: r.nom });
    case 'sorcier': return t(r.oui ? 'journal.revelation.sorcier' : 'journal.revelation.sorcier.non', { nom: r.nom });
    case 'specialisation': return r.domaine ? t('journal.revelation.specialisation', { nom: r.nom, domaine: libellesDe('domains', [r.domaine]) }) : t('journal.revelation.specialisation.aucune', { nom: r.nom });
    case 'magie': return r.vents.length ? t('journal.revelation.magie', { nom: r.nom, vents: libellesDe('domains', r.vents) }) : r.sort ? t('journal.revelation.magie.sort', { nom: r.nom }) : t('journal.revelation.magie.aucune', { nom: r.nom });
    case 'metal': {
      const objets = [...r.objets.map((o) => t('journal.revelation.metal.objet', { objet: o.nom, matieres: o.matieres.map((m) => libelleDeValeur(metalOuGemmeSchema, m).toLocaleLowerCase('fr')).join(', ') })), ...(r.pistoles ? [t('journal.revelation.metal.pistoles', { n: r.pistoles })] : [])];
      return objets.length ? t('journal.revelation.metal', { nom: r.nom, objets: objets.join(', ') }) : t('journal.revelation.metal.aucun', { nom: r.nom });
    }
    case 'auteur': return r.auteur === undefined ? t('journal.revelation.auteur.inconnu', { nom: r.nom }) : t('journal.revelation.auteur', { nom: r.nom, auteur: r.auteur });
    case 'fabrication': return r.ouvrage ? t('journal.revelation.fabrication', { objet: r.objet, dr: r.ouvrage.dr, prix: formatMoney(fromBrass(r.ouvrage.materiaux)) }) : t('journal.revelation.fabrication.aucune', { objet: r.objet });
    case 'danger': return r.dangers.length ? t('journal.revelation.danger', { objet: r.objet, dangers: listeEt(r.dangers.map((d) => t(`journal.revelation.danger.${d}`))) }) : t('journal.revelation.danger.aucun', { objet: r.objet });
    case 'objets': return r.objets.length ? t('journal.revelation.objets', { n: r.metres, objets: r.objets.map((o) => (o.chez === undefined ? t('journal.revelation.objet.auSol', { objet: o.nom }) : t('journal.revelation.objet.chez', { objet: o.nom, chez: o.chez }))).join(', ') })
      : t('journal.revelation.objets.aucun', { n: r.metres });
    case 'lieux': return t(r.lieux.length ? `journal.revelation.lieux.${r.nature}` : `journal.revelation.lieux.${r.nature}.aucun`, { km: r.km, lieux: r.lieux.map(texteDuLieuRevele).join(', ') });
    case 'parole': return t(r.muette ? 'journal.revelation.parole.muette' : 'journal.revelation.parole', { nom: r.nom });
    case 'passages': return t(r.nombre ? 'journal.revelation.passages' : 'journal.revelation.passages.aucun', { n: r.nombre, metres: r.metres });
    case 'motivation': return r.motivation === undefined ? t('journal.revelation.motivation.aucune', { nom: r.nom }) : t('journal.revelation.motivation', { nom: r.nom, motivation: refLabel('motivations', { id: r.motivation }) });
    case 'destinee': return r.prediction === undefined ? t('journal.revelation.destinee.aucune', { nom: r.nom }) : t('journal.revelation.destinee', { nom: r.nom, prediction: r.prediction });
    case 'intention': return texteDeLIntention(r.nom, r.intention);
    case 'presences': return r.noms.length ? t('journal.revelation.presences', { n: r.metres, noms: r.noms.join(', ') }) : t('journal.revelation.presences.aucune', { n: r.metres });
    case 'direction': return r.cap === undefined ? t('journal.revelation.direction.aucune', { nom: r.nom ?? '' })
      : r.nom === undefined ? t('journal.revelation.direction.nord', { cap: libelleDeValeur(dir8Schema, r.cap) })
        : t('journal.revelation.direction', { nom: r.nom, cap: libelleDeValeur(dir8Schema, r.cap) });
    case 'mort': return r.mort ? t('journal.revelation.mort', { nom: r.nom, dits: texteDeLaMort(r.mort, cat) }) : t('journal.revelation.mort.vivant', { nom: r.nom });
    case 'morts': return r.morts.length ? t('journal.revelation.morts', { n: r.morts.length, metres: r.metres, morts: r.morts.map((m) => texteDeLaMort(m, cat)).join(' ; ') }) : t('journal.revelation.morts.aucun', { metres: r.metres });
    case 'meteo': return t('journal.revelation.meteo', { n: r.etape, temps: refLabel('weatherConditions', { id: r.temps }) });
    case 'aucuneMeteo': return t('journal.revelation.aucuneMeteo');
    case 'aucuneTempete': return t('journal.revelation.aucuneTempete');
    case 'tempete': return t('journal.revelation.tempete', {
      force: r.vent !== undefined ? libelleDuCiel({ vent: r.vent }, cat) : refLabel('weatherConditions', { id: r.temps ?? '' }), quand: formatImperial(r.jusquA, cat),
      evolution: t(r.evolution ? `journal.revelation.tempete.${r.evolution}` : 'journal.revelation.tempete.dure'), nature: t(r.magique ? 'journal.revelation.tempete.magique' : 'journal.revelation.tempete.naturelle'),
    });
    case 'objetSansSecret': return t('journal.revelation.objetSansSecret');
    case 'aucunIndice': return t('journal.revelation.aucunIndice');
  }
}
