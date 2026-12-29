const AI_KEY_STORAGE = 'ncert_ai_openrouter_key';
const AI_MODEL_STORAGE = 'ncert_ai_preferred_model';
const PKCE_VERIFIER_STORAGE = 'ncert_openrouter_pkce_verifier';
const PKCE_STATE_STORAGE = 'ncert_openrouter_pkce_state';

export const FREE_MODELS = [
  { id: 'qwen/qwen3-4b:free', label: 'Qwen 3 4B (Free)' },
  { id: 'meta-llama/llama-3.3-70b-instruct:free', label: 'Llama 3.3 70B (Free)' },
  { id: 'google/gemma-3-27b-it:free', label: 'Gemma 3 27B (Free)' },
];

export type OAuthCallbackResult =
  | { status: 'none' }
  | { status: 'connected' }
  | { status: 'error'; message: string };

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function generateRandomToken(byteLen = 32): string {
  const bytes = new Uint8Array(byteLen);
  crypto.getRandomValues(bytes);
  return base64UrlEncode(bytes);
}

async function generateCodeChallenge(verifier: string): Promise<string> {
  const data = new TextEncoder().encode(verifier);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return base64UrlEncode(new Uint8Array(digest));
}

export async function startOpenRouterOAuth(): Promise<void> {
  const verifier = generateRandomToken(32);
  const state = generateRandomToken(16);
  const challenge = await generateCodeChallenge(verifier);
  sessionStorage.setItem(PKCE_VERIFIER_STORAGE, verifier);
  sessionStorage.setItem(PKCE_STATE_STORAGE, state);

  const callbackUrl = window.location.origin + window.location.pathname;
  const params = new URLSearchParams({
    callback_url: callbackUrl,
    code_challenge: challenge,
    code_challenge_method: 'S256',
    state,
  });
  window.location.href = `https://openrouter.ai/auth?${params.toString()}`;
}

export async function handleOpenRouterOAuthCallback(): Promise<OAuthCallbackResult> {
  const params = new URLSearchParams(window.location.search);
  const code = params.get('code');
  const returnedState = params.get('state');
  const verifier = sessionStorage.getItem(PKCE_VERIFIER_STORAGE);
  const expectedState = sessionStorage.getItem(PKCE_STATE_STORAGE);

  if (!code || !verifier) return { status: 'none' };

  // Clean URL and one-time secrets immediately to prevent replay
  window.history.replaceState({}, '', window.location.pathname);
  sessionStorage.removeItem(PKCE_VERIFIER_STORAGE);
  sessionStorage.removeItem(PKCE_STATE_STORAGE);

  if (expectedState && returnedState && expectedState !== returnedState) {
    return { status: 'error', message: 'OAuth state mismatch. Please try connecting again.' };
  }

  try {
    const res = await fetch('https://openrouter.ai/api/v1/auth/keys', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code,
        code_verifier: verifier,
        code_challenge_method: 'S256',
      }),
    });
    if (!res.ok) {
      return {
        status: 'error',
        message: `OpenRouter connection failed (HTTP ${res.status}). Please retry.`,
      };
    }
    const data = await res.json();
    if (data?.key) {
      localStorage.setItem(AI_KEY_STORAGE, data.key);
      if (!localStorage.getItem(AI_MODEL_STORAGE)) {
        localStorage.setItem(AI_MODEL_STORAGE, FREE_MODELS[0].id);
      }
      return { status: 'connected' };
    }
    return { status: 'error', message: 'OpenRouter did not return an API key.' };
  } catch (e) {
    console.error('OpenRouter OAuth exchange failed:', e);
    return { status: 'error', message: 'Network error while connecting OpenRouter.' };
  }
}

export function getAIConnectionStatus(): { connected: boolean; model: string } {
  const key = localStorage.getItem(AI_KEY_STORAGE);
  const model = localStorage.getItem(AI_MODEL_STORAGE) || FREE_MODELS[0].id;
  return { connected: Boolean(key), model };
}

export function setPreferredAIModel(model: string): void {
  localStorage.setItem(AI_MODEL_STORAGE, model);
}

export function disconnectAI(): void {
  localStorage.removeItem(AI_KEY_STORAGE);
}

export function getAIHeaders(): Record<string, string> {
  const key = localStorage.getItem(AI_KEY_STORAGE);
  const model = localStorage.getItem(AI_MODEL_STORAGE) || FREE_MODELS[0].id;
  if (!key) return {};
  return {
    'X-OpenRouter-Key': key,
    'X-AI-Model': model,
  };
}
