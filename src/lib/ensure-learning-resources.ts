import type { PrismaClient } from "@prisma/client";

const globalForSchema = globalThis as unknown as {
  __learningResourcesSchemaPromise?: Promise<void>;
};

/**
 * Ensures the Learning Resources tables (ResourceLevel1, ResourceLevel2) and
 * required University.level1Id / University.level2Id columns exist on PostgreSQL,
 * seeds starter sectors/categories if empty, backfills any unassigned universities
 * to a valid category, and enforces NOT NULL + ON DELETE RESTRICT constraints.
 * Idempotent and no-op when running against the in-memory fallback store.
 */
export async function ensureLearningResourcesSchema(
  client: PrismaClient
): Promise<void> {
  const rawExec = (client as unknown as {
    $executeRawUnsafe?: (sql: string) => Promise<unknown>;
  }).$executeRawUnsafe;

  if (typeof rawExec !== "function") {
    return;
  }

  if (!globalForSchema.__learningResourcesSchemaPromise) {
    globalForSchema.__learningResourcesSchemaPromise = (async () => {
      await rawExec.call(
        client,
        `CREATE TABLE IF NOT EXISTS "ResourceLevel1" (
          "id" TEXT NOT NULL,
          "name" TEXT NOT NULL,
          "description" TEXT,
          "displayOrder" INTEGER NOT NULL DEFAULT 0,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "ResourceLevel1_pkey" PRIMARY KEY ("id")
        )`
      );

      await rawExec.call(
        client,
        `CREATE TABLE IF NOT EXISTS "ResourceLevel2" (
          "id" TEXT NOT NULL,
          "level1Id" TEXT NOT NULL,
          "name" TEXT NOT NULL,
          "description" TEXT,
          "displayOrder" INTEGER NOT NULL DEFAULT 0,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "ResourceLevel2_pkey" PRIMARY KEY ("id")
        )`
      );

      await rawExec.call(
        client,
        `CREATE INDEX IF NOT EXISTS "ResourceLevel2_level1Id_idx" ON "ResourceLevel2"("level1Id")`
      );

      await rawExec.call(
        client,
        `DO $$ BEGIN
          IF NOT EXISTS (
            SELECT 1 FROM pg_constraint WHERE conname = 'ResourceLevel2_level1Id_fkey'
          ) THEN
            ALTER TABLE "ResourceLevel2"
              ADD CONSTRAINT "ResourceLevel2_level1Id_fkey"
              FOREIGN KEY ("level1Id") REFERENCES "ResourceLevel1"("id")
              ON DELETE CASCADE ON UPDATE CASCADE;
          END IF;
        END $$`
      );

      await rawExec.call(
        client,
        `ALTER TABLE "University" ADD COLUMN IF NOT EXISTS "level1Id" TEXT`
      );
      await rawExec.call(
        client,
        `ALTER TABLE "University" ADD COLUMN IF NOT EXISTS "level2Id" TEXT`
      );

      await rawExec.call(
        client,
        `CREATE INDEX IF NOT EXISTS "University_level1Id_idx" ON "University"("level1Id")`
      );
      await rawExec.call(
        client,
        `CREATE INDEX IF NOT EXISTS "University_level2Id_idx" ON "University"("level2Id")`
      );

      // 1. Seed starter sectors & categories when ResourceLevel1 is empty
      const existingCount = await client.resourceLevel1.count();
      if (existingCount === 0) {
        const priv = await client.resourceLevel1.create({
          data: {
            name: "Private Sectors",
            description:
              "Privately funded colleges, academies, and specialized education institutes.",
            displayOrder: 0,
          },
        });
        const govt = await client.resourceLevel1.create({
          data: {
            name: "Government Sectors",
            description:
              "Public and state-funded institutes and educational institutions.",
            displayOrder: 1,
          },
        });

        await client.resourceLevel2.createMany({
          data: [
            {
              level1Id: priv.id,
              name: "Institutes",
              description:
                "Accredited private institutes offering degree and certification programs.",
              displayOrder: 0,
            },
            {
              level1Id: priv.id,
              name: "Education Institutes",
              description:
                "Specialized technical, vocational, and professional education institutes.",
              displayOrder: 1,
            },
            {
              level1Id: govt.id,
              name: "Public Institutes",
              description:
                "State-run higher education institutes and academies.",
              displayOrder: 0,
            },
          ],
        });
      }

      // 2. Ensure at least one Level 2 category exists so every institute can be assigned
      let defaultLevel2 = await client.resourceLevel2.findFirst({
        where: { name: { in: ["Institutes", "Universities"] } },
        orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }],
      });
      if (!defaultLevel2) {
        defaultLevel2 = await client.resourceLevel2.findFirst({
          orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }],
        });
      }
      if (!defaultLevel2) {
        let firstL1 = await client.resourceLevel1.findFirst({
          orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }],
        });
        if (!firstL1) {
          firstL1 = await client.resourceLevel1.create({
            data: {
              name: "Private Sectors",
              description:
                "Privately funded colleges, academies, and specialized education institutes.",
              displayOrder: 0,
            },
          });
        }
        defaultLevel2 = await client.resourceLevel2.create({
          data: {
            level1Id: firstL1.id,
            name: "Institutes",
            description:
              "Accredited institutes offering degree and certification programs.",
            displayOrder: 0,
          },
        });
      }

      // 3. Backfill any unassigned or mismatched universities before enforcing NOT NULL
      const allL2 = await client.resourceLevel2.findMany({
        select: { id: true, level1Id: true },
      });
      const l2Map = new Map(allL2.map((l2) => [l2.id, l2.level1Id]));

      const rawUniversities = (await (
        client as unknown as {
          $queryRawUnsafe: <T>(sql: string) => Promise<T>;
        }
      ).$queryRawUnsafe<
        Array<{ id: string; level1Id: string | null; level2Id: string | null }>
      >(
        `SELECT "id", "level1Id", "level2Id" FROM "University"`
      )) || [];

      for (const uni of rawUniversities) {
        const validParentForL2 = uni.level2Id ? l2Map.get(uni.level2Id) : undefined;
        if (
          !uni.level1Id ||
          !uni.level2Id ||
          !validParentForL2 ||
          validParentForL2 !== uni.level1Id
        ) {
          const targetL2Id = validParentForL2 ? uni.level2Id! : defaultLevel2.id;
          const targetL1Id = validParentForL2
            ? validParentForL2
            : defaultLevel2.level1Id;
          await client.university.update({
            where: { id: uni.id },
            data: {
              level1Id: targetL1Id,
              level2Id: targetL2Id,
            },
          });
        }
      }

      // 4. Enforce NOT NULL and ON DELETE RESTRICT on University.level1Id / level2Id
      await rawExec.call(
        client,
        `ALTER TABLE "University" ALTER COLUMN "level1Id" SET NOT NULL`
      );
      await rawExec.call(
        client,
        `ALTER TABLE "University" ALTER COLUMN "level2Id" SET NOT NULL`
      );

      await rawExec.call(
        client,
        `DO $$ BEGIN
          IF EXISTS (
            SELECT 1 FROM pg_constraint
            WHERE conname = 'University_level1Id_fkey' AND confdeltype = 'n'
          ) THEN
            ALTER TABLE "University" DROP CONSTRAINT "University_level1Id_fkey";
          END IF;
          IF NOT EXISTS (
            SELECT 1 FROM pg_constraint WHERE conname = 'University_level1Id_fkey'
          ) THEN
            ALTER TABLE "University"
              ADD CONSTRAINT "University_level1Id_fkey"
              FOREIGN KEY ("level1Id") REFERENCES "ResourceLevel1"("id")
              ON DELETE RESTRICT ON UPDATE CASCADE;
          END IF;
        END $$`
      );

      await rawExec.call(
        client,
        `DO $$ BEGIN
          IF EXISTS (
            SELECT 1 FROM pg_constraint
            WHERE conname = 'University_level2Id_fkey' AND confdeltype = 'n'
          ) THEN
            ALTER TABLE "University" DROP CONSTRAINT "University_level2Id_fkey";
          END IF;
          IF NOT EXISTS (
            SELECT 1 FROM pg_constraint WHERE conname = 'University_level2Id_fkey'
          ) THEN
            ALTER TABLE "University"
              ADD CONSTRAINT "University_level2Id_fkey"
              FOREIGN KEY ("level2Id") REFERENCES "ResourceLevel2"("id")
              ON DELETE RESTRICT ON UPDATE CASCADE;
          END IF;
        END $$`
      );
    })().catch((err) => {
      // Allow retry if initial bootstrap failed transiently
      globalForSchema.__learningResourcesSchemaPromise = undefined;
      throw err;
    });
  }

  return globalForSchema.__learningResourcesSchemaPromise;
}
