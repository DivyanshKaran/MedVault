// Demo accounts live under a reserved domain that can never receive mail or belong to a real person (RFC 2606).
export const DEMO_DOMAIN = 'demo.invalid';
export const isDemoEmail = (email) => Boolean(email?.endsWith(`@${DEMO_DOMAIN}`));
