import type { AuthConfig } from "convex/server";

const clientId = process.env.WORKOS_CLIENT_ID?.trim();
const apiHostname = process.env.WORKOS_API_HOSTNAME?.trim() || "api.workos.com";

export default {
  providers: clientId
    ? [
        {
          type: "customJwt",
          issuer: `https://${apiHostname}/`,
          algorithm: "RS256",
          jwks: `https://${apiHostname}/sso/jwks/${clientId}`,
          applicationID: clientId,
        },
        {
          type: "customJwt",
          issuer: `https://${apiHostname}/user_management/${clientId}`,
          algorithm: "RS256",
          jwks: `https://${apiHostname}/sso/jwks/${clientId}`,
        },
      ]
    : [],
} satisfies AuthConfig;
