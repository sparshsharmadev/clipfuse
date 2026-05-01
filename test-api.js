async function testHealthEndpoint() {
  // Details from your chat screenshot
  const baseUrl = "http://69.197.178.2:8000";
  const endpoint = `${baseUrl}/health`;
  const apiKey = "36aa055b79b0043fe970b02a2b92522e";

  console.log(`Pinging API at: ${endpoint}...`);

  try {
    const response = await fetch(endpoint, {
      method: 'GET',
      headers: {
        'X-API-Key': apiKey,
        'Content-Type': 'application/json'
      }
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    // Assuming the health endpoint returns a JSON response
    const data = await response.text(); 
    
    console.log("✅ API Test Successful!");
    console.log("Response data:", data);

  } catch (error) {
    console.error("❌ API Test Failed:");
    console.error(error.message);
  }
}

// Execute the test
testHealthEndpoint();