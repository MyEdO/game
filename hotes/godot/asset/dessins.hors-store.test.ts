/**
 * LE CATALOGUE DES DESSINS (#3935, `dessins.ts`) : chaque icône (pièce peinte ou tracé nu, avec la peinture et le trait
 * de `picto`), chaque fond, chaque couche de paysage, chaque cadre de
 * panneau et chaque motif de carte de son registre y est, au cadre de son type, et chaque jeton `var(--…)` d'un dessin a
 * sa couleur aux teintes de sa famille ou au thème de l'hôte (`Dessin`, `projet/art/theme.tres`), que
 * `projet/scripts/dessin.gd` lit pour le tracer ; les teintes des motifs et du décor de la carte (`decor`, au cadre de la
 * carte, #5630) sont les jetons `--carte-*` du kit (`hotes/kit/jetons.css`, #5626), chacun lu par un motif ou par le décor,
 * et chaque jeton du sol, d'un fond de zone semée, d'un aplat ou d'un tracé du décor (`STYLE_DU_SOL`, `SEMIS_DES_MOTIFS`,
 * `STYLES_DES_MOTIFS`, #5696) y a sa teinte ; chaque cadre qu'un style de `projet/art` nomme y est.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { listerDossier } from '../../../scripts/guards/lib/lister.mjs';
import { CADRE, CADRES, COUCHES_DE_PAYSAGE, DESSINS_DES_MOTIFS, FONDS, gardeRobe, ICON_DEFS } from '../../../src/noyau/index';
import { JETONS_DES_FACTIONS } from '../../../src/hote/projection';
import { SEMIS_DES_MOTIFS, STYLE_DU_SOL, STYLES_DES_MOTIFS } from '../../../src/data/schemas/motifs';
import { PEINTURE_DU_PICTO, TRAIT_DU_PICTO } from '../../kit/kit';
import { figerLesDessins, JETONS_CSS, teintesDuKit } from './dessins';

const ART = fileURLToPath(new URL('../projet/art/', import.meta.url));
const THEME = readFileSync(join(ART, 'theme.tres'), 'utf8');
const KIT = readFileSync(JETONS_CSS, 'utf8');
/** Les attributs SVG des fragments du décor que le noyau compose (`decorDuPlan`) : le sol, les fonds des zones semées,
 *  les aplats et les tracés. */
const ATTRIBUTS_DU_DECOR = [STYLE_DU_SOL, ...Object.values(SEMIS_DES_MOTIFS).map((s) => s.fond), ...Object.values(STYLES_DES_MOTIFS)];
const jetonsDe = (svg: string) => [...svg.matchAll(/var\(--([a-z0-9-]+)\)/g)].map((m) => m[1]);

describe('le catalogue des dessins de l’hôte Godot', () => {
  const catalogue = figerLesDessins();

  it('porte chaque icône, chaque fond, chaque couche de paysage, chaque cadre et chaque motif de son registre, au cadre de son type', () => {
    expect([...Object.keys(catalogue.icone.dessins), ...Object.keys(catalogue.icone.traces)].sort()).toEqual(Object.keys(ICON_DEFS).sort());
    expect(Object.keys(catalogue.fond.dessins)).toEqual(Object.keys(FONDS));
    expect(Object.keys(catalogue.paysage.dessins)).toEqual(Object.keys(COUCHES_DE_PAYSAGE));
    expect(Object.keys(catalogue.cadre.dessins)).toEqual(Object.keys(CADRES));
    expect(Object.keys(catalogue.cadre.tranches)).toEqual(Object.keys(CADRES));
    expect(Object.keys(catalogue.motif.dessins)).toEqual(Object.keys(DESSINS_DES_MOTIFS));
    expect([catalogue.icone, catalogue.fond, catalogue.paysage, catalogue.cadre, catalogue.motif].map((type) => [type.largeur, type.hauteur])).toEqual([[24, 24], [320, 96], [1600, 900], [128, 128], [100, 100]]);
    expect([catalogue.decor.largeur, catalogue.decor.hauteur], 'le décor au cadre de la carte').toEqual([CADRE.w, CADRE.h]);
    expect(Object.keys(catalogue.embleme.dessins), 'chaque emblème de la garde-robe (#5638)').toEqual(gardeRobe.filter((e) => e.kind === 'embleme').map((e) => e.id));
  });

  it('chaque jeton d’un dessin a sa couleur aux teintes de sa famille ou au thème', () => {
    const couleurs = new Set([...THEME.matchAll(/^Dessin\/colors\/(\w+) = /gm)].map((m) => m[1]));
    expect(couleurs.has('encre'), 'la couleur de `currentColor`').toBe(true);
    const sansCouleur = Object.entries(catalogue).flatMap(([famille, type]) => {
      const teintes: Record<string, string> = 'teintes' in type ? type.teintes : {};
      return ['dessins' in type ? Object.values(type.dessins) : ATTRIBUTS_DU_DECOR, 'traces' in type ? Object.values(type.traces) : []].flat().flatMap(jetonsDe).filter((j) => !(j in teintes) && !couleurs.has(j.replace(/-/g, '_'))).map((j) => `${famille} : ${j}`);
    });
    expect([...new Set(sansCouleur)], 'un jeton sans teinte de sa famille ni couleur au thème `Dessin`').toEqual([]);
  });

  it('peint un tracé nu d’icône comme `picto` du kit, et garde chaque icône dans une seule part', () => {
    expect([catalogue.icone.peinture, catalogue.icone.trait]).toEqual([PEINTURE_DU_PICTO, TRAIT_DU_PICTO]);
    expect(Object.keys(catalogue.icone.dessins).filter((id) => id in catalogue.icone.traces)).toEqual([]);
    expect(Object.entries(ICON_DEFS).filter(([id, d]) => (d.trace === undefined) !== (id in catalogue.icone.dessins)).map(([id]) => id)).toEqual([]);
  });

  it('les teintes des motifs sont les jetons `--carte-*` du kit, chacun lu par au moins un motif, par le décor ou comme teinte d’une faction (`JETONS_DES_FACTIONS`, #5985)', () => {
    const duKit = Object.keys(teintesDuKit(KIT));
    expect(duKit.length).toBeGreaterThan(0);
    expect(catalogue.motif.teintes).toEqual(teintesDuKit(KIT));
    expect(catalogue.decor.teintes).toEqual(teintesDuKit(KIT));
    const lus = new Set([...[...Object.values(catalogue.motif.dessins), ...ATTRIBUTS_DU_DECOR].flatMap(jetonsDe), ...JETONS_DES_FACTIONS]);
    expect([...lus].filter((j) => !duKit.includes(j)), 'un jeton de motif ou de faction hors des `--carte-*` du kit').toEqual([]);
    expect(duKit.filter((j) => !lus.has(j)), 'un `--carte-*` du kit qu’aucun motif, ni le décor, ni une faction ne lit').toEqual([]);
  });

  it('un jeton changé au kit change les teintes figées ; une valeur non hex est refusée', () => {
    const [jeton, couleur] = Object.entries(teintesDuKit(KIT))[0];
    const autre = couleur.toLowerCase() === '#000000' ? '#ffffff' : '#000000';
    expect(teintesDuKit(KIT.replace(`--${jeton}:${couleur}`, `--${jeton}:${autre}`))[jeton]).toBe(autre);
    expect(() => teintesDuKit(KIT.replace(`--${jeton}:${couleur}`, `--${jeton}:rgba(0,0,0,.5)`))).toThrow(`--${jeton}`);
  });

  it('chaque cadre qu’un style de `projet/art` nomme (`cadre.gd`) est au catalogue', () => {
    const nommes = listerDossier(ART).filter((f) => f.endsWith('.tres')).flatMap((f) => [...readFileSync(join(ART, f), 'utf8').matchAll(/^cadre = "([^"]+)"$/gm)].map((m) => `${f} : ${m[1]}`));
    expect(nommes.length).toBeGreaterThan(0);
    expect(nommes.filter((n) => !(n.split(' : ')[1] in catalogue.cadre.tranches)), 'un cadre nommé hors du catalogue').toEqual([]);
  });
});
