// T109: 10 sample questions against the configured model (AI_MODEL, default meta/muse-ember-1.1:free).
// Each must answer within 10s with valid JSON. Exits 1 if any fail; then try AI_MODEL=<fallback>.
import { askModel } from "@/lib/ai/client";
import { buildMessages } from "@/lib/ai/prompt";
import type { RetrievedResource } from "@/lib/ai/retrieve";
import { aiModels, getAiEnv } from "@/lib/env";

const catalog: RetrievedResource[] = [
  {
    id: "11111111-1111-4111-8111-111111111111",
    title: "Cross-site scripting (Web Security Academy)",
    url: "https://portswigger.net/web-security/cross-site-scripting",
    description: "Explanations plus hands-on labs covering reflected, stored and DOM-based XSS.",
    learning_outcome: "How XSS works.",
    resource_type: "tutorial",
    skill_level: "beginner",
  },
  {
    id: "22222222-2222-4222-8222-222222222222",
    title: "Wireshark User's Guide",
    url: "https://www.wireshark.org/docs/wsug_html_chunked/",
    description: "Capturing and analysing packets with Wireshark.",
    learning_outcome: "How to read network traffic.",
    resource_type: "documentation",
    skill_level: "beginner",
  },
  {
    id: "33333333-3333-4333-8333-333333333333",
    title: "CryptoHack",
    url: "https://cryptohack.org/",
    description: "Interactive cryptography challenges.",
    learning_outcome: "How cryptographic primitives work and fail.",
    resource_type: "ctf",
    skill_level: "beginner",
  },
];
const questions = [
  "How does XSS work?",
  "What is reflected XSS?",
  "How do I start analysing network traffic?",
  "What does Wireshark do?",
  "How do I learn cryptography basics?",
  "Why is ECB mode insecure?",
  "What is a packet capture?",
  "How can I practise web hacking legally?",
  "What's the difference between stored and DOM XSS?",
  "Where should a beginner start in security?",
];

async function main() {
  const env = getAiEnv();
  console.log(`model chain: ${aiModels(env).join(" → ")}`);
  let failures = 0;
  for (const q of questions) {
    const start = Date.now();
    try {
      const a = await askModel(buildMessages(q, catalog));
      const ms = Date.now() - start;
      const known = a.resource_ids.filter((id) => catalog.some((c) => c.id === id)).length;
      console.log(`ok   ${String(ms).padStart(5)}ms  ids=${known}/${a.resource_ids.length}  ${q}`);
    } catch (err) {
      failures++;
      console.log(
        `FAIL ${String(Date.now() - start).padStart(5)}ms  ${q}  (${err instanceof Error ? err.message : err})`,
      );
    }
  }
  console.log(
    failures
      ? `${failures}/10 failed: try AI_MODEL=${aiModels(env)[1] ?? "<fallback>"}`
      : "10/10 passed",
  );
  process.exit(failures ? 1 : 0);
}
main();
