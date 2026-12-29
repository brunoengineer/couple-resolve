/**
 * CORS headers for the judge function. @supabase/server *replaces* its defaults when custom
 * headers are given, so this is the complete set: the standard supabase-js headers plus our
 * own `x-device-id`. Without it, browsers refuse to send the request (the web app then fell
 * back to Couple Jury mode). A test checks that every header the app sends is listed here.
 */
export const DEVICE_ID_HEADER = 'x-device-id';

export const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': [
    'authorization',
    'x-client-info',
    'apikey',
    'content-type',
    'x-retry-count',
    'traceparent',
    'tracestate',
    'baggage',
    DEVICE_ID_HEADER,
  ].join(', '),
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Max-Age': '86400',
};
