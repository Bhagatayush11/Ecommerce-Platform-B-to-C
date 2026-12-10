import { createUserSchema, loginUserSchema } from "../users/users.validation";

export const registerSchema = createUserSchema;
export const loginSchema = loginUserSchema;