-- AlterTable
ALTER TABLE "vehicle_images" ADD COLUMN     "publicId" VARCHAR(255);

-- AlterTable
ALTER TABLE "vehicles" ADD COLUMN     "purchasePrice" DECIMAL(12,2);
