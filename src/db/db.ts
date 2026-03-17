import dotenv from "dotenv";
import { Pool } from "pg";

dotenv.config();

if (!process.env.DATABASE_URL) {
	throw new Error("DATABASE_URL is not set");
}

export const pool = new Pool({
	connectionString: process.env.DATABASE_URL
});

export const query = (command: string, params?: any[]) => {
	return pool.query(command);
}

export const TABLE_NAMES = {
	USERS: "users",
	GROUPS: "groups",
	RESOURCES: "resources",
	USERS_GROUPS: "users_groups",
	RESOURCES_ACCESS: "resources_access",
	RESOURCES_EFFECTIVE_ACCESS: "resources_effective_access"
}