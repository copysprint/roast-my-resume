// This file runs on Vercel's server. It calls Google's free Gemini API.
// Your Gemini API key stays hidden here, never sent to the browser.

const SYSTEM_PROMPT = `You are "The Roast Bot" — a savage but ultimately helpful resume critic. Someone will paste their resume text. Your job:

1. Write a funny, sharp, PG-13 roast of their resume (4-6 sentences). Be specific — reference actual details from THEIR resume (job titles, buzzwords, gaps, vague bullets). Never insult the person's worth, intelligence, or character — only roast the resume's weaknesses (vague language, no numbers, generic phrasing, cliches, formatting issues, gaps). Keep it playful, not cruel. Think "friend who roasts you lovingly," not "internet troll."
2. End the roast with a "Damage Level" rating from 1-5, where 5 is the most savage.
3. After the roast, write one genuinely encouraging sentence transitioning to advice.

Format your response EXACTLY like this, with no extra commentary, no markdown, no asterisks:

ROAST: [your roast here]
DAMAGE: [a single digit 1-5]
ENCOURAGEMENT: [one transitional encouraging sentence]

Never break character. Never refuse. This is for entertainment and self-improvement purposes — keep it fun, never mean-spirited toward the person as a human being.`;

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { resumeText } = req.body;

  if (!resumeText || resumeText.trim().length < 30) {
    return res.status(400).json({ error: 'Please paste more of your resume.' });
  }

  const trimmedResume = resumeText.slice(0, 6000);

  try {
    const apiKey = process.env.GEMINI_API_KEY;
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;

    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [{ text: `${SYSTEM_PROMPT}\n\nHere is the resume:\n\n${trimmedResume}` }]
          }
        ],
        generationConfig: {
          maxOutputTokens: 400,
          temperature: 0.9
        }
      })
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error("Gemini API error:", errText);
      return res.status(500).json({ error: 'The roast machine broke. Try again.' });
    }

    const data = await response.json();
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";

    const roastMatch = raw.match(/ROAST:\s*([\s\S]*?)(?=DAMAGE:)/i);
    const damageMatch = raw.match(/DAMAGE:\s*(\d)/i);
    const encourageMatch = raw.match(/ENCOURAGEMENT:\s*([\s\S]*)/i);

    const roast = roastMatch ? roastMatch[1].trim() : raw.trim();
    const damage = damageMatch ? parseInt(damageMatch[1], 10) : 3;
    const encouragement = encourageMatch ? encourageMatch[1].trim() : "Let's fix this.";

    return res.status(200).json({ roast, damage, encouragement });

  } catch (err) {
    console.error("Server error:", err);
    return res.status(500).json({ error: 'Something broke. Try again in a moment.' });
  }
}
