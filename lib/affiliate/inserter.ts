/**
 * Smart Affiliate Link Auto-Insertion Engine
 *
 * Analyzes content (description, caption, script) and automatically
 * inserts relevant affiliate links based on keyword matching + AI scoring.
 *
 * Strategy:
 *   1. Match keywords from user's affiliate links to content
 *   2. Use AI to determine best placement positions
 *   3. Insert links naturally (not spammy)
 *   4. Track clicks via short URLs
 */

export interface AffiliateLink {
  id: string;
  name: string;
  originalUrl: string;
  shortUrl?: string;
  platform: string;
  category?: string;
  commission?: number;
  keywords: string[];
}

export interface InsertionResult {
  originalText: string;
  enhancedText: string;
  insertedLinks: { linkId: string; name: string; position: number; context: string }[];
  affiliateSection: string;    // dedicated section to append
}

// ─── Keyword-based insertion ────────────────────────────────────────────────

export function autoInsertAffiliateLinks(
  text: string,
  links: AffiliateLink[],
  options: {
    maxLinks?: number;
    style?: "inline" | "section" | "both";
    platform?: "youtube" | "instagram" | "blog";
  } = {}
): InsertionResult {
  const { maxLinks = 5, style = "both", platform = "youtube" } = options;
  const inserted: InsertionResult["insertedLinks"] = [];
  let enhancedText = text;

  // Score each link by keyword matches in content
  const scoredLinks = links
    .map((link) => {
      const score = link.keywords.reduce((acc, kw) => {
        const regex = new RegExp(`\\b${escapeRegex(kw)}\\b`, "gi");
        const matches = (text.match(regex) ?? []).length;
        return acc + matches;
      }, 0);
      return { link, score };
    })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, maxLinks);

  // Inline insertion: Replace first keyword occurrence with linked version
  if (style === "inline" || style === "both") {
    for (const { link } of scoredLinks) {
      const bestKeyword = findBestKeywordInText(text, link.keywords);
      if (!bestKeyword) continue;

      const regex = new RegExp(`\\b(${escapeRegex(bestKeyword)})\\b`, "i");
      const match = enhancedText.match(regex);
      if (match && match.index !== undefined) {
        // For YouTube descriptions, use plain URL after mention
        if (platform === "youtube") {
          const insertPos = findEndOfSentence(enhancedText, match.index);
          const linkText = ` → ${link.name}: ${link.shortUrl ?? link.originalUrl}`;
          enhancedText = enhancedText.slice(0, insertPos) + linkText + enhancedText.slice(insertPos);
        } else if (platform === "blog") {
          // Markdown link
          enhancedText = enhancedText.replace(
            regex,
            `[${match[1]}](${link.shortUrl ?? link.originalUrl})`
          );
        }
        // Instagram: append in section only (can't do inline links)

        inserted.push({
          linkId: link.id,
          name: link.name,
          position: match.index,
          context: bestKeyword,
        });
      }
    }
  }

  // Generate affiliate section
  const affiliateSection = generateAffiliateSection(scoredLinks.map((s) => s.link), platform);

  return {
    originalText: text,
    enhancedText: style === "section" ? text : enhancedText,
    insertedLinks: inserted,
    affiliateSection,
  };
}

// ─── AI-powered smart placement ─────────────────────────────────────────────

export async function aiSmartInsert(
  text: string,
  links: AffiliateLink[],
  openaiApiKey: string,
  platform: string = "youtube"
): Promise<InsertionResult> {
  const linksDesc = links
    .slice(0, 10)
    .map((l, i) => `${i + 1}. "${l.name}" (${l.platform}) - Keywords: ${l.keywords.join(", ")} - URL: ${l.shortUrl ?? l.originalUrl}`)
    .join("\n");

  const prompt = `You are a content monetization expert. Given a ${platform} video description and a list of affiliate products, naturally insert relevant product mentions and links.

DESCRIPTION:
"""
${text}
"""

AVAILABLE AFFILIATE LINKS:
${linksDesc}

RULES:
- Only insert links that are genuinely relevant to the content
- Maximum 3-4 links per description
- Place them naturally, not as spam
- For YouTube: use "👉 Product Name: URL" format
- Add a dedicated "📦 Links & Deals" section at the end
- Return ONLY valid JSON

Respond with:
{
  "enhancedText": "<full description with inline mentions>",
  "affiliateSection": "<dedicated links section to append>",
  "insertedLinks": [{"name": "...", "reason": "..."}]
}`;

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${openaiApiKey}`,
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.7,
      max_tokens: 2000,
    }),
  });

  if (!res.ok) throw new Error("AI affiliate insertion failed");

  const data = await res.json();
  const content = data.choices?.[0]?.message?.content ?? "{}";
  const match = content.match(/\{[\s\S]*\}/);
  if (!match) throw new Error("Could not parse AI response");

  const parsed = JSON.parse(match[0]);

  return {
    originalText: text,
    enhancedText: parsed.enhancedText ?? text,
    insertedLinks: (parsed.insertedLinks ?? []).map((l: any, i: number) => ({
      linkId: links[i]?.id ?? "",
      name: l.name,
      position: 0,
      context: l.reason ?? "",
    })),
    affiliateSection: parsed.affiliateSection ?? "",
  };
}

// ─── Section Generators ──────────────────────────────────────────────────────

function generateAffiliateSection(links: AffiliateLink[], platform: string): string {
  if (!links.length) return "";

  if (platform === "youtube") {
    const header = "\n\n━━━━━━━━━━━━━━━━\n📦 LINKS & DEALS\n";
    const items = links
      .map((l) => `👉 ${l.name}: ${l.shortUrl ?? l.originalUrl}`)
      .join("\n");
    const footer = "\n\n⚠️ Some links above are affiliate links. I may earn a small commission at no extra cost to you.";
    return header + items + footer;
  }

  if (platform === "instagram") {
    return "\n\n🔗 Links in bio!\n" +
      links.map((l) => `• ${l.name}`).join("\n") +
      "\n\n#ad #affiliate";
  }

  if (platform === "blog") {
    const header = "\n\n---\n\n## Recommended Products\n\n";
    const items = links
      .map((l) => `- **[${l.name}](${l.shortUrl ?? l.originalUrl})** ${l.commission ? `(${l.commission}% commission)` : ""}`)
      .join("\n");
    const footer = "\n\n*Disclosure: This post contains affiliate links.*";
    return header + items + footer;
  }

  return links.map((l) => `${l.name}: ${l.shortUrl ?? l.originalUrl}`).join("\n");
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function findBestKeywordInText(text: string, keywords: string[]): string | null {
  const lower = text.toLowerCase();
  // Return the longest matching keyword (more specific = better)
  const sorted = [...keywords].sort((a, b) => b.length - a.length);
  for (const kw of sorted) {
    if (lower.includes(kw.toLowerCase())) return kw;
  }
  return null;
}

function findEndOfSentence(text: string, fromIndex: number): number {
  const sentenceEnders = [". ", "! ", "? ", ".\n", "!\n", "?\n"];
  let nearestEnd = text.length;
  for (const ender of sentenceEnders) {
    const idx = text.indexOf(ender, fromIndex);
    if (idx !== -1 && idx < nearestEnd) nearestEnd = idx + 1;
  }
  return nearestEnd;
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
