/** Les phrases des ops : les objets et l'argent. */
import type { GameOp } from '../../../../data/schemas/grammaire/mecanique/typesDesOps';
import { type Catalogue, coeurDeLaPartie, entreeDe } from '../../../../data/schemas/catalogue/catalogue';
import { garanti } from '../../../../lib/garanti';
import { qualityRefLabel, refLabel, testSkillLabel } from '../../../../data/schemas/catalogue/libelles';
import { HIT_LOCATION_LABELS, libelleDeDifficulte } from '../../../../engine/types';
import { t } from '../../../../i18n';
import { estDebit, gainOuPerte, humanizeFormula, montantEnMonnaie, quantiteRemise, sansSigne } from '../nombres';
import { libelleDeValeur } from '../../../../data/schemas/grammaire/meta';
import { effetDurableSchema, familleDEnginSchema, genreDArmeSchema, settlementSchema } from '../../../../data/schemas/grammaire/valeurs/enums';
import {
  armourBypassCategorieSchema,
  magieDeLArmeSchema,
  matiereDArmureSchema,
  matiereDObjetSchema,
  matiereViseeSchema,
} from '../../../../data/schemas/grammaire/valeurs/armure';
import { auDebutDeLAventure, echeance, pendant } from '../portees';
import { designeLArgument } from '../../../../engine/flowCore';
import { retraitsDits } from '../../../../engine/weaponDamage';
import { giveTrappingLabel } from '../../../../engine/items/don';
import { familleDuSortTireSchema } from '../../../../data/schemas/grammaire/valeurs/objets';
import { cibleLisible, mentionDeLObjetVise } from '../noms';
import { formatMoney, fromBrass } from '../../../../engine/money';
import { SIZE_LABEL } from '../../../../engine/size';
import type { MotsDesOps } from '../../humanize';

/** Le Test des ops `inapercu` et `percer`, à qui il s'oppose et le Talent qu'il exige. */
export function testDeReperageLisible(r: NonNullable<Extract<GameOp, { op: 'inapercu' }>['reperage']>, cat: Catalogue): string {
  return `${garanti(testSkillLabel(r, cat), 'inapercu', 'testDeReperage')} ${libelleDeDifficulte(r.difficulty, coeurDeLaPartie(cat))}`
    + (r.contre ? t(`codex.op.reperage.${r.contre}`) : '') + (r.talent ? t('codex.op.reperage.talent', { talent: refLabel('talents', r.talent, undefined, cat) }) : '');
}

export const MOTS_DES_OBJETS = {
  ap: (o, cat) => {
    const { perte, n } = gainOuPerte(o.amount, cat);
    const pa = o.surLArmure ? t(o.armure ? 'codex.op.pa.surLArmure.matiere' : 'codex.op.pa.surLArmure', { n, ...(o.armure ? { matiere: libelleDeValeur(matiereDArmureSchema, o.armure) } : {}) }) : o.localisation ? t(perte ? 'codex.op.pa.localisation.perd' : 'codex.op.pa.localisation', { n, loc: HIT_LOCATION_LABELS[o.localisation] }) : t(perte ? 'codex.op.pa.perd' : 'codex.op.pa', { n });
    return pa + (o.attackType ? t('codex.op.pa.contre', { attaque: libelleDeValeur(genreDArmeSchema, o.attackType) }) : '')
      + (o.matiere ? t('codex.op.pa.matiere', { matiere: libelleDeValeur(matiereDObjetSchema, o.matiere) }) : '') + (o.nonCumules ? t('codex.op.pa.nonCumules') : '') + echeance(o, cat);
  },
  money: (o, cat) => {
    const debit = estDebit(o.montant.brass);
    const montant = debit ? sansSigne(o.montant.brass) : o.montant.brass;
    const { valeur, note } = montantEnMonnaie(montant, cat);
    if (o.groupe) return `${t(debit ? 'codex.op.argent.groupe.perd' : 'codex.op.argent.groupe.gagne', { valeur })}${note}`;
    return `${t(debit ? 'codex.op.argent.perd' : 'codex.op.argent.gagne', { valeur })}${note}${o.diceParDR ? t('codex.op.argent.parDR', { n: o.diceParDR.amount, dr: o.diceParDR.every }) : ''}${o.jusquAuTerme ? t('codex.op.jusquAuTerme') : ''}${auDebutDeLAventure(o)}`;
  },
  augmentWeapon: (o, cat) => {
    // LDB 42 l.145 ; LDB 43 l.252, l.281
    const pieces = [
      ...(o.addQualities ?? []).map((id) => qualityRefLabel({ id }, cat)),
      ...(o.damage != null ? [t('codex.op.armeAugmentee.degatsDeLArme', { n: humanizeFormula(o.damage, cat) })] : []),
      ...(o.auChoix ? [t('codex.op.armeAugmentee.auChoix', { noms: o.auChoix.map((id) => qualityRefLabel({ id }, cat)).join(', ') })] : []),
      ...(o.magie ? [libelleDeValeur(magieDeLArmeSchema, o.magie)] : []),
      ...(o.matiere ? [t('codex.fiche.objetVise.matiere', { matiere: libelleDeValeur(matiereViseeSchema, o.matiere) })] : []),
      ...(o.damageBonus != null ? [t('codex.op.armeAugmentee.degats', { n: humanizeFormula(o.damageBonus, cat), compte: Number(o.damageBonus) })] : []),
      ...(o.severiteDesCritiques != null ? [t('codex.op.armeAugmentee.severite', { n: humanizeFormula(o.severiteDesCritiques, cat) })] : []),
      ...(o.allongeEnPlus ? [t('codex.op.armeAugmentee.allonge', { n: o.allongeEnPlus })] : []),
      ...(o.allongeAEgalite ? [t('codex.op.armeAugmentee.allongeAEgalite')] : []),
      ...(o.onHitEffects?.length ? [t('codex.op.armeAugmentee.aLaTouche')] : []),
      ...retraitsDits(o, cat),
      ...(o.suppressEnchants ? [t('op.frag.enchantementsSuspendus')] : []),
      ...(o.fragile ? [t('op.frag.fragile')] : []),
      ...(o.exemplaires !== undefined ? [t('codex.op.armeAugmentee.nombre', { n: humanizeFormula(o.exemplaires, cat), compte: Number(o.exemplaires) })] : []),
      ...(o.passive?.length ? [t('op.frag.passifDArme')] : []),
    ];
    return `${t('codex.op.armeAugmentee', { arme: o.armes ? t('codex.op.armeAugmentee.visee', { nom: o.armes.map((id) => refLabel('trappings', { id }, undefined, cat)).join(', ') }) : '', pieces: pieces.length ? ` (${pieces.join(', ')})` : '' })}${echeance(o, cat)}`;
  },
  damageArmour: (o, cat) => o.moitie ? t('codex.op.armureEndommagee.moitie', { armure: libelleDeValeur(armourBypassCategorieSchema, o.bypass!) }) : o.localisation === 'toutes' ? t('codex.op.armureEndommagee.partout') : o.bypass ? t('codex.op.armureEndommagee.brise', { armure: libelleDeValeur(armourBypassCategorieSchema, o.bypass) })
    : o.auHasard !== undefined ? t('codex.op.armureEndommagee.auHasard', { pa: humanizeFormula(o.auHasard, cat), compte: Number(o.auHasard) })
    : o.objet
    ? t(o.entiere ? 'codex.op.armureEndommagee.objetEntier' : 'codex.op.armureEndommagee.objet', { objet: refLabel('trappings', o.objet, undefined, cat) }) + (o.epargne ? t('codex.op.armureEndommagee.epargne', { effet: libelleDeValeur(effetDurableSchema, o.epargne) }) : '') : o.matiere ? o.localisation ? t('codex.op.armureEndommagee.matiere', { loc: HIT_LOCATION_LABELS[o.localisation] }) : t('codex.op.armureEndommagee')
    : t(o.localisation ? 'codex.op.armureEndommagee.localisation' : 'codex.op.armureEndommagee.touche', { loc: o.localisation ? HIT_LOCATION_LABELS[o.localisation] : '' }),
  damageWornGear: () => t('codex.op.equipementEndommage'),
  disponibiliteAuTroc: (o) => t(o.crans < 0 ? 'codex.op.disponibiliteAuTroc.acquis' : 'codex.op.disponibiliteAuTroc.cede'),
  giveTrapping: (o, cat) => {
    const terme = (o.jusquAuTerme ? t('codex.op.jusquAuTerme') : '') + (o.replique ? t('codex.op.replique') : '')
      + (o.etat ? t('codex.op.remiseDObjet.etat', { etat: refLabel('etatsDObjet', o.etat, undefined, cat) }) : '');
    if (o.aChoisir) return t('codex.op.objetAComposer') + terme;
    if (o.aComposer) return 'plafond' in o.aComposer ? t('codex.op.objetAComposer') : t('codex.op.objetAComposer.introuvable', { fois: o.aComposer.foisSonPrix });
    const { compte, echelle } = quantiteRemise(o, cat);
    if (o.cuvee) return t('codex.op.remiseDeCuvee', { fois: compte && `${compte}× `, etat: o.etat ? t('codex.op.remiseDeCuvee.etat', { etat: refLabel('etatsDObjet', o.etat, undefined, cat) }) : '' });
    return t('codex.op.remiseDObjet', { fois: compte && `${compte}× `, objet: giveTrappingLabel(o, (id) => entreeDe('trappings', id, cat)), echelle })
      + (!o.sortTire ? '' : 'ni' in o.sortTire
        ? t('codex.op.remiseDObjet.sortTire', { domaine: o.sortTire.domain ? refLabel('domains', o.sortTire.domain, undefined, cat) : libelleDeValeur(familleDuSortTireSchema, o.sortTire.famille), ni: o.sortTire.ni })
        : t('codex.op.remiseDObjet.sortDeLaTable', { table: refLabel('effectTables', o.sortTire.table, undefined, cat) }))
      + cibleLisible(o.target && { pick: 1, table: o.target }) + terme;
  },
  confisquer: (o) => t(o.tout ? 'codex.op.confisquer.tout' : 'codex.op.confisquer') + (o.magiquesParPenitence ? t('codex.op.confisquer.magiques') : '') + (o.enDepot ? t('codex.op.confisquer.enDepot') : ''),
  augmentationsPerdues: (o, cat) => t('codex.op.augmentationsPerdues', { skill: refLabel('skills', o.skill, undefined, cat) }),
  ecouler: (o, cat) => {
    const pourcent = humanizeFormula(o.pct, cat);
    return o.clientele ? t('codex.op.ecouler.clientele', { pourcent, taille: libelleDeValeur(settlementSchema, o.clientele) }) : t(o.unSeulAchat ? 'codex.op.ecouler.unSeulAchat' : 'codex.op.ecouler', { pourcent });
  },
  dette: (o, cat) => t(o.pret ? 'codex.op.dette.pret' : 'codex.op.dette', { montant: typeof o.montant === 'number' ? formatMoney(fromBrass(o.montant)) : t('codex.op.argent.enSous', { valeur: humanizeFormula(o.montant, cat), compte: Number(o.montant) }), ...(o.pret ? { creancier: o.pret.creancier, interet: formatMoney(fromBrass(o.pret.interet)) } : {}) }),
  grantWeapon: (o, cat) => o.profilDeLaForme ? t('codex.op.octroiDArme.profil', { nom: o.label }) : t('codex.op.octroiDArme', { nom: o.label, bf: o.plusBF ? 'BF+' : '', degats: humanizeFormula(o.damage, cat) }),
  grantNaturalWeapon: (o, cat) => t('codex.op.octroiDArmeNaturelle', { nom: o.label, bf: o.plusBF !== false ? 'BF+' : '', degats: humanizeFormula(o.damage, cat) }) + (o.value ? t('codex.op.octroiDArmeNaturelle.valeur', { n: o.value }) : ''),
  piecesMaintenues: (o) => t('codex.op.piecesMaintenues', { n: o.enc }),
  maxWeaponHands: (o, cat) => `${t('codex.op.mainsDArmeMax', { n: o.hands })}${pendant(o, cat)}`,
  detruireLObjet: (o) => t(o.vise !== 'armeVisee' ? `codex.op.objetDetruit.${o.vise}` : o.magique ? 'codex.op.objetDetruit.armeVisee.magique' : 'codex.op.objetDetruit.armeVisee'),
  planterLeBouclier: (o, cat) => t('codex.op.planterLeBouclier', { n: o.actions, qualites: o.qualities.map((q) => qualityRefLabel(q, cat)).join(', ') }),
  disarm: (o) => t(o.saisie ? 'codex.op.desarmement.saisie' : 'codex.op.desarmement'),
  removeShipPoste: (o) => t('codex.op.retraitDePoste', { familles: o.familles.map((f) => libelleDeValeur(familleDEnginSchema, f)).join(', ') }),
  light: (o, cat) => t('codex.op.lumiere', { n: humanizeFormula(o.radiusM, cat) }) + (o.feu ? t('codex.op.lumiere.feu') : '') + (o.perceLesTenebres ? t('codex.op.lumiere.perceLesTenebres') : ''),
  prixFeint: (o, cat) => t('codex.op.prixFeint', { n: humanizeFormula(o.facteur, cat), duree: pendant(o, cat) }) + (o.reperage ? t('codex.op.inapercu.reperage', { test: testDeReperageLisible(o.reperage, cat) }) : ''),
  horsDuMonde: (o, cat) => o.reprendre ? t('codex.op.horsDuMonde.reprendre') : t('codex.op.horsDuMonde', { duree: pendant(o, cat) }) + (o.fin ? t('codex.op.horsDuMonde.rendu') : '') + (o.reprise ? t('codex.op.horsDuMonde.parLeSort') : ''),
  prendreEnMain: (o, cat) => o.de === 'sol' ? t('codex.op.prendreEnMain.sol', { portee: humanizeFormula(o.rangeM!, cat), enc: humanizeFormula(o.encMax!, cat) }) : t(o.de ? 'codex.op.prendreEnMain.cible' : 'codex.op.prendreEnMain'),
  poserLEtatDeLObjet: (o, cat) => t('codex.op.poserLEtatDeLObjet', { etat: refLabel('etatsDObjet', o.etat, undefined, cat) }) + (!o.esprit ? '' : designeLArgument(o.esprit) ? t('codex.op.poserLEtatDeLObjet.esprit.auChoix') : t('codex.op.poserLEtatDeLObjet.esprit', { esprit: refLabel('creatures', o.esprit, undefined, cat) })) + (o.count === undefined ? '' : t('codex.op.poserLEtatDeLObjet.nombre', { n: humanizeFormula(o.count, cat) })),
  transformerLObjet: (o, cat) => {
    const n = o.count === undefined ? '' : t('codex.op.transformerLObjet.quantite', { n: humanizeFormula(o.count, cat) });
    if ('memeObjet' in o.en) return t('codex.op.transformerLObjet.memeObjet') + n;
    if ('matiere' in o.en) return t('codex.op.transformerLObjet.matiere');
    return 'objet' in o.en ? t('codex.op.transformerLObjet.objet', { objet: refLabel('trappings', o.en.objet, undefined, cat) }) + n : t('codex.op.transformerLObjet.matierePremiere', { objet: refLabel('trappings', o.en.matierePremiere, undefined, cat) });
  },
  reparerUnObjet: (o, cat) => o.quality ? t('codex.op.reparerUnObjet', { qualite: refLabel('qualities', o.quality, undefined, cat) }) : t('codex.op.reparerUnObjet.etat'),
  revelerLeDefaut: (o) => t('codex.op.defautDeRune', { issue: t(`rune.defaut.${o.issue}`) }),
  taillerLObjet: (o) => o.pour ? t('codex.op.objetTaille', { taille: SIZE_LABEL[o.pour] }) : t(o.armures ? 'codex.op.objetTaille.armure' : 'codex.op.objetTaille.porteur'),
  poserDesQualites: (o, cat) => {
    if (o.auChoix) return t(`codex.op.qualite.pose.${o.auChoix}AuChoix`);
    const { remove } = o;
    const retraits = [...(remove?.malediction ? [t('codex.op.qualite.retire.malediction')] : []), ...(remove?.qualities ? [t('codex.op.qualite.retire', { qualites: remove.qualities.map((id) => refLabel('qualities', { id }, undefined, cat)).join(', ') })] : [])];
    if (retraits.length) return [...retraits, ...(o.qualities ? [t('codex.op.qualite.pose', { qualites: o.qualities.map((q) => qualityRefLabel(q, cat)).join(', ') })] : [])].join(', ');
    return o.qualities?.length ? t('codex.op.qualite.pose', { qualites: o.qualities.map((q) => qualityRefLabel(q, cat)).join(', ') + cibleLisible(o.target) }) + (o.jours === undefined ? '' : t('codex.op.qualite.pose.jours', { n: humanizeFormula(o.jours, cat), compte: Number(o.jours) })) + (o.defaut ? t('codex.op.qualite.pose.defaut') : '') : t('codex.op.qualite.pose.aCacher');
  },
  objetPerdu: (o, cat) => o.gardes ? t('codex.op.objetPerdu.gardes') : o.enEtat ? t('codex.op.objetPerdu.enEtat', { etat: refLabel('etatsDObjet', o.enEtat, undefined, cat) }) : o.cibleObjet ? t('codex.op.objetPerdu.tous', { objets: mentionDeLObjetVise(o.cibleObjet, cat) }) : o.enMetal ? t('codex.op.objetPerdu.enMetal', { defaut: refLabel('qualities', o.enMetal, undefined, cat) }) : o.aLaTire ? t('codex.op.objetPerdu.aLaTire') : o.magiques ? t(o.tirage === 'auHasard' ? 'codex.op.objetPerdu.magiques.auHasard' : o.tirage === 'auChoix' ? 'codex.op.objetPerdu.magiques.auChoix' : 'codex.op.objetPerdu.magiques.plusPrecieux') : t(o.encMax === undefined ? `codex.op.objetPerdu.${o.tirage}` : 'codex.op.objetPerdu.leger', { enc: o.encGarde ?? o.encMax ?? 0, peuple: o.peuple ? refLabel('groups', o.peuple, undefined, cat) : '', valeur: o.valeurMin ? formatMoney(fromBrass(o.valeurMin)) : '' }),
} satisfies Partial<MotsDesOps>;
