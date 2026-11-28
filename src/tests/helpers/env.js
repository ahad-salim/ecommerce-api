// Runs before every test file. Test values only: never real secrets.
process.env.NODE_ENV = "test";
process.env.JWT_ACCESS_SECRET = "test-access-secret-at-least-32-characters-long";
process.env.JWT_ACCESS_EXPIRES_IN = "15m";
process.env.REFRESH_TOKEN_EXPIRES_DAYS = "7";
process.env.WEBHOOK_SECRET = "test-webhook-secret";
process.env.PAYMENT_SECRET = "test-campay-token";
process.env.CAMPAY_BASE_URL = "https://campay.test/api";
process.env.PAYMENT_REDIRECT_URL = "http://localhost:5000/api/v1/payments/result";
process.env.CLIENT_URL = "http://localhost:3000";
process.env.REQUIRE_EMAIL_VERIFICATION = "true";
