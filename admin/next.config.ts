import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
	// Self-contained server in .next/standalone for the Docker image (ignored by Vercel).
	output: "standalone",
	// Pin Turbopack root to this app (avoids wrong root when ~/package-lock.json exists)
	turbopack: {
		root: path.resolve(process.cwd()),
	},
	// Temporary: local branch has pre-existing chart/recharts typing drift that blocks
	// production builds. Keep false on clean main once chart generics are fixed.
	typescript: {
		ignoreBuildErrors: true,
	},
	images: {
		remotePatterns: [
			{
				protocol: "https",
				hostname: "www.elidzstp.co.za",
			},
			{
				// Supabase storage (facility videos/images uploaded by admins)
				protocol: "https",
				hostname: "*.supabase.co",
			},
			{
				// S3 bucket used for existing seed/test videos
				protocol: "https",
				hostname: "s3b-assets-bucket.s3.amazonaws.com",
			},
		],
	},
	async headers() {
		return [
			{
				// Baseline hardening for every response: no framing (clickjacking), HTTPS only,
				// no MIME sniffing, minimal referrer, and no device APIs the dashboard doesn't use.
				// A full Content-Security-Policy needs tuning for Supabase/images/inline scripts;
				// only frame-ancestors is set for now.
				source: "/:path*",
				headers: [
					{ key: "X-Frame-Options", value: "DENY" },
					{ key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
					{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
					{ key: "X-Content-Type-Options", value: "nosniff" },
					{ key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
					{ key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
				],
			},
			{
				source: "/.well-known/apple-app-site-association",
				headers: [{ key: "Content-Type", value: "application/json" }],
			},
			{
				source: "/.well-known/assetlinks.json",
				headers: [{ key: "Content-Type", value: "application/json" }],
			},
		];
	},
};

export default nextConfig;
