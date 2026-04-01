import Anthropic from '@anthropic-ai/sdk';
const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY || "test",
  baseURL: "https://openrouter.ai/api",
});
async function run() {
  try {
    const res = await client.messages.create({
      model: "anthropic/claude-3-5-sonnet-20241022",
      max_tokens: 100,
      messages: [{role: "user", "content": "hi"}],
    });
    console.log(JSON.stringify(res, null, 2));
  } catch (err) {
    console.error("API Error!", err.status, err.error);
  }
}
run();
