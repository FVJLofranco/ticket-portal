export const MAX_ATTACHMENT_BYTES = 2 * 1024 * 1024; // same 2 MB limit as Business Central

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      // "data:<type>;base64,<content>" -> "<content>"
      const result = String(reader.result ?? "");
      resolve(result.slice(result.indexOf("base64,") + "base64,".length));
    };
    reader.onerror = () => reject(reader.error ?? new Error("Could not read the file."));
    reader.readAsDataURL(file);
  });
}

export function downloadBase64(fileName: string, contentType: string, base64: string) {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: contentType || "application/octet-stream" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function formatDateTime(value?: string) {
  if (!value) return "";
  const d = new Date(value);
  // e.g. "Jan 2, 2027, 1:31 PM"
  return Number.isNaN(d.getTime())
    ? value
    : d.toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true });
}
