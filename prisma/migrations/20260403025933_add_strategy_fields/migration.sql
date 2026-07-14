-- CreateEnum
CREATE TYPE "Strategy" AS ENUM ('SINGLE_SMA', 'SMA_CROSSOVER');

-- AlterTable
ALTER TABLE "currencies" ADD COLUMN     "strategy" "Strategy" NOT NULL DEFAULT 'SINGLE_SMA',
ADD COLUMN     "strategy_config" JSONB;

-- AlterTable
ALTER TABLE "position_snapshots" ADD COLUMN     "moving_average_data" JSONB;

-- AlterTable
ALTER TABLE "trades" ADD COLUMN     "moving_average_data" JSONB;
