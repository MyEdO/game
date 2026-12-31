/** Un Skink, un Skink caméléon et un Ogre joués à Skeggi : créés sur l'écran du personnage, partis de leur lieu, trois semaines passées et leurs PX
 *  dépensés. Lustria 67 ; ADE II 08 ; MyEdO/game#8116 */
import { describe, expect, it } from 'vitest';
import { createHero } from '../../../src/engine/character';
import { restoreFortune } from '../../../src/engine/fortune';
import { idsDeTest } from '../../../src/engine/idsDeTest.testkit';
import { appliquerLesOptions, priseDeLOption, sujetDesOptions } from '../../../src/engine/optionsDeCreation';
import { possesses } from '../../../src/engine/skills';
import { seComprennent } from '../../../src/noyau/accords';
import { lieuDuGroupe } from '../../../src/noyau';
import { drainerCeQuiArrete } from '../../../src/tourAuSiege.testkit';
import { CATALOGUE, partie } from '../skeggi';
import { reponses, unTour, type Raconte } from './concession.testkit';
import { avec, conteur, type JoueurDeSkeggi } from './conteur.testkit';

const QUARTIER = 'quartier-des-etrangers', DU_CAMP = 'du-camp-des-skinks', SKINKS = 'reseau-skink-d-hexoatl';
const SOIGNEUX = partie.prets.find((p) => p.id === 'chilaq')!;
const GORGEK = partie.prets.find((p) => p.id === 'gorgek')!;

/** Le héros composé de l'espèce `espece` et de la carrière `carriere`, à la place du héros prêt, sa partie racontée depuis l'origine `origine`. */
function compose<R>(espece: string, carriere: string, origine: string, jouer: (r: Raconte, j: JoueurDeSkeggi) => R): R {
  return avec(partie.prets[0].id, (j, s) => {
    const peuple = j.apresLeChoix(j.aComposer(origine, espece === 'ogres' ? GORGEK : SOIGNEUX), 'espece', espece);
    j.menerPar(j.apresLeChoix(peuple, 'carriere', carriere), null);
    const c = conteur(j, s, 'envie_riche', origine);
    const ops: Raconte['ops'] = (...liste) => c.flow({ type: 'ops', on: 'groupe', ops: liste });
    return jouer({ ...c, j, s, ops, allerA: (lieu) => ops({ op: 'deplacerCompagnie', vers: { lieu: { id: lieu as never } } }), menacer: () => undefined }, j);
  });
}

describe.each([
  ['skinks-joueurs', 'eclaireur-5e', DU_CAMP, QUARTIER],
  ['cameleons-joueurs', 'eclaireur-5e', DU_CAMP, QUARTIER],
  ['ogres', 'mangeur-d-hommes', 'le-debarquement', 'playa'],
])('%s, %s', (espece, carriere, origine, lieu) => {
  it('se crée, part de son lieu, passe trois semaines et dépense ses PX', () => compose(espece, carriere, origine, (r) => {
    const lui = () => r.s().party[0];
    expect([lui().species, lui().career, lui().size, lieuDuGroupe(r.s())?.id]).toEqual([espece, carriere, espece === 'ogres' ? 'grande' : 'petite', lieu]);
    for (let n = 0; n < 3; n++) unTour(r, drainerCeQuiArrete);
    expect([lui().dead ?? false, r.s().battle]).toEqual([false, null]);
    r.ops({ op: 'px', amount: 500 } as never);
    const avant = lui().xp!;
    r.j.o.partie.envoyer({ type: 'suivreLePlanDuHeros', args: [lui().id] } as never);
    expect([lui().xp! < avant, lui().career]).toEqual([true, carriere]);
  }), 60_000);
});

describe('la marque d’un Ancien', () => {
  it('prend deux points de Chance pour toujours (Lustria 67 l.87)', () => {
    const skink = (marque: boolean) => {
      const h = createHero({ idNeuf: idsDeTest, speciesId: 'skinks-joueurs', careerId: 'eclaireur-5e', careerLevel: 1, label: 'S', seed: 8116, progression: '5e', reserves: { fate: 1, fortuneDeBase: 2 } }, CATALOGUE);
      const prise = priseDeLOption({ id: 'marque-d-un-ancien', rangee: 'marque-de-chotec' }, sujetDesOptions({ speciesId: 'skinks-joueurs', careerId: 'eclaireur-5e' }, CATALOGUE), CATALOGUE)!;
      if (marque) appliquerLesOptions(h, [prise], true, idsDeTest, CATALOGUE);
      return [h.fortune, restoreFortune(h, CATALOGUE).heros.fortune];
    };
    expect([skink(false), skink(true)]).toEqual([[2, 2], [0, 0]]);
  });
});

describe('un Skink de Lustrie', () => {
  it('garde sa Carrière : aucun maître ne lui en propose une autre, aucune ne se prend', () => compose('skinks-joueurs', 'eclaireur-5e', DU_CAMP, (r) => {
    r.parler('skeggi-tour-d-eriksson', 'elsabeth');
    expect(reponses(r)).not.toContain('r-survie');
    r.clore();
    r.ops({ op: 'px', amount: 500 } as never, { op: 'entrerEnCarriere', carrieres: ['messager-5e'] });
    r.j.o.partie.envoyer({ type: 'changerDeCarriere', args: [r.s().party[0].id, 'chasseur-5e', 1] } as never);
    expect(r.s().party[0].career).toBe('eclaireur-5e');
  }));

  it('un Éclaireur humain, lui, change de Carrière', () => compose('humains-reiklander', 'eclaireur-5e', 'le-debarquement', (r) => {
    r.ops({ op: 'entrerEnCarriere', carrieres: ['messager-5e'] });
    expect(r.s().party[0].career).toBe('messager-5e');
  }));

  it('est attendu de l’interprète, et comprend les siens sans lui ni savoir lire, et parle mal le reikspiel (Lustria 54 l.89)', () => compose('skinks-joueurs', 'eclaireur-5e', DU_CAMP, (r) => {
    const langue = (spec: string) => r.s().party[0].skills.find((x) => x.id === 'langue' && x.spec === spec)?.advances;
    expect([langue('saurien'), langue('reikspiel')]).toEqual([30, 5]);
    expect(possesses(r.s().party[0], { id: 'lire-ecrire' } as never, r.s().catalogue)).toBe(false);
    expect(seComprennent(r.s(), r.s().compagnieDuGroupe, SKINKS)).toBe(true);
    r.parler('skeggi-quartier-des-etrangers', 'interprete');
    expect(reponses(r)).toEqual(['r1']);
    expect(r.s().objectives.map((o) => o.id)).toContain('l-interprete-du-quartier');
    r.repondre('r1');
    r.clore();
    expect(['la-tour', 'l-interprete-du-quartier'].map((id) => r.s().objectives.some((o) => o.id === id))).toEqual([true, false]);
    r.allerA('camp-des-skinks');
    r.parler('skeggi-camp-des-skinks', 'oxitla');
    expect(reponses(r), 'Oxitla l’a envoyé, ils se connaissent').toEqual(['r9']);
  }));
});
