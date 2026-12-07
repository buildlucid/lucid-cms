import { defineTable } from "@lucidcms/core";

export type TestOrganizationTable = {
	name: string;
	createdAt: string | Date;
	updatedAt: string | Date;
};

const testOrganizationsTable = defineTable<TestOrganizationTable>(
	"test-organizations",
	{
		columns: {
			name: { type: "text" },
			createdAt: { type: "timestamp" },
			updatedAt: { type: "timestamp" },
		},
	},
);

export default testOrganizationsTable;
