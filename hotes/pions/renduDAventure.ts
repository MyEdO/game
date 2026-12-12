// Usage interne de la page et des tests de rendu. MyEdO/game#5236
import type { Apercu } from '../kit/kit';

/** Le texte est fourni par le projet. Une planche est un dessin interne et reste opaque. */
export type ApercuDAventure = Omit<Apercu, 'planche'> & { planche?: never };

/** L'hôte associe le dessin à sa configuration, jamais au contenu d'un champ de texte. */
export const dessin = Symbol('dessin');
export interface Configuration<T> { readonly [dessin]: () => T }
export type Piece = Configuration<string>;
export const configurer = <A extends unknown[], T>(f: (...args: A) => T) => (...args: A): Configuration<T> => ({ [dessin]: () => f(...args) });
export const rendre = (piece: Piece | '' | undefined): string => piece ? piece[dessin]() : '';
