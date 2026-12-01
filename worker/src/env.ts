export type Env = {
	OPENAI_BASE_URL: string;
	OPENAI_API_KEY: string;
	OPENAI_MODEL: string;
	ALLOWED_ORIGINS: string;
	ASK_RATE_LIMIT?: {
		limit(options: { key: string }): Promise<{ success: boolean }>;
	};
};
