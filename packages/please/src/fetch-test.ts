// Quick test to verify fetch implementation works
import { createHktHttpClient } from './http-client-hkt';
import { isSuccessResponse, isErrorResponse } from './response-types';

interface TestUser {
  id: number;
  name: string;
  email: string;
}

async function testFetchImplementation() {
  console.log('🧪 Testing fetch-based HKT HttpClient...');
  
  const client = createHktHttpClient('https://jsonplaceholder.typicode.com', {
    appName: 'FetchTest',
    timeout: 10000,
  });

  try {
    // Test GET request
    console.log('📡 Testing GET request...');
    const usersResult = await client.GET<'/users', TestUser[]>('/users');
    
    if (isSuccessResponse(usersResult)) {
      console.log(`✅ GET Success: Fetched ${usersResult.data.length} users`);
      console.log(`   Status: ${usersResult.statusCode}`);
      console.log(`   First user: ${usersResult.data[0]?.name}`);
    } else {
      console.log(`❌ GET Failed: ${usersResult.statusCode} - ${usersResult.data}`);
    }

    // Test POST request
    console.log('\n📝 Testing POST request...');
    const newUser = { name: 'Fetch User', email: 'fetch@test.com' };
    const createResult = await client.POST<'/users', typeof newUser, TestUser>('/users', {
      body: newUser,
    });
    
    if (isSuccessResponse(createResult)) {
      console.log(`✅ POST Success: Created user with ID ${createResult.data.id}`);
      console.log(`   Status: ${createResult.statusCode}`);
    } else {
      console.log(`❌ POST Failed: ${createResult.statusCode} - ${createResult.data}`);
    }

    // Test error handling
    console.log('\n🚫 Testing error handling...');
    const errorResult = await client.GET<'/nonexistent', any>('/nonexistent');
    
    if (isErrorResponse(errorResult)) {
      console.log(`✅ Error handling works: ${errorResult.statusCode}`);
    } else {
      console.log('❌ Error handling failed');
    }

    console.log('\n🎉 All tests completed!');
    
  } catch (error) {
    console.error('💥 Test failed with exception:', error);
  }
}

// Export for potential use
export { testFetchImplementation };

// Only run if this file is executed directly
if (require.main === module) {
  testFetchImplementation().catch(console.error);
}