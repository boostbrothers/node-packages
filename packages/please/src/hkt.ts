// HKT (Higher-Kinded Types) Core Infrastructure

// Base HKT interfaces
export interface HKT<URI, A> {
  readonly _URI: URI;
  readonly _A: A;
}

export interface HKT2<URI, E, A> {
  readonly _URI: URI;
  readonly _E: E;
  readonly _A: A;
}

export interface HKT3<URI, R, E, A> {
  readonly _URI: URI;
  readonly _R: R;
  readonly _E: E;
  readonly _A: A;
}

// URI-to-Kind mapping interfaces
export interface URItoKind<A> {}
export interface URItoKind2<E, A> {}
export interface URItoKind3<R, E, A> {}

// Type aliases for URI sets
export type URIS = keyof URItoKind<any>;
export type URIS2 = keyof URItoKind2<any, any>;
export type URIS3 = keyof URItoKind3<any, any, any>;

// Kind constructors
export type Kind<URI extends URIS, A> = URItoKind<A>[URI];
export type Kind2<URI extends URIS2, E, A> = URItoKind2<E, A>[URI];
export type Kind3<URI extends URIS3, R, E, A> = URItoKind3<R, E, A>[URI];

// Core typeclasses
export interface Functor<F extends URIS> {
  readonly URI: F;
  readonly map: <A, B>(fa: Kind<F, A>, f: (a: A) => B) => Kind<F, B>;
}

export interface Monad<M extends URIS> extends Functor<M> {
  readonly of: <A>(a: A) => Kind<M, A>;
  readonly flatMap: <A, B>(ma: Kind<M, A>, f: (a: A) => Kind<M, B>) => Kind<M, B>;
}

export interface Bifunctor<F extends URIS2> {
  readonly URI: F;
  readonly bimap: <E, A, G, B>(
    fea: Kind2<F, E, A>,
    f: (e: E) => G,
    g: (a: A) => B
  ) => Kind2<F, G, B>;
  readonly mapLeft: <E, A, G>(fea: Kind2<F, E, A>, f: (e: E) => G) => Kind2<F, G, A>;
}
