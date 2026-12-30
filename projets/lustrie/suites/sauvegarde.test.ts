// @vitest-environment jsdom
/** La sauvegarde automatique de la colonie quand le noyau la refuse. MyEdO/game#7546 */
import { afterEach, describe, expect, it } from 'vitest';
import { quitterLAccueil } from '../../../hotes/pions/accueil.testkit';
import { pageDeColonie } from '../../../hotes/pions/partieDeGestion';
import type { PartieDeLHote } from '../../../src/hote/jouerLeJeu';
import { AUTO_SLOT, cleDEmplacement } from '../../../src/hote/sauvegardes';
import { stockageEnMemoire } from '../../../src/lib/stockage.testkit';
import { mecaniqueDe } from '../../../src/data/schemas/grammaire/mecanique/declarationsRecursives';
import { REGIMES_DE_SCENE } from '../../../src/data/schemas/grammaire/mecanique/regimes';
import { jugerSousCatalogue } from '../../../src/data/schemas/catalogue/references';
import { flowFromEffects } from '../../../src/noyau';
import { apres, cycle } from '../cycle';
import { garder, JEU, ouvrir, reprendre } from '../partie';
import { pilote, premierePartie } from '../pilote.testkit';

afterEach(() => { document.body.innerHTML = ''; });

describe('la sauvegarde automatique de la colonie', () => {
  it('une série d’attaques subies hors bataille ne se garde pas, et la page n’accuse pas le stockage', () => {
    let o!: PartieDeLHote;
    const stockage = stockageEnMemoire();
    document.body.innerHTML = '<main id="jeu" data-theme="gestion"></main>';
    const rats = (p: PartieDeLHote) => p.partie.jouerLeFlowDeScene({
      label: 'Rats',
      flow: flowFromEffects([{ type: 'ops', on: 'membreAuHasard', ops: [jugerSousCatalogue(p.partie.etat().catalogue, () => mecaniqueDe(REGIMES_DE_SCENE).gameOp.parse({
        op: 'attaquesSubies', count: { dice: { n: 1, sides: 10 } },
        assaillant: { statblock: { type: 'statblock', label: 'Rats géants', char: { 'capacite-de-combat': 35 }, traits: [{ id: 'arme', value: 5 }] } },
      }))] }]),
    });
    // Le membre tiré est un héros, pas un marin.
    const { graine, o: temoin } = premierePartie(function unHerosEstAttaque(p) {
      const { passer, agir } = pilote(p);
      passer();
      agir(rats(p));
      passer(() => !!p.partie.etat().serieSubie);
      return !!p.partie.etat().serieSubie;
    });
    temoin.partie.fermer();
    pageDeColonie({
      titre: 'Lustrie', jeu: JEU, accueil: { sur: '', nom: '', campagne: '' }, introduction: '', garder, reprendre, apres,
      ouvrir: (graine, coeur) => { o = ouvrir(graine, coeur); pilote(o).passer(); return o; },
      cycle: (p) => ({ ...cycle(p), commandes: [{ id: 'rats', titre: 'Rats', refus: null, jouer: () => rats(p) }] }),
    })(document.querySelector<HTMLElement>('#jeu')!, stockage, graine);
    quitterLAccueil(document);
    document.querySelector<HTMLElement>('[data-colonie="fonder"]')!.click();
    const gardee = () => stockage.getItem(cleDEmplacement(JEU, AUTO_SLOT));
    expect(gardee(), 'témoin : la fondation se garde').not.toBeNull();
    document.querySelector<HTMLElement>('[data-commande="rats"]')!.click();
    let avant = gardee();
    for (let i = 0; i < 5 && !o.partie.etat().serieSubie; i++) {
      avant = gardee();
      document.querySelector<HTMLElement>('.vue [data-zone="fenetre.gestes"] [data-jeu]:enabled')!.click();
    }
    expect(o.partie.etat().serieSubie, 'témoin : la série est ouverte').not.toBeNull();
    expect([...document.querySelectorAll('[role=alert]')].map((e) => e.textContent)).toEqual([]);
    expect(gardee(), 'la reprise reste celle d’avant').toBe(avant);
  }, 60_000);
});
