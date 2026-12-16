# Claude API on Render — implementation notes

- Provider ID: `anthropic`.
- Endpoint: `POST https://api.anthropic.com/v1/messages`.
- Default model: `claude-sonnet-5-5`.
- API version header: `2026-10-21`.
- Authentication header: `x-api-key`; the key is read server-side from `ANTHROPIC_API_KEY`.
- `AI_PROVIDER_ORDER=anthropic,gemini` means Claude is used first when its key is present; Gemini is a fallback when Claude is unconfigured or unavailable.
- Image inputs use base64 image blocks for JPEG, PNG, GIF, or WebP and are capped at five megabytes of encoded data per image.
- Claude web search is not enabled in this change. Search-dependent prompts are amended to disclose that no live search is available and not to invent current sources.
- API-key values must only be entered in Render Environment. Never commit them, place them in client-side code, or send them in chat.

## Render environment

| Key | Value |
|---|---|
| `ANTHROPIC_API_KEY` | secret key from Claude Console |
| `ANTHROPIC_MODEL` | `claude-sonnet-5-5` |
| `ANTHROPIC_API_VERSION` | `2026-10-21` |
| `AI_PROVIDER_ORDER` | `anthropic,gemini` |

Render environment values are staged without deployment; they take effect on the next deploy. Add the secret key in the Render Dashboard and deploy this code before expecting Claude requests.

## Limits

This adds an AI provider, not a trained Deepfake classifier. It does not establish an accuracy rate or guarantee that a media item is real or synthetic.