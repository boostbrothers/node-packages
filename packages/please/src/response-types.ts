import { HKT3, URItoKind3 } from './hkt';
import {
  StatusCode,
  ContentType,
  SuccessStatusCode,
  ErrorStatusCode,
  StatusCodeContainer,
} from './http-types';

// Response HKT
export const RESPONSE_URI = 'Response';
export type ResponseURI = typeof RESPONSE_URI;

export interface HttpResponse<
  SC extends StatusCode,
  CT extends ContentType,
  Data
> {
  readonly statusCode: SC;
  readonly contentType: CT;
  readonly data: Data;
  readonly headers: Record<string, string>;
  readonly isSuccess: StatusCodeContainer<SC, Data>['isSuccess'];
  readonly timestamp: Date;
}

// Response type mappings
export type SuccessResponse<Data, CT extends ContentType = 'application/json'> = {
  [SC in SuccessStatusCode]: HttpResponse<SC, CT, Data>;
}[SuccessStatusCode];

export type ErrorResponse<Error = string, CT extends ContentType = 'application/json'> = {
  [SC in ErrorStatusCode]: HttpResponse<SC, CT, { error: Error }>;
}[ErrorStatusCode];

export type ResponseByStatus<Data, Error = string> = {
  200: HttpResponse<200, 'application/json', Data>;
  201: HttpResponse<201, 'application/json', Data>;
  204: HttpResponse<204, 'application/json', void>;
  400: HttpResponse<400, 'application/json', { error: Error; details?: any }>;
  401: HttpResponse<401, 'application/json', { error: 'Unauthorized' }>;
  403: HttpResponse<403, 'application/json', { error: 'Forbidden' }>;
  404: HttpResponse<404, 'application/json', { error: 'Not Found' }>;
  422: HttpResponse<422, 'application/json', { error: Error; validation?: any }>;
  500: HttpResponse<500, 'application/json', { error: 'Internal Server Error' }>;
};

// Response builders
export const createSuccessResponse = <Data, CT extends ContentType = 'application/json'>(
  statusCode: SuccessStatusCode,
  data: Data,
  headers: Record<string, string> = {},
  contentType: CT = 'application/json' as CT
): SuccessResponse<Data, CT> => {
  return {
    statusCode,
    contentType,
    data,
    headers,
    isSuccess: true,
    timestamp: new Date(),
  } as SuccessResponse<Data, CT>;
};

export const createErrorResponse = <Error = string, CT extends ContentType = 'application/json'>(
  statusCode: ErrorStatusCode,
  error: Error,
  headers: Record<string, string> = {},
  contentType: CT = 'application/json' as CT
): ErrorResponse<Error, CT> => {
  return {
    statusCode,
    contentType,
    data: { error },
    headers,
    isSuccess: false,
    timestamp: new Date(),
  } as ErrorResponse<Error, CT>;
};

// Response type guards - more flexible generics
export const isSuccessResponse = <T>(
  response: T
): response is T extends SuccessResponse<any> ? T : never => {
  return (response as any).isSuccess === true;
};

export const isErrorResponse = <T>(
  response: T
): response is T extends ErrorResponse<any> ? T : never => {
  return (response as any).isSuccess === false;
};

// Union type for responses
export type ApiResponse<Data, Error = string> = SuccessResponse<Data> | ErrorResponse<Error>;

// Content type parsers
export interface ContentTypeParser<CT extends ContentType, T> {
  contentType: CT;
  parse: (raw: string) => T;
  stringify: (data: T) => string;
}

export const jsonParser: ContentTypeParser<'application/json', any> = {
  contentType: 'application/json',
  parse: (raw: string) => JSON.parse(raw),
  stringify: (data: any) => JSON.stringify(data),
};

export const textParser: ContentTypeParser<'text/plain', string> = {
  contentType: 'text/plain',
  parse: (raw: string) => raw,
  stringify: (data: string) => data,
};

// HKT integration
declare module './hkt' {
  interface URItoKind3<R, E, A> {
    [RESPONSE_URI]: HttpResponse<
      R extends StatusCode ? R : StatusCode,
      E extends ContentType ? E : ContentType,
      A
    >;
  }
}
