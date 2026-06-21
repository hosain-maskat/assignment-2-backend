async function runTests() {
  const baseUrl = 'http://127.0.0.1:5001/api';
  console.log('--- Starting API Tests ---\n');

  try {
    // 1. Test Signup
    console.log('1. Testing POST /api/auth/signup...');
    const randomEmail = `user${Date.now()}@test.com`;
    let res = await fetch(`${baseUrl}/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Test Contributor',
        email: randomEmail,
        password: 'password123',
        role: 'contributor'
      })
    });
    let data = await res.json();
    console.log('Signup Status:', res.status);
    console.log('Signup Response:', data);
    console.log('--------------------------------\n');

    // 2. Test Login
    console.log('2. Testing POST /api/auth/login...');
    res = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: randomEmail,
        password: 'password123'
      })
    });
    data = await res.json();
    console.log('Login Status:', res.status);
    console.log('Login Response:', data);
    console.log('--------------------------------\n');
    
    const token = data.data?.token;

    if (token) {
      // 3. Test Create Issue
      console.log('3. Testing POST /api/issues...');
      res = await fetch(`${baseUrl}/issues`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          title: 'Test API Bug',
          description: 'This is a test bug description with minimum 20 chars',
          type: 'bug'
        })
      });
      data = await res.json();
      console.log('Create Issue Status:', res.status);
      console.log('Create Issue Response:', data);
      console.log('--------------------------------\n');

      // 4. Test Get Issues (Challenge check)
      console.log('4. Testing GET /api/issues...');
      res = await fetch(`${baseUrl}/issues`);
      data = await res.json();
      console.log('Get Issues Status:', res.status);
      console.log('Get Issues Response:', JSON.stringify(data, null, 2));
      console.log('--------------------------------\n');
    } else {
      console.log('Skipping issue tests as token was not received.');
    }

    console.log('--- API Tests Completed ---');
  } catch (error) {
    console.error('Test Failed:', error.message);
  }
}

runTests();
