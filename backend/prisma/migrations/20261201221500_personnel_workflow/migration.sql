-- CreateTable
CREATE TABLE "Personnel" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    CONSTRAINT "Personnel_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Task" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "addedBy" TEXT,
    "performedBy" TEXT,
    "status" TEXT NOT NULL DEFAULT 'WAITING',
    "userId" TEXT NOT NULL,
    "companyId" TEXT,
    "sentAt" DATETIME,
    "reminderUntil" DATETIME,
    "respondedAt" DATETIME,
    "completedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Task_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Task_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Task" ("companyId", "completedAt", "createdAt", "description", "id", "reminderUntil", "respondedAt", "sentAt", "status", "title", "updatedAt", "userId") SELECT "companyId", "completedAt", "createdAt", "description", "id", "reminderUntil", "respondedAt", "sentAt", "status", "title", "updatedAt", "userId" FROM "Task";
DROP TABLE "Task";
ALTER TABLE "new_Task" RENAME TO "Task";
CREATE INDEX "Task_userId_status_idx" ON "Task"("userId", "status");
CREATE INDEX "Task_companyId_idx" ON "Task"("companyId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "Personnel_userId_name_key" ON "Personnel"("userId", "name");


UPDATE "Task" SET "status" = CASE "status" WHEN 'TODO' THEN 'WAITING' WHEN 'IN_PROGRESS' THEN 'ANALYZING' WHEN 'RESPONDED' THEN 'MET' WHEN 'DONE' THEN 'RESOLVED' ELSE "status" END WHERE "status" IN ('TODO', 'IN_PROGRESS', 'RESPONDED', 'DONE');

UPDATE "TaskStatusLog" SET "fromStatus" = CASE "fromStatus" WHEN 'TODO' THEN 'WAITING' WHEN 'IN_PROGRESS' THEN 'ANALYZING' WHEN 'RESPONDED' THEN 'MET' WHEN 'DONE' THEN 'RESOLVED' ELSE "fromStatus" END WHERE "fromStatus" IN ('TODO', 'IN_PROGRESS', 'RESPONDED', 'DONE');

UPDATE "TaskStatusLog" SET "toStatus" = CASE "toStatus" WHEN 'TODO' THEN 'WAITING' WHEN 'IN_PROGRESS' THEN 'ANALYZING' WHEN 'RESPONDED' THEN 'MET' WHEN 'DONE' THEN 'RESOLVED' ELSE "toStatus" END WHERE "toStatus" IN ('TODO', 'IN_PROGRESS', 'RESPONDED', 'DONE');
