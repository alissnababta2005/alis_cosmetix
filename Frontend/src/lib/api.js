export async function api(path, options = {}) {
  const res = await fetch(`/api${path}`, {
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || "API error");
  }
  return data;
}

export function formatJOD(fils) {
  return `${(Number(fils || 0) / 1000).toFixed(3)} JOD`;
}
