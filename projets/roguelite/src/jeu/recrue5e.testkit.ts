/**
 * Les héros de témoin : une recrue 5e, un Soldat recruté par le jeu (`recrue`, la création 5e du noyau sous les règles
 * du roguelite), posé au roster d'une partie dont la salle d'armes enseigne le niveau 3 ; un héros 4e nu du moteur
 * (`heros4e`) et le jeu de leurs achats en Partie.
 */
import { expect } from 'vitest';
import { ameliorer, nouvellePartie, recrue, PROFILS, type Etat, type Heros } from './index';
import { offreDAchat, progression, type CibleDuPas, type EtapeDuPlan } from '../noyau';
import { createHero } from '../../../../src/engine/character';
import { byId, creerPartie, etatInitialDuJeu, fabriqueLocale, type Combatant, type Intention } from '../../../../src/noyau';
import { composerLeJeu } from '../../../../src/hote/catalogue';
import { REGLES_DU_ROGUELITE } from '../noyau/partie';
import { poserLaBourse } from './bourse.testkit';

/** La partie et sa recrue 5e, `xp` PX à dépenser. */
export function recrue5e(xp: number): { e: Etat; h: Heros } {
  const e = nouvellePartie(7);
  poserLaBourse(e, 10_000); e.trophees = 10;
  expect(ameliorer(e, 'salle')).toBeNull();
  expect(ameliorer(e, 'salle')).toBeNull();
  const h = recrue(e, PROFILS.find((p) => p.id === 'soldat')!);
  h.c.xp = xp;
  expect(h.c.progression).toBe('5e');
  e.roster.push(h);
  return { e, h };
}

/** Un héros 4e de la carrière `carriere` créé par le moteur (`createHero`) à la graine `graine`, son Talent et ses Sorts
 *  mineurs d'identité, sans Augmentation de création, `xp` PX à dépenser. */
export function heros4e(carriere: string, graine: number, xp: number): Heros {
  const p = PROFILS.find((x) => x.id === carriere)!;
  const c = createHero({
    idNeuf: fabriqueLocale(`v${graine}`), speciesId: 'humains-reiklander', careerId: carriere, label: carriere, seed: graine, careerTalent: p.identite.talent,
    ...(p.identite.sortsMineurs ? { pettySpells: [...p.identite.sortsMineurs] } : {}),
  });
  return { c: { ...c, xp }, carriere, espece: 'humains-reiklander', expeditions: 0, victoires: 0 };
}

/** VDM 05 l.84. */
export function alchimiste4eAvecMetiers(pointsDesMetiers: number): Heros {
  const h = heros4e('alchimiste', 3, 10_000);
  const c = h.c;
  c.careerLevel = 2;
  c.careerSlotChoices = {};
  c.talents = [{ talentId: 'detection-d-artefact', times: 1 }];
  c.charAdvances = Object.fromEntries(progression(c).caracs.map((k) => [k.id, 10]));
  const explicites = [
    { id: 'evaluation' }, { id: 'intuition' }, { id: 'perception' }, { id: 'marchandage' },
    { id: 'savoir', spec: 'magie' }, { id: 'langue', spec: 'magick' },
  ];
  c.skills = explicites.map((ref) => ({ ...ref, characteristic: byId('skill', ref.id)!.characteristic, advances: 10 }));
  for (const spec of ['forgeron', 'orfevre']) {
    c.skills.push({ id: 'metier', spec, characteristic: 'dexterite', advances: pointsDesMetiers });
  }
  return h;
}

type SerieDAchats = (CibleDuPas | { genre: 'talent'; ref: { id: string; spec?: string } } | { genre: 'niveau' }) & { fois: number };

/** Joue chaque achat dans une partie et mesure le débit par étape. */
export function jouerLesAchatsAuNoyau(c: Combatant, etapes: readonly SerieDAchats[]) {
  const partie = creerPartie({ ...etatInitialDuJeu(), party: [structuredClone(c)], flags: {} }, {
    graine: 7, catalogue: composerLeJeu(REGLES_DU_ROGUELITE), cadence: 'manuel', desFixes: true, persisterLeHeros: () => {},
  });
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
        const journal = partie.envoyer({ type: verbe, args } as unknown as Intention).journal;
        if (avant === (heros().xp ?? 0)) {
          const refus = journal.find((l) => l.de === 'journal');
          if (refus?.de !== 'journal') throw new Error(`Achat sans débit ni refus : ${JSON.stringify(achat)}`);
          if (depart !== avant) couts.push(depart - avant);
          if (refus.entree.sorte !== 'ligne') throw new Error(`Refus d’achat sans texte : ${JSON.stringify(refus.entree)}`);
          return { heros: heros(), couts, refus: refus.entree.texte };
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
export function verifierLePrixDuPlan(c: Combatant, etapes: readonly EtapeDuPlan[]) {
  const total = etapes.reduce((s, x) => s + x.cout, 0);
  const joue = jouerLesAchatsAuNoyau({ ...c, xp: total }, etapes);
  expect(joue.refus).toBeNull();
  expect(joue.couts).toEqual(etapes.map((x) => x.cout));
  expect(joue.heros.xp).toBe(0);
  return joue.heros;
}
