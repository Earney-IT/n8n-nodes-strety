/**
 * Strety OAuth2 credential for n8n.
 *
 * SETUP:
 *   1. In Strety, go to My Integrations → My Apps and create a new OAuth app.
 *   2. Set the Redirect URI to: https://<your-n8n-host>/rest/oauth2-credential/callback
 *   3. Copy the Client ID and Client Secret into n8n's credential form.
 *
 * NOTE: Strety's token endpoint accepts client credentials in the request body
 * (authentication: 'body'), not via HTTP Basic auth.
 */

import type { ICredentialType, INodeProperties } from 'n8n-workflow';

export class StretyOAuth2Api implements ICredentialType {
	name = 'stretyOAuth2Api';

	extends = ['oAuth2Api'];

	displayName = 'Strety OAuth2 API';

	icon = 'file:../nodes/Strety/strety.svg' as const;

	documentationUrl = 'https://github.com/Earney-IT/n8n-nodes-strety';

	properties: INodeProperties[] = [
		{
			displayName: 'Grant Type',
			name: 'grantType',
			type: 'hidden',
			default: 'authorizationCode',
		},
		{
			displayName: 'Authorization URL',
			name: 'authUrl',
			type: 'hidden',
			default: 'https://2.strety.com/api/v1/oauth/authorize',
		},
		{
			displayName: 'Access Token URL',
			name: 'accessTokenUrl',
			type: 'hidden',
			default: 'https://2.strety.com/api/v1/oauth/token',
		},
		{
			displayName: 'Scope',
			name: 'scope',
			type: 'hidden',
			default: 'read write',
		},
		{
			displayName: 'Auth URI Query Parameters',
			name: 'authQueryParameters',
			type: 'hidden',
			default: '',
		},
		{
			displayName: 'Authentication',
			name: 'authentication',
			type: 'hidden',
			default: 'body',
		},
	];
}
