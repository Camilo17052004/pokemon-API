import React, { useEffect, useState } from "react";

type Poke = { id: number; name: string; image: string; types: string[] };

export default function App() {
  const [p, setP] = useState<Poke | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function load() {
    try {
      setErr(null);
     const res = await fetch("http://localhost:4000/api/featured", {
  headers: {
    "x-api-token": import.meta.env.VITE_API_TOKEN || "mi_token_123",
    "Cache-Control": "no-cache"
  }
});

      if (!res.ok) throw new Error(`Status ${res.status}`);
      const data = await res.json();
      setP(data);
    } catch (e: any) {
      setErr(String(e));
    }
  }

  async function refresh() {
    await fetch("http://localhost:4000/api/featured/refresh", {
  method: "POST",
  headers: {
    "x-api-token": import.meta.env.VITE_API_TOKEN || "mi_token_123",
    "Cache-Control": "no-cache"
  }
});

    load(); // vuelve a pedir el nuevo Pokémon guardado
  }

  useEffect(() => {
    load();
  }, []);

  if (err) return <div style={{ padding: 20 }}>Error: {err}</div>;
  if (!p) return <div style={{ padding: 20 }}>Cargando...</div>;

  return (
    <div style={{ fontFamily: "system-ui", padding: 20, textAlign: "center" }}>
      <h1 style={{ textTransform: "capitalize" }}>
        {p.name} <small>#{p.id}</small>
      </h1>

      <div style={{ height: 260, display: "flex", justifyContent: "center", alignItems: "center" }}>
        <img
          key={p.id}
          src={p.image + "?v=" + p.id}
          alt={p.name}
          style={{ maxHeight: "100%", maxWidth: "100%" }}
        />
      </div>

      <div style={{ marginTop: 10 }}>
        Tipos: {p.types.join(", ")}
      </div>

      <div style={{ marginTop: 12 }}>
        <button onClick={refresh}>Refrescar</button>
      </div>
    </div>
  );
}
