/**
 * Rewrites incoming deep links / universal links before Expo Router resolves them.
 *
 * Emails link to the web origin, e.g. https://elidzconnect.vercel.app/auth/reset-password?token=…,
 * and iOS/Android hand those to the app. The app has no "/auth/..." routes — "(auth)" is a route
 * group, so its screens live at "/reset-password", "/email-confirmed" — so map them here.
 *
 * Password reset goes to the root "/change-password" screen: unlike the (auth) group it exists
 * whether or not the user is signed in, and it accepts a ?token= reset token.
 */
const PATH_MAP: Record<string, string> = {
	'/auth/reset-password': '/change-password',
	'/reset-password': '/change-password',
	'/auth/email-confirmed': '/email-confirmed',
	'/auth/change-password': '/change-password',
};

/** Split any incoming link (https://host/path?q, elidzstp://path?q, /path?q) into path + query. */
function splitLink(link: string): { path: string; search: string } {
	const hashIndex = link.indexOf('#');
	const withoutHash = hashIndex >= 0 ? link.slice(0, hashIndex) : link;
	const hash = hashIndex >= 0 ? link.slice(hashIndex + 1) : '';

	let rest = withoutHash;
	const scheme = /^[a-z][a-z0-9+.-]*:\/\//i.exec(rest);
	if (scheme) {
		rest = rest.slice(scheme[0].length);
		// For http(s) the next segment is the host; for the app scheme it is the first path segment.
		if (/^https?:\/\//i.test(scheme[0])) {
			const slash = rest.indexOf('/');
			rest = slash >= 0 ? rest.slice(slash) : '/';
		}
	}

	const queryIndex = rest.indexOf('?');
	let path = queryIndex >= 0 ? rest.slice(0, queryIndex) : rest;
	let search = queryIndex >= 0 ? rest.slice(queryIndex + 1) : '';
	// Supabase-style links put tokens in the fragment; keep them as query params for the screen.
	if (hash && hash.includes('=')) search = search ? `${search}&${hash}` : hash;

	if (!path.startsWith('/')) path = `/${path}`;
	path = path.replace(/\/+$/, '') || '/';
	return { path, search };
}

export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
	try {
		const { path: incomingPath, search } = splitLink(path);
		const mapped = PATH_MAP[incomingPath.toLowerCase()];
		if (!mapped) return path;
		return search ? `${mapped}?${search}` : mapped;
	} catch {
		return path;
	}
}
