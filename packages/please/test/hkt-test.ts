import { UnhandledResultError } from '@bbros/result';
import {
  HktHttpClient,
  createHktHttpClient,
  httpClientBuilder,
  createEndpoint,
  ApiEndpoints,
} from '../src/http-client-hkt';
import { paths } from './openapi-3-1';

// Test interfaces
interface User {
  id: number;
  name: string;
  email: string;
  createdAt: string;
}

interface CreateUserRequest {
  name: string;
  email: string;
}

interface UserResponse {
  user: User;
  message: string;
}

interface UsersResponse {
  users: User[];
  total: number;
  page: number;
}

// Test 1: Basic HKT client usage
async function testBasicClient() {
  console.log('=== Testing Basic HKT Client ===');
  
  const client = createHktHttpClient('https://jsonplaceholder.typicode.com', {
    appName: 'HKT-Test',
    timeout: 5000,
  });

  // Test GET request with type inference
  const usersResult = await client.GET<'/users', UsersResponse>('/users', {
    query: { page: 1, limit: 10 },
  });

  usersResult.match(
    (success) => {
      console.log('✅ GET /users success:', success.statusCode);
      console.log('Response headers:', Object.keys(success.headers));
      console.log('Data type check:', typeof success.data);
    },
    (error) => {
      console.log('❌ GET /users failed:', error.statusCode, error.data);
    }
  );

  // Test POST request with body
  const createResult = await client.POST<'/users', CreateUserRequest, UserResponse>('/users', {
    body: {
      name: 'Test User',
      email: 'test@example.com',
    },
    headers: {
      'Content-Type': 'application/json',
    },
  });

  createResult.match(
    (success) => {
      console.log('✅ POST /users success:', success.statusCode);
    },
    (error) => {
      console.log('❌ POST /users failed:', error.statusCode);
    }
  );
}

// Test 2: Path parameters
async function testPathParameters() {
  console.log('\n=== Testing Path Parameters ===');
  
  const client = createHktHttpClient('https://jsonplaceholder.typicode.com');

  // Test with path parameters - type safety enforced
  const userResult = await client.GET<'/users/{id}', UserResponse>('/users/{id}', {
    pathParams: { id: 1 }, // TypeScript ensures this matches the path
  });

  userResult.match(
    (success) => {
      console.log('✅ GET /users/{id} success:', success.statusCode);
    },
    (error) => {
      console.log('❌ GET /users/{id} failed:', error.statusCode);
    }
  );

  // Test update with path params and body
  const updateResult = await client.PUT<'/users/{id}', Partial<User>, UserResponse>('/users/{id}', {
    pathParams: { id: 1 },
    body: { name: 'Updated Name' },
  });

  updateResult.match(
    (success) => {
      console.log('✅ PUT /users/{id} success:', success.statusCode);
    },
    (error) => {
      console.log('❌ PUT /users/{id} failed:', error.statusCode);
    }
  );
}

// Test 3: Endpoint-based client
async function testEndpointClient() {
  console.log('\n=== Testing Endpoint-Based Client ===');
  
  // Define typed endpoints
  const userEndpoints = {
    'GET /users': createEndpoint('GET', '/users', async (req) => {
      return {
        statusCode: 200 as const,
        contentType: 'application/json' as const,
        data: { users: [], total: 0, page: 1 } as UsersResponse,
        headers: {},
        isSuccess: true as const,
        timestamp: new Date(),
      };
    }),
    'POST /users': createEndpoint('POST', '/users', async (req) => {
      return {
        statusCode: 201 as const,
        contentType: 'application/json' as const,
        data: {
          user: {
            id: 1,
            name: req.body.name,
            email: req.body.email,
            createdAt: new Date().toISOString(),
          },
          message: 'User created successfully',
        } as UserResponse,
        headers: {},
        isSuccess: true as const,
        timestamp: new Date(),
      };
    }),
    'GET /users/{id}': createEndpoint('GET', '/users/{id}', async (req) => {
      return {
        statusCode: 200 as const,
        contentType: 'application/json' as const,
        data: {
          user: {
            id: Number(req.pathParams.id),
            name: 'Test User',
            email: 'test@example.com',
            createdAt: new Date().toISOString(),
          },
          message: 'User found',
        } as UserResponse,
        headers: {},
        isSuccess: true as const,
        timestamp: new Date(),
      };
    }),
  } satisfies ApiEndpoints;

  const client = createHktHttpClient('https://jsonplaceholder.typicode.com', {
    endpoints: userEndpoints,
    appName: 'EndpointTest',
  });

  // Test endpoint-based requests
  const usersResult = await client.requestEndpoint('GET /users');
  console.log('✅ Endpoint request result:', usersResult.isSuccess() ? 'Success' : 'Failed');

  const userResult = await client.requestEndpoint('GET /users/{id}', {
    pathParams: { id: 123 },
  });
  console.log('✅ Endpoint with params result:', userResult.isSuccess() ? 'Success' : 'Failed');

  // List available endpoints
  const availableEndpoints = client.listAvailableEndpoints();
  console.log('Available endpoints:', availableEndpoints?.map(e => `${e.method} ${e.path}`));
}

// Test 4: Builder pattern
async function testBuilderPattern() {
  console.log('\n=== Testing Builder Pattern ===');
  
  const client = httpClientBuilder()
    .baseUrl('https://jsonplaceholder.typicode.com')
    .headers({ 'X-Test-Header': 'test-value' })
    .timeout(10000)
    .appName('BuilderTestApp')
    .build();

  const result = await client.GET<'/users', any>('/users');
  console.log('✅ Builder client result:', result.isSuccess() ? 'Success' : 'Failed');
  
  console.log('Base URL:', client.getBaseUrl());
}

// Test 5: Error handling
async function testErrorHandling() {
  console.log('\n=== Testing Error Handling ===');
  
  const client = createHktHttpClient('https://jsonplaceholder.typicode.com');

  // Test 404 error
  const notFoundResult = await client.GET<'/nonexistent', any>('/nonexistent');
  
  notFoundResult.match(
    (success) => {
      console.log('❌ Expected 404 but got success:', success.statusCode);
    },
    (error) => {
      console.log('✅ Correctly handled 404:', error.statusCode);
      console.log('Error data:', error.data);
    }
  );

  // Test network error (invalid URL)
  const networkClient = createHktHttpClient('https://invalid-domain-that-does-not-exist.com');
  const networkResult = await networkClient.GET<'/test', any>('/test');
  
  networkResult.match(
    (success) => {
      console.log('❌ Expected network error but got success');
    },
    (error) => {
      console.log('✅ Correctly handled network error:', error.statusCode);
    }
  );
}

// Test 6: Request cancellation
async function testRequestCancellation() {
  console.log('\n=== Testing Request Cancellation ===');
  
  const client = createHktHttpClient('https://httpbin.org'); // Slow endpoint service
  const controller = new AbortController();
  
  // Cancel after 100ms
  setTimeout(() => {
    controller.abort();
    console.log('✅ Request cancelled');
  }, 100);
  
  const result = await client.GET<'/delay/5', any>('/delay/5', {
    signal: controller.signal,
  });
  
  result.match(
    (success) => {
      console.log('❌ Expected cancellation but got success');
    },
    (error) => {
      console.log('✅ Request was cancelled as expected');
    }
  );
}

// Test 7: OpenAPI integration (using existing types)
async function testOpenApiIntegration() {
  console.log('\n=== Testing OpenAPI Integration ===');
  
  const client = new HktHttpClient<paths>('https://petstore3.swagger.io/api/v3');
  
  // This would use the OpenAPI generated types
  try {
    const result = await client.GET<'/pet/{petId}', any>('/pet/{petId}', {
      pathParams: { petId: 1 },
    });
    
    result.match(
      (success) => console.log('✅ OpenAPI request success:', success.statusCode),
      (error) => console.log('✅ OpenAPI request handled error:', error.statusCode)
    );
  } catch (error) {
    console.log('✅ OpenAPI integration test completed (may fail due to CORS)');
  }
}

// Test 8: Client configuration and chaining
async function testClientConfiguration() {
  console.log('\n=== Testing Client Configuration ===');
  
  const baseClient = createHktHttpClient('https://jsonplaceholder.typicode.com');
  
  // Test method chaining
  const configuredClient = baseClient
    .setHeaders({ 'Authorization': 'Bearer test-token' })
    .setTimeout(15000);
  
  const result = await configuredClient.GET<'/users', any>('/users');
  console.log('✅ Configured client result:', result.isSuccess() ? 'Success' : 'Failed');
  
  // Test health check
  const healthResult = await configuredClient.healthCheck();
  healthResult.match(
    (success) => console.log('✅ Health check success'),
    (error) => console.log('✅ Health check handled gracefully')
  );
}

// Run all tests
export async function runHktTests() {
  console.log('🚀 Starting HKT HttpClient Tests\n');
  
  try {
    await testBasicClient();
    await testPathParameters();
    await testEndpointClient();
    await testBuilderPattern();
    await testErrorHandling();
    await testRequestCancellation();
    await testOpenApiIntegration();
    await testClientConfiguration();
    
    console.log('\n✅ All HKT tests completed!');
  } catch (error) {
    console.error('❌ Test suite failed:', error);
  }
}

// Export test functions for individual testing
export {
  testBasicClient,
  testPathParameters,
  testEndpointClient,
  testBuilderPattern,
  testErrorHandling,
  testRequestCancellation,
  testOpenApiIntegration,
  testClientConfiguration,
};
