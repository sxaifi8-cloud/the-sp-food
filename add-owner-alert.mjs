// Run from your project root: node add-owner-alert.mjs
import fs from "node:fs";

const file = "app/checkout/page.tsx";
const raw = fs.readFileSync(file, "utf8");

if (raw.includes("/api/notify/new-order")) {
  console.log("Already updated: " + file);
} else {
  const marker = /^([ \t]*)\/\/ Save the total before the cart is emptied/m;
  if (!marker.test(raw)) throw new Error("Could not find the marker comment. Nothing was changed.");
  const eol = raw.includes("\r\n") ? "\r\n" : "\n";

  const block = (pad) => [
    "// Alert the restaurant owner. A failed alert never blocks the order.",
    'fetch("/api/notify/new-order", {',
    '  method: "POST",',
    '  headers: { "Content-Type": "application/json" },',
    "  body: JSON.stringify({ orderId: order.id }),",
    "  keepalive: true,",
    '}).catch((err) => console.error("Owner alert failed:", err));',
    "",
    "// Save the total before the cart is emptied",
  ].map((line) => (line ? pad + line : "")).join(eol);

  fs.writeFileSync(file + ".bak", raw);
  fs.writeFileSync(file, raw.replace(marker, (_, pad) => block(pad)));
  console.log("Updated: " + file + " (backup: " + file + ".bak)");
}