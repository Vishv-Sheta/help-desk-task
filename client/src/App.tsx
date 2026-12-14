import { useEffect, useState } from "react";

// Placeholder screen that checks the API is reachable. Replace it with your app.
export function App() {
  const [apiStatus, setApiStatus] = useState("checking...");

  useEffect(() => {
    fetch("/api/health")
      .then((res) => res.json())
      .then((body: { status: string }) => setApiStatus(body.status))
      .catch(() => setApiStatus("unreachable"));
  }, []);

  return (
    <main>
      <h1>Mini Help Desk</h1>
      <p>API status: {apiStatus}</p>
    </main>
  );
}
