# Google admin sign-in

Admin access uses Appwrite Google OAuth and a server-side email allowlist.

1. Enable Google under Auth providers in the storefront's Appwrite project and configure its Google OAuth credentials.
2. Register the production website domain as an Appwrite Web platform. Set `NEXT_PUBLIC_SITE_URL` to that website's canonical origin; admin callbacks use this configured origin.
3. `officialblingd@gmail.com` and `officialtimzi@gmail.com` are the built-in approved owners. Set `ADMIN_GOOGLE_EMAILS` to any additional approved Google email addresses, separated by commas. Set `ADMIN_SESSION_SECRET` to a private random secret in the deployment environment.
4. Visit `/admin` and choose Continue with Google. Only verified emails on the allowlist, with a current Google-provider session verified by Appwrite, can receive an admin cookie.

Password login and legacy admin cookies are no longer accepted. Removing an additional address from the allowlist invalidates that owner's admin cookie on the next request. To revoke the built-in owner, update the server-side allowlist. Public site-lock passcodes remain separate from admin access.

TIMZI Hub membership does not automatically grant admin access. Automatic Hub-owner authorization needs a trusted server-side Hub permission contract; until that exists, explicitly add the owner's verified Google email to `ADMIN_GOOGLE_EMAILS`.
