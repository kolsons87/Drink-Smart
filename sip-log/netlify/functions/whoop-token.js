/**
 * Netlify Function: Whoop OAuth token exchange
 * Route: POST /.netlify/functions/whoop-token
 *
 * This serverless function handles the server-side OAuth 2.0 token exchange
 * so the WHOOP_CLIENT_SECRET never touches the browser.
 *
 * Setup:
 *   1. Register your app at https://developer.whoop.com
 *   2. Set WHOOP_CLIENT_ID and WHOOP_CLIENT_SECRET in Netlify env vars
 *      (Site settings → Build & deploy → Environment variables)
 *   3. Set WHOOP_REDIRECT_URI to your production domain + path
 *      e.g. https://your-site.netlify.app/
 *
 * Request body:
 *   { "code": "<authorization_code>" }
 *
 * Response (200):
 *   { "access_token": "...", "refresh_token": "...", "expires_in": 3600 }
 *
 * Response (error):
 *   { "error": "..." }
 */

exports.handler = async function (event, context) {
  // Only allow POST
  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      body: JSON.stringify({ error: 'Method not allowed' }),
    };
  }

  // Parse body
  let body;
  try {
    body = JSON.parse(event.body || '{}');
  } catch {
    return {
      statusCode: 400,
      body: JSON.stringify({ error: 'Invalid JSON body' }),
    };
  }

  const { code, refresh_token, grant_type = 'authorization_code' } = body;

  if (!code && !refresh_token) {
    return {
      statusCode: 400,
      body: JSON.stringify({ error: 'Missing code or refresh_token' }),
    };
  }

  const clientId     = process.env.WHOOP_CLIENT_ID;
  const clientSecret = process.env.WHOOP_CLIENT_SECRET;
  const redirectUri  = process.env.WHOOP_REDIRECT_URI;

  if (!clientId || !clientSecret) {
    console.error('WHOOP_CLIENT_ID or WHOOP_CLIENT_SECRET not set');
    return {
      statusCode: 500,
      body: JSON.stringify({ error: 'Server configuration error' }),
    };
  }

  // Build token request params
  const params = new URLSearchParams();
  params.append('client_id',     clientId);
  params.append('client_secret', clientSecret);
  params.append('grant_type',    grant_type);

  if (grant_type === 'authorization_code') {
    params.append('code',         code);
    params.append('redirect_uri', redirectUri || '');
  } else if (grant_type === 'refresh_token') {
    params.append('refresh_token', refresh_token);
  }

  try {
    const response = await fetch('https://api.prod.whoop.com/oauth/oauth2/token', {
      method:  'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body:    params.toString(),
    });

    const data = await response.json();

    if (!response.ok) {
      console.error('Whoop token error:', data);
      return {
        statusCode: response.status,
        body: JSON.stringify({ error: data.error_description || data.error || 'Token exchange failed' }),
      };
    }

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        access_token:  data.access_token,
        refresh_token: data.refresh_token,
        expires_in:    data.expires_in,
        token_type:    data.token_type,
      }),
    };
  } catch (err) {
    console.error('Whoop token fetch error:', err);
    return {
      statusCode: 502,
      body: JSON.stringify({ error: 'Could not reach Whoop API' }),
    };
  }
};
