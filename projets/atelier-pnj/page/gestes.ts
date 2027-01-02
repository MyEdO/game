/** Les gestes de la page sur le personnage ouvert et sur la sélection. */
import type { SaisieDAtelier } from '../../../hotes/pions/pageDAtelier';
import { parseRefKey, refKey } from '../../../src/noyau';
import {
  aidesDeCreation,
  aLAugmentationDeCaracteristique,
  aLAugmentationDeCompetence,
  auCatalogue,
  avecApparenceTiree,
  auNomFixe,
  auProfil,
  auRangDuTalent,
  auStatbloc,
  auStatblocDuProfil,
  aLaSpecialisation,
  aPartirDeRien,
  auxMutations,
  auxTalentsDeCarriere,
  avecLeTalent,
  blessuresCalculees,
  carrieresOuvertes,
  dEspece,
  duSexe,
  especeDuPersonnage,
  specialisationsDe,
  niveauxDeLaCarriere,
  nomme,
  nomTire,
  sansLaCompetence,
  talentsDuPersonnage,
  varie,
  type CharKey,
  type CleDuProfil,
  type Money,
  type SceneEntity,
  type Statbloc,
} from '../atelier';
import { aLaBourse, aLaQuantite, avecLaPossession, bourseTiree, possessionsDuPersonnage, sansLaPossession } from '../possessions';
import { auDieu, auDomaine, avecLesSorts, sansLeSort, sortsDuPersonnage } from '../magie';
import { ajouterAuStatbloc, avecLeGabarit, sansLeGabarit, auChoixDuGabarit, auxGabarits } from '../gabarits';
import { auTraitDAuteur, avecLeTrait, sansLOption, traitsAProposer } from '../traits';
import { SORTES_DE_DESCRIPTIONS, SORTES_DE_PIECES, type Longueur, type SorteDeDescription } from '../../../src/hote/ficheDePnj';
import { AUCUN_PROFIL, cleDAide } from '../listes';
import type { Cadenas } from '../mesPnj';
import { type Atelier, ouvrir, type Mode, parcoursDe, auParcours, diviniteGardee, rangOuvert } from './tenue';
import { type SorteDuStatbloc, entreesDu, possessionDeCle, cleDePossession, AUCUN } from './saisie';
import { courant, enregistrerLesReglages, nouveau, garderLeCourant, garderLaTroupe, garderLeRemplace, vises, enregistrer } from './garde';
import { tirerAuHasard, prendre, aide } from './tirage';
import { personnagesMontres } from './fiches';

/** Les gestes d'où sort un personnage neuf. MyEdO/game#7794 */
const NAISSANCES: ReadonlySet<string> = new Set(['auHasard', 'unAutre', 'partirDeRien', 'quelPnj']);

/** Le plus d'Augmentations, ou de rangs, qu'une saisie accepte : une valeur maison, contre la faute de frappe. */
const AUGMENTATIONS_AU_PLUS = 99;

/** `ent` sans le libellé de son statbloc, posé faute de nom : le statbloc quitté ou remplacé l'emporte. */
function sansLibelleDuStatbloc(ent: SceneEntity): SceneEntity {
  const { label, ...reste } = ent;
  return label === ent.statblock?.label ? reste : ent;
}

/** Joue le geste `a`, puis enregistre ce qu'il change au personnage gardé qui est ouvert. */
export function jouer(e: Atelier, a: string, saisie: SaisieDAtelier): void {
  geste(e, a, saisie);
  if (NAISSANCES.has(a)) e.ne = courant(e);
  enregistrerLesReglages(e);
}

/** Les Augmentations ou le rang que dit la saisie `valeur`, de 0 à `AUGMENTATIONS_AU_PLUS` ; hors de là, le dit. */
function augmentation(e: Atelier, valeur: string): number {
  const n = Number(valeur) || 0;
  if (n < 0) e.message = 'Une valeur sous 0 revient à 0.';
  if (n > AUGMENTATIONS_AU_PLUS) e.message = `Une valeur au-dessus de ${AUGMENTATIONS_AU_PLUS} revient à ${AUGMENTATIONS_AU_PLUS}.`;
  return Math.min(AUGMENTATIONS_AU_PLUS, Math.max(0, n));
}

function geste(e: Atelier, a: string, saisie: SaisieDAtelier): void {
  const { valeur, i } = saisie;
  e.message = '';
  const statblocAvant = e.ent.statblock;
  switch (a) {
    case 'auHasard':
      nouveau(e);
      e.cadenas = new Set();
      tirerAuHasard(e, e.cadenas);
      break;
    case 'unAutre': tirerAuHasard(e, e.cadenas!); break;
    case 'partirDeRien':
      nouveau(e);
      e.mode = 'statbloc';
      e.ent = aPartirDeRien(e.ent);
      e.avant = courant(e);
      break;
    case 'modifier': e.avant = courant(e); return;
    case 'annulerLesChangements': ouvrir(e, e.avant!); break;
    case 'quelPnj': prendre(e, valeur); e.message = [e.message, `Voici ${auNomFixe(e.ent).label}.`].filter(Boolean).join(' '); return;
    case 'cadenas': {
      const k = saisie.k as Cadenas;
      const cadenas = e.cadenas!;
      if (cadenas.has(k)) cadenas.delete(k);
      else {
        cadenas.add(k);
        if (k === 'carriere') cadenas.delete('classe');
        if (k === 'classe') cadenas.delete('carriere');
      }
      break;
    }
    case 'descriptionDe': {
      const k = saisie.k as SorteDeDescription;
      const sortes = saisie.cochee ? [...e.descriptions.sortes, k] : e.descriptions.sortes.filter((x) => x !== k);
      e.descriptions = { ...e.descriptions, sortes: SORTES_DE_DESCRIPTIONS.map(([x]) => x).filter((x) => sortes.includes(x)) };
      break;
    }
    case 'longueur': e.descriptions = { ...e.descriptions, longueur: saisie.k as Longueur }; break;
    case 'choisirPlusieurs': e.choisis = new Set(); return;
    case 'finirDeChoisir': e.choisis = undefined; return;
    case 'toutChoisir': e.choisis = new Set(personnagesMontres(e).map((l) => l.rang)); return;
    case 'aucunChoisir': e.choisis = new Set(); return;
    case 'troupeNombre': e.troupe.nombre = Math.min(30, Math.max(2, Math.trunc(Number(valeur)) || 2)); return;
    case 'troupeNoms': e.troupe.nomsDifferents = saisie.cochee; return;
    case 'troupeVaries': e.troupe.varies = saisie.cochee; return;
    case 'mode': {
      const mode = saisie.k as Mode;
      if (mode === e.mode) return;
      if (e.ent.creature) e.profil = e.ent.creature.id;
      const parcours = parcoursDe(e.ent);
      const quitte = e.mode;
      e.mode = mode;
      if (mode === 'statbloc') {
        e.ent = auStatblocDuProfil(e.ent, e.profil);
        break;
      }
      if (quitte === 'statbloc') e.ent = sansLibelleDuStatbloc(e.ent);
      if (mode === 'carriere') e.ent = auxGabarits(e.ent, []);
      if (mode === 'carriere' && !Object.keys(parcours).length) {
        const ouverte = carrieresOuvertes(especeDuPersonnage(auProfil(e.ent, e.profil)), e.ignorer)[0];
        auParcours(e, ouverte ? { [ouverte.id]: 1 } : {});
      } else auParcours(e, mode === 'profil' ? {} : parcours);
      break;
    }
    case 'profil':
      if (valeur === AUCUN_PROFIL) {
        e.mode = 'statbloc';
        e.ent = aPartirDeRien(sansLibelleDuStatbloc(e.ent));
        break;
      }
      e.ent = e.mode === 'statbloc' ? auStatblocDuProfil(sansLibelleDuStatbloc(e.ent), valeur) : auProfil(e.ent, valeur, e.mode === 'carriere' ? parcoursDe(e.ent) : undefined);
      e.profil = valeur;
      break;
    case 'car': {
      const sb = e.ent.statblock!;
      const { [saisie.k as CleDuProfil]: _v, ...char } = sb.char;
      e.ent = auStatbloc(e.ent, { ...sb, char: valeur === '' ? char : { ...char, [saisie.k!]: Number(valeur) } });
      break;
    }
    case 'ajouterAuStatbloc': case 'retirerDuStatbloc': case 'champDuStatbloc': {
      const sb = e.ent.statblock!;
      const sorte = saisie.sorte as SorteDuStatbloc;
      const entrees = [...entreesDu(sb, sorte)];
      const rang = saisie.rang;
      if (a === 'ajouterAuStatbloc') {
        if (valeur) e.ent = auStatbloc(e.ent, ajouterAuStatbloc(sb, sorte, valeur));
        break;
      }
      if (a === 'retirerDuStatbloc') entrees.splice(rang, 1);
      else {
        const champ = saisie.champ!;
        const { [champ]: _v, ...reste } = entrees[rang];
        entrees[rang] = valeur === '' ? reste : { ...reste, [champ]: saisie.nombre ? Number(valeur) : valeur };
      }
      const { [sorte]: _l, ...autres } = sb;
      e.ent = auStatbloc(e.ent, (entrees.length ? { ...autres, [sorte]: entrees } : autres) as Statbloc);
      break;
    }
    case 'ajouterGabarit': if (valeur) e.ent = avecLeGabarit(e.ent, valeur); break;
    case 'retirerGabarit': e.ent = sansLeGabarit(e.ent, saisie.rang); break;
    case 'choixDuGabarit': e.ent = auChoixDuGabarit(e.ent, saisie.rang, saisie.cle!, valeur); break;
    case 'aide': e.aide = valeur; break;
    case 'niveauDAide': e.niveauDAide = Number(valeur); break;
    case 'appliquerAide': {
      const quitte = e.mode;
      Object.assign(e, aide(e));
      const { label } = aidesDeCreation().find((x) => cleDAide(x) === e.aide)!;
      e.message = `${label} appliqué${quitte === 'statbloc' ? '' : ' : le PNJ passe en « Saisi à la main », son profil et ses listes s’y éditent'}.`;
      return;
    }
    case 'espece': auParcours(e, e.mode === 'heros' ? {} : parcoursDe(e.ent), { espece: valeur }); break;
    case 'ignorer': e.ignorer = saisie.cochee; break;
    case 'carriere': case 'niveau': {
      const rang = saisie.rang;
      const etapes = Object.entries(parcoursDe(e.ent));
      etapes[rang] = a === 'carriere' ? [valeur, niveauxDeLaCarriere(valeur)[0].niveau] : [etapes[rang][0], Number(valeur)];
      auParcours(e, Object.fromEntries(etapes), { divinite: diviniteGardee(e, etapes[0]?.[0], false) });
      break;
    }
    case 'ajouterCarriere': {
      const p = parcoursDe(e.ent);
      const libre = carrieresOuvertes(e.mode === 'heros' ? e.ent.heros?.species.id : especeDuPersonnage(e.ent), e.ignorer, p).find((o) => !(o.id in p));
      if (libre) auParcours(e, { ...p, [libre.id]: niveauxDeLaCarriere(libre.id)[0].niveau }, { divinite: diviniteGardee(e, Object.keys(p)[0], false) });
      break;
    }
    case 'retirerCarriere': {
      const rang = saisie.rang;
      const reste = Object.entries(parcoursDe(e.ent)).filter((_, k) => k !== rang);
      auParcours(e, Object.fromEntries(reste), { divinite: diviniteGardee(e, reste[0]?.[0], false) });
      break;
    }
    case 'nom': e.ent = nomme(e.ent, valeur); break;
    case 'tirerNom': e.ent = nomme(e.ent, nomTire(e.ent, e.tirerUneGraine())); break;
    case 'sexe': e.ent = duSexe(e.ent, saisie.k as 'M' | 'F'); break;
    case 'apparence': e.apparence = valeur; break;
    case 'sousTitre': e.sousTitre = valeur; break;
    case 'peuple': e.ent = dEspece(e.ent, valeur); break;
    case 'tirerApparence': {
      const tiree = avecApparenceTiree(e.ent, e.tirerUneGraine());
      if (tiree === undefined) e.message = 'Ce profil n’est d’aucune espèce dont l’apparence se tire.';
      else Object.assign(e, { ...tiree, apparenceDansLEncadre: true });
      break;
    }
    case 'apparenceDansLEncadre': e.apparenceDansLEncadre = saisie.cochee; break;
    case 'description': e.description = valeur; break;
    case 'notesDansLEncadre': e.notesDansLEncadre = saisie.cochee; break;
    case 'talentsDeCarriere': e.ent = auxTalentsDeCarriere(e.ent, saisie.k as 'un' | 'tous'); break;
    case 'talentDeCarriere': e.ent = avecLeTalent(e.ent, saisie.k!, saisie.carriere!); break;
    case 'ajouterTalent': case 'ajouterComp': {
      const sorte = a === 'ajouterComp' ? 'skills' : 'talents';
      e.aSpecialiser = valeur && specialisationsDe(sorte, valeur) ? { sorte, id: valeur } : undefined;
      if (valeur && !e.aSpecialiser) e.ent = sorte === 'skills' ? aLAugmentationDeCompetence(e.ent, { id: valeur }, 0) : avecLeTalent(e.ent, valeur);
      break;
    }
    case 'specialiserLAjout': {
      const { sorte, id } = e.aSpecialiser!;
      e.aSpecialiser = undefined;
      e.ent = sorte === 'skills' ? aLAugmentationDeCompetence(e.ent, { id, spec: valeur }, 0) : avecLeTalent(e.ent, refKey(id, valeur));
      break;
    }
    case 'champDuTrait': e.ent = auTraitDAuteur(e.ent, saisie.rang, saisie.champ as 'arg' | 'value', valeur); break;
    case 'retirerTrait': e.ent = sansLOption(e.ent, saisie.rang); break;
    case 'ajouterTrait': if (valeur) e.ent = avecLeTrait(e.ent, { id: valeur }); break;
    case 'traitFacultatif': e.ent = avecLeTrait(e.ent, traitsAProposer(e.ent).facultatifs[i].pose); break;
    case 'traitAPreciser': e.ent = avecLeTrait(e.ent, { id: saisie.k! }); break;
    case 'rangTalent': case 'retirerTalent': {
      const rang = a === 'retirerTalent' ? 0 : augmentation(e, valeur);
      e.ent = auRangDuTalent(e.ent, parseRefKey(saisie.k!), rang);
      const reste = talentsDuPersonnage(e.ent).find((x) => refKey(x.id, x.spec) === saisie.k);
      if (!rang) e.message = reste ? `${reste.libelle} vient de son profil : il y reste au rang ${reste.rang}.` : 'Talent retiré.';
      break;
    }
    case 'augmCar': e.ent = aLAugmentationDeCaracteristique(e.ent, saisie.k as CharKey, augmentation(e, valeur)); break;
    case 'blessuresCalculees': e.ent = blessuresCalculees(e.ent, saisie.cochee); break;
    case 'augmComp': e.ent = aLAugmentationDeCompetence(e.ent, parseRefKey(saisie.k!), augmentation(e, valeur)); break;
    case 'specialisation': e.ent = aLaSpecialisation(e.ent, saisie.sorte as 'skills' | 'talents', parseRefKey(saisie.ref!), valeur); break;
    case 'retirerComp': e.ent = sansLaCompetence(e.ent, parseRefKey(saisie.k!)); break;
    case 'varier': case 'revenir': e.ent = varie(e.ent, a === 'varier', e.tirerUneGraine()); break;
    case 'retirer': {
      const parcours = parcoursDe(e.ent);
      auParcours(e, parcours, { divinite: diviniteGardee(e, Object.keys(parcours)[0], true), graine: e.tirerUneGraine() });
      break;
    }
    case 'ajouterTenu': case 'retirerTenu': {
      const id = a === 'ajouterTenu' ? valeur : saisie.id!;
      if (!id) return;
      e.ent = auxMutations(e.ent, a === 'ajouterTenu' ? [...(e.ent.mutations ?? []), id] : (e.ent.mutations ?? []).filter((x) => x !== id));
      break;
    }
    case 'ajouterPossession': {
      const texte = valeur.trim();
      if (!texte) return;
      e.ent = avecLaPossession(e.ent, auCatalogue('trappings', texte) ? { id: texte } : { texte });
      break;
    }
    case 'qte': {
      const p = possessionDeCle(saisie.k!);
      const tenue = possessionsDuPersonnage(e.ent).find((x) => cleDePossession(x) === saisie.k);
      e.ent = valeur.trim() === '0' ? sansLaPossession(e.ent, p) : aLaQuantite(e.ent, p, Number(valeur));
      if (valeur.trim() === '0') e.message = `« ${tenue?.libelle} » retiré.`;
      break;
    }
    case 'bourse': {
      const lu = (k: keyof Money) => saisie.montants![k];
      const n = (k: keyof Money) => Math.max(0, Math.trunc(Number(lu(k))) || 0);
      e.ent = aLaBourse(e.ent, SORTES_DE_PIECES.every(([, k]) => lu(k) === '') ? undefined : { gold: n('gold'), silver: n('silver'), brass: n('brass') });
      break;
    }
    case 'tirerBourse': e.ent = aLaBourse(e.ent, bourseTiree(e.ent, e.tirerUneGraine())); e.bourseDansLEncadre = true; break;
    case 'bourseDansLEncadre': e.bourseDansLEncadre = saisie.cochee; break;
    case 'domaine': e.ent = auDomaine(e.ent, valeur === AUCUN ? '' : valeur); break;
    case 'dieu':
      if (e.mode === 'heros') auParcours(e, parcoursDe(e.ent), { divinite: valeur });
      else e.ent = auDieu(e.ent, valeur === AUCUN ? '' : valeur);
      break;
    case 'ajouterSort': if (valeur) e.ent = avecLesSorts(e.ent, [valeur]); break;
    case 'toutAjouter': e.ent = avecLesSorts(e.ent, sortsDuPersonnage(e.ent).listes.find((l) => l.cle === saisie.k)?.reserve ?? []); break;
    case 'retirerSort': e.ent = sansLeSort(e.ent, saisie.k!); break;
    case 'notes': e.notes = valeur; break;
    case 'garder': garderLeCourant(e); break;
    case 'garderLaTroupe': return garderLaTroupe(e);
    case 'choisir':
      if (!e.choisis!.delete(i)) e.choisis!.add(i);
      return;
    case 'ouvrir': {
      const p = e.mes[i];
      if (!p) return;
      garderLeRemplace(e);
      return ouvrir(e, p);
    }
    case 'confirmerSuppression': {
      const otes = new Set(vises(e, saisie.k === 'selection').map((p) => p.entite.id));
      if (rangOuvert(e) >= 0 && otes.has(e.ent.id)) e.ouvert = false;
      e.mes = e.mes.filter((p) => !otes.has(p.entite.id));
      e.choisis = undefined;
      enregistrer(e);
      return;
    }
    case 'recherche': e.recherche = valeur; return;
    default: return;
  }
  if (e.ent.statblock !== statblocAvant) e.aides = undefined;
}
