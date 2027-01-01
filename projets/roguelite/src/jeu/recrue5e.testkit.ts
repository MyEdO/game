/**
 * Les héros de témoin : une recrue 5e, un Soldat recruté par le jeu (`recrue`, la création 5e du noyau sous les règles
 * du roguelite), posé au roster d'une partie dont la salle d'armes enseigne le niveau 3 ; un héros 4e nu du moteur
 * (`heros4e`) et le jeu de leurs achats en Partie.
 */
import { libelleDEspece } from '../noyau/etatDuProjet';
import { catalogueDuProcessus } from '../../../../src/data/catalogueDuProcessus';
import { entreeDe } from '../../../../src/data/schemas/catalogue/catalogue';
import { expect } from 'vitest';
import { ameliorer, identiteDuProfil, nouvellePartie, recrue, PROFILS, type PartieDuRoguelite, type Heros } from './index';
import { JEU_DU_ROGUELITE, offreDAchat, progression, type CibleDuPas, type Coeur, type EtapeDuPlan } from '../noyau';
import { composerLeJeu } from '../../../../src/hote/catalogue';
import { fabriqueLocale, type Combatant, type Intention } from '../../../../src/noyau';
import { ouvrirLeBancDesAchats } from '../noyau.testkit';
import { poserLaBourse, poserLesTrophees } from './bourse.testkit';

/** La partie et sa recrue 5e, `xp` PX à dépenser. */
export function recrue5e(xp: number): { e: PartieDuRoguelite; h: Heros } {
  const e = nouvellePartie(7);
  poserLaBourse(e, 10_000); poserLesTrophees(e, 10);
  expect(ameliorer(e, 'salle')).toBeNull();
  expect(ameliorer(e, 'salle')).toBeNull();
  const h = recrue(e, PROFILS.find((p) => p.id === 'soldat')!);
  h.c.xp = xp;
  expect(h.c.progression).toBe('5e');
  return { e, h };
}

/** Le jeu du roguelite sous le cœur 4e. */
export const JEU_4E = composerLeJeu({ ...JEU_DU_ROGUELITE.composition, coeur: '4e' });

function optionsDuHeros4e(carriere: string, graine: number) {
  const { identite } = identiteDuProfil(PROFILS.find((x) => x.id === carriere)!, JEU_4E);
  return {
    idNeuf: fabriqueLocale(`v${graine}`), speciesId: 'humains-reiklander', careerId: carriere, label: carriere, seed: graine, careerTalent: identite.talent,
    ...(identite.sortsMineurs ? { sortsChoisis: [...identite.sortsMineurs] } : {}),
  };
}

type CreerHeros4e = (options: ReturnType<typeof optionsDuHeros4e>) => Combatant;

/** Un héros 4e de la carrière `carriere` créé par le moteur (`createHero`) à la graine `graine`, son Talent et ses Sorts
 *  mineurs d'identité, sans Augmentation de création, `xp` PX à dépenser. */
export function heros4e(carriere: string, graine: number, xp: number, createHero: CreerHeros4e): Heros {
  const c = createHero(optionsDuHeros4e(carriere, graine));
  return { c: { ...c, xp }, espece: libelleDEspece(c, composerLeJeu(JEU_DU_ROGUELITE.composition)), expeditions: 0, victoires: 0 };
}

/** VDM 30 l.36. */
export function alchimiste4eAvecMetiers(pointsDesMetiers: number, createHero: CreerHeros4e): Heros {
  const h = heros4e('alchimiste', 3, 10_000, createHero);
  const c = h.c;
  c.careerLevel = 2;
  c.careerSlotChoices = {};
  c.talents = [{ talentId: 'detection-d-artefact', times: 1 }];
  c.charAdvances = Object.fromEntries(progression(c, JEU_4E).caracs.map((k) => [k.id, 10]));
  const explicites = [
    { id: 'evaluation' }, { id: 'intuition' }, { id: 'perception' }, { id: 'marchandage' },
    { id: 'savoir', spec: 'magie' }, { id: 'langue', spec: 'magick' },
  ];
  c.skills = explicites.map((ref) => ({ ...ref, characteristic: entreeDe('skills', ref.id, catalogueDuProcessus())!.characteristic, advances: 10 }));
  for (const spec of ['forgeron', 'orfevre']) {
    c.skills.push({ id: 'metier', spec, characteristic: 'dexterite', advances: pointsDesMetiers });
  }
  return h;
}

type SerieDAchats = (CibleDuPas | { genre: 'talent'; ref: { id: string; spec?: string } } | { genre: 'sort'; id: string } | { genre: 'niveau' }) & { fois: number };

/** Joue chaque achat dans une partie et mesure le débit par étape. */
export function jouerLesAchatsAuNoyau(c: Combatant, etapes: readonly SerieDAchats[], coeur?: Coeur) {
  const partie = ouvrirLeBancDesAchats(c, coeur);
  const couts: number[] = [];
  const heros = () => partie.etat().party[0];
  try {
    for (const etape of etapes) {
      const depart = heros().xp ?? 0;
      for (let i = 0; i < etape.fois; i++) {
        const achat = etape.genre === 'niveau' ? { genre: 'niveau' as const, niveau: (heros().careerLevel ?? 1) + 1 } : etape;
        const offre = offreDAchat(partie.etat(), c.id, achat);
        if (!offre) throw new Error(`Achat absent de la vue : ${JSON.stringify(achat)}`);
        const avant = heros().xp ?? 0;
        const { verbe, args } = offre.geste;
        partie.envoyer({ type: verbe, args } as unknown as Intention);
        const refus = partie.etat().refus?.raison ?? null;
        if (avant === (heros().xp ?? 0)) {
          if (refus === null) throw new Error(`Achat sans débit ni refus : ${JSON.stringify(achat)}`);
          if (depart !== avant) couts.push(depart - avant);
          return { heros: heros(), couts, refus };
        }
      }
      couts.push(depart - (heros().xp ?? 0));
    }
    return { heros: heros(), couts, refus: null };
  } finally {
    partie.fermer();
  }
}

/** Vérifie le prix de chaque étape annoncé par le plan. */
export function verifierLePrixDuPlan(c: Combatant, etapes: readonly Exclude<EtapeDuPlan, { genre: 'objet' }>[], coeur?: Coeur) {
  const total = etapes.reduce((s, x) => s + x.cout, 0);
  const joue = jouerLesAchatsAuNoyau({ ...c, xp: total }, etapes, coeur);
  expect(joue.refus).toBeNull();
  expect(joue.couts).toEqual(etapes.map((x) => x.cout));
  expect(joue.heros.xp).toBe(0);
  return joue.heros;
}
