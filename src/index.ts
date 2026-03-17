import express, { NextFunction, Request, Response } from "express";
import dotenv from "dotenv";
import { pool, query, TABLE_NAMES } from "./db/db";
import * as fs from "fs";

dotenv.config();
const PORT = Number(process.env.PORT) || 3000;

// Helpers
const asyncHandler =
	(fn: (req: Request, res: Response, next: NextFunction) => Promise<any>) =>
		(req: Request, res: Response, next: NextFunction) =>
			Promise.resolve(fn(req, res, next)).catch(next);

const getSqlCommand = (sqlFile: string, params: Record<string, string>): string => {
	let sql = fs.readFileSync(sqlFile, "utf-8");
	for (const key in params) {
		sql = sql.replaceAll(`{{${key}}}`, params[key]);
	}
	return sql;
}

const app = express();
app.use(express.json());


app.get(
	"/resource/:id/access-list",
	asyncHandler(async (req: Request, res: Response) => {
		// Returns all users who have access to a given resource:
		// 	○ Directly shared users
		// 	○ Users in shared groups
		// 	○ All users if the resource is shared with everyone

		const resourceId = Number(req.params.id);

		if (!Number.isInteger(resourceId)) {
			return res.status(400).json({error: "Invalid resource id"});
		}

		// If resource is shared to everyone, return all users
		let result = await query(
			`
			SELECT *
			FROM ${TABLE_NAMES.RESOURCES_ACCESS}
			WHERE resource_id = '${resourceId}' AND entity = 'everyone'
			`
		);
		if (result && result.rows.length > 0) {
			result = await query(
				`
				SELECT *
				FROM ${TABLE_NAMES.USERS}
				`
			)
			return res.status(200).json(result.rows);
		}

		result = await query(
			`
			SELECT *
			FROM ${TABLE_NAMES.RESOURCES_EFFECTIVE_ACCESS} rea
			JOIN ${TABLE_NAMES.USERS} u ON u.id = rea.user_id
			WHERE rea.resource_id = ${resourceId}
			`
		);

		return res.json(result.rows);
	})
);

app.get(
	"/user/:id/resources",
	asyncHandler(async (req: Request, res: Response) => {
		// Returns all resources the user has access to:
		// 	○ Direct shares
		// 	○ Group-based shares
		// 	○ Global shares

		const userId = Number(req.params.id);

		if (!Number.isInteger(userId)) {
			return res.status(400).json({error: "Invalid user id"});
		}

		const result = await query(
			`
			  SELECT DISTINCT r.id, r.user_id, r.name, r.created_at
			  FROM ${TABLE_NAMES.RESOURCES} r
			  LEFT JOIN ${TABLE_NAMES.RESOURCES_EFFECTIVE_ACCESS} rea
				ON rea.resource_id = r.id
			   AND rea.user_id = ${userId}
			  LEFT JOIN ${TABLE_NAMES.RESOURCES_ACCESS} ra_everyone
				ON ra_everyone.resource_id = r.id
			   AND ra_everyone.entity = 'everyone'
			  WHERE rea.user_id = ${userId}
		  `);

		return res.json(result.rows);
	})
);

app.get(
	"/resources/with-user-count",
	asyncHandler(async (req: Request, res: Response) => {
		// Returns a list of all resources and how many users they are shared with (directly, via
		// groups, or globally)

		const result = await query(
			`
			  WITH total_users AS (
				SELECT COUNT(*) AS cnt
				FROM ${TABLE_NAMES.USERS}
			  )
			  SELECT
				r.id,
				r.user_id,
				r.name,
				r.created_at,
				CASE
				  WHEN MAX(CASE WHEN ra.entity = 'everyone' THEN 1 ELSE 0 END) = 1
				  THEN tu.cnt
				  ELSE COUNT(DISTINCT rea.user_id)
				END AS shared_with_count
			  FROM ${TABLE_NAMES.RESOURCES} r
			  CROSS JOIN total_users tu
			  LEFT JOIN ${TABLE_NAMES.RESOURCES_EFFECTIVE_ACCESS} rea
				ON rea.resource_id = r.id
			  LEFT JOIN ${TABLE_NAMES.RESOURCES_ACCESS} ra
				ON ra.resource_id = r.id
			  GROUP BY r.id, r.user_id, r.name, r.created_at, tu.cnt
			  ORDER BY r.id
			  `
		);

		return res.json({
			resources: result.rows,
		});
	})
);

app.get(
	"/users/with-resource-count",
	asyncHandler(async (req: Request, res: Response) => {
		// Returns a list of users and how many resources each has access to.

		const result = await query(
	`
				  WITH everyone_resources AS (
					SELECT DISTINCT resource_id
					FROM ${TABLE_NAMES.RESOURCES_ACCESS}
					WHERE entity = 'everyone'
				  ),
				  effective_counts AS (
					SELECT
					  user_id,
					  COUNT(DISTINCT resource_id) AS cnt
					FROM ${TABLE_NAMES.RESOURCES_EFFECTIVE_ACCESS}
					GROUP BY user_id
				  ),
				  everyone_counts AS (
					SELECT COUNT(*) AS cnt
					FROM everyone_resources
				  ),
				  overlap_counts AS (
					SELECT
					  rea.user_id,
					  COUNT(DISTINCT rea.resource_id) AS cnt
					FROM ${TABLE_NAMES.RESOURCES_EFFECTIVE_ACCESS} rea
					JOIN everyone_resources er
					  ON er.resource_id = rea.resource_id
					GROUP BY rea.user_id
				  )
				  SELECT
					u.id,
					u.email,
					u.created_at,
					COALESCE(ec.cnt, 0)
					+ COALESCE(ev.cnt, 0)
					- COALESCE(oc.cnt, 0) AS resource_count
				  FROM users u
				  LEFT JOIN effective_counts ec
					ON ec.user_id = u.id
				  CROSS JOIN everyone_counts ev
				  LEFT JOIN overlap_counts oc
					ON oc.user_id = u.id
				  ORDER BY u.id
			  `
		);

		return res.json({
			users: result.rows,
		});
	})
);

// Error middleware
app.use((err: Error, req: Request, res: Response) => {
	console.error(`Error at [${req.method}] ${req.path}`, err);
	res.status(500).send({errors: [{message: "Server Error"}]});
});


app.listen(PORT, () => {
	console.log(`Server running on http://localhost:${PORT}`);
});