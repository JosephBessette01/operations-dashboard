console.log("Frontend loaded");

async function testAPI() {
  const res = await fetch("/api/tickets");
  const data = await res.json();
  console.log("API test:", data);
}

testAPI();