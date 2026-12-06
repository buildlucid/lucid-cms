import { defineTable, z } from "@lucidcms/core";

export type TestOrganizationTable = {
	name: string;
	createdAt: string | Date;
	updatedAt: string | Date;
};

const testOrganizationsTable = defineTable<TestOrganizationTable>(
	"test-organizations",
	{
		columns: {
			name: { schema: z.string(), type: "text" },
			createdAt: {
				schema: z.union([z.string(), z.date()]),
				type: "timestamp",
			},
			updatedAt: {
				schema: z.union([z.string(), z.date()]),
				type: "timestamp",
			},
		},
	},
);

export default testOrganizationsTable;
