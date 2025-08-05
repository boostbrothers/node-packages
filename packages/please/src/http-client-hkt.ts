import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse } from 'axios';
// Remove Result dependency - use HKT Response types directly
import { HttpMethod, ExtractPathParams, ContentType } from './http-types';
import { HttpRequest, RequestOptions, createRequest } from './request-types';
import {
  HttpResponse,
  SuccessResponse,
  ErrorResponse,
  ResponseByStatus,
  createSuccessResponse,
  createErrorResponse,
  isSuccessResponse,
} from './response-types';
import {
  ApiEndpoints,
  EndpointRegistry,
  ExtractEndpointInfo,
  createEndpoint,
} from './endpoint-types';
import { version } from '../package.json';

// HKT-based HttpClient
export class HktHttpClient<Endpoints extends ApiEndpoints = {}> {
  private instance: AxiosInstance;
  private registry?: EndpointRegistry<Endpoints>;

  constructor(
    private readonly baseUrl: string,
    private readonly options?: {
      headers?: Record<string, string>;
      timeout?: number;
      appName?: string;
      endpoints?: Endpoints;
    }
  ) {
    this.instance = axios.create({
      baseURL: baseUrl,
      headers: {
        'User-Agent': `please/${version}; ${options?.appName || 'HKT-Client'}`,
        'Content-Type': 'application/json',
        ...options?.headers,
      },
      timeout: options?.timeout || 30000,
    });

    if (options?.endpoints) {
      this.registry = new EndpointRegistry(options.endpoints);
    }
  }

  // Type-safe request method with HKT
  async request<
    Path extends string,
    Method extends HttpMethod,
    Body = never,
    ResponseData = unknown,
    ErrorType = string
  >(
    method: Method,
    path: Path,
    options?: RequestOptions<Path, Method, Body>
  ): Promise<SuccessResponse<ResponseData> | ErrorResponse<ErrorType>> {
    try {
      const request = createRequest(method, path, options);
      const processedPath = this.processPath(path, options?.pathParams as ExtractPathParams<Path>);

      const axiosConfig: AxiosRequestConfig = {
        method,
        url: processedPath,
        headers: options?.headers,
        params: options?.query,
        data: (options as any)?.body,
        signal: options?.signal,
      };

      const response = await this.instance.request(axiosConfig);
      const successResponse = createSuccessResponse(
        response.status as any,
        response.data,
        response.headers as Record<string, string>
      );

      return successResponse as SuccessResponse<ResponseData>;
    } catch (error: any) {
      if (axios.isAxiosError(error)) {
        const statusCode = error.response?.status || 500;
        const errorResponse = createErrorResponse(
          statusCode as any,
          error.response?.data?.error || error.message,
          error.response?.headers as Record<string, string>
        );
        return errorResponse as ErrorResponse<ErrorType>;
      }
      
      const unknownErrorResponse = createErrorResponse(
        500,
        'Unknown error occurred',
        {}
      );
      return unknownErrorResponse as ErrorResponse<ErrorType>;
    }
  }

  // Endpoint-based request (when registry is available)
  async requestEndpoint<K extends keyof Endpoints>(
    key: K,
    ...args: Endpoints[K] extends {
      request: HttpRequest<infer Path, infer Method, infer Body>;
    }
      ? [RequestOptions<Path, Method, Body>?]
      : []
  ): Promise<SuccessResponse<any> | ErrorResponse<any>> {
    if (!this.registry) {
      throw new Error('Endpoint registry not available. Provide endpoints in constructor.');
    }

    const endpoint = this.registry.getEndpoint(key) as any;
    const [options] = args;

    return this.request(
      endpoint.method,
      endpoint.path,
      options as any
    );
  }

  // Convenience methods
  GET<Path extends string, ResponseData = unknown, ErrorType = string>(
    path: Path,
    options?: RequestOptions<Path, 'GET', never>
  ): Promise<SuccessResponse<ResponseData> | ErrorResponse<ErrorType>> {
    return this.request<Path, 'GET', never, ResponseData, ErrorType>('GET', path, options);
  }

  POST<Path extends string, Body = unknown, ResponseData = unknown, ErrorType = string>(
    path: Path,
    options?: RequestOptions<Path, 'POST', Body>
  ): Promise<SuccessResponse<ResponseData> | ErrorResponse<ErrorType>> {
    return this.request<Path, 'POST', Body, ResponseData, ErrorType>('POST', path, options);
  }

  PUT<Path extends string, Body = unknown, ResponseData = unknown, ErrorType = string>(
    path: Path,
    options?: RequestOptions<Path, 'PUT', Body>
  ): Promise<SuccessResponse<ResponseData> | ErrorResponse<ErrorType>> {
    return this.request<Path, 'PUT', Body, ResponseData, ErrorType>('PUT', path, options);
  }

  PATCH<Path extends string, Body = unknown, ResponseData = unknown, ErrorType = string>(
    path: Path,
    options?: RequestOptions<Path, 'PATCH', Body>
  ): Promise<SuccessResponse<ResponseData> | ErrorResponse<ErrorType>> {
    return this.request<Path, 'PATCH', Body, ResponseData, ErrorType>('PATCH', path, options);
  }

  DELETE<Path extends string, ResponseData = unknown, ErrorType = string>(
    path: Path,
    options?: RequestOptions<Path, 'DELETE', never>
  ): Promise<SuccessResponse<ResponseData> | ErrorResponse<ErrorType>> {
    return this.request<Path, 'DELETE', never, ResponseData, ErrorType>('DELETE', path, options);
  }

  // Client configuration
  setHeaders(headers: Record<string, string>): HktHttpClient<Endpoints> {
    return new HktHttpClient(this.baseUrl, {
      ...this.options,
      headers: {
        ...this.options?.headers,
        ...headers,
      },
    });
  }

  setTimeout(timeout: number): HktHttpClient<Endpoints> {
    return new HktHttpClient(this.baseUrl, {
      ...this.options,
      timeout,
    });
  }

  withEndpoints<NewEndpoints extends ApiEndpoints>(
    endpoints: NewEndpoints
  ): HktHttpClient<NewEndpoints> {
    return new HktHttpClient(this.baseUrl, {
      ...this.options,
      endpoints,
    });
  }

  // Utility methods
  private processPath(path: string, pathParams?: Record<string, string | number>): string {
    if (!pathParams) return path;
    
    let processedPath = path;
    Object.entries(pathParams).forEach(([key, value]) => {
      // Support both {param} and :param formats
      processedPath = processedPath
        .replaceAll(`{${key}}`, String(value))
        .replaceAll(`:${key}`, String(value));
    });
    
    return processedPath;
  }

  // Health check
  async healthCheck(): Promise<SuccessResponse<{ status: 'ok'; timestamp: string }> | ErrorResponse<any>> {
    const result = await this.GET<'/health', { status: 'ok'; timestamp: string }>('/health');
    
    if (isSuccessResponse(result)) {
      return {
        ...result,
        data: { status: 'ok' as const, timestamp: new Date().toISOString() }
      };
    }
    
    return result;
  }

  // Debug utilities
  getBaseUrl(): string {
    return this.baseUrl;
  }

  getEndpoints(): Endpoints | undefined {
    return this.options?.endpoints;
  }

  listAvailableEndpoints(): Array<{ key: keyof Endpoints; method: HttpMethod; path: string }> | undefined {
    return this.registry?.listEndpoints();
  }
}

// Factory function
export function createHktHttpClient<Endpoints extends ApiEndpoints = {}>(
  baseUrl: string,
  options?: {
    headers?: Record<string, string>;
    timeout?: number;
    appName?: string;
    endpoints?: Endpoints;
  }
): HktHttpClient<Endpoints> {
  return new HktHttpClient(baseUrl, options);
}

// Type-safe client builder
export class HttpClientBuilder {
  private config: {
    baseUrl?: string;
    headers?: Record<string, string>;
    timeout?: number;
    appName?: string;
  } = {};

  baseUrl(url: string) {
    this.config.baseUrl = url;
    return this;
  }

  headers(headers: Record<string, string>) {
    this.config.headers = { ...this.config.headers, ...headers };
    return this;
  }

  timeout(ms: number) {
    this.config.timeout = ms;
    return this;
  }

  appName(name: string) {
    this.config.appName = name;
    return this;
  }

  build<Endpoints extends ApiEndpoints = {}>(endpoints?: Endpoints): HktHttpClient<Endpoints> {
    if (!this.config.baseUrl) {
      throw new Error('Base URL is required');
    }

    return createHktHttpClient(this.config.baseUrl, {
      ...this.config,
      endpoints,
    });
  }
}

export const httpClientBuilder = () => new HttpClientBuilder();

// Re-export for convenience
export { createEndpoint, ApiEndpoints };
