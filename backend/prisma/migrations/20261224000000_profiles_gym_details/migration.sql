-- CreateTable
CREATE TABLE "UserProfile" (
    "handle" TEXT,
    "gender" TEXT,
    "dateOfBirth" DATE,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "userId" TEXT NOT NULL,

    CONSTRAINT "UserProfile_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "GymDetails" (
    "ownerName" TEXT,
    "ownerRole" TEXT,
    "ownerPhone" TEXT,
    "businessName" TEXT,
    "businessType" TEXT,
    "website" TEXT,
    "instagram" TEXT,
    "audience" TEXT,
    "areaSqft" INTEGER,
    "capacity" INTEGER,
    "trainerCount" INTEGER,
    "safety" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "gymId" TEXT NOT NULL,

    CONSTRAINT "GymDetails_pkey" PRIMARY KEY ("gymId")
);

-- CreateIndex
CREATE UNIQUE INDEX "UserProfile_handle_key" ON "UserProfile"("handle");

-- AddForeignKey
ALTER TABLE "UserProfile" ADD CONSTRAINT "UserProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GymDetails" ADD CONSTRAINT "GymDetails_gymId_fkey" FOREIGN KEY ("gymId") REFERENCES "Gym"("id") ON DELETE CASCADE ON UPDATE CASCADE;
