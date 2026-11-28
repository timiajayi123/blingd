# Google admin sign-in

Admin access uses Appwrite Google OAuth and a server-side email allowlist.

## Vercel environment variables

Set these in the BLING'D Vercel project for Production, then redeploy:

```dotenv
NEXT_PUBLIC_SITE_URL=https://blingd.ng
NEXT_PUBLIC_APPWRITE_ENDPOINT=https://fra.cloud.appwrite.io/v1
NEXT_PUBLIC_APPWRITE_PROJECT=YOUR_BLINGD_APPWRITE_PROJECT_ID
ADMIN_SESSION_SECRET=YOUR_RANDOM_PRIVATE_SECRET
APPWRITE_API_KEY=YOUR_SERVER_API_KEY_FOR_ADMIN_DATA
APPWRITE_DATABASE_ID=YOUR_STOREFRONT_DATABASE_ID
```

Use the endpoint shown in your Appwrite project if it is in another region.
`APPWRITE_DATABASE_ID` is required for the admin panel's data APIs, in addition to the login settings. It is the database ID, not the project ID. `NEXT_PUBLIC_APPWRITE_DATABASE_ID` is also accepted. Use the same database for both if both are set.
`NEXT_PUBLIC_APPWRITE_PROJECT` is the project ID, not the project name or API key.
Only public configuration uses `NEXT_PUBLIC_`. Never add this prefix to the session secret or API key.
Generate a private session secret locally with `openssl rand -hex 32` and paste the result directly into Vercel.
The server-side Google session exchange requires `APPWRITE_API_KEY` with the `sessions.write` scope to receive Appwrite's session secret. The key must belong to the same project as the configured project ID. Retain the scopes needed by existing catalogue and order operations as well.
`APPWRITE_PROJECT_ID` and `APPWRITE_PROJECT` are also accepted server-side, but use the same project as `NEXT_PUBLIC_APPWRITE_PROJECT`.
Google client ID and client secret belong in Appwrite's Google provider settings. Copy the exact redirect URI displayed by Appwrite into the Google Cloud OAuth client.

If configuration errors persist after redeployment, open `/api/admin/google/status`.
It returns only a configured flag and missing variable names, never values.
`configured: true` means local prerequisites are present, not that Google OAuth has been tested.
After adding settings, click Continue with Google again; reopening an old `authError=configuration` URL does not retry authentication.

1. Enable Google under Auth providers in the storefront's Appwrite project and configure its Google OAuth credentials.
2. Register the production website domain as an Appwrite Web platform. Set `NEXT_PUBLIC_SITE_URL` to that website's canonical origin; admin callbacks use this configured origin.
3. `officialblingd@gmail.com` and `officialtimzi@gmail.com` are the built-in approved owners. Set `ADMIN_GOOGLE_EMAILS` to any additional approved Google email addresses, separated by commas. Set `ADMIN_SESSION_SECRET` to a private random secret in the deployment environment.
4. Visit `/admin` and choose Continue with Google. Only verified emails on the allowlist, with a current Google-provider session verified by Appwrite, can receive an admin cookie.

Password login and legacy admin cookies are no longer accepted. Removing an additional address from the allowlist invalidates that owner's admin cookie on the next request. To revoke the built-in owner, update the server-side allowlist. Public site-lock passcodes remain separate from admin access.

TIMZI Hub membership does not automatically grant admin access. Automatic Hub-owner authorization needs a trusted server-side Hub permission contract; until that exists, explicitly add the owner's verified Google email to `ADMIN_GOOGLE_EMAILS`.
