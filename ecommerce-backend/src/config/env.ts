function positiveInteger(
  name: string,
  defaultValue: number,
): number {
  const rawValue = process.env[name];
  if (rawValue === undefined || rawValue === "") {
    return defaultValue;
  }

  const value = Number(rawValue);
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new Error(`${name} must be a positive integer`);
  }

  return value;
}

const accessSecret = process.env.JWT_ACCESS_SECRET;
if (!accessSecret || accessSecret.length < 32) {
  throw new Error("JWT_ACCESS_SECRET must be set and at least 32 characters");
}

export const authEnvironment = {
  JWT_ACCESS_SECRET: accessSecret,
  JWT_ACCESS_TTL_SECONDS: positiveInteger(
    "JWT_ACCESS_TTL_SECONDS",
    900,
  ),
  REFRESH_TOKEN_TTL_DAYS: positiveInteger(
    "REFRESH_TOKEN_TTL_DAYS",
    30,
  ),
};