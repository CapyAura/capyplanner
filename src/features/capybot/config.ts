/** CapyBot is optional: without an API key the panel is disabled, not the app. */
export function capybotConfigured(): boolean {
  return Boolean(process.env.VILAO_API_KEY);
}
